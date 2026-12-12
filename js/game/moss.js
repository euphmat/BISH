"use strict";
/* =========================================================
   game/moss.js - 苔の灯 (ボム。苔石。ユーザーの指示: 広く振りまくボム・地中のオアシス)

   - ボムとしてまき、はじける (game/bomb.js の bombBoom) と、苔の胞子を spread 個、まわりへ広く振りまく (mossScatter)
   - 胞子は星の中心へ落ちながら飛び、ブロックに付くと 半径 sporeR に 威力 × sporePct % を 1 回当てて、
     その手前に **苔の灯** (半径 mossR・mossSec 秒) がともる (patches のリング。あふれたら古いものから消える)
   - 苔の灯の中にいる船 (自機・サブ機。だれの灯でも) は、耐久が 1 秒に heal × その場所の深さの倍率 (energyMul) だけ回復する
     (深いほど早く減る分を、同じ割合で打ち消す)。宇宙基地の中・救難の間は回復しない。重なっていてもいちばん強い 1 つだけ
   - 覚醒の追加効果 (data/equipment.js の AWK.bomb_moss):
       苔の芽吹き (段 1) = 苔の灯が every 秒ごとに、となりの壁に新しい苔の灯を芽吹かせる (gen 代まで)
       光合成 (段 2) = 苔の灯の中にいる船の武器の威力 × pow (SHIP_POW。data/planet.js の cellDmg が読む)
       苔の楽園 (段 3) = ボムのはじけた所に大きな苔の灯 (半径 × rk・回復 × heal・長さ × sec)
   - 胞子と灯は型付き配列のリング。毎フレーム配列やオブジェクトを作らない。描画は render/art-deep.js の drawMoss
   ========================================================= */

const MOSS_FLY_MAX = 128, MOSS_MAX = 48;
const MOSS_POP = { kind: "moss" };   // 胞子の与ダメージの数字の色
const mossFly = {
  x: new Float32Array(MOSS_FLY_MAX), y: new Float32Array(MOSS_FLY_MAX), vx: new Float32Array(MOSS_FLY_MAX), vy: new Float32Array(MOSS_FLY_MAX),
  left: new Float32Array(MOSS_FLY_MAX), t: new Float32Array(MOSS_FLY_MAX), dmg: new Int32Array(MOSS_FLY_MAX), own: new Uint8Array(MOSS_FLY_MAX),
  tier: new Uint8Array(MOSS_FLY_MAX), lv: new Uint8Array(MOSS_FLY_MAX), st: new Uint8Array(MOSS_FLY_MAX), n: 0, head: 0,
};
// 苔の灯。heal = 1 秒に回復する耐久 (深さの倍率の前) / gen = 芽吹いた代 / bud = 次に芽吹くまでの秒 / tier = まいたボムの覚醒の段
const moss = {
  x: new Float32Array(MOSS_MAX), y: new Float32Array(MOSS_MAX), r: new Float32Array(MOSS_MAX), left: new Float32Array(MOSS_MAX), life: new Float32Array(MOSS_MAX),
  heal: new Float32Array(MOSS_MAX), bud: new Float32Array(MOSS_MAX), gen: new Uint8Array(MOSS_MAX), tier: new Uint8Array(MOSS_MAX), big: new Uint8Array(MOSS_MAX),
  n: 0, head: 0,
  // 船ごと (SHIPS の番号): いまいる苔の灯の番号 + 1 (0 = いない)・回復した量 (描画の光)
  inP: new Uint8Array(SHIP_ID_MAX), glow: new Float32Array(SHIP_ID_MAX),
  planted: 0, healed: 0, buds: 0, scattered: 0,   // 点検用
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,
};
function mossClear(){ mossFly.st.fill(0); mossFly.n = 0; moss.left.fill(0); moss.n = 0; moss.inP.fill(0); SHIP_POW.fill(1); }

// 苔の灯をともす
function mossPlant(x, y, r, sec, heal, gen, tier, big){
  const P = moss, i = P.head;
  P.head = (i + 1) % MOSS_MAX;
  if (P.left[i] <= 0) P.n++;
  P.x[i] = x; P.y[i] = y; P.r[i] = r; P.left[i] = P.life[i] = sec; P.heal[i] = heal; P.gen[i] = gen; P.tier[i] = tier; P.big[i] = big ? 1 : 0;
  const A = tier >= 1 ? awkNow(EQUIPS.bomb_moss, 1) : null;   // (覚醒ごとに早く・先の代まで芽吹く)
  P.bud[i] = A && gen < A.gen ? A.every * (0.7 + Math.random() * 0.6) : Infinity;
  P.planted++;
}

/* ボムがはじけた (game/bomb.js の bombBoom から): 胞子を spread 個、まわりへ振りまく。苔の楽園 (段 3) ならその場に大きな苔の灯 */
function mossScatter(x, y, own, e, dmg, tier){
  const F = mossFly, n = weaponStat(e, "spread"), up = Math.atan2(y, x), d = Math.max(1, Math.round(dmg * e.sporePct / 100));
  for (let k = 0; k < n; k++){
    const i = F.head;
    F.head = (i + 1) % MOSS_FLY_MAX;
    if (!F.st[i]) F.n++;
    const a = up + (k / n - 0.5) * 5.6 + (Math.random() - 0.5) * 0.5, v = 150 + Math.random() * 120;   // 空の側を中心に、ほぼぐるりと
    F.x[i] = x + Math.cos(a) * 4; F.y[i] = y + Math.sin(a) * 4; F.vx[i] = Math.cos(a) * v; F.vy[i] = Math.sin(a) * v;
    F.left[i] = e.sporeRange; F.t[i] = 0; F.dmg[i] = d; F.own[i] = own; F.tier[i] = tier; F.st[i] = 1;
  }
  moss.scattered += n;
  const C = tier >= 3 ? awkNow(e, 3) : null;
  if (C){ mossPlant(x - Math.cos(up) * 8, y - Math.sin(up) * 8, e.mossR * C.rk, e.mossSec * C.sec, e.heal * C.heal, 9, tier, true); awkCount(e, 3); }
}

// 芽吹く所を探す: (x, y) のまわり r の円の上で、空気だけれど壁に面している所 (8 方向を調べる)。見つかれば mossOut に書いて true
const mossOut = { x: 0, y: 0 };
function mossBudAt(x, y, r){
  const a0 = Math.random() * 6.283;
  for (let k = 0; k < 8; k++){
    const a = a0 + k * 0.785, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, gx = w2g(px), gy = w2g(py);
    if (blockAlive(gx, gy)) continue;
    if (blockAlive(gx + 1, gy) || blockAlive(gx - 1, gy) || blockAlive(gx, gy + 1) || blockAlive(gx, gy - 1)){ mossOut.x = px; mossOut.y = py; return true; }
  }
  return false;
}

// 船 c の耐久を v (端数あり) 回復する (自機は fillEnergy。サブ機は端数 s.fill。オプションは耐久を持たない = 自機の分で回復する)
function shipHeal(c, v){
  if (c.opt) return;
  if (!c.id){ const h0 = state.hp; fillEnergy(v); moss.healed += state.hp - h0; return; }
  const s = subs[c.id - 1], S = s.S;
  if (!S) return;
  s.fill += v;
  if (s.fill < 1) return;
  const k = Math.floor(s.fill);
  s.fill -= k;
  const h0 = S.hp;
  S.hp = Math.min(subMaxHp(), S.hp + k);
  moss.healed += S.hp - h0;
}

function updateMoss(dt, now){
  const F = mossFly, P = moss;
  // 胞子: 星の中心へ落ちながら飛び、ブロックに付いたら苔の灯をともす
  if (F.n) for (let i = 0; i < MOSS_FLY_MAX; i++){
    if (!F.st[i]) continue;
    F.t[i] += dt;
    let x = F.x[i], y = F.y[i], vx = F.vx[i], vy = F.vy[i];
    const l = Math.hypot(x, y) || 1, kd = Math.exp(-0.8 * dt);
    vx = (vx - x / l * DROP_GRAV * 0.6 * dt) * kd; vy = (vy - y / l * DROP_GRAV * 0.6 * dt) * kd;
    const nx = x + vx * dt, ny = y + vy * dt;
    F.left[i] -= Math.hypot(vx, vy) * dt;
    if (blockAlive(w2g(nx), w2g(ny)) || crystalTouch(nx, ny, 0)){
      F.st[i] = 0; F.n--;
      const c = SHIPS[F.own[i]], e = EQUIPS.bomb_moss, live = c.live() ? 1 : 0;
      hitOwn = F.own[i];
      if (cutCircle(nx, ny, e.sporeR, live, F.dmg[i], now, P, nx, ny, MOSS_POP) && live) c.work();
      hitOwn = 0;
      if (!insideBase(x, y)) mossPlant(x, y, e.mossR, e.mossSec, e.heal, 0, F.tier[i], false);
      continue;
    }
    F.x[i] = nx; F.y[i] = ny; F.vx[i] = vx; F.vy[i] = vy;
    if (F.left[i] <= 0 || F.t[i] > 6 || nx * nx + ny * ny > WORLD_R * WORLD_R){ F.st[i] = 0; F.n--; }
  }
  // 苔の灯: 時間がたつと消える。芽吹き (段 1)
  P.inP.fill(0); SHIP_POW.fill(1);
  if (!P.n) return;
  for (let i = 0; i < MOSS_MAX; i++){
    if (P.left[i] <= 0) continue;
    P.left[i] -= dt;
    if (P.left[i] <= 0){ P.n--; continue; }
    P.bud[i] -= dt;
    if (P.bud[i] <= 0){
      const A = awkNow(EQUIPS.bomb_moss, 1);
      P.bud[i] = A.every;
      if (P.gen[i] < A.gen && mossBudAt(P.x[i], P.y[i], P.r[i] * 1.2)){
        mossPlant(mossOut.x, mossOut.y, P.r[i] * 0.85, P.life[i] * 0.7, P.heal[i], P.gen[i] + 1, P.tier[i], false);
        awkFxAdd(AWK_FX.sprout, mossOut.x, mossOut.y, P.r[i] * 0.5, now, 500, EQUIPS.bomb_moss);
        P.buds++;
        awkCount(EQUIPS.bomb_moss, 1);
      }
    }
  }
  // 船ごとに、いまいる苔の灯 (いちばん回復が多いもの) で回復する
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s];
    if (!c.active() || c.docked()) continue;
    const b = c.body;
    let best = -1, bh = 0;
    for (let i = 0; i < MOSS_MAX; i++){
      if (P.left[i] <= 0) continue;
      const dx = b.x - P.x[i], dy = b.y - P.y[i];
      if (dx * dx + dy * dy > P.r[i] * P.r[i] || P.heal[i] <= bh) continue;
      best = i; bh = P.heal[i];
    }
    if (best < 0){ moss.glow[s] = Math.max(0, moss.glow[s] - dt * 2); continue; }
    P.inP[s] = best + 1;
    moss.glow[s] = Math.min(1, moss.glow[s] + dt * 3);
    if (P.tier[best] >= 2){ SHIP_POW[s] = awkNow(EQUIPS.bomb_moss, 2).pow; awk.fired[EQUIPS.bomb_moss.awkI * 3 + 1]++; }   // 光合成
    if (c.live()) shipHeal(c, bh * energyMul(b.x, b.y) * dt);   // (耐久が尽きた船・救難の間は回復しない)
  }
}
