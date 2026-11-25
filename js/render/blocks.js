"use strict";
/* =========================================================
   render/blocks.js - 惑星の描画

   寄っているとき (1ブロックが DETAIL_PX 以上):
   - ブロックは素材のシート (render/block-tex.js) から位置で切り出して貼る → 同じ素材はつながって見える
   - 明るさ: 空気から遠いブロックほど暗い版を使う → 掘った穴や洞窟の縁が明るく浮かぶ
   - 空気に面した辺: 上・左に光、下・右に影。角が2辺とも空気なら丸く削る (葉・雲・崖がやわらかく見える)
   - 掘った跡・洞窟は「奥の壁」(暗い版) を描き、手前の壁が落とす影を付ける
   - 光る素材 (水晶・キノコ・星核) は加算合成でにじませる
   引いているとき: 1セル1px の縮小画像 (data/planet.js) を1回で描く
   ========================================================= */

const DETAIL_PX = 10;       // これより小さいと縮小画像で描く
const DETAIL_MAX_CELLS = 8000;   // 画面に入るセルがこれより多いときも縮小画像で描く (描画の重さの上限)
const ROUND_PX = 14;        // これ以上の大きさのときだけ角を丸める (小さいと見えないので省く)

// 大気の光 (惑星の縁のまわりの青いにじみ)
function drawAtmosphere(){
  const R = SEA * BS * zoom, cx = toScreenX(0), cy = toScreenY(0);
  if (Math.hypot(cx - CW / 2, cy - CH / 2) - Math.hypot(CW, CH) / 2 > R * 1.32) return;   // 画面に入っていない
  const g = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.32);
  g.addColorStop(0, "rgba(120,200,255,.30)");
  g.addColorStop(0.3, "rgba(90,170,255,.13)");
  g.addColorStop(0.7, "rgba(70,140,255,.04)");
  g.addColorStop(1, "rgba(70,140,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2); ctx.fill();
}

function drawPlanet(now){
  drawAtmosphere();
  const bpx = BS * zoom;
  // 1ブロックずつ描くのは「小さすぎない」かつ「画面のセルが多すぎない」ときだけ (大きな画面でも重くならないように)
  const cells = Math.ceil(CW / bpx + 1) * Math.ceil(CH / bpx + 1);
  if (bpx < DETAIL_PX || cells > DETAIL_MAX_CELLS){
    perf.blocks = perf.clips = perf.glows = 0;
    ctx.imageSmoothingEnabled = bpx < 2;
    const s = D * BS * zoom;
    ctx.drawImage(planetCv, toScreenX(g2w(0)), toScreenY(g2w(0)), s, s);
    ctx.imageSmoothingEnabled = true;
    return;
  }
  const gx0 = Math.max(1, w2g(player.x - CW / 2 / zoom)), gx1 = Math.min(D - 2, w2g(player.x + CW / 2 / zoom));
  const gy0 = Math.max(1, w2g(player.y - CH / 2 / zoom)), gy1 = Math.min(D - 2, w2g(player.y + CH / 2 / zoom));
  if (gx0 > gx1 || gy0 > gy1) return;
  const wf = Math.floor(now / 300) % WATER_FRAMES;
  const edge = Math.max(1, Math.round(bpx * 0.09)), pit = Math.max(2, Math.round(bpx * 0.32));
  const rad = bpx >= ROUND_PX ? bpx * 0.34 : 0;
  const glows = planetGlows;
  glows.length = 0;
  let nBlocks = 0, nClips = 0;
  ctx.imageSmoothingEnabled = false;
  for (let gy = gy0; gy <= gy1; gy++){
    const y0 = Math.floor(toScreenY(g2w(gy))), h = Math.floor(toScreenY(g2w(gy + 1))) - y0, sy = (gy & 3) * TILE;
    for (let gx = gx0; gx <= gx1; gx++){
      const i = gy * D + gx, m = ORIG[i], bk = BACK[i];
      if (!m && !bk) continue;
      const x0 = Math.floor(toScreenX(g2w(gx))), w = Math.floor(toScreenX(g2w(gx + 1))) - x0, sx = (gx & 3) * TILE;
      const up = cellAlive(i - D), dn = cellAlive(i + D), lf = cellAlive(i - 1), rt = cellAlive(i + 1);

      // --- 空気 (掘った跡 / 洞窟の空洞): 奥の壁 + 手前の壁の影 ---
      if (!m || DEAD[i]){
        if (!bk) continue;   // 空の木・雲・海を掘った跡は、そのまま宇宙が見える
        ctx.drawImage(sheetOf(bk, wf).back, sx, sy, TILE, TILE, x0, y0, w, h);
        ctx.fillStyle = "rgba(0,0,0,.42)";
        if (up) ctx.fillRect(x0, y0, w, pit);
        if (lf) ctx.fillRect(x0, y0, pit, h);
        continue;
      }

      // --- ブロック ---
      const sh = sheetOf(m, wf), img = sh.lv[lightLevel(i)];
      const tl = rad && !up && !lf, tr = rad && !up && !rt, br = rad && !dn && !rt, bl = rad && !dn && !lf;
      const clip = tl || tr || br || bl;
      nBlocks++;
      if (clip){
        nClips++;
        if (bk) ctx.drawImage(sheetOf(bk, wf).back, sx, sy, TILE, TILE, x0, y0, w, h);   // 削った角から奥の壁が見える
        ctx.save(); ctx.beginPath();
        ctx.roundRect(x0, y0, w, h, [tl ? rad : 0, tr ? rad : 0, br ? rad : 0, bl ? rad : 0]);
        ctx.clip();
      }
      ctx.drawImage(img, sx, sy, TILE, TILE, x0, y0, w, h);
      if (!up || !lf){ ctx.fillStyle = "rgba(255,255,255,.22)"; if (!up) ctx.fillRect(x0, y0, w, edge); if (!lf) ctx.fillRect(x0, y0, edge, h); }
      if (!dn || !rt){ ctx.fillStyle = "rgba(0,0,0,.36)"; if (!dn) ctx.fillRect(x0, y0 + h - edge, w, edge); if (!rt) ctx.fillRect(x0 + w - edge, y0, edge, h); }
      const r = HP[i] / MAXHP[i];
      if (r < 0.999) ctx.drawImage(crackTex[r > 0.66 ? 0 : r > 0.33 ? 1 : 2], x0, y0, w, h);
      if (clip) ctx.restore();
      if (MATS[m].glow && glows.length < 600) glows.push(x0 + w / 2, y0 + h / 2, m);
    }
  }
  ctx.imageSmoothingEnabled = true;
  perf.blocks = nBlocks; perf.clips = nClips; perf.glows = glows.length / 3;

  // --- 光る素材 ---
  if (glows.length){
    ctx.globalCompositeOperation = "lighter";
    const pulse = 0.8 + 0.2 * Math.sin(now / 520), s = bpx * 2.8;
    for (let k = 0; k < glows.length; k += 3){
      ctx.globalAlpha = pulse * (0.75 + 0.25 * Math.sin(now / 340 + glows[k] * 0.05));
      ctx.drawImage(glowSpr(MATS[glows[k + 2]].glow), glows[k] - s / 2, glows[k + 1] - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
const planetGlows = [];   // 光る素材の位置 (毎フレーム使い回す: x, y, 素材 の3つ組)
// 素材のシート (水はいまのコマ)
const sheetOf = (m, wf) => { const t = texSheet(m); return t.frames ? t.frames[wf] : t; };

// 角丸の矩形が無い古いブラウザ: 角は丸めずに描く
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h){ this.rect(x, y, w, h); };
}
