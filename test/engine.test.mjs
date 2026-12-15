import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { readStream, createApi } from '../src/engine/api.js';
import { publicUrl, stripHtml, openPage } from '../src/engine/web.js';
import { check, prune, sentences, split } from '../src/engine/checks.js';
import { createResearch } from '../src/engine/research.js';
import { worthReply } from '../src/engine/judge.js';

const body = (...parts) => new ReadableStream({ start(c) { for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close(); } });
const sse = (o) => 'data: ' + JSON.stringify(o) + '\n\n';
test('stream: split chunks, tool calls and reasoning are reassembled', async () => {
  const s = sse({ choices: [{ delta: { content: 'Hé', reasoning_details: [{ index: 0, type: 'r', text: 'a' }] } }] }) + sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'x', function: { name: 'f', arguments: '{"a"' } }], reasoning_details: [{ index: 0, type: 'r', text: 'b', signature: 'S' }] } }] }) + sse({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: ':1}' } }] }, finish_reason: 'tool_calls' }], usage: { cost: 1 } }) + 'data: [DONE]';
  const b = new TextEncoder().encode(s);
  const r = await readStream(new ReadableStream({ start(c) { for (let i = 0; i < b.length; i += 7) c.enqueue(b.slice(i, i + 7)); c.close(); } }));
  assert.equal(r.text, 'Hé'); assert.equal(r.tools[0].function.arguments, '{"a":1}'); assert.deepEqual(r.details, [{ index: 0, type: 'r', text: 'ab', signature: 'S' }]); assert.ok(r.done);
});
for (const [name, parts, err] of [['cut off', [sse({ choices: [{ delta: { content: 'x' } }], usage: { cost: 0.1 } })], /cut off/], ['too long', [sse({ choices: [{ delta: {}, finish_reason: 'length' }], usage: { cost: 0.1 } }), 'data: [DONE]\n'], /too long/]])
  test('a reply that is ' + name + ' is never returned, but is billed', async () => {
    let cost = 0;
    await assert.rejects(createApi({ key: 'k', onCost: (c) => { cost += c; }, fetch: async () => new Response(body(...parts)) }).chat({}), err);
    assert.equal(cost, 0.1);
  });
test('bad key and empty credit are fatal', async () => {
  for (const s of [401, 402, 403]) await assert.rejects(createApi({ key: 'k', fetch: async () => new Response('no', { status: s }) }).chat({}), (e) => e.fatal);
  { const seen = []; const keys = ['k1', 'k2']; const api = createApi({ key: async () => keys.shift(), fetch: async (u, o) => { seen.push(o.headers.authorization); return new Response('no', { status: 500 }); } }); for (let i = 0; i < 2; i++) await api.chat({}).catch(() => {}); assert.deepEqual(seen, ['Bearer k1', 'Bearer k2']); }
  await assert.rejects(createApi({ key: async () => null, fetch: async () => assert.fail('sent without a key') }).chat({}), (e) => e.status === 401 && e.fatal);
});
test('only public https pages', () => {
  for (const u of ['http://a.com', 'https://localhost', 'https://127.0.0.1', 'https://2130706433', 'https://0x7f.1', 'https://[::1]', 'https://nas.local', 'https://router', 'https://a.com:8443', 'https://u:p@a.com', 'https://old.reddit.com/r/x', 'file:///etc/passwd', 'https://x.home.arpa']) assert.throws(() => publicUrl(u), undefined, u);
  assert.ok(publicUrl('https://example.com/a?b=c'));
});
test('a redirect to a private address is refused', async () => {
  await assert.rejects(openPage('https://a.com', { fetch: async () => ({ url: 'https://192.168.1.1/', ok: true, headers: new Headers() }) }), /public/);
});
test('pages are fetched without cookies or referrer', async () => {
  let o; await openPage('https://a.com', { fetch: async (u, x) => { o = x; return new Response('<p>' + 'word '.repeat(100) + '</p>', { headers: { 'content-type': 'text/html' } }); } });
  assert.equal(o.credentials, 'omit'); assert.equal(o.referrerPolicy, 'no-referrer');
});
test('html to text', () => assert.equal(stripHtml('<script>x</script><p>A&amp;B&#39;s &#x2014; c</p><p>d</p>'), "A&B's — c\nd"));

const opened = ['https://a.org/x', 'https://b.org/y_(z)'], sources = ['He said we will start making money for the country today.'];
const L = 'See [x](https://a.org/x) and [y](https://b.org/y_(z)).', kinds = (t) => check(t, { opened, sources }).map((p) => p.kind);
test('checks', () => {
  const K = (note, reply) => kinds(`${note}\n\n---\n\n${reply} ${L}`);
  assert.deepEqual(K('Fine 5.', 'Five is 5.'), []);
  assert.deepEqual(K('It is $1,000.', 'It is 1000.'), []);
  assert.deepEqual(K('It is 72,000.', 'None.'), ['note-number']);
  assert.deepEqual(K('N.', '[z](https://c.org/).'), ['unopened']);
  assert.deepEqual(kinds('N.\n\n---\n\n[x](https://a.org/x/#p)'), ['few-sources']);
  assert.deepEqual(K('N.', 'He said “we will … making money for the country”.'), []);
  assert.deepEqual(K('N.', 'He said "we will surely make all the money".'), ['quote']);
  assert.deepEqual(K('N.', 'So "designed to pass things by majority" can mean two things.'), []);
  for (const t of ["It didn't load.", 'The screenshot only shows one line.', 'I couldn’t open the trial.', 'That page could not be read.']) assert.deepEqual(K('N.', t), ['capture-talk'], t);
  assert.deepEqual(K('N.', "People couldn't open accounts. The image of the country suffered."), []);
  assert.deepEqual(kinds('no line'), ['format']);
});
test('sentences keep links whole', () => assert.equal(sentences('One [a. B](https://a.org/x). Two is here. Three.').length, 3));
test('prune takes out only what fails, and refuses when too little is left', () => {
  const t = `${'good words here '.repeat(8)}end. It is 72,000 now.\n\n---\n\n${'fine text goes here '.repeat(25)}. ${L}`;
  const out = prune(t, [{ kind: 'note-number', what: '72000' }], { opened });
  assert.ok(!out.includes('72,000')); assert.ok(split(out).reply.includes('a.org'));
  assert.equal(prune(`It is 72,000 now.\n\n---\n\n${L}`, [{ kind: 'note-number', what: '72000' }], { opened }), null);
});
test('judge cutoff, and no silent yes on a malformed answer', async () => {
  const api = (noul) => ({ decide: async () => ({ worth: { noul } }) });
  assert.equal((await worthReply(api(0.8), 'x')).yes, true); assert.equal((await worthReply(api(0.79), 'x')).yes, false);
  await assert.rejects(worthReply({ decide: async () => ({}) }, 'x'));
});

const call = (n, a, id = 'c') => ({ text: '', tools: [{ id, type: 'function', function: { name: n, arguments: JSON.stringify(a) } }], details: [{ type: 'r', signature: 'S' }], citations: [] });
const say = (text) => ({ text, tools: [], details: [], citations: [] });
const post = { site: 'X', url: 'https://x.com/a/status/1', text: 'A claim about policy.' };
const good = `${'The note says plain things '.repeat(4)}.\n\n---\n\n${'The reply explains it plainly '.repeat(25)}. [a](https://a.org/) and [b](https://b.org/).`;
function rig(writer, { note = '[]' } = {}) {
  const seen = [];
  const api = { chat: async (b) => { seen.push(b); if (b.model.includes('haiku')) return say(b.messages[0].content.includes?.('NOTE:') ? (typeof note === 'function' ? note() : note) : 'passage'); const r = writer.shift(); if (r instanceof Error) throw r; return structuredClone(r); } };
  return { seen, r: createResearch({ api, skill: 'SKILL', fetchPage: async (u) => { if (u.includes('bad')) throw new Error('HTTP 403'); return { kind: 'text', text: 'page text' }; } }) };
}
const opens = () => [call('read_page', { url: 'https://a.org/', question: 'q' }), call('read_page', { url: 'https://b.org/', question: 'q' })];
test('a clean answer passes, and reasoning is replayed', async () => {
  const { r, seen } = rig([...opens(), say(good)]);
  const out = await r.write(post); assert.equal(out.fixed, 0); assert.ok(out.note && out.reply);
  assert.deepEqual(seen.filter((b) => b.model.includes('sonnet'))[1].messages[2].reasoning_details, [{ type: 'r', signature: 'S' }]);
});
test('a failed page is told to the model, not fatal', async () => { const { r } = rig([call('read_page', { url: 'https://bad.org/' }), ...opens(), say(good)]); assert.ok((await r.write(post)).note); });
test('an unopened link gets one fix', async () => { const { r } = rig([...opens(), say(good.replace('https://b.org/', 'https://never.org/')), say(good)]); assert.ok((await r.write(post)).fixed >= 1); });
test('an answer that still fails is not shown', async () => { const { r } = rig([say(good), say(good)]); await assert.rejects(r.write(post), /source checks/); });
test('a note claim the reply lacks is fixed', async () => {
  let n = 0; const { r, seen } = rig([...opens(), say(good), say(good)], { note: () => (n++ ? '[]' : JSON.stringify([good.split('\n')[0]])) });
  assert.equal((await r.write(post)).fixed, 1); assert.ok(JSON.stringify(seen).includes("doesn't support"));
});
test("the post's own link does not count as a source", async () => { const t = good.replace('https://b.org/', post.url); const { r } = rig([...opens(), say(t), say(t)]); await assert.rejects(r.write(post), /source checks/); });
test('nothing to add', async () => { const { r } = rig([say('This is a joke, so there is nothing to add.')]); assert.ok((await r.write(post)).nothing); });
test('running out of credit stops the run', async () => { const { r } = rig([Object.assign(new Error('credit'), { fatal: true })]); await assert.rejects(r.write(post), /credit/); });
test('the skill is the pinned one', () => assert.equal(crypto.createHash('sha256').update(fs.readFileSync('skill/SKILL.md')).digest('hex'), JSON.parse(fs.readFileSync('skill/skill.lock.json')).sha256));
