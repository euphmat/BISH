"use strict";
/* =========================================================
   game/golem.js - 遺跡のゴーレム (ユーザーの指示: 少し変わったボット。自機とは別に、いつも独りで動く)

   仕事は 2 つ (数字は data/ruins.js)。ボットと同じく、ブロックは通り抜けて飛ぶ。耐久は無い
   1. 惑星の外まわり (地表の地層と空: LAYER 0) に落ちたままの素材をかき集め、宇宙基地の屋根の上から倉庫へ投げ入れる
      - 落ちて GOLEM_DROP_WAIT_MS たった山だけ (まず自分で拾えるように)。自機・出撃しているサブ機のそば (GOLEM_AWAY) の山には手を出さない
      - 抱えられるのは golemBag() 個まで。いっぱいになるか、拾う物が無くなったら基地の屋根へ帰って投げ入れる (倉庫へ入り、大水晶の共鳴も溜まる: depositMain)
   2. 掘り進んで浮いてしまったブロック (地面から切り離された、GOLEM_FLOAT_MAX 個までのかたまり) を、惑星の中心の側へ運んで積む
      - いちばん中心に近いブロックから 1 つずつ持ち上げ、その真下 (中心の向き) の、地面の上のいちばん下の空いたセルへ置く (重力で落ちるように)
      - 生まれたときから浮いているもの (雲・浮島 …) は運ばない (gscan.nat)。水の上に乗っているだけのかたまりは置き場所が無いのでそのまま
      - 運んだブロックの見た目は paintCell を通す (区画の作り置き)。積んだブロックは惑星のセーブに残る (data/planet.js の savePlanet)。
        運んでいる途中のブロックは state.golem.blk に入る (セーブしても無くならない)
   浮いたかたまりを見つけるのは「つながり調べ」(gscan): 惑星の全部のブロック (水を除く) をつながりごとに数える。重くならないように
   1 フレームに GSCAN_SLICE セルずつ進め、終わったら GSCAN_SEC 秒あけて (星が変わっていれば) また数える。いちばん大きなかたまり = 惑星の本体。
   運ぶ直前にもう一度、そのかたまりが本当に浮いているか (GOLEM_FLOAT_MAX 個以内で閉じているか) を確かめる (golemComp)
   描画は render/ruins.js。毎フレームの処理では配列もオブジェクトも作らない
   ========================================================= */

const GOLEM_HOME_X = BASE_X - 212, GOLEM_HOME_Y = BASE_Y + BASE_TOP - 40;   // 休む所 = 投げ入れる所 (宇宙基地の上の外壁の上)
const GOLEM_REACH = 16;        // 着いたとする距離
const GOLEM_LOOK_SEC = 0.5;    // 仕事を探す間かく
const GOLEM_THROW_SEC = 0.9, GOLEM_THROW_AT = 0.4;   // 投げ入れる動きの長さと、手を離す時刻
const GOLEM_LIFT_SEC = 0.35;   // ブロックを持ち上げた・置いたあとに止まる間
const GSCAN_SLICE = 3000;      // つながり調べで 1 フレームに見るセルの数 (惑星の全部で 50 フレームほど)
const GSCAN_SEC = 6;           // つながり調べの間かく
const GSCAN_SMALL = 512;       // 1 回のつながり調べで覚える小さなかたまりの数
// 仕事の段: 休む・探す / 落とし物へ / 浮いたブロックへ / ブロックを運ぶ / 基地へ帰る / 投げ入れる
const GOLEM_REST = 0, GOLEM_DROP = 1, GOLEM_BLOCK = 2, GOLEM_CARRY = 3, GOLEM_HOME = 4, GOLEM_THROW = 5;

const golem = {
  x: isFinite(state.golem.x) ? state.golem.x : GOLEM_HOME_X, y: isFinite(state.golem.y) ? state.golem.y : GOLEM_HOME_Y,
  vx: 0, vy: 0, face: 1, mode: GOLEM_REST, t: 0, look: 0, wait: 0,
  tj: -1, tm: 0, tx: 0, ty: 0,   // 向かっている落とし物の枠・素材・場所
  ti: -1,                        // 向かっている浮いたブロックのセル
  land: -1,                      // 運んでいるブロックを置くセル
  n: 0,                          // 抱えている素材の数
  bm: 0, bhp: 0,                 // 運んでいるブロックの素材 (0 = 無い) と HP
  grabAt: -1e9, liftAt: -1e9, placeAt: -1e9, px: 0, py: 0,   // 演出の時刻と、置いた所
  got: 0, blocks: 0, thrown: 0, trips: 0,   // これまでに拾った数・運んだブロック・投げ入れた数・投げ入れた回数 (点検用)
};
for (const k in state.golem.bag) golem.n += state.golem.bag[k];
if (state.golem.blk){ golem.bm = MAT_ID[state.golem.blk]; golem.bhp = state.golem.bhp; golem.mode = GOLEM_CARRY; }

/* ---------- つながり調べ (浮いたかたまりを見つける) ---------- */
const GSCAN_NB = new Int32Array([-D - 1, -D, -D + 1, -1, 1, D - 1, D, D + 1]);   // となりの 8 マス
const gsSolid = i => ORIG[i] !== 0 && DEAD[i] === 0 && ORIG[i] !== LIQ;           // いまのブロック (水は支えにならない)
const gsGenSolid = i => GEN[i] !== 0 && GEN[i] !== LIQ;                            // 生まれたときのブロック
const gscan = {
  // 段: 0 = まだ / 1 = 生まれたときの星を数えている / 2 = 生まれたときから浮いているものに印 / 3 = 待ち / 4 = いまの星を数えている
  phase: 0, wait: 0, ver: -1, passes: 0,
  nat: null, lab: null, stk: null,   // 生まれたときから浮いているセル (1) / かたまりの番号 / 調べる積み上げ (初めて使うときに作る)
  cur: 0, sp: 0, id: 0, base: 0, open: 0, size: 0, hasNat: 0, rep: 0,
  bigId: 0, bigN: 0,
  smallId: new Int32Array(GSCAN_SMALL), smallRep: new Int32Array(GSCAN_SMALL), smallN: 0,
  cand: new Int32Array(GSCAN_SMALL), candN: 0,   // 浮いたかたまり (の 1 つのセル)。ゴーレムが運ぶ
  // 運ぶ前の確かめ (golemComp)
  mark: null, stamp: 0, list: new Int32Array(GOLEM_FLOAT_MAX),
};
function gscanBegin(gen){
  const F = gscan;
  F.phase = gen ? 1 : 4; F.cur = 0; F.sp = 0; F.base = F.id; F.open = 0; F.bigId = 0; F.bigN = 0; F.smallN = 0;
  if (!gen) F.ver = planetVer;
}
function gscanFinish(gen){
  const F = gscan;
  F.open = 0;
  if (F.size > F.bigN){ F.bigN = F.size; F.bigId = F.id; }
  if (!gen && F.size <= GOLEM_FLOAT_MAX && !F.hasNat && F.smallN < GSCAN_SMALL){ F.smallId[F.smallN] = F.id; F.smallRep[F.smallN++] = F.rep; }
}
function gscanEnd(gen){
  const F = gscan;
  if (F.open) gscanFinish(gen);
  if (gen){ F.phase = 2; F.cur = 0; return; }
  F.candN = 0;
  if (F.bigN > GOLEM_FLOAT_MAX) for (let q = 0; q < F.smallN; q++) if (F.smallId[q] !== F.bigId) F.cand[F.candN++] = F.smallRep[q];
  F.phase = 3; F.wait = GSCAN_SEC; F.passes++;
}
function gscanStep(dt){
  const F = gscan;
  if (F.phase === 3){
    F.wait -= dt;
    if (F.wait > 0 || planetVer === F.ver) return;
    gscanBegin(false);
  }
  if (F.phase === 0){
    F.nat = new Uint8Array(NCELL); F.lab = new Int32Array(NCELL); F.stk = new Int32Array(NCELL); F.mark = new Int32Array(NCELL);
    gscanBegin(true);
  }
  if (F.phase === 2){   // 生まれたときの本体でないブロック = 生まれたときから浮いている (雲・浮島 …)
    const end = Math.min(NCELL, F.cur + GSCAN_SLICE * 8), lab = F.lab, big = F.bigId;
    for (let i = F.cur; i < end; i++) F.nat[i] = gsGenSolid(i) && lab[i] !== big ? 1 : 0;
    F.cur = end;
    if (end >= NCELL){ F.phase = 3; F.wait = 0; F.ver = -1; }
    return;
  }
  const gen = F.phase === 1, lab = F.lab, stk = F.stk, base = F.base, nat = F.nat;
  let work = 0;
  while (work < GSCAN_SLICE){
    if (F.sp > 0){
      const i = stk[--F.sp];
      work++; F.size++;
      if (!gen && nat[i] && ORIG[i] === GEN[i]) F.hasNat = 1;
      for (let q = 0; q < 8; q++){
        const j = i + GSCAN_NB[q];
        if (lab[j] <= base && (gen ? gsGenSolid(j) : gsSolid(j))){ lab[j] = F.id; stk[F.sp++] = j; }
      }
      continue;
    }
    if (F.open) gscanFinish(gen);
    let c = F.cur;
    while (c < NCELL && (lab[c] > base || !(gen ? gsGenSolid(c) : gsSolid(c)))){ c++; work += 0.02; if (work >= GSCAN_SLICE) break; }
    F.cur = c;
    if (c >= NCELL){ gscanEnd(gen); return; }
    if (work >= GSCAN_SLICE) return;
    F.id++; lab[c] = F.id; stk[F.sp++] = c;
    F.open = 1; F.size = 0; F.hasNat = 0; F.rep = c;
  }
}

/* セル i をふくむかたまりが浮いているか確かめる: GOLEM_FLOAT_MAX 個以内で閉じていて、生まれたときから浮いているものをふくまない。
   浮いていれば数 (セルは gscan.list)、でなければ -1 */
function golemComp(i){
  const F = gscan;
  if (!F.mark || !gsSolid(i)) return -1;
  const mark = F.mark, list = F.list, st = ++F.stamp;
  let n = 0;
  mark[i] = st; list[n++] = i;
  for (let h = 0; h < n; h++){
    const c = list[h];
    if (F.nat[c] && ORIG[c] === GEN[c]) return -1;
    for (let q = 0; q < 8; q++){
      const j = c + GSCAN_NB[q];
      if (mark[j] === st || !gsSolid(j)) continue;
      if (n >= GOLEM_FLOAT_MAX) return -1;
      mark[j] = st; list[n++] = j;
    }
  }
  return n;
}
// セル i の真下 (惑星の中心の向き) の、地面の上のいちばん下の空いたセル (i のすぐ下が空いていなければ -1)
function golemLandBelow(i){
  const x = i % D - GC + 0.5, y = ((i / D) | 0) - GC + 0.5, r = Math.hypot(x, y);
  if (r < 2) return -1;
  const ux = -x / r, uy = -y / r;
  let last = -1, prev = i;
  for (let s = 0.5; s < r - 1; s += 0.5){
    const j = Math.floor(y + uy * s + GC) * D + Math.floor(x + ux * s + GC);
    if (j === prev) continue;
    prev = j;
    if (!isAir(j)) break;
    last = j;
  }
  return last;
}
// ワールドの (x, y) から真下へ落としたときに止まるセル。(x, y) がブロックの中なら、まず外へ出たところから
function golemLandAt(x, y){
  const gx = w2g(x), gy = w2g(y);
  if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) return -1;
  let i = gy * D + gx;
  if (!isAir(i)){
    const cx = gx - GC + 0.5, cy = gy - GC + 0.5, r = Math.hypot(cx, cy) || 1;
    let s = 0.5, j = i;
    for (; s < 80; s += 0.5){
      const ax = Math.floor(cx + cx / r * s + GC), ay = Math.floor(cy + cy / r * s + GC);
      if (ax < 1 || ay < 1 || ax >= D - 1 || ay >= D - 1) return -1;
      j = ay * D + ax;
      if (isAir(j)) break;
    }
    if (!isAir(j)) return -1;
    i = j;
  }
  const b = golemLandBelow(i);
  return b >= 0 ? b : i;
}
const golemCellX = i => g2w(i % D) + BS / 2, golemCellY = i => g2w((i / D) | 0) + BS / 2;
// (x, y) のそばに自機か、出撃しているサブ機がいる (取り合わない。入港している自機は数えない)
function golemNearShip(x, y){
  const R2 = GOLEM_AWAY * GOLEM_AWAY;
  if (!base.docked){ const dx = player.x - x, dy = player.y - y; if (dx * dx + dy * dy < R2) return true; }
  for (let k = 0; k < SUB_MAX; k++){
    const s = subs[k];
    if (!s.out) continue;
    const dx = s.x - x, dy = s.y - y;
    if (dx * dx + dy * dy < R2) return true;
  }
  return false;
}

/* ---------- 仕事を探す ---------- */
// 浮いたかたまりのうち、運べるいちばん下のブロック (無ければ -1)
function golemPickBlock(){
  const F = gscan;
  while (F.candN > 0){
    const n = golemComp(F.cand[--F.candN]);
    if (n <= 0) continue;
    let best = -1, br = Infinity;
    for (let q = 0; q < n; q++){
      const c = F.list[q], x = c % D - GC + 0.5, y = ((c / D) | 0) - GC + 0.5, r = x * x + y * y;
      if (r < br){ br = r; best = c; }
    }
    if (FROZEN[best] || golemLandBelow(best) < 0 || golemNearShip(golemCellX(best), golemCellY(best))) continue;   // 凍っている・水に乗っている・取り合う
    if (n > 1) F.cand[F.candN++] = F.list[best === F.list[0] ? 1 : 0];   // (残りもまだ浮いているので、次もこのかたまりから)
    return best;
  }
  return -1;
}
// 外まわりで止まっている落とし物の山のうち、多くて近いもの (無ければ -1)
function golemFindDrop(x, y, now){
  const D_ = drops;
  if (!D_.n) return -1;
  let best = -1, bs = 0;
  for (let i = 0; i < DROP_MAX; i++){
    if (D_.st[i] !== 2 || D_.m[i] === DROP_FRAG || now - D_.born[i] < GOLEM_DROP_WAIT_MS) continue;
    const px = D_.x[i], py = D_.y[i], gx = w2g(px), gy = w2g(py);
    if (gx >= 0 && gy >= 0 && gx < D && gy < D && LAYER[gy * D + gx] !== 0) continue;   // 外まわり (地表の地層と空) だけ
    const d = Math.hypot(px - x, py - y), s = D_.cnt[i] / (d + 600);
    if (s > bs && !golemNearShip(px, py)){ bs = s; best = i; }
  }
  return best;
}
// 次の仕事を決める。決まったら true
function golemNext(now){
  const G = golem;
  if (G.bm){ G.mode = GOLEM_CARRY; G.land = -1; return true; }
  if (G.n >= golemBag()){ G.mode = GOLEM_HOME; return true; }
  const b = golemPickBlock();
  if (b >= 0){ G.mode = GOLEM_BLOCK; G.ti = b; G.tm = ORIG[b]; return true; }
  const j = golemFindDrop(G.x, G.y, now);
  if (j >= 0){ G.mode = GOLEM_DROP; G.tj = j; G.tm = drops.m[j]; G.tx = drops.x[j]; G.ty = drops.y[j]; return true; }
  return false;
}

/* ---------- 動き ---------- */
// (tx, ty) へ飛ぶ (着く前はゆっくり)。残りの距離を返す
function golemMove(tx, ty, dt){
  const G = golem, dx = tx - G.x, dy = ty - G.y, d = Math.hypot(dx, dy);
  if (d < 0.5){ G.vx = G.vy = 0; return d; }
  const sp = Math.min(golemSpeed(), 40 + d * 3), st = Math.min(d, sp * dt);
  G.x += dx / d * st; G.y += dy / d * st;
  G.vx = dx / d * sp; G.vy = dy / d * sp;
  if (Math.abs(dx) > 3) G.face = dx > 0 ? 1 : -1;
  return d - st;
}
// 落とし物の山 j を抱える (抱えられる数まで。残りはその場に)。抱えた数を返す
function golemTakeDrop(j){
  const D_ = drops, room = golemBag() - golem.n;
  if (room <= 0 || D_.st[j] !== 2) return 0;
  const c = D_.cnt[j], t = Math.min(c, room), key = MATS[D_.m[j]].key, bag = state.golem.bag;
  if (t >= c){ dropGridRemove(j); dropFree(j); }
  else { D_.cnt[j] = c - t; D_.items -= t; D_.dirty = true; }
  bag[key] = (bag[key] || 0) + t;
  golem.n += t; golem.got += t;
  return t;
}
// セル i のブロックを持ち上げる (壊さない: 素材は落ちない)
function golemLift(i){
  const G = golem;
  G.bm = ORIG[i]; G.bhp = Math.max(1, HP[i]);
  state.golem.blk = MATS[G.bm].key; state.golem.bhp = G.bhp;
  DEAD[i] = 1; HP[i] = 0; WEAK[i] = 0;
  planetBroken++; planetDirty = true;
  layerCount(i, -1);
  paintCell(i); relightAround(i);
  waterWakeAround(i);
  dropsWake(i % D, (i / D) | 0);
}
// 運んでいるブロックをセル j (空いている) に置く
function golemPlace(j){
  const G = golem, m = G.bm;
  ORIG[j] = m; DEAD[j] = 0; FROZEN[j] = 0; WEAK[j] = 0;
  MAXHP[j] = cellMaxHp(j, m); HP[j] = Math.max(1, Math.min(MAXHP[j], G.bhp));
  planetBroken = Math.max(0, planetBroken - 1); planetDirty = true;
  layerCount(j, 1);
  relightFill(j); paintCell(j);
  dropsFlood(j % D, (j / D) | 0);
  G.bm = 0; G.bhp = 0; state.golem.blk = ""; state.golem.bhp = 1;
  G.blocks++;
}

function updateGolem(dt, now){
  if (!golemBuilt()) return;
  gscanStep(dt);
  const G = golem;
  G.t += dt;
  switch (G.mode){
    case GOLEM_REST: {
      if (G.wait > 0){ G.wait -= dt; break; }
      G.look -= dt;
      if (G.look <= 0){
        G.look = GOLEM_LOOK_SEC;
        if (golemNext(now)){ G.t = 0; break; }
        if (G.n > 0){ G.mode = GOLEM_HOME; G.t = 0; break; }   // (拾う物が無い: 抱えている分を投げ入れに)
      }
      golemMove(GOLEM_HOME_X, GOLEM_HOME_Y, dt);
      break;
    }
    case GOLEM_DROP: {
      const j = G.tj, D_ = drops;
      if (D_.st[j] !== 2 || D_.m[j] !== G.tm || Math.abs(D_.x[j] - G.tx) > 1 || Math.abs(D_.y[j] - G.ty) > 1){ G.mode = GOLEM_REST; G.look = 0; break; }   // 誰かが拾った・転がった
      if (golemMove(G.tx, G.ty, dt) > GOLEM_REACH) break;
      if (golemTakeDrop(j) > 0){ G.grabAt = now; sfxAt("pickup", G.x, G.y, 0.3, 0.62); }
      G.mode = GOLEM_REST; G.look = 0;
      break;
    }
    case GOLEM_BLOCK: {
      const i = G.ti;
      if (!gsSolid(i) || ORIG[i] !== G.tm || FROZEN[i]){ G.mode = GOLEM_REST; G.look = 0; break; }
      const cx = golemCellX(i), cy = golemCellY(i);
      if (golemMove(cx, cy, dt) > GOLEM_REACH) break;
      if (golemComp(i) <= 0 || golemNearShip(cx, cy)){ G.mode = GOLEM_REST; G.look = 0; break; }   // (着くまでに地面とつながった・自機が来た)
      golemLift(i);
      G.land = golemLandAt(cx, cy);
      G.liftAt = now; G.wait = GOLEM_LIFT_SEC; G.mode = GOLEM_CARRY; G.t = 0;
      sfxAt("hammer/hit", G.x, G.y, 0.45, 0.55);
      break;
    }
    case GOLEM_CARRY: {
      if (G.wait > 0){ G.wait -= dt; break; }
      if (G.land < 0 || !isAir(G.land)) G.land = G.land < 0 ? golemLandAt(G.x, G.y) : golemLandAt(golemCellX(G.land), golemCellY(G.land));
      if (G.land < 0){ golemMove(G.x * 0.995, G.y * 0.995, dt); break; }   // (置き場所が見つからない: 少し中心へ寄ってまた探す)
      const lx = golemCellX(G.land), ly = golemCellY(G.land);
      if (golemMove(lx, ly, dt) > 2) break;
      if (waterTouchesPlayer(G.land)) break;   // 自機・サブ機がいる: どくのを待つ
      golemPlace(G.land);
      G.placeAt = now; G.px = lx; G.py = ly; G.wait = GOLEM_LIFT_SEC; G.mode = GOLEM_REST; G.look = 0;
      sfxAt("hammer/hit", lx, ly, 0.55, 0.42);
      break;
    }
    case GOLEM_HOME: {
      if (G.bm){ G.mode = GOLEM_CARRY; G.land = -1; break; }
      if (golemMove(GOLEM_HOME_X, GOLEM_HOME_Y, dt) > 4) break;
      G.face = 1; G.mode = GOLEM_THROW; G.t = 0;
      break;
    }
    case GOLEM_THROW: {
      if (G.n > 0 && G.t >= GOLEM_THROW_AT){
        const n = depositMain(state.golem.bag, now, G.x + 10, G.y - 16);   // 倉庫の区画へ飛んでいく (render/base.js)・大水晶の共鳴も溜まる
        state.golem.bag = {}; G.n = 0; G.thrown += n; G.trips++;
        sfxAt("bomb/throw", G.x, G.y, 0.5, 0.7);
      }
      if (G.t >= GOLEM_THROW_SEC){ G.mode = GOLEM_REST; G.look = 0; }
      break;
    }
  }
  state.golem.x = G.x; state.golem.y = G.y;
}
