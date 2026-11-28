"use strict";
/* =========================================================
   game/physics.js - ブロックとの衝突 (押し出し)
   自機を円として扱い、重なった生存ブロックと宇宙基地の外壁の外へ押し出す。掘った穴には入れる。
   ========================================================= */

function resolveCollision(ent, rad){
  for (let iter = 0; iter < 3; iter++){
    const cgx = w2g(ent.x), cgy = w2g(ent.y), rb = Math.ceil(rad / BS) + 1;
    let moved = false;
    for (let gy = cgy - rb; gy <= cgy + rb; gy++){
      for (let gx = cgx - rb; gx <= cgx + rb; gx++){
        if (!blockAlive(gx, gy)) continue;
        const bx = g2w(gx), by = g2w(gy);
        const cx = clamp(ent.x, bx, bx + BS), cy = clamp(ent.y, by, by + BS);
        const dx = ent.x - cx, dy = ent.y - cy, d2 = dx * dx + dy * dy;
        if (d2 > rad * rad) continue;
        if (d2 > 1e-6){
          const d = Math.sqrt(d2);
          ent.x = cx + dx / d * rad; ent.y = cy + dy / d * rad;
        } else {
          // 中心がブロック内: 最も近い辺から押し出す
          const left = ent.x - bx, right = bx + BS - ent.x, top = ent.y - by, bottom = by + BS - ent.y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) ent.x = bx - rad; else if (m === right) ent.x = bx + BS + rad;
          else if (m === top) ent.y = by - rad; else ent.y = by + BS + rad;
        }
        moved = true;
      }
    }
    if (resolveBaseWalls(ent, rad)) moved = true;   // 宇宙基地の外壁 (game/base.js)
    if (!moved) break;
  }
}

/* 移動しながら衝突を解く。1歩を当たり半径の半分以下に刻む
   (1歩が大きいと、角だけで接したブロックの並びを飛び越えてすり抜けるため。高速移動は ×10) */
const MOVE_STEP_MAX = 400;
function moveWithCollision(ent, dx, dy, rad){
  const len = Math.hypot(dx, dy);
  if (len === 0){ resolveCollision(ent, rad); return; }
  const n = Math.min(MOVE_STEP_MAX, Math.max(1, Math.ceil(len / (rad * 0.5))));
  const sx = dx / n, sy = dy / n;
  for (let s = 0; s < n; s++){ ent.x += sx; ent.y += sy; resolveCollision(ent, rad); }
}
