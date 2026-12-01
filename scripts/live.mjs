// One real, paid run from the command line: KEYFILE=path node scripts/live.mjs post.md
import fs from 'node:fs';
import { createApi } from '../src/engine/api.js';
import { createResearch } from '../src/engine/research.js';
const key = fs.readFileSync(process.env.KEYFILE, 'utf8').match(/sk-or-[\w-]+/)[0];
const raw = fs.readFileSync(process.argv[2], 'utf8');
let cost = 0; const t = performance.now();
const api = createApi({ key, onCost: (c) => { cost += c; } });
const out = await createResearch({ api, skill: fs.readFileSync('skill/SKILL.md', 'utf8') }).write({ site: 'page', url: raw.match(/Link: (\S+)/)?.[1] || 'https://example.com', text: raw }, (s) => console.error(s)).catch((e) => ({ error: e.message }));
console.log(JSON.stringify({ ...out, seconds: +((performance.now() - t) / 1000).toFixed(1), cost: +cost.toFixed(4) }, null, 1));
