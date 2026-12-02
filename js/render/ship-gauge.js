"use strict";
/* =========================================================
   render/ship-gauge.js - 自機のまわりの計器 (要るときだけ出る 2 本の弧)

   左の弧 = 耐久 / 右の弧 = 積み荷 (どちらも下から満ちる・10 目盛り)
   - 出るとき: 耐久は、掘っている間ずっと (ユーザーの指示。やめても SG_DIG_HOLD の間は残す: ちらつかないように)・
               宇宙基地で修復している間ずっと (ユーザーの指示。満タンになっても SG_DIG_HOLD の間は残す)・そろそろ帰る頃 (riskLevel 1) からずっと・4 分の 1 ずつ減るたびに少しの間
               積み荷は、耐久の弧が出ている間ずっと (ユーザーの指示: 左右でひと組)・CARGO_NEAR (80%) からずっと・4 分の 1 ずつ増えるたびに少しの間
     画面の隅を見なくても、減っていること・いっぱいになることが分かるように
   - 耐久の弧: 帰りに要る分に白い線と赤い帯。減った分は白い帯が遅れて追いかける。秒数などの字は出さない (ユーザーの指示)
   - 積み荷の弧: 80% から「あと いくつ」、満載は金色に光る
   字は小さな画像に焼いておき、変わったときだけ (SG_REDRAW_MS に 1 回まで) 焼き直す
   ========================================================= */

const SG_A0 = 140 * Math.PI / 180, SG_SPAN = 80 * Math.PI / 180;   // 左の弧の下の端と、弧の長さ (右は左右対称)
const SG_R = 58, SG_HOLD = 1800, SG_DIG_HOLD = 1500, SG_REDRAW_MS = 100;   // 半径 (機体のアート単位)・節目で出ている ms・掘り終わって (修復が終わって) から残る ms・焼き直す間隔
const SG_TW = 78, SG_TH = 22, SG_BAKE = 3;                         // 字の札の大きさと焼く倍率
const sg = { hpA: 0, cgA: 0, hpUntil: -1e9, cgUntil: -1e9, hpQ: -1, cgQ: -1, lag: 1, t: 0, gain: -1e9, n: -1, art: null };
const sgDash = [0, 0], sgNoDash = [];
const sgCgText = { cv: null, g: null, txt: "", col: "", at: -1e9 };

function sgBake(T, txt, col, now){
  if ((T.txt === txt && T.col === col) || (T.cv && now - T.at < SG_REDRAW_MS && now >= T.at)) return;
  if (!T.cv){ T.cv = document.createElement("canvas"); T.g = T.cv.getContext("2d"); T.cv.width = SG_TW * SG_BAKE; T.cv.height = SG_TH * SG_BAKE; }
  const g = T.g;
  T.txt = txt; T.col = col; T.at = now;
  g.setTransform(SG_BAKE, 0, 0, SG_BAKE, 0, 0);
  g.clearRect(0, 0, SG_TW, SG_TH);
  g.font = "800 15px " + CP_FAM; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = 4; g.strokeStyle = "rgba(2,6,10,.9)"; g.strokeText(txt, SG_TW / 2, SG_TH / 2);
  g.fillStyle = col; g.fillText(txt, SG_TW / 2, SG_TH / 2);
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

function drawShipGauge(now){
  const G = sg, dt = clamp((now - G.t) / 1000, 0, 0.1), out = started && !base.docked && !rescue.on;
  const heal = started && base.docked && base.charging && !rescue.on;   // 宇宙基地で修復中
  G.t = now;
  const max = shipMaxHp(), hp = clamp(state.hp / max, 0, 1), cap = cargoCap(), cp = clamp(cargo.n / cap, 0, 1), risk = out ? riskLevel() : 0;
  // 4 分の 1 ずつの節目で少しの間出す
  const hq = Math.ceil(hp * 4 - 1e-6), cq = Math.floor(cp * 4);
  if (out && G.hpQ >= 0 && hq < G.hpQ) G.hpUntil = now + SG_HOLD;
  if (heal || (out && energy.work > 0)) G.hpUntil = Math.max(G.hpUntil, now + SG_DIG_HOLD);   // 修復中・掘っている間
  if (out && G.cgQ >= 0 && cq > G.cgQ) G.cgUntil = now + SG_HOLD;
  G.hpQ = out ? hq : -1; G.cgQ = out ? cq : -1;
  if (cargo.n > G.n && G.n >= 0) G.gain = now;
  G.n = cargo.n;
  G.lag = out && G.lag > hp ? Math.max(hp, G.lag - (0.02 + (G.lag - hp) * 1.6) * dt) : hp;
  const ease = Math.min(1, dt * 7), near = cp >= CARGO_NEAR;
  const hpOn = started && !rescue.on && (risk >= 1 || now < G.hpUntil);
  G.hpA += ((hpOn ? 1 : 0) - G.hpA) * ease;
  G.cgA += ((hpOn || (out && (near || now < G.cgUntil)) ? 1 : 0) - G.cgA) * ease;
  if (G.hpA < 0.02 && G.cgA < 0.02) return;

  const cx = CW / 2, cy = CH / 2, R = clamp(SG_R * shipPx(), 46, 104), L = R * SG_SPAN / 10;
  if (!G.art) G.art = { hp: svgBake("ui/energy", 3), cg: svgBake("ui/cargo", 3), full: svgBake("ui/full", 3) };
  const ix = Math.cos(SG_A0) * R, iy = Math.sin(SG_A0) * R + 15;   // アイコンの位置 (弧の下の端の下)
  if (G.hpA >= 0.02){
    const A = G.hpA, col = risk >= 2 ? "#ff5a4d" : risk ? "#ffc83d" : "#57e39a", beat = risk >= 2 ? 0.72 + 0.28 * Math.sin(now / 95) : 1;
    const need = clamp(trip.need / max, 0, 1);
    sgTrack(cx, cy, R, -1, A);
    if (need > 0){ ctx.globalAlpha = 0.6 * A; ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 2; sgArc(cx, cy, R - 7, -1, 0, need); }   // 帰りに要る分 (基地では無し)
    ctx.lineWidth = 5; sgDash[0] = Math.max(1, L - 2); sgDash[1] = L - sgDash[0]; ctx.setLineDash(sgDash);
    if (G.lag > hp){ ctx.globalAlpha = 0.75 * A; ctx.strokeStyle = "#ffffff"; sgArc(cx, cy, R, -1, 0, G.lag); }
    ctx.globalAlpha = A * beat; ctx.strokeStyle = col; sgArc(cx, cy, R, -1, 0, hp);
    ctx.setLineDash(sgNoDash);
    if ((G.lag > hp || heal) && hp > 0){ ctx.globalAlpha = A; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; sgArc(cx, cy, R, -1, Math.max(0, hp - 0.015), hp); }   // 減っている (修復で伸びている) 先端の光
    if (need > 0){
      const na = SG_A0 + SG_SPAN * need, nc = Math.cos(na), ns = Math.sin(na);
      ctx.globalAlpha = A; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + nc * (R - 9), cy + ns * (R - 9)); ctx.lineTo(cx + nc * (R + 9), cy + ns * (R + 9)); ctx.stroke();
    }
    ctx.globalAlpha = A;
    uaXf(cx + ix, cy + iy, 0); uaImg(G.art.hp, -9, -9, 18 / 24); uaEnd();
  }
  if (G.cgA >= 0.02){
    const A = G.cgA, full = cp >= 1, col = full ? "#ffd60a" : near ? "#ffc83d" : "#e0a04a", fl = clamp(1 - (now - G.gain) / 260, 0, 1);
    sgTrack(cx, cy, R, 1, A);
    if (full){ ctx.globalAlpha = A * (0.16 + 0.14 * Math.sin(now / 240)); ctx.strokeStyle = col; ctx.lineWidth = 15; sgArc(cx, cy, R, 1, 0, 1); }
    ctx.lineWidth = 5 + fl * 2; sgDash[0] = Math.max(1, L - 2); sgDash[1] = L - sgDash[0]; ctx.setLineDash(sgDash);
    ctx.globalAlpha = A; ctx.strokeStyle = col; sgArc(cx, cy, R, 1, 0, cp);
    if (fl > 0){ ctx.globalAlpha = A * fl * 0.7; ctx.strokeStyle = "#ffffff"; sgArc(cx, cy, R, 1, 0, cp); }   // 拾うたびに光る
    ctx.setLineDash(sgNoDash);
    ctx.globalAlpha = A;
    uaXf(cx - ix, cy + iy, 0); uaImg(full ? G.art.full : G.art.cg, -9, -9, 18 / 24); uaEnd();
    if (near){
      sgBake(sgCgText, full ? "満載" : "あと " + fmt(cap - cargo.n), full ? "#ffe45c" : "#ffd98a", now);
      ctx.drawImage(sgCgText.cv, cx + R + 8 - SG_TW / 2 + 28, cy - SG_TH / 2, SG_TW, SG_TH);
    }
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}
