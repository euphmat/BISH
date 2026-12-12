"use strict";
/* =========================================================
   data/ship.js - 機体の耐久 (エネルギー) と、船体の強化

   耐久 (state.hp) はいつも整数。減り方は3つ (どれも「1 秒にいくつ」の決まった速さ):
     - 時間: 宇宙基地の外にいる間、ENERGY_TIME ずつ (2 秒で 1)
     - 掘る: 武器 (ドリル・ブレード・ボム) がブロックに当てている間、さらに ENERGY_WORK ずつ (1 秒で 2)
             装備をいくつ付けても・強化しても速さは同じ (ユーザーの指示: 装備するほど・強くするほど減りが速いのはストレス)。
             だから強くするほど、同じ耐久でたくさん掘れる。ボットの攻撃は数えない (耐久を使わない)
     - 高速移動: その間さらに boostEnergy() ずつ (ブースターの倍率に比例。×10 のとき ENERGY_BOOST = 1 秒で 3。同じ距離なら倍率によらず同じだけ使う)
   **深いほど早く減る** (ユーザーの指示): 3 つの合計に energyMul (惑星の中心に近いほど大きい倍率。海面の高さまでは 1、DEEP_PER ブロック深いごとに +1、
     中心で約 12) を掛ける。だから最初は惑星の表面のまわりしか動けず、船体を強化するほど深くへ行ける。サブ機も同じ (game/sub.js)
   端数は energy.debt にためて、1 たまるごとに耐久を 1 減らす。
   基地の外で 0 になると「救難」: 積み荷の一部を落として宇宙基地へ引き戻される (game/cargo.js)。
   宇宙基地に入港すると、ゆっくり回復する (1秒に repairRate() ずつ = 修復ドックの段。data/station.js)。
   上限が大きいほど満タンまで時間がかかる (修復ドックを強化すると速くなる)。

   耐久の上限 = 基本値 + 自機のレベルの分 + 船体の強化の分 (shipMaxHp)。すべて整数
     自機のレベルが上がると、耐久の上限 (HULL_PER_LV)・積載量 (LV_CARGO_PCT %)・武器の威力 (data/equipment.js の LV_DMG_PCT %) のすべてが上がる
     (ユーザーの指示。前は耐久だけで、武器の威力は上がらなかった)
   積載量 (CARGO) = 積み荷の上限。掘った素材はまず積み荷に入り、宇宙基地に入港すると倉庫へ移る。満杯になると拾えない
   船体と積載量の強化は宇宙基地でだけできる (右パネルの「機体」の枠)。船体 = 土・粘土 / 積載量 = 木材 / 耐圧コート = 泥 / ブースター = 石炭 (ユーザーの指示: 1 つの強化に 1〜2 の素材)
   ========================================================= */

const HULL_BASE = 100;      // 自機 Lv 1・船体 Lv 1 の耐久 (掘り続けて 40 秒ほど)
const HULL_PER_LV = 20;     // 自機のレベル1つごとに増える耐久 (レベルはなかなか上がらないので、1つの重みを大きく)
const ENERGY_TIME = 0.5;    // 基地の外で、何もしなくても 1 秒に減る耐久 (2 秒で 1)
const ENERGY_WORK = 2;      // 武器がブロックに当てている間、さらに 1 秒に減る耐久 (武器の数・強さによらない)
const WORK_HOLD = 0.25;     // 当ててからこの秒の間は「掘っている」とみなす (ボムの爆発のような、とぎれとぎれの当たり)
const ENERGY_BOOST = 3;     // 高速移動の間、さらに 1 秒に減る耐久 (ブースターが ×10 のとき。倍率に比例する: boostEnergy)
const DEEP_PER = 16;        // 海面の高さからこのブロック数だけ深いごとに、耐久の減る速さが +1 倍 (地表 1 → 中心 約 12)
const REPAIR_RATE = 5;      // 宇宙基地で 1 秒に回復する耐久 (修復ドック Lv 1。耐久 100 なら空から満タンまで 20 秒。data/station.js)

// 船体の段: hp = 耐久の上乗せ / cost = その段へ上げるのに使う素材 (Lv 1 は最初から)。土と粘土だけ (ユーザーの指示)
const HULL_HP = [0, 5, 20, 40, 45, 60, 80, 85, 105, 130, 140, 160, 190, 200, 225, 260, 270, 300, 340, 350, 385, 430, 445, 480, 530, 545, 590, 650];
/* 序盤の緩和 (ユーザーの声「序盤に船体を強化する術が無い。土と粘土が取れないし、取りに行く距離も走れない」):
   はじめの HULL_EASE 段は安くする (最初の段は もとの表の HULL_EASE_K 倍から、だんだん もとの表へ)。
   土と粘土は宇宙基地のまわりの広場の土手 (data/planet.js の SOIL_BANKS) で、出撃してすぐ集められる */
const HULL_EASE = 8, HULL_EASE_K = 0.15;
// (深い層の装備を足したとき、最後の段を 土 1600 → 1560・粘土 1310 → 1190 に下げた。星の土と粘土の 75% に収めるため)
const HULL_COST = rampCost(HULL_HP.length - 1, { soil: [40, 1560], clay: [32, 1190] }).map((c, i) => {
  if (i >= HULL_EASE) return c;
  const k = HULL_EASE_K + (1 - HULL_EASE_K) * Math.pow(i / HULL_EASE, 1.5), o = {};
  for (const m in c) o[m] = Math.max(1, Math.round(c[m] * k));
  return o;
});
const HULL = HULL_HP.map((hp, i) => i ? { hp, cost: HULL_COST[i - 1] } : { hp });

/* 宝石 (粘土晶 = 耐久の上限・年輪晶 = 積載量) の倍率 (data/gem.js の gemApply が書き直す。挿していなければ 1) */
let gemHpK = 1, gemCapK = 1;

const hullLv = () => clamp(Math.floor(state.hullLv) || 1, 1, HULL.length);
// 耐久の上限 (lv = 自機のレベル、hl = 船体の段。省くといまの値)
const shipMaxHp = (lv, hl) => Math.round((HULL_BASE + HULL_PER_LV * ((lv || state.lv) - 1) + HULL[(hl || hullLv()) - 1].hp) * gemHpK);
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
   cap = 積める個数 / cost = その段へ上げるのに使う素材 (Lv 1 は最初から)。木材だけ (ユーザーの指示)
   序盤のやわらかい層ではすぐ満杯になり、後半はドリルが強くなって1回の出撃で掘る数が増えるので、大きく伸ばす */
const CARGO_CAP = [60, 65, 80, 100, 105, 125, 150, 160, 185, 220, 230, 260, 300, 315, 350, 400, 420, 470, 550, 580, 645, 750, 785, 870, 1000, 1040, 1145, 1300];
const CARGO_COST = rampCost(CARGO_CAP.length - 1, { wood: [54, 268] });   // なだらかに (少しずつ大きくなるように。前は 18 → 336 で、はじめの段が安すぎた)
const CARGO = CARGO_CAP.map((cap, i) => i ? { cap, cost: CARGO_COST[i - 1] } : { cap });
const cargoLv = () => clamp(Math.floor(state.cargoLv) || 1, 1, CARGO.length);
/* 自機のレベルで積載量も上がる (ユーザーの指示: レベルアップで攻撃力・耐久・積載量のすべてを増やす)。レベル 1 つごとに LV_CARGO_PCT % ずつ。
   サブ機の積載量 (自機の半分: game/sub.js の subCap) にも効く。me = 自機のレベル (省くといまのレベル) */
const LV_CARGO_PCT = 3;
const lvCargoK = me => 1 + LV_CARGO_PCT / 100 * (Math.max(1, me || state.lv) - 1);
const cargoCap = (lv, me) => Math.round(CARGO[(lv || cargoLv()) - 1].cap * lvCargoK(me) * gemCapK);
const cargoUpCost = () => cargoLv() < CARGO.length ? CARGO[cargoLv()].cost : null;
const canCargoUp = () => { const c = cargoUpCost(); return !!c && hasMats(c); };
function cargoUpgrade(){
  if (!atBase() || !canCargoUp()) return false;
  payMats(cargoUpCost());
  state.cargoLv = cargoLv() + 1;
  return true;
}

/* ---------- 耐圧コート (ユーザーの指示で足した強化。泥だけ) ----------
   泥を焼き固めた装甲板で機体をおおい、深い所の「早く減る」分をやわらげる: 深さで増える倍率 (energyMulR の + の分) が COAT_PCT % 小さくなる
   (最大でも 30% = 中心で ×12.1 → ×8.8。地表での減り方は変わらない)。サブ機にも効く。段が上がるほど機体の装甲板が増える (coatStage → svg/ship.js の ship/coat) */
const COAT_PCT = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
const COAT_COST = rampCost(COAT_PCT.length - 1, { mud: [12, 36] });
const COAT = COAT_PCT.map((pct, i) => i ? { pct, cost: COAT_COST[i - 1] } : { pct });
const coatLv = () => clamp(Math.floor(state.coatLv) || 1, 1, COAT.length);
const coatPct = lv => COAT[(lv || coatLv()) - 1].pct;
const coatCost = () => coatLv() < COAT.length ? COAT[coatLv()].cost : null;
const canCoatUp = () => { const c = coatCost(); return !!c && hasMats(c); };
// 機体に見える装甲板の段 (0 = 無い 〜 3)
const coatStage = () => { const l = coatLv(); return l < 2 ? 0 : l < 6 ? 1 : l < 11 ? 2 : 3; };
function coatUpgrade(){
  if (!atBase() || !canCoatUp()) return false;
  payMats(coatCost());
  state.coatLv = coatLv() + 1;
  coatApply();
  navMulBuild();   // サブ機の道さがしの表 (game/sub.js) も作り直す
  return true;
}
// 深さの倍率の + の分に掛ける値 (毎回計算しないように覚えておく)
let coatK = 1;
function coatApply(){ coatK = (100 - coatPct()) / 100; }
coatApply();

/* ---------- ブースター (高速移動の速さ。ユーザーの指示: 最初は著しく遅く、石炭で強化してどんどん速く) ----------
   mul = 高速移動の倍率 (ふつうの速さ BASE_SPEED の何倍か)。Lv 1 は ×2 (前は いつも ×10)、いちばん上で ×12.5 (前の ×10 を越える)。
   石炭は地表の岩の露頭と、浅い層の土を横切る石炭の筋で手に入る (data/planet.js)。深い所ほど多い。
   高速移動で減る耐久は倍率に比例 (boostEnergy): 同じ距離を進むのに使う耐久は倍率によらず同じ (遅いうちに耐久ばかり減る、にしない) */
const BOOST_MULS = [2, 2.4, 2.8, 3.2, 3.6, 4, 4.5, 5, 5.5, 6, 6.6, 7.2, 7.8, 8.4, 9, 9.7, 10.4, 11.1, 11.8, 12.5];
const BOOST_COST = rampCost(BOOST_MULS.length - 1, { coal: [10, 520] });   // 石炭だけ (はじめは露頭の分で数段・あとは深い所の石炭で。最終バランスで、星の石炭の 7 割を使うように。深い層の装備を足したとき最後の段を 600 → 520)
const BOOST = BOOST_MULS.map((mul, i) => i ? { mul, cost: BOOST_COST[i - 1] } : { mul });
const boostLv = () => clamp(Math.floor(state.boostLv) || 1, 1, BOOST.length);
const boostMul = lv => BOOST[(lv || boostLv()) - 1].mul;
// 高速移動の間に、さらに 1 秒に減る耐久 (倍率に比例。×10 で ENERGY_BOOST)
const boostEnergy = lv => ENERGY_BOOST * boostMul(lv) / 10;
const boostCost = () => boostLv() < BOOST.length ? BOOST[boostLv()].cost : null;
const canBoostUp = () => { const c = boostCost(); return !!c && hasMats(c); };
function boostUpgrade(){
  if (!atBase() || !canBoostUp()) return false;
  payMats(boostCost());
  state.boostLv = boostLv() + 1;
  return true;
}

// 場所 (x, y) の耐久の減る速さの倍率 (地表より上は 1。深いほど大きい)。毎フレーム呼んでよい
const energyMulR = r => r < SEA ? 1 + (SEA - r) / DEEP_PER * coatK : 1;   // r = 中心からの距離 (ブロック)
const energyMul = (x, y) => energyMulR(Math.hypot(x, y) / BS);
// (x0, y0) → (x1, y1) へまっすぐ進むときの倍率の平均 (帰りに要る耐久の見積もり)
function energyMulPath(x0, y0, x1, y1){
  let t = 0;
  for (let k = 0; k <= 8; k++) t += energyMul(x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8);
  return t / 9;
}

/* ---------- 耐久を使う / もどす ----------
   debt: まだ引いていない減りの端数 / fill: まだ足していない回復の端数 (どちらも 0〜1)
   work: 「掘っている」の残りの秒 (武器が当てると WORK_HOLD に戻る。game/base.js が ENERGY_WORK を引きながら減らす)
   rate: いま 1 秒に減っている耐久 (基地では 0) / load: 減りの強さ 0 = 減っていない 1 = 時間だけ 2 = 掘っている 3 = 高速移動 (HUD の矢じりの数) */
const energy = { debt: 0, fill: 0, work: 0, rate: 0, load: 0 };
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
