// 進入點：先啟動語言切換，再初始化 Ko-fi widget（規格見 docs/SITE-SPEC.md §3、§4.2）。
import { init } from './lang.js';
import { drawKofi } from './kofi.js';
init(window);
drawKofi(window);
