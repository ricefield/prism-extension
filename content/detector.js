// Listens for extraction requests from the service worker and routes to extractors.js.
// SPAs render lazily, so extraction retries briefly if the post isn't in the DOM yet.

(function () {
  'use strict';
  if (window.__prismDetectorLoaded) return; // guard against double injection
  window.__prismDetectorLoaded = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function extractWithRetry(site) {
    // Up to ~6 seconds of retries for SPA hydration.
    let last = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      last = window.__prismExtract(site);
      if (last && last.isPost === false) return last;                 // definitively not a post page
      if (last && last.isPost && last.text && last.text.length >= 20) return last; // got content
      await sleep(750);
    }
    return last || { isPost: true, text: '', error: 'Timed out waiting for the page to render.' };
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type !== 'prism-extract') return;
    (async () => {
      const site = msg.match?.site;
      const result = await extractWithRetry(site);
      sendResponse({
        ok: !result.error,
        error: result.error || null,
        isPost: Boolean(result.isPost),
        site,
        url: location.href,
        text: result.text || '',
        author: result.author || '',
        timestamp: result.timestamp || '',
        title: result.title || '',
        quoted: result.quoted || '',
        links: result.links || []
      });
    })();
    return true; // async response
  });
})();
