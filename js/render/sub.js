"use strict";
/* =========================================================
   render/sub.js - サブ機を描く (game/sub.js。最大 4 機。絵は同じ)

   自機と同じ大きさ・同じ描き方 (影 → 2基の噴射炎 → 機体 → 装備)。機体と炎の絵は紫 (svg/ship.js の ship/sub・ship/sub_flame)。
   装備は render/art.js の EQUIP_ART[キー].draw(…, s.ship) をそのまま使う (回転などはサブ機の武器の状態から)。
   ボット・ボムは render/draw.js の drawEquipWorld がまとめて描く。
   基地の外にいる間は、機体の下に小さな耐久 (緑) と積み荷 (金) のゲージ。救難のときは赤い輪
   優先採掘 (サブ機のスキル) で素材を追いかけている間は、ゲージの左にその素材のアイコン (飛び散る素材と同じ焼いた絵: render/drops.js の dropArt)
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
  // 耐久と積み荷の小さなゲージ (基地の外にいる間)
  if (!s.out && !rescue) return;
  const w = 30 * S, h = Math.max(2, 2.6 * S), x = sx - w / 2, y = sy + 20 * S, hp = s.S.hp / subMaxHp(), cg = s.n / subCap();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#05070c"; ctx.fillRect(x - 1, y - 1, w + 2, h * 2 + 3);
  ctx.fillStyle = hp < 0.25 ? "#ff5a4d" : "#57e39a"; ctx.fillRect(x, y, w * hp, h);
  ctx.fillStyle = "#ffc83d"; ctx.fillRect(x, y + h + 1, w * cg, h);
  ctx.globalAlpha = 1;
  if (s.hunt && !rescue){   // 優先採掘: 追いかけている素材
    const A = dropArt[s.hunt] || (dropArt[s.hunt] = svgBake("mat/" + MATS[s.hunt].key, 2.5));
    if (A.ready){
      const iw = 15 * S * (1 + 0.06 * Math.sin(now / 260 + s.k)), ih = iw * A.h / A.w, need = iw / A.w * DPR;
      let q = A.sc.length - 1;
      while (q > 0 && A.sc[q] < need) q--;   // (ちょうどよい大きさの版)
      ctx.drawImage(A.lv[q], x - iw - 2, y + h + 0.5 - ih / 2, iw, ih);
    }
  }
}
