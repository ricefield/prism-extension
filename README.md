# Prism

Prism is a Manifest V3 Chrome extension that analyzes supported articles and social posts, checks claims with OpenAI web search, and presents a citation-backed nuanced take in Chrome's native side panel.

## Development

```bash
npm install
npm run build
```

Load `dist/` as an unpacked extension in Chrome. Open the extension options page, add your OpenAI API key, then open a supported article, Reddit post, X post, Threads post, or Truth Social post. Prism analyzes pages automatically and shows the result in the side panel.

## Privacy note

The MVP uses a user-provided OpenAI API key stored in `chrome.storage.local` and sends extracted page text directly from the extension to OpenAI. This is convenient for a prototype, but a production version should prefer a backend proxy for stronger key protection, abuse controls, and centralized policy enforcement.
