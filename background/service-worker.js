// Prism service worker: orchestrates detection → extraction → triage → analysis → render.

import { runTriage, runAnalysis, ApiError } from './api.js';
import {
  getSettings, getCached, setCached, cacheKey,
  budgetRemaining, consumeBudget
} from './cache.js';

// ---------- Per-tab state ----------
// status: idle | waiting | extracting | triaging | skipped | analyzing | done | error | budget | nokey | offsite
const tabState = new Map();

function setState(tabId, patch) {
  const prev = tabState.get(tabId) || { status: 'idle' };
  const next = { ...prev, ...patch, tabId };
  tabState.set(tabId, next);
  updateBadge(tabId, next);
  broadcast({ type: 'state', tabId, state: next });
  return next;
}

function getState(tabId) {
  return tabState.get(tabId) || { tabId, status: 'idle' };
}

// ---------- Panel messaging ----------
const panelPorts = new Set();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'prism-panel') return;
  panelPorts.add(port);
  port.onDisconnect.addListener(() => panelPorts.delete(port));
  port.onMessage.addListener(async (msg) => {
    if (msg.type === 'subscribe' && typeof msg.tabId === 'number') {
      // If the worker restarted and lost in-memory state, try to restore from cache.
      let state = getState(msg.tabId);
      if (state.status === 'idle') {
        state = await restoreFromCache(msg.tabId, state);
      }
      port.postMessage({ type: 'state', tabId: msg.tabId, state });
    }
  });
});

function broadcast(msg) {
  for (const port of panelPorts) {
    try { port.postMessage(msg); } catch (_) { /* port closed */ }
  }
}

async function restoreFromCache(tabId, fallback) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab?.url) return fallback;
    const settings = await getSettings();
    const cached = await getCached(tab.url, settings.cacheTtlDays);
    if (cached?.markdown) {
      return setState(tabId, {
        status: 'done', markdown: cached.markdown, meta: cached.meta,
        cached: true, searches: cached.searches || []
      });
    }
    if (cached?.skipped) {
      return setState(tabId, { status: 'skipped', reason: cached.reason, meta: cached.meta, cached: true });
    }
  } catch (_) { /* tab gone */ }
  return fallback;
}

// ---------- Badge ----------
const BADGES = {
  waiting:   { text: '',    color: '#8b8b8b' },
  extracting:{ text: '…',   color: '#8b8b8b' },
  triaging:  { text: '…',   color: '#8b8b8b' },
  analyzing: { text: '…',   color: '#5a4fcf' },
  done:      { text: '◆',   color: '#5a4fcf' },
  skipped:   { text: '',    color: '#8b8b8b' },
  error:     { text: '!',   color: '#c0392b' },
  budget:    { text: 'cap', color: '#b7791f' },
  nokey:     { text: 'key', color: '#b7791f' },
  idle:      { text: '',    color: '#8b8b8b' }
};

function updateBadge(tabId, state) {
  const badge = BADGES[state.status] || BADGES.idle;
  chrome.action.setBadgeText({ tabId, text: badge.text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: badge.color }).catch(() => {});
}

// ---------- URL detection ----------
const POST_PATTERNS = [
  { site: 'twitter',     hosts: /(^|\.)((x|twitter)\.com)$/,      path: /^\/[^\/]+\/status\/\d+/ },
  { site: 'reddit',      hosts: /(^|\.)reddit\.com$/,             path: /^(\/r\/[^\/]+)?\/comments\/[a-z0-9]+/i },
  { site: 'threads',     hosts: /(^|\.)threads\.(com|net)$/,      path: /^\/@[^\/]+\/post\/[^\/]+/ },
  { site: 'truthsocial', hosts: /(^|\.)truthsocial\.com$/,        path: /^\/@[^\/]+\/(posts|statuses)\/\d+/ }
];

const SEED_NEWS_DOMAINS = [
  'nytimes.com', 'washingtonpost.com', 'wsj.com', 'foxnews.com', 'cnn.com',
  'nbcnews.com', 'abcnews.go.com', 'cbsnews.com', 'bbc.com', 'bbc.co.uk',
  'theguardian.com', 'nypost.com', 'dailywire.com', 'huffpost.com'
];

function matchUrl(url, settings) {
  let u;
  try { u = new URL(url); } catch (_) { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname;

  for (const p of POST_PATTERNS) {
    if (p.hosts.test(host) && p.path.test(u.pathname)) {
      return settings.sites[p.site] ? { site: p.site, kind: 'post' } : null;
    }
  }

  const newsDomains = [...SEED_NEWS_DOMAINS, ...(settings.extraNewsDomains || [])];
  const isNews = newsDomains.some((d) => host === d || host.endsWith('.' + d));
  if (isNews && settings.sites.news) {
    // Root/section pages aren't articles; require some path depth.
    if (u.pathname.length > 12 || /\/\d{4}\//.test(u.pathname)) {
      return { site: 'news', kind: 'article' };
    }
  }
  return null;
}

// ---------- Dwell timers ----------
const dwellTimers = new Map(); // tabId -> { timer, url }

function cancelDwell(tabId) {
  const entry = dwellTimers.get(tabId);
  if (entry) {
    clearTimeout(entry.timer);
    dwellTimers.delete(tabId);
  }
}

async function onNavigation(tabId, url) {
  cancelDwell(tabId);
  const settings = await getSettings();
  const match = matchUrl(url, settings);

  if (!match) {
    setState(tabId, { status: 'idle', markdown: null, meta: null, reason: null });
    return;
  }

  // Cache hit? Render immediately, no dwell.
  const cached = await getCached(url, settings.cacheTtlDays);
  if (cached?.markdown) {
    setState(tabId, { status: 'done', markdown: cached.markdown, meta: cached.meta, cached: true, searches: cached.searches || [] });
    return;
  }
  if (cached?.skipped) {
    setState(tabId, { status: 'skipped', reason: cached.reason, meta: cached.meta, cached: true });
    return;
  }

  setState(tabId, { status: 'waiting', match, url });
  const timer = setTimeout(() => {
    dwellTimers.delete(tabId);
    startPipeline(tabId, url, match, /*force*/ false);
  }, settings.dwellMs);
  dwellTimers.set(tabId, { timer, url });
}

// ---------- Pipeline ----------
const inFlight = new Map(); // normalized url -> Promise, for cross-tab dedupe

async function startPipeline(tabId, url, match, force) {
  const settings = await getSettings();

  if (!settings.apiKey) {
    setState(tabId, { status: 'nokey' });
    return;
  }

  // Confirm the tab is still on this URL (user may have navigated away during dwell)
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !tab.url.startsWith(url.split('#')[0].split('?')[0])) {
      if (tab.url !== url) return;
    }
  } catch (_) { return; }

  // Cross-tab dedupe: same post open in multiple tabs = one run.
  const flightKey = url.split('#')[0];
  if (inFlight.has(flightKey)) {
    setState(tabId, { status: 'analyzing', progress: 'Analysis already running in another tab…' });
    try {
      await inFlight.get(flightKey);
      const cached = await getCached(url, settings.cacheTtlDays);
      if (cached?.markdown) setState(tabId, { status: 'done', markdown: cached.markdown, meta: cached.meta, searches: cached.searches || [] });
      else if (cached?.skipped) setState(tabId, { status: 'skipped', reason: cached.reason, meta: cached.meta });
    } catch (_) { /* the owning tab reports the error */ }
    return;
  }

  const run = (async () => {
    // 1. Extract
    setState(tabId, { status: 'extracting', url });
    const extracted = await requestExtraction(tabId, match);
    if (!extracted || !extracted.ok) {
      setState(tabId, { status: 'error', error: extracted?.error || 'Could not read this post. The site may have changed its layout.' });
      return;
    }
    if (!extracted.isPost) {
      setState(tabId, { status: 'idle' });
      return;
    }
    if (!extracted.text || extracted.text.trim().length < 20) {
      setState(tabId, { status: 'skipped', reason: 'Not enough text to analyze.', meta: metaOf(extracted) });
      return;
    }

    const meta = metaOf(extracted);

    // 2. Triage
    setState(tabId, { status: 'triaging', meta });
    const keepAlive = startKeepAlive();
    try {
      const triage = await runTriage(extracted, settings);
      if (!triage.worth_analyzing) {
        await setCached(url, { skipped: true, reason: triage.reason, meta });
        setState(tabId, { status: 'skipped', reason: triage.reason, meta });
        return;
      }

      // 3. Budget check (analyses only — triage is cheap)
      const remaining = await budgetRemaining();
      if (remaining <= 0 && !force) {
        setState(tabId, { status: 'budget', reason: triage.reason, meta });
        return;
      }

      // 4. Full analysis, streamed
      await consumeBudget();
      let markdown = '';
      const searches = [];
      setState(tabId, { status: 'analyzing', meta, markdown: '', searches });

      await runAnalysis(extracted, settings, {
        onDelta: (chunk) => {
          markdown += chunk;
          broadcast({ type: 'delta', tabId, chunk });
        },
        onSearch: (query) => {
          searches.push(query);
          broadcast({ type: 'search', tabId, query });
        },
        onReset: () => {
          markdown = '';
          broadcast({ type: 'reset', tabId });
        }
      });

      await setCached(url, { markdown, meta, searches, model: settings.analysisModel });
      setState(tabId, { status: 'done', markdown, meta, searches, cached: false });
    } finally {
      keepAlive.stop();
    }
  })();

  inFlight.set(flightKey, run);
  try {
    await run;
  } catch (err) {
    const message = err instanceof ApiError ? err.message : ('Analysis failed: ' + (err?.message || 'unknown error'));
    setState(tabId, { status: err?.status === 401 ? 'nokey' : 'error', error: message });
  } finally {
    inFlight.delete(flightKey);
  }
}

function metaOf(extracted) {
  return {
    url: extracted.url,
    site: extracted.site,
    author: extracted.author || null,
    title: extracted.title || null,
    timestamp: extracted.timestamp || null,
    excerpt: (extracted.text || '').slice(0, 140)
  };
}

async function requestExtraction(tabId, match) {
  const send = () => chrome.tabs.sendMessage(tabId, { type: 'prism-extract', match });
  try {
    return await send();
  } catch (_) {
    // Content script not present (worker restarted / page predates install). Inject and retry.
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content/extractors.js', 'content/detector.js']
      });
      return await send();
    } catch (err) {
      return { ok: false, error: 'Could not access the page to extract content.' };
    }
  }
}

// Keep the MV3 service worker alive during long streaming calls.
function startKeepAlive() {
  const interval = setInterval(() => chrome.runtime.getPlatformInfo().catch(() => {}), 20000);
  return { stop: () => clearInterval(interval) };
}

// ---------- Event wiring ----------

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  registerExtraNewsSites();
});

chrome.runtime.onStartup?.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId !== 0) return;
  onNavigation(details.tabId, details.url);
});

chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (details.frameId !== 0) return;
  onNavigation(details.tabId, details.url);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  cancelDwell(tabId);
  tabState.delete(tabId);
});

// Messages from the panel / options page
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === 'prism-get-state') {
      let state = getState(msg.tabId);
      if (state.status === 'idle') state = await restoreFromCache(msg.tabId, state);
      sendResponse(state);
    } else if (msg.type === 'prism-analyze-now' || msg.type === 'prism-reanalyze') {
      const tab = await chrome.tabs.get(msg.tabId);
      const settings = await getSettings();
      const match = matchUrl(tab.url, settings);
      if (!match) {
        sendResponse({ ok: false, error: 'This page is not a supported post or article.' });
        return;
      }
      if (msg.type === 'prism-reanalyze') {
        await chrome.storage.local.remove(await cacheKey(tab.url));
      }
      cancelDwell(msg.tabId);
      startPipeline(msg.tabId, tab.url, match, /*force*/ true);
      sendResponse({ ok: true });
    } else if (msg.type === 'prism-budget-remaining') {
      sendResponse({ remaining: await budgetRemaining() });
    } else if (msg.type === 'prism-register-news-sites') {
      await registerExtraNewsSites();
      sendResponse({ ok: true });
    }
  })().catch((err) => {
    console.error('Prism: message handler failed', err);
    sendResponse({ ok: false, error: err?.message || 'Prism could not complete that action.' });
  });
  return true; // async response
});

// Dynamically register content scripts for user-added news domains
// (requires the user to have granted the optional host permission via options).
async function registerExtraNewsSites() {
  const settings = await getSettings();
  const domains = settings.extraNewsDomains || [];
  try {
    await chrome.scripting.unregisterContentScripts({ ids: ['prism-extra-news'] }).catch(() => {});
    if (!domains.length) return;
    const matches = domains.flatMap((d) => [`https://${d}/*`, `https://*.${d}/*`]);
    await chrome.scripting.registerContentScripts([
      {
        id: 'prism-extra-news',
        matches,
        js: ['content/extractors.js', 'content/detector.js'],
        runAt: 'document_idle',
        persistAcrossSessions: true
      }
    ]);
  } catch (err) {
    console.warn('Prism: could not register extra news sites', err);
  }
}
