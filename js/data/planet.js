"use strict";
/* =========================================================
   data/planet.js - はじまりの星 (約10万ブロック)

   前作の「地表 → 地層 → 中心」の同心円ではなく、ぐるりと6つの地方 (バイオーム) が並ぶ星。
     花の草原 / 大樹の森 / 雪の山脈 / ヒカリダケの湿原 / さんごの海 / 木もれ日の林
   地表からは大樹が宇宙へ枝を伸ばし、空には雲のブロックが浮かぶ。
   地中には曲がりくねった洞窟 (苔むした壁・水晶・キノコ)、石炭の筋、鉱石、化石。洞窟はすべて水で満ちている (ユーザーの指示)。
   中心には光る「星核」があり、水晶と岩盤がそれを包む。
   真上 (花の草原) のすぐ上に宇宙基地が浮かぶ (BASE_Y。まわりの木は生やさない)

   - 形と素材は座標から決まる (シード固定)。セーブには「壊したセル」のビットマップだけを持つ
   - 小さい惑星なので全セルの素材・HP・明るさを配列でそのまま持つ
   - 明るさ (LIGHT): 空気からの距離 (1〜4)。深いブロックほど暗く描き、掘った穴の縁が明るく浮かぶ
   - 水は惑星の中心へ向かって流れる (game/water.js)。流れた水は ORIG を書き換えるので、生まれたときの素材は GEN に残す
   - 壊したブロックの跡には何も描かない (奥の壁は無い = 宇宙が見える。ユーザーの指示)
   ========================================================= */

const BS = 24;               // ブロック1辺 (ワールド単位)
const PLANET_NAME = "はじまりの星";
const PLANET_SEED = 7;
const PLANET_VER = 3;        // 生成の中身・保存の形を変えたら上げる (古い破壊ビットマップを読まない)
const SEA = 178;             // 海面の半径 (ブロック数)。地方ごとの地形はこれを基準に上下する
const GC = 234;              // 格子の中心 (惑星の中心のセル)
const D = GC * 2 + 1;        // 格子の幅
const NCELL = D * D;

const ORIG = new Uint8Array(NCELL);      // いまの素材 (0 = 何もない宇宙)。水が流れ込むと水に書き換わる (game/water.js)
const GEN = new Uint8Array(NCELL);       // 生まれたときの素材 (書き換えない。保存は GEN との差だけを持つ)
const BACK = new Uint8Array(NCELL);      // 地形の素材 (地中のセル。生成で「地中か」を見るのに使う。描かない)。0 = 地中ではない
const DEAD = new Uint8Array(NCELL);      // 1 = 破壊済み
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

/* ---------- 地方 (バイオーム) ----------
   c: 中心の方角 (rad。-π/2 が真上 = 出撃地点)、w: 広がり、h(θ): 海面からの地形の高さ (ブロック) */
const angNoise = (th, f, s) => fbm(Math.cos(th) * f + 50, Math.sin(th) * f + 50, PLANET_SEED + s);
const BIOMES = [
  { key: "meadow", name: "花の草原",         c: -1.571, w: 0.95, h: th => 3 + 3.5 * angNoise(th, 6, 1) },
  { key: "forest", name: "大樹の森",         c: -0.6,   w: 0.95, h: th => 4 + 3 * angNoise(th, 5, 2) },
  { key: "snow",   name: "雪の山脈",         c: 0.4,    w: 0.7,  h: th => 6 + 27 * Math.pow(1 - Math.abs(2 * angNoise(th, 7, 3) - 1), 1.6) },
  { key: "swamp",  name: "ヒカリダケの湿原", c: 1.24,   w: 0.6,  h: th => -0.6 + 1.8 * angNoise(th, 9, 4) },
  { key: "ocean",  name: "さんごの海",       c: 2.35,   w: 1.15, h: th => -15 + 6 * angNoise(th, 5, 5) },
  { key: "grove",  name: "木もれ日の林",     c: -2.5,   w: 0.8,  h: th => 3 + 3 * angNoise(th, 6, 6) },
];
const BIO = {}; BIOMES.forEach((b, i) => { BIO[b.key] = i; });

// 方角ごとの地形を前計算 (地形の高さ・地方・海の近さ)
const ANG_N = 4096;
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

/* ---------- 地中の素材 ---------- */
const M = MAT_ID;
function underground(gx, gy, d){
  const S = PLANET_SEED;
  const stoneT = (d - 20) / 36 + (fbm(gx / 17, gy / 17, S + 61) - 0.5) * 0.9;   // 深いほど石が増える
  if (stoneT > 0.5){
    if (d > 26 && Math.abs(fbm(gx / 10, gy / 10, S + 91) - 0.5) < 0.011) return M.coal;   // 石炭の筋
    const ore = hash2(gx >> 1, gy >> 1, S + 92);                                        // 鉱石は 2x2 の塊
    if (d > 45 && ore > 0.988) return M.iron;
    if (d > 16 && ore < 0.014) return M.copper;
    if (d > 40 && hash2(gx >> 1, gy >> 1, S + 93) > 0.9965) return M.fossil;
    if (fbm(gx / 12, gy / 12, S + 51) > 0.7) return M.clay;
    if (vnoise(gx / 5, gy / 5, S + 41) > 0.84) return M.gravel;
    return M.stone;
  }
  if (fbm(gx / 11, gy / 11, S + 51) > 0.63) return M.clay;
  const p = vnoise(gx / 6, gy / 6, S + 41);
  if (p > 0.82) return M.gravel;
  if (p < 0.08) return M.sand;
  if (d > 8 && hash2(gx >> 1, gy >> 1, S + 94) > 0.997) return M.fossil;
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
      if (d < 1) return M.grass;
      if (d < 5) return M.soil;
      break;
    case "forest":
      if (d < 1) return vnoise(gx / 3, gy / 3, S + 8) > 0.62 ? M.humus : M.grass;
      if (d < 4.5) return M.humus;
      break;
    case "snow": {
      const cap = 2 + vnoise(gx / 4, gy / 4, S + 9) * 1.6;
      if (d < cap + 1) return h - SEA < 15 && vnoise(gx / 9, gy / 9, S + 10) > 0.42 ? M.ice : M.snow;   // 谷には凍った湖
      if (r > SEA - 3) return vnoise(gx / 7, gy / 7, S + 11) > 0.86 ? M.gravel : M.stone;            // 山の体
      break;
    }
    case "swamp":
      if (d < 2.5) return M.mud;
      if (d < 5) return vnoise(gx / 4, gy / 4, S + 12) > 0.5 ? M.mud : M.humus;
      break;
    case "ocean":
      if (d < 2.5) return M.sand;
      if (d < 4) return vnoise(gx / 3, gy / 3, S + 13) > 0.55 ? M.gravel : M.sand;
      break;
  }
  return underground(gx, gy, d);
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
      if (d >= 0){
        const m = solidMaterial(gx, gy, r, d, a);
        BACK[i] = m;
        const cave = m === M.core || m === M.crystal || m === M.bedrock ? 0 : caveAt(gx, gy, r, d);
        ORIG[i] = cave ? M.water : m;   // 洞窟は全部、水で満たす (ユーザーの指示: 穴を残さない)
      } else if (r <= SEA){
        ORIG[i] = M.water;   // 海 (地形が海面より低いところ)
      }
    }
  }
  // 2. 洞窟 (水で満ちている) の壁: 苔がむし、ところどころに水晶 (深い所) とキノコ (浅い所)
  for (let i = 0; i < NCELL; i++){
    if (ORIG[i] !== M.water || BACK[i] === 0) continue;
    for (const j of [i - 1, i + 1, i - D, i + D]){
      const m = ORIG[j];
      if (m !== M.stone && m !== M.soil && m !== M.clay && m !== M.gravel) continue;
      const hv = hash2(j, 3, S + 20), r = Math.hypot(j % D - GC, ((j / D) | 0) - GC);
      if (hv > 0.955) ORIG[j] = r < SEA - 70 ? M.crystal : M.mushroom;
      else if (m === M.stone && hv < 0.6) ORIG[j] = M.moss;
    }
  }
  // 3. 地表の飾り: 木・花・キノコ・珊瑚
  const surfaceTest = i => isEmpty(i);
  const rnd = (a, k) => hash2(a, k, S + 30);
  function tree(th, big, a){
    const h = ANG_H[a];
    if (h < SEA + 0.5) return;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux;
    const L = big ? 9 + rnd(a, 1) * 10 : 4 + rnd(a, 1) * 4;
    const rc = big ? 4.6 + rnd(a, 2) * 3.4 : 2.6 + rnd(a, 2) * 1.6;
    // 葉の茂み (でこぼこの円をいくつか重ねる)
    const blobs = big ? 3 : 1;
    for (let k = 0; k < blobs; k++){
      const off = big ? (k - 1) * rc * 0.75 : 0, lift = big ? (k === 1 ? rc * 0.5 : 0) : 0;
      const cr = h + L + rc * 0.45 + lift, cx = ux * cr + px * off, cy = uy * cr + py * off, rr = big && k !== 1 ? rc * 0.72 : rc;
      for (let y = Math.floor(cy - rr - 1); y <= cy + rr + 1; y++){
        for (let x = Math.floor(cx - rr - 1); x <= cx + rr + 1; x++){
          const dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (dd < rr * (0.78 + 0.38 * vnoise(x * 0.6, y * 0.6, S + 31))){
            const i = cellAt(x, y);
            if (i >= 0 && isEmpty(i)) ORIG[i] = big && hash2(x, y, S + 32) < 0.045 ? M.fruit : M.leaves;
          }
        }
      }
    }
    // 幹 (根は地中の土に食い込む) と、大樹は左右に枝
    const tw = big ? 1.1 : 0.55;
    const isGround = i => [M.soil, M.grass, M.humus, M.sand, M.mud].includes(ORIG[i]);
    for (let t = -4; t <= L + rc * 0.2; t += 0.4){
      for (let k = -tw; k <= tw + 0.01; k += 0.5){
        const rr = h + t, x = ux * rr + px * k, y = uy * rr + py * k;
        setIf(x, y, M.wood, i => t < 0 ? isGround(i) : ORIG[i] === 0 || ORIG[i] === M.leaves || ORIG[i] === M.fruit);
      }
    }
    if (big){
      for (const side of [-1, 1]){
        const t0 = L * (0.5 + rnd(a, 3 + side) * 0.2), ang = th + side * 0.55, len = 3 + rnd(a, 5 + side) * 3;
        for (let t = 0; t <= len; t += 0.4){
          const x = ux * (h + t0) + Math.cos(ang) * t, y = uy * (h + t0) + Math.sin(ang) * t;
          setIf(x, y, M.wood, i => ORIG[i] === 0 || ORIG[i] === M.leaves);
        }
      }
    }
  }
  function mushroom(th, a){
    const h = ANG_H[a], ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux;
    const L = 2.5 + rnd(a, 11) * 3, rc = 2.4 + rnd(a, 12) * 1.8, base = Math.max(h, SEA);
    for (let t = -1; t <= L; t += 0.4) for (const k of [-0.4, 0.4]) setIf(ux * (base + t) + px * k, uy * (base + t) + py * k, M.mushroom, i => ORIG[i] === 0 || ORIG[i] === M.water || ORIG[i] === M.mud);
    const cr = base + L, cx = ux * cr, cy = uy * cr;   // 傘: 外向きの半円
    for (let y = Math.floor(cy - rc - 1); y <= cy + rc + 1; y++) for (let x = Math.floor(cx - rc - 1); x <= cx + rc + 1; x++){
      const ex = x + 0.5 - cx, ey = y + 0.5 - cy;
      if (Math.hypot(ex, ey) < rc && ex * ux + ey * uy > -0.6) setIf(x, y, M.mushroom, isEmpty);
    }
  }
  function coral(th, a){
    let r = ANG_H[a] + 0.5, lat = 0;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, len = 2 + rnd(a, 21) * 5;
    for (let s = 0; s < len && r < SEA - 1; s++, r += 1){
      lat += (hash2(a, s, S + 22) - 0.5) * 1.2;
      setIf(ux * r + px * lat, uy * r + py * lat, M.coral, i => ORIG[i] === M.water);
      if (hash2(a, s, S + 23) > 0.7) setIf(ux * r + px * (lat + 1), uy * r + py * (lat + 1), M.coral, i => ORIG[i] === M.water);
    }
  }
  const step = (spacing, a) => Math.max(1, Math.round(spacing / (ANG_H[a] * Math.PI * 2) * ANG_N));
  for (let a = 0; a < ANG_N;){
    const th = (a + 0.5) / ANG_N * Math.PI * 2 - Math.PI, b = BIOMES[ANG_B[a]].key, j = rnd(a, 40);
    if (nearBase(th)) a += step(6, a);   // 宇宙基地の下は広場 (木が基地に刺さらないように)
    else if (b === "forest"){ tree(th, true, a); a += step(7 + j * 5, a); }
    else if (b === "grove"){ tree(th, j < 0.35, a); a += step(8 + j * 6, a); }
    else if (b === "meadow"){ if (j < 0.4) tree(th, false, a); a += step(16 + j * 14, a); }
    else if (b === "swamp"){ if (j < 0.75) mushroom(th, a); a += step(7 + j * 6, a); }
    else if (b === "ocean"){ if (ANG_H[a] < SEA - 3 && j < 0.55) coral(th, a); a += step(1.3 + j * 1.5, a); }
    else a += step(6, a);
  }
  // 花: 草原 (と林) の地面の上に、まとまって咲く
  for (let a = 0; a < ANG_N; a++){
    const th = (a + 0.5) / ANG_N * Math.PI * 2 - Math.PI, b = BIOMES[ANG_B[a]].key;
    if (b !== "meadow" && b !== "grove") continue;
    if (angNoise(th, 40, 41) < (b === "meadow" ? 0.45 : 0.62) || rnd(a, 42) > 0.6) continue;
    const rr = ANG_H[a] + 0.55;
    setIf(Math.cos(th) * rr, Math.sin(th) * rr, M.flower, surfaceTest);
  }
  // 4. 空に浮かぶ雲
  for (let k = 0; k < 15; k++){
    const th = hash2(k, 1, S + 50) * Math.PI * 2 - Math.PI, cr = SEA + 38 + hash2(k, 2, S + 50) * 8;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, puffs = 3 + (hash2(k, 3, S + 50) * 3 | 0);
    for (let p = 0; p < puffs; p++){
      const off = (p - (puffs - 1) / 2) * 2.6, pr = 1.8 + hash2(k, 10 + p, S + 50) * 1.6;
      const cx = ux * (cr + (p % 2) * 0.8) + px * off, cy = uy * (cr + (p % 2) * 0.8) + py * off;
      for (let y = Math.floor(cy - pr - 1); y <= cy + pr + 1; y++) for (let x = Math.floor(cx - pr - 1); x <= cx + pr + 1; x++){
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < pr) setIf(x, y, M.cloud, isEmpty);
      }
    }
  }
  // 5. 宇宙基地に重なる空の飾り (雲・葉など。地中ではないもの) を消す
  const bx0 = w2g(BASE_X - BASE_HALF_W - 40) - 1, bx1 = w2g(BASE_X + BASE_HALF_W + 40) + 1;
  const by0 = w2g(BASE_Y + BASE_TOP - 40) - 1, by1 = w2g(BASE_Y + BASE_LOW) + 1;
  for (let gy = by0; gy <= by1; gy++) for (let gx = bx0; gx <= bx1; gx++){ const i = gy * D + gx; if (!BACK[i]) ORIG[i] = 0; }
  // 6. HP と総数
  for (let i = 0; i < NCELL; i++){
    const m = ORIG[i];
    if (!m) continue;
    MAXHP[i] = HP[i] = cellMaxHp(i, m);
    PLANET_TOTAL++;
  }
  GEN.set(ORIG);
})();
// 深さによる硬さの倍率 (地表 1 → 中心 4)
function hpDepthMul(r){ return 1 + 3 * clamp(1 - r / SEA, 0, 1); }
// セル i に素材 m があるときの最大 HP (1 以上の整数。水が流れ込んだときも使う)
function cellMaxHp(i, m){ return Math.max(1, Math.round(MATS[m].hp * hpDepthMul(Math.hypot(i % D - GC, ((i / D) | 0) - GC)))); }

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
function relightAround(i){
  const gx = i % D, gy = (i / D) | 0;
  LIGHT[i] = 0;
  for (let y = Math.max(0, gy - LIGHT_MAX); y <= Math.min(D - 1, gy + LIGHT_MAX); y++){
    for (let x = Math.max(0, gx - LIGHT_MAX); x <= Math.min(D - 1, gx + LIGHT_MAX); x++){
      const j = y * D + x;
      if (!LIGHT[j]) continue;
      const v = Math.max(Math.abs(x - gx), Math.abs(y - gy));
      if (v < LIGHT[j]){ LIGHT[j] = v; paintCell(j); }
    }
  }
}

// 空気までの距離 (1〜LIGHT_MAX)。まわりの輪を近い順に見る
function airDist(gx, gy){
  for (let d = 1; d < LIGHT_MAX; d++){
    const x0 = Math.max(0, gx - d), x1 = Math.min(D - 1, gx + d), y0 = Math.max(0, gy - d), y1 = Math.min(D - 1, gy + d);
    for (let x = x0; x <= x1; x++) if ((gy - d >= 0 && isAir((gy - d) * D + x)) || (gy + d < D && isAir((gy + d) * D + x))) return d;
    for (let y = y0 + 1; y < y1; y++) if ((gx - d >= 0 && isAir(y * D + gx - d)) || (gx + d < D && isAir(y * D + gx + d))) return d;
  }
  return LIGHT_MAX;
}
// 1セルが空気からブロックになった (水が流れ込んだ: game/water.js): 明るさが変わりうるのは、そのセルがいちばん近い空気だったセルだけ
function relightFill(i){
  const gx = i % D, gy = (i / D) | 0;
  for (let y = Math.max(0, gy - LIGHT_MAX); y <= Math.min(D - 1, gy + LIGHT_MAX); y++){
    for (let x = Math.max(0, gx - LIGHT_MAX); x <= Math.min(D - 1, gx + LIGHT_MAX); x++){
      const j = y * D + x;
      if (isAir(j) || LIGHT[j] < Math.max(Math.abs(x - gx), Math.abs(y - gy))) continue;   // ほかにもっと近い空気がある
      const v = airDist(x, y);
      if (v !== LIGHT[j]){ LIGHT[j] = v; paintCell(j); }
    }
  }
}

/* ---------- 惑星の縮小画像 (1セル = 1px) ----------
   引いたズーム・ミニマップで使う。ブロックは明るさ込みの色、掘った跡は何も描かない (宇宙が見える) */
const planetCv = document.createElement("canvas");
planetCv.width = planetCv.height = D;
const planetCtx = planetCv.getContext("2d");
function cellRgb(i){
  const m = ORIG[i];
  return m && !DEAD[i] ? shade(MATS[m].rgb, LIGHT_K[lightLevel(i)] * (0.92 + hash2(i, 7, 99) * 0.16)) : null;
}
function paintPlanet(){
  const img = planetCtx.createImageData(D, D), px = img.data;
  for (let i = 0; i < NCELL; i++){
    const c = cellRgb(i);
    if (!c) continue;
    const o = i * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  planetCtx.putImageData(img, 0, 0);
}
function paintCell(i){
  const c = cellRgb(i), x = i % D, y = (i / D) | 0;
  if (c){ planetCtx.fillStyle = rgbStr(c); planetCtx.fillRect(x, y, 1, 1); }
  else planetCtx.clearRect(x, y, 1, 1);
}

// ブロックを壊す (素材の獲得などは game/drill.js 側)。まわりの水が流れ込み始める (game/water.js)
function destroyCell(i){
  if (!cellAlive(i)) return false;
  DEAD[i] = 1; HP[i] = 0;
  planetBroken++; planetDirty = true;
  paintCell(i);
  relightAround(i);
  waterWakeAround(i);
  return true;
}

/* ---------- セーブ: 生まれたとき (GEN) との差のビットマップ 2 枚 (base64) ----------
   1 枚目 = 生まれたときは水以外のブロックで、いまは無いセル (壊した。水が流れ込んでいても立てる)
   2 枚目 = いま水があるセル (水は流れるので、いまの場所をそのまま持つ) */
const PLANET_KEY = "bish-planet-v" + PLANET_VER;
const PLANET_BYTES = Math.ceil(NCELL / 8);
function savePlanet(force){
  if (!planetDirty && !force) return;
  const W = MAT_ID.water, bytes = new Uint8Array(PLANET_BYTES * 2);
  for (let i = 0; i < NCELL; i++){
    const g = GEN[i], alive = ORIG[i] !== 0 && DEAD[i] === 0;
    if (g && g !== W && !(alive && ORIG[i] === g)) bytes[i >> 3] |= 1 << (i & 7);
    if (alive && ORIG[i] === W) bytes[PLANET_BYTES + (i >> 3)] |= 1 << (i & 7);
  }
  let bin = "";
  for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(k, k + 0x8000));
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
      const bin = atob(raw), W = MAT_ID.water;
      if (bin.length !== PLANET_BYTES * 2) throw new Error("size");
      const bit = (o, i) => (bin.charCodeAt(o + (i >> 3)) >> (i & 7)) & 1;
      for (let i = 0; i < NCELL; i++){
        const g = GEN[i];
        if (bit(PLANET_BYTES, i)){ ORIG[i] = W; DEAD[i] = 0; HP[i] = MAXHP[i] = cellMaxHp(i, W); }   // 水がある (流れてきた所も)
        else if (g && (g === W || bit(0, i))){ DEAD[i] = 1; HP[i] = 0; }                            // 掘った・水が流れ去った
      }
      let alive = 0;
      for (let i = 0; i < NCELL; i++) if (ORIG[i] && !DEAD[i]) alive++;
      planetBroken = Math.max(0, PLANET_TOTAL - alive);   // 水は流れても数が変わらないので、残っている数から数える
      planetFresh = false;
    } catch (e) { resetPlanet(); /* 壊れたデータは無視して新品の惑星で始める */ }
  }
  computeLight();
  paintPlanet();
}
loadPlanet();
