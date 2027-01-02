import { ConvexError, v, type Infer } from 'convex/values';

import { isBlank, LIMITS, mapFiles, outsideOf, problemWith, storyOf, textsOf } from '../src/hand/model';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { BLOCKED_MESSAGE, hasBlockedWord } from './wordFilter';
import { accessCards, byCode, claimCard, contentsOf, isRecipient, MAX_VIDEO_BYTES, MAX_VIDEOS, mayRead, redeemPass, releaseCard, sealedView, videosOf, voicesOf, type Contents } from './letter';
import { ensureMe, findMe } from './me';
import { vBlock, vHand, vImage, vLook, vVideo } from './schema';

const CODE_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // no 0/o, 1/l
const CODE_LENGTH = 8;

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

async function imageUrl(ctx: QueryCtx, img: Infer<typeof vImage>) {
  return { uri: (await ctx.storage.getUrl(img.storageId)) ?? '', width: img.width, height: img.height };
}

const fileUrl = async (ctx: QueryCtx, id: Id<'_storage'>) => (await ctx.storage.getUrl(id)) ?? '';

/** A handmade card in one piece, with addresses for its files. */
async function handUrls(ctx: QueryCtx, { outside, back }: Contents) {
  if (!outside || !back) return undefined;
  return mapFiles({ ...outside, h: back.h, items: back.items, ink: back.ink }, {
    image: (i) => imageUrl(ctx, i),
    video: async (f) => ({ uri: await fileUrl(ctx, f.storageId), poster: await imageUrl(ctx, f.poster), seconds: f.seconds }),
    audio: (id) => fileUrl(ctx, id),
  });
}

async function outsideUrls(ctx: QueryCtx, c: Doc<'cards'>) {
  if (!c.outside) return undefined;
  const { stamp, ...rest } = c.outside;
  return { ...rest, ...(stamp ? { stamp: await imageUrl(ctx, stamp) } : {}) };
}

async function blockUrls(ctx: QueryCtx, b: Infer<typeof vBlock>, videos: boolean) {
  switch (b.kind) {
    case 'video': {
      const poster = await imageUrl(ctx, b.video.poster);
      if (!videos) return { kind: 'photo' as const, image: poster };
      return { kind: b.kind, video: { uri: (await ctx.storage.getUrl(b.video.storageId)) ?? '', poster, seconds: b.video.seconds } };
    }
    case 'text':
      return b;
    case 'photoPair':
      return { kind: b.kind, left: await imageUrl(ctx, b.left), right: await imageUrl(ctx, b.right) };
    default:
      return { kind: b.kind, image: await imageUrl(ctx, b.image) };
  }
}

export const send = mutation({
  args: {
    key: v.string(),
    senderName: v.string(),
    recipientLabel: v.string(),
    look: vLook,
    front: vImage,
    story: v.array(vBlock),
    /** A handmade card: then the story is empty. */
    hand: v.optional(vHand),
    arrivesAt: v.number(),
  },
  handler: async (ctx, a) => {
    const me = await ensureMe(ctx, a.key);
    const senderName = a.senderName.trim().slice(0, 40);
    const recipientLabel = a.recipientLabel.trim().slice(0, 40);
    if (!senderName || !recipientLabel) throw new ConvexError('Add your name and who it’s for');
    if (me.banned) throw new ConvexError('This phone can no longer send letters on Postling.');
    const texts = [senderName, recipientLabel, ...a.story.flatMap((b) => (b.kind === 'text' ? [b.text] : [])), ...(a.hand ? textsOf(a.hand) : [])];
    if (texts.some(hasBlockedWord)) throw new ConvexError(BLOCKED_MESSAGE);
    if (a.story.length > 60) throw new ConvexError('That story is too long');
    const back = a.hand ? { h: a.hand.h, items: a.hand.items, ink: a.hand.ink } : null;
    if (a.hand) {
      const wrong = problemWith(a.hand);
      if (wrong) throw new ConvexError(wrong);
      if (isBlank(a.hand)) throw new ConvexError('Put something on the card first');
    }
    for (const id of voicesOf({ back })) {
      const file = await ctx.db.system.get('_storage', id);
      if (!file?.contentType?.startsWith('audio/')) throw new ConvexError('Your voice didn’t arrive');
      if (file.size > LIMITS.voiceBytes) throw new ConvexError('That recording is too long');
    }
    const videos = videosOf({ story: a.story, back });
    if (videos.length > MAX_VIDEOS) throw new ConvexError(`A card holds up to ${MAX_VIDEOS} videos`);
    for (const { storageId } of videos) {
      const file = await ctx.db.system.get('_storage', storageId);
      if (!file?.contentType?.startsWith('video/')) throw new ConvexError('That video didn’t arrive');
      if (file.size > MAX_VIDEO_BYTES) throw new ConvexError('That video is too big');
    }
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
      story: a.hand ? [] : a.story,
      ...(a.hand ? { outside: outsideOf(a.hand) } : {}),
      sentAt: now,
      arrivesAt,
      arrived: false,
    });
    if (back) await ctx.db.insert('backs', { cardId: id, ...back });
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
    return c ? sealedView(c, me?._id, !!me && (await isRecipient(ctx, c, me._id))) : null;
  },
});

/** The first person other than the sender to open the link becomes its only recipient. */
export const claim = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    return claimCard(ctx, await ensureMe(ctx, key), code);
  },
});

/** The recipient's private link: opens their letter on one more phone or browser of theirs. */
export const redeem = mutation({
  args: { key: v.string(), code: v.string(), pass: v.string() },
  handler: async (ctx, { key, code, pass }) => {
    return redeemPass(ctx, await ensureMe(ctx, key), code, pass);
  },
});

/** The sender lets the link work again, for when the wrong person took it or the right one lost it. */
export const release = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || c.senderId !== me._id) throw new ConvexError('Not your card');
    await releaseCard(ctx, c);
  },
});

export const open = query({
  // Apps from before videos don't send `videos`; they get the still as a photo. Apps from
  // before handmade cards don't send `hand`; they get one as a plain story.
  args: { key: v.string(), code: v.string(), videos: v.optional(v.boolean()), hand: v.optional(v.boolean()) },
  handler: async (ctx, { key, code, videos, hand }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !(await mayRead(ctx, c, me?._id))) return null;
    const all = await contentsOf(ctx, c);
    const story = all.back && !hand ? storyOf({ ...all.back, ...all.outside! }) : c.story;
    return {
      ...sealedView(c, me!._id, true),
      id: c._id,
      hand: hand ? await handUrls(ctx, all) : undefined,
      front: await imageUrl(ctx, c.front),
      story: await Promise.all(story.map((b) => blockUrls(ctx, b, !!videos))),
      openedAt: c.openedAt ?? null,
      heartedAt: c.heartedAt ?? null,
    };
  },
});

async function recipientCard(ctx: QueryCtx, key: string, code: string) {
  const c = await byCode(ctx, code);
  const me = await findMe(ctx, key);
  if (!c || !me || !c.arrived || !(await isRecipient(ctx, c, me._id))) throw new ConvexError('Not your card to open');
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
    const [sent, claimed, shared] = await Promise.all([
      ctx.db.query('cards').withIndex('by_sender', (q) => q.eq('senderId', me._id)).order('desc').take(200),
      ctx.db.query('cards').withIndex('by_recipient', (q) => q.eq('recipientId', me._id)).order('desc').take(200),
      accessCards(ctx, me._id),
    ]);
    const blocked = new Set(
      (await ctx.db.query('blocks').withIndex('by_user', (q) => q.eq('userId', me._id)).collect()).map((b) => b.blockedId),
    );
    const received = [...claimed, ...shared];
    const entries = await Promise.all(
      [...sent.map((c) => ['sent', c] as const), ...received.filter((c) => !blocked.has(c.senderId)).map((c) => ['received', c] as const)].map(async ([direction, c]) => {
        const readable = await mayRead(ctx, c, me._id);
        return {
          ...sealedView(c, me._id, true),
          id: c._id,
          direction,
          opened: !!c.openedAt,
          front: readable ? await imageUrl(ctx, c.front) : undefined,
          outside: readable ? await outsideUrls(ctx, c) : undefined,
        };
      }),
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
    if (!c || !me || (c.senderId !== me._id && !(await isRecipient(ctx, c, me._id))) || c.arrived) return;
    if (c.deliveryJob) await ctx.scheduler.cancel(c.deliveryJob);
    await ctx.db.patch('cards', c._id, { arrivesAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.delivery.arrive, { cardId: c._id });
  },
});
