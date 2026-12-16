# Chrome Web Store listing

What to paste into the developer dashboard (https://chrome.google.com/webstore/devconsole) for the
keyless build that `npm run package` makes. The name, summary and icon come from the manifest in the zip;
everything else is typed into the dashboard.

## Name

**Prism** (from the manifest; at most 75 characters)

## Short description (the manifest's `description`, at most 132 characters)

The store shows the manifest's description as the summary under the name. `scripts/build.mjs` currently says:

> The context a one-sided post leaves out.

That's 39 characters. It's accurate, but it doesn't say what Prism does, which matters in search results. A
longer version that still fits (107 characters):

> When you stay on a one-sided post, Prism shows the context it leaves out: a short note and a sourced reply.

To use it, change `description` in `scripts/build.mjs` before packaging. Version `0.2.0` is fine for the
first upload. Every later upload needs a higher version.

## Category

**Lifestyle › News & Weather.** Prism is about the news people read on social sites and news sites.
**Productivity › Tools** also fits. Choose from the dashboard's list, which may name these slightly differently.

## Language

English

## Full description

> Prism is for the moment you're reading a post or article that makes a contested issue sound simple.
>
> Stay on a single post for a few seconds on X, Threads, Bluesky, Reddit, Substack or a major news site,
> and Prism decides whether it leaves out something important. Most posts it leaves alone. When it has
> something to add, a small pill appears on the page. Click it and the side panel shows:
>
> • Additional context: a few sentences on what the post leaves out.
> • A full reply, in plain words, that links its sources. Prism only links pages it actually opened, needs at
>   least two of them, and checks that quotes match the page word for word. If an answer can't pass those
>   checks, Prism shows nothing rather than something unsupported.
>
> HOW IT'S PAID FOR
> Prism uses AI models through OpenRouter (openrouter.ai), billed to your own OpenRouter account. Click
> "Connect OpenRouter" and approve a key for Prism on OpenRouter's page, where you can set a spending limit
> for the key, or paste an OpenRouter key you already have. A reply costs about 10 cents. In the gear menu
> you choose how much Prism may spend by itself each day (Off, $0.50, $1 or $3). Past that it waits for
> your click.
>
> WHAT IT READS AND SENDS
> Prism reads pages only on the sites it covers, and only a single post or article you've stayed on.
> Feeds, inboxes and all other sites are never read. The post's text and images go to OpenRouter and the
> AI companies behind it. Prism opens the pages it cites from your browser, without your cookies. Your key
> stays in this browser and goes only to OpenRouter. There is no Prism server, no account with us, and no
> analytics. Full privacy policy: <PRIVACY POLICY URL>
>
> Open source (MIT): https://github.com/ricefield/prism-extension

## Single purpose (Privacy practices tab)

> Prism shows the context that a one-sided social media post or news article leaves out, as a short note
> and a sourced reply in Chrome's side panel.

## Permission justifications (Privacy practices tab)

Paste each from `docs/store/permissions.md`.

## Remote code (Privacy practices tab)

**No, I am not using remote code.** All JavaScript is in the package. The writing guide (`skill/SKILL.md`) is
bundled too, and is text sent to the model, never run. Model output is shown as text, never parsed as HTML.

## Data usage (Privacy practices tab)

Tick these. Google counts data as "collected" when it leaves the device, even if it goes to a service the
user picked rather than to the developer:

- **Website content**: the text and images of the post or article, and the pages Prism opens to cite.
- **Web history**: the address of the post being answered goes to OpenRouter with its text.
- **Authentication information**: the reader's OpenRouter key, sent to OpenRouter with each request.

Leave the rest unticked: personally identifiable info, health, financial, personal communications, location,
user activity. Then certify all three statements: data isn't sold to third parties, isn't used or
transferred for purposes unrelated to the single purpose, and isn't used to determine creditworthiness or
for lending.

## Privacy policy URL

The published `docs/privacy.md`. See "Publishing it" at the end of that file.

## Graphics

- Icon: `icons/icon128.png`, which is in the package.
- Screenshots (1280×800): `docs/store/screenshots/1-setup.png`, `2-answer.png`, `3-settings.png`. Rebuild them
  with `CHROME=/path/to/chromium node scripts/screenshots.mjs`. The post, its author and its sources are
  made up, and everything runs against fake sites on localhost.
- Small promo tile (440×280): optional. The store uses it in featured spots, and it isn't made yet.

## Test instructions for the reviewer (Distribution / Test instructions)

Prism ships without a key: each reader brings their own OpenRouter account. No reviewer key is provided, so
say so plainly and show where the setup is:

> Prism uses the reader's own OpenRouter account, so it needs an OpenRouter key to write replies; none is
> included. On install a setup tab opens with "Connect OpenRouter" (OAuth) or a box to paste an OpenRouter key.
> Without a key Prism sends nothing anywhere. With one: open any single post on x.com, bsky.app or reddit.com,
> or an opinion article on a news site in the list (for example theguardian.com/commentisfree), stay on it for
> about 5 seconds, and click the pill if one appears. Screenshots of a reply are in the listing.

A reviewer who can't see a reply may reject the item as untestable. If that happens, the fix is to add a
small-limit key here and resubmit.
