"use strict";
/* =========================================================
   svg/ship.js - 自機「BISH-01 採掘艇」の SVG アセット

   座標系: +x が機首、機体の中心が原点 (装備のスロット位置もこの座標: data/equipment.js の SLOTS)
     ship/body    機体 (白銀の胴体 + 濃紺の後退翼 + 左右のエンジン + 機首の装備マウント)
     ship/shadow  地面に落ちる影
     ship/flame   噴射炎 (原点 = ノズル、-x へ伸びる)
     ship/ghost   高速移動の残像
     ship/sub     サブ機「BISH-02」(自機と同じ形。灯と翼が紫 = 大水晶のフラグメントで作った機体: game/sub.js)
     ship/sub_flame  サブ機の噴射炎
     ship/opt     オプション「BISH-OP」(自機と同じ形 = 装備の受け口も同じ。灯と翼が琥珀 = 自機に付き従う随伴機: game/option.js)
     ship/opt_flame  オプションの噴射炎
     ship/opt_link   オプションと自機をつなぐ光の粒 (render/option.js が線の上に並べる)
   ========================================================= */

const SHIP_CYAN = "#7df9ff";
const SHIP_VB = [-21, -19, 39, 38];
const SHIP_OUTLINE = "M17 -4.8 L12 -5 L5 -5.6 L-3 -15.2 L-9 -16.8 L-12.4 -14.6 L-10.6 -10.4 L-17.4 -10.4 L-18.2 -3 L-18.2 3 L-17.4 10.4 L-10.6 10.4 L-12.4 14.6 L-9 16.8 L-3 15.2 L5 5.6 L12 5 L17 4.8 Z";
const SHIP_WING = "M5.5 -5.4 L-3 -15.2 L-9 -16.8 L-12.4 -14.6 L-10.4 -5.4 Z";
const SHIP_FUSELAGE = "M16.8 0 L12.2 -4.9 L3 -5.9 L-8 -5.3 L-15.6 -3.3 L-16.8 0 L-15.6 3.3 L-8 5.3 L3 5.9 L12.2 4.9 Z";

const SUB_TINT = "#c79bff";   // サブ機の灯の色 (大水晶・フラグメントの紫)
const OPT_TINT = "#ffa94d";   // オプションの灯の色 (琥珀。自機のシアン・サブ機の紫と見分ける)
// 機体の絵。P = 色 (c: 灯 / wi: 翼のグラデ 4 色 / ws: 翼の縁 / wl: 翼の筋 / cd: キャノピーの奥)
const SHIP_PAL = { c: SHIP_CYAN, wi: ["#3e6a90", "#1b3350", "#142a40", "#0a1524"], ws: "#bfe6ff", wl: "#5f8db5", cd: "#06324c" };
const SUB_PAL = { c: SUB_TINT, wi: ["#6a4c9e", "#33205a", "#271848", "#110a22"], ws: "#e4d4ff", wl: "#9278c8", cd: "#2c0f4e" };
const OPT_PAL = { c: OPT_TINT, wi: ["#9a6a32", "#5a3a16", "#432a0e", "#1f1306"], ws: "#ffe2bd", wl: "#c99052", cd: "#4a2606" };
function shipBodySvg(P){
  let hazard = "";
  for (let k = 0; k < 6; k++){ const x = 9.5 + k * 2.2; hazard += `M${x} -5 L${x + 1.1} -5 L${x - 2.4} 5 L${x - 3.5} 5 Z `; }
  const wingLines = "M-0.5 -8.2 L-9.8 -8.6 M-3.6 -11.8 L-10.6 -12.3";
  return `<defs>
    ${SV.lin("hu", 0, -6, 0, 6, [[0, "#ffffff"], [0.3, "#dce7f1"], [0.62, "#93a8bc"], [1, "#4a5d70"]])}
    ${SV.lin("wi", 0, -17, 0, 17, [[0, P.wi[0]], [0.42, P.wi[1]], [0.58, P.wi[2]], [1, P.wi[3]]])}
    ${SV.lin("na", 0, -3, 0, 3, [[0, "#b6c6d4"], [0.45, "#4a5967"], [1, "#161d26"]])}
    ${SV.lin("co", 0, -4.6, 0, 4.6, [[0, "#5b6774"], [0.5, "#2a323c"], [1, "#151a20"]])}
    ${SV.rad("ca", 7.2, -1, 4.8, [[0, "#f2ffff"], [0.3, P.c], [1, P.cd]])}
    ${SV.radBox("ex", [[0, "#ffffff"], [0.4, P.c], [1, P.c, 0]])}
    ${SV.blur("b", 1.3)}${SV.blur("s", 0.6)}
    <clipPath id="$cl"><rect x="11.4" y="-4.6" width="5.6" height="9.2" rx="1"/></clipPath>
  </defs>
  <path d="${SHIP_OUTLINE}" fill="${P.c}" opacity=".32" filter="url(#$b)"/>
  <g fill="url(#$wi)" stroke="${P.ws}" stroke-width=".6" stroke-linejoin="round"><path d="${SHIP_WING}"/><path d="${svgMirrorY(SHIP_WING)}"/></g>
  <g stroke="${P.wl}" stroke-width=".45" fill="none"><path d="${wingLines}"/><path d="${svgMirrorY(wingLines)}"/></g>
  <g stroke="${P.c}" stroke-linecap="round" fill="none">
    <path d="M4.4 -6.4 L-3.4 -14.6 M4.4 6.4 L-3.4 14.6" stroke-width="1.1"/>
    <path d="M4.4 -6.4 L-3.4 -14.6 M4.4 6.4 L-3.4 14.6" stroke-width="2.8" opacity=".35" filter="url(#$s)"/>
  </g>
  <g fill="none" stroke="#ffc83d" stroke-width=".55" stroke-linejoin="round" opacity=".85">
    <path d="M-7.4 -13 l1.4 -1.2 l1.4 1.2 M-7.4 -11.2 l1.4 -1.2 l1.4 1.2"/><path d="M-7.4 13 l1.4 1.2 l1.4 -1.2 M-7.4 11.2 l1.4 1.2 l1.4 -1.2"/>
  </g>
  <g fill="url(#$na)" stroke="#a6bfd0" stroke-width=".4"><rect x="-17.4" y="-10.3" width="15.4" height="4.8" rx="2.3"/><rect x="-17.4" y="5.5" width="15.4" height="4.8" rx="2.3"/></g>
  <g fill="#0c1219"><rect x="-3.4" y="-9.6" width="1.4" height="3.4" rx=".5"/><rect x="-3.4" y="6.2" width="1.4" height="3.4" rx=".5"/></g>
  <g stroke="#2c3946" stroke-width=".4"><path d="M-14 -10.2 V-5.6 M-10 -10.2 V-5.6 M-14 5.6 V10.2 M-10 5.6 V10.2"/></g>
  <g><ellipse cx="-17.5" cy="-7.9" rx="1.1" ry="2.1" fill="#0b1118" stroke="${P.c}" stroke-width=".45"/><ellipse cx="-17.5" cy="7.9" rx="1.1" ry="2.1" fill="#0b1118" stroke="${P.c}" stroke-width=".45"/>
    <circle cx="-17.6" cy="-7.9" r="1.5" fill="url(#$ex)"/><circle cx="-17.6" cy="7.9" r="1.5" fill="url(#$ex)"/></g>
  <path d="${SHIP_FUSELAGE}" fill="url(#$hu)" stroke="#ffffff" stroke-width=".5" stroke-linejoin="round"/>
  <path d="M11 -3.7 L3 -4.6 L-7 -4.1 L-7 -1.2 L11 -1.2 Z" fill="#ffffff" opacity=".28"/>
  <g stroke="#5a7590" stroke-width=".45" fill="none"><path d="M-8 -5.2 V5.2 M-12 -4.2 V4.2 M-2.4 -5.7 V5.7 M-15.4 0 H-3"/></g>
  <rect x="-13.6" y="-.65" width="8.6" height="1.3" rx=".65" fill="${P.c}" opacity=".9"/>
  <rect x="-13.6" y="-.65" width="8.6" height="1.3" rx=".65" fill="${P.c}" opacity=".5" filter="url(#$s)"/>
  <ellipse cx="6.2" cy="0" rx="4.9" ry="2.75" fill="url(#$ca)" stroke="#062033" stroke-width=".6"/>
  <path d="M3.7 -2.3 V2.3" stroke="#062033" stroke-width=".5"/>
  <ellipse cx="7.6" cy="-1.05" rx="2.1" ry=".6" fill="#fff" opacity=".85"/>
  <rect x="11.4" y="-4.6" width="5.6" height="9.2" rx="1" fill="url(#$co)" stroke="#c9d6e2" stroke-width=".45"/>
  <path d="${hazard}" fill="#ffc83d" opacity=".9" clip-path="url(#$cl)"/>
  <circle cx="12.5" cy="-3.6" r=".45" fill="#e8eef4"/><circle cx="12.5" cy="3.6" r=".45" fill="#e8eef4"/>
  <circle cx="-10.8" cy="-15.6" r="1.1" fill="#ff4d6d"/><circle cx="-10.8" cy="15.6" r="1.1" fill="#57e39a"/>`;
}
defSVG("ship/body", SHIP_VB, () => shipBodySvg(SHIP_PAL), { canvas: true, dom: true });
defSVG("ship/sub", SHIP_VB, () => shipBodySvg(SUB_PAL), { canvas: true, dom: true });
// オプション: 機体は同じで、翼の付け根に随伴の印 (琥珀の輪と、自機の方へ向いた三角) を足す
defSVG("ship/opt", SHIP_VB, () => shipBodySvg(OPT_PAL) + `
  <g fill="none" stroke="${OPT_TINT}" stroke-width=".7"><circle cx="-6.2" cy="-11.6" r="2"/><circle cx="-6.2" cy="11.6" r="2"/></g>
  <g fill="${OPT_TINT}"><circle cx="-6.2" cy="-11.6" r=".8"/><circle cx="-6.2" cy="11.6" r=".8"/></g>`, { canvas: true, dom: true });

defSVG("ship/shadow", [-23, -21, 43, 42], `<defs>${SV.blur("b", 1.8)}</defs><path d="${SHIP_OUTLINE}" fill="#000" filter="url(#$b)"/>`, { canvas: true });

defSVG("ship/flame", [-27, -6, 30, 12], `<defs>${SV.lin("o", 0, 0, -24, 0, [[0, SHIP_CYAN, 0.95], [0.55, SHIP_CYAN, 0.5], [1, SHIP_CYAN, 0]])}${SV.lin("i", 0, 0, -11, 0, [[0, "#fff"], [1, "#fff", 0]])}${SV.blur("b", 1.1)}</defs>
  <path d="M1 -4C-6 -4.6 -14 -2.6 -24 0C-14 2.6 -6 4.6 1 4Z" fill="url(#$o)" filter="url(#$b)"/>
  <path d="M0.5 -2C-3 -2 -7 -1.2 -11 0C-7 1.2 -3 2 0.5 2Z" fill="url(#$i)"/>`, { canvas: true });

defSVG("ship/sub_flame", [-27, -6, 30, 12], `<defs>${SV.lin("o", 0, 0, -24, 0, [[0, SUB_TINT, 0.95], [0.55, SUB_TINT, 0.5], [1, SUB_TINT, 0]])}${SV.lin("i", 0, 0, -11, 0, [[0, "#fff"], [1, "#fff", 0]])}${SV.blur("b", 1.1)}</defs>
  <path d="M1 -4C-6 -4.6 -14 -2.6 -24 0C-14 2.6 -6 4.6 1 4Z" fill="url(#$o)" filter="url(#$b)"/>
  <path d="M0.5 -2C-3 -2 -7 -1.2 -11 0C-7 1.2 -3 2 0.5 2Z" fill="url(#$i)"/>`, { canvas: true });

defSVG("ship/opt_flame", [-27, -6, 30, 12], `<defs>${SV.lin("o", 0, 0, -24, 0, [[0, OPT_TINT, 0.95], [0.55, OPT_TINT, 0.5], [1, OPT_TINT, 0]])}${SV.lin("i", 0, 0, -11, 0, [[0, "#fff"], [1, "#fff", 0]])}${SV.blur("b", 1.1)}</defs>
  <path d="M1 -4C-6 -4.6 -14 -2.6 -24 0C-14 2.6 -6 4.6 1 4Z" fill="url(#$o)" filter="url(#$b)"/>
  <path d="M0.5 -2C-3 -2 -7 -1.2 -11 0C-7 1.2 -3 2 0.5 2Z" fill="url(#$i)"/>`, { canvas: true });

// オプションと自機をつなぐ光の粒 (原点が中心)
defSVG("ship/opt_link", [-4, -4, 8, 8], `<defs>${SV.radBox("g", [[0, "#ffffff"], [0.35, OPT_TINT, 0.9], [1, OPT_TINT, 0]])}</defs><circle r="4" fill="url(#$g)"/>`, { canvas: true });

defSVG("ship/ghost", SHIP_VB, `<defs>${SV.blur("b", 1.6)}</defs><path d="${SHIP_OUTLINE}" fill="${SHIP_CYAN}" opacity=".45" filter="url(#$b)"/><path d="${SHIP_OUTLINE}" fill="${SHIP_CYAN}" fill-opacity=".16" stroke="${SHIP_CYAN}" stroke-width="1.1" stroke-linejoin="round"/>`, { canvas: true });

// 残骸: 耐久切れで落とした積み荷のコンテナ (game/cargo.js)。ワールドの大きさ (1辺 約 20)。キャンバスに焼いて描く
defSVG("ship/pod", [-14, -15, 28, 28], `<defs>
    <linearGradient id="$b" x1="0" y1="0" x2="0" y2="1">${svgStops([[0, "#dfe9f2"], [0.5, "#93a8bb"], [1, "#4a5e72"]])}</linearGradient>
    <radialGradient id="$l">${svgStops([[0, "#ffd0c8"], [0.45, "#ff4d4d"], [1, "#ff4d4d", 0]])}</radialGradient>
  </defs>
  <ellipse cx="1.5" cy="9" rx="11" ry="2.6" fill="#000" opacity=".35"/>
  <rect x="-10.5" y="-6.5" width="21" height="14" rx="2.6" fill="url(#$b)" stroke="#2c3a48" stroke-width="1"/>
  <path d="M-10.5 -1.6h21v3.6h-21z" fill="#ffc83d"/>
  <path d="M-7 -1.6l-3.6 3.6M-2 -1.6l-3.6 3.6M3 -1.6l-3.6 3.6M8 -1.6l-3.6 3.6" stroke="#3a2a10" stroke-width="1.3"/>
  <path d="M-4.2 -6.5v14M4.2 -6.5v14" stroke="#2c3a48" stroke-width=".9" opacity=".7"/>
  <path d="M-9.2 -5.2h18.4" stroke="#fff" stroke-width=".9" opacity=".7" stroke-linecap="round"/>
  <rect x="-2" y="-10.2" width="4" height="3.9" rx="1" fill="#3a4b5c"/>
  <circle cx="0" cy="-10.6" r="5.5" fill="url(#$l)" opacity=".8"/>
  <circle cx="0" cy="-10.6" r="2.1" fill="#ff5a4d" stroke="#ffe2dc" stroke-width=".6"/>`, { canvas: true, dom: true });

// 機体 + 装備を1枚の SVG に (右パネル・装備モーダル・タイトル)
//   opts.equip: スロット → 装備のキー (省略時はいまの装備。装備モーダルのドラッグ中の「付けたらこうなる」に使う)
//   opts.animate: 装備のアニメーションを動かす
//   装備はスロットの順 (data/equipment.js の SLOT_KEYS) に重ねる。ボット (3 つまで) は機体の右に1列に並べて見せる
const SHIP_VIEW = [-22, -24, 78, 48];   // 機体 + 全スロットの装備 + ボットの列が収まる範囲 (css の .eqm-ship-box の縦横比と合わせる)
//   opts.body: 機体の絵 (省くと自機の ship/body。サブ機は ship/sub)
function shipComposite(opts){
  opts = opts || {};
  const equip = opts.equip || state.equip, parts = [{ name: opts.body || "ship/body" }];
  if (typeof coatStage === "function" && coatStage()) parts.push({ name: "ship/coat", args: { k: coatStage() } });   // 耐圧コートの装甲板 (図鑑など、data/ship.js が無いときは出さない)
  for (const slot of SLOT_KEYS){
    const e = EQUIPS[equip[slot]], s = SLOTS[slot], art = e && typeof equipArt === "function" ? equipArt(e) : e && e.art;   // 覚醒の段の絵 (data/equipment.js)
    if (e && s && svgHas(art)) parts.push({ name: art, args: { anim: !!opts.animate }, transform: `translate(${s.x} ${s.y})${s.scale ? ` scale(${s.scale})` : ""}` });
  }
  return svgCompose(opts.view || SHIP_VIEW, parts, opts.cls);
}
