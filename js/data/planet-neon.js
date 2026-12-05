"use strict";
/* =========================================================
   data/planet-neon.js - ネオンの星の素材の置き方と、地表の建物 (data/planet.js の生成が NEON のときに呼ぶ)

   ユーザーの指示: Ender Magnolia を参考に、ネオンの星を本格的に。霧に沈むネオンの工業都市の星。
   地形の形 (6 つの地方・地層・洞窟) ははじまりの星と同じしくみで、素材と地表の飾りがまるごと違う:
     霧の下町 (真上。宇宙基地の下)  石畳の通りに、尖った屋根の煉瓦の家並み (ガス灯の窓・色ガラス)・街灯
     緋の樹海                       ねじれた緋木の大樹と緋葉の天蓋。葉の下に灯り花が垂れて光る
     尖塔の山脈                     スレートと灰岩の山の上に、鋳鉄の尖塔の群れ。色ガラスの窓と、光る十字
     瘴気の沼                       汚泥の沼に、光る胞子茸と、朽ちて傾いた錆鉄の管
     霧の海                         海は「霧」(流れる素材 = data/planet.js の LIQ)。灰の海の底に、白亜の水道橋のアーチが沈む
     煙突の工場街                   煤の地面に、鋸屋根の工場・高い煙突・壁の歯車・宙をわたる真鍮管・スラグの山
   空には煤煙の雲と、浮かぶガス灯。地中は灰土 → 灰岩 (瓦礫・錆鉄・煤の筋・黒鉄鉱・魔石・遺物)・埋もれた街の土台・地下の真鍮管。
   洞窟は霧で満ち、壁に胞子茸と霧晶。中心は霧核を霧晶と黒曜石がつつむ
   - 形は座標とシードだけで決まる (セーブには差だけを持つ)。何度生成しても同じ星になる
   - 建物は neonStamp で「地面からの高さ t・横 lat」の局所の座標で塗る (星は丸いので、建物は地面の向きに立つ)
   - ここの関数は data/planet.js の生成の中から呼ぶ (読み込みはこのファイルが先。中で使う ANG_H などは呼ぶときにはある)
   ========================================================= */

// 建物の土台が置きかえてよい、地面のやわらかい素材
const NEON_SOFT = new Uint8Array(MATS.length);
for (const k of ["cobble", "ashsoil", "soot", "redleaf", "sludge", "ash", "slate", "rubble", "slag"]) NEON_SOFT[MAT_ID[k]] = 1;
const NEON_HOUSE_GAP = 1.2;     // 下町の家と家のすきま (ブロック)
const NEON_SPIRE_GAP = 7;       // 尖塔の群れの間かく
const NEON_LANTERNS = 70;       // 空に浮かぶガス灯の数
const NEON_SMOG = 120;          // 煤煙の雲の数

const neonRnd = (a, k) => hash2(a, k, PLANET_SEED + 300);
const neonTh = a => (a + 0.5) / ANG_N * Math.PI * 2 - Math.PI;
// 角度の番号 a の地面で spacing ブロック進むのに要る、角度の番号の数
const neonStep = (spacing, a) => Math.max(1, Math.round(spacing / (ANG_H[a] * Math.PI * 2) * ANG_N));
const neonFree = (i, t) => isEmpty(i) || (t < 0.5 && BACK[i] !== 0 && NEON_SOFT[ORIG[i]] === 1);

/* 角度 th の地面 (半径 base) に立つ形を塗る。lat = 横 (−w〜w)・t = 地面からの高さ (t0〜t1)。fn(lat, t) → 素材 (0 = 塗らない)
   test(i, t) を省くと、地面より上は空いたセルだけ・地面の近く (t < 0.5) はやわらかい地面も置きかえる (土台) */
function neonStamp(th, base, w, t0, t1, fn, test){
  const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let q = 0; q < 4; q++){
    const t = q & 1 ? t1 : t0, l = q & 2 ? w : -w, x = ux * (base + t) + px * l, y = uy * (base + t) + py * l;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  for (let y = Math.floor(y0) - 1; y <= Math.ceil(y1); y++) for (let x = Math.floor(x0) - 1; x <= Math.ceil(x1); x++){
    const cx = x + 0.5, cy = y + 0.5, t = cx * ux + cy * uy - base, l = cx * px + cy * py;
    if (t < t0 || t > t1 || l < -w || l > w) continue;
    const m = fn(l, t);
    if (!m) continue;
    const i = cellAt(x, y);
    if (i < 0 || !(test ? test(i, t) : neonFree(i, t))) continue;
    ORIG[i] = m;
    if (BACK[i]) BACK[i] = m;
  }
}

/* ---------- 地形の素材 ---------- */
// 地形の中のセル (d = 地表からの深さ、r = 中心からの距離。どちらもブロック)
function neonSolid(gx, gy, r, d, a){
  const S = PLANET_SEED, N = MAT_ID, h = ANG_H[a], b = BIOMES[ANG_B[a]].key;
  const cn = vnoise(gx * 0.22, gy * 0.22, S + 5);
  if (r < 6 + cn * 2.5) return N.mistcore;
  if (r < 12 + cn * 3) return N.mistcrystal;
  if (r < 26 + (cn - 0.5) * 6) return hash2(gx, gy, S + 6) < 0.06 ? N.magistone : N.obsidian;
  if (ANG_SEAW[a] > 0.18 && h < SEA + 3.5 && d < 3) return N.ash;   // 霧の海の灰の浜
  switch (b){
    case "meadow":   // 霧の下町: 石畳の通り (下は瓦礫まじりの灰土)
      if (d < 1.6) return N.cobble;
      if (d < SURFACE_D) return vnoise(gx / 4, gy / 4, S + 14) > 0.64 ? N.rubble : N.ashsoil;
      break;
    case "grove":    // 煙突の工場街: 煤の地面とスラグの溜まり
      if (d < 2.4) return vnoise(gx / 3.5, gy / 3.5, S + 15) > 0.62 ? N.slag : N.soot;
      if (d < SURFACE_D) return N.ashsoil;
      break;
    case "forest":   // 緋の樹海: 降り積もった緋葉と、地中を這う緋木の根
      if (d < 1.5) return N.redleaf;
      if (d < SURFACE_D) return vnoise(gx / 3, gy / 3, S + 8) > 0.78 ? N.redwood : N.ashsoil;
      break;
    case "snow":     // 尖塔の山脈: スレートの崖と灰の斜面、山の体は灰岩
      if (d < 2.6) return vnoise(gx / 5, gy / 5, S + 9) > 0.45 ? N.slate : N.ash;
      if (r > SEA - 3) return vnoise(gx / 7, gy / 7, S + 11) > 0.82 ? N.rubble : N.ashstone;
      break;
    case "swamp":    // 瘴気の沼: 汚泥と、沈んだ錆鉄
      if (d < 3.5) return N.sludge;
      if (d < 6.2) return vnoise(gx / 4, gy / 4, S + 12) > 0.58 ? N.rust : N.sludge;
      break;
    case "ocean":    // 霧の海の底: 灰と瓦礫
      if (d < 2.5) return N.ash;
      if (d < 4) return vnoise(gx / 3, gy / 3, S + 13) > 0.55 ? N.rubble : N.ash;
      break;
  }
  return neonUnder(gx, gy, d);
}
// 地中 (どの地方も同じ): 浅い所は灰土、深いほど灰岩。埋もれた街の土台 (煉瓦の壁と石畳の床)
function neonUnder(gx, gy, d){
  const S = PLANET_SEED, N = MAT_ID;
  if (d > 9 && d < 24){
    const cx = Math.floor(gx / 15), cy = Math.floor(gy / 15);
    if (hash2(cx, cy, S + 97) > 0.7){
      const lx = gx - cx * 15, ly = gy - cy * 15, w = 6 + (hash2(cx, cy, S + 98) * 6 | 0), hh = 4 + (hash2(cx, cy, S + 99) * 5 | 0);
      if (lx >= 2 && lx < 2 + w && ly >= 3 && ly < 3 + hh){
        if (ly === 2 + hh) return N.cobble;                                  // 床
        if (lx === 2 || lx === 1 + w || ly === 3) return hash2(gx, gy, S + 96) < 0.2 ? N.rubble : N.brick;   // 壁 (崩れた所は瓦礫)
        return hash2(gx, gy, S + 95) < 0.12 ? N.relic : N.rubble;           // 中は瓦礫 (たまに遺物)
      }
    }
  }
  const stoneT = (d - 22) / 36 + (fbm(gx / 17, gy / 17, S + 61) - 0.5) * 0.9;
  if (stoneT > 0.5){
    if (d > 26 && Math.abs(fbm(gx / 10, gy / 10, S + 91) - 0.5) < 0.011) return N.soot;   // 煤の筋
    const ore = hash2(gx >> 1, gy >> 1, S + 92);
    if (d > 45 && ore > 0.988) return N.magistone;
    if (d > 16 && ore < 0.016) return N.blackiron;
    if (d > 36 && hash2(gx >> 1, gy >> 1, S + 93) > 0.99) return N.relic;
    if (fbm(gx / 12, gy / 12, S + 51) > 0.67) return N.rust;
    if (vnoise(gx / 5, gy / 5, S + 41) > 0.68) return N.rubble;
    return N.ashstone;
  }
  if (d > SURFACE_D + 1 && Math.abs(fbm(gx / 10, gy / 10, S + 91) - 0.5) < 0.0075) return N.soot;
  if (fbm(gx / 11, gy / 11, S + 51) > 0.6) return d > 12 && hash2(gx >> 1, gy >> 1, S + 94) > 0.94 ? N.blackiron : N.rust;
  const p = vnoise(gx / 6, gy / 6, S + 41);
  if (p > 0.68) return N.rubble;
  if (p < 0.12) return N.ash;
  return N.ashsoil;
}
const neonNoCave = m => m === MAT_ID.mistcore || m === MAT_ID.mistcrystal || m === MAT_ID.obsidian;

/* ---------- 建物 ---------- */
// 霧の下町の家: 煉瓦の壁・ガス灯の窓 (たまに色ガラス・消えた窓)・尖ったスレートの屋根・煙突。w = 幅の半分
function neonHouse(th, a, w){
  const N = MAT_ID, h = ANG_H[a], H = 5 + neonRnd(a, 2) * 9, R = 2.6 + w * (0.9 + neonRnd(a, 3) * 0.7);
  const chim = neonRnd(a, 4) < 0.6 ? (neonRnd(a, 5) < 0.5 ? -1 : 1) * w * 0.55 : 0, top = H + R * 0.7 + 1.6;
  const cols = w > 3 ? [-w * 0.5, w * 0.5] : [0];
  neonStamp(th, h, w + 0.8, -2.5, H + R + 2.2, (l, t) => {
    const al = Math.abs(l);
    if (chim && Math.abs(l - chim) < 0.55 && t >= H - 0.5 && t < top) return t > top - 0.9 ? N.soot : N.brick;   // 煙突 (口は煤)
    if (t < H){
      if (al > w) return 0;
      if (t < 0.3) return N.brick;                                          // 土台
      if (cols.length === 2 && t < 2.2 && al < 0.55) return N.ironwork;     // 扉
      if (t > H - 0.8) return N.ironwork;                                   // 軒の鉄の帯
      const row = Math.floor((t - 1.6) / 3), rt = t - 1.6 - row * 3;
      if (row >= 0 && rt < 2) for (let k = 0; k < cols.length; k++){
        if (Math.abs(l - cols[k]) >= 0.55) continue;
        const v = hash2(a, row * 7 + k, PLANET_SEED + 310);
        return v < 0.55 ? N.lamp : v < 0.72 ? N.glass : N.ironwork;
      }
      return N.brick;
    }
    if (al < (w + 0.7) * (1 - (t - H) / R)) return N.slate;                 // 屋根
    if (al < 0.5 && t < H + R + 1.8) return N.ironwork;                     // 屋根の先の飾り
    return 0;
  });
}
// 街灯: 鋳鉄の柱の先にガス灯と笠
function neonStreetLamp(th, a){
  const N = MAT_ID, h = ANG_H[a], H = 3 + neonRnd(a, 9) * 2.5;
  neonStamp(th, h, 1, -1, H + 1.8, (l, t) => {
    const al = Math.abs(l);
    if (t < H) return al < 0.5 ? N.ironwork : 0;
    if (t < H + 1) return al < 0.5 ? N.lamp : 0;
    return al < 0.9 ? N.ironwork : 0;
  });
}
// 尖塔: 鋳鉄の柱と帯・真ん中に色ガラスの窓・スレートの尖った屋根・先に光る色ガラスの十字・足もとに控え壁
function neonSpire(th, a, k){
  const N = MAT_ID, h = surfaceR(th), sc = k ? 0.55 + neonRnd(a, 20 + k) * 0.25 : 1;
  const w = (1.3 + neonRnd(a, 21) * 1.3) * (k ? 0.8 : 1), H = (9 + neonRnd(a, 22) * 13) * sc, R = (4 + w * 2.6 + neonRnd(a, 23) * 4) * sc;
  neonStamp(th, h, w + 1.8, -3, H + R + 3.6, (l, t) => {
    const al = Math.abs(l);
    if (t < H){
      if (al > w) return al < w + 1.7 * (1 - t / (H * 0.4)) ? N.ironwork : 0;   // 控え壁
      if (t < 0.3 || al > w - 0.9 || (t + 0.5) % 4.5 < 1) return N.ironwork;    // 柱と帯
      return al < 0.55 ? N.glass : N.slate;
    }
    if (t < H + R) return al < (w + 0.35) * (1 - (t - H) / R) ? N.slate : 0;
    const tc = t - H - R;
    if (al < 0.5 && tc < 3.4) return N.glass;                    // 十字の縦
    if (tc > 1.4 && tc < 2.4 && al < 1.5) return N.glass;        // 十字の横
    return 0;
  });
}
// 工場: 煉瓦の壁と緑青の鉄骨の柱・ガス灯の窓の列・鋸屋根 (スレートと天窓の色ガラス)・壁の歯車・となりに煙突。w = 幅の半分
function neonFactory(th, a, w){
  const N = MAT_ID, h = ANG_H[a], H = 5 + neonRnd(a, 31) * 4, side = neonRnd(a, 32) < 0.5 ? -1 : 1;
  const sx = side * (w - 1.2), sH = H + 8 + neonRnd(a, 33) * 10;           // 煙突 (壁の端に立つ)
  const gx = -side * w * 0.35, gt = H * 0.55, gr = 1.4 + neonRnd(a, 34) * 1.2;   // 壁の歯車
  neonStamp(th, h, w + 0.6, -2.5, Math.max(sH, H + 3) + 0.8, (l, t) => {
    const al = Math.abs(l);
    if (Math.abs(l - sx) < 1.1 && t >= H && t < sH){                         // 煙突
      if (t > sH - 0.9) return N.soot;
      return (t - H) % 5 < 0.9 ? N.girder : N.brick;
    }
    if (al > w) return 0;
    if (t < H){
      if (t < 0.3) return N.brick;
      if (al > w - 1) return N.girder;                                         // 鉄骨の柱
      const gd = Math.hypot(l - gx, t - gt);
      if (gd < gr + 0.7) return gd < 0.8 ? N.ironwork : N.gear;               // 歯車
      if (t > 1.6 && t < 3.6 && ((l + w + 0.5) % 2.6) < 1) return N.lamp;     // 窓の列
      if (Math.abs(t - (H - 0.6)) < 0.5) return N.girder;                     // 梁
      return N.brick;
    }
    const q = (l + w) % 3.2, tooth = 2.4 * (1 - q / 3.2);                      // 鋸屋根
    if (t - H < tooth) return q < 0.7 ? N.glass : N.slate;
    return 0;
  });
}
// スラグの山 (工場街の地面の上の小さな盛り上がり)
function neonSlagHeap(th, a){
  const N = MAT_ID, h = ANG_H[a], rr = 1.6 + neonRnd(a, 41) * 1.6;
  neonStamp(th, h, rr, -1, rr * 0.8, (l, t) => Math.hypot(l, t * 1.25) < rr * (0.85 + 0.3 * vnoise(l * 0.9 + a, t * 0.9, PLANET_SEED + 42)) ? N.slag : 0);
}
// 緋の大樹: ねじれた緋木の幹と枝・緋葉の天蓋 (灯り花はあとで葉の下に垂らす)
function neonTree(th, a){
  const N = MAT_ID, h = ANG_H[a];
  if (h < SEA + 0.5) return;
  const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, S = PLANET_SEED;
  const L = 8 + neonRnd(a, 51) * 11, rc = 6.4 + neonRnd(a, 52) * 4.6, bend = (neonRnd(a, 53) - 0.5) * 0.12;
  // 天蓋 (横に広い楕円のこぶを 3 つ)
  for (let k = 0; k < 3; k++){
    const off = (k - 1) * rc * 0.9 + bend * L * L * 0.5, lift = k === 1 ? rc * 0.35 : 0, cr = h + L + rc * 0.25 + lift;
    const cx = ux * cr + px * off, cy = uy * cr + py * off, rr = k === 1 ? rc : rc * 0.72;
    for (let y = Math.floor(cy - rr - 1); y <= cy + rr + 1; y++) for (let x = Math.floor(cx - rr - 1); x <= cx + rr + 1; x++){
      const ex = x + 0.5 - cx, ey = y + 0.5 - cy, rad = ex * ux + ey * uy, lat = ex * px + ey * py;
      if (Math.hypot(lat, rad * 1.5) < rr * (0.86 + 0.36 * vnoise(x * 0.6, y * 0.6, S + 54))) setIf(x, y, N.redleaf, isEmpty);
    }
  }
  // 幹 (曲がりながら伸び、根は地面に食い込む) と左右の枝
  for (let t = -4; t <= L + rc * 0.2; t += 0.35){
    const tw = 1.5 - Math.min(1, Math.max(0, t) / L) * 0.7, lat0 = bend * t * t * 0.5;
    for (let k = -tw; k <= tw + 0.01; k += 0.45){
      const x = ux * (h + t) + px * (lat0 + k), y = uy * (h + t) + py * (lat0 + k);
      setIf(x, y, N.redwood, i => t < 0 ? NEON_SOFT[ORIG[i]] === 1 : ORIG[i] === 0 || ORIG[i] === N.redleaf);
    }
  }
  for (const side of [-1, 1]){
    const t0 = L * (0.45 + neonRnd(a, 55 + side) * 0.25), len = 3 + neonRnd(a, 57 + side) * 4, ang = th + side * 0.75;
    for (let t = 0; t <= len; t += 0.4){
      const lat0 = bend * t0 * t0 * 0.5, x = ux * (h + t0) + px * lat0 + Math.cos(ang) * t, y = uy * (h + t0) + py * lat0 + Math.sin(ang) * t;
      setIf(x, y, N.redwood, i => ORIG[i] === 0 || ORIG[i] === N.redleaf);
    }
  }
}
// 胞子茸 (沼の大きな光るキノコ。柄は汚泥)
function neonShroom(th, a){
  const N = MAT_ID, h = Math.max(ANG_H[a], SEA), L = 2.5 + neonRnd(a, 61) * 4.5, rc = 2.4 + neonRnd(a, 62) * 2.4;
  neonStamp(th, h, rc + 0.5, -1, L + rc + 0.5, (l, t) => {
    if (t < L) return Math.abs(l) < 0.6 ? N.sludge : 0;
    const e = t - L + rc * 0.35;
    return Math.hypot(l, e * 1.3) < rc && e > 0 ? N.spore : 0;
  }, (i, t) => isEmpty(i) || (t < 0.5 && BACK[i] !== 0 && NEON_SOFT[ORIG[i]] === 1));   // 空いた所と、根もとのやわらかい地面だけ
}
// 朽ちた錆鉄の管 (沼から斜めに突き出す。先に真鍮のつば)
function neonWreck(th, a){
  const N = MAT_ID, h = ANG_H[a], L = 4 + neonRnd(a, 71) * 6, lean = (neonRnd(a, 72) - 0.5) * 1.1;
  neonStamp(th, h, L * 0.6 + 1.5, -1.5, L + 1, (l, t) => {
    const c = t * lean;
    if (Math.abs(l - c) < 0.7) return t > L - 0.9 ? N.pipe : N.rust;
    return 0;
  });
}
// 霧の海の底に沈んだ水道橋: 白亜の柱とアーチ、上に通路。len = 長さ (ブロック)
function neonAqueduct(th, a, len){
  const N = MAT_ID, h = ANG_H[a], Hd = Math.min(SEA - h - 2.5, 7 + neonRnd(a, 81) * 5), P = 5.4, half = P / 2, inner = half - 0.75;
  if (Hd < 4) return;
  neonStamp(th, h, len / 2, -2, Hd + 2.6, (l, t) => {
    const u = ((l + len / 2) % P + P) % P - half;
    // 崩れた所 (ところどころ通路とアーチが落ちている)
    const broken = vnoise((l + a) * 0.18, 3, PLANET_SEED + 82) > 0.68;
    if (Math.abs(u) >= inner) return broken && t > Hd * 0.55 ? 0 : N.chalk;   // 柱
    if (broken) return 0;
    const curve = Hd - 2.4 + 2.2 * Math.sqrt(1 - (u / inner) * (u / inner));
    if (t >= curve && t < Hd + 1.4) return N.chalk;                           // アーチと通路
    if (t >= Hd + 1.4 && t < Hd + 2.4 && Math.floor(l + len) % 2 === 0) return N.chalk;   // 欄干
    return 0;
  }, (i, t) => ORIG[i] === LIQ || (t < 0.5 && NEON_SOFT[ORIG[i]] === 1));
}

/* ---------- 地表の飾りをまとめて置く (生成の 2〜4 段目の代わり) ---------- */
function neonDecorate(){
  const N = MAT_ID, S = PLANET_SEED;
  // 2. 洞窟 (霧で満ちている) の壁: 深い所は霧晶、浅い所は胞子茸、灰岩は錆びる
  for (let i = 0; i < NCELL; i++){
    if (ORIG[i] !== LIQ || BACK[i] === 0) continue;
    for (const j of [i - 1, i + 1, i - D, i + D]){
      const m = ORIG[j];
      if (m !== N.ashstone && m !== N.ashsoil && m !== N.rubble && m !== N.rust) continue;
      const hv = hash2(j, 3, S + 20), r = Math.hypot(j % D - GC, ((j / D) | 0) - GC);
      if (hv > 0.95) ORIG[j] = r < SEA - 70 ? N.mistcrystal : N.spore;
      else if (m === N.ashstone && hv < 0.3) ORIG[j] = N.rust;
      else if (hv > 0.62 && r >= SEA - 70) ORIG[j] = N.spore;
    }
  }
  // 地下の真鍮管: 地表に沿って 2 本、ところどころ途切れながら星をめぐる (継ぎ目に歯車)
  for (const [dep, s] of [[13, 120], [31, 121]]){
    let run = 0;
    for (let a = 0; a < ANG_N; a++){
      const th = neonTh(a), on = angNoise(th, 9, s) > 0.42, r = ANG_H[a] - dep;
      if (!on){ run = 0; continue; }
      const x = Math.cos(th) * r, y = Math.sin(th) * r, i = cellAt(x, y);
      if (i >= 0 && BACK[i] && ORIG[i] !== LIQ && !neonNoCave(ORIG[i])) ORIG[i] = BACK[i] = N.pipe;
      if (++run % 260 === 0) neonStamp(th, r - 1.5, 1.6, 0, 3, (l, t) => Math.hypot(l, t - 1.5) < 1.6 ? N.gear : 0, j => BACK[j] !== 0 && ORIG[j] !== LIQ && !neonNoCave(ORIG[j]));
    }
  }
  // 3. 地表の建物と木 (宇宙基地と増設基地の下は広場: 石畳だけ)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key, j = neonRnd(a, 1);
    if (nearBase(th) || nearOut(th)){ a += neonStep(6, a); continue; }
    if (b === "meadow" && ANG_H[a] >= SEA + 0.5){
      const w = 2.2 + j * 2.4, mid = a + neonStep(w + 0.8, a);
      neonHouse(neonTh(mid), mid, w);
      const gap = NEON_HOUSE_GAP + neonRnd(a, 6) * 3;
      a = mid + neonStep(w + 0.8 + gap, mid);
      if (gap > 2.6){ neonStreetLamp(neonTh(a - neonStep(gap / 2, a)), a); }
    }
    else if (b === "grove" && ANG_H[a] >= SEA + 0.5){
      const w = 3.6 + j * 3.6, mid = a + neonStep(w + 0.6, a);
      neonFactory(neonTh(mid), mid, w);
      a = mid + neonStep(w + 0.6, mid);
      const gap = 2 + neonRnd(a, 7) * 4;
      if (gap > 2.8) neonSlagHeap(neonTh(a + neonStep(gap / 2, a)), a);
      a += neonStep(gap, a);
    }
    else if (b === "forest"){ neonTree(th, a); a += neonStep(6 + j * 4.5, a); }   // 天蓋は重なり合って樹海になるが、下にすき間 (灯り花) が残る
    else if (b === "snow" && ANG_H[a] >= SEA + 4){
      for (let k = -1; k <= 1; k++) if (k === 0 || neonRnd(a, 24 + k) < 0.7) neonSpire(th + k * 3.4 / ANG_H[a], a, k);
      a += neonStep(NEON_SPIRE_GAP + j * 7, a);
    }
    else if (b === "swamp"){ if (j < 0.72) neonShroom(th, a); else neonWreck(th, a); a += neonStep(3.4 + j * 3, a); }
    else if (b === "ocean" && ANG_H[a] < SEA - 6){
      const len = 14 + j * 20, mid = a + neonStep(len / 2, a);
      if (j < 0.65) neonAqueduct(neonTh(mid), mid, len);
      a = mid + neonStep(len / 2 + 4 + neonRnd(a, 8) * 10, mid);
    }
    else a += neonStep(3, a);
  }
  // 灯り花: 緋葉の天蓋の下 (星の中心の側) の空いたセルに垂れ下がる (1〜2 つ)。緋葉の積もった地面にもぽつぽつ咲く
  {
    const r0 = SEA - 4, r1 = SEA + 80, hang = [];
    for (let gy = GC - r1; gy <= GC + r1; gy++) for (let gx = GC - r1; gx <= GC + r1; gx++){
      const i = gy * D + gx;
      if (!isEmpty(i)) continue;
      const dx = gx - GC + 0.5, dy = gy - GC + 0.5, r = Math.hypot(dx, dy);
      if (r < r0 || r > r1) continue;
      const o = cellAt(dx * (1 + 1 / r), dy * (1 + 1 / r));   // 1 つ外側 (上)
      if (o >= 0 && ORIG[o] === N.redleaf && hash2(gx, gy, S + 65) < 0.7) hang.push(i, hash2(gx, gy, S + 66) < 0.5 ? cellAt(dx * (1 - 1 / r), dy * (1 - 1 / r)) : -1);
      else {
        const q = cellAt(dx * (1 - 1 / r), dy * (1 - 1 / r));   // 1 つ内側 (下)
        if (q >= 0 && ORIG[q] === N.redleaf && r < ANG_H[angIdx(Math.atan2(dy, dx))] + 1.5 && hash2(gx, gy, S + 67) < 0.3) hang.push(i, -1);
      }
    }
    for (let k = 0; k < hang.length; k += 2){ ORIG[hang[k]] = N.glowbell; const q = hang[k + 1]; if (q >= 0 && isEmpty(q)) ORIG[q] = N.glowbell; }
  }
  // 工場街の宙をわたる真鍮管: 地面から 4 と 8 ブロックの高さを、建物のあいだの空いた所だけ通る (ところどころ鉄骨の支柱)
  for (let a = 0; a < ANG_N; a++){
    const th = neonTh(a);
    if (BIOMES[ANG_B[a]].key !== "grove" || nearBase(th) || nearOut(th)) continue;
    for (const [hh, s] of [[4.5, 130], [8.5, 131]]){
      if (angNoise(th, 14, s) < 0.5) continue;
      const r = ANG_H[a] + hh, i = cellAt(Math.cos(th) * r, Math.sin(th) * r);
      if (i < 0 || !isEmpty(i)) continue;
      ORIG[i] = N.pipe;
      if (a % 37 === 0) for (let t = 1; t < hh; t += 0.5){ const k = cellAt(Math.cos(th) * (ANG_H[a] + t), Math.sin(th) * (ANG_H[a] + t)); if (k >= 0 && isEmpty(k)) ORIG[k] = N.girder; }
    }
  }
  // 4. 空: 煤煙の雲と、浮かぶガス灯 (鋳鉄の笠)
  for (let k = 0; k < NEON_SMOG; k++){
    const th = hash2(k, 1, S + 50) * Math.PI * 2 - Math.PI, cr = SEA + 40 + hash2(k, 2, S + 50) * 9;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, puffs = 3 + (hash2(k, 3, S + 50) * 4 | 0);
    for (let p = 0; p < puffs; p++){
      const off = (p - (puffs - 1) / 2) * 2.4, pr = 1.6 + hash2(k, 10 + p, S + 50) * 1.8;
      const cx = ux * (cr + (p % 2) * 0.9) + px * off, cy = uy * (cr + (p % 2) * 0.9) + py * off;
      for (let y = Math.floor(cy - pr - 1); y <= cy + pr + 1; y++) for (let x = Math.floor(cx - pr - 1); x <= cx + pr + 1; x++){
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < pr) setIf(x, y, N.smog, isEmpty);
      }
    }
  }
  for (let k = 0; k < NEON_LANTERNS; k++){
    const th = hash2(k, 4, S + 51) * Math.PI * 2 - Math.PI, cr = Math.max(surfaceR(th), SEA) + 12 + hash2(k, 5, S + 51) * 20;
    if (nearBase(th) || nearOut(th)) continue;
    const i = cellAt(Math.cos(th) * cr, Math.sin(th) * cr), o = cellAt(Math.cos(th) * (cr + 1), Math.sin(th) * (cr + 1));
    if (i >= 0 && isEmpty(i)){ ORIG[i] = N.lamp; if (o >= 0 && isEmpty(o)) ORIG[o] = N.ironwork; }
  }
}
