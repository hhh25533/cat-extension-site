// repo 衛生：公開 repo 的追蹤檔不得含本機家目錄路徑與私有 repo 網址（SITE-SPEC AC-S13；push-L3-round1 H1）。

import { describe, test, expect } from 'bun:test';
import { ROOT, readRepoFile } from './helpers.js';

// 偵測樣式的單一來源。每個字串都用 + 拼接，原始碼裡不出現完整字樣，本檔與文件才不會命中自己。
const FORBIDDEN = Object.freeze([
  '/' + 'Users/',
  '/' + 'home/',
  'C:\\' + 'Users',
  'hhh25533/cat-extension' + '.git',
  'github.com/hhh25533/cat-extension' + '/',
]);

/** git 追蹤的所有檔（相對 repo 根目錄）；git 失敗就丟例外，不回空陣列（fail-closed）。 */
function trackedFiles() {
  const proc = Bun.spawnSync(['git', 'ls-files', '-z'], { cwd: ROOT });
  if (proc.exitCode !== 0) throw new Error('git ls-files 失敗');
  return proc.stdout.toString().split('\0').filter((f) => f !== '');
}

describe('repo 衛生（AC-S13）', () => {
  // G1：AC-S13，追蹤的文字檔（排除 .sessions/ 與 .png）不含家目錄絕對路徑與私有 repo 網址
  test('G1 追蹤的文字檔不含家目錄路徑與私有 repo 網址', () => {
    const files = trackedFiles().filter((f) => !f.startsWith('.sessions/') && !f.endsWith('.png'));
    expect(files.length).toBeGreaterThan(5);
    const hits = [];
    for (const file of files) {
      const text = readRepoFile(file);
      for (const pattern of FORBIDDEN) {
        if (text.includes(pattern)) hits.push(`${file}: ${pattern}`);
      }
    }
    expect(hits).toEqual([]);
  });

  // G2：AC-S13，沒有追蹤 .env 開頭的檔（原則八）
  test('G2 沒有追蹤 .env 開頭的檔', () => {
    const envFiles = trackedFiles().filter((f) => f.split('/').pop().startsWith('.env'));
    expect(envFiles).toEqual([]);
  });
});
