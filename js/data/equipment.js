"use strict";
/* =========================================================
   data/equipment.js - 装備 (メインウェポン / サブウェポン / ボット / ボム) と、制作・付け替え

   装備は自機のスロットに付ける。スロットの種類 (type) が装備の種類 (右パネルのタブ) を決める:
     nose = メインウェポン (機首)       いまはスターター・ドリル。今後、飛び道具などを足す
     wing = サブウェポン   (両翼)       リーフブレード。左右の翼に1組で付く
     bomb = ボム           (エンジンの間) 泥爆弾。機体の後ろ (2つのエンジンの間) の台から、定期的にボムを後ろへまく
     bot  = ボット         (随伴 × 3)   クラウドボット。機体には付かず、自機のまわりを飛び回る。
                                        受け口は bot / bot2 / bot3 の 3 つ (同じ装備は1つにしか付かない。種類が増えたら最大3体)
   EQUIPS の slot はスロットの「種類」。SLOTS のキーは受け口 (bot2 などは type で種類を持つ。省くとキーが種類)
   付けた装備は機体の SVG に重ねて描かれ、付け替えると見た目も変わる。
     art:  SVG アセットの名前 (js/svg/equip.js)。DOM (格納庫・HUD) はこれをそのまま使う
     icon: 一覧に出すときの絵 (省略時は art)
     キャンバスでの描き方 (回転のコマ・振りなど) は render/art.js の EQUIP_ART[装備のキー]
     cost: 制作に使う素材 { 素材のキー: 個数 }。無い装備は最初から持っている

   ダメージはすべて 1 以上の整数 (小数は使わない)。
     dmg: 強化の段 (Lv) ごとの1回の威力 [Lv1, Lv2, …] / hz: 1秒に当てる回数
          ブロックに入るのは max(1, 威力 − 素材の装甲) (data/materials.js の blockDmg)。自機のレベルでは上がらない
     耐久 (エネルギー) は装備ごとには使わない。ドリル・ブレード・ボムのどれかが当てている間、決まった速さで減るだけ
          (data/ship.js の ENERGY_WORK。付ける数・強化の段によらない = 強くするほど同じ耐久でたくさん掘れる)。ボットは数えない
     up:  強化に使う素材。up[n - 1] = Lv n → n + 1 (dmg より1つ少ない)
          制作した装備はその素材で、スターター・ドリルは掘り進んだ先の硬い素材で強くする
   制作と強化は宇宙基地に入港している間だけ (game/base.js の atBase)

   覚醒: 強化の段が AWAKE_EVERY (10) の倍数に届くごとに覚醒が 1 つ上がり、その装備に新しい効果が付く (ユーザーの指示)
     awake: { name: 効果の名前, key: 強くなる性能のキー, per: 覚醒 1 つで増える量, unit?: 単位, pct?: もとの何 % で見せる }
     性能は weaponStat(e, キー) で読む (覚醒の分が足される)。右パネルの強化のカードに覚醒メーター (ui/panel.js)
       ドリル = 攻撃速度 (hz) / ブレード = 刃の大きさ (radius) / ボット = 雷の本数 (bolts) / ボム = 1 度にまくボムの数 (count)
     覚醒する段の強化は、素材ではなくフラグメントだけで払う (AWAKE_FRAG。ユーザーの指示)

   スロットの x, y は機体アートの座標 (+x が機首。js/svg/ship.js の機体と同じ座標系)。
   ========================================================= */

/* name: 種類の名前 (右パネルのタブ・装備モーダルの受け口) / part: 付く場所 / x, y: 取り付け点 (scale: 機体の絵に重ねるときの大きさ)
   shapes: 装備モーダルの受け口の形 (SVG の path。機体アートの座標)。翼は左右の2つ
   tag: 受け口の名前の札を置く所 [x, y] (機体アートの座標) / c: shapes ごとの中心 [[x, y], …] (空きの「+」を置く所)
   ボットは機体の右に1列 (随伴の格納庫) に並べて見せる。キャンバスでは機体を離れて飛ぶ */
const SLOT_WING_UP = "M6.4 -4.6 L-2.6 -15.8 L-9 -17.6 L-13.4 -14.8 L-11.2 -4.6 Z";   // 翼の形 (ship/body の SHIP_WING より少し大きく)
const slotRect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const BOT_BAY_X = 48, BOT_BAY_DY = 15;   // ボットの格納庫 (機体の右の列) の x と、上下の間隔
const SLOTS = {
  nose: { name: "メインウェポン", part: "機首", x: 16.6, y: 0, shapes: [slotRect(11, -7, 29, 14, 3)], tag: [25.5, 7], c: [[25.5, 0]] },
  wing: { name: "サブウェポン", part: "両翼", x: -3.2, y: 0, shapes: [SLOT_WING_UP, SLOT_WING_UP.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, a, b) => `${a} ${-b}`)], tag: [-5, -17.6], c: [[-4.8, -10], [-4.8, 10]] },
  bomb: { name: "ボム", part: "エンジンの間", x: -14.8, y: 0, shapes: [slotRect(-21, -4.6, 12.4, 9.2, 2.5)], tag: [-14.8, 4.6], c: [[-14.8, 0]] },
  bot:  { name: "ボット", part: "随伴", x: BOT_BAY_X, y: -BOT_BAY_DY, scale: 0.82, shapes: [slotRect(BOT_BAY_X - 7, -BOT_BAY_DY - 6.6, 14, 13.2, 3)], c: [[BOT_BAY_X, -BOT_BAY_DY]] },
  bot2: { type: "bot", name: "ボット", part: "随伴", x: BOT_BAY_X, y: 0, scale: 0.82, shapes: [slotRect(BOT_BAY_X - 7, -6.6, 14, 13.2, 3)], c: [[BOT_BAY_X, 0]] },
  bot3: { type: "bot", name: "ボット", part: "随伴", x: BOT_BAY_X, y: BOT_BAY_DY, scale: 0.82, shapes: [slotRect(BOT_BAY_X - 7, BOT_BAY_DY - 6.6, 14, 13.2, 3)], c: [[BOT_BAY_X, BOT_BAY_DY]] },
};
const SLOT_KEYS = Object.keys(SLOTS);   // 受け口の順 (描く順・一覧の順)
for (const k of SLOT_KEYS) SLOTS[k].type = SLOTS[k].type || k;
const slotType = slot => SLOTS[slot] ? SLOTS[slot].type : slot;
const SLOT_TYPES = SLOT_KEYS.filter(k => SLOTS[k].type === k);           // 種類 (nose / wing / bomb / bot)
const slotsOfType = type => SLOT_KEYS.filter(k => SLOTS[k].type === type);
const BOT_SLOTS = slotsOfType("bot");                                    // ボットの受け口 (3 つ)

/* pop: 与ダメージの数字の色 [上, 下, 縁] (render/dmg-pop.js)。種類は 8 つまで */
const EQUIP_KINDS = {
  drill: { name: "ドリル",   pop: ["#ffffff", "#ffc061", "#3a1800"] },
  blade: { name: "ブレード", pop: ["#f4ffd6", "#86e35b", "#0b3311"] },
  bot:   { name: "ボット",   pop: ["#ffffff", "#7df9ff", "#05303c"] },
  bomb:  { name: "ボム",     pop: ["#fff1dc", "#d39a5c", "#2a1606"] },
};

/* サブウェポン・ボット・ボムの強化 (ユーザーの指示: 作った素材 (葉・雲・泥) に加えて、土の層の素材と、Lv20 から先は掘り進んだ先の硬い素材も要る。
   作った素材は少なくすぐ集まるので、硬い素材で育つ速さを深さに合わせる)
   SUB_HARD: [始まりの段, 終わりの段, { 素材: 1 段あたりの数 }]。Lv n → n + 1 の n で引く (3 つの装備で同じ) */
const SUB_HARD = [
  [1, 19, { gravel: 4, clay: 6 }],      // 土の層 (はじめから)
  [20, 39, { stone: 12, coal: 2 }],     // 石の層
  [40, 59, { copper: 1, iron: 1 }],     // 鉱石
  [60, 79, { moss: 3, crystal: 1 }],    // 洞窟
  [80, 99, { bedrock: 2 }],             // 岩盤の輪
];
function subHard(n){ for (const t of SUB_HARD) if (n >= t[0] && n <= t[1]) return t[2]; return null; }
// 段ごとの作った素材の数の並び → up の形 [{ 素材: 個数, (硬い素材) }, …]
const subUp = (m, list) => list.map((n, i) => Object.assign({ [m]: n }, subHard(i + 1)));

const EQUIPS = {
  /* ドリル: 飛び道具ではなく、機首の先で触れたブロックを削る
     reach: 機体の中心から削る円の中心まで / radius: 削る円の半径 (ワールド単位)
     Lv100 まで (ユーザーの指示)。威力 = 段 (1 ずつ上がる)。強化の素材は、威力の同じ幅に前の表 (49 段) で使っていた量を配った
     (地層の装甲を越える頃合いを変えないため)。威力 90 から先 (Lv90 → 100) は洞窟の奥の素材 (石炭・苔石・水晶) */
  drill_starter: {
    slot: "nose", kind: "drill", art: "equip/drill_starter",
    name: "スターター・ドリル",
    desc: "機首に付けた採掘用のドリル。先端が触れたブロックを削り取る。",
    dmg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100],
    hz: 10, reach: 22, radius: 9,
    awake: { name: "攻撃速度", key: "hz", per: 1, unit: "/秒" },   // 覚醒ごとに 1 秒に当てる回数 +1 (若干速く)
    up: [
      { gravel: 9, clay: 12 }, { gravel: 6, clay: 9 }, { gravel: 9, clay: 9 },
      { gravel: 12, clay: 12 }, { gravel: 9, clay: 15 }, { gravel: 18, clay: 24 },
      { gravel: 18, clay: 24 }, { gravel: 27, clay: 36 }, { gravel: 27, clay: 36 },
      { gravel: 36, clay: 48 }, { gravel: 39, clay: 51 }, { stone: 19 },
      { stone: 20 }, { stone: 19 }, { stone: 68, coal: 7 },
      { stone: 68, coal: 7 }, { stone: 68, coal: 7 }, { coal: 30, copper: 4 },
      { coal: 30, copper: 4 }, { coal: 15, copper: 2 }, { coal: 15, copper: 3 },
      { stone: 514, copper: 11 }, { stone: 514, copper: 12 }, { stone: 257, copper: 6 },
      { stone: 257, copper: 6 }, { coal: 70, copper: 17 }, { coal: 70, copper: 16 },
      { coal: 35, copper: 9 }, { coal: 35, copper: 8 }, { copper: 17, iron: 5 },
      { copper: 17, iron: 6 }, { copper: 5, iron: 1 }, { copper: 5, iron: 2 },
      { copper: 6, iron: 2 }, { coal: 110, iron: 9 }, { coal: 110, iron: 9 },
      { coal: 37, iron: 3 }, { coal: 36, iron: 3 }, { coal: 37, iron: 3 },
      { stone: 1213, copper: 25, iron: 13 }, { stone: 606, copper: 13, iron: 6 }, { stone: 606, copper: 13, iron: 7 },
      { stone: 405, copper: 8, iron: 5 }, { stone: 403, copper: 8, iron: 4 }, { stone: 405, copper: 9, iron: 4 },
      { iron: 15, moss: 180 }, { iron: 8, moss: 90 }, { iron: 7, moss: 90 },
      { iron: 6, moss: 60 }, { iron: 4, moss: 60 }, { iron: 6, moss: 60 },
      { stone: 1697, iron: 10, crystal: 5 }, { stone: 849, iron: 4, crystal: 2 }, { stone: 849, iron: 5, crystal: 3 },
      { stone: 565, iron: 3, crystal: 2 }, { stone: 567, iron: 4, crystal: 1 }, { stone: 565, iron: 3, crystal: 2 },
      { coal: 140, copper: 25, crystal: 9 }, { coal: 70, copper: 12, crystal: 4 }, { coal: 70, copper: 13, crystal: 5 },
      { coal: 35, copper: 7, crystal: 2 }, { coal: 35, copper: 6, crystal: 2 }, { coal: 35, copper: 6, crystal: 3 },
      { coal: 35, copper: 6, crystal: 2 }, { iron: 9, moss: 280, crystal: 12 }, { iron: 5, moss: 140, crystal: 6 },
      { iron: 5, moss: 140, crystal: 6 }, { iron: 2, moss: 70, crystal: 3 }, { iron: 2, moss: 70, crystal: 3 },
      { iron: 2, moss: 70, crystal: 3 }, { iron: 3, moss: 70, crystal: 3 }, { crystal: 14, bedrock: 72 },
      { crystal: 5, bedrock: 24 }, { crystal: 4, bedrock: 25 }, { crystal: 5, bedrock: 24 },
      { crystal: 4, bedrock: 17 }, { crystal: 3, bedrock: 19 }, { crystal: 4, bedrock: 18 },
      { crystal: 3, bedrock: 18 }, { crystal: 18, bedrock: 127 }, { crystal: 4, bedrock: 33 },
      { crystal: 5, bedrock: 31 }, { crystal: 4, bedrock: 32 }, { crystal: 5, bedrock: 32 },
      { crystal: 4, bedrock: 25 }, { crystal: 3, bedrock: 26 }, { crystal: 4, bedrock: 25 },
      { crystal: 3, bedrock: 26 }, { crystal: 4, bedrock: 25 }, { moss: 12, crystal: 6, fossil: 3 },
      { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 },
      { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 },
      { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 }, { moss: 12, crystal: 6, fossil: 3 },
    ],
  },
  /* ブレード: 両翼の刃。刃が触れたブロックを切る
     at: [前, 横] 刃の当たりの円の中心 = 回る葉の軸 (ワールド単位。横は左右対称) / radius: その半径 (葉が回って届く範囲) */
  blade_leaf: {
    slot: "wing", kind: "blade", art: "equip/blade_leaf", icon: "equip/blade_leaf_one",
    name: "リーフブレード",
    desc: "葉を研いで作った刃を両翼に付ける。翼の先が触れたブロックを切る。",
    dmg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 43, 45, 46, 47, 48, 49, 50, 52, 53, 54, 55, 56, 58, 59, 60, 61, 63, 64, 65, 66, 68, 69, 70, 71, 72, 74, 75, 76, 77, 79, 80, 81, 82, 84, 85, 86, 88, 89, 90, 91, 93, 94, 95, 97, 98, 99, 100, 102, 103, 104, 106, 107, 108, 109, 111, 112, 113, 115, 116, 117, 119, 120], hz: 8, at: [4.7, 11], radius: 6,
    awake: { name: "刃の大きさ", key: "radius", per: 1.5, pct: true },   // 覚醒ごとに刃の円の半径 +1.5 (絵も大きくなる。覚醒 10 で 350%)
    cost: { leaves: 120 },
    up: subUp("leaves", [   // Lv n → n + 1 の leaves の数
      2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6,
      7, 7, 7, 8, 8, 8, 8, 9, 9, 10, 10, 10, 10, 10, 11, 11, 12, 12, 12, 13,
      13, 13, 14, 14, 14, 15, 15, 16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 19, 19, 20,
      20, 21, 21, 22, 22, 22, 23, 23, 23, 24, 24, 25, 25, 26, 26, 26, 27, 27, 28, 28,
      28, 29, 29, 30, 30, 31, 31, 31, 32, 32, 33, 33, 34, 34, 34, 35, 36, 36, 36,
    ]),
  },
  /* ボット: 自機のまわりを飛び回り、近くのブロックを自分で選んで壊す (歯が立たない硬いブロックは狙わない)
     range: 自機からこの距離までのブロックを狙う / speed: 飛ぶ速さ (ワールド単位 / 秒)
     覚醒すると、ふだんの雷とは別に boltCd 秒ごとに大きな雷を bolts 本 (覚醒ごとに +1) 落とす (game/bot.js の botThunder)
       威力 × boltMul を、当たった所の半径 boltR に1回 (まわりのブロックも巻き込む)。ボットなので耐久は使わない */
  bot_cloud: {
    slot: "bot", kind: "bot", art: "equip/bot_cloud",
    name: "クラウドボット",
    desc: "雲から作った小さなボット。自機のまわりを飛び回り、近くのブロックに雷を落とす。",
    dmg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100], hz: 4, range: 120, speed: 260,
    bolts: 0, boltCd: 2, boltMul: 2, boltR: 14,
    awake: { name: "雷", key: "bolts", per: 1, unit: "本" },
    cost: { cloud: 30 },
    up: subUp("cloud", [   // Lv n → n + 1 の cloud の数
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
      2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
      4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5,
      5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7,
      7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 9, 9, 9,
    ]),
  },
  /* ボム: 1秒に hz 個、機体の背中から後ろへボムをまく。ボムは惑星の中心へ落ち、ブロックに当たると止まり、
     投げてから fuse 秒 (当たったらすぐ) で爆発して、半径 radius に触れたブロック全部に威力を1回当てる (game/bomb.js)
     強化の段は 4 つの武器とも Lv100 まで (ユーザーの指示。Lv10 ごとに覚醒)。泥は少ないので 1 段 1〜3 個
     ブロックに当てた爆発は「掘っている」に数える (耐久の減る速さは変わらない)。宇宙基地の中ではまかない。台は機体の後ろ、2つのエンジンの間 */
  bomb_mud: {
    slot: "bomb", kind: "bomb", art: "equip/bomb_mud",
    name: "泥爆弾",
    desc: "泥を丸めて固めた小さな爆弾。エンジンの間の台から定期的に後ろへまき、落ちた所のブロックを吹き飛ばす。",
    dmg: [1, 2, 4, 5, 7, 8, 10, 11, 13, 15, 17, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 49, 51, 53, 55, 57, 60, 62, 64, 66, 69, 71, 73, 76, 78, 80, 83, 85, 88, 90, 92, 95, 97, 100, 102, 105, 107, 110, 112, 115, 117, 120, 123, 125, 128, 130, 133, 136, 138, 141, 144, 146, 149, 152, 154, 157, 160, 163, 165, 168, 171, 174, 176, 179, 182, 185, 188, 191, 193, 196, 199, 202, 205, 208, 211, 214, 216, 219, 222, 225, 228, 231, 234, 237, 240], hz: 1, radius: 18, fuse: 1.2, throwV: 90,
    count: 1, awake: { name: "ボムの数", key: "count", per: 1, unit: "個" },   // 覚醒ごとに 1 度にまく数 +1
    cost: { mud: 20 },   // 泥は湿原にしか無く少ない (星に約 370)。制作と強化を合わせて 6 割以内に (check.js の「10. バランス」)
    up: subUp("mud", [   // Lv n → n + 1 の mud の数
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2,
      2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
      2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
      2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
    ]),
  },
};
for (const k in EQUIPS) EQUIPS[k].key = k;

// 強化の段 (Lv 1〜)。持っていない装備は Lv 1 として扱う
const weaponMaxLv = e => e.dmg.length;
const weaponLv = e => clamp(Math.floor(state.wlv[e.key]) || 1, 1, e.dmg.length);
// 1回の威力 (1 以上の整数)。lv を省くといまの段
const weaponDmg = (e, lv) => e.dmg[(lv || weaponLv(e)) - 1];
// 覚醒の数 (強化の段が AWAKE_EVERY の倍数に届くごとに 1)。lv を省くといまの段
const AWAKE_EVERY = 10;
const weaponAwake = (e, lv) => e.awake ? Math.floor((lv || weaponLv(e)) / AWAKE_EVERY) : 0;
const weaponMaxAwake = e => e.awake ? Math.floor(weaponMaxLv(e) / AWAKE_EVERY) : 0;
/* 覚醒する段の強化 (Lv 10n − 1 → 10n) は、素材ではなくフラグメントだけで払う (ユーザーの指示)。覚醒 n 回目の値段 = AWAKE_FRAG[n − 1]
   up の表のその段を { frag: 個数 } に置きかえる (強化の費用の表の中で、FRAG_KEY だけは素材ではなく state.frag)。
   フラグメントの使い道はサブ機 (data/station.js の SUB_COSTS) と分け合うので、星核までに出せる数 (check.js の「10. バランス」) と合わせて決める */
const FRAG_KEY = "frag";
const AWAKE_FRAG = [20, 40, 70, 110, 170, 250, 350, 480, 640, 850];
for (const k in EQUIPS){
  const e = EQUIPS[k];
  if (e.awake) for (let a = 1; a * AWAKE_EVERY <= e.dmg.length; a++) e.up[a * AWAKE_EVERY - 2] = { [FRAG_KEY]: AWAKE_FRAG[a - 1] };
}
// 覚醒の段か (lv → lv + 1 の強化で覚醒する)
const awakeStep = (e, lv) => !!e.awake && (lv + 1) % AWAKE_EVERY === 0;
// 性能 (覚醒で強くなる性能なら、その分を足す)。毎フレーム呼んでよい (何も作らない)
const weaponStat = (e, key, lv) => e.awake && e.awake.key === key ? e[key] + e.awake.per * weaponAwake(e, lv) : e[key];
// 覚醒の効果の見せ方: 「11/秒」「133%」「2本」
const awakeText = (e, lv) => { const a = e.awake, v = weaponStat(e, a.key, lv); return a.pct ? Math.round(v / e[a.key] * 100) + "%" : v + (a.unit || ""); };
// 毎秒の威力 (整数。装甲は引く前)
const weaponDps = (e, lv) => weaponDmg(e, lv) * weaponStat(e, "hz", lv);

/* ---------- 船の装備 (自機 = state.equip / サブ機 k = state.subs[k].equip: game/sub.js) ----------
   装備は1つずつしか無いので、どれか1つの船の1つの受け口にしか付かない (付けると、ほかの船からは外れる)。
   eq を省くと自機の装備 */
// 全部の船の装備 (自機・持っているサブ機の順。付け替えのときだけ呼ぶ)
const shipEquipMaps = () => [state.equip].concat(state.subs.map(S => S.equip));
const equipOf = (eq, slot) => EQUIPS[eq[slot]] || null;
const equippedIn = slot => EQUIPS[state.equip[slot]] || null;
// その種類の受け口に付いている最初の装備 (右パネルのタブの絵)
const equippedOfType = type => { for (const s of slotsOfType(type)) if (EQUIPS[state.equip[s]]) return EQUIPS[state.equip[s]]; return null; };
// 装備が船 eq (省くと自機) のどこかの受け口に付いているか
const isEquipped = (key, eq) => { eq = eq || state.equip; for (const s of SLOT_KEYS) if (eq[s] === key) return true; return false; };
// 装備を付けているサブ機の番号 + 1 (どのサブ機にも付いていなければ 0)
const onSub = key => { for (let k = 0; k < state.subs.length; k++) if (isEquipped(key, state.subs[k].equip)) return k + 1; return 0; };
// 付ける受け口を選ぶ: その種類の空いている受け口 → 無ければ最初の受け口
function slotFor(key, eq){
  const e = EQUIPS[key];
  if (!e) return null;
  eq = eq || state.equip;
  const list = slotsOfType(e.slot);
  return list.find(s => !eq[s]) || list[0] || null;
}

// いまのドリルの性能 (機首にドリルが無ければ null)。HUD と点検用 (毎フレームの処理では使わない)
function drillStats(){
  const e = equippedIn("nose");
  if (!e || e.kind !== "drill") return null;
  return { e, dmg: weaponDmg(e), hz: weaponStat(e, "hz"), reach: e.reach, radius: e.radius };
}

/* 付け替え。空きのスロットは "" にする (キーを消すと、セーブの読み込みで既定の装備が戻ってしまうため)。
   同じ装備は1つのスロットにしか付かない (全部の船で)。付いていた装備は予備に戻る。slot を省くと空いている受け口へ。eq を省くと自機 */
function canEquip(key, slot){ const e = EQUIPS[key]; return !!e && !!state.owned[key] && !!SLOTS[slot] && e.slot === slotType(slot); }
function equipItem(key, slot, eq){
  eq = eq || state.equip;
  slot = slot || slotFor(key, eq);
  if (!canEquip(key, slot)) return false;
  for (const m of shipEquipMaps()) for (const s in m) if (m[s] === key) m[s] = "";
  eq[slot] = key;
  return true;
}
function unequipSlot(slot, eq){
  eq = eq || state.equip;
  if (!eq[slot]) return false;
  eq[slot] = "";
  return true;
}
// 装備の組み合わせの「掘る力」(毎秒の威力の合計。整数)
function digPower(equip){
  let p = 0;
  for (const s of SLOT_KEYS){ const e = EQUIPS[equip[s]]; if (e) p += weaponDps(e); }
  return p;
}
// 付けていない (予備の) 装備のキー。equip = 見ている船の装備 (ドラッグ中の見本でもよい)、cur = 見ている船のもとの装備 (省くと equip)
// ほかの船 (cur 以外) に付いている装備は予備に出ない
const spareEquips = (equip, cur) => {
  equip = equip || state.equip;
  cur = cur || equip;
  const a = Object.values(equip), b = [];
  for (const m of shipEquipMaps()) if (m !== cur) for (const s in m) if (m[s]) b.push(m[s]);
  return Object.keys(EQUIPS).filter(k => state.owned[k] && !a.includes(k) && !b.includes(k));
};

/* ---------- 制作と強化: 素材を払う (宇宙基地に入港している間だけ) ---------- */
// 費用の表の m を持っている数 (FRAG_KEY はフラグメント、ほかは倉庫の素材)
const costHave = m => m === FRAG_KEY ? state.frag : (state.mats[m] || 0);
const hasMats = cost => { for (const m in cost) if (costHave(m) < cost[m]) return false; return true; };
const payMats = cost => { for (const m in cost){ if (m === FRAG_KEY) state.frag -= cost[m]; else state.mats[m] -= cost[m]; } };

// 素材が足りているか (基地の外でも見る: 右パネルの「作れる」の印)
function canCraft(key){
  const e = EQUIPS[key];
  return !!e && !!e.cost && !state.owned[key] && hasMats(e.cost);
}
// 作ったら、そのスロットが空いていればすぐ付ける
function craftItem(key){
  if (!atBase() || !canCraft(key)) return false;
  const e = EQUIPS[key];
  payMats(e.cost);
  state.owned[key] = true;
  state.wlv[key] = 1;
  if (slotsOfType(e.slot).some(s => !state.equip[s])) equipItem(key);   // 空いている受け口があれば
  return true;
}
// 次の段への強化に使う素材 (持っていない・いちばん上の段なら null)
function upCost(key){
  const e = EQUIPS[key];
  if (!e || !state.owned[key]) return null;
  const lv = weaponLv(e);
  return lv < weaponMaxLv(e) ? e.up[lv - 1] : null;
}
const canUpgrade = key => { const c = upCost(key); return !!c && hasMats(c); };
function upgradeItem(key){
  if (!atBase() || !canUpgrade(key)) return false;
  payMats(upCost(key));
  state.wlv[key] = weaponLv(EQUIPS[key]) + 1;
  return true;
}
