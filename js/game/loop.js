"use strict";
/* =========================================================
   game/loop.js - メインループと、開始 / 一時停止 / 自動保存
   ========================================================= */

let started = false;
// タイトル画面・設定・装備モーダル・積み荷の画面を開いている間はゲームを止める
const isPaused = () => !started || settingsOpen || equipOpen || cargoOpen;

// オーバーレイが出ている間はスマホの操作系を隠す (css/mobile.css の body.ui-open)
function syncUiOpen(){ document.body.classList.toggle("ui-open", isPaused()); }

function startGame(){
  if (started) return;
  started = true;
  $("startOverlay").classList.add("hide");
  syncUiOpen();
  sfx("start");
}

/* 発熱対策: 省電力モードでは 30fps に間引く。止まっている間は画面がほぼ変わらないので 4fps まで落とす */
const PS_FRAME_MS = 1000 / 30, PAUSED_FRAME_MS = 250, SAVE_EVERY = 5;
let last = 0, hudT = 0, saveT = SAVE_EVERY;
function frame(now){
  requestAnimationFrame(frame);
  const paused = isPaused();
  const gap = paused ? PAUSED_FRAME_MS : state.powerSave ? PS_FRAME_MS : 0;
  if (gap && now - last < gap - 4) return;   // 間引くフレーム (vsync の揺れぶん 4ms の余裕を見る)
  trackFrameRate(now - last, state.powerSave ? PS_FRAME_MS : 1000 / 60);
  if (now > last){ perfAdd("frameMs", now - last); perf.fps = 1000 / perf.frameMs; }
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;

  const t0 = performance.now();
  if (!paused){
    state.playTime += dt;
    updatePlayer(dt, now);
    updateBase(dt, now);    // 宇宙基地 (入港・修復・耐久の知らせ)
    updateCargo(dt, now);   // 積み荷 (帰還の集計・救難・残骸)
    updateDrill(dt, now);   // メインウェポン
    updateBlade(dt, now);   // サブウェポン
    updateSubs(dt, now);    // サブ機 (最大 4 機。自分で掘って帰ってくる: game/sub.js)
    updateBot(dt, now);     // ボット
    updateBomb(dt, now);    // ボム
    updateWater(dt);        // 水の流れ (惑星の中心へ)
    updateDrops(dt, now);   // 飛び散った素材 (落ちる・吸い寄せて拾う)
    saveT -= dt;
    if (saveT <= 0){ saveT = SAVE_EVERY; saveState(); }
  } else {
    player.moving = player.boosting = false; player.vx = player.vy = 0;
    drill.on = blade.on = false;
  }
  const t1 = performance.now();
  updateSound(dt, now);   // 音 (止まっている間も: 持続音を下げ、BGM をこもらせる)
  const t2 = performance.now();
  draw(now);
  drawMinimap();
  updateBankUI(now);   // 帰還の集計の数字 (出ている間だけ: ui/bank.js)
  perfAdd("updateMs", t1 - t0); perfAdd("soundMs", t2 - t1); perfAdd("drawMs", performance.now() - t2);
  updateDevHud(now);
  hudT -= dt;
  if (hudT <= 0){ hudT = 0.2; updateHUD(); updatePanel(); }
}

// ページを離れる / 裏に回るときに保存
window.addEventListener("pagehide", saveState);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveState(); });
