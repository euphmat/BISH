"use strict";
/* =========================================================
   svg/equip-steam.js - 組み合わせの装備の SVG アセット (ユーザーの指示: 既存の素材を複数組み合わせて新装備)

   作りのきまりは svg/equip.js と同じ (原点 = スロットの取り付け点・+x が機首・光は左上から・上から見た絵。args.anim = DOM 用の動き / args.off = キャンバスのコマ)
     蒸気ドリル (機首): equip/drill_steam (コマ off) / equip/steam_glow (圧の計器の光。原点 = 計器の中心)
                        段 (defAwake): 真鍮のボイラー → ツインピストン → 安全弁と銅の配管 → 双煙突と金のビット
                        fx/awk_vent (圧力解放・湯気) / fx/awk_geyser (間欠泉)。アイコン awk/drill_steam_1〜3
   どの段も 1 つの関数 (段 t = 0〜3) から作る。ビットの溝はスターター・ドリルと同じ DRILL_PITCH で流れる (render/art-steam.js が DRILL_FRAMES コマ焼く)
   ========================================================= */

// 真鍮・銅・鋼の色 (光は左上から = 上 (−y) が明るい)
const ST_BRASS = [[0, "#fff4c8"], [0.28, "#f0c460"], [0.62, "#b07a22"], [1, "#4e3008"]];
const ST_COPPER = [[0, "#ffe0c0"], [0.4, "#e08a4a"], [0.75, "#9a4a1a"], [1, "#3e1806"]];
const ST_STEEL = [[0, "#ffffff"], [0.28, "#dbe3ea"], [0.62, "#7d8c9b"], [1, "#27313b"]];
const ST_GOLD = [[0, "#fffbe0"], [0.3, "#ffd84a"], [0.7, "#c48a10"], [1, "#5e3c02"]];
// 段ごとの先端・計器 (render/art-steam.js も使う)
const STEAM_TIP = [22, 22, 23, 25.4];
const STEAM_GAUGE = [[6.8, 0], [6.8, 0], [7.2, 0], [7.6, 0]];
// 鋲 (リベット) を並べる
const stRivets = (x, y0, y1, n, r) => { let s = ""; for (let k = 0; k < n; k++){ const y = y0 + (y1 - y0) * k / (n - 1); s += `<circle cx="${nf(x)}" cy="${nf(y)}" r="${r}" fill="#fff0c0" stroke="#5a3a0a" stroke-width=".15"/>`; } return s; };
// 圧の計器 (上から見た文字盤。針は赤い所の手前)
const stGauge = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r + 0.55}" fill="url(#$br)" stroke="#3e2606" stroke-width=".3"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="#f6f0e0" stroke="#5a3a0a" stroke-width=".25"/>
  <path d="M${nf(x + r * 0.55)} ${nf(y - r * 0.55)}A${r * 0.78} ${r * 0.78} 0 0 1 ${nf(x + r * 0.78)} ${nf(y + r * 0.05)}" stroke="#d2302a" stroke-width="${nf(r * 0.28)}" fill="none"/>
  <path d="M${x} ${y}L${nf(x + r * 0.62)} ${nf(y - r * 0.34)}" stroke="#20160a" stroke-width=".32" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r=".32" fill="#20160a"/>`;
// ボイラーの湯気の口 (上から見た管の口)
const stPipe = (x, y, r) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${r}" fill="url(#$bb)" stroke="#3e2606" stroke-width=".3"/><circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(r * 0.55)}" fill="#1a1008"/>`;

function steamDrill(t, off, anim){
  const tip = STEAM_TIP[t], [gx, gy] = STEAM_GAUGE[t];
  const bx0 = t >= 2 ? 2.8 : 3.2, bx1 = t >= 2 ? 11 : 10.4, bh = t >= 2 ? 5.6 : 5.1;   // ボイラー
  const cx0 = bx1 + 1.2, cw = t === 3 ? 5 : 4.5;                                      // ビットの根もと・太さ
  // ビットの溝 (先端へ流れる)
  let fl = "", hl = "";
  for (let k = -1; k <= 6; k++){
    const x = cx0 - 2 + k * DRILL_PITCH + (off || 0);
    fl += `M${nf(x)} ${-cw - 0.6}L${nf(x + 1.4)} ${-cw - 0.6}L${nf(x + 4.3)} ${cw + 0.6}L${nf(x + 2.9)} ${cw + 0.6}Z`;
    hl += `M${nf(x + 1.4)} ${-cw - 0.6}L${nf(x + 4.3)} ${cw + 0.6}`;
  }
  const flow = anim ? `<animateTransform attributeName="transform" type="translate" from="0 0" to="${DRILL_PITCH} 0" dur="0.36s" repeatCount="indefinite"/>` : "";
  const cone = `M${nf(cx0)} ${-cw}L${tip} 0L${nf(cx0)} ${cw}Z`;
  // 段ごとの飾り
  let back = "", mid = "", front = "";
  if (t >= 1){   // ツインピストン: ボイラーの両わきのシリンダーから、ビットの根もとの輪へ棒が伸びる
    const py = bh + 1.8, ph = 1.5, px0 = bx0 + 1.2, px1 = bx1 - 0.6;
    for (const s of [-1, 1]){
      back += `<rect x="${nf(px1 - 0.4)}" y="${nf(s * py - 0.45)}" width="${nf(cx0 - px1 + 1.4)}" height=".9" rx=".4" fill="url(#$sb)" stroke="#27313b" stroke-width=".18"/>`;
      mid += `<rect x="${nf(px0)}" y="${nf(s * py - ph)}" width="${nf(px1 - px0)}" height="${ph * 2}" rx="${ph}" fill="url(#$sb)" stroke="#27313b" stroke-width=".3"/>
        <path d="M${nf(px0 + 1)} ${nf(s * py - ph * 0.55)}H${nf(px1 - 1)}" stroke="#ffffff" stroke-width=".35" opacity=".7"/>
        <rect x="${nf(px0 + 1.6)}" y="${nf(s * py - ph - 0.2)}" width=".7" height="${ph * 2 + 0.4}" fill="url(#$bb)"/><rect x="${nf(px1 - 2.3)}" y="${nf(s * py - ph - 0.2)}" width=".7" height="${ph * 2 + 0.4}" fill="url(#$bb)"/>`;
    }
  }
  if (t >= 2){   // 銅の配管 (ボイラーの後ろから両わきを回ってビットの根もとへ) と、赤い安全弁
    for (const s of [-1, 1]) back += `<path d="M${nf(bx0 + 0.6)} ${nf(s * (bh - 1))}C${nf(bx0 - 1.6)} ${nf(s * (bh + 4.8))} ${nf(cx0 - 3)} ${nf(s * (bh + 5.2))} ${nf(cx0 + 0.6)} ${nf(s * (cw - 0.4))}" stroke="#3e1806" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M${nf(bx0 + 0.6)} ${nf(s * (bh - 1))}C${nf(bx0 - 1.6)} ${nf(s * (bh + 4.8))} ${nf(cx0 - 3)} ${nf(s * (bh + 5.2))} ${nf(cx0 + 0.6)} ${nf(s * (cw - 0.4))}" stroke="url(#$cu)" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    const vx = t === 3 ? bx1 - 1.5 : bx0 + 1.9, vy = t === 3 ? -3.9 : -3.3, vr = t === 3 ? 1.3 : 1.6;
    front += `<circle cx="${nf(vx)}" cy="${vy}" r="${vr}" fill="none" stroke="#5a0c0a" stroke-width="1"/><circle cx="${nf(vx)}" cy="${vy}" r="${vr}" fill="none" stroke="#e8403a" stroke-width=".55"/>
      <path d="M${nf(vx - vr)} ${vy}H${nf(vx + vr)}M${nf(vx)} ${nf(vy - vr)}V${nf(vy + vr)}" stroke="#c0302a" stroke-width=".4"/><circle cx="${nf(vx)}" cy="${vy}" r=".5" fill="url(#$bb)"/>
      <path d="M${nf(vx - vr * 0.7)} ${nf(vy - vr * 0.7)}A${vr} ${vr} 0 0 1 ${nf(vx + vr * 0.3)} ${nf(vy - vr)}" stroke="#ffb0a0" stroke-width=".3" fill="none"/>`;
  }
  if (t === 3){   // 双煙突 (火の粉が光る) と、金の飾り輪
    for (const s of [-1, 1]) front += `<circle cx="${nf(bx0 + 1.9)}" cy="${nf(s * 3.6)}" r="1.7" fill="url(#$ab)" stroke="#5e3c02" stroke-width=".3"/>
      <circle cx="${nf(bx0 + 1.9)}" cy="${nf(s * 3.6)}" r="1.05" fill="#1a0c04"/><circle cx="${nf(bx0 + 1.9)}" cy="${nf(s * 3.6)}" r=".7" fill="url(#$em)"/>`;
  } else if (t < 2) front += stPipe(bx0 + 1.6, -3.4, 1.15);
  // ビットの根もとの輪 (段 2 から金の歯の輪)
  const collar = `<rect x="${nf(bx1 - 0.2)}" y="${nf(-cw - 0.7)}" width="1.9" height="${nf(cw * 2 + 1.4)}" rx=".6" fill="url(#${t === 3 ? "$au" : "$br"})" stroke="#3e2606" stroke-width=".28"/>`;
  const rings = t >= 2 ? `<path d="M${nf(cx0 + (tip - cx0) * 0.34)} ${nf(-cw * 0.68)}V${nf(cw * 0.68)}M${nf(cx0 + (tip - cx0) * 0.62)} ${nf(-cw * 0.4)}V${nf(cw * 0.4)}" stroke="url(#$au)" stroke-width=".9"/>` : "";
  return `<defs>
    ${DP_HB()}
    ${SV.lin("br", 0, -bh, 0, bh, ST_BRASS)}
    ${SV.lin("cu", 0, -bh - 5, 0, bh + 5, ST_COPPER)}
    ${SV.lin("bt", 0, -cw, 0, cw, t === 3 ? ST_GOLD : ST_STEEL)}
    ${SV.lin("au", 0, -cw, 0, cw, ST_GOLD)}
    ${SV.radBox("em", [[0, "#ffffff"], [0.4, "#ffd06a"], [1, "#ff5a1a"]])}
    <linearGradient id="$sb" x1="0" y1="0" x2="0" y2="1">${svgStops(ST_STEEL)}</linearGradient>
    <linearGradient id="$bb" x1="0" y1="0" x2="0" y2="1">${svgStops(ST_BRASS)}</linearGradient>
    <linearGradient id="$ab" x1="0" y1="0" x2="0" y2="1">${svgStops(ST_GOLD)}</linearGradient>
    <clipPath id="$cn"><path d="${cone}"/></clipPath>
  </defs>
  ${back}
  ${dpHub()}
  ${mid}
  <rect x="${bx0}" y="${-bh}" width="${nf(bx1 - bx0)}" height="${bh * 2}" rx="${nf(bh * 0.55)}" fill="url(#$br)" stroke="#3e2606" stroke-width=".35"/>
  <rect x="${nf(bx0 + 1.6)}" y="${nf(-bh - 0.15)}" width=".9" height="${nf(bh * 2 + 0.3)}" fill="url(#$cu)"/><rect x="${nf(bx1 - 2.4)}" y="${nf(-bh - 0.15)}" width=".9" height="${nf(bh * 2 + 0.3)}" fill="url(#$cu)"/>
  ${stRivets(bx0 + 0.75, -bh + 1.6, bh - 1.6, 4, 0.28)}${stRivets(bx1 - 0.75, -bh + 1.6, bh - 1.6, 4, 0.28)}
  <path d="M${nf(bx0 + 1)} ${nf(-bh + 0.7)}H${nf(bx1 - 1)}" stroke="#fffbe8" stroke-width=".45" opacity=".8"/>
  ${stGauge(gx, gy, t >= 2 ? 2.5 : 2.2)}
  ${collar}
  <path d="${cone}" fill="url(#$bt)"/>
  <g clip-path="url(#$cn)"><g>${flow}
    <path d="${fl}" fill="#17212c" fill-opacity=".5"/>
    <path d="${hl}" stroke="#ffffff" stroke-opacity=".5" stroke-width=".35" fill="none"/>
  </g></g>
  ${rings}
  <path d="${cone}" fill="none" stroke="${t === 3 ? "#fff6c8" : "#eef5fb"}" stroke-width=".45" stroke-linejoin="round"/>
  <circle cx="${nf(tip - 0.8)}" cy="0" r=".7" fill="#ffffff"/>
  ${front}`;
}
defSVG("equip/drill_steam", [-1, -8, 24, 16], (a) => steamDrill(0, a.off, a.anim), { canvas: true, dom: true });
defAwake("equip/drill_steam", [[-1, -9.4, 24.2, 18.8], [-1, -12.4, 25, 24.8], [-1, -12.4, 27.4, 24.8]], (a, t) => steamDrill(t, a.off, a.anim), { canvas: true, dom: true });
// 圧の計器の光 (原点 = 計器の中心。圧が満ちるほど明るく: render/art-steam.js)
defSVG("equip/steam_glow", [-5, -5, 10, 10], `<defs>${SV.rad("g", 0, 0, 5, [[0, "#ffffff"], [0.25, "#ffd08a", 0.9], [0.6, "#ff6a2a", 0.45], [1, "#ff3a1a", 0]])}</defs><circle r="5" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (render/awake-fx.js の AWK_FX_ART。半径 16) ---------- */
// 湯気・圧力解放: やわらかな白い湯気のかたまりが、まるく広がる
defSVG("fx/awk_vent", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.75], [0.5, "#f2f4f8", 0.45], [1, "#dfe6ee", 0]])}${SV.radBox("p", [[0, "#ffffff", 0.95], [0.6, "#eef2f6", 0.6], [1, "#cfd8e2", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  ${avRing(7, 9.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(4.6 + (k % 3) * 0.9)}" fill="url(#$p)"/>`, 12)}
  ${avRing(4, 3.6, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="3.4" fill="url(#$p)"/>`, 40)}`, { canvas: true });
// 間欠泉: 熱い芯から、湯と湯気がまわりへ噴き上がる
defSVG("fx/awk_geyser", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff4d0", 0.95], [0.25, "#ffd08a", 0.6], [0.6, "#e8f4ff", 0.45], [1, "#cfe6ff", 0]])}${SV.radBox("p", [[0, "#ffffff", 0.95], [0.7, "#eaf4ff", 0.55], [1, "#bcd8f2", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity=".8">${avRing(10, 0, (x, y, k, a) => { const [x0, y0] = npt(a, 4).split(" "), [x1, y1] = npt(a, 12 + (k % 2) * 2.5).split(" "); return `<path d="M${x0} ${y0}L${x1} ${y1}"/>`; }, 8)}</g>
  ${avRing(8, 12.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(2.4 + (k % 2) * 1.1)}" fill="url(#$p)"/>`, 26)}
  <g fill="#9fd4ff" stroke="#3f8ad8" stroke-width=".25">${avRing(6, 7.5, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9"/>`, 0)}</g>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (svg/awake-icons.js の awi。24x24) ---------- */
const AWI_BRASS = SV.lin("b", 0, 4, 0, 20, [[0, "#fff4c8"], [0.4, "#e8b44a"], [1, "#6a4210"]]);
// ピストン打ち: 2 本のピストンが岩をたたく
awi("drill_steam", 1, `<defs>${AWI_BRASS}${SV.lin("s", 0, 0, 0, 4, [[0, "#ffffff"], [0.5, "#9aa8b6"], [1, "#2b3641"]])}</defs>
  <rect x="15.6" y="3" width="6.4" height="18" rx="1.4" fill="#8a5a34" stroke="#3a2010" stroke-width=".8"/><path d="M17 7.4l3 1.6M16.8 14.6l3.6-1.2" stroke="#3a2010" stroke-width=".7"/>
  <g transform="translate(0 4.4)"><rect x="2" y="-2.2" width="7" height="4.4" rx="1.4" fill="url(#$b)" stroke="#4e3008" stroke-width=".7"/><rect x="8.6" y="-1" width="6.6" height="2" fill="url(#$s)"/></g>
  <g transform="translate(0 15.8)"><rect x="2" y="-2.2" width="7" height="4.4" rx="1.4" fill="url(#$b)" stroke="#4e3008" stroke-width=".7"/><rect x="8.6" y="-1" width="6.6" height="2" fill="url(#$s)"/></g>
  ${awiStar(15.4, 4.4, 2.8, "#ffe08a")}${awiStar(15.4, 15.8, 2.8, "#ffe08a")}`);
// 圧力解放: 赤い所を振り切った計器から、湯気がはじける
awi("drill_steam", 2, `<defs>${AWI_BRASS}${SV.radBox("p", [[0, "#ffffff"], [0.7, "#eef2f6", 0.8], [1, "#cfd8e2", 0]])}</defs>
  <circle cx="5" cy="5" r="4.2" fill="url(#$p)"/><circle cx="19.4" cy="5.4" r="3.8" fill="url(#$p)"/><circle cx="20" cy="18.6" r="4" fill="url(#$p)"/><circle cx="4.4" cy="18.8" r="3.6" fill="url(#$p)"/>
  <circle cx="12" cy="12" r="7.6" fill="url(#$b)" stroke="#4e3008" stroke-width=".8"/><circle cx="12" cy="12" r="5.8" fill="#f6f0e0" stroke="#5a3a0a" stroke-width=".5"/>
  <path d="M15.4 8.2A5 5 0 0 1 16.8 13" stroke="#d2302a" stroke-width="1.8" fill="none"/><path d="M12 12l4.8 1.2" stroke="#20160a" stroke-width="1" stroke-linecap="round"/><circle cx="12" cy="12" r="1" fill="#20160a"/>`);
// 間欠泉: 地面の割れ目から、湯気の柱が噴き上がる
awi("drill_steam", 3, `<defs>${SV.lin("c", 0, 2, 0, 18, [[0, "#ffffff", 0.2], [0.4, "#f2f6fa"], [1, "#cfe2f4"]])}${SV.radBox("p", [[0, "#ffffff"], [0.7, "#eef2f6", 0.85], [1, "#cfd8e2", 0]])}</defs>
  <path d="M1.6 18.4h20.8v4.2H1.6z" fill="#8a5a34" stroke="#3a2010" stroke-width=".7"/><path d="M10.6 18.4l1.4 2.2 1.4-2.2" fill="#1a0c04" stroke="#3a2010" stroke-width=".5"/>
  <path d="M9.4 18.4C8.6 13 10.8 9 9 3.6 12 6.4 15.4 9.6 14.6 18.4z" fill="url(#$c)" stroke="#a8c6e2" stroke-width=".6"/>
  <circle cx="8.4" cy="5.2" r="3.4" fill="url(#$p)"/><circle cx="14.6" cy="3.8" r="2.8" fill="url(#$p)"/><circle cx="12" cy="8.6" r="2.4" fill="url(#$p)"/>
  <circle cx="4.6" cy="13.6" r="1" fill="#9fd4ff"/><circle cx="19.2" cy="12" r="1.1" fill="#9fd4ff"/><circle cx="17.4" cy="16" r=".8" fill="#9fd4ff"/>`);
