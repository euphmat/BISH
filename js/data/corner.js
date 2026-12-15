"use strict";
/* =========================================================
   data/corner.js - 四隅の星と、専用強化のショップ (ユーザーの指示)

   はじまりの星 (宇宙基地のある星) のまわりの ななめ 4 か所に、小さな星を置く。どれも新しい素材 2 種でできている
     左上「隕鉄の星」(星屑・隕鉄)   → メインウェポンのショップ
     右上「月の星」  (月砂・月長石) → サブウェポンのショップ
     左下「蜜の星」  (蜜蝋・琥珀)   → ボットのショップ
     右下「火薬の星」(硫黄・硝石)   → ボムのショップ
   - 星のブロックを全部壊すと、その場所にショップが建つ (state.cxShop。建ったら消えない)。自機がショップに入ると画面が開く (ui/corner-shop.js)
   - ショップでは、その枠の装備の専用強化 (CX) を Lv1〜5 まで買える。値段はフラグメント + その星の素材 2 種。
     素材は倉庫と積み荷のどちらからでも払える (掘ってすぐ買える: cxPay)
   - 専用強化は 30 の装備に 1 つずつ。どれも覚醒とは別の向きの、絵のある攻撃を 1 つ足す。付けている装備の分だけ効く
     (自機・サブ機・オプションのどれでも)。働きは game/corner.js・絵は svg/corner.js・描画は render/corner.js
   - 星の大きさは、その星の素材が専用強化の値段でちょうど CX_SHARE (約 72%) 使われるように、ブロックの数から決める
     (check.js の「10. バランス」: どの素材も 68〜75% を使う)。星は四隅の星の素材の分だけ大きくなる (惑星のブロックは 13 万まで)
   - 四隅の星のブロックは地表の地層 (LAYER 0) に数える = 持ち帰ると共鳴が溜まり、フラグメントになる。
     専用強化のフラグメントの値段 (CX_FRAG) は、その分 (ブロック 1 つで約 12) と釣り合うようにしてある
   - 四隅の星があるのは、はじまりの星だけ (ネオンの星には無い。買った専用強化はどの星でも効く)
   - 古いセーブの惑星もそのまま読める: 四隅の星のセルは前は何もない宇宙だったので、破壊のビットマップの中身は変わらない (PLANET_VER は上げない)
   ========================================================= */

const CX_MAX = 5;          // 専用強化の段の上限
const CX_SHARE = 0.715;    // 星の素材のうち、専用強化の値段に使う割合 (68〜75% の真ん中あたり)
const CORNER_OFF = 184;    // 星の中心の、惑星の中心からのずれ (セル。x と y の両方。原点からおよそ 260 ブロック)
// 1 段ずつの素材の値段 (殻 = 外側の素材 / 芯 = 内側の固い素材)・フラグメント
const CX_SHELL = [1, 2, 3, 4, 6];
const CX_CORE = [0, 1, 2, 3, 4];
const CX_FRAG = [20, 40, 70, 110, 160];

/* 四隅の星 (sx, sy = ななめの向き。y は下が +)。slot = ショップで売る専用強化の枠・keys = 売る専用強化 (装備のキー。下の CX)
   (このファイルは惑星の生成より前に読むので、装備の表 EQUIPS はまだ無い。星の大きさは keys の数で決める) */
const CORNERS = [
  { key: "meteor", name: "隕鉄の星", shop: "隕鉄の工房", slot: "nose", shell: "stardust", core: "meteor",    sx: -1, sy: -1, color: "#9fb0e8",
    keys: ["drill_starter", "gun_water", "ray_ice", "drill_copper", "ray_prism", "drill_steam", "pile_iron", "gun_magma"] },
  { key: "moon",   name: "月の星",   shop: "月の工房",   slot: "wing", shell: "moonsand", core: "moonstone", sx: 1,  sy: -1, color: "#d8e8ff",
    keys: ["blade_leaf", "gun_sand", "boom_coral", "gun_snow", "hammer_bedrock", "flame_coal", "saw_iron"] },
  { key: "honey",  name: "蜜の星",   shop: "蜜の工房",   slot: "bot",  shell: "wax",      core: "amber",     sx: -1, sy: 1,  color: "#ffc455",
    keys: ["bot_cloud", "bot_flower", "bot_worm", "bot_trilo", "bot_ammo", "bot_ptera", "bot_rex", "bot_turret", "bot_bell"] },
  { key: "powder", name: "火薬の星", shop: "火薬の工房", slot: "bomb", shell: "sulfur",   core: "niter",     sx: 1,  sy: 1,  color: "#f0e04a",
    keys: ["bomb_soil", "bomb_mushroom", "bomb_fruit", "bomb_moss", "bomb_blast", "bomb_auger"] },
];
const CORNER_SLOT_NAME = { nose: "メインウェポン", wing: "サブウェポン", bot: "ボット", bomb: "ボム" };
const CX_L = (a, b, c, d, e) => [a, b, c, d, e];

/* 専用強化の表 (キー = 装備のキー)。name: 名前 / desc: 小さな解説 (12 字まで・数字は書かない・どれも別の文) / kind: 働きの形 (game/corner.js)
   数字は 1 つの数 (どの段も同じ) か、段ごとの [Lv1, …, Lv5]。pct: 付けた装備の威力の何 % (ボムは爆弾の威力の何 %)
   kind:
     shot  飛ぶもの (n 発・spread = 広がり・speed・range・r・pierce = 当たれる数)。drill = 飛びながら掘り続ける / far = 遠いほど強い (倍率) /
           bounce = 当たるたびに向きを変えて跳ねる / home = 近くのブロックを追う / grav = 惑星へ山なりに落ちる / ret = 戻ってくる /
           endR = 飛び終わりの爆発 / zr・zsec・zhz = 飛び終わりに残るもの / split・depth = 飛び終わりに分かれる数と、分かれ続ける回数 / down = 惑星の中心へ向かう
     zone  残るもの (前のブロックに置く。r・sec・hz)。strike = 1 回に雷 (雨) を落とすブロックの数 / throw = 雪玉を投げる (tsp・trange・tr)
     late  少しあとに砕ける (delay 秒後に r の爆発)
     line  まっすぐ続く衝撃 (n 回・step ずつ先へ・gap 秒おき)
     nova  まわりを打つ (r)。echo = あとから響く回数 (gap 秒おき)
     orbit 船のまわりを回る (n 個・R = 回る半径・r・hz = 1 秒に当てる回数)
     bees  蜂が遠くの素材を運んでくる (n 匹が同時に・ボットの回収範囲 × rangeK まで)
     scatter まわりに遅れて落ちる (n 個・R の内・r)
     chain 爆発がとび移る (n 回・hop の距離・gap 秒おき)
   ボムの専用強化は、爆弾が爆発したときに出る。ボットの専用強化はボットのまわりから出る */
const CX = {
  /* ---------- メインウェポン (隕鉄の星) ---------- */
  drill_starter: { name: "ロケットドリル", desc: "大ドリルが飛んで掘る", kind: "shot", drill: 1, cd: 3, speed: 240, range: CX_L(180, 210, 240, 270, 300), r: CX_L(10, 11, 12, 13, 14), pierce: CX_L(6, 8, 10, 12, 15), pct: CX_L(60, 75, 90, 105, 120), color: "#ffb347" },
  gun_water:     { name: "遠当て",         desc: "遠くほど強く当たる",   kind: "shot", cd: CX_L(0.9, 0.85, 0.8, 0.75, 0.7), speed: 640, range: CX_L(220, 250, 280, 310, 340), r: 5, pierce: 1, far: CX_L(1, 1.3, 1.6, 1.9, 2.2), endR: 10, pct: CX_L(40, 50, 60, 70, 80), color: "#6cc6ff" },
  ray_ice:       { name: "氷山崩し",       desc: "氷山が崩れ落ちる",     kind: "late", cd: 3.2, range: 170, delay: 1.1, r: CX_L(30, 34, 38, 42, 46), pct: CX_L(80, 100, 120, 140, 160), color: "#bfefff" },
  drill_copper:  { name: "避雷針",         desc: "避雷針に雷が落ちる",   kind: "zone", cd: 5, range: 150, r: CX_L(60, 66, 72, 78, 84), sec: CX_L(3, 3.5, 4, 4.5, 5), hz: 3, strike: CX_L(2, 2, 3, 3, 4), pct: CX_L(40, 50, 60, 70, 80), color: "#ffc06a" },
  ray_prism:     { name: "反射鏡",         desc: "光が跳ねて走る",       kind: "shot", cd: 1.6, speed: 700, range: 420, r: 4, pierce: CX_L(3, 4, 5, 6, 7), bounce: 1, pct: CX_L(45, 55, 65, 75, 85), color: "#f6a8ff" },
  drill_steam:   { name: "間欠泉",         desc: "地から蒸気が噴く",     kind: "zone", cd: 4, range: 140, r: CX_L(26, 29, 32, 35, 38), sec: 2.5, hz: CX_L(2, 2.5, 3, 3.5, 4), pct: CX_L(50, 60, 70, 80, 90), color: "#e8eef2" },
  pile_iron:     { name: "衝撃波",         desc: "衝撃が地を貫く",       kind: "line", cd: 2.5, range: 120, n: CX_L(4, 5, 6, 7, 8), step: 26, r: 18, gap: 0.07, pct: CX_L(70, 85, 100, 115, 130), color: "#c9d2e0" },
  gun_magma:     { name: "火山弾",         desc: "火山弾が降りそそぐ",   kind: "shot", cd: 3, n: CX_L(2, 2, 3, 3, 4), spread: 0.5, speed: 300, range: 320, r: 8, pierce: 1, grav: 1, endR: CX_L(22, 25, 28, 31, 34), pct: CX_L(60, 72, 85, 97, 110), color: "#ff6a2a" },

  /* ---------- サブウェポン (月の星) ---------- */
  blade_leaf:     { name: "葉の渦",   desc: "葉の渦が身を守る",       kind: "orbit", n: CX_L(2, 3, 3, 4, 5), R: 46, r: 9, hz: 3, pct: CX_L(30, 40, 50, 60, 70), color: "#7fdc62" },
  gun_sand:       { name: "流砂",     desc: "流砂が地を呑む",         kind: "zone", cd: 4.5, range: 150, r: CX_L(34, 38, 42, 46, 50), sec: 3, hz: 3, pct: CX_L(30, 37, 45, 52, 60), color: "#e8c178" },
  boom_coral:     { name: "群れ珊瑚", desc: "小さな輪が群れ飛ぶ",     kind: "shot", cd: 2.6, n: CX_L(3, 3, 4, 4, 5), spread: 0.7, speed: 320, range: 160, r: 7, pierce: 4, ret: 1, pct: CX_L(35, 45, 55, 65, 75), color: "#ff8f86" },
  gun_snow:       { name: "雪だるま", desc: "雪だるまが雪玉を投げる", kind: "zone", cd: 5, range: 150, r: 16, sec: CX_L(4, 4.5, 5, 5.5, 6), hz: CX_L(1.5, 1.75, 2, 2.25, 2.5), throw: 1, tsp: 360, trange: 150, tr: 6, pct: CX_L(40, 50, 60, 70, 80), color: "#f4fbff" },
  hammer_bedrock: { name: "大地震",   desc: "足元を大きく揺らす",     kind: "nova", cd: 4, r: CX_L(60, 68, 76, 84, 92), echo: CX_L(1, 1, 2, 2, 3), gap: 0.35, pct: CX_L(50, 62, 75, 87, 100), color: "#b7a6dc" },
  flame_coal:     { name: "火の鳥",   desc: "火の鳥が追いかける",     kind: "shot", cd: 2.2, speed: 280, range: 360, r: 9, pierce: CX_L(3, 4, 5, 6, 7), home: 180, pct: CX_L(45, 56, 67, 78, 90), color: "#ff9a3c" },
  saw_iron:       { name: "丸ノコ",   desc: "刃が刺さって削る",       kind: "shot", cd: 2.4, speed: 420, range: 180, r: 8, pierce: 1, zr: 14, zsec: CX_L(1.5, 2, 2.5, 3, 3.5), zhz: 6, pct: CX_L(30, 37, 45, 52, 60), color: "#d9dde4" },

  /* ---------- ボット (蜜の星) ---------- */
  bot_cloud:  { name: "にわか雨",   desc: "雨雲が雨を降らす",   kind: "zone", cd: 5, range: 140, r: 50, sec: 3, hz: 4, strike: CX_L(3, 4, 4, 5, 6), pct: CX_L(30, 37, 45, 52, 60), color: "#9fd0ff" },
  bot_flower: { name: "ミツバチ",   desc: "蜂が素材を運ぶ",     kind: "bees", cd: CX_L(2.2, 2, 1.8, 1.6, 1.4), n: CX_L(1, 2, 2, 3, 4), rangeK: CX_L(1.2, 1.35, 1.5, 1.65, 1.8), fly: 0.9, color: "#ffd23f" },
  bot_worm:   { name: "子虫",       desc: "子虫が掘り進む",     kind: "shot", cd: 3, n: 2, spread: 1.2, drill: 1, speed: 120, range: CX_L(120, 140, 160, 180, 200), r: 6, pierce: CX_L(6, 8, 10, 12, 14), pct: CX_L(40, 50, 60, 70, 80), color: "#e59a6b" },
  bot_trilo:  { name: "甲羅転がし", desc: "甲羅が転がり砕く",   kind: "shot", cd: 2.6, drill: 1, speed: 200, range: 160, r: 9, pierce: CX_L(4, 5, 7, 8, 10), pct: CX_L(50, 60, 70, 80, 90), color: "#c8a36a" },
  bot_ammo:   { name: "渦潮",       desc: "渦が巻いて削る",     kind: "zone", cd: 4, range: 140, r: CX_L(30, 34, 38, 42, 46), sec: 2.5, hz: 4, pct: CX_L(30, 37, 45, 52, 60), color: "#5fd0d8" },
  bot_ptera:  { name: "急降下",     desc: "空から急降下する",   kind: "shot", cd: 2.4, speed: 520, range: 200, r: 7, pierce: 1, endR: CX_L(24, 27, 30, 33, 36), pct: CX_L(70, 85, 100, 115, 130), color: "#d8b48a" },
  bot_rex:    { name: "咆哮",       desc: "吠えて岩を砕く",     kind: "nova", cd: 3.5, r: CX_L(50, 57, 65, 72, 80), echo: 0, gap: 0.3, pct: CX_L(60, 75, 90, 105, 120), color: "#ff7a5a" },
  bot_turret: { name: "迫撃砲",     desc: "砲弾が山なりに飛ぶ", kind: "shot", cd: 2.8, speed: 280, range: 260, r: 6, pierce: 1, grav: 1, endR: CX_L(20, 23, 26, 29, 32), pct: CX_L(60, 72, 85, 97, 110), color: "#e8d27a" },
  bot_bell:   { name: "共鳴",       desc: "鈴の音が響き渡る",   kind: "nova", cd: 4, r: CX_L(44, 49, 54, 59, 64), echo: CX_L(1, 2, 2, 3, 3), gap: 0.4, pct: CX_L(40, 50, 60, 70, 80), color: "#f1c27a" },

  /* ---------- ボム (火薬の星) ---------- */
  bomb_soil:     { name: "大分裂",   desc: "子爆弾が分かれ続ける", kind: "shot", n: CX_L(2, 3, 3, 4, 4), spread: 6.283, speed: 220, range: 90, r: 6, pierce: 1, grav: 1, endR: CX_L(16, 18, 20, 22, 24), split: 2, depth: CX_L(1, 1, 2, 2, 3), pct: CX_L(40, 50, 60, 70, 80), color: "#b98a5a" },
  bomb_mushroom: { name: "破裂胞子", desc: "胞子が四方へ飛ぶ",     kind: "shot", n: CX_L(5, 6, 7, 8, 9), spread: 6.283, speed: 260, range: 120, r: 5, pierce: 2, endR: 10, pct: CX_L(30, 37, 45, 52, 60), color: "#d8f070" },
  bomb_fruit:    { name: "熟れ落ち", desc: "実が遅れて落ちる",     kind: "scatter", n: CX_L(3, 4, 5, 6, 7), R: 80, r: 18, delay: 0.5, pct: CX_L(40, 50, 60, 70, 80), color: "#ff6d78" },
  bomb_moss:     { name: "光苔",     desc: "光る苔が残って削る",   kind: "zone", r: CX_L(28, 31, 34, 37, 40), sec: CX_L(3, 3.5, 4, 4.5, 5), hz: 3, pct: CX_L(20, 25, 30, 35, 40), color: "#8cf0a0" },
  bomb_blast:    { name: "誘爆",     desc: "爆発が連なっていく",   kind: "chain", n: CX_L(2, 3, 4, 5, 6), hop: 48, r: 22, gap: 0.18, pct: CX_L(40, 50, 60, 70, 80), color: "#ffb347" },
  bomb_auger:    { name: "掘削弾",   desc: "地の底へ掘り進む",     kind: "shot", n: CX_L(1, 1, 2, 2, 3), spread: 0.5, down: 1, drill: 1, speed: 140, range: CX_L(120, 140, 160, 180, 200), r: 8, pierce: CX_L(6, 8, 10, 12, 14), pct: CX_L(40, 50, 60, 70, 80), color: "#c0c8d4" },
};
const CX_KEYS = Object.keys(CX);

// 星 k の素材の数 (殻・芯)。専用強化の値段を CX_SHARE で割って決める (= どの素材もちょうど約 72% 使う)
function cornerNeed(k){
  const n = CORNERS[k].keys.length, sh = CX_SHELL.reduce((a, b) => a + b, 0), co = CX_CORE.reduce((a, b) => a + b, 0);
  return { shell: Math.round(n * sh / CX_SHARE), core: Math.round(n * co / CX_SHARE) };
}
// 表を整える (どの段の数字も読めるように・与ダメージの数字の色・どの星のものか・値段)。装備の表のあとで 1 回: game/corner.js が呼ぶ
function cxLoad(){
  CX_KEYS.forEach((k, i) => {
    const u = CX[k], e = EQUIPS[k];
    u.key = k; u.i = i; u.eq = e;
    u.popO = { kind: e.popKind || e.kind };
    u.corner = CORNERS.findIndex(c => c.keys.includes(k));
    const C = CORNERS[u.corner];
    u.cost = CX_FRAG.map((f, l) => { const c = { [FRAG_KEY]: f }; if (CX_SHELL[l]) c[C.shell] = CX_SHELL[l]; if (CX_CORE[l]) c[C.core] = CX_CORE[l]; return c; });
  });
}
// 段 lv (1〜5) の数字
const cxv = (u, f, lv) => { const v = u[f]; return Array.isArray(v) ? v[clamp(lv, 1, CX_MAX) - 1] : v; };
// 買ってある段 (0 = まだ)
const cxLv = k => clamp(Math.floor((state.cx || {})[k]) || 0, 0, CX_MAX);

/* ---------- 星の場所 ---------- */
const cornerOn = () => STAGE === 0;   // 四隅の星があるのは、はじまりの星だけ
const cornerCX = k => CORNERS[k].sx * CORNER_OFF * BS + BS / 2;   // 中心のワールド座標
const cornerCY = k => CORNERS[k].sy * CORNER_OFF * BS + BS / 2;
// (ブロックの大きさ BS は data/planet.js にあり、このファイルのあとで決まるので、生成のときに入れる)
let CORNER_PULL = 0;     // この距離の内の落とし物は、惑星ではなく四隅の星へ落ちる (18 ブロック。四隅の星の重力: game/drops.js)
let CORNER_SHOP_R = 0;   // ショップに入ったとみなす距離 (自機の中心から 3.2 ブロック)
const CORNER_CELLS = [];        // 星ごとのセルの番号 (Int32Array。生成のときに作る)
// (x, y) が四隅の星 k の重力の内なら k (無ければ -1)。毎フレーム落とし物ごとに呼ぶので、四隅の向きだけを見る
function cornerNear(x, y){
  if (!cornerOn()) return -1;
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, c = CORNER_OFF * BS;
  if (ax - c > CORNER_PULL || c - ax > CORNER_PULL || ay - c > CORNER_PULL || c - ay > CORNER_PULL) return -1;
  const k = (y < 0 ? 0 : 2) + (x < 0 ? 0 : 1), dx = x - cornerCX(k), dy = y - cornerCY(k);
  return dx * dx + dy * dy < CORNER_PULL * CORNER_PULL ? k : -1;
}

/* 生成 (data/planet.js の generatePlanet から。はじまりの星だけ)
   星の中心のまわりのセルを「中心からの距離 + 少しのでこぼこ」の近い順に並べ、殻と芯の数 (cornerNeed) だけ取る
   = 形は丸くでこぼこで、素材の数はいつも同じ */
function cornerGenerate(){
  CORNER_PULL = 18 * BS; CORNER_SHOP_R = 3.2 * BS;
  for (let k = 0; k < CORNERS.length; k++){
    const C = CORNERS[k], need = cornerNeed(k), tot = need.shell + need.core, R = Math.ceil(Math.sqrt(tot / Math.PI)) + 3;
    const cx = GC + C.sx * CORNER_OFF, cy = GC + C.sy * CORNER_OFF, list = [];
    for (let gy = cy - R; gy <= cy + R; gy++) for (let gx = cx - R; gx <= cx + R; gx++){
      const dx = gx - cx, dy = gy - cy, a = Math.atan2(dy, dx);
      const bump = 0.9 * Math.sin(a * 3 + k) + 0.5 * Math.sin(a * 5 + k * 2) + 0.35 * (hash2(gx, gy, 911 + k) - 0.5);
      list.push([gy * D + gx, Math.hypot(dx, dy) + bump]);
    }
    list.sort((p, q) => p[1] - q[1]);
    const cells = new Int32Array(tot), sh = MAT_ID[C.shell], co = MAT_ID[C.core];
    for (let q = 0; q < tot; q++){
      const i = list[q][0];
      ORIG[i] = q < need.core ? co : sh;   // (近いほうから芯・殻)
      LAYER[i] = 0;                                   // 地表の地層に数える (持ち帰ると共鳴になる)
      cells[q] = i;
    }
    CORNER_CELLS[k] = cells;
  }
}
// 星 k に残っているブロックの数 (四隅の星の素材は その星にしか無いので、素材ごとの残り MAT_LEFT で数える)
const cornerLeft = k => MAT_LEFT[MAT_ID[CORNERS[k].shell]] + MAT_LEFT[MAT_ID[CORNERS[k].core]];
const cornerBuilt = k => !!(state.cxShop || [])[k];
