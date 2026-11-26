"use strict";
/* =========================================================
   render/art.js - 焼いたアートをキャンバスに描く (自機と装備・宇宙基地)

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

// 宇宙基地の部品 (svg/base.js)。1 アート単位 = 1 ワールド単位。描き方は render/draw.js の drawBase
const BASE_ART = {
  ring: svgBake("base/ring", 3.4),
  hub: svgBake("base/hub", 4),
  panel: svgBake("base/panel", 4),
};

/* ---------- 装備ごとのキャンバスでの描き方 (キー = data/equipment.js の装備のキー) ----------
   draw(slot, S, now): 機体に付く装備。機体の座標系が uaXf で置かれている前提。S = アート1単位の画面 px
   drawWorld(now):     機体に付かない装備 (ボット)。ワールドの位置に自分で描く (render/draw.js の drawEquipWorld) */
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

  /* リーフブレード: 金具と軸は翼に固定し、葉だけを軸のまわりに回して両翼に描く。
     装着中は常に回り、切っている間は速く回る (game/blade.js の blade.spin)。下の翼は上下反転 = 逆回り */
  blade_leaf: {
    up: svgBake("equip/blade_leaf_spin", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/blade_leaf_spin", 4.5, { lo: true }, "l"),
    arm: svgBake("equip/blade_arm", 4.5),
    draw(slot, S){
      const x = slot.x * S, y = BLADE_ROOT_Y * S, hx = x + BLADE_HUB * S, a = blade.spin;
      uaImg(this.arm, x, -y, S);
      uaImg(this.arm, x, y, S);
      ctx.save(); ctx.translate(hx, -y); ctx.rotate(a); uaImg(this.up, 0, 0, S); ctx.restore();
      ctx.save(); ctx.translate(hx, y); ctx.scale(1, -1); ctx.rotate(a); uaImg(this.lo, 0, 0, S); ctx.restore();
    },
  },

  /* クラウドボット: 機体には付かない。自機のまわりを飛ぶ本体と、落とした雷を描く (game/bot.js の bot) */
  bot_cloud: {
    body: svgBake("equip/bot_cloud", 6),
    drawWorld(now){
      if (!bot.active) return;
      const S = shipPx();
      // 雷 (落としてから 0.11 秒だけ。シアン = 自機の色)
      const age = (now - bot.zapAt) / 110;
      if (age >= 0 && age < 1){
        const b = bot.bolt;
        ctx.beginPath(); ctx.moveTo(toScreenX(b[0]), toScreenY(b[1]));
        for (let k = 1; k < 6; k++) ctx.lineTo(toScreenX(b[k * 2]), toScreenY(b[k * 2 + 1]));
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - age; ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(125,249,255,.5)"; ctx.lineWidth = Math.max(2, 4 * zoom); ctx.stroke();
        ctx.strokeStyle = "#f2ffff"; ctx.lineWidth = Math.max(1, 1.4 * zoom); ctx.stroke();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
      const sy = toScreenY(bot.y) + Math.sin(now / 380) * 1.2 * S;   // ふわふわ上下する
      uaXf(toScreenX(bot.x), sy, clamp(bot.vx * 0.0012, -0.25, 0.25), bot.face, 1);
      uaImg(this.body, 0, 0, S);
      uaEnd();
    },
  },
};
