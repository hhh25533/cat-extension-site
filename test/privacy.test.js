// privacy.html 與 README.md 的內容與結構測試：SITE-SPEC §4.2、§5、§6，驗收 AC-S4、AC-S6、AC-S8。

import { describe, test, expect } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkPage, PAGES } from './page-rules.js';
import { ROOT, exists, pageText, readRepoFile } from './helpers.js';

const PAGE = 'privacy.html';
const README = 'README.md';
const TEXT = JSON.parse(readRepoFile('test/fixtures/privacy-text.json'));
const ISSUES_URL = 'https://github.com/hhh25533/cat-extension-site/issues';

describe('privacy.html（隱私權政策）', () => {
  // Y1：AC-S4、AC-S6，privacy.html 通過檢查器全部規則（含雙語成對、lang 與 class 一致）
  test('Y1 checkPage 對 privacy.html 回傳空清單', async () => {
    expect(await checkPage(readRepoFile(PAGE), { exists })).toEqual([]);
  });

  // Y2：AC-S8，正本的中英文字串逐字出現（fixture 共 74 個；不得刪減 fixture 來讓測試變綠）
  test('Y2 pageText 含 privacy-text.json 的每一個中英文字串', async () => {
    const text = await pageText(readRepoFile(PAGE));
    const all = [...TEXT.zh, ...TEXT.en];
    expect(all.length).toBe(74);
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
});

describe('頁面集合與 README.md', () => {
  // Y4：SITE-SPEC §2，PAGES 裡列的每個檔都存在
  test('Y4 PAGES 的每個檔都存在於 repo', () => {
    for (const page of PAGES) expect(existsSync(join(ROOT, page))).toBe(true);
  });

  // Y7：SITE-SPEC §4.2，README 說明 BMC 替換與隱私同步，且不洩漏私有 repo 網址或本機路徑
  test('Y7 README.md 含必要說明，且不含私有 repo 網址或本機路徑', () => {
    const readme = readRepoFile(README);
    for (const s of [
      'bmc-link',
      'https://www.buymeacoffee.com/<your-username>',
      'bun test',
      'docs/store/PRIVACY-POLICY.md',
      'https://hhh25533.github.io/cat-extension-site/',
    ]) expect(readme).toContain(s);
    for (const s of ['/Users/', 'hhh25533/cat-extension.git', 'github.com/hhh25533/cat-extension/']) {
      expect(readme).not.toContain(s);
    }
  });
});
