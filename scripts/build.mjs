// npm run build  ->  dist/prism, ready to load in Chrome.
import fs from 'node:fs'; import path from 'node:path';
import { MATCHES } from '../src/sites.js';
const root = path.join(import.meta.dirname, '..'), out = root + '/dist/prism';
const lock = JSON.parse(fs.readFileSync(root + '/skill/skill.lock.json', 'utf8'));
if (!/^[0-9a-f]{40}$/.test(lock.commit)) throw new Error('skill.lock.json needs a full commit id');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(root + '/src', out + '/src', { recursive: true });
fs.cpSync(root + '/icons', out + '/icons', { recursive: true });
// ChatGPT reads this exact version of the skill, so later edits to it don't change a released copy of Prism.
fs.writeFileSync(out + '/src/config.js', `export const SKILL = ${JSON.stringify(`https://raw.githubusercontent.com/${lock.repo}/${lock.commit}/skills/prism/SKILL.md`)};\n`);
const icons = Object.fromEntries([16, 32, 48, 128].map((s) => [s, `icons/icon${s}.png`]));
fs.writeFileSync(out + '/manifest.json', JSON.stringify({
  manifest_version: 3, name: 'Prism', version: '0.3.0', minimum_chrome_version: '116', description: 'Get the context a one-sided post leaves out. One click opens ChatGPT with the post and a guide to answering it well.', icons,
  permissions: ['storage'],
  background: { service_worker: 'src/worker.js', type: 'module' }, action: { default_title: 'Prism', default_icon: icons, default_popup: 'src/menu/menu.html' },
  content_scripts: [{ matches: MATCHES, js: ['src/logo.js', 'src/page/extract.js', 'src/page/content.js'], run_at: 'document_idle' }],
}, null, 2));
console.log('Built dist/prism');
