// 頁面靜態安全規則檢查器：SITE-SPEC §6（安全規則，一般頁與 widget 頁兩種模式）與 §3.1（雙語標記）的機器檢查。
// 只做純檢查：不讀檔，檔案存在與否只透過注入的 exists。

export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests";
export const CSP_KOFI = "default-src 'none'; script-src 'self' https://storage.ko-fi.com/cdn/scripts/overlay-widget.js; style-src 'self' 'unsafe-inline' https://storage.ko-fi.com/cdn/; img-src 'self' https://storage.ko-fi.com/cdn/; frame-src https://ko-fi.com; base-uri 'none'; form-action 'none'; upgrade-insecure-requests";
export const KOFI_SCRIPT_SRC = 'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js';
export const KOFI_PAGES = Object.freeze(['index.html']);
export const EXTERNAL_HOSTS = Object.freeze(['github.com', 'www.buymeacoffee.com', 'buymeacoffee.com', 'ko-fi.com']);
export const PAGES = Object.freeze(['index.html', 'privacy.html']);
export const CODES = Object.freeze([
  'CSP_MISSING', 'CSP_ORDER', 'REFERRER_MISSING', 'SCRIPT_INLINE', 'SCRIPT_BAD',
  'FORBIDDEN_ELEMENT', 'FORBIDDEN_ATTR', 'RESOURCE_BAD', 'LINK_BAD', 'ANCHOR_MISSING',
  'IMG_ALT', 'LANG_ATTR', 'LANG_PAIR', 'HTML_LANG', 'TOGGLE_MISSING', 'KOFI_SCRIPT',
]);

const SCRIPT_SRC = /^assets\/[a-z0-9-]+\.js$/;
const SAFE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9_.\/-]*$/;
const FORBIDDEN_TAGS = new Set(['style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'base', 'applet', 'portal']);
const FORBIDDEN_ATTRS = new Set(['style', 'target', 'srcdoc', 'srcset', 'formaction']);
const LANG_ZH = 'zh-Hant';
const LANG_EN = 'en';
const CLASS_ZH = 'l-zh';
const CLASS_EN = 'l-en';
const TOGGLE_ID = 'lang-toggle';
const LINK_FORBIDDEN_CHARS = /[\s\\\u0000-\u001f]/;
const ANCHOR_HREF = /^#[A-Za-z][A-Za-z0-9_-]*$/;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PAGE_HREF = new RegExp(`^(${PAGES.map(escapeRegExp).join('|')})(\\?lang=(${LANG_ZH}|${LANG_EN}))?(#[A-Za-z][A-Za-z0-9_-]*)?$`);

const lower = (value) => value?.toLowerCase();

// 屬性名統一轉小寫；HTMLRewriter 讀到的值保持原樣
function attributesOf(el) {
  const attrs = new Map();
  for (const [name, value] of el.attributes) attrs.set(name.toLowerCase(), value);
  return attrs;
}

function classesOf(attrs) {
  return (attrs.get('class') ?? '').split(/\s+/);
}

function recordMeta(attrs, state) {
  if (lower(attrs.get('http-equiv')) === 'content-security-policy' && attrs.get('content') === (state.kofi ? CSP_KOFI : CSP)) {
    state.cspSeen = true;
  }
  if (lower(attrs.get('name')) === 'referrer' && attrs.get('content') === 'no-referrer') {
    state.referrerSeen = true;
  }
}

function recordId(attrs, state) {
  if (attrs.has('id')) state.ids.add(attrs.get('id'));
}

function recordHtml(tag, attrs, state) {
  if (tag === 'html' && state.htmlAttrs === null) state.htmlAttrs = attrs;
}

function recordToggle(tag, attrs, state) {
  if (attrs.get('id') === TOGGLE_ID) state.toggles.push({ tag, attrs });
}

function recordAnchorTarget(attrs, state) {
  const href = attrs.get('href');
  if (href?.startsWith('#')) state.anchorTargets.push(href.slice(1));
}

function countLangClass(attrs, state) {
  const classes = classesOf(attrs);
  if (classes.includes(CLASS_ZH)) state.zhCount++;
  if (classes.includes(CLASS_EN)) state.enCount++;
}

// 收集整頁規則需要的事實；只記錄，不判斷
function recordFacts(tag, attrs, state) {
  if (tag === 'meta') recordMeta(attrs, state);
  if ((tag === 'script' || tag === 'link') && !state.cspSeen) state.scriptOrLinkBeforeCsp = true;
  recordId(attrs, state);
  recordHtml(tag, attrs, state);
  recordToggle(tag, attrs, state);
  if (tag === 'a') recordAnchorTarget(attrs, state);
  countLangClass(attrs, state);
}

function checkForbiddenElement(tag, attrs, state) {
  const isRefreshMeta = tag === 'meta' && lower(attrs.get('http-equiv')) === 'refresh';
  if (FORBIDDEN_TAGS.has(tag) || isRefreshMeta) state.codes.add('FORBIDDEN_ELEMENT');
}

// 屬性名已在 attributesOf 轉成小寫；on* 事件屬性一律禁止
function checkForbiddenAttr(attrs, state) {
  for (const name of attrs.keys()) {
    if (name.startsWith('on') || FORBIDDEN_ATTRS.has(name)) state.codes.add('FORBIDDEN_ATTR');
  }
}

// widget 頁的合格 Ko-fi script：只有 src 一個屬性，且網址與 KOFI_SCRIPT_SRC 完全相同
function isKofiScript(attrs) {
  return attrs.size === 1 && attrs.get('src') === KOFI_SCRIPT_SRC;
}

function checkScript(attrs, state) {
  if (state.kofi && isKofiScript(attrs)) {
    state.kofiScripts++;
    return;
  }
  if (!attrs.has('src')) {
    state.codes.add('SCRIPT_INLINE');
    return;
  }
  const src = attrs.get('src'); // nosemgrep: ajinabraham.njsscan.dos.regex_dos.regex_dos -- 誤報：啟發式把 (attrs, state) 當成 Express 的 (req, res)；SCRIPT_SRC 是錨定的單一量詞（線性時間），輸入來自 repo 內的 HTML 檔，不是使用者輸入
  // fail-closed：exists 必須明確回傳 true 才算存在
  const ok = attrs.get('type') === 'module' && SCRIPT_SRC.test(src) && state.exists(src) === true;
  if (!ok) state.codes.add('SCRIPT_BAD');
}

// <script> 內有任何非空白文字就是內嵌程式
function inspectScriptText(chunk, state) {
  if (chunk.text.trim() !== '') state.codes.add('SCRIPT_INLINE');
}

function isSafeRelPath(relPath) {
  return SAFE_PATH.test(relPath) && relPath.split('/').every((seg) => seg !== '' && seg !== '..');
}

// 資源必須是 repo 內存在的安全相對路徑；不合格就不呼叫 exists
function isSafeResource(value, state) {
  return value !== undefined && isSafeRelPath(value) && state.exists(value) === true;
}

function checkLink(attrs, state) {
  if (!isSafeResource(attrs.get('href'), state)) state.codes.add('RESOURCE_BAD');
}

function checkImg(attrs, state) {
  if (!isSafeResource(attrs.get('src'), state)) state.codes.add('RESOURCE_BAD');
}

function checkImgAlt(attrs, state) {
  const alt = attrs.get('alt');
  if (alt === undefined || alt.trim() === '') state.codes.add('IMG_ALT');
}

// 外部網址：https、白名單主機、無帳密、無連接埠；new URL 失敗（相對路徑）即不允許
function isAllowedExternal(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  return url.protocol === 'https:'
    && EXTERNAL_HOSTS.includes(url.hostname)
    && url.username === ''
    && url.password === ''
    && url.port === '';
}

function isAllowedHref(href) {
  if (LINK_FORBIDDEN_CHARS.test(href)) return false;
  return ANCHOR_HREF.test(href) || PAGE_HREF.test(href) || isAllowedExternal(href);
}

function checkHyperlink(attrs, state) {
  const href = attrs.get('href');
  if (href === undefined || !isAllowedHref(href)) state.codes.add('LINK_BAD');
}

// 逐元素的規則；同一元素可以產生多個代碼
function checkElement(tag, attrs, state) {
  checkForbiddenElement(tag, attrs, state);
  checkForbiddenAttr(attrs, state);
  checkLangAttr(attrs, state);
  if (tag === 'script') checkScript(attrs, state);
  if (tag === 'link') checkLink(attrs, state);
  if (tag === 'img') {
    checkImg(attrs, state);
    checkImgAlt(attrs, state);
  }
  if (tag === 'a') checkHyperlink(attrs, state);
}

// 中英元素的 lang 必須與 class 一致，且同一元素不得同時是中英
function checkLangAttr(attrs, state) {
  const classes = classesOf(attrs);
  const isZh = classes.includes(CLASS_ZH);
  const isEn = classes.includes(CLASS_EN);
  const lang = attrs.get('lang');
  if ((isZh && lang !== LANG_ZH) || (isEn && lang !== LANG_EN) || (isZh && isEn)) {
    state.codes.add('LANG_ATTR');
  }
}

// 沒有 <html>（htmlAttrs 為 null）或預設語言不是 zh-Hant 都不合格
function isHtmlLangOk(attrs) {
  return attrs !== null && attrs.get('lang') === LANG_ZH && attrs.get('data-lang') === LANG_ZH;
}

// 切換鈕必須恰好一個，且是預設隱藏（hidden）的 type="button" <button>
function isValidToggle(toggles) {
  if (toggles.length !== 1) return false;
  const [{ tag, attrs }] = toggles;
  return tag === 'button' && attrs.get('type') === 'button' && attrs.has('hidden');
}

function inspectElement(el, state) {
  const tag = el.tagName;
  const attrs = attributesOf(el);
  recordFacts(tag, attrs, state);
  checkElement(tag, attrs, state);
}

// 整頁才能判斷的規則：要等全部元素看完
function finishPage(state) {
  if (!state.cspSeen) state.codes.add('CSP_MISSING');
  else if (state.scriptOrLinkBeforeCsp) state.codes.add('CSP_ORDER');
  if (!state.referrerSeen) state.codes.add('REFERRER_MISSING');
  for (const target of state.anchorTargets) {
    if (!state.ids.has(target)) state.codes.add('ANCHOR_MISSING');
  }
  if (state.zhCount === 0 || state.zhCount !== state.enCount) state.codes.add('LANG_PAIR');
  if (!isHtmlLangOk(state.htmlAttrs)) state.codes.add('HTML_LANG');
  if (!isValidToggle(state.toggles)) state.codes.add('TOGGLE_MISSING');
  if (state.kofi && state.kofiScripts !== 1) state.codes.add('KOFI_SCRIPT');
}

// fail-closed：參數不合法就丟 TypeError，不回空清單；kofi 省略時當 false（一般頁，最嚴格）
export async function checkPage(html, { exists, kofi = false } = {}) {
  if (typeof html !== 'string') throw new TypeError('checkPage: html 必須是字串');
  if (typeof exists !== 'function') throw new TypeError('checkPage: exists 必須是函式');
  if (typeof kofi !== 'boolean') throw new TypeError('checkPage: kofi 必須是布林值');
  const state = {
    exists,
    kofi,
    kofiScripts: 0,
    codes: new Set(),
    cspSeen: false,
    scriptOrLinkBeforeCsp: false,
    referrerSeen: false,
    ids: new Set(),
    anchorTargets: [],
    zhCount: 0,
    enCount: 0,
    htmlAttrs: null,
    toggles: [],
  };
  const rewriter = new HTMLRewriter()
    .on('*', { element: (el) => inspectElement(el, state) })
    .on('script', { text: (chunk) => inspectScriptText(chunk, state) });
  await rewriter.transform(new Response(html)).text();
  finishPage(state);
  return [...state.codes].sort();
}
