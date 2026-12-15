# Prism extension

When you stay on a post or article that makes a contested issue sound simple, Prism researches it and
shows the context it leaves out: a short note, then a longer reply with sources. The writing comes from
[prism-skill](https://github.com/ricefield/prism-skill); `skill/` is a pinned copy.

## Install

    npm test
    npm run build

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `dist/prism`.
A setup page opens: click **Connect OpenRouter**, approve a key for Prism on OpenRouter's page (it suggests a
$10 limit for the key; set your own), and you're done. Or paste an OpenRouter key (`sk-or-…`) into the box
below the button; Prism checks it with OpenRouter before saving it. Prism doesn't take Claude or OpenAI keys
directly, but you can add one to OpenRouter (Settings → Integrations) and use it through OpenRouter. You need an [OpenRouter](https://openrouter.ai) account
with some credit. A reply costs about 10 cents.

The key stays in this browser's extension storage and goes only to OpenRouter. Disconnect from the gear menu,
and delete the key in OpenRouter's key settings to revoke it for good.

## Costs

Prism runs by itself up to a daily amount you choose in the gear menu (Off, $0.50, $1 or $3; $1 to start).
Past that, a pill says Prism may have context to add, and it waits for your click. The limit OpenRouter
holds for the key still applies on top of that.

## A copy with your key inside, for friends

    npm run build -- --name friend --key-file keys/friend.txt --feedback-file keys/feedback.txt

This builds `dist/friend` with that key inside and nothing to set up. The daily limit is fixed at $1.
**Anyone who has the folder can read the key**, so give each person their own OpenRouter key with a spending
limit, and revoke it if a copy gets loose. `keys/` and `dist/` are git-ignored.

`--feedback-file` is optional and turns on the panel's "Was this useful?" buttons, which send to a Google Form.
Make a form with six short- or long-answer questions (rating, comment, post link, note, reply, copy), open
**⋮ → Get pre-filled link**, type `RATING`, `COMMENT`, `POST`, `NOTE`, `REPLY` and `COPY` into the matching
questions, and save the link it gives you to that file. The build works out which question is which. `COPY` is
the build's `--name`, so you can tell whose copy sent it. Use long-answer questions for the note and reply.

## How it works

1. `src/page` runs only on X, Threads, Bluesky, Reddit, Substack and the news sites in `src/sites.js`. After
   4 seconds on a single post or article it reads that post, found by its own id. Feeds, inboxes and other sites are never read.
2. Jev decides whether it's worth a reply. Most pages stop here.
3. Sonnet 5.5 researches and writes, with Haiku 5.5 reading pages. Code then checks the answer: links only to
   pages it opened, at least two sources, exact quotes, a note that matches its reply. It gets one chance to fix
   problems. After that, failing sentences come out, or nothing is shown.
4. A pill appears on the page (placed per site in `src/page/content.js`, above X's and Threads' own buttons). Clicking it
   opens the sidebar, because Chrome requires a click the first time. While the sidebar shows that post, the pill hides.

Runs start by themselves up to the daily amount, then wait for a click. Posts and answers stay in memory until the tab closes. Only the day's running cost, the settings and the reader's OpenRouter key are stored.

## Tell people before they install it

What they stay on at those sites, text and images, goes to OpenRouter and its model providers, billed to
whichever key the copy uses. Feedback they
choose to send goes to your Google Form, with the post's link and the answer. Prism needs
permission for all https sites because it opens the pages it cites from their browser (without cookies).

## Tests

`npm test` covers the engine and the OpenRouter connection. `CHROME=/path/to/chromium node test/e2e.mjs` loads `dist/e2e` in a real browser
against fake sites (build it with any made-up key and `--feedback-file test/feedback-form.txt`). `OPEN=1` runs the
same tests on `dist/e2e-open`, built with no key, plus setup, connecting, the daily limit and disconnecting.
Connecting is faked there: the real OpenRouter approval page is not tested. Regular Chrome won't load extensions from the command line, so use Chromium.

The original version is at the tag `v0-legacy`.

MIT licensed. See `LICENSE`.
