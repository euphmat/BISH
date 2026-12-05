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
// 宇宙基地: 四隅の塔のある外壁・下の門・まん中の発着台 (基地の枠)
defSVG("ui/base", [0, 0, 24, 24], `<path d="M3.6 6.6h16.8v11.2H3.6z" fill="#1b3350" stroke="#9fb6c8" stroke-width="1.4" stroke-linejoin="round"/>
    <g fill="#3e6a90" stroke="#dce7f1" stroke-width=".9"><rect x="1.6" y="4.4" width="4.4" height="4.4" rx=".8"/><rect x="18" y="4.4" width="4.4" height="4.4" rx=".8"/><rect x="1.6" y="15.4" width="4.4" height="4.4" rx=".8"/><rect x="18" y="15.4" width="4.4" height="4.4" rx=".8"/></g>
    <path d="M9.4 16.4h5.2v2.6H9.4z" fill="#060b10"/><path d="M9.4 17.8h5.2" stroke="#ffc83d" stroke-width="1.1" stroke-dasharray="1.2 .9"/>
    <circle cx="12" cy="11.6" r="3" fill="none" stroke="#7df9ff" stroke-width="1.3"/><circle cx="12" cy="11.6" r="1.1" fill="#7df9ff"/>`, { dom: true });
// 船体: 耐久を蓄える緑の電池 (耐久の上限。船体の強化のカード・帰還の集計)
defSVG("ui/hull", [0, 0, 24, 24], `<rect x="9" y="1.8" width="6" height="2.8" rx=".9" fill="#dce7f1"/>
    <rect x="5" y="4.2" width="14" height="17.6" rx="2.6" fill="#0d1d2e" stroke="#dce7f1" stroke-width="1.4"/>
    <rect x="7.2" y="6.6" width="9.6" height="12.8" rx="1.3" fill="#57e39a"/><rect x="7.2" y="6.6" width="9.6" height="2.4" rx="1.2" fill="#c8ffe2" opacity=".55"/>
    <path d="M13.4 7.6 9.2 13.6h2.8l-1.2 4.8 4.4-6.2h-2.8z" fill="#0b2a1a" stroke-linejoin="round"/>`, { dom: true });

// 耐久 (エネルギー): 緑の稲妻 (HUD の耐久のゲージ)
defSVG("ui/energy", [0, 0, 24, 24], `<path d="M13.6 2.4 5 13.4h5.6L8.8 21.6 18.4 10h-5.8z" fill="#57e39a" stroke="#e2fff0" stroke-width="1" stroke-linejoin="round"/>`, { dom: true });
// 積み荷: 警告帯を巻いた木箱 (HUD の積み荷・積載量・帰還の集計)
defSVG("ui/cargo", [0, 0, 24, 24], `<path d="M3.5 8 12 4l8.5 4v9L12 21l-8.5-4z" fill="#8a5a32"/><path d="M3.5 8 12 12l8.5-4L12 4z" fill="#c9935a"/>
    <path d="M12 12v9M3.5 8 12 12l8.5-4" fill="none" stroke="#3f2614" stroke-width="1.1"/><path d="M7.6 6 16 10.1v4.6" fill="none" stroke="#ffc83d" stroke-width="1.9"/>
    <path d="M3.5 8 12 4l8.5 4v9L12 21l-8.5-4z" fill="none" stroke="#f3d6ae" stroke-width="1" stroke-linejoin="round"/>`, { dom: true });
// 耐圧コート: 泥を焼いた陶の盾 (金継ぎの線) と、押し返される圧の矢じり
defSVG("ui/coat", [0, 0, 24, 24], `<path d="M12 2.6 19.6 5.4V11.6C19.6 16.4 16.4 19.8 12 21.6 7.6 19.8 4.4 16.4 4.4 11.6V5.4z" fill="#94714f" stroke="#f0d8b8" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M12 2.6 19.6 5.4V11.6C19.6 16.4 16.4 19.8 12 21.6z" fill="#573f2a" opacity=".75"/>
    <path d="M5.8 6.6 12 4.4" stroke="#ffe9d0" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <path d="M8.2 5.2 10.4 9.2 7.6 12.2 10.6 15 9.6 19.2M10.4 9.2 14.6 10.6 17.8 8.6M10.6 15 14.8 14.4 16.6 16.8" fill="none" stroke="#5e3608" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M8.2 5.2 10.4 9.2 7.6 12.2 10.6 15 9.6 19.2M10.4 9.2 14.6 10.6 17.8 8.6M10.6 15 14.8 14.4 16.6 16.8" fill="none" stroke="#ffd86a" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`, { dom: true });
// 修復ドック: 回る矢印と緑の稲妻 (耐久を回復する速さ)
defSVG("ui/dock", [0, 0, 24, 24], `<g fill="none" stroke="#7df9ff" stroke-width="2" stroke-linecap="round"><path d="M19.1 9.4A7.6 7.6 0 0 0 4.9 9.4"/><path d="M4.9 14.6A7.6 7.6 0 0 0 19.1 14.6"/></g>
    <g fill="#7df9ff"><path d="M4.1 12.2 2.6 8.4 7 9.2z"/><path d="M19.9 11.8l1.5 3.8-4.4-.8z"/></g>
    <path d="M13.4 6.4 8.8 12.8h3l-1.2 4.8 4.8-6.6h-3z" fill="#57e39a" stroke="#e2fff0" stroke-width=".8" stroke-linejoin="round"/>`, { dom: true });
// ブースター: 石炭を燃やして噴く炎と、速さの山形 (高速移動の速さ。機体の枠)
defSVG("ui/boost", [0, 0, 24, 24], `<path d="M1.6 12Q5 8.2 9.4 9.6L9.4 14.4Q5 15.8 1.6 12Z" fill="#ff9f43"/><path d="M4.4 12Q6.4 10.4 9.4 11v2Q6.4 13.6 4.4 12Z" fill="#fff2b0"/>
    <path d="M9 8.6l3.4-1.4v9.6L9 15.4z" fill="#2b2f36" stroke="#9fb6c8" stroke-width=".9" stroke-linejoin="round"/>
    <g fill="none" stroke="#7df9ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 7.4l4.4 4.6-4.4 4.6"/><path d="M18 7.4l4.4 4.6-4.4 4.6" opacity=".55"/></g>`, { dom: true });
// 救難ビーコン: 赤い灯と電波 (救難の SOS)
defSVG("ui/beacon", [0, 0, 24, 24], `<path d="M9 21.4h6l-1.5-9.4h-3z" fill="#3e6a90" stroke="#dce7f1" stroke-width="1" stroke-linejoin="round"/>
    <path d="M7.6 5.4a6.6 6.6 0 0 0 0 8M16.4 5.4a6.6 6.6 0 0 1 0 8M4.6 3a10.4 10.4 0 0 0 0 12.8M19.4 3a10.4 10.4 0 0 1 0 12.8" fill="none" stroke="#ff8a7a" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="12" cy="9.4" r="2.8" fill="#ff5a4d" stroke="#ffe2dc" stroke-width=".9"/>`, { dom: true });
// 警告: 赤い三角 (積み荷を落とす危険・満杯)
defSVG("ui/warn", [0, 0, 24, 24], `<path d="M12 2.8 22.2 20.6H1.8z" fill="#ff6a5a" stroke="#ffe2dc" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M12 9v5.6" stroke="#2a0805" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.4" fill="#2a0805"/>`, { dom: true });

// 帰還: 基地 (屋根のある門) へ戻る矢印 (節目の知らせ)
defSVG("ui/return", [0, 0, 24, 24], `<path d="M3.4 21V11.2L12 4l8.6 7.2V21h-5.4v-5.6H8.8V21z" fill="#12304a" stroke="#7df9ff" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M12 8.4v5.2M9.6 11.4 12 13.8l2.4-2.4" fill="none" stroke="#eafeff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`, { dom: true });
// 満載: 山盛りの木箱と金の星 (積み荷が満杯)
defSVG("ui/full", [0, 0, 24, 24], `<path d="M2.6 11.6h18.8l-1.6 9.6H4.2z" fill="#8a5a32" stroke="#f3d6ae" stroke-width="1.1" stroke-linejoin="round"/><path d="M3.4 15.6h17.2" stroke="#ffc83d" stroke-width="1.8"/>
    <path d="M12 1.6l1.9 4 4.4.5-3.3 3 .9 4.3-3.9-2.2-3.9 2.2.9-4.3-3.3-3 4.4-.5z" fill="#ffd60a" stroke="#fff6c8" stroke-width=".8" stroke-linejoin="round"/>`, { dom: true });

// 拾わない: 赤い丸に斜線 (積み荷の画面の切り替え・HUD の印)
defSVG("ui/skip", [0, 0, 24, 24], `<circle cx="12" cy="12" r="8.2" fill="none" stroke="#ff6a5a" stroke-width="2.6"/><path d="M6.4 17.6 17.6 6.4" stroke="#ff6a5a" stroke-width="2.6" stroke-linecap="round"/>`, { dom: true });
// 捨てる: 開いたハッチから木箱が外へ出ていく (積み荷の画面の捨てる所)
defSVG("ui/dump", [0, 0, 24, 24], `<path d="M2.6 19.4h12.2" stroke="#dce7f1" stroke-width="1.8" stroke-linecap="round"/><path d="M14.8 19.4l3.4-3.6" stroke="#ffc83d" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M9.4 4.6l6.2 1.6-1.6 6.2-6.2-1.6z" fill="#c9935a" stroke="#3f2614" stroke-width=".9"/><path d="M10.6 7.6l3.6.9" stroke="#ffc83d" stroke-width="1.1"/>
    <path d="M5 15.4c3.4.4 7.2-.6 10.6-4.2M15.6 11.2l.4 3.2M15.6 11.2l-3 .9" fill="none" stroke="#ff8a7a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`, { dom: true });

// フラグメント: 大水晶のかけら (紫の結晶片。光は左上から)。大水晶を削ると手に入る通貨 (右パネルの基地の枠)
defSVG("ui/frag", [0, 0, 24, 24], `<path d="M12 2.2 18.6 9.4 14.6 21.6H9.4L5.4 9.4z" fill="#6a46b8" stroke="#f0e6ff" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M12 2.2 9.4 9.4 12 21.6 14.6 9.4z" fill="#b99aff"/><path d="M12 2.2 5.4 9.4h4z" fill="#e6dbff"/><path d="M5.4 9.4h13.2" stroke="#f0e6ff" stroke-width=".7" opacity=".7"/>
    <path d="M19.6 3.4v3M18.1 4.9h3" stroke="#e6dbff" stroke-width="1.1" stroke-linecap="round"/>`, { dom: true });
// 素材 (右上のボタン・素材の画面): 土の箱の上に、緑の葉と紫の水晶が乗った小さな山 (光は左上から)
defSVG("ui/mats", [0, 0, 24, 24], `<path d="M2.8 13.2 9.4 10.2 16 13.2v6.2L9.4 22.4 2.8 19.4z" fill="#7d5030"/><path d="M2.8 13.2 9.4 16.2 16 13.2 9.4 10.2z" fill="#a8733d"/>
    <path d="M9.4 16.2v6.2" stroke="#3f2614" stroke-width="1"/><path d="M2.8 13.2 9.4 10.2 16 13.2v6.2L9.4 22.4 2.8 19.4z" fill="none" stroke="#f3d6ae" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M4.4 11.6C3.6 7.2 6.4 4.4 10.6 4.6 10.8 8.8 8.4 11.4 4.4 11.6z" fill="#5fae3e" stroke="#d9ffc8" stroke-width=".9" stroke-linejoin="round"/><path d="M4.6 11.4 9.4 6.6" stroke="#2c6a2a" stroke-width="1" stroke-linecap="round"/>
    <path d="M17.4 2.4 21.6 7.8 19.4 16.4H15.4L13.2 7.8z" fill="#6a46b8" stroke="#f0e6ff" stroke-width="1" stroke-linejoin="round"/><path d="M17.4 2.4 15.8 7.8 17.4 16.4 19 7.8z" fill="#b99aff"/><path d="M17.4 2.4 13.2 7.8h2.6z" fill="#e6dbff"/>`, { dom: true });
// サブ機: 上から見た小さな機体 (紫の灯)。HUD のサブ機の行・装備モーダルの切り替え
defSVG("ui/sub", [0, 0, 24, 24], `<path d="M21 12 16.4 9.6 11 9.2 6.6 3.6 3.8 3 4.8 9.2 2.6 10.4V13.6L4.8 14.8 3.8 21 6.6 20.4 11 14.8 16.4 14.4z" fill="#33205a" stroke="#e4d4ff" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M20.4 12 16 10.2H6.4L4.6 12 6.4 13.8H16z" fill="#dce7f1"/><ellipse cx="13" cy="12" rx="2.6" ry="1.4" fill="#c79bff"/>`, { dom: true });
// 優先採掘 (サブ機のスキル): サブ機の紫の照準の中に、狙う素材の結晶 (光は左上から)。右パネルのタイル・設定の画面
defSVG("ui/prio", [0, 0, 24, 24], `<circle cx="12" cy="12" r="7.6" fill="#1c1236" stroke="#c79bff" stroke-width="1.6"/>
    <path d="M12 1.8v4.2M12 18v4.2M1.8 12H6M18 12h4.2" stroke="#c79bff" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M12 7.4 15.8 12 12 16.6 8.2 12z" fill="#e0a800" stroke="#fff2b0" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M12 7.4 8.2 12h3.8z" fill="#fff2b0"/><path d="M12 7.4 15.8 12H12z" fill="#ffd60a"/>`, { dom: true });

/* ---------- 強化の画面のジャンルのタブ (ui/panel.js の PANEL_GROUPS。名前: ui/g_<ジャンル>) ----------
   小さなタブで見分けやすいように、形はくっきり・色はジャンルごとに 1 つ。選んでいるタブはシアンの地に乗る (暗い縁で地から浮かせる) */
// メイン: 機首のドリル (右向きの円すい・らせんの溝・金の根元)
defSVG("ui/g_main", [0, 0, 24, 24], `<path d="M2.6 7.4h5.2v9.2H2.6z" fill="#3e6a90" stroke="#0b1622" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M7.4 5.6 22 12 7.4 18.4z" fill="#ffc83d" stroke="#3a2600" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M7.4 5.6 22 12H7.4z" fill="#ffe9a0"/>
    <path d="M10.6 7.2 9.6 16.8M14.2 8.8l-1 6.4M17.6 10.3l-.6 3.4" stroke="#8a5a00" stroke-width="1.3" stroke-linecap="round"/>`, { dom: true });
// サブ: 両翼の刃 (上下に 2 枚の緑の葉の刃と、まん中の機体の芯)
defSVG("ui/g_sub", [0, 0, 24, 24], `<g stroke="#0e2a12" stroke-width="1.2" stroke-linejoin="round">
    <path d="M6 9.6C8 4.2 14.4 1.6 21.4 2.6 19.4 7.6 13.8 10.2 6 9.6z" fill="#57c46a"/>
    <path d="M6 14.4C8 19.8 14.4 22.4 21.4 21.4 19.4 16.4 13.8 13.8 6 14.4z" fill="#57c46a"/></g>
    <path d="M7.6 8.8C11 6 15.6 4.4 20 3.8M7.6 15.2C11 18 15.6 19.6 20 20.2" stroke="#c8ffcf" stroke-width="1" stroke-linecap="round" fill="none"/>
    <rect x="2.4" y="9.6" width="12" height="4.8" rx="2.4" fill="#dce7f1" stroke="#0b1622" stroke-width="1.1"/>`, { dom: true });
// ボット: 飛び回る丸いボット (シアンの目・アンテナ・小さなはね)
defSVG("ui/g_bot", [0, 0, 24, 24], `<path d="M12 2.4v3.4" stroke="#dce7f1" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="2.6" r="1.6" fill="#ffc83d"/>
    <g fill="#9fb6c8" stroke="#0b1622" stroke-width="1"><path d="M3.6 10.4 1.4 8.2v7.6l2.2-2.2z"/><path d="M20.4 10.4l2.2-2.2v7.6l-2.2-2.2z"/></g>
    <rect x="3.6" y="5.6" width="16.8" height="14.4" rx="5.6" fill="#dce7f1" stroke="#0b1622" stroke-width="1.3"/>
    <rect x="6.4" y="9.2" width="11.2" height="6.4" rx="3.2" fill="#0b1622"/>
    <circle cx="9.6" cy="12.4" r="1.6" fill="#7df9ff"/><circle cx="14.4" cy="12.4" r="1.6" fill="#7df9ff"/>`, { dom: true });
// ボム: 丸い爆弾と、火花の散る導火線
defSVG("ui/g_bomb", [0, 0, 24, 24], `<circle cx="10.4" cy="14.2" r="7.6" fill="#4a3424" stroke="#0b0806" stroke-width="1.3"/>
    <path d="M5.6 11.6a5.4 5.4 0 0 1 4-3.6" stroke="#c9935a" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M14 6.4 15.6 4.8" stroke="#9fb6c8" stroke-width="2.4" stroke-linecap="round"/><path d="M15.6 4.8Q17 3 18.6 4" stroke="#c9935a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M20 4.6 18.6 4M19.6 2 18.8 3.4M21.8 5.8 19.8 5" stroke="#ff9f43" stroke-width="1.4" stroke-linecap="round"/><circle cx="18.8" cy="4.2" r="1.3" fill="#ffd60a"/>`, { dom: true });
// 機体: 上から見た自機 (シアンの灯。サブ機の ui/sub と同じ形で色だけ自機)
defSVG("ui/g_ship", [0, 0, 24, 24], `<path d="M21 12 16.4 9.6 11 9.2 6.6 3.6 3.8 3 4.8 9.2 2.6 10.4V13.6L4.8 14.8 3.8 21 6.6 20.4 11 14.8 16.4 14.4z" fill="#1b3350" stroke="#dce7f1" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M20.4 12 16 10.2H6.4L4.6 12 6.4 13.8H16z" fill="#dce7f1"/><ellipse cx="13" cy="12" rx="2.6" ry="1.4" fill="#7df9ff"/>
    <path d="M2.6 11.2H1M2.6 12.8H1" stroke="#ff9f43" stroke-width="1.2" stroke-linecap="round"/>`, { dom: true });

// 使いやすい呼び名 (DOM 用。共有シンボルを <use> で置く)
const uiIcon = (key, cls) => svgUse("ui/" + key, cls || "ui-ico");
const matIcon = (key, cls) => svgUse("mat/" + key, cls || "mat-ico");
