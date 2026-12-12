"use strict";
/* =========================================================
   render/option.js - オプションを描く (game/option.js。最大 2 機。絵は同じ)

   自機と同じ大きさ・同じ描き方 (つなぐ光 → 影 → 2基の噴射炎 → 機体 → 装備)。機体と炎の絵は琥珀 (svg/ship.js の ship/opt・ship/opt_flame)。
   装備は render/art.js の EQUIP_ART[キー].draw(…, o.ship) をそのまま使う (回転などはオプションの武器の状態から)。
   ボット・ボムは render/draw.js の drawEquipWorld がまとめて描く。耐久と積み荷は持たないので計器は無い
   自機とのあいだに、自機からオプションへ流れる光の粒 (ship/opt_link) を OPT_LINK_N 個 (「演出を控えめにする」では出さない)
   絵は初めて描くときに焼く。画面の外なら何もしない
   ========================================================= */

const OPT_LINK_N = 3;   // つなぐ光の粒の数 (1 機あたり)
let optArt = null;
const optArtGet = () => optArt || (optArt = { body: svgBake("ship/opt", 4.5), flame: svgBake("ship/opt_flame", 5), link: svgBake("ship/opt_link", 3) });

function drawOpts(now){
  for (let q = 0; q < OPT_MAX; q++) if (opts[q].O) drawOneOpt(opts[q], now);
}
function drawOneOpt(o, now){
  const S = shipPx(), sx = toScreenX(o.x), sy = toScreenY(o.y), m = 70 * S;
  if (sx < -m || sy < -m || sx > CW + m || sy > CH + m) return;
  const A = optArtGet();
  // つなぐ光: 自機からオプションへ流れる粒
  if (!state.fxLow){
    const px = toScreenX(player.x), py = toScreenY(player.y);
    for (let i = 0; i < OPT_LINK_N; i++){
      const t = ((now / 700 + o.q * 0.37 + i / OPT_LINK_N) % 1), f = 0.25 + 0.65 * t;   // (両端の機体の上には出さない)
      ctx.globalAlpha = 0.55 * Math.sin(Math.PI * (f - 0.25) / 0.65);
      uaXf(px + (sx - px) * f, py + (sy - py) * f, 0); uaImg(A.link, 0, 0, S * 0.8); uaEnd();
    }
    ctx.globalAlpha = 0.4; uaXf(sx + 4 * S, sy + 6 * S, o.angle); uaImg(ART.shadow, 0, 0, S); uaEnd();
    ctx.globalAlpha = 1;
  }
  uaXf(sx, sy, o.angle);
  const fl = 1 + 0.12 * Math.sin(now / 27 + 2.1 + o.q) + 0.07 * Math.sin(now / 10.7 + o.q);
  const len = (o.boosting ? 1.9 : o.moving ? 1 : 0.4) * fl, wid = o.boosting ? 0.85 : 0.6;
  uaImg(A.flame, -18.2 * S, -7.9 * S, S * len, S * wid);
  uaImg(A.flame, -18.2 * S, 7.9 * S, S * len, S * wid);
  uaImg(A.body, 0, 0, S);
  const eq = o.O.equip;
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const slot = SLOT_KEYS[k], a = EQUIP_ART[eq[slot]];
    if (a && a.draw) a.draw(SLOTS[slot], S, now, o.ship);
  }
  uaEnd();
}
