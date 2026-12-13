"use strict";
/* =========================================================
   render/ruins.js - 遺跡のワープ門と遺跡のゴーレムを描く (絵は svg/ruins.js。動きは game/gate.js・game/golem.js)

   ワープ門: 回る虹色の渦 (加算で重ねる) の上に石の環。増設基地の側は惑星の外を向くように回す。
            まだ建てていない門は青写真 (はじまりの星にいる間だけ)。くぐった瞬間は、出た口と着いた口に虹の輪が広がり、画面が一瞬白む
   ゴーレム: 胴と頭・左右の腕を、立っている地面に合わせて回し (惑星の外が上)、向き (face) で鏡写しにして描く。
            かがむ → 跳ぶ (腕を振り上げる) → 着地 (腕を振り下ろし、体がつぶれ、衝撃の輪と土ぼこり)。飛んで行く間は足もとに浮かぶ光・投げる。
            抱えている素材は背中の蔦の網に (多いほど大きく)。吸い寄せた素材のアイコンがゴーレムへ飛ぶ。
            衝撃で落ちているブロックは、そのブロックのテクスチャのまま描く。積み荷のゲージは render/ship-gauge.js
            進化の段 (data/ruins.js の GOLEM_TIERS) で絵が変わる (tierArt で、はじめてその段になったときに焼く):
              段 1 石の拳 = 腕ごと飛んで行く拳 (土ぼこりの尾)・殴った所ではじける輪 / 段 2 疾風の脚 = 飛ぶ間の残像 / 段 3 ファンネル = 離れて飛ぶ砲台と、撃つ光の筋
   焼くのは初めて描くとき。毎フレームは drawImage と簡単な図形だけ。配列やオブジェクトは毎フレーム作らない。画面の外は描かない
   ========================================================= */

let RUA = null;
const ruinArt = () => RUA || (RUA = {
  arch: [svgBake("gate/arch", 3, { c: OUT_COLORS[0] }), svgBake("gate/arch", 3, { c: OUT_COLORS[1] })],
  swirl: svgBake("gate/swirl", 3), site: svgBake("gate/site", 2),
  body: svgBake("golem/body", 4), arm: svgBake("golem/arm", 4), bag: svgBake("golem/bag", 4),
  bodyT: [null, null, null, null], armT: [null, null, null, null],   // 進化の段ごとの絵 (はじめて使うときに焼く)
  fun: null, funLit: null,                                            // ファンネル (ふだんと、撃った直後)
});
const GATE_FLASH_MS = 650;

function drawGates(now){
  const S = zoom, cull = (GATE_RING_R + 30) * S;
  for (let e = 0; e < GATE_N * 2; e++){
    const k = e >> 1, built = gateBuilt(k);
    if (e & 1 ? !outBuilt(k) : false) continue;          // 増設基地の側は、基地を建ててから
    if (!built && !ruinsHere()) continue;                 // 青写真は、はじまりの星にいる間だけ
    const sx = toScreenX(GATE_EX[e]), sy = toScreenY(GATE_EY[e]);
    if (sx + cull < 0 || sx - cull > CW || sy + cull < 0 || sy - cull > CH) continue;
    const A = ruinArt(), rot = GATE_ER[e];
    if (!built){
      ctx.globalAlpha = 0.4 + 0.25 * Math.sin(now / 700 + e);
      uaXf(sx, sy, rot); uaImg(A.site, 0, 0, S);
      uaEnd(); ctx.globalAlpha = 1;
      continue;
    }
    const on = gateOn(k), fl = now - gate.at, hot = fl >= 0 && fl < GATE_FLASH_MS && (e === gate.from || e === gate.to) ? 1 - fl / GATE_FLASH_MS : 0;
    // 渦 (回る。くぐった直後は明るく大きく)
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = on ? 0.72 + 0.12 * Math.sin(now / 300 + e) + 0.25 * hot : 0.2;
    uaXf(sx, sy, now / 900 + e); uaImg(A.swirl, 0, 0, S * (1 + 0.25 * hot));
    ctx.globalAlpha *= 0.5;
    uaXf(sx, sy, -now / 1400 - e); uaImg(A.swirl, 0, 0, S * 0.7);
    uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    // 石の環
    uaXf(sx, sy, rot); uaImg(A.arch[k], 0, 0, S);
    uaEnd();
    // くぐったとき: 虹の輪が広がる
    if (hot > 0){
      const p = 1 - hot;
      ctx.globalCompositeOperation = "lighter";
      for (let q = 0; q < 3; q++){
        ctx.globalAlpha = hot * (0.7 - q * 0.18);
        ctx.strokeStyle = RUIN_RAINBOW[(q * 2 + e) % RUIN_RAINBOW.length];
        ctx.lineWidth = Math.max(1.5, (5 - q) * S);
        ctx.beginPath(); ctx.arc(sx, sy, (GATE_RING_R + p * (90 + q * 40)) * S, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
  }
  // くぐった直後: 画面が一瞬白む
  const v = now - gate.at;
  if (v >= 0 && v < 380 && !state.fxLow){
    ctx.globalAlpha = 0.45 * (1 - v / 380); ctx.fillStyle = "#e8f6ff";
    ctx.fillRect(0, 0, CW, CH);
    ctx.globalAlpha = 1;
  }
}

/* ---------- ゴーレム ---------- */
// 体の置き方 (毎フレーム使い回す): 真ん中 (画面)・惑星の外の向きの角度 rot・傾き lean・向き f (-1 で鏡写し)・大きさ S・縦の縮み sq
const GXF = { cx: 0, cy: 0, rot: 0, lean: 0, f: 1, S: 1, sq: 1 };
// 部品 A を、体の座標 (ox, oy) の所に、体の角度 a で描く (ox, oy は体の大きさ S で、ix, iy は部品の大きさ s で数える)
function golemPart(ox, oy, a, A, s, ix, iy){
  const P = GXF, S = P.S, lc = Math.cos(P.lean), ls = Math.sin(P.lean);
  const bx = (ox * lc - oy * ls) * S * P.f, by = (ox * ls + oy * lc) * S * P.sq;   // 傾けて鏡写し
  const c = Math.cos(P.rot), sn = Math.sin(P.rot);
  uaXf(P.cx + bx * c - by * sn, P.cy + bx * sn + by * c, P.rot + P.f * (P.lean + a), P.f, 1);
  uaImg(A, (ix || 0) * s, (iy || 0) * s, s);
}
// 地面の上の楕円 (影・光)。(x, y) = 画面・rot = 惑星の外の向きの角度
function golemOval(x, y, rx, ry, rot){
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
}
// 進化の段の絵 (段 0 はもとの絵)
const golemBodyArt = (A, t) => t ? tierArt(A.bodyT, t, "golem/body", 4) : A.body;
const golemArmArt = (A, t) => t ? tierArt(A.armT, t, "golem/arm", 4) : A.arm;

function drawGolem(now){
  if (!golemBuilt()) return;
  drawGolemFalls();
  const G = golem, S = Math.max(zoom, 0.3), ux = G.ux, uy = G.uy, rot = Math.atan2(ux, -uy);
  const fx = G.x - ux * GOLEM_LEG, fy = G.y - uy * GOLEM_LEG;   // 足もと (ワールド)
  const gfx = toScreenX(fx), gfy = toScreenY(fy), R = 90 * S + golemShock() * zoom;
  const lt = now - G.landAt;
  if (gfx + R < 0 || gfx - R > CW || gfy + R < 0 || gfy - R > CH){ drawGolemFly(now); return; }
  const A = ruinArt(), f = G.face, mode = G.mode, standing = mode === GOLEM_JUMP || mode === GOLEM_LAND || mode === GOLEM_SEEK || mode === GOLEM_WORK;
  const tier = golemTier(), bodyA = golemBodyArt(A, tier), armA = golemArmArt(A, tier);
  // 姿勢: 腕の角度 (0 = まっすぐ下・負 = 前へ上げる)・縦の縮み・傾き・浮く高さ
  const swing = Math.sin(now / 380) * 0.12;
  let aF = 0.15 + swing, aB = -0.1 - swing, sq = 1, lean = 0, bob = 0;
  if (mode === GOLEM_JUMP){
    const p = G.t / GOLEM_JUMP_SEC;
    if (p < GOLEM_CROUCH){ const c = Math.sin(p / GOLEM_CROUCH * Math.PI / 2); sq = 1 - 0.2 * c; aF = aB = 0.2 + 0.6 * c; }   // かがんで腕を後ろへ
    else {
      const q = (p - GOLEM_CROUCH) / (1 - GOLEM_CROUCH);
      sq = 1 + 0.1 * Math.max(0, 1 - q * 4);              // 跳びあがりで伸びる
      aF = aB = q < 0.6 ? 0.8 - q / 0.6 * 3.6 : -2.8;     // 腕を振り上げて、頭の上で構える
    }
  } else if (lt >= 0 && lt < 420){   // 着地: 腕を振り下ろし、体がつぶれて戻る
    const k = lt / 420;
    aF = aB = -2.8 + Math.min(1, k * 5) * 2.5;
    sq = 1 - 0.22 * Math.max(0, 1 - k * 1.6) * Math.cos(k * 9);
  } else if (mode === GOLEM_MOVE || mode === GOLEM_HOME){
    lean = 0.14; bob = Math.sin(now / 300) * 2;
    aF = 0.5 + swing; aB = 0.35 - swing;                  // 腕を後ろへ流して飛ぶ
  } else if (mode === GOLEM_THROW){
    const p = G.t / GOLEM_THROW_SEC;
    aF = p < 0.45 ? -2.9 + p * 0.6 : -2.6 + (p - 0.45) / 0.55 * 2.1;   // 振りかぶって、前へ投げ下ろす
    aB = 0.4;
  } else bob = Math.sin(now / 520) * 1.2;
  // 石の拳 (進化 1): 拳を飛ばした瞬間、腕を前へ突き出して、反動で体がのけぞる
  const ft = now - G.fistAt;
  if (tier >= 1 && ft >= 0 && ft < GOLEM_FIST_MS && mode !== GOLEM_JUMP && !(lt >= 0 && lt < 420)){
    const q = ft / GOLEM_FIST_MS;
    aF = -1.5 + q * (1.65 + swing); aB = -1.2 + q * (1.1 - swing);
    sq = 1 - 0.06 * (1 - q);
    lean = -0.12 * (1 - q);
  }
  const lift = G.h + bob + (standing ? 0 : 4);
  const cx = toScreenX(G.x + ux * lift), cy = toScreenY(G.y + uy * lift);
  // 足もと: 跳んでいる間は地面の影 (高いほど小さく)・飛んでいる間は浮かぶ光
  if (standing){
    const k = 1 - Math.min(1, G.h / GOLEM_JUMP_H) * 0.5;
    ctx.globalAlpha = 0.35 * k; ctx.fillStyle = "#0a0f14";
    golemOval(gfx, gfy, 20 * S * k, 5 * S * k, rot);
  } else {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.35 + 0.1 * Math.sin(now / 260); ctx.fillStyle = "#a9d6ff";
    golemOval(cx - ux * 31 * S, cy - uy * 31 * S, 15 * S, 4 * S, rot);
    ctx.globalAlpha = 0.25; ctx.fillStyle = "#b99aff";
    golemOval(cx - ux * 31 * S, cy - uy * 31 * S, 9 * S, 2.4 * S, rot);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  // 着地の衝撃: 衝撃の届く範囲まで広がる輪 (石の色と虹晶の色)・土ぼこり
  if (lt >= 0 && lt < 650 && !state.fxLow){
    const p = lt / 650, e = 1 - (1 - p) * (1 - p), Rw = golemShock() * zoom;
    ctx.globalAlpha = 0.7 * (1 - p); ctx.strokeStyle = "#e2d8bf"; ctx.lineWidth = Math.max(1.5, 4 * S * (1 - p));
    ctx.beginPath(); ctx.arc(gfx, gfy, Math.max(1, Rw * e), 0, Math.PI * 2); ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.45 * (1 - p); ctx.strokeStyle = "#b99aff"; ctx.lineWidth = Math.max(1, 2.5 * S);
    ctx.beginPath(); ctx.arc(gfx, gfy, Math.max(1, Rw * e * 0.72), 0, Math.PI * 2); ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    // 土ぼこり (地面に沿って左右へ)
    const tx = -uy, ty = ux;
    ctx.fillStyle = "#cbbd9c";
    for (let q = 0; q < 6; q++){
      const sd = q & 1 ? 1 : -1, d = (14 + (q >> 1) * 9 + e * (30 + q * 6)) * S, hgt = Math.sin(p * Math.PI) * (6 + q * 2) * S;
      ctx.globalAlpha = 0.55 * (1 - p);
      ctx.beginPath(); ctx.arc(gfx + tx * sd * d + ux * hgt, gfy + ty * sd * d + uy * hgt, (3 + (q >> 1) * 1.5) * S * (1 + p), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
  // 体
  // (縦につぶれる: 足もとを動かさないように、つぶれた分だけ体の真ん中を下げる)
  const P = GXF, dn = GOLEM_LEG * S * (1 - sq);
  P.cx = cx - dn * Math.sin(rot); P.cy = cy + dn * Math.cos(rot); P.rot = rot; P.lean = lean; P.f = f; P.S = S; P.sq = sq;
  // 疾風の脚 (進化 2): 速く飛んでいる間は残像
  if (tier >= 2 && !standing && !state.fxLow){
    const sp = Math.hypot(G.vx, G.vy);
    if (sp > 80) for (let q = 1; q <= 2; q++){
      ctx.globalAlpha = 0.2 / q;
      uaXf(P.cx - G.vx / sp * q * 15 * S, P.cy - G.vy / sp * q * 15 * S, rot + f * lean, f, sq);
      uaImg(bodyA, 0, 0, S);
    }
    ctx.globalAlpha = 1;
  }
  if (G.n > 0) golemPart(-17, -4, 0, A.bag, S * (0.75 + 0.6 * Math.min(1, G.n / golemBag())));   // 背中の蔦の網 (積み荷の量で大きく)
  if (!golemFists[1].st) golemPart(-19, -8, aB, armA, S);    // 奥の腕 (拳を飛ばしている間は肩だけ = 腕ごと飛んでいる)
  uaXf(P.cx, P.cy, rot + f * lean, f, sq); uaImg(bodyA, 0, 0, S);   // 胴
  if (!golemFists[0].st) golemPart(19, -8, aF, armA, S);     // 手前の腕
  uaEnd();
  drawGolemFists(now, armA, S);
  drawGolemFuns(now, A, S);
  drawGolemFly(now);
}
/* 石の拳 (進化 1): 飛んでいる腕 (拳を先に向けて)・うしろの土ぼこりの尾・殴った所ではじける石の輪と、まわりの範囲の輪 */
function drawGolemFists(now, armA, S){
  for (let k = 0; k < GOLEM_FIST_N; k++){
    const f = golemFists[k];
    // 殴った所 (戻っている間も残る)
    const ht = now - f.hitAt;
    if (ht >= 0 && ht < GOLEM_FIST_MS * 1.6){
      const q = ht / (GOLEM_FIST_MS * 1.6), hx = toScreenX(f.hx), hy = toScreenY(f.hy), A = golemAwk(1), R = (A ? A.r : 30) * zoom;
      if (hx + R + 40 * S > 0 && hx - R - 40 * S < CW && hy + R + 40 * S > 0 && hy - R - 40 * S < CH){
        ctx.globalAlpha = 0.85 * (1 - q); ctx.strokeStyle = "#f0e6cc"; ctx.lineWidth = Math.max(1.2, 3.4 * S * (1 - q));
        ctx.beginPath(); ctx.arc(hx, hy, Math.max(1, (6 + q * 22) * S + R * q), 0, Math.PI * 2); ctx.stroke();
        if (!state.fxLow){
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.5 * (1 - q); ctx.strokeStyle = "#b99aff"; ctx.lineWidth = Math.max(1, 2 * S);
          ctx.beginPath(); ctx.arc(hx, hy, Math.max(1, R * (0.4 + 0.6 * q)), 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.6 * (1 - q) * (1 - q); ctx.fillStyle = "#fff4d8";
          ctx.beginPath(); ctx.arc(hx, hy, Math.max(1, (10 + 8 * q) * S), 0, Math.PI * 2); ctx.fill();
          ctx.globalCompositeOperation = "source-over";
        }
        ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
    }
    if (!f.st) continue;
    const gx = f.st === 2 ? golemShoulderX(k) : f.tx, gy = f.st === 2 ? golemShoulderY(k) : f.ty;
    let dx = gx - f.x, dy = gy - f.y;
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const x = toScreenX(f.x), y = toScreenY(f.y), cull = 70 * S;
    if (x + cull < 0 || x - cull > CW || y + cull < 0 || y - cull > CH) continue;
    // 尾 (飛んで来た向きへ)
    if (!state.fxLow){
      const tl = (f.st === 1 ? 46 : 30) * S;
      ctx.globalAlpha = 0.4; ctx.strokeStyle = "#cbbd9c"; ctx.lineWidth = Math.max(2, 9 * S);
      ctx.beginPath(); ctx.moveTo(x - dx * 18 * S, y - dy * 18 * S); ctx.lineTo(x - dx * (18 * S + tl), y - dy * (18 * S + tl)); ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.35; ctx.strokeStyle = "#b99aff"; ctx.lineWidth = Math.max(1, 3.5 * S);
      ctx.beginPath(); ctx.moveTo(x - dx * 14 * S, y - dy * 14 * S); ctx.lineTo(x - dx * (14 * S + tl * 1.3), y - dy * (14 * S + tl * 1.3)); ctx.stroke();
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
    // 腕 (原点 = 肩。拳は肩から 22 先): 拳が進む向きの先になるように回す
    uaXf(x - dx * 22 * S, y - dy * 22 * S, Math.atan2(-dx, dy), 1, 1); uaImg(armA, 0, 0, S);
    uaEnd();
  }
}
/* 虹晶のファンネル (進化 3): 狙う方へ向けて飛び、撃つと光の筋がのびる */
function drawGolemFuns(now, A, S){
  for (let k = 0; k < GOLEM_FUN_MAX; k++){
    const f = golemFuns[k];
    if (!f.on) continue;
    const lt = now - f.shotAt, lit = lt >= 0 && lt < GOLEM_FUN_MS ? 1 - lt / GOLEM_FUN_MS : 0;
    const fx = toScreenX(f.x), fy = toScreenY(f.y), cull = 60 * S;
    if (fx + cull < 0 || fx - cull > CW || fy + cull < 0 || fy - cull > CH) continue;
    if (lit > 0){   // 光の筋と、当てた所の光
      const sx = toScreenX(f.sx), sy = toScreenY(f.sy);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = lit * 0.9; ctx.strokeStyle = "#a9d6ff"; ctx.lineWidth = Math.max(1.4, 4 * S * lit);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(sx, sy); ctx.stroke();
      ctx.globalAlpha = lit; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(0.8, 1.6 * S * lit);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(sx, sy); ctx.stroke();
      ctx.globalAlpha = lit * 0.8; ctx.fillStyle = "#d8c6ff";
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, (3 + 7 * lit) * S), 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
    const art = lit > 0 ? (A.funLit || (A.funLit = svgBake("golem/funnel", 4, { lit: 1 }, "lit"))) : (A.fun || (A.fun = svgBake("golem/funnel", 4)));
    const ang = f.target >= 0 ? Math.atan2(golemCellY(f.target) - f.y, golemCellX(f.target) - f.x) : Math.atan2(f.vy, f.vx);
    const bob = Math.sin(now / 320 + k * 2) * 2 * S;
    uaXf(fx, fy + bob, ang, 1, 1); uaImg(art, 0, 0, S);
    uaEnd();
  }
}
// 衝撃で落ちているブロック (そのブロックのテクスチャのまま)
function drawGolemFalls(){
  const Q = golemFallQ;
  if (!Q.n) return;
  const w = BS * zoom, e = Math.max(1, w / 14);
  for (let k = 0; k < Q.n; k++){
    const s = Q.s[k], x = toScreenX(Q.x0[k] + Q.ux[k] * s) - w / 2, y = toScreenY(Q.y0[k] + Q.uy[k] * s) - w / 2;
    if (x + w < 0 || x > CW || y + w < 0 || y > CH) continue;
    ctx.drawImage(sheetOf(Q.m[k], 0).lv[0], 0, 0, TILE, TILE, x, y, w, w);
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(x, y, w, e); ctx.fillRect(x, y, e, w);
    ctx.fillStyle = "rgba(0,0,0,.36)"; ctx.fillRect(x, y + w - e, w, e); ctx.fillRect(x + w - e, y, e, w);
  }
}
// 着地で吸い寄せた素材のアイコンが、ゴーレムへ弧を描いて飛ぶ
function drawGolemFly(now){
  const F = golemFly, G = golem, S = Math.max(zoom, 0.3);
  for (let k = 0; k < GOLEM_FLY_MAX; k++){
    const t = now - F.at[k];
    if (t < 0 || t >= GOLEM_FLY_MS) continue;
    const p = t / GOLEM_FLY_MS, e = p * p, arc = Math.sin(p * Math.PI) * 40;
    const x = toScreenX(F.x[k] + (G.x - F.x[k]) * e + G.ux * arc), y = toScreenY(F.y[k] + (G.y - F.y[k]) * e + G.uy * arc);
    if (x < -40 || x > CW + 40 || y < -40 || y > CH + 40) continue;
    const m = F.m[k], icon = whIcon[m] || (whIcon[m] = svgBake("mat/" + MATS[m].key, 1.3)), s = 0.42 * S * (1 - 0.4 * p);
    ctx.globalAlpha = p < 0.85 ? 1 : (1 - p) / 0.15;
    uaXf(x, y, 0); uaImg(icon, -24 * s, -24 * s, s); uaEnd();
  }
  ctx.globalAlpha = 1;
}
