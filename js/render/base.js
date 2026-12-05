"use strict";
/* =========================================================
   render/base.js - 宇宙基地を描く (ワールドの大きさ。絵は svg/base.js を焼いたもの)

   奥から: 太陽電池パネル → 甲板 → 誘導路 → 倉庫 (区画・素材の山・素材の札) → 司令塔と大水晶 → 居住リング (回る) と発着台
           → 外壁 → 四隅の塔と門柱 → 灯 (点滅)・門の光の帯 → 入港の光 → 大水晶の光・かけら (render/crystal-fx.js)・表示板 (render/crystal-panel.js) → 倉庫へ吸い込まれる素材
   倉庫: いまの星の素材 (STAR_MATS。data/planet.js) ごとに1区画 (素材の順。まだ見つけていない素材の区画は空。ほかの星の素材の山は出さない)。倉庫の個数が WH_TIERS を超えるごとに、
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
    const j = STAR_MATS.findIndex(m => m.key === items[i].key);
    if (j < 0 || j >= WH_N) continue;
    const k = Math.min(items[i].n, 5 + Math.floor(Math.sqrt(items[i].n) * 2.5), cap - used), span = Math.min(700, 45 * k);
    const tx = WH_BX[j] + WH_BAY_W / 2, ty = WH_BY[j] + WH_BAY_H * 0.62;
    for (let q = 0; q < k; q++, used++){
      const f = F.head; F.head = (f + 1) % WH_FLY_MAX;
      if (!F.on[f]) F.n++;
      const a = Math.random() * Math.PI * 2, burst = 50 + Math.random() * 90;
      F.on[f] = 1; F.m[f] = STAR_MATS[j].id; F.bay[f] = j;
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

/* 司令塔の大水晶 (game/crystal.js)。削れると接点の反対へ押し込まれて光り、一片が割れると弾む (render/crystal-fx.js)。勢いがつくほど明るい。削った割合でひびが増える。壊れたら根元だけ */
const CRYSTAL_FLASH_MS = 140;
// 絵 (uaXf / uaImg の並びの途中で呼ぶ)。glow = 1 なら光の重ね塗り (加算) で、もう1回描く
function drawCrystalArt(now, sx, sy, S, A, glow){
  const cx = sx + (CRYSTAL_X - BASE_X) * S, cy = sy + CRYSTAL_DY * S;
  if (state.crystalHp <= 0){ if (!glow){ uaXf(cx, cy, 0); uaImg(A.crystalBroken, 0, 0, S); } return; }
  const p = crystalPunch(now) * S;
  uaXf(cx + cfx.nx * p, cy + cfx.ny * p, 0, crystalPop(now));
  uaImg(A.crystal, 0, 0, S);
  const k = crystalStage();
  if (k > 0 && !glow) uaImg(A.crack[k] || (A.crack[k] = svgBake("base/crystal_crack", 3, { k }, k)), 0, 0, S);
}
// 削れた直後の光と、表示板 (削れる数・残りの HP: render/crystal-panel.js)
function drawCrystalUi(now, sx, sy, S, A){
  const t = now - crystal.hitAt, b = now - cfx.bigAt;
  let a = t >= 0 && t < CRYSTAL_FLASH_MS ? 0.4 * (1 - t / CRYSTAL_FLASH_MS) : 0;
  if (t >= 0 && t < CRYSTAL_REST_MS) a += 0.22 * crystal.flow * (1 - t / CRYSTAL_REST_MS);   // 勢い: 削っている間ずっと内から光り、止めると冷める
  if (b >= 0 && b < 320) a += 0.3 * (1 - b / 320);
  if (state.crystalHp > 0 && a > 0){
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(0.8, a);
    drawCrystalArt(now, sx, sy, S, A, 1); uaEnd();
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  drawCrystalShards(now);   // かけら・割れる波 (表示板の下。削れる数を隠さない)
  drawCrystalPanel(now, sx, sy, S, A);
}

/* 倉庫: 区画 → 素材の山 (下の段から積む) → 素材の札。山が増えた区画は、少しずつずらして置き、素材の色に光らせる。
   吸い込み (whSuck) のあとは、アイコンが届き終わる頃に山が増える。
   山が動いていない翼 (左右それぞれ) は、区画・山・札をまとめて 1 枚の画像に焼いておき、それを貼るだけにする
   (何百ものアイコンを毎フレーム描かない)。ズーム・解像度・山の数が変わったら焼き直す。寄りすぎて画像が大きすぎるときは焼かずに描く */
const WH_PER = WH_COLS * WH_ROWS;       // 1 つの翼の区画の数
const WH_WING_PAD = 10;                 // 翼の画像の余白 (山のアイコンが区画から少しはみ出す分)
const WH_WING_W = WH_COLS * WH_BAY_W + (WH_COLS - 1) * WH_GAP + WH_WING_PAD * 2;
const WH_WING_H = WH_ROWS * WH_BAY_H + (WH_ROWS - 1) * WH_GAP + WH_WING_PAD * 2;
const WH_WING_MAXPX = 2048;
const whFound = new Uint8Array(WH_N);   // 区画の素材を見つけたか (変わったら焼き直す)
const whWing = [0, 1].map(() => ({ cv: null, g: null, S: 0, dpr: 0, ver: -1, cur: 0 }));   // 焼いた画像 / cur = 中身の版 (山の数が変わると増える)
function drawWarehouse(now, sx, sy, S, A){
  let seq = 0;
  // 山の数を見る (増えたら置く演出を始める)
  for (let j = 0; j < WH_N; j++){
    const m = STAR_MATS[j], f = m && state.found[m.key] ? 1 : 0, W = whWing[j < WH_PER ? 0 : 1];
    if (f !== whFound[j]){ whFound[j] = f; W.cur++; }
    if (!f) continue;
    const c = whCount(state.mats[m.key] || 0), c0 = whShown[j];
    if (c0 < 0){ whShown[j] = c; whFrom[j] = c; }                               // 初めて描く: 置く演出はしない
    else if (c > c0){ whFrom[j] = c0; whShown[j] = c; whAt[j] = Math.max(now + (seq++) * WH_STAGGER_MS, whArrive[j] - 150); }
    else if (c < c0){ whShown[j] = c; whFrom[j] = c; }                           // 使って減った
    if (whShown[j] !== c0) W.cur++;
  }
  for (let w = 0; w < 2; w++){
    const x0 = WH_BX[w * WH_PER] - WH_WING_PAD, y0 = WH_BY[w * WH_PER] - WH_WING_PAD;   // 翼の画像の左上 (基地の座標)
    const pw = Math.ceil(WH_WING_W * S * DPR), ph = Math.ceil(WH_WING_H * S * DPR), C = whWing[w];
    if (whWingBusy(w, now) || pw > WH_WING_MAXPX || ph > WH_WING_MAXPX){ whDrawWing(ctx, w, sx, sy, S, A, now); continue; }
    if (C.ver !== C.cur || C.S !== S || C.dpr !== DPR){
      if (!C.cv){ C.cv = document.createElement("canvas"); C.g = C.cv.getContext("2d"); }
      if (C.cv.width !== pw || C.cv.height !== ph){ C.cv.width = pw; C.cv.height = ph; }
      else { C.g.setTransform(1, 0, 0, 1, 0, 0); C.g.clearRect(0, 0, pw, ph); }
      const ok = whDrawWing(C.g, w, -x0 * S, -y0 * S, S, A, now);
      C.S = S; C.dpr = DPR; C.ver = ok ? C.cur : -1;   // 絵がまだ読み込み中なら、次のフレームで焼き直す
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(C.cv, Math.round((sx + x0 * S) * DPR), Math.round((sy + y0 * S) * DPR));
  }
  uaEnd();
  // 山が増えたばかりの区画 / 吸い込んだ素材が届いた区画を、素材の色で光らせる
  for (let j = 0; j < WH_N; j++){
    if (!STAR_MATS[j]) continue;
    const t = now - whAt[j], h = now - whHitAt[j];
    let a = 0;
    if (t >= 0 && t <= WH_FLASH_MS && whFrom[j] < whShown[j]) a = 0.4 * (1 - t / WH_FLASH_MS);
    if (h >= 0 && h < 240) a = Math.max(a, 0.3 * (1 - h / 240));
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = STAR_MATS[j].color;
    ctx.fillRect(sx + WH_BX[j] * S, sy + WH_BY[j] * S, WH_BAY_W * S, WH_BAY_H * S);
  }
  ctx.globalAlpha = 1;
}
// 翼 w の山が置かれている途中か (その間は焼かずに毎フレーム描く)
function whWingBusy(w, now){
  for (let j = w * WH_PER; j < (w + 1) * WH_PER; j++)
    if (whFrom[j] < whShown[j] && now < whAt[j] + (whShown[j] - whFrom[j]) * WH_POP_EACH_MS + WH_POP_MS) return true;
  return false;
}
// 翼 w の区画・山・札を g に描く ((sx, sy) = 基地の中心の位置)。絵が全部描けたら true
function whDrawWing(g, w, sx, sy, S, A, now){
  const sz = WH_ICON / 48 * S;
  let ok = true;
  for (let j = w * WH_PER; j < (w + 1) * WH_PER; j++){
    const bx = sx + WH_BX[j] * S, by = sy + WH_BY[j] * S;
    uaXfTo(g, bx, by, 0); ok = uaImgTo(g, A.bay, 0, 0, S) && ok;
    const m = STAR_MATS[j];
    if (!m || !whFound[j]) continue;
    const c = whShown[j], icon = whIcon[m.id] || (whIcon[m.id] = svgBake("mat/" + m.key, 1.3));
    const t = now - whAt[j];
    for (let k = 0; k < c; k++){
      let s = 1;
      if (k >= whFrom[j]){
        const tk = t - (k - whFrom[j]) * WH_POP_EACH_MS;
        if (tk < 0) break;
        if (tk < WH_POP_MS) s = popScale(tk / WH_POP_MS);
      }
      uaXfTo(g, bx + (WH_PILE_X[k] + whJit(j, k, 1) * 2.4) * S, by + (WH_PILE_Y[k] + whJit(j, k, 2) * 1.2) * S, whJit(j, k, 3) * 0.45);
      const q = sz * s; ok = uaImgTo(g, icon, -24 * q, -24 * q, q) && ok;   // アイコンの真ん中を山の位置に
    }
    uaXfTo(g, bx + 3.5 * S, by + 3.5 * S, 0); ok = uaImgTo(g, icon, 0, 0, S * 0.25) && ok;
  }
  return ok;
}
