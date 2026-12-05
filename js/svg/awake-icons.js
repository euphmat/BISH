"use strict";
/* =========================================================
   svg/awake-icons.js - 覚醒の段の追加効果のアイコン (24x24) と、そのバッジの枠 (32x32)
   ユーザーの指示: 覚醒のスキルもリッチに表現する (バッジと SVG アイコン)

   名前: awk/<装備のキー>_<段 1〜3> (data/equipment.js の AWK と同じ順: 覚醒 3・6・最大 / 化石ボットは進化 1・2・3)
         awk/frame_<段>  バッジの枠 (六角形。段 1 = 鋼とシアン・段 2 = 紫・段 3 = 金)
   使う所: 強化の詳細の覚醒メーター (ui/panel.js の awakeMeter)。枠の上にアイコンを重ねる (どちらも svgUse = 共有のシンボル。軽い)
   まだ届いていない段は CSS で色を抜いて暗くし、鍵の印を付ける (style.css の .ua-b)
   描き方: 光は左上から・形は単純に・色はその武器の色 (覚醒の追加効果の絵 svg/awake-fx.js とそろえる)
   新しい装備を足すときは、ここにも 3 つ描く (tools/check.js の「5. 抜け」が見る)
   ========================================================= */

const AWI_VB = [0, 0, 24, 24];
const awi = (key, t, body) => defSVG(`awk/${key}_${t}`, AWI_VB, body, { dom: true });
// 部品: 上から下へのグラデーション・点の放射グラデーション・4 つの角の光
const awiLin = (id, a, b, c) => SV.lin(id, 0, 2, 0, 22, c ? [[0, a], [0.5, b], [1, c]] : [[0, a], [1, b]]);
const awiN = v => Math.round(v * 100) / 100;
const awiStar = (x, y, r, c) => { const q = r * 0.28, P = [[0, -r], [q, -q], [r, 0], [q, q], [0, r], [-q, q], [-r, 0], [-q, -q]]; return `<path d="M${P.map(([a, b]) => awiN(x + a) + " " + awiN(y + b)).join("L")}z" fill="${c || "#ffffff"}"/>`; };
// ドリルの円すい (先が右)。x, y = 根もとの中心 / L = 長さ / h = 根もとの太さ
const awiCone = (x, y, L, h, f) => `<path d="M${x} ${y - h / 2}L${x + L} ${y}L${x} ${y + h / 2}z" fill="${f}" stroke="#20262d" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M${x + L * 0.25} ${y - h * 0.38}l${L * 0.12} ${h * 0.76}M${x + L * 0.52} ${y - h * 0.24}l${L * 0.1} ${h * 0.48}" stroke="#20262d" stroke-width=".7" opacity=".7"/>`;
// 葉 (先が上)。回して使う
const awiLeaf = (x, y, s, rot, f) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 0C-2.4-2.4-2.2-6.6 0-9.4 2.2-6.6 2.4-2.4 0 0z" fill="${f}" stroke="#164d22" stroke-width=".7"/>`;
// 三葉虫 (頭が右)
const awiTrilo = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="4.6" ry="3.2" fill="${f}" stroke="#5a3a10" stroke-width=".6"/>
  <path d="M-2.6-2.8v5.6M-.6-3.1v6.2M1.4-3v6" stroke="#5a3a10" stroke-width=".6" opacity=".7"/><path d="M2.6-2.4c1.6.6 2 1.6 2 2.4s-.4 1.8-2 2.4" fill="none" stroke="#fff3d0" stroke-width=".6"/></g>`;
// 雪の結晶の線 (中心 x, y・半径 r)
const awiFlake = (x, y, r, c, w) => `<path d="M${x} ${y - r}V${y + r}M${x - r * 0.87} ${y - r / 2}L${x + r * 0.87} ${y + r / 2}M${x - r * 0.87} ${y + r / 2}L${x + r * 0.87} ${y - r / 2}" stroke="${c}" stroke-width="${w || 1.4}" stroke-linecap="round"/>`;

/* ---------- バッジの枠 (六角形) ---------- */
const AWI_FRAME = [null,
  { rim: ["#e9fbff", "#62b8d6", "#123c52"], core: ["#1c5670", "#050f16"], gem: "#7df9ff" },
  { rim: ["#f5eaff", "#a87ce8", "#34175f"], core: ["#462680", "#0b0517"], gem: "#e0c2ff" },
  { rim: ["#fffbe0", "#ffcc33", "#6e4404"], core: ["#7a5410", "#120a01"], gem: "#fff3b0" }];
for (let t = 1; t <= 3; t++){
  const F = AWI_FRAME[t];
  defSVG(`awk/frame_${t}`, [0, 0, 32, 32], `<defs>${SV.lin("r", 0, 1, 0, 31, [[0, F.rim[0]], [0.45, F.rim[1]], [1, F.rim[2]]])}${SV.rad("c", 16, 12, 15, [[0, F.core[0]], [1, F.core[1]]])}</defs>
    <path d="M16 1 28.9 8.5v15L16 31 3.1 23.5v-15z" fill="url(#$r)"/>
    <path d="M16 3.9 26.4 9.9v12.2L16 28.1 5.6 22.1V9.9z" fill="url(#$c)" stroke="#000" stroke-opacity=".4" stroke-width=".7"/>
    <path d="M4.8 9.2 16 2.7l11.2 6.5" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round" opacity=".75"/>
    ${t >= 2 ? `<path d="M3.1 16l1.6-1.4v2.8zM28.9 16l-1.6-1.4v2.8z" fill="${F.gem}"/>` : ""}
    ${t === 3 ? `<path d="M16 .2l1.3 2.2L16 4.6l-1.3-2.2z" fill="#ffffff"/><path d="M16 27.4l1.3 2.2L16 31.8l-1.3-2.2z" fill="${F.gem}"/>` : ""}`, { dom: true });
}
// まだ届いていない段の鍵 (バッジの右下に小さく重ねる)
defSVG("awk/lock", [0, 0, 12, 12], `<defs>${SV.lin("l", 0, 5, 0, 11.5, [[0, "#e6ebf0"], [1, "#7c8794"]])}</defs>
  <path d="M3.6 5.6V4a2.4 2.4 0 0 1 4.8 0v1.6" fill="none" stroke="#c9d1d9" stroke-width="1.4"/>
  <rect x="2" y="5.2" width="8" height="6.2" rx="1.2" fill="url(#$l)" stroke="#1a2028" stroke-width=".7"/>
  <path d="M6 7.4v1.8" stroke="#2a323c" stroke-width="1.1" stroke-linecap="round"/>`, { dom: true });

/* ---------- スターター・ドリル: 衝撃波 / ツインドリル / トライドリル ---------- */
const AWI_STEEL = SV.lin("s", 0, 6, 0, 18, [[0, "#f4f8fb"], [0.5, "#9aa7b4"], [1, "#3d4752"]]);
const AWI_GOLD = SV.lin("g", 0, 2, 0, 22, [[0, "#fff6c8"], [0.5, "#ffc21a"], [1, "#7a4e06"]]);
awi("drill_starter", 1, `<defs>${AWI_STEEL}</defs>${awiCone(2, 12, 9.4, 7.2, "url(#$s)")}
  <path d="M14 6.4a6.6 6.6 0 0 1 0 11.2" fill="none" stroke="#ffb347" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M17.6 3.6a10.2 10.2 0 0 1 0 16.8" fill="none" stroke="#ffe08a" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>
  <circle cx="11.6" cy="12" r="1.9" fill="#fff6d0"/>`);
awi("drill_starter", 2, `<defs>${AWI_STEEL}</defs><rect x="1.4" y="3.4" width="2.8" height="17.2" rx="1" fill="#e07a1f" stroke="#5a2a08" stroke-width=".6"/>
  ${awiCone(4, 7.6, 14, 6.4, "url(#$s)")}${awiCone(4, 16.4, 14, 6.4, "url(#$s)")}
  <circle cx="18.6" cy="7.6" r="1.5" fill="#ffb347"/><circle cx="18.6" cy="16.4" r="1.5" fill="#ffb347"/>`);
awi("drill_starter", 3, `<defs>${AWI_GOLD}</defs><path d="M1.4 4.6h3v14.8h-3z" fill="#7a4e06"/>
  ${awiCone(3.4, 6, 12.6, 5.2, "url(#$g)")}${awiCone(3.4, 18, 12.6, 5.2, "url(#$g)")}${awiCone(3.4, 12, 17.8, 7, "url(#$g)")}
  <circle cx="21.4" cy="12" r="1.6" fill="#ffffff"/>${awiStar(19.6, 4.4, 2.6, "#fff6c8")}`);

/* ---------- 水鉄砲: 水しぶき / アクアキャノン / 水素爆発 ---------- */
awi("gun_water", 1, `<defs>${awiLin("w", "#d8f2ff", "#2f7fd6")}</defs>
  <path d="M12 3.2c2.8 3.6 4 5.6 4 7.6a4 4 0 0 1-8 0c0-2 1.2-4 4-7.6z" fill="url(#$w)" stroke="#0e3d78" stroke-width=".7"/>
  <path d="M10.4 8.6c-.6.9-.9 1.8-.9 2.5" stroke="#ffffff" stroke-width="1" fill="none" stroke-linecap="round" opacity=".85"/>
  <ellipse cx="12" cy="19.4" rx="7" ry="1.8" fill="none" stroke="#9ad8ff" stroke-width="1.3"/>
  <path d="M3.4 19c1.4-3 2.8-4 4.4-3M20.6 19c-1.4-3-2.8-4-4.4-3" fill="none" stroke="#6cc0ff" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="4.6" cy="12.6" r="1.3" fill="#9ad8ff"/><circle cx="19.4" cy="12.6" r="1.3" fill="#9ad8ff"/><circle cx="6.8" cy="7.8" r=".9" fill="#d8f2ff"/><circle cx="17.2" cy="7.8" r=".9" fill="#d8f2ff"/>`);
awi("gun_water", 2, `<defs>${SV.rad("b", 13, 9.4, 8, [[0, "#ffffff"], [0.35, "#9ad8ff"], [0.8, "#2f7fd6"], [1, "#0d3e8a"]])}</defs>
  <path d="M1.8 8.6h6.4M1.2 12h7M1.8 15.4h6.4" stroke="#6cc0ff" stroke-width="1.7" stroke-linecap="round" opacity=".75"/>
  <circle cx="15" cy="12" r="6.8" fill="url(#$b)" stroke="#0d3e8a" stroke-width=".8"/>
  <path d="M11.8 9.2a3.8 3.8 0 0 1 3.8-1.6" stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
awi("gun_water", 3, `<defs>${SV.rad("e", 12, 12, 10.6, [[0, "#ffffff"], [0.4, "#bfeaff"], [1, "#2f8be6"]])}</defs>
  <path d="M12 1.4l2.3 5.3 5.6-2.1-2.5 5.4 5.4 2.2-5.6 1.9 2.4 5.3-5.4-2.1L12 22.6l-2.1-5.3-5.4 2.3 2.3-5.5-5.5-2 5.4-2.3-2.4-5.3 5.6 2.2z" fill="url(#$e)" stroke="#0d3e8a" stroke-width=".7" stroke-linejoin="round"/>
  <circle cx="12" cy="12" r="2.8" fill="#ffffff"/><circle cx="19" cy="19.2" r="1.7" fill="none" stroke="#d8f2ff" stroke-width=".9"/><circle cx="4.6" cy="4.4" r="1.2" fill="none" stroke="#d8f2ff" stroke-width=".8"/>`);

/* ---------- フロストレイ: 冷気の爆ぜ / 分光 / 絶対零度 ---------- */
awi("ray_ice", 1, `<defs>${SV.rad("g", 12, 12, 10.5, [[0, "#ffffff", 0.95], [0.55, "#9feaff", 0.4], [1, "#5fd4ff", 0]])}</defs>
  <circle cx="12" cy="12" r="10.5" fill="url(#$g)"/>${awiFlake(12, 12, 8.6, "#e9fbff", 1.8)}
  <path d="M10 5 12 6.8 14 5M10 19 12 17.2 14 19M4.8 10.4l2.6-.3-1-2.4M19.2 13.6l-2.6.3 1 2.4M4.8 13.6l2.6.3-1 2.4M19.2 10.4l-2.6-.3 1-2.4" stroke="#3aa6d0" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="1.9" fill="#ffffff"/>`);
awi("ray_ice", 2, `<path d="M1.6 12h9.4" stroke="#7df9ff" stroke-width="3.6" stroke-linecap="round" opacity=".45"/><path d="M1.6 12h9.4" stroke="#e9fbff" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M11 12 22 5.6M11 12 22 18.4" stroke="#7df9ff" stroke-width="3" stroke-linecap="round" opacity=".4"/><path d="M11 12 22 5.6M11 12 22 18.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M11 8.2 13.6 12 11 15.8 8.4 12z" fill="#bfeaff" stroke="#2b8ab8" stroke-width=".8"/><path d="M11 8.2 9.6 11.4" stroke="#ffffff" stroke-width=".7"/>`);
awi("ray_ice", 3, `<defs>${SV.rad("g", 10, 9, 11, [[0, "#ffffff"], [0.5, "#bfeaff"], [1, "#2b7fb8"]])}</defs>
  <circle cx="12" cy="12" r="10.2" fill="#0b2b44" stroke="#7df9ff" stroke-width="1.2"/><circle cx="12" cy="12" r="7.8" fill="none" stroke="#7df9ff" stroke-width=".5" stroke-dasharray="1.2 1.4"/>
  <path d="M12 3.4l1.7 5.8 5.8-1.7-4.1 4.5 4.1 4.5-5.8-1.7-1.7 5.8-1.7-5.8-5.8 1.7 4.1-4.5-4.1-4.5 5.8 1.7z" fill="url(#$g)" stroke="#e9fbff" stroke-width=".6" stroke-linejoin="round"/>
  <circle cx="12" cy="12" r="1.7" fill="#ffffff"/>`);

/* ---------- 導線ドリル: 飛び火 / 過電流 / 超伝導 ---------- */
const AWI_COPPER = SV.radBox("c", [[0, "#ffd9b4"], [0.55, "#c8743a"], [1, "#5a2a0c"]]);
const awiZap = d => `<path d="${d}" fill="none" stroke="#3fdcff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity=".45"/><path d="${d}" fill="none" stroke="#effdff" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>`;
awi("drill_copper", 1, `<defs>${AWI_COPPER}</defs><circle cx="5" cy="17.4" r="3.6" fill="url(#$c)" stroke="#4a220a" stroke-width=".7"/><circle cx="19" cy="6.6" r="3.6" fill="url(#$c)" stroke="#4a220a" stroke-width=".7"/>
  ${awiZap("M7.6 15 10.2 10.8l1.8 2.2 3.6-5.2")}<circle cx="3.9" cy="16.2" r=".9" fill="#ffffff" opacity=".7"/><circle cx="17.9" cy="5.4" r=".9" fill="#ffffff" opacity=".7"/>`);
awi("drill_copper", 2, `<defs>${SV.lin("c", 0, 6, 0, 18, [[0, "#ffd9b4"], [0.5, "#c8743a"], [1, "#5a2a0c"]])}</defs>
  <g stroke="#3fdcff" stroke-width="1.5" stroke-linecap="round"><path d="M12 1.4v2.8M12 19.8v2.8M1.4 12h2.8M19.8 12h2.8M4.4 4.4l1.9 1.9M17.7 17.7l1.9 1.9M4.4 19.6l1.9-1.9M17.7 6.3l1.9-1.9"/></g>
  <rect x="6" y="6" width="12" height="12" rx="1.6" fill="url(#$c)" stroke="#4a220a" stroke-width=".8"/>
  <path d="M13 7.4 9.8 12.4h2.8l-1.6 4.4 4-5.8h-2.8z" fill="#effdff" stroke="#3fdcff" stroke-width=".5" stroke-linejoin="round"/>`);
awi("drill_copper", 3, `<path d="M1.6 12h20.8" stroke="#3fdcff" stroke-width="4" opacity=".35" stroke-linecap="round"/>
  <path d="M4 7.6c0-2.2 3-2.2 3 0v8.8c0 2.2 3 2.2 3 0V7.6c0-2.2 3-2.2 3 0v8.8c0 2.2 3 2.2 3 0V7.6c0-2.2 3-2.2 3 0v8.8" fill="none" stroke="#7a3a12" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M4 7.6c0-2.2 3-2.2 3 0v8.8c0 2.2 3 2.2 3 0V7.6c0-2.2 3-2.2 3 0v8.8c0 2.2 3 2.2 3 0V7.6c0-2.2 3-2.2 3 0v8.8" fill="none" stroke="#f0a060" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M1.6 12h20.8" stroke="#effdff" stroke-width="1.1" stroke-linecap="round"/>${awiStar(21.4, 4, 2.4, "#c8fbff")}`);

/* ---------- プリズム砲: 虹の欠片 / 残光 / ミラーボール ---------- */
awi("ray_prism", 1, `<defs>${SV.lin("r", 4, 4, 20, 20, [[0, "#ff7a9a"], [0.25, "#ffd36a"], [0.5, "#7dffb0"], [0.75, "#6ac8ff"], [1, "#b99aff"]])}</defs>
  <path d="M11.6 2.4 19.6 14.4 9.2 21.6 4.2 9.4z" fill="url(#$r)" stroke="#efe6ff" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M11.6 2.4 10.8 13.2 19.6 14.4M10.8 13.2 9.2 21.6M10.8 13.2 4.2 9.4" stroke="#ffffff" stroke-width=".6" opacity=".7" fill="none"/>
  ${awiStar(20, 5, 2.8)}${awiStar(4, 18.6, 1.8, "#efe6ff")}`);
awi("ray_prism", 2, `<path d="M2.4 18.4 8.8 6.6l6.4 10.8 6.4-11.6" fill="none" stroke="#b99aff" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" opacity=".35"/>
  <path d="M2.4 18.4 8.8 6.6l6.4 10.8 6.4-11.6" fill="none" stroke="#f3ecff" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="8.8" cy="6.6" r="2.4" fill="#d8ccff" opacity=".55"/><circle cx="15.2" cy="17.4" r="2.8" fill="#efe6ff" opacity=".8"/><circle cx="21.6" cy="5.8" r="1.7" fill="#ffffff"/><circle cx="2.4" cy="18.4" r="1.2" fill="#b99aff" opacity=".6"/>`);
awi("ray_prism", 3, `<defs>${SV.rad("m", 9.6, 9, 9, [[0, "#ffffff"], [0.4, "#d8ccff"], [1, "#4a2e8a"]])}</defs>
  <g stroke="#efe6ff" stroke-width="1.3" stroke-linecap="round" opacity=".85"><path d="M12 .8v3M12 20.2v3M.8 12h3M20.2 12h3M4 4l2.2 2.2M17.8 17.8 20 20M4 20l2.2-2.2M17.8 6.2 20 4"/></g>
  <circle cx="12" cy="12" r="6.8" fill="url(#$m)" stroke="#2e1a5a" stroke-width=".7"/>
  <path d="M5.2 12h13.6M12 5.2v13.6M6.6 8.4h10.8M6.6 15.6h10.8M8.6 6.2c-1 3.6-1 8 0 11.6M15.4 6.2c1 3.6 1 8 0 11.6" stroke="#2e1a5a" stroke-width=".5" fill="none" opacity=".6"/>
  <path d="M8.8 8.4h2.4v2.2H8.8z" fill="#ffffff"/>`);

/* ---------- リーフブレード: 木の葉手裏剣 / つむじ風 / 大輪斬 ---------- */
const AWI_LEAF = SV.lin("l", 0, -9, 0, 0, [[0, "#e4ffbe"], [0.45, "#6ccc52"], [1, "#1a5a24"]]);
awi("blade_leaf", 1, `<defs>${AWI_LEAF}</defs>${[0, 90, 180, 270].map(r => awiLeaf(12, 12, 1.05, r + 45, "url(#$l)")).join("")}
  <circle cx="12" cy="12" r="2.1" fill="#ffe08a" stroke="#7a5a10" stroke-width=".6"/>`);
awi("blade_leaf", 2, `<defs>${AWI_LEAF}</defs>
  <path d="M3 7.6c5-4 13.4-3.4 15.6 1M2.4 12.6c6-3.2 13.6-2.4 16.6 1.6M5.6 17.6c4-2.2 9.2-2.2 11.4 0" fill="none" stroke="#a8e88a" stroke-width="1.9" stroke-linecap="round"/>
  ${awiLeaf(20.4, 9, 0.75, 120, "url(#$l)")}${awiLeaf(4.4, 13.6, 0.65, -70, "url(#$l)")}${awiLeaf(17.8, 20.4, 0.6, 150, "url(#$l)")}`);
awi("blade_leaf", 3, `<defs>${SV.lin("g", 0, 1.6, 0, 22.4, [[0, "#f4ffd8"], [0.5, "#7fd06a"], [1, "#1f5a22"]])}</defs>
  <path d="M12 1.4 14.2 5 18.4 4.2 18.6 8.4 22.4 10.4 19.8 13.6 21.4 17.6 17.2 18 15.6 21.9 12 19.8 8.4 21.9 6.8 18 2.6 17.6 4.2 13.6 1.6 10.4 5.4 8.4 5.6 4.2 9.8 5z" fill="url(#$g)" stroke="#164d22" stroke-width=".7" stroke-linejoin="round"/>
  <circle cx="12" cy="12" r="5.4" fill="#0d2a12"/>
  <g fill="#ffb3d1" stroke="#a83a6a" stroke-width=".4"><circle cx="12" cy="9.4" r="1.6"/><circle cx="14.5" cy="11.2" r="1.6"/><circle cx="13.5" cy="14.1" r="1.6"/><circle cx="10.5" cy="14.1" r="1.6"/><circle cx="9.5" cy="11.2" r="1.6"/></g>
  <circle cx="12" cy="12" r="1.3" fill="#ffe08a"/>`);

/* ---------- サンドガン: 砂つぶて / 砂嵐 / 砂丘崩し ---------- */
const AWI_SAND = SV.radBox("s", [[0, "#fff0c0"], [0.55, "#d8b060"], [1, "#6a4a1a"]]);
awi("gun_sand", 1, `<defs>${AWI_SAND}</defs>
  <path d="M9.6 9.6 6 6.6M14.4 9.4l3.4-2.6M14.6 14.2l3.6 2.4M9.4 14.4 6 17.2M12 8.4V4.6M12.4 15.6V19" stroke="#d8b060" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="1.4 1.2" opacity=".8"/>
  <circle cx="12" cy="12" r="3.6" fill="url(#$s)" stroke="#6a4a1a" stroke-width=".7"/>
  <g fill="url(#$s)" stroke="#6a4a1a" stroke-width=".5"><circle cx="4.6" cy="5.4" r="1.7"/><circle cx="19.4" cy="5.2" r="1.4"/><circle cx="20" cy="17.6" r="1.8"/><circle cx="4.2" cy="18.4" r="1.5"/><circle cx="12" cy="2.6" r="1.2"/><circle cx="12.6" cy="21.2" r="1.3"/></g>`);
awi("gun_sand", 2, `<path d="M2.4 7.4h11.2c3.2 0 3.2-4.2 0-4.2M2.4 12h16.4c3.4 0 3.4 4.8 0 4.8M4.6 16.8h7.6M2.4 20.6h5" fill="none" stroke="#d8b060" stroke-width="2" stroke-linecap="round"/>
  <path d="M2.4 7.4h11.2M2.4 12h16.4" stroke="#fff0c0" stroke-width=".7" stroke-linecap="round" opacity=".8"/>
  <g fill="#a07830"><circle cx="19.6" cy="5" r=".9"/><circle cx="21.4" cy="9" r=".7"/><circle cx="15.6" cy="20.2" r="1"/><circle cx="9" cy="3.8" r=".7"/><circle cx="21" cy="20.6" r=".8"/></g>`);
awi("gun_sand", 3, `<defs>${SV.lin("d", 0, 4, 0, 22, [[0, "#fff0c0"], [0.45, "#e0b860"], [1, "#7a5420"]])}</defs>
  <path d="M1.2 21.6c2.6-1.4 3.6-7 7.6-10.4 4-3.4 9.6-3.4 12.6.2-3.2-.8-5.8.4-6.4 2.8 2.6-.4 4.4.8 5 2.6-2.4-.4-4 1-4.2 4.8z" fill="url(#$d)" stroke="#6a4a1a" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M8.8 11.2c2.4-2 5.8-2.6 8.6-1.6" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
  <g fill="#d8b060"><circle cx="20.6" cy="6.6" r="1"/><circle cx="18" cy="4.6" r=".8"/><circle cx="22" cy="10" r=".7"/></g>`);

/* ---------- コーラルブーメラン: 真珠 / 分裂 / 渦潮 ---------- */
const AWI_CORAL = SV.lin("k", 0, 3, 0, 21, [[0, "#ffd0dc"], [0.5, "#ff7a9a"], [1, "#8a2a46"]]);
const awiRang = (x, y, s, f) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-4 0 2-6.4 4.2-4.6-.6 0 4.2 4.6 2 6.4z" fill="${f}" stroke="#6a1a36" stroke-width=".7" stroke-linejoin="round"/>`;
awi("boom_coral", 1, `<defs>${AWI_CORAL}${SV.rad("p", 11.6, 12.4, 7.6, [[0, "#ffffff"], [0.45, "#fff0f4"], [0.8, "#e0c4da"], [1, "#9a7fa6"]])}</defs>
  ${awiRang(6.4, 7.6, 0.95, "url(#$k)")}<circle cx="14.4" cy="15" r="6.4" fill="url(#$p)" stroke="#8a6f96" stroke-width=".7"/>
  <path d="M11.2 12.6a3.6 3.6 0 0 1 2.6-2.2" stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
awi("boom_coral", 2, `<defs>${AWI_CORAL}</defs>${awiRang(8, 12, 1.25, "url(#$k)")}${awiRang(18.6, 5.6, 0.7, "url(#$k)")}${awiRang(18.6, 18.4, 0.7, "url(#$k)")}
  <path d="M12.4 10.4 15.4 7.4M12.4 13.6l3 3" stroke="#ffd0dc" stroke-width="1" stroke-dasharray="1.2 1" stroke-linecap="round"/>`);
awi("boom_coral", 3, `<defs>${SV.rad("w", 12, 12, 11, [[0, "#04203e"], [0.5, "#1d6fc0"], [1, "#6cc0ff"]])}</defs>
  <circle cx="12" cy="12" r="10.4" fill="url(#$w)" stroke="#9ad8ff" stroke-width=".7"/>
  <path d="M12 12c0-1.4 1.6-2 2.6-1 1.6 1.6 0 4.4-2.6 4.4-3.6 0-5-4.2-2.6-6.8 3-3.2 8.6-1.8 9.4 2.8M5 9.2C6.6 4.6 12.2 2.8 16.4 4.8M19.4 15.6c-1.6 3.6-6 5.4-9.8 4.2" fill="none" stroke="#d8f2ff" stroke-width="1.4" stroke-linecap="round"/>
  ${awiRang(5.6, 17.4, 0.55, "#ff7a9a")}`);

/* ---------- スノーボール: つらら / 雪崩 / 吹雪 ---------- */
const AWI_SNOW = SV.radBox("s", [[0, "#ffffff"], [0.6, "#dcefff"], [1, "#7ea6cc"]]);
awi("gun_snow", 1, `<defs>${SV.lin("i", 0, 4, 0, 22, [[0, "#ffffff"], [0.6, "#bfeaff"], [1, "#4fa4d8"]])}</defs>
  <path d="M2 3.8h20" stroke="#e9f6ff" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M4.2 4.6 6.4 18.4 8.6 4.6zM9.8 4.6l2.2 17.2 2.2-17.2zM15.4 4.6l2.2 11.2 2.2-11.2z" fill="url(#$i)" stroke="#4f8fba" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M10.8 6.4l.8 8" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".8"/>`);
awi("gun_snow", 2, `<defs>${AWI_SNOW}</defs><path d="M1.6 9.4h5.6M2.6 12.6h3.6" stroke="#bfe4ff" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="14.6" cy="11.6" r="6.4" fill="url(#$s)" stroke="#5f86ac" stroke-width=".7"/><circle cx="6.2" cy="18.2" r="3.2" fill="url(#$s)" stroke="#5f86ac" stroke-width=".6"/><circle cx="20.2" cy="20" r="2.2" fill="url(#$s)" stroke="#5f86ac" stroke-width=".6"/>
  <path d="M11.4 8.6a3.8 3.8 0 0 1 3.2-1.6" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round"/>`);
awi("gun_snow", 3, `<path d="M1.6 8h12.6c2.8 0 2.8-3.8 0-3.8M1.6 12.6h16.6c3.2 0 3.2 4.2 0 4.2M1.6 17.4h8.4" fill="none" stroke="#bfe4ff" stroke-width="1.8" stroke-linecap="round"/>
  ${awiFlake(19.4, 6.4, 2.8, "#ffffff", 1.1)}${awiFlake(13.8, 20, 2.4, "#ffffff", 1)}${awiFlake(5.2, 3.6, 1.9, "#e9f6ff", 0.9)}`);

/* ---------- 岩盤ハンマー: 大振り / 流星落とし / 星の環 ---------- */
const AWI_ROCK = SV.radBox("r", [[0, "#cfc4e0"], [0.5, "#6a5a7a"], [1, "#221c30"]]);
awi("hammer_bedrock", 1, `<defs>${AWI_ROCK}</defs><path d="M3 17.6A11 11 0 0 1 17.6 3" fill="none" stroke="#c4b8d8" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.4 1.8" opacity=".8"/>
  <path d="M5.6 20.4l9-9" stroke="#7a5a3a" stroke-width="2.2" stroke-linecap="round"/>
  <rect x="11.6" y="3.4" width="10" height="7.4" rx="1.3" transform="rotate(45 16.6 7.1)" fill="url(#$r)" stroke="#1a1426" stroke-width=".8"/>`);
awi("hammer_bedrock", 2, `<defs>${SV.lin("t", 1.5, 1.5, 15, 15, [[0, "#ff5a1a", 0], [0.6, "#ff9a3a", 0.6], [1, "#fff0b0", 0.95]])}${AWI_ROCK}</defs>
  <path d="M2 2 13.6 13.6" stroke="url(#$t)" stroke-width="6" stroke-linecap="round"/>
  <circle cx="15.6" cy="15.6" r="5.6" fill="url(#$r)" stroke="#1a1426" stroke-width=".8"/>
  <path d="M13 13.8l1.6.8.4 1.8M17.4 14.2l1 1.6" stroke="#1a1426" stroke-width=".7" fill="none"/><path d="M12.8 12.4a3.4 3.4 0 0 1 2.6-.8" stroke="#ffe0b0" stroke-width="1" fill="none" stroke-linecap="round"/>`);
awi("hammer_bedrock", 3, `<defs>${AWI_ROCK}</defs><ellipse cx="12" cy="12" rx="10.4" ry="4.4" fill="none" stroke="#c4b8d8" stroke-width="1.1" transform="rotate(-22 12 12)" opacity=".85"/>
  <circle cx="12" cy="12" r="4.8" fill="url(#$r)" stroke="#1a1426" stroke-width=".7"/>
  ${awiStar(2.8, 15.2, 2.2, "#fff3b0")}${awiStar(21.2, 8.8, 2.2, "#fff3b0")}${awiStar(16.6, 17, 1.6, "#e3c8ff")}${awiStar(7.4, 7, 1.6, "#e3c8ff")}`);

/* ---------- クラウドボット: 連鎖雷 / にわか雨 / 雷神の太鼓 ---------- */
const AWI_CLOUD = SV.lin("c", 0, 4, 0, 14, [[0, "#ffffff"], [1, "#8b98a8"]]);
const awiCloudPath = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-6 3.4a3.6 3.6 0 0 1 .6-7.1A4.8 4.8 0 0 1 3.6-5a3.8 3.8 0 0 1 2.8 7.2c-.2.8-.8 1.2-1.6 1.2H-5.2z" fill="url(#$c)" stroke="#6a7686" stroke-width=".7"/>`;
awi("bot_cloud", 1, `<g fill="#7df9ff"><circle cx="3.6" cy="18.4" r="2.1"/><circle cx="12" cy="7.6" r="2.1"/><circle cx="20.4" cy="16.4" r="2.1"/></g>
  ${awiZap("M4.6 16.6 7.4 13l-1.2-.4L10.6 9")}${awiZap("M13.6 9.2l1.6 3.6 1-.6 2.6 3.2")}<g fill="#ffffff"><circle cx="3.6" cy="18.4" r=".9"/><circle cx="12" cy="7.6" r=".9"/><circle cx="20.4" cy="16.4" r=".9"/></g>`);
awi("bot_cloud", 2, `<defs>${AWI_CLOUD}</defs>${awiCloudPath(12, 9, 1.25)}
  <path d="M7 16.4 5.8 19.6M11.2 16.4 10 20.4M15.4 16.4l-1.2 3.4M19.2 16.4 18.4 18.6" stroke="#9ad8ff" stroke-width="1.6" stroke-linecap="round"/>`);
awi("bot_cloud", 3, `<circle cx="12" cy="12" r="8.6" fill="none" stroke="#c79bff" stroke-width="1.4" opacity=".75"/>
  ${[0, 60, 120, 180, 240, 300].map(r => `<path transform="rotate(${r} 12 12)" d="M12.6.8 10.6 4h1.8l-1 2.8 2.6-3.6h-1.8z" fill="#fff3b0" stroke="#c79bff" stroke-width=".4" stroke-linejoin="round"/>`).join("")}
  <circle cx="12" cy="12" r="4.2" fill="#2a1450" stroke="#e3c8ff" stroke-width="1"/><path d="M9.4 12h5.2M12 9.4v5.2" stroke="#c79bff" stroke-width=".8"/><circle cx="12" cy="12" r="1.3" fill="#fff3b0"/>`);

/* ---------- フラワーボット: 花の香り / 花吹雪 / 花畑 ---------- */
const awiFlower = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c || "#ff9ec4"}" stroke="#a83a6a" stroke-width=".5"><circle cy="-2.6" r="2"/><circle cx="2.5" cy="-.8" r="2"/><circle cx="1.6" cy="2.2" r="2"/><circle cx="-1.6" cy="2.2" r="2"/><circle cx="-2.5" cy="-.8" r="2"/><circle r="1.4" fill="#ffe08a" stroke="#a87a10"/></g>`;
const awiPetal = (x, y, rot, c) => `<ellipse transform="translate(${x} ${y}) rotate(${rot})" rx="2.4" ry="1.2" fill="${c}" stroke="#a83a6a" stroke-width=".4"/>`;
awi("bot_flower", 1, `${awiFlower(8.4, 14.6, 1.35)}<path d="M14.2 8.4c1.6-1.4 1.6-2.8 0-4.2M17.4 9.8c2-1.8 2-3.8 0-5.6M20.6 11.4c2.2-2.2 2.2-4.8 0-7" fill="none" stroke="#ffb3d1" stroke-width="1.4" stroke-linecap="round"/>`);
awi("bot_flower", 2, `<path d="M4 18C2 12 6 5 12.4 5.2c5.4.2 8 5.6 5.2 8.8-2.4 2.8-6.6 1.2-6-1.6" fill="none" stroke="#ffd0e6" stroke-width="1" stroke-dasharray="1.4 1.4" opacity=".8"/>
  ${awiPetal(4.6, 17.4, -60, "#ff9ec4")}${awiPetal(5.4, 9.4, -20, "#ffb3d1")}${awiPetal(11.6, 4.8, 15, "#ff7aa8")}${awiPetal(18.4, 7.6, 60, "#ffb3d1")}${awiPetal(18.8, 14, 110, "#ff9ec4")}${awiPetal(12.4, 13.4, 160, "#ffd0e6")}${awiPetal(9.6, 20.6, 30, "#ff7aa8")}`);
awi("bot_flower", 3, `<path d="M1.6 20.4h20.8" stroke="#62c252" stroke-width="2" stroke-linecap="round"/>
  <path d="M5.6 20.4v-6M12 20.4V9.6M18.4 20.4v-6" stroke="#3f9a3a" stroke-width="1.2"/>${awiLeaf(12, 17, 0.45, 50, "#62c252")}
  ${awiFlower(5.6, 12.8, 0.95, "#ffb3d1")}${awiFlower(12, 7.4, 1.2, "#ff7aa8")}${awiFlower(18.4, 12.8, 0.95, "#ffd0e6")}`);

/* ---------- ワームボット: 酸の唾 / 地響き / 竜の顎 ---------- */
awi("bot_worm", 1, `<defs>${SV.rad("a", 9.4, 8.6, 9, [[0, "#f4ffd0"], [0.45, "#b6f03c"], [1, "#3a7a10"]])}</defs>
  <path d="M11 2.8c3.4 4.4 5.2 7.2 5.2 9.6a5.2 5.2 0 0 1-10.4 0c0-2.4 1.8-5.2 5.2-9.6z" fill="url(#$a)" stroke="#2a5a0a" stroke-width=".7"/>
  <path d="M8.6 10.6c-.4.8-.6 1.6-.4 2.4" stroke="#ffffff" stroke-width="1" fill="none" stroke-linecap="round" opacity=".85"/>
  <g fill="#b6f03c" stroke="#2a5a0a" stroke-width=".4"><circle cx="18.6" cy="17" r="1.5"/><circle cx="4.6" cy="19.4" r="1.2"/><circle cx="14.6" cy="21" r=".9"/></g>
  <path d="M19.4 11.4c.6-1 1.6-1.2 2.4-.8M2.4 14.6c.8-.4 1.6-.2 2 .6" stroke="#d8ff8a" stroke-width=".9" fill="none" stroke-linecap="round"/>`);
awi("bot_worm", 2, `<defs>${SV.lin("g", 0, 15, 0, 23, [[0, "#c9a070"], [1, "#4a2e18"]])}</defs><path d="M1.6 15.4h20.8v7H1.6z" fill="url(#$g)"/><path d="M1.6 15.4h20.8" stroke="#ffe0b0" stroke-width="1"/>
  <path d="M12 15.4l-1.6 2.8 2 1.4-1 2.8" stroke="#2e1a0e" stroke-width="1" fill="none" stroke-linejoin="round"/>
  <path d="M2.4 11.6l2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2" stroke="#ffe0b0" stroke-width="1.4" fill="none" stroke-linejoin="round"/>
  <path d="M5.4 6.4l1.6-1.6 1.6 1.6 1.6-1.6 1.6 1.6 1.6-1.6 1.6 1.6 1.6-1.6 1.6 1.6" stroke="#c9a070" stroke-width="1" fill="none" stroke-linejoin="round" opacity=".7"/>`);
awi("bot_worm", 3, `<defs>${SV.lin("j", 0, 2, 0, 21, [[0, "#d8ff8a"], [0.5, "#4caa3a"], [1, "#16401a"]])}</defs>
  <path d="M1.6 11.2C3.4 4.4 13.6 2 21.6 5.8L18.8 9 16.6 8l-1.8 2.2-2-1.6-1.8 2-2-1.4-1.8 1.8-2-1.2-1.6 1.4z" fill="url(#$j)" stroke="#123012" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M2.4 13.4l2.2.6 1.8 1.6 2-1.4 1.8 1.8 2-1.4 2 1.6 2.4-.8 2.6 1.2C17 21 6.6 21.6 2.4 13.4z" fill="url(#$j)" stroke="#123012" stroke-width=".7" stroke-linejoin="round"/>
  <circle cx="8.4" cy="5.8" r="1.4" fill="#ffd60a" stroke="#5a3a06" stroke-width=".5"/><path d="M8.6 5v1.6" stroke="#2a1a04" stroke-width=".6"/>
  <path d="M19.4 12.2l2.6-.8M19.6 14.2l2.6.6" stroke="#ffb347" stroke-width="1" stroke-linecap="round"/>`);

/* ---------- 土爆弾: 破片 / 余震 / 大地割り ---------- */
const AWI_DIRT = SV.radBox("d", [[0, "#e8c094"], [0.5, "#8c5a34"], [1, "#3a200e"]]);
awi("bomb_soil", 1, `<defs>${AWI_DIRT}</defs>${awiStar(12, 13.4, 5.4, "#ffb347")}<circle cx="12" cy="13.4" r="1.8" fill="#fff6d0"/>
  <g fill="url(#$d)" stroke="#2e1a0e" stroke-width=".6" stroke-linejoin="round"><path d="M2.2 6.4 6.2 3l1.6 4-3.6 2z"/><path d="M17 2.6l4.8 1.2-1.6 4.2-3.4-1.6z"/><path d="M18.2 16.8l4 1.4-1.8 3.8-3.6-2z"/><path d="M3.2 17.6l3.6-.6.4 3.8-3.6.4z"/></g>
  <path d="M8.6 9.4 7 8M15.2 9.2l1.4-1.6M15.4 16.8l1.4 1M8.6 16.8 7.4 17.6" stroke="#ffe08a" stroke-width=".9" stroke-linecap="round"/>`);
awi("bomb_soil", 2, `<path d="M1.6 18.6h20.8" stroke="#8c5a34" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M5.2 18.6a6.8 6.8 0 0 1 13.6 0" fill="none" stroke="#ffb347" stroke-width="1.9" stroke-linecap="round"/><path d="M1.8 18.6a10.2 10.2 0 0 1 20.4 0" fill="none" stroke="#ffe0b0" stroke-width="1.3" stroke-linecap="round" opacity=".65"/>
  <path d="M8.6 18.6a3.4 3.4 0 0 1 6.8 0" fill="none" stroke="#fff6d0" stroke-width="1.6"/>`);
awi("bomb_soil", 3, `<defs>${SV.lin("g", 0, 6, 0, 23, [[0, "#a87a4a"], [1, "#3a200e"]])}</defs>
  <path d="M1.4 6.4h21.2v16.2H1.4z" fill="url(#$g)" stroke="#2e1a0e" stroke-width=".6"/><path d="M1.4 6.4h21.2" stroke="#62c252" stroke-width="1.6"/>
  <path d="M12 6.4 10 10.6l3 3-2.6 4 2 4.8" stroke="#ff7a1a" stroke-width="3" fill="none" stroke-linejoin="round" opacity=".55"/>
  <path d="M12 6.4 10 10.6l3 3-2.6 4 2 4.8" stroke="#ffe08a" stroke-width="1.2" fill="none" stroke-linejoin="round"/>
  <g fill="#8c5a34" stroke="#2e1a0e" stroke-width=".4"><path d="M7.4 3.6l1.6-1 .6 1.6-1.6.6z"/><path d="M15.4 2.4l1.8.4-.6 1.6-1.4-.6z"/></g>`);

/* ---------- マッシュルームボム: 胞子増殖 / 漂う毒霧 / キノコの森 ---------- */
const AWI_SPORE = SV.radBox("p", [[0, "#e6ffb0", 0.95], [0.5, "#8adf5a", 0.7], [1, "#7a3aa8", 0.25]]);
awi("bomb_mushroom", 1, `<defs>${AWI_SPORE}</defs><circle cx="12" cy="11" r="5.6" fill="url(#$p)"/><circle cx="4.8" cy="15.6" r="3.8" fill="url(#$p)"/><circle cx="19.2" cy="15.6" r="3.8" fill="url(#$p)"/>
  <g fill="#c79bff"><circle cx="12" cy="10" r="1"/><circle cx="9.6" cy="13" r=".7"/><circle cx="14.6" cy="12.6" r=".8"/><circle cx="4.6" cy="15" r=".7"/><circle cx="19.4" cy="15.2" r=".7"/></g>
  <path d="M8.6 15.6 6.8 15M15.4 15.6l1.8-.6" stroke="#8adf5a" stroke-width=".9" stroke-linecap="round"/>`);
awi("bomb_mushroom", 2, `<path d="M2 8.4c2.4-2.6 5-2.6 7.4 0s5 2.6 7.4 0 4.2-1.6 5.2-.6" fill="none" stroke="#8adf5a" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
  <path d="M2 13.4c2.4-2.6 5-2.6 7.4 0s5 2.6 7.4 0 4.2-1.6 5.2-.6" fill="none" stroke="#b07ae0" stroke-width="2" stroke-linecap="round" opacity=".75"/>
  <path d="M10 17.6l2 3 2-3" fill="none" stroke="#e6ffb0" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 14.4l2 3 2-3" fill="none" stroke="#e6ffb0" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>`);
const awiShroom = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.3 0v-4.4h2.6V0z" fill="#efe4cc" stroke="#6a5a40" stroke-width=".5"/>
  <path d="M-5-3.8C-5-8.4 5-8.4 5-3.8z" fill="url(#$m)" stroke="#073b36" stroke-width=".6"/><g fill="#d8fff9"><circle cx="-2.2" cy="-5.6" r=".8"/><circle cx="1.4" cy="-6.6" r=".7"/><circle cx="2.8" cy="-4.6" r=".6"/></g></g>`;
awi("bomb_mushroom", 3, `<defs>${SV.lin("m", 0, -8, 0, -3.8, [[0, "#9ff5e8"], [0.5, "#2fb8a6"], [1, "#073b36"]])}</defs><path d="M1.6 21.4h20.8" stroke="#3a7a52" stroke-width="1.6" stroke-linecap="round"/>
  ${awiShroom(5, 21.4, 0.85)}${awiShroom(19, 21.4, 0.95)}${awiShroom(12, 21.4, 1.35)}<g fill="#c79bff" opacity=".85"><circle cx="5" cy="7" r=".9"/><circle cx="19.4" cy="6" r=".8"/><circle cx="16" cy="3" r=".7"/></g>`);

/* ---------- フルーツボム: 果汁 / 二度はじけ / 黄金の実 ---------- */
awi("bomb_fruit", 1, `<defs>${SV.radBox("j", [[0, "#ffe0a0"], [0.5, "#ff7a3a"], [1, "#a8201a"]])}</defs>
  <ellipse cx="12" cy="19.4" rx="8.6" ry="2.6" fill="#ff6a3a" opacity=".55"/><ellipse cx="12" cy="19" rx="5" ry="1.4" fill="#ffb347" opacity=".7"/>
  <path d="M12 3.4c2.4 3 3.4 4.8 3.4 6.4a3.4 3.4 0 0 1-6.8 0c0-1.6 1-3.4 3.4-6.4z" fill="url(#$j)" stroke="#7a1a10" stroke-width=".6"/>
  <g fill="url(#$j)" stroke="#7a1a10" stroke-width=".4"><circle cx="5" cy="12" r="1.6"/><circle cx="19" cy="12.4" r="1.6"/><circle cx="7" cy="6.6" r="1"/><circle cx="17.2" cy="6.4" r="1"/></g>`);
const awiSeed = (x, y, rot) => `<ellipse transform="translate(${x} ${y}) rotate(${rot})" rx="1.8" ry="1.1" fill="#6a3a14" stroke="#2a1404" stroke-width=".4"/>`;
awi("bomb_fruit", 2, `${awiStar(8.4, 12, 5.6, "#ff9a3a")}<circle cx="8.4" cy="12" r="1.8" fill="#fff0c0"/>${awiStar(18.6, 6.4, 3.4, "#ffd24a")}${awiStar(19, 17.6, 2.8, "#ffd24a")}
  ${awiSeed(14.6, 9, 30)}${awiSeed(14.8, 15, -30)}${awiSeed(3, 5, -40)}${awiSeed(3.4, 19, 40)}`);
awi("bomb_fruit", 3, `<defs>${SV.rad("f", 9.6, 10, 9.6, [[0, "#fffbe0"], [0.4, "#ffd24a"], [1, "#9a6206"]])}</defs>
  <path d="M12 7.6c-2.8-2.4-8.4-1.4-8.4 4.6 0 5 4 9.4 6.6 9.4 1 0 1.2-.6 1.8-.6s.8.6 1.8.6c2.6 0 6.6-4.4 6.6-9.4 0-6-5.6-7-8.4-4.6z" fill="url(#$f)" stroke="#6a4204" stroke-width=".8"/>
  <path d="M12 7.6c0-2 .6-3.6 1.8-4.8" stroke="#6a3a14" stroke-width="1.2" fill="none" stroke-linecap="round"/>${awiLeaf(14.2, 4.4, 0.42, 70, "#62c252")}
  <path d="M6.8 10.8a3.4 3.4 0 0 1 1.8-2.4" stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round"/>${awiStar(20.4, 18.4, 2.6)}${awiStar(3.4, 4.8, 1.8, "#fff3b0")}`);

/* ---------- 苔の灯: 苔の芽吹き / 光合成 / 苔の楽園 ---------- */
const AWI_MOSSG = SV.radBox("g", [[0, "#f4ffb0", 0.9], [0.5, "#9aff5a", 0.35], [1, "#3fd17a", 0]]);
awi("bomb_moss", 1, `<defs>${AWI_MOSSG}</defs><circle cx="12" cy="13" r="10" fill="url(#$g)"/><path d="M3.4 20.6h17.2" stroke="#3f8a24" stroke-width="2" stroke-linecap="round"/>
  <path d="M12 20.6v-8" stroke="#3f8a24" stroke-width="1.4" stroke-linecap="round"/>${awiLeaf(12, 13.6, 0.85, -55, "#7ae04a")}${awiLeaf(12, 15.4, 0.8, 55, "#9aff5a")}`);
awi("bomb_moss", 2, `${[0, 45, 90, 135, 180, 225, 270, 315].map(r => `<path transform="rotate(${r} 17 7)" d="M17 1.4v1.8" stroke="#ffd24a" stroke-width="1.3" stroke-linecap="round"/>`).join("")}
  <circle cx="17" cy="7" r="3.2" fill="#fff0a0" stroke="#e0a010" stroke-width=".7"/><path d="M14.6 9.6 11 13" stroke="#fff0a0" stroke-width="1" stroke-dasharray="1.2 1" stroke-linecap="round"/>
  ${awiLeaf(7.4, 20, 1.25, 40, "#7ae04a")}<path d="M7.4 20l3.6-6.4" stroke="#1a5a24" stroke-width=".6" opacity=".7"/>`);
awi("bomb_moss", 3, `<defs>${AWI_MOSSG}${SV.rad("l", 10.6, 9.4, 6.6, [[0, "#ffffff"], [0.4, "#e6ffb0"], [1, "#3fd17a"]])}</defs>
  <circle cx="12" cy="11.4" r="11" fill="url(#$g)"/>
  <g stroke="#d8ff8a" stroke-width="1" stroke-linecap="round" opacity=".7"><path d="M12 1v2M3 11.4h2M19 11.4h2M5.2 4.6l1.4 1.4M18.8 4.6l-1.4 1.4"/></g>
  <circle cx="12" cy="11.4" r="5.6" fill="url(#$l)" stroke="#2f8a3a" stroke-width=".7"/>
  <path d="M4.4 21.4c1-2.6 2.4-3.6 3.6-2.2.6-2 2.2-2.8 4-1.4 1.8-1.4 3.4-.6 4 1.4 1.2-1.4 2.6-.4 3.6 2.2z" fill="#4caa3a" stroke="#1a5a24" stroke-width=".6"/>`);

/* ---------- 化石ボット 三葉虫: 共鳴音波 / 弱点看破 / カンブリア爆発 ---------- */
const AWI_TRILO = SV.radBox("t", [[0, "#fff3d0"], [0.5, "#ffcf6a"], [1, "#9a6a20"]]);
awi("bot_trilo", 1, `<defs>${AWI_TRILO}</defs>${awiTrilo(6.4, 12, 1, "url(#$t)")}
  <path d="M12.4 8.2a5.6 5.6 0 0 1 0 7.6M15.6 5.8a9.2 9.2 0 0 1 0 12.4M18.8 3.4a12.6 12.6 0 0 1 0 17.2" fill="none" stroke="#7df9ff" stroke-width="1.5" stroke-linecap="round"/>`);
awi("bot_trilo", 2, `<defs>${SV.lin("b", 0, 6, 0, 18, [[0, "#b4b8bf"], [1, "#4a4f57"]])}</defs><rect x="6.4" y="6.4" width="11.2" height="11.2" rx="1" fill="url(#$b)" stroke="#2a2d33" stroke-width=".7"/>
  <path d="M11 6.4l1.2 3.6-2 2.4 2.4 2-1 3.2M12.2 10l3 .8" stroke="#1a1c20" stroke-width=".9" fill="none" stroke-linejoin="round"/>
  <circle cx="12" cy="12" r="8.4" fill="none" stroke="#ff5a4d" stroke-width="1.3"/><path d="M12 1.6v4M12 18.4v4M1.6 12h4M18.4 12h4" stroke="#ff5a4d" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="1.2" fill="#7df9ff"/>`);
awi("bot_trilo", 3, `<defs>${AWI_TRILO}</defs><path d="M2 20 7 15M6.4 13 10.4 9M12.6 18.4l3.4-3.4" stroke="#7df9ff" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
  <g transform="rotate(-40 12 12)">${awiTrilo(9.6, 8.6, 0.62, "url(#$t)")}${awiTrilo(17.4, 11.6, 0.62, "url(#$t)")}${awiTrilo(11.6, 16, 0.62, "url(#$t)")}</g>${awiStar(20, 4, 2.4, "#bffcff")}`);

/* ---------- 化石ボット アンモナイト: 泡ぶく / 一気飲み / 殻の砲弾 ---------- */
const AWI_BUB = SV.radBox("u", [[0, "#ffffff", 0.9], [0.55, "#cfeeff", 0.35], [0.85, "#5aa9ff", 0.3], [1, "#2a6ad8", 0.8]]);
awi("bot_ammo", 1, `<defs>${AWI_BUB}</defs><circle cx="9" cy="16" r="5" fill="url(#$u)"/><circle cx="16.6" cy="8.6" r="3.6" fill="url(#$u)"/><circle cx="8.4" cy="5.4" r="2.2" fill="url(#$u)"/><circle cx="19" cy="18" r="1.8" fill="url(#$u)"/>
  <path d="M6.6 13.6a2.6 2.6 0 0 1 1.8-1M15.2 7.2a1.8 1.8 0 0 1 1.2-.6" stroke="#ffffff" stroke-width=".9" fill="none" stroke-linecap="round"/>`);
awi("bot_ammo", 2, `<defs>${SV.lin("w", 0, 2, 0, 22, [[0, "#9ad8ff"], [1, "#0a2a66"]])}</defs>
  <path d="M2 3.4h20L13.4 15v6.6h-2.8V15z" fill="url(#$w)" stroke="#2a6ad8" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M4.6 5.6c3 1.4 11.8 1.4 14.8 0M7.4 8.6c2.4 1 6.8 1 9.2 0M9.8 11.6c1.4.6 3 .6 4.4 0" fill="none" stroke="#d8f2ff" stroke-width="1.1" stroke-linecap="round"/>`);
awi("bot_ammo", 3, `<defs>${SV.rad("s", 12.4, 10.4, 8.4, [[0, "#fffbea"], [0.5, "#f2d79a"], [1, "#9c7a3c"]])}</defs>
  <path d="M1.6 9.4h4.6M1 12.6h5M1.6 15.8h4.6" stroke="#7df9ff" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
  <circle cx="14.6" cy="12.6" r="7.4" fill="url(#$s)" stroke="#6a4a1a" stroke-width=".8"/>
  <path d="M14.6 12.6c0-1 1.4-1.4 2-.6.9 1.2-.2 3-1.8 3-2.4 0-3.4-2.8-1.8-4.6 2-2.2 6-1.2 6.4 2 .4 3.6-3 6.4-6.4 5.6-4-.8-5.6-5.6-3.4-9" fill="none" stroke="#6a4a1a" stroke-width="1" stroke-linecap="round"/>`);

/* ---------- 化石ボット 翼竜: つかみ取り / 追い風 / 翼竜の群れ ---------- */
const awiPtera = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-9 -1C-5-4-2-3 0 0 2-3 5-4 9-1 5-1.6 2-.6 0 2-2-.6-5-1.6-9-1z" fill="${c}" stroke="#3a2a14" stroke-width=".6" stroke-linejoin="round"/>`;
awi("bot_ptera", 1, `<defs>${SV.lin("b", 0, 13, 0, 22, [[0, "#c9935a"], [1, "#5a3618"]])}</defs><rect x="7.4" y="13.6" width="9.2" height="8" rx="1" fill="url(#$b)" stroke="#2e1a0e" stroke-width=".7"/>
  <path d="M12 2.4v6M12 8.4c-3 0-5 2.2-5.4 6.6M12 8.4c3 0 5 2.2 5.4 6.6M12 8.4v6.4" fill="none" stroke="#ffcf6a" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M6.6 15 5.6 17M17.4 15l1 2M12 14.8v2" stroke="#fff3d0" stroke-width="1.3" stroke-linecap="round"/>`);
awi("bot_ptera", 2, `<path d="M1.6 7.4h10.6c2.8 0 2.8-3.6 0-3.6M1.6 12h15c3 0 3 4 0 4M1.6 16.6h8" fill="none" stroke="#bfe9ff" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M15.6 18.6h6.4m-2.6-2.6 2.6 2.6-2.6 2.6" fill="none" stroke="#7df9ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>${awiPtera(18, 8, 0.5, "#ffcf6a")}`);
awi("bot_ptera", 3, `${awiPtera(12, 8.4, 0.95, "#ffcf6a")}${awiPtera(5.4, 16, 0.6, "#e0a850")}${awiPtera(18.6, 16.4, 0.6, "#e0a850")}
  <path d="M2.4 21.4h19.2" stroke="#bfe9ff" stroke-width=".9" stroke-dasharray="1.6 1.4" opacity=".6"/>`);

/* ---------- 化石ボット ティラノ: 狩りの昂り / 地鳴りの足音 / 暴君の咆哮 ---------- */
const AWI_FIRE = SV.lin("f", 4, 2, 20, 22, [[0, "#fff0b0"], [0.45, "#ff7a3a"], [1, "#a8201a"]]);
awi("bot_rex", 1, `<defs>${AWI_FIRE}</defs>
  <path d="M4.6 3.2c4.4 4.4 6 10 4.8 17.4.2-5.4-1.6-11-6-15.4z" fill="url(#$f)"/><path d="M10.4 2.4c4.4 4.6 6 10.4 4.6 18 .4-5.6-1.6-11.4-6-15.8z" fill="url(#$f)"/><path d="M16.2 3.2c4 4.4 5.6 10 4.4 17.2.2-5.4-1.4-10.8-5.6-15z" fill="url(#$f)"/>
  ${awiStar(19.6, 19.4, 2.4, "#fff0b0")}`);
awi("bot_rex", 2, `<path d="M1.8 21.6h20.4" stroke="#b88a54" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M12 18.6c-2.6 0-3.6-1.6-3.6-3.2 0-1.4 1.4-2.4 3.6-2.4s3.6 1 3.6 2.4c0 1.6-1 3.2-3.6 3.2z" fill="#d79a5a" stroke="#5a2e12" stroke-width=".7"/>
  <path d="M9 12.6 6.6 6.2l3.6 5.4M12 12V4.2M15 12.6l2.4-6.4-3.6 5.4" fill="#d79a5a" stroke="#d79a5a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M3.4 17.4 1.6 15.6M20.6 17.4l1.8-1.8M4.6 20 2.4 19.6M19.4 20l2.2-.4" stroke="#e8d8b2" stroke-width="1.2" stroke-linecap="round"/>`);
awi("bot_rex", 3, `<defs>${AWI_FIRE}</defs>
  <path d="M1.6 6.6 11 10.6 2.8 11.6z" fill="url(#$f)" stroke="#5a0e08" stroke-width=".6" stroke-linejoin="round"/><path d="M2.8 13.4 11 12.4 1.6 17.4z" fill="url(#$f)" stroke="#5a0e08" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M4.4 10.2l1 .9.8-.6M6.8 11.2l.8.6M4.4 13.8l1-.8.8.6" stroke="#ffffff" stroke-width=".7" fill="none"/>
  <path d="M13.6 7.4a6 6 0 0 1 0 9.2M16.6 5a9.4 9.4 0 0 1 0 14M19.6 2.8a12.6 12.6 0 0 1 0 18.4" fill="none" stroke="#ffb347" stroke-width="1.6" stroke-linecap="round"/>`);

/* ---------- 遺跡のゴーレム (data/ruins.js の GOLEM_AWK): 石の拳 / 疾風の脚 / 虹晶のファンネル ----------
   ゴーレムは装備ではないが、同じバッジで 3 段階の進化を見せる (ui/panel.js の golemEvoMeter) */
const AWI_RUIN = SV.lin("r", 3, 2, 21, 22, [[0, "#fbf6e8"], [0.4, "#e2d8bf"], [1, "#857858"]]);
awi("golem", 1, `<defs>${AWI_RUIN}</defs>
  <path d="M5.4 9.6 10 7.2l8.4 2.2c2.4.6 2.8 4 .8 5.6l-2.4 2c-1.6 1.2-3.8 1.4-5.6.4l-5.8-3.2z" fill="url(#$r)" stroke="#6e624b" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M8.6 11.2c1.6-.6 3.2-.4 4.6.6M12.6 9.2 11.8 14M15.6 10.2 14.8 15.4" fill="none" stroke="#7d7058" stroke-width=".9" stroke-linecap="round"/>
  <path d="M4.4 6.6 2 3.4M8 5.6 7.4 2M1.6 10.6l-1.2-.4" stroke="#ffd36e" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M19.2 18.4c1.8 1 3 2.4 3.4 4" fill="none" stroke="#4cb06a" stroke-width="1.4" stroke-linecap="round"/>`);
awi("golem", 2, `<defs>${SV.lin("i", 6, 4, 16, 20, [[0, "#eaf6ff"], [0.5, "#a9d6ff"], [1, "#5f86b8"]])}</defs>
  <path d="M13.4 2.6 9 11.4h4.2l-2.8 9.8 8-11.4h-4.6l1.8-7.2z" fill="url(#$i)" stroke="#6f93c0" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M7.4 6.2H1.6M6 10.4H.8M7.8 14.6H2.6" stroke="#bfe6ff" stroke-width="1.5" stroke-linecap="round" opacity=".85"/>
  <path d="M20.4 16.4c1.4 1.4 1.8 3.2 1.4 5" fill="none" stroke="#4cb06a" stroke-width="1.3" stroke-linecap="round"/>`);
awi("golem", 3, `<defs>${AWI_RUIN}${SV.rad("g", 17.6, 7.4, 6, [[0, "#ffffff", 0.9], [0.45, "#bfe6ff", 0.5], [1, "#b99aff", 0]])}</defs>
  <circle cx="11.6" cy="12" r="9.4" fill="none" stroke="#a9d6ff" stroke-width="1.3" stroke-dasharray="3.4 2.6" opacity=".8"/>
  <path d="M3.4 16.6 7.4 15l3.4 1.6-.6 3.4-4 1z" fill="url(#$r)" stroke="#6e624b" stroke-width=".8" stroke-linejoin="round"/>
  <circle cx="17.6" cy="7.4" r="5.6" fill="url(#$g)"/>
  <path d="M12.6 4.6 16.4 3l4.8 1.6.6 4.4-3.8 2.8-4.8-1.4z" fill="url(#$r)" stroke="#6e624b" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M19.4 7.4 23.4 5.6v3.8z" fill="#b99aff" stroke="#ffffff" stroke-width=".5" stroke-linejoin="round"/>
  <circle cx="17.4" cy="7.4" r="2" fill="#ffffff"/>
  ${awiStar(7.2, 18.2, 1.8, "#bfe6ff")}`);
