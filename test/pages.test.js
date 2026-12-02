// index.html 的內容與結構測試：SITE-SPEC §3.1、§4、§4.1、§6，驗收 AC-S4、AC-S6、AC-S7、AC-S9。

import { describe, test, expect } from 'bun:test';
import { readdirSync } from 'node:fs';
import { checkPage, CSP } from './page-rules.js';
import { ROOT, exists, pageText, readRepoFile } from './helpers.js';

const COPY = JSON.parse(readRepoFile('test/fixtures/index-copy.json'));
const LOCKFILES = ['bun.lock', 'bun.lockb', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'];
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const HIDE_ZH = /html\[data-lang="en"\]\s+\.l-zh\s*\{\s*display:\s*none;?\s*\}/;
const HIDE_EN = /html\[data-lang="zh-Hant"\]\s+\.l-en\s*\{\s*display:\s*none;?\s*\}/;

/** 計算 needle 在 text 裡出現的次數。 */
const occurrences = (text, needle) => text.split(needle).length - 1;

/** 對整份 HTML 中符合 selector 的元素逐一呼叫 onElement（元素物件只在回呼內有效）。 */
async function eachElement(html, selector, onElement) {
  await new HTMLRewriter().on(selector, { element: onElement }).transform(new Response(html)).text();
}

/** 收集符合 selector 的元素內文字，空白正規化後回傳。 */
async function textOf(html, selector) {
  const chunks = [];
  const rewriter = new HTMLRewriter().on(selector, { text(t) { chunks.push(t.text); } });
  await rewriter.transform(new Response(html)).text();
  return chunks.join('').replace(/\s+/g, ' ').trim();
}

describe('index.html（雙語說明頁）', () => {
  // X1：AC-S4，index.html 通過檢查器全部規則
  test('X1 checkPage 對 index.html 回傳空清單', async () => {
    expect(await checkPage(readRepoFile('index.html'), { exists })).toEqual([]);
  });

  // X2：AC-S7，§4 全部文案逐字出現
  test('X2 pageText 含 index-copy.json 的每一個中英文字串', async () => {
    const text = await pageText(readRepoFile('index.html'));
    for (const s of [...COPY.zh, ...COPY.en]) expect(text).toContain(s);
  });

  // X3：AC-S7，全站只出現一次 buymeacoffee.com
  test('X3 全站 buymeacoffee.com 合計恰好出現 1 次', () => {
    const files = ['index.html', 'assets/style.css', 'assets/lang.js', 'assets/main.js'];
    if (exists('privacy.html')) files.push('privacy.html');
    const count = files.reduce((n, f) => n + occurrences(readRepoFile(f), 'buymeacoffee.com'), 0);
    expect(count).toBe(1);
  });

  // X4：AC-S7，BMC 連結是 a#bmc-link，https、白名單主機、文字成對
  test('X4 a#bmc-link 恰好一個，class 含 bmc，https 白名單主機，文字成對', async () => {
    const html = readRepoFile('index.html');
    const links = [];
    await eachElement(html, 'a#bmc-link', (el) => links.push({ cls: el.getAttribute('class'), href: el.getAttribute('href') }));
    expect(links.length).toBe(1);
    const [{ cls, href }] = links;
    expect((cls ?? '').split(/\s+/)).toContain('bmc');
    const url = new URL(href);
    expect(url.protocol).toBe('https:');
    expect(['www.buymeacoffee.com', 'buymeacoffee.com']).toContain(url.hostname);
    expect(await textOf(html, '#bmc-link .l-zh')).toBe('請我喝杯咖啡');
    expect(await textOf(html, '#bmc-link .l-en')).toBe('Buy Me a Coffee');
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
    expect(ids).toEqual(expect.arrayContaining(['features', 'privacy', 'language', 'support', 'lang-toggle', 'bmc-link']));
    expect(hrefs.filter((h) => h === 'privacy.html').length).toBeGreaterThanOrEqual(2);
    expect(hrefs).toContain('https://github.com/hhh25533/cat-extension-site/issues');
  });

  // X6：AC-S6，style.css 的兩條隱藏規則；不載入外部資源
  test('X6 style.css 有兩條獨立的隱藏規則，沒有 @import 與 url(', () => {
    const css = readRepoFile('assets/style.css');
    expect(css).toMatch(HIDE_ZH);
    expect(css).toMatch(HIDE_EN);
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

  // X8：§6 第 1 條，CSP meta 逐字等於 CSP 常數
  test('X8 index.html 的 CSP meta content 嚴格等於 CSP', async () => {
    const contents = [];
    const rewriter = new HTMLRewriter().on('meta', {
      element(el) {
        if ((el.getAttribute('http-equiv') ?? '').toLowerCase() === 'content-security-policy') {
          contents.push(el.getAttribute('content'));
        }
      },
    });
    await rewriter.transform(new Response(readRepoFile('index.html'))).text();
    expect(contents).toEqual([CSP]);
  });
});
