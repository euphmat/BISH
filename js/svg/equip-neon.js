"use strict";
/* =========================================================
   svg/equip-neon.js - ネオンの星の装備の絵 (ユーザーの指示: ネオンの星の武器の開発)
     機首: 時限砲 equip/gun_tick (弾 fx/tick_shell・しぶき fx/tick_hit・口の光 fx/tick_flash・仕掛けた時限弾 fx/tick_bomb と針 fx/tick_hand・はじけ fx/tick_boom)
     両翼: ステンドグラス砲 equip/gun_glass (1 本 equip/gun_glass_one・弾 fx/glass_ball・しぶき fx/glass_hit・口の光 fx/glass_flash・かけら fx/glass_shard)
   色はネオンの星と同じ: 霧の青緑 #5fc9b4 / ガス灯の琥珀 #ffb347 / 緋 #c23a4c / 真鍮 #c99a45 / 錆 #a35a2c。鉄は青みの黒
   どの絵も 1 つの関数 (段 t = 0〜3) から作り、覚醒の段の絵 (_a1〜_a3) は defAwake で同じ関数から作る。
   覚醒の追加効果の絵 fx/awk_cog … (render/awake-fx.js の AWK_FX_ART) とバッジのアイコン awk/<装備>_<段> (24x24) もここ。
   原点 = スロットの取り付け点 (機首のスロット・翼の付け根)。光は左上から。両翼の 1 本の絵は lo (下の翼の版 = グラデーションを上下逆に) を持つ
   ========================================================= */

const NE_BRASS = [[0, "#fff4cf"], [0.3, "#e8c070"], [0.7, "#9a6a24"], [1, "#3a2408"]];
const NE_IRON = [[0, "#9aa6b8"], [0.35, "#4a5468"], [0.75, "#232a36"], [1, "#0c1018"]];
const NE_GOLD = [[0, "#fffbe0"], [0.3, "#ffd84a"], [0.7, "#c48a10"], [1, "#5e3c02"]];
const NE_MIST = [[0, "#e4fff8"], [0.35, "#8ff0dc"], [0.75, "#2f9a88"], [1, "#0c3a34"]];
const NE_AMBER = [[0, "#ffffff"], [0.3, "#ffe2a0"], [0.7, "#ffb347"], [1, "#a05a10"]];
const NE_GLASS = ["#5fe0d0", "#ffb347", "#e0506a", "#9a7aff"];   // 色ガラスの 4 色 (青緑・琥珀・緋・紫)
const neG = (id, y0, y1, st, lo) => SV.lin(id, 0, lo ? y1 : y0, 0, lo ? y0 : y1, st);

// 絵の寸法 (render/art-neon.js も使う。アート単位 = ワールド ÷ SHIP_SCALE)
const TICK_TIP = [18, 18, 18.4, 19.4];     // 時限砲の口 (段ごと。data/equipment.js の muzzles と合わせる: (16.6 + 18) × 0.75 ≒ 26)
const GLASS_TIP = 14.6;                    // ステンドグラス砲の口 (翼の付け根から。サンドガンと同じ)

/* ---------- 時限砲 (機首) ---------- */
// 文字盤 (中心 cx, cy・半径 r)。針は描かない (キャンバスで回す) か、hands で描く
const neDial = (p, cx, cy, r, hands) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#$${p}d)" stroke="#3a2408" stroke-width=".4"/>
  ${avRing(12, r * 0.78, (x, y, k) => `<circle cx="${nf(cx + x)}" cy="${nf(cy + y)}" r="${k % 3 ? 0.18 : 0.3}" fill="#3a2a18"/>`, 0)}
  ${hands ? `<path d="M${cx} ${cy}L${nf(cx + r * 0.55)} ${nf(cy - r * 0.3)}M${cx} ${cy}L${nf(cx - r * 0.1)} ${nf(cy - r * 0.7)}" stroke="#2a1a0c" stroke-width=".35" stroke-linecap="round"/>` : ""}
  <circle cx="${cx}" cy="${cy}" r=".35" fill="#c23a4c"/>`;
function neTick(p, t){
  const tip = TICK_TIP[t], bh = 2.2;
  let s = `<defs>${DP_HB()}${SV.lin(p + "b", 0, -6, 0, 6, t === 3 ? NE_GOLD : NE_BRASS)}${SV.lin(p + "i", 0, -bh, 0, bh, NE_IRON)}
    ${SV.rad(p + "d", -1, -1, 5, [[0, "#fffaf0"], [0.7, "#f0e2c4"], [1, "#b8a280"]])}${SV.radBox(p + "g", [[0, "#ffffff"], [0.4, "#ffe2a0"], [1, "#ffb347", 0]])}</defs>
    ${dpHub()}`;
  // 歯車 (段 1 から: 箱の上下に半分のぞく)
  if (t >= 1) for (const y of [-1, 1]) s += `<g transform="translate(8.6 ${y * 5.4})"><path d="${avRing(8, 2.2, (x, yy, k, a) => `${k ? "L" : "M"}${npt(a - 9, 2.4)}L${npt(a - 9, 1.6)}L${npt(a + 9, 1.6)}L${npt(a + 9, 2.4)}`, 0)}Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".25"/><circle r=".6" fill="#3a2408"/></g>`;
  // 振り子のおもり (段 2 から: 箱の下に)
  if (t >= 2) s += `<path d="M5 4.6V7.6" stroke="#3a2408" stroke-width=".45"/><circle cx="5" cy="8.2" r="1.1" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/>`;
  // 真鍮の時計の箱 (丸い文字盤・上に小さな鐘)
  s += `<rect x="2.2" y="-5.2" width="9" height="10.4" rx="2.2" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".4"/>
    <path d="M3 -4.4H10.4" stroke="#ffffff" stroke-width=".35" opacity=".55" stroke-linecap="round"/>
    ${neDial(p, 6.7, 0, 3.4, true)}
    <path d="M5.4 -5.2C5.4 -6.6 8 -6.6 8 -5.2Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/>`;
  if (t === 3) s += `<circle cx="6.7" cy="0" r="3.9" fill="none" stroke="#7df9ff" stroke-width=".35" opacity=".8"/>`;
  // 砲身 (鉄の筒と真鍮の帯・口)
  s += `<path d="M11 ${-bh}H${tip - 1}L${tip - 0.6} ${-bh + 0.4}V${bh - 0.4}L${tip - 1} ${bh}H11Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>
    <path d="M11.4 ${-bh + 0.5}H${tip - 1.2}" stroke="#ffffff" stroke-width=".3" opacity=".45"/>`;
  for (const x of t >= 1 ? [12.6, 14.6, 16.4] : [13, 15.6]) s += `<rect x="${x}" y="${-bh - 0.35}" width=".8" height="${nf(bh * 2 + 0.7)}" rx=".25" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`;
  if (t === 3) s += `<path d="M${tip - 2.6} -3.2L${tip} -3.8V3.8L${tip - 2.6} 3.2Z" fill="url(#$${p}b)" stroke="#5e3c02" stroke-width=".3"/><ellipse cx="${tip}" cy="0" rx=".6" ry="2.6" fill="url(#$${p}g)"/>`;
  else s += `<rect x="${tip - 1.1}" y="-2.5" width="1.2" height="5" rx=".4" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/><ellipse cx="${tip}" cy="0" rx=".45" ry="1.5" fill="url(#$${p}g)"/>`;
  return s;
}
defSVG("equip/gun_tick", [-1, -6.4, 20.4, 12.8], () => neTick("k", 0), { canvas: true, dom: true });
defAwake("equip/gun_tick", [[-1, -7.4, 20.4, 14.8], [-1, -9.6, 20.6, 19.2], [-1, -9.6, 21.6, 19.2]], (a, t) => neTick("k", t), { canvas: true, dom: true });
// 時限弾 (飛んでいる弾。+x が進む向き): 真鍮の殻と赤い帯
defSVG("fx/tick_shell", [-4.4, -2.4, 7.6, 4.8], `<defs>${SV.lin("b", 0, -1.6, 0, 1.6, NE_BRASS)}</defs>
  <path d="M-3.6 -1.5H1.2C2.6 -1.5 3 0 3 0S2.6 1.5 1.2 1.5H-3.6Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".25"/>
  <rect x="-2.2" y="-1.5" width=".7" height="3" fill="#c23a4c"/><path d="M-3.6 -1.5L-4.2 -2.2M-3.6 1.5L-4.2 2.2" stroke="#3a2408" stroke-width=".4"/>
  <path d="M-3 -.8H1.4" stroke="#ffffff" stroke-width=".3" opacity=".6"/>`, { canvas: true });
// 当たった所: 真鍮の火花
defSVG("fx/tick_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#fff4c0", 0.9], [0.5, "#ffb347", 0.45], [1, "#a05a10", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/>${avRing(6, 7, (x, y, k, a) => `<path d="M${npt(a, 4)}L${npt(a, 10)}" stroke="#ffe2a0" stroke-width=".7" stroke-linecap="round"/>`, 15)}`, { canvas: true });
defSVG("fx/tick_flash", [-5, -5, 10, 10], `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.35, "#ffe2a0", 0.9], [1, "#ffb347", 0]])}</defs><circle r="5" fill="url(#$f)"/>`, { canvas: true });
// 仕掛けた時限弾 (原点 = 中心): 真鍮の小さな置き時計。針は fx/tick_hand をキャンバスで回す。重ねた数は赤い玉 (キャンバス)
defSVG("fx/tick_bomb", [-6, -6, 12, 12], () => `<defs>${SV.lin("b", 0, -5, 0, 5, NE_BRASS)}${SV.rad("d", -1, -1, 4, [[0, "#fffaf0"], [0.7, "#f0e2c4"], [1, "#b8a280"]])}</defs>
  <path d="${avRing(10, 4.6, (x, y, k, a) => `${k ? "L" : "M"}${npt(a - 8, 5.4)}L${npt(a - 8, 4.4)}L${npt(a + 8, 4.4)}L${npt(a + 8, 5.4)}`, 0)}Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".3"/>
  ${neDial("", 0, 0, 3.6, false)}<circle r="4.1" fill="none" stroke="#3a2408" stroke-width=".3"/>`, { canvas: true });
defSVG("fx/tick_hand", [-1, -4, 2, 5], `<path d="M0 .6V-3.2" stroke="#2a1a0c" stroke-width=".55" stroke-linecap="round"/><path d="M0 -2.2V-3.4" stroke="#c23a4c" stroke-width=".55" stroke-linecap="round"/>`, { canvas: true });
// はじけ (原点 = 中心・半径 16): 琥珀の閃光と、時計の文字の輪
defSVG("fx/tick_boom", [-20, -20, 40, 40], () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#fff0c0", 0.95], [0.65, "#ffb347", 0.6], [1, "#c25a10", 0]])}</defs>
  <circle r="16" fill="url(#$c)"/>${avRing(12, 13, (x, y, k) => `<rect x="${nf(x - 0.5)}" y="${nf(y - (k % 3 ? 0.9 : 1.6))}" width="1" height="${k % 3 ? 1.8 : 3.2}" fill="#fff4d8" opacity=".8" transform="rotate(${k * 30} ${nf(x)} ${nf(y)})"/>`, 0)}
  <circle r="11" fill="none" stroke="#ffe2a0" stroke-width=".7" opacity=".7"/>`, { canvas: true });

/* ---------- ステンドグラス砲 (両翼) ----------
   1 本の座標: 原点 = 付け根、+x が前、-y が外側 (翼の先)。機体にはサンドガンと同じ所 (0, ∓GUN_SAND_ROOT_Y) に付く。口は x = GLASS_TIP
   鉄の枠に、鉛の線で区切った色ガラスの窓 (尖りアーチ)。段 1 = 窓が 2 つ / 段 2 = 真鍮の尖塔の飾り / 段 3 = 金の枠と光る薔薇窓 */
function neGlassOne(p, t, lo){
  const L = (a, b) => lo ? b : a;
  let s = `<defs>${neG(p + "i", -3, 1.4, NE_IRON, lo)}${neG(p + "b", -1.3, 1.3, t === 3 ? NE_GOLD : NE_BRASS, lo)}${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}
    ${SV.radBox(p + "g", [[0, "#ffffff"], [0.5, "#bff8ee", 0.8], [1, "#5fe0d0", 0]])}</defs>`;
  // 筒 (鉄) と真鍮の帯・口
  s += `<rect x="2.4" y="-1.2" width="11.4" height="2.4" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>
    <path d="M3 ${L(-0.75, 0.75)}H12.8" stroke="#ffffff" stroke-width=".3" opacity=".5" stroke-linecap="round"/>
    <rect x="12.4" y="-1.65" width="2.2" height="3.3" rx=".5" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/>
    <ellipse cx="${GLASS_TIP}" cy="0" rx=".45" ry="1.1" fill="url(#$${p}g)"/>`;
  // 色ガラスの窓 (尖りアーチ。外側 = -y)
  const win = (x0, w, h, k0) => {
    const xm = x0 + w / 2, top = -1.2 - h;
    let g = `<path d="M${x0} -1.2V${nf(top + w * 0.5)}Q${x0} ${nf(top)} ${nf(xm)} ${nf(top - w * 0.15)}Q${nf(x0 + w)} ${nf(top)} ${nf(x0 + w)} ${nf(top + w * 0.5)}V-1.2Z" fill="#1a1e28" stroke="#0c1018" stroke-width=".35"/>`;
    const n = 3, cw = (w - 0.6) / n;
    for (let k = 0; k < n; k++) g += `<rect x="${nf(x0 + 0.3 + k * cw)}" y="${nf(top + 0.5)}" width="${nf(cw - 0.15)}" height="${nf(h - 0.2)}" fill="${NE_GLASS[(k + k0) % 4]}" opacity=".9"/>`;
    g += `<path d="M${nf(x0 + 0.3)} ${nf(top + h * 0.55)}H${nf(x0 + w - 0.3)}" stroke="#1a1e28" stroke-width=".3"/>
      <path d="M${x0} -1.2V${nf(top + w * 0.5)}Q${x0} ${nf(top)} ${nf(xm)} ${nf(top - w * 0.15)}Q${nf(x0 + w)} ${nf(top)} ${nf(x0 + w)} ${nf(top + w * 0.5)}V-1.2" fill="none" stroke="url(#$${p}b)" stroke-width=".45"/>
      <path d="M${nf(x0 + 0.5)} ${nf(top + h * 0.3)}L${nf(x0 + 1.2)} ${nf(top + h * 0.15)}" stroke="#ffffff" stroke-width=".3" opacity="${L(0.85, 0.45)}"/>`;
    return g;
  };
  s += win(2.8, 4.4, 2.8, 0);
  if (t >= 1) s += win(7.8, 3.4, 2.2, 2);
  if (t >= 2) s += `<path d="M5 ${nf(-4.6)}L5 -6.6M10.2 -3.6V-5.2" stroke="url(#$${p}b)" stroke-width=".55" stroke-linecap="round"/><circle cx="5" cy="-6.8" r=".45" fill="#ffb347"/><circle cx="10.2" cy="-5.4" r=".35" fill="#ffb347"/>`;
  if (t === 3) s += `<g transform="translate(12 -3.4)"><circle r="1.9" fill="#1a1e28" stroke="url(#$${p}b)" stroke-width=".4"/>
    ${avRing(6, 1.05, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".55" fill="${NE_GLASS[k % 4]}"/>`, 0)}<circle r=".5" fill="#ffffff"/></g>
    <path d="M12.6 -1.2V-1.6" stroke="url(#$${p}b)" stroke-width=".5"/>`;
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const GLASS_VB = [[-2, -4.6, 17.4, 6.6], [-2, -4.6, 17.4, 6.6], [-2, -7.6, 17.4, 9.6], [-2, -7.6, 17.4, 9.6]];
defSVG("equip/gun_glass_one", GLASS_VB[0], (a) => neGlassOne("g", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/gun_glass_one", GLASS_VB.slice(1), (a, t) => neGlassOne("g", t, !!a.lo), { canvas: true, dom: true });
const neGlassPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neGlassOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neGlassOne("l", t, true)}</g>`;
defSVG("equip/gun_glass", [-2, -21, 17.4, 42], () => neGlassPair(0), { dom: true });
defAwake("equip/gun_glass", [[-2, -21, 17.4, 42], [-2, -24, 17.4, 48], [-2, -24, 17.4, 48]], (a, t) => neGlassPair(t), { dom: true });
// 色ガラスの弾 (+x が進む向き): 青緑のひし形の玉に光の尾
defSVG("fx/glass_ball", [-6, -2.6, 9.4, 5.2], `<defs>${SV.lin("t", -6, 0, 0, 0, [[0, "#5fe0d0", 0], [1, "#bff8ee", 0.8]])}${SV.lin("b", 0, -2, 0, 2, NE_MIST)}</defs>
  <path d="M-6 -.6L0 -1.2 0 1.2 -6 .6Z" fill="url(#$t)"/><path d="M-1.4 0L1 -2 3.2 0 1 2Z" fill="url(#$b)" stroke="#0c3a34" stroke-width=".25"/>
  <path d="M-1.4 0H3.2M1 -2V2" stroke="#0c3a34" stroke-width=".2" opacity=".7"/><path d="M-.6 -.4L.9 -1.6" stroke="#ffffff" stroke-width=".35"/>`, { canvas: true });
// 当たった所: 色とりどりのきらめき
defSVG("fx/glass_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.45, "#bff8ee", 0.45], [1, "#5fe0d0", 0]])}</defs>
  <circle r="7" fill="url(#$g)"/>${avRing(8, 7.5, (x, y, k, a) => `<path d="M${npt(a, 5)}L${npt(a + 8, 9)}L${npt(a - 6, 8.6)}Z" fill="${NE_GLASS[k % 4]}" opacity=".85"/>`, 10)}`, { canvas: true });
defSVG("fx/glass_flash", [-5, -5, 10, 10], `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.35, "#bff8ee", 0.85], [1, "#5fe0d0", 0]])}</defs><circle r="5" fill="url(#$f)"/>`, { canvas: true });
// かけら (+x が進む向き。h = 色の番号 0〜3)
defSVG("fx/glass_shard", [-4.4, -2.4, 7, 4.8], (a) => `<defs>${SV.lin("t", -4.4, 0, 0, 0, [[0, NE_GLASS[a.h], 0], [1, NE_GLASS[a.h], 0.6]])}</defs>
  <path d="M-4.4 -.4L0 -.8 0 .8 -4.4 .4Z" fill="url(#$t)"/><path d="M-1 -1.4L2.4 0 -.4 1.6Z" fill="${NE_GLASS[a.h]}" stroke="#ffffff" stroke-width=".3" stroke-linejoin="round"/>
  <path d="M-.6 -.8L1.4 0" stroke="#ffffff" stroke-width=".3"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (render/awake-fx.js の AWK_FX_ART。広がるもの・残るものは半径 16) ---------- */
// 歯車の欠片 (飛ぶもの): 小さな真鍮の歯車
defSVG("fx/awk_cog", [-4, -4, 8, 8], () => `<defs>${SV.lin("b", 0, -3, 0, 3, NE_BRASS)}</defs>
  <path d="${avRing(8, 2.6, (x, y, k, a) => `${k ? "L" : "M"}${npt(a - 9, 3.4)}L${npt(a - 9, 2.4)}L${npt(a + 9, 2.4)}L${npt(a + 9, 3.4)}`, 0)}Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".3"/><circle r=".9" fill="#3a2408"/>`, { canvas: true });
// 欠片がはじけた所: 琥珀の小さな閃光
defSVG("fx/awk_cogpop", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff"], [0.35, "#ffe2a0", 0.85], [0.75, "#ffb347", 0.4], [1, "#a05a10", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>${avRing(8, 12, (x, y, k, a) => `<path d="M${npt(a, 8)}L${npt(a, 15)}" stroke="#fff0c8" stroke-width="1" stroke-linecap="round" opacity=".8"/>`, 0)}`, { canvas: true });
// 二度刻み: 時計の針の形の輪 (二度目のはじけ)
defSVG("fx/awk_tock", FXB, () => `<defs>${SV.radBox("g", [[0.4, "#ffe2a0", 0], [0.8, "#ffb347", 0.45], [0.94, "#fff4d8", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><path d="M0 0V-12M0 0L8 4" stroke="#fff4d8" stroke-width="1.4" stroke-linecap="round" opacity=".75"/><circle r="1.6" fill="#c23a4c"/>`, { canvas: true });
// 大時計の鐘: 鐘の響きの輪 (金と赤)
defSVG("fx/awk_bell", FXB, () => `<defs>${SV.radBox("g", [[0.45, "#ffd88a", 0], [0.78, "#ffb347", 0.5], [0.92, "#fff4d0", 0.9], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="10" fill="none" stroke="#c23a4c" stroke-width=".8" opacity=".55"/>
  ${avRing(12, 13, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${k % 3 ? 0.6 : 1.1}" fill="#fff6d0"/>`, 0)}`, { canvas: true });
// バラ窓: 色ガラスの薔薇窓の光 (残るもの。回す)
defSVG("fx/awk_rose", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.7], [0.5, "#bff8ee", 0.35], [1, "#5fe0d0", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  ${avRing(12, 10, (x, y, k, a) => `<path d="M0 0L${npt(a - 13, 14)}A14 14 0 0 1 ${npt(a + 13, 14)}Z" fill="${NE_GLASS[k % 4]}" opacity=".42"/>`, 0)}
  <circle r="14" fill="none" stroke="#c99a45" stroke-width=".8" opacity=".8"/><circle r="5" fill="none" stroke="#c99a45" stroke-width=".7" opacity=".8"/>
  ${avRing(12, 14, (x, y, k, a) => `<path d="M${npt(a, 5)}L${npt(a, 14)}" stroke="#c99a45" stroke-width=".5" opacity=".7"/>`, 0)}<circle r="2.2" fill="#ffffff" opacity=".9"/>`, { canvas: true });
// 光の筋が当たった所: 小さな虹のきらめき
defSVG("fx/awk_rosehit", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.85], [0.5, "#e4fff8", 0.35], [1, "#5fe0d0", 0]])}</defs>
  <circle r="14" fill="url(#$g)"/>${avRing(4, 9, (x, y, k) => awiStar(+nf(x), +nf(y), 2.4, NE_GLASS[k % 4]), 45)}`, { canvas: true });
// 大聖堂の光 (飛ぶもの。+x が進む向き): 色ガラスを抜けた細い光の筋
defSVG("fx/awk_nave", [-12, -2.4, 16, 4.8], `<defs>${SV.lin("t", -12, 0, 3, 0, [[0, "#9a7aff", 0], [0.45, "#5fe0d0", 0.6], [1, "#ffffff", 0.95]])}</defs>
  <path d="M-12 -.5L3 -1.4 4 0 3 1.4 -12 .5Z" fill="url(#$t)"/><path d="M-6 0H3.4" stroke="#ffffff" stroke-width=".5" opacity=".9"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (svg/awake-icons.js の awi。24x24) ---------- */
const AWI_NE_BRASS = SV.lin("b", 0, 2, 0, 22, NE_BRASS);
const awiCog = (x, y, r) => `<g transform="translate(${x} ${y})"><path d="${avRing(8, r, (xx, yy, k, a) => `${k ? "L" : "M"}${npt(a - 9, r * 1.3)}L${npt(a - 9, r)}L${npt(a + 9, r)}L${npt(a + 9, r * 1.3)}`, 0)}Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".6"/><circle r="${nf(r * 0.35)}" fill="#3a2408"/></g>`;
const awiClock = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6ead0" stroke="#3a2408" stroke-width=".8"/><path d="M${x} ${y}V${nf(y - r * 0.7)}M${x} ${y}L${nf(x + r * 0.5)} ${nf(y + r * 0.2)}" stroke="#2a1a0c" stroke-width="1" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r=".8" fill="#c23a4c"/>`;
// 時限砲: 歯車の欠片 / 二度刻み / 大時計の鐘
awi("gun_tick", 1, `<defs>${AWI_NE_BRASS}</defs>${awiClock(12, 15, 5.4)}${awiCog(4.6, 5.6, 2.4)}${awiCog(19.2, 4.4, 2.8)}${awiCog(12, 3.4, 1.8)}`);
awi("gun_tick", 2, `<defs>${AWI_NE_BRASS}</defs><circle cx="12" cy="12" r="10" fill="none" stroke="#ffb347" stroke-width="1.2" opacity=".6"/><circle cx="12" cy="12" r="7" fill="none" stroke="#ffb347" stroke-width="1.2" opacity=".85"/>${awiClock(12, 12, 4.6)}`);
awi("gun_tick", 3, `<defs>${AWI_NE_BRASS}</defs><path d="M5 18C5 8 8 4 12 4S19 8 19 18Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".8"/><path d="M3.6 18H20.4V20H3.6Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".7"/>
  <circle cx="12" cy="21.4" r="1.5" fill="#c23a4c"/><path d="M1.6 10C2.6 8 3.4 7.4 4.4 7M22.4 10C21.4 8 20.6 7.4 19.6 7" stroke="#ffe2a0" stroke-width="1" fill="none" stroke-linecap="round"/>`);
// ステンドグラス砲: 二度割れ / バラ窓 / 大聖堂の光
const awiPane = (x, y, a, s, c) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M-2 -2.4L3 0 -1.4 2.6Z" fill="${c}" stroke="#1a1e28" stroke-width=".6" stroke-linejoin="round"/>`;
awi("gun_glass", 1, `${awiPane(6, 12, 0, 1.6, NE_GLASS[0])}${awiPane(14, 6, -40, 1.2, NE_GLASS[1])}${awiPane(14.4, 18, 40, 1.2, NE_GLASS[2])}${awiPane(20, 3.4, -60, 0.8, NE_GLASS[3])}${awiPane(20.4, 20.6, 60, 0.8, NE_GLASS[0])}${awiPane(21, 12, 0, 0.8, NE_GLASS[1])}`);
awi("gun_glass", 2, `<defs>${AWI_NE_BRASS}</defs><circle cx="12" cy="12" r="10" fill="#1a1e28" stroke="url(#$b)" stroke-width="1.2"/>
  ${avRing(8, 5.6, (x, y, k) => `<circle cx="${nf(12 + x)}" cy="${nf(12 + y)}" r="2.6" fill="${NE_GLASS[k % 4]}" opacity=".95"/>`, 0)}<circle cx="12" cy="12" r="2.4" fill="#ffffff"/>`);
awi("gun_glass", 3, `<path d="M8 2H16V7L12 4 8 7Z" fill="#1a1e28" stroke="#c99a45" stroke-width=".8"/>
  ${[-30, -15, 0, 15, 30].map((a, k) => `<path transform="rotate(${a} 12 5)" d="M11 6L12 22 13 6Z" fill="${NE_GLASS[k % 4]}" opacity=".85"/>`).join("")}`);
