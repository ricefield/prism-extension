// Per-site extractors. Each returns { isPost, text, author, timestamp, title, quoted, links }
// or { isPost: false }. All are defensive: multiple selector strategies, og-tag fallbacks,
// and they fail to "couldn't read" rather than returning garbage.

(function () {
  'use strict';

  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  function metaContent(...names) {
    for (const name of names) {
      const el =
        document.querySelector(`meta[property="${name}"]`) ||
        document.querySelector(`meta[name="${name}"]`);
      if (el?.content) return el.content;
    }
    return '';
  }

  function linksWithin(root) {
    if (!root) return [];
    const out = [];
    for (const a of root.querySelectorAll('a[href]')) {
      const href = a.href;
      if (/^https?:\/\//.test(href) && !href.includes(location.hostname)) out.push(href);
    }
    return [...new Set(out)];
  }

  // ---------- Twitter / X ----------
  function extractTwitter() {
    if (!/\/status\/\d+/.test(location.pathname)) return { isPost: false };

    // The focal tweet on a status page is the first article in the primary column
    // that contains the expanded timestamp (an <a> wrapping a <time> linking to itself).
    const articles = [...document.querySelectorAll('article[data-testid="tweet"], article[role="article"]')];
    let main = articles.find((a) => a.querySelector('time')?.closest('a')?.href?.includes(location.pathname.split('?')[0]));
    if (!main) main = articles[0];
    if (!main) {
      // og fallback (X serves these inconsistently, but it's better than nothing)
      const ogText = metaContent('og:description');
      if (ogText) {
        return { isPost: true, text: clean(ogText), author: clean(metaContent('og:title')), timestamp: '', title: '', quoted: '', links: [] };
      }
      return { isPost: true, text: '', error: 'Could not locate the tweet in the page.' };
    }

    const textEl = main.querySelector('div[data-testid="tweetText"]');
    const text = clean(textEl?.innerText);

    const userEl = main.querySelector('div[data-testid="User-Name"]');
    const author = clean(userEl?.innerText?.split('\n').slice(0, 2).join(' '));

    const timeEl = main.querySelector('time');
    const timestamp = timeEl?.getAttribute('datetime') || '';

    // Quoted tweet: a second tweetText inside the same article, or a nested role=link card
    let quoted = '';
    const textNodes = main.querySelectorAll('div[data-testid="tweetText"]');
    if (textNodes.length > 1) quoted = clean(textNodes[1].innerText);

    // Card (linked article preview)
    const card = main.querySelector('div[data-testid="card.wrapper"]');
    if (card && !quoted) quoted = clean(card.innerText).slice(0, 500);

    return { isPost: true, text, author, timestamp, title: '', quoted, links: linksWithin(main) };
  }

  // ---------- Reddit ----------
  function extractReddit() {
    if (!/\/comments\/[a-z0-9]+/i.test(location.pathname)) return { isPost: false };

    // New Reddit: <shreddit-post> custom element
    const sp = document.querySelector('shreddit-post');
    if (sp) {
      const title = clean(sp.getAttribute('post-title') || document.querySelector('h1')?.innerText);
      const author = clean(sp.getAttribute('author') ? 'u/' + sp.getAttribute('author') : '');
      const timestamp = sp.getAttribute('created-timestamp') || '';
      const bodyEl =
        sp.querySelector('[slot="text-body"]') ||
        sp.querySelector('[data-post-click-location="text-body"]') ||
        sp.querySelector('.md');
      const body = clean(bodyEl?.innerText);
      const text = [title, body].filter(Boolean).join('\n\n');
      return { isPost: true, text, author, timestamp, title, quoted: '', links: linksWithin(sp) };
    }

    // Old Reddit
    const thing = document.querySelector('#siteTable .thing.link');
    if (thing) {
      const title = clean(thing.querySelector('a.title')?.innerText);
      const author = clean(thing.querySelector('a.author')?.innerText ? 'u/' + thing.querySelector('a.author').innerText : '');
      const body = clean(document.querySelector('#siteTable .usertext-body')?.innerText);
      const timestamp = thing.querySelector('time')?.getAttribute('datetime') || '';
      return { isPost: true, text: [title, body].filter(Boolean).join('\n\n'), author, timestamp, title, quoted: '', links: linksWithin(thing) };
    }

    // Fallback: h1 + og:description
    const title = clean(document.querySelector('h1')?.innerText || metaContent('og:title'));
    const body = clean(metaContent('og:description'));
    if (title) {
      return { isPost: true, text: [title, body].filter(Boolean).join('\n\n'), author: '', timestamp: '', title, quoted: '', links: [] };
    }
    return { isPost: true, text: '', error: 'Could not locate the Reddit post.' };
  }

  // ---------- Threads ----------
  function extractThreads() {
    if (!/^\/@[^\/]+\/post\//.test(location.pathname)) return { isPost: false };

    // Threads' class names are obfuscated; anchor on stable structure.
    const author = clean(location.pathname.split('/')[1]); // "@handle"

    // Strategy 1: the first pressable post container in main content
    const containers = document.querySelectorAll('div[data-pressable-container="true"]');
    for (const c of containers) {
      const spans = [...c.querySelectorAll('span')].map((s) => clean(s.innerText)).filter((t) => t.length > 30);
      if (spans.length) {
        const text = spans.sort((a, b) => b.length - a.length)[0];
        const timeEl = c.querySelector('time');
        return {
          isPost: true, text, author,
          timestamp: timeEl?.getAttribute('datetime') || '',
          title: '', quoted: '', links: linksWithin(c)
        };
      }
    }

    // Strategy 2: og:description usually carries the post text on Threads permalinks
    const ogText = metaContent('og:description');
    if (ogText) {
      return { isPost: true, text: clean(ogText), author, timestamp: '', title: '', quoted: '', links: [] };
    }
    return { isPost: true, text: '', error: 'Could not locate the Threads post.' };
  }

  // ---------- Truth Social (Mastodon-derived) ----------
  function extractTruthSocial() {
    if (!/^\/@[^\/]+\/(posts|statuses)\/\d+/.test(location.pathname)) return { isPost: false };

    const detailed =
      document.querySelector('.detailed-status') ||
      document.querySelector('[data-testid="status"]') ||
      document.querySelector('.status');
    const author = clean(location.pathname.split('/')[1]);

    if (detailed) {
      const contentEl = detailed.querySelector('.status__content, [data-testid="status-content"], p');
      const text = clean(contentEl?.innerText || detailed.innerText);
      const timeEl = detailed.querySelector('time');
      return {
        isPost: true, text, author,
        timestamp: timeEl?.getAttribute('datetime') || '',
        title: '', quoted: '', links: linksWithin(detailed)
      };
    }

    const ogText = metaContent('og:description');
    if (ogText) return { isPost: true, text: clean(ogText), author, timestamp: '', title: '', quoted: '', links: [] };
    return { isPost: true, text: '', error: 'Could not locate the Truth Social post.' };
  }

  // ---------- Generic news article ----------
  function extractArticle() {
    // Is this actually an article page (vs. a section front)?
    const ogType = metaContent('og:type');
    const articleEl = document.querySelector('article') || document.querySelector('[role="main"] article');
    const looksLikeArticle = ogType === 'article' || Boolean(articleEl);
    if (!looksLikeArticle) return { isPost: false };

    const title = clean(
      metaContent('og:title') ||
      document.querySelector('h1')?.innerText ||
      document.title
    );

    // Pick the container with the most paragraph text — a readability-lite heuristic.
    const candidates = [articleEl, document.querySelector('[itemprop="articleBody"]'), document.querySelector('main'), document.body].filter(Boolean);
    let best = null;
    let bestLen = 0;
    for (const c of candidates) {
      const len = [...c.querySelectorAll('p')].reduce((sum, p) => sum + clean(p.innerText).length, 0);
      if (len > bestLen) { bestLen = len; best = c; }
    }
    if (!best || bestLen < 400) return { isPost: false }; // not enough body text to be an article

    const paragraphs = [...best.querySelectorAll('p')]
      .map((p) => clean(p.innerText))
      .filter((t) => t.length > 40);

    // Cap the body: enough for analysis without shipping a 6,000-word longread every time.
    let text = '';
    for (const p of paragraphs) {
      if (text.length + p.length > 9000) break;
      text += p + '\n\n';
    }
    const truncated = text.length >= 9000;

    const author = clean(
      metaContent('author', 'article:author', 'parsely-author') ||
      document.querySelector('[rel="author"], .byline, [class*="byline"]')?.innerText
    ).slice(0, 120);

    const timestamp =
      metaContent('article:published_time', 'parsely-pub-date', 'date') ||
      document.querySelector('time')?.getAttribute('datetime') || '';

    return {
      isPost: true,
      text: title + '\n\n' + text.trim() + (truncated ? '\n\n[Article truncated by the extension — analysis covers the portion above.]' : ''),
      author, timestamp, title, quoted: '', links: []
    };
  }

  // Expose the router for detector.js
  window.__prismExtract = function (site) {
    try {
      switch (site) {
        case 'twitter':     return extractTwitter();
        case 'reddit':      return extractReddit();
        case 'threads':     return extractThreads();
        case 'truthsocial': return extractTruthSocial();
        case 'news':        return extractArticle();
        default:            return { isPost: false };
      }
    } catch (err) {
      return { isPost: true, text: '', error: 'Extractor failed: ' + err.message };
    }
  };
})();
