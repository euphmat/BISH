"use strict";
/* =========================================================
   game/player.js - 自機の移動

   - 前作と同じく慣性なし: 入力した方向へ一定速度で進み、離すと止まる
   - 高速移動 (ブースト): 手動で動かしている間だけ ×BOOST_MUL
   - ブロックは通り抜けられない (掘った穴は通れる)。宙域は半径 WORLD_R の円
   ========================================================= */

const WORLD_R = 9000;      // 宙域の半径 (ワールド単位)。惑星の半径は約 4,300
const PLAYER_R = 10;       // 自機の当たり半径
const BASE_SPEED = 270;    // 通常の移動速度 (ワールド単位 / 秒)
const BOOST_MUL = 10;      // 高速移動の倍率

// 初めての出撃は、花の草原 (惑星の真上) の上空、雲より下から惑星を向いて始める。木があればその上
function spawnPoint(){
  const th = -Math.PI / 2, ux = Math.cos(th), uy = Math.sin(th);
  let top = surfaceR(th);
  scan: for (let r = SEA + 34; r > top; r -= 0.5){
    for (const k of [-1.5, 0, 1.5]){
      const i = cellAt(ux * r - uy * k, uy * r + ux * k);
      if (i >= 0 && cellAlive(i)){ top = r; break scan; }
    }
  }
  const r = (top + 4) * BS;
  return { x: ux * r, y: uy * r, angle: Math.PI / 2 };
}
const player = (() => {
  const sp = spawnPoint(), has = isFinite(state.px) && isFinite(state.py);
  return { x: has ? state.px : sp.x, y: has ? state.py : sp.y, vx: 0, vy: 0,
           angle: isFinite(state.angle) ? state.angle : sp.angle, moving: false, boosting: false };
})();
clampToWorld(player);
resolveCollision(player, PLAYER_R);   // 万一ブロックに埋まっていたら外へ

function clampToWorld(p){
  const r = Math.hypot(p.x, p.y), lim = WORLD_R - PLAYER_R;
  if (r > lim){ p.x *= lim / r; p.y *= lim / r; return true; }
  return false;
}

// ブーストの演出 (残像と噴射粒子。寿命は描画側が時刻で管理する)
const boostGhosts = [];   // {x, y, a, t}
const boostParts = [];    // {x, y, vx, vy, t, life}
let boostGhostT = 0, boostPartT = 0;
let edgeNoteT = 0;        // 宙域の縁の通知の間隔

function updatePlayer(dt, now){
  const inp = readMoveInput();
  player.moving = !!inp;
  player.boosting = player.moving && (boostKey || boostTouchOn);
  if (inp){
    const sp = BASE_SPEED * inp.mag * (player.boosting ? BOOST_MUL : 1);
    player.vx = inp.x * sp; player.vy = inp.y * sp;
    player.angle = Math.atan2(inp.y, inp.x);   // 壁に当たっていても入力の方を向く (= ドリルを押し当てる)
  } else {
    player.vx = player.vy = 0;
  }
  const ox = player.x, oy = player.y;
  moveWithCollision(player, player.vx * dt, player.vy * dt, PLAYER_R);
  const hitEdge = clampToWorld(player);
  state.dist += Math.hypot(player.x - ox, player.y - oy);
  state.px = player.x; state.py = player.y; state.angle = player.angle;

  edgeNoteT -= dt;
  if (hitEdge && player.moving && edgeNoteT <= 0){
    edgeNoteT = 6;
    toast("宙域の果て — これより先へは進めない", "warn", "edge");
    sfx("edge");
  }
  spawnBoostFx(dt, now);
}

function spawnBoostFx(dt, now){
  if (!player.boosting || state.fxLow) return;
  boostGhostT -= dt; boostPartT -= dt;
  if (boostGhostT <= 0){
    boostGhostT = 0.03;
    boostGhosts.push({ x: player.x, y: player.y, a: player.angle, t: now });
    if (boostGhosts.length > 14) boostGhosts.shift();
  }
  if (boostPartT <= 0){
    boostPartT = 0.012;
    const ca = Math.cos(player.angle), sa = Math.sin(player.angle);
    for (const side of [-1, 1]){   // 左右のエンジンから
      const bx = player.x - ca * 14 - sa * 6 * side, by = player.y - sa * 14 + ca * 6 * side;
      const ja = player.angle + Math.PI + (Math.random() - 0.5) * 0.6, js = 120 + Math.random() * 160;
      boostParts.push({ x: bx, y: by, vx: Math.cos(ja) * js - player.vx * 0.25, vy: Math.sin(ja) * js - player.vy * 0.25, t: now, life: 240 + Math.random() * 160 });
    }
    if (boostParts.length > 90) boostParts.splice(0, boostParts.length - 90);
  }
}
