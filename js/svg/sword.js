"use strict";
/* =========================================================
   svg/sword.js - 秘宝 (激レア武器) と激レア鉱石・レアな雲の絵
   (ユーザーの指示: 全部ちがう武器にする・鉱石ブロックの絵もこだわる・序盤の雲にもレアな雲)

     sword/<キー>  秘宝の絵。+x が切っ先 (撃つ向き)、原点 = 握り (宝珠・盾などは まんなか)。キャンバス (render/sword.js が焼く) と DOM の両方
     ore/<キー>    激レア鉱石 (レアな雲) のブロックの絵 (32x32 = ブロック 1 つ)。ブロックの上に重ねる (render/sword.js の drawOres)
     ui/sword      秘宝の枠のアイコン (24x24。装備画面の札・倉庫のタブ・素材の画面のタブ)
   - 40 個とも別の絵 (弓・太鼓・傘・扇・槍・斧・戦槌・鞭・大鎌・錨・竪琴・大盾・砂時計・大砲 …)。キーと名前・数字は data/sword.js
     (このファイルは data より先に読まれるので、キーごとの絵だけをここに書く。色は data/sword.js の col と合わせてある)
   - 鉱石は 出る所ごとの岩 (浅い層 = 茶の岩 / 深い層 = 灰色の岩 / 地底 = 黒紫の玄武岩) に、その秘宝の鉱物を埋めた 1 枚。
     岩の面取り・ひび・粒と、鉱物の光る縁取りで「ふつうのブロックではない」と分かるように。レアな雲は ふわふわの雲のブロックに色と模様
   - 描き方のきまり: 光は左上から・面は上が明るく下が暗い・輪郭は暗い線・上の縁につや
   ========================================================= */

// 輪郭の線
const swInk = (c, w) => `stroke="${c}" stroke-width="${w || 0.9}" stroke-linejoin="round" stroke-linecap="round"`;
// まわりの光 (秘宝の色)
const swAura = (cx, cy, rx, ry, rgb, a) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#$au)" opacity="${a || 1}"/>`;
const swAuraDef = rgb => SV.radBox("au", [[0, `rgb(${rgb})`, 0.42], [0.55, `rgb(${rgb})`, 0.14], [1, `rgb(${rgb})`, 0]]);
// 4 方向のきらめき
const swTwinkle = (x, y, r, c, a) => `<path d="M${x} ${nf(y - r)}L${nf(x + r * 0.22)} ${nf(y - r * 0.22)}L${nf(x + r)} ${y}L${nf(x + r * 0.22)} ${nf(y + r * 0.22)}L${x} ${nf(y + r)}L${nf(x - r * 0.22)} ${nf(y + r * 0.22)}L${nf(x - r)} ${y}L${nf(x - r * 0.22)} ${nf(y - r * 0.22)}Z" fill="${c || "#ffffff"}" opacity="${a || 0.95}"/>`;
// 星形 (n 個の角)
const swStar = (cx, cy, r0, r1, n, a0) => { let d = ""; for (let k = 0; k < n * 2; k++) d += (k ? "L" : "M") + npt((a0 || -90) + k * 180 / n, k % 2 ? r1 : r0, cx, cy); return d + "Z"; };
// 2 次ベジェの点
const swQ = (t, a, b, c) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
// 3 次ベジェの点
const swC = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
// 柄 (x0〜x1。巻いた革と石突き)
const swGrip = (x0, x1, w, col, band, ink) => `<rect x="${x0}" y="${-w / 2}" width="${x1 - x0}" height="${w}" rx="${w / 2.4}" fill="${col}" ${swInk(ink, 0.6)}/>`
  + (() => { let d = ""; for (let x = x0 + 1.4; x < x1 - 0.8; x += 2) d += `M${nf(x)} ${nf(-w / 2 + 0.2)}L${nf(x + 1.2)} ${nf(w / 2 - 0.2)}`; return `<path d="${d}" stroke="${band}" stroke-width=".55" opacity=".75"/>`; })();

/* ---------- 秘宝の絵 (キー → [viewBox, 本文]) ---------- */
const SW_ART = {
  /* ----- 空のレアな雲 ----- */
  rainbow: [[-10, -19, 40, 38], () => `<defs>${swAuraDef("255,170,230")}
      ${SV.lin("rb", 0, -16, 0, 16, [[0, "#ff5a6a"], [0.18, "#ffa04a"], [0.34, "#ffe45a"], [0.5, "#6ae07a"], [0.66, "#5ac8ff"], [0.82, "#7a7aff"], [1, "#c46aff"]])}
      ${SV.lin("ah", 24, -2, 24, 2, [[0, "#ffffff"], [1, "#ffb8e8"]])}</defs>
    ${swAura(10, 0, 20, 18)}
    <path d="M0 -16C-1.6 -8 -4 -2.4 -4.4 0C-4 2.4 -1.6 8 0 16" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".9"/>
    <path d="M3 0C10 -4 9 -12 0 -16.4M3 0C10 4 9 12 0 16.4" fill="none" ${swInk("#4a2a6a", 4.6)}/>
    <path d="M3 0C10 -4 9 -12 0 -16.4M3 0C10 4 9 12 0 16.4" fill="none" stroke="url(#$rb)" stroke-width="3" stroke-linecap="round"/>
    <path d="M5.6 -3.6C7.6 -7 7 -10.6 2.2 -14" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".75"/>
    <rect x="1.4" y="-3" width="3.6" height="6" rx="1.4" fill="#fff4fa" ${swInk("#4a2a6a", 0.7)}/>
    <path d="M-5 0H24" ${swInk("#4a2a6a", 2)}/><path d="M-5 0H24" stroke="#ffffff" stroke-width="1"/>
    <path d="M23.4 -2.6L29 0L23.4 2.6Z" fill="url(#$ah)" ${swInk("#4a2a6a", 0.7)}/>
    <path d="M-6 0L-2.4 -2.8L0 -2.6L-2.4 0L0 2.6L-2.4 2.8Z" fill="#ff9ad8" ${swInk("#4a2a6a", 0.6)}/>
    ${[[0, -17.6, 2.6], [-2.4, -16.2, 2], [2.4, -16.4, 2], [0, 17.6, 2.6], [-2.4, 16.2, 2], [2.4, 16.4, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" ${swInk("#8a6aa8", 0.5)}/>`).join("")}
    ${swTwinkle(26, -9, 2.6)}${swTwinkle(16, 11, 1.8, "#fff2a8")}`],

  thunder: [[-16, -16, 32, 32], () => `<defs>${swAuraDef("255,226,110")}
      ${SV.rad("hd", -3, -4, 12, [[0, "#fff8e8"], [0.6, "#f4dca0"], [1, "#c89a4a"]])}
      ${SV.lin("rim", 0, -11, 0, 11, [[0, "#ff8a6a"], [0.5, "#d8342a"], [1, "#6a1010"]])}</defs>
    ${swAura(0, 0, 16, 16)}
    <path d="M-13 -9C-14.4 -12 -10.6 -14.6 -8 -12.6C-7 -15.4 -2 -15.4 -1.4 -12.4C1.4 -13.6 3.4 -11 2 -9Z" fill="#5a5470" ${swInk("#1c1a2a", 0.7)}/>
    <circle cx="0" cy="0" r="11" fill="url(#$rim)" ${swInk("#2a0808", 1)}/>
    ${(() => { let s = ""; for (let k = 0; k < 12; k++) s += `<circle cx="${npt(k * 30, 10, 0, 0).split(" ")[0]}" cy="${npt(k * 30, 10, 0, 0).split(" ")[1]}" r=".9" fill="#ffe27a" ${swInk("#5a3a08", 0.35)}/>`; return s; })()}
    <circle cx="0" cy="0" r="8.2" fill="url(#$hd)" ${swInk("#5a3a10", 0.7)}/>
    ${[0, 120, 240].map(a => `<g transform="rotate(${a})"><circle cx="0" cy="-3.2" r="1.9" fill="#2a1a3a"/><path d="M1.8 -3.4C3.4 -1.4 2.8 1.4 0.6 2.6" fill="none" stroke="#2a1a3a" stroke-width="1.3" stroke-linecap="round"/></g>`).join("")}
    <path d="M11 -6L15 -9.4L13.2 -5.4L16.4 -6.4L12.2 -1.2L13.4 -4.6L10.6 -3.8Z" fill="#ffe95a" ${swInk("#5a4a08", 0.5)}/>
    <path d="M-12 7L-15.4 10.4L-13 9.6L-14.4 13.4L-10.6 8.6L-12.8 9.2L-11 6.4Z" fill="#ffe95a" ${swInk("#5a4a08", 0.5)}/>
    ${SV.shine("M-5.6 -5.4A7.4 7.4 0 0 1 2 -7.6", 1.1, 0.8)}`],

  rain: [[-16, -17, 42, 34], () => `<defs>${swAuraDef("130,190,255")}
      ${SV.lin("cp", 6, -14, 20, 14, [[0, "#9ad4ff"], [0.5, "#4a7ad8"], [1, "#22306e"]])}</defs>
    ${swAura(10, 0, 18, 16)}
    <path d="M-12 0C-15.4 0 -15.4 5.4 -12 5.4" fill="none" ${swInk("#3a2410", 1.8)}/>
    <path d="M-12 0H22" ${swInk("#2a1a10", 1.9)}/><path d="M-12 0H22" stroke="#c8a070" stroke-width=".9"/>
    <path d="M6 -14Q20.4 -13 20.6 0Q20.4 13 6 14Q9.2 9.6 6 4.6Q9.2 0 6 -4.6Q9.2 -9.6 6 -14Z" fill="url(#$cp)" ${swInk("#141c40", 0.9)}/>
    <path d="M20.4 0L6 -14M20.4 0L6 -4.6M20.4 0L6 4.6M20.4 0L6 14" stroke="#c8e4ff" stroke-width=".5" opacity=".8"/>
    <path d="M8.6 -11.2Q16.4 -10.2 18 -2.6" fill="none" stroke="#ffffff" stroke-width=".9" opacity=".7"/>
    <circle cx="22" cy="0" r="1.2" fill="#e8d8b0" ${swInk("#3a2410", 0.5)}/>
    ${[[24.4, -7], [23.6, 6.4], [21.8, -12.6]].map(([x, y]) => `<path d="M${x} ${y - 2.2}C${x + 1.6} ${y} ${x + 1.4} ${y + 1.6} ${x} ${y + 1.6}C${x - 1.4} ${y + 1.6} ${x - 1.6} ${y} ${x} ${y - 2.2}Z" fill="#9ad8ff" ${swInk("#1a3a6a", 0.45)}/>`).join("")}
    ${[[-2, -12], [1, -9], [-6, -10.4]].map(([x, y]) => `<path d="M${x} ${y}l1.6 -2.4" stroke="#9ad8ff" stroke-width=".8" stroke-linecap="round" opacity=".8"/>`).join("")}`],

  whirl: [[-5, -22, 32, 44], () => `<defs>${swAuraDef("140,240,200")}
      ${SV.lin("pp", 0, -20, 20, 20, [[0, "#d8fff0"], [0.45, "#6ad8b0"], [1, "#1f6a52"]])}</defs>
    ${swAura(10, 0, 16, 20)}
    <path d="M${npt(-62, 6)}L${npt(-62, 20)}A20 20 0 0 1 ${npt(62, 20)}L${npt(62, 6)}A6 6 0 0 0 ${npt(-62, 6)}Z" fill="url(#$pp)" ${swInk("#0e3a2c", 1)}/>
    ${(() => { let d = ""; for (let k = 0; k <= 8; k++){ const a = -62 + k * 15.5; d += `M${npt(a, 1.5)}L${npt(a, 20)}`; } return `<path d="${d}" stroke="#0e3a2c" stroke-width=".55" opacity=".7"/>`; })()}
    <path d="M${npt(-62, 20)}A20 20 0 0 1 ${npt(62, 20)}" fill="none" stroke="#f0fff8" stroke-width="1" opacity=".8"/>
    <path d="M12.6 0.4C12.6 -3 16.4 -3.6 17 -0.6C17.4 1.6 15 3 13.6 1.6M9 -8C11.6 -12 16.6 -10 15.6 -6.6M9.4 8.4C12 12 16.4 10.4 15.8 7" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>
    <path d="M${npt(-62, 2)}L${npt(-62, 6.5)}M${npt(62, 2)}L${npt(62, 6.5)}" ${swInk("#4a2a10", 1.8)}/>
    <circle cx="0" cy="0" r="2" fill="#ffd66a" ${swInk("#5a3a08", 0.6)}/>
    <path d="M-1 1.4L-3 7" stroke="#e05a5a" stroke-width=".9"/><circle cx="-3.2" cy="8" r="1.3" fill="#e05a5a" ${swInk("#4a0a0a", 0.4)}/>`],

  cotton: [[-16, -12, 52, 24], () => `<defs>${swAuraDef("255,190,220")}
      ${SV.lin("st", 0, -1.6, 0, 1.6, [[0, "#e8c8a0"], [1, "#8a5a32"]])}
      ${SV.rad("cl", 21, -4, 10, [[0, "#ffffff"], [0.6, "#ffe0ee"], [1, "#ffb0d0"]])}</defs>
    ${swAura(20, 0, 16, 11)}
    <path d="M-14 -1.2L18 -1.6L18 1.6L-14 1.2Z" fill="url(#$st)" ${swInk("#3a2410", 0.6)}/>
    <path d="M-10 -1.3L-7 1.3M-4 -1.4L-1 1.4M2 -1.5L5 1.5M8 -1.5L11 1.5" stroke="#ff8ac0" stroke-width="1.1" opacity=".9"/>
    ${[[21.6, -3, 4.6], [26.6, 0, 4.2], [23.4, 3.4, 4], [18.8, 1.2, 3.4], [27.8, -4, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 0.8}" fill="#a04878"/>`).join("")}
    ${[[21.6, -3, 4.6], [26.6, 0, 4.2], [23.4, 3.4, 4], [18.8, 1.2, 3.4], [27.8, -4, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$cl)"/>`).join("")}
    ${SV.shine("M18.6 -4.6A4.2 4.2 0 0 1 23 -7", 1, 0.9)}
    ${swTwinkle(31, -8, 2.2, "#ffe8f4")}${swTwinkle(14, -6, 1.4)}`],

  dawn: [[-14, -14, 38, 28], () => `<defs>${swAuraDef("255,170,90")}
      ${SV.lin("fr", 2, -10, 18, 10, [[0, "#fff2b0"], [0.5, "#e8a83a"], [1, "#7a4a10"]])}
      ${SV.lin("sky", 0, -7.5, 0, 7.5, [[0, "#6a3a9a"], [0.45, "#ff6a8a"], [0.75, "#ffb04a"], [1, "#ffe48a"]])}</defs>
    ${swAura(10, 0, 16, 14)}
    ${swGrip(-12, 0, 2.8, "#c8902a", "#7a4a10", "#4a2a08")}
    <circle cx="-12.4" cy="0" r="1.6" fill="#ff6a4a" ${swInk("#4a1a08", 0.5)}/>
    ${(() => { let d = ""; for (let k = 0; k < 12; k++){ const a = k * 30; d += `M${npt(a - 7, 9.4, 10, 0)}L${npt(a, 12.6, 10, 0)}L${npt(a + 7, 9.4, 10, 0)}Z`; } return `<path d="${d}" fill="#ffd66a" ${swInk("#7a4a10", 0.5)}/>`; })()}
    <circle cx="10" cy="0" r="9.6" fill="url(#$fr)" ${swInk("#4a2a08", 0.9)}/>
    <circle cx="10" cy="0" r="7.5" fill="url(#$sky)" ${swInk("#4a2a08", 0.6)}/>
    <path d="M4.6 4.6A5.4 5.4 0 0 1 15.4 4.6Z" fill="#fff0a0"/>
    <path d="M4 1.4H8.4M11 2H16M5.4 -1.6H9" stroke="#ffd0e0" stroke-width=".7" stroke-linecap="round" opacity=".9"/>
    ${SV.shine("M5.2 -4.6A6.2 6.2 0 0 1 10 -6.6", 1.1, 0.8)}`],

  stardust: [[-14, -13, 44, 26], () => `<defs>${swAuraDef("255,236,150")}
      ${SV.lin("wd", 0, -1.4, 0, 1.4, [[0, "#5a6ad8"], [1, "#141a4a"]])}
      ${SV.lin("sr", 14, -7, 24, 7, [[0, "#fffbe0"], [0.5, "#ffd84a"], [1, "#d8901a"]])}</defs>
    ${swAura(18, 0, 14, 12)}
    <path d="M-12 -1L13 -1.4L13 1.4L-12 1Z" fill="url(#$wd)" ${swInk("#0a0e2a", 0.6)}/>
    <path d="M-8 -1.2V1.2M-4 -1.2V1.2M9 -1.3V1.3" stroke="#ffd84a" stroke-width="1"/>
    <path d="${swStar(19, 0, 7.6, 3.2, 5, 0)}" fill="url(#$sr)" ${swInk("#5a3a08", 0.8)}/>
    <path d="${swStar(19, 0, 3.6, 1.6, 5, 0)}" fill="#fffbe6" opacity=".8"/>
    <path d="M13 0C10 -3 6 -2.6 3 -5M13 0C10 3 6 3.4 2 5.4" fill="none" stroke="#8a9aff" stroke-width=".7" opacity=".8"/>
    ${swTwinkle(26.4, -8.6, 2.4, "#fff8c0")}${swTwinkle(27.6, 7.4, 1.6)}${swTwinkle(10, -8, 1.4, "#c8d0ff")}
    <circle cx="5" cy="-6.6" r=".8" fill="#fff8c0"/><circle cx="7" cy="6.6" r=".6" fill="#ffffff"/>`],

  hail: [[-14, -13, 30, 26], () => `<defs>${swAuraDef("200,235,255")}
      ${SV.lin("wf", 0, -9, 0, 9, [[0, "#d8a870"], [1, "#6a4020"]])}
      ${SV.rad("hs", 0, -1, 3.4, [[0, "#ffffff"], [0.6, "#d8f0ff"], [1, "#8ac0e8"]])}</defs>
    ${swAura(4, 0, 13, 12)}
    ${swGrip(-12, -0.6, 3, "#5a7aa8", "#c8e4ff", "#1a2a4a")}
    <path d="M-1 0L8 -8.6M-1 0L8 8.6" fill="none" ${swInk("#3a2410", 3.6)}/>
    <path d="M-1 0L8 -8.6M-1 0L8 8.6" fill="none" stroke="url(#$wf)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M8 -8.6L1.6 -1.4M8 8.6L1.6 1.4" stroke="#8ad0ff" stroke-width=".9"/>
    <path d="M1.8 -2.2C0 -2.2 -0.6 2.2 1.8 2.2" fill="#8a5a32" ${swInk("#3a2410", 0.5)}/>
    <circle cx="3.4" cy="0" r="2.6" fill="url(#$hs)" ${swInk("#2a4a6a", 0.6)}/>
    <path d="M2.4 -1L3.4 0L2.6 1M3.4 0H4.8" stroke="#6aa8d8" stroke-width=".4" fill="none"/>
    <path d="M8 -11.4L9.2 -8.6L8 -7.4L6.8 -8.6ZM8 11.4L9.2 8.6L8 7.4L6.8 8.6Z" fill="#e8f8ff" ${swInk("#2a4a6a", 0.45)}/>
    ${swTwinkle(12, -3, 1.6)}${swTwinkle(11, 5, 1.1, "#d8f0ff")}`],

  scale: [[-14, -14, 28, 28], () => `<defs>${swAuraDef("190,220,255")}
      ${SV.lin("dk", -10, -10, 10, 10, [[0, "#ffffff"], [0.5, "#b8d0f4"], [1, "#4a5f9a"]])}</defs>
    ${swAura(0, 0, 14, 14)}
    <path d="${(() => { let d = ""; for (let k = 0; k < 16; k++) d += (k ? "L" : "M") + npt(k * 22.5 - 6, k % 2 ? 11 : 13); return d + "Z"; })()}" fill="url(#$dk)" ${swInk("#1c2a4a", 0.9)}/>
    ${[6.4, 8.4, 10.2].map((r, j) => { let d = ""; const n = 10 + j * 4; for (let k = 0; k < n; k++){ const a = k * 360 / n + j * 9; d += `M${npt(a - 180 / n, r)}A${nf(r * Math.PI / n)} ${nf(r * Math.PI / n)} 0 0 0 ${npt(a + 180 / n, r)}`; } return `<path d="${d}" fill="none" stroke="#5a78b0" stroke-width=".5" opacity=".75"/>`; }).join("")}
    <circle cx="0" cy="0" r="4.8" fill="#1c2440" ${swInk("#0a1020", 0.8)}/>
    <path d="M-4.6 0H4.6" ${swInk("#e8f0ff", 1.6)}/>
    ${SV.shine("M-8 -6A10 10 0 0 1 2 -10.2", 1.1, 0.85)}`],

  plume: [[-14, -14, 44, 28], () => `<defs>${swAuraDef("255,210,170")}
      ${SV.lin("fe", -11, -3, -2, 3, [[0, "#ffd0a0"], [0.5, "#ff9ac8"], [1, "#9a7aff"]])}
      ${SV.lin("tp", 21, -1.6, 21, 1.6, [[0, "#ffffff"], [1, "#9aa4c0"]])}</defs>
    ${swAura(8, 0, 20, 13)}
    ${[-16, 0, 16].map(a => `<g transform="rotate(${a} -10 0)">
      <path d="M-10 0H21" ${swInk("#3a2a5a", 1.6)}/><path d="M-10 0H21" stroke="#f4e8ff" stroke-width=".7"/>
      <path d="M21 -1.6L26 0L21 1.6Z" fill="url(#$tp)" ${swInk("#2a2a3a", 0.5)}/>
      <path d="M-12 0C-9 -4.4 -4 -4.4 -1 -0.4C-4 -1.6 -8 -1.4 -12 0ZM-12 0C-9 4.4 -4 4.4 -1 0.4C-4 1.6 -8 1.4 -12 0Z" fill="url(#$fe)" ${swInk("#4a2a5a", 0.5)}/>
      <path d="M-10 -0.2L-3 -1.2M-10 0.2L-3 1.2" stroke="#ffffff" stroke-width=".35" opacity=".8"/></g>`).join("")}
    ${swTwinkle(28, -9, 1.8, "#ffe8d0")}`],

  /* ----- 浅い層 ----- */
  icespear: [[-24, -10, 72, 20], () => `<defs>${swAuraDef("140,225,255")}
      ${SV.lin("sh", 0, -1.3, 0, 1.3, [[0, "#8ac0f0"], [1, "#1a3a6a"]])}
      ${SV.lin("ib", 26, -5, 30, 6, [[0, "#ffffff"], [0.45, "#a8ecff"], [1, "#2a7ac0"]])}</defs>
    ${swAura(30, 0, 22, 9)}
    <path d="M-22 -1.1L26 -1.3L26 1.3L-22 1.1Z" fill="url(#$sh)" ${swInk("#0a1a3a", 0.6)}/>
    <path d="M-16 -1.2V1.2M-10 -1.2V1.2M14 -1.3V1.3M19 -1.3V1.3" stroke="#e8f8ff" stroke-width=".9"/>
    <path d="M-22 -1.1L-25 0L-22 1.1Z" fill="#c8ecff" ${swInk("#0a1a3a", 0.5)}/>
    <path d="M23 -1.4L21 -5.6L25 -2ZM23 1.4L21 5.6L25 2ZM25.6 -1.6L25 -7.2L27.6 -2ZM25.6 1.6L25 7.2L27.6 2Z" fill="#e8fbff" ${swInk("#1a4a7a", 0.45)}/>
    <path d="M26 -3L36 -5.6L46 0L36 5.6L26 3Z" fill="url(#$ib)" ${swInk("#0f3a6a", 0.8)}/>
    <path d="M26 0H46M36 -5.6L31 0L36 5.6M36 -5.6L41 0L36 5.6" fill="none" stroke="#ffffff" stroke-width=".5" opacity=".85"/>
    <path d="M28 -2.4L35.6 -4.6" stroke="#ffffff" stroke-width=".9" opacity=".9"/>
    ${swTwinkle(44, -5, 2.2)}${swTwinkle(32, 6, 1.3, "#d8f6ff")}`],

  fireaxe: [[-16, -19, 44, 34], () => `<defs>${swAuraDef("255,130,60")}
      ${SV.lin("hd", 0, -1.6, 0, 1.6, [[0, "#8a5a32"], [1, "#3a2010"]])}
      ${SV.lin("bl", 10, -2, 22, -14, [[0, "#5a5a6a"], [0.45, "#c8c8d0"], [0.7, "#ffb04a"], [1, "#ff4a1a"]])}
      ${SV.lin("fl", 0, -18, 0, -6, [[0, "#fff6a0"], [0.5, "#ffa03a"], [1, "#e0300a"]])}</defs>
    ${swAura(12, -4, 18, 15)}
    <path d="M-14 -1.4L16 -1.6L16 1.6L-14 1.4Z" fill="url(#$hd)" ${swInk("#1a0a04", 0.6)}/>
    <path d="M-11 -1.4V1.4M-9 -1.4V1.4M4 -1.5V1.5" stroke="#c8a070" stroke-width=".8"/>
    <path d="M14 -15C16.6 -17.6 18.6 -16 18.2 -13.4C20.6 -16.4 23.6 -15 22.6 -11.6C24.8 -12.8 26 -10 24.4 -8.4" fill="url(#$fl)" ${swInk("#7a1a04", 0.5)}/>
    <path d="M10 -2.6L10 -6C12 -12 17 -15 22.4 -15.6C20.8 -9.4 21.2 -3.4 24.6 1.6C19.2 1 15.2 3.2 12.6 5.6L12 2.6Z" fill="url(#$bl)" ${swInk("#2a0a04", 0.9)}/>
    <path d="M21.8 -14.6C20.4 -8.8 20.8 -3.2 23.6 1" fill="none" stroke="#fff0a0" stroke-width=".9" opacity=".9"/>
    <path d="M12.2 -5.4C14 -9.6 16.6 -12 19.6 -13" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".7"/>
    <rect x="8.4" y="-3.4" width="3.8" height="6.8" rx="1" fill="#4a4a58" ${swInk("#1a0a04", 0.6)}/>
    <circle cx="10.3" cy="0" r=".9" fill="#ff6a2a"/>`],

  maul: [[-16, -14, 48, 28], () => `<defs>${swAuraDef("220,180,120")}
      ${SV.lin("hd", 0, -1.8, 0, 1.8, [[0, "#9a6a3a"], [1, "#3a2410"]])}
      ${SV.lin("st", 16, -10, 30, 10, [[0, "#d8c4a0"], [0.5, "#a08260"], [1, "#4a3420"]])}</defs>
    ${swAura(20, 0, 16, 13)}
    ${swGrip(-14, 4, 3.6, "#6a4a2a", "#c8a070", "#1a0e04")}
    <path d="M4 -1.6L17 -1.6L17 1.6L4 1.6Z" fill="url(#$hd)" ${swInk("#1a0e04", 0.6)}/>
    <rect x="16" y="-10.4" width="14" height="20.8" rx="2.4" fill="url(#$st)" ${swInk("#2a1a0a", 1)}/>
    <path d="M16.4 -4.6C20 -5.6 25 -3.6 29.6 -5M16.4 2.6C21 1.6 24 4 29.6 2.4M16.4 7C20 6 24 8 29.6 6.6" fill="none" stroke="#6a4a2a" stroke-width=".7" opacity=".8"/>
    <path d="M22 -10.4L23.4 -6L21.4 -3.2M26 10.4L25 6.4L27 4" fill="none" stroke="#2a1a0a" stroke-width=".6"/>
    <rect x="15.4" y="-11" width="2.4" height="22" rx="1" fill="#c8964a" ${swInk("#3a2208", 0.6)}/>
    <rect x="28.2" y="-11" width="2.4" height="22" rx="1" fill="#c8964a" ${swInk("#3a2208", 0.6)}/>
    <path d="M17.6 -10.6C18.6 -13 21 -12 21.4 -10.6C22.2 -12.6 25.4 -12.6 25.6 -10.6" fill="#6ac84a" ${swInk("#1a4a0a", 0.5)}/>
    ${SV.shine("M18.4 -8.4H25.6", 1, 0.6)}
    <path d="M23 -2.4L24.4 0L23 2.4L21.6 0Z" fill="#ffd27a" opacity=".85"/>`],

  trident: [[-24, -12, 68, 24], () => `<defs>${swAuraDef("90,200,240")}
      ${SV.lin("sf", 0, -1.3, 0, 1.3, [[0, "#6ad8e8"], [1, "#0f4a6e"]])}
      ${SV.lin("pr", 26, -8, 40, 8, [[0, "#eafcff"], [0.5, "#6ad8f0"], [1, "#0f5a8a"]])}</defs>
    ${swAura(30, 0, 18, 11)}
    <path d="M-22 -1.1L27 -1.3L27 1.3L-22 1.1Z" fill="url(#$sf)" ${swInk("#062a40", 0.6)}/>
    <path d="M-18 -1.2V1.2M-14 -1.2V1.2M18 -1.3V1.3" stroke="#ffe08a" stroke-width=".9"/>
    <ellipse cx="22" cy="0" rx="1.6" ry="4" fill="none" stroke="#c8f4ff" stroke-width=".7" opacity=".85"/>
    <path d="M26 -2.4C28 -2.4 28.4 -7.4 31 -7.6L38 -7.6L33 -6.2C31.4 -5.6 31 -3 30.6 -1.4L31 1.4C31 3 31.4 5.6 33 6.2L38 7.6L31 7.6C28.4 7.4 28 2.4 26 2.4Z" fill="url(#$pr)" ${swInk("#062a40", 0.8)}/>
    <path d="M29 -1.6L36 -1.8L42 0L36 1.8L29 1.6Z" fill="url(#$pr)" ${swInk("#062a40", 0.8)}/>
    <path d="M30 0H41" stroke="#ffffff" stroke-width=".6" opacity=".9"/>
    <circle cx="27" cy="0" r="1.6" fill="#f4f0ff" ${swInk("#2a3a5a", 0.5)}/>
    <path d="M20 -5C23 -9 27 -9 28 -11M19 5C22 9 27 9 28 11" fill="none" stroke="#9aeaff" stroke-width=".7" opacity=".7"/>
    ${swTwinkle(40, -6, 1.7)}`],

  whip: [[-14, -14, 52, 28], () => {
    const P = [0, 0, 10, -11, 18, 11, 30, 0], Q = [30, 0, 34, -4, 37, -6, 36, -10];
    let th = "";
    for (let k = 1; k < 10; k++){ const t = k / 10, x = swC(t, P[0], P[2], P[4], P[6]), y = swC(t, P[1], P[3], P[5], P[7]); th += `M${nf(x - 0.9)} ${nf(y)}L${nf(x)} ${nf(y - 2.6 + (k % 2) * 5.2)}L${nf(x + 0.9)} ${nf(y)}Z`; }
    return `<defs>${swAuraDef("150,230,110")}</defs>
    ${swAura(16, 0, 20, 13)}
    ${swGrip(-12, 0, 3.2, "#6a3a1a", "#c89060", "#1a0a04")}
    <circle cx="-12.6" cy="0" r="1.8" fill="#c8964a" ${swInk("#3a2208", 0.5)}/>
    <path d="M0 0C10 -11 18 11 30 0C34 -4 37 -6 36 -10" fill="none" ${swInk("#1a3a08", 3.2)}/>
    <path d="M0 0C10 -11 18 11 30 0C34 -4 37 -6 36 -10" fill="none" stroke="#7cc84a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M0 -0.6C10 -11.4 18 10.4 30 -0.6" fill="none" stroke="#d8ffb0" stroke-width=".5" opacity=".7"/>
    <path d="${th}" fill="#c8e88a" ${swInk("#1a3a08", 0.4)}/>
    <path d="M36 -10C33.6 -12.6 35 -15 37.4 -13.6C38.4 -16 41.4 -14.6 40 -12.2C42 -11 40.4 -8.4 38.2 -9.4Z" fill="#ff7aa8" ${swInk("#5a0a2a", 0.5)}/>
    <path d="M20 4C22 6 24 6.6 25 5.4C23.4 4.2 21.6 3.8 20 4Z" fill="#6ab83a" ${swInk("#1a3a08", 0.4)}/>`;
  }],

  scythe: [[-20, -24, 50, 30], () => `<defs>${swAuraDef("240,200,110")}
      ${SV.lin("sf", 0, -1.4, 0, 1.4, [[0, "#c8a06a"], [1, "#5a3a14"]])}
      ${SV.lin("bl", 14, -2, 4, -22, [[0, "#8a6a2a"], [0.4, "#e8c66a"], [1, "#fff6c8"]])}</defs>
    ${swAura(6, -6, 22, 16)}
    <path d="M-18 -1.1L21 -1.4L21 1.4L-18 1.1Z" fill="url(#$sf)" ${swInk("#2a1a08", 0.6)}/>
    <path d="M-12 -1.2L-11 1.2M-10 -1.2L-9 1.2M-8 -1.2L-7 1.2" stroke="#3a2208" stroke-width=".6"/>
    <path d="M20 -1C22.4 -10.6 14 -19.6 -2 -21.4C8.4 -15.6 13.4 -8.6 15.6 -1.6Z" fill="url(#$bl)" ${swInk("#4a3008", 0.9)}/>
    <path d="M-0.4 -20.6C9 -16 13.8 -9.4 15.8 -2.6" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".85"/>
    ${[[8, -12], [11, -7], [5, -15], [12.6, -10.6], [9.6, -4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".55" fill="#7a5a1a" opacity=".8"/>`).join("")}
    <rect x="18" y="-2.6" width="4.4" height="5.2" rx="1.2" fill="#8a6a3a" ${swInk("#2a1a08", 0.6)}/>
    ${[[-6, -16], [-9, -12.6], [-4, -11], [-12, -15]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${0.5 + (k % 2) * 0.3}" fill="#e8c66a" opacity=".8"/>`).join("")}`],

  gauntlet: [[-14, -12, 32, 24], () => `<defs>${swAuraDef("255,190,110")}
      ${SV.lin("cu", 0, -7, 0, 7, [[0, "#ffd0a0"], [0.45, "#e08a4a"], [1, "#6a2a0a"]])}</defs>
    ${swAura(4, 0, 15, 12)}
    <path d="M-12 -6.4L-1 -5.6L-1 5.6L-12 6.4Z" fill="url(#$cu)" ${swInk("#3a1404", 0.9)}/>
    <path d="M-9 -6L-9 6M-5 -5.8L-5 5.8" stroke="#5a2208" stroke-width=".6"/>
    ${[[-10.6, -4], [-10.6, 4], [-3, -4], [-3, 4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7" fill="#ffe0b0" ${swInk("#3a1404", 0.3)}/>`).join("")}
    <rect x="-1.4" y="-6.6" width="11.6" height="13.2" rx="4" fill="url(#$cu)" ${swInk("#3a1404", 0.9)}/>
    ${[-4.8, -1.6, 1.6, 4.8].map(y => `<rect x="8.4" y="${y - 1.5}" width="3.8" height="3" rx="1.2" fill="#ffb878" ${swInk("#3a1404", 0.55)}/>`).join("")}
    <path d="M1 -6.6C1 -9 6 -9 6.6 -6.6" fill="#e08a4a" ${swInk("#3a1404", 0.6)}/>
    ${SV.shine("M0.6 -4.6C2 -5.8 5 -5.8 7 -4.8", 0.9, 0.8)}
    <path d="M13 -8L15.6 -5.4L14 -5L16.4 -1.6L12.6 -4.6L14.2 -4.8Z" fill="#ffe95a" ${swInk("#5a4a08", 0.4)}/>
    <path d="M13.4 8L16 5.6L14.6 5.2L16.8 2.4L12.8 4.8L14.4 5.2Z" fill="#ffe95a" ${swInk("#5a4a08", 0.4)}/>
    <path d="M-6 -8.6L-3.6 -10.4M2 9L4.4 10.6" stroke="#ffe95a" stroke-width=".7" stroke-linecap="round"/>`],

  dart: [[-18, -9, 52, 18], () => `<defs>${swAuraDef("190,240,80")}
      ${SV.lin("bb", 0, -1.8, 0, 1.8, [[0, "#c8e08a"], [0.5, "#7aa83a"], [1, "#2a4a10"]])}</defs>
    ${swAura(12, 0, 22, 7)}
    <path d="M-16 -1.8L26 -1.8L26 1.8L-16 1.8Z" fill="url(#$bb)" ${swInk("#14240a", 0.7)}/>
    ${[-10, -2, 6, 14, 22].map(x => `<path d="M${x} -2V2" stroke="#3a5a1a" stroke-width="1.1"/><path d="M${x - 0.6} -1.6V1.6" stroke="#e8f8c0" stroke-width=".4" opacity=".8"/>`).join("")}
    <rect x="-17.6" y="-2.4" width="3.4" height="4.8" rx="1.2" fill="#6a4a2a" ${swInk("#1a0e04", 0.6)}/>
    <path d="M26 -0.4H31.6L33.6 0L31.6 0.4H26Z" fill="#d8e0ea" ${swInk("#2a2a3a", 0.4)}/>
    <path d="M31 0.2C31.6 1.6 31.4 2.6 30.8 3C30.2 2.6 30.2 1.6 31 0.2Z" fill="#b4e83a" ${swInk("#2a4a08", 0.3)}/>
    <circle cx="30.8" cy="5" r=".8" fill="#b4e83a"/>
    <path d="M4 2L5.6 5.6L7.6 2" fill="none" stroke="#8a6a3a" stroke-width=".5"/>
    <path d="M5.6 5.6L4.4 8L6.8 8Z" fill="#f0fff0" ${swInk("#3a4a2a", 0.35)}/>
    ${SV.shine("M-12 -1H24", 0.6, 0.6)}`],

  pendulum: [[-5, -16, 44, 32], () => `<defs>${swAuraDef("255,190,80")}
      ${SV.lin("am", 24, -12, 34, 12, [[0, "#fff2b0"], [0.45, "#ffb43a"], [1, "#8a3e08"]])}</defs>
    ${swAura(26, 0, 14, 15)}
    <circle cx="0" cy="0" r="2.8" fill="none" ${swInk("#5a3a08", 2.2)}/><circle cx="0" cy="0" r="2.8" fill="none" stroke="#e8c66a" stroke-width="1.2"/>
    ${[4, 8, 12, 16, 20].map((x, k) => k % 2 ? `<rect x="${x - 1.8}" y="-0.6" width="3.6" height="1.2" rx=".6" fill="#c8a04a" ${swInk("#3a2208", 0.4)}/>` : `<ellipse cx="${x}" cy="0" rx="2" ry="1.3" fill="none" stroke="#3a2208" stroke-width="1.3"/><ellipse cx="${x}" cy="0" rx="2" ry="1.3" fill="none" stroke="#e8c66a" stroke-width=".6"/>`).join("")}
    <path d="M22 -1.6H25.4V1.6H22Z" fill="#c8964a" ${swInk("#3a2208", 0.5)}/>
    <path d="M25 -13C34.6 -11 36.6 11 25 13C29.6 6.4 29.6 -6.4 25 -13Z" fill="url(#$am)" ${swInk("#4a2004", 0.9)}/>
    <path d="M26.6 -10.4C31.6 -7.6 32.6 -1 32 3" fill="none" stroke="#fff6d0" stroke-width=".8" opacity=".85"/>
    <circle cx="28.4" cy="0" r="2.2" fill="#ffe08a" ${swInk("#5a2a04", 0.5)}/>
    <path d="M27.8 -0.4L29.4 -1.6M27.8 0.4L29.4 1.6M28.4 -0.8V0.8" stroke="#5a2a04" stroke-width=".35"/>`],

  shuriken: [[-13, -13, 26, 26], () => `<defs>${swAuraDef("180,240,215")}
      ${SV.lin("sk", -10, -10, 10, 10, [[0, "#ffffff"], [0.5, "#b0e8d0"], [1, "#2a6a52"]])}</defs>
    ${swAura(0, 0, 13, 13)}
    <path d="M-1.4 -9.6A10 10 0 0 1 9.2 -2.6M1.4 9.6A10 10 0 0 1 -9.2 2.6" fill="none" stroke="#c8fff0" stroke-width=".9" stroke-linecap="round" opacity=".8"/>
    <g transform="rotate(18)"><path d="${(() => { let d = ""; for (let k = 0; k < 8; k++) d += (k ? "L" : "M") + npt(k * 45 - 90, k % 2 ? 3.2 : 11.4); return d + "Z"; })()}" fill="url(#$sk)" ${swInk("#14342a", 0.9)}/>
    <path d="M0 -11.4L0 11.4M-11.4 0L11.4 0" stroke="#ffffff" stroke-width=".45" opacity=".7"/></g>
    <circle cx="0" cy="0" r="2" fill="#14342a" ${swInk("#e8fff8", 0.6)}/>`],

  /* ----- 深い層 ----- */
  magmablade: [[-15, -11, 72, 22], () => `<defs>${swAuraDef("255,110,40")}
      ${SV.lin("ob", 0, -7, 0, 7, [[0, "#5a4a5a"], [0.5, "#2a1a24"], [1, "#0a0408"]])}
      ${SV.lin("mg", 0, -3, 0, 3, [[0, "#fff4a0"], [0.5, "#ff8a1a"], [1, "#c8200a"]])}</defs>
    ${swAura(30, 0, 30, 10)}
    ${swGrip(-12, 0, 3, "#2a1418", "#c8200a", "#0a0404")}
    <circle cx="-12.6" cy="0" r="2" fill="#ff6a1a" ${swInk("#2a0804", 0.6)}/>
    <path d="M0 -2L3 -8.4L4.6 -2.4L4.6 2.4L3 8.4L0 2Z" fill="#3a2a34" ${swInk("#0a0408", 0.7)}/>
    <path d="M4 -6.2L46 -6.6L55 0L46 6.6L4 6.2Z" fill="url(#$ob)" ${swInk("#0a0204", 1)}/>
    <path d="M6 -2.4L46 -2.6L50.6 0L46 2.6L6 2.4Z" fill="url(#$mg)"/>
    <path d="M12 -2.4L13.6 -5.4M20 2.6L22 5.6M28 -2.6L29 -5.8M36 2.6L38.4 5.4M43 -2.6L44.4 -5" stroke="#ff8a1a" stroke-width=".8"/>
    <path d="M8 -0.6H48" stroke="#fffbe0" stroke-width=".6" opacity=".9"/>
    <path d="M5 -5.6L45 -6" stroke="#8a7a8a" stroke-width=".6" opacity=".8"/>`],

  thunderstaff: [[-18, -14, 54, 28], () => `<defs>${swAuraDef("200,150,255")}
      ${SV.lin("sf", 0, -1.4, 0, 1.4, [[0, "#8a5ad8"], [1, "#1c0a3a"]])}
      ${SV.rad("ob", 27, -1, 5, [[0, "#ffffff"], [0.5, "#e0c8ff"], [1, "#8a4af0"]])}</defs>
    ${swAura(24, 0, 16, 13)}
    <path d="M-16 -1.2L19 -1.4L19 1.4L-16 1.2Z" fill="url(#$sf)" ${swInk("#0a0418", 0.6)}/>
    <path d="M-12 -1.3V1.3M-8 -1.3V1.3M12 -1.4V1.4M15 -1.4V1.4" stroke="#ffd84a" stroke-width=".9"/>
    <path d="M18 0C20 -2 21 -7.6 25 -8.6C29 -9.4 32 -6.6 32.4 -4M18 0C20 2 21 7.6 25 8.6C29 9.4 32 6.6 32.4 4" fill="none" ${swInk("#1c0a3a", 2.6)}/>
    <path d="M18 0C20 -2 21 -7.6 25 -8.6C29 -9.4 32 -6.6 32.4 -4M18 0C20 2 21 7.6 25 8.6C29 9.4 32 6.6 32.4 4" fill="none" stroke="#ffd84a" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="27" cy="0" r="4.4" fill="url(#$ob)" ${swInk("#3a1478", 0.7)}/>
    <path d="M26 -2.6L28 -0.4L26.4 0L28.2 2.6" fill="none" stroke="#ffe95a" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M32.4 -4L35 -1.6L33.6 -1.2L36 1.6M31 5.4L34.4 8.6" fill="none" stroke="#ffe95a" stroke-width=".8" stroke-linecap="round"/>
    ${swTwinkle(34, -8, 1.8, "#f0e0ff")}`],

  anchor: [[-17, -16, 38, 32], () => `<defs>${swAuraDef("160,120,255")}
      ${SV.lin("mt", 0, -10, 0, 10, [[0, "#c8b8f0"], [0.5, "#6a5aa8"], [1, "#1c0f3a"]])}</defs>
    ${swAura(2, 0, 18, 16)}
    <ellipse cx="2" cy="0" rx="16" ry="5" fill="none" stroke="#b89aff" stroke-width=".6" opacity=".6" transform="rotate(-18 2 0)"/>
    <circle cx="-12.4" cy="0" r="3" fill="none" ${swInk("#0a0418", 2.4)}/><circle cx="-12.4" cy="0" r="3" fill="none" stroke="#a89ad8" stroke-width="1.2"/>
    <path d="M-9.4 0H15" ${swInk("#0a0418", 3.4)}/><path d="M-9.4 0H15" stroke="url(#$mt)" stroke-width="2"/>
    <path d="M-6 -6.4V6.4" ${swInk("#0a0418", 2.8)}/><path d="M-6 -6.4V6.4" stroke="#8a7ac8" stroke-width="1.5"/>
    <circle cx="-6" cy="-7" r="1.3" fill="#c8b8f0" ${swInk("#0a0418", 0.5)}/><circle cx="-6" cy="7" r="1.3" fill="#c8b8f0" ${swInk("#0a0418", 0.5)}/>
    <path d="M15 0C15 7 10 11 3 10.6M15 0C15 -7 10 -11 3 -10.6" fill="none" ${swInk("#0a0418", 3.4)}/>
    <path d="M15 0C15 7 10 11 3 10.6M15 0C15 -7 10 -11 3 -10.6" fill="none" stroke="url(#$mt)" stroke-width="2" stroke-linecap="round"/>
    <path d="M1 -13L6 -11L2.4 -8.2ZM1 13L6 11L2.4 8.2ZM15 -1.6L19 0L15 1.6Z" fill="#b8a8f0" ${swInk("#0a0418", 0.6)}/>
    <circle cx="4" cy="0" r="1.6" fill="#e0d0ff" ${swInk("#3a1a7a", 0.4)}/>`],

  crossbow: [[-16, -16, 50, 32], () => `<defs>${swAuraDef("220,210,255")}
      ${SV.lin("wd", 0, -2, 0, 3, [[0, "#b08a6a"], [1, "#4a2a1a"]])}
      ${SV.lin("cr", 6, -14, 12, 14, [[0, "#ffffff"], [0.5, "#d8c8ff"], [1, "#6a5aa8"]])}</defs>
    ${swAura(12, 0, 22, 15)}
    <path d="M-14 -1.8L13 -1.4L13 1.6L-4 2L-6 6L-9 6L-8 2.2L-14 2.6Z" fill="url(#$wd)" ${swInk("#1a0e08", 0.7)}/>
    <path d="M6 -14C10.6 -11 12 -5 10.6 -1.4L8.6 -1.4C9.4 -5 8 -10 4.4 -12.6ZM6 14C10.6 11 12 5 10.6 1.4L8.6 1.4C9.4 5 8 10 4.4 12.6Z" fill="url(#$cr)" ${swInk("#3a2a6a", 0.7)}/>
    <path d="M6.4 -12.6L9.6 -5M6.4 12.6L9.6 5" stroke="#ffffff" stroke-width=".5" opacity=".9"/>
    <path d="M5 -13.4L-1 0L5 13.4" fill="none" stroke="#e8e0ff" stroke-width=".6"/>
    <path d="M-1 0H27" ${swInk("#2a1a3a", 1.6)}/><path d="M-1 0H27" stroke="#d8d0f0" stroke-width=".7"/>
    <path d="M26 -2.4L32 0L26 2.4L27.4 0Z" fill="url(#$cr)" ${swInk("#3a2a6a", 0.6)}/>
    <path d="M-1 0L1.6 -2M-1 0L1.6 2" stroke="#9a8ad8" stroke-width=".8"/>
    ${swTwinkle(31, -5, 1.6)}${swTwinkle(11, -15, 1.2, "#e8e0ff")}`],

  kusari: [[-20, -16, 38, 30], () => {
    let links = "";
    for (let k = 0; k < 7; k++){ const t = k / 6; links += `<ellipse cx="${nf(-6 - 9 * t)}" cy="${nf(swQ(t, 0, 1, 9))}" rx="1.4" ry=".9" transform="rotate(${k * 30} ${nf(-6 - 9 * t)} ${nf(swQ(t, 0, 1, 9))})" fill="none" ${swInk("#2a2f38", 1.1)}/>`; }
    return `<defs>${swAuraDef("210,220,235")}
      ${SV.lin("bl", 4, -1, -4, -12, [[0, "#6a7a8a"], [0.5, "#dce4ee"], [1, "#ffffff"]])}</defs>
    ${swAura(0, -2, 17, 14)}
    ${links}
    <circle cx="-15.4" cy="9.6" r="2.8" fill="#5a606a" ${swInk("#14161c", 0.8)}/>${SV.shine("M-16.8 8.2A1.6 1.6 0 0 1 -15 7.4", 0.7, 0.8)}
    ${swGrip(-6, 6, 2.8, "#6a4a2a", "#c8a070", "#1a0e04")}
    <path d="M5 -1.2C9.6 -9.4 2 -14 -7 -12.4C0 -10.6 3 -6.4 2.8 -1.2Z" fill="url(#$bl)" ${swInk("#1a1e26", 0.8)}/>
    <path d="M-5.6 -12.4C1 -11 5 -6.6 4 -1.6" fill="none" stroke="#ffffff" stroke-width=".6" opacity=".9"/>
    <rect x="4.6" y="-1.8" width="2.4" height="3.6" rx=".8" fill="#a8b0ba" ${swInk("#1a1e26", 0.5)}/>`;
  }],

  harp: [[-15, -16, 36, 32], () => `<defs>${swAuraDef("130,240,220")}
      ${SV.lin("fr", -10, -14, 10, 14, [[0, "#f0fffc"], [0.5, "#6ad8c8"], [1, "#1a5a52"]])}</defs>
    ${swAura(2, 0, 16, 15)}
    <path d="M-8 -3C-11 -10 -3 -15 4 -13C8 -12 10 -12.4 11 -14M-8 3C-11 10 -3 15 4 13C8 12 10 12.4 11 14" fill="none" ${swInk("#0a2a26", 3.2)}/>
    <path d="M-8 -3C-11 -10 -3 -15 4 -13C8 -12 10 -12.4 11 -14M-8 3C-11 10 -3 15 4 13C8 12 10 12.4 11 14" fill="none" stroke="url(#$fr)" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M9 -12.6V12.6" ${swInk("#0a2a26", 2.4)}/><path d="M9 -12.6V12.6" stroke="#e8c66a" stroke-width="1.2"/>
    <rect x="-12" y="-4" width="5.4" height="8" rx="2" fill="#e8c66a" ${swInk("#4a3008", 0.7)}/>
    ${[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map(y => `<path d="M-6.6 ${nf(y * 0.5)}L9 ${y}" stroke="#ffffff" stroke-width=".45" opacity=".9"/>`).join("")}
    <path d="M13 -5A7 7 0 0 1 13 5M16 -7.6A10 10 0 0 1 16 7.6" fill="none" stroke="#9affe8" stroke-width=".8" stroke-linecap="round" opacity=".85"/>
    <circle cx="-9.4" cy="0" r="1.3" fill="#6ad8c8" ${swInk("#0a2a26", 0.4)}/>`],

  shield: [[-13, -16, 26, 32], () => `<defs>${swAuraDef("220,240,255")}
      ${SV.lin("mr", -10, -12, 10, 12, [[0, "#ffffff"], [0.35, "#d8ecfa"], [0.65, "#8aa8c8"], [1, "#3a5068"]])}
      ${SV.lin("rm", 0, -13, 0, 14, [[0, "#ffffff"], [1, "#6a7a8a"]])}</defs>
    ${swAura(0, 0, 14, 16)}
    <path d="M-10.6 -12.6L10.6 -12.6L10.6 0C10.6 7.4 4.4 11.4 0 14.6C-4.4 11.4 -10.6 7.4 -10.6 0Z" fill="url(#$rm)" ${swInk("#1a2a3a", 1)}/>
    <path d="M-8.6 -10.6L8.6 -10.6L8.6 0C8.6 6 3.6 9.4 0 12C-3.6 9.4 -8.6 6 -8.6 0Z" fill="url(#$mr)" ${swInk("#3a5068", 0.6)}/>
    <path d="M-8.6 -3L-2 -10.6L2.6 -10.6L-8.6 2.4ZM-4 9L8.6 -5L8.6 -2.4L-1.4 10.6Z" fill="#ffffff" opacity=".45"/>
    <path d="M0 -7L2.4 -2.4L0 3L-2.4 -2.4Z" fill="#9ad8ff" ${swInk("#1a3a5a", 0.6)}/>
    ${[[-9.6, -11.6], [9.6, -11.6], [0, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".8" fill="#e8f0f8" ${swInk("#1a2a3a", 0.35)}/>`).join("")}`],

  flask: [[-12, -12, 32, 24], () => `<defs>${swAuraDef("170,255,90")}
      ${SV.lin("lq", 0, -1, 0, 8.5, [[0, "#d8ff6a"], [0.6, "#7ad82a"], [1, "#2a6a0a"]])}
      ${SV.rad("gl", -4, -4, 10, [[0, "#ffffff", 0.5], [1, "#c8f0ff", 0.12]])}</defs>
    ${swAura(0, 0, 14, 12)}
    <rect x="5.4" y="-2.6" width="8.6" height="5.2" rx="1" fill="url(#$gl)" ${swInk("#2a4a3a", 0.7)}/>
    <rect x="13.2" y="-3" width="3.8" height="6" rx="1" fill="#a87a4a" ${swInk("#3a2210", 0.6)}/>
    <circle cx="-1" cy="0" r="8.6" fill="url(#$gl)"/>
    <path d="M-9.44 -1A8.5 8.5 0 0 0 7.44 -1Z" fill="url(#$lq)"/>
    <circle cx="-1" cy="0" r="8.6" fill="none" ${swInk("#2a4a3a", 0.8)}/>
    <path d="M-9.4 -1C-6 -2 -3 0 0 -1.2C3 -2.2 5 -0.6 7.4 -1" fill="none" stroke="#f0ffb0" stroke-width=".6"/>
    ${[[-4, 3, 1.2], [1, 5, 0.9], [3, 1.6, 0.7], [-2, 6, 0.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f0ffc0" opacity=".85"/>`).join("")}
    ${SV.shine("M-6.4 -4.6A6.6 6.6 0 0 1 -2 -7.2", 1.1, 0.85)}
    <path d="M17 -1.6C19 -3 20.4 -2 19.6 -0.4" fill="none" stroke="#b4ff5a" stroke-width=".8" opacity=".8"/>`],

  twinblade: [[-17, -17, 34, 34], () => {
    const one = (c0, c1, ink) => `<rect x="-10" y="-1.3" width="6.4" height="2.6" rx="1" fill="#3a3a48" ${swInk(ink, 0.5)}/>
      <rect x="-4" y="-3.6" width="2" height="7.2" rx=".8" fill="${c1}" ${swInk(ink, 0.5)}/>
      <path d="M-2 -1.6L13 -1.4L16 0L13 1.4L-2 1.6Z" fill="${c0}" ${swInk(ink, 0.7)}/>
      <path d="M0 -0.2H14" stroke="#ffffff" stroke-width=".5" opacity=".9"/>
      <circle cx="-10.6" cy="0" r="1.2" fill="${c1}" ${swInk(ink, 0.4)}/>`;
    return `<defs>${swAuraDef("255,140,170")}
      ${SV.lin("ra", 0, -1.6, 0, 1.6, [[0, "#ffe0e4"], [0.5, "#ff7a8a"], [1, "#8a1a2a"]])}
      ${SV.lin("ba", 0, -1.6, 0, 1.6, [[0, "#e0e8ff"], [0.5, "#6a9aff"], [1, "#1a2a8a"]])}</defs>
    ${swAura(0, 0, 16, 16)}
    <path d="M10 -10C15 -4 15 4 10 10M-10 -10C-15 -4 -15 4 -10 10" fill="none" stroke="#e8d8ff" stroke-width=".6" stroke-dasharray="1.4 1.2" opacity=".8"/>
    <g transform="rotate(-42) translate(-2 0)">${one("url(#$ra)", "#ff5a6a", "#3a0a14")}</g>
    <g transform="rotate(42) translate(-2 0)">${one("url(#$ba)", "#5a7aff", "#0a1440")}</g>`;
  }],

  hourglass: [[-12, -16, 24, 32], () => `<defs>${swAuraDef("250,215,130")}
      ${SV.lin("gd", -10, 0, 10, 0, [[0, "#8a5a1a"], [0.4, "#ffe08a"], [1, "#7a4a10"]])}
      ${SV.lin("sd", 0, -8, 0, 10, [[0, "#ffe8a0"], [1, "#c8901a"]])}</defs>
    ${swAura(0, 0, 13, 16)}
    <path d="M-6 -10.6C-6 -4 -1.2 -2 -1.2 0C-1.2 2 -6 4 -6 10.6L6 10.6C6 4 1.2 2 1.2 0C1.2 -2 6 -4 6 -10.6Z" fill="#e8f8ff" fill-opacity=".35" ${swInk("#4a3a2a", 0.7)}/>
    <path d="M-4.6 -6.4C-3.6 -3.6 -1 -2 -0.6 -0.6L0.6 -0.6C1 -2 3.6 -3.6 4.6 -6.4Z" fill="url(#$sd)"/>
    <path d="M-5.6 10.4C-4.6 6.6 -1.6 5.4 0 5.2C1.6 5.4 4.6 6.6 5.6 10.4Z" fill="url(#$sd)"/>
    <path d="M0 -0.6V5.4" stroke="#ffd06a" stroke-width=".7"/>
    <rect x="-10" y="-14" width="20" height="3.4" rx="1.4" fill="url(#$gd)" ${swInk("#3a2208", 0.7)}/>
    <rect x="-10" y="10.6" width="20" height="3.4" rx="1.4" fill="url(#$gd)" ${swInk("#3a2208", 0.7)}/>
    <path d="M-8.4 -10.6V10.6M8.4 -10.6V10.6" ${swInk("#3a2208", 1.8)}/><path d="M-8.4 -10.6V10.6M8.4 -10.6V10.6" stroke="#e8c66a" stroke-width=".9"/>
    ${SV.shine("M-4.6 -9.6C-4.6 -6 -3 -4 -2 -3", 0.8, 0.8)}
    <circle cx="0" cy="-12.3" r="1" fill="#7ad8ff" ${swInk("#1a3a5a", 0.4)}/><circle cx="0" cy="12.3" r="1" fill="#7ad8ff" ${swInk("#1a3a5a", 0.4)}/>`],

  /* ----- 地底 ----- */
  skyspear: [[-24, -12, 74, 24], () => `<defs>${swAuraDef("255,240,180")}
      ${SV.lin("sf", 0, -1.3, 0, 1.3, [[0, "#ffffff"], [1, "#c8a05a"]])}
      ${SV.lin("bl", 27, -5, 32, 5, [[0, "#ffffff"], [0.5, "#ffe8a0"], [1, "#b8862a"]])}
      ${SV.lin("wg", 20, -10, 26, 0, [[0, "#ffffff"], [1, "#d8c08a"]])}</defs>
    ${swAura(30, 0, 26, 11)}
    <path d="M-22 -1.1L27 -1.3L27 1.3L-22 1.1Z" fill="url(#$sf)" ${swInk("#4a3008", 0.6)}/>
    <path d="M-16 -1.2L-13 1.2M-10 -1.2L-7 1.2M-4 -1.2L-1 1.2M2 -1.2L5 1.2M8 -1.2L11 1.2" stroke="#e8b84a" stroke-width=".7"/>
    <path d="M-22 -1.1L-25.4 0L-22 1.1Z" fill="#ffe8a0" ${swInk("#4a3008", 0.5)}/>
    <path d="M26 -1.4C23 -4 20 -10 16 -11.4C21 -10.6 24 -8.4 25 -7C24.6 -9 23.6 -10.4 22.6 -11.6C26 -9.6 27.4 -6 27.6 -1.6Z" fill="url(#$wg)" ${swInk("#6a4a10", 0.6)}/>
    <path d="M26 1.4C23 4 20 10 16 11.4C21 10.6 24 8.4 25 7C24.6 9 23.6 10.4 22.6 11.6C26 9.6 27.4 6 27.6 1.6Z" fill="url(#$wg)" ${swInk("#6a4a10", 0.6)}/>
    <path d="M27 -3C34 -5.6 41 -4.4 48 0C41 4.4 34 5.6 27 3Z" fill="url(#$bl)" ${swInk("#6a4a10", 0.8)}/>
    <path d="M28 0H47" stroke="#ffffff" stroke-width=".9"/>
    <circle cx="27.4" cy="0" r="2" fill="#7ad8ff" ${swInk("#1a3a5a", 0.6)}/>
    ${swTwinkle(48, -6, 2.6)}${swTwinkle(38, 7, 1.4, "#fff4c0")}`],

  voidscythe: [[-21, -26, 52, 34], () => `<defs>${swAuraDef("160,80,255")}
      ${SV.lin("sf", 0, -1.5, 0, 1.5, [[0, "#4a3a5a"], [1, "#08040c"]])}
      ${SV.lin("bl", 16, -2, -2, -24, [[0, "#14061f"], [0.5, "#3a1a5a"], [1, "#8a5ab8"]])}</defs>
    ${swAura(4, -8, 24, 18)}
    <path d="M-18 -1.2L21 -1.5L21 1.5L-18 1.2Z" fill="url(#$sf)" ${swInk("#000000", 0.6)}/>
    <path d="M-12 -1L-9 1.2M-2 -1.2L1 1L6 -1.2" fill="none" stroke="#b06aff" stroke-width=".7" opacity=".9"/>
    <path d="M-18 -1.2L-21 0L-18 1.2Z" fill="#3a1a5a" ${swInk("#000000", 0.5)}/>
    <path d="M20 -1C23.4 -12 14 -22.6 -4.6 -24L-0.4 -21L-4 -19.4C7.6 -16.6 14 -9.4 15.8 -1.6Z" fill="url(#$bl)" ${swInk("#000000", 0.9)}/>
    <path d="M-2.4 -20.2C8.6 -16.4 14.6 -9 16.4 -2.2" fill="none" stroke="#d8a0ff" stroke-width="1" opacity=".95"/>
    <path d="M-2.4 -20.2C8.6 -16.4 14.6 -9 16.4 -2.2" fill="none" stroke="#9a4af0" stroke-width="2.4" opacity=".35"/>
    <rect x="17.6" y="-2.8" width="4.8" height="5.6" rx="1" fill="#2a1a3a" ${swInk("#000000", 0.6)}/>
    <circle cx="20" cy="0" r="1.2" fill="#c88aff"/>
    <path d="M24 -8C26 -10 25 -12 27 -14M-12 -6C-14 -8 -13 -10 -15 -12" fill="none" stroke="#a06aff" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`],

  sunstaff: [[-18, -16, 54, 32], () => `<defs>${swAuraDef("255,200,80")}
      ${SV.lin("sf", 0, -1.4, 0, 1.4, [[0, "#e05a3a"], [1, "#5a1004"]])}
      ${SV.rad("sn", 25, -1.5, 6, [[0, "#ffffff"], [0.4, "#ffe86a"], [1, "#ff7a1a"]])}
      ${SV.lin("gd", 18, -9, 34, 9, [[0, "#fff4b0"], [0.5, "#e8b030"], [1, "#7a4a08"]])}</defs>
    ${swAura(26, 0, 16, 15)}
    <path d="M-16 -1.2L18 -1.4L18 1.4L-16 1.2Z" fill="url(#$sf)" ${swInk("#2a0804", 0.6)}/>
    <path d="M-12 -1.3V1.3M-9 -1.3V1.3M12 -1.4V1.4M15 -1.4V1.4" stroke="#ffd84a" stroke-width="1"/>
    <circle cx="26" cy="0" r="8.6" fill="none" ${swInk("#4a2a04", 2.8)}/><circle cx="26" cy="0" r="8.6" fill="none" stroke="url(#$gd)" stroke-width="1.6"/>
    <path d="${swStar(26, 0, 6.6, 4, 12, 0)}" fill="#ffb020" ${swInk("#8a3a04", 0.5)}/>
    <circle cx="26" cy="0" r="4.2" fill="url(#$sn)" ${swInk("#8a3a04", 0.5)}/>
    ${[[26, -8.6], [26, 8.6], [34.6, 0]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="none" ${swInk("#4a2a04", 1.4)}/><circle cx="${x}" cy="${y}" r="1.7" fill="none" stroke="#ffd84a" stroke-width=".7"/>`).join("")}
    <path d="M17.6 -1.4L19 -4L20 -1.6M17.6 1.4L19 4L20 1.6" fill="#ffd84a" ${swInk("#4a2a04", 0.4)}/>
    ${SV.shine("M22.6 -2.6A3.6 3.6 0 0 1 25 -3.8", 0.8, 0.9)}`],

  meteor: [[-9, -13, 46, 26], () => `<defs>${swAuraDef("255,140,80")}
      ${SV.rad("mt", 28.4, -2, 8, [[0, "#8a7a7a"], [0.6, "#4a3a3a"], [1, "#1a1010"]])}
      ${SV.lin("tl", 32, 0, 12, -6, [[0, "#fff0a0", 0.95], [0.4, "#ff8a3a", 0.7], [1, "#ff3a1a", 0]])}</defs>
    ${swAura(24, -1, 16, 12)}
    <path d="M30 -6.6C22 -11 14 -9 8 -5.4C15 -6.6 22 -5 26 -1Z" fill="url(#$tl)"/>
    ${swGrip(-7, 2, 3, "#6a4a2a", "#c8a070", "#1a0e04")}
    <path d="M2 0C6 -3 10 3 14 0C18 -3 21 3 24 0" fill="none" ${swInk("#2a1a10", 1.8)}/>
    <path d="M2 0C6 -3 10 3 14 0C18 -3 21 3 24 0" fill="none" stroke="#c8a070" stroke-width=".9" stroke-dasharray="1.4 .8"/>
    <circle cx="30" cy="0" r="6.8" fill="url(#$mt)" ${swInk("#0a0404", 0.9)}/>
    <path d="M26 -3L28.6 -0.6L27 2.6M31 -4.6L32.6 -1.6L35 -1M29 2.6L32 3.6" fill="none" stroke="#ff8a3a" stroke-width=".9" stroke-linecap="round"/>
    <circle cx="32.4" cy="2.6" r="1.3" fill="#2a1a1a" ${swInk("#ff6a2a", 0.4)}/><circle cx="27.4" cy="-3.4" r=".9" fill="#2a1a1a"/>
    ${SV.shine("M25.6 -3.6A4.8 4.8 0 0 1 29 -5.6", 0.8, 0.6)}`],

  horn: [[-15, -13, 44, 26], () => `<defs>${swAuraDef("160,215,255")}
      ${SV.lin("hn", 0, -9, 0, 5, [[0, "#ffffff"], [0.45, "#aedcff"], [1, "#2a5a9a"]])}</defs>
    ${swAura(10, -1, 20, 12)}
    <path d="M-12 1.6C0 1.8 10 -7.6 22 -8.6L24.6 4.2C12 4 2 6.4 -12 4.4Z" fill="url(#$hn)" ${swInk("#0f2a4a", 0.9)}/>
    ${[0, 6, 12, 17].map(x => `<path d="M${x} ${nf(1.6 - x * 0.45)}C${x + 1.6} ${nf(2 - x * 0.3)} ${x + 1.6} ${nf(5 - x * 0.05)} ${x + 0.4} ${nf(5.4 - x * 0.06)}" fill="none" stroke="#3a6aa8" stroke-width=".6" opacity=".8"/>`).join("")}
    ${[3, 9, 15].map(x => `<path d="M${x} ${nf(1 - x * 0.42)}L${x + 1.6} ${nf(-2.4 - x * 0.42)}L${x + 2.6} ${nf(0.4 - x * 0.42)}Z" fill="#e8f8ff" ${swInk("#1a3a6a", 0.4)}/>`).join("")}
    <ellipse cx="23.4" cy="-2.2" rx="2.6" ry="6.6" fill="#e8f8ff" ${swInk("#0f2a4a", 0.8)} transform="rotate(-8 23.4 -2.2)"/>
    <ellipse cx="23.8" cy="-2.2" rx="1.2" ry="4.6" fill="#4a8ad8" transform="rotate(-8 23.8 -2.2)"/>
    <rect x="-14" y="1.4" width="3" height="3.4" rx="1" fill="#c8d8f0" ${swInk("#0f2a4a", 0.5)}/>
    <path d="M8 1.4L8 -3.4M5.8 -1L10.2 -1M6.4 -2.6L9.6 0.6M9.6 -2.6L6.4 0.6" stroke="#ffffff" stroke-width=".5"/>
    <path d="M27 -7C29 -8 30 -6 29 -5M27 2C29 3 30 1 31.4 1.6" fill="none" stroke="#c8ecff" stroke-width=".8" stroke-linecap="round"/>`],

  cannon: [[-13, -13, 46, 24], () => `<defs>${swAuraDef("255,245,170")}
      ${SV.lin("br", 0, -5, 0, 5, [[0, "#ffffff"], [0.45, "#e8dcb0"], [1, "#7a6a3a"]])}
      ${SV.rad("cr", 12, 0, 5, [[0, "#ffffff"], [0.5, "#bff8ff"], [1, "#4ac8f0"]])}</defs>
    ${swAura(18, 0, 22, 11)}
    <path d="M-4 3L-7 10L-3 10L0 3Z" fill="#7a5a3a" ${swInk("#2a1a0a", 0.7)}/>
    <path d="M-8 -4.4L26 -3.4L26 3.4L-8 4.4Z" fill="url(#$br)" ${swInk("#3a2a08", 0.9)}/>
    <circle cx="-8.6" cy="0" r="3" fill="#e8c66a" ${swInk("#3a2a08", 0.7)}/>
    <rect x="7" y="-2.4" width="10" height="4.8" rx="2" fill="url(#$cr)" ${swInk("#1a4a5a", 0.6)}/>
    ${[0, 20].map(x => `<rect x="${x}" y="-4.6" width="2.4" height="9.2" rx=".8" fill="#e8b030" ${swInk("#3a2a08", 0.6)}/>`).join("")}
    <path d="M25 -5L30.4 -5.4L30.4 5.4L25 5Z" fill="url(#$br)" ${swInk("#3a2a08", 0.9)}/>
    <ellipse cx="30.4" cy="0" rx="1.4" ry="4.4" fill="#fff8c0" ${swInk("#3a2a08", 0.6)}/>
    ${SV.shine("M-5 -3.2L24 -2.4", 0.8, 0.7)}
    ${swTwinkle(33, -6, 2)}`],

  narwhal: [[-12, -10, 60, 20], () => {
    let gr = "";
    for (let x = 6; x < 42; x += 4){ const w = 4.2 * (1 - (x - 4) / 41); gr += `M${nf(x)} ${nf(-w)}C${nf(x + 1.4)} ${nf(-w * 0.2)} ${nf(x + 1.6)} ${nf(w * 0.4)} ${nf(x + 2.8)} ${nf(w * 0.95)}`; }
    return `<defs>${swAuraDef("150,240,230")}
      ${SV.lin("hn", 0, -4.2, 0, 4.2, [[0, "#ffffff"], [0.5, "#c8f4ee"], [1, "#4a8a90"]])}
      ${SV.lin("gd", 0, -5, 0, 5, [[0, "#e8fffc"], [1, "#2a7a8a"]])}</defs>
    ${swAura(22, 0, 26, 9)}
    ${swGrip(-10, 0, 3, "#2a6a7a", "#c8fff8", "#0a2a30")}
    <circle cx="-10.6" cy="0" r="1.8" fill="#c8f4ee" ${swInk("#0a2a30", 0.5)}/>
    <path d="M0 -5.4L4 -4.2L4 4.2L0 5.4Z" fill="url(#$gd)" ${swInk("#0a2a30", 0.7)}/>
    <path d="M4 -4.2L45 0L4 4.2Z" fill="url(#$hn)" ${swInk("#1a4a50", 0.8)}/>
    <path d="${gr}" fill="none" stroke="#3a7a80" stroke-width=".55" opacity=".85"/>
    <path d="M6 -2.6L40 -0.3" stroke="#ffffff" stroke-width=".7" opacity=".85"/>
    ${swTwinkle(46, -3.4, 1.8)}`;
  }],

  darkorb: [[-14, -14, 28, 28], () => `<defs>${swAuraDef("140,70,230")}
      ${SV.rad("ob", -2.6, -2.6, 10, [[0, "#c89aff"], [0.35, "#5a1ab8"], [0.8, "#1a0638"], [1, "#08020f"]])}</defs>
    ${swAura(0, 0, 14, 14)}
    <path d="M-8 6C-12 7 -13 11 -10 12.4M-9 -4C-13 -6 -12 -10 -9 -11M-2 9C-3 12 -1 13.4 1.4 12.6" fill="none" ${swInk("#2a1a10", 2.2)}/>
    <path d="M-8 6C-12 7 -13 11 -10 12.4M-9 -4C-13 -6 -12 -10 -9 -11M-2 9C-3 12 -1 13.4 1.4 12.6" fill="none" stroke="#c8a04a" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="0" cy="0" r="8.8" fill="url(#$ob)" ${swInk("#06020c", 0.9)}/>
    <path d="M0 0C2.6 -1 3 -4 0.6 -5C-3 -6.4 -6 -2 -4.6 1.6C-3 5.6 3 6.6 5.6 3.4" fill="none" stroke="#e8d0ff" stroke-width=".9" stroke-linecap="round" opacity=".85"/>
    <path d="M0 0C-2.6 1 -3 4 -0.6 5" fill="none" stroke="#e8d0ff" stroke-width=".6" opacity=".6"/>
    ${[[3.4, -4.6, 0.5], [-5, 3.6, 0.4], [5.4, 1, 0.35], [-2.4, -6, 0.35]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"/>`).join("")}
    ${SV.shine("M-5.4 -4.6A6.8 6.8 0 0 1 -1.4 -7", 1, 0.75)}`],

  knives: [[-7, -20, 36, 40], () => {
    const one = a => `<g transform="rotate(${a})">
      <circle cx="0.6" cy="0" r="1.6" fill="none" ${swInk("#1a1e26", 1)}/><circle cx="0.6" cy="0" r="1.6" fill="none" stroke="#c8d0da" stroke-width=".5"/>
      <rect x="2.2" y="-1" width="6" height="2" rx=".6" fill="#3a3040" ${swInk("#14101a", 0.4)}/>
      <path d="M3 -1L7 1M5 -1L9 1" stroke="#c8506a" stroke-width=".5"/>
      <path d="M8.2 -1.4L19 -2.2L25 0L19 2.2L8.2 1.4Z" fill="url(#$kn)" ${swInk("#1a1e26", 0.6)}/>
      <path d="M9 0H24" stroke="#ffffff" stroke-width=".4" opacity=".9"/></g>`;
    return `<defs>${swAuraDef("225,235,250")}
      ${SV.lin("kn", 0, -2.2, 0, 2.2, [[0, "#ffffff"], [0.5, "#c8d0dc"], [1, "#4a5260"]])}</defs>
    ${swAura(12, 0, 18, 18)}
    ${[-40, -20, 0, 20, 40].map(one).join("")}
    <circle cx="0" cy="0" r="2" fill="#c8506a" ${swInk("#3a0a1a", 0.5)}/>`;
  }],

  phantom: [[-15, -14, 76, 28], () => {
    const blade = `<path d="M3 -3L48 -3.4L57 0L48 3.4L3 3Z"`;
    return `<defs>${swAuraDef("200,230,255")}
      ${SV.lin("pb", 3, 0, 57, 0, [[0, "#ffd0f0"], [0.25, "#d0e0ff"], [0.5, "#c8fff0"], [0.75, "#fff8c0"], [1, "#ffffff"]])}
      ${SV.lin("wg", 0, -9, 0, 9, [[0, "#ffffff"], [0.5, "#c8e8ff"], [1, "#8a6ad8"]])}</defs>
    ${swAura(28, 0, 34, 12)}
    <g opacity=".28" transform="translate(4 -6)">${blade} fill="#c8a0ff"/></g>
    <g opacity=".28" transform="translate(4 6)">${blade} fill="#8ae8ff"/></g>
    ${swGrip(-12, 0, 3, "#f0f4ff", "#a08ad8", "#2a1a4a")}
    <circle cx="-12.8" cy="0" r="2" fill="#ffd0f0" ${swInk("#2a1a4a", 0.5)}/>
    <path d="M0 -1.6C-1 -6 1 -9.4 4 -10.4C3.2 -7.4 3.6 -4.4 4.4 -2ZM0 1.6C-1 6 1 9.4 4 10.4C3.2 7.4 3.6 4.4 4.4 2Z" fill="url(#$wg)" ${swInk("#2a1a4a", 0.6)}/>
    ${blade} fill="url(#$pb)" ${swInk("#3a2a6a", 0.9)}/>
    <path d="M4 0H55M10 -3L14 0L10 3M22 -3.1L26 0L22 3.1M34 -3.2L38 0L34 3.2M46 -3.3L50 0L46 3.3" fill="none" stroke="#ffffff" stroke-width=".55" opacity=".9"/>
    <circle cx="2" cy="0" r="1.8" fill="#9ae8ff" ${swInk("#2a1a4a", 0.5)}/>
    ${swTwinkle(56, -5, 2.4)}${swTwinkle(30, 7, 1.4, "#ffe0f8")}${swTwinkle(16, -7, 1.2, "#d8f8ff")}`;
  }],
};

/* ---------- 激レア鉱石のブロック (32x32) ---------- */
// 出る所ごとの岩 [明るい, 主, 暗い, 輪郭]
const ORE_ROCK = [null, ["#b08a64", "#7a5a3e", "#4a3424", "#22160c"], ["#a4afbc", "#6e7886", "#424a58", "#181c24"], ["#6a5a80", "#3e3452", "#221c30", "#0a0810"]];
// 岩の粒 (鉱石ごとに位置を変える。番号 n から決まる)
function oreSpeckle(n, rock){
  let s = "", seed = n * 7919 + 13;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 9; k++){
    const x = 3 + r() * 26, y = 3 + r() * 26, w = 1 + r() * 2.2, h = 0.8 + r() * 1.6;
    s += `<path d="M${nf(x)} ${nf(y)}l${nf(w)} ${nf(-h * 0.4)}l${nf(w * 0.3)} ${nf(h)}l${nf(-w)} ${nf(h * 0.3)}Z" fill="${k % 3 ? rock[0] : rock[2]}" opacity="${k % 3 ? 0.55 : 0.7}"/>`;
  }
  return s;
}
// 岩の地 (面取りとひび)。motif = 鉱物の絵 / col = 秘宝の色 / glow = 鉱物の光る縁
function oreBlock(tier, n, col, motif){
  const R = ORE_ROCK[tier];
  return `<defs>
      ${SV.lin("rk", 0, 0, 32, 32, [[0, R[0]], [0.45, R[1]], [1, R[2]]])}
      ${SV.rad("mg", 16, 16, 15, [[0, `rgb(${col[3]})`, 0.55], [0.6, `rgb(${col[3]})`, 0.18], [1, `rgb(${col[3]})`, 0]])}
      ${SV.lin("m", 6, 4, 26, 28, [[0, col[0]], [0.45, col[1]], [1, col[2]]])}
    </defs>
    <rect x="0" y="0" width="32" height="32" rx="2.6" fill="url(#$rk)"/>
    ${oreSpeckle(n, R)}
    <path d="M3 9L7 12L6 16M26 4L23 7L25 10M28 22L24 24L25 28" fill="none" stroke="${R[3]}" stroke-width=".7" opacity=".55"/>
    <rect x="0" y="0" width="32" height="32" rx="2.6" fill="url(#$mg)"/>
    ${motif}
    <path d="M2.2 29.6V3.4Q2.2 2.2 3.4 2.2H28.6" fill="none" stroke="#ffffff" stroke-width="1" opacity=".32"/>
    <path d="M29.8 2.4V28.6Q29.8 29.8 28.6 29.8H2.4" fill="none" stroke="#000000" stroke-width="1.2" opacity=".32"/>
    <rect x="1" y="1" width="30" height="30" rx="2.2" fill="none" stroke="${col[1]}" stroke-width="1.1" opacity=".75"/>
    <rect x=".5" y=".5" width="31" height="31" rx="2.6" fill="none" stroke="${R[3]}" stroke-width="1"/>`;
}
// 部品: 角柱の結晶 (根元 x, y・長さ L・幅 w・向き a 度)
const oreShard = (x, y, L, w, a, ink, fill) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 ${-w}L${nf(L * 0.78)} ${-w}L${L} 0L${nf(L * 0.78)} ${w}L0 ${w}Z" fill="${fill || "url(#$m)"}" ${swInk(ink, 0.8)}/><path d="M1 ${nf(-w * 0.35)}L${nf(L * 0.78)} ${nf(-w * 0.45)}" stroke="#ffffff" stroke-width=".7" opacity=".85"/></g>`;
const oreHexPrism = (x, y, h, w, a, ink, fill) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-w} 0V${-h + w}L0 ${-h}L${w} ${-h + w}V0L0 ${nf(w * 0.5)}Z" fill="${fill || "url(#$m)"}" ${swInk(ink, 0.8)}/><path d="M0 ${-h}V${nf(w * 0.5)}M${-w} ${-h + w}L0 ${nf(-h + w * 1.5)}L${w} ${-h + w}" fill="none" stroke="#ffffff" stroke-width=".5" opacity=".7"/></g>`;

const ORE_MOTIF = {
  // 浅い層
  icespear: c => oreShard(4, 26, 25, 2.6, -42, "#0f3a6a") + oreShard(9, 28, 18, 2, -62, "#0f3a6a") + oreShard(15, 27, 14, 1.8, -25, "#0f3a6a") + swTwinkle(24, 7, 2.6),
  fireaxe: c => `<path d="M7 9C12 5 22 6 25 11C28 17 24 25 16 26C9 26 4 20 7 9Z" fill="#3a3040" stroke="#14101a" stroke-width=".8"/>
    <path d="M9 12L14 15L12 19L17 21M14 15L20 12L24 15M17 21L22 20" fill="none" stroke="#ff7a1a" stroke-width="2" stroke-linecap="round"/>
    <path d="M9 12L14 15L12 19L17 21M14 15L20 12L24 15M17 21L22 20" fill="none" stroke="#fff0a0" stroke-width=".7" stroke-linecap="round"/>
    <circle cx="15" cy="16" r="2.6" fill="#ffd04a" stroke="#c8200a" stroke-width=".6"/>`,
  maul: c => [11.5, 9, 6.4, 3.8].map((r, k) => `<ellipse cx="16" cy="17" rx="${r}" ry="${nf(r * 0.86)}" fill="${["#6a4a2a", "#c8a06a", "#e8d4a8", "#8a6a3a"][k]}" stroke="#2a1a0a" stroke-width=".55"/>`).join("")
    + `<path d="M5 17C8 14 11 20 16 17C21 14 24 20 27.4 17" fill="none" stroke="#fff4d8" stroke-width=".6" opacity=".7"/>${SV.shine("M9 10A9 8 0 0 1 16 8", 0.9, 0.6)}`,
  trident: c => oreHexPrism(16, 26, 20, 3, 0, "#062a40") + oreHexPrism(10, 26, 13, 2.4, -24, "#062a40") + oreHexPrism(22, 26, 13, 2.4, 24, "#062a40")
    + `<circle cx="7" cy="9" r="1.6" fill="#c8f4ff" stroke="#0f4a6e" stroke-width=".4"/><circle cx="26" cy="9.6" r="1.1" fill="#c8f4ff" stroke="#0f4a6e" stroke-width=".4"/>`,
  whip: c => `<path d="M2 24C8 16 12 28 18 18C22 11 27 15 30 7" fill="none" stroke="#1a3a08" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M2 24C8 16 12 28 18 18C22 11 27 15 30 7" fill="none" stroke="url(#$m)" stroke-width="2.2" stroke-linecap="round"/>
    ${[[6, 19.4, -1], [11, 22.6, 1], [15, 22, 1], [20, 14.6, -1], [25, 12.6, 1]].map(([x, y, s]) => `<path d="M${x - 1} ${y}L${x} ${y - 3 * s}L${x + 1} ${y}Z" fill="#c8e88a" stroke="#1a3a08" stroke-width=".4"/>`).join("")}
    <path d="M24 22C22 19 24 17 26 18.6C27 16.4 30 17.4 29 20C30.4 21.6 28.6 24 26.4 23Z" fill="#ff7aa8" stroke="#5a0a2a" stroke-width=".5"/>`,
  scythe: c => `<path d="M24 26C30 17 25 6 9 5C17 9 21 16 18 26Z" fill="url(#$m)" stroke="#4a3008" stroke-width=".9"/>
    <path d="M10.6 5.8C19 8.6 23.6 15 21.6 24" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".85"/>
    ${[[6, 20], [9, 24], [5, 14], [12, 27], [27, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".8" fill="#fff0a0"/>`).join("")}`,
  gauntlet: c => [[11, 19, 6], [21, 21, 5], [16, 11, 4.4]].map(([x, y, r]) => `<path d="M${x - r} ${y}C${x - r} ${y - r * 1.1} ${x + r * 0.8} ${y - r} ${x + r} ${y - r * 0.2}C${x + r * 1.1} ${y + r * 0.8} ${x - r * 0.2} ${y + r} ${x - r} ${y}Z" fill="url(#$m)" stroke="#3a1404" stroke-width=".8"/><path d="M${x - r * 0.6} ${y - r * 0.4}Q${x} ${y - r * 0.9} ${x + r * 0.5} ${y - r * 0.6}" stroke="#fff4e2" stroke-width=".8" fill="none" opacity=".85"/>`).join("")
    + `<path d="M25 6L27 9L25.6 9.4L28 13" fill="none" stroke="#ffe95a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`,
  dart: c => [[-150, 19], [-125, 22], [-100, 18], [-170, 15], [-75, 13]].map(([a, L]) => `<path d="M${npt(a - 6, 3, 28, 28)}L${npt(a, L, 28, 28)}L${npt(a + 6, 3, 28, 28)}Z" fill="url(#$m)" stroke="#2a3a08" stroke-width=".6"/>`).join("")
    + [[8, 8, 2], [12, 4.6, 1.2], [5, 13, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8ff6a" stroke="#2a3a08" stroke-width=".4" opacity=".9"/>`).join(""),
  pendulum: c => `<path d="M16 4C22 11 26 15 26 20C26 26 21 29 16 29C11 29 6 26 6 20C6 15 10 11 16 4Z" fill="url(#$m)" stroke="#4a2004" stroke-width=".9" opacity=".95"/>
    <path d="M14 17.4L18 21M13.4 19.6L11 18.4M18.6 19L21 17.6M15 16C15.6 15 17 15 17.4 16.2C17.6 18 16 18.6 15 18.2Z" stroke="#4a2004" stroke-width=".7" fill="#5a2a04"/>
    <path d="M12 10C10 14 9 17 9.4 20" fill="none" stroke="#fff6d0" stroke-width="1" opacity=".85"/>`,
  shuriken: c => `<path d="M3 10C9 4 18 5 21 9M29 22C23 28 14 27 11 23" fill="none" stroke="#e8fff8" stroke-width=".9" stroke-linecap="round" opacity=".8"/>
    <g transform="translate(16 16) rotate(20)"><path d="${(() => { let d = ""; for (let k = 0; k < 8; k++) d += (k ? "L" : "M") + npt(k * 45 - 90, k % 2 ? 3.4 : 11.5); return d + "Z"; })()}" fill="url(#$m)" stroke="#14342a" stroke-width=".9"/></g>
    <circle cx="16" cy="16" r="1.6" fill="#14342a"/>`,
  // 深い層
  magmablade: c => `<path d="M2 2H30V30H2Z" fill="#ff6a1a" opacity=".55"/>
    ${[[3, 3, 12, 9], [17, 3, 12, 7], [3, 14, 9, 10], [14, 12, 15, 8], [3, 26, 12, 3], [17, 22, 12, 7]].map(([x, y, w, h]) => `<path d="M${x + 1} ${y}H${x + w - 1}L${x + w} ${y + 1}V${y + h - 1}L${x + w - 1} ${y + h}H${x + 1}L${x} ${y + h - 1}V${y + 1}Z" fill="#2a1e26" stroke="#0a0406" stroke-width=".6"/>`).join("")}
    <path d="M15.4 3V12M3 12.6H13.6M12.6 14V26M14 20.6H29M15.6 21V30" stroke="#ffd04a" stroke-width=".7" opacity=".9"/>
    <circle cx="13.6" cy="13" r="2.4" fill="#fff0a0" opacity=".9"/>`,
  thunderstaff: c => oreHexPrism(16, 27, 21, 3.2, 0, "#2a0a50") + oreHexPrism(10, 27, 14, 2.6, -20, "#2a0a50") + oreHexPrism(22.6, 27, 15, 2.6, 22, "#2a0a50")
    + `<path d="M15 9L17.4 13L15.4 13.6L17.6 19" fill="none" stroke="#ffe95a" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>`,
  anchor: c => `<ellipse cx="16" cy="16" rx="13" ry="4.6" fill="none" stroke="${c[0]}" stroke-width=".8" opacity=".8" transform="rotate(-24 16 16)"/>
    <circle cx="16" cy="16" r="7.4" fill="url(#$m)" stroke="#0a0418" stroke-width=".9"/>
    <circle cx="16" cy="16" r="4" fill="#06020c"/><circle cx="16" cy="16" r="5.2" fill="none" stroke="#b89aff" stroke-width=".7" opacity=".85"/>
    <circle cx="5.4" cy="20" r="1.4" fill="#8a7a9a" stroke="#0a0418" stroke-width=".4"/><circle cx="27" cy="11" r="1.1" fill="#8a7a9a" stroke="#0a0418" stroke-width=".4"/>`,
  crossbow: c => oreHexPrism(13, 28, 22, 3.4, -8, "#3a2a6a", "#e8e0ff") + oreHexPrism(21, 27, 16, 3, 14, "#3a2a6a", "#d0c4ff") + oreHexPrism(7.6, 28, 11, 2.4, -30, "#3a2a6a", "#f4f0ff")
    + `<path d="M11 10L13 14M20 15L21 18" stroke="#ff9ad8" stroke-width=".8" opacity=".8"/><path d="M12 12L14 16" stroke="#8ad8ff" stroke-width=".6"/>${swTwinkle(25, 6, 2.4)}`,
  kusari: c => [[10, 12, -30], [17, 17, 30], [23.6, 22.4, -30]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="3.4" transform="rotate(${a} ${x} ${y})" fill="none" stroke="#14161c" stroke-width="3.6"/><ellipse cx="${x}" cy="${y}" rx="5.6" ry="3.4" transform="rotate(${a} ${x} ${y})" fill="none" stroke="url(#$m)" stroke-width="2"/>`).join("")
    + `<circle cx="7" cy="24" r="1.4" fill="#b0603a" opacity=".8"/><circle cx="26" cy="9" r="1" fill="#b0603a" opacity=".8"/>`,
  harp: c => `<path d="M10 28V14C10 8 22 8 22 14V28" fill="none" stroke="#0a2a26" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M10 28V14C10 8 22 8 22 14V28" fill="none" stroke="url(#$m)" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 10V4" stroke="#0a2a26" stroke-width="3.4" stroke-linecap="round"/><path d="M16 10V4" stroke="url(#$m)" stroke-width="2" stroke-linecap="round"/>
    ${[5, 8, 11].map(r => `<path d="M${nf(16 - r)} ${nf(20 - r * 0.2)}A${r} ${r} 0 0 1 ${nf(16 + r)} ${nf(20 - r * 0.2)}" fill="none" stroke="#c8fff4" stroke-width=".6" opacity="${nf(1 - r * 0.06)}"/>`).join("")}`,
  shield: c => `<path d="M4 6L16 3L28 7L27 19L16 29L5 19Z" fill="url(#$m)" stroke="#1a2a3a" stroke-width=".9"/>
    <path d="M4 6L16 13L28 7M16 13V29M5 19L16 13L27 19" fill="none" stroke="#3a5068" stroke-width=".6"/>
    <path d="M6 8L14 12.4L7 16ZM18 14L26 9L25 17Z" fill="#ffffff" opacity=".6"/>`,
  flask: c => [[11, 11, 5], [21, 13, 4], [15, 21, 4.6], [24, 23, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$m)" stroke="#1a4a08" stroke-width=".8"/><circle cx="${nf(x - r * 0.35)}" cy="${nf(y - r * 0.35)}" r="${nf(r * 0.28)}" fill="#ffffff" opacity=".8"/>`).join("")
    + `<path d="M9 16C9 20 8 22 8.6 24C9.4 22 10 20 9 16ZM20 17C20 20 19.4 21 20 23" fill="#d8ff6a" stroke="#1a4a08" stroke-width=".4"/>`,
  twinblade: c => `<path d="M6 14C6 4 26 4 26 14M6 18C6 28 26 28 26 18" fill="none" stroke="#e8d8ff" stroke-width=".6" stroke-dasharray="1.4 1.2" opacity=".85"/>
    <path d="M16 4L24 16L16 28L8 16Z" fill="#2a2a34" stroke="#0a0a10" stroke-width=".9"/>
    <path d="M16 4L24 16L16 16Z" fill="#ff6a7a"/><path d="M16 28L8 16L16 16Z" fill="#5a7aff"/>
    <path d="M16 4L8 16L16 16Z" fill="#c84a5a"/><path d="M16 28L24 16L16 16Z" fill="#3a5ad8"/>
    <path d="M16 4V28M8 16H24" stroke="#ffffff" stroke-width=".4" opacity=".6"/>`,
  hourglass: c => `${[[5, "#e8c66a"], [10, "#c8964a"], [22, "#e8c66a"], [26, "#a8762a"]].map(([y, f]) => `<path d="M2 ${y}C10 ${y - 1.4} 20 ${y + 1.4} 30 ${y - 0.4}L30 ${y + 2.6}C20 ${y + 3.6} 10 ${y + 1.4} 2 ${y + 2.8}Z" fill="${f}" opacity=".75"/>`).join("")}
    <path d="M10 8H22L17 16L22 24H10L15 16Z" fill="url(#$m)" stroke="#5a3a10" stroke-width=".9"/>
    <path d="M12 9.6H20M16 16V23" stroke="#fff8e0" stroke-width=".7"/>`,
  // 地底
  skyspear: c => `<path d="M5 2L11 2L16 9L21 2L27 2" fill="none" stroke="#fff4c0" stroke-width=".8" opacity=".6"/>`
    + oreShard(9, 3, 21, 2.4, 80, "#6a4a10") + oreShard(17, 2, 26, 2.8, 90, "#6a4a10") + oreShard(25, 3, 17, 2.2, 100, "#6a4a10") + swTwinkle(17, 29, 2.4, "#fffbe0"),
  voidscythe: c => `<path d="M3 18L11 4L20 6L29 15L22 28L8 27Z" fill="#0a0410" stroke="#000000" stroke-width=".9"/>
    <path d="M11 4L13 15L3 18M13 15L29 15M13 15L22 28M20 6L13 15L8 27" fill="none" stroke="#3a1a5a" stroke-width=".6"/>
    <path d="M7 22C10 18 14 20 16 16C18 12 22 13 25 9" fill="none" stroke="#9a4af0" stroke-width="2.4" opacity=".55"/>
    <path d="M7 22C10 18 14 20 16 16C18 12 22 13 25 9" fill="none" stroke="#e0b8ff" stroke-width=".8"/>
    <path d="M15.4 15A2 2 0 1 1 17 17.6" fill="none" stroke="#e0b8ff" stroke-width=".6"/>`,
  sunstaff: c => `<path d="${swStar(16, 16, 13, 8, 12, 0)}" fill="#ff9a1a" stroke="#7a2a04" stroke-width=".7"/>
    <circle cx="16" cy="16" r="8" fill="url(#$m)" stroke="#7a2a04" stroke-width=".8"/>
    <circle cx="16" cy="16" r="4" fill="#fffbe0" opacity=".9"/>${SV.shine("M11 12A6 6 0 0 1 15 9.6", 1, 0.8)}`,
  meteor: c => `<path d="M4 9L12 3L25 4L29 14L25 27L12 29L3 21Z" fill="#7a7480" stroke="#1a1418" stroke-width=".9"/>
    <path d="M6 9L25 26M10 4L27 21M4 15L20 29M14 3L29 17M7 24L24 5M4 18L18 3M11 28L28 10" stroke="#c8c4d0" stroke-width=".5" opacity=".7"/>
    <path d="M4 9L12 3L25 4L29 14L25 27L12 29L3 21Z" fill="none" stroke="#ff7a3a" stroke-width="1.6" opacity=".6"/>
    ${SV.shine("M7 9L12 5.4L20 5.4", 0.9, 0.7)}`,
  horn: c => oreHexPrism(16, 29, 25, 6.4, 0, "#0f2a4a")
    + [[12, 12], [16, 15], [20, 12], [12, 18], [16, 21], [20, 18]].map(([x, y]) => `<path d="M${x - 2} ${y}A2 2 0 0 0 ${x + 2} ${y}" fill="none" stroke="#2a5a9a" stroke-width=".6"/>`).join("")
    + `<path d="M5 6L7 8M5 8L7 6M26 4L28 6M26 6L28 4" stroke="#ffffff" stroke-width=".6"/>`,
  cannon: c => `${[0, 45, 90, 135].map(a => `<path d="M${npt(a, 14.6, 16, 16)}L${npt(a + 180, 14.6, 16, 16)}" stroke="#fff8c0" stroke-width="${a % 90 ? 1 : 1.8}" opacity="${a % 90 ? 0.6 : 0.85}"/>`).join("")}
    <circle cx="16" cy="16" r="7" fill="url(#$m)" stroke="#6a5010" stroke-width=".8"/>
    <circle cx="16" cy="16" r="4.4" fill="#ffffff"/><circle cx="16" cy="16" r="2.2" fill="#bff8ff"/>`,
  narwhal: c => {
    let d = "M16 16", a = 0, r = 0.6;
    for (let k = 0; k < 34; k++){ a += 0.42; r += 0.36; d += `L${nf(16 + Math.cos(a) * r)} ${nf(16 + Math.sin(a) * r)}`; }
    return `<path d="${d}" fill="none" stroke="#0a2a30" stroke-width="3.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="url(#$m)" stroke-width="2" stroke-linecap="round"/>`
      + `<circle cx="16" cy="16" r="1.6" fill="#ffffff"/>`;
  },
  darkorb: c => `<circle cx="16" cy="16" r="11" fill="url(#$m)" stroke="#06020c" stroke-width=".9"/>
    <circle cx="16" cy="16" r="11" fill="#14061f" opacity=".5"/>
    <path d="M16 16C19 15 19.6 11 16.6 10C12 8.4 8.6 14 10.4 18.4C12.4 23.4 20 24.6 23.4 20.6" fill="none" stroke="#e8d0ff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>
    ${[[20, 10, 0.6], [9, 20, 0.5], [22.6, 16, 0.45], [13, 9, 0.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"/>`).join("")}`,
  knives: c => [0, 40, 80, 120, 160, 200, 240, 280, 320].map((a, k) => `<path d="M${npt(a - 9, 3, 16, 16)}L${npt(a, k % 2 ? 11 : 13.6, 16, 16)}L${npt(a + 9, 3, 16, 16)}Z" fill="url(#$m)" stroke="#1a1e26" stroke-width=".6"/>`).join("")
    + `<circle cx="16" cy="16" r="2.6" fill="#c8506a" stroke="#3a0a1a" stroke-width=".5"/>`,
  phantom: c => `<defs>${SV.lin("pr", 6, 6, 26, 26, [[0, "#ffb0e0"], [0.25, "#b0d0ff"], [0.5, "#b0ffe8"], [0.75, "#fff4a0"], [1, "#ffc0a0"]])}</defs>
    <path d="${gmPoly(6, 12.4, -90, 16, 16)}" fill="url(#$pr)" stroke="#3a2a6a" stroke-width=".9"/>
    <path d="${gmPoly(6, 6.4, -90, 16, 16)}" fill="#ffffff" opacity=".55" stroke="#ffffff" stroke-width=".5"/>
    <path d="M16 3.6V9.6M26.7 9.8L21.5 12.8M26.7 22.2L21.5 19.2M16 28.4V22.4M5.3 22.2L10.5 19.2M5.3 9.8L10.5 12.8" stroke="#ffffff" stroke-width=".6" opacity=".85"/>
    ${swTwinkle(25, 6, 2.2)}`,
};

/* ---------- レアな雲のブロック (32x32) ---------- */
// ふわふわの雲の地: [上の色, 下の色, 輪郭]
function cloudBlock(col, top, bot, ink, motif){
  const bumps = [[6, 6, 5.4], [14, 4.6, 5.8], [23, 5.4, 5.6], [28, 11, 4.6], [27.6, 21, 4.8], [24, 27.4, 4.8], [15, 28, 5], [6.4, 27, 5], [3.6, 19, 4.6], [4, 11.4, 4.6]];
  return `<defs>
      ${SV.lin("cd", 0, 0, 0, 32, [[0, top], [1, bot]])}
      ${SV.rad("cg", 16, 16, 16, [[0, `rgb(${col[3]})`, 0.5], [1, `rgb(${col[3]})`, 0]])}
      ${SV.lin("m", 6, 4, 26, 28, [[0, col[0]], [0.45, col[1]], [1, col[2]]])}
    </defs>
    <rect x="0" y="0" width="32" height="32" rx="6" fill="url(#$cg)"/>
    ${bumps.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 0.9}" fill="${ink}"/>`).join("")}
    <rect x="3" y="3" width="26" height="26" rx="6" fill="${ink}"/>
    ${bumps.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$cd)"/>`).join("")}
    <rect x="3.6" y="3.6" width="24.8" height="24.8" rx="6" fill="url(#$cd)"/>
    ${motif}
    <path d="M3 9A5 5 0 0 1 9.6 2.4M11 1.6A5.8 5.8 0 0 1 18.6 1.8" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>`;
}
const CLOUD_ART = {
  rainbow: c => cloudBlock(c, "#ffffff", "#e8dcf4", "#8a6aa8", ["#ff5a6a", "#ffa04a", "#ffe45a", "#6ae07a", "#5ac8ff", "#9a7aff"].map((f, k) => `<path d="M${5 + k * 1.3} 24A${11 - k * 1.3} ${11 - k * 1.3} 0 0 1 ${27 - k * 1.3} 24" fill="none" stroke="${f}" stroke-width="1.4"/>`).join("") + swTwinkle(25, 8, 2.2, "#fff6c0")),
  thunder: c => cloudBlock(c, "#8a8aa0", "#3a3a52", "#14141f", `<path d="M17 6L10 18L15 18L12 27L22 13L16.6 13L20 6Z" fill="#ffe95a" stroke="#5a4a08" stroke-width=".7" stroke-linejoin="round"/>`),
  rain: c => cloudBlock(c, "#c8dcf0", "#6a88b0", "#24486e", [[9, 18], [15, 22], [21, 17], [12, 25.6], [22, 24]].map(([x, y]) => `<path d="M${x} ${y - 2.6}C${x + 1.8} ${y} ${x + 1.6} ${y + 1.8} ${x} ${y + 1.8}C${x - 1.6} ${y + 1.8} ${x - 1.8} ${y} ${x} ${y - 2.6}Z" fill="#9ad8ff" stroke="#1a3a6a" stroke-width=".45"/>`).join("") + `<path d="M8 10H22" stroke="#ffffff" stroke-width=".8" opacity=".6"/>`),
  whirl: c => cloudBlock(c, "#e8fff4", "#8ad8b8", "#1f6a52", (() => { let d = "M16 16", a = 0, r = 0.4; for (let k = 0; k < 30; k++){ a += 0.42; r += 0.38; d += `L${nf(16 + Math.cos(a) * r)} ${nf(16 + Math.sin(a) * r * 0.85)}`; } return `<path d="${d}" fill="none" stroke="#1f6a52" stroke-width="1.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#c8fff0" stroke-width=".6" stroke-linecap="round"/>`; })()),
  cotton: c => cloudBlock(c, "#fff4fa", "#ffb8d8", "#a04878", [[10, 12, 4], [20, 11, 4.4], [15, 19, 5], [23, 21, 3.4], [8.6, 21, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe8f2" stroke="#ff9ac8" stroke-width=".5"/>`).join("") + swTwinkle(24, 7, 2, "#ffffff")),
  dawn: c => cloudBlock(c, "#ffe8a0", "#ff7a5a", "#a8361e", `<circle cx="16" cy="25" r="6" fill="#fff4b0" opacity=".9"/><path d="M5 14H27M7 18H25M9 10H23" stroke="#fff4d8" stroke-width="1" stroke-linecap="round" opacity=".7"/>`),
  stardust: c => cloudBlock(c, "#4a5aa8", "#141c4a", "#080c26", [[10, 11, 3], [21, 9, 2.2], [16, 19, 3.6], [24, 21, 2], [8, 22, 1.6]].map(([x, y, r]) => `<path d="${swStar(x, y, r, r * 0.42, 5, -90)}" fill="#ffe27a" stroke="#6a4a08" stroke-width=".35"/>`).join("") + `<circle cx="13" cy="26" r=".7" fill="#ffffff"/><circle cx="27" cy="13" r=".6" fill="#ffffff"/>`),
  hail: c => cloudBlock(c, "#ffffff", "#bcd8ee", "#3e6a96", [[10, 12, 2.6], [20, 10, 2.2], [15, 20, 3], [24, 21, 2.2], [8, 22, 1.8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4fbff" stroke="#3e6a96" stroke-width=".55"/><path d="M${x - r * 0.5} ${y - r * 0.2}L${x} ${y + r * 0.4}L${x + r * 0.5} ${y - r * 0.2}" fill="none" stroke="#8ab8e0" stroke-width=".4"/>`).join("")),
  scale: c => cloudBlock(c, "#ffffff", "#c4d8f4", "#4a5f9a", [7, 12, 17, 22, 27].map((y, j) => { let d = ""; for (let x = 4 + (j % 2) * 2.5; x < 28; x += 5) d += `M${nf(x)} ${y}A2.5 2.5 0 0 1 ${nf(x + 5)} ${y}`; return `<path d="${d}" fill="none" stroke="#6a88c8" stroke-width=".8"/>`; }).join("")),
  plume: c => cloudBlock(c, "#fff0f8", "#d8e8ff", "#7a4ab0", `<defs>${SV.lin("ir", 4, 4, 28, 28, [[0, "#ffb0d8"], [0.3, "#fff4a0"], [0.6, "#b0ffd0"], [1, "#a8c8ff"]])}</defs>
    <path d="M6 22C10 12 22 10 27 16C22 13 14 15 10 24Z" fill="url(#$ir)" stroke="#7a4ab0" stroke-width=".6"/>
    <path d="M9 22C13 15 20 14 24 16.4" fill="none" stroke="#ffffff" stroke-width=".6"/>${swTwinkle(23, 8, 2.2, "#fff8e0")}`),
};

// 秘宝の色 (data/sword.js の col と同じ。鉱石・雲の絵に使う)。並びは data/sword.js の SWORD_LIST と同じ
const SW_ART_COL = {
  rainbow: ["#ffffff", "#ff8ad8", "#6a3aa8", "255,170,230"], thunder: ["#fffbe0", "#ffd84a", "#5a4a1a", "255,226,110"], rain: ["#e8f6ff", "#6fb6f0", "#24486e", "130,190,255"],
  whirl: ["#f0fff6", "#7fe0b8", "#1f6a52", "140,240,200"], cotton: ["#fff4fa", "#ffb8d8", "#a04878", "255,190,220"], dawn: ["#fff6dc", "#ffa04a", "#a8361e", "255,170,90"],
  stardust: ["#fffbe6", "#ffe27a", "#26306e", "255,236,150"], hail: ["#ffffff", "#bfe4ff", "#3e6a96", "200,235,255"], scale: ["#ffffff", "#b8d8ff", "#4a5f9a", "190,220,255"],
  plume: ["#fffaf0", "#ffc89a", "#7a4ab0", "255,210,170"],
  icespear: ["#ffffff", "#8fe6ff", "#1f5c96", "140,225,255"], fireaxe: ["#fff2c4", "#ff8a3a", "#a8240c", "255,130,60"], maul: ["#f4ead8", "#b08a5a", "#4a3218", "220,180,120"],
  trident: ["#eafcff", "#4fc8e8", "#0f4a6e", "90,200,240"], whip: ["#f2ffd8", "#7cc84a", "#2a4a12", "150,230,110"], scythe: ["#fff8dc", "#e8c66a", "#6a4a10", "240,200,110"],
  gauntlet: ["#fff4e2", "#ffa65a", "#5a2208", "255,190,110"], dart: ["#f6ffd2", "#b4e83a", "#3a4a0a", "190,240,80"], pendulum: ["#fff2cc", "#ffb43a", "#7a3e08", "255,190,80"],
  shuriken: ["#f4fff8", "#a8e0c8", "#2a5a48", "180,240,215"],
  magmablade: ["#fff0c0", "#ff6a1a", "#3a0c04", "255,110,40"], thunderstaff: ["#fbf0ff", "#c08aff", "#3a1478", "200,150,255"], anchor: ["#efe6ff", "#8a6ad8", "#1c0f3a", "160,120,255"],
  crossbow: ["#ffffff", "#d8c8ff", "#5a4a9a", "220,210,255"], kusari: ["#f4f6f8", "#c8d0da", "#2a2f38", "210,220,235"], harp: ["#f0fffc", "#7fe8d8", "#1a5a52", "130,240,220"],
  shield: ["#ffffff", "#d0e4f4", "#3a5068", "220,240,255"], flask: ["#f2ffe0", "#9cf03a", "#22500a", "170,255,90"], twinblade: ["#ffffff", "#ff7a8a", "#3a6ad8", "255,140,170"],
  hourglass: ["#fff8e0", "#f0c870", "#5a3a10", "250,215,130"],
  skyspear: ["#ffffff", "#ffe8a0", "#8a5a10", "255,240,180"], voidscythe: ["#f0e0ff", "#9a4af0", "#14061f", "160,80,255"], sunstaff: ["#fffbe0", "#ffb020", "#a83a0a", "255,200,80"],
  meteor: ["#fff0d8", "#ff7a3a", "#4a1a10", "255,140,80"], horn: ["#ffffff", "#9ad8ff", "#1a3a6e", "160,215,255"], cannon: ["#ffffff", "#fff0a0", "#a07a10", "255,245,170"],
  narwhal: ["#f4fffe", "#8ae8e0", "#1a5a6a", "150,240,230"], darkorb: ["#efe0ff", "#7a3ad8", "#12061e", "140,70,230"], knives: ["#ffffff", "#d8e0ea", "#3a4250", "225,235,250"],
  phantom: ["#ffffff", "#c8f0ff", "#6a3ab0", "200,230,255"],
};
// 鉱石の出る所 (data/sword.js の tier と同じ。0 = 雲)
const SW_ART_TIER = { rainbow: 0, thunder: 0, rain: 0, whirl: 0, cotton: 0, dawn: 0, stardust: 0, hail: 0, scale: 0, plume: 0,
  icespear: 1, fireaxe: 1, maul: 1, trident: 1, whip: 1, scythe: 1, gauntlet: 1, dart: 1, pendulum: 1, shuriken: 1,
  magmablade: 2, thunderstaff: 2, anchor: 2, crossbow: 2, kusari: 2, harp: 2, shield: 2, flask: 2, twinblade: 2, hourglass: 2,
  skyspear: 3, voidscythe: 3, sunstaff: 3, meteor: 3, horn: 3, cannon: 3, narwhal: 3, darkorb: 3, knives: 3, phantom: 3 };

Object.keys(SW_ART).forEach((key, n) => {
  const [vb, body] = SW_ART[key], col = SW_ART_COL[key], tier = SW_ART_TIER[key];
  defSVG("sword/" + key, vb, body, { canvas: true, dom: true });
  defSVG("ore/" + key, [0, 0, 32, 32], () => tier ? oreBlock(tier, n, col, ORE_MOTIF[key](col)) : CLOUD_ART[key](col), { canvas: true, dom: true });
});

/* 秘宝の枠のアイコン (24x24): 交差した槍と剣に光る石 */
defSVG("ui/sword", [0, 0, 24, 24], () => `<defs>${SV.lin("b", 6, 6, 18, 18, [[0, "#ffffff"], [0.45, "#cfd9e8"], [1, "#6f7d96"]])}
    ${SV.rad("g", 12, 12, 5, [[0, "#ffffff"], [0.5, "#ffe27a"], [1, "#e0901a"]])}</defs>
  <path d="M19.6 3.2L20.8 4.4L10.6 15.4L8.6 13.4Z" fill="url(#$b)" stroke="#1f2738" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M6 12.8L11.2 18M7.6 16.4L4 20" stroke="#ffc83d" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M4.4 4.6L19.4 19.6" stroke="#1f2738" stroke-width="2.6" stroke-linecap="round"/><path d="M4.4 4.6L19.4 19.6" stroke="#9ad8ff" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M3 3L7.4 4.2L4.2 7.4Z" fill="#e8f8ff" stroke="#1f2738" stroke-width=".9" stroke-linejoin="round"/>
  <circle cx="3.6" cy="20.4" r="1.6" fill="#ffc83d" stroke="#5e3c02" stroke-width=".8"/>
  <path d="M16.4 2.4L17.4 4.6L19.6 5.6L17.4 6.6L16.4 8.8L15.4 6.6L13.2 5.6L15.4 4.6Z" fill="#ffe27a" stroke="#5e3c02" stroke-width=".6" transform="translate(4 12)"/>`, { dom: true });
