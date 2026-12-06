// 測試用的假 DOM／storage／window（不裝 jsdom），lang 與 main 測試共用。
export function fakeEl(attrs = {}) {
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

export function fakeDoc({ withButton }) {
  const button = withButton ? fakeEl({ hidden: '' }) : null;
  return {
    documentElement: fakeEl(),
    button,
    getElementById(id) { return id === 'lang-toggle' && button ? button : null; },
  };
}

export function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
  };
}

export const throwingStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
};

export function fakeWin({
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
