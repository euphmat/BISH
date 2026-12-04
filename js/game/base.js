"use strict";
/* =========================================================
   game/base.js - 宇宙基地 (ゲームを始める場所。修復・強化・制作ができるのはここだけ)

   - はじまりの星の真上 (花の草原)、地面のすぐ上に浮かぶ (ユーザーの指示: とても近く。場所は data/planet.js の BASE_Y)。自機はここから出撃する
   - 自機が基地の壁の内側 (insideBase) に入ると「入港」: 耐久 (エネルギー) がゆっくり回復する
     (1 秒に repairRate() ずつ = 修復ドックの段。上限が大きいほど時間がかかる。満タンになったら知らせる。data/station.js)
     入港した瞬間に「帰還の集計」: 積み荷が倉庫へ移り、経験値が入る (game/cargo.js・ui/bank.js)
   - 基地の外では、時間・掘っている間・高速移動で耐久が減る (ENERGY_TIME / ENERGY_WORK / boostEnergy。深いほど早い: energyMul。data/ship.js)。尽きたら救難 (game/cargo.js)
   - 入港している間だけ、右パネルで装備の制作・強化と船体・積載量・施設の強化ができる (atBase)
   - そろそろ帰る頃 (riskLevel) の知らせは game/trip.js。基地の方向の矢印は render/draw.js の drawEdgeArrows
   - 外壁に囲まれた広い要塞で、左右の翼は倉庫 (倉庫の素材がアイコンの山で積み上がる)。外壁・四隅の塔・門柱・司令塔の大水晶には当たり判定がある (出入りは下の門から。resolveBaseWalls)。描画は render/base.js
   - 司令塔の大水晶はとてつもなく硬く、武器で少しずつ削れる (HP はずっと覚えておく。game/crystal.js)
   ========================================================= */

// BASE_X / BASE_Y (基地の場所) は data/planet.js: 地面のすぐ上に来るよう、地形から決める (生成でまわりの木を生やさないため)
const CRYSTAL_X = BASE_X, CRYSTAL_Y = BASE_Y + CRYSTAL_DY;   // 司令塔の大水晶の中心 (game/crystal.js。player.js の読み込み時の当たり判定でも使うのでここに)
// 大水晶の HP は 0〜CRYSTAL_HP の整数 (セーブに無い・壊れた値なら無傷から)
state.crystalHp = state.crystalHp >= 0 ? Math.min(CRYSTAL_HP, Math.floor(state.crystalHp)) : CRYSTAL_HP;
// 外壁の内側 (壁の上も含む) にいるか。入ると入港 (基地の大きさは svg/base.js の BASE_HALF_W / BASE_TOP / BASE_BOT)
const insideBase = (x, y) => Math.abs(x - BASE_X) < BASE_HALF_W && y - BASE_Y > BASE_TOP && y - BASE_Y < BASE_BOT;
const ENERGY_LOW = 0.25;   // 耐久がこの割合を切ったら「そろそろ帰る頃」(game/cargo.js の riskLevel)

/* ---------- 外壁の当たり判定 (game/physics.js の resolveCollision から、移動の1歩ごとに呼ぶ) ----------
   外壁は長方形 5 つ (上・左・右・門の左右)、四隅の塔と門柱は円。基地からの相対座標。毎フレーム配列を作らないよう表を使い回す */
const BASE_WALL_RECTS = new Float32Array([   // x0, y0, x1, y1
  -BASE_HALF_W, BASE_TOP, BASE_HALF_W, BASE_TOP + BASE_WALL,                   // 上
  -BASE_HALF_W, BASE_TOP, -BASE_HALF_W + BASE_WALL, BASE_BOT,                  // 左
  BASE_HALF_W - BASE_WALL, BASE_TOP, BASE_HALF_W, BASE_BOT,                    // 右
  -BASE_HALF_W, BASE_BOT - BASE_WALL, -BASE_GATE, BASE_BOT,                    // 門の左
  BASE_GATE, BASE_BOT - BASE_WALL, BASE_HALF_W, BASE_BOT,                      // 門の右
]);
const BASE_WALL_CIRCLES = new Float32Array([   // x, y, 半径
  -BASE_HALF_W, BASE_TOP, 33, BASE_HALF_W, BASE_TOP, 33, -BASE_HALF_W, BASE_BOT, 33, BASE_HALF_W, BASE_BOT, 33,   // 四隅の塔
  -BASE_GATE, BASE_BOT - BASE_WALL / 2, 19, BASE_GATE, BASE_BOT - BASE_WALL / 2, 19,                             // 門柱
]);
// 押し出したら true
function resolveBaseWalls(ent, rad){
  const lx = ent.x - BASE_X, ly = ent.y - BASE_Y, m = rad + 40;
  if (lx < -BASE_HALF_W - m || lx > BASE_HALF_W + m || ly < BASE_TOP - m || ly > BASE_BOT + m) return false;
  let moved = false;
  const R = BASE_WALL_RECTS;
  for (let k = 0; k < R.length; k += 4){
    const x0 = R[k], y0 = R[k + 1], x1 = R[k + 2], y1 = R[k + 3];
    const px = ent.x - BASE_X, py = ent.y - BASE_Y;
    const cx = clamp(px, x0, x1), cy = clamp(py, y0, y1);
    const dx = px - cx, dy = py - cy, d2 = dx * dx + dy * dy;
    if (d2 > rad * rad) continue;
    if (d2 > 1e-6){
      const d = Math.sqrt(d2);
      ent.x = BASE_X + cx + dx / d * rad; ent.y = BASE_Y + cy + dy / d * rad;
    } else {   // 中心が壁の中: いちばん近い辺から押し出す
      const l = px - x0, r = x1 - px, t = py - y0, b = y1 - py, mn = Math.min(l, r, t, b);
      if (mn === l) ent.x = BASE_X + x0 - rad; else if (mn === r) ent.x = BASE_X + x1 + rad;
      else if (mn === t) ent.y = BASE_Y + y0 - rad; else ent.y = BASE_Y + y1 + rad;
    }
    moved = true;
  }
  const C = BASE_WALL_CIRCLES;
  for (let k = 0; k < C.length; k += 3){
    const dx = ent.x - BASE_X - C[k], dy = ent.y - BASE_Y - C[k + 1], rr = C[k + 2] + rad, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2);
    if (d > 1e-6){ ent.x = BASE_X + C[k] + dx / d * rr; ent.y = BASE_Y + C[k + 1] + dy / d * rr; }
    else ent.y = BASE_Y + C[k + 1] + rr;
    moved = true;
  }
  // 司令塔の大水晶 (楕円。壊れたら通り抜けられる)
  if (state.crystalHp > 0){
    const dx = ent.x - CRYSTAL_X, dy = ent.y - CRYSTAL_Y, a = CRYSTAL_RX + rad, b = CRYSTAL_RY + rad, k2 = dx * dx / (a * a) + dy * dy / (b * b);
    if (k2 < 1){
      const k = Math.sqrt(k2);
      if (k > 1e-6){ ent.x = CRYSTAL_X + dx / k; ent.y = CRYSTAL_Y + dy / k; }
      else ent.y = CRYSTAL_Y + b;
      moved = true;
    }
  }
  return moved;
}

const base = {
  docked: false,   // いま入港しているか (宇宙基地か増設基地のどちらか)
  port: 0,         // 入港している港: 0 = 宇宙基地 / k + 1 = 増設基地 k (game/outpost.js)
  ready: false,    // 最初の判定をしたか (起動したときは知らせない)
  spin: 0,         // リングの回転 (rad)
  dockAt: -1e9,    // 入港した時刻 (発着台の光の演出)
  charging: false, // 入港して回復している途中か (満タンで知らせる)
  emptyT: 0,       // 「尽きた」の知らせの間隔
};
const atBase = () => base.docked && base.port === 0;   // 制作・強化・購入ができるのは宇宙基地だけ (増設基地は修復と荷下ろし)
const baseDist = () => Math.hypot(player.x - BASE_X, player.y - BASE_Y);

// 新しいゲームの出撃地点: 発着台の上、惑星の方を向く
const baseSpawn = () => ({ x: BASE_X, y: BASE_Y, angle: Math.PI / 2 });

function updateBase(dt, now){
  base.spin = (base.spin + dt * 0.12) % (Math.PI * 2);
  base.emptyT -= dt;
  const port = portAt(player.x, player.y), inside = port >= 0;   // 宇宙基地か、建てた増設基地 (game/outpost.js)
  if (!base.ready){ base.ready = true; base.docked = inside; base.port = Math.max(0, port); }
  if (inside !== base.docked){
    base.docked = inside;
    panelDirty = true;
    if (inside){ base.port = port; baseDock(now); }
    else { base.charging = false; if (!base.port) bankFlush(now); bankLeave(); sfx("boost/on", 0.6); }
  }
  const max = shipMaxHp();
  if (base.docked){
    // 修復: 増設基地は宇宙基地の outRep % の速さ (data/outpost.js)
    if (state.hp < max){ base.charging = true; fillEnergy(repairRate() * (base.port ? outRep(base.port - 1) / 100 : 1) * dt); }
    if (base.charging && state.hp >= max){
      base.charging = false;
      sfx("charged");
    }
    energy.work = energy.rate = energy.load = 0;
    return;
  }
  // 掘っている間 (武器が当ててから WORK_HOLD 秒) は ENERGY_WORK を足す。武器の数・強さによらず同じ速さ (data/ship.js)
  const work = energy.work > 0 ? ENERGY_WORK : 0;
  if (work) energy.work -= dt;
  // 深いほど早く減る (energyMul)
  energy.rate = (ENERGY_TIME + work + (player.boosting ? boostEnergy() : 0)) * energyMul(player.x, player.y);
  energy.load = player.boosting ? 3 : work ? 2 : 1;
  drainEnergy(energy.rate * dt);
}

// 入港: ここから修復が始まる (減りの端数は捨てる)。積み荷を倉庫へ移して集計を出す
function baseDock(now){
  energy.debt = 0;
  base.dockAt = now;
  base.charging = state.hp < shipMaxHp();
  const sum = base.port ? outBank(base.port - 1, now) : bankCargo(now);   // 増設基地は格納庫へ (game/outpost.js) / 宇宙基地は倉庫へ (game/cargo.js)
  if (sum) showBank(sum);       // ui/bank.js
  sfx("dock"); sndMusicDuck(1.2);
  saveState();
}

// 耐久が尽きたのにブロックを掘ろうとした (game/drill.js から。救難の途中は出さない)
function noteEmpty(){
  if (base.emptyT > 0 || rescue.on) return;
  base.emptyT = 8;
  sfx("ui/warn");
}
