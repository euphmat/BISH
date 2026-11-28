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

/* 斜めからキーを離すとき、2つのキーは同じ瞬間には離れない。片方が先に離れたら少しのあいだ斜めのままにする
   (そうしないと、止まったときに上下左右のどれかを向いてしまう) */
const KEY_RELEASE_GRACE_MS = 90;
const keyHold = { x: 0, y: 0, until: 0, n: 0 };
const moveInp = { x: 0, y: 0, mag: 0, key: false };   // 使い回す (毎フレーム作らない)

/* いまの移動入力。{x, y} は単位ベクトル、mag は速さの割合 (0〜1)、key はキーボードからか。入力が無ければ null。
   キーボードが優先 (スティックと同時に触ったとき、キーの方が意図がはっきりしている) */
function readMoveInput(now){
  let ax = 0, ay = 0, n = 0;
  for (const k in KEY_DIR){ if (keys[k]){ ax += KEY_DIR[k][0]; ay += KEY_DIR[k][1]; n++; } }
  ax = clamp(ax, -1, 1); ay = clamp(ay, -1, 1);
  if (ax || ay){
    // 斜め → その片方だけ、になった直後は斜めのまま
    if (n < keyHold.n && ax * ay === 0 && keyHold.x * keyHold.y !== 0 && (ax === keyHold.x || ay === keyHold.y)){
      if (!keyHold.until) keyHold.until = now + KEY_RELEASE_GRACE_MS;
      if (now < keyHold.until){ ax = keyHold.x; ay = keyHold.y; }
    } else {
      keyHold.x = ax; keyHold.y = ay; keyHold.n = n; keyHold.until = 0;
    }
    const l = Math.hypot(ax, ay);
    moveInp.x = ax / l; moveInp.y = ay / l; moveInp.mag = 1; moveInp.key = true;
    return moveInp;
  }
  keyHold.n = 0; keyHold.until = 0;
  if (touchAxis.on && touchAxis.mag > 0){
    moveInp.x = touchAxis.x; moveInp.y = touchAxis.y; moveInp.mag = touchAxis.mag; moveInp.key = false;
    return moveInp;
  }
  return null;
}
