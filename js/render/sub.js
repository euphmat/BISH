"use strict";
/* =========================================================
   render/sub.js - サブ機を描く (game/sub.js。最大 4 機。絵は同じ)

   自機と同じ大きさ・同じ描き方 (影 → 2基の噴射炎 → 機体 → 装備)。機体と炎の絵は紫 (svg/ship.js の ship/sub・ship/sub_flame)。
   装備は render/art.js の EQUIP_ART[キー].draw(…, s.ship) をそのまま使う (回転などはサブ機の武器の状態から)。
   ボット・ボムは render/draw.js の drawEquipWorld がまとめて描く。
   まわりの耐久と積み荷の弧・数・優先採掘の素材のアイコンは、自機と同じ計器 (render/ship-gauge.js の drawSubGauges)。救難のときは赤い輪
   絵は初めて描くときに焼く。画面の外なら何もしない
   ========================================================= */

let subArt = null;
const subArtGet = () => subArt || (subArt = { body: svgBake("ship/sub", 4.5), flame: svgBake("ship/sub_flame", 5) });

function drawSub(now){
  for (let k = 0; k < SUB_MAX; k++) if (subs[k].S) drawOneSub(subs[k], now);
}
function drawOneSub(s, now){
  const S = shipPx(), sx = toScreenX(s.x), sy = toScreenY(s.y), m = 70 * S;
  if (sx < -m || sy < -m || sx > CW + m || sy > CH + m) return;
  const A = subArtGet(), rescue = s.mode === SUB_M.RESCUE;
  // 救難: 赤い輪が広がる
  if (rescue){
    const k = 1 - s.rescueT / RESCUE_SEC;
    ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++){
      const p = (k * 2.4 + i / 2) % 1;
      ctx.globalAlpha = 0.7 * (1 - p);
      ctx.beginPath(); ctx.arc(sx, sy, (10 + p * 60) * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
  if (!state.fxLow){ ctx.globalAlpha = 0.4; uaXf(sx + 4 * S, sy + 6 * S, s.angle); uaImg(ART.shadow, 0, 0, S); ctx.globalAlpha = 1; }
  uaXf(sx, sy, s.angle);
  const fl = 1 + 0.12 * Math.sin(now / 31 + 1.3 + s.k) + 0.07 * Math.sin(now / 12.1 + s.k);
  const len = (s.moving ? 1 : 0.4) * fl, wid = 0.6;
  uaImg(A.flame, -18.2 * S, -7.9 * S, S * len, S * wid);
  uaImg(A.flame, -18.2 * S, 7.9 * S, S * len, S * wid);
  uaImg(A.body, 0, 0, S);
  drawCoat(S);
  const eq = s.S.equip;
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const slot = SLOT_KEYS[k], a = EQUIP_ART[eq[slot]];
    if (a && a.draw) a.draw(SLOTS[slot], S, now, s.ship);
  }
  uaEnd();
}
