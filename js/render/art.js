"use strict";
/* =========================================================
   render/art.js - 焼いたアートをキャンバスに描く (自機と装備)

   アートの中身 (SVG) は js/svg/ にあり、ここでは svgBake で焼いた画像を drawImage するだけ。
   毎フレーム SVG を描き直すことはしない (重くなるため)。

     uaXf(x, y, ang, sx, sy)   画面座標 (CSS px) に機体の座標系を置く (+x が機首)
     uaImg(A, ox, oy, s, sy)   焼いたアート A の原点を (ox, oy) に置き、s 倍で描く。画面上の大きさに近い段を選ぶ
     uaEnd()                   変換を基準 (dpr) に戻す
   ========================================================= */

let UA_S = 1;   // いまの変換の拡大率 (ミップの段の選択に使う)
function uaXf(x, y, a, sx, sy){
  if (sx === undefined) sx = 1;
  if (sy === undefined) sy = sx;
  const k = DPR, c = Math.cos(a) * k, s = Math.sin(a) * k;
  ctx.setTransform(c * sx, s * sx, -s * sy, c * sy, x * k, y * k);
  UA_S = sx > sy ? sx : sy;
}
function uaImg(A, ox, oy, s, sy){
  if (!A.ready) return;
  const need = s * DPR * UA_S * 0.85, sc = A.sc;
  let i = sc.length - 1;
  while (i > 0 && sc[i] < need) i--;
  const ys = sy === undefined ? s : sy;
  ctx.drawImage(A.lv[i], ox + A.x0 * s, oy + A.y0 * ys, A.w * s, A.h * ys);
}
function uaEnd(){ ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }

// 機体の部品 (起動時に焼く)
const ART = {
  ship: svgBake("ship/body", 4.5),
  shadow: svgBake("ship/shadow", 2),
  flame: svgBake("ship/flame", 5),
  ghost: svgBake("ship/ghost", 3),
};

/* ---------- 装備ごとのキャンバスでの描き方 (キー = data/equipment.js の装備のキー) ----------
   draw(slot, S, now): 機体の座標系が uaXf で置かれている前提。S = アート1単位の画面 px */
const EQUIP_ART = {
  drill_starter: {
    frames: Array.from({ length: DRILL_FRAMES }, (_, f) => svgBake("equip/drill_starter", 4.5, { off: f * DRILL_PITCH / DRILL_FRAMES }, "f" + f)),
    heat: svgBake("equip/drill_heat", 4),
    draw(slot, S, now){
      const fi = Math.floor(drill.spin) % DRILL_FRAMES;
      const jx = drill.on && !state.fxLow ? (Math.random() - 0.5) * 0.5 * S : 0;   // 削っている間は細かく震える
      uaImg(this.frames[fi], slot.x * S + jx, slot.y * S, S);
      if (drill.heat > 0.02){ ctx.globalAlpha = drill.heat * (0.75 + 0.25 * Math.sin(now / 40)); uaImg(this.heat, (slot.x + DRILL_TIP - 1) * S, 0, S * (0.8 + drill.heat * 0.6)); ctx.globalAlpha = 1; }
    },
  },
};
