// Ko-fi widget 初始化模組：帳號與 floating-chat 設定的單一來源，規格見 docs/SITE-SPEC.md §4.2。

/** Ko-fi 帳號（單一來源；index.html 的連結與 README 須與它一致）。 */
export const KOFI_ACCOUNT = 'findingfun';

/** floating-chat widget 設定；凍結，但 widget 會改寫傳入的物件，所以 drawKofi 只傳拷貝。 */
export const KOFI_OPTIONS = Object.freeze({
  type: 'floating-chat',
  'floating-chat.donateButton.text': 'Support me',
  'floating-chat.donateButton.background-color': '#794bc4',
  'floating-chat.donateButton.text-color': '#fff',
  'floating-chat.stylesheets': '[]',
});

/** 呼叫頁面已載入的 Ko-fi widget（window.kofiWidgetOverlay.draw）；成功呼叫回傳 true，widget 不可用或任何例外回傳 false，不拋出。 */
export function drawKofi(win) {
  try {
    if (typeof win !== 'object' || win === null) return false;
    const overlay = win?.kofiWidgetOverlay;
    if (typeof overlay?.draw !== 'function') return false;
    overlay.draw(KOFI_ACCOUNT, { ...KOFI_OPTIONS });
    return true;
  } catch {
    return false;
  }
}
