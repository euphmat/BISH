"use strict";
/* =========================================================
   game/drill.js - ドリル (機首の近接装備) と、ブロックを壊した時の獲得

   - 機首の先 (reach) にある半径 radius の円に触れているブロックを、毎秒 dps ずつ削る
   - 止まっていても、先端が触れているブロックは削り続ける (壊れて届かなくなったら止まる)
   - 壊したブロックの素材はその場で手に入り、経験値でレベルが上がるとドリルの威力が上がる
   ========================================================= */

// 描画とHUDが見るドリルの状態
const drill = {
  on: false,          // いまブロックを削っているか
  contactX: 0, contactY: 0, contactMat: 0,   // 削っている点 (火花を出す場所)
  spin: 0,            // ビットの回転位相 (描画用)
  heat: 0,            // 先端の赤熱 (0〜1)
  sparkT: 0,
};

function updateDrill(dt, now){
  const st = drillStats();
  drill.on = false;
  if (st){
    const ca = Math.cos(player.angle), sa = Math.sin(player.angle);
    const tx = player.x + ca * st.reach, ty = player.y + sa * st.reach, rad = st.radius, r2 = rad * rad;
    const gx0 = w2g(tx - rad), gx1 = w2g(tx + rad), gy0 = w2g(ty - rad), gy1 = w2g(ty + rad);
    let best = Infinity;
    for (let gy = gy0; gy <= gy1; gy++){
      for (let gx = gx0; gx <= gx1; gx++){
        if (!blockAlive(gx, gy)) continue;
        const bx = g2w(gx), by = g2w(gy);
        const cx = clamp(tx, bx, bx + BS), cy = clamp(ty, by, by + BS);
        const d2 = (tx - cx) * (tx - cx) + (ty - cy) * (ty - cy);
        if (d2 > r2) continue;
        const i = gy * D + gx;
        drill.on = true;
        // 火花は機体に一番近い接点から
        const pd = (cx - player.x) * (cx - player.x) + (cy - player.y) * (cy - player.y);
        if (pd < best){ best = pd; drill.contactX = cx; drill.contactY = cy; drill.contactMat = ORIG[i]; }
        HP[i] -= st.dps * dt;
        if (HP[i] <= 0) breakBlock(i, now);
      }
    }
  }
  // 回転: 削っている間は速く、移動中は中くらい、止まっていてもゆっくり回る
  const spinSpeed = drill.on ? 30 : player.moving ? 12 : 4;
  drill.spin = (drill.spin + spinSpeed * dt) % 1000;
  drill.heat = clamp(drill.heat + (drill.on ? 0.7 : -0.9) * dt, 0, 1);
  if (drill.on){
    drill.sparkT -= dt;
    if (drill.sparkT <= 0){ drill.sparkT = 0.035; spawnSparks(drill.contactX, drill.contactY, drill.contactMat, now); }
  }
}

function breakBlock(i, now){
  const m = ORIG[i];
  if (!destroyCell(i)) return;
  const mat = MATS[m], gx = i % D, gy = (i / D) | 0;
  const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
  // 素材の獲得
  state.mats[mat.key] = (state.mats[mat.key] || 0) + 1;
  if (!state.found[mat.key]){
    state.found[mat.key] = true;
    toast(`新素材「${mat.name}」を発見`, "good");
    panelDirty = true;
  }
  spawnBreakFx(cx, cy, m, now);
  addXp(mat.xp, now);
  if (planetBroken >= PLANET_TOTAL) toast(`${PLANET_NAME} を掘り尽くした！`, "good");
}

function addXp(n, now){
  state.xp += n;
  let up = false;
  while (state.xp >= xpNeed(state.lv)){
    state.xp -= xpNeed(state.lv);
    state.lv++;
    up = true;
  }
  if (up){
    toast(`レベルアップ！ Lv ${state.lv} — ドリルの威力 ×${lvPower(state.lv).toFixed(2)}`, "good", "lvup");
    spawnLevelFx(now);
    panelDirty = true;
  }
}
