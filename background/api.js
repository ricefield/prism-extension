// Anthropic API client for the service worker.
// Two entry points: runTriage (cheap, blocking, JSON) and runAnalysis (streaming, web search enabled).

import { TRIAGE_SYSTEM_PROMPT, ANALYSIS_SYSTEM_PROMPT, buildContentMessage } from './prompts.js';

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';

function headers(apiKey) {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': API_VERSION,
    'anthropic-dangerous-direct-browser-access': 'true'
  };
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function throwApiError(response) {
  let detail = '';
  try {
    const body = await response.json();
    detail = body?.error?.message || '';
  } catch (_) { /* ignore */ }
  if (response.status === 401) throw new ApiError('Invalid API key. Check Prism settings.', 401);
  if (response.status === 429) throw new ApiError('Rate limited by the API. Try again shortly.', 429);
  throw new ApiError(detail || `API error (${response.status})`, response.status);
}

/**
 * Stage 1: triage. Returns { worth_analyzing: boolean, reason: string }.
 * Fails open only in structure (a malformed reply is treated as "skip" —
 * an unparseable triage should never silently burn an analysis).
 */
export async function runTriage(extracted, settings) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: headers(settings.apiKey),
    body: JSON.stringify({
      model: settings.triageModel,
      max_tokens: 200,
      system: TRIAGE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildContentMessage(extracted) }]
    })
  });
  if (!response.ok) await throwApiError(response);

  const data = await response.json();
  const text = (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  try {
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    return {
      worth_analyzing: Boolean(parsed.worth_analyzing),
      reason: String(parsed.reason || '')
    };
  } catch (_) {
    return { worth_analyzing: false, reason: 'Triage response could not be parsed; skipped.' };
  }
}

/**
 * Stage 2: full Prism analysis, streamed.
 * Callbacks: onDelta(textChunk), onSearch(query), onDone(fullText), onError(err).
 * Returns the full text; throws on failure.
 */
export async function runAnalysis(extracted, settings, callbacks = {}) {
  const { onDelta, onSearch } = callbacks;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: headers(settings.apiKey),
    body: JSON.stringify({
      model: settings.analysisModel,
      max_tokens: 4000,
      stream: true,
      system: ANALYSIS_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildContentMessage(extracted) }],
      tools: [
        {
          type: 'web_search_20250305',
          name: 'web_search',
          max_uses: Number(settings.maxSearches) || 8
        }
      ]
    })
  });
  if (!response.ok) await throwApiError(response);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  // Track block types by index so we know which deltas are visible text
  const blockTypes = {};
  let currentSearchInput = '';
  let currentSearchIndex = -1;

  const handleEvent = (eventData) => {
    let event;
    try {
      event = JSON.parse(eventData);
    } catch (_) {
      return;
    }

    if (event.type === 'content_block_start') {
      blockTypes[event.index] = event.content_block?.type;
      if (event.content_block?.type === 'server_tool_use' && event.content_block?.name === 'web_search') {
        currentSearchIndex = event.index;
        currentSearchInput = '';
      }
    } else if (event.type === 'content_block_delta') {
      const delta = event.delta || {};
      if (delta.type === 'text_delta' && blockTypes[event.index] === 'text') {
        fullText += delta.text;
        if (onDelta) onDelta(delta.text);
      } else if (delta.type === 'input_json_delta' && event.index === currentSearchIndex) {
        currentSearchInput += delta.partial_json || '';
      }
    } else if (event.type === 'content_block_stop') {
      if (event.index === currentSearchIndex && onSearch) {
        try {
          const input = JSON.parse(currentSearchInput || '{}');
          if (input.query) onSearch(input.query);
        } catch (_) { /* partial json, ignore */ }
        currentSearchIndex = -1;
      }
    } else if (event.type === 'error') {
      throw new ApiError(event.error?.message || 'Stream error', 0);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE frames are separated by double newlines; each frame has "data: {...}" lines
    const frames = buffer.split('\n\n');
    buffer = frames.pop(); // keep the incomplete tail
    for (const frame of frames) {
      for (const line of frame.split('\n')) {
        if (line.startsWith('data: ')) handleEvent(line.slice(6));
      }
    }
  }

  return fullText;
}
