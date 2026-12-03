"use strict";
/* =========================================================
   svg/awake-equip.js - 覚醒した武器の絵 (ユーザーの指示: 覚醒 3 回目・6 回目・最大の覚醒で、装備の見た目が大きく変わる)

   色や大きさだけでなく、形そのものを変える (ドリルなら 1 本 → 王冠の付いたドリル → ツインドリル → トライドリル)。
   段 t の絵の名前 = もとの名前 + "_a1" (覚醒 3) / "_a2" (覚醒 6) / "_a3" (最大の覚醒)。kit.js の defAwake でまとめて登録する。
   どの段を描くかは data/equipment.js の equipArt / equipIcon (DOM) と、render/art.js の tierArt (キャンバス。はじめて使うときに焼く)
   座標・引数はもとの絵と同じ (原点 = スロットの取り付け点・+x が機首・光は左上から。args.anim = DOM の動き / args.off = コマ / args.lo = 下の翼用)
     ドリル          equip/drill_starter_a*      金の王冠 → ツインドリル (歯車の台) → トライドリル (金の腕・光る芯)
     水鉄砲          equip/gun_water_a*          横のタンクと圧力計 → 大タンクと 3 連ノズル → 水素砲 (H2 の電池・電磁コイル・ラッパの砲口)
     リーフブレード  equip/blade_leaf_a* / blade_leaf_one_a* / blade_leaf_spin_a*   十字の 2 枚 → 4 枚の風車とつる → 6 枚と花
     サンドガン      equip/gun_sand_a* / gun_sand_one_a*      2 連の筒 → ガトリングとドラム弾倉 → 砂嵐の炉の大砲
     クラウドボット  equip/bot_cloud_a*          大きな雨雲 → 雷雲 (稲妻の紋) → 雷神 (太鼓の輪・角)
     フラワーボット  equip/bot_flower_a* / bot_flower_back_a* (後ろ) / bot_flower_petals_a* (回る花びら)   八重咲き → 蝶の羽 → 金の花冠と後光
     ボム            equip/bomb_rack_a* (台。3 つのボムで同じ) / bomb_soil_a* / soil_ball_a* / bomb_mushroom_a* / mushroom_ball_a*
                     土爆弾 = とげの機雷 → 溶岩の岩 → 隕石の核 / マッシュルームボム = 笠の形 → 株立ち → 光る大キノコ
   地表の素材の武器 (氷・珊瑚・雪・腐葉土・果実) は svg/awake-nature.js、攻撃の追加効果の絵は svg/awake-fx.js
   ========================================================= */

const AV_GOLD = [[0, "#fff6c8"], [0.4, "#ffd24a"], [0.75, "#c48a10"], [1, "#5e3c02"]];
const AV_STEEL = [[0, "#e8eef4"], [0.5, "#6d7d8c"], [1, "#1c252e"]];
const avFlip = st => st.map(([o, c, a]) => [1 - o, c, a]).reverse();
// 上から下へのグラデーション (高さ ±h。lo = 下の翼用に光を逆に)
const avLin = (id, h, st, lo) => SV.lin(id, 0, -h, 0, h, lo ? avFlip(st) : st);
// やわらかい光 (楕円)
const avAura = (id, cx, cy, rx, ry, col, op) => `<defs>${SV.radBox(id, [[0, col, op], [0.55, col, op * 0.45], [1, col, 0]])}</defs><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#$${id})"/>`;
// 機首のハブ (高さ ±h)
const avHub = (t, h) => `<defs>${SV.lin(t + "h", 0, -h, 0, h, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]])}</defs>
  <rect x="-0.6" y="${-h}" width="4.2" height="${2 * h}" rx="1" fill="url(#$${t}h)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="${nf(1.7 - h)}" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="${nf(h - 1.7)}" r=".5" fill="#e8eef4"/>`;
// 翼の付け根の金具 (原点 = 付け根)
const avMount = (t, lo) => `<defs>${avLin(t + "m", 1.6, [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]], lo)}</defs>
  <rect x="-1.5" y="-1.6" width="3.8" height="3.2" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
// 歯車 (中心 cx, cy・半径 r・歯 n)
function avGear(t, cx, cy, r, n){
  let d = "";
  for (let k = 0; k < n * 4; k++) d += (k ? "L" : "M") + npt(k * 90 / n, k % 4 < 2 ? r : r * 0.74, cx, cy);
  return `<defs>${SV.rad(t + "r", cx - r * 0.3, cy - r * 0.3, r * 1.4, [[0, "#fff6c8"], [0.5, "#d9a13a"], [1, "#5e3c02"]])}</defs>
  <path d="${d}Z" fill="url(#$${t}r)" stroke="#3a2402" stroke-width=".3" stroke-linejoin="round"/><circle cx="${cx}" cy="${cy}" r="${nf(r * 0.38)}" fill="#1c252e" stroke="#fff3b0" stroke-width=".3"/>`;
}

/* ---------- ドリル ----------
   avBit = ドリルのビット 1 本 (x0 の根元・半分の太さ hw から、先端 x1 へ)。溝の縞が先端へ流れて回って見える (args.off / args.anim) */
const AV_BIT_STEEL = [[0, "#ffffff"], [0.28, "#e3eaf0"], [0.6, "#8796a5"], [1, "#2b3641"]];
const AV_BIT_GOLD = [[0, "#fffbe0"], [0.3, "#ffe08a"], [0.62, "#d09a2a"], [1, "#4a2e04"]];
const AV_BIT_DARK = [[0, "#dff8ff"], [0.3, "#8fb4c8"], [0.65, "#36495a"], [1, "#0e161e"]];
function avBit(t, a, x0, x1, hw, st){
  const off = a.off || 0, sl = hw * 0.58, cone = `M${x0} ${-hw}L${x1} 0L${x0} ${hw}Z`;
  let fl = "", hl = "";
  for (let x = x0 - 4 - sl + off; x < x1; x += DRILL_PITCH){
    fl += `M${nf(x)} ${-hw}L${nf(x + 1.6)} ${-hw}L${nf(x + 1.6 + sl)} ${hw}L${nf(x + sl)} ${hw}Z`;
    hl += `M${nf(x + 1.6)} ${-hw}L${nf(x + 1.6 + sl)} ${hw}`;
  }
  const am = a.anim ? `<animateTransform attributeName="transform" type="translate" from="0 0" to="${DRILL_PITCH} 0" dur="0.32s" repeatCount="indefinite"/>` : "";
  return `<defs>${SV.lin(t + "b", 0, -hw, 0, hw, st)}<clipPath id="$${t}c"><path d="${cone}"/></clipPath></defs>
  <path d="${cone}" fill="url(#$${t}b)"/>
  <g clip-path="url(#$${t}c)"><g>${am}<path d="${fl}" fill="#17212c" fill-opacity=".55"/><path d="${hl}" stroke="#ffffff" stroke-opacity=".5" stroke-width=".35" fill="none"/></g></g>
  <path d="${cone}" fill="none" stroke="#eef5fb" stroke-width=".45" stroke-linejoin="round"/><circle cx="${nf(x1 - hw * 0.18)}" cy="0" r="${nf(hw * 0.15)}" fill="#ffffff"/>`;
}
// 金の留め輪 (x から幅 2.4・高さ ±h。teeth = 王冠の歯)
const avCollar = (t, x, h, teeth) => `<defs>${SV.lin(t + "g", 0, -h - 1.6, 0, h + 1.6, AV_GOLD)}</defs>
  ${teeth ? `<path d="M${x} ${-h}L${nf(x + 0.6)} ${nf(-h - 1.7)}L${nf(x + 1.2)} ${-h}L${nf(x + 1.8)} ${nf(-h - 1.7)}L${nf(x + 2.4)} ${-h}ZM${x} ${h}L${nf(x + 0.6)} ${nf(h + 1.7)}L${nf(x + 1.2)} ${h}L${nf(x + 1.8)} ${nf(h + 1.7)}L${nf(x + 2.4)} ${h}Z" fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".25" stroke-linejoin="round"/>` : ""}
  <rect x="${x}" y="${-h}" width="2.4" height="${2 * h}" rx=".6" fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".3"/>
  <path d="M${nf(x + 0.55)} ${nf(0.6 - h)}V${nf(h - 0.6)}" stroke="#fffbe0" stroke-width=".35" opacity=".8"/>`;
// 段ごとの先端 (赤熱を置く所: render/art.js)
const DRILL_TIPS = [[[DRILL_TIP - 1, 0]], [[21.2, 0]], [[19.8, -6], [19.8, 6]], [[24.4, 0], [19.8, -15.4], [19.8, 15.4]]];
const AV_DRILL_ARM = "M.4 -3.4L4.2 -4.8L8.4 -8.6L9.4 -11.8L6.2 -12.9L2.2 -8.8L-.8 -5.6Z";
defAwake("equip/drill_starter", [[-1.6, -8.4, 25, 16.8], [-1.6, -11.2, 24, 22.4], [-3.6, -20, 31.6, 40]], (a, t) => {
  if (t === 1) return `<defs>${SV.lin("fn", 0, -8, 0, 8, AV_GOLD)}</defs>
    <path d="M-.6 -4.6L3.4 -5L2.2 -8L-1.2 -7.2ZM-.6 4.6L3.4 5L2.2 8L-1.2 7.2Z" fill="url(#$fn)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>
    ${avHub("h", 5.4)}${avBit("b", a, 5.4, 22, 4.7, AV_BIT_STEEL)}
    <path d="M5.6 -4.6L21.6 -.2" stroke="#ffd24a" stroke-width=".5" opacity=".9"/>
    ${avCollar("c", 3.2, 5.2, true)}<circle cx="1.5" cy="0" r=".9" fill="#ffd24a" stroke="#5e3c02" stroke-width=".25"/>`;
  if (t === 2) return `${avAura("au", 13, 0, 11, 10, "#ffb347", 0.28)}
    <defs>${SV.lin("pl", 0, -10.4, 0, 10.4, AV_STEEL)}</defs>
    <path d="M-.8 -8.8Q-.8 -10.4 .8 -10.4H5.2L6.8 -9V9L5.2 10.4H.8Q-.8 10.4 -.8 8.8Z" fill="url(#$pl)" stroke="#c9d6e2" stroke-width=".4"/>
    <g fill="#e8eef4"><circle cx=".8" cy="-8.9" r=".45"/><circle cx="4.8" cy="-8.9" r=".45"/><circle cx=".8" cy="8.9" r=".45"/><circle cx="4.8" cy="8.9" r=".45"/></g>
    <path d="M.6 -7.2L4.6 -2.6M.6 7.2L4.6 2.6" stroke="#ffc83d" stroke-width=".7" stroke-linecap="round"/>
    ${avGear("gr", 2.6, 0, 2.6, 8)}
    <g transform="translate(0 -6)">${avCollar("cu", 4.6, 4.3, false)}${avBit("u", a, 6.8, 20.8, 3.9, AV_BIT_STEEL)}</g>
    <g transform="translate(0 6)">${avCollar("cl", 4.6, 4.3, false)}${avBit("l", a, 6.8, 20.8, 3.9, AV_BIT_STEEL)}</g>
    <path d="M7.2 -9.6L20.4 -6.2M7.2 2.4L20.4 5.8" stroke="#ffd24a" stroke-width=".45" opacity=".85"/>`;
  // 最大の覚醒: トライドリル (金の腕の先に 2 本・まんなかに光る溝の大きな 1 本・ハブに光る芯)
  return `${avAura("au", 14, 0, 16, 18, "#ffa040", 0.3)}
    <defs>${SV.lin("am", 0, -13, 0, 13, [[0, "#f4f8fb"], [0.35, "#8fa0b0"], [0.7, "#36495a"], [1, "#0e161e"]])}
      ${SV.rad("co", 1.5, 0, 3, [[0, "#ffffff"], [0.35, "#bff8ff"], [0.75, SHIP_CYAN, 0.6], [1, SHIP_CYAN, 0]])}</defs>
    <path d="M-.6 -5.2L-3.4 -3.6L-.6 -2ZM-.6 2L-3.4 3.6L-.6 5.2Z" fill="#ffd24a" stroke="#5e3c02" stroke-width=".3"/>
    <g fill="url(#$am)" stroke="#0e161e" stroke-width=".35" stroke-linejoin="round"><path d="${AV_DRILL_ARM}"/><path d="${svgMirrorY(AV_DRILL_ARM)}"/></g>
    <path d="M4.2 -4.8L8.4 -8.6L9.4 -11.8M4.2 4.8L8.4 8.6L9.4 11.8" stroke="#ffd24a" stroke-width=".55" fill="none" stroke-linejoin="round"/>
    <g transform="translate(7.4 -10.6) rotate(-22)">${avCollar("su", -0.8, 3.8, false)}${avBit("u", a, 1.6, 14.4, 3.6, AV_BIT_GOLD)}</g>
    <g transform="translate(7.4 10.6) rotate(22)">${avCollar("sl", -0.8, 3.8, false)}${avBit("l", a, 1.6, 14.4, 3.6, AV_BIT_GOLD)}</g>
    ${avHub("h", 6.6)}
    ${avCollar("c", 3.4, 5.9, true)}${avBit("m", a, 5.8, 25.4, 5.5, AV_BIT_DARK)}
    <path d="M5.9 -5.3L25 -.1M5.9 5.3L25 .1" stroke="${SHIP_CYAN}" stroke-width=".55" fill="none" opacity=".85"/>
    <circle cx="1.5" cy="0" r="3" fill="url(#$co)"/><circle cx="1.5" cy="0" r="1.1" fill="#ffffff"/>`;
}, { canvas: true, dom: true });

/* ---------- 水鉄砲 ---------- 銃口はどの段も x = GUN_WATER_TIP (弾の出る所は変えない) */
const avTankBubbles = a => `<g fill="#e4f6ff" opacity=".8">${a.anim ? `<animateTransform attributeName="transform" type="translate" values="0 2.4;0 -2.2" dur="1.7s" repeatCount="indefinite"/>` : ""}<circle cx="5.4" cy="2.6" r=".55"/><circle cx="8.6" cy="3.4" r=".4"/><circle cx="11" cy="1.8" r=".6"/><circle cx="7" cy="1" r=".3"/><circle cx="12.6" cy="3.6" r=".4"/></g>`;
defAwake("equip/gun_water", [[-1.6, -9, 24, 18], [-1.6, -9.6, 24, 19.2], [-2.4, -11.4, 25.6, 22.8]], (a, t) => {
  if (t === 1){   // もとの水鉄砲に、横の小さなタンク 2 つ (金の口金) と圧力計・金の銃口の輪
    const side = y => `<rect x="4" y="${y}" width="8" height="2.8" rx="1.4" fill="url(#$xg)" stroke="#cfe9ff" stroke-width=".35"/>
      <rect x="4.5" y="${nf(y + 1.3)}" width="7" height="1.2" rx=".6" fill="#3a8ee6"/><rect x="3.5" y="${nf(y + 0.3)}" width=".9" height="2.2" rx=".3" fill="url(#$xo)"/><rect x="11.6" y="${nf(y + 0.3)}" width=".9" height="2.2" rx=".3" fill="url(#$xo)"/>`;
    return `<defs>${SV.lin("xg", 0, -2, 0, 2, [[0, "#3a6a8e"], [1, "#061524"]])}${SV.lin("xo", 0, -8, 0, 8, AV_GOLD)}</defs>
      <path d="M8 -5.4V-4.6M8 5.4V4.6" stroke="#8fa0b0" stroke-width=".9"/>
      ${side(-8.2)}${side(5.4)}
      ${SVG_ASSETS["equip/gun_water"].body(a)}
      <rect x="19.5" y="-2.5" width="1" height="5" rx=".4" fill="url(#$xo)" stroke="#5e3c02" stroke-width=".2"/>
      <circle cx="1.6" cy="-6.6" r="1.6" fill="#f4f8fb" stroke="url(#$xo)" stroke-width=".6"/><path d="M1.6 -6.6L2.6 -7.4" stroke="#e0303a" stroke-width=".35" stroke-linecap="round"/>
      <path d="M.3 -6.6H.7M1.6 -7.9V-7.5" stroke="#3a4652" stroke-width=".25"/>`;
  }
  if (t === 2){   // 大タンク (金の帯 3 本) と 3 連のノズル・横のひれ
    const barrel = y => `<path d="M13.8 ${nf(y - 1)}H19.4V${nf(y + 1)}H13.8Z" fill="url(#$nz)" stroke="#1c252e" stroke-width=".3"/>`;
    return `<defs>${SV.lin("gl", 0, -6.6, 0, 6.6, [[0, "#3a6a8e"], [0.5, "#0e2c46"], [1, "#061524"]])}
      ${SV.lin("wt", 0, -2, 0, 6.6, [[0, "#9ad8ff"], [0.45, "#3a8ee6"], [1, "#0d3e8a"]])}
      ${SV.lin("nz", 0, -4.2, 0, 4.2, [[0, "#ffffff"], [0.3, "#d6e1ea"], [0.7, "#6d7d8c"], [1, "#24303b"]])}
      ${SV.lin("go", 0, -7, 0, 7, AV_GOLD)}<clipPath id="$tk"><rect x="3" y="-6.6" width="11.6" height="13.2" rx="5.4"/></clipPath></defs>
      <path d="M11.6 -6.2L16.2 -8.6L17.6 -7.8L14 -5ZM11.6 6.2L16.2 8.6L17.6 7.8L14 5Z" fill="url(#$nz)" stroke="#1c252e" stroke-width=".3" stroke-linejoin="round"/>
      <circle cx="16.4" cy="-7.9" r=".5" fill="${SHIP_CYAN}"/><circle cx="16.4" cy="7.9" r=".5" fill="${SHIP_CYAN}"/>
      ${avHub("h", 6.8)}
      ${barrel(-3)}${barrel(0)}${barrel(3)}
      <rect x="18.8" y="-4.4" width="2.2" height="8.8" rx=".8" fill="#5fb4ff" stroke="#0d3e8a" stroke-width=".3"/>
      <g fill="#06264a"><ellipse cx="${GUN_WATER_TIP}" cy="-3" rx=".4" ry=".8"/><ellipse cx="${GUN_WATER_TIP}" cy="0" rx=".45" ry="1"/><ellipse cx="${GUN_WATER_TIP}" cy="3" rx=".4" ry=".8"/></g>
      <rect x="15.6" y="-4.3" width="1" height="8.6" fill="#ffc83d"/>
      <rect x="3" y="-6.6" width="11.6" height="13.2" rx="5.4" fill="url(#$gl)"/>
      <g clip-path="url(#$tk)"><path d="M3 -1.6Q5.9 -2.8 8.8 -1.6T14.6 -1.6V6.6H3Z" fill="url(#$wt)"/>
        <path d="M3 -1.6Q5.9 -2.8 8.8 -1.6T14.6 -1.6" stroke="#e4f6ff" stroke-width=".35" fill="none" opacity=".85"/>${avTankBubbles(a)}</g>
      <rect x="3" y="-6.6" width="11.6" height="13.2" rx="5.4" fill="none" stroke="#cfe9ff" stroke-width=".45"/>
      <g fill="url(#$go)" stroke="#5e3c02" stroke-width=".25"><rect x="5" y="-6.9" width="1.1" height="13.8" rx=".4"/><rect x="8.25" y="-6.9" width="1.1" height="13.8" rx=".4"/><rect x="11.5" y="-6.9" width="1.1" height="13.8" rx=".4"/></g>
      ${SV.shine("M4.4 -5.2Q7.6 -6.4 10.6 -5.9", 0.55, 0.8)}`;
  }
  // 最大の覚醒: 水素砲 (上下に H2 の電池・電磁コイルの太い砲身・ラッパの砲口)
  const cell = y => `<rect x="2.6" y="${y}" width="9.4" height="3.8" rx="1.9" fill="url(#$ce)" stroke="#bff8ff" stroke-width=".4"/>
    <g transform="translate(7.3 ${nf(y + 1.9)})"><path d="M-1.2 0H1.2" stroke="#ffffff" stroke-width=".45"/><circle cx="-1.4" r=".95" fill="#ffffff"/><circle cx="1.4" r=".95" fill="#e8fbff"/><circle cx="-1.7" cy="-.3" r=".3" fill="${SHIP_CYAN}"/></g>`;
  const coil = x => `<rect x="${x}" y="-5.1" width="1.3" height="10.2" rx=".5" fill="url(#$cu)" stroke="#4a2404" stroke-width=".25"/><path d="M${nf(x + 0.35)} -4.6V4.6" stroke="#ffe6b0" stroke-width=".3" opacity=".8"/>`;
  return `${avAura("au", 14, 0, 12.5, 10.5, SHIP_CYAN, 0.3)}
    <defs>${SV.lin("bl", 0, -4.4, 0, 4.4, [[0, "#9fb2c6"], [0.4, "#3a4a5a"], [1, "#0a1016"]])}
      ${SV.rad("ce", 7.3, 0, 5, [[0, "#ffffff"], [0.45, "#9ff3ff"], [1, "#1a7ea8"]])}
      ${SV.lin("cu", 0, -5.1, 0, 5.1, [[0, "#ffe0a0"], [0.45, "#d9862b"], [1, "#5e330b"]])}
      ${SV.lin("bm", 0, -6, 0, 6, AV_STEEL)}
      ${SV.radBox("en", [[0, "#ffffff"], [0.5, SHIP_CYAN, 0.8], [1, SHIP_CYAN, 0]])}</defs>
    <path d="M6 -6V-4.4M9 -6V-4.4M6 6V4.4M9 6V4.4" stroke="#ffc83d" stroke-width=".7"/>
    ${cell(-9.8)}${cell(6)}
    ${avHub("h", 6)}
    <rect x="3" y="-4.4" width="14" height="8.8" rx="1.6" fill="url(#$bl)" stroke="#9fb2c6" stroke-width=".35"/>
    <ellipse cx="10" cy="0" rx="7" ry="1.5" fill="url(#$en)"/>
    ${coil(5)}${coil(7.7)}${coil(10.4)}${coil(13.1)}
    <path d="M16.6 -3.6L20.8 -6.2H21.8V6.2H20.8L16.6 3.6Z" fill="url(#$bm)" stroke="#1c252e" stroke-width=".35" stroke-linejoin="round"/>
    <ellipse cx="21.3" cy="0" rx=".9" ry="5" fill="#06264a"/><ellipse cx="21.3" cy="0" rx=".55" ry="3.4" fill="url(#$en)"/>
    <path d="M17.2 -3.4L20.8 -5.6" stroke="#ffffff" stroke-width=".35" opacity=".8"/>
    ${SV.shine("M3.8 -3.6H16", 0.45, 0.6)}`;
}, { canvas: true, dom: true });

/* ---------- リーフブレード ----------
   avLeafDef = 葉 1 枚を defs に置く (原点 = 付け根・+x へ伸びる・-y が刃)。<use> で何枚も並べる (アセットを小さく)
   avSpin = 回る部分 (原点 = 回転の軸): 十字の 2 枚 / 4 枚の風車とつるの輪 / 6 枚と花 */
function avLeafDef(t, lo, rim){
  const face = lo ? [[0, "#1d5a2a"], [0.45, "#3a9a46"], [0.8, "#5cbf4f"], [1, "#a6e07e"]] : [[0, "#d2f7a4"], [0.32, "#62c252"], [0.68, "#2f8a3c"], [1, "#164d22"]];
  return `${SV.lin(t + "f", 0, -3.4, 0, 2, face)}<g id="$${t}L"><path d="${BLADE_LEAF}" fill="url(#$${t}f)" stroke="#123d1b" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M4 -.3L5.4 -2.3M6.8 -.45L8.4 -2.7M9.6 -.45L11.1 -2.3M12.3 -.3L13.4 -1.4" stroke="#1c5326" stroke-width=".3" opacity=".6" fill="none"/>
    <path d="M1 .1Q8 -.5 15.2 0" stroke="#e3f7c8" stroke-width=".45" opacity=".75" fill="none"/>
    <path d="${BLADE_EDGE}" stroke="${rim}" stroke-width=".65" stroke-linecap="round" fill="none"/></g>`;
}
const avBladeCap = t => `<defs>${SV.rad(t + "k", -0.4, -0.4, 2, AV_GOLD)}</defs><circle r="1.7" fill="url(#$${t}k)" stroke="#3a2402" stroke-width=".3"/><circle r=".6" fill="${SHIP_CYAN}"/>`;
function avSpin(t, tier, lo){
  const use = tf => `<use href="#$${t}L" transform="${tf}"/>`;
  if (tier === 1) return `<defs>${avLeafDef(t, lo, "#ffe08a")}</defs>${use(`translate(${-BLADE_CX} ${-BLADE_CY})`)}${use(`rotate(90) translate(${-BLADE_CX} ${-BLADE_CY})`)}${avBladeCap(t)}`;
  if (tier === 2){
    let vine = "";
    for (let k = 0; k < 8; k++) vine += `<ellipse cx="${npt(k * 45 + 22, 7.2).split(" ")[0]}" cy="${npt(k * 45 + 22, 7.2).split(" ")[1]}" rx="1.3" ry=".6" transform="rotate(${k * 45 + 112} ${npt(k * 45 + 22, 7.2)})"/>`;
    let l = "";
    for (let k = 0; k < 4; k++) l += use(`rotate(${k * 90}) scale(.68 .82)`);
    return `<defs>${avLeafDef(t, lo, "#ffe08a")}</defs>
      <circle r="7.2" fill="none" stroke="#1f5a22" stroke-width="1.2"/><circle r="7.2" fill="none" stroke="#6fc85a" stroke-width=".55"/>
      <g fill="#5fae3e" stroke="#1f5a22" stroke-width=".25">${vine}</g>${l}${avBladeCap(t)}`;
  }
  let l = "", th = "", pe = "";
  for (let k = 0; k < 6; k++){
    l += use(`rotate(${k * 60}) scale(.74 .9)`);
    th += `<path d="M${npt(k * 60 + 30 - 7, 3.2)}L${npt(k * 60 + 30, 6.6)}L${npt(k * 60 + 30 + 7, 3.2)}Z"/>`;
  }
  for (let k = 0; k < 5; k++) pe += `<ellipse cx="0" cy="-1.5" rx=".95" ry="1.6" transform="rotate(${k * 72})"/>`;
  return `${avAura(t + "a", 0, 0, 12, 12, "#c8f08a", 0.35)}<defs>${avLeafDef(t, lo, "#ffd24a")}${SV.rad(t + "p", 0, 0, 3, [[0, "#ffffff"], [0.5, "#ffb3d1"], [1, "#e0558f"]])}</defs>
    <g fill="#ffd24a" stroke="#5e3c02" stroke-width=".25" stroke-linejoin="round">${th}</g>${l}
    <g fill="url(#$${t}p)" stroke="#9c3560" stroke-width=".3">${pe}</g><circle r="1.1" fill="#ffd60a" stroke="#8a5a00" stroke-width=".3"/><circle cx="-.3" cy="-.3" r=".35" fill="#ffffff"/>`;
}
const AV_SPIN_VB = [[-9.6, -9.6, 19.2, 19.2], [-10.8, -10.8, 21.6, 21.6], [-12.6, -12.6, 25.2, 25.2]];
defAwake("equip/blade_leaf_spin", AV_SPIN_VB, (a, t) => avSpin("s", t, !!a.lo), { canvas: true });
const avBladeSide = (t, tier, y, lo, anim) => `<g transform="translate(0 ${y})">${bladeArm(t)}
  <g transform="translate(${BLADE_HUB} 0)${lo ? " scale(1 -1)" : ""}"><g>${bladeSpin(anim)}${avSpin(t + "s", tier, lo)}</g></g></g>`;
defAwake("equip/blade_leaf", [[-2, -25, BLADE_HUB + 12, 50], [-2, -26, BLADE_HUB + 13, 52], [-2, -27.6, BLADE_HUB + 15, 55.2]],
  (a, t) => avBladeSide("u", t, -BLADE_ROOT_Y, false, a.anim) + avBladeSide("l", t, BLADE_ROOT_Y, true, a.anim), { dom: true });
defAwake("equip/blade_leaf_one", [[-2, -9.8, BLADE_HUB + 12, 19.6], [-2, -11, BLADE_HUB + 13, 22], [-2, -12.8, BLADE_HUB + 15, 25.6]],
  (a, t) => `${bladeArm("a")}<g transform="translate(${BLADE_HUB} 0)">${avSpin("s", t, !!a.lo)}</g>`, { canvas: true, dom: true });

/* ---------- サンドガン ---------- 1 本の座標はもとと同じ (原点 = 付け根・-y が外側・銃口 x = GUN_SAND_TIP) */
function avSand(t, tier, lo, anim){
  const up = (p, q) => lo ? q : p;
  const defs = `<defs>${avLin(t + "b", 1, [[0, "#ffffff"], [0.3, "#d6e1ea"], [0.7, "#6d7d8c"], [1, "#24303b"]], lo)}
    ${avLin(t + "h", 4, [[0, "#f6e3a8"], [0.5, "#c9a24e"], [1, "#6e521e"]], lo)}${avLin(t + "g", 4, AV_GOLD, lo)}</defs>`;
  const grains = `<g fill="#7a5a22" opacity=".7"><circle cx="3.8" cy="-3" r=".3"/><circle cx="5.2" cy="-2.2" r=".25"/><circle cx="6.6" cy="-3.6" r=".3"/><circle cx="7.6" cy="-2.2" r=".22"/><circle cx="4.6" cy="-4" r=".2"/></g>`;
  if (tier === 1) return `${defs}
    <rect x="2.6" y="-2" width="11.4" height="1.6" rx=".5" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>
    <rect x="2.6" y=".4" width="11.4" height="1.6" rx=".5" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>
    <path d="M4 2.1v1.2M5.2 2.1v1.2M6.4 2.1v1.2M7.6 2.1v1.2" stroke="#8fa0b0" stroke-width=".5"/>
    <g fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".2"><rect x="6.6" y="-2.3" width=".9" height="4.6" rx=".3"/><rect x="10.4" y="-2.3" width=".9" height="4.6" rx=".3"/></g>
    <rect x="12.8" y="-2.5" width="2.2" height="5" rx=".6" fill="#b08a3a" stroke="#3a2a08" stroke-width=".3"/>
    <g fill="#2a1e06"><ellipse cx="${GUN_SAND_TIP}" cy="-1.2" rx=".35" ry=".6"/><ellipse cx="${GUN_SAND_TIP}" cy="1.2" rx=".35" ry=".6"/></g>
    <path d="M1.4 -1.9L2.4 -5.4H8.8L9.8 -1.9Z" fill="url(#$${t}h)" stroke="#3a2a08" stroke-width=".3" stroke-linejoin="round"/>${grains}
    <path d="M2.4 -5.4H8.8" stroke="url(#$${t}g)" stroke-width=".8" stroke-linecap="round"/>
    ${avMount(t, lo)}`;
  if (tier === 2){
    const spin = anim ? `<animateTransform attributeName="transform" type="rotate" from="0 5.6 -4.4" to="360 5.6 -4.4" dur="1.2s" repeatCount="indefinite"/>` : "";
    return `${defs}
    <g fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".25"><rect x="3.6" y="-2.2" width="10.6" height="1.3" rx=".5"/><rect x="3.6" y="-.65" width="10.6" height="1.3" rx=".5"/><rect x="3.6" y=".9" width="10.6" height="1.3" rx=".5"/></g>
    <g fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".25"><rect x="4" y="-2.8" width="1.1" height="5.6" rx=".4"/><rect x="11.6" y="-2.8" width="1.1" height="5.6" rx=".4"/></g>
    <rect x="13.6" y="-2.9" width="1.4" height="5.8" rx=".5" fill="#b08a3a" stroke="#3a2a08" stroke-width=".3"/>
    <g fill="#2a1e06"><circle cx="${GUN_SAND_TIP}" cy="-1.55" r=".4"/><circle cx="${GUN_SAND_TIP}" cy="0" r=".4"/><circle cx="${GUN_SAND_TIP}" cy="1.55" r=".4"/></g>
    <path d="M4.2 -2.4L6 -1.4H8.6L9.4 -2.8" fill="#6e521e" stroke="#3a2a08" stroke-width=".3"/>
    <circle cx="5.6" cy="-4.4" r="3.3" fill="url(#$${t}h)" stroke="#3a2a08" stroke-width=".35"/>
    <g>${spin}<path d="M5.6 -7.2V-1.6M2.8 -4.4H8.4M3.6 -6.4L7.6 -2.4M7.6 -6.4L3.6 -2.4" stroke="#6e521e" stroke-width=".4"/></g>
    <circle cx="5.6" cy="-4.4" r="2.5" fill="none" stroke="url(#$${t}g)" stroke-width=".55"/>
    <circle cx="5.6" cy="-4.4" r="1" fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".25"/>
    <path d="M3.4 ${up(-6.6, -2.4)}Q5.6 ${up(-7.9, -1)} 7.8 ${up(-6.6, -2.4)}" stroke="#fff6d8" stroke-width=".4" fill="none" opacity=".85"/>
    ${avMount(t, lo)}`;
  }
  const swirl = anim ? `<animateTransform attributeName="transform" type="rotate" from="0 6 -1.2" to="-360 6 -1.2" dur="1.6s" repeatCount="indefinite"/>` : "";
  return `${avAura(t + "a", 8, -1.4, 10, 7, "#ffd27a", 0.3)}${defs}
    <defs>${SV.rad(t + "w", 6, -1.2, 2.6, [[0, "#fff6d8"], [0.5, "#e0bf68"], [1, "#7a5a22"]])}</defs>
    <path d="M3 -4.6L4.4 -7.6L5.8 -4.6ZM6 -4.6L7.6 -8L9.2 -4.6Z" fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".25" stroke-linejoin="round"/>
    <rect x="9.6" y="-1.9" width="4" height="3.8" rx=".6" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>
    <path d="M13 -2.1L15.8 -3.6V3.6L13 2.1Z" fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>
    <ellipse cx="15.3" cy="0" rx=".5" ry="2.6" fill="#2a1e06"/><ellipse cx="15.3" cy="0" rx=".3" ry="1.6" fill="#ffd27a" opacity=".8"/>
    <rect x="1.6" y="-4.8" width="8.8" height="7.6" rx="2.6" fill="url(#$${t}h)" stroke="#3a2a08" stroke-width=".35"/>
    <circle cx="6" cy="-1.2" r="2.6" fill="url(#$${t}w)" stroke="url(#$${t}g)" stroke-width=".6"/>
    <g>${swirl}<path d="M6 -1.2m-1.8 0a1.8 1.8 0 1 1 1.8 1.8M6 -1.2m1 0a1 1 0 1 1 -1 -1" stroke="#7a5a22" stroke-width=".4" fill="none" stroke-linecap="round"/></g>
    <g fill="url(#$${t}g)" stroke="#5e3c02" stroke-width=".2"><rect x="2.2" y="-5" width="1" height="8" rx=".35"/><rect x="9.2" y="-5" width="1" height="8" rx=".35"/></g>
    ${avMount(t, lo)}`;
}
const AV_SAND_VB = [[-2, -6, 17.6, 9.8], [-2, -8.2, 17.6, 11.8], [-2, -8.6, 18.4, 12.8]];
defAwake("equip/gun_sand_one", AV_SAND_VB, (a, t) => avSand("s", t, !!a.lo, a.anim), { canvas: true, dom: true });
defAwake("equip/gun_sand", [[-2, -21, 17.6, 42], [-2, -23, 17.6, 46], [-2, -23.6, 18.4, 47.2]], (a, t) =>
  `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${avSand("u", t, false, a.anim)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${avSand("l", t, true, a.anim)}</g>`, { dom: true });

/* ---------- クラウドボット ---------- 原点 = 雲の中心 (格納庫の枠に収まるように横は ±9.6 まで) */
const AV_PUFFS = [
  `<circle cx="-4.6" cy=".8" r="3.4"/><circle cx="-.6" cy="-2" r="4.5"/><circle cx="3.6" cy="-1.2" r="3.7"/><circle cx="6.2" cy="1.4" r="2.8"/><rect x="-7.4" y=".2" width="15.6" height="4.2" rx="2.1"/>`,
  `<circle cx="-5.4" cy=".6" r="3.4"/><circle cx="-1.6" cy="-2.4" r="4.4"/><circle cx="2.8" cy="-2.6" r="4.2"/><circle cx="6.4" cy=".6" r="3.2"/><rect x="-8.2" y=".2" width="17.2" height="4.4" rx="2.2"/>`,
];
defAwake("equip/bot_cloud", [[-8.6, -10, 17.6, 19.6], [-9.4, -10.4, 19.2, 17.8], [-9.8, -12.4, 19.6, 20.2]], (a, t) => {
  const bob = a.anim ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1.2;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="2.4s" repeatCount="indefinite"/>` : "";
  const fall = a.anim ? `<animateTransform attributeName="transform" type="translate" values="0 -1;0 1.6" dur=".7s" repeatCount="indefinite"/>` : "";
  const eye = (col, mid) => `<defs>${SV.rad("e", 1.7, 0.3, 1.5, [[0, "#ffffff"], [0.45, col], [1, mid]])}${SV.radBox("g", [[0, col, 0.6], [1, col, 0]])}</defs>
    <circle cx="1.8" cy=".6" r="2.6" fill="url(#$g)"/><ellipse cx="1.8" cy=".6" rx="1.4" ry="1" fill="url(#$e)"/><circle cx="1.35" cy=".25" r=".32" fill="#ffffff"/>`;
  if (t === 1) return `<g>${bob}
    <path d="M-1.6 -6.2L-2.8 -8.6M2.2 -5.8L3.4 -8.4" stroke="#8fa3b8" stroke-width=".55" stroke-linecap="round"/>
    <circle cx="-2.9" cy="-8.9" r=".8" fill="#ffd60a"/><circle cx="3.5" cy="-8.7" r=".8" fill="#ffd60a"/>
    <defs>${SV.lin("c", 0, -6.6, 0, 4.4, [[0, "#ffffff"], [0.55, "#e4edf7"], [1, "#9fb2c6"]])}</defs>
    <g fill="#7fc8ff" opacity=".85">${fall}<path d="M-4 6.2q.5 1 0 1.5q-.5 -.5 0 -1.5zM.2 7q.5 1 0 1.5q-.5 -.5 0 -1.5zM4.4 6.2q.5 1 0 1.5q-.5 -.5 0 -1.5z"/></g>
    <g fill="none" stroke="#6f86a0" stroke-width="1.1">${AV_PUFFS[0]}</g><g fill="url(#$c)">${AV_PUFFS[0]}</g>
    <ellipse cx=".3" cy="3.8" rx="6.8" ry="1" fill="#6f84a0" opacity=".3"/>
    <rect x="-3.6" y="-.9" width="8" height="3" rx="1.5" fill="#0b1a26" stroke="#ffd24a" stroke-width=".4"/>${eye(SHIP_CYAN, "#0a4a66")}
    ${SV.shine("M-3.2 -3.8Q-1.2 -6 1.6 -5.8", 0.9, 0.85)}</g>`;
  if (t === 2) return `<g>${bob}
    <defs>${SV.lin("c", 0, -7, 0, 4.6, [[0, "#d6dee8"], [0.5, "#7a8796"], [1, "#3a4452"]])}</defs>
    <g fill="none" stroke="#2a323c" stroke-width="1.2">${AV_PUFFS[1]}</g><g fill="url(#$c)">${AV_PUFFS[1]}</g>
    <path d="M-6.6 -2.4L-4.6 -1.8L-5.8 .2L-3.4 .8" stroke="#ffd60a" stroke-width=".9" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M-6.6 -2.4L-4.6 -1.8L-5.8 .2L-3.4 .8" stroke="#ffffff" stroke-width=".3" fill="none" stroke-linejoin="round"/>
    <path d="M-1.2 -1.4L5.4 -1.9L5 2.4H-.8Z" fill="#0b1a26" stroke="#5a6a7c" stroke-width=".35" stroke-linejoin="round"/>${eye("#ffd60a", "#7a4a00")}
    <path d="M7.4 -4.6l1 1.2l-.8 .3l1 1.4" stroke="${SHIP_CYAN}" stroke-width=".4" fill="none"/><path d="M-8.4 3.4l-.8 1.4l.9 -.1l-.6 1.4" stroke="${SHIP_CYAN}" stroke-width=".4" fill="none"/>
    ${SV.shine("M-4.4 -4.4Q-2.2 -6.6 .8 -6.6", 0.8, 0.6)}</g>`;
  // 最大の覚醒: 雷神 (背中に太鼓の輪・金の角・赤く光る目・下へ走る稲妻)
  let drums = "";
  for (let k = 0; k < 6; k++){
    const [x, y] = npt(198 + k * 28.8, 8, 0, -1).split(" ");
    drums += `<g transform="translate(${x} ${y})"><circle r="1.55" fill="#7a1a1a" stroke="#ffd24a" stroke-width=".45"/><circle r=".75" fill="#c0302a"/><circle cx=".25" cy="-.2" r=".3" fill="#ffd24a"/></g>`;
  }
  return `<g>${bob}${avAura("au", 0, -1, 9.6, 9.6, "#b38cff", 0.3)}
    <path d="M${npt(198, 8, 0, -1)}A8 8 0 0 1 ${npt(342, 8, 0, -1)}" stroke="#ffd24a" stroke-width=".7" fill="none"/>${drums}
    <defs>${SV.lin("c", 0, -7, 0, 4.6, [[0, "#c8bcd8"], [0.5, "#5a4a6e"], [1, "#22182e"]])}${SV.lin("hn", 0, -10, 0, -4, AV_GOLD)}</defs>
    <path d="M-2.6 -5.4Q-4.6 -7.4 -4.4 -10Q-2.6 -8.2 -1.2 -6.2ZM3 -5.6Q5 -7.6 5 -10.2Q3 -8.2 1.6 -6.4Z" fill="url(#$hn)" stroke="#5e3c02" stroke-width=".3"/>
    <g fill="none" stroke="#160e20" stroke-width="1.2">${AV_PUFFS[1]}</g><g fill="url(#$c)">${AV_PUFFS[1]}</g>
    <path d="M-6 2.6L-4 .8L-2.4 2.2M3.4 3.2L5.2 1.6L6.8 2.8" stroke="#c79bff" stroke-width=".45" fill="none" opacity=".9"/>
    <path d="M-1.4 -1.6L5.6 -2.2L5.2 2.4H-1Z" fill="#0b0612" stroke="#ffd24a" stroke-width=".4" stroke-linejoin="round"/>${eye("#ff4a3a", "#5a0a0a")}
    <path d="M-2 5L-3 7L-1.8 6.9L-2.8 9.2M2.6 5.2L1.8 7.2L3 7.1L2.2 9" stroke="#ffd60a" stroke-width=".6" fill="none" stroke-linejoin="round"/>
    ${SV.shine("M-4.4 -4.4Q-2.2 -6.6 .8 -6.6", 0.8, 0.5)}</g>`;
}, { canvas: true, dom: true });

/* ---------- フラワーボット ----------
   キャンバスでは 後ろ (bot_flower_back_a*: がく・蝶の羽・後光。回さない) → 葉 → 回る花びら (bot_flower_petals_a*) → 花芯 (もとと同じ) の順に重ねる */
function avPetals(t, n, len, wid, st, edge, rot){
  const p = `M0 -1.2Q${nf(wid)} ${nf(-len * 0.5)} .25 ${nf(-len)}Q0 ${nf(-len - 0.3)} -.25 ${nf(-len)}Q${nf(-wid)} ${nf(-len * 0.5)} 0 -1.2Z`;
  let s = "";
  for (let k = 0; k < n; k++) s += `<path d="${p}" transform="rotate(${nf(rot + k * 360 / n)})"/>`;
  return `<defs>${SV.rad(t + "p", 0, 0, len, st)}</defs><g fill="url(#$${t}p)" stroke="${edge}" stroke-width=".4" stroke-linejoin="round">${s}</g>`;
}
const avFlowerPetals = (t, tier) => tier === 1
  ? avPetals(t + "o", 6, 8, 3.4, [[0, "#ffffff"], [0.45, "#ffd6e8"], [1, "#f590b8"]], "#b84a7a", 30) + avPetals(t + "i", 6, 6.2, 2.6, [[0, "#fff0f6"], [0.35, "#ff9cc6"], [1, "#d0457e"]], "#9c3560", 0)
  : tier === 2
    ? avPetals(t + "o", 8, 7.6, 2.8, [[0, "#ffffff"], [0.4, "#f4c0ff"], [0.8, "#c46ae0"], [1, "#7a3aa8"]], "#5a2a80", 0)
    : avPetals(t + "o", 10, 8.4, 2.6, [[0, "#ffffff"], [0.4, "#fff3b0"], [0.8, "#ffc83d"], [1, "#b07800"]], "#7a5000", 0) + avPetals(t + "i", 5, 5.4, 2.4, [[0, "#ffffff"], [0.6, "#ffe0ee"], [1, "#f07aa8"]], "#c24a7c", 36);
function avFlowerBack(t, tier, anim){
  if (tier === 1) return avPetals(t + "s", 6, 8.8, 1.8, [[0, "#c8f09a"], [0.6, "#5fae3e"], [1, "#22591f"]], "#1c4a1a", 0);
  if (tier === 2){
    const flap = anim ? `<animateTransform attributeName="transform" type="scale" values="1 1;.55 1;1 1" dur=".9s" repeatCount="indefinite"/>` : "";
    const wing = "M0 -.6C2.4 -6.4 8.6 -8 9.2 -4.4C9.6 -1.4 5.4 .2 0 0ZM0 .6C2.8 4.4 6.8 6.6 7.4 4.2C7.8 2.2 4.6 .8 0 .2Z";
    return `<defs>${SV.rad(t + "w", 3, -2, 9, [[0, "#ffffff"], [0.3, "#a8d8ff"], [0.7, "#7a5ae0"], [1, "#3a1a7a"]])}</defs>
      <g>${flap}<g fill="url(#$${t}w)" stroke="#2a1060" stroke-width=".4"><path d="${wing}"/><path d="${wing}" transform="scale(-1 1)"/></g>
      <g fill="#ffd60a"><circle cx="5.8" cy="-4.4" r=".9"/><circle cx="-5.8" cy="-4.4" r=".9"/></g><g fill="#2a1060"><circle cx="5.8" cy="-4.4" r=".4"/><circle cx="-5.8" cy="-4.4" r=".4"/></g></g>`;
  }
  let rays = "";
  for (let k = 0; k < 12; k++) rays += `<path d="M${npt(k * 30 - 5, 7.2)}L${npt(k * 30, 9.8)}L${npt(k * 30 + 5, 7.2)}Z"/>`;
  return `${avAura(t + "a", 0, 0, 10, 10, "#ffe48a", 0.55)}<defs>${SV.lin(t + "r", 0, -10, 0, 10, AV_GOLD)}</defs>
    <g fill="url(#$${t}r)" stroke="#7a5000" stroke-width=".25" stroke-linejoin="round">${rays}</g><circle r="7.4" fill="none" stroke="url(#$${t}r)" stroke-width=".7"/>`;
}
const AV_FLOWER_VB = [[-9.2, -9.2, 18.4, 18.4], [-9.6, -9, 19.2, 18.2], [-10.2, -10.2, 20.4, 20.4]];
defAwake("equip/bot_flower_back", AV_FLOWER_VB, (a, t) => avFlowerBack("b", t, a.anim), { canvas: true });
defAwake("equip/bot_flower_petals", [[-8.4, -8.4, 16.8, 16.8], [-7.8, -7.8, 15.6, 15.6], [-8.8, -8.8, 17.6, 17.6]], (a, t) => avFlowerPetals("a", t), { canvas: true });
defAwake("equip/bot_flower", [[-9.4, -9.4, 18.8, 18.8], [-9.6, -9.2, 19.2, 18.6], [-10.2, -10.4, 20.4, 20.8]], (a, t) => {
  const spin = a.anim ? `<animateTransform attributeName="transform" type="rotate" values="0;360" dur="9s" repeatCount="indefinite"/>` : "";
  const bob = a.anim ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="2.8s" repeatCount="indefinite"/>` : "";
  return `<g>${bob}${avFlowerBack("b", t, a.anim)}${flowerLeaves()}<g>${spin}${avFlowerPetals("a", t)}</g>${flowerCore("c")}</g>`;
}, { canvas: true, dom: true });

/* ---------- ボム (土爆弾・マッシュルームボム。台は 3 つのボムで同じ) ---------- */
function avRack(t, tier){
  const base = bombRack(t);
  if (tier === 1) return `<defs>${SV.lin(t + "o", 0, -5, 0, 5, AV_GOLD)}</defs>
    <path d="M-5.8 -3.2L-6.6 -4.8L-4.6 -4.4ZM-5.8 3.2L-6.6 4.8L-4.6 4.4Z" fill="url(#$${t}o)" stroke="#5e3c02" stroke-width=".2"/>${base}
    <path d="M-4.6 -4.3H-2.6M2.6 -4.3H4.6M-4.6 4.3H-2.6M2.6 4.3H4.6" stroke="url(#$${t}o)" stroke-width=".8" stroke-linecap="round"/>`;
  if (tier === 2) return `<defs>${SV.lin(t + "o", 0, -5.6, 0, 5.6, AV_GOLD)}${SV.lin(t + "p", 0, -5.6, 0, 5.6, AV_STEEL)}</defs>
    <path d="M-6.4 -2.8L-5 -5.4H5L6.4 -2.8V2.8L5 5.4H-5L-6.4 2.8Z" fill="url(#$${t}p)" stroke="#c9d6e2" stroke-width=".35"/>${base}
    <path d="M-4.8 -5H4.8M-4.8 5H4.8" stroke="url(#$${t}o)" stroke-width=".7"/>
    <g fill="#7fff7a" stroke="#1c4a1a" stroke-width=".2"><circle cx="-1" cy="-5" r=".45"/><circle cx="0" cy="-5" r=".45"/><circle cx="1" cy="-5" r=".45"/></g>`;
  return `${avAura(t + "a", 0, 0, 7.6, 6.6, SHIP_CYAN, 0.35)}<defs>${SV.lin(t + "o", 0, -6, 0, 6, AV_GOLD)}</defs>
    <path d="M-5 -4.3L-7 -6.2L-4.4 -5.4ZM5 -4.3L7 -6.2L4.4 -5.4ZM-5 4.3L-7 6.2L-4.4 5.4ZM5 4.3L7 6.2L4.4 5.4Z" fill="url(#$${t}o)" stroke="#5e3c02" stroke-width=".25"/>${base}
    <path d="M-4.4 -3.7H4.4M-4.4 3.7H4.4" stroke="${SHIP_CYAN}" stroke-width=".55" stroke-linecap="round"/>
    <circle cx="${-BOMB_RACK_X}" cy="0" r="2.45" fill="none" stroke="${SHIP_CYAN}" stroke-width=".35" opacity=".8"/><circle cx="${BOMB_RACK_X}" cy="0" r="2.45" fill="none" stroke="${SHIP_CYAN}" stroke-width=".35" opacity=".8"/>`;
}
const AV_RACK_VB = [[-7, -5.6, 14, 11.4], [-6.8, -6, 13.6, 12], [-7.6, -6.8, 15.2, 13.6]];
defAwake("equip/bomb_rack", AV_RACK_VB, (a, t) => avRack("r", t), { canvas: true });
// 土爆弾の玉 (半径 r)
function avSoilBall(t, tier, r){
  const f = v => nf(v * r);
  if (tier === 1){   // とげの機雷
    let sp = "";
    for (let k = 0; k < 8; k++) sp += `M${npt(k * 45 - 12, r * 0.92)}L${npt(k * 45, r * 1.42)}L${npt(k * 45 + 12, r * 0.92)}Z`;
    return `<defs>${SV.lin(t + "s", 0, -r * 1.4, 0, r * 1.4, AV_STEEL)}</defs><path d="${sp}" fill="url(#$${t}s)" stroke="#1c252e" stroke-width="${f(0.06)}" stroke-linejoin="round"/>${soilBall(t, r)}`;
  }
  if (tier === 2){   // 溶岩の岩: 黒い岩に赤く光るひび
    const rock = natBlob(Array.from({ length: 9 }, (_, k) => [k * 40, r * (1.02 + (k % 3 ? 0.06 : -0.08))]));
    return `${avAura(t + "a", 0, 0, r * 1.5, r * 1.5, "#ff6a1a", 0.45)}<defs>${SV.rad(t + "m", -0.35 * r, -0.4 * r, r * 1.6, [[0, "#8a6a5a"], [0.4, "#3a2a24"], [1, "#0e0806"]])}</defs>
      <path d="${rock}" fill="url(#$${t}m)" stroke="#050302" stroke-width="${f(0.1)}"/>
      <path d="M${f(-0.7)} ${f(-0.2)}L${f(-0.2)} ${f(0.1)}L${f(0.1)} ${f(-0.5)}M${f(-0.2)} ${f(0.1)}L${f(0.2)} ${f(0.6)}L${f(0.7)} ${f(0.3)}M${f(0.1)} ${f(-0.5)}L${f(0.5)} ${f(-0.6)}" stroke="#ff8a2a" stroke-width="${f(0.16)}" fill="none" stroke-linecap="round"/>
      <path d="M${f(-0.7)} ${f(-0.2)}L${f(-0.2)} ${f(0.1)}L${f(0.1)} ${f(-0.5)}M${f(-0.2)} ${f(0.1)}L${f(0.2)} ${f(0.6)}" stroke="#fff0a0" stroke-width="${f(0.06)}" fill="none"/>
      <circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.26)}" fill="#c9d6e2" stroke="#3a4652" stroke-width="${f(0.06)}"/><circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.12)}" fill="#ff8a2a"/>`;
  }
  // 隕石の核: ごつごつの殻のすきまから、金とシアンに光る芯
  const shell = natBlob(Array.from({ length: 11 }, (_, k) => [k * 32.7, r * (1.05 + (k % 2 ? 0.1 : -0.06))]));
  return `${avAura(t + "a", 0, 0, r * 1.7, r * 1.7, "#ffd24a", 0.5)}<defs>${SV.rad(t + "m", -0.35 * r, -0.4 * r, r * 1.6, [[0, "#9aa4b4"], [0.45, "#3a404e"], [1, "#0a0c12"]])}${SV.rad(t + "c", 0, 0, r * 0.7, [[0, "#ffffff"], [0.4, "#bff8ff"], [1, SHIP_CYAN, 0.2]])}</defs>
    <path d="${shell}" fill="url(#$${t}m)" stroke="#05060a" stroke-width="${f(0.1)}"/>
    <circle r="${f(0.5)}" fill="url(#$${t}c)"/>
    <path d="M${f(-0.5)} ${f(-0.85)}L${f(-0.15)} ${f(-0.35)}M${f(0.85)} ${f(0.2)}L${f(0.35)} ${f(0.1)}M${f(-0.6)} ${f(0.75)}L${f(-0.25)} ${f(0.3)}" stroke="#ffd24a" stroke-width="${f(0.14)}" stroke-linecap="round"/>
    ${SV.shine(`M${f(-0.62)} ${f(-0.4)}Q${f(-0.45)} ${f(-0.78)} ${f(-0.05)} ${f(-0.86)}`, f(0.12), 0.6)}`;
}
// マッシュルームボムの玉
function avMushBall(t, tier, r){
  const f = v => nf(v * r);
  const cap = (id, cx, cy, s, glow) => `<g transform="translate(${f(cx)} ${f(cy)}) scale(${s})">
    <path d="M${f(-0.32)} ${f(0.05)}Q${f(-0.36)} ${f(0.8)} ${f(-0.22)} ${f(0.9)}H${f(0.22)}Q${f(0.36)} ${f(0.8)} ${f(0.32)} ${f(0.05)}Z" fill="#f4ffe8" stroke="#5a7a6a" stroke-width="${f(0.06)}"/>
    <path d="M${f(-1)} ${f(0.15)}C${f(-1)} ${f(-0.8)} ${f(1)} ${f(-0.8)} ${f(1)} ${f(0.15)}Q0 ${f(-0.05)} ${f(-1)} ${f(0.15)}Z" fill="url(#$${id})" stroke="#04221f" stroke-width="${f(0.08)}"/>
    <g fill="#f4ffe8"${glow ? "" : ' opacity=".9"'}><circle cx="${f(-0.45)}" cy="${f(-0.3)}" r="${f(0.14)}"/><circle cx="${f(0.2)}" cy="${f(-0.45)}" r="${f(0.12)}"/><circle cx="${f(0.55)}" cy="${f(-0.1)}" r="${f(0.1)}"/></g></g>`;
  const grad = SV.rad(t + "m", -0.35 * r, -0.6 * r, r * 1.5, [[0, "#d8fff9"], [0.3, "#5fe6d6"], [0.72, "#1f9c90"], [1, "#073b36"]]);
  if (tier === 1) return `<defs>${grad}</defs>${cap(t + "m", 0, 0.1, 1.05, false)}
    <path d="M${f(-0.9)} ${f(0.15)}Q0 ${f(0)} ${f(0.9)} ${f(0.15)}" stroke="#ffc83d" stroke-width="${f(0.16)}" fill="none"/>`;
  if (tier === 2) return `<defs>${grad}</defs>${cap(t + "m", -0.55, 0.35, 0.62, false)}${cap(t + "m", 0.6, 0.3, 0.66, false)}${cap(t + "m", 0, -0.25, 0.82, false)}
    <circle cx="${f(0.05)}" cy="${f(-0.6)}" r="${f(0.13)}" fill="#c4f03c"/>`;
  return `${avAura(t + "a", 0, 0, r * 1.7, r * 1.7, "#3fd6c6", 0.55)}<defs>${grad}</defs>${cap(t + "m", 0, 0.2, 1.3, true)}
    <g fill="#c4f03c" opacity=".9"><circle cx="${f(-1.1)}" cy="${f(-0.9)}" r="${f(0.1)}"/><circle cx="${f(1.15)}" cy="${f(-0.6)}" r="${f(0.12)}"/><circle cx="${f(0.2)}" cy="${f(-1.3)}" r="${f(0.09)}"/></g>`;
}
const AV_BALL_VB = [[-5, -5, 10, 10], [-5.2, -5.2, 10.4, 10.4], [-6, -6, 12, 12]];
defAwake("equip/soil_ball", AV_BALL_VB, (a, t) => avSoilBall("m", t, BOMB_BALL_R), { canvas: true, dom: true });
defAwake("equip/mushroom_ball", AV_BALL_VB, (a, t) => avMushBall("m", t, BOMB_BALL_R), { canvas: true, dom: true });
const avInRack = (ball, t, x, tier) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${ball(t, tier, BOMB_BALL_R)}</g>`;
defAwake("equip/bomb_soil", AV_RACK_VB, (a, t) => avRack("r", t) + avInRack(avSoilBall, "a", -BOMB_RACK_X, t) + avInRack(avSoilBall, "b", BOMB_RACK_X, t), { canvas: true, dom: true });
defAwake("equip/bomb_mushroom", AV_RACK_VB, (a, t) => avRack("r", t) + avInRack(avMushBall, "a", -BOMB_RACK_X, t) + avInRack(avMushBall, "b", BOMB_RACK_X, t), { canvas: true, dom: true });
