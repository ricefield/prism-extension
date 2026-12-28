// Reads one post or article out of the page. Plain script: loaded before content.js.
// Every reader finds the post by its own id and returns null rather than guess at another one.
(() => {
  const clean = (s) => (s || '').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*\n\s*/g, '\n\n').trim();
  const meta = (n) => (document.querySelector(`meta[property="${n}"]`) || document.querySelector(`meta[name="${n}"]`))?.content || '';
  const NEWS = /(^|\.)(nytimes|washingtonpost|wsj|foxnews|cnn|nbcnews|cbsnews|bbc|theguardian|nypost|dailywire|huffpost|politico|thehill|axios|theatlantic|vox|slate|reason|nationalreview|thefederalist|dailysignal|jacobin|motherjones|thefp|fortune|variety)\.(com|co\.uk)$|(^|\.)(npr|commondreams|propublica)\.org$|(^|\.)abcnews\.go\.com$/;

  // What this address is, or null if it isn't a single post or article.
  function identify(href) {
    const u = new URL(href), h = u.hostname.replace(/^(www|mobile|m)\./, ''), p = u.pathname;
    let m;
    if (/^(x|twitter)\.com$/.test(h) && (m = p.match(/^\/[^/]+\/status\/(\d+)/))) return { site: 'X', id: m[1], key: 'x:' + m[1], url: `https://x.com/i/status/${m[1]}` };
    if (/^threads\.(com|net)$/.test(h) && (m = p.match(/^\/@([^/]+)\/post\/([\w-]+)/))) return { site: 'Threads', id: m[2], author: '@' + m[1], key: 'threads:' + m[2], url: `https://www.threads.com/@${m[1]}/post/${m[2]}` };
    if (h === 'bsky.app' && (m = p.match(/^\/profile\/([^/]+)\/post\/([a-z0-9]+)/))) return { site: 'Bluesky', id: m[2], author: m[1], key: `bsky:${m[1]}/${m[2]}`, url: `https://bsky.app/profile/${m[1]}/post/${m[2]}` };
    if (/(^|\.)reddit\.com$/.test(h) && (m = p.match(/\/comments\/([a-z0-9]+)/i))) return { site: 'Reddit', id: m[1], key: 'reddit:' + m[1], url: `https://www.reddit.com/comments/${m[1]}` };
    if (/(^|\.)substack\.com$/.test(h)) {
      if ((m = p.match(/^\/(?:@[^/]+\/)?(?:p|p-)\/?([\w-]+)/)) && /\/p[/-]/.test(p)) return { site: 'Substack', id: m[1], article: true, key: `sub:${h}${p.replace(/\/(comments?|share)\/?$/, '')}`, url: u.origin + p };
      return null;
    }
    if (NEWS.test(h) && !/^(mail|accounts?|login|myaccount|my|subscribe|help|games|cooking|wirecutter)\./.test(u.hostname.replace(/^www\./, ''))) {
      const slug = p.replace(/\/$/, '').split('/').pop() || '';
      if (/\/(account|settings|login|subscribe|profile|search|section|tag|topic|author|newsletters?|video|live|games|crosswords)s?(\/|$)/i.test(p)) return null;
      if (/\/\d{4}\//.test(p) || (slug.match(/[-_]/g) || []).length >= 3 || /\/(article|story|articles)\//.test(p) || /[?&]id=\d{5,}/.test(u.search)) return { site: h, article: true, key: `news:${h}${p.replace(/\/$/, '')}${/[?&]id=(\d+)/.exec(u.search)?.[0] || ''}`, url: u.origin + p + (/[?&](id=\d+)/.exec(u.search) ? '?' + /[?&](id=\d+)/.exec(u.search)[1] : '') };
    }
    return null;
  }

  const external = (root, own) => [...new Set([...root.querySelectorAll('a[href]')].map((a) => (/^https?:\/\/\S+\.\S+…?$/.test(a.textContent.trim()) && !a.textContent.includes('…') ? a.textContent.trim() : a.href)).filter((h) => { try { const u = new URL(h); return u.protocol === 'https:' && !own.test(u.hostname); } catch { return false; } }))].slice(0, 2);
  const pics = (root, want) => [...new Set([...root.querySelectorAll('img[src]')].filter((i) => want(i)).map((i) => i.src))].filter((s) => s.startsWith('https://')).slice(0, 4);

  const linksTo = (root, path) => [...root.querySelectorAll('a[href] time')].some((t) => new RegExp(`${path}(?:$|[/?#])`).test(t.closest('a').getAttribute('href')));
  const xPost = (w) => [...document.querySelectorAll('article')].find((a) => linksTo(a, `/status/${w.id}`) && !a.parentElement.closest('article'));
  const xQuote = (main) => [...main.querySelectorAll('div[role="link"]')].find((d) => d.querySelector('[data-testid="User-Name"]'));
  const threadsPost = (w) => [...document.querySelectorAll('div[data-pressable-container="true"]')].find((c) => linksTo(c, `/post/${w.id}`));
  const threadsText = (root, skip) => [...root.querySelectorAll('span[dir="auto"]')].filter((s) => !skip(s) && !s.closest('a[role="link"], [role="button"], time') && !s.parentElement.closest('span[dir="auto"]')).filter((s) => { const t = clean(s.innerText); return t && !/^(\d+[hdwmy]|translate|\d+\/\d+\/\d+|·|[\d.,]+[KM]?)$/i.test(t); });
  // The post a Bluesky page is about links to its own likes; replies link to themselves instead.
  const blueskyPost = (w) => {
    const items = [...document.querySelectorAll('[data-testid^="postThreadItem-by-"]')], has = (el, re) => [...el.querySelectorAll('a[href]')].some((a) => re.test(a.getAttribute('href')));
    return items.find((i) => has(i, new RegExp(`/post/${w.id}/`))) || items.find((i) => i.dataset.testid === 'postThreadItem-by-' + w.author && !has(i, new RegExp(`/profile/${w.author.replace(/[.]/g, '\\.')}/post/\\w+$`)));
  };
  const redditPost = (w) => [...document.querySelectorAll('shreddit-post')].find((p) => (p.id || p.getAttribute('post-id') || '').replace(/^t3_/, '') === w.id);
  const oldReddit = (w) => document.querySelector(`#siteTable .thing.link[data-fullname="t3_${w.id}"]`);

  const readers = {
    X(w) {
      const main = xPost(w);
      if (!main) return null;
      const texts = [...main.querySelectorAll('[data-testid="tweetText"]')];
      const quoteBox = xQuote(main);
      const own = texts.find((t) => !quoteBox?.contains(t)), q = quoteBox?.querySelector('[data-testid="tweetText"]');
      const photo = (i) => /\/\/pbs\.twimg\.com\/media\//.test(i.src);
      const images = pics(main, photo).map((s) => s.replace(/name=\w+/, 'name=medium'));
      const name = [...main.querySelectorAll('[data-testid="User-Name"]')].find((n) => !quoteBox?.contains(n));
      return { text: clean(own?.innerText), author: name?.innerText.match(/@\w+/)?.[0] || '', time: main.querySelector('time')?.dateTime || '', quoted: q ? [{ author: quoteBox.querySelector('[data-testid="User-Name"]').innerText.match(/@\w+/)?.[0] || '', text: clean(q.innerText) }] : [], images, links: external(main, /(^|\.)(x|twitter|twimg)\.com$/) };
    },
    Threads(w) {
      const main = threadsPost(w);
      if (!main) return null;
      const quote = main.querySelector('div[data-pressable-container="true"]');
      const inQuote = (n) => quote?.contains(n);
      const lines = (root, skip) => threadsText(root, skip).map((s) => clean(s.innerText));
      return { text: lines(main, inQuote).join('\n\n'), time: main.querySelector('time')?.dateTime || '', quoted: quote ? [{ text: lines(quote, () => false).join('\n\n') }] : [], images: pics(main, (i) => !inQuote(i) && i.naturalWidth > 200), links: external(main, /(^|\.)(threads|instagram|fbcdn|cdninstagram)\.(com|net)$/) };
    },
    Bluesky: () => ({ remote: true }), // the worker reads it from Bluesky's public API
    Reddit(w) {
      const sp = redditPost(w);
      if (sp) return { title: clean(sp.getAttribute('post-title')), text: clean(sp.querySelector('[slot="text-body"]')?.innerText) || clean(sp.getAttribute('post-title')), author: sp.getAttribute('author') ? 'u/' + sp.getAttribute('author') : '', time: sp.getAttribute('created-timestamp') || '', images: pics(sp, (i) => /(i|preview)\.redd\.it/.test(i.src)), links: /^https:/.test(sp.getAttribute('content-href') || '') && !/redd(\.it|it\.com)/.test(sp.getAttribute('content-href')) ? [sp.getAttribute('content-href')] : external(sp.querySelector('[slot="text-body"]') || document.createElement('i'), /redd(\.it|it\.com)$/) };
      const t = oldReddit(w);
      if (!t) return null;
      const title = clean(t.querySelector('a.title')?.innerText);
      return { title, text: clean(t.querySelector('.usertext-body')?.innerText) || title, author: 'u/' + (t.dataset.author || ''), time: t.querySelector('time')?.dateTime || '', images: [], links: /^https:/.test(t.dataset.url || '') && !/redd(\.it|it\.com)/.test(t.dataset.url) ? [t.dataset.url] : [] };
    },
    article() {
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => /"@type"\s*:\s*(\[[^\]]*)?"[A-Za-z]*(Article|Posting)"/.test(s.textContent));
      if (meta('og:type') !== 'article' && !ld) return null;
      const drop = 'aside, nav, footer, header, form, figcaption, [class*="comment" i], [class*="related" i], [class*="newsletter" i], [class*="promo" i], [aria-hidden="true"]';
      // only junk inside the container counts: Substack's own <article> is class "newsletter-post"
      const within = (r, n) => { const d = n.closest(drop); return d && d !== r && r.contains(d); };
      const paras = (r) => [...r.querySelectorAll('p, blockquote, h2, h3, li')].filter((p) => !within(r, p) && !p.parentElement.closest('blockquote, li') && (p.tagName !== 'LI' || clean(p.innerText).length > 40)).map((p) => clean(p.innerText)).filter((t) => t.length > 25 || /[.!?:”"—]$/.test(t)).filter((t) => !/^<iframe|^(already have an account|create a free account|sign up|subscribe)\b/i.test(t));
      const roots = [...document.querySelectorAll('[itemprop="articleBody"], .available-content, article, main')];
      // the smallest container holding most of the article's text
      const scored = roots.map((r) => ({ r, n: paras(r).join('').length })).sort((a, b) => b.n - a.n);
      const best = scored.filter((s) => s.n >= scored[0].n * 0.85).pop();
      if (!best || best.n < 500) return null;
      const text = paras(best.r).join('\n\n');
      return { title: clean(meta('og:title') || document.querySelector('h1')?.innerText), text: text.slice(0, 40000) + (text.length > 40000 ? '\n\n[The article continues.]' : ''), author: clean(meta('author') || document.querySelector('[rel="author"], [class*="byline" i]')?.innerText).split('\n')[0].slice(0, 120), time: meta('article:published_time') || document.querySelector('time')?.dateTime || '', images: pics(best.r, (i) => i.naturalWidth >= 400 && !within(best.r, i)), links: [] };
    },
  };
  function capture(w) {
    const p = (w.article ? readers.article : readers[w.site])(w);
    if (!p) return null;
    const full = { quoted: [], images: [], links: [], author: w.author || '', ...p, site: w.site, url: w.url, key: w.key };
    if (!full.author) full.author = w.author || '';
    return p.remote || full.text || full.quoted.some((q) => q.text) ? full : null; // ChatGPT's link carries text, so a picture alone isn't enough
  }

  // The row in the top right of an X post that holds Grok and the "…" menu. The button goes just before Grok.
  const xCorner = (main) => {
    const caret = main.querySelector('[data-testid="caret"]');
    let row = null;
    for (let p = caret?.parentElement; p && p !== main && !p.querySelector('[data-testid="User-Name"]'); p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'flex' && s.flexDirection === 'row' && (p.children.length > 1 || parseFloat(s.columnGap) > 0)) row = p;
    }
    const el = row && ([...row.children].find((c) => c.matches('[aria-label*="Grok"]') || c.querySelector('[aria-label*="Grok"]')) || row.firstElementChild);
    return el && { el, how: 'before', bar: 'head' };
  };
  // The item in Reddit's button bar that holds Share. The button goes after the whole item, as an item of its own:
  // put beside Share inside it, the two share a line of text and push each other out of level.
  const redditShare = (sp) => [...(sp.shadowRoot?.querySelectorAll('slot[name*="share"]') || [])]
    .sort((a, b) => b.assignedElements().length - a.assignedElements().length)
    .map((slot) => {
      let el = slot;
      const row = (p) => { const s = getComputedStyle(p); return /flex$/.test(s.display) && s.flexDirection === 'row' && p.children.length > 1; };
      while (el.parentElement && !row(el.parentElement)) el = el.parentElement;
      return el.parentElement && { el, how: 'after', bar: 'row' };
    }).filter(Boolean);

  // Where the button goes: by Grok on X, by Share on Reddit, under other posts' text, or under an article's headline. Null means use the corner.
  const at = (el, how) => (el ? { el, how } : null);
  const anchors = {
    X(w) { const main = xPost(w), quote = main && xQuote(main); return main && [xCorner(main), at([...main.querySelectorAll('[data-testid="tweetText"]')].find((t) => !quote?.contains(t)), 'after')]; },
    Threads(w) { const main = threadsPost(w), quote = main?.querySelector('div[data-pressable-container="true"]'); return at(main && threadsText(main, (n) => quote?.contains(n)).pop()?.parentElement, 'after'); },
    Bluesky(w) { const main = blueskyPost(w); return at(main && [...main.querySelectorAll('[data-word-wrap]')].find((t) => { const q = t.closest('[role="link"]'); return !q || !main.contains(q) || q === main; }), 'after'); },
    Reddit(w) { const sp = redditPost(w); if (sp) return [...redditShare(sp), at(sp.querySelector('[slot="text-body"]'), 'append') || at(sp, 'after')]; const t = oldReddit(w); return at(t?.querySelector('.usertext-body') || t?.querySelector('.entry .tagline'), 'after'); },
    article() {
      const plain = (s) => clean(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), title = plain(meta('og:title'));
      const heads = [...document.querySelectorAll('h1')].filter((h) => h.getBoundingClientRect().width > 200 && clean(h.innerText));
      // some sites put their own name in an h1, so the title has to match; a page with one h1 may word its shared title differently
      return at(heads.find((h) => { const t = plain(h.innerText); return title && t && (title.startsWith(t) || t.startsWith(title)); }) || (heads.length === 1 ? heads[0] : null), 'after');
    },
  };
  // Every spot worth trying, best first.
  const spots = (w) => [(w.article ? anchors.article : anchors[w.site])(w)].flat().filter(Boolean);
  globalThis.PrismPage = { identify, capture, spots };
})();
