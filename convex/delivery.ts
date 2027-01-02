import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation } from './_generated/server';
import { recipientDevices } from './letter';

/** Runs at the card's arrival time: it lands, and the recipient's phone or browser is told. */
export const arrive = internalMutation({
  args: { cardId: v.id('cards') },
  handler: async (ctx, { cardId }) => {
    const c = await ctx.db.get('cards', cardId);
    if (!c || c.arrived) return;
    await ctx.db.patch('cards', cardId, { arrived: true, deliveryJob: undefined });
    const news = {
      title: 'Your letter has landed',
      body: c.outside?.openWhen ? `${c.senderName} sent one to open ${c.outside.openWhen}.` : `A letter from ${c.senderName} is here. Open it when you're ready.`,
      code: c.code,
    };
    for (const userId of await recipientDevices(ctx, c)) {
      const to = await ctx.db.get('users', userId);
      if (to?.pushToken) await ctx.scheduler.runAfter(0, internal.delivery.push, { token: to.pushToken, ...news });
      const browsers = await ctx.db
        .query('webPush')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .take(5);
      for (const { _id: id, endpoint, p256dh, auth } of browsers) {
        await ctx.scheduler.runAfter(0, internal.webPush.push, { id, endpoint, p256dh, auth, ...news });
      }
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
