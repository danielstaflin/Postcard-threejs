import { mapFiles } from '../src/hand/model';
import { internal } from './_generated/api';
import { httpAction, type ActionCtx } from './_generated/server';
import { appStoreUrl } from './home';
import { imagesOf, videosOf, voicesOf } from './letter';
import { assetVersion, assets } from './letterAssets.generated';

/**
 * The page a card link opens, <site>/c/<code>: the whole letter in the
 * browser, with nothing to install. The page itself is built from web/letter
 * (npm run letter:build); this file serves it and guards what's inside.
 *
 * Who you are is a random key in a cookie that page scripts can't read. A
 * cookie set by the server also outlives Safari's seven-day limit on storage
 * written by scripts, which a letter that takes two weeks would run into.
 */
const COOKIE = '__Host-postling';
const COOKIE_AGE = 400 * 24 * 60 * 60; // the longest browsers allow

const CODE = /^[a-z0-9]{4,16}$/i;

const PAGE_HEADERS = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const randomHex = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

function readKey(req: Request): string | null {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('cookie') ?? '');
  return m ? m[1] : null;
}
const setKey = (key: string) => `${COOKIE}=${key}; Max-Age=${COOKIE_AGE}; Path=/; Secure; HttpOnly; SameSite=Lax`;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...PAGE_HEADERS, 'content-type': 'application/json', ...headers } });

const gone = () => json({ error: 'not-yours' }, 403);

/** /c/<code>/<what>/<which> */
function parts(req: Request) {
  const [, , code = '', what = '', which = ''] = new URL(req.url).pathname.split('/');
  return { code: CODE.test(code) ? code.toLowerCase() : null, what, which };
}

export const get = httpAction(async (ctx, req) => {
  const { code, what, which } = parts(req);
  const key = readKey(req);
  if (!code) return what ? json({ error: 'not-found' }, 404) : page(req, null, null);
  switch (what) {
    case '':
      return page(req, await ctx.runQuery(internal.web.view, { code, key }), key);
    case 'state':
      return json(await ctx.runQuery(internal.web.view, { code, key }));
    case 'letter':
      return letter(ctx, code, key);
    case 'photo':
      return photo(ctx, req, code, key, which);
    case 'video':
      return video(ctx, req, code, key, which);
    case 'voice':
      return voice(ctx, code, key, which);
    case 'landing.ics':
      return calendar(ctx, req, code, key);
    default:
      return json({ error: 'not-found' }, 404);
  }
});

export const post = httpAction(async (ctx, req) => {
  const { code, what } = parts(req);
  // Another site can't send JSON here without a preflight, and none is answered.
  if (!code || !(req.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'bad-request' }, 400);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (k: string, max = 600) => (typeof body[k] === 'string' ? (body[k] as string).slice(0, max) : '');
  const key = readKey(req);

  switch (what) {
    case 'claim': {
      const mine = key ?? randomHex();
      const result = await ctx.runMutation(internal.web.claim, { code, key: mine, pass: text('pass') || undefined });
      return json({ result }, 200, { 'set-cookie': setKey(mine) });
    }
    case 'opened':
    case 'heart':
    case 'report': {
      const ok = await ctx.runMutation(internal.web.act, { code, key, act: what, reason: text('reason') || undefined });
      return ok ? json({ ok }) : gone();
    }
    case 'pass': {
      const pass = await ctx.runMutation(internal.web.pass, { code, key, fresh: randomHex().slice(0, 32) });
      return pass ? json({ link: privateLink(req, code, pass) }) : gone();
    }
    case 'push-key': {
      const kept = await ctx.runQuery(internal.web.vapid, {});
      return json({ key: kept?.publicKey ?? (await ctx.runAction(internal.webPush.createVapid, {})) });
    }
    case 'subscribe': {
      const endpoint = text('endpoint', 2000);
      if (!/^https:\/\//.test(endpoint)) return json({ error: 'bad-request' }, 400);
      const ok = await ctx.runMutation(internal.web.subscribe, { code, key, endpoint, p256dh: text('p256dh'), auth: text('auth') });
      return ok ? json({ ok }) : gone();
    }
    default:
      return json({ error: 'not-found' }, 404);
  }
});

/** After the #, so it's never sent to a server or written to a log. */
const privateLink = (req: Request, code: string, pass: string) => `https://${new URL(req.url).host}/c/${code}#${pass}`;

type View = { senderName: string } & Record<string, unknown>;

function page(req: Request, view: View | null, key: string | null) {
  const v = `/w/${assetVersion}`;
  const title = view ? `A letter from ${esc(view.senderName)}` : 'Postling';
  const about = view ? 'It’s sealed until it lands. Tap to see it on its way.' : 'Slow letters, carried by a dove.';
  // Escaped so a name can't close the script tag.
  const state = JSON.stringify(view).replace(/</g, '\\u003c');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="theme-color" content="#F3EEE6">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Postling">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="https://${new URL(req.url).host}${v}/preview.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${v}/icon.png">
<link rel="apple-touch-icon" href="${v}/icon.png">
<link rel="preload" href="${v}/fonts/YoungSerif_400Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v}/letter.css">
</head>
<body>
<main id="app"><noscript><h1>${title}</h1><p>Turn on JavaScript in your browser to open it.</p></noscript></main>
<script>window.__LETTER=${state};window.__ASSETS=${JSON.stringify(v)};window.__STORE=${JSON.stringify(appStoreUrl())}</script>
<script src="${v}/letter.js"></script>
</body>
</html>`;
  return new Response(html, {
    status: view ? 200 : 404,
    headers: {
      ...PAGE_HEADERS,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy':
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' https://*.convex.cloud; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      // Every visit pushes the cookie's end date out again.
      ...(key ? { 'set-cookie': setKey(key) } : {}),
    },
  });
}

/** Pictures, videos and voices are asked for by number, in reading order, never by file address. */
async function letter(ctx: ActionCtx, code: string, key: string | null) {
  const l = await ctx.runQuery(internal.web.letter, { code, key });
  if (!l) return gone();
  let n = 0;
  let m = 0;
  const src = (i: { width: number; height: number }) => ({ uri: `/c/${code}/photo/${n++}`, width: i.width, height: i.height });
  const front = src(l.front);
  const story = l.story.map((b) => {
    if (b.kind === 'text') return b;
    if (b.kind === 'photoPair') return { kind: b.kind, left: src(b.left), right: src(b.right) };
    if (b.kind === 'video') return { kind: b.kind, video: { uri: `/c/${code}/video/${m++}`, poster: src(b.video.poster), seconds: b.video.seconds } };
    return { kind: b.kind, image: src(b.image) };
  });
  let k = 0;
  // The files are taken in the same order as imagesOf, videosOf and voicesOf count them.
  const hand =
    l.outside && l.back
      ? await mapFiles({ ...l.outside, h: l.back.h, items: l.back.items, ink: l.back.ink }, {
          image: src,
          video: (f) => ({ uri: `/c/${code}/video/${m++}`, poster: src(f.poster), seconds: f.seconds }),
          audio: () => `/c/${code}/voice/${k++}`,
        })
      : null;
  return json({ front, story, hand, heartedAt: l.heartedAt });
}

async function photo(ctx: ActionCtx, req: Request, code: string, key: string | null, which: string) {
  const l = await ctx.runQuery(internal.web.letter, { code, key });
  const img = l && /^\d{1,3}$/.test(which) ? imagesOf(l)[Number(which)] : undefined;
  const blob = img && (await ctx.storage.get(img.storageId));
  if (!blob) return gone();
  // Uploaded by a sender: only ever hand it over as a picture.
  const type = /^image\/(jpeg|png|webp|gif|heic|avif)$/.test(blob.type) ? blob.type : 'image/jpeg';
  const save = new URL(req.url).searchParams.has('save');
  return new Response(blob, {
    headers: {
      ...PAGE_HEADERS,
      'content-type': type,
      'cache-control': 'private, max-age=86400',
      ...(save ? { 'content-disposition': `attachment; filename="postling-${code}-${which}.${type === 'image/png' ? 'png' : 'jpg'}"` } : {}),
    },
  });
}

/**
 * Playing goes to file storage, which can send a video piece by piece: iPhones
 * won't play one that arrives any other way. Saving comes from here, as a download.
 */
async function video(ctx: ActionCtx, req: Request, code: string, key: string | null, which: string) {
  const l = await ctx.runQuery(internal.web.letter, { code, key });
  const file = l && /^\d{1,2}$/.test(which) ? videosOf(l)[Number(which)] : undefined;
  if (!file) return gone();
  if (!new URL(req.url).searchParams.has('save')) {
    const url = await ctx.storage.getUrl(file.storageId);
    return url ? new Response(null, { status: 302, headers: { ...PAGE_HEADERS, location: url } }) : gone();
  }
  const blob = await ctx.storage.get(file.storageId);
  if (!blob) return gone();
  // Uploaded by a sender: only ever hand it over as a video.
  const type = /^video\/(mp4|webm|3gpp)$/.test(blob.type) ? blob.type : 'video/mp4';
  const ext = { 'video/webm': 'webm', 'video/3gpp': '3gp' }[type] ?? 'mp4';
  return new Response(blob, {
    headers: { ...PAGE_HEADERS, 'content-type': type, 'content-disposition': `attachment; filename="postling-${code}-video-${which}.${ext}"` },
  });
}

/** A voice plays from file storage too, for the same reason. */
async function voice(ctx: ActionCtx, code: string, key: string | null, which: string) {
  const l = await ctx.runQuery(internal.web.letter, { code, key });
  const id = l && /^\d$/.test(which) ? voicesOf(l)[Number(which)] : undefined;
  const url = id && (await ctx.storage.getUrl(id));
  return url ? new Response(null, { status: 302, headers: { ...PAGE_HEADERS, location: url } }) : gone();
}

/** A calendar entry at the moment it lands, with an alert and the private link: works on any phone without notifications. */
async function calendar(ctx: ActionCtx, req: Request, code: string, key: string | null) {
  const view = await ctx.runQuery(internal.web.view, { code, key });
  const pass = view && (await ctx.runMutation(internal.web.pass, { code, key, fresh: randomHex().slice(0, 32) }));
  if (!view || !pass) return gone();
  const at = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const safe = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  const link = privateLink(req, code, pass);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Postling//Letter//EN',
    'BEGIN:VEVENT',
    `UID:${code}@postling`,
    `DTSTAMP:${at(Date.now())}`,
    `DTSTART:${at(view.arrivesAt)}`,
    `DTEND:${at(view.arrivesAt + 15 * 60_000)}`,
    `SUMMARY:${safe(`A letter from ${view.senderName} lands`)}`,
    `DESCRIPTION:${safe(`Open it here: ${link}`)}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${safe(`A letter from ${view.senderName} has landed`)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { ...PAGE_HEADERS, 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="letter.ics"' },
  });
}

/** Calendar files wrap at 75 bytes; counting characters at 60 leaves room for accents. */
function fold(line: string) {
  const chars = Array.from(line);
  const out: string[] = [];
  while (chars.length) out.push(chars.splice(0, 60).join(''));
  return out.join('\r\n ');
}

/** The page's own files. Their address changes with their content, so browsers may keep them for good. */
export const asset = httpAction(async (_ctx, req) => {
  const [, , , ...rest] = new URL(req.url).pathname.split('/');
  return file(rest.join('/'), 'public, max-age=31536000, immutable');
});

/** Shows "your letter has landed" when the browser is closed. At the root so it covers every letter. */
export const serviceWorker = httpAction(async () => file('sw.js', 'no-cache'));

function file(name: string, cache: string) {
  const f = Object.prototype.hasOwnProperty.call(assets, name) ? assets[name] : undefined;
  if (!f) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=3600' } });
  const body = f.base64 ? Uint8Array.from(atob(f.body), (c) => c.charCodeAt(0)) : f.body;
  return new Response(body, { headers: { 'content-type': f.type, 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
}
