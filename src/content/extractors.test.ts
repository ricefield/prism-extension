import { describe, expect, it } from "vitest";
import { extractLikelyClaims, extractPageContent } from "./extractors";

describe("extractLikelyClaims", () => {
  it("prefers specific factual sentences", () => {
    const claims = extractLikelyClaims(
      "This is short. Officials said the policy increased costs by 12% in 2025 and should be reviewed by Congress. Another vague line follows."
    );
    expect(claims[0]).toContain("increased costs");
  });
});

describe("extractPageContent", () => {
  it("extracts a generic article", () => {
    document.body.innerHTML = `
      <article>
        <h1>Article title</h1>
        <p>Officials said the policy increased costs by 12% in 2025 and should be reviewed by Congress.</p>
        <p>The report claims that the court decision will change how agencies write rules across the government.</p>
        <p>Analysts said the issue is complicated because state and federal rules interact in different ways.</p>
        <p>Supporters argue the policy protects consumers, while critics say it creates costs for small companies.</p>
      </article>
    `;
    document.title = "Article title";

    const result = extractPageContent(document, "https://example.com/news/story");
    expect(result?.siteType).toBe("article");
    expect(result?.claims.length).toBeGreaterThan(0);
  });

  it("extracts an X post", () => {
    document.body.innerHTML = `
      <article data-testid="tweet">
        <div data-testid="tweetText">
          Officials said the policy increased costs by 12% in 2025 and should be reviewed by Congress.
          The report claims that the court decision will change how agencies write rules across the government.
          Analysts said the issue is complicated because state and federal rules interact in different ways.
          Supporters argue the policy protects consumers, while critics say it creates costs for small companies.
        </div>
      </article>
    `;

    const result = extractPageContent(document, "https://x.com/user/status/1");
    expect(result?.siteType).toBe("x");
  });
});
