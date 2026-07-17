import { DEFAULT_SETTINGS } from "../shared/defaults";
import type { AnalysisState, CacheEntry, DailyUsage, Settings } from "../shared/types";

const SETTINGS_KEY = "prism:settings";
const USAGE_KEY = "prism:usage";

export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(stored[SETTINGS_KEY] ?? {}) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

export async function getDailyUsage(): Promise<DailyUsage | undefined> {
  const stored = await chrome.storage.local.get(USAGE_KEY);
  return stored[USAGE_KEY] as DailyUsage | undefined;
}

export async function saveDailyUsage(usage: DailyUsage): Promise<void> {
  await chrome.storage.local.set({ [USAGE_KEY]: usage });
}

export async function getCacheEntry(textHash: string): Promise<CacheEntry | undefined> {
  const key = cacheKey(textHash);
  const stored = await chrome.storage.local.get(key);
  return stored[key] as CacheEntry | undefined;
}

export async function saveCacheEntry(entry: CacheEntry): Promise<void> {
  await chrome.storage.local.set({ [cacheKey(entry.textHash)]: entry });
}

export async function getTabState(tabId: number): Promise<AnalysisState | undefined> {
  const key = tabStateKey(tabId);
  if (chrome.storage.session) {
    const stored = await chrome.storage.session.get(key);
    return stored[key] as AnalysisState | undefined;
  }

  const stored = await chrome.storage.local.get(key);
  return stored[key] as AnalysisState | undefined;
}

export async function saveTabState(tabId: number, state: AnalysisState): Promise<void> {
  const key = tabStateKey(tabId);
  if (chrome.storage.session) {
    await chrome.storage.session.set({ [key]: state });
    return;
  }

  await chrome.storage.local.set({ [key]: state });
}

export function isCacheFresh(entry: CacheEntry, cacheTtlHours: number, now = Date.now()): boolean {
  const ttlMs = cacheTtlHours * 60 * 60 * 1000;
  return ttlMs > 0 && now - entry.createdAt <= ttlMs;
}

function cacheKey(textHash: string): string {
  return `prism:cache:${textHash}`;
}

function tabStateKey(tabId: number): string {
  return `prism:tab:${tabId}`;
}
