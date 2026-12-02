// lang.js 單元測試：DOM 與 storage 都用測試內的假物件（不裝 jsdom）。規格見 docs/SITE-SPEC.md §3。
import { describe, test, expect } from 'bun:test';
import {
  applyLang,
  init,
  langFromNavigator,
  normalizeLang,
  otherLang,
  pickInitialLang,
  writeStored,
} from '../assets/lang.js';

const STORAGE_KEY = 'pixelcat-site-lang';

function fakeEl(attrs = {}) {
  const listeners = {};
  return {
    attrs,
    textContent: '',
    listeners,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
    hasAttribute(k) { return k in attrs; },
    addEventListener(t, f) { (listeners[t] ||= []).push(f); },
    click() { (listeners.click || []).forEach((f) => f()); },
  };
}

function fakeDoc({ withButton }) {
  const button = withButton ? fakeEl({ hidden: '' }) : null;
  return {
    documentElement: fakeEl(),
    button,
    getElementById(id) { return id === 'lang-toggle' && button ? button : null; },
  };
}

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
  };
}

const throwingStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
};

function fakeWin({
  search = '',
  storage = fakeStorage(),
  languages,
  doc = fakeDoc({ withButton: true }),
} = {}) {
  return {
    location: { search },
    localStorage: storage,
    navigator: languages === undefined ? undefined : { languages },
    document: doc,
  };
}

describe('AC-S1 初始語言優先順序與白名單', () => {
  test('T1 normalizeLang：合法值 zh-Hant、en 回原值', () => {
    expect(normalizeLang('zh-Hant')).toBe('zh-Hant');
    expect(normalizeLang('en')).toBe('en');
  });

  test('T2 normalizeLang：大小寫不同、空白、不完整、非字串一律 null', () => {
    const bad = ['EN', 'zh-hant', ' en', 'zh', 'fr', '', null, undefined, 42, ['en'], '<img src=x onerror=alert(1)>'];
    for (const v of bad) expect(normalizeLang(v)).toBeNull();
  });

  test('T3 langFromNavigator：zh 子標籤（含大小寫不同）回 zh-Hant', () => {
    expect(langFromNavigator(['zh-TW', 'en-US'])).toBe('zh-Hant');
    expect(langFromNavigator(['zh-CN'])).toBe('zh-Hant');
    expect(langFromNavigator(['ZH'])).toBe('zh-Hant');
  });

  test('T4 langFromNavigator：第一個符合的為準（en 在前）', () => {
    expect(langFromNavigator(['en-GB', 'zh-TW'])).toBe('en');
  });

  test('T5 langFromNavigator：有字串但都不是 zh／en 回 en；前面不符合時仍看後面的 zh', () => {
    expect(langFromNavigator(['ja-JP', 'fr'])).toBe('en');
    expect(langFromNavigator(['ja', 'zh-TW'])).toBe('zh-Hant');
  });

  test('T6 langFromNavigator：沒有字串項目、非陣列回 null', () => {
    expect(langFromNavigator([])).toBeNull();
    expect(langFromNavigator(undefined)).toBeNull();
    expect(langFromNavigator('zh-TW')).toBeNull();
    expect(langFromNavigator([1, null])).toBeNull();
  });

  test('T7 pickInitialLang：查詢參數優先於 storage 與瀏覽器語言', () => {
    expect(pickInitialLang({ query: 'en', stored: 'zh-Hant', languages: ['zh-TW'] })).toBe('en');
  });

  test('T8 pickInitialLang：不合法的查詢參數略過，改用 storage', () => {
    expect(pickInitialLang({ query: 'xx', stored: 'en', languages: ['zh-TW'] })).toBe('en');
  });

  test('T9 pickInitialLang：不合法的 storage 略過，改用瀏覽器語言', () => {
    expect(pickInitialLang({ query: null, stored: 'bad', languages: ['en-US'] })).toBe('en');
  });

  test('T10 pickInitialLang：全部沒有值時回預設 zh-Hant', () => {
    expect(pickInitialLang({ query: null, stored: null, languages: undefined })).toBe('zh-Hant');
  });

  test('T11 otherLang：兩個合法語言互換，其他輸入回預設 zh-Hant 的另一個（en）', () => {
    expect(otherLang('zh-Hant')).toBe('en');
    expect(otherLang('en')).toBe('zh-Hant');
    expect(otherLang('xx')).toBe('zh-Hant');
  });

  test('T15 init：?lang=en 回 en，切換鈕顯示、storage 不寫入查詢參數的語言', () => {
    const storage = fakeStorage();
    const win = fakeWin({ search: '?lang=en', storage, languages: ['zh-TW'] });
    expect(init(win)).toBe('en');
    expect(win.document.button.hasAttribute('hidden')).toBe(false);
    expect(storage.map.has(STORAGE_KEY)).toBe(false);
  });

  test('T17 init：沒有查詢參數時讀 storage 的 en', () => {
    const storage = fakeStorage({ [STORAGE_KEY]: 'en' });
    const win = fakeWin({ search: '', storage, languages: ['zh-TW'] });
    expect(init(win)).toBe('en');
  });
});

describe('AC-S2 切換鈕同步更新並寫入 localStorage', () => {
  test('T12 applyLang：en 時 html 的 lang、data-lang 都是 en，按鈕顯示「中文」', () => {
    const doc = fakeDoc({ withButton: true });
    expect(applyLang(doc, 'en')).toBe('en');
    expect(doc.documentElement.attrs.lang).toBe('en');
    expect(doc.documentElement.attrs['data-lang']).toBe('en');
    expect(doc.button.textContent).toBe('中文');
    expect(doc.button.attrs.lang).toBe('zh-Hant');
  });

  test('T13 applyLang：不合法的值回退預設，且 html 與按鈕都只拿到白名單內的常數', () => {
    const doc = fakeDoc({ withButton: true });
    expect(applyLang(doc, '"><script>')).toBe('zh-Hant'); // nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag -- 測試用惡意輸入：applyLang 白名單擋下，值不會寫入 DOM
    expect(doc.documentElement.attrs.lang).toBe('zh-Hant');
    expect(doc.documentElement.attrs['data-lang']).toBe('zh-Hant');
    expect(doc.button.textContent).toBe('English');
    expect(doc.button.attrs.lang).toBe('en');
  });

  test('T14 applyLang：沒有切換鈕時不丟例外，照常回傳語言', () => {
    const doc = fakeDoc({ withButton: false });
    expect(applyLang(doc, 'en')).toBe('en');
  });

  test('T16 切換鈕點擊：語言在中英之間切換，同步 html 與按鈕，並寫入 storage', () => {
    const storage = fakeStorage();
    const win = fakeWin({ search: '?lang=en', storage, languages: ['zh-TW'] });
    init(win);
    const { button } = win.document;
    const { attrs } = win.document.documentElement;

    button.click();
    expect(attrs['data-lang']).toBe('zh-Hant');
    expect(attrs.lang).toBe('zh-Hant');
    expect(button.textContent).toBe('English');
    expect(storage.map.get(STORAGE_KEY)).toBe('zh-Hant');

    button.click();
    expect(attrs['data-lang']).toBe('en');
    expect(attrs.lang).toBe('en');
    expect(button.textContent).toBe('中文');
    expect(storage.map.get(STORAGE_KEY)).toBe('en');
  });
});

describe('AC-S3 storage／location 丟例外時不崩', () => {
  test('T18 localStorage 與 location getter 丟例外：init 不拋出回 en，點擊也不拋出', () => {
    const win = fakeWin({ languages: ['en-US'] });
    Object.defineProperty(win, 'localStorage', { get() { throw new Error('SecurityError'); } });
    Object.defineProperty(win, 'location', { get() { throw new Error('SecurityError'); } });
    let lang;
    expect(() => { lang = init(win); }).not.toThrow();
    expect(lang).toBe('en');
    expect(() => win.document.button.click()).not.toThrow();
    expect(win.document.documentElement.attrs['data-lang']).toBe('zh-Hant');
  });

  test('T19 storage 丟例外、查詢參數不合法、沒有 navigator：init 不拋出，回 zh-Hant', () => {
    const win = fakeWin({ search: '?lang=zz', storage: throwingStorage });
    let lang;
    expect(() => { lang = init(win); }).not.toThrow();
    expect(lang).toBe('zh-Hant');
  });

  test('T20 writeStored：不合法值不寫；一般 storage 寫入回 true；storage 丟例外回 false', () => {
    const storage = fakeStorage();
    expect(writeStored(fakeWin({ storage }), 'fr')).toBe(false);
    expect(storage.map.has(STORAGE_KEY)).toBe(false);
    expect(writeStored(fakeWin({ storage }), 'en')).toBe(true);
    expect(storage.map.get(STORAGE_KEY)).toBe('en');
    expect(writeStored(fakeWin({ storage: throwingStorage }), 'en')).toBe(false);
  });

  test('T21 沒有切換鈕：init 不拋出，回 en', () => {
    const win = fakeWin({ search: '?lang=en', doc: fakeDoc({ withButton: false }) });
    let lang;
    expect(() => { lang = init(win); }).not.toThrow();
    expect(lang).toBe('en');
    expect(win.document.documentElement.attrs.lang).toBe('en');
  });
});

describe('輸出只用安全 DOM API', () => {
  test('T22 assets/lang.js 與 main.js 不含不安全 API；main.js 呼叫 init(window)', async () => {
    const banned = ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function'];
    const lang = await Bun.file(`${import.meta.dir}/../assets/lang.js`).text();
    const main = await Bun.file(`${import.meta.dir}/../assets/main.js`).text();
    expect(banned.filter((b) => lang.includes(b))).toEqual([]);
    expect(banned.filter((b) => main.includes(b))).toEqual([]);
    expect(main).toContain('init(window)');
  });
});
