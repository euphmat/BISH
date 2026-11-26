"use strict";
/* =========================================================
   game/base.js - 宇宙基地 (ゲームを始める場所。修復・強化・制作ができるのはここだけ)

   - はじまりの星の真上 (花の草原の上空)、雲より高いところに浮かぶ。自機はここから出撃する
   - 自機が基地の中心から DOCK_R 以内に入ると「入港」: 耐久 (エネルギー) がゆっくり回復する
     (空から満タンまで REPAIR_SEC 秒。満タンになったら知らせる。data/ship.js)
   - 基地の外では、時間と高速移動でも耐久が減る (ENERGY_TIME / ENERGY_BOOST)
   - 入港している間だけ、右パネルで装備の制作・強化と船体の強化ができる (atBase)
   - 耐久が少なくなった / 尽きたら知らせる。基地の方向の矢印は render/draw.js の drawBaseArrow
   - 基地にぶつかることはない (上を飛び越えられる)。描画は render/art.js の drawBase
   ========================================================= */

const BASE_X = 0, BASE_Y = -(SEA + 64) * BS;   // 惑星の真上 (雲と大樹より高い)
const DOCK_R = 64;                              // 入港する距離 (ワールド単位。発着台より少し広い)
const ENERGY_LOW = 0.25;                        // 耐久がこの割合を切ったら知らせる

const base = {
  docked: false,   // いま入港しているか
  ready: false,    // 最初の判定をしたか (起動したときは知らせない)
  spin: 0,         // リングの回転 (rad)
  dockAt: -1e9,    // 入港した時刻 (発着台の光の演出)
  charging: false, // 入港して回復している途中か (満タンで知らせる)
  low: false,      // 「残りわずか」を知らせたか (半分までもどったら戻す)
  emptyT: 0,       // 「尽きた」の知らせの間隔
};
const atBase = () => base.docked;
const baseDist = () => Math.hypot(player.x - BASE_X, player.y - BASE_Y);

// 新しいゲームの出撃地点: 発着台の上、惑星の方を向く
const baseSpawn = () => ({ x: BASE_X, y: BASE_Y, angle: Math.PI / 2 });

function updateBase(dt, now){
  base.spin = (base.spin + dt * 0.12) % (Math.PI * 2);
  base.emptyT -= dt;
  const inside = baseDist() < DOCK_R;
  if (!base.ready){ base.ready = true; base.docked = inside; }
  if (inside !== base.docked){
    base.docked = inside;
    panelDirty = true;
    if (inside) baseDock(now);
    else { base.charging = false; toast("宇宙基地から出撃", "info", "dock"); sfx("boost/on", 0.6); }
  }
  const max = shipMaxHp();
  if (base.docked){
    base.low = false;
    if (state.hp < max){ base.charging = true; fillEnergy(max / REPAIR_SEC * dt); }
    if (base.charging && state.hp >= max){
      base.charging = false;
      toast("修復完了 — 耐久が満タン", "good", "dock");
      sfx("charged");
    }
    return;
  }
  drainEnergy((ENERGY_TIME + (player.boosting ? ENERGY_BOOST : 0)) * dt);
  const k = state.hp / max;
  if (k < ENERGY_LOW && state.hp > 0 && !base.low){
    base.low = true;
    toast("耐久が残りわずか — 宇宙基地へ戻ろう", "warn", "energy");
    sfx("ui/warn");
  }
  if (k >= 0.5) base.low = false;
}

// 入港: ここから修復が始まる (減りの端数は捨てる)
function baseDock(now){
  energy.debt = 0;
  base.dockAt = now;
  base.charging = state.hp < shipMaxHp();
  toast(base.charging ? "宇宙基地に入港 — 修復中" : "宇宙基地に入港", "good", "dock");
  sfx("dock"); sndMusicDuck(1.2);
  saveState();
}

// 耐久が尽きたのにブロックを掘ろうとした (game/drill.js から)
function noteEmpty(){
  if (base.emptyT > 0) return;
  base.emptyT = 8;
  toast("耐久が尽きた — 宇宙基地へ戻って修復しよう", "warn", "energy");
  sfx("ui/warn");
}
