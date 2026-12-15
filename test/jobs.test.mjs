import test from 'node:test'; import assert from 'node:assert/strict';
import { createJobs } from '../src/engine/jobs.js'; import { readBluesky } from '../src/engine/bluesky.js';
const tickle = () => new Promise((r) => setTimeout(r, 5));
function rig({ yes = true, spent = 0, limit, ownKey, write = async () => ({ note: 'n', reply: 'r' }) } = {}) {
  const log = []; let sig; const o = { yes, spent, write, runs: 0 };
  const j = createJobs({ makeApi: (s) => { sig = s; return {}; }, makeResearch: () => ({ write: (p, st, sp) => { o.runs++; return o.write(p, st, sp); } }), judge: async () => ({ yes: o.yes }), prepare: async (p) => p, spent: async () => o.spent, ...(limit === undefined ? {} : { limit: async () => limit }), ownKey, onChange: (x) => log.push(x.status) });
  return { j, log, o, sig: () => sig };
}
const P = (k) => ({ key: k, url: 'https://x.com/i/status/' + k, site: 'X', text: 't' + k });
test('worth a reply: runs by itself', async () => { const { j, log } = rig(); await j.seen(1, P('a')); assert.deepEqual([...new Set(log)], ['checking', 'running', 'done']); });
test('not worth a reply: stays quiet until asked', async () => { const { j, o } = rig({ yes: false }); await j.seen(1, P('a')); assert.equal(j.view(1).status, 'quiet'); assert.equal(o.runs, 0); await j.want('a'); assert.equal(j.view(1).status, 'done'); });
test("the reader's own daily limit is used", async () => {
  { const { j, o } = rig({ spent: 0.9, limit: 3 }); await j.seen(1, P('a')); assert.equal(j.view(1).status, 'done'); assert.equal(o.runs, 1); }
  { const { j, o } = rig({ limit: 0 }); await j.seen(1, P('a')); assert.equal(j.view(1).status, 'flagged'); assert.ok(j.view(1).capped); assert.equal(o.runs, 0); }
});
test("a refused key says whose it is", async () => {
  const no = async () => { throw Object.assign(new Error('x'), { status: 402 }); };
  { const { j } = rig({ ownKey: true, write: no }); await j.seen(1, P('a')); assert.match(j.view(1).error, /Your OpenRouter account is out of credit/); }
  { const { j } = rig({ write: no }); await j.seen(1, P('a')); assert.match(j.view(1).error, /Prism has used up its allowance/); }
});
test('past the daily limit it waits for a click', async () => { const { j, o } = rig({ spent: 0.9 }); await j.seen(1, P('a')); assert.equal(j.view(1).status, 'flagged'); assert.ok(j.view(1).capped); assert.equal(o.runs, 0); await j.want('a'); assert.equal(o.runs, 1); });
test('the same post in two tabs runs once', async () => { const { j, o } = rig(); await Promise.all([j.seen(1, P('a')), j.seen(2, P('a'))]); assert.equal(o.runs, 1); assert.equal(j.view(2).status, 'done'); });
test('leaving one post never shows its answer on the next', async () => {
  let go; const { j } = rig({ write: (p) => (p.key === 'a' ? new Promise((r) => { go = () => r({ note: 'A', reply: 'A' }); }) : Promise.resolve({ note: 'B', reply: 'B' })) });
  const a = j.seen(1, P('a')); await tickle(); await j.seen(1, P('b')); go(); await a; assert.equal(j.view(1).note, 'B'); j.here(1, null); assert.equal(j.view(1).status, 'none'); j.here(1, 'a'); assert.equal(j.view(1).note, 'A');
});
test('closing the tab stops the run and forgets it', async () => { const r = rig({ write: () => new Promise(() => {}) }); r.j.seen(1, P('a')); await tickle(); r.j.closed(1); assert.ok(r.sig().aborted); assert.equal(r.j.view(1).status, 'none'); });
test('failures are shown and can be retried', async () => { const { j, o } = rig({ write: async () => { throw new Error('x'); } }); await j.seen(1, P('a')); assert.equal(j.view(1).status, 'failed'); o.write = async () => ({ note: 'n', reply: 'r' }); await j.want('a'); assert.equal(j.view(1).status, 'done'); });
test('research steps are shown while it works', async () => {
  let go; const { j } = rig({ write: (p, st, step) => new Promise((r) => { step({ kind: 'search', what: 'q' }); step({ kind: 'read', what: 'https://a.org/' }); go = r; }) });
  j.seen(1, P('a')); await tickle(); assert.deepEqual(j.view(1).steps.map((s) => s.kind), ['search', 'read']); go({ note: 'n', reply: 'r' }); await tickle(); assert.equal(j.view(1).url, 'https://x.com/i/status/a');
});
test('at most two runs at once', async () => { const { j, o } = rig({ write: () => new Promise(() => {}) }); for (const k of 'abc') { j.seen(1, P(k)); await tickle(); } assert.equal(o.runs, 2); assert.equal(j.view(1).status, 'flagged'); });
test('bluesky: quote, image and link', async () => {
  const post = { author: { handle: 'a.b' }, record: { text: 'T', createdAt: 'D' }, embed: { record: { record: { author: { handle: 'q.r' }, value: { text: 'Q' } } }, media: { images: [{ fullsize: 'https://i/1' }] } } };
  const r = await readBluesky({ key: 'bsky:a.b/3x' }, { fetch: async (u) => Response.json(u.includes('resolveHandle') ? { did: 'did:plc:x' } : { posts: [post] }) });
  assert.deepEqual([r.text, r.quoted, r.images], ['T', [{ author: '@q.r', text: 'Q' }], ['https://i/1']]);
});
