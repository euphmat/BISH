"use strict";
/* =========================================================
   svg/equip-delve.js - 深い層の装備の絵 (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ)
     機首: パイルバンカー equip/pile_iron (キャンバスは筒 equip/pile_case と杭 equip/pile_stake) / 溶岩砲 equip/gun_magma (弾 fx/magma_ball・しぶき fx/magma_splash・焼け fx/magma_burn)
     両翼: 火炎放射器 equip/flame_coal (1 本 equip/flame_coal_one・炎 fx/flame_jet) / チェーンソー equip/saw_iron (1 本 equip/saw_iron_one・キャンバスは equip/saw_motor と equip/saw_bar)
     ボット: 砲台ボット equip/bot_turret (キャンバスは equip/turret_base・turret_gun・turret_legs・turret_mini) / 土鈴ボット equip/bot_bell (響き fx/bell_ring)
     ボム: 連続発破 equip/bomb_blast (玉 equip/blast_ball) / ドリル爆弾 equip/bomb_auger (玉 equip/auger_ball)
   どの絵も 1 つの関数 (段 t = 0〜3) から作り、覚醒の段の絵 (_a1〜_a3) は defAwake で同じ関数から作る。
   覚醒の追加効果の絵 fx/awk_stake … (render/awake-fx.js の AWK_FX_ART) とバッジのアイコン awk/<装備>_<段> (24x24) もここ。
   原点 = スロットの取り付け点 (機首のスロット・翼の付け根) / ボットとボムの玉は中心。光は左上から。
   両翼の 1 本の絵は lo (下の翼の版 = グラデーションを上下逆に) を持ち、キャンバスでは上下反転して描く (render/art-delve.js)
   ========================================================= */

// 色 (光は左上から = 上 (−y) が明るい)
const DV_STEEL = [[0, "#f4f8fb"], [0.3, "#c3ccd4"], [0.65, "#5f6d7a"], [1, "#1e262e"]];
const DV_IRON = [[0, "#cfc8c2"], [0.35, "#77706b"], [1, "#1a1513"]];
const DV_DARK = [[0, "#6d6670"], [0.4, "#3a3439"], [1, "#120e10"]];
const DV_LAVA = [[0, "#fff7c4"], [0.3, "#ffc43c"], [0.7, "#ff5a14"], [1, "#7a1204"]];
const DV_CLAY = [[0, "#fbd9b8"], [0.4, "#d88a5c"], [0.8, "#8f4724"], [1, "#45200c"]];
const DV_BRONZE = [[0, "#fff0c8"], [0.35, "#d9a050"], [0.75, "#7e4e1c"], [1, "#33200a"]];
const DV_RED = [[0, "#ffc0b0"], [0.35, "#e6452e"], [0.8, "#8a1408"], [1, "#3e0602"]];
const DV_ORANGE = [[0, "#fff2bc"], [0.35, "#ffb420"], [0.75, "#c86806"], [1, "#562802"]];
const DV_GOLD = [[0, "#fffbe0"], [0.3, "#ffd84a"], [0.7, "#c48a10"], [1, "#5e3c02"]];
const DV_BLUE = [[0, "#e8f4ff"], [0.3, "#8ab4dc"], [0.7, "#2f4f7a"], [1, "#0e1a2c"]];
const DV_MOUNT = [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]];
// 上から下へのグラデーション (lo = 下の翼の版: 上下逆)
const dvG = (id, y0, y1, st, lo) => SV.lin(id, 0, lo ? y1 : y0, 0, lo ? y0 : y1, st);
const dvRiv = (x, y, r) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${r || 0.32}" fill="#eef3f7" stroke="#1e262e" stroke-width=".15"/>`;
// 翼の付け根の金具 (サンドガンと同じ形)
const dvMount = (p, lo) => `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}</defs><rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;

// 絵の寸法 (render/art-delve.js も使う。アート単位 = ワールド ÷ SHIP_SCALE)
const PILE_KICK_ART = 4.6;                 // 杭が飛び出す長さ
const MAGMA_TIP = [19.4, 19.4, 19.6, 20.6]; // 溶岩砲の口 (段ごと)
const FLAME_TIP = [14.5, 14.5, 14.8, 15.6]; // 火炎放射器の口 (翼の付け根から)
const SAW_ROOT = 11.2, SAW_BAR = 21.3;     // チェーンソーの帯の根もと (翼の付け根から) と、覚醒前の帯の長さ (= len 16 ÷ 0.75)
const SAW_PITCH = 1.6, SAW_FRAMES = 4;      // 鋸の歯の間かくと、流れるコマの数
const TURRET_PIVOT = -1.8;                 // 砲台ボットの砲の回る中心 (本体の中心からの y)
const TURRET_MINI = [20, 6.7];             // 砲台増設の小さな砲台 (game/delve-bot.js の 15・5 ワールド)
const BELL_HANG = 6;                       // 土鈴ボットの吊りひもの上の端 (揺れの中心)

/* ---------- パイルバンカー (機首) ---------- */
// part: 0 = 全部 (DOM) / 1 = 筒 / 2 = 杭 (キャンバスは杭を飛び出させて描く)
function dvPile(p, t, part){
  const defs = `<defs>${DP_HB()}${SV.lin(p + "s", 0, -5, 0, 5, t === 3 ? DV_BLUE : DV_STEEL)}${SV.lin(p + "r", 0, -2.2, 0, 2.2, DV_STEEL)}
    ${SV.lin(p + "g", 0, -2.8, 0, 2.8, DV_GOLD)}${SV.lin(p + "b", 0, -5, 0, 5, t === 3 ? DV_GOLD : DV_BRONZE)}${SV.lin(p + "x", 0, -1, 0, 1, DV_RED)}</defs>`;
  // 杭: 根もとの円盤 → 磨いた棒 → 先端 (段 1 = 楔の返し・段 2 = 炸薬の芯・段 3 = 金の先端と青い光)
  const head = t === 0 ? "M15.4 -2L20 0 15.4 2Z" : t === 1 ? "M15 -2.6H16.4L20.6 0 16.4 2.6H15L15.8 0Z" : t === 2 ? "M15.2 -2.4L21 0 15.2 2.4Z" : "M15.2 -2.8L22 0 15.2 2.8Z";
  let stake = `<circle cx="5" cy="0" r="2.1" fill="url(#$${p}r)" stroke="#1e262e" stroke-width=".3"/>
    <rect x="5" y="-1.5" width="10.8" height="3" rx=".5" fill="url(#$${p}r)" stroke="#1e262e" stroke-width=".3"/>
    <path d="M5.6 -.85H15.2" stroke="#ffffff" stroke-width=".4" opacity=".75" stroke-linecap="round"/>
    <path d="${head}" fill="url(#$${p}${t === 3 ? "g" : "r"})" stroke="${t === 3 ? "#5e3c02" : "#1e262e"}" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M15.8 -1.2L${t === 3 ? 20.6 : 18.8} -.2" stroke="#ffffff" stroke-width=".35" opacity=".7" stroke-linecap="round"/>`;
  if (t === 1) stake += `<path d="M13.2 -1.5L14.6 -2.7 15 -1.5ZM13.2 1.5L14.6 2.7 15 1.5Z" fill="url(#$${p}r)" stroke="#1e262e" stroke-width=".25"/>`;
  if (t === 2) stake += `<rect x="9" y="-.55" width="6" height="1.1" rx=".5" fill="url(#$${p}x)"/><path d="M9.4 0H14.6" stroke="#ffd08a" stroke-width=".3"/>`;
  if (t === 3) stake += `<path d="M6.4 0H15.4" stroke="${SHIP_CYAN}" stroke-width=".55" opacity=".9"/><path d="M6.4 0H15.4" stroke="#ffffff" stroke-width=".2"/>`;
  // 筒: 取り付けのハブ → 油圧の筒 (帯と鋲) → 油圧の管 → 杭を通す 2 本のレール → 黄と黒の口
  let cs = `${dpHub()}
    <path d="M3 -4.8C3 -7 9.4 -7.3 11.6 -3.8" stroke="#15181c" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M3 -4.8C3 -7 9.4 -7.3 11.6 -3.8" stroke="#5a646e" stroke-width=".4" fill="none" stroke-linecap="round"/>
    <rect x="2.4" y="-5" width="9.2" height="10" rx="2.2" fill="url(#$${p}s)" stroke="#1e262e" stroke-width=".4"/>
    <rect x="4" y="-5.15" width="1" height="10.3" fill="url(#$${p}b)"/><rect x="9.2" y="-5.15" width="1" height="10.3" fill="url(#$${p}b)"/>
    <path d="M3.4 -4.2H10.6" stroke="#ffffff" stroke-width=".5" opacity=".75" stroke-linecap="round"/>
    ${dvRiv(3.2, -3.4)}${dvRiv(3.2, 3.4)}${dvRiv(10.8, -3.4)}${dvRiv(10.8, 3.4)}
    <circle cx="7" cy="-2.6" r="1" fill="#3a0a06" stroke="#1e262e" stroke-width=".25"/><circle cx="6.7" cy="-2.9" r=".35" fill="#ff8a6a" opacity=".8"/>
    <rect x="11" y="-3.9" width="5.4" height="1.3" rx=".4" fill="url(#$${p}s)" stroke="#1e262e" stroke-width=".25"/><rect x="11" y="2.6" width="5.4" height="1.3" rx=".4" fill="url(#$${p}s)" stroke="#1e262e" stroke-width=".25"/>
    <path d="M15.4 -4.4H17V-2.2H15.4ZM15.4 2.2H17V4.4H15.4Z" fill="#ffc83d" stroke="#3a2a08" stroke-width=".3"/>
    <path d="M15.4 -2.8L16.4 -4.4M16.2 -2.2L17 -3.4M15.4 3.6L16.4 2.2M16.2 4.4L17 3.2" stroke="#2c1d05" stroke-width=".45"/>`;
  if (t === 1) cs += `<path d="M17 -4.4L19.4 -3.5 17 -2.4ZM17 4.4L19.4 3.5 17 2.4Z" fill="url(#$${p}r)" stroke="#1e262e" stroke-width=".3" stroke-linejoin="round"/>`;
  if (t === 2) for (const s of [-1, 1]) cs += `<rect x="4.6" y="${s < 0 ? -7 : 5.1}" width="5.4" height="1.9" rx=".9" fill="url(#$${p}x)" stroke="#3e0602" stroke-width=".3"/>
    <rect x="6.8" y="${s < 0 ? -7.1 : 5}" width=".8" height="2.1" fill="#ffc83d"/><circle cx="10.3" cy="${s * 6.05}" r=".45" fill="#2a2a2a"/>`;
  if (t === 3){
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++){   // 鉄杭の雨: 筒のわきに小さな杭の束
      const y = s * (5.8 + k * 1.15);
      cs += `<path d="M${nf(2.8 + k * 0.5)} ${nf(y - 0.35)}H${nf(9 + k * 0.5)}L${nf(10.4 + k * 0.5)} ${nf(y)} ${nf(9 + k * 0.5)} ${nf(y + 0.35)}H${nf(2.8 + k * 0.5)}Z" fill="url(#$${p}r)" stroke="#1e262e" stroke-width=".2"/>`;
    }
    cs += `<rect x="2.4" y="-5" width="9.2" height="10" rx="2.2" fill="none" stroke="url(#$${p}b)" stroke-width=".45"/><path d="M5.2 0H8.8" stroke="${SHIP_CYAN}" stroke-width=".5" opacity=".8"/>`;
  }
  return defs + (part === 1 ? cs : part === 2 ? stake : stake + cs);
}
defSVG("equip/pile_iron", [-1, -7.6, 21.6, 15.2], () => dvPile("p", 0, 0), { canvas: true, dom: true });
defAwake("equip/pile_iron", [[-1, -7.6, 22.2, 15.2], [-1, -7.8, 22.6, 15.6], [-1, -9.6, 23.6, 19.2]], (a, t) => dvPile("p", t, 0), { canvas: true, dom: true });
defSVG("equip/pile_case", [-1, -7.6, 19, 15.2], () => dvPile("p", 0, 1), { canvas: true });
defAwake("equip/pile_case", [[-1, -7.6, 21, 15.2], [-1, -7.8, 19, 15.6], [-1, -9.6, 19, 19.2]], (a, t) => dvPile("p", t, 1), { canvas: true });
defSVG("equip/pile_stake", [2.6, -2.4, 18, 4.8], () => dvPile("p", 0, 2), { canvas: true });
defAwake("equip/pile_stake", [[2.6, -3, 18.6, 6], [2.6, -2.6, 19, 5.2], [2.6, -3.1, 20, 6.2]], (a, t) => dvPile("p", t, 2), { canvas: true });
// 杭がたまった光 (筒の灯。原点 = 灯の中心)
defSVG("equip/pile_glow", [-4, -4, 8, 8], `<defs>${SV.rad("g", 0, 0, 4, [[0, "#ffffff"], [0.25, "#ffd08a", 0.9], [0.6, "#ff5a2a", 0.45], [1, "#ff3a1a", 0]])}</defs><circle r="4" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 溶岩砲 (機首) ---------- */
function dvMagma(p, t){
  const tip = MAGMA_TIP[t], bh = t >= 2 ? 3 : 2.7;
  let s = `<defs>${DP_HB()}${SV.lin(p + "s", 0, -5.6, 0, 5.6, DV_DARK)}${SV.lin(p + "k", 0, -bh, 0, bh, DV_IRON)}${SV.radBox(p + "m", [[0, "#ffffff"], [0.3, "#ffe07a"], [0.7, "#ff7a1a"], [1, "#b8260a"]])}
    ${SV.lin(p + "b", 0, -5.6, 0, 5.6, t === 3 ? DV_GOLD : DV_BRONZE)}${SV.lin(p + "o", 0, -9, 0, 9, [[0, "#9a7ab8"], [0.5, "#3a2a4e"], [1, "#0c0814"]])}</defs>
    ${dpHub()}`;
  if (t >= 2) for (const y of [-1, 1]) s += `<path d="M4.4 ${y * 5}L5.7 ${y * 7.8} 7 ${y * 5}Z" fill="url(#$${p}s)" stroke="#0a0607" stroke-width=".3"/><ellipse cx="5.7" cy="${y * 7.6}" rx=".7" ry=".35" fill="url(#$${p}m)"/>`;
  if (t === 3) for (const y of [-1, 1]) s += `<path d="M8 ${y * 5}L9.4 ${y * 8.4} 9.6 ${y * 5}ZM2.8 ${y * 4}L2.6 ${y * 7} 4.2 ${y * 4.8}Z" fill="url(#$${p}o)" stroke="#1a1024" stroke-width=".25"/>`;
  // 溶岩の釜 (ひび割れから光が漏れる・のぞき窓)
  s += `<rect x="2.2" y="-5.4" width="8.2" height="10.8" rx="3.4" fill="url(#$${p}s)" stroke="#0a0607" stroke-width=".4"/>
    <ellipse cx="6.3" cy="0" rx="2.6" ry="2.2" fill="url(#$${p}m)" stroke="#2a1008" stroke-width=".45"/>
    <path d="M3.2 -3.6l1.4 1 .2 1.4M9.2 -4l-1 1.2.4 1M3.6 3.8l1.2-1.4M9 3.4l-1.4-.8" stroke="#ff7a1a" stroke-width=".45" fill="none" stroke-linecap="round"/>
    <path d="M3.8 -4.7H8.8" stroke="#ffffff" stroke-width=".4" opacity=".45" stroke-linecap="round"/>`;
  if (t >= 1) s += `<rect x="2.2" y="-.6" width="8.2" height="1.2" fill="url(#$${p}b)" opacity=".85"/><path d="M6.3 5.4C6.3 6.4 5.6 6.8 6.3 7.6 7 6.8 6.3 6.4 6.3 5.4Z" fill="url(#$${p}m)"/>`;
  // 砲身 (熱を逃がすひれ・中を流れる溶岩の光)
  s += `<path d="M10 ${-bh}H${tip - 1.2}L${tip - 0.8} ${-bh + 0.5}V${bh - 0.5}L${tip - 1.2} ${bh}H10Z" fill="url(#$${p}k)" stroke="#0a0607" stroke-width=".35"/>
    <path d="M10.4 0H${tip - 1}" stroke="#ff8a2a" stroke-width=".8" opacity=".85"/><path d="M10.4 0H${tip - 1}" stroke="#fff2b0" stroke-width=".3"/>
    <path d="M10.4 ${-bh + 0.5}H${tip - 1.4}" stroke="#ffffff" stroke-width=".3" opacity=".5"/>`;
  const fins = t >= 1 ? [11.4, 13.2, 15, 16.8] : [11.6, 13.8, 16];
  for (const x of fins) s += `<rect x="${x}" y="${-bh - 0.9}" width=".9" height="${nf(bh * 2 + 1.8)}" rx=".3" fill="url(#$${p}s)" stroke="#0a0607" stroke-width=".2"/>`;
  if (t === 3) s += `<path d="M${tip - 3.2} -3.2L${tip} -4.4V4.4L${tip - 3.2} 3.2Z" fill="url(#$${p}s)" stroke="#0a0607" stroke-width=".35"/>
    <path d="M${tip} -4.4V4.4" stroke="url(#$${p}b)" stroke-width=".7"/><ellipse cx="${tip}" cy="0" rx=".7" ry="3" fill="url(#$${p}m)"/>`;
  else s += `<rect x="${tip - 1.2}" y="-2.6" width="1.3" height="5.2" rx=".4" fill="url(#$${p}s)" stroke="#0a0607" stroke-width=".3"/><ellipse cx="${tip}" cy="0" rx=".5" ry="1.6" fill="url(#$${p}m)"/>`;
  return s;
}
defSVG("equip/gun_magma", [-1, -6, 21, 12], () => dvMagma("m", 0), { canvas: true, dom: true });
defAwake("equip/gun_magma", [[-1, -7.8, 21, 15.6], [-1, -8.2, 21.2, 16.4], [-1, -8.8, 22.4, 17.6]], (a, t) => dvMagma("m", t), { canvas: true, dom: true });
// 溶岩の弾 (原点 = 中心。+x が進む向き): 黒い殻の割れ目から光る、しずくの形
defSVG("fx/magma_ball", [-5.6, -3, 9.6, 6], `<defs>${SV.rad("d", 0.6, -0.5, 3, [[0, "#ffffff"], [0.35, "#ffd24a"], [0.75, "#ff5a14"], [1, "#8a1606"]])}${SV.lin("t", -5, 0, 1, 0, [[0, "#ff5a14", 0], [1, "#ffb020", 0.8]])}</defs>
  <path d="M-5.2 0C-3 -1 -1.6 -2 0 -2.1 2.4 -2.1 3.4 -1 3.4 0 3.4 1 2.4 2.1 0 2.1 -1.6 2 -3 1 -5.2 0Z" fill="url(#$t)"/>
  <circle cx=".6" cy="0" r="2.2" fill="url(#$d)"/><path d="M-.6 -1.4l.7.6-.3.8M1.6 .8l.6.7" stroke="#5a1004" stroke-width=".35" fill="none"/>`, { canvas: true });
// 溶岩のしぶき (原点 = 当たった所。+x = 飛んで来た向きの反対)
defSVG("fx/magma_splash", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffe07a", 0.9], [0.5, "#ff7a1a", 0.5], [1, "#ff3a0a", 0]])}${SV.radBox("d", [[0, "#ffffff"], [0.4, "#ffc43c"], [1, "#c8300a"]])}</defs>
  <circle r="7" fill="url(#$g)"/>${avRing(7, 6.4, (x, y, k) => `<circle cx="${nf(x * (k % 2 ? 1.2 : 0.9))}" cy="${nf(y * (k % 2 ? 1.2 : 0.9))}" r="${nf(1 + (k % 3) * 0.35)}" fill="url(#$d)"/>`, 10)}`, { canvas: true });
defSVG("fx/magma_flash", [-5, -5, 10, 10], `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.3, "#ffd24a", 0.9], [0.7, "#ff5a14", 0.4], [1, "#ff3a0a", 0]])}</defs><circle r="5" fill="url(#$f)"/>`, { canvas: true });
// 焼けているブロックの光 (原点 = ブロックの中心。1 ブロック = 24): 赤熱と、ゆらぐ小さな炎
defSVG("fx/magma_burn", [-14, -14, 28, 28], () => `<defs>${SV.radBox("g", [[0, "#ffd24a", 0.75], [0.45, "#ff6a1a", 0.45], [1, "#ff2a0a", 0]])}${SV.radBox("f", [[0, "#fff4b0"], [0.5, "#ffa020", 0.85], [1, "#ff4a0a", 0]])}</defs>
  <rect x="-13" y="-13" width="26" height="26" rx="6" fill="url(#$g)"/>
  ${avRing(5, 6.5, (x, y, k) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx="${nf(1.6 + (k % 2) * 0.6)}" ry="${nf(2.6 + (k % 3) * 0.5)}" fill="url(#$f)"/>`, 20)}
  <path d="M-8 -4l3 2 1 4M6 -7l-2 4 2 3M-3 7l3-2 4 1" stroke="#ffe07a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85"/>`, { canvas: true });

/* ---------- 火炎放射器 (両翼。1 本の絵の原点 = 翼の付け根) ---------- */
function dvFlameOne(p, t, lo){
  const tip = FLAME_TIP[t];
  let s = `<defs>${dvG(p + "s", -1.3, 1.3, DV_STEEL, lo)}${dvG(p + "c", -4.6, -1.2, DV_DARK, lo)}${dvG(p + "b", -1.4, 1.4, DV_BRONZE, lo)}
    ${dvG(p + "r", -4.6, -1.4, DV_RED, lo)}${dvG(p + "g", -2.6, 2.6, DV_GOLD, lo)}${SV.radBox(p + "e", [[0, "#ffffff"], [0.4, "#ffc43c"], [1, "#ff4a0a"]])}</defs>
    ${dvMount(p, lo)}`;
  if (t >= 1) s += `<rect x="3" y="1.3" width="9.4" height="1.3" rx=".5" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".25"/>
    <path d="M.8 1.4H2.8L2.4 2L2.8 2.6L2.4 3.2L2.8 3.8H.8L1.2 3.2L.8 2.6L1.2 2Z" fill="#5a3a24" stroke="#2a1608" stroke-width=".25"/>`;
  // 燃料の管 (真鍮の帯) と、石炭を入れるホッパー
  s += `<rect x="2.2" y="-1.2" width="10.6" height="2.4" rx=".6" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".3"/>
    <rect x="8.2" y="-1.4" width=".8" height="2.8" fill="url(#$${p}b)"/><rect x="11.4" y="-1.4" width=".8" height="2.8" fill="url(#$${p}b)"/>
    <path d="M2.6 ${lo ? 0.7 : -0.7}H12.4" stroke="#ffffff" stroke-width=".3" opacity=".55" stroke-linecap="round"/>
    <path d="M2 -1.2L2.8 -4.6H7.8L8.6 -1.2Z" fill="url(#$${p}c)" stroke="#0a0a0c" stroke-width=".3" stroke-linejoin="round"/>
    <g fill="${t === 3 ? "#5a1a08" : "#25252a"}"><circle cx="4" cy="-3.3" r=".75"/><circle cx="5.5" cy="-3.9" r=".65"/><circle cx="6.6" cy="-2.9" r=".8"/><circle cx="4.9" cy="-2.3" r=".6"/></g>
    <g fill="${t === 3 ? "#ffb020" : "#ff7a2a"}" opacity="${t === 3 ? 0.95 : 0.7}"><circle cx="4.2" cy="-3.5" r=".22"/><circle cx="6.4" cy="-3.1" r=".2"/></g>
    <path d="M3 -4.3H7.4" stroke="#ffffff" stroke-width=".3" opacity="${lo ? 0.35 : 0.7}" stroke-linecap="round"/>`;
  if (t >= 2) s += `<rect x="8.6" y="-4.4" width="3.8" height="2.9" rx="1.3" fill="url(#$${p}r)" stroke="#3e0602" stroke-width=".3"/><path d="M9.2 -3.9H11.8" stroke="#ffd0c0" stroke-width=".3" opacity=".7"/>
    <g fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".2">${[12.8, 13.5, 14.2].map(x => `<rect x="${x}" y="-2.9" width=".4" height="5.8" rx=".2"/>`).join("")}</g>`;
  // 口 (段 3 = 金の竜の頭)
  if (t === 3) s += `<path d="M11.6 -1.6C12.6 -3.2 14.6 -3 15.6 -1.6L14.6 -.6H15.6L15 .8C14.2 2.4 12.4 2.6 11.6 1.6Z" fill="url(#$${p}g)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>
    <circle cx="13.1" cy="-1.5" r=".42" fill="${SHIP_CYAN}"/><path d="M12.2 -2.4L11.4 -3.6 12.9 -2.7" fill="url(#$${p}g)" stroke="#5e3c02" stroke-width=".2"/>
    <ellipse cx="${tip}" cy="0" rx=".35" ry=".7" fill="url(#$${p}e)"/>`;
  else s += `<path d="M12.6 -1.5L${tip} -2.2V2.2L12.6 1.5Z" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".3"/>
    <ellipse cx="${tip}" cy="0" rx=".45" ry="1.9" fill="#1a0a04"/><ellipse cx="${nf(tip - 0.05)}" cy="0" rx=".3" ry="1.2" fill="url(#$${p}e)"/>
    <path d="M${tip + 0.1} -2.4c.8-.2 1.4.2 1.6.8-.6-.1-1.2 0-1.6-.8z" fill="#7fd4ff" opacity=".85"/>`;
  return s;
}
const FLAME_VB = [[-2, -5, 17.4, 8], [-2, -5, 17.4, 9], [-2, -5, 17.6, 9], [-2, -5.6, 18.4, 10]];
const dvWing = (fn, t) => `<g transform="translate(0 ${-BLADE_ROOT_Y})">${fn("u", t, false)}</g><g transform="translate(0 ${BLADE_ROOT_Y}) scale(1 -1)">${fn("l", t, true)}</g>`;
defSVG("equip/flame_coal_one", FLAME_VB[0], (a) => dvFlameOne("f", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/flame_coal_one", FLAME_VB.slice(1), (a, t) => dvFlameOne("f", t, !!a.lo), { canvas: true, dom: true });
defSVG("equip/flame_coal", [-2, -20.4, 18.6, 40.8], () => dvWing(dvFlameOne, 0), { dom: true });
defAwake("equip/flame_coal", [[-2, -20.4, 18.6, 40.8], [-2, -20.4, 18.6, 40.8], [-2, -20.8, 18.6, 41.6]], (a, t) => dvWing(dvFlameOne, t), { dom: true });
// 炎 (原点 = 口。+x へ 40 の長さ。キャンバスで炎の長さに伸ばして "lighter" で描く。f = ゆらぎのコマ)
defSVG("fx/flame_jet", [0, -7.4, 42, 14.8], (a) => {
  const f = a.f || 0, w = [0, 0.8, -0.6][f % 3];
  return `<defs>${SV.lin("o", 0, 0, 40, 0, [[0, "#fff6d0", 0.95], [0.25, "#ffd24a", 0.85], [0.6, "#ff7a1a", 0.6], [1, "#c8200a", 0]])}
    ${SV.lin("i", 0, 0, 30, 0, [[0, "#ffffff"], [0.4, "#fff2a0", 0.8], [1, "#ffb020", 0]])}${SV.rad("b", 1, 0, 4, [[0, "#cfeeff", 0.9], [1, "#3aa0ff", 0]])}</defs>
    <path d="M0 -1.6C10 -${nf(3.4 + w)} 22 -${nf(6.4 - w)} 40 -5.2 35 -${nf(2 + w)} 36 ${nf(1.4 - w)} 40 ${nf(5.6 + w)} 22 ${nf(6.4 + w)} 10 3.4 0 1.6Z" fill="url(#$o)"/>
    <path d="M6 -2.2C12 -${nf(4.4 - w)} 18 -${nf(3.8 + w)} 26 -${nf(5.8 + w)} 22 -2.2 24 -1 27 ${nf(-0.4 + w)}Z" fill="url(#$o)" opacity=".7"/>
    <path d="M6 2.2C12 ${nf(4.6 + w)} 18 ${nf(4 - w)} 25 ${nf(5.6 - w)} 22 2.4 24 1.2 27 ${nf(0.6 - w)}Z" fill="url(#$o)" opacity=".7"/>
    <path d="M0 -.9C8 -1.6 18 -${nf(2.6 + w * 0.5)} 30 -1.6 27 0 27 0 30 1.6 18 ${nf(2.6 - w * 0.5)} 8 1.6 0 .9Z" fill="url(#$i)"/>
    <ellipse cx="1.6" cy="0" rx="3" ry="1.4" fill="url(#$b)"/>`;
}, { canvas: true });

/* ---------- チェーンソー (両翼。1 本の絵の原点 = 翼の付け根。帯は SAW_ROOT から前へ) ---------- */
function dvSawMotor(p, t, lo){
  let s = `<defs>${dvG(p + "o", -3.4, 3.4, t === 3 ? DV_GOLD : t === 2 ? DV_RED : DV_ORANGE, lo)}${dvG(p + "s", -1.6, 1.6, DV_STEEL, lo)}${dvG(p + "d", -3.4, 3.4, DV_DARK, lo)}</defs>
    ${dvMount(p, lo)}
    <path d="M3.6 -3.4C3.8 -5.4 7.6 -5.4 7.9 -3.4" stroke="#202428" stroke-width=".95" fill="none" stroke-linecap="round"/><path d="M4 -3.6C4.3 -4.9 7.2 -4.9 7.5 -3.6" stroke="#6a747e" stroke-width=".3" fill="none"/>
    <path d="M1 -3.4H9.8L11.8 -2V2L9.8 3.4H1L.2 2.4V-2.4Z" fill="url(#$${p}o)" stroke="#3a1c02" stroke-width=".35" stroke-linejoin="round"/>
    <rect x="2.2" y="-2.6" width="4.6" height="4" rx=".6" fill="url(#$${p}d)" stroke="#0a0a0c" stroke-width=".25"/>
    <path d="M3 -2.4V1.2M4 -2.4V1.2M5 -2.4V1.2M6 -2.4V1.2" stroke="#6a6470" stroke-width=".35"/>
    <circle cx="8.6" cy="-1.7" r=".7" fill="#1a1a1e" stroke="#0a0a0c" stroke-width=".2"/>
    <path d="M1.4 ${lo ? 2.8 : -2.8}H9.4" stroke="#ffffff" stroke-width=".35" opacity="${lo ? 0.4 : 0.7}" stroke-linecap="round"/>
    <circle cx="${SAW_ROOT}" cy="0" r="1.7" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".3"/><circle cx="${SAW_ROOT}" cy="0" r=".6" fill="#1c252e"/>`;
  if (t >= 1) s += `<path d="M9.8 -3.4L11 -4.6 11.8 -2ZM9.8 3.4L11 4.6 11.8 2Z" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".25"/>`;
  if (t === 3) s += `<path d="M2.2 -.6H6.8" stroke="${SHIP_CYAN}" stroke-width=".5"/><circle cx="${SAW_ROOT}" cy="0" r=".35" fill="${SHIP_CYAN}"/>`;
  return s;
}
// 鋸の帯 (原点 = 帯の根もと。+x へ SAW_BAR)。off = 歯の流れ (0〜SAW_PITCH)
function dvSawBar(p, t, off, lo){
  const L = SAW_BAR, th = t >= 1 ? 1.3 : 0.9, tc = t === 3 ? "url(#$" + p + "g)" : t === 2 ? "#ffb04a" : "#d6dde4";
  let teeth = "";
  for (let k = -1; k * SAW_PITCH < L - 1.4; k++){
    const x = k * SAW_PITCH + (off || 0);
    if (x < -0.2 || x > L - 2.6) continue;
    teeth += `M${nf(x)} -2.2L${nf(x + 0.6)} ${nf(-2.2 - th)}L${nf(x + 1.2)} -2.2ZM${nf(x + 0.4)} 2.2L${nf(x + 1)} ${nf(2.2 + th)}L${nf(x + 1.6)} 2.2Z`;
  }
  return `<defs>${dvG(p + "s", -2.2, 2.2, t === 2 ? DV_BLUE : DV_STEEL, lo)}${dvG(p + "g", -3.6, 3.6, DV_GOLD, lo)}</defs>
    <path d="${teeth}" fill="${tc}" stroke="#1c252e" stroke-width=".18" stroke-linejoin="round"/>
    <path d="M0 -2.4H${nf(L - 2.2)}A2.4 2.4 0 0 1 ${nf(L - 2.2)} 2.4H0Z" fill="#20262c"/>
    <path d="M0 -1.9H${nf(L - 2.2)}A1.9 1.9 0 0 1 ${nf(L - 2.2)} 1.9H0Z" fill="url(#$${p}s)" stroke="#1c252e" stroke-width=".2"/>
    <path d="M1 0H${nf(L - 2.6)}" stroke="${t === 3 ? SHIP_CYAN : "#3a444e"}" stroke-width="${t === 3 ? 0.5 : 0.4}"/>
    <path d="M1 ${lo ? 1.2 : -1.2}H${nf(L - 3)}" stroke="#ffffff" stroke-width=".3" opacity="${lo ? 0.35 : 0.6}" stroke-linecap="round"/>
    ${dvRiv(2.4, 0, 0.4)}${dvRiv(nf(L - 2.2), 0, 0.4)}`;
}
const dvSawOne = (p, t, lo) => dvSawMotor(p + "m", t, lo) + `<g transform="translate(${SAW_ROOT} 0)">${dvSawBar(p + "b", t, 0, lo)}</g>`;
const SAW_VB = [[-2, -5.6, 36, 10.4], [-2, -5.6, 36, 10.4], [-2, -5.6, 36, 10.4], [-2, -5.6, 36, 10.4]];
defSVG("equip/saw_iron_one", SAW_VB[0], (a) => dvSawOne("s", 0, !!a.lo), { dom: true });
defAwake("equip/saw_iron_one", SAW_VB.slice(1), (a, t) => dvSawOne("s", t, !!a.lo), { dom: true });
defSVG("equip/saw_iron", [-2, -20.4, 36, 40.8], () => dvWing(dvSawOne, 0), { dom: true });
defAwake("equip/saw_iron", [[-2, -20.4, 36, 40.8], [-2, -20.4, 36, 40.8], [-2, -20.4, 36, 40.8]], (a, t) => dvWing(dvSawOne, t), { dom: true });
defSVG("equip/saw_motor", [-2, -5.6, 14.2, 10.4], (a) => dvSawMotor("m", 0, !!a.lo), { canvas: true });
defAwake("equip/saw_motor", [[-2, -5.6, 14.2, 10.4], [-2, -5.6, 14.2, 10.4], [-2, -5.6, 14.2, 10.4]], (a, t) => dvSawMotor("m", t, !!a.lo), { canvas: true });
defSVG("equip/saw_bar", [-0.6, -3.8, SAW_BAR + 1.2, 7.6], (a) => dvSawBar("b", 0, a.off, !!a.lo), { canvas: true });
defAwake("equip/saw_bar", [[-0.6, -3.8, SAW_BAR + 1.2, 7.6], [-0.6, -3.8, SAW_BAR + 1.2, 7.6], [-0.6, -3.8, SAW_BAR + 1.2, 7.6]], (a, t) => dvSawBar("b", t, a.off, !!a.lo), { canvas: true });

/* ---------- 砲台ボット (原点 = 本体の中心) ---------- */
// part: 0 = 全部 (DOM) / 1 = 本体 / 2 = 砲 (原点 = 砲の回る中心。+x が砲口) / 3 = 下ろした脚
function dvTurret(p, t, part){
  const defs = `<defs>${SV.lin(p + "a", 0, -4, 0, 4, t === 3 ? DV_BLUE : DV_STEEL)}${SV.lin(p + "c", 0, -2.6, 0, 3, DV_CLAY)}${SV.lin(p + "k", 0, -1.2, 0, 1.2, DV_IRON)}
    ${SV.lin(p + "g", 0, -4, 0, 4, DV_GOLD)}${SV.rad(p + "d", -1, -1.4, 4, [[0, "#ffffff"], [0.35, "#c9d2da"], [0.8, "#4e5a66"], [1, "#1e262e"]])}</defs>`;
  // 脚 (下ろすと 3 本が地面へ開く)
  const legs = `<g stroke="#1e262e" stroke-width="1.5" stroke-linecap="round"><path d="M-3.4 2.6L-7.4 8.2M3.4 2.6L7.4 8.2M0 3.4V9"/></g>
    <g stroke="url(#$${p}a)" stroke-width=".8" stroke-linecap="round"><path d="M-3.4 2.6L-7.4 8.2M3.4 2.6L7.4 8.2M0 3.4V9"/></g>
    <g fill="#ffc83d" stroke="#3a2a08" stroke-width=".25"><rect x="-8.6" y="7.8" width="2.4" height="1" rx=".4"/><rect x="6.2" y="7.8" width="2.4" height="1" rx=".4"/><rect x="-1.2" y="8.6" width="2.4" height="1" rx=".4"/></g>`;
  // 本体: 土の色の装甲の箱 (石と粘土で作る) と、噴射口
  let base = `<path d="M-6 -1.6L-4.6 -3.2H4.6L6 -1.6V2.4L4.4 4H-4.4L-6 2.4Z" fill="url(#$${p}c)" stroke="#45200c" stroke-width=".4" stroke-linejoin="round"/>
    <path d="M-5.6 1H5.6" stroke="#5a2a10" stroke-width=".35"/><path d="M-4.4 -2.6H4.4" stroke="#ffe8d0" stroke-width=".4" opacity=".7" stroke-linecap="round"/>
    ${dvRiv(-4.6, -.6, .35)}${dvRiv(4.6, -.6, .35)}${dvRiv(-4.2, 2.6, .3)}${dvRiv(4.2, 2.6, .3)}
    <rect x="-3" y="3.8" width="6" height="1.2" rx=".5" fill="#2a2e34"/><circle cx="-1.6" cy="4.6" r=".45" fill="#7df9ff" opacity=".8"/><circle cx="1.6" cy="4.6" r=".45" fill="#7df9ff" opacity=".8"/>`;
  if (t === 3) base += `<path d="M-6 -1.6L-4.6 -3.2H4.6L6 -1.6" stroke="url(#$${p}g)" stroke-width=".6" fill="none"/><path d="M-3 1H3" stroke="${SHIP_CYAN}" stroke-width=".5"/>`;
  // 砲: 丸い砲塔と砲身 (段 1 = 背中の迫撃砲・段 2 = 長い砲身とスコープ・段 3 = 金の帯)
  const L = t >= 2 ? 11.4 : 8.2;
  let gun = "";
  if (t >= 1) gun += `<g transform="rotate(-38 -1 -1)"><rect x="-1.8" y="-6.4" width="2.6" height="4.6" rx=".6" fill="url(#$${p}k)" stroke="#0a0a0c" stroke-width=".3"/><ellipse cx="-.5" cy="-6.4" rx="1.3" ry=".5" fill="#0a0a0c"/></g>`;
  gun += `<rect x="1.6" y="-1" width="${L - 1.6}" height="2" rx=".5" fill="url(#$${p}k)" stroke="#0a0a0c" stroke-width=".3"/>
    <path d="M2 -.5H${L - 0.6}" stroke="#ffffff" stroke-width=".3" opacity=".55"/>
    <rect x="${L - 1.4}" y="-1.4" width="1.6" height="2.8" rx=".4" fill="url(#$${p}a)" stroke="#1e262e" stroke-width=".3"/>`;
  if (t >= 2) gun += `<rect x="3.4" y="-2.8" width="4" height="1.2" rx=".5" fill="#1e262e"/><circle cx="7.4" cy="-2.2" r=".55" fill="#7df9ff"/><path d="M${L - 1} -1.4V1.4" stroke="#0a0a0c" stroke-width=".4"/>`;
  gun += `<circle r="3.4" fill="url(#$${p}d)" stroke="#1e262e" stroke-width=".4"/><path d="M-2.4 -1.4A2.8 2.8 0 0 1 .6 -2.8" stroke="#ffffff" stroke-width=".45" fill="none" opacity=".8" stroke-linecap="round"/>
    <circle cx="1" cy=".2" r=".8" fill="#ff4a2a" stroke="#3a0a06" stroke-width=".25"/>`;
  if (t === 3) gun += `<circle r="3.4" fill="none" stroke="url(#$${p}g)" stroke-width=".55"/><rect x="${L - 1.4}" y="-1.4" width="1.6" height="2.8" rx=".4" fill="none" stroke="url(#$${p}g)" stroke-width=".4"/>`;
  if (part === 1) return defs + base;
  if (part === 2) return defs + gun;
  if (part === 3) return defs + legs;
  return defs + legs + base + `<g transform="translate(0 ${TURRET_PIVOT})">${gun}</g>`;
}
defSVG("equip/bot_turret", [-9, -9, 21, 19], () => dvTurret("t", 0, 0), { canvas: true, dom: true });
defAwake("equip/bot_turret", [[-9, -10, 21, 20], [-9, -10, 22, 20], [-9, -10, 22, 20]], (a, t) => dvTurret("t", t, 0), { canvas: true, dom: true });
defSVG("equip/turret_base", [-7, -4, 14, 9.6], () => dvTurret("t", 0, 1), { canvas: true });
defAwake("equip/turret_base", [[-7, -4, 14, 9.6], [-7, -4, 14, 9.6], [-7, -4, 14, 9.6]], (a, t) => dvTurret("t", t, 1), { canvas: true });
defSVG("equip/turret_gun", [-4, -4, 13, 8], () => dvTurret("t", 0, 2), { canvas: true });
defAwake("equip/turret_gun", [[-4.6, -7.6, 13.6, 11.6], [-4.6, -7.6, 17, 11.6], [-4.6, -7.6, 17, 11.6]], (a, t) => dvTurret("t", t, 2), { canvas: true });
defSVG("equip/turret_legs", [-9, 1.6, 18, 8.4], () => dvTurret("t", 0, 3), { canvas: true });
// 砲台増設の小さな砲台 (原点 = 中心。+x が砲口)
defSVG("equip/turret_mini", [-3, -3, 8, 6], `<defs>${SV.lin("k", 0, -1, 0, 1, DV_IRON)}${SV.rad("d", -.6, -.8, 2.6, [[0, "#ffffff"], [0.4, "#ffd84a"], [1, "#7a4a08"]])}</defs>
  <rect x=".6" y="-.6" width="4" height="1.2" rx=".4" fill="url(#$k)" stroke="#0a0a0c" stroke-width=".25"/><circle r="2.2" fill="url(#$d)" stroke="#3a2402" stroke-width=".3"/><circle cx=".5" cy="0" r=".5" fill="${SHIP_CYAN}"/>`, { canvas: true });

/* ---------- 土鈴ボット (原点 = 鈴の中心。吊りひもの上の端は y = −BELL_HANG) ---------- */
function dvBellOne(p, x, y, r, glaze){   // 小さな土鈴 (丸い土の鈴と下の口)
  return `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(r)}" fill="url(#$${p}c)" stroke="#45200c" stroke-width="${nf(r * 0.08)}"/>
    <path d="M${nf(x - r * 0.55)} ${nf(y + r * 0.35)}H${nf(x + r * 0.55)}" stroke="#2a1006" stroke-width="${nf(r * 0.2)}" stroke-linecap="round"/>
    ${glaze ? `<path d="M${nf(x - r)} ${nf(y - r * 0.15)}A${nf(r)} ${nf(r)} 0 0 1 ${nf(x + r)} ${nf(y - r * 0.15)}" stroke="#4fb8a8" stroke-width="${nf(r * 0.28)}" fill="none" opacity=".85"/>` : ""}
    <path d="M${nf(x - r * 0.55)} ${nf(y - r * 0.55)}A${nf(r * 0.7)} ${nf(r * 0.7)} 0 0 1 ${nf(x + r * 0.1)} ${nf(y - r * 0.78)}" stroke="#ffffff" stroke-width="${nf(r * 0.14)}" fill="none" opacity=".7" stroke-linecap="round"/>`;
}
function dvBell(p, t){
  let s = `<defs>${SV.rad(p + "c", -1.8, -2.2, 7, DV_CLAY)}${SV.lin(p + "z", 0, -7, 0, 7, DV_BRONZE)}${SV.lin(p + "g", 0, -7, 0, 7, DV_GOLD)}</defs>`;
  // 吊りひも (赤い紐と房)
  s += `<path d="M0 ${-BELL_HANG - 1}V-4.4" stroke="#b01a1a" stroke-width=".7"/><circle cx="0" cy="${-BELL_HANG - 1.4}" r="1.1" fill="none" stroke="#b01a1a" stroke-width=".6"/>
    <path d="M-.6 -4.8L-1.4 -2.8M.6 -4.8L1.4 -2.8" stroke="#e8402e" stroke-width=".45" opacity="${t === 3 ? 0 : 0.9}"/>`;
  if (t === 2) for (const [x, y] of [[-7, 1.2], [7, 1.2], [-5, 5.6], [5, 5.6]]) s += `<path d="M0 -3L${x} ${y - 1.6}" stroke="#b01a1a" stroke-width=".4"/>` + dvBellOne(p, x, y, 1.8, true);
  if (t === 3){   // 大梵鐘: 青銅の釣鐘 (乳の粒・撞座・金の縁)
    s += `${avAura(p + "a", 0, 1, 8.6, 8.6, SHIP_CYAN, 0.28)}
      <path d="M-4.4 -4.4C-4.4 -6.4 4.4 -6.4 4.4 -4.4L5.4 5.2L6.6 6.6H-6.6L-5.4 5.2Z" fill="url(#$${p}z)" stroke="#33200a" stroke-width=".4" stroke-linejoin="round"/>
      <path d="M-6.6 6.6H6.6" stroke="url(#$${p}g)" stroke-width=".9"/><path d="M-4.8 -1.6H4.8M-5.2 3H5.2" stroke="#5a3a10" stroke-width=".45"/>
      <g fill="url(#$${p}g)">${[-3.2, -1.6, 0, 1.6, 3.2].map(x => `<circle cx="${x}" cy="-3.2" r=".45"/>`).join("")}</g>
      <circle cx="0" cy="4.6" r="1" fill="url(#$${p}g)" stroke="#5e3c02" stroke-width=".25"/>
      <path d="M-3.6 -4.6C-3.2 -5.4 -1.4 -5.6 -.4 -5.5" stroke="#ffffff" stroke-width=".45" fill="none" opacity=".75" stroke-linecap="round"/>`;
    return s;
  }
  s += dvBellOne(p, 0, 0, 4.6, t >= 1);
  s += `<path d="M-3 -1.4C-2 -.6 -1 -.6 0 -1.4S2 -2.2 3 -1.4" stroke="#7a3a1a" stroke-width=".4" fill="none"/>`;   // 彫った波
  if (t === 1) for (const x of [-3.2, 3.2]) s += `<path d="M${x * 0.5} 3.6L${x} 6" stroke="#b01a1a" stroke-width=".4"/>` + dvBellOne(p, x, 7, 1.4, false);
  return s;
}
defSVG("equip/bot_bell", [-7, -8.8, 14, 14], () => dvBell("b", 0), { canvas: true, dom: true });
defAwake("equip/bot_bell", [[-7, -8.8, 14, 17.4], [-9.4, -8.8, 18.8, 16.4], [-9, -9.6, 18, 19.4]], (a, t) => dvBell("b", t), { canvas: true, dom: true });
// 鳴った響き (原点 = 鈴。半径 16 = 響きの広さ)
defSVG("fx/bell_ring", FXB, () => `<defs>${SV.radBox("g", [[0.6, "#ffd8a0", 0], [0.86, "#ffb870", 0.45], [0.94, "#fff4e0", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="11" fill="none" stroke="#ffd8a0" stroke-width=".5" opacity=".55"/><circle r="6.5" fill="none" stroke="#fff0d0" stroke-width=".4" opacity=".4"/>`, { canvas: true });

/* ---------- 連続発破の玉 (ダイナマイトの束。原点 = 中心・半径 BOMB_BALL_R ほど) ---------- */
function dvBlastBall(p, t){
  const n = t >= 1 ? 4 : 3, w = t >= 1 ? 1.65 : 2, X = n === 4 ? [-2.6, -0.85, 0.85, 2.6] : [-2.1, 0, 2.1];
  let s = `<defs>${SV.lin(p + "r", -3, 0, 3, 0, t === 3 ? DV_DARK : DV_RED)}${SV.lin(p + "g", 0, -3, 0, 3, DV_GOLD)}${SV.radBox(p + "f", [[0, "#ffffff"], [0.4, "#ffe07a"], [1, "#ff5a0a", 0]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 5, 5, "#ffb020", 0.35);
  for (const x of X) s += `<rect x="${nf(x - w / 2)}" y="-3.1" width="${w}" height="6.2" rx="${nf(w * 0.45)}" fill="url(#$${p}r)" stroke="${t === 3 ? "#000" : "#3e0602"}" stroke-width=".25"/>
    <path d="M${nf(x - w * 0.15)} -2.6V2.4" stroke="#ffffff" stroke-width=".28" opacity="${t === 3 ? 0.3 : 0.55}"/>`;
  const band = t === 3 ? `url(#$${p}g)` : "#8a6a3a";
  s += `<rect x="${nf(X[0] - w / 2 - 0.1)}" y="-1.6" width="${nf(X[n - 1] - X[0] + w + 0.2)}" height=".9" fill="${band}"/><rect x="${nf(X[0] - w / 2 - 0.1)}" y="1.1" width="${nf(X[n - 1] - X[0] + w + 0.2)}" height=".9" fill="${band}"/>`;
  if (t >= 2) s += `<rect x="-1.4" y="-.9" width="2.8" height="2.2" rx=".4" fill="#1a1c20" stroke="#000" stroke-width=".2"/><circle cx=".6" cy="-.2" r=".38" fill="#ff3a2a"/><path d="M-1 .7H.2" stroke="#7df9ff" stroke-width=".3"/>`;
  s += `<path d="M0 -3.1C0 -4 .8 -4.2 1.4 -3.8" stroke="${t === 3 ? SHIP_CYAN : "#d8c8a8"}" stroke-width=".4" fill="none"/><circle cx="1.5" cy="-3.8" r=".8" fill="url(#$${p}f)"/>`;
  return s;
}
const dvBlastIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${dvBlastBall(p, t)}</g>`;
defSVG("equip/blast_ball", [-4, -4.8, 8, 8.4], () => dvBlastBall("x", 0), { canvas: true, dom: true });
defAwake("equip/blast_ball", [[-4, -4.8, 8, 8.4], [-4, -4.8, 8, 8.4], [-5.2, -5.4, 10.4, 10.8]], (a, t) => dvBlastBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_blast", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + dvBlastIn("a", -BOMB_RACK_X, 0) + dvBlastIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_blast", AV_RACK_VB, (a, t) => avRack("r", t) + dvBlastIn("a", -BOMB_RACK_X, t) + dvBlastIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 発破のはじけ (FXB: 白熱の芯・炎の花びら・黒い煙の縁)
defSVG("fx/blast_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#fff0a0", 0.95], [0.65, "#ff8a1a", 0.7], [1, "#c8200a", 0]])}${SV.radBox("s", [[0, "#5a4a40", 0.7], [1, "#2a2220", 0]])}${SV.radBox("p", [[0, "#ffe07a"], [1, "#ff4a0a", 0]])}</defs>
  ${avRing(9, 13, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(3 + (k % 3))}" fill="url(#$s)"/>`, 10)}
  ${avRing(8, 8, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="${nf(4.4 + (k % 2) * 1.6)}" ry="2.4" fill="url(#$p)"/>`, 0)}
  <circle r="9" fill="url(#$c)"/>`, { canvas: true });

/* ---------- ドリル爆弾の玉 (原点 = 中心。+x がドリルの先) ---------- */
function dvAugerBall(p, t){
  const tip = t === 3 ? 4.6 : t === 2 ? 4.2 : 3.8, cr = t >= 2 ? 2.5 : 2.2;
  let s = `<defs>${SV.lin(p + "b", 0, -2.4, 0, 2.4, t === 3 ? DV_BLUE : DV_ORANGE)}${SV.lin(p + "d", 0, -cr, 0, cr, t === 3 ? DV_GOLD : DV_STEEL)}${SV.lin(p + "k", 0, -3, 0, 3, DV_DARK)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0.4, 0, 5.4, 4.2, SHIP_CYAN, 0.3);
  s += `<path d="M-3.6 -1.4L-4.4 -3L-2.2 -2ZM-3.6 1.4L-4.4 3L-2.2 2Z" fill="url(#$${p}k)" stroke="#0a0a0c" stroke-width=".2"/>
    <rect x="-3.6" y="-2.2" width="3" height="4.4" rx="1" fill="url(#$${p}b)" stroke="#3a1c02" stroke-width=".3"/>
    <path d="M-3.2 -1.4H-1" stroke="#ffffff" stroke-width=".3" opacity=".6"/>`;
  if (t >= 2) s += `<rect x="-.9" y="${-cr - 0.3}" width=".9" height="${nf(cr * 2 + 0.6)}" rx=".3" fill="url(#$${p}k)"/>`;
  s += `<path d="M-.6 ${-cr}L${tip} 0L-.6 ${cr}Z" fill="url(#$${p}d)" stroke="${t === 3 ? "#5e3c02" : "#1e262e"}" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M0 ${nf(-cr * 0.8)}L1.4 ${nf(cr * 0.7)}M1.4 ${nf(-cr * 0.55)}L2.6 ${nf(cr * 0.4)}M2.6 ${nf(-cr * 0.3)}L3.4 ${nf(cr * 0.15)}" stroke="${t >= 1 ? "#ff8a2a" : "#2a323a"}" stroke-width=".4" stroke-linecap="round"/>`;
  if (t === 3) s += `<circle cx="-2.1" cy="0" r=".55" fill="${SHIP_CYAN}"/>`;
  return s;
}
const dvAugerIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK}) rotate(-90)">${dvAugerBall(p, t)}</g>`;
defSVG("equip/auger_ball", [-4.6, -3.4, 8.6, 6.8], () => dvAugerBall("u", 0), { canvas: true, dom: true });
defAwake("equip/auger_ball", [[-4.6, -3.4, 8.6, 6.8], [-4.6, -3.4, 9, 6.8], [-5.2, -4.4, 10.4, 8.8]], (a, t) => dvAugerBall("u", t), { canvas: true, dom: true });
defSVG("equip/bomb_auger", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + dvAugerIn("a", -BOMB_RACK_X, 0) + dvAugerIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_auger", AV_RACK_VB, (a, t) => avRack("r", t) + dvAugerIn("a", -BOMB_RACK_X, t) + dvAugerIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// ドリル爆弾のはじけ (岩のかけらと土けむり)
defSVG("fx/auger_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#fff4d8"], [0.35, "#ffc870", 0.8], [1, "#a06a3a", 0]])}${SV.radBox("s", [[0, "#9a8a7a", 0.75], [1, "#5a4a3a", 0]])}</defs>
  ${avRing(8, 11, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(3.4 + (k % 3) * 0.8)}" fill="url(#$s)"/>`, 20)}
  <circle r="8" fill="url(#$c)"/>
  <g fill="#7a6a5a" stroke="#2a2218" stroke-width=".3">${avRing(7, 13, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.6 -1L1.4 -1.4 1.8 .8 -1 1.4Z"/>`, 5)}</g>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (render/awake-fx.js の AWK_FX_ART。広がるもの・残るものは半径 16 の FXB) ---------- */
// 鉄杭の雨: 飛ぶ鉄の杭 (+x が進む向き)
defSVG("fx/awk_stake", [-6, -2, 11, 4], `<defs>${SV.lin("s", 0, -1, 0, 1, DV_STEEL)}${SV.lin("t", -6, 0, -1, 0, [[0, "#7df9ff", 0], [1, "#bff8ff", 0.7]])}</defs>
  <path d="M-6 -.5H-1V.5H-6Z" fill="url(#$t)"/><rect x="-3.4" y="-.75" width="5.2" height="1.5" rx=".3" fill="url(#$s)" stroke="#1e262e" stroke-width=".2"/>
  <path d="M1.8 -1.1L4.6 0 1.8 1.1Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".2"/><path d="M-3 -.35H3.4" stroke="#ffffff" stroke-width=".25" opacity=".8"/>`, { canvas: true });
// 溶岩だまり: 黒い殻の島が浮かぶ、光る溶岩の池
defSVG("fx/awk_lava", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff2a0", 0.95], [0.4, "#ff9a2a", 0.8], [0.8, "#e8400e", 0.55], [1, "#8a1606", 0]])}${SV.radBox("b", [[0, "#ffffff"], [0.6, "#ffd24a", 0.8], [1, "#ff7a1a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="#3a1810" opacity=".8">${avRing(6, 8.5, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-2.6 -1.2L1.8 -1.8 2.8 .6 -1.2 1.8Z"/>`, 15)}</g>
  ${avRing(5, 4.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(1 + (k % 2) * 0.6)}" fill="url(#$b)"/>`, 40)}`, { canvas: true });
// 噴火 / 炸薬杭: 白熱の芯から溶岩のしずくと煙が噴き上がる
defSVG("fx/awk_erupt", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#ffe07a", 0.95], [0.7, "#ff5a14", 0.6], [1, "#a01a06", 0]])}${SV.radBox("d", [[0, "#ffffff"], [0.45, "#ffc43c"], [1, "#c8300a"]])}${SV.radBox("s", [[0, "#4a3a36", 0.6], [1, "#2a2220", 0]])}</defs>
  ${avRing(7, 13, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(2.6 + (k % 2) * 1.2)}" fill="url(#$s)"/>`, 25)}
  <g stroke="#ffb03a" stroke-width="1.2" stroke-linecap="round" opacity=".85">${avRing(8, 0, (x, y, k, a) => { const [x0, y0] = npt(a, 5).split(" "), [x1, y1] = npt(a, 11 + (k % 2) * 3).split(" "); return `<path d="M${x0} ${y0}L${x1} ${y1}"/>`; }, 0)}</g>
  ${avRing(8, 12.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(1 + (k % 3) * 0.4)}" fill="url(#$d)"/>`, 22)}
  <circle r="8" fill="url(#$c)"/>`, { canvas: true });
// 火の粉・火山弾: 小さな火の玉
defSVG("fx/awk_ember", [-5, -5, 10, 10], `<defs>${SV.rad("g", 0, 0, 5, [[0, "#ffffff"], [0.25, "#ffe07a", 0.95], [0.6, "#ff6a1a", 0.5], [1, "#ff3a0a", 0]])}</defs><circle r="5" fill="url(#$g)"/><circle cx="-.6" cy="-.6" r=".9" fill="#ffffff" opacity=".9"/>`, { canvas: true });
// 火炎旋風: 上から見た炎の渦
defSVG("fx/awk_flare", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff6c0", 0.9], [0.35, "#ffb02a", 0.7], [0.75, "#ff4a0a", 0.4], [1, "#c8200a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  ${[0, 120, 240].map(a0 => `<path d="${avSpiral(2, 15, 0.8, a0)}" stroke="#ffd24a" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/><path d="${avSpiral(2, 15, 0.8, a0)}" stroke="#ffffff" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".8"/>`).join("")}`, { canvas: true });
// 陽炎: ゆらぐ熱の輪 (うすい橙)
defSVG("fx/awk_haze", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffd8a0", 0.35], [0.6, "#ffb070", 0.22], [1, "#ff8a4a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  ${[5, 9, 13].map((r, k) => `<path d="${avRing(12, r, (x, y, q) => `${q ? "L" : "M"}${nf(x * (q % 2 ? 1.08 : 0.94))} ${nf(y * (q % 2 ? 1.08 : 0.94))}`, k * 15)}Z" stroke="#fff0d8" stroke-width=".7" fill="none" opacity="${nf(0.6 - k * 0.12)}" stroke-linejoin="round"/>`).join("")}`, { canvas: true });
// 刃こぼれ: 欠けて飛ぶ鋸の歯
defSVG("fx/awk_tooth", [-3.4, -3.4, 6.8, 6.8], `<defs>${SV.lin("s", 0, -2.4, 0, 2.4, DV_STEEL)}</defs><path d="M-2.4 1.8L.2 -2.6 2.4 1.4Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".3" stroke-linejoin="round"/><path d="M-1.2 .9L.2 -1.4" stroke="#ffffff" stroke-width=".35" opacity=".8"/>`, { canvas: true });
// 丸鋸: 回る大きな丸鋸 (半径 10)
defSVG("fx/awk_disc", [-12, -12, 24, 24], () => {
  let teeth = "";
  for (let k = 0; k < 20; k++){ const a = k * 18; teeth += `${k ? "L" : "M"}${npt(a, 9.2)}L${npt(a + 6, 11)}L${npt(a + 13, 9.2)}`; }
  return `<defs>${SV.lin("s", 0, -11, 0, 11, DV_STEEL)}${SV.lin("g", 0, -3, 0, 3, DV_GOLD)}</defs>
    <path d="${teeth}Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".35" stroke-linejoin="round"/>
    <circle r="7.4" fill="none" stroke="#3a444e" stroke-width=".5"/>${avRing(6, 5, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9" fill="#2a323a"/>`, 0)}
    <circle r="2.6" fill="url(#$g)" stroke="#5e3c02" stroke-width=".3"/><path d="M-6.4 -4.2A7.6 7.6 0 0 1 -1 -7.4" stroke="#ffffff" stroke-width=".6" fill="none" opacity=".7" stroke-linecap="round"/>`;
}, { canvas: true });
// 余韻・大梵鐘: 鐘の響きの輪 (金のきらめき)
defSVG("fx/awk_toll", FXB, () => `<defs>${SV.radBox("g", [[0.5, "#ffd88a", 0], [0.8, "#ffc060", 0.4], [0.93, "#fff4d0", 0.8], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="10.5" fill="none" stroke="#ffe0a0" stroke-width=".8" opacity=".6"/><circle r="5.5" fill="none" stroke="#fff4d8" stroke-width=".6" opacity=".45"/>
  ${avRing(6, 13, (x, y) => awiStar(+nf(x), +nf(y), 1.4, "#fff6d0"), 30)}`, { canvas: true });
// 鈴なり: 小さな土の鈴
defSVG("fx/awk_chime", [-5, -5, 10, 10], () => `<defs>${SV.rad("bc", -1, -1.2, 4, DV_CLAY)}</defs>${dvBellOne("b", 0, .4, 3.2, true)}<path d="M0 -2.8V-4.2" stroke="#b01a1a" stroke-width=".5"/>`, { canvas: true });
// 発破: 白熱の芯と炎の花
defSVG("fx/awk_blast", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.35, "#fff2a0", 0.95], [0.7, "#ff8a1a", 0.65], [1, "#c8200a", 0]])}${SV.radBox("p", [[0, "#ffe07a", 0.95], [1, "#ff4a0a", 0]])}</defs>
  ${avRing(10, 9.5, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="${nf(5 + (k % 2) * 1.6)}" ry="2.6" fill="url(#$p)"/>`, 0)}
  <circle r="10" fill="url(#$c)"/>`, { canvas: true });
// 狙撃: 光る弾 (+x が進む向き)
defSVG("fx/awk_bullet", [-9, -2, 13, 4], `<defs>${SV.lin("t", -9, 0, 2, 0, [[0, "#ffb020", 0], [1, "#fff2a0", 0.9]])}${SV.lin("b", 0, -.9, 0, .9, DV_GOLD)}</defs>
  <path d="M-9 -.6L1 -1 1 1 -9 .6Z" fill="url(#$t)"/><path d="M-.6 -1H2.4L3.8 0 2.4 1H-.6Z" fill="url(#$b)" stroke="#5e3c02" stroke-width=".2"/><path d="M0 -.45H2.6" stroke="#ffffff" stroke-width=".3"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (svg/awake-icons.js の awi。24x24) ---------- */
const AWI_DV_STEEL = SV.lin("s", 0, 2, 0, 22, DV_STEEL);
const AWI_DV_LAVA = SV.radBox("l", [[0, "#ffffff"], [0.35, "#ffd24a"], [0.75, "#ff5a14"], [1, "#a01a06"]]);
const awiRock = `<path d="M1.6 22.4V15L6 12.4 11 14.2 16.4 11.8 22.4 14.6V22.4Z" fill="#7a5a44" stroke="#2a1a10" stroke-width=".8" stroke-linejoin="round"/>`;
const awiStakeD = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s || 1})"><rect x="-8" y="-1" width="9" height="2" rx=".4" fill="url(#$s)" stroke="#1e262e" stroke-width=".6"/><path d="M1 -1.8L5 0 1 1.8Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".6" stroke-linejoin="round"/></g>`;
// パイルバンカー: 楔打ち (杭が岩に刺さり左右に割れ目) / 炸薬杭 (杭の先で爆ぜる) / 鉄杭の雨 (杭が降る)
awi("pile_iron", 1, `<defs>${AWI_DV_STEEL}</defs>${awiRock}${awiStakeD(12, 9.4, 90, 1.1)}
  <path d="M12 15.4L8.6 17.6 5.4 16.6 2.6 19M12 15.4L15.6 17.8 18.6 16.8 21.6 19.4" stroke="#ffe08a" stroke-width="1.1" fill="none" stroke-linejoin="round"/>`);
awi("pile_iron", 2, `<defs>${AWI_DV_STEEL}${AWI_DV_LAVA}</defs>${awiRock}<circle cx="12" cy="16.6" r="5.2" fill="url(#$l)"/>${awiStakeD(12, 7.6, 90, 1.1)}
  ${awiStar(12, 16.6, 4, "#ffffff")}`);
awi("pile_iron", 3, `<defs>${AWI_DV_STEEL}</defs>${awiRock}${awiStakeD(7, 8, 62, 0.85)}${awiStakeD(13.4, 6, 62, 0.85)}${awiStakeD(19.4, 8.6, 62, 0.85)}
  <path d="M2 4.4L5 9.6M8.6 2.4L11.4 7M15 3.4L17.6 8" stroke="#7df9ff" stroke-width=".8" opacity=".7" stroke-linecap="round"/>`);
// 溶岩砲: 溶岩だまり / 噴火 / 火山弾
awi("gun_magma", 1, `<defs>${AWI_DV_LAVA}</defs><ellipse cx="12" cy="16" rx="10.4" ry="5.4" fill="#3a1810" stroke="#1a0806" stroke-width=".8"/><ellipse cx="12" cy="15.6" rx="8.6" ry="4" fill="url(#$l)"/>
  <circle cx="8.6" cy="14.6" r="1.2" fill="#fff4b0"/><circle cx="14.6" cy="16.4" r=".9" fill="#fff4b0"/><path d="M12 9.8C11 7.4 13.4 6.2 12.4 3.4 15 5.6 14.2 8 12 9.8Z" fill="#ff8a2a"/>`);
awi("gun_magma", 2, `<defs>${AWI_DV_LAVA}</defs><path d="M1.6 22.4L8.6 10.6H15.4L22.4 22.4Z" fill="#4a3a34" stroke="#1a1210" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M8.6 10.6L10.4 14.4 12 11.6 13.6 14.6 15.4 10.6Z" fill="#ff6a1a"/><circle cx="12" cy="7" r="5" fill="url(#$l)"/>
  <circle cx="5.4" cy="4.4" r="1.2" fill="#ffc43c"/><circle cx="18.8" cy="3.6" r="1.4" fill="#ffc43c"/><circle cx="17.4" cy="8.8" r=".9" fill="#ffc43c"/>`);
awi("gun_magma", 3, `<defs>${AWI_DV_LAVA}</defs><path d="M3 20.4C5 10 13 6 21 7.6" stroke="#ff8a2a" stroke-width=".9" stroke-dasharray="1.6 1.2" fill="none"/>
  <circle cx="7.4" cy="13" r="3.2" fill="url(#$l)" stroke="#5a1004" stroke-width=".6"/><circle cx="16.6" cy="7.6" r="3.8" fill="url(#$l)" stroke="#5a1004" stroke-width=".6"/>
  <path d="M15.4 6.2l1.4 1-.6 1.6M6.6 12l1.2.8" stroke="#3a0a04" stroke-width=".6" fill="none"/>${awiRock.replace("V15L6 12.4 11 14.2 16.4 11.8 22.4 14.6", "V19L8 17.6 14 19 22.4 17.4")}`);
// 火炎放射器: 火の粉 / 陽炎 / 火炎旋風
const AWI_DV_FIRE = SV.lin("f", 0, 22, 0, 2, [[0, "#c8200a"], [0.4, "#ff7a1a"], [0.75, "#ffd24a"], [1, "#fff6d0"]]);
const awiFire = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0C-4 0-5.4-3.6-3.6-6.6-3-4.6-1.6-4.2-1.4-5.4-1.6-8 0-10 1.6-11.4 1.2-8.6 4.4-7.6 4-3.6 3.8-1.4 2.4 0 0 0Z" fill="url(#$f)" stroke="#8a1606" stroke-width=".5"/>`;
awi("flame_coal", 1, `<defs>${AWI_DV_FIRE}</defs>${awiFire(12, 22, 1.4)}<g fill="#ffd24a">${[[4, 6, 1.1], [7, 2.6, .8], [19, 4.4, 1.2], [16.4, 1.8, .7], [21, 10, .9], [3, 11.6, .8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`);
awi("flame_coal", 2, `<defs>${AWI_DV_FIRE}</defs>${awiFire(12, 22, 1.1)}<g stroke="#ffb070" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".85">
  <path d="M3 7C5 5 7 9 9 7S13 5 15 7 19 9 21 7"/><path d="M4 2.8C6 .8 8 4.8 10 2.8S14 .8 16 2.8 20 4.8 21 3.2"/></g>`);
awi("flame_coal", 3, `<defs>${AWI_DV_FIRE}</defs><path d="M3 3.4H21C18.6 6 17.6 7.6 17 9.6H7C6.4 7.6 5.4 6 3 3.4Z" fill="url(#$f)" stroke="#8a1606" stroke-width=".6"/>
  <path d="M7 9.6H17C16 12.4 15.4 13.8 14.6 15.6H9.4C8.6 13.8 8 12.4 7 9.6Z" fill="url(#$f)" stroke="#8a1606" stroke-width=".6"/><path d="M9.4 15.6H14.6L12.8 21.4H11.2Z" fill="url(#$f)" stroke="#8a1606" stroke-width=".6"/>
  <path d="M5.4 5.4H18.6M8.4 11.6H15.6" stroke="#fff6d0" stroke-width=".8" opacity=".7"/>`);
// チェーンソー: 刃こぼれ / 丸鋸 / 双頭鋸
const awiBar = (x0, x1, y) => `<path d="M${x0} ${y - 2}H${x1}A2 2 0 0 1 ${x1} ${y + 2}H${x0}Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".7"/><path d="M${x0 + 0.6} ${y}H${x1}" stroke="#3a444e" stroke-width=".6"/>
  <path d="${Array.from({ length: Math.floor((x1 - x0) / 2) }, (_, k) => `M${x0 + k * 2} ${y - 2}l1 -1.4 1 1.4M${x0 + k * 2 + 0.6} ${y + 2}l1 1.4 1 -1.4`).join("")}" fill="none" stroke="#1e262e" stroke-width=".6"/>`;
awi("saw_iron", 1, `<defs>${AWI_DV_STEEL}</defs>${awiBar(2, 13, 15)}<g fill="url(#$s)" stroke="#1e262e" stroke-width=".6" stroke-linejoin="round">
  <path d="M16.4 10.4L19 7.4 19.8 11.2Z"/><path d="M19.6 15.8L22.6 14.6 21.4 18Z"/><path d="M14.6 5.4L16.4 2.4 17.6 5.8Z"/></g><path d="M15 12.4L17 10.6M17.4 15.4L19.4 15" stroke="#ffe08a" stroke-width=".8" stroke-linecap="round"/>`);
awi("saw_iron", 2, `<defs>${AWI_DV_STEEL}</defs><path d="${Array.from({ length: 14 }, (_, k) => { const a = k * Math.PI / 7, b = a + Math.PI / 14; return `${k ? "L" : "M"}${nf(12 + Math.cos(a) * 7.6)} ${nf(11 + Math.sin(a) * 7.6)}L${nf(12 + Math.cos(b) * 9.4)} ${nf(11 + Math.sin(b) * 9.4)}`; }).join("")}Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".7" stroke-linejoin="round"/>
  <circle cx="12" cy="11" r="2.4" fill="#ffd24a" stroke="#5e3c02" stroke-width=".6"/><path d="M1.6 22.4H22.4" stroke="#7a5a44" stroke-width="2"/>`);
awi("saw_iron", 3, `<defs>${AWI_DV_STEEL}</defs>${awiBar(9.6, 20.4, 12)}<g transform="translate(24 0) scale(-1 1)">${awiBar(9.6, 20.4, 12)}</g>
  <rect x="9" y="8.6" width="6" height="6.8" rx="1.2" fill="#ffb420" stroke="#562802" stroke-width=".7"/><circle cx="12" cy="12" r="1.2" fill="#7df9ff"/>`);
// 砲台ボット: 曲射 / 狙撃 / 砲台増設
const awiTur = (x, y, s, gold) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 3.4L-5.6 6.6M4 3.4L5.6 6.6" stroke="#1e262e" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M-4.6 3.6V.6L-3 -1H3L4.6 .6V3.6Z" fill="#d88a5c" stroke="#45200c" stroke-width=".7"/><rect x="1" y="-3" width="6" height="1.8" rx=".5" fill="#4a4440" stroke="#0a0a0c" stroke-width=".5"/>
  <circle cx="0" cy="-1.6" r="2.6" fill="${gold ? "#ffd24a" : "#9aa6b2"}" stroke="#1e262e" stroke-width=".7"/></g>`;
awi("bot_turret", 1, `${awiTur(6, 15, 1)}<rect x="13.4" y="9" width="3" height="13.4" fill="#7a5a44" stroke="#2a1a10" stroke-width=".7"/>
  <path d="M8.6 10.6C11 2 18 2 20 14" stroke="#ffd24a" stroke-width="1" stroke-dasharray="1.6 1.1" fill="none"/>${awiStar(20, 16, 3.2, "#ffe08a")}`);
awi("bot_turret", 2, `<circle cx="12" cy="12" r="8.4" fill="none" stroke="#ff4a3a" stroke-width="1.2"/><circle cx="12" cy="12" r="4" fill="none" stroke="#ff4a3a" stroke-width=".8"/>
  <path d="M12 1.6V7.6M12 16.4V22.4M1.6 12H7.6M16.4 12H22.4" stroke="#ff4a3a" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="12" r="1.2" fill="#ffd24a"/>`);
awi("bot_turret", 3, `${awiTur(12, 9, 1.05, true)}${awiTur(5, 17, 0.75)}${awiTur(19, 17, 0.75)}`);
// 土鈴ボット: 余韻 / 鈴なり / 大梵鐘
const AWI_DV_CLAY = SV.rad("c", 9, 8, 10, DV_CLAY);
const awiDorei = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$c)" stroke="#45200c" stroke-width=".7"/><path d="M${x - r * 0.55} ${y + r * 0.35}H${x + r * 0.55}" stroke="#2a1006" stroke-width="${nf(r * 0.22)}" stroke-linecap="round"/>`;
awi("bot_bell", 1, `<defs>${AWI_DV_CLAY}</defs><g fill="none" stroke="#ffc060" stroke-linecap="round"><path d="M3.4 6A9 9 0 0 0 3.4 18" stroke-width="1"/><path d="M20.6 6A9 9 0 0 1 20.6 18" stroke-width="1"/>
  <path d="M1.2 3.6A12 12 0 0 0 1.2 20.4" stroke-width=".7" opacity=".6"/><path d="M22.8 3.6A12 12 0 0 1 22.8 20.4" stroke-width=".7" opacity=".6"/></g><path d="M12 2.4V6" stroke="#b01a1a" stroke-width=".9"/>${awiDorei(12, 12, 6)}`);
awi("bot_bell", 2, `<defs>${AWI_DV_CLAY}</defs><path d="M12 2V7M12 4L5 9M12 4L19 9M12 4L7 15M12 4L17 15" stroke="#b01a1a" stroke-width=".7"/>
  ${awiDorei(12, 10, 3.6)}${awiDorei(5, 11.4, 2.6)}${awiDorei(19, 11.4, 2.6)}${awiDorei(7, 17.4, 2.6)}${awiDorei(17, 17.4, 2.6)}`);
awi("bot_bell", 3, `<defs>${SV.lin("z", 0, 3, 0, 21, DV_BRONZE)}</defs><path d="M12 1.4V4" stroke="#33200a" stroke-width="1.4"/>
  <path d="M6.4 6.4C6.4 3 17.6 3 17.6 6.4L19 17.6 21 20H3L5 17.6Z" fill="url(#$z)" stroke="#33200a" stroke-width=".8" stroke-linejoin="round"/>
  <path d="M3 20H21" stroke="#ffd24a" stroke-width="1.2"/><path d="M5.8 10.6H18.2M5.2 15H18.8" stroke="#5a3a10" stroke-width=".7"/><circle cx="12" cy="17.4" r="1.4" fill="#ffd24a"/>
  <g fill="#ffd24a">${[8, 10.6, 13.4, 16].map(x => `<circle cx="${x}" cy="8" r=".7"/>`).join("")}</g>`);
// 連続発破: 速射発破 / 誘導発破 / 地雷原
const AWI_DV_RED = SV.lin("r", 0, 2, 0, 22, DV_RED);
const awiBoom = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ff8a1a" opacity=".55"/>${awiStar(x, y, r * 0.9, "#fff2a0")}`;
awi("bomb_blast", 1, `${awiBoom(5, 12, 3.4)}${awiBoom(12, 12, 3.4)}${awiBoom(19, 12, 3.4)}<path d="M2 18.6H9M6 20.8H15M11 18.6H22" stroke="#ffd24a" stroke-width=".9" stroke-linecap="round" opacity=".8"/>`);
awi("bomb_blast", 2, `${awiRock.replace("V15L6 12.4 11 14.2 16.4 11.8 22.4 14.6", "V8L6 7 11 8 16.4 6.8 22.4 8")}${awiBoom(12, 9, 3)}${awiBoom(12, 15.4, 3)}${awiBoom(12, 21, 2.4)}
  <path d="M17.6 10V19M15.6 17L17.6 19.4 19.6 17" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
awi("bomb_blast", 3, `<defs>${AWI_DV_RED}</defs>${[0, 72, 144, 216, 288].map(a => { const [x, y] = npt(a - 90, 8, 12, 12).split(" "); return `<circle cx="${x}" cy="${y}" r="2.6" fill="url(#$r)" stroke="#3e0602" stroke-width=".6"/><circle cx="${x}" cy="${y}" r=".8" fill="#ffd24a"/>`; }).join("")}
  <rect x="9.4" y="8.6" width="5.2" height="7" rx="1" fill="url(#$r)" stroke="#3e0602" stroke-width=".7"/><path d="M12 8.6C12 6.6 13.6 6 14.6 6.6" stroke="#d8c8a8" stroke-width=".7" fill="none"/>`);
// ドリル爆弾: 削りかす / 分岐 / 大掘削
const awiAug = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><rect x="-5" y="-2.2" width="4.4" height="4.4" rx="1" fill="#ffb420" stroke="#562802" stroke-width=".6"/>
  <path d="M-.6 -2.6L5.2 0 -.6 2.6Z" fill="url(#$s)" stroke="#1e262e" stroke-width=".6" stroke-linejoin="round"/><path d="M.4 -1.8L1.8 1.6M2 -1L3 .9" stroke="#2a323a" stroke-width=".55"/></g>`;
awi("bomb_auger", 1, `<defs>${AWI_DV_STEEL}</defs>${awiAug(12, 10, 90, 1.2)}<g fill="#7a5a44" stroke="#2a1a10" stroke-width=".6">
  <path d="M4 16L6.6 15 6.8 17.4Z"/><path d="M18 15.4L20.6 16.2 18.8 18.2Z"/><path d="M5.6 20.6L7.6 19.4 8.2 21.8Z"/><path d="M16 20.4L18.4 20.2 17.4 22.4Z"/></g>`);
awi("bomb_auger", 2, `<defs>${AWI_DV_STEEL}</defs><path d="M12 2.4V9.6M12 9.6L6 17M12 9.6L18 17" stroke="#7a5a44" stroke-width="3" stroke-linecap="round" opacity=".7"/>${awiAug(6.6, 17.6, 125, 0.9)}${awiAug(17.4, 17.6, 55, 0.9)}`);
awi("bomb_auger", 3, `${awiRock.replace("V15L6 12.4 11 14.2 16.4 11.8 22.4 14.6", "V10L6 9 11 10 16.4 8.8 22.4 10")}<ellipse cx="12" cy="16" rx="8.4" ry="5.6" fill="#1a1008" stroke="#3a2416" stroke-width=".8"/>
  <ellipse cx="12" cy="16" rx="5" ry="3" fill="#0a0604"/>${awiStar(12, 6, 3.4, "#ffe08a")}<path d="M3 12.4L1.4 10M21 12.4L22.6 10M7 10L6 7.4M17 10L18 7.4" stroke="#ffd24a" stroke-width=".8" stroke-linecap="round"/>`);
