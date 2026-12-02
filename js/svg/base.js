"use strict";
/* =========================================================
   svg/base.js - 宇宙基地の SVG アセット (キャンバスに焼いて描く: render/base.js)

   座標はワールド単位 (ブロック 1 辺 = 24)。原点 = 発着台の中心 = 自機が出撃し、救難で引き戻される所
   基地は横 760 × 縦 420 の、外壁に囲まれた要塞 (BASE_HALF_W / BASE_TOP / BASE_BOT)。下の壁に門があり、惑星の方を向く
     base/floor     甲板の床 (つながる1枚。並べて敷く)
     base/wall      外壁 (横向きの1区切り。上 = 外側。下の壁は上下を返し、左右の壁は回して並べる)
     base/tower     四隅の塔 (八角形・ドーム・灯)
     base/gatepost  門柱 (警告帯の輪。2本のあいだに光の帯: render/base.js)
     base/bridge    司令塔 (大水晶の台座・アンテナ・パラボラ)
     base/crystal   司令塔の大水晶 (とてつもなく硬い。武器で削れる: game/crystal.js)
     base/shard・base/glint  大水晶を削ったときのかけら・接点の光 (render/crystal-fx.js)
     base/crystal_crack  大水晶のひび (引数 k = 段 1〜6。削るほど増える) / base/crystal_broken 壊れた大水晶の根元
     base/runway    門から発着台への誘導路
     base/bay       倉庫の区画 (素材ごとに1つ。左右の翼に 3 列 × 5 段)。中に素材のアイコン (mat/<キー>) が山に積まれる (render/base.js)
     base/ring      ゆっくり回る居住リング (6つのモジュールと3本のスポーク)。回るので光は中心から放射状に
     base/hub       中央のハブと発着台。光は左上から
     base/panel     太陽電池パネルの翼 (右向き1枚。左は反転して描く)
   色: 白銀の船体 + 濃紺のパネル + シアンの灯 (自機と同じ) + 金の縁取り (#e9c46a) + 警告帯 (#ffc83d)
   ========================================================= */

const BASE_RING_R = 66;   // リングの外の半径
const BASE_HUB_R = 27;    // ハブの半径
// 基地の大きさ (原点からの距離)。外壁の外側まで。この中に入ると入港 (game/base.js の insideBase)
const BASE_HALF_W = 380, BASE_TOP = -250, BASE_BOT = 170;
const BASE_WALL = 26;     // 外壁の厚さ
const BASE_GATE = 95;     // 下の壁の門の半分の幅
// 倉庫の区画: 左右の翼に WH_COLS 列 × WH_ROWS 段。区画 j (0〜29): 0〜14 は左の翼、15〜29 は右の翼 (左から右・上から下)
const WH_COLS = 3, WH_ROWS = 5, WH_BAY_W = 70, WH_BAY_H = 62, WH_GAP = 6, WH_X = 110, WH_Y = -206;
function baseBayXY(j){
  const per = WH_COLS * WH_ROWS, w = j >= per ? 1 : 0, q = j % per;
  const x0 = w ? WH_X : -WH_X - WH_COLS * WH_BAY_W - (WH_COLS - 1) * WH_GAP;
  return [x0 + (q % WH_COLS) * (WH_BAY_W + WH_GAP), WH_Y + Math.floor(q / WH_COLS) * (WH_BAY_H + WH_GAP)];
}
// 区画の中の素材の山: WH_PILE_N 個まで。アイコンの大きさ WH_ICON (ワールド単位。素材のアイコンは 48 × 48)。数え方は render/base.js の WH_TIERS
const WH_PILE_N = 15, WH_ICON = 16;
// 山の並び (区画の中の座標。積む順): 下の段の真ん中から左右へ、段が上がるほど少なく
const WH_PILE_X = new Float32Array(WH_PILE_N), WH_PILE_Y = new Float32Array(WH_PILE_N);
{
  let k = 0;
  for (let row = 0; row < 5 && k < WH_PILE_N; row++){
    const n = 5 - row;
    // 段の中の位置 (真ん中からの距離の近い順。同じなら左から)
    const offs = Array.from({ length: n }, (_, q) => q - (n - 1) / 2).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    for (let q = 0; q < n && k < WH_PILE_N; q++, k++){
      WH_PILE_X[k] = WH_BAY_W / 2 + offs[q] * 12.4;
      WH_PILE_Y[k] = WH_BAY_H - 11 - row * 9.5;
    }
  }
}
// 正八角形のパス (M のあとに続ける座標の並び)
const baseOct = r => Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * Math.PI / 4; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; }).join(" L");

defSVG("base/ring", [-74, -74, 148, 148], () => {
  const R = BASE_RING_R, r = 53;
  let mods = "", lamps = "", spokes = "";
  for (let k = 0; k < 6; k++){
    const a = k * 60;
    // モジュール: リングに載った箱 (窓の列つき)
    mods += `<g transform="rotate(${a})">
      <rect x="${r - 3}" y="-9" width="${R - r + 7}" height="18" rx="2.5" fill="url(#$md)" stroke="#e9f3fb" stroke-width=".7"/>
      <rect x="${r + 1}" y="-5.6" width="${R - r - 1}" height="2.2" rx="1" fill="${SHIP_CYAN}" opacity=".85"/>
      <rect x="${r + 1}" y="3.4" width="${R - r - 1}" height="2.2" rx="1" fill="${SHIP_CYAN}" opacity=".85"/>
      <path d="M${r - 3} -9 V9" stroke="#5a7590" stroke-width=".8"/>
    </g>`;
    // リングの灯 (モジュールのあいだ)
    lamps += `<circle cx="${(R + r) / 2 * Math.cos((a + 30) * Math.PI / 180)}" cy="${(R + r) / 2 * Math.sin((a + 30) * Math.PI / 180)}" r="1.5" fill="${k % 2 ? "#ff4d6d" : "#57e39a"}"/>`;
  }
  for (let k = 0; k < 3; k++) spokes += `<g transform="rotate(${k * 120 + 30})"><rect x="${BASE_HUB_R - 4}" y="-2.4" width="${r - BASE_HUB_R + 6}" height="4.8" fill="url(#$sp)" stroke="#a6bfd0" stroke-width=".5"/><path d="M${BASE_HUB_R} 0 H${r}" stroke="${SHIP_CYAN}" stroke-width=".7" opacity=".7"/></g>`;
  return `<defs>
    ${SV.rad("rg", 0, 0, R, [[0.78, "#2a3746"], [0.86, "#c9d8e6"], [0.94, "#8ea4b8"], [1, "#3c4d5e"]])}
    ${SV.rad("md", 0, 0, R + 4, [[0.75, "#4c6074"], [0.88, "#eef5fb"], [1, "#7d93a8"]])}
    ${SV.lin("sp", 0, -2.4, 0, 2.4, [[0, "#c3d2df"], [0.5, "#55687b"], [1, "#1c2733"]])}
    ${SV.blur("b", 2.2)}
  </defs>
  <circle r="${(R + r) / 2}" fill="none" stroke="${SHIP_CYAN}" stroke-width="${R - r + 6}" opacity=".12" filter="url(#$b)"/>
  ${spokes}
  <circle r="${(R + r) / 2}" fill="none" stroke="url(#$rg)" stroke-width="${R - r}"/>
  <circle r="${R}" fill="none" stroke="#e9f3fb" stroke-width=".6" opacity=".8"/>
  <circle r="${r}" fill="none" stroke="#1a2531" stroke-width=".8"/>
  ${mods}${lamps}`;
}, { canvas: true });

defSVG("base/hub", [-34, -34, 68, 68], () => {
  const H = BASE_HUB_R, P = 17;   // P = 発着台の半径
  const oct = Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * Math.PI / 4; return `${(H * Math.cos(a)).toFixed(2)} ${(H * Math.sin(a)).toFixed(2)}`; }).join(" L");
  // 発着台の縁の警告帯 (黄と黒の斜め縞を円に沿って)
  let hz = "";
  for (let k = 0; k < 24; k++){
    if (k % 2) continue;
    const a0 = k / 24 * Math.PI * 2, a1 = (k + 1) / 24 * Math.PI * 2, r0 = P, r1 = P + 2.6;
    const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    hz += `M${p(r0, a0)} L${p(r1, a0 + 0.06)} L${p(r1, a1 + 0.06)} L${p(r0, a1)} Z `;
  }
  // 入港の目印: 4方向から中心へ向かう矢じり
  let guide = "";
  for (let k = 0; k < 4; k++) guide += `<path transform="rotate(${k * 90})" d="M0 -14.5 L-2.6 -11.4 M0 -14.5 L2.6 -11.4 M0 -11.6 L-2.6 -8.5 M0 -11.6 L2.6 -8.5" stroke="${SHIP_CYAN}" stroke-width="1" stroke-linecap="round" fill="none" opacity=".85"/>`;
  return `<defs>
    ${SV.lin("hb", -H, -H, H, H, [[0, "#ffffff"], [0.35, "#cbd9e6"], [0.7, "#7d93a8"], [1, "#2f3e4d"]])}
    ${SV.rad("pd", -4, -5, P * 1.5, [[0, "#22303e"], [0.7, "#0e161f"], [1, "#05090d"]])}
    ${SV.blur("b", 1.6)}
  </defs>
  <path d="M${oct} Z" fill="#000" opacity=".45" transform="translate(2.5 3.5)" filter="url(#$b)"/>
  <path d="M${oct} Z" fill="url(#$hb)" stroke="#ffffff" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M${oct} Z" fill="none" stroke="#5a7590" stroke-width=".6" transform="scale(.86)"/>
  <circle r="${P + 2.6}" fill="#1a222b"/>
  <path d="${hz}" fill="#ffc83d"/>
  <circle r="${P}" fill="url(#$pd)" stroke="#06101a" stroke-width=".8"/>
  <circle r="${P - 4}" fill="none" stroke="${SHIP_CYAN}" stroke-width=".6" stroke-dasharray="2.4 2.4" opacity=".6"/>
  ${guide}
  <circle r="2" fill="${SHIP_CYAN}" opacity=".9"/>
  <path d="M${-H * 0.62} ${-H * 0.74} A${H * 0.95} ${H * 0.95} 0 0 1 ${H * 0.4} ${-H * 0.88}" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".7"/>
  <circle cx="${-H * 0.78}" cy="${H * 0.36}" r="1.3" fill="#ff4d6d"/><circle cx="${H * 0.78}" cy="${H * 0.36}" r="1.3" fill="#57e39a"/>`;
}, { canvas: true });

defSVG("base/panel", [0, -16, 112, 32], () => {
  let cells = "";
  for (let x = 38; x < 108; x += 7) cells += `M${x} -12 V12 `;
  return `<defs>
    ${SV.lin("pn", 0, -12, 0, 12, [[0, "#3e6a90"], [0.4, "#1b3350"], [0.6, "#142a40"], [1, "#0a1524"]])}
    ${SV.lin("tr", 0, -3, 0, 3, [[0, "#c3d2df"], [0.5, "#55687b"], [1, "#1c2733"]])}
  </defs>
  <rect x="0" y="-3" width="40" height="6" fill="url(#$tr)" stroke="#a6bfd0" stroke-width=".5"/>
  <path d="M4 -3 L10 3 L16 -3 L22 3 L28 -3 L34 3" stroke="#2c3946" stroke-width=".7" fill="none"/>
  <rect x="36" y="-12.5" width="73" height="25" rx="1.2" fill="url(#$pn)" stroke="#bfe6ff" stroke-width=".6"/>
  <path d="${cells}M36 0 H109" stroke="#5f8db5" stroke-width=".45"/>
  <path d="M38 -10.5 L72 -10.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity=".35"/>
  <circle cx="109" cy="0" r="1.5" fill="${SHIP_CYAN}"/>`;
}, { canvas: true });

/* ---------- 甲板の床 (118 × 92。6 × 4 枚で壁の内側を埋める) ---------- */
defSVG("base/floor", [0, 0, 118, 92], () => {
  let rv = "";
  for (const x of [5, 54, 64, 113]) for (const y of [5, 41, 51, 87]) rv += `<circle cx="${x}" cy="${y}" r=".9" fill="#4a5e72"/>`;
  return `<defs>${SV.lin("f", 0, 0, 118, 92, [[0, "#283644"], [1, "#141d27"]])}</defs>
  <rect width="118" height="92" fill="url(#$f)"/>
  <path d="M29.5 0V92M88.5 0V92M0 23H118M0 69H118" stroke="#1b2632" stroke-width=".6"/>
  <path d="M59 0V92M0 46H118M.7 0V92M0 .7H118" stroke="#0a1016" stroke-width="1.4"/>
  <path d="M60.3 0V92M0 47.3H118M2 0V92M0 2H118" stroke="#3b4c5c" stroke-width=".5"/>
  ${rv}
  <path d="M8 10H48M68 56H108" stroke="#ffffff" stroke-width="1" opacity=".05"/>`;
}, { canvas: true });

/* ---------- 外壁 (95 × 26。y = 0 が外側): 胸壁・金の縁取り・シアンの灯の帯 ---------- */
defSVG("base/wall", [0, 0, 95, 26], () => {
  let mer = "", rv = "";
  for (let k = 0; k < 4; k++) mer += `<rect x="${(3.4 + k * 23.75).toFixed(2)}" y="1" width="16.9" height="6.4" rx=".8" fill="url(#$m)" stroke="#2c3a48" stroke-width=".6"/>`;
  for (let k = 0; k < 8; k++) rv += `<circle cx="${(6 + k * 11.9).toFixed(1)}" cy="22.9" r=".8" fill="#8ea4b8"/>`;
  return `<defs>
    ${SV.lin("w", 0, 0, 0, 26, [[0, "#e6eef6"], [0.2, "#9fb3c5"], [0.55, "#56697d"], [1, "#1b2530"]])}
    ${SV.lin("m", 0, 1, 0, 7.4, [[0, "#ffffff"], [0.6, "#c3d2df"], [1, "#7d93a8"]])}
    ${SV.blur("g", 1.4)}
  </defs>
  <rect width="95" height="26" fill="url(#$w)"/>
  ${mer}
  <rect y="9" width="95" height="10.5" fill="#1f2b37"/>
  <path d="M23.75 9V19.5M47.5 9V19.5M71.25 9V19.5" stroke="#0e151d" stroke-width=".9"/>
  <path d="M0 9.4H95M0 19.1H95" stroke="#e9c46a" stroke-width=".7"/>
  <rect x="4" y="12.6" width="87" height="3.2" rx="1.6" fill="${SHIP_CYAN}" opacity=".55" filter="url(#$g)"/>
  <rect x="5" y="13.5" width="85" height="1.4" rx=".7" fill="#dffcff"/>
  <path d="M0 21H95" stroke="#0e151d" stroke-width="1"/>
  ${rv}
  <path d="M0 .5H95" stroke="#ffffff" stroke-width=".8" opacity=".7"/>`;
}, { canvas: true });

/* ---------- 四隅の塔: 八角形の土台・金の縁取り・灯の輪・ドーム (頂の灯の点滅は render/base.js) ---------- */
defSVG("base/tower", [-42, -42, 84, 84], () => {
  let lamps = "";
  for (let k = 0; k < 8; k++){ const a = k * Math.PI / 4; lamps += `<circle cx="${(29 * Math.cos(a)).toFixed(2)}" cy="${(29 * Math.sin(a)).toFixed(2)}" r="1.3" fill="${SHIP_CYAN}"/>`; }
  return `<defs>
    ${SV.lin("b", -34, -34, 34, 34, [[0, "#f4f8fc"], [0.35, "#b4c5d5"], [0.7, "#5d7186"], [1, "#253240"]])}
    ${SV.rad("d", -7, -9, 24, [[0, "#ffffff"], [0.35, "#c9d8e6"], [0.8, "#4c6074"], [1, "#1b2530"]])}
    ${SV.blur("s", 2.4)}
  </defs>
  <path d="M${baseOct(35)} Z" fill="#000" opacity=".5" transform="translate(3 4)" filter="url(#$s)"/>
  <path d="M${baseOct(35)} Z" fill="url(#$b)" stroke="#ffffff" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M${baseOct(31.5)} Z" fill="none" stroke="#e9c46a" stroke-width="1"/>
  <path d="M${baseOct(26)} Z" fill="#1b2530" stroke="#0e151d" stroke-width=".8"/>
  ${lamps}
  <circle r="19" fill="url(#$d)" stroke="#2c3a48" stroke-width=".8"/>
  <circle r="12.5" fill="none" stroke="#2c3a48" stroke-width=".6" opacity=".6"/>
  <path d="M-12 -9 A15 15 0 0 1 4 -15" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".8"/>
  <circle r="3.4" fill="#2c3a48"/>`;
}, { canvas: true });

/* ---------- 門柱: 警告帯の輪と、光の帯を出す発振器 ---------- */
defSVG("base/gatepost", [-24, -24, 48, 48], () => {
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  let hz = "";
  for (let k = 0; k < 16; k += 2){ const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2; hz += `M${p(14, a0)} L${p(19, a0 + 0.1)} L${p(19, a1 + 0.1)} L${p(14, a1)} Z `; }
  return `<defs>
    ${SV.lin("b", -20, -20, 20, 20, [[0, "#e6eef6"], [0.5, "#6d8296"], [1, "#1f2b37"]])}
    ${SV.rad("e", -2, -2, 10, [[0, "#ffffff"], [0.4, SHIP_CYAN], [1, "#0b3a48"]])}
    ${SV.blur("s", 2)}
  </defs>
  <circle r="20" fill="#000" opacity=".45" transform="translate(2.5 3.5)" filter="url(#$s)"/>
  <circle r="20" fill="url(#$b)" stroke="#ffffff" stroke-width=".8"/>
  <circle r="19" fill="#1a222b"/>
  <path d="${hz}" fill="#ffc83d"/>
  <circle r="14" fill="#2c3a48" stroke="#0e151d" stroke-width=".8"/>
  <circle r="9" fill="url(#$e)"/>
  <path d="M-9 -15.5 A18 18 0 0 1 9 -15.5" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".6"/>`;
}, { canvas: true });

/* ---------- 司令塔: 金の縁取りの船体・大水晶の台座 (くぼみ)・パラボラ・アンテナ (アンテナの灯は render/base.js) ----------
   台座の真ん中 (0, 2) = 大水晶の中心 (data/station.js の CRYSTAL_DY。大水晶は base/crystal を render/base.js が重ねる) */
defSVG("base/bridge", [-86, -46, 172, 92], `<defs>
    ${SV.lin("h", -70, -40, 70, 40, [[0, "#f4f8fc"], [0.4, "#a9bccd"], [0.75, "#56697d"], [1, "#1f2b37"]])}
    ${SV.rad("g", 0, 4, 40, [[0, "#3a2a66"], [0.55, "#1a1233"], [1, "#07050f"]])}
    ${SV.rad("dish", -63, -17, 13, [[0, "#ffffff"], [0.6, "#a9bccd"], [1, "#3c4d5e"]])}
    ${SV.blur("s", 3)}
  </defs>
  <path d="M-78 18 L-58 -38 H58 L78 18 L56 40 H-56 Z" fill="#000" opacity=".5" transform="translate(4 5)" filter="url(#$s)"/>
  <path d="M-78 18 L-58 -38 H58 L78 18 L56 40 H-56 Z" fill="url(#$h)" stroke="#ffffff" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M-70 16 L-53 -31 H53 L70 16 L50 34 H-50 Z" fill="none" stroke="#e9c46a" stroke-width="1"/>
  <ellipse cx="0" cy="2" rx="42" ry="24" fill="#0e151d"/>
  <ellipse cx="0" cy="2" rx="39" ry="21.5" fill="url(#$g)" stroke="${SHIP_CYAN}" stroke-width=".8"/>
  <ellipse cx="0" cy="2" rx="33" ry="17" fill="none" stroke="#6d4fc4" stroke-width=".7" stroke-dasharray="3 2.4" opacity=".7"/>
  <circle cx="-60" cy="-14" r="11" fill="url(#$dish)" stroke="#2c3a48" stroke-width=".7"/>
  <path d="M-60 -14 L-52 -22" stroke="#2c3a48" stroke-width="1.2"/><circle cx="-52" cy="-22" r="1.6" fill="#ffd60a"/>
  <path d="M60 -30 V2 M54 -24 H66 M56 -16 H64" stroke="#c3d2df" stroke-width="1.2"/>
  <path d="M-46 34 H46" stroke="${SHIP_CYAN}" stroke-width="1.4" stroke-dasharray="4 3" opacity=".8"/>`, { canvas: true });

/* ---------- 誘導路: 門から発着台へ向かう矢じりと、縁の灯 ---------- */
defSVG("base/runway", [-36, -50, 72, 100], () => {
  let ch = "", dots = "";
  for (let k = 0; k < 4; k++){
    const y = -34 + k * 22;
    ch += `<path d="M-20 ${y + 10} L0 ${y} L20 ${y + 10} L20 ${y + 16} L0 ${y + 6} L-20 ${y + 16} Z" fill="${k % 2 ? "#ffc83d" : SHIP_CYAN}" opacity="${(0.9 - k * 0.12).toFixed(2)}"/>`;
  }
  for (let k = 0; k < 7; k++){ const y = (-44 + k * 14.5).toFixed(1); dots += `<circle cx="-30" cy="${y}" r="1.4" fill="${SHIP_CYAN}"/><circle cx="30" cy="${y}" r="1.4" fill="${SHIP_CYAN}"/>`; }
  return `<rect x="-34" y="-50" width="68" height="100" rx="3" fill="#0b1117" opacity=".7"/>
  <path d="M-34 -50V50M34 -50V50" stroke="#e9c46a" stroke-width=".8"/>${ch}${dots}`;
}, { canvas: true });

/* ---------- 倉庫の区画 (70 × 62): くぼんだ床・素材の山の置き場・四隅の印・素材の札の台 ---------- */
defSVG("base/bay", [0, 0, 70, 62], `<defs>${SV.lin("f", 0, 3, 0, 59, [[0, "#0a1016"], [1, "#18232e"]])}</defs>
  <rect x=".5" y=".5" width="69" height="61" rx="3" fill="#2c3a48" stroke="#5a7590" stroke-width=".8"/>
  <rect x="3" y="3" width="64" height="56" rx="2" fill="url(#$f)"/>
  <path d="M3 3H67M3 3V59" stroke="#000" stroke-width="1.6" opacity=".55"/>
  <path d="M3.6 58.4H67M66.4 3V58.4" stroke="#4a5e72" stroke-width=".8"/>
  <path d="M24.5 4V58M45.5 4V58M4 22.2H66M4 39.7H66" stroke="#1f2c38" stroke-width=".6"/>
  <path d="M5 12V5H12M58 5H65V12M65 50V57H58M12 57H5V50" stroke="#ffc83d" stroke-width="1.2" fill="none" opacity=".75"/>
  <circle cx="9.5" cy="9.5" r="7" fill="#05090d" stroke="#5a7590" stroke-width=".6"/>
  <path d="M1.5 1.4H68.5" stroke="#ffffff" stroke-width=".6" opacity=".5"/>`, { canvas: true });

/* ---------- 司令塔の大水晶: 台座から生えた水晶の群れ (真ん中の大きな柱 + まわりの小さな柱)。原点 = 台座の真ん中 ----------
   色は素材の水晶 (data/materials.js の crystal = #b99aff) に合わせる。光は左上から: 左の面が明るく、右の面が暗い。頂の小さな面がいちばん明るい */
// 水晶の柱 1 本: 根元の真ん中 (cx, by)・幅 w・高さ h・頂の傾き t。面ごとに塗る
function crystalPrism(cx, by, w, h, t){
  const f = n => n.toFixed(1), sh = by - h * 0.72, ty = by - h, mx = cx + w * 0.08;
  const BL = `${f(cx - w / 2)} ${f(by)}`, LS = `${f(cx - w / 2 + t)} ${f(sh)}`, TP = `${f(cx + t)} ${f(ty)}`,
    RS = `${f(cx + w / 2 + t)} ${f(sh)}`, BR = `${f(cx + w / 2)} ${f(by)}`, M0 = `${f(mx)} ${f(by)}`, M1 = `${f(mx + t)} ${f(sh)}`;
  return `<path d="M${BL} L${LS} L${M1} L${M0} Z" fill="url(#$l)"/>
    <path d="M${M0} L${M1} L${RS} L${BR} Z" fill="url(#$r)"/>
    <path d="M${LS} L${TP} L${M1} Z" fill="#f7f1ff"/>
    <path d="M${M1} L${TP} L${RS} Z" fill="#a98cf0"/>
    <path d="M${BL} L${LS} L${TP} L${RS} L${BR}" fill="none" stroke="#4a2f96" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M${M0} L${M1} L${TP}" fill="none" stroke="#e8dcff" stroke-width=".5" opacity=".8"/>
    <path d="M${f(cx - w / 2 + 2 + t * 0.2)} ${f(by - h * 0.12)} L${f(cx - w / 2 + 2 + t * 0.85)} ${f(sh + 2)}" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`;
}
// 柱の並び (奥から): [cx, 根元の y, 幅, 高さ, 傾き]
const CRYSTAL_PRISMS = [[-26, 15, 15, 32, -6], [27, 15, 17, 36, 7], [-12, 10, 17, 48, -3], [4, 20, 30, 62, 1], [19, 22, 10, 18, 3], [-35, 21, 9, 15, -4]];
defSVG("base/crystal", [-48, -48, 96, 76], () => `<defs>
    ${SV.lin("l", -20, -40, 10, 20, [[0, "#efe6ff"], [0.45, "#c3a9ff"], [1, "#7a5ad6"]])}
    ${SV.lin("r", 0, -40, 20, 20, [[0, "#9b7ef0"], [0.55, "#5f40b8"], [1, "#2c1a66"]])}
    ${SV.rad("gl", 0, 4, 40, [[0, "#d9c8ff"], [0.5, "#8f6cff"], [1, "#8f6cff", 0]])}
    ${SV.blur("b", 4)}
  </defs>
  <ellipse cx="0" cy="4" rx="40" ry="24" fill="url(#$gl)" opacity=".75" filter="url(#$b)"/>
  ${CRYSTAL_PRISMS.map(p => crystalPrism(...p)).join("")}
  <ellipse cx="0" cy="22" rx="30" ry="4" fill="#07050f" opacity=".45" filter="url(#$b)"/>`, { canvas: true });

// 大水晶のひび: k 本 (1〜6)。削った割合で増える (data/station.js の CRYSTAL_CRACKS)。暗い溝に、明るい縁
const CRYSTAL_CRACK_PATHS = [
  "M4 -30 L1 -22 L5 -15 L2 -8",
  "M-8 -4 L-3 2 L-6 9 L-1 15",
  "M12 -18 L8 -10 L13 -2 L9 6 L12 12",
  "M-14 -30 L-10 -22 L-15 -14 L-12 -6 M1 -22 L-4 -19",
  "M26 -12 L22 -4 L27 3 L24 10 M-26 -6 L-22 2 L-25 8",
  "M5 -15 L11 -12 L14 -16 M2 -8 L-3 -4 L-1 2 M9 6 L4 10 L6 18 M-12 -6 L-18 -2",
];
defSVG("base/crystal_crack", [-48, -48, 96, 76], (a) => {
  const d = CRYSTAL_CRACK_PATHS.slice(0, Math.max(1, Math.min(CRYSTAL_CRACK_PATHS.length, (a && a.k) || CRYSTAL_CRACK_PATHS.length))).join(" ");
  return `<path d="${d}" fill="none" stroke="#1f1047" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${d}" fill="none" stroke="#fbf7ff" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round" transform="translate(-.5 -.5)"/>`;
}, { canvas: true });

// 大水晶のかけら: 形 k (0〜2)。原点が中心。光は左上から (左の面が明るい)
const SHARD_PATHS = [["M-4 1 L0 -6 L0 5 Z", "M0 -6 L3.5 0 L0 5 Z"], ["M-3 -3 L1 -4.5 L0 4 Z", "M1 -4.5 L4 1 L0 4 Z"], ["M-2 2 L-1 -7 L0.5 7 Z", "M-1 -7 L2 -1 L0.5 7 Z"]];
defSVG("base/shard", [-8, -8, 16, 16], (a) => {
  const [l, r] = SHARD_PATHS[(a && a.k) || 0];
  return `<defs>${SV.lin("l", -4, -6, 2, 6, [[0, "#ffffff"], [1, "#c3a9ff"]])}${SV.rad("g", 0, 0, 8, [[0, "#b99aff", 0.55], [1, "#8f6cff", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/>
  <path d="${l}" fill="url(#$l)"/><path d="${r}" fill="#8a68e6"/>`;
}, { canvas: true });
// 削れた接点の光: 十字の星 (加算で重ねる)
defSVG("base/glint", [-32, -32, 64, 64], `<defs>${SV.rad("g", 0, 0, 22, [[0, "#ffffff"], [0.25, "#d9c8ff", 0.75], [1, "#8f6cff", 0]])}</defs>
  <circle r="22" fill="url(#$g)" opacity=".8"/>
  <path d="M0 -31 L2 -2 L31 0 L2 2 L0 31 L-2 2 L-31 0 L-2 -2 Z" fill="#f4eeff"/>
  <path d="M0 -14 L2 -2 L14 0 L2 2 L0 14 L-2 2 L-14 0 L-2 -2 Z" fill="#ffffff" transform="rotate(45)"/>`, { canvas: true });

// 壊れた大水晶: 台座に残った、折れた柱の根元と光
defSVG("base/crystal_broken", [-48, -48, 96, 76], `<defs>
    ${SV.lin("l", -20, -10, 10, 20, [[0, "#e3d6ff"], [1, "#6d4fc4"]])}
    ${SV.rad("gl", 0, 10, 34, [[0, "#c9b2ff"], [1, "#8f6cff", 0]])}
    ${SV.blur("b", 4)}
  </defs>
  <ellipse cx="0" cy="8" rx="34" ry="16" fill="url(#$gl)" opacity=".6" filter="url(#$b)"/>
  <path d="M-22 18 L-21 6 L-17 9 L-14 2 L-11 18 Z M-6 20 L-6 4 L-1 8 L3 -2 L6 6 L10 20 Z M15 19 L16 9 L20 12 L24 19 Z" fill="url(#$l)" stroke="#4a2f96" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M-4 18 L-4 7 M17 17 L18 11" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".6"/>`, { canvas: true });
