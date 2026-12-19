import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation } from './_generated/server';

/** Runs at the card's arrival time: it lands, and the recipient's phone is told. */
export const arrive = internalMutation({
  args: { cardId: v.id('cards') },
  handler: async (ctx, { cardId }) => {
    const c = await ctx.db.get('cards', cardId);
    if (!c || c.arrived) return;
    await ctx.db.patch('cards', cardId, { arrived: true, deliveryJob: undefined });
    const to = c.recipientId ? await ctx.db.get('users', c.recipientId) : null;
    if (to?.pushToken) {
      await ctx.scheduler.runAfter(0, internal.delivery.push, {
        token: to.pushToken,
        title: 'Your letter has landed',
        body: `A letter from ${c.senderName} is here. Open it when you're ready.`,
        code: c.code,
      });
    }
  },
});

/** Sends one notification through Expo's push service. */
export const push = internalAction({
  args: { token: v.string(), title: v.string(), body: v.string(), code: v.string() },
  handler: async (_ctx, { token, title, body, code }) => {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to: token, title, body, sound: 'default', data: { url: `/c/${code}` } }),
    });
    if (!res.ok) console.error('push failed', res.status, await res.text());
  },
});
