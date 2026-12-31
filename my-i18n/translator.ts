// Penerjemah layar: tidak mengubah satu pun file asli.
type Dict = Record<string, [string, string]>;
const KEY = 'sully_os_language';
const lang = localStorage.getItem(KEY) || 'id';
const CJK = /[\u3400-\u9fff]/;
// Bagian yang tidak diterjemahkan (isi chat & input pengguna)
const SKIP = 'script,style,code,pre,textarea,[contenteditable="true"],[data-no-translate],.sully-bubble-ai,.sully-bubble-user';
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function addSwitch() {
  const s = document.createElement('select');
  s.setAttribute('data-no-translate', '');
  s.innerHTML = '<option value="id">ID</option><option value="en">EN</option><option value="zh">中</option>';
  s.value = lang;
  s.style.cssText = 'position:fixed;left:0;top:45%;z-index:2147483647;opacity:.7;font-size:12px;background:#222;color:#fff;border:0;border-radius:0 8px 8px 0;padding:4px';
  s.onchange = () => { localStorage.setItem(KEY, s.value); location.reload(); };
  document.body.appendChild(s);
}

async function start() {
  addSwitch();
  if (lang === 'zh') return;
  const [base, extra] = await Promise.all([import('./dictionary.json'), import('./extra.json')]);
  const dict = { ...(base.default as unknown as Dict), ...(extra.default as unknown as Dict) };
  const i = lang === 'en' ? 1 : 0;

  // Kalimat berisi variabel, mis. "已删除 {name}"
  const patterns = Object.keys(dict)
    .filter((k) => /\{\w+\}/.test(k) && k.replace(/\{\w+\}/g, '').split('').filter((c) => CJK.test(c)).length >= 2)
    .map((k) => {
      const names: string[] = [];
      const src = k.split(/(\{\w+\})/).map((p) => {
        const m = p.match(/^\{(\w+)\}$/);
        if (!m) return esc(p);
        names.push(m[1]);
        return '(.+?)';
      }).join('');
      // Potongan teks tetap terpanjang: kalau tidak ada di kalimat, regex pasti gagal.
      const literal = k.split(/\{\w+\}/).reduce((a, b) => (b.length > a.length ? b : a), '');
      return { re: new RegExp('^' + src + '$'), literal, names, out: dict[k][i] };
    });

  // Teks yang sama muncul berulang setiap layar dirender; simpan hasilnya (termasuk yang tidak ketemu).
  const cache = new Map<string, string | undefined>();
  const lookup = (n: string): string | undefined => {
    if (cache.has(n)) return cache.get(n);
    let out: string | undefined = dict[n]?.[i];
    if (!out) for (const p of patterns) {
      if (!n.includes(p.literal)) continue;
      const m = n.match(p.re);
      if (m && p.out) { out = p.names.reduce((o, name, j) => o.split('{' + name + '}').join(m[j + 1]), p.out); break; }
    }
    if (cache.size >= 5000) cache.clear();
    cache.set(n, out);
    return out;
  };

  const tr = (text: string): string | null => {
    if (!CJK.test(text)) return null;
    const out = lookup(text.trim().replace(/\s+/g, ' '));
    if (!out) return null;
    return text.match(/^\s*/)![0] + out + text.match(/\s*$/)![0];
  };

  const doText = (node: Node) => {
    // Cek murah dulu: kebanyakan teks tidak berhuruf Mandarin, tidak perlu menelusuri induknya.
    if (!CJK.test(node.nodeValue || '')) return;
    if (node.parentElement?.closest(SKIP)) return;
    const out = tr(node.nodeValue || '');
    if (out !== null && out !== node.nodeValue) node.nodeValue = out;
  };
  const doAttrs = (el: Element) => {
    if (!ATTRS.some((a) => CJK.test(el.getAttribute(a) || ''))) return;
    if (el.closest('[data-no-translate]')) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      const out = v ? tr(v) : null;
      if (out !== null && out !== v) el.setAttribute(a, out);
    }
  };
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return doText(root);
    if (!(root instanceof Element)) return;
    doAttrs(root);
    root.querySelectorAll('*').forEach(doAttrs);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) doText(t);
  };

  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  for (const fn of ['alert', 'confirm'] as const) {
    const orig = window[fn].bind(window);
    (window as any)[fn] = (msg?: string) => orig(tr(String(msg ?? '')) ?? msg);
  }
}

if (document.body) start();
else document.addEventListener('DOMContentLoaded', start);
