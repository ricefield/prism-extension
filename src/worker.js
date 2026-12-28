// Opens ChatGPT with the post the reader asked about. Runs only when they click, and keeps nothing.
import { SKILL } from './config.js';
import { link, prompt } from './handoff.js';
import { readBluesky } from './bluesky.js';

const full = (post) => (post?.key?.startsWith('bsky:') ? readBluesky(post, { signal: AbortSignal.timeout(8000) }) : post);
const handlers = {
  async open({ post }, sender) {
    const from = sender.tab ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
    const url = link(await full(post), SKILL); // the address is made here, so a page can't choose where it goes
    await chrome.tabs.create({ url, ...(from ? { index: from.index + 1, windowId: from.windowId, openerTabId: from.id } : {}) });
    return { ok: true };
  },
  prompt: async ({ post }) => ({ text: prompt(await full(post), SKILL) }),
};
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== 'worker' || sender.id !== chrome.runtime.id || !Object.hasOwn(handlers, m.type)) return;
  const ours = sender.url?.startsWith(chrome.runtime.getURL(''));
  if (!ours && (m.type !== 'open' || !sender.tab || sender.frameId !== 0)) return;
  handlers[m.type](m, sender).then(reply, (e) => reply({ error: e.message }));
  return true;
});
// Versions up to 0.2 kept an OpenRouter key, a daily limit, the day's cost and text settings.
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'update') chrome.storage.local.remove(['key', 'limit', 'spend', 'prefs']); });
