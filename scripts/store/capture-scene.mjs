// Films the app's own dove scene (public/scene) frame by frame, for App Store
// videos and pictures. Time is stepped by hand, so every run gives the same
// frames however slow the computer is. Needs Playwright with Chromium.
//
//   node scripts/store/capture-scene.mjs <shot> <width> <height> <outDir> [--fps 30] [--scale 2] [--from 0] [--to 99] [--every 1] [--fov 40] [--clean]
//
// <shot> is send, open or fly. width and height are CSS pixels; the pictures are
// `scale` times larger. --fov is the lens: a
// smaller number comes closer. --clean hides the app's own hints and buttons.
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [shot, W, H, out] = process.argv.slice(2);
const opt = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i < 0 ? d : Number(process.argv[i + 1]);
};
const clean = process.argv.includes('--clean');
const fps = opt('fps', 30), scale = opt('scale', 2), from = opt('from', 0), to = opt('to', 999), every = opt('every', 1), fov = opt('fov', 40);
if (!['send', 'open', 'fly'].includes(shot) || !out) throw new Error('usage: capture-scene.mjs send|open|fly <width> <height> <outDir>');
mkdirSync(out, { recursive: true });

// The scene, and the app's own fonts in place of Google's.
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  const f = p.startsWith('/fonts/') ? join(root, 'web/letter', p) : join(root, 'public/scene', p);
  if (!existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: scale });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.route(/fonts\.googleapis\.com/, (r) => {
  const face = (f, w, file) => `@font-face{font-family:'${f}';font-weight:${w};src:url(${base}/fonts/${file}) format('woff2')}`;
  return r.fulfill({
    contentType: 'text/css',
    body: face('Young Serif', 400, 'YoungSerif_400Regular.woff2') + face('Figtree', 400, 'Figtree_400Regular.woff2') + face('Figtree', 500, 'Figtree_500Medium.woff2') + face('Figtree', 600, 'Figtree_600SemiBold.woff2') + face('Figtree', 700, 'Figtree_700Bold.woff2'),
  });
});
await page.route(/index\.html/, async (r) => {
  const res = await r.fetch();
  // the phone caps the scene's sharpness; a picture for the store shouldn't
  await r.fulfill({ response: res, body: (await res.text()).replace('Math.min(devicePixelRatio,1.75)', 'devicePixelRatio').replace('window.__P={', 'window.__P={startFlight,resetTable,Z,setFov:v=>{cam.zoom=Math.tan(20*PI/180)/Math.tan(v*PI/360);cam.updateProjectionMatrix()},') });
});
await page.goto(`${base}/index.html?embed&shot`);
await page.waitForFunction(() => window.__P);

// The same letter as in the screenshots.
const card = {
  from: 'Daniel', to: 'Grandma', src: 'img/front.jpg', backSrc: 'img/jam.jpg', count: 3, line: '',
  msg: 'Found this in the drawer today. Remember the jam?', when: 'tomorrow at 08:00', sealTime: '08:00',
  look: {
    env: '#5C6E3F', ink: '#F1EEE4', seal: '#E0A526', wax: '#A9680C', mark: 'dove', pattern: 'dots',
    markPath: 'M2.5 14.5c2.6.3 4.6-.4 6.4-2.3 1.4-1.6 2.6-3.9 5.1-4.4 1.2-.2 2.2.1 3 .8l3.5-.9-2.1 2.6c.3 4.8-3.3 9.2-9.5 9.2-2.3 0-4.2-.7-5.6-1.9l2.6-.6c-1.4-.5-2.6-1.3-3.4-2.5z',
  },
};
await page.evaluate((c) => window.__P.applyCard(c), card);
await page.evaluate(({ shot, clean, fov }) => {
  const P = window.__P;
  P.setFov(fov);
  P.setManual(true);
  let now = 0, seed = 7;
  performance.now = () => now;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const timers = new Map();
  let id = 1e6;
  window.setTimeout = (f, ms = 0) => (timers.set(++id, { f, at: now + ms }), id);
  window.clearTimeout = (i) => timers.delete(i);
  const seen = new WeakMap();
  if (clean) {
    const s = document.createElement('style');
    s.textContent = '#top,#bottom,#hint,#ring{display:none!important}';
    document.head.appendChild(s);
  }
  window.__step = async (dt, draw) => {
    now += dt * 1000;
    for (const [i, t] of [...timers]) if (t.at <= now) { timers.delete(i); t.f(); }
    P.frame(dt, draw);
    for (let i = 0; i < 6; i++) await null; // let the scene's own steps follow each other
    document.activeElement?.blur?.(); // no keyboard ring: these are taps
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { a.pause(); a.currentTime = 0; seen.set(a, 1); } else {
        const t = (a.currentTime ?? 0) + dt * 1000;
        if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t;
      }
    }
    return P.phase;
  };
  document.getElementById('fade').style.opacity = 1;
  if (shot === 'send') P.startSend();
  if (shot === 'open') P.startOpen();
  if (shot === 'fly') {
    // the sealed letter, carried across the fields
    P.resetTable();
    P.env.setFlap(0);
    P.env.sA.scale.setScalar(1);
    P.env.sB.scale.setScalar(1);
    P.card.position.set(0, 0, P.Z.card);
    P.startFlight('send');
  }
}, { shot, clean, fov });

// What a finger would do, and how long it waits first.
const moves = {
  slide: [1.1, () => void window.__P.cardIn()],
  seal: [0.7, () => window.__P.press(true)],
  flap: [0.9, () => void window.__P.crack()],
  pull: [0.8, () => void window.__P.cardOut()],
  flip: [1.3, () => { if (!window.__turned) { window.__turned = true; document.querySelector('#acts .btn')?.click(); } }],
};
const dt = 1 / fps;
let phase = '', since = 0, saved = 0, done = 0, sealed = 0;
await page.evaluate(() => { window.__ended = false; addEventListener('message', (e) => { if (e.data?.ev === 'sent') window.__ended = true; }); });
const acted = new Set();
for (let i = 0, t = 0; t < Math.min(to, 60); i++, t = i * dt) {
  const keep = t >= from && i % every === 0;
  const p = await page.evaluate(([d, k]) => window.__step(d, k), [dt, keep]);
  if (p !== phase) { console.log(t.toFixed(2), p); phase = p; since = t; }
  const m = moves[phase];
  if (m && !acted.has(phase) && t - since >= m[0]) { acted.add(phase); await page.evaluate(m[1]); if (phase === 'flip') done = t; }
  if (shot === 'send' && acted.has('seal') && phase === 'busy' && !sealed) {
    const b = await page.$('#acts .btn');
    if (b) { sealed = t; }
  }
  if (sealed && !acted.has('send') && t - sealed >= 1.2) { acted.add('send'); await page.evaluate(() => void window.__P.sendBird()); }
  if (keep) await page.screenshot({ path: join(out, `${String(saved++).padStart(5, '0')}.png`) });
  if (done && t - done > 3.2) break;
  if (await page.evaluate(() => window.__ended)) break;
}
console.log(`${saved} pictures in ${out}`);
await browser.close();
server.close();
