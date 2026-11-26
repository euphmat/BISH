"use strict";
/* =========================================================
   data/equipment.js - 装備 (メインウェポン / サブウェポン / ボット) と、制作・付け替え

   装備は自機のスロットに付ける。スロットが装備の種類 (右パネルのタブ) を決める:
     nose = メインウェポン (機首)   いまはスターター・ドリル。今後、飛び道具などを足す
     wing = サブウェポン   (両翼)   リーフブレード
     bot  = ボット         (随伴)   クラウドボット。機体には付かず、自機のまわりを飛び回る
   付けた装備は機体の SVG に重ねて描かれ、付け替えると見た目も変わる。
     art:  SVG アセットの名前 (js/svg/equip.js)。DOM (格納庫・HUD) はこれをそのまま使う
     icon: 一覧に出すときの絵 (省略時は art)
     キャンバスでの描き方 (回転のコマ・振りなど) は render/art.js の EQUIP_ART[装備のキー]
     cost: 制作に使う素材 { 素材のキー: 個数 }。無い装備は最初から持っている

   ダメージはすべて 1 以上の整数 (小数は使わない)。
     dmg: 1回の威力 (Lv 1) / hz: 1秒に当てる回数。レベルで威力が上がる (weaponDmg)

   スロットの x, y は機体アートの座標 (+x が機首。js/svg/ship.js の機体と同じ座標系)。
   ========================================================= */

/* name: 種類 (右パネルのタブ・装備モーダルの受け口) / part: 付く場所 / x, y: 取り付け点
   areas: 装備モーダルで「ここに落とすと付く」範囲 [x, y, w, h] の並び (機体アートの座標)
   tagBelow: 装備モーダルの名前の札を受け口の下に出す (上にボットの受け口があるので) */
const SLOTS = {
  nose: { name: "メインウェポン", part: "機首", x: 16.6, y: 0,  areas: [[10.5, -8, 30, 16]], tagBelow: true },
  wing: { name: "サブウェポン",   part: "翼",   x: -3.2, y: 0,  areas: [[-12.5, -23.5, 27, 15], [-12.5, 8.5, 27, 15]] },
  bot:  { name: "ボット",         part: "随伴", x: 31,   y: -13, areas: [[23.5, -21, 15, 12.5]] },
};
const SLOT_KEYS = Object.keys(SLOTS);   // スロットの順 (描く順・一覧の順)

/* pop: 与ダメージの数字の色 [上, 下, 縁] (render/dmg-pop.js)。種類は 8 つまで */
const EQUIP_KINDS = {
  drill: { name: "ドリル",   pop: ["#ffffff", "#ffc061", "#3a1800"] },
  blade: { name: "ブレード", pop: ["#f4ffd6", "#86e35b", "#0b3311"] },
  bot:   { name: "ボット",   pop: ["#ffffff", "#7df9ff", "#05303c"] },
};

const EQUIPS = {
  /* ドリル: 飛び道具ではなく、機首の先で触れたブロックを削る
     reach: 機体の中心から削る円の中心まで / radius: 削る円の半径 (ワールド単位) */
  drill_starter: {
    slot: "nose", kind: "drill", art: "equip/drill_starter",
    name: "スターター・ドリル",
    desc: "機首に付けた採掘用のドリル。先端が触れたブロックを削り取る。",
    dmg: 6, hz: 10, reach: 22, radius: 9,
  },
  /* ブレード: 両翼の刃。刃が触れたブロックを切る
     at: [前, 横] 刃の当たりの円の中心 = 回る葉の軸 (ワールド単位。横は左右対称) / radius: その半径 (葉が回って届く範囲) */
  blade_leaf: {
    slot: "wing", kind: "blade", art: "equip/blade_leaf", icon: "equip/blade_leaf_one",
    name: "リーフブレード",
    desc: "葉を研いで作った刃を両翼に付ける。翼の先が触れたブロックを切る。",
    dmg: 3, hz: 8, at: [4.7, 11], radius: 6,
    cost: { leaves: 500 },
  },
  /* ボット: 自機のまわりを飛び回り、近くのブロックを自分で選んで壊す
     range: 自機からこの距離までのブロックを狙う / speed: 飛ぶ速さ (ワールド単位 / 秒) */
  bot_cloud: {
    slot: "bot", kind: "bot", art: "equip/bot_cloud",
    name: "クラウドボット",
    desc: "雲から作った小さなボット。自機のまわりを飛び回り、近くのブロックに雷を落とす。",
    dmg: 5, hz: 4, range: 120, speed: 260,
    cost: { cloud: 100 },
  },
};

// レベルによる威力の倍率 (1レベルごとに ×1.1)。威力は整数に丸めるので、上がらないレベルもある
const LV_POWER = 1.1;
const lvPower = lv => Math.pow(LV_POWER, lv - 1);
// 1回の威力 (1 以上の整数)
const weaponDmg = e => Math.max(1, Math.round(e.dmg * lvPower(state.lv)));
// 毎秒の威力 (整数)
const weaponDps = e => weaponDmg(e) * e.hz;

const equippedIn = slot => EQUIPS[state.equip[slot]] || null;

// いまのドリルの性能 (機首にドリルが無ければ null)。HUD と点検用 (毎フレームの処理では使わない)
function drillStats(){
  const e = equippedIn("nose");
  if (!e || e.kind !== "drill") return null;
  return { e, dmg: weaponDmg(e), hz: e.hz, reach: e.reach, radius: e.radius };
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
// 装備の組み合わせの「掘る力」(毎秒の威力の合計。整数)
function digPower(equip){
  let p = 0;
  for (const s of SLOT_KEYS){ const e = EQUIPS[equip[s]]; if (e) p += weaponDps(e); }
  return p;
}
// 付けていない (予備の) 装備のキー
const spareEquips = equip => Object.keys(EQUIPS).filter(k => state.owned[k] && !Object.values(equip || state.equip).includes(k));

/* ---------- 制作: 素材を払って手に入れる ---------- */
function canCraft(key){
  const e = EQUIPS[key];
  if (!e || !e.cost || state.owned[key]) return false;
  for (const m in e.cost) if ((state.mats[m] || 0) < e.cost[m]) return false;
  return true;
}
// 作ったら、そのスロットが空いていればすぐ付ける
function craftItem(key){
  if (!canCraft(key)) return false;
  const e = EQUIPS[key];
  for (const m in e.cost) state.mats[m] -= e.cost[m];
  state.owned[key] = true;
  if (!state.equip[e.slot]) equipItem(key);
  return true;
}
