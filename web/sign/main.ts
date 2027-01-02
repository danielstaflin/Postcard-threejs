import { lineOf, penHex } from '@/hand/layout';
import { PENS, SIGN_STRIP, type Line } from '@/hand/model';
import { papers, type LetterLook } from '@/theme/letterLook';
import { pigeonSvg } from '../letter/art';

/**
 * "Let others sign it first": a strip of the card's paper to write on with a
 * finger. Served by convex/signPage.ts; built by scripts/build-letter-page.mjs.
 */
type View = { code: string; from: string; to: string; paper: string; full: boolean; signed: { name: string; lines: Line[] }[] };
declare global {
  interface Window {
    __SIGN: View | null;
  }
}

const app = document.getElementById('app')!;
const view = window.__SIGN;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const header = `<header>${pigeonSvg(38)}<span>postling</span></header>`;
const NAMES = ['Blue-black', 'Charcoal', 'Rust', 'Green', 'Plum'];
const { w: W, h: H } = SIGN_STRIP;

const paper = (view && view.paper in papers ? view.paper : 'bone') as LetterLook['paper'];
const pen = (c: number) => penHex(c, { paper });
const drawn = (lines: Line[]) => lines.map((l) => `<path d="${esc(l.d)}" stroke="${pen(l.c)}"/>`).join('');
const strip = (lines: Line[], label: string) => `<svg class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${drawn(lines)}</svg>`;

function say(title: string, text: string, more = '') {
  app.innerHTML = `${header}<h1 tabindex="-1">${esc(title)}</h1><p>${esc(text)}</p>${more}`;
  app.querySelector('h1')!.focus();
}
const over = () => say('This card is already sealed', 'The link works only until the card is sent. Ask the person who shared it if you think that’s a mistake.');
const full = () => say('There’s no room left', `${SIGN_STRIP.max} people have signed the card for ${view!.to}, and that’s all the paper holds.`);

function sign(v: View) {
  const from = v.from ? esc(v.from) : 'The sender';
  app.innerHTML = `${header}
    <h1>Sign the card for ${esc(v.to)}</h1>
    <p>${from} seals it once you’ve all signed. What’s on the card stays a surprise.</p>
    ${v.signed.length ? `<section class="others" aria-label="Already signed">${v.signed.map((s) => `<figure>${strip(s.lines, `${s.name}’s line`)}<figcaption>${esc(s.name)}</figcaption></figure>`).join('')}</section>` : ''}
    <div class="mine"><svg id="pad" class="strip" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your strip of paper. Write on it with a finger or a mouse"></svg><span id="hint">Write here with your finger</span></div>
    <div class="tools"><div class="pens" role="radiogroup" aria-label="Pen">${PENS.map((_, c) => `<button type="button" role="radio" aria-label="${NAMES[c]}" aria-checked="${c === 0}" data-pen="${c}"><i style="background:${pen(c)}"></i></button>`).join('')}</div><button type="button" id="undo" disabled>Undo</button></div>
    <label for="name">Your name</label>
    <input id="name" maxlength="24" autocomplete="given-name" enterkeyhint="done">
    <p id="problem" role="alert"></p>
    <button type="button" class="btn" id="send">Put it on the card</button>`;

  const pad = app.querySelector<SVGSVGElement>('#pad')!;
  const undo = $<HTMLButtonElement>('undo');
  const name = $<HTMLInputElement>('name');
  const send = $<HTMLButtonElement>('send');
  const problem = (t: string) => ($('problem').textContent = t);
  const lines: Line[] = [];
  let c = 0;
  let points: number[][] = [];
  let live: SVGPathElement | null = null;

  const show = () => {
    pad.innerHTML = drawn(lines);
    undo.disabled = !lines.length;
    $('hint').hidden = lines.length > 0;
  };
  const at = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    return [Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W)), Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H))];
  };
  pad.addEventListener('pointerdown', (e) => {
    // A palm or a second finger doesn't write.
    if (!e.isPrimary || e.button) return;
    pad.setPointerCapture(e.pointerId);
    points = [at(e)];
    live = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    live.setAttribute('stroke', pen(c));
    live.setAttribute('d', lineOf(points));
    pad.appendChild(live);
    $('hint').hidden = true;
    problem('');
  });
  pad.addEventListener('pointermove', (e) => {
    if (!live || !e.isPrimary) return;
    const p = at(e);
    const last = points[points.length - 1];
    if (points.length > 1500 || Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.4) return;
    points.push(p);
    live.setAttribute('d', lineOf(points));
  });
  const end = (e: PointerEvent) => {
    if (!live || !e.isPrimary) return;
    live = null;
    lines.push({ c, d: lineOf(points) });
    show();
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  undo.addEventListener('click', () => {
    lines.pop();
    show();
  });
  name.addEventListener('input', () => problem(''));
  const pens = [...app.querySelectorAll<HTMLButtonElement>('[data-pen]')];
  const pick = (n: number) => {
    c = (n + pens.length) % pens.length;
    pens.forEach((b, i) => {
      b.setAttribute('aria-checked', String(i === c));
      b.tabIndex = i === c ? 0 : -1;
    });
  };
  pick(0);
  pens.forEach((b, i) => {
    b.addEventListener('click', () => pick(i));
    b.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      pick(c + step);
      pens[c].focus();
    });
  });

  send.addEventListener('click', async () => {
    if (!lines.length) return problem('Write something on the strip first.');
    if (!name.value.trim()) {
      problem(`Add your name, so ${v.to} knows who wrote it.`);
      return name.focus();
    }
    if (lines.reduce((n, l) => n + l.d.length, 0) > SIGN_STRIP.ink) return problem('That’s more ink than the strip can hold. Undo a little and try again.');
    send.disabled = true;
    try {
      const r = await fetch(location.pathname, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name.value, lines }) });
      const { result } = (await r.json()) as { result?: string };
      if (result === 'signed') return say('It’s on the card', `${v.from || 'The sender'} can see it now, and ${v.to} will when it’s opened.`, strip(lines, 'What you wrote'));
      if (result === 'gone') return over();
      if (result === 'full') return full();
      problem(result === 'words' ? 'That name can’t be used. Try another.' : 'That couldn’t be read. Undo the last line and try again.');
    } catch {
      problem('That didn’t go through. Check your connection and try again.');
    }
    send.disabled = false;
  });
}

document.documentElement.style.setProperty('--paper', papers[paper].color);
if (!view) over();
else if (view.full) full();
else sign(view);
