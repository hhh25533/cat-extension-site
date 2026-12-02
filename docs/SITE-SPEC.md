# Pixel Cat 公開說明頁 — 規格

Pixel Cat 像素貓（Chrome 擴充功能）的公開說明頁與隱私權政策頁，以 GitHub Pages 從本 repo 根目錄發佈。

- 網址（發佈後）：`https://hhh25533.github.io/cat-extension-site/`、`https://hhh25533.github.io/cat-extension-site/privacy.html`
- 擴充功能原始碼不公開；本 repo **只放**說明頁、隱私權政策頁、圖示與檢查這些頁面的測試。不得放原始碼、建置腳本、機密或任何 `.env`。

## 1. 檔案

| 路徑 | 內容 |
|---|---|
| `index.html` | 單頁說明（§4） |
| `privacy.html` | 隱私權政策（§5） |
| `assets/style.css` | 全站樣式（唯一的樣式來源，含 §3 的隱藏規則） |
| `assets/lang.js` | 語言切換邏輯（§3，可單元測試的 ES module） |
| `assets/main.js` | 進入點：只做 `init(window)` |
| `assets/icon-128.png`、`assets/icon-32.png` | 擴充功能圖示（由擴充功能建置產物複製，像素圖） |
| `test/page-rules.js` | 頁面靜態規則檢查器（§6） |
| `test/*.test.js` | `bun test` 測試 |
| `package.json` | 只有 `test` script，**沒有任何依賴**（不產生 lockfile） |
| `.nojekyll` | 讓 Pages 原樣發佈，不經 Jekyll |
| `README.md` | 本 repo 說明、如何替換 Buy Me a Coffee 連結、隱私權政策同步規則 |

## 2. 用語

- **頁面**：`index.html`、`privacy.html`（`PAGES`）。
- **語言**：只有 `zh-Hant`（繁體中文）與 `en`（英文）兩種（`LANGS`）。預設 `zh-Hant`。

## 3. 雙語切換

### 3.1 標記
- `<html lang="zh-Hant" data-lang="zh-Hant">`（沒有 JS 時顯示中文）。
- 每段要給使用者看的文字都寫成一對：中文元素帶 `class="l-zh" lang="zh-Hant"`，英文元素帶 `class="l-en" lang="en"`，兩個元素同標籤、相鄰。與語言無關的文字（例如 `Pixel Cat`、`©`）不必成對。
- `assets/style.css` 必須有：`html[data-lang="en"] .l-zh` 與 `html[data-lang="zh-Hant"] .l-en` 兩條規則都是 `display: none`。
- 切換鈕：`<button id="lang-toggle" type="button" hidden>English</button>`，放在頁首。沒有 JS 時保持隱藏。

### 3.2 `assets/lang.js` 行為
- 初始語言的優先順序：網址查詢參數 `lang` → `localStorage` 的 `pixelcat-site-lang` → `navigator.languages` → 預設 `zh-Hant`。每一層的值都只接受 `zh-Hant` 或 `en`（完全相符，大小寫不同也算不合法），不合法就往下一層（fail-closed：不合法的值不得套用到頁面）。
- `navigator.languages`：依序看每個字串項目的主要語言子標籤（`-` 之前、轉小寫）：`zh` → `zh-Hant`；`en` → `en`；第一個符合的為準。有字串項目但都不是 zh／en → `en`。不是陣列或沒有字串項目 → 交給預設值。
- 套用語言：設定 `<html>` 的 `lang` 與 `data-lang`；切換鈕的文字改成「另一個語言的名稱」（目前中文時顯示 `English`、`lang="en"`；目前英文時顯示 `中文`、`lang="zh-Hant"`）。
- 啟動時移除切換鈕的 `hidden`；按下時切到另一個語言，並把新語言寫入 `localStorage`。從查詢參數來的語言不寫入 `localStorage`。
- `localStorage`、`location` 存取丟例外（隱私模式、被停用）時當作沒有值，頁面照常顯示，不得拋出未捕捉的例外。
- 只用 `textContent`／`setAttribute`；不得用 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`eval`、`new Function`。

## 4. `index.html` 內容（文案是正本，照抄）

`<title>`：`Pixel Cat 像素貓`。`<meta name="description" content="Pixel Cat：一隻住在網頁上的像素貓 Chrome 擴充功能。A pixel-art cat that lives on your web pages.">`。favicon `assets/icon-32.png`。

| 區塊（元素 id） | 中文 | English |
|---|---|---|
| 頁首 `header` | 圖示 `assets/icon-128.png`（alt `Pixel Cat`）；標題 `Pixel Cat 像素貓` | 標題 `Pixel Cat` |
| 標語 | 一隻住在網頁上的像素貓：會走、會呼吸、會說話，還會提醒你休息。 | A pixel-art cat that lives on your web pages: it walks, breathes, talks, and reminds you to take breaks. |
| 狀態 | Chrome 擴充功能・即將上架 Chrome 線上應用程式商店 | Chrome extension · Coming soon to the Chrome Web Store |
| `#features` 標題 | 功能 | Features |
| 功能 1 | **網頁上的貓**：在一般網頁底部走動、坐下、躺下、睡覺，待機時偶爾轉頭看你；游標靠近會跟著走。 | **A cat on the page** – walks along the bottom of ordinary web pages, sits, lies down and sleeps; it occasionally turns to look at you and follows your cursor when you get close. |
| 功能 2 | **互動**：點一下會撒嬌冒愛心，拖曳可以把牠拎起來、放開會落地；也可以從工具列彈出視窗餵牠吃飯。 | **Interaction** – click for a purr and floating hearts; drag to pick the cat up and release to let it drop. You can also feed it from the toolbar popup. |
| 功能 3 | **說話**：依你設定的頻率隨機說話，可關閉內建台詞並加入自訂台詞。 | **Talking** – speaks at random at a frequency you choose. Use the built-in lines, your own, or both. |
| 功能 4 | **換毛色**：內建 indigo／orange／black／cream 四種，也可自訂毛色與肚子色（只換調色盤，不改像素）。 | **Fur colors** – indigo, orange, black or cream, or pick your own fur and belly colors. Only the palette changes; the pixels stay the same. |
| 功能 5 | **提醒**：久坐伸展、喝水提醒，以及番茄鐘；分頁沒有貓時改用系統通知。 | **Reminders** – stretch and drink-water reminders plus a Pomodoro timer. When a tab has no cat, you get a system notification instead. |
| 功能 6 | **資源提醒**：目前分頁的 JS 記憶體、DOM 元素數、傳輸量超過你設定的門檻時，貓會告訴你（數字是粗估，不是開發人員工具等級的量測）。 | **Resource alerts** – the cat tells you when the current tab's JS memory, DOM element count or transferred bytes pass a threshold you set. Figures are rough estimates, not DevTools-grade measurements. |
| 功能 7 | **黑名單**：指定網域不顯示貓咪。 | **Blacklist** – choose websites where the cat never shows up. |
| `#privacy` 標題 | 隱私 | Privacy |
| 隱私 1 | 不發出任何網路請求；沒有分析、廣告或帳號。 | No network requests, no analytics, no ads, no accounts. |
| 隱私 2 | 設定只存在你的裝置上。 | Settings stay on your device. |
| 隱私 3 | 只從網頁讀取效能計數與元素數量，不讀網頁文字、表單或 cookie。 | Reads only performance counters and an element count from pages – never page text, forms or cookies. |
| 隱私 4 | 只申請三個權限：storage、alarms、notifications。 | Asks for only three permissions: storage, alarms, notifications. |
| 隱私連結（`privacy.html`） | 閱讀完整的隱私權政策 | Read the full privacy policy |
| `#language` 標題 | 介面語言 | Interface language |
| 語言說明 | 擴充功能的介面與內建台詞目前是繁體中文；可以在設定頁換成你自己的台詞。 | The extension's interface and built-in cat lines are currently in Traditional Chinese. You can replace the lines with your own on the settings page. |
| `#support` 標題 | 支持作者 | Support |
| 支持說明 | 喜歡這隻貓的話，可以請我喝杯咖啡。 | If you enjoy the cat, you can buy me a coffee. |
| Buy Me a Coffee 按鈕 | 請我喝杯咖啡 | Buy Me a Coffee |
| 頁尾 `footer` | 連結「隱私權政策」（`privacy.html`）、「問題回報」（`https://github.com/hhh25533/cat-extension-site/issues`）；`© 2026 Pixel Cat` | 連結「Privacy policy」、「Report an issue」 |

### 4.1 Buy Me a Coffee 連結（單一來源）
- 全站只有一個 Buy Me a Coffee 連結：`index.html` 的 `<a id="bmc-link" class="bmc" href="https://www.buymeacoffee.com/">`，按鈕文字是上表那一對。
- 目前是**佔位連結**（Buy Me a Coffee 首頁，不是任何人的個人頁）。申請帳號後，只要把這一個 `href` 改成 `https://www.buymeacoffee.com/<你的帳號>`；測試會檢查全站 HTML／CSS／JS 只出現一次 `buymeacoffee.com`。
- 不嵌入 Buy Me a Coffee 的官方 widget script（會載入第三方程式、違反 §6 的 CSP 與「沒有第三方」的隱私承諾），只用一般連結。

## 5. `privacy.html` 內容
- 正本是擴充功能私有 repo 的 `docs/store/PRIVACY-POLICY.md`（中文）與 `docs/store/PRIVACY-POLICY.en.md`（英文），2026-12-02 版。`privacy.html` 逐節照抄成中英成對的元素（標題、段落、清單、表格各自成對），不得增刪事實。正本改了，這頁要一起改（README 寫明）。
- `<title>`：`隱私權政策 Privacy Policy – Pixel Cat 像素貓`。頁首有回首頁連結（`index.html`，「← 回首頁」／「← Home」）與切換鈕。
- 正本裡給維護者看的 HTML 註解不抄進頁面。

## 6. 安全規則（ASVS 5.0 L2 V3 Web Frontend Security；GitHub Pages 不能設回應標頭，所以用 meta）

每個頁面都必須：
1. `<head>` 內有 `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests">`，放在任何 `<script>`、`<link>` 之前。內容的單一來源是 `test/page-rules.js` 的 `CSP` 常數，頁面上的字串必須與它完全相同。
2. 有 `<meta name="referrer" content="no-referrer">`。
3. 沒有內嵌程式或樣式：`<script>` 一律 `type="module"` 且 `src` 是 `assets/` 底下存在的 `.js`；沒有 `<style>` 元素、`style` 屬性、任何 `on*` 事件屬性。
4. 沒有 `<iframe>`、`<frame>`、`<object>`、`<embed>`、`<form>`、`<base>`；沒有 `target`、`srcdoc` 屬性。
5. 資源（`<link href>`、`<img src>`）一律是 repo 內存在的相對路徑；不得有 scheme、`//`、開頭 `/`、`..`、反斜線。
6. `<a href>` 只允許：本頁存在的 `#id`；`PAGES` 裡的頁面（可帶 `?lang=zh-Hant|en` 與 `#id`）；`https:` 且主機在白名單（`github.com`、`www.buymeacoffee.com`、`buymeacoffee.com`）、沒有帳密與連接埠的外部網址。`http:`、`javascript:`、`data:`、`mailto:` 一律不允許。
7. 每個 `<img>` 有非空的 `alt`。

已知限制：meta CSP 無法設定 `frame-ancestors`，GitHub Pages 也不能加 `X-Frame-Options`；頁面沒有任何會改變狀態的操作，被嵌入框架的風險可接受。

## 7. 驗收標準

| ID | 驗收標準 |
|---|---|
| AC-S1 | 初始語言依 §3.2 優先順序決定；不合法的值一律略過。 |
| AC-S2 | 按切換鈕會在中英之間切換，`<html lang>`、`data-lang`、按鈕文字同步更新，並寫入 `localStorage`。 |
| AC-S3 | `localStorage`／`location` 丟例外時頁面仍以合法語言顯示，不拋出例外。 |
| AC-S4 | 兩個頁面都符合 §6 全部規則（檢查器對頁面回傳空清單）。 |
| AC-S5 | 檢查器對違反 §6 每一條的範例 HTML 都回報對應的違規代碼（檢查器本身有效）。 |
| AC-S6 | 兩個頁面的中文元素與英文元素數量相同且都大於 0，`lang` 屬性與 class 一致；`style.css` 有 §3.1 的兩條隱藏規則。 |
| AC-S7 | `index.html` 含 §4 全部文案；全站只有一個 `buymeacoffee.com` 連結，且是 `a#bmc-link`。 |
| AC-S8 | `privacy.html` 含正本的關鍵事實（§5），沒有 TODO。 |
| AC-S9 | repo 沒有依賴（`package.json` 沒有 `dependencies`／`devDependencies`），沒有 lockfile。 |

## 8. 測試
- `bun test`（Bun 1.4 內建的 `bun:test` 與 `HTMLRewriter`，不裝任何套件）。
- 本機預覽：`python3 -m http.server 8000`，開 `http://localhost:8000/`。
