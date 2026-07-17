import type { AnalysisResult, ExtractedContent, SourceCitation } from "../shared/types";

export class OpenAIRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = "OpenAIRequestError";
  }
}

const sourceSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "url", "snippet"],
  properties: {
    title: { type: "string" },
    url: { type: "string" },
    snippet: { type: "string" }
  }
};

const analysisSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "nuancedTake",
    "keyClaims",
    "whatIsSolid",
    "whatIsUncertain",
    "missingContext",
    "sources",
    "confidence"
  ],
  properties: {
    summary: { type: "string" },
    nuancedTake: { type: "string" },
    keyClaims: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["claim", "assessment", "confidence", "sources"],
        properties: {
          claim: { type: "string" },
          assessment: { type: "string" },
          confidence: { enum: ["low", "medium", "high"] },
          sources: { type: "array", items: sourceSchema }
        }
      }
    },
    whatIsSolid: { type: "array", items: { type: "string" } },
    whatIsUncertain: { type: "array", items: { type: "string" } },
    missingContext: { type: "array", items: { type: "string" } },
    sources: { type: "array", items: sourceSchema },
    confidence: { enum: ["low", "medium", "high"] }
  }
};

export async function analyzeWithOpenAI(input: {
  apiKey: string;
  model: string;
  content: ExtractedContent;
}): Promise<AnalysisResult> {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: input.model,
      tools: [{ type: "web_search", search_context_size: "low" }],
      text: {
        format: {
          type: "json_schema",
          name: "prism_analysis",
          strict: true,
          schema: analysisSchema
        }
      },
      input: [
        {
          role: "system",
          content:
            "You are Prism, a careful neutral analysis assistant. Your job is to reduce reactivity, not to create false balance. Verify claims with web search where possible, cite sources, and clearly separate what is well supported from what is uncertain. If the evidence is thin, say so plainly."
        },
        {
          role: "user",
          content: buildUserPrompt(input.content)
        }
      ]
    })
  });

  if (!response.ok) {
    const message = await safeErrorMessage(response);
    throw new OpenAIRequestError(message, response.status);
  }

  const body = await response.json();
  return parseAnalysisResult(body);
}

export function parseAnalysisResult(body: unknown): AnalysisResult {
  const text = extractOutputText(body);
  if (!text) {
    throw new OpenAIRequestError("OpenAI returned no text output.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new OpenAIRequestError("OpenAI returned malformed JSON.");
    }
    parsed = JSON.parse(jsonMatch[0]);
  }

  return normalizeAnalysisResult(parsed);
}

function buildUserPrompt(content: ExtractedContent): string {
  return [
    `Page URL: ${content.url}`,
    `Page title: ${content.title}`,
    `Site type: ${content.siteType}`,
    "",
    "Locally extracted likely claims:",
    ...content.claims.map((claim, index) => `${index + 1}. ${claim}`),
    "",
    "Extracted page text:",
    truncateText(content.text, 12000),
    "",
    "Return only JSON that matches the requested schema. Include citations for factual assessments. Do not label something false unless the cited evidence supports that conclusion."
  ].join("\n");
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength)}\n\n[Text truncated for length]`;
}

function extractOutputText(body: unknown): string {
  if (isRecord(body) && typeof body.output_text === "string") {
    return body.output_text;
  }

  if (!isRecord(body) || !Array.isArray(body.output)) {
    return "";
  }

  return body.output
    .flatMap((item) => (isRecord(item) && Array.isArray(item.content) ? item.content : []))
    .map((content) => {
      if (!isRecord(content)) {
        return "";
      }
      if (typeof content.text === "string") {
        return content.text;
      }
      if (typeof content.output_text === "string") {
        return content.output_text;
      }
      return "";
    })
    .join("");
}

function normalizeAnalysisResult(value: unknown): AnalysisResult {
  if (!isRecord(value)) {
    throw new OpenAIRequestError("Analysis result was not an object.");
  }

  const sources = normalizeSources(value.sources);
  return {
    summary: stringValue(value.summary),
    nuancedTake: stringValue(value.nuancedTake),
    keyClaims: Array.isArray(value.keyClaims)
      ? value.keyClaims.map((claim) => {
          const record = isRecord(claim) ? claim : {};
          return {
            claim: stringValue(record.claim),
            assessment: stringValue(record.assessment),
            confidence: confidenceValue(record.confidence),
            sources: normalizeSources(record.sources)
          };
        })
      : [],
    whatIsSolid: stringArray(value.whatIsSolid),
    whatIsUncertain: stringArray(value.whatIsUncertain),
    missingContext: stringArray(value.missingContext),
    sources,
    confidence: confidenceValue(value.confidence)
  };
}

function normalizeSources(value: unknown): SourceCitation[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sources: SourceCitation[] = [];
  for (const source of value) {
    if (!isRecord(source)) {
      continue;
    }
    const url = stringValue(source.url);
    if (!url) {
      continue;
    }

    const normalized: SourceCitation = {
      title: stringValue(source.title) || url,
      url
    };
    const snippet = stringValue(source.snippet);
    if (snippet) {
      normalized.snippet = snippet;
    }
    sources.push(normalized);
  }

  return sources;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => stringValue(item)).filter(Boolean) : [];
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function confidenceValue(value: unknown): "low" | "medium" | "high" {
  return value === "low" || value === "medium" || value === "high" ? value : "low";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function safeErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (isRecord(body.error) && typeof body.error.message === "string") {
      return body.error.message;
    }
  } catch {
    // Fall through to status text.
  }

  return response.statusText || `OpenAI request failed with status ${response.status}`;
}
