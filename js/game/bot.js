"use strict";
/* =========================================================
   game/bot.js - ボット (自機のまわりを飛び回り、近くのブロックを自分で選んで壊す)

   - 自機から range 以内で空気に面しているブロックのうち、ボットにいちばん近いものを狙う (0.2秒ごとに探す)
     威力が装甲に届かない硬いブロックは狙わない (1 ずつしか入らないので)
   - 狙ったブロックの、自機の側のそばまで飛び、1秒に hz 回 雷を落とす (ダメージは max(1, 威力 − 装甲))
   - ボットの雷は機体の耐久を使わない (ユーザーの指示。markWork しない = 「掘っている」に数えない)。耐久が尽きたら (救難の間) 狙わずに自機のまわりを回る
   - 狙うものが無いときは自機のまわりを回る。自機から離れるほど速く追いかけ (高速移動にもついて来る)、
     離れすぎたら自機のそばへ飛び移る
   - ボットは雲なので、ブロックを通り抜けて飛ぶ
   - 自機のボットは bots、サブ機のボットは subs[k].ship.bots (game/sub.js)。どちらも持ち主 (船 c) のまわりを飛び、持ち主の耐久で動く/止まる
   - ボットの受け口は 3 つ (data/equipment.js の BOT_SLOTS)。受け口ごとに1体が飛ぶ (bots[k] = BOT_SLOTS[k] のボット)。
     回る位置は 1/3 周ずつずらし、ほかのボットが狙っているブロックは狙わない (同じブロックに群がらない)
   - 覚醒すると (data/equipment.js の awake)、ふだんの雷とは別に boltCd 秒ごとに、空から大きな雷を bolts 本落とす (botThunder)
     自機から range 以内で空気に面したブロックから、本数分を散らして選ぶ。威力 × boltMul を半径 boltR に1回 (まわりも巻き込む)
     大きな雷は型付き配列のリング (thunder。BOT_THUNDER_MAX 本) に書くだけ。毎フレーム何も作らない
   描画は render/art.js の EQUIP_ART.<ボット>.drawBot(now, ボット) と drawThunder(now)
   ========================================================= */

const BOT_ORBIT_R = 34;    // 狙うものが無いときに回る半径
const BOT_HOVER = 22;      // 狙ったブロックの中心から、このくらい離れて浮かぶ
const BOT_ZAP_R = 30;      // 雷が届く距離 (ブロックの面まで)
const BOT_WARP = 900;      // これより離れたら自機のそばへ飛び移る
const BOT_THUNDER_MAX = 40;   // 描く大きな雷の数 (リング。超えたら古いものを上書き。3 体 × 覚醒 10 本)
const BOT_THUNDER_PTS = 9;    // 大きな雷の折れ線の点の数
const BOT_THUNDER_MS = 280;   // 大きな雷が消えるまで
const BOT_THUNDER_SKY = 190;  // 大きな雷は、当たる所からこれだけ空の側 (惑星の外) から落ちる
const thunder = {
  pts: new Float32Array(BOT_THUNDER_MAX * BOT_THUNDER_PTS * 2),   // 折れ線 (ワールド座標)
  x: new Float32Array(BOT_THUNDER_MAX), y: new Float32Array(BOT_THUNDER_MAX),   // 当たった所
  at: new Float64Array(BOT_THUNDER_MAX).fill(-1e9), head: 0,
  pick: new Int32Array(12),     // 1回で狙ったセル (同じ所に重ねない。本数は 12 まで)
  total: 0,                     // 落とした数 (点検用)
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点
};
const botMake = k => ({
  k, slot: BOT_SLOTS[k],   // 何体目か・受け口
  active: false,           // この受け口にボットを付けていて、いま飛んでいるか
  x: 0, y: 0, vx: 0, vy: 0, face: 1,
  target: -1,              // 狙っているセル (-1 = なし)
  seekT: k * 0.07, hitT: 0, orbit: k * Math.PI * 2 / 3,
  zapAt: -1e9,             // 最後に雷を落とした時刻 (描画用)
  bolt: new Float32Array(12),   // 雷の折れ線 (6点・ワールド座標。落とすたびに書き直す)
  sndOn: false,            // 現れた音を鳴らしたか (game/sound.js)
  boltT: 0.6 + k * 0.5,    // 次に大きな雷を落とすまでの秒 (覚醒してから。ボットごとにずらす)
});
const bots = BOT_SLOTS.map((s, k) => botMake(k));
const bot = bots[0];       // 1体目 (点検用の呼び名)

function botPlace(b, o){ b.x = o.x - 30 + b.k * 18; b.y = o.y - 24 - b.k * 10; b.vx = b.vy = 0; b.target = -1; }
// ほかのボット (どちらの船のものでも) が狙っているか
function botTaken(b, i){
  for (let s = 0; s < SHIPS.length; s++){
    const L = SHIPS[s].bots;
    for (let k = 0; k < L.length; k++) if (L[k] !== b && L[k].active && L[k].target === i) return true;
  }
  return false;
}

// 狙うブロック: 持ち主 o から range 以内・空気に面している (LIGHT = 1)・装甲が威力 dmg より低い・ほかのボットが狙っていない・このボットにいちばん近い
function botFindTarget(b, o, range, dmg){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || MAT_AR[ORIG[i]] >= dmg) continue;
      const cx = g2w(gx) + BS / 2 - o.x, cy = g2w(gy) + BS / 2 - o.y;
      if (cx * cx + cy * cy > r2) continue;
      const bx = cx + o.x - b.x, by = cy + o.y - b.y, d = bx * bx + by * by;
      if (d < bd && !botTaken(b, i)){ bd = d; best = i; }
    }
  }
  return best;
}

function updateBot(dt, now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s], on = c.active();
    for (let k = 0; k < c.bots.length; k++){
      const b = c.bots[k];
      if (on) updateOneBot(b, c, dt, now); else { b.active = false; b.target = -1; }
    }
  }
}
// 船 c のボット b
function updateOneBot(b, c, dt, now){
  const e = equipOf(c.eq(), b.slot), o = c.body, live = c.live();
  if (!e || e.kind !== "bot"){ b.active = false; b.target = -1; return; }
  if (!b.active){ b.active = true; botPlace(b, o); }
  let dp = Math.hypot(b.x - o.x, b.y - o.y);
  if (dp > BOT_WARP){ botPlace(b, o); dp = Math.hypot(b.x - o.x, b.y - o.y); }

  // 狙い: 壊れた / 自機から離れすぎたら探し直す
  if (b.target >= 0){
    const i = b.target, cx = g2w(i % D) + BS / 2 - o.x, cy = g2w((i / D) | 0) + BS / 2 - o.y, lim = e.range * 1.25;
    if (!cellAlive(i) || cx * cx + cy * cy > lim * lim) b.target = -1;
  }
  const dmg = weaponDmg(e);
  if (!live) b.target = -1;   // 耐久が尽きた
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){ b.seekT = 0.2; b.target = botFindTarget(b, o, e.range, dmg); }

  // 行き先: 狙ったブロックの自機の側 / 無ければ自機のまわり (ボットごとに 1/3 周ずつずれて回る)
  let gx, gy;
  if (b.target >= 0){
    const cx = g2w(b.target % D) + BS / 2, cy = g2w((b.target / D) | 0) + BS / 2;
    const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy) || 1;
    gx = cx + dx / d * BOT_HOVER; gy = cy + dy / d * BOT_HOVER;
  } else {
    b.orbit = (b.orbit + dt * 1.3) % (Math.PI * 2);
    gx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R; gy = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.8 - 6;
  }
  // 速さ: ふだんは speed。自機から range より離れるほど速く
  const max = e.speed + Math.max(0, dp - e.range) * 6;
  let wx = (gx - b.x) * 5, wy = (gy - b.y) * 5;
  const wl = Math.hypot(wx, wy);
  if (wl > max){ wx *= max / wl; wy *= max / wl; }
  const kk = Math.min(1, dt * 8);
  b.vx += (wx - b.vx) * kk; b.vy += (wy - b.vy) * kk;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (Math.abs(b.vx) > 25) b.face = b.vx > 0 ? 1 : -1;

  // 雷: 狙ったブロックの面に届く距離なら当てる
  const n = hitCount(b, e.hz, dt);   // 耐久は使わない (markWork しない)
  let zapping = false;
  if (b.target >= 0){
    const i = b.target, bx = g2w(i % D), by = g2w((i / D) | 0);
    const cx = clamp(b.x, bx, bx + BS), cy = clamp(b.y, by, by + BS);
    if ((cx - b.x) * (cx - b.x) + (cy - b.y) * (cy - b.y) < BOT_ZAP_R * BOT_ZAP_R){
      zapping = true;
      b.face = cx >= b.x ? 1 : -1;
      if (n > 0){
        const m = ORIG[i];
        botBolt(b, cx, cy, now);
        damageBlock(i, n * blockDmg(dmg, m), now, e);
        if (!c.id) sndZap(cx, cy, m, i);   // 雷と削る音 (game/sound.js。サブ機のボットは鳴らさない)
        spawnSparks(cx, cy, m, now, Math.atan2(b.y - cy, b.x - cx));
      }
    }
  }
  hitSpend(b, e.hz, n, zapping);

  // 覚醒の大きな雷 (耐久は使わない)。落とせる所が無ければ少しあとにまた探す
  const nb = weaponStat(e, "bolts");
  if (nb > 0 && live){
    b.boltT -= dt;
    if (b.boltT <= 0) b.boltT = botThunder(e, nb, dmg, now, o) ? e.boltCd : 0.3;
  }
}

/* 大きな雷を nb 本落とす。落とした本数を返す
   狙い: 持ち主 o から range 以内・空気に面している・装甲が威力 dmg より低いブロックから、1本ずつ散らして選ぶ (同じセルは選ばない) */
function botThunder(e, nb, dmg, now, o){
  const T = thunder, r = Math.ceil(e.range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = e.range * e.range;
  let got = 0;
  for (; got < nb && got < T.pick.length; got++){
    let best = -1, seen = 0;
    for (let gy = cgy - r; gy <= cgy + r; gy++){
      for (let gx = cgx - r; gx <= cgx + r; gx++){
        if (!blockAlive(gx, gy)) continue;
        const i = gy * D + gx;
        if (LIGHT[i] !== 1 || MAT_AR[ORIG[i]] >= dmg) continue;
        const cx = g2w(gx) + BS / 2 - o.x, cy = g2w(gy) + BS / 2 - o.y;
        if (cx * cx + cy * cy > r2) continue;
        let dup = false;
        for (let k = 0; k < got; k++) if (T.pick[k] === i){ dup = true; break; }
        if (dup) continue;
        if (Math.random() * ++seen < 1) best = i;   // 候補から1つを同じ確率で
      }
    }
    if (best < 0) break;
    T.pick[got] = best;
  }
  for (let k = 0; k < got; k++){
    const i = T.pick[k], x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2;
    thunderBolt(x, y, now);
    cutCircle(x, y, e.boltR, 1, dmg * e.boltMul, now, T, x, y, e);
    if (!k) sfxAt("bot/thunder", x, y, Math.min(1.6, 0.8 + 0.2 * got));   // 音は1回分 (本数が多いほど少し大きく)
    if (!state.fxLow) for (let s = 0; s < 3; s++) spawnSparks(x, y, T.contactMat, now, Math.random() * Math.PI * 2);
  }
  return got;
}
// 大きな雷の折れ線: 空の側 (惑星の外へ向かう向き) から当たる所まで。途中を横に揺らす
function thunderBolt(x, y, now){
  const T = thunder, h = T.head;
  T.head = (h + 1) % BOT_THUNDER_MAX; T.total++;
  T.x[h] = x; T.y[h] = y; T.at[h] = now;
  const l = Math.hypot(x, y) || 1, ux = x / l, uy = y / l, side = (Math.random() - 0.5) * 70;
  const sx = x + ux * BOT_THUNDER_SKY - uy * side, sy = y + uy * BOT_THUNDER_SKY + ux * side;
  const dx = x - sx, dy = y - sy, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, o = h * BOT_THUNDER_PTS * 2;
  for (let k = 0; k < BOT_THUNDER_PTS; k++){
    const t = k / (BOT_THUNDER_PTS - 1), j = k === 0 || k === BOT_THUNDER_PTS - 1 ? 0 : (Math.random() - 0.5) * 34 * (1 - t * 0.6);
    T.pts[o + k * 2] = sx + dx * t + nx * j; T.pts[o + k * 2 + 1] = sy + dy * t + ny * j;
  }
}

// 雷の折れ線を作る (雲の下から当たる点まで。途中の4点を横に揺らす)
function botBolt(b, x, y, now){
  b.zapAt = now;
  const sx = b.x, sy = b.y + 3, dx = x - sx, dy = y - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, o = b.bolt;
  for (let k = 0; k < 6; k++){
    const t = k / 5, j = k === 0 || k === 5 ? 0 : (Math.random() - 0.5) * 8;
    o[k * 2] = sx + dx * t + nx * j; o[k * 2 + 1] = sy + dy * t + ny * j;
  }
}
