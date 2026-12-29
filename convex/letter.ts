import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';

/** Videos one card can hold, and how big each may be. src/lib/video.ts keeps the app within the same limits. */
export const MAX_VIDEOS = 3;
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

/** How many more phones and browsers one private link can open. */
const MAX_EXTRA_DEVICES = 4;

/** Every picture on the card in reading order: photos, handwriting and the stills of videos. */
export function imagesOf({ front, story }: Pick<Doc<'cards'>, 'front' | 'story'>) {
  return [
    front,
    ...story.flatMap((b) => {
      switch (b.kind) {
        case 'text':
          return [];
        case 'photoPair':
          return [b.left, b.right];
        case 'video':
          return [b.video.poster];
        default:
          return [b.image];
      }
    }),
  ];
}

/** Every video on the card in reading order. */
export function videosOf({ story }: Pick<Doc<'cards'>, 'story'>) {
  return story.flatMap((b) => (b.kind === 'video' ? [b.video] : []));
}

export async function byCode(ctx: QueryCtx, code: string) {
  return ctx.db
    .query('cards')
    .withIndex('by_code', (q) => q.eq('code', code.trim().toLowerCase()))
    .unique();
}

/** What anyone with the link may see: never content. */
export function sealedView(c: Doc<'cards'>, me?: Id<'users'>) {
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

/** The person who claimed the card, on whichever of their devices. */
export async function isRecipient(ctx: QueryCtx, c: Doc<'cards'>, me: Id<'users'>) {
  if (c.recipientId === me) return true;
  const row = await ctx.db
    .query('cardAccess')
    .withIndex('by_card', (q) => q.eq('cardId', c._id).eq('userId', me))
    .first();
  return !!row;
}

/** The sender may always read their card; the recipient once it has arrived. */
export async function mayRead(ctx: QueryCtx, c: Doc<'cards'>, me: Id<'users'> | undefined) {
  if (!me) return false;
  return c.senderId === me || (c.arrived && (await isRecipient(ctx, c, me)));
}

/** True if `userId` has blocked `senderId`. */
export async function isBlocked(ctx: QueryCtx, userId: Id<'users'>, senderId: Id<'users'>) {
  const b = await ctx.db
    .query('blocks')
    .withIndex('by_user', (q) => q.eq('userId', userId).eq('blockedId', senderId))
    .first();
  return !!b;
}

/** The first person other than the sender to claim the card becomes its only recipient. */
export async function claimCard(ctx: MutationCtx, me: Doc<'users'>, code: string) {
  const c = await byCode(ctx, code);
  if (!c) return 'not-found' as const;
  if (c.senderId === me._id) return 'own-card' as const;
  if (await isRecipient(ctx, c, me._id)) return 'already-yours' as const;
  if (c.recipientId) return 'not-for-you' as const;
  if (await isBlocked(ctx, me._id, c.senderId)) return 'not-found' as const;
  await ctx.db.patch('cards', c._id, { recipientId: me._id });
  return 'claimed' as const;
}

/** Lets one more of the recipient's devices in, if it brings the card's private pass. */
export async function redeemPass(ctx: MutationCtx, me: Doc<'users'>, code: string, pass: string) {
  const c = await byCode(ctx, code);
  if (!c) return 'not-found' as const;
  if (c.senderId === me._id) return 'own-card' as const;
  if (await isRecipient(ctx, c, me._id)) return 'already-yours' as const;
  if (!c.recipientPass || c.recipientPass !== pass) return 'not-for-you' as const;
  if (await isBlocked(ctx, me._id, c.senderId)) return 'not-found' as const;
  const others = await deviceRows(ctx, c._id);
  if (others.length >= MAX_EXTRA_DEVICES) return 'not-for-you' as const;
  await ctx.db.insert('cardAccess', { cardId: c._id, userId: me._id });
  return 'claimed' as const;
}

function deviceRows(ctx: QueryCtx, cardId: Id<'cards'>) {
  return ctx.db
    .query('cardAccess')
    .withIndex('by_card', (q) => q.eq('cardId', cardId))
    .take(MAX_EXTRA_DEVICES);
}

/** Everyone to tell when the card lands: the recipient, on each of their devices. */
export async function recipientDevices(ctx: QueryCtx, c: Doc<'cards'>): Promise<Id<'users'>[]> {
  if (!c.recipientId) return [];
  return [c.recipientId, ...(await deviceRows(ctx, c._id)).map((r) => r.userId)];
}

/** Forgets who claimed the card, on every device, so the plain link works once more. */
export async function releaseCard(ctx: MutationCtx, c: Doc<'cards'>) {
  for (const row of await deviceRows(ctx, c._id)) await ctx.db.delete('cardAccess', row._id);
  await ctx.db.patch('cards', c._id, { recipientId: undefined, recipientPass: undefined, openedAt: undefined });
}

/** Cards this device got into with a private link. */
export async function accessCards(ctx: QueryCtx, me: Id<'users'>): Promise<Doc<'cards'>[]> {
  const rows = await ctx.db
    .query('cardAccess')
    .withIndex('by_user', (q) => q.eq('userId', me))
    .order('desc')
    .take(200);
  const cards = await Promise.all(rows.map((r) => ctx.db.get('cards', r.cardId)));
  return cards.filter((c) => c !== null);
}

export async function reportCard(ctx: MutationCtx, c: Doc<'cards'>, reporterId: Id<'users'>, reason: string) {
  await ctx.db.insert('reports', {
    cardId: c._id,
    code: c.code,
    reporterId,
    senderId: c.senderId,
    reason: reason.trim().slice(0, 500) || 'No reason given',
    at: Date.now(),
  });
}
