"use strict";
/* =========================================================
   render/crystal-fx.js - 大水晶を削る手ごたえ (かけら・接点の光・割れる波・押し込まれて弾む)

   きっかけは game/crystal.js (crystalFxHit = 削れた / crystalFxChip = 一片が割れた・削りきった・壊れた)。数や威力には関わらない (見た目だけ)
   - かけら: 紫の結晶の破片が接点から勢いよく飛び、すぐに減速して、回りながら消える。型付き配列のリング (CSH_MAX 個。超えたら古いものを上書き)
   - 動きは「生まれた時刻」から計算する (毎フレームの更新は要らない)。絵は焼いた SVG (base/shard・base/glint) を drawImage するだけ
   - 描くのは 2 か所: かけらと波は表示板の下 (render/base.js の drawCrystalUi。削れる数を隠さない)、接点の光は自機の上 (draw.js)
   ========================================================= */

const CSH_MAX = 96, CSH_KINDS = 3, CSH_DRAG = 4.2;   // かけらの数の上限・形の数・減速の強さ (1/秒)
const csh = {
  n: 0, head: 0, total: 0,   // いま使っている枠・次に書く枠・出した数 (点検用)
  x: new Float32Array(CSH_MAX), y: new Float32Array(CSH_MAX), vx: new Float32Array(CSH_MAX), vy: new Float32Array(CSH_MAX),
  t: new Float64Array(CSH_MAX), life: new Float32Array(CSH_MAX), s: new Float32Array(CSH_MAX), rot: new Float32Array(CSH_MAX), vr: new Float32Array(CSH_MAX), k: new Uint8Array(CSH_MAX),
};
const CWV_MAX = 4;           // 割れる波の輪
const cwv = { head: 0, x: new Float32Array(CWV_MAX), y: new Float32Array(CWV_MAX), r: new Float32Array(CWV_MAX), t: new Float64Array(CWV_MAX).fill(-1e9) };
const CWV_MS = 420, CGL_MS = 130, CGL_BIG_MS = 300;   // 波・接点の光・割れたときの光の長さ
const cfx = {
  hx: 0, hy: 0, hitAt: -1e9, rot: 0,       // 最後に削れた接点と時刻
  bx: 0, by: 0, bigAt: -1e9, big: 0,       // 最後に割れた接点と時刻・強さ (1 = 一片 / 2 = 削りきった・壊れた)
  nx: 0, ny: 0,                            // 押し込まれる向き (接点 → 大水晶の中心)
  shard: null, glint: null,                // 焼いた絵 (初めて描くとき)
};

// かけらを n 個、(x, y) から外向き (a) に飛ばす
function cshSpawn(x, y, a, n, sp, size, now){
  const C = csh;
  for (let q = 0; q < n; q++){
    const i = C.head, d = a + (Math.random() - 0.5) * 2.4, v = sp * (0.35 + Math.random() * 0.9);
    C.head = (i + 1) % CSH_MAX; if (C.n < CSH_MAX) C.n++;
    C.x[i] = x; C.y[i] = y; C.vx[i] = Math.cos(d) * v; C.vy[i] = Math.sin(d) * v;
    C.t[i] = now; C.life[i] = 320 + Math.random() * 380; C.s[i] = size * (0.6 + Math.random() * 0.8);
    C.rot[i] = Math.random() * 6.28; C.vr[i] = (Math.random() - 0.5) * 18; C.k[i] = (Math.random() * CSH_KINDS) | 0;
    C.total++;
  }
}
// 接点で押し込まれる向きを覚え、外向きの角度を返す
function cfxDir(x, y){
  const dx = x - CRYSTAL_X, dy = y - CRYSTAL_Y, len = Math.hypot(dx, dy) || 1;
  cfx.nx = -dx / len; cfx.ny = -dy / len;
  return Math.atan2(dy, dx);
}
// 削れた (flow = 勢い 0〜1)
function crystalFxHit(x, y, flow, now){
  const a = cfxDir(x, y);
  cfx.hx = x; cfx.hy = y; cfx.hitAt = now; cfx.rot = Math.random() * 0.8 - 0.4;
  cshSpawn(x, y, a, state.fxLow ? 1 : 2 + Math.round(flow * 2), 190 + 90 * flow, 0.75, now);
}
// 一片が割れた (big = 1) / 削りきった・壊れた (big = 2)
function crystalFxChip(x, y, big, now){
  const a = cfxDir(x, y), W = cwv, k = W.head;
  cfx.bx = x; cfx.by = y; cfx.bigAt = now; cfx.big = big;
  W.head = (k + 1) % CWV_MAX; W.x[k] = x; W.y[k] = y; W.r[k] = big > 1 ? 110 : 60; W.t[k] = now;
  cshSpawn(x, y, a, (state.fxLow ? 4 : 12) * big, 300 + 60 * big, 1.15, now);
}
// 大水晶の絵のずれ (接点の反対へ押し込まれて戻る。ワールド単位) と、大きさの弾み
const crystalPunch = now => {
  const t = now - cfx.hitAt, b = now - cfx.bigAt;
  let p = t >= 0 && t < 160 ? 1.3 * (1 - t / 160) : 0;
  if (b >= 0 && b < 320) p += 2.2 * cfx.big * (1 - b / 320) * Math.cos(b / 320 * 9);
  return p;
};
const crystalPop = now => {
  const b = now - cfx.bigAt;
  return b >= 0 && b < 320 ? 1 + 0.03 * cfx.big * (1 - b / 320) * Math.sin(b / 320 * 9 + 0.6) : 1;
};

// かけらと波 (表示板の下)
function drawCrystalShards(now){
  const C = csh, S = zoom;
  if (!cfx.shard){
    cfx.shard = []; for (let k = 0; k < CSH_KINDS; k++) cfx.shard.push(svgBake("base/shard", 4, { k }, k));
    cfx.glint = svgBake("base/glint", 3);
  }
  // 波: 白 → 紫の輪が広がる
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < CWV_MAX; k++){
    const p = (now - cwv.t[k]) / CWV_MS;
    if (p < 0 || p >= 1) continue;
    const e = 1 - (1 - p) * (1 - p) * (1 - p);
    ctx.globalAlpha = 0.55 * (1 - p); ctx.strokeStyle = "#c79bff"; ctx.lineWidth = Math.max(1, 5 * (1 - p) * S);
    ctx.beginPath(); ctx.arc(toScreenX(cwv.x[k]), toScreenY(cwv.y[k]), (6 + cwv.r[k] * e) * S, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
  // かけら
  let live = 0;
  for (let i = 0; i < C.n; i++){
    const ms = now - C.t[i], p = ms / C.life[i];
    if (p < 0 || p >= 1) continue;
    live++;
    const s = ms / 1000, d = (1 - Math.exp(-CSH_DRAG * s)) / CSH_DRAG, q = C.s[i] * (1 - 0.6 * p * p) * S;
    ctx.globalAlpha = 1 - p * p;
    uaXf(toScreenX(C.x[i] + C.vx[i] * d), toScreenY(C.y[i] + C.vy[i] * d), C.rot[i] + C.vr[i] * d);
    uaImg(cfx.shard[C.k[i]], 0, 0, q);
  }
  if (live) uaEnd(); else C.n = C.head = 0;   // 全部消えたら、次から見る枠を減らす
  ctx.globalAlpha = 1;
}
// 接点の光 (自機の上)
function drawCrystalGlint(now){
  const t = now - cfx.hitAt, b = now - cfx.bigAt, hit = t >= 0 && t < CGL_MS, big = b >= 0 && b < CGL_BIG_MS;
  if ((!hit && !big) || !cfx.glint) return;
  ctx.globalCompositeOperation = "lighter";
  if (hit){
    const p = t / CGL_MS;
    ctx.globalAlpha = 0.8 * (1 - p);
    uaXf(toScreenX(cfx.hx), toScreenY(cfx.hy), cfx.rot); uaImg(cfx.glint, 0, 0, (0.55 + 0.25 * crystal.flow) * (1 - 0.4 * p) * zoom);
  }
  if (big){
    const p = b / CGL_BIG_MS;
    ctx.globalAlpha = 0.85 * (1 - p) * (1 - p);
    uaXf(toScreenX(cfx.bx), toScreenY(cfx.by), p * 0.5); uaImg(cfx.glint, 0, 0, (1.1 + 0.5 * cfx.big) * (0.7 + 0.6 * p) * zoom);
  }
  uaEnd();
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
}
