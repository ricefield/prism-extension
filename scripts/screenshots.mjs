// CHROME=/path/to/chromium node scripts/screenshots.mjs  ->  docs/store/screenshots/*.png, 1280x800, for the Chrome Web Store.
// Same setup as test/e2e.mjs: a keyless build, fake sites and a fake OpenRouter on localhost, no real traffic.
// The post, its author and its sources are made up for the picture.
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
if (!process.env.CHROME) throw new Error('set CHROME to a Chromium (regular Chrome will not load extensions from the command line)');
const root = path.join(import.meta.dirname, '..'), outDir = root + '/docs/store/screenshots';
execFileSync(process.execPath, [root + '/scripts/build.mjs', '--name', 'shots'], { stdio: 'inherit' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-shots-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', tmp + '/k', '-out', tmp + '/c', '-days', '2', '-subj', '/CN=prism'], { stdio: 'ignore' });
const KEY = 'sk-or-v1-' + 'e'.repeat(40), POST = 'https://mainstreetnotes.substack.com/p/rip-out-the-bike-lanes';
const SRC = ['https://streets-research.example.org/main-street-sales-study', 'https://metro-news.example.com/2026/06/downtown-retail-vacancies'];

const para = (t) => `<p>${t}</p>`;
const article = `<html><head><meta charset="utf-8"><title>Rip out the bike lanes</title><meta property="og:type" content="article"><meta property="og:title" content="Rip out the bike lanes">
<style>body{margin:0;font:19px/1.6 Georgia,serif;color:#222;background:#fff}header{border-bottom:1px solid #eee;padding:18px 40px;font:600 16px system-ui}article{max-width:620px;margin:40px auto;padding:0 30px}h1{font-size:38px;line-height:1.15;margin:0 0 10px}.by{font:14px system-ui;color:#777;margin-bottom:30px}</style></head>
<body><header>Main Street Notes</header><article class="newsletter-post"><h1>Rip out the bike lanes</h1><div class="by">Dana Ruiz · Jun 12</div>${[
  'Two years ago the city took a lane of parking off Main Street and gave it to bikes. Walk down it today and count the empty windows. The hardware store is gone. The diner is gone. Foot traffic has collapsed.',
  'Every study shows the same thing: when you take away parking, you take away customers. Shoppers drive. They are not going to haul groceries home on a bicycle.',
  'City hall keeps telling us to wait for the data. The data is the papered-over windows. It is time to admit this was a mistake and rip the bike lanes out before we lose what is left of downtown.',
  'Some will say the shops were struggling before. Maybe. But nobody can argue that taking away parking helped them. Call your council member before the June vote and tell them to put the parking back.',
].map(para).join('')}</article></body></html>`;
const source = (t) => `<html><body><article>${t.map(para).join('')}</article></body></html>`;
const pages = {
  [SRC[0]]: source(['A review of 23 street redesigns in North American cities compared retail sales before and after bike lanes replaced on-street parking.', 'In most corridors, sales held steady or rose in the two years after the change. Results were mixed for businesses that depend on quick car trips, such as dry cleaners and pharmacies, and sales often dipped during construction.', 'Surveys repeatedly found that merchants overestimate how many of their customers arrive by car. '.repeat(3)]),
  [SRC[1]]: source(['Downtown vacancies rose across the region over the past two years, on streets with and without new bike lanes, as rents climbed and shoppers moved online.', 'On Main Street, the closed hardware store cited a doubled lease, and the diner owner retired. Two other businesses said losing loading space made deliveries harder.', 'The council votes in June on whether to keep the lanes, add loading zones, or restore parking. '.repeat(3)]),
};
const answer = `Studies of streets that swapped parking for bike lanes mostly find sales held steady or rose, not collapsed. Downtown vacancies rose region-wide, including on streets with no new lanes. Some businesses that rely on quick car stops did lose out, and loading space is a real problem.

---

The post says every study shows bike lanes hurt business. The research mostly says the opposite. A review of 23 street redesigns found that in most corridors [sales held steady or rose in the two years after the change](${SRC[0]}). It also found real losers: businesses that depend on quick car trips, like pharmacies and dry cleaners, had mixed results, and sales often dipped during construction.

The empty windows are real, but they aren't only on Main Street. [Downtown vacancies rose across the region](${SRC[1]}), on streets with and without new lanes, as rents climbed and shopping moved online. The hardware store's lease doubled and the diner's owner retired.

There is a fair complaint here: two businesses said losing loading space made deliveries harder. The June vote includes adding loading zones, which answers that without restoring every parking space.`;

https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, async (q, r) => {
  const h = q.headers.host, url = `https://${h}${q.url}`;
  if (h === 'openrouter.ai') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method === 'OPTIONS') { r.writeHead(200, cors); return r.end(); }
    if (q.url === '/api/v1/key') { const good = q.headers.authorization === 'Bearer ' + KEY; r.writeHead(good ? 200 : 401, { ...cors, 'content-type': 'application/json' }); return r.end(good ? '{"data":{}}' : '{}'); }
    let b = ''; for await (const c of q) b += c; const j = JSON.parse(b), all = JSON.stringify(j);
    if (q.url.includes('decisions')) { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ answers: { worth: { noul: 0.95 } }, usage: { cost: 0.0001 } })); }
    r.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
    const s = (o) => r.write('data: ' + JSON.stringify(o) + '\n\n'), end = (f) => { s({ choices: [{ delta: {}, finish_reason: f }], usage: { cost: 0.03 } }); r.end('data: [DONE]\n\n'); };
    if (j.model.includes('haiku')) { s({ choices: [{ delta: { content: all.includes('NOTE:') ? '[]' : 'passage' } }] }); return end('stop'); }
    if (!j.messages.some((m) => m.role === 'tool')) { SRC.forEach((u, i) => s({ choices: [{ delta: { tool_calls: [{ index: i, id: 't' + i, function: { name: 'read_page', arguments: JSON.stringify({ url: u, question: 'q' }) } }] } }] })); return end('tool_calls'); }
    for (const part of answer.match(/[\s\S]{1,200}/g)) { s({ choices: [{ delta: { content: part } }] }); await sleep(30); }
    return end('stop');
  }
  r.writeHead(200, { 'content-type': 'text/html' });
  r.end(pages[url.replace(/\/$/, '')] ?? article);
}).listen(8445);

const ext = root + '/dist/shots', PORT = 9445;
const b = spawn(process.env.CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run', `--user-data-dir=${tmp}/p`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--host-resolver-rules=MAP * 127.0.0.1:8445, EXCLUDE 127.0.0.1', '--ignore-certificate-errors', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => b.kill());
const J = (p, m = 'GET') => fetch(`http://127.0.0.1:${PORT}` + p, { method: m }).then((r) => r.json());
for (let i = 0; i < 40; i++) { try { await J('/json/list'); break; } catch { await sleep(250); } }
await sleep(1500);
const id = new URL((await J('/json/list')).find((t) => t.type === 'service_worker' && t.url.endsWith('src/worker.js')).url).host;
for (const w of (await J('/json/list')).filter((t) => t.url.endsWith('/src/panel/panel.html'))) await fetch(`http://127.0.0.1:${PORT}/json/close/${w.id}`);
const open = async (u) => (await J('/json/new?' + encodeURIComponent(u), 'PUT')).id;
async function cdp(tid, calls) {
  const t = (await J('/json/list')).find((x) => x.id === tid), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let n = 0; const out = [];
  const one = (method, params = {}) => new Promise((r) => { const k = ++n; ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === k) r(m.result); }); ws.send(JSON.stringify({ id: k, method, params })); });
  for (const [m, p] of calls) out.push(await one(m, p));
  ws.close(); return out;
}
const ev = async (tid, e) => (await cdp(tid, [['Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }]]))[0].result?.value;
// The override only lasts while this connection is open, so size and capture in one go.
const capture = async (tid, width, height) => (await cdp(tid, [['Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }], ['Runtime.evaluate', { expression: 'new Promise(r=>setTimeout(r,600))', awaitPromise: true }], ['Page.captureScreenshot', { format: 'png' }]]))[2].data;

const tab = await open(POST), panel = await open(`chrome-extension://${id}/src/panel/panel.html`);
await sleep(800);
// The panel runs as a tab here, so it's told which tab is the active one, as a real side panel would see.
const tabId = await ev(panel, `chrome.tabs.query({}).then(t=>t.find(x=>x.url?.includes('substack')).id)`);
await cdp(panel, [['Page.enable'], ['Page.addScriptToEvaluateOnNewDocument', { source: `{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=async o=>o.active&&o.windowId!==undefined?[{id:${tabId}}]:q(o)}` }], ['Page.navigate', { url: `chrome-extension://${id}/src/panel/panel.html` }]]);
await sleep(1000);
const see = () => ev(panel, `document.body.innerText`);
const until = async (re, ms = 20000) => { for (let t = 0; t < ms; t += 300) { if (re.test(await see())) return true; await sleep(300); } throw new Error('panel never showed ' + re + ':\n' + (await see())); };

const PANEL_W = 400, PAGE_W = 1280 - PANEL_W - 1, H = 800;
fs.mkdirSync(outDir, { recursive: true });
const composer = await open('about:blank');
async function shoot(name) {
  const [page, side] = [await capture(tab, PAGE_W, H), await capture(panel, PANEL_W, H)];
  await ev(composer, `document.body.style.cssText='margin:0;display:flex;background:#d0d0d0;gap:1px';document.body.innerHTML='<img src="data:image/png;base64,${page}"><img src="data:image/png;base64,${side}">';Promise.all([...document.images].map(i=>i.decode()))`);
  fs.writeFileSync(`${outDir}/${name}.png`, Buffer.from(await capture(composer, 1280, H), 'base64'));
  console.log('wrote docs/store/screenshots/' + name + '.png');
}

await until(/Connect OpenRouter to start/); await shoot('1-setup');
await ev(panel, `document.querySelector('#paste-key').value=${JSON.stringify(KEY)};document.querySelector('#paste-save').click();1`);
await cdp(tab, [['Page.bringToFront']]); // Prism waits until the reader has stayed on the post
await until(/fair complaint/, 30000); await sleep(800); await ev(panel, 'scrollTo(0,0);1'); await shoot('2-answer');
await ev(panel, `document.querySelector('#aa').click();1`); await sleep(400); await shoot('3-settings');
fs.rmSync(ext, { recursive: true, force: true });
process.exit(0);
