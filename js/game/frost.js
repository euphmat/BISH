"use strict";
/* =========================================================
   game/frost.js - フロストレイ (メインウェポン。氷) と、凍ったブロック (ユーザーの指示で足した武器)

   - 機首から、まっすぐな冷気の光線を撃つ (rayFire。撃つ間隔・前に物があるかは game/gun.js の gunStep)。弾は飛ばず、その場で当たる
     手前から pierce 個のブロックを貫いて 1 回ずつ当て、当たったブロックを freezeSec 秒凍らせる。大水晶に当たったら止まる
   - 凍ったブロックには、どの武器のダメージも 1.5 倍 (data/planet.js の cellDmg。FROZEN[i] = 凍っている枠の番号 + 1)
   - 凍ったブロックは型付き配列のリング (FROST_MAX 個。あふれたら古いものから溶ける)。時間がたつか、壊れると溶ける
   - 光線の見た目 (太さ・届いた所) は船ごとの c.guns.nose に書く (rayX・rayY・rayAt・rayN)。描画は render/art-nature.js
   毎フレーム配列やオブジェクトを作らない
   ========================================================= */

const FROST_MAX = 512;
const RAY_MS = 190;          // 光線の絵が消えるまで (撃つ間隔 250ms の間、ほとんど出続ける)
const RAY_STEP = BS * 0.2;   // 光線の上を調べる間隔 (ブロック 24 を飛ばさない)
const frost = {
  cell: new Int32Array(FROST_MAX), left: new Float32Array(FROST_MAX), sec: new Float32Array(FROST_MAX),
  n: 0, head: 0,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // crystalHit が書く接点
  sndAt: -1e9, total: 0, hits: 0,                          // 凍らせた数・光線が当たったブロックの数 (点検用)
};
function frostClear(){
  for (let k = 0; k < FROST_MAX; k++) if (frost.left[k] > 0){ FROZEN[frost.cell[k]] = 0; frost.left[k] = 0; }
  frost.n = 0;
}
// セル i を sec 秒凍らせる (もう凍っていれば、のばす)
function freezeCell(i, sec){
  const F = frost;
  if (FROZEN[i]){ const k = FROZEN[i] - 1; F.left[k] = F.sec[k] = sec; return; }
  const k = F.head;
  F.head = (k + 1) % FROST_MAX;
  if (F.left[k] > 0){ FROZEN[F.cell[k]] = 0; F.n--; }
  F.cell[k] = i; F.left[k] = F.sec[k] = sec; FROZEN[i] = k + 1;
  F.n++; F.total++;
}
function updateFrost(dt){
  const F = frost;
  if (!F.n) return;
  for (let k = 0; k < FROST_MAX; k++){
    if (F.left[k] <= 0) continue;
    F.left[k] -= dt;
    if (F.left[k] <= 0 || !cellAlive(F.cell[k])){ F.left[k] = 0; FROZEN[F.cell[k]] = 0; F.n--; }
  }
}

// 船 c の光線を 1 回撃つ (gunFire から)
function rayFire(c, e, now){
  const b = c.body, ca = Math.cos(b.angle), sa = Math.sin(b.angle), g = c.guns.nose, o = gunMuzzle(c, e.muzzles[0]);
  const x0 = o.x, y0 = o.y, R = e.shot.range, dmg = weaponDmg(e), F = frost;
  let left = weaponStat(e, "pierce"), x = x0, y = y0, last = -1, mark = 0;
  g.rayN = 0;
  for (let d = 0; d <= R && left > 0; d += RAY_STEP){
    x = x0 + ca * d; y = y0 + sa * d;
    if (crystalTouch(x, y, 0)){ crystalHit(x, y, 1, dmg, now, F, e); mark++; break; }
    const gx = w2g(x), gy = w2g(y), i = gy * D + gx;
    if (i === last || !blockAlive(gx, gy)) continue;
    last = i; left--; mark++; F.hits++;
    const m = ORIG[i];
    if (!state.fxLow) spawnSparks(x, y, m, now, b.angle + Math.PI);
    if (mark === 1 && !c.id && now - F.sndAt > 110){ F.sndAt = now; sndHit(2, m, x, y, i); }
    if (g.rayN < RAY_MARKS){ g.markX[g.rayN] = x; g.markY[g.rayN] = y; g.rayN++; }
    damageBlock(i, cellDmg(dmg, i), now, e);
    if (cellAlive(i)) freezeCell(i, e.freezeSec);
  }
  g.rayX = x; g.rayY = y; g.rayAt = now;
  if (mark){
    c.work();
    if (c.live()){
      awkRay(c, e, x, y, ca, sa, dmg, now);   // 覚醒: 冷気の爆ぜ・分光・絶対零度 (game/awake.js)
      gemNoseHit(c, e, dmg, now, x, y, last);   // 宝石 (機首の光線が当たった: game/gem.js)
    }
  }
}
