// 語言切換模組（中文／英文）：初始語言決定與切換鈕，規格見 docs/SITE-SPEC.md §3。

const TOGGLE_ID = 'lang-toggle';

/** 允許的語言代碼（白名單，完全相符）。 */
export const LANGS = Object.freeze(['zh-Hant', 'en']);
/** 找不到合法語言時使用的預設語言。 */
export const DEFAULT_LANG = 'zh-Hant';
/** localStorage 內存放語言的鍵名。 */
export const STORAGE_KEY = 'pixelcat-site-lang';

/** 白名單內的值回傳原值，其他一律回傳 null（不 trim、不轉大小寫）。 */
export function normalizeLang(value) {
  return typeof value === 'string' && LANGS.includes(value) ? value : null;
}

/** 依 navigator.languages 決定語言：第一個 zh／en 主要子標籤為準；有字串但都不符合回 en；沒有字串回 null。 */
export function langFromNavigator(languages) {
  if (!Array.isArray(languages)) return null;
  const tags = languages.filter((item) => typeof item === 'string');
  if (tags.length === 0) return null;
  for (const tag of tags) {
    const primary = tag.split('-')[0].toLowerCase();
    if (primary === 'zh') return 'zh-Hant';
    if (primary === 'en') return 'en';
  }
  return 'en';
}

/** 切換鈕要切到的另一個語言；不是合法語言時回傳預設語言。 */
export function otherLang(lang) {
  if (lang === 'zh-Hant') return 'en';
  if (lang === 'en') return 'zh-Hant';
  return DEFAULT_LANG;
}

/** 初始語言：查詢參數 → localStorage → 瀏覽器語言 → 預設；不合法的值略過。 */
export function pickInitialLang({ query, stored, languages }) {
  return normalizeLang(query) ?? normalizeLang(stored) ?? langFromNavigator(languages) ?? DEFAULT_LANG;
}

/** 讀取網址查詢參數 lang；網址不可用或存取丟例外時回傳 null。 */
export function readQuery(win) {
  try {
    return new URLSearchParams(win.location.search).get('lang');
  } catch {
    return null;
  }
}

/** 讀取 localStorage 內的語言值；不存在或存取丟例外時回傳 null。 */
export function readStored(win) {
  try {
    return win.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** 把合法語言寫入 localStorage；不合法或存取丟例外時回傳 false。 */
export function writeStored(win, lang) {
  const value = normalizeLang(lang);
  if (value === null) return false;
  try {
    win.localStorage.setItem(STORAGE_KEY, value);
    return true;
  } catch {
    return false;
  }
}

/** 把語言套用到 html 的 lang、data-lang 與切換鈕；不合法的值改用預設語言。回傳實際套用的語言。 */
export function applyLang(doc, lang) {
  const value = normalizeLang(lang) ?? DEFAULT_LANG;
  doc.documentElement.setAttribute('lang', value);
  doc.documentElement.setAttribute('data-lang', value);
  const button = doc.getElementById(TOGGLE_ID);
  if (button) {
    button.textContent = value === 'zh-Hant' ? 'English' : '中文';
    button.setAttribute('lang', otherLang(value));
  }
  return value;
}

/** 取得 navigator.languages；存取丟例外時當作 undefined。 */
function readLanguages(win) {
  try {
    return win.navigator?.languages;
  } catch {
    return undefined;
  }
}

/** 進入點：決定並套用初始語言；有切換鈕時顯示它並綁定點擊。回傳初始語言。 */
export function init(win) {
  const doc = win.document;
  let current = applyLang(doc, pickInitialLang({
    query: readQuery(win),
    stored: readStored(win),
    languages: readLanguages(win),
  }));
  const button = doc.getElementById(TOGGLE_ID);
  if (button) {
    button.removeAttribute('hidden');
    button.addEventListener('click', () => {
      current = applyLang(doc, otherLang(current));
      writeStored(win, current);
    });
  }
  return current;
}
