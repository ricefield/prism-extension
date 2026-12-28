const $ = (id) => document.getElementById(id);
document.head.append(Object.assign(document.createElement('style'), { textContent: PrismLogo.css }));
$('mark').innerHTML = PrismLogo.svg;

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const post = tab ? (await chrome.tabs.sendMessage(tab.id, { type: 'post' }, { frameId: 0 }).catch(() => null))?.post : null;
$('post').hidden = !post; $('none').hidden = !!post;
if (post) {
  $('who').textContent = [post.author, post.site].filter(Boolean).join(' on ');
  $('excerpt').textContent = post.title || (post.text || '').slice(0, 280);
}
async function ask(type) {
  $('error').textContent = '';
  const r = await chrome.runtime.sendMessage({ to: 'worker', type, post }).catch(() => null);
  if (!r || r.error) throw new Error(r?.error || 'Prism didn’t answer');
  return r;
}
const act = (button, fn) => { button.onclick = async () => { button.disabled = true; try { await fn(); } catch (e) { $('error').textContent = `That didn’t work: ${e.message}.`; } finally { button.disabled = false; } }; };
act($('open'), async () => { await ask('open'); close(); });
act($('copy'), async () => { await navigator.clipboard.writeText((await ask('prompt')).text); $('copy').textContent = 'Copied'; });

$('button').checked = (await chrome.storage.local.get('button')).button !== false;
$('button').onchange = () => chrome.storage.local.set({ button: $('button').checked });
