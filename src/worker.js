// Passes messages on and keeps nothing in memory, so it can be stopped at any moment.
import { KEY } from './config.js';
import { AUTO_LIMIT } from './engine/jobs.js';
let making = null;
async function engine() {
  if (await chrome.offscreen.hasDocument()) return making;
  making ??= chrome.offscreen.createDocument({ url: 'src/offscreen/offscreen.html', reasons: ['WORKERS'], justification: 'Runs a research request that outlives the service worker.' }).catch((e) => { if (!/single offscreen/i.test(e.message)) throw e; }).finally(() => { making = null; });
  return making;
}
async function toEngine(m) {
  await engine();
  for (let i = 0; ; i++) {
    try { const r = await chrome.runtime.sendMessage({ to: 'engine', ...m }); if (r) return r; } catch (e) { if (i > 40) throw e; }
    if (i > 40) throw new Error('the engine did not start');
    await new Promise((r) => setTimeout(r, 50));
  }
}
const today = () => new Date().toLocaleDateString('en-CA');
let queue = Promise.resolve();
const locked = (fn) => (queue = queue.then(fn, fn));
async function spent() { const { spend } = await chrome.storage.local.get('spend'); return spend?.day === today() ? spend.usd : 0; }
// A build either carries its own key (yours, for friends) or uses the reader's, connected in the panel.
const key = async () => KEY || (await chrome.storage.local.get('key')).key || null;
const limit = async () => { if (KEY) return AUTO_LIMIT; const { limit: l } = await chrome.storage.local.get('limit'); return typeof l === 'number' && l >= 0 ? l : AUTO_LIMIT; };
const add = (cost) => locked(async () => { const usd = (await spent()) + cost; await chrome.storage.local.set({ spend: { day: today(), usd } }); });

const handlers = {
  here: (m, s) => chrome.offscreen.hasDocument().then((has) => has && toEngine({ type: 'here', tab: s.tab.id, key: m.key })).then(() => changed()),
  seen: async (m, s) => (await key()) && toEngine({ type: 'seen', tab: s.tab.id, post: m.post }).then(() => changed()),
  open: (m, s) => { const p = chrome.sidePanel.open({ tabId: s.tab.id }); return Promise.all([p, toEngine({ type: 'want', key: m.key })]); }, // open() must come first, while the click still counts
  view: (m) => toEngine({ type: 'view', tab: m.tab }),
  want: (m) => toEngine({ type: 'want', key: m.key }),
  recapture: (m) => chrome.tabs.sendMessage(m.tab, { type: 'recapture' }),
  spend: (m) => add(m.cost),
  spent: () => locked(spent),
  key,
  limit,
  status: async (m) => { await Promise.all(m.tabs.map((t) => chrome.tabs.sendMessage(t, { type: 'status', key: m.key, status: m.status }).catch(() => {}))); changed(); },
};
const FROM_PAGE = new Set(['here', 'seen', 'open']);
const changed = () => { chrome.runtime.sendMessage({ to: 'panel' }).catch(() => {}); };
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== 'worker' || sender.id !== chrome.runtime.id || !handlers[m.type]) return;
  if (FROM_PAGE.has(m.type) ? !sender.tab : !sender.url?.startsWith(chrome.runtime.getURL(''))) return;
  if (FROM_PAGE.has(m.type) && sender.frameId !== 0) return;
  Promise.resolve(handlers[m.type](m, sender)).then((r) => reply(r ?? null), (e) => reply({ error: e.message }));
  return true;
});
chrome.tabs.onRemoved.addListener(async (tab) => { if (await chrome.offscreen.hasDocument()) toEngine({ type: 'closed', tab }).catch(() => {}); });
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  if (reason === 'install' && !(await key())) chrome.tabs.create({ url: 'src/panel/panel.html' }); // the panel's setup screen, so a new reader knows to connect
});
