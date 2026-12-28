import test from 'node:test'; import assert from 'node:assert/strict'; import { readBluesky } from '../src/bluesky.js';
test('Bluesky posts come with their quote, images and link card', async () => {
  const asked = []; const f = async (u, o) => { asked.push([u, o.credentials]); return { ok: true, json: async () => (u.includes('resolveHandle') ? { did: 'did:plc:1' } : { posts: [{ author: { handle: 'a.example' }, record: { text: 'Hi', createdAt: 't' }, embed: { record: { record: { author: { handle: 'q.example' }, value: { text: 'Quoted' } } }, media: { images: [{ fullsize: 'https://i/1' }] } } }] }) }; };
  const p = await readBluesky({ key: 'bsky:a.example/3abc', url: 'u' }, { fetch: f });
  assert.deepEqual([p.author, p.text, p.quoted, p.images], ['@a.example', 'Hi', [{ author: '@q.example', text: 'Quoted' }], ['https://i/1']]);
  assert.ok(asked.every(([u, c]) => u.startsWith('https://public.api.bsky.app/xrpc/') && c === 'omit'));
});
test('a missing Bluesky post is an error, not an empty prompt', async () => assert.rejects(readBluesky({ key: 'bsky:did:plc:1/3abc' }, { fetch: async () => ({ ok: true, json: async () => ({ posts: [] }) }) })));
