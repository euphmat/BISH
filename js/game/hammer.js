"use strict";
/* =========================================================
   game/hammer.js - 岩盤ハンマー (サブウェポン。岩盤。ユーザーの指示: ハンマーが機体のまわりを回る)

   - 両翼から伸びた鎖の先のハンマー count 個が、機体のまわり (半径 orbit) を回り続ける (覚醒で輪とハンマーが大きくなる)
   - ハンマー (半径 radius) に触れたブロックを、1 秒に hz 回たたく (cutCircle。前だけでなく、まわりの全部)。たたいている間は「掘っている」(c.work)
   - 当てると回る速さが落ち (重い手ごたえ)、自機なら低い「ゴン」が鳴る。離れるとまた速く回る
   - 船ごとの状態はリーフブレードと同じ入れ物 (c.blade: game/blade.js の bladeMake) を使う:
       on = たたいている / spin = 回る角度 / amp = 当たりの重さ (0〜1) / big = 大振りの残りの秒 / reach = いまの輪の倍率
   - 覚醒の追加効果 (data/equipment.js の AWK.hammer_bedrock):
       大振り (段 1) = cd 秒ごとに sec 秒、鎖を伸ばして輪を k 倍に
       流星落とし (段 2) = cd 秒ごとに、ハンマーの 1 つから岩盤を星の中心へ投げ落とす (awkShots。貫いて、最後に大きくはじける)
       星の環 (段 3) = 外側 (輪 × k) に n 個の小さな岩盤の星が逆向きに回り、触れたブロックに当てる
   ハンマーの位置は hammerAt で毎回計算する (何も作らない)。描画は render/art-deep.js の drawHammers
   ========================================================= */

const HAMMER_O = { x: 0, y: 0 };
const hammer = { hits: 0, swings: 0, stars: 0, sndAt: -1e9 };   // 点検用
// 船 c の k 番目 (n 個のうち) のハンマーの中心 (HAMMER_O に書く)。R = 輪の半径
function hammerAt(c, k, n, R){
  const a = c.blade.spin + k * 6.283 / n;
  HAMMER_O.x = c.body.x + Math.cos(a) * R; HAMMER_O.y = c.body.y + Math.sin(a) * R;
  return HAMMER_O;
}
// いまの輪の半径と、ハンマーの半径
const hammerR = (c, e) => weaponStat(e, "orbit") * c.blade.reach;
const hammerHead = e => weaponStat(e, "radius");

// 船 c の両翼のハンマー (game/blade.js の bladeStep から。e = 岩盤ハンマー)
function hammerStep(c, e, dt, now, sound){
  const w = c.blade, live = c.live(), dmg = weaponDmg(e), hz = weaponStat(e, "hz"), n0 = hitCount(w, hz, dt), n = live ? n0 : 0;
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  // 大振り: 鎖を伸ばしていく / 戻す
  if (A && now >= q[AWK_Q.swing]){ q[AWK_Q.swing] = now + A.cd * 1000; w.big = A.sec; hammer.swings++; awkCount(e, 1); awkFxAdd(AWK_FX.swing, c.body.x, c.body.y, hammerR(c, e) * A.k, now, 520, e); }
  w.big = Math.max(0, w.big - dt);
  const want = A && w.big > 0 ? A.k : 1;
  w.reach += (want - w.reach) * Math.min(1, dt * (want > w.reach ? 9 : 4));
  const R = hammerR(c, e), r = hammerHead(e), cnt = e.count;
  let on = false;
  for (let k = 0; k < cnt; k++){
    const o = hammerAt(c, k, cnt, R), hx = o.x, hy = o.y;
    if (cutCircle(hx, hy, r, n, dmg, now, w, c.body.x, c.body.y, e)) on = true;
  }
  // 星の環: 外側を逆向きに回る小さな岩盤の星
  if (C){
    const R2 = R * C.k, a0 = -w.spin * 1.6;
    for (let k = 0; k < C.n; k++){
      const a = a0 + k * 6.283 / C.n, sx = c.body.x + Math.cos(a) * R2, sy = c.body.y + Math.sin(a) * R2;
      if (cutCircle(sx, sy, C.r, n, awkDmg(dmg, C.mul), now, awkHitO, sx, sy, e) && n > 0){ on = true; hammer.stars++; awkCount(e, 3); }
    }
  }
  w.on = on && live;
  if (w.on){
    c.work(); w.hitN = n;
    if (n > 0){
      hammer.hits += n;
      w.amp = 1;
      if (sound && now - hammer.sndAt > 140){ hammer.sndAt = now; sfxAt("hammer/hit", w.contactX, w.contactY, 0.9); }
      if (!state.fxLow) spawnSparks(w.contactX, w.contactY, w.contactMat, now, Math.atan2(w.contactY - c.body.y, w.contactX - c.body.x));
      // 流星落とし: ハンマーの 1 つから、岩盤を星の中心へ投げ落とす
      if (B && now >= q[AWK_Q.meteor]){
        q[AWK_Q.meteor] = now + B.cd * 1000;
        for (let j = 0; j < B.n; j++){   // (覚醒ごとに投げ落とす数が増える: 別々のハンマーから)
          const o = hammerAt(c, Math.floor(j * cnt / B.n) % cnt, cnt, R), a = Math.atan2(-o.y, -o.x) + (j - (B.n - 1) / 2) * 0.22;
          awkShotAdd(c, e, o.x, o.y, a, B.speed, B.range, B.r, awkDmg(dmg, B.mul), B.pierce, AWK_FX.meteor, false, AWK_END.blast, B.endR, awkDmg(dmg, B.mul), AWK_FX.crater);
          if (!j) sfxAt("hammer/hit", o.x, o.y, c.id ? 0.4 : 0.8, 0.6);
        }
        awkCount(e, 2);
      }
    }
  }
  hitSpend(w, hz, n, w.on);
  // 回る: 当てると重く遅くなり、離れるとまた速く
  w.amp = Math.max(0, w.amp - dt * 2.2);
  w.spin = (w.spin + dt * e.spin * (1 - 0.55 * w.amp) * (1 + 0.1 * weaponAwake(e))) % 6.283;
}
