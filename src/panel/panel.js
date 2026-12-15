import { render, sources, toPlain } from './markdown.js';
import { sendFeedback } from '../feedback.js';
import { FEEDBACK, COPY, KEY } from '../config.js';
import { connect, checkKey } from '../connect.js';
import { AUTO_LIMIT } from '../engine/jobs.js';
const $ = (id) => document.getElementById(id);
const { id: windowId } = await chrome.windows.getCurrent(); // only ever follow this window's tabs
const ask = (m) => chrome.runtime.sendMessage({ to: 'worker', ...m });
let turn = 0, shown = '', view = null, tab = null;
document.head.append(Object.assign(document.createElement('style'), { textContent: PrismLogo.css }));

// Text settings: kept between visits, applied before anything is drawn.
const PREFS = { theme: 'auto', size: 'm', font: 'sans', spacing: 'normal' };
let prefs = { ...PREFS, ...(await chrome.storage.local.get('prefs')).prefs };
function applyPrefs() {
  for (const [k, v] of Object.entries(prefs)) document.documentElement.dataset[k] = v;
  for (const seg of document.querySelectorAll('.seg[data-pref]')) for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.v === prefs[seg.dataset.pref]));
}
applyPrefs();
for (const seg of document.querySelectorAll('.seg[data-pref]')) seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  prefs = { ...prefs, [seg.dataset.pref]: b.dataset.v }; applyPrefs(); chrome.storage.local.set({ prefs });
});
$('aa').onclick = () => { const open = $('prefs').hidden; $('prefs').hidden = !open; $('aa').setAttribute('aria-expanded', String(open)); };

// The reader's own OpenRouter account, unless this build carries a key.
let account = { key: null, limit: AUTO_LIMIT };
async function loadAccount() {
  const { key = null, limit = AUTO_LIMIT } = await chrome.storage.local.get(['key', 'limit']);
  account = { key: KEY || key, limit };
  if (KEY) return;
  $('account').hidden = false;
  $('acct-state').textContent = key ? 'Connected' : 'Not connected';
  $('acct-btn').textContent = key ? 'Disconnect' : 'Connect';
  for (const b of $('limit').children) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === limit));
}
await loadAccount();
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.key || c.limit)) loadAccount().then(refresh); });
$('limit').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) chrome.storage.local.set({ limit: Number(b.dataset.v) }); });
async function connectNow(button, get = connect) {
  button.disabled = true; $('connect-error').textContent = '';
  try {
    await chrome.storage.local.set({ key: await get() });
    $('paste-key').value = '';
    if (tab) chrome.tabs.sendMessage(tab, { type: 'recapture' }).catch(() => {}); // the post on screen was skipped while there was no key
  } catch (e) { $('connect-error').textContent = e.message; } finally { button.disabled = false; }
}
$('connect').onclick = () => connectNow($('connect'));
$('paste').onsubmit = (e) => { e.preventDefault(); connectNow($('paste-save'), () => checkKey($('paste-key').value)); };
$('acct-btn').onclick = () => (account.key ? chrome.storage.local.remove('key') : connectNow($('acct-btn')));

const MSG = {
  none: ['Prism looks at single posts and articles on X, Threads, Bluesky, Reddit, Substack and major news sites. Open one and stay a few seconds.'],
  waiting: ['Waiting to see if you stay on this one…', 'Read it now', 'recapture'],
  quiet: ['Prism doesn’t see much to add here.', 'Get context anyway', 'want'],
  flagged: ['Prism may have context to add.', 'Get context', 'want'],
  failed: ['', 'Try again', 'want'],
};
const STEPS = ['Read the post', 'Research', 'Check the sources'];
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function drawPost(v) {
  $('post').hidden = !v.site;
  $('author').textContent = v.author || v.site || '';
  $('site').textContent = v.author && v.site ? ' on ' + v.site : '';
  $('excerpt').textContent = v.title || '';
  $('excerpt').hidden = !v.title;
}
function drawWork(v) {
  // 0: reading the post and deciding, 1: researching, 2: checking. -1: not working.
  const at = v.status === 'new' || v.status === 'checking' ? 0 : v.status === 'running' ? (v.stage === 'checking' ? 2 : 1) : -1;
  if (!$('mark').firstChild) $('mark').innerHTML = PrismLogo.svg; // made once, so new steps don't restart its animation
  $('mark').firstChild.classList.toggle('busy', at >= 0);
  $('steps').hidden = $('trail').hidden = at < 0;
  if (at < 0) return;
  const steps = v.steps || [], reads = steps.filter((s) => s.kind === 'read').length;
  $('steps').replaceChildren(...STEPS.map((t, i) => {
    const li = document.createElement('li');
    li.className = i < at ? 'done' : i === at ? 'now' : '';
    li.textContent = t;
    if (i === 1 && reads) li.append(Object.assign(document.createElement('span'), { className: 'n', textContent: ` · ${reads} page${reads > 1 ? 's' : ''}` }));
    return li;
  }));
  const recent = at === 1 ? steps.slice(-4) : [];
  $('trail').hidden = !recent.length;
  $('trail').replaceChildren(...recent.map((s) => Object.assign(document.createElement('li'), { textContent: s.kind === 'search' ? `Searching “${s.what}”` : `Reading ${host(s.what)}`, title: s.what })));
}
function drawAnswer(v) {
  render(v.note, $('note')); render(v.reply, $('reply'));
  const list = sources(v.note + '\n\n' + v.reply);
  $('sources').hidden = !list.length;
  $('source-list').replaceChildren(...list.map((s) => {
    const li = document.createElement('li'), a = document.createElement('a');
    Object.assign(a, { href: s.url, target: '_blank', rel: 'noopener noreferrer', textContent: s.title });
    li.append(a, Object.assign(document.createElement('span'), { className: 'dom', textContent: s.domain }));
    return li;
  }));
  drawFeedback(v);
}
function draw(v) {
  const done = v.status === 'done', setup = v.status === 'setup';
  $('setup').hidden = !setup;
  if (setup && !$('setup-mark').firstChild) $('setup-mark').innerHTML = PrismLogo.svg;
  drawPost(v);
  $('answer').hidden = !done;
  $('state').hidden = done || setup;
  if (setup) return;
  if (done) return drawAnswer(v);
  let [msg, label, act] = MSG[v.status] || ['', null, null];
  if (v.status === 'new' || v.status === 'checking') msg = 'Seeing whether there’s context to add…';
  if (v.status === 'running') msg = 'This usually takes under a minute.';
  if (v.status === 'nothing') msg = v.nothing;
  if (v.status === 'failed') { msg = v.error; if (!v.ready) act = 'recapture'; }
  if (v.status === 'flagged' && v.capped) msg = account.limit === 0 ? 'Prism may have context to add. It only runs when you ask, so it’ll wait for you.' : 'Prism may have context to add. It has reached today’s automatic limit, so it’ll wait for you.';
  $('msg').textContent = msg;
  drawWork(v);
  $('go').hidden = !label;
  $('go').textContent = label || '';
  $('go').onclick = () => ask(act === 'want' ? { type: 'want', key: v.key } : { type: 'recapture', tab });
}

// Copy: plain text for anywhere, with links kept for places that take rich text.
async function copy(which, button) {
  const v = view;
  const md = which === 'note' ? v.note : `${v.note}\n\n${v.reply}`;
  const html = document.createElement('div'); render(md, html);
  const plain = toPlain(md) + (which === 'all' ? `\n\nAbout: ${v.url}` : '');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plain], { type: 'text/plain' }), 'text/html': new Blob([html.innerHTML], { type: 'text/html' }) })]);
  } catch { await navigator.clipboard.writeText(plain); }
  const was = button.textContent; button.textContent = 'Copied'; setTimeout(() => { button.textContent = was; }, 1500);
}
for (const b of document.querySelectorAll('[data-copy]')) b.onclick = () => copy(b.dataset.copy, b).catch(() => { b.textContent = 'Couldn’t copy'; });

// Feedback: one per post, remembered while the panel is open.
const sent = new Set();
let rating = null;
function drawFeedback(v) {
  $('feedback').hidden = !FEEDBACK;
  rating = null;
  $('fb-comment').value = ''; $('fb-error').textContent = '';
  $('fb-done').hidden = !sent.has(v.key);
  $('fb-more').hidden = true;
  for (const b of document.querySelectorAll('[data-rating]')) { b.setAttribute('aria-pressed', 'false'); b.disabled = sent.has(v.key); }
}
document.querySelector('.choices').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rating]'); if (!b || b.disabled) return;
  rating = b.dataset.rating;
  for (const x of document.querySelectorAll('[data-rating]')) x.setAttribute('aria-pressed', String(x === b));
  $('fb-more').hidden = false; $('fb-comment').focus();
});
$('fb-send').onclick = async () => {
  const v = view; if (!rating || !v) return;
  $('fb-send').disabled = true; $('fb-error').textContent = '';
  try {
    await sendFeedback(FEEDBACK, { rating, comment: $('fb-comment').value.trim(), post: v.url, note: v.note, reply: v.reply, copy: COPY });
    sent.add(v.key);
    if (view?.key === v.key) drawFeedback(v);
  } catch { $('fb-error').textContent = 'Couldn’t send. Try again?'; } finally { $('fb-send').disabled = false; }
};

async function refresh() {
  const mine = ++turn;
  const [t] = await chrome.tabs.query({ active: true, windowId });
  const v = t ? await ask({ type: 'view', tab: t.id }).catch(() => null) : null;
  if (mine !== turn) return; // a newer refresh has started
  const next = !account.key ? { status: 'setup' } : v?.status ? v : { status: 'none' };
  tab = t?.id;
  if (tab && next.key) chrome.tabs.sendMessage(tab, { type: 'panel', key: next.key, open: true }).catch(() => {}); // the page hides its pill while this shows the post
  const s = JSON.stringify(next);
  if (s !== shown) { shown = s; draw(next); if (next.key !== view?.key) scrollTo(0, 0); view = next; }
}
addEventListener('pagehide', () => { if (tab && view?.key) chrome.tabs.sendMessage(tab, { type: 'panel', key: view.key, open: false }).catch(() => {}); });
chrome.runtime.onMessage.addListener((m, s) => { if (m?.to === 'panel' && s.id === chrome.runtime.id) refresh(); });
chrome.tabs.onActivated.addListener((i) => { if (i.windowId === windowId) refresh(); });
chrome.tabs.onUpdated.addListener((id, c, t) => { if (t.windowId === windowId && t.active && (c.url || c.status)) refresh(); });
setInterval(refresh, 2000); // never stuck on an old post, even if a message is missed
refresh();
