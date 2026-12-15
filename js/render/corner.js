"use strict";
/* =========================================================
   render/corner.js - 四隅の星のショップと、専用強化 (CX) の攻撃を描く (game/corner.js のリング)

   - ショップ (cx/shop_<枠>): 星を壊しつくした所に浮かぶ。ゆっくり上下し、入口の光の輪 (入ると画面が開く距離) を出す
   - 飛ぶもの (cxShots): 専用強化の絵 (cx/<装備のキー>) を進む向きへ。群れ珊瑚・丸ノコ・大分裂は回す。残像を 2 つ引く
   - 残るもの (cxZones): 絵を置き、当てるたびに明るく脈打つ。現れるときと消えるときはふわっと
   - 少しあとの爆発 (cxLater): 氷山・熟れた実は空の側から落ちてくる。ほかは すぼまる予兆の輪
   - 広がって消える輪・絵・線 (cxFx)、船のまわりを回る葉 (cxOrb)、蜂 (cxBee。抱えた素材の色の粒を下げる)
   絵は はじめて要るときに 1 回だけ焼き (svgBake)、毎フレームは drawImage だけ。毎フレーム配列もオブジェクトも作らない。画面の外は描かない。
   render/draw.js の drawEquipWorld から呼ぶ
   ========================================================= */

const cxArt = new Array(CX_N).fill(null);
const cxImg = i => cxArt[i] || (cxArt[i] = svgBake("cx/" + CX_KEYS[i], 3));
const cxShopArt = { nose: null, wing: null, bot: null, bomb: null };
const cxShopImg = s => cxShopArt[s] || (cxShopArt[s] = svgBake("cx/shop_" + s, 2.5));
// 回して描く絵 (それ以外は進む向きへ向ける)
const CX_SPIN = new Uint8Array(CX_N);
for (const k of ["boom_coral", "saw_iron", "bomb_soil", "bomb_mushroom", "gun_magma", "bot_trilo"]) CX_SPIN[CX[k].i] = 1;
// 空の向き (重力の中心と反対) の角度 + 90° = 立つ絵の向き
const cxUp = (x, y) => Math.atan2(y - cxGY(x, y), x - cxGX(x, y)) + Math.PI / 2;

function drawCorner(now){
  drawCornerShops(now);
  const S = cxShots, Z = cxZones, L = cxLater, F = cxFx, B = cxBee, m = 80;
  const fxOn = now - F.last < 1000;
  let orbOn = false;
  for (let s = 0; s < SHIPS.length; s++) if (cxOrb.n[s]) orbOn = true;
  if (!S.n && !Z.cnt && !L.n && !B.n && !fxOn && !orbOn) return;
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM * 0.7);
  // 残るもの
  if (Z.cnt) for (let i = 0; i < CX_ZONE_MAX; i++){
    if (!Z.live[i]) continue;
    const x = toScreenX(Z.x[i]), y = toScreenY(Z.y[i]), R = Z.r[i] * z * 2;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const life = Z.life[i], left = Z.left[i], fl = Math.max(0, 1 - (now - Z.flash[i]) / 260);
    ctx.globalAlpha = Math.min(1, (life - left) / 0.15) * Math.min(1, left / 0.3);
    uaXf(x, y, cxUp(Z.x[i], Z.y[i]) + Math.sin(now / 300 + i) * 0.06);
    uaImg(cxImg(Z.ui[i]), 0, 0, zz * Math.max(Z.r[i], 10) / 16 * (0.75 + fl * 0.12));
  }
  ctx.globalAlpha = 1;
  // 少しあとの爆発
  if (L.n) for (let i = 0; i < CX_LATER_MAX; i++){
    if (!L.live[i]) continue;
    const x = toScreenX(L.x[i]), y = toScreenY(L.y[i]);
    if (x < -m - 60 || y < -m - 60 || x > CW + m + 60 || y > CH + m + 60) continue;
    const t = clamp((now - L.t0[i]) / Math.max(1, L.at[i] - L.t0[i]), 0, 1);
    if (L.fall[i]){   // 空の側から落ちてくる
      const a = cxUp(L.x[i], L.y[i]) - Math.PI / 2, h = (1 - t * t) * 90 * z;
      ctx.globalAlpha = Math.min(1, t * 4);
      uaXf(x + Math.cos(a) * h, y + Math.sin(a) * h, a + Math.PI / 2);
      uaImg(cxImg(L.ui[i]), 0, 0, zz * Math.max(L.r[i] * 0.7, 9) / 16);
    } else if (t < 1){
      uaEnd();
      ctx.globalAlpha = 0.35 + 0.5 * t;
      ctx.strokeStyle = cxU(L.ui[i]).color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, Math.max(2, L.r[i] * z * (1.3 - 0.6 * t)), 0, 6.283); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // 飛ぶもの (残像を 2 つ)
  if (S.n) for (let i = 0; i < CX_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    const x = toScreenX(S.x[i]), y = toScreenY(S.y[i]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const A = cxImg(S.ui[i]), s = zz * Math.max(S.r[i], 4) * 1.4 / 16, spin = CX_SPIN[S.ui[i]];
    const a = spin ? S.spin[i] : Math.atan2(S.vy[i], S.vx[i]);
    for (let q = 2; q >= 1; q--){
      ctx.globalAlpha = 0.35 / q;
      uaXf(x - S.vx[i] * q * 0.02 * z, y - S.vy[i] * q * 0.02 * z, spin ? a - q * 0.5 : a, 1 - q * 0.12);
      uaImg(A, 0, 0, s);
    }
    ctx.globalAlpha = 1;
    uaXf(x, y, a);
    uaImg(A, 0, 0, s);
  }
  // 船のまわりを回る葉
  if (orbOn) for (let s = 0; s < SHIPS.length; s++){
    const n = cxOrb.n[s];
    if (!n) continue;
    const c = SHIPS[s], u = cxU(cxOrb.ui[s]), A = cxImg(u.i), bx = c.body.x, by = c.body.y;
    for (let q = 0; q < n; q++){
      const an = cxOrb.ph[s] + q * 6.283185 / n, x = toScreenX(bx + Math.cos(an) * u.R), y = toScreenY(by + Math.sin(an) * u.R);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      uaXf(x, y, an * 2);
      uaImg(A, 0, 0, zz * u.r * 1.3 / 16);
    }
  }
  // 蜂
  if (B.n) for (let s = 0; s < CX_BEE_MAX; s++){
    if (!B.st[s]) continue;
    const x = toScreenX(B.x[s]), y = toScreenY(B.y[s]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    uaXf(x, y + Math.sin(now / 60 + s) * 2 * z, Math.sin(now / 90 + s) * 0.3);
    uaImg(cxImg(B.ui[s]), 0, 0, zz * 0.42);
    if (B.cnt[s] && B.m[s] < MATS.length){
      uaEnd();
      ctx.fillStyle = MATS[B.m[s]].color;
      ctx.beginPath(); ctx.arc(x, y + 6 * zz, 3 * zz, 0, 6.283); ctx.fill();
    }
  }
  uaEnd();
  // 広がって消える輪・絵・線
  if (fxOn) for (let k = 0; k < CX_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), R = F.r[k] * z * 1.4;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const u = cxU(F.ui[k]), t = F.typ[k];
    ctx.globalCompositeOperation = "lighter";
    if (t === 0){
      ctx.globalAlpha = (1 - age) * 0.8;
      ctx.strokeStyle = u.color; ctx.lineWidth = Math.max(1.5, 4 * (1 - age) * z);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, R * (0.4 + 0.6 * (1 - (1 - age) * (1 - age)))), 0, 6.283); ctx.stroke();
    } else if (t === 1){
      ctx.globalAlpha = (1 - age) * 0.7;
      uaXf(x, y, age * 0.8);
      uaImg(cxImg(u.i), 0, 0, zz * F.r[k] / 16 * (0.6 + 0.6 * age));
      uaEnd();
    } else {
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = u.color; ctx.lineWidth = 2.5 * zz;
      const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), mx = (x + x1) / 2 + Math.sin(k * 7.1) * 6 * z, my = (y + y1) / 2 + Math.cos(k * 5.3) * 6 * z;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.lineTo(x1, y1); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
}

/* ショップ: 建ったものだけ。入口の光の輪は自機が近いほど濃い */
function drawCornerShops(now){
  if (!cornerOn()) return;
  for (let k = 0; k < CORNERS.length; k++){
    if (!cornerBuilt(k)) continue;
    const C = CORNERS[k], wx = cornerCX(k), wy = cornerCY(k), x = toScreenX(wx), y = toScreenY(wy), R = CORNER_SHOP_R * zoom;
    if (x < -R * 3 || y < -R * 3 || x > CW + R * 3 || y > CH + R * 3) continue;
    const near = clamp(1.6 - Math.hypot(player.x - wx, player.y - wy) / (CORNER_SHOP_R * 2), 0.25, 1);
    ctx.globalAlpha = near * (0.55 + 0.2 * Math.sin(now / 400));
    ctx.strokeStyle = C.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = 1;
    uaXf(x, y + Math.sin(now / 700 + k) * 4 * zoom, 0);
    uaImg(cxShopImg(C.slot), 0, 0, Math.max(zoom, SHIP_MIN_ZOOM * 0.6) * 0.9);
  }
  uaEnd();
}
