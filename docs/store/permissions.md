# Permission justifications

These are for the manifest that `scripts/build.mjs` makes for the keyless store build (`npm run package`):

```
permissions:      sidePanel, storage, offscreen, tabs, identity
host_permissions: https://*/*
content_scripts:  the sites in src/sites.js (MATCHES)
```

Each section below starts with text to paste into the matching box on the dashboard's Privacy practices tab.
Notes for us follow it.

Expect an in-depth review. Google says extensions with broad host permissions such as `https://*/*` take
longer, so plan for days to a few weeks rather than hours.

---

## sidePanel

> Prism shows its note and sourced reply in Chrome's side panel, next to the post being read. Clicking the
> toolbar icon or the pill Prism adds to the page opens the panel.

Used for `chrome.sidePanel.open` (`src/worker.js`, after the reader clicks the pill),
`chrome.sidePanel.setPanelBehavior` (the toolbar icon opens the panel) and `side_panel.default_path`.

## storage

> Saves the reader's settings (daily spending limit, theme, text size), today's running cost so the daily
> limit can be enforced, and the reader's OpenRouter key. Everything is kept in chrome.storage.local, on this
> device only.

Keys stored: `key`, `limit`, `spend` (`{day, usd}`) and `prefs`. Nothing else. Posts and answers stay only
in memory until the tab closes.

## offscreen

> A reply takes 30 to 90 seconds of research: several model requests and page reads. A Manifest V3 service
> worker can be stopped partway through that, so the research runs in an offscreen document (reason
> WORKERS), which stays alive until the reply is finished. It has no UI.

`chrome.offscreen.createDocument({ reasons: ['WORKERS'], ... })` in `src/worker.js`. The engine lives in
`src/offscreen/offscreen.js`.

## tabs

> Prism's side panel follows the active tab. It listens for tab switches and page changes to show the answer
> for the post in front of the reader, sends messages to the page's content script (to hide the pill while
> the panel shows that post), and opens the setup page in a new tab right after install.

Calls: `chrome.tabs.query({active, windowId})`, `tabs.onActivated`, `tabs.onUpdated` (reads `changeInfo.url`),
`tabs.sendMessage`, `tabs.create`, `tabs.onRemoved`.

**This permission is probably unnecessary.** None of those calls needs `tabs` by itself. The only thing it
adds is reading tab URLs and titles, and `https://*/*` already gives that for every https tab, the only
tabs Prism works on. Removing `tabs` doesn't change the install warning, since "Read and change all your
data on all websites" already covers it, but it's one less permission for review to question. Worth trying:
drop it from `build.mjs`, then run `npm test` and the `OPEN=1` e2e tests. In particular, check that the panel
still follows navigation within the same tab (`tabs.onUpdated` with `c.url`).

## identity

> Lets the reader connect their own OpenRouter account. "Connect OpenRouter" opens OpenRouter's approval page
> with chrome.identity.launchWebAuthFlow (OAuth with PKCE). OpenRouter returns a key that belongs to the
> reader, with a spending limit they set. We don't use Google sign-in and don't read the Chrome profile.

Only `chrome.identity.launchWebAuthFlow` and `getRedirectURL` are used (`src/connect.js`). There's no
install warning for it. Builds with a key inside leave it out.

## Host permission: https://*/*

> Prism writes replies that cite their sources, and it only links pages it has actually opened. To open them
> it fetches the cited pages from the reader's browser, without cookies (credentials: 'omit', no referrer),
> and reads only their text. Those pages are whatever sites the research finds (newspapers, government
> statistics, studies, court records), so there is no fixed list. The same permission lets it read an
> article the post links to, call OpenRouter (openrouter.ai) for the AI models, and read public Bluesky
> posts from public.api.bsky.app. Prism opens only public https pages: no http, IP addresses, local or
> intranet hosts, or reddit.com. Page text is only read, never run, and never stored after the tab closes.

Where it's used:

| Request | From | Code |
|---|---|---|
| Cited pages and articles the post links to (any public https site) | offscreen document | `src/engine/web.js` `openPage`: `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, rejects non-public hosts through `publicUrl` |
| OpenRouter API: models, web search, key check, OAuth key exchange | offscreen, panel | `src/engine/api.js`, `src/connect.js` |
| Bluesky public API | offscreen | `src/engine/bluesky.js` |
| Google Forms (only in builds made with `--feedback-file`, so never in the store copy) | panel | `src/feedback.js` |

### Could it be narrowed?

Not to a fixed list. Sources aren't known ahead of time, and checking that every link was opened is the
core of the product. Here are the options:

1. **Make it optional (`optional_host_permissions`) and ask at "Connect OpenRouter".** The install warning
   would list only the sites in `src/sites.js`, and Chrome would ask for "all sites" during setup, inside the
   click (`chrome.permissions.request` needs a user gesture). The reader still grants the same thing, and
   review probably still treats it as broad, but it's clearer to readers. It needs code to handle a refusal,
   such as running without opening pages or explaining why it's needed.
2. **Have OpenRouter open the pages.** OpenRouter's web tools can return page text, so the extension would
   only need `https://openrouter.ai/*`, `https://public.api.bsky.app/*` and the content-script sites. That
   loses "from the reader's browser": pages come from a server, so paywalls, geo-blocks and bot blocks
   behave differently. It costs more per reply, and the quote check would rely on text that OpenRouter
   returns. That's a product change, not a packaging change.
3. **Keep `https://*/*` (what's submitted now)** and explain it as above. This is what the README promises
   ("Prism needs permission for all https sites because it opens the pages it cites from their browser
   (without cookies)").

Recommendation: submit with option 3. If review pushes back, or after launch, consider option 1.

## Content scripts (matches from src/sites.js)

> Prism's content script runs only on X/Twitter, Threads, Bluesky, Reddit, Substack and a fixed list of
> major news sites (src/sites.js). It does nothing until the reader has stayed on a single post or article
> for 4 seconds. It then reads that one post (found by its own id), its text, images and any quoted post,
> and shows a small pill if Prism has context to add. Feeds, inboxes, profiles and all other sites are never
> read.

Matches (both `https://domain/*` and `https://*.domain/*`):

- Social: x.com, twitter.com, threads.com, threads.net, bsky.app, reddit.com, substack.com
- News: nytimes.com, washingtonpost.com, wsj.com, foxnews.com, cnn.com, nbcnews.com, abcnews.go.com,
  cbsnews.com, npr.org, bbc.com, bbc.co.uk, theguardian.com, nypost.com, dailywire.com, huffpost.com,
  politico.com, thehill.com, axios.com, theatlantic.com, vox.com, slate.com, reason.com,
  nationalreview.com, thefederalist.com, dailysignal.com, commondreams.org, jacobin.com, motherjones.com,
  propublica.org, thefp.com, fortune.com, variety.com

`*.substack.com` covers every Substack newsletter, and custom-domain Substacks aren't matched. Scripts:
`src/logo.js`, `src/page/extract.js`, `src/page/content.js`, `run_at: document_idle`.
