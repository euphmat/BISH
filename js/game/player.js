"use strict";
/* =========================================================
   game/player.js - 自機の移動

   - 前作と同じく慣性なし: 入力した方向へ一定速度で進み、離すと止まる
   - 進む向きは入力の方向そのまま (すぐ曲がる。旋回の途中で別の向きへ流れない = ユーザーの指示: 無駄な旋回で操作しにくかった)
     機首の向き (見た目とドリルの向き) だけを入力の方へなめらかに回す。キーを離しても回りきる (player.turnTo)
   - 高速移動 (ブースト): 手動で動かしている間だけ ×boostMul() (ブースターの段。はじめは ×2 と遅く、石炭で強化して速く: data/ship.js)。
     耐久を使う (尽きたらできない。減り方は data/ship.js の boostEnergy)
   - ブロックは通り抜けられない (掘った穴は通れる)。宙域は半径 WORLD_R の円
   - 新しいゲームは宇宙基地の発着台から始まる (game/base.js の baseSpawn)。
     惑星が新品になった (生成を変えてセーブの惑星が読めない) ときも基地から (前の場所はブロックに埋まっているかもしれない)
   ========================================================= */

const WORLD_R = 9000;      // 宙域の半径 (ワールド単位)。惑星の半径は約 4,300
const PLAYER_R = 10;       // 自機の当たり半径
const BASE_SPEED = 270;    // 通常の移動速度 (ワールド単位 / 秒)
// 機首はなめらかに回す (キーボードもスティックも)。進む向きは待たない
const TURN_K = 16;         // 残りの角度に比例して回る速さ (1/秒)。180° でも 0.2 秒ほどでほぼ向く
const TURN_MIN = 7;        // 最後まで回りきるための最低の回る速さ (ラジアン / 秒)

const player = (() => {
  const sp = baseSpawn(), has = isFinite(state.px) && isFinite(state.py) && !planetFresh;
  return { x: has ? state.px : sp.x, y: has ? state.py : sp.y, vx: 0, vy: 0,
           angle: isFinite(state.angle) ? state.angle : sp.angle, turnTo: NaN, moving: false, boosting: false };
})();
clampToWorld(player);
resolveCollision(player, PLAYER_R);   // 万一ブロックに埋まっていたら外へ

function clampToWorld(p){
  const r = Math.hypot(p.x, p.y), lim = WORLD_R - PLAYER_R;
  if (r > lim){ p.x *= lim / r; p.y *= lim / r; return true; }
  return false;
}

/* 高速移動の演出 (残像と噴射粒子)。寿命は描画側が時刻で見る (render/draw.js の drawBoostFx)。
   毎フレームの処理の中では配列もオブジェクトも作らない (重さのきまり) ので、型付き配列のリングに書くだけ
   (前は 1 秒に 200 個ほどの小さなオブジェクトを作っていた)。t = 出た時刻 (0 = 空の枠) */
const GHOST_MAX = 16, GHOST_MS = 380, PART_MAX = 96;
const boostGhosts = { x: new Float32Array(GHOST_MAX), y: new Float32Array(GHOST_MAX), a: new Float32Array(GHOST_MAX), t: new Float64Array(GHOST_MAX), i: 0 };
const boostParts = { x: new Float32Array(PART_MAX), y: new Float32Array(PART_MAX), vx: new Float32Array(PART_MAX), vy: new Float32Array(PART_MAX),
                     t: new Float64Array(PART_MAX), life: new Float32Array(PART_MAX), i: 0 };
const boostFxClear = () => { boostGhosts.t.fill(0); boostParts.t.fill(0); };
let boostGhostT = 0, boostPartT = 0;
let edgeNoteT = 0;        // 宙域の縁の警告音の間隔

function updatePlayer(dt, now){
  const inp = rescue.on ? null : readMoveInput(now);   // 救難で引き戻されている間は操作できない (game/cargo.js)
  player.moving = !!inp;
  const wantBoost = player.moving && (boostKey || boostTouchOn);
  player.boosting = wantBoost && state.hp > 0;   // 高速移動は耐久を使う (尽きたらふつうの速さ)
  if (wantBoost && !player.boosting) noteEmpty();
  if (inp){
    const sp = BASE_SPEED * inp.mag * (player.boosting ? boostMul() : 1) * shipWind(0);   // (翼竜の進化「追い風」: game/fossil-bot.js)
    player.turnTo = Math.atan2(inp.y, inp.x);   // 壁に当たっていても入力の方を向く (= ドリルを押し当てる)
    player.vx = inp.x * sp; player.vy = inp.y * sp;   // 進むのは入力の方向へ、すぐ
  } else {
    player.vx = player.vy = 0;
  }
  // 機首: 向きたい方へなめらかに回す (止まっても回りきる)
  if (player.turnTo === player.turnTo){
    player.angle = turnToward(player.angle, player.turnTo, dt);
    if (player.angle === player.turnTo && !inp) player.turnTo = NaN;
  }
  const ox = player.x, oy = player.y;
  moveWithCollision(player, player.vx * dt, player.vy * dt, PLAYER_R);
  const hitEdge = clampToWorld(player);
  state.dist += Math.hypot(player.x - ox, player.y - oy);
  state.px = player.x; state.py = player.y; state.angle = player.angle;

  edgeNoteT -= dt;
  if (hitEdge && player.moving && edgeNoteT <= 0){
    edgeNoteT = 6;
    sfx("edge");
  }
  spawnBoostFx(dt, now);
}

/* 向き a を want へ回す (近い回り方で)。残りが大きいほど速く、最後は TURN_MIN で回りきる */
function turnToward(a, want, dt){
  let d = want - a;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;   // -π〜π
  const ad = Math.abs(d);
  const step = Math.max(ad * (1 - Math.exp(-TURN_K * dt)), TURN_MIN * dt);
  if (step >= ad) return want;
  return a + Math.sign(d) * step;
}

function spawnBoostFx(dt, now){
  if (!player.boosting || state.fxLow) return;
  boostGhostT -= dt; boostPartT -= dt;
  if (boostGhostT <= 0){
    boostGhostT = 0.03;
    const G = boostGhosts, k = G.i;
    G.i = (k + 1) % GHOST_MAX;
    G.x[k] = player.x; G.y[k] = player.y; G.a[k] = player.angle; G.t[k] = now;
  }
  if (boostPartT <= 0){
    boostPartT = 0.012;
    const ca = Math.cos(player.angle), sa = Math.sin(player.angle), P = boostParts;
    for (let side = -1; side <= 1; side += 2){   // 左右のエンジンから
      const bx = player.x - ca * 14 - sa * 6 * side, by = player.y - sa * 14 + ca * 6 * side;
      const ja = player.angle + Math.PI + (Math.random() - 0.5) * 0.6, js = 120 + Math.random() * 160, k = P.i;
      P.i = (k + 1) % PART_MAX;
      P.x[k] = bx; P.y[k] = by;
      P.vx[k] = Math.cos(ja) * js - player.vx * 0.25; P.vy[k] = Math.sin(ja) * js - player.vy * 0.25;
      P.t[k] = now; P.life[k] = 240 + Math.random() * 160;
    }
  }
}
