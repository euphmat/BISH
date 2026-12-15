"use strict";
/* =========================================================
   game/water.js - 水の流れ (惑星の中心へ向かって流れる。ユーザーの指示)

   - 水は「流れるブロック」(掘れる・ぶつかる)。となりの空気のセル (掘った跡・宇宙) のうち、
     惑星の中心により近いところへ 1 回に 1 マス動く (上下左右と斜めのうち、いちばん中心に近いところ)。
     斜めは、角のすきまをすり抜けないよう、どちらかの横が空気のときだけ
   - 中心からの距離は動くたびに必ず縮むので、水はいつか必ず止まる (行ったり来たりしない)。
     たまった水の水面は、惑星と同じ丸い弧にそろう
   - 調べるのは「動くかもしれない水」だけ (リング water.q)。ブロックが壊れたとき (data/planet.js の destroyCell) と
     水が動いたときに、そのまわりの水を入れる。止まっている水は何もしない (数万あっても重くない)
   - 1 秒に WATER_HZ 回流れ、1 回に動かすのは WATER_MOVES まで (重さの上限。残りは次の回へ)
   - 自機に重なるセルには流れ込まない (自機が水に埋まらない。どいたら流れ込む)
   - 水が抜けたセルの上で止まっていた素材は落ち (dropsWake)、水が流れ込んだセルの中の素材は浮かび上がる (dropsFlood)
   - 動いた水は ORIG / DEAD を書き換える (流れた先のいまの素材が水になる)。HP (削った分) は水と一緒に動く。
     保存は data/planet.js の savePlanet (いまの水の場所のビットマップ)
   毎フレームの処理では配列もオブジェクトも作らない
   ========================================================= */

const WATER_HZ = 16;       // 1 秒に流れる回数 (= 水が落ちる速さ。1 回に 1 マス)
const WATER_MOVES = 400;   // 1 回に動かす水の数の上限 (大きな湖が抜けても重くならないように)
const WATER_ID = LIQ;   // いまの星の流れる素材 (はじまりの星 = 水・ネオンの星 = 霧。data/planet.js)
// 調べる水のリング: 同じセルは 2 度入らないので、星の水の数より大きければあふれない (水は掘ると減るだけで増えない)
const WATER_Q = (() => { let n = 0; for (let i = 0; i < NCELL; i++) if (GEN[i] === WATER_ID) n++; let q = 1024; while (q < n + 1024) q *= 2; return q; })();
const water = {
  q: new Int32Array(WATER_Q), head: 0, len: 0,
  inQ: new Uint8Array(NCELL),   // 1 = リングに入っている
  t: 0, tick: 0,
  moves: 0,       // これまでに動いた数 (check.js)
  lastMoves: 0,   // 直前の回に動いた数
};
// となりの 8 マス (上下左右が先)
const WATER_NX = new Int8Array([0, 1, 0, -1, 1, 1, -1, -1]);
const WATER_NY = new Int8Array([-1, 0, 1, 0, -1, 1, 1, -1]);

const isWater = i => ORIG[i] === WATER_ID && DEAD[i] === 0;
// 中心からの距離² (セルの中心。生成と同じ測り方)
const cellR2 = i => { const x = i % D - GC + 0.5, y = ((i / D) | 0) - GC + 0.5; return x * x + y * y; };

function waterPush(i){
  if (water.inQ[i] || !isWater(i) || water.len >= WATER_Q) return;
  water.inQ[i] = 1;
  water.q[(water.head + water.len) & (WATER_Q - 1)] = i;
  water.len++;
}
// セル i が空気になった: そのまわりの水が流れ込むかもしれない
function waterWakeAround(i){
  const gx = i % D, gy = (i / D) | 0;
  for (let y = Math.max(0, gy - 1); y <= Math.min(D - 1, gy + 1); y++){
    for (let x = Math.max(0, gx - 1); x <= Math.min(D - 1, gx + 1); x++) waterPush(y * D + x);
  }
}
// 全部の水を見直す (読み込んだとき: 流れている途中で保存した水がまた流れ出す)
function waterWakeAll(){
  water.head = water.len = 0;
  water.inQ.fill(0);
  for (let i = 0; i < NCELL; i++) if (isWater(i) && waterFlow(i, 0) !== -1) waterPush(i);
}

// セル j (の正方形) が自機 (と、出撃しているサブ機: game/sub.js) に重なるか
function waterTouchesPlayer(j){
  const bx = g2w(j % D), by = g2w((j / D) | 0), r = PLAYER_R + 1;
  const dx = player.x - clamp(player.x, bx, bx + BS), dy = player.y - clamp(player.y, by, by + BS);
  if (dx * dx + dy * dy < r * r) return true;
  for (let k = 0; k < SUB_MAX; k++){
    const s = subs[k];
    if (!s.out) continue;
    const sx = s.x - clamp(s.x, bx, bx + BS), sy = s.y - clamp(s.y, by, by + BS);
    if (sx * sx + sy * sy < r * r) return true;
  }
  return false;
}

/* 水 i の行き先: となりの空気のうち、いちばん中心に近いセル (いまより近いところだけ)。
   無ければ -1、行き先が自機でふさがっているだけなら -2 (また見る)。flip = 同じ近さのとき、どちらを先に選ぶか (回ごとに入れ替える) */
function waterFlow(i, flip){
  const gx = i % D, gy = (i / D) | 0;
  let best = -1, bestR = cellR2(i) - 1e-6, blocked = false;
  for (let k = 0; k < 8; k++){
    const kk = flip ? (k < 4 ? 3 - k : 11 - k) : k;
    const dx = WATER_NX[kk], dy = WATER_NY[kk], x = gx + dx, y = gy + dy;
    if (x < 0 || y < 0 || x >= D || y >= D) continue;
    const j = y * D + x;
    if (!isAir(j)) continue;
    const rj = cellR2(j);
    if (rj >= bestR) continue;
    if (dx && dy && !isAir(gy * D + x) && !isAir(y * D + gx)) continue;   // 角のすきまは通れない
    if (waterTouchesPlayer(j)){ blocked = true; continue; }
    best = j; bestR = rj;
  }
  return best >= 0 ? best : blocked ? -2 : -1;
}

// 水を i から j (空気) へ動かす
function waterMove(i, j){
  const hp = HP[i];
  DEAD[i] = 1; HP[i] = 0;   // i は空気に (ORIG はそのまま。生まれたときの素材は GEN にある)
  ORIG[j] = WATER_ID; DEAD[j] = 0;
  MAXHP[j] = cellMaxHp(j, WATER_ID); HP[j] = Math.min(MAXHP[j], hp);
  planetDirty = true;
  layerCount(i, -1); layerCount(j, 1);
  relightAround(i); relightFill(j, i);
  paintCell(i); paintCell(j);
  dropsWake(i % D, (i / D) | 0);    // 水の上に止まっていた素材は落ちる
  dropsFlood(j % D, (j / D) | 0);   // 流れ込んだセルの中の素材は浮かぶ
  waterPush(j);                     // まだ流れるかもしれない
  waterWakeAround(i);               // 抜けたところへ、まわりの水が流れ込む
}

function updateWater(dt){
  if (!water.len){ water.t = 0; water.lastMoves = 0; return; }
  const step = 1 / WATER_HZ;
  water.t += dt;
  if (water.t < step) return;
  water.t = Math.min(water.t - step, step);   // 遅れても一度に何回も流さない
  water.tick++;
  const flip = water.tick & 1, mask = WATER_Q - 1;
  let n = water.len, moved = 0;   // この回に見るのは、回の始めに入っていた分だけ (動いた水は次の回に)
  while (n > 0 && moved < WATER_MOVES){
    n--;
    const i = water.q[water.head];
    water.head = (water.head + 1) & mask; water.len--; water.inQ[i] = 0;
    if (!isWater(i)) continue;
    const j = waterFlow(i, flip);
    if (j >= 0){ waterMove(i, j); moved++; }
    else if (j === -2) waterPush(i);   // 自機がふさいでいる: 次の回にまた見る
  }
  water.lastMoves = moved; water.moves += moved;
}

waterWakeAll();
