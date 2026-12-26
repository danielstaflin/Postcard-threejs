import { ConvexError } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';

/** Hex SHA-256 of the device key; the key itself is never stored. */
export async function hashKey(key: string): Promise<string> {
  if (key.length < 32) throw new ConvexError('Bad device key');
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The person this device key belongs to, or null if it's never been seen. */
export async function findMe(ctx: QueryCtx, key: string): Promise<Doc<'users'> | null> {
  const keyHash = await hashKey(key);
  return ctx.db
    .query('users')
    .withIndex('by_keyHash', (q) => q.eq('keyHash', keyHash))
    .unique();
}

/** Like findMe, but creates the person on first use. */
export async function ensureMe(ctx: MutationCtx, key: string): Promise<Doc<'users'>> {
  const found = await findMe(ctx, key);
  if (found) return found;
  const id = await ctx.db.insert('users', { keyHash: await hashKey(key) });
  return (await ctx.db.get('users', id))!;
}
