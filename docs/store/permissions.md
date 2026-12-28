# Permission justifications

These are for the manifest that `scripts/build.mjs` makes (`npm run package`):

```
permissions:      storage
host_permissions: none
content_scripts:  the sites in src/sites.js (MATCHES)
```

Text to paste into the dashboard's Privacy practices tab is quoted. Notes for us follow it.

Not needed, so don't add them back:

- `tabs`: opening a tab, asking for the active tab's id and messaging our own content script all work without it.
- A host permission for Bluesky: its public API allows requests from any origin.
- `sidePanel`, `offscreen`, `identity` and `https://*/*`: these were for the OpenRouter version (up to 0.2).

---

## storage

> Saves one setting on this device: whether to show Prism's button on posts.

Key stored: `button`. An update from 0.2 or earlier also deletes the old `key`, `limit`, `spend` and `prefs`.

## Content scripts (matches from src/sites.js)

> Prism's content script runs only on X/Twitter, Threads, Bluesky, Reddit, Substack and a fixed list of major news
> sites. When the reader opens a single post or article, it finds that post and adds a "Get context" button to
> it. When the reader clicks the button, it reads that post's text, author, address, quoted post, and link and image addresses,
> and opens ChatGPT in a new tab with them. Nothing is sent before the click. Feeds, inboxes and profiles get no
> button.

The post is also read on the device before the click, to check that there's something to send.

Matches (both `https://domain/*` and `https://*.domain/*`):

- Social: x.com, twitter.com, threads.com, threads.net, bsky.app, reddit.com, substack.com
- News: nytimes.com, washingtonpost.com, wsj.com, foxnews.com, cnn.com, nbcnews.com, abcnews.go.com,
  cbsnews.com, npr.org, bbc.com, bbc.co.uk, theguardian.com, nypost.com, dailywire.com, huffpost.com,
  politico.com, thehill.com, axios.com, theatlantic.com, vox.com, slate.com, reason.com,
  nationalreview.com, thefederalist.com, dailysignal.com, commondreams.org, jacobin.com, motherjones.com,
  propublica.org, thefp.com, fortune.com, variety.com

`*.substack.com` covers every Substack newsletter, and custom-domain Substacks aren't matched. Scripts:
`src/logo.js`, `src/page/extract.js`, `src/page/content.js`, `run_at: document_idle`.
