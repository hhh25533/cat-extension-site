// 測試共用 helper：repo 路徑、檔案存在與讀取、整份 HTML 的文字（空白正規化）。

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** repo 根目錄的絕對路徑（結尾含 /）。 */
export const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** repo 內相對路徑的檔案是否存在。 */
export function exists(relPath) {
  return existsSync(join(ROOT, relPath));
}

/** 用 HTMLRewriter 收集整份 HTML 的文字，空白正規化成單一空白後回傳。 */
export async function pageText(html) {
  const chunks = [];
  const rewriter = new HTMLRewriter().onDocument({ text(t) { chunks.push(t.text); } });
  await rewriter.transform(new Response(html)).text();
  return chunks.join('').replace(/\s+/g, ' ');
}

/** 讀取 repo 內相對路徑的 UTF-8 文字檔；不存在就丟例外。 */
export function readRepoFile(relPath) {
  return readFileSync(join(ROOT, relPath), 'utf8');
}
