// CHROME=/path/to/chromium node test/e2e.mjs   (after npm run build). Fake sites on localhost, no real traffic.
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
if (!process.env.CHROME) throw new Error('set CHROME to a Chromium (regular Chrome will not load extensions from the command line)');
// With no PART, all three parts run at once, each in its own browser.
if (!process.env.PART) {
  const codes = await Promise.all(['posts', 'sites', 'menu'].map((PART) => new Promise((done) => { let out = ''; const c = spawn(process.execPath, [import.meta.filename], { env: { ...process.env, PART } }); for (const o of [c.stdout, c.stderr]) o.on('data', (d) => { out += d; }); c.on('close', (code) => { console.log(`${PART}\n${out}`); done(code); }); })));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-e2e-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', tmp + '/k', '-out', tmp + '/c', '-days', '2', '-subj', '/CN=x.com'], { stdio: 'ignore' });
const tw = (id, t, inner = '') => `<article data-testid="tweet"><div style="display:flex;justify-content:space-between;align-items:start"><div data-testid="User-Name" id="name${id}" style="height:40px">Bob @bob</div>${id === '800' ? '' : `<div style="display:flex;flex-direction:column"><div style="display:flex;align-items:center;gap:8px"><div style="display:flex"><button id="grok${id}" aria-label="Grok actions" style="width:20px;height:20px;padding:0">G</button></div><div style="display:flex"><button data-testid="caret" style="width:20px;height:20px;padding:0">…</button></div></div></div>`}</div><div data-testid="tweetText">${t}</div>${inner}<a href="/bob/status/${id}"><time datetime="2026-01-01">x</time></a></article>`;
const QUOTE = '<div role="link"><div data-testid="User-Name">Q @quoted</div><div data-testid="tweetText">QUOTED words</div></div>', PIC = '<img src="https://pbs.twimg.com/media/pic.jpg?name=small">';
const tweet = (p) => { const id = p.match(/status\/(\d+)/)?.[1]; return `<main>${id === '500' ? tw('499', 'PARENT tweet') : ''}${id ? tw(id, id === '700' ? '' : `TWEET ${id} &amp; more`, id === '600' ? QUOTE : id === '700' ? PIC : '') : 'feed ' + tw('1', 'FEED tweet')}</main>`; };
const page = (head, body) => `<html><head><meta charset="utf-8">${head}</head><body>${body}</body></html>`;
const paras = Array.from({ length: 200 }, (_, i) => `<p>Para ${i} of the article says something plain here.</p>`).join('');
const article = page('<meta property="og:type" content="article"><meta property="og:title" content="The post title">', `<nav><h1>My Newsletter</h1><p>${'NAVJUNK '.repeat(80)}</p></nav><article class="newsletter-post"><h1 id="title">The post title</h1>${paras}</article>`);
// Reddit draws its button bar inside the post's shadow root, with the last buttons in wrappers that have no box of their own; `late` adds Share after a second, `bar` false has no Share at all, `empty` has its slot but nothing in it.
const reddit = (bar, late, empty) => page('', `<shreddit-post id="t3_1abc" post-title="CMV: a title" author="ann"><div slot="text-body" id="body"><p>Reddit words.</p></div></shreddit-post><script>{const p=document.querySelector('shreddit-post');p.attachShadow({mode:'open'}).innerHTML='<slot name="text-body"></slot><div style="display:flex;align-items:center;gap:12px;overflow:hidden;height:40px"><button id="vote" style="height:32px">Vote</button><button style="height:32px">12</button></div>';const add=()=>{p.shadowRoot.lastChild.insertAdjacentHTML('beforeend','<div style="display:contents"><button style="height:32px">Again</button></div><div style="display:contents"><div style="font-size:26px"><slot name="share-button"></slot></div></div>');if(!${empty})p.insertAdjacentHTML('beforeend','<span slot="share-button" id="share" style="display:inline-flex;height:32px;align-items:center;font-size:12px">Share</span>')};if(${bar}){${late}?setTimeout(add,1000):add()}}</script>`);
const bsky = (own) => page('', `<div id="root"></div><script>setTimeout(()=>{root.innerHTML='<div data-testid="postThreadItem-by-other.example"><div data-word-wrap="1">PARENT</div><a href="/profile/other.example/post/3zzz">1h</a></div><div data-testid="postThreadItem-by-a.example"><div data-word-wrap="1" id="own">${own}</div><a href="/profile/a.example/post/3abc/liked-by">likes</a></div>'},1500)</script>`);
const seen = [];
https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, (q, r) => {
  const h = q.headers.host; if (!/^(www\.google|clients|update|accounts|optimization|edgedl|content-autofill|android)/.test(h)) seen.push(h + q.url);
  if (h === 'public.api.bsky.app') {
    r.writeHead(q.url.includes('3bad') ? 500 : 200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return r.end(JSON.stringify(q.url.includes('resolveHandle') ? { did: 'did:plc:1' } : { posts: [{ author: { handle: 'a.example' }, record: { text: 'BLUESKY from the API', createdAt: 't' } }] }));
  }
  r.writeHead(200, { 'content-type': 'text/html' });
  r.end(h === 'chatgpt.com' ? 'ChatGPT' : h.includes('substack') ? article : h.includes('reddit') ? reddit(!q.url.includes('nobar'), q.url.includes('late'), q.url.includes('empty')) : h === 'bsky.app' ? (q.url.includes('3bad') ? page('', 'A layout Prism does not know') : bsky('On the page')) : page('', tweet(q.url)));
}).listen(0, '127.0.0.1', async function () { try { await run(this.address().port); } catch (e) { console.error(e); process.exit(1); } });

async function run(site) {
  const ext = path.resolve(import.meta.dirname, '../dist/prism');
  const b = spawn(process.env.CHROME, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--window-size=1280,900', `--user-data-dir=${tmp}/p`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--host-resolver-rules=MAP * 127.0.0.1:${site}, EXCLUDE 127.0.0.1`, '--ignore-certificate-errors', 'about:blank'], { stdio: 'ignore' });
  process.on('exit', () => b.kill());
  let port; for (let i = 0; i < 80 && !port; i++) { await sleep(100); try { port = fs.readFileSync(tmp + '/p/DevToolsActivePort', 'utf8').split('\n')[0]; } catch {} }
  const J = (p, m = 'GET') => fetch(`http://127.0.0.1:${port}` + p, { method: m }).then((r) => r.json());
  const until = async (fn, ms = 7000) => { let v; for (let t = 0; t < ms; t += 100) { v = await fn(); if (v) return v; await sleep(100); } return v; };
  let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500)); };
  const id = new URL((await until(async () => (await J('/json/list')).find((t) => t.type === 'service_worker' && t.url.endsWith('src/worker.js')))).url).host;

  async function attach(url) {
    const t = await J('/json/new?' + encodeURIComponent(url), 'PUT'), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
    let n = 0; const wait = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result); wait.delete(m.id); };
    const c = (method, params = {}) => new Promise((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r?.result?.value ?? r?.exceptionDetails?.exception?.description; };
    await c('Page.enable'); await c('Page.bringToFront');
    return { id: t.id, c, ev, go: (u) => c('Page.navigate', { url: u }), front: () => c('Page.bringToFront'), click: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); } };
  }
  // The button's shadow root is closed to the page, so it's found by being an empty div the page didn't write.
  const SPOT = `(()=>{const all=[document,...[...document.querySelectorAll('*')].map(e=>e.shadowRoot).filter(Boolean)].flatMap(r=>[...r.querySelectorAll('div')]);const h=all.filter(d=>!d.childNodes.length&&!d.attributes.length||d.hasAttribute('corner')||d.hasAttribute('bar')).filter(d=>d.getBoundingClientRect().height>=20);if(!h.length)return null;const r=h[0].getBoundingClientRect();const sh=document.getElementById('share')?.getBoundingClientRect(),vo=all.map(e=>e.querySelector('#vote')).find(Boolean)?.getBoundingClientRect(),mid=q=>(q.top+q.bottom)/2;const nx=h[0].nextElementSibling?.querySelector('[id^=grok]'),g=nx?.getBoundingClientRect(),nm=nx&&document.getElementById('name'+nx.id.slice(4)).getBoundingClientRect();return{n:h.length,grok:nx?.id||'',header:!!g&&Math.abs(mid(r)-mid(g))<.6&&Math.abs(g.top-nm.top)<.6&&Math.abs(g.left-r.right-8)<1,beside:!!sh&&Math.abs(r.left-sh.right-12)<1,level:!!sh&&!!vo&&Math.abs(mid(r)-mid(vo))<.6&&Math.abs(mid(sh)-mid(vo))<.6,mids:sh&&vo&&[mid(vo),mid(sh),mid(r),r.left-sh.right],corner:h[0].hasAttribute('corner'),x:r.left+30,y:r.top+12,prev:h[0].previousElementSibling?.id||h[0].previousElementSibling?.innerText||'',bar:h[0].hasAttribute('bar'),parent:h[0].parentElement?.id||h[0].parentElement?.tagName}})()`;
  const chats = async () => (await J('/json/list')).filter((t) => t.type === 'page' && t.url.startsWith('https://chatgpt.com/'));
  const chat = async () => { const t = await until(async () => (await chats())[0]); if (!t) return null; await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); await until(async () => !(await chats()).length); return new URL(t.url).searchParams.get('q'); };
  const tab = await attach('https://x.com/home');
  const spot = (want = () => true) => until(async () => { const s = await tab.ev(SPOT); return s && want(s) ? s : null; });
  const press = async () => { await tab.front(); const s = await spot(); if (!s) return null; await tab.click(s.x, s.y); return chat(); };
  const visit = async (u) => { await tab.front(); await tab.go(u); return spot(); };
  const spa = (u) => tab.ev(`history.pushState({},'','/${u}');document.body.innerHTML=${JSON.stringify(tweet('/' + u))};1`);

  if (process.env.PART === 'posts') {
  await sleep(1500); ok('no button on a feed', !(await tab.ev(SPOT)));
  let s = await visit('https://x.com/bob/status/1'); ok('X: just left of Grok, level with it, and the header stays put', s?.grok === 'grok1' && s.header && !s.corner && s.n === 1, s);
  await tab.ev(`[...document.querySelectorAll('div')].forEach(d=>!d.childNodes.length&&d.click());1`); await sleep(500); ok("a page's fake click does nothing", !(await chats()).length);
  ok('nothing is sent before a click', !seen.some((u) => !/^x\.com/.test(u)), seen);
  let q = await press(); ok('a click opens ChatGPT with the post', /Prism skill[\s\S]*prism-skill\/[0-9a-f]{40}\/skills\/prism\/SKILL\.md[\s\S]*status\/1\nAuthor: @bob\nText:\nTWEET 1 & more$/.test(q || ''), q);
  ok("the button's own words aren't in the prompt", !/Get context/.test(q || 'Get context'), q);
  await tab.front(); await spa('home'); await sleep(900); ok('leaving the post removes the button', !(await tab.ev(SPOT)));
  await spa('bob/status/3'); await spot(); q = await press(); ok('moving within the site picks up the new post', /TWEET 3/.test(q || '') && !/TWEET 1/.test(q || ''), q);
  await tab.front(); await tab.ev(`document.body.innerHTML=${JSON.stringify(tweet('/status/3'))};1`); s = await spot(); ok('the button comes back when the site redraws the post', s && !s.corner && s.n === 1, s);
  s = await visit('https://x.com/bob/status/500'); ok('a reply gets the button, not the post above it', s?.grok === 'grok500', s);
  s = await visit('https://x.com/bob/status/800'); ok('X: under the text when the header has no buttons', s?.prev === 'TWEET 800 & more' && !s.corner, s);
  await visit('https://x.com/bob/status/600'); q = await press(); ok('a quoted post is labeled as a quote', /Text:\nTWEET 600 & more\n\nQuoted post \(@quoted\):\nQUOTED words/.test(q || ''), q);
  await tab.front(); await tab.go('https://x.com/bob/status/700'); await sleep(2000); ok('a picture with no words gets no button', !(await tab.ev(SPOT)));
  }
  if (process.env.PART === 'sites') {
  let s, q;
  s = await visit('https://news.substack.com/p/the-post-title'); ok("article: under its headline, not the site's name", s?.prev === 'title' && !s.corner, s);
  q = await press(); ok('a long article is sent as an excerpt, without page junk', /Excerpt[\s\S]*The post title\n\nPara 0 /.test(q || '') && !/NAVJUNK/.test(q), q);
  s = await visit('https://www.reddit.com/r/x/comments/1abc/title/'); ok('Reddit: in the button bar, right after Share', s?.beside && s.n === 1 && !s.corner, s); ok('Reddit: level with the rest of the bar, and Share stays put', s?.level, s);
  q = await press(); ok('Reddit: title, text and author', /Author: u\/ann\nText:\nCMV: a title\n\nReddit words\.$/.test(q || ''), q);
  await visit('https://www.reddit.com/r/x/comments/1abc/late/'); s = await spot((x) => x.beside); ok('Reddit: waits for a bar that loads late', s?.beside && s.n === 1, s);
  await visit('https://www.reddit.com/r/x/comments/1abc/empty/'); s = await spot((x) => x.bar); ok('Reddit: still in the bar if Share is missing from its slot', s?.bar && s.n === 1, s);
  await visit('https://www.reddit.com/r/x/comments/1abc/nobar/'); s = await spot((x) => x.parent === 'body'); ok('Reddit: under the text when there is no Share', s?.parent === 'body' && !s.corner, s);
  seen.length = 0; s = await visit('https://bsky.app/profile/a.example/post/3abc'); ok('Bluesky: waits for the post, then sits under it', s?.prev === 'own' && !s.corner, s);
  ok('Bluesky: its API is not asked before a click', !seen.some((u) => u.startsWith('public.api')), seen);
  q = await press(); ok('Bluesky: text comes from its API', /Author: @a\.example\nText:\nBLUESKY from the API$/.test(q || ''), q);
  await visit('https://bsky.app/profile/a.example/post/3bad'); s = await spot((x) => x.corner); ok('with no safe spot, the button uses the corner', !!s, s);
  if (s) { await tab.click(s.x, s.y); await sleep(700); ok('a failed read opens nothing', !(await chats()).length); }

  }
  if (process.env.PART === 'menu') {
  let q;
  // The toolbar menu, opened as a tab and told which tab is in front.
  await visit('https://x.com/bob/status/9');
  const menu = await attach('about:blank');
  await menu.c('Page.addScriptToEvaluateOnNewDocument', { source: `{const q=chrome.tabs?.query.bind(chrome.tabs);if(q)chrome.tabs.query=async o=>o.active?(await q({})).filter(t=>t.id===globalThis.T||!globalThis.T).filter((t,i,a)=>a.length===1||t.index===${1}):q(o);navigator.clipboard.writeText=async t=>{globalThis.copied=t};globalThis.close=()=>{globalThis.closed_=1}}` });
  await menu.go(`chrome-extension://${id}/src/menu/menu.html`);
  const see = () => menu.ev(`document.querySelector('main').innerText.replace(/\\s+/g,' ')`);
  const m = await until(async () => { const t = await see(); return /Get context|Open a single post/.test(t) ? t : null; }); ok('menu names the post', /@bob on X.*TWEET 9 & more.*Get context.*Copy prompt/.test(m || ''), m);
  await menu.ev(`document.querySelector('#copy').click();1`); q = await until(() => menu.ev('globalThis.copied')); ok('menu copies the prompt', /Text:\nTWEET 9 & more$/.test(q || ''), q);
  await menu.ev(`document.querySelector('#open').click();1`); q = await chat(); ok('menu opens ChatGPT', /TWEET 9/.test(q || ''), q);
  await menu.ev(`document.querySelector('#button').click();1`); await tab.front(); await sleep(400); ok('turning the button off removes it at once', !(await tab.ev(SPOT)));
  await tab.go('https://x.com/bob/status/10'); await sleep(1500); ok('and it stays off', !(await tab.ev(SPOT)));
  await menu.ev(`document.querySelector('#button').click();1`); ok('turning it on brings it back', !!(await spot()));
  ok('only the setting is stored', (await menu.ev(`chrome.storage.local.get().then(JSON.stringify)`)) === '{"button":true}');
  const worker = async () => (await J('/json/list')).find((t) => t.type === 'service_worker' && t.url.includes(id));
  const w = await worker(); if (w) await fetch(`http://127.0.0.1:${port}/json/close/${w.id}`);
  ok('worker is stopped', !!(await until(async () => !(await worker())))); q = await press(); ok('a click still works after Chrome stops the worker', /TWEET 10/.test(q || ''), q);
  // The browser can't be made to update a copy loaded from the command line, so the built worker is run here and told it was updated.
  const store = { key: 'sk-or-old', limit: 1, spend: { usd: 1 }, prefs: {}, button: true }; let installed; const on = { addListener: () => {} };
  globalThis.chrome = { runtime: { onMessage: on, onInstalled: { addListener: (f) => { installed = f; } } }, storage: { local: { remove: (ks) => ks.forEach((k) => delete store[k]) } } };
  await import(pathToFileURL(ext + '/src/worker.js').href); installed({ reason: 'update' });
  ok('an update deletes the old OpenRouter key and leftovers', JSON.stringify(store) === '{"button":true}', store);
  }
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
}
