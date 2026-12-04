# Prism extension

When you stay on a post or article that makes a contested issue sound simple, Prism researches it and
shows the context it leaves out: a short note, then a longer reply with sources. The writing comes from
[prism-skill](https://github.com/ricefield/prism-skill); `skill/` is a pinned copy.

## Build and install

    npm test
    npm run build -- --name mine --key-file keys/mine.txt --feedback-file keys/feedback.txt

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `dist/mine`.
There is nothing to configure. `keys/` and `dist/` are git-ignored. **The key is inside the build and anyone
who has the folder can read it**, so give each person their own OpenRouter key with a spending limit, and
revoke it if a copy gets loose.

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

Runs start by themselves up to $1 a day per copy, then wait for a click. Posts and answers stay in memory until the tab closes. Only the day's running cost and the panel's text settings are stored.

## Tell people before they install it

What they stay on at those sites, text and images, goes to OpenRouter and its model providers. Feedback they
choose to send goes to your Google Form, with the post's link and the answer. Prism needs
permission for all https sites because it opens the pages it cites from their browser (without cookies).

## Tests

`npm test` covers the engine. `CHROME=/path/to/chromium node test/e2e.mjs` loads `dist/e2e` in a real browser
against fake sites (build it with any made-up key and `--feedback-file test/feedback-form.txt`). Regular Chrome won't load extensions from the command line, so use Chromium.

The original version is at the tag `v0-legacy`.
