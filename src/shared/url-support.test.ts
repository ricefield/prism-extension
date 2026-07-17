import { describe, expect, it } from "vitest";
import { classifyUrl, isEnabledSite } from "./url-support";

describe("classifyUrl", () => {
  it("classifies supported social domains", () => {
    expect(classifyUrl("https://reddit.com/r/news/comments/abc").siteType).toBe("reddit");
    expect(classifyUrl("https://x.com/user/status/1").siteType).toBe("x");
    expect(classifyUrl("https://threads.net/@user/post/1").siteType).toBe("threads");
    expect(classifyUrl("https://truthsocial.com/@user/posts/1").siteType).toBe("truthsocial");
  });

  it("defaults ordinary web pages to articles", () => {
    expect(classifyUrl("https://example.com/story").siteType).toBe("article");
  });

  it("rejects non-http pages and sensitive pages", () => {
    expect(classifyUrl("chrome://extensions").supported).toBe(false);
    expect(classifyUrl("https://accounts.google.com/signin").supported).toBe(false);
  });
});

describe("isEnabledSite", () => {
  it("checks configured source toggles", () => {
    expect(isEnabledSite("reddit", ["article", "reddit"])).toBe(true);
    expect(isEnabledSite("x", ["article", "reddit"])).toBe(false);
  });
});
