"use strict";
/* =========================================================
   render/art-neon.js - ネオンの星の装備をキャンバスに描く (ユーザーの指示: ネオンの星の武器の開発)

   きまりは render/art.js と同じ: 絵 (svg/equip-neon.js) は焼いておき、毎フレームは drawImage だけ。毎フレーム配列やオブジェクトを作らない
     EQUIP_ART.gun_tick / gun_glass / gun_horn (機体に付く部分。弾としぶきは drawShots の GUN_ART) / bomb_gas・bomb_rust (背中の台と玉) / gun_heat (機首。光線と熱いブロックは drawNeonHeat) / wire_saw (両翼の糸巻き。糸は drawNeonWires) / bomb_wedge (背中の台と楔。打ち込まれている楔は drawNeonWedges) / bot_lamp (飛ぶ灯。光は drawNeonLamps) / gun_arc (機首。電気は drawNeonArcs) / plane_paper (両翼の発射台。紙飛行機は drawNeonPlanes) / gun_gatling (機首。弾は覚醒の飛ぶもの) / fist_spring (両翼の箱。伸びた拳は drawNeonFists) / bomb_boil (背中の台と釜。残った釜と蒸気は drawNeonBoilers) / bot_pend (滑車と鎖と鉄球) / bomb_lead (背中の台と壺。鉛玉は覚醒の飛ぶもの) / bot_spider (糸巻きと糸と蜘蛛) / gun_fork (機首。共鳴の輪は drawNeonForks) / bubble_soap (両翼の吹き口。泡は drawNeonBubbles) / bomb_cracker (背中の台と束。鳴っている爆竹は drawNeonCrackers) / bot_organ (パイプ。音の輪は drawNeonOrgans) / gun_sign (機首。押した看板は drawNeonSigns) / yoyo_steel (両翼の持ち手。ヨーヨーと糸は drawNeonYoyos) / bomb_domino (背中の台と箱。倒れていく札は drawNeonDominos) / bot_wisp (ランタンと鬼火) / gun_rail (機首のレール。線の光は drawNeonRails) / net_iron (両翼の筒。網は drawNeonNets) / bomb_anchor (錨の玉。沈む錨は drawNeonAnchors) / bot_jelly (クラゲと触手) / gun_twig (銅の枝。飛ぶ枝は drawNeonTwigs) / pin_sew (針刺し。刺さった針は drawNeonPins) / bomb_vortex (渦の玉。巻いている渦は drawNeonVortexes) / bot_mirror (人形と光の線) / gun_helix (真鍮の筒。飛ぶ弾は drawNeonHelixes) / pinch_iron (やっとこ。挟んだ光は drawNeonPinches) / umb_mist (両翼の留め具。回る傘は drawNeonUmbs) / bot_mouse (巣箱。鼠は drawNeonMice) / gun_tube (機首。刺さった管は drawNeonTubes) / bomb_fire (背中の台と玉) / bomb_toll (背中の台と玉。残った鐘は drawNeonTolls) / scythe_mist (両翼の鎌。薙いだ扇は drawNeonSweeps) / bot_owl・bot_gear・bot_bat (飛ぶボット) / gun_mortar (砲弾は drawNeonShells) / hook_chain (両翼の腕。鉤と鎖は drawNeonHooks)
     drawNeonArms = 仕掛けた時限弾 (針が回り、はじける前に赤く点滅)・はじけた所・色ガラスのかけら・霧笛の波・広がったガスと炎 (game/neon-arms.js)
   drawNeonArms は render/draw.js の drawEquipWorld から 1 回だけ呼ぶ (自機とサブ機の分をまとめて)
   ========================================================= */

const NE_BOOM_MS = 360;   // 時限弾のはじけが広がって消えるまで
const NE_SWEEP_MS = 220;  // 大鎌の薙いだ扇が消えるまで
const NE_TOLL_MS = 380;   // 鐘の響きが広がって消えるまで
const NE_MIRROR_MS = 220; // 鏡の人形の光の線が消えるまで
const NE_PIGEON_MS = 320;   // 伝書鳩の手紙がはじけた光が消えるまで
const NE_MOTH_MS = 260;   // ネオンの蛾の鱗粉の光が消えるまで
const NE_FIRE_MS = 420;   // ガスが燃えた炎が消えるまで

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
  /* 霧笛砲: 撃つと少し下がり、ラッパの口が青緑に光る (波は drawNeonArms) */
  gun_horn: {
    body: svgBake("equip/gun_horn", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (管が巻く → 二重のラッパ → 金のラッパ)
    flash: svgBake("fx/horn_flash", 4),
    shot: svgBake("fx/horn_shot", 7),
    hit: svgBake("fx/horn_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 1.2 * S, t = awakeTier(EQUIPS.gun_horn);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_horn", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + HORN_TIP[t] + 0.4) * S - kick, 0, S * (0.7 + 0.6 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* ガス爆弾: 土爆弾と同じ台に、瘴気の瓶が 2 つ */
  bomb_gas: {
    key: "bomb_gas", ballName: "equip/gas_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の口金 → 鉄の網 → 金の網)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/gas_ball", 5),
    burst: svgBake("fx/gas_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* からくり梟: 狙ったブロックの手前にとまって、つつくたびに頭を突き出す (b.zapAt)。とまっていないときは羽ばたいて飛ぶ */
  bot_owl: {
    body: svgBake("equip/bot_owl", 6), peck: svgBake("fx/owl_peck", 5),
    tb: [null, null, null, null],   // 覚醒の段ごと (長いくちばし → 大きな羽 → 金の羽)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_owl), x = toScreenX(b.x), y = toScreenY(b.y), age = (now - b.zapAt) / 160;
      const lean = b.tur && age >= 0 && age < 1 ? Math.sin(age * 3.14) * 2.4 * S : 0, bob = b.tur ? 0 : Math.sin(now / 90 + b.k * 2) * 1.2 * S;
      const a = b.tur ? b.aimA : 0, f = b.tur ? 1 : b.face;
      uaXf(x + Math.cos(a) * lean, y + Math.sin(a) * lean + bob, b.tur ? a : 0, f, 1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_owl", 6) : this.body, 0, 0, S);
      uaEnd();
      if (b.tur && age >= 0 && age < 1){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - age;
        uaXf(x + Math.cos(a) * (6.5 * S + lean), y + Math.sin(a) * (6.5 * S + lean), 0); uaImg(this.peck, 0, 0, S * (0.6 + 0.6 * age)); uaEnd();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 鎖の鉤: 両翼の腕。鉤を撃ち出している間は、腕の先の鉤を描かない (鉤と鎖は drawNeonHooks) */
  hook_chain: {
    up: svgBake("equip/hook_chain_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/hook_chain_one", 4.5, { lo: true }, "l"),
    upE: svgBake("equip/hook_chain_one", 4.5, { lo: false, head: 0 }, "ue"), loE: svgBake("equip/hook_chain_one", 4.5, { lo: true, head: 0 }, "le"),
    tu: [null, null, null, null], tl: [null, null, null, null], tue: [null, null, null, null], tle: [null, null, null, null],   // 覚醒の段ごと (二重の鎖 → 真鍮の巻き上げ機 → 金の鉤)
    shot: svgBake("fx/hook_shot", 7),
    hit: svgBake("fx/hook_hit", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.hook_chain), h = c.id * 2, outU = hooks.st[h] !== 0, outL = hooks.st[h + 1] !== 0;
      const up = outU ? (t ? tierArt(this.tue, t, "equip/hook_chain_one", 4.5, { lo: false, head: 0 }, "ue") : this.upE) : (t ? tierArt(this.tu, t, "equip/hook_chain_one", 4.5, { lo: false }, "u") : this.up);
      const lo = outL ? (t ? tierArt(this.tle, t, "equip/hook_chain_one", 4.5, { lo: true, head: 0 }, "le") : this.loE) : (t ? tierArt(this.tl, t, "equip/hook_chain_one", 4.5, { lo: true }, "l") : this.lo);
      uaImg(up, x, -y, S);
      uaImg(lo, x, y, S);
    },
  },
  /* 歯車ボット: 回りながら飛び、ブロックに押し当てている間は速く回って火花が散る (b.turT が回った角度) */
  bot_gear: {
    body: svgBake("equip/bot_gear", 6), grind: svgBake("fx/gear_grind", 5),
    tb: [null, null, null, null],   // 覚醒の段ごと (尖った歯 → 小歯車 → 金の歯車)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_gear), x = toScreenX(b.x), y = toScreenY(b.y), R = weaponStat(EQUIPS.bot_gear, "gearR") / 14;
      uaXf(x, y, b.turT * b.face);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_gear", 6) : this.body, 0, 0, S * R);
      uaEnd();
      const age = (now - b.zapAt) / 140;
      if (b.tur && age >= 0 && age < 1){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - age;
        uaXf(x + Math.cos(b.aimA) * 6.5 * S * R, y + Math.sin(b.aimA) * 6.5 * S * R, now / 60); uaImg(this.grind, 0, 0, S * (0.7 + 0.5 * age)); uaEnd();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 白亜の臼砲: 撃つと大きく下がり、砲口が橙に光る (砲弾は drawNeonShells) */
  gun_mortar: {
    body: svgBake("equip/gun_mortar", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の帯 → 照準の輪 → 金の帯)
    flash: svgBake("fx/mortar_flash", 4),
    shot: svgBake("fx/mortar_shell", 7),
    hit: svgBake("fx/mortar_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 2 * S, t = awakeTier(EQUIPS.gun_mortar);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_mortar", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + MORTAR_TIP + 0.6) * S - kick, 0, S * (0.7 + 0.6 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* ネオン管砲: 撃つと少し下がり、口が青緑に光る (刺さった管とつないだ線は drawNeonTubes) */
  gun_tube: {
    body: svgBake("equip/gun_tube", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の留め金 → 桃色の管 → 金の台)
    flash: svgBake("fx/tube_flash", 4),
    shot: svgBake("fx/tube_shot", 7),
    hit: svgBake("fx/tube_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 1.2 * S, t = awakeTier(EQUIPS.gun_tube);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_tube", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + TUBE_TIP + 0.6) * S - kick, 0, S * (0.6 + 0.5 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 打ち上げ花火: 土爆弾と同じ台に、花火玉が 2 つ */
  bomb_fire: {
    key: "bomb_fire", ballName: "equip/fire_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (導火線 → 色の帯 → 金の帯)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/fire_ball", 5),
    burst: svgBake("fx/fire_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鉄の楔: 土爆弾と同じ台に、楔が 2 本 (打ち込まれている楔は drawNeonWedges) */
  bomb_wedge: {
    key: "bomb_wedge", ballName: "equip/wedge_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (鋲 → 焼けた刃 → 金の楔)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/wedge_ball", 5),
    burst: svgBake("fx/wedge_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 探照灯ボット: 灯は照らしている向きを向く (光は drawNeonLamps) */
  bot_lamp: {
    body: svgBake("equip/bot_lamp", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮のひさし → 後ろのレンズ → 金の灯)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_lamp), kick = Math.max(0, 1 - (now - b.zapAt) / 140);
      uaXf(toScreenX(b.x), toScreenY(b.y), b.aw[3], 1 + kick * 0.08, 1 + kick * 0.08);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_lamp", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 電弧砲: 撃つと電極の球が光る (電気の道すじは drawNeonArcs) */
  gun_arc: {
    body: svgBake("equip/gun_arc", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の巻き線 → 2 つ目の電極 → 金の筒)
    flash: svgBake("fx/arc_hit", 2),
    shot: svgBake("fx/arc_shot", 7),
    hit: svgBake("fx/arc_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_arc);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_arc", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.8;
        uaImg(this.flash, (slot.x + ARC_TIP - 1.4) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 回転砲: 撃つと砲口が光る (弾は覚醒の飛ぶもの。render/awake-fx.js) */
  gun_gatling: {
    body: svgBake("equip/gun_gatling", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の帯 → 2 本目の束 → 金の筒)
    flash: svgBake("fx/gat_flash", 2),
    shot: svgBake("fx/awk_gatshot", 7),
    hit: svgBake("fx/gat_flash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_gatling);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_gatling", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.8;
        uaImg(this.flash, (slot.x + GAT_TIP + 0.6) * S, 0, S * (0.2 + 0.18 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* ばね仕掛けの拳: 両翼の箱 (伸びた拳とばねは drawNeonFists) */
  fist_spring: {
    up: svgBake("equip/fist_spring_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/fist_spring_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の留め金 → 2 つ目のばね → 金の箱)
    shot: svgBake("fx/fist", 7),
    hit: svgBake("fx/fist_hit", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.fist_spring);
      uaImg(t ? tierArt(this.tu, t, "equip/fist_spring_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/fist_spring_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 音叉砲: 撃つと音叉の先が光る (共鳴の輪は drawNeonForks) */
  gun_fork: {
    body: svgBake("equip/gun_fork", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の柄 → 2 本目の音叉 → 金の音叉)
    flash: svgBake("fx/fork_flash", 2),
    shot: svgBake("fx/fork_flash", 7),
    hit: svgBake("fx/fork_flash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_fork);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_fork", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + FORK_TIP - 2) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* シャボン玉: 両翼の吹き口 (漂う泡は drawNeonBubbles) */
  bubble_soap: {
    up: svgBake("equip/bubble_soap_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/bubble_soap_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の輪 → 2 つ目の泡 → 金の吹き口)
    shot: svgBake("fx/bubble", 7),
    hit: svgBake("fx/bubble_pop", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.bubble_soap);
      uaImg(t ? tierArt(this.tu, t, "equip/bubble_soap_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/bubble_soap_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 紙飛行機: 両翼の発射台 (飛んでいる紙飛行機は drawNeonPlanes) */
  plane_paper: {
    up: svgBake("equip/plane_paper_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/plane_paper_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の留め金 → 2 機目 → 金の発射台)
    shot: svgBake("fx/plane_shot", 7),
    hit: svgBake("fx/plane_hit", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.plane_paper);
      uaImg(t ? tierArt(this.tu, t, "equip/plane_paper_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/plane_paper_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 蒸気釜: 土爆弾と同じ台に、釜が 2 つ (残った釜と蒸気は drawNeonBoilers) */
  bomb_boil: {
    key: "bomb_boil", ballName: "equip/boil_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (鋲 → 圧力計 → 金の釜)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/boil_ball", 5),
    burst: svgBake("fx/boil_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鉛玉の壺: 土爆弾と同じ台に、壺が 2 つ (鉛玉は覚醒の飛ぶもの) */
  bomb_lead: {
    key: "bomb_lead", ballName: "equip/lead_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (口金 → 鉛の粒 → 金の壺)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/lead_ball", 5),
    burst: svgBake("fx/lead_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* からくり蜘蛛: 糸巻きから糸が下り、蜘蛛が這う (蜘蛛の位置は spiders。どの蜘蛛かは spiderOf で探す) */
  bot_spider: {
    body: svgBake("equip/bot_spider", 6),
    leg: [0, 1].map(f => svgBake("fx/spider", 6, { f }, "f" + f)),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の糸巻き → 赤い目 → 金の糸巻き)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_spider, S = shipPx(), t = awakeTier(e), bx = toScreenX(b.x), by = toScreenY(b.y), s = spiderOf(b);
      if (s >= 0){
        const P = spiders, x = toScreenX(P.x[s]), y = toScreenY(P.y[s]), biting = now - P.bite[s] < 120;
        ctx.strokeStyle = "#f4efe2"; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.6, 0.5 * zoom);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1;
        uaXf(x, y, Math.atan2(-P.y[s], -P.x[s]));
        uaImg(this.leg[((now / 110) | 0) & 1], 0, 0, zoom * (biting ? 1.15 : 1));
        uaEnd();
      }
      uaXf(bx, by, 0);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_spider", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 爆竹: 土爆弾と同じ台に、爆竹の束が 2 つ (鳴っている爆竹は drawNeonCrackers) */
  bomb_cracker: {
    key: "bomb_cracker", ballName: "equip/cracker_ball", tb: [null, null, null, null],   // 覚醒の段ごとの束 (金の帯 → 導火線の火 → 金の束)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/cracker_ball", 5),
    burst: svgBake("fx/crack_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* パイプオルガン: 持ち主のそばを回るパイプ (音の輪は drawNeonOrgans) */
  bot_organ: {
    body: svgBake("equip/bot_organ", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮のパイプ → パイプが増える → 金のパイプ)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_organ, S = shipPx(), t = awakeTier(e), bx = toScreenX(b.x), by = toScreenY(b.y), k = now - b.zapAt < 120 ? 1.1 : 1;
      uaXf(bx, by, 0);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_organ", 6) : this.body, 0, 0, S * k);
      uaEnd();
    },
  },
  /* ネオン看板砲: 機首の筒と看板 (押した看板の光は drawNeonSigns) */
  gun_sign: {
    body: svgBake("equip/gun_sign", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の枠 → 看板が 2 枚 → 金の枠)
    flash: svgBake("fx/sign_flash", 2),
    shot: svgBake("fx/sign_flash", 7),
    hit: svgBake("fx/sign_flash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_sign);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_sign", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + SIGN_TIP - 3) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 鋼のヨーヨー: 両翼の持ち手 (飛んでいるヨーヨーと糸は drawNeonYoyos) */
  yoyo_steel: {
    up: svgBake("equip/yoyo_steel_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/yoyo_steel_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の縁 → 刃 → 金のヨーヨー)
    shot: svgBake("fx/yoyo", 7),
    hit: svgBake("fx/yoyo", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.yoyo_steel);
      uaImg(t ? tierArt(this.tu, t, "equip/yoyo_steel_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/yoyo_steel_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* ドミノの箱: 土爆弾と同じ台に、箱が 2 つ (倒れていく札は drawNeonDominos) */
  bomb_domino: {
    key: "bomb_domino", ballName: "equip/domino_ball", tb: [null, null, null, null],   // 覚醒の段ごとの箱 (金の留め金 → 札がのぞく → 金の箱)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/domino_ball", 5),
    burst: svgBake("fx/domino_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鬼火のランタン: 持ち主のそばを回るランタンと、地面の中を 8 の字に飛ぶ鬼火 (場所は wisps。どの鬼火かは wispOf で探す) */
  bot_wisp: {
    body: svgBake("equip/bot_wisp", 6),
    fire: svgBake("fx/wisp", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の枠 → 青い火が二つ → 金の枠)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_wisp, S = shipPx(), t = awakeTier(e), s = wispOf(b);
      if (s >= 0){
        const W = wisps, f = 1 + 0.12 * Math.sin(now / 70 + s);
        ctx.globalCompositeOperation = "lighter";
        uaXf(toScreenX(W.x[s]), toScreenY(W.y[s]), 0); uaImg(this.fire, 0, 0, zoom * f);
        if (awkOf(e, 2)){ uaXf(toScreenX(W.x2[s]), toScreenY(W.y2[s]), 0); uaImg(this.fire, 0, 0, zoom * f * 0.85); }
        uaEnd();
        ctx.globalCompositeOperation = "source-over";
      }
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_wisp", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* レールガン: 機首のレール (線の光は drawNeonRails) */
  gun_rail: {
    body: svgBake("equip/gun_rail", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮のコイル → レールが 2 組 → 金のレール)
    flash: svgBake("fx/rail_flash", 2),
    shot: svgBake("fx/rail_flash", 7),
    hit: svgBake("fx/rail_flash", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_rail);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_rail", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + RAIL_TIP) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 鋼の投網: 両翼の筒 (飛んでいる網と削った跡は drawNeonNets) */
  net_iron: {
    up: svgBake("equip/net_iron_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/net_iron_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の口 → 網が 2 重 → 金の網)
    shot: svgBake("fx/net", 7),
    hit: svgBake("fx/net", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.net_iron);
      uaImg(t ? tierArt(this.tu, t, "equip/net_iron_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/net_iron_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 鉄の錨: 土爆弾と同じ台に、錨の玉が 2 つ (沈んでいく錨と鎖は drawNeonAnchors) */
  bomb_anchor: {
    key: "bomb_anchor", ballName: "equip/anchor_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の輪 → 鎖が巻く → 金の錨)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/anchor_ball", 5),
    burst: svgBake("fx/anchor_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* ネオンクラゲ: 持ち主のそばをふわふわ回るかさと、星の中心のほうへのびる触手 (刺した直後は明るく) */
  bot_jelly: {
    body: svgBake("equip/bot_jelly", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の縁 → 水玉 → 金の縁)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_jelly, S = shipPx(), t = awakeTier(e), z = zoom, L = weaponStat(e, "tentL") * 0.8, a0 = Math.atan2(-b.y, -b.x), n = e.tent + (awkOf(e, 2) ? 2 : 0);
      const hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / 260), w = (n - 1) * 0.5 * TENT_SPREAD * 0.6;
      ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#ff7ad0"; ctx.globalAlpha = 0.35 + 0.5 * hot; ctx.lineWidth = Math.max(0.6, (0.6 + hot) * z);
      ctx.beginPath();
      for (let j = 0; j < n; j++){
        const a = a0 + (n > 1 ? -w + j * w * 2 / (n - 1) : 0), ux = Math.cos(a), uy = Math.sin(a);
        ctx.moveTo(toScreenX(b.x), toScreenY(b.y));
        for (let q = 1; q <= 5; q++){
          const d = L * q / 5, s = Math.sin(now / 160 + j * 1.7 + q) * 2.2 * q / 5;
          ctx.lineTo(toScreenX(b.x + ux * d - uy * s), toScreenY(b.y + uy * d + ux * s));
        }
      }
      ctx.stroke(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      uaXf(toScreenX(b.x), toScreenY(b.y), a0 - 1.5708);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_jelly", 6) : this.body, 0, 0, S * (1 + 0.05 * Math.sin(now / 200)));
      uaEnd();
    },
  },
  /* 枝分かれ砲: 機首の銅の枝 (飛ぶ枝は drawNeonTwigs) */
  gun_twig: {
    body: svgBake("equip/gun_twig", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の輪 → 先が 5 つ → 金の枝)
    flash: svgBake("fx/twig_tip", 2),
    shot: svgBake("fx/twig_tip", 7),
    hit: svgBake("fx/twig_tip", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_twig);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_twig", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + TWIG_TIP) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 縫い針: 両翼の針刺し (刺さった針は drawNeonPins) */
  pin_sew: {
    up: svgBake("equip/pin_sew_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/pin_sew_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の指ぬき → 針が 2 列 → 金の針)
    shot: svgBake("fx/pin", 7),
    hit: svgBake("fx/pin", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.pin_sew);
      uaImg(t ? tierArt(this.tu, t, "equip/pin_sew_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/pin_sew_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 霧の渦玉: 土爆弾と同じ台に、渦の玉が 2 つ (縮んでいく渦は drawNeonVortexes) */
  bomb_vortex: {
    key: "bomb_vortex", ballName: "equip/vortex_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の帯 → 渦が二重 → 金の帯)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/vortex_ball", 5),
    burst: svgBake("fx/vortex_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鏡の人形: 持ち主のそばを回る人形と、叩いた 2 か所へのびる光の線 (叩いた直後だけ) */
  bot_mirror: {
    body: svgBake("equip/bot_mirror", 6),
    flash: svgBake("fx/mirror_flash", 5),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の額 → 鏡が 2 枚 → 金の額)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_mirror, S = shipPx(), t = awakeTier(e), z = zoom, hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_MIRROR_MS);
      if (hot > 0){
        const sx = toScreenX(b.x), sy = toScreenY(b.y);
        ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#b8d8f0"; ctx.globalAlpha = 0.7 * hot; ctx.lineWidth = Math.max(0.6, 1.1 * z);
        ctx.beginPath();
        for (let j = 0; j < 2; j++){ ctx.moveTo(sx, sy); ctx.lineTo(toScreenX(b.mx[j]), toScreenY(b.my[j])); }
        ctx.stroke();
        for (let j = 0; j < 2; j++){ uaXf(toScreenX(b.mx[j]), toScreenY(b.my[j]), 0); uaImg(this.flash, 0, 0, z * (1.2 + 0.6 * (1 - hot))); }
        uaEnd(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      if (b.face < 0) ctx.scale(-1, 1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_mirror", 6) : this.body, 0, 0, S * (1 + 0.04 * Math.sin(now / 240 + b.k)));
      uaEnd();
    },
  },
  /* 二重螺旋砲: 機首の真鍮の筒 (飛ぶ弾は drawNeonHelixes) */
  gun_helix: {
    body: svgBake("equip/gun_helix", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (鋳鉄の輪 → 溝が 3 本 → 金の筒)
    flash: svgBake("fx/helix_bead", 2),
    shot: svgBake("fx/helix_bead", 7),
    hit: svgBake("fx/helix_bead", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_helix);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_helix", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + HELIX_TIP) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 鉄のやっとこ: 両翼のやっとこ (挟んだ所の光は drawNeonPinches) */
  pinch_iron: {
    up: svgBake("equip/pinch_iron_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/pinch_iron_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の留め金 → 顎の歯 → 金の顎)
    shot: svgBake("fx/pinch_jaw", 7),
    hit: svgBake("fx/pinch_jaw", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.pinch_iron);
      uaImg(t ? tierArt(this.tu, t, "equip/pinch_iron_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/pinch_iron_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 煤の煙玉: 土爆弾と同じ台に、煤の玉が 2 つ (広がる輪は drawNeonSmokes) */
  bomb_smoke: {
    key: "bomb_smoke", ballName: "equip/smoke_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の帯 → 口金が二つ → 金の帯)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/smoke_ball", 5),
    burst: svgBake("fx/smoke_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* ネオンの蛾: 羽ばたく蛾 (羽の幅を揺らす) と、鱗粉をまいた所の光 (まいた直後だけ。番いの蛾の所も) */
  bot_moth: {
    body: svgBake("equip/bot_moth", 6),
    dust: svgBake("fx/moth_dust", 4),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の触角 → 羽が二重 → 金の羽)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_moth, S = shipPx(), t = awakeTier(e), z = zoom, hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_MOTH_MS), hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_MOTH_MS);
      const R = weaponStat(e, "dustR");
      if (hot > 0 || hot2 > 0){
        ctx.globalCompositeOperation = "lighter";
        if (hot > 0){ ctx.globalAlpha = 0.8 * hot; uaXf(toScreenX(b.mx[0]), toScreenY(b.my[0]), now / 300); uaImg(this.dust, 0, 0, z * R / 10 * (1.3 - 0.3 * hot)); }
        if (hot2 > 0){ ctx.globalAlpha = 0.6 * hot2; uaXf(toScreenX(b.mx[1]), toScreenY(b.my[1]), -now / 300); uaImg(this.dust, 0, 0, z * R / 10 * (1.3 - 0.3 * hot2)); }
        uaEnd(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      ctx.scale((b.face < 0 ? -1 : 1) * (0.55 + 0.45 * Math.abs(Math.sin(now / 70 + b.k))), 1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_moth", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 転送砲: 機首の鋳鉄の筒と紫の門 (入口と出口の光は drawNeonWarps) */
  gun_warp: {
    body: svgBake("equip/gun_warp", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (輪が光る → 輪が 3 つ → 金の胴)
    flash: svgBake("fx/warp_gate", 2),
    shot: svgBake("fx/warp_gate", 7),
    hit: svgBake("fx/warp_gate", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_warp);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_warp", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + WARP_TIP) * S, 0, S * (0.2 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 砥石車: 両翼の砥石 (削った線と火花は drawNeonGrinds) */
  grind_iron: {
    up: svgBake("equip/grind_iron_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/grind_iron_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の軸 → 2 枚重ね → 金の砥石)
    shot: svgBake("fx/grind_spark", 7),
    hit: svgBake("fx/grind_spark", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.grind_iron);
      uaImg(t ? tierArt(this.tu, t, "equip/grind_iron_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/grind_iron_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 十字路の信号玉: 土爆弾と同じ台に、信号の灯の玉が 2 つ (走る道の光は drawNeonCrosses) */
  bomb_cross: {
    key: "bomb_cross", ballName: "equip/cross_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の庇 → 灯がもう一列 → 金の玉)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/cross_ball", 5),
    burst: svgBake("fx/cross_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 伝書鳩: 羽ばたく鳩 (縦に羽を揺らす) と、手紙がはじけた所の光 (落とした直後だけ。二羽目の所も) */
  bot_pigeon: {
    body: svgBake("equip/bot_pigeon", 6),
    letter: svgBake("fx/pigeon_letter", 4),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の首輪 → 手紙をくわえる → 金の羽)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_pigeon, S = shipPx(), t = awakeTier(e), z = zoom, hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_PIGEON_MS), hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_PIGEON_MS);
      const R = weaponStat(e, "letterR");
      if (hot > 0 || hot2 > 0){
        ctx.globalCompositeOperation = "lighter";
        if (hot > 0){ ctx.globalAlpha = 0.85 * hot; uaXf(toScreenX(b.mx[0]), toScreenY(b.my[0]), 0); uaImg(this.letter, 0, 0, z * R / 10 * (1.4 - 0.4 * hot)); }
        if (hot2 > 0){ ctx.globalAlpha = 0.7 * hot2; uaXf(toScreenX(b.mx[1]), toScreenY(b.my[1]), 0); uaImg(this.letter, 0, 0, z * R / 10 * (1.4 - 0.4 * hot2)); }
        uaEnd(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      ctx.scale(b.face < 0 ? -1 : 1, 0.7 + 0.3 * Math.abs(Math.sin(now / 90 + b.k)));
      uaImg(t ? tierArt(this.tb, t, "equip/bot_pigeon", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 避雷針砲: 機首の鋳鉄の筒と銅の避雷針 (刺さった避雷針と雷は drawNeonRods) */
  gun_rod: {
    body: svgBake("equip/gun_rod", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (巻き線が光る → 穂先が 3 本 → 金の胴)
    flash: svgBake("fx/rod_bolt", 2),
    shot: svgBake("fx/rod_bolt", 7),
    hit: svgBake("fx/rod_bolt", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_rod);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_rod", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + ROD_TIP) * S, 0, S * (0.2 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* ゼンマイ羽根: 両翼のゼンマイの箱 (ほどけた所の光は drawNeonWinds) */
  wind_spring: {
    up: svgBake("equip/wind_spring_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/wind_spring_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (鍵が光る → ばねが 2 つ → 金の箱)
    shot: svgBake("fx/wind_snap", 7),
    hit: svgBake("fx/wind_snap", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.wind_spring);
      uaImg(t ? tierArt(this.tu, t, "equip/wind_spring_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/wind_spring_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 鉄格子の玉: 土爆弾と同じ台に、鉄格子の玉が 2 つ (網の光は drawNeonGrates) */
  bomb_grate: {
    key: "bomb_grate", ballName: "equip/grate_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の鋲 → 格子がもう一重 → 金の玉)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/grate_ball", 5),
    burst: svgBake("fx/grate_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 測量の望遠鏡: 浮かぶ真鍮の筒 (的の向きを向く) と、撃ち抜いた線と的の照準 (撃った直後だけ。二つ目の的も) */
  bot_scope: {
    body: svgBake("equip/bot_scope", 6),
    hit: svgBake("fx/scope_hit", 4),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の輪 → 照準器 → 金の筒)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_scope, S = shipPx(), t = awakeTier(e), z = zoom;
      const hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_SCOPE_MS), hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_SCOPE_MS);
      const bx = toScreenX(b.x), by = toScreenY(b.y);
      if (hot > 0 || hot2 > 0){
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = Math.max(0.6, 0.8 * z);
        for (let j = 0; j < 2; j++){
          const h = j ? hot2 : hot;
          if (h <= 0) continue;
          const x = toScreenX(b.mx[j]), y = toScreenY(b.my[j]);
          ctx.globalAlpha = 0.8 * h;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
          uaXf(x, y, 0); uaImg(this.hit, 0, 0, z * e.scopeR / 10 * (1.6 - 0.6 * h)); uaEnd();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const ang = Math.atan2(b.my[0] - b.y, b.mx[0] - b.x);
      uaXf(bx, by, (b.zapAt ? ang : 0));
      if (Math.cos(b.zapAt ? ang : 0) < 0) ctx.scale(1, -1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_scope", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 震源砲: 地震計の巻き胴を載せた鋳鉄の筒 (揺れの光は drawNeonQuakes) */
  gun_quake: {
    body: svgBake("equip/gun_quake", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (揺れの線が赤く → 打ち槌が 2 段 → 金の胴)
    flash: svgBake("fx/quake_hit", 2),
    shot: svgBake("fx/quake_hit", 7),
    hit: svgBake("fx/quake_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_quake);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_quake", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.7;
        uaImg(this.flash, (slot.x + QUAKE_TIP) * S, 0, S * (0.2 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 活字の判: 両翼の押し棒と鉛の判 (押した跡の光は drawNeonStamps) */
  stamp_type: {
    up: svgBake("equip/stamp_type_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/stamp_type_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (活字が赤く → 押し棒が 2 本 → 金の判)
    shot: svgBake("fx/stamp_press", 7),
    hit: svgBake("fx/stamp_press", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.stamp_type);
      uaImg(t ? tierArt(this.tu, t, "equip/stamp_type_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/stamp_type_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 張り綱の玉: 土爆弾と同じ台に、綱を巻いた玉が 2 つ (綱の光は drawNeonTethers) */
  bomb_tether: {
    key: "bomb_tether", ballName: "equip/tether_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (赤く光る綱 → 鉤が 2 つ → 金の玉)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/tether_ball", 5),
    burst: svgBake("fx/tether_knot", 3, { big: 0 }),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* ネオンの蝸牛: 光る殻のからくり蝸牛 (角は 2 コマ) と、通った跡の粘液 (b.str のセル) と分かれ道の光 */
  bot_snail: {
    body: [svgBake("equip/bot_snail", 6, { f: 0 }, "f0"), svgBake("equip/bot_snail", 6, { f: 1 }, "f1")],
    slime: svgBake("fx/snail_slime", 4),
    tb: [[null, null, null, null], [null, null, null, null]],   // コマごと・覚醒の段ごと (光る渦 → ガラスの窓 → 金の殻)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_snail, S = shipPx(), t = awakeTier(e), z = zoom;
      if (b.str && b.aw[3] > 0){   // 粘液の跡: 古いほど薄い
        const n = b.aw[3];
        ctx.globalCompositeOperation = "lighter";
        for (let m = 0; m < n; m++){
          const j = b.str[m];
          ctx.globalAlpha = 0.25 + 0.5 * (m + 1) / n;
          uaXf(toScreenX(g2w(j % D) + BS / 2), toScreenY(g2w((j / D) | 0) + BS / 2), 0); uaImg(this.slime, 0, 0, z * 1.1); uaEnd();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_SNAIL_MS);
      if (hot2 > 0){   // 分かれ道: もう一方のとなりへ光の筋
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.8 * hot2;
        ctx.strokeStyle = "#8ff0dc"; ctx.lineWidth = Math.max(0.6, 1.2 * z);
        ctx.beginPath(); ctx.moveTo(toScreenX(b.x), toScreenY(b.y)); ctx.lineTo(toScreenX(b.mx[1]), toScreenY(b.my[1])); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const f = ((now / 260) | 0) & 1, pop = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_SNAIL_MS);
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      if (b.face < 0) ctx.scale(-1, 1);
      uaImg(t ? tierArt(this.tb[f], t, "equip/bot_snail", 6, { f }, "f" + f) : this.body[f], 0, 0, S * (1 + 0.12 * pop));
      uaEnd();
    },
  },
  /* 霧の写真機: 蛇腹の大判カメラ (撃つとレンズが光る。写した枠の光は drawNeonCams) */
  gun_camera: {
    body: svgBake("equip/gun_camera", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (レンズが光る → フラッシュが 2 つ → 金の胴)
    flash: svgBake("fx/awk_develop", 2),
    shot: svgBake("fx/skip_stone", 7, { big: 0 }),
    hit: svgBake("fx/awk_develop", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_camera);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_camera", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.8;
        uaImg(this.flash, (slot.x + CAM_LENS) * S, 0, S * (0.2 + 0.25 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 灰岩の水切り石: 両翼の投石器 (跳ねる石の弧は drawNeonSkips) */
  stone_skip: {
    up: svgBake("equip/stone_skip_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/stone_skip_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (石に筋 → 石が 2 枚 → 金の石)
    shot: svgBake("fx/skip_stone", 7, { big: 0 }),
    hit: svgBake("fx/skip_stone", 3, { big: 0 }),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.stone_skip);
      uaImg(t ? tierArt(this.tu, t, "equip/stone_skip_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/stone_skip_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 導火線の玉: 土爆弾と同じ台に、導火線を巻いた玉が 2 つ (燃え進む導火線は drawNeonFuses) */
  bomb_fuse: {
    key: "bomb_fuse", ballName: "equip/fuse_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (赤く光る導火線 → 2 本 → 金の玉)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/fuse_ball", 5),
    burst: svgBake("fx/fuse_spark", 3, { big: 0 }),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鉄の騎士駒: 鋳鉄のチェスの騎士 (目は 2 コマ)。跳ぶたびに跳んだ元からの弧と、両取り・八方跳びの光 */
  bot_knight: {
    body: [svgBake("equip/bot_knight", 6, { f: 0 }, "f0"), svgBake("equip/bot_knight", 6, { f: 1 }, "f1")],
    tb: [[null, null, null, null], [null, null, null, null]],   // コマごと・覚醒の段ごと (光るたてがみ → 兜飾り → 金の駒)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_knight, S = shipPx(), t = awakeTier(e), z = zoom;
      const hot = Math.max(0, 1 - (now - (b.zapAt || 0)) / NE_KNIGHT_MS);
      if (hot > 0){   // 跳んだ弧 (跳んだ元から、いまの所へ。上へふくらむ)
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.7 * hot;
        ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = Math.max(0.6, 1.1 * z);
        const x0 = b.mx[0], y0 = b.my[0], h = Math.hypot(b.x, b.y) || 1, L = Math.hypot(b.x - x0, b.y - y0) * 0.5;
        ctx.beginPath(); ctx.moveTo(toScreenX(x0), toScreenY(y0));
        ctx.quadraticCurveTo(toScreenX((x0 + b.x) / 2 + b.x / h * L), toScreenY((y0 + b.y) / 2 + b.y / h * L), toScreenX(b.x), toScreenY(b.y)); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_KNIGHT_MS);
      if (hot2 > 0){   // 両取り: もう 1 か所へ光の筋
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.8 * hot2;
        ctx.strokeStyle = "#e8fff8"; ctx.lineWidth = Math.max(0.6, 1.2 * z);
        ctx.beginPath(); ctx.moveTo(toScreenX(b.x), toScreenY(b.y)); ctx.lineTo(toScreenX(b.mx[1]), toScreenY(b.my[1])); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const f = ((now / 700) | 0) & 1, pop = hot;
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      if (b.face < 0) ctx.scale(-1, 1);
      uaImg(t ? tierArt(this.tb[f], t, "equip/bot_knight", 6, { f }, "f" + f) : this.body[f], 0, -BS * 0.15 * zoom * Math.sin(Math.PI * Math.min(1, pop * 1.2)), S * (1 + 0.1 * pop));
      uaEnd();
    },
  },
  /* 機織りの杼砲: 緋木の小さな織機 (織った糸と横切る杼は drawNeonLooms) */
  gun_loom: {
    body: svgBake("equip/gun_loom", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (糸が光る → 杼が 2 本 → 金の枠)
    shot: svgBake("fx/loom_shuttle", 7, { big: 0 }),
    hit: svgBake("fx/awk_fray", 3),
    draw(slot, S, now, c){
      const t = awakeTier(EQUIPS.gun_loom);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_loom", 4.5) : this.body, slot.x * S, slot.y * S, S);
    },
  },
  /* 鋼の独楽: 両翼の独楽投げ (回っている独楽は drawNeonTops) */
  top_steel: {
    up: svgBake("equip/top_steel_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/top_steel_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (青緑の輪 → 独楽が 2 つ → 金の独楽)
    shot: svgBake("fx/steel_top", 7, { big: 0 }),
    hit: svgBake("fx/steel_top", 3, { big: 0 }),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.top_steel);
      uaImg(t ? tierArt(this.tu, t, "equip/top_steel_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/top_steel_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* ぜんまいの玉: 土爆弾と同じ台に、ぜんまいを巻いた玉が 2 つ (ほどける渦巻きは drawNeonSprings) */
  bomb_spring: {
    key: "bomb_spring", ballName: "equip/spring_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (光るぜんまい → 2 本 → 金の玉)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/spring_ball", 5),
    burst: svgBake("fx/spring_spark", 3, { big: 0 }),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 鑿の石工: 白亜の石工の人形 (槌は 2 コマ)。削るたびに槌を振り下ろし、二本鑿・大彫刻の光 */
  bot_chisel: {
    body: [svgBake("equip/bot_chisel", 6, { f: 0 }, "f0"), svgBake("equip/bot_chisel", 6, { f: 1 }, "f1")],
    tb: [[null, null, null, null], [null, null, null, null]],   // コマごと・覚醒の段ごと (光る刃 → 前掛け → 金の体)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_chisel, S = shipPx(), t = awakeTier(e), z = zoom;
      const hot2 = Math.max(0, 1 - (now - (b.bigAt || 0)) / NE_CHISEL_MS);
      if (hot2 > 0){   // 二本鑿: もう 1 か所へ光の筋
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.8 * hot2;
        ctx.strokeStyle = "#e8fff8"; ctx.lineWidth = Math.max(0.6, 1.2 * z);
        ctx.beginPath(); ctx.moveTo(toScreenX(b.x), toScreenY(b.y)); ctx.lineTo(toScreenX(b.mx[1]), toScreenY(b.my[1])); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const big = Math.max(0, 1 - (now - (b.aw[3] || 0)) / (NE_CHISEL_MS * 2));
      if (big > 0){   // 大彫刻: 金の輪が広がる
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6 * big;
        ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = Math.max(0.6, 1.4 * z);
        ctx.beginPath(); ctx.arc(toScreenX(b.x), toScreenY(b.y), (1 - big) * weaponStat(e, "range") * z, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      const f = now - (b.zapAt || 0) < NE_CHISEL_MS * 0.5 ? 0 : 1;   // 削った直後は槌を振り下ろした絵
      uaXf(toScreenX(b.x), toScreenY(b.y), 0);
      if (b.face < 0) ctx.scale(-1, 1);
      uaImg(t ? tierArt(this.tb[f], t, "equip/bot_chisel", 6, { f }, "f" + f) : this.body[f], 0, 0, S);
      uaEnd();
    },
  },
  /* 電信の打鍵砲: 真鍮の台の打鍵と送信の筒 (打った点と線は drawNeonMorse) */
  gun_morse: {
    body: svgBake("equip/gun_morse", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (線が光る → 電線が 2 本 → 金の台)
    shot: svgBake("fx/awk_static", 3),
    hit: svgBake("fx/awk_static", 3),
    draw(slot, S, now, c){
      const t = awakeTier(EQUIPS.gun_morse);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_morse", 4.5) : this.body, slot.x * S, slot.y * S, S);
    },
  },
  /* 鉄の熊手: 両翼の熊手 (打ち込んだ爪は drawNeonRakes) */
  rake_iron: {
    up: svgBake("equip/rake_iron_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/rake_iron_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (青緑の爪先 → 爪が増える → 金の爪)
    shot: svgBake("fx/rake_tine", 7, { big: 0 }),
    hit: svgBake("fx/awk_clod", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.rake_iron);
      uaImg(t ? tierArt(this.tu, t, "equip/rake_iron_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/rake_iron_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 鉄球ボット: 滑車から鎖が下り、鉄球が振れる (鎖と鉄球もここで描く: 位置は pendAt と同じ式) */
  bot_pend: {
    body: svgBake("equip/bot_pend", 6),
    ball: svgBake("fx/pend_ball", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の滑車 → 2 つ目の鉤 → 金の滑車)
    drawBot(now, b){
      if (!b.active) return;
      const e = EQUIPS.bot_pend, S = shipPx(), t = awakeTier(e), bx = toScreenX(b.x), by = toScreenY(b.y), r = weaponStat(e, "ballR") / e.ballR;
      for (let s = 0; s < (awkOf(e, 2) ? 2 : 1); s++){
        const p = pendAt(b, e, s, now), x = toScreenX(p.x), y = toScreenY(p.y);
        ctx.strokeStyle = "#5a6478"; ctx.lineWidth = Math.max(1, 0.9 * zoom);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
        uaXf(x, y, now / 300 + s);
        uaImg(this.ball, 0, 0, zoom * r);
        uaEnd();
      }
      uaXf(bx, by, 0);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_pend", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 霧傘: 両翼の付け根の留め具だけ (回る傘は drawNeonUmbs) */
  umb_mist: {
    up: svgBake("equip/umb_mist_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/umb_mist_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (霧の灯 → 同じ → 金の柄)
    shot: svgBake("fx/umb_shot", 7),
    hit: svgBake("fx/umb_hit", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.umb_mist);
      uaImg(t ? tierArt(this.tu, t, "equip/umb_mist_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/umb_mist_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* ぜんまい鼠: 巣箱は小さく跳ねながら飛ぶ (鼠は drawNeonMice) */
  bot_mouse: {
    body: svgBake("equip/bot_mouse", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の窓 → 2 本目のねじ → 金の箱)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_mouse), hop = Math.max(0, 1 - (now - b.zapAt) / 160);
      uaXf(toScreenX(b.x), toScreenY(b.y), Math.sin(now / 260 + b.k) * 0.08, 1 + hop * 0.12, 1 - hop * 0.1);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_mouse", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 灼熱灯: 撃つと炎がふくらむ (光線と熱いブロックは drawNeonHeat) */
  gun_heat: {
    body: svgBake("equip/gun_heat", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (冷やし環 → 2 枚目の鏡 → 金の筒)
    flash: svgBake("fx/heat_hit", 2),
    shot: svgBake("fx/heat_shot", 7),
    hit: svgBake("fx/heat_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.nose, t = awakeTier(EQUIPS.gun_heat);
      uaImg(t ? tierArt(this.tb, t, "equip/gun_heat", 4.5) : this.body, slot.x * S, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash * 0.8;
        uaImg(this.flash, (slot.x + HEAT_TIP - 2.6) * S, 0, S * (0.25 + 0.2 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 鋼糸の鋸: 両翼の糸巻き (前を横切る糸は drawNeonWires) */
  wire_saw: {
    up: svgBake("equip/wire_saw_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/wire_saw_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (真鍮の歯 → 2 つ目の糸巻き → 金の糸巻き)
    shot: svgBake("fx/wire_shot", 7),
    hit: svgBake("fx/wire_hit", 3),
    draw(slot, S, now, c){
      const x = slot.x * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.wire_saw);
      uaImg(t ? tierArt(this.tu, t, "equip/wire_saw_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/wire_saw_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 煤こうもり: 籠は揺れながら飛ぶ (こうもりは drawNeonBats) */
  bot_bat: {
    body: svgBake("equip/bot_bat", 6),
    tb: [null, null, null, null],   // 覚醒の段ごと (真鍮の飾り → 紫の灯 → 金の籠)
    drawBot(now, b){
      if (!b.active) return;
      const S = shipPx(), t = awakeTier(EQUIPS.bot_bat);
      uaXf(toScreenX(b.x), toScreenY(b.y), Math.sin(now / 300 + b.k) * 0.12);
      uaImg(t ? tierArt(this.tb, t, "equip/bot_bat", 6) : this.body, 0, 0, S);
      uaEnd();
    },
  },
  /* 霧の大鎌: 両翼の鎌。薙いだ直後は前へ少し振り出す (薙いだ扇は drawNeonSweeps) */
  scythe_mist: {
    up: svgBake("equip/scythe_mist_one", 4.5, { lo: false }, "u"), lo: svgBake("equip/scythe_mist_one", 4.5, { lo: true }, "l"),
    tu: [null, null, null, null], tl: [null, null, null, null],   // 覚醒の段ごと (霧の筋 → 二枚刃 → 金の柄)
    shot: svgBake("fx/scythe_shot", 7),
    hit: svgBake("fx/scythe_hit", 3),
    draw(slot, S, now, c){
      const g = c.guns.wing, x = slot.x * S + g.flash * 1.6 * S, y = GUN_SAND_ROOT_Y * S, t = awakeTier(EQUIPS.scythe_mist);
      uaImg(t ? tierArt(this.tu, t, "equip/scythe_mist_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      uaImg(t ? tierArt(this.tl, t, "equip/scythe_mist_one", 4.5, { lo: true }, "l") : this.lo, x, y, S);
    },
  },
  /* 黒曜の鐘: 土爆弾と同じ台に、黒い鐘が 2 つ (地面に残った鐘は drawNeonTolls) */
  bomb_toll: {
    key: "bomb_toll", ballName: "equip/toll_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の吊り輪 → 灯り花 → 金の縁)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/toll_ball", 5),
    burst: svgBake("fx/toll_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 錆の瓶: 土爆弾と同じ台に、錆の瓶が 2 つ */
  bomb_rust: {
    key: "bomb_rust", ballName: "equip/rust_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (真鍮の栓 → 酸のしずく → 金の帯)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/rust_ball", 5),
    burst: svgBake("fx/rust_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
});
// render/art.js が先に作った番号の並びに、ここで足した分を入れる
for (const k of GUN_KEYS) GUN_ART[EQUIPS[k].shotI] = EQUIP_ART[k];
for (const k of BOMB_KEYS) BOMB_ART[EQUIPS[k].bombI] = EQUIP_ART[k];

let neArt = null;
const neArtGet = () => neArt || (neArt = {
  bomb: svgBake("fx/tick_bomb", 4), hand: svgBake("fx/tick_hand", 6), boom: svgBake("fx/tick_boom", 3),
  shard: [0, 1, 2, 3].map(h => svgBake("fx/glass_shard", 7, { h }, "h" + h)),
  puff: svgBake("fx/gas_puff", 3), fire: svgBake("fx/gas_fire", 3), coat: svgBake("fx/rust_coat", 3), head: svgBake("fx/hook_head", 6), link: svgBake("fx/hook_link", 6),
  shell: svgBake("fx/mortar_shell", 7), mboom: svgBake("fx/mortar_boom", 3), bat: [0, 1].map(f => svgBake("fx/bat", 7, { f }, "f" + f)), toll: svgBake("fx/toll_bell", 6), tring: svgBake("fx/toll_ring", 3), tube: svgBake("fx/neon_tube", 6), umb: [0, 1, 2, 3].map(t => svgBake("fx/umbrella", 6, { t }, "t" + t)), mouse: [0, 1].map(f => svgBake("fx/mouse", 7, { f }, "f" + f)), hglow: svgBake("fx/heat_glow", 3), wedge: svgBake("fx/wedge", 6), plane: [0, 1].map(f => svgBake("fx/paper_plane", 7, { f }, "f" + f)), fist: svgBake("fx/fist", 7), bubble: svgBake("fx/bubble", 6), bpop: svgBake("fx/bubble_pop", 3), cracker: svgBake("fx/cracker", 6), cpop: svgBake("fx/crack_pop", 3), yoyo: [0, 1, 2, 3].map(t => svgBake("fx/yoyo", 6, { t }, "t" + t)), domino: svgBake("fx/domino", 6), twig: svgBake("fx/twig_tip", 6), pin: svgBake("fx/pin", 6), vortex: svgBake("fx/vortex_ring", 4), smoke: svgBake("fx/smoke_ring", 4), gate: svgBake("fx/warp_gate", 5), gateBig: svgBake("fx/warp_gate", 5, { big: 1 }, "b"), grit: svgBake("fx/grind_spark", 5), gritBig: svgBake("fx/grind_spark", 5, { big: 1 }, "b"), cburst: svgBake("fx/cross_burst", 4), rodPin: svgBake("fx/rod_pin", 5), bolt: svgBake("fx/rod_bolt", 4), boltBig: svgBake("fx/rod_bolt", 4, { big: 1 }, "b"), snap: svgBake("fx/wind_snap", 5), snapBig: svgBake("fx/wind_snap", 5, { big: 1 }, "b"), gburst: svgBake("fx/grate_burst", 4), qhit: svgBake("fx/quake_hit", 4), spress: svgBake("fx/stamp_press", 4), tknot: svgBake("fx/tether_knot", 4, { big: 0 }, "s"), tknotB: svgBake("fx/tether_knot", 4, { big: 1 }, "b"), skip: svgBake("fx/skip_stone", 4, { big: 0 }, "s"), skipB: svgBake("fx/skip_stone", 4, { big: 1 }, "b"), fspk: svgBake("fx/fuse_spark", 4, { big: 0 }, "s"), fspkB: svgBake("fx/fuse_spark", 4, { big: 1 }, "b"), loom: svgBake("fx/loom_shuttle", 4, { big: 0 }, "s"), loomB: svgBake("fx/loom_shuttle", 4, { big: 1 }, "b"), top: svgBake("fx/steel_top", 4, { big: 0 }, "s"), topB: svgBake("fx/steel_top", 4, { big: 1 }, "b"), spr: svgBake("fx/spring_spark", 4, { big: 0 }, "s"), sprB: svgBake("fx/spring_spark", 4, { big: 1 }, "b"), rake: svgBake("fx/rake_tine", 4, { big: 0 }, "s"), rakeB: svgBake("fx/rake_tine", 4, { big: 1 }, "b"), helix: svgBake("fx/helix_bead", 6), helixR: svgBake("fx/helix_bead", 6, { c: "#ff5a6a" }, "r"), jaw: svgBake("fx/pinch_jaw", 5), jawBig: svgBake("fx/pinch_jaw", 5, { big: 1 }, "b"), anchor: [0, 1, 2, 3].map(t => svgBake("fx/anchor", 6, { t }, "t" + t)), boiler: svgBake("fx/boiler", 6),
});
// 仕掛けた時限弾・はじけた所・色ガラスのかけら (render/draw.js の drawEquipWorld から)
function drawNeonArms(now){
  const T = ticks, H = shards, m = 60;
  const boomOn = now - T.fx[(T.fxHead + TICK_MAX - 1) % TICK_MAX] < NE_BOOM_MS;
  if (waves.n) drawNeonWaves(now);
  if (gas.n || now - gas.lastFx < NE_FIRE_MS) drawNeonGas(now);
  if (rust.n) drawNeonRust(now);
  if (hooks.n) drawNeonHooks(now);
  drawNeonShells(now);
  drawNeonBats(now);
  if (now - sweeps.last < NE_SWEEP_MS) drawNeonSweeps(now);
  if (tolls.n) drawNeonTolls(now);
  if (tubes.n) drawNeonTubes(now);
  drawNeonUmbs(now);
  if (mice.n) drawNeonMice(now);
  drawNeonHeat(now);
  drawNeonWires(now);
  if (wedges.n) drawNeonWedges(now);
  drawNeonLamps(now);
  drawNeonArcs(now);
  if (planes.n) drawNeonPlanes(now);
  drawNeonFists(now);
  drawNeonForks(now);
  drawNeonBubbles(now);
  drawNeonCrackers(now);
  drawNeonOrgans(now);
  drawNeonSigns(now);
  drawNeonYoyos(now);
  drawNeonDominos(now);
  drawNeonRails(now);
  drawNeonNets(now);
  drawNeonAnchors(now);
  drawNeonTwigs(now);
  drawNeonPins(now);
  drawNeonVortexes(now);
  drawNeonHelixes(now);
  drawNeonPinches(now);
  drawNeonSmokes(now);
  drawNeonWarps(now);
  drawNeonGrinds(now);
  drawNeonCrosses(now);
  drawNeonRods(now);
  drawNeonWinds(now);
  drawNeonGrates(now);
  drawNeonQuakes(now);
  drawNeonStamps(now);
  drawNeonTethers(now);
  drawNeonCams(now);
  drawNeonSkips(now);
  drawNeonFuses(now);
  drawNeonLooms(now);
  drawNeonTops(now);
  drawNeonSprings(now);
  drawNeonMorse(now);
  drawNeonRakes(now);
  drawNeonBoilers(now);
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

// 霧笛の波: 青緑の弧 (二重の線。遠くへ行くほど薄く。反響は琥珀)
function drawNeonWaves(now){
  const W = waves, z = zoom;
  ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
  for (let i = 0; i < WAVE_MAX; i++){
    if (!W.live[i]) continue;
    const r = W.r[i], f = r / W.range[i], R = r * z, x = toScreenX(W.x[i]), y = toScreenY(W.y[i]);
    if (x + R < 0 || y + R < 0 || x - R > CW || y - R > CH || R < 1) continue;
    const a0 = W.a[i] - W.half[i], a1 = W.a[i] + W.half[i];
    ctx.strokeStyle = W.gen[i] === 1 ? "#ffb347" : "#8ff0dc";
    ctx.globalAlpha = 0.7 * (1 - f * f); ctx.lineWidth = Math.max(1, 3.2 * z);
    ctx.beginPath(); ctx.arc(x, y, R, a0, a1); ctx.stroke();
    ctx.globalAlpha = 0.3 * (1 - f); ctx.lineWidth = Math.max(1, 7 * z);
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, R - 5 * z), a0, a1); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
// 広がったガス (燃えるまでふくらむ緑の霧) と、燃えた炎
function drawNeonGas(now){
  const G = gas, A = neArtGet(), z = zoom, m = 40;
  for (let g = 0; g < GAS_MAX; g++){
    if (!G.live[g]) continue;
    const i = G.cell[g], x = toScreenX(g2w(i % D) + BS / 2), y = toScreenY(g2w((i / D) | 0) + BS / 2);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = Math.min(1, (now - G.born[g]) / Math.max(1, G.at[g] - G.born[g]));
    ctx.globalAlpha = 0.35 + 0.45 * f;
    uaXf(x, y, g * 1.7 + now / 900);
    uaImg(A.puff, 0, 0, z * BS / 24 * (0.6 + 0.5 * f));
  }
  ctx.globalAlpha = 1;
  if (now - G.lastFx < NE_FIRE_MS){
    ctx.globalCompositeOperation = "lighter";
    for (let g = 0; g < GAS_MAX; g++){
      const age = (now - G.fx[g]) / NE_FIRE_MS;
      if (age < 0 || age >= 1) continue;
      const i = G.fxCell[g], x = toScreenX(g2w(i % D) + BS / 2), y = toScreenY(g2w((i / D) | 0) + BS / 2);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      ctx.globalAlpha = 1 - age * age;
      uaXf(x, y, g * 0.9);
      uaImg(A.fire, 0, 0, z * BS / 22 * (0.7 + 0.5 * age));
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  uaEnd();
}
// 錆びたブロック (錆が広がってから、かじるたびに少し脈打つ)
function drawNeonRust(now){
  const R = rust, A = neArtGet(), z = zoom, m = 30;
  for (let k = 0; k < RUST_MAX; k++){
    if (!R.live[k]) continue;
    const i = R.cell[k], x = toScreenX(g2w(i % D) + BS / 2), y = toScreenY(g2w((i / D) | 0) + BS / 2);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const grow = Math.min(1, (now - R.born[k]) / 300), pulse = Math.max(0, 1 - (R.next[k] - now) / 160);
    ctx.globalAlpha = (0.55 + 0.3 * pulse) * grow;
    uaXf(x, y, k * 1.3);
    uaImg(A.coat, 0, 0, z * BS / 24 * (0.6 + 0.4 * grow));
  }
  ctx.globalAlpha = 1;
  uaEnd();
}
// 撃ち出した鉤と、付け根からの鎖 (輪を並べる。刺さっている間はひっぱるたびに少しゆれる)
function drawNeonHooks(now){
  const H = hooks, A = neArtGet(), z = zoom, sz = z * 0.9;
  for (let h = 0; h < HOOK_N; h++){
    if (!H.st[h]) continue;
    const o = hookRoot(h), x0 = toScreenX(o.x), y0 = toScreenY(o.y), x1 = toScreenX(H.x[h]), y1 = toScreenY(H.y[h]);
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), n = Math.min(60, Math.floor(l / (2 * sz)));
    const shake = H.st[h] === 2 ? Math.max(0, 1 - (now - H.yankAt[h]) / 160) * 1.5 * z : 0;
    for (let k = 1; k < n; k++){
      const f = k / n, w = Math.sin(f * Math.PI) * shake * Math.sin(k * 1.7);
      uaXf(x0 + dx * f - Math.sin(a) * w, y0 + dy * f + Math.cos(a) * w, a + (k & 1) * 0.5);
      uaImg(A.link, 0, 0, sz);
    }
    uaXf(x1, y1, H.st[h] === 3 ? a + Math.PI : a);
    uaImg(A.head, 0, 0, z);
  }
  uaEnd();
}
// 臼砲の砲弾 (回りながら飛ぶ) と、はじけた所
function drawNeonShells(now){
  const S = shells, A = neArtGet(), z = zoom, m = 40;
  let on = S.n > 0;
  for (let k = 0; k < SHELL_FX && !on; k++) if (now - S.fxAt[k] < NE_BOOM_MS) on = true;
  if (!on) return;
  for (let i = 0; i < SHELL_MAX; i++){
    if (!S.live[i]) continue;
    const x = toScreenX(S.x[i]), y = toScreenY(S.y[i]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    uaXf(x, y, S.d[i] / 12);
    uaImg(A.shell, 0, 0, z);
  }
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < SHELL_FX; k++){
    const age = (now - S.fxAt[k]) / NE_BOOM_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(S.fxX[k]), y = toScreenY(S.fxY[k]);
    ctx.globalAlpha = 1 - age * age;
    uaXf(x, y, k * 1.3);
    uaImg(A.mboom, 0, 0, z * S.fxR[k] / 16 * (0.6 + 0.5 * age));
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  uaEnd();
}
// 煤こうもり (羽ばたく。かじった直後は少し大きく)
function drawNeonBats(now){
  const Z = bats, A = neArtGet(), z = zoom, m = 20;
  let drew = false;
  for (let k = 0; k < BAT_N; k++){
    if (!Z.out[k] || now - Z.at[k] > 120) continue;
    const x = toScreenX(Z.x[k]), y = toScreenY(Z.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = ((now / 70 + Z.ph[k] * 3) | 0) & 1, bite = Math.max(0, 1 - (now - Z.bite[k]) / 150);
    uaXf(x, y, Math.sin(now / 200 + Z.ph[k]) * 0.3);
    uaImg(A.bat[f], 0, 0, z * (0.8 + 0.3 * bite));
    drew = true;
  }
  if (drew) uaEnd();
}
// 大鎌の薙いだ扇 (霧の色の太い弧が、薙ぐ向きへ流れて消える)
function drawNeonSweeps(now){
  const W = sweeps, z = zoom;
  ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
  for (let k = 0; k < SWEEP_FX; k++){
    const age = (now - W.at[k]) / NE_SWEEP_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(W.x[k]), y = toScreenY(W.y[k]), R = W.reach[k] * z, h = W.half[k], a0 = W.a[k] - h, sweep = h * 2 * Math.min(1, age * 2.2);
    const s0 = W.dir[k] > 0 ? a0 : a0 + h * 2 - sweep, s1 = s0 + sweep;
    ctx.globalAlpha = (1 - age) * 0.55; ctx.strokeStyle = "#8ff0dc"; ctx.lineWidth = Math.max(1, R * 0.28);
    ctx.beginPath(); ctx.arc(x, y, R * 0.78, s0, s1); ctx.stroke();
    ctx.globalAlpha = (1 - age) * 0.9; ctx.strokeStyle = "#e4fff8"; ctx.lineWidth = Math.max(0.6, 1.4 * z);
    ctx.beginPath(); ctx.arc(x, y, R * 0.95, s0, s1); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
// 地面に残った黒曜の鐘 (鳴るたびに揺れて、紫の響きが広がる)
function drawNeonTolls(now){
  const T = tolls, A = neArtGet(), z = zoom, m = 40;
  for (let k = 0; k < TOLL_MAX; k++){
    if (!T.live[k]) continue;
    const x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const age = (now - T.ring[k]) / NE_TOLL_MS, sw = age >= 0 && age < 1 ? Math.sin(age * 14) * 0.35 * (1 - age) : 0;
    uaXf(x, y, Math.atan2(T.y[k], T.x[k]) + Math.PI / 2 + sw);
    uaImg(A.toll, 0, 0, z * 0.9);
    if (age >= 0 && age < 1){
      uaEnd();
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 1 - age;
      uaXf(x, y, 0); uaImg(A.tring, 0, 0, z * EQUIPS.bomb_toll.tollR / 16 * (0.4 + 0.6 * age));
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
  }
  uaEnd();
}
// 刺さったネオン管と、つないだ線 (光った直後は太く明るい)
function drawNeonTubes(now){
  const T = tubes, A = neArtGet(), z = zoom, m = 60;
  ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
  for (let k = 0; k < TUBE_MAX; k++){
    if (!T.live[k]) continue;
    const x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
    if (x < -m * 3 || y < -m * 3 || x > CW + m * 3 || y > CH + m * 3) continue;
    const f = Math.max(0, 1 - (now - T.zap[k]) / 220), pink = T.id[k] & 1;
    for (let s = 0; s < 2; s++){
      const p = s ? T.prev2[k] : T.prev[k];
      if (!tubeOk(p, s ? T.prev2Id[k] : T.prevId[k])) continue;
      if (s && !awkOf(EQUIPS.gun_tube, 2)) continue;
      const px = toScreenX(T.x[p]), py = toScreenY(T.y[p]);
      ctx.strokeStyle = pink ? "#ff5ad8" : "#5af0d4"; ctx.globalAlpha = 0.25 + 0.5 * f; ctx.lineWidth = Math.max(1, (1.6 + 2.4 * f) * z);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      if (f > 0){ ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = f; ctx.lineWidth = Math.max(0.6, 0.8 * z); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); }
    }
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineCap = "butt";
  for (let k = 0; k < TUBE_MAX; k++){
    if (!T.live[k]) continue;
    const x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const left = (T.die[k] - now) / 600;
    ctx.globalAlpha = left < 1 ? Math.max(0.2, left) : 1;
    uaXf(x, y, T.a[k]); uaImg(A.tube, 0, 0, z);
  }
  uaEnd(); ctx.globalAlpha = 1;
}
// 船のまわりを回る霧傘 (霧傘を付けている船ごとに 2 本。風車で 4 本)
function drawNeonUmbs(now){
  const e = EQUIPS.umb_mist, A = neArtGet(), z = zoom, t = awakeTier(e);
  let drew = false;
  for (let i = 0; i < SHIPS.length; i++){
    const c = SHIPS[i];
    if (!c.live() || c.docked() || equipOf(c.eq(), "wing") !== e) continue;
    const n = awkOf(e, 2) ? 4 : 2, k = weaponStat(e, "umbR") / 8 * z;
    for (let s = 0; s < n; s++){
      const a = umbAt(c, e, s, n, now);
      uaXf(toScreenX(umbOut.x), toScreenY(umbOut.y), a * 2.2);
      uaImg(A.umb[t], 0, 0, k * (s >= 2 ? 0.8 : 1));
      drew = true;
    }
  }
  if (drew) uaEnd();
}
// 走っている・掘っている ぜんまい鼠 (掘っている間は小さく震える)
function drawNeonMice(now){
  const M = mice, A = neArtGet(), z = zoom, m = 20;
  let drew = false;
  for (let k = 0; k < MOUSE_MAX; k++){
    if (!M.live[k]) continue;
    const x = toScreenX(M.x[k]), y = toScreenY(M.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = ((now / 60 + M.ph[k] * 3) | 0) & 1, sh = M.st[k] ? Math.sin(now / 25 + M.ph[k]) * 0.15 : 0;
    uaXf(x, y, Math.atan2(M.uy[k], M.ux[k]) + sh);
    uaImg(A.mouse[f], 0, 0, z * 0.8);
    drew = true;
  }
  if (drew) uaEnd();
}
const NE_BEAM_MS = 140;   // 灼熱灯の光線が消えるまで
const NE_WIRE_MS = 160;   // 鋼糸の鋸の糸が消えるまで
const NE_JET_MS = 300;    // 蒸気釜の蒸気が消えるまで
const NE_ARC_MS = 180;    // 電弧砲の電気の道すじが消えるまで
const NE_LAMP_MS = 380;   // 探照灯の光が消えるまで (1 秒に 3 回照らすので、少し重なって続いて見える)
// 灼熱灯: 熱い所の光 (熱いほど明るい) と、光線
function drawNeonHeat(now){
  const H = heats, A = neArtGet(), z = zoom, m = 30, mx = EQUIPS.gun_heat.heatMax;
  ctx.globalCompositeOperation = "lighter";
  if (H.n){
    let drew = false;
    for (let k = 0; k < HEAT_MAX; k++){
      if (!H.live[k]) continue;
      const x = toScreenX(H.x[k]), y = toScreenY(H.y[k]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      ctx.globalAlpha = Math.min(1, (H.lv[k] + 0.5) / mx) * (0.75 + 0.25 * Math.sin(now / 90 + k));
      uaXf(x, y, 0); uaImg(A.hglow, 0, 0, z * 3);
      drew = true;
    }
    if (drew) uaEnd();
  }
  ctx.lineCap = "round";
  for (let b = 0; b < HEAT_BEAM; b++){
    const age = (now - H.bt[b]) / NE_BEAM_MS;
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(H.bx[b]), y0 = toScreenY(H.by[b]), x1 = toScreenX(H.ex[b]), y1 = toScreenY(H.ey[b]);
    ctx.globalAlpha = (1 - age) * 0.5; ctx.strokeStyle = "#ff8a2a"; ctx.lineWidth = Math.max(1, 3.2 * z);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age; ctx.strokeStyle = "#fff2c0"; ctx.lineWidth = Math.max(0.6, 1.1 * z);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
// 鋼糸の鋸: 前を横切る糸 (切った直後は白く震え、消えていく)
function drawNeonWires(now){
  const W = wires, z = zoom;
  ctx.lineCap = "round";
  for (let k = 0; k < WIRE_FX; k++){
    const age = (now - W.at[k]) / NE_WIRE_MS;
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(W.x0[k]), y0 = toScreenY(W.y0[k]), x1 = toScreenX(W.x1[k]), y1 = toScreenY(W.y1[k]), sh = Math.sin(now / 12 + k) * 1.2 * z * (1 - age);
    const mx = (x0 + x1) / 2 + sh, my = (y0 + y1) / 2 - sh;
    ctx.globalAlpha = (1 - age) * 0.9; ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = Math.max(0.7, 0.9 * z * W.w[k]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
// 鉄の楔: 打ち込まれている楔 (進む向きを向き、少し震える)
function drawNeonWedges(now){
  const W = wedges, A = neArtGet(), z = zoom, m = 20;
  let drew = false;
  for (let k = 0; k < WEDGE_MAX; k++){
    if (!W.live[k]) continue;
    const x = toScreenX(W.x[k]), y = toScreenY(W.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    uaXf(x, y, Math.atan2(W.uy[k], W.ux[k]) + Math.sin(now / 20 + k) * 0.06);
    uaImg(A.wedge, 0, 0, z);
    drew = true;
  }
  if (drew) uaEnd();
}
// 探照灯ボット: 光 (根もとが明るく、先へ広がって薄くなる三角)
function drawNeonLamps(now){
  const L = lamps, z = zoom;
  let on = false;
  for (let k = 0; k < LAMP_FX; k++){
    const age = (now - L.at[k]) / NE_LAMP_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "#ffd890"; }
    const x0 = toScreenX(L.x0[k]), y0 = toScreenY(L.y0[k]), x1 = toScreenX(L.x1[k]), y1 = toScreenY(L.y1[k]);
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, w = 5 * z * L.w[k], nx = -dy / l * w, ny = dx / l * w;
    ctx.globalAlpha = (1 - age) * 0.28 * Math.min(1, L.w[k]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.closePath(); ctx.fill();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 電弧砲: 電気の道すじ (2 つの折れ目を毎フレームずらしてギザギザに)
function drawNeonArcs(now){
  const A = arcs, z = zoom;
  let on = false;
  for (let k = 0; k < ARC_FX; k++){
    const age = (now - A.at[k]) / NE_ARC_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round"; }
    const x0 = toScreenX(A.x0[k]), y0 = toScreenY(A.y0[k]), x1 = toScreenX(A.x1[k]), y1 = toScreenY(A.y1[k]);
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, j = 3.5 * z;
    const o1 = (Math.random() - 0.5) * 2 * j, o2 = (Math.random() - 0.5) * 2 * j;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + dx / 3 + nx * o1, y0 + dy / 3 + ny * o1); ctx.lineTo(x0 + dx * 2 / 3 + nx * o2, y0 + dy * 2 / 3 + ny * o2); ctx.lineTo(x1, y1);
    ctx.globalAlpha = (1 - age) * 0.5; ctx.strokeStyle = "#3fbfae"; ctx.lineWidth = Math.max(1, 2.6 * z * A.w[k]); ctx.stroke();
    ctx.globalAlpha = 1 - age; ctx.strokeStyle = "#e8fffa"; ctx.lineWidth = Math.max(0.6, 0.8 * z * A.w[k]); ctx.stroke();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.lineJoin = "miter"; }
}
// 紙飛行機: 飛んでいる紙飛行機 (向きのとおり。羽がぱたぱた)
function drawNeonPlanes(now){
  const P = planes, A = neArtGet(), z = zoom, m = 20;
  let drew = false;
  for (let k = 0; k < PLANE_MAX; k++){
    if (!P.live[k]) continue;
    const x = toScreenX(P.x[k]), y = toScreenY(P.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    uaXf(x, y, P.a[k]);
    uaImg(A.plane[((now / 90 + k) | 0) & 1], 0, 0, z * 0.8);
    drew = true;
  }
  if (drew) uaEnd();
}
// 蒸気釜: 蒸気 (太い白い線が先へ細く薄く) と、残った釜 (噴いた直後は震える)
function drawNeonBoilers(now){
  const J = jets, B = boilers, z = zoom, m = 20;
  let on = false;
  for (let k = 0; k < JET_FX; k++){
    const age = (now - J.at[k]) / NE_JET_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.lineCap = "round"; ctx.strokeStyle = "#e8f4f0"; }
    const x0 = toScreenX(J.x0[k]), y0 = toScreenY(J.y0[k]), x1 = toScreenX(J.x1[k]), y1 = toScreenY(J.y1[k]), g = 0.3 + 0.7 * age;
    ctx.globalAlpha = (1 - age) * 0.55; ctx.lineWidth = Math.max(1, 5 * z * J.w[k] * (1 - age * 0.5));
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * g, y0 + (y1 - y0) * g); ctx.stroke();
  }
  if (on){ ctx.globalAlpha = 1; ctx.lineCap = "butt"; }
  if (!B.n) return;
  const A = neArtGet();
  let drew = false;
  for (let k = 0; k < BOIL_MAX; k++){
    if (!B.live[k]) continue;
    const x = toScreenX(B.x[k]), y = toScreenY(B.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const sh = Math.max(0, 1 - (now - B.shake[k]) / 200);
    uaXf(x, y, Math.sin(now / 18 + k) * 0.12 * sh);
    uaImg(A.boiler, 0, 0, z);
    drew = true;
  }
  if (drew) uaEnd();
}
// ばね仕掛けの拳: 伸びて戻る拳 (ばねはギザギザの線。伸びきるまで 4 割、戻るのに 6 割)
function drawNeonFists(now){
  const F = punches, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < FIST_FX; k++){
    const age = (now - F.at[k]) / FIST_MS;
    if (age < 0 || age >= 1) continue;
    const ext = age < 0.4 ? age / 0.4 : 1 - (age - 0.4) / 0.6, L = F.len[k] * ext, a = F.a[k], ux = Math.cos(a), uy = Math.sin(a);
    const x0 = toScreenX(F.x[k]), y0 = toScreenY(F.y[k]), x1 = toScreenX(F.x[k] + ux * L), y1 = toScreenY(F.y[k] + uy * L);
    if (!on){ on = true; ctx.lineJoin = "round"; }
    ctx.strokeStyle = "#c9d6e2";
    const nx = -uy * 2.2 * z * F.sz[k], ny = ux * 2.2 * z * F.sz[k];
    ctx.lineWidth = Math.max(0.6, 0.9 * z);
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let j = 1; j < 8; j++){ const f = j / 8, s = j & 1 ? 1 : -1; ctx.lineTo(x0 + (x1 - x0) * f + nx * s, y0 + (y1 - y0) * f + ny * s); }
    ctx.lineTo(x1, y1); ctx.stroke();
    uaXf(x1, y1, a); uaImg(A.fist, 0, 0, z * 0.9 * F.sz[k]); uaEnd();
  }
  if (on) ctx.lineJoin = "miter";
}
// からくり蜘蛛: ボット b の蜘蛛の番号 (spiders。-1 = まだ)
function spiderOf(b){
  for (let s = 0; s < SHIPS.length; s++) if (SHIPS[s].bots[b.k] === b) return spiders.on[s * 3 + b.k] ? s * 3 + b.k : -1;
  return -1;
}
const NE_FORK_MS = 320;   // 音叉砲の共鳴の輪が広がって消えるまで
const NE_BPOP_MS = 220;   // シャボン玉がはじけた輪が消えるまで
// 音叉砲: 共鳴の輪 (広がりながら薄くなる金色の 2 重の輪)
function drawNeonForks(now){
  const F = forks, z = zoom;
  let on = false;
  for (let k = 0; k < FORK_FX; k++){
    const age = (now - F.at[k]) / NE_FORK_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#fff2c0"; }
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), r = F.r[k] * z * (0.25 + 0.75 * age);
    ctx.globalAlpha = (1 - age) * 0.8; ctx.lineWidth = Math.max(0.8, 1.4 * z * (1 - age));
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 6.2832); ctx.stroke();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// シャボン玉: 漂う泡 (ふわふわ伸び縮み) と、はじけた輪
function drawNeonBubbles(now){
  const P = bubbles, A = neArtGet(), z = zoom, e = EQUIPS.bubble_soap, R = weaponStat(e, "popR") / 5, m = 40;
  let drew = false;
  for (let k = 0; k < BUBBLE_MAX; k++){
    if (P.live[k]){
      const x = toScreenX(P.x[k]), y = toScreenY(P.y[k]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      const w = 1 + Math.sin(P.ph[k] * 1.7) * 0.06;
      uaXf(x, y, 0, w, 2 - w); uaImg(A.bubble, 0, 0, z * R * 0.7 * P.sz[k]); drew = true;
      continue;
    }
    const age = (now - P.popAt[k]) / NE_BPOP_MS;
    if (age < 0 || age >= 1) continue;
    uaXf(toScreenX(P.px[k]), toScreenY(P.py[k]), k);
    ctx.globalAlpha = 1 - age;
    uaImg(A.bpop, 0, 0, z * P.pr[k] / 9 * (0.6 + 0.6 * age));
    ctx.globalAlpha = 1; drew = true;
  }
  if (drew) uaEnd();
}
const NE_CPOP_MS = 160;   // 爆竹がはじけた火花が消えるまで
// 鳴っている爆竹: 小刻みに震え、はじけた所に火花
function drawNeonCrackers(now){
  const K = crackers, A = neArtGet(), z = zoom, m = 40;
  let drew = false;
  for (let k = 0; k < CRACK_MAX; k++){
    const age = (now - K.fx[k]) / NE_CPOP_MS;
    if (!K.live[k] && (age < 0 || age >= 1)) continue;
    const x = toScreenX(K.x[k]), y = toScreenY(K.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    if (age >= 0 && age < 1){
      uaXf(x, y, k * 0.7);
      ctx.globalAlpha = 1 - age;
      uaImg(A.cpop, 0, 0, z * (0.6 + 0.6 * age));
      ctx.globalAlpha = 1; drew = true;
    }
    if (K.live[k]){ uaXf(x + Math.sin(now / 23 + k) * z * 0.6, y, Math.sin(now / 37 + k) * 0.4); uaImg(A.cracker, 0, 0, z); drew = true; }
  }
  if (drew) uaEnd();
}
// パイプオルガンの音の輪: 広がるほど薄くなる線 (大音響は太い金の線)
function drawNeonOrgans(now){
  const O = organs, z = zoom;
  if (!O.n) return;
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < ORGAN_MAX; k++){
    if (!O.live[k] || now < O.at[k]) continue;
    const f = O.r[k] / O.max[k];
    ctx.globalAlpha = 0.75 * (1 - f) + 0.1;
    ctx.strokeStyle = O.big[k] ? "#ffd84a" : "#c9a0ff"; ctx.lineWidth = Math.max(1, (O.big[k] ? 2.4 : 1.2) * z);
    ctx.beginPath(); ctx.arc(toScreenX(O.x[k]), toScreenY(O.y[k]), O.r[k] * z, 0, 6.283); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}
const NE_SIGN_MS = 420;    // 押した看板の光が消えるまで
const NE_YLOOP_MS = 260;   // ヨーヨーの世界一周の輪が消えるまで
const NE_SIGN_COL = ["#ff5ad8", "#ff6a8a", "#7df9ff", "#ffd84a"];   // 看板の形ごとのネオンの色
// ネオン看板砲の押した看板: 形の点に光るネオン (形ごとに 1 本のパス)
function drawNeonSigns(now){
  const L = signs, z = zoom;
  let on = false;
  for (let k = 0; k < SIGN_FX; k++){
    const age = (now - L.at[k]) / NE_SIGN_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const P = SIGN_SHAPES[L.sh[k]], ux = Math.cos(L.a[k]), uy = Math.sin(L.a[k]), sp = L.s[k], x = L.x[k], y = L.y[k], r = Math.max(1, sp * 0.3 * z);
    ctx.globalAlpha = (1 - age) * (0.75 + 0.25 * Math.sin(now / 30)); ctx.fillStyle = NE_SIGN_COL[L.sh[k]];
    ctx.beginPath();
    for (let j = 0; j < P.length; j += 2){
      const fx = -P[j + 1], fy = P[j], px = toScreenX(x + (ux * fx - uy * fy) * sp), py = toScreenY(y + (uy * fx + ux * fy) * sp);
      ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.2832);
    }
    ctx.fill();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 鋼のヨーヨー: 翼からの糸と、回るヨーヨー。世界一周の輪
function drawNeonYoyos(now){
  const Y = yoyos, A = neArtGet(), z = zoom, t = awakeTier(EQUIPS.yoyo_steel);
  if (Y.n){
    ctx.strokeStyle = "#f4efe2"; ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(0.6, 0.5 * z);
    ctx.beginPath();
    for (let k = 0; k < SHIP_ID_MAX * 2; k++){
      if (Y.st[k] < 2 && !(Y.st[k] === 1 && Y.len[k] > 0)) continue;
      ctx.moveTo(toScreenX(Y.ox[k]), toScreenY(Y.oy[k])); ctx.lineTo(toScreenX(Y.x[k]), toScreenY(Y.y[k]));
    }
    ctx.stroke(); ctx.globalAlpha = 1;
    let drew = false;
    for (let k = 0; k < SHIP_ID_MAX * 2; k++){
      if (!Y.st[k] || (Y.st[k] === 1 && Y.len[k] <= 0)) continue;
      uaXf(toScreenX(Y.x[k]), toScreenY(Y.y[k]), now / (Y.st[k] === 2 ? 40 : 90));
      uaImg(A.yoyo[t], 0, 0, z); drew = true;
    }
    if (drew) uaEnd();
  }
  const L = yloops;
  for (let k = 0; k < YLOOP_FX; k++){
    const age = (now - L.at[k]) / NE_YLOOP_MS;
    if (age < 0 || age >= 1) continue;
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = (1 - age) * 0.7; ctx.strokeStyle = "#ffd27a"; ctx.lineWidth = Math.max(1, 2.4 * z * (1 - age));
    ctx.beginPath(); ctx.arc(toScreenX(L.x[k]), toScreenY(L.y[k]), L.r[k] * z, 0, 6.2832); ctx.stroke();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
}
function wispOf(b){
  for (let s = 0; s < SHIPS.length; s++) if (SHIPS[s].bots[b.k] === b) return wisps.on[s * 3 + b.k] ? s * 3 + b.k : -1;
  return -1;
}
const NE_DOMINO_MS = 420;   // 倒れた札が消えるまで
// ドミノの箱: 地面に沿って倒れていく札 (立った札が、進む向きへ倒れて薄くなる)
function drawNeonDominos(now){
  const T = dtiles, A = neArtGet(), z = zoom, m = 40;
  let drew = false;
  for (let k = 0; k < DOMINO_FX; k++){
    const age = (now - T.at[k]) / NE_DOMINO_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const tip = Math.min(1, age * 3) * 1.35 * T.d[k];
    ctx.globalAlpha = age < 0.6 ? 1 : (1 - age) / 0.4;
    uaXf(x, y, T.a[k] + Math.PI / 2 + tip);
    uaImg(A.domino, 0, 0, z * T.s[k]); drew = true;
  }
  if (drew){ uaEnd(); ctx.globalAlpha = 1; }
}
const NE_RAIL_MS = 220;   // レールガンの線の光が消えるまで
const NE_NET_MS = 300;    // 投網で削った跡の光が消えるまで
// レールガン: 撃った線の光 (青白い太い線と白い芯)
function drawNeonRails(now){
  const L = rails, z = zoom;
  let on = false;
  for (let k = 0; k < RAIL_FX; k++){
    const age = (now - L.at[k]) / (L.big[k] ? NE_RAIL_MS * 2 : NE_RAIL_MS);
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; }
    const x0 = toScreenX(L.x0[k]), y0 = toScreenY(L.y0[k]), x1 = toScreenX(L.x1[k]), y1 = toScreenY(L.y1[k]), w = L.w[k] * z;
    ctx.globalAlpha = (1 - age) * 0.6; ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = Math.max(1, w * 2 * (1 - age * 0.5));
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(0.8, w * 0.6);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "butt"; }
}
// 鋼の投網: 飛んでいる網 (幅いっぱいの網目) と、削った跡の光
function drawNeonNets(now){
  const L = nets, z = zoom;
  if (L.n){
    ctx.strokeStyle = "#c9d6e2"; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(0.6, 0.6 * z);
    ctx.beginPath();
    for (let k = 0; k < NET_MAX; k++){
      if (!L.live[k]) continue;
      const a = L.a[k], ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, h = L.w[k] * 0.5, dp = 6;
      const cx = L.x[k] + ux * L.d[k], cy = L.y[k] + uy * L.d[k];
      for (let j = -2; j <= 2; j++){   // 網目: 前の縁・後ろの縁と斜めの糸
        const s = j / 2, ax = cx + px * h * s, ay = cy + py * h * s;
        ctx.moveTo(toScreenX(ax), toScreenY(ay)); ctx.lineTo(toScreenX(ax - ux * dp + px * h * 0.25), toScreenY(ay - uy * dp + py * h * 0.25));
        ctx.moveTo(toScreenX(ax), toScreenY(ay)); ctx.lineTo(toScreenX(ax - ux * dp - px * h * 0.25), toScreenY(ay - uy * dp - py * h * 0.25));
      }
      ctx.moveTo(toScreenX(cx - px * h), toScreenY(cy - py * h)); ctx.lineTo(toScreenX(cx + px * h), toScreenY(cy + py * h));
      ctx.moveTo(toScreenX(cx - ux * dp - px * h), toScreenY(cy - uy * dp - py * h)); ctx.lineTo(toScreenX(cx - ux * dp + px * h), toScreenY(cy - uy * dp + py * h));
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  const F = netfx;
  for (let k = 0; k < NETFX_MAX; k++){
    const age = (now - F.at[k]) / NE_NET_MS;
    if (age < 0 || age >= 1) continue;
    const px = -Math.sin(F.a[k]), py = Math.cos(F.a[k]), h = F.w[k] * 0.5;
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = (1 - age) * 0.7; ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = Math.max(1, 3 * z * (1 - age));
    ctx.beginPath(); ctx.moveTo(toScreenX(F.x[k] - px * h), toScreenY(F.y[k] - py * h)); ctx.lineTo(toScreenX(F.x[k] + px * h), toScreenY(F.y[k] + py * h)); ctx.stroke();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
}
// 鉄の錨: 沈んでいく錨と、はじけた所からの鎖
function drawNeonAnchors(now){
  const P = anchors, A = neArtGet(), z = zoom;
  if (!P.n) return;
  const t = awakeTier(EQUIPS.bomb_anchor);
  ctx.strokeStyle = "#8a96a8"; ctx.globalAlpha = 0.8; ctx.lineWidth = Math.max(0.6, 0.8 * z);
  ctx.beginPath();
  for (let k = 0; k < ANCHOR_MAX; k++){
    if (!P.live[k]) continue;
    ctx.moveTo(toScreenX(P.sx[k]), toScreenY(P.sy[k])); ctx.lineTo(toScreenX(P.x[k]), toScreenY(P.y[k]));
  }
  ctx.stroke(); ctx.globalAlpha = 1;
  let drew = false;
  for (let k = 0; k < ANCHOR_MAX; k++){
    if (!P.live[k]) continue;
    uaXf(toScreenX(P.x[k]), toScreenY(P.y[k]), Math.atan2(P.uy[k], P.ux[k]));
    uaImg(A.anchor[t], 0, 0, z * (P.big[k] ? 1.8 : 1) * P.r[k] / EQUIPS.bomb_anchor.anchorR); drew = true;
  }
  if (drew) uaEnd();
}
// 枝分かれ砲: 分かれた所から今の所までの枝の線と、枝の先の光
function drawNeonTwigs(now){
  const T = twigs, A = neArtGet(), z = zoom;
  if (!T.n) return;
  ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.strokeStyle = "#7ac86a"; ctx.globalAlpha = 0.75; ctx.lineWidth = Math.max(0.8, 1.2 * z);
  ctx.beginPath();
  for (let k = 0; k < TWIG_MAX; k++){
    if (!T.live[k]) continue;
    ctx.moveTo(toScreenX(T.sx[k]), toScreenY(T.sy[k])); ctx.lineTo(toScreenX(T.x[k]), toScreenY(T.y[k]));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (let k = 0; k < TWIG_MAX; k++){
    if (!T.live[k]) continue;
    uaXf(toScreenX(T.x[k]), toScreenY(T.y[k]), 0); uaImg(A.twig, 0, 0, z * (T.big[k] ? 1.6 : 0.9));
  }
  uaEnd();
  ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "butt";
}
const NE_PIN_MS = 160;   // 縫い針の光の筋が消えるまで
// 縫い針: 飛んだ針の光の筋と、刺さった針 (たまった本数だけ、少しずつ向きをずらして)
function drawNeonPins(now){
  const P = pins, F = pinfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < PINFX_MAX; k++){
    const age = (now - F.at[k]) / NE_PIN_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(0.6, 0.5 * z); ctx.beginPath(); }
    ctx.moveTo(toScreenX(F.x0[k]), toScreenY(F.y0[k])); ctx.lineTo(toScreenX(F.x1[k]), toScreenY(F.y1[k]));
  }
  if (on){ ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
  if (!P.n) return;
  let drew = false;
  for (let k = 0; k < PIN_MAX; k++){
    if (!P.live[k]) continue;
    const x = toScreenX(P.x[k]), y = toScreenY(P.y[k]), n = P.cnt[k];
    for (let j = 0; j < n; j++){
      uaXf(x, y, P.a[k] + (j - (n - 1) * 0.5) * 0.35); uaImg(A.pin, -3 * z, 0, z * 0.7); drew = true;
    }
  }
  if (drew) uaEnd();
}
// 霧の渦玉: 縮んでいく渦の輪 (回りながら中心へ)
function drawNeonVortexes(now){
  const V = vorts, A = neArtGet(), z = zoom;
  if (!V.n) return;
  let drew = false;
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < VORT_MAX; k++){
    if (!V.live[k]) continue;
    const f = Math.min(1, V.step[k] / VORT_STEPS), r = V.R[k] * (1 - f) + 2;
    ctx.globalAlpha = 0.35 + 0.5 * f;
    uaXf(toScreenX(V.x[k]), toScreenY(V.y[k]), V.rot[k] + now / 120);
    uaImg(A.vortex, 0, 0, z * r / 16); drew = true;
  }
  if (drew) uaEnd();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}
// 二重螺旋砲: 弾の尾 (来た道を HELIX_TRAIL 点さかのぼる線) と、弾の光
function drawNeonHelixes(now){
  const H = helices, A = neArtGet(), z = zoom;
  if (!H.n) return;
  ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(0.8, 1.3 * z);
  for (let q = 0; q < 2; q++){   // 0 = 緋の弾 (半周ずれ) / 1 = 青緑の弾 (まん中の弾も)
    ctx.strokeStyle = q ? "#5fc9b4" : "#ff5a6a";
    ctx.beginPath();
    for (let k = 0; k < HELIX_MAX; k++){
      if (!H.live[k] || (H.ph[k] > 1 ? 0 : 1) !== q) continue;
      for (let j = 0; j <= HELIX_TRAIL; j++){
        const p = helixAt(k, Math.max(0, H.d[k] - j * 5)), sx = toScreenX(p.x), sy = toScreenY(p.y);
        if (j) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let k = 0; k < HELIX_MAX; k++){
    if (!H.live[k]) continue;
    const p = helixAt(k, H.d[k]);
    uaXf(toScreenX(p.x), toScreenY(p.y), 0); uaImg(H.ph[k] > 1 ? A.helixR : A.helix, 0, 0, z * (H.big[k] ? 1.5 : 0.8));
  }
  uaEnd();
  ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "butt";
}
const NE_PINCH_MS = 200;   // 鉄のやっとこの光が消えるまで
// 鉄のやっとこ: 翼から挟んだブロックへの鉄色の筋と、挟んだ所の顎の光
function drawNeonPinches(now){
  const F = pinchfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < PINCH_FX; k++){
    const age = (now - F.at[k]) / NE_PINCH_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x0 = toScreenX(F.x0[k]), y0 = toScreenY(F.y0[k]), x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]);
    ctx.globalAlpha = (1 - age) * 0.6; ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#c8d4e8"; ctx.lineWidth = Math.max(0.6, 0.7 * z);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(x1, y1, Math.atan2(y1 - y0, x1 - x0)); uaImg(F.big[k] ? A.jawBig : A.jaw, 0, 0, z * (0.7 + 0.5 * (1 - age)));
    uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 煤の煙玉: 広がる煙の輪 (回りながら外へ。広がるほど薄く)
function drawNeonSmokes(now){
  const S = smokes, A = neArtGet(), z = zoom;
  if (!S.n) return;
  let drew = false;
  for (let k = 0; k < SMOKE_MAX; k++){
    if (!S.live[k] || S.step[k] === 0) continue;
    const f = Math.min(1, S.step[k] / SMOKE_STEPS), r = SMOKE_R0 + (S.R[k] - SMOKE_R0) * f;
    ctx.globalAlpha = 0.85 - 0.55 * f;
    uaXf(toScreenX(S.x[k]), toScreenY(S.y[k]), S.rot[k]);
    uaImg(A.smoke, 0, 0, z * r / 16); drew = true;
  }
  if (drew) uaEnd();
  ctx.globalAlpha = 1;
}
const NE_WARP_MS = 260;   // 転送砲の門の光が消えるまで
// 転送砲: 入口と出口を結ぶ紫の細い筋と、両端の門の光
function drawNeonWarps(now){
  const F = warpfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < WARP_FX; k++){
    const age = (now - F.at[k]) / NE_WARP_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x0 = toScreenX(F.x0[k]), y0 = toScreenY(F.y0[k]), x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]);
    ctx.globalAlpha = (1 - age) * 0.35; ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#d49aff"; ctx.lineWidth = Math.max(0.6, 0.6 * z);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    const img = F.big[k] ? A.gateBig : A.gate;
    uaXf(x0, y0, now / 90); uaImg(img, 0, 0, z * 0.5);
    uaXf(x1, y1, -now / 90); uaImg(img, 0, 0, z * F.r[k] / 8 * (0.8 + 0.4 * (1 - age)));
    uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_GRIND_MS = 180;   // 砥石車の火花が消えるまで
// 砥石車: 翼から外側へ削った線の橙の筋と、先の火花
function drawNeonGrinds(now){
  const F = grindfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < GRIND_FX; k++){
    const age = (now - F.at[k]) / NE_GRIND_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x0 = toScreenX(F.x0[k]), y0 = toScreenY(F.y0[k]), x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]);
    ctx.globalAlpha = (1 - age) * 0.5; ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#ffb347"; ctx.lineWidth = Math.max(0.6, (F.big[k] ? 1.1 : 0.7) * z);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(x1, y1, Math.atan2(y1 - y0, x1 - x0)); uaImg(F.big[k] ? A.gritBig : A.grit, 0, 0, z * (0.6 + 0.4 * (1 - age)));
    uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_CROSS_MS = 380;   // 十字路の信号玉の道の光が消えるまで
// 十字路の信号玉: はじけた所から 4 本の道 (斜めのときは斜めの 4 本) へ伸びる光の筋。はじめの 1/3 で伸び、あとは薄れる
function drawNeonCrosses(now){
  const F = crossfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < CROSS_FX; k++){
    const age = (now - F.at[k]) / NE_CROSS_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), L = F.L[k] * z * Math.min(1, age * 3), o = F.diag[k] ? 8 : 0;
    ctx.strokeStyle = F.big[k] ? "#ffd84a" : (F.diag[k] ? "#ff8a3a" : "#ffc83d");
    for (let w = 0; w < 2; w++){
      ctx.globalAlpha = (1 - age) * (w ? 0.9 : 0.35);
      ctx.lineWidth = Math.max(0.6, (F.big[k] ? 2.4 : 1.2) * z * (w ? 0.4 : 1));
      ctx.beginPath();
      for (let j = 0; j < 4; j++){ ctx.moveTo(x, y); ctx.lineTo(x + CROSS_DIR[o + j * 2] * L, y + CROSS_DIR[o + j * 2 + 1] * L); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1 - age;
    uaXf(x, y, 0); uaImg(A.cburst, 0, 0, z * (F.big[k] ? 1.4 : 0.8)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_ROD_MS = 240;   // 避雷針砲の雷が消えるまで
// 避雷針砲: 刺さっている避雷針と、落ちた雷のぎざぎざの線
function drawNeonRods(now){
  const S = rods, F = rodfx, A = neArtGet(), z = zoom;
  for (let k = 0; k < ROD_MAX; k++){
    if (!S.live[k] || now >= S.end[k] || now < S.end[k] - ROD_SEC * 1000) continue;   // (刺さる前・抜けたあとの時刻では描かない)
    const x = toScreenX(S.x[k]), y = toScreenY(S.y[k]);
    if (x < -40 || y < -40 || x > CW + 40 || y > CH + 40) continue;
    uaXf(x, y, Math.atan2(S.y[k], S.x[k])); uaImg(A.rodPin, 0, 0, z * 0.5); uaEnd();
  }
  let on = false;
  for (let k = 0; k < ROD_FX; k++){
    const age = (now - F.at[k]) / NE_ROD_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x0 = toScreenX(F.x0[k]), y0 = toScreenY(F.y0[k]), x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]);
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = (F.big[k] ? 5 : 3) * z;
    ctx.globalAlpha = (1 - age) * 0.8; ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#bff8ff"; ctx.lineWidth = Math.max(0.6, (F.big[k] ? 1.4 : 0.8) * z);
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let j = 1; j < 5; j++){ const f = j / 5, o = ((k * 7 + j * 3) % 5 - 2) * w * 0.5; ctx.lineTo(x0 + dx * f + nx * o, y0 + dy * f + ny * o); }
    ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(x1, y1, 0); uaImg(F.big[k] ? A.boltBig : A.bolt, 0, 0, z * (0.6 + 0.4 * (1 - age))); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_WIND_MS = 220;   // ゼンマイ羽根の光が消えるまで
// ゼンマイ羽根: ほどけた所に広がる真鍮色の輪
function drawNeonWinds(now){
  const F = windfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < WIND_FX; k++){
    const age = (now - F.at[k]) / NE_WIND_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    ctx.globalAlpha = 1 - age;
    uaXf(toScreenX(F.x[k]), toScreenY(F.y[k]), age * 3); uaImg(F.big[k] ? A.snapBig : A.snap, 0, 0, z * F.r[k] / 8 * (0.7 + 0.5 * age)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_GRATE_MS = 360;   // 鉄格子の玉の網の光が消えるまで
const NE_SCOPE_MS = 260;   // 測量の望遠鏡の撃ち抜いた線が消えるまで
// 鉄格子の玉: はじけた所に縦横の網の光。はじめの 1/4 で広がり、あとは薄れる
function drawNeonGrates(now){
  const F = gratefx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < GRATE_FX; k++){
    const age = (now - F.at[k]) / NE_GRATE_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), sp = Math.min(1, age * 4), n = Math.floor(F.S[k] / GRATE_PT), o = F.off[k] ? GRATE_PT / 2 : 0;
    const P = GRATE_PT * z * sp, H = n * P, O = o * z * sp;
    ctx.strokeStyle = F.big[k] ? "#ffd84a" : (F.off[k] ? "#ffc83d" : "#ff8a3a");
    ctx.globalAlpha = (1 - age) * 0.8;
    ctx.lineWidth = Math.max(0.6, (F.big[k] ? 1.6 : 0.8) * z);
    ctx.beginPath();
    for (let a = -n; a <= n; a++){
      ctx.moveTo(x + a * P + O, y - H + O); ctx.lineTo(x + a * P + O, y + H + O);
      ctx.moveTo(x - H + O, y + a * P + O); ctx.lineTo(x + H + O, y + a * P + O);
    }
    ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(x, y, 0); uaImg(A.gburst, 0, 0, z * (F.big[k] ? 1.4 : 0.8)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_QUAKE_MS = 420;   // 震源砲の揺れの光が消えるまで
const NE_STAMP_MS = 300;   // 活字の判の跡の光が消えるまで
// 震源砲: 星の丸みにそった揺れの弧。はじめの 1/3 で左右へ伸び、あとは薄れる (震源に光)
function drawNeonQuakes(now){
  const F = quakefx, A = neArtGet(), z = zoom, cx = toScreenX(0), cy = toScreenY(0);
  let on = false;
  for (let k = 0; k < QUAKE_FX; k++){
    const age = (now - F.at[k]) / NE_QUAKE_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const h = F.h[k], a = F.a[k], sp = Math.min(1, age * 3), da = F.L[k] / h * sp, big = F.big[k];
    ctx.globalAlpha = (1 - age) * 0.85;
    ctx.strokeStyle = big ? "#ffd84a" : "#e8a060";
    ctx.lineWidth = Math.max(0.8, (big ? 2.4 : 1.2) * z * (1 + 0.5 * Math.sin(age * 30)));
    ctx.beginPath(); ctx.arc(cx, cy, h * z, a - da, a + da); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(toScreenX(Math.cos(a) * h), toScreenY(Math.sin(a) * h), 0); uaImg(A.qhit, 0, 0, z * (big ? 1.2 : 0.7)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 活字の判: 押した所の四角い跡 (判の向きにそって回す)
function drawNeonStamps(now){
  const F = stampfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < STAMP_FX; k++){
    const age = (now - F.at[k]) / NE_STAMP_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), w = (F.w[k] + STAMP_HIT) * z, d = (STAMP_D + STAMP_HIT) * z, s = 1.15 - 0.15 * Math.min(1, age * 4);
    uaXf(x, y, F.a[k]);
    ctx.globalAlpha = (1 - age) * 0.8;
    ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#ff8a6a"; ctx.lineWidth = Math.max(0.6, (F.big[k] ? 1.6 : 0.9) * z);
    ctx.strokeRect(-d * s, -w * s, d * 2 * s, w * 2 * s);
    ctx.globalAlpha = (1 - age) * 0.7;
    uaImg(A.spress, 0, 0, z * (F.big[k] ? 1.1 : 0.6));
    uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_TETHER_MS = 380;   // 張り綱の玉の綱の光が消えるまで
const NE_SNAIL_MS = 240;    // ネオンの蝸牛がかじった光・分かれ道の筋が消えるまで
// 張り綱の玉: つないだ 2 か所のあいだに張った綱の光と、両端の結び目
function drawNeonTethers(now){
  const F = tetherfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < TETHER_FX; k++){
    const age = (now - F.at[k]) / NE_TETHER_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), x2 = toScreenX(F.x2[k]), y2 = toScreenY(F.y2[k]);
    const sag = (1 - Math.min(1, age * 3)) * 6 * z;   // 張る瞬間だけたるむ
    ctx.globalAlpha = (1 - age) * 0.85;
    ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#ff9a6a";
    ctx.lineWidth = Math.max(0.7, (F.big[k] ? 2.2 : 1.1) * z);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); ctx.stroke();
    const kn = F.big[k] ? A.tknotB : A.tknot;
    uaXf(x1, y1, 0); uaImg(kn, 0, 0, z * 0.6); uaEnd();
    uaXf(x2, y2, 0); uaImg(kn, 0, 0, z * 0.6); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_CAM_MS = 320;    // 霧の写真機のフラッシュの枠が消えるまで
const NE_SKIP_MS = 360;   // 灰岩の水切り石の跳ねた弧が消えるまで
// 霧の写真機: 写した四角い枠 (はじめは白くまぶしく、あとは青緑の枠が薄れる)
function drawNeonCams(now){
  const F = camfx, z = zoom;
  let on = false;
  for (let k = 0; k < CAM_FX; k++){
    const age = (now - F.at[k]) / NE_CAM_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const w = F.w[k] * z, d = CAM_D * z, big = F.big[k];
    uaXf(toScreenX(F.x[k]), toScreenY(F.y[k]), F.a[k]);
    if (age < 0.25){ ctx.globalAlpha = (1 - age * 4) * 0.35; ctx.fillStyle = "#ffffff"; ctx.fillRect(-d, -w, d * 2, w * 2); }
    ctx.globalAlpha = (1 - age) * 0.85;
    ctx.strokeStyle = big ? "#ffd84a" : "#8ff0dc"; ctx.lineWidth = Math.max(0.6, (big ? 1.8 : 1) * z);
    ctx.strokeRect(-d, -w, d * 2, w * 2);
    const c = Math.min(d, w) * 0.35;   // 四隅のかぎ
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-d, -w + c); ctx.lineTo(-d, -w); ctx.lineTo(-d + c, -w);
    ctx.moveTo(d, w - c); ctx.lineTo(d, w); ctx.lineTo(d - c, w);
    ctx.stroke();
    uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 灰岩の水切り石: 跳ねた弧 (星の外側へふくらむ) と、着いた所の石
function drawNeonSkips(now){
  const F = skipfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < SKIP_FX; k++){
    const age = (now - F.at[k]) / NE_SKIP_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const x1 = F.x1[k], y1 = F.y1[k], x2 = F.x2[k], y2 = F.y2[k], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, h = Math.hypot(mx, my) || 1, L = Math.hypot(x2 - x1, y2 - y1) * 0.35;
    const qx = toScreenX(mx + mx / h * L), qy = toScreenY(my + my / h * L), sp = Math.min(1, age * 4);
    ctx.globalAlpha = (1 - age) * 0.8;
    ctx.strokeStyle = F.big[k] ? "#ffd84a" : "#8ff0dc"; ctx.lineWidth = Math.max(0.6, (F.big[k] ? 1.4 : 0.8) * z);
    ctx.beginPath(); ctx.moveTo(toScreenX(x1), toScreenY(y1)); ctx.quadraticCurveTo(qx, qy, toScreenX(x1 + (x2 - x1) * sp), toScreenY(y1 + (y2 - y1) * sp)); ctx.stroke();
    ctx.globalAlpha = 1 - age;
    uaXf(toScreenX(x2), toScreenY(y2), 0); uaImg(F.big[k] ? A.skipB : A.skip, 0, 0, z * (0.5 + 0.4 * age)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_FUSE_MS = 260;    // 導火線の玉の火花が消えるまで
const NE_KNIGHT_MS = 300;  // 鉄の騎士駒の跳んだ弧が消えるまで
// 導火線の玉: まだ燃えていない導火線は暗い線、燃えた所は火花がはじけて消える
function drawNeonFuses(now){
  const Q = fuseQ, A = neArtGet(), z = zoom;
  let dim = false;
  for (let k = 0; k < FUSE_MAX; k++){   // 燃える前の導火線 (暗い縄)
    if (!Q.on[k]) continue;
    if (!dim){ dim = true; ctx.strokeStyle = "#5a3a1a"; ctx.lineWidth = Math.max(0.5, 0.8 * z); ctx.globalAlpha = 0.8; ctx.beginPath(); }
    ctx.moveTo(toScreenX(Q.px[k]), toScreenY(Q.py[k])); ctx.lineTo(toScreenX(Q.x[k]), toScreenY(Q.y[k]));
  }
  if (dim){ ctx.stroke(); ctx.globalAlpha = 1; }
  let on = false;
  for (let k = 0; k < FUSE_MAX; k++){   // 燃えた所の火花
    const age = (now - Q.lit[k]) / NE_FUSE_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    ctx.globalAlpha = 1 - age;
    uaXf(toScreenX(Q.x[k]), toScreenY(Q.y[k]), age * 3); uaImg(Q.kind[k] === 3 ? A.fspkB : A.fspk, 0, 0, z * (0.5 + 0.5 * age) * (Q.kind[k] === 3 ? 1.4 : 1)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_LOOM_MS = 340;   // 機織りの杼砲の織った糸が消えるまで
// 機織りの杼砲: 織った糸 (杼が横切ったあとに残る光の筋) と、横切る杼
function drawNeonLooms(now){
  const F = loomfx, A = neArtGet(), z = zoom;
  let on = false;
  for (let k = 0; k < LOOM_FX; k++){
    const age = (now - F.at[k]) / NE_LOOM_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    const sp = Math.min(1, age * 3), x1 = F.x1[k], y1 = F.y1[k], x2 = x1 + (F.x2[k] - x1) * sp, y2 = y1 + (F.y2[k] - y1) * sp, big = F.big[k];
    ctx.globalAlpha = (1 - age) * 0.85;
    ctx.strokeStyle = big ? "#ffd84a" : "#8ff0dc"; ctx.lineWidth = Math.max(0.6, (big ? 1.4 : 0.9) * z);
    ctx.beginPath(); ctx.moveTo(toScreenX(x1), toScreenY(y1)); ctx.lineTo(toScreenX(x2), toScreenY(y2)); ctx.stroke();
    if (sp < 1){
      uaXf(toScreenX(x2), toScreenY(y2), Math.atan2(F.y2[k] - y1, F.x2[k] - x1));
      uaImg(big ? A.loomB : A.loom, 0, 0, z * 0.7); uaEnd();
    }
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
// 鋼の独楽: 回っている独楽 (くるくる回り、少しふらつく)
function drawNeonTops(now){
  const Q = topQ, A = neArtGet(), z = zoom;
  if (!Q.n) return;
  for (let k = 0; k < TOP_MAX; k++){
    if (!Q.on[k]) continue;
    const big = Q.kind[k] === 3, sc = z * Q.r[k] / TOP_HIT * 0.55, w = Math.sin(now * 0.02 + k) * 0.6;
    uaXf(toScreenX(Q.x[k]) + w * z, toScreenY(Q.y[k]), now * 0.03 + k);
    uaImg(big ? A.topB : A.top, 0, 0, sc); uaEnd();
  }
}
const NE_SPRING_MS = 260;  // ぜんまいの玉の光が消えるまで
const NE_CHISEL_MS = 300;  // 鑿の石工の光の筋が消えるまで
// ぜんまいの玉: まだ爆ぜていない渦巻きは細い真鍮の線、爆ぜた所は光がはじけて消える
function drawNeonSprings(now){
  const Q = springQ, A = neArtGet(), z = zoom;
  let dim = false;
  for (let k = 0; k < SPRING_MAX; k++){   // 爆ぜる前の渦巻き
    if (!Q.on[k]) continue;
    if (!dim){ dim = true; ctx.strokeStyle = "#c99a45"; ctx.lineWidth = Math.max(0.5, 0.7 * z); ctx.globalAlpha = 0.7; ctx.beginPath(); }
    ctx.moveTo(toScreenX(Q.px[k]), toScreenY(Q.py[k])); ctx.lineTo(toScreenX(Q.x[k]), toScreenY(Q.y[k]));
  }
  if (dim){ ctx.stroke(); ctx.globalAlpha = 1; }
  let on = false;
  for (let k = 0; k < SPRING_MAX; k++){   // 爆ぜた所の光
    const age = (now - Q.lit[k]) / NE_SPRING_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; }
    ctx.globalAlpha = 1 - age;
    uaXf(toScreenX(Q.x[k]), toScreenY(Q.y[k]), age * 2); uaImg(Q.kind[k] === 3 ? A.sprB : A.spr, 0, 0, z * (0.5 + 0.5 * age) * (Q.kind[k] === 3 ? 1.4 : 1)); uaEnd();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
}
const NE_MORSE_MS = 420;   // 電信の打鍵砲の打った点と線が消えるまで
// 電信の打鍵砲: 打った点 (光る丸) と線 (光る太い線)
function drawNeonMorse(now){
  const F = morsefx, z = zoom;
  let on = false;
  for (let k = 0; k < MORSE_FX; k++){
    const age = (now - F.at[k]) / NE_MORSE_MS;
    if (age < 0 || age >= 1) continue;
    if (!on){ on = true; ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; }
    const big = F.big[k], x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]);
    ctx.globalAlpha = (1 - age) * 0.9;
    ctx.strokeStyle = big ? "#ffd84a" : "#8ff0dc";
    ctx.lineWidth = Math.max(1.2, MORSE_HIT * 1.3 * z);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(toScreenX(F.x2[k]) + 0.01, toScreenY(F.y2[k])); ctx.stroke();
  }
  if (on){ ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "butt"; }
}
// 鉄の熊手: 打ち込んだ爪 (かき寄せる向きへ向き、少しゆれる)
function drawNeonRakes(now){
  const Q = rakeQ, A = neArtGet(), z = zoom;
  if (!Q.n) return;
  for (let k = 0; k < RAKE_MAX; k++){
    if (!Q.on[k]) continue;
    const big = Q.kind[k] === 3, sc = z * Q.r[k] / RAKE_HIT * 0.5, w = Math.sin(now * 0.03 + k) * 0.08;
    uaXf(toScreenX(Q.x[k]), toScreenY(Q.y[k]), Math.atan2(Q.uy[k], Q.ux[k]) + w);
    uaImg(big ? A.rakeB : A.rake, 0, 0, sc); uaEnd();
  }
}
