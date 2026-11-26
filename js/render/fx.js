"use strict";
/* =========================================================
   render/fx.js - 採掘の演出 (火花・破片・素材の吸い込み・レベルアップの輪)。ドリル・ブレード・ボット共通
   すべて「生まれた時刻」から位置と濃さを計算するので、毎フレームの更新処理は要らない。
   ========================================================= */

const sparks = [];    // {x, y, vx, vy, t, life, c}
const debris = [];    // {x, y, vx, vy, t, life, c, s, rot}
const pickups = [];   // {x, y, t, life, c, side}
const rings = [];     // {x, y, t, life, r, c}
const FX_MAX = { sparks: 140, debris: 160, pickups: 40, rings: 12 };
const capPush = (arr, max, o) => { arr.push(o); if (arr.length > max) arr.splice(0, arr.length - max); };

// 火花の光 (前計算のスプライト)
const sparkSpr = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.3, "rgba(255,214,120,.85)"); rg.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = rg; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
  return c;
})();
// ブーストの噴射粒子の光
const boostFlameSpr = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  rg.addColorStop(0, "rgba(255,255,255,.95)"); rg.addColorStop(0.35, "rgba(125,249,255,.75)"); rg.addColorStop(1, "rgba(125,249,255,0)");
  g.fillStyle = rg; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
  return c;
})();

// 武器の接点から、dir の向き (rad。ドリルなら機体の方) へ跳ね返る火花と土ぼこり
function spawnSparks(x, y, m, now, dir){
  if (state.fxLow) return;
  const col = m ? MATS[m].color : "#ffffff";
  for (let k = 0; k < 2; k++){
    const a = dir + (Math.random() - 0.5) * 2.2, sp = 60 + Math.random() * 170;
    capPush(sparks, FX_MAX.sparks, { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: now, life: 180 + Math.random() * 220, c: k ? col : null });
  }
}
// ブロックが壊れた: 破片が散り、素材のかけらが自機へ吸い込まれる
function spawnBreakFx(x, y, m, now){
  const col = MATS[m].color;
  capPush(pickups, FX_MAX.pickups, { x, y, t: now, life: 380, c: col, side: Math.random() < 0.5 ? -1 : 1 });
  if (state.fxLow) return;
  for (let k = 0; k < 5; k++){
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110;
    capPush(debris, FX_MAX.debris, { x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: now, life: 350 + Math.random() * 250, c: col,
      s: 2.5 + Math.random() * 3.5, rot: Math.random() * 6 });
  }
}
function spawnLevelFx(now){
  capPush(rings, FX_MAX.rings, { x: player.x, y: player.y, t: now, life: 700, r: 90, c: "255,214,10" });
  capPush(rings, FX_MAX.rings, { x: player.x, y: player.y, t: now + 120, life: 700, r: 60, c: "125,249,255" });
}

function drawFx(now){
  const z = zoom;
  // 輪
  for (let i = rings.length - 1; i >= 0; i--){
    const R = rings[i], age = (now - R.t) / R.life;
    if (age >= 1){ rings.splice(i, 1); continue; }
    if (age < 0) continue;
    const e = 1 - Math.pow(1 - age, 3);
    ctx.strokeStyle = `rgba(${R.c},${(0.8 * (1 - age)).toFixed(3)})`; ctx.lineWidth = 2.5 * (1 - age) + 0.5;
    ctx.beginPath(); ctx.arc(toScreenX(player.x), toScreenY(player.y), Math.max(4, R.r * e * Math.max(z, 0.5)), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.lineWidth = 1;
  // 破片 (回りながら落ちていく四角)
  for (let i = debris.length - 1; i >= 0; i--){
    const p = debris[i], ms = now - p.t, age = ms / p.life;
    if (age >= 1){ debris.splice(i, 1); continue; }
    const s = ms / 1000, drag = 1 - age * 0.5;
    const sx = toScreenX(p.x + p.vx * s * drag), sy = toScreenY(p.y + p.vy * s * drag), size = Math.max(1.5, p.s * z);
    ctx.globalAlpha = 1 - age * age;
    ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.rot + s * 9); ctx.fillRect(-size / 2, -size / 2, size, size); ctx.restore();
  }
  // 素材のかけら: 弧を描いて自機へ
  for (let i = pickups.length - 1; i >= 0; i--){
    const p = pickups[i], age = (now - p.t) / p.life;
    if (age >= 1){ pickups.splice(i, 1); continue; }
    const e = age * age * (3 - 2 * age);
    const dx = player.x - p.x, dy = player.y - p.y, len = Math.hypot(dx, dy) || 1;
    const arc = Math.sin(age * Math.PI) * Math.min(40, len * 0.4) * p.side;
    const wx = p.x + dx * e - dy / len * arc, wy = p.y + dy * e + dx / len * arc;
    const sx = toScreenX(wx), sy = toScreenY(wy), size = Math.max(3, 7 * Math.min(1.2, z)) * (1 - age * 0.5);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.c; ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1; ctx.strokeRect(sx - size / 2, sy - size / 2, size, size);
  }
  // 火花 (加算合成で光らせる)
  ctx.globalCompositeOperation = "lighter";
  for (let i = sparks.length - 1; i >= 0; i--){
    const p = sparks[i], ms = now - p.t, age = ms / p.life;
    if (age >= 1){ sparks.splice(i, 1); continue; }
    const s = ms / 1000, sx = toScreenX(p.x + p.vx * s), sy = toScreenY(p.y + p.vy * s);
    ctx.globalAlpha = 1 - age;
    if (p.c){ ctx.fillStyle = p.c; const q = Math.max(1.5, 3 * z); ctx.fillRect(sx - q / 2, sy - q / 2, q, q); }
    else { const q = Math.max(5, 12 * z) * (1 - age * 0.6); ctx.drawImage(sparkSpr, sx - q / 2, sy - q / 2, q, q); }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}
