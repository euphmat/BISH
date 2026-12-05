"use strict";
/* =========================================================
   render/ship-gauge.js - 自機とサブ機のまわりの計器 (左上のステータス表示の代わり。ユーザーの指示: 左上の HUD は廃止)

   左の弧 = 耐久 / 右の弧 = 積み荷 (どちらも下から満ちる・10 目盛り)。弧の下の端にアイコンと数 (目立ちすぎないように小さく: ユーザーの指示)
   自機の真下 (2 つのアイコンの間) = 経験値のバー。下に Lv と数。積み荷の分 (帰れば入る分) は薄い帯と「+N」
   - いつも控えめに出ている (SG_REST の濃さ)。はっきり出るのは:
       耐久: 掘っている間ずっと (ユーザーの指示。やめても SG_DIG_HOLD の間は残す: ちらつかないように)・
             宇宙基地で修復している間ずっと (ユーザーの指示。満タンになっても SG_DIG_HOLD の間は残す)・そろそろ帰る頃 (riskLevel 1) からずっと・4 分の 1 ずつ減るたびに少しの間
       積み荷: 耐久の弧がはっきり出ている間ずっと (ユーザーの指示: 左右でひと組)・CARGO_NEAR (80%) からずっと・4 分の 1 ずつ増えるたびに少しの間
       経験値: 耐久の弧がはっきり出ている間と、経験値が入ったあと (帰還の集計・レベルアップ) 少しの間 (SG_XP_HOLD)
     救難の間は出さない
   - 耐久の弧: 帰りに要る分に白い線と赤い帯。減った分は白い帯が遅れて追いかける。秒数は出さない (ユーザーの指示)。
               数の横に、深い所では減る速さの倍率 (×3.2)
   - 積み荷の弧: 80% から「あと いくつ」、満載は金色に光る。危ない間は、耐久が尽きたら落とす数 (−N) を赤く
   - サブ機 (ユーザーの指示: サブ機のまわりにも自機と同じように): 同じ形の弧と数 (経験値は無い)。救難の間は出さない。
     濃さの決め方も自機と同じ (掘っている・修復している・耐久が少ない・積み荷 80% ではっきり)。
     優先採掘 (サブ機のスキル) で素材を追いかけている間は、下のまん中 (自機の経験値のバーの所) にその素材のアイコン
   - 遺跡のゴーレム (ユーザーの指示: 積み荷のゲージもある): 積み荷の弧と数だけ (耐久は無い)。積んでいる間ははっきり・空のときは控えめ。
     いっぱいになると金色に光り、基地へ帰る
   字は小さな画像 (札) に焼いておき、変わったときだけ (SG_REDRAW_MS に 1 回まで) 焼き直す (毎フレーム fillText しない)
   ========================================================= */

const SG_A0 = 140 * Math.PI / 180, SG_SPAN = 80 * Math.PI / 180;   // 左の弧の下の端と、弧の長さ (右は左右対称)
const SG_R = 58, SG_HOLD = 1800, SG_DIG_HOLD = 1500, SG_REDRAW_MS = 100;   // 半径 (機体のアート単位)・節目で出ている ms・掘り終わって (修復が終わって) から残る ms・焼き直す間隔
const SG_REST = 0.34;          // ふだんの濃さ (目立ちすぎないように)
const SG_XP_HOLD = 2600;       // 経験値が入ったあと、経験値のバーがはっきり出ている ms
const SG_LW = 132, SG_LH = 18, SG_BAKE = 3;   // 字の札の大きさ (CSS px) と焼く倍率
const SG_FS = "700 9px " + CP_FAM;            // 札の小さい字

// 字の札: t1 (大きい字・色 c1) + t2 (小さい字・薄い色) + t3 (小さい字・色 c3)
const sgLabel = big => ({ cv: null, g: null, t1: null, c1: "", t2: "", t3: "", c3: "", at: -1e9, w: 0, fb: "800 " + big + "px " + CP_FAM });
const sgState = () => ({ hpA: 0, cgA: 0, xpA: 0, hpUntil: -1e9, cgUntil: -1e9, xpUntil: -1e9, hpQ: -1, cgQ: -1, lag: 1, t: 0, gain: -1e9, n: -1, xp: -1, lv: -1, lvAt: -1e9,
  lHp: sgLabel(12), lCg: sgLabel(12), lNote: sgLabel(14), lXp: sgLabel(10) });
const sg = sgState();                                         // 自機
const sgSubs = Array.from({ length: SUB_MAX }, sgState);      // サブ機 (game/sub.js の subs と同じ番号)
const sgGolem = sgState();                                    // 遺跡のゴーレム (積み荷だけ)
const sgV = { hp: 0, need: 0, cp: 0, risk: 0, heal: false, near: false, full: false, lose: 0 };   // 1 機分の値 (使い回す)
const sgDash = [0, 0], sgNoDash = [];
let sgArt = null;

const sgMeasure = (g, t) => { if (!t) return 0; const m = g.measureText(t); return m && m.width > 0 ? m.width : t.length * 6.5; };
function sgSet(L, t1, c1, t2, t3, c3, now){
  if (L.t1 === t1 && L.c1 === c1 && L.t2 === t2 && L.t3 === t3 && L.c3 === c3) return;
  if (L.cv && now - L.at < SG_REDRAW_MS && now >= L.at) return;   // (焼き直しは間をあける)
  if (!L.cv){ L.cv = document.createElement("canvas"); L.g = L.cv.getContext("2d"); L.cv.width = SG_LW * SG_BAKE; L.cv.height = SG_LH * SG_BAKE; }
  const g = L.g, y = SG_LH / 2 + 0.5;
  L.t1 = t1; L.c1 = c1; L.t2 = t2; L.t3 = t3; L.c3 = c3; L.at = now;
  g.setTransform(SG_BAKE, 0, 0, SG_BAKE, 0, 0);
  g.clearRect(0, 0, SG_LW, SG_LH);
  g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 3; g.strokeStyle = "rgba(2,6,10,.88)";
  let x = 3;
  g.font = L.fb; g.strokeText(t1, x, y); g.fillStyle = c1; g.fillText(t1, x, y); x += sgMeasure(g, t1);
  g.font = SG_FS;
  if (t2){ x += 1; g.strokeText(t2, x, y + 1); g.fillStyle = "#a3b8c8"; g.fillText(t2, x, y + 1); x += sgMeasure(g, t2); }
  if (t3){ x += 4; g.strokeText(t3, x, y + 1); g.fillStyle = c3; g.fillText(t3, x, y + 1); x += sgMeasure(g, t3); }
  L.w = Math.min(SG_LW - 6, x - 3);
}
// 札を描く: align = -1 (x で終わる) / 0 (x が真ん中) / 1 (x から始まる)
function sgDrawLabel(L, x, y, align, A){
  if (!L.cv || A < 0.02) return;
  ctx.globalAlpha = A;
  ctx.drawImage(L.cv, (align < 0 ? x - L.w : align > 0 ? x : x - L.w / 2) - 3, y - SG_LH / 2, SG_LW, SG_LH);
}
// 左 (side = -1) / 右 (side = 1) の弧の、下から p0 〜 p1 (0〜1) をなぞる
function sgArc(cx, cy, R, side, p0, p1){
  const a = SG_A0 + SG_SPAN * p0, b = SG_A0 + SG_SPAN * p1;
  ctx.beginPath();
  if (side < 0) ctx.arc(cx, cy, R, a, b); else ctx.arc(cx, cy, R, Math.PI - a, Math.PI - b, true);
  ctx.stroke();
}
function sgTrack(cx, cy, R, side, A){
  ctx.globalAlpha = 0.72 * A; ctx.strokeStyle = "#050c13"; ctx.lineWidth = 9; sgArc(cx, cy, R, side, -0.02, 1.02);
  ctx.globalAlpha = 0.16 * A; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; sgArc(cx, cy, R, side, 0, 1);
}
const sgEase = (a, to, k) => a + (to - a) * k;
// 耐久と積み荷の濃さを決める (自機とサブ機で同じ)。out = 基地の外・work = 掘っている・heal = 修復中・show = 出してよい
function sgAlpha(G, V, out, work, heal, show, now, dt){
  const hq = Math.ceil(V.hp * 4 - 1e-6), cq = Math.floor(V.cp * 4);   // 4 分の 1 ずつの節目で少しの間出す
  if (out && G.hpQ >= 0 && hq < G.hpQ) G.hpUntil = now + SG_HOLD;
  if (heal || (out && work)) G.hpUntil = Math.max(G.hpUntil, now + SG_DIG_HOLD);   // 修復中・掘っている間
  if (out && G.cgQ >= 0 && cq > G.cgQ) G.cgUntil = now + SG_HOLD;
  G.hpQ = out ? hq : -1; G.cgQ = out ? cq : -1;
  G.lag = out && G.lag > V.hp ? Math.max(V.hp, G.lag - (0.02 + (G.lag - V.hp) * 1.6) * dt) : V.hp;
  const ease = Math.min(1, dt * 7), hpOn = V.risk >= 1 || now < G.hpUntil;
  G.hpA = sgEase(G.hpA, show ? (hpOn ? 1 : SG_REST) : 0, ease);
  G.cgA = sgEase(G.cgA, show ? (hpOn || (out && (V.near || now < G.cgUntil)) ? 1 : SG_REST) : 0, ease);
  return hpOn;
}
// 2 本の弧・アイコン・数 (自機とサブ機で同じ)。ix・iy = アイコンの位置 (弧の下の端の下。中心から)
function sgArcs(G, V, cx, cy, R, ix, iy, now){
  const L = R * SG_SPAN / 10;
  if (G.hpA >= 0.02){
    const A = G.hpA, col = V.risk >= 2 ? "#ff5a4d" : V.risk ? "#ffc83d" : "#57e39a", beat = V.risk >= 2 ? 0.72 + 0.28 * Math.sin(now / 95) : 1, need = V.need;
    sgTrack(cx, cy, R, -1, A);
    if (need > 0){ ctx.globalAlpha = 0.6 * A; ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 2; sgArc(cx, cy, R - 7, -1, 0, need); }   // 帰りに要る分 (基地では無し)
    ctx.lineWidth = 5; sgDash[0] = Math.max(1, L - 2); sgDash[1] = L - sgDash[0]; ctx.setLineDash(sgDash);
    if (G.lag > V.hp){ ctx.globalAlpha = 0.75 * A; ctx.strokeStyle = "#ffffff"; sgArc(cx, cy, R, -1, 0, G.lag); }
    ctx.globalAlpha = A * beat; ctx.strokeStyle = col; sgArc(cx, cy, R, -1, 0, V.hp);
    ctx.setLineDash(sgNoDash);
    if ((G.lag > V.hp || V.heal) && V.hp > 0){ ctx.globalAlpha = A; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; sgArc(cx, cy, R, -1, Math.max(0, V.hp - 0.015), V.hp); }   // 減っている (修復で伸びている) 先端の光
    if (need > 0){
      const na = SG_A0 + SG_SPAN * need, nc = Math.cos(na), ns = Math.sin(na);
      ctx.globalAlpha = A; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + nc * (R - 9), cy + ns * (R - 9)); ctx.lineTo(cx + nc * (R + 9), cy + ns * (R + 9)); ctx.stroke();
    }
    ctx.globalAlpha = A;
    uaXf(cx + ix, cy + iy, 0); uaImg(sgArt.hp, -9, -9, 18 / 24); uaEnd();
    sgDrawLabel(G.lHp, cx + ix - 11, cy + iy, -1, A * 0.92);   // 耐久の数 (アイコンの左)
  }
  if (G.cgA >= 0.02){
    const A = G.cgA, col = V.full ? "#ffd60a" : V.near ? "#ffc83d" : "#e0a04a", fl = clamp(1 - (now - G.gain) / 260, 0, 1);
    sgTrack(cx, cy, R, 1, A);
    if (V.full){ ctx.globalAlpha = A * (0.16 + 0.14 * Math.sin(now / 240)); ctx.strokeStyle = col; ctx.lineWidth = 15; sgArc(cx, cy, R, 1, 0, 1); }
    ctx.lineWidth = 5 + fl * 2; sgDash[0] = Math.max(1, L - 2); sgDash[1] = L - sgDash[0]; ctx.setLineDash(sgDash);
    ctx.globalAlpha = A; ctx.strokeStyle = col; sgArc(cx, cy, R, 1, 0, V.cp);
    if (fl > 0){ ctx.globalAlpha = A * fl * 0.7; ctx.strokeStyle = "#ffffff"; sgArc(cx, cy, R, 1, 0, V.cp); }   // 拾うたびに光る
    ctx.setLineDash(sgNoDash);
    ctx.globalAlpha = A;
    uaXf(cx - ix, cy + iy, 0); uaImg(V.full ? sgArt.full : sgArt.cg, -9, -9, 18 / 24); uaEnd();
    sgDrawLabel(G.lCg, cx - ix + 11, cy + iy, 1, A * 0.92);    // 積み荷の数 (アイコンの右)
  }
}

/* ---------- 自機 ---------- */
function drawShipGauge(now){
  const G = sg, V = sgV, dt = clamp((now - G.t) / 1000, 0, 0.1), out = started && !base.docked && !rescue.on;
  const heal = started && base.docked && base.charging && !rescue.on;   // 宇宙基地で修復中
  G.t = now;
  if (!sgArt) sgArt = { hp: svgBake("ui/energy", 3), cg: svgBake("ui/cargo", 3), full: svgBake("ui/full", 3) };
  drawSubGauges(now);
  drawGolemGauge(now);
  const max = shipMaxHp(), cap = cargoCap(), risk = out ? riskLevel() : 0;
  V.hp = clamp(state.hp / max, 0, 1); V.cp = clamp(cargo.n / cap, 0, 1); V.risk = risk; V.heal = heal;
  V.near = V.cp >= CARGO_NEAR; V.full = V.cp >= 1; V.need = out ? clamp(trip.need / max, 0, 1) : 0;
  V.lose = risk >= 1 && cargo.n > 0 ? dropCount() : 0;
  if (cargo.n > G.n && G.n >= 0) G.gain = now;
  G.n = cargo.n;
  const show = started && !rescue.on, hpOn = sgAlpha(G, V, out, energy.work > 0, heal, show, now, dt);
  // 経験値: 入った (帰還の集計・レベルアップ) あと少しの間はっきり
  if (G.lv >= 0 && (state.xp !== G.xp || state.lv !== G.lv)) G.xpUntil = now + SG_XP_HOLD;
  if (G.lv >= 0 && state.lv > G.lv) G.lvAt = now;
  G.xp = state.xp; G.lv = state.lv;
  G.xpA = sgEase(G.xpA, show ? (hpOn || now < G.xpUntil ? 1 : SG_REST) : 0, Math.min(1, dt * 7));
  if (G.hpA < 0.02 && G.cgA < 0.02 && G.xpA < 0.02) return;

  const cx = CW / 2, cy = CH / 2, R = clamp(SG_R * shipPx(), 46, 104);
  const ix = Math.cos(SG_A0) * R, iy = Math.sin(SG_A0) * R + 15;   // アイコンの位置 (左の弧の下の端の下。右は左右対称)
  // 数の札 (変わったときだけ焼く)
  const deep = out ? energyMul(player.x, player.y) : 1;
  sgSet(G.lHp, fmt(state.hp), risk >= 2 ? "#ff8a7a" : risk ? "#ffd98a" : "#e6fff0", "/" + fmt(max), deep >= 1.1 ? "×" + deep.toFixed(1) : "", "#ffb347", now);
  sgSet(G.lCg, fmt(cargo.n), V.full ? "#ffe45c" : V.near ? "#ffd98a" : "#fff1da", "/" + fmt(cap), "", "", now);
  sgArcs(G, V, cx, cy, R, ix, iy, now);
  // 積み荷の札 (弧の右): 耐久が尽きたら落とす数 (−N) > 満載 > あと N
  if (G.cgA >= 0.02 && (V.lose || V.near)){
    if (V.lose) sgSet(G.lNote, "−" + fmt(V.lose), "#ff8a7a", "", "", "", now);
    else sgSet(G.lNote, V.full ? "満載" : "あと " + fmt(cap - cargo.n), V.full ? "#ffe45c" : "#ffd98a", "", "", "", now);
    sgDrawLabel(G.lNote, cx + R + 12, cy, 1, G.cgA);
  }
  // 経験値のバー (2 つのアイコンの間) と、下に Lv と数
  if (G.xpA >= 0.02){
    const A = G.xpA, need = xpNeed(state.lv), x0 = cx + ix + 13, w = -2 * ix - 26, y = cy + iy - 2, h = 4;
    const f = clamp(state.xp / need, 0, 1), p = clamp(state.cargoXp / need, 0, 1 - f), flash = clamp(1 - (now - G.lvAt) / 700, 0, 1);
    ctx.globalAlpha = 0.8 * A; ctx.fillStyle = "#050c13"; ctx.fillRect(x0 - 1.5, y - 1.5, w + 3, h + 3);
    ctx.globalAlpha = 0.16 * A; ctx.fillStyle = "#ffffff"; ctx.fillRect(x0, y, w, h);
    if (p > 0){ ctx.globalAlpha = 0.38 * A; ctx.fillStyle = "#7df9ff"; ctx.fillRect(x0 + w * f, y, w * p, h); }   // 積み荷の分 (帰れば入る)
    ctx.globalAlpha = A; ctx.fillStyle = "#4fd8f2"; ctx.fillRect(x0, y, w * f, h);
    ctx.globalAlpha = 0.5 * A; ctx.fillStyle = "#e2fdff"; ctx.fillRect(x0, y, w * f, 1);   // (上の縁のつや)
    if (flash > 0){ ctx.globalAlpha = A * flash; ctx.fillStyle = "#ffffff"; ctx.fillRect(x0 - 1.5, y - 1.5, w + 3, h + 3); }   // レベルが上がった
    sgSet(G.lXp, "Lv" + state.lv, "#9ff6ff", fmt(state.xp) + "/" + fmt(need), state.cargoXp > 0 ? "+" + fmt(state.cargoXp) : "", "#7df9ff", now);
    sgDrawLabel(G.lXp, cx, y + h + 9, 0, A * 0.92);
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

/* ---------- サブ機 ---------- */
function drawSubGauges(now){
  for (let k = 0; k < SUB_MAX; k++){
    const s = subs[k], G = sgSubs[k];
    if (!s.S){ G.hpA = G.cgA = 0; G.t = now; continue; }
    drawSubGauge(s, G, now);
  }
}
function drawSubGauge(s, G, now){
  const V = sgV, dt = clamp((now - G.t) / 1000, 0, 0.1), rescue = s.mode === SUB_M.RESCUE, out = s.out && !rescue;
  const max = subMaxHp(), cap = subCap(), heal = s.docked && !rescue && s.S.hp < max;
  G.t = now;
  V.hp = clamp(s.S.hp / max, 0, 1); V.cp = clamp(s.n / cap, 0, 1); V.heal = heal;
  V.risk = out ? (V.hp <= 0.15 ? 2 : V.hp <= 0.3 ? 1 : 0) : 0;
  V.near = V.cp >= CARGO_NEAR; V.full = V.cp >= 1; V.need = 0; V.lose = 0;
  if (s.n > G.n && G.n >= 0) G.gain = now;
  G.n = s.n;
  sgAlpha(G, V, out, s.work > 0, heal, started && !rescue, now, dt);
  if (G.hpA < 0.02 && G.cgA < 0.02) return;
  const S = shipPx(), sx = toScreenX(s.x), sy = toScreenY(s.y), R = clamp(SG_R * S, 46, 104), m = R + 60;
  if (sx < -m || sy < -m || sx > CW + m || sy > CH + m) return;
  const ix = Math.cos(SG_A0) * R, iy = Math.sin(SG_A0) * R + 15;
  if (out) V.need = clamp(subHomeNeed(s) / max, 0, 1);   // 帰りに要る分 (画面に見えているときだけ見積もる)
  sgSet(G.lHp, fmt(s.S.hp), V.risk >= 2 ? "#ff8a7a" : V.risk ? "#ffd98a" : "#e6fff0", "/" + fmt(max), "", "", now);
  sgSet(G.lCg, fmt(s.n), V.full ? "#ffe45c" : V.near ? "#ffd98a" : "#fff1da", "/" + fmt(cap), "", "", now);
  sgArcs(G, V, sx, sy, R, ix, iy, now);
  if (s.hunt && out){   // 優先採掘: 追いかけている素材 (下のまん中。飛び散る素材と同じ焼いた絵: render/drops.js の dropArt)
    const A = dropArt[s.hunt] || (dropArt[s.hunt] = svgBake("mat/" + MATS[s.hunt].key, 2.5));
    if (A.ready){
      const iw = 15 * S * (1 + 0.06 * Math.sin(now / 260 + s.k)), ih = iw * A.h / A.w, need = iw / A.w * DPR;
      let q = A.sc.length - 1;
      while (q > 0 && A.sc[q] < need) q--;   // (ちょうどよい大きさの版)
      ctx.globalAlpha = Math.max(G.hpA, 0.85);
      ctx.drawImage(A.lv[q], sx - iw / 2, sy + iy - ih / 2, iw, ih);
    }
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

/* ---------- 遺跡のゴーレム (積み荷だけ) ---------- */
function drawGolemGauge(now){
  const G = sgGolem, V = sgV, Gm = golem, dt = clamp((now - G.t) / 1000, 0, 0.1);
  G.t = now; G.hpA = 0;
  if (!started || !golemBuilt()){ G.cgA = 0; G.n = -1; return; }
  const cap = golemBag();
  V.hp = 1; V.cp = clamp(Gm.n / cap, 0, 1); V.near = V.cp >= CARGO_NEAR; V.full = V.cp >= 1;
  V.need = 0; V.lose = 0; V.risk = 0; V.heal = false;
  if (Gm.n > G.n && G.n >= 0) G.gain = now;
  G.n = Gm.n;
  G.cgA = sgEase(G.cgA, Gm.n > 0 ? 1 : SG_REST, Math.min(1, dt * 7));
  if (G.cgA < 0.02) return;
  const S = Math.max(zoom, 0.3), lift = Gm.h, sx = toScreenX(Gm.x + Gm.ux * lift), sy = toScreenY(Gm.y + Gm.uy * lift), R = clamp(46 * S, 34, 84), m = R + 60;
  if (sx < -m || sy < -m || sx > CW + m || sy > CH + m) return;
  const ix = Math.cos(SG_A0) * R, iy = Math.sin(SG_A0) * R + 15;
  sgSet(G.lCg, fmt(Gm.n), V.full ? "#ffe45c" : V.near ? "#ffd98a" : "#fff1da", "/" + fmt(cap), "", "", now);
  sgArcs(G, V, sx, sy, R, ix, iy, now);
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}
