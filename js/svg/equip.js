"use strict";
/* =========================================================
   svg/equip.js - 装備の SVG アセット

   1つの装備 = 1つのアセット "equip/<装備のキー>" (data/equipment.js の EQUIPS[key].art)。
   原点 = 機体のスロットの取り付け点。+x が機首の向き。
   引数 args:
     anim: true  → DOM 用。SMIL で動かす (格納庫・HUD)
     off:  数値  → キャンバス用のコマ (回転などを数コマに焼き分ける。render/art.js の EQUIP_ART)
   メインウェポン (機首): equip/drill_starter
   サブウェポン   (両翼): equip/blade_leaf (左右2枚) / equip/blade_leaf_one (1枚。キャンバスと一覧のアイコン)
   ボット         (随伴): equip/bot_cloud
   ========================================================= */

/* ---------- スターター・ドリル ----------
   ハブ (ボルト留め) → 銅色の駆動リング → 螺旋の溝が入った円すいのビット。
   回転は「溝の縞が先端へ流れる」ことで表す */
const DRILL_FRAMES = 6, DRILL_PITCH = 4, DRILL_TIP = 21;
defSVG("equip/drill_starter", [-1, -6, 23, 12], (args) => {
  const off = args.off || 0;
  let fl = "", hl = "";
  for (let k = -1; k <= 5; k++){
    const x = 4 + k * DRILL_PITCH + off;
    fl += `M${x} -5.2 L${x + 1.6} -5.2 L${x + 4.6} 5.2 L${x + 3} 5.2 Z `;
    hl += `M${x + 1.6} -5.2 L${x + 4.6} 5.2 `;
  }
  const anim = args.anim ? `<animateTransform attributeName="transform" type="translate" from="0 0" to="${DRILL_PITCH} 0" dur="0.32s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin("bt", 0, -4.6, 0, 4.6, [[0, "#ffffff"], [0.28, "#e3eaf0"], [0.6, "#8796a5"], [1, "#2b3641"]])}
    ${SV.lin("hb", 0, -5.4, 0, 5.4, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]])}
    ${SV.lin("rg", 0, -4.8, 0, 4.8, [[0, "#ffe0a0"], [0.45, "#d9862b"], [1, "#5e330b"]])}
    <clipPath id="$cn"><path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z"/></clipPath>
  </defs>
  <rect x="-0.6" y="-5.4" width="4.2" height="10.8" rx="1" fill="url(#$hb)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="-3.7" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="3.7" r=".5" fill="#e8eef4"/>
  <rect x="3.3" y="-4.9" width="2" height="9.8" rx=".6" fill="url(#$rg)"/>
  <path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z" fill="url(#$bt)"/>
  <g clip-path="url(#$cn)"><g>${anim}
    <path d="${fl}" fill="#17212c" fill-opacity=".55"/>
    <path d="${hl}" stroke="#ffffff" stroke-opacity=".5" stroke-width=".35" fill="none"/>
  </g></g>
  <path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z" fill="none" stroke="#eef5fb" stroke-width=".45" stroke-linejoin="round"/>
  <circle cx="${DRILL_TIP - 0.8}" cy="0" r=".7" fill="#ffffff"/>`;
}, { canvas: true, dom: true });

// ドリルの先端の赤熱 (原点 = 先端)
defSVG("equip/drill_heat", [-6, -6, 12, 12], `<defs>${SV.rad("h", 0, 0, 6, [[0, "#ffffff"], [0.25, "#ffe08a"], [0.55, "#ff8a2a", 0.7], [1, "#ff5a1a", 0]])}</defs><circle r="6" fill="url(#$h)"/>`, { canvas: true });

/* ---------- リーフブレード (サブウェポン) ----------
   葉の形の刃を、両翼の前の縁から前へ向けて付ける。外側の縁が研いだ刃 (明るい線)。
   1枚の座標: 原点 = 付け根 (金具)、+x へ伸び、-y が外側 (刃)。
   機体には「付け根 (0, ∓BLADE_ROOT_Y)・外へ BLADE_ANG 度」で付く (原点はスロット wing の取り付け点)。
   lo: 下の翼用 (上下を反転して描くので、光の当たり方を逆にした版) */
const BLADE_ROOT_Y = 14.6, BLADE_ANG = 12;
const BLADE_LEAF = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0C10.2 2 4.2 2.3 0.4 0Z";
const BLADE_EDGE = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0";
function bladeLeafBody(t, lo){
  const face = lo
    ? [[0, "#1d5a2a"], [0.45, "#3a9a46"], [0.8, "#5cbf4f"], [1, "#a6e07e"]]
    : [[0, "#d2f7a4"], [0.32, "#62c252"], [0.68, "#2f8a3c"], [1, "#164d22"]];
  return `<defs>
    ${SV.lin(t + "f", 0, -3.4, 0, 2, face)}
    ${SV.lin(t + "m", 0, -1.5, 0, 1.5, [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}
  </defs>
  <path d="${BLADE_EDGE}" stroke="${SHIP_CYAN}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".22"/>
  <path d="${BLADE_LEAF}" fill="url(#$${t}f)" stroke="#123d1b" stroke-width=".45" stroke-linejoin="round"/>
  <path d="M4 -0.3L5.4 -2.3M6.8 -0.45L8.4 -2.7M9.6 -0.45L11.1 -2.3M12.3 -0.3L13.4 -1.4M5 -0.2L6.2 1.2M8.2 -0.35L9.4 1.15M11.2 -0.3L12.2 0.75" stroke="#1c5326" stroke-width=".3" opacity=".6" fill="none"/>
  <path d="M1 0.1Q8 -0.5 15.2 0" stroke="#e3f7c8" stroke-width=".45" opacity=".75" fill="none"/>
  <path d="${BLADE_EDGE}" stroke="#f4ffe4" stroke-width=".55" stroke-linecap="round" fill="none" opacity="${lo ? 0.7 : 0.95}"/>
  <rect x="-1.5" y="-1.5" width="3.6" height="3" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <rect x="1.5" y="-1.2" width=".7" height="2.4" fill="#ffc83d"/>
  <circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
// 刃をゆっくり振る (DOM 用)。付け根を中心に外側へ
const bladeSway = anim => anim ? `<animateTransform attributeName="transform" type="rotate" values="0;-7;0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="1.8s" repeatCount="indefinite"/>` : "";
defSVG("equip/blade_leaf_one", [-1.8, -4.4, 18.2, 7.2], (args) => bladeLeafBody("b", !!args.lo), { canvas: true, dom: true });
defSVG("equip/blade_leaf", [-2, -20.4, 18.4, 40.8], (args) => `
  <g transform="translate(0 ${-BLADE_ROOT_Y}) rotate(${-BLADE_ANG})"><g>${bladeSway(args.anim)}${bladeLeafBody("u", false)}</g></g>
  <g transform="translate(0 ${BLADE_ROOT_Y}) rotate(${BLADE_ANG}) scale(1 -1)"><g>${bladeSway(args.anim)}${bladeLeafBody("l", true)}</g></g>`, { dom: true });

/* ---------- クラウドボット (ボット) ----------
   雲のかたまりに、黒いバイザーとシアンの目、黄色いアンテナ。原点 = 雲の中心。
   輪郭は「同じ形を太い線で描いてから、上を塗りだけで重ねる」(ふくらみの境目に線を出さない) */
const BOT_PUFFS = `<circle cx="-3.6" cy=".8" r="3.3"/><circle cx=".4" cy="-1.6" r="4.3"/><circle cx="4.2" cy=".9" r="3.1"/><rect x="-5.8" y=".2" width="12.2" height="4" rx="2"/>`;
defSVG("equip/bot_cloud", [-7.8, -9.4, 15.8, 15], (args) => {
  const bob = args.anim ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1.2;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="2.4s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin("c", 0, -6, 0, 4.4, [[0, "#ffffff"], [0.55, "#e4edf7"], [1, "#9fb2c6"]])}
    ${SV.rad("e", 1.7, 0.3, 1.5, [[0, "#f2ffff"], [0.45, SHIP_CYAN], [1, "#0a4a66"]])}
    ${SV.radBox("g", [[0, SHIP_CYAN, 0.55], [1, SHIP_CYAN, 0]])}
  </defs>
  <g>${bob}
    <path d="M.4 -5.9L1.4 -7.8" stroke="#8fa3b8" stroke-width=".55" stroke-linecap="round"/>
    <circle cx="1.5" cy="-8.1" r=".8" fill="#ffd60a"/><circle cx="1.25" cy="-8.35" r=".25" fill="#fff8d0"/>
    <g fill="none" stroke="#6f86a0" stroke-width="1.1">${BOT_PUFFS}</g>
    <g fill="url(#$c)">${BOT_PUFFS}</g>
    <ellipse cx=".3" cy="3.5" rx="5.6" ry="1" fill="#6f84a0" opacity=".3"/>
    <rect x="-3.4" y="-.9" width="7.6" height="3" rx="1.5" fill="#0b1a26" stroke="#3a5a74" stroke-width=".35"/>
    <circle cx="1.8" cy=".6" r="2.4" fill="url(#$g)"/>
    <ellipse cx="1.8" cy=".6" rx="1.35" ry="1" fill="url(#$e)"/>
    <circle cx="1.35" cy=".25" r=".32" fill="#ffffff"/>
    ${SV.shine("M-2.4 -3.4Q-.6 -5.3 1.9 -5.2", 0.9, 0.85)}
  </g>`;
}, { canvas: true, dom: true });
