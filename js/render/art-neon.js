"use strict";
/* =========================================================
   render/art-neon.js - ネオンの星の装備をキャンバスに描く (ユーザーの指示: ネオンの星の武器の開発)

   きまりは render/art.js と同じ: 絵 (svg/equip-neon.js) は焼いておき、毎フレームは drawImage だけ。毎フレーム配列やオブジェクトを作らない
     EQUIP_ART.gun_tick / gun_glass (機体に付く部分。弾としぶきは drawShots の GUN_ART)
     drawNeonArms = 仕掛けた時限弾 (針が回り、はじける前に赤く点滅)・はじけた所・色ガラスのかけら (game/neon-arms.js)
   drawNeonArms は render/draw.js の drawEquipWorld から 1 回だけ呼ぶ (自機とサブ機の分をまとめて)
   ========================================================= */

const NE_BOOM_MS = 360;   // 時限弾のはじけが広がって消えるまで

Object.assign(EQUIP_ART, {
  /* 時限砲: 撃つと少し下がり (反動)、口が琥珀に光る */
  gun_tick: {
    body: svgBake("equip/gun_tick", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (歯車 → 振り子 → 金の時計と青い光)
    flash: svgBake("fx/tick_flash", 4),
    shot: svgBake("fx/tick_shell", 7),
    hit: svgBake("fx/tick_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 0.9 * S, t = awakeTier(EQUIPS.gun_tick);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_tick", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + TICK_TIP[t] + 0.6) * S - kick, 0, S * (0.6 + 0.5 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* ステンドグラス砲: 両翼に 1 本ずつ (下の翼は上下反転の版)。撃つと口が青緑に光る */
  gun_glass: {
    up: svgBake("equip/gun_glass_one", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/gun_glass_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (窓が 2 つ → 尖塔の飾り → 金の枠と薔薇窓)
    flash: svgBake("fx/glass_flash", 4),
    shot: svgBake("fx/glass_ball", 7),
    hit: svgBake("fx/glass_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.wing, kick = g.flash * g.flash * 0.7 * S, x = slot.x * S - kick, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.gun_glass);
      uaImg(t ? tierArt(this.tu, t, "equip/gun_glass_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/gun_glass_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        const fx = x + (GLASS_TIP + 0.5) * S, k = S * (0.55 + 0.5 * g.flash);
        uaImg(this.flash, fx, -y, k); uaImg(this.flash, fx, y, k);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
});
// render/art.js が先に作った番号の並びに、ここで足した分を入れる
for (const k of GUN_KEYS) GUN_ART[EQUIPS[k].shotI] = EQUIP_ART[k];

let neArt = null;
const neArtGet = () => neArt || (neArt = {
  bomb: svgBake("fx/tick_bomb", 4), hand: svgBake("fx/tick_hand", 6), boom: svgBake("fx/tick_boom", 3),
  shard: [0, 1, 2, 3].map(h => svgBake("fx/glass_shard", 7, { h }, "h" + h)),
});
// 仕掛けた時限弾・はじけた所・色ガラスのかけら (render/draw.js の drawEquipWorld から)
function drawNeonArms(now){
  const T = ticks, H = shards, m = 60;
  const boomOn = now - T.fx[(T.fxHead + TICK_MAX - 1) % TICK_MAX] < NE_BOOM_MS;
  if (!T.n && !H.n && !boomOn) return;
  const A = neArtGet();
  if (T.n){   // 仕掛けた時限弾: 針が回り、はじける前の 0.4 秒は赤く点滅。重ねた数だけ大きく
    for (let k = 0; k < TICK_MAX; k++){
      if (!T.live[k]) continue;
      const x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      const left = T.at[k] - now, sz = zoom * (0.85 + 0.12 * T.stack[k]), pulse = left < 400 ? 0.5 + 0.5 * Math.sin(now / 35) : 0;
      uaXf(x, y, 0);
      uaImg(A.bomb, 0, 0, sz);
      uaXf(x, y, (now - T.born[k]) / 1000 * 6.283);
      uaImg(A.hand, 0, 0, sz);
      if (pulse > 0 || T.stack[k] > 1){
        uaEnd();
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25 + 0.5 * pulse;
        ctx.fillStyle = "#ff5a4a"; ctx.beginPath(); ctx.arc(x, y, sz * (5 + T.stack[k]), 0, 6.283); ctx.fill();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    }
    uaEnd();
  }
  if (boomOn){   // はじけた所: 琥珀の閃光が広がって消える
    ctx.globalCompositeOperation = "lighter";
    for (let f = 0; f < TICK_MAX; f++){
      const age = (now - T.fx[f]) / NE_BOOM_MS;
      if (age < 0 || age >= 1) continue;
      const x = toScreenX(T.fxX[f]), y = toScreenY(T.fxY[f]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      ctx.globalAlpha = 1 - age * age;
      uaXf(x, y, f * 0.7);
      uaImg(A.boom, 0, 0, zoom * T.fxR[f] / 16 * (0.6 + 0.5 * age));
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    uaEnd();
  }
  if (H.n){   // 色ガラスのかけら
    const S = shipPx();
    for (let s = 0; s < SHARD_MAX; s++){
      if (!H.live[s]) continue;
      const x = toScreenX(H.x[s]), y = toScreenY(H.y[s]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      uaXf(x, y, Math.atan2(H.vy[s], H.vx[s]));
      uaImg(A.shard[H.hue[s]], 0, 0, S * 1.2);
    }
    uaEnd();
  }
}
