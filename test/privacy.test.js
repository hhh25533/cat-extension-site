// privacy.html 與 README.md 的內容與結構測試：SITE-SPEC §4.3、§5、§6，驗收 AC-S4、AC-S6、AC-S8。

import { describe, test, expect } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkPage, KOFI_SCRIPT_SRC, PAGES } from './page-rules.js';
import { KOFI_ACCOUNT } from '../assets/kofi.js';
import { ROOT, exists, pageText, readRepoFile } from './helpers.js';

const PAGE = 'privacy.html';
const README = 'README.md';
const TEXT = JSON.parse(readRepoFile('test/fixtures/privacy-text.json'));
const ISSUES_URL = 'https://github.com/hhh25533/cat-extension-site/issues';
// SITE-SPEC §5「網站說明」的中英文案（逐字）
const NOTICE_ZH = '這份隱私權政策說明的是 Pixel Pets 擴充功能。本網站的首頁另外會從 Ko-fi 載入贊助按鈕，詳見首頁的「隱私」一節；這一頁不載入任何第三方內容。';
const NOTICE_EN = "This privacy policy covers the Pixel Pets extension. Separately, this website's home page loads a support button from Ko-fi; see the Privacy section of the home page. This page loads no third-party content.";
// SITE-SPEC §5 的 <title> 逐字（en dash 是 U+2013）
const PRIVACY_TITLE = '隱私權政策 Privacy Policy – Pixel Pets 像素寵物';

describe('privacy.html（隱私權政策）', () => {
  // Y1：AC-S4、AC-S6，privacy.html 通過檢查器全部規則（含雙語成對、lang 與 class 一致）
  test('Y1 checkPage 對 privacy.html 回傳空清單', async () => {
    expect(await checkPage(readRepoFile(PAGE), { exists })).toEqual([]);
  });

  // Y2：AC-S8，正本的中英文字串逐字出現（fixture 共 76 個；不得刪減 fixture 來讓測試變綠）
  test('Y2 pageText 含 privacy-text.json 的每一個中英文字串', async () => {
    const text = await pageText(readRepoFile(PAGE));
    const all = [...TEXT.zh, ...TEXT.en];
    expect(all.length).toBe(76);
    for (const s of all) expect(text).toContain(s);
  });

  // Y3：AC-S8，沒有 TODO、沒有 HTML 註解、沒有 Buy Me a Coffee 連結
  test('Y3 privacy.html 不含 TODO（不分大小寫）、<!--、buymeacoffee', () => {
    const html = readRepoFile(PAGE);
    expect(html).not.toMatch(/todo/i);
    expect(html).not.toContain('<!--');
    expect(html).not.toContain('buymeacoffee');
  });

  // Y5：AC-S4，頁首與頁尾有回首頁連結（至少 2 個 index.html），聯絡網址是連結
  test('Y5 privacy.html 的 <a href> 含 index.html 至少 2 個，且含 issues 網址', async () => {
    const hrefs = [];
    const rewriter = new HTMLRewriter().on('a', { element(el) { hrefs.push(el.getAttribute('href')); } });
    await rewriter.transform(new Response(readRepoFile(PAGE))).text();
    expect(hrefs.filter((h) => h === 'index.html').length).toBeGreaterThanOrEqual(2);
    expect(hrefs).toContain(ISSUES_URL);
  });

  // Y6：AC-S6，article 成對（中一個、英一個），每個 article 內恰有 1 個 table
  test('Y6 privacy.html 的 article 恰好 2 個（l-zh 與 l-en 各一），每個內恰有 1 個 table', async () => {
    const articles = [];
    let open = null;
    const rewriter = new HTMLRewriter()
      .on('article', {
        element(el) {
          open = { cls: el.getAttribute('class'), lang: el.getAttribute('lang'), tables: 0 };
          articles.push(open);
          el.onEndTag(() => { open = null; });
        },
      })
      .on('table', { element() { if (open) open.tables++; } });
    await rewriter.transform(new Response(readRepoFile(PAGE))).text();
    expect(articles.length).toBe(2);
    const zh = articles.find((a) => a.cls === 'l-zh');
    const en = articles.find((a) => a.cls === 'l-en');
    expect(zh).toBeDefined();
    expect(en).toBeDefined();
    expect(zh.lang).toBe('zh-Hant');
    expect(en.lang).toBe('en');
    expect(zh.tables).toBe(1);
    expect(en.tables).toBe(1);
  });

  // Y8：AC-S8，privacy.html 含 §5 網站說明的中英文案
  test('Y8 pageText 含 NOTICE_ZH 與 NOTICE_EN', async () => {
    const text = await pageText(readRepoFile(PAGE));
    expect(text).toContain(NOTICE_ZH);
    expect(text).toContain(NOTICE_EN);
  });

  // Y9：AC-S8，aside#site-notice 恰好 1 個、在第一個 article 之前（article 之外）、中英各一段、連結恰 2 個且都指向 index.html#privacy
  test('Y9 aside#site-notice 恰好 1 個，在 article 之前，內含中英各 1 段，連結都是 index.html#privacy', async () => {
    const order = [];
    const hrefs = [];
    const counts = { zh: 0, en: 0 };
    const rewriter = new HTMLRewriter()
      .on('article', { element() { order.push('article'); } })
      .on('aside#site-notice', { element() { order.push('aside'); } })
      .on('aside#site-notice p.l-zh', { element() { counts.zh++; } })
      .on('aside#site-notice p.l-en', { element() { counts.en++; } })
      .on('aside#site-notice a', { element(el) { hrefs.push(el.getAttribute('href')); } });
    await rewriter.transform(new Response(readRepoFile(PAGE))).text();
    expect(order.filter((t) => t === 'aside').length).toBe(1);
    expect(order.indexOf('aside')).toBeLessThan(order.indexOf('article'));
    expect(hrefs).toEqual(['index.html#privacy', 'index.html#privacy']);
    expect(counts).toEqual({ zh: 1, en: 1 });
  });

  // Y10：AC-S8、AC-S11，privacy.html 沒有 Ko-fi script、原始碼不含 storage.ko-fi.com 與 TODO_FILL（防退化）
  test('Y10 privacy.html 的所有 script 的 src 都不是 Ko-fi 網址，原始碼不含 storage.ko-fi.com 與 TODO_FILL', async () => {
    const html = readRepoFile(PAGE);
    const srcs = [];
    const rewriter = new HTMLRewriter().on('script', { element(el) { srcs.push(el.getAttribute('src')); } });
    await rewriter.transform(new Response(html)).text();
    expect(srcs).not.toContain(KOFI_SCRIPT_SRC);
    expect(html).not.toContain('storage.ko-fi.com');
    expect(html).not.toContain('TODO_FILL');
  });

  // Y12：AC-S7，privacy.html 的 <title> 恰好一個，逐元素 trim 後逐字等於 §5
  test('Y12 privacy.html 的 title 恰好一個，文字逐字等於 §5', async () => {
    const titles = [];
    const rewriter = new HTMLRewriter().on('title', {
      element() { titles.push(''); },
      text(t) { titles[titles.length - 1] += t.text; },
    });
    await rewriter.transform(new Response(readRepoFile(PAGE))).text();
    expect(titles.map((s) => s.trim())).toEqual([PRIVACY_TITLE]);
  });

  // Y13：AC-S11，privacy.html 恰好一個 script（assets/main.js 的 module）與一個 rel=stylesheet 的 link（assets/style.css）
  test('Y13 privacy.html 的 script 只有 {type: module, src: assets/main.js}，stylesheet link 只有 {rel: stylesheet, href: assets/style.css}', async () => {
    const scripts = [];
    const stylesheets = [];
    const rewriter = new HTMLRewriter()
      .on('script', { element(el) { scripts.push(Object.fromEntries([...el.attributes])); } })
      .on('link', {
        element(el) {
          const attrs = Object.fromEntries([...el.attributes]);
          if (attrs.rel === 'stylesheet') stylesheets.push(attrs);
        },
      });
    await rewriter.transform(new Response(readRepoFile(PAGE))).text();
    expect(scripts).toEqual([{ type: 'module', src: 'assets/main.js' }]);
    expect(stylesheets).toEqual([{ rel: 'stylesheet', href: 'assets/style.css' }]);
  });
});

describe('頁面集合與 README.md', () => {
  // Y4：SITE-SPEC §2，PAGES 裡列的每個檔都存在
  test('Y4 PAGES 的每個檔都存在於 repo', () => {
    for (const page of PAGES) expect(existsSync(join(ROOT, page))).toBe(true);
  });

  // Y7：SITE-SPEC §4.3、§5，README 說明 Ko-fi 與隱私同步、列出 TODO_FILL，且不含 BMC、私有 repo 網址或本機路徑
  test('Y7 README.md 含 Ko-fi 與隱私同步說明、TODO_FILL 清單，且不含 BMC、私有 repo 網址或本機路徑', () => {
    const readme = readRepoFile(README);
    for (const s of [
      'kofi-link',
      'KOFI_ACCOUNT',
      'KOFI_OPTIONS',
      'assets/kofi.js',
      'https://ko-fi.com/findingfun',
      'aside#site-notice',
      'TODO_FILL:',
      'bun test',
      'docs/store/PRIVACY-POLICY.md',
      'https://hhh25533.github.io/cat-extension-site/',
    ]) expect(readme).toContain(s);
    for (const s of [
      '/' + 'Users/',
      'hhh25533/cat-extension' + '.git',
      'github.com/hhh25533/cat-extension' + '/',
      'buymeacoffee',
      'bmc-link',
    ]) {
      expect(readme).not.toContain(s);
    }
  });

  // Y11：§4.1／§4.3，逐一精確比對（Y7 的 toContain 是前綴比對，攔不到帳號多一個字元這類回退；L3 round1 F3）。
  // L3 round2：權杖完整擷取＋URL 解析，封住 %編碼、大寫主機、子網域、查詢字串。
  test('Y11 README 每個 Ko-fi 網址（任何大小寫、子網域、編碼）都精確等於 https://ko-fi.com/ + KOFI_ACCOUNT', () => {
    const tokens = readRepoFile(README).match(/https?:\/\/[^\s<>()"'`\]]+/gi) ?? [];
    const kofiUrls = tokens.filter((token) => {
      // 結尾點（含 %2e）正規化：URL 會把 ko-fi.com%2e 解成主機 ko-fi.com.，不去掉結尾點就會漏篩。
      const host = new URL(token).hostname.replace(/\.+$/, '');
      return (host === 'ko-fi.com' || host.endsWith('.ko-fi.com')) && token !== KOFI_SCRIPT_SRC;
    });
    expect(kofiUrls.length).toBeGreaterThanOrEqual(1);
    expect(kofiUrls).toEqual(kofiUrls.map(() => 'https://ko-fi.com/' + KOFI_ACCOUNT));
  });
});
