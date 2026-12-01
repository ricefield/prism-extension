import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { MATCHES, NEWS } from '../src/sites.js';
(0, eval)(fs.readFileSync('src/page/extract.js', 'utf8'));
const id = (u) => globalThis.PrismPage.identify(u);
test('single posts and articles are recognized', () => {
  for (const [u, k] of [['https://x.com/Bob/status/12/photo/1', 'x:12'], ['https://twitter.com/i/status/12?s=20', 'x:12'], ['https://www.threads.com/@a/post/Dz_-1', 'threads:Dz_-1'], ['https://bsky.app/profile/a.bsky.social/post/3abc', 'bsky:a.bsky.social/3abc'], ['https://old.reddit.com/r/x/comments/1abc/title/', 'reddit:1abc'], ['https://www.nytimes.com/2026/12/01/us/a.html', 'news:nytimes.com/2026/12/01/us/a.html']]) assert.equal(id(u)?.key, k, u);
  for (const u of ['https://a.substack.com/p/why-x', 'https://www.foxnews.com/opinion/some-long-article-slug', 'https://www.propublica.org/article/ambetter-prior-authorization', 'https://abcnews.go.com/Politics/x/story?id=1234567']) assert.ok(id(u), u);
});
test('feeds, inboxes, accounts and other sites are not', () => {
  for (const u of ['https://x.com/home', 'https://x.com/messages/1-2', 'https://x.com/bob', 'https://www.threads.com/@a', 'https://bsky.app/messages/abc', 'https://www.reddit.com/r/x/', 'https://www.reddit.com/message/inbox', 'https://substack.com/inbox', 'https://a.substack.com/', 'https://a.substack.com/publish/posts', 'https://www.nytimes.com/', 'https://www.nytimes.com/section/politics', 'https://myaccount.nytimes.com/seg/a-b-c-d', 'https://mail.google.com/mail/u/0/', 'https://www.chase.com/a-b-c-d', 'https://notnytimes.com/2026/01/01/a-b-c', 'https://nytimes.com.evil.com/2026/01/01/x']) assert.equal(id(u), null, u);
});
test('every listed news site is one the reader knows', () => { for (const d of NEWS) assert.ok(id(`https://www.${d}/2026/01/02/politics/a-b-c-d-e`), d); assert.ok(!MATCHES.some((m) => /^https:\/\/\*\/|mail|bank/.test(m))); });
