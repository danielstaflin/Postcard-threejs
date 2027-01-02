import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { assetVersion } from './letterAssets.generated';
import type { Line } from '../src/hand/model';

/** The page behind "Let others sign it first": a strip of paper to write on with a finger. Built from web/sign. */
const HEADERS = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const codeIn = (req: Request) => /^\/sign\/([a-z0-9]{12})$/.exec(new URL(req.url).pathname)?.[1] ?? null;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, 'content-type': 'application/json' } });

export const get = httpAction(async (ctx, req) => {
  const code = codeIn(req);
  const view = code ? await ctx.runQuery(internal.signing.view, { code }) : null;
  const v = `/w/${assetVersion}`;
  const title = view ? `Sign the card for ${esc(view.to)}` : 'Postling';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="theme-color" content="#E7D3B4">
<meta property="og:title" content="${title}">
<meta property="og:description" content="Write a line with your finger before it’s sealed.">
<meta property="og:image" content="https://${new URL(req.url).host}${v}/preview.jpg">
<link rel="icon" href="${v}/icon.png">
<link rel="stylesheet" href="${v}/sign.css">
</head>
<body>
<main id="app"><noscript><h1>${title}</h1><p>Turn on JavaScript in your browser to sign it.</p></noscript></main>
<script>window.__SIGN=${JSON.stringify(view).replace(/</g, '\\u003c')}</script>
<script src="${v}/sign.js"></script>
</body>
</html>`;
  return new Response(html, {
    status: view ? 200 : 404,
    headers: {
      ...HEADERS,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    },
  });
});

export const post = httpAction(async (ctx, req) => {
  const code = codeIn(req);
  if (!code || !(req.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'bad-request' }, 400);
  const raw = await req.text();
  if (raw.length > 40_000) return json({ result: 'bad' }, 400);
  let body: { name?: unknown; lines?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ result: 'bad' }, 400);
  }
  const ok = typeof body.name === 'string' && Array.isArray(body.lines) && body.lines.every((l) => l && typeof l.c === 'number' && typeof l.d === 'string');
  if (!ok) return json({ result: 'bad' }, 400);
  const lines = (body.lines as Line[]).map(({ c, d }) => ({ c, d }));
  return json({ result: await ctx.runMutation(internal.signing.add, { code, name: body.name as string, lines }) });
});
