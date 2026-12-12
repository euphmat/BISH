"use strict";
/* =========================================================
   render/art-delve.js - 深い層の装備をキャンバスに描く (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ)

   きまりは render/art.js と同じ: 絵 (svg/equip-delve.js) は焼いておき、毎フレームは drawImage と線だけ。毎フレーム配列やオブジェクトを作らない
     EQUIP_ART.pile_iron / gun_magma / flame_coal / saw_iron (機体に付く部分) / bot_turret / bot_bell (飛ぶボット) / bomb_blast / bomb_auger (背中の台と玉)
     drawDelve = 焼けているブロック (game/delve.js の magma)・砲台の曳光 (game/delve-bot.js の turretTrace)・掘り進むドリル爆弾 (auger)
   drawDelve は render/draw.js の drawEquipWorld から 1 回だけ呼ぶ (自機とサブ機の分をまとめて)。連続発破のはじけは覚醒の効果の絵 (render/awake-fx.js)
   ========================================================= */

const DV_BELL_RING_MS = 420;   // 土鈴の響きが広がって消えるまで
const DV_FLASH_MS = 90;        // 砲台の砲口の光

Object.assign(EQUIP_ART, {
  /* パイルバンカー: 筒は機体に固定し、杭だけを撃つたびに飛び出させる (c.drill.kick: 1 → 0)。たまると筒の灯が光る (c.drill.pile) */
  pile_iron: {
    cs: svgBake("equip/pile_case", 4.5), st: svgBake("equip/pile_stake", 4.5), glow: svgBake("equip/pile_glow", 4),
    tc: [null, null, null, null], ts: [null, null, null, null],   // 覚醒の段ごと (楔の返し → 炸薬の筒 → 杭の束と金の杭)
    draw(slot, S, now, c){
      const w = c.drill, t = awakeTier(EQUIPS.pile_iron), k = w.kick;
      const ext = k >= 0.7 ? (1 - k) / 0.3 : k / 0.7;   // 速く飛び出して、ゆっくり戻る
      const back = ext * 0.7 * S;                        // 反動で筒が少し下がる
      uaImg(t ? tierArt(this.ts, t, "equip/pile_stake", 4.5) : this.st, (slot.x + ext * PILE_KICK_ART) * S - back, slot.y * S, S);
      uaImg(t ? tierArt(this.tc, t, "equip/pile_case", 4.5) : this.cs, slot.x * S - back, slot.y * S, S);
      if (w.pile > 0.6){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = (w.pile - 0.6) / 0.4 * (w.pile >= 1 ? 0.75 + 0.25 * Math.sin(now / 50) : 0.7);
        uaImg(this.glow, (slot.x + 7) * S - back, (slot.y - 2.6) * S, S * 0.6);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 溶岩砲: 撃つと少し下がり (反動)、口が光る。弾としぶきは drawShots (GUN_ART の shot / hit) */
  gun_magma: {
    body: svgBake("equip/gun_magma", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (釜の帯としずく → 噴き出し口 → 火口の砲口と黒曜石のとげ)
    flash: svgBake("fx/magma_flash", 4),
    shot: svgBake("fx/magma_ball", 7),
    hit: svgBake("fx/magma_splash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 0.8 * S, t = awakeTier(EQUIPS.gun_magma);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_magma", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + MAGMA_TIP[t] + 0.6) * S - kick, 0, S * (0.6 + 0.6 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 火炎放射器: 両翼に 1 本ずつ (下の翼は上下反転)。噴いている間 (c.guns.wing.flameAt から FLAME_SHOW_MS) は口から炎が伸びる (長さ = 炎の届く長さ) */
  flame_coal: {
    up: svgBake("equip/flame_coal_one", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/flame_coal_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (2 本目の管とふいご → 圧力の筒と熱よけ → 金の竜の頭)
    jet: [0, 1, 2].map(f => svgBake("fx/flame_jet", 3, { f }, "f" + f)),
    shot: svgBake("fx/magma_flash", 4), hit: svgBake("fx/magma_splash", 3),   // (弾は飛ばないが、飛び道具の表に要る)
    draw(slot, S, now, c){
      const g = c.guns.wing, t = awakeTier(EQUIPS.flame_coal), x = slot.x * S, y = BLADE_ROOT_Y * S;
      const U = t ? tierArt(this.tu, t, "equip/flame_coal_one", 4.5, { lo: false }, "u") : this.up, L = t ? tierArt(this.tl, t, "equip/flame_coal_one", 4.5, { lo: true }, "l") : this.lo;
      const age = now - g.flameAt, on = age >= 0 && age < FLAME_SHOW_MS && c.live();
      const len = on ? g.flameR / SHIP_SCALE / 40 : 0, fade = on ? 1 - age / FLAME_SHOW_MS * 0.5 : 0, J = this.jet[Math.floor(now / 55) % 3];
      for (let side = -1; side <= 1; side += 2){
        ctx.save(); ctx.translate(x, side * y); if (side > 0) ctx.scale(1, -1);
        uaImg(side < 0 ? U : L, 0, 0, S);
        if (on){
          ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade;
          uaImg(J, FLAME_TIP[t] * S, 0, S * len, S * (0.75 + 0.25 * Math.sin(now / 37 + side)));
          ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
    },
  },
  /* チェーンソー: 両翼に 1 本ずつ。鋸の歯が流れ (c.blade.spin)、覚醒で帯が伸びる (c.blade.size)。双頭鋸 (段 3) は後ろにも帯 */
  saw_iron: {
    mu: svgBake("equip/saw_motor", 4.5, { lo: false }, "u"),
    ml: svgBake("equip/saw_motor", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごとのモーター (返しの刃 → 赤い胴 → 金の胴)
    bf: [0, 1, 2, 3].map(() => [[], []]),                          // 帯のコマ [段][上 0 / 下 1][コマ]
    draw(slot, S, now, c){
      const w = c.blade, t = awakeTier(EQUIPS.saw_iron), fi = Math.floor(w.spin * SAW_FRAMES) % SAW_FRAMES, x = slot.x * S, y = BLADE_ROOT_Y * S;
      const jx = w.on && !state.fxLow ? (Math.random() - 0.5) * 0.4 * S : 0, size = w.size || 1;
      for (let side = -1; side <= 1; side += 2){
        const lo = side > 0, F = this.bf[t][lo ? 1 : 0];
        const B = F[fi] || (F[fi] = svgBake("equip/saw_bar" + AWK_SUFFIX[t], 4.5, { off: fi * SAW_PITCH / SAW_FRAMES, lo }, (lo ? "l" : "u") + fi));
        const M = t ? (lo ? tierArt(this.tl, t, "equip/saw_motor", 4.5, { lo: true }, "l") : tierArt(this.tu, t, "equip/saw_motor", 4.5, { lo: false }, "u")) : (lo ? this.ml : this.mu);
        ctx.save(); ctx.translate(x + jx, side * y); if (lo) ctx.scale(1, -1);
        if (t >= 3){ ctx.save(); ctx.translate((SAW_ROOT - 4 / SHIP_SCALE) * S, 0); ctx.scale(-size * 0.7, 1); uaImg(B, 0, 0, S); ctx.restore(); }
        uaImg(M, 0, 0, S);
        ctx.save(); ctx.translate(SAW_ROOT * S, 0); ctx.scale(size, 1); uaImg(B, 0, 0, S); ctx.restore();
        ctx.restore();
      }
    },
  },
  /* 砲台ボット: 移る間は浮いて飛び、着くと脚を下ろす (b.tur)。砲は狙う向き (b.aimA) へ回り、撃つと砲口が光る (b.zapAt)。砲台増設 (段 3) は両わきに小さな砲台 */
  bot_turret: {
    base: svgBake("equip/turret_base", 6), gun: svgBake("equip/turret_gun", 6), legs: svgBake("equip/turret_legs", 6), mini: svgBake("equip/turret_mini", 6),
    flash: svgBake("fx/magma_flash", 4),
    tb: [null, null, null, null], tg: [null, null, null, null],   // 覚醒の段ごと (背中の迫撃砲 → 長い砲身とスコープ → 金の縁取り)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_turret), x = toScreenX(b.x), y = toScreenY(b.y) + (b.tur ? 0 : Math.sin(now / 380 + b.k * 2.1) * 1.2 * S);
      uaXf(x, y, b.tur ? 0 : clamp(b.vx * 0.0012, -0.25, 0.25), b.face, 1);
      if (b.tur) uaImg(this.legs, 0, 0, S);
      uaImg(t ? tierArt(this.tb, t, "equip/turret_base", 6) : this.base, 0, 0, S);
      if (t >= 3){ uaImg(this.mini, -TURRET_MINI[0] * S, TURRET_MINI[1] * S, S); uaImg(this.mini, TURRET_MINI[0] * S, TURRET_MINI[1] * S, S); }
      const a = b.aimA, flip = Math.cos(a) < 0 ? -1 : 1, gy = y + TURRET_PIVOT * S;
      uaXf(x, gy, a, 1, flip);
      uaImg(t ? tierArt(this.tg, t, "equip/turret_gun", 6) : this.gun, 0, 0, S);
      const fa = (now - b.zapAt) / DV_FLASH_MS;
      if (fa >= 0 && fa < 1){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - fa;
        uaImg(this.flash, (t >= 2 ? 11.8 : 8.6) * S, 0, S * 0.7);
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      uaEnd();
    },
  },
  /* 土鈴ボット: 吊りひもの上の端を中心に揺れ、鳴ると大きく揺れて響きの輪が広がる (b.ring・広さ b.ringK ブロック) */
  bot_bell: {
    body: svgBake("equip/bot_bell", 6), ring: svgBake("fx/bell_ring", 3),
    tb: [null, null, null, null],   // 覚醒の段ごと (釉薬と小さな鈴 → 鈴なり → 大梵鐘)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_bell), x = toScreenX(b.x), y = toScreenY(b.y), age = (now - b.ring) / DV_BELL_RING_MS;
      if (age >= 0 && age < 1){
        const e = 1 - (1 - age) * (1 - age);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = (1 - age) * 0.85;
        uaXf(x, y, 0); uaImg(this.ring, 0, 0, zoom * b.ringK * BS / 16 * (0.35 + 0.65 * e));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      const rot = Math.sin(now / 260 + b.k * 1.7) * 0.1 + (age >= 0 && age < 1 ? Math.sin(age * 18) * 0.3 * (1 - age) : 0);
      uaXf(x, y - BELL_HANG * S, rot, b.face, 1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_bell", 6) : this.body, 0, BELL_HANG * S, S);
      uaEnd();
    },
  },
  /* 連続発破: 土爆弾と同じ台にダイナマイトの束が 2 つ。続く発破は覚醒の効果の絵 (fx/awk_blast) */
  bomb_blast: {
    key: "bomb_blast", ballName: "equip/blast_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (4 本の束 → 起爆の箱 → 黒と金の束)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/blast_ball", 5),
    burst: svgBake("fx/blast_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* ドリル爆弾: 台にドリルの弾が 2 つ。はじけたあと掘り進む姿は drawDelve */
  bomb_auger: {
    key: "bomb_auger", ballName: "equip/auger_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (光る溝 → 太い刃 → 金のドリル)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/auger_ball", 5),
    burst: svgBake("fx/auger_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
});
// render/art.js が先に作った番号の並びに、ここで足した分を入れる
for (const k of BOMB_KEYS) BOMB_ART[EQUIPS[k].bombI] = EQUIP_ART[k];
for (const k of GUN_KEYS) GUN_ART[EQUIPS[k].shotI] = EQUIP_ART[k];

let dvBurnArt = null;
// 焼けているブロック・砲台の曳光・掘り進むドリル爆弾 (render/draw.js の drawEquipWorld から)
function drawDelve(now){
  const M = magma, T = turretTrace, G = auger, m = 40;
  if (M.n){   // 焼けているブロック: 赤熱がゆらぐ
    const A = dvBurnArt || (dvBurnArt = svgBake("fx/magma_burn", 3));
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < MAGMA_MAX; k++){
      if (!M.live[k]) continue;
      const i = M.cell[k], x = toScreenX(g2w(i % D) + BS / 2), y = toScreenY(g2w((i / D) | 0) + BS / 2);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(now / 90 + k * 1.3);
      uaXf(x, y, (k & 3) * 1.571);
      uaImg(A, 0, 0, zoom);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    uaEnd();
  }
  if (now - T.last < TURRET_TRACE_MS){   // 砲台の曳光: 砲口から当たった所へ、すぐ消える光の線
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (let k = 0; k < TURRET_TRACE_MAX; k++){
      const age = (now - T.at[k]) / TURRET_TRACE_MS;
      if (age < 0 || age >= 1) continue;
      const x0 = toScreenX(T.x0[k]), y0 = toScreenY(T.y0[k]), x1 = toScreenX(T.x1[k]), y1 = toScreenY(T.y1[k]);
      if (Math.max(x0, x1) < -m || Math.max(y0, y1) < -m || Math.min(x0, x1) > CW + m || Math.min(y0, y1) > CH + m) continue;
      const hx = x0 + (x1 - x0) * Math.min(1, age * 2.5), hy = y0 + (y1 - y0) * Math.min(1, age * 2.5);
      ctx.globalAlpha = 1 - age;
      ctx.beginPath(); ctx.moveTo(x0 + (hx - x0) * age, y0 + (hy - y0) * age); ctx.lineTo(hx, hy);
      ctx.strokeStyle = "rgba(255,190,90,.45)"; ctx.lineWidth = Math.max(2, 3.2 * zoom); ctx.stroke();
      ctx.strokeStyle = "#fff4c8"; ctx.lineWidth = Math.max(1, 1.1 * zoom); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
  }
  if (G.n){   // 掘り進むドリル爆弾 (先を中心へ向け、震える)
    const S = shipPx(), A = EQUIP_ART.bomb_auger;
    for (let k = 0; k < AUGER_MAX; k++){
      if (!G.live[k]) continue;
      const x = toScreenX(G.x[k]), y = toScreenY(G.y[k]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      uaXf(x + Math.sin(G.spin[k] * 3.1) * 0.4 * S, y + Math.cos(G.spin[k] * 2.7) * 0.4 * S, G.a[k]);
      uaImg(bombBallArt(A, G.tier[k]), 0, 0, S * 1.1);
    }
    uaEnd();
  }
}
