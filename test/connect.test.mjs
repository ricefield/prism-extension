import test from 'node:test'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
import { pkce, authUrl, finish, checkKey, SUGGESTED_LIMIT } from '../src/connect.js';
const fixed = (n) => Uint8Array.from({ length: n }, (_, i) => i * 7);
test('PKCE: challenge is the base64url SHA-256 of the verifier', async () => {
  const p = await pkce(fixed);
  assert.match(p.verifier, /^[\w-]{43}$/);
  assert.equal(p.challenge, crypto.createHash('sha256').update(p.verifier).digest('base64url'));
  assert.notEqual(p.state, p.verifier);
});
test('approval page asks for a labeled, limited S256 key and comes back here', () => {
  const u = new URL(authUrl('https://abc.chromiumapp.org/', { challenge: 'CH', state: 'ST' }));
  assert.equal(u.origin + u.pathname, 'https://openrouter.ai/auth');
  assert.deepEqual(Object.fromEntries(u.searchParams), { callback_url: 'https://abc.chromiumapp.org/', code_challenge: 'CH', code_challenge_method: 'S256', key_label: 'Prism', limit: String(SUGGESTED_LIMIT), state: 'ST' });
});
const KEY = 'sk-or-v1-' + 'a'.repeat(40), P = { verifier: 'VER', state: 'ST' };
test('code is exchanged for a key', async () => {
  let sent;
  const key = await finish('https://abc.chromiumapp.org/?code=C1&state=ST', P, async (url, o) => { sent = { url, ...o, body: JSON.parse(o.body) }; return Response.json({ key: KEY }); });
  assert.equal(key, KEY);
  assert.equal(sent.url, 'https://openrouter.ai/api/v1/auth/keys'); assert.equal(sent.method, 'POST');
  assert.deepEqual(sent.body, { code: 'C1', code_verifier: 'VER', code_challenge_method: 'S256' });
});
test('refuses a wrong state, a missing code, a refused exchange and a non-key', async () => {
  const never = async () => assert.fail('should not call OpenRouter');
  await assert.rejects(finish('https://abc.chromiumapp.org/?code=C1&state=OTHER', P, never), /didn’t match/);
  await assert.rejects(finish('https://abc.chromiumapp.org/?state=ST', P, never), /didn’t approve/);
  await assert.rejects(finish('https://abc.chromiumapp.org/?code=C1&state=ST', P, async () => new Response('no', { status: 403 })), /403/);
  await assert.rejects(finish('https://abc.chromiumapp.org/?code=C1&state=ST', P, async () => Response.json({ key: '<script>' })), /isn’t a key/);
});
test('pasted key: checked with OpenRouter, trimmed', async () => {
  let asked;
  assert.equal(await checkKey('  ' + KEY + '\n', async (url, o) => { asked = { url, auth: o.headers.authorization }; return Response.json({ data: {} }); }), KEY);
  assert.deepEqual(asked, { url: 'https://openrouter.ai/api/v1/key', auth: 'Bearer ' + KEY });
  await assert.rejects(checkKey(KEY, async () => new Response('no', { status: 401 })), /doesn’t accept/);
  await assert.rejects(checkKey(KEY, async () => { throw new TypeError('offline'); }), /Couldn’t reach/);
});
test("pasted key: other companies' keys and junk are never sent anywhere", async () => {
  const never = async () => assert.fail('should not call OpenRouter');
  await assert.rejects(checkKey('sk-ant-api03-' + 'x'.repeat(40), never), /Claude \(Anthropic\) key.*OpenRouter/);
  await assert.rejects(checkKey('sk-proj-' + 'x'.repeat(40), never), /OpenAI key/);
  await assert.rejects(checkKey('sk-' + 'x'.repeat(40), never), /OpenAI key/);
  await assert.rejects(checkKey('hello', never), /doesn’t look like/);
});
