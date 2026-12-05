"use strict";
/* =========================================================
   data/planet-origin.js - はじまりの星の地表の飾り (data/planet.js の生成が、はじまりの星のときに呼ぶ: originDecorate)

   ユーザーの指示: 大樹やバイオームなど、プロフェッショナルでワクワクするデザインに (素材を足してよい・武器には使わなくてよい)。
   世界観は「草花にのみこまれた古代の遺跡・まるくふわふわの木・虹色の結晶・星雲の夜空」(雰囲気だけ。ほかの作品の名前・キャラクター・絵は使わない)
     花の草原 (真上。宇宙基地の下)  まるい木と花の木・花畑・大輪の花・古代の環 (石の輪の門)・崩れた柱とアーチ。基地の左右の空に浮島
     世界樹の森                     森のまんなかに世界樹 (板根の太い幹・大枝・雲のような茂み・垂れる蔦)。まわりに実のなる大きなまるい木
     虹晶の雪嶺                     雪の峰に氷の柱と、虹色の結晶 (虹晶) の群れ
     ヒカリダケの湿原               光る大きなキノコ・傾いた柱
     さんごの海                     珊瑚の林と、海に沈んだ柱とアーチ (海面から顔を出すものも)
     遺跡の林                       崩れた壁 (アーチの窓)・アーチ・柱・段々の祭壇が、まるい木と蔦にのみこまれる。空に浮島
   地中: 草原・林・森の下に、埋もれた遺跡の広間 (土と粘土の中に外壁と柱)・大樹の根 (土と粘土と一部の腐葉土だけを置きかえる)。洞窟の壁に苔・キノコ・水晶
   空: 下の平らな入道雲
   - 強化の費用に使う素材 (葉・木材・花・果実・雲 …) の量は、作り直す前と同じ幅に収める (check.js の「10. バランス」: 星にある量の 68〜75%)。
     葉・雲・花は目標の数 (LEAF_TARGET / CLOUD_TARGET / FLOWER_TARGET) になるまで決まった順に足す (茂みのふくらみ・雲・花の咲く茂み)。木材は根の長さ TREE_ROOT・果実は FRUIT_DOT。
     乱数の並びは地方ごとに別のループにする (1 か所を変えても、ほかの地方の数がはねないように)
     遺跡の素材 (古代石・蔦・虹晶。data/materials.js の deco) は飾りなので強化には使わない。惑星のブロック数は 13 万まで (地上の飾りは数に入る。
     地中の遺跡と海に沈んだ遺跡は、土や水を置きかえるので数は増えない)
   - 形は座標とシードだけで決まる。ここを変えたら data/planet.js の PLANET_VER を上げる
   - 局所の座標 (地面からの高さ t・横 lat) で塗る道具は data/planet-neon.js の neonStamp / neonStep / neonTh (ネオンの星と共通。呼ぶときにはある)
   ========================================================= */

const FLOWER_MEADOW = 0.08, FLOWER_GROVE = 0.28;   // 花畑が咲く所の多さ (ノイズがこれより上。小さいほど多い)
const BIG_FLOWER_GAP = 3.2;    // 大輪の花 (草原と林) の間かく (ブロック。小さいほど多い)
const CAVE_SHROOM = 0.42;      // 浅い洞窟の石の壁に生えるキノコ (ハッシュがこれより上。小さいほど多い)
const ICE_SPIRE = 0.67;        // 雪の峰に立つ氷の柱の多さ (フロストレイの強化に使う)
const OUTCROP_GAP = 9;         // 岩の露頭の間かく (ブロック。小さいほど多い)
// 宇宙基地のまわりの広場の土手 (土と赤土の小山): 基地の真下からの距離 (地表に沿ったブロック数) と半径。左右に 1 つずつ。
//   ユーザーの声「序盤に船体を強化する術が無い (土と粘土が取れない・取りに行く距離も走れない)」で足した。基地の下の端 (±17.5 ブロック) より外に置く
const SOIL_BANKS = [[23.5, 5.6], [31.5, 5.2], [38.5, 4.4]];
// まるい木 (葉・木材・花・果実の量はここで合わせる)。高い木と低い木が交互に立ち、茂みが上下 2 段に重なる (森がひとつながりの壁にならない)
//   [茂みの半径 (最小・ばらつき)・間かく (ブロック)・高い木の割合]
const TREE_FOREST = [6.8, 3.2, 5.6, 0.5];   // 世界樹の森
const TREE_GROVE = [6.2, 2.6, 5.8, 0.45];    // 遺跡の林
const TREE_MEADOW = [4.6, 2.2, 6.6, 0];     // 花の草原
const SWAMP_TREE = 0.14;        // 湿原のキノコのかわりに根の木 (マングローブ) が立つ割合
const CONIFER_GAP = 4.5, CONIFER_TOP = 18;   // 雪の峰の針葉樹の間かく (ブロック) と、生える高さ (海面から。高い峰には生えない)
const BUSH_GAP = 6;            // 地面の茂み (低い木) の間かく (ブロック)
const BERRY = 0.2;             // 世界樹の森と林の地面の茂みになる木の実 (果実) の割合
const RUIN_MOSS = 0.55;        // 遺跡の上の面を草木がおおう割合 (葉)
const TREE_ROOT = 2.0;         // 地中へもぐる根の長さ (茂みの半径の倍。木材の量はここで合わせる)
const LOG_GAP = 26;            // 倒れた丸太の間かく (世界樹の森と林)
const BLOSSOM_EVERY = 5;       // 花の草原の木の何本かに 1 本は花の木 (茂みが花。フラワーボットの強化に使う)
const FRUIT_DOT = 0.13;          // 世界樹の森と林の木の茂みに実る果実の割合 (フルーツボムの強化に使う)
// 葉・雲・花のブロックの数 (茂みのふくらみ・雲・花の咲く茂みを、この数になるまで足す)。強化の費用 (葉 = ブレード・雲 = ボット・花 = フラワーボット) を変えたら、
//   check.js の「10. バランス」の幅 (星にある量の 68〜75%) の真ん中あたりに合わせる
const LEAF_TARGET = 10250, CLOUD_TARGET = 5780, FLOWER_TARGET = 775;
// 遺跡
const GROVE_RUIN = 0.34;       // 遺跡の林で、木のかわりに遺跡が建つ割合
const RUIN_TREE = [4.4, 1.6];  // 遺跡の林の壁とアーチの上に根を張る木の茂みの半径 (最小・ばらつき)
const MEADOW_RUIN = 0.1;       // 花の草原の柱・アーチ
const VINE_TREE = 0.12, VINE_RUIN = 0.5;   // 茂み (葉)・遺跡 (古代石) の下の縁から蔦が垂れる割合
const BURIED_GAP = 22;         // 地中に埋もれた広間の間かく (ブロック)
const IRIS_GAP = 15;           // 虹晶の群れの間かく (雪の峰)
const WORLD_TREE = -0.62;      // 世界樹の方角 (世界樹の森のまんなか)
const GREAT_TREES = [[-2.14, 0.58], [-2.72, 0.5]];   // 遺跡の林の大樹: [方角, 世界樹に比べた大きさ]
const RING_GATE = -1.93;       // 古代の環の方角 (花の草原。宇宙基地の左)
// 浮島: [方角, 地面からの高さ, 半分の幅] (宇宙基地の左右と、遺跡の林の空)
//   (海の上は海面からの高さ)
const ISLANDS = [[-1.571 - 0.17, 18, 6], [-1.571 + 0.18, 20, 5], [-2.43, 27, 6.5], [-2.95, 22, 5], [-1.12, 24, 6], [1.02, 15, 5], [1.95, 17, 6.5], [2.55, 14, 5.5], [-3.12, 16, 5]];

const oriRnd = (a, k) => hash2(a, k, PLANET_SEED + 30);
const ORI_GROUND = new Uint8Array(MATS.length);   // 木の根が食い込む地面
const ORI_BURY = new Uint8Array(MATS.length);     // 埋もれた遺跡と、地中へもぐる根が置きかえる地中の素材 (土と粘土: 量が多く、強化に使い切らない)
const ORI_ROCK_OK = new Uint8Array(MATS.length);  // 岩の露頭が置きかえてよい地面の素材 (草・雪・砂利・腐葉土・泥・砂は強化に使い切りそうなので減らさない)
for (const k of ["soil", "grass", "humus", "sand", "mud"]) ORI_GROUND[MAT_ID[k]] = 1;
for (const k of ["soil", "clay"]) ORI_BURY[MAT_ID[k]] = 1;
// 根が置きかえてよい地中の素材: 土・粘土と、腐葉土のいくつか (草・砂利・砂・泥・腐葉土は強化で 75% いっぱいなので減らしすぎない。根はその奥を通る)
const rootFree = i => ORI_BURY[ORIG[i]] === 1 || (ORIG[i] === MAT_ID.humus && hash2(i, 5, PLANET_SEED + 444) < ROOT_HUMUS);
const ROOT_HUMUS = 0.4;
const FRUIT_TREE = new Uint8Array(8);   // 地方の番号 → 果実がなる木の地方か (世界樹の森と林。呼ぶときに BIO で埋める)
for (const k of ["soil", "clay"]) ORI_ROCK_OK[MAT_ID[k]] = 1;
const isRockable = i => isEmpty(i) || ORI_ROCK_OK[ORIG[i]] === 1;
// 遺跡を建ててよいセル: 空いた所と、海の水 (洞窟の水ではない)
const ruinFree = i => isEmpty(i) || (ORIG[i] === MAT_ID.water && BACK[i] === 0);
// 地面の高さ (角度 th のまわり ±half ブロックでいちばん低い所。広い建物が浮かないように)
function oriGround(th, half){
  let h = Infinity;
  for (let s = -half; s <= half; s += 0.5) h = Math.min(h, surfaceR(th + s / SEA));
  return h;
}

/* ---------- 地中へもぐる根: 幹の根元から、太さ w で下へ斜めに伸び、途中で枝分かれする (土・粘土・砂利・草・腐葉土を置きかえる) ----------
   (ux, uy) = 地面の外向き・(px, py) = 横・h = 地面の半径・l0 = 根元の横・ang = 真下からの傾き (rad)・len = 長さ */
function rootDown(ux, uy, px, py, h, l0, ang, len, w, k, depth){
  const S = PLANET_SEED, sa = Math.sin(ang), ca = Math.cos(ang);
  for (let s = 0; s <= len; s += 0.35){
    const f = s / len, ww = w * (1 - f * 0.7), wig = (vnoise(s * 0.3, k, S + 441) - 0.5) * 1.6;
    const l = l0 + sa * s + wig * ca, t = -0.5 - ca * s;
    for (let q = -ww; q <= ww + 0.01; q += 0.4) setIf(ux * (h + t) + px * (l + q), uy * (h + t) + py * (l + q), M.wood, rootFree);
    if (depth < 1 && s > len * 0.45 && s < len * 0.45 + 0.35) rootDown(ux, uy, px, py, h + t, l, ang + (hash2(k, 7, S + 442) < 0.5 ? -0.6 : 0.6), len * 0.55, ww * 0.8, k + 13, depth + 1);
  }
}

/* ---------- まるい木 ----------
   少し曲がった幹 (根元が広がり、根は地面へもぐる) の上に、雲のようにまるい茂みを 3〜4 個重ねる。
   r = 茂みの半径・blossom = 花の木 (茂みが花)・tall = 高い木 (幹が長く、茂みが上の段)・h0 = 地面の半径 (浮島の上の木。省くと地形) */
function puffTree(th, a, r, blossom, tall, h0){
  const h = h0 || ANG_H[a];
  if (!h0 && h < SEA + 0.5) return;
  const S = PLANET_SEED, ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, canopy = blossom ? M.flower : M.leaves;
  const L = r * (tall ? 1.9 + oriRnd(a, 1) * 0.5 : 0.95 + oriRnd(a, 1) * 0.45), bend = (oriRnd(a, 2) - 0.5) * 0.6, top = L + r * 0.55;
  const lat = t => bend * t * t / L;
  const puffs = [[0, top, r], [-r * 0.86, L + r * 0.06, r * 0.72], [r * 0.86, L + r * 0.12, r * 0.68]];
  if (r > 5) puffs.push([(oriRnd(a, 3) - 0.5) * r * 0.6, top + r * 0.64, r * 0.62]);
  if (r > 4.5) puffs.push([-r * 1.5, L - r * 0.22, r * 0.5], [r * 1.5, L - r * 0.16, r * 0.48]);
  // 高い木: 幹の途中から左右に枝が出て、その先にも茂み (茂みが上下 2 段)
  const arms = [];
  if (tall) for (const side of [-1, 1]){
    const t0 = L * (0.38 + oriRnd(a, 5 + side) * 0.16), reach = r * (1.05 + oriRnd(a, 7 + side) * 0.3), lift = r * 0.45;
    arms.push([t0, side, reach, lift]);
    puffs.push([lat(t0) + side * reach, t0 + lift + r * 0.3, r * 0.62]);
  }
  const fruity = !blossom && !h0 && FRUIT_TREE[ANG_B[a]] === 1;   // 世界樹の森と林の木には果実がなる
  for (const [pl, pt, pr] of puffs){
    const cl = lat(L) + pl, cx = ux * (h + pt) + px * cl, cy = uy * (h + pt) + py * cl;
    for (let y = Math.floor(cy - pr - 1); y <= cy + pr + 1; y++) for (let x = Math.floor(cx - pr - 1); x <= cx + pr + 1; x++){
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < pr * (0.93 + 0.14 * vnoise(x * 0.45, y * 0.45, S + 31))) setIf(x, y, fruity && hash2(x, y, S + 66) < FRUIT_DOT ? M.fruit : canopy, isEmpty);
    }
  }
  const tw = 0.5 + r * (tall ? 0.16 : 0.13);
  for (const [t0, side, reach, lift] of arms) for (let s2 = 0; s2 <= reach; s2 += 0.35){
    const f = s2 / reach, w = tw * (0.75 - f * 0.4), c = lat(t0) + side * s2, t = t0 + lift * f * f;
    for (let k = -w; k <= w + 0.01; k += 0.4) setIf(ux * (h + t + k) + px * c, uy * (h + t + k) + py * c, M.wood, i => isEmpty(i) || ORIG[i] === canopy);
  }
  for (let t = -3, t1 = L - r * 0.15; t <= t1; t += 0.35){
    const w = tw * (1 + Math.max(0, 1.4 - t) * 0.42), c = lat(Math.max(0, t));
    for (let k = -w; k <= w + 0.01; k += 0.45){
      const rr = h + t;
      setIf(ux * rr + px * (c + k), uy * rr + py * (c + k), M.wood, i => t < 0 ? ORI_GROUND[ORIG[i]] === 1 : isEmpty(i) || ORIG[i] === canopy);
    }
  }
  if (h0) return;   // (浮島の木は根をもぐらせない)
  const n = r > 5 ? 3 : 2;
  for (let q = 0; q < n; q++){
    const ang = (q - (n - 1) / 2) * 0.75 + (oriRnd(a, 4 + q) - 0.5) * 0.3;
    rootDown(ux, uy, px, py, h, (q - (n - 1) / 2) * tw * 0.8, ang, r * TREE_ROOT * (0.7 + oriRnd(a, 8 + q) * 0.6), tw * 0.75, a * 3 + q, 0);
  }
}
// 倒れた丸太: 地面に横たわる太い木 (切り口は年輪の円。上に苔のかわりの葉が少し)
function fallenLog(th, a){
  const len = 5 + oriRnd(a, 31) * 5, R = 1.3 + oriRnd(a, 32) * 0.6, base = oriGround(th, len);
  neonStamp(th, base, len + R, -0.6, R * 2 + 1.2, (l, t) => {
    const al = Math.abs(l), y = t - R;
    if (al < len) return Math.abs(y) < R ? M.wood : (y < R + 1 && y > 0 && hash2(Math.round(l * 2), a, PLANET_SEED + 443) < 0.3 ? M.leaves : 0);
    return Math.hypot(al - len, y) < R ? M.wood : 0;
  }, isEmpty);
}

// 地面の茂み (低い木): 地面に半分うまったまるい葉の玉を 2〜3 個。berry = 木の実 (果実) がなる
function bush(th, a, r, berry){
  const h = ANG_H[a];
  let got = 0;   // 置いた葉の数
  if (h < SEA + 0.5) return got;
  const S = PLANET_SEED, ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, n = 2 + (oriRnd(a, 21) * 1.99 | 0);
  for (let q = 0; q < n; q++){
    const pr = r * (q === 1 ? 1 : 0.72 + oriRnd(a, 22 + q) * 0.2), pl = (q - (n - 1) / 2) * r * 1.05, ct = h + pr * 0.72;
    const cx = ux * ct + px * pl, cy = uy * ct + py * pl;
    for (let y = Math.floor(cy - pr - 1); y <= cy + pr + 1; y++) for (let x = Math.floor(cx - pr - 1); x <= cx + pr + 1; x++){
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) >= pr * (0.92 + 0.14 * vnoise(x * 0.6, y * 0.6, S + 34))) continue;
      const i = cellAt(x, y);
      if (i < 0 || !isEmpty(i)) continue;
      ORIG[i] = berry && hash2(x, y, S + 35) < BERRY ? M.fruit : M.leaves;
      if (ORIG[i] === M.leaves) got++;
    }
  }
  return got;
}

// 雪の峰の針葉樹: 細い幹に、三角の葉の傘が 3 段 (雪の地面は置きかえない)
function conifer(th, H){
  neonStamp(th, oriGround(th, 1.5) - 0.3, H * 0.4 + 1, -0.6, H + 1, (l, t) => {
    const al = Math.abs(l);
    if (t < 2) return al < 0.6 ? M.wood : 0;
    const u = (t - 2) / (H - 2), tier = (u * 3) % 1, half = (1 - u) * H * 0.34 * (0.6 + 0.4 * (1 - tier)) + 0.3;
    return al < half ? M.leaves : 0;
  }, isEmpty);
}
// 湿原の根の木 (マングローブ): 水と泥の上に、弓なりの根の脚で立つまるい木
function mangrove(th, a, r){
  const S = PLANET_SEED, base = Math.max(ANG_H[a], SEA) - 0.3, L = 4 + r * 0.9;
  const wet = i => isEmpty(i) || (ORIG[i] === M.water && !BACK[i]);
  neonStamp(th, base, r * 1.9, -1, L + r * 1.6, (l, t) => {
    const al = Math.abs(l);
    if (t >= 2.6 && t < L && al < 0.9) return M.wood;   // 幹
    if (t < 3.2){   // 根の脚: 幹の根元 (高さ 3) から弓なりに地面へ
      for (const f of [1.4, 2.8, 4]) if (Math.abs(al - f * (1 - Math.max(0, t) / 3.4)) < 0.55) return M.wood;
      return 0;
    }
    const d1 = Math.hypot(l, t - L - r * 0.35), d2 = Math.hypot(al - r * 0.95, t - L + r * 0.05);
    return d1 < r * (0.95 + 0.1 * vnoise(l * 0.5, t * 0.5, S + 36)) || d2 < r * 0.7 ? M.leaves : 0;
  }, wet);
}
// 浜辺のヤシ: しなった幹の先に、垂れる葉が 5 枚と実
function palm(th, a){
  const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, h = ANG_H[a], L = 7 + oriRnd(a, 37) * 4, bend = (oriRnd(a, 38) < 0.5 ? -1 : 1) * (0.06 + oriRnd(a, 39) * 0.04);
  const put = (t, l, m) => setIf(ux * (h + t) + px * l, uy * (h + t) + py * l, m, isEmpty);
  for (let t = 0; t <= L; t += 0.35) for (const k of [-0.45, 0.45]) put(t, bend * t * t + k, M.wood);
  const tl = bend * L * L;
  for (const f of [-1.3, -0.7, 0, 0.7, 1.3]) for (let s2 = 0; s2 <= 5; s2 += 0.35) put(L + Math.cos(f) * s2 - 0.09 * s2 * s2, tl + Math.sin(f) * s2 * 1.15, M.leaves);
  put(L - 0.6, tl - 0.7, M.fruit); put(L - 0.6, tl + 0.7, M.fruit);
}

/* ---------- 世界樹 (世界樹の森のまんなか) と、遺跡の林の大樹 (sc = 大きさの倍率) ----------
   板根で根元の広がった太い幹・地面を這う根と、地中深くへもぐる大きな根・左右の大枝・雲のように重なる大きな茂み。葉の下の縁からは蔦が垂れる (あとの蔦の手順) */
function worldTree(th, sc, k){
  const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, h = oriGround(th, 7 * sc), H = 31 * sc, S = PLANET_SEED, flip = k & 1 ? -1 : 1;
  const sway = t => flip * 1.4 * sc * (Math.sin(t / sc * 0.11 + 0.6) - Math.sin(0.6));
  const put = (t, l, m, test) => setIf(ux * (h + t) + px * l, uy * (h + t) + py * l, m, test);
  const air = i => isEmpty(i) || ORIG[i] === M.leaves;
  const dig = i => isEmpty(i) || rootFree(i) || ORIG[i] === M.leaves;
  // 茂み: [横, 高さ, 半径] (世界樹の大きさの値。sc 倍する)
  const crown = [[0, 38, 11], [-12, 30, 9], [12.5, 31, 9.2], [-21.5, 23.5, 7], [22, 25, 7.2], [-6, 46, 8], [7, 45, 8.4], [-28, 18, 5], [28.5, 19, 5.2], [-15, 39, 7], [16, 40, 7]];
  for (const [cl0, ct0, cr0] of crown){
    const cl = cl0 * sc * flip + (cl0 ? 0 : sway(H)), ct = ct0 * sc, cr = cr0 * sc, cx = ux * (h + ct) + px * cl, cy = uy * (h + ct) + py * cl;
    for (let y = Math.floor(cy - cr - 1); y <= cy + cr + 1; y++) for (let x = Math.floor(cx - cr - 1); x <= cx + cr + 1; x++){
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < cr * (0.93 + 0.12 * vnoise(x * 0.4, y * 0.4, S + 33))) setIf(x, y, M.leaves, isEmpty);
    }
  }
  // 幹 (根元は板根で広がる)
  for (let t = -6 * sc; t <= H + 2; t += 0.3){
    const w = (3 - t / sc * 0.03 + Math.max(0, 4.5 - t / sc) * 0.8) * sc, c = sway(Math.max(0, t));
    for (let q = -w; q <= w + 0.01; q += 0.4) put(t, c + q, M.wood, t < 0 ? dig : air);
  }
  // 根: 地面に沿って左右へ這い、地面にもぐる
  for (const side of [-1, 1]) for (let q = 0; q < 2; q++){
    const len = (8 + q * 5 + oriRnd(side + 9 + k * 4, q + 1) * 3) * sc, drop = 0.18 + q * 0.12;
    for (let s = 0; s <= len; s += 0.3){
      const w = (0.5 + 1.1 * (1 - s / len)) * Math.max(0.7, sc);
      for (let z = -w; z <= w + 0.01; z += 0.4) put(1.4 * sc - s * drop + z, side * (4.5 * sc + s), M.wood, dig);
    }
  }
  // 地中深くへもぐる大きな根 (掘ると現れる)
  for (let q = 0; q < 6; q++) rootDown(ux, uy, px, py, h - 4 * sc, (q - 2.5) * 1.6 * sc, (q - 2.5) * 0.32, (20 + oriRnd(q + k * 8, 33) * 10) * sc, 1.9 * Math.max(0.7, sc), 9000 + q + k * 8, 0);
  // 大枝: [付け根の高さ, 向き, 長さ, 上がる高さ]
  for (const [t0, side, len, rise] of [[16, -1, 25, 2], [17, 1, 26, 3], [20, -1, 17, 6], [22, 1, 18, 6], [26, -1, 11, 7], [28, 1, 11, 8], [30, -1, 4, 10], [31, 1, 5, 9]]){
    const c0 = sway(t0 * sc);
    for (let s = 0; s <= len * sc; s += 0.3){
      const f = s / (len * sc), w = (1.5 - f * 0.8) * Math.max(0.7, sc);
      for (let z = -w; z <= w + 0.01; z += 0.4) put(t0 * sc + rise * sc * Math.pow(f, 1.4) + z, c0 + side * flip * s, M.wood, air);
    }
  }
}

/* ---------- 遺跡 (古代石。neonStamp の局所の座標: l = 横・t = 地面からの高さ) ---------- */
// 柱: 台座・柱・柱頭。broken = 上が崩れて柱頭が無い
function ruinPillar(th, base, H, w, broken, k){
  const S = PLANET_SEED;
  neonStamp(th, base, w + 1.4, -0.6, H + 1.4, (l, t) => {
    const al = Math.abs(l);
    if (t < 0.9) return al < w + 0.9 ? M.ruin : 0;
    const top = broken ? H - 1 - 3.6 * hash2(Math.round(l * 2), k, S + 401) : H;
    if (t < top) return al < w ? M.ruin : 0;
    return !broken && t < H + 1.1 && al < w + 1 ? M.ruin : 0;
  }, ruinFree);
}
// アーチ: 2 本の柱と半円。brk = 崩れた側 (−1 / 1。0 = 崩れていない)
function ruinArch(th, base, R, Hp, brk){
  const cut = Hp * 0.6;
  neonStamp(th, base, R + 2.2, -0.6, Hp + R + 1.4, (l, t) => {
    const al = Math.abs(l), side = brk && l * brk > 0;
    if (t < 0.9) return Math.abs(al - R) < 1.9 ? M.ruin : 0;
    if (t < Hp) return Math.abs(al - R) < 0.95 && !(side && t > cut) ? M.ruin : 0;
    const d = Math.hypot(l, t - Hp);
    if (d < R - 0.95 || d > R + 0.95) return 0;
    if (side && (t - Hp) < R * 0.75) return 0;   // 崩れた側の肩
    return M.ruin;
  }, ruinFree);
}
// 崩れた壁: アーチ形の窓が並び、上の縁は崩れて端ほど低い
function ruinWall(th, base, W, H, k){
  const S = PLANET_SEED, nw = Math.max(1, Math.round(W / 2.6)), gap = W * 2 / nw;
  neonStamp(th, base, W, -0.6, H + 1, (l, t) => {
    const top = H - 2.8 * vnoise(l * 0.45 + k * 7, k, S + 402) - Math.max(0, Math.abs(l) / W - 0.45) * H * 1.3;
    if (t > top) return 0;
    if (t < 1.1) return M.ruin;
    const wc = -W + (Math.floor((l + W) / gap) + 0.5) * gap, dx = l - wc;
    if (t >= 2.2 && t < 4.6 && Math.abs(dx) < 1.05) return 0;
    if (t >= 4.6 && Math.hypot(dx, t - 4.6) < 1.05) return 0;
    return M.ruin;
  }, ruinFree);
}
// 段々の祭壇: n 段。てっぺんに虹晶
function ruinAltar(th, base, W, n, k){
  neonStamp(th, base, W, -0.6, n, (l, t) => Math.abs(l) < W - Math.floor(t) * (W / n) * 0.75 ? M.ruin : 0, ruinFree);
  irisCluster(th, base + n, 4.5, 3, k);
}
// 古代の環: 台座の上に立つ石の輪。輪のまんなかに虹晶が浮かぶ
function ruinRing(th, base, R){
  const cy = R + 1.6;
  neonStamp(th, base, R + 3.4, -0.6, cy + R + 1, (l, t) => {
    const al = Math.abs(l), d = Math.hypot(l, t - cy);
    if (t < 1) return al < 3.4 ? M.ruin : 0;
    if (t < 2) return al < 1.7 ? M.ruin : 0;
    if (d > R - 0.8 && d < R + 0.8) return M.ruin;
    return d < 1.5 && Math.abs(l) + Math.abs(t - cy) < 1.9 ? M.iris : 0;
  }, ruinFree);
}
// 転がった石のかけら (地面の上の小さな塊)
function ruinRubble(th, base, w, hgt){
  neonStamp(th, base, w, -0.6, hgt, (l, t) => t < hgt - Math.abs(l) * 0.35 ? M.ruin : 0, ruinFree);
}
// 遺跡を 1 つ建てる (kind: 0 = 壁 / 1 = アーチ / 2 = 柱の列 / 3 = 祭壇 / 4 = 柱 1 本)。返り値 = 横の広がり (ブロック)
//   grow = 遺跡の上に木が根を張る (遺跡の林: 草木にのみこまれた遺跡。壁とアーチの上に、まるい木)
function ruinAt(th, a, kind, grow){
  const r1 = oriRnd(a, 51), r2 = oriRnd(a, 52), tr = RUIN_TREE[0] + oriRnd(a, 54) * RUIN_TREE[1];
  if (kind === 0){
    const W = 4.5 + r1 * 3, H = 6 + r2 * 4, base = oriGround(th, W) - 0.4;
    ruinWall(th, base, W, H, a);
    if (grow) puffTree(th + (r2 - 0.5) * W * 0.6 / SEA, a, tr, false, false, base + H - 2.4);
    return W;
  }
  if (kind === 1){
    const R = 3.6 + r1 * 2.2, Hp = 3.5 + r2 * 3, base = oriGround(th, R + 2) - 0.4, brk = r2 < 0.45 ? (r1 < 0.5 ? -1 : 1) : 0;
    ruinArch(th, base, R, Hp, brk);
    if (grow) puffTree(th - brk * R * 0.35 / SEA, a, tr * 0.85, false, false, base + Hp + R - 0.2);
    return R + 2;
  }
  if (kind === 2){
    const n = 2 + (r1 * 2.99 | 0), gap = 4.6;
    for (let q = 0; q < n; q++){
      const t2 = th + (q - (n - 1) / 2) * gap / SEA;
      ruinPillar(t2, oriGround(t2, 2) - 0.4, 5 + oriRnd(a, 53 + q) * 6, 0.95, oriRnd(a, 57 + q) < 0.55, a + q);
    }
    return n * gap / 2 + 1;
  }
  if (kind === 3){ const W = 5 + r1 * 2; ruinAltar(th, oriGround(th, W) - 0.4, W, 3 + (r2 * 1.99 | 0), a); return W; }
  ruinPillar(th, oriGround(th, 2) - 0.4, 5 + r1 * 7, 0.95, r2 < 0.6, a);
  return 2.5;
}

/* ---------- 虹晶の群れ: 根元から先の尖った結晶が n 本、扇に開く (size = いちばん長い結晶) ---------- */
function irisCluster(th, base, size, n, k){
  const mid = (n - 1) / 2;
  for (let q = 0; q < n; q++){
    const lean = (q - mid) * 0.34 + (hash2(k, q, PLANET_SEED + 411) - 0.5) * 0.2;
    const L = size * (q === Math.round(mid) ? 1 : 0.5 + hash2(k, q, PLANET_SEED + 412) * 0.35), hw = 0.75 + L * 0.11, l0 = (q - mid) * 1.1;
    neonStamp(th, base, L + 3, -1, L + 1, (l, t) => {
      const dl = l - l0, u = t * Math.cos(lean) + dl * Math.sin(lean), v = dl * Math.cos(lean) - t * Math.sin(lean);
      if (u < -0.6 || u > L) return 0;
      return Math.abs(v) < hw * Math.min(1, (L - u) / (L * 0.5)) ? M.iris : 0;
    }, isEmpty);
  }
}

/* ---------- 埋もれた遺跡の広間 (地中。土・粘土・砂利だけを置きかえる = ブロックの数は増えない) ---------- */
function buriedHall(th, a){
  const W = 6 + oriRnd(a, 71) * 4, Hh = 5 + oriRnd(a, 72) * 3, depth = 9 + oriRnd(a, 73) * 10, base = ANG_H[a] - depth - Hh;
  neonStamp(th, base, W, 0, Hh, (l, t) => {
    if (Math.abs(l) > W - 1.1 || t < 1.1 || t > Hh - 1.1) return M.ruin;
    return Math.abs(((l + W) % 4.4) - 2.2) < 0.55 ? M.ruin : 0;   // 中の柱
  }, i => BACK[i] !== 0 && ORI_BURY[ORIG[i]] === 1);
}

/* ---------- 浮島: 上は茂み・その下に土、古代石の岩が下へすぼまり、先に虹晶。上にまるい木 ---------- */
function floatIsland(th, alt, W, k){
  const S = PLANET_SEED, a = angIdx(th), base = Math.max(ANG_H[a], SEA) + alt, Dp = 3 + W * 0.55;
  neonStamp(th, base, W + 1, -Dp - 5, 1.2, (l, t) => {
    const x = l / W;
    if (Math.abs(x) > 1) return 0;
    if (t >= 0) return t < 1 && Math.abs(x) < 0.93 ? M.leaves : 0;
    const dep = Dp * Math.pow(1 - x * x, 0.75) * (0.82 + 0.36 * vnoise(l * 0.7, k, S + 421));
    if (t > -1.1) return M.soil;
    if (-t < dep) return M.ruin;
    return -t < Dp + 4 && Math.abs(l) < 1.3 * (1 - (-t - Dp) / 4) ? M.iris : 0;
  }, isEmpty);
  puffTree(th + (k & 1 ? 1 : -1) * W * 0.3 / base, a, 3.2 + oriRnd(a, 81) * 0.8, k === 1, false, base + 0.6);
}

/* ---------- はじまりの星の飾りを全部置く (data/planet.js の generatePlanet の 2〜4) ---------- */
function originDecorate(){
  const S = PLANET_SEED, rnd = oriRnd, step = neonStep;
  FRUIT_TREE[BIO.forest] = FRUIT_TREE[BIO.grove] = 1;
  // 1. 洞窟 (水で満ちている) の壁: 苔がむし、ところどころに水晶 (深い所) とキノコ (浅い所)
  for (let i = 0; i < NCELL; i++){
    if (ORIG[i] !== M.water || BACK[i] === 0) continue;
    for (const j of [i - 1, i + 1, i - D, i + D]){
      const m = ORIG[j];
      if (m !== M.stone && m !== M.soil && m !== M.clay && m !== M.gravel) continue;
      const hv = hash2(j, 3, S + 20), r = Math.hypot(j % D - GC, ((j / D) | 0) - GC);
      if (hv > 0.955) ORIG[j] = r < SEA - 70 ? M.crystal : M.mushroom;
      else if (m === M.stone && hv < 0.4) ORIG[j] = M.moss;
      else if (m === M.stone && hv > CAVE_SHROOM && r >= SEA - 70) ORIG[j] = M.mushroom;   // 浅い洞窟の石の壁にはキノコ (マッシュルームボムの強化に使う)
    }
  }
  // 2. 地中に埋もれた遺跡の広間 (草原・林・森の地面の下)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key;
    if ((b === "meadow" || b === "grove" || b === "forest") && !nearBase(th) && !nearOut(th)){ buriedHall(th, a); a += step(BURIED_GAP + rnd(a, 70) * 10, a); }
    else a += step(4, a);
  }
  // 2b. 土手: 宇宙基地のまわりの広場に、土と赤土 (粘土) の縞の小山 (SOIL_BANKS)。船体 (土・粘土) とボム (土) の強化に使う。
  //   木や茂みより先に盛る (あとの飾りは空いた所にしか置かないので、小山の場所を取られない。土手の場所には木・遺跡を生やさない: 下の keep)
  //   地表 (地層 0) なので、はじめからすぐ掘れる。地面の上の空いた所 (と広場の 1 段の花) にだけ盛る (草などほかの強化の素材は減らさない)
  // 宇宙基地のまわりの空ける箱 (data/planet.js の生成の 5. で消す所) には盛らない・花を置かない
  const clearX0 = w2g(BASE_X - Math.max(BASE_HALF_W, MUS_HALF_W) - 40) - 1, clearX1 = w2g(BASE_X + Math.max(BASE_HALF_W, MUS_HALF_W) + 40) + 1;
  const clearY0 = w2g(BASE_Y + MUS_DY + MUS_TOP - 40) - 1, clearY1 = w2g(BASE_Y + BASE_LOW) + 1;
  const inClear = i => { const gx = i % D, gy = (i / D) | 0; return gx >= clearX0 && gx <= clearX1 && gy >= clearY0 && gy <= clearY1 && !BACK[i]; };
  function soilBank(th, rr){
    let moved = 0;
    const h = ANG_H[angIdx(th)], ux = Math.cos(th), uy = Math.sin(th), lift = h + 1.6 - rr * 0.3, cx = ux * lift, cy = uy * lift;
    for (let y = Math.floor(cy - rr - 2); y <= cy + rr + 2; y++) for (let x = Math.floor(cx - rr - 2); x <= cx + rr + 2; x++){
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > rr * (0.86 + 0.26 * vnoise(x * 0.7, y * 0.7, S + 87))) continue;
      const i = cellAt(x, y);
      if (i < 0 || !(isEmpty(i) || ORIG[i] === M.flower) || inClear(i)) continue;
      if (ORIG[i] === M.flower) moved++;   // 埋めた花は小山の上へ咲き直す (花の数を減らさない: 花はフラワーボットの強化で 75% いっぱい)
      const band = Math.sin(Math.hypot(x + 0.5, y + 0.5) * 1.7 + vnoise(x * 0.35, y * 0.35, S + 88) * 4);   // 地面と平行な赤土の縞
      ORIG[i] = band > 0 ? M.clay : M.soil;
    }
    // 埋めた数だけ、小山の上 (内側のとなりが土・赤土・花の空気のセル) に花を置く。小山の中心に近い所から。足りなければ花の上に重ねる
    for (let pass = 0; moved > 0 && pass < 8; pass++){
      const cand = [];
      for (let y = Math.floor(cy - rr - 7); y <= cy + rr + 7; y++) for (let x = Math.floor(cx - rr - 7); x <= cx + rr + 7; x++){
        const i = cellAt(x, y);
        if (i < 0 || !isEmpty(i) || inClear(i)) continue;
        const j = cellAt(Math.floor(x + 0.5 - ux), Math.floor(y + 0.5 - uy));
        if (j >= 0 && (ORIG[j] === M.soil || ORIG[j] === M.clay || ORIG[j] === M.flower)) cand.push([Math.hypot(x + 0.5 - cx, y + 0.5 - cy), i]);
      }
      cand.sort((p, q) => p[0] - q[0]);
      for (let k = 0; k < cand.length && moved > 0; k++){ ORIG[cand[k][1]] = M.flower; moved--; }
    }
  }
  for (const [s, rr] of SOIL_BANKS) for (const side of [-1, 1]) soilBank(-Math.PI / 2 + side * s / SEA, rr);
  // 3. 目じるし: 世界樹・古代の環・浮島
  // 木・茂み・遺跡を生やさない所: 目じるしのまわり・浮島の下・土手 (木の幹が小山を削らないように)
  const keep = [[WORLD_TREE, 0.17], [RING_GATE, 0.05], ...GREAT_TREES.map(([th, sc]) => [th, 0.17 * sc]), ...ISLANDS.map(([th, , W]) => [th, (W + 2) / SEA]),
    ...SOIL_BANKS.flatMap(([s, rr]) => [-1, 1].map(side => [-Math.PI / 2 + side * s / SEA, (rr + 3) / SEA]))];
  const kept = th => keep.some(([c, w]) => Math.abs(wrapAng(th - c)) < w);
  worldTree(WORLD_TREE, 1, 0);
  GREAT_TREES.forEach(([th, sc], k) => worldTree(th, sc, k + 1));
  ruinRing(RING_GATE, oriGround(RING_GATE, 4) - 0.4, 5.4);
  ISLANDS.forEach(([th, alt, W], k) => floatIsland(th, alt, W, k));
  // 4. 地表: まるい木・遺跡・キノコ
  function mushroom(th, a){
    const h = ANG_H[a], ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux;
    const L = 3.4 + rnd(a, 11) * 4.4, rc = 3.5 + rnd(a, 12) * 2.8, base = Math.max(h, SEA);   // (大きめ: マッシュルームボムの強化に使う)
    for (let t = -1; t <= L; t += 0.4) for (const k of [-0.4, 0.4]) setIf(ux * (base + t) + px * k, uy * (base + t) + py * k, M.mushroom, i => ORIG[i] === 0 || ORIG[i] === M.water || ORIG[i] === M.mud);
    const cr = base + L, cx = ux * cr, cy = uy * cr;   // 傘: 外向きの半円
    for (let y = Math.floor(cy - rc - 1); y <= cy + rc + 1; y++) for (let x = Math.floor(cx - rc - 1); x <= cx + rc + 1; x++){
      const ex = x + 0.5 - cx, ey = y + 0.5 - cy;
      if (Math.hypot(ex, ey) < rc && ex * ux + ey * uy > -0.6) setIf(x, y, M.mushroom, isEmpty);
    }
  }
  // 地方ごとに別にまわる (ひとつの地方の木の数を変えても、ほかの地方の並びが変わらないように)
  const walk = (key, fn) => {
    for (let a = 0; a < ANG_N;){
      const th = neonTh(a);
      if (BIOMES[ANG_B[a]].key !== key || nearBase(th) || nearOut(th) || kept(th)) a += step(3, a);   // 宇宙基地と増設基地の下は広場 (木が基地に刺さらないように)
      else a += step(fn(th, a, rnd(a, 40)), a);
    }
  };
  walk("forest", (th, a, j) => {
    if (j < 0.08) return ruinAt(th, a, 4) + 2;
    const tall = rnd(a, 44) < TREE_FOREST[3];
    puffTree(th, a, TREE_FOREST[0] + rnd(a, 41) * TREE_FOREST[1] + (tall ? 1.6 : 0), false, tall);
    return TREE_FOREST[2] + j * 3;
  });
  walk("grove", (th, a, j) => {
    if (j < GROVE_RUIN) return ruinAt(th, a, (rnd(a, 42) * 3.999) | 0, true) * 2 + 1.5;
    const tall = rnd(a, 44) < TREE_GROVE[3];
    puffTree(th, a, TREE_GROVE[0] + rnd(a, 41) * TREE_GROVE[1] + (tall ? 1.2 : 0), false, tall);
    return TREE_GROVE[2] + j * 3;
  });
  let nMeadow = 0;
  walk("meadow", (th, a, j) => {
    if (j < MEADOW_RUIN) return ruinAt(th, a, rnd(a, 42) < 0.5 ? 1 : 4) * 2 + 3;
    if (j < 0.95) puffTree(th, a, TREE_MEADOW[0] + rnd(a, 41) * TREE_MEADOW[1], nMeadow++ % BLOSSOM_EVERY === 1, false);   // 何本かに 1 本は花の木
    return TREE_MEADOW[2] + j * 6;
  });
  // ヒカリダケの湿原: 光る大きなキノコと、根の木・傾いた柱 (ほかの地方の木の数を変えても、キノコの数が変わらないように別にまわる)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), j = rnd(a, 46);
    if (BIOMES[ANG_B[a]].key !== "swamp" || nearOut(th)){ a += step(4, a); continue; }
    if (j < 0.06 && ANG_H[a] >= SEA){ ruinPillar(th, ANG_H[a] - 1.4, 5 + rnd(a, 44) * 4, 0.95, true, a); a += step(5, a); continue; }
    if (j < SWAMP_TREE){ mangrove(th, a, 4.4 + rnd(a, 47) * 1.8); a += step(10, a); continue; }
    mushroom(th, a); a += step(3.6 + j * 3, a);
  }
  // 浜辺のヤシ (海の近くの、海面より上の砂浜)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a);
    if (ANG_SEAW[a] > 0.25 && ANG_H[a] >= SEA + 0.6 && !nearOut(th) && !kept(th)){ palm(th, a); a += step(7 + rnd(a, 49) * 6, a); }
    else a += step(3, a);
  }
  // 倒れた丸太 (世界樹の森と林の木のあいだ)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key;
    if ((b === "forest" || b === "grove") && !nearOut(th) && !kept(th) && ANG_H[a] >= SEA + 0.5){ fallenLog(th, a); a += step(LOG_GAP + rnd(a, 30) * 12, a); }
    else a += step(5, a);
  }
  // 地面の茂み (世界樹の森・林・草原の木のあいだ。森と林の茂みには木の実)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key, j = rnd(a, 25);
    if ((b === "forest" || b === "grove" || b === "meadow") && !nearBase(th) && !nearOut(th) && !kept(th)){ bush(th, a, 3 + j * 2, b !== "meadow"); a += step((b === "meadow" ? BUSH_GAP * 1.8 : BUSH_GAP) + j * 5, a); }
    else a += step(4, a);
  }
  // 5. さんごの海: 海の底に沈んだ柱とアーチ (水を置きかえる。浅い所では海面から顔を出す)、そのあとで珊瑚
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), j = rnd(a, 90);
    if (BIOMES[ANG_B[a]].key === "ocean" && ANG_H[a] < SEA - 4 && !nearOut(th)){
      const base = oriGround(th, 3) - 0.4, deep = SEA - base;
      if (j < 0.45) ruinArch(th, base, 3.6 + rnd(a, 91) * 2.4, deep * (0.35 + rnd(a, 92) * 0.3), rnd(a, 93) < 0.5 ? -1 : 1);
      else ruinPillar(th, base, deep * (0.5 + rnd(a, 94) * 0.75), 0.95, rnd(a, 95) < 0.7, a);
      a += step(13 + j * 10, a);
    } else a += step(3, a);
  }
  function coral(th, a){
    let r = ANG_H[a] + 0.5, lat = 0;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, len = 4 + rnd(a, 21) * 9;   // (大きめ: コーラルブーメランの強化に使う)
    for (let s = 0; s < len && r < SEA - 1; s++, r += 1){
      lat += (hash2(a, s, S + 22) - 0.5) * 1.2;
      setIf(ux * r + px * lat, uy * r + py * lat, M.coral, i => ORIG[i] === M.water && !BACK[i]);
      if (hash2(a, s, S + 23) > 0.6) setIf(ux * r + px * (lat + 1), uy * r + py * (lat + 1), M.coral, i => ORIG[i] === M.water && !BACK[i]);
    }
  }
  for (let a = 0; a < ANG_N;){
    const j = rnd(a, 40);
    if (BIOMES[ANG_B[a]].key === "ocean" && !nearOut(neonTh(a)) && ANG_H[a] < SEA - 3 && j < 0.78) coral(neonTh(a), a);
    a += step(BIOMES[ANG_B[a]].key === "ocean" ? 1.3 + j * 1.5 : 6, a);
  }
  // 6. 大輪の花: 草原と林の木のあいだに、葉の茎の上に咲く大きな花 (フラワーボットの制作と強化に使う)
  function bigFlower(th, a){
    const h = ANG_H[a], ux = Math.cos(th), uy = Math.sin(th);
    const L = 2.5 + rnd(a, 61) * 5, rc = 2.3 + rnd(a, 62) * 1.7;
    for (let t = 0.5; t <= L + 0.5; t += 0.4) setIf(ux * (h + t), uy * (h + t), M.leaves, isEmpty);   // 茎
    const cr = h + L + rc * 0.85, cx = ux * cr, cy = uy * cr;
    for (let y = Math.floor(cy - rc - 1); y <= cy + rc + 1; y++) for (let x = Math.floor(cx - rc - 1); x <= cx + rc + 1; x++){
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < rc * (0.85 + 0.3 * vnoise(x * 0.7, y * 0.7, S + 63))) setIf(x, y, M.flower, isEmpty);
    }
  }
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key, j = rnd(a, 60);
    if ((b === "meadow" || b === "grove") && !nearBase(th) && !nearOut(th) && !kept(th) && ANG_H[a] >= SEA + 0.5){ bigFlower(th, a); a += step(BIG_FLOWER_GAP + j * 3, a); }
    else a += step(2, a);
  }
  // 7. 花畑: 草原 (と林) の地面の上に、まとまって咲く花 (2〜4 段の茂み。フラワーボットの制作と強化に使う)。宇宙基地の下は 1 段だけ
  for (let a = 0; a < ANG_N; a++){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key;
    if (b !== "meadow" && b !== "grove") continue;
    if (angNoise(th, 40, 41) < (b === "meadow" ? FLOWER_MEADOW : FLOWER_GROVE) || rnd(a, 42) > 0.92) continue;
    const h = nearBase(th) || nearOut(th) ? 1 : 2 + Math.floor(angNoise(th, 90, 43) * 3 * 0.999);
    for (let k = 0; k < h; k++){
      const rr = ANG_H[a] + 0.55 + k;
      setIf(Math.cos(th) * rr, Math.sin(th) * rr, M.flower, isEmpty);
    }
  }
  // 8. 虹晶の雪嶺: 氷の柱 (2〜3 本の束。フロストレイの制作と強化に使う) と、虹晶の群れ
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), j = rnd(a, 70);
    if (BIOMES[ANG_B[a]].key === "snow" && j < ICE_SPIRE && !nearOut(th)){
      for (let k = 0; k < 3; k++){
        const t2 = th + (k - 1) * 1.6 / ANG_H[a], h2 = surfaceR(t2), L = (k === 1 ? 4 : 2) + rnd(a, 71 + k) * 4, lean = (k - 1) * 0.18;
        const ux = Math.cos(t2), uy = Math.sin(t2), px = -uy, py = ux;
        for (let t = -0.5; t <= L; t += 0.4){
          const w = (k === 1 ? 1 : 0.6) * (1 - t / L);
          for (let q = -w; q <= w + 0.01; q += 0.5) setIf(ux * (h2 + t) + px * (q + t * lean), uy * (h2 + t) + py * (q + t * lean), M.ice, isEmpty);
        }
      }
    }
    a += step(4 + j * 4, a);
  }
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), j = rnd(a, 75);
    if (BIOMES[ANG_B[a]].key === "snow" && !nearOut(th)){ irisCluster(th, oriGround(th, 1.5) - 0.6, 6 + j * 6, 3 + (rnd(a, 76) * 2.99 | 0), a); a += step(IRIS_GAP + j * 8, a); }
    else a += step(4, a);
  }
  // 虹晶の雪嶺のふもとの針葉樹 (雪の地面は置きかえない)
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), j = rnd(a, 48);
    if (BIOMES[ANG_B[a]].key === "snow" && !nearOut(th) && ANG_H[a] - SEA < CONIFER_TOP){ conifer(th, 8 + j * 8); a += step(CONIFER_GAP + j * 4, a); }
    else a += step(3, a);
  }
  // 9. 岩の露頭: 草原・林・森・雪の峰・湿原の地面から、石の岩が顔を出す (地面の上の半分だけ。中に石炭の筋・鉄・銅・化石)。
  //   ユーザーの指示で足した: 石炭 = ブースター / 石・鉄 = 増設基地 / 化石 = 化石の図鑑と化石ボット。地表なので、はじめから少しずつ集められる
  function outcropMat(x, y){
    if (Math.abs(fbm(x / 3, y / 3, S + 84) - 0.5) < 0.085) return M.coal;   // 黒い筋
    const v = hash2(x, y, S + 83);
    return v > 0.9 ? M.iron : v < 0.03 ? M.copper : v > 0.83 ? M.fossil : M.stone;
  }
  function outcrop(th, a){
    const h = ANG_H[a], ux = Math.cos(th), uy = Math.sin(th), rr = 2.6 + rnd(a, 81) * 2.6, lift = h + rr * 0.35, cx = ux * lift, cy = uy * lift;   // (地面から盛り上がる)
    for (let y = Math.floor(cy - rr - 1); y <= cy + rr + 1; y++) for (let x = Math.floor(cx - rr - 1); x <= cx + rr + 1; x++){
      const ex = x + 0.5 - cx, ey = y + 0.5 - cy;
      if (Math.hypot(ex, ey) > rr * (0.82 + 0.32 * vnoise(x * 0.8, y * 0.8, S + 82))) continue;
      const i = cellAt(x, y);
      if (i < 0 || !isRockable(i)) continue;   // 地面の上は岩が顔を出し、地面の中は土や草を岩に置きかえる
      ORIG[i] = outcropMat(x, y);
      if (BACK[i]) BACK[i] = ORIG[i];
    }
  }
  for (let a = 0; a < ANG_N;){
    const th = neonTh(a), b = BIOMES[ANG_B[a]].key, j = rnd(a, 80);
    if (b !== "ocean" && !nearBase(th) && !nearOut(th) && !kept(th) && ANG_H[a] >= SEA + 0.5){ outcrop(th, a); a += step(OUTCROP_GAP + j * 10, a); }
    else a += step(3, a);
  }
  // 10. 空: 下の平らな入道雲 (ボットの強化に使う)。雲のブロックが CLOUD_TARGET になるまで、決まった順に浮かべる。浮島と大樹の茂みには重ねない
  const cloudKeep = [[WORLD_TREE, 0.2], ...GREAT_TREES.map(([th, sc]) => [th, 0.2 * sc]), ...ISLANDS.map(([th, , W]) => [th, W / SEA])];
  function cloud(k){
    let got = 0;
    const th = hash2(k, 1, S + 50) * Math.PI * 2 - Math.PI, cr = SEA + 37 + hash2(k, 2, S + 50) * 9;
    if (nearBase(th) || cloudKeep.some(([c, w]) => Math.abs(wrapAng(th - c)) < w)) return got;
    const ux = Math.cos(th), uy = Math.sin(th), px = -uy, py = ux, puffs = 3 + (hash2(k, 3, S + 50) * 3 | 0), mid = (puffs - 1) / 2;
    for (let p = 0; p < puffs; p++){
      const off = (p - mid) * 2.5, pr = (1.7 + hash2(k, 10 + p, S + 50) * 1.3) * (1 + (1 - Math.abs(p - mid) / (mid + 0.5)) * 0.45);
      const cx = ux * (cr + pr * 0.5) + px * off, cy = uy * (cr + pr * 0.5) + py * off;
      for (let y = Math.floor(cy - pr - 1); y <= cy + pr + 1; y++) for (let x = Math.floor(cx - pr - 1); x <= cx + pr + 1; x++){
        const ex = x + 0.5, ey = y + 0.5, i = cellAt(x, y);
        if (i >= 0 && isEmpty(i) && Math.hypot(ex - cx, ey - cy) < pr && ex * ux + ey * uy >= cr){ ORIG[i] = M.cloud; got++; }   // 底は平ら
      }
    }
    return got;
  }
  for (let k = 0, n = 0; k < 1000 && n < CLOUD_TARGET; k++) n += cloud(k);
  // 13. 遺跡の上の面を草木がおおう (外向きのとなりが空いた古代石の上に葉)
  {
    const r1 = SEA + 40, cap = [];
    for (let gy = GC - r1; gy <= GC + r1; gy++) for (let gx = GC - r1; gx <= GC + r1; gx++){
      const i = gy * D + gx;
      if (ORIG[i] !== M.ruin || BACK[i] || hash2(gx >> 1, gy, S + 445) >= RUIN_MOSS) continue;
      const dx = gx - GC + 0.5, dy = gy - GC + 0.5, r = Math.hypot(dx, dy), j = cellAt(Math.floor(dx + dx / r), Math.floor(dy + dy / r));
      if (j >= 0 && isEmpty(j)) cap.push(j);
    }
    for (const j of cap) ORIG[j] = M.leaves;
  }
  // 花の咲く茂み: 草原と林の茂みの日の当たる上の面 (外向きのとなりが空いた葉) に、まとまって花を咲かせ、花を FLOWER_TARGET にそろえる
  {
    let n = 0;
    for (let i = 0; i < NCELL; i++) if (ORIG[i] === M.flower) n++;
    const bloom = [];
    for (let gy = 1; gy < D - 1; gy++) for (let gx = 1; gx < D - 1; gx++){
      const i = gy * D + gx;
      if (ORIG[i] !== M.leaves || BACK[i]) continue;
      const dx = gx - GC + 0.5, dy = gy - GC + 0.5, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx), b = biomeAt(th).key;
      if ((b !== "meadow" && b !== "grove") || nearBase(th) || nearOut(th)) continue;
      const j = cellAt(Math.floor(dx + dx / r), Math.floor(dy + dy / r));
      if (j >= 0 && isEmpty(j)) bloom.push([vnoise(gx * 0.18, gy * 0.18, S + 448) * 0.7 + hash2(gx, gy, S + 449) * 0.3, i]);
    }
    bloom.sort((p, q) => p[0] - q[0]);
    for (let k = 0; k < bloom.length && n < FLOWER_TARGET; k++, n++) ORIG[bloom[k][1]] = M.flower;
  }
  // 茂みのふくらみ: 葉のとなりの空いたセルに、なめらかなノイズの低い所から順に葉を足して、葉を LEAF_TARGET にそろえる
  //   (茂みの縁がひとまわりふくらむ。決まった順なので、地形を少し変えても葉の数がはねない。足りなければもうひとまわり)
  {
    let n = 0;
    for (let i = 0; i < NCELL; i++) if (ORIG[i] === M.leaves) n++;
    for (let round = 0; round < 3 && n < LEAF_TARGET; round++){
      const grow = [];
      for (let gy = 1; gy < D - 1; gy++) for (let gx = 1; gx < D - 1; gx++){
        const i = gy * D + gx;
        if (!isEmpty(i) || (ORIG[i - 1] !== M.leaves && ORIG[i + 1] !== M.leaves && ORIG[i - D] !== M.leaves && ORIG[i + D] !== M.leaves)) continue;
        const th = Math.atan2(gy - GC + 0.5, gx - GC + 0.5);
        if (!nearBase(th) && !nearOut(th)) grow.push([vnoise(gx * 0.11, gy * 0.11, S + 447 + round), i]);
      }
      grow.sort((p, q) => p[0] - q[0]);
      for (let k = 0; k < grow.length && n < LEAF_TARGET; k++, n++) ORIG[grow[k][1]] = M.leaves;
    }
  }
  // 14. 蔦: 茂み (葉) と遺跡 (古代石) の下の縁から、惑星の中心の向きへ垂れる (地面には届かせない)
  {
    const r0 = SEA - 24, r1 = SEA + 52, starts = [];
    for (let gy = GC - r1; gy <= GC + r1; gy++) for (let gx = GC - r1; gx <= GC + r1; gx++){
      const i = gy * D + gx, m = ORIG[i];
      if ((m !== M.leaves && m !== M.ruin) || BACK[i]) continue;
      const dx = gx - GC + 0.5, dy = gy - GC + 0.5, r = Math.hypot(dx, dy);
      if (r < r0 || r > r1 || hash2(gx, gy, S + 430) >= (m === M.ruin ? VINE_RUIN : VINE_TREE)) continue;
      const j = cellAt(Math.floor(dx - dx / r), Math.floor(dy - dy / r));
      if (j >= 0 && isEmpty(j)) starts.push(i);
    }
    for (const i of starts){
      const gx = i % D - GC + 0.5, gy = ((i / D) | 0) - GC + 0.5, r = Math.hypot(gx, gy), sx = -gx / r, sy = -gy / r;
      const len = 1.5 + hash2(i, 1, S + 431) * (ORIG[i] === M.ruin ? 4 : 6);
      for (let s = 1; s <= len; s += 0.5){
        const j = cellAt(Math.floor(gx + sx * s), Math.floor(gy + sy * s)), nx = cellAt(Math.floor(gx + sx * (s + 1.5)), Math.floor(gy + sy * (s + 1.5)));
        if (j < 0 || (!isEmpty(j) && ORIG[j] !== M.vine) || nx < 0 || !(isEmpty(nx) || ORIG[nx] === M.vine)) break;   // 下の物の 1 つ手前で止まる
        ORIG[j] = M.vine;
      }
    }
  }
}
