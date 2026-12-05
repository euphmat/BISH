"use strict";
/* =========================================================
   render/ruins.js - 遺跡のワープ門と遺跡のゴーレムを描く (絵は svg/ruins.js。動きは game/gate.js・game/golem.js)

   ワープ門: 回る虹色の渦 (加算で重ねる) の上に石の環。増設基地の側は惑星の外を向くように回す。
            まだ建てていない門は青写真 (はじまりの星にいる間だけ)。くぐった瞬間は、出た口と着いた口に虹の輪が広がり、画面が一瞬白む
   ゴーレム: 胴と頭・左右の腕を、向き (face) で鏡写しにして描く。腕の角度で 休む・すくう・持ち上げる・投げる を見せる。
            運んでいるブロックは頭の上に (素材のアイコン)、抱えている素材は背中の蔦の網に。足もとに浮かぶ光
   焼くのは初めて描くとき。毎フレームは drawImage と簡単な図形だけ。配列やオブジェクトは毎フレーム作らない。画面の外は描かない
   ========================================================= */

let RUA = null;
const ruinArt = () => RUA || (RUA = {
  arch: [svgBake("gate/arch", 3, { c: OUT_COLORS[0] }), svgBake("gate/arch", 3, { c: OUT_COLORS[1] })],
  swirl: svgBake("gate/swirl", 3), site: svgBake("gate/site", 2),
  body: svgBake("golem/body", 4), arm: svgBake("golem/arm", 4), bag: svgBake("golem/bag", 4),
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
// 部品 A を、ゴーレムの真ん中 (cx, cy) から体の座標 (ox, oy) の所に、体の傾き tilt + 部品の角度 a で描く (f = 向き。-1 で鏡写し)
// (ox, oy は体の大きさ (S) で、ix, iy は部品の大きさ (s) で数える。素材のアイコンは左上が原点なので真ん中へずらす)
function golemPart(cx, cy, f, tilt, ox, oy, a, A, s, S, ix, iy){
  const t = f * tilt, c = Math.cos(t), sn = Math.sin(t), x = f * ox * S, y = oy * S;
  uaXf(cx + x * c - y * sn, cy + x * sn + y * c, f * (tilt + a), f, 1);
  uaImg(A, (ix || 0) * s, (iy || 0) * s, s);
}
function drawGolem(now){
  if (!golemBuilt()) return;
  const G = golem, S = Math.max(zoom, 0.3), cx = toScreenX(G.x), cyb = toScreenY(G.y), R = 70 * S;
  if (cx + R < 0 || cx - R > CW || cyb + R < 0 || cyb - R > CH) return;
  const A = ruinArt(), f = G.face, moving = Math.abs(G.vx) + Math.abs(G.vy) > 20;
  const bob = Math.sin(now / 420) * (moving ? 1.5 : 3), cy = cyb + bob * S;
  const tilt = clamp(G.vx / 900, -0.22, 0.22) * f;
  // 腕の角度 (体の座標。0 = まっすぐ下・負 = 前へ上げる)。休む / すくう / 持ち上げている / 投げる
  const swing = Math.sin(now / 380) * 0.12, grab = (now - G.grabAt) / 320;
  let aF = 0.15 + swing, aB = -0.1 - swing;
  const lifting = G.bm || (G.mode === GOLEM_REST && G.wait > 0 && now - G.placeAt < 600);
  if (lifting){ aF = -2.55; aB = 2.55; }
  else if (G.mode === GOLEM_THROW){
    const p = G.t / GOLEM_THROW_SEC;
    aF = p < 0.45 ? -2.9 + p * 0.6 : -2.6 + (p - 0.45) / 0.55 * 2.1;   // 振りかぶって、前へ投げ下ろす
    aB = 0.4;
  } else if (grab >= 0 && grab < 1) aF = aB = -1.1 + grab * 1.2;
  // 足もとの光 (浮いている)
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.35 + 0.1 * Math.sin(now / 260);
  ctx.fillStyle = "#a9d6ff";
  ctx.beginPath(); ctx.ellipse(cx, cy + 31 * S, 15 * S, 4 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.25; ctx.fillStyle = "#b99aff";
  ctx.beginPath(); ctx.ellipse(cx, cy + 31 * S, 9 * S, 2.4 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  // 背中の蔦の網 (抱えている素材の量で大きく)
  if (G.n > 0) golemPart(cx, cy, f, tilt, -17, -4, 0, A.bag, S * (0.75 + 0.5 * Math.min(1, G.n / golemBag())), S);
  golemPart(cx, cy, f, tilt, -19, -8, aB, A.arm, S, S);   // 奥の腕
  golemPart(cx, cy, f, tilt, 0, 0, 0, A.body, S, S);
  golemPart(cx, cy, f, tilt, 19, -8, aF, A.arm, S, S);    // 手前の腕
  // 頭の上に持ち上げたブロック
  if (G.bm){
    const icon = whIcon[G.bm] || (whIcon[G.bm] = svgBake("mat/" + MATS[G.bm].key, 1.3)), s = 0.5 * S;
    golemPart(cx, cy, f, tilt, 0, -58, 0, icon, s, S, -24, -24);
    uaEnd();
    ctx.strokeStyle = MATS[G.bm].color; ctx.globalAlpha = 0.5; ctx.lineWidth = Math.max(1, 1.2 * S);
    ctx.strokeRect(cx - 12 * S, cy - 70 * S, 24 * S, 24 * S);
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
  uaEnd();
  // 置いた所に土ぼこりの輪
  const pl = (now - G.placeAt) / 500;
  if (pl >= 0 && pl < 1){
    const px = toScreenX(G.px), py = toScreenY(G.py);
    ctx.globalAlpha = 0.6 * (1 - pl); ctx.strokeStyle = "#e2d8bf"; ctx.lineWidth = Math.max(1, 2 * S);
    ctx.beginPath(); ctx.arc(px, py, (8 + pl * 22) * S, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
  // すくったとき: 蔦の色の輪
  if (grab >= 0 && grab < 1){
    ctx.globalAlpha = 0.55 * (1 - grab); ctx.strokeStyle = "#5cc27a"; ctx.lineWidth = Math.max(1, 1.6 * S);
    ctx.beginPath(); ctx.arc(cx + f * 22 * S, cy + 14 * S, (6 + grab * 18) * S, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
}
