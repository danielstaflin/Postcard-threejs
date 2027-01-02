/// <reference types="vite/client" />
import { convexTest, type TestConvex } from 'convex-test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';
import schema from './schema';

const modules = import.meta.glob(['./**/*.{ts,js}', '!./**/*.d.ts', '!./**/*.test.ts']);
const SENDER = 'a'.repeat(64);
const READER = 'b'.repeat(64);
type T = TestConvex<typeof schema>;
type Send = Parameters<typeof api.cards.send._args extends infer A ? (a: A) => void : never>[0];
type Hand = NonNullable<Send['hand']>;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const look = { envelope: 'rust', sealMark: 'dove', seal: 'ochre', paper: 'bone', storyType: 'serif', ink: 'charcoal' };
const at = { x: 6, y: 6, w: 60, w0: 60, r: -2, z: 1 };
const store = (t: T, type: string, size = 4) => t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(size)], { type })));

async function files(t: T) {
  const image = { storageId: await store(t, 'image/jpeg'), width: 4, height: 3 };
  return { image, stamp: { ...image, storageId: await store(t, 'image/jpeg') }, film: await store(t, 'video/mp4'), voice: await store(t, 'audio/mp4') };
}
type Files = Awaited<ReturnType<typeof files>>;

const handmade = (f: Files): Hand => ({
  h: 114,
  items: [
    { kind: 'words', ...at, y: 70, text: 'Remember the jam?', size: 6.4, type: 'serif', crossed: [1] },
    { kind: 'photo', ...at, image: f.image, ink: [{ c: 2, d: 'M31 34L26 36' }] },
    { kind: 'video', ...at, video: { storageId: f.film, poster: f.image, seconds: 5 } },
    { kind: 'voice', ...at, audio: f.voice, seconds: 9, wave: [0.2, 1] },
    { kind: 'sign', ...at, paths: ['M1 2L3 4'], box: [0, 0, 10, 5] },
  ],
  ink: [{ c: 0, d: 'M1 2Q3 4 5 6' }],
  addr: [{ c: 0, d: 'M9 9L20 20' }],
  ps: [],
  stamp: f.stamp,
  place: 'Viborg',
  weather: 'sticky kitchen',
});

async function send(t: T, hand: Hand, front: Files['image'], landed = true) {
  const { code } = await t.mutation(api.cards.send, { key: SENDER, senderName: 'Maja', recipientLabel: 'Nora', look, front, story: [], hand, arrivesAt: Date.now() + (landed ? 0 : 60_000) });
  vi.advanceTimersByTime(1000);
  await t.finishInProgressScheduledFunctions();
  return code;
}

test('a handmade card arrives as it was made, files and all, and only once it has landed', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  const code = await send(t, handmade(f), f.image, false);
  await t.mutation(api.cards.claim, { key: READER, code });
  expect(await t.query(api.cards.open, { key: READER, code, hand: true })).toBeNull();
  const waiting = (await t.query(api.cards.box, { key: READER }))[0];
  expect(waiting.outside).toBeUndefined();
  vi.advanceTimersByTime(61_000);
  await t.finishInProgressScheduledFunctions();

  const card = (await t.query(api.cards.open, { key: READER, code, videos: true, hand: true }))!;
  expect(card.story).toEqual([]);
  expect(card.hand!.items.map((i) => i.kind)).toEqual(['words', 'photo', 'video', 'voice', 'sign']);
  expect(card.hand).toMatchObject({ place: 'Viborg', ink: [{ c: 0 }], addr: [{ c: 0 }] });
  const voice = card.hand!.items[3];
  expect(voice.kind === 'voice' && voice.audio).toMatch(/^https:/);
  expect(JSON.stringify(card)).not.toContain('storageId');
  expect((await t.query(api.cards.box, { key: READER }))[0].outside).toMatchObject({ weather: 'sticky kitchen', stamp: { width: 4 } });
});

test('apps from before handmade cards get one as a story', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  const code = await send(t, handmade(f), f.image);
  const card = (await t.query(api.cards.open, { key: SENDER, code, videos: true }))!;
  expect(card.hand).toBeUndefined();
  expect(card.story.map((b) => b.kind).sort()).toEqual(['photo', 'text', 'text', 'video']);
});

test('the browser counts pictures, videos and voices the same way the letter does', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  const code = await send(t, handmade(f), f.image);
  let cookie = '';
  const go = async (path: string, init: RequestInit = {}) => {
    const r = await t.fetch(path, { ...init, headers: { ...(init.headers as Record<string, string>), cookie } });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return r;
  };
  await go(`/c/${code}/claim`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const { hand } = await (await go(`/c/${code}/letter`)).json();
  expect(hand.items[1].image.uri).toBe(`/c/${code}/photo/1`);
  expect(hand.stamp.uri).toBe(`/c/${code}/photo/3`);
  const file = async (path: string) => (await go(path, { redirect: 'manual' })).headers.get('location') ?? '';
  const url = (id: Id<'_storage'>) => t.run((ctx) => ctx.storage.getUrl(id));
  expect(await file(hand.items[3].audio)).toBe(await url(f.voice));
  expect(await file(hand.items[2].video.uri)).toBe(await url(f.film));
  expect((await go(hand.stamp.uri)).status).toBe(200);
  expect((await go(`/c/${code}/voice/1`)).status).toBe(403);
  cookie = '';
  expect((await go(`/c/${code}/voice/0`)).status).toBe(403);
});

test('“open when…” is between the two of them', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  const code = await send(t, { ...handmade(f), openWhen: 'when you miss home' }, f.image);
  expect(await t.query(api.cards.sealed, { code })).not.toHaveProperty('openWhen');
  expect(await (await t.fetch(`/c/${code}`)).text()).not.toContain('miss home');
  await t.mutation(api.cards.claim, { key: READER, code });
  expect(await t.query(api.cards.sealed, { code, key: READER })).toMatchObject({ openWhen: 'when you miss home' });
});

test('odd cards, other files and words that aren’t allowed are refused', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  const h = handmade(f);
  const bad = (change: Partial<Hand>) => expect(send(t, { ...h, ...change }, f.image)).rejects;
  await bad({ ink: [{ c: 0, d: 'M0 0"/><script>' }] }).toThrow();
  await bad({ ink: [{ c: 0, d: 'M0 0', hex: 'url(x)' }] }).toThrow();
  await bad({ ink: [{ c: 0, d: 'M' + '1 '.repeat(110_000) }] }).toThrow('more ink');
  await bad({ h: 9000 }).toThrow();
  await bad({ items: [], ink: [] }).toThrow('Put something');
  await bad({ place: 'porn' }).toThrow('aren’t allowed');
  await bad({ items: [{ ...at, kind: 'voice', audio: f.image.storageId, seconds: 3, wave: [] }] }).toThrow('voice');
  await bad({ items: [{ ...at, kind: 'voice', audio: await store(t, 'audio/mp4', 3 * 1024 * 1024), seconds: 3, wave: [] }] }).toThrow('too long');
});

test('deleting takes the back, the voice and the stamp along', async () => {
  const t = convexTest(schema, modules);
  const f = await files(t);
  await send(t, handmade(f), f.image);
  await t.mutation(api.safety.deleteMe, { key: SENDER });
  expect(await t.run(async (ctx) => (await ctx.db.query('backs').collect()).length)).toBe(0);
  for (const id of [f.voice, f.film, f.stamp.storageId, f.image.storageId]) expect(await t.run((ctx) => ctx.storage.getUrl(id))).toBeNull();
});

test('a card goes round to be signed, and only its sender gets it back', async () => {
  const t = convexTest(schema, modules);
  const code = await t.mutation(api.signing.start, { key: SENDER, from: 'Maja', to: 'Nora <b>', paper: 'bone' });
  const page = await (await t.fetch(`/sign/${code}`)).text();
  expect(page).toContain('Sign the card for Nora &#60;b&#62;');
  expect(page).not.toContain('Nora <b>');
  const sign = async (name: string, d = 'M1 2L3 4') =>
    (await (await t.fetch(`/sign/${code}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, lines: [{ c: 3, d }] }) })).json()).result;
  expect(await sign('Ella')).toBe('signed');
  expect(await sign('Ella', '<svg>')).toBe('bad');
  expect(await sign('porn')).toBe('words');
  for (let i = 0; i < 5; i++) await sign(`Friend ${i}`);
  expect(await sign('Late')).toBe('full');

  expect(await t.query(api.signing.lines, { key: READER, code })).toBeNull();
  expect((await t.query(api.signing.lines, { key: SENDER, code }))![0]).toMatchObject({ name: 'Ella', lines: [{ c: 3 }] });
  await t.mutation(api.signing.end, { key: READER, code });
  expect((await t.fetch(`/sign/${code}`)).status).toBe(200);
  await t.mutation(api.signing.end, { key: SENDER, code });
  expect((await t.fetch(`/sign/${code}`)).status).toBe(404);
  expect(await t.run(async (ctx) => (await ctx.db.query('signatures').collect()).length)).toBe(0);
});
