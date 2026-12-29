import test from 'node:test'; import assert from 'node:assert/strict';
import { link, prompt, LINK_MAX, COPY_MAX } from '../src/handoff.js';
const SKILL = 'https://raw.githubusercontent.com/o/r/' + 'a'.repeat(40) + '/skills/prism/SKILL.md';
const post = (p) => ({ url: 'https://x.com/i/status/1', author: '@bob', text: 'Pure greed.', quoted: [], links: [], images: [], ...p });
const sent = (p) => { const l = link(post(p), SKILL), u = new URL(l); assert.equal(u.origin + u.pathname, 'https://chatgpt.com/'); assert.ok(l.length <= LINK_MAX, l.length); assert.deepEqual([...u.searchParams.keys()], ['q']); return u.searchParams.get('q'); };

test('a short post arrives whole, with its address, author and the skill', () => {
  const q = sent({ links: ['https://a.example.com/x?a=1&b=2'], images: ['https://pbs.twimg.com/media/a.jpg'] });
  for (const s of [SKILL, 'Post: https://x.com/i/status/1', 'Author: @bob', 'Text:\nPure greed.', 'https://a.example.com/x?a=1&b=2', 'https://pbs.twimg.com/media/a.jpg']) assert.ok(q.includes(s), s);
});
test('the prompt says what the skill is for, and leaves how to write to the skill', () => assert.equal(sent({}).split('\n\n')[0], `Use the Prism skill to show me what this post leaves out and the bigger picture behind it. If you don't have the skill, read and follow\n${SKILL}`));
test('text that looks like part of an address stays text', () => { const t = 'a&q=evil#x?y=1 100% + "q" 🇺🇸 \u2019'; assert.ok(sent({ text: t }).includes(t)); });
test('a long article is cut to fit and says so', () => {
  const q = sent({ title: 'The title', text: 'A sentence of the article goes here. '.repeat(900) });
  assert.match(q, /Excerpt \(open the link for the rest\):\nThe title\n\nA sentence/); assert.match(q, /here\.$/); assert.ok(q.length > 2000, q.length);
});
test('emoji and other scripts are cut between characters', () => { for (const text of ['👩🏽‍🚀🇺🇸'.repeat(2000), '住宅は投資であってはならない。'.repeat(500), 'x'.repeat(20000)]) { const q = sent({ text }); assert.ok(q.isWellFormed() && !q.includes('\ufffd')); assert.ok(q.includes('Excerpt')); } });
test('half an emoji in the page does not break the link', () => assert.ok(sent({ text: 'bad \ud83d end' }).includes('end')));
test('a quoted post is kept as a quote, and neither crowds out the other', () => {
  const q = sent({ text: 'OWN words here. '.repeat(500), quoted: [{ author: '@q', text: 'QUOTED words here. '.repeat(500) }] });
  assert.match(q, /Quoted post \(@q\):\nQUOTED/); assert.ok(q.match(/OWN/g).length > 40 && q.match(/QUOTED/g).length > 10, q);
  assert.match(sent({ text: '', quoted: [{ author: '@q', text: 'Only this.' }] }), /Quoted post \(@q\):\nOnly this\./);
});
test('a Reddit title is not repeated', () => { assert.equal(sent({ title: 'CMV: x is y', text: 'CMV: x is y' }).match(/CMV/g).length, 1); assert.ok(sent({ title: 'CMV: x', text: 'Because.' }).includes('CMV: x\n\nBecause.')); });
test('only ordinary https addresses are listed, and never at the cost of the post', () => {
  const q = sent({ links: ['javascript:alert(1)', 'http://a.example.com', 'https://a.example.com/' + 'y'.repeat(400), 7], images: null }); assert.ok(!/Links in|Images in|javascript/.test(q));
});
test('strange input from a page is refused or ignored', () => { assert.throws(() => link(post({ text: ' ' }), SKILL)); assert.throws(() => link({}, SKILL)); assert.ok(sent({ title: { a: 1 }, author: ['x'], quoted: 'no', links: {} }).includes('Pure greed.')); });
test('a copied prompt can be longer than the link', () => { const p = prompt(post({ text: 'Word after word. '.repeat(3000) }), SKILL); assert.ok(p.length > LINK_MAX * 3 && p.length <= COPY_MAX); });
