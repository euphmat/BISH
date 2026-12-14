"use strict";
/* =========================================================
   render/art-deep.js - 掘り進んだ先の素材 (銅鉱石・水晶・苔石・岩盤) の武器をキャンバスに描く (ユーザーの指示で足した武器)

   きまりは render/art.js と同じ: 絵 (svg/equip-deep.js) は焼いておき、毎フレームは drawImage と線だけ。毎フレーム配列やオブジェクトを作らない
     EQUIP_ART.drill_copper / ray_prism / bomb_moss / hammer_bedrock (機体に付く部分)
     drawVolt    = 導線ドリルの電気が走った道すじ (game/volt.js の voltArcs)
     drawPrisms  = プリズム砲の跳ね返る光線 (船ごとの c.guns.nose の折れ線) / drawMirrors = ミラーボール (覚醒の段 3)
     drawMoss    = 苔の灯・飛ぶ胞子・苔の灯で回復している船の光 (game/moss.js)
     drawHammers = 機体のまわりを回る岩盤ハンマーと鎖・星の環 (game/hammer.js。ハンマーはワールドの位置にある)
   どれも render/draw.js の drawEquipWorld から 1 回だけ呼ぶ (自機とサブ機の分をまとめて)
   ========================================================= */

Object.assign(EQUIP_ART, {
  /* 導線ドリル: スターター・ドリルと同じく 6 コマで回り、削っている間は震え、先端が電気で光る */
  drill_copper: {
    frames: Array.from({ length: DRILL_FRAMES }, (_, f) => svgBake("equip/drill_copper", 4.5, { off: f * DRILL_PITCH / DRILL_FRAMES }, "f" + f)),
    tf: [null, [], [], []],   // 覚醒の段ごとのコマ (テスラの輪 → 2 本のレール → 雷の槍)
    spark: svgBake("equip/drill_spark", 4),
    draw(slot, S, now, c){
      const w = c.drill, fi = Math.floor(w.spin) % DRILL_FRAMES, t = awakeTier(EQUIPS.drill_copper), F = t ? this.tf[t] : this.frames;
      const A = F[fi] || (F[fi] = svgBake("equip/drill_copper" + AWK_SUFFIX[t], 4.5, { off: fi * DRILL_PITCH / DRILL_FRAMES }, "f" + fi));
      const jx = w.on && !state.fxLow ? (Math.random() - 0.5) * 0.5 * S : 0;
      uaImg(A, slot.x * S + jx, slot.y * S, S);
      if (w.heat > 0.02){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = w.heat * (0.7 + 0.3 * Math.sin(now / 27));
        uaImg(this.spark, (slot.x + CU_TIP[t]) * S + jx, slot.y * S, S * (0.7 + w.heat * 0.7));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* プリズム砲: 機首の水晶。撃つと口元に虹がはじける。光線そのものは drawPrisms */
  ray_prism: {
    body: svgBake("equip/ray_prism", 4.5),
    tb: [null, null, null, null],   // 覚醒の段ごと (双晶 → 虹の輪 → 光の冠)
    flash: svgBake("fx/prism_hit", 4),
    draw(slot, S, now, c){
      const g = c.guns.nose, kick = g.flash * g.flash * 0.35 * S, t = awakeTier(EQUIPS.ray_prism);
      uaImg(t ? tierArt(this.tb, t, "equip/ray_prism", 4.5) : this.body, slot.x * S - kick, slot.y * S, S);
      if (g.flash > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = g.flash;
        uaImg(this.flash, (slot.x + PRISM_TIP) * S - kick, 0, S * (0.35 + 0.35 * g.flash));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
  /* 苔の灯: 土爆弾と同じ台に苔の玉が 2 つ。はじけ方は drawBombs (burst)、胞子と苔の灯は drawMoss */
  bomb_moss: {
    key: "bomb_moss", ballName: "equip/moss_ball", tb: [null, null, null, null],   // 覚醒の段ごとの玉 (芽吹き → 苔の灯籠 → 苔の精)
    rack: svgBake("equip/bomb_rack", 4.5),
    ball: svgBake("equip/moss_ball", 5),
    burst: svgBake("fx/moss_burst", 3),
    draw(slot, S, now, c){ drawBombRack(this, slot, S, c); },
  },
  /* 岩盤ハンマー: 両翼に鎖の金具。ハンマーと鎖は機体のまわりを回るので drawHammers (ワールド) */
  hammer_bedrock: {
    mount: svgBake("equip/hammer_mount", 4.5),
    draw(slot, S){
      uaImg(this.mount, slot.x * S, -BLADE_ROOT_Y * S, S);
      uaImg(this.mount, slot.x * S, BLADE_ROOT_Y * S, S);
    },
  },
});
// render/art.js が先に作った番号の並びに、ここで足した分を入れる
for (const k of BOMB_KEYS) BOMB_ART[EQUIPS[k].bombI] = EQUIP_ART[k];
for (const k of GUN_KEYS) GUN_ART[EQUIPS[k].shotI] = EQUIP_ART[k];

/* ---------- 導線ドリルの電気 ----------
   ブロックの中心から中心へ、ちらつく折れ線 (銅色の光 → 青白い帯 → 白い芯)。飛び火は金色。走った先のブロックが光る */
let voltArt = null;
function drawVolt(now){
  const A = voltArcs;
  if (now - A.last >= VOLT_ARC_MS) return;
  if (!voltArt) voltArt = svgBake("fx/volt_spark", 4);
  const flick = Math.floor(now / 40), z = zoom;
  ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let h = 0; h < VOLT_ARC_MAX; h++){
    const age = (now - A.at[h]) / VOLT_ARC_MS;
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(A.x0[h]), y0 = toScreenY(A.y0[h]), x1 = toScreenX(A.x1[h]), y1 = toScreenY(A.y1[h]);
    if (Math.max(x0, x1) < -40 || Math.max(y0, y1) < -40 || Math.min(x0, x1) > CW + 40 || Math.min(y0, y1) > CH + 40) continue;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, fade = 1 - age;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let k = 1; k < 4; k++){
      const t = k / 4, off = Math.sin(h * 5.1 + k * 2.3 + flick * 1.9) * len * 0.22;
      ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
    }
    ctx.lineTo(x1, y1);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = A.jump[h] ? "rgba(255,200,80,.4)" : "rgba(255,140,60,.32)"; ctx.lineWidth = Math.max(3, 7 * z); ctx.stroke();
    ctx.strokeStyle = A.jump[h] ? "rgba(255,236,150,.9)" : "rgba(170,250,255,.9)"; ctx.lineWidth = Math.max(1.4, 2.6 * z); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(0.8, z); ctx.stroke();
    if (voltArt.ready){ ctx.globalAlpha = fade * fade; uaXf(x1, y1, h); uaImg(voltArt, 0, 0, z * (0.7 + 0.5 * age)); uaEnd(); }
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}

/* ---------- プリズム砲の光線 ----------
   折れ線の区間ごとに虹の色を変え、3 本の帯 (広い光・色の帯・白い芯) を重ねる。跳ね返った所に虹がはじける */
const PRISM_GLOW = DP_RAINBOW.map(c => `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},.3)`);
let prismArt = null;
function drawPrisms(now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s], g = c.guns.nose, age = (now - g.pAt) / PRISM_MS;
    if (age < 0 || age >= 1 || !c.active()) continue;
    if (!prismArt) prismArt = { hit: svgBake("fx/prism_hit", 4) };
    const z = Math.max(zoom, SHIP_MIN_ZOOM), fade = 1 - age * age, w = (1.05 - 0.45 * age) * z;
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = fade;
    /* 10 本ぶんの区間を、色と帯 (広い光・色の帯・白い芯) ごとに 1 つの道にまとめて描く (描画命令を増やさない) */
    for (let layer = 0; layer < 3; layer++){
      ctx.lineWidth = (layer === 0 ? 9 : layer === 1 ? 3.4 : 1.3) * w;
      for (let q = 0; q < DP_RAINBOW.length; q++){
        ctx.strokeStyle = layer === 0 ? PRISM_GLOW[q] : layer === 1 ? DP_RAINBOW[q] : "#ffffff";
        ctx.beginPath();
        for (let beam = 0; beam < PRISM_BEAMS; beam++){
          const n = g.pNs[beam], o = beam * PRISM_PTS;
          for (let k = 0; k + 1 < n; k++){
            if (layer < 2 && (beam + k) % DP_RAINBOW.length !== q) continue;
            const x0 = toScreenX(g.pX[o + k]), y0 = toScreenY(g.pY[o + k]), x1 = toScreenX(g.pX[o + k + 1]), y1 = toScreenY(g.pY[o + k + 1]);
            if (Math.max(x0, x1) < -40 || Math.max(y0, y1) < -40 || Math.min(x0, x1) > CW + 40 || Math.min(y0, y1) > CH + 40) continue;
            ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
          }
        }
        ctx.stroke();
        if (layer === 2) break;   // 白い芯は色ごとに分けない
      }
    }
    for (let beam = 0; beam < PRISM_BEAMS; beam++){   // 虹のはじけは各光線の先だけ (10 本ぶん全部の跳ねた所に出すと重い・うるさい)
      const n = g.pNs[beam], o = beam * PRISM_PTS;
      if (n < 2) continue;
      uaXf(toScreenX(g.pX[o + n - 1]), toScreenY(g.pY[o + n - 1]), beam * 1.3 + now / 200);
      uaImg(prismArt.hit, 0, 0, z * (0.5 + 0.6 * age) * 0.8);
    }
    uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
  }
}
// ミラーボール: 回る水晶の玉と、まわりへ放つ虹の光
let mirrorArt = null;
function drawMirrors(now){
  const M = mirrors;
  if (!M.n) return;
  if (!mirrorArt) mirrorArt = svgBake("fx/mirror_ball", 5);
  const z = zoom;
  for (let i = 0; i < MIRROR_MAX; i++){
    if (M.left[i] <= 0) continue;
    const x = toScreenX(M.x[i]), y = toScreenY(M.y[i]), R = M.len[i] * z;
    if (x < -R || y < -R || x > CW + R || y > CH + R) continue;
    const fade = Math.min(1, (M.life[i] - M.left[i]) * 6, M.left[i] / 0.3);
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (let k = 0; k < M.nr[i]; k++){
      const j = i * MIRROR_RAYS + k, q = (k + i) % DP_RAINBOW.length;
      ctx.globalAlpha = fade * (0.55 + 0.45 * Math.sin(now / 50 + k * 1.7));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(toScreenX(M.ex[j]), toScreenY(M.ey[j]));
      ctx.strokeStyle = PRISM_GLOW[q]; ctx.lineWidth = Math.max(2, 6 * z); ctx.stroke();
      ctx.strokeStyle = DP_RAINBOW[q]; ctx.lineWidth = Math.max(1, 1.8 * z); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = fade; ctx.lineCap = "butt"; ctx.lineWidth = 1;
    uaXf(x, y, M.ang[i]); uaImg(mirrorArt, 0, 0, Math.max(z, SHIP_MIN_ZOOM) * 1.2 * (0.6 + 0.4 * fade)); uaEnd();
    ctx.globalAlpha = 1;
  }
}

/* ---------- 苔の灯 ----------
   灯: やわらかい黄緑の光 (足して光らせる) と、光る球の付いた苔の株 (床 = 星の中心の向き)。ともってすぐと消える前は薄く
   胞子: 光る粒。回復している船: 体のまわりに黄緑の光と、昇る粒 */
let mossArt = null;
function drawMoss(now){
  const P = moss, F = mossFly;
  let heal = false;
  for (let s = 0; s < SHIPS.length; s++) if (P.glow[s] > 0.02) heal = true;
  if (!P.n && !F.n && !heal) return;
  if (!mossArt) mossArt = { lamp: svgBake("fx/moss_lamp", 3), tuft: svgBake("fx/moss_tuft", 5), spore: svgBake("fx/moss_spore", 5) };
  const z = zoom, m = 80;
  if (P.n) for (let i = 0; i < MOSS_MAX; i++){
    if (P.left[i] <= 0) continue;
    const x = toScreenX(P.x[i]), y = toScreenY(P.y[i]), R = P.r[i] * z;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const age = P.life[i] - P.left[i], fade = Math.min(1, age * 3, P.left[i] / 1.5), a = Math.atan2(P.x[i], -P.y[i]);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fade * (0.8 + 0.2 * Math.sin(now / 600 + i * 1.7));
    uaXf(x, y, 0); uaImg(mossArt.lamp, 0, 0, z * P.r[i] / 16 * (P.big[i] ? 1.1 : 1));
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = fade;
    const grow = Math.min(1, age * 2.5);
    uaXf(x, y, a); uaImg(mossArt.tuft, 0, 0, z * (P.big[i] ? 1.5 : 0.9) * (0.4 + 0.6 * grow));
  }
  ctx.globalAlpha = 1;
  if (F.n){
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < MOSS_FLY_MAX; i++){
      if (!F.st[i]) continue;
      const x = toScreenX(F.x[i]), y = toScreenY(F.y[i]);
      if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
      uaXf(x, y, F.t[i] * 6); uaImg(mossArt.spore, 0, 0, Math.max(z, SHIP_MIN_ZOOM * 0.7) * 0.85);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  if (heal){
    ctx.globalCompositeOperation = "lighter";
    for (let s = 0; s < SHIPS.length; s++){
      const g = P.glow[s];
      if (g <= 0.02 || !SHIPS[s].active()) continue;
      const b = SHIPS[s].body, x = toScreenX(b.x), y = toScreenY(b.y), k = Math.max(z, SHIP_MIN_ZOOM);
      ctx.globalAlpha = g * (0.45 + 0.15 * Math.sin(now / 240));
      uaXf(x, y, 0); uaImg(mossArt.lamp, 0, 0, k * 1.1);
      for (let q = 0; q < 4; q++){   // 昇る粒 (位置は時刻と番号から決める)
        const t = (now / 1400 + q * 0.25 + s * 0.13) % 1, up = Math.atan2(b.y, b.x), sw = Math.sin(t * 9 + q * 2) * 6;
        const px = x + (Math.cos(up) * (6 + t * 22) - Math.sin(up) * sw) * k, py = y + (Math.sin(up) * (6 + t * 22) + Math.cos(up) * sw) * k;
        ctx.globalAlpha = g * (1 - t);
        uaXf(px, py, 0); uaImg(mossArt.spore, 0, 0, k * 0.5);
      }
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  uaEnd();
}

/* ---------- 岩盤ハンマー ----------
   機体の中心から、鎖 (輪を交互に寝かせる) が外へ伸び、先にハンマー (+x が外側)。回っている間は少し前の角度に残像。
   星の環 (覚醒の段 3) は外側を逆向きに回る小さな星の石 */
const hamArt = { head: null, th: [null, null, null, null], link: null, star: null };
function drawHammers(now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s];
    if (!c.active() || c.eq().wing !== "hammer_bedrock") continue;
    if (!hamArt.link){ hamArt.head = svgBake("equip/hammer_head", 6); hamArt.link = svgBake("fx/hammer_link", 6); hamArt.star = svgBake("fx/hammer_star", 5); }
    const e = EQUIPS.hammer_bedrock, w = c.blade, R = hammerR(c, e), r = hammerHead(e), n = e.count, t = awakeTier(e), z = zoom;
    const cx = toScreenX(c.body.x), cy = toScreenY(c.body.y), C = awkOf(e, 3), out = (R * (C ? C.k : 1) + r + 20) * z;
    if (cx < -out || cy < -out || cx > CW + out || cy > CH + out) continue;
    const H = t ? tierArt(hamArt.th, t, "equip/hammer_head", 6) : hamArt.head;
    if (C){   // 星の環
      const R2 = R * C.k, a0 = -w.spin * 1.6;
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.25; ctx.strokeStyle = "#c49aff"; ctx.lineWidth = Math.max(1, 1.2 * z);
      ctx.beginPath(); ctx.arc(cx, cy, R2 * z, 0, 6.2832); ctx.stroke();
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
      for (let k = 0; k < C.n; k++){
        const a = a0 + k * 6.283 / C.n;
        uaXf(cx + Math.cos(a) * R2 * z, cy + Math.sin(a) * R2 * z, a * 3); uaImg(hamArt.star, 0, 0, z * C.r / 3.6);
      }
    }
    const L = Math.max(4, R - 7 - r * 0.6), m = clamp(Math.round(L / 3), 3, 22), fast = 1 - w.amp;
    for (let k = 0; k < n; k++){
      const a = w.spin + k * 6.283 / n, ca = Math.cos(a), sa = Math.sin(a);
      // 鎖: 回る向きと逆へ少したわむ
      for (let j = 0; j < m; j++){
        const q = (j + 0.5) / m, d = 7 + L * q, sag = -Math.sin(q * Math.PI) * R * 0.07;
        uaXf(cx + (ca * d - sa * sag) * z, cy + (sa * d + ca * sag) * z, a, 1, j % 2 ? 0.5 : 1);
        uaImg(hamArt.link, 0, 0, z * 1.2);
      }
      const hx = cx + ca * R * z, hy = cy + sa * R * z, hs = z * r / 5.2;
      if (!state.fxLow && fast > 0.3) for (let h = 2; h > 0; h--){   // 残像
        const b = a - h * 0.2;
        ctx.globalAlpha = 0.22 * fast / h;
        uaXf(cx + Math.cos(b) * R * z, cy + Math.sin(b) * R * z, b); uaImg(H, 0, 0, hs);
      }
      ctx.globalAlpha = 1;
      uaXf(hx, hy, a); uaImg(H, 0, 0, hs);
    }
  }
  uaEnd();
}
