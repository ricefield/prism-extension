import { extractPageContent } from "./extractors";
import type { RuntimeMessage } from "../shared/types";

let lastSignature = "";
let debounceTimer: number | undefined;
let lastUrl = location.href;

scheduleExtraction(900);

const observer = new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    lastSignature = "";
  }
  scheduleExtraction(1200);
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});

window.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    scheduleExtraction(500);
  }
});

function scheduleExtraction(delay: number): void {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(sendExtraction, delay);
}

function sendExtraction(): void {
  const content = extractPageContent(document, location.href);
  if (!content) {
    return;
  }

  const signature = `${content.url}|${content.text.slice(0, 500)}|${content.text.length}`;
  if (signature === lastSignature) {
    return;
  }
  lastSignature = signature;

  chrome.runtime.sendMessage({ type: "prism:pageExtracted", payload: content } satisfies RuntimeMessage).catch(() => {
    // The extension may have been reloaded while this content script is still alive.
  });
}
