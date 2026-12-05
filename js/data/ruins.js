"use strict";
/* =========================================================
   data/ruins.js - 遺跡の素材 (古代石・蔦・虹晶) で作る機能の数字: 遺跡のゴーレム・遺跡のワープ門

   ユーザーの指示: はじまりの星の遺跡の素材を相応の数だけ使って、はじまりの星でだけ作れる機能。
     遺跡のゴーレム (古代石と蔦。5 段)  自機とは別に、いつも独りで動くボット (game/golem.js)。
                                        1. 惑星の外まわり (地表の地層と空) に落ちたままの素材をかき集め、宇宙基地の上から倉庫へ投げ入れる
                                        2. 掘り進んで浮いてしまったブロック (地面から切り離されたかたまり) を、惑星の中心の側へ運んで積む
     遺跡のワープ門 (古代石と虹晶。西・東)  宇宙基地の左右のパネルのあいだと、西・東の増設基地の屋根の上に立つ門 (game/gate.js)。
                                        くぐると、もう一方の門へ一瞬で移る (行きも帰りも)。その増設基地を建ててから
   作る・強化するのは宇宙基地で、はじまりの星にいる間だけ (右パネルの「基地」の枠)。作ったものは次の星でもそのまま動く
   遺跡の素材は星に少ない (古代石 約 1,600・蔦 約 120・虹晶 約 250) ので、ここで 68〜75% を使う (check.js の「10. バランス」)
   ========================================================= */

/* ---------- 遺跡のゴーレム ---------- */
const GOLEM_SPEED = [230, 280, 330, 390, 460];   // 飛ぶ速さ (ワールド単位 / 秒。自機のふつうの速さは 270)。ブロックは通り抜ける
const GOLEM_BAG = [60, 100, 150, 220, 300];      // 一度に抱えて運べる素材の数 (いっぱいになるか、拾う物が無くなったら基地へ投げ入れに帰る)
// 費用: GOLEM_COST[lv] = Lv lv → lv + 1 (Lv 0 → 1 = 作る)。古代石と蔦の 2 つ
const GOLEM_COST = [{ ruin: 120, vine: 18 }].concat(rampCost(GOLEM_SPEED.length - 1, { ruin: [110, 150], vine: [15, 21] }));
const GOLEM_DROP_WAIT_MS = 8000;   // 落ちてからこの間は拾わない (まず自分で拾えるように)
const GOLEM_AWAY = 420;            // 自機・出撃しているサブ機からこの距離の内の落とし物とブロックには手を出さない (取り合わない)
const GOLEM_FLOAT_MAX = 400;       // 浮いたかたまりとして運ぶのは、このブロック数まで (惑星が大きく割れたときに、半分を運び始めない)

/* ---------- 遺跡のワープ門 ---------- */
const GATE_NAMES = ["西のワープ門", "東のワープ門"];   // 門 k は増設基地 k (西・東: data/outpost.js) とつながる
const GATE_COST = { ruin: 250, iris: 90 };          // 1 つの門 (宇宙基地の側と増設基地の側の 1 組) を建てる費用

// セーブの形を整える (state.golem = { lv, x, y, bag: 抱えている素材, blk: 運んでいるブロックの素材のキー, bhp: その HP } / state.gate = 門ごとの 0・1)
(() => {
  const G = isPlainObj(state.golem) ? state.golem : {};
  state.golem = { lv: clamp(Math.floor(G.lv) || 0, 0, GOLEM_SPEED.length), x: +G.x, y: +G.y, bag: cleanMats(G.bag),
    blk: typeof G.blk === "string" && MAT_ID[G.blk] && !MATS[MAT_ID[G.blk]].liquid ? G.blk : "", bhp: Math.max(1, Math.floor(G.bhp) || 1) };
  const L = Array.isArray(state.gate) ? state.gate : [];
  state.gate = GATE_NAMES.map((_, k) => L[k] ? 1 : 0);
})();

// 作れるのは、はじまりの星にいる間だけ (ユーザーの指示)。作ったものは次の星でも動く
const RUINS_STAGE = 0;
const ruinsHere = () => STAGE === RUINS_STAGE;

const golemLv = () => state.golem.lv;
const golemBuilt = () => state.golem.lv > 0;
const golemSpeed = lv => GOLEM_SPEED[(lv || golemLv() || 1) - 1];
const golemBag = lv => GOLEM_BAG[(lv || golemLv() || 1) - 1];
const golemCost = () => golemLv() < GOLEM_SPEED.length ? GOLEM_COST[golemLv()] : null;
const canGolemUp = () => { const c = golemCost(); return ruinsHere() && !!c && hasMats(c); };
// 作る・強化する (宇宙基地でだけ・はじまりの星でだけ)
function golemUpgrade(){
  if (!atBase() || !canGolemUp()) return false;
  payMats(golemCost());
  state.golem.lv++;
  return true;
}

const gateBuilt = k => state.gate[k] === 1;
const gateCost = k => gateBuilt(k) ? null : GATE_COST;
// 建てられるか: はじまりの星で、つながる増設基地を建ててから
const gateLocked = k => !ruinsHere() || !outBuilt(k);
const canGateBuild = k => !gateBuilt(k) && !gateLocked(k) && hasMats(GATE_COST);
function gateBuild(k){
  if (!atBase() || !canGateBuild(k)) return false;
  payMats(GATE_COST);
  state.gate[k] = 1;
  return true;
}
