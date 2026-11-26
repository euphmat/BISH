"use strict";
/* =========================================================
   render/draw.js - 1フレームの描画
   奥から: 星 (視差) → 宙域の格子 → 惑星 → 宇宙基地 → 宙域の縁 → 高速移動の演出 → ボット → 自機と装備 → 採掘の演出
           → スピードライン → 与ダメージの数字 → 宇宙基地の方向の矢印 (耐久が少ないとき)
   ========================================================= */

// ---------- 星 (3層の視差) ----------
const STAR_TILE = 1600;
const STAR_LAYERS = [
  { f: 0.04, n: 90, size: 1,   alpha: 0.35 },
  { f: 0.12, n: 55, size: 1.5, alpha: 0.55 },
  { f: 0.30, n: 26, size: 2,   alpha: 0.8 },
].map((L, li) => {
  L.stars = Array.from({ length: L.n }, (_, k) => ({ u: hash2(k, li, 1) * STAR_TILE, v: hash2(k, li, 2) * STAR_TILE, a: 0.5 + hash2(k, li, 3) * 0.5 }));
  return L;
});
function drawStars(){
  ctx.fillStyle = "#fff";
  for (const L of STAR_LAYERS){
    const offX = ((-player.x * L.f) % STAR_TILE + STAR_TILE) % STAR_TILE;
    const offY = ((-player.y * L.f) % STAR_TILE + STAR_TILE) % STAR_TILE;
    for (const s of L.stars){
      const x0 = (s.u + offX) % STAR_TILE, y0 = (s.v + offY) % STAR_TILE;
      ctx.globalAlpha = L.alpha * s.a;
      for (let x = x0; x < CW; x += STAR_TILE)
        for (let y = y0; y < CH; y += STAR_TILE) ctx.fillRect(x, y, L.size, L.size);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- 宙域の格子 (宇宙を移動している感覚の目安。惑星の下に隠れる) ----------
function drawGrid(){
  let step = 250;
  while (step * zoom < 48) step *= 5;
  const left = player.x - CW / 2 / zoom, right = player.x + CW / 2 / zoom;
  const top = player.y - CH / 2 / zoom, bottom = player.y + CH / 2 / zoom;
  ctx.save();
  ctx.beginPath(); ctx.arc(toScreenX(0), toScreenY(0), WORLD_R * zoom, 0, Math.PI * 2); ctx.clip();
  ctx.lineWidth = 1;
  for (let pass = 0; pass < 2; pass++){
    const major = pass === 1;
    ctx.strokeStyle = major ? "rgba(125,249,255,.07)" : "rgba(255,255,255,.03)";
    ctx.beginPath();
    for (let gx = Math.floor(left / step) * step; gx <= right; gx += step){
      if ((Math.round(gx / step) % 5 === 0) !== major) continue;
      const sx = Math.round(toScreenX(gx)) + 0.5;
      ctx.moveTo(sx, 0); ctx.lineTo(sx, CH);
    }
    for (let gy = Math.floor(top / step) * step; gy <= bottom; gy += step){
      if ((Math.round(gy / step) % 5 === 0) !== major) continue;
      const sy = Math.round(toScreenY(gy)) + 0.5;
      ctx.moveTo(0, sy); ctx.lineTo(CW, sy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- 宙域の縁 ----------
function drawWorldEdge(){
  const halfDiag = Math.hypot(CW, CH) / 2 / zoom;
  if (Math.hypot(player.x, player.y) + halfDiag < WORLD_R) return;
  const cx = toScreenX(0), cy = toScreenY(0), r = WORLD_R * zoom;
  ctx.fillStyle = "rgba(255,60,40,.07)";
  ctx.beginPath(); ctx.rect(0, 0, CW, CH); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill("evenodd");
  ctx.strokeStyle = "rgba(255,90,74,.65)"; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 1;
}

// ---------- 宇宙基地 (game/base.js)。ワールドの大きさで描く。画面の外なら描かない ----------
const BASE_VIEW_R = 150;   // 太陽電池パネルの先までの半径 (ワールド単位)
const BASE_PANEL_X = 30;   // パネルの付け根 (ハブの中心から)
function drawBase(now){
  const sx = toScreenX(BASE_X), sy = toScreenY(BASE_Y), S = zoom, rr = BASE_VIEW_R * S;
  if (sx < -rr || sy < -rr || sx > CW + rr || sy > CH + rr) return;
  uaXf(sx, sy, 0); uaImg(BASE_ART.panel, BASE_PANEL_X * S, 0, S);
  uaXf(sx, sy, 0, -1, 1); uaImg(BASE_ART.panel, BASE_PANEL_X * S, 0, S);   // 左は鏡写し
  uaXf(sx, sy, base.spin); uaImg(BASE_ART.ring, 0, 0, S);
  uaXf(sx, sy, 0); uaImg(BASE_ART.hub, 0, 0, S);
  uaEnd();
  // 発着台の光: 入港中は脈打ち (回復している間は速く・緑)、入港した瞬間は広がる輪
  const age = (now - base.dockAt) / 700;
  if (base.docked || age < 1){
    ctx.strokeStyle = base.charging ? "#57e39a" : "#7df9ff"; ctx.lineWidth = Math.max(1, 1.5 * S);
    ctx.globalAlpha = base.docked ? 0.35 + 0.25 * Math.sin(now / (base.charging ? 110 : 260)) : 0;
    ctx.beginPath(); ctx.arc(sx, sy, 15 * S, 0, Math.PI * 2); ctx.stroke();
    if (age < 1){
      ctx.globalAlpha = 1 - age;
      ctx.beginPath(); ctx.arc(sx, sy, (15 + age * 50) * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
}
// 耐久が少ない / 尽きたとき、宇宙基地が画面の外なら、画面の端に基地の方向の矢印を出す
function drawBaseArrow(now){
  if (base.docked || state.hp >= shipMaxHp() * ENERGY_LOW) return;
  const bx = toScreenX(BASE_X), by = toScreenY(BASE_Y), m = 44;
  if (bx > m && by > m && bx < CW - m && by < CH - m) return;
  const cx = CW / 2, cy = CH / 2, dx = bx - cx, dy = by - cy;
  const k = Math.min((CW / 2 - m) / Math.max(Math.abs(dx), 1e-6), (CH / 2 - m) / Math.max(Math.abs(dy), 1e-6));
  ctx.save();
  ctx.translate(cx + dx * k, cy + dy * k); ctx.rotate(Math.atan2(dy, dx));
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now / 150);
  ctx.fillStyle = state.hp > 0 ? "#ffc83d" : "#ff6a5a";
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-9, -11); ctx.lineTo(-3, 0); ctx.lineTo(-9, 11); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------- 自機 ----------
   ドリルは近接装備なので、機体はワールドの大きさのまま描く (ドリルの先が削っているブロックに届いて見える)。
   ただし引きすぎると米粒になるので、SHIP_MIN_ZOOM より引いたら画面上の大きさを保つ */
const SHIP_SCALE = 0.75;       // アート1単位 = 0.75 ワールド単位 (機体の全長 約28、ドリル込みで約45)
const SHIP_MIN_ZOOM = 0.55;
const shipPx = () => SHIP_SCALE * Math.max(zoom, SHIP_MIN_ZOOM);   // アート1単位の画面 px

function drawBoostFx(now){
  const S = shipPx();
  for (let i = boostGhosts.length - 1; i >= 0; i--){
    const g = boostGhosts[i], age = (now - g.t) / 380;
    if (age >= 1){ boostGhosts.splice(i, 1); continue; }
    ctx.globalAlpha = 0.55 * (1 - age);
    uaXf(toScreenX(g.x), toScreenY(g.y), g.a); uaImg(ART.ghost, 0, 0, S);
  }
  ctx.globalAlpha = 1;
  uaEnd();
  for (let i = boostParts.length - 1; i >= 0; i--){
    const p = boostParts[i], ageMs = now - p.t, age = ageMs / p.life;
    if (age >= 1){ boostParts.splice(i, 1); continue; }
    const sx = toScreenX(p.x + p.vx * ageMs / 1000), sy = toScreenY(p.y + p.vy * ageMs / 1000), q = 16 * Math.max(zoom, 0.6);
    ctx.globalAlpha = 0.75 * (1 - age);
    ctx.drawImage(boostFlameSpr, sx - q / 2, sy - q / 2, q, q);
  }
  ctx.globalAlpha = 1;
}

// 影 → 2基の噴射炎 → 機体 → 装備 (スロットごと)。旋回の速さで機体を少し細く描き、バンクして見せる
let shipPrevA = player.angle, shipBank = 0;
function drawPlayerShip(now){
  let da = player.angle - shipPrevA;
  shipPrevA = player.angle;
  if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
  shipBank += (clamp(da * 5, -1, 1) - shipBank) * 0.15;
  const sx = CW / 2, sy = CH / 2, S = shipPx(), sq = 1 - 0.3 * Math.abs(shipBank);
  if (!state.fxLow){ ctx.globalAlpha = 0.4; uaXf(sx + 4 * S, sy + 6 * S, player.angle, 1, sq); uaImg(ART.shadow, 0, 0, S); ctx.globalAlpha = 1; }
  uaXf(sx, sy, player.angle, 1, sq);
  const fl = 1 + 0.12 * Math.sin(now / 29) + 0.07 * Math.sin(now / 11.3);
  const len = (player.boosting ? 1.9 : player.moving ? 1 : 0.4) * fl, wid = player.boosting ? 0.85 : 0.6;
  uaImg(ART.flame, -18.2 * S, -7.9 * S, S * len, S * wid);
  uaImg(ART.flame, -18.2 * S, 7.9 * S, S * len, S * wid);
  uaImg(ART.ship, 0, 0, S);
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const slot = SLOT_KEYS[k], a = EQUIP_ART[state.equip[slot]];
    if (a && a.draw) a.draw(SLOTS[slot], S, now);
  }
  uaEnd();
}
// 機体に付かない装備 (ボット) を、ワールドの位置に描く
function drawEquipWorld(now){
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const a = EQUIP_ART[state.equip[SLOT_KEYS[k]]];
    if (a && a.drawWorld) a.drawWorld(now);
  }
}

// ---------- 画面端のスピードライン (高速移動中) ----------
function drawSpeedLines(now){
  ctx.strokeStyle = "rgba(160,240,255,.25)"; ctx.lineWidth = 1.5;
  const dirx = Math.cos(player.angle), diry = Math.sin(player.angle), tick = (now / 90) | 0;
  ctx.beginPath();
  for (let i = 0; i < 8; i++){
    const s1 = Math.sin(i * 77.7 + tick * 13.3) * 43758.5453, fr = s1 - Math.floor(s1);
    const s2 = Math.sin(i * 31.7 + tick * 7.1) * 24634.6345, fr2 = s2 - Math.floor(s2);
    const ex = fr * CW, ey = fr2 * CH;
    if (Math.min(ex, CW - ex, ey, CH - ey) > 130) continue;
    const ln = 26 + fr * 30;
    ctx.moveTo(ex, ey); ctx.lineTo(ex - dirx * ln, ey - diry * ln);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
}

function draw(now){
  uaEnd();
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, CW, CH);
  drawStars();
  drawGrid();
  drawPlanet(now);
  drawBase(now);
  drawWorldEdge();
  drawBoostFx(now);
  drawEquipWorld(now);
  drawPlayerShip(now);
  drawFx(now);
  if (player.boosting && !state.fxLow) drawSpeedLines(now);
  drawDmgPops(now);   // 与ダメージの数字 (render/dmg-pop.js)
  drawBaseArrow(now);
}
