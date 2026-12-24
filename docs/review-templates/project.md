# Pixel Roomies 公開說明頁 — 審查用專案事實

GitHub Pages 靜態網站（純 HTML／CSS／原生 JS ES module），從 repo 根目錄發佈。沒有建置步驟、沒有伺服器、沒有資料庫、沒有任何 npm 依賴。測試用 Bun 1.4 內建的 `bun:test` 與 `HTMLRewriter`。

## 要讀的文件
- `docs/SITE-SPEC.md`（必讀：檔案、雙語機制、文案正本、安全規則 §6、驗收標準 AC-S1～AC-S9）

## 不要讀
- `assets/*.png`（二進位圖示）

## 本機啟動
- `python3 -m http.server 8000`，開 `http://localhost:8000/`。滲透測試面只有：頁面的 CSP（一般頁 `CSP`、widget 頁 `CSP_KOFI`，SITE-SPEC §6）／外部連結／內嵌內容、`lang.js` 對 `location.search` 與 `localStorage` 的處理（DOM XSS、不合法值）、`kofi.js` 對 `window.kofiWidgetOverlay` 不存在或異常時的 fail-safe（SITE-SPEC §4.2）。Ko-fi 的第三方 script 不在審查範圍（只審本站如何載入與限制它）；不得對 ko-fi.com 送任何攻擊流量。
- 公開 repo：不得出現原始碼、機密、`.env`。

## 變異測試
未導入 Stryker；請對變更檔做手動變異測試（改壞 → `bun test` 變紅 → 還原，`git status` 必須乾淨）。

```review-commands
lint: n/a: 未設定 linter；純靜態網站
typecheck: n/a: 純 JS，無建置與型別檢查工具
unit: bun test test/lang.test.js test/page-rules.test.js
integration: bun test
authz: n/a: 靜態網站，沒有認證或授權
fault: bun test test/lang.test.js
mutation: n/a: 未導入 Stryker；由 Codex 手動變異測試
e2e: n/a: 發佈前由 Codex 以 python3 -m http.server 在本機手動檢視；發佈後由 main session 以瀏覽器實機驗證
env_allow: TMPDIR
```
