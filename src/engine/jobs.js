// One job per post. Everything lives in memory and goes when the last tab that saw it closes.
import { postText } from './research.js';
export const AUTO_LIMIT = 1.0, RUN_COST = 0.15, MAX_RUNS = 2;

export function createJobs({ makeApi, makeResearch, judge, prepare, spent, onChange }) {
  const jobs = new Map(), at = new Map();
  const set = (j, patch) => { Object.assign(j, patch); if (jobs.get(j.key) === j) onChange(j); };
  const running = () => [...jobs.values()].filter((j) => j.status === 'running').length;
  const why = (e) => (e.status === 401 || e.status === 403 ? 'This copy of Prism isn’t allowed to run any more, or has used up its allowance.' : e.status === 402 ? 'Prism has used up its allowance for now.' : e.status === 429 ? 'Too many requests at once. Try again in a minute.' : 'Something went wrong: ' + e.message + '.');
  const guard = async (j, fn) => { try { await fn(); } catch (e) { if (!j.ac.signal.aborted) set(j, { status: 'failed', error: why(e) }); } };

  async function run(j) {
    if (j.status === 'running' || j.status === 'done') return;
    set(j, { status: 'running', stage: 'researching', error: null, steps: [] });
    await guard(j, async () => {
      const out = await makeResearch(j.api, j.ac.signal).write(j.post, (stage) => set(j, { stage }), (s) => set(j, { steps: [...j.steps, s].slice(-40) }));
      set(j, out.nothing ? { status: 'nothing', nothing: out.nothing } : { status: 'done', note: out.note, reply: out.reply });
    });
  }
  async function start(j) {
    set(j, { status: 'checking' });
    await guard(j, async () => {
      j.post = await prepare(j.post, j.api, j.ac.signal);
      const { yes } = await judge(j.api, postText(j.post));
      j.ready = true;
      if (!yes) return set(j, { status: 'quiet' });
      const s = await spent();
      if (s + RUN_COST * (running() + 1) > AUTO_LIMIT || running() >= MAX_RUNS) return set(j, { status: 'flagged', capped: s + RUN_COST > AUTO_LIMIT });
      await run(j);
    });
  }
  const drop = (j) => { j.ac.abort(); jobs.delete(j.key); };
  return {
    here(tab, key) { at.set(tab, key); },
    seen(tab, post) {
      at.set(tab, post.key);
      let j = jobs.get(post.key);
      if (j && j.status === 'failed' && !j.ready) { drop(j); j = null; }
      if (j) { j.tabs.add(tab); onChange(j); return; }
      const ac = new AbortController();
      j = { key: post.key, post, tabs: new Set([tab]), ac, status: 'new' };
      j.api = makeApi(ac.signal);
      jobs.set(j.key, j);
      return start(j);
    },
    want(key) { const j = jobs.get(key); if (j?.ready && ['flagged', 'quiet', 'failed', 'nothing'].includes(j.status)) return run(j); },
    closed(tab) { at.delete(tab); for (const j of [...jobs.values()]) if (j.tabs.delete(tab) && !j.tabs.size) drop(j); },
    view(tab) {
      const key = at.get(tab) ?? null, j = jobs.get(key);
      return { key, ...(j ? { status: j.status, stage: j.stage, note: j.note, reply: j.reply, nothing: j.nothing, error: j.error, capped: j.capped, steps: j.steps, ready: !!j.ready, url: j.post.url, site: j.post.site, author: j.post.author, title: j.post.title || (j.post.text || '').slice(0, 280) } : { status: key ? 'waiting' : 'none' }) };
    },
    tabsOn: (key) => [...at].filter(([, k]) => k === key).map(([t]) => t),
  };
}
