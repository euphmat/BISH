"use strict";
/* =========================================================
   render/gem-fx.js - 宝石 (ジェム) の効果を描く (game/gem.js のリングと、機体に付く小さな武器)

   - 絵は js/svg/gem-fx.js と、もとの装備から使い回すもの (水の弾 = fx/water_drop・砂の弾 = fx/sand_grain …)。
     GEM_FX_ART は game/gem.js の GEM_FX と同じ番号の並び: [アセットの名前, 半径 (絵の単位), 向き (0 = 回す / 1 = 進む向き), 光らせるか]
   - 機体に付く小さな武器 (小ドリル・小さな刃・分銅) は gem/bit・gem/edge・gem/weight。
     場所は data/gem.js の数字 (reach・side・at・orbit) から、game/gem.js と同じように出す
   - はじめて出たときに 1 回だけ焼き、毎フレームは drawImage だけ。毎フレーム配列もオブジェクトも作らない。画面の外は描かない
   - render/draw.js の drawEquipWorld から 1 回ずつ呼ぶ (自機とサブ機の分をまとめて)
   ========================================================= */

const GEM_FX_ART = [
  ["fx/gem_shine", 16, 0, 1], ["fx/water_drop", 3, 1, 0], ["fx/water_splash", 11, 0, 0], ["fx/ice_hit", 11, 0, 1], ["fx/prism_hit", 9, 0, 1],
  ["fx/sand_grain", 2.2, 1, 0], ["fx/sand_puff", 9, 0, 0], ["fx/gem_coral", 5, 0, 0], ["fx/snow_ball", 11, 0, 0], ["fx/snow_burst", 16, 0, 0],
  ["fx/gem_bolt", 12, 0, 1], ["fx/gem_bite", 12, 0, 0], ["fx/gem_ghost", 8, 1, 1], ["fx/awk_pod", 3.2, 0, 0], ["fx/seed_burst", 15, 0, 0],
  ["fx/gem_flame", 12, 1, 1], ["fx/gem_crush", 14, 0, 0], ["fx/gem_heal", 12, 0, 1], ["fx/gem_ward", 16, 0, 1],
];
const gemFxBaked = new Array(GEM_FX_ART.length).fill(null);
const gemFxImg = f => gemFxBaked[f] || (gemFxBaked[f] = svgBake(GEM_FX_ART[f][0], GEM_FX_ART[f][1] < 8 ? 8 : 4));
// 機体に付く小さな武器の絵 (はじめて要るときに焼く)。小ドリルは回転の 4 コマ
const GEM_BIT_FRAMES = 4;
const gemPartArt = { bit: null, edge: null, weight: null, link: null, vine: null };

function drawGem(now){
  drawGemParts(now);
  const S = gemShots, F = gemFx, A = gemArcs, m = 80;
  const fxOn = now - F.last < 1400, arcOn = now - A.last < GEM_ARC_MS;
  if (!S.n && !fxOn && !arcOn) return;
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM * 0.7);
  // 広がって消えるもの
  if (fxOn) for (let k = 0; k < GEM_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), R = F.r[k] * z * 1.3;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const f = F.fx[k], D = GEM_FX_ART[f], ease = 1 - (1 - age) * (1 - age);
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 - age * age;
    uaXf(x, y, F.a[k] + age * (f === GEM_FX.shine ? 1.2 : 0.4));
    uaImg(gemFxImg(f), 0, 0, z * F.r[k] / D[1] * (0.55 + 0.6 * ease));
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  // 飛ぶもの
  if (S.n) for (let i = 0; i < GEM_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    const x = toScreenX(S.x[i]), y = toScreenY(S.y[i]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = S.fx[i], D = GEM_FX_ART[f];
    uaXf(x, y, D[2] === 1 ? Math.atan2(S.vy[i], S.vx[i]) : S.spin[i]);
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    uaImg(gemFxImg(f), 0, 0, zz * Math.max(S.r[i], 3) / D[1]);
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  uaEnd();
  if (arcOn) drawGemArcs(now);
}

/* 線: 0 = 雷 (折れ線がちらつく) / 1 = 跳ね返る光 (まっすぐな帯) / 2 = 蔦 (伸ばして描く) */
function drawGemArcs(now){
  const A = gemArcs, flick = Math.floor(now / 45), z = zoom;
  for (let h = 0; h < GEM_ARC_MAX; h++){
    const age = (now - A.at[h]) / GEM_ARC_MS;
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(A.x0[h]), y0 = toScreenY(A.y0[h]), x1 = toScreenX(A.x1[h]), y1 = toScreenY(A.y1[h]);
    if (Math.max(x0, x1) < -60 || Math.max(y0, y1) < -60 || Math.min(x0, x1) > CW + 60 || Math.min(y0, y1) > CH + 60) continue;
    const typ = A.typ[h], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, fade = 1 - age;
    if (typ === 2){   // 蔦: 伸びて、縮んで消える
      const grow = Math.min(1, age * 4), wl = len * grow / z;
      if (!gemPartArt.vine) gemPartArt.vine = svgBake("fx/gem_vine", 5);
      ctx.globalAlpha = fade;
      uaXf(x0, y0, Math.atan2(dy, dx), z * wl / 16, z * (0.8 + 0.2 * grow));
      uaImg(gemPartArt.vine, 0, 0, 1);
      uaEnd();
      continue;
    }
    ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.globalAlpha = fade;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    if (typ === 0){
      for (let k = 1; k < 6; k++){
        const t = k / 6, off = Math.sin(h * 7.3 + k * 3.1 + flick * 1.7) * len * 0.12;
        ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
      }
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = "rgba(190,210,255,.35)"; ctx.lineWidth = Math.max(3, 8 * z); ctx.stroke();
      ctx.strokeStyle = "rgba(220,240,255,.85)"; ctx.lineWidth = Math.max(1.5, 3 * z); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, 1.2 * z); ctx.stroke();
    } else {
      ctx.lineTo(x1, y1);
      const w = Math.max(z, SHIP_MIN_ZOOM) * (1 - 0.5 * age);
      ctx.strokeStyle = "rgba(170,120,255,.3)"; ctx.lineWidth = 9 * w; ctx.stroke();
      ctx.strokeStyle = "rgba(226,190,255,.7)"; ctx.lineWidth = 4 * w; ctx.stroke();
      ctx.strokeStyle = "#fdf6ff"; ctx.lineWidth = 1.5 * w; ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}

/* 機体に付く小さな武器 (小ドリル・小さな刃・分銅)。船の座標系で (前, ±横) に置く */
function drawGemParts(now){
  if (!gemAnyOn) return;
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM);
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s];
    if (!c.active() || c.docked()) continue;
    const b = c.body, cx = toScreenX(b.x), cy = toScreenY(b.y);
    if (cx < -140 || cy < -140 || cx > CW + 140 || cy > CH + 140) continue;
    const eq = c.eq(), nose = EQUIPS[eq.nose], wing = EQUIPS[eq.wing];
    // 小ドリル (砂利晶): 機首の外の両側で回る
    if (nose && GEM_BITS[nose.gemI] && gemOn(nose, GEMS.gravel)){
      const g = GEMS.gravel, fi = Math.floor(c.drill.spin * 1.6 + now / 60) % GEM_BIT_FRAMES;
      if (!gemPartArt.bit) gemPartArt.bit = new Array(GEM_BIT_FRAMES).fill(null);
      const A = gemPartArt.bit[fi] || (gemPartArt.bit[fi] = svgBake("gem/bit", 5, { off: fi }, "f" + fi));
      uaXf(cx, cy, b.angle);   // 機体の座標系 (+x が機首)
      for (let q = -1; q <= 1; q += 2) uaImg(A, (g.reach - 8) * zz, g.side * q * zz, zz * 0.95);
    }
    // 小さな刃 (翠葉晶): 両翼の外で回る
    if (wing && GEM_BITS[wing.gemI]){
      const bits = GEM_BITS[wing.gemI], le = GEMS.leaves, be = GEMS.bedrock;
      if (bits & le.bit){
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
        const ph = c.gem[GQ.spin], n = Math.max(3, Math.round(be.orbit / 9));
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
