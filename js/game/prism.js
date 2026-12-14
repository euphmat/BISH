"use strict";
/* =========================================================
   game/prism.js - プリズム砲 (メインウェポン。水晶。ユーザーの指示: 光が跳ね回る)

   - 機首の水晶から光線を 10 本扇に撃つ (ユーザーの指示: 発射本数は 10 本以上) (prismFire。撃つ間隔・前に物があるかは game/gun.js の gunStep)。弾は飛ばず、その場で当たる
   - 光線はブロックに当たると、そのブロックに 1 回当てて **跳ね返る** (当たった面で向きを返す。角は斜めに返す)。
     跳ね返るのは bounce 回まで (1 本の光線で bounce + 1 個に当たる。覚醒で増える)。光線の長さは shot.range + 跳ねた数 × PRISM_LEG まで
     大水晶に当たったら止まる。跳ねるたびに虹の色が変わる (描画は render/art-deep.js の drawPrisms)
   - 覚醒の追加効果 (data/equipment.js の AWK.ray_prism):
       虹の欠片 (段 1) = 跳ね返った所で虹のかけらがはじける (awkBlast)
       残光 (段 2) = 跳ね返った所に光がしばらく残り、触れたブロックに当て続ける (awkZone)
       ミラーボール (段 3) = cd 秒ごとに光線の先に回る水晶の玉。n 本の光をまわりへ放ち、光の先のブロックに当てる (mirrors のリング)
   - 光線の折れ線は船ごとの c.guns.nose (pX・pY・pNs・pAt。game/gun.js の gunMake) に 10 本ぶん書く
   毎フレーム配列やオブジェクトを作らない
   ========================================================= */

const PRISM_STEP = BS * 0.2;   // 光線の上を調べる間隔 (ブロック 24 を飛ばさない)
const PRISM_LEG = 70;          // 跳ねるごとに伸びる光線の長さ
const PRISM_MS = 200;          // 光線の絵が消えるまで
const prism = { fired: 0, hits: 0, bounces: 0, sndAt: -1e9, contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };   // (点検用の数と、crystalHit が書く接点)

// 折れ線に点を足す (beam = 光線の番号。あふれたら最後の点を書き換える)
function prismPt(g, beam, x, y){
  const k = Math.min(g.pNs[beam], PRISM_PTS - 1), o = beam * PRISM_PTS + k;
  g.pX[o] = x; g.pY[o] = y; g.pNs[beam] = k + 1;
}

/* 船 c の光線を count 本 (10 本) 扇に撃つ (gunFire から)。覚醒の追加効果は、10 本で増えすぎて重くならないよう
   1 回の発射で 虹の欠片は 8 か所・残光は B.max か所・火花は 3 か所まで */
function prismFire(c, e, now){
  const b = c.body, g = c.guns.nose, o = gunMuzzle(c, e.muzzles[0]), dmg = weaponDmg(e), P = prism, live = c.live();
  const bounce = weaponStat(e, "bounce"), beams = Math.min(PRISM_BEAMS, weaponStat(e, "count")), A = awkOf(e, 1), B = awkOf(e, 2);
  let hits = 0, glow = 0, shards = 0, sparks = 0, lastI = -1, endX = o.x, endY = o.y, endDx = Math.cos(b.angle), endDy = Math.sin(b.angle);
  g.pNs.fill(0); g.pAt = now;
  const ho = hitOwn;
  hitOwn = c.id;
  for (let beam = 0; beam < beams; beam++){
    const a = b.angle + (beam - (beams - 1) / 2) * e.shot.spread;
    let dx = Math.cos(a), dy = Math.sin(a), x = o.x, y = o.y, left = bounce + 1, dist = e.shot.range + bounce * PRISM_LEG;
    prismPt(g, beam, x, y);
    while (dist > 0 && left > 0){
      const nx = x + dx * PRISM_STEP, ny = y + dy * PRISM_STEP;
      dist -= PRISM_STEP;
      if (crystalTouch(nx, ny, 0)){ crystalHit(nx, ny, live ? 1 : 0, dmg, now, P, e); x = nx; y = ny; hits++; break; }
      const gx = w2g(nx), gy = w2g(ny);
      if (!blockAlive(gx, gy)){ x = nx; y = ny; continue; }
      // 当てる
      const i = gy * D + gx, m = ORIG[i];
      left--; hits++; P.hits++; lastI = i;
      if (live){
        damageBlock(i, cellDmg(dmg, i), now, e);
        if (!state.fxLow && sparks < 3){ sparks++; spawnSparks(x, y, m, now, Math.atan2(-dy, -dx)); }
        if (hits === 1 && !c.id && now - P.sndAt > 110){ P.sndAt = now; sndHit(2, m, x, y, i); }
      }
      // 跳ね返る: 入った面で向きを返す (前のセルとの差。斜めに入ったら、ふさがっている方の面)
      const pgx = w2g(x), pgy = w2g(y);
      if (pgx !== gx && pgy !== gy){
        const sx = blockAlive(gx, pgy), sy = blockAlive(pgx, gy);
        if (sx && !sy) dx = -dx; else if (sy && !sx) dy = -dy; else { dx = -dx; dy = -dy; }
      } else if (pgx !== gx) dx = -dx;
      else dy = -dy;
      if (left > 0){
        prismPt(g, beam, x, y);
        P.bounces++;
        if (live && A && shards < 8){ shards++; awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, shards & 1 ? AWK_FX.prism : -1, 300); awkCount(e, 1); }
        if (live && B && glow < B.max){ glow++; awkZoneAdd(c, e, x, y, B.r, B.sec, B.hz, awkDmg(dmg, B.mul), AWK_FX.afterglow, 0, 0, 0); awkCount(e, 2); }
      }
    }
    prismPt(g, beam, x, y);
    P.fired++;
    if (beam === (beams >> 1)){ endX = x; endY = y; endDx = dx; endDy = dy; }   // まんなかの光線の先 (ミラーボールの出る所)
  }
  hitOwn = ho;
  if (hits && live){
    c.work();
    gemNoseHit(c, e, dmg, now, endX, endY, lastI);   // 宝石 (機首の光線が当たった: game/gem.js)
    const C = awkOf(e, 3);
    if (C && now >= c.awk[AWK_Q.mirror]){ c.awk[AWK_Q.mirror] = now + C.cd * 1000; mirrorAdd(c, e, endX - endDx * 6, endY - endDy * 6, C, dmg, now); }
  }
}

/* ---------- ミラーボール (覚醒の段 3) ----------
   回る水晶の玉。1 秒に hz 回、n 本の光をまわりへ放ち、それぞれ len までの最初のブロックに当てる。光の先は描画のために覚えておく */
const MIRROR_MAX = 8, MIRROR_RAYS = 6;
const mirrors = {
  x: new Float32Array(MIRROR_MAX), y: new Float32Array(MIRROR_MAX), ang: new Float32Array(MIRROR_MAX), left: new Float32Array(MIRROR_MAX), life: new Float32Array(MIRROR_MAX),
  tick: new Float32Array(MIRROR_MAX), hz: new Float32Array(MIRROR_MAX), len: new Float32Array(MIRROR_MAX), dmg: new Int32Array(MIRROR_MAX), own: new Uint8Array(MIRROR_MAX), nr: new Uint8Array(MIRROR_MAX),
  ex: new Float32Array(MIRROR_MAX * MIRROR_RAYS), ey: new Float32Array(MIRROR_MAX * MIRROR_RAYS), n: 0, head: 0, total: 0,
};
function mirrorAdd(c, e, x, y, C, dmg, now){
  const M = mirrors, i = M.head;
  M.head = (i + 1) % MIRROR_MAX;
  if (M.left[i] <= 0) M.n++;
  M.x[i] = x; M.y[i] = y; M.ang[i] = Math.random() * 6.283; M.left[i] = M.life[i] = C.sec; M.tick[i] = 0.05; M.hz[i] = C.hz; M.len[i] = C.len;
  M.dmg[i] = awkDmg(dmg, C.mul); M.own[i] = c.id; M.nr[i] = Math.min(MIRROR_RAYS, C.n);
  for (let k = 0; k < MIRROR_RAYS; k++){ M.ex[i * MIRROR_RAYS + k] = x; M.ey[i * MIRROR_RAYS + k] = y; }
  M.total++;
  awkCount(e, 3);
  sfxAt("gun/prism", x, y, c.id ? 0.4 : 0.8, 0.7);
}
function mirrorsClear(){ mirrors.left.fill(0); mirrors.n = 0; }
function updateMirrors(dt, now){
  const M = mirrors;
  if (!M.n) return;
  for (let i = 0; i < MIRROR_MAX; i++){
    if (M.left[i] <= 0) continue;
    M.left[i] -= dt; M.tick[i] -= dt;
    M.ang[i] += dt * 2.2;
    const c = SHIPS[M.own[i]], fire = M.tick[i] <= 0, live = c.live(), ho = hitOwn;
    if (fire) M.tick[i] += 1 / M.hz[i];
    hitOwn = M.own[i];
    for (let k = 0; k < M.nr[i]; k++){
      const a = M.ang[i] + k * 6.283 / M.nr[i], ca = Math.cos(a), sa = Math.sin(a);
      let px = M.x[i], py = M.y[i];
      for (let d = PRISM_STEP; d <= M.len[i]; d += PRISM_STEP){
        px = M.x[i] + ca * d; py = M.y[i] + sa * d;
        const gx = w2g(px), gy = w2g(py);
        if (!blockAlive(gx, gy)) continue;
        if (fire && live){ const j = gy * D + gx; damageBlock(j, cellDmg(M.dmg[i], j), now, EQUIPS.ray_prism); c.work(); }
        break;
      }
      M.ex[i * MIRROR_RAYS + k] = px; M.ey[i * MIRROR_RAYS + k] = py;
    }
    hitOwn = ho;
    if (M.left[i] <= 0) M.n--;
  }
}
