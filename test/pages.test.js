// index.html 的內容與結構測試：SITE-SPEC §3.1、§4、§4.1、§4.2、§6、§7，驗收 AC-S4、AC-S6、AC-S7、AC-S9、AC-S11、AC-S12。

import { describe, test, expect } from 'bun:test';
import { readdirSync } from 'node:fs';
import { checkPage, CSP_KOFI, KOFI_PAGES, KOFI_SCRIPT_SRC } from './page-rules.js';
import { KOFI_ACCOUNT } from '../assets/kofi.js';
import { ROOT, exists, pageText, readRepoFile } from './helpers.js';

const COPY = JSON.parse(readRepoFile('test/fixtures/index-copy.json'));
const LOCKFILES = ['bun.lock', 'bun.lockb', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'];
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const HIDE_ZH = /html\[data-lang="en"\]\s+\.l-zh\s*\{\s*display:\s*none;?\s*\}/;
const HIDE_EN = /html\[data-lang="zh-Hant"\]\s+\.l-en\s*\{\s*display:\s*none;?\s*\}/;
// SITE-SPEC §4 的 <title> 與 meta[name=description] 逐字
const TITLE = 'Pixel Cat 像素貓｜有貓相伴的工作日常';
const DESCRIPTION = '讓 Pixel Cat 像素貓 Chrome 擴充功能陪你工作，在網頁角落散步、打盹，也提醒你喝水與伸展。Bring a little warmth to your browser with a pixel cat that keeps you company and nudges you to take a break.';

/** 對整份 HTML 中符合 selector 的元素逐一呼叫 onElement（元素物件只在回呼內有效）。 */
async function eachElement(html, selector, onElement) {
  await new HTMLRewriter().on(selector, { element: onElement }).transform(new Response(html)).text();
}

/** 收集符合 selector 的每個元素的文字（只 trim，不合併內部空白），依文件順序回傳。 */
async function rawTextsOf(html, selector) {
  const texts = [];
  const rewriter = new HTMLRewriter().on(selector, {
    element() { texts.push(''); },
    text(t) { texts[texts.length - 1] += t.text; },
  });
  await rewriter.transform(new Response(html)).text();
  return texts.map((s) => s.trim());
}

/** 收集符合 selector 的每個元素的文字（各自空白正規化），依文件順序回傳。 */
async function textsOf(html, selector) {
  return (await rawTextsOf(html, selector)).map((s) => s.replace(/\s+/g, ' ').trim());
}

/** 收集符合 selector 的元素內文字，空白正規化後回傳。 */
async function textOf(html, selector) {
  return (await textsOf(html, selector)).join('');
}

/** href 能解析成絕對網址時回傳主機名稱；相對網址、缺少 href 一律回傳 null。 */
function hostOf(href) {
  try {
    return new URL(href).hostname;
  } catch {
    return null;
  }
}

describe('index.html（雙語說明頁）', () => {
  // X1：AC-S4，index.html 通過檢查器全部規則（widget 頁模式）
  test('X1 checkPage 對 index.html 回傳空清單', async () => {
    expect(KOFI_PAGES).toContain('index.html');
    expect(await checkPage(readRepoFile('index.html'), { exists, kofi: KOFI_PAGES.includes('index.html') })).toEqual([]);
  });

  // X2：AC-S7，§4 全部文案逐字出現
  test('X2 pageText 含 index-copy.json 的每一個中英文字串', async () => {
    const text = await pageText(readRepoFile('index.html'));
    for (const s of [...COPY.zh, ...COPY.en]) expect(text).toContain(s);
  });

  // X3：AC-S7，全站唯一的 Ko-fi 連結是 a#kofi-link；全站不含 buymeacoffee／bmc-link
  test('X3 全站唯一的 Ko-fi 連結是 a#kofi-link，且全站不含 buymeacoffee／bmc-link', async () => {
    const kofiLinkIds = [];
    for (const f of ['index.html', 'privacy.html']) {
      await eachElement(readRepoFile(f), 'a', (el) => {
        if (hostOf(el.getAttribute('href')) === 'ko-fi.com') kofiLinkIds.push(el.getAttribute('id'));
      });
    }
    expect(kofiLinkIds).toEqual(['kofi-link']);
    const files = ['index.html', 'privacy.html', 'assets/style.css', 'assets/lang.js', 'assets/main.js', 'assets/kofi.js', 'README.md'];
    const hits = files.filter((f) => {
      const text = readRepoFile(f);
      return text.includes('buymeacoffee') || text.includes('bmc-link');
    });
    expect(hits).toEqual([]);
  });

  // X4：AC-S7，Ko-fi 連結是 a#kofi-link，class 含 kofi，href 等於 https://ko-fi.com/ + KOFI_ACCOUNT，文字成對
  test('X4 a#kofi-link 恰好一個，class 含 kofi，href 等於 https://ko-fi.com/ + KOFI_ACCOUNT，文字成對', async () => {
    const html = readRepoFile('index.html');
    const links = [];
    await eachElement(html, 'a#kofi-link', (el) => links.push({ cls: el.getAttribute('class'), href: el.getAttribute('href') }));
    expect(links.length).toBe(1);
    const [{ cls, href }] = links;
    expect((cls ?? '').split(/\s+/)).toContain('kofi');
    expect(href).toBe('https://ko-fi.com/' + KOFI_ACCOUNT);
    expect(await textOf(html, '#kofi-link .l-zh')).toBe('在 Ko-fi 支持我');
    expect(await textOf(html, '#kofi-link .l-en')).toBe('Support me on Ko-fi');
  });

  // X5：AC-S7，必要的 id 與連結都在
  test('X5 必要的 id 與 a[href] 都存在', async () => {
    const html = readRepoFile('index.html');
    const ids = [];
    const hrefs = [];
    const rewriter = new HTMLRewriter().on('*', {
      element(el) {
        const id = el.getAttribute('id');
        if (id !== null) ids.push(id);
        if (el.tagName === 'a') hrefs.push(el.getAttribute('href'));
      },
    });
    await rewriter.transform(new Response(html)).text();
    expect(ids).toEqual(expect.arrayContaining(['features', 'privacy', 'language', 'support', 'lang-toggle', 'kofi-link']));
    expect(hrefs.filter((h) => h === 'privacy.html').length).toBeGreaterThanOrEqual(2);
    expect(hrefs).toContain('https://github.com/hhh25533/cat-extension-site/issues');
  });

  // X6：AC-S6，style.css 的兩條隱藏規則（不在 CSS 註解內）；不載入外部資源
  test('X6 style.css 有兩條獨立的隱藏規則（排除註解），沒有 @import 與 url(', () => {
    const css = readRepoFile('assets/style.css');
    const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(cssNoComments).toMatch(HIDE_ZH);
    expect(cssNoComments).toMatch(HIDE_EN);
    expect(css).not.toContain('@import');
    expect(css).not.toContain('url(');
  });

  // X7：AC-S9，無依賴、無 lockfile（防退化；派工時即成立，非先紅）
  test('X7 package.json 沒有依賴欄位，repo 根目錄沒有 lockfile', () => {
    const pkg = JSON.parse(readRepoFile('package.json'));
    for (const field of DEP_FIELDS) expect(pkg).not.toHaveProperty(field);
    const rootEntries = readdirSync(ROOT);
    for (const name of LOCKFILES) expect(rootEntries).not.toContain(name);
  });

  // X8：§6 第 1 條，CSP meta 逐字等於 widget 頁的 CSP_KOFI 常數
  test('X8 index.html 的 CSP meta content 嚴格等於 CSP_KOFI', async () => {
    const contents = [];
    const rewriter = new HTMLRewriter().on('meta', {
      element(el) {
        if ((el.getAttribute('http-equiv') ?? '').toLowerCase() === 'content-security-policy') {
          contents.push(el.getAttribute('content'));
        }
      },
    });
    await rewriter.transform(new Response(readRepoFile('index.html'))).text();
    expect(contents).toEqual([CSP_KOFI]);
  });

  // X9：AC-S11，index.html 恰好 2 個 script：第 1 個只有 Ko-fi 的 src，第 2 個是 type=module 的 assets/main.js
  test('X9 index.html 恰好 2 個 script，依序為 {src: KOFI_SCRIPT_SRC} 與 {type: module, src: assets/main.js}', async () => {
    const scripts = [];
    const rewriter = new HTMLRewriter().on('script', {
      element(el) {
        scripts.push(Object.fromEntries([...el.attributes]));
      },
    });
    await rewriter.transform(new Response(readRepoFile('index.html'))).text();
    expect(scripts.length).toBe(2);
    expect(scripts[0]).toEqual({ src: KOFI_SCRIPT_SRC });
    expect(scripts[1]).toEqual({ type: 'module', src: 'assets/main.js' });
  });

  // X10：§4 隱私區塊，h3 小標中英成對；擴充功能小標在兩個 ul 之前，本網站小標在兩個 ul 之後
  test('X10 #privacy 的 h3 小標依序為 擴充功能／本網站，位置在兩個 ul 之前與之後', async () => {
    const html = readRepoFile('index.html');
    expect(await textsOf(html, '#privacy h3.l-zh')).toEqual(['擴充功能', '本網站']);
    expect(await textsOf(html, '#privacy h3.l-en')).toEqual(['The extension', 'This website']);
    const order = [];
    const rewriter = new HTMLRewriter().on('#privacy h3, #privacy ul', {
      element(el) { order.push(el.tagName); },
    });
    await rewriter.transform(new Response(html)).text();
    expect(order).toEqual(['h3', 'h3', 'ul', 'ul', 'h3', 'h3']);
  });

  // X11：AC-S12，首頁與 assets 原始碼不含 TODO_FILL（防退化；派工時即成立，非先紅）
  test('X11 index.html、assets 的原始碼都不含 TODO_FILL', () => {
    const files = ['index.html', 'assets/style.css', 'assets/lang.js', 'assets/main.js', 'assets/kofi.js'];
    expect(files.filter((f) => readRepoFile(f).includes('TODO_FILL'))).toEqual([]);
  });

  // X12：AC-S7，index.html 的 <title> 與 meta[name=description] 各恰好一個，且逐字等於 §4
  test('X12 index.html 的 title 與 meta[name=description] 各恰好一個，逐字等於 §4', async () => {
    const html = readRepoFile('index.html');
    expect(await rawTextsOf(html, 'title')).toEqual([TITLE]);
    const descriptions = [];
    await eachElement(html, 'meta[name="description"]', (el) => descriptions.push(el.getAttribute('content')));
    expect(descriptions).toEqual([DESCRIPTION]);
  });

  // X13：AC-S11，index.html 恰好一個 rel=stylesheet 的 link，屬性全部等於 assets/style.css（接線斷掉就沒有樣式與語言隱藏）
  test('X13 index.html 的 stylesheet link 恰好一個，屬性等於 {rel: stylesheet, href: assets/style.css}', async () => {
    const links = [];
    const rewriter = new HTMLRewriter().on('link', {
      element(el) { links.push(Object.fromEntries([...el.attributes])); },
    });
    await rewriter.transform(new Response(readRepoFile('index.html'))).text();
    expect(links.filter((l) => l.rel === 'stylesheet')).toEqual([{ rel: 'stylesheet', href: 'assets/style.css' }]);
  });
});
