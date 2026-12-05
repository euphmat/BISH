"use strict";
/* =========================================================
   render/draw.js - 1フレームの描画
   奥から: 星 (視差) → 空の遠景 (はじまりの星は星雲と環のある星・ネオンの星は霧の宙域と青白い月) → 宙域の格子 → 惑星 → (ネオンの星は霧の帯) → 宇宙基地 (render/base.js) → 残骸 → 飛び散った素材 → 宙域の縁 → 高速移動の演出 → サブ機 → ボット・ボム → 自機と装備 → 採掘の演出
           → スピードライン → 与ダメージの数字 → 自機のまわりの計器 (render/ship-gauge.js) → 救難の演出 → 画面の端の印 (宇宙基地: そろそろ帰る頃・満載 / 残骸)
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
const STAR_NEON_COLS = ["#7fd8c8", "#ffe2b0", "#ff8a5a"];   // ネオンの星: 層ごとに青緑・淡い金・熾火の橙 (霧の夜に舞う火の粉)
const STAR_ORI_COLS = ["#c9d4ff", "#ffe3f4", "#fff4d6"];    // はじまりの星: 層ごとに淡い青・桃・クリーム (やさしい夜空)
function drawStars(){
  for (let li = 0; li < STAR_LAYERS.length; li++){
    const L = STAR_LAYERS[li];
    ctx.fillStyle = (NEON ? STAR_NEON_COLS : STAR_ORI_COLS)[li];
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

/* ---------- ネオンの星の空: 霧の宙域と青白い月 (ユーザーの指示: Ender Magnolia を参考に) ----------
   青緑の霧の雲 (やわらかい楕円を重ねる。ところどころ深い緑とかすかなマゼンタ) と、霧の帯のかかった大きな青白い月。
   初めて描くときに 1 枚の画像 (1024px) へ焼き、毎フレームは引きのばして貼るだけ。惑星の北の左上の遠く (光は左上から) に、星より少し強い視差で */
const NEON_SKY_X = -5200, NEON_SKY_Y = -8200, NEON_SKY_F = 0.05, NEON_SKY_PX = 1500;
let neonSky = null;
// 空の絵の部品: 縁がやわらかく消える楕円 (焼くときだけ使う)
function skyBlob(g, x, y, rx, ry, rgb, a){
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  rg.addColorStop(0, `rgba(${rgb},${a})`); rg.addColorStop(0.55, `rgba(${rgb},${(a * 0.45).toFixed(3)})`); rg.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
}
function bakeNeonSky(){
  const c = newCanvas(1024), g = c.getContext("2d");
  const blob = (x, y, rx, ry, rgb, a) => skyBlob(g, x, y, rx, ry, rgb, a);
  // 霧の雲
  for (let k = 0; k < 30; k++){
    const x = 512 + (hash2(k, 1, 77) - 0.5) * 820, y = 540 + (hash2(k, 2, 77) - 0.5) * 560, rx = 110 + hash2(k, 3, 77) * 230;
    const rgb = k % 9 === 0 ? "190,70,170" : k % 3 === 0 ? "34,110,100" : "80,180,160";
    blob(x, y, rx, rx * (0.35 + hash2(k, 4, 77) * 0.3), rgb, 0.07 + hash2(k, 5, 77) * 0.07);
  }
  // 月の後光
  const mx = 600, my = 360, R = 118;
  blob(mx, my, 330, 330, "150,250,225", 0.2);
  // 月: 左上から光の当たった青白い円・海 (暗い斑)・クレーター
  const lg = g.createRadialGradient(mx - R * 0.4, my - R * 0.45, R * 0.1, mx, my, R * 1.05);
  lg.addColorStop(0, "#f6fffb"); lg.addColorStop(0.45, "#bfe8de"); lg.addColorStop(0.85, "#6aa39c"); lg.addColorStop(1, "#3f6e6c");
  g.fillStyle = lg; g.beginPath(); g.arc(mx, my, R, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(mx, my, R, 0, Math.PI * 2); g.clip();
  for (let k = 0; k < 7; k++){   // 海
    const a = hash2(k, 6, 78) * Math.PI * 2, d = hash2(k, 7, 78) * R * 0.7;
    blob(mx + Math.cos(a) * d, my + Math.sin(a) * d, 22 + hash2(k, 8, 78) * 34, 18 + hash2(k, 9, 78) * 22, "60,110,110", 0.35);
  }
  g.lineWidth = 2;
  for (let k = 0; k < 16; k++){   // クレーター (下に影・上につや)
    const a = hash2(k, 10, 78) * Math.PI * 2, d = Math.sqrt(hash2(k, 11, 78)) * R * 0.85, cr = 4 + hash2(k, 12, 78) * 11;
    const x = mx + Math.cos(a) * d, y = my + Math.sin(a) * d;
    g.fillStyle = "rgba(40,80,84,.32)"; g.beginPath(); g.arc(x, y, cr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(240,255,250,.35)"; g.beginPath(); g.arc(x, y, cr, Math.PI * 1.1, Math.PI * 1.75); g.stroke();
  }
  g.restore();
  // 月にかかる霧の帯 (横に細長く)
  for (let k = 0; k < 4; k++) blob(mx - 40 + k * 50, my + 30 + k * 26 - 40, 220, 26, "170,240,225", 0.16);
  return c;
}
function drawNeonSky(){
  const sx = CW / 2 + (NEON_SKY_X - player.x - camX) * NEON_SKY_F, sy = CH / 2 + (NEON_SKY_Y - player.y - camY) * NEON_SKY_F, h = NEON_SKY_PX / 2;
  if (sx + h < 0 || sx - h > CW || sy + h < 0 || sy - h > CH) return;
  if (!neonSky) neonSky = bakeNeonSky();
  ctx.drawImage(neonSky, sx - h, sy - h, NEON_SKY_PX, NEON_SKY_PX);
}

/* ---------- はじまりの星の空: 星雲と、環のある遠い星 (ユーザーの指示: わくわくする世界観) ----------
   紫・青・桃色の星雲 (やわらかい楕円を重ねる)・十字にきらめく星・パステルの縞と環のある大きな星と、ミント色の小さな月。
   ネオンの星の空と同じく、初めて描くときに 1 枚の画像 (1024px) へ焼き、毎フレームは引きのばして貼るだけ。惑星の北の左上の遠く (光は左上から) */
const ORI_SKY_X = -4800, ORI_SKY_Y = -7600, ORI_SKY_F = 0.05, ORI_SKY_PX = 1700;
let oriSky = null;
function bakeOriSky(){
  const c = newCanvas(1024), g = c.getContext("2d"), TAU = Math.PI * 2;
  // 星雲: 左下から右上へ流れる帯に、紫・青・桃・青緑の雲を重ねる
  const NEB = ["150,95,255", "90,140,255", "255,125,205", "110,225,225"];
  for (let k = 0; k < 34; k++){
    const u = hash2(k, 1, 91), x = 90 + u * 840 + (hash2(k, 2, 91) - 0.5) * 160, y = 900 - u * 760 + (hash2(k, 3, 91) - 0.5) * 220, rx = 80 + hash2(k, 4, 91) * 200;
    skyBlob(g, x, y, rx, rx * (0.4 + hash2(k, 5, 91) * 0.4), NEB[k % 7 === 0 ? 3 : k % 3 === 0 ? 2 : k % 2], 0.06 + hash2(k, 6, 91) * 0.08);
  }
  // 小さな星くず
  for (let k = 0; k < 160; k++){
    const u = hash2(k, 7, 91), x = 60 + u * 900 + (hash2(k, 8, 91) - 0.5) * 300, y = 920 - u * 800 + (hash2(k, 9, 91) - 0.5) * 300;
    g.globalAlpha = 0.25 + hash2(k, 10, 91) * 0.6; g.fillStyle = k % 5 ? "#ffffff" : "#ffd6f0";
    g.beginPath(); g.arc(x, y, 0.8 + hash2(k, 11, 91) * 1.4, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // 十字にきらめく星 (やわらかい光 + 4 つの細い光の筋)
  for (let k = 0; k < 12; k++){
    const x = 80 + hash2(k, 12, 92) * 860, y = 80 + hash2(k, 13, 92) * 860, L = 10 + hash2(k, 14, 92) * 18;
    skyBlob(g, x, y, L * 0.9, L * 0.9, k % 2 ? "255,225,245" : "210,225,255", 0.5);
    g.fillStyle = "rgba(255,255,255,.9)";
    g.beginPath(); g.moveTo(x - L, y); g.lineTo(x, y - L * 0.09); g.lineTo(x + L, y); g.lineTo(x, y + L * 0.09); g.fill();
    g.beginPath(); g.moveTo(x, y - L); g.lineTo(x + L * 0.09, y); g.lineTo(x, y + L); g.lineTo(x - L * 0.09, y); g.fill();
  }
  // 環のある星: 後ろ半分の環 → 星 (左上から光・パステルの縞) → 前半分の環
  const px = 360, py = 380, R = 132, rot = -0.32;
  skyBlob(g, px, py, 300, 300, "200,170,255", 0.18);
  const ring = (a0, a1) => {
    const rgs = [["255,214,236", 22, 0.5], ["214,200,255", 9, 0.75], ["255,244,220", 4, 0.85]];
    for (const [rgb, w, a] of rgs){ g.strokeStyle = `rgba(${rgb},${a})`; g.lineWidth = w; g.beginPath(); g.ellipse(px, py, R * 1.9, R * 0.46, rot, a0, a1); g.stroke(); }
  };
  ring(Math.PI, TAU);
  const pg = g.createRadialGradient(px - R * 0.45, py - R * 0.5, R * 0.1, px, py, R * 1.05);
  pg.addColorStop(0, "#fff3e6"); pg.addColorStop(0.4, "#ffc4d8"); pg.addColorStop(0.8, "#a98ae6"); pg.addColorStop(1, "#5d4a9a");
  g.fillStyle = pg; g.beginPath(); g.arc(px, py, R, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(px, py, R, 0, TAU); g.clip();
  g.translate(px, py); g.rotate(rot);
  for (let k = 0; k < 6; k++){   // 縞 (やわらかい色の帯)
    const y = -R + (k + 0.5) * R / 3 + (hash2(k, 15, 92) - 0.5) * 14, hgt = 8 + hash2(k, 16, 92) * 14;
    g.fillStyle = k % 2 ? "rgba(255,255,255,.14)" : "rgba(120,80,190,.16)";
    g.fillRect(-R, y - hgt / 2, R * 2, hgt);
  }
  g.restore();
  skyBlob(g, px - R * 0.42, py - R * 0.5, R * 0.42, R * 0.3, "255,255,255", 0.35);   // つや
  ring(0, Math.PI);
  // ミント色の小さな月
  const mx = 780, my = 650, mr = 38;
  skyBlob(g, mx, my, 110, 110, "150,240,220", 0.16);
  const mg = g.createRadialGradient(mx - mr * 0.4, my - mr * 0.45, mr * 0.1, mx, my, mr * 1.05);
  mg.addColorStop(0, "#f4fffb"); mg.addColorStop(0.5, "#aee9d8"); mg.addColorStop(1, "#4e8f93");
  g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
  for (let k = 0; k < 5; k++){   // クレーター
    const a = hash2(k, 17, 92) * TAU, d = Math.sqrt(hash2(k, 18, 92)) * mr * 0.7, cr = 3 + hash2(k, 19, 92) * 6;
    g.fillStyle = "rgba(50,110,110,.3)"; g.beginPath(); g.arc(mx + Math.cos(a) * d, my + Math.sin(a) * d, cr, 0, TAU); g.fill();
  }
  return c;
}
function drawOriSky(){
  const sx = CW / 2 + (ORI_SKY_X - player.x - camX) * ORI_SKY_F, sy = CH / 2 + (ORI_SKY_Y - player.y - camY) * ORI_SKY_F, h = ORI_SKY_PX / 2;
  if (sx + h < 0 || sx - h > CW || sy + h < 0 || sy - h > CH) return;
  if (!oriSky) oriSky = bakeOriSky();
  ctx.drawImage(oriSky, sx - h, sy - h, ORI_SKY_PX, ORI_SKY_PX);
}

// ---------- 宙域の格子 (宇宙を移動している感覚の目安。惑星の下に隠れる) ----------
function drawGrid(){
  let step = 250;
  while (step * zoom < 48) step *= 5;
  const left = player.x + camX - CW / 2 / zoom, right = player.x + camX + CW / 2 / zoom;
  const top = player.y + camY - CH / 2 / zoom, bottom = player.y + camY + CH / 2 / zoom;
  // 宙域の縁の外には描かない。画面がまるごと内側なら切り抜かない (画面いっぱいの円の切り抜きは重い)
  const clip = Math.hypot(player.x + camX, player.y + camY) + Math.hypot(CW, CH) / 2 / zoom > WORLD_R;
  ctx.save();
  if (clip){ ctx.beginPath(); ctx.arc(toScreenX(0), toScreenY(0), WORLD_R * zoom, 0, Math.PI * 2); ctx.clip(); }
  ctx.lineWidth = 1;
  for (let pass = 0; pass < 2; pass++){
    const major = pass === 1;
    ctx.strokeStyle = NEON ? (major ? "rgba(110,230,205,.09)" : "rgba(255,190,120,.035)") : major ? "rgba(125,249,255,.07)" : "rgba(255,255,255,.03)";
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

/* ---------- 残骸 (耐久切れで落とした積み荷: game/cargo.js) ----------
   コンテナの絵 (svg/ship.js の ship/pod。初めて残骸が出たときに焼く) と、脈打つ赤い輪。画面の外なら描かない */
let podArt = null;
function drawWreck(now){
  if (!hasWreck()) return;
  const S = Math.max(zoom, SHIP_MIN_ZOOM), sx = toScreenX(state.wreckX), sy = toScreenY(state.wreckY), rr = 70 * S;
  if (sx < -rr || sy < -rr || sx > CW + rr || sy > CH + rr) return;
  if (!podArt) podArt = svgBake("ship/pod", 3);
  const ph = (now % 1400) / 1400;
  ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = Math.max(1, 1.6 * S);
  ctx.globalAlpha = 0.7 * (1 - ph);
  ctx.beginPath(); ctx.arc(sx, sy, (14 + ph * 44) * S, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
  uaXf(sx, sy + Math.sin(now / 520) * 2 * S, Math.sin(now / 900) * 0.15); uaImg(podArt, 0, 0, S); uaEnd();
}

// 救難の演出: 自機から赤い輪が広がり、最後は上 (宇宙基地) から光に引き上げられる
function drawRescue(){
  if (!rescue.on) return;
  const k = 1 - rescue.t / RESCUE_SEC, cx = CW / 2, cy = CH / 2;
  ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++){
    const p = (k * 2.4 + i / 3) % 1;
    ctx.globalAlpha = 0.75 * (1 - p);
    ctx.beginPath(); ctx.arc(cx, cy, 14 + p * 110, 0, Math.PI * 2); ctx.stroke();
  }
  if (k > 0.55){
    ctx.globalAlpha = (k - 0.55) / 0.45 * 0.7; ctx.fillStyle = "#7df9ff";
    const w = 8 + (k - 0.55) * 60;
    ctx.fillRect(cx - w / 2, 0, w, cy);
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

/* 画面の外にあるもの (wx, wy) の方向を、画面の端の印で出す: 丸い札 (アイコン art) と、外を指す矢じり。
   左上の HUD の下には隠れない (HUD の外の端まで寄せる)。fast = 強い知らせ (速く脈打ち、輪が広がる) */
function drawEdgeArrow(wx, wy, color, now, art, fast){
  const bx = toScreenX(wx), by = toScreenY(wy), m = 44;
  if (bx > m && by > m && bx < CW - m && by < CH - m) return;
  const cx = CW / 2, cy = CH / 2, dx = bx - cx, dy = by - cy;
  let k = Math.min((CW / 2 - m) / Math.max(Math.abs(dx), 1e-6), (CH / 2 - m) / Math.max(Math.abs(dy), 1e-6));
  const hx = 286, hy = 204 + Math.ceil(subCount() / 2) * 28;   // HUD の右と下の端
  if (dx < 0 && dy < 0 && cx + dx * k < hx && cy + dy * k < hy) k = Math.max(0, (hx - cx) / dx, (hy - cy) / dy);
  const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), beat = 0.5 + 0.5 * Math.sin(now / (fast ? 110 : 260));
  ctx.lineWidth = 2; ctx.strokeStyle = color;
  if (fast){
    const p = now % 900 / 900;
    ctx.globalAlpha = 0.7 * (1 - p); ctx.beginPath(); ctx.arc(x, y, 17 + p * 16, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 0.88; ctx.fillStyle = "#06101a";
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 1;
  uaXf(x, y, 0); uaImg(art, -10, -10, 20 / 24);
  const o = 21 + beat * 4;
  uaXf(x, y, a); ctx.globalAlpha = 0.7 + 0.3 * beat; ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(o + 10, 0); ctx.lineTo(o, -8); ctx.lineTo(o + 3, 0); ctx.lineTo(o, 8); ctx.closePath(); ctx.fill();
  uaEnd(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
}
// いちばん近い港 (宇宙基地か増設基地。そろそろ帰る頃・満載のとき) と残骸 (あるとき) の方向
let edgeBaseArt = null, edgeWreckArt = null;
function drawEdgeArrows(now){
  if (rescue.on) return;
  const risk = riskLevel();
  if (!base.docked && (risk >= 1 || cargoFull())){
    const P = nearestPort(player.x, player.y);   // (満載のときは、格納庫が満杯でない港を選ぶまでは見ない: 近い港を指す)
    drawEdgeArrow(P.x, P.y, risk >= 2 ? "#ff6a5a" : risk ? "#ffc83d" : "#ffd60a", now, edgeBaseArt || (edgeBaseArt = svgBake("ui/base", 3)), risk >= 2);
  }
  if (hasWreck()) drawEdgeArrow(state.wreckX, state.wreckY, "#ff8a7a", now, edgeWreckArt || (edgeWreckArt = svgBake("ui/cargo", 3)), false);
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
  const sx = toScreenX(player.x), sy = toScreenY(player.y), S = shipPx(), sq = 1 - 0.3 * Math.abs(shipBank);
  if (!state.fxLow){ ctx.globalAlpha = 0.4; uaXf(sx + 4 * S, sy + 6 * S, player.angle, 1, sq); uaImg(ART.shadow, 0, 0, S); ctx.globalAlpha = 1; }
  uaXf(sx, sy, player.angle, 1, sq);
  const fl = 1 + 0.12 * Math.sin(now / 29) + 0.07 * Math.sin(now / 11.3);
  const len = (player.boosting ? 1.9 : player.moving ? 1 : 0.4) * fl, wid = player.boosting ? 0.85 : 0.6;
  uaImg(ART.flame, -18.2 * S, -7.9 * S, S * len, S * wid);
  uaImg(ART.flame, -18.2 * S, 7.9 * S, S * len, S * wid);
  uaImg(ART.ship, 0, 0, S);
  drawCoat(S);   // 耐圧コートの装甲板 (render/art-nature.js)
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const slot = SLOT_KEYS[k], a = EQUIP_ART[state.equip[slot]];
    if (a && a.draw) a.draw(SLOTS[slot], S, now, SHIP_MAIN);
  }
  uaEnd();
}
// 機体に付かない装備 (ボット。自機とサブ機の) を、ワールドの位置に描く。ボットは受け口ごとに1体。飛んでいるボムもここで
function drawEquipWorld(now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s];
    if (!c.active()) continue;
    const eq = c.eq();
    for (let k = 0; k < c.bots.length; k++){
      const b = c.bots[k], a = EQUIP_ART[eq[b.slot]];
      if (b.active && a && a.drawBot) a.drawBot(now, b);
    }
  }
  drawBombs(now);     // 飛んでいるボムと爆発・毒の雲 (render/art.js)
  drawShots(now);     // 飛び道具の弾としぶき (render/art.js)
  drawThrows(now);    // ブーメランと雪玉 (render/art-nature.js)
  drawRays(now);      // フロストレイの光線 (render/art-nature.js)
  drawMoss(now);      // 苔の灯・飛ぶ胞子 (render/art-deep.js)
  drawHammers(now);   // 機体のまわりを回る岩盤ハンマー (render/art-deep.js)
  drawVolt(now);      // 導線ドリルの電気 (render/art-deep.js)
  drawPrisms(now);    // プリズム砲の跳ね返る光線 (render/art-deep.js)
  drawMirrors(now);   // ミラーボール (render/art-deep.js)
  drawAwake(now);     // 覚醒の追加効果: 飛ぶもの・残るもの・爆発・連鎖雷 (render/awake-fx.js)
  drawThunder(now);   // 覚醒したボットの大きな雷 (render/art.js)
  drawFlowerFly(now); // フラワーボットが吸い込んで、持ち主の船へ送る素材 (render/art.js)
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
  hitCam(now);   // 画面の揺れ (game/hitstop.js)
  ctx.fillStyle = NEON ? "#030d0e" : "#05040f"; ctx.fillRect(0, 0, CW, CH);
  drawStars();
  if (NEON) drawNeonSky();   // ネオンの星の霧の宙域と月
  else drawOriSky();         // はじまりの星の星雲と環のある星
  drawGrid();
  drawPlanet(now);
  if (NEON) drawNeonFog();   // 地表をかすませる霧の帯 (render/blocks.js)
  drawBase(now);      // 宇宙基地 (render/base.js)
  drawOutposts(now);  // 増設基地と輸送便 (render/outpost.js)
  drawMuseum(now);    // 化石の博物館 (宇宙基地の上: render/museum.js)
  drawCannon(now);    // 星核砲 (宇宙基地と博物館の間: render/cannon.js)
  drawSonar(now);     // 三葉虫のソナーの輪と、見つけた鉱石の印 (render/museum.js)
  drawWreck(now);
  drawDrops(now);     // 飛び散った素材 (render/drops.js)
  drawWorldEdge();
  drawBoostFx(now);
  drawSub(now);       // サブ機 (render/sub.js)
  drawEquipWorld(now);
  drawPlayerShip(now);
  drawHitFx(now);     // 砕けたブロックの光 (game/hitstop.js)
  drawFx(now);
  drawFossilFx(now);  // 化石の部位を見つけた所に浮かぶ骨 (render/museum.js)
  drawCrystalGlint(now);   // 大水晶を削る接点の光 (render/crystal-fx.js)
  if (player.boosting && !state.fxLow) drawSpeedLines(now);
  drawDmgPops(now);   // 与ダメージの数字 (render/dmg-pop.js)
  drawShipGauge(now); // 自機のまわりの計器 (耐久・積み荷。要るときだけ: render/ship-gauge.js)
  drawRescue();
  drawEdgeArrows(now);
}
