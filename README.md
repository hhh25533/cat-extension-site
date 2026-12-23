# Pixel Cat – website

Public help page and privacy policy for the Pixel Cat Chrome extension. The site is published with GitHub Pages at https://hhh25533.github.io/cat-extension-site/. The extension's source code is not in this repository.

中文：Pixel Cat Chrome 擴充功能的公開說明頁與隱私權政策，以 GitHub Pages 發佈於上述網址；擴充功能原始碼不在這個 repo。

## Ko-fi link and widget

The site supports the author through Ko-fi (https://ko-fi.com/findingfun).

- **Link**: the site has exactly one Ko-fi link, the `<a id="kofi-link">` element in the Support section of `index.html`. It works even without JavaScript.
- **Account**: the single source of the account name is `KOFI_ACCOUNT` in `assets/kofi.js`. To switch accounts, change `KOFI_ACCOUNT` and the `href` of `a#kofi-link` together; `test/pages.test.js` checks that they match.
- **Widget**: `index.html` loads Ko-fi's floating-chat widget (`https://storage.ko-fi.com/cdn/scripts/overlay-widget.js`), and `assets/main.js` calls `drawKofi(window)` from `assets/kofi.js`. The widget settings are in `KOFI_OPTIONS` in `assets/kofi.js`. `privacy.html` does not load the widget.
- **CSP**: the home page uses a slightly wider Content-Security-Policy (`CSP_KOFI`) that allows only the Ko-fi sources the widget needs. If Ko-fi changes its widget and needs another source, update `docs/SITE-SPEC.md` §6 first, then `test/page-rules.js`.

中文：全站唯一的 Ko-fi 連結是 `index.html` 的 `a#kofi-link`；帳號的單一來源是 `assets/kofi.js` 的 `KOFI_ACCOUNT`，換帳號時與連結的 `href` 一起改（測試會比對）。widget 只在首頁載入，設定在 `KOFI_OPTIONS`；要放寬 CSP 先改 `docs/SITE-SPEC.md` §6。

## Privacy policy

`privacy.html` is the public version of the extension's privacy policy. The canonical texts are `docs/store/PRIVACY-POLICY.md` (Chinese) and `docs/store/PRIVACY-POLICY.en.md` (English) in the extension's source repository, which is not published here. When the policy changes, update the canonical texts and `privacy.html` together, and update `test/fixtures/privacy-text.json` so the tests keep checking the policy's key sentences.

The short notice at the top of `privacy.html` (`aside#site-notice`) describes this website, not the extension, and is not part of the canonical policy.

中文：`privacy.html` 是擴充功能隱私權政策的公開版。修改時要與正本（`docs/store/PRIVACY-POLICY.md`／`.en.md`）同步，並更新 `test/fixtures/privacy-text.json`。頁首的 `aside#site-notice` 是本網站的說明，不屬於政策正本。

## To fill in

Items only the maintainer can decide or do. Remove each line once it is done.

- TODO_FILL: 擴充功能私有 repo 的 `docs/store/PRIVACY-POLICY.md`／`.en.md` 是否也要提到「說明網站的首頁會載入 Ko-fi」。本 repo 取不到正本，`privacy.html` 的網站說明尚未與正本同步。
- TODO_FILL: 部署到 GitHub Pages 後，用瀏覽器確認首頁的 Ko-fi 浮動按鈕會出現、贊助視窗能開啟，且開發人員工具的 Console 沒有 Content-Security-Policy 錯誤（自動測試驗證不到 widget 的實際顯示）。
- TODO_FILL: 確認 Ko-fi 頁面 https://ko-fi.com/findingfun 已設定完成（頭像、介紹、收款方式）。
- TODO_FILL: 首頁已寫「已上架 Chrome 線上應用程式商店」但還沒有連結；拿到商店網址後加進 `index.html`（要同時把商店主機加進 `docs/SITE-SPEC.md` §6 與 `test/page-rules.js` 的 `EXTERNAL_HOSTS`）。

## Development

- `bun test` runs the tests with Bun 1.4. There is nothing to install: `package.json` declares no dependencies and the repo has no lockfile.
- Preview locally with `python3 -m http.server 8000`, then open http://localhost:8000/.
- The page rules (CSP, language pairs, allowed links) are in `docs/SITE-SPEC.md` §6.

中文：`bun test` 跑測試（不需要安裝依賴）；本機預覽用 `python3 -m http.server 8000`；頁面規則見 `docs/SITE-SPEC.md` §6。
