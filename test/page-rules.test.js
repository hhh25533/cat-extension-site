import { describe, test, expect } from 'bun:test';
import { checkPage, CODES, CSP } from './page-rules.js';
// 新增的常數用命名空間讀取：尚未匯出時得到 undefined（個別測試紅），而不是整檔連結失敗
import * as pageRules from './page-rules.js';
// 真實頁面的資源檢查用 repo 內的實際檔案（與 pages.test.js、privacy.test.js 相同）
import { exists as repoExists } from './helpers.js';

const { CSP_KOFI, KOFI_PAGES, KOFI_SCRIPT_SRC, EXTERNAL_HOSTS } = pageRules;

const VALID = await Bun.file(new URL('./fixtures/valid.html', import.meta.url)).text();
const exists = (p) => ['assets/main.js', 'assets/style.css', 'assets/icon-32.png'].includes(p);
const check = (html, ex = exists) => checkPage(html, { exists: ex });

// fixture 內的標記，逐字取自 test/fixtures/valid.html
const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests">`;
const REFERRER_META = '<meta name="referrer" content="no-referrer">';
const SCRIPT_MAIN = '<script type="module" src="assets/main.js"></script>';
const BODY_END = '</body>';
const LINK_STYLE = '<link rel="stylesheet" href="assets/style.css">';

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
  'IMG_ALT', 'LANG_ATTR', 'LANG_PAIR', 'HTML_LANG', 'TOGGLE_MISSING', 'KOFI_SCRIPT', 'DUP_ATTR',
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
    const html = mutate([' alt="Pixel Roomies"', '']);
    expect(await check(html)).toContain('IMG_ALT');
  });

  test('R17 img alt 只有空白 → IMG_ALT', async () => {
    const html = mutate(['alt="Pixel Roomies"', 'alt="  "']);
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

  test('R23 CODES 長度 17 且與 4.2 表的代碼完全相同', () => {
    expect(CODES).toHaveLength(17);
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
    expect(EXTERNAL_HOSTS).toEqual(['github.com', 'ko-fi.com', 'chromewebstore.google.com']);
    expect(Object.isFrozen(EXTERNAL_HOSTS)).toBe(true);
  });
});

describe('page-rules: 全範圍審查補強（SITE-SPEC §6；push-L3-round1 H2／H3／H5／M2）', () => {
  // 重複屬性：瀏覽器取第一個值，檢查器也必須取第一個，且重複本身就是 DUP_ATTR（SITE-SPEC §6-8）
  test('H2a 重複 href，第一個是 javascript: → DUP_ATTR 與 LINK_BAD（取第一值）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="javascript:alert(1)" href="privacy.html">']);
    const codes = await check(html);
    expect(codes).toContain('DUP_ATTR');
    expect(codes).toContain('LINK_BAD');
  });

  test('H2b 重複 href 且兩值都合法（大小寫不同）→ 恰為 DUP_ATTR', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="privacy.html" HREF="privacy.html">']);
    expect(await check(html)).toEqual(['DUP_ATTR']);
  });

  test('H2c img 重複 src，第一個是 data: → DUP_ATTR 與 RESOURCE_BAD（取第一值）', async () => {
    const html = mutate(['<img src="assets/icon-32.png"', '<img src="data:x" src="assets/icon-32.png"']);
    const codes = await check(html);
    expect(codes).toContain('DUP_ATTR');
    expect(codes).toContain('RESOURCE_BAD');
  });

  test('H2d CSP meta 重複 content，第一個是錯的 → DUP_ATTR 與 CSP_MISSING（取第一值）', async () => {
    const html = mutate([CSP_META, CSP_META.replace('content="', 'content="x" content="')]);
    const codes = await check(html);
    expect(codes).toContain('DUP_ATTR');
    expect(codes).toContain('CSP_MISSING');
  });

  // CSP meta 只在 <head> 內、不在 <template> 內才算數（SITE-SPEC §6-1）
  test('H3a CSP meta 移到 <body> 內 → CSP_MISSING', async () => {
    const html = mutate([CSP_META + '\n', ''], ['<body>', '<body>\n' + CSP_META]);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  test('H3b CSP meta 包在 <template> 內（仍在 head 原位）→ CSP_MISSING', async () => {
    const html = mutate([CSP_META, '<template>' + CSP_META + '</template>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  test('H3c 合規的 widget 頁與一般頁仍回傳 []（防退化）', async () => {
    expect(await checkKofi(KOFI_VALID)).toEqual([]);
    expect(await check(VALID)).toEqual([]);
  });

  // 缺 </head> 時 headDepth 不會歸零；<body> 之後的 CSP meta 仍不得算數（bodyStarted 防線）
  test('H3d 缺 </head>、CSP meta 在 <body> 內 → CSP_MISSING', async () => {
    const html = mutate(['</head>', ''], [CSP_META + '\n', ''], ['<body>', '<body>\n' + CSP_META]);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  test('H3e 只刪掉 </head>、CSP 仍在原位 → []（防退化）', async () => {
    const html = mutate(['</head>', '']);
    expect(await check(html)).toEqual([]);
  });

  // template 內的元素不代表 body 已開始；template 在 CSP 之前、仍在 head 內，CSP 必須照常算數
  test('H3f <template> 內有元素、CSP 在其後（都在 head 內）→ []', async () => {
    const html = mutate([CSP_META, '<template><div></div></template>\n' + CSP_META]);
    expect(await check(html)).toEqual([]);
  });

  // 連結與 script 的先後順序（SITE-SPEC §6-1 的 CSP_ORDER）；M3 變異以此測試證明 link 也被計入
  test('H5a <link rel="stylesheet"> 移到 CSP meta 之前 → CSP_ORDER（防退化）', async () => {
    const html = mutate([LINK_STYLE + '\n', ''], [CSP_META, LINK_STYLE + '\n' + CSP_META]);
    expect(await check(html)).toContain('CSP_ORDER');
  });

  test('H5b script src 改成 index.html（exists 為 true）→ SCRIPT_BAD（防退化）', async () => {
    const existsWithIndex = (p) => exists(p) || p === 'index.html';
    const html = mutate(['src="assets/main.js"', 'src="index.html"']);
    expect(await check(html, existsWithIndex)).toContain('SCRIPT_BAD');
  });

  test('H5c <main srcdoc="x"> → FORBIDDEN_ATTR（防退化）', async () => {
    const html = mutate(['<main>', '<main srcdoc="x">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });

  test('H5d stylesheet href 含反斜線（exists 一律 true）→ RESOURCE_BAD（防退化）', async () => {
    const html = mutate(['href="assets/style.css"', 'href="assets\\style.css"']);
    expect(await check(html, () => true)).toContain('RESOURCE_BAD');
  });

  test('H5e <a href="https://:pw@github.com/"> 帶密碼 → LINK_BAD（防退化）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://:pw@github.com/">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('H5f 參數型別錯誤 → reject 明確的 TypeError 訊息（fail-closed，防退化）', async () => {
    await expect(checkPage('', {})).rejects.toThrow('checkPage: exists 必須是函式');
    await expect(checkPage(42, { exists })).rejects.toThrow('checkPage: html 必須是字串');
  });

  // 外部網址原始 href 不得帶連接埠（含 :443），URL.port 會把 :443 正規化成空字串
  test('M2a <a href="https://github.com:443/"> 帶預設連接埠 → LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://github.com:443/">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('M2b <a href="https://github.com:/x"> 空連接埠 → LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://github.com:/x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  // 商店主機只放行 chromewebstore.google.com 這一個完整主機（SITE-SPEC §6 第 6 條）；子網域、前綴相似主機、母網域與 http 都拒絕
  test('CW1 <a href="https://chromewebstore.google.com/detail/x"> 完整商店主機 → 不 LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://chromewebstore.google.com/detail/x">']);
    expect(await check(html)).not.toContain('LINK_BAD');
  });

  test('CW2 <a href="http://chromewebstore.google.com/detail/x"> 非 https → LINK_BAD（防退化）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="http://chromewebstore.google.com/detail/x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('CW3 <a href="https://chromewebstore.google.com.evil.example/x"> 前綴相似主機 → LINK_BAD（防退化）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://chromewebstore.google.com.evil.example/x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('CW4 <a href="https://evil.chromewebstore.google.com/x"> 子網域 → LINK_BAD（防退化，M3 驗證）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://evil.chromewebstore.google.com/x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('CW5 <a href="https://google.com/x"> 母網域 → LINK_BAD（防退化）', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://google.com/x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  // WHATWG 對 special scheme 會略過 // 之後多出的斜線；原始 authority 必須在略過斜線之後才取
  test('H5g <a href="https:////github.com:443/">（多斜線）帶連接埠 → LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https:////github.com:443/">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  test('H5g <a href="https:///github.com:443/">（三斜線）帶連接埠 → LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https:///github.com:443/">']);
    expect(await check(html)).toContain('LINK_BAD');
  });
});

describe('page-rules: 全範圍 L3 round1 補強（SITE-SPEC §6-1、§6-4、AC-S5）', () => {
  // head 內的非空白文字會讓瀏覽器結束 head，之後的 CSP meta 不算數（SITE-SPEC §6-1）
  test('H3h CSP meta 之前有 head 內非空白文字 → CSP_MISSING', async () => {
    const html = mutate([CSP_META, 'visible text\n' + CSP_META]);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // title 的內容不結束 head（防退化）
  test('H3i <title> 內的文字不結束 head，R0 合規 fixture 仍回傳 []（防退化）', async () => {
    expect(await check(VALID)).toEqual([]);
  });

  // noscript 的內容不結束 head（防退化）
  test('H3j CSP meta 之前有 <noscript>x</noscript> → 不含 CSP_MISSING（防退化）', async () => {
    const html = mutate([CSP_META, '<noscript>x</noscript>\n' + CSP_META]);
    expect(await check(html)).not.toContain('CSP_MISSING');
  });

  // </head> 之後的 CSP meta 不算數（M13 證明此測試有效）
  test('H3g CSP meta 放在 </head> 與 <body> 之間 → CSP_MISSING', async () => {
    const html = mutate([CSP_META + '\n', ''], ['</head>\n<body>', '</head>\n' + CSP_META + '\n<body>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 非 HTML 空白的 Unicode 字元（U+00A0）也會結束 head；JS 的 trim() 會把它當空白，判定式不得用 trim()（SITE-SPEC §6-1）
  test('H3k CSP meta 之前有 U+00A0（非 HTML 空白）→ CSP_MISSING', async () => {
    const html = mutate([CSP_META, ' \n' + CSP_META]);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // title 的文字在 CSP 之前不結束 head（防退化；M21 證明此測試有效）
  test('H3l CSP meta 緊接在 <title> 之後（title 文字在前）→ []（防退化）', async () => {
    const html = mutate([CSP_META + '\n', ''], ['<title>Fixture</title>\n', '<title>Fixture</title>\n' + CSP_META + '\n']);
    expect(await check(html)).toEqual([]);
  });

  // 只有 HTML 的 ASCII 空白（tab、LF、空格）不結束 head（防止判定式改得過寬）
  test('H3m CSP meta 之前只有 ASCII 空白（tab、LF、空格）→ []（防退化）', async () => {
    const html = mutate([CSP_META, ' \t\n' + CSP_META]);
    expect(await check(html)).toEqual([]);
  });

  // AC-S5：每項保護都有獨立測試，移除任一保護都必須讓它變紅（M14～M20）
  test('V1 第一個 l-zh 元素的 lang 改成 en → LANG_ATTR', async () => {
    const html = mutate(['class="l-zh" lang="zh-Hant"', 'class="l-zh" lang="en"']);
    expect(await check(html)).toContain('LANG_ATTR');
  });

  test('V2 兩個 h2 的 l-zh／l-en 與 lang 都刪掉 → LANG_PAIR', async () => {
    const html = mutate(['<h2 class="l-zh" lang="zh-Hant">', '<h2>'], ['<h2 class="l-en" lang="en">', '<h2>']);
    expect(await check(html)).toContain('LANG_PAIR');
  });

  test('V3 切換鈕之後再多一個 #lang-toggle 切換鈕 → TOGGLE_MISSING', async () => {
    const toggle = '<button id="lang-toggle" type="button" hidden>English</button>';
    const html = mutate([toggle, toggle + '\n' + toggle]);
    expect(await check(html)).toContain('TOGGLE_MISSING');
  });

  test('V4 script src 存在檢查回傳非 true 的真值（"yes"）→ SCRIPT_BAD', async () => {
    const existsAsYes = (p) => (p === 'assets/main.js' ? 'yes' : exists(p));
    expect(await check(VALID, existsAsYes)).toContain('SCRIPT_BAD');
  });

  test('V5 stylesheet href 存在檢查回傳非 true 的真值（"yes"）→ RESOURCE_BAD', async () => {
    const existsAsYes = (p) => (p === 'assets/style.css' ? 'yes' : exists(p));
    expect(await check(VALID, existsAsYes)).toContain('RESOURCE_BAD');
  });

  test('V6 <img> 帶 srcset → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<img src="assets/icon-32.png"', '<img srcset="https://evil.example/x.png 1x" src="assets/icon-32.png"']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });

  test('V7 <main> 帶 formaction → FORBIDDEN_ATTR', async () => {
    const html = mutate(['<main>', '<main formaction="https://evil.example/">']);
    expect(await check(html)).toContain('FORBIDDEN_ATTR');
  });
});

describe('page-rules: 全範圍 L3 round2 邊界（SITE-SPEC §6-1）', () => {
  // template 內的文字不結束 head；template 結束後的 CSP meta 仍算數（M24 證明此測試有效）
  test('H3n <template> 內有文字、CSP meta 在其後（都在 head 內）→ []（防退化）', async () => {
    const html = mutate([CSP_META, '<template>visible text</template>\n' + CSP_META]);
    expect(await check(html)).toEqual([]);
  });

  // 離開 title 後的裸文字結束 head，之後的 CSP meta 不算數（M25 證明此測試有效）
  test('H3o </title> 之後的裸文字 → CSP_MISSING（防退化）', async () => {
    const html = mutate(
      [CSP_META + '\n', ''],
      ['<title>Fixture</title>\n', '<title>Fixture</title>visible text\n' + CSP_META + '\n'],
    );
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 字元參照是原始文字，檢查器不解碼，所以 &#32; 算文字（SITE-SPEC §6-1 的刻意 fail-closed 取捨；M26 證明此測試有效）
  test('H3p CSP meta 之前有字元參照 &#32;（原始文字算文字）→ CSP_MISSING（防退化）', async () => {
    const html = mutate([CSP_META, '&#32;\n' + CSP_META]);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 檔首 UTF-8 BOM（U+FEFF）算文字，即使出現在 head 之前（SITE-SPEC §6-1 的刻意 fail-closed 取捨；M27 證明此測試有效）
  test('H3q 檔首 UTF-8 BOM（U+FEFF，JS 跳脫寫入）→ CSP_MISSING（防退化）', async () => {
    expect(await check('\uFEFF' + VALID)).toContain('CSP_MISSING');
  });
});

describe('page-rules: 全範圍 L4 round1 補強（SITE-SPEC §6；AC-S5）', () => {
  // W1（M28）：referrer 的 content 必須是 no-referrer，其他值不算
  test('W1 referrer content 改成 unsafe-url → REFERRER_MISSING', async () => {
    const html = mutate(['content="no-referrer"', 'content="unsafe-url"']);
    expect(await check(html)).toContain('REFERRER_MISSING');
  });

  // W2（M29）：無 src 的 script 一律算內嵌程式，即使沒有任何文字
  test('W2 </body> 前插入 <script></script>（無 src、無內文）→ SCRIPT_INLINE', async () => {
    const html = mutate([BODY_END, '<script></script>' + BODY_END]);
    expect(await check(html)).toContain('SCRIPT_INLINE');
  });

  // W3（M30）：缺 href 的 stylesheet 不得讓檢查器拋例外（fail-closed，回報 RESOURCE_BAD）
  test('W3 stylesheet link 沒有 href、exists 一律 true → RESOURCE_BAD，且 checkPage 不拋例外', async () => {
    const html = mutate([' href="assets/style.css"', '']);
    await expect(check(html, () => true)).resolves.toContain('RESOURCE_BAD');
  });

  // W4（M31）：空路徑段（雙斜線）即使 exists 為 true 也不合格
  test('W4 stylesheet href 含空路徑段 assets//style.css、exists 一律 true → RESOURCE_BAD', async () => {
    const html = mutate(['href="assets/style.css"', 'href="assets//style.css"']);
    expect(await check(html, () => true)).toContain('RESOURCE_BAD');
  });

  // W5（M32）：外部網址含反斜線（WHATWG 會把它正規化掉，所以必須看原始字串）
  test('W5 <a href="https://github.com\\x">（一個反斜線）→ LINK_BAD', async () => {
    const html = mutate(['<a href="privacy.html">', '<a href="https://github.com\\x">']);
    expect(await check(html)).toContain('LINK_BAD');
  });

  // W6（M33）：referrer meta 在 <template> 內，瀏覽器不會套用，不算數（SITE-SPEC §6-2）
  test('W6 referrer meta 包在 <template> 內（仍在 head 原位）→ REFERRER_MISSING', async () => {
    const html = mutate([REFERRER_META, '<template>' + REFERRER_META + '</template>']);
    expect(await check(html)).toContain('REFERRER_MISSING');
  });

  // W7（M33）：referrer meta 在 <body> 開始之後，瀏覽器不會套用，不算數（SITE-SPEC §6-2）
  test('W7 referrer meta 移到 <body> 開始之後 → REFERRER_MISSING', async () => {
    const html = mutate([REFERRER_META + '\n', ''], ['<body>', '<body>\n' + REFERRER_META]);
    expect(await check(html)).toContain('REFERRER_MISSING');
  });

  // W8（M34）：</html> 之後的 <head> 不算 head，CSP 與 referrer 都不算數（SITE-SPEC §6-1）
  test('W8 </html> 之後才出現的 <head> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '</html><head>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });
});

describe('page-rules: 文件結構規則（SITE-SPEC §6-1「文件結構」；全範圍 L3 補審）', () => {
  // 前置的孤立 </html> 之後又出現 <html>：瀏覽器會改變建構，整頁 CSP 與 referrer 都不算數（fail-closed）
  test('S1a 前置的 </html> 之後又出現 <html> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<html lang="zh-Hant"', '</html><html lang="zh-Hant"']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // <head> 之前已有一個 </head>（共兩個 </head>）→ 整頁不算數
  test('S1b <head> 之前多一個 </head>（</head><head>）→ CSP_MISSING', async () => {
    const html = mutate(['<head>', '</head><head>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // </body> 之後還有 </html> 以外的標籤 → 整頁不算數
  test('S1c </body> 之後還有 <p> 標籤 → CSP_MISSING', async () => {
    const html = mutate([BODY_END, '</body><p>x</p>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // </html> 出現超過一次 → 整頁不算數
  test('S1d 檔尾的 </html> 重複（</html></html>）→ CSP_MISSING', async () => {
    const html = mutate(['</html>', '</html></html>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 註解內的 </html> 不是標籤，不得讓 CSP 失效（tagSkeleton 必須移除註解）
  test('S1e CSP meta 之前有註解 <!-- </html> --> → []（防退化）', async () => {
    const html = mutate([CSP_META, '<!-- </html> -->\n' + CSP_META]);
    expect(await check(html)).toEqual([]);
  });

  // 真實頁面的 <header> 不得被當成 <head> 開始標籤；index.html 與 privacy.html 都必須合規（防退化）
  test('S1f 真實的 index.html（widget 頁）與 privacy.html（一般頁）→ []（<header> 不是 <head>）', async () => {
    const indexHtml = await Bun.file(new URL('../index.html', import.meta.url)).text();
    const privacyHtml = await Bun.file(new URL('../privacy.html', import.meta.url)).text();
    expect(await checkKofi(indexHtml, repoExists)).toEqual([]);
    expect(await check(privacyHtml, repoExists)).toEqual([]);
  });

  // referrer meta 在 </head> 之後、<body> 之前：不在 head 內，不算數（SITE-SPEC §6-2，與 CSP 同一位置規則）
  test('S2a referrer meta 放在 </head> 與 <body> 之間 → REFERRER_MISSING', async () => {
    const html = mutate([REFERRER_META + '\n', ''], ['</head>\n<body>', '</head>\n' + REFERRER_META + '\n<body>']);
    expect(await check(html)).toContain('REFERRER_MISSING');
  });

  // 唯一的 </head> 位於第一個 <head> 開始標籤之前：單獨驗證「早於」條件（M36 靶點，防退化）
  test('S1g 唯一的 </head> 在第一個 <head> 之前 → CSP_MISSING', async () => {
    const html = mutate(['<head>', '</head>\n<head>'], ['</head>\n<body>', '<body>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // template 內的 <header> 不是 <head>：唯一的 </head> 仍在真正的 <head> 之前（M39 靶點，防退化）
  test('S1h template 內的 <header> 與前置的 </head> → CSP_MISSING（<header> 不是 <head>）', async () => {
    const html = mutate(['<head>', '<template><header></header></template></head>\n<head>'], ['</head>\n<body>', '<body>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 唯一的 </html> 之後還有標籤、沒有 </body>：單獨驗證 </html> 之後的條件（M42 靶點，防退化）
  test('S1i 唯一的 </html> 之後還有 <p>、沒有 </body> → CSP_MISSING', async () => {
    const html = mutate(['</body>\n</html>', '</html>\n<p>x</p>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 結束標籤帶屬性也是 </html>：前置的 </html x> 之後又出現 <html>（SITE-SPEC §6-1「結束標籤以名稱判斷」）
  test('S1j 前置的 </html x> 之後又出現 <html> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<html lang="zh-Hant"', '</html x><html lang="zh-Hant"']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 結束標籤帶屬性也是 </body>：</body> 換成 </html x> 後剩下 </html x> 與檔尾 </html> 兩個結束標籤
  test('S1k </body> 換成 </html x> → CSP_MISSING', async () => {
    const html = mutate([BODY_END, '</html x>']);
    expect(await check(html)).toContain('CSP_MISSING');
  });

  // 開始標籤的屬性值不是標籤：屬性值內的 "<head " 不得讓 </head> 看起來不早於真正的 <head>（切標籤時整個開始標籤略過）；本測試不綁引號內的 > 不結束標籤，那由 U7、U8 負責（M45 不由本測試擋）
  test('S1l 屬性值含 "<head " 且真正的 <head> 在 </head> 之後 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '<meta name="x" content="<head "></head><head>'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 依序切標籤：結束標籤屬性值內的 "<head " 不是開始標籤，唯一的 </head> 仍早於真正的 <head>（U1，目前字串搜尋誤認）
  test('U1 結束標籤屬性值含 "<head "、唯一的 </head> 早於真正的 <head> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '</bogus x="<head "></head><head>'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // <!…> 整段略過：doctype 引號內的 "<head " 不是標籤，前移的 </head> 仍早於真正的 <head>（U2，目前字串搜尋誤認）
  test('U2 doctype 引號內含 "<head "、</head> 前移到真正的 <head> 之前 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(
      ['<!doctype html>', '<!doctype html PUBLIC "<head ">'],
      ['<head>', '</head><head>'],
      ['</head>\n<body>', '<body>'],
    );
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // </body> 出現超過一次 → 整頁不算數（M47 靶點）
  test('U3 </body> 出現兩次（</body></body>）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '</body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 只刪掉 <body> 開始標籤：</body> 之前沒有 <body>，整頁不算數（M48 靶點）
  test('U4 只刪掉 <body> 開始標籤 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<body>', '']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // <bodyguard> 不是 <body>：標籤名必須完整相等（M46 靶點）
  test('U5 <body> 改成 <bodyguard> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<body>', '<bodyguard>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // title 的文字不算標籤：文字裡的 </html> 不得被當成結束標籤（M49 靶點）
  test('U6 <title> 文字含 </html> → []（文字不算標籤）', async () => {
    const html = mutate(['<title>Fixture</title>', '<title>literal </html></title>']);
    expect(await check(html)).toEqual([]);
  });

  // 引號內的 > 不結束標籤：屬性值 "><head " 之後的 </head> 仍早於真正的 <head>（M45 靶點）
  test('U7 結束標籤屬性值含 "><head "、唯一的 </head> 早於真正的 <head> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '</bogus x="><head "></head><head>'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 開始標籤屬性值引號內的 > 不結束標籤：meta 的 content 值含 "><head "（M45 靶點，與 U7 不同元素）
  test('U8 meta 的 content 值含 "><head "、之後的 </head> 早於真正的 <head> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '<meta name="x" content="><head "></head><head>'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 未加引號的屬性值裡的 " 不是引號：<p a=x"> 的 > 仍結束標籤，兩個 </body> 都必須被看見（M53 靶點）
  test('U9 未加引號的屬性值含 "（<p a=x"></p></body></body>）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p a=x"></p></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // = 與引號之間可有 HTML 空白：content = "…" 的引號仍是屬性值的引號（M54 靶點）
  test('U10 = 與引號之間有空白（content = "><head "）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<head>', '<meta name="x" content = "><head "></head><head>'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // <!…> 到第一個 > 為止（與 WHATWG 相同，不辨識引號）：doctype 的未閉合引號 "x> 不得隱藏後面的 </body></body>（M55 靶點，防退化）
  test('U11 doctype 的未閉合引號 PUBLIC "x> 不隱藏後續標籤（</body> 重複）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<!doctype html>', '<!doctype html PUBLIC "x>'], [BODY_END, '</body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 第二個 <head> 開始標籤：瀏覽器忽略它，其中的 meta 不在 head 裡，整頁不算數（SITE-SPEC §6-1；M56 靶點）
  test('U12 第二個 <head> 開始標籤（charset 之後的 </head><head>）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<meta charset="utf-8">\n', '<meta charset="utf-8">\n</head><head>\n'], ['</head>\n<body>', '<body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // <!…> 整段略過（M57 靶點）：doctype 的 PUBLIC 引號內有 </body>，第一個 > 就結束 doctype，這個 </body> 不是標籤，合格不得回報錯誤（防退化）
  test('U13 doctype 的 PUBLIC 引號內含 </body>（第一個 > 即結束）→ []（防退化）', async () => {
    const html = mutate(['<!doctype html>', '<!doctype html PUBLIC "</body>']);
    expect(await check(html)).toEqual([]);
  });

  // <!…> 到第一個 > 為止，不辨識 = 後的引號（skipToTagEnd 的 = 引號版本會放行，fail-open）：x="a> 之後的兩個 </body> 都必須被看見
  test('U14 doctype 的 x="a> 之後有兩個 </body> → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['<!doctype html>', '<!doctype html x="a></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 未加引號的值裡的 " 只是字元（WHATWG 未加引號值狀態）：<p a=x="> 的 > 結束標籤，兩個 </body> 都必須被看見（V1）
  test('V1 未加引號的值含 =" → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p a=x="></p></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 未加引號的值裡的 ' 只是字元（與 V1 相同，單引號版本）：<p a=x='> 的 > 結束標籤（V2）
  test("V2 未加引號的值含 =' → CSP_MISSING 與 REFERRER_MISSING", async () => {
    const html = mutate([BODY_END, "<p a=x='></p></body></body>"]);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 引號值內的 > 與 </body> 不結束標籤：雙引號、= 之後無空白（防退化；M58 靶點）
  test('V3 雙引號值內的 > 與 </body> 不結束標籤 → []（防退化）', async () => {
    const html = mutate([BODY_END, '<p a="normal></body>"></p></body>']);
    expect(await check(html)).toEqual([]);
  });

  // = 與引號之間有 HTML 空白：引號仍開始屬性值（防退化；M59 靶點）
  test('V4 = 與雙引號之間有空白，引號值內的 > 與 </body> 不結束標籤 → []（防退化）', async () => {
    const html = mutate([BODY_END, '<p a = "normal></body>"></p></body>']);
    expect(await check(html)).toEqual([]);
  });

  // 單引號值內的 > 與 </body> 不結束標籤（防退化；M62 靶點）
  test("V5 單引號值內的 > 與 </body> 不結束標籤 → []（防退化）", async () => {
    const html = mutate([BODY_END, "<p a='x></body>'></p></body>"]);
    expect(await check(html)).toEqual([]);
  });

  // 屬性名開頭的 " 在 BEFORE_NAME 被消費為屬性名第一個字，不進 NAME 分支：<p "a=x> 的 > 結束標籤，兩個 </body> 都必須被看見（M64 靶點）
  test('V6 屬性名含 " 只是字元 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p "a=x></p></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 屬性名中段的 " 只是字元（NAME 狀態，V6 碰不到）：<p a"b=x> 的 > 結束標籤，兩個 </body> 都必須被看見（M61 靶點；q-011 方案 A）
  test('V7 屬性名中段含 " 只是字元 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p a"b=x></p></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 以下七條各自綁住一個保護（AC-S5）：移除任一保護，對應的測試都必須變紅；M65～M71 為變異編號

  // 註解移除（M65）：註解內的 > 與 </html> 不是標籤，tagSkeleton 必須先移除註解
  test('C1 CSP meta 之前有含 > 與 </html> 的註解 → []（註解移除獨立測試）', async () => {
    const html = mutate(['<meta charset="utf-8">', '<!-- > </html> --><meta charset="utf-8">']);
    expect(await check(html)).toEqual([]);
  });

  // 離開單引號值（M66）：SQ 遇到 ' 必須離開 SQ，之後的 </body></body> 才看得見
  test("A1 單引號值結束後的 </body></body> 被看見 → CSP_MISSING 與 REFERRER_MISSING", async () => {
    const html = mutate([BODY_END, "<p a='x'></p></body></body>"]);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 未加引號值遇空白回到屬性名前（M67）：b="normal></body>" 的 > 在引號內，兩個 </body> 之前的標籤合格 → []
  test('A2 未加引號值 x 之後遇空白，b="normal></body>" 的 > 與 </body> 在引號內 → []（防退化）', async () => {
    const html = mutate([BODY_END, '<p a=x b="normal></body>"></p></body>']);
    expect(await check(html)).toEqual([]);
  });

  // 屬性名前遇空白不進 NAME（M68）：<p ="a> 的 = 在 BEFORE_NAME 不是屬性名，兩個 </body> 都必須被看見
  test('A3 屬性名前的空白後接 =，之後的兩個 </body> 被看見 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p ="a></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 屬性名遇 / 離開 NAME（M69）：<p a/="a> 的 / 結束屬性名，之後兩個 </body> 都必須被看見
  test('A4 屬性名 a 之後接 /，之後的兩個 </body> 被看見 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p a/="a></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 屬性名前遇 / 不進 NAME（M70）：<p /="a> 的 / 在 BEFORE_NAME，之後兩個 </body> 都必須被看見
  test('A5 屬性名前的空白後接 /，之後的兩個 </body> 被看見 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '<p /="a></body></body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 標籤名轉小寫（M71）：</BODY> 與 </body> 是同一個結束標籤，兩個 </BODY> 都必須被算成重複
  test('L1 </BODY></BODY> 大寫標籤名仍視為 body → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate([BODY_END, '</BODY></BODY>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 引號值結束後的下一個屬性仍要辨識引號（AFTER_QUOTED 轉移；M72 靶點）：b 的引號值內 > 與 </body> 不結束標籤，後面的 </body> 合格
  test('Q1 引號值之後的下一個屬性仍辨識引號：b="normal></body>" 內的 > 與 </body> 不結束標籤 → []（防退化）', async () => {
    const html = mutate([BODY_END, '<p a="1" b="normal></body>"></p></body>']);
    expect(await check(html)).toEqual([]);
  });

  // 唯一的 </body> 早於 <body>（M73 靶點）：其後緊接著 <body>，由「其後還有其他標籤」條件拒絕，不靠 open 與 close 的先後比較
  test('B1 唯一的 </body> 在 <body> 之前 → CSP_MISSING 與 REFERRER_MISSING（防退化）', async () => {
    const html = mutate(['</body>\n</html>', '</html>'], ['<body>', '</body><body>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 重複的 </head>：兩個都在 <head> 之後，只有「超過一次」條件能擋（M75 靶點；S1b 的 </head> 同時早於 <head>，會遮住這條）
  test('D1 </head> 出現兩次（</head></head>）→ CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['</head>', '</head></head>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });

  // 屬性狀態機的 HTML 空白（M76 靶點）：屬性名前的 tab／LF／FF／CR 與空格相同，之後的 =" 不開始引號值，兩個 </body> 都必須被看見
  for (const [label, ws] of [['tab', '\t'], ['LF', '\n'], ['FF', '\f'], ['CR', '\r']]) {
    test(`D2-${label} 屬性名前的 ${label} 是 HTML 空白 → CSP_MISSING 與 REFERRER_MISSING`, async () => {
      const html = mutate([BODY_END, `<p ${ws}="a></body></body>`]);
      const codes = await check(html);
      expect(codes).toContain('CSP_MISSING');
      expect(codes).toContain('REFERRER_MISSING');
    });
  }

  // 標籤名在 HTML 空白處結束（M77 靶點）：</body 後接空白仍是 </body>，兩個都必須計入重複
  for (const [label, ws] of [['tab', '\t'], ['LF', '\n'], ['FF', '\f'], ['CR', '\r']]) {
    test(`D3-${label} 結束標籤的標籤名在 ${label} 處結束（</body 後接 ${label}）仍算 </body → CSP_MISSING 與 REFERRER_MISSING`, async () => {
      const html = mutate([BODY_END, `</body${ws}></body${ws}>`]);
      const codes = await check(html);
      expect(codes).toContain('CSP_MISSING');
      expect(codes).toContain('REFERRER_MISSING');
    });
  }

  // 標籤名在 / 結束（M78 靶點）：<head/> 的標籤名是 head，第二個 <head> 開始標籤讓整頁不算數
  test('D4 <head/> 的標籤名在 / 結束 → CSP_MISSING 與 REFERRER_MISSING', async () => {
    const html = mutate(['</head>', '<head/></head>']);
    const codes = await check(html);
    expect(codes).toContain('CSP_MISSING');
    expect(codes).toContain('REFERRER_MISSING');
  });
});
