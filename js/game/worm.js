"use strict";
/* =========================================================
   game/worm.js - ワームボット (ボット。腐葉土) (ユーザーの指示で足した装備。game/bot.js の updateOneBot から)

   - 持ち主から range 以内で空気に面していて、威力が装甲 + 地圧に届くブロックを狙い (botFindTarget)、体をくねらせて突っ込む。ブロックは通り抜ける (中では遅くなる)
   - 頭 (番号 0) のあとを、体の節が WORM_GAP ずつあけてついて行く (ひもと同じ: 前の節との距離を保つだけ)
   - 1 秒に hz 回、頭と節のそれぞれが、自分のいるブロックに max(1, 威力 − 装甲) を 1 回 (かみつく)。節が多い (覚醒) ほど、いっぺんにたくさん掘る
   - ボットなので耐久は使わない (markWork しない)。耐久が尽きたら (救難の間) 狙わずに持ち主のまわりを回る
   - 持ち主が宇宙基地に入港している間は、共鳴があれば大水晶へ突っ込み、中にいる頭と節がかじる (ユーザーの指示。game/crystal.js の shipAtCrystal)
   - 突き抜けたら、少し先まで進んでから向き直る (くねる弧になる)
   体の位置はボット b の wx・wy (型付き配列。botMake が作る)。描画は render/art-nature.js の EQUIP_ART.bot_worm.drawBot
   ========================================================= */

const WORM_GAP = 6.4;        // 節の間隔 (ワールド単位)
const WORM_TURN = 5.2;       // 1 秒に曲がる角度 (rad)
const WORM_ORBIT = 44;       // 狙うものが無いときに回る半径

function wormPlace(b, o){
  botPlace(b, o);
  b.wa = 0;
  for (let k = 0; k <= WORM_MAX; k++){ b.wx[k] = b.x - k * WORM_GAP; b.wy[k] = b.y; }
}
function wormStep(b, c, e, o, live, dp, dt, now){
  const n = Math.min(WORM_MAX - 1, weaponStat(e, "segs")), dmg = weaponDmg(e), X = b.wx, Y = b.wy;
  if (!b.worm){ b.worm = true; wormPlace(b, o); }
  b.wn = n;
  // 大水晶 (ユーザーの指示: ボットも大水晶を攻撃する): 持ち主が宇宙基地に入港していて共鳴があれば、大水晶へ突っ込んでかじる (game/crystal.js)
  const cry = live && shipAtCrystal(c), aim = cry || b.target >= 0;
  // 狙い: 壊れた / 持ち主から離れすぎたら探し直す
  if (b.target >= 0){
    const i = b.target, ex = cellCX(i) - o.x, ey = cellCY(i) - o.y, lim = e.range * 1.25;
    if (!cellAlive(i) || ex * ex + ey * ey > lim * lim) b.target = -1;
  }
  if (!live || cry) b.target = -1;
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live && !cry){ b.seekT = 0.15; b.target = botFindTarget(b, o, e.range, dmg); }
  let gx, gy;
  if (cry){ gx = CRYSTAL_X + Math.cos(now / 700 + b.k * 2) * CRYSTAL_RX * 0.4; gy = CRYSTAL_Y + Math.sin(now / 700 + b.k * 2) * CRYSTAL_RY * 0.4; }   // (大水晶の中を突き抜けて、くねって戻る)
  else if (b.target >= 0){ gx = cellCX(b.target); gy = cellCY(b.target); }
  else {
    b.orbit = (b.orbit + dt * 1.6) % (Math.PI * 2);
    gx = o.x + Math.cos(b.orbit) * WORM_ORBIT; gy = o.y + Math.sin(b.orbit) * WORM_ORBIT * 0.8;
  }
  // 頭: 狙いへ曲がりながら進む。くねりは進む向きに足す。近すぎて曲がりきれないときは遅くなる
  const dx = gx - X[0], dy = gy - Y[0], d = Math.hypot(dx, dy), inB = blockAlive(w2g(X[0]), w2g(Y[0]));
  const da = wrapAng(Math.atan2(dy, dx) - b.wa), lim = WORM_TURN * dt * (aim ? 1 : 1.4);
  b.wa = wrapAng(b.wa + clamp(da, -lim, lim));
  b.dig += ((inB ? 1 : 0) - b.dig) * Math.min(1, dt * 8);
  b.wph = (b.wph + dt * (9 + 5 * b.dig)) % (Math.PI * 2);
  let sp = e.speed * (inB ? 0.45 : 1) * (Math.abs(da) > 1.2 && d < 60 ? 0.6 : 1);
  if (!aim) sp = Math.min(e.speed, 60 + d * 4);
  sp += Math.max(0, dp - e.range) * 5;   // 離れるほど速く追いかける
  const wa = b.wa + Math.sin(b.wph) * 0.5;
  X[0] += Math.cos(wa) * sp * dt; Y[0] += Math.sin(wa) * sp * dt;
  b.vx = Math.cos(wa) * sp; b.vy = Math.sin(wa) * sp;
  b.x = X[0]; b.y = Y[0];
  // 体: 前の節との距離を保つ (縮んだり伸びたりして、はうように)
  const gap = WORM_GAP * (1 + 0.1 * Math.sin(b.wph * 0.5));
  for (let k = 1; k <= WORM_MAX; k++){
    const ex = X[k] - X[k - 1], ey = Y[k] - Y[k - 1], l = Math.hypot(ex, ey) || 1;
    X[k] = X[k - 1] + ex / l * gap; Y[k] = Y[k - 1] + ey / l * gap;
  }
  // かみつく: 頭と節 n 個のそれぞれが、自分のいるブロックに
  const q = hitCount(b, e.hz, dt);
  awkWorm(b, c, e, live, now);   // 覚醒: 酸の唾・地響き (game/awake.js)
  let bit = false;
  if (live){
    for (let k = 0; k <= n; k++){
      if (cry && crystalTouch(X[k], Y[k], 2)){   // 大水晶の中の頭と節がかじる (共鳴が足りる回数だけ。音は大水晶の「キン」だけ)
        bit = true;
        if (q > 0 && fragReady() > 0){ crystalHit(X[k], Y[k], q, dmg, now, botCry, e); b.bites += q; if (!k && !state.fxLow) spawnSparks(X[0], Y[0], MAT_ID.crystal, now, b.wa + Math.PI); }
        continue;
      }
      const cx = w2g(X[k]), cy = w2g(Y[k]);
      if (!blockAlive(cx, cy)) continue;
      const i = cy * D + cx;
      if (cellAr(i) >= dmg) continue;   // 歯が立たないブロックはかじらない (通り抜けるだけ)
      bit = true;
      if (q <= 0) break;
      const m = ORIG[i];
      if (!k && !state.fxLow) spawnSparks(X[0], Y[0], m, now, b.wa + Math.PI);
      damageBlock(i, q * cellDmg(dmg, i), now, e);
      b.bites += q;
      if (!k && !c.id){ sfxAt("bot/munch", X[0], Y[0]); sndHit(2, m, X[0], Y[0], cellAlive(i) ? i : -1); }
    }
  }
  if (bit && live) awkWormBite(b, c, e, q, now);   // 覚醒: 竜の顎
  hitSpend(b, e.hz, q, bit);
}
