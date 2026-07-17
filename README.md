# Prism — Chrome extension

Refracts reductive, incendiary, or rage-baiting posts and articles into the fuller spectrum of considerations underneath them. When you open an individual post on X/Twitter, Reddit, Threads, or Truth Social — or an article on an allowlisted news site — Prism automatically checks whether it contains claims worth analyzing (cheap triage call), and if so runs the full Prism skill with web search and streams the analysis into Chrome's side panel.

## Install

1. Get an Anthropic API key at [console.anthropic.com](https://console.anthropic.com).
2. Open `chrome://extensions`, enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Click the Prism icon → **Settings** → paste your API key → **Save settings**.
5. Open any individual post (e.g. an `x.com/.../status/...` URL). The badge shows progress; click the Prism toolbar icon to open the side panel and see the analysis.

## How it works

```
navigation → URL pattern match → 3.5s dwell → DOM extraction (content script)
  → cache check → triage (Haiku, ~$0.001) → skip, or:
  → full Prism analysis (Sonnet + web search, streamed to the side panel)
```

- **Two-stage pipeline.** Triage filters out posts with no contestable claims so the expensive call only runs when there's something to refract. The full analysis uses the Prism skill verbatim as its system prompt (see `background/prompts.js`).
- **Per-tab.** Each tab has its own state; the side panel follows your active tab.
- **Cache.** Results are cached per URL for 7 days (configurable). "Re-analyze" in the panel forces a fresh run — use it for developing stories.
- **Daily budget.** Default 25 automatic analyses/day; past that, Prism degrades to triage-only with a click-to-analyze button. A full analysis typically costs roughly $0.05–0.15 depending on model and searches.
- **Dedupe.** The same post open in multiple tabs runs one analysis.

## Cost & key notes

- Your key lives in `chrome.storage.local` on this device only. Requests go directly from your browser to `api.anthropic.com` — there is no server in between.
- **Do not redistribute this extension with a key baked in.** Anyone can extract it from the bundle. Each person loads their own key (that's the BYOK design).

## Adding news sites

Settings → News allowlist → add a domain. Chrome prompts for permission on that site (required for the content script to read articles there). Seed allowlist: NYT, WaPo, WSJ, Fox News, CNN, NBC, ABC, CBS, BBC, Guardian, NY Post, Daily Wire, HuffPost.

## Editing the skill

`SKILL.md` (extension root) is the single source of truth — `background/prompts.js` is generated from it and marked as such. After any skill edit:

```
node build-prompts.js        # regenerates background/prompts.js from SKILL.md
```

Then reload the extension at `chrome://extensions`. Never edit `prompts.js` by hand — the next build will overwrite it. If your canonical SKILL.md lives elsewhere (e.g. a Claude project), pass its path: `node build-prompts.js ../prism-SKILL.md`.

## When a site breaks the extractor

Social sites change their DOM regularly (X especially). Symptoms: the panel says "Could not read this post." Fix: update the selectors in `content/extractors.js` — each site has its own function with layered fallbacks (DOM selectors first, `og:` meta tags as a last resort). The rest of the pipeline is unaffected.

## Files

```
SKILL.md                      the Prism skill — single source of truth
build-prompts.js              regenerates background/prompts.js from SKILL.md
manifest.json                 MV3 config, host permissions, content scripts
background/
  service-worker.js           orchestration: detection, dwell, pipeline, per-tab state, badge
  api.js                      Anthropic client: triage (JSON) + streaming analysis w/ web search
  prompts.js                  GENERATED from SKILL.md — do not edit by hand
  cache.js                    settings, URL-keyed result cache, daily budget
content/
  extractors.js               per-site DOM scrapers (defensive, multi-fallback)
  detector.js                 message handler, SPA-hydration retry loop
sidepanel/                    streaming renderer, spectrum-mapped section headers
options/                      key, models, budget, site toggles, allowlist manager
```
