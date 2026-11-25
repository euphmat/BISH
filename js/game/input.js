"use strict";
/* =========================================================
   game/input.js - キーボード / スティックの入力をまとめる

   PC   : WASD / 矢印キーで移動、スペース長押しで高速移動
   スマホ: ui/mobile.js のバーチャルスティックが touchAxis に、» ボタンが boostTouchOn に書き込む
   ========================================================= */

const KEY_DIR = {
  w: [0, -1], arrowup: [0, -1],
  s: [0, 1],  arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0],
  d: [1, 0],  arrowright: [1, 0],
};
const keys = {};
const touchAxis = { x: 0, y: 0, mag: 0, on: false };   // mag は 0〜1 のアナログ量
let boostKey = false;       // スペース押下中 (PC)
let boostTouchOn = false;   // スマホのトグル (セッション内のみ保持)

window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.code === "Space"){
    e.preventDefault();   // ページのスクロールと、フォーカス中ボタンの再押下を止める
    boostKey = true;
    return;
  }
  const k = e.key.toLowerCase();
  if (k in KEY_DIR){
    keys[k] = true;
    if (k.startsWith("arrow")) e.preventDefault();
  }
});
window.addEventListener("keyup", e => {
  if (e.code === "Space"){ boostKey = false; return; }
  const k = e.key.toLowerCase();
  if (k in KEY_DIR) keys[k] = false;
});
// フォーカスを失ったら全部離した扱い (押しっぱなしの取り残し防止)
function clearInput(){
  for (const k in keys) keys[k] = false;
  boostKey = false;
}
window.addEventListener("blur", clearInput);

/* いまの移動入力。{x, y} は単位ベクトル、mag は速さの割合 (0〜1)。入力が無ければ null。
   キーボードが優先 (スティックと同時に触ったとき、キーの方が意図がはっきりしている) */
function readMoveInput(){
  let ax = 0, ay = 0;
  for (const k in KEY_DIR){ if (keys[k]){ ax += KEY_DIR[k][0]; ay += KEY_DIR[k][1]; } }
  ax = clamp(ax, -1, 1); ay = clamp(ay, -1, 1);
  if (ax || ay){ const l = Math.hypot(ax, ay); return { x: ax / l, y: ay / l, mag: 1 }; }
  if (touchAxis.on && touchAxis.mag > 0) return { x: touchAxis.x, y: touchAxis.y, mag: touchAxis.mag };
  return null;
}
