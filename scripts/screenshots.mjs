// CHROME=/path/to/chromium node scripts/screenshots.mjs  ->  docs/store/screenshots/*.png, 1280x800, for the Chrome Web Store.
// Fake sites on localhost, no real traffic. The post and its author are made up for the picture.
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
if (!process.env.CHROME) throw new Error('set CHROME to a Chromium (regular Chrome will not load extensions from the command line)');
const root = path.join(import.meta.dirname, '..'), outDir = root + '/docs/store/screenshots', ext = root + '/dist/prism';
execFileSync(process.execPath, [root + '/scripts/build.mjs'], { stdio: 'inherit' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-shots-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', tmp + '/k', '-out', tmp + '/c', '-days', '2', '-subj', '/CN=prism'], { stdio: 'ignore' });
const article = `<html><head><meta charset="utf-8"><title>Rip out the bike lanes</title><meta property="og:type" content="article"><meta property="og:title" content="Rip out the bike lanes"><meta name="author" content="Dana Ruiz">
<style>body{margin:0;font:19px/1.6 Georgia,serif;color:#222;background:#fff}header{border-bottom:1px solid #eee;padding:18px 40px;font:600 16px system-ui}article{max-width:620px;margin:40px auto;padding:0 30px}h1{font-size:38px;line-height:1.15;margin:0 0 10px}.by{font:14px system-ui;color:#777;margin:14px 0 30px}</style></head>
<body><header>Main Street Notes</header><article class="newsletter-post"><h1>Rip out the bike lanes</h1><div class="by">Dana Ruiz · Jun 12</div>${[
  'Two years ago the city took a lane of parking off Main Street and gave it to bikes. Walk down it today and count the empty windows. The hardware store is gone. The diner is gone. Foot traffic has collapsed.',
  'Every study shows the same thing: when you take away parking, you take away customers. Shoppers drive. They are not going to haul groceries home on a bicycle.',
  'City hall keeps telling us to wait for the data. The data is the papered-over windows. It is time to admit this was a mistake and rip the bike lanes out before we lose what is left of downtown.',
  'Some will say the shops were struggling before. Maybe. But nobody can argue that taking away parking helped them. Call your council member before the June vote and tell them to put the parking back.',
].map((t) => `<p>${t}</p>`).join('')}</article></body></html>`;
https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, (q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(article); }).listen(0, '127.0.0.1', async function () { try { await shoot(this.address().port); process.exit(0); } catch (e) { console.error(e); process.exit(1); } });

async function shoot(site) {
  const b = spawn(process.env.CHROME, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${tmp}/p`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--host-resolver-rules=MAP * 127.0.0.1:${site}, EXCLUDE 127.0.0.1`, '--ignore-certificate-errors', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  process.on('exit', () => b.kill());
  let port; for (let i = 0; i < 80 && !port; i++) { await sleep(100); try { port = fs.readFileSync(tmp + '/p/DevToolsActivePort', 'utf8').split('\n')[0]; } catch {} }
  const J = (p, m = 'GET') => fetch(`http://127.0.0.1:${port}` + p, { method: m }).then((r) => r.json());
  let worker; for (let i = 0; i < 50 && !worker; i++) { await sleep(100); worker = (await J('/json/list')).find((t) => t.type === 'service_worker' && t.url.endsWith('src/worker.js')); }
  async function open(url, width, height) {
    const t = await J('/json/new?about:blank', 'PUT'), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
    let n = 0; const wait = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result); wait.delete(m.id); };
    const c = (method, params = {}) => new Promise((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    await c('Page.enable'); await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    // The menu runs as a tab here, so it's told that the article is the tab in front.
    if (url.startsWith('chrome-extension')) await c('Page.addScriptToEvaluateOnNewDocument', { source: `{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=async()=>{const all=await q({});for(const t of all)if(await chrome.tabs.sendMessage(t.id,{type:'post'}).catch(()=>0))return[t];return[]}}` });
    await c('Page.navigate', { url }); await c('Page.bringToFront'); await sleep(1800);
    return { ev: async (expression) => (await c('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value, png: async () => (await c('Page.captureScreenshot', { format: 'png' })).data };
  }
  const save = (name, data) => { fs.writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64')); console.log(`wrote docs/store/screenshots/${name}.png`); };
  fs.mkdirSync(outDir, { recursive: true });
  const page = await open('https://mainstreetnotes.substack.com/p/rip-out-the-bike-lanes', 1280, 800), shot = await page.png();
  save('1-button', shot);
  const url = `chrome-extension://${new URL(worker.url).host}/src/menu/menu.html`;
  const height = await (await open(url, 300, 600)).ev(`Math.ceil(document.querySelector('main').getBoundingClientRect().height)`);
  const menu = await (await open(url, 300, height)).png();
  const both = await open('about:blank', 1280, 800);
  await both.ev(`document.body.style.margin=0;document.body.innerHTML='<img src="data:image/png;base64,${shot}"><img style="position:absolute;top:10px;right:24px;border-radius:12px;box-shadow:0 6px 30px #0005" src="data:image/png;base64,${menu}">';Promise.all([...document.images].map(i=>i.decode())).then(()=>1)`);
  save('2-menu', await both.png());
}
