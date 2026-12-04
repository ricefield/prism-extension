// Feedback goes to a Google Form. The build reads the form's pre-filled link, in which each field holds its
// own name (RATING, COMMENT, POST, NOTE, REPLY, COPY), and works out which entry is which.
export const FIELDS = ['rating', 'comment', 'post', 'note', 'reply', 'copy'];

export function parseForm(link) {
  const u = new URL(link.trim());
  const id = u.pathname.match(/^\/forms\/d\/e\/([\w-]+)\//)?.[1];
  if (u.hostname !== 'docs.google.com' || !id) throw new Error('not a Google Form link');
  const fields = {};
  for (const [k, v] of u.searchParams) if (/^entry\.\d+$/.test(k) && FIELDS.includes(v.trim().toLowerCase())) fields[v.trim().toLowerCase()] = k;
  for (const f of ['rating', 'post']) if (!fields[f]) throw new Error(`the form link has no field filled with ${f.toUpperCase()}`);
  return { action: `https://docs.google.com/forms/d/e/${id}/formResponse`, fields };
}

export function formBody(form, data) {
  const b = new URLSearchParams();
  for (const [f, entry] of Object.entries(form.fields)) if (data[f] != null) b.append(entry, String(data[f]).slice(0, 30000));
  return b;
}

export async function sendFeedback(form, data, fetchImpl = fetch) {
  const r = await fetchImpl(form.action, { method: 'POST', body: formBody(form, data) });
  if (!r.ok) throw new Error('the form answered ' + r.status);
}
