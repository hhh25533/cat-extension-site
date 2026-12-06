import { describe, test, expect } from 'bun:test';
import { checkPage, CODES, CSP } from './page-rules.js';
// 新增的常數用命名空間讀取：尚未匯出時得到 undefined（個別測試紅），而不是整檔連結失敗
import * as pageRules from './page-rules.js';

const { CSP_KOFI, KOFI_PAGES, KOFI_SCRIPT_SRC, EXTERNAL_HOSTS } = pageRules;

const VALID = await Bun.file(new URL('./fixtures/valid.html', import.meta.url)).text();
const exists = (p) => ['assets/main.js', 'assets/style.css', 'assets/icon-32.png'].includes(p);
const check = (html, ex = exists) => checkPage(html, { exists: ex });

// fixture 內的標記，逐字取自 test/fixtures/valid.html
const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests">`;
const REFERRER_META = '<meta name="referrer" content="no-referrer">';
const SCRIPT_MAIN = '<script type="module" src="assets/main.js"></script>';
const BODY_END = '</body>';

// 依序做字串替換；每一步都必須真的替換到東西，否則測試本身失效
function mutateFrom(base, ...pairs) {
  let html = base;
  for (const [from, to] of pairs) {
    const next = html.replace(from, to);
    if (next === html) throw new Error(`替換沒有發生：${JSON.stringify(from)}`);
    html = next;
  }
  return html;
}

function mutate(...pairs) {
  return mutateFrom(VALID, ...pairs);
}

// Ko-fi widget 頁：把一般頁的 CSP 換成 CSP_KOFI，並在 </head> 前加上合格的 Ko-fi script
const KOFI_SCRIPT = '<script src="' + KOFI_SCRIPT_SRC + '"></script>';
const CSP_KOFI_META = CSP_META.replace(CSP, CSP_KOFI);
if (CSP_KOFI_META === CSP_META) throw new Error('CSP_KOFI_META 替換沒有發生');
const KOFI_VALID = mutate([CSP_META, CSP_KOFI_META], [SCRIPT_MAIN, SCRIPT_MAIN + '\n' + KOFI_SCRIPT]); // nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag -- 誤報：測試用的 HTML 片段，CSP_KOFI_META 與 KOFI_SCRIPT 都由 page-rules.js 的常數組成，沒有外部輸入
const checkKofi = (html, ex = exists) => checkPage(html, { exists: ex, kofi: true });

const TABLE_CODES = [
  'CSP_MISSING', 'CSP_ORDER', 'REFERRER_MISSING', 'SCRIPT_INLINE', 'SCRIPT_BAD',
  'FORBIDDEN_ELEMENT', 'FORBIDDEN_ATTR', 'RESOURCE_BAD', 'LINK_BAD', 'ANCHOR_MISSING',
  'IMG_ALT', 'LANG_ATTR', 'LANG_PAIR', 'HTML_LANG', 'TOGGLE_MISSING', 'KOFI_SCRIPT',
];

describe('page-rules: 合規範例（AC-S5 檢查器本身）', () => {
  test('R0 合規 fixture 回傳空清單', async () => {
    expect(await check(VALID)).toEqual([]);
  });
});

describe('page-rules: CSP 與 referrer（SITE-SPEC §6 第 1、2 條）', () => {
  test('R1 CSP 少了 upgrade-insecure-requests → CSP_MISSING', async () => {
    const html = mutate(['; upgrade-insecure-requests', '']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  test('R2 整行 CSP meta 刪掉 → CSP_MISSING', async () => {
    const html = mutate([CSP_META + '\n', '']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  test('R3 CSP meta 移到 script 之後 → CSP_ORDER，且不是 CSP_MISSING', async () => {
    const html = mutate(
      [CSP_META + '\n', ''],
      [SCRIPT_MAIN + '\n', SCRIPT_MAIN + '\n' + CSP_META + '\n'],
    );
    const codes = await check(html);
    expect(codes).toContain('CSP_ORDER');
    expect(codes).not.toContain('CSP_MISSING');
  });

  test('R4 整行 referrer meta 刪掉 → REFERRER_MISSING', async () => {
    const html = mutate([REFERRER_META + '\n', '']);
    expect(await check(html)).toContain('REFERRER_MISSING');
  });
});

describe('page-rules: 內嵌程式與 script（SITE-SPEC §6 第 3 條）', () => {
  test('R5 </body> 前插入 <script>alert(1)</script> → SCRIPT_INLINE', async () => {
    const html = mutate([BODY_END, '<script>alert(1)</script>' + BODY_END]);
    expect(await check(html)).toContain('SCRIPT_INLINE');
  });

  test('R6 有 src 的 script 內插入文字 x() → SCRIPT_INLINE', async () => {
    const html = mutate(['src="assets/main.js"></script>', 'src="assets/main.js">x()</script>']);
    expect(await check(html)).toContain('SCRIPT_INLINE');
  });

  test('R7 script 缺 type="module" → SCRIPT_BAD', async () => {
    const html = mutate(['type="module" ', '']);
    expect(await check(html)).toContain('SCRIPT_BAD');
  });

  test('R8 script src 是外部網址 → SCRIPT_BAD', async () => {
    const html = mutate(['src="assets/main.js"', 'src="https://cdn.example.com/x.js"']);
    expect(await check(html)).toContain('SCRIPT_BAD');
  });

  test('R9 script src 指向不存在的檔案 → SCRIPT_BAD', async () => {
    const html = mutate(['src="assets/main.js"', 'src="assets/missing.js"']);
    expect(await check(html)).toContain('SCRIPT_BAD');
  });
});

describe('page-rules: 禁止的元素與屬性（SITE-SPEC §6 第 3、4 條）', () => {
  const FORBIDDEN_ELEMENTS = [
    '<style>p{}</style>',
    '<iframe src="x"></iframe>',
    '<form></form>',
    '<base href="/">',
    '<object></object>',
    '<embed>',
    '<meta http-equiv="refresh" content="0">',
    '<frame src="x">',
    '<frameset></frameset>',
    '<applet></applet>',
    '<portal src="x"></portal>',
  ];
  for (const el of FORBIDDEN_ELEMENTS) {
    test(`R10 </body> 前插入 ${el} → FORBIDDEN_ELEMENT`, async () => {
      const html = mutate([BODY_END, el + BODY_END]);
      expect(await check(html)).toContain('FORBIDDEN_ELEMENT');
    });
  }

  test('R11 <main style="..."> → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<main>', '<main style="color:red">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });

  test('R11 <main onclick="..."> → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<main>', '<main onclick="x()">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });

  test('R11 <main ONLOAD="..."> 大寫事件屬性 → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<main>', '<main ONLOAD="x()">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });

  test('R11 <a target="_blank"> → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="privacy.html" target="_blank">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });
});

describe('page-rules: 資源與外部連結白名單（SITE-SPEC §6 第 5、6 條）', () => {
  const UNSAFE_RESOURCE_HREFS = [
    'https://evil.example/x.css',
    '//evil.example/x.css',
    '/assets/style.css',
    'assets/../style.css',
    'assets/none.css',
  ];
  for (const href of UNSAFE_RESOURCE_HREFS) {
    test(`R12 link href=${JSON.stringify(href)} → RESOURCE_BAD`, async () => {
      const html = mutate(['href="assets/style.css"', `href="${href}"`]);
      expect(await check(html)).toContain('RESOURCE_BAD');
    });
  }

  test('R12 exists 一律 true 時 href="assets/../style.css" 仍 RESOURCE_BAD（.. 段檢查是唯一防線）', async () => {
    const html = mutate(['href="assets/style.css"', 'href="assets/../style.css"']);
    expect(await check(html, () => true)).toContain('RESOURCE_BAD');
  });

  test('R13 img src 是 data: URL → RESOURCE_BAD', async () => {
    const html = mutate(['<img src="assets/icon-32.png"', '<img src="data:image/png;base64,AAAA"']);
    expect(await check(html)).toContain('RESOURCE_BAD');
  });

  const UNSAFE_LINK_HREFS = [
    'http://github.com/x',
    'javascript:alert(1)',
    'data:text/html,x',
    'mailto:a@b.c',
    'https://evil.example/',
    'https://github.com.evil.example/',
    'https://notgithub.com/',
    'https://user@github.com/',
    'https://github.com:8443/',
    '//github.com/x',
    'other.html',
    './privacy.html',
    'privacy.html?lang=fr',
    ' https://github.com/',
    'https://www.ko-fi.com/findingfun',
    'https://storage.ko-fi.com/x',
    'http://ko-fi.com/findingfun',
    'https://ko-fi.com:8443/findingfun',
    'https://user@ko-fi.com/findingfun',
    'https://ko-fi.com.evil.example/',
    'https://www.buymeacoffee.com/someone',
    'https://buymeacoffee.com/',
  ];
  for (const href of UNSAFE_LINK_HREFS) {
    test(`R14 <a href=${JSON.stringify(href)}> → LINK_BAD`, async () => {
      const html = mutate(['<a href="privacy.html">', `<a href="${href}">`]);
      expect(await check(html)).toContain('LINK_BAD');
    });
  }

  const ALLOWED_LINK_HREFS = [
    'privacy.html?lang=zh-Hant#top',
    'index.html#x',
    'https://ko-fi.com/findingfun',
  ];
  for (const href of ALLOWED_LINK_HREFS) {
    test(`R15 <a href=${JSON.stringify(href)}> 合規 → []`, async () => {
      const html = mutate(['<a href="privacy.html">', `<a href="${href}">`]);
      expect(await check(html)).toEqual([]);
    });
  }

  test('R16 頁內錨點 #nowhere 沒有對應 id → ANCHOR_MISSING', async () => {
    const html = mutate(['<a href="#intro">', '<a href="#nowhere">']);
    expect(await check(html)).toContain('ANCHOR_MISSING');
  });
});

describe('page-rules: 圖片 alt、雙語成對、html lang、切換鈕（SITE-SPEC §3.1、§6 第 7 條）', () => {
  test('R17 img 沒有 alt → IMG_ALT', async () => {
    const html = mutate([' alt="Pixel Cat"', '']);
    expect(await check(html)).toContain('IMG_ALT');
  });

  test('R17 img alt 只有空白 → IMG_ALT', async () => {
    const html = mutate(['alt="Pixel Cat"', 'alt="  "']);
    expect(await check(html)).toContain('IMG_ALT');
  });

  test('R18 l-en 元素的 lang 不是 en → LANG_ATTR', async () => {
    const html = mutate(['class="l-en" lang="en"', 'class="l-en" lang="zh-Hant"']);
    expect(await check(html)).toContain('LANG_ATTR');
  });

  test('R19 刪掉英文元素 → LANG_PAIR', async () => {
    const html = mutate(['<h2 class="l-en" lang="en">Intro</h2>\n', '']);
    expect(await check(html)).toContain('LANG_PAIR');
  });

  test('R20 html lang 是 en → HTML_LANG', async () => {
    const html = mutate(['<html lang="zh-Hant" data-lang="zh-Hant">', '<html lang="en" data-lang="zh-Hant">']);
    expect(await check(html)).toContain('HTML_LANG');
  });

  test('R20 html 缺 data-lang → HTML_LANG', async () => {
    const html = mutate(['<html lang="zh-Hant" data-lang="zh-Hant">', '<html lang="zh-Hant">']);
    expect(await check(html)).toContain('HTML_LANG');
  });

  test('R21 切換鈕沒有 hidden → TOGGLE_MISSING', async () => {
    const html = mutate([' hidden>', '>']);
    expect(await check(html)).toContain('TOGGLE_MISSING');
  });

  test('R21 切換鈕 type="submit" → TOGGLE_MISSING', async () => {
    const html = mutate(['type="button"', 'type="submit"']);
    expect(await check(html)).toContain('TOGGLE_MISSING');
  });

  test('R21 切換鈕不是 button（改成 span）→ TOGGLE_MISSING', async () => {
    const html = mutate(['<button id="lang-toggle"', '<span id="lang-toggle"'], ['</button>', '</span>']);
    expect(await check(html)).toContain('TOGGLE_MISSING');
  });

  test('R21 整個切換鈕刪掉 → TOGGLE_MISSING', async () => {
    const html = mutate(['<button id="lang-toggle" type="button" hidden>English</button>', '']);
    expect(await check(html)).toContain('TOGGLE_MISSING');
  });
});

describe('page-rules: 檢查器 fail-closed 與代碼表', () => {
  test('R22 html 不是字串 → reject TypeError', async () => {
    await expect(checkPage(42, { exists })).rejects.toThrow(TypeError);
  });

  test('R22 exists 不是函式 → reject TypeError', async () => {
    await expect(checkPage(VALID, {})).rejects.toThrow(TypeError);
  });

  test('R23 CODES 長度 16 且與 4.2 表的代碼完全相同', () => {
    expect(CODES).toHaveLength(16);
    expect([...CODES].sort()).toEqual([...TABLE_CODES].sort());
  });

  test('R24 R2 與 R4 同時套用 → 排序去重後恰為 CSP_MISSING、REFERRER_MISSING', async () => {
    const html = mutate([CSP_META + '\n', ''], [REFERRER_META + '\n', '']);
    expect(await check(html)).toEqual(['CSP_MISSING', 'REFERRER_MISSING']);
  });
});

describe('page-rules: Ko-fi widget 頁（SITE-SPEC §6 第 1、3 條）', () => {
  test('K0 widget 頁合規範例（KOFI_VALID）回傳空清單', async () => {
    expect(await checkKofi(KOFI_VALID)).toEqual([]);
  });

  test('K1 widget 頁 HTML 用一般頁檢查 → CSP_MISSING 與 SCRIPT_BAD', async () => {
    const codes = await check(KOFI_VALID);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('SCRIPT_BAD');
  });

  test('K2 一般頁 HTML 用 widget 頁檢查 → CSP_MISSING 與 KOFI_SCRIPT', async () => {
    const codes = await checkKofi(VALID);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('KOFI_SCRIPT');
  });

  test('K3 widget 頁沒有 Ko-fi script → 恰為 KOFI_SCRIPT', async () => {
    const html = mutateFrom(KOFI_VALID, ['\n' + KOFI_SCRIPT, '']);
    expect(await checkKofi(html)).toEqual(['KOFI_SCRIPT']);
  });

  test('K4 widget 頁有兩個 Ko-fi script 相連 → 恰為 KOFI_SCRIPT', async () => {
    const html = mutateFrom(KOFI_VALID, [KOFI_SCRIPT, KOFI_SCRIPT + KOFI_SCRIPT]);
    expect(await checkKofi(html)).toEqual(['KOFI_SCRIPT']);
  });

  const KOFI_EXTRA_ATTRS = [
    'async',
    'defer',
    'type="text/javascript"',
    'type="module"',
    'integrity="sha384-x"',
    'crossorigin="anonymous"',
  ];
  for (const attr of KOFI_EXTRA_ATTRS) {
    test(`K5 Ko-fi script 多了 ${attr} → SCRIPT_BAD 與 KOFI_SCRIPT`, async () => {
      const html = mutateFrom(KOFI_VALID, [KOFI_SCRIPT, KOFI_SCRIPT.replace('src=', `${attr} src=`)]);
      const codes = await checkKofi(html);
      expect(codes).toContain('SCRIPT_BAD');
      expect(codes).toContain('KOFI_SCRIPT');
    });
  }

  const KOFI_BAD_SRCS = [
    'http://storage.ko-fi.com/cdn/scripts/overlay-widget.js',
    'https://storage.ko-fi.com/cdn/scripts/other.js',
    'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js?v=1',
    'https://evil.example/cdn/scripts/overlay-widget.js',
    'HTTPS://STORAGE.KO-FI.COM/cdn/scripts/overlay-widget.js',
  ];
  for (const src of KOFI_BAD_SRCS) {
    test(`K6 Ko-fi script 的 src=${JSON.stringify(src)} → SCRIPT_BAD 與 KOFI_SCRIPT`, async () => {
      const html = mutateFrom(KOFI_VALID, [KOFI_SCRIPT, KOFI_SCRIPT.replace(KOFI_SCRIPT_SRC, src)]);
      const codes = await checkKofi(html);
      expect(codes).toContain('SCRIPT_BAD');
      expect(codes).toContain('KOFI_SCRIPT');
    });
  }

  test('K7 Ko-fi script 有內文 → SCRIPT_INLINE', async () => {
    const html = mutateFrom(KOFI_VALID, [KOFI_SCRIPT, KOFI_SCRIPT.replace('</script>', 'x()</script>')]);
    expect(await checkKofi(html)).toContain('SCRIPT_INLINE');
  });

  test('K8 Ko-fi script 移到 CSP meta 之前 → CSP_ORDER，且不是 CSP_MISSING', async () => {
    const html = mutateFrom(KOFI_VALID, ['\n' + KOFI_SCRIPT, ''], [CSP_KOFI_META, KOFI_SCRIPT + '\n' + CSP_KOFI_META]);
    const codes = await checkKofi(html);
    expect(codes).toContain('CSP_ORDER');
    expect(codes).not.toContain('CSP_MISSING');
  });

  for (const kofi of ['true', 1, null]) {
    test(`K9 kofi=${JSON.stringify(kofi)} 不是布林值 → reject TypeError`, async () => {
      await expect(checkPage(KOFI_VALID, { exists, kofi })).rejects.toThrow(TypeError);
    });
  }

  test('K10 kofi 省略或為 false 時，一般頁 VALID 都回傳 []', async () => {
    expect(await checkPage(VALID, { exists, kofi: false })).toEqual([]);
    expect(await checkPage(VALID, { exists })).toEqual([]);
  });

  test('K11 常數：CSP 與 CSP_KOFI 逐字等於 §6；KOFI_SCRIPT_SRC 等於 §4 網址；KOFI_PAGES 凍結為 ["index.html"]；EXTERNAL_HOSTS 為本階段值', () => {
    expect(CSP).toBe("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests");
    expect(CSP_KOFI).toBe("default-src 'none'; script-src 'self' https://storage.ko-fi.com/cdn/scripts/overlay-widget.js; style-src 'self' 'unsafe-inline' https://storage.ko-fi.com/cdn/; img-src 'self' https://storage.ko-fi.com/cdn/; frame-src https://ko-fi.com; base-uri 'none'; form-action 'none'; upgrade-insecure-requests");
    expect(KOFI_SCRIPT_SRC).toBe('https://storage.ko-fi.com/cdn/scripts/overlay-widget.js');
    expect(KOFI_PAGES).toEqual(['index.html']);
    expect(Object.isFrozen(KOFI_PAGES)).toBe(true);
    expect(EXTERNAL_HOSTS).toEqual(['github.com', 'ko-fi.com']);
    expect(Object.isFrozen(EXTERNAL_HOSTS)).toBe(true);
  });
});
