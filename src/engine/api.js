// The only file that talks to OpenRouter.
export const MODELS = { writer: 'anthropic/claude-sonnet-5.5', reader: 'anthropic/claude-haiku-5.5', judge: 'typesafe/jev-1.14' };
const BASE = 'https://openrouter.ai/api';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; this.fatal = [401, 402, 403].includes(status); }
}

// Reassembles one streamed chat completion.
export async function readStream(body) {
  let buf = '', text = '', usage = null, finish = null, done = false;
  const tools = [], details = [], citations = [], dec = new TextDecoder();
  const take = (line) => {
    if (!line.startsWith('data:')) return;
    const s = line.slice(5).trim();
    if (s === '[DONE]') { done = true; return; }
    const e = JSON.parse(s);
    if (e.error) throw new ApiError(Number(e.error.code) || 0, e.error.message || 'stream error');
    if (e.usage) usage = e.usage;
    const c = e.choices?.[0];
    if (!c) return;
    if (c.finish_reason) finish = c.finish_reason;
    const d = c.delta || {};
    if (d.content) text += d.content;
    for (const a of d.annotations || []) if (a.url_citation) citations.push(a.url_citation);
    for (const x of d.reasoning_details || []) {
      const p = details.find((y) => x.index !== undefined && y.index === x.index && y.type === x.type);
      if (!p) { details.push({ ...x }); continue; }
      for (const k of ['text', 'summary', 'data']) if (x[k]) p[k] = (p[k] || '') + x[k];
      if (x.signature) p.signature = x.signature;
    }
    for (const t of d.tool_calls || []) {
      const i = t.index ?? 0;
      tools[i] ??= { id: '', type: 'function', function: { name: '', arguments: '' } };
      if (t.id) tools[i].id = t.id;
      if (t.function?.name) tools[i].function.name += t.function.name;
      if (t.function?.arguments) tools[i].function.arguments += t.function.arguments;
    }
  };
  for await (const chunk of chunks(body)) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();
    lines.forEach(take);
  }
  if (buf) take(buf);
  return { text, usage, finish, done, tools: tools.filter(Boolean), details, citations };
}
async function* chunks(body) {
  const r = body.getReader();
  try { for (;;) { const { done, value } = await r.read(); if (done) return; yield value; } } finally { r.releaseLock(); }
}

// onCost is called even when the reply turns out unusable: it was still billed.
// key is the key, or a function that gives it (the reader's own key can change while Prism runs).
export function createApi({ key, onCost = () => {}, signal, fetch: f = (...a) => fetch(...a) }) {
  const post = async (path, body) => {
    const k = typeof key === 'function' ? await key() : key;
    if (!k) throw new ApiError(401, 'no OpenRouter key');
    const s = AbortSignal.timeout(240000);
    const res = await f(BASE + path, { method: 'POST', signal: signal ? AbortSignal.any([signal, s]) : s, headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new ApiError(res.status, (await res.text()).slice(0, 300));
    return res;
  };
  return {
    async chat({ session, ...body }) {
      const res = await post('/v1/chat/completions', { stream: true, stream_options: { include_usage: true }, usage: { include: true }, provider: { only: ['anthropic'], allow_fallbacks: false }, ...(session ? { session_id: session, cache_control: { type: 'ephemeral' } } : {}), ...body });
      const r = await readStream(res.body);
      if (typeof r.usage?.cost === 'number') onCost(r.usage.cost);
      if (!r.done || !r.finish) throw new ApiError(0, 'the answer was cut off');
      if (r.finish === 'length') throw new ApiError(0, 'the answer ran too long');
      if (r.finish === 'content_filter') throw new ApiError(0, 'the model declined this one');
      return r;
    },
    async decide(state, questions) {
      const j = await (await post('/alpha/decisions', { model: MODELS.judge, state, questions })).json();
      if (typeof j.usage?.cost === 'number') onCost(j.usage.cost);
      return j.answers;
    },
  };
}
