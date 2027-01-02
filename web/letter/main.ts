import { arrivalWords, clockTime, journeyProgress, timeLeftWords } from '@/data/journey';
import type { Hand, ImageRef, OpenCard, SealedCard, StoryBlock, VideoRef } from '@/data/types';
import { videoLength } from '@/lib/videoLength';
import { parseSceneEvent, toSceneCard } from '@/scene/protocol';
import { inks, papers, resolveLook, storyTypes } from '@/theme/letterLook';
import { envelopeSvg, pigeonSvg, routeSvg } from './art';
import { cardHtml, paintEnvelope, wireCard } from './card';

/**
 * The letter page: from the link in a chat to the last line of the story, in
 * any browser. Served by convex/letterPage.ts; built by scripts/build-letter-page.mjs.
 */
type View = {
  code: string;
  senderName: string;
  recipientLabel: string;
  look: Record<string, string>;
  sentAt: number;
  arrivesAt: number;
  arrived: boolean;
  /** "when you miss home": it has landed, and waits for its day. Told only to the person it's for. */
  openWhen: string | null;
  /** `new`: nobody has taken it. `yours`: this browser has. `other`: someone else has. */
  who: 'new' | 'yours' | 'other';
  opened: boolean;
};
type Letter = { front: ImageRef; story: StoryBlock[]; hand: Hand | null; heartedAt: number | null };

declare global {
  interface Window {
    __LETTER: View | null;
    __ASSETS: string;
    /** The app's page in the App Store, once it's there. */
    __STORE: string | null;
  }
}

const app = document.getElementById('app')!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
/** Messenger, Instagram and the like open links in a small browser of their own, with its own memory. */
const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|TikTok|; wv\)/.test(ua);

let view = window.__LETTER;
let ticking = 0;

/* ---------- talking to the server ---------- */

async function get<T>(what: string): Promise<T> {
  const r = await fetch(`/c/${view!.code}/${what}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}
async function post<T>(what: string, body: object = {}): Promise<T> {
  const r = await fetch(`/c/${view!.code}/${what}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}
const refresh = async () => {
  view = (await get<View | null>('state')) ?? view;
};

/* ---------- small pieces ---------- */

function show(html: string, name: string) {
  clearInterval(ticking);
  document.body.dataset.screen = name;
  app.innerHTML = html;
  window.scrollTo(0, 0);
  // Moves screen readers on to the new screen.
  const h = app.querySelector<HTMLElement>('h1');
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
}

// On the page from the start: screen readers only speak up about a message box they already know.
const toastBox = document.createElement('div');
toastBox.id = 'toast';
toastBox.setAttribute('role', 'status');
document.body.appendChild(toastBox);
let toastTimer = 0;
function toast(text: string) {
  const t = toastBox;
  // An open photo or video covers the page, so the message goes inside it.
  (document.querySelector('dialog[open]') ?? document.body).appendChild(t);
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('on'), 4500);
}
const offline = () => toast('That didn’t go through. Check your connection and try again.');

/** Runs once per tap: the button waits while its work is under way. */
function onTap(id: string, work: () => Promise<unknown> | unknown) {
  const b = $<HTMLButtonElement>(id);
  b?.addEventListener('click', async () => {
    b.disabled = true;
    try {
      await work();
    } catch {
      offline();
    } finally {
      b.disabled = false;
    }
  });
}

const header = `<header class="brand">${pigeonSvg(42)}<span>postling</span></header>`;
const look = () => resolveLook(view!.look);
const iso = (ms: number) => new Date(ms).toISOString();
const appLink = () => `postling://c/${view!.code}`;

/* ---------- screens ---------- */

function start() {
  if (!view) return noLetter();
  if (view.who === 'other') return someoneElses();
  if (view.who === 'new') return isItYou();
  if (!view.arrived) return onItsWay();
  return view.opened ? read(false) : itsHere();
}

function noLetter() {
  show(`${header}<h1>This link doesn’t lead to a letter</h1><p>Check that the whole link was copied, or ask for it again.</p>`, 'plain');
}

function someoneElses() {
  const from = esc(view!.senderName);
  show(
    `${header}
    <h1>This letter is for someone else</h1>
    <p>${from}’s letter to ${esc(view!.recipientLabel)} was already opened on another phone or in another browser. Only that one can read it.</p>
    <p class="note">Is it yours? Open the link where you first opened it. If that doesn’t work, ask ${from} to let the link work again, from the letter in their Postling app.</p>`,
    'plain',
  );
}

/** Taking the letter is a choice, so a link preview or the sender checking the link can't use it up. */
function isItYou() {
  const v = view!;
  const from = esc(v.senderName);
  const to = esc(v.recipientLabel);
  show(
    `${header}
    <div class="envelope">${envelopeSvg(look(), v.senderName)}</div>
    <h1>A letter from ${from}</h1>
    <p>For ${to}. ${v.arrived ? 'It has landed, and it’s still sealed.' : `It lands ${arrivalWords(iso(v.arrivesAt))}.`}</p>
    <button class="btn rust" id="claim">${v.arrived ? 'It’s for me, open it' : 'It’s for me'}</button>
    <p class="note">Only one person can open it, so tap only if you’re ${to}.</p>
    <a class="quiet" href="${appLink()}">I have the Postling app</a>`,
    'envelope',
  );
  if (v.arrived) warmScene();
  onTap('claim', async () => {
    const { result } = await post<{ result: string }>('claim');
    await refresh();
    if (result === 'claimed' || result === 'already-yours') return !view!.arrived ? onItsWay() : view!.openWhen ? itsHere() : openIt();
    view!.who = 'other';
    someoneElses();
  });
}

function onItsWay() {
  const v = view!;
  const from = esc(v.senderName);
  show(
    `${header}
    <h1>A letter from ${from} is on its way</h1>
    <div class="route" id="route"></div>
    <div class="ends">
      <div><small>${from} sent it</small><b>${clockTime(iso(v.sentAt))}</b></div>
      <div><small>Lands with you</small><b>${clockTime(iso(v.arrivesAt))}</b></div>
    </div>
    <p id="left"></p>
    <section class="tell" id="tell"></section>
    ${elsewhere()}`,
    'route',
  );
  wireElsewhere();
  offerToTell();

  // Only redrawn when it changes, so a screen reader keeps its place.
  let drawn = '';
  const tick = () => {
    const now = new Date();
    const route = routeSvg(journeyProgress(iso(v.sentAt), iso(v.arrivesAt), now));
    if (route.match(/\d+ percent/)?.[0] !== drawn) {
      drawn = route.match(/\d+ percent/)![0];
      $('route')!.innerHTML = route;
    }
    const left =
      now.getTime() >= v.arrivesAt
        ? 'It’s landing now.'
        : `It lands ${arrivalWords(iso(v.arrivesAt), now)}, in ${timeLeftWords(iso(v.arrivesAt), now)}. It stays sealed until then.`;
    if ($('left')!.textContent !== left) $('left')!.textContent = left;
  };
  tick();
  ticking = window.setInterval(async () => {
    tick();
    if (Date.now() < v.arrivesAt) return;
    await refresh().catch(() => {});
    if (view!.arrived && document.body.dataset.screen === 'route') itsHere();
  }, 3000);
}

function itsHere() {
  const v = view!;
  if (v.openWhen) return isItTheDay();
  show(
    `${header}
    <div class="envelope landed">${envelopeSvg(look(), v.senderName)}</div>
    <h1>Your letter has landed</h1>
    <p>It’s from ${esc(v.senderName)}, and it’s still sealed.</p>
    <button class="btn rust" id="open">Open it</button>`,
    'envelope',
  );
  warmScene();
  onTap('open', openIt);
}

/** Written for one particular day: ask if this is it. */
function isItTheDay() {
  const v = view!;
  const from = esc(v.senderName);
  show(
    `${header}
    <div class="envelope" id="outside">${envelopeSvg(look(), v.senderName)}</div>
    <h1>Is today the day?</h1>
    <p>${from} wrote this one to open ${esc(v.openWhen!)}. You can only break the seal once.</p>
    <button class="btn rust" id="open">Yes, open it</button>
    <p class="note">Not yet? Keep this link, and come back when it is.</p>
    ${elsewhere()}`,
    'envelope',
  );
  warmScene();
  wireElsewhere();
  onTap('open', openIt);
  // The closed envelope stays if this doesn't come through.
  fetchLetter().then(
    (l) => l.hand && $('outside') && paintEnvelope($('outside')!, { front: l.front, hand: l.hand }, who()),
    () => {},
  );
}
const who = () => ({ from: view!.senderName, to: view!.recipientLabel, look: look(), sentAt: view!.sentAt });

/* ---------- being told when it lands ---------- */

const canPush = () => !inApp && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && Notification.permission !== 'denied';

async function subscribe() {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { key } = await post<{ key: string }>('push-key');
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
  const applicationServerKey = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  // A subscription made with another key can't be reused.
  const old = await reg.pushManager.getSubscription();
  const oldKey = old?.options.applicationServerKey && new Uint8Array(old.options.applicationServerKey);
  const same = !!oldKey && oldKey.length === applicationServerKey.length && oldKey.every((b, i) => b === applicationServerKey[i]);
  if (old && !same) await old.unsubscribe();
  const sub = old && same ? old : await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
  const { endpoint, keys } = sub.toJSON();
  await post('subscribe', { endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
}

/** A notification where the browser can show one; a calendar alert everywhere else. */
function offerToTell(calendarOnly = false) {
  const box = $('tell');
  if (!box) return;
  const push = !calendarOnly && canPush();
  if (push && Notification.permission === 'granted') {
    subscribe().then(told, () => offerToTell(true));
    return;
  }
  box.innerHTML = push
    ? `<button class="btn rust" id="push">Tell me when it lands</button><button class="quiet" id="cal">Put it in my calendar instead</button>`
    : `<button class="btn rust" id="cal">Remind me when it lands</button><p class="note">Adds it to your calendar, with an alert when it lands.</p>`;
  onTap('push', async () => {
    if ((await Notification.requestPermission()) !== 'granted') return offerToTell(true);
    try {
      await subscribe();
      told();
    } catch {
      offerToTell(true);
      toast('Notifications don’t work in this browser. Your calendar will do it.');
    }
  });
  onTap('cal', addToCalendar);
}
function told() {
  const box = $('tell');
  if (box) box.innerHTML = `<p class="done" role="status" tabindex="-1">We’ll tell you here when it lands. You can close this page.</p>`;
}

async function addToCalendar() {
  // iPhones and computers open calendar files; on Android and inside other apps Google Calendar's page is the sure way.
  if (!isAndroid && !(isIOS && inApp)) {
    location.href = `/c/${view!.code}/landing.ics`;
    return;
  }
  const { link } = await post<{ link: string }>('pass');
  const at = (ms: number) => iso(ms).replace(/[-:]|\.\d{3}/g, '');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `A letter from ${view!.senderName} lands`,
    dates: `${at(view!.arrivesAt)}/${at(view!.arrivesAt + 15 * 60_000)}`,
    details: `Open it here: ${link}`,
  });
  location.href = `https://calendar.google.com/calendar/render?${q}`;
}

/* ---------- the same letter on another of your devices ---------- */

function elsewhere() {
  return `<details class="more"${inApp ? ' open' : ''}>
    <summary>Open it somewhere else</summary>
    <p>The letter now opens only in this browser. To read it on another phone, in another browser or in the Postling app, use your private link. Whoever has that link can read the letter, so keep it to yourself.</p>
    <button class="btn plain" id="copy">Copy my private link</button>
    <button class="quiet" id="toApp">Open it in the Postling app</button>
  </details>`;
}
function wireElsewhere() {
  onTap('copy', async () => {
    const { link } = await post<{ link: string }>('pass');
    try {
      await navigator.clipboard.writeText(link);
      toast('Copied. Paste it where you want to read the letter.');
    } catch {
      window.prompt('Your private link:', link);
    }
  });
  onTap('toApp', async () => {
    const { link } = await post<{ link: string }>('pass');
    location.href = `${appLink()}?pass=${link.split('#')[1]}`;
  });
}

/* ---------- the dove brings it in ---------- */

let frame: HTMLIFrameElement | null = null;
let sceneReady = false;
let onScene: (() => void) | null = null;

/** Loads the 3D scene behind the page, so it's ready by the time they tap. */
function warmScene() {
  if (frame || !hasWebGL()) return;
  frame = document.createElement('iframe');
  frame.id = 'scene';
  frame.title = 'Your letter arrives';
  frame.inert = true; // out of reach of keyboards and screen readers until it plays
  frame.allow = 'autoplay';
  frame.src = `${window.__ASSETS}/scene/index.html?embed`;
  document.body.appendChild(frame);
}
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

window.addEventListener('message', (e) => {
  if (!frame || e.source !== frame.contentWindow) return;
  const ev = parseSceneEvent(e.data);
  if (ev?.ev === 'ready') {
    sceneReady = true;
    onScene?.();
  }
  if (ev?.ev === 'story') read(true);
});

let letter: Letter | null = null;
const fetchLetter = async () => (letter ??= await get<Letter>('letter'));

async function openIt() {
  warmScene();
  const l = await fetchLetter();
  if (!frame) return read(true);
  show(`<h1 class="unseen">Your letter arrives</h1><p class="waiting">Listening for wings…</p><button class="skip" id="skip">Skip to the letter</button>`, 'scene');
  onTap('skip', () => read(true));
  const v = view!;
  const sealed: SealedCard = {
    code: v.code,
    senderName: v.senderName,
    recipientLabel: v.recipientLabel,
    look: look(),
    sentAt: iso(v.sentAt),
    arrivesAt: iso(Math.min(v.arrivesAt, Date.now())),
    mine: false,
    linkShared: true,
    claimed: true,
    ...(v.openWhen ? { openWhen: v.openWhen } : {}),
  };
  const card: OpenCard = { ...sealed, id: v.code, front: l.front, story: l.story, ...(l.hand ? { hand: l.hand } : {}), heartedAt: null, openedAt: null };
  const play = () => {
    frame?.contentWindow?.postMessage({ type: 'postcard-play', mode: 'open', card: { ...toSceneCard(card), noSkip: true } }, location.origin);
    // The scene idles on its sending side; give it a moment to change over before it's seen.
    window.setTimeout(() => {
      if (!frame) return;
      frame.inert = false;
      frame.classList.add('playing');
    }, 700);
  };
  if (sceneReady) return play();
  // An old phone or a slow line shouldn't keep anyone from their letter.
  const giveUp = window.setTimeout(() => {
    onScene = null;
    if (document.body.dataset.screen === 'scene') read(true);
  }, 25_000);
  onScene = () => {
    clearTimeout(giveUp);
    onScene = null;
    play();
  };
}

/* ---------- reading ---------- */

async function read(justOpened: boolean) {
  if (document.body.dataset.screen === 'read') return;
  const v = view!;
  let l: Letter;
  try {
    l = await fetchLetter();
  } catch {
    show(`${header}<h1>Couldn’t fetch your letter</h1><p>Check your connection and try again.</p><button class="btn rust" id="again">Try again</button>`, 'plain');
    onTap('again', () => read(justOpened));
    return;
  }
  if (!v.opened) {
    v.opened = true;
    post('opened').catch(() => {
      v.opened = false;
    });
  }

  if (l.hand) return handmade(l, l.hand, justOpened);

  const lk = look();
  const paper = papers[lk.paper];
  const ink = paper.dark ? inks[lk.ink].onNight : inks[lk.ink].color;
  const type = storyTypes[lk.storyType];
  const lines = (paper as { lines?: string }).lines ?? 'none';
  const photos: ImageRef[] = [];
  const photo = (i: ImageRef, cls = '') => {
    photos.push(i);
    return `<button class="photo ${cls}" data-photo="${photos.length - 1}" aria-label="Photo ${photos.length}. Opens full screen"><img src="${esc(i.uri)}" width="${i.width}" height="${i.height}" alt="" loading="lazy"></button>`;
  };
  const videos: VideoRef[] = [];
  const video = (f: VideoRef) => {
    videos.push(f);
    const { uri, width, height } = f.poster;
    return `<button class="photo video" data-video="${videos.length - 1}" aria-label="Play the video, ${videoLength(f.seconds)}"><img src="${esc(uri)}" width="${width}" height="${height}" alt="" loading="lazy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z"/></svg><small>${videoLength(f.seconds)}</small></button>`;
  };
  const block = (b: StoryBlock) => {
    switch (b.kind) {
      case 'text':
        return `<p class="words">${esc(b.text)}</p>`;
      case 'photo':
        return photo(b.image);
      case 'video':
        return video(b.video);
      case 'photoPair':
        return `<div class="pair">${photo(b.left)}${photo(b.right)}</div>`;
      case 'handwriting':
        // The ink was lifted off the paper; it's drawn in the chosen ink colour.
        return `<div class="hand" role="img" aria-label="Handwritten note" style="aspect-ratio:${b.image.width}/${b.image.height};-webkit-mask-image:url('${esc(b.image.uri)}');mask-image:url('${esc(b.image.uri)}')"></div>`;
    }
  };

  // Straight from the dove they've just seen the front; coming back, it greets them again.
  const front = justOpened ? '' : `<div class="front">${photo(l.front)}<span>From <b>${esc(v.senderName)}</b> to <b>${esc(v.recipientLabel)}</b></span></div>`;
  show(
    `<h1 class="from">From ${esc(v.senderName)}</h1>
    ${front}
    <article class="paper lines-${lines}" style="--paper:${paper.color};--pen:${ink};--font:'${type.font}';--size:${type.size}px">
      ${l.story.map(block).join('')}
      <p class="sign">${esc(v.senderName)}</p>
    </article>
    <div id="heartBox"></div>
    ${letterFoot()}`,
    'read',
  );
  wireFoot(l);
  app.querySelectorAll<HTMLElement>('[data-photo]').forEach((b) => b.addEventListener('click', () => fullScreen(photos, Number(b.dataset.photo), b)));
  app.querySelectorAll<HTMLElement>('[data-video]').forEach((b) => b.addEventListener('click', () => playVideo(videos[Number(b.dataset.video)], b)));
}

/** A card somebody made by hand. Straight from the dove it lies with its back up; coming back, it greets them with its front. */
function handmade(l: Letter, hand: Hand, justOpened: boolean) {
  const card = { front: l.front, hand };
  show(`<h1 class="from">From ${esc(view!.senderName)}</h1>${cardHtml(card, who(), justOpened)}<div id="heartBox"></div>${letterFoot()}`, 'read');
  wireFoot(l);
  wireCard(card, who(), justOpened, { photo: fullScreen, video: playVideo, trouble: offline });
}

const letterFoot = () => `${writeBack()}
    ${elsewhere()}
    <button class="quiet" id="report">Report this letter</button>
    <footer>${pigeonSvg(30)}<span>Keep this link. Your letter stays here.</span></footer>`;

function wireFoot(l: Letter) {
  // The scene has done its part; free the phone's memory.
  frame?.remove();
  frame = null;
  sceneReady = false;
  drawHeart(l);
  wireElsewhere();
  onTap('report', async () => {
    if (!window.confirm(`Report this letter from ${view!.senderName}? We’ll look at it within a day.`)) return;
    await post('report', { reason: 'Reported from the letter page' });
    toast('Thank you for telling us. We’ll look at it within a day.');
  });
}

/** Cards are written in the iPhone app. Anywhere else the front page explains that. */
function writeBack() {
  const store = window.__STORE;
  return store ? `<a class="quiet" href="${isIOS ? esc(store) : '/'}">Write one back</a>` : '';
}

function drawHeart(l: Letter) {
  const from = esc(view!.senderName);
  $('heartBox')!.innerHTML = l.heartedAt ? `<p class="done" tabindex="-1">You sent ${from} a heart.</p>` : `<button class="btn rust" id="heart">Send ${from} a heart</button>`;
  onTap('heart', async () => {
    await post('heart');
    l.heartedAt = Date.now();
    drawHeart(l);
    // The button they were on is gone; carry on from what replaced it.
    $('heartBox')!.querySelector<HTMLElement>('p')?.focus({ preventScroll: true });
  });
}

/** One photo on the whole screen: swipe for the next, save to keep it. */
function fullScreen(photos: ImageRef[], at: number, back: HTMLElement) {
  const box = document.createElement('dialog');
  box.className = 'viewer';
  box.setAttribute('aria-label', 'Photo, full screen');
  box.innerHTML = `<img alt=""><div class="bar"><button class="btn dark" id="vClose">Close</button>${photos.length > 1 ? '<span class="turn"><button class="btn dark" id="vPrev" aria-label="Previous photo">‹</button><span id="vCount" role="status"></span><button class="btn dark" id="vNext" aria-label="Next photo">›</button></span>' : ''}<button class="btn dark" id="vSave">Save</button></div>`;
  document.body.appendChild(box);
  const img = box.querySelector('img')!;
  const go = (n: number) => {
    at = (n + photos.length) % photos.length;
    img.src = photos[at].uri;
    img.alt = `Photo ${at + 1} of ${photos.length}`;
    const count = $('vCount');
    if (count) count.textContent = `${at + 1} of ${photos.length}`;
  };
  go(at);
  let x = 0;
  img.addEventListener('pointerdown', (e) => (x = e.clientX));
  img.addEventListener('pointerup', (e) => {
    const d = e.clientX - x;
    if (Math.abs(d) > 50 && photos.length > 1) go(at + (d < 0 ? 1 : -1));
  });
  img.draggable = false;
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(at + 1);
    if (e.key === 'ArrowLeft') go(at - 1);
  });
  box.addEventListener('close', () => {
    box.remove();
    back.focus({ preventScroll: true });
  });
  onTap('vClose', () => box.close());
  onTap('vPrev', () => go(at - 1));
  onTap('vNext', () => go(at + 1));
  onTap('vSave', () => savePhoto(photos[at]));
  box.showModal();
}

/** One video on the whole screen, playing with sound. */
function playVideo(v: VideoRef, back: HTMLElement) {
  const box = document.createElement('dialog');
  box.className = 'viewer film';
  box.setAttribute('aria-label', 'Video, full screen');
  box.innerHTML = `<div class="bar"><button class="btn dark" id="vClose">Close</button><button class="btn dark" id="vSave">Save</button></div><video controls playsinline poster="${esc(v.poster.uri)}" src="${esc(v.uri)}"></video><p hidden>This browser can’t play the video. Tap Save to keep it, then play it from there.</p>`;
  document.body.appendChild(box);
  const film = box.querySelector('video')!;
  film.addEventListener('error', () => {
    film.hidden = true;
    box.querySelector('p')!.hidden = false;
  });
  box.addEventListener('close', () => {
    // Stops the download too.
    film.pause();
    film.removeAttribute('src');
    film.load();
    box.remove();
    back.focus({ preventScroll: true });
  });
  let ready: File | null = null;
  onTap('vClose', () => box.close());
  onTap('vSave', async () => {
    const label = $('vSave')!;
    if (!(isIOS || isAndroid) || !navigator.canShare) return download(v.uri);
    if (!ready) {
      label.textContent = 'Getting it…';
      try {
        const r = await fetch(`${v.uri}?save`);
        if (!r.ok) throw new Error(String(r.status));
        const blob = await r.blob();
        const ext = blob.type === 'video/webm' ? 'webm' : blob.type === 'video/3gpp' ? '3gp' : 'mp4';
        ready = new File([blob], `postling-video.${ext}`, { type: blob.type });
      } finally {
        label.textContent = 'Save';
      }
    }
    // The wait can use up the tap that phones ask for before sharing; the next tap has the file at hand.
    const shared = await share(ready);
    if (shared === 'tap-again') label.textContent = 'Tap to save';
    if (shared === 'no') download(v.uri);
  });
  box.showModal();
  film.play().catch(() => {}); // the play button is right there
}

/** On phones the share sheet has "Save image" or "Save video", which puts it with their photos. */
async function share(file: File): Promise<'done' | 'tap-again' | 'no'> {
  if (!navigator.canShare?.({ files: [file] })) return 'no';
  try {
    await navigator.share({ files: [file] });
    return 'done';
  } catch (e) {
    const { name } = e as Error;
    return name === 'AbortError' ? 'done' : name === 'NotAllowedError' ? 'tap-again' : 'no';
  }
}
function download(uri: string) {
  const a = document.createElement('a');
  a.href = `${uri}?save`;
  a.download = '';
  a.click();
}

async function savePhoto(p: ImageRef) {
  if (isIOS || isAndroid) {
    const blob = await (await fetch(p.uri)).blob();
    const file = new File([blob], `postling-photo.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type });
    if ((await share(file)) === 'done') return;
  }
  download(p.uri);
}

/* ---------- start ---------- */

(async () => {
  // A private link: <letter>#<pass>. Taken out of the address at once so it isn't shared by accident.
  const pass = /^#([0-9a-f]{32})$/.exec(location.hash)?.[1];
  if (pass) history.replaceState(null, '', location.pathname);
  if (pass && view && view.who !== 'yours') {
    try {
      await post('claim', { pass });
      await refresh();
    } catch {
      offline();
    }
  }
  start();
})();

// Coming back to an old tab: it may have landed since.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !view || !['route', 'envelope'].includes(document.body.dataset.screen ?? '')) return;
  const before = `${view.who}${view.arrived}`;
  await refresh().catch(() => {});
  if (`${view.who}${view.arrived}` !== before) start();
});
