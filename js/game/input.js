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
const touchAxis = { x: 0, y: 0, mag: 0, on: false, ra: NaN };   // mag は 0〜1 のアナログ量。ra = 指の向き (ふるえを除いたもの。stickAxis)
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

/* ---------- スマホのスティックの速さと向き (ui/mobile.js が指のずれを渡す) ----------
   ユーザーの声「感度が高すぎる」への対策。触れた所が中心になるのは ui/mobile.js
   - 振れ幅は土台の半径ほど (指の太さ 1 つ分で全部の速さにならない)。遊び STICK_DEAD
   - 少し倒すとゆっくり: STICK_MIN から STICK_CURVE 乗で上がり、振れ幅の STICK_FULL で最大 (最大の速さは変えない)
   - 指のふるえ (STICK_JITTER px) では向きを変えない。上下左右と斜めの近く (STICK_SNAP 度) は吸い付く (ブロックの格子にまっすぐ掘れる)
   - 曲がるのは遅らせない (進む向きは入力の方向そのまま = ユーザーの指示) */
const STICK_DEAD = 10;     // 遊び (px)
const STICK_FULL = 0.9;    // 振れ幅のこの割合で最大の速さ
const STICK_MIN = 0.08;    // 遊びを出た直後の速さの割合
const STICK_CURVE = 1.6;   // 倒した量 → 速さの曲がり方 (1 = まっすぐ)
const STICK_JITTER = 2;    // 指のふるえ (px)。これより小さな揺れでは向きを変えない
const STICK_SNAP = 7;      // 8 方向に吸い付く幅 (度)

/* 中心からの指のずれ (dx, dy)・振れ幅 maxr (px) から、o (touchAxis) の x, y (単位ベクトル), mag (0〜1), ra を書く。
   dead = 遊び (触れた所が端で中心をずらしたときだけ広げる)。o.ra は前の向き (ふるえを見るため。はじめは NaN) */
function stickAxis(dx, dy, maxr, o, dead){
  const dz = dead > STICK_DEAD ? dead : STICK_DEAD, d = Math.hypot(dx, dy);
  if (d < dz){ o.x = o.y = o.mag = 0; o.ra = NaN; return o; }
  const k = Math.min(1, (d - dz) / Math.max(1, (maxr - STICK_DEAD) * STICK_FULL));   // 遊びを広げても、最大までの長さは同じ
  o.mag = STICK_MIN + (1 - STICK_MIN) * Math.pow(k, STICK_CURVE);
  const a = Math.atan2(dy, dx);
  if (o.ra === o.ra){
    let da = a - o.ra; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(da) >= Math.atan2(STICK_JITTER, d)) o.ra = a;   // ふるえで動く角度より大きく動いたときだけ
  } else o.ra = a;
  const s = stickSnap(o.ra);
  o.x = Math.cos(s); o.y = Math.sin(s);
  return o;
}

/* 8 方向 (45° ごと) の近く STICK_SNAP 度はその方向ちょうどに。外側は残りの角度へ引き伸ばす (つながっていて、どの向きにも向ける) */
function stickSnap(a){
  const SEC = Math.PI / 4, H = SEC / 2, S = STICK_SNAP * Math.PI / 180;
  const c = Math.round(a / SEC) * SEC, off = a - c, ao = Math.abs(off);
  return ao <= S ? c : c + Math.sign(off) * (ao - S) * H / (H - S);
}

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
