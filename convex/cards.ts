import { ConvexError, v, type Infer } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { ensureMe, findMe } from './me';
import { isBlocked } from './safety';
import { vBlock, vImage, vLook } from './schema';

const CODE_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // no 0/o, 1/l
const CODE_LENGTH = 8;

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

async function byCode(ctx: QueryCtx, code: string) {
  return ctx.db
    .query('cards')
    .withIndex('by_code', (q) => q.eq('code', code.trim().toLowerCase()))
    .unique();
}

/** What anyone with the link may see: never content. */
function sealedView(c: Doc<'cards'>, me?: Id<'users'>) {
  const mine = !!me && c.senderId === me;
  return {
    mine,
    linkShared: mine ? !!c.linkSharedAt : true,
    claimed: mine ? !!c.recipientId : true,
    code: c.code,
    senderName: c.senderName,
    recipientLabel: c.recipientLabel,
    look: c.look,
    sentAt: c.sentAt,
    arrivesAt: c.arrivesAt,
    arrived: c.arrived,
  };
}

async function imageUrl(ctx: QueryCtx, img: Infer<typeof vImage>) {
  return { uri: (await ctx.storage.getUrl(img.storageId)) ?? '', width: img.width, height: img.height };
}

async function blockUrls(ctx: QueryCtx, b: Infer<typeof vBlock>) {
  switch (b.kind) {
    case 'text':
      return b;
    case 'photoPair':
      return { kind: b.kind, left: await imageUrl(ctx, b.left), right: await imageUrl(ctx, b.right) };
    default:
      return { kind: b.kind, image: await imageUrl(ctx, b.image) };
  }
}

/** The sender may always read their card; the recipient once it has arrived. */
function mayRead(c: Doc<'cards'>, me: Id<'users'> | undefined) {
  if (!me) return false;
  return c.senderId === me || (c.recipientId === me && c.arrived);
}

export const send = mutation({
  args: {
    key: v.string(),
    senderName: v.string(),
    recipientLabel: v.string(),
    look: vLook,
    front: vImage,
    story: v.array(vBlock),
    arrivesAt: v.number(),
  },
  handler: async (ctx, a) => {
    const me = await ensureMe(ctx, a.key);
    const senderName = a.senderName.trim().slice(0, 40);
    const recipientLabel = a.recipientLabel.trim().slice(0, 40);
    if (!senderName || !recipientLabel) throw new ConvexError('Add your name and who it’s for');
    if (a.story.length > 60) throw new ConvexError('That story is too long');
    if (me.name !== senderName) await ctx.db.patch('users', me._id, { name: senderName });

    let code = newCode();
    while (await byCode(ctx, code)) code = newCode();

    const now = Date.now();
    const arrivesAt = Math.max(now, a.arrivesAt);
    const id = await ctx.db.insert('cards', {
      code,
      senderId: me._id,
      senderName,
      recipientLabel,
      look: a.look,
      front: a.front,
      story: a.story,
      sentAt: now,
      arrivesAt,
      arrived: false,
    });
    const job = await ctx.scheduler.runAt(arrivesAt, internal.delivery.arrive, { cardId: id });
    await ctx.db.patch('cards', id, { deliveryJob: job });
    return { code, arrivesAt };
  },
});

/** Public: safe for any link, before anything is claimed. */
export const sealed = query({
  args: { code: v.string(), key: v.optional(v.string()) },
  handler: async (ctx, { code, key }) => {
    const c = await byCode(ctx, code);
    const me = key ? await findMe(ctx, key) : null;
    return c ? sealedView(c, me?._id) : null;
  },
});

/** The first person other than the sender to open the link becomes its only recipient. */
export const claim = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    if (!c) return 'not-found' as const;
    const me = await ensureMe(ctx, key);
    if (c.senderId === me._id) return 'own-card' as const;
    if (c.recipientId === me._id) return 'already-yours' as const;
    if (c.recipientId) return 'not-for-you' as const;
    if (await isBlocked(ctx, me._id, c.senderId)) return 'not-found' as const;
    await ctx.db.patch('cards', c._id, { recipientId: me._id });
    return 'claimed' as const;
  },
});

export const open = query({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !mayRead(c, me?._id)) return null;
    return {
      ...sealedView(c, me!._id),
      id: c._id,
      front: await imageUrl(ctx, c.front),
      story: await Promise.all(c.story.map((b) => blockUrls(ctx, b))),
      openedAt: c.openedAt ?? null,
      heartedAt: c.heartedAt ?? null,
    };
  },
});

async function recipientCard(ctx: QueryCtx, key: string, code: string) {
  const c = await byCode(ctx, code);
  const me = await findMe(ctx, key);
  if (!c || !me || c.recipientId !== me._id || !c.arrived) throw new ConvexError('Not your card to open');
  return c;
}

/** The recipient broke the seal: from now on it's a keepsake. */
export const markOpened = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await recipientCard(ctx, key, code);
    if (!c.openedAt) await ctx.db.patch('cards', c._id, { openedAt: Date.now() });
  },
});

export const heart = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await recipientCard(ctx, key, code);
    if (!c.heartedAt) await ctx.db.patch('cards', c._id, { heartedAt: Date.now() });
  },
});

/** Everything you've sent and received, newest first. */
export const box = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const me = await findMe(ctx, key);
    if (!me) return [];
    const [sent, received] = await Promise.all([
      ctx.db.query('cards').withIndex('by_sender', (q) => q.eq('senderId', me._id)).order('desc').take(200),
      ctx.db.query('cards').withIndex('by_recipient', (q) => q.eq('recipientId', me._id)).order('desc').take(200),
    ]);
    const blocked = new Set(
      (await ctx.db.query('blocks').withIndex('by_user', (q) => q.eq('userId', me._id)).collect()).map((b) => b.blockedId),
    );
    const entries = await Promise.all(
      [...sent.map((c) => ['sent', c] as const), ...received.filter((c) => !blocked.has(c.senderId)).map((c) => ['received', c] as const)].map(async ([direction, c]) => ({
        ...sealedView(c, me._id),
        id: c._id,
        direction,
        opened: !!c.openedAt,
        front: mayRead(c, me._id) ? await imageUrl(ctx, c.front) : undefined,
      })),
    );
    return entries.sort((a, b) => b.sentAt - a.sentAt);
  },
});

/** The sender sent the link through some chat. */
export const markShared = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || c.senderId !== me._id) return;
    if (!c.linkSharedAt) await ctx.db.patch('cards', c._id, { linkSharedAt: Date.now() });
  },
});

/** For testing: land a card now instead of waiting. Sender or recipient only. */
export const landNow = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || (c.senderId !== me._id && c.recipientId !== me._id) || c.arrived) return;
    if (c.deliveryJob) await ctx.scheduler.cancel(c.deliveryJob);
    await ctx.db.patch('cards', c._id, { arrivesAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.delivery.arrive, { cardId: c._id });
  },
});
