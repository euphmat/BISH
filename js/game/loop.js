"use strict";
/* =========================================================
   game/loop.js - メインループと、開始 / 一時停止 / 自動保存
   ========================================================= */

let started = false;
// タイトル画面・設定・装備モーダルを開いている間はゲームを止める
const isPaused = () => !started || settingsOpen || equipOpen;

// オーバーレイが出ている間はスマホの操作系を隠す (css/mobile.css の body.ui-open)
function syncUiOpen(){ document.body.classList.toggle("ui-open", isPaused()); }

function startGame(){
  if (started) return;
  started = true;
  $("startOverlay").classList.add("hide");
  syncUiOpen();
  sfx("start");
  toast(state.playTime > 0 ? "前回の場所から再開" : `宇宙基地から ${PLANET_NAME} へ — 降りてドリルを押し当てて掘ろう`, "good");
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
    updateDrill(dt, now);   // メインウェポン
    updateBlade(dt, now);   // サブウェポン
    updateBot(dt, now);     // ボット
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
  perfAdd("updateMs", t1 - t0); perfAdd("soundMs", t2 - t1); perfAdd("drawMs", performance.now() - t2);
  updateDevHud(now);
  hudT -= dt;
  if (hudT <= 0){ hudT = 0.2; updateHUD(); updatePanel(); }
}

// ページを離れる / 裏に回るときに保存
window.addEventListener("pagehide", saveState);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveState(); });
