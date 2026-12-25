# Pixel Roomies 公開說明頁 — 規格

Pixel Roomies 像素室友（舊名 Pixel Cat 像素貓；Chrome 擴充功能）的公開說明頁與隱私權政策頁，以 GitHub Pages 從本 repo 根目錄發佈。

- 網址（發佈後）：`https://hhh25533.github.io/cat-extension-site/`、`https://hhh25533.github.io/cat-extension-site/privacy.html`
- 擴充功能原始碼不公開；本 repo **只放**說明頁、隱私權政策頁、圖示與檢查這些頁面的測試。不得放原始碼、建置腳本、機密或任何 `.env`。

## 1. 檔案

| 路徑 | 內容 |
|---|---|
| `index.html` | 單頁說明（§4） |
| `privacy.html` | 隱私權政策（§5） |
| `assets/style.css` | 全站樣式（唯一的樣式來源，含 §3 的隱藏規則） |
| `assets/lang.js` | 語言切換邏輯（§3，可單元測試的 ES module） |
| `assets/main.js` | 進入點：依序 `init(window)`、`drawKofi(window)`（§4.2） |
| `assets/kofi.js` | Ko-fi 帳號與 floating-chat widget 設定的單一來源、`drawKofi`（§4.2，可單元測試的 ES module） |
| `assets/icon-128.png`、`assets/icon-32.png` | 擴充功能圖示（由擴充功能建置產物複製，像素圖） |
| `test/page-rules.js` | 頁面靜態規則檢查器（§6） |
| `test/*.test.js` | `bun test` 測試 |
| `package.json` | 只有 `test` script，**沒有任何依賴**（不產生 lockfile） |
| `.nojekyll` | 讓 Pages 原樣發佈，不經 Jekyll |
| `README.md` | 本 repo 說明、Ko-fi 連結與 widget 怎麼改（§4.3）、隱私權政策同步規則、`TODO_FILL:` 待填清單 |

## 2. 用語

- **頁面**：`index.html`、`privacy.html`（`PAGES`）。
- **語言**：只有 `zh-Hant`（繁體中文）與 `en`（英文）兩種（`LANGS`）。預設 `zh-Hant`。

## 3. 雙語切換

### 3.1 標記
- `<html lang="zh-Hant" data-lang="zh-Hant">`（沒有 JS 時顯示中文）。
- 每段要給使用者看的文字都寫成一對：中文元素帶 `class="l-zh" lang="zh-Hant"`，英文元素帶 `class="l-en" lang="en"`，兩個元素同標籤、相鄰。與語言無關的文字（例如 `Pixel Roomies`、`©`）不必成對。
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

`<title>`：`Pixel Roomies 像素室友｜有牠相伴的工作日常`。`<meta name="description" content="讓 Pixel Roomies 像素室友 Chrome 擴充功能陪你工作：貓、柴犬、兔子、史萊姆或會飛的鸚鵡在網頁角落散步、打盹，也提醒你喝水與伸展。Bring a little warmth to your browser with pixel roomies that keep you company and nudge you to take a break.">`。favicon `assets/icon-32.png`。

| 區塊（元素 id） | 中文 | English |
|---|---|---|
| 頁首 `header` | 圖示 `assets/icon-128.png`（alt `Pixel Roomies`）；標題 `Pixel Roomies 像素室友` | 標題 `Pixel Roomies` |
| 標語 | 讓工作的日常，多一點小夥伴的溫柔：貓、柴犬、兔子、史萊姆或鸚鵡在網頁上散步、輕輕呼吸、說說話，也提醒專注的你歇一歇。🐾 | A little company for your working day: a pixel cat, Shiba Inu, rabbit, slime or parrot strolls, breathes and chats on your web pages, with a nudge to take a well-earned break. 🐾 |
| 狀態 | 你的網頁小夥伴來了・Chrome 擴充功能・已上架 Chrome 線上應用程式商店 | Your little browsing companion is here · Chrome extension · Now available in the Chrome Web Store |
| 商店連結（§4.4；連結文字是上一列狀態的最後一段） | 已上架 Chrome 線上應用程式商店 | Now available in the Chrome Web Store |
| `#features` 標題 | 把平凡的分頁，變成有牠的日常 | Make room for a little pet in your day |
| 功能 A（清單第 1 項） | **五種小夥伴，任你挑**：貓、柴犬、兔子、史萊姆、鸚鵡，在工具列彈出視窗或設定頁選擇，換了立即生效。 | **Five animals to choose from** – cat, Shiba Inu, rabbit, slime or parrot. Pick one in the toolbar popup or on the settings page; the change applies right away. |
| 功能 B（清單第 2 項） | **會飛的鸚鵡**：鸚鵡偶爾會飛到空中、懸停一會兒再飛往別處或降落；坐、躺、睡只在地面。不想讓牠飛，關掉「會飛」就好。 | **A parrot that flies** – the parrot sometimes takes off, hovers in mid-air, then flies on or lands. Sitting, lying down and sleeping only happen on the ground. Turn off "Fly around" to keep it at the bottom of the page. |
| 功能 1 | **陪你忙，也陪你放空**：你忙著工作，牠就在一般網頁底部走走、坐坐，躺下睡個覺；待機時偶爾轉頭看你，游標靠近還會跟著走。💤 | **Company through tasks and daydreams** – while you work, your pet wanders along the bottom of ordinary web pages, sits, lies down and drifts off to sleep. When idle, it occasionally turns to look at you; bring your cursor close and it follows along. 💤 |
| 功能 2 | **把一點溫柔，留給牠**：點一下，看牠撒嬌冒出愛心；拖曳就能把牠拎起來，放開牠就會落地。也別忘了打開工具列彈出視窗，餵牠吃頓飯。💖 | **A little affection goes a long way** – click for floating hearts, or drag to scoop your pet up and release to let it land. Open the toolbar popup when you want to treat it to a meal. 💖 |
| 功能 3 | **讓牠說出你的心裡話**：安靜工作的空檔，讓牠依你設定的頻率隨機說說話，每種動物都有自己的專屬台詞；也能關閉內建台詞、加入自訂台詞，把熟悉的句子交給牠。 | **Little words that feel like you** – let your pet break the quiet with random chatter at a frequency you choose; each animal has lines of its own. Keep the built-in lines, add your own, or turn the built-in ones off and give it something personal to say. |
| 功能 4 | **挑一身你喜歡的毛色**：從原色／橘色／黑色／奶油色四種內建毛色中挑個合眼緣的，或自訂毛色與肚子色，讓網頁角落多一點你的色彩（只換調色盤，不改像素）。貓、柴犬、兔子、史萊姆都能換；鸚鵡維持原色。🎨 | **Find your favorite coat** – choose the original colors, orange, black or cream, or pick your own fur and belly colors for a familiar face in the corner of your page. Only the palette changes; the pixels stay the same. Works for the cat, Shiba Inu, rabbit and slime; the parrot keeps its own colors. 🎨 |
| 功能 5 | **照顧牠，也記得照顧自己**：忙起來容易忘了休息，就讓久坐伸展、喝水提醒與番茄鐘陪你找回節奏；分頁沒有動物時，改用系統通知提醒你。💧 | **A small nudge to look after yourself** – deep in a task? Stretch and drink-water reminders, plus a Pomodoro timer, help you make room for a pause. When a tab has no pet, a system notification carries the reminder instead. 💧 |
| 功能 6 | **分頁的忙碌，牠也會提醒**：目前分頁的 JS 記憶體、DOM 元素數或傳輸量超過你設定的門檻時，牠會告訴你，陪你留意工作中的分頁（數字是粗估，不是開發人員工具等級的量測）。 | **A heads-up for busy tabs** – your pet lets you know when the current tab's JS memory, DOM element count or transferred bytes pass a threshold you set, helping you keep an eye on the page as you work. Figures are rough estimates, not DevTools-grade measurements. |
| 功能 7 | **留一點不被打擾的空間**：有些網頁想自己靜靜看？把指定網域加入黑名單，動物就不會在那裡出現。 | **Some pages are just for you** – want a little space? Add domains to the blacklist and your pet will stay off those sites. |
| `#paid-characters` 標題（`h2`） | 付費角色（尚未開賣） | Paid characters (not on sale yet) |
| 付費說明（`p`） | Pixel Roomies 本身免費，內附貓、柴犬、兔子、史萊姆、鸚鵡五種動物。之後會推出可另外購買的角色。目前尚未開賣，以下說明開賣後的購買與使用方式。 | Pixel Roomies itself is free and comes with five animals: cat, Shiba Inu, rabbit, slime and parrot. Additional characters, sold separately, will come later. Nothing is on sale yet; here is how it will work once sales begin. |
| 付費 1（`li`） | 一次性購買，不是訂閱。 | A one-time purchase, not a subscription. |
| 付費 2（`li`） | 付款後會取得授權碼，貼到擴充功能的設定頁，下載角色後即可選用。 | After payment, you will receive a license key. Paste it into the extension's settings page, then download the character and select it. |
| 付費 3（`li`） | 換裝置時，可用同一組授權碼恢復購買。 | On a new device, use the same license key to restore your purchase. |
| 付費 4（`li`） | 只有你在設定頁操作時，擴充功能才會連到我們的伺服器，而且只送出授權碼。 | The extension will connect to our server only when you take an action on the settings page, and will send only the license key. |
| 付費 5（`li`） | 付款由 Polar 處理。 | Payments are handled by Polar. |
| 付費 6（`li`） | 角色圖以 ChatGPT 生成。 | Character artwork is generated with ChatGPT. |
| `#privacy` 標題 | 隱私 | Privacy |
| 擴充功能小標（`h3`，在隱私 1～4 之前） | 擴充功能 | The extension |
| 隱私 1 | 不發出任何網路請求；沒有分析、廣告或帳號。 | No network requests, no analytics, no ads, no accounts. |
| 隱私 2 | 設定只存在你的裝置上。 | Settings stay on your device. |
| 隱私 3 | 從網頁只讀取效能計數、元素數量，以及自己存在該網站的動物位置紀錄；不讀網頁文字、表單或 cookie。 | Reads only performance counters, an element count and the pet-position record it saved on that site – never page text, forms or cookies. |
| 隱私 4 | 只申請三個權限：storage、alarms、notifications。 | Asks for only three permissions: storage, alarms, notifications. |
| 隱私付費註記（`p`，在隱私 1～4 之後、網站小標之前） | 目前版本不發出任何網路請求。付費功能推出後，只有你在設定頁操作時，擴充功能才會連到我們的伺服器，而且只送出授權碼。 | The current version makes no network requests. Once paid characters launch, the extension will connect to our server only when you take an action on the settings page, and will send only the license key. |
| 網站小標（`h3`，在隱私 4 之後） | 本網站 | This website |
| 網站說明（`p`） | 這個網站的首頁會從 Ko-fi（ko-fi.com）載入贊助按鈕；載入時你的瀏覽器會連到 Ko-fi，Ko-fi 會收到你的 IP 位址等連線資訊，並依 Ko-fi 自己的隱私權政策處理。目前版本的擴充功能本身不會連到 Ko-fi 或任何其他網站。 | This website's home page loads a support button from Ko-fi (ko-fi.com). Your browser then connects to Ko-fi, which receives connection details such as your IP address and handles them under Ko-fi's own privacy policy. The current version of the extension never connects to Ko-fi or any other site. |
| 隱私連結（`privacy.html`） | 閱讀完整的隱私權政策 | Read the full privacy policy |
| `#language` 標題 | 說你的語言，念你的台詞 | Speaks your language, says your lines |
| 語言說明 | 擴充功能提供繁體中文與 English 兩種介面，內建台詞也有中英兩套；預設跟隨瀏覽器語言，可以隨時在工具列彈出視窗一鍵切換，或到設定頁選擇。想讓牠說一句你喜歡的話？在設定頁加入自己的台詞就好。 | The extension comes in Traditional Chinese and English, built-in lines included. It follows your browser language by default; switch any time from the toolbar popup or the settings page. Have a favorite phrase you'd love it to say? Add your own lines on the settings page. |
| `#support` 標題 | 請創作者喝杯咖啡 | A coffee for the creator |
| 支持說明 | 如果這些小夥伴讓你的日常多了一點笑意，歡迎到 Ko-fi 請我喝杯咖啡。謝謝你也喜歡這份小小的陪伴。 | If these little pets bring a smile to your day, you can buy me a coffee on Ko-fi. Thank you for giving these small companions a place in your day. |
| Ko-fi 按鈕（§4.1） | 在 Ko-fi 支持我 | Support me on Ko-fi |
| 頁尾 `footer` | 連結「隱私權政策」（`privacy.html`）、「問題回報」（`https://github.com/hhh25533/cat-extension-site/issues`）；`© 2026 Pixel Roomies` | 連結「Privacy policy」、「Report an issue」 |

### 4.1 Ko-fi 連結（2026-12-06 起取代 Buy Me a Coffee）
- Ko-fi 帳號是 `findingfun`（2026-12-06 使用者更正帳號），單一來源是 `assets/kofi.js` 的 `KOFI_ACCOUNT`（§4.2）。
- 全站只有一個 Ko-fi 連結：`index.html` `#support` 區塊的 `<a id="kofi-link" class="kofi" href="https://ko-fi.com/findingfun">`，按鈕文字是上表那一對；`href` 必須等於 `https://ko-fi.com/` ＋ `KOFI_ACCOUNT`（測試比對）。沒有 JS 或 widget 載入失敗時，這個一般連結仍可用。
- 樣式 `.kofi`（在 `assets/style.css`，取代原本的 `.bmc`）：背景 `#794bc4`、文字 `#fff`（與 widget 按鈕同色）。
- Buy Me a Coffee 全站移除：`index.html`、`privacy.html`、`assets/` 底下的檔案與 `README.md` 都不得再出現 `buymeacoffee`／`bmc-link`／`.bmc`；§6 的外部連結白名單也移除 Buy Me a Coffee 的主機。

### 4.2 Ko-fi floating-chat widget（只放在 `index.html`）
使用者 2026-12-06 指定採用 Ko-fi 官方 floating-chat widget。只放在 `index.html`；`privacy.html` 不放（保持零第三方內容、CSP 不放寬，見 §5、§6）。

- **載入**：`index.html` 的 `<head>` 內、CSP meta 之後放一個 `<script src="https://storage.ko-fi.com/cdn/scripts/overlay-widget.js"></script>`——不得有 `type`、`async`、`defer`、`integrity`、`crossorigin` 或其他任何屬性，也不得有內文。它是會阻擋解析的傳統 script，一定在 `type="module"` 的 `assets/main.js`（延後到解析完才執行）之前跑完，所以 `draw()` 執行時 `window.kofiWidgetOverlay` 已存在。外部網址的單一來源是 `test/page-rules.js` 的 `KOFI_SCRIPT_SRC`。
- **初始化**：CSP 禁止內嵌 script，`draw()` 呼叫放在 `assets/kofi.js`：
  - `export const KOFI_ACCOUNT = 'findingfun'`
  - `export const KOFI_OPTIONS`：凍結的物件，內容恰為 `type: 'floating-chat'`、`'floating-chat.donateButton.text': 'Support me'`、`'floating-chat.donateButton.background-color': '#794bc4'`、`'floating-chat.donateButton.text-color': '#fff'`（以上四項逐字照使用者提供的程式碼）、`'floating-chat.stylesheets': '[]'`（本站加的：不載入 widget 預設的 Google Fonts 樣式表，少一個第三方；widget 字型改用系統字型）。
  - `export function drawKofi(win)`：若 `win.kofiWidgetOverlay.draw` 是函式，呼叫一次 `draw(KOFI_ACCOUNT, <KOFI_OPTIONS 的未凍結淺拷貝>)` 並回傳 `true`（widget 會改寫傳入的設定物件，所以不能傳凍結的原物件）；`win` 不是一般物件（`typeof win !== 'object'` 或 `null`；函式也不接受）、沒有 `kofiWidgetOverlay`、`draw` 不是函式、存取或呼叫時丟例外，一律回傳 `false`，不得拋出例外（widget 壞掉不能影響語言切換與頁面其他部分）。
  - `assets/main.js` 依序呼叫 `init(window)`、`drawKofi(window)`；`privacy.html` 沒載入 widget script，`drawKofi` 回傳 `false`、什麼都不做。
- widget 按鈕文字 `Support me` 是第三方 UI，不跟著語言切換（已知限制）。

### 4.3 README 要寫的事
- Ko-fi：連結是 `a#kofi-link`、帳號單一來源是 `assets/kofi.js` 的 `KOFI_ACCOUNT`；換帳號時兩處一起改（測試比對兩者一致）；widget 設定在 `KOFI_OPTIONS`；要再放寬 CSP 時先改本文件 §6。
- 隱私權政策同步規則（§5）。
- `TODO_FILL:` 待填清單：需要使用者之後決定或填寫、本 repo 無法完成的事項，每項一行以 `TODO_FILL:` 開頭（README 以外的檔案不放 `TODO_FILL:`）。

### 4.4 付費角色區塊與上架狀態（2026-12-23）
- 2026-12-24 使用者決定：0.2.0 改版時保留本區塊（「尚未開賣」的預告），只把區塊內的舊產品名改掉（現行名稱見本文件開頭）。
- 2026-12-24 使用者決定：產品名改為 Pixel Roomies／像素室友，全站與本文件一起改；「原名／舊名 Pixel Cat」註記保留（商店上架中的是 Pixel Cat）。商店網址、repo 名、網站網址與 `localStorage` 鍵 `pixelcat-site-lang` 不改。
- 2026-12-24 使用者決定：付費說明改寫成現有五種動物（不再只提貓），並校訂本頁中英文語句；付費條件（一次性購買、授權碼、Polar、尚未開賣）的意思不變，隱私權政策正本（`privacy.html`）不改。
- 2026-12-24 使用者決定：付費預告只做一般性說明，全站不點名、不描述、不以圖片或替代文字暗示任何尚未推出的角色。
- 擴充功能已上架。商店網址（使用者 2026-12-23 提供，已去掉追蹤參數）：`https://chromewebstore.google.com/detail/pixel-cat/eoademijbijcohppjamhidhadjlcadnl`。狀態列兩個 `p` 各把「商店連結」列的文字包成 `<a href="…">`，兩個 `href` 都逐字等於這個網址、不帶查詢參數；全頁沒有其他商店連結。和其他外部連結一樣不加 `target`／`rel`（referrer 已由 §6 第 2 條的 meta 關掉）。
- `section#paid-characters` 放在 `#features` 之後、`#privacy` 之前：一個 `h2`、一個 `p`、一個 `ul`（付費 1～6 依序），都照 §3.1 中英成對。
- 付費功能尚未開賣：區塊內**沒有任何 `<a>`**，全頁原始碼不含 `polar.sh`（任何大小寫），使用者不能從網站下單。
- 區塊內不寫價格（不含 `$`、`US$`、`NT$`、「元」），也不加聯絡方式。
- 角色圖是 ChatGPT 生成、沒有手動修改：全頁不得出現暗示人類創作的字句（手繪、手作、原創、親手、hand-drawn、hand-made、handmade、hand-crafted、original art）。
- 隱私付費註記與網站說明描述的是**目前版本**不連網；付費功能上線時要同時更新本節、`privacy.html` 與隱私 1（本次不改 `privacy.html`）。

## 5. `privacy.html` 內容
- 正本是擴充功能私有 repo 的 `docs/store/PRIVACY-POLICY.md`（中文）與 `docs/store/PRIVACY-POLICY.en.md`（英文），2026-12-25 版（擴充功能 0.2.1：動物的位置、面向與是否睡著改存在目前網站的 `sessionStorage`，不再存 `chrome.storage.local`；含 Ko-fi 贊助連結段落，位置在「網路與遠端程式碼」第一段之後，網址以純文字呈現、不是連結）。`privacy.html` 照抄成一對中英 `<article>`（`<article class="l-zh" lang="zh-Hant">` 與 `<article class="l-en" lang="en">` 相鄰，各含完整的一份政策；2026-12-06 起以 article 為配對單位，與現行頁面與 Y6 一致），不得增刪事實。正本改了，這頁要一起改（README 寫明）。
- `<title>`：`隱私權政策 Privacy Policy – Pixel Roomies 像素室友`。頁首有回首頁連結（`index.html`，「← 回首頁」／「← Home」）與切換鈕。
- 正本裡給維護者看的 HTML 註解不抄進頁面。
- **網站說明**（2026-12-06 新增，不是政策正本的一部分）：`<main>` 內、兩個 `<article>` 之前放 `<aside id="site-notice">`，內含一對中英 `p`，各自有一個連到 `index.html#privacy` 的連結（連結文字中文「首頁的「隱私」一節」、英文「the Privacy section of the home page」）。文案：
  - 中文：`這份隱私權政策說明的是 Pixel Roomies 擴充功能。本網站的首頁另外會從 Ko-fi 載入贊助按鈕，詳見首頁的「隱私」一節；這一頁不載入任何第三方內容。`
  - English：`This privacy policy covers the Pixel Roomies extension. Separately, this website's home page loads a support button from Ko-fi; see the Privacy section of the home page. This page loads no third-party content.`
  - 這段說明網站，不改動政策正本的任何事實，所以不必回寫正本；正本是否也要提到網站，由使用者決定（README `TODO_FILL:`）。本 repo 取不到正本，不得宣稱已同步。

## 6. 安全規則（ASVS 5.0 L2 V3 Web Frontend Security；GitHub Pages 不能設回應標頭，所以用 meta）

頁面分兩種：**widget 頁**（`test/page-rules.js` 的 `KOFI_PAGES`，目前只有 `index.html`）與**一般頁**（其他，目前是 `privacy.html`）。檢查器以 `checkPage(html, { exists, kofi })` 區分，`kofi` 省略時當 `false`（一般頁，最嚴格），給了但不是布林值就丟 `TypeError`。

每個頁面都必須：
1. `<head>` 元素內（不在 `<template>` 裡）有 CSP meta，放在任何 `<script>`、`<link>` 之前，字串必須與單一來源（`test/page-rules.js`）完全相同；不在 `<head>` 內、在 `<template>` 內、出現在 `<body>` 或任何非 head 內容元素（head 內容只有 `html`、`head`、`title`、`meta`、`link`、`script`、`style`、`base`、`noscript`、`template`）之後，或 head 內出現非空白文字（「空白」只指 HTML 的 tab、LF、FF、CR、空格，U+00A0 等都算文字；檢查器以原始文字判斷，字元參照（例如代表空格的 `&#32;`）與檔首 UTF-8 BOM 也算文字——比瀏覽器嚴格、可能誤拒，屬刻意的 fail-closed 取捨，本站頁面的 head 不得用字元參照或 BOM；`title`、`script`、`style`、`noscript`、`template` 的內容除外；瀏覽器會因此提早結束 head）之後，或 `</head>` 之後（缺 `</head>` 時也一樣）、或字串不相同，都算沒有（`CSP_MISSING`）：
   - 一般頁：`CSP` 常數＝`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests`
   - widget 頁：`CSP_KOFI` 常數＝`default-src 'none'; script-src 'self' https://storage.ko-fi.com/cdn/scripts/overlay-widget.js; style-src 'self' 'unsafe-inline' https://storage.ko-fi.com/cdn/; img-src 'self' https://storage.ko-fi.com/cdn/; frame-src https://ko-fi.com; base-uri 'none'; form-action 'none'; upgrade-insecure-requests`
   - **文件結構**（fail-closed）：去掉註解與文字後，依序切出的標籤序列裡（切標籤時依 WHATWG tokenizer 的屬性狀態（屬性名、屬性名之後、值之前、雙引號值、單引號值、未加引號值、引號值之後）判斷標籤在哪個 `>` 結束——只有在「值之前」狀態遇到的 `"`／`'` 才開始引號值；屬性名或未加引號值裡的引號都只是字元；開始與結束標籤用同一套規則、`<!…>`（如 doctype）從 `<!` 略過到第一個 `>` 為止（與 WHATWG 相同：doctype 識別字的引號內遇到 `>` 也會結束 doctype）；只看標籤名與開始／結束，屬性一律忽略，`</html x>` 也算 `</html>`，`<bodyguard>` 不是 `<body>`），若 `</html>` 出現超過一次或後面還有任何標籤、`</head>` 出現在第一個 `<head>` 開始標籤之前或超過一次、`<head>` 開始標籤超過一次（瀏覽器會忽略第二個 `<head>`，其中的 meta 不在 head 裡）、`</body>` 出現在第一個 `<body>` 開始標籤之前或超過一次或後面還有 `</html>` 以外的標籤，整頁的 CSP 與 referrer meta 都不算數（瀏覽器遇到這類錯置的結束標籤會改變 head／body 的建構，檢查器不模擬，一律拒絕）。比對開始標籤時要確認標籤名結束（`<header>` 不是 `<head>`）。
2. 有 `<meta name="referrer" content="no-referrer">`，位置規則與第 1 條的 CSP meta 相同（在 `<head>` 內、不在 `<template>`、body 開始前）；不符就是 `REFERRER_MISSING`。
3. 沒有內嵌程式或樣式：`<script>` 一律 `type="module"` 且 `src` 是 `assets/` 底下存在的 `.js`；唯一例外是 widget 頁上**恰好一個**只有 `src="<KOFI_SCRIPT_SRC>"`、沒有其他屬性的 Ko-fi script（§4.2）。一般頁出現 Ko-fi script、或 Ko-fi script 帶其他屬性／網址不完全相同，都是 `SCRIPT_BAD`；widget 頁上合格的 Ko-fi script 不是恰好一個就是 `KOFI_SCRIPT`。任何 `<script>` 有內文都是 `SCRIPT_INLINE`。頁面原始碼沒有 `<style>` 元素、`style` 屬性、任何 `on*` 事件屬性（widget 執行時自己插入的不算頁面原始碼，由 CSP 管）。
4. 頁面原始碼沒有 `<iframe>`、`<frame>`、`<object>`、`<embed>`、`<form>`、`<base>`；沒有 `target`、`srcdoc`、`srcset`、`formaction` 屬性（`srcset` 會繞過資源路徑檢查、`formaction` 會改變表單送出目標）。（widget 執行時建立的 iframe 由 CSP 的 `frame-src` 管。）
5. 資源（`<link href>`、`<img src>`）一律是 repo 內存在的相對路徑；不得有 scheme、`//`、開頭 `/`、`..`、反斜線。
6. `<a href>` 只允許：本頁存在的 `#id`；`PAGES` 裡的頁面（可帶 `?lang=zh-Hant|en` 與 `#id`）；`https:` 且主機完全等於白名單（`github.com`、`ko-fi.com`、`chromewebstore.google.com`）、沒有帳密與連接埠的外部網址（原始 `href` 的主機部分——scheme 之後去掉所有開頭斜線、到第一個 `/`、`?`、`#` 之前——不得出現 `:`，含預設的 `:443`；`https:////github.com:443/` 這類多斜線寫法也一樣）。`http:`、`javascript:`、`data:`、`mailto:` 一律不允許。
7. 每個 `<img>` 有非空的 `alt`。
8. 任何元素都不得有重複的屬性（屬性名不分大小寫；瀏覽器取第一個、檢查器若取最後一個會漏判）→ `DUP_ATTR`。

**`CSP_KOFI` 每一項的依據**（2026-12-06 13:05 UTC 下載並閱讀 `overlay-widget.js`：22,582 bytes、`last-modified: Wed, 04 Feb 2026 11:01:39 GMT`、`content-md5: HHgcDi9CF7EIl6lNlEmt1g==`；以及它載入的 `floating-chat-main.css`、`floating-chat-wrapper.css`，兩者都沒有 `@import` 與 `url(`。2026-12-06 查 Ko-fi 官方網站與說明中心：沒有找到官方的 CSP 需求說明，也沒有可加 SRI 的版本化 widget 網址，所以下表以讀程式碼為準）：

| 指令 | 來源 | 為什麼需要 |
|---|---|---|
| `script-src` | `https://storage.ko-fi.com/cdn/scripts/overlay-widget.js`（精確路徑，不是整個主機） | widget 本體；它不再載入其他 script、不用 `fetch`／`XMLHttpRequest` |
| `style-src` | `https://storage.ko-fi.com/cdn/` | widget 以 `<link>` 載入 `cdn/scripts/floating-chat-wrapper.css`（主頁）與 `floating-chat-main.css`（按鈕 iframe） |
| `style-src` | `'unsafe-inline'` | widget 用 `innerHTML` 插入帶 `style` 屬性的元素，並以 `document.write` 寫入沒有 `src` 的 `about:blank` iframe（會繼承本頁 CSP）其中含 `<style>` 元素與 `style` 屬性；內容含執行期設定值，無法用固定雜湊。只放寬樣式、只在 widget 頁；script 仍不允許 inline |
| `img-src` | `https://storage.ko-fi.com/cdn/` | 按鈕圖示 `cdn/logomarkLogo.png`（在繼承本頁 CSP 的 iframe 裡） |
| `frame-src` | `https://ko-fi.com` | 贊助視窗 iframe：`https://ko-fi.com/<帳號>/?hidefeed=true&widget=true&embed=true`；之後在 Ko-fi 內換頁仍是同主機 |
| 不加 | `fonts.googleapis.com`、`fonts.gstatic.com` | 用 `KOFI_OPTIONS` 的 `'floating-chat.stylesheets': '[]'` 關掉 widget 預設的 Google Fonts |

已知限制與接受的風險：
- meta CSP 無法設定 `frame-ancestors`，GitHub Pages 也不能加 `X-Frame-Options`；頁面沒有任何會改變狀態的操作，被嵌入框架的風險可接受。
- **Ko-fi script 沒有 SRI**（ASVS 5.0 V3.6.1 要求外部資源不能用 SRI 時要記錄安全決定，這裡就是該紀錄）：Ko-fi 只提供這個沒有版本號、會被原地更新的網址（`last-modified` 會變），加 `integrity` 會在 Ko-fi 更新時讓 widget 直接失效。接受的代價：Ko-fi（或其 CDN）若被入侵，惡意程式會以 `index.html` 的來源（`https://hhh25533.github.io`，與這個 GitHub 帳號的其他 Pages 共用，含 `localStorage`）執行。本站沒有登入、表單或機密，`localStorage` 只有語言偏好；`privacy.html` 不載入 widget。
- widget 的實際顯示與贊助流程只能在瀏覽器實測（CSP 是否擋到 widget 不會讓測試變紅）；Ko-fi 更新 script 後若需要新來源，先改本節再改常數。

（§6 的 `CSP` 與 `CSP_KOFI` 字串只在這裡與 `test/page-rules.js` 出現；改其中一處就要改另一處，檢查器測試會逐字比對。）

## 7. 驗收標準

| ID | 驗收標準 |
|---|---|
| AC-S1 | 初始語言依 §3.2 優先順序決定；不合法的值一律略過。 |
| AC-S2 | 按切換鈕會在中英之間切換，`<html lang>`、`data-lang`、按鈕文字同步更新，並寫入 `localStorage`。 |
| AC-S3 | `localStorage`／`location` 丟例外時頁面仍以合法語言顯示，不拋出例外。 |
| AC-S4 | 兩個頁面都符合 §6 全部規則（檢查器對頁面回傳空清單；`KOFI_PAGES` 裡的頁面以 `kofi: true` 檢查，其他以 `kofi: false`）。 |
| AC-S5 | 檢查器對違反 §6 每一條的範例 HTML 都回報對應的違規代碼（檢查器本身有效），每項保護都有獨立、不靠其他檢查擋錯的測試（移除任一保護都必須讓至少一個測試變紅）；含：重複屬性 → `DUP_ATTR`；CSP meta 在 `<body>` 或 `<template>` 內 → `CSP_MISSING`；`:443` → `LINK_BAD`；widget 頁用了 `CSP`、一般頁用了 `CSP_KOFI` → `CSP_MISSING`；一般頁出現 Ko-fi script、Ko-fi script 帶任何其他屬性或網址不同 → `SCRIPT_BAD`；widget 頁合格的 Ko-fi script 為 0 個或 2 個以上 → `KOFI_SCRIPT`；`kofi` 不是布林值 → `TypeError`；`CSP`、`CSP_KOFI`、`KOFI_SCRIPT_SRC`、`KOFI_PAGES`、`EXTERNAL_HOSTS` 與 §6 逐字相同。 |
| AC-S6 | 兩個頁面的中文元素與英文元素數量相同且都大於 0，`lang` 屬性與 class 一致；`style.css` 有 §3.1 的兩條隱藏規則（不在 CSS 註解內）。 |
| AC-S7 | `index.html` 含 §4 全部文案，`<title>` 與 `meta[name=description]` 逐字等於 §4；`privacy.html` 的 `<title>` 逐字等於 §5；兩個頁面合計只有一個主機為 `ko-fi.com` 的 `<a>`，且是 `a#kofi-link`（class 含 `kofi`），`href` 等於 `https://ko-fi.com/` ＋ `KOFI_ACCOUNT`；兩個頁面、`assets/*.js`、`assets/style.css`、`README.md` 都不含 `buymeacoffee` 與 `bmc-link`。 |
| AC-S8 | `privacy.html` 含正本的關鍵事實與 §5 的網站說明（`aside#site-notice`，在 `article` 之外，連到 `index.html#privacy`），沒有 TODO，沒有 Ko-fi script。 |
| AC-S9 | repo 沒有依賴（`package.json` 沒有 `dependencies`／`devDependencies`），沒有 lockfile。 |
| AC-S10 | `drawKofi` 依 §4.2：`draw` 可用時恰好呼叫一次，參數是 `KOFI_ACCOUNT` 與一個等於 `KOFI_OPTIONS`、但不是同一個物件也沒有凍結的拷貝，回傳 `true`；`KOFI_OPTIONS` 恰為 §4.2 的五個鍵值且已凍結；`win` 不合法、沒有 widget、`draw` 不是函式、存取或呼叫丟例外時回傳 `false` 且不拋出。 |
| AC-S11 | `index.html` 恰好有一個 §4.2 的 Ko-fi script 與一個 `assets/main.js` module script；`privacy.html` 恰好一個 script，是 `assets/main.js` module script，沒有 Ko-fi script；兩頁都恰好有一個 `<link rel="stylesheet" href="assets/style.css">`；`assets/main.js` 實際執行時先 `init(window)` 再 `drawKofi(window)`。 |
| AC-S12 | `README.md` 依 §4.3 說明 Ko-fi 連結、`KOFI_ACCOUNT`、`KOFI_OPTIONS`、隱私權政策同步，並有至少一行 `TODO_FILL:`；`index.html`、`privacy.html`、`assets/` 不含 `TODO_FILL`。 |
| AC-S13 | repo 衛生：`git ls-files` 列出的文字檔（排除 `.sessions/` 與 `.png`）不含使用者家目錄的絕對路徑（macOS `Users`、Linux `home`、Windows `Users` 三種家目錄前綴）與擴充功能私有 repo 的 GitHub 網址；沒有追蹤 `.env` 開頭的檔。偵測樣式的單一來源是 `test/repo-hygiene.test.js`，以字串拼接定義，讓文件與測試本身不會命中。`.sessions/` 依工作流程規定會進版控、可能含本機路徑，是否公開由使用者決定（session q-003）。 |
| AC-S14 | `index.html` 依 §4.4：有 `section#paid-characters`，順序在 `#features` 之後、`#privacy` 之前，內容為 §4 表格的付費文案；區塊內沒有 `<a>`、價格字樣；狀態列中英各有一個 §4.4 的商店連結（全頁恰兩個，`href` 逐字相同）；全頁沒有 `polar.sh`、人類創作字句、「即將上架」與「Coming soon」；隱私付費註記是 `#privacy` 內、在兩個 `ul` 之後、「本網站」小標之前的一對 `p`，原有的「不發出任何網路請求」清單項目保留不變。 |

## 8. 測試
- `bun test`（Bun 1.4 內建的 `bun:test` 與 `HTMLRewriter`，不裝任何套件）。
- 本機預覽：`python3 -m http.server 8000`，開 `http://localhost:8000/`。
