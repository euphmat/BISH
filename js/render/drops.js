"use strict";
/* =========================================================
   render/drops.js - 飛び散った素材 (game/drops.js) と、自機の吸引範囲の輪を描く

   素材のアイコン (svg/materials.js の mat/<キー>) を、素材ごとに初めて要るときに svgBake で焼き、drawImage するだけ。
   出た瞬間はぽんとふくらみ、止まっているものはゆっくり上下に揺れる。拾わない素材 (state.skip) は薄く描く。
   山 (何個かまとまったもの) は少し大きく、後ろにもう1つ重ねて描く。
   フラグメント (DROP_FRAG。game/crystal.js) は ui/frag を焼いたもので、ゆっくりまたたく。
   見るのは画面に入る区画 (止まっているもの) と、動いているものの並びだけ。
   画面に DROP_DRAW_CAP より多いときは、一定の間引き (k 個に1つ) で描く。毎フレーム配列もオブジェクトも作らない
   ========================================================= */

const DROP_SIZE = 26;          // 画面に描く大きさ (ワールド単位)
const DROP_DRAW_CAP = 2500;    // 1フレームに描く数の上限
const dropArt = new Array(MATS.length);   // 素材の番号 → 焼いたアイコン
let dropFragArt = null;                   // フラグメント (初めて要るときに焼く)
const DROP_FRAG_SIZE = 0.72;              // フラグメントの大きさ (素材のアイコンは 48 の枠に余白があるので、それに合わせて小さく)
const dropView = { x0: 0, y0: 0, x1: 0, y1: 0, size: 0, step: 1, k: 0, n: 0, now: 0 };

// i を描く (間引きの番が来たときだけ)。count = true なら画面に入る数を数えるだけ
function dropDrawOne(i, count){
  const D_ = drops, V = dropView, x = D_.x[i], y = D_.y[i];
  if (x < V.x0 || x > V.x1 || y < V.y0 || y > V.y1) return;
  if (count){ V.n++; return; }
  if (V.k++ % V.step) return;
  const mi = D_.m[i], st = D_.st[i], size = V.size, now = V.now;
  const fr = mi === DROP_FRAG, gm = dropIsGem(mi);
  const A = fr ? dropFragArt || (dropFragArt = svgBake("ui/frag", 5))
    : dropArt[mi] || (dropArt[mi] = dropIsSword(mi) ? svgBake(SWORD_KEYS[mi - DROP_SWORD] ? "sword/" + SWORD_KEYS[mi - DROP_SWORD] : "ui/sword", 2.5) : svgBake(gm ? "gem/" + GEM_KEYS[mi - DROP_GEM] : "mat/" + MATS[mi].key, 2.5));   // (秘宝は武器の絵で落ちている)
  if (!A.ready) return;
  // 出た瞬間はふくらむ (0.18秒) / 止まっていると揺れる / 吸い寄せられると少し縮む / 山は少し大きい
  const age = (now - D_.born[i]) / 180, c = D_.cnt[i];
  let s = age < 1 ? 0.5 + 0.7 * Math.sin(age * 2.2) : 1;
  const sx = toScreenX(x);
  let sy = toScreenY(y);
  if (st === 2) sy += Math.sin(now / 420 + D_.ph[i]) * size * 0.08;
  else if (st === 3) s *= 0.85;
  if (c > 1) s *= 1 + Math.min(0.5, Math.log2(c) * 0.08);
  if (fr) s *= DROP_FRAG_SIZE * (1 + 0.08 * Math.sin(now / 160 + D_.ph[i]));
  else if (gm) s *= (dropIsSword(mi) ? 1.7 : 1.25) + 0.1 * Math.sin(now / 150 + D_.ph[i]);   // 宝石は少し大きく、またたく (秘宝はもっと大きく)
  const w = size * s, h = w * A.h / A.w, need = w / A.w * DPR, sc = A.sc;
  let k = sc.length - 1;
  while (k > 0 && sc[k] < need) k--;
  ctx.globalAlpha = dropSkipped(mi) ? 0.4 : 1;
  if (c > 1 && V.step === 1){ ctx.drawImage(A.lv[k], sx - w * 0.78, sy - h * 0.62, w * 0.85, h * 0.85); perf.drops++; }   // 山: 後ろにもう1つ
  ctx.drawImage(A.lv[k], sx - w / 2, sy - h / 2, w, h);
  perf.drops++;
}

// 画面に入る区画の止まっているものと、動いているもの全部を回る
function dropEachVisible(count){
  const D_ = drops, V = dropView;
  const cx0 = dropChunkC(V.x0), cx1 = dropChunkC(V.x1), cy0 = dropChunkC(V.y0), cy1 = dropChunkC(V.y1);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++)
    for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0; j = D_.nx[j]) dropDrawOne(j, count);
  for (let k = 0; k < D_.actN; k++) dropDrawOne(D_.act[k], count);
}

function drawDrops(now){
  const D_ = drops, V = dropView;
  perf.drops = 0;
  // 吸い寄せている間は、自機の吸引範囲を薄い輪で出す
  if (D_.magN > 0){
    ctx.strokeStyle = "rgba(125,249,255,.22)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(CW / 2, CH / 2, dropMagR() * zoom, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
  }
  if (!D_.n) return;
  const size = Math.max(9, DROP_SIZE * zoom), pad = size / zoom;
  V.x0 = player.x + camX - CW / 2 / zoom - pad; V.x1 = player.x + camX + CW / 2 / zoom + pad;
  V.y0 = player.y + camY - CH / 2 / zoom - pad; V.y1 = player.y + camY + CH / 2 / zoom + pad;
  V.size = size; V.now = now;
  V.n = 0; dropEachVisible(true);
  if (!V.n) return;
  V.step = Math.ceil(V.n / DROP_DRAW_CAP); V.k = 0;
  dropEachVisible(false);
  ctx.globalAlpha = 1;
}
