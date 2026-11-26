"use strict";
/* =========================================================
   svg/ui.js - 画面の UI のアイコン (24x24)  名前: ui/<キー>
   小さく表示するので線は太め・形は単純に。色は UI の色 (シアン = 操作・自機) に合わせる。
   ========================================================= */

defSVG("ui/planet", [0, 0, 24, 24], `<circle cx="12" cy="12" r="7.4" fill="#2b5f8a"/><path d="M5.6 9.6c2.2.4 3 2 5 1.6 1.6-.3 1.8-2.4 3.8-2.6 1.4-.1 2.6.6 3.2 1.4" stroke="#6fc35a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M7 15.6c1.6-.6 2.8.4 4.2 0 1.2-.4 1.6-1.6 3-1.6" stroke="#8a5a32" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="7.4" fill="none" stroke="#9fdcff" stroke-width=".9"/><path d="M2.6 14.6c2.6 2.6 15.4-1.4 18.8-6" stroke="#7df9ff" stroke-width="1" fill="none" opacity=".7"/>`, { dom: true });
defSVG("ui/depth", [0, 0, 24, 24], `<path d="M3 9h18" stroke="#6fc35a" stroke-width="1.8"/><path d="M3 9h18v11H3z" fill="#7d5030" opacity=".55"/><path d="M12 4v13m-3.4-3.4L12 17l3.4-3.4" stroke="#7df9ff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, { dom: true });
defSVG("ui/space", [0, 0, 24, 24], `<circle cx="12" cy="12" r="2.2" fill="#7df9ff"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2" stroke="#9fdcff" stroke-width="1.3" stroke-linecap="round"/>`, { dom: true });
defSVG("ui/speed", [0, 0, 24, 24], `<path d="M3 15a9 9 0 0 1 18 0" stroke="#9fb6c8" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M12 15l4.6-5" stroke="#7df9ff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15" r="1.6" fill="#fff"/>`, { dom: true });
defSVG("ui/clock", [0, 0, 24, 24], `<circle cx="12" cy="12" r="8.4" fill="none" stroke="#9fb6c8" stroke-width="1.6"/><path d="M12 7.2V12l3.4 2.2" stroke="#7df9ff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`, { dom: true });
defSVG("ui/route", [0, 0, 24, 24], `<path d="M5 19c0-5 14-3 14-9 0-3-3-5-6-5" stroke="#9fb6c8" stroke-width="1.6" fill="none" stroke-dasharray="2.4 2"/><circle cx="5" cy="19" r="2" fill="#7df9ff"/><path d="M11 3l3 2-3 2" stroke="#7df9ff" stroke-width="1.6" fill="none"/>`, { dom: true });
defSVG("ui/blocks", [0, 0, 24, 24], `<path d="M4 10l5-2.5L14 10v6l-5 2.5L4 16z" fill="#7d5030"/><path d="M4 10l5 2.5 5-2.5L9 7.5z" fill="#5fae3e"/><path d="M12 6.5l4.5-2.2L21 6.5v5.4l-4.5 2.2-4.5-2.2z" fill="#8c9097"/><path d="M12 6.5l4.5 2.2L21 6.5l-4.5-2.2z" fill="#b4b8bf"/>`, { dom: true });
defSVG("ui/deep", [0, 0, 24, 24], `<path d="M12 3v15" stroke="#9fb6c8" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M7 14l5 6 5-6" fill="#7df9ff"/><path d="M3 5h18" stroke="#6fc35a" stroke-width="2"/>`, { dom: true });
defSVG("ui/level", [0, 0, 24, 24], `<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z" fill="#ffd60a" stroke="#fff2b0" stroke-width=".6"/>`, { dom: true });
defSVG("ui/base", [0, 0, 24, 24], `<circle cx="12" cy="12" r="8" fill="none" stroke="#9fb6c8" stroke-width="2.4"/><circle cx="12" cy="12" r="8" fill="none" stroke="#7df9ff" stroke-width=".8" stroke-dasharray="2 3"/>
    <path d="M1.5 10.5h4v3h-4zM18.5 10.5h4v3h-4z" fill="#3e6a90" stroke="#bfe6ff" stroke-width=".6"/><circle cx="12" cy="12" r="3.4" fill="#dce7f1"/><circle cx="12" cy="12" r="1.4" fill="#7df9ff"/>`, { dom: true });
defSVG("ui/hull", [0, 0, 24, 24], `<path d="M12 2.6l7.6 3v5.6c0 4.6-3.2 8.4-7.6 10.2C7.6 19.6 4.4 15.8 4.4 11.2V5.6z" fill="#1b3350" stroke="#dce7f1" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 6.4v11.2M8 10.6h8" stroke="#57e39a" stroke-width="2.2" stroke-linecap="round"/>`, { dom: true });

// 使いやすい呼び名 (DOM 用。共有シンボルを <use> で置く)
const uiIcon = (key, cls) => svgUse("ui/" + key, cls || "ui-ico");
const matIcon = (key, cls) => svgUse("mat/" + key, cls || "mat-ico");
