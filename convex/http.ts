import { httpRouter } from 'convex/server';

import { api } from './_generated/api';
import { httpAction } from './_generated/server';
import { privacy, support } from './pages';

const http = httpRouter();

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The page a card link opens (<deployment>.convex.site/c/<code>) until
 * Postling has its own domain. It shows who the letter is from, never what's
 * in it, and opens the app.
 */
http.route({
  pathPrefix: '/c/',
  method: 'GET',
  handler: httpAction(async (ctx, req) => {
    const code = new URL(req.url).pathname.split('/')[2] ?? '';
    const card = /^[a-z0-9]{4,16}$/i.test(code) ? await ctx.runQuery(api.cards.sealed, { code }) : null;
    const from = card ? esc(card.senderName) : null;
    const appUrl = `postling://c/${encodeURIComponent(code)}`;
    const title = from ? `A letter from ${from}` : 'Postling';
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta property="og:title" content="${title}">
<meta property="og:description" content="${from ? 'It’s sealed until it lands. Open it in Postling.' : 'Slow letters with a dove.'}">
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F3EEE6;color:#2A2623;font:17px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:360px;padding:32px 24px;text-align:center}
h1{font:400 30px/1.2 Georgia,serif;margin:0 0 12px}
p{color:#6B6159;margin:0 0 28px}
a.btn{display:block;background:#B5532F;color:#FBEFE6;text-decoration:none;font-weight:600;padding:16px;border-radius:16px;box-shadow:0 3px 0 #8a3d22}
</style></head><body><main>
<h1>${from ? `A letter from ${from}` : 'This link doesn’t lead to a letter'}</h1>
<p>${from ? 'It’s sealed until it lands. Open it in Postling to watch it fly in.' : 'Check that the whole link was copied.'}</p>
${from ? `<a class="btn" href="${appUrl}">Open in Postling</a>` : ''}
</main></body></html>`;
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }),
});

// The privacy policy and help page the App Store listing links to.
http.route({ path: '/privacy', method: 'GET', handler: privacy });
http.route({ path: '/support', method: 'GET', handler: support });

export default http;
