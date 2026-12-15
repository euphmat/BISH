"use strict";
/* =========================================================
   render/sword.js - 秘宝 (激レア武器) と激レア鉱石・レアな雲を描く (働きは game/sword.js・絵は js/svg/sword.js)

   drawOres(now)   激レア鉱石とレアな雲: ブロックの上に 32x32 の鉱石の絵 (ore/<キー>) を重ね、秘宝の色で光らせる。
                   ブロックの区画の作り置き (render/chunks.js) には焼かない (120 個しかないので毎フレーム一覧をなめて、画面の中だけ描く)。
                   掘り出した面 (空気に面している) ははっきり、まだ埋まっている鉱石は うっすら見えて光が漏れる (掘る目印)
   drawSwords(now) 機体のそばの秘宝 (構え pose ごとに 狙う・掲げる・振る・突く・回す・振り子・投げる)・飛ぶもの・残るもの・予兆・攻撃の跡
   どれも焼いた絵を drawImage するか、線や円を引くだけ。毎フレーム配列もオブジェクトも作らない
   ========================================================= */

const swOreArt = new Array(SWORD_N).fill(null);    // 鉱石の絵 (はじめて画面に出たときに焼く)
const swWeapArt = Array.from({ length: SWORD_N }, () => [null, null, null, null]);   // 秘宝の絵 (進化の段ごと。はじめてその段で出たときに焼く)
const swMountArt = [null, null, null, null];        // 機体のそばの台座の光 (進化の段ごと)
const swOreA = i => swOreArt[i] || (swOreArt[i] = svgBake("ore/" + SWORD_KEYS[i], 3));
const swWeapA = (i, t) => swWeapArt[i][t] || (swWeapArt[i][t] = svgBake("sword/" + SWORD_KEYS[i] + AWK_SUFFIX[t], 3));
const swMountA = t => swMountArt[t] || (swMountArt[t] = svgBake("fx/sw_mount", 3, { t }, "t" + t));
// 秘宝の絵の大きさ (長い絵は縮め、小さな絵は そのまま。機体の 1 単位 = shipPx)
const SW_ART_K = new Float32Array(SWORD_N);
SWORD_KEYS.forEach((k, i) => { const vb = SVG_ASSETS["sword/" + k] ? SVG_ASSETS["sword/" + k].vb : [0, 0, 40, 40]; SW_ART_K[i] = Math.min(1, 46 / Math.max(vb[2], vb[3])); });
const SW_RAINBOW = ["#ff5a6a", "#ffa04a", "#ffe45a", "#6ae07a", "#5ac8ff", "#7a7aff", "#c46aff", "#ffffff"];
const swEase = t => 1 - (1 - t) * (1 - t);
const SW_TAU = Math.PI * 2;

/* ---------- 激レア鉱石・レアな雲 ---------- */
function drawOres(now){
  const cells = ORE_CELLS, n = cells.length;
  if (!n) return;
  const cp = BS * zoom, m = cp * 2;
  for (let q = 0; q < n; q++){
    const i = cells[q], si = oreAt(i);
    if (si < 0) continue;
    const gx = i % D, gy = (i / D) | 0, x0 = toScreenX(g2w(gx)), y0 = toScreenY(g2w(gy));
    if (x0 < -m || y0 < -m || x0 > CW + m || y0 > CH + m) continue;
    const s = SWORD_LIST[si], open = LIGHT[i] === 1 || s.tier === 0, tw = 0.7 + 0.3 * Math.sin(now / 480 + q * 1.7);
    // 光 (埋まっていても漏れる。深いほど強く)
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (open ? 0.75 : 0.5) * tw;
    const gs = cp * (open ? 3 + s.tier * 0.3 : 2.4);
    ctx.drawImage(glowSpr(s.col[3]), x0 + cp / 2 - gs / 2, y0 + cp / 2 - gs / 2, gs, gs);
    ctx.globalCompositeOperation = "source-over";
    if (cp < 4){ ctx.globalAlpha = 1; continue; }   // (引きすぎ: 光だけ)
    ctx.globalAlpha = open ? 1 : 0.62;
    uaXf(x0, y0, 0); uaImg(swOreA(si), 0, 0, cp / 32); uaEnd();
    // きらめき (掘り出した鉱石だけ。ときどき角に光が走る)
    if (open && cp >= 10){
      const ph = (now / 1700 + q * 0.37) % 1;
      if (ph < 0.18){
        const f = Math.sin(ph / 0.18 * Math.PI), sx = x0 + cp * (0.25 + 0.5 * ((q * 7) % 5) / 4), sy = y0 + cp * (0.2 + 0.6 * ((q * 3) % 4) / 3), r = cp * 0.28 * f;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = f;
        ctx.strokeStyle = s.col[0]; ctx.lineWidth = Math.max(1, cp * 0.05);
        ctx.beginPath(); ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy); ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r); ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
      }
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------- 秘宝 ---------- */
// 線を引く (光らせるなら lighter)
function swLine(x0, y0, x1, y1, col, w){
  ctx.strokeStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
function swRing(x, y, r, col, w, a0, a1){
  if (r <= 0) return;
  ctx.strokeStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.arc(x, y, r, a0 === undefined ? 0 : a0, a1 === undefined ? SW_TAU : a1); ctx.stroke();
}
function swDisc(x, y, r, col){
  if (r <= 0) return;
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, SW_TAU); ctx.fill();
}
function swGlow(x, y, r, rgb, a){
  if (r <= 0) return;
  ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a;
  ctx.drawImage(glowSpr(rgb), x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = "source-over";
}
// 秘宝の絵を (x, y) に向き a で (k = 大きさの倍率・ev = 進化の段。省くといまの段)
function swArt(si, x, y, a, k, ev){
  if (ev === undefined) ev = swordTier(SWORD_KEYS[si]);
  uaXf(x, y, a); uaImg(swWeapA(si, ev), 0, 0, shipPx() * SW_ART_K[si] * k); uaEnd();
}
/* 機体のそばに浮かぶ秘宝の足もとの台座 (ユーザーの指示: 付けたときの見た目を良く)。
   秘宝の色の光の上に、回る魔法陣 (fx/sw_mount。進化の段で 刻印 → 二重の輪 → 天輪 と豪華に)。段 3 は光の粒が 2 つ回る。
   「演出を控えめにする」では光だけ */
function drawSwordMount(s, ev, x, y, S, now, id, c){
  const R = (9 + ev * 1.6) * S, pulse = 0.75 + 0.25 * Math.sin(now / 520 + id);
  swGlow(x, y, R * 1.7, s.col[3], (0.32 + ev * 0.08) * pulse);
  if (state.fxLow || R < 3) return;
  ctx.globalAlpha = 0.55 + ev * 0.1;
  uaXf(x, y, now / (2600 - ev * 300) * (id % 2 ? -1 : 1)); uaImg(swMountA(ev), 0, 0, R / 20); uaEnd();
  ctx.globalAlpha = 1;
  if (ev >= 3) for (let q = 0; q < 2; q++){   // 天輪: 光の粒が回る
    const ang = now / 700 + q * Math.PI + id, px = x + Math.cos(ang) * R * 1.15, py = y + Math.sin(ang) * R * 0.5;
    swGlow(px, py, R * 0.42, s.col[3], 0.9);
  }
}

// 手ごとの位置 (機体の座標。+x が機首。枠 0 = 左 / 1 = 右 / 2 = 後ろ): ふだん浮かぶ所 [x, y, 向き] / 攻撃するときの根もと [x, y]
const SW_IDLE = [[-5, -16, -0.9], [-5, 16, 0.9], [-17, 0, Math.PI]];
const SW_FIGHT = [[1, -6], [1, 6], [-5, 0]];
// 機体のそばの秘宝 (構えごと)。id = 手 (船の番号 × SW_SLOTS + 枠)
function drawSwordHeld(id, c, now){
  const si = SWORD_ON[id], s = SWORD_LIST[si], b = c.body, S = shipPx(), j = id % SW_SLOTS, ev = swordTier(s.key);
  const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  const fight = now - swAt[id] < 1600 && !c.docked();
  const o = fight ? SW_FIGHT[j] : SW_IDLE[j];
  const sx = toScreenX(b.x) + (ca * o[0] - sa * o[1]) * S, sy = toScreenY(b.y) + (sa * o[0] + ca * o[1]) * S;
  if (sx < -240 || sy < -240 || sx > CW + 240 || sy > CH + 240) return;
  if (swHide[id] > now) return;   // 投げて手から離れている
  const t = (now - swAt[id]) / SWING_MS, a0 = swA[id], side = swSide[id];
  let x, y, a, k = 0.9;
  if (!fight){   // ふだん: 機体のまわりの決まった所に浮かぶ (ゆっくり上下。足もとに秘宝の台座の光: 進化の段で豪華に)
    const bob = Math.sin(now / 650 + id) * 1.2 * S;
    x = sx - sa * bob; y = sy + ca * bob;
    a = b.angle + o[2] + Math.sin(now / 900 + id) * 0.08; k = 0.75;
    drawSwordMount(s, ev, x, y, S, now, id, c);
  } else {
    const e = t >= 0 && t < 1 ? swEase(t) : 1, pulse = t >= 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
    switch (s.pose){
      case "aim": {   // 狙う: 機体の前に構え、撃つと少し引く
        const d = (9 - pulse * 3) * S;
        x = sx + Math.cos(a0) * d; y = sy + Math.sin(a0) * d; a = a0;
        break;
      }
      case "thrust": {   // 突く: 前へ伸びて戻る
        const d = (5 + pulse * 10) * S;
        x = sx + Math.cos(a0) * d; y = sy + Math.sin(a0) * d; a = a0;
        break;
      }
      case "raise": {   // 掲げる: 機体の上 (外の側) に立て、使うと光って揺れる
        const ux = swUpX(b.x, b.y), uy = swUpY(b.x, b.y), d = (14 + pulse * 3) * S;
        x = sx + ux * d; y = sy + uy * d; a = Math.atan2(uy, ux) + Math.sin(now / 160) * 0.12 * pulse; k = 0.9 + pulse * 0.2;
        if (pulse > 0) swGlow(x, y, 16 * S * k, s.col[3], pulse * 0.8);
        break;
      }
      case "swing": {   // 振る: 機体を中心に弧を描く
        const arc = s.arc || 1, aa = a0 + side * (-arc + 2 * arc * e);
        x = sx + Math.cos(aa) * 4 * S; y = sy + Math.sin(aa) * 4 * S; a = aa;
        break;
      }
      case "spin": {   // 回す: ぐるりと一回り
        const aa = a0 + side * SW_TAU * e;
        x = sx + Math.cos(aa) * 4 * S; y = sy + Math.sin(aa) * 4 * S; a = aa;
        break;
      }
      case "pendulum": {   // 振り子: 機体から鎖で下げた刃が往復する (向きは game/sword.js が攻撃ごとに動かす)
        const d = s.reach * zoom * 0.85;
        x = sx + Math.cos(a0) * d; y = sy + Math.sin(a0) * d;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash(SW_DASH); swLine(sx, sy, x, y, s.col[2], Math.max(1.5, 2.2 * S)); ctx.setLineDash(SW_NODASH);
        swLine(sx, sy, x, y, s.col[1], Math.max(0.8, 0.9 * S));
        ctx.globalAlpha = 1;
        swGlow(x, y, s.reach * zoom * 0.5, s.col[3], 0.5);
        a = a0 + Math.PI / 2; x -= Math.cos(a0) * 4 * S; y -= Math.sin(a0) * 4 * S;
        swArt(si, x, y, a0, 1, ev);
        return;
      }
      default: {   // throw: 投げる前の構え (手元に戻ってきた)
        const d = 8 * S;
        x = sx + Math.cos(a0) * d; y = sy + Math.sin(a0) * d; a = a0 + (1 - e) * side * 0.8;
      }
    }
    // 光の大砲: 溜めている間、砲口に光が集まる
    if (s.key === "cannon"){
      const ct = (now - swChargeAt[id]) / s.charge;
      if (ct >= 0 && ct < 1){
        const tx = x + Math.cos(a) * 24 * S, ty = y + Math.sin(a) * 24 * S;
        swGlow(tx, ty, (6 + ct * 22) * S, s.col[3], 0.5 + ct * 0.5);
        ctx.globalAlpha = 0.35 * ct; ctx.lineCap = "round";
        swLine(tx, ty, tx + Math.cos(a) * s.len * BS * zoom, ty + Math.sin(a) * s.len * BS * zoom, s.col[1], 1 + ct * 2);
        ctx.globalAlpha = 1; ctx.lineCap = "butt";
      }
    }
  }
  swArt(si, x, y, a, k, ev);
}
const SW_DASH = [3, 2], SW_NODASH = [];

// 攻撃の跡・予兆など 見た目だけのもの (swFx)
function drawSwordFx(now){
  const F = swFx, z = zoom;
  if (now - F.last >= SW_FX_MS) return;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let k = 0; k < SW_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const s = SWORD_LIST[F.si[k]], x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), r = F.r[k] * z, a = F.a[k], f = 1 - age;
    if (x < -600 || y < -600 || x > CW + 600 || y > CH + 600) continue;
    ctx.globalAlpha = f;
    switch (F.typ[k]){
      case SWFX.arc: {   // 振った弧 (大きな三日月)
        const half = F.h[k] || 1, sd = F.side[k], a0 = a - half * sd, sweep = half * 2 * swEase(Math.min(1, age * 2.2));
        const lo = sd > 0 ? a0 : a0 - sweep, hi = sd > 0 ? a0 + sweep : a0;
        swRing(x, y, r * 0.9, s.col[2], (9 * f + 2) * z * 0.25 + 2, lo, hi);
        swRing(x, y, r * 0.9, s.col[1], (6 * f + 1) * z * 0.25 + 1.5, lo, hi);
        ctx.globalCompositeOperation = "lighter";
        swRing(x, y, r * 0.86, s.col[0], (2 * f) * z * 0.25 + 1, lo + (hi - lo) * 0.2, hi);
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.thrust: {   // 突いた線
        const ca = Math.cos(a), sa = Math.sin(a), d0 = r * 0.15, d1 = r * (0.55 + 0.45 * swEase(Math.min(1, age * 2)));
        swLine(x + ca * d0, y + sa * d0, x + ca * d1, y + sa * d1, s.col[1], 5 * f * z * 0.25 + 1.5);
        ctx.globalCompositeOperation = "lighter";
        swLine(x + ca * d0, y + sa * d0, x + ca * d1, y + sa * d1, s.col[0], 2 * f * z * 0.25 + 0.8);
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.ring:   // 弾けた輪
        swRing(x, y, r * (0.3 + 0.8 * swEase(age)), s.col[1], 4 * f * z * 0.25 + 1);
        swGlow(x, y, r * (0.6 + age), s.col[3], f * 0.8);
        break;
      case SWFX.bolt: {   // 雷 (ぎざぎざ)
        const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), dx = x1 - x, dy = y1 - y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        for (let pass = 0; pass < 2; pass++){
          ctx.strokeStyle = pass ? s.col[0] : s.col[1]; ctx.lineWidth = pass ? 1 + z * 0.15 : 3 + z * 0.4;
          if (pass) ctx.globalCompositeOperation = "lighter";
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let q = 1; q < 6; q++){ const o = Math.sin(F.at[k] * 0.017 + q * 2.3 + ((now / 40) | 0)) * len * 0.12; ctx.lineTo(x + dx * q / 6 + nx * o, y + dy * q / 6 + ny * o); }
          ctx.lineTo(x1, y1); ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        swGlow(x1, y1, BS * z * 1.2, s.col[3], f);
        break;
      }
      case SWFX.glow:   // 小さく光って消える
        swGlow(x, y, r * (1 + age), s.col[3], f);
        break;
      case SWFX.beam: {   // 極太の光線
        const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), w = r * 2 * (age < 0.15 ? age / 0.15 : f);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.5 * f; swLine(x, y, x1, y1, s.col[1], w * 1.6);
        ctx.globalAlpha = f; swLine(x, y, x1, y1, s.col[0], w * 0.6);
        ctx.globalCompositeOperation = "source-over";
        swGlow(x, y, w * 1.6, s.col[3], f);
        break;
      }
      case SWFX.spike: {   // 生えるとげ (結晶) / 小さな爆ぜ
        const h = r * 1.4 * Math.min(1, age * 4), ux = swUpX(F.x[k], F.y[k]), uy = swUpY(F.x[k], F.y[k]);
        for (let q = -1; q <= 1; q++){
          const ang = Math.atan2(uy, ux) + q * 0.5, l = h * (q ? 0.7 : 1);
          ctx.fillStyle = q ? s.col[1] : s.col[0];
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(ang + 1.57) * r * 0.18, y + Math.sin(ang + 1.57) * r * 0.18);
          ctx.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l);
          ctx.lineTo(x + Math.cos(ang - 1.57) * r * 0.18, y + Math.sin(ang - 1.57) * r * 0.18);
          ctx.fill();
        }
        swGlow(x, y, r * 1.2, s.col[3], f * 0.7);
        break;
      }
      case SWFX.ore: {   // 鉱石が砕けた・秘宝を拾った: 光の柱と輪
        swGlow(x, y, r * (1.2 + age * 1.6), s.col[3], f);
        swRing(x, y, r * (0.4 + age * 1.2), s.col[0], 3 * f + 0.5);
        ctx.globalCompositeOperation = "lighter";
        for (let q = 0; q < 6; q++){
          const ang = q * SW_TAU / 6 + now / 900, l = r * (0.6 + age * 1.4);
          swLine(x + Math.cos(ang) * l * 0.3, y + Math.sin(ang) * l * 0.3, x + Math.cos(ang) * l, y + Math.sin(ang) * l, s.col[1], 2 * f + 0.5);
        }
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.wave: {   // 広がる波 (扇の帯)
        const half = F.h[k] || Math.PI;
        swRing(x, y, r * (0.85 + 0.15 * age), s.col[1], 5 * f + 1, a - half, a + half);
        ctx.globalCompositeOperation = "lighter";
        swRing(x, y, r * (0.8 + 0.15 * age), s.col[0], 2 * f + 0.5, a - half * 0.8, a + half * 0.8);
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.whip: {   // しなる鞭 (2 次ベジェ) と先の閃き
        const cx = toScreenX(F.x1[k]), cy = toScreenY(F.y1[k]), tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r;
        ctx.strokeStyle = s.col[2]; ctx.lineWidth = 4 * f + 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
        ctx.strokeStyle = s.col[1]; ctx.lineWidth = 2 * f + 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
        for (let q = 1; q < 6; q++){   // とげ
          const tt = q / 6, u = 1 - tt, px = u * u * x + 2 * u * tt * cx + tt * tt * tx, py = u * u * y + 2 * u * tt * cy + tt * tt * ty;
          swDisc(px, py, 1.5 + f * 1.5, s.col[0]);
        }
        swGlow(tx, ty, r * 0.4, s.col[3], f);
        break;
      }
      case SWFX.sky: {   // 空から落ちる雷 (星の外から)
        const ux = swUpX(F.x[k], F.y[k]), uy = swUpY(F.x[k], F.y[k]), h = BS * 7 * z, top = age < 0.3 ? 1 : f;
        ctx.globalAlpha = top;
        for (let pass = 0; pass < 2; pass++){
          ctx.strokeStyle = pass ? "#ffffff" : s.col[1]; ctx.lineWidth = pass ? 1.2 + z * 0.12 : 4 + z * 0.5;
          if (pass) ctx.globalCompositeOperation = "lighter";
          ctx.beginPath(); ctx.moveTo(x + ux * h, y + uy * h);
          for (let q = 1; q < 6; q++){ const o = Math.sin(F.at[k] * 0.021 + q * 2.9) * BS * z * 0.7, d = h * (1 - q / 6); ctx.lineTo(x + ux * d - uy * o, y + uy * d + ux * o); }
          ctx.lineTo(x, y); ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        swGlow(x, y, r * 1.8, s.col[3], f);
        break;
      }
      case SWFX.cone: {   // 吹雪の扇
        const half = F.h[k] || 0.5;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.35 * f;
        ctx.fillStyle = s.col[1];
        ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r * (0.5 + 0.5 * swEase(age)), a - half, a + half); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = f;
        for (let q = 0; q < 9; q++){
          const ang = a + ((q * 0.37 + age * 0.5) % 1 - 0.5) * 2 * half, d = r * ((q * 0.29 + age * 1.3) % 1);
          swDisc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 1 + z * 0.12, s.col[0]);
        }
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.splash: {   // 水しぶき・綿のはじけ・酸のはね
        for (let q = 0; q < 7; q++){
          const ang = q * 0.9 + F.at[k] * 0.003, d = r * (0.3 + 0.9 * swEase(age));
          swDisc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, (2.6 - age * 2) * z * 0.25 + 1, q % 2 ? s.col[0] : s.col[1]);
        }
        swGlow(x, y, r, s.col[3], f * 0.6);
        break;
      }
      case SWFX.shard: {   // 砕けたかけら (星屑・雹)
        ctx.globalCompositeOperation = "lighter";
        for (let q = 0; q < 6; q++){
          const ang = q * SW_TAU / 6 + F.at[k] * 0.002, d0 = r * 0.2 * (1 + age), d1 = r * (0.5 + age);
          swLine(x + Math.cos(ang) * d0, y + Math.sin(ang) * d0, x + Math.cos(ang) * d1, y + Math.sin(ang) * d1, s.col[0], 1.5 * f + 0.5);
        }
        ctx.globalCompositeOperation = "source-over";
        swGlow(x, y, r * 0.8, s.col[3], f);
        break;
      }
      case SWFX.row: {   // 押し潰す横一列 (盾の面)
        const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), ca = Math.cos(a), sa = Math.sin(a), o = BS * z * 0.35 * age;
        swLine(x + ca * o, y + sa * o, x1 + ca * o, y1 + sa * o, s.col[2], 6 * f * z * 0.25 + 2);
        ctx.globalCompositeOperation = "lighter";
        swLine(x + ca * o, y + sa * o, x1 + ca * o, y1 + sa * o, s.col[0], 2.5 * f * z * 0.25 + 1);
        ctx.globalCompositeOperation = "source-over";
        break;
      }
      case SWFX.slam: {   // たたきつけ・隕石の衝撃 (輪と土煙)
        swRing(x, y, r * (0.4 + 1.1 * swEase(age)), s.col[1], 6 * f + 1);
        swRing(x, y, r * (0.2 + 0.8 * swEase(age)), s.col[0], 2 * f + 0.5);
        swGlow(x, y, r * (1 + age), s.col[3], f);
        for (let q = 0; q < 8; q++){
          const ang = q * SW_TAU / 8 + F.at[k] * 0.001, d = r * (0.5 + 1.2 * swEase(age));
          swDisc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, (3 * f + 1) * z * 0.2 + 0.8, s.col[2]);
        }
        break;
      }
    }
  }
  ctx.globalAlpha = 1; ctx.lineCap = "butt"; ctx.lineJoin = "miter";
}

// 飛ぶもの (swShots)。秘宝ごとの姿
function drawSwordShots(now){
  const T = swShots, z = zoom, S = shipPx();
  if (!T.n) return;
  ctx.lineCap = "round";
  for (let k = 0; k < SW_SHOT_MAX; k++){
    if (!T.live[k]) continue;
    const si = T.si[k], s = SWORD_LIST[si], x = toScreenX(T.x[k]), y = toScreenY(T.y[k]);
    if (x < -200 || y < -200 || x > CW + 200 || y > CH + 200) continue;
    const vx = T.vx[k], vy = T.vy[k], v = Math.hypot(vx, vy), a = v > 1 ? Math.atan2(vy, vx) : T.a[k], ca = Math.cos(a), sa = Math.sin(a);
    const r = T.r[k] * z, tl = Math.min(v * 0.05, BS * 2.4) * z;   // 尾の長さ
    switch (s.key){
      // ----- 秘宝の絵がそのまま飛ぶもの -----
      case "icespear": case "anchor": case "flask": case "narwhal":
        if (tl > 1){ ctx.globalAlpha = 0.5; swLine(x - ca * tl * 1.5, y - sa * tl * 1.5, x, y, s.col[1], r * 0.9); ctx.globalAlpha = 1; }
        swGlow(x, y, r * 2.6, s.col[3], 0.7);
        swArt(si, x - ca * 20 * S * SW_ART_K[si], y - sa * 20 * S * SW_ART_K[si], s.key === "flask" ? T.t[k] * 9 : a, 0.85);
        break;
      case "kusari": {   // 鎖鎌: 機体からの鎖と回る鎌
        const c = SHIPS[T.own[k]];
        if (c){
          const bx = toScreenX(c.body.x), by = toScreenY(c.body.y);
          ctx.setLineDash(SW_DASH); swLine(bx, by, x, y, "#8a8f9c", Math.max(1.5, 1.6 * S)); ctx.setLineDash(SW_NODASH);
        }
        swGlow(x, y, r * 2, s.col[3], 0.6);
        swArt(si, x, y, T.a[k], 0.8);
        break;
      }
      case "twinblade":   // 双剣: 回りながら飛ぶ (2 本の色ちがい)
        swGlow(x, y, r * 2.2, s.col[3], 0.6);
        ctx.globalAlpha = 0.4; swRing(x, y, r * 1.3, T.col[k] ? s.col[0] : s.col[1], 2, T.a[k], T.a[k] + 2.2); ctx.globalAlpha = 1;
        swArt(si, x, y, T.a[k], 0.6);
        break;
      case "phantom": {   // 幻の剣: 半透明の光る剣 (並んでいる間は外を向く)
        const aa = T.ph[k] === 1 ? T.a[k] : a;
        swGlow(x, y, r * 2.4, SW_RAINBOW_RGB[T.col[k] % 7], 0.8);
        if (T.ph[k] !== 1 && tl > 1){ ctx.globalAlpha = 0.45; swLine(x - ca * tl * 2, y - sa * tl * 2, x, y, SW_RAINBOW[T.col[k] % 7], r * 0.8); }
        ctx.globalAlpha = 0.85; swArt(si, x - Math.cos(aa) * 16 * S * SW_ART_K[si] * 0.6, y - Math.sin(aa) * 16 * S * SW_ART_K[si] * 0.6, aa, 0.6); ctx.globalAlpha = 1;
        break;
      }
      case "shuriken":   // 回る手裏剣
        swGlow(x, y, r * 2.2, s.col[3], 0.5);
        swArt(si, x, y, T.t[k] * 22, 0.55);
        break;
      case "scale":   // 鱗雲の円盤: 回る円盤と光の輪
        swGlow(x, y, r * 2.2, s.col[3], 0.7);
        ctx.globalAlpha = 0.5; swRing(x, y, r * 1.5, s.col[0], 1.5, T.p1[k], T.p1[k] + 2.4); ctx.globalAlpha = 1;
        swArt(si, x, y, T.t[k] * 14, 0.55);
        break;
      // ----- 矢・針・刃 -----
      case "rainbow": case "plume": case "dart": case "crossbow": case "knives": case "skyspear": {
        const col = s.key === "rainbow" ? SW_RAINBOW[T.gen[k] ? T.col[k] % 7 : 7] : s.key === "plume" ? SW_RAINBOW[T.col[k] % 7] : s.col[1];
        const L = BS * z * (s.key === "skyspear" ? 1.6 : s.key === "knives" || s.key === "dart" ? 0.6 : 0.9);
        if (tl > 1){
          ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5;
          swLine(x - ca * (L + tl * (s.key === "skyspear" ? 2.4 : 1.2)), y - sa * (L + tl * (s.key === "skyspear" ? 2.4 : 1.2)), x - ca * L * 0.5, y - sa * L * 0.5, col, Math.max(1.5, r * (s.key === "skyspear" ? 1.1 : 0.5)));
          ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        }
        swLine(x - ca * L, y - sa * L, x, y, s.col[2], Math.max(2, r * 0.42));
        swLine(x - ca * L, y - sa * L, x, y, col, Math.max(1.2, r * 0.26));
        // 先 (三角)
        const hw = Math.max(2, r * 0.45);
        ctx.fillStyle = s.key === "plume" ? col : s.col[0];
        ctx.beginPath(); ctx.moveTo(x + ca * hw * 1.4, y + sa * hw * 1.4); ctx.lineTo(x - sa * hw, y + ca * hw); ctx.lineTo(x + sa * hw, y - ca * hw); ctx.fill();
        if (s.key === "plume"){   // 羽根
          ctx.globalAlpha = 0.8; ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(x - ca * L * 0.6, y - sa * L * 0.6, L * 0.55, hw * 1.2, a, 0, SW_TAU); ctx.fill(); ctx.globalAlpha = 1;
        }
        swGlow(x, y, r * (s.key === "skyspear" ? 3 : 1.8), s.key === "rainbow" || s.key === "plume" ? SW_RAINBOW_RGB[T.col[k] % 7] : s.col[3], 0.7);
        break;
      }
      // ----- 粒・玉 -----
      case "hail":   // 雹 (白い氷の粒)
        if (tl > 1){ ctx.globalAlpha = 0.45; swLine(x - ca * tl, y - sa * tl, x, y, s.col[1], r * 0.8); ctx.globalAlpha = 1; }
        swDisc(x, y, r * 0.7, s.col[2]); swDisc(x, y, r * 0.55, s.col[1]); swDisc(x - r * 0.15, y - r * 0.15, r * 0.25, s.col[0]);
        break;
      case "rain":   // 雨粒
        ctx.globalAlpha = 0.85; swLine(x - ca * BS * z * 0.6, y - sa * BS * z * 0.6, x, y, T.col[k] ? s.col[1] : s.col[0], Math.max(1.2, r * 0.35)); ctx.globalAlpha = 1;
        break;
      case "cotton":   // 綿玉 (ふわふわ)
        swGlow(x, y, r * 2.4, s.col[3], 0.6);
        swDisc(x, y, r * 1.05, s.col[2]);
        for (let q = 0; q < 5; q++){ const ang = q * 1.257 + T.t[k] * 3; swDisc(x + Math.cos(ang) * r * 0.45, y + Math.sin(ang) * r * 0.45, r * 0.62, q % 2 ? s.col[1] : s.col[0]); }
        swDisc(x - r * 0.2, y - r * 0.25, r * 0.4, "#ffffff");
        break;
      case "stardust": {   // 星屑 (回る星形)
        swGlow(x, y, r * 3, SW_RAINBOW_RGB[(T.col[k] + 2) % 7], 0.8);
        const rot = T.t[k] * 8;
        ctx.fillStyle = T.col[k] % 2 ? s.col[0] : s.col[1];
        ctx.beginPath();
        for (let q = 0; q < 10; q++){ const ang = rot + q * Math.PI / 5, rr = q % 2 ? r * 0.45 : r * 1.1; ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
        ctx.fill();
        break;
      }
      case "meteor": {   // 隕石 (燃える尾)
        ctx.globalCompositeOperation = "lighter";
        for (let q = 4; q >= 1; q--){ ctx.globalAlpha = 0.18 * q; swLine(x - ca * tl * q * 0.8, y - sa * tl * q * 0.8, x, y, q > 2 ? "#ff5a2a" : "#ffd27a", r * (0.5 + q * 0.35)); }
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
        swGlow(x, y, r * 3, s.col[3], 0.9);
        swDisc(x, y, r * 0.95, "#3a2018"); swDisc(x - r * 0.15, y - r * 0.15, r * 0.6, "#8a4a2a");
        swDisc(x + r * 0.25, y + r * 0.1, r * 0.2, "#ffb04a");
        break;
      }
      case "darkorb":   // 闇の玉 (紫の縁と黒い芯)
        if (tl > 1){ ctx.globalAlpha = 0.5; swLine(x - ca * tl * 1.4, y - sa * tl * 1.4, x, y, s.col[1], r * 1.2); ctx.globalAlpha = 1; }
        swGlow(x, y, r * 2.6, s.col[3], 0.9);
        swDisc(x, y, r * (1 - T.gen[k] * 0.12), s.col[1]); swDisc(x, y, r * (0.7 - T.gen[k] * 0.1), "#0c0418");
        swRing(x, y, r * 0.8, s.col[0], 1, T.t[k] * 6, T.t[k] * 6 + 2);
        break;
      default:
        swGlow(x, y, r * 2, s.col[3], 0.8); swDisc(x, y, r * 0.6, s.col[0]);
    }
  }
  ctx.globalAlpha = 1; ctx.lineCap = "butt";
}
const SW_RAINBOW_RGB = ["255,90,106", "255,160,74", "255,228,90", "106,224,122", "90,200,255", "122,122,255", "196,106,255"];

// 残るもの (swZones)
function drawSwordZones(now){
  const Z = swZones, z = zoom;
  if (!Z.n) return;
  ctx.lineCap = "round";
  for (let k = 0; k < SW_ZONE_MAX; k++){
    if (!Z.live[k]) continue;
    const s = SWORD_LIST[Z.si[k]], x = toScreenX(Z.x[k]), y = toScreenY(Z.y[k]), r = Z.r[k] * z;
    const f = Math.min(1, Z.left[k] / 0.4, (Z.life[k] - Z.left[k]) / 0.15 + 0.2), fl = 0.8 + 0.2 * Math.sin(now / 70 + k * 2.1);
    switch (Z.mode[k]){
      case ZM.burn: {   // 燃えているブロック: 炎の舌
        if (x < -100 || y < -100 || x > CW + 100 || y > CH + 100) break;
        const ux = swUpX(Z.x[k], Z.y[k]), uy = swUpY(Z.x[k], Z.y[k]), h = BS * z * (0.6 + 0.25 * fl);
        swGlow(x, y, BS * z * 1.2 * fl, s.col[3], 0.8 * f);
        ctx.globalAlpha = f;
        for (let q = -1; q <= 1; q++){
          const bx = x - uy * q * BS * z * 0.28, by = y + ux * q * BS * z * 0.28, hh = h * (q ? 0.7 : 1) * (0.85 + 0.15 * Math.sin(now / 50 + q + k));
          ctx.fillStyle = q ? s.col[1] : s.col[0];
          ctx.beginPath(); ctx.moveTo(bx - uy * BS * z * 0.16, by + ux * BS * z * 0.16);
          ctx.quadraticCurveTo(bx + ux * hh * 0.5, by + uy * hh * 0.5, bx + ux * hh, by + uy * hh);
          ctx.quadraticCurveTo(bx + ux * hh * 0.5, by + uy * hh * 0.5, bx + uy * BS * z * 0.16, by - ux * BS * z * 0.16);
          ctx.fill();
        }
        break;
      }
      case ZM.pool:   // 溶岩の溜まり
        swGlow(x, y, r * 1.8 * fl, s.col[3], 0.9 * f);
        ctx.globalAlpha = 0.75 * f; swDisc(x, y, r * 0.8, s.col[1]);
        ctx.globalAlpha = f; swRing(x, y, r * 0.8, s.col[2], 2 + z * 0.1);
        for (let q = 0; q < 3; q++){ const ang = q * 2.1 + now / 700; swDisc(x + Math.cos(ang) * r * 0.4, y + Math.sin(ang) * r * 0.4, r * 0.12 * fl, s.col[0]); }
        break;
      case ZM.hole: {   // 重力の渦: 黒い芯・紫の縁・巻きこむ線
        swGlow(x, y, r * 2, s.col[3], 0.7 * f);
        ctx.globalAlpha = f;
        for (let q = 0; q < 4; q++){ const a0 = q * SW_TAU / 4 - now / 160; swRing(x, y, r * (0.6 + q * 0.14), s.col[q % 2 ? 0 : 1], 1.5 + z * 0.08, a0, a0 + 1.6); }
        swDisc(x, y, r * 0.5, "#05020c"); swRing(x, y, r * 0.5, s.col[0], 1.5);
        break;
      }
      case ZM.rift: {   // 裂け目: 黒い線と紫に光る縁
        const ca = Math.cos(Z.p1[k]), sa = Math.sin(Z.p1[k]), L = Z.p2[k] * z * (0.6 + 0.4 * Math.min(1, (Z.life[k] - Z.left[k]) * 5));
        ctx.globalAlpha = f;
        ctx.globalCompositeOperation = "lighter"; swLine(x - ca * L, y - sa * L, x + ca * L, y + sa * L, s.col[1], r * 1.4 * fl);
        ctx.globalCompositeOperation = "source-over"; swLine(x - ca * L, y - sa * L, x + ca * L, y + sa * L, "#07020f", r * 0.55);
        swGlow(x, y, L * 0.9, s.col[3], 0.5 * f);
        break;
      }
      case ZM.sun: {   // 小さな太陽: 回る光条
        swGlow(x, y, r * 2.2 * fl, s.col[3], f);
        ctx.globalAlpha = f; ctx.globalCompositeOperation = "lighter";
        for (let q = 0; q < 8; q++){ const ang = q * SW_TAU / 8 + now / 900; swLine(x + Math.cos(ang) * r * 0.45, y + Math.sin(ang) * r * 0.45, x + Math.cos(ang) * r * (0.85 + 0.15 * fl), y + Math.sin(ang) * r * (0.85 + 0.15 * fl), s.col[1], 2 + z * 0.1); }
        ctx.globalCompositeOperation = "source-over";
        swDisc(x, y, r * 0.38, s.col[1]); swDisc(x, y, r * 0.26, s.col[0]);
        break;
      }
      case ZM.tornado: {   // 竜巻: 重なる楕円が回る
        const ux = swUpX(Z.x[k], Z.y[k]), uy = swUpY(Z.x[k], Z.y[k]), ang = Math.atan2(uy, ux);
        swGlow(x, y, r * 1.6, s.col[3], 0.5 * f);
        ctx.globalAlpha = 0.8 * f;
        for (let q = 0; q < 5; q++){
          const t = q / 4, w = r * (0.3 + 0.75 * t), cxq = x + ux * r * (t * 1.6 - 0.8) + Math.cos(now / 90 + q) * r * 0.12, cyq = y + uy * r * (t * 1.6 - 0.8) + Math.sin(now / 90 + q) * r * 0.12;
          ctx.strokeStyle = q % 2 ? s.col[0] : s.col[1]; ctx.lineWidth = 1.5 + z * 0.08;
          ctx.beginPath(); ctx.ellipse(cxq, cyq, w * 0.28, w, ang, now / 120 + q, now / 120 + q + 4.4); ctx.stroke();
        }
        break;
      }
      case ZM.rain: {   // 雨雲
        ctx.globalAlpha = 0.9 * f;
        const ca = Math.cos(Z.p1[k]), sa = Math.sin(Z.p1[k]);
        for (let q = -2; q <= 2; q++){ const px = x - sa * r * q * 0.4, py = y + ca * r * q * 0.4, rr = r * (0.42 - Math.abs(q) * 0.06); swDisc(px, py, rr, "#5a6f8e"); }
        for (let q = -2; q <= 2; q++){ const px = x - sa * r * q * 0.4 - ca * r * 0.08, py = y + ca * r * q * 0.4 - sa * r * 0.08, rr = r * (0.36 - Math.abs(q) * 0.06); swDisc(px, py, rr, q % 2 ? "#c8dcf0" : "#e8f2ff"); }
        break;
      }
      case ZM.needle:   // 刺さった毒針と泡
        swGlow(x, y, BS * z * 1.2 * fl, s.col[3], 0.7 * f);
        ctx.globalAlpha = f;
        for (let q = 0; q < 3; q++){ const ph = (now / 600 + q / 3 + k * 0.1) % 1; swRing(x + Math.sin(q * 2 + k) * BS * z * 0.3, y - ph * BS * z * 0.9, BS * z * 0.1 * (1 + ph), s.col[1], 1.2); }
        break;
      case ZM.sweep: {   // 薙ぐ光線 (いまの向き)
        const c = SHIPS[Z.own[k]];
        if (!c) break;
        const fr = 1 - Z.left[k] / Z.life[k], aa = Z.p1[k] + (Z.p2[k] - Z.p1[k]) * fr, bx = toScreenX(c.body.x), by = toScreenY(c.body.y);
        const ex = bx + Math.cos(aa) * r, ey = by + Math.sin(aa) * r;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.45 * f; swLine(bx, by, ex, ey, s.col[1], BS * z * 0.7);
        ctx.globalAlpha = f; swLine(bx, by, ex, ey, s.col[0], BS * z * 0.22);
        ctx.globalCompositeOperation = "source-over";
        swGlow(ex, ey, BS * z * 1.4, s.col[3], f);
        break;
      }
      case ZM.acid:   // 酸: 泡立つ緑の滴
        swGlow(x, y, BS * z * 1.1 * fl, s.col[3], 0.8 * f);
        ctx.globalAlpha = 0.85 * f; swDisc(x, y, BS * z * 0.32, s.col[1]); swDisc(x - BS * z * 0.08, y - BS * z * 0.1, BS * z * 0.12, s.col[0]);
        break;
    }
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = "butt";
}

// 少しあとに当たるもの (swLater) の予兆
function drawSwordLater(now){
  const L = swLater, z = zoom;
  if (!L.n) return;
  for (let k = 0; k < SW_LATER_MAX; k++){
    if (!L.live[k]) continue;
    const s = SWORD_LIST[L.si[k]], left = (L.at[k] - now) / Math.max(1, L.at[k] - L.t0[k]);
    if (left <= 0 || left > 1) continue;
    const x = toScreenX(L.x[k]), y = toScreenY(L.y[k]);
    if (x < -300 || y < -300 || x > CW + 300 || y > CH + 300) continue;
    switch (L.kind[k]){
      case LK.circle:
        if (s.key === "thunder"){   // 雷の落ちる印 (縮む輪)
          ctx.globalAlpha = 0.9 * (1 - left);
          swRing(x, y, L.r[k] * z * (0.6 + left * 1.4), s.col[1], 2);
          swGlow(x, y, L.r[k] * z, s.col[3], 0.4 * (1 - left));
        } else if (s.key === "crossbow"){   // 結晶が育ちかけ
          ctx.globalAlpha = 0.7 * (1 - left);
          swDisc(x, y, BS * z * 0.18 * (1 - left) + 1, s.col[0]);
          swGlow(x, y, BS * z * 0.7, s.col[3], 0.4 * (1 - left));
        }
        break;
      case LK.cell: {   // 砂時計: 刻んだ傷 (×) と時を刻む輪
        const r = BS * z * 0.42;
        ctx.globalAlpha = 0.95; ctx.lineCap = "round";
        swLine(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6, s.col[1], 2);
        swLine(x + r * 0.6, y - r * 0.6, x - r * 0.6, y + r * 0.6, s.col[1], 2);
        swRing(x, y, r, s.col[0], 1.5, -Math.PI / 2, -Math.PI / 2 + SW_TAU * (1 - left));
        ctx.lineCap = "butt";
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawSwords(now){
  if (swordAnyOn) for (let id = 0; id < SHIPS.length; id++){
    if (!SWORD_SHIP[id]) continue;
    const c = SHIPS[id];
    if (!c.active()) continue;
    for (let j = 0, h = id * SW_SLOTS; j < SW_SLOTS; j++, h++) if (SWORD_ON[h] >= 0) drawSwordHeld(h, c, now);
  }
  drawSwordZones(now);
  drawSwordLater(now);
  drawSwordShots(now);
  drawSwordFx(now);
}
