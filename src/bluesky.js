// Bluesky posts come from its public API, so they don't depend on the page's layout.
const API = 'https://public.api.bsky.app/xrpc/';
export async function readBluesky(post, { signal, fetch: f = (...a) => fetch(...a) } = {}) {
  const get = async (p) => { const r = await f(API + p, { signal, credentials: 'omit' }); if (!r.ok) throw new Error("Bluesky didn't return that post"); return r.json(); };
  const m = post.key.match(/^bsky:([^/]+)\/([a-z0-9]+)$/);
  const did = m[1].startsWith('did:') ? m[1] : (await get('com.atproto.identity.resolveHandle?handle=' + encodeURIComponent(m[1]))).did;
  const p = (await get('app.bsky.feed.getPosts?uris=' + encodeURIComponent(`at://${did}/app.bsky.feed.post/${m[2]}`))).posts?.[0];
  if (!p) throw new Error("Bluesky didn't return that post");
  const e = p.embed || {}, media = e.media || e, q = e.record?.record?.value ? e.record.record : e.record?.value ? e.record : null;
  return { ...post, author: '@' + p.author.handle, time: p.record.createdAt, text: p.record.text, quoted: q ? [{ author: '@' + q.author.handle, text: q.value.text }] : [], images: (media.images || []).map((i) => i.fullsize).slice(0, 4), links: media.external?.uri && !/tenor\.com|giphy/.test(media.external.uri) ? [media.external.uri] : [] };
}
