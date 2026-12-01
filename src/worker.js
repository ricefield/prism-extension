// Passes messages on and keeps nothing in memory, so it can be stopped at any moment.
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
const add = (cost) => locked(async () => { const usd = (await spent()) + cost; await chrome.storage.local.set({ spend: { day: today(), usd } }); });

const handlers = {
  here: (m, s) => chrome.offscreen.hasDocument().then((has) => has && toEngine({ type: 'here', tab: s.tab.id, key: m.key })).then(() => changed()),
  seen: (m, s) => toEngine({ type: 'seen', tab: s.tab.id, post: m.post }).then(() => changed()),
  open: (m, s) => { const p = chrome.sidePanel.open({ tabId: s.tab.id }); return Promise.all([p, toEngine({ type: 'want', key: m.key })]); }, // open() must come first, while the click still counts
  view: (m) => toEngine({ type: 'view', tab: m.tab }),
  want: (m) => toEngine({ type: 'want', key: m.key }),
  recapture: (m) => chrome.tabs.sendMessage(m.tab, { type: 'recapture' }),
  spend: (m) => add(m.cost),
  spent: () => locked(spent),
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
chrome.runtime.onInstalled.addListener(() => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }));
