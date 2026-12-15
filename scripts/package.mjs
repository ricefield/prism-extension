// npm run package  ->  dist/prism-<version>.zip, the keyless copy for the Chrome Web Store.
// Refuses if the built copy has a key inside, a feedback form, or anything that looks like an OpenRouter key.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const root = path.join(import.meta.dirname, '..'), out = root + '/dist/prism';
execFileSync(process.execPath, [root + '/scripts/build.mjs'], { stdio: 'inherit' }); // no --key-file, no --feedback-file

const config = await import(pathToFileURL(out + '/src/config.js').href + '?' + Date.now());
if (config.KEY !== null) throw new Error('dist/prism/src/config.js has a KEY: this build must not be uploaded');
if (config.FEEDBACK !== null) throw new Error('dist/prism/src/config.js has a feedback form: the store copy sends no feedback');
const files = fs.readdirSync(out, { recursive: true }).filter((f) => fs.statSync(path.join(out, f)).isFile());
const leak = files.find((f) => /sk-or-v1-[\w-]{20,}/.test(fs.readFileSync(path.join(out, f), 'latin1')));
if (leak) throw new Error(`dist/prism/${leak} contains something that looks like an OpenRouter key`);
const manifest = JSON.parse(fs.readFileSync(out + '/manifest.json', 'utf8'));
if (!manifest.permissions.includes('identity')) throw new Error('manifest lacks "identity": readers could not connect OpenRouter');

const zip = `${root}/dist/prism-${manifest.version}.zip`;
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', '-q', zip, '.', '-x', '.*', '*/.*'], { cwd: out }); // manifest.json at the top of the zip, no dotfiles
console.log(`Packed ${path.relative(root, zip)} (${files.length} files, ${(fs.statSync(zip).size / 1024).toFixed(0)} KB, no key). Upload it at https://chrome.google.com/webstore/devconsole`);
