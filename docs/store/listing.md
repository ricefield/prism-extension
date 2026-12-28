# Chrome Web Store listing

What to paste into the developer dashboard (https://chrome.google.com/webstore/devconsole) for the
build that `npm run package` makes. The name, summary and icon come from the manifest in the zip;
everything else is typed into the dashboard.

## Name

**Prism** (from the manifest; at most 75 characters)

## Short description (the manifest's `description`, at most 132 characters)

The store shows the manifest's description as the summary under the name. `scripts/build.mjs` says:

> Get the context a one-sided post leaves out. One click opens ChatGPT with the post and a guide to answering it well.

That's 116 characters. Every upload needs a higher `version` than the last.

## Category

**Lifestyle › News & Weather.** Prism is about the news people read on social sites and news sites.
**Productivity › Tools** also fits. Choose from the dashboard's list, which may name these slightly differently.

## Language

English

## Full description

> Prism is for the moment you're reading a post or article that makes a contested issue sound simple.
>
> Open a single post on X, Threads, Bluesky, Reddit, Substack or a major news site, and Prism adds a "Get
> context" button. Click it, and ChatGPT opens with the post and a guide to answering it well. The guide asks for:
>
> • A short note on what the post leaves out.
> • A longer reply in plain words, with sources.
>
> The goal isn't to fact-check the post or argue with it. It's to show you the bigger picture: how the system works,
> what else may be going on, and how it looks to the other people involved.
>
> NOTHING TO SET UP
> There's no key and no Prism account, and Prism is free. Replies come from ChatGPT, under its own terms and limits.
> Depending on your account, you may need to press Enter to send the prompt. Prism doesn't check ChatGPT's
> answers, so open the sources before you rely on one.
>
> WHAT IT READS AND SENDS
> Prism runs only on the sites it covers, and sends nothing until you click. When you do, the post's text and address
> go to ChatGPT in the new tab's address, which also puts them in your browser history. There's no Prism server
> and no analytics. Full privacy policy: <PRIVACY POLICY URL>
>
> Open source (MIT): https://github.com/ricefield/prism-extension
>
> Prism isn't made by or affiliated with OpenAI. ChatGPT is a trademark of OpenAI.

## Single purpose (Privacy practices tab)

> Prism adds a button to social media posts and news articles that opens ChatGPT with the post, to ask for the context
> it leaves out.

## Permission justifications (Privacy practices tab)

Paste each from `docs/store/permissions.md`.

## Remote code (Privacy practices tab)

**No, I am not using remote code.** All JavaScript is in the package. The prompt contains the address of a writing guide
on GitHub. It's text for ChatGPT to read, and the extension never loads it.

## Data usage (Privacy practices tab)

Tick these. Google counts data as "collected" when it leaves the device, even if it goes to a service the
user picked rather than to the developer:

- **Website content**: the text of the post or article the reader clicks on.
- **Web history**: that post's address goes to ChatGPT with its text.

Leave the rest unticked: personally identifiable info, health, financial, authentication, personal communications,
location, user activity. Then certify all three statements: data isn't sold to third parties, isn't used or
transferred for purposes unrelated to the single purpose, and isn't used to determine creditworthiness or
for lending.

## Privacy policy URL

The published `docs/privacy.md`. See "Publishing it" at the end of that file.

## Graphics

- Icon: `icons/icon128.png`, which is in the package.
- Screenshots (1280×800): `docs/store/screenshots/1-button.png` and `2-menu.png`. Rebuild them with
  `CHROME=/path/to/chromium node scripts/screenshots.mjs`. The post and its author are made up.
- Small promo tile (440×280): optional. The store uses it in featured spots, and it isn't made yet.

## Test instructions for the reviewer (Distribution / Test instructions)

> No account or key is needed. Open any opinion article on a news site in the list (for example
> theguardian.com/commentisfree), or any single post on bsky.app. A "Get context" button appears under the headline or
> the post's text. Click it: ChatGPT opens in a new tab with a prompt containing the post. The toolbar icon has the same
> button, "Copy prompt", and a switch that hides the button on posts.
