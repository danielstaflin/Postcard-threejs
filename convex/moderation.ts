import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { internalMutation, internalQuery } from './_generated/server';
import { byCode, deleteCard } from './letter';

/**
 * Acting on reports (App Review guideline 1.2: remove the content and the
 * person who posted it). Run these from the Convex dashboard, under Functions:
 *   moderation:reports            open reports, newest first
 *   moderation:removeLetter       { code } takes one letter down for everyone
 *   moderation:banSender          { code } takes down every letter that sender sent and stops them sending more
 *   moderation:dismissReport      { code } closes the reports on a letter you looked at and kept
 */

export const reports = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('reports').order('desc').take(100);
    return rows.map((r) => ({ code: r.code, reason: r.reason, at: new Date(r.at).toISOString() }));
  },
});

export const removeLetter = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const c = await byCode(ctx, code);
    if (!c) throw new ConvexError('No letter with that code');
    await deleteCard(ctx, c);
  },
});

export const banSender = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const c = await byCode(ctx, code);
    if (!c) throw new ConvexError('No letter with that code');
    const senderId: Id<'users'> = c.senderId;
    for (const s of await ctx.db.query('cards').withIndex('by_sender', (q) => q.eq('senderId', senderId)).collect()) await deleteCard(ctx, s);
    await ctx.db.patch('users', senderId, { banned: true });
    return { removed: true };
  },
});

export const dismissReport = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const c = await byCode(ctx, code);
    if (!c) return;
    for (const r of await ctx.db.query('reports').withIndex('by_card', (q) => q.eq('cardId', c._id)).collect()) await ctx.db.delete('reports', r._id);
  },
});
