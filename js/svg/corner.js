"use strict";
/* =========================================================
   svg/corner.js - 四隅の星のショップと、専用強化 30 個の絵

   cx/<装備のキー>  専用強化の絵 (32x32・中心が原点・右向き)。ショップの画面のアイコンと、遊んでいる間に飛ぶもの・残るものの絵を兼ねる
                    (起動のときに 1 回だけ焼いて、毎フレームは焼いた絵を描くだけ: render/corner.js)
   cx/shop_<枠>     四隅の星を壊しつくすと建つショップ (120x110・中心が原点)。枠ごとに屋根の色と看板の紋が違う
   光は左上から・輪郭は暗い線 (素材のアイコンと同じ)
   ========================================================= */

const CX_VB = [-16, -16, 32, 32];
// 放射グラデーションの玉 (id・明るい色・暗い色・半径)
const cxBall = (id, hi, lo, r, line) => `<defs>${SV.rad(id, -r * 0.35, -r * 0.35, r * 1.4, [[0, hi], [1, lo]])}</defs><circle r="${r}" fill="url(#$${id})" stroke="${line}" stroke-width="1.2"/>`;
// 光の輪 (後光)
const cxGlow = (rgb, r) => `<defs>${SV.rad("gl", 0, 0, r, [[0, `rgb(${rgb})`, 0.6], [1, `rgb(${rgb})`, 0]])}</defs><circle r="${r}" fill="url(#$gl)"/>`;

const CX_ART = {
  /* ----- メインウェポン ----- */
  drill_starter: `<defs>${SV.lin("b", 0, -6, 0, 6, [[0, "#ffe6a8"], [1, "#d07a1c"]])}</defs>
    <path d="M-14 -4 L-20 -8 L-17 0 L-20 8 L-14 4Z" fill="#ff7a2a" opacity=".9"/><path d="M-12 -2 L-16 0 L-12 2Z" fill="#ffe080"/>
    <path d="M-12 -6 H2 L14 0 L2 6 H-12Z" fill="url(#$b)" stroke="#5a3006" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M-2 -5.6 L4 5 M3 -4 L8 3 M-7 -6 L-1 6" stroke="#8a4e10" stroke-width="1.1"/>`,
  gun_water: `${cxGlow("110,200,255", 11)}<defs>${SV.lin("w", -8, -5, 8, 5, [[0, "#e8f8ff"], [1, "#2f8fe0"]])}</defs>
    <path d="M10 0 C6 -5 -4 -6 -10 0 C-4 6 6 5 10 0Z" fill="url(#$w)" stroke="#0e4a8a" stroke-width="1.2"/><ellipse cx="2" cy="-2" rx="3" ry="1.2" fill="#ffffff" opacity=".8"/>`,
  ray_ice: `<defs>${SV.lin("i", 0, -14, 0, 12, [[0, "#ffffff"], [1, "#7fc8f0"]])}</defs>
    <path d="M-13 12 L-8 -4 L-2 -13 L5 -6 L12 -10 L13 12Z" fill="url(#$i)" stroke="#2d6c9a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M-8 -4 L-2 4 L5 -6 M-2 4 L0 12" stroke="#9fd8f6" stroke-width="1" fill="none"/>`,
  drill_copper: `${cxGlow("255,200,110", 14)}
    <path d="M-1.5 -13 H1.5 V12 H-1.5Z" fill="#d88a46" stroke="#5c2c0a" stroke-width="1"/><path d="M-5 12 H5 V14 H-5Z" fill="#7a4a24"/>
    <path d="M0 -15 L-3 -11 H3Z" fill="#ffe2a0" stroke="#5c2c0a" stroke-width=".8"/>
    <path d="M-10 -12 L-5 -5 L-8 -4 L-3 3" stroke="#fff6c8" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`,
  ray_prism: `${cxGlow("246,168,255", 12)}<defs>${SV.lin("p", -8, -8, 8, 8, [[0, "#ffffff"], [0.5, "#ffc8ff"], [1, "#8ad8ff"]])}</defs>
    <path d="M0 -10 L9 6 H-9Z" fill="url(#$p)" stroke="#6a3a8a" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-15 -2 L-4 0 M4 1 L15 -3 M4 2 L15 2 M4 3 L14 7" stroke="#ff8aa8" stroke-width="1"/><path d="M4 2 L15 2" stroke="#8adfff" stroke-width="1"/>`,
  drill_steam: `<g fill="#f4f8fa" stroke="#9aa6ae" stroke-width="1"><circle cx="0" cy="-8" r="6"/><circle cx="-6" cy="-3" r="5"/><circle cx="6" cy="-2" r="5"/><circle cx="0" cy="3" r="5"/></g>
    <path d="M-3 8 C-2 4 2 4 3 8 L4 14 H-4Z" fill="#7d8790" stroke="#3a4248" stroke-width="1"/>`,
  pile_iron: `<g fill="none" stroke="#dbe4f0" stroke-width="2" stroke-linecap="round"><path d="M-4 -11 C2 -6 2 6 -4 11"/><path d="M3 -13 C10 -7 10 7 3 13" opacity=".7"/><path d="M10 -14 C17 -7 17 7 10 14" opacity=".4"/></g>
    <path d="M-15 -3 H-6 V3 H-15Z" fill="#8a94a4" stroke="#3a4250" stroke-width="1"/>`,
  gun_magma: `${cxGlow("255,120,40", 13)}${cxBall("m", "#ffe08a", "#c8320a", 8, "#4a1204")}
    <path d="M-4 -3 L0 -1 L-2 3 M3 -4 L5 1" stroke="#5a1404" stroke-width="1.1" fill="none"/>`,

  /* ----- サブウェポン ----- */
  blade_leaf: `<defs>${SV.lin("l", -10, -4, 10, 4, [[0, "#c8f59a"], [1, "#3d9a3a"]])}</defs>
    <path d="M-12 0 C-6 -8 6 -8 12 0 C6 8 -6 8 -12 0Z" fill="url(#$l)" stroke="#1c4e16" stroke-width="1.2"/><path d="M-10 0 H10 M-4 0 L0 -4 M2 0 L5 -3.6 M-4 0 L0 4" stroke="#2a6a22" stroke-width=".9" fill="none"/>`,
  gun_sand: `<g fill="none" stroke-linecap="round"><path d="M-12 0 C-12 -9 4 -12 9 -4 C12 2 4 8 -2 4 C-6 1 -2 -4 2 -2" stroke="#c89a50" stroke-width="3"/>
    <path d="M-12 0 C-12 -9 4 -12 9 -4 C12 2 4 8 -2 4" stroke="#f4dca0" stroke-width="1.2"/></g><g fill="#e8c178"><circle cx="12" cy="6" r="1.2"/><circle cx="-11" cy="8" r="1"/><circle cx="8" cy="11" r=".9"/></g>`,
  boom_coral: `<defs>${SV.lin("c", 0, -10, 0, 10, [[0, "#ffd0c8"], [1, "#e0505a"]])}</defs>
    <path d="M-11 -4 C-6 -13 6 -13 11 -4 L6 -2 C3 -7 -3 -7 -6 -2Z M-11 -4 L-6 -2 L-9 6 L-13 3Z M11 -4 L6 -2 L9 6 L13 3Z" fill="url(#$c)" stroke="#7a1420" stroke-width="1.1" stroke-linejoin="round"/>`,
  gun_snow: `<defs>${SV.rad("s", -2, -6, 14, [[0, "#ffffff"], [1, "#b8d4ea"]])}</defs>
    <circle cx="0" cy="5" r="8" fill="url(#$s)" stroke="#5a7a96" stroke-width="1.1"/><circle cx="0" cy="-7" r="5.6" fill="url(#$s)" stroke="#5a7a96" stroke-width="1.1"/>
    <circle cx="-2" cy="-8" r=".9" fill="#203040"/><circle cx="2" cy="-8" r=".9" fill="#203040"/><path d="M0 -6 L4 -5 L0 -4.6Z" fill="#ff8a2a"/>
    <path d="M-6 -2 H6 L5 0 H-5Z" fill="#e04848"/><path d="M-7 3 L-13 -2 M7 3 L13 -2" stroke="#7a4a24" stroke-width="1.2"/>`,
  hammer_bedrock: `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-14 4 L-8 -2 L-4 4 L1 -4 L5 3 L9 -3 L14 4" stroke="#b7a6dc" stroke-width="2.4"/>
    <path d="M-14 9 L-6 6 L0 10 L6 6 L14 9" stroke="#7d6aa8" stroke-width="1.6"/></g><g fill="#d8ccf2"><circle cx="-10" cy="-8" r="1.6"/><circle cx="2" cy="-11" r="1.2"/><circle cx="10" cy="-8" r="1.4"/></g>`,
  flame_coal: `${cxGlow("255,150,60", 14)}<defs>${SV.lin("f", -10, 0, 12, 0, [[0, "#ffe0a0"], [1, "#ff5a1a"]])}</defs>
    <path d="M12 0 L4 -3 L-2 -12 L-4 -3 L-14 -6 L-8 0 L-14 6 L-4 3 L-2 12 L4 3Z" fill="url(#$f)" stroke="#7a1a04" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="7" cy="-1" r="1" fill="#3a0a02"/>`,
  saw_iron: `<defs>${SV.rad("w", -3, -3, 14, [[0, "#ffffff"], [1, "#8a929e"]])}</defs>
    <path d="${(() => { let d = ""; for (let k = 0; k < 12; k++){ const a = k / 12 * 6.283, b = a + 0.26; d += `${k ? "L" : "M"}${(Math.cos(a) * 9).toFixed(1)} ${(Math.sin(a) * 9).toFixed(1)} L${(Math.cos(b) * 13).toFixed(1)} ${(Math.sin(b) * 13).toFixed(1)} `; } return d + "Z"; })()}" fill="url(#$w)" stroke="#3a4048" stroke-width="1"/>
    <circle r="3" fill="#4a525c"/>`,

  /* ----- ボット ----- */
  bot_cloud: `<g fill="#eaf4ff" stroke="#6c8cb0" stroke-width="1"><circle cx="-5" cy="-4" r="5"/><circle cx="2" cy="-7" r="6"/><circle cx="8" cy="-3" r="4.6"/><rect x="-9" y="-4" width="20" height="5" rx="2.5"/></g>
    <g stroke="#6cb8ff" stroke-width="1.4" stroke-linecap="round"><path d="M-6 5 L-7 10 M0 5 L-1 11 M6 5 L5 10"/></g>`,
  bot_flower: `<g fill="#ffffff" opacity=".85" stroke="#9ab" stroke-width=".6"><ellipse cx="-2" cy="-8" rx="5" ry="3.4"/><ellipse cx="4" cy="-8" rx="4" ry="3"/></g>
    <defs>${SV.lin("b", -10, 0, 10, 0, [[0, "#ffe060"], [1, "#e8a010"]])}</defs>
    <ellipse cx="0" cy="1" rx="10" ry="6" fill="url(#$b)" stroke="#4a3006" stroke-width="1.1"/>
    <path d="M-3 -4.6 V6.6 M2 -5 V6.8 M6.6 -3.6 V5.4" stroke="#2a1a04" stroke-width="2"/><circle cx="9" cy="-1" r="1" fill="#1a1004"/><path d="M-10 1 L-14 1" stroke="#2a1a04" stroke-width="1.2"/>`,
  bot_worm: `<g stroke="#7a3e1a" stroke-width="1"><circle cx="-8" cy="2" r="3.6" fill="#e8a07a"/><circle cx="-3" cy="-1" r="4" fill="#f0ae86"/><circle cx="3" cy="1" r="4.4" fill="#f4b892"/></g>
    <circle cx="8" cy="-1" r="5" fill="#ffc6a0" stroke="#7a3e1a" stroke-width="1"/><circle cx="9.6" cy="-2.6" r="1" fill="#2a1004"/>`,
  bot_trilo: `<defs>${SV.lin("t", 0, -10, 0, 10, [[0, "#ecd2a0"], [1, "#9a7640"]])}</defs>
    <ellipse rx="12" ry="9" fill="url(#$t)" stroke="#4a3412" stroke-width="1.2"/>
    <path d="M-12 0 H12 M-8 -7 C-6 0 -6 0 -8 7 M-3 -8.6 V8.6 M3 -8.6 V8.6 M8 -7 C6 0 6 0 8 7" stroke="#6a4c1c" stroke-width=".9" fill="none"/>`,
  bot_ammo: `<g fill="none" stroke-linecap="round"><path d="M0 0 C2 -2 4 0 3 3 C1 7 -5 6 -6 1 C-7 -5 0 -9 6 -7 C12 -4 12 5 7 9 C1 13 -9 11 -12 4" stroke="#2c9aa8" stroke-width="3"/>
    <path d="M0 0 C2 -2 4 0 3 3 C1 7 -5 6 -6 1 C-7 -5 0 -9 6 -7 C12 -4 12 5 7 9" stroke="#b8f4f8" stroke-width="1.1"/></g>`,
  bot_ptera: `<defs>${SV.lin("p", 0, -8, 0, 8, [[0, "#f0d8b4"], [1, "#a87e50"]])}</defs>
    <path d="M13 0 L4 -2 L-2 -12 L-6 -2 L-14 -4 L-10 0 L-14 4 L-6 2 L-2 12 L4 2Z" fill="url(#$p)" stroke="#4a3010" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M13 0 L17 -1 L13 1Z" fill="#e0b070"/><circle cx="8" cy="-0.6" r=".9" fill="#2a1a04"/>`,
  bot_rex: `<g fill="none" stroke-linecap="round"><path d="M-6 -10 C2 -6 2 6 -6 10" stroke="#ff7a5a" stroke-width="2.4"/><path d="M0 -13 C10 -7 10 7 0 13" stroke="#ffa080" stroke-width="2" opacity=".75"/>
    <path d="M6 -15 C17 -8 17 8 6 15" stroke="#ffc0a8" stroke-width="1.6" opacity=".5"/></g><path d="M-15 -4 L-9 -2 L-15 0 L-9 2 L-15 4" stroke="#fff0e8" stroke-width="1.2" fill="none"/>`,
  bot_turret: `${cxBall("t", "#fff4c0", "#8a7420", 7, "#3a3004")}<path d="M-7 0 H7" stroke="#3a3004" stroke-width=".8" opacity=".6"/>
    <path d="M-9 -4 L-15 -7 M-9 4 L-15 7 M-10 0 H-16" stroke="#e8d27a" stroke-width="1.2" opacity=".7"/>`,
  bot_bell: `<g fill="none" stroke="#f1c27a" stroke-linecap="round"><circle r="11" stroke-width="1.4" opacity=".55"/><circle r="14.6" stroke-width="1" opacity=".3"/></g>
    <defs>${SV.lin("b", 0, -7, 0, 7, [[0, "#ffe2a8"], [1, "#b8781c"]])}</defs>
    <path d="M-6 4 C-6 -3 -4 -7 0 -7 C4 -7 6 -3 6 4 L8 6 H-8Z" fill="url(#$b)" stroke="#5a3a08" stroke-width="1.1"/><circle cy="7" r="1.6" fill="#5a3a08"/>`,

  /* ----- ボム ----- */
  bomb_soil: `<g transform="translate(-4 2)">${cxBall("a", "#e8c8a0", "#6a4420", 6, "#2a1804")}</g>
    <g transform="translate(7 -5)"><circle r="3.6" fill="#a8784a" stroke="#2a1804" stroke-width="1"/></g><g transform="translate(9 6)"><circle r="2.6" fill="#a8784a" stroke="#2a1804" stroke-width="1"/></g>
    <path d="M-4 -4 C-3 -9 1 -11 4 -12" stroke="#5a3a1a" stroke-width="1.2" fill="none"/><circle cx="4.4" cy="-12.4" r="1.4" fill="#ffd040"/>`,
  bomb_mushroom: `${cxGlow("216,240,112", 12)}<g fill="#e4f890" stroke="#5a6a10" stroke-width="1"><circle cx="0" cy="0" r="4"/><circle cx="8" cy="-5" r="2.4"/><circle cx="-8" cy="-5" r="2.2"/><circle cx="7" cy="7" r="2"/><circle cx="-7" cy="7" r="2.4"/><circle cx="0" cy="-10" r="1.8"/></g>`,
  bomb_fruit: `<defs>${SV.rad("f", -3, -3, 12, [[0, "#ffd0d0"], [1, "#d02030"]])}</defs>
    <circle cy="2" r="9" fill="url(#$f)" stroke="#5a0610" stroke-width="1.2"/><path d="M0 -7 C0 -10 1 -12 3 -13" stroke="#5a3a10" stroke-width="1.4" fill="none"/>
    <path d="M1 -9 C5 -13 10 -11 11 -8 C7 -6 3 -7 1 -9Z" fill="#5ac850" stroke="#1c4a16" stroke-width=".9"/><ellipse cx="-3" cy="-1" rx="2.4" ry="1.4" fill="#ffffff" opacity=".6"/>`,
  bomb_moss: `${cxGlow("140,240,160", 14)}<g fill="#8cf0a0" stroke="#1c6a30" stroke-width="1"><ellipse cx="-4" cy="4" rx="7" ry="4"/><ellipse cx="5" cy="5" rx="6" ry="3.4"/><ellipse cx="0" cy="-1" rx="6" ry="3.6"/></g>
    <g fill="#eaffd8"><circle cx="-3" cy="-2" r="1"/><circle cx="4" cy="3" r=".9"/><circle cx="-6" cy="5" r=".8"/></g>`,
  bomb_blast: `${cxGlow("255,180,70", 14)}<path d="M0 -13 L3 -5 L11 -8 L6 -1 L13 4 L4 4 L3 12 L-2 5 L-10 10 L-6 2 L-13 -2 L-5 -4 L-7 -11 L-1 -6Z" fill="#ffd070" stroke="#a8400a" stroke-width="1.2" stroke-linejoin="round"/>
    <circle r="3.4" fill="#fff6d0"/>`,
  bomb_auger: `<defs>${SV.lin("a", 0, -6, 0, 6, [[0, "#f0f4f8"], [1, "#7a8494"]])}</defs>
    <path d="M-12 -5 H0 L13 0 L0 5 H-12Z" fill="url(#$a)" stroke="#2a3038" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-2 -4.8 L3 4 M3 -3 L7 2.4 M-7 -5 L-2 5" stroke="#4a5462" stroke-width="1"/><circle cx="-9" cy="0" r="2" fill="#ff7a2a"/>`,
};
for (const k in CX_ART) defSVG("cx/" + k, CX_VB, CX_ART[k], { dom: true });

/* ショップ (cx/shop_<枠>): 浮かぶ台の上の工房。屋根の色 (roof) と看板の紋 (mark) が枠ごとに違う */
const CX_SHOP_VB = [-60, -70, 120, 110];
const CX_SHOP = {
  nose: { roof: ["#c8d4ff", "#5a6aa8"], mark: `<path d="M-8 -38 H4 L12 -34 L4 -30 H-8Z" fill="#ffd08a" stroke="#5a3006" stroke-width="1"/>` },
  wing: { roof: ["#f4f8ff", "#8aa0c4"], mark: `<path d="M-6 -42 C-12 -38 -12 -30 -6 -26 C-14 -26 -16 -38 -6 -42Z" fill="#fff6c8" stroke="#8a7a3a" stroke-width="1"/><path d="M2 -40 C8 -34 6 -28 0 -28 C6 -30 6 -36 2 -40Z" fill="#cfe6ff"/>` },
  bot: { roof: ["#ffe08a", "#c07a14"], mark: `<ellipse cx="0" cy="-34" rx="8" ry="5" fill="#ffd23f" stroke="#4a3006" stroke-width="1"/><path d="M-3 -38.6 V-29.4 M2 -39 V-29" stroke="#2a1a04" stroke-width="1.6"/>` },
  bomb: { roof: ["#fff6a0", "#b8a018"], mark: `<circle cx="-1" cy="-32" r="6" fill="#4a4a52" stroke="#1a1a20" stroke-width="1"/><path d="M2 -37 C4 -40 7 -41 9 -41" stroke="#8a6a3a" stroke-width="1.2" fill="none"/><circle cx="9.4" cy="-41.4" r="1.6" fill="#ff8a2a"/>` },
};
for (const s in CX_SHOP){
  const S = CX_SHOP[s];
  defSVG("cx/shop_" + s, CX_SHOP_VB, `<defs>${SV.lin("r", 0, -62, 0, -22, [[0, S.roof[0]], [1, S.roof[1]]])}${SV.lin("w", 0, -24, 0, 14, [[0, "#f6eedc"], [1, "#b8a88a"]])}
      ${SV.lin("p", 0, 14, 0, 30, [[0, "#9aa4b8"], [1, "#4a5266"]])}${SV.rad("j", 0, 34, 16, [[0, "#bfe8ff", 0.9], [1, "#6ac0ff", 0]])}</defs>
    <ellipse cx="0" cy="36" rx="18" ry="6" fill="url(#$j)"/>
    <path d="M-46 14 H46 L38 28 H-38Z" fill="url(#$p)" stroke="#262a36" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-34 -22 H34 V14 H-34Z" fill="url(#$w)" stroke="#4a3e2a" stroke-width="2"/>
    <path d="M-42 -20 L0 -60 L42 -20Z" fill="url(#$r)" stroke="#2a2a3a" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="0" cy="-34" r="11" fill="#2a2e3e" stroke="#ffffff" stroke-width="1.4"/>${S.mark}
    <path d="M-10 14 V-4 C-10 -10 10 -10 10 -4 V14" fill="#3a3040" stroke="#2a2030" stroke-width="1.6"/><path d="M-6 13 V-3 C-6 -6 6 -6 6 -3 V13" fill="#ffd88a" opacity=".55"/>
    <path d="M-28 -12 H-16 V0 H-28Z M16 -12 H28 V0 H16Z" fill="#a8e0ff" stroke="#4a3e2a" stroke-width="1.4"/>
    <path d="M-38 -21 L0 -57 L38 -21" stroke="#ffffff" stroke-width="1.4" fill="none" opacity=".5"/>`, { dom: true });
}
// 札と画面の見出しのアイコン (ui/cx_shop。小さな工房)
defSVG("ui/cx_shop", [0, 0, 24, 24], `<path d="M3 11 L12 3 L21 11Z" fill="#ffd27a" stroke="#4a3006" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M5.5 11 H18.5 V20 H5.5Z" fill="#f6eedc" stroke="#4a3e2a" stroke-width="1.4"/><path d="M10 20 V15 C10 13 14 13 14 15 V20" fill="#3a3040"/>
  <circle cx="12" cy="8.4" r="2" fill="#2a2e3e"/>`);
