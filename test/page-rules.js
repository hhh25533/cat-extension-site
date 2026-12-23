// 頁面靜態安全規則檢查器：SITE-SPEC §6（安全規則，一般頁與 widget 頁兩種模式）與 §3.1（雙語標記）的機器檢查。
// 只做純檢查：不讀檔，檔案存在與否只透過注入的 exists。

export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests";
export const CSP_KOFI = "default-src 'none'; script-src 'self' https://storage.ko-fi.com/cdn/scripts/overlay-widget.js; style-src 'self' 'unsafe-inline' https://storage.ko-fi.com/cdn/; img-src 'self' https://storage.ko-fi.com/cdn/; frame-src https://ko-fi.com; base-uri 'none'; form-action 'none'; upgrade-insecure-requests";
export const KOFI_SCRIPT_SRC = 'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js';
export const KOFI_PAGES = Object.freeze(['index.html']);
export const EXTERNAL_HOSTS = Object.freeze(['github.com', 'ko-fi.com', 'chromewebstore.google.com']);
export const PAGES = Object.freeze(['index.html', 'privacy.html']);
export const CODES = Object.freeze([
  'CSP_MISSING', 'CSP_ORDER', 'REFERRER_MISSING', 'SCRIPT_INLINE', 'SCRIPT_BAD',
  'FORBIDDEN_ELEMENT', 'FORBIDDEN_ATTR', 'RESOURCE_BAD', 'LINK_BAD', 'ANCHOR_MISSING',
  'IMG_ALT', 'LANG_ATTR', 'LANG_PAIR', 'HTML_LANG', 'TOGGLE_MISSING', 'KOFI_SCRIPT',
  'DUP_ATTR',
]);

const SCRIPT_SRC = /^assets\/[a-z0-9-]+\.js$/;
const SAFE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9_.\/-]*$/;
const FORBIDDEN_TAGS = new Set(['style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'base', 'applet', 'portal']);
// 出現在 <head> 內的合法元素；遇到集合以外的元素（含 <body>）就代表 body 已開始
const HEAD_CONTENT_TAGS = new Set(['html', 'head', 'title', 'meta', 'link', 'script', 'style', 'base', 'noscript', 'template']);
const FORBIDDEN_ATTRS = new Set(['style', 'target', 'srcdoc', 'srcset', 'formaction']);
const LANG_ZH = 'zh-Hant';
const LANG_EN = 'en';
const CLASS_ZH = 'l-zh';
const CLASS_EN = 'l-en';
const TOGGLE_ID = 'lang-toggle';
const LINK_FORBIDDEN_CHARS = /[\s\\\u0000-\u001f]/;
const ANCHOR_HREF = /^#[A-Za-z][A-Za-z0-9_-]*$/;
// 文件結構（SITE-SPEC §6-1）的標籤名：ASCII 字母開頭，到第一個 HTML 空白、/ 或 > 為止（<header> 不是 <head>；</html x> 也算 </html>）
const TAG_NAME = /[A-Za-z][^\t\n\f\r />]*/y;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PAGE_HREF = new RegExp(`^(${PAGES.map(escapeRegExp).join('|')})(\\?lang=(${LANG_ZH}|${LANG_EN}))?(#[A-Za-z][A-Za-z0-9_-]*)?$`);

const lower = (value) => value?.toLowerCase();

// 屬性名統一轉小寫；同名屬性只保留第一個值（與瀏覽器一致），並回報 hasDuplicate
function attributesOf(el) {
  const attrs = new Map();
  let hasDuplicate = false;
  for (const [name, value] of el.attributes) {
    const key = name.toLowerCase();
    if (attrs.has(key)) hasDuplicate = true;
    else attrs.set(key, value);
  }
  return { attrs, hasDuplicate };
}

function classesOf(attrs) {
  return (attrs.get('class') ?? '').split(/\s+/);
}

// 位置規則（SITE-SPEC §6-1、§6-2）：只在 <head> 內、不在 <template> 內、body 開始之前、文件結構合格才算數
function inHeadScope(state) {
  return state.headDepth > 0 && state.templateDepth === 0 && !state.bodyStarted && !state.structureBad;
}

// CSP 與 referrer meta 都套用同一個位置規則；瀏覽器不會套用 head 之外的 meta
function recordMeta(attrs, state) {
  if (
    lower(attrs.get('http-equiv')) === 'content-security-policy'
    && attrs.get('content') === (state.kofi ? CSP_KOFI : CSP)
    && inHeadScope(state)
  ) {
    state.cspSeen = true;
  }
  if (lower(attrs.get('name')) === 'referrer' && attrs.get('content') === 'no-referrer' && inHeadScope(state)) {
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

// 原始字串的 authority（scheme 之後、略過所有開頭斜線，到第一個 / ? # 之前）不得含 ':'；URL.port 會把 :443 正規化成空字串，所以必須看原始字串。
// WHATWG 對 special scheme 會忽略 // 之後多出的斜線，所以不能只取第一個 // 之後的部分
function isRawAuthorityPlain(href) {
  const rest = href.slice(href.indexOf(':') + 1).replace(/^\/+/, '');
  return !rest.split(/[\/?#]/, 1)[0].includes(':');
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
    && url.port === ''
    && isRawAuthorityPlain(href);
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
  const { attrs, hasDuplicate } = attributesOf(el);
  // template 內的元素屬於 template 內容，不代表 body 已開始（templateDepth 在 '*' 之前已遞增）
  if (state.templateDepth === 0 && !HEAD_CONTENT_TAGS.has(tag)) state.bodyStarted = true;
  if (hasDuplicate) state.codes.add('DUP_ATTR');
  recordFacts(tag, attrs, state);
  checkElement(tag, attrs, state);
}

// head 內的非空白文字會讓瀏覽器結束 head（SITE-SPEC §6-1）；非空白＝除 HTML 的 ASCII 空白（tab、LF、FF、CR、空格）以外的字元，所以不能用 trim()（它會把 U+00A0 當空白）；title、script、style、noscript、template 的內容不算
function inspectDocumentText(chunk, state) {
  if (state.templateDepth === 0 && state.rawTextDepth === 0 && /[^\t\n\f\r ]/.test(chunk.text)) state.bodyStarted = true; // nosemgrep: ajinabraham.njsscan.dos.regex_dos.regex_dos -- 誤報：/[^\t\n\f\r ]/ 只是單一否定字元類，沒有量詞與選擇分支，匹配是線性時間；輸入是 repo 內的 HTML 檔，不是使用者輸入
}

// 進入元素時深度加一，結束標籤時減一；用整數深度計數，巢狀 <template> 結束時才不會提早歸零
function trackDepth(el, state, key) {
  state[key]++;
  el.onEndTag(() => {
    state[key]--;
  });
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

// 去掉註解與文字後的標籤序列（開始標籤的屬性保留，由 tokenizeTags 依引號略過）：註解、文字與屬性值裡的 < 不會被當成標籤
async function tagSkeleton(html) {
  return new HTMLRewriter()
    .onDocument({ comments: (c) => c.remove(), text: (t) => t.remove() })
    .transform(new Response(html))
    .text();
}

// WHATWG 屬性狀態（SITE-SPEC §6-1）：只在「值之前」遇到的 " 或 ' 才開始引號值；TAG_END 表示這個 > 結束標籤
const ATTR = Object.freeze({
  BEFORE_NAME: 'BEFORE_NAME',
  NAME: 'NAME',
  AFTER_NAME: 'AFTER_NAME',
  BEFORE_VALUE: 'BEFORE_VALUE',
  DQ: 'DQ',
  SQ: 'SQ',
  AFTER_QUOTED: 'AFTER_QUOTED',
  UNQUOTED: 'UNQUOTED',
  TAG_END: 'TAG_END',
});
const HTML_WS = '\t\n\f\r ';

// 一個字元的屬性狀態轉移（WHATWG「attribute name」「before／after attribute value」等狀態）；DQ、SQ 內的 > 只是字元
// NAME 與 AFTER_NAME、BEFORE_NAME 與 AFTER_QUOTED 的轉移相同，合併成同一個 case
function nextAttrState(state, ch) {
  if (state === ATTR.DQ) return ch === '"' ? ATTR.AFTER_QUOTED : ATTR.DQ;
  if (state === ATTR.SQ) return ch === "'" ? ATTR.AFTER_QUOTED : ATTR.SQ;
  if (ch === '>') return ATTR.TAG_END;
  const ws = HTML_WS.includes(ch);
  switch (state) {
    case ATTR.BEFORE_NAME:
    case ATTR.AFTER_QUOTED:
      return ws || ch === '/' ? ATTR.BEFORE_NAME : ATTR.NAME;
    case ATTR.NAME:
    case ATTR.AFTER_NAME:
      if (ws) return ATTR.AFTER_NAME;
      if (ch === '/') return ATTR.BEFORE_NAME;
      return ch === '=' ? ATTR.BEFORE_VALUE : ATTR.NAME;
    case ATTR.BEFORE_VALUE:
      if (ws) return ATTR.BEFORE_VALUE;
      if (ch === '"') return ATTR.DQ;
      return ch === "'" ? ATTR.SQ : ATTR.UNQUOTED;
    case ATTR.UNQUOTED:
      return ws ? ATTR.BEFORE_NAME : ATTR.UNQUOTED;
  }
}

// 從 from（標籤名結束後的位置）起逐字推進屬性狀態，回傳結束 > 之後的位置；找不到回傳 s.length（SITE-SPEC §6-1「文件結構」，開始與結束標籤共用）
function skipToTagEnd(s, from) {
  let state = ATTR.BEFORE_NAME;
  for (let i = from; i < s.length; i++) {
    state = nextAttrState(state, s[i]);
    if (state === ATTR.TAG_END) return i + 1;
  }
  return s.length;
}

// 從 < 的位置切出一個標籤並推入 tokens，回傳下一個掃描位置；<!…> 整段略過，不是標籤名的 < 只前進一格
function scanTagAt(s, lt, tokens) {
  // 與 WHATWG 相同，<!…> 到第一個 > 為止（不辨識引號）
  if (s[lt + 1] === '!') {
    const end = s.indexOf('>', lt + 2);
    return end === -1 ? s.length : end + 1;
  }
  const close = s[lt + 1] === '/';
  TAG_NAME.lastIndex = close ? lt + 2 : lt + 1;
  const match = TAG_NAME.exec(s);
  if (match === null) return lt + 1;
  tokens.push({ close, name: match[0].toLowerCase() });
  return skipToTagEnd(s, TAG_NAME.lastIndex);
}

// 依序切出標籤（SITE-SPEC §6-1「文件結構」）：只留是否為結束標籤與標籤名，屬性一律忽略；結束標籤以名稱判斷
function tokenizeTags(skeleton) {
  const tokens = [];
  let i = skeleton.indexOf('<');
  while (i !== -1) {
    i = scanTagAt(skeleton, i, tokens);
    i = skeleton.indexOf('<', i);
  }
  return tokens;
}

// 第一個開始標籤的索引，沒有則 -1
function firstOpenIndex(tokens, name) {
  return tokens.findIndex((t) => !t.close && t.name === name);
}

// 所有符合的結束標籤索引
function closeIndexes(tokens, name) {
  return tokens.flatMap((t, i) => (t.close && t.name === name ? [i] : []));
}

// </html>：超過一次，或唯一的一個後面還有任何標籤
function htmlMisplaced(tokens) {
  const closes = closeIndexes(tokens, 'html');
  if (closes.length > 1) return true;
  return closes.length === 1 && closes[0] < tokens.length - 1;
}

// </head>：超過一次，或唯一的一個位於第一個 <head> 開始標籤之前（或沒有 <head> 開始標籤）
function headMisplaced(tokens) {
  const closes = closeIndexes(tokens, 'head');
  if (closes.length > 1) return true;
  if (closes.length === 0) return false;
  const open = firstOpenIndex(tokens, 'head');
  return open === -1 || closes[0] < open;
}

// <head> 開始標籤超過一次：瀏覽器會忽略第二個 <head>，其中的 meta 不在 head 裡（SITE-SPEC §6-1「文件結構」）
function headOpenRepeated(tokens) {
  return tokens.filter((t) => !t.close && t.name === 'head').length > 1;
}

// </body>：超過一次，或唯一的一個位於第一個 <body> 開始標籤之前（或沒有），或其後的標籤不是空的也不是恰好一個 </html>
// </body> 早於 <body> 時其後必有 <body>，由下方「其後還有其他標籤」條件涵蓋（SITE-SPEC §6-1）
function bodyMisplaced(tokens) {
  const closes = closeIndexes(tokens, 'body');
  if (closes.length > 1) return true;
  if (closes.length === 0) return false;
  const [close] = closes;
  const open = firstOpenIndex(tokens, 'body');
  if (open === -1) return true;
  const after = tokens.slice(close + 1);
  const isHtmlClose = after.length === 1 && after[0].close && after[0].name === 'html';
  return after.length > 0 && !isHtmlClose;
}

// 文件結構（SITE-SPEC §6-1「文件結構」）：tokens 是 tokenizeTags 的結果；任一條件成立就回傳 true（fail-closed）
function hasMisplacedEndTag(tokens) {
  return htmlMisplaced(tokens) || headMisplaced(tokens) || bodyMisplaced(tokens) || headOpenRepeated(tokens);
}

// fail-closed：參數不合法就丟 TypeError，不回空清單；kofi 省略時當 false（一般頁，最嚴格）
export async function checkPage(html, { exists, kofi = false } = {}) {
  if (typeof html !== 'string') throw new TypeError('checkPage: html 必須是字串');
  if (typeof exists !== 'function') throw new TypeError('checkPage: exists 必須是函式');
  if (typeof kofi !== 'boolean') throw new TypeError('checkPage: kofi 必須是布林值');
  const structureBad = hasMisplacedEndTag(tokenizeTags(await tagSkeleton(html)));
  const state = {
    exists,
    kofi,
    kofiScripts: 0,
    codes: new Set(),
    cspSeen: false,
    scriptOrLinkBeforeCsp: false,
    referrerSeen: false,
    structureBad,
    headDepth: 0,
    templateDepth: 0,
    rawTextDepth: 0,
    bodyStarted: false,
    ids: new Set(),
    anchorTargets: [],
    zhCount: 0,
    enCount: 0,
    htmlAttrs: null,
    toggles: [],
  };
  // head／template 的 handler 必須在 '*' 之前註冊，計數才會先於 meta 的檢查
  const rewriter = new HTMLRewriter()
    .on('head', { element: (el) => trackDepth(el, state, 'headDepth') })
    .on('template', { element: (el) => trackDepth(el, state, 'templateDepth') })
    .on('title, script, style, noscript', { element: (el) => trackDepth(el, state, 'rawTextDepth') })
    .on('*', { element: (el) => inspectElement(el, state) })
    .on('script', { text: (chunk) => inspectScriptText(chunk, state) })
    .onDocument({ text: (chunk) => inspectDocumentText(chunk, state) });
  await rewriter.transform(new Response(html)).text();
  finishPage(state);
  return [...state.codes].sort();
}
