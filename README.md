# Prism extension

Prism puts a **Get context** button on the post or article you've opened. Click it and ChatGPT opens with the post
and a link to the [Prism skill](https://github.com/ricefield/prism-skill), which asks for the context the post leaves
out: a short note, then a longer reply with sources. There's no key, account with us, or cost from Prism.

## Install

    npm run build

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `dist/prism`. Reload any
posts you already have open.

## How it works

1. `src/page` runs only on X, Threads, Bluesky, Reddit, Substack and the news sites in `src/sites.js`. When you open
   a single post or article, it finds that post by its own id and puts the button under its text (on X, next to Grok; on
   Reddit, next to Share), or under an
   article's headline. If it can't find a safe spot, the button goes in the bottom corner. Feeds and inboxes get no button.
2. When you click, `src/handoff.js` writes the prompt: the skill's address, then the post's address, author, text,
   any quoted post, and the addresses of its links and images. The whole link is kept under 4,000 characters, so a
   long article is sent as an excerpt with its address. ChatGPT may not be able to open that address.
3. `src/worker.js` opens `chatgpt.com/?q=…` in a new tab. For Bluesky it first reads the post from Bluesky's public API.

The toolbar icon opens a small menu with the same button, **Copy prompt** (for when the link doesn't work, or to use
another AI), and a switch that hides the button on posts.

Worth knowing:

- **`chatgpt.com/?q=` isn't a documented interface.** If ChatGPT drops it, use Copy prompt.
- **Prism doesn't see or check ChatGPT's reply.** Open the sources before relying on one.
- **Posts that are only a picture get no button,** because the link can only carry text.
- **The button shows on every post it covers.** Prism doesn't judge which ones need context.

`skill/skill.lock.json` pins the version of the skill that ChatGPT is sent to, so later edits to the skill don't change
a released copy of Prism. To move to a newer version, change `commit` and `sha256` there.

## Tests

`npm test` covers the prompt, the link and which pages count as a post. After `npm run build`,
`CHROME=/path/to/chromium npm run e2e` loads the extension in a real browser against fake sites. Regular Chrome won't load
extensions from the command line, so use Chromium or Chrome for Testing.

## Earlier versions

Up to 0.2, Prism researched and wrote replies itself, in a sidebar, through the reader's OpenRouter account. That version
is at the tag `v0.2-openrouter`, and the original is at `v0-legacy`. Updating to 0.3 deletes the saved OpenRouter key from the
browser. To revoke the key for good, delete it in OpenRouter's key settings.

MIT licensed. See `LICENSE`.
