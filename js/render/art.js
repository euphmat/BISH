"use strict";
/* =========================================================
   render/art.js - 焼いたアートをキャンバスに描く (自機と装備。宇宙基地は render/base.js)

   アートの中身 (SVG) は js/svg/ にあり、ここでは svgBake で焼いた画像を drawImage するだけ。
   毎フレーム SVG を描き直すことはしない (重くなるため)。

     uaXf(x, y, ang, sx, sy)   画面座標 (CSS px) に機体の座標系を置く (+x が機首)
     uaImg(A, ox, oy, s, sy)   焼いたアート A の原点を (ox, oy) に置き、s 倍で描く。画面上の大きさに近い段を選ぶ
     uaEnd()                   変換を基準 (dpr) に戻す
   uaXfTo / uaImgTo は描く先 g を選べる版 (作り置きの画像に焼くとき: render/base.js の倉庫)
   ========================================================= */

let UA_S = 1;   // いまの変換の拡大率 (ミップの段の選択に使う)
function uaXfTo(g, x, y, a, sx, sy){
  if (sx === undefined) sx = 1;
  if (sy === undefined) sy = sx;
  const k = DPR, c = Math.cos(a) * k, s = Math.sin(a) * k;
  g.setTransform(c * sx, s * sx, -s * sy, c * sy, x * k, y * k);
  UA_S = sx > sy ? sx : sy;
}
// 描けたら true (焼いた絵がまだ読み込み中なら false)
function uaImgTo(g, A, ox, oy, s, sy){
  if (!A.ready) return false;
  const need = s * DPR * UA_S * 0.85, sc = A.sc;
  let i = sc.length - 1;
  while (i > 0 && sc[i] < need) i--;
  const ys = sy === undefined ? s : sy;
  g.drawImage(A.lv[i], ox + A.x0 * s, oy + A.y0 * ys, A.w * s, A.h * ys);
  return true;
}
function uaXf(x, y, a, sx, sy){ uaXfTo(ctx, x, y, a, sx, sy); }
function uaImg(A, ox, oy, s, sy){ uaImgTo(ctx, A, ox, oy, s, sy); }
function uaEnd(){ ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }

// 機体の部品 (起動時に焼く)
const ART = {
  ship: svgBake("ship/body", 4.5),
  shadow: svgBake("ship/shadow", 2),
  flame: svgBake("ship/flame", 5),
  ghost: svgBake("ship/ghost", 3),
};
/* 覚醒の段の絵 (ユーザーの指示: 覚醒 3・6・最大で見た目が大きく変わる。絵は svg/awake-equip.js・svg/awake-nature.js)
   L = 段ごとの入れ物 [もと, 段 1, 段 2, 段 3]。段 t = awakeTier(装備)。はじめてその段になったときに 1 回だけ焼く (起動を軽く) */
function tierArt(L, t, name, sc, args, key){ return L[t] || (L[t] = svgBake(name + AWK_SUFFIX[t], sc, args, key)); }


/* ---------- 装備ごとのキャンバスでの描き方 (キー = data/equipment.js の装備のキー) ----------
   draw(slot, S, now, c): 機体に付く装備。機体の座標系が uaXf で置かれている前提。S = アート1単位の画面 px。
                          c = 付けている船 (自機 SHIP_MAIN / サブ機 subs[k].ship: game/sub.js)。回転などの状態は c.drill などから読む
   drawBot(now, b):       機体に付かない装備 (ボット)。ボット b のワールドの位置に描く (render/draw.js の drawEquipWorld)
   飛んでいるボムと爆発・毒の雲は、どちらの船のものも drawBombs でまとめて描く。飛んでいる弾は drawShots */
const EQUIP_ART = {
  drill_starter: {
    frames: Array.from({ length: DRILL_FRAMES }, (_, f) => svgBake("equip/drill_starter", 4.5, { off: f * DRILL_PITCH / DRILL_FRAMES }, "f" + f)),
    tf: [null, [], [], []],   // 覚醒の段ごとのコマ (はじめて使うときに焼く)
    heat: svgBake("equip/drill_heat", 4),
    draw(slot, S, now, c){
      const w = c.drill, fi = Math.floor(w.spin) % DRILL_FRAMES, t = awakeTier(EQUIPS.drill_starter), F = t ? this.tf[t] : this.frames;
      const A = F[fi] || (F[fi] = svgBake("equip/drill_starter" + AWK_SUFFIX[t], 4.5, { off: fi * DRILL_PITCH / DRILL_FRAMES }, "f" + fi));
      const jx = w.on && !state.fxLow ? (Math.random() - 0.5) * 0.5 * S : 0;   // 削っている間は細かく震える
      uaImg(A, slot.x * S + jx, slot.y * S, S);
      if (w.heat > 0.02){   // 先端の赤熱 (ツインドリル・トライドリルは先端ごとに)
        const P = DRILL_TIPS[t], k = S * (0.8 + w.heat * 0.6);
        ctx.globalAlpha = w.heat * (0.75 + 0.25 * Math.sin(now / 40));
        for (let j = 0; j < P.length; j++) uaImg(this.heat, (slot.x + P[j][0]) * S, (slot.y + P[j][1]) * S, k);
        ctx.globalAlpha = 1;
      }
    },
  },

  /* リーフブレード: 金具と軸は翼に固定し、葉だけを軸のまわりに回して両翼に描く。
     装着中は常に回り、切っている間は速く回る (game/blade.js の blade.spin)。下の翼は上下反転 = 逆回り
     覚醒すると葉が大きくなる (blade.size 倍。大きくしてもぼけないよう、少し大きめに焼く) */
  blade_leaf: {
    up: svgBake("equip/blade_leaf_spin", 14, { lo: false }, "u"),   // 覚醒 10 で 2.7 倍まで大きくなる
    lo: svgBake("equip/blade_leaf_spin", 14, { lo: true }, "l"),
    arm: svgBake("equip/blade_arm", 4.5),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごとの回る葉 (十字の 2 枚 → 4 枚の風車 → 6 枚と花)
    draw(slot, S, now, c){
      const w = c.blade, x = slot.x * S, y = BLADE_ROOT_Y * S, hx = x + BLADE_HUB * S, a = w.spin, k = S * w.size, t = awakeTier(EQUIPS.blade_leaf);
      const U = t ? tierArt(this.tu, t, "equip/blade_leaf_spin", 14, { lo: false }, "u") : this.up, L = t ? tierArt(this.tl, t, "equip/blade_leaf_spin", 14, { lo: true }, "l") : this.lo;
      uaImg(this.arm, x, -y, S);
      uaImg(this.arm, x, y, S);
      ctx.save(); ctx.translate(hx, -y); ctx.rotate(a); uaImg(U, 0, 0, k); ctx.restore();
      ctx.save(); ctx.translate(hx, y); ctx.scale(1, -1); ctx.rotate(a); uaImg(L, 0, 0, k); ctx.restore();
    },
  },

  /* クラウドボット: 機体には付かない。持ち主のまわりを飛ぶ本体と、落とした雷を描く (game/bot.js のボット b) */
  bot_cloud: {
    body: svgBake("equip/bot_cloud", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (雨雲 → 雷雲 → 雷神)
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
      const t = awakeTier(EQUIPS.bot_cloud);
      uaXf(toScreenX(b.x), sy, clamp(b.vx * 0.0012, -0.25, 0.25), b.face, 1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_cloud", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },

  /* フラワーボット: 機体には付かない。花びらだけを回し (b.spin)、吸い込んでいる間は速く回って、まわりがピンクに光る (b.pull)。
     取りに行っている間は、飛ぶ向きに少し傾く。吸い込んだ素材が持ち主の船へ飛んで行く様子は drawFlowerFly */
  bot_flower: {
    leaves: svgBake("equip/bot_flower_leaves", 6),
    petals: svgBake("equip/bot_flower_petals", 6),
    core: svgBake("equip/bot_flower_core", 6),
    glow: svgBake("fx/flower_glow", 3),
    tp: [null, null, null, null], tk: [null, null, null, null],   // 覚醒の段ごとの花びらと後ろ (八重咲き → 蝶の羽 → 金の花冠と後光)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), x = toScreenX(b.x), y = toScreenY(b.y) + Math.sin(now / 420 + b.k * 2.1) * 1.2 * S, t = awakeTier(EQUIPS.bot_flower);
      if (b.pull > 0.02){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = b.pull * (0.7 + 0.3 * Math.sin(now / 160));
        uaXf(x, y, 0); uaImg(this.glow, 0, 0, S * (1 + 0.15 * b.pull)); uaEnd();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      uaXf(x, y, clamp(b.vx * 0.001, -0.2, 0.2), b.face, 1);
      if (t){   // 後ろ (回さない。蝶の羽は羽ばたく)
        const k = t === 2 ? 0.6 + 0.4 * Math.abs(Math.cos(now / 140 + b.k)) : 1;
        ctx.save(); ctx.scale(k, 1); uaImg(tierArt(this.tk, t, "equip/bot_flower_back", 6), 0, 0, S); ctx.restore();
      }
      uaImg(this.leaves, 0, 0, S);
      ctx.save(); ctx.rotate(b.spin); uaImg(t ? tierArt(this.tp, t, "equip/bot_flower_petals", 6) : this.petals, 0, 0, S); ctx.restore();
      uaImg(this.core, 0, 0, S);
      uaEnd();
    },
  },

  /* 土爆弾: エンジンの間の台に玉が2つ。投げた玉 (後ろの受け皿) は少しずつ戻る (game/bomb.js の bomb.reload)。
     飛んでいるボムは回りながら落ち、爆発しそうになると脈打つ。爆発は土しぶきが広がって消える (ブロックと同じワールドの大きさで) */
  bomb_soil: {
    key: "bomb_soil", ballName: "equip/soil_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (とげの機雷 → 溶岩の岩 → 隕石の核)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/soil_ball", 5),
    burst: svgBake("fx/soil_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },

  /* ---------- ユーザーの指示で足した武器 ---------- */
  /* 水鉄砲: 機首にタンクとノズル。撃つと少し後ろへ下がり (反動)、銃口が光る (game/gun.js の c.guns.nose.flash)。弾としぶきは drawShots */
  gun_water: {
    body: svgBake("equip/gun_water", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (横のタンク → 3 連ノズル → 水素砲)
    flash: svgBake("fx/water_flash", 4),
    shot: svgBake("fx/water_drop", 7),
    hit: svgBake("fx/water_splash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 0.9 * S, t = awakeTier(EQUIPS.gun_water);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_water", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){ ctx.globalAlpha = g.flash; uaImg(this.flash, (slot.x + GUN_WATER_TIP + 0.6) * S - kick, 0, S * (0.6 + 0.6 * g.flash)); ctx.globalAlpha = 1; }
    },
  },
  /* サンドガン: 両翼 (リーフブレードの金具と同じ所) に1本ずつ。下の翼は上下反転 (光の向きを合わせた lo の版)。撃つと反動と銃口の光 */
  gun_sand: {
    up: svgBake("equip/gun_sand_one", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/gun_sand_one", 4.5, { lo: true }, "l"),
    flash: svgBake("fx/sand_flash", 4),
    shot: svgBake("fx/sand_grain", 7),
    hit: svgBake("fx/sand_puff", 3),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (2 連 → ガトリング → 砂嵐の大砲)
    draw(slot, S, now, c){
      const g = c.guns.wing, kick = g.flash * g.flash * 0.7 * S, x = slot.x * S - kick, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.gun_sand);
      uaImg(t ? tierArt(this.tu, t, "equip/gun_sand_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/gun_sand_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
      if (g.flash > 0.05){
        ctx.globalAlpha = g.flash;
        const fx = x + (GUN_SAND_TIP + 0.5) * S, k = S * (0.55 + 0.5 * g.flash);
        uaImg(this.flash, fx, -y, k); uaImg(this.flash, fx, y, k);
        ctx.globalAlpha = 1;
      }
    },
  },
  /* マッシュルームボム: 土爆弾と同じ台に、光るキノコのボムが2つ。爆発は胞子の煙、そのあと毒の雲 (cloud) がしばらくただよう */
  bomb_mushroom: {
    key: "bomb_mushroom", ballName: "equip/mushroom_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (笠の形 → 株立ち → 光る大キノコ)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/mushroom_ball", 5),
    burst: svgBake("fx/spore_burst", 3),
    cloud: svgBake("fx/spore_cloud", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
};
// 背中の台と玉 2 つ (投げた玉は少しずつ戻る: c.bombW.reload)。A = そのボムの EQUIP_ART。台と玉は覚醒の段の絵 (台は 3 つのボムで同じ)
const RACK_TIERS = [null, null, null, null];
function bombBallArt(A, t){ return t ? tierArt(A.tb, t, A.ballName, 5) : A.ball; }
function drawBombRack(A, slot, S, c){
  const x = slot.x * S, y = slot.y * S, r = c.bombW.reload, k = BOMB_IN_RACK * S, t = awakeTier(EQUIPS[A.key]), B = bombBallArt(A, t);
  uaImg(t ? tierArt(RACK_TIERS, t, "equip/bomb_rack", 4.5) : A.rack, x, y, S);
  uaImg(B, x + BOMB_RACK_X * S, y, k);
  if (r > 0.02) uaImg(B, x - BOMB_RACK_X * S, y, k * (r < 1 ? 0.4 + 0.6 * r + 0.15 * Math.sin(r * Math.PI) : 1));
}
// ボムの種類の番号 → 絵 (game/bomb.js の BOMB_KEYS の順)
const BOMB_ART = BOMB_KEYS.map(k => EQUIP_ART[k]);
const GUN_ART = GUN_KEYS.map(k => EQUIP_ART[k]);


// 飛んでいるボムと爆発のしぶき・毒の胞子の雲 (自機とサブ機のどちらが投げたものも。game/bomb.js の bomb・spores)
function drawBombs(now){
  const S = shipPx(), z = zoom, P = spores;
  if (P.n){   // 毒の雲: ふわっと出て、ゆっくり回りながらふくらみ、消える前に薄くなる
    const A = EQUIP_ART.bomb_mushroom.cloud;
    for (let i = 0; i < SPORE_MAX; i++){
      if (P.left[i] <= 0) continue;
      const age = 1 - P.left[i] / P.life[i], fade = Math.min(1, age * 6, P.left[i] / 0.6);
      ctx.globalAlpha = 0.85 * fade;
      uaXf(toScreenX(P.x[i]), toScreenY(P.y[i]), i * 1.3 + age * 1.2);
      uaImg(A, 0, 0, z * P.r[i] / 16 * (0.85 + 0.2 * age + 0.04 * Math.sin(now / 160 + i)));
    }
    ctx.globalAlpha = 1;
  }
  if (now - bomb.boomAt[(bomb.boomHead + BOOM_MAX - 1) % BOOM_MAX] >= BOOM_MS && !bomb.n){ uaEnd(); return; }   // ボムも爆発も無い
  for (let k = 0; k < BOOM_MAX; k++){
    const age = (now - bomb.boomAt[k]) / BOOM_MS;
    if (age < 0 || age >= 1) continue;
    ctx.globalAlpha = 1 - age * age;
    uaXf(toScreenX(bomb.boomX[k]), toScreenY(bomb.boomY[k]), k * 1.7);
    const A = BOMB_ART[bomb.boomT[k]];
    uaImg(bomb.boomS[k] ? A.seedBurst : A.burst, 0, 0, z * bomb.boomR[k] / 16 * (0.55 + 0.6 * (1 - (1 - age) * (1 - age))));
  }
  ctx.globalAlpha = 1;
  if (bomb.n){
    for (let i = 0; i < BOMB_MAX; i++){
      if (!bomb.st[i]) continue;
      const left = bomb.fuse[i] - bomb.t[i], pulse = left < 0.35 ? 1 + 0.25 * Math.abs(Math.sin(now / 35)) : 1;
      const A = BOMB_ART[bomb.typ[i]], seed = bomb.seed[i], q = S * pulse * (bomb.st[i] === 1 ? clamp(bomb.left[i] / 60, 0.1, 1) : 1);   // 届く距離の終わりで小さく消える
      uaXf(toScreenX(bomb.x[i]), toScreenY(bomb.y[i]), seed ? Math.atan2(bomb.vy[i], bomb.vx[i]) : bomb.rot[i]);
      if (bomb.gold[i]){   // 覚醒の黄金の実: 大きく、金に光る
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now / 90);
        uaImg(awkFxImg(AWK_FX.goldfruit), 0, 0, q * 0.9); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      uaImg(seed ? A.seed : bombBallArt(A, bomb.tier[i]), 0, 0, bomb.gold[i] ? q * 1.4 : q);   // 玉は投げたときの覚醒の段の絵 (種は 1 つの絵)
    }
  }
  uaEnd();
}

// 飛んでいる弾 (進む向きに伸ばす) と、当たった所のしぶき (自機とサブ機の。game/gun.js の shots)。画面の外は描かない
function drawShots(now){
  const T = shots, S = shipPx(), m = 40;
  if (now - T.splAt[(T.splHead + SPLASH_MAX - 1) % SPLASH_MAX] >= SPLASH_MS && !T.n) return;   // 何も無い
  for (let k = 0; k < SPLASH_MAX; k++){
    const age = (now - T.splAt[k]) / SPLASH_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(T.splX[k]), y = toScreenY(T.splY[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    ctx.globalAlpha = 1 - age;
    uaXf(x, y, T.splA[k] + Math.PI);
    uaImg(GUN_ART[T.splK[k]].hit, 0, 0, zoom * (0.35 + 0.5 * age));
  }
  ctx.globalAlpha = 1;
  if (T.n){
    for (let i = 0; i < SHOT_MAX; i++){
      if (!T.live[i]) continue;
      const x = toScreenX(T.x[i]), y = toScreenY(T.y[i]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      uaXf(x, y, Math.atan2(T.vy[i], T.vx[i]), 1.25, 1);
      uaImg(GUN_ART[T.kind[i]].shot, 0, 0, S * 1.5);
    }
  }
  uaEnd();
}

/* 覚醒したボットの大きな雷 (game/bot.js の thunder)。空から当たる所まで太い折れ線と、当たった所の光
   ボットの受け口がいくつあっても、ここで1回だけ描く (render/draw.js の drawEquipWorld) */
/* フラワーボットが吸い込んだ素材 (game/bot.js の flowerFly): ボットの所から持ち主の船へ、弧を描いて飛ぶアイコン。
   素材のアイコンは落とし物と同じ焼いた画像 (render/drops.js の dropArt)。後ろに花の色の小さな光の尾 */
function drawFlowerFly(now){
  const F = flowerFly;
  if (!F.live) return;
  const size = Math.max(8, DROP_SIZE * 0.8 * zoom);
  for (let h = 0; h < FLOWER_FLY_MAX; h++){
    if (!F.on[h]) continue;
    const t = (now - F.at[h]) / F.dur[h];
    if (t < 0 || t >= 1) continue;
    const o = SHIPS[F.own[h]].body, e = t * t * (3 - 2 * t), x0 = F.x[h], y0 = F.y[h];
    const dx = o.x - x0, dy = o.y - y0, l = Math.hypot(dx, dy) || 1, arc = Math.sin(t * Math.PI) * Math.min(90, l * 0.25);
    const wx = x0 + dx * e - dy / l * arc, wy = y0 + dy * e + dx / l * arc;
    const sx = toScreenX(wx), sy = toScreenY(wy), mi = F.m[h];
    const A = dropArt[mi] || (dropArt[mi] = svgBake("mat/" + MATS[mi].key, 2.5));
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 * (1 - t);
    ctx.fillStyle = "#ff9ccb"; ctx.beginPath(); ctx.arc(sx, sy, size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (!A.ready) continue;
    const w = size * (1 - 0.35 * t), hh = w * A.h / A.w, need = w / A.w * DPR;
    let k = A.sc.length - 1;
    while (k > 0 && A.sc[k] < need) k--;
    ctx.drawImage(A.lv[k], sx - w / 2, sy - hh / 2, w, hh);
  }
}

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
    const x = toScreenX(T.x[h]), y = toScreenY(T.y[h]), r = (10 + 22 * age) * zoom * T.k[h];
    ctx.globalAlpha = fade * fade * 0.55; ctx.fillStyle = "#7df9ff";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = fade * fade; ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}
