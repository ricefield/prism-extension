// Watches for a post you've stayed on, hands it to the engine, and shows the pill.
(() => {
  if (globalThis.PrismWatch) return;
  globalThis.PrismWatch = true;
  const DWELL = 4000, GIVE_UP = 20000;
  let href = '', current = null, since = 0, sent = false, host = null;
  const tell = (m) => { try { chrome.runtime.sendMessage(m).catch(() => {}); } catch { clearInterval(timer); hide(); } }; // the extension was reloaded

  function tick() {
    if (location.href !== href) {
      href = location.href;
      const next = PrismPage.identify(href);
      if (next?.key !== current?.key) { current = next; since = 0; sent = false; hide(); tell({ to: 'worker', type: 'here', key: next?.key || null }); }
    }
    if (!current || sent) return;
    if (document.visibilityState !== 'visible') return;
    since += 500;
    if (since < DWELL) return;
    const post = PrismPage.capture(current);
    if (post) { sent = true; tell({ to: 'worker', type: 'seen', post }); } else if (since > GIVE_UP) sent = true;
  }
  const timer = setInterval(tick, 500);

  const LABEL = { flagged: 'Prism: click for context', running: 'Prism is reading…', done: 'Prism has context', failed: 'Prism' };
  function show(status) {
    if (!LABEL[status]) return hide();
    if (!host) {
      host = document.createElement('div');
      const root = host.attachShadow({ mode: 'closed' });
      root.innerHTML = '<style>:host{all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647}button{font:600 13px system-ui;color:#fff;background:#4b3fae;border:0;border-radius:999px;padding:10px 16px;box-shadow:0 2px 12px #0004;cursor:pointer}button:focus-visible{outline:3px solid #fff}button.run{background:#6b6b7b}</style><button type="button"></button>';
      host.button = root.querySelector('button');
      host.button.addEventListener('click', (e) => { if (e.isTrusted) tell({ to: 'worker', type: 'open', key: current?.key }); }); // only a real click, never the page's
      document.documentElement.append(host);
    }
    host.button.textContent = LABEL[status];
    host.button.className = status === 'running' ? 'run' : '';
  }
  function hide() { host?.remove(); host = null; }
  chrome.runtime.onMessage.addListener((m, sender) => {
    if (sender.id === chrome.runtime.id && m?.type === 'recapture') { since = DWELL; sent = false; tick(); return; }
    if (sender.id === chrome.runtime.id && m?.type === 'status' && current && m.key === current.key) show(m.status);
  });
  tick();
})();
