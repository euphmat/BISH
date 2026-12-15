"use strict";
/* =========================================================
   render/blocks.js - 惑星の描画

   寄っているとき (1ブロックが DETAIL_PX 以上):
   - ブロックは素材のシート (render/block-tex.js) から位置で切り出して貼る → 同じ素材はつながって見える
   - 明るさ: 空気から遠いブロックほど暗い版を使う → 掘った穴や洞窟の縁が明るく浮かぶ
   - 空気に面した辺: 上・左に光、下・右に影。角が2辺とも空気なら丸く削る (葉・雲・崖がやわらかく見える)
   - 掘った跡には何も描かない (奥の壁は廃止 = 宇宙が見える。ユーザーの指示)
   - 光る素材 (水晶・キノコ・星核) は加算合成でにじませる
   - ネオンの星 (NEON) は角を丸めず (建物と石の四角さ)、空気に面した上・左の辺に霧に照らされた青緑の光 (neonCell)・
     大気は青緑の霧・地表の上に霧の帯 (drawNeonFog)
   - ふだんは区画ごとに焼いておいた画像 (render/chunks.js) を貼るだけ。寄りすぎのときだけ 1 つずつ描く (blockCell は両方で同じ)
   - ひび・凍り・光は毎フレーム上に描く (変わりやすいので焼かない)
   引いているとき: 1セル1px の縮小画像 (data/planet.js) を1回で描く
   ========================================================= */

const DETAIL_PX = 10;       // これより小さいと縮小画像で描く
const DETAIL_MAX_CELLS = 8000;   // 画面に入るセルがこれより多いときも縮小画像で描く (描画の重さの上限)
const ROUND_PX = 14;        // これ以上の大きさのときだけ角を丸める (小さいと見えないので省く)

/* 大気の光 (惑星の縁のまわりの青いにじみ)
   放射グラデは単位の円で1回だけ作り、変換で大きさと位置を合わせる (毎フレーム作らない)。
   画面がまるごと内側の円 (色が一定) に入っているときは、その色で塗るだけ */
let atmoGrad = null;
const ATMO_IN = 0.92, ATMO_OUT = 1.32;
// 大気の色 (ネオンの星 = 青緑の霧・外へ行くほど青く)
const ATMO_CORE = NEON ? "rgba(70,190,168,.22)" : "rgba(120,200,255,.30)";
const ATMO_STOPS = NEON ? ["rgba(60,170,150,.13)", "rgba(70,120,160,.05)", "rgba(70,120,160,0)"] : ["rgba(90,170,255,.13)", "rgba(70,140,255,.04)", "rgba(70,140,255,0)"];
function drawAtmosphere(){
  const R = SEA * BS * zoom, cx = toScreenX(0), cy = toScreenY(0);
  const dc = Math.hypot(cx - CW / 2, cy - CH / 2), half = Math.hypot(CW, CH) / 2;
  if (dc - half > R * ATMO_OUT) return;   // 画面に入っていない
  if (dc + half < R * ATMO_IN){ ctx.fillStyle = ATMO_CORE; ctx.fillRect(0, 0, CW, CH); return; }   // 画面がまるごと内側
  if (!atmoGrad){
    atmoGrad = ctx.createRadialGradient(0, 0, ATMO_IN, 0, 0, ATMO_OUT);
    atmoGrad.addColorStop(0, ATMO_CORE);
    atmoGrad.addColorStop(0.3, ATMO_STOPS[0]);
    atmoGrad.addColorStop(0.7, ATMO_STOPS[1]);
    atmoGrad.addColorStop(1, ATMO_STOPS[2]);
  }
  ctx.setTransform(R * DPR, 0, 0, R * DPR, cx * DPR, cy * DPR);
  ctx.fillStyle = atmoGrad;
  ctx.beginPath(); ctx.arc(0, 0, ATMO_OUT, 0, Math.PI * 2); ctx.fill();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

/* ネオンの星の霧の帯: 地表の少し上 (海面 − 2 〜 + 24 ブロック) に、青緑の霧が星をぐるりと包む。建物の足もとがかすむ。
   大気と同じく単位の円のグラデを 1 つ作って使い回し、輪の形だけを塗る (画面がまるごと内側・外側なら何もしない) */
const FOG_IN = (SEA - 2) / SEA, FOG_OUT = (SEA + 24) / SEA;
let fogGrad = null;
function drawNeonFog(){
  const R = SEA * BS * zoom, cx = toScreenX(0), cy = toScreenY(0);
  const dc = Math.hypot(cx - CW / 2, cy - CH / 2), half = Math.hypot(CW, CH) / 2;
  if (dc - half > R * FOG_OUT || dc + half < R * FOG_IN) return;
  if (!fogGrad){
    fogGrad = ctx.createRadialGradient(0, 0, FOG_IN, 0, 0, FOG_OUT);
    fogGrad.addColorStop(0, "rgba(120,220,200,0)");
    fogGrad.addColorStop(0.2, "rgba(130,228,206,.13)");
    fogGrad.addColorStop(0.45, "rgba(100,200,186,.08)");
    fogGrad.addColorStop(1, "rgba(80,170,170,0)");
  }
  ctx.setTransform(R * DPR, 0, 0, R * DPR, cx * DPR, cy * DPR);
  ctx.fillStyle = fogGrad;
  ctx.beginPath(); ctx.arc(0, 0, FOG_OUT, 0, Math.PI * 2); ctx.arc(0, 0, FOG_IN, 0, Math.PI * 2, true); ctx.fill();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawPlanet(now){
  drawAtmosphere();
  const bpx = BS * zoom;
  perf.chunks = 0;
  // 1ブロックずつ描くのは「小さすぎない」かつ「画面のセルが多すぎない」ときだけ (大きな画面でも重くならないように)
  const cells = Math.ceil(CW / bpx + 1) * Math.ceil(CH / bpx + 1);
  if (bpx < DETAIL_PX || cells > DETAIL_MAX_CELLS){
    perf.blocks = perf.clips = perf.glows = 0;
    ctx.imageSmoothingEnabled = bpx < 2;
    const s = D * BS * zoom;
    planetFlush();
    ctx.drawImage(planetCv, toScreenX(g2w(0)), toScreenY(g2w(0)), s, s);
    ctx.imageSmoothingEnabled = true;
    return;
  }
  const gx0 = Math.max(1, w2g(player.x + camX - CW / 2 / zoom)), gx1 = Math.min(D - 2, w2g(player.x + camX + CW / 2 / zoom));
  const gy0 = Math.max(1, w2g(player.y + camY - CH / 2 / zoom)), gy1 = Math.min(D - 2, w2g(player.y + camY + CH / 2 / zoom));
  if (gx0 > gx1 || gy0 > gy1) return;
  const wf = Math.floor(now / 300) % WATER_FRAMES;
  planetGlows.length = 0;
  blockStat.cells = blockStat.clips = 0;
  const P = Math.round(bpx * DPR);   // 1 セルの画面の実ピクセル
  if (P <= CK_PMAX && !ck.off) drawPlanetChunks(gx0, gx1, gy0, gy1, P, wf);
  else drawPlanetCells(gx0, gx1, gy0, gy1, bpx, wf);
  perf.blocks = blockStat.cells; perf.clips = blockStat.clips; perf.glows = planetGlows.length / 3;
  drawPlanetGlows(now, bpx);
}

// 寄りすぎのとき: 見えるブロックを 1 つずつ描く (見えるブロックは少ない)
function drawPlanetCells(gx0, gx1, gy0, gy1, bpx, wf){
  const edge = Math.max(1, Math.round(bpx * 0.09));
  const rad = bpx >= ROUND_PX && !NEON ? bpx * 0.34 : 0;
  const glows = planetGlows;
  ctx.imageSmoothingEnabled = false;
  for (let gy = gy0; gy <= gy1; gy++){
    const y0 = Math.floor(toScreenY(g2w(gy))), h = Math.floor(toScreenY(g2w(gy + 1))) - y0;
    for (let gx = gx0; gx <= gx1; gx++){
      const i = gy * D + gx, m = ORIG[i];
      if (!m || DEAD[i]) continue;   // 空気 (掘った跡も): 何も描かない
      const x0 = Math.floor(toScreenX(g2w(gx))), w = Math.floor(toScreenX(g2w(gx + 1))) - x0;
      const clip = blockCell(ctx, i, x0, y0, w, h, edge, rad, wf);
      blockMarks(i, x0, y0, w, h);
      if (clip) ctx.restore();
      if (MATS[m].glow && glows.length < 600) glows.push(x0 + w / 2, y0 + h / 2, m);
    }
  }
  ctx.imageSmoothingEnabled = true;
}

/* 1 つのブロック (絵・空気に面した辺の光と影・地圧の暗さ) を g の (x0, y0, w, h) に描く。
   惑星の作り置きの画像 (render/chunks.js) と、寄りすぎのときの 1 つずつの描画の両方で使う (見た目を同じにするため)。
   edge = 辺の光と影の太さ / rad = 角の丸み (0 = 丸めない) / wf = 水のコマ。
   角を丸めるときは clip したまま true を返す (呼ぶ側が restore する) */
const blockStat = { cells: 0, clips: 0 };   // このフレームに描いたブロック / 角を丸めた数
const BLOCK_RADII = [0, 0, 0, 0];
function blockCell(g, i, x0, y0, w, h, edge, rad, wf){
  const m = ORIG[i];
  if (NEON) return neonCell(g, i, m, x0, y0, w, h, edge, wf);
  const up = cellAlive(i - D), dn = cellAlive(i + D), lf = cellAlive(i - 1), rt = cellAlive(i + 1);
  const tl = rad && !up && !lf, tr = rad && !up && !rt, br = rad && !dn && !rt, bl = rad && !dn && !lf;
  const clip = !!(tl || tr || br || bl);
  blockStat.cells++;
  if (clip){
    blockStat.clips++;
    BLOCK_RADII[0] = tl ? rad : 0; BLOCK_RADII[1] = tr ? rad : 0; BLOCK_RADII[2] = br ? rad : 0; BLOCK_RADII[3] = bl ? rad : 0;
    g.save(); g.beginPath(); g.roundRect(x0, y0, w, h, BLOCK_RADII); g.clip();
  }
  g.drawImage(sheetOf(m, wf).lv[lightLevel(i)], (i % D & 3) * TILE, (((i / D) | 0) & 3) * TILE, TILE, TILE, x0, y0, w, h);
  if (!up || !lf){ g.fillStyle = "rgba(255,255,255,.22)"; if (!up) g.fillRect(x0, y0, w, edge); if (!lf) g.fillRect(x0, y0, edge, h); }
  if (!dn || !rt){ g.fillStyle = "rgba(0,0,0,.36)"; if (!dn) g.fillRect(x0, y0 + h - edge, w, edge); if (!rt) g.fillRect(x0 + w - edge, y0, edge, h); }
  if (LIGHT[i] === 1 && layers.press[LAYER[i]] > 0){ g.fillStyle = "rgba(8,4,26,.42)"; g.fillRect(x0, y0, w, h); }   // 地圧がかかっている (まだ歯が立たない) 地層: 掘り出した面を暗く
  return clip;
}
/* ネオンの星 (NEON) のブロック: 角は丸めない (建物と切り石の四角さ)。空気に面した上・左の辺は霧に照らされた青緑の光
   (光る素材は自分の光の色 = rim)、下・右は深い影 (霧の夜の濃い影)。地圧の暗さはふつうの星と同じ */
const NEON_RIM = "rgba(150,240,222,.32)";
for (const M of MAT_LIST) M.rim = M.glow ? `rgba(${M.glow},.8)` : NEON_RIM;
function neonCell(g, i, m, x0, y0, w, h, edge, wf){
  const up = cellAlive(i - D), dn = cellAlive(i + D), lf = cellAlive(i - 1), rt = cellAlive(i + 1);
  blockStat.cells++;
  g.drawImage(sheetOf(m, wf).lv[lightLevel(i)], (i % D & 3) * TILE, (((i / D) | 0) & 3) * TILE, TILE, TILE, x0, y0, w, h);
  if (!dn || !rt){ g.fillStyle = "rgba(2,8,12,.5)"; if (!dn) g.fillRect(x0, y0 + h - edge * 2, w, edge * 2); if (!rt) g.fillRect(x0 + w - edge * 2, y0, edge * 2, h); }
  if (!up || !lf){ g.fillStyle = MATS[m].rim; if (!up) g.fillRect(x0, y0, w, edge); if (!lf) g.fillRect(x0, y0, edge, h); }
  if (LIGHT[i] === 1 && layers.press[LAYER[i]] > 0){ g.fillStyle = "rgba(4,14,18,.42)"; g.fillRect(x0, y0, w, h); }
  return false;
}
// ブロックの上に毎フレーム描くもの: ひび (削れている) と霜 (凍っている)。ctx の (x0, y0, w, h) に
function blockMarks(i, x0, y0, w, h){
  const r = HP[i] / MAXHP[i];
  if (r < 0.999) ctx.drawImage(crackTex[r > 0.66 ? 0 : r > 0.33 ? 1 : 2], x0, y0, w, h);
  if (FROZEN[i]) drawFrostCell(i, x0, y0, w, h);   // 凍っている (render/art-nature.js)
}

// --- 光る素材 (加算合成) ---
function drawPlanetGlows(now, bpx){
  const glows = planetGlows;
  if (!glows.length) return;
  ctx.globalCompositeOperation = "lighter";
  const pulse = 0.8 + 0.2 * Math.sin(now / 520), s = bpx * 2.8;
  for (let k = 0; k < glows.length; k += 3){
    ctx.globalAlpha = pulse * (0.75 + 0.25 * Math.sin(now / 340 + glows[k] * 0.05));
    ctx.drawImage(glowSpr(MATS[glows[k + 2]].glow), glows[k] - s / 2, glows[k + 1] - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
const planetGlows = [];   // 光る素材の位置 (毎フレーム使い回す: x, y, 素材 の3つ組。画面 px)
// 素材のシート (水はいまのコマ)
const sheetOf = (m, wf) => { const t = texSheet(m); return t.frames ? t.frames[wf] : t; };

// 角丸の矩形が無い古いブラウザ: 角は丸めずに描く
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h){ this.rect(x, y, w, h); };
}
