"use strict";
/* =========================================================
   game/bomb.js - ボム (機体の後ろ、2つのエンジンの間の台から、定期的にボムをまく)

   - 1秒に hz 回、エンジンの間のスロットから後ろへボムを投げる (EQUIPS の throwV。少し横にばらける)。宇宙基地の中と、耐久が尽きている間はまかない
     1回に投げる数は count。覚醒するごとに 1 つ増える (weaponStat(e, "count"))。増えた分は横に広げてまく
   - ボムは惑星の中心へ向かう重力で落ち (飛び散る素材と同じ DROP_GRAV)、ブロックに当たるとそこで止まる
   - 投げてから fuse 秒 (ブロックに当たったら BOMB_STUCK_FUSE 秒) で爆発し、半径 radius に触れたブロック全部に威力を1回当てる
     ダメージは整数 (max(1, 威力 − 装甲))。ドリルと同じ cutCircle を使う (game/drill.js)
   - ブロックに当てた爆発は、しばらく「掘っている」にする (markWork。耐久の減る速さはドリルと合わせて ENERGY_WORK のまま。
     いくつまいても・強化しても速さは変わらない: data/ship.js)。何にも当たらなかった爆発は耐久を使わない
   - 自機とサブ機 (game/sub.js) のどちらも投げる。投げる間隔 (cd・reload) は船ごと (自機は bomb、サブ機は c.bombW)。
     飛んでいるボムは同じ並びに入れ、投げた船 (own)・威力・半径を覚えておく (付け替えても、投げたものはそのまま爆発する)
   ボムは型付き配列に入れて使い回す (BOMB_MAX 個まで。毎フレーム配列やオブジェクトを作らない)
   描画は render/art.js の EQUIP_ART.bomb_mud (背中の台と、飛んでいるボム・爆発の泥しぶき)
   ========================================================= */

const BOMB_MAX = 32;          // 同時に飛んでいるボムの数 (覚醒 10 で 1 回に 11 個投げる)
const BOMB_R = 2.6;           // ボムの半径 (ブロックに当たる判定。ワールド単位 = 絵の BOMB_BALL_R × SHIP_SCALE)
const BOMB_STUCK_FUSE = 0.18; // ブロックに当たってから爆発するまでの秒
const BOOM_MAX = 24;          // 爆発の泥しぶき (描画用のリング)
const BOOM_MS = 420;          // 泥しぶきが消えるまで
const bomb = {
  cd: 0,                      // 自機が次に投げるまでの秒 (サブ機は c.bombW)
  reload: 1,                  // 自機の背中の台のボムが戻った割合 (0〜1。描画用)
  x: new Float32Array(BOMB_MAX), y: new Float32Array(BOMB_MAX),
  vx: new Float32Array(BOMB_MAX), vy: new Float32Array(BOMB_MAX),
  t: new Float32Array(BOMB_MAX),       // 投げてからの秒
  fuse: new Float32Array(BOMB_MAX),    // この秒で爆発する
  rot: new Float32Array(BOMB_MAX),     // 回りながら飛ぶ (描画用)
  st: new Uint8Array(BOMB_MAX),        // 0 = 空き / 1 = 飛んでいる / 2 = ブロックに当たって止まった
  own: new Uint8Array(BOMB_MAX),       // 投げた船 (SHIPS の番号: 0 = 自機 / 1 = サブ機)
  dmg: new Int32Array(BOMB_MAX), rad: new Float32Array(BOMB_MAX),   // 投げたときの威力と爆発の半径
  n: 0,                                // 飛んでいる数
  boomX: new Float32Array(BOOM_MAX), boomY: new Float32Array(BOOM_MAX), boomR: new Float32Array(BOOM_MAX), boomAt: new Float64Array(BOOM_MAX).fill(-1e9), boomHead: 0,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点 (使わない)
  total: 0,                            // 爆発した数 (点検用)
};
const BOMB_POP = { kind: "bomb" };   // 与ダメージの数字の色 (投げたあとで外しても、ボムの色で出す)
const bombSolidAt = (x, y) => blockAlive(w2g(x), w2g(y));

function bombsClear(){ bomb.st.fill(0); bomb.n = 0; }

// 船 c のエンジンの間のスロットから1つ投げる。k / of = 1 回に投げる中の何個目か (横に広げる)
function bombThrow(c, e, k, of){
  let i = 0;
  while (i < BOMB_MAX && bomb.st[i]) i++;
  if (i === BOMB_MAX) return;
  const b = c.body, a = b.angle, ca = Math.cos(a), sa = Math.sin(a), s = SLOTS.bomb;
  const side = of > 1 ? (k / (of - 1) - 0.5) * Math.min(6, 2.2 + 0.4 * of) + (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 2, v = e.throwV * (of > 1 ? 0.85 + 0.3 * Math.random() : 1);   // 数が多いほど広く
  const fx = s.x * SHIP_SCALE, fy = s.y * SHIP_SCALE;   // スロットは機体アートの座標
  bomb.x[i] = b.x + ca * fx - sa * fy; bomb.y[i] = b.y + sa * fx + ca * fy;
  bomb.vx[i] = -ca * v - sa * side * 45 + b.vx * 0.3;
  bomb.vy[i] = -sa * v + ca * side * 45 + b.vy * 0.3;
  bomb.t[i] = 0; bomb.fuse[i] = e.fuse; bomb.rot[i] = Math.random() * 6; bomb.st[i] = 1;
  bomb.own[i] = c.id; bomb.dmg[i] = weaponDmg(e); bomb.rad[i] = e.radius;
  bomb.n++;
  c.bombW.reload = 0;
  if (!k) sfxAt("bomb/throw", bomb.x[i], bomb.y[i], c.id ? 0.6 : 1);
}

// 爆発: 半径に触れたブロック全部に威力を1回。当たったら、投げた船を「掘っている」にする
function bombBoom(i, now){
  const x = bomb.x[i], y = bomb.y[i], c = SHIPS[bomb.own[i]];
  bomb.st[i] = 0; bomb.n--; bomb.total++;
  const n = c.live() ? 1 : 0;
  const hit = cutCircle(x, y, bomb.rad[i], n, bomb.dmg[i], now, bomb, x, y, BOMB_POP);
  if (hit && n > 0) c.work();
  const k = bomb.boomHead; bomb.boomHead = (k + 1) % BOOM_MAX;
  bomb.boomX[k] = x; bomb.boomY[k] = y; bomb.boomR[k] = bomb.rad[i]; bomb.boomAt[k] = now;
  if (hit && !state.fxLow) for (let s = 0; s < 3; s++) spawnSparks(x, y, bomb.contactMat, now, Math.random() * Math.PI * 2);
  sfxAt("bomb/boom", x, y, (hit ? 1 : 0.6) * (c.id ? 0.6 : 1));
}

// 船 c が投げる: 宇宙基地の中・耐久切れ (救難の間も) ではまかない
function bombThrowStep(c, dt){
  const e = equipOf(c.eq(), "bomb"), w = c.bombW;
  if (!e || e.kind !== "bomb"){ w.cd = 0; w.reload = 1; return; }
  w.reload = Math.min(1, w.reload + dt * e.hz * 1.6);
  w.cd -= dt;
  if (w.cd > 0) return;
  if (!c.docked() && c.live()){
    w.cd = 1 / e.hz;
    const n = weaponStat(e, "count");
    for (let k = 0; k < n; k++) bombThrow(c, e, k, n);
  }
  else w.cd = 0.1;
}

function updateBomb(dt, now){
  for (let s = 0; s < SHIPS.length; s++) if (SHIPS[s].active()) bombThrowStep(SHIPS[s], dt);
  if (!bomb.n) return;
  // 飛ぶ: 惑星の中心へ落ち、ブロックに当たったら止まる
  const kd = Math.exp(-0.6 * dt);
  for (let i = 0; i < BOMB_MAX; i++){
    const st = bomb.st[i];
    if (!st) continue;
    bomb.t[i] += dt;
    if (st === 1){
      let x = bomb.x[i], y = bomb.y[i], vx = bomb.vx[i], vy = bomb.vy[i];
      const len = Math.hypot(x, y) || 1;
      vx = (vx - x / len * DROP_GRAV * dt) * kd; vy = (vy - y / len * DROP_GRAV * dt) * kd;
      x += vx * dt; y += vy * dt;
      bomb.x[i] = x; bomb.y[i] = y; bomb.vx[i] = vx; bomb.vy[i] = vy;
      bomb.rot[i] += dt * 7;
      if (bombSolidAt(x + (vx > 0 ? BOMB_R : -BOMB_R), y) || bombSolidAt(x, y + (vy > 0 ? BOMB_R : -BOMB_R)) || bombSolidAt(x, y)){
        bomb.st[i] = 2;
        bomb.fuse[i] = Math.min(bomb.fuse[i], bomb.t[i] + BOMB_STUCK_FUSE);
      } else if (x * x + y * y > WORLD_R * WORLD_R){ bomb.st[i] = 0; bomb.n--; continue; }
    }
    if (bomb.t[i] >= bomb.fuse[i]) bombBoom(i, now);
  }
}
