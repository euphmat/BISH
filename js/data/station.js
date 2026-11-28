"use strict";
/* =========================================================
   data/station.js - 宇宙基地の施設 (基地の強化。右パネルの「基地」のタブ。船体のタブとは分ける)

   施設ごとに段 (Lv) があり、段ごとの値 val と、次の段へ上げる素材 up を持つ (up[n - 1] = Lv n → n + 1)。
     dock   修復ドック   1 秒に回復する耐久。修復は「1秒に決まった量」なので、耐久の上限が大きいほど満タンまで時間がかかる。
                         強化すると 1 秒の回復が増え、帰ってからの待ち時間が短くなる
   強化は宇宙基地に入港している間だけ。使うのは、武器と船体には使わない地表と水辺の素材
   (木材・砂・土・水・氷・珊瑚・雪・キノコ・腐葉土・草・花) = 6つの地方を回る理由になる
   費用は軽め: 掘るブロックが増えると経験値も増え、自機のレベルが上がりすぎる (CLAUDE.md「バランス」・check.js の「10. バランス」の「自機」)
   値はすべて整数
   ========================================================= */

const FACILITIES = {
  dock: {
    name: "修復ドック", icon: "dock", stat: "耐久の回復", pre: "+", unit: "/秒",
    val: [REPAIR_RATE, 6, 7, 8, 9, 10, 12, 13, 15, 18, 19, 22, 27, 29, 33, 40],
    up: [
      { wood: 5, soil: 11 }, { wood: 5, soil: 11 }, { wood: 5, soil: 11 },
      { wood: 14, sand: 9, flower: 2 }, { wood: 14, sand: 9, flower: 2 }, { wood: 14, sand: 9, flower: 2 },
      { wood: 30, sand: 25, water: 30, coral: 4 }, { wood: 30, sand: 25, water: 30, coral: 4 }, { wood: 30, sand: 25, water: 30, coral: 4 },
      { sand: 55, snow: 14, mushroom: 11, humus: 14 }, { sand: 55, snow: 14, mushroom: 11, humus: 14 }, { sand: 55, snow: 14, mushroom: 11, humus: 14 },
      { wood: 65, ice: 4, coral: 11, grass: 11 }, { wood: 65, ice: 4, coral: 11, grass: 11 }, { wood: 65, ice: 4, coral: 11, grass: 11 },
    ],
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
const CRYSTAL_HP = 1000000;   // HP (整数)。いまの武器なら基地にいる間ずっと当てても数十時間かかる
const CRYSTAL_AR = 300;       // 装甲 (星核の 70 の 4 倍)。いまの武器はどれも Lv100 の威力 (ボムの 240・ボットの雷の 威力 × 2 も) が届かず 1 ずつ (check.js が見る)
const CRYSTAL_DY = -180;      // 基地の中心からの位置 (司令塔のドームの真ん中。svg/base.js の base/bridge)
const CRYSTAL_RX = 40, CRYSTAL_RY = 27;   // 当たりの楕円の半径 (武器が当たる・自機がぶつかる)
// ひびの段: 削った割合 (1 − HP / CRYSTAL_HP) がこれを超えるごとに、ひびが1本増える (少しでも削れたのが見えるよう、はじめは細かく)
const CRYSTAL_CRACKS = [0.001, 0.005, 0.02, 0.08, 0.25, 0.6];
// 大水晶に入るダメージ (整数。ブロックと同じ max(1, 威力 − 装甲))
const crystalDmg = d => Math.max(1, d - CRYSTAL_AR);

/* ---------- フラグメント (大水晶を削ると手に入る、専用の通貨。ユーザーの指示) ----------
   大水晶はいつでも削れる (入港中なので耐久も減らない) ので、そのままでは削り放題になる。そこで「共鳴」を通す:
     - 共鳴 (state.fragCharge) は、宇宙基地に積み荷を持ち帰ったときにだけ溜まる (持ち帰った素材 1 個につき 1。サブ機の分も)
     - 大水晶に当てた 1 回ごとに、共鳴を FRAG_COST 使ってフラグメントが 1 つ出る (威力によらず 1 回で 1 つ。強い武器でも一気に増えない)
     - 共鳴が FRAG_COST に足りなければ、削れても何も出ない (待っているだけでは増えない = 掘って帰るのが先)
     - 共鳴は FRAG_CHARGE_MAX まで (溜め込んでおいて一気に、ができない。帰るたびに修復を待つ間に削るのがちょうどよい)
   使い道: サブ機 (SUB_COSTS) と、武器の覚醒 (覚醒する段の強化はフラグメントだけで払う: data/equipment.js の AWAKE_FRAG)。数はすべて整数 */
const FRAG_COST = 3;            // フラグメント 1 つに使う共鳴 (= 持ち帰った素材 3 個で 1 つ)
const FRAG_CHARGE_MAX = 2400;   // 溜められる共鳴の上限 (フラグメント 800 個分。積載量の最大 1300 の 2 回分ほど)
// サブ機の値段 (フラグメント。1 機目から順に。4 機まで。ユーザーの指示。宇宙基地で買う: game/sub.js の subBuy)
const SUB_COSTS = [1000, 10000, 30000, 60000];
