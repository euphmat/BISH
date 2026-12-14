"use strict";
/* =========================================================
   render/sword.js - 剣と激レア鉱石を描く (働きは game/sword.js・絵は js/svg/sword.js)

   drawOres(now)   激レア鉱石: ブロックの上に鉱石の絵を重ね、光らせる。ブロックの区画の作り置き (render/chunks.js) には焼かない
                   (90 個しかないので毎フレーム一覧をなめて、画面の中だけ描く。区画を焼き直さなくてよい)。
                   掘り出した面 (空気に面している) ははっきり、まだ埋まっている鉱石は うっすら光が漏れて見える (掘る目印)
   drawSwords(now) 機体に付けた剣 (ふだんは背に負い、振ると弧を描く)・振った跡の光・飛ぶ斬撃・燃える所・揺れ・雷
   どれも焼いた絵を drawImage するか、線を引くだけ。毎フレーム配列もオブジェクトも作らない
   ========================================================= */

const swOreArt = new Array(SWORD_N).fill(null);    // 鉱石の絵 (はじめて画面に出たときに焼く)
const swBladeArt = new Array(SWORD_N).fill(null);  // 剣の絵
const swOreA = i => swOreArt[i] || (swOreArt[i] = svgBake("ore/" + SWORD_KEYS[i], 3));
const swBladeA = i => swBladeArt[i] || (swBladeArt[i] = svgBake("sword/" + SWORD_KEYS[i], 4));
const swPalOf = si => SW_PAL[SWORDS[SWORD_KEYS[si]].el];
const swEase = t => 1 - (1 - t) * (1 - t);

/* ---------- 激レア鉱石 ---------- */
function drawOres(now){
  const cells = ORE_CELLS, n = cells.length;
  if (!n) return;
  const cp = BS * zoom, m = cp * 2;
  for (let q = 0; q < n; q++){
    const i = cells[q], si = oreAt(i);
    if (si < 0) continue;
    const gx = i % D, gy = (i / D) | 0, x0 = toScreenX(g2w(gx)), y0 = toScreenY(g2w(gy));
    if (x0 < -m || y0 < -m || x0 > CW + m || y0 > CH + m) continue;
    const open = LIGHT[i] === 1, p = swPalOf(si), tw = 0.75 + 0.25 * Math.sin(now / 420 + q * 1.7);
    // 光 (埋まっていても少し漏れる)
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (open ? 0.9 : 0.45) * tw;
    const gs = cp * (open ? 3.2 : 2.4);
    ctx.drawImage(glowSpr(p[7]), x0 + cp / 2 - gs / 2, y0 + cp / 2 - gs / 2, gs, gs);
    ctx.globalCompositeOperation = "source-over";
    if (cp < 4){ ctx.globalAlpha = 1; continue; }   // (引きすぎ: 光だけ)
    ctx.globalAlpha = open ? 1 : 0.42;
    uaXf(x0, y0, 0); uaImg(swOreA(si), 0, 0, cp / 32); uaEnd();
  }
  ctx.globalAlpha = 1;
}

/* ---------- 剣 ---------- */
function drawSwords(now){
  const S = shipPx(), z = zoom;
  // 機体に付けた剣
  if (swordAnyOn) for (let id = 0; id < SHIPS.length; id++){
    const si = SWORD_ON[id], c = SHIPS[id];
    if (si < 0 || !c.active()) continue;
    const b = c.body, sx = toScreenX(b.x), sy = toScreenY(b.y);
    if (sx < -200 || sy < -200 || sx > CW + 200 || sy > CH + 200) continue;
    const s = SWORDS[SWORD_KEYS[si]], t = (now - swAt[id]) / SWING_MS, side = swSide[id];
    let a, ox = 0, oy = 0;
    if (t >= 0 && t < 1 && !c.docked()){   // 振っている
      const e = swEase(t), a0 = swA[id];
      if (s.mo === "thrust"){ a = a0; const f = Math.sin(Math.PI * t) * s.reach * 0.35 * z; ox = Math.cos(a) * f; oy = Math.sin(a) * f; }
      else if (s.mo === "spin") a = a0 + side * Math.PI * 2 * e;
      else { const arc = s.mo === "combo" ? 0.62 : s.mo === "wave" ? 0.9 : s.arc; a = a0 + side * (-arc + 2 * arc * e); }
    } else {   // 背に負う (切っ先は後ろ上へ)
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle), lx = -3, ly = -8.5 + Math.sin(now / 700 + id) * 0.6;
      ox = (ca * lx - sa * ly) * S; oy = (sa * lx + ca * ly) * S;
      a = b.angle + (s.mo === "spin" ? 0.25 : 2.55);
    }
    uaXf(sx + ox, sy + oy, a); uaImg(swBladeA(si), 0, 0, S * (s.mo === "thrust" ? 1.05 : 1)); uaEnd();
  }
  // 振った跡・雷・揺れ・燃え上がる火・鉱石の光
  const F = swFx;
  if (now - F.last < SW_FX_MS) for (let k = 0; k < SW_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const p = swPalOf(F.si[k]), x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), r = F.r[k] * z, a = F.a[k], f = 1 - age;
    ctx.globalAlpha = f;
    switch (F.typ[k]){
      case 0: case 3: {   // 薙ぎ払い・連撃の弧
        const arc = F.typ[k] === 3 ? 0.62 : SW_MOTIONS.slash.arc, sw = (F.typ[k] === 3 ? 4 : 7) * f * z + 1;
        ctx.lineCap = "round";
        ctx.strokeStyle = p[1]; ctx.lineWidth = sw;
        ctx.beginPath(); ctx.arc(x, y, r * 0.82, a - arc, a + arc); ctx.stroke();
        ctx.strokeStyle = p[0]; ctx.lineWidth = sw * 0.4;
        ctx.beginPath(); ctx.arc(x, y, r * 0.82, a - arc * 0.7, a + arc * 0.7); ctx.stroke();
        break;
      }
      case 1: {   // 突きの線
        const ca = Math.cos(a), sa = Math.sin(a), d0 = r * 0.2, d1 = r * (0.6 + 0.4 * swEase(age));
        ctx.lineCap = "round";
        ctx.strokeStyle = p[1]; ctx.lineWidth = 6 * f * z + 1;
        ctx.beginPath(); ctx.moveTo(x + ca * d0, y + sa * d0); ctx.lineTo(x + ca * d1, y + sa * d1); ctx.stroke();
        ctx.strokeStyle = p[0]; ctx.lineWidth = 2 * f * z + 0.5;
        ctx.beginPath(); ctx.moveTo(x + ca * d0, y + sa * d0); ctx.lineTo(x + ca * d1, y + sa * d1); ctx.stroke();
        break;
      }
      case 2: {   // 回転斬りの輪
        ctx.strokeStyle = p[1]; ctx.lineWidth = 6 * f * z + 1;
        ctx.beginPath(); ctx.arc(x, y, r * (0.6 + 0.25 * age), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = p[0]; ctx.lineWidth = 2 * f * z + 0.5;
        ctx.beginPath(); ctx.arc(x, y, r * (0.6 + 0.25 * age), a, a + Math.PI * 1.2); ctx.stroke();
        break;
      }
      case 4: {   // 揺れて爆ぜる輪
        ctx.strokeStyle = p[1]; ctx.lineWidth = 5 * f * z + 1;
        ctx.beginPath(); ctx.arc(x, y, r * (0.3 + 0.7 * age), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = p[2]; ctx.lineWidth = 2 * f * z + 0.5;
        ctx.beginPath(); ctx.arc(x, y, r * (0.15 + 0.6 * age), 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 5: {   // 雷 (ぎざぎざの線)
        const x1 = toScreenX(F.x1[k]), y1 = toScreenY(F.y1[k]), dx = x1 - x, dy = y1 - y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        ctx.strokeStyle = p[6]; ctx.lineWidth = 2.4 * z + 0.6; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let q = 1; q < 5; q++){ const o = Math.sin(F.at[k] * 0.013 + q * 2.7) * len * 0.16; ctx.lineTo(x + dx * q / 5 + nx * o, y + dy * q / 5 + ny * o); }
        ctx.lineTo(x1, y1); ctx.stroke();
        break;
      }
      case 6: case 7: {   // 燃え上がる火・鉱石が砕けた光
        const gs = r * (F.typ[k] === 7 ? 1.4 + age * 2 : 1 + age);
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(glowSpr(p[7]), x - gs, y - gs, gs * 2, gs * 2);
        ctx.globalCompositeOperation = "source-over";
        if (F.typ[k] === 7){ ctx.strokeStyle = p[0]; ctx.lineWidth = 3 * f * z + 0.5; ctx.beginPath(); ctx.arc(x, y, r * (0.4 + age), 0, Math.PI * 2); ctx.stroke(); }
        break;
      }
    }
  }
  ctx.globalAlpha = 1; ctx.lineCap = "butt"; ctx.lineJoin = "miter";
  // 飛ぶ斬撃 (三日月)
  const T = swShots;
  if (T.n) for (let k = 0; k < SW_SHOT_MAX; k++){
    if (!T.live[k]) continue;
    const p = swPalOf(T.si[k]), x = toScreenX(T.x[k]), y = toScreenY(T.y[k]), a = T.a[k], r = BS * 0.75 * z;
    const bx = x - Math.cos(a) * r * 0.6, by = y - Math.sin(a) * r * 0.6;
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6;
    ctx.drawImage(glowSpr(p[7]), x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    ctx.strokeStyle = p[1]; ctx.lineWidth = 6 * z + 1;
    ctx.beginPath(); ctx.arc(bx, by, r, a - 1.1, a + 1.1); ctx.stroke();
    ctx.strokeStyle = p[0]; ctx.lineWidth = 2 * z + 0.5;
    ctx.beginPath(); ctx.arc(bx, by, r, a - 0.8, a + 0.8); ctx.stroke();
  }
  ctx.lineCap = "butt";
  // 燃える所
  const Z = swZones;
  if (Z.n){
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < SW_ZONE_MAX; k++){
      if (!Z.live[k]) continue;
      const x = toScreenX(Z.x[k]), y = toScreenY(Z.y[k]), fl = 0.75 + 0.25 * Math.sin(now / 60 + k * 2.1), gs = BS * 1.3 * z * fl;
      ctx.globalAlpha = Math.min(1, Z.left[k] / 0.5) * 0.9;
      ctx.drawImage(glowSpr(SW_PAL.flame[7]), x - gs, y - gs * 1.2, gs * 2, gs * 2);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
}
