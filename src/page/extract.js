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

  const readers = {
    X(w) {
      const main = [...document.querySelectorAll('article')].find((a) => [...a.querySelectorAll('a[href] time')].some((t) => new RegExp(`/status/${w.id}(?:$|[/?#])`).test(t.closest('a').getAttribute('href'))) && !a.parentElement.closest('article'));
      if (!main) return null;
      const texts = [...main.querySelectorAll('[data-testid="tweetText"]')];
      const quoteBox = [...main.querySelectorAll('div[role="link"]')].find((d) => d.querySelector('[data-testid="User-Name"]'));
      const own = texts.find((t) => !quoteBox?.contains(t)), q = quoteBox?.querySelector('[data-testid="tweetText"]');
      const photo = (i) => /\/\/pbs\.twimg\.com\/media\//.test(i.src);
      const images = pics(main, photo).map((s) => s.replace(/name=\w+/, 'name=medium'));
      const name = [...main.querySelectorAll('[data-testid="User-Name"]')].find((n) => !quoteBox?.contains(n));
      return { text: clean(own?.innerText), author: name?.innerText.match(/@\w+/)?.[0] || '', time: main.querySelector('time')?.dateTime || '', quoted: q ? [{ author: quoteBox.querySelector('[data-testid="User-Name"]').innerText.match(/@\w+/)?.[0] || '', text: clean(q.innerText) }] : [], images, links: external(main, /(^|\.)(x|twitter|twimg)\.com$/) };
    },
    Threads(w) {
      const main = [...document.querySelectorAll('div[data-pressable-container="true"]')].find((c) => [...c.querySelectorAll('a[href] time')].some((t) => new RegExp(`/post/${w.id}(?:$|[/?#])`).test(t.closest('a').getAttribute('href'))));
      if (!main) return null;
      const quote = main.querySelector('div[data-pressable-container="true"]');
      const inQuote = (n) => quote?.contains(n);
      const lines = (root, skip) => [...root.querySelectorAll('span[dir="auto"]')].filter((s) => !skip(s) && !s.closest('a[role="link"], [role="button"], time') && !s.parentElement.closest('span[dir="auto"]')).map((s) => clean(s.innerText)).filter((t) => t && !/^(\d+[hdwmy]|translate|\d+\/\d+\/\d+|·|[\d.,]+[KM]?)$/i.test(t));
      return { text: lines(main, inQuote).join('\n\n'), time: main.querySelector('time')?.dateTime || '', quoted: quote ? [{ text: lines(quote, () => false).join('\n\n') }] : [], images: pics(main, (i) => !inQuote(i) && i.naturalWidth > 200), links: external(main, /(^|\.)(threads|instagram|fbcdn|cdninstagram)\.(com|net)$/) };
    },
    Bluesky: () => ({ remote: true }), // the engine reads it from Bluesky's public API
    Reddit(w) {
      const sp = [...document.querySelectorAll('shreddit-post')].find((p) => (p.id || p.getAttribute('post-id') || '').replace(/^t3_/, '') === w.id);
      if (sp) return { title: clean(sp.getAttribute('post-title')), text: clean(sp.querySelector('[slot="text-body"]')?.innerText) || clean(sp.getAttribute('post-title')), author: sp.getAttribute('author') ? 'u/' + sp.getAttribute('author') : '', time: sp.getAttribute('created-timestamp') || '', images: pics(sp, (i) => /(i|preview)\.redd\.it/.test(i.src)), links: /^https:/.test(sp.getAttribute('content-href') || '') && !/redd(\.it|it\.com)/.test(sp.getAttribute('content-href')) ? [sp.getAttribute('content-href')] : external(sp.querySelector('[slot="text-body"]') || document.createElement('i'), /redd(\.it|it\.com)$/) };
      const t = document.querySelector(`#siteTable .thing.link[data-fullname="t3_${w.id}"]`);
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
    return p.remote || full.text || full.images.length || full.quoted.length ? full : null;
  }
  globalThis.PrismPage = { identify, capture };
})();
