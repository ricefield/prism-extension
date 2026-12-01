// Builds DOM nodes directly: model output is never parsed as HTML.
export function render(text, into, doc = document) {
  into.replaceChildren();
  for (const par of text.split(/\n{2,}/)) { const p = doc.createElement('p'); inline(par.replace(/\n/g, ' '), p, doc); into.append(p); }
}
function inline(t, el, doc) {
  const re = /\[([^\]]+)\]\((https:(?:[^\s()]|\([^\s()]*\))+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;
  let at = 0;
  for (const m of t.matchAll(re)) {
    el.append(t.slice(at, m.index));
    at = m.index + m[0].length;
    const n = doc.createElement(m[2] ? 'a' : m[3] ? 'strong' : 'em');
    n.textContent = m[1] || m[3] || m[4];
    if (m[2]) { n.setAttribute('href', m[2]); n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
    el.append(n);
  }
  el.append(t.slice(at));
}
