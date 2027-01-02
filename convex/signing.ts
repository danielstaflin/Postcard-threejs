import { ConvexError, v } from 'convex/values';

import { okLine, SIGN_STRIP } from '../src/hand/model';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { ensureMe, findMe } from './me';
import { vLine } from './schema';
import { BLOCKED_MESSAGE, hasBlockedWord } from './wordFilter';

/**
 * "Let others sign it first": before a card is sealed, its sender passes a
 * link round (/sign/<code>). Each person gets a strip of the card's paper,
 * writes a line with their finger and adds their name. They see who it's for
 * and what the others wrote, never what's on the card.
 */
const WEEK = 7 * 24 * 60 * 60 * 1000;

const byRoundCode = (ctx: QueryCtx, code: string) =>
  ctx.db
    .query('signRounds')
    .withIndex('by_code', (q) => q.eq('code', code))
    .unique();

const linesIn = (ctx: QueryCtx, roundId: Id<'signRounds'>) =>
  ctx.db
    .query('signatures')
    .withIndex('by_round', (q) => q.eq('roundId', roundId))
    .take(SIGN_STRIP.max);

async function endRound(ctx: MutationCtx, id: Id<'signRounds'>) {
  for (const s of await linesIn(ctx, id)) await ctx.db.delete('signatures', s._id);
  if (await ctx.db.get('signRounds', id)) await ctx.db.delete('signRounds', id);
}

/** Every card this person has going round. */
export async function endRounds(ctx: MutationCtx, ownerId: Id<'users'>) {
  for (const r of await ctx.db.query('signRounds').withIndex('by_owner', (q) => q.eq('ownerId', ownerId)).collect()) await endRound(ctx, r._id);
}

/** A card is passed round one at a time: a new round ends the one before. */
export const start = mutation({
  args: { key: v.string(), from: v.string(), to: v.string(), paper: v.string() },
  handler: async (ctx, { key, from, to, paper }) => {
    const me = await ensureMe(ctx, key);
    if (me.banned) throw new ConvexError('This phone can no longer send letters on Postling.');
    const names = [from, to].map((n) => n.trim().slice(0, 40));
    if (!names[1]) throw new ConvexError('Write who the card is for first');
    if (names.some(hasBlockedWord)) throw new ConvexError(BLOCKED_MESSAGE);
    await endRounds(ctx, me._id);
    const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
    const id = await ctx.db.insert('signRounds', { code, ownerId: me._id, from: names[0], to: names[1], paper, expiresAt: Date.now() + WEEK });
    await ctx.scheduler.runAfter(WEEK, internal.signing.expire, { id });
    return code;
  },
});

/** The lines so far, for the sender's own app. Null once the round is over. */
export const lines = query({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const r = await byRoundCode(ctx, code);
    const me = await findMe(ctx, key);
    if (!r || !me || r.ownerId !== me._id) return null;
    return (await linesIn(ctx, r._id)).map((s) => ({ id: s._id as string, name: s.name, lines: s.lines }));
  },
});

/** The card came back: the link stops working and the strips are thrown away. */
export const end = mutation({
  args: { key: v.string(), code: v.string() },
  handler: async (ctx, { key, code }) => {
    const r = await byRoundCode(ctx, code);
    const me = await findMe(ctx, key);
    if (r && me && r.ownerId === me._id) await endRound(ctx, r._id);
  },
});

export const expire = internalMutation({
  args: { id: v.id('signRounds') },
  handler: async (ctx, { id }) => endRound(ctx, id),
});

/** What someone with the link sees. */
export const view = internalQuery({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const r = await byRoundCode(ctx, code);
    if (!r || r.expiresAt < Date.now()) return null;
    const signed = await linesIn(ctx, r._id);
    return { code, from: r.from, to: r.to, paper: r.paper, full: signed.length >= SIGN_STRIP.max, signed: signed.map(({ name, lines }) => ({ name, lines })) };
  },
});

export const add = internalMutation({
  args: { code: v.string(), name: v.string(), lines: v.array(vLine) },
  handler: async (ctx, { code, name: raw, lines }) => {
    const r = await byRoundCode(ctx, code);
    if (!r || r.expiresAt < Date.now()) return 'gone' as const;
    const name = raw.trim().slice(0, 24);
    if (!name || !lines.length || !lines.every((l) => okLine(l) && !l.hex) || lines.reduce((n, l) => n + l.d.length, 0) > SIGN_STRIP.ink) return 'bad' as const;
    if (hasBlockedWord(name)) return 'words' as const;
    if ((await linesIn(ctx, r._id)).length >= SIGN_STRIP.max) return 'full' as const;
    await ctx.db.insert('signatures', { roundId: r._id, name, lines });
    return 'signed' as const;
  },
});
