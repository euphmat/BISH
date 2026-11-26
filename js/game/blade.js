"use strict";
/* =========================================================
   game/blade.js - サブウェポン (両翼のブレード)

   - 両翼の刃の当たりの円 (EQUIPS の at / radius。左右対称) に触れているブロックを、1秒に hz 回切る
   - ダメージは整数 (max(1, 威力 − 装甲))。ドリルと同じ hitCount / cutCircle を使う (game/drill.js)
   - enHits 回当てるごとに機体の耐久が 1 減る (両翼で1回分)。尽きたら切れない
   - 装着中は刃が常に回り、切っている間は速く回る。描画は render/art.js の EQUIP_ART.blade_leaf
   ========================================================= */

const blade = {
  on: false,                 // どちらかの刃がブロックを切っているか
  hitT: 0,                   // 次に当てるまでの溜め
  spin: 0, amp: 0,           // 刃の回転の角度 (rad) と、切っている強さ (0〜1。回る速さと音)
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // 切っている点 (火花を出す場所・削る音)
  sparkT: 0,
};

function updateBlade(dt, now){
  const e = equippedIn("wing");
  blade.on = false;
  if (e && e.kind === "blade"){
    const dmg = weaponDmg(e), n = energyHits(hitCount(blade, e.hz, dt)), live = state.hp > 0;
    const ca = Math.cos(player.angle), sa = Math.sin(player.angle), f = e.at[0];
    const spark = blade.sparkT <= 0 && !state.fxLow;
    let sounded = false;   // 削る音は1回当てるごとに1つ (両方の刃が当たっても)
    // 機体の座標 (前 f, 横 s) → ワールド座標。side = -1 が上の翼 (機体アートの -y)
    for (let side = -1; side <= 1; side += 2){
      const s = e.at[1] * side, tx = player.x + ca * f - sa * s, ty = player.y + sa * f + ca * s;
      if (!cutCircle(tx, ty, e.radius, n, dmg, now, blade, tx, ty, e) || !live) continue;
      blade.on = true;
      if (n > 0 && !sounded){ sounded = true; sndHit(1, blade.contactMat, blade.contactX, blade.contactY, blade.contactI); }
      if (spark) spawnSparks(blade.contactX, blade.contactY, blade.contactMat, now, Math.atan2(player.y - blade.contactY, player.x - blade.contactX));
    }
    if (blade.on && n > 0) spendHits(e, n);
    hitSpend(blade, e.hz, n, blade.on);
    if (spark && blade.on) blade.sparkT = 0.07;
  }
  blade.sparkT -= dt;
  blade.amp = clamp(blade.amp + (blade.on ? 5 : -2.5) * dt, 0, 1);
  if (e && e.kind === "blade") blade.spin = (blade.spin + dt * (13 + 13 * blade.amp)) % (Math.PI * 2);   // ふだん 約2回転/秒、切っている間は倍
}
