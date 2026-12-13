"use strict";
/* =========================================================
   data/ruins.js - 遺跡の素材 (古代石・蔦・虹晶) で作る機能の数字: 遺跡のゴーレム・遺跡のワープ門

   ユーザーの指示: はじまりの星の遺跡の素材を相応の数だけ使って、はじまりの星でだけ作れる機能。
     遺跡のゴーレム (古代石と蔦。9 段)  自機とは別に、いつも独りで外で働くボット (game/golem.js)。積み荷のゲージを持つ。
                                        1. その場に立って GOLEM_WORK_SEC 秒 ブロックを攻撃する
                                           (ユーザーの指示: 石の拳で殴る・ファンネルを飛ばして撃つ。進化していなければ、見回って跳ぶ)
                                        2. **惑星に落ちている素材を全部回収する** (ユーザーの指示: 都度持って帰らず、いま惑星にあるものを全部集め、
                                           回収するものが無くなったら帰る)。どこに落ちていても飛んで行き、いつも まわりの素材を吸い寄せる
                                        3. **回収の間に惑星の圧縮を徹底する** (ユーザーの指示): 浮いたブロック (地面から切り離されたかたまり) を
                                           全部まわって跳び、着地の衝撃で惑星へ落とす (下の地面に積もる)。拾いに行く途中でも、届くかたまりがあれば跳ぶ
                                        4. 跳ぶのは意味のあるときだけ (ユーザーの指示: 意味のない時は跳ばない)。足が地面に着いていて、
                                           着地の衝撃が届く所に 浮いたかたまりか 砕けるむき出しのブロックがあるとき。
                                           衝撃は足もとのブロックもわずかに砕き (ユーザーの指示: 初期状態でも衝撃波でわずかにダメージ)、まわりの素材を広く吸い寄せる
                                        積み荷がいっぱいになるか、回収するもの (素材と浮いたかたまり) が無くなったら宇宙基地へ帰り、
                                        屋根の上から倉庫へ投げ入れて、また外へ。
                                        **3 段階に進化する** (ユーザーの指示): Lv3 で攻撃を覚え (石の拳 = 拳を飛ばして広い範囲を殴る)・Lv6 で高速移動 (疾風の脚)・Lv9 でファンネルが付く
     遺跡のワープ門 (古代石と虹晶。西・東)  宇宙基地の左右のパネルのあいだと、西・東の増設基地の屋根の上に立つ門 (game/gate.js)。
                                        くぐると、もう一方の門へ一瞬で移る (行きも帰りも)。その増設基地を建ててから
   作る・強化するのは宇宙基地で、はじまりの星にいる間だけ (右パネルの「基地」の枠)。作ったものは次の星でもそのまま動く
   遺跡の素材は星に少ない (古代石 約 1,600・蔦 約 120・虹晶 約 250) ので、ここで 68〜75% を使う (check.js の「10. バランス」)
   ========================================================= */

/* ---------- 遺跡のゴーレム ---------- */
const GOLEM_LV = 9;                              // 段の数 (うち GOLEM_TIERS の 3 段が進化)
const GOLEM_SPEED = [230, 260, 290, 320, 350, 380, 410, 440, 470];   // 飛ぶ速さ (ワールド単位 / 秒。自機のふつうの速さは 270)。ブロックは通り抜ける
const GOLEM_BAG = [120, 170, 220, 280, 350, 420, 500, 580, 680];    // 積み荷の上限 (いっぱいになったら基地へ投げ入れに帰る。ユーザーの指示で前の 2 倍)
const GOLEM_SHOCK = [8, 9, 10, 10, 11, 12, 12, 13, 14];              // 着地の衝撃が届く範囲 (ブロックの数)。この中の浮いたブロックが落ちる
const GOLEM_DMG = [10, 15, 22, 30, 39, 49, 60, 72, 86];              // 攻撃の威力 (整数。着地の衝撃・石の拳・ファンネルが分け合う)
/* 3 段階の進化 (ユーザーの指示: 1 段階 = 攻撃を覚える・2 段階 = 高速移動・3 段階 = ファンネルが付く)。
   武器の覚醒・化石ボットの進化と同じしくみ: 進化する段 (Lv3・6・9) はフラグメントだけで払い、見た目も大きく変わる (svg/ruins.js の段ごとの絵)。
   効果はほかの装備と重ねない (check.js が名前を見る): 拳 = 拳を飛ばして広い範囲をまとめて殴る (着いた所のまわりも・続けて次の所へ) / 脚 = 飛ぶ速さ / ファンネルは離れて飛ぶ砲台が撃つ。
   掘り進みでは開かない (遺跡の素材の機能なので、蔦が星に約 120 しか無いことと、フラグメントの値段で止める) */
const GOLEM_TIERS = [3, 6, 9];
const GOLEM_EVO_FRAG = [3000, 6000, 10000];
const GOLEM_AWK = [
  { name: "石の拳", desc: "拳を飛ばして殴る", hz: 1.6, range: 380, r: 30, chain: 2, speed: 760 },                  // 拳を飛ばし、まわり range の広い範囲を殴る (1 秒に hz 発・着いた所の半径 r・続けて chain 回 別の所へ・威力そのまま)
  { name: "疾風の脚", desc: "飛ぶのが速くなる", mul: 1.9 },                                                      // 飛ぶ速さ × mul
  { name: "虹晶のファンネル", desc: "離れた砲台が撃つ", n: 2, hz: 1.4, pct: 50, range: 300, orbit: 74, hover: 30 },   // n 基が離れて飛び、まわり range のブロックを 威力 × pct % で撃つ
];
const GOLEM_SHOCK_PCT = 25;     // 着地の衝撃のダメージ = 威力の何 % (進化していなくても。ユーザーの指示: わずかに)
const GOLEM_SHOCK_HIT = 0.42;   // 衝撃がダメージを与える半径 = 衝撃の範囲 × これ (むき出しのブロックだけ。落とす範囲より狭い)
const GOLEM_SHOCK_MAX = 10;     // 1 回の着地で削るブロックの数 (近い順に。わずかに = 広い範囲を一度になぎ払わない・与ダメージの数字も出すぎない)
/* 費用: GOLEM_COST[lv] = Lv lv → lv + 1 (Lv 0 → 1 = 作る)。進化の段 (Lv3・6・9) はフラグメント・ほかは古代石と蔦の 2 つ。
   遺跡の素材の合計は前と同じくらい (古代石 662・蔦 85 = ワープ門と合わせて星にある量の 7 割ほど: check.js の「10. バランス」) */
const GOLEM_COST = (() => {
  const mats = [{ ruin: 120, vine: 18 }].concat(rampCost(GOLEM_LV - GOLEM_TIERS.length - 1, { ruin: [92, 126], vine: [11, 16] }));
  const list = [];
  for (let lv = 0, m = 0; lv < GOLEM_LV; lv++){
    const t = GOLEM_TIERS.indexOf(lv + 1);
    list.push(t >= 0 ? { [FRAG_KEY]: GOLEM_EVO_FRAG[t] } : mats[m++]);
  }
  return list;
})();
/* 仕事の順番:
   1. 攻撃 (進化 1・3 の石の拳とファンネル。進化していなければ跳んだ着地の衝撃)。1 回の外回りで GOLEM_WORK_SEC 秒まで
   2. 回収 (ユーザーの指示: 都度持って帰るのではなく、いま惑星に存在するものを全て回収し、回収するものがなくなったら帰還):
      惑星のどこに落ちている山へも飛んで行く (前は まわり 20 ブロックの内だけ・拾う物が無ければ すぐ帰っていた)
   3. 回収の間に惑星の圧縮を徹底する (ユーザーの指示): 浮いたかたまりも全部まわって落とす (前は積み荷が空のときだけ)
   4. 拾う山も 落とすかたまりも無くなったら、積み荷を持って宇宙基地へ帰る (落ちたばかりの山 = まだ拾えない山がそばにあれば、それを待つ) */
const GOLEM_DROP_WAIT_MS = 2500;   // 落ちてからこの間は拾わない (まず自分で拾えるように)
const GOLEM_GRAB_R = 110;          // いつも このまわりの落とし物を吸い寄せる (ワールド単位)
const GOLEM_PEND_R = 480;          // 帰る前に待つ「落ちたばかりの山」は ここまで (ワールド単位 = 20 ブロック。自分で砕いた素材を置いて帰らない)
const GOLEM_PEND_SEC = 3.2;       // 帰る前に、落ちたばかりの素材 (まだ拾えない山) を待つ秒 (1 回の外回りで合わせて。攻撃を始めると数え直す)
const GOLEM_CHUNK_MISS = 3;        // 浮いたかたまりの横まで行ったのに、続けてこれだけ落とせなかったら、その外回りでは かたまりをあきらめる (帰れなくならない)
const GOLEM_LAND_GRAB = 0.8;       // 着地の衝撃で吸い寄せる範囲 = 衝撃の範囲 (golemShock) × これ (強化で広がる)
const GOLEM_JUMP_SEC = 0.75, GOLEM_JUMP_H = 70;   // ジャンプの長さ (秒) と高さ (ワールド単位)
const GOLEM_HOP_WAIT = 0.6;        // 跳ぶ意味が無かったときに、次に確かめるまでの秒 (ユーザーの指示: 意味のない時は跳ばない)
const GOLEM_WORK_SEC = 14;         // その場に立ってブロックを攻撃する秒 (ユーザーの指示: 石の拳で殴る・ファンネルで撃つ)。
                                   //   そのあとは 惑星じゅうの素材を拾い、浮いたかたまりを落とし、回収するものが無くなったら帰る (1 か所を掘り下げ続けない)
const GOLEM_IDLE_HOME = 45;        // 仕事 (拾う山・落とすかたまり) が見つからないまま、この秒数たったら (積み荷があれば) 帰る
const GOLEM_AWAY = 420;            // ブロック: 自機・出撃しているサブ機からこの距離の内のブロックには手を出さない (掘っている所を取り合わない)
const GOLEM_DROP_AWAY = 200;       // 落とし物: 自機・サブ機の すぐそば (この距離) の山だけは譲る (その人が吸い込める所)
const GOLEM_FLOAT_MAX = 400;       // 浮いたかたまりとして運ぶのは、このブロック数まで (惑星が大きく割れたときに、半分を運び始めない)

/* ---------- 遺跡のワープ門 ---------- */
const GATE_NAMES = ["西のワープ門", "東のワープ門"];   // 門 k は増設基地 k (西・東: data/outpost.js) とつながる
const GATE_COST = { ruin: 250, iris: 90 };          // 1 つの門 (宇宙基地の側と増設基地の側の 1 組) を建てる費用

// セーブの形を整える (state.golem = { lv, x, y, bag: 抱えている素材, fall: 落ちている途中だったブロック } / state.gate = 門ごとの 0・1)
//   落ちている途中でセーブしたブロック (と、前の形の 運んでいたブロック blk) は、ゴーレムが受け止めたことにして積み荷へ
(() => {
  const G = isPlainObj(state.golem) ? state.golem : {}, bag = cleanMats(G.bag), fall = cleanMats(G.fall);
  for (const k in fall) bag[k] = (bag[k] || 0) + fall[k];
  if (typeof G.blk === "string" && MAT_ID[G.blk] && !MATS[MAT_ID[G.blk]].liquid) bag[G.blk] = (bag[G.blk] || 0) + 1;
  state.golem = { lv: clamp(Math.floor(G.lv) || 0, 0, GOLEM_LV), x: +G.x, y: +G.y, bag, fall: {} };
  const L = Array.isArray(state.gate) ? state.gate : [];
  state.gate = GATE_NAMES.map((_, k) => L[k] ? 1 : 0);
})();

// 作れるのは、はじまりの星にいる間だけ (ユーザーの指示)。作ったものは次の星でも動く
const RUINS_STAGE = 0;
const ruinsHere = () => STAGE === RUINS_STAGE;

const golemLv = () => state.golem.lv;
const golemBuilt = () => state.golem.lv > 0;
const golemStep = lv => (lv || golemLv() || 1) - 1;
// 進化の段 (0 = まだ / 1 = 石の拳 / 2 = 疾風の脚 / 3 = ファンネル)。段が上がっても前の段の効果は残る (golemAwk)
const golemTier = lv => { const L = lv || golemLv(), T = GOLEM_TIERS; return L >= T[2] ? 3 : L >= T[1] ? 2 : L >= T[0] ? 1 : 0; };
const golemAwk = (t, lv) => golemTier(lv) >= t ? GOLEM_AWK[t - 1] : null;
const golemBag = lv => GOLEM_BAG[golemStep(lv)];
const golemShock = lv => GOLEM_SHOCK[golemStep(lv)] * BS;   // 衝撃の範囲 (ワールド単位)
const golemDmg = lv => GOLEM_DMG[golemStep(lv)];            // 攻撃の威力
const golemShockDmg = lv => Math.max(1, Math.round(golemDmg(lv) * GOLEM_SHOCK_PCT / 100));   // 着地の衝撃のダメージ (わずか。1 以上の整数)
const golemFunDmg = lv => Math.max(1, Math.round(golemDmg(lv) * GOLEM_AWK[2].pct / 100));    // ファンネル 1 発
const golemSpeed = lv => GOLEM_SPEED[golemStep(lv)] * (golemTier(lv) >= 2 ? GOLEM_AWK[1].mul : 1);   // 疾風の脚 (進化 2) で速くなる
const golemFunN = lv => golemTier(lv) >= 3 ? GOLEM_AWK[2].n : 0;                             // 飛んでいるファンネルの数
const golemCost = () => golemLv() < GOLEM_LV ? GOLEM_COST[golemLv()] : null;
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
