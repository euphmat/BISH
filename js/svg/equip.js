"use strict";
/* =========================================================
   svg/equip.js - 装備の SVG アセット

   1つの装備 = 1つのアセット "equip/<装備のキー>" (data/equipment.js の EQUIPS[key].art)。
   原点 = 機体のスロットの取り付け点。+x が機首の向き。
   引数 args:
     anim: true  → DOM 用。SMIL で動かす (格納庫・HUD)
     off:  数値  → キャンバス用のコマ (回転などを数コマに焼き分ける。render/art.js の EQUIP_ART)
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
