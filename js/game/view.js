"use strict";
/* =========================================================
   game/view.js - キャンバス / カメラ (ズーム) / 自動画質調整
   カメラは常に自機を画面の中央に置く。
   ========================================================= */

// alpha: false = キャンバスは不透明 (いつも黒で塗ってから描く)。ページとの重ね合わせが要らず、合成が軽い
const cv = $("game"), ctx = cv.getContext("2d", { alpha: false });
let DPR = 1;              // いまのキャンバスの拡大率 (render/ship-art.js が変換を組むのに使う)
let CW = 0, CH = 0;       // キャンバスの大きさ (CSS px)

const ZOOM_MIN = 0.12, ZOOM_MAX = 2.5;
let zoom = clamp(state.zoom, ZOOM_MIN, ZOOM_MAX);
function applyZoom(f){
  const z0 = zoom;
  zoom = clamp(zoom * f, ZOOM_MIN, ZOOM_MAX); state.zoom = zoom;
  if (zoom !== z0) sndZoom(zoom);   // ダイヤルの目盛りの音 (game/sound.js)
}

let devDpr = 0;   // いまの画面の細かさ (別の画面へウィンドウを移すと変わる)
function resize(){
  if ((window.devicePixelRatio || 1) !== devDpr){ devDpr = window.devicePixelRatio || 1; dprCap = dprTop = dprMax(); }
  const r = $("main").getBoundingClientRect(), dpr = Math.min(dprCap, Math.max(1, window.devicePixelRatio || 1));
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  CW = r.width; CH = r.height; DPR = dpr;
  // 大きさが同じなら作り直さない (スマホはアドレスバーの出入りで何度も呼ばれる。作り直すと中身もメモリも捨てる)
  if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => setTimeout(resize, 220));
// スマホはアドレスバーの出入りで高さが変わる。visualViewport の方が実寸に近い
if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);

cv.addEventListener("wheel", e => {
  e.preventDefault();
  applyZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
}, { passive: false });
window.addEventListener("dragstart", e => e.preventDefault());   // 要素のゴーストドラッグを止める

// ワールド座標 → 画面座標 (CSS px)
// camX / camY = 画面の揺れ (ワールド単位。ふだんは 0。game/hitstop.js の hitCam)
let camX = 0, camY = 0;
const toScreenX = x => (x - player.x - camX) * zoom + CW / 2;
const toScreenY = y => (y - player.y - camY) * zoom + CH / 2;

/* ---------- 自動画質調整 (解像度を段で上げ下げ) ----------
   描画が追いつかないとき (目標の間隔の 1.25 倍より遅いフレームが約 1.5 秒続いたら)、キャンバスの解像度を 1 段 (0.25) 下げる
   (2 → 1.75 → 1.5 → 1.25 → 1)。十分軽くなったら (12 秒以上 目標に近い) 1 段戻す。
   戻したすぐあと (8 秒以内) にまた遅くなったら、その段を上限にして、それ以上は戻さない (行ったり来たりしない)。
   解像度の上限は 2倍 (画面がそれより細かくても)、省電力モードでは 1.5倍。1 倍より下げない (ぼやけるので) */
const DPR_STEP = 0.25;
const dprMax = () => Math.max(1, Math.min(window.devicePixelRatio || 1, state.powerSave ? 1.5 : 2));
let dprCap = dprMax(), dprTop = dprCap, frameEMA = 16.7, slowFrames = 0, fastFrames = 0, dprUpAt = -1e9;
function trackFrameRate(ms, target, now){
  if (!(ms > 0) || ms > 100) return;   // 裏タブ復帰・一時停止中の間引きなどの異常値は無視
  frameEMA += (ms - frameEMA) * 0.05;
  if (frameEMA > target * 1.25){
    fastFrames = 0;
    if (dprCap > 1 && ++slowFrames > 1500 / target){
      if (now - dprUpAt < 8000) dprTop = dprCap - DPR_STEP;   // 戻したらすぐ遅くなった: ここを上限に
      setDprCap(dprCap - DPR_STEP);
    }
  } else {
    slowFrames = 0;
    if (dprCap < dprTop && frameEMA < target * 1.1){
      if (++fastFrames > 12000 / target){ dprUpAt = now; setDprCap(dprCap + DPR_STEP); }
    } else fastFrames = 0;
  }
}
function setDprCap(v){
  const c = clamp(Math.round(v / DPR_STEP) * DPR_STEP, 1, dprMax());
  slowFrames = fastFrames = 0;
  if (c === dprCap) return;
  dprCap = c; resize();
}
// 設定の「省電力モード」を切り替えた時: 解像度の上限を合わせ直す
function applyPowerSave(){ dprCap = dprTop = dprMax(); frameEMA = state.powerSave ? 1000 / 30 : 1000 / 60; slowFrames = fastFrames = 0; dprUpAt = -1e9; resize(); }
