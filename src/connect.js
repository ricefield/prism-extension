// Connects the reader's own OpenRouter account (OAuth with PKCE). The key it returns is theirs, under their own limit.
const AUTH = 'https://openrouter.ai/auth', EXCHANGE = 'https://openrouter.ai/api/v1/auth/keys';
export const SUGGESTED_LIMIT = 10; // pre-fills OpenRouter's limit for the key, in dollars; the reader can change it there

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

export async function pkce(random = randomBytes) {
  const verifier = b64url(random(32));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return { verifier, challenge, state: b64url(random(16)) };
}

export function authUrl(callback, { challenge, state }) {
  const q = new URLSearchParams({ callback_url: callback, code_challenge: challenge, code_challenge_method: 'S256', key_label: 'Prism', limit: String(SUGGESTED_LIMIT), state });
  return `${AUTH}?${q}`;
}

// Turns the address OpenRouter sent the reader back to into a key.
export async function finish(returned, { verifier, state }, f = (...a) => fetch(...a)) {
  const q = new URL(returned).searchParams;
  if (q.get('state') !== state) throw new Error('OpenRouter’s answer didn’t match this request. Try again.');
  const code = q.get('code');
  if (!code) throw new Error('OpenRouter didn’t approve a key. Try again when you’re ready.');
  const res = await f(EXCHANGE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }) });
  if (!res.ok) throw new Error(`OpenRouter wouldn’t issue a key (${res.status}). Try again.`);
  const { key } = await res.json();
  if (typeof key !== 'string' || !/^sk-or-[\w-]{20,}$/.test(key)) throw new Error('OpenRouter sent something that isn’t a key. Try again.');
  return key;
}

// A key the reader pastes: an OpenRouter key that OpenRouter accepts. Other companies' keys get a pointer instead.
const OTHER = [[/^sk-ant-/, 'That’s a Claude (Anthropic) key'], [/^(sk-proj-|sk-svcacct-|sk-(?!or-))/, 'That looks like an OpenAI key']];
export async function checkKey(text, f = (...a) => fetch(...a)) {
  const key = text.trim();
  const other = OTHER.find(([re]) => re.test(key));
  if (other) throw new Error(`${other[1]}. Prism needs an OpenRouter key, which starts with sk-or-. You can add your ${other[1].includes('Claude') ? 'Anthropic' : 'OpenAI'} key to OpenRouter (Settings → Integrations) and use it through OpenRouter.`);
  if (!/^sk-or-[\w-]{20,}$/.test(key)) throw new Error('That doesn’t look like an OpenRouter key. They start with sk-or-.');
  let res;
  try { res = await f('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${key}` } }); } catch { throw new Error('Couldn’t reach OpenRouter to check the key. Try again.'); }
  if (res.status === 401 || res.status === 403) throw new Error('OpenRouter doesn’t accept this key. Check that you copied all of it, and that it hasn’t been deleted.');
  if (!res.ok) throw new Error(`OpenRouter couldn’t check the key (${res.status}). Try again.`);
  return key;
}

// Opens OpenRouter's approval page and waits for the reader. Needs the "identity" permission.
export async function connect(identity = chrome.identity) {
  const p = await pkce();
  let returned;
  try { returned = await identity.launchWebAuthFlow({ url: authUrl(identity.getRedirectURL(), p), interactive: true }); } catch { throw new Error('Not connected. Try again when you’re ready.'); }
  return finish(returned, p);
}
