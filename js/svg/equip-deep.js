"use strict";
/* =========================================================
   svg/equip-deep.js - 掘り進んだ先の素材 (銅鉱石・水晶・苔石・岩盤) の武器の SVG アセット (ユーザーの指示で足した武器)

   作りのきまりは svg/equip.js と同じ (原点 = スロットの取り付け点・+x が機首・光は左上から。args.anim = DOM 用の動き / args.off = キャンバスのコマ)。
   どの武器も、もとの絵と覚醒の段 (_a1〜_a3。defAwake) を 1 つの関数 (段 t = 0〜3) から作る
     導線ドリル (機首):     equip/drill_copper (コマ off) / equip/drill_spark (先端の電気の光) / fx/volt_spark (電気が走ったブロックの光)
                            段: 銅のコイル → テスラの輪 → 2 本のレール → 雷の槍
     プリズム砲 (機首):     equip/ray_prism / fx/prism_hit (跳ね返った所の虹) / fx/mirror_ball (ミラーボール)
                            段: 三角の水晶 → 双晶 → 虹の輪 → 光の冠
     苔の灯 (背中):         equip/bomb_moss (台 + 2 つ。DOM) / equip/moss_ball (1 つ) / fx/moss_burst (はじけた所) / fx/moss_spore (飛ぶ胞子) /
                            fx/moss_lamp (苔の灯の光) / fx/moss_tuft (苔の灯の株。+y が星の中心の向き)
                            段: 苔むした石 → 芽吹き → 苔の灯籠 → 苔の精
     岩盤ハンマー (両翼):   equip/hammer_bedrock (左右。DOM) / equip/hammer_bedrock_one (一覧) / equip/hammer_mount (翼の金具) /
                            equip/hammer_head (回るハンマー。+x が外側) / fx/hammer_link (鎖の輪) / fx/hammer_star (星の環の石)
                            段: 岩盤の鎚 → 棘の鎚 → 双頭の鎚 → 隕星の鎚
   ========================================================= */

const DP_HB = () => SV.lin("hb", 0, -5.4, 0, 5.4, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]]);
const DP_CU = [[0, "#ffe6c8"], [0.3, "#f2a565"], [0.68, "#b45c22"], [1, "#4a1e06"]];   // 銅
const DP_GOLD = [[0, "#fff6c8"], [0.4, "#ffd24a"], [0.75, "#c48a10"], [1, "#5e3c02"]];
const DP_RAINBOW = ["#ff4b6e", "#ff9a3a", "#ffe44a", "#5cff8a", "#4ad2ff", "#7a7cff", "#c66bff"];
// 機首のハブ (ほかのメインウェポンと同じ形)
const dpHub = () => `<rect x="-0.6" y="-5.4" width="4.2" height="10.8" rx="1" fill="url(#$hb)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="-3.7" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="3.7" r=".5" fill="#e8eef4"/>`;
// 稲妻の折れ線 (x0,y0 → x1,y1。n 個の折れ目。seed で形を変える)
function dpZig(x0, y0, x1, y1, n, amp, seed){
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  let d = `M${nf(x0)} ${nf(y0)}`;
  for (let k = 1; k < n; k++){ const q = k / n, o = Math.sin(k * 2.7 + seed * 1.9) * amp; d += `L${nf(x0 + dx * q + nx * o)} ${nf(y0 + dy * q + ny * o)}`; }
  return d + `L${nf(x1)} ${nf(y1)}`;
}
const dpArc = (d, w, op) => `<path d="${d}" stroke="#7df9ff" stroke-width="${w * 2.4}" stroke-opacity="${(op || 1) * 0.35}" fill="none" stroke-linejoin="round"/><path d="${d}" stroke="#effeff" stroke-width="${w}" stroke-opacity="${op || 1}" fill="none" stroke-linejoin="round"/>`;

/* ---------- 導線ドリル (メインウェポン。銅鉱石) ----------
   銅の線を巻いたコイル → 銅線がらせんに巻きついた円すいのビット。先端は電気で青白く光る。回転は「銅線の縞が先端へ流れる」 */
const CU_TIP = [21, 21.4, 23, 25.6];
function copperDrill(t, off, anim){
  const tip = CU_TIP[t], w = t === 3 ? 4.1 : 4.5, x0 = t === 3 ? 8.4 : 7;
  let fl = "", hl = "";
  for (let k = -1; k <= 6; k++){
    const x = x0 - 2 + k * DRILL_PITCH + (off || 0);
    fl += `M${nf(x)} ${-w - 0.6}L${nf(x + 1.2)} ${-w - 0.6}L${nf(x + 3.9)} ${w + 0.6}L${nf(x + 2.7)} ${w + 0.6}Z`;
    hl += `M${nf(x + 1.2)} ${-w - 0.6}L${nf(x + 3.9)} ${w + 0.6}`;
  }
  const flow = anim ? `<animateTransform attributeName="transform" type="translate" from="0 0" to="${DRILL_PITCH} 0" dur="0.32s" repeatCount="indefinite"/>` : "";
  const flick = anim ? `<animate attributeName="opacity" values="1;.25;.9;.4;1" dur=".45s" repeatCount="indefinite"/>` : "";
  const cone = `M${x0} ${-w}L${tip} 0L${x0} ${w}Z`;
  let wind = "";
  for (let x = 3.6; x < x0 - 0.2; x += 0.62) wind += `M${nf(x)} ${-w - 0.2}V${w + 0.2}`;
  // 段ごとの飾り (後ろに描くもの / 前に描くもの)
  let back = "", front = "";
  if (t === 1){   // テスラの輪: コイルの上下に電極、輪のまわりを電気が走る
    back = `<ellipse cx="${nf((x0 + 3.2) / 2)}" cy="0" rx="2.4" ry="${w + 2.2}" fill="none" stroke="url(#$cu)" stroke-width="1.5"/>`;
    for (const s of [-1, 1]) front += `<path d="M5.2 ${s * (w + 2.2)}V${s * (w + 3.6)}" stroke="#d9e4ee" stroke-width=".8"/><circle cx="5.2" cy="${s * (w + 4)}" r=".9" fill="#dffcff"/>`
      + dpArc(dpZig(5.2, s * (w + 4), 12.5, s * 1.6, 4, 0.7, s + 2), 0.35);
  } else if (t === 2){   // 2 本のレール: ビットの上下に銅のレール、間を電気が渡る
    for (const s of [-1, 1]) back += `<rect x="${x0 - 1}" y="${s > 0 ? w + 0.9 : -w - 2.2}" width="${tip - x0 - 1.5}" height="1.3" rx=".6" fill="url(#$cu)" stroke="#4a1e06" stroke-width=".25"/>`
      + `<rect x="${tip - 2.8}" y="${s > 0 ? w + 0.5 : -w - 2.6}" width="1.6" height="2.1" rx=".4" fill="#dffcff"/>`;
    for (const x of [11, 15.5]) front += dpArc(dpZig(x, -w - 1, x + 1.2, w + 1, 5, 0.8, x), 0.3, 0.85);
  } else if (t === 3){   // 雷の槍: 3 本の電極が開き、先端に電気の玉
    for (const s of [-1, 0, 1]){
      const py = s * (w + 3.2), px = s ? x0 + 1.2 : x0 - 0.6;
      if (s) back += `<path d="M${x0 - 3} ${s * 1.4}L${nf(px + 2.6)} ${nf(py)}L${nf(px + 3.6)} ${nf(py - s * 1.1)}L${x0 - 0.4} ${s * 0.2}Z" fill="url(#$cu)" stroke="#4a1e06" stroke-width=".3" stroke-linejoin="round"/>`
        + `<circle cx="${nf(px + 3.2)}" cy="${nf(py)}" r=".9" fill="#dffcff"/>`;
      if (s) front += dpArc(dpZig(px + 3.2, py, tip - 0.6, s * 0.8, 5, 0.9, s + 5), 0.32, 0.9);
    }
  }
  const orb = t === 3 ? `<circle cx="${tip}" cy="0" r="3.4" fill="url(#$or)">${flick}</circle><circle cx="${tip}" cy="0" r="1.1" fill="#ffffff"/>`
    : `<circle cx="${tip - 0.8}" cy="0" r="1.6" fill="url(#$or)">${flick}</circle>`;
  return `<defs>
    ${DP_HB()}
    ${SV.lin("cu", 0, -w - 1, 0, w + 1, DP_CU)}
    ${SV.lin("bt", 0, -w, 0, w, [[0, "#ffffff"], [0.3, "#dbe3ea"], [0.62, "#7d8c9b"], [1, "#27313b"]])}
    ${SV.rad("or", tip, 0, t === 3 ? 3.4 : 1.8, [[0, "#ffffff"], [0.35, "#c8fbff", 0.95], [0.7, "#5fe6ff", 0.5], [1, "#2bbcff", 0]])}
    <clipPath id="$cn"><path d="${cone}"/></clipPath>
  </defs>
  ${back}
  ${dpHub()}
  <rect x="3.2" y="${-w - 0.3}" width="${x0 - 3}" height="${2 * w + 0.6}" rx="1" fill="url(#$cu)" stroke="#4a1e06" stroke-width=".3"/>
  <path d="${wind}" stroke="#5a2508" stroke-width=".22" opacity=".75"/>
  <path d="M3.5 ${-w + 0.4}H${x0 - 0.4}" stroke="#fff1dc" stroke-width=".35" opacity=".8"/>
  <path d="${cone}" fill="url(#$bt)"/>
  <g clip-path="url(#$cn)"><g>${flow}
    <path d="${fl}" fill="url(#$cu)" stroke="#4a1e06" stroke-width=".18"/>
    <path d="${hl}" stroke="#ffe8cc" stroke-opacity=".7" stroke-width=".3" fill="none"/>
  </g></g>
  <path d="M${x0} 0L${tip - 1} 0" stroke="#7df9ff" stroke-width=".5" opacity=".7"/>
  <path d="${cone}" fill="none" stroke="#fff0dc" stroke-width=".42" stroke-linejoin="round"/>
  ${front}
  ${orb}`;
}
defSVG("equip/drill_copper", [-1, -6, 23, 12], (a) => copperDrill(0, a.off, a.anim), { canvas: true, dom: true });
defAwake("equip/drill_copper", [[-1.6, -9.6, 25, 19.2], [-1.6, -8, 25.4, 16], [-3.6, -11, 33.4, 22]], (a, t) => copperDrill(t, a.off, a.anim), { canvas: true, dom: true });
// 先端の電気の光 (原点 = 先端)
defSVG("equip/drill_spark", [-7, -7, 14, 14], `<defs>${SV.rad("h", 0, 0, 7, [[0, "#ffffff"], [0.22, "#d8fcff"], [0.5, "#5fe6ff", 0.6], [1, "#2bbcff", 0]])}</defs>
  <circle r="7" fill="url(#$h)"/><path d="M0 -6.4L.7 -.7L6.4 0L.7 .7L0 6.4L-.7 .7L-6.4 0L-.7 -.7Z" fill="#ffffff" opacity=".85"/>`, { canvas: true });
// 電気が走ったブロックの光 (4 方向の光とまるい光)
defSVG("fx/volt_spark", [-8, -8, 16, 16], `<defs>${SV.rad("g", 0, 0, 8, [[0, "#ffffff"], [0.25, "#c8fbff", 0.9], [0.6, "#3fdcff", 0.35], [1, "#3fdcff", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/><path d="M0 -7.6L1 -1L7.6 0L1 1L0 7.6L-1 1L-7.6 0L-1 -1Z" fill="#ffffff" opacity=".9"/>`, { canvas: true });

/* ---------- プリズム砲 (メインウェポン。水晶) ----------
   金の爪が、三角の水晶 (プリズム) を抱える。後ろから入った白い光が、中で虹にほどけて先端から出る */
const PRISM_TIP = 20.4;
// 三角の水晶 (左の辺の中心 (x, y)・高さ h・先端 tx)。p = id の接頭辞
function dpPrism(p, x, y, h, tx, fan){
  const top = y - h, bot = y + h, cx = x + (tx - x) * 0.36;
  let rb = "";
  if (fan) DP_RAINBOW.forEach((c, k) => { const q = (k - 3) / 3; rb += `<path d="M${nf(cx)} ${nf(y)}L${nf(tx - 1.2)} ${nf(y + q * h * 0.34)}" stroke="${c}" stroke-width=".42" opacity=".9"/>`; });
  return `<path d="M${nf(x)} ${nf(top)}L${nf(tx)} ${nf(y)}L${nf(x)} ${nf(bot)}Z" fill="#6a4fc0"/>
  <path d="M${nf(x)} ${nf(top)}L${nf(tx)} ${nf(y)}L${nf(cx)} ${nf(y)}Z" fill="url(#$${p}a)"/>
  <path d="M${nf(x)} ${nf(bot)}L${nf(tx)} ${nf(y)}L${nf(cx)} ${nf(y)}Z" fill="url(#$${p}b)"/>
  <path d="M${nf(x)} ${nf(top)}L${nf(cx)} ${nf(y)}L${nf(x)} ${nf(bot)}Z" fill="#c9b6ff" opacity=".55"/>
  ${fan ? `<path d="M${nf(x - 1.6)} ${nf(y)}L${nf(cx)} ${nf(y)}" stroke="#ffffff" stroke-width=".7"/>${rb}` : ""}
  <path d="M${nf(x)} ${nf(top)}L${nf(tx)} ${nf(y)}L${nf(x)} ${nf(bot)}Z" fill="none" stroke="#f2ecff" stroke-width=".38" stroke-linejoin="round"/>
  ${natGlint(x + (tx - x) * 0.3, y - h * 0.48, h * 0.32, 0.9)}`;
}
const dpPrismDefs = (p, y, h) => SV.lin(p + "a", 0, y - h, 0, y, [[0, "#ffffff"], [0.5, "#e2d6ff"], [1, "#a98cff"]]) + SV.lin(p + "b", 0, y, 0, y + h, [[0, "#9a7cf2"], [1, "#3a2580"]]);
// 金の爪 (上下)
const dpClaw = (x, h, len) => [-1, 1].map(s => `<path d="M${x} ${s * (h + 0.2)}C${x + 2} ${s * (h + 1.8)} ${x + len * 0.7} ${s * (h + 1.6)} ${x + len} ${s * (h * 0.5)}L${x + len - 0.9} ${s * (h * 0.4)}C${x + len * 0.65} ${s * (h + 0.6)} ${x + 2} ${s * (h + 0.7)} ${x + 0.6} ${s * (h - 0.6)}Z" fill="url(#$gd)" stroke="#5e3c02" stroke-width=".25" stroke-linejoin="round"/>`).join("");
function prismGun(t, anim){
  const pulse = anim ? `<animate attributeName="opacity" values=".5;1;.5" dur="1.6s" repeatCount="indefinite"/>` : "";
  const spin = (dur) => anim ? `<animateTransform attributeName="transform" type="rotate" from="0 11.5 0" to="360 11.5 0" dur="${dur}s" repeatCount="indefinite"/>` : "";
  let body = "", defs = dpPrismDefs("m", 0, 4.6), aura = "";
  if (t === 0) body = dpClaw(4.6, 4.4, 8) + dpPrism("m", 6.2, 0, 4.6, PRISM_TIP - 1, true);
  else if (t === 1){   // 双晶: 2 つの水晶の光が、先の小さな宝石で 1 つになる
    defs = dpPrismDefs("u", -2.6, 3) + dpPrismDefs("l", 2.6, 3) + SV.rad("fo", 19.4, 0, 2.4, [[0, "#ffffff"], [0.5, "#e6dcff", 0.9], [1, "#a98cff", 0]]);
    body = dpClaw(4.6, 5.6, 7) + dpPrism("u", 6, -2.6, 3, 15.4, true) + dpPrism("l", 6, 2.6, 3, 15.4, true)
      + `<path d="M15.4 -2.6L19.4 0M15.4 2.6L19.4 0" stroke="#ffffff" stroke-width=".5" opacity=".8"/>`
      + `<path d="M18.2 0L19.8 -1.4L21.6 0L19.8 1.4Z" fill="#efe8ff" stroke="#8a6cf0" stroke-width=".3"/><circle cx="19.8" cy="0" r="2.4" fill="url(#$fo)">${pulse}</circle>`;
  } else if (t === 2){   // 虹の輪: 水晶のまわりを 7 色のかけらが回る
    body = dpClaw(4.6, 4.8, 8.4) + `<ellipse cx="11.5" cy="0" rx="8.6" ry="7.6" fill="none" stroke="url(#$gd)" stroke-width=".7" opacity=".9"/>`
      + dpPrism("m", 6.2, 0, 5, PRISM_TIP, true)
      + `<g>${spin(6)}${DP_RAINBOW.map((c, k) => { const a = k / 7 * 360 - 90, [x, y] = npt(a, 8.1, 11.5, 0).split(" "); return `<path d="M${nf(+x)} ${nf(+y - 1.1)}L${nf(+x + 0.8)} ${y}L${nf(+x)} ${nf(+y + 1.1)}L${nf(+x - 0.8)} ${y}Z" fill="${c}" stroke="#ffffff" stroke-width=".2"/>`; }).join("")}</g>`;
    defs += SV.lin("gd", 0, -5, 0, 5, DP_GOLD);
  } else {   // 光の冠: 大きなブリリアントカットの宝石と金の冠、まわりに虹の後光
    defs = SV.rad("ha", 13.5, 0, 13, [[0.3, "#ffffff", 0.5], [0.5, "#ffe0f6", 0.3], [0.62, "#c4f0ff", 0.25], [0.78, "#d8c8ff", 0.18], [1, "#a98cff", 0]])
      + SV.lin("g1", 0, -7, 0, 0, [[0, "#ffffff"], [1, "#c6b2ff"]]) + SV.lin("g2", 0, 0, 0, 7, [[0, "#8f70f0"], [1, "#2a1870"]]);
    aura = `<circle cx="13.5" cy="0" r="13" fill="url(#$ha)">${pulse}</circle>`
      + DP_RAINBOW.map((c, k) => `<circle cx="13.5" cy="0" r="${nf(9.6 + k * 0.42)}" fill="none" stroke="${c}" stroke-width=".22" opacity=".55"/>`).join("");
    const crown = [-1, 1].map(s => `<path d="M4.2 ${s * 2}L6 ${s * 8.6}L8.4 ${s * 6}L10.4 ${s * 10.2}L12.4 ${s * 6.4}L14.6 ${s * 9.2}L15.4 ${s * 4.6}L9 ${s * 3.2}Z" fill="url(#$gd)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>`
      + `<circle cx="10.4" cy="${s * 10.2}" r=".8" fill="${s < 0 ? "#ff4b6e" : "#4ad2ff"}" stroke="#fff" stroke-width=".2"/>`).join("");
    body = crown + `<path d="M7.4 0L12 -6.6L18 -6.6L${PRISM_TIP + 3} 0L18 6.6L12 6.6Z" fill="#5a3fc0"/>
      <path d="M7.4 0L12 -6.6L18 -6.6L${PRISM_TIP + 3} 0L15 0Z" fill="url(#$g1)"/><path d="M7.4 0L12 6.6L18 6.6L${PRISM_TIP + 3} 0L15 0Z" fill="url(#$g2)"/>
      <path d="M12 -6.6L13.4 0L18 -6.6M12 6.6L13.4 0L18 6.6M7.4 0H${PRISM_TIP + 3}M13.4 0L15 0" stroke="#efe8ff" stroke-width=".3" opacity=".8" fill="none"/>
      ${DP_RAINBOW.map((c, k) => `<path d="M13.4 0L${PRISM_TIP + 2.4} ${nf((k - 3) * 0.5)}" stroke="${c}" stroke-width=".45"/>`).join("")}
      <path d="M7.4 0L12 -6.6L18 -6.6L${PRISM_TIP + 3} 0L18 6.6L12 6.6Z" fill="none" stroke="#ffffff" stroke-width=".45" stroke-linejoin="round"/>
      ${natGlint(11.6, -3.6, 2.4, 1)}${natGlint(17.4, 2.8, 1.4, 0.8)}`;
    defs += SV.lin("gd", 0, -10, 0, 10, DP_GOLD);
  }
  if (t !== 2 && t !== 3) defs += SV.lin("gd", 0, -6, 0, 6, DP_GOLD);
  return `<defs>${DP_HB()}${defs}${SV.rad("ex", PRISM_TIP, 0, 3, [[0, "#ffffff"], [0.5, "#f0e8ff", 0.7], [1, "#c6b2ff", 0]])}</defs>
  ${aura}${dpHub()}
  <rect x="3.2" y="-4.9" width="1.9" height="9.8" rx=".7" fill="url(#$gd)" stroke="#5e3c02" stroke-width=".25"/>
  ${body}
  <circle cx="${PRISM_TIP}" cy="0" r="2.2" fill="url(#$ex)">${pulse}</circle>`;
}
defSVG("equip/ray_prism", [-1, -6.4, 23.4, 12.8], (a) => prismGun(0, a.anim), { canvas: true, dom: true });
defAwake("equip/ray_prism", [[-1, -7.2, 24.6, 14.4], [-1, -8.8, 24.8, 17.6], [-1, -13.6, 29, 27.2]], (a, t) => prismGun(t, a.anim), { canvas: true, dom: true });
// 跳ね返った所の虹 (6 本の光とまるい光)
defSVG("fx/prism_hit", [-10, -10, 20, 20], () => `<defs>${SV.rad("g", 0, 0, 9, [[0, "#ffffff"], [0.3, "#f3ecff", 0.8], [1, "#b99aff", 0]])}</defs>
  <circle r="9" fill="url(#$g)"/>${DP_RAINBOW.slice(0, 6).map((c, k) => `<path d="M0 0L${npt(k * 60 + 8, 9.4)}" stroke="${c}" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>`).join("")}
  ${natGlint(0, 0, 4.2, 1)}`, { canvas: true });
// ミラーボール (回る水晶の玉。面ごとに明るさを変える)
defSVG("fx/mirror_ball", [-9, -9, 18, 18], () => {
  let f = "";
  for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++){
    const y0 = -6 + r * 2.4, x0 = -6 + q * 2.4, d = Math.hypot(x0 + 1.2, y0 + 1.2);
    if (d > 6.4) continue;
    const l = 0.35 + 0.6 * Math.max(0, 1 - Math.hypot(x0 + 3, y0 + 3) / 9);
    f += `<rect x="${nf(x0 + 0.15)}" y="${nf(y0 + 0.15)}" width="2.1" height="2.1" fill="${DP_RAINBOW[(r * 2 + q) % 7]}" opacity="${nf(0.25 + l * 0.35)}"/>`;
  }
  return `<defs>${SV.rad("b", -2.4, -2.6, 8, [[0, "#ffffff"], [0.4, "#d8ccff"], [1, "#3c2a86"]])}<clipPath id="$c"><circle r="6.4"/></clipPath></defs>
  <circle r="6.4" fill="url(#$b)"/><g clip-path="url(#$c)">${f}</g>
  <circle r="6.4" fill="none" stroke="#f2ecff" stroke-width=".4"/>${natGlint(-2.4, -2.6, 2.4, 1)}${natGlint(3.6, 3, 1.2, 0.7)}`;
}, { canvas: true });

/* ---------- 苔の灯 (ボム。苔石) ----------
   苔のむした石の玉。上に苔がかぶさり、黄緑の胞子の粒が光る。玉の半径 r (土爆弾と同じ BOMB_BALL_R) */
function mossBall(p, t, r){
  const f = v => nf(v * r / 3.4);
  const cap = natBlob([[200, 2.6], [225, 3.3], [250, 3.6], [270, 3.7], [292, 3.5], [318, 3.3], [342, 2.6], [10, 1.6], [90, 0.4], [170, 1.6]].map(([a, q]) => [a, q * r / 3.4]));
  const spores = [[-1.6, -2.2], [0.8, -2.9], [2.2, -1.4], [-2.4, -0.4], [0.2, -1.6]].map(([x, y], k) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.32 + (k % 2) * 0.12)}" fill="#f4ff9a"/>`).join("");
  let top = "", aura = "", core = `<circle cx="${f(0.9)}" cy="${f(0.9)}" r="${f(0.75)}" fill="url(#$${p}c)" stroke="#203812" stroke-width="${f(0.12)}"/>`;
  if (t === 1){   // 芽吹き: 双葉が出る
    top = `<path d="M${f(0)} ${f(-3.2)}Q${f(0.3)} ${f(-4.6)} ${f(0.1)} ${f(-5.4)}" stroke="#4f9a2a" stroke-width="${f(0.35)}" fill="none" stroke-linecap="round"/>
      <path d="M${f(0.1)} ${f(-5.2)}C${f(-1)} ${f(-6.4)} ${f(-2.6)} ${f(-5.8)} ${f(-2.8)} ${f(-4.8)}C${f(-1.8)} ${f(-4.4)} ${f(-0.6)} ${f(-4.6)} ${f(0.1)} ${f(-5.2)}Z" fill="url(#$${p}l)" stroke="#2a5a14" stroke-width="${f(0.12)}"/>
      <path d="M${f(0.2)} ${f(-5.3)}C${f(1.2)} ${f(-6.6)} ${f(2.8)} ${f(-6.2)} ${f(3)} ${f(-5.2)}C${f(2)} ${f(-4.7)} ${f(0.8)} ${f(-4.8)} ${f(0.2)} ${f(-5.3)}Z" fill="url(#$${p}l)" stroke="#2a5a14" stroke-width="${f(0.12)}"/>`;
  } else if (t === 2){   // 苔の灯籠: つるの籠の中で芯が光る
    aura = `<circle r="${f(5)}" fill="url(#$${p}a)"/>`;
    core = `<circle r="${f(1.6)}" fill="url(#$${p}c)"/>`;
    top = [-1, 1].map(s => `<path d="M0 ${f(-3.6)}C${f(s * 3.2)} ${f(-2.6)} ${f(s * 3.4)} ${f(2)} 0 ${f(3.6)}" stroke="#3f8a24" stroke-width="${f(0.4)}" fill="none"/>`).join("")
      + `<path d="M0 ${f(-3.6)}V${f(3.6)}" stroke="#3f8a24" stroke-width="${f(0.35)}"/><path d="M${f(-1.4)} ${f(-4.4)}Q0 ${f(-5.4)} ${f(1.4)} ${f(-4.4)}" stroke="#7fc94a" stroke-width="${f(0.5)}" fill="none" stroke-linecap="round"/>`
      + `<circle cx="0" cy="${f(-4.9)}" r="${f(0.55)}" fill="#f4ff9a"/>`;
  } else if (t === 3){   // 苔の精: シダの冠と光るキノコと花
    aura = `<circle r="${f(6)}" fill="url(#$${p}a)"/>`;
    core = `<circle r="${f(1.7)}" fill="url(#$${p}c)"/>`;
    const frond = (s) => { let d = `M0 ${f(-3)}C${f(s * 1.6)} ${f(-5.6)} ${f(s * 4)} ${f(-6)} ${f(s * 5)} ${f(-4.2)}`; for (let k = 1; k <= 4; k++){ const q = k / 5; d += `M${f(s * 5 * q)} ${f(-3 - 2.6 * Math.sin(q * 3))}l${f(s * 0.5)} ${f(-0.9)}`; } return `<path d="${d}" stroke="#5fbf34" stroke-width="${f(0.35)}" fill="none" stroke-linecap="round"/>`; };
    top = frond(-1) + frond(1)
      + `<path d="M${f(-1.2)} ${f(-3.1)}V${f(-4.4)}" stroke="#e8f4d8" stroke-width="${f(0.35)}"/><ellipse cx="${f(-1.2)}" cy="${f(-4.6)}" rx="${f(0.9)}" ry="${f(0.5)}" fill="#c6ff7a"/>`
      + `<path d="M${f(1.3)} ${f(-3.2)}V${f(-4.1)}" stroke="#e8f4d8" stroke-width="${f(0.3)}"/><ellipse cx="${f(1.3)}" cy="${f(-4.3)}" rx="${f(0.7)}" ry="${f(0.4)}" fill="#9affd8"/>`
      + avRing(5, 0.5 * r / 3.4, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y + 4.8 * r / 3.4 * -1)}" r="${f(0.42)}" fill="#ffe0f4"/>`, 18) + `<circle cx="0" cy="${f(-4.8)}" r="${f(0.32)}" fill="#ffd24a"/>`;
  }
  return `<defs>
    ${SV.rad(p + "s", -r * 0.35, -r * 0.4, r * 1.35, [[0, "#c9cfb6"], [0.45, "#7c8868"], [1, "#2a3320"]])}
    ${SV.lin(p + "m", 0, -r, 0, r * 0.2, [[0, "#c8f27a"], [0.5, "#6fbf3a"], [1, "#2f6a1c"]])}
    ${SV.lin(p + "l", 0, -6 * r / 3.4, 0, -4 * r / 3.4, [[0, "#d8ff8a"], [1, "#3f8a24"]])}
    ${SV.radBox(p + "c", [[0, "#ffffff"], [0.4, "#efff9a"], [1, "#7fdc3a"]])}
    ${SV.radBox(p + "a", [[0, "#efff9a", 0.55], [0.5, "#9aff6a", 0.22], [1, "#3fd17a", 0]])}
  </defs>
  ${aura}
  <circle r="${r}" fill="url(#$${p}s)" stroke="#1c2416" stroke-width="${f(0.14)}"/>
  <path d="M${f(-2.4)} ${f(1.6)}l${f(1.2)} ${f(0.5)}M${f(1.8)} ${f(2.2)}l${f(0.8)} ${f(-0.7)}" stroke="#3a4430" stroke-width="${f(0.2)}"/>
  ${t >= 2 ? "" : core}
  <path d="${cap}" fill="url(#$${p}m)" stroke="#24501a" stroke-width="${f(0.14)}"/>
  <path d="M${f(-2.4)} ${f(-1.2)}q${f(0.4)} ${f(0.9)} ${f(0.1)} ${f(1.5)}M${f(2.6)} ${f(-1)}q${f(-0.2)} ${f(0.8)} ${f(0.2)} ${f(1.3)}" stroke="#4f9a2a" stroke-width="${f(0.35)}" fill="none" stroke-linecap="round"/>
  ${t >= 2 ? core : ""}
  ${spores}${top}
  ${SV.shine(`M${f(-2)} ${f(-1.9)}Q${f(-1.2)} ${f(-3)} ${f(0)} ${f(-3.1)}`, f(0.22), 0.55)}`;
}
const mossInRack = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${mossBall(p, t, BOMB_BALL_R)}</g>`;
defSVG("equip/moss_ball", [-4.2, -4.2, 8.4, 8.4], () => mossBall("m", 0, BOMB_BALL_R), { canvas: true, dom: true });
defAwake("equip/moss_ball", [[-4.6, -6.4, 9.6, 10.8], [-5.4, -5.6, 10.8, 10.8], [-6.4, -6.6, 12.8, 12.8]], (a, t) => mossBall("m", t, BOMB_BALL_R), { canvas: true, dom: true });
defSVG("equip/bomb_moss", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + mossInRack("a", -BOMB_RACK_X, 0) + mossInRack("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_moss", [[-7, -6.4, 14, 12.2], [-6.8, -6.2, 13.6, 12.2], [-7.6, -6.8, 15.2, 13.6]], (a, t) => avRack("r", t) + mossInRack("a", -BOMB_RACK_X, t) + mossInRack("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所: 黄緑の光と、まわりへ飛ぶ苔のかたまり・胞子
defSVG("fx/moss_burst", FXB, () => `<defs>${SV.rad("b", 0, 0, 16, [[0, "#ffffe0", 0.95], [0.3, "#d8ff7a", 0.75], [0.7, "#6fd14a", 0.45], [1, "#2f8a3a", 0]])}</defs>
  <circle r="16" fill="url(#$b)"/>
  <g fill="#5fbf34" stroke="#24501a" stroke-width=".35">${avRing(9, 12.5, (x, y, k) => `<path d="${natBlob([[0, 1.6 + (k % 3) * 0.4], [90, 1.2], [180, 1.7], [270, 1.3]]).replace(/(-?\d+\.\d+) (-?\d+\.\d+)/g, (m, a, b) => `${nf(+a + x)} ${nf(+b + y)}`)}"/>`, 12)}</g>
  <g fill="#f4ff9a">${avRing(12, 8, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.6 + (k % 3) * 0.3}"/>`, 4)}</g>
  <circle r="4" fill="#ffffe8" opacity=".8"/>`, { canvas: true });
// 飛ぶ胞子 (光る粒)
defSVG("fx/moss_spore", [-5, -5, 10, 10], `<defs>${SV.rad("g", 0, 0, 5, [[0, "#ffffff"], [0.3, "#f0ff9a", 0.95], [0.65, "#9aff5a", 0.45], [1, "#3fd17a", 0]])}</defs>
  <circle r="5" fill="url(#$g)"/><circle r="1.4" fill="#5fbf34" stroke="#ffffff" stroke-width=".3"/>`, { canvas: true });
// 苔の灯の光 (足して光らせる。半径 16 = 苔の灯の半径)
defSVG("fx/moss_lamp", FXB, `<defs>${SV.rad("g", 0, 0, 16, [[0, "#f4ffb0", 0.5], [0.35, "#b8ff6a", 0.26], [0.7, "#5fe08a", 0.1], [1, "#3fd17a", 0]])}</defs><circle r="16" fill="url(#$g)"/>`, { canvas: true });
// 苔の灯の株 (+y が星の中心の向き = 床。光る球の付いた細い茎が揺れずに立つ)
defSVG("fx/moss_tuft", [-10, -9, 20, 13], () => {
  const stalks = [[-5.2, -4.6], [-2.4, -7], [0.6, -5.6], [3.2, -7.8], [5.8, -4.2]].map(([x, y], k) =>
    `<path d="M${x} 1.2Q${nf(x + (k % 2 ? 0.8 : -0.8))} ${nf(y / 2)} ${x} ${y}" stroke="#7fbf4a" stroke-width=".45" fill="none"/><circle cx="${x}" cy="${y}" r="${1 + (k % 2) * 0.3}" fill="url(#$o)"/>`).join("");
  return `<defs>${SV.lin("m", 0, -1.5, 0, 3.6, [[0, "#b8f07a"], [0.5, "#5fa83a"], [1, "#1f4a16"]])}${SV.radBox("o", [[0, "#ffffff"], [0.45, "#f4ff9a"], [1, "#8ae04a", 0.4]])}</defs>
  ${stalks}
  <path d="M-9 3.6C-8.6 .2 -6.4 -1.4 -4.4 -.6C-3.4 -2.4 -.6 -2.6 .6 -1C2 -2.6 5 -2.4 5.8 -.4C7.8 -1 9.4 1 9 3.6Z" fill="url(#$m)" stroke="#1c3a12" stroke-width=".35"/>
  <path d="M-6.8 .6q1 -.6 2 0M-1 -.6q1 -.7 2 0M3.8 -.4q1 -.6 2 .1" stroke="#d8ff9a" stroke-width=".4" fill="none" opacity=".75"/>`;
}, { canvas: true });

/* ---------- 岩盤ハンマー (サブウェポン。岩盤) ----------
   岩盤を削り出した鎚。原点 = 鎚の中心、+x が外側 (機体から遠い方)、-x に鎖の輪。地は紫がかった黒の岩、割れ目が紫に光る */
const DP_ROCK = [[0, "#a49cbc"], [0.38, "#5d566f"], [0.75, "#2e2a3a"], [1, "#15131c"]];
function hammerHeadArt(p, t){
  const eye = (x) => `<circle cx="${x}" cy="0" r="1.5" fill="none" stroke="url(#$${p}i)" stroke-width=".9"/>`;
  const glow = (d, c) => `<path d="${d}" stroke="${c || "#c49aff"}" stroke-width="1.2" opacity=".35" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c ? "#fff0b0" : "#efe0ff"}" stroke-width=".38" fill="none" stroke-linecap="round"/>`;
  const defs = `<defs>${SV.lin(p + "r", 0, -6, 0, 6, DP_ROCK)}${SV.lin(p + "i", 0, -2, 0, 2, [[0, "#e8eef4"], [0.5, "#6d7d8c"], [1, "#1c252e"]])}${SV.lin(p + "g", 0, -7, 0, 7, DP_GOLD)}`
    + `${SV.rad(p + "h", 0, 0, 9, [[0, "#ffe9a0", 0.6], [0.5, "#ff8a2a", 0.25], [1, "#ff5a1a", 0]])}${SV.rad(p + "m", -1.6, -2, 7.4, [[0, "#6a5a6a"], [0.5, "#3a2a2c"], [1, "#120c0e"]])}</defs>`;
  if (t === 0) return `${defs}${eye(-5.6)}
    <path d="M-4.2 -4.2L-2.6 -5.6H3.6L5.2 -4L5.2 4L3.6 5.6H-2.6L-4.2 4.2Z" fill="url(#$${p}r)" stroke="#0e0c14" stroke-width=".4" stroke-linejoin="round"/>
    <path d="M-4.2 -4.2L-2.6 -5.6H3.6L5.2 -4" stroke="#d6cfe6" stroke-width=".4" fill="none" opacity=".7"/>
    <rect x="-2" y="-5.9" width="1.4" height="11.8" rx=".4" fill="url(#$${p}i)"/><rect x="2.2" y="-5.9" width="1.4" height="11.8" rx=".4" fill="url(#$${p}i)"/>
    ${glow("M-.4 -3.4L.8 -1.2L.2 .6L1.4 2.8M.8 -1.2L2 -.4")}`;
  if (t === 1){   // 棘の鎚: 岩の棘が 6 本
    const spikes = avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a - 18, 4.4)}L${npt(a, 7.4 + (k % 2) * 0.6)}L${npt(a + 18, 4.4)}Z" fill="url(#$${p}r)" stroke="#0e0c14" stroke-width=".35" stroke-linejoin="round"/>`, 30);
    return `${defs}${eye(-6.4)}${spikes}
    <circle r="5" fill="url(#$${p}r)" stroke="#0e0c14" stroke-width=".4"/>
    <circle r="5" fill="none" stroke="url(#$${p}i)" stroke-width="1" stroke-dasharray="1.4 1"/>
    ${glow("M-2.2 -2.4L-.4 -.6L-1 1.4L.8 2.6M-.4 -.6L1.8 -1.4")}${SV.shine("M-3.4 -2.6Q-2.4 -3.9 -.8 -4.2", 0.4, 0.5)}`;
  }
  if (t === 2){   // 双頭の鎚: 両側に打つ面、金の帯、まんなかに光る紋
    return `${defs}${eye(-6.2)}
    <path d="M-4.4 -3L-3 -7.4H3L4.4 -3V3L3 7.4H-3L-4.4 3Z" fill="url(#$${p}r)" stroke="#0e0c14" stroke-width=".4" stroke-linejoin="round"/>
    <path d="M-3.8 -7.6H3.8V-5.8H-3.8ZM-3.8 5.8H3.8V7.6H-3.8Z" fill="url(#$${p}g)" stroke="#5e3c02" stroke-width=".25"/>
    <rect x="-4.8" y="-1.6" width="9.6" height="3.2" rx=".5" fill="url(#$${p}g)" stroke="#5e3c02" stroke-width=".25"/>
    <circle r="2.2" fill="#1a1426" stroke="#ffd24a" stroke-width=".35"/>${glow("M0 -1.5L1.3 .8H-1.3Z")}
    ${glow("M-2.6 -5L-1.4 -3.4M2 3.4L2.8 5")}${SV.shine("M-3.6 -3.4L-2.6 -6.8", 0.4, 0.5)}`;
  }
  // 隕星の鎚: 溶けた割れ目の光る丸い岩、まわりに火の粉と金の輪
  return `${defs}<circle r="9" fill="url(#$${p}h)"/>${eye(-7.4)}
    <path d="${natBlob([[0, 6], [40, 5.4], [80, 6.2], [120, 5.6], [160, 6.1], [200, 5.5], [240, 6.2], [280, 5.6], [320, 6]])}" fill="url(#$${p}m)" stroke="#0e0808" stroke-width=".4"/>
    ${glow("M-3.4 -3L-1 -1.2L-1.8 1.4L.4 3.6M-1 -1.2L2.6 -2.2L4.2 -.4M-1.8 1.4L-4.4 2.2M.4 3.6L3 2.4", "#ffb347")}
    <ellipse rx="7.8" ry="2.4" fill="none" stroke="url(#$${p}g)" stroke-width=".7" transform="rotate(-24)"/>
    ${avRing(5, 7.6, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.35 + (k % 2) * 0.25}" fill="#ffd27a"/>`, 12)}
    ${SV.shine("M-4 -2.4Q-3 -4.4 -.8 -4.8", 0.45, 0.4)}`;
}
// 翼の金具 (原点 = 翼の取り付け点。前に回り受けの輪)
const hammerMount = (p) => `<defs>${SV.lin(p + "f", 0, -3, 0, 3, [[0, "#d4dee8"], [0.45, "#566676"], [1, "#1c252e"]])}${SV.lin(p + "o", 0, -2, 0, 2, DP_CU)}</defs>
  <path d="M-1.4 -2.6H2.6L5 -1.2V1.2L2.6 2.6H-1.4Z" fill="url(#$${p}f)" stroke="#c9d6e2" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M-.8 -2.6v5.2" stroke="#ffc83d" stroke-width=".8"/>
  <circle cx="4.2" cy="0" r="1.6" fill="url(#$${p}o)" stroke="#2a1206" stroke-width=".3"/><circle cx="4.2" cy="0" r=".6" fill="#2a1206"/>`;
// 鎖 (x0,y0 → x1,y1 に n 個の輪)
function hammerChain(x0, y0, x1, y1, n){
  let s = "";
  const a = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
  for (let k = 0; k < n; k++){
    const q = (k + 0.5) / n, x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q;
    s += `<ellipse cx="0" cy="0" rx="1.25" ry="${k % 2 ? 0.45 : 0.8}" fill="none" stroke="#8c96a8" stroke-width=".42" transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})"/>`;
  }
  return s;
}
// 左右の翼にハンマー (DOM。下の翼は上下を返す)
const hammerSide = (p, s, t) => `<g transform="translate(0 ${s * BLADE_ROOT_Y})">${hammerMount(p + "m")}${hammerChain(5.4, 0, 10, s * 4.6, 4)}`
  + `<g transform="translate(12.4 ${s * 6.6}) rotate(${s * 40}) scale(.62)">${hammerHeadArt(p + "h", t)}</g></g>`;
defSVG("equip/hammer_bedrock", [-2, -24, 19.6, 48], () => hammerSide("u", -1, 0) + hammerSide("l", 1, 0), { dom: true });
defAwake("equip/hammer_bedrock", [[-2, -25, 20.4, 50], [-2, -25, 20.4, 50], [-2, -26, 21.4, 52]], (a, t) => hammerSide("u", -1, t) + hammerSide("l", 1, t), { dom: true });
// 一覧のアイコン: 金具・鎖・ハンマー 1 つ
const hammerOne = (t) => `<g transform="translate(0 4)">${hammerMount("m")}</g>${hammerChain(5.4, 4, 9.4, -0.6, 4)}<g transform="translate(11.6 -2.6) rotate(-40) scale(.72)">${hammerHeadArt("h", t)}</g>`;
defSVG("equip/hammer_bedrock_one", [-2, -9, 19.4, 16], () => hammerOne(0), { canvas: true, dom: true });
defAwake("equip/hammer_bedrock_one", [[-2, -9.6, 20, 17], [-2, -9.8, 20, 17], [-2, -10.6, 21, 18]], (a, t) => hammerOne(t), { canvas: true, dom: true });
// キャンバス用の部品
defSVG("equip/hammer_mount", [-2, -3, 7.8, 6], () => hammerMount("m"), { canvas: true });
defSVG("equip/hammer_head", [-7.4, -6.4, 13, 12.8], () => hammerHeadArt("h", 0), { canvas: true });
defAwake("equip/hammer_head", [[-8, -8.2, 16.2, 16.4], [-8, -8, 13, 16], [-9, -9, 18, 18]], (a, t) => hammerHeadArt("h", t), { canvas: true });
defSVG("fx/hammer_link", [-1.8, -1.1, 3.6, 2.2], `<ellipse rx="1.25" ry=".75" fill="none" stroke="#2a2c36" stroke-width=".62"/><ellipse rx="1.25" ry=".75" fill="none" stroke="#a8b2c4" stroke-width=".34"/>`, { canvas: true });
// 星の環の石 (小さな岩盤の星。まんなかが紫に光る)
defSVG("fx/hammer_star", [-6, -6, 12, 12], () => `<defs>${SV.lin("r", 0, -5, 0, 5, DP_ROCK)}${SV.rad("g", 0, 0, 6, [[0, "#ffffff", 0.9], [0.35, "#c49aff", 0.5], [1, "#8f6cff", 0]])}</defs>
  <circle r="6" fill="url(#$g)"/>
  <path d="M0 -4.6L1.3 -1.6L4.4 -1.4L2 .8L2.7 4L0 2.3L-2.7 4L-2 .8L-4.4 -1.4L-1.3 -1.6Z" fill="url(#$r)" stroke="#0e0c14" stroke-width=".35" stroke-linejoin="round"/>
  <circle r="1" fill="#efe0ff"/>`, { canvas: true });
