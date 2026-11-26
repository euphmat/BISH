"use strict";
/* =========================================================
   data/ship.js - 機体の耐久 (エネルギー) と、船体の強化

   耐久 (state.hp) はいつも整数。減り方は3つ:
     - 攻撃: 武器がブロックに enHits 回当たるごとに 1 (data/equipment.js。ドリルは 4 回で 1)
     - 時間: 宇宙基地の外にいる間、ENERGY_TIME ずつ (2 秒で 1)
     - 高速移動: その間さらに ENERGY_BOOST ずつ (1 秒で 3)
   端数は energy.debt にためて、1 たまるごとに耐久を 1 減らす。
   0 になるとブロックを掘れず、高速移動もできない (ふつうに飛ぶことはできる)。
   宇宙基地に入港すると、ゆっくり回復する (空から満タンまで REPAIR_SEC 秒。game/base.js)。

   耐久の上限 = 基本値 + 自機のレベルの分 + 船体の強化の分 (shipMaxHp)。すべて整数
     自機のレベルが上がっても武器の威力は上がらない。そのかわり耐久の上限が上がり、長く掘っていられる
   船体の強化 (HULL) は宇宙基地でだけできる。使うのは硬い素材だけ (砂利・石・石炭・鉱石・化石・水晶・岩盤)
   ========================================================= */

const HULL_BASE = 100;      // 自機 Lv 1・船体 Lv 1 の耐久 (ドリルだけなら 30 秒ほど掘れる)
const HULL_PER_LV = 10;     // 自機のレベル1つごとに増える耐久
const ENERGY_TIME = 0.5;    // 基地の外で、何もしなくても 1 秒に減る耐久 (2 秒で 1)
const ENERGY_BOOST = 3;     // 高速移動の間、さらに 1 秒に減る耐久
const REPAIR_SEC = 20;      // 宇宙基地で、空から満タンまでにかかる秒数 (上限が増えても同じ)

// 船体の段: hp = 耐久の上乗せ / cost = その段へ上げるのに使う素材 (Lv 1 は最初から)。硬い素材だけ
const HULL = [
  { hp: 0 },
  { hp: 40,  cost: { gravel: 40 } },
  { hp: 80,  cost: { gravel: 100, stone: 30 } },
  { hp: 130, cost: { stone: 200, coal: 20 } },
  { hp: 190, cost: { coal: 80, copper: 15 } },
  { hp: 260, cost: { copper: 30, stone: 1000 } },
  { hp: 340, cost: { iron: 15, moss: 300 } },
  { hp: 430, cost: { iron: 20, fossil: 30 } },
  { hp: 530, cost: { crystal: 20, iron: 15, stone: 2500 } },
  { hp: 650, cost: { bedrock: 150, fossil: 50 } },
];

const hullLv = () => clamp(Math.floor(state.hullLv) || 1, 1, HULL.length);
// 耐久の上限 (lv = 自機のレベル、hl = 船体の段。省くといまの値)
const shipMaxHp = (lv, hl) => HULL_BASE + HULL_PER_LV * ((lv || state.lv) - 1) + HULL[(hl || hullLv()) - 1].hp;
// 次の段へ上げる素材 (いちばん上なら null)
const hullCost = () => hullLv() < HULL.length ? HULL[hullLv()].cost : null;
const canHullUp = () => { const c = hullCost(); return !!c && hasMats(c); };
// 強化しても耐久はそのまま (上限が増えた分は、基地でゆっくり回復する)
function hullUpgrade(){
  if (!atBase() || !canHullUp()) return false;
  payMats(hullCost());
  state.hullLv = hullLv() + 1;
  return true;
}

/* ---------- 耐久を使う / もどす ----------
   debt: まだ引いていない減りの端数 / fill: まだ足していない回復の端数 (どちらも 0〜1) */
const energy = { debt: 0, fill: 0 };
// v (端数あり) だけ減らす。耐久は 1 ずつ整数で減る
function drainEnergy(v){
  energy.debt += v;
  if (energy.debt < 1) return;
  const k = Math.floor(energy.debt);
  energy.debt -= k;
  state.hp = state.hp > k ? state.hp - k : 0;
}
// v (端数あり) だけ回復する。上限で止まる
function fillEnergy(v){
  energy.fill += v;
  if (energy.fill < 1) return;
  const k = Math.floor(energy.fill);
  energy.fill -= k;
  state.hp = Math.min(shipMaxHp(), state.hp + k);
}
// 当てる回数 n のうち、当てられる回数 (耐久が残っていれば全部・尽きていたら 0)
const energyHits = n => state.hp > 0 ? n : 0;
// 武器 e を n 回当てた分を減らす
const spendHits = (e, n) => drainEnergy(n / e.enHits);

// 読み込んだ耐久を整える (新しいゲームは満タン。上限を超えていたら上限に)
state.hp = isFinite(state.hp) ? clamp(Math.floor(state.hp), 0, shipMaxHp()) : shipMaxHp();
