import { v } from 'convex/values';

import { internalMutation, internalQuery, type QueryCtx } from './_generated/server';
import { byCode, claimCard, contentsOf, isRecipient, redeemPass, reportCard, sealedView } from './letter';
import { ensureMe, findMe } from './me';

/**
 * What the letter page (convex/http.ts) needs. The browser never holds its
 * own key: it sits in a cookie only the server can read.
 */

async function find(ctx: QueryCtx, code: string, key: string | null) {
  const c = await byCode(ctx, code);
  const me = key ? await findMe(ctx, key) : null;
  return { c, me, yours: !!c && !!me && (await isRecipient(ctx, c, me._id)) };
}

/** The sealed envelope, and whether it's this browser's to open. */
export const view = internalQuery({
  args: { code: v.string(), key: v.union(v.string(), v.null()) },
  handler: async (ctx, { code, key }) => {
    const { c, yours } = await find(ctx, code, key);
    if (!c) return null;
    const { senderName, recipientLabel, look, sentAt, arrivesAt, arrived, openWhen } = sealedView(c, undefined, yours);
    return {
      code: c.code,
      senderName,
      recipientLabel,
      look,
      sentAt,
      arrivesAt,
      arrived,
      openWhen: openWhen ?? null,
      who: yours ? ('yours' as const) : c.recipientId ? ('other' as const) : ('new' as const),
      opened: yours && !!c.openedAt,
    };
  },
});

export const claim = internalMutation({
  args: { code: v.string(), key: v.string(), pass: v.optional(v.string()) },
  handler: async (ctx, { code, key, pass }) => {
    if (!(await byCode(ctx, code))) return 'not-found' as const;
    const me = await ensureMe(ctx, key);
    return pass ? redeemPass(ctx, me, code, pass) : claimCard(ctx, me, code);
  },
});

/** The letter itself, once it has landed. Images are file ids: the page asks for them one by one. */
export const letter = internalQuery({
  args: { code: v.string(), key: v.union(v.string(), v.null()) },
  handler: async (ctx, { code, key }) => {
    const { c, yours } = await find(ctx, code, key);
    if (!c || !yours || !c.arrived) return null;
    return { ...(await contentsOf(ctx, c)), heartedAt: c.heartedAt ?? null };
  },
});

/** The recipient broke the seal, sent a heart, or reported the letter. */
export const act = internalMutation({
  args: {
    code: v.string(),
    key: v.union(v.string(), v.null()),
    act: v.union(v.literal('opened'), v.literal('heart'), v.literal('report')),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, { code, key, act, reason }) => {
    const { c, me, yours } = await find(ctx, code, key);
    if (!c || !me || !yours || !c.arrived) return false;
    if (act === 'opened' && !c.openedAt) await ctx.db.patch('cards', c._id, { openedAt: Date.now() });
    if (act === 'heart' && !c.heartedAt) await ctx.db.patch('cards', c._id, { heartedAt: Date.now() });
    if (act === 'report') await reportCard(ctx, c, me._id, reason ?? '');
    return true;
  },
});

/** The secret for the recipient's private link. The same one each time. */
export const pass = internalMutation({
  args: { code: v.string(), key: v.union(v.string(), v.null()), fresh: v.string() },
  handler: async (ctx, { code, key, fresh }) => {
    const { c, yours } = await find(ctx, code, key);
    if (!c || !yours) return null;
    if (!c.recipientPass) await ctx.db.patch('cards', c._id, { recipientPass: fresh });
    return c.recipientPass ?? fresh;
  },
});

export const subscribe = internalMutation({
  args: { code: v.string(), key: v.union(v.string(), v.null()), endpoint: v.string(), p256dh: v.string(), auth: v.string() },
  handler: async (ctx, { code, key, endpoint, p256dh, auth }) => {
    const { me, yours } = await find(ctx, code, key);
    if (!me || !yours) return false;
    const old = await ctx.db
      .query('webPush')
      .withIndex('by_endpoint', (q) => q.eq('endpoint', endpoint))
      .first();
    const row = { userId: me._id, endpoint, p256dh, auth };
    if (old) await ctx.db.patch('webPush', old._id, row);
    else await ctx.db.insert('webPush', row);
    return true;
  },
});

export const unsubscribe = internalMutation({
  args: { id: v.id('webPush') },
  handler: async (ctx, { id }) => {
    if (await ctx.db.get('webPush', id)) await ctx.db.delete('webPush', id);
  },
});

export const vapid = internalQuery({
  args: {},
  handler: async (ctx) => ctx.db.query('vapid').first(),
});

/** Keeps the first key pair ever offered, so two visitors at once can't end up with different ones. */
export const keepVapid = internalMutation({
  args: { publicKey: v.string(), privateKey: v.string() },
  handler: async (ctx, pair) => {
    const kept = await ctx.db.query('vapid').first();
    if (kept) return kept.publicKey;
    await ctx.db.insert('vapid', pair);
    return pair.publicKey;
  },
});
