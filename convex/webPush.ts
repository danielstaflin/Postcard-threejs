'use node';

import { v } from 'convex/values';
import { generateVAPIDKeys, sendNotification } from 'web-push';

import { internal } from './_generated/api';
import { internalAction } from './_generated/server';

export const createVapid = internalAction({
  args: {},
  handler: async (ctx): Promise<string> => ctx.runMutation(internal.web.keepVapid, generateVAPIDKeys()),
});

/** Tells one browser that a letter has landed. */
export const push = internalAction({
  args: {
    id: v.id('webPush'),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    title: v.string(),
    body: v.string(),
    code: v.string(),
  },
  handler: async (ctx, { id, endpoint, p256dh, auth, title, body, code }) => {
    const pair = await ctx.runQuery(internal.web.vapid, {});
    const site = process.env.CONVEX_SITE_URL;
    if (!pair || !site) return;
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify({ title, body, url: `/c/${code}` }), {
        vapidDetails: { subject: site, publicKey: pair.publicKey, privateKey: pair.privateKey },
        TTL: 3 * 24 * 60 * 60,
        urgency: 'high',
      });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // The browser dropped the subscription (permission revoked, data cleared).
      if (status === 404 || status === 410) await ctx.runMutation(internal.web.unsubscribe, { id });
      else console.error('web push failed', status, e instanceof Error ? e.message : e);
    }
  },
});
