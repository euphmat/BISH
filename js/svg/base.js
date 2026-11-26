"use strict";
/* =========================================================
   svg/base.js - 宇宙基地の SVG アセット (キャンバスに焼いて描く: render/art.js の BASE_ART)

   座標はワールド単位 (ブロック 1 辺 = 24)。原点 = 基地の中心 = 自機が入港して止まる発着台
     base/ring   ゆっくり回る居住リング (6つのモジュールと3本のスポーク)。回るので光は中心から放射状に
     base/hub    中央のハブと発着台。光は左上から
     base/panel  太陽電池パネルの翼 (右向き1枚。左は反転して描く)
   色: 白銀の船体 + 濃紺のパネル + シアンの灯 (自機と同じ) + 発着台の警告帯 (#ffc83d)
   ========================================================= */

const BASE_RING_R = 66;   // リングの外の半径
const BASE_HUB_R = 27;    // ハブの半径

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
