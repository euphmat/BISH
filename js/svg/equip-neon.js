"use strict";
/* =========================================================
   svg/equip-neon.js - ネオンの星の装備の絵 (ユーザーの指示: ネオンの星の武器の開発)
     機首: 時限砲 equip/gun_tick (弾 fx/tick_shell・しぶき fx/tick_hit・口の光 fx/tick_flash・仕掛けた時限弾 fx/tick_bomb と針 fx/tick_hand・はじけ fx/tick_boom)
     機首: 霧笛砲 equip/gun_horn (口の光 fx/horn_flash。波はキャンバスの弧)
     両翼: ステンドグラス砲 equip/gun_glass (1 本 equip/gun_glass_one・弾 fx/glass_ball・しぶき fx/glass_hit・口の光 fx/glass_flash・かけら fx/glass_shard)
     ボム: ガス爆弾 equip/bomb_gas (玉 equip/gas_ball・割れ fx/gas_burst・広がったガス fx/gas_puff・燃えた所 fx/gas_fire)
     ボット: からくり梟 equip/bot_owl (つついた火花 fx/owl_peck)
     ボム: 錆の瓶 equip/bomb_rust (玉 equip/rust_ball・割れ fx/rust_burst・錆びたブロック fx/rust_coat)
     両翼: 鎖の鉤 equip/hook_chain (1 本 equip/hook_chain_one・撃ち出した鉤 fx/hook_head・鎖の輪 fx/hook_link)
     ボット: 歯車ボット equip/bot_gear (削っている所 fx/gear_grind)
     機首: 白亜の臼砲 equip/gun_mortar (砲弾 fx/mortar_shell・はじけ fx/mortar_boom・口の光 fx/mortar_flash)
     ボット: 煤こうもり equip/bot_bat (籠。こうもり fx/bat)
     両翼: 霧の大鎌 equip/scythe_mist (1 本 equip/scythe_mist_one。薙いだ扇はキャンバスの弧)
     ボム: 黒曜の鐘 equip/bomb_toll (玉 equip/toll_ball・割れ fx/toll_burst・残った鐘 fx/toll_bell・響き fx/toll_ring)
     機首: ネオン管砲 equip/gun_tube (刺さった管 fx/neon_tube。つないだ線はキャンバスの線)
     ボム: 打ち上げ花火 equip/bomb_fire (玉 equip/fire_ball・割れ fx/fire_burst。星は覚醒の飛ぶものと同じ仕組み)
     両翼: 霧傘 equip/umb_mist (付け根 equip/umb_mist_one。回る傘 fx/umbrella)
     ボット: ぜんまい鼠 equip/bot_mouse (巣箱。鼠 fx/mouse)
     機首: 灼熱灯 equip/gun_heat (熱い所の光 fx/heat_glow。光線はキャンバスの線)
     両翼: 鋼糸の鋸 equip/wire_saw (糸巻き equip/wire_saw_one。糸はキャンバスの線)
     ボム: 鉄の楔 equip/bomb_wedge (玉 equip/wedge_ball・割れ fx/wedge_burst・打ち込まれている楔 fx/wedge)
     ボット: 探照灯ボット equip/bot_lamp (光はキャンバスの線)
     機首: 電弧砲 equip/gun_arc (電気の道すじはキャンバスの線)
     両翼: 紙飛行機 equip/plane_paper (発射台 equip/plane_paper_one・飛んでいる紙飛行機 fx/paper_plane)
     機首: 回転砲 equip/gun_gatling (弾は覚醒の飛ぶもの fx/awk_gatshot)
     両翼: ばね仕掛けの拳 equip/fist_spring (箱 equip/fist_spring_one・伸びた拳 fx/fist。ばねはキャンバスの線)
     ボム: 鉛玉の壺 equip/bomb_lead (玉 equip/lead_ball・割れ fx/lead_burst・鉛玉は覚醒の飛ぶもの fx/awk_lead)
     ボット: からくり蜘蛛 equip/bot_spider (糸巻き。蜘蛛 fx/spider。糸はキャンバスの線)
     機首: 音叉砲 equip/gun_fork (共鳴の輪はキャンバスの線)
     両翼: シャボン玉 equip/bubble_soap (吹き口 equip/bubble_soap_one・漂う泡 fx/bubble・はじけた輪 fx/bubble_pop)
     ボム: 爆竹 equip/bomb_cracker (束 equip/cracker_ball・割れ fx/crack_burst・鳴っている爆竹 fx/cracker・はじけた火花 fx/crack_pop)
     ボット: パイプオルガン equip/bot_organ (音の輪はキャンバスの線)
     機首: ネオン看板砲 equip/gun_sign (押した看板の光はキャンバスの点)
     両翼: 鋼のヨーヨー equip/yoyo_steel (持ち手 equip/yoyo_steel_one・飛んでいるヨーヨー fx/yoyo。糸はキャンバスの線)
     ボム: ドミノの箱 equip/bomb_domino (箱 equip/domino_ball・割れ fx/domino_burst・倒れる札 fx/domino)
     ボット: 鬼火のランタン equip/bot_wisp (鬼火 fx/wisp。百鬼夜行の飛ぶ鬼火は覚醒の飛ぶもの fx/awk_wispfly)
     機首: レールガン equip/gun_rail (線の光はキャンバスの線)
     両翼: 鋼の投網 equip/net_iron (筒 equip/net_iron_one。飛んでいる網と削った跡はキャンバスの線)
     ボム: 鉄の錨 equip/bomb_anchor (玉 equip/anchor_ball・はじけた所 fx/anchor_burst・沈む錨 fx/anchor)
     ボット: ネオンクラゲ equip/bot_jelly (触手はキャンバスの線)
     機首: 枝分かれ砲 equip/gun_twig (枝の先 fx/twig_tip。枝はキャンバスの線)
     両翼: 縫い針 equip/pin_sew (針刺し equip/pin_sew_one・刺さった針 fx/pin)
     ボム: 霧の渦玉 equip/bomb_vortex (玉 equip/vortex_ball・渦の輪 fx/vortex_ring)
     ボット: 鏡の人形 equip/bot_mirror (叩いた所の光 fx/mirror_flash)
     機首: 二重螺旋砲 equip/gun_helix (弾 fx/helix_bead。尾はキャンバスの線)
     両翼: 鉄のやっとこ equip/pinch_iron (やっとこ equip/pinch_iron_one・挟んだ所 fx/pinch_jaw)
     ボム: 煤の煙玉 equip/bomb_smoke (玉 equip/smoke_ball・煙の輪 fx/smoke_ring)
     ボット: ネオンの蛾 equip/bot_moth (鱗粉 fx/moth_dust)
     機首: 転送砲 equip/gun_warp (門 fx/warp_gate)
     両翼: 砥石車 equip/grind_iron (砥石 equip/grind_iron_one・火花 fx/grind_spark)
     機首: 避雷針砲 equip/gun_rod (刺さった針 fx/rod_pin・雷 fx/rod_bolt)
     両翼: ゼンマイ羽根 equip/wind_spring (ゼンマイ equip/wind_spring_one・ほどけた光 fx/wind_snap)
     ボム: 鉄格子の玉 equip/bomb_grate (玉 equip/grate_ball・はじけた所 fx/grate_burst)
     ボット: 測量の望遠鏡 equip/bot_scope (撃ち抜いた所 fx/scope_hit)
     機首: 震源砲 equip/gun_quake (震源の光 fx/quake_hit)
     両翼: 活字の判 equip/stamp_type (判 equip/stamp_type_one・押した跡 fx/stamp_press)
     ボム: 張り綱の玉 equip/bomb_tether (玉 equip/tether_ball・結び目 fx/tether_knot)
     ボット: ネオンの蝸牛 equip/bot_snail (粘液 fx/snail_slime)
     メイン: 霧の写真機 equip/gun_camera
     両翼: 灰岩の水切り石 equip/stone_skip (石 equip/stone_skip_one・跳ねる石 fx/skip_stone)
     ボム: 導火線の玉 equip/bomb_fuse (玉 equip/fuse_ball・燃える点 fx/fuse_spark)
     ボット: 鉄の騎士駒 equip/bot_knight
     メイン: 機織りの杼砲 equip/gun_loom (横切る杼 fx/loom_shuttle)
     両翼: 鋼の独楽 equip/top_steel (独楽投げ equip/top_steel_one・回る独楽 fx/steel_top)
     ボム: ぜんまいの玉 equip/bomb_spring (玉 equip/spring_ball・爆ぜる点 fx/spring_spark)
     ボット: 鑿の石工 equip/bot_chisel
     機首: 電信の打鍵砲 equip/gun_morse
     両翼: 鉄の熊手 equip/rake_iron (熊手 equip/rake_iron_one・打ち込んだ爪 fx/rake_tine)
     ボム: 十字路の信号玉 equip/bomb_cross (玉 equip/cross_ball・はじけた所 fx/cross_burst)
     ボット: 伝書鳩 equip/bot_pigeon (手紙 fx/pigeon_letter)
     ボム: 蒸気釜 equip/bomb_boil (玉 equip/boil_ball・割れ fx/boil_burst・残った釜 fx/boiler。蒸気はキャンバスの線)
     ボット: 鉄球ボット equip/bot_pend (滑車。鉄球 fx/pend_ball・鎖はキャンバスの線)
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

/* ---------- 霧笛砲 (機首) ----------
   原点 = 機首のスロット。鉄の胴に、真鍮の大きなラッパ (口は x = HORN_TIP)。段 1 = 真鍮の管が巻く / 段 2 = 二重のラッパ / 段 3 = 金のラッパと青緑の光 */
const HORN_TIP = [17.6, 17.6, 18.2, 19];   // ラッパの口 (段ごと。data/equipment.js の muzzles と合わせる: 17.6 + 6.4 ≒ 24)
function neHorn(p, t){
  const tip = HORN_TIP[t], m = t >= 2 ? 6.2 : 5.4;
  let s = `<defs>${DP_HB()}${SV.lin(p + "b", 0, -m, 0, m, t === 3 ? NE_GOLD : NE_BRASS)}${SV.lin(p + "i", 0, -3, 0, 3, NE_IRON)}
    ${SV.rad(p + "m", tip - 1, 0, m, [[0, "#000000"], [0.6, "#1a1208"], [1, "#3a2408"]])}${SV.radBox(p + "g", [[0, "#ffffff"], [0.45, "#bff8ee", 0.8], [1, "#5fe0d0", 0]])}</defs>
    ${dpHub()}`;
  // 鉄の胴 (ふいご) と真鍮の帯
  s += `<rect x="1.8" y="-3" width="7.4" height="6" rx="1.6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>
    <path d="M2.4 -2.3H8.6" stroke="#ffffff" stroke-width=".3" opacity=".45" stroke-linecap="round"/>
    ${[3.6, 5.6, 7.6].map(x => `<rect x="${x}" y="-3.3" width=".7" height="6.6" rx=".25" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".18"/>`).join("")}`;
  // 巻いた管 (段 1 から)
  if (t >= 1) s += `<path d="M4 3.2C4 6 9.2 6 9.2 3.4M5 -3.2C5 -5.6 10 -5.8 10.6 -3.6" stroke="url(#$${p}b)" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  // ラッパ (細い首から大きく開く)
  const flare = (x0, x1, r0, r1) => `<path d="M${x0} ${-r0}C${nf((x0 + x1) / 2 + 1)} ${-r0} ${nf(x1 - 1.6)} ${nf(-r1 * 0.55)} ${x1} ${-r1}V${r1}C${nf(x1 - 1.6)} ${nf(r1 * 0.55)} ${nf((x0 + x1) / 2 + 1)} ${r0} ${x0} ${r0}Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".35"/>`;
  s += flare(9, tip, 1.3, m);
  if (t >= 2) s += `<g opacity=".95">${flare(11.4, tip - 1.6, 0.9, nf(m * 0.62))}</g>`;
  s += `<ellipse cx="${tip}" cy="0" rx="1" ry="${m}" fill="url(#$${p}m)" stroke="${t === 3 ? "#5e3c02" : "#3a2408"}" stroke-width=".35"/>
    <path d="M${nf(tip - 5)} ${nf(-m * 0.55)}C${nf(tip - 3)} ${nf(-m * 0.7)} ${nf(tip - 1.4)} ${nf(-m * 0.85)} ${nf(tip - 0.6)} ${nf(-m * 0.95)}" stroke="#ffffff" stroke-width=".35" fill="none" opacity=".6"/>`;
  if (t === 3) s += `<ellipse cx="${tip}" cy="0" rx=".55" ry="${nf(m * 0.7)}" fill="url(#$${p}g)"/><circle cx="5.6" cy="0" r="1.2" fill="#5fe0d0" stroke="#0c3a34" stroke-width=".3"/>`;
  return s;
}
defSVG("equip/gun_horn", [-1, -6, 19.8, 12], () => neHorn("h", 0), { canvas: true, dom: true });
defAwake("equip/gun_horn", [[-1, -6.8, 19.8, 13.6], [-1, -7, 20.4, 14], [-1, -7, 21.2, 14]], (a, t) => neHorn("h", t), { canvas: true, dom: true });
defSVG("fx/horn_flash", [-6, -6, 12, 12], `<defs>${SV.rad("f", 0, 0, 6, [[0, "#ffffff"], [0.35, "#bff8ee", 0.75], [1, "#5fe0d0", 0]])}</defs><ellipse rx="4" ry="6" fill="url(#$f)"/>`, { canvas: true });
// 弾としぶきの決まりの絵 (霧笛砲は弾を飛ばさないので、描くのは波だけ: render/art-neon.js)
defSVG("fx/horn_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#bff8ee", 0], [0.75, "#5fe0d0", 0.45], [1, "#0c3a34", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });
defSVG("fx/horn_shot", [-3, -3, 6, 6], `<circle r="2" fill="#8ff0dc" opacity=".6"/>`, { canvas: true });

/* ---------- ガス爆弾 (ボム) ----------
   玉 = 緑の瘴気の入ったガラス瓶 (原点 = 中心・半径 BOMB_BALL_R ほど)。段 1 = 真鍮の口金 / 段 2 = 鉄の網 / 段 3 = 金の網と光る瘴気 */
function neGasBall(p, t){
  let s = `<defs>${SV.rad(p + "g", -0.8, 0.6, 3.6, t === 3 ? [[0, "#f4ffd0"], [0.5, "#c8f05a"], [1, "#4a6a0a"]] : [[0, "#e8ffb0"], [0.5, "#9ac83a"], [1, "#2e4a08"]])}
    ${SV.lin(p + "b", -1.4, 0, 1.4, 0, t === 3 ? NE_GOLD : NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0.4, 4.6, 4.6, "#c8f05a", 0.35);
  s += `<path d="M-1 -2.6V-3.4H1V-2.6C2.6 -2 3.2 -.6 3.2 .8C3.2 2.8 1.8 3.6 0 3.6S-3.2 2.8 -3.2 .8C-3.2 -.6 -2.6 -2 -1 -2.6Z" fill="url(#$${p}g)" stroke="#1a2a06" stroke-width=".3"/>
    <path d="M-2.2 0C-2.2 -1 -1.6 -1.6 -1 -1.9" stroke="#ffffff" stroke-width=".35" fill="none" opacity=".7"/>
    <circle cx=".8" cy="1.2" r=".5" fill="#f4ffd0" opacity=".7"/><circle cx="-.6" cy="2.2" r=".35" fill="#f4ffd0" opacity=".6"/>`;
  s += t >= 1 ? `<rect x="-1.3" y="-4.1" width="2.6" height="1.2" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`
    : `<rect x="-1.1" y="-4" width="2.2" height="1" rx=".3" fill="#7a5a3a" stroke="#2a1a0c" stroke-width=".2"/>`;
  if (t >= 2) s += `<path d="M-3 0H3M-2.6 2H2.6M-1.4 -2.4V3.4M1.4 -2.4V3.4" stroke="${t === 3 ? "#ffd84a" : "#2a323a"}" stroke-width=".3" opacity=".85"/>`;
  return s;
}
const neGasIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neGasBall(p, t)}</g>`;
defSVG("equip/gas_ball", [-3.8, -4.6, 7.6, 8.8], () => neGasBall("x", 0), { canvas: true, dom: true });
defAwake("equip/gas_ball", [[-3.8, -4.6, 7.6, 8.8], [-3.8, -4.6, 7.6, 8.8], [-5, -5, 10, 10.4]], (a, t) => neGasBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_gas", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neGasIn("a", -BOMB_RACK_X, 0) + neGasIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_gas", AV_RACK_VB, (a, t) => avRack("r", t) + neGasIn("a", -BOMB_RACK_X, t) + neGasIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 瓶が割れた所 (FXB): 緑の霧がはじける
defSVG("fx/gas_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#f4ffd0", 0.9], [0.45, "#b8e04a", 0.6], [1, "#2e4a08", 0]])}</defs>
  ${avRing(7, 9, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(4.4 + (k % 3))}" fill="url(#$c)"/>`, 20)}<circle r="8" fill="url(#$c)"/>`, { canvas: true });
// 広がったガス (1 マス。原点 = マスの中心・半径 16 を 1 マスより少し大きく描く): ふわっとした緑の霧
defSVG("fx/gas_puff", FXB, () => `<defs>${SV.radBox("g", [[0, "#d8f080", 0.55], [0.6, "#9ac83a", 0.3], [1, "#4a6a0a", 0]])}</defs>
  <circle cx="-4" cy="-2" r="11" fill="url(#$g)"/><circle cx="5" cy="3" r="10" fill="url(#$g)"/><circle cx="0" cy="-5" r="8" fill="url(#$g)"/>`, { canvas: true });
// ガスが燃えた所 (FXB): 白い芯と、黄緑から橙の炎
defSVG("fx/gas_fire", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#f4ffb0", 0.95], [0.6, "#ffb347", 0.6], [1, "#c25a10", 0]])}</defs>
  ${avRing(6, 9, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="5" ry="2.6" fill="url(#$c)"/>`, 0)}<circle r="9" fill="url(#$c)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (霧笛砲・ガス爆弾) ---------- */
// 共鳴: 青緑の揺れの輪がはじける
defSVG("fx/awk_hum", FXB, () => `<defs>${SV.radBox("g", [[0.35, "#bff8ee", 0], [0.75, "#5fe0d0", 0.5], [0.92, "#e4fff8", 0.9], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="10" fill="none" stroke="#8ff0dc" stroke-width=".8" opacity=".6"/><circle r="5" fill="none" stroke="#e4fff8" stroke-width=".7" opacity=".6"/>`, { canvas: true });
// 残り火 (残るもの。回す): 黄緑の炎のゆらぎ
defSVG("fx/awk_gasfire", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.8], [0.35, "#f4ffb0", 0.6], [0.7, "#ffb347", 0.3], [1, "#c25a10", 0]])}</defs>
  <circle r="15" fill="url(#$g)"/>${avRing(5, 8, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)})" d="M0 -5C2 -2 2 1 0 3C-2 1 -2 -2 0 -5Z" fill="#ffe07a" opacity=".75"/>`, 0)}`, { canvas: true });
// 誘爆: 黄緑と橙の大きなはじけ
defSVG("fx/awk_gasboom", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#f4ffb0", 0.95], [0.65, "#b8e04a", 0.6], [1, "#2e4a08", 0]])}${SV.radBox("p", [[0, "#ffe07a"], [1, "#ff6a0a", 0]])}</defs>
  ${avRing(8, 9, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="${nf(4.6 + (k % 2) * 1.6)}" ry="2.6" fill="url(#$p)"/>`, 0)}<circle r="10" fill="url(#$c)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (霧笛砲・ガス爆弾) ---------- */
const awiWave = (r, o, c) => `<path d="M${nf(12 + r * Math.cos(-0.6))} ${nf(12 + r * Math.sin(-0.6))}A${r} ${r} 0 0 1 ${nf(12 + r * Math.cos(0.6))} ${nf(12 + r * Math.sin(0.6))}" stroke="${c || "#8ff0dc"}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="${o}"/>`;
awi("gun_horn", 1, `${awiWave(5, 0.9)}${awiWave(9, 0.7)}<g transform="rotate(180 12 12)">${awiWave(7, 1, "#ffb347")}</g><rect x="19" y="4" width="3" height="16" rx="1" fill="#4a5468" stroke="#0c1018" stroke-width=".6"/>`);
awi("gun_horn", 2, `${awiWave(6, 0.8)}<rect x="15" y="6" width="6" height="12" rx="1" fill="#4a5468" stroke="#0c1018" stroke-width=".6"/>
  ${[[18, 9], [17, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="none" stroke="#8ff0dc" stroke-width="1"/><circle cx="${x}" cy="${y}" r=".8" fill="#e4fff8"/>`).join("")}`);
awi("gun_horn", 3, `<defs>${AWI_NE_BRASS}</defs>${[4, 7.5, 11].map((r, k) => `<circle cx="12" cy="12" r="${r}" fill="none" stroke="#8ff0dc" stroke-width="1.2" opacity="${nf(1 - k * 0.25)}"/>`).join("")}
  <path d="M9 12L13 9.4V14.6Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".6"/><ellipse cx="13.4" cy="12" rx=".8" ry="2.8" fill="#3a2408"/>`);
const awiFlask = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1 -2.6V-3.4H1V-2.6C2.6 -2 3.2 -.6 3.2 .8C3.2 2.8 1.8 3.6 0 3.6S-3.2 2.8 -3.2 .8C-3.2 -.6 -2.6 -2 -1 -2.6Z" fill="#9ac83a" stroke="#1a2a06" stroke-width=".4"/></g>`;
const awiFlame = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -5C2.6 -2 2.6 1.6 0 3.4C-2.6 1.6 -2.6 -2 0 -5Z" fill="${c}" stroke="#7a2a06" stroke-width=".4"/>`;
awi("bomb_gas", 1, `${awiFlame(6, 16, 1.1, "#ffb347")}${awiFlame(12, 13, 1.4, "#ffe07a")}${awiFlame(18, 16, 1.1, "#ffb347")}<path d="M2 20.6H22" stroke="#5a4a40" stroke-width="1.6" stroke-linecap="round"/>`);
awi("bomb_gas", 2, `${awiFlask(6, 15, 1.2)}<path d="M9 13C12 11 14 10 16 9" stroke="#b8e04a" stroke-width="1.2" stroke-dasharray="1.4 1.2" fill="none"/>${awiFlame(18, 8, 1.6, "#ff8a2a")}`);
awi("bomb_gas", 3, `${avRing(8, 7, (x, y) => `<circle cx="${nf(12 + x)}" cy="${nf(12 + y)}" r="3.2" fill="#b8e04a" opacity=".6"/>`, 0)}${awiFlame(12, 13, 2, "#ffe07a")}`);

/* ---------- からくり梟 (ボット) ----------
   原点 = 胴の中心。右を向いた横顔 (左向きは描くときに反転)。くちばしは右 (+x)。
   段 1 = 真鍮のくちばしが長く / 段 2 = 大きな羽 / 段 3 = 金の羽と青い目、光の輪 */
function neOwl(p, t){
  const wing = t >= 2 ? 1.35 : 1;
  let s = `<defs>${SV.lin(p + "b", 0, -6, 0, 6, t === 3 ? NE_GOLD : NE_BRASS)}${SV.lin(p + "i", 0, -5, 0, 5, NE_IRON)}
    ${SV.rad(p + "e", 0, 0, 1.6, t === 3 ? [[0, "#ffffff"], [0.5, "#8fe8ff"], [1, "#1a6a9a"]] : [[0, "#ffffff"], [0.5, "#ffe07a"], [1, "#c25a10"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8.4, 8.4, SHIP_CYAN, 0.3);
  // 羽 (後ろ)・胴・頭の耳
  s += `<path d="M-1 -1.6C-5 -2.6 ${nf(-7.4 * wing)} ${nf(-1 * wing)} ${nf(-7.6 * wing)} ${nf(2.4 * wing)}C-5.4 3 -3 3.4 -1 2.4Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M-2.6 0L${nf(-6.6 * wing)} ${nf(1.6 * wing)}M-2.4 1.2L${nf(-5.8 * wing)} ${nf(2.6 * wing)}" stroke="#9aa6b8" stroke-width=".3"/>
    <path d="M-3.8 -1.6C-3.8 -5.4 3.6 -5.4 3.6 -1.6L3.2 3.4C2.4 5.4 -2.4 5.4 -3.2 3.4Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".4" stroke-linejoin="round"/>
    <path d="M-3.2 -3.6L-3.8 -6.2L-1.6 -4.4M3 -3.6L3.6 -6.2L1.4 -4.4" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M-1.6 1.6L-.6 2.6L.4 1.6L1.4 2.6M-1.4 3.2L-.4 4.2L.6 3.2" stroke="#7a5a2a" stroke-width=".3" fill="none"/>`;
  // 目 (歯車のふち) とくちばし
  for (const x of [-1.4, 1.6]) s += `<circle cx="${x}" cy="-1.8" r="1.5" fill="#232a36" stroke="#e8c070" stroke-width=".35" stroke-dasharray=".5 .3"/><circle cx="${x}" cy="-1.8" r=".95" fill="url(#$${p}e)"/>`;
  const bl = t >= 1 ? 3.4 : 2.2;
  s += `<path d="M3 -1.4L${nf(3 + bl)} -.4L3 .6Z" fill="${t >= 1 ? `url(#$${p}b)` : "#7a5a3a"}" stroke="#3a2408" stroke-width=".3" stroke-linejoin="round"/>`;
  // 足 (止まり木をつかむ爪)
  s += `<path d="M-1.2 4.6V6M1 4.6V6M-2 6.2H-.4M.2 6.2H1.8" stroke="#3a2408" stroke-width=".45" stroke-linecap="round"/>`;
  if (t === 3) s += `<circle cx="0" cy="-6.6" r="1" fill="#ffd84a" stroke="#5e3c02" stroke-width=".25"/>`;
  return s;
}
defSVG("equip/bot_owl", [-8.2, -7, 16, 13.8], () => neOwl("o", 0), { canvas: true, dom: true });
defAwake("equip/bot_owl", [[-8.2, -7, 17.2, 13.8], [-10.6, -7, 20.6, 13.8], [-10.6, -9, 21, 18]], (a, t) => neOwl("o", t), { canvas: true, dom: true });
// つついた所の火花 (原点 = くちばしの先)
defSVG("fx/owl_peck", [-5, -5, 10, 10], () => `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.4, "#ffe07a", 0.8], [1, "#c25a10", 0]])}</defs>
  <circle r="3" fill="url(#$f)"/>${avRing(5, 3.2, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M0 0H1.8" stroke="#fff4cf" stroke-width=".5" stroke-linecap="round"/>`, 10)}`, { canvas: true });

/* ---------- 錆の瓶 (ボム) ----------
   玉 = 赤錆色の液の入った鉄の瓶 (原点 = 中心)。段 1 = 真鍮の栓 / 段 2 = 酸のしずく / 段 3 = 金の帯と光る錆 */
function neRustBall(p, t){
  let s = `<defs>${SV.rad(p + "g", -0.8, 0.6, 3.6, t === 3 ? [[0, "#ffe0b0"], [0.5, "#f08a3a"], [1, "#5a1a04"]] : [[0, "#f4c090"], [0.5, "#c8642a"], [1, "#3a1404"]])}
    ${SV.lin(p + "b", -1.4, 0, 1.4, 0, t === 3 ? NE_GOLD : NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0.4, 4.6, 4.6, "#f08a3a", 0.35);
  s += `<path d="M-1.2 -2.4V-3.4H1.2V-2.4C2.8 -1.8 3.2 -.4 3.2 1C3.2 2.8 2 3.6 0 3.6S-3.2 2.8 -3.2 1C-3.2 -.4 -2.8 -1.8 -1.2 -2.4Z" fill="url(#$${p}g)" stroke="#2a0e02" stroke-width=".3"/>
    <path d="M-2.2 -.4C-1.4 .2 -.6 -.6 .4 0S2 .6 2.4 -.2" stroke="#7a2a06" stroke-width=".4" fill="none" opacity=".8"/>
    <circle cx="-1.2" cy="1.8" r=".5" fill="#7a2a06" opacity=".8"/><circle cx="1.2" cy="2.4" r=".4" fill="#7a2a06" opacity=".7"/>`;
  s += t >= 1 ? `<rect x="-1.4" y="-4.2" width="2.8" height="1.2" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`
    : `<rect x="-1.2" y="-4" width="2.4" height="1" rx=".3" fill="#4a5468" stroke="#0c1018" stroke-width=".2"/>`;
  if (t >= 2) s += `<path d="M2.6 2.6C2.9 3.2 2.9 3.6 2.6 3.9C2.3 3.6 2.3 3.2 2.6 2.6Z" fill="#c8f05a" stroke="#2e4a08" stroke-width=".15"/>`;
  if (t === 3) s += `<path d="M-3.1 .4H3.1" stroke="url(#$${p}b)" stroke-width=".6"/>`;
  return s;
}
const neRustIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neRustBall(p, t)}</g>`;
defSVG("equip/rust_ball", [-3.8, -4.8, 7.6, 9], () => neRustBall("x", 0), { canvas: true, dom: true });
defAwake("equip/rust_ball", [[-3.8, -4.8, 7.6, 9], [-3.8, -4.8, 7.6, 9], [-5, -5, 10, 10.4]], (a, t) => neRustBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_rust", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neRustIn("a", -BOMB_RACK_X, 0) + neRustIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_rust", AV_RACK_VB, (a, t) => avRack("r", t) + neRustIn("a", -BOMB_RACK_X, t) + neRustIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 瓶が割れた所 (FXB): 赤錆色のしぶき
defSVG("fx/rust_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffe0b0", 0.9], [0.45, "#d8743a", 0.65], [1, "#3a1404", 0]])}</defs>
  ${avRing(8, 9, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="${nf(3.6 + (k % 3))}" ry="2" fill="url(#$c)"/>`, 10)}<circle r="7" fill="url(#$c)"/>`, { canvas: true });
// 錆びたブロックに重ねる錆 (1 マス。原点 = マスの中心・半径 12 = 1 マス)
defSVG("fx/rust_coat", [-12, -12, 24, 24], () => `<g fill="#b8521e">
  <path d="M-10 -8C-6 -11 -2 -9 1 -11S8 -9 10 -6C8 -3 11 0 9 3S10 8 6 10C2 8 -1 11 -4 9S-10 9 -10 5C-8 2 -11 -1 -9 -3Z" opacity=".55"/></g>
  <g fill="#e8843a" opacity=".7"><circle cx="-5" cy="-4" r="2.2"/><circle cx="4" cy="-2" r="1.6"/><circle cx="-1" cy="5" r="2"/><circle cx="6" cy="6" r="1.2"/></g>
  <g fill="#5a1a04" opacity=".6"><circle cx="-3" cy="2" r="1"/><circle cx="2" cy="-6" r=".8"/><circle cx="7" cy="1" r=".7"/></g>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (からくり梟・錆の瓶) ---------- */
// 羽ばたき: 白い羽根が輪に舞う
defSVG("fx/awk_flap", FXB, () => `<defs>${SV.radBox("g", [[0.3, "#fff8e8", 0], [0.75, "#e8c070", 0.45], [0.92, "#fff8e8", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>${avRing(8, 11, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)})" d="M0 -3C1.4 -1 1.4 1 0 3C-1.4 1 -1.4 -1 0 -3Z" fill="#fff8e8" opacity=".85"/>`, 0)}`, { canvas: true });
// 鋼の羽根 (弾。右向き)
defSVG("fx/awk_feather", [-4, -2, 8, 4], () => `<defs>${SV.lin("f", 0, -1.4, 0, 1.4, NE_IRON)}</defs>
  <path d="M-3.6 0C-2 -1.4 1.6 -1.4 3.6 0C1.6 1.4 -2 1.4 -3.6 0Z" fill="url(#$f)" stroke="#e8c070" stroke-width=".25"/><path d="M-3.6 0H3.2" stroke="#fff4cf" stroke-width=".25"/>`, { canvas: true });
// 錆び落ち: 錆色の崩れ
defSVG("fx/awk_rustfall", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffe0b0", 0.9], [0.4, "#d8743a", 0.7], [1, "#3a1404", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(7, 10, (x, y, k, a) => `<rect transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a * 1.3)})" x="-1.6" y="-1.2" width="3.2" height="2.4" fill="#8a3a12" opacity=".85"/>`, 15)}`, { canvas: true });
// 朽ちる日: 錆びたブロックがいっせいに朽ちる
defSVG("fx/awk_decay", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.8], [0.3, "#f08a3a", 0.75], [0.75, "#8a3a12", 0.4], [1, "#2a0e02", 0]])}</defs>
  <rect x="-13" y="-13" width="26" height="26" rx="3" fill="url(#$c)"/><path d="M-9 -9L-2 -2L-6 4M9 -6L3 0L8 7M-4 9L0 3" stroke="#2a0e02" stroke-width="1.2" fill="none" opacity=".7"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (からくり梟・錆の瓶) ---------- */
const awiBlock = (x, y, c) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1" fill="${c || "#6a5a50"}" stroke="#2a1e18" stroke-width=".6"/>`;
const awiFeather = (x, y, a, c) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-4 0C-2 -1.8 2 -1.8 4 0C2 1.8 -2 1.8 -4 0Z" fill="${c || "#9aa6b8"}" stroke="#2a323a" stroke-width=".5"/>`;
awi("bot_owl", 1, `<defs>${AWI_NE_BRASS}</defs>${awiBlock(9, 8.5)}${awiBlock(16, 8.5)}<path d="M2 12L9 10.4V13.6Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".6"/>
  <path d="M10 9.5L14 14M17 10L21 14" stroke="#ffe07a" stroke-width="1.1" stroke-linecap="round"/>`);
awi("bot_owl", 2, `${[0, 60, 120, 180, 240, 300].map(a => awiFeather(nf(12 + 7 * Math.cos(a * Math.PI / 180)), nf(12 + 7 * Math.sin(a * Math.PI / 180)), a + 90, "#fff8e8")).join("")}<circle cx="12" cy="12" r="3" fill="#e8c070" stroke="#3a2408" stroke-width=".6"/>`);
awi("bot_owl", 3, `${[-40, -20, 0, 20, 40].map(a => awiFeather(nf(12 + 7 * Math.cos(a * Math.PI / 180)), nf(14 + 7 * Math.sin(a * Math.PI / 180)), a, "#9aa6b8")).join("")}
  <circle cx="5" cy="14" r="3" fill="#232a36" stroke="#ffd84a" stroke-width=".8"/><circle cx="5" cy="14" r="1.4" fill="#8fe8ff"/>`);
awi("bomb_rust", 1, `${awiBlock(8.5, 11, "#b8521e")}<path d="M6 10L4 6M12 9V4M18 10L20 6" stroke="#d8743a" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M3 20.6H21" stroke="#5a4a40" stroke-width="1.6" stroke-linecap="round"/>`);
awi("bomb_rust", 2, `${[[7, 6], [12, 9], [17, 6]].map(([x, y]) => `<path transform="translate(${x} ${y}) rotate(90) scale(1.3)" d="M-2.6 0C-1.4 -1.4 1.6 -1.2 2.6 0C1.6 1.2 -1.4 1.4 -2.6 0Z" fill="#c8f05a" stroke="#2e4a08" stroke-width=".4"/>`).join("")}
  ${awiBlock(4, 15, "#b8521e")}${awiBlock(13, 15, "#b8521e")}`);
awi("bomb_rust", 3, `${awiBlock(3, 3, "#b8521e")}${awiBlock(14, 3, "#b8521e")}${awiBlock(3, 14, "#b8521e")}${awiBlock(14, 14, "#b8521e")}
  <path d="M6 6L9 10L7 12M17 5L15 9M7 17L10 20M18 17L16 20" stroke="#2a0e02" stroke-width=".9" fill="none"/><circle cx="12" cy="12" r="2.6" fill="#f08a3a" stroke="#5a1a04" stroke-width=".6"/>`);

/* ---------- 鎖の鉤 (両翼) ----------
   1 本の座標はステンドグラス砲と同じ (原点 = 付け根、+x が前、-y が外側)。鉄の腕の先に巻き上げ機と鉤。
   段 1 = 鎖が二重 / 段 2 = 真鍮の歯車の巻き上げ機 / 段 3 = 金の鉤と光る鎖。head = 0 で鉤を描かない (撃ち出している間) */
function neHookArm(p, t, lo, head){
  const L = (a, b) => lo ? b : a;
  let s = `<defs>${neG(p + "i", -1.4, 1.4, NE_IRON, lo)}${neG(p + "b", -2, 2, t >= 2 ? (t === 3 ? NE_GOLD : NE_BRASS) : NE_IRON, lo)}${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}
    ${SV.lin(p + "h", 0, -2, 0, 2, t === 3 ? NE_GOLD : NE_IRON)}</defs>`;
  s += `<path d="M1.6 -.9H10.6L11.6 -.4V.4L10.6 .9H1.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M2.2 ${L(-0.5, 0.5)}H10.4" stroke="#ffffff" stroke-width=".3" opacity=".45" stroke-linecap="round"/>
    <circle cx="6" cy="${L(-2.2, -2.2)}" r="${t >= 2 ? 2.2 : 1.7}" fill="url(#$${p}b)" stroke="#2a1a08" stroke-width=".3" ${t >= 2 ? `stroke-dasharray=".6 .35"` : ""}/>
    <circle cx="6" cy="-2.2" r=".55" fill="#1a1e28"/>`;
  // 巻いた鎖
  const ring = (x, y) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx=".7" ry=".45" fill="none" stroke="${t === 3 ? "#ffe07a" : "#9aa6b8"}" stroke-width=".35"/>`;
  for (let k = 0; k < 4; k++) s += ring(7.2 + k * 1.1, -0.2 + (k % 2) * 0.1);
  if (t >= 1) for (let k = 0; k < 3; k++) s += ring(7.8 + k * 1.1, 0.5);
  if (t === 3) s += avAura(p + "a", 12.6, 0, 2.6, 2.6, "#ffd84a", 0.35);
  if (head) s += `<g transform="translate(12.4 0)"><path d="M0 -.4H1.6C3 -.4 3.4 -1.8 3.4 -2.4L2.6 -1.8C2.6 -1.2 2.2 -.9 1.6 -.9M1.6 .4C3 .4 3.4 1.8 3.4 2.4L2.6 1.8C2.6 1.2 2.2 .9 1.6 .9H0Z"
      fill="url(#$${p}h)" stroke="#0c1018" stroke-width=".25" stroke-linejoin="round"/><rect x="-.4" y="-.9" width="2.2" height="1.8" rx=".4" fill="url(#$${p}h)" stroke="#0c1018" stroke-width=".25"/></g>`;
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const HOOK_VB = [[-2, -4.8, 18, 7.6], [-2, -4.8, 18, 7.6], [-2, -4.8, 18, 7.6], [-2, -4.8, 18, 7.6]];
defSVG("equip/hook_chain_one", HOOK_VB[0], (a) => neHookArm("k", 0, !!a.lo, a.head !== 0), { canvas: true, dom: true });
defAwake("equip/hook_chain_one", HOOK_VB.slice(1), (a, t) => neHookArm("k", t, !!a.lo, a.head !== 0), { canvas: true, dom: true });
const neHookPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neHookArm("u", t, false, true)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neHookArm("l", t, true, true)}</g>`;
defSVG("equip/hook_chain", [-2, -21, 18, 42], () => neHookPair(0), { dom: true });
defAwake("equip/hook_chain", [[-2, -21, 18, 42], [-2, -21, 18, 42], [-2, -21, 18, 42]], (a, t) => neHookPair(t), { dom: true });
// 撃ち出した鉤 (+x が進む向き・原点 = 鎖の付く所)
defSVG("fx/hook_head", [-1, -3, 5, 6], () => `<defs>${SV.lin("h", 0, -2, 0, 2, NE_IRON)}</defs>
  <path d="M0 -.4H1.6C3 -.4 3.4 -1.8 3.4 -2.4L2.6 -1.8C2.6 -1.2 2.2 -.9 1.6 -.9M1.6 .4C3 .4 3.4 1.8 3.4 2.4L2.6 1.8C2.6 1.2 2.2 .9 1.6 .9H0Z" fill="url(#$h)" stroke="#0c1018" stroke-width=".25" stroke-linejoin="round"/>
  <rect x="-.4" y="-.9" width="2.2" height="1.8" rx=".4" fill="url(#$h)" stroke="#0c1018" stroke-width=".25"/><path d="M.2 -.5H1.4" stroke="#e8eef4" stroke-width=".25"/>`, { canvas: true });
// 鎖の輪 1 つ (+x が鎖の向き)
defSVG("fx/hook_link", [-1.2, -.8, 2.4, 1.6], `<ellipse rx=".95" ry=".55" fill="none" stroke="#9aa6b8" stroke-width=".35"/><path d="M-.6 -.35H.5" stroke="#e8eef4" stroke-width=".18"/>`, { canvas: true });
// (弾としぶきの決まりの絵。鉤は弾を飛ばさないので使わない)
defSVG("fx/hook_shot", [-3, -3, 6, 6], `<circle r="1.6" fill="#9aa6b8" opacity=".6"/>`, { canvas: true });
defSVG("fx/hook_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#e8eef4", 0], [0.75, "#8a98b0", 0.45], [1, "#141a24", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 歯車ボット (ボット) ----------
   原点 = 歯車の軸。真鍮の大歯車に鉄の小歯車。描くときに回す。段 1 = 歯が尖る / 段 2 = 小歯車が 2 つ / 段 3 = 金の歯車と光の輪 */
function neGearBot(p, t){
  let s = `<defs>${SV.rad(p + "b", -1.4, -1.4, 7, t === 3 ? NE_GOLD : NE_BRASS)}${SV.lin(p + "i", 0, -3, 0, 3, NE_IRON)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8.4, 8.4, SHIP_CYAN, 0.3);
  const teeth = t >= 1 ? 12 : 10, R0 = 5.2, R1 = t >= 1 ? 6.8 : 6.4;
  let d = "";
  for (let k = 0; k < teeth; k++){
    const a0 = k / teeth * Math.PI * 2, a1 = a0 + Math.PI / teeth * 0.45, a2 = a0 + Math.PI / teeth, a3 = a0 + Math.PI / teeth * 1.55;
    d += `${k ? "L" : "M"}${nf(Math.cos(a0) * R0)} ${nf(Math.sin(a0) * R0)}L${nf(Math.cos(a1) * R1)} ${nf(Math.sin(a1) * R1)}L${nf(Math.cos(t >= 1 ? a2 : a3) * R1)} ${nf(Math.sin(t >= 1 ? a2 : a3) * R1)}L${nf(Math.cos(a3) * R0)} ${nf(Math.sin(a3) * R0)}`;
  }
  s += `<path d="${d}Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".4" stroke-linejoin="round"/>
    <circle r="3.6" fill="none" stroke="#7a5a2a" stroke-width=".5"/>
    ${[0, 1, 2, 3, 4].map(k => { const a = k / 5 * Math.PI * 2; return `<circle cx="${nf(Math.cos(a) * 2.6)}" cy="${nf(Math.sin(a) * 2.6)}" r=".75" fill="#3a2408" opacity=".75"/>`; }).join("")}
    <circle r="1.4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/><circle r=".45" fill="#ffb347"/>`;
  const small = (x, y) => `<g transform="translate(${x} ${y})">${avRing(6, 1.8, (xx, yy, k, a) => `<rect transform="translate(${nf(xx)} ${nf(yy)}) rotate(${nf(a)})" x="-.5" y="-.4" width="1" height=".8" fill="url(#$${p}i)"/>`, 0)}<circle r="1.6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/><circle r=".4" fill="#9aa6b8"/></g>`;
  if (t >= 2) s += small(-5.6, -5.2) + small(5.6, -5.2);
  return s;
}
defSVG("equip/bot_gear", [-7.2, -7.2, 14.4, 14.4], () => neGearBot("g", 0), { canvas: true, dom: true });
defAwake("equip/bot_gear", [[-7.6, -7.6, 15.2, 15.2], [-7.8, -8, 15.6, 15.8], [-9, -9, 18, 18]], (a, t) => neGearBot("g", t), { canvas: true, dom: true });
// 削っている所の火花
defSVG("fx/gear_grind", [-6, -6, 12, 12], () => `<defs>${SV.rad("f", 0, 0, 6, [[0, "#ffffff"], [0.35, "#ffe07a", 0.8], [1, "#c25a10", 0]])}</defs>
  <circle r="3.4" fill="url(#$f)"/>${avRing(6, 4, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M0 0H2" stroke="#fff4cf" stroke-width=".5" stroke-linecap="round"/>`, 15)}`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (鎖の鉤・歯車ボット) ---------- */
// 引き裂き: 鉄色の裂け目がはじける
defSVG("fx/awk_rip", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#c8d4e8", 0.7], [1, "#141a24", 0]])}</defs>
  <circle r="11" fill="url(#$c)"/>${avRing(6, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-3 0L0 -1.4L3 0L0 1.4Z" fill="#8a98b0" opacity=".85"/>`, 0)}`, { canvas: true });
// 大振り: 鎖が描く大きな弧
defSVG("fx/awk_hookswing", FXB, () => `<defs>${SV.radBox("g", [[0.6, "#e8eef4", 0], [0.85, "#9aa6b8", 0.5], [0.95, "#ffffff", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><path d="M-12 -6A13 13 0 0 1 12 -6" stroke="#e8eef4" stroke-width="1.4" fill="none" stroke-dasharray="1.6 1" stroke-linecap="round"/>`, { canvas: true });
// 火花 (弾。右向き)
defSVG("fx/awk_cogspark", [-3, -1.2, 5.4, 2.4], `<path d="M-2.6 0L1.6 -.6L2.4 0L1.6 .6Z" fill="#ffe07a"/><circle cx="1.6" cy="0" r=".5" fill="#ffffff"/>`, { canvas: true });
// 大歯車 (弾): 転がる真鍮の歯車
defSVG("fx/awk_biggear", FXB, () => neGearBot("z", 1), { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (鎖の鉤・歯車ボット) ---------- */
const awiHook = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -.4H1.6C3 -.4 3.4 -1.8 3.4 -2.4L2.6 -1.8C2.6 -1.2 2.2 -.9 1.6 -.9M1.6 .4C3 .4 3.4 1.8 3.4 2.4L2.6 1.8C2.6 1.2 2.2 .9 1.6 .9H0Z" fill="#9aa6b8" stroke="#141a24" stroke-width=".3"/>`;
const awiChain = (x0, y0, x1, y1, n) => Array.from({ length: n }, (_, k) => `<ellipse cx="${nf(x0 + (x1 - x0) * k / (n - 1))}" cy="${nf(y0 + (y1 - y0) * k / (n - 1))}" rx="1.4" ry=".9" fill="none" stroke="#9aa6b8" stroke-width=".8"/>`).join("");
awi("hook_chain", 1, `${awiChain(3, 12, 11, 12, 5)}${awiHook(11, 12, 2)}<path d="M18 6L21 3M19 12H23M18 18L21 21" stroke="#ffe07a" stroke-width="1.2" stroke-linecap="round"/>`);
awi("hook_chain", 2, `${awiChain(3, 20, 18, 5, 8)}${awiBlock(8, 9, "#6a5a50")}<path d="M9 9L14 14" stroke="#ffe07a" stroke-width="1.1" stroke-linecap="round"/>`);
awi("hook_chain", 3, `<path d="M5 18A9 9 0 1 1 19 18" stroke="#e8eef4" stroke-width="1.4" fill="none" stroke-dasharray="2 1.2" stroke-linecap="round"/>${awiChain(12, 12, 18, 6, 4)}${awiHook(18, 6, 1.8)}<circle cx="12" cy="12" r="1.6" fill="#4a5468"/>`);
awi("bot_gear", 1, `<g transform="translate(9 13) scale(1.1)">${neGearBot("i", 0).replace(/<defs>.*?<\/defs>/s, "").replace(/url\(#\$i[bi]\)/g, "#c99a45")}</g><path d="M16 8L21 4M17 13H22M16 17L20 20" stroke="#ffe07a" stroke-width="1.2" stroke-linecap="round"/>`);
awi("bot_gear", 2, `<g transform="translate(12 12) scale(1.3)">${neGearBot("i", 0).replace(/<defs>.*?<\/defs>/s, "").replace(/url\(#\$i[bi]\)/g, "#c99a45")}</g><path d="M12 2V7M10 5L12 7L14 5" stroke="#ff6a4a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
awi("bot_gear", 3, `<g transform="translate(12 12) scale(1.55)">${neGearBot("i", 1).replace(/<defs>.*?<\/defs>/s, "").replace(/url\(#\$i[bi]\)/g, "#ffd84a")}</g>`);

/* ---------- 白亜の臼砲 (機首) ----------
   原点 = 機首のスロット。白い石の太く短い砲身 (口は x = MORTAR_TIP) を鉄の台に載せる。段 1 = 真鍮の帯 / 段 2 = 照準の輪 / 段 3 = 金の帯と光る砲口 */
const MORTAR_TIP = 15.6;   // 砲口 (data/equipment.js の muzzles と合わせる: 15.6 + 6.4 ≒ 22)
function neMortar(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "c", 0, -4.2, 0, 4.2, [[0, "#fffaf0"], [0.35, "#e8e0cc"], [0.75, "#b4aa94"], [1, "#5a5240"]])}${SV.lin(p + "b", 0, -4.6, 0, 4.6, t === 3 ? NE_GOLD : NE_BRASS)}
    ${SV.lin(p + "i", 0, -3, 0, 3, NE_IRON)}${SV.rad(p + "m", MORTAR_TIP - 0.6, 0, 3.6, [[0, "#000000"], [0.7, "#1a1612"], [1, "#4a4232"]])}${SV.radBox(p + "g", [[0, "#ffffff"], [0.45, "#ffe2a0", 0.8], [1, "#ffb347", 0]])}</defs>
    ${dpHub()}`;
  s += `<path d="M1.6 -2.6H6.4L7.4 -1.4V1.4L6.4 2.6H1.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>
    <path d="M6 -3.6C6 -4.2 6.4 -4.4 7 -4.4H${MORTAR_TIP - 0.6}C${MORTAR_TIP} -4.4 ${MORTAR_TIP + 0.2} -4 ${MORTAR_TIP + 0.2} -3.6V3.6C${MORTAR_TIP + 0.2} 4 ${MORTAR_TIP} 4.4 ${MORTAR_TIP - 0.6} 4.4H7C6.4 4.4 6 4.2 6 3.6Z" fill="url(#$${p}c)" stroke="#4a4232" stroke-width=".35"/>
    <path d="M7 -3.4H${MORTAR_TIP - 1}" stroke="#ffffff" stroke-width=".4" opacity=".7" stroke-linecap="round"/>
    <path d="M9.4 -4.2V4.2M12.2 -4.2V4.2" stroke="#9a907a" stroke-width=".3" opacity=".7"/>`;
  if (t >= 1) s += `${[8.2, 13.6].map(x => `<rect x="${x}" y="-4.7" width=".9" height="9.4" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`).join("")}`;
  if (t >= 2) s += `<circle cx="10.9" cy="-5.6" r="1.1" fill="none" stroke="url(#$${p}b)" stroke-width=".45"/><path d="M10.9 -4.5V-4.3" stroke="url(#$${p}b)" stroke-width=".5"/>`;
  s += `<ellipse cx="${MORTAR_TIP + 0.2}" cy="0" rx=".9" ry="3.6" fill="url(#$${p}m)" stroke="#4a4232" stroke-width=".3"/>`;
  if (t === 3) s += `<ellipse cx="${MORTAR_TIP + 0.2}" cy="0" rx=".5" ry="2.4" fill="url(#$${p}g)"/>`;
  return s;
}
defSVG("equip/gun_mortar", [-1, -5.2, 18.4, 10.4], () => neMortar("m", 0), { canvas: true, dom: true });
defAwake("equip/gun_mortar", [[-1, -5.2, 18.4, 10.4], [-1, -7, 18.4, 12.2], [-1, -7, 18.4, 12.2]], (a, t) => neMortar("m", t), { canvas: true, dom: true });
defSVG("fx/mortar_flash", [-6, -6, 12, 12], `<defs>${SV.rad("f", 0, 0, 6, [[0, "#ffffff"], [0.35, "#ffe2a0", 0.8], [1, "#ff8a2a", 0]])}</defs><ellipse rx="4.4" ry="5.6" fill="url(#$f)"/>`, { canvas: true });
// 砲弾 (+x が進む向き): 白い石の丸い弾に、真鍮の帯
defSVG("fx/mortar_shell", [-3.4, -2.8, 6.8, 5.6], () => `<defs>${SV.rad("s", -0.8, -0.8, 3.2, [[0, "#ffffff"], [0.5, "#e8e0cc"], [1, "#6a604a"]])}</defs>
  <circle r="2.4" fill="url(#$s)" stroke="#3a3428" stroke-width=".3"/><path d="M-.5 -2.35V2.35" stroke="#c99a45" stroke-width=".6"/><circle cx="-.8" cy="-.9" r=".6" fill="#ffffff" opacity=".8"/>`, { canvas: true });
// はじけた所 (FXB): 白い土煙と橙の火
defSVG("fx/mortar_boom", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff"], [0.3, "#ffe2a0", 0.9], [0.65, "#ff8a2a", 0.5], [1, "#5a1a04", 0]])}${SV.radBox("d", [[0, "#f4efe4", 0.8], [1, "#b4aa94", 0]])}</defs>
  ${avRing(8, 10, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(4.6 + (k % 3))}" fill="url(#$d)"/>`, 12)}<circle r="10" fill="url(#$c)"/>`, { canvas: true });
// (弾としぶきの決まりの絵。砲弾は drawNeonShells が描く)
defSVG("fx/mortar_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#f4efe4", 0], [0.75, "#e8e0cc", 0.45], [1, "#5a5240", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 煤こうもり (ボット) ----------
   籠 = 煤けた鉄の鳥籠のランタン (原点 = 籠の中心)。段 1 = 真鍮の飾り / 段 2 = 紫の灯 / 段 3 = 金の籠と光の輪。
   こうもり fx/bat (原点 = 胴。翼の段 f = 0 上げ・1 下げ) */
function neBatCage(p, t){
  let s = `<defs>${SV.lin(p + "i", 0, -6, 0, 6, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -6, 0, 6, NE_BRASS)}
    ${SV.rad(p + "l", 0, 0.6, 3.4, t >= 2 ? [[0, "#ffffff"], [0.4, "#f080e0"], [1, "#e040c8", 0]] : [[0, "#ffffff"], [0.4, "#ffb347"], [1, "#ff8a2a", 0]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8, 8, SHIP_CYAN, 0.3);
  s += `<circle cx="0" cy=".6" r="3.4" fill="url(#$${p}l)" opacity=".85"/>
    <path d="M-3.6 -2.4C-3.6 -5.6 3.6 -5.6 3.6 -2.4V4.4H-3.6Z" fill="none" stroke="url(#$${p}i)" stroke-width=".55"/>
    <path d="M-1.8 -4.4V4.4M0 -4.9V4.4M1.8 -4.4V4.4" stroke="url(#$${p}i)" stroke-width=".35"/>
    <rect x="-4.4" y="4.2" width="8.8" height="1.4" rx=".4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>
    <path d="M0 -5V-6.2" stroke="url(#$${p}i)" stroke-width=".5"/><circle cx="0" cy="-6.8" r=".8" fill="none" stroke="url(#$${p}i)" stroke-width=".45"/>`;
  if (t >= 1) s += `<path d="M-3.6 -.8H3.6M-3.6 2H3.6" stroke="url(#$${p}b)" stroke-width=".4"/>`;
  s += `<path d="M-1.4 1.6L-.6 1L0 1.4L.6 1L1.4 1.6L.6 1.4L0 2L-.6 1.4Z" fill="#141018"/>`;   // 籠の中で眠るこうもり
  return s;
}
defSVG("equip/bot_bat", [-5, -8, 10, 14], () => neBatCage("c", 0), { canvas: true, dom: true });
defAwake("equip/bot_bat", [[-5, -8, 10, 14], [-5, -8, 10, 14], [-8.4, -8.4, 16.8, 16.8]], (a, t) => neBatCage("c", t), { canvas: true, dom: true });
function neBat(f){
  const w = f ? 2.2 : -2.6;
  return `<path d="M0 -.6C-1.6 ${nf(w - 0.6)} -3.4 ${nf(w)} -4.4 ${nf(w + 0.6)}C-3.6 ${nf(w * 0.4 + 0.4)} -2.6 .4 -1.2 .6Z
    M0 -.6C1.6 ${nf(w - 0.6)} 3.4 ${nf(w)} 4.4 ${nf(w + 0.6)}C3.6 ${nf(w * 0.4 + 0.4)} 2.6 .4 1.2 .6Z" fill="#241c2c" stroke="#0a060c" stroke-width=".25"/>
    <ellipse cx="0" cy=".1" rx="1.1" ry="1.4" fill="#2e2436" stroke="#0a060c" stroke-width=".25"/>
    <path d="M-.7 -1L-.9 -1.9L-.2 -1.2M.7 -1L.9 -1.9L.2 -1.2" fill="#2e2436"/><circle cx="-.4" cy="-.2" r=".25" fill="#ff5ad8"/><circle cx=".4" cy="-.2" r=".25" fill="#ff5ad8"/>`;
}
defSVG("fx/bat", [-4.8, -3.6, 9.6, 6.4], (a) => neBat(a.f | 0), { canvas: true });

/* ---------- 覚醒の追加効果の絵 (白亜の臼砲・煤こうもり) ---------- */
// 散弾 (弾。右向き): 白い石のかけら
defSVG("fx/awk_shrap", [-2.4, -1.6, 4.8, 3.2], `<path d="M-2 -.6L1.4 -1.2L2.2 .4L-1 1.2Z" fill="#e8e0cc" stroke="#4a4232" stroke-width=".25"/>`, { canvas: true });
// 時間差: 遅れてはじける橙の輪
defSVG("fx/awk_reboom", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.35, "#ffe2a0", 0.8], [0.7, "#ff8a2a", 0.45], [1, "#5a1a04", 0]])}</defs>
  <circle r="15" fill="url(#$c)"/><circle r="11" fill="none" stroke="#fff4cf" stroke-width=".8" opacity=".7"/>`, { canvas: true });
// 夜の帳: 紫の闇がはじける
defSVG("fx/awk_nightfall", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffd0f4", 0.9], [0.35, "#e040c8", 0.6], [0.75, "#2e1438", 0.5], [1, "#0a060c", 0]])}</defs>
  <circle r="14" fill="url(#$c)"/>${avRing(5, 9, (x, y, k, a) => `<g transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)}) scale(.9)">${neBat(k & 1)}</g>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (白亜の臼砲・煤こうもり) ---------- */
const awiShell = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="2.4" fill="#e8e0cc" stroke="#3a3428" stroke-width=".35"/><path d="M-.5 -2.35V2.35" stroke="#c99a45" stroke-width=".6"/></g>`;
awi("gun_mortar", 1, `${awiBoom(12, 14, 5)}${[[4, 6], [20, 6], [3, 18], [21, 18]].map(([x, y]) => `<path d="M${x - 1.4} ${y - 1}L${x + 1.4} ${y - 1.4}L${x + 1.6} ${y + 0.8}L${x - 1} ${y + 1.2}Z" fill="#e8e0cc" stroke="#4a4232" stroke-width=".5"/>`).join("")}`);
awi("gun_mortar", 2, `${awiBoom(9, 15, 4)}<circle cx="16" cy="9" r="5.4" fill="none" stroke="#ffb347" stroke-width="1.3" stroke-dasharray="2 1.3"/><path d="M16 5V9L18.6 10.4" stroke="#fff4cf" stroke-width="1.1" fill="none" stroke-linecap="round"/>`);
awi("gun_mortar", 3, `${[4, 9, 14, 19].map((x, k) => `<path d="M${x} ${3 + k % 2 * 2}C${x + 1} ${7 + k % 2 * 2} ${x + 1.4} 12 ${x + 1.4} 15" stroke="#e8e0cc" stroke-width=".9" fill="none" stroke-dasharray="1.2 1" opacity=".75"/>${awiShell(x + 1.4, 17, 0.9)}`).join("")}
  <path d="M2 21.4H22" stroke="#5a4a40" stroke-width="1.6" stroke-linecap="round"/>`);
awi("bot_bat", 1, `<g transform="translate(9 12) scale(1.6)">${neBat(0)}</g>${[5, 8, 11].map((r, k) => `<path d="M${nf(14 + r * 0.2)} ${nf(12 - r * 0.6)}A${r} ${r} 0 0 1 ${nf(14 + r * 0.2)} ${nf(12 + r * 0.6)}" stroke="#7df9ff" stroke-width="1.1" fill="none" opacity="${nf(1 - k * 0.25)}"/>`).join("")}`);
awi("bot_bat", 2, `${[[6, 7, 0], [17, 6, 1], [11, 13, 1], [5, 18, 0], [18, 17, 0]].map(([x, y, f]) => `<g transform="translate(${x} ${y}) scale(1.1)">${neBat(f)}</g>`).join("")}`);
awi("bot_bat", 3, `<circle cx="12" cy="12" r="10" fill="#2e1438" stroke="#e040c8" stroke-width="1"/><circle cx="12" cy="12" r="6" fill="#0a060c" opacity=".6"/>${[0, 120, 240].map(a => `<g transform="rotate(${a} 12 12) translate(12 5) scale(1.1)">${neBat(1)}</g>`).join("")}`);

/* ---------- 霧の大鎌 (両翼) ----------
   1 本の座標はステンドグラス砲と同じ (原点 = 付け根、+x が前、-y が外側)。鉄骨の柄の先に、外へ反った刃。
   段 1 = 刃に霧の筋 / 段 2 = 真鍮の留め金と二枚刃 / 段 3 = 金の柄と光る刃 */
function neScytheOne(p, t, lo){
  const L = (a, b) => lo ? b : a;
  let s = `<defs>${neG(p + "i", -1, 1, t === 3 ? NE_GOLD : [[0, "#7fbfb4"], [0.4, "#3f7f74"], [1, "#12302a"]], lo)}${neG(p + "b", -1.4, 1.4, NE_BRASS, lo)}${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}
    ${SV.lin(p + "e", 0, -6, 0, 0, [[0, "#ffffff"], [0.4, "#d4f4ee"], [1, "#6a9a92"]])}</defs>`;
  s += `<rect x="1.6" y="-.7" width="10.6" height="1.4" rx=".4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>
    <path d="M3 -.7V.7M5 -.7V.7M7 -.7V.7M9 -.7V.7" stroke="#0c1018" stroke-width=".25" opacity=".6"/>`;
  const blade = (x, k) => `<path d="M${x} -.4C${x + 1.6 * k} -2 ${x + 2.4 * k} -4.6 ${x + 0.6 * k} -6.6C${x + 3.8 * k} -5.4 ${x + 4.2 * k} -2.2 ${x + 2.2 * k} .4Z" fill="url(#$${p}e)" stroke="#2a3a38" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M${x + 0.9 * k} -5.4C${x + 2.6 * k} -4.4 ${x + 2.8 * k} -2.4 ${x + 1.8 * k} -.6" stroke="#ffffff" stroke-width=".3" fill="none" opacity="${L(0.85, 0.5)}"/>`;
  s += blade(11.6, 1);
  if (t >= 2) s += `<g opacity=".9">${blade(9.2, 0.7)}</g><rect x="11" y="-1" width="1.4" height="2" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`;
  if (t >= 1) s += `<path d="M12.4 -2.6C13.4 -3.2 13.8 -4.4 13.2 -5.4" stroke="#8ff0dc" stroke-width=".4" fill="none" opacity=".8"/>`;
  if (t === 3) s += avAura(p + "a", 13.4, -3, 3.4, 3.4, "#8ff0dc", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const SCYTHE_VB = [[-2, -7.2, 18, 9], [-2, -7.2, 18, 9], [-2, -7.2, 18, 9], [-2, -7.6, 18.6, 9.4]];
defSVG("equip/scythe_mist_one", SCYTHE_VB[0], (a) => neScytheOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/scythe_mist_one", SCYTHE_VB.slice(1), (a, t) => neScytheOne("s", t, !!a.lo), { canvas: true, dom: true });
const neScythePair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neScytheOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neScytheOne("l", t, true)}</g>`;
defSVG("equip/scythe_mist", [-2, -21, 18.6, 42], () => neScythePair(0), { dom: true });
defAwake("equip/scythe_mist", [[-2, -21, 18.6, 42], [-2, -21, 18.6, 42], [-2, -21, 18.6, 42]], (a, t) => neScythePair(t), { dom: true });
// (弾としぶきの決まりの絵。大鎌は弾を飛ばさないので使わない。薙いだ扇は drawNeonSweeps がキャンバスの弧で描く)
defSVG("fx/scythe_shot", [-3, -3, 6, 6], `<circle r="1.6" fill="#8ff0dc" opacity=".6"/>`, { canvas: true });
defSVG("fx/scythe_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#d4f4ee", 0], [0.75, "#5fc9b4", 0.45], [1, "#12302a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 黒曜の鐘 (ボム) ----------
   玉 = 黒曜石の小さな釣鐘 (原点 = 中心)。段 1 = 真鍮の吊り輪 / 段 2 = 灯り花の飾り / 段 3 = 金の縁と光る鐘。地面に残った鐘 fx/toll_bell */
function neTollBall(p, t){
  let s = `<defs>${SV.lin(p + "o", -3, 0, 3, 0, [[0, "#6a5a7a"], [0.35, "#2e2438"], [0.7, "#1a1222"], [1, "#0a060c"]])}${SV.lin(p + "b", -1.4, 0, 1.4, 0, t === 3 ? NE_GOLD : NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0.4, 4.6, 4.6, "#ffd84a", 0.35);
  s += `<path d="M-1.6 -2.6C-1.6 -3.6 1.6 -3.6 1.6 -2.6L2.4 2L3.2 3H-3.2L-2.4 2Z" fill="url(#$${p}o)" stroke="#05030a" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M-3.2 3H3.2" stroke="${t === 3 ? `url(#$${p}b)` : "#4a3a5a"}" stroke-width=".5"/><circle cx="0" cy="3.4" r=".55" fill="#4a3a5a"/>
    <path d="M-1 -2.4C-.8 -1 -1.2 .6 -1.6 1.8" stroke="#b49ad0" stroke-width=".3" fill="none" opacity=".75"/>`;
  s += t >= 1 ? `<circle cx="0" cy="-3.9" r=".7" fill="none" stroke="url(#$${p}b)" stroke-width=".4"/>` : `<rect x="-.4" y="-4.2" width=".8" height=".8" fill="#4a3a5a"/>`;
  if (t >= 2) s += `<circle cx="-1.6" cy=".6" r=".45" fill="#bfe6ff"/><circle cx="1.6" cy=".6" r=".45" fill="#bfe6ff"/>`;
  return s;
}
const neTollIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neTollBall(p, t)}</g>`;
defSVG("equip/toll_ball", [-3.6, -4.8, 7.2, 8.8], () => neTollBall("x", 0), { canvas: true, dom: true });
defAwake("equip/toll_ball", [[-3.6, -4.8, 7.2, 8.8], [-3.6, -4.8, 7.2, 8.8], [-5, -5, 10, 10]], (a, t) => neTollBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_toll", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neTollIn("a", -BOMB_RACK_X, 0) + neTollIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_toll", AV_RACK_VB, (a, t) => avRack("r", t) + neTollIn("a", -BOMB_RACK_X, t) + neTollIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 割れた所 (FXB): 紫の閃き
defSVG("fx/toll_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#c8a0f0", 0.65], [1, "#1a1222", 0]])}</defs>
  ${avRing(6, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-3 0L0 -1L3 0L0 1Z" fill="#e8d8ff" opacity=".8"/>`, 0)}<circle r="7" fill="url(#$c)"/>`, { canvas: true });
// 地面に残った鐘 (原点 = 中心。描くときに揺らす)
defSVG("fx/toll_bell", [-4, -5, 8, 9.4], () => neTollBall("t", 1), { canvas: true });
// 鳴った響き (原点 = 鐘。半径 16 = 響きの広さ)
defSVG("fx/toll_ring", FXB, () => `<defs>${SV.radBox("g", [[0.6, "#e8d8ff", 0], [0.86, "#b49ad0", 0.45], [0.94, "#ffffff", 0.85], [1, "#ffffff", 0]])}</defs><circle r="16" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (霧の大鎌・黒曜の鐘) ---------- */
// 霧の刃 (弾。右向き): 三日月の霧
defSVG("fx/awk_mistblade", [-6, -6, 12, 12], () => `<defs>${SV.rad("g", 2, 0, 6, [[0, "#ffffff", 0.9], [0.5, "#8ff0dc", 0.7], [1, "#5fc9b4", 0]])}</defs>
  <path d="M-1 -5.6C4 -4 5.4 4 -1 5.6C2.4 2.4 2.4 -2.4 -1 -5.6Z" fill="url(#$g)"/><path d="M-.4 -4.6C2.8 -2.8 2.8 2.8 -.4 4.6" stroke="#ffffff" stroke-width=".4" fill="none" opacity=".8"/>`, { canvas: true });
// 大鎌の輪: 霧の大きな輪
defSVG("fx/awk_reapring", FXB, () => `<defs>${SV.radBox("g", [[0.55, "#d4f4ee", 0], [0.85, "#5fc9b4", 0.55], [0.95, "#ffffff", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>${avRing(6, 13, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)})" d="M-3 0C-1 -1.6 1 -1.6 3 0" stroke="#ffffff" stroke-width=".7" fill="none"/>`, 0)}`, { canvas: true });
// 遠鳴り: 紫の響きの輪
defSVG("fx/awk_echo", FXB, () => `<defs>${SV.radBox("g", [[0.5, "#e8d8ff", 0], [0.8, "#b49ad0", 0.4], [0.93, "#ffffff", 0.75], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="11" fill="none" stroke="#e8d8ff" stroke-width=".6" opacity=".6"/>`, { canvas: true });
// 割れ鐘のかけら (弾。右向き)
defSVG("fx/awk_bellshard", [-2.4, -1.6, 4.8, 3.2], `<path d="M-2 -.4L1.6 -1.2L2.2 .6L-1.4 1Z" fill="#2e2438" stroke="#b49ad0" stroke-width=".25"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (霧の大鎌・黒曜の鐘) ---------- */
const awiBlade = (x, y, s, a) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 -.4C1.6 -2 2.4 -4.6 .6 -6.6C3.8 -5.4 4.2 -2.2 2.2 .4Z" fill="#d4f4ee" stroke="#2a3a38" stroke-width=".4"/>`;
const awiBell = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-1.6 -2.6C-1.6 -3.6 1.6 -3.6 1.6 -2.6L2.4 2L3.2 3H-3.2L-2.4 2Z" fill="#2e2438" stroke="#b49ad0" stroke-width=".35"/>`;
awi("scythe_mist", 1, `${awiBlade(5, 16, 1.4, 0)}<path d="M10 8C16 7 20 10 22 14C18 12 14 12 10 13Z" fill="#8ff0dc" opacity=".85"/>`);
awi("scythe_mist", 2, `${awiBlade(6, 18, 1.4, 0)}${awiBlade(18, 18, 1.4, 0).replace('rotate(0)', 'rotate(0) scale(-1 1)')}<path d="M5 5A9 9 0 0 1 19 5" stroke="#8ff0dc" stroke-width="1.2" fill="none" stroke-dasharray="1.6 1"/>`);
awi("scythe_mist", 3, `<circle cx="12" cy="12" r="9" fill="none" stroke="#8ff0dc" stroke-width="1.6"/>${[0, 90, 180, 270].map(a => awiBlade(nf(12 + 9 * Math.cos(a * Math.PI / 180)), nf(12 + 9 * Math.sin(a * Math.PI / 180)), 1, a)).join("")}`);
awi("bomb_toll", 1, `${awiBell(8, 13, 1.8)}${[4, 7, 10].map((r, k) => `<path d="M${nf(13 + r * 0.3)} ${nf(12 - r * 0.6)}A${r} ${r} 0 0 1 ${nf(13 + r * 0.3)} ${nf(12 + r * 0.6)}" stroke="#b49ad0" stroke-width="1.1" fill="none" opacity="${nf(1 - k * 0.25)}"/>`).join("")}`);
awi("bomb_toll", 2, `${awiBell(12, 11, 1.6)}<path d="M10 7L12 11L11 15" stroke="#e8d8ff" stroke-width=".8" fill="none"/>${[[4, 19], [20, 19], [6, 4], [19, 5]].map(([x, y]) => `<path d="M${x - 1.4} ${y}L${x} ${y - 1}L${x + 1.4} ${y}L${x} ${y + 1}Z" fill="#2e2438" stroke="#b49ad0" stroke-width=".5"/>`).join("")}`);
awi("bomb_toll", 3, `${awiBell(6, 9, 1.2)}${awiBell(18, 9, 1.2)}${awiBell(12, 16, 1.4)}<circle cx="12" cy="12" r="10.4" fill="none" stroke="#ffd84a" stroke-width="1" stroke-dasharray="2 1.4"/>`);

/* ---------- ネオン管砲 (機首) ----------
   鋳鉄の台に、色ガラスの管を束ねた砲身 (原点 = 付け根、+x が前)。段 1 = 真鍮の留め金 / 段 2 = 2 色目の管 / 段 3 = 金の台と光る口。
   刺さった管 fx/neon_tube (原点 = 刺さった所、+x がブロックの向き) */
const TUBE_TIP = 16;
function neTubeGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "i", 0, -3.6, 0, 3.6, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -4, 0, 4, NE_BRASS)}
    ${SV.lin(p + "g", 0, -1, 0, 1, [[0, "#d8fff6"], [0.4, "#5af0d4"], [1, "#0e7a6a"]])}${SV.lin(p + "k", 0, -1, 0, 1, [[0, "#ffe0fa"], [0.4, "#ff5ad8"], [1, "#7a0e64"]])}
    ${SV.radBox(p + "o", [[0, "#ffffff"], [0.45, "#aaffef", 0.8], [1, "#3fbfae", 0]])}</defs>
    ${dpHub()}`;
  s += `<path d="M1.6 -3H6L7 -2V2L6 3H1.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>`;
  const tube = (y, g) => `<rect x="6.4" y="${y - 0.9}" width="${TUBE_TIP - 6.4}" height="1.8" rx=".9" fill="url(#$${p}${g})" stroke="#0c2a26" stroke-width=".25"/><path d="M7.4 ${y - 0.45}H${TUBE_TIP - 0.8}" stroke="#ffffff" stroke-width=".3" opacity=".75" stroke-linecap="round"/>`;
  s += tube(-1.9, "g") + tube(1.9, t >= 2 ? "k" : "g") + tube(0, "g");
  if (t >= 1) s += `${[9, 13].map(x => `<rect x="${x}" y="-3.2" width=".9" height="6.4" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`).join("")}`;
  s += `<rect x="${TUBE_TIP - 0.4}" y="-3.2" width="1.2" height="6.4" rx=".4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  if (t === 3) s += `<ellipse cx="${TUBE_TIP + 0.4}" cy="0" rx="1.4" ry="3.4" fill="url(#$${p}o)"/>`;
  return s;
}
defSVG("equip/gun_tube", [-1, -4, 19, 8], () => neTubeGun("n", 0), { canvas: true, dom: true });
defAwake("equip/gun_tube", [[-1, -4, 19, 8], [-1, -4, 19, 8], [-1, -4.6, 19.6, 9.2]], (a, t) => neTubeGun("n", t), { canvas: true, dom: true });
defSVG("fx/tube_flash", [-6, -6, 12, 12], `<defs>${SV.rad("f", 0, 0, 6, [[0, "#ffffff"], [0.35, "#aaffef", 0.8], [1, "#3fbfae", 0]])}</defs><ellipse rx="4" ry="5" fill="url(#$f)"/>`, { canvas: true });
// 刺さった管 (原点 = 刺さった所。+x がブロックの向き)
defSVG("fx/neon_tube", [-1.6, -3, 9.2, 6], () => `<defs>${SV.lin("g", 0, -1, 0, 1, [[0, "#e8fffa"], [0.4, "#5af0d4"], [1, "#0e7a6a"]])}${SV.radBox("o", [[0, "#aaffef", 0.6], [1, "#3fbfae", 0]])}</defs>
  <ellipse cx="3" cy="0" rx="4.4" ry="2.6" fill="url(#$o)"/><rect x="-.6" y="-.9" width="6.4" height="1.8" rx=".9" fill="url(#$g)" stroke="#0c2a26" stroke-width=".25"/>
  <rect x="5.2" y="-1.3" width="1.8" height="2.6" rx=".4" fill="#2e3540" stroke="#c99a45" stroke-width=".25"/><path d="M.2 -.45H4.8" stroke="#ffffff" stroke-width=".3" opacity=".8" stroke-linecap="round"/>`, { canvas: true });
// (弾としぶきの決まりの絵。管は刺さるまで見えないくらい速い)
defSVG("fx/tube_shot", [-4, -2, 8, 4], `<rect x="-3" y="-.8" width="6" height="1.6" rx=".8" fill="#5af0d4"/>`, { canvas: true });
defSVG("fx/tube_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#d8fff6", 0], [0.75, "#5af0d4", 0.45], [1, "#0e7a6a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 打ち上げ花火 (ボム) ----------
   玉 = 紙を貼った丸い花火玉 (原点 = 中心)。段 1 = 導火線 / 段 2 = 色の帯 / 段 3 = 金の帯と光 */
function neFireBall(p, t){
  let s = `<defs>${SV.rad(p + "p", -1, -1, 4, [[0, "#fff2d8"], [0.45, "#e8c49a"], [1, "#8a5a32"]])}${SV.lin(p + "b", -1, 0, 1, 0, t === 3 ? NE_GOLD : [[0, "#ff5ad8"], [1, "#a01a84"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}p)" stroke="#4a2a12" stroke-width=".3"/><path d="M-2.4 -1.2C-.6 -2 .8 -2 2.4 -1.2" stroke="#c2845a" stroke-width=".3" fill="none" opacity=".7"/>`;
  if (t >= 2) s += `<path d="M-3 0H3" stroke="url(#$${p}b)" stroke-width=".9"/>`;
  s += t >= 1 ? `<path d="M0 -3C.4 -3.8 1.4 -4 1.6 -4.8" stroke="#4a2a12" stroke-width=".4" fill="none"/><circle cx="1.6" cy="-4.9" r=".55" fill="#ffd84a"/>` : `<rect x="-.4" y="-3.6" width=".8" height=".8" fill="#4a2a12"/>`;
  s += `<circle cx="-1" cy="-1" r=".7" fill="#ffffff" opacity=".7"/>`;
  return s;
}
const neFireIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neFireBall(p, t)}</g>`;
defSVG("equip/fire_ball", [-3.6, -5.6, 7.2, 9.2], () => neFireBall("x", 0), { canvas: true, dom: true });
defAwake("equip/fire_ball", [[-3.6, -5.6, 7.2, 9.2], [-3.6, -5.6, 7.2, 9.2], [-5, -5.6, 10, 10.6]], (a, t) => neFireBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_fire", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neFireIn("a", -BOMB_RACK_X, 0) + neFireIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_fire", AV_RACK_VB, (a, t) => avRack("r", t) + neFireIn("a", -BOMB_RACK_X, t) + neFireIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所 (FXB): 色とりどりの花
defSVG("fx/fire_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#ffe2a0", 0.7], [1, "#ff5ad8", 0]])}</defs>
  ${avRing(12, 11, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.3" fill="${["#ff5ad8", "#5af0d4", "#ffd84a"][k % 3]}"/>`, 0)}<circle r="8" fill="url(#$c)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (ネオン管砲・打ち上げ花火) ---------- */
// 花火の星 (弾。右向き): 光る粒と尾
defSVG("fx/awk_firestar", [-4, -2, 6.4, 4], () => `<defs>${SV.lin("t", -4, 0, 1, 0, [[0, "#ff5ad8", 0], [1, "#ffd84a", 0.9]])}</defs>
  <path d="M-4 0L.8 -.9V.9Z" fill="url(#$t)"/><circle cx="1" cy="0" r="1.3" fill="#fff6d0"/><circle cx="1" cy="0" r=".6" fill="#ffffff"/>`, { canvas: true });
// 星がはじけた (FXB): 小さな花
defSVG("fx/awk_fireburst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#ffd84a", 0.7], [1, "#ff5ad8", 0]])}</defs>
  ${avRing(8, 12, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-3 0L0 -.7L3 0L0 .7Z" fill="#ffe8a0" opacity=".9"/>`, 0)}<circle r="8" fill="url(#$c)"/>`, { canvas: true });
// 枝垂れ柳の火の粉 (弾。右向き)
defSVG("fx/awk_cinder", [-3.4, -1.4, 5, 2.8], () => `<defs>${SV.lin("t", -3.4, 0, 1, 0, [[0, "#ff8a2a", 0], [1, "#ffd84a", 0.9]])}</defs><path d="M-3.4 0L.6 -.6V.6Z" fill="url(#$t)"/><circle cx=".8" cy="0" r=".7" fill="#fff2c0"/>`, { canvas: true });
// 放電 (FXB): 青緑の稲妻の輪
defSVG("fx/awk_discharge", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#aaffef", 0.6], [1, "#3fbfae", 0]])}</defs>
  <circle r="11" fill="url(#$c)"/>${avRing(6, 12, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-3 -1L0 1L1 -1L3 1" stroke="#e8fffa" stroke-width=".7" fill="none"/>`, 0)}`, { canvas: true });
// ネオン街 (FXB): 桃と青緑の光
defSVG("fx/awk_neoncity", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#ff9aea", 0.6], [1, "#ff5ad8", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><circle r="14" fill="none" stroke="#5af0d4" stroke-width="1" opacity=".7"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (ネオン管砲・打ち上げ花火) ---------- */
const awiTube = (x, y, a, col) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-5" y="-1.4" width="10" height="2.8" rx="1.4" fill="${col}" stroke="#0c2a26" stroke-width=".5"/><path d="M-4 -.6H4" stroke="#ffffff" stroke-width=".5" opacity=".8"/></g>`;
const awiSpark = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
awi("gun_tube", 1, `${awiTube(9, 15, -30, "#5af0d4")}<path d="M15 6L13 10L16 10L14 15" stroke="#ffd84a" stroke-width="1.2" fill="none"/><circle cx="16" cy="9" r="5" fill="none" stroke="#aaffef" stroke-width=".8" opacity=".7"/>`);
awi("gun_tube", 2, `${awiTube(5, 18, 90, "#5af0d4")}${awiTube(12, 6, 90, "#5af0d4")}${awiTube(19, 18, 90, "#ff5ad8")}<path d="M5 18L12 6L19 18" stroke="#aaffef" stroke-width="1" fill="none" stroke-dasharray="1.6 1"/>`);
awi("gun_tube", 3, `${awiTube(6, 7, 0, "#5af0d4")}${awiTube(18, 7, 0, "#ff5ad8")}${awiTube(6, 17, 0, "#ff5ad8")}${awiTube(18, 17, 0, "#5af0d4")}<path d="M3 12H21" stroke="#ffd84a" stroke-width="1.2"/>`);
awi("bomb_fire", 1, `${awiSpark(12, 6, 2.2, "#ffd84a")}${[-5, -2, 1, 4].map(d => `<path d="M12 7C${12 + d} 10 ${12 + d * 1.6} 15 ${12 + d * 1.8} 21" stroke="#ff8a2a" stroke-width=".9" fill="none" opacity=".85"/>`).join("")}`);
awi("bomb_fire", 2, `${avRing(8, 6, (x, y, k) => awiSpark(nf(8 + x), nf(9 + y), 1.2, "#ff5ad8"), 0)}${avRing(8, 4, (x, y, k) => awiSpark(nf(16 + x), nf(15 + y), 1, "#5af0d4"), 0)}`);
awi("bomb_fire", 3, `${[[6, 8, "#ff5ad8"], [17, 6, "#5af0d4"], [12, 16, "#ffd84a"]].map(([cx, cy, col]) => avRing(6, 4, (x, y) => awiSpark(nf(cx + x), nf(cy + y), 1, col), 0) + awiSpark(cx, cy, 1.4, "#ffffff")).join("")}`);

/* ---------- 霧傘 (両翼) ----------
   翼の付け根の留め具 equip/umb_mist_one (原点 = 付け根、+x が前、-y が外側)。回る傘 fx/umbrella (原点 = 傘の中心。上から見た開いた傘)。
   段 1 = 霧の縁取り / 段 2 = 真鍮の骨 / 段 3 = 金の石突きと光 */
function neUmbOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "b", -1.4, 1.4, t === 3 ? NE_GOLD : NE_BRASS, lo)}</defs>`;
  s += `<path d="M1.6 -.5H9.4" stroke="url(#$${p}b)" stroke-width="1" stroke-linecap="round"/><path d="M9.4 -.5C11.4 -.5 11.4 2.4 9.6 2.4" stroke="url(#$${p}b)" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  if (t >= 1) s += `<circle cx="9.6" cy="-.5" r="1" fill="#8ff0dc" opacity=".6"/>`;
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const UMB_VB = [-2, -2, 13.6, 5];
defSVG("equip/umb_mist_one", UMB_VB, (a) => neUmbOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/umb_mist_one", [UMB_VB, UMB_VB, UMB_VB], (a, t) => neUmbOne("s", t, !!a.lo), { canvas: true, dom: true });
const neUmbPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neUmbOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neUmbOne("l", t, true)}</g>${neUmbTop("p", t, 15, 0, 0.7)}`;
// 開いた傘を上から (8 枚の布と骨)
function neUmbTop(p, t, cx, cy, k){
  let s = `<defs>${SV.rad(p + "c", -1, -1, 9, [[0, "#5a6a8a"], [0.6, "#2e3a58"], [1, "#141a2c"]])}</defs><g transform="translate(${cx} ${cy}) scale(${k})">`;
  if (t === 3) s += avAura(p + "a", 0, 0, 10, 10, "#ffd84a", 0.3);
  let d = "";
  for (let j = 0; j < 8; j++){ const a0 = j * Math.PI / 4, a1 = a0 + Math.PI / 4, am = a0 + Math.PI / 8; d += `M0 0L${nf(Math.cos(a0) * 7)} ${nf(Math.sin(a0) * 7)}Q${nf(Math.cos(am) * 6)} ${nf(Math.sin(am) * 6)} ${nf(Math.cos(a1) * 7)} ${nf(Math.sin(a1) * 7)}Z`; }
  s += `<path d="${d}" fill="url(#$${p}c)" stroke="${t >= 1 ? "#8ff0dc" : "#0a0e18"}" stroke-width=".35" stroke-linejoin="round"/>`;
  s += `<path d="${avRing(8, 7, (x, y) => `M0 0L${nf(x)} ${nf(y)}`, 0)}" stroke="${t >= 2 ? "#c99a45" : "#6a7488"}" stroke-width=".35"/>`;
  s += `<circle r="1.1" fill="${t === 3 ? "#ffd84a" : "#c99a45"}" stroke="#3a2408" stroke-width=".25"/><path d="M-3 -4.6C-1.4 -5.6 1.4 -5.6 3 -4.6" stroke="#ffffff" stroke-width=".35" fill="none" opacity=".5"/></g>`;
  return s;
}
defSVG("equip/umb_mist", [-2, -21, 26, 42], () => neUmbPair(0), { dom: true });
defAwake("equip/umb_mist", [[-2, -21, 26, 42], [-2, -21, 26, 42], [-2, -21, 26, 42]], (a, t) => neUmbPair(t), { dom: true });
defSVG("fx/umbrella", [-8, -8, 16, 16], (a) => neUmbTop("t", a.t | 0, 0, 0, 1), { canvas: true });
// (弾としぶきの決まりの絵。傘は弾を飛ばさない)
defSVG("fx/umb_shot", [-3, -3, 6, 6], `<circle r="1.6" fill="#8ff0dc" opacity=".6"/>`, { canvas: true });
defSVG("fx/umb_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#d4f4ee", 0], [0.75, "#8ff0dc", 0.45], [1, "#2e3a58", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- ぜんまい鼠 (ボット) ----------
   巣箱 = 真鍮のねじを背負った煉瓦の小箱 (原点 = 中心)。段 1 = 真鍮の窓 / 段 2 = 2 本目のねじ / 段 3 = 金の箱と光。
   鼠 fx/mouse (原点 = 胴、+x が進む向き。足の段 f = 0・1) */
function neMouseBox(p, t){
  let s = `<defs>${SV.lin(p + "r", 0, -5, 0, 5, t === 3 ? NE_GOLD : [[0, "#d07a62"], [0.5, "#a04a38"], [1, "#5a2418"]])}${SV.lin(p + "b", -1, 0, 1, 0, NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8, 8, "#ffd84a", 0.3);
  s += `<rect x="-5" y="-3.6" width="10" height="7.6" rx="1" fill="url(#$${p}r)" stroke="#2a0e08" stroke-width=".35"/>
    <path d="M-5 -1H5M-5 1.6H5M-2 -3.6V-1M2 -1V1.6M-2.6 1.6V4" stroke="#2a0e08" stroke-width=".25" opacity=".6"/>
    <path d="M-1.6 4V2.2C-1.6 1 1.6 1 1.6 2.2V4Z" fill="#140806"/>`;
  s += `<path d="M0 -3.6V-5.4" stroke="url(#$${p}b)" stroke-width=".7"/><path d="M-2 -6.6C-2 -5 0 -5.4 0 -5.4C0 -5.4 2 -5 2 -6.6C2 -7.6 0 -7 0 -5.6C0 -7 -2 -7.6 -2 -6.6Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".25"/>`;
  if (t >= 1) s += `<circle cx="-2.6" cy="-1.8" r=".8" fill="#ffd84a" opacity=".85"/><circle cx="2.6" cy="-1.8" r=".8" fill="#ffd84a" opacity=".85"/>`;
  if (t >= 2) s += `<g transform="translate(4.2 -1) rotate(90) scale(.7)"><path d="M0 0V-1.8" stroke="url(#$${p}b)" stroke-width=".7"/><path d="M-2 -3C-2 -1.4 0 -1.8 0 -1.8C0 -1.8 2 -1.4 2 -3C2 -4 0 -3.4 0 -2C0 -3.4 -2 -4 -2 -3Z" fill="url(#$${p}b)"/></g>`;
  return s;
}
defSVG("equip/bot_mouse", [-6, -8, 12, 13], () => neMouseBox("m", 0), { canvas: true, dom: true });
defAwake("equip/bot_mouse", [[-6, -8, 12, 13], [-6, -8, 12, 13], [-8.6, -8.6, 17.2, 17.2]], (a, t) => neMouseBox("m", t), { canvas: true, dom: true });
function neMouse(f){
  const L = f ? "M-1.6 1.2L-2.4 2.2M1 1.2L1.8 2.2" : "M-1.6 1.2L-.8 2.2M1 1.2L.2 2.2";
  return `<defs>${SV.lin("b", 0, -1.6, 0, 1.6, NE_BRASS)}</defs>
    <path d="M-3 0C-4.4 0 -4.6 -1.6 -5.6 -1" stroke="#c99a45" stroke-width=".35" fill="none"/>
    <path d="${L}" stroke="#5a3a10" stroke-width=".45" stroke-linecap="round"/>
    <path d="M-3 .6C-3 -1.4 -1 -1.8 .6 -1.6C2 -1.4 3 -.6 3.4 .2C2.6 .9 1 1.2 -.4 1.2C-2 1.2 -3 1.2 -3 .6Z" fill="url(#$b)" stroke="#3a2408" stroke-width=".3"/>
    <circle cx=".6" cy="-1.8" r=".8" fill="#e8c27a" stroke="#3a2408" stroke-width=".25"/><circle cx="2.4" cy="-.3" r=".3" fill="#140806"/><circle cx="3.4" cy=".2" r=".25" fill="#ff8aa0"/>
    <path d="M-1 -1.6V-2.6M-1.6 -2.6H-.4" stroke="#c99a45" stroke-width=".3"/>`;
}
defSVG("fx/mouse", [-6, -3, 9.8, 5.6], (a) => neMouse(a.f | 0), { canvas: true });

/* ---------- 覚醒の追加効果の絵 (霧傘・ぜんまい鼠) ---------- */
// 雨粒 (弾。右向き)
defSVG("fx/awk_raindrop", [-3, -1.4, 5, 2.8], `<path d="M-3 0C-1 -1.2 1.4 -1.2 2 0C1.4 1.2 -1 1.2 -3 0Z" fill="#aaffef" opacity=".9"/><circle cx=".6" cy="-.3" r=".35" fill="#ffffff"/>`, { canvas: true });
// 霧の嵐 (FXB): 霧の渦と傘の骨
defSVG("fx/awk_umbstorm", FXB, () => `<defs>${SV.radBox("g", [[0.35, "#d4f4ee", 0], [0.8, "#8ff0dc", 0.45], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><path d="${avSpiral(2, 14, 1.6, 0)}" stroke="#ffffff" stroke-width=".8" fill="none" opacity=".75"/>`, { canvas: true });
// かじり跡 (FXB): 煉瓦色の土ぼこり
defSVG("fx/awk_gnaw", FXB, () => `<defs>${SV.radBox("d", [[0, "#e8c27a", 0.8], [1, "#a04a38", 0]])}</defs>
  ${avRing(7, 9, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(3 + (k % 3))}" fill="url(#$d)"/>`, 10)}<circle r="6" fill="url(#$d)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (霧傘・ぜんまい鼠) ---------- */
const awiUmb = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 0C-7 -5 7 -5 7 0C5 -1 3 -1 2.4 0C1.4 -1 -1.4 -1 -2.4 0C-3 -1 -5 -1 -7 0Z" fill="#2e3a58" stroke="#8ff0dc" stroke-width=".6"/><path d="M0 0V6C0 7.4 -1.6 7.4 -1.6 6" stroke="#c99a45" stroke-width=".8" fill="none"/></g>`;
const awiMouse = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-3 .6C-3 -1.4 -1 -1.8 .6 -1.6C2 -1.4 3 -.6 3.4 .2C2.6 .9 1 1.2 -.4 1.2C-2 1.2 -3 1.2 -3 .6Z" fill="#c99a45" stroke="#3a2408" stroke-width=".4"/><circle cx=".6" cy="-1.8" r=".8" fill="#e8c27a"/></g>`;
awi("umb_mist", 1, `${awiUmb(12, 9, 1.3)}${[[5, 18], [10, 20], [15, 19], [20, 17]].map(([x, y]) => `<path d="M${x} ${y - 2}C${x - 1} ${y} ${x + 1} ${y} ${x} ${y - 2}Z" fill="#aaffef" stroke="#aaffef" stroke-width=".8"/>`).join("")}`);
awi("umb_mist", 2, `<circle cx="12" cy="12" r="7" fill="none" stroke="#8ff0dc" stroke-width=".8" stroke-dasharray="1.4 1"/>${[[12, 4], [20, 12], [12, 20], [4, 12]].map(([x, y]) => awiUmb(x, y + 1, 0.55)).join("")}`);
awi("umb_mist", 3, `<g transform="translate(12 12)"><path d="${avSpiral(1, 10, 1.8, 0)}" stroke="#8ff0dc" stroke-width="1.2" fill="none"/></g>${awiUmb(12, 11, 0.6)}`);
awi("bot_mouse", 1, `${awiMouse(8, 9, 1.6, 30)}<path d="M12 13L19 20" stroke="#a04a38" stroke-width="3" stroke-linecap="round" opacity=".6"/>${avRing(5, 3, (x, y) => `<circle cx="${nf(19 + x)}" cy="${nf(20 + y)}" r="1" fill="#e8c27a"/>`, 0)}`);
awi("bot_mouse", 2, `${awiMouse(7, 8, 1.3, 0)}${awiMouse(16, 10, 1.1, 20)}${awiMouse(10, 17, 1.2, -10)}`);
awi("bot_mouse", 3, `${[0, 60, 120, 180, 240, 300].map(a => awiMouse(nf(12 + Math.cos(a * Math.PI / 180) * 7), nf(12 + Math.sin(a * Math.PI / 180) * 7), 0.9, a)).join("")}<rect x="9.6" y="9.6" width="4.8" height="4.8" rx=".6" fill="#a04a38" stroke="#2a0e08" stroke-width=".4"/>`);

/* ---------- 灼熱灯 (機首) ----------
   鋳鉄の筒の先に、ガス灯の炎と凹面鏡 (原点 = 付け根、+x が前)。段 1 = 真鍮の冷やし環 / 段 2 = 2 枚目の鏡 / 段 3 = 金の筒と白い炎 */
const HEAT_TIP = 15;
function neHeatGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "i", 0, -3.6, 0, 3.6, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -4, 0, 4, NE_BRASS)}
    ${SV.lin(p + "m", 0, -4, 0, 4, [[0, "#ffffff"], [0.3, "#e8eef4"], [0.7, "#9aa6b4"], [1, "#4a5260"]])}${SV.rad(p + "f", HEAT_TIP - 3, 0, 3, t === 3 ? [[0, "#ffffff"], [0.5, "#fff2c0"], [1, "#ffb347", 0]] : [[0, "#fff2c0"], [0.45, "#ffb347"], [1, "#ff5a1a", 0]])}</defs>
    ${dpHub()}`;
  s += `<path d="M1.6 -2.6H${HEAT_TIP - 4}L${HEAT_TIP - 3} -1.8V1.8L${HEAT_TIP - 4} 2.6H1.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>
    <path d="M2.6 -1.8H${HEAT_TIP - 4.6}" stroke="#ffffff" stroke-width=".35" opacity=".5" stroke-linecap="round"/>`;
  if (t >= 1) s += `${[5, 7, 9].map(x => `<rect x="${x}" y="-3" width=".7" height="6" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`).join("")}`;
  s += `<path d="M${HEAT_TIP - 3.4} -4.2C${HEAT_TIP} -3.2 ${HEAT_TIP} 3.2 ${HEAT_TIP - 3.4} 4.2" stroke="url(#$${p}m)" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  if (t >= 2) s += `<path d="M${HEAT_TIP - 1.6} -2.6C${HEAT_TIP + 0.8} -1.8 ${HEAT_TIP + 0.8} 1.8 ${HEAT_TIP - 1.6} 2.6" stroke="url(#$${p}m)" stroke-width=".7" fill="none"/>`;
  s += `<ellipse cx="${HEAT_TIP - 2.6}" cy="0" rx="2" ry="1.6" fill="url(#$${p}f)"/>`;
  return s;
}
defSVG("equip/gun_heat", [-1, -4.8, 18, 9.6], () => neHeatGun("h", 0), { canvas: true, dom: true });
defAwake("equip/gun_heat", [[-1, -4.8, 18, 9.6], [-1, -4.8, 18, 9.6], [-1, -4.8, 18, 9.6]], (a, t) => neHeatGun("h", t), { canvas: true, dom: true });
// (弾としぶきの決まりの絵。光線は drawNeonHeat がキャンバスの線で描く)
defSVG("fx/heat_shot", [-3, -3, 6, 6], `<circle r="1.6" fill="#ffb347" opacity=".7"/>`, { canvas: true });
defSVG("fx/heat_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.2, "#fff2c0", 0.8], [0.6, "#ffb347", 0.45], [1, "#ff5a1a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });
// 熱い所の光 (原点 = 熱い所。熱いほど明るく)
defSVG("fx/heat_glow", [-14, -14, 28, 28], () => `<defs>${SV.radBox("g", [[0, "#fff2c0", 0.7], [0.4, "#ff8a2a", 0.5], [1, "#ff3a10", 0]])}</defs><rect x="-12" y="-12" width="24" height="24" rx="3" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 鋼糸の鋸 (両翼) ----------
   翼の糸巻き equip/wire_saw_one (原点 = 付け根、+x が前、-y が外側)。糸そのものはキャンバスの線 (drawNeonWires)。
   段 1 = 真鍮の歯 / 段 2 = 2 つ目の糸巻き / 段 3 = 金の糸巻きと光 */
function neWireOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1, 1, t === 3 ? NE_GOLD : NE_IRON, lo)}${neG(p + "b", -1.4, 1.4, NE_BRASS, lo)}</defs>`;
  s += `<rect x="1.6" y="-.6" width="6" height="1.2" rx=".4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<circle cx="8.4" cy="0" r="2" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/><circle cx="8.4" cy="0" r="1.1" fill="none" stroke="#e8eef4" stroke-width=".35"/><circle cx="8.4" cy="0" r=".4" fill="#3a2408"/>`;
  if (t >= 1) s += avRing(8, 2.3, (x, y) => `<circle cx="${nf(8.4 + x)}" cy="${nf(y)}" r=".35" fill="url(#$${p}b)"/>`, 0);
  if (t >= 2) s += `<circle cx="4.6" cy="0" r="1.2" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".25"/>`;
  if (t === 3) s += avAura(p + "a", 8.4, 0, 3.4, 3.4, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const WIRE_VB = [-2, -3, 14.2, 6];
defSVG("equip/wire_saw_one", WIRE_VB, (a) => neWireOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/wire_saw_one", [WIRE_VB, WIRE_VB, [-2, -3.6, 14.4, 7.2]], (a, t) => neWireOne("s", t, !!a.lo), { canvas: true, dom: true });
const neWirePair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neWireOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neWireOne("l", t, true)}</g>
  <path d="M8.4 ${-GUN_SAND_ROOT_Y}L16 ${nf(-GUN_SAND_ROOT_Y * 0.5)}V${nf(GUN_SAND_ROOT_Y * 0.5)}L8.4 ${GUN_SAND_ROOT_Y}" stroke="#e8eef4" stroke-width=".4" fill="none"/>`;
defSVG("equip/wire_saw", [-2, -21, 19, 42], () => neWirePair(0), { dom: true });
defAwake("equip/wire_saw", [[-2, -21, 19, 42], [-2, -21, 19, 42], [-2, -21, 19, 42]], (a, t) => neWirePair(t), { dom: true });
defSVG("fx/wire_shot", [-3, -3, 6, 6], `<circle r="1.4" fill="#e8eef4" opacity=".6"/>`, { canvas: true });
defSVG("fx/wire_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#ffffff", 0], [0.75, "#e8eef4", 0.45], [1, "#4a5260", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (灼熱灯) ---------- */
// 噴き出した (FXB): 白熱の炎の輪
defSVG("fx/awk_heatburst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#fff2c0", 0.8], [0.7, "#ff8a2a", 0.5], [1, "#ff3a10", 0]])}</defs>
  <circle r="14" fill="url(#$c)"/>${avRing(8, 12, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-2 -1.4C1 -1 3 0 4 0C3 0 1 1 -2 1.4Z" fill="#ffd27a" opacity=".85"/>`, 0)}`, { canvas: true });
// 溶けた鉄のしずく (弾。右向き)
defSVG("fx/awk_melt", [-3.4, -1.6, 5.6, 3.2], () => `<defs>${SV.lin("t", -3.4, 0, 2, 0, [[0, "#ff3a10", 0], [1, "#ffd27a"]])}</defs><path d="M-3.4 0C-1 -1.2 1.6 -1.4 2.2 0C1.6 1.4 -1 1.2 -3.4 0Z" fill="url(#$t)"/><circle cx="1.2" cy="-.2" r=".45" fill="#ffffff"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (灼熱灯・鋼糸の鋸) ---------- */
const awiHot = (x, y, k) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1" fill="${["#5a3a2a", "#a04a20", "#ff8a2a", "#ffd27a"][k]}" stroke="#2a0e08" stroke-width=".5"/>`;
const awiWire = (y, col) => `<path d="M3 ${y}H21" stroke="${col}" stroke-width="1.4"/><circle cx="3" cy="${y}" r="1.8" fill="#c99a45"/><circle cx="21" cy="${y}" r="1.8" fill="#c99a45"/>`;
awi("gun_heat", 1, `${awiHot(12, 14, 2)}<path d="M8 8C9 5 11 6 10 3M12 8C13 5 15 6 14 3M16 8C17 5 19 6 18 3" stroke="#ff8a2a" stroke-width="1" fill="none"/>`);
awi("gun_heat", 2, `${awiHot(12, 6, 3)}${[[9, 14], [12, 17], [15, 13]].map(([x, y]) => `<path d="M${x} ${y - 3}C${x - 1.6} ${y} ${x + 1.6} ${y} ${x} ${y - 3}Z" fill="#ff8a2a" stroke="#ffd27a" stroke-width=".8"/>`).join("")}`);
awi("gun_heat", 3, `${[[6, 6], [18, 6], [6, 18], [18, 18], [12, 12]].map(([x, y]) => awiHot(x, y, 3)).join("")}<circle cx="12" cy="12" r="10" fill="none" stroke="#ffd27a" stroke-width="1" opacity=".8"/>`);
awi("wire_saw", 1, `${awiWire(9, "#e8eef4")}${awiWire(16, "#aab4c4")}`);
awi("wire_saw", 2, `${awiWire(12, "#e8eef4")}${[[3, 12, 200], [21, 12, -20]].map(([x, y, a]) => avRing(3, 3, (dx, dy) => `<circle cx="${nf(x + dx)}" cy="${nf(y + dy)}" r=".9" fill="#ffd27a"/>`, a)).join("")}`);
awi("wire_saw", 3, `${awiWire(6, "#e8eef4")}${awiWire(12, "#e8eef4")}${awiWire(18, "#e8eef4")}<path d="M12 2V22" stroke="#ffd84a" stroke-width=".8" stroke-dasharray="1.4 1"/>`);

/* ---------- 鉄の楔 (ボム) ----------
   楔 equip/wedge_ball (原点 = 楔の中心。先が下)。段 1 = 鋲 / 段 2 = 赤く焼けた刃 / 段 3 = 金の楔と光 */
function neWedgeBall(p, t){
  let s = `<defs>${SV.lin(p + "i", -2.6, 0, 2.6, 0, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -1, 0, 1, NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#ffd84a", 0.35);
  s += `<path d="M-2.6 -4.2H2.6L1.1 3.4L0 4.6L-1.1 3.4Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/><path d="M-1.6 -3.6L-.4 3.6" stroke="#c9d6e2" stroke-width=".3" opacity=".6"/>`;
  s += `<rect x="-2.8" y="-3.2" width="5.6" height="1.2" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".25"/>`;
  if (t >= 1) s += `<circle cx="-1.6" cy="-2.6" r=".35" fill="#3a2408"/><circle cx="1.6" cy="-2.6" r=".35" fill="#3a2408"/>`;
  if (t >= 2) s += `<path d="M-1.1 3.4L0 4.6L1.1 3.4" stroke="#ff8a2a" stroke-width=".6" fill="none"/><circle cx="0" cy="4.2" r=".5" fill="#ffd27a"/>`;
  return s;
}
const neWedgeIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neWedgeBall(p, t)}</g>`;
defSVG("equip/wedge_ball", [-3.6, -5.2, 7.2, 10.4], () => neWedgeBall("x", 0), { canvas: true, dom: true });
defAwake("equip/wedge_ball", [[-3.6, -5.2, 7.2, 10.4], [-3.6, -5.2, 7.2, 10.4], [-5, -5.6, 10, 11.2]], (a, t) => neWedgeBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_wedge", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neWedgeIn("a", -BOMB_RACK_X, 0) + neWedgeIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_wedge", AV_RACK_VB, (a, t) => avRack("r", t) + neWedgeIn("a", -BOMB_RACK_X, t) + neWedgeIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所 (FXB): 砂ぼこりと鉄のかけら
defSVG("fx/wedge_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#c9d6e2", 0.6], [1, "#4a5468", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(8, 10, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.6 -.8L1.8 0L-1.6 .8Z" fill="#9aa6b8"/>`, 0)}`, { canvas: true });
// 打ち込まれている楔 (右向き = 進む向き)
defSVG("fx/wedge", [-5, -2.2, 9, 4.4], () => `<defs>${SV.lin("i", 0, -2, 0, 2, NE_IRON)}</defs>
  <path d="M-4.6 -1.8H1.4L4 0L1.4 1.8H-4.6Z" fill="url(#$i)" stroke="#0c1018" stroke-width=".3"/><path d="M1.4 -1.8L4 0L1.4 1.8" stroke="#ff8a2a" stroke-width=".5" fill="none"/><rect x="-4.8" y="-2" width="1.2" height="4" fill="#c99a45"/>`, { canvas: true });

/* ---------- 探照灯ボット ----------
   灯 equip/bot_lamp (原点 = 灯の中心。+x がレンズ)。段 1 = 真鍮のひさし / 段 2 = 後ろにもうひとつのレンズ / 段 3 = 金の灯と光 */
function neLampBot(p, t){
  let s = `<defs>${SV.lin(p + "i", 0, -4, 0, 4, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -1, 0, 1, NE_BRASS)}${SV.rad(p + "l", 0, 0, 2.4, [[0, "#ffffff"], [0.4, "#fff2c0"], [1, "#ffb347"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8, 8, "#ffd84a", 0.3);
  s += `<rect x="-4.4" y="-3.4" width="7.4" height="6.8" rx="1.6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>`;
  s += `<path d="M-2.4 -3.4V-4.8H.8V-3.4" fill="none" stroke="url(#$${p}b)" stroke-width=".7"/><path d="M-3.4 -1H2M-3.4 1H2" stroke="#9aa6b8" stroke-width=".3" opacity=".6"/>`;
  s += `<ellipse cx="3.2" cy="0" rx="1.3" ry="2.6" fill="url(#$${p}l)" stroke="url(#$${p}b)" stroke-width=".5"/>`;
  if (t >= 1) s += `<path d="M3 -2.8L5.4 -3.6M3 2.8L5.4 3.6" stroke="url(#$${p}b)" stroke-width=".6"/>`;
  if (t >= 2) s += `<ellipse cx="-4.4" cy="0" rx=".8" ry="1.8" fill="url(#$${p}l)" stroke="url(#$${p}b)" stroke-width=".4"/>`;
  return s;
}
defSVG("equip/bot_lamp", [-6, -6, 12, 12], () => neLampBot("m", 0), { canvas: true, dom: true });
defAwake("equip/bot_lamp", [[-6, -6, 12, 12], [-6, -6, 12, 12], [-8.6, -8.6, 17.2, 17.2]], (a, t) => neLampBot("m", t), { canvas: true, dom: true });

/* ---------- 覚醒の追加効果の絵 (鉄の楔・探照灯ボット) ---------- */
// 楔が割った (FXB): 鉄色の割れ
defSVG("fx/awk_wedgehit", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.4, "#c9d6e2", 0.55], [1, "#4a5468", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M0 -10L1.4 -4L-1 0L1.2 4L0 10M-10 0L-4 -1.2L0 0L4 1L10 0" stroke="#e8eef4" stroke-width=".8" fill="none" opacity=".8"/>`, { canvas: true });
// 割れ目 (FXB): 細い割れ線
defSVG("fx/awk_wsplit", FXB, () => `<path d="M-11 -2L-6 1L-2 -1.6L2 1.4L6 -1L11 2M-2 -1.6L-1 -6M2 1.4L1 6" stroke="#c9d6e2" stroke-width="1" fill="none" stroke-linecap="round"/><circle r="4" fill="#9aa6b8" opacity=".4"/>`, { canvas: true });
// 焼き付け (FXB): 琥珀の焦げ
defSVG("fx/awk_scorch", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#fff2c0", 0.75], [0.7, "#ffb347", 0.45], [1, "#a04a20", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(6, 9, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.1" fill="#ffd27a"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (鉄の楔・探照灯ボット) ---------- */
const awiWedge = (x, y, a, col) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-2.4 -4H2.4L0 4Z" fill="${col}" stroke="#0c1018" stroke-width=".6"/>`;
const awiBeam = (a, col) => `<path transform="translate(12 6) rotate(${a})" d="M0 -1.2L15 -4V4L0 1.2Z" fill="${col}" opacity=".75"/>`;
awi("bomb_wedge", 1, `${awiWedge(12, 9, 0, "#9aa6b8")}<path d="M3 15L8 13L12 15L16 13L21 15" stroke="#e8eef4" stroke-width="1.2" fill="none"/>`);
awi("bomb_wedge", 2, `${awiWedge(12, 12, 0, "#9aa6b8")}${awiWedge(6, 12, -28, "#c9d6e2")}${awiWedge(18, 12, 28, "#c9d6e2")}`);
awi("bomb_wedge", 3, `${avRing(6, 7, (x, y, k, a) => awiWedge(nf(12 + x), nf(12 + y), nf(a - 90), "#9aa6b8"), 0)}<circle cx="12" cy="12" r="2.4" fill="#ffd84a"/>`);
awi("bot_lamp", 1, `${awiBeam(60, "#fff2c0")}${awiBeam(120, "#ffd27a")}<circle cx="12" cy="6" r="3" fill="#4a5468" stroke="#c99a45" stroke-width=".8"/>`);
awi("bot_lamp", 2, `${awiBeam(90, "#fff2c0")}<circle cx="12" cy="20" r="3.4" fill="#ff8a2a"/><circle cx="12" cy="20" r="1.6" fill="#ffffff"/><circle cx="12" cy="6" r="3" fill="#4a5468" stroke="#c99a45" stroke-width=".8"/>`);
awi("bot_lamp", 3, `${avRing(8, 8, (x, y, k, a) => `<path d="M12 12L${nf(12 + x * 1.3)} ${nf(12 + y * 1.3)}" stroke="#fff2c0" stroke-width="1.6" opacity=".8"/>`, 0)}<circle cx="12" cy="12" r="3.4" fill="#ffd84a" stroke="#c48a10" stroke-width=".8"/>`);

/* ---------- 電弧砲 (機首) ----------
   equip/gun_arc (原点 = スロット、+x が前)。電極の球から電気が飛ぶ。段 1 = 真鍮の巻き線 / 段 2 = 2 つ目の電極 / 段 3 = 金の筒と光 */
const ARC_TIP = 15;
function neArcGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "i", 0, -3.6, 0, 3.6, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -4, 0, 4, NE_BRASS)}
    ${SV.rad(p + "o", ARC_TIP - 1.4, -0.6, 2.4, [[0, "#ffffff"], [0.45, "#aaffef"], [1, "#3fbfae"]])}</defs>
    ${dpHub()}`;
  s += `<path d="M1.6 -2.2H${ARC_TIP - 4}L${ARC_TIP - 3} -1.2V1.2L${ARC_TIP - 4} 2.2H1.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>`;
  s += `${[3.6, 5, 6.4, 7.8].map(x => `<ellipse cx="${x}" cy="0" rx=".45" ry="2.8" fill="none" stroke="${t >= 1 ? `url(#$${p}b)` : "#c99a45"}" stroke-width="${t >= 1 ? ".55" : ".35"}"/>`).join("")}`;
  if (t >= 2) s += `<circle cx="${ARC_TIP - 6}" cy="-3.2" r="1" fill="url(#$${p}o)" stroke="#0c1018" stroke-width=".2"/><circle cx="${ARC_TIP - 6}" cy="3.2" r="1" fill="url(#$${p}o)" stroke="#0c1018" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", ARC_TIP - 1.4, 0, 4, 4, "#aaffef", 0.35);
  s += `<circle cx="${ARC_TIP - 1.4}" cy="0" r="2.2" fill="url(#$${p}o)" stroke="#0c1018" stroke-width=".3"/>`;
  return s;
}
defSVG("equip/gun_arc", [-1, -4.8, 18.4, 9.6], () => neArcGun("h", 0), { canvas: true, dom: true });
defAwake("equip/gun_arc", [[-1, -4.8, 18.4, 9.6], [-1, -4.8, 18.4, 9.6], [-1, -5.6, 20, 11.2]], (a, t) => neArcGun("h", t), { canvas: true, dom: true });
// (弾としぶきの決まりの絵。電気の道すじは drawNeonArcs がキャンバスの線で描く)
defSVG("fx/arc_shot", [-3, -3, 6, 6], `<circle r="1.4" fill="#aaffef" opacity=".7"/>`, { canvas: true });
defSVG("fx/arc_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.2, "#ffffff", 0.8], [0.6, "#aaffef", 0.45], [1, "#3fbfae", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 紙飛行機 (両翼) ----------
   翼の発射台 equip/plane_paper_one (原点 = 付け根、+x が前、-y が外側)。段 1 = 真鍮の留め金 / 段 2 = 2 機目 / 段 3 = 金の発射台と光 */
function nePlaneOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1, 1, t === 3 ? NE_GOLD : NE_IRON, lo)}${neG(p + "b", -1.4, 1.4, NE_BRASS, lo)}</defs>`;
  s += `<rect x="1.6" y="-.9" width="7.4" height="1.8" rx=".5" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<path d="M3.4 -.6L10 -.1L3.4 1.6L4.4 .2Z" fill="#f4efe2" stroke="#8a7a5a" stroke-width=".25"/><path d="M4.4 .2L10 -.1" stroke="#8a7a5a" stroke-width=".2"/>`;
  if (t >= 1) s += `<rect x="2.4" y="-1.3" width="1.2" height="2.6" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`;
  if (t >= 2) s += `<path d="M5 -1.6L9.4 -1.3L5 -.4L5.6 -1.2Z" fill="#e8f4f0" stroke="#6a8a80" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", 7, 0, 3.6, 3, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const PLANE_VB = [-2, -3, 13.4, 6];
defSVG("equip/plane_paper_one", PLANE_VB, (a) => nePlaneOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/plane_paper_one", [PLANE_VB, PLANE_VB, [-2, -3.6, 13.4, 7.2]], (a, t) => nePlaneOne("s", t, !!a.lo), { canvas: true, dom: true });
const nePlanePair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${nePlaneOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${nePlaneOne("l", t, true)}</g>`;
defSVG("equip/plane_paper", [-2, -21, 13.4, 42], () => nePlanePair(0), { dom: true });
defAwake("equip/plane_paper", [[-2, -21, 13.4, 42], [-2, -21, 13.4, 42], [-2, -21, 13.4, 42]], (a, t) => nePlanePair(t), { dom: true });
defSVG("fx/plane_shot", [-3, -3, 6, 6], `<circle r="1.2" fill="#f4efe2" opacity=".6"/>`, { canvas: true });
defSVG("fx/plane_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#ffffff", 0], [0.75, "#f4efe2", 0.45], [1, "#8a7a5a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });
// 飛んでいる紙飛行機 (右向き)。f = 羽ばたきの向き (0 / 1)
defSVG("fx/paper_plane", [-4.4, -3, 9, 6], (a) => `<path d="M-4 ${a.f ? "-2.6" : "-2"}L4.4 0L-4 ${a.f ? "2" : "2.6"}L-2.6 0Z" fill="#f4efe2" stroke="#6a5a3a" stroke-width=".3"/><path d="M-2.6 0L4.4 0" stroke="#8a7a5a" stroke-width=".3"/><path d="M-3.6 -.4L-1 0L-3.6 .4" fill="#c23a4c"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (電弧砲・紙飛行機) ---------- */
// 帯電 (FXB): 青緑の火花の玉
defSVG("fx/awk_charge", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#aaffef", 0.6], [1, "#3fbfae", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(5, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-2 -1L0 .6L.6 -.8L2 1" stroke="#ffffff" stroke-width=".6" fill="none"/>`, 0)}`, { canvas: true });
// 紙吹雪 (FXB): 色紙のかけら
defSVG("fx/awk_confetti", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.7], [1, "#f4efe2", 0]])}</defs><circle r="8" fill="url(#$c)"/>
  ${avRing(10, 10, (x, y, k, a) => `<rect transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a * 2)})" x="-1.2" y="-.6" width="2.4" height="1.2" fill="${["#ff5ad8", "#5af0d4", "#ffd84a", "#f4efe2", "#c23a4c"][k % 5]}"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (電弧砲・紙飛行機) ---------- */
const awiBolt = (d, col, w) => `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linejoin="round"/>`;
const awiPlane = (x, y, a, s) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M-4 -3L5 0L-4 3L-2.4 0Z" fill="#f4efe2" stroke="#6a5a3a" stroke-width=".6"/>`;
awi("gun_arc", 1, `${awiBolt("M3 6L9 10L7 13L13 17", "#aaffef", 1.4)}<circle cx="16" cy="16" r="4" fill="#3fbfae"/><circle cx="16" cy="16" r="2" fill="#ffffff"/>`);
awi("gun_arc", 2, `${awiBolt("M3 12L8 10L11 13", "#aaffef", 1.4)}${awiBolt("M11 13L16 7L21 6", "#aaffef", 1.2)}${awiBolt("M11 13L16 17L21 19", "#5af0d4", 1.2)}`);
awi("gun_arc", 3, `<ellipse cx="12" cy="6" rx="9" ry="3.6" fill="#4a5468"/>${awiBolt("M7 8L5 13L8 14L6 21", "#ffffff", 1.2)}${awiBolt("M13 9L12 14L15 15L13 21", "#aaffef", 1.2)}${awiBolt("M18 8L19 12L17 13L19 18", "#ffffff", 1.2)}`);
awi("plane_paper", 1, `${awiPlane(9, 10, -20, 1)}${[[16, 15, "#ff5ad8"], [19, 11, "#5af0d4"], [14, 19, "#ffd84a"], [20, 18, "#c23a4c"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="2.4" height="1.4" fill="${c}" transform="rotate(25 ${x} ${y})"/>`).join("")}`);
awi("plane_paper", 2, `<path d="M4 18C10 18 18 14 18 8C18 4 14 4 13 7" stroke="#aab4c4" stroke-width="1" fill="none" stroke-dasharray="1.6 1.2"/>${awiPlane(11, 8, 200, 0.9)}`);
awi("plane_paper", 3, `${avRing(6, 7.5, (x, y, k, a) => awiPlane(nf(12 + x), nf(12 + y), nf(a), 0.6), 0)}<circle cx="12" cy="12" r="2" fill="#ffd84a"/>`);

/* ---------- 蒸気釜 (ボム) ----------
   釜 equip/boil_ball (原点 = 釜の中心)。段 1 = 鋲 / 段 2 = 圧力計 / 段 3 = 金の釜と光 */
function neBoilBall(p, t){
  let s = `<defs>${SV.lin(p + "i", -3, 0, 3, 0, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -1, 0, 1, NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#ffd84a", 0.35);
  s += `<path d="M2.4 -1.4L4 -2.4L4.2 -1.8L2.8 -.4Z" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".25"/>`;
  s += `<path d="M-3 -1.6C-3 -3.2 3 -3.2 3 -1.6V2.2C3 3.6 -3 3.6 -3 2.2Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<rect x="-3.2" y="-.4" width="6.4" height=".9" fill="url(#$${p}b)"/><rect x="-.5" y="-4" width="1" height="1.2" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`;
  if (t >= 1) s += `${[-2, 0, 2].map(x => `<circle cx="${x}" cy="1.8" r=".3" fill="#c9d6e2"/>`).join("")}`;
  if (t >= 2) s += `<circle cx="-1.4" cy="-1.6" r=".9" fill="#f4efe2" stroke="#3a2408" stroke-width=".2"/><path d="M-1.4 -1.6L-.9 -2.1" stroke="#c23a4c" stroke-width=".25"/>`;
  return s;
}
const neBoilIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neBoilBall(p, t)}</g>`;
defSVG("equip/boil_ball", [-3.8, -4.6, 8.4, 8.8], () => neBoilBall("x", 0), { canvas: true, dom: true });
defAwake("equip/boil_ball", [[-3.8, -4.6, 8.4, 8.8], [-3.8, -4.6, 8.4, 8.8], [-5, -5.2, 10, 10.4]], (a, t) => neBoilBall("x", t), { canvas: true, dom: true });
defSVG("equip/bomb_boil", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neBoilIn("a", -BOMB_RACK_X, 0) + neBoilIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_boil", AV_RACK_VB, (a, t) => avRack("r", t) + neBoilIn("a", -BOMB_RACK_X, t) + neBoilIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所 (FXB): 白い湯気
defSVG("fx/boil_burst", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.5, "#e8f4f0", 0.6], [1, "#9ac8c0", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(6, 8, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="3" fill="#ffffff" opacity=".5"/>`, 0)}`, { canvas: true });
// 残った釜 (原点 = 釜の中心)
defSVG("fx/boiler", [-5.4, -5.6, 11, 11], () => neBoilBall("w", 2), { canvas: true });

/* ---------- 鉄球ボット ----------
   滑車 equip/bot_pend (原点 = 滑車の中心。鎖と鉄球はキャンバスの線と fx/pend_ball)。段 1 = 真鍮の滑車 / 段 2 = 2 つ目の鉤 / 段 3 = 金の滑車と光 */
function nePendBot(p, t){
  let s = `<defs>${SV.lin(p + "i", 0, -4, 0, 4, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -2, 0, 2, NE_BRASS)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 8, 8, "#ffd84a", 0.3);
  s += `<path d="M-5 -1.6H5L3.6 2.4H-3.6Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/><path d="M-4 -1.6V-3.4H4V-1.6" fill="none" stroke="#9aa6b8" stroke-width=".5"/>`;
  s += `<circle cx="0" cy="0" r="${t >= 1 ? 2 : 1.6}" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".3"/><circle cx="0" cy="0" r=".5" fill="#3a2408"/>`;
  if (t >= 2) s += `<path d="M3 2.4V3.6C3 4.4 4.2 4.4 4.2 3.6" stroke="#9aa6b8" stroke-width=".45" fill="none"/>`;
  return s;
}
defSVG("equip/bot_pend", [-6, -5, 12, 10], () => nePendBot("m", 0), { canvas: true, dom: true });
defAwake("equip/bot_pend", [[-6, -5, 12, 10], [-6, -5, 12, 10], [-8.6, -8.6, 17.2, 17.2]], (a, t) => nePendBot("m", t), { canvas: true, dom: true });
// 鉄球 (原点 = 中心。とげ付き)
defSVG("fx/pend_ball", [-6, -6, 12, 12], () => `<defs>${SV.rad("i", -1.4, -1.4, 5, NE_IRON)}</defs>
  ${avRing(8, 4.2, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-.6 -.8L1.4 0L-.6 .8Z" fill="#4a5468" stroke="#0c1018" stroke-width=".2"/>`, 0)}
  <circle r="4" fill="url(#$i)" stroke="#0c1018" stroke-width=".35"/><circle cx="-1.4" cy="-1.4" r="1" fill="#ffffff" opacity=".35"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (蒸気釜・鉄球ボット) ---------- */
// 熱湯 (FXB): 白い湯気の中に 熱いしずく
defSVG("fx/awk_scald", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.45, "#e8f4f0", 0.65], [1, "#5fc9b4", 0]])}</defs>
  <circle r="11" fill="url(#$c)"/>${avRing(6, 8, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)})" d="M0 -2C-1.2 0 -1.2 1.4 0 1.4C1.2 1.4 1.2 0 0 -2Z" fill="#ffb347" opacity=".8"/>`, 0)}`, { canvas: true });
// 打ち砕き (FXB): 鉄色の砕け
defSVG("fx/awk_smash", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.4, "#c9d6e2", 0.55], [1, "#4a5468", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(7, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.4 -1L1.6 0L-1.4 1Z" fill="#9aa6b8"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (蒸気釜・鉄球ボット) ---------- */
const awiPot = (x, y) => `<path d="M${x - 4} ${y - 2}C${x - 4} ${y - 4.4} ${x + 4} ${y - 4.4} ${x + 4} ${y - 2}V${y + 3}C${x + 4} ${y + 5} ${x - 4} ${y + 5} ${x - 4} ${y + 3}Z" fill="#4a5468" stroke="#c99a45" stroke-width=".8"/>`;
const awiSteam = (x0, y0, x1, y1) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#e8f4f0" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>`;
const awiBall = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#4a5468" stroke="#0c1018" stroke-width=".8"/><circle cx="${x - r / 3}" cy="${y - r / 3}" r="${r / 4}" fill="#ffffff" opacity=".4"/>`;
awi("bomb_boil", 1, `${awiPot(12, 14)}${awiSteam(12, 9, 12, 3)}${[[9, 4], [15, 5], [12, 2]].map(([x, y]) => `<path d="M${x} ${y - 1.6}C${x - 1} ${y} ${x - 1} ${y + 1} ${x} ${y + 1}C${x + 1} ${y + 1} ${x + 1} ${y} ${x} ${y - 1.6}Z" fill="#ffb347"/>`).join("")}`);
awi("bomb_boil", 2, `${avRing(8, 9, (x, y) => awiSteam(12, 12, nf(12 + x), nf(12 + y)), 0)}${awiPot(12, 12)}`);
awi("bomb_boil", 3, `${avRing(8, 11, (x, y) => awiSteam(12, 12, nf(12 + x), nf(12 + y)), 0)}${awiPot(12, 12)}<circle cx="12" cy="12" r="2" fill="#ffd84a"/>`);
awi("bot_pend", 1, `<path d="M12 2V12" stroke="#9aa6b8" stroke-width="1"/>${awiBall(12, 15, 5)}${avRing(6, 9, (x, y) => `<circle cx="${nf(12 + x)}" cy="${nf(15 + y * 0.6)}" r=".9" fill="#c9d6e2"/>`, 0)}`);
awi("bot_pend", 2, `<path d="M12 2L6 14M12 2L19 18" stroke="#9aa6b8" stroke-width="1"/>${awiBall(6, 15, 3.4)}${awiBall(19, 19, 3.4)}`);
awi("bot_pend", 3, `<circle cx="12" cy="12" r="9" fill="none" stroke="#c9d6e2" stroke-width="1" stroke-dasharray="2 1.4"/><path d="M12 12L19 6" stroke="#9aa6b8" stroke-width="1"/>${awiBall(19, 6, 3.4)}<circle cx="12" cy="12" r="2" fill="#ffd84a"/>`);

/* ---------- 回転砲 (機首) ----------
   equip/gun_gatling (原点 = スロット、+x が前)。6 本の砲身を束ねた筒。段 1 = 真鍮の帯 / 段 2 = 2 本目の束 / 段 3 = 金の筒と光 */
const GAT_TIP = 17;
function neGatGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "i", 0, -3.6, 0, 3.6, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -4, 0, 4, NE_BRASS)}${SV.lin(p + "r", 0, -1, 0, 1, NE_IRON)}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-3" width="6" height="6" rx="1.2" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".35"/>`;
  const barrel = (y, w) => `<rect x="6" y="${nf(y - w / 2)}" width="${GAT_TIP - 6}" height="${nf(w)}" rx=".3" fill="url(#$${p}r)" stroke="#0c1018" stroke-width=".25"/>`;
  s += barrel(-1.7, 1) + barrel(0, 1.1) + barrel(1.7, 1);
  if (t >= 2) s += barrel(-3.2, 0.8) + barrel(3.2, 0.8);
  s += `<rect x="${GAT_TIP - 3.2}" y="${t >= 2 ? -3.8 : -2.4}" width="1.2" height="${t >= 2 ? 7.6 : 4.8}" rx=".3" fill="${t >= 1 ? `url(#$${p}b)` : "#4a5468"}" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<rect x="9" y="${t >= 2 ? -3.8 : -2.4}" width="1" height="${t >= 2 ? 7.6 : 4.8}" rx=".3" fill="${t >= 1 ? `url(#$${p}b)` : "#4a5468"}" stroke="#0c1018" stroke-width=".25"/>`;
  if (t === 3) s += avAura(p + "a", GAT_TIP - 1, 0, 4, 4, "#ffd84a", 0.35);
  s += `<circle cx="4.6" cy="0" r="1.4" fill="${t >= 1 ? `url(#$${p}b)` : "#8a96a8"}" stroke="#0c1018" stroke-width=".25"/>`;
  return s;
}
defSVG("equip/gun_gatling", [-1, -4.8, 20, 9.6], () => neGatGun("g", 0), { canvas: true, dom: true });
defAwake("equip/gun_gatling", [[-1, -4.8, 20, 9.6], [-1, -4.8, 20, 9.6], [-1, -5.6, 22, 11.2]], (a, t) => neGatGun("g", t), { canvas: true, dom: true });
defSVG("fx/gat_flash", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.15, "#ffffff", 0.9], [0.55, "#ffd27a", 0.5], [1, "#ff8a2a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- ばね仕掛けの拳 (両翼) ----------
   翼の箱 equip/fist_spring_one (原点 = 付け根、+x が前、-y が外側)。段 1 = 真鍮の留め金 / 段 2 = 2 つ目のばね / 段 3 = 金の箱と光 */
function neFistOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1.6, 1.6, t === 3 ? NE_GOLD : NE_IRON, lo)}${neG(p + "b", -1.4, 1.4, NE_BRASS, lo)}</defs>`;
  s += `<rect x="1.6" y="-1.6" width="6" height="3.2" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<path d="M7.6 0${[0, 1, 2].map(k => `L${nf(8.2 + k * 0.9)} ${k & 1 ? 0.8 : -0.8}`).join("")}L10.8 0" stroke="#c9d6e2" stroke-width=".4" fill="none"/>`;
  if (t >= 2) s += `<path d="M7.6 1${[0, 1, 2].map(k => `L${nf(8.2 + k * 0.9)} ${k & 1 ? 1.6 : 0.6}`).join("")}" stroke="#c99a45" stroke-width=".3" fill="none"/>`;
  s += `<rect x="10.6" y="-1.5" width="2.8" height="3" rx="1" fill="#c23a4c" stroke="#3a0810" stroke-width=".3"/><path d="M11.4 -1.4V1.4M12.4 -1.4V1.4" stroke="#7a1a26" stroke-width=".25"/>`;
  if (t >= 1) s += `<rect x="2.4" y="-1.9" width="1.2" height="3.8" rx=".3" fill="url(#$${p}b)" stroke="#3a2408" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", 12, 0, 3.6, 3, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const FIST_VB = [-2, -3, 16.4, 6];
defSVG("equip/fist_spring_one", FIST_VB, (a) => neFistOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/fist_spring_one", [FIST_VB, FIST_VB, [-2, -3.6, 16.4, 7.2]], (a, t) => neFistOne("s", t, !!a.lo), { canvas: true, dom: true });
const neFistPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neFistOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neFistOne("l", t, true)}</g>`;
defSVG("equip/fist_spring", [-2, -21, 16.4, 42], () => neFistPair(0), { dom: true });
defAwake("equip/fist_spring", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => neFistPair(t), { dom: true });
// 伸びた拳 (右向き。原点 = 拳の中心)。ばねはキャンバスの線
defSVG("fx/fist", [-4, -4, 8, 8], `<rect x="-3" y="-3" width="6" height="6" rx="2.2" fill="#c23a4c" stroke="#3a0810" stroke-width=".5"/><path d="M-.6 -2.8V2.8M1.4 -2.6V2.6" stroke="#7a1a26" stroke-width=".4"/><path d="M-2.4 -2.6Q-1 -3.8 .6 -2.8" stroke="#ff8a96" stroke-width=".4" fill="none"/>`, { canvas: true });
defSVG("fx/fist_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.2, "#ffffff", 0.7], [0.6, "#ffd27a", 0.4], [1, "#c23a4c", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (回転砲・ばね仕掛けの拳) ---------- */
// 弾 (3 の大きさ。右向き): 真鍮の弾と光の尾
defSVG("fx/awk_gatshot", [-3, -3, 6, 6], `<path d="M-2.8 0L.4 -.6H1.6Q2.6 0 1.6 .6H.4Z" fill="#ffd27a"/><circle cx="1.6" cy="0" r=".55" fill="#ffffff"/>`, { canvas: true });
// 焼夷弾 (FXB): 橙の炎の玉
defSVG("fx/awk_incend", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#ffd27a", 0.75], [0.7, "#ff6a1a", 0.4], [1, "#c23a4c", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(6, 8, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.2" fill="#ffb347"/>`, 0)}`, { canvas: true });
// 拳圧 (FXB): 白い衝撃の輪
defSVG("fx/awk_fistwave", FXB, () => `<defs>${SV.radBox("c", [[0.45, "#ffffff", 0], [0.75, "#ffe8d0", 0.6], [1, "#c23a4c", 0]])}</defs><circle r="10" fill="url(#$c)"/>
  ${avRing(8, 10.5, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.4 0H1.4" stroke="#ffffff" stroke-width=".7"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (回転砲・ばね仕掛けの拳) ---------- */
const awiBul = (x, y, a, col) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-3 -1H1.6Q3.2 0 1.6 1H-3Z" fill="${col}" stroke="#5a3a10" stroke-width=".4"/>`;
const awiFist = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3.4" y="-3.4" width="6.8" height="6.8" rx="2.4" fill="#c23a4c" stroke="#3a0810" stroke-width=".6"/><path d="M-.6 -3V3M1.6 -2.8V2.8" stroke="#7a1a26" stroke-width=".5"/></g>`;
awi("gun_gatling", 1, `${awiBul(7, 12, 0, "#ffd27a")}<circle cx="16" cy="12" r="4.4" fill="#ff6a1a"/><circle cx="16" cy="12" r="2.2" fill="#ffd84a"/>`);
awi("gun_gatling", 2, `${awiBul(9, 8, 0, "#ffd27a")}${awiBul(9, 16, 0, "#ffd27a")}${awiBul(17, 8, 0, "#ffd27a")}${awiBul(17, 16, 0, "#ffd27a")}`);
awi("gun_gatling", 3, `${[[5, 5], [12, 4], [19, 6], [6, 12], [14, 12], [20, 13], [5, 19], [13, 20], [19, 19]].map(([x, y]) => awiBul(x, y, -15, "#ffd84a")).join("")}`);
awi("fist_spring", 1, `${awiFist(8, 12, 1)}${[0, 1, 2].map(k => `<path d="M${14 + k * 3} ${7 - k}Q${17 + k * 3} 12 ${14 + k * 3} ${17 + k}" stroke="#ffffff" stroke-width="1" fill="none" opacity="${1 - k * 0.25}"/>`).join("")}`);
awi("fist_spring", 2, `<path d="M2 7L6 9L4 11L8 13" stroke="#c9d6e2" stroke-width=".9" fill="none"/><path d="M2 13L6 15L4 17L8 19" stroke="#c9d6e2" stroke-width=".9" fill="none"/>${awiFist(13, 9, 0.8)}${awiFist(17, 16, 0.8)}`);
awi("fist_spring", 3, `<circle cx="12" cy="12" r="10" fill="#ffd27a" opacity=".3"/>${awiFist(12, 12, 1.6)}`);

/* ---------- 鉛玉の壺 (ボム) ----------
   背中の台の玉 equip/lead_ball (土爆弾と同じ台に 2 つ)・はじけた所 fx/lead_burst。段 1 = 真鍮の口金 / 段 2 = 鉛の粒が見える / 段 3 = 金の壺 */
function neLeadBall(p, t){
  let s = `<defs>${SV.rad(p + "j", -1.2, -1.4, 5.2, t === 3 ? [[0, "#fff2c0"], [0.5, "#e0b040"], [1, "#6a4a10"]] : [[0, "#8a96a8"], [0.55, "#4a5468"], [1, "#1c2230"]])}${SV.lin(p + "b", 0, -1, 0, 1, NE_BRASS)}</defs>`;
  s += `<path d="M-2.6 -1.4Q-3.6 1.6 -1.6 3.2H1.6Q3.6 1.6 2.6 -1.4Z" fill="url(#$${p}j)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<rect x="-1.6" y="-2.6" width="3.2" height="1.3" rx=".4" fill="${t >= 1 ? `url(#$${p}b)` : "#6a7488"}" stroke="#0c1018" stroke-width=".25"/>`;
  if (t >= 2) s += [[-1, 0.8], [0.6, 1.6], [1.2, 0.2], [-0.4, 2.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".5" fill="#aab4c4" stroke="#2a3040" stroke-width=".15"/>`).join("");
  if (t === 3) s += avAura(p + "a", 0, 0.6, 4, 4, "#ffd84a", 0.35);
  return s;
}
const neLeadIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neLeadBall(p, t)}</g>`;
defSVG("equip/lead_ball", [-4, -4, 8, 8], () => neLeadBall("p", 0), { canvas: true, dom: true });
defAwake("equip/lead_ball", [[-4, -4, 8, 8], [-4, -4, 8, 8], [-4.6, -4.6, 9.2, 9.2]], (a, t) => neLeadBall("p", t), { canvas: true, dom: true });
defSVG("equip/bomb_lead", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neLeadIn("a", -BOMB_RACK_X, 0) + neLeadIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_lead", AV_RACK_VB, (a, t) => avRack("r", t) + neLeadIn("a", -BOMB_RACK_X, t) + neLeadIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/lead_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.2, "#ffffff", 0.8], [0.55, "#c9d6e2", 0.5], [1, "#4a5468", 0]])}</defs><circle r="9" fill="url(#$g)"/>
  ${avRing(8, 7, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9" fill="#8a96a8"/>`, 0)}`, { canvas: true });

/* ---------- からくり蜘蛛 (ボット) ----------
   equip/bot_spider = 糸巻き (原点 = 中心)・fx/spider = 蜘蛛 (+x が頭。f = 脚の形 0 / 1)。糸はキャンバスの線。段 1 = 真鍮の糸巻き / 段 2 = 赤い目 / 段 3 = 金の糸巻き */
function neSpiderReel(p, t){
  let s = `<defs>${SV.lin(p + "i", 0, -3, 0, 3, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "b", 0, -3, 0, 3, NE_BRASS)}</defs>`;
  s += `<rect x="-3.4" y="-2.6" width="6.8" height="5.2" rx="1" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<rect x="-2" y="-1.8" width="4" height="3.6" rx=".6" fill="${t >= 1 ? `url(#$${p}b)` : "#8a96a8"}" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<path d="M-1.6 -1H1.6M-1.6 0H1.6M-1.6 1H1.6" stroke="#f4efe2" stroke-width=".35"/>`;
  if (t >= 2) s += `<circle cx="2.6" cy="-1.8" r=".55" fill="#ff3a4a"/><circle cx="2.6" cy="1.8" r=".55" fill="#ff3a4a"/>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/bot_spider", [-4.4, -4.4, 8.8, 8.8], () => neSpiderReel("r", 0), { canvas: true, dom: true });
defAwake("equip/bot_spider", [[-4.4, -4.4, 8.8, 8.8], [-4.4, -4.4, 8.8, 8.8], [-5.4, -5.4, 10.8, 10.8]], (a, t) => neSpiderReel("r", t), { canvas: true, dom: true });
defSVG("fx/spider", [-5, -5, 10, 10], (a) => {
  const legs = [-1, 1].map(sd => [0, 1, 2, 3].map(k => { const bx = -1.2 + k * 0.9, sw = ((k + (a.f ? 1 : 0)) & 1 ? 0.7 : -0.7); return `<path d="M${nf(bx)} ${nf(sd * 0.8)}L${nf(bx + sw)} ${nf(sd * 3)}L${nf(bx + sw * 1.6 - 0.4)} ${nf(sd * 4.4)}" stroke="#1c2230" stroke-width=".45" fill="none"/>`; }).join("")).join("");
  return `${legs}<ellipse cx="-1.6" cy="0" rx="2.2" ry="1.8" fill="#3a4258" stroke="#0c1018" stroke-width=".3"/><circle cx="1.4" cy="0" r="1.3" fill="#4a5468" stroke="#0c1018" stroke-width=".3"/>
    <circle cx="2.2" cy="-.5" r=".35" fill="#ff5a5a"/><circle cx="2.2" cy=".5" r=".35" fill="#ff5a5a"/><path d="M-3 -.6L-.6 0L-3 .6" stroke="#c99a45" stroke-width=".3" fill="none"/>`;
}, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (鉛玉の壺・からくり蜘蛛) ---------- */
// 鉛玉 (3 の大きさ)
defSVG("fx/awk_lead", [-3, -3, 6, 6], `<circle r="1.5" fill="#8a96a8" stroke="#2a3040" stroke-width=".3"/><circle cx="-.5" cy="-.5" r=".5" fill="#e8eef4"/>`, { canvas: true });
// 溶けた鉛 (FXB): 白く光るしぶき
defSVG("fx/awk_leadmelt", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#ffe0a0", 0.6], [1, "#8a96a8", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(7, 8.5, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1" fill="#e8eef4"/>`, 0)}`, { canvas: true });
// 毒牙 (FXB): 緑の毒のしぶき
defSVG("fx/awk_venom", FXB, () => `<defs>${SV.radBox("c", [[0, "#f0ffd0", 0.9], [0.45, "#8ee05a", 0.55], [1, "#2a6a1a", 0]])}</defs>
  <circle r="9.5" fill="url(#$c)"/>${avRing(6, 8, (x, y, k, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.1" fill="#b6f07a"/>`, 0)}`, { canvas: true });
// 蜘蛛の巣 (FXB): 白い糸の巣
defSVG("fx/awk_web", FXB, () => `${avRing(8, 10.5, (x, y, k, a) => `<path d="M0 0L${nf(x)} ${nf(y)}" stroke="#f4efe2" stroke-width=".35"/>`, 0)}
  ${[3.5, 6.5, 9.5].map(r => `<polygon points="${avRing(8, r, (x, y) => `${nf(x)},${nf(y)} `, 0)}" fill="none" stroke="#f4efe2" stroke-width=".3"/>`).join("")}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (鉛玉の壺・からくり蜘蛛) ---------- */
const awiLead = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8a96a8" stroke="#2a3040" stroke-width=".5"/>`;
const awiSpider = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[-1, 1].map(sd => [-2, 0, 2].map(k => `<path d="M${k} 0L${k + 1.4} ${sd * 3}L${k + 2} ${sd * 5}" stroke="#1c2230" stroke-width=".8" fill="none"/>`).join("")).join("")}<ellipse cx="-1" cy="0" rx="3" ry="2.4" fill="#3a4258"/><circle cx="2.6" cy="0" r="1.8" fill="#4a5468"/><circle cx="3.6" cy="-.6" r=".5" fill="#ff5a5a"/><circle cx="3.6" cy=".6" r=".5" fill="#ff5a5a"/></g>`;
awi("bomb_lead", 1, `${awiLead(8, 8, 2.4)}<circle cx="14" cy="15" r="6" fill="#ffe0a0" opacity=".7"/><circle cx="14" cy="15" r="3" fill="#ffffff"/>`);
awi("bomb_lead", 2, `<path d="M3 20Q7 8 11 20Q15 10 19 20" stroke="#aab4c4" stroke-width="1" fill="none" stroke-dasharray="1.6 1.2"/>${awiLead(19, 19, 2.2)}`);
awi("bomb_lead", 3, `<ellipse cx="12" cy="5" rx="9" ry="3.4" fill="#4a5468"/>${[[6, 11], [11, 14], [16, 10], [8, 18], [14, 20], [19, 16]].map(([x, y]) => awiLead(x, y, 1.6)).join("")}`);
awi("bot_spider", 1, `${awiSpider(9, 10, 1)}<circle cx="17" cy="17" r="4.4" fill="#8ee05a" opacity=".8"/><circle cx="17" cy="17" r="2" fill="#f0ffd0"/>`);
awi("bot_spider", 2, `${awiSpider(8, 8, 0.8)}${awiSpider(15, 16, 0.8)}`);
awi("bot_spider", 3, `${avRing(8, 10, (x, y) => `<path d="M12 12L${nf(12 + x)} ${nf(12 + y)}" stroke="#f4efe2" stroke-width=".7"/>`, 0)}<polygon points="${avRing(8, 6, (x, y) => `${nf(12 + x)},${nf(12 + y)} `, 0)}" fill="none" stroke="#f4efe2" stroke-width=".6"/>${awiSpider(12, 12, 0.7)}`);

/* ---------- 音叉砲 (機首) ----------
   equip/gun_fork (原点 = スロット、+x が前)。二股の音叉。段 1 = 真鍮の柄 / 段 2 = 2 本目の小さな音叉 / 段 3 = 金の音叉と光 */
const FORK_TIP = 16;
function neForkGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "i", 0, -3.6, 0, 3.6, t === 3 ? NE_GOLD : [[0, "#e8eef4"], [0.5, "#aab4c4"], [1, "#5a6478"]])}${SV.lin(p + "b", 0, -2, 0, 2, NE_BRASS)}${SV.lin(p + "k", 0, -2, 0, 2, NE_IRON)}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-1.6" width="5" height="3.2" rx=".6" fill="url(#$${p}${t >= 1 ? "b" : "k"})" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<path d="M6.4 -.6H8.4V.6H6.4Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<path d="M8.4 -2.8Q8 0 8.4 2.8H9.6V1.6H${FORK_TIP}V.7H9.6V-.7H${FORK_TIP}V-1.6H9.6V-2.8Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  if (t >= 2) s += `<path d="M3 -3.2H5.6M5.6 -3.8V-2.6M5.6 -3.8H7.6M5.6 -2.6H7.6" stroke="#c99a45" stroke-width=".45" fill="none"/><path d="M3 3.2H5.6M5.6 3.8V2.6M5.6 3.8H7.6M5.6 2.6H7.6" stroke="#c99a45" stroke-width=".45" fill="none"/>`;
  if (t === 3) s += avAura(p + "a", FORK_TIP - 3, 0, 4.4, 4, "#fff2c0", 0.35);
  return s;
}
defSVG("equip/gun_fork", [-1, -4.8, 18.4, 9.6], () => neForkGun("f", 0), { canvas: true, dom: true });
defAwake("equip/gun_fork", [[-1, -4.8, 18.4, 9.6], [-1, -4.8, 18.4, 9.6], [-1, -5.6, 20, 11.2]], (a, t) => neForkGun("f", t), { canvas: true, dom: true });
defSVG("fx/fork_flash", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.3, "#ffffff", 0], [0.65, "#fff2c0", 0.5], [1, "#c99a45", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });

/* ---------- シャボン玉 (両翼) ----------
   翼の吹き口 equip/bubble_soap_one (原点 = 付け根、+x が前、-y が外側)。段 1 = 真鍮の輪 / 段 2 = 2 つ目の泡 / 段 3 = 金の吹き口と光 */
function neBubbleOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1, 1, t === 3 ? NE_GOLD : NE_IRON, lo)}${neG(p + "b", -1.4, 1.4, NE_BRASS, lo)}
    ${SV.rad(p + "w", 10.4, -.6, 2.4, [[0, "#ffffff", 0.1], [0.7, "#bff0ff", 0.25], [0.9, "#ff9ae0", 0.6], [1, "#ffffff", 0.8]])}</defs>`;
  s += `<rect x="1.6" y="-.7" width="5.6" height="1.4" rx=".5" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<circle cx="7.8" cy="0" r="1.3" fill="none" stroke="${t >= 1 ? `url(#$${p}b)` : "#8a96a8"}" stroke-width=".5"/>`;
  s += `<circle cx="10.6" cy="0" r="2" fill="url(#$${p}w)" stroke="#ffffff" stroke-width=".15" stroke-opacity=".7"/>`;
  if (t >= 2) s += `<circle cx="12.4" cy="-1.8" r="1.1" fill="url(#$${p}w)" stroke="#ffffff" stroke-width=".12" stroke-opacity=".7"/>`;
  if (t === 3) s += avAura(p + "a", 9, 0, 3.6, 3, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const BUBBLE_VB = [-2, -3.4, 16.4, 6.8];
defSVG("equip/bubble_soap_one", BUBBLE_VB, (a) => neBubbleOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/bubble_soap_one", [BUBBLE_VB, BUBBLE_VB, [-2, -3.8, 16.4, 7.6]], (a, t) => neBubbleOne("s", t, !!a.lo), { canvas: true, dom: true });
const neBubblePair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neBubbleOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neBubbleOne("l", t, true)}</g>`;
defSVG("equip/bubble_soap", [-2, -21, 16.4, 42], () => neBubblePair(0), { dom: true });
defAwake("equip/bubble_soap", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => neBubblePair(t), { dom: true });
// 漂う泡 (半径 1 = 1 ワールド単位で描くので、大きさは描くときに掛ける) と、はじけた輪
defSVG("fx/bubble", [-6, -6, 12, 12], () => `<defs>${SV.rad("w", -1.2, -1.6, 6, [[0, "#ffffff", 0.05], [0.7, "#bff0ff", 0.18], [0.88, "#ff9ae0", 0.45], [1, "#ffffff", 0.75]])}</defs>
  <circle r="5" fill="url(#$w)" stroke="#ffffff" stroke-width=".25" stroke-opacity=".7"/><ellipse cx="-1.8" cy="-2" rx="1.2" ry=".7" fill="#ffffff" opacity=".85" transform="rotate(-35 -1.8 -2)"/>`, { canvas: true });
defSVG("fx/bubble_pop", [-12, -12, 24, 24], () => `${avRing(10, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.4 0H1.4" stroke="${k & 1 ? "#bff0ff" : "#ff9ae0"}" stroke-width=".7"/>`, 0)}
  <circle r="7" fill="none" stroke="#ffffff" stroke-width=".4" stroke-opacity=".6"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (音叉砲) ---------- */
// 倍音 (FXB): 金色の音の輪
defSVG("fx/awk_overtone", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#fff2c0", 0.5], [1, "#c99a45", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><circle r="6" fill="none" stroke="#ffffff" stroke-width=".5"/><circle r="9.5" fill="none" stroke="#fff2c0" stroke-width=".4"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (音叉砲・シャボン玉) ---------- */
const awiFork = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-6 -.8H-2V-3H5V-1.8H-.8V-.6H5V.6H-.8V1.8H5V3H-2V.8H-6Z" fill="#c9d6e2" stroke="#3a4258" stroke-width=".5"/>`;
const awiBub = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bff0ff" fill-opacity=".35" stroke="#ff9ae0" stroke-width=".8"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.4}" r="${r * 0.22}" fill="#ffffff"/>`;
awi("gun_fork", 1, `${awiFork(9, 12, 1)}<circle cx="18" cy="12" r="3.6" fill="#fff2c0"/><circle cx="18" cy="12" r="5.6" fill="none" stroke="#fff2c0" stroke-width=".8"/>`);
awi("gun_fork", 2, `${awiFork(8, 8, 0.8)}${awiFork(14, 16, 0.8)}`);
awi("gun_fork", 3, `${[4, 7, 10].map(r => `<circle cx="12" cy="12" r="${r}" fill="none" stroke="#fff2c0" stroke-width=".8" opacity="${1 - r / 14}"/>`).join("")}${awiFork(12, 12, 0.6)}`);
awi("bubble_soap", 1, `${awiBub(12, 12, 8)}`);
awi("bubble_soap", 2, `${awiBub(7, 9, 3.6)}${awiBub(15, 8, 3.2)}${awiBub(12, 17, 4)}<path d="M10 11L13 10M14 12L13 14" stroke="#ffffff" stroke-width=".7"/>`);
awi("bubble_soap", 3, `${avRing(7, 7.5, (x, y) => awiBub(nf(12 + x), nf(12 + y), 2.4), 0)}`);

/* ---------- 爆竹 (ボム) ----------
   束 equip/cracker_ball (原点 = 束の中心)・はじけた所 fx/crack_burst・鳴っている爆竹 fx/cracker・はじけた火花 fx/crack_pop。段 1 = 金の帯 / 段 2 = 導火線の火 / 段 3 = 金の束と光 */
function neCrackBall(p, t){
  let s = `<defs>${SV.lin(p + "r", -3, 0, 3, 0, [[0, "#ff8a96"], [0.45, "#c23a4c"], [1, "#5a1020"]])}${SV.lin(p + "g", -3, 0, 3, 0, NE_GOLD)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#ffd84a", 0.35);
  s += [-1.8, 0, 1.8].map(x => `<rect x="${nf(x - 0.85)}" y="-2.8" width="1.7" height="5.6" rx=".4" fill="url(#$${p}${t === 3 ? "g" : "r"})" stroke="#2a0810" stroke-width=".25"/>`).join("");
  s += `<rect x="-2.8" y="${t >= 1 ? -0.5 : -0.3}" width="5.6" height="${t >= 1 ? 1 : 0.6}" fill="${t >= 1 ? "#ffd84a" : "#c99a45"}"/>`;
  s += `<path d="M0 -2.8Q.6 -3.8 1.4 -3.6" stroke="#4a3a20" stroke-width=".35" fill="none"/>`;
  if (t >= 2) s += `<circle cx="1.5" cy="-3.6" r=".7" fill="#ffd27a"/><circle cx="1.5" cy="-3.6" r=".3" fill="#ffffff"/>`;
  return s;
}
const neCrackIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neCrackBall(p, t)}</g>`;
defSVG("equip/cracker_ball", [-4, -4.6, 8, 8.6], () => neCrackBall("c", 0), { canvas: true, dom: true });
defAwake("equip/cracker_ball", [[-4, -4.6, 8, 8.6], [-4, -4.6, 8, 8.6], [-5, -5.2, 10, 10.4]], (a, t) => neCrackBall("c", t), { canvas: true, dom: true });
defSVG("equip/bomb_cracker", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neCrackIn("a", -BOMB_RACK_X, 0) + neCrackIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_cracker", AV_RACK_VB, (a, t) => avRack("r", t) + neCrackIn("a", -BOMB_RACK_X, t) + neCrackIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/crack_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.15, "#ffffff", 0.9], [0.5, "#ffd27a", 0.55], [1, "#c23a4c", 0]])}</defs><circle r="9" fill="url(#$g)"/>
  ${avRing(8, 8, (x, y, k, a) => `<rect transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" x="-1" y="-.3" width="2" height=".6" fill="#c23a4c"/>`, 0)}`, { canvas: true });
defSVG("fx/cracker", [-3, -3, 6, 6], `<rect x="-.8" y="-2" width="1.6" height="4" rx=".4" fill="#c23a4c" stroke="#2a0810" stroke-width=".25"/><rect x="-.8" y="-.3" width="1.6" height=".6" fill="#ffd84a"/><circle cx="0" cy="-2.4" r=".6" fill="#ffd27a"/>`, { canvas: true });
defSVG("fx/crack_pop", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, "#ffd27a", 0.6], [1, "#ff6a1a", 0]])}</defs><circle r="6" fill="url(#$g)"/>
  ${avRing(6, 8, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-2 0H2" stroke="#ffd27a" stroke-width=".7"/>`, 15)}`, { canvas: true });

/* ---------- パイプオルガン (ボット) ----------
   equip/bot_organ (原点 = 中心)。並んだパイプ。音の輪はキャンバスの線。段 1 = 真鍮のパイプ / 段 2 = パイプが増える / 段 3 = 金のパイプと光 */
function neOrgan(p, t){
  let s = `<defs>${SV.lin(p + "p", -4, 0, 4, 0, t >= 1 ? (t === 3 ? NE_GOLD : NE_BRASS) : [[0, "#e8eef4"], [0.5, "#aab4c4"], [1, "#5a6478"]])}${SV.lin(p + "i", 0, -2, 0, 2, NE_IRON)}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -1, 5, 5, "#ffd84a", 0.35);
  const pipes = t >= 2 ? [[-3.6, 3], [-2.2, 4.2], [-0.8, 5.2], [0.6, 4.6], [2, 3.6], [3.4, 2.6]] : [[-2.8, 3.2], [-1.2, 4.6], [0.4, 4], [2, 3]];
  s += pipes.map(([x, h]) => `<rect x="${nf(x - 0.6)}" y="${nf(1 - h)}" width="1.2" height="${nf(h)}" rx=".3" fill="url(#$${p}p)" stroke="#0c1018" stroke-width=".22"/><path d="M${nf(x - 0.4)} ${nf(1.6 - h)}H${nf(x + 0.4)}" stroke="#0c1018" stroke-width=".25"/>`).join("");
  s += `<rect x="-4.4" y="1" width="8.8" height="2.6" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/><path d="M-3.4 2.3H3.4" stroke="#c99a45" stroke-width=".35" stroke-dasharray=".6 .5"/>`;
  return s;
}
defSVG("equip/bot_organ", [-5, -5, 10, 9.2], () => neOrgan("o", 0), { canvas: true, dom: true });
defAwake("equip/bot_organ", [[-5, -5, 10, 9.2], [-5, -5, 10, 9.2], [-6, -6.4, 12, 10.6]], (a, t) => neOrgan("o", t), { canvas: true, dom: true });

/* ---------- 覚醒の追加効果の絵 (爆竹・パイプオルガン) ---------- */
// 癇癪玉 (FXB): 大きな赤い火の玉
defSVG("fx/awk_tantrum", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#ffd27a", 0.75], [0.7, "#ff3a4a", 0.45], [1, "#5a1020", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>${avRing(10, 9, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-1.6 0H1.6" stroke="#ffd27a" stroke-width=".7"/>`, 0)}`, { canvas: true });
// 低音 (FXB): 紫の重い波
defSVG("fx/awk_bass", FXB, () => `<defs>${SV.radBox("c", [[0.3, "#ffffff", 0], [0.7, "#c9a0ff", 0.55], [1, "#4a2a8a", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/><circle r="5" fill="none" stroke="#e8d8ff" stroke-width=".6"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (爆竹・パイプオルガン) ---------- */
const awiCrack = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-1.4" y="-3.4" width="2.8" height="6.8" rx=".6" fill="#c23a4c" stroke="#2a0810" stroke-width=".5"/><rect x="-1.4" y="-.5" width="2.8" height="1" fill="#ffd84a"/></g>`;
const awiPipes = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[[-4, 5], [-1.4, 7], [1.2, 6], [3.8, 4.4]].map(([px, h]) => `<rect x="${px - 1}" y="${2 - h}" width="2" height="${h}" rx=".5" fill="#c99a45" stroke="#3a2408" stroke-width=".5"/>`).join("")}<rect x="-5.6" y="2" width="11.2" height="3" rx=".8" fill="#4a5468"/></g>`;
awi("bomb_cracker", 1, `${awiCrack(7, 14, -20)}<circle cx="16" cy="11" r="6" fill="#ff3a4a" opacity=".7"/><circle cx="16" cy="11" r="3" fill="#ffd27a"/>`);
awi("bomb_cracker", 2, `<path d="M4 20L10 13L16 7M10 13L18 17" stroke="#ffd27a" stroke-width="1" fill="none" stroke-dasharray="1.4 1"/>${awiCrack(17, 6, 30)}${awiCrack(19, 17, -30)}`);
awi("bomb_cracker", 3, `${[[5, 6, -20], [12, 4, 10], [19, 7, 30], [7, 15, 15], [15, 14, -25], [12, 20, 0]].map(([x, y, a]) => awiCrack(x, y, a)).join("")}`);
awi("bot_organ", 1, `${awiPipes(9, 13, 1)}<circle cx="18" cy="9" r="4.4" fill="#c9a0ff" opacity=".8"/><circle cx="18" cy="9" r="2" fill="#ffffff"/>`);
awi("bot_organ", 2, `${awiPipes(8, 14, 0.9)}<path d="M14 6Q19 12 14 18" stroke="#e8d8ff" stroke-width="1" fill="none"/><path d="M17 4Q23 12 17 20" stroke="#e8d8ff" stroke-width=".8" fill="none" opacity=".6"/>`);
awi("bot_organ", 3, `${[5, 8, 11].map(r => `<circle cx="12" cy="12" r="${r}" fill="none" stroke="#e8d8ff" stroke-width=".8" opacity="${1 - r / 14}"/>`).join("")}${awiPipes(12, 12, 0.6)}`);

/* ---------- ネオン看板砲 (機首) ----------
   equip/gun_sign (原点 = スロット、+x が前)。筒の先にネオン管の星の看板。押した看板の光はキャンバスの点。段 1 = 真鍮の枠 / 段 2 = 看板が 2 枚 / 段 3 = 金の枠と光 */
const SIGN_TIP = 15;
function neSignGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.2, 0, 2.2, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "f", 0, -4, 0, 4, t >= 1 ? NE_BRASS : [[0, "#5a6478"], [1, "#2a3040"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-1.6" width="6.4" height="3.2" rx=".6" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  if (t >= 2) s += `<rect x="4" y="-3.6" width="3.4" height="2.4" rx=".4" fill="#1a0c2a" stroke="#c99a45" stroke-width=".3"/><path d="M5 -2.4H6.4" stroke="#7df9ff" stroke-width=".5"/>`;
  s += `<rect x="8" y="-3.6" width="${SIGN_TIP - 8}" height="7.2" rx=".8" fill="#1a0c2a" stroke="url(#$${p}f)" stroke-width=".6"/>`;
  s += `<path d="M${nf(SIGN_TIP - 1.4)} 0L${nf(SIGN_TIP - 3.4)} -.8L${nf(SIGN_TIP - 3.6)} -2.6L${nf(SIGN_TIP - 4.8)} -1L${nf(SIGN_TIP - 6.4)} -1.6L${nf(SIGN_TIP - 5.6)} 0L${nf(SIGN_TIP - 6.4)} 1.6L${nf(SIGN_TIP - 4.8)} 1L${nf(SIGN_TIP - 3.6)} 2.6L${nf(SIGN_TIP - 3.4)} .8Z" fill="none" stroke="#ff5ad8" stroke-width=".5"/>`;
  if (t === 3) s += avAura(p + "a", SIGN_TIP - 3.5, 0, 4.4, 4.4, "#ff9ae0", 0.35);
  return s;
}
defSVG("equip/gun_sign", [-1, -4.4, 17.4, 8.8], () => neSignGun("g", 0), { canvas: true, dom: true });
defAwake("equip/gun_sign", [[-1, -4.4, 17.4, 8.8], [-1, -4.4, 17.4, 8.8], [-1, -5.4, 19, 10.8]], (a, t) => neSignGun("g", t), { canvas: true, dom: true });
defSVG("fx/sign_flash", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.4, "#ff9ae0", 0.5], [1, "#a02a8a", 0]])}</defs><circle r="8" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 鋼のヨーヨー (両翼) ----------
   翼の持ち手 equip/yoyo_steel_one (原点 = 付け根、+x が前、-y が外側)・飛んでいるヨーヨー fx/yoyo。糸はキャンバスの線。段 1 = 真鍮の縁 / 段 2 = 刃が付く / 段 3 = 金のヨーヨーと光 */
function neYoyoDisk(p, t){
  let s = `<defs>${SV.rad(p + "d", -.8, -.8, 3.4, t === 3 ? [[0, "#fff2c0"], [0.6, "#e0b040"], [1, "#6a4a10"]] : [[0, "#e8eef4"], [0.6, "#8a96a8"], [1, "#2a3040"]])}</defs>`;
  if (t >= 2) s += avRing(2.9, 6, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M0 -.6L1 0L0 .6Z" fill="#e8eef4" stroke="#2a3040" stroke-width=".12"/>`, 0);
  s += `<circle r="2.6" fill="url(#$${p}d)" stroke="${t >= 1 ? "#c99a45" : "#0c1018"}" stroke-width="${t >= 1 ? ".45" : ".3"}"/><circle r=".8" fill="#2a3040"/><path d="M-1.8 0H1.8" stroke="#0c1018" stroke-width=".25" opacity=".6"/>`;
  return s;
}
function neYoyoOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1, 1, NE_IRON, lo)}</defs>`;
  s += `<rect x="1.6" y="-.7" width="5" height="1.4" rx=".5" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<g transform="translate(9 0) scale(.8)">${neYoyoDisk(p + "y", t)}</g>`;
  if (t === 3) s += avAura(p + "a", 9, 0, 3.4, 3, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const YOYO_VB = [-2, -3.2, 14, 6.4];
defSVG("equip/yoyo_steel_one", YOYO_VB, (a) => neYoyoOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/yoyo_steel_one", [YOYO_VB, [-2, -3.6, 14.4, 7.2], [-2, -3.8, 14.6, 7.6]], (a, t) => neYoyoOne("s", t, !!a.lo), { canvas: true, dom: true });
const neYoyoPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neYoyoOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neYoyoOne("l", t, true)}</g>`;
defSVG("equip/yoyo_steel", [-2, -21, 16.4, 42], () => neYoyoPair(0), { dom: true });
defAwake("equip/yoyo_steel", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => neYoyoPair(t), { dom: true });
defSVG("fx/yoyo", [-4, -4, 8, 8], (a) => neYoyoDisk("f", a.t | 0), { canvas: true });

/* ---------- 覚醒の追加効果の絵 (ネオン看板砲・鋼のヨーヨー) ---------- */
// 点滅 (FXB): 桃色のネオンのきらめき
defSVG("fx/awk_blink", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#ff9ae0", 0.6], [1, "#a02a8a", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(9, 6, (x, y, k, a) => `<path transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" d="M-2 0L0 -.5L2 0L0 .5Z" fill="#ffffff"/>`, 0)}`, { canvas: true });
// 摩擦熱 (FXB): 赤い火の輪
defSVG("fx/awk_friction", FXB, () => `<defs>${SV.radBox("c", [[0.2, "#ffffff", 0.8], [0.55, "#ffb04a", 0.55], [1, "#c23a1a", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><circle r="5.5" fill="none" stroke="#ffd27a" stroke-width=".7" stroke-dasharray="2 1.4"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (ネオン看板砲・鋼のヨーヨー) ---------- */
const awiYoyo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="4" fill="#aab4c4" stroke="#2a3040" stroke-width=".7"/><circle r="1.3" fill="#2a3040"/></g>`;
const awiSign = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-4" width="10" height="8" rx="1" fill="#1a0c2a" stroke="#c99a45" stroke-width=".7"/><path d="M0 -2.6L.8 -.6L2.8 -.6L1.2 .6L1.8 2.6L0 1.4L-1.8 2.6L-1.2 .6L-2.8 -.6L-.8 -.6Z" fill="none" stroke="${c}" stroke-width=".7"/></g>`;
awi("gun_sign", 1, `${awiSign(10, 11, 1.2, "#ff5ad8")}<circle cx="18" cy="6" r="4.4" fill="#ff9ae0" opacity=".8"/><circle cx="18" cy="6" r="2" fill="#ffffff"/>`);
awi("gun_sign", 2, `${awiSign(8, 14, 1, "#ff5ad8")}${awiSign(16, 9, 1, "#7df9ff")}`);
awi("gun_sign", 3, `${awiSign(12, 12, 2, "#ff5ad8")}`);
awi("yoyo_steel", 1, `<path d="M3 4L12 13" stroke="#f4efe2" stroke-width=".6"/>${awiYoyo(13, 14, 1)}<circle cx="13" cy="14" r="7" fill="none" stroke="#ffb04a" stroke-width="1.2" stroke-dasharray="2 1.6"/>`);
awi("yoyo_steel", 2, `<path d="M3 12H18" stroke="#f4efe2" stroke-width=".6"/><path d="M8 8H17M17 8L15 6.4M17 8L15 9.6M16 16H7M7 16L9 14.4M7 16L9 17.6" stroke="#ffd27a" stroke-width=".8" fill="none"/>${awiYoyo(19, 12, 0.8)}`);
awi("yoyo_steel", 3, `<circle cx="12" cy="12" r="8" fill="none" stroke="#f4efe2" stroke-width=".6" stroke-dasharray="1.6 1.2"/>${awiYoyo(20, 12, 0.8)}<circle cx="12" cy="12" r="2" fill="#5a6478"/>`);

/* ---------- ドミノの箱 (ボム) ----------
   箱 equip/domino_ball (原点 = 箱の中心)・はじけた所 fx/domino_burst・倒れる札 fx/domino (原点 = 札の下の端、-y が上)。段 1 = 金の留め金 / 段 2 = 札がのぞく / 段 3 = 金の箱と光 */
function neDominoBox(p, t){
  let s = `<defs>${SV.lin(p + "w", -3, 0, 3, 0, t === 3 ? NE_GOLD : [[0, "#3a2418"], [0.5, "#6a4428"], [1, "#2a160c"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  if (t >= 2) s += [-1.6, -0.4, 0.8].map((x, j) => `<rect x="${nf(x)}" y="${nf(-4 + j * 0.3)}" width="1.1" height="2.6" rx=".25" fill="#f4efe2" stroke="#1a1a1a" stroke-width=".18"/><circle cx="${nf(x + 0.55)}" cy="${nf(-3.3 + j * 0.3)}" r=".22" fill="#1a1a1a"/>`).join("");
  s += `<rect x="-3" y="-2.2" width="6" height="4.6" rx=".6" fill="url(#$${p}w)" stroke="#120804" stroke-width=".3"/>`;
  s += `<rect x="-.7" y="-.4" width="1.4" height="1" rx=".2" fill="${t >= 1 ? "#ffd84a" : "#8a96a8"}" stroke="#120804" stroke-width=".18"/>`;
  s += `<circle cx="-1.8" cy="1.2" r=".3" fill="#f4efe2"/><circle cx="1.8" cy="1.2" r=".3" fill="#f4efe2"/><circle cx="0" cy="1.6" r=".3" fill="#f4efe2"/>`;
  return s;
}
const neDominoIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neDominoBox(p, t)}</g>`;
defSVG("equip/domino_ball", [-4, -4.6, 8, 8.6], () => neDominoBox("d", 0), { canvas: true, dom: true });
defAwake("equip/domino_ball", [[-4, -4.6, 8, 8.6], [-4, -4.6, 8, 8.6], [-5, -5.2, 10, 10.4]], (a, t) => neDominoBox("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_domino", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neDominoIn("a", -BOMB_RACK_X, 0) + neDominoIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_domino", AV_RACK_VB, (a, t) => avRack("r", t) + neDominoIn("a", -BOMB_RACK_X, t) + neDominoIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/domino_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.15, "#ffffff", 0.85], [0.55, "#ffd27a", 0.45], [1, "#6a4428", 0]])}</defs><circle r="9" fill="url(#$g)"/>
  ${avRing(8, 6, (x, y, k, a) => `<rect transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" x="-.6" y="-1.3" width="1.2" height="2.6" rx=".25" fill="#f4efe2" stroke="#1a1a1a" stroke-width=".15"/>`, 0)}`, { canvas: true });
defSVG("fx/domino", [-2, -6, 4, 6.4], `<rect x="-1.2" y="-5.6" width="2.4" height="5.6" rx=".4" fill="#f4efe2" stroke="#1a1a1a" stroke-width=".25"/><path d="M-1 -2.8H1" stroke="#1a1a1a" stroke-width=".2"/><circle cx="0" cy="-4.2" r=".35" fill="#1a1a1a"/><circle cx="-.5" cy="-1.6" r=".3" fill="#1a1a1a"/><circle cx=".5" cy="-1" r=".3" fill="#1a1a1a"/>`, { canvas: true });

/* ---------- 鬼火のランタン (ボット) ----------
   equip/bot_wisp (原点 = 中心)。手さげのランタン。鬼火 fx/wisp (原点 = 炎の中心)。段 1 = 真鍮の枠 / 段 2 = 青い火が二つ / 段 3 = 金の枠と光 */
function neWispLamp(p, t){
  let s = `<defs>${SV.lin(p + "f", -3, 0, 3, 0, t === 3 ? NE_GOLD : t >= 1 ? NE_BRASS : NE_IRON)}${SV.rad(p + "g", 0, .4, 2.6, [[0, "#ffffff"], [0.4, "#9af0ff"], [1, "#2a6a9a", 0.3]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.6, 4.6, "#9af0ff", 0.35);
  s += `<path d="M-1.2 -3.6Q0 -5.2 1.2 -3.6" stroke="url(#$${p}f)" stroke-width=".45" fill="none"/>`;
  s += `<path d="M-2.4 -3.2H2.4L2 -2.4H-2Z" fill="url(#$${p}f)" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<rect x="-1.9" y="-2.4" width="3.8" height="4.6" rx=".4" fill="url(#$${p}g)" stroke="url(#$${p}f)" stroke-width=".4"/>`;
  s += `<path d="M0 -2.4V2.2M-1.9 0H1.9" stroke="url(#$${p}f)" stroke-width=".25" opacity=".7"/>`;
  if (t >= 2) s += `<circle cx="-.7" cy=".8" r=".5" fill="#ffffff"/><circle cx=".7" cy="-.6" r=".5" fill="#ffffff"/>`;
  s += `<path d="M-2.4 2.2H2.4L2 3H-2Z" fill="url(#$${p}f)" stroke="#0c1018" stroke-width=".25"/>`;
  return s;
}
defSVG("equip/bot_wisp", [-5, -5.6, 10, 9.4], () => neWispLamp("w", 0), { canvas: true, dom: true });
defAwake("equip/bot_wisp", [[-5, -5.6, 10, 9.4], [-5, -5.6, 10, 9.4], [-6, -6.4, 12, 11]], (a, t) => neWispLamp("w", t), { canvas: true, dom: true });
defSVG("fx/wisp", [-5, -7, 10, 12], () => `<defs>${SV.rad("g", 0, 1, 4.6, [[0, "#ffffff", 0.95], [0.35, "#9af0ff", 0.75], [1, "#2a6a9a", 0]])}</defs>
  <path d="M0 -6Q2.6 -2 2.8 1.4Q2.6 4.4 0 4.6Q-2.6 4.4 -2.8 1.4Q-2.6 -1 -1 -2.6Q-.4 -1 .4 -1.6Q.6 -3.6 0 -6Z" fill="url(#$g)"/><circle cx="-.9" cy="1.2" r=".5" fill="#0c2a3a"/><circle cx=".9" cy="1.2" r=".5" fill="#0c2a3a"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (ドミノの箱・鬼火のランタン) ---------- */
// 勢い (FXB): 白い札が散る
defSVG("fx/awk_topple", FXB, () => `<defs>${SV.radBox("c", [[0.2, "#ffffff", 0.8], [0.6, "#ffd27a", 0.45], [1, "#6a4428", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(7, 5, (x, y, k, a) => `<rect transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 30)})" x="-.7" y="-1.4" width="1.4" height="2.8" rx=".3" fill="#f4efe2" stroke="#1a1a1a" stroke-width=".15"/>`, 0)}`, { canvas: true });
// 狐火 (FXB): 青白い火の玉
defSVG("fx/awk_foxfire", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.35, "#9af0ff", 0.65], [0.75, "#3a8ac8", 0.35], [1, "#0c2a4a", 0]])}</defs>
  <circle r="10" fill="url(#$c)"/>`, { canvas: true });
// 百鬼夜行の飛ぶ鬼火 (+x が進む向き)
defSVG("fx/awk_wispfly", [-6, -3, 9, 6], () => `<defs>${SV.lin("t", -6, 0, 2, 0, [[0, "#2a6a9a", 0], [1, "#9af0ff", 0.8]])}</defs>
  <path d="M-6 0Q-2 -2.4 1 -1.6Q2.6 0 1 1.6Q-2 2.4 -6 0Z" fill="url(#$t)"/><circle cx=".6" cy="0" r="1.4" fill="#ffffff"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (ドミノの箱・鬼火のランタン) ---------- */
const awiDomino = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-1.8" y="-4" width="3.6" height="8" rx=".6" fill="#f4efe2" stroke="#1a1a1a" stroke-width=".5"/><path d="M-1.4 0H1.4" stroke="#1a1a1a" stroke-width=".4"/><circle cx="0" cy="-2" r=".6" fill="#1a1a1a"/><circle cx="0" cy="2" r=".6" fill="#1a1a1a"/></g>`;
const awiWisp = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -6Q3 -2 3 1.5Q3 4.6 0 4.6Q-3 4.6 -3 1.5Q-3 -1 -1 -2.6Q0 -1 .4 -1.8Z" fill="#9af0ff"/><circle cx="0" cy="1.4" r="1.6" fill="#ffffff"/></g>`;
awi("bomb_domino", 1, `${awiDomino(6, 14, 0)}${awiDomino(11, 14, 25)}${awiDomino(17, 16, 60)}<circle cx="19" cy="9" r="4" fill="#ffd27a" opacity=".7"/>`);
awi("bomb_domino", 2, `${awiDomino(8, 8, 20)}${awiDomino(14, 8, 45)}${awiDomino(8, 17, 20)}${awiDomino(14, 17, 45)}`);
awi("bomb_domino", 3, `${[0, 1, 2, 3, 4].map(j => awiDomino(4 + j * 4, 13, j * 18)).join("")}`);
awi("bot_wisp", 1, `${awiWisp(9, 13, 1.1)}<circle cx="17" cy="9" r="4.6" fill="#3a8ac8" opacity=".6"/><circle cx="17" cy="9" r="2.2" fill="#ffffff"/>`);
awi("bot_wisp", 2, `${awiWisp(8, 12, 0.9)}${awiWisp(16, 12, 0.9)}`);
awi("bot_wisp", 3, `${avRing(8, 6, (x, y) => awiWisp(nf(12 + x), nf(12 + y), 0.45), 0)}`);

/* ---------- レールガン (機首) ----------
   equip/gun_rail (原点 = スロット、+x が前)。2 本のレールのあいだに青い光。線の光はキャンバスの線。段 1 = 真鍮のコイル / 段 2 = レールが 2 組 / 段 3 = 金のレールと光 */
const RAIL_TIP = 17;
function neRailGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.2, 0, 2.2, t === 3 ? NE_GOLD : NE_IRON)}${SV.lin(p + "c", 0, -3, 0, 3, t >= 1 ? NE_BRASS : [[0, "#5a6478"], [1, "#2a3040"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-1.8" width="5" height="3.6" rx=".6" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<path d="M6.6 0H${RAIL_TIP - .6}" stroke="#7df9ff" stroke-width=".9" opacity=".75"/>`;
  s += `<rect x="6" y="-2.6" width="${RAIL_TIP - 6}" height="1.1" rx=".3" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".25"/><rect x="6" y="1.5" width="${RAIL_TIP - 6}" height="1.1" rx=".3" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".25"/>`;
  if (t >= 2) s += `<rect x="9" y="-3.8" width="${RAIL_TIP - 10}" height=".8" rx=".3" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".2"/><rect x="9" y="3" width="${RAIL_TIP - 10}" height=".8" rx=".3" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".2"/>`;
  for (let j = 0; j < 3; j++) s += `<rect x="${nf(7.4 + j * 3)}" y="-3" width="1.2" height="6" rx=".4" fill="url(#$${p}c)" stroke="#0c1018" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", RAIL_TIP - 3, 0, 5, 3.6, "#9af4ff", 0.35);
  return s;
}
defSVG("equip/gun_rail", [-1, -3.4, 19.4, 6.8], () => neRailGun("g", 0), { canvas: true, dom: true });
defAwake("equip/gun_rail", [[-1, -3.4, 19.4, 6.8], [-1, -4.2, 19.4, 8.4], [-1, -4.6, 20, 9.2]], (a, t) => neRailGun("g", t), { canvas: true, dom: true });
defSVG("fx/rail_flash", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, "#7df9ff", 0.55], [1, "#1a5aa0", 0]])}</defs><circle r="8" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 鋼の投網 (両翼) ----------
   翼の筒 equip/net_iron_one (原点 = 付け根、+x が前、-y が外側)。飛んでいる網と削った跡はキャンバスの線。段 1 = 真鍮の口 / 段 2 = 網が 2 重 / 段 3 = 金の網と光 */
function neNetOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1.2, 1.2, t === 3 ? NE_GOLD : NE_IRON, lo)}</defs>`;
  s += `<rect x="1.6" y="-1.2" width="7" height="2.4" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<path d="M8.6 -1.6L11.8 -2.6V2.6L8.6 1.6Z" fill="${t >= 1 ? "#c99a45" : "#5a6478"}" stroke="#0c1018" stroke-width=".3"/>`;
  const col = t === 3 ? "#ffd84a" : "#c9d6e2";
  s += `<path d="M9.6 -2.2L11.6 2.2M10.6 -2.4L9.6 2M11.6 -2.2L9.8 2.4" stroke="${col}" stroke-width=".25" fill="none"/>`;
  if (t >= 2) s += `<path d="M4 -1.2V1.2M6 -1.2V1.2" stroke="${col}" stroke-width=".3"/>`;
  if (t === 3) s += avAura(p + "a", 10.6, 0, 3.2, 3.4, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const NET_VB = [-2, -3.2, 14.4, 6.4];
defSVG("equip/net_iron_one", NET_VB, (a) => neNetOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/net_iron_one", [NET_VB, NET_VB, [-2, -3.8, 14.8, 7.6]], (a, t) => neNetOne("s", t, !!a.lo), { canvas: true, dom: true });
const neNetPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neNetOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neNetOne("l", t, true)}</g>`;
defSVG("equip/net_iron", [-2, -21, 16.4, 42], () => neNetPair(0), { dom: true });
defAwake("equip/net_iron", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => neNetPair(t), { dom: true });
defSVG("fx/net", [-6, -6, 12, 12], () => `<path d="M-5 -5L5 5M-5 5L5 -5M-5 0H5M0 -5V5" stroke="#c9d6e2" stroke-width=".7"/><rect x="-5" y="-5" width="10" height="10" fill="none" stroke="#e8eef4" stroke-width=".9"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (レールガン・鋼の投網) ---------- */
// 焼け溝 (FXB): 青白い火花
defSVG("fx/awk_groove", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#7df9ff", 0.6], [1, "#1a5aa0", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-7 0H7" stroke="#ffffff" stroke-width="1.2" opacity=".8"/>`, { canvas: true });
// 網の目 (FXB): 白い網目のはじけ
defSVG("fx/awk_knot", FXB, () => `<defs>${SV.radBox("c", [[0.2, "#ffffff", 0.8], [0.55, "#c9d6e2", 0.5], [1, "#5a6478", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-5 -5L5 5M-5 5L5 -5M-6 0H6M0 -6V6" stroke="#ffffff" stroke-width=".6" opacity=".85"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (レールガン・鋼の投網) ---------- */
const awiRail = (y, c) => `<path d="M3 ${y - 1.6}H21M3 ${y + 1.6}H21" stroke="#8a96a8" stroke-width="1"/><path d="M3 ${y}H21" stroke="${c}" stroke-width="1.2"/>`;
const awiNet = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-5 -5L5 5M-5 5L5 -5M-5 0H5M0 -5V5" stroke="${c}" stroke-width=".7"/><rect x="-5" y="-5" width="10" height="10" fill="none" stroke="${c}" stroke-width=".9"/></g>`;
awi("gun_rail", 1, `${awiRail(12, "#7df9ff")}<circle cx="9" cy="12" r="3.4" fill="#9af4ff" opacity=".8"/><circle cx="16" cy="12" r="2.4" fill="#ffffff" opacity=".8"/>`);
awi("gun_rail", 2, `${awiRail(8, "#7df9ff")}${awiRail(16, "#7df9ff")}`);
awi("gun_rail", 3, `<circle cx="14" cy="12" r="7" fill="#5a3a20" stroke="#2a1a10" stroke-width=".7"/><path d="M1 12H23" stroke="#ffffff" stroke-width="3"/><path d="M1 12H23" stroke="#7df9ff" stroke-width="1.4"/>`);
awi("net_iron", 1, `${awiNet(12, 12, 1.4, "#c9d6e2")}<circle cx="17" cy="7" r="3.4" fill="#ffffff" opacity=".8"/>`);
awi("net_iron", 2, `${awiNet(9, 12, 1, "#c9d6e2")}${awiNet(16, 12, 1, "#e8eef4")}`);
awi("net_iron", 3, `${awiNet(12, 12, 2, "#ffd84a")}`);

/* ---------- 鉄の錨 (ボム) ----------
   台の玉 equip/anchor_ball (原点 = 玉の中心)・はじけた所 fx/anchor_burst・沈む錨 fx/anchor (原点 = 錨の中心、+x が沈む向き)。段 1 = 真鍮の輪 / 段 2 = 鎖が巻く / 段 3 = 金の錨と光 */
function neAnchorShape(p, t){
  const f = t === 3 ? "#e0b040" : "#5a6478", st = t === 3 ? "#6a4a10" : "#0c1018";
  return `<path d="M0 -3.4V2.6M-1.6 -1.6H1.6" stroke="${f}" stroke-width=".9" stroke-linecap="round"/><circle cx="0" cy="-3.8" r=".8" fill="none" stroke="${t >= 1 ? "#c99a45" : f}" stroke-width=".5"/>
    <path d="M-2.8 .6Q-2.4 3.4 0 3.4Q2.4 3.4 2.8 .6" fill="none" stroke="${f}" stroke-width=".9" stroke-linecap="round"/><path d="M-3.4 .2L-2.6 1.2L-2 .2ZM3.4 .2L2.6 1.2L2 .2Z" fill="${f}" stroke="${st}" stroke-width=".15"/>`;
}
function neAnchorBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.8, -.8, 3.4, [[0, "#8a96a8"], [0.6, "#3a4458"], [1, "#12161e"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#0c1018" stroke-width=".3"/>`;
  if (t >= 2) s += `<path d="M-3 -.6Q0 .6 3 -.6M-3 .8Q0 2 3 .8" stroke="#c9d6e2" stroke-width=".35" fill="none" stroke-dasharray=".6 .4"/>`;
  s += `<g transform="scale(.62)">${neAnchorShape(p, t)}</g>`;
  return s;
}
const neAnchorIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neAnchorBall(p, t)}</g>`;
defSVG("equip/anchor_ball", [-4, -4, 8, 8], () => neAnchorBall("d", 0), { canvas: true, dom: true });
defAwake("equip/anchor_ball", [[-4, -4, 8, 8], [-4, -4, 8, 8], [-5, -5, 10, 10]], (a, t) => neAnchorBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_anchor", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neAnchorIn("a", -BOMB_RACK_X, 0) + neAnchorIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_anchor", AV_RACK_VB, (a, t) => avRack("r", t) + neAnchorIn("a", -BOMB_RACK_X, t) + neAnchorIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/anchor_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.15, "#ffffff", 0.85], [0.55, "#c9d6e2", 0.45], [1, "#3a4458", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });
defSVG("fx/anchor", [-5, -5, 10, 10], (a) => `<g transform="rotate(-90)">${neAnchorShape("f", a.t | 0)}</g>`, { canvas: true });

/* ---------- ネオンクラゲ (ボット) ----------
   equip/bot_jelly (原点 = かさの中心)。桃色に光るかさ。触手はキャンバスの線。段 1 = 真鍮の輪 / 段 2 = かさに水玉 / 段 3 = 金の縁と光 */
function neJelly(p, t){
  let s = `<defs>${SV.rad(p + "g", 0, -.6, 3.6, [[0, "#ffffff", 0.95], [0.45, "#ff9ae0", 0.8], [1, "#a02a8a", 0.55]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -.4, 4.6, 4.2, "#ffd84a", 0.35);
  s += `<path d="M-3.4 1Q-3.4 -3.6 0 -3.6Q3.4 -3.6 3.4 1Q2.6 .4 1.7 1Q.8 .4 0 1Q-.8 .4 -1.7 1Q-2.6 .4 -3.4 1Z" fill="url(#$${p}g)" stroke="${t === 3 ? "#e0b040" : t >= 1 ? "#c99a45" : "#ff5ad8"}" stroke-width=".35"/>`;
  if (t >= 2) s += `<circle cx="-1.4" cy="-1.6" r=".45" fill="#ffffff"/><circle cx=".6" cy="-2.4" r=".35" fill="#ffffff"/><circle cx="1.6" cy="-.8" r=".4" fill="#ffffff"/>`;
  s += `<circle cx="-.9" cy="-.6" r=".35" fill="#3a0c2a"/><circle cx=".9" cy="-.6" r=".35" fill="#3a0c2a"/>`;
  return s;
}
defSVG("equip/bot_jelly", [-4.4, -4.4, 8.8, 6.4], () => neJelly("j", 0), { canvas: true, dom: true });
defAwake("equip/bot_jelly", [[-4.4, -4.4, 8.8, 6.4], [-4.4, -4.4, 8.8, 6.4], [-5.4, -5.2, 10.8, 8]], (a, t) => neJelly("j", t), { canvas: true, dom: true });

/* ---------- 覚醒の追加効果の絵 (鉄の錨・ネオンクラゲ) ---------- */
// 錨鎖 (FXB): 鉄の鎖のはじけ
defSVG("fx/awk_sinkpop", FXB, () => `<defs>${SV.radBox("c", [[0.2, "#ffffff", 0.8], [0.6, "#c9d6e2", 0.45], [1, "#3a4458", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(6, 6, (x, y, k, a) => `<ellipse transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a)})" rx="1.4" ry=".8" fill="none" stroke="#e8eef4" stroke-width=".4"/>`, 0)}`, { canvas: true });
// しびれ (FXB): 桃色の電気
defSVG("fx/awk_sting", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#ff9ae0", 0.6], [1, "#a02a8a", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-6 -2L-2 0L-3 2L3 -1L2 1L6 -1" fill="none" stroke="#ffffff" stroke-width=".7"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (鉄の錨・ネオンクラゲ) ---------- */
const awiAnchor = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${neAnchorShape("i", 0)}</g>`;
const awiJelly = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 1Q-4 -4 0 -4Q4 -4 4 1Z" fill="#ff9ae0"/><path d="M-2.4 1V5M0 1V6M2.4 1V5" stroke="#ff5ad8" stroke-width=".8" fill="none"/></g>`;
awi("bomb_anchor", 1, `<path d="M12 2V12" stroke="#8a96a8" stroke-width="1"/>${awiAnchor(12, 14, 1.4)}<circle cx="18" cy="8" r="3.6" fill="#e8eef4" opacity=".7"/>`);
awi("bomb_anchor", 2, `${awiAnchor(8, 12, 1.2)}${awiAnchor(16, 12, 1.2)}`);
awi("bomb_anchor", 3, `${awiAnchor(12, 12, 2.4)}`);
awi("bot_jelly", 1, `${awiJelly(10, 10, 1.3)}<circle cx="17" cy="17" r="4" fill="#ff9ae0" opacity=".7"/><circle cx="17" cy="17" r="1.8" fill="#ffffff"/>`);
awi("bot_jelly", 2, `${awiJelly(12, 9, 1.4)}<path d="M5 11L3 19M19 11L21 19" stroke="#ff5ad8" stroke-width="1"/>`);
awi("bot_jelly", 3, `${awiJelly(12, 10, 1.4)}${avRing(9, 8, (x, y, k, a) => `<path transform="translate(${nf(12 + x * 0.5)} ${nf(12 + y * 0.5)}) rotate(${nf(a)})" d="M0 0H4" stroke="#ff5ad8" stroke-width=".7"/>`, 0)}`);
/* ---------- 枝分かれ砲 (機首) ----------
   equip/gun_twig (原点 = スロット、+x が前)。銅の筒の先が 3 つに分かれ、緑の光。枝はキャンバスの線。段 1 = 真鍮の輪 / 段 2 = 先が 5 つに / 段 3 = 金の枝と光 */
const TWIG_TIP = 15;
function neTwigGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.2, 0, 2.2, t === 3 ? NE_GOLD : [[0, "#e0a070"], [0.5, "#a35a2c"], [1, "#4a2410"]])}${SV.rad(p + "g", 0, 0, 3, [[0, "#ffffff"], [0.5, "#9cff8a"], [1, "#2a8a3a"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-1.7" width="6.4" height="3.4" rx="1.2" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  if (t >= 1) s += `<rect x="4.6" y="-2.1" width="1.1" height="4.2" rx=".4" fill="#c99a45" stroke="#3a2408" stroke-width=".2"/>`;
  const br = t >= 2 ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.4, 0, 0.4];
  for (const a of br){
    const ex = 8 + Math.cos(a) * (TWIG_TIP - 8), ey = Math.sin(a) * (TWIG_TIP - 8) * 1.3;
    s += `<path d="M7.6 0Q${nf(10)} ${nf(ey * 0.2)} ${nf(ex)} ${nf(ey)}" stroke="url(#$${p}k)" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="${nf(ex)}" cy="${nf(ey)}" r=".8" fill="url(#$${p}g)"/>`;
  }
  if (t === 3) s += avAura(p + "a", TWIG_TIP - 3, 0, 5, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_twig", [-1, -5, 18, 10], () => neTwigGun("g", 0), { canvas: true, dom: true });
defAwake("equip/gun_twig", [[-1, -5, 18, 10], [-1, -6.4, 18, 12.8], [-1, -6.8, 19, 13.6]], (a, t) => neTwigGun("g", t), { canvas: true, dom: true });
defSVG("fx/twig_tip", [-6, -6, 12, 12], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, "#9cff8a", 0.6], [1, "#2a8a3a", 0]])}</defs><circle r="5" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 縫い針 (両翼) ----------
   翼の針刺し equip/pin_sew_one (原点 = 付け根、+x が前、-y が外側)。刺さった針は fx/pin (+x が針先)。段 1 = 真鍮の指ぬき / 段 2 = 針が 2 列 / 段 3 = 金の針と光 */
function nePinOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1.4, 1.4, [[0, "#ff9ab0"], [0.5, "#c23a4c"], [1, "#5a1020"]], lo)}</defs>`;
  s += `<ellipse cx="5.6" cy="0" rx="3.8" ry="1.9" fill="url(#$${p}i)" stroke="#2a0810" stroke-width=".3"/>`;
  const col = t === 3 ? "#ffd84a" : "#e8eef4", rows = t >= 2 ? [-0.8, 0.8] : [0];
  for (const y of rows) for (let j = 0; j < 3; j++) s += `<path d="M${nf(4 + j * 1.6)} ${nf(y)}L${nf(9.6 + j * 1.4)} ${nf(y - 0.4 + j * 0.2)}" stroke="${col}" stroke-width=".3"/>`;
  if (t >= 1) s += `<rect x="2" y="-1.3" width="1.4" height="2.6" rx=".5" fill="#c99a45" stroke="#3a2408" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", 10, 0, 3.2, 2.8, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const PIN_VB = [-2, -2.6, 15.6, 5.2];
defSVG("equip/pin_sew_one", PIN_VB, (a) => nePinOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/pin_sew_one", [PIN_VB, PIN_VB, [-2, -3.4, 16, 6.8]], (a, t) => nePinOne("s", t, !!a.lo), { canvas: true, dom: true });
const nePinPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${nePinOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${nePinOne("l", t, true)}</g>`;
defSVG("equip/pin_sew", [-2, -21, 16.4, 42], () => nePinPair(0), { dom: true });
defAwake("equip/pin_sew", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => nePinPair(t), { dom: true });
defSVG("fx/pin", [-6, -2, 12, 4], () => `<defs>${SV.lin("n", 0, -0.6, 0, 0.6, [[0, "#ffffff"], [1, "#8a96a8"]])}</defs><path d="M-5 -.5L5 0L-5 .5Z" fill="url(#$n)" stroke="#2a3040" stroke-width=".15"/><ellipse cx="-4.2" cy="0" rx=".8" ry=".35" fill="none" stroke="#2a3040" stroke-width=".25"/><path d="M-5 0Q-6 -1 -5.6 -1.6" stroke="#ff7a9a" stroke-width=".35" fill="none"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (枝分かれ砲・縫い針) ---------- */
// 枝咲き (FXB): 緑の花びらがひらく
defSVG("fx/awk_bloom", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#9cff8a", 0.6], [1, "#2a8a3a", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(5, 5, (x, y) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx="2.4" ry="2.4" fill="#d8ffc8" opacity=".7"/>`, -90)}`, { canvas: true });
// 縫い止め (FXB): 赤い糸の十字のはじけ
defSVG("fx/awk_stitch", FXB, () => `<defs>${SV.radBox("c", [[0.15, "#ffffff", 0.85], [0.55, "#ff7a9a", 0.5], [1, "#5a1020", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-6 -6L6 6M-6 6L6 -6" stroke="#ffffff" stroke-width=".8" stroke-dasharray="1.6 1" opacity=".9"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (枝分かれ砲・縫い針) ---------- */
const awiTwig = (n, c) => `<path d="M3 12H10${n >= 3 ? "M10 12H20" : ""}M10 12L19 5M10 12L19 19" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`;
const awiPin = (x, y, a, c) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-7 -.7L7 0L-7 .7Z" fill="${c}" stroke="#2a3040" stroke-width=".3"/>`;
awi("gun_twig", 1, `${awiTwig(2, "#7ac86a")}<circle cx="19" cy="5" r="3.2" fill="#d8ffc8" opacity=".85"/><circle cx="19" cy="19" r="3.2" fill="#d8ffc8" opacity=".85"/>`);
awi("gun_twig", 2, `${awiTwig(3, "#7ac86a")}`);
awi("gun_twig", 3, `<path d="M3 21L12 12L12 3M12 12L21 3M12 12L21 21M7 16L3 12M16 8L20 12" stroke="#ffd84a" stroke-width="2" stroke-linecap="round" fill="none"/>`);
awi("pin_sew", 1, `${awiPin(8, 8, 30, "#e8eef4")}${awiPin(16, 16, 30, "#e8eef4")}<path d="M8 8Q14 6 16 16" stroke="#ff7a9a" stroke-width="1" fill="none"/>`);
awi("pin_sew", 2, `${awiPin(10, 12, 0, "#e8eef4")}${awiPin(16, 12, 0, "#c9d6e2")}`);
awi("pin_sew", 3, `${[-40, -20, 0, 20, 40].map(a => awiPin(12, 12, a, "#ffd84a")).join("")}`);

/* ---------- 霧の渦玉 (ボム) ----------
   台の玉 equip/vortex_ball (原点 = 玉の中心。硝子の玉の中に青緑の霧の渦)・はじけた所 fx/vortex_burst・縮んでいく渦の輪 fx/vortex_ring (原点 = 中心・半径 16)。
   段 1 = 真鍮の帯 / 段 2 = 渦が二重 / 段 3 = 金の帯と光 */
function neVortexBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.8, -.9, 3.4, [[0, "#e8fff8", 0.95], [0.5, "#5fc9b4", 0.8], [1, "#12403a", 0.9]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#0c2a26" stroke-width=".3"/>`;
  s += `<path d="M0 0Q1.6 -.2 1.4 -1.4Q1 -2.4 -.4 -2.2Q-2.2 -1.8 -2.2 .2Q-2 2.2 .2 2.3Q2.4 2.2 2.6 .4" fill="none" stroke="#ffffff" stroke-width=".35" stroke-linecap="round" opacity=".85"/>`;
  if (t >= 2) s += `<path d="M0 0Q-.8 .4 -.6 1Q-.2 1.4 .6 1Q1.2 .4 1 -.4" fill="none" stroke="#c9fff2" stroke-width=".3" stroke-linecap="round"/>`;
  if (t >= 1) s += `<path d="M-3 -.4H3" stroke="${t === 3 ? "#e0b040" : "#c99a45"}" stroke-width=".55"/>`;
  s += `<ellipse cx="-1.1" cy="-1.5" rx=".7" ry=".4" fill="#ffffff" opacity=".7"/>`;
  return s;
}
const neVortexIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neVortexBall(p, t)}</g>`;
defSVG("equip/vortex_ball", [-4, -4, 8, 8], () => neVortexBall("d", 0), { canvas: true, dom: true });
defAwake("equip/vortex_ball", [[-4, -4, 8, 8], [-4, -4, 8, 8], [-5, -5, 10, 10]], (a, t) => neVortexBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_vortex", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neVortexIn("a", -BOMB_RACK_X, 0) + neVortexIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_vortex", AV_RACK_VB, (a, t) => avRack("r", t) + neVortexIn("a", -BOMB_RACK_X, t) + neVortexIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/vortex_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.15, "#ffffff", 0.85], [0.55, "#5fc9b4", 0.45], [1, "#12403a", 0]])}</defs><circle r="9" fill="url(#$g)"/>`, { canvas: true });
// 渦の輪: 4 本の腕が巻きこむ (半径 16)
defSVG("fx/vortex_ring", [-18, -18, 36, 36], () => {
  let s = "";
  for (let j = 0; j < 4; j++) s += `<path transform="rotate(${j * 90})" d="M16 0Q14 9 6 13Q0 15 -4 13" fill="none" stroke="#9ff0dc" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>`;
  return s + `<circle r="15" fill="none" stroke="#5fc9b4" stroke-width=".6" opacity=".6"/>`;
}, { canvas: true });

/* ---------- 鏡の人形 (ボット) ----------
   equip/bot_mirror (原点 = 人形の中心)。手鏡を持った陶器の人形。段 1 = 真鍮の額 / 段 2 = 鏡が 2 枚 / 段 3 = 金の額と光 */
function neMirrorDoll(p, t){
  let s = `<defs>${SV.lin(p + "m", 0, -1, 0, 1, [[0, "#ffffff"], [0.5, "#b8d8f0"], [1, "#6a8aa8"]])}${SV.rad(p + "f", -.3, -2.6, 1.6, [[0, "#fff4ec"], [1, "#d8b8a8"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -.4, 4.6, 4.6, "#ffd84a", 0.35);
  s += `<path d="M-1.6 3.4L-1 -.6H1L1.6 3.4Z" fill="#3a4458" stroke="#12161e" stroke-width=".25"/>`;
  s += `<circle cx="0" cy="-1.9" r="1.4" fill="url(#$${p}f)" stroke="#5a3a2a" stroke-width=".2"/><path d="M-1.4 -2.2Q0 -3.9 1.4 -2.2Q.6 -2.9 0 -2.7Q-.6 -2.9 -1.4 -2.2Z" fill="#2a1a2a"/>`;
  s += `<circle cx="-.45" cy="-1.8" r=".18" fill="#1a1a2a"/><circle cx=".45" cy="-1.8" r=".18" fill="#1a1a2a"/>`;
  const fr = t === 3 ? "#e0b040" : t >= 1 ? "#c99a45" : "#8a96a8";
  s += `<ellipse cx="2.6" cy=".2" rx="1.2" ry="1.6" fill="url(#$${p}m)" stroke="${fr}" stroke-width=".4"/><path d="M1.6 .8L1 1.6" stroke="${fr}" stroke-width=".4"/>`;
  if (t >= 2) s += `<ellipse cx="-2.6" cy=".2" rx="1.2" ry="1.6" fill="url(#$${p}m)" stroke="${fr}" stroke-width=".4"/><path d="M-1.6 .8L-1 1.6" stroke="${fr}" stroke-width=".4"/>`;
  return s;
}
defSVG("equip/bot_mirror", [-4.4, -4.4, 8.8, 8.4], () => neMirrorDoll("m", 0), { canvas: true, dom: true });
defAwake("equip/bot_mirror", [[-4.4, -4.4, 8.8, 8.4], [-4.4, -4.4, 8.8, 8.4], [-5.4, -5.4, 10.8, 10.4]], (a, t) => neMirrorDoll("m", t), { canvas: true, dom: true });
// 叩いた所に光るひし形の鏡のかけら
defSVG("fx/mirror_flash", [-6, -6, 12, 12], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.5, "#b8d8f0", 0.55], [1, "#6a8aa8", 0]])}</defs><circle r="5.5" fill="url(#$g)"/><path d="M0 -4L2.4 0L0 4L-2.4 0Z" fill="#ffffff" opacity=".85"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (霧の渦玉・鏡の人形) ---------- */
// 渦の芯 (FXB): 中心で巻きこんではじける霧
defSVG("fx/awk_swirl", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.45, "#5fc9b4", 0.6], [1, "#12403a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(3, 0, (x, y, k, a) => `<path transform="rotate(${nf(a)})" d="M2 0Q8 1 10 6" fill="none" stroke="#e8fff8" stroke-width=".8" stroke-linecap="round"/>`, 0)}`, { canvas: true });
// 合わせ鏡・鏡の間 (FXB): 青白い鏡の光
defSVG("fx/awk_mirror", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#b8d8f0", 0.6], [1, "#3a5a78", 0]])}</defs>
  <circle r="11" fill="url(#$c)"/><path d="M0 -9L5 0L0 9L-5 0Z" fill="none" stroke="#ffffff" stroke-width=".7"/><path d="M0 -5L2.6 0L0 5L-2.6 0Z" fill="#ffffff" opacity=".6"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (霧の渦玉・鏡の人形) ---------- */
const awiSwirl = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q2 -.2 1.8 -1.8Q1.2 -3 -.6 -2.8Q-2.8 -2.2 -2.8 .2Q-2.6 2.8 .2 3Q3 2.8 3.4 .4" fill="none" stroke="${c}" stroke-width=".8" stroke-linecap="round"/></g>`;
const awiDoll = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-1.9" r="1.4" fill="#fff4ec"/><path d="M-1.6 3.4L-1 -.6H1L1.6 3.4Z" fill="#3a4458"/></g>`;
const awiGlass = (x, y, s) => `<ellipse cx="${x}" cy="${y}" rx="${1.2 * s}" ry="${1.6 * s}" fill="#b8d8f0" stroke="#c99a45" stroke-width=".6"/>`;
awi("bomb_vortex", 1, `${awiSwirl(12, 12, 2.4, "#5fc9b4")}<circle cx="12" cy="12" r="3.2" fill="#e8fff8"/>`);
awi("bomb_vortex", 2, `${awiSwirl(12, 12, 2.6, "#5fc9b4")}${awiSwirl(12, 12, 1.3, "#c9fff2")}`);
awi("bomb_vortex", 3, `${awiSwirl(12, 12, 3.2, "#ffd84a")}${awiSwirl(12, 12, 1.8, "#5fc9b4")}`);
awi("bot_mirror", 1, `${awiDoll(8, 13, 1.6)}${awiGlass(17, 9, 2)}<path d="M17 9L21 3" stroke="#ffffff" stroke-width="1"/>`);
awi("bot_mirror", 2, `${awiGlass(6, 12, 1.8)}${awiGlass(18, 12, 1.8)}${awiGlass(12, 5, 1.8)}${awiGlass(12, 19, 1.8)}`);
awi("bot_mirror", 3, `${avRing(6, 8, (x, y) => awiGlass(nf(12 + x), nf(12 + y), 1.3), 0)}${awiDoll(12, 13, 1.3)}`);

/* ---------- 二重螺旋砲 (機首) ----------
   equip/gun_helix (原点 = スロット、+x が前)。真鍮の筒に 2 本の溝 (緋と青緑) がねじれて巻き、先に光の玉。飛ぶ弾は fx/helix_bead。
   段 1 = 鋳鉄の輪 / 段 2 = 溝が 3 本に / 段 3 = 金の筒と光 */
const HELIX_TIP = 14;
function neHelixGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.4, 0, 2.4, t === 3 ? NE_GOLD : [[0, "#f0d08a"], [0.5, "#c99a45"], [1, "#5a3a10"]])}${SV.rad(p + "g", 0, 0, 3, [[0, "#ffffff"], [0.5, "#8af0e0"], [1, "#1a6a60"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-2" width="${nf(HELIX_TIP - 3)}" height="4" rx="1.4" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  const cols = t >= 2 ? ["#ff5a6a", "#5fc9b4", "#ffd84a"] : ["#ff5a6a", "#5fc9b4"];
  cols.forEach((col, j) => {
    let d = "";
    for (let x = 2.2; x <= HELIX_TIP - 1.6; x += 0.5){
      const y = 1.7 * Math.sin((x - 2) / 3.2 * 6.2832 + j * 6.2832 / cols.length);
      d += (d ? "L" : "M") + nf(x) + " " + nf(y);
    }
    s += `<path d="${d}" stroke="${col}" stroke-width=".55" fill="none" opacity=".9"/>`;
  });
  if (t >= 1) s += `<rect x="3.4" y="-2.4" width="1.1" height="4.8" rx=".4" fill="#3a4250" stroke="#0c1018" stroke-width=".2"/><rect x="${nf(HELIX_TIP - 3.6)}" y="-2.4" width="1.1" height="4.8" rx=".4" fill="#3a4250" stroke="#0c1018" stroke-width=".2"/>`;
  s += `<circle cx="${nf(HELIX_TIP)}" cy="0" r="1.5" fill="url(#$${p}g)"/>`;
  if (t === 3) s += avAura(p + "a", HELIX_TIP - 2, 0, 5, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_helix", [-1, -5, 18, 10], () => neHelixGun("g", 0), { canvas: true, dom: true });
defAwake("equip/gun_helix", [[-1, -5, 18, 10], [-1, -5, 18, 10], [-1, -6.8, 19, 13.6]], (a, t) => neHelixGun("g", t), { canvas: true, dom: true });
defSVG("fx/helix_bead", [-6, -6, 12, 12], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, a.c || "#8af0e0", 0.65], [1, a.c || "#8af0e0", 0]])}</defs><circle r="5" fill="url(#$g)"/><circle r="1.4" fill="#ffffff"/>`, { canvas: true });

/* ---------- 鉄のやっとこ (両翼) ----------
   翼のやっとこ equip/pinch_iron_one (原点 = 付け根、+x が前、-y が外側)。鋳鉄の柄と、前で口を開いた 2 枚の顎。挟んだ所の光は fx/pinch_jaw (+x が奥)。
   段 1 = 真鍮の留め金 / 段 2 = 顎にぎざぎざの歯 / 段 3 = 金の顎と光 */
function nePinchOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1.4, 1.4, t === 3 ? NE_GOLD : [[0, "#9aa6b8"], [0.5, "#4a5262"], [1, "#161a22"]], lo)}</defs>`;
  s += `<rect x="1.6" y="-.9" width="6" height="1.8" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  const jaw = (sg) => `<path d="M7 ${nf(sg * 0.5)}Q10 ${nf(sg * 2.6)} 13.4 ${nf(sg * 1.2)}L12.6 ${nf(sg * 0.5)}Q10 ${nf(sg * 1.4)} 7.6 ${nf(sg * 0.1)}Z" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>`;
  s += jaw(-1) + jaw(1);
  if (t >= 2) for (let j = 0; j < 3; j++){ const x = 9.4 + j * 1.2; s += `<path d="M${nf(x)} ${nf(-1.1 + j * 0.15)}l.4 .7l.4 -.7M${nf(x)} ${nf(1.1 - j * 0.15)}l.4 -.7l.4 .7" stroke="#e8eef4" stroke-width=".25" fill="none"/>`; }
  s += `<circle cx="7.2" cy="0" r=".8" fill="${t >= 1 ? "#c99a45" : "#8a96a8"}" stroke="#0c1018" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", 11.5, 0, 3.2, 2.8, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const PINCH_VB = [-2, -3, 16.4, 6];
defSVG("equip/pinch_iron_one", PINCH_VB, (a) => nePinchOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/pinch_iron_one", [PINCH_VB, PINCH_VB, [-2, -3.6, 17, 7.2]], (a, t) => nePinchOne("s", t, !!a.lo), { canvas: true, dom: true });
const nePinchPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${nePinchOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${nePinchOne("l", t, true)}</g>`;
defSVG("equip/pinch_iron", [-2, -21, 16.4, 42], () => nePinchPair(0), { dom: true });
defAwake("equip/pinch_iron", [[-2, -21, 16.4, 42], [-2, -21, 16.4, 42], [-2, -21, 16.4, 42]], (a, t) => nePinchPair(t), { dom: true });
defSVG("fx/pinch_jaw", [-8, -8, 16, 16], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.5, a.big ? "#ffd84a" : "#c8d4e8", 0.55], [1, "#141a24", 0]])}</defs>
  <circle r="6" fill="url(#$g)"/><path d="M-6 -5Q0 -1 5 -1.2M-6 5Q0 1 5 1.2" stroke="${a.big ? "#ffd84a" : "#e8eef4"}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (二重螺旋砲・鉄のやっとこ) ---------- */
// ねじ山 (FXB): 青緑のねじれた輪がはじける
defSVG("fx/awk_thread", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.45, "#8af0e0", 0.55], [1, "#1a6a60", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-7 0Q-3.5 -5 0 0T7 0M-7 0Q-3.5 5 0 0T7 0" stroke="#ffffff" stroke-width=".7" fill="none" opacity=".85"/>`, { canvas: true });
// 引きちぎり (FXB): 鉄色のかけらが奥へ飛ぶ
defSVG("fx/awk_tear", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.45, "#9aa6b8", 0.55], [1, "#161a22", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(5, 6, (x, y) => `<path d="M${nf(x - 1)} ${nf(y - 1)}L${nf(x + 1.4)} ${nf(y)}L${nf(x - 0.6)} ${nf(y + 1.2)}Z" fill="#e8eef4" opacity=".85"/>`, -90)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (二重螺旋砲・鉄のやっとこ) ---------- */
const awiHelix = (n, c) => { let s = ""; for (let j = 0; j < n; j++){ let d = ""; for (let x = 3; x <= 21; x += 1){ const y = 12 + 6 * Math.sin((x - 3) / 9 * 6.2832 + j * 6.2832 / n); d += (d ? "L" : "M") + x + " " + nf(y); } s += `<path d="${d}" stroke="${c[j % c.length]}" stroke-width="1.4" fill="none"/>`; } return s; };
const awiJaw = (x, y, c) => `<path d="M${x - 7} ${y - 5}Q${x} ${y - 1} ${x + 6} ${y - 1.5}M${x - 7} ${y + 5}Q${x} ${y + 1} ${x + 6} ${y + 1.5}" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
awi("gun_helix", 1, `${awiHelix(2, ["#ff5a6a", "#5fc9b4"])}<circle cx="18" cy="12" r="3.4" fill="#8af0e0" opacity=".8"/>`);
awi("gun_helix", 2, `${awiHelix(3, ["#ff5a6a", "#5fc9b4", "#ffd84a"])}`);
awi("gun_helix", 3, `<path d="M3 12Q7.5 1 12 12T21 12M3 12Q7.5 23 12 12T21 12" stroke="#ffd84a" stroke-width="2.2" fill="none"/>`);
awi("pinch_iron", 1, `${awiJaw(10, 12, "#c8d4e8")}<path d="M17 9L21 7M17 12L22 12M17 15L21 17" stroke="#e8eef4" stroke-width="1.2" stroke-linecap="round"/>`);
awi("pinch_iron", 2, `${awiJaw(12, 7, "#c8d4e8")}${awiJaw(12, 17, "#c8d4e8")}`);
awi("pinch_iron", 3, `<circle cx="12" cy="12" r="9" fill="none" stroke="#ffd84a" stroke-width="1" opacity=".6"/>${awiJaw(13, 12, "#ffd84a")}`);

/* ---------- 煤の煙玉 (ボム) ----------
   台の玉 equip/smoke_ball (原点 = 玉の中心。煤けた鋳鉄の玉に真鍮の口金と導火線)・はじけた所 fx/smoke_burst・広がる煙の輪 fx/smoke_ring (原点 = 中心・半径 16)。
   段 1 = 真鍮の帯 / 段 2 = 口金が二つ / 段 3 = 金の帯と光 */
function neSmokeBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, [[0, "#8a8a92"], [0.5, "#3a3a42"], [1, "#141418"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#0a0a0e" stroke-width=".3"/>`;
  s += `<path d="M-1.6 1.2Q-.6 .4 .4 1.2Q1.2 1.8 2 1" fill="none" stroke="#6a6a72" stroke-width=".35" stroke-linecap="round" opacity=".8"/>`;
  const br = t === 3 ? "#e0b040" : "#c99a45";
  s += `<rect x="-.7" y="-3.6" width="1.4" height=".9" rx=".2" fill="${br}" stroke="#5a3a14" stroke-width=".2"/>`;
  if (t >= 2) s += `<rect x="1.6" y="-3" width="1" height=".8" rx=".2" fill="${br}" stroke="#5a3a14" stroke-width=".2" transform="rotate(35 2.1 -2.6)"/>`;
  s += `<path d="M0 -3.6Q.6 -4.4 1.4 -4.2" fill="none" stroke="#c9b48a" stroke-width=".3"/><circle cx="1.5" cy="-4.2" r=".35" fill="#ffb347"/>`;
  if (t >= 1) s += `<path d="M-3 .2H3" stroke="${br}" stroke-width=".5"/>`;
  s += `<ellipse cx="-1.1" cy="-1.3" rx=".7" ry=".4" fill="#ffffff" opacity=".35"/>`;
  return s;
}
const neSmokeIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neSmokeBall(p, t)}</g>`;
defSVG("equip/smoke_ball", [-4, -5, 8, 9], () => neSmokeBall("d", 0), { canvas: true, dom: true });
defAwake("equip/smoke_ball", [[-4, -5, 8, 9], [-4, -5, 8, 9], [-5, -5.4, 10, 10.4]], (a, t) => neSmokeBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_smoke", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neSmokeIn("a", -BOMB_RACK_X, 0) + neSmokeIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_smoke", AV_RACK_VB, (a, t) => avRack("r", t) + neSmokeIn("a", -BOMB_RACK_X, t) + neSmokeIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
defSVG("fx/smoke_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.1, "#ffe0b0", 0.8], [0.45, "#6a6a72", 0.55], [1, "#1a1a20", 0]])}</defs><circle r="10" fill="url(#$g)"/>`, { canvas: true });
// 煙の輪: もくもくした煙の玉が輪に並ぶ (半径 16)
defSVG("fx/smoke_ring", [-20, -20, 40, 40], () => {
  let s = `<defs>${SV.radBox("p", [[0, "#b8b8c0", 0.75], [0.6, "#5a5a64", 0.45], [1, "#2a2a30", 0]])}</defs>`;
  for (let j = 0; j < 12; j++){ const a = j * Math.PI / 6, x = nf(Math.cos(a) * 16), y = nf(Math.sin(a) * 16); s += `<circle cx="${x}" cy="${y}" r="${j % 2 ? 3.4 : 2.8}" fill="url(#$p)"/>`; }
  return s + `<circle r="16" fill="none" stroke="#ffb347" stroke-width=".4" opacity=".35"/>`;
}, { canvas: true });

/* ---------- ネオンの蛾 (ボット) ----------
   equip/bot_moth (原点 = 胴の中心。羽を広げた蛾。羽にネオンの目玉模様)。段 1 = 真鍮の触角 / 段 2 = 羽が二重 / 段 3 = 金の羽と光 */
function neMoth(p, t){
  const w1 = t === 3 ? "#ffd84a" : "#ff6ec7", w2 = t === 3 ? "#ff9a2a" : "#7df9ff";
  let s = `<defs>${SV.rad(p + "w", 0, 0, 1, [[0, w1, 0.95], [0.6, "#5a2a6a", 0.85], [1, "#1a0e24", 0.9]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 5.2, 4.4, "#ffd84a", 0.35);
  for (const sx of [-1, 1]){
    s += `<g transform="scale(${sx} 1)"><path d="M.4 -.4Q2.6 -3.8 4.6 -2.6Q5.2 -.6 .6 .2Z" fill="url(#$${p}w)" stroke="#1a0e24" stroke-width=".2"/>`;
    s += `<path d="M.4 .2Q3.4 .8 3.4 2.8Q2 3.6 .4 .8Z" fill="url(#$${p}w)" stroke="#1a0e24" stroke-width=".2"/>`;
    s += `<circle cx="3" cy="-1.8" r=".55" fill="${w2}"/><circle cx="3" cy="-1.8" r=".22" fill="#1a0e24"/>`;
    if (t >= 2) s += `<path d="M1.2 -1.2Q3 -2.8 4.2 -2.2" fill="none" stroke="${w2}" stroke-width=".25" opacity=".8"/>`;
    s += `<path d="M.2 -1.4Q.8 -2.8 1.6 -3.2" fill="none" stroke="${t >= 1 ? "#c99a45" : "#3a2a4a"}" stroke-width=".22"/></g>`;
  }
  s += `<ellipse rx=".55" ry="1.8" fill="#3a2a4a" stroke="#120a18" stroke-width=".2"/><circle cy="-1.5" r=".55" fill="#5a3a6a"/>`;
  return s;
}
defSVG("equip/bot_moth", [-5, -4, 10, 8], () => neMoth("o", 0), { canvas: true, dom: true });
defAwake("equip/bot_moth", [[-5, -4, 10, 8], [-5, -4, 10, 8], [-6, -5, 12, 10]], (a, t) => neMoth("o", t), { canvas: true, dom: true });
// 鱗粉の雲: きらめく粉 (半径 10)
defSVG("fx/moth_dust", [-12, -12, 24, 24], () => {
  let s = `<defs>${SV.radBox("g", [[0, "#ffd0f0", 0.7], [0.6, "#ff6ec7", 0.3], [1, "#5a2a6a", 0]])}</defs><circle r="10" fill="url(#$g)"/>`;
  for (let j = 0; j < 9; j++){ const a = j * 2.4, r = 2 + (j * 7) % 8; s += `<circle cx="${nf(Math.cos(a) * r)}" cy="${nf(Math.sin(a) * r)}" r=".55" fill="${j % 3 ? "#ffffff" : "#7df9ff"}"/>`; }
  return s;
}, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (煤の煙玉・ネオンの蛾) ---------- */
// 煤だまり (FXB): 黒い煤がはじける
defSVG("fx/awk_sootpuff", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffb347", 0.7], [0.35, "#4a4a52", 0.7], [1, "#141418", 0]])}</defs>
  <circle r="13" fill="url(#$c)"/>${avRing(6, 9, (x, y) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#5a5a64" opacity=".7"/>`, 15)}`, { canvas: true });
// 鱗粉の帯・蛾の大群 (FXB): 桃色の鱗粉
defSVG("fx/awk_scale", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.4, "#ff6ec7", 0.5], [1, "#5a2a6a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(8, 8, (x, y, k) => `<circle cx="${x}" cy="${y}" r=".9" fill="${k % 2 ? "#7df9ff" : "#ffffff"}"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (煤の煙玉・ネオンの蛾) ---------- */
const awiPuff = (x, y, s) => `<circle cx="${x}" cy="${y}" r="${2.2 * s}" fill="#6a6a72"/><circle cx="${x + 1.4 * s}" cy="${y - 1 * s}" r="${1.6 * s}" fill="#8a8a92"/>`;
const awiMoth = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q-2.6 -3.8 -4.6 -2.6Q-5.2 0 0 .4Q5.2 0 4.6 -2.6Q2.6 -3.8 0 0Z" fill="${c}"/><path d="M0 .2Q-3.4 .8 -3.2 2.8Q0 2 0 .2Q0 2 3.2 2.8Q3.4 .8 0 .2Z" fill="${c}" opacity=".8"/><ellipse rx=".5" ry="1.6" fill="#3a2a4a"/></g>`;
awi("bomb_smoke", 1, `<circle cx="12" cy="12" r="8" fill="none" stroke="#8a8a92" stroke-width="1.6"/>${awiPuff(17, 7, 1.2)}`);
awi("bomb_smoke", 2, `<circle cx="12" cy="12" r="9" fill="none" stroke="#8a8a92" stroke-width="1.4"/><circle cx="12" cy="12" r="5" fill="none" stroke="#b8b8c0" stroke-width="1.4"/>`);
awi("bomb_smoke", 3, `${avRing(8, 8, (x, y) => awiPuff(nf(12 + x), nf(12 + y), 0.8), 0)}<circle cx="12" cy="12" r="3" fill="#ffd84a"/>`);
awi("bot_moth", 1, `${awiMoth(9, 10, 1.3, "#ff6ec7")}<circle cx="16" cy="16" r="1" fill="#ffd0f0"/><circle cx="19" cy="19" r=".8" fill="#ffd0f0"/><circle cx="15" cy="20" r=".7" fill="#7df9ff"/>`);
awi("bot_moth", 2, `${awiMoth(8, 9, 1.1, "#ff6ec7")}${awiMoth(16, 15, 1.1, "#7df9ff")}`);
awi("bot_moth", 3, `${avRing(5, 7, (x, y) => awiMoth(nf(12 + x), nf(12 + y), 0.6, "#ffd84a"), 0)}${awiMoth(12, 12, 0.9, "#ff6ec7")}`);

/* ---------- 転送砲 (機首) ----------
   equip/gun_warp (原点 = スロット、+x が前)。鋳鉄の胴に真鍮の輪が 2 つ、先に紫の門 (輪の中に霧の渦)。入口と出口の光は fx/warp_gate。
   段 1 = 輪が光る / 段 2 = 輪が 3 つに / 段 3 = 金の胴と光 */
const WARP_TIP = 14;
function neWarpGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.4, 0, 2.4, t === 3 ? NE_GOLD : [[0, "#8a96a8"], [0.5, "#3a4250"], [1, "#12161e"]])}${SV.rad(p + "g", 0, 0, 3.4, [[0, "#ffffff"], [0.45, "#d49aff"], [1, "#3a1a6a"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-2" width="${nf(WARP_TIP - 4)}" height="4" rx="1.2" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  const rings = t >= 2 ? [4.2, 7, 9.8] : [5, 9];
  rings.forEach(x => { s += `<rect x="${nf(x)}" y="-2.6" width="1" height="5.2" rx=".4" fill="${t >= 1 ? "#ffd84a" : "#c99a45"}" stroke="#0c1018" stroke-width=".2"/>`; });
  s += `<ellipse cx="${nf(WARP_TIP - 1)}" cy="0" rx="1.4" ry="3.2" fill="url(#$${p}g)" stroke="#c99a45" stroke-width=".45"/>`;
  s += `<path d="M${nf(WARP_TIP - 1)} -1.8Q${nf(WARP_TIP - 0.2)} 0 ${nf(WARP_TIP - 1)} 1.8" stroke="#ffffff" stroke-width=".3" fill="none" opacity=".8"/>`;
  if (t >= 1) s += `<ellipse cx="${nf(WARP_TIP - 1)}" cy="0" rx="2.4" ry="4.2" fill="none" stroke="#d49aff" stroke-width=".25" opacity=".7"/>`;
  if (t === 3) s += avAura(p + "a", WARP_TIP - 2, 0, 5, 4.8, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_warp", [-1, -5, 18, 10], () => neWarpGun("w", 0), { canvas: true, dom: true });
defAwake("equip/gun_warp", [[-1, -5, 18, 10], [-1, -5, 18, 10], [-1, -6.8, 19, 13.6]], (a, t) => neWarpGun("w", t), { canvas: true, dom: true });
// 門 (入口と出口の光): 紫の楕円の輪と、渦を巻く光
defSVG("fx/warp_gate", [-10, -10, 20, 20], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.4, a.big ? "#ffd84a" : "#d49aff", 0.6], [1, "#3a1a6a", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/><circle r="6" fill="none" stroke="${a.big ? "#ffd84a" : "#e8c8ff"}" stroke-width=".9"/>
  <path d="M0 -4Q4 -4 4 0T0 4M0 4Q-4 4 -4 0T0 -4" stroke="#ffffff" stroke-width=".6" fill="none" opacity=".85"/>`, { canvas: true });

/* ---------- 砥石車 (両翼) ----------
   翼の砥石 equip/grind_iron_one (原点 = 付け根、+x が前、-y が外側)。鋳鉄の腕の先に、外側へ向いた丸い砥石。削った所の火花は fx/grind_spark。
   段 1 = 真鍮の軸 / 段 2 = 砥石が 2 枚重ね / 段 3 = 金の砥石と光 */
function neGrindOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "i", -1.4, 1.4, [[0, "#9aa6b8"], [0.5, "#4a5262"], [1, "#161a22"]], lo)}${SV.rad(p + "w", 0, 0, 3.4, t === 3 ? [[0, "#fff6c8"], [0.6, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#e0d8cc"], [0.6, "#9a9080"], [1, "#4a4438"]])}</defs>`;
  s += `<rect x="1.6" y="-.8" width="5.4" height="1.6" rx=".6" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".3"/>`;
  s += `<rect x="6.2" y="-3.4" width="1.4" height="3.4" rx=".5" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>`;
  if (t >= 2) s += `<circle cx="9.6" cy="-3.6" r="3" fill="url(#$${p}w)" stroke="#0c1018" stroke-width=".25" opacity=".85"/>`;
  s += `<circle cx="7" cy="-4" r="3" fill="url(#$${p}w)" stroke="#0c1018" stroke-width=".3"/>`;
  for (let j = 0; j < 6; j++){ const q = j * 1.0472; s += `<path d="M${nf(7 + Math.cos(q) * 1.2)} ${nf(-4 + Math.sin(q) * 1.2)}L${nf(7 + Math.cos(q) * 2.7)} ${nf(-4 + Math.sin(q) * 2.7)}" stroke="#2a2620" stroke-width=".25" opacity=".6"/>`; }
  s += `<circle cx="7" cy="-4" r=".8" fill="${t >= 1 ? "#ffd84a" : "#8a96a8"}" stroke="#0c1018" stroke-width=".2"/>`;
  if (t === 3) s += avAura(p + "a", 7, -4, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const GRIND_VB = [-2, -8, 15, 10];
defSVG("equip/grind_iron_one", GRIND_VB, (a) => neGrindOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/grind_iron_one", [GRIND_VB, GRIND_VB, [-2, -9, 16, 11.4]], (a, t) => neGrindOne("s", t, !!a.lo), { canvas: true, dom: true });
const neGrindPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neGrindOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neGrindOne("l", t, true)}</g>`;
defSVG("equip/grind_iron", [-2, -26, 16, 52], () => neGrindPair(0), { dom: true });
defAwake("equip/grind_iron", [[-2, -26, 16, 52], [-2, -26, 16, 52], [-2, -27, 17, 54]], (a, t) => neGrindPair(t), { dom: true });
// 削った所の火花 (+x が外側): 橙の光と、扇に散る火の粉
defSVG("fx/grind_spark", [-8, -8, 16, 16], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.45, a.big ? "#ffd84a" : "#ffb347", 0.6], [1, "#5a2a08", 0]])}</defs>
  <circle r="5" fill="url(#$g)"/>${avRing(6, 5.6, (x, y) => `<path d="M0 0L${nf(x)} ${nf(y)}" stroke="${a.big ? "#fff3b0" : "#ffd27a"}" stroke-width=".7" stroke-linecap="round" opacity=".9"/>`, -75)}`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (転送砲・砥石車) ---------- */
// 空間の傷 (FXB): 紫の裂け目
defSVG("fx/awk_rift", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.45, "#d49aff", 0.55], [1, "#3a1a6a", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M-2 -8L1 -3L-1.5 0L2 3.5L0 8" stroke="#ffffff" stroke-width="1" fill="none" stroke-linejoin="round" opacity=".9"/>`, { canvas: true });
// 研ぎ火花 (FXB): 橙の火の粉が飛び散る
defSVG("fx/awk_whet", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.45, "#ffb347", 0.55], [1, "#5a2a08", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(8, 7, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9" fill="#fff3b0" opacity=".9"/>`, 0)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (転送砲・砥石車) ---------- */
const awiGate = (x, y, s, c) => `<ellipse cx="${x}" cy="${y}" rx="${nf(2 * s)}" ry="${nf(4.4 * s)}" fill="none" stroke="${c}" stroke-width="1.5"/>`;
const awiWheel = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="1.2" fill="${c}"/>`;
awi("gun_warp", 1, `${awiGate(6, 12, 1, "#d49aff")}<path d="M5 6L7 10L5 13L7 18" stroke="#ffffff" stroke-width="1.2" fill="none"/>${awiGate(18, 12, 1, "#d49aff")}`);
awi("gun_warp", 2, `${awiGate(5, 12, 0.8, "#d49aff")}${awiGate(12, 12, 0.8, "#d49aff")}${awiGate(19, 12, 0.8, "#d49aff")}<path d="M7 12H10M14 12H17" stroke="#e8c8ff" stroke-width="1"/>`);
awi("gun_warp", 3, `<path d="M3 12H21" stroke="#ffd84a" stroke-width=".8" opacity=".7"/>${[5, 10, 15, 20].map(x => awiGate(x, 12, 0.7, "#ffd84a")).join("")}`);
awi("grind_iron", 1, `${awiWheel(9, 13, 5, "#c8c0b0")}<path d="M14 9L20 5M15 12L21 11M14 15L19 18" stroke="#ffb347" stroke-width="1.2" stroke-linecap="round"/>`);
awi("grind_iron", 2, `${awiWheel(8, 15, 4.4, "#c8c0b0")}${awiWheel(15, 8, 4.4, "#c8c0b0")}`);
awi("grind_iron", 3, `${awiWheel(12, 12, 8, "#ffd84a")}${avRing(6, 8, (x, y) => `<circle cx="${nf(12 + x)}" cy="${nf(12 + y)}" r="1" fill="#fff3b0"/>`, 0)}`);

/* ---------- 十字路の信号玉 (ボム) ----------
   台の玉 equip/cross_ball (原点 = 玉の中心。黒い鋳鉄の玉に、赤・黄・緑の信号の灯が 3 つ)・はじけた所 fx/cross_burst。
   段 1 = 真鍮の庇 / 段 2 = 灯がもう一列 / 段 3 = 金の玉と光 */
function neCrossBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, t === 3 ? [[0, "#fff0a0"], [0.5, "#c99a45"], [1, "#4a3008"]] : [[0, "#6a7488"], [0.5, "#2a3040"], [1, "#0c1018"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#06080c" stroke-width=".3"/>`;
  const L = [["#ff3a3a", -1.4], ["#ffc83d", 0], ["#3aff8a", 1.4]];
  for (const [c, x] of L){
    s += `<circle cx="${x}" cy="-.4" r=".62" fill="#0c1018"/><circle cx="${x}" cy="-.4" r=".44" fill="${c}"/>`;
    if (t >= 1) s += `<path d="M${x - .6} -1.15H${x + .6}" stroke="#c99a45" stroke-width=".28" stroke-linecap="round"/>`;
    if (t >= 2) s += `<circle cx="${x}" cy="1.2" r=".36" fill="${c}" opacity=".8"/>`;
  }
  s += `<rect x="-.6" y="-3.6" width="1.2" height=".8" rx=".2" fill="#c99a45" stroke="#5a3a14" stroke-width=".2"/>`;
  s += `<path d="M0 -3.6Q.6 -4.4 1.4 -4.2" fill="none" stroke="#c9b48a" stroke-width=".3"/><circle cx="1.5" cy="-4.2" r=".35" fill="#ffb347"/>`;
  s += `<ellipse cx="-1.2" cy="-1.8" rx=".6" ry=".3" fill="#ffffff" opacity=".35"/>`;
  return s;
}
const neCrossIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neCrossBall(p, t)}</g>`;
defSVG("equip/cross_ball", [-4, -5, 8, 9], () => neCrossBall("d", 0), { canvas: true, dom: true });
defAwake("equip/cross_ball", [[-4, -5, 8, 9], [-4, -5, 8, 9], [-5, -5.4, 10, 10.4]], (a, t) => neCrossBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_cross", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neCrossIn("a", -BOMB_RACK_X, 0) + neCrossIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_cross", AV_RACK_VB, (a, t) => avRack("r", t) + neCrossIn("a", -BOMB_RACK_X, t) + neCrossIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所: 十字に光が伸びる
defSVG("fx/cross_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.1, "#fff4c0", 0.9], [0.45, "#ffc83d", 0.55], [1, "#ff3a3a", 0]])}</defs><circle r="7" fill="url(#$g)"/>
  <path d="M-11 0H11M0 -11V11" stroke="#fff4c0" stroke-width="1.6" stroke-linecap="round" opacity=".8"/><path d="M-6 0H6M0 -6V6" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>`, { canvas: true });

/* ---------- 伝書鳩 (ボット) ----------
   equip/bot_pigeon (原点 = 胴の中心・右向き。灰色の鳩の脚に真鍮の手紙筒)。段 1 = 真鍮の首輪 / 段 2 = 赤い封の手紙をくわえる / 段 3 = 金の羽と光 */
function nePigeon(p, t){
  const b1 = t === 3 ? "#fff0a0" : "#c8ccd8", b2 = t === 3 ? "#c99a45" : "#6a7286";
  let s = `<defs>${SV.lin(p + "b", 0, -3, 0, 3, [[0, b1], [1, b2]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 5.4, 4.4, "#ffd84a", 0.35);
  s += `<path d="M-4.6 .4L-2.6 -.4L-2.4 1.4Z" fill="${b2}" stroke="#1a1e28" stroke-width=".2"/>`;   // 尾
  s += `<ellipse cx="-.4" cy=".2" rx="3" ry="1.9" fill="url(#$${p}b)" stroke="#1a1e28" stroke-width=".25"/>`;
  s += `<path d="M-1.6 -.6Q.2 -4.4 2.4 -3.4Q1.4 -1.6 .6 .2Z" fill="${b1}" stroke="#1a1e28" stroke-width=".22"/>`;   // 翼
  s += `<path d="M-.6 -1.6Q.6 -3 1.8 -3" fill="none" stroke="${b2}" stroke-width=".2"/>`;
  s += `<circle cx="2.4" cy="-.6" r="1.3" fill="${b1}" stroke="#1a1e28" stroke-width=".22"/><path d="M2.2 .2Q2.8 .8 2 1.2" fill="none" stroke="#5ad8a8" stroke-width=".5"/>`;   // 頭と首の玉虫色
  s += `<path d="M3.6 -.7L4.6 -.4L3.6 -.1Z" fill="#e8b46a"/><circle cx="2.8" cy="-.9" r=".28" fill="#ff6a2a"/><circle cx="2.8" cy="-.9" r=".12" fill="#0c0c0c"/>`;
  if (t >= 1) s += `<path d="M1.4 .1Q2.2 .7 3.2 .2" fill="none" stroke="#c99a45" stroke-width=".35"/>`;
  s += `<path d="M-.4 2V2.9M.6 2V2.9" stroke="#c84a3a" stroke-width=".3"/><rect x="-.9" y="2.3" width="1.9" height=".7" rx=".3" fill="#c99a45" stroke="#5a3a14" stroke-width=".15"/>`;   // 脚と手紙筒
  if (t >= 2) s += `<rect x="3.9" y="-.2" width="1.6" height="1.1" fill="#f6ead0" stroke="#6a5a3a" stroke-width=".15"/><circle cx="4.7" cy=".35" r=".3" fill="#c23a4c"/>`;   // くわえた手紙
  return s;
}
defSVG("equip/bot_pigeon", [-5, -5, 11, 9], () => nePigeon("o", 0), { canvas: true, dom: true });
defAwake("equip/bot_pigeon", [[-5, -5, 11, 9], [-5, -5, 11, 9], [-6, -6, 13, 11]], (a, t) => nePigeon("o", t), { canvas: true, dom: true });
// 手紙がはじけた所: 封筒と赤い封蝋 (半径 10)
defSVG("fx/pigeon_letter", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#fff4e0", 0.8], [0.6, "#ffb347", 0.35], [1, "#c23a4c", 0]])}</defs><circle r="10" fill="url(#$g)"/>
  <rect x="-4" y="-2.8" width="8" height="5.6" rx=".4" fill="#f6ead0" stroke="#6a5a3a" stroke-width=".4"/><path d="M-4 -2.8L0 .6L4 -2.8" fill="none" stroke="#6a5a3a" stroke-width=".4"/><circle cy=".6" r="1.1" fill="#c23a4c"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (十字路の信号玉・伝書鳩) ---------- */
// 赤信号 (FXB): 赤い灯がはじける
defSVG("fx/awk_signal", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.3, "#ff5a5a", 0.7], [1, "#5a0a10", 0]])}</defs>
  <circle r="13" fill="url(#$c)"/>${avRing(4, 10, (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#ffc83d"/>`, 45)}`, { canvas: true });
// 封蝋の火・鳩の群れ (FXB): 赤い封蝋が燃える
defSVG("fx/awk_seal", FXB, () => `<defs>${SV.radBox("c", [[0, "#fff0c0", 0.85], [0.4, "#ff6a2a", 0.55], [1, "#5a0a10", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><circle r="4" fill="#c23a4c" stroke="#5a0a10" stroke-width=".8"/>${avRing(6, 6.4, (x, y) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#c23a4c"/>`, 30)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (十字路の信号玉・伝書鳩) ---------- */
const awiCross = (L, c, w) => `<path d="M${12 - L} 12H${12 + L}M12 ${12 - L}V${12 + L}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const awiDove = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-.4" cy=".2" rx="3" ry="1.8" fill="${c}"/><path d="M-1.6 -.6Q.2 -4.4 2.4 -3.4Q1.4 -1.6 .6 .2Z" fill="${c}" stroke="#2a3040" stroke-width=".3"/><circle cx="2.4" cy="-.6" r="1.2" fill="${c}"/><path d="M3.5 -.7L4.5 -.4L3.5 -.1Z" fill="#e8b46a"/></g>`;
awi("bomb_cross", 1, `${awiCross(8, "#ffc83d", 1.6)}<circle cx="20" cy="12" r="2.6" fill="#ff3a3a"/><circle cx="12" cy="4" r="2.6" fill="#ff3a3a"/>`);
awi("bomb_cross", 2, `${awiCross(8, "#ffc83d", 1.4)}<path d="M6 6L18 18M18 6L6 18" stroke="#ff8a3a" stroke-width="1.4" stroke-linecap="round"/>`);
awi("bomb_cross", 3, `${awiCross(10, "#ffd84a", 3.4)}${awiCross(10, "#ffffff", 1.2)}<circle cx="12" cy="12" r="2.4" fill="#ff3a3a"/>`);
awi("bot_pigeon", 1, `${awiDove(9, 10, 1.4, "#c8ccd8")}<circle cx="17" cy="18" r="3" fill="#c23a4c"/><path d="M17 15.4Q18.6 16.6 17 18" fill="none" stroke="#ffb347" stroke-width=".8"/>`);
awi("bot_pigeon", 2, `${awiDove(8, 9, 1.1, "#c8ccd8")}${awiDove(15, 16, 1.1, "#9aa6b8")}`);
awi("bot_pigeon", 3, `${avRing(5, 7, (x, y) => awiDove(nf(12 + x), nf(12 + y), 0.6, "#ffd84a"), 0)}<rect x="9" y="10" width="6" height="4" rx=".4" fill="#f6ead0"/><circle cx="12" cy="12" r="1" fill="#c23a4c"/>`);
/* ---------- 避雷針砲 (機首) ----------
   equip/gun_rod (原点 = スロット、+x が前)。鋳鉄の胴に銅の巻き線、先に銅の避雷針 (とがった穂先と玉)。刺さった避雷針と雷は fx/rod_pin・fx/rod_bolt。
   段 1 = 巻き線が光る / 段 2 = 穂先が 3 本に / 段 3 = 金の胴と光 */
const ROD_TIP = 15;
function neRodGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.2, 0, 2.2, t === 3 ? NE_GOLD : [[0, "#8a96a8"], [0.5, "#3a4250"], [1, "#12161e"]])}${SV.lin(p + "c", 0, -1, 0, 1, [[0, "#ffd0a0"], [0.5, "#c8743a"], [1, "#5a2a10"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-1.9" width="8.4" height="3.8" rx="1.1" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".3"/>`;
  for (let j = 0; j < 4; j++) s += `<path d="M${nf(3.4 + j * 1.6)} -2.1V2.1" stroke="${t >= 1 ? "#ffb070" : "#c8743a"}" stroke-width=".7" stroke-linecap="round"/>`;
  s += `<rect x="9.6" y="-.5" width="${nf(ROD_TIP - 10.6)}" height="1" rx=".4" fill="url(#$${p}c)" stroke="#2a1408" stroke-width=".15"/>`;
  const tips = t >= 2 ? [-1.6, 0, 1.6] : [0];
  tips.forEach(dy => { s += `<path d="M${nf(ROD_TIP - 2)} ${nf(dy - 0.5)}L${nf(ROD_TIP + 0.8)} ${nf(dy)}L${nf(ROD_TIP - 2)} ${nf(dy + 0.5)}Z" fill="url(#$${p}c)" stroke="#2a1408" stroke-width=".15"/>`; });
  s += `<circle cx="${nf(ROD_TIP - 3)}" cy="0" r="1.1" fill="${t === 3 ? "#ffd84a" : "#7df9ff"}" stroke="#0c1018" stroke-width=".2"/>`;
  if (t >= 1) s += `<path d="M${nf(ROD_TIP - 3)} -1.6L${nf(ROD_TIP - 2.4)} -2.8L${nf(ROD_TIP - 3.4)} -3.4M${nf(ROD_TIP - 3)} 1.6L${nf(ROD_TIP - 2.4)} 2.8L${nf(ROD_TIP - 3.4)} 3.4" stroke="#bff8ff" stroke-width=".3" fill="none" opacity=".85"/>`;
  if (t === 3) s += avAura(p + "a", ROD_TIP - 3, 0, 5, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_rod", [-1, -5, 18, 10], () => neRodGun("r", 0), { canvas: true, dom: true });
defAwake("equip/gun_rod", [[-1, -5, 18, 10], [-1, -5, 18, 10], [-1, -5.6, 19, 11.2]], (a, t) => neRodGun("r", t), { canvas: true, dom: true });
// 刺さった避雷針 (+x が外側 = 地表の側): 銅の針と、先で光る玉
defSVG("fx/rod_pin", [-4, -4, 12, 8], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, a.big ? "#ffd84a" : "#7df9ff", 0.6], [1, "#05303c", 0]])}</defs>
  <path d="M-2 0H6" stroke="#c8743a" stroke-width="1" stroke-linecap="round"/><path d="M-2 -1.2L-3.6 0L-2 1.2" fill="#8a4a20"/>
  <circle cx="6" cy="0" r="2.6" fill="url(#$g)"/><circle cx="6" cy="0" r=".9" fill="#ffffff"/>`, { canvas: true });
// 雷の落ちた所の光
defSVG("fx/rod_bolt", [-8, -8, 16, 16], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, a.big ? "#ffd84a" : "#7df9ff", 0.6], [1, "#05303c", 0]])}</defs>
  <circle r="6" fill="url(#$g)"/>${avRing(6, 6.6, (x, y) => `<path d="M0 0L${nf(x * 0.6)} ${nf(y * 0.6)}L${nf(x)} ${nf(y)}" stroke="${a.big ? "#fff3b0" : "#dffcff"}" stroke-width=".6" fill="none" opacity=".9"/>`, 15)}`, { canvas: true });

/* ---------- ゼンマイ羽根 (両翼) ----------
   翼のゼンマイ equip/wind_spring_one (原点 = 付け根、+x が前、-y が外側)。真鍮の箱に巻いたばねと、外側へ立つ巻き鍵。前に突き出た打ち板。
   ほどけた所の光は fx/wind_snap。段 1 = 鍵が光る / 段 2 = ばねが 2 つに / 段 3 = 金の箱と光 */
function neSpringOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "b", -2.2, 2.2, t === 3 ? [[0, "#fff6c8"], [0.5, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#f0d08a"], [0.5, "#c99a45"], [1, "#5a3a10"]], lo)}${neG(p + "i", -1, 1, [[0, "#9aa6b8"], [0.5, "#4a5262"], [1, "#161a22"]], lo)}</defs>`;
  s += `<rect x="2" y="-2.2" width="6" height="4.4" rx="1" fill="url(#$${p}b)" stroke="#2a1a08" stroke-width=".3"/>`;
  const coils = t >= 2 ? [3.6, 6.4] : [5];
  coils.forEach(cx => { s += `<path d="M${nf(cx)} 0m-1.4 0a1.4 1.4 0 1 0 2.8 0a1 1 0 1 0 -2 0a.6 .6 0 1 0 1.2 0" stroke="#2a1a08" stroke-width=".35" fill="none"/>`; });
  s += `<rect x="7.6" y="-.7" width="4.6" height="1.4" rx=".5" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<rect x="12" y="-2" width="1.2" height="4" rx=".4" fill="url(#$${p}i)" stroke="#0c1018" stroke-width=".25"/>`;
  s += `<path d="M5 -2.2V-4.4" stroke="#5a3a10" stroke-width=".6"/><path d="M3.2 -5.6Q5 -4 6.8 -5.6Q6.8 -3.6 5 -4.4Q3.2 -3.6 3.2 -5.6Z" fill="${t >= 1 ? "#ffd84a" : "#c99a45"}" stroke="#2a1a08" stroke-width=".25"/>`;
  if (t === 3) s += avAura(p + "a", 6, -1, 5, 4.4, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const SPRING_VB = [-2, -7, 16, 10];
defSVG("equip/wind_spring_one", SPRING_VB, (a) => neSpringOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/wind_spring_one", [SPRING_VB, SPRING_VB, [-2, -7.6, 16.6, 11.2]], (a, t) => neSpringOne("s", t, !!a.lo), { canvas: true, dom: true });
const neSpringPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neSpringOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neSpringOne("l", t, true)}</g>`;
defSVG("equip/wind_spring", [-2, -26, 16, 52], () => neSpringPair(0), { dom: true });
defAwake("equip/wind_spring", [[-2, -26, 16, 52], [-2, -26, 16, 52], [-2, -27, 17, 54]], (a, t) => neSpringPair(t), { dom: true });
// ほどけた所の光: 真鍮色の輪と、外へ伸びるばねの線
defSVG("fx/wind_snap", [-10, -10, 20, 20], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.85], [0.45, a.big ? "#ffd84a" : "#f0c060", 0.5], [1, "#5a3a10", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/><circle r="6.4" fill="none" stroke="${a.big ? "#fff3b0" : "#ffe0a0"}" stroke-width=".8"/>
  <path d="M0 0m-3 0a3 3 0 1 0 6 0a2 2 0 1 0 -4 0a1 1 0 1 0 2 0" stroke="#ffffff" stroke-width=".6" fill="none" opacity=".85"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (避雷針砲・ゼンマイ羽根) ---------- */
// 誘雷 (FXB): 水色の光と、まわりへ走る稲妻
defSVG("fx/awk_rodzap", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.45, "#7df9ff", 0.55], [1, "#05303c", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/>${avRing(5, 8.4, (x, y) => `<path d="M0 0L${nf(x * 0.5 + y * 0.15)} ${nf(y * 0.5 - x * 0.15)}L${nf(x)} ${nf(y)}" stroke="#ffffff" stroke-width=".8" fill="none" opacity=".9"/>`, 10)}`, { canvas: true });
// 巻き戻し (FXB): 真鍮色のうず巻き
defSVG("fx/awk_coil", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.45, "#f0c060", 0.55], [1, "#5a3a10", 0]])}</defs>
  <circle r="9" fill="url(#$c)"/><path d="M0 0m-6 0a6 6 0 1 0 12 0a4.5 4.5 0 1 0 -9 0a3 3 0 1 0 6 0a1.5 1.5 0 1 0 -3 0" stroke="#fff3b0" stroke-width=".9" fill="none" opacity=".9"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (避雷針砲・ゼンマイ羽根) ---------- */
const awiRodBolt = (x, y, s, c) => `<path d="M${nf(x + 1 * s)} ${nf(y - 6 * s)}L${nf(x - 2 * s)} ${nf(y)}H${nf(x + 1 * s)}L${nf(x - 1 * s)} ${nf(y + 6 * s)}" stroke="${c}" stroke-width="1.5" fill="none" stroke-linejoin="round"/>`;
const awiSpringCoil = (x, y, r, c) => `<path d="M${x} ${y}m-${r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${nf(r * 0.7)} ${nf(r * 0.7)} 0 1 0 -${nf(r * 1.4)} 0a${nf(r * 0.35)} ${nf(r * 0.35)} 0 1 0 ${nf(r * 0.7)} 0" stroke="${c}" stroke-width="1.5" fill="none"/>`;
awi("gun_rod", 1, `<path d="M12 22V10" stroke="#c8743a" stroke-width="1.6"/><circle cx="12" cy="9" r="2" fill="#7df9ff"/>${awiRodBolt(6, 10, 0.7, "#bff8ff")}${awiRodBolt(18, 10, 0.7, "#bff8ff")}`);
awi("gun_rod", 2, `<path d="M12 4V14" stroke="#c8743a" stroke-width="1.6"/><circle cx="12" cy="4" r="1.6" fill="#7df9ff"/>${awiRodBolt(12, 18, 0.8, "#7df9ff")}<path d="M3 14H21" stroke="#8a6a4a" stroke-width="1"/>`);
awi("gun_rod", 3, `${awiRodBolt(6, 12, 1, "#ffd84a")}${awiRodBolt(12, 12, 1, "#ffd84a")}${awiRodBolt(18, 12, 1, "#ffd84a")}`);
awi("wind_spring", 1, `${awiSpringCoil(9, 12, 5, "#c99a45")}<path d="M15 12H21M18 9L21 12L18 15" stroke="#ffd84a" stroke-width="1.3" fill="none"/>`);
awi("wind_spring", 2, `${awiSpringCoil(8, 9, 4, "#c99a45")}${awiSpringCoil(16, 15, 4, "#c99a45")}`);
awi("wind_spring", 3, `${awiSpringCoil(12, 12, 8, "#ffd84a")}<path d="M12 4V1M9 2H15" stroke="#ffd84a" stroke-width="1.3"/>`);

/* ---------- 鉄格子の玉 (ボム) ----------
   台の玉 equip/grate_ball (原点 = 玉の中心。黒い鋳鉄の玉に、縦横の鉄格子)・はじけた所 fx/grate_burst。
   段 1 = 格子の継ぎ目に真鍮の鋲 / 段 2 = 格子がもう一重 / 段 3 = 金の玉と光 */
function neGrateBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, t === 3 ? [[0, "#fff0a0"], [0.5, "#c99a45"], [1, "#4a3008"]] : [[0, "#7a808c"], [0.5, "#343a46"], [1, "#0e1016"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#06080c" stroke-width=".3"/>`;
  const bar = t === 3 ? "#fff4c0" : "#a35a2c";
  s += `<path d="M-1.5 -2.6V2.6M0 -3V3M1.5 -2.6V2.6M-2.6 -1.5H2.6M-3 0H3M-2.6 1.5H2.6" stroke="#06080c" stroke-width=".55"/>`;
  s += `<path d="M-1.5 -2.6V2.6M0 -3V3M1.5 -2.6V2.6M-2.6 -1.5H2.6M-3 0H3M-2.6 1.5H2.6" stroke="${bar}" stroke-width=".28"/>`;
  if (t >= 1) for (const x of [-1.5, 0, 1.5]) for (const y of [-1.5, 0, 1.5]) s += `<circle cx="${x}" cy="${y}" r=".3" fill="#c99a45"/>`;
  if (t >= 2) s += `<path d="M-2.2 -2.2L2.2 2.2M2.2 -2.2L-2.2 2.2" stroke="#ffc83d" stroke-width=".22" opacity=".8"/>`;
  s += `<rect x="-.6" y="-3.6" width="1.2" height=".8" rx=".2" fill="#c99a45" stroke="#5a3a14" stroke-width=".2"/>`;
  s += `<path d="M0 -3.6Q.6 -4.4 1.4 -4.2" fill="none" stroke="#c9b48a" stroke-width=".3"/><circle cx="1.5" cy="-4.2" r=".35" fill="#ffb347"/>`;
  s += `<ellipse cx="-1.2" cy="-1.9" rx=".6" ry=".3" fill="#ffffff" opacity=".3"/>`;
  return s;
}
const neGrateIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neGrateBall(p, t)}</g>`;
defSVG("equip/grate_ball", [-4, -5, 8, 9], () => neGrateBall("d", 0), { canvas: true, dom: true });
defAwake("equip/grate_ball", [[-4, -5, 8, 9], [-4, -5, 8, 9], [-5, -5.4, 10, 10.4]], (a, t) => neGrateBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_grate", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neGrateIn("a", -BOMB_RACK_X, 0) + neGrateIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_grate", AV_RACK_VB, (a, t) => avRack("r", t) + neGrateIn("a", -BOMB_RACK_X, t) + neGrateIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// はじけた所: 四角い網の光
defSVG("fx/grate_burst", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0.1, "#fff4c0", 0.9], [0.5, "#ff8a3a", 0.5], [1, "#5a1a08", 0]])}</defs><circle r="8" fill="url(#$g)"/>
  <path d="M-6 -9V9M0 -10V10M6 -9V9M-9 -6H9M-10 0H10M-9 6H9" stroke="#ffc83d" stroke-width="1" stroke-linecap="round" opacity=".75"/><rect x="-2" y="-2" width="4" height="4" fill="#ffffff"/>`, { canvas: true });

/* ---------- 測量の望遠鏡 (ボット) ----------
   equip/bot_scope (原点 = 筒の中心・右向き。真鍮の筒と青く光るレンズ)。段 1 = 真鍮の輪がもう一つ / 段 2 = 小さな照準器を背負う / 段 3 = 金の筒と光 */
function neScope(p, t){
  const b1 = t === 3 ? "#fff0a0" : "#e2c27a", b2 = t === 3 ? "#c99a45" : "#7a5a24";
  let s = `<defs>${SV.lin(p + "b", 0, -2, 0, 2, [[0, b1], [1, b2]])}${SV.rad(p + "l", -.3, -.3, 1.4, [[0, "#ffffff"], [0.4, "#7df9ff"], [1, "#0a4a5a"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 6, 4.4, "#ffd84a", 0.35);
  s += `<path d="M-4.6 -1.1L2.6 -1.8V1.8L-4.6 1.1Z" fill="url(#$${p}b)" stroke="#2a1a08" stroke-width=".25"/>`;   // 筒
  s += `<rect x="2.4" y="-2.3" width="1.6" height="4.6" rx=".4" fill="${b2}" stroke="#2a1a08" stroke-width=".25"/>`;   // 先の太い輪
  s += `<ellipse cx="4.1" cy="0" rx=".6" ry="1.9" fill="url(#$${p}l)" stroke="#2a1a08" stroke-width=".2"/>`;   // レンズ
  s += `<rect x="-5.4" y="-.8" width="1" height="1.6" rx=".3" fill="${b2}" stroke="#2a1a08" stroke-width=".2"/>`;   // 接眼の端
  s += `<path d="M-1 -1.4V1.4" stroke="#2a1a08" stroke-width=".45"/>`;
  if (t >= 1) s += `<path d="M-2.8 -1.25V1.25M.8 -1.6V1.6" stroke="#5a3a14" stroke-width=".4"/>`;
  if (t >= 2) s += `<path d="M-2 -1.4V-2.4H1.4V-1.7" fill="none" stroke="#2a1a08" stroke-width=".3"/><rect x="-2.4" y="-3.4" width="4" height="1.1" rx=".4" fill="${b1}" stroke="#2a1a08" stroke-width=".2"/><circle cx="1.6" cy="-2.85" r=".35" fill="#7df9ff"/>`;
  s += `<path d="M-4 -.6L1.8 -1.1" stroke="#ffffff" stroke-width=".3" opacity=".45"/>`;
  return s;
}
defSVG("equip/bot_scope", [-6, -5, 12.6, 9], () => neScope("o", 0), { canvas: true, dom: true });
defAwake("equip/bot_scope", [[-6, -5, 12.6, 9], [-6, -5, 12.6, 9], [-7, -6, 14.6, 11]], (a, t) => neScope("o", t), { canvas: true, dom: true });
// 撃ち抜いた所: 照準の輪と十字 (半径 10)
defSVG("fx/scope_hit", [-12, -12, 24, 24], () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.85], [0.4, "#7df9ff", 0.4], [1, "#0a4a5a", 0]])}</defs><circle r="9" fill="url(#$g)"/>
  <circle r="7" fill="none" stroke="#7df9ff" stroke-width="1"/><path d="M-11 0H-4M4 0H11M0 -11V-4M0 4V11" stroke="#e8ffff" stroke-width="1" stroke-linecap="round"/><circle r="1.4" fill="#ffffff"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (鉄格子の玉・測量の望遠鏡) ---------- */
// 格子の芯 (FXB): 網のまんなかが赤くはじける
defSVG("fx/awk_gcore", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.35, "#ff8a3a", 0.7], [1, "#5a1a08", 0]])}</defs>
  <circle r="13" fill="url(#$c)"/><rect x="-5" y="-5" width="10" height="10" fill="none" stroke="#ffc83d" stroke-width="1.4"/><path d="M-5 0H5M0 -5V5" stroke="#ffc83d" stroke-width="1"/>`, { canvas: true });
// 星図 (FXB): 青い星がまたたく
defSVG("fx/awk_starmap", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#7df9ff", 0.55], [1, "#0a2a5a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#e8ffff"/>${avRing(6, 8, (x, y) => `<circle cx="${x}" cy="${y}" r=".9" fill="#ffd84a"/>`, 30)}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (鉄格子の玉・測量の望遠鏡) ---------- */
const awiGrid = (S, c, w) => `<path d="M${12 - S} ${12 - S}H${12 + S}M${12 - S} 12H${12 + S}M${12 - S} ${12 + S}H${12 + S}M${12 - S} ${12 - S}V${12 + S}M12 ${12 - S}V${12 + S}M${12 + S} ${12 - S}V${12 + S}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const awiLens = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4.6 -1.1L2.6 -1.8V1.8L-4.6 1.1Z" fill="${c}" stroke="#2a1a08" stroke-width=".3"/><ellipse cx="3.4" rx=".8" ry="2" fill="#7df9ff"/></g>`;
awi("bomb_grate", 1, `${awiGrid(8, "#a35a2c", 1.4)}<circle cx="12" cy="12" r="4" fill="#ff8a3a"/><circle cx="12" cy="12" r="1.8" fill="#fff4c0"/>`);
awi("bomb_grate", 2, `${awiGrid(8, "#a35a2c", 1.2)}<g transform="translate(3 3)">${awiGrid(6, "#ffc83d", 1)}</g>`);
awi("bomb_grate", 3, `${awiGrid(10, "#ffd84a", 2.6)}${awiGrid(10, "#ffffff", .9)}`);
awi("bot_scope", 1, `${awiLens(8, 8, 1.2, "#e2c27a")}<path d="M12 10L21 20" stroke="#7df9ff" stroke-width="1.6" stroke-dasharray="2 1.4"/><circle cx="20" cy="19" r="2.4" fill="none" stroke="#ff6a2a" stroke-width="1"/>`);
awi("bot_scope", 2, `${awiLens(7, 12, 1, "#e2c27a")}<circle cx="18" cy="6" r="3" fill="none" stroke="#ff6a2a" stroke-width="1"/><circle cx="18" cy="18" r="3" fill="none" stroke="#ff6a2a" stroke-width="1"/>`);
awi("bot_scope", 3, `${avRing(5, 8, (x, y) => `<path d="M${nf(12 + x)} ${nf(12 + y - 2)}L${nf(12 + x + .6)} ${nf(12 + y - .6)}L${nf(12 + x + 2)} ${nf(12 + y)}L${nf(12 + x + .6)} ${nf(12 + y + .6)}L${nf(12 + x)} ${nf(12 + y + 2)}L${nf(12 + x - .6)} ${nf(12 + y + .6)}L${nf(12 + x - 2)} ${nf(12 + y)}L${nf(12 + x - .6)} ${nf(12 + y - .6)}Z" fill="#ffd84a"/>`, 0)}${awiLens(12, 12, .9, "#fff0a0")}`);

/* ---------- 震源砲 (機首) ----------
   equip/gun_quake (原点 = スロット、+x が前)。鋳鉄の太い筒の上に地震計の紙の巻き胴と針、先に重い打ち槌。
   段 1 = 巻き胴の針が赤く光る / 段 2 = 打ち槌が 2 段に / 段 3 = 金の胴と光 */
const QUAKE_TIP = 15;
function neQuakeGun(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.4, 0, 2.4, t === 3 ? NE_GOLD : [[0, "#8a8478"], [0.5, "#3e3a34"], [1, "#14120e"]])}${SV.lin(p + "d", 0, -1.2, 0, 1.2, [[0, "#f6ead0"], [1, "#b8a888"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.6" y="-2.2" width="9.4" height="4.4" rx="1" fill="url(#$${p}k)" stroke="#0c0a08" stroke-width=".3"/>`;
  s += `<path d="M3.2 -2.4V2.4M9.4 -2.4V2.4" stroke="#a35a2c" stroke-width=".7"/>`;
  s += `<rect x="4.4" y="-3.6" width="4" height="2.2" rx="1" fill="url(#$${p}d)" stroke="#5a4a30" stroke-width=".25"/>`;   // 巻き胴
  s += `<path d="M4.8 -2.5L5.6 -3.1L6.2 -2.1L6.8 -3.2L7.4 -2.4L8 -2.6" fill="none" stroke="${t >= 1 ? "#ff3a3a" : "#3a3020"}" stroke-width=".22"/>`;   // 揺れの線
  s += `<path d="M6.4 -1.4L7.6 -4.2" stroke="#c99a45" stroke-width=".3"/>`;   // 針
  const heads = t >= 2 ? [QUAKE_TIP - 3.6, QUAKE_TIP - 1] : [QUAKE_TIP - 1];
  s += `<rect x="10.8" y="-.7" width="${nf(QUAKE_TIP - 11.6)}" height="1.4" fill="#4a4438" stroke="#0c0a08" stroke-width=".2"/>`;
  heads.forEach(x => { s += `<rect x="${nf(x - 1)}" y="-2.6" width="2" height="5.2" rx=".4" fill="url(#$${p}k)" stroke="#0c0a08" stroke-width=".25"/><path d="M${nf(x + 1)} -2.2V2.2" stroke="#c99a45" stroke-width=".35"/>`; });
  if (t === 3) s += avAura(p + "a", QUAKE_TIP - 2, 0, 5, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_quake", [-1, -5, 18, 10], () => neQuakeGun("q", 0), { canvas: true, dom: true });
defAwake("equip/gun_quake", [[-1, -5, 18, 10], [-1, -5, 18, 10], [-1, -5.6, 19, 11.2]], (a, t) => neQuakeGun("q", t), { canvas: true, dom: true });
// 震源の光: 土色の輪が重なって広がる
defSVG("fx/quake_hit", [-10, -10, 20, 20], (a) => `<defs>${SV.radBox("g", [[0, "#fff4e0", 0.9], [0.45, a.big ? "#ffd84a" : "#e8a060", 0.5], [1, "#4a2a10", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/><circle r="5" fill="none" stroke="#fff0d0" stroke-width=".7"/><circle r="7.4" fill="none" stroke="${a.big ? "#ffd84a" : "#e8a060"}" stroke-width=".5" opacity=".8"/>`, { canvas: true });

/* ---------- 活字の判 (両翼) ----------
   翼の判 equip/stamp_type_one (原点 = 付け根、+x が前、-y が外側)。真鍮の押し棒の先に、活字を並べた四角い鉛の判。
   押した所の光は fx/stamp_press。段 1 = 判に赤い朱肉 / 段 2 = 押し棒が 2 本に / 段 3 = 金の判と光 */
function neStampOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "b", -1, 1, t === 3 ? [[0, "#fff6c8"], [0.5, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#f0d08a"], [0.5, "#c99a45"], [1, "#5a3a10"]], lo)}${neG(p + "l", -2.6, 2.6, t === 3 ? [[0, "#fff0a0"], [1, "#a8781c"]] : [[0, "#b0b6c0"], [0.5, "#6a707c"], [1, "#2a2e36"]], lo)}</defs>`;
  const rods = t >= 2 ? [-1.1, 1.1] : [0];
  rods.forEach(y => { s += `<rect x="2" y="${nf(y - 0.45)}" width="7.4" height=".9" rx=".4" fill="url(#$${p}b)" stroke="#2a1a08" stroke-width=".2"/>`; });
  s += `<rect x="9.2" y="-2.8" width="3.6" height="5.6" rx=".4" fill="url(#$${p}l)" stroke="#0c1018" stroke-width=".3"/>`;   // 判
  for (let j = 0; j < 3; j++) s += `<rect x="12.8" y="${nf(-2.4 + j * 1.7)}" width=".8" height="1.3" fill="${t >= 1 ? "#c23a4c" : "#3a3e48"}" stroke="#0c1018" stroke-width=".12"/>`;   // 活字
  s += `<path d="M9.8 -2.2H12.2" stroke="#ffffff" stroke-width=".3" opacity=".4"/>`;
  if (t === 3) s += avAura(p + "a", 10, 0, 5, 4.4, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const STAMP_VB = [-2, -4, 16.6, 8];
defSVG("equip/stamp_type_one", STAMP_VB, (a) => neStampOne("s", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/stamp_type_one", [STAMP_VB, STAMP_VB, [-2, -5, 17.6, 10]], (a, t) => neStampOne("s", t, !!a.lo), { canvas: true, dom: true });
const neStampPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neStampOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neStampOne("l", t, true)}</g>`;
defSVG("equip/stamp_type", [-2, -24, 16.6, 48], () => neStampPair(0), { dom: true });
defAwake("equip/stamp_type", [[-2, -24, 16.6, 48], [-2, -24, 16.6, 48], [-2, -25, 17.6, 50]], (a, t) => neStampPair(t), { dom: true });
// 押した所の光: 四角い判の跡 (+x = 前)
defSVG("fx/stamp_press", [-10, -10, 20, 20], (a) => `<defs>${SV.radBox("g", [[0, "#fff4e0", 0.8], [0.5, a.big ? "#ffd84a" : "#ff8a6a", 0.4], [1, "#5a1a10", 0]])}</defs>
  <rect x="-8" y="-8" width="16" height="16" fill="url(#$g)"/><rect x="-6" y="-6" width="12" height="12" fill="none" stroke="${a.big ? "#fff3b0" : "#ffd0c0"}" stroke-width=".8"/>
  <path d="M-3 -3H3M-3 0H3M-3 3H1" stroke="#ffffff" stroke-width=".8" opacity=".7"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (震源砲・活字の判) ---------- */
// 揺り返し (FXB): 土色の光と、割れの線
defSVG("fx/awk_tremor", FXB, () => `<defs>${SV.radBox("c", [[0, "#fff4e0", 0.85], [0.45, "#e8a060", 0.55], [1, "#4a2a10", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(5, 10, (x, y) => `<path d="M0 0L${nf(x * 0.5 + y * 0.15)} ${nf(y * 0.5 - x * 0.15)}L${nf(x)} ${nf(y)}" stroke="#4a2a10" stroke-width="1" fill="none"/>`, 20)}`, { canvas: true });
// 朱肉 (FXB): 赤くにじむ四角
defSVG("fx/awk_inkpad", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffe0e0", 0.85], [0.45, "#c23a4c", 0.6], [1, "#3a0a10", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><rect x="-5" y="-5" width="10" height="10" fill="#c23a4c" stroke="#ffd0d0" stroke-width=".8"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (震源砲・活字の判) ---------- */
const awiQuakeW = (y, c, w) => `<path d="M3 ${y}L6 ${y - 3}L9 ${y + 3}L12 ${y - 3}L15 ${y + 3}L18 ${y - 3}L21 ${y}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
const awiType = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-4" width="8" height="8" rx=".6" fill="${c}" stroke="#2a1a08" stroke-width=".5"/><path d="M-2 -2H2M-2 0H2M-2 2H1" stroke="#2a1a08" stroke-width=".7"/></g>`;
awi("gun_quake", 1, `${awiQuakeW(14, "#e8a060", 1.4)}<circle cx="4" cy="14" r="2.6" fill="#ff6a2a"/><circle cx="20" cy="14" r="2.6" fill="#ff6a2a"/>`);
awi("gun_quake", 2, `${awiQuakeW(9, "#e8a060", 1.2)}${awiQuakeW(17, "#a35a2c", 1.2)}`);
awi("gun_quake", 3, `${awiQuakeW(12, "#ffd84a", 3)}${awiQuakeW(12, "#ffffff", 1)}`);
awi("stamp_type", 1, `${awiType(11, 11, 1.4, "#c99a45")}<circle cx="18" cy="18" r="3.4" fill="#c23a4c"/>`);
awi("stamp_type", 2, `${awiType(9, 9, 1.1, "#c99a45")}${awiType(15, 15, 1.1, "#e2c27a")}`);
awi("stamp_type", 3, `${awiType(6, 12, .9, "#ffd84a")}${awiType(12, 12, .9, "#ffd84a")}${awiType(18, 12, .9, "#ffd84a")}<path d="M3 19H21" stroke="#ffd84a" stroke-width="1.6"/>`);

/* ---------- 張り綱の玉 (ボム) ----------
   台の玉 equip/tether_ball (原点 = 玉の中心。麻の綱を巻いた鉄の玉と、鉤)・綱の端の光 fx/tether_knot。
   段 1 = 綱が赤く光る / 段 2 = 鉤が 2 つ / 段 3 = 金の玉と光 */
function neTetherBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, t === 3 ? [[0, "#fff0a0"], [0.5, "#c99a45"], [1, "#4a3008"]] : [[0, "#8a7a64"], [0.5, "#4a3e30"], [1, "#16100a"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, 0, 4.4, 4.4, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#06080c" stroke-width=".3"/>`;
  const rope = t >= 1 ? "#ff6a4a" : "#d8c08a";
  for (const y of [-1.6, -.5, .6, 1.7]) s += `<path d="M${nf(-Math.sqrt(9 - y * y))} ${y}Q0 ${nf(y + .5)} ${nf(Math.sqrt(9 - y * y))} ${y}" fill="none" stroke="#2a1a08" stroke-width=".7"/><path d="M${nf(-Math.sqrt(9 - y * y))} ${y}Q0 ${nf(y + .5)} ${nf(Math.sqrt(9 - y * y))} ${y}" fill="none" stroke="${rope}" stroke-width=".38"/>`;
  const hooks = t >= 2 ? [-1, 1] : [1];
  hooks.forEach(k => { s += `<path d="M${nf(k * 1.2)} -2.8V-4Q${nf(k * 1.2)} -4.8 ${nf(k * 2.1)} -4.4" fill="none" stroke="#06080c" stroke-width=".6"/><path d="M${nf(k * 1.2)} -2.8V-4Q${nf(k * 1.2)} -4.8 ${nf(k * 2.1)} -4.4" fill="none" stroke="#c9d6e2" stroke-width=".3"/>`; });
  s += `<ellipse cx="-1.2" cy="-1.9" rx=".6" ry=".3" fill="#ffffff" opacity=".3"/>`;
  return s;
}
const neTetherIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neTetherBall(p, t)}</g>`;
defSVG("equip/tether_ball", [-4, -5.4, 8, 9.4], () => neTetherBall("d", 0), { canvas: true, dom: true });
defAwake("equip/tether_ball", [[-4, -5.4, 8, 9.4], [-4, -5.4, 8, 9.4], [-5, -5.8, 10, 10.8]], (a, t) => neTetherBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_tether", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neTetherIn("a", -BOMB_RACK_X, 0) + neTetherIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_tether", AV_RACK_VB, (a, t) => avRack("r", t) + neTetherIn("a", -BOMB_RACK_X, t) + neTetherIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 綱の端の光: 結んだ鉤の光
defSVG("fx/tether_knot", [-10, -10, 20, 20], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.45, a.big ? "#ffd84a" : "#ff9a6a", 0.55], [1, "#5a1a08", 0]])}</defs>
  <circle r="8" fill="url(#$g)"/><circle r="3.2" fill="none" stroke="${a.big ? "#fff3b0" : "#ffd0b0"}" stroke-width="1.2"/><path d="M-6 0H6M0 -6V6" stroke="#ffffff" stroke-width=".6" opacity=".6"/>`, { canvas: true });

/* ---------- ネオンの蝸牛 (ボット) ----------
   equip/bot_snail (原点 = 体の中心・右向き。渦巻きの殻が青緑に光るからくり蝸牛)。コマ f (0・1) で角が伸び縮み。
   段 1 = 殻の渦に光の線 / 段 2 = 殻にガラスの窓 / 段 3 = 金の殻と光 */
function neSnail(p, t, f){
  const sh1 = t === 3 ? "#fff0a0" : "#5fc9b4", sh2 = t === 3 ? "#a8781c" : "#1e5a52";
  let s = `<defs>${SV.rad(p + "s", -.6, -2.6, 4.2, [[0, sh1], [1, sh2]])}${SV.lin(p + "b", 0, -1, 0, 1.6, [[0, "#c9d6e2"], [1, "#4a5468"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", -.4, -1.4, 6, 5, "#ffd84a", 0.35);
  s += `<path d="M-4.6 1.6Q-4.8 .6 -3.6 .4H3.2Q4.6 .4 4.8 -.6L5.4 -1Q5.6 .4 4.8 1.2Q4 1.8 2.6 1.8H-3.8Q-4.6 1.8 -4.6 1.6Z" fill="url(#$${p}b)" stroke="#0c1018" stroke-width=".25"/>`;   // 体 (からくりの足)
  const L = f ? 2.4 : 1.6;
  s += `<path d="M4.4 -.6L${nf(4.6 + L * .3)} ${nf(-.6 - L)}M3.8 -.4L${nf(3.6 + L * .2)} ${nf(-.4 - L * .9)}" stroke="#2a2e36" stroke-width=".35" stroke-linecap="round"/>`;
  s += `<circle cx="${nf(4.6 + L * .3)}" cy="${nf(-.6 - L)}" r=".42" fill="#ffb347"/><circle cx="${nf(3.6 + L * .2)}" cy="${nf(-.4 - L * .9)}" r=".36" fill="#ffb347"/>`;
  s += `<circle cx="-.6" cy="-1.6" r="3.1" fill="url(#$${p}s)" stroke="#06100e" stroke-width=".3"/>`;   // 殻
  s += `<path d="M-.6 -1.6m1 0a1 1 0 1 1 -1 -1a1.9 1.9 0 1 1 -1.6 2.6a2.7 2.7 0 1 1 4.2 -2.4" fill="none" stroke="${t >= 1 ? "#e8fff8" : "#0e2e2a"}" stroke-width="${t >= 1 ? .4 : .35}"/>`;
  if (t >= 2) s += `<circle cx="-1.6" cy="-2.6" r=".7" fill="#ffb347" stroke="#3a2008" stroke-width=".2"/>`;
  s += `<path d="M-2.6 -3.4Q-1.4 -4.4 .2 -4.2" fill="none" stroke="#ffffff" stroke-width=".35" opacity=".45"/>`;
  return s;
}
defSVG("equip/bot_snail", [-6, -6, 12.6, 9], (a) => neSnail("n", 0, a.f | 0), { canvas: true, dom: true });
defAwake("equip/bot_snail", [[-6, -6, 12.6, 9], [-6, -6, 12.6, 9], [-7, -7, 14.6, 11]], (a, t) => neSnail("n", t, a.f | 0), { canvas: true, dom: true });
// 粘液の跡: 青緑ににじむ点
defSVG("fx/snail_slime", [-8, -8, 16, 16], () => `<defs>${SV.radBox("g", [[0, "#e8fff8", 0.8], [0.5, "#5fc9b4", 0.45], [1, "#0e2e2a", 0]])}</defs>
  <circle r="7" fill="url(#$g)"/><circle cx="-1.6" cy="-1" r="1.2" fill="#ffffff" opacity=".5"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (張り綱の玉・ネオンの蝸牛) ---------- */
// もやい結び (FXB): 綱の結び目がはじける
defSVG("fx/awk_mooring", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#ff9a6a", 0.6], [1, "#5a1a08", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M-9 -3Q0 6 9 -3M-9 3Q0 -6 9 3" fill="none" stroke="#d8c08a" stroke-width="1.4"/><circle r="2.4" fill="#fff4e0"/>`, { canvas: true });
// 粘液だまり (FXB): ぬるりとはじける
defSVG("fx/awk_slimepop", FXB, () => `<defs>${SV.radBox("c", [[0, "#e8fff8", 0.85], [0.45, "#5fc9b4", 0.6], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(6, 9, (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#8ff0dc"/>`, 10)}`, { canvas: true });
// 大行列 (FXB): 渦巻きの光
defSVG("fx/awk_snailrun", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#5fc9b4", 0.55], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M0 0m2 0a2 2 0 1 1 -2 -2a4 4 0 1 1 -3.4 5.4a6.4 6.4 0 1 1 9.8 -5" fill="none" stroke="#ffd84a" stroke-width="1.2"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (張り綱の玉・ネオンの蝸牛) ---------- */
const awiRope = (x1, y1, x2, y2, c) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#2a1a08" stroke-width="2.2" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="1.6 .8"/>`;
const awiSnailShell = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="4" fill="${c}" stroke="#06100e" stroke-width=".5"/><path d="M1.2 0a1.2 1.2 0 1 1 -1.2 -1.2a2.4 2.4 0 1 1 -2 3.2" fill="none" stroke="#0e2e2a" stroke-width=".6"/></g>`;
awi("bomb_tether", 1, `${awiRope(3, 18, 21, 6, "#d8c08a")}<circle cx="12" cy="12" r="3.6" fill="#ff9a6a"/><circle cx="12" cy="12" r="1.6" fill="#fff4e0"/>`);
awi("bomb_tether", 2, `${awiRope(4, 19, 20, 19, "#d8c08a")}${awiRope(4, 19, 12, 5, "#d8c08a")}${awiRope(12, 5, 20, 19, "#ff9a6a")}`);
awi("bomb_tether", 3, `${awiRope(4, 4, 20, 20, "#ffd84a")}${awiRope(20, 4, 4, 20, "#ffd84a")}${awiRope(4, 12, 20, 12, "#ffd84a")}<circle cx="12" cy="12" r="2.4" fill="#ffffff"/>`);
awi("bot_snail", 1, `${awiSnailShell(9, 10, 1.3, "#5fc9b4")}<circle cx="17" cy="18" r="3.4" fill="#8ff0dc" opacity=".85"/>`);
awi("bot_snail", 2, `${awiSnailShell(7, 12, 1, "#5fc9b4")}<path d="M12 12L20 6M12 12L20 18" stroke="#8ff0dc" stroke-width="1.6" stroke-linecap="round"/>`);
awi("bot_snail", 3, `${awiSnailShell(5, 16, .7, "#ffd84a")}${awiSnailShell(12, 12, .7, "#ffd84a")}${awiSnailShell(19, 8, .7, "#ffd84a")}`);

/* ---------- 霧の写真機 (機首) ----------
   equip/gun_camera (原点 = スロット、+x が前)。真鍮と黒革の蛇腹の大判カメラ。前にレンズ、上にフラッシュの皿。
   段 1 = レンズが青緑に光る / 段 2 = フラッシュの皿が 2 つ / 段 3 = 金の胴と光 */
const CAM_LENS = 13;
function neCamera(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "k", 0, -2.6, 0, 2.6, t === 3 ? NE_GOLD : [[0, "#4a4440"], [0.5, "#24201c"], [1, "#0c0a08"]])}${SV.rad(p + "l", -.3, -.3, 1.6, t >= 1 ? [[0, "#e8fff8"], [0.5, "#5fc9b4"], [1, "#0e2e2a"]] : [[0, "#c9d6e2"], [0.5, "#4a5468"], [1, "#0c1018"]])}${SV.lin(p + "f", 0, -1, 0, 1, [[0, "#f0d08a"], [1, "#8a5a20"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.4" y="-2.6" width="4.6" height="5.2" rx=".6" fill="url(#$${p}k)" stroke="#c99a45" stroke-width=".3"/>`;   // 胴
  for (let j = 0; j < 4; j++) s += `<path d="M${nf(6 + j * 1.4)} ${nf(-2.4 + j * .3)}L${nf(6.7 + j * 1.4)} ${nf(-2.1 + j * .3)}V${nf(2.1 - j * .3)}L${nf(6 + j * 1.4)} ${nf(2.4 - j * .3)}Z" fill="#1c1816" stroke="#3a3430" stroke-width=".2"/>`;   // 蛇腹
  s += `<rect x="11.4" y="-1.8" width="1.2" height="3.6" fill="#c99a45" stroke="#3a2008" stroke-width=".2"/>`;
  s += `<circle cx="${CAM_LENS}" cy="0" r="1.5" fill="url(#$${p}l)" stroke="#c99a45" stroke-width=".35"/><circle cx="${nf(CAM_LENS - .5)}" cy="-.5" r=".4" fill="#ffffff" opacity=".6"/>`;
  const fl = t >= 2 ? [2.4, 5] : [3.6];
  fl.forEach(x => { s += `<path d="M${nf(x)} -2.6V-3.6" stroke="#8a7a64" stroke-width=".35"/><path d="M${nf(x - 1.3)} -4.6Q${nf(x)} -3.2 ${nf(x + 1.3)} -4.6Z" fill="url(#$${p}f)" stroke="#3a2008" stroke-width=".2"/><circle cx="${nf(x)}" cy="-4.2" r=".35" fill="#fff4c0"/>`; });
  if (t === 3) s += avAura(p + "a", CAM_LENS - 2, 0, 5, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_camera", [-1, -5.4, 16, 10.4], () => neCamera("c", 0), { canvas: true, dom: true });
defAwake("equip/gun_camera", [[-1, -5.4, 16, 10.4], [-1, -5.4, 16, 10.4], [-1, -5.8, 17, 11.2]], (a, t) => neCamera("c", t), { canvas: true, dom: true });

/* ---------- 灰岩の水切り石 (両翼) ----------
   翼の投石器 equip/stone_skip_one (原点 = 付け根、+x が前、-y が外側)。鉄の腕の先に、平たい灰岩の石を挟んだ投石器。
   跳ねる石は fx/skip_stone。段 1 = 石に青緑の筋 / 段 2 = 石が 2 枚 / 段 3 = 金の石と光 */
function neSkipOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "a", -.6, .6, [[0, "#b0b6c0"], [1, "#3a3e48"]], lo)}${neG(p + "s", -1, 1, t === 3 ? [[0, "#fff6c8"], [0.5, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#c8c4bc"], [0.5, "#8a8478"], [1, "#4a4640"]], lo)}</defs>`;
  s += `<path d="M2 -.5L9 -1.6L9.4 -.6L2 .5Z" fill="url(#$${p}a)" stroke="#0c1018" stroke-width=".2"/>`;   // 腕
  s += `<path d="M9 -2.4Q10.6 -2.8 11.6 -1.6M9 .4Q10.6 .8 11.6 -.4" fill="none" stroke="#6a707c" stroke-width=".35"/>`;   // 挟む爪
  const st = t >= 2 ? [-1.6, -.2] : [-1];
  st.forEach(y => { s += `<ellipse cx="11.2" cy="${nf(y)}" rx="2.2" ry=".7" fill="url(#$${p}s)" stroke="#1c1a16" stroke-width=".22"/>`; if (t >= 1) s += `<path d="M9.6 ${nf(y)}H12.8" stroke="#5fc9b4" stroke-width=".22"/>`; });
  if (t === 3) s += avAura(p + "x", 11, -1, 4.4, 3.6, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const SKIP_VB = [-2, -4, 16.2, 6.6];
defSVG("equip/stone_skip_one", SKIP_VB, (a) => neSkipOne("k", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/stone_skip_one", [SKIP_VB, SKIP_VB, [-2, -5, 17.2, 8.6]], (a, t) => neSkipOne("k", t, !!a.lo), { canvas: true, dom: true });
const neSkipPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neSkipOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neSkipOne("l", t, true)}</g>`;
defSVG("equip/stone_skip", [-2, -24, 16.2, 48], () => neSkipPair(0), { dom: true });
defAwake("equip/stone_skip", [[-2, -24, 16.2, 48], [-2, -24, 16.2, 48], [-2, -25, 17.2, 50]], (a, t) => neSkipPair(t), { dom: true });
// 跳ねる石と、着いた所のしぶき
defSVG("fx/skip_stone", [-6, -6, 12, 12], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.7], [0.5, a.big ? "#ffd84a" : "#8ff0dc", 0.35], [1, "#0e2e2a", 0]])}</defs>
  <circle r="5.6" fill="url(#$g)"/><ellipse rx="3" ry="1" fill="${a.big ? "#ffd84a" : "#a8a49c"}" stroke="#2a2824" stroke-width=".3"/><path d="M-2 -.4H2" stroke="#ffffff" stroke-width=".3" opacity=".6"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (霧の写真機・灰岩の水切り石) ---------- */
// 現像 (FXB): 白い四角の光が浮かび上がる
defSVG("fx/awk_develop", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.45, "#8ff0dc", 0.5], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><rect x="-6" y="-5" width="12" height="10" fill="none" stroke="#ffffff" stroke-width="1.2"/><path d="M-6 -5L-3 -5M6 5L3 5" stroke="#5fc9b4" stroke-width="1.6"/>`, { canvas: true });
// 波紋 (FXB): 青緑の輪が重なって広がる
defSVG("fx/awk_ripple", FXB, () => `<defs>${SV.radBox("c", [[0, "#e8fff8", 0.7], [0.5, "#5fc9b4", 0.35], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><circle r="4" fill="none" stroke="#ffffff" stroke-width="1"/><circle r="7.4" fill="none" stroke="#8ff0dc" stroke-width=".9"/><circle r="10.6" fill="none" stroke="#5fc9b4" stroke-width=".7" opacity=".7"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (霧の写真機・灰岩の水切り石) ---------- */
const awiPhoto = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-4" width="10" height="8" rx=".6" fill="none" stroke="${c}" stroke-width="1.2"/><path d="M-5 -4H-2M-5 -4V-1M5 4H2M5 4V1" stroke="#ffffff" stroke-width="1"/></g>`;
const awiSkipArc = (x1, x2, y, c) => `<path d="M${x1} ${y}Q${(x1 + x2) / 2} ${y - 7} ${x2} ${y}" fill="none" stroke="${c}" stroke-width="1.3" stroke-dasharray="1.6 1"/>`;
awi("gun_camera", 1, `${awiPhoto(10, 11, 1.3, "#8ff0dc")}<rect x="14" y="14" width="6" height="6" fill="#ffffff"/>`);
awi("gun_camera", 2, `${awiPhoto(9, 9, 1.1, "#8ff0dc")}${awiPhoto(15, 15, 1.1, "#5fc9b4")}`);
awi("gun_camera", 3, `<rect x="2" y="7" width="20" height="10" rx=".8" fill="none" stroke="#ffd84a" stroke-width="1.8"/><path d="M5 14L9 10L12 13L15 9L19 14" fill="none" stroke="#ffffff" stroke-width="1.1"/>`);
awi("stone_skip", 1, `${awiSkipArc(3, 11, 16, "#a8a49c")}<circle cx="15" cy="16" r="2" fill="none" stroke="#8ff0dc" stroke-width="1"/><circle cx="15" cy="16" r="4.6" fill="none" stroke="#5fc9b4" stroke-width=".9"/>`);
awi("stone_skip", 2, `${awiSkipArc(3, 11, 10, "#a8a49c")}${awiSkipArc(11, 19, 10, "#a8a49c")}${awiSkipArc(3, 12, 19, "#8ff0dc")}${awiSkipArc(12, 21, 19, "#8ff0dc")}`);
awi("stone_skip", 3, `${awiSkipArc(2, 8, 18, "#ffd84a")}${awiSkipArc(8, 14, 18, "#ffd84a")}${awiSkipArc(14, 20, 18, "#ffd84a")}<path d="M3 6L21 6M5 10L19 10" stroke="#ffd84a" stroke-width=".9" stroke-dasharray="1 1.4"/>`);

/* ---------- 導火線の玉 (ボム) ----------
   台の玉 equip/fuse_ball (原点 = 玉の中心。煤けた鉄の玉に真鍮の口金と、くるくる巻いた長い導火線と火花)・燃える点 fx/fuse_spark。
   段 1 = 導火線が赤く光る / 段 2 = 導火線が 2 本 / 段 3 = 金の玉と光 */
function neFuseBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, t === 3 ? [[0, "#fff0a0"], [0.5, "#c99a45"], [1, "#4a3008"]] : [[0, "#6a6e78"], [0.5, "#2e323a"], [1, "#0a0c10"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -1, 4.6, 4.8, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#06080c" stroke-width=".3"/>`;
  s += `<path d="M-1.6 2.4Q0 3.2 1.6 2.4" fill="none" stroke="#c99a45" stroke-width=".35" opacity=".7"/>`;   // 帯
  s += `<rect x="-.9" y="-3.5" width="1.8" height="1" rx=".25" fill="#c99a45" stroke="#3a2008" stroke-width=".2"/>`;   // 口金
  const cord = t >= 1 ? "#ff6a4a" : "#a88a5a", fs = t >= 2 ? [-1, 1] : [1];
  fs.forEach(k => {
    const path = `M0 -3.5Q${nf(k * .4)} -4.6 ${nf(k * 1.4)} -4.4Q${nf(k * 2.4)} -4.1 ${nf(k * 2)} -5.1Q${nf(k * 1.6)} -6 ${nf(k * 2.6)} -6.2`;
    s += `<path d="${path}" fill="none" stroke="#1a1008" stroke-width=".7" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${cord}" stroke-width=".36" stroke-linecap="round"/>`;
    s += `<circle cx="${nf(k * 2.6)}" cy="-6.2" r=".8" fill="#ffd84a" opacity=".55"/><circle cx="${nf(k * 2.6)}" cy="-6.2" r=".38" fill="#ffffff"/>`;
  });
  s += `<ellipse cx="-1.2" cy="-1.6" rx=".6" ry=".32" fill="#ffffff" opacity=".3"/>`;
  return s;
}
const neFuseIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neFuseBall(p, t)}</g>`;
defSVG("equip/fuse_ball", [-4, -7.2, 8, 11.2], () => neFuseBall("d", 0), { canvas: true, dom: true });
defAwake("equip/fuse_ball", [[-4, -7.2, 8, 11.2], [-4, -7.2, 8, 11.2], [-5, -7.6, 10, 12]], (a, t) => neFuseBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_fuse", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neFuseIn("a", -BOMB_RACK_X, 0) + neFuseIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_fuse", AV_RACK_VB, (a, t) => avRack("r", t) + neFuseIn("a", -BOMB_RACK_X, t) + neFuseIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 燃える点: 火花の星 (big = 大導火線の金の火)
defSVG("fx/fuse_spark", [-8, -8, 16, 16], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, a.big ? "#ffd84a" : "#ff9a4a", 0.6], [1, "#5a1a08", 0]])}</defs>
  <circle r="6" fill="url(#$g)"/><path d="M0 -7L1 -1L7 0L1 1L0 7L-1 1L-7 0L-1 -1Z" fill="${a.big ? "#fff3b0" : "#ffe0b0"}" opacity=".85"/>`, { canvas: true });

/* ---------- 鉄の騎士駒 (ボット) ----------
   equip/bot_knight (原点 = 駒の中心・右向き。鋳鉄のチェスの騎士の駒。目と、たてがみのリベットが青緑に光る)。コマ f (0・1) で目がまたたく。
   段 1 = たてがみに光の線 / 段 2 = 真鍮の兜飾り / 段 3 = 金の駒と光 */
function neKnight(p, t, f){
  const g1 = t === 3 ? "#fff0a0" : "#8a92a2", g2 = t === 3 ? "#a8781c" : "#1e232c";
  let s = `<defs>${SV.lin(p + "k", -2, -5, 2, 4, [[0, g1], [1, g2]])}${SV.lin(p + "s", 0, 2.6, 0, 4.4, [[0, t === 3 ? "#ffe9a0" : "#5a6070"], [1, "#14161c"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -.6, 5.4, 5.6, "#ffd84a", 0.35);
  s += `<path d="M-3.4 4.4Q-3.6 3 -2.4 2.6H2.4Q3.6 3 3.4 4.4Z" fill="url(#$${p}s)" stroke="#06080c" stroke-width=".25"/>`;   // 台
  s += `<path d="M-2.2 2.6Q-2.8 .4 -2 -1.4Q-1.6 -3.4 -.4 -4.4L.2 -5.4L.8 -4.4Q2.6 -4 3.6 -2.2L3.8 -1Q3.4 -.4 2.6 -.6L1.4 -.9Q.6 .4 1.6 1.6L2.2 2.6Z" fill="url(#$${p}k)" stroke="#06080c" stroke-width=".3"/>`;   // 馬の頭
  s += `<path d="M-1.8 1.6Q-2.4 -.6 -1.4 -2.6Q-.8 -3.8 .2 -4.4" fill="none" stroke="${t >= 1 ? "#8ff0dc" : "#3a404c"}" stroke-width="${t >= 1 ? .45 : .35}"/>`;   // たてがみ
  for (const [x, y] of [[-1.9, .6], [-1.6, -1.2], [-.9, -2.9]]) s += `<circle cx="${x}" cy="${y}" r=".28" fill="${t >= 1 ? "#e8fff8" : "#5fc9b4"}"/>`;
  s += `<circle cx="1.6" cy="-2.6" r="${f ? .3 : .46}" fill="#7df9ff"/><circle cx="1.6" cy="-2.6" r="${f ? .7 : .95}" fill="#7df9ff" opacity=".25"/>`;   // 目
  s += `<path d="M3.4 -1.3H2.8" stroke="#06080c" stroke-width=".25"/>`;   // 口
  if (t >= 2) s += `<path d="M-.6 -4.6L-1.2 -6.4L.2 -5.2L.8 -6.6L1.2 -4.8" fill="#c99a45" stroke="#3a2008" stroke-width=".2"/>`;
  s += `<path d="M-1.4 -2.2Q-.6 -3.6 .4 -3.9" fill="none" stroke="#ffffff" stroke-width=".3" opacity=".4"/>`;
  return s;
}
defSVG("equip/bot_knight", [-5, -7.4, 10, 12.4], (a) => neKnight("n", 0, a.f | 0), { canvas: true, dom: true });
defAwake("equip/bot_knight", [[-5, -7.4, 10, 12.4], [-5, -7.4, 10, 12.4], [-6.4, -8, 12.8, 13.6]], (a, t) => neKnight("n", t, a.f | 0), { canvas: true, dom: true });

/* ---------- 覚醒の追加効果の絵 (導火線の玉・鉄の騎士駒) ---------- */
// 口火 (FXB): 燃え尽きた先が大きく爆ぜる
defSVG("fx/awk_fusecap", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.95], [0.4, "#ff9a4a", 0.65], [1, "#5a1a08", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(8, 10, (x, y) => `<path d="M0 0L${x} ${y}" stroke="#ffd84a" stroke-width="1.1"/>`)}<circle r="2.6" fill="#fff4e0"/>`, { canvas: true });
// 駒取り (FXB): 十字に光る突き
defSVG("fx/awk_knightcap", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#7df9ff", 0.55], [1, "#05303c", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M-8 -8L8 8M8 -8L-8 8" stroke="#e8fff8" stroke-width="1.4" stroke-linecap="round"/><rect x="-2.2" y="-2.2" width="4.4" height="4.4" transform="rotate(45)" fill="#ffffff"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (導火線の玉・鉄の騎士駒) ---------- */
const awiFuseLine = (d, c) => `<path d="${d}" fill="none" stroke="#1a1008" stroke-width="2.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/>`;
const awiKnightHead = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 4Q-3.6 0 -2.4 -2.4Q-1.6 -4.6 0 -5L.6 -6.4L1.4 -5Q3.6 -4.4 4.4 -2L4.4 -.6Q3.8 .2 2.8 -.2L1.6 -.6Q.6 1 2 2.6L2.6 4Z" fill="${c}" stroke="#06080c" stroke-width=".5"/><circle cx="2" cy="-2.8" r=".7" fill="#7df9ff"/></g>`;
awi("bomb_fuse", 1, `${awiFuseLine("M3 20Q8 12 6 8Q4 4 10 6Q15 8 14 12", "#ff6a4a")}<circle cx="15" cy="13" r="5" fill="#ff9a4a" opacity=".8"/><circle cx="15" cy="13" r="2.2" fill="#fff4e0"/>`);
awi("bomb_fuse", 2, `${awiFuseLine("M3 20Q7 14 11 12", "#ff6a4a")}${awiFuseLine("M11 12Q14 6 20 5", "#ffd84a")}${awiFuseLine("M11 12Q17 13 21 18", "#ffd84a")}<circle cx="11" cy="12" r="1.8" fill="#ffffff"/>`);
awi("bomb_fuse", 3, `${awiFuseLine("M12 12L3 4", "#ffd84a")}${awiFuseLine("M12 12L21 4", "#ffd84a")}${awiFuseLine("M12 12L3 20", "#ffd84a")}${awiFuseLine("M12 12L21 20", "#ffd84a")}<circle cx="12" cy="12" r="3" fill="#ffffff"/>`);
awi("bot_knight", 1, `${awiKnightHead(9, 13, 1.3, "#8a92a2")}<circle cx="18" cy="7" r="3.6" fill="#7df9ff" opacity=".85"/><circle cx="18" cy="7" r="1.4" fill="#ffffff"/>`);
awi("bot_knight", 2, `${awiKnightHead(8, 13, 1.1, "#8a92a2")}<path d="M12 9L20 4M12 9L20 15" stroke="#7df9ff" stroke-width="1.6" stroke-linecap="round"/><circle cx="20" cy="4" r="1.6" fill="#e8fff8"/><circle cx="20" cy="15" r="1.6" fill="#e8fff8"/>`);
awi("bot_knight", 3, `${awiKnightHead(12, 13, 1, "#ffd84a")}${avRing(8, 9.6, (x, y) => `<circle cx="${nf(12 + x)}" cy="${nf(12 + y)}" r="1.4" fill="#ffd84a"/>`)}`);

/* ---------- 機織りの杼砲 (機首) ----------
   equip/gun_loom (原点 = スロット、+x が前)。緋木の枠に真鍮の金具の小さな織機。前に縦糸の筬 (おさ) と、青緑の糸を巻いた杼。
   段 1 = 糸が光る / 段 2 = 杼が 2 本 / 段 3 = 金の枠と光 */
const LOOM_REED = 12;
function neLoom(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "w", 0, -3, 0, 3, t === 3 ? NE_GOLD : [[0, "#c0603a"], [0.5, "#7a2a18"], [1, "#3a1008"]])}${SV.lin(p + "s", 0, -1, 0, 1, [[0, "#f0d08a"], [1, "#8a5a20"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.4" y="-3" width="2" height="6" rx=".4" fill="url(#$${p}w)" stroke="#2a0c04" stroke-width=".25"/>`;   // 後ろの柱
  s += `<path d="M3.2 -2.6H${LOOM_REED}M3.2 2.6H${LOOM_REED}" stroke="#7a2a18" stroke-width=".9"/><path d="M3.2 -2.6H${LOOM_REED}M3.2 2.6H${LOOM_REED}" stroke="#c99a45" stroke-width=".25"/>`;   // 枠
  for (let j = 0; j < 7; j++) s += `<path d="M${nf(4 + j * 1.2)} -2.4V2.4" stroke="${t >= 1 ? "#8ff0dc" : "#c8c0b0"}" stroke-width=".18" opacity=".8"/>`;   // 縦糸
  s += `<rect x="${LOOM_REED}" y="-3.2" width="1.1" height="6.4" rx=".3" fill="url(#$${p}w)" stroke="#c99a45" stroke-width=".25"/>`;   // 筬
  const sh = t >= 2 ? [-1.1, 1.1] : [0];
  sh.forEach(y => { s += `<path d="M6 ${nf(y)}Q8.5 ${nf(y - .9)} 11 ${nf(y)}Q8.5 ${nf(y + .9)} 6 ${nf(y)}Z" fill="url(#$${p}s)" stroke="#3a2008" stroke-width=".2"/><path d="M7.4 ${nf(y)}H9.6" stroke="#5fc9b4" stroke-width=".45"/>`; });   // 杼
  if (t === 3) s += avAura(p + "a", 8, 0, 6, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_loom", [-1, -4, 15.6, 8], () => neLoom("o", 0), { canvas: true, dom: true });
defAwake("equip/gun_loom", [[-1, -4, 15.6, 8], [-1, -4, 15.6, 8], [-1, -5, 16.6, 10]], (a, t) => neLoom("o", t), { canvas: true, dom: true });
// 横切る杼 (糸の先に光る)
defSVG("fx/loom_shuttle", [-6, -4, 12, 8], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.6], [0.5, a.big ? "#ffd84a" : "#8ff0dc", 0.3], [1, "#0e2e2a", 0]])}${SV.lin("s", 0, -1, 0, 1, a.big ? [[0, "#fff6c8"], [1, "#b07a10"]] : [[0, "#f0d08a"], [1, "#8a5a20"]])}</defs>
  <ellipse rx="5.8" ry="3.6" fill="url(#$g)"/><path d="M-4 0Q0 -1.6 4 0Q0 1.6 -4 0Z" fill="url(#$s)" stroke="#3a2008" stroke-width=".3"/><path d="M-1.4 0H1.4" stroke="${a.big ? "#ffffff" : "#5fc9b4"}" stroke-width=".7"/>`, { canvas: true });

/* ---------- 鋼の独楽 (両翼) ----------
   翼の独楽投げ equip/top_steel_one (原点 = 付け根、+x が前、-y が外側)。鋼の腕の先に、紐を巻いた鋼の独楽。
   回っている独楽は fx/steel_top。段 1 = 独楽に青緑の輪 / 段 2 = 独楽が 2 つ / 段 3 = 金の独楽と光 */
function neTopShape(x, y, sc, fill, line, ring){
  return `<g transform="translate(${nf(x)} ${nf(y)}) scale(${nf(sc)})"><path d="M-1.6 -1.2L1.6 -1.2L1 .4L0 1.8L-1 .4Z" fill="${fill}" stroke="#0c1018" stroke-width=".22"/><path d="M-.3 -1.2V-2.2H.3V-1.2" fill="#3a3e48"/>`
    + `<path d="M-1.5 -.8H1.5" stroke="${line}" stroke-width=".3"/>${ring ? `<path d="M-1.2 -.2H1.2" stroke="#5fc9b4" stroke-width=".3"/>` : ""}</g>`;
}
function neTopOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "a", -.6, .6, [[0, "#b0b6c0"], [1, "#3a3e48"]], lo)}${neG(p + "t", -1.4, 1.4, t === 3 ? [[0, "#fff6c8"], [0.5, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#e0e6ee"], [0.5, "#8a929e"], [1, "#2a2e38"]], lo)}</defs>`;
  s += `<path d="M2 -.5L8.4 -1.4L8.8 -.4L2 .5Z" fill="url(#$${p}a)" stroke="#0c1018" stroke-width=".2"/>`;   // 腕
  s += `<path d="M8.4 -1.8Q9.6 -3 10.8 -1.6" fill="none" stroke="#c99a45" stroke-width=".3"/>`;   // 紐
  const tp = t >= 2 ? [[10, -1.6], [12.4, -.6]] : [[11, -1.2]];
  tp.forEach(q => { s += neTopShape(q[0], q[1], 1.1, `url(#$${p}t)`, "#c99a45", t >= 1); });
  if (t === 3) s += avAura(p + "x", 11, -1, 4.4, 3.6, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const TOP_VB = [-2, -4.4, 16.6, 7];
defSVG("equip/top_steel_one", TOP_VB, (a) => neTopOne("t", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/top_steel_one", [TOP_VB, TOP_VB, [-2, -5.4, 17.6, 9]], (a, t) => neTopOne("t", t, !!a.lo), { canvas: true, dom: true });
const neTopPair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neTopOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neTopOne("l", t, true)}</g>`;
defSVG("equip/top_steel", [-2, -24, 16.6, 48], () => neTopPair(0), { dom: true });
defAwake("equip/top_steel", [[-2, -24, 16.6, 48], [-2, -24, 16.6, 48], [-2, -25, 17.6, 50]], (a, t) => neTopPair(t), { dom: true });
// 回っている独楽 (上から見た形: 鋼の円盤と、回る筋)
defSVG("fx/steel_top", [-6, -6, 12, 12], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.5], [0.5, a.big ? "#ffd84a" : "#8ff0dc", 0.25], [1, "#0e2e2a", 0]])}${SV.rad("d", -.3, -.3, 1.2, a.big ? [[0, "#fff6c8"], [0.6, "#ffd84a"], [1, "#6a4008"]] : [[0, "#f0f4f8"], [0.6, "#8a929e"], [1, "#2a2e38"]])}</defs>
  <circle r="5.8" fill="url(#$g)"/><circle r="3.4" fill="url(#$d)" stroke="#0c1018" stroke-width=".3"/><path d="M0 -3.4A3.4 3.4 0 0 1 3.4 0M0 3.4A3.4 3.4 0 0 1 -3.4 0" fill="none" stroke="${a.big ? "#ffffff" : "#5fc9b4"}" stroke-width=".7"/><circle r=".8" fill="#c99a45"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (機織りの杼砲・鋼の独楽) ---------- */
// ほつれ (FXB): ほどけた糸が四方へはねる
defSVG("fx/awk_fray", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.45, "#8ff0dc", 0.45], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M0 0Q3 -4 8 -6M0 0Q-4 -2 -8 -5M0 0Q-3 4 -7 7M0 0Q4 3 9 5" fill="none" stroke="#ffffff" stroke-width=".9"/><path d="M0 0Q2 -6 1 -10M0 0Q6 0 10 -1" fill="none" stroke="#5fc9b4" stroke-width=".7"/>`, { canvas: true });
// はじき独楽 (FXB): 金の火花の輪
defSVG("fx/awk_topflick", FXB, () => `<defs>${SV.radBox("c", [[0, "#fff6c8", 0.9], [0.45, "#ffd84a", 0.45], [1, "#6a4008", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><circle r="5" fill="none" stroke="#ffffff" stroke-width="1"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(j => { const a = j * Math.PI / 4; return `<path d="M${nf(Math.cos(a) * 6)} ${nf(Math.sin(a) * 6)}L${nf(Math.cos(a) * 10)} ${nf(Math.sin(a) * 10)}" stroke="#ffd84a" stroke-width=".9"/>`; }).join("")}`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (機織りの杼砲・鋼の独楽) ---------- */
const awiWeave = (y, c, dir) => `<path d="M3 ${y}${[0, 1, 2, 3].map(j => `L${5 + j * 4.5} ${y + (j & 1 ? 2 : -2) * dir}`).join("")}" fill="none" stroke="${c}" stroke-width="1.3"/>`;
const awiTop = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 -2H3L2 1L0 4L-2 1Z" fill="${c}" stroke="#0c1018" stroke-width=".5"/><path d="M0 -2V-4" stroke="#c9d6e2" stroke-width="1"/></g>`;
awi("gun_loom", 1, `${awiWeave(12, "#8ff0dc", 1)}<path d="M15 6L18 3M15 6L19 7M15 6L13 2" stroke="#ffffff" stroke-width="1"/>`);
awi("gun_loom", 2, `${awiWeave(8, "#8ff0dc", 1)}${awiWeave(16, "#5fc9b4", -1)}`);
awi("gun_loom", 3, `${awiWeave(5, "#ffd84a", 1)}${awiWeave(11, "#ffd84a", -1)}${awiWeave(17, "#ffd84a", 1)}`);
awi("top_steel", 1, `${awiTop(10, 13, 1.4, "#8a929e")}<path d="M17 8L21 5M17 12L22 12M16 16L20 20" stroke="#ffd84a" stroke-width="1.1"/>`);
awi("top_steel", 2, `${awiTop(7, 12, 1.1, "#8a929e")}${awiTop(17, 12, 1.1, "#5fc9b4")}<path d="M3 19H11M21 19H13" stroke="#8ff0dc" stroke-width="1" stroke-dasharray="1.4 1"/>`);
awi("top_steel", 3, `${awiTop(12, 11, 2.2, "#ffd84a")}<path d="M3 20Q12 23 21 20" fill="none" stroke="#ffd84a" stroke-width="1.1"/>`);

/* ---------- ぜんまいの玉 (ボム) ----------
   台の玉 equip/spring_ball (原点 = 玉の中心。真鍮の帯を巻いた灰色の玉の上に、くるくる巻いたぜんまいと巻き鍵)・爆ぜる点 fx/spring_spark。
   段 1 = ぜんまいが青緑に光る / 段 2 = ぜんまいが 2 本 / 段 3 = 金の玉と光 */
function neSpringBall(p, t){
  let s = `<defs>${SV.rad(p + "b", -.9, -1, 3.4, t === 3 ? [[0, "#fff0a0"], [0.5, "#c99a45"], [1, "#4a3008"]] : [[0, "#9aa0a8"], [0.5, "#52565e"], [1, "#16181c"]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -1, 4.6, 4.8, "#ffd84a", 0.35);
  s += `<circle r="3" fill="url(#$${p}b)" stroke="#06080c" stroke-width=".3"/>`;
  s += `<path d="M-3 0H3" stroke="#c99a45" stroke-width=".55" opacity=".8"/><path d="M-2.6 .9Q0 1.6 2.6 .9" fill="none" stroke="#3a2008" stroke-width=".25" opacity=".6"/>`;   // 真鍮の帯
  const col = t >= 1 ? "#8ff0dc" : "#c99a45", xs = t >= 2 ? [-1.3, 1.3] : [0];
  xs.forEach(x => {
    // ぜんまい (渦巻き)
    s += `<path d="M${nf(x)} -4.6m0 0a.5 .5 0 1 1 .5 .5a1 1 0 1 1 -1 -1a1.5 1.5 0 1 1 1.5 1.5" fill="none" stroke="#1a1008" stroke-width=".55" stroke-linecap="round"/>`;
    s += `<path d="M${nf(x)} -4.6m0 0a.5 .5 0 1 1 .5 .5a1 1 0 1 1 -1 -1a1.5 1.5 0 1 1 1.5 1.5" fill="none" stroke="${col}" stroke-width=".28" stroke-linecap="round"/>`;
  });
  s += `<path d="M0 -3V-2.6" stroke="#3a2008" stroke-width=".5"/><rect x="-.5" y="-3.4" width="1" height=".6" rx=".2" fill="#c99a45" stroke="#3a2008" stroke-width=".15"/>`;   // 巻き鍵の軸
  s += `<ellipse cx="-1.2" cy="-1.6" rx=".6" ry=".32" fill="#ffffff" opacity=".3"/>`;
  return s;
}
const neSpringIn = (p, x, t) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${neSpringBall(p, t)}</g>`;
defSVG("equip/spring_ball", [-4, -7.2, 8, 11.2], () => neSpringBall("d", 0), { canvas: true, dom: true });
defAwake("equip/spring_ball", [[-4, -7.2, 8, 11.2], [-4, -7.2, 8, 11.2], [-5, -7.6, 10, 12]], (a, t) => neSpringBall("d", t), { canvas: true, dom: true });
defSVG("equip/bomb_spring", [-5.6, -5.4, 11.6, 10.8], () => bombRack("r") + neSpringIn("a", -BOMB_RACK_X, 0) + neSpringIn("b", BOMB_RACK_X, 0), { canvas: true, dom: true });
defAwake("equip/bomb_spring", AV_RACK_VB, (a, t) => avRack("r", t) + neSpringIn("a", -BOMB_RACK_X, t) + neSpringIn("b", BOMB_RACK_X, t), { canvas: true, dom: true });
// 爆ぜる点: 真鍮の歯車の形の光 (big = 大ぜんまいの金の光)
defSVG("fx/spring_spark", [-8, -8, 16, 16], (a) => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.4, a.big ? "#ffd84a" : "#8ff0dc", 0.6], [1, "#05303c", 0]])}</defs>
  <circle r="6" fill="url(#$g)"/>${avRing(8, 5.4, (x, y) => `<circle cx="${x}" cy="${y}" r="1" fill="${a.big ? "#fff3b0" : "#e8fff8"}" opacity=".8"/>`)}<circle r="2" fill="#ffffff"/>`, { canvas: true });

/* ---------- 鑿の石工 (ボット) ----------
   equip/bot_chisel (原点 = 体の中心・右向き。白亜の石でできた小さな石工の人形が、左手に鑿・右手に槌を持つ。目が青緑に光る)。
   コマ f (0・1) で槌を振り上げる / 振り下ろす。段 1 = 鑿の刃が光る / 段 2 = 真鍮の前掛け / 段 3 = 金の体と光 */
function neChisel(p, t, f){
  const g1 = t === 3 ? "#fff0a0" : "#e6e2d6", g2 = t === 3 ? "#a8781c" : "#8a857a";
  let s = `<defs>${SV.lin(p + "k", -2, -5, 2, 4, [[0, g1], [1, g2]])}</defs>`;
  if (t === 3) s += avAura(p + "a", 0, -.6, 5.4, 5.6, "#ffd84a", 0.35);
  s += `<path d="M-1.6 4.2L-1.2 1.4H1.2L1.6 4.2Z" fill="url(#$${p}k)" stroke="#06080c" stroke-width=".25"/>`;   // 脚
  s += `<path d="M-2 1.6Q-2.4 -1.4 -1.2 -2H1.2Q2.4 -1.4 2 1.6Z" fill="url(#$${p}k)" stroke="#06080c" stroke-width=".3"/>`;   // 胴
  if (t >= 2) s += `<path d="M-1.4 -.6H1.4L1.2 1.6H-1.2Z" fill="#c99a45" stroke="#3a2008" stroke-width=".2"/>`;   // 前掛け
  s += `<circle cy="-3.4" r="1.6" fill="url(#$${p}k)" stroke="#06080c" stroke-width=".3"/>`;   // 頭
  s += `<path d="M-1.7 -3.8Q0 -5.6 1.7 -3.8Z" fill="#5a4a3a" stroke="#06080c" stroke-width=".2"/>`;   // 帽子
  s += `<circle cx=".7" cy="-3.2" r=".34" fill="#7df9ff"/><circle cx=".7" cy="-3.2" r=".8" fill="#7df9ff" opacity=".25"/>`;   // 目
  // 鑿 (前へ突き出す)
  s += `<path d="M1.4 -.6L4.2 -.2" stroke="#5a4a3a" stroke-width=".55" stroke-linecap="round"/><path d="M4 -.5L5.4 -.1L4 .2Z" fill="${t >= 1 ? "#e8fff8" : "#a0a6b0"}" stroke="#06080c" stroke-width=".15"/>`;
  if (t >= 1) s += `<circle cx="5.2" cy="-.1" r=".9" fill="#7df9ff" opacity=".35"/>`;
  // 槌 (振り上げ / 振り下ろし)
  const ha = f ? -70 : -20;
  s += `<g transform="translate(-1.2 -1) rotate(${ha})"><path d="M0 0H3" stroke="#5a4a3a" stroke-width=".45" stroke-linecap="round"/><rect x="2.6" y="-.8" width="1.4" height="1.6" rx=".25" fill="#52565e" stroke="#06080c" stroke-width=".2"/></g>`;
  s += `<path d="M-1 -4.4Q-.2 -5 .6 -4.9" fill="none" stroke="#ffffff" stroke-width=".3" opacity=".4"/>`;
  return s;
}
defSVG("equip/bot_chisel", [-5.4, -7.4, 11.4, 12.2], (a) => neChisel("n", 0, a.f | 0), { canvas: true, dom: true });
defAwake("equip/bot_chisel", [[-5.4, -7.4, 11.4, 12.2], [-5.4, -7.4, 11.4, 12.2], [-6.6, -8, 13.2, 13.4]], (a, t) => neChisel("n", t, a.f | 0), { canvas: true, dom: true });

/* ---------- 覚醒の追加効果の絵 (ぜんまいの玉・鑿の石工) ---------- */
// 反動 (FXB): はね返る大きな輪
defSVG("fx/awk_recoil", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.4, "#8ff0dc", 0.6], [1, "#05303c", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><circle r="8" fill="none" stroke="#e8fff8" stroke-width="1.2"/><circle r="4.6" fill="none" stroke="#ffd84a" stroke-width="1"/><circle r="2" fill="#ffffff"/>`, { canvas: true });
// 欠け飛び (FXB): 石の欠けが飛び散る
defSVG("fx/awk_chip", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.85], [0.4, "#e6e2d6", 0.5], [1, "#3a3630", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${avRing(6, 8, (x, y) => `<path d="M${x} ${y}l1.4 -1l.8 1.6l-1.6 .6Z" fill="#f4f0e4" stroke="#5a564c" stroke-width=".3"/>`)}<circle r="2.2" fill="#ffffff"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (ぜんまいの玉・鑿の石工) ---------- */
const awiSpiral = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0a1 1 0 1 1 1 1a2 2 0 1 1 -2 -2a3 3 0 1 1 3 3a4 4 0 1 1 -4 -4" fill="none" stroke="${c}" stroke-width="${nf(1.3 / s)}" stroke-linecap="round"/>`;
const awiMason = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-4" r="2" fill="${c}" stroke="#06080c" stroke-width=".5"/><path d="M-2.4 3L-1.6 -2H1.6L2.4 3Z" fill="${c}" stroke="#06080c" stroke-width=".5"/><path d="M1.6 -1L5 -.4" stroke="#5a4a3a" stroke-width=".9"/><path d="M4.8 -1L6.6 -.3L4.8 .3Z" fill="#e8fff8"/></g>`;
awi("bomb_spring", 1, `${awiSpiral(12, 12, 1.4, "#8ff0dc")}<circle cx="12" cy="12" r="4" fill="#e8fff8" opacity=".8"/><circle cx="12" cy="12" r="1.6" fill="#ffffff"/>`);
awi("bomb_spring", 2, `${awiSpiral(12, 12, 1.4, "#8ff0dc")}<g transform="translate(12 12) scale(-1 -1) translate(-12 -12)">${awiSpiral(12, 12, 1.4, "#ffd84a")}</g>`);
awi("bomb_spring", 3, `${awiSpiral(12, 12, 2.1, "#ffd84a")}<circle cx="12" cy="12" r="2.4" fill="#ffffff"/>`);
awi("bot_chisel", 1, `${awiMason(9, 13, 1.3, "#e6e2d6")}<path d="M18 6l2 -1.4l1 2.2l-2.2 .8Z M20 11l1.6 1l-1.2 1.6l-1.4 -1Z" fill="#f4f0e4" stroke="#5a564c" stroke-width=".5"/>`);
awi("bot_chisel", 2, `${awiMason(8, 13, 1.1, "#e6e2d6")}<path d="M14 9L20 5M14 11L20 16" stroke="#7df9ff" stroke-width="1.6" stroke-linecap="round"/><rect x="19" y="3" width="3" height="3" fill="#e8fff8"/><rect x="19" y="14.5" width="3" height="3" fill="#e8fff8"/>`);
awi("bot_chisel", 3, `${awiMason(12, 13, 1, "#ffd84a")}${avRing(8, 9.6, (x, y) => `<rect x="${nf(11 + x)}" y="${nf(11 + y)}" width="2" height="2" fill="#ffd84a"/>`)}`);

/* ---------- 電信の打鍵砲 (機首) ----------
   equip/gun_morse (原点 = スロット、+x が前)。真鍮の台に黒い打鍵のつまみ、前に銅線を巻いた送信の筒と碍子。
   段 1 = 筒の線が光る / 段 2 = 電線が 2 本 / 段 3 = 金の台と光 */
function neMorse(p, t){
  let s = `<defs>${DP_HB()}${SV.lin(p + "b", 0, -3, 0, 3, t === 3 ? NE_GOLD : [[0, "#f0d08a"], [0.5, "#c99a45"], [1, "#5a3a10"]])}${SV.lin(p + "c", 0, -1.6, 0, 1.6, [[0, "#f0a070"], [0.5, "#b0602a"], [1, "#4a1c08"]])}</defs>
    ${dpHub()}`;
  s += `<rect x="1.2" y="-2.6" width="6" height="5.2" rx=".8" fill="url(#$${p}b)" stroke="#3a2008" stroke-width=".3"/>`;   // 台
  s += `<path d="M2.4 -1.4L6.4 -.4" stroke="#2a2e38" stroke-width=".7"/><circle cx="6.4" cy="-.4" r="1" fill="#1a1c22" stroke="#c99a45" stroke-width=".25"/>`;   // 打鍵のつまみ
  s += `<rect x="7" y="-1.6" width="7.4" height="3.2" rx=".6" fill="url(#$${p}c)" stroke="#2a0c04" stroke-width=".25"/>`;   // 送信の筒
  for (let j = 0; j < 6; j++) s += `<path d="M${nf(7.8 + j * 1.1)} -1.5V1.5" stroke="${t >= 1 ? "#8ff0dc" : "#e0a070"}" stroke-width=".28" opacity=".85"/>`;   // 巻いた銅線
  s += `<path d="M14.4 -1.2Q15.6 0 14.4 1.2" fill="#e8eef4" stroke="#8a929e" stroke-width=".25"/>`;   // 碍子
  const w = t >= 2 ? [-2.6, 2.6] : [-2.6];
  w.forEach(y => { s += `<path d="M3 ${nf(y)}Q8 ${nf(y + (y < 0 ? -1 : 1))} 14.6 ${nf(y * .5)}" fill="none" stroke="#c99a45" stroke-width=".35"/>`; });   // 電線
  if (t === 3) s += avAura(p + "a", 8, 0, 7, 4.6, "#ffd84a", 0.35);
  return s;
}
defSVG("equip/gun_morse", [-1, -4.4, 17.2, 8.8], () => neMorse("o", 0), { canvas: true, dom: true });
defAwake("equip/gun_morse", [[-1, -4.4, 17.2, 8.8], [-1, -4.4, 17.2, 8.8], [-1, -5.4, 18.2, 10.8]], (a, t) => neMorse("o", t), { canvas: true, dom: true });

/* ---------- 鉄の熊手 (両翼) ----------
   翼の熊手 equip/rake_iron_one (原点 = 付け根、+x が前、-y が外側)。緋木の柄の先に、鉄の爪が櫛のように並ぶ。
   打ち込んだ爪は fx/rake_tine。段 1 = 爪の先が青緑 / 段 2 = 爪が増える / 段 3 = 金の爪と光 */
function neRakeOne(p, t, lo){
  let s = `<defs>${dvG(p + "mt", -1.6, 1.6, DV_MOUNT, lo)}${neG(p + "h", -.5, .5, [[0, "#c0603a"], [1, "#3a1008"]], lo)}${neG(p + "k", -1.6, 1.6, t === 3 ? [[0, "#fff6c8"], [0.5, "#ffd84a"], [1, "#8a5a08"]] : [[0, "#c8ced8"], [0.5, "#6a707c"], [1, "#22262e"]], lo)}</defs>`;
  s += `<path d="M2 -.45L10.4 -.45L10.4 .45L2 .45Z" fill="url(#$${p}h)" stroke="#2a0c04" stroke-width=".2"/>`;   // 柄
  s += `<rect x="10" y="-2.6" width="1.2" height="5.2" rx=".3" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".22"/>`;   // 爪の根もと
  const n = t >= 2 ? 6 : 4;
  for (let j = 0; j < n; j++){
    const y = -2.2 + j * 4.4 / (n - 1);
    s += `<path d="M11 ${nf(y - .3)}L13.6 ${nf(y)}L11 ${nf(y + .3)}Z" fill="url(#$${p}k)" stroke="#0c1018" stroke-width=".15"/>`;
    if (t >= 1) s += `<circle cx="13.4" cy="${nf(y)}" r=".3" fill="${t === 3 ? "#ffffff" : "#8ff0dc"}"/>`;
  }
  if (t === 3) s += avAura(p + "x", 11.6, 0, 3.6, 3.8, "#ffd84a", 0.35);
  s += `<rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${p}mt)" stroke="#c9d6e2" stroke-width=".35"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
  return s;
}
const RAKE_VB = [-2, -3.6, 16.2, 7.2];
defSVG("equip/rake_iron_one", RAKE_VB, (a) => neRakeOne("r", 0, !!a.lo), { canvas: true, dom: true });
defAwake("equip/rake_iron_one", [RAKE_VB, RAKE_VB, [-2, -4.6, 17.2, 9.2]], (a, t) => neRakeOne("r", t, !!a.lo), { canvas: true, dom: true });
const neRakePair = t => `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${neRakeOne("u", t, false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${neRakeOne("l", t, true)}</g>`;
defSVG("equip/rake_iron", [-2, -24, 16.2, 48], () => neRakePair(0), { dom: true });
defAwake("equip/rake_iron", [[-2, -24, 16.2, 48], [-2, -24, 16.2, 48], [-2, -25, 17.2, 50]], (a, t) => neRakePair(t), { dom: true });
// 打ち込んだ爪 (+x が かき寄せる向き。鉄の爪と、かいた土ぼこり)
defSVG("fx/rake_tine", [-6, -4, 12, 8], (a) => `<defs>${SV.radBox("g", [[0, "#e0c8a0", 0.55], [0.6, a.big ? "#ffd84a" : "#a35a2c", 0.25], [1, "#2a1808", 0]])}${SV.lin("k", 0, -1, 0, 1, a.big ? [[0, "#fff6c8"], [1, "#8a5a08"]] : [[0, "#c8ced8"], [1, "#22262e"]])}</defs>
  <ellipse cx="-1.4" rx="4.6" ry="3.4" fill="url(#$g)"/><path d="M3.6 -.9L-3 0L3.6 .9Z" fill="url(#$k)" stroke="#0c1018" stroke-width=".3"/><circle cx="-3" r=".6" fill="${a.big ? "#ffffff" : "#8ff0dc"}"/>`, { canvas: true });

/* ---------- 覚醒の追加効果の絵 (電信の打鍵砲・鉄の熊手) ---------- */
// 雑音 (FXB): ぎざぎざの電気の輪
defSVG("fx/awk_static", FXB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.45, "#8ff0dc", 0.45], [1, "#0e2e2a", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/><path d="M-9 0L-6 -3L-3 2L0 -4L3 3L6 -2L9 0" fill="none" stroke="#ffffff" stroke-width=".9"/><path d="M-7 5L-4 3L-1 6L2 3L5 6L8 4" fill="none" stroke="#5fc9b4" stroke-width=".7"/><path d="M-7 -6L-4 -4L-1 -7L2 -4L5 -7" fill="none" stroke="#5fc9b4" stroke-width=".7"/>`, { canvas: true });
// 土くれ (FXB): 茶色の土くれが四方へはじける
defSVG("fx/awk_clod", FXB, () => `<defs>${SV.radBox("c", [[0, "#f0d8b0", 0.9], [0.45, "#a35a2c", 0.45], [1, "#2a1808", 0]])}</defs>
  <circle r="12" fill="url(#$c)"/>${[0, 1, 2, 3, 4, 5].map(j => { const a = j * Math.PI / 3 + 0.3; return `<path d="M${nf(Math.cos(a) * 6)} ${nf(Math.sin(a) * 6 - 1)}l1.6 -.4l.6 1.4l-1.2 1.2l-1.4 -.6Z" fill="#7a4a24" stroke="#2a1808" stroke-width=".3"/>`; }).join("")}<circle r="3" fill="none" stroke="#ffffff" stroke-width=".8"/>`, { canvas: true });

/* ---------- 覚醒の追加効果のアイコン (電信の打鍵砲・鉄の熊手) ---------- */
const awiMorse = (y, c) => `<circle cx="4" cy="${y}" r="1.4" fill="${c}"/><path d="M8 ${y}H14" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="${y}" r="1.4" fill="${c}"/>`;
const awiRake = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 0H2" stroke="#a35a2c" stroke-width="1.4"/><path d="M2 -4V4" stroke="${c}" stroke-width="1.4"/><path d="M2 -4H5M2 -1.3H5M2 1.3H5M2 4H5" stroke="${c}" stroke-width="1"/></g>`;
awi("gun_morse", 1, `${awiMorse(12, "#8ff0dc")}<path d="M10 4L12 7L14 4L16 7M8 18L10 21L12 18L14 21" fill="none" stroke="#ffffff" stroke-width="1"/>`);
awi("gun_morse", 2, `${awiMorse(8, "#8ff0dc")}${awiMorse(16, "#5fc9b4")}`);
awi("gun_morse", 3, `${awiMorse(5, "#ffd84a")}${awiMorse(12, "#ffd84a")}${awiMorse(19, "#ffd84a")}`);
awi("rake_iron", 1, `${awiRake(10, 12, 1.2, "#8a929e")}<circle cx="19" cy="7" r="1.6" fill="#a35a2c"/><circle cx="20" cy="15" r="1.3" fill="#7a4a24"/><circle cx="16" cy="19" r="1.1" fill="#a35a2c"/>`);
awi("rake_iron", 2, `${awiRake(10, 7, 1, "#8a929e")}${awiRake(10, 17, 1, "#5fc9b4")}`);
awi("rake_iron", 3, `${awiRake(11, 12, 2, "#ffd84a")}<path d="M3 21H21" stroke="#a35a2c" stroke-width="1.1"/>`);
