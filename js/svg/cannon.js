"use strict";
/* =========================================================
   svg/cannon.js - 星核砲 (宇宙基地の真上に浮かぶ砲台) と、旅立ちの画面の星の絵

   base/cannon (args.k = 組み上がった段 0〜10。data/station.js の CANNON_COST の数):
     座標はワールド単位、原点 = 砲台の中心 (宇宙基地の中心から CANNON_DY 上)。+y が下 = 大水晶の向き。砲口は (0, CN_MUZZLE)
     部品は 10 個で、段ごとに 1 つずつ組み上がる。まだの部品は青い設計図の点線 (博物館の標本と同じ見せ方)
       0 台座の梁 / 1・2 左右の推進器 / 3 金の導管 / 4 砲身の根元 / 5 冷却の輪の砲身 / 6 砲口の冠 / 7 星核の炉 / 8 放熱板 / 9 金の環
   fx/cannon_glow = 炉と砲口の光 (足して光らせる) / ui/cannon = 右パネルのアイコン
   star/<STARS のキー> = 旅立ちの画面の次の星 (ui/travel.js)。star/none = まだ見つかっていない星
   ========================================================= */

const CN_VB = [-126, -80, 252, 160];
const CN_MUZZLE = 74;   // 砲口の y (data/station.js の CANNON_MUZZLE はこれを使う)
const CN_BLUE = (d) => `<path d="${d}" fill="#5aa9ff" fill-opacity=".05" stroke="#7cc0ff" stroke-width="1.1" stroke-dasharray="4 3" stroke-linejoin="round" opacity=".75"/>`;
const CN_STEEL = [[0, "#e4ecf4"], [0.35, "#8a9aab"], [0.7, "#3a4654"], [1, "#151c24"]];
// 部品: [設計図の形, 組み上がった絵]。描く順は CN_ORDER
const CN_PARTS = [
  // 0 台座の梁
  ["M-54 -8L-46 -14H46L54 -8V8L46 14H-46L-54 8Z", () => `<path d="M-54 -8L-46 -14H46L54 -8V8L46 14H-46L-54 8Z" fill="url(#$st)" stroke="#0b1016" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-46 -14H46" stroke="#f2f7fb" stroke-width="1.2" opacity=".6"/>
    <path d="M-50 -6h10v12h-10zM40 -6h10v12h-10z" fill="#ffc83d"/><path d="M-50 0l4-6M-46 6l6-9M-41 6l1-1.5M40 0l4-6M44 6l6-9M49 6l1-1.5" stroke="#2c1d05" stroke-width="1.4"/>
    <path d="M-34 -4H34M-34 4H34" stroke="#0b1016" stroke-width=".8" opacity=".6"/>
    ${[-26, -13, 13, 26].map(x => `<circle cx="${x}" cy="0" r="1.8" fill="#7df9ff"/>`).join("")}`],
  // 1 左の推進器
  ["M-52 -4L-90 -18H-118Q-124 -18 -124 -12V-2Q-124 4 -118 4H-90L-52 6Z", () => cnPod(-1)],
  // 2 右の推進器
  ["M52 -4L90 -18H118Q124 -18 124 -12V-2Q124 4 118 4H90L52 6Z", () => cnPod(1)],
  // 3 金の導管
  ["M-92 -18C-84 -44 -40 -52 -20 -42M92 -18C84 -44 40 -52 20 -42", () => [-1, 1].map(s => `<path d="M${s * 92} -18C${s * 84} -44 ${s * 40} -52 ${s * 20} -42" stroke="#3a2602" stroke-width="5.2" fill="none" stroke-linecap="round"/>
    <path d="M${s * 92} -18C${s * 84} -44 ${s * 40} -52 ${s * 20} -42" stroke="url(#$gd)" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M${s * 92} -18C${s * 84} -44 ${s * 40} -52 ${s * 20} -42" stroke="#fff6c8" stroke-width=".8" fill="none" stroke-dasharray="3 9" opacity=".9"/>
    <circle cx="${s * 62}" cy="-41" r="3.2" fill="url(#$gd)" stroke="#3a2602" stroke-width=".8"/><circle cx="${s * 62}" cy="-41" r="1.3" fill="#fff6c8"/>`).join("")],
  // 4 砲身の根元
  ["M-26 12H26L20 34H-20Z", () => `<path d="M-26 12H26L20 34H-20Z" fill="url(#$st)" stroke="#0b1016" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M-24 14H24" stroke="#f2f7fb" stroke-width="1" opacity=".55"/>${[-15, -5, 5, 15].map(x => `<circle cx="${x}" cy="22" r="1.4" fill="#c9d6e2" stroke="#1c252e" stroke-width=".5"/>`).join("")}`],
  // 5 冷却の輪の砲身
  ["M-15 34H15V56H-15Z", () => `<rect x="-14" y="33" width="28" height="23" fill="url(#$br)" stroke="#0b1016" stroke-width="1"/>
    ${[37, 44, 51].map(y => `<rect x="-17" y="${y}" width="34" height="3.6" rx="1.4" fill="url(#$gd)" stroke="#3a2602" stroke-width=".6"/>`).join("")}
    <path d="M-6 34V56" stroke="#ffffff" stroke-width="1.4" opacity=".35"/>`],
  // 6 砲口の冠
  ["M-16 56L-12 76H12L16 56Z", () => `<path d="M-15 56L-9 74L-4 68H4L9 74L15 56Z" fill="url(#$st)" stroke="#0b1016" stroke-width="1" stroke-linejoin="round"/>
    <path d="M-15 56L-20 66L-13 71ZM15 56L20 66L13 71Z" fill="url(#$gd)" stroke="#3a2602" stroke-width=".7" stroke-linejoin="round"/>
    <ellipse cx="0" cy="${CN_MUZZLE - 3}" rx="6.4" ry="2.6" fill="#1a0f02" stroke="url(#$gd)" stroke-width="1.6"/>
    <ellipse cx="0" cy="${CN_MUZZLE - 3}" rx="3.4" ry="1.3" fill="#ffd36e"/>`],
  // 7 星核の炉
  ["M0 -60A26 26 0 1 1 0 -8A26 26 0 1 1 0 -60Z", () => `<circle cx="0" cy="-34" r="26" fill="url(#$st)" stroke="#0b1016" stroke-width="1.2"/>
    <circle cx="0" cy="-34" r="19" fill="#120a02" stroke="url(#$gd)" stroke-width="2.4"/>
    <circle cx="0" cy="-34" r="16" fill="url(#$co)"/>
    <path d="M0 -48L2.4 -36.4L14 -34L2.4 -31.6L0 -20L-2.4 -31.6L-14 -34L-2.4 -36.4Z" fill="#ffffff" opacity=".85"/>
    ${[0, 90, 180, 270].map(a => `<rect x="-2.4" y="-60" width="4.8" height="6" rx="1" fill="url(#$gd)" stroke="#3a2602" stroke-width=".5" transform="rotate(${a + 45} 0 -34)"/>`).join("")}
    ${SV.shine("M-16 -44Q-12 -54 -2 -56", 1.6, 0.55)}`],
  // 8 放熱板
  ["M-22 -48L-62 -70L-66 -62L-26 -38ZM22 -48L62 -70L66 -62L26 -38ZM-16 -56L-34 -78L-40 -74L-22 -50ZM16 -56L34 -78L40 -74L22 -50Z",
    () => [-1, 1].map(s => `<path d="M${s * 22} -48L${s * 62} -70L${s * 66} -62L${s * 26} -38Z" fill="url(#$fn)" stroke="#0b1016" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M${s * 22} -48L${s * 62} -70" stroke="#7df9ff" stroke-width="1" opacity=".85"/>
    <path d="M${s * 16} -56L${s * 34} -78L${s * 40} -74L${s * 22} -50Z" fill="url(#$fn)" stroke="#0b1016" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M${s * 16} -56L${s * 34} -78" stroke="#7df9ff" stroke-width=".8" opacity=".85"/>
    ${[0.3, 0.5, 0.7].map(q => `<path d="M${nf(s * (22 + 40 * q))} ${nf(-48 - 22 * q)}l${s * 4} 8" stroke="#0b1016" stroke-width=".6" opacity=".7"/>`).join("")}`).join("")],
  // 9 金の環 (完成の印)
  ["M-40 -40A40 9 -8 1 1 40 -28A40 9 -8 1 1 -40 -40Z", () => `<ellipse cx="0" cy="-34" rx="40" ry="9" fill="none" stroke="#3a2602" stroke-width="3.8" transform="rotate(-8 0 -34)"/>
    <ellipse cx="0" cy="-34" rx="40" ry="9" fill="none" stroke="url(#$gd)" stroke-width="2.4" transform="rotate(-8 0 -34)"/>
    ${[[-38, -29], [37, -39], [0, -25.4]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${["#ff4fd8", "#7df9ff", "#ffd36e"][k]}" stroke="#fff" stroke-width=".6"/>`).join("")}`],
];
// 推進器 (s = −1 左 / 1 右)
function cnPod(s){
  return `<path d="M${s * 52} -4L${s * 90} -16L${s * 90} 2L${s * 52} 6Z" fill="url(#$st)" stroke="#0b1016" stroke-width="1" stroke-linejoin="round"/>
  <rect x="${s > 0 ? 88 : -124}" y="-18" width="36" height="22" rx="7" fill="url(#$st)" stroke="#0b1016" stroke-width="1.1"/>
  <path d="M${s > 0 ? 92 : -120} -15H${s > 0 ? 120 : -92}" stroke="#f2f7fb" stroke-width="1" opacity=".55"/>
  <rect x="${s > 0 ? 96 : -116}" y="2" width="20" height="5" rx="1.6" fill="#1c252e"/>
  <rect x="${s > 0 ? 98 : -114}" y="5" width="16" height="3" rx="1.4" fill="#7df9ff" opacity=".9"/>
  <circle cx="${s * 106}" cy="-7" r="3" fill="#ff4fd8" stroke="#fff" stroke-width=".6"/>`;
}
const CN_ORDER = [8, 1, 2, 3, 0, 4, 5, 6, 7, 9];
defSVG("base/cannon", CN_VB, (a) => {
  const k = clamp(Math.floor(a.k) || 0, 0, CN_PARTS.length);
  let s = "";
  for (const i of CN_ORDER) s += i < k ? CN_PARTS[i][1]() : CN_BLUE(CN_PARTS[i][0]);
  return `<defs>${SV.lin("st", 0, -20, 0, 20, CN_STEEL)}${SV.lin("br", -14, 0, 14, 0, [[0, "#2a3440"], [0.3, "#c9d6e2"], [0.6, "#6d7d8c"], [1, "#151c24"]])}
    ${SV.lin("gd", 0, -10, 0, 10, DP_GOLD)}${SV.lin("fn", 0, -78, 0, -38, [[0, "#3a4a5e"], [1, "#0e141c"]])}
    ${SV.rad("co", -4, -38, 18, [[0, "#ffffff"], [0.3, "#fff2b0"], [0.65, "#ffd36e"], [1, "#ff8a1a"]])}</defs>${s}`;
}, { canvas: true });
// 炉と砲口の光 (半径 16)
defSVG("fx/cannon_glow", [-20, -20, 40, 40], `<defs>${SV.rad("g", 0, 0, 20, [[0, "#ffffff", 0.95], [0.25, "#fff2b0", 0.7], [0.55, "#ffd36e", 0.3], [1, "#ff8a1a", 0]])}</defs><circle r="20" fill="url(#$g)"/>`, { canvas: true });

// 右パネルのアイコン: 星核の炉と、下へ向く砲身
defSVG("ui/cannon", [0, 0, 24, 24], `<path d="M4 9.6h16" stroke="#9fb6c8" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M9 11h6l-1 6h-4z" fill="#3e6a90" stroke="#dce7f1" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M9.8 17h4.4l-.6 3.4h-3.2z" fill="#ffd36e" stroke="#7a4a02" stroke-width=".6"/>
    <circle cx="12" cy="6.4" r="4" fill="#ffd36e" stroke="#fff6c8" stroke-width="1"/><path d="M12 3.6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#fff"/>`, { dom: true, canvas: true });

/* ---------- 旅立ちの画面の星 ---------- */
// ネオンの星: 霧に包まれた青緑の星。縁から尖塔と煙突が突き出し、尖塔の先の十字が光る。夜の街の琥珀の灯・緋の樹海・工場の赤い灯と、青白い月
defSVG("star/neon", [-50, -50, 100, 100], () => {
  let limb = "", lights = "", mist = "";
  const R = 30.6;
  // 縁の尖塔 (上の側) と煙突 (右の側)。[角度 (度), 高さ, 十字か]
  for (const [a, h, cross] of [[-150, 4, 0], [-140, 6.5, 0], [-128, 9.5, 1], [-118, 5, 0], [-108, 7, 0], [-96, 12, 1], [-86, 6, 0], [-76, 8.5, 1], [-64, 4.6, 0], [-54, 6.4, 0], [-42, 9, 1], [-32, 4, 0]]){
    limb += `<g transform="rotate(${a + 90}) translate(0 ${-R})"><path d="M-1.7 .6 V${nf(-h * 0.56)} L0 ${nf(-h)} L1.7 ${nf(-h * 0.56)} V.6Z" fill="#08181a" stroke="#3f8a80" stroke-width=".35"/><rect x="-1.1" y="${nf(-h * 0.5)}" width="2.2" height="1" fill="#ffb347" opacity=".85"/>`;
    if (cross) limb += `<circle cy="${nf(-h - 2)}" r="2.2" fill="#8ff0dc" opacity=".3"/><path d="M0 ${nf(-h - 0.4)} V${nf(-h - 3.6)} M-1.1 ${nf(-h - 2.5)} H1.1" stroke="#c8fff4" stroke-width=".6" stroke-linecap="round"/>`;
    limb += `</g>`;
  }
  for (const [a, h] of [[12, 6], [22, 8], [30, 5.4]]){
    limb += `<g transform="rotate(${a + 90}) translate(0 ${-R})"><rect x="-1.1" y="${-h}" width="2.2" height="${h + 0.6}" fill="#1e1414" stroke="#7a3a2a" stroke-width=".3"/><circle cy="${-h + 1}" r=".5" fill="#ff5a3a"/>
      <circle cx="1.6" cy="${nf(-h - 2)}" r="1.7" fill="#6a6280" opacity=".55"/><circle cx="3.6" cy="${nf(-h - 4.4)}" r="2.3" fill="#6a6280" opacity=".4"/><circle cx="6.4" cy="${nf(-h - 6.4)}" r="2.8" fill="#6a6280" opacity=".25"/></g>`;
  }
  // 夜の街の灯 (左上の霧の下町)・工場の赤い灯 (右)
  for (let k = 0; k < 30; k++){
    const a = k * 2.399, r = 9 * Math.sqrt((k + 0.5) / 30);
    lights += `<circle cx="${nf(-11 + Math.cos(a) * r * 1.4)}" cy="${nf(-13 + Math.sin(a) * r * 0.7)}" r="${0.4 + (k % 3) * 0.22}" fill="${k % 5 ? "#ffb347" : "#fff0c8"}" opacity=".9"/>`;
  }
  for (let k = 0; k < 14; k++){
    const a = k * 2.399, r = 6 * Math.sqrt((k + 0.5) / 14);
    lights += `<circle cx="${nf(16 + Math.cos(a) * r)}" cy="${nf(3 + Math.sin(a) * r * 0.8)}" r="${0.45 + (k % 2) * 0.3}" fill="${k % 3 ? "#ff5a3a" : "#ffb347"}" opacity=".85"/>`;
  }
  for (const [y, ry, o] of [[-22, 2.4, 0.22], [-4, 3.2, 0.2], [9, 2.6, 0.24], [21, 3, 0.18]]) mist += `<ellipse cx="${nf(y * 0.3)}" cy="${y}" rx="40" ry="${ry}" fill="#8ff0dc" opacity="${o}"/>`;
  return `<defs>${SV.rad("at", 0, 0, 47, [[0.6, "#5fc9b4", 0], [0.68, "#5fc9b4", 0.42], [0.84, "#2e8a7a", 0.16], [1, "#1e6a60", 0]])}
    ${SV.rad("pl", -11, -13, 42, [[0, "#3e7a72"], [0.45, "#163a3a"], [1, "#040c0e"]])}${SV.lin("rg", -46, 0, 46, 0, [[0, "#8ff0dc", 0.05], [0.5, "#c8fff4", 0.6], [1, "#8ff0dc", 0.08]])}
    ${SV.rad("mo", 32, -36, 7, [[0, "#ffffff"], [0.7, "#e2efe9"], [1, "#9ab8ae"]])}${SV.rad("mh", 34, -34, 14, [[0, "#e6fffa", 0.4], [1, "#e6fffa", 0]])}
    <clipPath id="$c"><circle r="${R}"/></clipPath></defs>
  <circle r="47" fill="url(#$at)"/>
  <circle cx="34" cy="-34" r="14" fill="url(#$mh)"/><circle cx="34" cy="-34" r="6.4" fill="url(#$mo)" stroke="#6e8a82" stroke-width=".4"/>
  <g fill="#b4ccc4" opacity=".7"><circle cx="32" cy="-35.6" r="1.4"/><circle cx="36" cy="-32" r="1"/><circle cx="35.2" cy="-37" r=".6"/></g>
  <path d="M-46 6A46 10 -12 0 1 46 -14" stroke="url(#$rg)" stroke-width="3.4" fill="none" stroke-dasharray="14 5 6 5" transform="rotate(-12)" opacity=".5"/>
  ${limb}
  <circle r="${R}" fill="url(#$pl)"/>
  <g clip-path="url(#$c)">
    <path d="M-30 6 C-24 2 -14 4 -10 10 C-6 16 -12 24 -22 22 C-28 20 -32 12 -30 6Z" fill="#8a2030" opacity=".55"/>
    <g fill="#c23a4c" opacity=".6"><circle cx="-22" cy="10" r="1.4"/><circle cx="-17" cy="14" r="1.1"/><circle cx="-24" cy="16" r="1"/><circle cx="-14" cy="9" r=".9"/></g>
    <path d="M2 14 C10 12 22 14 30 22 L30 32 L-4 32 C-6 24 -4 16 2 14Z" fill="#0e3a36" opacity=".7"/>
    ${mist}${lights}
    <path d="M-30 -2 C-18 -6 -6 0 6 -4 C14 -6.4 22 -4 30 -8" stroke="#c8fff4" stroke-width=".6" fill="none" opacity=".45"/>
  </g>
  <circle r="${R}" fill="none" stroke="#8ff0dc" stroke-width="1" opacity=".75"/>
  <path d="M46 -14A46 10 0 0 1 -46 6" stroke="url(#$rg)" stroke-width="3.4" fill="none" stroke-dasharray="10 6 18 4" transform="rotate(-12)"/>
  ${SV.shine("M-20 -20Q-12 -28 0 -29", 1.4, 0.35)}`;
}, { dom: true });
// まだ見つかっていない星
defSVG("star/none", [-50, -50, 100, 100], `<defs>${SV.rad("pl", -10, -12, 40, [[0, "#2a3440"], [1, "#05070a"]])}</defs>
  <circle r="31" fill="url(#$pl)"/><circle r="31" fill="none" stroke="#5f7383" stroke-width="1" stroke-dasharray="4 3"/>
  <path d="M-6 -6a6 6 0 1 1 8 5.6c-1.6.6-2 1.6-2 3.4" stroke="#5f7383" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="0" cy="10" r="2" fill="#5f7383"/>`, { dom: true });
