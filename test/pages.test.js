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
const TITLE = 'Pixel Roomies 像素室友｜有牠相伴的工作日常';
const DESCRIPTION = '讓 Pixel Roomies 像素室友 Chrome 擴充功能陪你工作：貓、柴犬、兔子、史萊姆或會飛的鸚鵡在網頁角落散步、打盹，也提醒你喝水與伸展。Bring a little warmth to your browser with pixel roomies that keep you company and nudge you to take a break.';
// SITE-SPEC §4 表格的付費標題、付費說明、付費 1～6（§4.4）與隱私付費註記，逐字
const PAID_HEADING_ZH = '付費角色（尚未開賣）';
const PAID_HEADING_EN = 'Paid characters (not on sale yet)';
const PAID_INTRO_ZH = 'Pixel Roomies 本身免費，內附貓、柴犬、兔子、史萊姆、鸚鵡五種動物。之後會推出可另外購買的角色。目前尚未開賣，以下說明開賣後的購買與使用方式。';
const PAID_INTRO_EN = 'Pixel Roomies itself is free and comes with five animals: cat, Shiba Inu, rabbit, slime and parrot. Additional characters, sold separately, will come later. Nothing is on sale yet; here is how it will work once sales begin.';
const PAID_ZH = [
  '一次性購買，不是訂閱。',
  '付款後會取得授權碼，貼到擴充功能的設定頁，下載角色後即可選用。',
  '換裝置時，可用同一組授權碼恢復購買。',
  '只有你在設定頁操作時，擴充功能才會連到我們的伺服器，而且只送出授權碼。',
  '付款由 Polar 處理。',
  '角色圖以 ChatGPT 生成。',
];
const PAID_EN = [
  'A one-time purchase, not a subscription.',
  'After payment, you will receive a license key. Paste it into the extension\'s settings page, then download the character and select it.',
  'On a new device, use the same license key to restore your purchase.',
  'The extension will connect to our server only when you take an action on the settings page, and will send only the license key.',
  'Payments are handled by Polar.',
  'Character artwork is generated with ChatGPT.',
];
const PRIVACY_NOTE_ZH = '目前版本不發出任何網路請求。付費功能推出後，只有你在設定頁操作時，擴充功能才會連到我們的伺服器，而且只送出授權碼。';
const PRIVACY_NOTE_EN = 'The current version makes no network requests. Once paid characters launch, the extension will connect to our server only when you take an action on the settings page, and will send only the license key.';
// SITE-SPEC §4 #features 清單的 9 條（功能 A、功能 B、功能 1～7，順序同清單；去掉粗體標記，逐字）
const FEATURES_ZH = [
  '五種小夥伴，任你挑：貓、柴犬、兔子、史萊姆、鸚鵡，在工具列彈出視窗或設定頁選擇，換了立即生效。',
  '會飛的鸚鵡：鸚鵡偶爾會飛到空中、懸停一會兒再飛往別處或降落；坐、躺、睡只在地面。不想讓牠飛，關掉「會飛」就好。',
  '陪你忙，也陪你放空：你忙著工作，牠就在一般網頁底部走走、坐坐，躺下睡個覺；待機時偶爾轉頭看你，游標靠近還會跟著走。💤',
  '把一點溫柔，留給牠：點一下，看牠撒嬌冒出愛心；拖曳就能把牠拎起來，放開牠就會落地。也別忘了打開工具列彈出視窗，餵牠吃頓飯。💖',
  '讓牠說出你的心裡話：安靜工作的空檔，讓牠依你設定的頻率隨機說說話，每種動物都有自己的專屬台詞；也能關閉內建台詞、加入自訂台詞，把熟悉的句子交給牠。',
  '挑一身你喜歡的毛色：從原色／橘色／黑色／奶油色四種內建毛色中挑個合眼緣的，或自訂毛色與肚子色，讓網頁角落多一點你的色彩（只換調色盤，不改像素）。貓、柴犬、兔子、史萊姆都能換；鸚鵡維持原色。🎨',
  '照顧牠，也記得照顧自己：忙起來容易忘了休息，就讓久坐伸展、喝水提醒與番茄鐘陪你找回節奏；分頁沒有動物時，改用系統通知提醒你。💧',
  '分頁的忙碌，牠也會提醒：目前分頁的 JS 記憶體、DOM 元素數或傳輸量超過你設定的門檻時，牠會告訴你，陪你留意工作中的分頁（數字是粗估，不是開發人員工具等級的量測）。',
  '留一點不被打擾的空間：有些網頁想自己靜靜看？把指定網域加入黑名單，動物就不會在那裡出現。',
];
const FEATURES_EN = [
  'Five animals to choose from – cat, Shiba Inu, rabbit, slime or parrot. Pick one in the toolbar popup or on the settings page; the change applies right away.',
  'A parrot that flies – the parrot sometimes takes off, hovers in mid-air, then flies on or lands. Sitting, lying down and sleeping only happen on the ground. Turn off "Fly around" to keep it at the bottom of the page.',
  'Company through tasks and daydreams – while you work, your pet wanders along the bottom of ordinary web pages, sits, lies down and drifts off to sleep. When idle, it occasionally turns to look at you; bring your cursor close and it follows along. 💤',
  'A little affection goes a long way – click for floating hearts, or drag to scoop your pet up and release to let it land. Open the toolbar popup when you want to treat it to a meal. 💖',
  'Little words that feel like you – let your pet break the quiet with random chatter at a frequency you choose; each animal has lines of its own. Keep the built-in lines, add your own, or turn the built-in ones off and give it something personal to say.',
  'Find your favorite coat – choose the original colors, orange, black or cream, or pick your own fur and belly colors for a familiar face in the corner of your page. Only the palette changes; the pixels stay the same. Works for the cat, Shiba Inu, rabbit and slime; the parrot keeps its own colors. 🎨',
  'A small nudge to look after yourself – deep in a task? Stretch and drink-water reminders, plus a Pomodoro timer, help you make room for a pause. When a tab has no pet, a system notification carries the reminder instead. 💧',
  'A heads-up for busy tabs – your pet lets you know when the current tab\'s JS memory, DOM element count or transferred bytes pass a threshold you set, helping you keep an eye on the page as you work. Figures are rough estimates, not DevTools-grade measurements.',
  'Some pages are just for you – want a little space? Add domains to the blacklist and your pet will stay off those sites.',
];

// SITE-SPEC §4 狀態列的商店連結（§4.4）逐字；不加查詢參數
const STORE_URL = 'https://chromewebstore.google.com/detail/pixel-cat/eoademijbijcohppjamhidhadjlcadnl';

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

  // X22：AC-S7，隱私 3 舊句已換成含動物位置紀錄的新文案，首頁不再含舊句
  test('X22 pageText 不含隱私 3 的舊句（中文「只從網頁讀取效能計數與元素數量」、英文「an element count from pages」）', async () => {
    const text = await pageText(readRepoFile('index.html'));
    expect(text).not.toContain('只從網頁讀取效能計數與元素數量');
    expect(text).not.toContain('an element count from pages');
  });

  // X14：AC-S7，#features 的中文清單與英文清單各自恰好 9 條、逐字等於 §4（功能 A、B、1～7 順序），不混入另一語言（L1 第 1 輪 F1）
  test('X14 #features 的中文清單與英文清單各 9 條，逐字等於 §4（功能 A、B、1～7 順序）', async () => {
    const html = readRepoFile('index.html');
    const zh = await textsOf(html, '#features ul.l-zh li');
    const en = await textsOf(html, '#features ul.l-en li');
    expect(zh.length).toBe(9);
    expect(en.length).toBe(9);
    expect(zh[0].startsWith('五種小夥伴')).toBe(true);
    expect(zh[1].startsWith('會飛的鸚鵡')).toBe(true);
    expect(en[0].startsWith('Five animals to choose from')).toBe(true);
    expect(en[1].startsWith('A parrot that flies')).toBe(true);
    expect(zh).toEqual(FEATURES_ZH);
    expect(en).toEqual(FEATURES_EN);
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

  // X14：AC-S14，main > section 依文件順序為 features、paid-characters、privacy、language、support
  test('X14 main > section 的 id 依序為 features、paid-characters、privacy、language、support', async () => {
    const ids = [];
    await eachElement(readRepoFile('index.html'), 'main > section', (el) => ids.push(el.getAttribute('id')));
    expect(ids).toEqual(['features', 'paid-characters', 'privacy', 'language', 'support']);
  });

  // X15：AC-S14，#paid-characters 的兩個 h2 等於 §4 標題，中英付費 li 各恰 6 條且逐字等於付費 1～6
  test('X15 #paid-characters 的 h2 標題與中英 li 逐字等於 §4（li 各恰 6 條）', async () => {
    const html = readRepoFile('index.html');
    expect(await textsOf(html, '#paid-characters h2.l-zh')).toEqual([PAID_HEADING_ZH]);
    expect(await textsOf(html, '#paid-characters h2.l-en')).toEqual([PAID_HEADING_EN]);
    expect(await textsOf(html, '#paid-characters ul.l-zh li')).toEqual(PAID_ZH);
    expect(await textsOf(html, '#paid-characters ul.l-en li')).toEqual(PAID_EN);
    // 區塊整體結構：直接子元素依序 h2、h2、p、p、ul、ul；兩個 ul 的直接子元素只有 li，共 12 個
    const blockTags = [];
    await eachElement(html, '#paid-characters > *', (el) => blockTags.push(el.tagName));
    expect(blockTags).toEqual(['h2', 'h2', 'p', 'p', 'ul', 'ul']);
    const listTags = [];
    await eachElement(html, '#paid-characters ul > *', (el) => listTags.push(el.tagName));
    expect(listTags).toEqual(Array(12).fill('li'));
    // 付費說明的中英文段落各恰一段，逐字等於 §4（標語互換、文字追加都會紅）
    expect(await textsOf(html, '#paid-characters > p.l-zh')).toEqual([PAID_INTRO_ZH]);
    expect(await textsOf(html, '#paid-characters > p.l-en')).toEqual([PAID_INTRO_EN]);
    // 區塊的全部可見文字逐字相等（依序：標題中英、付費說明中英、付費 1～6 中、付費 1～6 英，以單一空白串起）：區塊直接文字節點（例如 10 USD）也會紅
    const blockText = [PAID_HEADING_ZH, PAID_HEADING_EN, PAID_INTRO_ZH, PAID_INTRO_EN, ...PAID_ZH, ...PAID_EN].join(' ');
    expect(await textsOf(html, '#paid-characters')).toEqual([blockText]);
  });

  // X16：AC-S14，付費區塊恰一個、內無任何 a、無價格字樣；全頁原始碼不含 polar.sh（任何大小寫）
  test('X16 section#paid-characters 恰一個，區塊內沒有 a、沒有價格字樣，全頁原始碼不含 polar.sh', async () => {
    const html = readRepoFile('index.html');
    let sections = 0;
    await eachElement(html, 'section#paid-characters', () => { sections += 1; });
    expect(sections).toBe(1);
    let anchors = 0;
    await eachElement(html, '#paid-characters a', () => { anchors += 1; });
    expect(anchors).toBe(0);
    expect(await textOf(html, '#paid-characters')).not.toMatch(/\$|NT|元/);
    expect(html.toLowerCase()).not.toContain('polar.sh');
  });

  // X17：AC-S14，兩個頁面原始碼都不含「即將上架」「準備迎接」「coming soon」「on the way」（狀態已改為已上架）
  test('X17 兩個頁面原始碼不含 即將上架／準備迎接／coming soon／on the way', () => {
    for (const f of ['index.html', 'privacy.html']) {
      expect(readRepoFile(f)).not.toMatch(/即將上架|準備迎接|coming soon|on the way/i);
    }
  });

  // X18：AC-S14，兩個頁面原始碼都不含人類創作字句（角色圖是 ChatGPT 生成；防退化，寫完即綠，變異 M3 驗證）
  test('X18 兩個頁面原始碼不含 手繪／手作／原創／親手／hand-drawn／hand-made／hand-crafted／original art', () => {
    for (const f of ['index.html', 'privacy.html']) {
      expect(readRepoFile(f)).not.toMatch(/手繪|手作|原創|親手|hand[- ]?(drawn|made|crafted)|original art/i);
    }
  });

  // X19：AC-S14，隱私付費註記是 #privacy 內一對 p，位於兩個 ul 之後、「本網站」小標之前；原有「不發出任何網路請求」清單項目不變
  test('X19 #privacy 的 h3、ul、p 序列含付費註記一對 p，且原清單第 1 條不變', async () => {
    const html = readRepoFile('index.html');
    const order = [];
    const rewriter = new HTMLRewriter().on('#privacy h3, #privacy ul, #privacy p.l-zh, #privacy p.l-en', {
      element(el) { order.push(el.tagName); },
    });
    await rewriter.transform(new Response(html)).text();
    expect(order).toEqual(['h3', 'h3', 'ul', 'ul', 'p', 'p', 'h3', 'h3', 'p', 'p']);
    expect((await textsOf(html, '#privacy p.l-zh'))[0]).toBe(PRIVACY_NOTE_ZH);
    expect((await textsOf(html, '#privacy ul.l-zh li'))[0]).toBe('不發出任何網路請求；沒有分析、廣告或帳號。');
    // 中英 p 各恰 2 條：第 1 條是隱私付費註記（中英逐字），第 2 條是原有的網站說明（位置不能被互換）
    const notesZh = await textsOf(html, '#privacy p.l-zh');
    const notesEn = await textsOf(html, '#privacy p.l-en');
    expect(notesZh.length).toBe(2);
    expect(notesEn.length).toBe(2);
    expect(notesEn[0]).toBe(PRIVACY_NOTE_EN);
    expect(notesZh[1]).toMatch(/^這個網站的首頁會從 Ko-fi/);
    expect(notesEn[1]).toMatch(/^This website's home page loads/);
    // 中英段落的相對順序：#privacy 內 p 依文件順序的語言 class 為 中、英、中、英（英文註記不能移到中文註記之前）
    const noteLangs = [];
    await eachElement(html, '#privacy p.l-zh, #privacy p.l-en', (el) => noteLangs.push(el.getAttribute('class')));
    expect(noteLangs).toEqual(['l-zh', 'l-en', 'l-zh', 'l-en']);
  });

  // X20：AC-S14，狀態列中英各一個商店連結（a 只有 href，逐字等於 STORE_URL；文字逐字）；全頁商店主機的 a 恰 2 個
  test('X20 header 狀態列中英各一個商店連結，href 逐字等於 STORE_URL，全頁商店主機連結恰 2 個', async () => {
    const html = readRepoFile('index.html');
    const zhLinks = [];
    await eachElement(html, 'header p.l-zh a', (el) => zhLinks.push(Object.fromEntries([...el.attributes])));
    const enLinks = [];
    await eachElement(html, 'header p.l-en a', (el) => enLinks.push(Object.fromEntries([...el.attributes])));
    expect(zhLinks).toEqual([{ href: STORE_URL }]);
    expect(enLinks).toEqual([{ href: STORE_URL }]);
    expect(await textsOf(html, 'header p.l-zh a')).toEqual(['已上架 Chrome 線上應用程式商店']);
    expect(await textsOf(html, 'header p.l-en a')).toEqual(['Now available in the Chrome Web Store']);
    // 連結必須落在狀態列本身（header 第 3、4 個 p，前兩個是標語）；標語段落裡的同樣連結不算
    const STATUS = [
      { selector: 'header > p:nth-of-type(3)', cls: 'l-zh', full: '你的網頁小夥伴來了・Chrome 擴充功能・已上架 Chrome 線上應用程式商店', link: '已上架 Chrome 線上應用程式商店' },
      { selector: 'header > p:nth-of-type(4)', cls: 'l-en', full: 'Your little browsing companion is here · Chrome extension · Now available in the Chrome Web Store', link: 'Now available in the Chrome Web Store' },
    ];
    for (const { selector, cls, full, link } of STATUS) {
      const classes = [];
      await eachElement(html, selector, (el) => classes.push(el.getAttribute('class')));
      expect(classes).toEqual([cls]);
      expect(await textsOf(html, selector)).toEqual([full]);
      const statusLinks = [];
      await eachElement(html, `${selector} > a`, (el) => statusLinks.push(Object.fromEntries([...el.attributes])));
      expect(statusLinks).toEqual([{ href: STORE_URL }]);
      expect(await textsOf(html, `${selector} > a`)).toEqual([link]);
    }
    const storeHrefs = [];
    await eachElement(html, 'a', (el) => {
      const href = el.getAttribute('href');
      if (hostOf(href) === 'chromewebstore.google.com') storeHrefs.push(href);
    });
    expect(storeHrefs).toEqual([STORE_URL, STORE_URL]);
  });

  // X21：§4.4 改名，兩個頁面與 README 的原始碼不含舊產品名 Pixel Pets／像素寵物（寫法同 X17；「舊名 Pixel Cat」註記不在比對範圍）
  test('X21 網站頁面與 README 不含舊產品名', () => {
    for (const f of ['index.html', 'privacy.html', 'README.md']) {
      expect(readRepoFile(f)).not.toMatch(/pixel pets|像素寵物/i);
    }
  });
});
