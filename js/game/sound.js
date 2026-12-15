"use strict";
/* =========================================================
   game/sound.js - ゲームの音 (持続音・出来事の音のまとめ・場所の響き・BGM の混ぜ具合)

   - ドリル: モーター (回転に合わせて D2 → G2 → D3 と上がり、硬い素材に当たると少し負けて下がる)
             + 素材ごとの擦れる音 (素材が変わったらクロスフェード) + 1回当たるごとの削る音 (壊れかけほど少し高い)
   - 大水晶: 長く削り続けるので控えめに、でも気持ちよく。武器によらず「キン」(4 回に 1 回強く・勢いで上の音域へ) と、一片が割れる「シャリン」・削りきりの和音
             (sndCrystal・sndCrystalChip。擦れる音は無し・モーターは小さく・BGM も下げない)
   - ブレード: 削る音 + 刃の「シャッ」、大きく振るたびに「ヒュッ」 / ボット: 雷 + 削る音 (離れるほど小さく、左右に振る)
   - ブロックの破壊: 1フレームに壊れた分をまとめて鳴らす (同じ素材は1回に、数が多いほど大きく)。
     飛び散った素材を拾うと「チン」(続けて取ると、ト長調の5音を上がって下がる: sndPickup)
   - 場所の響き (0.25秒ごと): 地中ほど残響が深い / 海の中はこもって少し低い / 宇宙は乾いて細い
   - BGM: 掘っている間は少し下げて削る音を聞かせ、設定・装備を開いている間はこもらせる
   毎フレームは「値が変わったときだけ」AudioParam を動かす。新しいノードを作るのは音が鳴る出来事のときだけ
   ========================================================= */

// 素材ごとの音の名前 (毎回文字列をつなげないように先に作る) と硬さ (0〜1。モーターが負ける量)
const SND_HIT = MATS.map(m => m ? "hit/" + matSnd(m.key) : "");
const SND_BRK = MATS.map(m => m ? "brk/" + matSnd(m.key) : "");
const SND_GRIND = MATS.map(m => m ? "grind/" + matSnd(m.key) : "");
const SND_HARD = new Float32Array(MATS.map(m => m ? clamp((m.hp - 15) / 300, 0, 1) : 0));
const SND_ATTACH = { nose: "eq/nose", wing: "eq/wing", bot: "eq/bot", bomb: "eq/bomb" };   // 装備を付けた音 (スロットの種類ごと。slotType で引く)
const SND_HOVER_RATE = { nose: 1, wing: dspSemi(2), bot: dspSemi(5), bomb: dspSemi(7) };   // 受け口の上の音程 (D4 / E4 / G4 / A4。種類ごと)
const SND_BRK_MAX = 4;
const CRY_STEPS = [0, 2, 1, 3, 2, 4, 3, 5];   // 大水晶の「キン」の音程 (5音の上を、行きつ戻りつ上がる。勢いで CRY_UP 段まで上へ)
const CRY_UP = 3, CRY_CHIP = [0, 2, 4, 2, 5, 3, 4, 1];   // 一片が割れるたびの音程 (5音の上)
const CRY_MS = 130, CRY_DENY_MS = 450;        // 「キン」・削れないときの「コッ」を鳴らす間隔
const gsnd = {
  motor: null, engine: null, grind: null, grindMat: 0, want: 0, wantT: 0,
  boost: false, swing: 0, envT: 0, water: false, digT: 9,
  brkN: 0, brkM: new Uint8Array(SND_BRK_MAX), brkC: new Uint16Array(SND_BRK_MAX), brkX: new Float32Array(SND_BRK_MAX), brkY: new Float32Array(SND_BRK_MAX),
  combo: 0, comboT: -1e9, cryT: -1e9, cryN: 0, fragT: -1e9, fragN: 0, zoomStep: -1, zoomT: 0,
};
const sndWarmed = new Uint8Array(MATS.length);   // 素材の音を焼く順番に入れたか

/* ---------- 世界の中の位置 → 左右と大きさ ---------- */
const sndPan = x => clamp((x - player.x) * zoom / Math.max(240, CW * 0.5), -1, 1) * 0.75;
function sndAtt(x, y){ const d = Math.hypot(x - player.x, y - player.y) / 300; return 1 / (1 + d * d); }
// 遠すぎて聞こえない音は鳴らさない (遠くで掘っているサブ機の音で、声とノードを使わないように)
function sfxAt(name, x, y, gain, rate, delay){ if (!snd.ctx) return; const g = (gain ?? 1) * sndAtt(x, y); if (g >= 0.02) sfx(name, g, rate, sndPan(x), delay); }

/* ---------- 出来事 (game/ の各ファイルから呼ぶ) ---------- */
// 武器が当たった (削る音。大水晶 (CRYSTAL_CELL) は sndCrystal が鳴らす)。kind: 0 ドリル / 1 ブレード / 2 ボット。i = 接点のセル (壊れかけほど少し高く鳴る)
function sndHit(kind, m, x, y, i){
  if (!snd.ctx || !m || i === CRYSTAL_CELL) return;
  gsnd.digT = 0;
  const left = i >= 0 && MAXHP[i] > 0 ? clamp(HP[i] / MAXHP[i], 0, 1) : 0, rate = 1 + 0.06 * (1 - left);
  if (kind === 0) sfxAt(SND_HIT[m], x, y, 1, rate);
  else if (kind === 1){ sfxAt(SND_HIT[m], x, y, 0.55, rate * dspSemi(2)); sfxAt("blade/slice", x, y); }
  else sfxAt(SND_HIT[m], x, y, 0.4, rate * dspSemi(2));
}
// 大水晶に当たった (game/crystal.js)。何の武器がいくつ当たっても、削れたら CRY_MS に1回の「キン」・削れないときは CRY_DENY_MS に1回の鈍い「コッ」
function sndCrystal(ok, x, y, now){
  if (!snd.ctx) return;
  const B = gsnd;
  if (now >= B.cryT && now - B.cryT < (ok ? CRY_MS : CRY_DENY_MS)) return;
  B.cryT = now; B.cryN++;
  if (ok) sfxAt("crystal/tap", x, y, B.cryN % 4 ? 0.75 : 1, dspSemi(pentaSemi(CRY_STEPS[B.cryN % CRY_STEPS.length] + Math.round(crystal.flow * CRY_UP))));
  else sfxAt("crystal/deny", x, y);
}
// 大水晶の一片が割れた (end = 共鳴を削りきった締め)。「キン」の代わりに鳴る
function sndCrystalChip(end, x, y, now){
  if (!snd.ctx) return;
  gsnd.cryT = now;
  if (end) sfxAt("crystal/end", x, y);
  else sfxAt("crystal/chip", x, y, 1, dspSemi(pentaSemi(CRY_CHIP[crystal.chips % CRY_CHIP.length])));
}
function sndZap(x, y, m, i){
  if (!snd.ctx) return;
  sfxAt("zap", x, y);
  sndHit(2, m, x, y, i);
}
// ブロックが壊れた: このフレームの分をためておき、updateSound でまとめて鳴らす
function sndBreak(m, x, y){
  if (!snd.ctx) return;
  const B = gsnd;
  let k = 0;
  while (k < B.brkN && B.brkM[k] !== m) k++;
  if (k === B.brkN){
    if (B.brkN < SND_BRK_MAX){ B.brkN++; B.brkM[k] = m; B.brkC[k] = 0; B.brkX[k] = 0; B.brkY[k] = 0; }
    else k = SND_BRK_MAX - 1;
  }
  B.brkC[k]++; B.brkX[k] += x; B.brkY[k] += y;
}
function sndBreakFlush(now){
  const B = gsnd;
  if (!B.brkN) return;
  for (let k = 0; k < B.brkN; k++){
    const n = B.brkC[k], m = B.brkM[k];
    sfxAt(SND_BRK[m], B.brkX[k] / n, B.brkY[k] / n, Math.min(1.7, 1 + 0.32 * Math.log2(n)));
  }
  B.brkN = 0;
}
// 飛び散った素材を拾った (game/drops.js。1フレームの分をまとめて): 「チン」。0.9秒以内に続けて取ると、5音を上がって下がる (G5 → E7 → G5 …)
function sndPickup(total, rare, now){
  if (!snd.ctx) return;
  const B = gsnd;
  if (now >= B.comboT && now - B.comboT < 70) return;   // 吸い込みが続くときは鳴らしすぎない
  B.combo = now - B.comboT < 900 ? B.combo + 1 : 0;
  B.comboT = now;
  const s = B.combo % 18, step = s < 10 ? s : 18 - s;
  sfx(rare ? "pickup_rare" : "pickup", Math.min(1.4, 1 + 0.12 * (total - 1)), dspSemi(pentaSemi(step)), 0, 0);
}
// フラグメントを拾った: 大水晶を削っている間ずっと続くので、小さく・間をあけて・高くなりすぎないように
function sndFragPickup(now){
  if (!snd.ctx) return;
  const B = gsnd;
  if (now >= B.fragT && now - B.fragT < 220) return;
  B.fragT = now; B.fragN++;
  sfx("pickup", 0.4, dspSemi(pentaSemi(B.fragN % 4) - 5), 0, 0);
}
function sndLevelUp(){ sfx("levelup"); sndDuck(0.5, 0.8); sndMusicDuck(2.2); }
function sndDiscover(){ sfx("discover"); sndDuck(0.6, 0.6); sndMusicDuck(1.8); }
function sndClear(){ sfx("clear"); sndDuck(0.4, 1.5); sndMusicDuck(3.4); }
function sndAttach(slot, delay){ sfx(SND_ATTACH[slotType(slot)] || "eq/nose", 1, 1, 0, delay); }
// ズーム: 段 (1段 ≒ ×1.25) が変わるたびに、目盛りの「ティッ」を5音の上で鳴らす (ダイヤルを回す手ざわり)
function sndZoom(z){
  if (!snd.ctx) return;
  const step = Math.round(Math.log(z / ZOOM_MIN) / Math.log(1.25)), now = performance.now();
  if (step === gsnd.zoomStep || now - gsnd.zoomT < 40) return;
  gsnd.zoomStep = step; gsnd.zoomT = now;
  sfx("ui/tick", 0.8, dspSemi(pentaSemi(step) + 12 - 19));
}

/* ---------- 毎フレーム ---------- */
function updateSound(dt, now){
  if (!snd.ctx) return;
  const run = started && !isPaused(), menu = settingsOpen || equipOpen || newsOpen;

  // --- ドリルのモーター ---
  const de = equippedIn("nose"), hasDrill = !!(de && de.kind === "drill");
  if (run && hasDrill && !gsnd.motor) gsnd.motor = sndLoop("loop/motor");
  if (gsnd.motor){
    if (!hasDrill){ sndLoopStop(gsnd.motor, 0.08); gsnd.motor = null; }
    else {
      const cut = run && drill.on, cry = cut && drill.contactI === CRYSTAL_CELL, mv = run && player.moving;
      sndSet(gsnd.motor.src.playbackRate, cry ? 1.122 : cut ? 1.498 * (1 - 0.045 * SND_HARD[drill.contactMat]) : mv ? 1 : 0.749, cut ? 0.05 : 0.22);
      sndSet(gsnd.motor.g.gain, !run ? 0 : cry ? SND_MIX.motorCrystal : cut ? SND_MIX.motorCut : mv ? SND_MIX.motorMove : SND_MIX.motorIdle, 0.07);
    }
  }
  // --- 擦れる音 (接点がブロックの境目でちらつくので、同じ素材が 70ms 続いたら切り替える) ---
  const want = run && drill.on && drill.contactI !== CRYSTAL_CELL ? drill.contactMat : 0;
  if (want !== gsnd.want){ gsnd.want = want; gsnd.wantT = now; }
  if (want && want !== gsnd.grindMat && (now - gsnd.wantT > 70 || !gsnd.grind)){
    sndLoopStop(gsnd.grind, 0.05);
    gsnd.grind = sndLoop(SND_GRIND[want]); gsnd.grindMat = want;
  }
  if (gsnd.grind){
    sndSet(gsnd.grind.g.gain, want ? SFX[SND_GRIND[gsnd.grindMat]].gain * SND_MIX.grind : 0, want ? 0.025 : 0.06);
    if (!want && now - gsnd.wantT > 800){ sndLoopStop(gsnd.grind, 0.05); gsnd.grind = null; gsnd.grindMat = 0; }
  }

  // --- エンジン (速さで開いて明るくなる。高速移動で大きく) ---
  if (run && !gsnd.engine) gsnd.engine = sndLoop("loop/engine", true);
  if (gsnd.engine){
    const sp = run ? Math.min(1, Math.hypot(player.vx, player.vy) / BASE_SPEED) : 0, bo = run && player.boosting;
    sndSet(gsnd.engine.g.gain, !run ? 0 : bo ? SND_MIX.engineBoost : SND_MIX.engineIdle + (SND_MIX.engineMove - SND_MIX.engineIdle) * sp, 0.12);
    sndSet(gsnd.engine.f.frequency, bo ? 4200 : 380 + 900 * sp, 0.15);
    sndSet(gsnd.engine.src.playbackRate, bo ? 1.35 : 0.85 + 0.15 * sp, 0.25);
  }
  const bo = run && player.boosting;
  if (bo !== gsnd.boost){ gsnd.boost = bo; if (run) sfx(bo ? "boost/on" : "boost/off"); }

  // --- 切っている間、刃が1回転するごとに風切り音 (回転の角度が半周を越えたとき) ---
  if (run && blade.amp > 0.45 && gsnd.swing < Math.PI && blade.spin >= Math.PI) sfx("blade/swing", blade.amp);
  gsnd.swing = blade.spin;
  // --- ボットが現れた (1体ずつ) ---
  for (let k = 0; k < bots.length; k++){
    const b = bots[k];
    if (run && b.active && !b.sndOn) sfxAt("bot/puff", b.x, b.y);
    b.sndOn = b.active;
  }

  sndBreakFlush(now);

  // --- 場所の響きと、近くの素材の音を先に焼く (0.25秒ごと) ---
  gsnd.envT -= dt;
  if (gsnd.envT <= 0){
    gsnd.envT = 0.25;
    const loc = locationAt(player.x, player.y);
    gsnd.water = loc.inSea;
    if (loc.inSea) sndEnv(1400, 0.3, dspSemi(-1));
    else if (loc.depth > 1.5){ const k = clamp(loc.depth / 50, 0, 1); sndEnv(16000 - 5000 * k, 0.18 + 0.26 * k, 1); }
    else if (loc.depth < -60) sndEnv(7000, 0.03, 1);
    else sndEnv(20000, 0.09, 1);
    sndWarmNear();
  }

  // --- BGM ---
  gsnd.digT += dt;
  sndMusicTick(dt, run && (gsnd.digT < 0.4 || (drill.on && drill.contactI !== CRYSTAL_CELL) || (blade.on && blade.contactI !== CRYSTAL_CELL)), menu, gsnd.water);
}

// 自機のまわりの素材の音を、触る前に焼いておく (空いている時間に)
function sndWarmNear(){
  const cx = w2g(player.x), cy = w2g(player.y), R = 10;
  for (let gy = cy - R; gy <= cy + R; gy += 2){
    if (gy < 0 || gy >= D) continue;
    for (let gx = cx - R; gx <= cx + R; gx += 2){
      if (gx < 0 || gx >= D) continue;
      const m = ORIG[gy * D + gx];
      if (m && !sndWarmed[m]){ sndWarmed[m] = 1; sndWarm(SND_GRIND[m]); sndWarm(SND_HIT[m]); sndWarm(SND_BRK[m]); }
    }
  }
}

// タイトル画面の空いている時間に、すぐ使う音を焼いておく (画面の音 → 出撃 → 持続音 → 出来事 → 出撃地点の素材)
for (const n of Object.keys(SFX)) if (/^(ui|eq)\//.test(n)) sndWarm(n);
["start", "loop/motor", "loop/engine", "pickup", "pickup_rare", "crystal/tap", "crystal/chip", "crystal/end", "crystal/deny", "boost/on", "boost/off", "levelup", "discover", "craft",
 "zap", "bot/puff", "bot/thunder", "bot/munch", "snow/burst", "blade/slice", "blade/swing", "edge"].forEach(sndWarm);
["grass", "flower", "soil", "leaves", "wood", "cloud"].forEach(k => { const m = MAT_ID[k]; sndWarmed[m] = 1; sndWarm(SND_GRIND[m]); sndWarm(SND_HIT[m]); sndWarm(SND_BRK[m]); });
