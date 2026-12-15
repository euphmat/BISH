"use strict";
/* =========================================================
   game/neon-arms.js - ネオンの星の装備の動き (ユーザーの指示: ネオンの星の武器の開発。印は neon: 1。数字は data/equipment.js)

   - 時限砲 (機首。飛び道具: 弾はふつうに飛ぶ = game/gun.js): 当たったブロックに時限弾を仕掛ける (tickStick)。時限弾は ticks のリングで、
       fuse 秒たつと半径 boomR に 威力 × boom % × 重ねた数 ではじける。同じブロックに同じ船がもう 1 発当てると、時間はそのままで 1 つ重なる (stackMax まで)
       覚醒: 歯車の欠片 (はじけると欠片が飛び散る) / 二度刻み (少しあとにもう 1 度) / 大時計の鐘 (仕掛けた所が一斉に爆ぜる。時限弾はそのまま)
   - ステンドグラス砲 (両翼。飛び道具): 弾が当たると砕け (shardBurst)、かけら shard 枚が当たった所から奥へ扇に飛び散る (開き SHARD_FAN)。
       かけらは shards のリングで、最初に入ったブロック (砕けた所のブロックは除く) に 威力 × shardPct % を 1 回当てて消える
       覚醒: 二度割れ (かけらがもう 1 度割れる) / バラ窓 (前に光がしばらく残る) / 大聖堂の光 (貫く光の筋が扇に)
   きまりはほかの武器と同じ: 当てるのは cutCircle (装甲・地圧・凍ったブロックは cellDmg)。撃った船の耐久が尽きていたら当てない。当たったら c.work()。
   宇宙基地に入港している間は、時限弾もかけらも出さない (大水晶にはふつうの弾だけ)。リングは型付き配列 (毎フレーム配列やオブジェクトを作らない)
   描画は render/art-neon.js、絵は js/svg/equip-neon.js
   ========================================================= */

const TICK_MAX = 48;          // 仕掛けてある時限弾の数の上限 (リング。あふれたら古いものから上書き = すぐにはじけさせる)
const TICK_NEAR = 30;         // この距離 (px) までの時限弾には重ねる (となりのブロックに当たっても重なる)
const SHARD_MAX = 192;        // 飛んでいるかけらの数の上限
const SHARD_FAN = 0.75;       // かけらが飛び散る扇の半分の開き (rad)
const SHARD_SPEED = 330;      // かけらの速さ
const SHARD_R = 3;            // かけらの当たりの半径
const NQ = { bell: 2, rose: 3, nave: 4 };   // 船の c.awk の番号 (機首 0〜2・両翼 3〜5: game/awake.js の AWK_Q と同じ分け方)
const neonArm = { ticks: 0, stacks: 0, booms: 0, shards: 0, shardHits: 0, bells: 0 };   // 点検用の数

/* ---------- 時限砲 ---------- */
const ticks = {
  x: new Float32Array(TICK_MAX), y: new Float32Array(TICK_MAX), cell: new Int32Array(TICK_MAX), dmg: new Int32Array(TICK_MAX),
  at: new Float64Array(TICK_MAX), born: new Float64Array(TICK_MAX), stack: new Uint8Array(TICK_MAX), own: new Uint8Array(TICK_MAX),
  live: new Uint8Array(TICK_MAX), n: 0, head: 0,
  fx: new Float64Array(TICK_MAX).fill(-1e9), fxX: new Float32Array(TICK_MAX), fxY: new Float32Array(TICK_MAX), fxR: new Float32Array(TICK_MAX), fxHead: 0,   // はじけた絵 (描画)
};
// 船 c の時限砲 e の弾が、ブロック i ((x, y) は当たった所) に当たった (game/gun.js の shotHit から。入港中は呼ばない)
function tickStick(c, e, i, x, y, dmg, now){
  if (i < 0) return;
  const T = ticks, mx = e.stackMax;
  for (let k = 0; k < TICK_MAX; k++){
    if (!T.live[k] || T.own[k] !== c.id) continue;
    const dx = T.x[k] - x, dy = T.y[k] - y;
    if (T.cell[k] !== i && dx * dx + dy * dy > TICK_NEAR * TICK_NEAR) continue;   // (同じブロックか、すぐ近くの時限弾に重ねる)
    if (T.stack[k] < mx){ T.stack[k]++; neonArm.stacks++; }
    T.dmg[k] = Math.max(T.dmg[k], dmg);
    return;
  }
  const k = T.head;
  T.head = (k + 1) % TICK_MAX;
  if (T.live[k]) tickBoom(k, now);   // (あふれた: 古い時限弾をすぐにはじけさせる)
  T.x[k] = x; T.y[k] = y; T.cell[k] = i; T.dmg[k] = dmg; T.stack[k] = 1; T.own[k] = c.id; T.born[k] = now;
  T.at[k] = now + weaponStat(e, "fuse") * 1000; T.live[k] = 1; T.n++;
  neonArm.ticks++;
}
// 時限弾 k がはじける
function tickBoom(k, now){
  const T = ticks, c = SHIPS[T.own[k]], e = EQUIPS.gun_tick, x = T.x[k], y = T.y[k];
  T.live[k] = 0; T.n--;
  const R = weaponStat(e, "boomR"), d = awkDmg(T.dmg[k], e.boom / 100 * T.stack[k]);
  const hit = awkBlast(c, e, x, y, R, d, now, -1);
  const f = T.fxHead; T.fxHead = (f + 1) % TICK_MAX;
  T.fx[f] = now; T.fxX[f] = x; T.fxY[f] = y; T.fxR[f] = R * (1 + 0.12 * (T.stack[k] - 1));
  neonArm.booms++;
  if (!c.id){ if (hit) hitPunch(x, y, 0.1 + 0.04 * T.stack[k]); }
  sfxAt("bomb/boom", x, y, c.id ? 0.35 : 0.6 + 0.08 * T.stack[k], 1.5 - 0.08 * T.stack[k]);
  if (!state.fxLow && hit) spawnSparks(x, y, awkHitO.contactMat, now, Math.random() * 6.283);
  if (c.docked() || !c.live()) return;
  // 覚醒の追加効果
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A){   // 歯車の欠片
    const up = awkUp(x, y), dd = awkDmg(T.dmg[k], A.mul);
    for (let q = 0; q < A.n; q++) awkShotAdd(c, e, x, y, up + (q - (A.n - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.3, A.speed, A.range, A.r, dd, 1, AWK_FX.cog, true, AWK_END.blast, A.endR, dd, AWK_FX.cogpop);
    awkCount(e, 1);
  }
  if (B){   // 二度刻み
    awkLaterAdd(c, e, x, y, R * B.rk, awkDmg(d, B.mul), B.sec, AWK_FX.tock);
    awkCount(e, 2);
  }
}
// 毎フレーム: 時間の来た時限弾をはじけさせる・大時計の鐘
function ticksStep(now){
  const T = ticks;
  if (!T.n) return;
  for (let k = 0; k < TICK_MAX; k++) if (T.live[k] && now >= T.at[k]) tickBoom(k, now);
}
// 時限砲を撃った (game/gun.js の gunStep から。前にブロックがあるときだけ): 大時計の鐘
function tickBell(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.bell] || c.docked()) return;
  const T = ticks;
  let n = 0;
  for (let k = 0; k < TICK_MAX; k++){
    if (!T.live[k] || T.own[k] !== c.id) continue;
    awkBlast(c, e, T.x[k], T.y[k], weaponStat(e, "boomR") * C.rk, awkDmg(T.dmg[k], C.mul * T.stack[k]), now, AWK_FX.bell, 520);
    n++;
  }
  if (!n) return;
  q[NQ.bell] = now + C.cd * 1000;
  neonArm.bells++;
  sfxAt("bomb/boom", c.body.x, c.body.y, c.id ? 0.45 : 0.8, 0.6);
  awkCount(e, 3);
}

/* ---------- ステンドグラス砲 ---------- */
const shards = {
  x: new Float32Array(SHARD_MAX), y: new Float32Array(SHARD_MAX), vx: new Float32Array(SHARD_MAX), vy: new Float32Array(SHARD_MAX),
  left: new Float32Array(SHARD_MAX), dmg: new Int32Array(SHARD_MAX), own: new Uint8Array(SHARD_MAX), gen: new Uint8Array(SHARD_MAX),
  hue: new Uint8Array(SHARD_MAX), skip: new Int32Array(SHARD_MAX), live: new Uint8Array(SHARD_MAX), n: 0, head: 0,
};
// かけらを 1 枚足す (skip = 当てないブロック = 砕けた所)
function shardAdd(c, x, y, a, range, dmg, gen, skip){
  const S = shards, i = S.head;
  S.head = (i + 1) % SHARD_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * SHARD_SPEED; S.vy[i] = Math.sin(a) * SHARD_SPEED; S.left[i] = range; S.dmg[i] = dmg;
  S.own[i] = c.id; S.gen[i] = gen; S.hue[i] = (Math.random() * 4) | 0; S.skip[i] = skip; S.live[i] = 1;
  neonArm.shards++;
}
// 船 c のステンドグラス砲 e の弾が、ブロック i ((x, y) は当たった所・a は弾の向き) に当たって砕けた (game/gun.js の shotHit から。入港中は呼ばない)
function shardBurst(c, e, i, x, y, a, dmg, now){
  if (i < 0) return;
  const n = Math.round(weaponStat(e, "shard")), d = awkDmg(dmg, e.shardPct / 100);
  for (let k = 0; k < n; k++) shardAdd(c, x, y, a + (n > 1 ? (k / (n - 1) - 0.5) * 2 * SHARD_FAN : 0) + (Math.random() - 0.5) * 0.2, e.shardRange, d, 0, i);
}
// かけら s がブロックに入った: 当てて消える (二度割れなら、もう 1 度割れる)
function shardHit(s, gx, gy, now){
  const S = shards, c = SHIPS[S.own[s]], e = EQUIPS.gun_glass, x = S.x[s], y = S.y[s], n = c.live() ? 1 : 0;
  S.live[s] = 0; S.n--;
  hitOwn = S.own[s];
  const hit = cutCircle(x, y, SHARD_R, n, S.dmg[s], now, awkHitO, x, y, e) && n > 0;
  hitOwn = 0;
  if (!hit) return;
  c.work(); neonArm.shardHits++;
  if (!state.fxLow && Math.random() < 0.15) spawnSparks(x, y, awkHitO.contactMat, now, Math.atan2(-S.vy[s], -S.vx[s]));
  const A = S.gen[s] === 0 && !c.docked() ? awkOf(e, 1) : null;
  if (A){   // 二度割れ
    const a = Math.atan2(S.vy[s], S.vx[s]);
    for (let k = 0; k < A.n; k++) shardAdd(c, x, y, a + (A.n > 1 ? (k / (A.n - 1) - 0.5) * 2 * SHARD_FAN : 0), e.shardRange * A.rk, S.dmg[s], 1, gy * D + gx);
    awkCount(e, 1);
  }
}
function shardsStep(dt, now){
  const S = shards;
  if (!S.n) return;
  for (let s = 0; s < SHARD_MAX; s++){
    if (!S.live[s]) continue;
    const dist = SHARD_SPEED * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = S.vx[s] * dt / steps, sy = S.vy[s] * dt / steps, sl = dist / steps;
    for (let k = 0; k < steps; k++){
      S.x[s] += sx; S.y[s] += sy; S.left[s] -= sl;
      const gx = w2g(S.x[s]), gy = w2g(S.y[s]);
      if (blockAlive(gx, gy) && gy * D + gx !== S.skip[s]){ shardHit(s, gx, gy, now); break; }
      if (S.left[s] <= 0){ S.live[s] = 0; S.n--; break; }
    }
  }
}
// ステンドグラス砲を撃った (game/gun.js の gunStep から): バラ窓・大聖堂の光
function glassFire(c, e, now){
  if (c.docked()) return;
  const B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk, a = c.body.angle, dmg = weaponDmg(e);
  if (B && now >= q[NQ.rose]){
    q[NQ.rose] = now + B.cd * 1000;
    const o = awkAt(c, B.ahead, 0);
    awkZoneAdd(c, e, o.x, o.y, B.r, B.sec, B.hz, awkDmg(dmg, B.mul), AWK_FX.rose, 0, 0, 0);
    awkCount(e, 2);
  }
  if (C && now >= q[NQ.nave]){
    q[NQ.nave] = now + C.cd * 1000;
    const o = awkAt(c, 14, 0);
    for (let k = 0; k < C.n; k++) awkShotAdd(c, e, o.x, o.y, a + (k / (C.n - 1) - 0.5) * 0.9, C.speed, C.range, C.r, awkDmg(dmg, C.mul), C.pierce, AWK_FX.nave, false, AWK_END.none, 0, 0, AWK_FX.rosehit);
    sfxAt("gun/prism", o.x, o.y, c.id ? 0.45 : 0.85, 0.7);
    awkCount(e, 3);
  }
}

/* ---------- まとめ ---------- */
// 飛び道具を撃った (game/gun.js の gunStep から。前にブロックがあるときだけ)
function neonGunFire(c, e, now){
  if (e.key === "gun_tick") tickBell(c, e, now);
  else if (e.key === "gun_glass") glassFire(c, e, now);
}
// 弾が当たった (game/gun.js の shotHit から。当たって耐久が残っているときだけ)
function neonShotHit(c, e, i, x, y, a, dmg, now){
  if (c.docked()) return;
  if (e.fuse) tickStick(c, e, i, x, y, dmg, now);
  else if (e.shard) shardBurst(c, e, i, x, y, a, dmg, now);
}
// 全部消す (game/gun.js の shotsClear から)
function neonArmsClear(){
  ticks.live.fill(0); ticks.n = 0; ticks.fx.fill(-1e9);
  shards.live.fill(0); shards.n = 0;
}
// 毎フレーム (game/loop.js)
function updateNeonArms(dt, now){
  ticksStep(now);
  shardsStep(dt, now);
}
