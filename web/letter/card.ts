import type { Hand, ImageRef, VideoRef } from '@/data/types';
import { envelopePen, heightOf, inkHex, postmarkDate, VOICE, waveBars } from '@/hand/layout';
import { CARD_H, ENVELOPE_H, inReadingOrder, PS_H } from '@/hand/model';
import { loadCardFonts, loadPictures, paintAddress, paintBack, paintPs, picturesOn } from '@/hand/paint';
import type { LetterLook } from '@/theme/letterLook';
import { videoLength } from '@/lib/videoLength';
import { envelopePrint } from './art';

/**
 * A handmade card in the browser. The paper is a canvas, drawn by the same code
 * as the 3D scene; real buttons lie on top of it wherever there's something to
 * touch. The app does the same in src/components/hand/HandRead.tsx.
 */
type Letter = { front: ImageRef; hand: Hand };
type Who = { from: string; to: string; look: LetterLook; sentAt: number };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ready = (l: Letter) => Promise.all([loadPictures([...picturesOn(l.hand), l.front.uri]), loadCardFonts()]);

/** A canvas `width` by `height` hundredths big, sharp on the screen it's on. */
function draw(c: HTMLCanvasElement, height: number, paint: (x: CanvasRenderingContext2D, unit: number) => void) {
  const width = c.clientWidth * Math.min(3, window.devicePixelRatio || 1);
  if (!width) return;
  const unit = width / 100;
  c.width = Math.round(width);
  c.height = Math.round(height * unit);
  const x = c.getContext('2d')!;
  x.scale(unit, unit);
  paint(x, unit);
}

/** What's on the card, in words, for people who have it read to them. */
function inWords({ hand }: Letter) {
  const parts = inReadingOrder(hand.items).flatMap((i) => {
    if (i.kind === 'words') return [i.text];
    if (i.kind === 'writing') return ['Handwriting, as a picture.'];
    if (i.kind === 'sign') return [i.by ? `${i.by} signed it.` : 'Signed by hand.'];
    return [];
  });
  if (hand.ink.length || hand.items.some((i) => i.ink?.length)) parts.push('There are drawings or words in pen on it.');
  return parts.map((t) => `<p>${esc(t)}</p>`).join('');
}

export function cardHtml(l: Letter, who: Who, turned: boolean) {
  const { hand } = l;
  const things = inReadingOrder(hand.items).map((i) => {
    const at = `left:${i.x}%;top:${(i.y / hand.h) * 100}%;width:${i.w}%;height:${(heightOf(i) / hand.h) * 100}%;transform:rotate(${i.r}deg);z-index:${1 + Math.round(i.z)}`;
    const n = hand.items.indexOf(i);
    if (i.kind === 'photo' || i.kind === 'drawing') return `<button class="spot" style="${at}" data-see="${n}" aria-label="${i.kind === 'photo' ? 'Photo' : 'Drawing'}. See it large"></button>`;
    if (i.kind === 'video') return `<button class="spot" style="${at}" data-play="${n}" aria-label="Play the video, ${videoLength(i.video.seconds)}"></button>`;
    if (i.kind !== 'voice') return '';
    const from = VOICE.seal + VOICE.gap;
    const step = (VOICE.w - from) / 28;
    const bars = waveBars(i.wave).map((b, k) => `<rect x="${from + k * step}" y="${VOICE.seal / 2 - b * 4.5}" width="${step * 0.5}" height="${b * 9}"/>`).join('');
    return `<div class="voice" style="${at}"><svg viewBox="0 0 ${VOICE.w} ${VOICE.seal}" fill="${i.hex ?? inkHex(who.look)}" aria-hidden="true">${bars}</svg><button class="hold" style="width:${(VOICE.seal / VOICE.w) * 100}%" data-voice="${n}" aria-label="A voice, ${Math.round(i.seconds)} seconds. Hold to listen"></button></div>`;
  });
  const voices = hand.items.some((i) => i.kind === 'voice');
  return `<div class="card${turned ? ' turned' : ''}" id="card" style="aspect-ratio:100/${hand.h};--tall:${hand.h / 100}">
      <div class="side face"><div class="cover" style="aspect-ratio:100/${CARD_H}"><img src="${esc(l.front.uri)}" alt="The photo on the front of the card"><span>From <b>${esc(who.from)}</b> to <b>${esc(who.to)}</b></span></div></div>
      <div class="side back" id="cardBack"><canvas id="paper" aria-hidden="true"></canvas><div class="unseen">${inWords(l)}</div>${things.join('')}</div>
    </div>
    ${voices ? '<p class="tip" id="voiceTip">Hold the wax seal to listen.</p>' : ''}
    <button class="btn rust" id="turn"></button>
    <button class="btn plain" id="envelope">Look at the envelope</button>`;
}

export function wireCard(l: Letter, who: Who, turned: boolean, open: { photo: (all: ImageRef[], at: number, back: HTMLElement) => void; video: (v: VideoRef, back: HTMLElement) => void; trouble: () => void }) {
  const { hand } = l;
  const box = document.getElementById('card')!;
  const faces = [box.querySelector<HTMLElement>('.face')!, document.getElementById('cardBack')!];
  const button = document.getElementById('turn')!;
  const tip = document.getElementById('voiceTip');
  const set = (to: boolean) => {
    turned = to;
    box.classList.toggle('turned', to);
    faces[0].inert = to;
    faces[1].inert = !to;
    button.textContent = to ? 'Turn it back' : 'Turn it over';
    if (tip) tip.style.visibility = to ? '' : 'hidden';
  };
  set(turned);
  button.addEventListener('click', () => set(!turned));
  box.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('button')) set(!turned);
  });

  const paper = document.getElementById('paper') as HTMLCanvasElement;
  const all = ready(l);
  let drawn = 0;
  const paint = async () => {
    const [pics] = await all;
    if (!paper.isConnected || paper.clientWidth === drawn) return;
    drawn = paper.clientWidth;
    draw(paper, hand.h, (x, unit) => paintBack(x, hand, who.look, who.from, pics, unit));
  };
  paint();
  new ResizeObserver(paint).observe(paper);

  const pictures = inReadingOrder(hand.items).filter((i) => i.kind === 'photo' || i.kind === 'drawing');
  box.querySelectorAll<HTMLElement>('[data-see]').forEach((b) =>
    b.addEventListener('click', () => open.photo(pictures.map((i) => i.image), pictures.findIndex((i) => i === hand.items[Number(b.dataset.see)]), b)),
  );
  box.querySelectorAll<HTMLElement>('[data-play]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = hand.items[Number(b.dataset.play)];
      if (i.kind === 'video') open.video(i.video, b);
    }),
  );
  box.querySelectorAll<HTMLButtonElement>('[data-voice]').forEach((b) => {
    const i = hand.items[Number(b.dataset.voice)];
    if (i.kind === 'voice') listen(b, i.audio, i.seconds, open.trouble);
  });
  document.getElementById('envelope')!.addEventListener('click', (e) => showEnvelope(l, who, e.currentTarget as HTMLElement));
}

/** Plays while it's held. With a keyboard or a screen reader, one press starts it and the next stops it. */
function listen(b: HTMLButtonElement, uri: string, seconds: number, trouble: () => void) {
  const wave = b.parentElement!.querySelector('svg')!;
  const sound = new Audio();
  sound.preload = 'none';
  sound.src = uri;
  let on = false;
  const tick = () => {
    if (!on) return;
    wave.style.clipPath = `inset(0 ${100 - ((VOICE.seal + VOICE.gap) / VOICE.w) * 100 - Math.min(1, sound.currentTime / (seconds || 1)) * (100 - ((VOICE.seal + VOICE.gap) / VOICE.w) * 100)}% 0 0)`;
    requestAnimationFrame(tick);
  };
  const start = () => {
    if (on) return;
    on = true;
    b.classList.add('on');
    sound.currentTime = 0;
    sound.play().catch((e: Error) => {
      // Letting go before it began isn't a fault.
      if (e.name !== 'AbortError') trouble();
      stop();
    });
    tick();
  };
  const stop = () => {
    on = false;
    b.classList.remove('on');
    wave.style.clipPath = '';
    sound.pause();
  };
  sound.addEventListener('ended', stop);
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    start();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(ev, stop);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  // `detail` is 0 when no finger or mouse was involved.
  b.addEventListener('click', (e) => e.detail === 0 && (on ? stop() : start()));
}

/** The address side as the sender left it, drawn into `box`. */
export async function paintEnvelope(box: HTMLElement, l: Letter, who: Who) {
  const label = `Envelope to ${who.to}${l.hand.openWhen ? `, open ${l.hand.openWhen}` : ''}${l.hand.place ? `, postmarked ${l.hand.place}` : ''}`;
  box.innerHTML = `<div class="addressed" role="img" aria-label="${esc(label)}">${envelopePrint(who.look, ENVELOPE_H)}<canvas></canvas></div>`;
  const [pics] = await ready(l);
  draw(box.querySelector('canvas')!, ENVELOPE_H, (x) =>
    paintAddress(x, l.hand, who.look, { to: who.to, pen: envelopePen(who.look), postmark: postmarkDate(who.sentAt), fallbackStamp: l.front }, pics),
  );
}

function showEnvelope(l: Letter, who: Who, back: HTMLElement) {
  const box = document.createElement('dialog');
  box.className = 'sheet';
  box.setAttribute('aria-labelledby', 'sheetTitle');
  box.innerHTML = `<h2 id="sheetTitle">It came in this</h2><div id="addressed"></div>${l.hand.ps.length ? `<div class="addressed" role="img" aria-label="A P.S. written on the back of the envelope">${envelopePrint(who.look, PS_H)}<canvas id="ps"></canvas></div>` : ''}<button class="btn plain" id="sheetClose">Close</button>`;
  document.body.appendChild(box);
  box.addEventListener('click', (e) => e.target === box && box.close());
  box.querySelector('#sheetClose')!.addEventListener('click', () => box.close());
  box.addEventListener('close', () => {
    box.remove();
    back.focus({ preventScroll: true });
  });
  box.showModal();
  paintEnvelope(box.querySelector('#addressed')!, l, who);
  const ps = box.querySelector<HTMLCanvasElement>('#ps');
  if (ps) draw(ps, PS_H, (x) => paintPs(x, l.hand.ps, who.look));
}
