// Real letters for Apple's reviewer. A letter belongs to the first phone that opens its link, so one link
// is used up by the first reviewer. This sends several, which land right away.
//
//   node scripts/store/review-cards.mjs make <convex url> [how many, 4 if left out]
//   node scripts/store/review-cards.mjs delete <convex url>     when the review is over
//
// It writes to the backend you name. The sender's key stays in .env.review-cards.local, which git ignores:
// without it the letters can't be deleted again. Keep the links out of this repository too:
// it is public, and whoever opens a link first uses it up. They go in App Store Connect only.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';

const [what, url, howMany = '4'] = process.argv.slice(2);
const count = Number(howMany);
if (!['make', 'delete'].includes(what) || !url || !(count >= 1 && count <= 10)) {
  throw new Error('Use: review-cards.mjs make|delete <convex url> [1 to 10]');
}
const KEYS = new URL('../../.env.review-cards.local', import.meta.url);
const api = anyApi;
const client = new ConvexHttpClient(url);
// One line per sender: <convex url> <key>
const lines = existsSync(KEYS) ? readFileSync(KEYS, 'utf8').split('\n').filter(Boolean) : [];
const mine = lines.filter((l) => l.startsWith(`${url} `));

if (what === 'delete') {
  for (const l of mine) await client.mutation(api.safety.deleteMe, { key: l.split(' ')[1] });
  rmSync(KEYS, { force: true });
  for (const l of lines.filter((x) => !mine.includes(x))) appendFileSync(KEYS, `${l}\n`);
  console.log(mine.length ? 'The review letters are deleted.' : 'There is nothing to delete for this backend.');
} else {
  const key = randomBytes(32).toString('hex');
  appendFileSync(KEYS, `${url} ${key}\n`); // kept before anything is sent, so a stop halfway can be cleaned up too
  // The envelope and the bird the app draws itself: no photo that belongs to someone else.
  const picture = readFileSync(new URL('../../web/letter/preview.jpg', import.meta.url));
  for (let i = 0; i < count; i++) {
    const to = await client.mutation(api.users.uploadUrl, { key });
    const up = await fetch(to, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: picture });
    if (!up.ok) throw new Error(`The picture didn’t arrive (${up.status})`);
    const { storageId } = await up.json();
    const { code } = await client.mutation(api.cards.send, {
      key,
      senderName: 'Postling',
      recipientLabel: 'App Review',
      look: { envelope: 'olive', pattern: 'dots', sealMark: 'dove', seal: 'brass', paper: 'ruled', storyType: 'hand', ink: 'blueBlack' },
      front: { storageId, width: 1200, height: 630 },
      story: [{ kind: 'text', text: 'Hello! This is a test letter for the App Review team. You pulled the flap, cracked the seal and turned the card over, which is all there is to it. Thank you for looking.' }],
      arrivesAt: Date.now(),
    });
    await client.mutation(api.cards.markShared, { key, code });
    console.log(`${url.replace('.convex.cloud', '.convex.site')}/c/${code}`);
  }
}
