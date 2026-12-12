"use strict";
/* =========================================================
   game/blade.js - サブウェポン (両翼のブレード)

   - 両翼の刃の当たりの円 (EQUIPS の at / radius。左右対称) に触れているブロックを、1秒に hz 回切る
   - ダメージは整数 (max(1, 威力 − 装甲))。ドリルと同じ hitCount / cutCircle を使う (game/drill.js)
   - 切っている間は「掘っている」になる (markWork。耐久の減る速さはドリルと合わせて ENERGY_WORK のまま: data/ship.js)。尽きたら切れない
   - 装着中は刃が常に回り、切っている間は速く回る。描画は render/art.js の EQUIP_ART.blade_leaf
   - はじめは遅く、覚醒すると刃が大きく (当たりの円の半径 = weaponStat(e, "radius")。絵も blade.size 倍で描く)、速く (weaponStat(e, "hz")) なる。刃の回る速さも合わせる
   - 船 (自機 / サブ機: game/sub.js) ごとに刃の状態を持つ (bladeStep。自機は blade)
   - 岩盤ハンマー (kind hammer) も同じ受け口・同じ入れ物で、game/hammer.js の hammerStep が動かす
   ========================================================= */

// 船ごとに1つ (自機は blade、サブ機は game/sub.js が bladeMake で作る)
const bladeMake = () => ({
  on: false,                 // どちらかの刃がブロックを切っているか
  hitT: 0,                   // 次に当てるまでの溜め
  spin: 0, amp: 0,           // 刃の回転の角度 (rad) と、切っている強さ (0〜1。回る速さと音)
  size: 1,                   // 刃の絵の大きさ (覚醒で大きくなる。1 = もとの大きさ)
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // 切っている点 (火花を出す場所・削る音)
  sparkT: 0,
  hitN: 0,                   // このフレームに当てた回数 (音)
  big: 0, reach: 1,          // 岩盤ハンマー: 大振りの残りの秒と、いまの輪の倍率 (game/hammer.js)
});
const blade = bladeMake();

// 船 c (game/drill.js の drillStep と同じ形) の両翼の刃。sound = 削る音を鳴らす (自機だけ)
function bladeStep(c, dt, now, sound){
  const e = equipOf(c.eq(), "wing"), w = c.blade, b = c.body;
  w.on = false; w.hitN = 0;
  if (e && e.kind === "hammer"){ hammerStep(c, e, dt, now, sound); return; }   // 岩盤ハンマー (同じ入れ物を使う: game/hammer.js)
  if (e && e.kind === "saw"){ sawStep(c, e, dt, now, sound); return; }        // チェーンソー (同じ入れ物を使う: game/delve.js)
  if (e && e.kind === "blade"){
    const live = c.live(), dmg = weaponDmg(e), hz = weaponStat(e, "hz"), n0 = hitCount(w, hz, dt), n = live ? n0 : 0, rad = weaponStat(e, "radius");
    w.size = rad / e.radius;
    const ca = Math.cos(b.angle), sa = Math.sin(b.angle), f = e.at[0];
    const spark = w.sparkT <= 0 && !state.fxLow;
    let sounded = !sound;   // 削る音は1回当てるごとに1つ (両方の刃が当たっても)
    // 機体の座標 (前 f, 横 s) → ワールド座標。side = -1 が上の翼 (機体アートの -y)
    for (let side = -1; side <= 1; side += 2){
      const s = e.at[1] * side, tx = b.x + ca * f - sa * s, ty = b.y + sa * f + ca * s;
      if (!cutCircle(tx, ty, rad, n, dmg, now, w, tx, ty, e) || !live) continue;
      w.on = true;
      if (n > 0 && !sounded){ sounded = true; sndHit(1, w.contactMat, w.contactX, w.contactY, w.contactI); }
      if (spark) spawnSparks(w.contactX, w.contactY, w.contactMat, now, Math.atan2(b.y - w.contactY, b.x - w.contactX));
    }
    if (w.on){ c.work(); w.hitN = n; awkBlade(c, e, dmg, now); }   // 覚醒: 木の葉手裏剣・つむじ風・大輪斬 (game/awake.js)
    hitSpend(w, hz, n, w.on);
    if (spark && w.on) w.sparkT = 0.07;
  }
  w.sparkT -= dt;
  w.amp = clamp(w.amp + (w.on ? 5 : -2.5) * dt, 0, 1);
  if (e && e.kind === "blade") w.spin = (w.spin + dt * (5 + 1.2 * weaponStat(e, "hz")) * (1 + w.amp)) % (Math.PI * 2);   // 攻撃速度に合わせて速く、切っている間は倍
}
function updateBlade(dt, now){ bladeStep(SHIP_MAIN, dt, now, true); }
