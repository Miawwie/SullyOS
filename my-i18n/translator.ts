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
  const INTRO_KEY = 'sully_os_language_switch_intro_seen';
  const SHOW_DURATION = 60_000;
  const labels: Record<string, { code: string; flag: string; name: string }> = {
    id: { code: 'ID', flag: '🇮🇩', name: 'Indonesia' },
    en: { code: 'EN', flag: '🇺🇸', name: 'English' },
    zh: { code: '中', flag: '🇨🇳', name: '中文' },
  };

  const style = document.createElement('style');
  style.textContent = `
    .sully-language-pill {
      position: fixed; left: 8px; top: 45%; z-index: 2147483647;
      display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 13px;
      color: #f4f0ff; background: rgba(36, 33, 54, .88);
      border: 1px solid rgba(180, 160, 255, .38); border-radius: 999px;
      box-shadow: 0 4px 18px rgba(10, 6, 25, .32), 0 0 12px rgba(137, 116, 216, .16);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      font: 600 12px/1 system-ui, sans-serif; letter-spacing: .2px;
      cursor: pointer; -webkit-tap-highlight-color: transparent;
      animation: sully-language-in .2s ease-out both;
    }
    .sully-language-pill svg { width: 16px; height: 16px; color: #c5aeff; flex: none; }
    .sully-language-pill .sully-language-chevron { width: 12px; height: 12px; opacity: .8; }
    .sully-language-menu {
      position: fixed; left: 8px; top: calc(45% + 46px); z-index: 2147483647;
      width: 174px; padding: 5px; background: rgba(36, 32, 54, .96); color: #f4f0ff;
      border: 1px solid rgba(180, 160, 255, .3); border-radius: 15px;
      box-shadow: 0 10px 28px rgba(8, 5, 20, .42);
      backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      animation: sully-language-in .16s ease-out both;
    }
    .sully-language-option {
      display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px;
      padding: 0 10px; border: 0; border-radius: 10px; color: inherit;
      background: transparent; text-align: left; font: 500 13px system-ui, sans-serif;
      cursor: pointer;
    }
    .sully-language-option[aria-selected="true"] { background: rgba(137, 116, 216, .28); }
    .sully-language-option .sully-language-check { margin-left: auto; color: #d2bfff; }
    @keyframes sully-language-in {
      from { opacity: 0; transform: translateY(4px) scale(.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
  `;
  document.head.appendChild(style);

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'sully-language-pill';
  pill.setAttribute('data-no-translate', '');
  pill.setAttribute('aria-label', 'Change language');
  pill.setAttribute('aria-expanded', 'false');
  pill.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path>
    </svg>
    <span class="sully-language-code"></span>
    <svg class="sully-language-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6"></path>
    </svg>
  `;

  const menu = document.createElement('div');
  menu.className = 'sully-language-menu';
  menu.setAttribute('data-no-translate', '');
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;

  (Object.keys(labels) as Array<keyof typeof labels>).forEach((key) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'sully-language-option';
    option.setAttribute('role', 'option');
    option.dataset.lang = key;
    option.innerHTML = `
      <span aria-hidden="true">${labels[key].flag}</span>
      <span>${labels[key].name}</span>
      <span class="sully-language-check" aria-hidden="true">✓</span>
    `;
    option.addEventListener('click', () => {
      localStorage.setItem(KEY, key);
      location.reload();
    });
    menu.appendChild(option);
  });

  const refresh = () => {
    pill.querySelector('.sully-language-code')!.textContent = labels[lang]?.code || 'ID';
    menu.querySelectorAll<HTMLButtonElement>('.sully-language-option').forEach((option) => {
      const active = option.dataset.lang === lang;
      option.setAttribute('aria-selected', String(active));
      const check = option.querySelector<HTMLElement>('.sully-language-check');
      if (check) check.style.visibility = active ? 'visible' : 'hidden';
    });
  };

  let hideTimer: number | undefined;
  let isVisible = false;
  const closeMenu = () => {
    menu.hidden = true;
    pill.setAttribute('aria-expanded', 'false');
  };
  const hide = () => {
    window.clearTimeout(hideTimer);
    closeMenu();
    pill.remove();
    isVisible = false;
  };
  const show = () => {
    if (!pill.isConnected) document.body.appendChild(pill);
    isVisible = true;
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, SHOW_DURATION);
  };

  pill.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    pill.setAttribute('aria-expanded', String(!menu.hidden));
    if (!menu.isConnected) document.body.appendChild(menu);
  });
  document.addEventListener('pointerdown', (event) => {
    if (isVisible && !pill.contains(event.target as Node) && !menu.contains(event.target as Node)) closeMenu();
  });

  let lastTap = 0;
  document.addEventListener('click', (event) => {
    if (isVisible) return;
    const target = event as MouseEvent;
    const inTriggerArea =
      target.clientX <= 48 &&
      target.clientY >= window.innerHeight * 0.45 &&
      target.clientY <= window.innerHeight * 0.45 + 68;
    if (!inTriggerArea) {
      lastTap = 0;
      return;
    }

    const now = Date.now();
    if (now - lastTap <= 350) {
      lastTap = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
      show();
    } else {
      lastTap = now;
    }
  }, true);

  refresh();
  if (localStorage.getItem(INTRO_KEY) !== '1') {
    localStorage.setItem(INTRO_KEY, '1');
    show();
  }
}

async function start() {
  addSwitch();
  if (lang === 'zh') return;
  const [base, extra, extra2] = await Promise.all([
  import('./dictionary.json'),
  import('./extra.json'),
  import('./extra2.json')
]);
  const dict = {
  ...(base.default as unknown as Dict),
  ...(extra.default as unknown as Dict),
  ...(extra2.default as unknown as Dict)
};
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
