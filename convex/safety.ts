import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, type QueryCtx } from './_generated/server';
import { findMe } from './me';

async function cardByCode(ctx: QueryCtx, code: string) {
  return ctx.db
    .query('cards')
    .withIndex('by_code', (q) => q.eq('code', code.trim().toLowerCase()))
    .unique();
}

/** True if `userId` has blocked `senderId`. */
export async function isBlocked(ctx: QueryCtx, userId: Id<'users'>, senderId: Id<'users'>) {
  const b = await ctx.db
    .query('blocks')
    .withIndex('by_user', (q) => q.eq('userId', userId).eq('blockedId', senderId))
    .first();
  return !!b;
}

/** The recipient flags a letter as abusive or unwanted. */
export const report = mutation({
  args: { key: v.string(), code: v.string(), reason: v.string() },
  handler: async (ctx, { key, code, reason }) => {
    const c = await cardByCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || c.recipientId !== me._id) throw new ConvexError('Only the person a letter is for can report it');
    await ctx.db.insert('reports', {
      cardId: c._id,
      code: c.code,
      reporterId: me._id,
      senderId: c.senderId,
      reason: reason.trim().slice(0, 500) || 'No reason given',
      at: Date.now(),
    });
  },
});

/** The recipient never wants letters from this sender again; their letters disappear from this person's box. */
export const blockSender = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await cardByCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || c.recipientId !== me._id) throw new ConvexError('Only the person a letter is for can block its sender');
    if (!(await isBlocked(ctx, me._id, c.senderId))) await ctx.db.insert('blocks', { userId: me._id, blockedId: c.senderId });
  },
});

/**
 * Delete everything this phone has put into Postling: the letters it sent
 * (with their photos), its name and push token, and its blocks. Letters it
 * received stay locked to it, so they can never pass to anyone else.
 */
export const deleteMe = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const me = await findMe(ctx, key);
    if (!me) return;
    const sent = await ctx.db
      .query('cards')
      .withIndex('by_sender', (q) => q.eq('senderId', me._id))
      .collect();
    for (const c of sent) {
      if (c.deliveryJob && !c.arrived) await ctx.scheduler.cancel(c.deliveryJob);
      const files = [c.front.storageId];
      for (const b of c.story) {
        if (b.kind === 'photo' || b.kind === 'handwriting') files.push(b.image.storageId);
        if (b.kind === 'photoPair') files.push(b.left.storageId, b.right.storageId);
      }
      for (const f of files) await ctx.storage.delete(f).catch(() => {});
      for (const r of await ctx.db.query('reports').withIndex('by_card', (q) => q.eq('cardId', c._id)).collect()) await ctx.db.delete('reports', r._id);
      await ctx.db.delete('cards', c._id);
    }
    for (const b of await ctx.db.query('blocks').withIndex('by_user', (q) => q.eq('userId', me._id)).collect()) await ctx.db.delete('blocks', b._id);
    await ctx.db.delete('users', me._id);
  },
});
