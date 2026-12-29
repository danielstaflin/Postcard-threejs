import { v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { ensureMe, findMe } from './me';

export const me = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const me = await findMe(ctx, key);
    return me ? { id: me._id, name: me.name ?? null } : null;
  },
});

export const setName = mutation({
  args: { key: v.string(), name: v.string() },
  handler: async (ctx, { key, name }) => {
    const me = await ensureMe(ctx, key);
    await ctx.db.patch('users', me._id, { name: name.trim().slice(0, 40) || undefined });
  },
});

/** Where to send "your card has arrived". */
export const setPushToken = mutation({
  args: { key: v.string(), token: v.string() },
  handler: async (ctx, { key, token }) => {
    const me = await ensureMe(ctx, key);
    if (me.pushToken !== token) await ctx.db.patch('users', me._id, { pushToken: token });
  },
});

/** A short-lived address to upload one photo or video to. */
export const uploadUrl = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await ensureMe(ctx, key);
    return await ctx.storage.generateUploadUrl();
  },
});
