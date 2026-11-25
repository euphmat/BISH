"use strict";
/* =========================================================
   data/equipment.js - 装備

   装備は自機のスロット (取り付け位置) に付ける。付けた装備は機体の SVG に重ねて描かれ、
   付け替えると見た目も変わる。
     art: SVG アセットの名前 (js/svg/equip.js)。DOM (格納庫・HUD) はこれをそのまま使う
     キャンバスでの描き方 (回転のコマ・赤熱など) は render/art.js の EQUIP_ART[装備のキー]
   予定している種類: ドリル / ミサイル / ポッド / ビーム …
   いまあるのは初期装備の「スターター・ドリル」だけ。

   スロットの x, y は機体アートの座標 (+x が機首。js/svg/ship.js の機体と同じ座標系)。
   ========================================================= */

const SLOTS = {
  nose: { name: "機首", x: 16.6, y: 0 },
};

const EQUIP_KINDS = {
  drill:   { name: "ドリル" },
  missile: { name: "ミサイル" },
  pod:     { name: "ポッド" },
  beam:    { name: "ビーム" },
};

/* ドリル: 飛び道具ではなく、機首の先で触れたブロックを削る
   dps: 毎秒の削る量 / reach: 機体の中心から削る円の中心まで / radius: 削る円の半径 (ワールド単位) */
const EQUIPS = {
  drill_starter: {
    slot: "nose", kind: "drill", art: "equip/drill_starter",
    name: "スターター・ドリル",
    desc: "機首に付けた採掘用のドリル。先端が触れたブロックを削り取る。",
    dps: 6, reach: 22, radius: 9,
  },
};

// レベルによる威力の倍率 (1レベルごとに ×1.1)
const LV_POWER = 1.1;
const lvPower = lv => Math.pow(LV_POWER, lv - 1);

const equippedIn = slot => EQUIPS[state.equip[slot]] || null;

// いまのドリルの性能 (機首にドリルが無ければ null)
function drillStats(){
  const e = equippedIn("nose");
  if (!e || e.kind !== "drill") return null;
  return { e, dps: e.dps * lvPower(state.lv), reach: e.reach, radius: e.radius };
}

// 装備を付け替える (同じスロットの装備と入れ替わる)
function equipItem(key){
  const e = EQUIPS[key];
  if (!e || !state.owned[key]) return false;
  state.equip[e.slot] = key;
  return true;
}
