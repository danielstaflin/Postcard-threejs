// End-to-end check of the deployed backend, with three made-up devices:
// A sends a card, B opens the link first and becomes its only recipient,
// C (a forwarded link) is turned away. Run: node scripts/e2e-convex.mjs <convex url>
// Cleans up after itself: the sender deletes their data at the end.
import { Buffer } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';

const url = process.argv[2] ?? process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error('Pass the Convex URL');
const api = anyApi;
const client = new ConvexHttpClient(url);
const key = () => randomBytes(32).toString('hex');
const [A, B, C] = [key(), key(), key()];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

// A 1×1 PNG stands in for a photo.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const uploadUrl = await client.mutation(api.users.uploadUrl, { key: A });
const up = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png });
const { storageId } = await up.json();
check(!!storageId, 'photo upload');
const image = { storageId, width: 1, height: 1 };

const look = { envelope: 'olive', pattern: 'dots', sealMark: 'dove', seal: 'brass', paper: 'ruled', storyType: 'hand', ink: 'blueBlack' };
const sent = await client.mutation(api.cards.send, {
  key: A,
  senderName: 'Test sender',
  recipientLabel: 'Test friend',
  look,
  front: image,
  story: [{ kind: 'text', text: 'Hello from the end-to-end check.' }, { kind: 'photo', image }],
  arrivesAt: Date.now() + 6000,
});
check(/^[a-z2-9]{8}$/.test(sent.code), `send gives a code (${sent.code})`);
const refused = await client
  .mutation(api.cards.send, { key: A, senderName: 'Test sender', recipientLabel: 'Test friend', look, front: image, story: [{ kind: 'text', text: 'you r3tard' }], arrivesAt: Date.now() + 6000 })
  .then(() => false, (e) => /aren’t allowed/.test(String(e?.data ?? e)));
check(refused, 'words Postling doesn’t allow are held back');
const code = sent.code;

let s = await client.query(api.cards.sealed, { code, key: A });
check(s?.mine === true && s?.linkShared === false, 'sender sees it as theirs, link not sent yet');
await client.mutation(api.cards.markShared, { key: A, code });
s = await client.query(api.cards.sealed, { code, key: A });
check(s?.linkShared === true, 'markShared sticks');

check((await client.mutation(api.cards.claim, { key: A, code })) === 'own-card', 'sender opening own link is not a claim');
check((await client.mutation(api.cards.claim, { key: B, code })) === 'claimed', 'first opener claims it');
check((await client.mutation(api.cards.claim, { key: B, code })) === 'already-yours', 'claiming again is fine');
check((await client.mutation(api.cards.claim, { key: C, code })) === 'not-for-you', 'forwarded link is turned away');
check((await client.query(api.cards.open, { key: B, code })) === null, 'recipient cannot read it before it lands');
check((await client.query(api.cards.open, { key: C, code })) === null, 'stranger cannot read it');

const page = await fetch(url.replace('.convex.cloud', '.convex.site') + '/c/' + code).then((r) => r.text());
check(page.includes('Test sender'), 'link page names the sender');

await sleep(9000);
const o = await client.query(api.cards.open, { key: B, code });
check(!!o && o.story.length === 2 && typeof o.front?.uri === 'string', 'recipient reads it after it lands, with photo URLs');
check(o?.look?.pattern === 'dots' && o?.look?.sealMark === 'dove', 'the look comes through');
if (o?.front?.uri) check((await fetch(o.front.uri)).ok, 'photo URL downloads');
await client.mutation(api.cards.markOpened, { key: B, code });
await client.mutation(api.cards.heart, { key: B, code });
const boxA = await client.query(api.cards.box, { key: A });
const boxB = await client.query(api.cards.box, { key: B });
check(boxA.some((e) => e.code === code && e.direction === 'sent' && e.opened), 'sender’s keepsakes show it sent and opened');
check(boxB.some((e) => e.code === code && e.direction === 'received'), 'recipient’s keepsakes show it received');
check((await client.query(api.cards.open, { key: A, code }))?.heartedAt != null, 'sender sees the heart');

const site = url.replace('.convex.cloud', '.convex.site');
check((await fetch(site + '/privacy')).ok && (await fetch(site + '/support')).ok, 'privacy and help pages are up');
const front = await fetch(site + '/').then((r) => r.text());
const reel = /<video[^>]* src="([^"]+)"/.exec(front)?.[1];
check(front.includes('postling') && !front.includes('{{'), 'the front page is up');
check(reel && (await fetch(reel, { headers: { range: 'bytes=0-1' } })).status === 206, 'its film plays piece by piece (run npm run home:film if not)');
check((await fetch(site + '/terms')).ok, 'terms page is up');
await client.mutation(api.safety.report, { key: B, code, reason: 'end-to-end check' });
check(true, 'recipient can report');
await client.mutation(api.safety.blockSender, { key: B, code });
check(!(await client.query(api.cards.box, { key: B })).some((e) => e.code === code), 'blocking hides the sender’s letters');
await client.mutation(api.safety.deleteMe, { key: A });
check((await client.query(api.cards.sealed, { code })) === null, 'delete my data removes the sender’s letters');

// The same journey in a browser, with a cookie instead of a device key.
// A has just deleted everything, so this letter needs its own sender and photo.
const D = key();
const photoUrl = await client.mutation(api.users.uploadUrl, { key: D });
const again = await (await fetch(photoUrl, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png })).json();
const webPhoto = { storageId: again.storageId, width: 1, height: 1 };
// One second of a 64×64 test card.
const mp4 = Buffer.from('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', 'base64');
const clipUrl = await client.mutation(api.users.uploadUrl, { key: D });
const clip = await (await fetch(clipUrl, { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: mp4 })).json();
const web = await client.mutation(api.cards.send, {
  key: D,
  senderName: 'Test sender',
  recipientLabel: 'Test friend',
  look,
  front: webPhoto,
  story: [
    { kind: 'text', text: 'Hello in the browser.' },
    { kind: 'video', video: { storageId: clip.storageId, poster: webPhoto, seconds: 1 } },
  ],
  arrivesAt: Date.now(),
});
const letterUrl = `${site}/c/${web.code}`;
const post = (what, cookie) =>
  fetch(`${letterUrl}/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: '{}' });
const html = await fetch(letterUrl).then((r) => r.text());
const script = /src="([^"]+letter\.js)"/.exec(html)?.[1];
const js = script && (await fetch(site + script));
check(js?.ok && js.headers.get('cache-control')?.includes('max-age=31536000'), `letter page script loads (${js?.headers.get('content-encoding') ?? 'not compressed'})`);
check(script && (await fetch(site + script.replace('letter.js', 'scene/three.min.js'))).ok, 'the dove scene loads');
const claimed = await post('claim');
const cookie = claimed.headers.get('set-cookie')?.split(';')[0];
check(!!cookie && (await claimed.json()).result === 'claimed', 'a browser can claim a letter and gets its cookie');
check((await (await post('claim')).json()).result === 'not-for-you', 'a second browser is turned away');
await sleep(3000);
const read = await fetch(`${letterUrl}/letter`, { headers: { cookie: cookie ?? '' } });
const inside = read.ok ? await read.json() : null;
check(inside?.story[0].text === 'Hello in the browser.', 'the browser reads the letter');
check(inside && (await fetch(site + inside.front.uri, { headers: { cookie } })).headers.get('content-type') === 'image/png', 'and its photo');
const film = inside?.story[1]?.video?.uri;
// iPhones ask for a video in pieces and won't play it if they get the whole file instead.
const piece = film && (await fetch(site + film, { headers: { cookie, range: 'bytes=0-1' } }));
check(piece?.status === 206 && (await piece.arrayBuffer()).byteLength === 2, `a video can be played piece by piece (${piece?.status}, ${piece?.headers.get('content-type')})`);
const kept = film && (await fetch(`${site}${film}?save`, { headers: { cookie } }));
check(kept?.ok && (await kept.arrayBuffer()).byteLength === mp4.length, 'and saved whole');
check(film && (await fetch(site + film)).status === 403, 'but not without the cookie');
check((await client.query(api.cards.open, { key: D, code: web.code }))?.story[1].kind === 'photo', 'an app from before videos gets the still');
check((await client.query(api.cards.open, { key: D, code: web.code, videos: true }))?.story[1].kind === 'video', 'and a new one gets the video');
check((await fetch(`${letterUrl}/letter`)).status === 403, 'without the cookie the letter stays shut');
check(((await (await post('push-key', cookie)).json()).key ?? '').length > 80, 'browser notifications are set up');
await client.mutation(api.safety.deleteMe, { key: D });

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
