import { MIN_EXTRACTED_TEXT_LENGTH } from "../shared/defaults";
import type { ExtractedContent, SiteType } from "../shared/types";
import { classifyUrl } from "../shared/url-support";

export function extractPageContent(document: Document, rawUrl: string): ExtractedContent | null {
  const support = classifyUrl(rawUrl);
  if (!support.supported) {
    return null;
  }

  if (looksInputHeavy(document)) {
    return null;
  }

  const siteType = support.siteType;
  const text =
    siteType === "reddit"
      ? extractSocialText(document, ["shreddit-post", '[data-testid="post-container"]', '[slot="text-body"]'])
      : siteType === "x"
        ? extractSocialText(document, ['article[data-testid="tweet"]', '[data-testid="tweetText"]'])
        : siteType === "threads"
          ? extractSocialText(document, ["article", '[data-pressable-container="true"]'])
          : siteType === "truthsocial"
            ? extractSocialText(document, ["article", ".status", '[data-testid="status"]'])
            : extractArticleText(document);

  const normalized = normalizeText(text);
  if (normalized.length < MIN_EXTRACTED_TEXT_LENGTH) {
    return null;
  }

  return {
    url: rawUrl,
    title: document.title || firstHeading(document) || new URL(rawUrl).hostname,
    siteType,
    text: normalized,
    claims: extractLikelyClaims(normalized),
    capturedAt: Date.now()
  };
}

export function extractLikelyClaims(text: string, limit = 8): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 45 && sentence.length <= 260);

  const claimSignals = /\b(is|are|was|were|will|would|can|could|should|must|caused|causes|shows|means|reported|said|claims?|accused|announced|voted|passed|banned|allowed|increased|decreased)\b/i;
  const specificSignals = /\b(\d{4}|\d+%|\$[\d,]+|president|congress|court|government|company|official|study|poll|report|law|policy)\b/i;

  const scored = sentences
    .map((sentence) => ({
      sentence,
      score: Number(claimSignals.test(sentence)) + Number(specificSignals.test(sentence))
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.sentence);

  return Array.from(new Set(scored)).slice(0, limit);
}

function extractArticleText(document: Document): string {
  const candidates = [
    ...Array.from(document.querySelectorAll("article, main, [role='main'], .article, .post, .entry-content")),
    document.body
  ].filter(Boolean) as Element[];

  const best = candidates
    .map((element) => ({ element, score: scoreArticleCandidate(element) }))
    .sort((a, b) => b.score - a.score)[0]?.element;

  return collectReadableText(best ?? document.body);
}

function extractSocialText(document: Document, selectors: string[]): string {
  const candidates = selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)));
  const visibleCandidates = candidates.filter(isVisible);
  const best = visibleCandidates
    .map((element) => ({ element, score: scoreSocialCandidate(element) }))
    .sort((a, b) => b.score - a.score)[0]?.element;

  if (best) {
    const container = best.closest("article, shreddit-post, [data-testid='post-container'], .status") ?? best;
    return collectReadableText(container);
  }

  return extractArticleText(document);
}

function scoreArticleCandidate(element: Element): number {
  const paragraphs = Array.from(element.querySelectorAll("p"));
  const paragraphText = paragraphs.map((paragraph) => paragraph.textContent ?? "").join(" ");
  const text = paragraphText || element.textContent || "";
  return normalizeText(text).length + paragraphs.length * 80;
}

function scoreSocialCandidate(element: Element): number {
  const rect = element.getBoundingClientRect();
  const visibleBonus = rect.top >= 0 && rect.top < window.innerHeight ? 500 : 0;
  return normalizeText(element.textContent ?? "").length + visibleBonus;
}

function collectReadableText(root: Element): string {
  const clone = root.cloneNode(true) as Element;
  clone.querySelectorAll("script, style, noscript, nav, footer, header, aside, form, button, input, textarea, select").forEach((node) => {
    node.remove();
  });

  const blocks = Array.from(clone.querySelectorAll("h1, h2, h3, p, li, blockquote, [data-testid='tweetText']"));
  const text = blocks.length > 0 ? blocks.map((block) => block.textContent ?? "").join("\n") : clone.textContent ?? "";
  return normalizeText(text);
}

function looksInputHeavy(document: Document): boolean {
  const fields = document.querySelectorAll("input, textarea, select").length;
  const textLength = normalizeText(document.body?.textContent ?? "").length;
  return fields > 20 && textLength < 2500;
}

function firstHeading(document: Document): string {
  return normalizeText(document.querySelector("h1")?.textContent ?? "");
}

function normalizeText(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isVisible(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
}
