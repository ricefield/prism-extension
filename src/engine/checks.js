// Deterministic checks on a finished answer, and what to do when they fail.
export const norm = (s) => s.normalize('NFKD').replace(/[‘’]/g, "'").toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const LINK = /\[([^\]]+)\]\((https?:(?:[^\s()]|\([^\s()]*\))+)\)/g;
export const sameUrl = (u) => u.replace(/#.*$/, '').replace(/\/$/, '');
export const links = (t) => [...t.matchAll(LINK)].map((m) => m[2]);
const unlink = (t) => t.replace(LINK, '$1');
const nums = (s) => new Set([...unlink(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, '').replace(/\.0+$/, '').replace(/^0+(?=\d)/, '')));
const CAPTURE = /\b(did(n['’]t| not)|would(n['’]t| not)|failed to) (load|come through|render)\b|\b(the|this|its?) (screenshot|image|capture)s? (only )?(shows?|cuts?|(is|was) (cut|missing|cropped))|\b(paywall(ed)?)\b|\bI (could(n['’]t| not)|can(['’]t|not)|was(n['’]t| not) able to) (see|open|load|access|read|verify)\b|\b(page|passage|text|image|screenshot)\b[^.]{0,40}\bcould(n['’]t| not) (be )?(seen?|read|open(ed)?|load(ed)?|access(ed)?)/i;
const ATTRIBUTED = /\b(sa(id|ys?|ying)|called?|calls|calling|wr(ote|ites?)|found|finds|describ\w+|argu\w+|told|tells|conclud\w+|warn\w*|stat\w+|claim\w*|quot\w+|according|admit\w*|promis\w+)\b[^.!?]{0,70}$/i;

export function split(text) {
  const m = text.match(/\n[ \t]*---[ \t]*\n/);
  return m ? { note: text.slice(0, m.index).trim(), reply: text.slice(m.index + m[0].length).trim() } : null;
}
export const join = ({ note, reply }) => `${note}\n\n---\n\n${reply}`;

export function check(text, { opened, sources, own, min = 2 }) {
  const s = split(text);
  if (!s || !s.note || !s.reply) return [{ kind: 'format', what: '' }];
  const P = [], ok = new Set(opened.map(sameUrl)), cited = new Set(links(text).map(sameUrl));
  for (const u of cited) if (!ok.has(u)) P.push({ kind: 'unopened', what: u });
  const good = [...cited].filter((u) => ok.has(u) && !(own && u === sameUrl(own))).length;
  if (good < min) P.push({ kind: 'few-sources', what: `${good} opened source(s) linked, need ${min}` });
  const have = nums(s.reply);
  for (const n of nums(s.note)) if (!have.has(n)) P.push({ kind: 'note-number', what: n });
  const hay = sources.map(norm);
  const spans = [...text.matchAll(LINK)].map((m) => [m.index, m.index + m[0].length]);
  for (const m of text.matchAll(/["“]([^"“”\n]+)["”]/g)) {
    const words = unlink(m[1]).split(/\.\.\.|…/).map(norm).filter(Boolean);
    if (words.join(' ').split(' ').length < 4) continue;
    const linked = spans.some(([a, b]) => m.index >= a && m.index < b);
    if (!linked && !ATTRIBUTED.test(unlink(text.slice(Math.max(0, m.index - 200), m.index)))) continue;
    if (!words.every((w) => hay.some((h) => h.includes(w)))) P.push({ kind: 'quote', what: unlink(m[1]) });
  }
  const t = unlink(text).match(CAPTURE);
  if (t) P.push({ kind: 'capture-talk', what: t[0] });
  return P;
}

const SAY = {
  format: () => 'Use this shape: the note, a line with only ---, then the reply.',
  unopened: (w) => `It links a page you never opened: ${w}. Open it and confirm it supports the claim, use a page you did open, or drop the claim.`,
  'few-sources': (w) => `Not enough sources: ${w}. Link the pages that support the facts a reader would doubt, opening more if you need to.`,
  'note-number': (w) => `The note gives ${w}, which the reply doesn't. Put it in the reply with its source, or take it out of the note.`,
  quote: (w) => `These words are quoted but aren't in any page you opened or in the post: "${w}". Quote exactly, or use your own words without quotation marks.`,
  'capture-talk': (w) => `It tells the reader about something not loading or being readable ("${w}"). The reader can see the post. Leave that out, and don't rest a claim on what you didn't see.`,
  'note-claim': (w) => `The note says "${w}", which the reply doesn't support or contradicts. Make the note say only what the reply says.`,
};
export const fixRequest = (P) => `Before this can be shown, fix these problems and output the whole response again in the same format, with nothing else:\n\n${P.map((p) => '- ' + SAY[p.kind](p.what)).join('\n')}\n\nChange nothing else unless a fix requires it.`;

// Last resort: take out the sentences that still fail. Returns null if what's left can't be shown.
export function prune(text, P, { min = 2, opened } = {}) {
  const s = split(text);
  if (!s || P.some((p) => p.kind === 'format')) return null;
  const bad = (x, inNote) => P.some((p) =>
    p.kind === 'unopened' ? links(x).some((u) => sameUrl(u) === p.what)
      : p.kind === 'quote' || p.kind === 'capture-talk' ? unlink(x).includes(p.what)
        : p.kind === 'note-number' ? inNote && nums(x).has(p.what)
          : p.kind === 'note-claim' ? inNote && norm(unlink(x)).includes(norm(p.what)) : false);
  const cut = (t, inNote) => t.split(/\n{2,}/).map((par) => sentences(par).filter((x) => !bad(x, inNote)).join(' ')).filter(Boolean).join('\n\n');
  const out = { note: cut(s.note, true), reply: cut(s.reply, false) };
  const ok = new Set(opened.map(sameUrl));
  if (norm(out.note).split(' ').length < 15 || norm(out.reply).split(' ').length < 80) return null;
  return new Set(links(out.reply + out.note).map(sameUrl).filter((u) => ok.has(u))).size >= min ? join(out) : null;
}
export function sentences(par) {
  const hold = [];
  const t = par.replace(LINK, (m) => `\u0001${hold.push(m) - 1}\u0002`);
  return t.split(/(?<=[.!?]["”’)\u0002]?)\s+(?=["“(A-Z\u0001])/).map((x) => x.replace(/\u0001(\d+)\u0002/g, (_, i) => hold[+i]));
}
