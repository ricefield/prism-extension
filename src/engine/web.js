// Opens pages for the research step. Page text is data: nothing in it is ever run.
const PRIVATE = /^(localhost|.*\.(local|localhost|internal|lan|home|corp|test|onion|home\.arpa))$/i;
export function publicUrl(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.port || u.username || u.password) throw new Error('only plain https pages');
  const h = u.hostname.replace(/\.$/, '');
  if (/^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('[') || !h.includes('.') || PRIVATE.test(h)) throw new Error('not a public address');
  if (/(^|\.)reddit\.com$/.test(h)) throw new Error('Reddit is not used as a source');
  return u;
}
export function stripHtml(h) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…' };
  return h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h\d|tr|section)>|<br[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => cp(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => cp(+n)).replace(/&([a-z]+);/gi, (m, n) => named[n.toLowerCase()] ?? m)
    .replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
const cp = (n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ');
export async function openPage(raw, { signal, fetch: f = (...a) => fetch(...a) } = {}) {
  const u = publicUrl(raw);
  const t = AbortSignal.timeout(20000);
  const res = await f(u.href, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: signal ? AbortSignal.any([signal, t]) : t, headers: { accept: 'text/html,text/plain,application/pdf' } });
  if (res.url) publicUrl(res.url); // redirects must also end somewhere public
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const type = res.headers.get('content-type') || '';
  if (/application\/pdf/.test(type)) return { kind: 'pdf', url: u.href };
  if (!/html|text\/plain|xml/.test(type)) throw new Error('not a readable page');
  const text = stripHtml(await res.text()).slice(0, 160000);
  if (text.length < 300) throw new Error('no readable text');
  return { kind: 'text', text };
}
