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
      if (next?.key !== current?.key) { current = next; since = 0; sent = false; status = null; hide(); tell({ to: 'worker', type: 'here', key: next?.key || null }); }
    }
    if (!current || sent) return;
    if (document.visibilityState !== 'visible') return;
    since += 500;
    if (since < DWELL) return;
    const post = PrismPage.capture(current);
    if (post) { sent = true; tell({ to: 'worker', type: 'seen', post }); } else if (since > GIVE_UP) sent = true;
  }
  const timer = setInterval(tick, 500);

  // Where the pill sits. Some sites keep their own buttons in the bottom-right corner, so it goes above them.
  const SPOTS = [[/(^|\.)(x|twitter)\.com$/, 'right:20px;bottom:150px'], [/(^|\.)threads\.(com|net)$/, 'right:24px;bottom:104px']];
  const SPOT = SPOTS.find(([re]) => re.test(location.hostname))?.[1] || 'right:20px;bottom:20px';
  const LABEL = { flagged: 'Prism may have additional context', running: 'Prism is reading…', done: 'Prism has additional context', failed: 'Prism couldn’t finish' };
  const CSS = `:host{all:initial;position:fixed;${SPOT};z-index:2147483647}
button{display:flex;align-items:center;gap:8px;font:600 13px/1.2 system-ui,sans-serif;color:#fff;background:#4b3fae;border:0;border-radius:999px;padding:9px 16px 9px 11px;box-shadow:0 2px 12px #0004;cursor:pointer;transition:transform .15s,box-shadow .15s}
button:hover{transform:translateY(-1px);box-shadow:0 4px 16px #0005}button:focus-visible{outline:3px solid #fff;outline-offset:2px}
button.done{background:linear-gradient(#5446c4,#4b3fae);animation:arrive .45s ease-out both,glow 2.4s ease-out .5s 2}
button.failed{background:#55535f}.prism-logo{width:26px;height:20px}
@keyframes arrive{from{opacity:0;transform:translateY(10px)}}@keyframes glow{0%{box-shadow:0 2px 12px #0004,0 0 0 0 #8b5cf6aa}70%{box-shadow:0 2px 12px #0004,0 0 0 10px #8b5cf600}100%{box-shadow:0 2px 12px #0004}}
@media(prefers-reduced-motion:reduce){button{animation:none!important;transition:none}}` + PrismLogo.css;
  let status = null, panel = { key: null, at: 0 };
  const panelShows = () => current && panel.key === current.key && Date.now() - panel.at < 5000; // the panel says so every 2 seconds while it's open
  function render() {
    const label = LABEL[status];
    if (!label) return hide();
    if (!host) {
      host = document.createElement('div');
      const root = host.attachShadow({ mode: 'closed' });
      root.innerHTML = `<style>${CSS}</style><button type="button">${PrismLogo.svg}<span></span></button>`;
      host.button = root.querySelector('button');
      host.logo = root.querySelector('svg');
      host.button.addEventListener('click', (e) => { if (e.isTrusted) tell({ to: 'worker', type: 'open', key: current?.key }); }); // only a real click, never the page's
      document.documentElement.append(host);
    }
    if (host.status !== status) {
      host.status = status;
      host.button.querySelector('span').textContent = label;
      host.button.className = status;
      host.logo.setAttribute('class', 'prism-logo' + (status === 'running' ? ' busy' : status === 'done' ? ' once' : ''));
    }
    const display = panelShows() ? 'none' : '';
    if (host.style.display !== display) host.style.display = display;
  }
  function show(s) { status = s; render(); }
  function hide() { host?.remove(); host = null; }
  setInterval(() => { if (host) render(); }, 1000); // brings the pill back once the panel closes
  chrome.runtime.onMessage.addListener((m, sender) => {
    if (sender.id !== chrome.runtime.id) return;
    if (m?.type === 'recapture') { since = DWELL; sent = false; tick(); return; }
    if (m?.type === 'status' && current && m.key === current.key) show(m.status);
    if (m?.type === 'panel') { panel = { key: m.key, at: m.open ? Date.now() : 0 }; if (host) render(); }
  });
  tick();
})();
