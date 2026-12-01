import { render } from './markdown.js';
const $ = (id) => document.getElementById(id);
const { id: windowId } = await chrome.windows.getCurrent(); // only ever follow this window's tabs
const ask = (m) => chrome.runtime.sendMessage({ to: 'worker', ...m });
let turn = 0, shown = '', view = null, tab = null;
const MSG = {
  none: ['Prism looks at single posts and articles on X, Threads, Bluesky, Reddit, Substack and major news sites. Open one and stay a few seconds.'],
  waiting: ['Waiting to see if you stay on this one…', 'Read it now', 'recapture'],
  new: ['Having a look…'], checking: ['Having a look…'],
  quiet: ['Prism doesn’t see much to add here.', 'Get context anyway', 'want'],
  flagged: ['Prism may have context to add.', 'Get context', 'want'],
  failed: ['', 'Try again', 'want'],
};
function draw(v) {
  const done = v.status === 'done';
  $('what').textContent = [v.site, v.author, v.title && v.title.slice(0, 90)].filter(Boolean).join(' · ');
  $('note').hidden = $('reply').hidden = !done;
  $('state').hidden = done;
  if (done) { render(v.note, $('note')); render(v.reply, $('reply')); return; }
  let [msg, label, act] = MSG[v.status] || ['Something went wrong.'];
  if (v.status === 'running') msg = v.stage === 'checking' ? 'Checking the sources…' : 'Reading and researching. This usually takes under a minute.';
  if (v.status === 'nothing') msg = v.nothing;
  if (v.status === 'failed') { msg = v.error; if (!v.ready) act = 'recapture'; }
  if (v.status === 'flagged' && v.capped) msg = 'Prism may have context to add. It has reached today’s automatic limit, so it’ll wait for you.';
  $('msg').textContent = msg;
  $('go').hidden = !label;
  $('go').textContent = label || '';
  $('go').onclick = () => ask(act === 'want' ? { type: 'want', key: v.key } : { type: 'recapture', tab });
}
async function refresh() {
  const mine = ++turn;
  const [t] = await chrome.tabs.query({ active: true, windowId });
  const v = t ? await ask({ type: 'view', tab: t.id }).catch(() => null) : null;
  if (mine !== turn) return; // a newer refresh has started
  const next = v?.status ? v : { status: 'none' };
  tab = t?.id;
  const s = JSON.stringify(next);
  if (s !== shown) { shown = s; draw(next); if (next.key !== view?.key) scrollTo(0, 0); view = next; }
}
chrome.runtime.onMessage.addListener((m, s) => { if (m?.to === 'panel' && s.id === chrome.runtime.id) refresh(); });
chrome.tabs.onActivated.addListener((i) => { if (i.windowId === windowId) refresh(); });
chrome.tabs.onUpdated.addListener((id, c, t) => { if (t.windowId === windowId && t.active && (c.url || c.status)) refresh(); });
setInterval(refresh, 2000); // never stuck on an old post, even if a message is missed
refresh();
