// Side panel: subscribes to the service worker's per-tab state and renders it.
// Tracks the active tab of its own window so each window's panel shows the right analysis.

(function () {
  'use strict';

  let currentTabId = null;
  let streamBuffer = '';
  const port = chrome.runtime.connect({ name: 'prism-panel' });

  const $ = (id) => document.getElementById(id);
  const sections = ['state-idle', 'state-waiting', 'state-working', 'state-skipped', 'state-budget', 'state-nokey', 'state-error', 'state-result'];

  function show(id) {
    for (const s of sections) $(s).hidden = s !== id;
  }

  function setBar(mode) {
    $('refraction-bar').dataset.mode = mode;
  }

  // ---------- Markdown rendering (small, purpose-built for the skill's output format) ----------

  const escapeHtml = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function inline(md) {
    let out = escapeHtml(md);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return out;
  }

  function renderMarkdown(md) {
    // Defensive: discard leading text before the first header ONLY if it looks like
    // process narration ("Let me verify...", "I'll analyze..."). A headerless opening
    // take must survive — stripping it would delete the most valuable content.
    const firstHeader = md.search(/^##\s/m);
    if (firstHeader > 0) {
      const pre = md.slice(0, firstHeader);
      const looksLikeNarration = /\b(let me|I'?ll|I will|I have enough|I found|I'?ve|I need to|searching for|let'?s verify|verify (them|these|this))\b/i.test(pre);
      if (looksLikeNarration) md = md.slice(firstHeader);
    }

    const lines = md.split('\n');
    const html = [];
    let list = null; // 'ul' | 'ol' | null
    let para = [];
    let h2Count = 0;

    const flushPara = () => {
      if (para.length) {
        html.push('<p>' + inline(para.join(' ')) + '</p>');
        para = [];
      }
    };
    const closeList = () => {
      if (list) { html.push(`</${list}>`); list = null; }
    };

    for (const raw of lines) {
      const line = raw.trimEnd();

      if (/^##\s+/.test(line)) {
        flushPara(); closeList();
        const band = Math.min(h2Count, 4);
        html.push(`<h2 data-band="${band}">${inline(line.replace(/^##\s+/, ''))}</h2>`);
        h2Count++;
      } else if (/^###\s+/.test(line)) {
        flushPara(); closeList();
        html.push(`<h3>${inline(line.replace(/^###\s+/, ''))}</h3>`);
      } else if (/^\s*[-*]\s+/.test(line)) {
        flushPara();
        if (list !== 'ul') { closeList(); html.push('<ul>'); list = 'ul'; }
        html.push('<li>' + inline(line.replace(/^\s*[-*]\s+/, '')) + '</li>');
      } else if (/^\s*\d+\.\s+/.test(line)) {
        flushPara();
        if (list !== 'ol') { closeList(); html.push('<ol>'); list = 'ol'; }
        html.push('<li>' + inline(line.replace(/^\s*\d+\.\s+/, '')) + '</li>');
      } else if (line.trim() === '') {
        flushPara(); closeList();
      } else {
        closeList();
        para.push(line.trim());
      }
    }
    flushPara(); closeList();
    return html.join('\n');
  }

  // ---------- State rendering ----------

  function renderMeta(meta) {
    if (!meta) { $('result-meta').innerHTML = ''; return; }
    const who = meta.author || meta.site || '';
    const what = meta.title || meta.excerpt || '';
    $('result-meta').innerHTML =
      (who ? `<span class="who">${escapeHtml(who)}</span> · ` : '') +
      `${escapeHtml(meta.site || '')}<br>` +
      (what ? escapeHtml(what.length > 110 ? what.slice(0, 110) + '…' : what) : '');
  }

  function render(state) {
    $('reanalyze').hidden = !(state.status === 'done' || state.status === 'error' || state.status === 'skipped');

    switch (state.status) {
      case 'waiting':
        setBar('idle'); show('state-waiting'); break;

      case 'extracting':
      case 'triaging':
      case 'analyzing': {
        setBar('working'); show('state-working');
        const titles = {
          extracting: 'Reading the post…',
          triaging: 'Checking whether there\u2019s anything to refract…',
          analyzing: 'Refracting…'
        };
        $('working-title').textContent = titles[state.status];
        $('working-detail').textContent = state.progress || (state.status === 'analyzing' ? 'Verifying claims against sources. This can take a minute.' : '');
        $('search-log').innerHTML = (state.searches || [])
          .map((q) => `<li>${escapeHtml(q)}</li>`).join('');

        // If analysis is already streaming, show the partial text instead of the spinner state
        if (state.status === 'analyzing' && (state.markdown || streamBuffer)) {
          streamBuffer = state.markdown || streamBuffer;
          show('state-result');
          renderMeta(state.meta);
          const el = $('analysis');
          el.classList.add('streaming');
          el.innerHTML = renderMarkdown(streamBuffer);
          $('result-footer').textContent = '';
        }
        break;
      }

      case 'skipped':
        setBar('idle'); show('state-skipped');
        $('skipped-reason').textContent = state.reason ? `Triage: ${state.reason}` : 'Triage found no contestable claims in this post.';
        break;

      case 'budget':
        setBar('idle'); show('state-budget'); break;

      case 'nokey':
        setBar('error'); show('state-nokey'); break;

      case 'error':
        setBar('error'); show('state-error');
        $('error-detail').textContent = state.error || 'Unknown error.';
        break;

      case 'done': {
        setBar('done'); show('state-result');
        streamBuffer = state.markdown || '';
        renderMeta(state.meta);
        const el = $('analysis');
        el.classList.remove('streaming');
        el.innerHTML = renderMarkdown(streamBuffer);
        const bits = [];
        if (state.searches?.length) bits.push(`${state.searches.length} web search${state.searches.length === 1 ? '' : 'es'}`);
        bits.push(state.cached ? 'cached result' : 'fresh analysis');
        $('result-footer').textContent = bits.join(' · ') + ' · Prism is a lens, not an oracle — check the sources.';
        break;
      }

      default:
        setBar('idle'); show('state-idle');
    }
  }

  // ---------- Worker messaging ----------

  port.onMessage.addListener((msg) => {
    if (msg.tabId !== currentTabId) return;
    if (msg.type === 'state') {
      if (msg.state.status !== 'analyzing') streamBuffer = msg.state.markdown || '';
      render(msg.state);
    } else if (msg.type === 'delta') {
      streamBuffer += msg.chunk;
      show('state-result');
      const el = $('analysis');
      el.classList.add('streaming');
      el.innerHTML = renderMarkdown(streamBuffer);
    } else if (msg.type === 'reset') {
      streamBuffer = '';
      $('analysis').innerHTML = '';
    } else if (msg.type === 'search') {
      const li = document.createElement('li');
      li.textContent = msg.query;
      $('search-log').appendChild(li);
    }
  });

  async function switchToTab(tabId) {
    currentTabId = tabId;
    streamBuffer = '';
    port.postMessage({ type: 'subscribe', tabId });
  }

  async function init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) switchToTab(tab.id);

    chrome.tabs.onActivated.addListener(({ tabId }) => switchToTab(tabId));
    chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
      if (tabId === currentTabId && changeInfo.status === 'loading') {
        streamBuffer = '';
      }
    });
  }

  // ---------- Buttons ----------

  async function sendAction(type) {
    try {
      const response = await chrome.runtime.sendMessage({ type, tabId: currentTabId });
      if (response?.ok === false) {
        render({ status: 'error', error: response.error || 'Prism could not complete that action.' });
        return false;
      }
      return true;
    } catch (err) {
      render({ status: 'error', error: err?.message || 'Prism could not reach the background worker.' });
      return false;
    }
  }

  const analyzeNow = () => sendAction('prism-analyze-now');
  $('analyze-anyway').addEventListener('click', analyzeNow);
  $('analyze-over-budget').addEventListener('click', analyzeNow);
  $('retry').addEventListener('click', analyzeNow);
  $('reanalyze').addEventListener('click', async () => {
    const button = $('reanalyze');
    button.disabled = true;
    button.textContent = 'Re-analyzing…';
    try {
      await sendAction('prism-reanalyze');
    } finally {
      button.disabled = false;
      button.textContent = 'Re-analyze';
    }
  });
  $('open-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('go-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());

  init();
})();
