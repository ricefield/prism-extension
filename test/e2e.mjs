// node test/e2e.mjs  (needs a Chromium in CHROME and a built dist/e2e). Fake sites, fake API, no real traffic.
// OPEN=1 node test/e2e.mjs  tests dist/e2e-open, built with no key, where the reader connects their own.
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-e2e-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', tmp + '/k', '-out', tmp + '/c', '-days', '2', '-subj', '/CN=x.com'], { stdio: 'ignore' });
const api = { delay: 0, mode: 'ok', worth: 0.95, calls: [], forms: [] };
const tw = (id, t, inner = '') => `<article data-testid="tweet"><div data-testid="User-Name">Bob @bob</div><div data-testid="tweetText">${t}</div>${inner}<a href="/bob/status/${id}"><time datetime="2026-01-01">x</time></a></article>`;
const tweet = (p) => { const id = p.match(/status\/(\d+)/)?.[1]; return `<main>${/^50\d$/.test(id) ? tw('499', 'PARENT tweet') : ''}${id ? tw(id, id === '77' ? 'Pure greed.' : 'TWEET ' + id, id === '600' ? '<div role="link"><div data-testid="User-Name">Q @quoted</div><div data-testid="tweetText">QUOTED</div></div>' : '') : tw('1000', 'feed')}</main>`; };
const article = `<html><head><meta property="og:type" content="article"><meta property="og:title" content="T"></head><body><nav><p>${'NAVJUNK '.repeat(80)}</p></nav><article class="newsletter-post">${Array.from({ length: 40 }, (_, i) => `<p>Para ${i} ${'lorem ipsum '.repeat(25)}</p>`).join('')}<aside><p>RELATEDJUNK ${'x '.repeat(40)}</p></aside></article></body></html>`;
https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, async (q, r) => {
  const h = q.headers.host;
  if (h === 'docs.google.com') { let b = ''; for await (const c of q) b += c; api.forms.push({ url: q.url, body: new URLSearchParams(b) }); r.writeHead(200, { 'content-type': 'text/html' }); return r.end('ok'); }
  if (h === 'openrouter.ai') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method === 'OPTIONS') { r.writeHead(200, cors); return r.end(); }
    if (q.url === '/api/v1/key') { const good = q.headers.authorization === 'Bearer ' + READER_KEY; r.writeHead(good ? 200 : 401, { ...cors, 'content-type': 'application/json' }); return r.end(good ? '{"data":{}}' : '{}'); }
    let b = ''; for await (const c of q) b += c; const j = JSON.parse(b);
    const all = JSON.stringify(j), id = all.match(/TWEET (\d+)/)?.[1] || '?', tag = q.url.includes('decisions') ? 'judge' : j.model.includes('haiku') ? 'small' : 'writer';
    api.calls.push({ tag, id, all, auth: q.headers.authorization });
    if (tag === 'judge') { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ answers: { worth: { noul: api.worth } }, usage: { cost: 0.0001 } })); }
    if (api.mode === '402') { r.writeHead(402, cors); return r.end('{}'); }
    r.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
    const s = (o) => r.write('data: ' + JSON.stringify(o) + '\n\n'), end = (f) => { s({ choices: [{ delta: {}, finish_reason: f }], usage: { cost: 0.01 } }); r.end('data: [DONE]\n\n'); };
    if (tag === 'small') { s({ choices: [{ delta: { content: all.includes('NOTE:') ? '[]' : 'passage' } }] }); return end('stop'); }
    if (!j.messages.some((m) => m.role === 'tool')) { ['a', 'b'].forEach((d, i) => s({ choices: [{ delta: { tool_calls: [{ index: i, id: 't' + i, function: { name: 'read_page', arguments: JSON.stringify({ url: `https://${d}.example.com/p`, question: 'q' }) } }] } }] })); return end('tool_calls'); }
    for (const part of [`NOTE${id} ${'plain words here '.repeat(8)}.`, `\n\n---\n\nREPLY${id} ${'explains it plainly '.repeat(40)}. `, '[a](https://a.example.com/p) and [b](https://b.example.com/p). <img src=x onerror=alert(1)>']) { s({ choices: [{ delta: { content: part } }] }); await sleep(api.delay); }
    if (api.mode === 'cut') return r.destroy();
    return end(api.mode === 'length' ? 'length' : 'stop');
  }
  r.writeHead(200, { 'content-type': 'text/html' });
  r.end(h.includes('foxnews') ? article : h.includes('example.com') ? '<p>' + 'source text '.repeat(60) + '</p>' : '<html><body>' + tweet(q.url) + '</body></html>');
}).listen(8444);
const OPEN = !!process.env.OPEN, NAME = OPEN ? 'e2e-open' : 'e2e', READER_KEY = 'sk-or-v1-' + 'e'.repeat(40);
const ext = path.resolve('dist/' + NAME), PORT = 9444;
const b = spawn(process.env.CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run', `--user-data-dir=${tmp}/p`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--host-resolver-rules=MAP * 127.0.0.1:8444, EXCLUDE 127.0.0.1', '--ignore-certificate-errors', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => b.kill());
const J = (p, m = 'GET') => fetch(`http://127.0.0.1:${PORT}` + p, { method: m }).then((r) => r.json());
for (let i = 0; i < 40; i++) { try { await J('/json/list'); break; } catch { await sleep(250); } }
await sleep(1500);
let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : String(d).slice(0, 300)); };
const workers = async () => (await J('/json/list')).filter((t) => t.type === 'service_worker' && t.url.endsWith('src/worker.js'));
const id = new URL((await workers())[0].url).host, open = async (u) => (await J('/json/new?' + encodeURIComponent(u), 'PUT')).id;
async function cdp(tid, calls) {
  const t = (await J('/json/list')).find((x) => x.id === tid), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let n = 0, out; const one = (method, params = {}) => new Promise((r) => { const k = ++n; ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === k) r(m.result); }); ws.send(JSON.stringify({ id: k, method, params })); });
  for (const [m, p] of calls) out = await one(m, p); await sleep(20); if (calls.some(([m]) => m.startsWith('Page.'))) await sleep(900); ws.close(); return out;
}
const ev = async (tid, e) => { const r = await cdp(tid, [['Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }]]); return r.result?.value ?? r.exceptionDetails?.exception?.description; };
let welcome = (await J('/json/list')).filter((t) => t.url.endsWith('/src/panel/panel.html'));
if (OPEN) { ok('a new install opens the setup screen', welcome.length === 1, welcome.length); for (const w of welcome) await fetch(`http://127.0.0.1:${PORT}/json/close/${w.id}`); }
const tab = await open('https://x.com/home'), panel = await open(`chrome-extension://${id}/src/panel/panel.html`);
await sleep(800);
// The panel runs as a tab here, so it's told which tab counts as the active one, as a real side panel would see.
const tabId = await ev(panel, `chrome.tabs.query({}).then(t=>t.find(x=>x.url?.includes('x.com')).id)`);
await cdp(panel, [['Page.enable'], ['Page.addScriptToEvaluateOnNewDocument', { source: `{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=async o=>o.active&&o.windowId!==undefined?[{id:${tabId}}]:q(o)}` }], ['Page.navigate', { url: `chrome-extension://${id}/src/panel/panel.html` }]]);
const see = () => ev(panel, `[...document.querySelectorAll('main>*')].filter(e=>!e.hidden).map(e=>e.innerText.replace(/\\s+/g,' ')).join(' | ').slice(0,4000)`);
const go = async (u) => { await cdp(tab, [['Page.bringToFront'], ['Page.navigate', { url: u.startsWith('http') ? u : 'https://x.com/' + u }]]); };
const spa = (u) => ev(tab, `history.pushState({},'','/${u}');document.body.innerHTML=${JSON.stringify(tweet('/' + u))};1`);
const until = async (re, ms = 14000) => { let s; for (let t = 0; t < ms; t += 300) { s = await see(); if (re.test(s)) return s; await sleep(300); } return s; };
const clear = () => ev(panel, `chrome.storage.local.clear().then(()=>chrome.storage.local.set(${OPEN ? `{key:'${READER_KEY}'}` : '{}'})).then(()=>1)`);

if (OPEN) {
  let s = await until(/Connect OpenRouter to start/); ok('setup screen until connected', /Connect OpenRouter to start/.test(s), s);
  api.calls.length = 0; await go('bob/status/90'); await sleep(6000); ok('nothing is sent without a key', !api.calls.length, api.calls.length);
  await ev(panel, `document.querySelector('#aa').click();1`);
  ok('settings show the account', (await ev(panel, `document.querySelector('#account').hidden+'|'+document.querySelector('#acct-state').textContent`)) === 'false|Not connected');
  const paste = (k) => ev(panel, `document.querySelector('#paste-key').value=${JSON.stringify(k)};document.querySelector('#paste-save').click();1`);
  await paste('sk-ant-api03-' + 'x'.repeat(40)); await sleep(300);
  ok('a Claude key gets a pointer, not sent', /Anthropic.*OpenRouter/.test(await ev(panel, `document.querySelector('#connect-error').textContent`)) && !api.calls.length);
  await paste('sk-or-v1-' + 'z'.repeat(40)); s = await until(/doesn’t accept/, 3000); ok('a key OpenRouter refuses is not saved', /doesn’t accept/.test(s) && (await ev(panel, `chrome.storage.local.get('key').then(s=>!s.key)`)), s);
  await paste(' ' + READER_KEY + ' ');
  s = await until(/NOTE90/); ok('once connected, the post on screen is answered', /NOTE90/.test(s), s);
  ok("with the reader's key", api.calls.length && api.calls.every((c) => c.auth === 'Bearer ' + READER_KEY), api.calls.map((c) => c.auth));
  ok('settings say connected', (await ev(panel, `document.querySelector('#acct-state').textContent+'|'+document.querySelector('#acct-btn').textContent`)) === 'Connected|Disconnect');
  await ev(panel, `document.querySelector('#limit [data-v="0"]').click();1`); await sleep(300);
  ok('daily limit is saved', (await ev(panel, `chrome.storage.local.get('limit').then(s=>s.limit)`)) === 0);
  await go('bob/status/91'); s = await until(/only runs when you ask/); ok('limit off: waits for a click', /only runs when you ask/.test(s) && !api.calls.some((c) => c.tag === 'writer' && c.id === '91'), s);
  await ev(panel, `document.querySelector('#acct-btn').click();1`); s = await until(/Connect OpenRouter to start/, 3000); ok('disconnect goes back to setup', /Connect OpenRouter to start/.test(s), s);
  await ev(panel, `document.querySelector('#aa').click();1`); await clear(); await go('home');
}

await go('bob/status/1'); let s = await until(/NOTE1/);
ok('opens a post, answer appears by itself', /NOTE1[\s\S]*REPLY1/.test(s), s);
ok('header names the post, not Prism again', /^@bob on X\s*TWEET 1$/.test(await ev(panel, `document.querySelector('#post').innerText.trim()`)) && !/Prism/.test(await ev(panel, `document.querySelector('header').innerText`)), await ev(panel, `document.querySelector('header').innerText`));
ok('sources listed once each with domains', (await ev(panel, `[...document.querySelectorAll('#source-list li')].map(l=>l.innerText.replace(/\\s+/g,' ')).join('|')`)) === 'A a.example.com|B b.example.com', await ev(panel, `document.querySelector('#source-list').innerText`));
ok('model output is not parsed as HTML', (await ev(panel, `document.querySelectorAll('main img').length`)) === 0 && /<img src=x/.test(s), s);
ok('links work', (await ev(panel, `document.querySelectorAll('#reply a').length`)) === 2);
ok('pill is on the page', (await ev(tab, `document.documentElement.lastElementChild.tagName`)) === 'DIV');
await sleep(600); ok('pill hides while the panel shows its post', (await ev(tab, `document.documentElement.lastElementChild.style.display`)) === 'none');
await ev(panel, `document.querySelector('[data-rating="Missed the point"]').click();document.querySelector('#fb-comment').value='too long';document.querySelector('#fb-send').click();1`); await sleep(800);
{ const f = api.forms[0]; ok('feedback reaches the form', f?.url === '/forms/d/e/TESTFORM/formResponse' && f.body.get('entry.1') === 'Missed the point' && f.body.get('entry.2') === 'too long' && f.body.get('entry.3') === 'https://x.com/i/status/1' && /NOTE1/.test(f.body.get('entry.4')) && f.body.get('entry.6') === NAME, JSON.stringify(f && [...f.body])); }
ok('and says so', /been sent/.test(await see()));
api.calls.length = 0; await ev(tab, `document.documentElement.lastElementChild.click();1`); await sleep(500); ok("a page's fake click does nothing", !api.calls.length);
ok('spend is recorded', (await ev(panel, `chrome.storage.local.get().then(s=>Object.keys(s).filter(k=>k!=='key').join()+(s.spend.usd>0))`)) === 'spendtrue');
await spa('home'); s = await until(/Open one/); ok('feed: old answer gone, feed not judged', /Open one/.test(s) && !api.calls.some((c) => c.tag === 'judge'), s);
api.delay = 1500; await spa('bob/status/2'); s = await until(/Reading a\.example\.com/, 12000); ok('shows what it is reading', /Read the post Research · \d pages? Check the sources/.test(s), s); await spa('bob/status/3'); s = await see(); ok('leaving mid-answer: nothing of post 2 on post 3', !/NOTE2|REPLY2/.test(s), s);
s = await until(/NOTE3/, 24000); ok('post 3 shows only post 3', /NOTE3/.test(s) && !/2 plain|REPLY2/.test(s), s); await sleep(4000); s = await see(); ok("post 2 finishing late doesn't replace it", /NOTE3/.test(s), s);
await spa('bob/status/2'); s = await until(/NOTE2/, 3000); ok('going back shows post 2 without paying again', /NOTE2/.test(s) && api.calls.filter((c) => c.tag === 'judge' && c.id === '2').length === 1, s);
await spa('bob/status/4'); await until(/under a minute/, 12000); await cdp(panel, [['Page.enable'], ['Page.reload']]); s = await see(); ok('reopening the panel mid-run keeps its place', /under a minute|NOTE4/.test(s), s); s = await until(/NOTE4/, 20000); ok('and the whole answer arrives', /NOTE4.*REPLY4/.test(s), s); api.delay = 0;
for (const [n, u] of [['500', 'bob/status/500'], ['501', 'bob/status/501/photo/1'], ['502', 'BOB/status/502']]) { await go('home'); api.calls.length = 0; await go(u); await until(new RegExp('NOTE' + n), 12000); const c = api.calls.find((x) => x.tag === 'judge'); ok('right tweet: ' + u, c?.all.includes('TWEET ' + n) && !c.all.includes('PARENT'), c?.all); }
api.calls.length = 0; await go('bob/status/77'); await until(/NOTE/, 12000); ok('very short posts are judged', api.calls.some((c) => c.tag === 'judge' && c.all.includes('Pure greed.')));
api.calls.length = 0; await go('bob/status/600'); await until(/NOTE600/, 12000); ok('quoted post is included as a quote', /TWEET 600[\s\S]*Quoted post, @quoted: QUOTED/.test(api.calls.find((c) => c.tag === 'judge')?.all || ''), api.calls[0]?.all);
await clear(); api.calls.length = 0; await go('https://www.foxnews.com/politics/some-long-article-slug'); for (let i = 0; i < 40 && !api.calls.some((c) => c.tag === 'writer'); i++) await sleep(300);
{ const w = api.calls.find((c) => c.tag === 'writer')?.all || ''; ok('whole article is sent, without page junk', (w.match(/Para \d+ /g) || []).length === 40 && !/NAVJUNK|RELATEDJUNK/.test(w), (w.match(/Para \d+ /g) || []).length); }
await clear(); for (const [m, re] of [['cut', /went wrong|cut off/i], ['length', /too long/i], ['402', /allowance|out of credit/i]]) { api.mode = m; const n = { cut: 11, length: 12, 402: 13 }[m]; await go('bob/status/' + n); s = await until(re); ok('never shown as finished: ' + m, re.test(s) && !/NOTE/.test(s), s); }
api.mode = 'ok'; await ev(panel, `document.querySelector('#go').click();1`); s = await until(/NOTE13/); ok('try again works', /NOTE13/.test(s), s);
api.worth = 0.2; await go('bob/status/14'); s = await until(/much to add/); ok('quiet post stays quiet', /much to add/.test(s) && !api.calls.some((c) => c.tag === 'writer' && c.id === '14'), s); await ev(panel, `document.querySelector('#go').click();1`); s = await until(/NOTE14/); ok('"anyway" button works', /NOTE14/.test(s), s);
api.worth = 0.95; await ev(panel, `chrome.storage.local.set({spend:{day:new Date().toLocaleDateString('en-CA'),usd:0.95}}).then(()=>1)`); await go('bob/status/15'); s = await until(/automatic limit/); ok('daily limit: waits for a click', /automatic limit/.test(s) && !api.calls.some((c) => c.tag === 'writer' && c.id === '15'), s); await clear();
await ev(panel, `chrome.windows.create({url:'https://x.com/home'}).then(()=>1)`); await sleep(2500); s = await see(); ok('another window does not change this panel', /automatic limit/.test(s), s);
ok('flagged pill hidden while the panel shows it', (await ev(tab, `document.documentElement.lastElementChild.style.display`)) === 'none');
await ev(panel, `document.querySelector('#aa').click();document.querySelector('[data-v=dark]').click();document.querySelector('[data-v=xl]').click();1`); await sleep(300); await cdp(panel, [['Page.enable'], ['Page.reload']]);
ok('text settings stick', (await ev(panel, `document.documentElement.dataset.theme+document.documentElement.dataset.size+getComputedStyle(document.body).backgroundColor`)) === 'darkxlrgb(27, 26, 32)');
await cdp(panel, [['Page.enable'], ['Page.navigate', { url: 'about:blank' }]]); await sleep(1500);
ok('pill comes back when the panel closes', (await ev(tab, `document.documentElement.lastElementChild.style.display`)) === '', await ev(tab, `document.documentElement.lastElementChild.style.display`));
let slept = false; for (let i = 0; i < 50 && !slept; i++) { await sleep(1500); slept = (await workers()).length === 0; }
ok('worker actually went to sleep', slept); api.calls.length = 0; await go('bob/status/16'); for (let i = 0; i < 40 && api.calls.filter((c) => c.tag === 'writer').length < 2; i++) await sleep(300); await sleep(800);
await cdp(panel, [['Page.enable'], ['Page.navigate', { url: `chrome-extension://${id}/src/panel/panel.html` }]]); s = await until(/NOTE16/); ok('a new post still works after the worker slept', /NOTE16/.test(s), s);
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
