---
title: Prism privacy policy
---

# Prism privacy policy

*Last updated: December 15, 2026*

Prism is a Chrome extension that, when you stay on a one-sided post or article, shows the context it leaves
out: a short note and a reply with sources. This policy covers the copy of Prism in the Chrome Web Store.

**In short:** Prism has no server and no analytics, and its developer receives nothing from you. What you
stay on, on the sites Prism covers, goes to OpenRouter and the AI companies behind it, billed to your own
OpenRouter account. Your OpenRouter key stays in your browser and goes only to OpenRouter.

## What Prism reads

Prism reads pages only on X/Twitter, Threads, Bluesky, Reddit, Substack and a fixed list of news sites
([src/sites.js](https://github.com/ricefield/prism-extension/blob/main/src/sites.js)). On those sites it
reads only a single post or article, and only after you've stayed on it for about 4 seconds. It reads the
post's text, author, address and images, any post it quotes, and an article it links to. Prism never reads
feeds, inboxes, profiles, or any other site.

Until you connect an OpenRouter account, Prism sends nothing.

## Where it goes

- **OpenRouter and its model providers.** To decide whether a post needs context, and to write the note and
  reply, Prism sends the post's text, address and images (or their addresses), plus any article it links
  to, to [OpenRouter](https://openrouter.ai). OpenRouter passes them to the AI companies whose models Prism
  uses. When Prism writes a reply, its web searches and the text of the pages it reads go there too.
  OpenRouter's handling is governed by [its privacy policy](https://openrouter.ai/privacy) and your
  OpenRouter account settings, including which providers you allow and whether they may keep data.
- **The pages Prism cites.** Prism opens the pages it cites, and any article a post links to, from your
  browser, without your cookies and without a referrer. Those sites see an ordinary request from your IP
  address, as if you'd opened the link yourself while logged out. For Bluesky posts, Prism reads the post
  from Bluesky's public API (public.api.bsky.app).
- **Nowhere else.** The store copy of Prism has no feedback form, analytics, crash reporting or developer
  server. (Copies that people build themselves with a feedback form send your rating, comment, the post's
  link and the answer to that builder's Google Form, but only when you press Send. The store copy has no
  such form.)

## Your OpenRouter key

When you click "Connect OpenRouter", OpenRouter's own page asks you to approve a key for Prism and lets you
set a spending limit. You can also paste a key. Prism keeps the key in Chrome's extension storage on this
device and sends it only to OpenRouter, to pay for requests and, when you paste one, to check that it works.
"Disconnect" in Prism's gear menu deletes it from your browser. To revoke the key for good, delete it in
OpenRouter's key settings.

## What Prism keeps

In Chrome's extension storage on this device, and nowhere else:

- your OpenRouter key, if you connected one
- your settings (daily spending limit, theme, text size, font, spacing)
- today's running cost, so the daily limit can be enforced

Posts and answers are kept in memory only until you close the tab. Uninstalling Prism deletes all of it.

## What Prism doesn't do

Prism doesn't sell or share your data, use it for advertising, use it to determine creditworthiness, or
use it for anything but showing you context on the post you're reading. Prism's use of information follows
the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq),
including the Limited Use requirements.

## Children

Prism isn't directed to children under 13 and doesn't knowingly handle their data.

## Changes

If this policy changes, the new version will be posted here with a new date. Changes are tracked in the
[project's history](https://github.com/ricefield/prism-extension/commits/main/docs/privacy.md).

## Contact

Questions or concerns: open an issue at
[github.com/ricefield/prism-extension/issues](https://github.com/ricefield/prism-extension/issues).

---

<!--
Publishing it (for the maintainer; not shown on the published page):

The Chrome Web Store needs a public URL for this policy. The repo is public, so either of these works once
docs/privacy.md is committed and pushed to main:

1. GitHub Pages (a cleaner page): on GitHub, go to Settings → Pages → Build and deployment → Source:
   "Deploy from a branch", Branch: main, folder /docs, then Save. After a minute or two the policy is at
   https://ricefield.github.io/prism-extension/privacy (also /privacy.html). Every committed file under docs/
   gets published too, so keep anything private out of docs/ or untracked.
2. No setup: https://github.com/ricefield/prism-extension/blob/main/docs/privacy.md

Put the URL in the dashboard's Privacy practices tab and in the listing's full description.
-->
