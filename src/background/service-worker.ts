import { analyzeWithOpenAI } from "./openai";
import {
  getCacheEntry,
  getDailyUsage,
  getSettings,
  getTabState,
  isCacheFresh,
  saveCacheEntry,
  saveDailyUsage,
  saveSettings,
  saveTabState
} from "./storage";
import { sha256Hex } from "../shared/hash";
import { canSpendAnalysis, incrementUsage } from "../shared/usage";
import { isEnabledSite } from "../shared/url-support";
import type { AnalysisState, ExtractedContent, RuntimeMessage } from "../shared/types";

const SIDEPANEL_PATH = "sidepanel.html";

chrome.runtime.onInstalled.addListener(() => {
  initializeSidePanels().catch(console.error);
});

initializeSidePanels().catch(console.error);

chrome.tabs.onCreated.addListener((tab) => {
  if (typeof tab.id === "number") {
    configureTabSidePanel(tab.id).catch(console.error);
  }
});

chrome.tabs.onUpdated.addListener((tabId) => {
  configureTabSidePanel(tabId).catch(console.error);
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  publishCurrentTabState(tabId).catch(console.error);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  saveTabState(tabId, { status: "empty", updatedAt: Date.now() }).catch(console.error);
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch((error: unknown) => {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unexpected error" });
    });
  return true;
});

async function handleMessage(message: RuntimeMessage, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (message.type) {
    case "prism:pageExtracted": {
      const tabId = sender.tab?.id;
      if (typeof tabId !== "number") {
        return { ok: false, error: "Missing tab id" };
      }
      void processExtractedContent(tabId, message.payload);
      return { ok: true };
    }
    case "prism:getActiveState":
      return { ok: true, ...(await getActiveTabState()) };
    case "prism:getSettings":
      return { ok: true, settings: await getSettings() };
    case "prism:saveSettings":
      await saveSettings(message.payload);
      return { ok: true, settings: message.payload };
    case "prism:openOptions":
      chrome.runtime.openOptionsPage();
      return { ok: true };
    default:
      return { ok: false, error: "Unknown message" };
  }
}

async function processExtractedContent(tabId: number, content: ExtractedContent): Promise<void> {
  await configureTabSidePanel(tabId);

  const settings = await getSettings();
  const textHash = await sha256Hex(`${content.url}\n${content.text}`);

  if (!settings.autoAnalyze || !isEnabledSite(content.siteType, settings.enabledDomains)) {
    await publishState(tabId, {
      status: "unsupported",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      error: "This source is disabled in Prism settings.",
      updatedAt: Date.now()
    });
    return;
  }

  if (!settings.apiKey.trim()) {
    await publishState(tabId, {
      status: "missing_key",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      updatedAt: Date.now()
    });
    return;
  }

  const cached = await getCacheEntry(textHash);
  if (cached && isCacheFresh(cached, settings.cacheTtlHours)) {
    await publishState(tabId, {
      status: "complete",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      result: cached.result,
      cacheHit: true,
      updatedAt: Date.now()
    });
    return;
  }

  const usage = await getDailyUsage();
  if (!canSpendAnalysis(usage, settings.dailyLimit)) {
    await publishState(tabId, {
      status: "limit_reached",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      error: "Daily analysis limit reached.",
      updatedAt: Date.now()
    });
    return;
  }

  await publishState(tabId, {
    status: "loading",
    url: content.url,
    title: content.title,
    siteType: content.siteType,
    textHash,
    updatedAt: Date.now()
  });

  await saveDailyUsage(incrementUsage(usage));

  try {
    const result = await analyzeWithOpenAI({
      apiKey: settings.apiKey.trim(),
      model: settings.model.trim() || "gpt-5.5",
      content
    });

    await saveCacheEntry({
      result,
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      createdAt: Date.now()
    });

    await publishState(tabId, {
      status: "complete",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      result,
      cacheHit: false,
      updatedAt: Date.now()
    });
  } catch (error) {
    await publishState(tabId, {
      status: "error",
      url: content.url,
      title: content.title,
      siteType: content.siteType,
      textHash,
      error: error instanceof Error ? error.message : "Analysis failed.",
      updatedAt: Date.now()
    });
  }
}

async function getActiveTabState(): Promise<{ tabId?: number; state: AnalysisState }> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return { state: { status: "empty", updatedAt: Date.now() } };
  }

  await configureTabSidePanel(tab.id);

  return {
    tabId: tab.id,
    state: (await getTabState(tab.id)) ?? { status: "empty", updatedAt: Date.now() }
  };
}

async function publishState(tabId: number, state: AnalysisState): Promise<void> {
  await saveTabState(tabId, state);
  chrome.runtime.sendMessage({ type: "prism:stateUpdated", payload: { tabId, state } } satisfies RuntimeMessage).catch(() => {
    // Side panel may not be open yet.
  });
}

async function publishCurrentTabState(tabId: number): Promise<void> {
  await configureTabSidePanel(tabId);

  const state = (await getTabState(tabId)) ?? { status: "empty", updatedAt: Date.now() };
  chrome.runtime.sendMessage({ type: "prism:stateUpdated", payload: { tabId, state } } satisfies RuntimeMessage).catch(() => {
    // Side panel may not be open yet.
  });
}

async function initializeSidePanels(): Promise<void> {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.map((tab) => (typeof tab.id === "number" ? configureTabSidePanel(tab.id) : Promise.resolve())));
}

async function configureTabSidePanel(tabId: number): Promise<void> {
  try {
    await chrome.sidePanel.setOptions({
      tabId,
      path: SIDEPANEL_PATH,
      enabled: true
    });
  } catch (error) {
    console.error(error);
  }
}
