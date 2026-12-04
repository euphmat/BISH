"use strict";
/* =========================================================
   render/cannon.js - 星核砲を描く (宇宙基地の真上に浮かぶ砲台。game/cannon.js)

   砲台の絵 (svg/cannon.js の base/cannon) は組み上がった段ごとに 1 回だけ焼く (まだの部品は設計図の点線)。
   完成していれば: 炉が脈打ち、推進器が光り、ためている間 (cannon.charge) は炉と砲口の光が大きくなって光の粒が砲口へ集まる。
   撃つと (cannon.firedAt) 砲口から大水晶へ太い金の光線と、当たった所の光。毎フレーム配列やオブジェクトを作らない
   ========================================================= */

const CANNON_BEAM_MS = 520;
const cannonArt = { lv: [], glow: null };
function drawCannon(now){
  const S = zoom, sx = toScreenX(CANNON_X), sy = toScreenY(CANNON_Y);
  if (sx + 130 * S < 0 || sx - 130 * S > CW || sy + 90 * S < 0 || sy - 90 * S > CH) return;
  const k = cannonLv(), A = cannonArt.lv[k] || (cannonArt.lv[k] = svgBake("base/cannon", 2, { k }, k));
  if (!cannonArt.glow) cannonArt.glow = svgBake("fx/cannon_glow", 3);
  ctx.globalAlpha = k ? 1 : 0.55;   // まだ何も組んでいない間は、設計図だけを薄く
  uaXf(sx, sy, 0); uaImg(A, 0, 0, S);
  ctx.globalAlpha = 1;
  if (!cannonDone()){ uaEnd(); return; }
  const G = cannonArt.glow, ch = cannon.charge, beat = 0.5 + 0.5 * Math.sin(now / 420);
  ctx.globalCompositeOperation = "lighter";
  // 炉の光 (ためるほど大きく)
  ctx.globalAlpha = 0.45 + 0.25 * beat + 0.3 * ch;
  uaImg(G, 0, -34 * S, S * (1.1 + 0.25 * beat + 1.2 * ch));
  // 推進器の光
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(now / 90);
  uaImg(G, -106 * S, 8 * S, S * 0.45); uaImg(G, 106 * S, 8 * S, S * 0.45);
  if (ch > 0.01){
    // 砲口に光が集まる
    ctx.globalAlpha = ch;
    uaImg(G, 0, CANNON_MUZZLE * S, S * (0.3 + 0.9 * ch));
    ctx.fillStyle = "#fff2b0";
    for (let q = 0; q < 10; q++){   // 光の粒 (位置は時刻と番号から決める)
      const t = (now / 700 + q * 0.1) % 1, a = q * 2.4, d = (1 - t) * 46 * S;
      ctx.globalAlpha = ch * t;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * d, sy + CANNON_MUZZLE * S + Math.sin(a) * d * 0.6, Math.max(1, 1.8 * S), 0, 6.2832); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  uaEnd();
  // 撃った光線
  const age = (now - cannon.firedAt) / CANNON_BEAM_MS;
  if (age >= 0 && age < 1){
    const x0 = toScreenX(CANNON_MX), y0 = toScreenY(CANNON_MY), x1 = toScreenX(CRYSTAL_X), y1 = toScreenY(CRYSTAL_Y - CRYSTAL_RY * 0.6), f = 1 - age, w = Math.max(S, 0.4) * (1 + 0.15 * Math.sin(now / 25));
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.globalAlpha = f;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.strokeStyle = "rgba(255,170,60,.3)"; ctx.lineWidth = 40 * w * f; ctx.stroke();
    ctx.strokeStyle = "rgba(255,226,140,.75)"; ctx.lineWidth = 18 * w * f; ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 7 * w * f; ctx.stroke();
    uaXf(x1, y1, age * 2); uaImg(G, 0, 0, S * (2.2 + 2 * age));
    uaXf(x0, y0, 0); uaImg(G, 0, 0, S * 1.4 * f);
    uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
  }
}
