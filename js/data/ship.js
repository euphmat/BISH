"use strict";
/* =========================================================
   data/ship.js - 機体の耐久 (エネルギー) と、船体の強化

   耐久 (state.hp) はいつも整数。減り方は3つ (どれも「1 秒にいくつ」の決まった速さ):
     - 時間: 宇宙基地の外にいる間、ENERGY_TIME ずつ (2 秒で 1)
     - 掘る: 武器 (ドリル・ブレード・ボム) がブロックに当てている間、さらに ENERGY_WORK ずつ (1 秒で 2)
             装備をいくつ付けても・強化しても速さは同じ (ユーザーの指示: 装備するほど・強くするほど減りが速いのはストレス)。
             だから強くするほど、同じ耐久でたくさん掘れる。ボットの攻撃は数えない (耐久を使わない)
     - 高速移動: その間さらに ENERGY_BOOST ずつ (1 秒で 3)
   端数は energy.debt にためて、1 たまるごとに耐久を 1 減らす。
   基地の外で 0 になると「救難」: 積み荷の一部を落として宇宙基地へ引き戻される (game/cargo.js)。
   宇宙基地に入港すると、ゆっくり回復する (1秒に repairRate() ずつ = 修復ドックの段。data/station.js)。
   上限が大きいほど満タンまで時間がかかる (修復ドックを強化すると速くなる)。

   耐久の上限 = 基本値 + 自機のレベルの分 + 船体の強化の分 (shipMaxHp)。すべて整数
     自機のレベルが上がっても武器の威力は上がらない。そのかわり耐久の上限が上がり、長く掘っていられる
   積載量 (CARGO) = 積み荷の上限。掘った素材はまず積み荷に入り、宇宙基地に入港すると倉庫へ移る。満杯になると拾えない
   船体と積載量の強化は宇宙基地でだけできる (右パネルの「船体」のタブ)。使うのは硬い素材だけ (砂利・石・石炭・鉱石・苔石・化石・水晶・岩盤)
   ========================================================= */

const HULL_BASE = 100;      // 自機 Lv 1・船体 Lv 1 の耐久 (掘り続けて 40 秒ほど)
const HULL_PER_LV = 20;     // 自機のレベル1つごとに増える耐久 (レベルはなかなか上がらないので、1つの重みを大きく)
const ENERGY_TIME = 0.5;    // 基地の外で、何もしなくても 1 秒に減る耐久 (2 秒で 1)
const ENERGY_WORK = 2;      // 武器がブロックに当てている間、さらに 1 秒に減る耐久 (武器の数・強さによらない)
const WORK_HOLD = 0.25;     // 当ててからこの秒の間は「掘っている」とみなす (ボムの爆発のような、とぎれとぎれの当たり)
const ENERGY_BOOST = 3;     // 高速移動の間、さらに 1 秒に減る耐久
const REPAIR_RATE = 5;      // 宇宙基地で 1 秒に回復する耐久 (修復ドック Lv 1。耐久 100 なら空から満タンまで 20 秒。data/station.js)

// 船体の段: hp = 耐久の上乗せ / cost = その段へ上げるのに使う素材 (Lv 1 は最初から)。硬い素材だけ
const HULL = [
  { hp: 0 },
  { hp: 5, cost: { gravel: 42 } },
  { hp: 20, cost: { gravel: 42 } },
  { hp: 40, cost: { gravel: 42 } },
  { hp: 45, cost: { gravel: 105, stone: 11 } },
  { hp: 60, cost: { gravel: 105, stone: 11 } },
  { hp: 80, cost: { gravel: 105, stone: 11 } },
  { hp: 85, cost: { stone: 70, coal: 7 } },
  { hp: 105, cost: { stone: 70, coal: 7 } },
  { hp: 130, cost: { stone: 70, coal: 7 } },
  { hp: 140, cost: { coal: 30, copper: 5 } },
  { hp: 160, cost: { coal: 30, copper: 5 } },
  { hp: 190, cost: { coal: 30, copper: 5 } },
  { hp: 200, cost: { copper: 11, stone: 350 } },
  { hp: 225, cost: { copper: 11, stone: 350 } },
  { hp: 260, cost: { copper: 11, stone: 350 } },
  { hp: 270, cost: { iron: 5, moss: 110 } },
  { hp: 300, cost: { iron: 5, moss: 110 } },
  { hp: 340, cost: { iron: 5, moss: 110 } },
  { hp: 350, cost: { iron: 7, fossil: 11 } },
  { hp: 385, cost: { iron: 7, fossil: 11 } },
  { hp: 430, cost: { iron: 7, fossil: 11 } },
  { hp: 445, cost: { crystal: 7, iron: 5, stone: 880 } },
  { hp: 480, cost: { crystal: 7, iron: 5, stone: 880 } },
  { hp: 530, cost: { crystal: 7, iron: 5, stone: 880 } },
  { hp: 545, cost: { bedrock: 50, fossil: 18 } },
  { hp: 590, cost: { bedrock: 50, fossil: 18 } },
  { hp: 650, cost: { bedrock: 50, fossil: 18 } },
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

/* ---------- 積載量 (積み荷の上限。個数) ----------
   cap = 積める個数 / cost = その段へ上げるのに使う素材 (Lv 1 は最初から)。船体と同じく硬い素材だけ
   序盤のやわらかい層ではすぐ満杯になり、後半はドリルが強くなって1回の出撃で掘る数が増えるので、大きく伸ばす */
const CARGO = [
  { cap: 60 },
  { cap: 65, cost: { gravel: 33 } },
  { cap: 80, cost: { gravel: 33 } },
  { cap: 100, cost: { gravel: 33 } },
  { cap: 105, cost: { gravel: 90, stone: 7 } },
  { cap: 125, cost: { gravel: 90, stone: 7 } },
  { cap: 150, cost: { gravel: 90, stone: 7 } },
  { cap: 160, cost: { stone: 55, coal: 5 } },
  { cap: 185, cost: { stone: 55, coal: 5 } },
  { cap: 220, cost: { stone: 55, coal: 5 } },
  { cap: 230, cost: { stone: 140, coal: 14 } },
  { cap: 260, cost: { stone: 140, coal: 14 } },
  { cap: 300, cost: { stone: 140, coal: 14 } },
  { cap: 315, cost: { coal: 30, moss: 35 } },
  { cap: 350, cost: { coal: 30, moss: 35 } },
  { cap: 400, cost: { coal: 30, moss: 35 } },
  { cap: 420, cost: { stone: 420, moss: 70 } },
  { cap: 470, cost: { stone: 420, moss: 70 } },
  { cap: 550, cost: { stone: 420, moss: 70 } },
  { cap: 580, cost: { stone: 700, fossil: 5 } },
  { cap: 645, cost: { stone: 700, fossil: 5 } },
  { cap: 750, cost: { stone: 700, fossil: 5 } },
  { cap: 785, cost: { crystal: 5, moss: 110, stone: 880 } },
  { cap: 870, cost: { crystal: 5, moss: 110, stone: 880 } },
  { cap: 1000, cost: { crystal: 5, moss: 110, stone: 880 } },
  { cap: 1040, cost: { crystal: 9, coal: 70 } },
  { cap: 1145, cost: { crystal: 9, coal: 70 } },
  { cap: 1300, cost: { crystal: 9, coal: 70 } },
];
const cargoLv = () => clamp(Math.floor(state.cargoLv) || 1, 1, CARGO.length);
const cargoCap = lv => CARGO[(lv || cargoLv()) - 1].cap;
const cargoUpCost = () => cargoLv() < CARGO.length ? CARGO[cargoLv()].cost : null;
const canCargoUp = () => { const c = cargoUpCost(); return !!c && hasMats(c); };
function cargoUpgrade(){
  if (!atBase() || !canCargoUp()) return false;
  payMats(cargoUpCost());
  state.cargoLv = cargoLv() + 1;
  return true;
}

/* ---------- 耐久を使う / もどす ----------
   debt: まだ引いていない減りの端数 / fill: まだ足していない回復の端数 (どちらも 0〜1)
   work: 「掘っている」の残りの秒 (武器が当てると WORK_HOLD に戻る。game/base.js が ENERGY_WORK を引きながら減らす) */
const energy = { debt: 0, fill: 0, work: 0 };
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
// 武器がブロックに当てた: しばらく「掘っている」にする (何回当てても・いくつの武器が当てても、減る速さは ENERGY_WORK のまま)
const markWork = () => { energy.work = WORK_HOLD; };

// 読み込んだ耐久を整える (新しいゲームは満タン。上限を超えていたら上限に)
state.hp = isFinite(state.hp) ? clamp(Math.floor(state.hp), 0, shipMaxHp()) : shipMaxHp();
