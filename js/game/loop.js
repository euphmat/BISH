"use strict";
/* =========================================================
   game/loop.js - メインループと、開始 / 一時停止 / 自動保存
   ========================================================= */

let started = false;
// タイトル画面・設定・装備モーダル・積み荷の画面・アップデート情報・旅立ちの画面を開いている間はゲームを止める
const isPaused = () => !started || settingsOpen || equipOpen || cargoOpen || newsOpen || museumOpen || matsOpen || skillOpen || travelOpen || cxShopOn;

// オーバーレイが出ている間はスマホの操作系を隠す (css/mobile.css の body.ui-open)
function syncUiOpen(){ document.body.classList.toggle("ui-open", isPaused()); }

function startGame(){
  if (started) return;
  started = true;
  $("startOverlay").classList.add("hide");
  syncUiOpen();
  sfx("start");
  texWarm();   // いまの星の素材のテクスチャを、空いている時間に先に焼く (render/block-tex.js。初めて見た素材でカクつかないように)
}

/* フレームの間引き (重さ・発熱・電池の対策)
   - 画面のリフレッシュレートが 60Hz より高い (120Hz・144Hz のスマホやモニター) ときは、60fps 程度に間引く (処理が半分に)。
     間引く数 n = floor(リフレッシュ ÷ 60): 90Hz はそのまま / 120Hz は 2 回に 1 回 = 60fps / 144Hz は 2 回に 1 回 = 72fps / 240Hz は 4 回に 1 回。
     いつも 60fps 以上で、コマの間隔はそろう (ガタつかない)
   - リフレッシュの間隔 (rafMs) は rAF の間隔から見積もる。短い方へはすぐ寄り、長い方へはゆっくり (重いフレームで見誤らない)
   - 省電力モードでは 30fps。止まっている間は画面がほぼ変わらないので 4fps まで落とす */
const FPS_CAP = 60, PS_FRAME_MS = 1000 / 30, PAUSED_FRAME_MS = 250, SAVE_EVERY = 5;
let last = 0, hudT = 0, saveT = SAVE_EVERY, rafPrev = 0, rafMs = 1000 / 60;
function frameGap(paused){
  if (paused) return PAUSED_FRAME_MS;
  if (state.powerSave) return PS_FRAME_MS;
  return Math.max(1, Math.floor(1000 / rafMs / FPS_CAP + 0.1)) * rafMs;
}
function frame(now){
  requestAnimationFrame(frame);
  const raw = now - rafPrev; rafPrev = now;
  if (raw > 3 && raw < 60) rafMs += (raw - rafMs) * (raw < rafMs ? 0.3 : 0.005);
  const paused = isPaused(), gap = frameGap(paused);
  if (now - last < gap - Math.min(4, rafMs * 0.5)) return;   // 間引くフレーム (vsync の揺れの分の余裕を見る)
  if (!paused) trackFrameRate(now - last, gap, now);
  perf.frames++;
  if (now > last){ perfAdd("frameMs", now - last); perf.fps = 1000 / perf.frameMs; }
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;

  const t0 = performance.now();
  if (!paused){
    state.playTime += dt;
    const g = hitstopStep(dt);   // ゲームの秒 (ヒットストップの間は 0: game/hitstop.js)
    if (g > 0){
      updatePlayer(g, now);
      updateBase(g, now);    // 宇宙基地 (入港・修復・耐久の知らせ)
      updateCargo(g, now);   // 積み荷 (帰還の集計・救難・残骸)
      updateOutposts(g, now);   // 増設基地の輸送便 (game/outpost.js)
      updateGates(g, now);   // 遺跡のワープ門 (くぐると、もう一方の門へ: game/gate.js)
      updateTrip(g, now);    // 帰りに要る耐久・節目の知らせ
      updateDrill(g, now);   // メインウェポン
      updateBlade(g, now);   // サブウェポン
      updateGun(g, now);     // 飛び道具 (水鉄砲・サンドガン・フロストレイ・ブーメラン・雪玉) と、飛んでいる弾
      updateSubs(g, now);    // サブ機 (最大 4 機。自分で掘って帰ってくる: game/sub.js)
      updateOpts(g, now);    // オプション (最大 2 機。自機の両脇について掘る: game/option.js)
      updateBot(g, now);     // ボット
      updateBomb(g, now);    // ボム
      updateMoss(g, now);    // 苔の灯の胞子と、灯の中の回復 (game/moss.js)
      updateDelve(g, now);   // 深い層の装備 (焼ける溶岩・連続発破・ドリル爆弾: game/delve.js・game/delve-bot.js)
      updateNeonArms(g, now); // ネオンの星の装備 (時限弾・色ガラスのかけら: game/neon-arms.js)
      updateCannon(g, now);  // 星核砲 (game/cannon.js)
      updateWater(g);        // 水の流れ (惑星の中心へ)
      updateGem(g, now);     // 宝石 (ジェム) の効果 (機首・両翼・機体の分と、飛んでいるもの: game/gem.js)
      updateCorner(g, now);  // 四隅の星のショップと専用強化 (game/corner.js)
      updateSword(g, now);   // 剣 (自機・サブ機・オプションに付けた剣を振る・飛ぶ斬撃・燃える所: game/sword.js)
      updateGolem(g, now);   // 遺跡のゴーレム (落とし物を集めて基地へ・浮いたブロックを運ぶ: game/golem.js)
      updateDrops(g, now);   // 飛び散った素材 (落ちる・吸い寄せて拾う)
      hitstopCommit(now);     // このフレームの手ごたえをまとめて、止める
    }
    saveT -= dt;
    if (saveT <= 0){ saveT = SAVE_EVERY; saveSoon(); }   // 自動保存は空いている時間に (core/state.js。フレームの中で書くとカクついた)
  } else {
    player.moving = player.boosting = false; player.vx = player.vy = 0;
    drill.on = blade.on = guns.nose.on = guns.wing.on = false;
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
