import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { AnalysisState, RuntimeMessage } from "../shared/types";
import "./styles.css";

function App(): React.ReactElement {
  const [state, setState] = useState<AnalysisState>({ status: "empty", updatedAt: Date.now() });
  const tabIdRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    void loadState();

    const listener = (message: RuntimeMessage) => {
      if (message.type === "prism:stateUpdated") {
        const { tabId, state: nextState } = message.payload;
        if (tabIdRef.current === tabId) {
          setState(nextState);
        }
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  async function loadState(): Promise<void> {
    const response = await chrome.runtime.sendMessage({ type: "prism:getActiveState" } satisfies RuntimeMessage);
    if (response?.ok && response.state) {
      tabIdRef.current = response.tabId;
      setState(response.state);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Prism</p>
          <h1>{state.title || "Context while you read"}</h1>
        </div>
        <button className="iconButton" title="Refresh state" onClick={() => void loadState()}>
          ↻
        </button>
      </header>

      <StatusBlock state={state} />
    </main>
  );
}

function StatusBlock({ state }: { state: AnalysisState }): React.ReactElement {
  if (state.status === "empty") {
    return <EmptyState text="Open a supported article or social post. Prism will analyze it automatically." />;
  }

  if (state.status === "unsupported") {
    return <EmptyState text={state.error || "This page is not enabled for automatic analysis."} />;
  }

  if (state.status === "missing_key") {
    return (
      <section className="notice">
        <h2>Add your OpenAI key</h2>
        <p>Prism stores your user-provided key in Chrome local storage and sends page text directly to OpenAI for analysis.</p>
        <button className="primaryButton" onClick={() => chrome.runtime.sendMessage({ type: "prism:openOptions" } satisfies RuntimeMessage)}>
          Open settings
        </button>
      </section>
    );
  }

  if (state.status === "loading") {
    return (
      <section className="notice">
        <div className="spinner" />
        <h2>Checking claims</h2>
        <p>Looking for useful context and citation-backed evidence.</p>
      </section>
    );
  }

  if (state.status === "limit_reached" || state.status === "error") {
    return (
      <section className="notice danger">
        <h2>{state.status === "limit_reached" ? "Daily limit reached" : "Analysis failed"}</h2>
        <p>{state.error || "Something went wrong while analyzing this page."}</p>
      </section>
    );
  }

  if (!state.result) {
    return <EmptyState text="No analysis is available for this page yet." />;
  }

  const result = state.result;

  return (
    <article className="analysis">
      <div className="meta">
        <span>{state.siteType}</span>
        <span>{state.cacheHit ? "Cached" : "Fresh"}</span>
        <span>{result.confidence} confidence</span>
      </div>

      <section>
        <h2>Nuanced take</h2>
        <p className="lead">{result.nuancedTake}</p>
      </section>

      <section>
        <h2>Summary</h2>
        <p>{result.summary}</p>
      </section>

      {result.keyClaims.length > 0 && (
        <section>
          <h2>Key claims</h2>
          <div className="claimList">
            {result.keyClaims.map((claim, index) => (
              <div className="claim" key={`${claim.claim}-${index}`}>
                <strong>{claim.claim}</strong>
                <p>{claim.assessment}</p>
                <span>{claim.confidence} confidence</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <BulletSection title="What seems solid" items={result.whatIsSolid} />
      <BulletSection title="What is uncertain" items={result.whatIsUncertain} />
      <BulletSection title="Missing context" items={result.missingContext} />

      {result.sources.length > 0 && (
        <section>
          <h2>Sources</h2>
          <div className="sourceList">
            {result.sources.map((source) => (
              <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>
                <span>{source.title}</span>
                {source.snippet && <small>{source.snippet}</small>}
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

function BulletSection({ title, items }: { title: string; items: string[] }): React.ReactElement | null {
  if (items.length === 0) {
    return null;
  }

  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function EmptyState({ text }: { text: string }): React.ReactElement {
  return (
    <section className="notice">
      <h2>No analysis yet</h2>
      <p>{text}</p>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
