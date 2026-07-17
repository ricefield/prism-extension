// Options page logic. Mirrors DEFAULT_SETTINGS in background/cache.js.

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const DEFAULTS = {
    apiKey: '',
    triageModel: 'claude-haiku-4-5-20251001',
    analysisModel: 'claude-sonnet-4-6',
    maxSearches: 8,
    dailyBudget: 25,
    cacheTtlDays: 7,
    dwellMs: 3500,
    sites: { twitter: true, reddit: true, threads: true, truthsocial: true, news: true },
    extraNewsDomains: []
  };

  let extraDomains = [];

  function setModelSelect(selectEl, customEl, value) {
    const known = [...selectEl.options].some((o) => o.value === value);
    if (known && value !== 'custom') {
      selectEl.value = value;
      customEl.hidden = true;
    } else {
      selectEl.value = 'custom';
      customEl.hidden = false;
      customEl.value = value;
    }
  }

  function getModelValue(selectEl, customEl, fallback) {
    if (selectEl.value === 'custom') return customEl.value.trim() || fallback;
    return selectEl.value;
  }

  function renderDomains() {
    const ul = $('extra-domains');
    ul.innerHTML = '';
    for (const d of extraDomains) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = d;
      const btn = document.createElement('button');
      btn.textContent = 'Remove';
      btn.addEventListener('click', () => {
        extraDomains = extraDomains.filter((x) => x !== d);
        renderDomains();
      });
      li.append(span, btn);
      ul.appendChild(li);
    }
    if (!extraDomains.length) {
      const li = document.createElement('li');
      li.textContent = 'No custom sites added.';
      li.style.color = 'var(--ink-soft)';
      li.style.fontFamily = 'inherit';
      ul.appendChild(li);
    }
  }

  async function load() {
    const { settings } = await chrome.storage.local.get('settings');
    const s = { ...DEFAULTS, ...(settings || {}), sites: { ...DEFAULTS.sites, ...(settings?.sites || {}) } };

    $('api-key').value = s.apiKey;
    setModelSelect($('triage-model'), $('triage-model-custom'), s.triageModel);
    setModelSelect($('analysis-model'), $('analysis-model-custom'), s.analysisModel);
    $('daily-budget').value = s.dailyBudget;
    $('dwell').value = (s.dwellMs / 1000).toFixed(1);
    $('max-searches').value = s.maxSearches;
    $('cache-ttl').value = s.cacheTtlDays;
    $('site-twitter').checked = s.sites.twitter;
    $('site-reddit').checked = s.sites.reddit;
    $('site-threads').checked = s.sites.threads;
    $('site-truthsocial').checked = s.sites.truthsocial;
    $('site-news').checked = s.sites.news;
    extraDomains = [...(s.extraNewsDomains || [])];
    renderDomains();

    const { remaining } = await chrome.runtime.sendMessage({ type: 'prism-budget-remaining' }).catch(() => ({ remaining: null }));
    if (typeof remaining === 'number') {
      $('budget-status').textContent = `(${remaining} left today)`;
    }
  }

  async function save() {
    const settings = {
      apiKey: $('api-key').value.trim(),
      triageModel: getModelValue($('triage-model'), $('triage-model-custom'), DEFAULTS.triageModel),
      analysisModel: getModelValue($('analysis-model'), $('analysis-model-custom'), DEFAULTS.analysisModel),
      dailyBudget: Math.max(1, parseInt($('daily-budget').value, 10) || DEFAULTS.dailyBudget),
      dwellMs: Math.max(0, Math.round(parseFloat($('dwell').value) * 1000) || DEFAULTS.dwellMs),
      maxSearches: Math.max(1, parseInt($('max-searches').value, 10) || DEFAULTS.maxSearches),
      cacheTtlDays: Math.max(1, parseInt($('cache-ttl').value, 10) || DEFAULTS.cacheTtlDays),
      sites: {
        twitter: $('site-twitter').checked,
        reddit: $('site-reddit').checked,
        threads: $('site-threads').checked,
        truthsocial: $('site-truthsocial').checked,
        news: $('site-news').checked
      },
      extraNewsDomains: extraDomains
    };
    await chrome.storage.local.set({ settings });
    await chrome.runtime.sendMessage({ type: 'prism-register-news-sites' }).catch(() => {});
    $('saved').hidden = false;
    setTimeout(() => { $('saved').hidden = true; }, 2000);
  }

  async function addDomain() {
    let raw = $('new-domain').value.trim().toLowerCase();
    if (!raw) return;
    // Accept full URLs or bare domains
    try { raw = new URL(raw.includes('://') ? raw : 'https://' + raw).hostname; } catch (_) { return; }
    raw = raw.replace(/^www\./, '');
    if (extraDomains.includes(raw)) return;

    // Chrome requires the permission request to come from a user gesture — this click qualifies.
    const granted = await chrome.permissions.request({
      origins: [`https://${raw}/*`, `https://*.${raw}/*`]
    }).catch(() => false);

    if (!granted) {
      alert('Prism needs permission for that site to read articles on it.');
      return;
    }
    extraDomains.push(raw);
    $('new-domain').value = '';
    renderDomains();
  }

  $('save').addEventListener('click', save);
  $('add-domain').addEventListener('click', addDomain);
  $('new-domain').addEventListener('keydown', (e) => { if (e.key === 'Enter') addDomain(); });

  $('triage-model').addEventListener('change', () => {
    $('triage-model-custom').hidden = $('triage-model').value !== 'custom';
  });
  $('analysis-model').addEventListener('change', () => {
    $('analysis-model-custom').hidden = $('analysis-model').value !== 'custom';
  });

  $('clear-cache').addEventListener('click', async () => {
    const all = await chrome.storage.local.get(null);
    const keys = Object.keys(all).filter((k) => k.startsWith('cache:'));
    if (keys.length) await chrome.storage.local.remove(keys);
    $('cache-cleared').hidden = false;
    setTimeout(() => { $('cache-cleared').hidden = true; }, 2000);
  });

  load();
})();
