import { describe, expect, it } from "vitest";
import { parseAnalysisResult } from "./openai";

describe("parseAnalysisResult", () => {
  it("parses output_text JSON", () => {
    const result = parseAnalysisResult({
      output_text: JSON.stringify({
        summary: "A summary.",
        nuancedTake: "A balanced view.",
        keyClaims: [
          {
            claim: "Claim",
            assessment: "Assessment",
            confidence: "medium",
            sources: [{ title: "Source", url: "https://example.com" }]
          }
        ],
        whatIsSolid: ["Solid"],
        whatIsUncertain: ["Uncertain"],
        missingContext: ["Context"],
        sources: [{ title: "Source", url: "https://example.com" }],
        confidence: "medium"
      })
    });

    expect(result.nuancedTake).toBe("A balanced view.");
    expect(result.sources[0]?.url).toBe("https://example.com");
  });

  it("rejects missing output", () => {
    expect(() => parseAnalysisResult({})).toThrow("no text output");
  });
});
