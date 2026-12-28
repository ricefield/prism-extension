// npm run package  ->  dist/prism-<version>.zip for the Chrome Web Store.
// Refuses if the skill link ChatGPT will be given doesn't serve the pinned version.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const root = path.join(import.meta.dirname, '..'), out = root + '/dist/prism';
execFileSync(process.execPath, [root + '/scripts/build.mjs'], { stdio: 'inherit' });

const { SKILL } = await import(pathToFileURL(out + '/src/config.js').href);
const res = await fetch(SKILL, { signal: AbortSignal.timeout(20000) });
if (!res.ok) throw new Error(`${SKILL} answered ${res.status}`);
const sha = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
if (sha !== JSON.parse(fs.readFileSync(root + '/skill/skill.lock.json', 'utf8')).sha256) throw new Error('the skill at that link is not the pinned version');

const manifest = JSON.parse(fs.readFileSync(out + '/manifest.json', 'utf8'));
if (manifest.description.length > 132) throw new Error(`the store allows 132 characters of description, not ${manifest.description.length}`);
const files = fs.readdirSync(out, { recursive: true }).filter((f) => fs.statSync(path.join(out, f)).isFile());
const zip = `${root}/dist/prism-${manifest.version}.zip`;
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', '-q', zip, '.', '-x', '.*', '*/.*'], { cwd: out }); // manifest.json at the top of the zip, no dotfiles
console.log(`Packed ${path.relative(root, zip)} (${files.length} files, ${(fs.statSync(zip).size / 1024).toFixed(0)} KB). Upload it at https://chrome.google.com/webstore/devconsole`);
