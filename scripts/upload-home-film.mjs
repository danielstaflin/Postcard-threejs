// Puts web/home/film.mp4 in Convex file storage and points the front page at
// it. Run `npm run home:film` once after deploying, and again when the film
// changes. Pick another deployment as with any Convex command: `npm run home:film -- --prod`.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const where = process.argv.slice(2);
const convex = (...args) =>
  execFileSync(process.execPath, [join(root, 'node_modules/convex/bin/main.js'), ...args, ...where], { cwd: root, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });

const target = JSON.parse(convex('run', 'home:filmUpload'));
const res = await fetch(target, { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: readFileSync(join(root, 'web/home/film.mp4')) });
if (!res.ok) throw new Error(`upload failed: ${res.status} ${await res.text()}`);
const { storageId } = await res.json();
convex('env', 'set', 'HOME_FILM', storageId);
console.log(`The front page now plays ${storageId}`);
