// Storage: settings, URL-keyed result cache with TTL, and the daily analysis budget.

export const DEFAULT_SETTINGS = {
  apiKey: '',
  triageModel: 'claude-haiku-4-5-20251001',
  analysisModel: 'claude-sonnet-4-6',
  maxSearches: 8,
  dailyBudget: 25,          // full analyses per day before degrading to triage-only
  cacheTtlDays: 7,
  dwellMs: 3500,            // wait this long on a post before firing
  sites: {                  // per-site toggles
    twitter: true,
    reddit: true,
    threads: true,
    truthsocial: true,
    news: true
  },
  // User-added news domains beyond the seed allowlist (bare hostnames, e.g. "reuters.com")
  extraNewsDomains: []
};

export async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...(settings || {}), sites: { ...DEFAULT_SETTINGS.sites, ...(settings?.sites || {}) } };
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({ settings });
}

// ---------- Result cache ----------

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    u.search = ''; // tracking params shouldn't bust the cache
    return u.toString();
  } catch (_) {
    return url;
  }
}

async function hash(str) {
  const data = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

export async function cacheKey(url) {
  return 'cache:' + (await hash(normalizeUrl(url)));
}

export async function getCached(url, ttlDays) {
  const key = await cacheKey(url);
  const obj = await chrome.storage.local.get(key);
  const entry = obj[key];
  if (!entry) return null;
  const ageMs = Date.now() - entry.timestamp;
  if (ageMs > ttlDays * 24 * 60 * 60 * 1000) {
    await chrome.storage.local.remove(key);
    return null;
  }
  return entry;
}

export async function setCached(url, entry) {
  const key = await cacheKey(url);
  await chrome.storage.local.set({ [key]: { ...entry, url: normalizeUrl(url), timestamp: Date.now() } });
}

export async function clearCache() {
  const all = await chrome.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith('cache:'));
  if (keys.length) await chrome.storage.local.remove(keys);
  return keys.length;
}

// ---------- Daily budget ----------

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

export async function budgetRemaining() {
  const settings = await getSettings();
  const { budget } = await chrome.storage.local.get('budget');
  if (!budget || budget.date !== todayString()) return settings.dailyBudget;
  return Math.max(0, settings.dailyBudget - budget.used);
}

export async function consumeBudget() {
  const { budget } = await chrome.storage.local.get('budget');
  const today = todayString();
  const used = budget && budget.date === today ? budget.used + 1 : 1;
  await chrome.storage.local.set({ budget: { date: today, used } });
}
