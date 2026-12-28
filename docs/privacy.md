---
title: Prism privacy policy
---

# Prism privacy policy

*Last updated: December 28, 2026*

Prism is a Chrome extension that puts a "Get context" button on the post or article you've opened. Clicking it opens
ChatGPT with that post, to ask for the context it leaves out. This policy covers the copy of Prism in the Chrome Web
Store.

**In short:** Prism has no server, no analytics and no accounts, and its developer receives nothing from you.
Nothing is sent anywhere until you click. When you do, the post goes to ChatGPT.

## What Prism reads

Prism runs only on X/Twitter, Threads, Bluesky, Reddit, Substack and a fixed list of news sites
([src/sites.js](https://github.com/ricefield/prism-extension/blob/main/src/sites.js)). On those sites it checks whether
the page is a single post or article. If it is, Prism reads that post on your device, to place the button. It
doesn't read feeds, inboxes or profiles, and never runs on any other site.

## Where it goes, and when

Only when you click "Get context":

- **ChatGPT.** Prism opens chatgpt.com in a new tab. The address of that tab contains the post's address, author and
  text (or the start of it, if it's long), any post it quotes, and the addresses of its links and images. ChatGPT may
  send the prompt right away or wait for you to press Enter. Either way, the post reaches OpenAI when the tab opens.
  If you're signed in to ChatGPT, it can be tied to your account. [OpenAI's privacy policy](https://openai.com/policies/privacy-policy/)
  covers what happens there.
- **Your browser history.** Because the post's text is in that tab's address, Chrome saves it in your history, and syncs it
  if you sync history. You can delete it there.
- **Bluesky**, for Bluesky posts only. Prism reads the post from Bluesky's public API (public.api.bsky.app), without
  your cookies, when you click "Get context" or "Copy prompt".

"Copy prompt" puts the same text on your clipboard and sends it nowhere else.

## What Prism keeps

One setting, in Chrome's extension storage on this device: whether to show the button on posts. Prism doesn't keep
posts. Uninstalling Prism deletes the setting.

Versions before 0.3 also kept an OpenRouter key, a spending limit, the day's cost and text settings. Updating
deletes them from your browser. To revoke the key for good, delete it in OpenRouter's key settings.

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
