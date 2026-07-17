import React, { FormEvent, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_SETTINGS, SUPPORTED_SITE_TYPES } from "../shared/defaults";
import type { RuntimeMessage, Settings, SiteType } from "../shared/types";
import "./styles.css";

const labels: Record<SiteType, string> = {
  article: "Articles",
  reddit: "Reddit",
  x: "X / Twitter",
  threads: "Threads",
  truthsocial: "Truth Social"
};

function App(): React.ReactElement {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: "prism:getSettings" } satisfies RuntimeMessage).then((response) => {
      if (response?.ok && response.settings) {
        setSettings(response.settings);
      }
    });
  }, []);

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    await chrome.runtime.sendMessage({ type: "prism:saveSettings", payload: settings } satisfies RuntimeMessage);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2400);
  }

  function toggleSite(siteType: SiteType): void {
    setSettings((current) => {
      const enabled = current.enabledDomains.includes(siteType);
      return {
        ...current,
        enabledDomains: enabled
          ? current.enabledDomains.filter((item) => item !== siteType)
          : [...current.enabledDomains, siteType]
      };
    });
  }

  return (
    <main className="settingsShell">
      <header>
        <p className="eyebrow">Prism</p>
        <h1>Settings</h1>
      </header>

      <form onSubmit={(event) => void save(event)}>
        <section>
          <h2>OpenAI</h2>
          <label>
            API key
            <input
              type="password"
              placeholder="sk-..."
              value={settings.apiKey}
              onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })}
            />
          </label>
          <p className="help">Your key is stored in Chrome local storage and used directly from this extension.</p>
          <label>
            Model
            <input value={settings.model} onChange={(event) => setSettings({ ...settings, model: event.target.value })} />
          </label>
        </section>

        <section>
          <h2>Auto-analysis</h2>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={settings.autoAnalyze}
              onChange={(event) => setSettings({ ...settings, autoAnalyze: event.target.checked })}
            />
            Run automatically on supported pages
          </label>
          <div className="grid">
            <label>
              Daily limit
              <input
                type="number"
                min="0"
                value={settings.dailyLimit}
                onChange={(event) => setSettings({ ...settings, dailyLimit: Number(event.target.value) })}
              />
            </label>
            <label>
              Cache TTL hours
              <input
                type="number"
                min="1"
                value={settings.cacheTtlHours}
                onChange={(event) => setSettings({ ...settings, cacheTtlHours: Number(event.target.value) })}
              />
            </label>
          </div>
        </section>

        <section>
          <h2>Enabled sources</h2>
          <div className="sourceGrid">
            {SUPPORTED_SITE_TYPES.map((siteType) => (
              <label className="checkbox" key={siteType}>
                <input type="checkbox" checked={settings.enabledDomains.includes(siteType)} onChange={() => toggleSite(siteType)} />
                {labels[siteType]}
              </label>
            ))}
          </div>
        </section>

        <footer>
          <button type="submit">Save settings</button>
          {saved && <span>Saved</span>}
        </footer>
      </form>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
