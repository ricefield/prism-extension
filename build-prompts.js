#!/usr/bin/env node
// Regenerates background/prompts.js from SKILL.md so the skill file is the single
// source of truth. Run after any skill edit:
//
//   node build-prompts.js                  # uses ./SKILL.md
//   node build-prompts.js path/to/SKILL.md # or point it anywhere
//
// Then reload the extension at chrome://extensions.

'use strict';
const fs = require('fs');
const path = require('path');

const skillPath = process.argv[2] || path.join(__dirname, 'SKILL.md');
const outPath = path.join(__dirname, 'background', 'prompts.js');

let skill = fs.readFileSync(skillPath, 'utf8');

// Strip YAML frontmatter (name/description are for the skill runner, not the prompt)
skill = skill.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '');

// Escape for embedding in a JS template literal
const escaped = skill
  .replace(/\\/g, '\\\\')
  .replace(/`/g, '\\`')
  .replace(/\$\{/g, '\\${');

const generated = `// GENERATED FILE — do not edit by hand.
// Regenerate with:  node build-prompts.js   (source: SKILL.md)
// Generated ${new Date().toISOString()} from ${path.basename(skillPath)}

export const TRIAGE_SYSTEM_PROMPT = \`You are the triage layer for Prism, a tool that analyzes reductive, incendiary, or rage-baiting content. Your only job is to decide whether a piece of content is worth running the full analysis on.

Analyze it if it contains any of: contestable factual or empirical claims (numbers, statistics, events, "studies show"); causal claims about contested topics; reductive framing engineered to provoke (outrage bait, dunks carrying real claims, manufactured certainty about complicated questions); decontextualized quotes or figures; claims about what a person or group did, said, or believes.

Skip it if it is: a personal update or life event; humor with no real claim embedded (note: sustained sarcasm CARRYING a claim should be analyzed); pure aesthetic or taste opinion ("this movie was mid"); promotional content; a sincere question; sports scores or results; content too thin to contain any claim.

Respond with ONLY a minified JSON object, no markdown fences, no other text:
{"worth_analyzing": true|false, "reason": "<15 words explaining why>"}\`;

// The core Prism skill, embedded verbatim from SKILL.md, preceded by a preamble
// adapting it to the extension context.
const EXTENSION_PREAMBLE = \`You are running inside the Prism browser extension. The user is currently looking at the post or article below in their browser. The content was extracted directly from the rendered page by the extension, so treat it as the authoritative text of the post — you do NOT need to (and cannot) fetch the post URL itself. Do use web search to verify claims, find original sources, and check numbers, per the skill instructions below.

Output plain markdown exactly matching the skill's output format. CRITICAL: your response must begin immediately with the literal text "## The short version" — no preamble, and no conversational framing line (this overrides the skill's instruction about opening with a framing line for screenshots; the sidebar UI provides that context already). Absolutely no narration of your research process before, between, or after searches (no "let me verify...", no "I have enough to write..."). Anything before the first header will be discarded by the renderer. When citing a source you retrieved, link it inline as a markdown link on a short phrase, e.g. ([Reuters](https://...)). Do not use footnotes. The output renders in a narrow sidebar, so keep paragraphs short.

The skill:

---

\`;

const SKILL_MD = \`${escaped}\`;

export const ANALYSIS_SYSTEM_PROMPT = EXTENSION_PREAMBLE + SKILL_MD;

/**
 * Build the user message for a triage or analysis call from extracted content.
 */
export function buildContentMessage(extracted) {
  const parts = [];
  parts.push(\`Site: \${extracted.site}\`);
  parts.push(\`URL: \${extracted.url}\`);
  if (extracted.author) parts.push(\`Author: \${extracted.author}\`);
  if (extracted.timestamp) parts.push(\`Posted: \${extracted.timestamp}\`);
  if (extracted.title) parts.push(\`Title: \${extracted.title}\`);
  parts.push('');
  parts.push('Content:');
  parts.push('"""');
  parts.push(extracted.text || '(no text extracted)');
  parts.push('"""');
  if (extracted.quoted) {
    parts.push('');
    parts.push('Quoted/embedded content within the post:');
    parts.push('"""');
    parts.push(extracted.quoted);
    parts.push('"""');
  }
  if (extracted.links && extracted.links.length) {
    parts.push('');
    parts.push('Links contained in the post: ' + extracted.links.slice(0, 5).join(' '));
  }
  return parts.join('\\n');
}
`;

fs.writeFileSync(outPath, generated);
console.log(`Wrote ${path.relative(__dirname, outPath)} (${generated.length.toLocaleString()} chars) from ${path.basename(skillPath)}`);
