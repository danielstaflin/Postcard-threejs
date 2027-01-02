import { ConvexError, v } from 'convex/values';

import { mutation } from './_generated/server';
import { byCode, deleteCard, isBlocked, isRecipient, reportCard } from './letter';
import { findMe } from './me';
import { endRounds } from './signing';

/** The recipient flags a letter as abusive or unwanted. */
export const report = mutation({
  args: { key: v.string(), code: v.string(), reason: v.string() },
  handler: async (ctx, { key, code, reason }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || !(await isRecipient(ctx, c, me._id))) throw new ConvexError('Only the person a letter is for can report it');
    await reportCard(ctx, c, me._id, reason);
  },
});

/** The recipient never wants letters from this sender again; their letters disappear from this person's box. */
export const blockSender = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const c = await byCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!c || !me || !(await isRecipient(ctx, c, me._id))) throw new ConvexError('Only the person a letter is for can block its sender');
    if (!(await isBlocked(ctx, me._id, c.senderId))) await ctx.db.insert('blocks', { userId: me._id, blockedId: c.senderId });
  },
});

/**
 * Delete everything this phone has put into Postling: the letters it sent
 * (with their photos, videos and voices), its name and push token, and its blocks. Letters it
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
    for (const c of sent) await deleteCard(ctx, c);
    await endRounds(ctx, me._id);
    for (const b of await ctx.db.query('blocks').withIndex('by_user', (q) => q.eq('userId', me._id)).collect()) await ctx.db.delete('blocks', b._id);
    for (const w of await ctx.db.query('webPush').withIndex('by_user', (q) => q.eq('userId', me._id)).collect()) await ctx.db.delete('webPush', w._id);
    await ctx.db.delete('users', me._id);
  },
});
