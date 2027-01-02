// The pictures for the App Store: the app's own screens (its web version, on sample data) and its own 3D scene,
// under one line each. Start the app first, without a backend: `npx expo start --web --port 8330`.
//
//   node scripts/store/screenshots.mjs <outDir> [only these, as 1,2,5]
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [out, only] = process.argv.slice(2);
const APP = 'http://localhost:8330';
const VIEW = { width: 390, height: 738 };
mkdirSync(out, { recursive: true });

/** One frame of the 3D scene, with the app's own hints on it. */
const scene = (shot, at) => {
  const dir = mkdtempSync(join(tmpdir(), 'shot-'));
  execFileSync('node', [join(root, 'scripts/store/capture-scene.mjs'), shot, String(VIEW.width), String(VIEW.height), dir, '--from', String(at), '--to', String(at + 0.05), '--scale', '3']);
  return readFileSync(join(dir, readdirSync(dir).sort()[0]));
};

const tap = (p, t) => p.getByText(t, { exact: true }).last().click();
const shots = [
  ['home', 'Send a real letter.', '#E9B07F', '#2A2623', async (p) => p.goto(APP).then(() => p.getByText('It’s here').waitFor())],
  [
    'write',
    'Write on the back.',
    '#5C6E3F',
    '#F8F1E4',
    async (p) => {
      await p.goto(`${APP}/write`);
      await p.getByText('Pick the front').waitFor();
      await p.waitForTimeout(2000);
      const pick = async (f, act) => {
        const [c] = await Promise.all([p.waitForEvent('filechooser'), act()]);
        await c.setFiles(join(root, 'assets/sample', f));
      };
      const draw = async (points) => {
        const b = await p.getByLabel('The card, to write on').boundingBox();
        const at = ([x, y]) => [b.x + (x * b.width) / 100, b.y + (y * b.width) / 100];
        await p.mouse.move(...at(points[0]));
        await p.mouse.down();
        for (const q of points) await p.mouse.move(...at(q));
        await p.mouse.up();
      };
      await pick('boots.jpg', () => p.getByRole('button', { name: 'Choose a photo', exact: true }).click());
      await tap(p, 'Turn it over');
      await p.getByLabel('Who it’s for').fill('Grandma');
      await p.locator('input').nth(1).fill('Ella');
      await tap(p, 'Photo');
      await p.waitForTimeout(400);
      await pick('jam.jpg', () => p.getByText('From your photos').click());
      await p.waitForTimeout(1500);
      await tap(p, 'Done');
      await tap(p, 'Words');
      await p.getByLabel('Your words').fill('I found your last jar of jam, right behind the lentils. I’m not sharing.');
      await tap(p, 'Put it on the card');
      await p.waitForTimeout(600);
      await tap(p, 'Done');
      await tap(p, 'Pen');
      await p.getByLabel('Rust ink').click();
      const turn = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
      await draw(turn(26, (t) => [47 + 13 * Math.cos(t * 6.7 - 2), 24 + 14 * Math.sin(t * 6.7 - 2)]));
      await draw(turn(30, (t) => { const a = t * 2 * Math.PI; return [81 + 9 * Math.sin(a) ** 3, 26 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.62]; }));
      await p.mouse.move(0, 0);
    },
  ],
  ['seal', 'Seal it with wax.', '#B5532F', '#FFF9F5', () => scene('send', 4.45)],
  ['dove', 'A dove carries it.', '#CFE0BE', '#2A2623', () => scene('fly', 1)],
  ['open', 'It opens when it lands.', '#2E3D57', '#F8F1E4', () => scene('open', 12.6)],
  [
    'yours',
    'Dress the envelope.',
    '#C8922E',
    '#2A2623',
    async (p) => {
      await shots[1][4](p);
      await tap(p, 'Put the pen down');
      await tap(p, 'Now the envelope');
      await tap(p, 'Make it yours');
    },
  ],
  ['kept', 'Keep every one.', '#E7D3B4', '#2A2623', async (p) => { await shots[0][4](p); await p.getByRole('tab', { name: 'Keepsakes' }).click(); }],
];

const browser = await chromium.launch();
const fontData = readFileSync(join(root, 'web/letter/fonts/YoungSerif_400Regular.woff2')).toString('base64');
const signature = { paths: ['M14,4Q5,2 4,8Q5,11 11,11Q3,12 4,18Q8,21 16,17', 'M22,17Q30,6 27,3Q23,3 23,12Q24,19 27,17', 'M31,17Q39,6 36,3Q32,3 32,12Q33,19 36,17', 'M49,11Q42,8 41,14Q42,19 48,13Q49,11 50,17'], box: [0, 0, 56, 22] };
for (const [i, [name, line, ground, ink, get]] of shots.entries()) {
  if (only && !only.split(',').includes(String(i + 1))) continue;
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await page.addInitScript((s) => {
    localStorage.setItem('postling.termsAgreed.v1', '1');
    localStorage.setItem('postling.signature.v1', JSON.stringify(s));
  }, signature);
  let picture = await get(page);
  if (!Buffer.isBuffer(picture)) {
    await page.waitForTimeout(1500);
    picture = await page.screenshot();
  }
  await page.close();
  const frame = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
  await frame.setContent(`<style>@font-face{font-family:Y;src:url(data:font/woff2;base64,${fontData})}body{margin:0;height:956px;overflow:hidden;background:${ground};color:${ink}}
h1{font:400 46px/1.08 Y;margin:0;height:206px;padding:0 30px;display:flex;align-items:center;text-wrap:balance}img{display:block;width:388px;margin:0 auto;border-radius:40px;box-shadow:0 16px 40px rgba(30,20,10,.28)}</style><h1>${line}</h1><img src="data:image/png;base64,${picture.toString('base64')}">`);
  await frame.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
  await frame.screenshot({ path: join(out, `0${i + 1}-${name}.png`) });
  await frame.close();
  console.log(name);
}
await browser.close();
