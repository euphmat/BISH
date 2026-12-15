"use strict";
/* =========================================================
   data/planet.js - はじまりの星 (約10万ブロック)

   前作の「地表 → 地層 → 中心」の同心円ではなく、ぐるりと6つの地方 (バイオーム) が並ぶ星。
     花の草原 / 世界樹の森 / 虹晶の雪嶺 / ヒカリダケの湿原 / さんごの海 / 遺跡の林 (地表の飾りは data/planet-origin.js)
   地表からは大樹が宇宙へ枝を伸ばし、空には雲のブロックが浮かぶ。
   地中には曲がりくねった洞窟 (苔むした壁・水晶・キノコ)、石炭の筋、鉱石、化石。洞窟はすべて水で満ちている (ユーザーの指示)。
   地面のところどころに岩の露頭 (石・石炭の筋・鉄・銅・化石。ブースター・増設基地・化石の図鑑に使う: ユーザーの指示で足した)。
   中心には光る「星核」があり、水晶と岩盤がそれを包む。
   真上 (花の草原) のすぐ上に宇宙基地が浮かぶ (BASE_Y。まわりの木は生やさない)。その上に化石の博物館 (svg/fossil.js の MUS_*)。
   左・右・下には増設基地を建てられる (OUT_ANGS。まわりの木は生やさない)

   - 形と素材は座標から決まる (シード固定)。セーブには「壊したセル」のビットマップだけを持つ
   - 小さい惑星なので全セルの素材・HP・明るさを配列でそのまま持つ
   - 明るさ (LIGHT): 空気からの距離 (1〜4)。深いブロックほど暗く描き、掘った穴の縁が明るく浮かぶ
   - 水は惑星の中心へ向かって流れる (game/water.js)。流れた水は ORIG を書き換えるので、生まれたときの素材は GEN に残す
   - 壊したブロックの跡には何も描かない (奥の壁は無い = 宇宙が見える。ユーザーの指示)
   ========================================================= */

const BS = 24;               // ブロック1辺 (ワールド単位)
/* 星 (ステージ。ユーザーの指示: 星核砲で大水晶を砕くと、基地ごと次の星へ旅立つ。game/cannon.js の starTravel)
   いまの星は state.stage (0 = はじまりの星)。地方・地層・洞窟のしくみは同じで、地形 (シード)・素材・見た目 (theme) が変わる
     liq = 流れる素材 (洞窟と海を満たす: LIQ) / biomes = 地方の名前 (省くと BIOMES の名前のまま)
     gen = その星だけの生成の版 (その星の生成を変えたら上げる。惑星のセーブの名前に付く = PLANET_KEY。ほかの星のセーブは読めるまま)
     theme "neon" = ネオンの星 (ユーザーの指示: Ender Magnolia を参考に本格的に): 霧に沈むネオンの工業都市。素材は 30 種まるごと別
                    (data/materials.js の star: 1)・生成は data/planet-neon.js・ブロックの縁は霧に照らされた光 (render/blocks.js の neonCell)・
                    空は霧の宙域と青白い月 (render/draw.js の drawNeonSky)・大気は青緑の霧 */
const STARS = [
  { key: "origin", name: "はじまりの星", seed: 7, theme: "", liq: "water" },
  { key: "neon", name: "ネオンの星", seed: 23, theme: "neon", liq: "fume", gen: 2,
    biomes: ["霧の下町", "緋の樹海", "尖塔の山脈", "瘴気の沼", "霧の海", "煙突の工場街"] },
];
const STAGE = clamp(Math.floor(state.stage) || 0, 0, STARS.length - 1);
const STAR = STARS[STAGE];
const NEON = STAR.theme === "neon";
const PLANET_NAME = STAR.name;
const PLANET_SEED = STAR.seed;
const LIQ = MAT_ID[STAR.liq];                            // いまの星の流れる素材 (水・霧。game/water.js が流す)
const STAR_MATS = MAT_LIST.filter(m => m.star === STAGE && !m.corner);   // いまの星の素材 (倉庫の区画・優先採掘の一覧・素材の音。30 種まで。四隅の星の素材は数えない: data/corner.js)
const PLANET_VER = 13;       // 生成の中身・保存の形を変えたら上げる (古い破壊ビットマップを読まない)
const SEA = 178;             // 海面の半径 (ブロック数)。地方ごとの地形はこれを基準に上下する
const GC = 234;              // 格子の中心 (惑星の中心のセル)
const D = GC * 2 + 1;        // 格子の幅
const NCELL = D * D;

const ORIG = new Uint8Array(NCELL);      // いまの素材 (0 = 何もない宇宙)。水が流れ込むと水に書き換わる (game/water.js)
const GEN = new Uint8Array(NCELL);       // 生まれたときの素材 (書き換えない。保存は GEN との差だけを持つ)
const BACK = new Uint8Array(NCELL);      // 地形の素材 (地中のセル。生成で「地中か」を見るのに使う。描かない)。0 = 地中ではない
const DEAD = new Uint8Array(NCELL);      // 1 = 破壊済み
const FROZEN = new Uint16Array(NCELL);   // 凍っているブロック (0 = 凍っていない。game/frost.js の番号 + 1)
const WEAK = new Uint8Array(NCELL);       // 弱点看破の印が付いたブロック (装甲が消える。三葉虫の進化: game/fossil-bot.js。セーブしない)
const LAYER = new Uint8Array(NCELL);     // 地層の番号 (0 = 地表 〜 3 = 地底。下の LAYERS)
const LIGHT = new Uint8Array(NCELL);     // 0 = 空気。ブロックは空気までの距離 1〜4 (1 = 空気に面している)
const HP = new Float32Array(NCELL);      // 残り HP (いつも整数。ダメージも整数なので)
const MAXHP = new Float32Array(NCELL);   // 最大 HP (1 以上の整数)
let PLANET_TOTAL = 0;                    // 惑星の総ブロック数
let planetBroken = 0;                    // 壊した数
let planetDirty = false;                 // 前回のセーブから壊したか (水が流れたか)
let planetFresh = true;                  // 新品の惑星で始めたか (セーブが無い・生成を変えて読めない。自機は宇宙基地から: game/player.js)

const w2g = v => Math.floor(v / BS) + GC;    // ワールド座標 → セル
const g2w = g => (g - GC) * BS;              // セルの左上のワールド座標
const cellAlive = i => ORIG[i] !== 0 && DEAD[i] === 0;
function blockAlive(gx, gy){
  if (gx < 0 || gy < 0 || gx >= D || gy >= D) return false;
  return cellAlive(gy * D + gx);
}

/* ---------- 地層 (ユーザーの指示: 少しでも地中に入るとぐっと硬い・上を全部掘らないと次へ進めない・サブ機が前提) ----------
   d: 地表からの深さ (ブロック) がこれ以上なら、その地層 / hp: その地層のブロックの HP の倍率 (地表は素材の hp のまま)
   地圧: 1 つ上の地層に残っているブロックの割合 × PRESS_MAX を、武器の威力から引く (装甲と別。毒にも効く)。
     武器の威力は 60〜240 なので、上の地層を惑星ぐるり一周ほとんど (88〜97%) 掘るまで、1 しか入らない。
     全部掘りつくすと地圧は 0 になる (残るのは hp の硬さだけ) */
const SURFACE_D = 7.5;       // 地表の厚さ (草原の草の厚さと同じ。草の下からが地中)
const LAYERS = [
  { name: "地表",   d: -Infinity, hp: 1 },
  { name: "浅い層", d: SURFACE_D, hp: 20 },    // (少しずつ強くなるように武器の強化と覚醒をなだらかにしたので、250 / 280 / 350 → 180 / 200 → 120 / 140 と下げた。
                                               //  ユーザーの声「化石が強すぎる・ほかの武器が弱すぎる」で、化石ボットの太古の力を弱め、浅い層はふつうの武器で突破できるように 120 → 20)
  { name: "深い層", d: 26,        hp: 320 },   // 浅い層を突破したあとの新しい装備で掘る地層 (掘り進みの条件をなくし・レベルで威力が上がるようにしたぶん、星核までの見積もりが縮んだので 140 → 200。
                                               //  共鳴を 10 倍にしてサブ機と覚醒が早まり 11.1 時間に縮んだので 200 → 320)
  { name: "地底",   d: 60,        hp: 400 },   // 岩盤と星核もここ (下の地層ほど硬い: 深い層を 320 にしたとき 250 → 400)
];
const PRESS_MAX = 2000;      // 上の地層が手つかずのときの地圧
const layers = {
  hard: true,                                  // false = 地層の硬さと地圧を切る (点検用)
  left: new Int32Array(LAYERS.length),         // 残っているブロックの数 (水も。いまある場所の地層で数える)
  total: new Int32Array(LAYERS.length),        // 生まれたときの数
  press: new Int32Array(LAYERS.length),        // いまの地圧 (地表は 0)
};
const layerOf = d => { let k = LAYERS.length - 1; while (k > 0 && d < LAYERS[k].d) k--; return k; };
function layerPress(k){ layers.press[k + 1] = layers.hard ? Math.ceil(PRESS_MAX * layers.left[k] / layers.total[k]) : 0; }
// 素材ごとの残っているブロックの数 (水も。サブ機の優先採掘が、もう無い素材を探さないように: game/sub.js)
const MAT_LEFT = new Int32Array(MATS.length);
// 地層ごとの素材の残りの数 (地層 k・素材 m = [k × 素材の数 + m]) と、生まれたときのその地層の素材の平均の硬さ (地層の倍率を掛ける前。
// サブ機の優先採掘で、いま取りに行ける素材か: game/sub.js の subCanReach)
const MAT_LEFT_L = new Int32Array(LAYERS.length * MATS.length);
const MAT_HP_L = new Float32Array(LAYERS.length * MATS.length);
// セル i にブロックが増えた (+1) / 無くなった (-1)。いまの素材 ORIG[i] の数も
function layerCount(i, n){
  const k = LAYER[i];
  layers.left[k] += n;
  MAT_LEFT[ORIG[i]] += n;
  MAT_LEFT_L[k * MATS.length + ORIG[i]] += n;
  if (k + 1 < LAYERS.length) layerPress(k);
}
// 全部数え直す (読み込んだとき)
function layerRecount(){
  layers.left.fill(0); MAT_LEFT.fill(0); MAT_LEFT_L.fill(0);
  for (let i = 0; i < NCELL; i++) if (cellAlive(i)){ layers.left[LAYER[i]]++; MAT_LEFT[ORIG[i]]++; MAT_LEFT_L[LAYER[i] * MATS.length + ORIG[i]]++; }
  for (let k = 0; k + 1 < LAYERS.length; k++) layerPress(k);
}
// いま掘っている地層 (上から見て、まだ残っている最初の地層)
function layerNow(){ let k = 0; while (k < LAYERS.length - 1 && layers.left[k] <= 0) k++; return k; }
/* 地層 k の掘った割合 (0〜1)。強化・制作・サブ機には掘り進みの条件は無い (ユーザーの指示: 強化画面の地表の概念を完全廃止)。
   使うのは、大水晶から出るフラグメントの数 (下の digLayer) だけ */
const layerDug = k => layers.total[k] ? 1 - layers.left[k] / layers.total[k] : 1;
// 掘り進んだ地層の番号 (上の地層を DIG_NEXT まで掘ったら次の地層)。大水晶から出るフラグメントの数を決める (data/station.js の fragYield)
const DIG_NEXT = 0.9;
function digLayer(){ let k = 0; while (k + 1 < LAYERS.length && layerDug(k) >= DIG_NEXT) k++; return k; }
// いまの武器 (威力 dmg) を止める硬さ = 素材の装甲 + 地圧。毎フレーム呼んでよい
const cellAr = i => (WEAK[i] ? 0 : MAT_AR[ORIG[i]]) + layers.press[LAYER[i]];
// 威力 dmg で セル i に入るダメージ (1 以上の整数)。pierce = 装甲を無視する (毒。地圧は無視できない)
// 凍っているブロック (フロストレイ) には 1.5 倍 (整数に切り捨て。威力が装甲に届かない 1 は 1 のまま)
// SHIP_POW = 船ごと (SHIPS の番号) の武器の威力の倍率。苔の灯の覚醒「光合成」の中にいる間だけ 1 より大きい (game/moss.js)。だれの攻撃かは hitOwn (game/hitstop.js)
// SHIP_ID_MAX = 船の番号 (SHIPS の番号 = 自機 0・サブ機 1〜4・オプション 5〜6) の数の上限。船ごとの型付き配列はこの大きさで作る (check.js が SHIPS の数を見る)
const SHIP_ID_MAX = 8;
const SHIP_POW = new Float32Array(SHIP_ID_MAX).fill(1);
/* 太古の力 (化石ボット: data/fossil.js の fosAnc。ユーザーの声「地表を削りきったあと、ブロックが削れるのがかなり遅い」):
   いま当てている化石ボットが無視する、地層の硬さ (LAYERS の hp 倍) の割合 (0〜1。ふだんは 0)。当てる前に書き、当てたら 0 に戻す (hitOwn と同じ。game/fossil-bot.js・game/awake.js)。
   装甲と地圧を引いて 1 以上残ったときだけ、残りに 地層の倍率 ÷ (1 + (地層の倍率 − 1) × (1 − 割合)) を掛ける
   (= 硬さの上乗せの分を その割合だけ無視したのと同じ速さ。data/fossil.js の ancMulOf)。上の地層を掘りつくさないと進めないきまりはそのまま。
   地層の硬さがかかっていないブロック (よそから流れ込んだ水・ゴーレムが落としたブロック: cellMaxHp) には掛けない */
let hitAnc = 0;
/* 蒸気の圧 (蒸気ドリル: game/steam.js)。いま当てている蒸気ドリルの威力の倍率 (ふだんは 1)。hitAnc と同じく当てる前に書き、当てたら 1 に戻す。
   装甲と地圧を引いて 1 以上残った分にだけ掛ける (地圧で 1 しか入らないブロックは 1 のまま) */
let hitMul = 1;
const LAYER_HPK = Float32Array.from(LAYERS, L => L.hp);
const cellDmg = (dmg, i, pierce) => {
  if (SHIP_POW[hitOwn] !== 1) dmg = Math.round(dmg * SHIP_POW[hitOwn]);
  const d = dmg - (pierce ? layers.press[LAYER[i]] : cellAr(i));
  if (d < 1) return 1;
  let v = FROZEN[i] ? d + (d >> 1) : d;
  if (hitMul !== 1) v = Math.round(v * hitMul);
  if (hitAnc > 0 && layers.hard && GEN[i] === ORIG[i]){ const L = LAYER_HPK[LAYER[i]]; return Math.round(v * L / (1 + (L - 1) * (1 - hitAnc))); }
  return v;
};

/* ---------- 地方 (バイオーム) ----------
   c: 中心の方角 (rad。-π/2 が真上 = 出撃地点)、w: 広がり、h(θ): 海面からの地形の高さ (ブロック) */
const angNoise = (th, f, s) => fbm(Math.cos(th) * f + 50, Math.sin(th) * f + 50, PLANET_SEED + s);
const BIOMES = [
  { key: "meadow", name: "花の草原",         c: -1.571, w: 0.95, h: th => 3 + 3.5 * angNoise(th, 6, 1) },
  { key: "forest", name: "世界樹の森",       c: -0.6,   w: 0.95, h: th => 4 + 3 * angNoise(th, 5, 2) },
  { key: "snow",   name: "虹晶の雪嶺",       c: 0.4,    w: 0.7,  h: th => 6 + 27 * Math.pow(1 - Math.abs(2 * angNoise(th, 7, 3) - 1), 1.6) },
  { key: "swamp",  name: "ヒカリダケの湿原", c: 1.24,   w: 0.6,  h: th => -0.6 + 1.8 * angNoise(th, 9, 4) },
  { key: "ocean",  name: "さんごの海",       c: 2.35,   w: 1.15, h: th => -15 + 6 * angNoise(th, 5, 5) },
  { key: "grove",  name: "遺跡の林",         c: -2.5,   w: 0.8,  h: th => 3 + 3 * angNoise(th, 6, 6) },
];
if (STAR.biomes) BIOMES.forEach((b, i) => { b.name = STAR.biomes[i]; });   // 星ごとの地方の名前 (しくみはそのまま)
const BIO = {}; BIOMES.forEach((b, i) => { BIO[b.key] = i; });

// 方角ごとの地形を前計算 (地形の高さ・地方・海の近さ)
const ANG_N = 4096;
const OCEAN_SAND = 0.36;      // 海の下の石の層の中の砂の溜まり (ノイズがこれより上。小さいほど多い)
const PEBBLE = 0.5;             // 草原と林の草の中の砂利の溜まり (ノイズがこれより上。小さいほど多い。ドリルの強化に使う)
const COAL_SEAM = 0.0075;      // 土の層を横切る石炭の筋の太さ (浅い層。ブースターの強化に使う。大きいほど多い)
const CLAY_IRON = 0.95;        // 粘土 (赤土) の中の鉄鉱石の塊 (ハッシュがこれより上。小さいほど多い。増設基地に使う)
const SOIL_FOSSIL = 0.975;     // 土の中の化石 (ハッシュがこれより上。小さいほど多い。化石の図鑑と化石ボット)
// (地表の飾りの数 (花畑・木・露頭・土手 SOIL_BANKS …) は data/planet-origin.js)
const angIdx = th => ((Math.floor((th + Math.PI) / (Math.PI * 2) * ANG_N) % ANG_N) + ANG_N) % ANG_N;
const ANG_H = new Float32Array(ANG_N), ANG_B = new Uint8Array(ANG_N), ANG_SEAW = new Float32Array(ANG_N);
(function buildAngles(){
  const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  const weights = th => BIOMES.map(b => Math.exp(-Math.pow(wrap(th - b.c) / b.w, 2) * 2.5));
  for (let a = 0; a < ANG_N; a++){
    const th = (a + 0.5) / ANG_N * Math.PI * 2 - Math.PI, w = weights(th);
    let sw = 0, sh = 0;
    BIOMES.forEach((b, i) => { sw += w[i]; sh += w[i] * b.h(th); });
    ANG_H[a] = SEA + sh / sw;
    ANG_SEAW[a] = w[BIO.ocean] / sw;
    // 地方の境目は少しぎざぎざに (きれいな扇形にしない)
    const wj = weights(th + (angNoise(th, 4, 7) - 0.5) * 0.3);
    ANG_B[a] = wj.indexOf(Math.max(...wj));
  }
})();
const surfaceR = th => ANG_H[angIdx(th)];
const biomeAt = th => BIOMES[ANG_B[angIdx(th)]];
const wrapAng = a => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;   // -π〜π

/* ---------- 宇宙基地の場所 (惑星の真上。とても近い: ユーザーの指示) ----------
   基地のいちばん下 (四隅の塔の下の端) が、基地の幅の中でいちばん高い地面の BASE_GAP ブロック上に来る。
   まわり (BASE_CLEAR_ANG) には木やキノコを生やさず、基地に重なる空の飾り (雲など) は消す。大きさは svg/base.js */
const BASE_GAP = 1.5;                        // 基地の下の端と地面のすきま (ブロック)
const BASE_LOW = BASE_BOT + 36;              // 基地のいちばん下 (塔の半径 33 + 少し)。原点からの距離
const BASE_X = 0;
const BASE_Y = (() => {
  let top = Infinity;   // 基地の幅の中で、いちばん高い地面の y (上ほど小さい)
  for (let x = -BASE_HALF_W - 40; x <= BASE_HALF_W + 40; x += BS / 4){
    const R = (surfaceR(Math.atan2(-SEA * BS, x)) + 1) * BS;   // +1: 地面のブロックの外の縁・地面の花の分
    top = Math.min(top, -Math.sqrt(R * R - x * x));
  }
  return Math.round(top - BASE_GAP * BS - BASE_LOW);
})();
const BASE_CLEAR_ANG = (BASE_HALF_W + 24 * BS) / (SEA * BS);   // この角度の内は木やキノコを生やさない
const nearBase = th => Math.abs(wrapAng(th + Math.PI / 2)) < BASE_CLEAR_ANG;

/* ---------- 増設基地の場所 (ユーザーの指示: 上にしか基地が無くて不便なので、惑星の左・右・下に基地を増やせる。上の宇宙基地はそのまま) ----------
   西 (左) / 東 (右) / 南 (下) の 3 か所。どれも地面 (海なら海面) のすぐ上に、惑星の外を向いて浮かぶ (大きさは svg/outpost.js)。
   基地の幅の中でいちばん高い地面から OUT_GAP ブロック上に、いちばん下 (反重力の脚) が来る (OUT_R = 発着台の中心の、惑星の中心からの距離)。
   まわり (OUT_CLEAR_ANG) には木や岩を生やさず、重なる空の飾り (雲など) は消す。建てるのは宇宙基地で (game/outpost.js) */
const OUT_ANGS = [Math.PI, 0, Math.PI / 2];
const OUT_GAP = 1.5;
const OUT_R = OUT_ANGS.map(th => {
  let top = 0;   // 基地の幅の中で、いちばん高い地面の半径 (ワールド単位)
  for (let s = -OUT_HALF_W - 40; s <= OUT_HALF_W + 40; s += BS / 4) top = Math.max(top, (Math.max(surfaceR(th + s / (SEA * BS)), SEA) + 1) * BS);
  return Math.round(top + OUT_GAP * BS + OUT_BOT);
});
const OUT_CLEAR_ANG = (OUT_HALF_W + 2 * BS) / (SEA * BS);   // (広くすると木・氷の柱・キノコが減り、強化の素材が足りなくなる)
const nearOut = th => { for (let k = 0; k < OUT_ANGS.length; k++) if (Math.abs(wrapAng(th - OUT_ANGS[k])) < OUT_CLEAR_ANG) return true; return false; };
// (x, y) が増設基地 k の箱 (+ 余白 pad) の中か。基地の座標 (lx = 横・ly = 惑星の側が +) にして見る
function outBoxHas(k, x, y, pad){
  const th = OUT_ANGS[k], ux = Math.cos(th), uy = Math.sin(th), cx = ux * OUT_R[k], cy = uy * OUT_R[k];
  const dx = x - cx, dy = y - cy, ly = -(dx * ux + dy * uy), lx = dx * -uy + dy * ux;
  return Math.abs(lx) < OUT_HALF_W + pad && ly > OUT_TOP - pad && ly < OUT_BOT + pad;
}

/* ---------- 地中の素材 ---------- */
const M = MAT_ID;
function underground(gx, gy, d){
  const S = PLANET_SEED;
  const stoneT = (d - 22) / 36 + (fbm(gx / 17, gy / 17, S + 61) - 0.5) * 0.9;   // 深いほど石が増える
  if (stoneT > 0.5){
    if (d > 26 && Math.abs(fbm(gx / 10, gy / 10, S + 91) - 0.5) < 0.011) return M.coal;   // 石炭の筋
    const ore = hash2(gx >> 1, gy >> 1, S + 92);                                        // 鉱石は 2x2 の塊
    if (d > 45 && ore > 0.988) return M.iron;
    if (d > 16 && ore < 0.014) return M.copper;
    if (d > 40 && hash2(gx >> 1, gy >> 1, S + 93) > 0.988) return M.fossil;
    if (fbm(gx / 12, gy / 12, S + 51) > 0.66) return M.clay;
    if (vnoise(gx / 5, gy / 5, S + 41) > 0.65) return M.gravel;   // 石の層の中の砂利の溜まり (ドリルの強化に使う)
    if (fbm(gx / 14, gy / 14, S + 71) < 0.55) return M.soil;   // 石の層の中の土の溜まり (土は船体とボムの強化に使う)
    return M.stone;
  }
  if (d > SURFACE_D + 1 && Math.abs(fbm(gx / 10, gy / 10, S + 91) - 0.5) < COAL_SEAM) return M.coal;   // 土の層を横切る石炭の筋 (ブースターの強化に使う)
  if (fbm(gx / 11, gy / 11, S + 51) > 0.59) return d > 12 && hash2(gx >> 1, gy >> 1, S + 95) > CLAY_IRON ? M.iron : M.clay;   // 赤土の中の鉄の塊 (増設基地に使う)
  const p = vnoise(gx / 6, gy / 6, S + 41);
  if (p > 0.66) return M.gravel;   // 砂利 (ドリルの強化に使う。浅い所に多めに)
  if (p < 0.13) return M.sand;
  if (d > 8 && hash2(gx >> 1, gy >> 1, S + 94) > SOIL_FOSSIL) return M.fossil;
  return M.soil;
}
// 地形の中のセル。d = 地表からの深さ、r = 中心からの距離 (どちらもブロック)
function solidMaterial(gx, gy, r, d, a){
  const S = PLANET_SEED, h = ANG_H[a], b = BIOMES[ANG_B[a]].key;
  const cn = vnoise(gx * 0.22, gy * 0.22, S + 5);
  if (r < 6 + cn * 2.5) return M.core;
  if (r < 12 + cn * 3) return M.crystal;
  if (r < 26 + (cn - 0.5) * 6) return hash2(gx, gy, S + 6) < 0.05 ? M.crystal : M.bedrock;
  // 浜辺: 海に近く、海面すれすれの地面
  if (ANG_SEAW[a] > 0.18 && h < SEA + 3.5 && d < 3) return M.sand;
  switch (b){
    case "meadow": case "grove":
      // 草は厚く (修復ドックの強化に使う)。草の中には砂利の溜まり (ドリルの強化に使う。ユーザーの声「ドリルが強化しづらい」:
      //   地表の砂利が雪山と海の底にしか無く、少なすぎた。宇宙基地のまわりの地面にもあって、はじめから集められる)
      if (d < SURFACE_D) return d >= 1.5 && vnoise(gx / 3.5, gy / 3.5, S + 14) > PEBBLE ? M.gravel : M.grass;
      if (d < 10) return M.soil;
      break;
    case "forest":
      if (d < 3) return vnoise(gx / 3, gy / 3, S + 8) > 0.8 ? M.humus : M.grass;
      if (d < 6.8) return M.humus;   // 腐葉土は厚く (ワームボットの強化に使う)
      break;
    case "snow": {
      const cap = 4.6 + vnoise(gx / 4, gy / 4, S + 9) * 1.8;   // 雪は厚く (スノーボールの強化に使う)
      if (d < cap + 1) return h - SEA < 18 && vnoise(gx / 9, gy / 9, S + 10) > 0.42 ? M.ice : M.snow;   // 谷には凍った湖 (フロストレイの強化に使う)
      if (r > SEA - 3) return vnoise(gx / 7, gy / 7, S + 11) > 0.86 ? M.gravel : M.stone;            // 山の体
      break;
    }
    case "swamp":
      if (d < 3.5) return M.mud;   // 泥は厚く (耐圧コートの強化に使う)
      if (d < 6.2) return vnoise(gx / 4, gy / 4, S + 12) > 0.5 ? M.mud : M.humus;
      break;
    case "ocean":
      if (d < 2.5) return M.sand;
      if (d < 4) return vnoise(gx / 3, gy / 3, S + 13) > 0.55 ? M.gravel : M.sand;
      break;
  }
  const m = underground(gx, gy, d);
  // 海の下の石の層には砂の溜まり (サンドガンの強化に使う。土・粘土・砂利は減らさない)
  return b === "ocean" && m === M.stone && fbm(gx / 9, gy / 9, S + 75) > OCEAN_SAND ? M.sand : m;
}
// 洞窟: 曲がりくねったトンネル2系統 + ところどころの大空洞 (1 = トンネル / 2 = 大空洞。どちらも水で満たす)
function caveAt(gx, gy, r, d){
  if (d < 7 || r < 32) return 0;
  const S = PLANET_SEED;
  const t1 = Math.abs(fbm(gx / 26, gy / 26, S + 71) - 0.5), t2 = Math.abs(fbm(gx / 20, gy / 20, S + 72) - 0.5);
  const cav = d > 22 && r > 40 && fbm(gx / 30, gy / 30, S + 81) > 0.715;
  if (cav) return fbm(gx / 45, gy / 45, S + 82) > 0.58 ? 2 : 1;   // 2 = 地底湖
  return t1 < 0.0095 || t2 < 0.0075 ? 1 : 0;
}

/* ---------- 生成 ---------- */
const isEmpty = i => ORIG[i] === 0 && BACK[i] === 0;   // 何もない宇宙 (洞窟の空洞ではない)
const cellAt = (bx, by) => { const gx = Math.floor(bx) + GC, gy = Math.floor(by) + GC; return gx < 0 || gy < 0 || gx >= D || gy >= D ? -1 : gy * D + gx; };
function setIf(bx, by, m, test){ const i = cellAt(bx, by); if (i >= 0 && test(i)) ORIG[i] = m; }

(function generatePlanet(){
  const S = PLANET_SEED;
  // 1. 地形・海・洞窟
  for (let gy = 0; gy < D; gy++){
    for (let gx = 0; gx < D; gx++){
      const dx = gx - GC + 0.5, dy = gy - GC + 0.5, r = Math.hypot(dx, dy);
      if (r > SEA + 36) continue;
      const a = angIdx(Math.atan2(dy, dx)), d = ANG_H[a] - r, i = gy * D + gx;
      LAYER[i] = layerOf(d);
      if (d >= 0){
        const m = NEON ? neonSolid(gx, gy, r, d, a) : solidMaterial(gx, gy, r, d, a);
        BACK[i] = m;
        const cave = m === M.core || m === M.crystal || m === M.bedrock || neonNoCave(m) ? 0 : caveAt(gx, gy, r, d);
        ORIG[i] = cave ? LIQ : m;   // 洞窟は全部、水 (ネオンの星は霧) で満たす (ユーザーの指示: 穴を残さない)
      } else if (r <= SEA){
        ORIG[i] = LIQ;   // 海 (地形が海面より低いところ)
      }
    }
  }
  if (NEON) neonDecorate();   // ネオンの星: 洞窟の壁・建物・木・空 (data/planet-neon.js)
  else originDecorate();       // はじまりの星: 洞窟の壁・世界樹・まるい木・遺跡・浮島・虹晶・雲 (data/planet-origin.js)
  // 5. 宇宙基地 (とその上の化石の博物館: svg/fossil.js) と増設基地に重なる空の飾り (雲・葉など。地中ではないもの) を消す
  const bx0 = w2g(BASE_X - Math.max(BASE_HALF_W, MUS_HALF_W) - 40) - 1, bx1 = w2g(BASE_X + Math.max(BASE_HALF_W, MUS_HALF_W) + 40) + 1;
  const by0 = w2g(BASE_Y + MUS_DY + MUS_TOP - 40) - 1, by1 = w2g(BASE_Y + BASE_LOW) + 1;
  for (let gy = by0; gy <= by1; gy++) for (let gx = bx0; gx <= bx1; gx++){ const i = gy * D + gx; if (!BACK[i]) ORIG[i] = 0; }
  for (let k = 0; k < OUT_ANGS.length; k++){
    const cx = Math.cos(OUT_ANGS[k]) * OUT_R[k], cy = Math.sin(OUT_ANGS[k]) * OUT_R[k], R = Math.hypot(OUT_HALF_W, OUT_TOP) + 48;
    for (let gy = w2g(cy - R); gy <= w2g(cy + R); gy++) for (let gx = w2g(cx - R); gx <= w2g(cx + R); gx++){
      const i = gy * D + gx;
      if (!BACK[i] && ORIG[i] !== LIQ && outBoxHas(k, g2w(gx) + BS / 2, g2w(gy) + BS / 2, 30)) ORIG[i] = 0;
    }
  }
  if (!NEON) cornerGenerate();   // はじまりの星のまわりの四隅の星 (data/corner.js)
  // 6. HP と総数
  GEN.set(ORIG);
  for (let i = 0; i < NCELL; i++){
    const m = ORIG[i];
    if (!m) continue;
    MAXHP[i] = HP[i] = cellMaxHp(i, m);
    PLANET_TOTAL++;
    layers.total[LAYER[i]]++;
    MAT_HP_L[LAYER[i] * MATS.length + m] += MATS[m].hp * hpDepthMul(Math.hypot(i % D - GC, ((i / D) | 0) - GC));
  }
  const nm = new Int32Array(MAT_HP_L.length);
  for (let i = 0; i < NCELL; i++) if (ORIG[i]) nm[LAYER[i] * MATS.length + ORIG[i]]++;
  for (let q = 0; q < nm.length; q++) if (nm[q]) MAT_HP_L[q] /= nm[q];
})();
// 深さによる硬さの倍率 (地表 1 → 中心 4)
function hpDepthMul(r){ return 1 + 3 * clamp(1 - r / SEA, 0, 1); }
// セル i に素材 m があるときの最大 HP (1 以上の整数。水が流れ込んだとき・遺跡のゴーレムがブロックを積んだときも使う)
// 地層の倍率が掛かるのは、生まれたときからそこにある素材だけ (よそから流れ込んだ水・ゴーレムが運んできたブロックはやわらかいまま)
function cellMaxHp(i, m){
  const k = layers.hard && GEN[i] === m ? LAYERS[LAYER[i]].hp : 1;
  return Math.max(1, Math.round(MATS[m].hp * hpDepthMul(Math.hypot(i % D - GC, ((i / D) | 0) - GC)) * k));
}

// いる場所: depth > 0 なら地中 (ブロック数)、< 0 なら地表から離れた距離。inSea = 海の中
function locationAt(x, y){
  const r = Math.hypot(x, y) / BS, th = Math.atan2(y, x), h = surfaceR(th);
  return { r, depth: h - r, inSea: r < SEA && r > h, biome: biomeAt(th) };
}

/* ---------- 明るさ (空気からの距離) ---------- */
const LIGHT_MAX = 4;
const isAir = i => ORIG[i] === 0 || DEAD[i] === 1;
function computeLight(){
  for (let i = 0; i < NCELL; i++) LIGHT[i] = isAir(i) ? 0 : LIGHT_MAX;
  // チェビシェフ距離の2パス (上下左右と斜め)
  for (let gy = 0; gy < D; gy++) for (let gx = 0; gx < D; gx++){
    const i = gy * D + gx;
    if (!LIGHT[i]) continue;
    let v = LIGHT[i];
    if (gx > 0) v = Math.min(v, LIGHT[i - 1] + 1);
    if (gy > 0){ v = Math.min(v, LIGHT[i - D] + 1); if (gx > 0) v = Math.min(v, LIGHT[i - D - 1] + 1); if (gx < D - 1) v = Math.min(v, LIGHT[i - D + 1] + 1); }
    if (gx === 0 || gy === 0 || gx === D - 1 || gy === D - 1) v = 1;
    LIGHT[i] = v;
  }
  for (let gy = D - 1; gy >= 0; gy--) for (let gx = D - 1; gx >= 0; gx--){
    const i = gy * D + gx;
    if (!LIGHT[i]) continue;
    let v = LIGHT[i];
    if (gx < D - 1) v = Math.min(v, LIGHT[i + 1] + 1);
    if (gy < D - 1){ v = Math.min(v, LIGHT[i + D] + 1); if (gx < D - 1) v = Math.min(v, LIGHT[i + D + 1] + 1); if (gx > 0) v = Math.min(v, LIGHT[i + D - 1] + 1); }
    LIGHT[i] = v;
  }
}
// ブロックの明るさの段 0〜3 (0 = 空気に面していていちばん明るい)
const lightLevel = i => LIGHT[i] > 0 ? LIGHT[i] - 1 : 0;
const LIGHT_K = [1, 0.8, 0.66, 0.56];
// 1セル壊れた: 周りの明るさだけ更新 (空気が増えると距離は縮むだけなので min を取ればよい)
// 値は computeLight と同じ「空気までのチェビシェフ距離」(となり = 1)。ずれるとボットが掘った穴の縁を狙えない (game/bot.js は LIGHT = 1 を見る)
// (LIGHT_MAX 離れたセルは LIGHT_MAX のまま変わらないので、見るのは 1 つ内側まで。水が流れると 1 回に何百回も呼ばれる)
function relightAround(i){
  const gx = i % D, gy = (i / D) | 0, R = LIGHT_MAX - 1;
  LIGHT[i] = 0;
  const x0 = Math.max(0, gx - R), x1 = Math.min(D - 1, gx + R);
  for (let y = Math.max(0, gy - R), y1 = Math.min(D - 1, gy + R); y <= y1; y++){
    const ay = y > gy ? y - gy : gy - y;
    for (let x = x0, j = y * D + x0; x <= x1; x++, j++){
      const L = LIGHT[j];
      if (L <= ay) continue;   // (空気・すでにこの近さ以内)
      const ax = x > gx ? x - gx : gx - x, v = ax > ay ? ax : ay;
      if (v < L){ LIGHT[j] = v; paintCell(j); }
    }
  }
}

// 空気までの距離 (1〜LIGHT_MAX)。まわりの輪を近い順に見る (from = この輪から見る。それより近くに空気が無いと分かっているとき)
function airDist(gx, gy, from){
  for (let d = from || 1; d < LIGHT_MAX; d++){
    const x0 = Math.max(0, gx - d), x1 = Math.min(D - 1, gx + d), y0 = Math.max(0, gy - d), y1 = Math.min(D - 1, gy + d);
    for (let x = x0; x <= x1; x++) if ((gy - d >= 0 && isAir((gy - d) * D + x)) || (gy + d < D && isAir((gy + d) * D + x))) return d;
    for (let y = y0 + 1; y < y1; y++) if ((gx - d >= 0 && isAir(y * D + gx - d)) || (gx + d < D && isAir(y * D + gx + d))) return d;
  }
  return LIGHT_MAX;
}
/* 1セルが空気からブロックになった (水が流れ込んだ: game/water.js): 明るさが変わりうるのは、そのセルがいちばん近い空気だったセルだけ。
   重さの対策 (水が大きく流れ込むと 1 回に何百回も呼ばれる):
   - LIGHT_MAX 離れたセルは変わらない (いちばん遠い段のまま) ので、見るのは 1 つ内側まで
   - 明るさは増えるだけ (いまの明るさより近くに空気は無い) なので、空気をさがすのはいまの明るさの輪から
   - freed = 同じときに空気になったセル (水が動いた元。relightAround の後で呼ぶ)。そこがいまの明るさ以内なら変わらない */
function relightFill(i, freed){
  const gx = i % D, gy = (i / D) | 0, R = LIGHT_MAX - 1;
  const fx = freed >= 0 ? freed % D : -99, fy = freed >= 0 ? (freed / D) | 0 : -99;
  const x0 = Math.max(0, gx - R), x1 = Math.min(D - 1, gx + R);
  for (let y = Math.max(0, gy - R), y1 = Math.min(D - 1, gy + R); y <= y1; y++){
    const ay = y > gy ? y - gy : gy - y, fy_ = y > fy ? y - fy : fy - y;
    for (let x = x0, j = y * D + x0; x <= x1; x++, j++){
      const L = LIGHT[j];
      if (L < ay) continue;                                                             // ほかにもっと近い空気がある
      const ax = x > gx ? x - gx : gx - x, c = ax > ay ? ax : ay;
      if (L < c || isAir(j)) continue;                                                  // ほかにもっと近い空気がある / 空気
      const near = L === c && c > 0;                                                    // (いまの明るさより近くに空気は無い)
      if (near){ const fx_ = x > fx ? x - fx : fx - x; if ((fx_ > fy_ ? fx_ : fy_) <= L) continue; }   // 空いたセルが同じ近さにある
      const v = airDist(x, y, near ? L : 1);
      if (v !== L){ LIGHT[j] = v; paintCell(j); }
    }
  }
}

/* ---------- 見た目が変わったセルの記録 ----------
   壊れた・水が流れた・明るさが変わったセル (paintCell を通るもの全部)。惑星の作り置きの画像 (render/chunks.js) が
   毎フレーム読んで、そのセルとまわりだけを描き直す。ミニマップ (ui/minimap.js) は planetVer で描き直しを決める */
let planetVer = 0;                          // 見た目が変わるたびに増える
const CELL_LOG_MAX = 8192;
const cellLog = new Int32Array(CELL_LOG_MAX);
let cellLogN = 0, cellLogAll = true;        // 記録の数 / 記録しきれなかった・全部変わった (全部描き直す)
function cellTouched(i){ planetVer++; if (cellLogN < CELL_LOG_MAX) cellLog[cellLogN++] = i; else cellLogAll = true; }

/* ---------- 惑星の縮小画像 (1セル = 1px) ----------
   引いたズーム・ミニマップで使う。ブロックは明るさ込みの色、掘った跡は何も描かない (宇宙が見える)。
   重さの対策: paintCell は画素の入れ物 (planetPx) に書くだけ (1 セルずつ fillRect しない。水が流れると 1 回に何百回も呼ばれる)。
   キャンバスへ写すのは、縮小画像を描く直前 (planetFlush。変わった所を囲む四角だけ) */
const planetCv = document.createElement("canvas");
planetCv.width = planetCv.height = D;
const planetCtx = planetCv.getContext("2d");
let planetImg = null, planetPx = null;          // 画素の入れ物 (paintPlanet で作り、使い回す)
let pdX0 = D, pdY0 = D, pdX1 = -1, pdY1 = -1;   // まだキャンバスへ写していない所 (囲む四角)
function cellRgb(i){
  const m = ORIG[i];
  return m && !DEAD[i] ? shade(MATS[m].rgb, LIGHT_K[lightLevel(i)] * (0.92 + hash2(i, 7, 99) * 0.16)) : null;
}
function paintPlanet(){
  if (!planetImg){ planetImg = planetCtx.createImageData(D, D); planetPx = planetImg.data; }
  const px = planetPx;
  px.fill(0);
  for (let i = 0; i < NCELL; i++){
    const c = cellRgb(i);
    if (!c) continue;
    const o = i * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  planetCtx.putImageData(planetImg, 0, 0);
  pdX0 = pdY0 = D; pdX1 = pdY1 = -1;
  planetVer++; cellLogAll = true;   // 全部変わった (作り置きの画像は全部描き直す)
}
function paintCell(i){
  cellTouched(i);
  if (!planetPx) return;   // (まだ縮小画像を作っていない: paintPlanet で全部書く)
  const m = ORIG[i], o = i * 4, x = i % D, y = (i / D) | 0, px = planetPx;
  if (m && !DEAD[i]){
    const rgb = MATS[m].rgb, k = LIGHT_K[lightLevel(i)] * (0.92 + hash2(i, 7, 99) * 0.16);
    px[o] = rgb[0] * k; px[o + 1] = rgb[1] * k; px[o + 2] = rgb[2] * k; px[o + 3] = 255;   // (Uint8ClampedArray: 0〜255 に丸まる)
  } else { px[o] = px[o + 1] = px[o + 2] = px[o + 3] = 0; }
  if (x < pdX0) pdX0 = x; if (x > pdX1) pdX1 = x;
  if (y < pdY0) pdY0 = y; if (y > pdY1) pdY1 = y;
}
// 縮小画像を描く直前に呼ぶ (render/blocks.js・ui/minimap.js): 変わった所だけキャンバスへ写す
function planetFlush(){
  if (pdX1 < 0) return;
  planetCtx.putImageData(planetImg, 0, 0, pdX0, pdY0, pdX1 - pdX0 + 1, pdY1 - pdY0 + 1);
  pdX0 = pdY0 = D; pdX1 = pdY1 = -1;
}

// ブロックを壊す (素材の獲得などは game/drill.js 側)。まわりの水が流れ込み始める (game/water.js)
function destroyCell(i){
  if (!cellAlive(i)) return false;
  DEAD[i] = 1; HP[i] = 0;
  planetBroken++; planetDirty = true;
  layerCount(i, -1);
  paintCell(i);
  relightAround(i);
  waterWakeAround(i);
  return true;
}

/* ---------- セーブ: 生まれたとき (GEN) との差のビットマップ 2 枚 (base64) ----------
   1 枚目 = 生まれたときは水以外のブロックで、いまは無いセル (壊した。水が流れ込んでいても立てる)
   2 枚目 = いま水があるセル (水は流れるので、いまの場所をそのまま持つ)
   そのあと = 運ばれたブロック (遺跡のゴーレムが積んだ: game/golem.js)。1 つ 4 バイト (セルの番号 3 バイト + 素材 1 バイト)。
              無ければ書かない (前の形のセーブもそのまま読める) */
// 星 k の惑星のセーブの名前 (星ごとに分ける。はじまりの星は前の名前のまま・星の生成の版 gen が上がると前のセーブは読まない)
const planetKeyOf = k => "bish-planet-v" + PLANET_VER + (k ? "-s" + k + (STARS[k].gen ? "g" + STARS[k].gen : "") : "");
const PLANET_KEY = planetKeyOf(STAGE);
const PLANET_BYTES = Math.ceil(NCELL / 8);
/* 入れ物は使い回す (自動保存は 5 秒ごとに走るので、毎回 55KB の配列を作らない)。
   運ばれたブロックが増えたら 2 倍に伸ばす (ふだんは 0 なので、伸びることはほとんど無い) */
let planetBuf = new Uint8Array(PLANET_BYTES * 2 + 1024);
function savePlanet(force){
  if (!planetDirty && !force) return;
  const W = LIQ;
  let b = planetBuf, o = PLANET_BYTES * 2;
  b.fill(0, 0, o);
  // セルを 1 回なめるだけで、2 枚のビットマップと「運ばれたブロック」を書く (前は数を数えるために 2 回なめていた)
  for (let i = 0; i < NCELL; i++){
    const g = GEN[i], m = ORIG[i], alive = m !== 0 && DEAD[i] === 0;
    if (g && g !== W && !(alive && m === g)) b[i >> 3] |= 1 << (i & 7);
    if (alive && m === W) b[PLANET_BYTES + (i >> 3)] |= 1 << (i & 7);
    else if (alive && m !== g){   // 運ばれたブロック (遺跡のゴーレムが積んだ)
      if (o + 4 > b.length){
        const n = new Uint8Array(b.length * 2);
        n.set(b); planetBuf = b = n;
      }
      b[o] = i & 255; b[o + 1] = (i >> 8) & 255; b[o + 2] = (i >> 16) & 255; b[o + 3] = m; o += 4;
    }
  }
  let bin = "";
  for (let k = 0; k < o; k += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(k, Math.min(o, k + 0x8000)));
  try { localStorage.setItem(PLANET_KEY, btoa(bin)); planetDirty = false; } catch (e) { /* 保存できなくても続ける */ }
}
// 生まれたときの惑星に戻す
function resetPlanet(){
  for (let i = 0; i < NCELL; i++){
    const g = GEN[i];
    ORIG[i] = g; DEAD[i] = 0;
    HP[i] = MAXHP[i] = g ? cellMaxHp(i, g) : 0;
  }
  planetBroken = 0;
  layerRecount();
}
function loadPlanet(){
  let raw = null;
  resetPlanet();
  planetFresh = true;
  // 新しいゲームは新品の惑星 (前のゲームの破壊は読まず、最初の保存で上書きする)
  if (saveLoaded) try { raw = localStorage.getItem(PLANET_KEY); } catch (e) {}
  else planetDirty = true;
  if (raw){
    try {
      const bin = atob(raw), W = LIQ;
      if (bin.length < PLANET_BYTES * 2 || (bin.length - PLANET_BYTES * 2) % 4) throw new Error("size");
      const bit = (o, i) => (bin.charCodeAt(o + (i >> 3)) >> (i & 7)) & 1;
      for (let i = 0; i < NCELL; i++){
        const g = GEN[i];
        if (bit(PLANET_BYTES, i)){ ORIG[i] = W; DEAD[i] = 0; HP[i] = MAXHP[i] = cellMaxHp(i, W); }   // 水がある (流れてきた所も)
        else if (g && (g === W || bit(0, i))){ DEAD[i] = 1; HP[i] = 0; }                            // 掘った・水が流れ去った
      }
      // 運ばれたブロック (遺跡のゴーレム)
      for (let o = PLANET_BYTES * 2; o + 4 <= bin.length; o += 4){
        const i = bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8) | (bin.charCodeAt(o + 2) << 16), m = bin.charCodeAt(o + 3);
        if (i >= NCELL || !MATS[m] || m === W) continue;
        ORIG[i] = m; DEAD[i] = 0; HP[i] = MAXHP[i] = cellMaxHp(i, m);
      }
      let alive = 0;
      for (let i = 0; i < NCELL; i++) if (ORIG[i] && !DEAD[i]) alive++;
      planetBroken = Math.max(0, PLANET_TOTAL - alive);   // 水は流れても数が変わらないので、残っている数から数える
      planetFresh = false;
    } catch (e) { resetPlanet(); /* 壊れたデータは無視して新品の惑星で始める */ }
  }
  layerRecount();
  computeLight();
  paintPlanet();
}
loadPlanet();
