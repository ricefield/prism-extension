// Puts a "Get context" button on the post you've opened. Nothing leaves the page until you click it.
(() => {
  if (globalThis.PrismWatch) return;
  globalThis.PrismWatch = true;
  const GIVE_UP = 40, LABEL = 'Get context'; // ticks to keep looking for a post that hasn't loaded
  // Some sites keep their own buttons in the bottom-right corner, so the fallback spot goes above them.
  const SPOTS = [[/(^|\.)(x|twitter)\.com$/, 'right:20px;bottom:150px'], [/(^|\.)threads\.(com|net)$/, 'right:24px;bottom:104px']];
  const CORNER = SPOTS.find(([re]) => re.test(location.hostname))?.[1] || 'right:20px;bottom:20px';
  const CSS = `:host{all:initial;display:block;margin:10px 0}:host([bar]){display:block;flex:none;align-self:center;margin:0}:host([bar=head]){margin:-3px 0}:host([corner]){position:fixed;${CORNER};margin:0;z-index:2147483647}
button{display:inline-flex;align-items:center;gap:6px;font:600 13px/1.2 system-ui,sans-serif;color:#fff;background:#4b3fae;border:0;border-radius:999px;padding:6px 13px 6px 9px;white-space:nowrap;cursor:pointer}
:host([bar=head]) button{height:26px;padding:0 13px 0 9px}
:host([bar=row]) button{height:32px;font-size:12px;padding:0 12px 0 8px}
button:hover{background:#5a4dd0}button:focus-visible{outline:3px solid #9d92ff;outline-offset:2px}button:disabled{opacity:.7;cursor:default}
:host([corner]) button{box-shadow:0 2px 12px #0004}` + PrismLogo.css;

  let href = '', current = null, found = false, tries = 0, wanted = true, host = null, misses = 0, placed = false;

  function make() {
    host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${CSS}</style><button type="button" title="Opens ChatGPT with this post">${PrismLogo.svg}<span>${LABEL}</span></button>`;
    const button = root.querySelector('button'), label = root.querySelector('span');
    button.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation(); // the post around it may be a link
      if (!e.isTrusted) return; // only a real click, never the page's
      button.disabled = true;
      const ok = await open();
      button.disabled = false;
      label.textContent = ok ? LABEL : 'Couldn’t open. Try again';
    });
  }
  async function open() {
    const post = current && PrismPage.capture(current);
    if (!post) return false;
    try { return !!(await chrome.runtime.sendMessage({ to: 'worker', type: 'open', post }))?.ok; } catch { return false; }
  }

  // Whether the button can really be seen where it was put.
  function fits() {
    const r = host.getBoundingClientRect(), w = host.hasAttribute('bar') ? r.width : 124, b = { left: r.left, right: r.left + w, top: r.top, bottom: r.top + 26 }; // in a bar the host is only as wide as the button
    if (r.height < 20 || !w || r.width < w || b.left < 0 || b.right > innerWidth) return false;
    for (let p = host.parentElement, n = 0; p && p !== document.body && n < 8; p = p.parentElement, n++) {
      const s = getComputedStyle(p), q = p.getBoundingClientRect();
      if (s.visibility === 'hidden' || s.opacity === '0') return false;
      if (/hidden|clip/.test(s.overflow) && (b.bottom > q.bottom + 1 || b.right > q.right + 1)) return false;
    }
    return true;
  }
  // Where an element is really drawn. Reddit wraps some buttons in elements that have no box of their own.
  function drawn(el) {
    const r = el.getBoundingClientRect();
    if (r.width) return r;
    const inner = [...(el.assignedElements?.() || []), ...(el.shadowRoot?.children || []), ...el.children].map(drawn).filter(Boolean);
    return inner.length ? { left: Math.min(...inner.map((q) => q.left)), right: Math.max(...inner.map((q) => q.right)) } : null;
  }
  // In a bar, leaves the same space before the button as the bar leaves between its own last two. Only ever moves it right, so it can't cover them.
  function space() {
    const all = [...host.parentNode.children], [a, b] = all.slice(0, all.indexOf(host)).map(drawn).filter(Boolean).slice(-2);
    if (!b) return;
    const gap = b.left - a.right, now = parseFloat(host.style.marginLeft) || 0;
    if (gap < 0 || gap > 24) return;
    const want = Math.max(0, now + gap - (host.getBoundingClientRect().left - b.right));
    if (Math.abs(want - now) > 0.5) host.style.marginLeft = `${want}px`;
  }
  // Looks for the spot by the post for a few seconds, since pages load in pieces, before settling for the corner.
  function place() {
    if (host?.isConnected && (!host.hasAttribute('bar') || host.getBoundingClientRect().height)) { // a bar can stop drawing its slot
      if (host.getAttribute('bar') === 'row') space(); // the buttons before it can load late
      return;
    }
    if (!host) make();
    host.remove();
    for (const a of ['corner', 'bar', 'style']) host.removeAttribute(a);
    const spots = misses < 6 ? PrismPage.spots(current) : [];
    for (const spot of spots) {
      if (misses < 3 && !spot.bar && current.site === 'Reddit' && document.querySelector('shreddit-post')) break; // its button bar can load late
      if (spot.bar) host.setAttribute('bar', spot.bar); else host.removeAttribute('bar');
      spot.el[spot.how](host);
      if (spot.bar === 'row') space();
      if (fits()) { if (placed) misses++; placed = true; return; } // placed before: the site redrew the post and dropped the button
      host.remove();
      host.removeAttribute('style');
    }
    for (const a of ['bar', 'style']) host.removeAttribute(a);
    if (misses++ < 6) return;
    host.setAttribute('corner', '');
    document.documentElement.append(host);
  }
  function hide() { host?.remove(); host = null; misses = 0; placed = false; }

  function tick() {
    if (!chrome.runtime?.id) { clearInterval(timer); hide(); return; } // the extension was reloaded or removed
    if (location.href !== href) {
      href = location.href;
      const next = PrismPage.identify(href);
      if (next?.key !== current?.key) { current = next; found = false; tries = 0; hide(); }
    }
    if (!current || !wanted || document.visibilityState !== 'visible') return;
    if (!found) { if (tries++ > GIVE_UP) return; found = !!PrismPage.capture(current); }
    if (found) place();
  }
  const timer = setInterval(tick, 500);

  chrome.storage.local.get('button').then((s) => { wanted = s.button !== false; if (!wanted) hide(); });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.button) { wanted = c.button.newValue !== false; if (wanted) tick(); else hide(); } });
  chrome.runtime.onMessage.addListener((m, sender, reply) => { // the toolbar menu asks what's on screen
    if (sender.id !== chrome.runtime.id || m?.type !== 'post') return;
    const w = PrismPage.identify(location.href);
    reply({ post: w && PrismPage.capture(w) });
  });
  tick();
})();
