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
   葉の形の刃を、両翼の前に出した軸に付けて、装着中は常に回す (葉の真ん中が回転の軸)。
   1枚の座標: 原点 = 付け根 (金具)、+x へ伸び、-y が外側 (刃)。
   機体には「付け根 (0, ∓BLADE_ROOT_Y)」で付き、付け根から前へ BLADE_HUB の所に回転の軸がある
   (原点はスロット wing の取り付け点)。金具と軸は翼に残り、葉だけが回る。
   lo: 下の翼用 (上下を反転して描くので、光の当たり方を逆にした版) */
const BLADE_ROOT_Y = 14.6, BLADE_HUB = 9.5;
const BLADE_CX = 8.1, BLADE_CY = -0.6;   // 1枚の座標での回転の中心 (葉の真ん中)
const BLADE_LEAF = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0C10.2 2 4.2 2.3 0.4 0Z";
const BLADE_EDGE = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0";
// 葉 (刃) だけ
function bladeLeafShape(t, lo){
  const face = lo
    ? [[0, "#1d5a2a"], [0.45, "#3a9a46"], [0.8, "#5cbf4f"], [1, "#a6e07e"]]
    : [[0, "#d2f7a4"], [0.32, "#62c252"], [0.68, "#2f8a3c"], [1, "#164d22"]];
  return `<defs>${SV.lin(t + "f", 0, -3.4, 0, 2, face)}</defs>
  <path d="${BLADE_EDGE}" stroke="${SHIP_CYAN}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".22"/>
  <path d="${BLADE_LEAF}" fill="url(#$${t}f)" stroke="#123d1b" stroke-width=".45" stroke-linejoin="round"/>
  <path d="M4 -0.3L5.4 -2.3M6.8 -0.45L8.4 -2.7M9.6 -0.45L11.1 -2.3M12.3 -0.3L13.4 -1.4M5 -0.2L6.2 1.2M8.2 -0.35L9.4 1.15M11.2 -0.3L12.2 0.75" stroke="#1c5326" stroke-width=".3" opacity=".6" fill="none"/>
  <path d="M1 0.1Q8 -0.5 15.2 0" stroke="#e3f7c8" stroke-width=".45" opacity=".75" fill="none"/>
  <path d="${BLADE_EDGE}" stroke="#f4ffe4" stroke-width=".55" stroke-linecap="round" fill="none" opacity="${lo ? 0.7 : 0.95}"/>`;
}
// 付け根の金具 (原点)
function bladeMount(t){
  return `<defs>${SV.lin(t + "m", 0, -1.5, 0, 1.5, [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}</defs>
  <rect x="-1.5" y="-1.5" width="3.6" height="3" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <rect x="1.5" y="-1.2" width=".7" height="2.4" fill="#ffc83d"/>
  <circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
// 金具から回転の軸までの細い軸 (原点 = 付け根)
const bladeArm = t => `
  <path d="M1.8 0H${BLADE_HUB}" stroke="#1c252e" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M1.8 0H${BLADE_HUB}" stroke="#7d8d9c" stroke-width=".8" stroke-linecap="round"/>
  <path d="M2 -0.2H${BLADE_HUB - 0.2}" stroke="#d4dee8" stroke-width=".25" stroke-linecap="round"/>
  ${bladeMount(t)}`;
// 回転の軸の留め具 (原点 = 軸。丸いので回しても見た目が変わらない)
const bladeCap = t => `<defs>${SV.rad(t + "c", 0, 0, 1.3, [[0, "#ffffff"], [0.45, "#aebccb"], [1, "#3a4652"]])}</defs>
  <circle r="1.25" fill="url(#$${t}c)" stroke="#1c252e" stroke-width=".3"/><circle r=".45" fill="#ffc83d"/>`;
// 葉を軸に合わせて置く (原点 = 回転の軸)
const bladeLeafCentered = (t, lo) => `<g transform="translate(${-BLADE_CX} ${-BLADE_CY})">${bladeLeafShape(t, lo)}</g>`;
// 刃を回す (DOM 用)。下の翼は上下反転の中にあるので、逆回りになって左右対称に見える
const bladeSpin = anim => anim ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur=".5s" repeatCount="indefinite"/>` : "";

// 1枚 + 金具 (一覧のアイコン)
defSVG("equip/blade_leaf_one", [-1.8, -4.4, 18.2, 7.2], (args) => bladeLeafShape("b", !!args.lo) + bladeMount("b"), { canvas: true, dom: true });
// キャンバス用: 回る葉 (原点 = 回転の軸) / 金具と軸 (原点 = 付け根)
defSVG("equip/blade_leaf_spin", [-9.4, -9.4, 18.8, 18.8], (args) => bladeLeafCentered("s", !!args.lo) + bladeCap("s"), { canvas: true });
defSVG("equip/blade_arm", [-1.9, -1.9, BLADE_HUB + 2.6, 3.8], bladeArm("a"), { canvas: true });
// 機体に付けた両翼の2枚 (DOM: 格納庫・装備モーダル)
const bladeSide = (t, y, lo, anim) => `<g transform="translate(0 ${y})">${bladeArm(t)}
  <g transform="translate(${BLADE_HUB} 0)${lo ? " scale(1 -1)" : ""}"><g>${bladeSpin(anim)}${bladeLeafCentered(t, lo)}</g>${bladeCap(t)}</g></g>`;
defSVG("equip/blade_leaf", [-2, -24, BLADE_HUB + 9.2, 48], (args) => bladeSide("u", -BLADE_ROOT_Y, false, args.anim) + bladeSide("l", BLADE_ROOT_Y, true, args.anim), { dom: true });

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
