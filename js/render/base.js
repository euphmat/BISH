"use strict";
/* =========================================================
   render/base.js - 宇宙基地を描く (ワールドの大きさ。絵は svg/base.js を焼いたもの)

   奥から: 太陽電池パネル → 甲板 → 誘導路 → 倉庫 (区画・素材の山・素材の札) → 司令塔と大水晶 → 居住リング (回る) と発着台
           → 外壁 → 四隅の塔と門柱 → 灯 (点滅)・門の光の帯 → 入港の光 → 大水晶の光・残りの HP → 倉庫へ吸い込まれる素材
   倉庫: 素材ごとに1区画 (素材の順。まだ見つけていない素材の区画は空)。倉庫の個数が WH_TIERS を超えるごとに、
         その素材のアイコン (mat/<キー>。積み荷の画面と同じ絵) が1つ増えて山になる (下の段 5 → 4 → 3 → 2 → 1 = 15 個まで)。
         増えたアイコンはぽんと置かれ、区画が素材の色に光る
   吸い込み (whSuck): 入港して積み荷が倉庫へ移ると、素材のアイコンがたくさん自機から飛び出し、それぞれの区画へ吸い込まれていく。
         区画に届くたびに光り、届き終わる頃に山が増える。型付き配列のリング (WH_FLY_MAX 個) に書くだけ
   外壁・塔・門柱はぶつかる (出入りは下の門から。game/base.js の resolveBaseWalls)。壁の内側に入ると入港 (game/base.js の insideBase)
   焼くのは初めて描くとき (素材のアイコンは、素材ごとに初めて要るときに)。毎フレームは drawImage と簡単な図形だけ。
   配列やオブジェクトは毎フレーム作らない。画面の外なら描かない
   ========================================================= */

const WH_N = WH_COLS * WH_ROWS * 2;
const WH_TIERS = [1, 4, 10, 20, 40, 70, 120, 200, 320, 500, 800, 1250, 2000, 3200, 5000];   // 倉庫の個数がこれを超えるごとに山のアイコンが1つ増える (WH_PILE_N 個まで)
const WH_POP_MS = 380, WH_FLASH_MS = 900, WH_STAGGER_MS = 110, WH_POP_EACH_MS = 70;
const whCount = n => { let k = 0; while (k < WH_TIERS.length && n >= WH_TIERS[k]) k++; return k; };
const WH_BX = new Float32Array(WH_N), WH_BY = new Float32Array(WH_N);
for (let j = 0; j < WH_N; j++){ const p = baseBayXY(j); WH_BX[j] = p[0]; WH_BY[j] = p[1]; }
// アイコンごとの小さなずれと傾き (区画ごとに変える。決まった値なので毎フレーム同じ)
const whJit = (j, k, s) => Math.sin(j * 12.9898 + k * 78.233 + s * 37.719) * 43758.5453 % 1;
// 区画ごとの山: いま見せている数 (-1 = まだ描いていない) / 増える前の数 / 増えた分を置き始める時刻
const whShown = new Int8Array(WH_N).fill(-1), whFrom = new Uint8Array(WH_N), whAt = new Float64Array(WH_N);
const whArrive = new Float64Array(WH_N), whHitAt = new Float64Array(WH_N).fill(-1e9);   // 吸い込みが届き終わる時刻 / 最後に届いた時刻
const whIcon = [];   // 素材の番号 → 焼いた素材のアイコン

/* ---------- 吸い込み (入港したとき: game/cargo.js の bankCargo から) ----------
   1つの素材につき、個数に応じて 5〜 (多いほどたくさん) のアイコンが自機から外へはじけ、その素材の区画へ加速しながら吸い込まれる */
const WH_FLY_MAX = 256;
const whFly = {
  m: new Uint8Array(WH_FLY_MAX), bay: new Uint8Array(WH_FLY_MAX), on: new Uint8Array(WH_FLY_MAX),
  t0: new Float64Array(WH_FLY_MAX), dur: new Float32Array(WH_FLY_MAX), rot: new Float32Array(WH_FLY_MAX),
  x0: new Float32Array(WH_FLY_MAX), y0: new Float32Array(WH_FLY_MAX), cx: new Float32Array(WH_FLY_MAX), cy: new Float32Array(WH_FLY_MAX),
  x1: new Float32Array(WH_FLY_MAX), y1: new Float32Array(WH_FLY_MAX),
  head: 0, n: 0, sndT: 0, sndN: 0, total: 0,
};
// ox, oy = 素材が飛び出す所 (省くと自機。サブ機の入港は game/sub.js から)
function whSuck(items, now, ox, oy){
  const F = whFly, px = (ox === undefined ? player.x : ox) - BASE_X, py = (oy === undefined ? player.y : oy) - BASE_Y, cap = state.fxLow ? WH_FLY_MAX / 2 : WH_FLY_MAX;
  let used = 0;
  for (let i = 0; i < items.length && used < cap; i++){
    const j = MAT_LIST.findIndex(m => m.key === items[i].key);
    if (j < 0 || j >= WH_N) continue;
    const k = Math.min(items[i].n, 5 + Math.floor(Math.sqrt(items[i].n) * 2.5), cap - used), span = Math.min(700, 45 * k);
    const tx = WH_BX[j] + WH_BAY_W / 2, ty = WH_BY[j] + WH_BAY_H * 0.62;
    for (let q = 0; q < k; q++, used++){
      const f = F.head; F.head = (f + 1) % WH_FLY_MAX;
      if (!F.on[f]) F.n++;
      const a = Math.random() * Math.PI * 2, burst = 50 + Math.random() * 90;
      F.on[f] = 1; F.m[f] = MAT_LIST[j].id; F.bay[f] = j;
      F.t0[f] = now + 120 + i * 95 + q * span / k; F.dur[f] = 650 + Math.random() * 350; F.rot[f] = (Math.random() - 0.5) * 6;
      F.x0[f] = px + (Math.random() - 0.5) * 16; F.y0[f] = py + (Math.random() - 0.5) * 16;
      F.cx[f] = px + Math.cos(a) * burst; F.cy[f] = py + Math.sin(a) * burst - 40;
      F.x1[f] = tx + (Math.random() - 0.5) * 30; F.y1[f] = ty + (Math.random() - 0.5) * 18;
      whArrive[j] = Math.max(whArrive[j], F.t0[f] + F.dur[f]);
      F.total++;
    }
  }
}
// 飛んでいるアイコンを描く (drawBase の最後)。届いたら区画を光らせ、音を鳴らす
function drawWhFly(now, sx, sy, S){
  const F = whFly;
  if (!F.n) return;
  const sz = WH_ICON / 48 * S;
  for (let f = 0; f < WH_FLY_MAX; f++){
    if (!F.on[f]) continue;
    const p = (now - F.t0[f]) / F.dur[f];
    if (p < 0) continue;
    const j = F.bay[f];
    if (p >= 1){
      F.on[f] = 0; F.n--;
      whHitAt[j] = now;
      if (now - F.sndT > 55){ F.sndT = now; F.sndN++; sfxAt("pickup", BASE_X + F.x1[f], BASE_Y + F.y1[f], 0.16, dspSemi(pentaSemi(F.sndN % 10))); }
      continue;
    }
    const u = 0.3 * p + 0.7 * p * p * p, v = 1 - u;   // はじめはふわっと、最後は吸い込まれるように速く
    const x = v * v * F.x0[f] + 2 * v * u * F.cx[f] + u * u * F.x1[f], y = v * v * F.y0[f] + 2 * v * u * F.cy[f] + u * u * F.y1[f];
    const icon = whIcon[F.m[f]] || (whIcon[F.m[f]] = svgBake("mat/" + MATS[F.m[f]].key, 1.3));
    const s = sz * Math.min(1, 0.35 + p * 8) * (1.15 - 0.55 * u);
    ctx.globalAlpha = p > 0.9 ? (1 - p) * 10 : 1;
    uaXf(sx + x * S, sy + y * S, F.rot[f] * u); uaImg(icon, -24 * s, -24 * s, s);   // アイコンの真ん中 (24, 24) を原点に (ずらす量も画面の大きさに合わせる)
  }
  uaEnd();
  ctx.globalAlpha = 1;
}

let BA = null;   // 基地の部品 (初めて描くときに焼く)
function baseArt(){
  return BA || (BA = {
    ring: svgBake("base/ring", 3.4), hub: svgBake("base/hub", 4), panel: svgBake("base/panel", 4),
    floor: svgBake("base/floor", 4), wall: svgBake("base/wall", 4), tower: svgBake("base/tower", 4),
    gatepost: svgBake("base/gatepost", 4), bridge: svgBake("base/bridge", 3), runway: svgBake("base/runway", 4), bay: svgBake("base/bay", 4),
    crystal: svgBake("base/crystal", 3), crystalBroken: svgBake("base/crystal_broken", 3), crack: [],   // ひびは段ごとに初めて要るときに焼く
  });
}
const BASE_PANEL_Y = [-130, 40];                    // 外壁の左右に付く太陽電池パネルの高さ
const BASE_FLOOR_W = 118, BASE_FLOOR_H = 92;        // 甲板の床の1枚
const BASE_LAMP = [-BASE_HALF_W, BASE_TOP, BASE_HALF_W, BASE_TOP, -BASE_HALF_W, BASE_BOT, BASE_HALF_W, BASE_BOT];   // 塔の頂の灯
const BASE_GATE_Y = BASE_BOT - BASE_WALL / 2;       // 門柱と光の帯の高さ
const GATE_DASH = [0, 0], NO_DASH = [];
const popScale = p => 0.35 + 0.65 * p + 0.3 * Math.sin(p * Math.PI);   // 山のアイコンがぽんと置かれるときの大きさ

function drawBase(now){
  const S = zoom, sx = toScreenX(BASE_X), sy = toScreenY(BASE_Y);
  if (sx + 580 * S < 0 || sx - 580 * S > CW || sy + (BASE_BOT + 50) * S < 0 || sy + (BASE_TOP - 50) * S > CH) return;
  const A = baseArt(), W = BASE_HALF_W, th = BASE_WALL;
  // 太陽電池パネル (外壁の外。左は鏡写し)
  for (let k = 0; k < BASE_PANEL_Y.length; k++){
    const py = sy + BASE_PANEL_Y[k] * S;
    uaXf(sx + (W - 6) * S, py, 0); uaImg(A.panel, 0, 0, S * 1.3);
    uaXf(sx - (W - 6) * S, py, 0, -1, 1); uaImg(A.panel, 0, 0, S * 1.3);
  }
  // 甲板 (壁の内側を 6 × 4 枚で埋める) と誘導路
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 6; tx++){
    uaXf(sx + (-W + th + tx * BASE_FLOOR_W) * S, sy + (BASE_TOP + th + ty * BASE_FLOOR_H) * S, 0); uaImg(A.floor, 0, 0, S);
  }
  uaXf(sx, sy + 106 * S, 0); uaImg(A.runway, 0, 0, S);
  drawWarehouse(now, sx, sy, S, A);
  // 司令塔・居住リング・発着台
  uaXf(sx, sy - 182 * S, 0); uaImg(A.bridge, 0, 0, S);
  drawCrystalArt(now, sx, sy, S, A, 0);
  uaXf(sx, sy, base.spin); uaImg(A.ring, 0, 0, S);
  uaXf(sx, sy, 0); uaImg(A.hub, 0, 0, S);
  // 外壁: 上 (外側 = 上) / 下の門の左右 (上下を返す) / 左右 (回す。4 区切りを少し縮めて 368 に)
  for (let k = 0; k < 8; k++){ uaXf(sx + (-W + k * 95) * S, sy + BASE_TOP * S, 0); uaImg(A.wall, 0, 0, S); }
  for (let k = 0; k < 3; k++){
    uaXf(sx + (-W + k * 95) * S, sy + BASE_BOT * S, 0, 1, -1); uaImg(A.wall, 0, 0, S);
    uaXf(sx + (BASE_GATE + k * 95) * S, sy + BASE_BOT * S, 0, 1, -1); uaImg(A.wall, 0, 0, S);
  }
  const sideLen = (BASE_BOT - BASE_TOP - th * 2) / 4;
  for (let k = 0; k < 4; k++){
    uaXf(sx - W * S, sy + (BASE_BOT - th - k * sideLen) * S, -Math.PI / 2); uaImg(A.wall, 0, 0, S * sideLen / 95, S);
    uaXf(sx + W * S, sy + (BASE_TOP + th + k * sideLen) * S, Math.PI / 2); uaImg(A.wall, 0, 0, S * sideLen / 95, S);
  }
  // 四隅の塔と門柱
  for (let k = 0; k < 8; k += 2){ uaXf(sx + BASE_LAMP[k] * S, sy + BASE_LAMP[k + 1] * S, 0); uaImg(A.tower, 0, 0, S); }
  uaXf(sx - BASE_GATE * S, sy + BASE_GATE_Y * S, 0); uaImg(A.gatepost, 0, 0, S);
  uaXf(sx + BASE_GATE * S, sy + BASE_GATE_Y * S, 0); uaImg(A.gatepost, 0, 0, S);
  uaEnd();
  // 灯: 塔の頂 (赤と緑が交互に点滅)・司令塔のアンテナ (黄)
  for (let k = 0; k < 4; k++){
    ctx.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(now / 420 + k * 1.7));
    ctx.fillStyle = k % 2 ? "#57e39a" : "#ff4d6d";
    ctx.beginPath(); ctx.arc(sx + BASE_LAMP[k * 2] * S, sy + BASE_LAMP[k * 2 + 1] * S, Math.max(1.5, 3 * S), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.sin(now / 260));
  ctx.fillStyle = "#ffd60a";
  ctx.beginPath(); ctx.arc(sx + 60 * S, sy - 212 * S, Math.max(1.2, 2.2 * S), 0, Math.PI * 2); ctx.fill();
  // 門の光の帯 (流れる破線と、下に淡い光)
  const gx = (BASE_GATE - 20) * S, gy = sy + BASE_GATE_Y * S;
  ctx.strokeStyle = SHIP_CYAN;
  ctx.globalAlpha = 0.14; ctx.lineWidth = Math.max(2, 9 * S);
  ctx.beginPath(); ctx.moveTo(sx - gx, gy); ctx.lineTo(sx + gx, gy); ctx.stroke();
  GATE_DASH[0] = 9 * S; GATE_DASH[1] = 6 * S;
  ctx.setLineDash(GATE_DASH); ctx.lineDashOffset = -now / 30 * S;
  ctx.globalAlpha = 0.6 + 0.2 * Math.sin(now / 230); ctx.lineWidth = Math.max(1, 2.4 * S);
  ctx.beginPath(); ctx.moveTo(sx - gx, gy); ctx.lineTo(sx + gx, gy); ctx.stroke();
  ctx.setLineDash(NO_DASH); ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
  // 発着台の光: 入港中は脈打ち (回復している間は速く・緑)、入港した瞬間は広がる輪
  const age = (now - base.dockAt) / 700;
  if (base.docked || age < 1){
    ctx.strokeStyle = base.charging ? "#57e39a" : SHIP_CYAN; ctx.lineWidth = Math.max(1, 1.5 * S);
    ctx.globalAlpha = base.docked ? 0.35 + 0.25 * Math.sin(now / (base.charging ? 110 : 260)) : 0;
    ctx.beginPath(); ctx.arc(sx, sy, 15 * S, 0, Math.PI * 2); ctx.stroke();
    if (age < 1){
      ctx.globalAlpha = 1 - age;
      ctx.beginPath(); ctx.arc(sx, sy, (15 + age * 50) * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1;
  }
  drawCrystalUi(now, sx, sy, S, A);
  drawWhFly(now, sx, sy, S);   // 倉庫へ吸い込まれる素材 (いちばん上に)
}

/* 司令塔の大水晶 (game/crystal.js)。当たった直後は小さく揺れて光る。削った割合でひびが増える。壊れたら根元だけ */
const CRYSTAL_FLASH_MS = 140, CRYSTAL_NUM_MS = 4000;
// 絵 (uaXf / uaImg の並びの途中で呼ぶ)。glow = 1 なら光の重ね塗り (加算) で、もう1回描く
function drawCrystalArt(now, sx, sy, S, A, glow){
  const cx = sx + (CRYSTAL_X - BASE_X) * S, cy = sy + CRYSTAL_DY * S;
  if (state.crystalHp <= 0){ if (!glow){ uaXf(cx, cy, 0); uaImg(A.crystalBroken, 0, 0, S); } return; }
  const t = now - crystal.hitAt, j = t < CRYSTAL_FLASH_MS ? (1 - t / CRYSTAL_FLASH_MS) * 1.2 * S : 0;
  uaXf(cx + (Math.random() - 0.5) * j, cy + (Math.random() - 0.5) * j * 0.5, 0);
  uaImg(A.crystal, 0, 0, S);
  const k = crystalStage();
  if (k > 0 && !glow) uaImg(A.crack[k] || (A.crack[k] = svgBake("base/crystal_crack", 3, { k }, k)), 0, 0, S);
}
// 光・残りの HP のゲージ (司令塔の下の縁の帯)・残りの HP の数と共鳴 (武器が触れている間だけ。大水晶の上に)
function drawCrystalUi(now, sx, sy, S, A){
  const t = now - crystal.hitAt;
  if (state.crystalHp > 0 && t < CRYSTAL_FLASH_MS){
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 * (1 - t / CRYSTAL_FLASH_MS);
    drawCrystalArt(now, sx, sy, S, A, 1); uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  // ゲージ: 残りの割合 (はじめはほとんど減らない。数とひびで削れたのを見せる)
  const p = state.crystalHp / CRYSTAL_HP, gy = sy - 148 * S, gw = 92 * S, gx = sx - gw / 2, gh = Math.max(1.5, 3 * S);
  ctx.fillStyle = "#07050f"; ctx.globalAlpha = 0.8; ctx.fillRect(gx, gy - gh / 2, gw, gh);
  ctx.fillStyle = "#b99aff"; ctx.globalAlpha = 0.95; ctx.fillRect(gx, gy - gh / 2, gw * p, gh);
  ctx.globalAlpha = 1;
  // 残りの HP の数と共鳴は、武器が大水晶に触れている間だけ (削れなくても) 出す
  const tt = now - crystal.touchAt;
  if (state.crystalHp <= 0 || tt >= CRYSTAL_NUM_MS) return;
  const fade = tt > CRYSTAL_NUM_MS - 600 ? (CRYSTAL_NUM_MS - tt) / 600 : 1;
  // 残りの HP の数 (1 ずつ減るのが見えるよう、略さずに全部の桁)。字は与ダメージの数字の焼いた字の表を使う (毎フレーム fillText しない)
  if (!popGlyphCv) popBake();
  // 置き場所は大水晶の上 (下から削ると自機が重なるので)
  const s = 0.34 * Math.max(S, 0.5), ih = Math.max(11, 15 * S), ny = sy + (CRYSTAL_DY - CRYSTAL_RY - 5) * S - (POP_GH * s + 3 * S + ih);
  const n = popDigits(state.crystalHp, 0), w = popWidth(n) * s;
  ctx.globalAlpha = fade;
  popPutGlyphs(ctx, n, POP_STYLE.bot | 0, sx - w / 2, ny, s);
  // 共鳴: [フラグメント] ゲージ (共鳴 / 上限) 出せる数。共鳴が足りず削れないときは、ゲージの縁が赤く光る (game/crystal.js)
  const ry = ny + POP_GH * s + 3 * S, bh = Math.max(3, 4.5 * S), by = ry + (ih - bh) / 2;
  const ready = fragReady(), dn = now - crystal.denyAt, deny = dn < 400 && ready <= 0, fl = now - crystal.fragAt;
  const n2 = popDigits(ready, 0), s2 = s * 0.8, w2 = popWidth(n2) * s2, bw = gw - ih - 4 * S;
  const bx = sx - (ih + 4 * S + bw + w2) / 2;
  uaXf(bx, ry, 0); uaImg(A.frag || (A.frag = svgBake("ui/frag", 3)), 0, 0, ih / 24); uaEnd();
  const x0 = bx + ih + 4 * S;
  ctx.globalAlpha = fade * 0.85; ctx.fillStyle = "#07050f"; ctx.fillRect(x0, by, bw, bh);
  ctx.globalAlpha = fade * (ready > 0 ? 0.95 : 0.5); ctx.fillStyle = fl < 160 ? "#ffffff" : "#b99aff";
  ctx.fillRect(x0, by, bw * Math.min(1, state.fragCharge / FRAG_CHARGE_MAX), bh);
  if (deny || ready <= 0){
    ctx.globalAlpha = fade * (deny ? 0.6 + 0.4 * Math.sin(now / 50) : 0.55); ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = Math.max(1, 1.2 * S);
    ctx.strokeRect(x0 - 0.5, by - 0.5, bw + 1, bh + 1); ctx.lineWidth = 1;
  }
  ctx.globalAlpha = fade * (ready > 0 ? 1 : 0.6);
  popPutGlyphs(ctx, n2, POP_STYLE.bot | 0, x0 + bw, ry + ih / 2 - POP_GH * s2 / 2, s2);
  ctx.globalAlpha = 1;
}

/* 倉庫: 区画 → 素材の山 (下の段から積む) → 素材の札。山が増えた区画は、少しずつずらして置き、素材の色に光らせる。
   吸い込み (whSuck) のあとは、アイコンが届き終わる頃に山が増える */
function drawWarehouse(now, sx, sy, S, A){
  let seq = 0;
  const sz = WH_ICON / 48 * S;
  for (let j = 0; j < WH_N; j++){
    const bx = sx + WH_BX[j] * S, by = sy + WH_BY[j] * S;
    uaXf(bx, by, 0); uaImg(A.bay, 0, 0, S);
    const m = MAT_LIST[j];
    if (!m || !state.found[m.key]) continue;
    const c = whCount(state.mats[m.key] || 0);
    if (whShown[j] < 0){ whShown[j] = c; whFrom[j] = c; }                       // 初めて描く: 置く演出はしない
    else if (c > whShown[j]){ whFrom[j] = whShown[j]; whShown[j] = c; whAt[j] = Math.max(now + (seq++) * WH_STAGGER_MS, whArrive[j] - 150); }
    else if (c < whShown[j]){ whShown[j] = c; whFrom[j] = c; }                   // 使って減った
    const icon = whIcon[m.id] || (whIcon[m.id] = svgBake("mat/" + m.key, 1.3));
    const t = now - whAt[j];
    for (let k = 0; k < c; k++){
      let s = 1;
      if (k >= whFrom[j]){
        const tk = t - (k - whFrom[j]) * WH_POP_EACH_MS;
        if (tk < 0) break;
        if (tk < WH_POP_MS) s = popScale(tk / WH_POP_MS);
      }
      uaXf(bx + (WH_PILE_X[k] + whJit(j, k, 1) * 2.4) * S, by + (WH_PILE_Y[k] + whJit(j, k, 2) * 1.2) * S, whJit(j, k, 3) * 0.45);
      const q = sz * s; uaImg(icon, -24 * q, -24 * q, q);   // アイコンの真ん中を山の位置に
    }
    uaXf(bx + 3.5 * S, by + 3.5 * S, 0); uaImg(icon, 0, 0, S * 0.25);
  }
  uaEnd();
  // 山が増えたばかりの区画 / 吸い込んだ素材が届いた区画を、素材の色で光らせる
  for (let j = 0; j < WH_N; j++){
    if (!MAT_LIST[j]) continue;
    const t = now - whAt[j], h = now - whHitAt[j];
    let a = 0;
    if (t >= 0 && t <= WH_FLASH_MS && whFrom[j] < whShown[j]) a = 0.4 * (1 - t / WH_FLASH_MS);
    if (h >= 0 && h < 240) a = Math.max(a, 0.3 * (1 - h / 240));
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = MAT_LIST[j].color;
    ctx.fillRect(sx + WH_BX[j] * S, sy + WH_BY[j] * S, WH_BAY_W * S, WH_BAY_H * S);
  }
  ctx.globalAlpha = 1;
}
