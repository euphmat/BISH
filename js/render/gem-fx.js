"use strict";
/* =========================================================
   render/gem-fx.js - 宝石 (ジェム) の攻撃と演出を描く (game/gem.js のリングと、機体に付く部品)

   ユーザーの指示「ジェムの効果が地味 → すべてグラフィックが伴う攻撃 + 豪華な効果に」で作り直した。描くもの:
   - 残るもの (gemZones): 砂の竜巻 (2 枚を逆に揺らして回して見せる)・雷雲 (雷を落とすと光る)・大地の顎 (上下のあごが 2 度かみ合う)・
     キノコ雲 (昇りながらふくらむ)・苔の聖域 (回りながら脈打つ)・炎の跡 (ゆらぐ)
   - 予兆の輪 (gemLater): 少しあとに爆発する所に、すぼまる光の輪
   - 広がって消える絵 (gemFx)・飛ぶもの (gemShots。残像を引く)・線 (gemArcs: 雷・光・蔦・金の光線・虹の橋・虹の三条・雷の鎖)
   - 宝石の魔法陣 (gemCasts): 攻撃が出た所に魔法陣がひらき、宝石の絵が浮かぶ
   - 機体に付く部品: 双ドリル (gem/bit。撃つと消えて、また生える)・葉の手裏剣 (gem/edge)・鎖の先の分銅 (gem/weight)・星核の衛星 (fx/gem_sat)
   - 宝石を見つけたときの豪華な演出 (drawGemBorn)
   GEM_FX_ART は game/gem.js の GEM_FX と同じ番号の並び: [アセットの名前, 半径 (絵の単位), 向き, 光らせるか, 残像の数]
     向き: 0 = 回す / 1 = 進む向き (+x が前) / 2 = 立つ (−y が空の側。星の中心と反対へ向ける)
   はじめて出たときに 1 回だけ焼き、毎フレームは drawImage だけ。毎フレーム配列もオブジェクトも作らない。画面の外は描かない。
   render/draw.js の drawEquipWorld から 1 回ずつ呼ぶ (自機とサブ機の分をまとめて)
   ========================================================= */

const GEM_FX_ART = [
  ["fx/gem_shine", 16, 0, 1, 0], ["gem/bit", 5, 1, 0, 2], ["fx/gem_gravel", 15, 0, 0, 0], ["fx/gem_wave", 6, 1, 0, 3], ["fx/water_splash", 11, 0, 0, 0],
  ["fx/gem_icicle", 5, 1, 1, 2], ["fx/gem_bloom", 16, 0, 1, 0], ["fx/gem_volt", 14, 0, 1, 0], ["fx/gem_prism", 14, 0, 1, 0],
  ["fx/gem_leafstar", 6.5, 0, 0, 2], ["fx/gem_tornado", 24, 2, 0, 0], ["fx/gem_coral", 12, 0, 0, 1], ["fx/gem_bubbles", 10, 0, 0, 0],
  ["fx/snow_ball", 11, 0, 0, 1], ["fx/snow_burst", 16, 0, 0, 0], ["fx/gem_quake", 22, 0, 0, 0],
  ["fx/gem_cloud", 20, 2, 0, 0], ["fx/gem_bolt", 12, 0, 1, 0], ["fx/gem_petals", 21, 0, 0, 0], ["fx/gem_jaw", 16, 2, 0, 0],
  ["fx/gem_beast", 13, 1, 1, 3], ["fx/gem_bones", 20, 0, 0, 0],
  ["fx/gem_crater", 12, 2, 0, 0], ["fx/gem_shroom", 24, 2, 0, 0], ["fx/awk_pod", 3.2, 0, 0, 2], ["fx/gem_firework", 19, 0, 1, 0], ["fx/gem_sanctum", 22, 0, 1, 0],
  ["fx/gem_flame", 12, 1, 1, 0], ["fx/gem_fire", 13, 2, 1, 0], ["fx/gem_crush", 14, 0, 0, 0], ["fx/gem_shock", 22, 0, 1, 0],
  ["fx/gem_sprout", 13, 2, 0, 0], ["fx/gem_heal", 12, 0, 1, 0], ["fx/gem_lash", 12, 0, 0, 0], ["fx/gem_pillar", 16, 2, 0, 0], ["fx/gem_ward", 16, 0, 1, 0],
  ["fx/gem_laser", 11, 0, 1, 0], ["fx/gem_rainbow", 22, 0, 1, 0], ["fx/gem_stake", 6, 1, 0, 2], ["fx/gem_stakehit", 12, 0, 0, 0],
  ["fx/gem_clay", 6, 0, 0, 2], ["fx/gem_claypop", 12, 0, 0, 0], ["fx/gem_root", 13, 2, 0, 0], ["fx/gem_mud", 7, 1, 0, 2], ["fx/gem_mudpop", 22, 0, 0, 0],
  ["fx/gem_cast", 16, 0, 1, 0],
];
const gemFxBaked = new Array(GEM_FX_ART.length).fill(null);
const gemFxImg = f => gemFxBaked[f] || (gemFxBaked[f] = svgBake(GEM_FX_ART[f][0], GEM_FX_ART[f][1] < 8 ? 8 : 4));
// 機体に付く部品の絵 (はじめて要るときに焼く)。双ドリルは回転の 4 コマ
const GEM_BIT_FRAMES = 4;
const gemPartArt = { bit: null, edge: null, weight: null, link: null, vine: null, sat: null };
// 虹の色 (外から内へ)。線を引くときに使い回す
const GEM_RAINBOW = ["#ff6a7a", "#ffb347", "#ffe36a", "#7fe07a", "#5fc8ff", "#a98fff"];
// 立つ絵が どれだけ速く伸びるか (柱は少しゆっくり)
const gemRise = f => f === GEM_FX.pillar ? 3.2 : 5.5;

function drawGem(now){
  drawGemParts(now);
  const S = gemShots, F = gemFx, Z = gemZones, L = gemLater, m = 80;
  const fxOn = now - F.last < 1400, arcOn = now - gemArcs.last < GEM_ARC_MS, castOn = now - gemCasts.last < GEM_CAST_MS;
  if (!S.n && !Z.cnt && !L.n && !fxOn && !arcOn && !castOn) return;
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM * 0.7);
  if (Z.cnt) drawGemZones(now);
  if (L.n) drawGemLater(now);
  // 広がって消えるもの
  if (fxOn) for (let k = 0; k < GEM_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), R = F.r[k] * z * 1.6;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const f = F.fx[k], D = GEM_FX_ART[f], ease = 1 - (1 - age) * (1 - age);
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    if (D[2] === 2){   // 立つ絵: 地面から伸びて、少し残って消える
      const rise = Math.min(1, age * gemRise(f));
      ctx.globalAlpha = age < 0.6 ? 1 : 1 - (age - 0.6) / 0.4;
      uaXf(x, y, Math.atan2(F.y[k], F.x[k]) + Math.PI / 2, 1, rise);
      uaImg(gemFxImg(f), 0, 0, z * F.r[k] / D[1]);
    } else {
      ctx.globalAlpha = 1 - age * age;
      uaXf(x, y, D[2] === 1 ? F.a[k] : F.a[k] + age * (f === GEM_FX.shine || f === GEM_FX.cast ? 1.2 : 0.4));
      uaImg(gemFxImg(f), 0, 0, z * F.r[k] / D[1] * (D[2] === 1 ? 1 : 0.55 + 0.6 * ease));
    }
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  // 飛ぶもの (残像を引く)
  if (S.n) for (let i = 0; i < GEM_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    const x = toScreenX(S.x[i]), y = toScreenY(S.y[i]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = S.fx[i], D = GEM_FX_ART[f], A = gemFxImg(f), s = zz * Math.max(S.r[i], 3) / D[1];
    const a = D[2] === 1 ? Math.atan2(S.vy[i], S.vx[i]) : D[2] === 2 ? Math.atan2(S.y[i], S.x[i]) + Math.PI / 2 : S.spin[i];
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    for (let q = D[4]; q >= 1; q--){
      ctx.globalAlpha = 0.42 / q;
      uaXf(x - S.vx[i] * q * 0.022 * z, y - S.vy[i] * q * 0.022 * z, D[2] === 0 ? a - q * 0.5 : a, 1 - q * 0.12);
      uaImg(A, 0, 0, s);
    }
    ctx.globalAlpha = 1;
    uaXf(x, y, a);
    uaImg(A, 0, 0, s);
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  uaEnd();
  if (arcOn) drawGemArcs(now);
  if (castOn) drawGemCasts(now);
}

/* 残るもの: 宝石ごとの動き (どれも絵は 1 枚。揺らす・重ねる・上下を返す で動いて見せる) */
function drawGemZones(now){
  const Z = gemZones, z = zoom, m = 80;
  for (let i = 0; i < GEM_ZONE_MAX; i++){
    if (!Z.live[i]) continue;
    const x = toScreenX(Z.x[i]), y = toScreenY(Z.y[i]), R = Z.r[i] * z * 2;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const f = Z.fx[i], D = GEM_FX_ART[f], A = gemFxImg(f), k = z * Z.r[i] / D[1];
    const life = Z.life[i], left = Z.left[i], age = 1 - left / life;
    const al = Math.min(1, (life - left) / 0.16) * Math.min(1, left / 0.3);
    const up = Math.atan2(Z.y[i], Z.x[i]) + Math.PI / 2;
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    if (f === GEM_FX.tornado){   // 砂の竜巻: 2 枚を逆に揺らして、回っているように
      const w = Math.sin(now / 140 + i) * 0.1;
      ctx.globalAlpha = al;
      uaXf(x, y, up + w, 0.86 + 0.14 * Math.sin(now / 55), 1);
      uaImg(A, 0, 12 * k, k);
      ctx.globalAlpha = al * 0.5;
      uaXf(x, y, up - w, -(0.8 + 0.2 * Math.sin(now / 47 + 1.3)), 1);
      uaImg(A, 0, 12 * k, k * 0.92);
    } else if (f === GEM_FX.cloud){   // 雷雲: 雷を落とすと光る
      ctx.globalAlpha = al;
      uaXf(x, y, up + Math.sin(now / 400 + i) * 0.05);
      uaImg(A, 0, 0, k);
      const fl = now - Z.flash[i];
      if (fl < 140){
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = al * (1 - fl / 140) * 0.7;
        uaImg(A, 0, 0, k);
        ctx.globalCompositeOperation = "source-over";
      }
    } else if (f === GEM_FX.jaws){   // 大地の顎: 上下のあごが 2 度かみ合う
      const o = 0.5 + 0.5 * Math.cos(age * 4 * Math.PI), dist = (o * 0.75 + 0.05) * Z.r[i] * z;
      ctx.globalAlpha = al;
      uaXf(x, y, up, 1, 1); uaImg(A, 0, -dist, k);
      uaXf(x, y, up, 1, -1); uaImg(A, 0, -dist, k);
    } else if (f === GEM_FX.shroom){   // キノコ雲: 昇りながらふくらむ
      const e = 1 - (1 - age) * (1 - age);
      ctx.globalAlpha = al * (1 - age * 0.45);
      uaXf(x, y, up, 1, 0.5 + 0.5 * Math.min(1, age * 4));
      uaImg(A, 0, 0, k * (0.55 + 0.55 * e));
    } else if (f === GEM_FX.sanctum){   // 苔の聖域: 回りながら脈打つ (波を出すと明るく)
      const fl = Math.max(0, 1 - (now - Z.flash[i]) / 300);
      ctx.globalAlpha = al * (0.6 + 0.4 * fl);
      uaXf(x, y, now / 1400 + i);
      uaImg(A, 0, 0, k * (1 + 0.05 * Math.sin(now / 130) + fl * 0.08));
    } else if (f === GEM_FX.fire){   // 炎の跡: ゆらぐ
      ctx.globalAlpha = al;
      uaXf(x, y, up + Math.sin(now / 90 + i) * 0.12, 1, 0.82 + 0.26 * Math.sin(now / 55 + i * 1.7));
      uaImg(A, 0, 0, k);
    } else {
      ctx.globalAlpha = al;
      uaXf(x, y, now / 600 + i);
      uaImg(A, 0, 0, k);
    }
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  uaEnd();
}

/* 予兆の輪: 少しあとに爆発する所に、すぼまる光の輪 (0.5 秒前から) */
function drawGemLater(now){
  const L = gemLater, z = zoom;
  ctx.strokeStyle = "#efe6ff";
  let drawn = 0;
  for (let i = 0; i < GEM_LATER_MAX && drawn < 64; i++){
    if (!L.live[i]) continue;
    const t = (L.at[i] - now) / 500;
    if (t >= 1 || t < 0) continue;
    const x = toScreenX(L.x[i]), y = toScreenY(L.y[i]), r = Math.max(2, L.r[i] * z * (0.9 + t * 1.3));
    if (x < -r || y < -r || x > CW + r || y > CH + r) continue;
    ctx.globalAlpha = 0.18 + 0.5 * (1 - t);
    ctx.lineWidth = 1 + (1 - t) * 1.6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    drawn++;
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

/* 宝石の魔法陣: ひらいて回り、まん中に宝石の絵が浮かんで消える */
function drawGemCasts(now){
  const C = gemCasts, zc = Math.max(zoom, SHIP_MIN_ZOOM * 0.8), D = GEM_FX_ART[GEM_FX.cast];
  for (let k = 0; k < GEM_CAST_MAX; k++){
    const age = (now - C.at[k]) / GEM_CAST_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(C.x[k]), y = toScreenY(C.y[k]);
    if (x < -90 || y < -90 || x > CW + 90 || y > CH + 90) continue;
    const e = 1 - Math.pow(1 - age, 3);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (1 - age) * 0.9;
    uaXf(x, y, age * 1.6 + k);
    uaImg(gemFxImg(GEM_FX.cast), 0, 0, zc * 18 * (0.45 + 0.75 * e) / D[1]);
    ctx.globalCompositeOperation = "source-over";
    const gi = C.gi[k], A = gemBornArt.icon[gi] || (gemBornArt.icon[gi] = svgBake("gem/" + GEM_KEYS[gi], 3.5));
    if (A && A.ready){
      const rad = zc * 8.5 * (0.7 + 0.3 * Math.min(1, age * 5)), sc = rad / 24;
      ctx.globalAlpha = Math.min(1, age * 6) * (age < 0.55 ? 1 : 1 - (age - 0.55) / 0.45);
      uaXf(x, y - age * 16 * zc, 0);
      uaImg(A, -24 * sc, -24 * sc, sc);
    }
  }
  ctx.globalAlpha = 1;
  uaEnd();
}

/* 線: 雷 (折れ線がちらつく) / 光 (まっすぐな帯) / 蔦 (伸ばして描く) / 金の光線 / 虹の橋 (弧が伸びる) / 虹の三条 / 雷の鎖 */
function drawGemArcs(now){
  const A = gemArcs, flick = Math.floor(now / 45), z = zoom, w0 = Math.max(z, SHIP_MIN_ZOOM);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let h = 0; h < GEM_ARC_MAX; h++){
    const typ = A.typ[h], age = (now - A.at[h]) / GEM_ARC_DUR[typ];
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(A.x0[h]), y0 = toScreenY(A.y0[h]), x1 = toScreenX(A.x1[h]), y1 = toScreenY(A.y1[h]);
    if (Math.max(x0, x1) < -160 || Math.max(y0, y1) < -160 || Math.min(x0, x1) > CW + 160 || Math.min(y0, y1) > CH + 160) continue;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, fade = 1 - age;
    if (typ === GEM_ARC.vine){   // 蔦: 伸びて、縮んで消える
      const grow = Math.min(1, age * 4), wl = len * grow / z;
      if (!gemPartArt.vine) gemPartArt.vine = svgBake("fx/gem_vine", 5);
      ctx.globalAlpha = fade;
      uaXf(x0, y0, Math.atan2(dy, dx), z * wl / 16, z * (0.8 + 0.2 * grow));
      uaImg(gemPartArt.vine, 0, 0, 1);
      uaEnd();
      continue;
    }
    const nx = -dy / len, ny = dx / len;
    if (typ === GEM_ARC.rainbow){   // 虹の橋: 星の外へふくらむ弧が、出た所から伸びていく
      const mx = (A.x0[h] + A.x1[h]) / 2, my = (A.y0[h] + A.y1[h]) / 2, ml = Math.hypot(mx, my) || 1, wl = len / z;
      const cx = toScreenX(mx + mx / ml * wl * 0.45), cy = toScreenY(my + my / ml * wl * 0.45);
      const t = Math.min(1, age * 3.2), q1x = x0 + (cx - x0) * t, q1y = y0 + (cy - y0) * t;
      const ex = q1x + (cx + (x1 - cx) * t - q1x) * t, ey = q1y + (cy + (y1 - cy) * t - q1y) * t;
      ctx.globalAlpha = age < 0.6 ? 0.85 : 0.85 * (1 - (age - 0.6) / 0.4);
      for (let q = 0; q < GEM_RAINBOW.length; q++){
        ctx.strokeStyle = GEM_RAINBOW[q]; ctx.lineWidth = (12 - q * 1.8) * w0;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(q1x, q1y, ex, ey); ctx.stroke();
      }
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4 * w0;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(q1x, q1y, ex, ey); ctx.stroke();
      if (t < 1){ ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(ex, ey, 4 * w0, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalCompositeOperation = "source-over";
      continue;
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = fade;
    if (typ === GEM_ARC.bolt || typ === GEM_ARC.chain){   // 雷 (青白) / 雷の鎖 (黄と水色)
      ctx.beginPath(); ctx.moveTo(x0, y0);
      for (let k = 1; k < 6; k++){
        const t = k / 6, off = Math.sin(h * 7.3 + k * 3.1 + flick * 1.7) * len * (typ === GEM_ARC.chain ? 0.16 : 0.12);
        ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
      }
      ctx.lineTo(x1, y1);
      const ch = typ === GEM_ARC.chain;
      ctx.strokeStyle = ch ? "rgba(255,230,120,.35)" : "rgba(190,210,255,.35)"; ctx.lineWidth = Math.max(3, 8 * z); ctx.stroke();
      ctx.strokeStyle = ch ? "rgba(140,250,255,.85)" : "rgba(220,240,255,.85)"; ctx.lineWidth = Math.max(1.5, 3 * z); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, 1.2 * z); ctx.stroke();
    } else if (typ === GEM_ARC.laser){   // 金の光線
      const w = w0 * (1 - 0.6 * age);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.strokeStyle = "rgba(255,180,70,.35)"; ctx.lineWidth = 9 * w; ctx.stroke();
      ctx.strokeStyle = "#ffd27a"; ctx.lineWidth = 3.6 * w; ctx.stroke();
      ctx.strokeStyle = "#fffbe8"; ctx.lineWidth = 1.4 * w; ctx.stroke();
    } else if (typ === GEM_ARC.prism){   // 虹の三条: 3 色の光が少しずれて重なる
      const w = w0 * (1 - 0.5 * age), o = 1.8 * w;
      for (let q = 0; q < 3; q++){
        const s = (q - 1) * o;
        ctx.strokeStyle = GEM_RAINBOW[q * 2]; ctx.lineWidth = 3 * w;
        ctx.beginPath(); ctx.moveTo(x0 + nx * s, y0 + ny * s); ctx.lineTo(x1 + nx * s, y1 + ny * s); ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.3 * w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else {   // 光 (跳ね返る光)
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      const w = w0 * (1 - 0.5 * age);
      ctx.strokeStyle = "rgba(170,120,255,.3)"; ctx.lineWidth = 9 * w; ctx.stroke();
      ctx.strokeStyle = "rgba(226,190,255,.7)"; ctx.lineWidth = 4 * w; ctx.stroke();
      ctx.strokeStyle = "#fdf6ff"; ctx.lineWidth = 1.5 * w; ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}

/* 機体に付く部品 (双ドリル・葉の手裏剣・分銅・星核の衛星)。船の座標系で (前, ±横) に置く */
function drawGemParts(now){
  if (!gemAnyOn) return;
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM);
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s];
    if (!c.active() || c.docked()) continue;
    const b = c.body, cx = toScreenX(b.x), cy = toScreenY(b.y);
    if (cx < -160 || cy < -160 || cx > CW + 160 || cy > CH + 160) continue;
    const eq = c.eq(), nose = EQUIPS[eq.nose], wing = EQUIPS[eq.wing], T = c.gem;
    // 双ドリル (砂利晶): 機首の外の両側で回る。撃つと消えて、また生える
    if (nose && GEM_BITS[nose.gemI] && gemOn(nose, GEMS.gravel)){
      const g = GEMS.gravel, regrow = Math.min(1, Math.max(0, (g.cd - 0.45 - T[GQ.bit]) / 0.3));
      if (regrow > 0){
        const fi = Math.floor(c.drill.spin * 1.6 + now / 60) % GEM_BIT_FRAMES;
        if (!gemPartArt.bit) gemPartArt.bit = new Array(GEM_BIT_FRAMES).fill(null);
        const A = gemPartArt.bit[fi] || (gemPartArt.bit[fi] = svgBake("gem/bit", 5, { off: fi }, "f" + fi));
        uaXf(cx, cy, b.angle);   // 機体の座標系 (+x が機首)
        for (let q = -1; q <= 1; q += 2) uaImg(A, (g.reach - 8) * zz, g.side * q * zz, zz * 0.95 * regrow);
      }
    }
    if (wing && GEM_BITS[wing.gemI]){
      const bits = GEM_BITS[wing.gemI], le = GEMS.leaves, be = GEMS.bedrock;
      // 葉の手裏剣 (翠葉晶): 両翼の外で回る。投げると消えて、また生える
      if ((bits & le.bit) && T[GQ.edge] < le.cd - 0.5){
        const A = gemPartArt.edge || (gemPartArt.edge = svgBake("gem/edge", 6));
        for (let q = -1; q <= 1; q += 2){
          const a = now / 110 * q;
          uaXf(cx + (Math.cos(b.angle) * le.at - Math.sin(b.angle) * le.side * q) * z,
               cy + (Math.sin(b.angle) * le.at + Math.cos(b.angle) * le.side * q) * z, a);
          uaImg(A, 0, 0, zz * le.r / 5);
        }
      }
      // 分銅 (岩盤晶): 鎖の先が機体のまわりを回る
      if (bits & be.bit){
        const A = gemPartArt.weight || (gemPartArt.weight = svgBake("gem/weight", 6));
        if (!gemPartArt.link) gemPartArt.link = svgBake("fx/hammer_link", 6);
        const ph = T[GQ.spin], n = Math.max(3, Math.round(be.orbit / 9));
        for (let q = 0; q < 2; q++){
          const a = ph + q * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
          for (let j = 0; j < n; j++){
            const d = 8 + (be.orbit - 10) * (j + 0.5) / n;
            uaXf(cx + ca * d * z, cy + sa * d * z, a, 1, j % 2 ? 0.5 : 1);
            uaImg(gemPartArt.link, 0, 0, z * 1.1);
          }
          uaXf(cx + ca * be.orbit * z, cy + sa * be.orbit * z, a + now / 180);
          uaImg(A, 0, 0, zz * be.r / 3.2);
        }
      }
    }
    // 星核の衛星 (星核晶): 機体のまわりを回る小さな星核
    if (GEM_HULL_BIT & GEMS.core.bit){
      const g = GEMS.core, A = gemPartArt.sat || (gemPartArt.sat = svgBake("fx/gem_sat", 6)), a = T[GQ.coreSpin];
      ctx.globalCompositeOperation = "lighter";
      uaXf(cx + Math.cos(a) * g.orbit * z, cy + Math.sin(a) * g.orbit * z, now / 260);
      uaImg(A, 0, 0, zz * (0.9 + 0.08 * Math.sin(now / 120)));
      ctx.globalCompositeOperation = "source-over";
    }
  }
  uaEnd();
}

/* ---------- 宝石を見つけたときの豪華な演出 (ユーザーの指示。game/gem.js の gemBorns) ----------
   kind 0 = ブロックから出た: 光の球がはじけ、光条が回りながら広がり、輪が 2 つ走り、
            大きな宝石がゆっくり昇って消える (あとには飛び散った宝石そのものが残る)
   kind 1 = 自機に吸い込まれた: 同じ絵を小さく・短く (画面のまん中の札は ui/gem.js)
   絵は 3 枚 (光の球・光条・きらめき) と宝石のアイコンだけ。はじめて出たときに焼き、毎フレームは drawImage だけ。
   「演出を控えめにする」(state.fxLow) では 光の球と輪だけにする */
const gemBornArt = { halo: null, rays: null, tw: null, icon: new Array(GEM_N).fill(null) };
const GEM_BORN_TW = 7;   // まわりのきらめきの数

function drawGemBorn(now){
  const B = gemBorns;
  if (now - B.last >= GEM_BORN_MS) return;
  const low = !!state.fxLow, z = Math.max(zoom, SHIP_MIN_ZOOM * 0.8);
  for (let k = 0; k < GEM_BORN_MAX; k++){
    const age = (now - B.at[k]) / GEM_BORN_MS;
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(B.x[k]), y = toScreenY(B.y[k]);
    if (x < -260 || y < -260 || x > CW + 260 || y > CH + 260) continue;
    const big = B.kind[k] === 0, R = (big ? 86 : 52) * z;
    const ease = 1 - Math.pow(1 - age, 3), fade = 1 - age * age, pop = Math.min(1, age * 9);
    ctx.globalCompositeOperation = "lighter";
    // 光の球 (はじめはまぶしく、すぼまりながら消える)
    if (!gemBornArt.halo) gemBornArt.halo = svgBake("fx/gem_halo", 2.2);
    ctx.globalAlpha = fade * (big ? 0.95 : 0.7);
    uaXf(x, y, 0);
    uaImg(gemBornArt.halo, 0, 0, R * (0.3 + ease * 0.75) / 62);
    // 光条 (回りながら広がる)
    if (!low){
      if (!gemBornArt.rays) gemBornArt.rays = svgBake("fx/gem_rays", 2.2);
      ctx.globalAlpha = pop * (1 - ease) * (big ? 1 : 0.8);
      uaXf(x, y, (big ? 1 : -1) * age * 1.3);
      uaImg(gemBornArt.rays, 0, 0, R * (0.35 + ease * 1.05) / 62);
    }
    uaEnd();
    // まわりのきらめき (角度は番号から決める = 乱数も配列も使わない)
    if (!low){
      if (!gemBornArt.tw) gemBornArt.tw = svgBake("fx/gem_twinkle", 4);
      for (let q = 0; q < GEM_BORN_TW; q++){
        const a = (k * 1.7 + q * 2.693), d = R * (0.45 + ease * 0.95) * (0.7 + (q % 3) * 0.18);
        const tw = Math.max(0, Math.sin(age * Math.PI) * (0.55 + 0.45 * Math.sin(now / 90 + q * 2.1)));
        if (tw <= 0.05) continue;
        ctx.globalAlpha = tw * fade;
        uaXf(x + Math.cos(a) * d, y + Math.sin(a) * d, a);
        uaImg(gemBornArt.tw, 0, 0, z * (big ? 1.5 : 1) * (0.9 + (q % 2) * 0.5));
      }
      uaEnd();
    }
    ctx.globalCompositeOperation = "source-over";
    // 走る輪 (2 本目は少し遅れて)
    for (let q = 0; q < (big ? 2 : 1); q++){
      const t = (age - q * 0.16) / (1 - q * 0.16);
      if (t <= 0 || t >= 1) continue;
      const e = 1 - Math.pow(1 - t, 3);
      ctx.strokeStyle = q ? `rgba(255,255,255,${(0.5 * (1 - t)).toFixed(3)})` : `rgba(185,154,255,${(0.75 * (1 - t)).toFixed(3)})`;
      ctx.lineWidth = (q ? 1.6 : 2.6) * (1 - t) + 0.5;
      ctx.beginPath(); ctx.arc(x, y, Math.max(3, R * (0.25 + e * 1.35)), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.lineWidth = 1;
    // 大きな宝石 (出た時だけ。ゆっくり昇って、回って、消える)
    if (big){
      const gi = B.gi[k], key = GEM_KEYS[gi];
      const A = gemBornArt.icon[gi] || (gemBornArt.icon[gi] = svgBake("gem/" + key, 3.5));
      if (A && A.ready){
        // 絵は 48x48 (左上が原点) なので、中心に置くために半分ずらす。半径はブロック 2 つぶん → 1 つぶん
        const rad = z * (26 - 14 * ease), sc = rad / 24, rise = -R * 0.5 * ease;
        ctx.globalAlpha = Math.min(1, pop * 1.2) * (age < 0.6 ? 1 : 1 - (age - 0.6) / 0.4);
        uaXf(x, y + rise, Math.sin(age * 3.4) * 0.22);
        uaImg(A, -24 * sc, -24 * sc, sc);
        uaEnd();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
}
