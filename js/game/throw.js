"use strict";
/* =========================================================
   game/throw.js - 投げるサブウェポン: コーラルブーメラン (珊瑚) と スノーボール (雪) (ユーザーの指示で足した武器)

   どちらも両翼から投げる。撃つ間隔・前に物があるかは game/gun.js の gunStep、投げるのが boomFire / snowFire (gunFire から)
   - ブーメラン (rang): 機首の向きへ reach まで、外側へふくらみながら減速して飛び (行き)、そのあと船へ戻る (帰り。船が動いても追いかける)。
     帰りは威力 backMul 倍。ブロックは突き抜ける (中では少し遅くなる)。1 秒に shot.tick 回、半径 radius に触れたブロック全部に威力を 1 回 (cutCircle)
   - 雪玉 (snowB): 惑星の中心へ落ち (DROP_GRAV)、ブロックに当たると転がる。はじめに投げた向き (惑星のまわりの右回り・左回り) へ転がり続け、
     1 秒に shot.tick 回、触れているブロック全部に当てる。当てるたびに大きくなり (startR → radius)、roll 秒たつと砕けて
     半径 × SNOW_BURST に 威力 × burstMul を 1 回当てる (砕けた雪は rang と同じ並びではなく、しぶきのリング snowB.puff)
   - 当たったら投げた船を「掘っている」にする (耐久の減る速さは変わらない: data/ship.js)。投げた船の耐久が尽きていたら当てない
   型付き配列のリング (あふれたら古いものを上書き)。毎フレーム何も作らない。描画は render/art-nature.js の drawThrows
   ========================================================= */

const RANG_MAX = 48;          // 同時に飛ぶブーメラン (5 機 × 左右 × 2〜3 組)
const RANG_OUT = 0.6;         // 行きの秒
const RANG_BACK = 460;        // 帰りの速さ (だんだん速くなる)
const RANG_BULGE = 0.12;      // 行きの横のふくらみ (reach に対する割合。翼の間かくの分は、飛びながらまんなかへ寄る)
const RANG_LIFE = 4;          // これより長く飛んでいたら消える
const SNOWB_MAX = 96;         // 同時に転がる雪玉
const SNOW_ROLL_V = 135;      // 転がる速さ (惑星の地面に沿って)
const SNOW_BURST = 1.7;       // 砕けたときの半径 ÷ 雪玉の半径
const SNOW_PUFF_MAX = 24, SNOW_PUFF_MS = 520;
const rang = {
  x: new Float32Array(RANG_MAX), y: new Float32Array(RANG_MAX), a: new Float32Array(RANG_MAX),
  side: new Int8Array(RANG_MAX), t: new Float32Array(RANG_MAX), reach: new Float32Array(RANG_MAX), r: new Float32Array(RANG_MAX),
  k: new Float32Array(RANG_MAX),        // 絵の大きさ (覚醒で大きくなる)
  dmg: new Int32Array(RANG_MAX), own: new Uint8Array(RANG_MAX), tick: new Float32Array(RANG_MAX), spin: new Float32Array(RANG_MAX),
  st: new Uint8Array(RANG_MAX),         // 0 = 空き / 1 = 行き / 2 = 帰り
  mini: new Uint8Array(RANG_MAX), pt: new Float32Array(RANG_MAX),   // 覚醒: 分裂した小さなブーメランか / 次に真珠を落とすまでの秒 (game/awake.js)
  n: 0, head: 0, sndAt: -1e9,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,
  thrown: 0, hits: 0, caught: 0,        // 点検用
};
const snowB = {
  x: new Float32Array(SNOWB_MAX), y: new Float32Array(SNOWB_MAX), vx: new Float32Array(SNOWB_MAX), vy: new Float32Array(SNOWB_MAX),
  r: new Float32Array(SNOWB_MAX), max: new Float32Array(SNOWB_MAX), left: new Float32Array(SNOWB_MAX), tick: new Float32Array(SNOWB_MAX), rot: new Float32Array(SNOWB_MAX),
  dir: new Int8Array(SNOWB_MAX),        // 惑星のまわりを転がる向き (+1 / −1)
  dmg: new Int32Array(SNOWB_MAX), own: new Uint8Array(SNOWB_MAX), st: new Uint8Array(SNOWB_MAX),
  kid: new Uint8Array(SNOWB_MAX),       // 覚醒の雪崩で転がり出た小さな雪玉 (砕けても、もう増えない: game/awake.js)
  n: 0, head: 0, sndAt: -1e9,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,
  puffX: new Float32Array(SNOW_PUFF_MAX), puffY: new Float32Array(SNOW_PUFF_MAX), puffR: new Float32Array(SNOW_PUFF_MAX), puffAt: new Float64Array(SNOW_PUFF_MAX).fill(-1e9), puffHead: 0,
  thrown: 0, hits: 0, bursts: 0, big: 0,   // 点検用 (big = いちばん大きくなった半径)
};
function throwsClear(){ rang.st.fill(0); rang.n = 0; snowB.st.fill(0); snowB.n = 0; }

/* ---------- ブーメラン ---------- */
function boomFire(c, e){
  const T = rang, r = weaponStat(e, "radius"), reach = weaponStat(e, "reach"), dmg = weaponDmg(e);
  for (let q = 0; q < e.muzzles.length; q++){
    const i = T.head, o = gunMuzzle(c, e.muzzles[q]);
    T.head = (i + 1) % RANG_MAX;
    if (!T.st[i]) T.n++;
    T.x[i] = o.x; T.y[i] = o.y; T.a[i] = c.body.angle; T.side[i] = e.muzzles[q][1] < 0 ? -1 : 1; T.t[i] = 0; T.reach[i] = reach; T.r[i] = r; T.k[i] = r / e.radius;
    T.dmg[i] = dmg; T.own[i] = c.id; T.tick[i] = 0.04; T.spin[i] = 0; T.st[i] = 1; T.mini[i] = 0; T.pt[i] = 0.1;
    T.thrown++;
  }
}
function rangStep(dt, now){
  const T = rang;
  if (!T.n) return;
  const e = EQUIPS.boom_coral;
  for (let i = 0; i < RANG_MAX; i++){
    if (!T.st[i]) continue;
    const c = SHIPS[T.own[i]], b = c.body, slow = blockAlive(w2g(T.x[i]), w2g(T.y[i])) ? 0.6 : 1;
    T.spin[i] += dt * 17 * T.side[i];
    if (T.st[i] === 1){
      const ca = Math.cos(T.a[i]), sa = Math.sin(T.a[i]), u = T.t[i] / RANG_OUT;
      const v = 2 * T.reach[i] / RANG_OUT * (1 - u) * slow;                                                    // 前へ (減速しながら)
      const w = (Math.PI * Math.cos(u * Math.PI) * T.reach[i] * RANG_BULGE - 11) / RANG_OUT * T.side[i];              // 横へ (ふくらんで、戻る)
      T.x[i] += (ca * v - sa * w) * dt; T.y[i] += (sa * v + ca * w) * dt;
      T.t[i] += dt;
      if (T.t[i] >= RANG_OUT){ T.st[i] = 2; awkRangApex(i, c, e, now); }   // 覚醒: 分裂・渦潮 (game/awake.js)
    } else {
      T.t[i] += dt;
      const dx = b.x - T.x[i], dy = b.y - T.y[i], d = Math.hypot(dx, dy), v = Math.min(1, (T.t[i] - RANG_OUT) * 2.2 + 0.15) * RANG_BACK * slow + Math.max(0, d - 300) * 3;
      if (d < 14 || T.t[i] > RANG_LIFE || !c.active()){ T.st[i] = 0; T.n--; if (d < 14 && !T.mini[i]) T.caught++; continue; }
      T.x[i] += dx / d * v * dt; T.y[i] += dy / d * v * dt;
    }
    awkRangFly(i, c, e, dt, now);   // 覚醒: 真珠
    T.tick[i] -= dt;
    if (T.tick[i] > 0) continue;
    T.tick[i] += 1 / e.shot.tick;
    const n = c.live() ? 1 : 0;
    hitOwn = T.own[i];   // 投げた船 (ヒットストップは自機だけ: game/hitstop.js)
    if (cutCircle(T.x[i], T.y[i], T.r[i], n, T.dmg[i] * (T.st[i] === 2 ? e.backMul : 1), now, T, T.x[i], T.y[i], e) && n){
      c.work(); T.hits++;
      if (!T.own[i] && now - T.sndAt > 100){ T.sndAt = now; sndHit(2, T.contactMat, T.contactX, T.contactY, T.contactI); }
      if (!state.fxLow && T.contactI >= 0) spawnSparks(T.contactX, T.contactY, T.contactMat, now, T.spin[i]);
    }
    hitOwn = 0;
  }
}

/* ---------- 雪玉 ---------- */
function snowFire(c, e){
  const S = snowB, b = c.body, dmg = weaponDmg(e), ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  for (let q = 0; q < e.muzzles.length; q++){
    const i = S.head, o = gunMuzzle(c, e.muzzles[q]), l = Math.hypot(o.x, o.y) || 1;
    S.head = (i + 1) % SNOWB_MAX;
    if (!S.st[i]) S.n++;
    S.x[i] = o.x; S.y[i] = o.y; S.vx[i] = ca * e.shot.speed + b.vx * 0.3; S.vy[i] = sa * e.shot.speed + b.vy * 0.3;
    // 惑星のまわりの向き: 機首が右回り・左回りのどちらを向いているか (まっすぐ下・上なら、左右の翼で分かれる)
    const tan = (-o.y * ca + o.x * sa) / l;
    S.dir[i] = Math.abs(tan) > 0.25 ? (tan > 0 ? 1 : -1) : (e.muzzles[q][1] < 0 ? -1 : 1);
    S.r[i] = e.startR; S.max[i] = weaponStat(e, "radius"); S.left[i] = weaponStat(e, "roll"); S.tick[i] = 0.05; S.rot[i] = Math.random() * 6;
    S.dmg[i] = dmg; S.own[i] = c.id; S.st[i] = 1; S.kid[i] = 0;
    S.thrown++;
  }
}
// 砕ける: まわりに威力 × burstMul を 1 回と、雪のしぶき
function snowBurst(i, now){
  const S = snowB, e = EQUIPS.gun_snow, c = SHIPS[S.own[i]], n = c.live() ? 1 : 0, R = S.r[i] * SNOW_BURST;
  S.st[i] = 0; S.n--; S.bursts++;
  hitOwn = S.own[i];
  if (cutCircle(S.x[i], S.y[i], R, n, S.dmg[i] * e.burstMul, now, S, S.x[i], S.y[i], e) && n){ c.work(); hitPunch(S.x[i], S.y[i], 0.3); }
  hitOwn = 0;
  const k = S.puffHead; S.puffHead = (k + 1) % SNOW_PUFF_MAX;
  S.puffX[k] = S.x[i]; S.puffY[k] = S.y[i]; S.puffR[k] = R; S.puffAt[k] = now;
  sfxAt("snow/burst", S.x[i], S.y[i], Math.min(1.2, 0.5 + S.r[i] / 20) * (S.own[i] ? 0.6 : 1));
  if (n) awkSnowBurst(i, c, e, now);   // 覚醒: つらら・雪崩 (game/awake.js)
}
function snowStep(dt, now){
  const S = snowB;
  if (!S.n) return;
  const e = EQUIPS.gun_snow, kd = Math.exp(-0.5 * dt);
  for (let i = 0; i < SNOWB_MAX; i++){
    if (!S.st[i]) continue;
    let x = S.x[i], y = S.y[i], vx = S.vx[i], vy = S.vy[i];
    const l = Math.hypot(x, y) || 1, ux = x / l, uy = y / l, R = Math.min(S.r[i], BS * 0.6), tx = -uy * S.dir[i], ty = ux * S.dir[i];
    vx = (vx - ux * DROP_GRAV * 1.2 * dt) * kd; vy = (vy - uy * DROP_GRAV * 1.2 * dt) * kd;
    const nx = x + vx * dt, sx = vx > 0 ? R : -R;
    let hit = false;
    if (dropSolidAt(nx + sx, y)){ vx *= -0.25; hit = true; } else x = nx;
    const ny = y + vy * dt, sy = vy > 0 ? R : -R;
    if (dropSolidAt(x, ny + sy)){ vy *= -0.25; hit = true; } else y = ny;
    if (hit){   // 地面の上: はじめの向きへ転がり続ける
      const v = vx * tx + vy * ty, add = (SNOW_ROLL_V - v) * Math.min(1, dt * 6);
      vx += tx * add; vy += ty * add;
    }
    S.x[i] = x; S.y[i] = y; S.vx[i] = vx; S.vy[i] = vy;
    S.rot[i] += (vx * tx + vy * ty) / Math.max(4, S.r[i]) * dt * S.dir[i];
    S.left[i] -= dt; S.tick[i] -= dt;
    if (S.tick[i] <= 0){
      S.tick[i] += 1 / e.shot.tick;
      const c = SHIPS[S.own[i]], n = c.live() ? 1 : 0;
      hitOwn = S.own[i];
      if (cutCircle(x, y, S.r[i] + 4, n, S.dmg[i], now, S, x - ux * R, y - uy * R, e) && n){
        c.work(); S.hits++;
        S.r[i] = Math.min(S.max[i], S.r[i] + (S.max[i] - e.startR) / 8);   // 8 回当てると最大
        if (S.r[i] > S.big) S.big = S.r[i];
        if (!S.own[i] && now - S.sndAt > 120){ S.sndAt = now; sndHit(2, S.contactMat, S.contactX, S.contactY, S.contactI); }
      }
      hitOwn = 0;
    }
    if (x * x + y * y > WORLD_R * WORLD_R){ S.st[i] = 0; S.n--; continue; }
    if (S.left[i] <= 0) snowBurst(i, now);
  }
}
// 自機とサブ機が投げたもの全部 (game/gun.js の updateGun から)
function updateThrows(dt, now){ rangStep(dt, now); snowStep(dt, now); }
