// Bahasa output AI mengikuti pilihan tombol bahasa (lihat translator.ts).
// Prompt asli tidak diubah; satu aturan ditambahkan saat request dikirim.
const KEY = 'sully_os_language';
const NAMES: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  zh: 'Simplified Chinese (简体中文)',
};
// Penegasan dalam bahasa Mandarin, karena banyak prompt asli ditulis dalam Mandarin.
const ZH_REMINDER: Record<string, string> = {
  id: '（重要：除格式标记外，所有正文必须用印尼语书写，不要用中文。）',
  en: '（重要：除格式标记外，所有正文必须用英语书写，不要用中文。）',
};

export function addLanguageRule(url: string, body: string, lang: string): string {
  const openai = /\/chat\/completions\/?(\?|$)/.test(url);
  const anthropic = /\/messages\/?(\?|$)/.test(url);
  if (!openai && !anthropic) return body;
  try {
    const data = JSON.parse(body);
    if (typeof data?.model !== 'string' || !Array.isArray(data.messages)) return body;
    const name = NAMES[lang] || NAMES.id;
    const rule = `[Output language] Write all natural-language text meant for the user in ${name}, ` +
      'even if the instructions, examples or chat history are in another language. ' +
      'This overrides earlier default-language rules. ' +
      'Keep JSON keys, enum values, tags, commands and format markers exactly as specified, including Chinese ones. ' +
      'If a translation or bilingual format is explicitly requested, follow that format.';
    const text = `${rule}\n${ZH_REMINDER[lang] ?? (lang === 'zh' ? '' : ZH_REMINDER.id)}`;
    // Tempel di ujung prompt user (paling dipatuhi, mis. generate jadwal/suasana hati).
    const last = data.messages[data.messages.length - 1];
    if (last?.role === 'user' && typeof last.content === 'string') {
      last.content += `\n\n${text}`;
    } else if (last?.role === 'user' && Array.isArray(last.content)) {
      last.content.push({ type: 'text', text });
    } else if (openai) {
      data.messages.push({ role: 'system', content: text });
    } else {
      const system = typeof data.system === 'string'
        ? [{ type: 'text', text: data.system }]
        : data.system || [];
      data.system = [...system, { type: 'text', text }];
    }
    return JSON.stringify(data);
  } catch {
    return body;
  }
}

const originalFetch = window.fetch.bind(window);
window.fetch = (resource, init) => {
  if (typeof init?.body === 'string') {
    const url = typeof resource === 'string' ? resource
      : resource instanceof URL ? resource.href : resource.url;
    const body = addLanguageRule(url, init.body, localStorage.getItem(KEY) || 'id');
    if (body !== init.body) init = { ...init, body };
  }
  return originalFetch(resource, init);
};
