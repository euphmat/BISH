"use strict";
/* =========================================================
   render/art-nature.js - 地表の素材 (氷・珊瑚・雪・腐葉土・果実) の武器と、耐圧コート (泥) をキャンバスに描く (ユーザーの指示で足した装備)

   きまりは render/art.js と同じ: 絵 (svg/equip-nature.js) は焼いておき、毎フレームは drawImage だけ。EQUIP_ART に足す
     draw(slot, S, now, c) = 機体に付く装備 / drawBot(now, b) = 随伴 (ワームボット)
     drawRays = 自機とサブ機の光線 / drawThrows = 飛んでいるブーメラン・雪玉と、砕けた雪 (どれも render/draw.js の drawEquipWorld から)
     drawFrostCell = 凍ったブロックの霜 (render/blocks.js から) / drawCoat = 耐圧コート (機体の上に重ねる)
   ========================================================= */

Object.assign(EQUIP_ART, {
  /* フロストレイ: 機首の氷の結晶。撃つと口元が光り、まわりに冷気の輪。光線そのものは drawRays */
  ray_ice: {
    body: svgBake("equip/ray_ice", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (横の結晶 → 三つ又の槍 → 氷の冠。render/art.js の tierArt)
    flash: svgBake("fx/ice_flash", 4),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 0.4 * S, t = awakeTier(EQUIPS.ray_ice);
      uaImg(t ? tierArt(this.tb, t, "equip/ray_ice", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + RAY_ICE_TIP) * S - kick, 0, S * (0.6 + 0.5 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* コーラルブーメラン: 翼の受け台。次を投げる前にブーメランが台に育って (大きくなって) 出てくる */
  boom_coral: {
    up: svgBake("equip/boom_mount", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/boom_mount", 4.5, { lo: true }, "l"),
    rang: svgBake("equip/coral_rang", 9),
    tr: [null, null, null, null],   // 覚醒の段ごとのブーメラン (三つ又 → 十字の二重 → 円月輪)
    rangArt(){ const t = awakeTier(EQUIPS.boom_coral); return t ? tierArt(this.tr, t, "equip/coral_rang", 9) : this.rang; },
    draw(slot, S, now, c){
      const g = c.guns.wing, x = slot.x * S, y = RANG_ROOT_Y * S, k = 0.82 * S;
      uaImg(this.up, x, -y, k);
      uaImg(this.lo, x, y, k);
      const q = k * clamp(g.hitT * 1.25, 0, 1), rx = x + RANG_X * k;
      if (q > 0.05 * k){
        const R = this.rangArt();
        uaImg(R, rx, -y, q);
        uaImg(R, rx, y, q);
      }
    },
  },
  /* スノーボール: 両翼の発射筒 (スノードーム付き)。撃つと反動と、口元の雪煙 */
  gun_snow: {
    up: svgBake("equip/gun_snow_one", 4.5, { lo: false }, "u"),
    lo: svgBake("equip/gun_snow_one", 4.5, { lo: true }, "l"),
    flash: svgBake("fx/snow_flash", 4),
    ball: svgBake("fx/snow_ball", 6),
    burst: svgBake("fx/snow_burst", 4),
    tu: [null, null, null, null], tl: [null, null, null, null], tball: [null, null, null, null],   // 覚醒の段ごと (2 つのドーム → 雪だるま → 吹雪の大砲 / 雪玉)
    ballArt(){ const t = awakeTier(EQUIPS.gun_snow); return t ? tierArt(this.tball, t, "fx/snow_ball", 6) : this.ball; },
    draw(slot, S, now, c){
      const g = c.guns.wing, kick = g.flash * g.flash * 1.1 * S, x = slot.x * S - kick, y = GUN_SNOW_ROOT_Y * S, t = awakeTier(EQUIPS.gun_snow);
      uaImg(t ? tierArt(this.tu, t, "equip/gun_snow_one", 4.5, { lo: false }, "u") : this.up, x, -y, S);
      ctx.save(); ctx.translate(0, y); ctx.scale(1, -1); uaImg(t ? tierArt(this.tl, t, "equip/gun_snow_one", 4.5, { lo: true }, "l") : this.lo, x, 0, S); ctx.restore();
      if (g.flash > 0.05){
        ctx.globalAlpha = g.flash;
        const fx = x + (GUN_SNOW_TIP + 0.6) * S, k = S * (0.6 + 0.5 * g.flash);
        uaImg(this.flash, fx, -y, k); uaImg(this.flash, fx, y, k);
        ctx.globalAlpha = 1;
      }
    },
  },
  /* ワームボット: 体の並び (b.wx・b.wy) に沿って、しっぽ → 節 → 頭の順に置く。節はそれぞれ前の節の方を向き、先ほど太い。
     もぐっている間 (b.dig) は、ふくらみが頭からしっぽへ伝わる (ぜん動) */
  bot_worm: {
    head: svgBake("equip/worm_head", 7),
    seg: svgBake("equip/worm_seg", 7),
    belt: svgBake("equip/worm_saddle", 7),
    tail: svgBake("equip/worm_tail", 7),
    // 覚醒の段ごと [頭, 節, 帯, しっぽ] (大あご → 鎧の板 → 竜)
    tiers: [null, [null, null, null, null], [null, null, null, null], [null, null, null, null]],
    part(t, j){
      if (!t) return j === 0 ? this.head : j === 1 ? this.seg : j === 2 ? this.belt : this.tail;
      const L = this.tiers[t];
      return L[j] || (L[j] = svgBake(WORM_PARTS[j] + AWK_SUFFIX[t], 7));
    },
    drawBot(now, b){
      if (!b.active || !b.worm) return;
      const S = shipPx(), X = b.wx, Y = b.wy, n = b.wn, t = awakeTier(EQUIPS.bot_worm);
      const hx = toScreenX(X[0]), hy = toScreenY(Y[0]), m = 130 * S;
      if (hx < -m || hy < -m || hx > CW + m || hy > CH + m) return;
      for (let k = n + 1; k >= 0; k--){
        const x = toScreenX(X[k]), y = toScreenY(Y[k]), p = k ? k - 1 : 0, q = k ? k : 1;
        const a = Math.atan2(Y[p] - Y[q], X[p] - X[q]), sw = 1 + (0.06 + 0.12 * b.dig) * Math.sin(b.wph * 1.4 - k * 0.9);
        if (!k){ uaXf(x, y, a, 1, Math.cos(a) < 0 ? -1 : 1); uaImg(this.part(t, 0), 0, 0, S * 1.05); continue; }   // 左を向いても、ランプは上
        const thin = 1 - 0.35 * k / (n + 1);   // しっぽほど細い
        uaXf(x, y, a, 1, sw);
        if (k > n) uaImg(this.part(t, 3), 0, 0, S * 1.15 * Math.max(0.7, thin));
        else uaImg(this.part(t, k === 2 || k === 3 ? 2 : 1), 0, 0, S * thin);
      }
      uaEnd();
    },
  },
  /* フルーツボム: 土爆弾と同じ台に果実のボムが 2 つ。種 (seed) とはじけ方 (burst / seedBurst) は drawBombs が描く */
  bomb_fruit: {
    key: "bomb_fruit", ballName: "equip/fruit_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (葉の冠 → ぶどうの房 → 黄金の実)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/fruit_ball", 5),
    burst: svgBake("fx/fruit_burst", 3),
    seed: svgBake("equip/fruit_seed", 6),
    seedBurst: svgBake("fx/seed_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
});
const WORM_PARTS = ["equip/worm_head", "equip/worm_seg", "equip/worm_saddle", "equip/worm_tail"];
// render/art.js が先に作った番号の並びに、ここで足した分を入れる
for (const k of BOMB_KEYS) BOMB_ART[EQUIPS[k].bombI] = EQUIP_ART[k];
for (const k of GUN_KEYS) GUN_ART[EQUIPS[k].shotI] = EQUIP_ART[k];

/* ---------- 光線 (フロストレイ) ----------
   銃口から届いた所まで、3 本の線 (広い冷気・明るい帯・白い芯) を重ね、光線の上を雪の結晶が流れる。貫いた所に氷のかけら */
let rayArt = null;
function drawRays(now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s], g = c.guns.nose, age = (now - g.rayAt) / RAY_MS;
    if (age < 0 || age >= 1 || !c.active()) continue;
    const e = EQUIPS.ray_ice, o = gunMuzzle(c, e.muzzles[0]), x0 = toScreenX(o.x), y0 = toScreenY(o.y), x1 = toScreenX(g.rayX), y1 = toScreenY(g.rayY);
    if (Math.max(x0, x1) < -60 || Math.max(y0, y1) < -60 || Math.min(x0, x1) > CW + 60 || Math.min(y0, y1) > CH + 60) continue;
    if (!rayArt) rayArt = { flake: svgBake("fx/ice_flake", 5), hit: svgBake("fx/ice_hit", 4) };
    const z = Math.max(zoom, SHIP_MIN_ZOOM), fade = 1 - age * age, w = (1.1 - 0.5 * age) * z * (1 + 0.08 * Math.sin(now / 18));
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = "rgba(70,180,255,.28)"; ctx.lineWidth = 13 * w; ctx.stroke();
    ctx.strokeStyle = "rgba(140,230,255,.6)"; ctx.lineWidth = 6 * w; ctx.stroke();
    ctx.strokeStyle = "#f4fdff"; ctx.lineWidth = 2.2 * w; ctx.stroke();
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.min(9, Math.ceil(len / (22 * z)));
    for (let k = 0; k < n; k++){   // 雪の結晶が光線を流れる (らせんに揺れる)
      const t = (k / n + now / 620) % 1, a = now / 150 + k * 2.1, off = Math.sin(a) * 4.2 * z;
      const nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
      uaXf(x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off, a * 0.6);
      uaImg(rayArt.flake, 0, 0, z * (0.34 + 0.2 * Math.abs(Math.cos(a))));
    }
    for (let k = 0; k < g.rayN; k++){
      uaXf(toScreenX(g.markX[k]), toScreenY(g.markY[k]), k * 1.9 + s);
      uaImg(rayArt.hit, 0, 0, z * (0.55 + 0.75 * age) * (k ? 0.8 : 1));
    }
    uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
  }
}

/* ---------- 凍ったブロックの霜 (render/blocks.js から。画面の px の四角に) ---------- */
let frostArt = null;
function drawFrostCell(i, x, y, w, h){
  if (!frostArt) frostArt = svgBake("fx/frost", 4);
  if (!frostArt.ready) return;
  const k = FROZEN[i] - 1, t = frost.left[k];
  ctx.globalAlpha = Math.min(1, t / 0.8) * 0.92;   // 溶けるときは薄くなる
  ctx.drawImage(frostArt.lv[0], x, y, w, h);
  ctx.globalAlpha = 1;
}

/* ---------- ブーメランと雪玉 (game/throw.js) ---------- */
function drawThrows(now){
  const T = rang, B = snowB, z = zoom, S = shipPx(), m = 60;
  // 砕けた雪
  const A = EQUIP_ART.gun_snow;
  if (now - B.puffAt[(B.puffHead + SNOW_PUFF_MAX - 1) % SNOW_PUFF_MAX] < SNOW_PUFF_MS){
    for (let k = 0; k < SNOW_PUFF_MAX; k++){
      const age = (now - B.puffAt[k]) / SNOW_PUFF_MS;
      if (age < 0 || age >= 1) continue;
      const x = toScreenX(B.puffX[k]), y = toScreenY(B.puffY[k]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      ctx.globalAlpha = 1 - age * age;
      uaXf(x, y, k * 1.3 + age * 0.4);
      uaImg(A.burst, 0, 0, z * B.puffR[k] / 16 * (0.5 + 0.8 * (1 - (1 - age) * (1 - age))));
    }
    ctx.globalAlpha = 1;
  }
  const BA = B.n ? A.ballArt() : null;   // 雪玉は覚醒の段の絵
  if (B.n) for (let i = 0; i < SNOWB_MAX; i++){
    if (!B.st[i]) continue;
    const x = toScreenX(B.x[i]), y = toScreenY(B.y[i]), q = Math.max(z, SHIP_MIN_ZOOM * 0.8) * B.r[i] / 10;
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const shake = B.left[i] < 0.5 ? 1 + 0.06 * Math.sin(now / 22) : 1;   // もうすぐ砕ける
    uaXf(x, y, B.rot[i]);
    uaImg(BA, 0, 0, q * shake);
  }
  if (T.n){
    const R = EQUIP_ART.boom_coral.rangArt();   // 覚醒の段の絵 (分裂した小さなブーメランも同じ絵)
    for (let i = 0; i < RANG_MAX; i++){
      if (!T.st[i]) continue;
      const x = toScreenX(T.x[i]), y = toScreenY(T.y[i]), q = S * 0.82 * T.k[i];
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      if (!state.fxLow) for (let h = 2; h > 0; h--){   // 残像 (少し前の角度)
        ctx.globalAlpha = 0.3 / h;
        uaXf(x, y, T.spin[i] - h * 0.55 * T.side[i]); uaImg(R, 0, 0, q);
      }
      ctx.globalAlpha = 1;
      uaXf(x, y, T.spin[i]); uaImg(R, 0, 0, q);
    }
  }
  uaEnd();
}

/* ---------- 耐圧コート (機体の絵のすぐ上に重ねる。機体の座標系が uaXf で置かれている前提) ---------- */
const coatArt = [null, null, null, null];
function drawCoat(S){
  const k = coatStage();
  if (!k) return;
  uaImg(coatArt[k] || (coatArt[k] = svgBake("ship/coat", 4.5, { k }, "k" + k)), 0, 0, S);
}
