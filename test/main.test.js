// main.js 進入點的接縫測試：以假 window 實際執行，證明 init 之後才呼叫 drawKofi（SITE-SPEC §4.2、AC-S11；L3 round1 F1）。
import { describe, test, expect, mock } from 'bun:test';
import { fakeWin } from './fake-dom.js';
import { KOFI_ACCOUNT, KOFI_OPTIONS } from '../assets/kofi.js';

describe('AC-S11 main.js 實際執行：先 init 再 drawKofi（行為接縫）', () => {
  test('E1 執行 main.js：init 先套用語言，接著 drawKofi 以 KOFI_ACCOUNT 與設定拷貝呼叫 draw 一次', async () => {
    const win = fakeWin({ search: '?lang=en' });
    const snapshot = [];
    const draw = mock((account, cfg) => {
      snapshot.push({
        account,
        cfg,
        dataLang: win.document.documentElement.getAttribute('data-lang'),
        toggleHidden: win.document.button.hasAttribute('hidden'),
      });
    });
    win.kofiWidgetOverlay = { draw };

    const had = 'window' in globalThis;
    const prev = globalThis.window;
    globalThis.window = win;
    try {
      await import('../assets/main.js');
    } finally {
      if (had) globalThis.window = prev;
      else delete globalThis.window;
    }

    expect(draw).toHaveBeenCalledTimes(1);
    expect(snapshot[0].account).toBe(KOFI_ACCOUNT);
    expect(snapshot[0].cfg).toEqual(KOFI_OPTIONS);
    expect(snapshot[0].dataLang).toBe('en');
    expect(snapshot[0].toggleHidden).toBe(false);
  });
});
