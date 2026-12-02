# Pixel Cat – website

Public help page and privacy policy for the Pixel Cat Chrome extension. The site is published with GitHub Pages at https://hhh25533.github.io/cat-extension-site/. The extension's source code is not in this repository.

中文：Pixel Cat Chrome 擴充功能的公開說明頁與隱私權政策，以 GitHub Pages 發佈於上述網址；擴充功能原始碼不在這個 repo。

## Replacing the Buy Me a Coffee link

The site has exactly one Buy Me a Coffee link: the `<a id="bmc-link">` element in `index.html`. It currently points to the Buy Me a Coffee home page. To point it at your own page, change only its `href`, from `https://www.buymeacoffee.com/` to `https://www.buymeacoffee.com/<your-username>`. Do not add a second link anywhere: `test/pages.test.js` checks that `buymeacoffee.com` appears exactly once across the site's HTML, CSS and JS.

中文：只改 `index.html` 裡 `id="bmc-link"` 那個連結的 `href`，改成你自己的 Buy Me a Coffee 網址；不要在別處再加一個。

## Privacy policy

`privacy.html` is the public version of the extension's privacy policy. The canonical texts are `docs/store/PRIVACY-POLICY.md` (Chinese) and `docs/store/PRIVACY-POLICY.en.md` (English) in the extension's source repository, which is not published here. When the policy changes, update the canonical texts and `privacy.html` together, and update `test/fixtures/privacy-text.json` so the tests keep checking the policy's key sentences.

中文：`privacy.html` 是擴充功能隱私權政策的公開版。修改時要與正本（`docs/store/PRIVACY-POLICY.md`／`.en.md`）同步，並更新 `test/fixtures/privacy-text.json`。

## Development

- `bun test` runs the tests with Bun 1.4. There is nothing to install: `package.json` declares no dependencies and the repo has no lockfile.
- Preview locally with `python3 -m http.server 8000`, then open http://localhost:8000/.
- The page rules (CSP, language pairs, allowed links) are in `docs/SITE-SPEC.md` §6.

中文：`bun test` 跑測試（不需要安裝依賴）；本機預覽用 `python3 -m http.server 8000`；頁面規則見 `docs/SITE-SPEC.md` §6。
