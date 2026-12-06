// kofi.js 單元測試：widget 用假的 win／draw 物件，不需要瀏覽器、不載入 Ko-fi script。規格見 docs/SITE-SPEC.md §4.2。
import { describe, test, expect, mock } from 'bun:test';
import { drawKofi, KOFI_ACCOUNT, KOFI_OPTIONS } from '../assets/kofi.js';
import { readRepoFile } from './helpers.js';

const EXPECTED_OPTIONS = {
  type: 'floating-chat',
  'floating-chat.donateButton.text': 'Support me',
  'floating-chat.donateButton.background-color': '#794bc4',
  'floating-chat.donateButton.text-color': '#fff',
  'floating-chat.stylesheets': '[]',
};

/** 函式也是物件，但 win 必須是一般物件：就算函式上掛著可呼叫的 draw，也要回 false。 */
function functionWin(draw) {
  const win = () => {};
  win.kofiWidgetOverlay = { draw };
  return win;
}

describe('AC-S10 drawKofi：常數與設定物件', () => {
  test('D1 KOFI_ACCOUNT 是 findingfun；KOFI_OPTIONS 恰為五鍵且凍結', () => {
    expect(KOFI_ACCOUNT).toBe('findingfun');
    expect(KOFI_OPTIONS).toEqual(EXPECTED_OPTIONS);
    expect(Object.keys(KOFI_OPTIONS).length).toBe(5);
    expect(Object.isFrozen(KOFI_OPTIONS)).toBe(true);
  });

  test('D2 draw 可用：恰好呼叫一次，參數為帳號與未凍結的拷貝，回傳 true', () => {
    const draw = mock(() => undefined);
    const result = drawKofi({ kofiWidgetOverlay: { draw } });
    expect(result).toBe(true);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls[0][0]).toBe('findingfun');
    const cfg = draw.mock.calls[0][1];
    expect(cfg).toEqual(KOFI_OPTIONS);
    expect(cfg).not.toBe(KOFI_OPTIONS);
    expect(Object.isFrozen(cfg)).toBe(false);
  });

  test('D3 第三方改寫傳入的設定物件：下一次呼叫收到全新拷貝（字面鍵檢查），KOFI_OPTIONS 不變', () => {
    // 含句點的鍵若用 toHaveProperty 會被當成路徑，對字面鍵是空轉，所以用 Object.hasOwn 檢查；且必須在改寫之前記錄。
    const seenBefore = [];
    const draw = mock((account, cfg) => {
      seenBefore.push(Object.hasOwn(cfg, 'floating-chat.core.pageId'));
      cfg['floating-chat.core.pageId'] = 'x';
    });
    const win = { kofiWidgetOverlay: { draw } };
    drawKofi(win);
    drawKofi(win);
    expect(draw).toHaveBeenCalledTimes(2);
    expect(seenBefore).toEqual([false, false]);
    expect(draw.mock.calls[0][1]).not.toBe(draw.mock.calls[1][1]);
    expect(Object.keys(KOFI_OPTIONS).length).toBe(5);
    expect(KOFI_OPTIONS).toEqual(EXPECTED_OPTIONS);
  });

  test('D4 draw 以 kofiWidgetOverlay 為 this（方法呼叫）', () => {
    let seen;
    const overlay = { draw: function () { seen = this; } };
    drawKofi({ kofiWidgetOverlay: overlay });
    expect(seen).toBe(overlay);
  });
});

describe('AC-S10 drawKofi：不合法輸入一律回 false 且不拋出', () => {
  const badWindows = [
    ['win 為 undefined', undefined],
    ['win 為 null', null],
    ['win 為數字 42', 42],
    ['win 為字串 x', 'x'],
    ['win 為空物件（沒有 widget）', {}],
    ['kofiWidgetOverlay 為 null', { kofiWidgetOverlay: null }],
    ['kofiWidgetOverlay 為空物件（沒有 draw）', { kofiWidgetOverlay: {} }],
    ['draw 為字串', { kofiWidgetOverlay: { draw: 'x' } }],
    ['win 為函式（帶可呼叫的 draw）', functionWin(mock(() => undefined))],
  ];

  for (const [name, win] of badWindows) {
    test(`D5 ${name}：回 false、不拋出`, () => {
      expect(drawKofi(win)).toBe(false);
    });
  }

  test('D5b win 為函式：回 false、draw 未被呼叫', () => {
    const draw = mock(() => undefined);
    expect(drawKofi(functionWin(draw))).toBe(false);
    expect(draw).toHaveBeenCalledTimes(0);
  });

  test('D6 draw 丟例外：回 false、不拋出', () => {
    const win = { kofiWidgetOverlay: { draw() { throw new Error('boom'); } } };
    expect(drawKofi(win)).toBe(false);
  });

  test('D7 kofiWidgetOverlay 是丟例外的 getter：回 false、不拋出', () => {
    const win = {};
    Object.defineProperty(win, 'kofiWidgetOverlay', {
      get() { throw new Error('denied'); },
    });
    expect(drawKofi(win)).toBe(false);
  });
});

describe('AC-S11 main.js 先 init 再 drawKofi（靜態接縫）', () => {
  test('D8a main.js 匯入 drawKofi', () => {
    expect(readRepoFile('assets/main.js')).toContain("import { drawKofi } from './kofi.js';");
  });

  test('D8b init(window) 與 drawKofi(window) 各恰好一次，且 init 在前', () => {
    const main = readRepoFile('assets/main.js');
    const countOf = (needle) => main.split(needle).length - 1;
    expect(countOf('init(window);')).toBe(1);
    expect(countOf('drawKofi(window);')).toBe(1);
    expect(main.indexOf('init(window);')).toBeLessThan(main.indexOf('drawKofi(window);'));
  });
});
