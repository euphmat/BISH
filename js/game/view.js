"use strict";
/* =========================================================
   game/view.js - キャンバス / カメラ (ズーム) / 自動画質調整
   カメラは常に自機を画面の中央に置く。
   ========================================================= */

const cv = $("game"), ctx = cv.getContext("2d");
let DPR = 1;              // いまのキャンバスの拡大率 (render/ship-art.js が変換を組むのに使う)
let CW = 0, CH = 0;       // キャンバスの大きさ (CSS px)

const ZOOM_MIN = 0.12, ZOOM_MAX = 2.5;
let zoom = clamp(state.zoom, ZOOM_MIN, ZOOM_MAX);
function applyZoom(f){
  const z0 = zoom;
  zoom = clamp(zoom * f, ZOOM_MIN, ZOOM_MAX); state.zoom = zoom;
  if (zoom !== z0) sndZoom(zoom);   // ダイヤルの目盛りの音 (game/sound.js)
}

function resize(){
  const r = $("main").getBoundingClientRect(), dpr = Math.min(dprCap, window.devicePixelRatio || 1);
  CW = r.width; CH = r.height;
  cv.width = Math.max(1, Math.round(CW * dpr)); cv.height = Math.max(1, Math.round(CH * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); DPR = dpr;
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
const toScreenX = x => (x - player.x) * zoom + CW / 2;
const toScreenY = y => (y - player.y) * zoom + CH / 2;

/* ---------- 自動画質調整 ----------
   高解像度ディスプレイで描画が追いつかないとき (目標の 2/3 未満の fps が約2秒続いたら)、
   キャンバスの解像度を 1倍に落とす。十分軽くなったら (20秒以上 目標に近い fps) 元に戻す (戻すのは1回まで)。
   解像度の上限は 2倍、省電力モードでは 1.5倍 */
const dprMax = () => state.powerSave ? 1.5 : 2;
let dprCap = dprMax(), frameEMA = 16.7, slowFrames = 0, fastFrames = 0, dprRestores = 0;
function trackFrameRate(ms, target){
  if (!(ms > 0) || ms > 100) return;   // 裏タブ復帰・一時停止中の間引きなどの異常値は無視
  frameEMA += (ms - frameEMA) * 0.05;
  if (dprCap > 1 && (window.devicePixelRatio || 1) > 1){
    slowFrames = frameEMA > target * 1.5 ? slowFrames + 1 : 0;
    if (slowFrames > 2000 / target){ dprCap = 1; slowFrames = fastFrames = 0; resize(); }
  } else if (dprCap === 1 && dprRestores < 1){
    fastFrames = frameEMA < target * 1.08 ? fastFrames + 1 : 0;
    if (fastFrames > 20000 / target){ dprCap = dprMax(); dprRestores++; fastFrames = slowFrames = 0; resize(); }
  }
}
// 設定の「省電力モード」を切り替えた時: 解像度の上限を合わせ直す
function applyPowerSave(){ dprCap = dprMax(); frameEMA = state.powerSave ? 1000 / 30 : 1000 / 60; slowFrames = fastFrames = dprRestores = 0; resize(); }
