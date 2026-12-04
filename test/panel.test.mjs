import test from 'node:test'; import assert from 'node:assert/strict';
import { sources, toPlain } from '../src/panel/markdown.js'; import { parseForm, formBody, sendFeedback } from '../src/feedback.js';
const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSabc-XYZ/viewform?usp=pp_url&entry.111=RATING&entry.222=Comment&entry.333=POST&entry.444=NOTE&entry.555=REPLY&entry.666=COPY';
test('sources: once each, named by link text, with domain', () => {
  const s = sources('See [PNC\'s analysis](https://www.pnc.com/a), [too little housing,](https://x.org/b#c) and [again](https://www.pnc.com/a/).');
  assert.deepEqual(s, [{ url: 'https://www.pnc.com/a', title: "PNC's analysis", domain: 'pnc.com' }, { url: 'https://x.org/b#c', title: 'Too little housing', domain: 'x.org' }]);
});
test('plain text keeps link addresses and drops markdown', () => assert.equal(toPlain('**Big** and *small* [a](https://a.org/p).'), 'Big and small a (https://a.org/p).'));
test('form link: fields found by what they hold', () => {
  const f = parseForm(FORM + '\n');
  assert.equal(f.action, 'https://docs.google.com/forms/d/e/1FAIpQLSabc-XYZ/formResponse');
  assert.deepEqual(f.fields, { rating: 'entry.111', comment: 'entry.222', post: 'entry.333', note: 'entry.444', reply: 'entry.555', copy: 'entry.666' });
  assert.equal(formBody(f, { rating: 'Helpful', post: 'https://x.com/i/status/1', comment: '' }).toString(), 'entry.111=Helpful&entry.222=&entry.333=https%3A%2F%2Fx.com%2Fi%2Fstatus%2F1');
});
test('form link: refuses other sites and missing fields', () => {
  assert.throws(() => parseForm(FORM.replace('docs.google.com', 'evil.com')), /Google Form/);
  assert.throws(() => parseForm(FORM.replace('=POST', '=X')), /POST/);
});
test('a refused send is an error', async () => { await assert.rejects(sendFeedback(parseForm(FORM), { rating: 'x' }, async () => ({ ok: false, status: 400 })), /400/); });
