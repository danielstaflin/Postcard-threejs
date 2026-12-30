/// <reference types="vite/client" />
import { convexTest, type TestConvex } from 'convex-test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { api, internal } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob(['./**/*.{ts,js}', '!./**/*.d.ts', '!./**/*.test.ts']);
const SENDER = 'a'.repeat(64);
const HOUR = 60 * 60 * 1000;
type T = TestConvex<typeof schema>;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function sendCard(t: T, inHours = 1) {
  const image = await t.run(async (ctx) => ({ storageId: await ctx.storage.store(new Blob(['photo'], { type: 'image/jpeg' })), width: 4, height: 3 }));
  const { code } = await t.mutation(api.cards.send, {
    key: SENDER,
    senderName: 'Dan <b>',
    recipientLabel: 'Grandma',
    look: { envelope: 'rust', sealMark: 'dove', seal: 'ochre', paper: 'bone', storyType: 'serif', ink: 'charcoal' },
    front: image,
    story: [{ kind: 'text', text: 'the secret story' }, { kind: 'photoPair', left: image, right: image }],
    arrivesAt: Date.now() + inHours * HOUR,
  });
  return code;
}

async function land(t: T) {
  vi.advanceTimersByTime(HOUR + 1000);
  await t.finishInProgressScheduledFunctions();
}

/** One browser with its own cookie. */
function browser(t: T) {
  let cookie = '';
  const go = async (path: string, init: RequestInit = {}) => {
    const r = await t.fetch(path, { ...init, headers: { ...(init.headers as Record<string, string>), ...(cookie ? { cookie } : {}) } });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return r;
  };
  return {
    go,
    post: (path: string, body: object = {}) => go(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  };
}

test('looking at the link takes nothing and gives nothing away', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const html = await (await browser(t).go(`/c/${code}`)).text();
  expect(html).toContain('A letter from Dan &#60;b&#62;');
  expect(html).not.toContain('the secret story');
  expect(html).not.toContain('Dan <b>');
  expect((await (await browser(t).go(`/c/${code}/state`)).json()).who).toBe('new');
});

test('one person gets the letter, only once it has landed, and a forwarded link opens for nobody', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const grandma = browser(t);
  const friend = browser(t);

  const claimed = await grandma.post(`/c/${code}/claim`);
  expect(claimed.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax/);
  expect((await claimed.json()).result).toBe('claimed');
  expect((await (await friend.post(`/c/${code}/claim`)).json()).result).toBe('not-for-you');

  // Sealed until it lands, photos too.
  expect((await grandma.go(`/c/${code}/letter`)).status).toBe(403);
  expect((await grandma.go(`/c/${code}/photo/0`)).status).toBe(403);
  await land(t);

  const letter = await (await grandma.go(`/c/${code}/letter`)).json();
  expect(letter.story[0].text).toBe('the secret story');
  expect(letter.story[1].right.uri).toBe(`/c/${code}/photo/2`);
  expect(JSON.stringify(letter)).not.toContain('storageId');
  const photo = await grandma.go(letter.story[1].right.uri);
  expect(photo.status).toBe(200);
  expect(photo.headers.get('content-type')).toBe('image/jpeg');

  for (const who of [friend, browser(t)]) {
    expect((await who.go(`/c/${code}/letter`)).status).toBe(403);
    expect((await who.go(`/c/${code}/photo/0`)).status).toBe(403);
    expect((await who.post(`/c/${code}/heart`)).status).toBe(403);
    expect((await who.post(`/c/${code}/pass`)).status).toBe(403);
    expect((await who.go(`/c/${code}/landing.ics`)).status).toBe(403);
  }

  await grandma.post(`/c/${code}/opened`);
  await grandma.post(`/c/${code}/heart`);
  expect((await t.query(api.cards.open, { key: SENDER, code }))?.heartedAt).toBeTruthy();
});

test('the private link opens it on the recipient’s other devices and in the app, up to a limit', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const grandma = browser(t);
  await grandma.post(`/c/${code}/claim`);
  const { link } = await (await grandma.post(`/c/${code}/pass`)).json();
  const pass = link.split('#')[1];

  const tablet = browser(t);
  expect((await (await tablet.post(`/c/${code}/claim`, { pass: 'f'.repeat(32) })).json()).result).toBe('not-for-you');
  expect((await (await tablet.post(`/c/${code}/claim`, { pass })).json()).result).toBe('claimed');
  const app = 'b'.repeat(64);
  expect(await t.mutation(api.cards.redeem, { key: app, code, pass })).toBe('claimed');
  expect(await t.query(api.cards.box, { key: app })).toHaveLength(1);
  await land(t);
  expect((await tablet.go(`/c/${code}/letter`)).status).toBe(200);
  expect(await t.query(api.cards.open, { key: app, code })).not.toBeNull();

  await browser(t).post(`/c/${code}/claim`, { pass });
  await browser(t).post(`/c/${code}/claim`, { pass });
  expect((await (await browser(t).post(`/c/${code}/claim`, { pass })).json()).result).toBe('not-for-you');
});

test('the calendar file carries the private link and the landing time', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const grandma = browser(t);
  await grandma.post(`/c/${code}/claim`);
  const ics = (await (await grandma.go(`/c/${code}/landing.ics`)).text()).replace(/\r\n /g, '');
  const at = (await t.query(api.cards.sealed, { code }))!.arrivesAt;
  expect(ics).toContain(`DTSTART:${new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, '')}`);
  expect(ics).toMatch(new RegExp(`URL:https://[^/]+/c/${code}#[0-9a-f]{32}`));
});

test('only the sender can let the link work again, and then the old browser is out', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const wrong = browser(t);
  await wrong.post(`/c/${code}/claim`);
  await expect(t.mutation(api.cards.release, { key: 'c'.repeat(64), code })).rejects.toThrow();
  await t.mutation(api.cards.release, { key: SENDER, code });
  const grandma = browser(t);
  expect((await (await grandma.post(`/c/${code}/claim`)).json()).result).toBe('claimed');
  await land(t);
  expect((await grandma.go(`/c/${code}/letter`)).status).toBe(200);
  expect((await wrong.go(`/c/${code}/letter`)).status).toBe(403);
});

test('a browser that asked is told when it lands', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const grandma = browser(t);
  await grandma.post(`/c/${code}/claim`);
  const sub = { endpoint: 'https://push.example/1', p256dh: 'p', auth: 'a' };
  expect((await browser(t).post(`/c/${code}/subscribe`, sub)).status).toBe(403);
  expect((await grandma.post(`/c/${code}/subscribe`, sub)).status).toBe(200);
  const cardId = await t.run(async (ctx) => (await ctx.db.query('cards').first())!._id);
  await t.mutation(internal.delivery.arrive, { cardId });
  const jobs = await t.run((ctx) => ctx.db.system.query('_scheduled_functions').collect());
  expect(jobs.filter((j) => j.name.includes('webPush'))).toHaveLength(1);
});

test('posts from other sites and unknown files are refused', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  expect((await t.fetch(`/c/${code}/claim`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })).status).toBe(400);
  expect((await t.fetch('/w/x/nope.js')).status).toBe(404);
  expect((await t.fetch('/w/x/constructor')).status).toBe(404);
  expect((await t.fetch('/c/nosuchcode')).status).toBe(404);
});

/** A card with one video on the back, from a phone that stored `file` for it. */
async function sendVideo(t: T, file: Blob, count = 1) {
  const stored = await t.run(async (ctx) => ({
    photo: await ctx.storage.store(new Blob(['still'], { type: 'image/jpeg' })),
    video: await ctx.storage.store(file),
  }));
  const poster = { storageId: stored.photo, width: 9, height: 16 };
  const { code } = await t.mutation(api.cards.send, {
    key: SENDER,
    senderName: 'Dan',
    recipientLabel: 'Grandma',
    look: { envelope: 'rust', sealMark: 'dove', seal: 'ochre', paper: 'bone', storyType: 'serif', ink: 'charcoal' },
    front: poster,
    story: Array.from({ length: count }, () => ({ kind: 'video' as const, video: { storageId: stored.video, poster, seconds: 7 } })),
    arrivesAt: Date.now() + HOUR,
  });
  return { code, stored };
}
const clip = () => new Blob(['moving'], { type: 'video/mp4' });

test('a video plays only for the recipient, once the letter has landed', async () => {
  const t = convexTest(schema, modules);
  const { code } = await sendVideo(t, clip());
  const grandma = browser(t);
  await grandma.post(`/c/${code}/claim`);
  expect((await grandma.go(`/c/${code}/video/0`)).status).toBe(403);
  await land(t);

  const { story } = await (await grandma.go(`/c/${code}/letter`)).json();
  expect(story[0].video).toEqual({ uri: `/c/${code}/video/0`, poster: { uri: `/c/${code}/photo/1`, width: 9, height: 16 }, seconds: 7 });
  expect((await grandma.go(story[0].video.poster.uri)).headers.get('content-type')).toBe('image/jpeg');
  const play = await grandma.go(story[0].video.uri, { redirect: 'manual' });
  expect(play.status).toBe(302);
  expect(play.headers.get('location')).toMatch(/^https:/);
  const saved = await grandma.go(`${story[0].video.uri}?save`);
  expect(saved.headers.get('content-disposition')).toContain('.mp4');
  expect(await saved.text()).toBe('moving');

  expect((await grandma.go(`/c/${code}/video/1`)).status).toBe(403);
  expect((await browser(t).go(`/c/${code}/video/0`)).status).toBe(403);
});

test('apps from before videos get the still as a photo', async () => {
  const t = convexTest(schema, modules);
  const { code } = await sendVideo(t, clip());
  expect((await t.query(api.cards.open, { key: SENDER, code }))!.story[0].kind).toBe('photo');
  expect((await t.query(api.cards.open, { key: SENDER, code, videos: true }))!.story[0]).toMatchObject({ kind: 'video', video: { seconds: 7 } });
});

test('only real videos of a sendable size and number are accepted, and deleting takes them along', async () => {
  const t = convexTest(schema, modules);
  await expect(sendVideo(t, new Blob(['<script>'], { type: 'text/html' }))).rejects.toThrow();
  await expect(sendVideo(t, new Blob([new Uint8Array(41 * 1024 * 1024)], { type: 'video/mp4' }))).rejects.toThrow('too big');
  await expect(sendVideo(t, clip(), 4)).rejects.toThrow('up to 3');
  const { stored } = await sendVideo(t, clip());
  await t.mutation(api.safety.deleteMe, { key: SENDER });
  expect(await t.run((ctx) => ctx.storage.getUrl(stored.video))).toBeNull();
  expect(await t.run((ctx) => ctx.storage.getUrl(stored.photo))).toBeNull();
});

test('the front page and “Write one back” wait for the App Store address', async () => {
  const t = convexTest(schema, modules);
  const code = await sendCard(t);
  const pages = async () => [await (await t.fetch('/')).text(), await (await t.fetch(`/c/${code}`)).text()];

  let [front, letter] = await pages();
  expect(front).toContain('Coming soon to the App Store');
  expect(front).toContain('Meaghan O’Malley');
  expect(front).toContain('Created in collaboration with');
  expect(front).not.toContain('{{');
  expect(front).not.toContain('<video');
  expect(letter).toContain('window.__STORE=null');

  const film = await t.run((ctx) => ctx.storage.store(clip()));
  vi.stubEnv('HOME_FILM', film);
  vi.stubEnv('APP_STORE_URL', 'https://apps.apple.com/app/id6852479477');
  [front, letter] = await pages();
  expect(front).toContain('href="https://apps.apple.com/app/id6852479477"');
  expect(front).toContain('<video');
  expect(letter).toContain('window.__STORE="https://apps.apple.com/app/id6852479477"');

  vi.stubEnv('APP_STORE_URL', 'javascript:alert(1)');
  [front, letter] = await pages();
  expect(front).toContain('Coming soon');
  expect(letter).toContain('window.__STORE=null');
  vi.unstubAllEnvs();
});
