"use strict";
/* =========================================================
   ui/minimap.js - ミニマップ
   惑星を中心に大きく映し (掘った跡も見える)、自機が惑星から離れたら宙域全体まで引く。
   宇宙基地はシアンの四角 (入港中は明るく)、残骸 (落とした積み荷) は点滅する赤い菱形、サブ機は紫の三角 (4 機まで。game/sub.js)
   ========================================================= */

const mmCv = $("minimap"), mm = mmCv.getContext("2d");
let mmSize = 0, mmDpr = 0, mmRange = 0;

function drawMinimap(){
  const size = mmCv.clientWidth, dpr = DPR;
  if (!size) return;   // 非表示中
  if (size !== mmSize || dpr !== mmDpr){
    mmSize = size; mmDpr = dpr;
    mmCv.width = Math.round(size * dpr); mmCv.height = Math.round(size * dpr);
  }
  mm.setTransform(dpr, 0, 0, dpr, 0, 0);
  mm.clearRect(0, 0, size, size);
  const c = size / 2;
  // 映す範囲 (中心からの半径): 惑星の上の宇宙基地まで。自機がそれより外にいたら自機まで入るように広げる (なめらかに)
  const planetW = (SEA + 84) * BS, want = Math.max(planetW, Math.hypot(player.x, player.y) * 1.12);
  mmRange = mmRange ? mmRange + (want - mmRange) * 0.08 : want;
  const k = (c - 6) / mmRange;

  // 宙域の縁
  if (WORLD_R * k < c * 1.5){
    mm.strokeStyle = "rgba(255,90,74,.6)"; mm.lineWidth = 1;
    mm.beginPath(); mm.arc(c, c, WORLD_R * k, 0, Math.PI * 2); mm.stroke();
  }
  // 大気と惑星 (縮小画像)
  const pr = SEA * BS * k;
  const g = mm.createRadialGradient(c, c, pr * 0.92, c, c, pr * 1.3);
  g.addColorStop(0, "rgba(110,190,255,.45)"); g.addColorStop(1, "rgba(110,190,255,0)");
  mm.fillStyle = g; mm.beginPath(); mm.arc(c, c, pr * 1.3, 0, Math.PI * 2); mm.fill();
  const s = D * BS * k;
  mm.imageSmoothingEnabled = true;
  mm.drawImage(planetCv, c + g2w(0) * k, c + g2w(0) * k, s, s);

  // 宇宙基地 (外壁の大きさの四角。小さすぎるときは 7 × 5)
  const bw = Math.max(7, BASE_HALF_W * 2 * k), bh = Math.max(5, (BASE_BOT - BASE_TOP) * k);
  const bx = c + BASE_X * k - bw / 2, by = c + (BASE_Y + (BASE_TOP + BASE_BOT) / 2) * k - bh / 2;
  mm.fillStyle = base.docked ? "#7df9ff" : "rgba(125,249,255,.6)";
  mm.fillRect(bx, by, bw, bh);
  mm.strokeStyle = "rgba(255,255,255,.75)"; mm.lineWidth = 1;
  mm.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);

  // 残骸 (耐久切れで落とした積み荷): 点滅する赤い菱形
  if (hasWreck()){
    const wx = c + state.wreckX * k, wy = c + state.wreckY * k;
    mm.globalAlpha = 0.55 + 0.45 * Math.sin(performance.now() / 180);
    mm.fillStyle = "#ff5a4d";
    mm.beginPath(); mm.moveTo(wx, wy - 4.5); mm.lineTo(wx + 4.5, wy); mm.lineTo(wx, wy + 4.5); mm.lineTo(wx - 4.5, wy); mm.closePath(); mm.fill();
    mm.globalAlpha = 1;
  }

  // サブ機 (基地の外にいるとき): 紫の三角
  for (let q = 0; q < SUB_MAX; q++){
    const s = subs[q];
    if (!s.S || s.docked) continue;
    const sx = c + s.x * k, sy = c + s.y * k, a = s.angle;
    mm.fillStyle = s.mode === SUB_M.RESCUE ? "#ff5a4d" : "#c79bff";
    mm.beginPath();
    mm.moveTo(sx + Math.cos(a) * 4.5, sy + Math.sin(a) * 4.5);
    mm.lineTo(sx + Math.cos(a + 2.5) * 3.4, sy + Math.sin(a + 2.5) * 3.4);
    mm.lineTo(sx + Math.cos(a - 2.5) * 3.4, sy + Math.sin(a - 2.5) * 3.4);
    mm.closePath(); mm.fill();
  }
  // 画面に映っている範囲
  const px = c + player.x * k, py = c + player.y * k;
  const vw = CW / zoom * k, vh = CH / zoom * k;
  if (vw > 4 && vh > 4 && vw < size * 2){
    mm.strokeStyle = "rgba(255,255,255,.55)"; mm.lineWidth = 1;
    mm.strokeRect(px - vw / 2, py - vh / 2, vw, vh);
  }
  // 自機 (向きの付いた三角形 + 光)
  const a = player.angle;
  mm.fillStyle = "rgba(125,249,255,.3)"; mm.beginPath(); mm.arc(px, py, 6, 0, Math.PI * 2); mm.fill();
  mm.fillStyle = player.boosting ? "#7df9ff" : "#ffffff";
  mm.beginPath();
  mm.moveTo(px + Math.cos(a) * 5.5, py + Math.sin(a) * 5.5);
  mm.lineTo(px + Math.cos(a + 2.5) * 4, py + Math.sin(a + 2.5) * 4);
  mm.lineTo(px + Math.cos(a - 2.5) * 4, py + Math.sin(a - 2.5) * 4);
  mm.closePath(); mm.fill();
}
