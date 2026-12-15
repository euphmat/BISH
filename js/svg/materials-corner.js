"use strict";
/* =========================================================
   svg/materials-corner.js - 四隅の星の素材 8 種のアイコン (48x48)  名前: mat/<素材のキー>

   描き方のきまりは svg/materials.js と同じ: 光は左上から・輪郭は素材色を暗くした線・下に地面の影・光る素材は後光 (MAT_HALO)。
   殻 (砂・蝋・結晶の粉) は小さな山、芯 (固い石) は MAT_ROCK の岩に模様を乗せる
   ========================================================= */

// 砂の小山 (top = 上の明るい色・low = 下の暗い色・line = 輪郭)
const CMAT_PILE = (top, low, line, extra) => `<defs>${SV.lin("p", 0, 14, 0, 38, [[0, top], [1, low]])}</defs>
  ${SV.ground(15)}
  <path d="M7 36 C10 26 16 17 24 15 C32 17 38 26 41 36 Q24 40 7 36Z" fill="url(#$p)" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>
  ${extra || ""}
  ${SV.shine("M14 25 C17 20 20 17.6 24 16.6", 1.3, 0.55)}`;

const CORNER_ICONS = {
  // 星屑: 青白い砂の小山に、光る星の粒
  stardust: `${MAT_HALO("190,205,255", 22)}${CMAT_PILE("#dfe6ff", "#8e9ac8", "#4b5478",
    `<g fill="#ffffff"><path d="M18 27 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1Z"/><path d="M29 22 l.8 1.8 1.8.8 -1.8.8 -.8 1.8 -.8 -1.8 -1.8 -.8 1.8 -.8Z"/>
      <circle cx="25" cy="31" r="1"/><circle cx="33" cy="30" r=".9"/><circle cx="22" cy="21" r=".8"/></g>`)}`,
  // 隕鉄: 黒い鉄の岩に、交差する縞と、焼けた縁
  meteor: MAT_ROCK({ top: ["#9aa0b4", "#5f6476"], left: ["#5d6274", "#3a3e4c"], right: ["#474b5a", "#2a2d38"], line: "#16181f" },
    `<g stroke="#b9c0d6" stroke-width=".8" opacity=".75" fill="none"><path d="M13 30 L22 25 M17 34 L24 29.6 M29 26 L35 29 M30 31 L36 27"/><path d="M15 26.6 L21 33 M28.6 25.6 L33 32"/></g>
     <path d="M20 13.2 L31 13.8" stroke="#ff9a50" stroke-width="1.2" opacity=".7"/>`),
  // 月砂: 灰色の砂の小山に、小さなくぼみ
  moonsand: CMAT_PILE("#f2efe2", "#aaa594", "#5e5a4c",
    `<g fill="#9e9988" stroke="#fbf8ec" stroke-width=".7"><ellipse cx="19" cy="29" rx="3" ry="1.6"/><ellipse cx="29.6" cy="25" rx="2.2" ry="1.2"/><ellipse cx="30" cy="33" rx="2.6" ry="1.3"/></g>`),
  // 月長石: 乳白色の岩に、青い光の帯
  moonstone: `${MAT_HALO("200,225,255", 22)}${MAT_ROCK({ top: ["#ffffff", "#d4e2f4"], left: ["#d6e4f6", "#9fb4d4"], right: ["#b4c8e4", "#7c94ba"], line: "#4c5e82" },
    `<path d="M12 22 C18 18 26 22 34 17" stroke="#8fd0ff" stroke-width="2.2" fill="none" opacity=".8" stroke-linecap="round"/>
     <path d="M11 31 C17 27 22 31 26 28" stroke="#b8a4ff" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>`)}`,
  // 蜜蝋: 六角の巣のかたまり
  wax: `<defs>${SV.lin("w", 0, 10, 0, 40, [[0, "#ffe08a"], [1, "#d8962a"]])}</defs>
    ${SV.ground(15)}
    <path d="M24 9 L37 16.5 V31.5 L24 39 L11 31.5 V16.5 Z" fill="url(#$w)" stroke="#7a4c10" stroke-width="2" stroke-linejoin="round"/>
    <g fill="none" stroke="#a86a16" stroke-width="1.1"><path d="M24 17 L28.3 19.5 V24.5 L24 27 L19.7 24.5 V19.5 Z"/><path d="M28.3 24.5 L32.6 27 V31.6 M19.7 24.5 L15.4 27 V31.6 M24 27 V32 M28.3 19.5 L32.6 17 M19.7 19.5 L15.4 17 M24 17 V12"/></g>
    <path d="M22 21 L24 19.6 L26 21" stroke="#fff6cc" stroke-width="1" fill="none"/>
    ${SV.shine("M12.4 17 L24 10.4 L35.4 17", 1.2, 0.6)}`,
  // 琥珀: 透きとおる飴色の石と、中の泡
  amber: `${MAT_HALO("255,170,60", 22)}<defs>${SV.lin("a", 0, 10, 0, 40, [[0, "#ffd27a"], [0.5, "#f08a22"], [1, "#a8460c"]])}</defs>
    ${SV.ground(15)}
    <path d="M14 18 C18 11 30 10 35 16 C40 22 38 33 31 37 C24 40 13 37 11 30 C10 25 11 21 14 18Z" fill="url(#$a)" stroke="#6a2a06" stroke-width="2"/>
    <g fill="#ffe8b0" opacity=".85"><circle cx="21" cy="26" r="1.8"/><circle cx="27" cy="31" r="1.2"/><circle cx="30" cy="22" r=".9"/></g>
    ${SV.shine("M15.6 18.6 C19 13.6 27 12.6 31.6 15.4", 1.6, 0.65)}`,
  // 硫黄: 黄色い結晶の群れ
  sulfur: `<defs>${SV.lin("s", 0, 8, 0, 40, [[0, "#fbf6a0"], [1, "#c8b81c"]])}</defs>
    ${SV.ground(15)}
    <g stroke="#6e6408" stroke-width="1.6" stroke-linejoin="round" fill="url(#$s)">
      <path d="M10 36 L14 22 L20 20 L22 36Z"/><path d="M19 37 L21 14 L27 10 L31 15 L30 37Z"/><path d="M28 37 L32 24 L38 25 L39 36Z"/></g>
    <g stroke="#fffbe0" stroke-width=".9" fill="none" opacity=".8"><path d="M22.6 15.4 L26.4 12.4 M15 23 L19 21.6 M33 25.4 L37 26"/></g>`,
  // 硝石: 白くとがった結晶の岩
  niter: MAT_ROCK({ top: ["#ffffff", "#dfe2da"], left: ["#e4e6de", "#b4b8ae"], right: ["#c8ccc2", "#94988e"], line: "#5a5e56" },
    `<g fill="#ffffff" stroke="#8a8e84" stroke-width=".9" stroke-linejoin="round"><path d="M17 22 L19 8 L22.6 21Z"/><path d="M24 21 L28 6 L30.6 21.4Z"/><path d="M30 22 L35 12 L35.6 22.6Z"/></g>`),
};
for (const key in CORNER_ICONS) defSVG("mat/" + key, MAT_VB, CORNER_ICONS[key], { dom: true });
