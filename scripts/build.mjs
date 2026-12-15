// npm run build                                     ->  dist/prism: readers connect their own OpenRouter account
// npm run build -- --name friend --key-file keys/friend.txt [--feedback-file keys/feedback.txt]   ->  dist/friend, with your key inside
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { MATCHES } from '../src/sites.js'; import { parseForm } from '../src/feedback.js';
const root = path.join(import.meta.dirname, '..'), arg = (n) => process.argv[process.argv.indexOf('--' + n) + 1];
const name = process.argv.includes('--name') ? arg('name') : 'prism';
if (!/^[\w-]+$/.test(name)) throw new Error('usage: npm run build -- [--name NAME] [--key-file FILE] [--feedback-file FILE]');
const key = process.argv.includes('--key-file') ? fs.readFileSync(arg('key-file'), 'utf8').match(/sk-or-[\w-]{20,}/)?.[0] : null;
if (key === undefined) throw new Error('no OpenRouter key in that file');
const skill = fs.readFileSync(root + '/skill/SKILL.md');
if (crypto.createHash('sha256').update(skill).digest('hex') !== JSON.parse(fs.readFileSync(root + '/skill/skill.lock.json')).sha256) throw new Error('skill/SKILL.md is not the pinned version');
const form = process.argv.includes('--feedback-file') ? parseForm(fs.readFileSync(arg('feedback-file'), 'utf8')) : null;
const out = `${root}/dist/${name}`;
fs.rmSync(out, { recursive: true, force: true }); // nothing left over from an earlier build, such as a key
fs.cpSync(root + '/src', out + '/src', { recursive: true });
fs.cpSync(root + '/icons', out + '/icons', { recursive: true });
fs.mkdirSync(out + '/skill', { recursive: true });
fs.writeFileSync(out + '/skill/SKILL.md', skill);
fs.writeFileSync(out + '/src/config.js', `export const KEY = ${JSON.stringify(key)};\nexport const FEEDBACK = ${JSON.stringify(form)};\nexport const COPY = ${JSON.stringify(name)};\n`, { mode: 0o600 });
const icons = Object.fromEntries([16, 32, 48, 128].map((s) => [s, `icons/icon${s}.png`]));
fs.writeFileSync(out + '/manifest.json', JSON.stringify({
  manifest_version: 3, name: 'Prism', version: '0.2.0', minimum_chrome_version: '116', description: 'The context a one-sided post leaves out.', icons,
  permissions: ['sidePanel', 'storage', 'offscreen', 'tabs', ...(key ? [] : ['identity'])], host_permissions: ['https://*/*'],
  background: { service_worker: 'src/worker.js', type: 'module' }, action: { default_title: 'Prism', default_icon: icons }, side_panel: { default_path: 'src/panel/panel.html' },
  content_scripts: [{ matches: MATCHES, js: ['src/logo.js', 'src/page/extract.js', 'src/page/content.js'], run_at: 'document_idle' }],
}, null, 2));
console.log(`Built dist/${name} (${key ? 'with your key inside: give it only to people you trust' : 'readers connect their own OpenRouter account'})`);
