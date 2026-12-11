"use strict";
/* =========================================================
   render/museum.js - 化石の博物館・化石ボット・三葉虫の削り跡と印を描く (絵は svg/fossil.js。動きは game/fossil.js・game/fossil-bot.js)

   博物館: 宇宙基地の上 (MUS_DY) にゆっくり上下して浮かぶ。陳列ケースの中に、見つけた部位だけ骨になった標本
     (見つけていない部位は青写真)。標本は部位のビットごとに初めて出たときに焼く (16 通り × 4 種類まで)。
     見つけたばかりの種類のケースは光り、太古の目覚めのあとは金の光とオーロラ・まんなかの卵がかえる
   化石ボット: EQUIP_ART に drawBot を足す (render/art.js と同じ形)。動く部分はコマを切り替える
   三葉虫: 層削ぎの削り跡 (面にそって光る線) と、弱点看破の印 = 装甲が消えているブロック (素材の色の菱形が脈打つ)。ミニマップにも点 (weakMinimap)
   化石の部位を見つけた所から、骨のアイコンが浮かんで消える (drawFossilFx)
   ========================================================= */

const museumArt = { hall: [null, null], egg: [null, null], glass: null, spec: {} };

function drawMuseum(now){
  const S = zoom, sx = toScreenX(BASE_X), sy = toScreenY(BASE_Y + MUS_DY) + Math.sin(now / 1300) * 2 * S;
  if (sx + (MUS_HALF_W + 40) * S < 0 || sx - (MUS_HALF_W + 40) * S > CW || sy + (MUS_BOT + 40) * S < 0 || sy + (MUS_TOP - 40) * S > CH) return;
  const on = state.fosWoke ? 1 : 0, M = museumArt;
  uaXf(sx, sy, 0);
  uaImg(M.hall[on] || (M.hall[on] = svgBake("fos/museum", 2, { on: !!on })), 0, 0, S);
  const fresh = (now - fossil.at) / 2400;
  for (let k = 0; k < FOSSILS.length; k++){
    const f = FOSSILS[k], have = fosMask(f.key), glow = on && have === FOS_FULL, key = f.key + have + (glow ? "g" : "");
    const cx = MUS_CASE_X[k] * S, cy = MUS_CASE_Y * S;
    // 見つけたばかり: ケースが金に光る
    if (fresh >= 0 && fresh < 1 && fossil.sp === f.key){
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 * (1 - fresh) * (0.7 + 0.3 * Math.sin(now / 90));
      ctx.fillStyle = "#ffd27a"; ctx.fillRect(cx - MUS_CASE_HW * S, cy - MUS_CASE_HH * S, MUS_CASE_HW * 2 * S, MUS_CASE_HH * 2 * S);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    uaImg(M.spec[key] || (M.spec[key] = svgBake("fos/" + f.key, 2, { have, glow }, key)), cx, cy, S * MUS_SPEC_S);
    uaImg(M.glass || (M.glass = svgBake("fos/glass", 1.5)), cx, cy, S);
  }
  // まんなかの太古の卵 (かえったら上下に浮かび、金の光が脈打つ)
  if (on){
    const w = (now - fossil.wakeAt) / 3000;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now / 500) + (w >= 0 && w < 1 ? 0.6 * (1 - w) : 0);
    ctx.fillStyle = "#ffd27a"; ctx.beginPath(); ctx.arc(0, MUS_EGG_Y * S, (34 + (w >= 0 && w < 1 ? w * 200 : 0)) * S, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  uaImg(M.egg[on] || (M.egg[on] = svgBake("fos/egg", 3, { on: !!on })), 0, (MUS_EGG_Y + (on ? Math.sin(now / 900) * 2 : 0)) * S, S);
  uaEnd();
}

/* ---------- 化石の部位を見つけた: 骨のアイコンが浮かんで消える ---------- */
let fosIconArt = null;
function drawFossilFx(now){
  const t = (now - fossil.at) / 1800;
  if (t < 0 || t >= 1) return;
  const x = toScreenX(fossil.x), y = toScreenY(fossil.y) - t * 46, s = 1.1 + Math.min(1, t * 5) * 0.5;
  ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.6 * (1 - t);
  ctx.fillStyle = "#ffd27a"; ctx.beginPath(); ctx.arc(x, y, 18 * s, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = Math.min(1, (1 - t) * 3);
  uaXf(x, y, 0); uaImg(fosIconArt || (fosIconArt = svgBake("ui/fossil", 4)), -12 * s, -12 * s, s); uaEnd();
  ctx.globalAlpha = 1;
}

/* ---------- 三葉虫: 層削ぎの削り跡と、弱点看破の印 ---------- */
function drawTrilo(now){
  const T = trilo;
  // 削り跡: 削った列の端から端まで、シアンの線が光って消える
  ctx.lineCap = "round";
  for (let h = 0; h < TRILO_CUT_MAX; h++){
    const a = (now - T.at[h]) / TRILO_CUT_MS;
    if (a < 0 || a >= 1) continue;
    ctx.globalAlpha = 0.75 * (1 - a); ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = Math.max(1.5, (BS * 0.5 - a * BS * 0.3) * zoom);
    ctx.beginPath(); ctx.moveTo(toScreenX(T.x0[h]), toScreenY(T.y0[h])); ctx.lineTo(toScreenX(T.x1[h]), toScreenY(T.y1[h])); ctx.stroke();
  }
  ctx.lineCap = "butt"; ctx.lineWidth = 1; ctx.globalAlpha = 1;
  // 弱点看破の印 (装甲が消えているブロック)
  const keep = weakKeep(), h0 = BS * zoom * 0.62, beat = 0.55 + 0.45 * Math.sin(now / 260);
  for (let k = 0; k < WEAK_MAX; k++){
    if (!weakAlive(k, now, keep)) continue;
    const i = T.i[k], x = toScreenX(g2w(i % D) + BS / 2), y = toScreenY(g2w((i / D) | 0) + BS / 2);
    if (x < -20 || x > CW + 20 || y < -20 || y > CH + 20) continue;
    const fade = Math.min(1, (keep * 1000 - (now - T.t[k])) / 2000), h = Math.max(5, h0) * (0.9 + 0.12 * beat);
    ctx.globalAlpha = (0.5 + 0.5 * beat) * fade; ctx.strokeStyle = MATS[ORIG[i]].color; ctx.lineWidth = Math.max(1.5, 2 * zoom);
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + h, y); ctx.lineTo(x, y + h); ctx.lineTo(x - h, y); ctx.closePath(); ctx.stroke();
    ctx.globalAlpha = 0.8 * fade; ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}
// ミニマップの点 (ui/minimap.js。c = 中心・k = 倍率)
function weakMinimap(g, c, k, now){
  const T = trilo, keep = weakKeep();
  for (let q = 0; q < WEAK_MAX; q++){
    if (!weakAlive(q, now, keep)) continue;
    const i = T.i[q];
    g.fillStyle = MATS[ORIG[i]].color;
    g.fillRect(c + (g2w(i % D) + BS / 2) * k - 1, c + (g2w((i / D) | 0) + BS / 2) * k - 1, 2, 2);
  }
}

/* ---------- 化石ボット (render/art.js の EQUIP_ART と同じ形) ---------- */
Object.assign(EQUIP_ART, {
  /* 三葉虫: 壁に取り付いて岩の面を向き、足を動かす。削り跡は drawTrilo */
  bot_trilo: {
    f: [svgBake("equip/bot_trilo", 6, { f: 0 }), svgBake("equip/bot_trilo", 6, { f: 1 })], L: [[], []],
    drawBot(now, b){
      const S = shipPx() * fosSize(EQUIPS.bot_trilo), x = toScreenX(b.x), y = toScreenY(b.y) + Math.sin(now / 400 + b.k * 2) * S;
      const t = awakeTier(EQUIPS.bot_trilo), fi = (b.spin * 2 | 0) & 1;   // (進化の段の絵: svg/awake-fossil.js)
      uaXf(x, y, b.wa); uaImg(t ? tierArt(this.L[fi], t, "equip/bot_trilo", 6, { f: fi }, "f" + fi) : this.f[fi], 0, 0, S); uaEnd();
    },
  },
  /* アンモナイト: 腕をゆらし、殻は少し傾く。飲んでいる間は水のしずくが渦を巻いて口へ吸い込まれ、まわりが青く光る */
  bot_ammo: {
    f: [svgBake("equip/bot_ammo", 6, { f: 0 }), svgBake("equip/bot_ammo", 6, { f: 1 })], L: [[], []],
    drawBot(now, b){
      const S = shipPx() * fosSize(EQUIPS.bot_ammo), x = toScreenX(b.x), y = toScreenY(b.y) + Math.sin(now / 450 + b.k * 2) * 1.2 * S;
      const sw0 = (now - b.zapAt) / 420;
      if (sw0 >= 0 && sw0 < 1){   // 吸い込まれる水
        const cx = toScreenX(b.bolt[0]), cy = toScreenY(b.bolt[1]);
        for (let j = 0; j < 7; j++){
          const p = (sw0 * 1.6 + j * 0.13) % 1, q = 1 - p, sw = Math.sin(p * 9 + j) * 6 * S * q;
          const px = cx + (x - cx) * p + (y - cy) / (Math.hypot(x - cx, y - cy) || 1) * sw, py = cy + (y - cy) * p - (x - cx) / (Math.hypot(x - cx, y - cy) || 1) * sw;
          ctx.globalAlpha = 0.85 * (1 - sw0); ctx.fillStyle = j % 3 ? "#5aa9ff" : "#e9f6ff";
          ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, (1.6 - p) * S), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (b.pull > 0.05){
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.35 * b.pull;
        ctx.fillStyle = "#5aa9ff"; ctx.beginPath(); ctx.arc(x, y, 11 * S, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      uaXf(x, y, clamp(b.vx * 0.001, -0.25, 0.25) + Math.sin(b.spin) * 0.08, b.face, 1);
      const t = awakeTier(EQUIPS.bot_ammo), fi = (now / (b.pull > 0.3 ? 110 : 260) | 0) & 1;
      uaImg(t ? tierArt(this.L[fi], t, "equip/bot_ammo", 6, { f: fi }, "f" + fi) : this.f[fi], 0, 0, S);
      uaEnd();
    },
  },
  /* 翼竜: 羽ばたく (上 → 横 → 下 → 横)。運んでいる間は足に素材をつかみ、速く羽ばたく */
  bot_ptera: {
    f: [0, 1, 2].map(f => svgBake("equip/bot_ptera", 6, { f })), L: [[], [], []],
    drawBot(now, b){
      const S = shipPx() * fosSize(EQUIPS.bot_ptera), x = toScreenX(b.x), y = toScreenY(b.y);
      uaXf(x, y, clamp(b.vy * 0.0007, -0.35, 0.35) * b.face, b.face, 1);
      if (b.fos === 1 && b.fosM){
        const A = dropArt[b.fosM] || (dropArt[b.fosM] = svgBake("mat/" + MATS[b.fosM].key, 2.5)), s = S * 0.2;
        uaImg(A, -24 * s - 1 * S, 4 * S, s);
      }
      const t = awakeTier(EQUIPS.bot_ptera), fi = [0, 1, 2, 1][(b.spin | 0) & 3];
      uaImg(t ? tierArt(this.L[fi], t, "equip/bot_ptera", 6, { f: fi }, "f" + fi) : this.f[fi], 0, 0, S);
      uaEnd();
    },
  },
  /* ティラノ: 足を動かし、かむ前にあごを大きく開いて、かむ瞬間に閉じる (かんだ所に白い光)。足の下にシアンの噴射 (よみがえりの技術) */
  bot_rex: {
    f: [svgBake("equip/bot_rex", 6, { f: 0 }), svgBake("equip/bot_rex", 6, { f: 1 })],
    jaw: svgBake("equip/bot_rex_jaw", 7), L: [[], []], J: [],
    drawBot(now, b){
      const S = shipPx() * fosSize(EQUIPS.bot_rex), x = toScreenX(b.x), y = toScreenY(b.y) + Math.sin(now / 380 + b.k * 2) * S;
      const bit = (now - b.zapAt) / 180;
      if (bit >= 0 && bit < 1){   // かみ砕いた光
        const cx = toScreenX(fosCutX(b)), cy = toScreenY(fosCutY(b));
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.8 * (1 - bit);
        ctx.strokeStyle = "#fffdf2"; ctx.lineWidth = Math.max(1, 2 * zoom);
        ctx.beginPath(); ctx.arc(cx, cy, (6 + bit * 14) * S, 0, Math.PI * 2); ctx.stroke();
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
      }
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now / 50);
      ctx.fillStyle = "#7df9ff"; ctx.beginPath(); ctx.ellipse(x - b.face * 1.2 * S, y + 10 * S, 4.4 * S, 1.6 * S, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      const run = Math.hypot(b.vx, b.vy) > 30 ? (now / 140 | 0) & 1 : 0;
      const open = b.target >= 0 ? clamp((0.3 - b.hitT) / 0.3, 0, 1) : 0.08 + 0.06 * Math.sin(now / 600);
      uaXf(x, y, b.pull * 0.12 * b.face, b.face, 1);
      const t = awakeTier(EQUIPS.bot_rex);
      uaImg(t ? tierArt(this.L[run], t, "equip/bot_rex", 6, { f: run }, "f" + run) : this.f[run], 0, 0, S);
      uaEnd();
      // 下あご (付け根で回して開く)
      const hx = x + 7.6 * S * b.face, hy = y - 4.6 * S + b.pull * 0;
      uaXf(hx, hy, open * 0.75 * b.face, b.face, 1); uaImg(t ? tierArt(this.J, t, "equip/bot_rex_jaw", 7) : this.jaw, 0, 0, S); uaEnd();
    },
  },
});
// ティラノがかんだ所 (狙っていたブロックの中心。無ければ自分の前)
const fosCutX = b => b.target >= 0 ? g2w(b.target % D) + BS / 2 : b.x + b.face * 14;
const fosCutY = b => b.target >= 0 ? g2w((b.target / D) | 0) + BS / 2 : b.y;
