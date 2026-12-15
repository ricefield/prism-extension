// The engine's home: a hidden page, because Chrome puts the service worker to sleep mid-answer.
import { createApi } from '../engine/api.js';
import { createResearch } from '../engine/research.js';
import { createJobs } from '../engine/jobs.js';
import { worthReply } from '../engine/judge.js';
import { readBluesky } from '../engine/bluesky.js';
import { openPage } from '../engine/web.js';
import { KEY } from '../config.js';

const skill = fetch(chrome.runtime.getURL('skill/SKILL.md')).then((r) => r.text());
const ask = (m) => chrome.runtime.sendMessage({ to: 'worker', ...m });
async function prepare(post, api, signal) {
  if (post.remote) post = await readBluesky(post, { signal });
  const extra = {};
  const articles = [];
  for (const url of (post.links || []).slice(0, 2)) {
    try { const p = await openPage(url, { signal }); if (p.kind === 'text') articles.push({ url, text: p.text.slice(0, 12000) }); } catch (e) { if (signal.aborted) throw e; }
  }
  if (articles.length) extra.articles = articles;
  if (post.images?.length && (await ask({ type: 'spent' })) < (await ask({ type: 'limit' }))) {
    try { extra.imageText = await createResearch({ api, skill: '', signal }).transcribe(post.images); } catch (e) { if (signal.aborted || e.fatal) throw e; }
  }
  return { ...post, ...extra };
}
const text = await skill;
const jobs = createJobs({
  makeApi: (signal) => createApi({ key: async () => KEY || (await ask({ type: 'key' })), signal, onCost: (cost) => { ask({ type: 'spend', cost }).catch(() => {}); } }),
  makeResearch: (api, signal) => createResearch({ api, skill: text, signal }),
  judge: worthReply, prepare, spent: () => ask({ type: 'spent' }), limit: () => ask({ type: 'limit' }), ownKey: !KEY,
  onChange: (j) => ask({ type: 'status', key: j.key, status: j.status, tabs: jobs.tabsOn(j.key) }).catch(() => {}),
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== 'engine' || sender.id !== chrome.runtime.id || sender.tab) return;
  if (m.type === 'here') jobs.here(m.tab, m.key);
  else if (m.type === 'seen') jobs.seen(m.tab, m.post);
  else if (m.type === 'want') jobs.want(m.key);
  else if (m.type === 'closed') jobs.closed(m.tab);
  reply(m.type === 'view' ? jobs.view(m.tab) : { ok: true });
});
