"use strict";
/* =========================================================
   data/station.js - 宇宙基地の施設 (基地の強化。右パネルの「基地」の枠。機体の枠とは分ける)

   施設ごとに段 (Lv) があり、段ごとの値 val と、次の段へ上げる素材 up を持つ (up[n - 1] = Lv n → n + 1)。
     dock   修復ドック   1 秒に回復する耐久。修復は「1秒に決まった量」なので、耐久の上限が大きいほど満タンまで時間がかかる。
                         強化すると 1 秒の回復が増え、帰ってからの待ち時間が短くなる
   強化は宇宙基地に入港している間だけ。修復ドックは草だけで強化する (ユーザーの指示: 1 つの強化に 1 つの素材。data/equipment.js の rampCost)
   値はすべて整数
   ========================================================= */

const FACILITIES = {
  dock: {
    name: "修復ドック", icon: "dock", stat: "耐久の回復", pre: "+", unit: "/秒",
    val: [REPAIR_RATE, 6, 7, 8, 9, 10, 12, 13, 15, 18, 19, 22, 27, 29, 33, 40],
    up: rampCost(15, { grass: [35, 139] }),   // 草だけ (ユーザーの指示)。なだらかに (少しずつ速くなるように)
  },
};
const FAC_KEYS = Object.keys(FACILITIES);
for (const k of FAC_KEYS) FACILITIES[k].key = k;

const facLv = k => clamp(Math.floor(state.fac[k]) || 1, 1, FACILITIES[k].val.length);
const facMaxLv = k => FACILITIES[k].val.length;
// 段 lv の値 (省くといまの段)
const facVal = (k, lv) => FACILITIES[k].val[(lv || facLv(k)) - 1];
// 次の段へ上げる素材 (いちばん上なら null)
const facCost = k => facLv(k) < facMaxLv(k) ? FACILITIES[k].up[facLv(k) - 1] : null;
const canFacUp = k => { const c = facCost(k); return !!c && hasMats(c); };
function facUpgrade(k){
  if (!FACILITIES[k] || !atBase() || !canFacUp(k)) return false;
  payMats(facCost(k));
  state.fac[k] = facLv(k) + 1;
  return true;
}

// いまの修復の速さ (1 秒に回復する耐久) と、空から満タンまでの秒 (切り上げ)
const repairRate = () => facVal("dock");
const repairTime = () => Math.ceil(shipMaxHp() / repairRate());

/* ---------- 大水晶 (司令塔のドームにはまった、とてつもなく硬い水晶) ----------
   星核 (hp 2400・装甲 70) よりはるかに硬い。いまの武器では威力が装甲に届かず、1 回当てても 1 しか入らない。
   壊れるまでの HP は state.crystalHp にずっと覚えておく (少しずつでも壊すのに近づける。game/crystal.js)。
   展望 (まだ作らない): 星核の素材で作る武器なら装甲を越えて大きく削れる → 大水晶を壊すと次のステージへ進める */
const CRYSTAL_HP = 10000000;  // HP (整数)。いまの武器なら基地にいる間ずっと当てても数十時間かかる (素材 1 つで削れる数を 10 にしたとき 100 万から 10 倍に: 削るだけでは砕けない)
const CRYSTAL_AR = 300;       // 装甲 (星核の 70 の 4 倍)。いまの武器はどれも Lv100 の威力 (ボムの 240・ボットの雷の 威力 × 2 も) が届かず 1 ずつ (check.js が見る)
const CRYSTAL_DY = -180;      // 基地の中心からの位置 (司令塔のドームの真ん中。svg/base.js の base/bridge)
const CRYSTAL_RX = 40, CRYSTAL_RY = 27;   // 当たりの楕円の半径 (武器が当たる・自機がぶつかる)
// ひびの段: 削った割合 (1 − HP / CRYSTAL_HP) がこれを超えるごとに、ひびが1本増える (少しでも削れたのが見えるよう、はじめは細かく)
const CRYSTAL_CRACKS = [0.001, 0.005, 0.02, 0.08, 0.25, 0.6];
// 大水晶に入るダメージ (整数。ブロックと同じ max(1, 威力 − 装甲))
const crystalDmg = d => Math.max(1, d - CRYSTAL_AR);

/* ---------- フラグメント (大水晶を削ると手に入る、専用の通貨。ユーザーの指示) ----------
   大水晶はいつでも削れる (入港中なので耐久も減らない) ので、そのままでは削り放題になる。そこで「共鳴」を通す:
     - 共鳴 (state.fragCharge) は、宇宙基地に積み荷を持ち帰ったときにだけ溜まる (持ち帰った素材 1 個につき FRAG_PER_MAT = 10。サブ機の分も)
     - 大水晶に当てた 1 回ごとに、共鳴を FRAG_COST 使ってフラグメントが fragYield() 個出る (威力によらず 1 回で同じ数。強い武器でも一気に増えない。掘り進むほど増える)
     - 共鳴が FRAG_COST に足りなければ、削れても何も出ない (待っているだけでは増えない = 掘って帰るのが先)
     - 共鳴は FRAG_CHARGE_MAX まで (溜め込んでおいて一気に、ができない。帰るたびに修復を待つ間に削るのがちょうどよい)
   使い道: サブ機 (SUB_COSTS) と、武器の覚醒 (覚醒する段の強化はフラグメントだけで払う: data/equipment.js の AWAKE_FRAG)。数はすべて整数 */
const FRAG_COST = 1;            // フラグメント 1 つに使う共鳴 (= 持ち帰った素材 1 個で FRAG_PER_MAT 回削れる。地中はサブ機が前提の硬さなので、買えるように)
const FRAG_PER_MAT = 10;        // 持ち帰った素材 1 個で溜まる共鳴 (ユーザーの指示: 素材 1 つで削れる数を 1 → 10 に)
// 大水晶に当てた 1 回 (共鳴 FRAG_COST) で出るフラグメントの数。掘り進んだ地層 (data/planet.js の digLayer) ごと: 地表 1 → 浅い層 3 → 深い層から 6。
//   ユーザーの声「序盤のフラグメントが余りすぎ」: やわらかい地表ではたくさん持ち帰れるので少なく、硬い地中ほど多く。
//   深い層の装備 (浅い層を突破したあとの新装備) を足したとき、深い層からを 4 → 6 に上げた (新しい装備の覚醒の分)。
//   星全部の素材を持ち帰って出るフラグメント (約 55 万) で、はじまりの星の装備をほぼ全部 3 段階まで進化できる (覚醒・進化の値段 AWAKE_FRAG / FOS_EVO_FRAG と合わせる。check.js の「10. バランス」)
const FRAG_YIELDS = [1, 3, 6, 6];
// 宝石 (星核晶) の分の上乗せ (data/gem.js の gemApply が書き直す。挿していなければ 0)
let gemFragN = 0;
const fragYield = () => FRAG_YIELDS[digLayer()] + gemFragN;
const FRAG_CHARGE_MAX = 24000;  // 溜められる共鳴の上限 (削れる 24,000 回分。積載量の最大 1300 の 2 回分ほど × FRAG_PER_MAT)
/* サブ機の値段 (フラグメント。1 機目から順に。4 機まで。ユーザーの指示。宇宙基地で買う: game/sub.js の subBuy)
   2・3 機目は、はじまりの星で解放できるようにしたとき 10,000 / 30,000 から下げた (ユーザーの指示):
   この星のフラグメント (約 55 万) で、全部の装備の覚醒・進化しきりとサブ機 3 機とスキルが払えるように (check.js の「10. バランス」の fragUse) */
const SUB_COSTS = [1000, 7000, 18000, 60000];
/* ステージ (星: data/planet.js の STARS) ごとに持てるサブ機の数の上限 (はじまりの星は 3 機・ネオンの星は 4 機まで。game/sub.js の subStarMax)。
   掘り進みの条件は無い (ユーザーの指示: 強化画面の地表の概念を完全廃止。前は地層を掘りつくすごとに 1 機ずつ開いた)。フラグメントがあれば、はじめから上限まで買える */
const SUB_STAGE_MAX = [3, 4];

/* ---------- 星核砲 (ユーザーの指示: 星核を持ち帰るたびに砲が組み上がり、完成すると大水晶を撃ち抜ける → 次の星へ) ----------
   宇宙基地の真上に浮かぶ砲台 (基地そのものには手を加えない)。右パネルの「基地」の枠で、星核で 1 段ずつ組み上げる (CANNON_COST の段の数で完成)。
   完成すると、宇宙基地に入港している間、共鳴が CANNON_CHARGE あるたびに CANNON_CD 秒ためて撃つ (game/cannon.js):
     大水晶に CANNON_DMG − 装甲 を 1 回 (いまの武器はどれも 1 しか入らない大水晶に、はじめて大きな数字が出る)・共鳴 CANNON_CHARGE を使い、その fragYield() 倍のフラグメントがはじけ出る
   大水晶の HP 10,000,000 ÷ 20 万 = 50 発 (共鳴 60,000 = 満タンの 2.5 回分。何回か帰って溜める。素材 1 つで削れる数を 10 にしたとき、HP・威力・共鳴をどれも 10 倍に)。
   星核は星に約 165 個 (はじまりの星)。組み上げに 7 割ほど要る (check.js の「10. バランス」) */
const CANNON_COST = rampCost(10, { core: [7, 18] });
const CANNON_DMG = 200300;    // 1 発の威力 (大水晶の装甲 300 を引いて 20 万)
const CANNON_CHARGE = 1200;   // 1 発に使う共鳴 (はじけ出るフラグメントは × fragYield()。8 の倍数: game/cannon.js が 8 つに分ける)
const CANNON_CD = 2.4;        // ためる秒
const CANNON_DY = -380;       // 宇宙基地の中心から砲台の中心まで (上が −。大水晶の上・博物館の下)
const CANNON_MUZZLE = CN_MUZZLE;     // 砲台の中心から砲口まで (下へ)
