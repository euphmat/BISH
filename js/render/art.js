"use strict";
/* =========================================================
   render/art.js - 焼いたアートをキャンバスに描く (自機と装備。宇宙基地は render/base.js)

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
   draw(slot, S, now, c): 機体に付く装備。機体の座標系が uaXf で置かれている前提。S = アート1単位の画面 px。
                          c = 付けている船 (自機 SHIP_MAIN / サブ機 subs[k].ship: game/sub.js)。回転などの状態は c.drill などから読む
   drawBot(now, b):       機体に付かない装備 (ボット)。ボット b のワールドの位置に描く (render/draw.js の drawEquipWorld)
   飛んでいるボムと爆発は、どちらの船のものも drawBombs でまとめて描く */
const EQUIP_ART = {
  drill_starter: {
    frames: Array.from({ length: DRILL_FRAMES }, (_, f) => svgBake("equip/drill_starter", 4.5, { off: f * DRILL_PITCH / DRILL_FRAMES }, "f" + f)),
    heat: svgBake("equip/drill_heat", 4),
    draw(slot, S, now, c){
      const w = c.drill, fi = Math.floor(w.spin) % DRILL_FRAMES;
      const jx = w.on && !state.fxLow ? (Math.random() - 0.5) * 0.5 * S : 0;   // 削っている間は細かく震える
      uaImg(this.frames[fi], slot.x * S + jx, slot.y * S, S);
      if (w.heat > 0.02){ ctx.globalAlpha = w.heat * (0.75 + 0.25 * Math.sin(now / 40)); uaImg(this.heat, (slot.x + DRILL_TIP - 1) * S, 0, S * (0.8 + w.heat * 0.6)); ctx.globalAlpha = 1; }
    },
  },

  /* リーフブレード: 金具と軸は翼に固定し、葉だけを軸のまわりに回して両翼に描く。
     装着中は常に回り、切っている間は速く回る (game/blade.js の blade.spin)。下の翼は上下反転 = 逆回り
     覚醒すると葉が大きくなる (blade.size 倍。大きくしてもぼけないよう、少し大きめに焼く) */
  blade_leaf: {
    up: svgBake("equip/blade_leaf_spin", 14, { lo: false }, "u"),   // 覚醒 10 で 3.5 倍まで大きくなる
    lo: svgBake("equip/blade_leaf_spin", 14, { lo: true }, "l"),
    arm: svgBake("equip/blade_arm", 4.5),
    draw(slot, S, now, c){
      const w = c.blade, x = slot.x * S, y = BLADE_ROOT_Y * S, hx = x + BLADE_HUB * S, a = w.spin, k = S * w.size;
      uaImg(this.arm, x, -y, S);
      uaImg(this.arm, x, y, S);
      ctx.save(); ctx.translate(hx, -y); ctx.rotate(a); uaImg(this.up, 0, 0, k); ctx.restore();
      ctx.save(); ctx.translate(hx, y); ctx.scale(1, -1); ctx.rotate(a); uaImg(this.lo, 0, 0, k); ctx.restore();
    },
  },

  /* クラウドボット: 機体には付かない。持ち主のまわりを飛ぶ本体と、落とした雷を描く (game/bot.js のボット b) */
  bot_cloud: {
    body: svgBake("equip/bot_cloud", 6),
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx();
      // 雷 (落としてから 0.11 秒だけ。シアン = 自機の色)
      const age = (now - b.zapAt) / 110;
      if (age >= 0 && age < 1){
        const o = b.bolt;
        ctx.beginPath(); ctx.moveTo(toScreenX(o[0]), toScreenY(o[1]));
        for (let k = 1; k < 6; k++) ctx.lineTo(toScreenX(o[k * 2]), toScreenY(o[k * 2 + 1]));
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - age; ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(125,249,255,.5)"; ctx.lineWidth = Math.max(2, 4 * zoom); ctx.stroke();
        ctx.strokeStyle = "#f2ffff"; ctx.lineWidth = Math.max(1, 1.4 * zoom); ctx.stroke();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
      const sy = toScreenY(b.y) + Math.sin(now / 380 + b.k * 2.1) * 1.2 * S;   // ふわふわ上下する
      uaXf(toScreenX(b.x), sy, clamp(b.vx * 0.0012, -0.25, 0.25), b.face, 1);
      uaImg(this.body, 0, 0, S);
      uaEnd();
    },
  },

  /* 泥爆弾: エンジンの間の台に玉が2つ。投げた玉 (後ろの受け皿) は少しずつ戻る (game/bomb.js の bomb.reload)。
     飛んでいるボムは回りながら落ち、爆発しそうになると脈打つ。爆発は泥しぶきが広がって消える (ブロックと同じワールドの大きさで) */
  bomb_mud: {
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/mud_ball", 5),
    burst: svgBake("fx/mud_burst", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = slot.y * S, r = c.bombW.reload, k = BOMB_IN_RACK * S;
      uaImg(this.rack, x, y, S);
      uaImg(this.ball, x + BOMB_RACK_X * S, y, k);
      if (r > 0.02) uaImg(this.ball, x - BOMB_RACK_X * S, y, k * (r < 1 ? 0.4 + 0.6 * r + 0.15 * Math.sin(r * Math.PI) : 1));
    },
  },
};

// 飛んでいるボムと爆発の泥しぶき (自機とサブ機のどちらが投げたものも。game/bomb.js の bomb)
function drawBombs(now){
  const A = EQUIP_ART.bomb_mud, S = shipPx(), z = zoom;
  if (now - bomb.boomAt[(bomb.boomHead + BOOM_MAX - 1) % BOOM_MAX] >= BOOM_MS && !bomb.n) return;   // 何も無い
  for (let k = 0; k < BOOM_MAX; k++){
    const age = (now - bomb.boomAt[k]) / BOOM_MS;
    if (age < 0 || age >= 1) continue;
    ctx.globalAlpha = 1 - age * age;
    uaXf(toScreenX(bomb.boomX[k]), toScreenY(bomb.boomY[k]), k * 1.7);
    uaImg(A.burst, 0, 0, z * bomb.boomR[k] / 16 * (0.55 + 0.6 * (1 - (1 - age) * (1 - age))));
  }
  ctx.globalAlpha = 1;
  if (bomb.n){
    for (let i = 0; i < BOMB_MAX; i++){
      if (!bomb.st[i]) continue;
      const left = bomb.fuse[i] - bomb.t[i], pulse = left < 0.35 ? 1 + 0.25 * Math.abs(Math.sin(now / 35)) : 1;
      uaXf(toScreenX(bomb.x[i]), toScreenY(bomb.y[i]), bomb.rot[i]);
      uaImg(A.ball, 0, 0, S * pulse);
    }
  }
  uaEnd();
}

/* 覚醒したボットの大きな雷 (game/bot.js の thunder)。空から当たる所まで太い折れ線と、当たった所の光
   ボットの受け口がいくつあっても、ここで1回だけ描く (render/draw.js の drawEquipWorld) */
function drawThunder(now){
  const T = thunder;
  if (now - T.at[(T.head + BOT_THUNDER_MAX - 1) % BOT_THUNDER_MAX] >= BOT_THUNDER_MS) return;   // いちばん新しいものも消えていれば何もしない
  ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let h = 0; h < BOT_THUNDER_MAX; h++){
    const age = (now - T.at[h]) / BOT_THUNDER_MS;
    if (age < 0 || age >= 1) continue;
    const o = h * BOT_THUNDER_PTS * 2, fade = 1 - age, flick = age < 0.35 ? 1 : 0.55 + 0.45 * Math.sin(age * 40);
    ctx.beginPath(); ctx.moveTo(toScreenX(T.pts[o]), toScreenY(T.pts[o + 1]));
    for (let k = 1; k < BOT_THUNDER_PTS; k++) ctx.lineTo(toScreenX(T.pts[o + k * 2]), toScreenY(T.pts[o + k * 2 + 1]));
    ctx.globalAlpha = fade * flick;
    ctx.strokeStyle = "rgba(125,249,255,.35)"; ctx.lineWidth = Math.max(4, 11 * zoom); ctx.stroke();
    ctx.strokeStyle = "rgba(170,250,255,.8)"; ctx.lineWidth = Math.max(2, 4.5 * zoom); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, 1.8 * zoom); ctx.stroke();
    // 当たった所の光 (広がって消える)
    const x = toScreenX(T.x[h]), y = toScreenY(T.y[h]), r = (10 + 22 * age) * zoom;
    ctx.globalAlpha = fade * fade * 0.55; ctx.fillStyle = "#7df9ff";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = fade * fade; ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}
