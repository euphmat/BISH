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

/* x, y: 取り付け点 / area: 装備モーダルで「ここに落とすと付く」範囲 [x, y, w, h] (機体アートの座標) */
const SLOTS = {
  nose: { name: "機首", x: 16.6, y: 0, area: [10.5, -8, 30, 16] },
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

/* 付け替え。空きのスロットは "" にする (キーを消すと、セーブの読み込みで既定の装備が戻ってしまうため)。
   同じ装備は1つのスロットにしか付かない。付いていた装備は予備に戻る */
function canEquip(key, slot){ const e = EQUIPS[key]; return !!e && !!state.owned[key] && e.slot === slot; }
function equipItem(key, slot){
  slot = slot || (EQUIPS[key] && EQUIPS[key].slot);
  if (!canEquip(key, slot)) return false;
  for (const s in state.equip) if (state.equip[s] === key) state.equip[s] = "";
  state.equip[slot] = key;
  return true;
}
function unequipSlot(slot){
  if (!state.equip[slot]) return false;
  state.equip[slot] = "";
  return true;
}
// 装備の組み合わせの「掘る力」(毎秒)。機首にドリルが無ければ 0
const digPower = equip => { const e = EQUIPS[equip.nose]; return e && e.kind === "drill" ? e.dps * lvPower(state.lv) : 0; };
// 付けていない (予備の) 装備のキー
const spareEquips = equip => Object.keys(EQUIPS).filter(k => state.owned[k] && !Object.values(equip || state.equip).includes(k));
