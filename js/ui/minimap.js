"use strict";
/* =========================================================
   ui/minimap.js - ミニマップ
   惑星を中心に大きく映し (掘った跡も見える)、自機が惑星から離れたら宙域全体まで引く。
   宇宙基地はシアンの四角 (入港中は明るく)、残骸 (落とした積み荷) は点滅する赤い菱形、サブ機は紫の三角 (4 機まで。game/sub.js)
   増設基地は基地の色の四角 (建てていない場所は点線の枠)・輸送便は点、三葉虫の弱点看破の印は光る点 (game/fossil-bot.js)

   動かない部分 (宙域の縁・大気・惑星・宇宙基地) は別の画像 (mmBg) に描いておき、毎フレームはそれを貼って、
   動く印 (自機・サブ機・残骸・映っている範囲) だけを描く。描き直すのは、惑星の見た目が変わったとき (planetVer。
   掘っている間は 1 秒に 4 回まで)・映す範囲が 1% より変わったとき・入港が変わったとき・大きさが変わったとき
   ========================================================= */

const mmCv = $("minimap"), mm = mmCv.getContext("2d");
let mmSize = 0, mmDpr = 0, mmRange = 0;
const mmBg = { cv: null, g: null, ver: -1, range: 0, docked: null, at: -1e9, n: 0 };   // n = 描き直した回数 (点検用)
const MM_BG_EVERY_MS = 250;

// 動かない部分を mmBg に描く (範囲 mmRange で)
function drawMinimapBg(size, dpr, now){
  const B = mmBg;
  if (!B.cv){ B.cv = document.createElement("canvas"); B.g = B.cv.getContext("2d"); }
  const px = Math.round(size * dpr);
  if (B.cv.width !== px || B.cv.height !== px){ B.cv.width = px; B.cv.height = px; }
  const g = B.g, c = size / 2, k = (c - 6) / mmRange;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, size, size);
  // 宙域の縁
  if (WORLD_R * k < c * 1.5){
    g.strokeStyle = "rgba(255,90,74,.6)"; g.lineWidth = 1;
    g.beginPath(); g.arc(c, c, WORLD_R * k, 0, Math.PI * 2); g.stroke();
  }
  // 大気と惑星 (縮小画像)
  const pr = SEA * BS * k;
  const gr = g.createRadialGradient(c, c, pr * 0.92, c, c, pr * 1.3);
  gr.addColorStop(0, "rgba(110,190,255,.45)"); gr.addColorStop(1, "rgba(110,190,255,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, pr * 1.3, 0, Math.PI * 2); g.fill();
  const s = D * BS * k;
  g.imageSmoothingEnabled = true;
  planetFlush();
  g.drawImage(planetCv, c + g2w(0) * k, c + g2w(0) * k, s, s);
  // 宇宙基地 (外壁の大きさの四角。小さすぎるときは 7 × 5)
  const bw = Math.max(7, BASE_HALF_W * 2 * k), bh = Math.max(5, (BASE_BOT - BASE_TOP) * k);
  const bx = c + BASE_X * k - bw / 2, by = c + (BASE_Y + (BASE_TOP + BASE_BOT) / 2) * k - bh / 2;
  g.fillStyle = base.docked ? "#7df9ff" : "rgba(125,249,255,.6)";
  g.fillRect(bx, by, bw, bh);
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1;
  g.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
  B.ver = planetVer; B.range = mmRange; B.docked = base.docked; B.at = now; B.n++;
}

function drawMinimap(){
  const size = mmCv.clientWidth, dpr = DPR, now = performance.now();
  if (!size) return;   // 非表示中
  let resized = false;
  if (size !== mmSize || dpr !== mmDpr){
    mmSize = size; mmDpr = dpr; resized = true;
    mmCv.width = Math.round(size * dpr); mmCv.height = Math.round(size * dpr);
  }
  mm.setTransform(dpr, 0, 0, dpr, 0, 0);
  mm.clearRect(0, 0, size, size);
  const c = size / 2;
  // 映す範囲 (中心からの半径): 惑星の上の宇宙基地まで。自機がそれより外にいたら自機まで入るように広げる (なめらかに)
  const planetW = (SEA + 84) * BS, want = Math.max(planetW, Math.hypot(player.x, player.y) * 1.12);
  mmRange = mmRange ? mmRange + (want - mmRange) * 0.08 : want;
  const k = (c - 6) / mmRange;

  // 動かない部分: 変わったときだけ描き直し、ふだんは貼るだけ (範囲の小さな違いは拡大・縮小で合わせる)
  const B = mmBg;
  if (resized || !B.cv || B.docked !== base.docked || Math.abs(B.range / mmRange - 1) > 0.01 || (B.ver !== planetVer && now - B.at >= MM_BG_EVERY_MS))
    drawMinimapBg(size, dpr, now);
  const f = B.range / mmRange, bs = size * f;
  mm.imageSmoothingEnabled = true;
  mm.drawImage(B.cv, c - bs / 2, c - bs / 2, bs, bs);

  // 増設基地 (game/outpost.js): 建てた基地は基地の色の四角 (入港中は明るく)・建てていない場所は点線の枠・飛んでいる輸送便は点
  for (let q = 0; q < OUT_N; q++){
    const ox = c + OUT_X[q] * k, oy = c + OUT_Y[q] * k, h = Math.max(3, OUT_HALF_W * k);
    if (!outBuilt(q)){
      mm.strokeStyle = "rgba(90,169,255,.55)"; mm.lineWidth = 1; mm.setLineDash([2, 2]);
      mm.strokeRect(ox - h, oy - h, h * 2, h * 2); mm.setLineDash([]);
      continue;
    }
    mm.fillStyle = OUT_COLORS[q]; mm.globalAlpha = base.docked && base.port === q + 1 ? 1 : 0.75;
    mm.fillRect(ox - h, oy - h, h * 2, h * 2);
    mm.globalAlpha = 1; mm.strokeStyle = "rgba(255,255,255,.75)"; mm.lineWidth = 1; mm.strokeRect(ox - h - 0.5, oy - h - 0.5, h * 2 + 1, h * 2 + 1);
    if (state.out[q].fly){ const P = outFlyAt(q, state.out[q].p); mm.fillStyle = OUT_COLORS[q]; mm.fillRect(c + P.x * k - 1.5, c + P.y * k - 1.5, 3, 3); }
  }
  // 遺跡のワープ門 (建てた門の口): 虹晶の色の小さな輪 / 遺跡のゴーレム: 古代石の色の四角
  for (let e = 0; e < GATE_N * 2; e++){
    if (!gateOn(e >> 1)) continue;
    mm.strokeStyle = "#a9d6ff"; mm.lineWidth = 1.2;
    mm.beginPath(); mm.arc(c + GATE_EX[e] * k, c + GATE_EY[e] * k, 2.6, 0, Math.PI * 2); mm.stroke();
  }
  if (golemBuilt()){
    const gx = c + golem.x * k, gy = c + golem.y * k;
    mm.fillStyle = "#d9ceb4"; mm.fillRect(gx - 2, gy - 2, 4, 4);
    mm.strokeStyle = "#4cb06a"; mm.lineWidth = 1; mm.strokeRect(gx - 2.5, gy - 2.5, 5, 5);
  }
  weakMinimap(mm, c, k, now);   // 三葉虫の弱点看破で装甲が消えているブロック (game/fossil-bot.js)

  // 残骸 (耐久切れで落とした積み荷): 点滅する赤い菱形
  if (hasWreck()){
    const wx = c + state.wreckX * k, wy = c + state.wreckY * k;
    mm.globalAlpha = 0.55 + 0.45 * Math.sin(now / 180);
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
