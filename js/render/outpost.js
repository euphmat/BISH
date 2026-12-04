"use strict";
/* =========================================================
   render/outpost.js - 増設基地と輸送便を描く (絵は svg/outpost.js。動きは game/outpost.js)

   基地ごとの色で焼いた本体を、惑星の外を向くように回して貼る (OUT_ROT)。毎フレーム上に描くのは
   格納庫の量のバー (窓の中)・管制塔の灯・入港中の発着台の光・下ろしたときの光・休んでいる輸送便だけ。
   まだ建てていない場所には青写真の目印 (out/site)。飛んでいる輸送便は道の上に描く (outFlyAt)
   ========================================================= */

const outArts = [];   // 基地ごとの焼いた絵 (初めて描くときに焼く)
let outSiteArt = null;
const outArt = k => outArts[k] || (outArts[k] = { st: svgBake("out/station", 2, { c: OUT_COLORS[k] }), sh: svgBake("out/shuttle", 4, { c: OUT_COLORS[k] }) });

function drawOutposts(now){
  const S = zoom;
  for (let k = 0; k < OUT_N; k++){
    const o = state.out[k];
    if (o.fly) drawShuttleFly(k, now);
    const sx = toScreenX(OUT_X[k]), sy = toScreenY(OUT_Y[k]), R = 190 * S;
    if (sx + R < 0 || sx - R > CW || sy + R < 0 || sy - R > CH) continue;
    if (!outBuilt(k)){
      // 建てる場所の目印 (ゆっくり明滅)
      ctx.globalAlpha = 0.45 + 0.25 * Math.sin(now / 700 + k);
      uaXf(sx, sy, OUT_ROT[k]); uaImg(outSiteArt || (outSiteArt = svgBake("out/site", 2)), 0, 0, S);
      uaEnd(); ctx.globalAlpha = 1;
      continue;
    }
    const A = outArt(k), c = OUT_COLORS[k];
    uaXf(sx, sy, OUT_ROT[k]); uaImg(A.st, 0, 0, S);
    // 格納庫の量 (窓の中を下から満たす)。満杯は赤く点滅
    const cap = outCap(k), f = cap ? Math.min(1, siloCount(k) / cap) : 0, h = (OUT_SILO_Y1 - OUT_SILO_Y0) * f;
    if (h > 0){
      ctx.globalAlpha = f >= 1 ? 0.6 + 0.4 * Math.sin(now / 160) : 0.9;
      ctx.fillStyle = f >= 1 ? "#ff6a5a" : c;
      ctx.fillRect((OUT_SILO_X - OUT_SILO_W / 2) * S, (OUT_SILO_Y1 - h) * S, OUT_SILO_W * S, h * S);
    }
    // 下ろしたとき: 格納庫が光る
    const suck = (now - outpost.suckAt[k]) / 900;
    if (suck >= 0 && suck < 1){
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.55 * (1 - suck); ctx.fillStyle = c;
      ctx.fillRect((OUT_SILO_X - 26) * S, (OUT_SILO_Y0 - 14) * S, 52 * S, (OUT_SILO_Y1 - OUT_SILO_Y0 + 28) * S);
      ctx.globalCompositeOperation = "source-over";
    }
    // 入港中: 発着台の輪が脈打つ
    if (base.docked && base.port === k + 1){
      const p = now % 1400 / 1400;
      ctx.globalAlpha = 0.7 * (1 - p); ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = Math.max(1, 2 * S);
      ctx.beginPath(); ctx.ellipse(0, 22 * S, (30 + p * 26) * S, (6 + p * 5) * S, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1;
    }
    // 管制塔の頂の灯 (基地の色で点滅)
    ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(now / 520 + k * 2));
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(OUT_BEACON[0] * S, OUT_BEACON[1] * S, Math.max(1.5, 3 * S), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // 屋根で休んでいる輸送便 (出る前の 1 秒は浮き上がる)
    if (!o.fly){
      const lift = Math.max(0, o.t - (OUT_WAIT - 1)) * 10 + Math.sin(now / 600 + k) * 1.2;
      uaImg(A.sh, 0, (OUT_SHUTTLE_Y - lift) * S, S);
    }
    uaEnd();
  }
}

// 飛んでいる輸送便 (画面の外は描かない)。後ろに噴射の光
function drawShuttleFly(k, now){
  const P = outFlyAt(k, state.out[k].p), x = toScreenX(P.x), y = toScreenY(P.y), s = Math.max(zoom, 0.45);
  if (x < -60 || x > CW + 60 || y < -60 || y > CH + 60) return;
  const c = OUT_COLORS[k];
  uaXf(x, y, P.a);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.6 + 0.3 * Math.sin(now / 40);
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-24 * s, 0, (9 + 3 * Math.sin(now / 55)) * s, 3.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e9ffff"; ctx.beginPath(); ctx.ellipse(-20 * s, 0, 4 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  uaImg(outArt(k).sh, 0, 0, s);
  uaEnd();
}
