"use strict";
/* =========================================================
   game/volt.js - 導線ドリル (メインウェポン。銅鉱石) の電気 (ユーザーの指示: 鉱脈を一撃で走る電撃)

   - ドリルとして削るのは game/drill.js の drillStep (kind drill)。ここは「電気」だけ
   - voltEvery 回当てるごとに、削っているブロックから **同じ素材のつながったブロック** へ電気が走る (voltFire)。
     つながり = まわり 2 マス以内 (VOLT_REACH。散らばった鉱石の粒どうしにも飛ぶ)。近い順に volt 個まで (覚醒で増える)
     走ったブロックには 威力 × voltPct % を 1 回ずつ (cellDmg。装甲・地圧・凍ったブロックはそこで)。大水晶には走らない
   - 覚醒の追加効果 (data/equipment.js の AWK.drill_copper):
       飛び火 (段 1) = 電気が走ったブロックのとなりに別の素材があれば、そちらの鉱脈へも飛び移る (volt × k 個まで。水には飛ばない)
       過電流 (段 2) = 電気が走ったブロックが少しあとに小さくはじける (max 個まで。awkLater)
       超伝導 (段 3) = 当てるたびに電気が走り、電気の威力 × 2
   - 道すじ (どのブロックからどのブロックへ走ったか) は型付き配列のリング (voltArcs) に書くだけ。描画は render/art-deep.js
   調べる並び (幅優先) と「もう見た」の印は型付き配列を使い回す (毎回何も作らない)。1 回に調べるのは volt 個 × まわり 24 マスまで
   ========================================================= */

const VOLT_REACH = 2;          // 電気が飛ぶ遠さ (マス)
const VOLT_MAX = 96;           // 1 回に走るブロックの上限 (覚醒 10 の 48 個 + 飛び火の分)
const VOLT_ARC_MAX = 192;      // 道すじの絵のリング
const VOLT_ARC_MS = 260;       // 道すじが消えるまで
const voltSeen = new Uint32Array(NCELL);   // もう見たセル (voltGen と同じ値なら、この 1 回で見た)
const voltQ = new Int32Array(VOLT_MAX), voltFrom = new Int32Array(VOLT_MAX);
let voltGen = 0;
const voltArcs = {
  x0: new Float32Array(VOLT_ARC_MAX), y0: new Float32Array(VOLT_ARC_MAX), x1: new Float32Array(VOLT_ARC_MAX), y1: new Float32Array(VOLT_ARC_MAX),
  at: new Float64Array(VOLT_ARC_MAX).fill(-1e9), jump: new Uint8Array(VOLT_ARC_MAX), head: 0, last: -1e9,
};
const volt = { fired: 0, cells: 0, jumps: 0, sndAt: -1e9 };   // 走った回数・走ったブロックの数・飛び火の数 (点検用)
const VOLT_O = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };

function voltArcAdd(i, j, jump, now){
  const A = voltArcs, k = A.head;
  A.head = (k + 1) % VOLT_ARC_MAX;
  A.x0[k] = cellCX(i); A.y0[k] = cellCY(i); A.x1[k] = cellCX(j); A.y1[k] = cellCY(j); A.at[k] = A.last = now; A.jump[k] = jump ? 1 : 0;
}

/* セル s から、素材 m のつながったブロックを幅優先で cap 個まで集める (voltQ[q0〜] に入れる。s 自身は入れない)。集めた数を返す */
function voltGather(s, m, q0, cap){
  const end = q0 + cap;
  let n = q0, h = q0, cur = s;
  voltSeen[s] = voltGen;
  while (n < end){   // まず s のまわり、そのあとは集めたブロックのまわり (近い順に広がる)
    const cx = cur % D, cy = (cur / D) | 0;
    for (let dy = -VOLT_REACH; dy <= VOLT_REACH && n < end; dy++){
      const gy = cy + dy;
      for (let dx = -VOLT_REACH; dx <= VOLT_REACH && n < end; dx++){
        const gx = cx + dx;
        if ((!dx && !dy) || !blockAlive(gx, gy)) continue;
        const j = gy * D + gx;
        if (voltSeen[j] === voltGen || ORIG[j] !== m) continue;
        voltSeen[j] = voltGen;
        voltQ[n] = j; voltFrom[n] = cur; n++;
      }
    }
    if (h >= n) break;
    cur = voltQ[h++];
  }
  return n - q0;
}

/* 船 c のドリル (game/drill.js の drillStep から。当てた回数 n > 0・削っている間だけ) */
function voltStep(c, e, n, dmg, now){
  const w = c.drill, C = awkOf(e, 3);
  w.voltN += n;
  if (!C && w.voltN < e.voltEvery) return;
  w.voltN = 0;
  const s = w.contactI;
  if (s < 0) return;   // 大水晶 (CRYSTAL_CELL) には走らない
  voltFire(c, e, s, w.contactMat, C ? dmg * C.mul : dmg, now);
  if (C) awkCount(e, 3);
}

// s から電気を走らせる。m = 素材 (s はもう壊れていてもよい)
/* gm = 宝石 (導銅晶) から呼ばれたとき (data/gem.js の GEMS.copper。走る数と威力の % はこちら。武器の覚醒の効果は乗らない) */
function voltFire(c, e, s, m, dmg, now, gm){
  if (++voltGen === 0xffffffff){ voltSeen.fill(0); voltGen = 1; }
  const cap = Math.min(VOLT_MAX, gm ? gm.volt : weaponStat(e, "volt")), A = gm ? null : awkOf(e, 1), B = gm ? null : awkOf(e, 2);
  let n = voltGather(s, m, 0, cap);
  // 飛び火: 走った先 (遠いものから) のとなりに別の素材のブロックがあれば、そちらの鉱脈へ飛び移る。
  // 覚醒ごとに飛び移る回数が増える (jump 回まで。飛び移った鉱脈の先から、また次の鉱脈へ)
  let jumpAt = -1;
  for (let J = 0; A && J < A.jump && n < VOLT_MAX; J++){
    let to = -1, from = s, vm = m;
    for (let q = n; q >= 0 && to < 0; q--){
      const b = q ? voltQ[q - 1] : s, lx = b % D, ly = (b / D) | 0;
      vm = ORIG[b];
      for (let dy = -1; dy <= 1 && to < 0; dy++) for (let dx = -1; dx <= 1 && to < 0; dx++){
        if (!blockAlive(lx + dx, ly + dy)) continue;
        const j = (ly + dy) * D + lx + dx;
        if (ORIG[j] !== vm && voltSeen[j] !== voltGen && ORIG[j] !== LIQ){ to = j; from = b; }
      }
    }
    if (to < 0) break;
    voltSeen[to] = voltGen;
    voltQ[n] = to; voltFrom[n] = from; const j0 = n++;
    n += voltGather(to, ORIG[to], n, Math.min(VOLT_MAX - n, Math.max(1, Math.floor(weaponStat(e, "volt") * A.k))));
    volt.jumps++;
    if (jumpAt < 0){ jumpAt = j0; awkCount(e, 1); }
  }
  if (!n) return;
  const live = c.live(), ho = hitOwn, d = Math.max(1, Math.round(dmg * (gm ? gm.pct : e.voltPct) / 100));
  hitOwn = c.id;
  for (let q = 0; q < n; q++){
    const j = voltQ[q];
    voltArcAdd(voltFrom[q], j, q >= jumpAt && jumpAt >= 0, now);
    if (!live || !cellAlive(j)) continue;
    damageBlock(j, cellDmg(d, j), now, gm ? gm.popO : e);
    if (B && q < B.max && cellAlive(j)) awkLaterAdd(c, e, cellCX(j), cellCY(j), B.r, awkDmg(d, B.mul), B.delay + q * 0.03, AWK_FX.volt);
  }
  hitOwn = ho;
  if (B) awkCount(e, 2);
  volt.fired++; volt.cells += n;
  if (live) c.work();
  if (now - volt.sndAt > 70 && sndAtt(cellCX(s), cellCY(s)) > 0.05){ volt.sndAt = now; sfxAt("volt/zap", cellCX(s), cellCY(s), c.id ? 0.45 : 0.9, n > 12 ? 0.85 : 1); }
}
