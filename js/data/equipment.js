"use strict";
/* =========================================================
   data/equipment.js - 装備 (メインウェポン / サブウェポン / ボット / ボム) と、制作・付け替え

   装備は自機のスロットに付ける。スロットの種類 (type) が装備の種類 (右パネルの枠) を決める:
     nose = メインウェポン (機首)       スターター・ドリル / 水鉄砲 (飛び道具) / フロストレイ (光線) / 導線ドリル (鉱脈に電気) / プリズム砲 (跳ね返る光線)
     wing = サブウェポン   (両翼)       リーフブレード / サンドガン (飛び道具) / コーラルブーメラン / スノーボール (投げる) / 岩盤ハンマー (まわりを回る)。左右の翼に1組で付く
     bomb = ボム           (エンジンの間) 土爆弾 / マッシュルームボム (毒) / フルーツボム (種) / 苔の灯 (耐久が戻る灯)。機体の後ろ (2つのエンジンの間) の台から、定期的にボムを後ろへまく
     bot  = ボット         (随伴 × 3)   クラウドボット / フラワーボット (回収) / ワームボット (もぐる)。機体には付かず、自機のまわりを飛び回る。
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
          どれも 1 つの素材だけで強くする (下の rampCost。ドリル = 砂利 / ブレード = 葉 / ボット = 雲 / ボム = 土 /
          水鉄砲 = 水 / サンドガン = 砂 / マッシュルームボム = キノコ … 導線ドリル = 銅鉱石 / プリズム砲 = 水晶 / 苔の灯 = 苔石 / 岩盤ハンマー = 岩盤)
     飛び道具 (shot がある装備: 水鉄砲・サンドガン) は game/gun.js。muzzles = 銃口 [前, 横] (ワールド単位。機体の中心から)、
          count = 1 度に 1 つの銃口から撃つ数。前の shot.range 以内にブロック (か大水晶) があるときだけ撃つ
   制作と強化は宇宙基地に入港している間だけ (game/base.js の atBase)

   覚醒: 強化の段が AWAKE_EVERY (10) の倍数に届くごとに覚醒が 1 つ上がり、その装備に新しい効果が付く (ユーザーの指示)
     awake: { name: 効果の名前, key: 強くなる性能のキー, per: 覚醒 1 つで増える量, unit?: 単位, pct?: もとの何 % で見せる,
              key2?, per2?, unit2?, pct2?: 2 つ目の性能 (いっしょに強くなる。マッシュルームボムの 毒・範囲) }
     性能は weaponStat(e, キー) で読む (覚醒の分が足される)。右パネルの強化のカードに覚醒メーター (ui/panel.js)
       ドリル = 攻撃速度 (hz) / ブレード = 刃の大きさ (radius) と攻撃速度 (hz) / ボット = 雷の本数 (bolts) / ボム = 1 度にまくボムの数 (count)
       フロストレイ = 貫通 (pierce) / コーラルブーメラン = 大きさと射程 (radius・reach) / スノーボール = 大きさと時間 (radius・roll) / ワームボット = 体の節 (segs) / フルーツボム = 種 (seeds)
       水鉄砲・サンドガン = 発射数 (count) / マッシュルームボム = 毒 (poison) と範囲 (radius) / フラワーボット = 回収範囲 (grabMul)
       導線ドリル = 電気が走る数 (volt) / プリズム砲 = 反射 (bounce) / 苔の灯 = 胞子の数 (spread) / 岩盤ハンマー = 回る輪と大きさ (orbit・radius)
     覚醒する段の強化は、素材ではなくフラグメントだけで払う (AWAKE_FRAG。ユーザーの指示)。
     強化・覚醒・制作に掘り進みの条件は無い (ユーザーの指示: 地表の制限・強化画面の地表の概念を完全廃止。素材とフラグメントがあればいつでも)

   回収の装備 (grab がある装備: フラワーボット。ユーザーの指示): 攻撃はしない (dmg も hz も無い)。
     grab: 強化の段ごとの回収範囲の表 (ワールド単位。dmg の代わりに段の数を決める)。持ち主からこの距離までの落とし物へ、ボットが自分で取りに行く
     suck: ボットのまわりの吸い寄せる範囲 (ワールド単位)。覚醒で grabMul (%) が上がり、どちらも × grabMul ÷ 100 (grabRange / grabSuck)

   スロットの x, y は機体アートの座標 (+x が機首。js/svg/ship.js の機体と同じ座標系)。
   ========================================================= */

/* name: 種類の名前 (右パネルの枠・装備モーダルの受け口) / part: 付く場所 / x, y: 取り付け点 (scale: 機体の絵に重ねるときの大きさ)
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

/* pop: 与ダメージの数字の色 [上, 下, 縁] (render/dmg-pop.js)。種類は 32 まで。装備に popKind があれば、種類 (kind) の代わりにその色 */
const EQUIP_KINDS = {
  drill: { name: "ドリル",   pop: ["#ffffff", "#ffc061", "#3a1800"] },
  blade: { name: "ブレード", pop: ["#f4ffd6", "#86e35b", "#0b3311"] },
  bot:   { name: "ボット",   pop: ["#ffffff", "#7df9ff", "#05303c"] },   // (フラワーボットも種類はボット。攻撃しないので数字は出ない)
  bomb:  { name: "ボム",     pop: ["#fff1dc", "#d39a5c", "#2a1606"] },
  water: { name: "水鉄砲",   pop: ["#ffffff", "#5fb4ff", "#06264a"] },
  sand:  { name: "サンドガン", pop: ["#fff8dc", "#e8c66a", "#3a2a08"] },
  poison: { name: "毒",      pop: ["#f6ffd2", "#c4f03c", "#25340a"] },   // マッシュルームボムの毒の数字 (装備の種類ではなく、数字の色だけ)
  ice:   { name: "フロストレイ", pop: ["#ffffff", "#8fe6ff", "#07324a"] },
  coral: { name: "コーラルブーメラン", pop: ["#fff1ec", "#ff8f86", "#4a0d18"] },
  snow:  { name: "スノーボール", pop: ["#ffffff", "#c3d8f2", "#1f3350"] },
  worm:  { name: "ワームボット", pop: ["#fff0e2", "#f0a884", "#3a1a0c"] },   // (数字の色だけ。装備の種類はボット)
  fruit: { name: "フルーツボムの種", pop: ["#fff6d8", "#ff6d78", "#4a0712"] },   // (数字の色だけ)
  // 掘り進んだ先の素材の武器 (ユーザーの指示: 銅・水晶・苔石・岩盤)
  copper: { name: "導線ドリル", pop: ["#fff4e2", "#ffa65a", "#3d1606"] },
  prism:  { name: "プリズム砲", pop: ["#ffffff", "#e6a8ff", "#2a0d4a"] },
  moss:   { name: "苔の灯", pop: ["#f2ffe2", "#8fe07a", "#0f2e0a"] },
  hammer: { name: "岩盤ハンマー", pop: ["#f1ecff", "#a99cc8", "#1c1530"] },
  // 深い層の装備 (ユーザーの指示: 浅い層を突破したあとの新装備。各枠 2 つ)
  pile:   { name: "パイルバンカー", pop: ["#ffffff", "#b9c6d2", "#1b2530"] },
  magma:  { name: "溶岩砲", pop: ["#fff2d0", "#ff7a2a", "#3e0c02"] },
  flame:  { name: "火炎放射器", pop: ["#fff8d8", "#ffb43a", "#4a1802"] },
  saw:    { name: "チェーンソー", pop: ["#f4f6f8", "#d8dee4", "#2a2f36"] },
  turret: { name: "砲台ボット", pop: ["#fffbe6", "#e8d27a", "#2e2604"] },
  bell:   { name: "土鈴ボット", pop: ["#fff0e6", "#e0a070", "#3a1a08"] },
  blast:  { name: "連続発破", pop: ["#fff4f0", "#ff6a5a", "#40080a"] },
  auger:  { name: "ドリル爆弾", pop: ["#f8fff0", "#a8d468", "#1e3008"] },
  // ネオンの星の装備 (ユーザーの指示: ネオンの星の武器の開発。印は neon: 1)
  glass:  { name: "ステンドグラス砲", pop: ["#ffffff", "#5fe0d0", "#0a3a36"] },
  tick:   { name: "時限砲", pop: ["#fff6e0", "#ffb347", "#3e2206"] },
  horn:   { name: "霧笛砲", pop: ["#f0fffa", "#8ff0dc", "#0c3a34"] },
  gas:    { name: "ガス爆弾", pop: ["#f8ffd8", "#b8e04a", "#2a3a06"] },
  owl:    { name: "からくり梟", pop: ["#fff8e8", "#e8c070", "#3a2408"] },
  rust:   { name: "錆の瓶", pop: ["#fff0e0", "#d8743a", "#3a1404"] },
  hook:   { name: "鎖の鉤", pop: ["#eef2f8", "#8a98b0", "#141a24"] },
  gear:   { name: "歯車ボット", pop: ["#fff4d8", "#d8a440", "#2a1a04"] },
};
// (数字の色は 32 種まで: render/dmg-pop.js の POP_STYLES と札の数 POP_SLOTS。蒸気ドリルの数字はドリルの色)

/* 強化の費用は「1 つの装備に 1 つの素材」(ユーザーの指示。たまに 2 つ)。どれも宇宙基地のまわりの地表ですぐ手に入る素材で、
   そのかわり段が上がるほど多く要る。掘り進んだ先の硬い素材 (石・鉱石・水晶・岩盤 …) の使い道は、あとで決める (いまはどこにも使わない)
     ドリル = 砂利 / ブレード = 葉 / ボット = 雲 (フラワーボット = 花) / ボム = 土 / 船体 = 土・粘土 / 積載量 = 木材 / 修復ドック = 草
   星にある量は増えないので、合計は星にある量の 75% 以内 (ユーザーの指示で、武器の強化の素材を 1.5〜2 倍に増やした) (check.js の「10. バランス」)。
   rampCost(段の数, { 素材: [最初の段の数, 最後の段の数] }) = 段ごとに同じ割合で増える費用の表 (整数)
   ユーザーの指示で足した武器 (水鉄砲 = 水 / サンドガン = 砂 / マッシュルームボム = キノコ) も地表の素材 1 つで強くする

   **少しずつ強くなる** (ユーザーの声「クラウドボットが強化しやすすぎ・ドリルが強化しづらい・レベルアップが連続しすぎてインフレ」で作り直した):
     - 地表にしか無い素材 (雲・葉・氷 …) の武器は、最初の段から 1〜2 回の出撃の分ほどかかり、最後の段でも 3 倍ほどのなだらかな表にする
       (前は最初の段が安すぎて、1 回の出撃で 5〜10 段まとめて上がった)。地表の素材は地表を掘る間に全部集まるので、
       その先の伸びは覚醒のフラグメント (AWAKE_FRAG) が決める
     - 制作は 1 つずつ (ユーザーの声「連続して超強化はしづらく」): 雲 → 葉 → 水 → 土 → 砂・キノコ → 花 → 地表の素材の武器 (氷・珊瑚・雪・腐葉土・果実)。
       地表の素材の武器は、その素材を星の 3 割ほど集めてから作れる (そのぶん強化の表は小さい)
     - 地中にも多い素材 (砂利・土・水) は深く掘るほど集まるので、段ごとに大きく増える表 (はじめは安い)。ドリルは
       最初の段がいちばん安い主役の武器 (草の中の砂利の溜まり: data/planet.js の PEBBLE)
     - ボットは耐久を使わずに勝手に掘るので、最初の段から高め (クラウドボットの制作も雲 60)
     check.js の「10. バランス」が、1 時間に上がる段・ドリルが遅れないか・自機のレベルの上がり方を見る */
function rampCost(n, spec){
  const list = [];
  for (let i = 0; i < n; i++){
    const c = {};
    for (const m in spec){ const [a, z] = spec[m]; c[m] = Math.max(1, Math.round(a * Math.pow(z / a, n > 1 ? i / (n - 1) : 0))); }
    list.push(c);
  }
  return list;
}
// 威力の表: Lv1 = a から Lv100 = z まで、段ごとに同じだけ (整数に丸める。1 段で 1 以上上がるように z − a ≥ 99)
const lvTable = (a, z) => Array.from({ length: 100 }, (_, i) => Math.round(a + (z - a) * i / 99));
// 化石ボットの段の表 (FOS_LV 段): Lv1 = a から Lv30 = z まで、段ごとに同じだけ。dec = 小数の桁 (省くと整数)
const FOS_LV = 30;
const fosTable = (a, z, dec) => { const p = Math.pow(10, dec || 0); return Array.from({ length: FOS_LV }, (_, i) => Math.round((a + (z - a) * i / (FOS_LV - 1)) * p) / p); };

const EQUIPS = {
  /* ドリル: 飛び道具ではなく、機首の先で触れたブロックを削る
     reach: 機体の中心から削る円の中心まで / radius: 削る円の半径 (ワールド単位)
     Lv100 まで (ユーザーの指示)。威力 = 段 (1 ずつ上がる)。強化は砂利だけ (ユーザーの指示) */
  drill_starter: {
    slot: "nose", kind: "drill", art: "equip/drill_starter",
    name: "スターター・ドリル",
    desc: "機首に付けた採掘用のドリル。先端が触れたブロックを削り取る。",
    dmg: lvTable(1, 100),
    hz: 4, reach: 22, radius: 9,   // はじめは遅い (ユーザーの指示: 速すぎて水鉄砲より強かった)
    awake: { name: "攻撃速度", key: "hz", per: 1, unit: "/秒" },   // 覚醒ごとに 1 秒に当てる回数 +1 (Lv100 で 14)
    up: rampCost(99, { gravel: [4, 590] }),   // 砂利だけ (覚醒の段はフラグメント)。はじめは安く、深い所で砂利が集まるほど高く (深い層の装備を足したとき最後の段を 640 → 590)
  },
  /* ブレード: 両翼の刃。刃が触れたブロックを切る
     at: [前, 横] 刃の当たりの円の中心 = 回る葉の軸 (ワールド単位。横は左右対称) / radius: その半径 (葉が回って届く範囲) */
  blade_leaf: {
    slot: "wing", kind: "blade", art: "equip/blade_leaf", icon: "equip/blade_leaf_one",
    name: "リーフブレード",
    desc: "葉を研いで作った刃を両翼に付ける。翼の先が触れたブロックを切る。",
    dmg: lvTable(1, 100), hz: 2, at: [4.7, 11], radius: 6,   // はじめはとても遅い (ユーザーの指示: 強すぎた)。覚醒でだんだん速くなる
    awake: { name: "刃・速さ", key: "radius", per: 1, pct: true, key2: "hz", per2: 0.5, unit2: "/秒" },   // 覚醒ごとに刃の円の半径 +1 (絵も大きくなる。覚醒 10 で 267%) と 1 秒に切る回数 +0.5 (2 → 7)
    cost: { leaves: 250 },   // (制作は 1 つずつ: 雲 → 葉 → 水 → 土 → 砂・キノコ → 花 → 地表の素材の武器)
    up: rampCost(99, { leaves: [44, 132] }),   // 葉だけ (なだらかに)
  },
  /* ボット: 自機のまわりを飛び回り、近くのブロックを自分で選んで壊す (歯が立たない硬いブロックは狙わない)
     range: 自機からこの距離までのブロックを狙う / speed: 飛ぶ速さ (ワールド単位 / 秒)
     覚醒すると、ふだんの雷とは別に boltCd 秒ごとに大きな雷を bolts 本 (覚醒ごとに +1) 落とす (game/bot.js の botThunder)
       威力 × boltMul を、当たった所の半径 boltR に1回 (まわりのブロックも巻き込む)。ボットなので耐久は使わない */
  bot_cloud: {
    slot: "bot", kind: "bot", art: "equip/bot_cloud",
    name: "クラウドボット",
    desc: "雲から作った小さなボット。自機のまわりを飛び回り、近くのブロックに雷を落とす。",
    dmg: lvTable(1, 100), hz: 4, range: 120, speed: 260,
    bolts: 0, boltCd: 2, boltMul: 2, boltR: 14,
    // 覚醒で雷が 1 本ずつ増えるのは 3 本まで (max。ユーザーの声「雷の本数が強すぎる」)。そのあとは雷が少しずつ大きくなる (boltR)
    awake: { name: "雷", key: "bolts", per: 1, max: 3, unit: "本", key2: "boltR", per2: 0.6, pct2: true },
    cost: { cloud: 60 },   // (ユーザーの声「強化しやすすぎ」: 30 → 60)
    up: rampCost(99, { cloud: [25, 76] }),   // 雲だけ (最初の段から高め・なだらかに。前は 6 → 173 で、はじめの段が安すぎた)
  },
  /* ボム: 1秒に hz 個、機体の背中から後ろへボムをまく。ボムは惑星の中心へ落ち、ブロックに当たると止まり、
     止まってすぐ爆発して (空中では爆発しない)、半径 radius に触れたブロック全部に威力を1回当てる (game/bomb.js)
     強化の段は 4 つの武器とも Lv100 まで (ユーザーの指示。Lv10 ごとに覚醒)。制作も強化も土だけ (もとは泥爆弾。ユーザーの指示で土爆弾に)
     range = 届く距離 (投げてから飛んだ長さ。ユーザーの指示: 無制限だと強すぎる)。それまでにブロックに当たらなければ、爆発せずに消える
     ブロックに当てた爆発は「掘っている」に数える (耐久の減る速さは変わらない)。宇宙基地の中ではまかない。台は機体の後ろ、2つのエンジンの間 */
  bomb_soil: {
    slot: "bomb", kind: "bomb", art: "equip/bomb_soil",
    name: "土爆弾",
    desc: "土を丸めて固めた小さな爆弾。エンジンの間の台から定期的に後ろへまき、落ちた所のブロックを吹き飛ばす。",
    dmg: [1, 2, 4, 5, 7, 8, 10, 11, 13, 15, 17, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 49, 51, 53, 55, 57, 60, 62, 64, 66, 69, 71, 73, 76, 78, 80, 83, 85, 88, 90, 92, 95, 97, 100, 102, 105, 107, 110, 112, 115, 117, 120, 123, 125, 128, 130, 133, 136, 138, 141, 144, 146, 149, 152, 154, 157, 160, 163, 165, 168, 171, 174, 176, 179, 182, 185, 188, 191, 193, 196, 199, 202, 205, 208, 211, 214, 216, 219, 222, 225, 228, 231, 234, 237, 240], hz: 1, radius: 18, throwV: 90, range: 420,   // 420 = 17.5 ブロック
    count: 1, awake: { name: "ボムの数", key: "count", per: 1, unit: "個" },   // 覚醒ごとに 1 度にまく数 +1
    cost: { soil: 50 },
    up: rampCost(99, { soil: [10, 490] }),   // 土だけ (土は深い所に多いので、段ごとに大きく増える。深い層の装備を足したとき最後の段を 520 → 490)
  },

  /* ---------- ユーザーの指示で足した武器 (飛び道具 2 つと、毒のボム) ---------- */
  /* 水鉄砲 (メインウェポン): 機首の水のタンクから、前へ水の弾を撃つ (game/gun.js)。前の range 以内にブロックがあるときだけ撃つ
     弾は1つのブロックに当たって消え、max(1, 威力 − 装甲) を1回。射程が長く (360 = 15 ブロック)、1 度に 2 発 (ユーザーの指示: 強力に)
     覚醒すると 1 度に撃つ数 (count) が 2 つ増え、扇に広がる (覚醒 10 で 22 発)。強化は水だけ */
  gun_water: {
    slot: "nose", kind: "water", art: "equip/gun_water",
    name: "水鉄砲",
    desc: "水を詰めたタンクから、機首の先へ水の弾を撃ち出す。少し離れたブロックにも届く。",
    dmg: lvTable(1, 100), hz: 5, count: 2,
    shot: { speed: 620, range: 360, r: 3, spread: 0.045, jit: 0.015, snd: "gun/water" },   // 速さ・届く距離 (銃口から)・弾の半径・扇の 1 発ごとの角度 (rad)・ぶれ
    muzzles: [[27, 0]],
    awake: { name: "発射数", key: "count", per: 2, unit: "発" },
    cost: { water: 120 },
    up: rampCost(99, { water: [23, 208] }),   // 水だけ (深い層の装備を足したとき最後の段を 226 → 208)
  },
  /* サンドガン (サブウェポン): 両翼の筒から、前へ砂の弾を撃つ (左右で 1 組)。前の range 以内にブロックがあるときだけ撃つ
     弾は当たるとはじけ、半径 shot.r に触れたブロック全部に当たる。同じ段ならリーフブレードより強い (ユーザーの指示。check.js が見る)
     覚醒すると 1 つの筒から 1 度に撃つ数 (count) が 1 つ増える。強化は砂だけ */
  gun_sand: {
    slot: "wing", kind: "sand", art: "equip/gun_sand", icon: "equip/gun_sand_one",
    name: "サンドガン",
    desc: "砂を固めた弾を、両翼の筒から前へ撃つ。",
    dmg: lvTable(2, 130), hz: 4, count: 1,
    shot: { speed: 480, range: 105, r: 6, spread: 0.06, jit: 0.035, snd: "gun/sand" },
    muzzles: [[8.5, -11], [8.5, 11]],   // 上の翼 / 下の翼 (横は機体アートの y と同じ向き)
    awake: { name: "発射数", key: "count", per: 1, unit: "発" },
    cost: { sand: 150 },
    up: rampCost(99, { sand: [10, 59] }),   // 砂だけ (海の下の石の層の砂の溜まりで増やした)
  },
  /* マッシュルームボム (ボム): 土爆弾と同じようにまき (game/bomb.js)、その場に毒の胞子の雲を残す。
     雲は poisonSec 秒のあいだ、1 秒に poisonHz 回、半径 radius に触れたブロック全部に 毒の威力 = max(1, 威力 × poison ÷ 100) を当てる。
     **毒は装甲を無視する** (ユーザーの指示: 弱すぎた。硬いブロックにも効くのが持ち味)
     覚醒すると 毒 (poison %) と範囲 (radius。爆発と雲の両方) が上がる。強化はキノコだけ */
  bomb_mushroom: {
    slot: "bomb", kind: "bomb", art: "equip/bomb_mushroom",
    name: "マッシュルームボム",
    desc: "光るキノコを丸めたボム。爆発のあと、しばらく毒の胞子がただよい、まわりのブロックをむしばむ。",
    dmg: lvTable(1, 180), hz: 1, radius: 24, throwV: 90, range: 540, count: 1,
    poison: 40, poisonSec: 4, poisonHz: 2,
    awake: { name: "毒・範囲", key: "poison", per: 8, unit: "%", key2: "radius", per2: 2.4, pct2: true },   // 覚醒 10 で 毒 120%・範囲 200%
    cost: { mushroom: 130 },
    up: rampCost(99, { mushroom: [7, 27] }),   // キノコだけ (湿原のキノコを大きく・浅い洞窟の壁のキノコで増やした)
  },
  /* フラワーボット (ボット): 攻撃はしない。持ち主から grabRange(e) 以内に散らばった落とし物へ自分で飛んで行き、
     まわり grabSuck(e) を吸い込んで、持ち主の船へ送り届ける (ユーザーの指示。game/bot.js の flowerStep・game/drops.js の拾う者)
     強化で回収範囲が少しずつ (grab の表)、覚醒で回収範囲と吸い込む範囲が大きく (grabMul +10%。覚醒 10 で 200%) 広がる。制作は花、強化は花と水 */
  bot_flower: {
    slot: "bot", kind: "bot", art: "equip/bot_flower",
    name: "フラワーボット",
    desc: "花びらで作った小さなボット。遠くに散らばった素材まで飛んで行って吸い込み、自機へ送り届ける。",
    grab: lvTable(480, 960), suck: 36, grabMul: 100, speed: 560,   // (回収範囲はユーザーの指示で 2 倍に: 240〜480 → 480〜960。遠くまで行くので少し速く)
    awake: { name: "回収範囲", key: "grabMul", per: 10, unit: "%" },   // 覚醒 10 で 200% (Lv100 で 1,920 = 80 ブロック・吸い込む範囲 72)
    cost: { flower: 200 },
    up: rampCost(99, { flower: [2, 7], water: [14, 41] }),   // 花と水 (花に水をやる。花は星に少ないので、水で量を出す)
  },

  /* ---------- 使い道の無かった地表の素材 (氷・珊瑚・雪・腐葉土・果実) の武器 (ユーザーの指示) ----------
     **強さは素材の硬さ (HP) の順** (ユーザーの指示): 果実 15 < 雪 15 < 腐葉土 25 < 珊瑚 60 < 氷 80 (どの段でも。check.js が見る)
     **効果は全部ちがう** (ユーザーの指示): 種が飛び散る / 転がって大きくなり砕ける / もぐって体じゅうでかじる / 往復して帰りは 2 倍 / 貫いて凍らせる (凍ると 1.5 倍) */
  /* フロストレイ (メインウェポン): 機首の氷の結晶から、まっすぐな冷気の光線を撃つ (game/frost.js の rayFire)。飛ぶ弾は無く、その場で当たる。
     手前から pierce 個のブロックを貫き、当たったブロックを freezeSec 秒凍らせる。**凍ったブロックには、どの武器のダメージも 1.5 倍** (data/planet.js の cellDmg)
     覚醒すると貫く数 (pierce) が 1 つ増える。強化は氷だけ */
  ray_ice: {
    slot: "nose", kind: "ice", art: "equip/ray_ice",
    name: "フロストレイ",
    desc: "氷の結晶に集めた冷気を、まっすぐな光線にして撃つ。ブロックを貫いて凍らせ、凍ったブロックはもろくなる。",
    dmg: lvTable(2, 120), hz: 5, count: 1, pierce: 4, freezeSec: 4,
    shot: { mode: "ray", range: 190, r: 3, snd: "gun/ice" },
    muzzles: [[27, 0]],
    awake: { name: "貫通", key: "pierce", per: 1, unit: "個" },
    cost: { ice: 220 },
    up: rampCost(99, { ice: [2, 4] }),   // 氷だけ (虹晶の雪嶺の氷の柱と凍った湖)
  },
  /* コーラルブーメラン (サブウェポン): 両翼から珊瑚のブーメランを投げる (game/throw.js)。外へふくらみながら reach まで飛び、船へ戻って来る。
     ブロックを突き抜け、飛んでいる間 1 秒に tick 回、半径 radius に触れたブロック全部に当てる (行きと帰りの 2 回通る)。**帰りは威力 backMul 倍**。hits = 1 回投げて当たる数の目安 (掘る力)
     覚醒すると大きさ (radius) と射程 (reach) が上がる。強化は珊瑚だけ */
  boom_coral: {
    slot: "wing", kind: "coral", art: "equip/boom_coral", icon: "equip/boom_coral_one",
    name: "コーラルブーメラン",
    desc: "珊瑚の枝を組んだブーメラン。両翼から弧を描いて飛び、ブロックを突き抜けて戻ってくる。帰りは威力が 2 倍。",
    dmg: lvTable(1, 100), hz: 1, count: 1, radius: 7, reach: 120, backMul: 2,
    shot: { mode: "boom", range: 120, r: 7, tick: 10, hits: 8, snd: "gun/coral" },
    muzzles: [[6, -11], [6, 11]],
    awake: { name: "大きさ・射程", key: "radius", per: 1, pct: true, key2: "reach", per2: 12, pct2: true },   // 覚醒 10 で 大きさ 243%・射程 200%
    cost: { coral: 300 },
    up: rampCost(99, { coral: [2, 7] }),   // 珊瑚だけ (さんごの海)
  },
  /* スノーボール (サブウェポン): 両翼の筒から雪玉を転がす (game/throw.js)。惑星の中心へ落ち、地面の上を進む向きへ転がり続ける。
     1 秒に tick 回、触れているブロック全部に当て、当てるたびに大きくなる (startR → radius)。roll 秒たつと砕け、まわりに威力 × burstMul を 1 回
     覚醒すると大きさの上限 (radius) と転がる時間 (roll) が増える。強化は雪だけ */
  gun_snow: {
    slot: "wing", kind: "snow", art: "equip/gun_snow", icon: "equip/gun_snow_one",
    name: "スノーボール",
    desc: "両翼の筒から雪玉を転がす。ブロックを削りながらどんどん大きくなり、最後に砕け散る。",
    dmg: lvTable(1, 110), hz: 1, count: 1, startR: 4, radius: 10, roll: 2.5, burstMul: 2,
    shot: { mode: "snow", range: 170, r: 5, speed: 230, tick: 4, hits: 4, snd: "gun/snow" },
    muzzles: [[8.5, -11], [8.5, 11]],
    awake: { name: "大きさ・時間", key: "radius", per: 1.2, pct: true, key2: "roll", per2: 0.15, unit2: "秒" },   // 覚醒 10 で 大きさ 220%・4 秒
    cost: { snow: 260 },
    up: rampCost(99, { snow: [2, 4] }),   // 雪だけ (虹晶の雪嶺)
  },
  /* ワームボット (ボット): 土にもぐる小さなミミズ (game/worm.js)。持ち主から range 以内のブロックへ、体をくねらせて突っ込み、ブロックの中を掘り進む。
     頭と体の節が、それぞれ下にあるブロックに 1 秒に hz 回かみつく (節が多いほど、いっぺんにたくさん掘る)。ボットなので耐久は使わない
     覚醒すると節 (segs) が 1 つ増え、体が長くなる。強化は腐葉土だけ */
  bot_worm: {
    slot: "bot", kind: "bot", popKind: "worm", art: "equip/bot_worm",
    name: "ワームボット",
    desc: "腐葉土で育った、機械のミミズ。ブロックの中へもぐり込み、体じゅうでかじって進む。",
    dmg: lvTable(1, 100), hz: 4, range: 300, speed: 220, worm: true, segs: 4,   // (探す範囲はユーザーの指示で 2 倍に: 150 → 300。遠くまで行くので少し速く)
    awake: { name: "体の節", key: "segs", per: 1, unit: "節" },
    cost: { humus: 240 },
    up: rampCost(99, { humus: [2, 4] }),   // 腐葉土だけ (世界樹の森と湿原)
  },
  /* フルーツボム (ボム): 土爆弾と同じようにまき (game/bomb.js)、はじけると種が seeds 個、外へ飛び散る。
     種は跳ねるように落ちてブロックに当たり、半径 seedR に 威力 × seedPct ÷ 100 (1 以上) を 1 回当ててはじける。覚醒すると種が 1 つ増える。強化は果実だけ */
  bomb_fruit: {
    slot: "bomb", kind: "bomb", art: "equip/bomb_fruit",
    name: "フルーツボム",
    desc: "熟した果実のボム。はじけると種が飛び散り、種もつぎつぎにはじける。",
    dmg: lvTable(1, 170), hz: 1, radius: 16, throwV: 90, range: 440, count: 1,
    seeds: 3, seedR: 11, seedPct: 60, seedRange: 190,
    awake: { name: "種", key: "seeds", per: 1, unit: "個" },   // 覚醒 10 で 13 個
    cost: { fruit: 270 },
    up: rampCost(99, { fruit: [2, 4] }),   // 果実だけ (世界樹の森と遺跡の林の木の茂み・実のなる茂み・浜のヤシ)
  },

  /* ---------- 化石ボット (ユーザーの指示: 化石を十分集めると、古代の生き物がボットとしてよみがえる。見た目にこだわり、ボットごとにユニークな機能) ----------
     図鑑 (data/fossil.js の FOSSILS) でその種類の部位を 4 つそろえると、化石で復元 (= 制作) できる (canCraft)。強化は化石だけで FOS_LV (30) 段。
     fossil = 図鑑の種類。pow = 段ごとのいちばん大事な性能 (stat の名前・unit の単位で右パネルに出す)。fxDmg = 進化の追加効果の威力の表。
     攻撃する化石ボット (三葉虫・ティラノ) は pow を持たず、段ごとの威力 dmg (右パネルは「威力」)。進化の追加効果の威力も dmg。
     **進化** (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も): Lv10・20・30 が進化 (武器の覚醒と同じしくみ。tiers = [1, 2, 3] で
     進化するたびに見た目の段が 1 つ上がる)。進化する段の強化はフラグメントだけ (FOS_EVO_FRAG)。
     進化ごとに awake の性能が上がり、段ごとのユニークな追加効果 (AWK) が付く。
     ボットなので耐久は使わない。動きと追加効果は game/fossil-bot.js、絵は svg/fossil.js・svg/awake-fossil.js。太古の目覚めで性能が FOS_WAKE_MUL 倍 (fosPow・fosFx) */
  /* 三葉虫: 層削ぎ (ユーザーの指示: ソナーは弱すぎた → 強い別の働きに)。持ち主のまわり range の壁 (むき出しのブロック) のうち、
     面にそって長く並んでいる所に取り付き、1 秒に hz 回、その面にそって並ぶ line 個のブロックをまとめて削る (装甲・地圧はブロックごとに引く)。
     壁を溝のように削り広げるので、地層を掘りつくすのが速い (ティラノは 1 点を装甲ごと・三葉虫は面を広く) */
  bot_trilo: {
    slot: "bot", kind: "bot", art: "equip/bot_trilo", fossil: "trilo",
    name: "三葉虫",
    desc: "よみがえった三葉虫。岩の面に取り付いて、壁を一列まとめて削り取る。",
    dmg: fosTable(26, 200), hz: 2.2, range: 240, speed: 340, line: 4, stat: "削る力", anc: fosTable(8, 37),
    awake: { name: "一度に削る", key: "line", per: 2, unit: "個" },   // 進化 3 で 10 個 (太古の目覚めで威力が 1.5 倍)
    cost: { fossil: 25 },
    up: rampCost(FOS_LV - 1, { fossil: [2, 9] }),
  },
  /* アンモナイト: 水を飲む。持ち主から range 以内の水のブロックへ泳いで行き、1 秒に pow 個飲みほす (水の素材になって飛び散る)。
     主な攻撃 = 噴流 (ユーザーの指示: 攻撃方法を持たなかった): 飲む水が無い間は、持ち主のまわりのむき出しのブロックへ 1 秒に jetHz 回、
     水の槍を撃ち込む。槍は当たったブロックから奥へ jet 個を貫き、それぞれに 威力 (fxDmg) × jetMul % (1 以上)。
     飲んだ水は殻に tank 個まで溜まり、溜めた水があるうちは 1 発ごとに 1 つ使って威力 × wetMul % (飲むほど強く撃てる) */
  bot_ammo: {
    slot: "bot", kind: "bot", art: "equip/bot_ammo", fossil: "ammo",
    name: "アンモナイト",
    desc: "よみがえったアンモナイト。水を飲みほし、殻に溜めた水を槍のように撃ち出して壁を貫く。",
    pow: fosTable(1.5, 10, 1), stat: "水を飲む", unit: "/秒", fxDmg: fosTable(34, 280), range: 230, speed: 270, anc: fosTable(8, 37),
    jetHz: 1.2, jet: 3, jetMul: 80, wetMul: 200, tank: 12,
    awake: { name: "泳ぐ範囲", key: "range", per: 70, pct: true },   // 進化 3 で 191%
    cost: { fossil: 25 },
    up: rampCost(FOS_LV - 1, { fossil: [2, 9] }),
  },
  /* 翼竜: 運び屋。持ち主の積み荷が take 割を超えると、pow 個をつかんでいちばん近い港 (宇宙基地か増設基地) へ運び、戻ってくる。
     主な攻撃 = 石落とし (ユーザーの指示: 攻撃方法を持たなかった): 運んでいない間は、持ち主から dropRange 以内のむき出しのブロックへ
     1 秒に dropHz 回、空から石を投げ落とす。石は星の中心へ引かれて落ち、dropPierce 個に 威力 (fxDmg) × dropMul % を当て、
     最後に半径 dropR で 威力 × dropEnd % にはじける */
  bot_ptera: {
    slot: "bot", kind: "bot", art: "equip/bot_ptera", fossil: "ptera",
    name: "翼竜",
    desc: "よみがえった翼竜。空から石を落として岩を砕き、積み荷をつかんで基地へ運ぶ。",
    pow: fosTable(14, 160), stat: "1 回で運ぶ", unit: "個", fxDmg: fosTable(42, 320), take: 0.3, speed: 1150, anc: fosTable(8, 37),
    dropHz: 0.9, dropRange: 210, dropPierce: 2, dropMul: 100, dropR: 12, dropEnd: 60,
    awake: { name: "飛ぶ速さ", key: "speed", per: 300, pct: true },   // 進化 3 で 175%
    cost: { fossil: 35 },
    up: rampCost(FOS_LV - 1, { fossil: [2, 9] }),
  },
  // ティラノ: 大あご。range 以内のいちばんめずらしいブロックへ突進し、半径 biteR を 1 秒に hz 回かみ砕く (装甲を無視する。地圧は無視できない)
  bot_rex: {
    slot: "bot", kind: "bot", art: "equip/bot_rex", fossil: "rex",
    name: "ティラノ",
    desc: "よみがえったティラノ。めずらしい鉱石めがけて突進し、硬い装甲ごとかみ砕く。",
    dmg: fosTable(46, 260), hz: 0.9, range: 200, speed: 280, biteR: 22, stat: "かむ力", anc: fosTable(8, 37),
    awake: { name: "あごの大きさ", key: "biteR", per: 6, pct: true },   // 進化 3 で 182%
    cost: { fossil: 40 },
    up: rampCost(FOS_LV - 1, { fossil: [2, 9] }),
  },

  /* ---------- 掘り進んだ先の素材の武器 (ユーザーの指示: 使い道の無かった 銅鉱石・水晶・苔石・岩盤) ----------
     どれも地中の深い所 (おもに地底) の素材で作る。はじまりの星の終わりに作り、次の星で本領を発揮する武器 (ユーザーの指示)
     効果は全部ちがう: 鉱脈に電気が走る / 壁で跳ね返る光線 / 苔の灯で耐久が回復する / 機体のまわりを回るハンマー */
  /* 導線ドリル (メインウェポン。銅): スターター・ドリルと同じように機首で削り (kind drill: game/drill.js)、voltEvery 回当てるごとに
     削っているブロックから **同じ素材のつながったブロック** へ電気が走り、volt 個まで 威力 × voltPct % を 1 回ずつ当てる (game/volt.js)。
     鉱脈の端をたたくと、鉱脈がまとめてはじける。覚醒で電気が走る数 (volt) が増える。強化は銅鉱石だけ */
  drill_copper: {
    slot: "nose", kind: "drill", popKind: "copper", art: "equip/drill_copper",
    name: "導線ドリル",
    desc: "銅の導線を巻いたドリル。削ったブロックから、つながった同じ素材へ電気が走り、鉱脈ごとはじけ飛ぶ。",
    dmg: lvTable(4, 150), hz: 4, reach: 22, radius: 9,
    volt: 8, voltEvery: 3, voltPct: 60,
    awake: { name: "導線の長さ", key: "volt", per: 4, unit: "個" },   // 覚醒 10 で 48 個
    cost: { copper: 180 },
    up: rampCost(99, { copper: [3, 4] }),   // 銅鉱石だけ (石の層の奥と地底)
  },
  /* プリズム砲 (メインウェポン。水晶): 機首の水晶から光線を count 本 (10 本。ユーザーの指示: 発射本数は 10 本以上) 扇に撃つ。
     光線は最初に当たったブロックで止まらずに **跳ね返り**、bounce 回まで壁から壁へ跳ねて、跳ねるたびに当てる
     (1 本の光線で bounce + 1 個。game/prism.js)。跳ねるごとに虹の 7 色が変わる。覚醒で跳ね返る数 (bounce) が増える。強化は水晶だけ */
  ray_prism: {
    slot: "nose", kind: "prism", art: "equip/ray_prism",
    name: "プリズム砲",
    desc: "水晶のレンズに集めた光を 10 本撃つ。光線は壁で跳ね返り、虹の色を変えながら穴の中を跳ね回る。",
    dmg: lvTable(3, 140), hz: 3, count: 10, bounce: 3,
    shot: { mode: "prism", range: 240, r: 3, spread: 0.07, snd: "gun/prism" },   // spread = 光線 1 本ごとの角度 (rad。10 本で約 36° の扇)   // range = 最初の光線の長さ (跳ねるごとに PRISM_LEG ずつ足す)
    muzzles: [[27, 0]],
    awake: { name: "反射", key: "bounce", per: 1, unit: "回" },   // 覚醒 10 で 13 回
    cost: { crystal: 160 },
    up: rampCost(99, { crystal: [3, 4] }),   // 水晶だけ (地底の水晶)
  },
  /* 苔のボム (ボム。苔石): 土爆弾と同じようにまき (game/bomb.js)、はじけると苔の胞子を spread 個、まわりへ広く振りまく (game/moss.js)。
     胞子はブロックに付くと小さく当てて **苔の灯** (半径 mossR・mossSec 秒) になる。苔の灯の中にいる船は耐久が回復する
     (1 秒に heal × その場所の深さの倍率。深い所ほど早く減る分を、同じだけ打ち消す)。覚醒で胞子の数が増える。強化は苔石だけ */
  bomb_moss: {
    slot: "bomb", kind: "bomb", popKind: "moss", art: "equip/bomb_moss",
    name: "苔の灯",
    desc: "苔石を砕いて丸めたボム。はじけると苔の胞子を広く振りまき、付いた所に光る苔の灯がともる。灯の中では耐久が回復する。",
    dmg: lvTable(2, 150), hz: 1, radius: 20, throwV: 90, range: 480, count: 1,
    spread: 5, sporePct: 50, sporeR: 10, sporeRange: 320, mossR: 46, mossSec: 30, heal: 1.2,
    awake: { name: "胞子の数", key: "spread", per: 1, unit: "個" },   // 覚醒 10 で 15 個
    cost: { moss: 200 },
    up: rampCost(99, { moss: [3, 5] }),   // 苔石だけ (洞窟の壁)
  },
  /* 岩盤ハンマー (サブウェポン。岩盤): 両翼の鎖の先の岩盤のハンマー count 個が、機体のまわり (半径 orbit) を回り続ける (game/hammer.js)。
     ハンマー (半径 radius) に触れたブロックを、1 秒に hz 回たたく (前だけでなく、まわりの全部)。当てると回る速さが落ちて、ずしんと揺れる。
     覚醒で回る輪と、ハンマーが大きくなる。強化は岩盤だけ */
  hammer_bedrock: {
    slot: "wing", kind: "hammer", art: "equip/hammer_bedrock", icon: "equip/hammer_bedrock_one",
    name: "岩盤ハンマー",
    desc: "星核をつつむ岩盤を削り出したハンマー。鎖でつないで機体のまわりを振り回し、触れたブロックをたたき割る。",
    dmg: lvTable(6, 200), hz: 2, count: 2, orbit: 34, radius: 8, spin: 2.6,
    awake: { name: "軌道・大きさ", key: "orbit", per: 2, pct: true, key2: "radius", per2: 0.5, pct2: true },   // 覚醒 10 で 輪 159%・ハンマー 163%
    cost: { bedrock: 400 },
    up: rampCost(99, { bedrock: [5, 11] }),   // 岩盤だけ (星核のまわりの輪)
  },

  /* ---------- 組み合わせの装備 (ユーザーの指示: 既存の素材を複数組み合わせて新装備。地表を削りきったあとの硬い地層のために) ----------
     蒸気ドリル (メインウェポン。水・石炭・石・粘土・木材 = ボイラーの水・燃料・炉・れんが・枠): スターター・ドリルと同じように機首で削り (kind drill: game/drill.js)、
     削り続けると **蒸気の圧** (0〜1) が steamSec 秒で満ち、圧に応じて威力が 最大 press % になる (装甲と地圧を引いたあとに掛ける = 地圧の壁はそのまま: game/steam.js)。
     ブロックを砕いて少し離れても、STEAM_HOLD 秒は圧が残る。削るのをやめると圧は抜ける。硬い地層を削り続けるほど強い
     (地表のやわらかいブロックは 1 回で砕けるので、強みが出るのは地層の下)。覚醒で最大の圧 (press) が上がる。強化は水と砂利 */
  drill_steam: {
    slot: "nose", kind: "drill", art: "equip/drill_steam",
    name: "蒸気ドリル",
    desc: "石炭でわかした蒸気でピストンを打ちこむドリル。削り続けると圧が満ちて、硬い地層ほど深く穿つ。",
    dmg: lvTable(4, 150), hz: 3, reach: 22, radius: 9,
    press: 200, steamSec: 2.5,   // press = 満圧のときの威力 (%)
    awake: { name: "満圧の威力", key: "press", per: 25, unit: "%" },   // 覚醒 10 で 450%
    cost: { water: 150, coal: 40, stone: 60, clay: 40, wood: 30 },
    up: rampCost(99, { water: [2, 6], gravel: [2, 6] }),   // 水と砂利 (どちらも宇宙基地のまわりで集まる)
  },

  /* ---------- 深い層の装備 (ユーザーの指示: 浅い層を突破したあとの新装備を、メイン・サブ・ボット・ボムに 2 つずつ) ----------
     作るのに掘り進みの条件は無い (ユーザーの指示: 強化画面の地表の概念を完全廃止。前は浅い層を 90% 掘るまで作れなかった)。印は delve: 1。
     深い層の硬いブロックのための武器で、効果はほかの武器と重ねない。
     素材は石・鉄・石炭・粘土・土・砂利・水・木材 (地表と浅い層で集まる素材の組み合わせ)。動きは game/delve.js (メインとサブ)・game/delve-bot.js (ボットとボム) */
  /* パイルバンカー (メインウェポン。鉄と石): 機首の杭を火薬で打ちこむ (kind drill の入れ物で、ドリルの代わりに game/delve.js の pileStep)。
     1 秒に hz 回ぶん杭がたまり、先端がブロックに触れていれば 1 発。威力 × pile 倍 (装甲と地圧を引いたあとに掛ける = hitMul) を先端に当て、
     そのまま奥へ depth 個のブロックへ一直線に突き抜ける (奥は × PILE_DEEP)。覚醒で杭の深さが増える。強化は石だけ */
  pile_iron: {
    slot: "nose", kind: "drill", popKind: "pile", art: "equip/pile_iron",
    name: "パイルバンカー",
    desc: "鉄の杭を火薬で打ちこむ機首の武器。ためては撃ち、触れた所から奥へ一直線に杭が突き抜ける。",
    dmg: lvTable(36, 290), hz: 1, reach: 22, radius: 8,
    pile: 4, depth: 2,   // pile = 1 発の倍率 (装甲と地圧を引いたあと) / depth = 奥へ突き抜けるブロックの数
    awake: { name: "杭の深さ", key: "depth", per: 1, unit: "個" },   // 覚醒 10 で 12 個
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { iron: 10, stone: 60, wood: 20 },
    up: rampCost(99, { stone: [2, 6] }),   // 石だけ
  },
  /* 溶岩砲 (メインウェポン。石炭・石・粘土): 溶けた岩の弾を撃つ (飛び道具。shot.mode "magma" は弾の飛び方はふつうと同じ)。
     当たったブロックは焼け続け (1 秒に burnHz 回 × burnSec 秒、威力 × burn %)、焼けたまま砕けると、溶岩が星の中心の側のとなりのブロックへ流れて焼き続ける (drip 回まで)。
     覚醒で溶岩の流れる回数が増える。強化は土だけ */
  gun_magma: {
    slot: "nose", kind: "magma", art: "equip/gun_magma",
    name: "溶岩砲",
    desc: "石炭の炉で溶かした岩を撃ち出す。当たった所は焼け続け、砕けると溶岩が奥へ流れて次を焼く。",
    dmg: lvTable(20, 196), hz: 2, count: 1,
    burn: 60, burnHz: 4, burnSec: 2.5, drip: 2,
    shot: { mode: "magma", speed: 430, range: 300, r: 4, spread: 0.1, jit: 0.02, snd: "gun/coral" },
    muzzles: [[27, 0]],
    awake: { name: "溶岩の流れ", key: "drip", per: 1, unit: "回" },   // 覚醒 10 で 12 回
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { coal: 30, stone: 40, clay: 30 },
    up: rampCost(99, { soil: [2, 8] }),   // 土だけ
  },
  /* 火炎放射器 (サブウェポン。石炭・粘土・木材): 両翼の筒から前へ炎を噴く (飛び道具の撃つ間かく。shot.mode "flame" = 弾は飛ばない)。
     炎の扇 (長さ reach・半分の開き shot.cone) の中の **むき出しのブロック** (空気に面したもの) に、筒ごとに FLAME_CELLS 個まで 1 回ずつ当てる (面をまとめて焼く)。
     覚醒で炎が長くなる。強化は石炭だけ */
  flame_coal: {
    slot: "wing", kind: "flame", art: "equip/flame_coal", icon: "equip/flame_coal_one",
    name: "火炎放射器",
    desc: "石炭を燃やす火炎の筒を両翼に付ける。前へ炎を噴き、炎に触れたむき出しのブロックをまとめて焼く。",
    dmg: lvTable(8, 120), hz: 5, count: 1, reach: 60,
    shot: { mode: "flame", range: 60, r: 3, cone: 0.38, hits: 5, snd: "bot/puff" },   // (hits = 見積もりの、1 回に焼くブロックの数)
    muzzles: [[8.5, -11], [8.5, 11]],
    awake: { name: "炎の長さ", key: "reach", per: 6, pct: true },   // 覚醒 10 で 200%
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { coal: 40, clay: 20, wood: 20 },
    up: rampCost(99, { coal: [1, 3] }),   // 石炭だけ
  },
  /* チェーンソー (サブウェポン。鉄と砂利): 両翼から前へ鋸の帯 (長さ len・太さ radius) を突き出し、帯に触れたブロックを 1 秒に hz 回削る
     (kind saw。ブレードと同じ入れ物で game/delve.js の sawStep)。帯は細長いので、横に並んだブロックを同時に削る。覚醒で刃が長くなる。強化は砂利だけ */
  saw_iron: {
    slot: "wing", kind: "saw", art: "equip/saw_iron", icon: "equip/saw_iron_one",
    name: "チェーンソー",
    desc: "鉄の刃を連ねた鋸を両翼から前へ突き出す。刃の帯に触れたブロックを休まず削り続ける。",
    dmg: lvTable(5, 105), hz: 7, at: [6, 11], len: 16, radius: 4,
    awake: { name: "刃の長さ", key: "len", per: 2, pct: true },   // 覚醒 10 で 200%
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { iron: 10, gravel: 60, wood: 20 },
    up: rampCost(99, { gravel: [2, 8] }),   // 砂利だけ
  },
  /* 砲台ボット (ボット。石・粘土・石炭): 持ち主のそばのブロックの前へ飛んで行って脚を下ろし (stay 秒)、
     1 秒に hz 回、まわり fireR のむき出しのブロック count 個へ砲弾を撃ちこむ (飛ばない砲弾 = すぐ当たる。game/delve-bot.js)。
     撃つ物が無くなるか stay 秒たつと、次の場所へ移る。ボットなので耐久は使わない。覚醒で 1 度に撃つ数が増える。強化は粘土だけ */
  bot_turret: {
    slot: "bot", kind: "bot", popKind: "turret", art: "equip/bot_turret",
    name: "砲台ボット",
    desc: "石と粘土で組んだ小さな砲台。持ち主のそばに脚を下ろし、まわりの壁へ砲弾を撃ちこむ。",
    dmg: lvTable(16, 220), hz: 1, count: 2, range: 150, fireR: 110, stay: 3.5, speed: 300,
    turret: 1,
    awake: { name: "砲弾の数", key: "count", per: 1, unit: "発" },   // 覚醒 10 で 12 発
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { stone: 40, clay: 40, coal: 10 },
    up: rampCost(99, { clay: [2, 8] }),   // 粘土だけ
  },
  /* 土鈴ボット (ボット。粘土と水): 持ち主の前に浮かび、1 秒に hz 回鳴る。鳴るたびに、まわり ringR の **傷んだブロック** (HP が減っているもの) 全部に威力を 1 回
     (game/delve-bot.js)。傷んだブロックが無ければ、いちばん近いむき出しのブロックを 1 つ打つ。持ち主が削りかけたブロックを仕上げる。
     ボットなので耐久は使わない。覚醒で響きが広がる。強化は粘土と水 */
  bot_bell: {
    slot: "bot", kind: "bot", popKind: "bell", art: "equip/bot_bell",
    name: "土鈴ボット",
    desc: "粘土を焼いて作った鈴のボット。持ち主の前で鳴り、削りかけたブロックを響きでまとめて砕く。",
    dmg: lvTable(12, 200), hz: 1, range: 140, ringR: 72, ahead: 30, speed: 280,
    bell: 1,
    awake: { name: "響きの広さ", key: "ringR", per: 6, pct: true },   // 覚醒 10 で 183%
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { clay: 60, water: 30 },
    up: rampCost(99, { clay: [1, 4], water: [1, 4] }),   // 粘土と水
  },
  /* 連続発破 (ボム。石炭・土・粘土): 土爆弾と同じようにまき (game/bomb.js)、はじけたあと同じ所で BLAST_GAP 秒ごとに pulses 回まで発破が続く
     (同じ所を何度も砕く = 硬いブロックに穴を開ける。game/delve-bot.js)。覚醒で発破の回数が増える。強化は土だけ */
  bomb_blast: {
    slot: "bomb", kind: "bomb", popKind: "blast", art: "equip/bomb_blast",
    name: "連続発破",
    desc: "石炭の火薬を詰めた発破。はじけたあとも同じ所で何度も爆ぜ続け、硬いブロックに穴を開ける。",
    dmg: lvTable(14, 230), hz: 1, radius: 16, throwV: 90, range: 420, count: 1,
    pulses: 2,
    awake: { name: "発破の回数", key: "pulses", per: 1, unit: "回" },   // 覚醒 10 で 12 回
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { coal: 20, soil: 60, clay: 20 },
    up: rampCost(99, { soil: [2, 8] }),   // 土だけ
  },
  /* ドリル爆弾 (ボム。砂利・石・木材): 落ちた所から星の中心へ向かって、自分で掘り進む (1 秒に augerHz 回、先端 augerR を削り、穴が開いたら進む)。
     bore 個のブロックを掘り抜くか augerSec 秒で、そこで半径 radius にはじける (game/delve-bot.js)。覚醒で掘り進む長さが増える。強化は砂利と水 */
  bomb_auger: {
    slot: "bomb", kind: "bomb", popKind: "auger", art: "equip/bomb_auger",
    name: "ドリル爆弾",
    desc: "砂利を固めた弾頭にドリルを付けたボム。落ちた所から星の奥へ自分で掘り進み、行き着いた所ではじける。",
    dmg: lvTable(12, 220), hz: 1, radius: 14, throwV: 90, range: 420, count: 1,
    auger: 1, bore: 4, augerHz: 6, augerR: 7, augerSec: 4,
    awake: { name: "掘り進む長さ", key: "bore", per: 1, unit: "個" },   // 覚醒 10 で 14 個
    delve: 1,   // 深い層の装備の印 (作る条件ではない。点検が見分ける)
    cost: { gravel: 50, stone: 20, wood: 10 },
    up: rampCost(99, { gravel: [1, 4], water: [1, 4] }),   // 砂利と水
  },

  /* ---------- ネオンの星の装備 (ユーザーの指示: ネオンの星の武器の開発。印は neon: 1) ----------
     素材はネオンの星の素材だけ (はじまりの星では集まらない = ネオンの星に着いてから作る)。動きは game/neon-arms.js、絵は svg/equip-neon.js・render/art-neon.js。
     どれもほかの武器と重ならない持ち味にする。はじまりの星の素材とフラグメントの見積もり (check.js の「10. バランス」) には入れず、
     ネオンの星の素材の量と比べる (check.js の「6. 遊び」のネオンの星) */
  /* 時限砲 (メインウェポン。歯車・真鍮管・石畳): 当たったブロックに時限弾を仕掛ける (飛び道具。弾の飛び方はふつうと同じ)。
     時限弾は fuse 秒で、半径 boomR に 威力 × boom % × 重ねた数 ではじける。同じブロックにもう 1 発当てると、時間はそのままで重なる (stackMax まで)。
     覚醒で爆発が大きくなる。強化は錆鉄だけ */
  gun_tick: {
    slot: "nose", kind: "tick", art: "equip/gun_tick",
    name: "時限砲",
    desc: "歯車仕掛けの時限弾を撃ちこむ。当てた所で時を刻んではじけ、同じ所に重ねるほど大きく爆ぜる。",
    dmg: lvTable(20, 210), hz: 2, count: 1,
    fuse: 1.4, boomR: 12, boom: 80, stackMax: 5,   // fuse = はじけるまでの秒 / boomR = 爆発の半径 / boom = 1 発ぶんの爆発の威力 (%) / stackMax = 重なる数の上限
    shot: { mode: "tick", speed: 400, range: 320, r: 4, spread: 0.08, jit: 0.02, snd: "gun/coral" },
    muzzles: [[26, 0]],
    awake: { name: "爆発の大きさ", key: "boomR", per: 1, pct: true },   // 覚醒 10 で 183%
    neon: 1,   // ネオンの星の装備の印
    cost: { gear: 40, pipe: 40, cobble: 60 },
    up: rampCost(99, { rust: [4, 16] }),   // 錆鉄だけ
  },
  /* ステンドグラス砲 (サブウェポン。色ガラス・ガス灯・鋳鉄): 両翼から色ガラスの弾を撃つ (飛び道具)。当たると砕け、
     かけら shard 枚が当たった所から奥へ扇に飛び散り (開き SHARD_FAN)、奥のブロックに 威力 × shardPct % を 1 回ずつ当てる (game/neon-arms.js)。
     覚醒でかけらが増える。強化は灰岩だけ */
  gun_glass: {
    slot: "wing", kind: "glass", art: "equip/gun_glass", icon: "equip/gun_glass_one",
    name: "ステンドグラス砲",
    desc: "尖塔の窓の色ガラスを弾にして両翼から撃つ。当たると砕け、かけらが壁の奥へ飛び散る。",
    dmg: lvTable(8, 140), hz: 4, count: 1,
    shard: 2, shardPct: 55, shardRange: 60,   // かけらの数 / かけらの威力 (%) / かけらの飛ぶ距離
    shot: { mode: "glass", speed: 520, range: 130, r: 5, spread: 0.05, jit: 0.03, snd: "gun/prism" },
    muzzles: [[8.5, -11], [8.5, 11]],
    awake: { name: "かけらの数", key: "shard", per: 1, unit: "枚" },   // 覚醒 10 で 12 枚
    neon: 1,   // ネオンの星の装備の印
    cost: { glass: 120, lamp: 40, ironwork: 20 },
    up: rampCost(99, { ashstone: [4, 16] }),   // 灰岩だけ
  },
  /* 霧笛砲 (メインウェポン。真鍮管・煉瓦・スラグ): 弾は飛ばさず、音の波が扇 (開き arcDeg 度) に広がる (game/neon-arms.js)。
     波は壁を抜けて range まで進み、BS ごとの輪で触れたブロックに 1 回ずつ当てる。遠いほど弱く (いちばん遠くで falloff %)。
     覚醒で扇が広がる。強化は瓦礫だけ */
  gun_horn: {
    slot: "nose", kind: "horn", art: "equip/gun_horn",
    name: "霧笛砲",
    desc: "霧の港の霧笛を砲にした。低い音の波が扇に広がり、壁を抜けて奥のブロックまで揺さぶる。",
    dmg: lvTable(9, 150), hz: 1, count: 1,
    arcDeg: 40, falloff: 45,   // arcDeg = 波の扇の開き (度) / falloff = いちばん遠くでの威力 (%)
    shot: { mode: "horn", speed: 220, range: 150, r: 4, snd: "gun/ice" },
    muzzles: [[24, 0]],
    awake: { name: "音の広がり", key: "arcDeg", per: 5, unit: "°" },   // 覚醒 10 で 90°
    neon: 1,   // ネオンの星の装備の印
    cost: { pipe: 60, brick: 60, slag: 20 },
    up: rampCost(99, { rubble: [4, 16] }),   // 瓦礫だけ
  },
  /* ガス爆弾 (ボム。汚泥・胞子茸・灯り花): ふつうに投げてはじけたあと、ガスがすきま (ブロックに接した空いたマス) を伝って gasCells マス広がり、
     gasSec 秒で一気に燃える。燃えるマスは、まわりのブロックに 威力 × gasPct % (game/neon-arms.js)。覚醒でガスが広がる。強化は灰土だけ */
  bomb_gas: {
    slot: "bomb", kind: "bomb", popKind: "gas", art: "equip/bomb_gas",
    name: "ガス爆弾",
    desc: "瘴気の沼のガスを詰めた瓶。はじけるとガスが洞窟やすきまを伝って広がり、少しして一気に燃え上がる。",
    dmg: lvTable(10, 180), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    gasCells: 14, gasPct: 45, gasSec: 0.9,   // gasCells = ガスが広がるマスの数 / gasPct = 燃えたときの威力 (%) / gasSec = 燃えるまでの秒
    awake: { name: "ガスの広がり", key: "gasCells", per: 3, unit: "マス" },   // 覚醒 10 で 44 マス
    neon: 1,   // ネオンの星の装備の印
    cost: { sludge: 80, spore: 60, glowbell: 10 },
    up: rampCost(99, { ashsoil: [4, 16] }),   // 灰土だけ
  },
  /* からくり梟 (ボット。歯車・鋳鉄・霧晶): 持ち主のまわり eyeR のむき出しのブロックから、いちばん硬いもの (装甲 → 耐久の多い順) を見つけ、
     その手前にとまって 1 秒に hz 回つつく。くちばしは装甲を無視する (地圧は受ける。game/neon-arms.js)。ボットなので耐久は使わない。
     覚醒で見張る広さが増える。強化は錆鉄だけ */
  bot_owl: {
    slot: "bot", kind: "bot", popKind: "owl", art: "equip/bot_owl",
    name: "からくり梟",
    desc: "歯車仕掛けの梟。持ち主のまわりでいちばん硬いブロックを見つけて舞い降り、装甲ごとくちばしでつつき割る。",
    dmg: lvTable(10, 170), hz: 3, range: 150, eyeR: 110, speed: 320,
    owl: 1,
    awake: { name: "見張る広さ", key: "eyeR", per: 6, pct: true },   // 覚醒 10 で 160%
    neon: 1,   // ネオンの星の装備の印
    cost: { gear: 50, ironwork: 60, mistcrystal: 10 },
    up: rampCost(99, { rust: [2, 8] }),   // 錆鉄だけ
  },
  /* 錆の瓶 (ボム。錆鉄・汚泥・黒鉄鉱): ふつうに投げてはじけたあと、半径 radius のブロックを錆びさせる (game/neon-arms.js)。
     錆びたブロックは RUST_GAP 秒ごとに 威力 × rustPct % を rustTicks 回受け、終わると となりの 2 つへ錆がうつる (RUST_GEN 代まで)。
     覚醒で錆が長くかじる。強化は灰岩だけ */
  bomb_rust: {
    slot: "bomb", kind: "bomb", popKind: "rust", art: "equip/bomb_rust",
    name: "錆の瓶",
    desc: "地中の朽ちた機械から集めた錆を詰めた瓶。はじけた所のブロックが錆び、じわじわ削れながら、となりへと錆がうつっていく。",
    dmg: lvTable(9, 160), hz: 1, radius: 12, throwV: 90, range: 420, count: 1,
    rustTicks: 4, rustPct: 30,   // rustTicks = 錆が 1 つのブロックをかじる回数 / rustPct = 1 回の威力 (%)
    awake: { name: "錆のかじる回数", key: "rustTicks", per: 1, unit: "回" },   // 覚醒 10 で 14 回
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 80, sludge: 40, blackiron: 20 },
    up: rampCost(99, { ashstone: [2, 8] }),   // 灰岩だけ
  },
  /* 鎖の鉤 (サブウェポン。鋳鉄・黒鉄鉱・石畳): 両翼から鉤を撃ち、ブロックに刺さると鎖でつながったまま 1 秒に hz 回ひっぱって引き裂く (game/neon-arms.js)。
     刺さったブロックが壊れると、となりのむき出しのブロックへ hop 回まで掛け直す。届かなくなる・掛け直す所が無いと巻き戻る。
     覚醒で掛け直す回数が増える。強化は瓦礫だけ */
  hook_chain: {
    slot: "wing", kind: "hook", art: "equip/hook_chain", icon: "equip/hook_chain_one",
    name: "鎖の鉤",
    desc: "港の起重機の鉤を両翼に付けた。撃った鉤はブロックに食い込み、鎖でひっぱって引き裂く。壊れたら、となりへ掛け直す。",
    dmg: lvTable(10, 180), hz: 3, count: 1,
    hop: 2,   // 掛け直す回数
    shot: { mode: "hook", speed: 460, range: 150, r: 4, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[8.5, -11], [8.5, 11]],
    awake: { name: "掛け直す回数", key: "hop", per: 1, unit: "回" },   // 覚醒 10 で 12 回
    neon: 1,   // ネオンの星の装備の印
    cost: { ironwork: 50, blackiron: 30, cobble: 40 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* 歯車ボット (ボット。歯車・真鍮管・スラグ): 狙ったブロックの面に押し当てた歯車を回し、1 秒に hz 回、半径 gearR に触れたブロックをまとめて削る (game/neon-arms.js)。
     ボットなので耐久は使わない。覚醒で歯が大きくなる。強化は錆鉄だけ */
  bot_gear: {
    slot: "bot", kind: "bot", popKind: "gear", art: "equip/bot_gear",
    name: "歯車ボット",
    desc: "時計塔から外れた大歯車。ブロックの面に押し当てて回り、まわりのブロックをまとめて削り取る。",
    dmg: lvTable(8, 140), hz: 4, range: 140, gearR: 14, speed: 300,
    gear: 1,
    awake: { name: "歯の大きさ", key: "gearR", per: 5, pct: true },   // 覚醒 10 で 150%
    neon: 1,   // ネオンの星の装備の印
    cost: { gear: 40, pipe: 40, slag: 30 },
    up: rampCost(99, { rust: [2, 8] }),   // 錆鉄だけ
  },
  /* 白亜の臼砲 (メインウェポン。白亜・スレート・遺物): 砲弾は山なりに飛び (星の中心へ落ちる)、ブロックに入ると dig マス掘り込んでから
     半径 boomR ではじける (game/neon-arms.js の shells)。数字の色は時限砲と同じ。覚醒で掘り込む数が増える。強化は灰だけ */
  gun_mortar: {
    slot: "nose", kind: "mortar", popKind: "tick", art: "equip/gun_mortar",
    name: "白亜の臼砲",
    desc: "水道橋の白い石を削った臼砲。砲弾は山なりに落ちて地面に食い込み、奥で大きくはじける。",
    dmg: lvTable(18, 260), hz: 1, count: 1,
    dig: 2, boomR: 18,   // 掘り込む数 / はじける半径
    shot: { mode: "mortar", speed: 300, range: 240, r: 4, spread: 0.05, jit: 0.03, snd: "bomb/throw" },
    muzzles: [[22, 0]],
    awake: { name: "掘り込む数", key: "dig", per: 1, unit: "マス" },   // 覚醒 10 で 12 マス
    neon: 1,   // ネオンの星の装備の印
    cost: { chalk: 80, slate: 60, relic: 6 },
    up: rampCost(99, { ash: [2, 8] }),   // 灰だけ
  },
  /* 煤こうもり (ボット。煤・煤煙・魔石): 籠は持ち主のそばを飛び、こうもりが bats 匹 散って、それぞれ近くのむき出しのブロックを
     1 秒に hz 回かじる (game/neon-arms.js の bats)。数字の色は鎖の鉤と同じ。ボットなので耐久は使わない。覚醒でこうもりが増える。強化は緋木だけ */
  bot_bat: {
    slot: "bot", kind: "bot", popKind: "hook", art: "equip/bot_bat",
    name: "煤こうもり",
    desc: "煤の籠に住むこうもりの群れ。籠から散って、まわりのブロックを少しずつかじり取る。",
    dmg: lvTable(8, 130), hz: 2, range: 140, bats: 3, speed: 260,
    bat: 1,
    awake: { name: "群れの数", key: "bats", per: 1, unit: "匹" },   // 覚醒 10 で 13 匹
    neon: 1,   // ネオンの星の装備の印
    cost: { soot: 80, smog: 60, magistone: 8 },
    up: rampCost(99, { redwood: [2, 8] }),   // 緋木だけ
  },
  /* 霧の大鎌 (サブウェポン。鉄骨・緋葉・霧晶): 弾は飛ばさず、両翼の大鎌が 1 秒に hz 回、前の扇 (開き sweepDeg 度・届く reach) を薙ぐ。
     扇に入ったブロックに 1 回ずつ当てる (game/neon-arms.js の scythe)。数字の色は霧笛砲と同じ。覚醒で届く長さが伸びる。強化は灰土だけ */
  scythe_mist: {
    slot: "wing", kind: "scythe", popKind: "horn", art: "equip/scythe_mist", icon: "equip/scythe_mist_one",
    name: "霧の大鎌",
    desc: "鉄骨を研いだ刃に霧をまとわせた大鎌。両翼で前を大きく薙ぎ、触れたブロックをまとめて刈り取る。",
    dmg: lvTable(9, 160), hz: 2, count: 1,
    reach: 40, sweepDeg: 110,   // 届く長さ / 薙ぐ扇の開き (度)
    shot: { mode: "scythe", speed: 600, range: 40, r: 4, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[6, -11], [6, 11]],
    awake: { name: "届く長さ", key: "reach", per: 5, pct: true },   // 覚醒 10 で 150%
    neon: 1,   // ネオンの星の装備の印
    cost: { girder: 80, redleaf: 60, mistcrystal: 8 },
    up: rampCost(99, { ashsoil: [2, 8] }),   // 灰土だけ
  },
  /* 黒曜の鐘 (ボム。黒曜石・灯り花・煉瓦): はじけたあと、その場に鐘が残って TOLL_GAP 秒ごとに tolls 回鳴り、
     鳴るたびに半径 tollR のブロックに 威力 × tollPct % を当てる (game/neon-arms.js の tolls)。数字の色はからくり梟と同じ。覚醒で鳴る回数が増える。強化は瓦礫だけ */
  bomb_toll: {
    slot: "bomb", kind: "bomb", popKind: "owl", art: "equip/bomb_toll",
    name: "黒曜の鐘",
    desc: "霧の核のそばで採れた黒曜石を削った小さな鐘。はじけたあとも地面に残り、何度も鳴ってまわりを揺さぶる。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    tolls: 3, tollR: 20, tollPct: 45,   // 鳴る回数 / 鳴ったときの半径 / 1 回の威力 (%)
    awake: { name: "鳴る回数", key: "tolls", per: 1, unit: "回" },   // 覚醒 10 で 13 回
    neon: 1,   // ネオンの星の装備の印
    cost: { obsidian: 20, glowbell: 30, brick: 40 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* ネオン管砲 (メインウェポン。色ガラス・真鍮管・魔石): 光る管を撃ち、当たったブロックの手前に刺す (威力そのまま)。
     同じ船の 1 つ前の管が linkR 以内なら電気でつながり、TUBE_GAP 秒ごとに、つないだ線の上のブロックに 威力 × linkPct % (game/neon-arms.js の tubes)。
     管は tubeLife / 10 秒で消える。数字の色はステンドグラス砲と同じ。覚醒で灯る時間が伸びる。強化は緋葉だけ */
  gun_tube: {
    slot: "nose", kind: "tube", popKind: "glass", art: "equip/gun_tube",
    name: "ネオン管砲",
    desc: "街の看板のネオン管を撃ち出す砲。刺さった管どうしが電気でつながり、そのあいだのブロックを焼き続ける。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    tubeLife: 40, linkR: 110, linkPct: 35,   // 管が灯る時間 (0.1 秒) / 管どうしがつながる距離 / つないだ線の 1 回の威力 (%)
    shot: { mode: "tube", speed: 900, range: 170, r: 3, snd: "gun/prism" },
    muzzles: [[24, 0]],
    awake: { name: "灯る時間", key: "tubeLife", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { glass: 60, pipe: 40, magistone: 6 },
    up: rampCost(99, { redleaf: [2, 8] }),   // 緋葉だけ
  },
  /* 打ち上げ花火 (ボム。ガス灯・胞子茸・霧核): はじけると、星 (火の粉) が sparks 個、まわりへ輪に飛び、星の中心へ落ちながら
     当たったブロックで小さくはじける (半径 sparkR・威力 × sparkPct %。game/neon-arms.js の fireBloom)。数字の色は時限砲と同じ。覚醒で星が増える。強化は煤だけ */
  bomb_fire: {
    slot: "bomb", kind: "bomb", popKind: "tick", art: "equip/bomb_fire",
    name: "打ち上げ花火",
    desc: "霧の街の祭りの花火玉。はじけると色とりどりの星が輪に飛び散り、降りそそいだ所で小さく爆ぜる。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    sparks: 6, sparkSpeed: 190, sparkRange: 110, sparkR: 10, sparkPct: 40,   // 星の数 / 飛ぶ速さ / 飛ぶ長さ / はじける半径 / 威力 (%)
    awake: { name: "星の数", key: "sparks", per: 1, unit: "個" },   // 覚醒 10 で 16 個
    neon: 1,   // ネオンの星の装備の印
    cost: { lamp: 40, spore: 40, mistcore: 2 },
    up: rampCost(99, { soot: [2, 8] }),   // 煤だけ
  },
  /* 霧傘 (サブウェポン。煤煙・色ガラス・霧晶): 両翼から開いた傘が 2 本、船のまわり orbitR を spin (rad/秒) で回る。
     1 秒に hz 回、それぞれの傘のいる所で半径 umbR を削る (game/neon-arms.js の umbFire)。数字の色は霧笛砲と同じ。覚醒で傘が大きくなる。強化は汚泥だけ */
  umb_mist: {
    slot: "wing", kind: "umbrella", popKind: "horn", art: "equip/umb_mist", icon: "equip/umb_mist_one",
    name: "霧傘",
    desc: "霧の街の紳士の傘を鋼の骨で張り直した。開いた傘が船のまわりを回り、触れたブロックを削り取る。",
    dmg: lvTable(9, 150), hz: 4, count: 1,
    orbitR: 30, spin: 3, umbR: 10,   // 回る半径 / 回る速さ (rad/秒) / 傘の当たりの半径
    shot: { mode: "umbrella", speed: 600, range: 44, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[2, -10], [2, 10]],
    awake: { name: "傘の大きさ", key: "umbR", per: 1, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { smog: 40, glass: 40, mistcrystal: 6 },
    up: rampCost(99, { ash: [1, 4] }),   // 灰だけ
  },
  /* ぜんまい鼠 (ボット。煉瓦・真鍮管・遺物): 巣箱は持ち主のそばを回り、1 秒に hz 匹、まわり range のむき出しのブロックへ鼠を放つ。
     鼠はブロックに入るとまっすぐ burrow マス掘り進み、マスごとに威力そのまま (game/neon-arms.js の mice)。ボットなので耐久は使わない。
     数字の色は錆の瓶と同じ。覚醒で掘り進むマスが増える。強化はスレートだけ */
  bot_mouse: {
    slot: "bot", kind: "bot", popKind: "rust", art: "equip/bot_mouse",
    name: "ぜんまい鼠",
    desc: "ねじを巻いた真鍮の鼠の巣箱。鼠が次々に飛び出し、ブロックにもぐってまっすぐ掘り進む。",
    dmg: lvTable(8, 130), hz: 1, range: 130, burrow: 3, speed: 220,
    mouse: 1,
    awake: { name: "掘り進む長さ", key: "burrow", per: 1, unit: "マス" },   // 覚醒 10 で 13 マス
    neon: 1,   // ネオンの星の装備の印
    cost: { brick: 60, pipe: 40, relic: 4 },
    up: rampCost(99, { slate: [2, 8] }),   // スレートだけ
  },
  /* 灼熱灯 (メインウェポン。スラグ・鋳鉄・黒鉄鉱): 前の最初のブロックに 1 秒に hz 回、熱い光を当てる。当てるたびにその所 (HEAT_NEAR 以内) が熱くなり
     (熱 1 ごとに 威力 + heatMul %)、熱が heatMax になると噴き出して半径 heatR に 威力 × eruptPct % (game/neon-arms.js の heats)。
     HEAT_SEC 秒当てないと冷める。数字の色はガス爆弾と同じ。覚醒で噴き出す強さが増える。強化は煤煙だけ */
  gun_heat: {
    slot: "nose", kind: "heat", popKind: "gas", art: "equip/gun_heat",
    name: "灼熱灯",
    desc: "ガス灯の炎を鏡で一点に集めた灯。当て続けたブロックはだんだん熱くなり、最後は噴き出して崩れる。",
    dmg: lvTable(9, 150), hz: 3, count: 1,
    heatMax: 4, heatMul: 40, eruptPct: 120, heatR: 16,   // 噴き出す熱 / 熱 1 ごとの威力 (+%) / 噴き出す威力 (%) / 噴き出す半径
    shot: { mode: "heat", speed: 900, range: 130, r: 3, snd: "gun/prism" },
    muzzles: [[24, 0]],
    awake: { name: "噴き出す強さ", key: "eruptPct", per: 10, unit: "%" },   // 覚醒 10 で 220%
    neon: 1,   // ネオンの星の装備の印
    cost: { slag: 30, ironwork: 40, blackiron: 10 },
    up: rampCost(99, { smog: [1, 4] }),   // 煤煙だけ
  },
  /* 鋼糸の鋸 (サブウェポン。鉄骨・スレート・黒鉄鉱): 両翼の先を結んだ鋼の糸が、船の前 ahead を横に span の長さで横切る。
     1 秒に hz 回、糸の線のそばのブロックに 1 回ずつ当てる (game/neon-arms.js の wires)。数字の色は鎖の鉤と同じ。覚醒で糸が長くなる。強化は胞子茸だけ */
  wire_saw: {
    slot: "wing", kind: "wire", popKind: "hook", art: "equip/wire_saw", icon: "equip/wire_saw_one",
    name: "鋼糸の鋸",
    desc: "工場の鋼の糸を両翼に張った鋸。前を横切る糸が細かく震え、触れたブロックを一直線に切り裂く。",
    dmg: lvTable(9, 150), hz: 3, count: 1,
    ahead: 26, span: 40,   // 糸が船の前のどこを横切るか / 糸の長さ
    shot: { mode: "wire", speed: 600, range: 36, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[8, -12], [8, 12]],
    awake: { name: "糸の長さ", key: "span", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { girder: 40, slate: 40, blackiron: 10 },
    up: rampCost(99, { spore: [1, 4] }),   // 胞子茸だけ
  },
  /* 鉄の楔 (ボム。錆鉄・灰岩・黒曜石): はじけると、星の中心へ向けて楔を wedges 本ぶん打ち込む。WEDGE_GAP 秒ごとに wedgeStep 進んで
     半径 wedgeR に 威力 × wedgePct % (game/neon-arms.js の wedges)。数字の色はドリル爆弾と同じ。覚醒で深く打ち込む。強化は灰土だけ */
  bomb_wedge: {
    slot: "bomb", kind: "bomb", popKind: "auger", art: "equip/bomb_wedge",
    name: "鉄の楔",
    desc: "霧の街の石工が岩を割るのに使う鉄の楔。はじけると楔が星の奥へまっすぐ打ち込まれ、通り道を割っていく。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    wedges: 4, wedgeStep: 16, wedgeR: 11, wedgePct: 70,   // 打ち込む回数 / 1 回に進む長さ / 割る半径 / 威力 (%)
    awake: { name: "打ち込む深さ", key: "wedges", per: 1, unit: "回" },   // 覚醒 10 で 14 回
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 40, ashstone: 40, obsidian: 4 },
    up: rampCost(99, { ashsoil: [2, 8] }),   // 灰土だけ
  },
  /* 探照灯ボット (ボット。霧・鋳鉄・霧晶): 灯は持ち主のそばを回り、星の中心のほうを左右に振りながら長さ beamLen の光を当てる。
     1 秒に hz 回、光の線のそば (LAMP_NEAR) のブロックに 1 回ずつ (game/neon-arms.js の lampStep)。ボットなので耐久は使わない。
     数字の色はネオン管砲と同じ。覚醒で光が長くなる。強化は瓦礫だけ */
  bot_lamp: {
    slot: "bot", kind: "bot", popKind: "glass", art: "equip/bot_lamp",
    name: "探照灯ボット",
    desc: "霧の港の灯台の灯を小さくして飛ばした。足もとを照らす強い光が、当たったブロックを焼き崩す。",
    dmg: lvTable(8, 130), hz: 3, beamLen: 70, swing: 0.9, turn: 1.6, speed: 220,   // 光の長さ / 振れ幅 (rad) / 振る速さ (rad/秒)
    lamp: 1,
    awake: { name: "光の長さ", key: "beamLen", per: 7, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { fume: 40, ironwork: 40, mistcrystal: 4 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* 電弧砲 (メインウェポン。真鍮管・煉瓦・魔石): 前の最初のブロックに電気を当て、そこから ARC_REACH マス以内の近いブロックへ jumps 回まで飛び移る。
     飛ぶたびに威力は arcPct % (game/neon-arms.js の arcChain)。数字の色はネオン管砲と同じ。覚醒で飛び移る数が増える。強化は緋木だけ */
  gun_arc: {
    slot: "nose", kind: "arc", popKind: "glass", art: "equip/gun_arc",
    name: "電弧砲",
    desc: "発電所の放電の玉を機首に付けた。当てたブロックから近くのブロックへ、電気が次々に飛び移る。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    jumps: 3, arcPct: 80,   // 飛び移る数 / 飛ぶたびの威力 (%)
    shot: { mode: "arc", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[24, 0]],
    awake: { name: "飛び移る数", key: "jumps", per: 1, unit: "回" },   // 覚醒 10 で 13 回
    neon: 1,   // ネオンの星の装備の印
    cost: { pipe: 40, brick: 40, magistone: 6 },
    up: rampCost(99, { redwood: [1, 4] }),   // 緋木だけ
  },
  /* 紙飛行機 (サブウェポン。緋葉・灰土・霧晶): 1 秒に hz 回、両翼から紙飛行機を 1 機ずつ飛ばす。飛行機はまわり seek のむき出しのブロックを
     目当てに向きを変え (1 秒に turn rad まで)、当たると切って落ちる。life 飛ぶと落ちる (game/neon-arms.js の planes)。
     数字の色は霧笛砲と同じ。覚醒で目当てを見つける範囲が広がる。強化は灰だけ */
  plane_paper: {
    slot: "wing", kind: "plane", popKind: "horn", art: "equip/plane_paper", icon: "equip/plane_paper_one",
    name: "紙飛行機",
    desc: "霧の街の子どもが屋根から飛ばす紙飛行機に、鋼の縁を付けた。ひとりでに向きを変え、ブロックへ切り込む。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    speed: 240, turn: 5, seek: 140, life: 360,   // 飛ぶ速さ / 向きを変える速さ (rad/秒) / 目当てを探す範囲 / 飛ぶ長さ
    shot: { mode: "plane", speed: 600, range: 140, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "見つける広さ", key: "seek", per: 14, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { redleaf: 40, ashsoil: 40, mistcrystal: 4 },
    up: rampCost(99, { ash: [1, 4] }),   // 灰だけ
  },
  /* 回転砲 (メインウェポン。真鍮管・鉄骨・遺物): 撃ち続けるほど砲身が回り、1 度に出る弾が増える (spinUp 回撃つごとに 1 発。最大 1 + spinMax 発)。
     GAT_REST 秒撃たないと回転が止まる。弾は覚醒の飛ぶもの (awkShotAdd) と同じ仕組み (game/neon-arms.js の gatFire)。
     数字の色は時限砲と同じ。覚醒で弾が届く距離が伸びる。強化は煤煙だけ */
  gun_gatling: {
    slot: "nose", kind: "gatling", popKind: "tick", art: "equip/gun_gatling",
    name: "回転砲",
    desc: "工場の見張り塔に据えてあった回転式の機関砲。撃ち続けるほど砲身が速く回り、弾が雨のように出る。",
    dmg: lvTable(9, 150), hz: 3, count: 1,
    spinUp: 5, spinMax: 2, range: 140,   // 1 発増えるまでに撃つ回数 / 増える弾の最大 / 弾が届く距離
    shot: { mode: "gatling", speed: 700, range: 140, r: 3, snd: "gun/sand" },
    muzzles: [[24, -1.4], [24, 1.4]],
    awake: { name: "届く距離", key: "range", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { pipe: 40, girder: 40, relic: 4 },
    up: rampCost(99, { smog: [1, 4] }),   // 煤煙だけ
  },
  /* ばね仕掛けの拳 (サブウェポン。錆鉄・スレート・黒曜石): 1 秒に hz 回、両翼から交互に、ばねで拳を前へ突き出す。
     前 reach までの最初のブロックを半径 fistR で殴る (game/neon-arms.js の fistFire。伸びた拳の絵は punches のリング)。
     数字の色は鎖の鉤と同じ。覚醒で拳が届く距離が伸びる。強化は胞子茸だけ */
  fist_spring: {
    slot: "wing", kind: "fist", popKind: "hook", art: "equip/fist_spring", icon: "equip/fist_spring_one",
    name: "ばね仕掛けの拳",
    desc: "からくり人形の腕を外して、ばねを強くした。両翼から交互に拳が飛び出し、前のブロックを殴りつける。",
    dmg: lvTable(14, 230), hz: 2, count: 1,
    reach: 64, fistR: 11,   // 拳が届く距離 / 殴る半径
    shot: { mode: "fist", speed: 600, range: 64, r: 4, spread: 0, jit: 0, snd: "bomb/boom" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "拳の届く距離", key: "reach", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 40, slate: 40, obsidian: 4 },
    up: rampCost(99, { spore: [1, 4] }),   // 胞子茸だけ
  },
  /* 音叉砲 (メインウェポン。ガラス・鉄骨・魔石): 前の最初のブロックを鳴らす。まわり reso の中の同じ素材のブロックが共鳴して、威力 × resoPct % で揺れる
     (game/neon-arms.js の forkFire)。数字の色は黒曜の鐘と同じ。覚醒で共鳴の届く広さが広がる。強化は緋葉だけ */
  gun_fork: {
    slot: "nose", kind: "fork", popKind: "bell", art: "equip/gun_fork",
    name: "音叉砲",
    desc: "時計塔の調律に使っていた大きな音叉。鳴らしたブロックと同じ素材だけが、まわりでいっせいに震えて崩れる。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    reso: 56, resoPct: 45,   // 共鳴の届く広さ / 共鳴の威力 (%)
    shot: { mode: "fork", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[24, 0]],
    awake: { name: "共鳴の広さ", key: "reso", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { glass: 40, girder: 40, magistone: 4 },
    up: rampCost(99, { redleaf: [1, 4] }),   // 緋葉だけ
  },
  /* シャボン玉 (サブウェポン。胞子茸・ガス灯・霧晶): 1 秒に hz 回、両翼から泡を 1 つずつ吹く。泡はゆらゆら前へ漂い (速さ speed・life 秒)、
     ブロックに触れると半径 popR ではじける (game/neon-arms.js の bubbles)。数字の色はガス爆弾と同じ。覚醒で泡が大きくなる。強化はスレートだけ */
  bubble_soap: {
    slot: "wing", kind: "bubble", popKind: "gas", art: "equip/bubble_soap", icon: "equip/bubble_soap_one",
    name: "シャボン玉",
    desc: "霧の街の石けん工場の泡吹き。ゆらゆら漂う泡がブロックに触れると、思ったより強くはじける。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    speed: 80, life: 2.6, popR: 12,   // 漂う速さ / 泡が消えるまでの秒 / はじける半径
    shot: { mode: "bubble", speed: 600, range: 140, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "泡の大きさ", key: "popR", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { spore: 40, lamp: 20, mistcrystal: 4 },
    up: rampCost(99, { slate: [1, 4] }),   // スレートだけ
  },
  /* ネオン看板砲 (メインウェポン。煤煙・胞子茸・魔石): 前の最初のブロックに、ネオン看板の形 (星・ハート・矢印・輪を順に。5 × 5 の点) を押しつける。
     形の点ごとに削る (点の間かく stamp: game/neon-arms.js の signFire)。数字の色はネオン管砲と同じ。覚醒で看板が大きくなる。強化は緋木だけ */
  gun_sign: {
    slot: "nose", kind: "sign", popKind: "glass", art: "equip/gun_sign",
    name: "ネオン看板砲",
    desc: "裏通りの看板屋が作ったネオンの型押し。星やハートの形に、ブロックを光らせながらくり抜く。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    stamp: 14,   // 形の点の間かく
    shot: { mode: "sign", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[24, 0]],
    awake: { name: "看板の大きさ", key: "stamp", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { smog: 40, spore: 20, magistone: 4 },
    up: rampCost(99, { redwood: [1, 4] }),   // 緋木だけ
  },
  /* 鋼のヨーヨー (サブウェポン。灰土・錆鉄・遺物): 両翼から交互にヨーヨーを投げる。ヨーヨーは前へ reach まで (ブロックに当たればそこで) 伸び、
     spinT 秒その場で回って YOYO_TICK ごとに半径 yoR を削り、手もとへ戻る (game/neon-arms.js の yoyos)。数字の色はチェーンソーと同じ。覚醒で糸が伸びる。強化は緋葉だけ */
  yoyo_steel: {
    slot: "wing", kind: "yoyo", popKind: "saw", art: "equip/yoyo_steel", icon: "equip/yoyo_steel_one",
    name: "鋼のヨーヨー",
    desc: "工場街の子どもが削り出した鋼のヨーヨー。ブロックの前で唸りを上げて回り、その場を削り取って戻ってくる。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    reach: 70, spinT: 0.6, yoR: 9,   // 糸の長さ / 回る秒 / 削る半径
    shot: { mode: "yoyo", speed: 600, range: 140, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "ヨーヨーの糸", key: "reach", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashsoil: 40, rust: 20, relic: 4 },
    up: rampCost(99, { redleaf: [1, 4] }),   // 緋葉だけ
  },
  /* レールガン (メインウェポン。煤煙・灰岩・遺物): 機首から、まっすぐな光の線を長さ rail まで一瞬で撃つ。線はブロックを貫き、
     RAIL_STEP ごとに半径 railR を削る (game/neon-arms.js の railFire)。数字の色はプリズム砲と同じ。覚醒で線が伸びる。強化は緋葉だけ */
  gun_rail: {
    slot: "nose", kind: "rail", popKind: "prism", art: "equip/gun_rail",
    name: "レールガン",
    desc: "発電所の技師が組んだ電磁の砲。2 本のレールのあいだから光の線を撃ち出し、並んだブロックをまとめて貫く。",
    dmg: lvTable(9, 150), hz: 1, count: 1,
    rail: 90, railR: 6,   // 線の長さ / 削る半径
    shot: { mode: "rail", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[18, 0]],
    awake: { name: "レールの長さ", key: "rail", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { smog: 40, ashstone: 20, relic: 4 },
    up: rampCost(99, { redleaf: [1, 4] }),   // 緋葉だけ
  },
  /* 鋼の投網 (サブウェポン。灰土・石畳・霧核): 両翼から交互に網を投げる。網は前へ飛びながら幅 netW まで広がり、ブロックに触れたら
     網の幅いっぱいに NET_STEP ごとに半径 netR を削る (game/neon-arms.js の nets)。数字の色はコーラルブーメランと同じ。覚醒で網が広がる。強化は灰だけ */
  net_iron: {
    slot: "wing", kind: "net", popKind: "coral", art: "equip/net_iron", icon: "equip/net_iron_one",
    name: "鋼の投網",
    desc: "港の漁師が鋼の糸で編んだ投網。広がりながら飛んで、触れた壁を網の幅ごとごっそり削り取る。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    netW: 40, netR: 6,   // 網の幅 / 削る半径
    shot: { mode: "net", speed: 260, range: 150, r: 4, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "網の幅", key: "netW", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashsoil: 40, cobble: 20, mistcore: 2 },
    up: rampCost(99, { ash: [1, 4] }),   // 灰だけ
  },
  /* 枝分かれ砲 (メインウェポン。緋木・鋳鉄・霧晶): 機首から枝の弾を撃つ。弾は seg 進むごとに左右へ 2 つに分かれ (TWIG_GEN 代まで)、
     むき出しのブロックに触れた弾は半径 twigR を削って消える (game/neon-arms.js の twigs)。数字の色は導線ドリルと同じ。覚醒で枝が長くなる。強化は煤だけ */
  gun_twig: {
    slot: "nose", kind: "twig", popKind: "copper", art: "equip/gun_twig",
    name: "枝分かれ砲",
    desc: "緋の樹海の庭師が作った銅の砲。撃った弾が木の枝のように何度も分かれ、扇に広がって壁を削る。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    seg: 24, twigR: 5,   // 分かれるまでの長さ / 削る半径
    shot: { mode: "twig", speed: 320, range: 70, r: 3, snd: "gun/prism" },
    muzzles: [[16, 0]],
    awake: { name: "枝の長さ", key: "seg", per: 3, pct: true },   // 覚醒 10 で 225%
    neon: 1,   // ネオンの星の装備の印
    cost: { redwood: 40, ironwork: 20, mistcrystal: 2 },
    up: rampCost(99, { soot: [1, 4] }),   // 煤だけ
  },
  /* 縫い針 (サブウェポン。赤葉・白亜・魔石): 両翼から交互に count 本の針を扇に撃つ (すぐ届く)。針はブロックを少し削って刺さり、
     そばに pins 本たまると、その場で半径 pinR がはじける (威力 × pinPct %。game/neon-arms.js の pins)。数字の色は鎖の鉤と同じ。覚醒で針が増える。強化は瓦礫だけ */
  pin_sew: {
    slot: "wing", kind: "pin", popKind: "hook", art: "equip/pin_sew", icon: "equip/pin_sew_one",
    name: "縫い針",
    desc: "仕立て屋の女主人が使っていた鋼の針。何本も同じ所へ刺し、たまった所をまとめて弾けさせる。",
    dmg: lvTable(9, 150), hz: 4, count: 2,
    pins: 5, pinR: 9, pinPct: 120,   // はじけるまでの本数 / はじける半径 / 威力 (%)
    shot: { mode: "pin", speed: 900, range: 110, r: 2, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[4, -12], [4, 12]],
    awake: { name: "針の数", key: "count", per: 1, unit: "本" },   // 覚醒 10 で 12 本
    neon: 1,   // ネオンの星の装備の印
    cost: { redleaf: 40, chalk: 20, magistone: 2 },
    up: rampCost(99, { rubble: [1, 4] }),   // 瓦礫だけ
  },
  /* 二重螺旋砲 (メインウェポン。錆鉄・真鍮管・魔石): 機首から 2 本の弾を撃つ。2 本は前へ進みながら幅 helixW で揺れて絡み合い、ブロックを突き抜けながら
     半径 helixR を削っていく (game/neon-arms.js の helices)。数字の色はプリズム砲と同じ。覚醒で螺旋の幅が広がる。強化は灰土だけ */
  gun_helix: {
    slot: "nose", kind: "helix", popKind: "prism", art: "equip/gun_helix",
    name: "二重螺旋砲",
    desc: "工場街の時計職人が作ったねじれ溝の砲。絡み合う二本の光が、壁を縫うように突き抜けて削る。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    helixW: 10, helixR: 6,   // 螺旋の幅 / 削る半径
    shot: { mode: "helix", speed: 360, range: 140, r: 3, snd: "gun/prism" },
    muzzles: [[14, 0], [14, -12], [14, 12]],   // 撃つのはまん中だけ。左右の 2 つは前にブロックがあるかを見るだけ (螺旋が揺れる幅)
    awake: { name: "螺旋の幅", key: "helixW", per: 2, pct: true },   // 覚醒 10 で 300%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 40, pipe: 20, magistone: 2 },
    up: rampCost(99, { ashsoil: [1, 4] }),   // 灰土だけ
  },
  /* 鉄のやっとこ (サブウェポン。鋳鉄・瓦礫・黒鉄鉱): 両翼から交互に、前の reach 以内のむき出しのブロックのうち いちばん傷んだものを 1 つ挟む。
     傷んでいるほど強い (威力 × (1 + pinchPct % × 減った HP の割合)。game/neon-arms.js の pinchFire)。数字の色は岩盤ハンマーと同じ。覚醒で届く所が広がる。強化は錆鉄だけ */
  pinch_iron: {
    slot: "wing", kind: "pinch", popKind: "hammer", art: "equip/pinch_iron", icon: "equip/pinch_iron_one",
    name: "鉄のやっとこ",
    desc: "鍛冶屋の大きなやっとこ。ひびの入ったブロックを選んで挟み、弱っているほど強くつぶす。",
    dmg: lvTable(9, 150), hz: 4, count: 1,
    reach: 60, pinchPct: 200,   // 届く長さ / 傷んだブロックへの上乗せ (%)
    shot: { mode: "pinch", speed: 900, range: 90, r: 2, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "届く長さ", key: "reach", per: 6, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { ironwork: 30, rubble: 30, blackiron: 2 },
    up: rampCost(99, { rust: [1, 4] }),   // 錆鉄だけ
  },
  /* 転送砲 (メインウェポン。色ガラス・白亜・霧晶): 前の shot.range 以内で最初に当たるブロック (入口) から、さらに warpD 奥 (出口) へ跳んで、
     出口の半径 warpR をまとめて削る。入口は削らない (game/neon-arms.js の warpFire)。数字の色はプリズム砲と同じ。覚醒で跳ぶ長さが伸びる。強化は真鍮管だけ */
  gun_warp: {
    slot: "nose", kind: "warp", popKind: "prism", art: "equip/gun_warp",
    name: "転送砲",
    desc: "霧の街の奇術師が作った門の砲。弾が壁を素通りして奥へ跳び、思いがけない所ではじける。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    warpD: 30, warpR: 8,   // 入口から出口までの長さ / 出口で削る半径
    shot: { mode: "warp", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[14, 0]],
    awake: { name: "跳ぶ長さ", key: "warpD", per: 3, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { glass: 30, chalk: 20, mistcrystal: 2 },
    up: rampCost(99, { pipe: [1, 4] }),   // 真鍮管だけ
  },
  /* 砥石車 (サブウェポン。歯車・瓦礫・黒鉄鉱): 両翼の砥石を外側へ押し当て、翼の付け根から横へ reach までの線の上を GRIND_PT ごとに半径 grindR 削る
     (前ではなく横 = 掘った穴を左右へ広げる。game/neon-arms.js の grindFire)。数字の色は岩盤ハンマーと同じ。覚醒で届く長さが伸びる。強化は煤だけ */
  grind_iron: {
    slot: "wing", kind: "grind", popKind: "hammer", art: "equip/grind_iron", icon: "equip/grind_iron_one",
    name: "砥石車",
    desc: "刃物研ぎの屋台の砥石。翼の外側へ押し当てて火花を散らし、掘った穴を左右へ削り広げる。",
    dmg: lvTable(9, 140), hz: 3, count: 1,
    reach: 30, grindR: 5,   // 横へ届く長さ / 1 点が削る半径
    shot: { mode: "grind", speed: 900, range: 80, r: 2, spread: 0, jit: 0, snd: "blade/slice" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "届く長さ", key: "reach", per: 3, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { gear: 20, rubble: 30, blackiron: 2 },
    up: rampCost(99, { soot: [1, 4] }),   // 煤だけ
  },
  /* 避雷針砲 (メインウェポン。錆鉄・灰岩・霧晶): 前の shot.range 以内で最初に当たるブロックへ避雷針を撃ち込み (半径 ROD_HIT を削る)、
     避雷針は ROD_SEC 秒残って ROD_GAP 秒ごとに雷を呼ぶ。雷は避雷針から地表の側へ長さ rodL の線を削る (威力 × rodPct %。game/neon-arms.js の rodFire)。
     数字の色は導線ドリルと同じ。覚醒で雷の線が伸びる。強化は霧だけ */
  gun_rod: {
    slot: "nose", kind: "rod", popKind: "copper", art: "equip/gun_rod",
    name: "避雷針砲",
    desc: "時計塔の避雷針を外して筒に詰めたもの。撃ち込んだ針に霧の雷が何度も落ち、地表まで崩す。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    rodL: 40, rodPct: 60,   // 雷の線の長さ / 雷の威力 (%)
    shot: { mode: "rod", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[14, 0]],
    awake: { name: "雷の長さ", key: "rodL", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 30, ashstone: 20, mistcrystal: 2 },
    up: rampCost(99, { fume: [2, 8] }),   // 霧だけ
  },
  /* ゼンマイ羽根 (サブウェポン。灰土・胞子茸・黒鉄鉱): 両翼のゼンマイが windSec 秒で巻ききり (撃っていない間は WIND_IDLE 倍の速さ)、
     巻いている間は翼の前 reach を小さく突く (威力 × WIND_POKE %)。巻ききって撃つと、両翼の前 reach を半径 windR で強く打つ (威力 × windMul %。game/neon-arms.js の windFire)。
     数字の色は鎖の鉤と同じ。覚醒で打つ広さが広がる。強化は錆鉄だけ */
  wind_spring: {
    slot: "wing", kind: "wind", popKind: "hook", art: "equip/wind_spring", icon: "equip/wind_spring_one",
    name: "ゼンマイ羽根",
    desc: "からくり時計のゼンマイを翼に積んだもの。じわじわ巻いて、ためた力を一気にほどいて打ちつける。",
    dmg: lvTable(9, 140), hz: 2, count: 1,
    reach: 24, windR: 10, windSec: 1.5, windMul: 300,   // 前へ届く長さ / ほどいて打つ半径 / 巻ききる秒 / ほどいて打つ威力 (%)
    shot: { mode: "wind", speed: 900, range: 80, r: 2, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "打つ広さ", key: "windR", per: 1, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashsoil: 30, spore: 20, blackiron: 2 },
    up: rampCost(99, { rust: [2, 8] }),   // 錆鉄だけ
  },
  /* 震源砲 (メインウェポン。瓦礫・鋳鉄・遺物): 前の shot.range 以内で最初に当たるブロックを撃ち、そこを震源に
     星の丸みにそって左右へ長さ quakeL の揺れを走らせる (同じ深さを横にまとめて削る。威力 × quakePct %: game/neon-arms.js の quakeFire)。
     数字の色はパイルバンカーと同じ。覚醒で揺れが長くなる。強化は鋳鉄だけ */
  gun_quake: {
    slot: "nose", kind: "quake", popKind: "pile", art: "equip/gun_quake",
    name: "震源砲",
    desc: "工場街の地震計をそのまま砲にしたもの。撃ち込んだ所を震源に、同じ深さの地層を横へ揺らして崩す。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    quakeL: 40, quakePct: 50,   // 揺れの片側の長さ / 揺れの威力 (%)
    shot: { mode: "quake", speed: 900, range: 120, r: 3, snd: "bomb/boom" },
    muzzles: [[14, 0]],
    awake: { name: "揺れの長さ", key: "quakeL", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rubble: 30, ironwork: 20, relic: 2 },
    up: rampCost(99, { ironwork: [2, 8] }),   // 鋳鉄だけ
  },
  /* 活字の判 (サブウェポン。灰土・鋳鉄・魔石): 撃つたびに左右の翼が交互に、翼の前 reach へ四角い判 (横の半分 stampW) を押しつけ、
     判の中をまとめて平らに削る (威力 × stampPct %: game/neon-arms.js の stampFire)。数字の色はチェーンソーと同じ。覚醒で判が広がる。強化は灰土だけ */
  stamp_type: {
    slot: "wing", kind: "stamp", popKind: "saw", art: "equip/stamp_type", icon: "equip/stamp_type_one",
    name: "活字の判",
    desc: "印刷所の鉛の活字を組んだ大きな判。翼の前のブロックへ四角く押しつけ、平らに削りとる。",
    dmg: lvTable(9, 140), hz: 2, count: 1,
    reach: 18, stampW: 8, stampPct: 60,   // 前へ届く長さ / 判の横の半分 / 威力 (%)
    shot: { mode: "stamp", speed: 900, range: 40, r: 2, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "判の広さ", key: "stampW", per: 1, pct: true },   // 覚醒 10 で 225%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashsoil: 30, ironwork: 10, magistone: 2 },
    up: rampCost(99, { ashsoil: [2, 8] }),   // 灰土だけ
  },
  /* 霧の写真機 (メインウェポン。煉瓦・煤・黒曜石): 撃つたびに機首の前 camAt へ四角い枠 (横の半分 camW・奥行きの半分 CAM_D) を写し、
     枠に写ったむき出しのブロックをまとめて削る (威力 × camPct %)。写った素材の種類が多いほど強い (1 種増えるごとに CAM_KIND %: game/neon-arms.js の cameraFire)。
     数字の色はプリズム砲と同じ。覚醒で枠が広がる。強化は煉瓦だけ */
  gun_camera: {
    slot: "nose", kind: "camera", popKind: "prism", art: "equip/gun_camera",
    name: "霧の写真機",
    desc: "霧の街の写真屋の蛇腹カメラ。フラッシュで四角く写したブロックをまとめて削る。写った素材の種類が多いほど強い。",
    dmg: lvTable(9, 150), hz: 1, count: 1,
    camAt: 34, camW: 20, camPct: 60,   // 写す枠のまんなかまでの長さ / 枠の横の半分 / 威力 (%)
    shot: { mode: "camera", speed: 900, range: 120, r: 3, snd: "gun/prism" },
    muzzles: [[14, 0]],
    awake: { name: "写す広さ", key: "camW", per: 2, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { brick: 30, soot: 20, obsidian: 2 },
    up: rampCost(99, { brick: [2, 8] }),   // 煉瓦だけ
  },
  /* 灰岩の水切り石 (サブウェポン。灰岩・瓦礫・魔石): 撃つたびに左右の翼が交互に平たい石を投げる。石は地面の上を跳ね、
     跳ねるたびにその所を削って星の丸みにそって先へ (skipHops 回。1 回ごとに威力が SKIP_FALL % に: game/neon-arms.js の skipFire)。
     数字の色はコーラルブーメランと同じ。覚醒で跳ねる数が増える。強化は瓦礫だけ */
  stone_skip: {
    slot: "wing", kind: "skip", popKind: "coral", art: "equip/stone_skip", icon: "equip/stone_skip_one",
    name: "灰岩の水切り石",
    desc: "霧の海の浜で拾う平たい灰岩。投げると地面の上を何度も跳ね、跳ねた所を次々に削る。",
    dmg: lvTable(9, 140), hz: 2, count: 1,
    skipHops: 3,   // 跳ねる数
    shot: { mode: "skip", speed: 900, range: 80, r: 2, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "跳ねる数", key: "skipHops", per: 1 },   // 覚醒 10 で 13 回
    neon: 1,   // ネオンの星の装備の印
    cost: { ashstone: 30, rubble: 20, magistone: 2 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* 機織りの杼砲 (メインウェポン。霧・灰岩・遺物): 撃つたびに機首の前を杼が横切って 1 段織り、その段 (横の半分 loomW) を点ごとに削る (威力 × loomPct %)。
     段は撃つたびに奥へ進み (LOOM_ROWS 段で手前へ戻る)、杼の向きは段ごとに折り返す (game/neon-arms.js の loomFire)。
     数字の色は歯車ボットと同じ。覚醒で織る幅が広がる。強化は霧だけ */
  gun_loom: {
    slot: "nose", kind: "loom", popKind: "gear", art: "equip/gun_loom",
    name: "機織りの杼砲",
    desc: "霧の街の織物工場の織機を小さくした砲。杼が前を何度も横切り、ブロックを一段ずつ平らに削り進む。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    loomAt: 26, loomW: 20, loomPct: 40,   // 手前の段までの長さ / 織る幅の半分 / 威力 (%)
    shot: { mode: "loom", speed: 900, range: 80, r: 3, snd: "blade/swing" },
    muzzles: [[14, 0]],
    awake: { name: "織る幅", key: "loomW", per: 2, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { fume: 30, ashstone: 20, relic: 2 },
    up: rampCost(99, { fume: [2, 8] }),   // 霧だけ
  },
  /* 鋼の独楽 (サブウェポン。錆鉄・胞子茸・霧晶): 撃つたびに左右の翼が交互に独楽を放つ。独楽は当たったブロックの上に降り、星の表面にそって
     回りながら進み、1 歩ごとに足もとを削る (topSpin 歩。威力 × topPct %: game/neon-arms.js の topFire・topsStep)。
     数字の色はチェーンソーと同じ。覚醒で長く回る。強化は錆鉄だけ */
  top_steel: {
    slot: "wing", kind: "top", popKind: "saw", art: "equip/top_steel", icon: "equip/top_steel_one",
    name: "鋼の独楽",
    desc: "霧の街の大道芸人の鋼の独楽。地面に降りると回りながら表面を進み、通った所を溝のように削る。",
    dmg: lvTable(9, 140), hz: 1, count: 1,
    topSpin: 12, topPct: 35,   // 回る歩数 / 1 歩の威力 (%)
    shot: { mode: "top", speed: 900, range: 80, r: 2, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "回る長さ", key: "topSpin", per: 2 },   // 覚醒 10 で 32 歩
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 30, spore: 20, mistcrystal: 2 },
    up: rampCost(99, { rust: [2, 8] }),   // 錆鉄だけ
  },
  /* 電信の打鍵砲 (メインウェポン。煤・真鍮管・霧晶): 撃つたびに 1 字ぶんの信号 (点と線) を、前の最初のブロックから奥へ打ち込む。
     点はその所を、線は長さ MORSE_DASH を削る (威力 × morsePct %: game/neon-arms.js の morseFire)。字は撃つたびに次へ進む。
     数字の色は導線ドリルと同じ。覚醒で打つ速さが上がる。強化は煤だけ */
  gun_morse: {
    slot: "nose", kind: "morse", popKind: "copper", art: "equip/gun_morse",
    name: "電信の打鍵砲",
    desc: "霧の街の電信局の打鍵機を砲にした。点と線の信号をブロックに打ちこみ、字の形に奥へ削り進む。",
    dmg: lvTable(9, 150), hz: 2, count: 1,
    morseAt: 26, morsePct: 40,   // 前にブロックが無いときの打ち始め / 威力 (%)
    shot: { mode: "morse", speed: 900, range: 80, r: 3, snd: "crystal/tap" },
    muzzles: [[16, 0]],
    awake: { name: "打つ速さ", key: "hz", per: 1 },   // 覚醒 10 で 1 秒に 12 字
    neon: 1,   // ネオンの星の装備の印
    cost: { soot: 30, pipe: 10, mistcrystal: 2 },
    up: rampCost(99, { soot: [2, 8] }),   // 煤だけ
  },
  /* 鉄の熊手 (サブウェポン。灰岩・緋木・黒鉄鉱): 撃つたびに左右の翼が交互に、前の最初のブロックの奥へ熊手の爪 rakeN 本を打ち込み、
     爪は船の側へかき寄せながら 1 歩ごとに削る (RAKE_STEPS 歩。威力 × rakePct %: game/neon-arms.js の rakeFire・rakesStep)。
     数字の色はワームボットと同じ。覚醒で爪が増える。強化は灰岩だけ */
  rake_iron: {
    slot: "wing", kind: "rake", popKind: "worm", art: "equip/rake_iron", icon: "equip/rake_iron_one",
    name: "鉄の熊手",
    desc: "霧の沼の泥さらいに使う鉄の熊手。爪をブロックの奥に打ちこみ、手前へかき寄せながら削り取る。",
    dmg: lvTable(9, 140), hz: 1, count: 1,
    rakeN: 3, rakePct: 35,   // 爪の数 / 1 歩の威力 (%)
    shot: { mode: "rake", speed: 900, range: 80, r: 2, spread: 0, jit: 0, snd: "blade/swing" },
    muzzles: [[10, -12], [10, 12]],
    awake: { name: "爪の数", key: "rakeN", per: 1 },   // 覚醒 10 で 13 本
    neon: 1,   // ネオンの星の装備の印
    cost: { ashstone: 30, redwood: 10, blackiron: 2 },
    up: rampCost(99, { ashstone: [2, 8] }),   // 灰岩だけ
  },
  /* 鉛玉の壺 (ボム。石畳・黒鉄鉱・遺物): はじけると、星の外側へ扇 (±fan rad) に pellets 粒の鉛玉を速さ lift で打ち上げる。
     鉛玉は重さで星へ落ちて当たる (覚醒の飛ぶもの awkShotAdd の grav。威力 × leadPct %: game/neon-arms.js の leadBoom)。数字の色は錆の瓶と同じ。覚醒で粒が増える。強化は煉瓦だけ */
  bomb_lead: {
    slot: "bomb", kind: "bomb", popKind: "rust", art: "equip/bomb_lead",
    name: "鉛玉の壺",
    desc: "鋳物工場の鉛玉を壺に詰めた。はじけると鉛玉が空へ打ち上がり、重さでまっすぐ落ちてきてブロックを砕く。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    pellets: 6, fan: 0.9, lift: 170, leadPct: 45,   // 粒の数 / 扇の広さ (rad) / 打ち上げる速さ / 威力 (%)
    awake: { name: "鉛玉の数", key: "pellets", per: 1, unit: "粒" },   // 覚醒 10 で 16 粒
    neon: 1,   // ネオンの星の装備の印
    cost: { cobble: 40, blackiron: 20, relic: 4 },
    up: rampCost(99, { brick: [1, 4] }),   // 煉瓦だけ
  },
  /* 蒸気釜 (ボム。石畳・煤・遺物): はじけた所に釜が残り、BOIL_GAP 秒ごとに まわり 4 方向へ長さ jetLen の蒸気を噴く (puffs 回)。
     蒸気の線のそば (BOIL_NEAR) のブロックに 威力 × jetPct % (game/neon-arms.js の boilers)。数字の色は連続発破と同じ。覚醒で噴く回数が増える。強化は灰岩だけ */
  bomb_boil: {
    slot: "bomb", kind: "bomb", popKind: "blast", art: "equip/bomb_boil",
    name: "蒸気釜",
    desc: "工場の小さな圧力釜。はじけた所に釜が残り、まわりへ何度も蒸気を噴き出して、ブロックを吹き飛ばす。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    puffs: 4, jetLen: 40, jetPct: 50,   // 噴く回数 / 蒸気の長さ / 威力 (%)
    awake: { name: "噴く回数", key: "puffs", per: 1, unit: "回" },   // 覚醒 10 で 14 回
    neon: 1,   // ネオンの星の装備の印
    cost: { cobble: 40, soot: 40, relic: 4 },
    up: rampCost(99, { ashstone: [1, 4] }),   // 灰岩だけ
  },
  /* 爆竹 (ボム。白亜・赤葉・霧の核): はじけた所から爆竹が鳴りだし、CRACK_GAP 秒ごとに半径 crackR ではじけては (威力 × crackPct %)、
     近くのむき出しのブロックへ跳んで pops 回まで鳴る (game/neon-arms.js の crackers)。数字の色は時限砲と同じ。覚醒で鳴る回数が増える。強化は灰だけ */
  bomb_cracker: {
    slot: "bomb", kind: "bomb", popKind: "tick", art: "equip/bomb_cracker",
    name: "爆竹",
    desc: "裏通りの祭りの爆竹を束ねた。はじけるとパチパチ鳴りながら跳ねまわり、まわりのブロックを少しずつ砕く。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    pops: 5, crackR: 8, crackPct: 50,   // 鳴る回数 / 1 回の半径 / 威力 (%)
    awake: { name: "鳴る回数", key: "pops", per: 1, unit: "回" },   // 覚醒 10 で 15 回
    neon: 1,   // ネオンの星の装備の印
    cost: { chalk: 40, redleaf: 20, mistcore: 2 },
    up: rampCost(99, { ash: [1, 4] }),   // 灰だけ
  },
  /* ドミノの箱 (ボム。緋木・汚泥・黒曜石): はじけると、星の地面に沿って左右へドミノが倒れていく。DOMINO_GAP 秒ごとに DOMINO_STEP 進み、
     その場の地面を半径 domR 削る (威力 × domPct %)。tiles 枚ぶん進むか、段差が高すぎると止まる (game/neon-arms.js の dominos)。数字の色は連続発破と同じ。覚醒で札が増える。強化は煤煙だけ */
  bomb_domino: {
    slot: "bomb", kind: "bomb", popKind: "blast", art: "equip/bomb_domino",
    name: "ドミノの箱",
    desc: "おもちゃ屋の倉庫で見つけた鋼の札の箱。はじけると札が地面に沿って左右へ倒れていき、地表をなめるように削る。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    tiles: 10, domR: 9, domPct: 45,   // 倒れる札の数 (片側) / 削る半径 / 威力 (%)
    awake: { name: "札の数", key: "tiles", per: 2, unit: "枚" },   // 覚醒 10 で 30 枚
    neon: 1,   // ネオンの星の装備の印
    cost: { redwood: 40, sludge: 20, obsidian: 4 },
    up: rampCost(99, { smog: [1, 4] }),   // 煤煙だけ
  },
  /* 鉄の錨 (ボム。瓦礫・黒鉄・霧晶): はじけると、錨が星の中心へ向かって沈んでいく。ANCHOR_GAP 秒ごとに ANCHOR_STEP 沈み、
     その場を半径 anchorR 削る (威力 × anchorPct %)。sink の深さまで沈むと、底で大きく削る (game/neon-arms.js の anchors)。数字の色は岩盤ハンマーと同じ。覚醒で深く沈む。強化はスレートだけ */
  bomb_anchor: {
    slot: "bomb", kind: "bomb", popKind: "hammer", art: "equip/bomb_anchor",
    name: "鉄の錨",
    desc: "沈んだ蒸気船から引き上げた錨。はじけると錨が星の奥へまっすぐ沈み、通り道を削って底で大きく砕く。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    sink: 80, anchorR: 9, anchorPct: 50,   // 沈む深さ / 削る半径 / 威力 (%)
    awake: { name: "沈む深さ", key: "sink", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { rubble: 40, blackiron: 20, mistcrystal: 2 },
    up: rampCost(99, { slate: [1, 4] }),   // スレートだけ
  },
  /* 霧の渦玉 (ボム。霧・胞子茸・黒曜石): はじけた所に渦が巻き、渦の輪が半径 vortexR から中心へ縮みながら、輪の上を削っていく
     (威力 × vortexPct %。game/neon-arms.js の vorts)。数字の色は水鉄砲と同じ。覚醒で渦が大きくなる。強化は霧だけ */
  bomb_vortex: {
    slot: "bomb", kind: "bomb", popKind: "water", art: "equip/bomb_vortex",
    name: "霧の渦玉",
    desc: "霧の海の渦を硝子玉に閉じこめた。はじけると大きな渦が巻き、外側から中心へ向かってブロックを削りこむ。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    vortexR: 40, vortexPct: 45,   // 渦の半径 / 威力 (%)
    awake: { name: "渦の大きさ", key: "vortexR", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { fume: 40, spore: 30, obsidian: 2 },
    up: rampCost(99, { fume: [1, 4] }),   // 霧だけ
  },
  /* 煤の煙玉 (ボム。煤・煉瓦・魔石): はじけた所から煙の輪が半径 smokeR まで広がりながら、輪の上を削っていく
     (威力 × smokePct %。game/neon-arms.js の smokes)。数字の色は土爆弾と同じ。覚醒で輪が大きくなる。強化は煤だけ */
  bomb_smoke: {
    slot: "bomb", kind: "bomb", popKind: "bomb", art: "equip/bomb_smoke",
    name: "煤の煙玉",
    desc: "工場街の煙突掃除が使う煤の玉。はじけると煙の輪がもくもくと広がり、輪の縁でブロックを崩していく。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    smokeR: 40, smokePct: 50,   // 輪の半径 / 威力 (%)
    awake: { name: "輪の大きさ", key: "smokeR", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { soot: 40, brick: 20, magistone: 2 },
    up: rampCost(99, { soot: [1, 4] }),   // 煤だけ
  },
  /* 十字路の信号玉 (ボム。錆鉄・灰岩・遺物): はじけた所から、上下左右の 4 本の道へ爆風が長さ crossL まで走り、道の上を削る
     (威力 × crossPct %。丸い爆発より細く長く届く。game/neon-arms.js の crossBoom)。数字の色は土爆弾と同じ。覚醒で道が長くなる。強化は灰岩だけ */
  bomb_cross: {
    slot: "bomb", kind: "bomb", popKind: "bomb", art: "equip/bomb_cross",
    name: "十字路の信号玉",
    desc: "霧の下町の四つ辻に立つ信号を玉にしたもの。はじけると十字に爆風が走り、まっすぐ長くブロックを崩す。",
    dmg: lvTable(9, 160), hz: 1, radius: 10, throwV: 90, range: 420, count: 1,
    crossL: 40, crossPct: 50,   // 道の長さ / 威力 (%)
    awake: { name: "道の長さ", key: "crossL", per: 4, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 40, ashstone: 30, relic: 2 },
    up: rampCost(99, { ashstone: [2, 8] }),   // 灰岩だけ
  },
  /* 鉄格子の玉 (ボム。瓦礫・煤煙・黒鉄鉱): はじけた所を中心に、縦横 GRATE_PT ごとの点の網 (半分の大きさ grateS) を一度に削る
     (威力 × gratePct %。丸い爆発より薄く広く、四角い面をまとめて傷める。game/neon-arms.js の grateBoom)。数字の色は連続発破と同じ。覚醒で網が広がる。強化は瓦礫だけ */
  bomb_grate: {
    slot: "bomb", kind: "bomb", popKind: "blast", art: "equip/bomb_grate",
    name: "鉄格子の玉",
    desc: "工場街の排水口の鉄格子を丸めて玉にしたもの。はじけると四角い網が広がり、面ごとまとめて傷める。",
    dmg: lvTable(9, 160), hz: 1, radius: 8, throwV: 90, range: 420, count: 1,
    grateS: 20, gratePct: 40,   // 網の半分の大きさ / 威力 (%)
    awake: { name: "網の広さ", key: "grateS", per: 2, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rubble: 30, smog: 30, blackiron: 2 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* 張り綱の玉 (ボム。錆鉄・汚泥・遺物): はじけるたびに、同じ船がひとつ前にはじけさせた所 (少し前まで・長さ tetherL 以内) と綱でつなぎ、
     綱の上をまとめて削る (威力 × tetherPct %: game/neon-arms.js の tetherBoom)。2 つの爆発のあいだを切り通す。数字の色は土爆弾と同じ。覚醒で綱が長くなる。強化は錆鉄だけ */
  bomb_tether: {
    slot: "bomb", kind: "bomb", popKind: "blast", art: "equip/bomb_tether",
    name: "張り綱の玉",
    desc: "港の船を舫う綱を鉄の玉に巻きつけたもの。はじけると前にはじけた所と綱でつながり、そのあいだを切り通す。",
    dmg: lvTable(9, 160), hz: 1, radius: 8, throwV: 90, range: 420, count: 1,
    tetherL: 120, tetherPct: 50,   // 綱でつなぐ長さ / 綱の威力 (%)
    awake: { name: "綱の長さ", key: "tetherL", per: 12, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 30, sludge: 10, relic: 2 },
    up: rampCost(99, { rust: [2, 8] }),   // 錆鉄だけ
  },
  /* 導火線の玉 (ボム。煤・煤煙・遺物): はじけると、そこから導火線が星の中心の側へくねくねと燃え進み、
     FUSE_STEP ごとに少し間をあけて小さく爆ぜる (長さ fuseLen・威力 × fusePct %: game/neon-arms.js の fuseBoom)。数字の色は時限砲と同じ。覚醒で導火線が長くなる。強化は煤だけ */
  bomb_fuse: {
    slot: "bomb", kind: "bomb", popKind: "tick", art: "equip/bomb_fuse",
    name: "導火線の玉",
    desc: "鉱山の発破に使う長い導火線を巻いた鉄の玉。はじけると導火線が地中をくねくねと燃え進み、次々に小さく爆ぜる。",
    dmg: lvTable(9, 160), hz: 1, radius: 8, throwV: 90, range: 420, count: 1,
    fuseLen: 120, fusePct: 40,   // 導火線の長さ / 1 点の威力 (%)
    awake: { name: "導火線の長さ", key: "fuseLen", per: 12, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { soot: 30, smog: 20, relic: 2 },
    up: rampCost(99, { soot: [2, 8] }),   // 煤だけ
  },
  /* ぜんまいの玉 (ボム。瓦礫・灰岩・魔石): はじけると、巻いたぜんまいがほどけるように渦巻きが外へ広がり、
     渦の上の点が少しずつ間をあけて小さく爆ぜる (長さ springLen・威力 × springPct %: game/neon-arms.js の springBoom)。数字の色は歯車ボットと同じ。覚醒で渦巻きが長くなる。強化は瓦礫だけ */
  bomb_spring: {
    slot: "bomb", kind: "bomb", popKind: "gear", art: "equip/bomb_spring",
    name: "ぜんまいの玉",
    desc: "時計職人が作った、ぜんまいを固く巻いた玉。はじけるとぜんまいがほどけ、渦巻きの形に次々と爆ぜて広がる。",
    dmg: lvTable(9, 160), hz: 1, radius: 8, throwV: 90, range: 420, count: 1,
    springLen: 110, springPct: 40,   // 渦巻きの長さ / 1 点の威力 (%)
    awake: { name: "渦巻きの長さ", key: "springLen", per: 11, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rubble: 30, ashstone: 20, magistone: 2 },
    up: rampCost(99, { rubble: [2, 8] }),   // 瓦礫だけ
  },
  /* からくり蜘蛛 (ボット。緋木・煤・霧の核): 糸巻きは持ち主のそばを回り、蜘蛛が糸を垂らして、持ち主から silk 以内のむき出しのブロックへ這っていく (速さ crawl)。
     着いたら 1 秒に hz 回かむ (半径 biteR: game/neon-arms.js の spiderStep)。ボットなので耐久は使わない。数字の色はからくり梟と同じ。覚醒で糸が長くなる。強化は真鍮管だけ */
  bot_spider: {
    slot: "bot", kind: "bot", popKind: "owl", art: "equip/bot_spider",
    name: "からくり蜘蛛",
    desc: "時計職人が作った真鍮の蜘蛛。糸を垂らしてブロックへ降り、這いまわりながら端からかじっていく。",
    dmg: lvTable(8, 130), hz: 3, silk: 80, crawl: 90, biteR: 7, speed: 220,   // 糸の長さ / 這う速さ / かむ半径
    spider: 1,
    awake: { name: "糸の長さ", key: "silk", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { redwood: 40, soot: 40, mistcore: 2 },
    up: rampCost(99, { pipe: [1, 4] }),   // 真鍮管だけ
  },
  /* パイプオルガン (ボット。灰岩・光る鈴・黒曜石): 持ち主のそばを回り、1 秒に hz 回、音の輪を出す。輪は ORGAN_SPEED で ringR まで広がり、
     輪の縁にふれたブロックに 1 回ずつ当てる (game/neon-arms.js の organs)。ボットなので耐久は使わない。数字の色は霧笛砲と同じ。覚醒で輪が広がる。強化は煤だけ */
  bot_organ: {
    slot: "bot", kind: "bot", popKind: "horn", art: "equip/bot_organ",
    name: "パイプオルガン",
    desc: "霧の聖堂の小さなパイプオルガン。音の輪が広がって、輪にふれたブロックを順に震わせて崩す。",
    dmg: lvTable(8, 130), hz: 1, ringR: 60, speed: 220,   // 音の輪の広さ
    organ: 1,
    awake: { name: "音の輪の広さ", key: "ringR", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashstone: 40, glowbell: 20, obsidian: 4 },
    up: rampCost(99, { soot: [1, 4] }),   // 煤だけ
  },
  /* 鉄球ボット (ボット。錆鉄・黒鉄鉱・黒曜石): 滑車は持ち主のそばを回り、長さ rope の鎖で下 (星の中心のほう) に吊った鉄球を、振れ幅 amp で振る。
     1 秒に hz 回、鉄球のいる所で半径 ballR を削る (game/neon-arms.js の pendStep)。ボットなので耐久は使わない。
     数字の色は土鈴ボットと同じ。覚醒で鉄球が大きくなる。強化は霧だけ */
  bot_pend: {
    slot: "bot", kind: "bot", popKind: "bell", art: "equip/bot_pend",
    name: "鉄球ボット",
    desc: "取り壊し屋の鉄球を小さな滑車に吊った。振り子のように揺れる鉄球が、下のブロックを叩き崩す。",
    dmg: lvTable(8, 130), hz: 3, rope: 40, amp: 1.1, swingHz: 2.6, ballR: 9, speed: 220,   // 鎖の長さ / 振れ幅 (rad) / 振る速さ (rad/秒) / 鉄球の半径
    pend: 1,
    awake: { name: "鉄球の大きさ", key: "ballR", per: 1, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { rust: 40, blackiron: 30, obsidian: 4 },
    up: rampCost(99, { fume: [2, 8] }),   // 霧だけ
  },
  /* 鬼火のランタン (ボット。光る鈴・煤・霧の核): ランタンは持ち主のそばを回り、鬼火が持ち主の下 wispDeep の所を中心に、横 wispSpan の 8 の字に飛ぶ。
     鬼火は地面の中もすり抜け、1 秒に hz 回、重なったブロックを半径 wispR 削る (埋まったブロックにも当たる: game/neon-arms.js の wispStep)。ボットなので耐久は使わない。
     数字の色はフロストレイと同じ。覚醒で 8 の字が広がる。強化は胞子茸だけ */
  bot_wisp: {
    slot: "bot", kind: "bot", popKind: "ice", art: "equip/bot_wisp",
    name: "鬼火のランタン",
    desc: "霧の墓地で拾った古いランタン。中の青い鬼火が地面をすり抜けて飛びまわり、埋まったブロックを内側から焼く。",
    dmg: lvTable(8, 130), hz: 3, wispR: 10, wispDeep: 40, wispSpan: 40, wispSpin: 2.4, speed: 220,   // 焼く半径 / 持ち主からの深さ / 8 の字の幅 / 飛ぶ速さ (rad/秒)
    wisp: 1,
    awake: { name: "鬼火の飛ぶ広さ", key: "wispSpan", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { glowbell: 30, soot: 30, mistcore: 2 },
    up: rampCost(99, { spore: [1, 4] }),   // 胞子茸だけ
  },
  /* ネオンクラゲ (ボット。色ガラス・霧・魔石): 持ち主のそばをふわふわ回り、1 秒に hz 回、星の中心のほうへ tent 本の触手 (長さ tentL) をのばす。
     触手は TENT_STEP ごとに半径 tentR を刺す (埋まったブロックにも当たる: game/neon-arms.js の jellyStep)。ボットなので耐久は使わない。数字の色はマッシュルームボムと同じ。覚醒で触手が伸びる。強化は煉瓦だけ */
  bot_jelly: {
    slot: "bot", kind: "bot", popKind: "poison", art: "equip/bot_jelly",
    name: "ネオンクラゲ",
    desc: "霧の海に浮かぶ、ネオンのように光るクラゲ。光る触手を星の奥へのばし、触れたブロックを刺してしびれさせる。",
    dmg: lvTable(8, 130), hz: 2, tent: 3, tentL: 48, tentR: 5, speed: 220,   // 触手の数 / 長さ / 刺す半径
    jelly: 1,
    awake: { name: "触手の長さ", key: "tentL", per: 14, pct: true },   // 覚醒 10 で 240%
    neon: 1,   // ネオンの星の装備の印
    cost: { glass: 30, fume: 30, magistone: 2 },
    up: rampCost(99, { brick: [1, 4] }),   // 煉瓦だけ
  },
  /* 鏡の人形 (ボット。煤煙・錆鉄・遺物): 持ち主のそばを回り、1 秒に hz 回、まわり range のむき出しのブロックを 1 つ叩く (半径 mirHit)。
     同時に、持ち主の向きの線で左右に映した所も叩く (game/neon-arms.js の mirrorStep)。ボットなので耐久は使わない。数字の色はフロストレイと同じ。覚醒で叩く所が大きくなる。強化は灰岩だけ */
  bot_mirror: {
    slot: "bot", kind: "bot", popKind: "ice", art: "equip/bot_mirror",
    name: "鏡の人形",
    desc: "霧の街の見世物小屋にいた、手鏡を持つ陶器の人形。叩いたブロックを鏡に映し、反対側の壁も同じように崩す。",
    dmg: lvTable(8, 130), hz: 3, range: 110, mirHit: 6, speed: 220,   // 探す広さ / 叩く半径
    mirror: 1,
    awake: { name: "映す大きさ", key: "mirHit", per: 1, pct: true },   // 覚醒 10 で 267%
    neon: 1,   // ネオンの星の装備の印
    cost: { smog: 30, rust: 20, relic: 2 },
    up: rampCost(99, { ashstone: [1, 4] }),   // 灰岩だけ
  },
  /* ネオンの蛾 (ボット。緋葉・色ガラス・霧晶): 持ち主のまわりを 8 の字に舞い、まわり range のむき出しのブロックを見つけると飛んでいって、
     1 秒に hz 回、半径 dustR に鱗粉をまいて削る (威力 × dustPct %。広く浅く。game/neon-arms.js の mothStep)。ボットなので耐久は使わない。
     数字の色は花火と同じ。覚醒で鱗粉の広さが広がる。強化は緋葉だけ */
  bot_moth: {
    slot: "bot", kind: "bot", popKind: "fruit", art: "equip/bot_moth",
    name: "ネオンの蛾",
    desc: "ガス灯に集まる大きな蛾。羽にネオンの模様が光る。ブロックのまわりを舞い、鱗粉をまいて広く削る。",
    dmg: lvTable(8, 130), hz: 3, range: 110, dustR: 10, dustPct: 60, speed: 240,   // 探す広さ / 鱗粉の半径 / 威力 (%)
    moth: 1,
    awake: { name: "鱗粉の広さ", key: "dustR", per: 1, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { redleaf: 30, glass: 20, mistcrystal: 2 },
    up: rampCost(99, { redleaf: [1, 4] }),   // 緋葉だけ
  },
  /* 伝書鳩 (ボット。胞子茸・緋木・遺物): 持ち主のそばで待ち、まわり range のむき出しのブロックのうち遠いものへ手紙を運んで、
     着いたら半径 letterR を削り、持ち主のもとへ帰ってくる (行って帰るまで次は飛ばない。game/neon-arms.js の pigeonStep)。ボットなので耐久は使わない。
     数字の色は花火と同じ。覚醒で手紙のはじける広さが広がる。強化は灰土だけ */
  bot_pigeon: {
    slot: "bot", kind: "bot", popKind: "fruit", art: "equip/bot_pigeon",
    name: "伝書鳩",
    desc: "霧の街の屋根から屋根へ手紙を運ぶ鳩。遠くの壁まで飛んでいき、手紙をはじけさせて削ってから戻ってくる。",
    dmg: lvTable(8, 130), hz: 1, range: 160, letterR: 10, speed: 300,   // 探す広さ / 手紙のはじける半径
    pigeon: 1,
    awake: { name: "手紙の広さ", key: "letterR", per: 1, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { spore: 30, redwood: 20, relic: 2 },
    up: rampCost(99, { ashsoil: [2, 8] }),   // 灰土だけ
  },
  /* 測量の望遠鏡 (ボット。霧・灰岩・霧晶): 持ち主のそばを回り、1 秒に hz 回、まわり range のむき出しのブロックのうち
     いちばん残りの HP が多いものを狙い撃つ (半径 scopeR・威力 × scopeMul %。game/neon-arms.js の scopeStep)。硬いブロックほど先に崩す。
     ボットなので耐久は使わない。数字の色は砲台ボットと同じ。覚醒で見通す広さが広がる。強化は煤煙だけ */
  bot_scope: {
    slot: "bot", kind: "bot", popKind: "turret", art: "equip/bot_scope",
    name: "測量の望遠鏡",
    desc: "時計塔の測量技師が使っていた真鍮の望遠鏡。いちばん硬いブロックを見つけて、光で撃ち抜く。",
    dmg: lvTable(8, 130), hz: 1, range: 200, scopeR: 6, scopeMul: 220, speed: 220,   // 見通す広さ / 撃ち抜く半径 / 威力 (%)
    scopeBot: 1,
    awake: { name: "見通す広さ", key: "range", per: 20, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { fume: 30, ashstone: 20, mistcrystal: 2 },
    up: rampCost(99, { smog: [2, 8] }),   // 煤煙だけ
  },
  /* ネオンの蝸牛 (ボット。胞子茸・汚泥・霧晶): 持ち主から range 以内のむき出しのブロックに取り付き、1 秒に hz 回いまの所をかじって
     となりのむき出しのブロックへ這って移る (表面にそって進む)。通った跡の粘液は、這うたびに威力 × slimePct % で削る (game/neon-arms.js の snailStep)。
     ボットなので耐久は使わない。数字の色はからくり梟と同じ。覚醒で這う広さが広がる。強化は灰岩だけ */
  bot_snail: {
    slot: "bot", kind: "bot", popKind: "owl", art: "equip/bot_snail",
    name: "ネオンの蝸牛",
    desc: "霧の沼に棲む蝸牛を真似たからくり。光る殻を背負ってブロックの表面を這い、粘液の跡ごと少しずつ崩す。",
    dmg: lvTable(8, 130), hz: 3, range: 160, slimePct: 25, speed: 160,   // 這う広さ / 粘液の威力 (%)
    snailBot: 1,
    awake: { name: "這う広さ", key: "range", per: 16, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { spore: 30, sludge: 10, mistcrystal: 2 },
    up: rampCost(99, { ashstone: [2, 8] }),   // 灰岩だけ
  },
  /* 鉄の騎士駒 (ボット。黒鉄鉱・灰土・霧晶): 持ち主から range 以内のブロックに取り付き、1 秒に hz 回、チェスの騎士の跳び方 (前へ 2・横へ 1) で
     となりのブロックを飛び越えて跳び移り、着いた所を突く (game/neon-arms.js の knightStep)。ボットなので耐久は使わない。
     数字の色はパイルバンカーと同じ。覚醒で跳ぶ広さが広がる。強化は黒鉄鉱だけ */
  bot_knight: {
    slot: "bot", kind: "bot", popKind: "pile", art: "equip/bot_knight",
    name: "鉄の騎士駒",
    desc: "霧の街の公園の大きなチェス盤から抜け出した鋳鉄の騎士。ブロックを飛び越えて跳び移り、着いた所を突く。",
    dmg: lvTable(8, 130), hz: 2, range: 160, speed: 200,   // 跳ぶ広さ
    knightBot: 1,
    awake: { name: "跳ぶ広さ", key: "range", per: 16, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { blackiron: 30, ashsoil: 20, mistcrystal: 2 },
    up: rampCost(99, { blackiron: [2, 8] }),   // 黒鉄鉱だけ
  },
  /* 鑿の石工 (ボット。灰土・煤煙・黒曜石): 持ち主から range 以内で、まわりに空気の面がいちばん多い (いちばん出っぱった) むき出しのブロックへ行き、
     1 秒に hz 回、鑿で削る。面が 1 つ増えるごとに CHISEL_FACE だけ強く削る (game/neon-arms.js の chiselStep)。ボットなので耐久は使わない。
     数字の色は岩盤ハンマーと同じ。覚醒で見わたす広さが広がる。強化は灰土だけ */
  bot_chisel: {
    slot: "bot", kind: "bot", popKind: "hammer", art: "equip/bot_chisel",
    name: "鑿の石工",
    desc: "霧の街の聖堂を彫った石工の人形。いちばん出っぱった所を見つけては、鑿と槌で平らに削っていく。",
    dmg: lvTable(8, 130), hz: 2, range: 150, speed: 200,   // 見わたす広さ
    chiselBot: 1,
    awake: { name: "見わたす広さ", key: "range", per: 15, pct: true },   // 覚醒 10 で 200%
    neon: 1,   // ネオンの星の装備の印
    cost: { ashsoil: 30, smog: 20, obsidian: 2 },
    up: rampCost(99, { ashsoil: [2, 8] }),   // 灰土だけ
  },
};
for (const k in EQUIPS) EQUIPS[k].key = k;

// 強化の段 (Lv 1〜)。持っていない装備は Lv 1 として扱う。段の数は威力の表 (回収の装備は回収範囲の表) の長さ
const weaponMaxLv = e => (e.dmg || e.grab || e.pow).length;   // (化石ボットは pow の表)
const weaponLv = e => clamp(Math.floor(state.wlv[e.key]) || 1, 1, weaponMaxLv(e));
// 1回の威力 (1 以上の整数)。lv を省くといまの段。攻撃しない装備 (フラワーボット) は 0
/* 宝石 (鉄芯晶) の分の上乗せ (data/gem.js の gemApply が書き直す。挿していなければ 0)。
   どの武器の威力にも足す固定値なので、硬い装甲に効く */
let gemAddDmg = 0;
/* 自機のレベルで攻撃力が上がる (ユーザーの指示: レベルアップで攻撃力・耐久・積載量のすべてを増やす。前は「レベルで威力は上がらない」だった)。
   レベル 1 つごとに、どの武器の威力も LV_DMG_PCT % ずつ (自機とサブ機・ボット・ボムの全部。強化の段の表の威力に上乗せする)。
   上乗せは切り上げ = Lv2 からは、威力の小さい武器 (強化していないスターター・ドリルの 1 など) でも少なくとも 1 上がる。整数のかけ算だけで数える (小数の誤差で 1 ずれないように)。
   宝石 (鉄芯晶) の固定値はそのあとに足す。大水晶の装甲は越えない (game/crystal.js の crystalHit が装甲までに止める = 1 ずつのまま)。
   me = 自機のレベル (省くといまのレベル。見積もり用: tools/check.js の「10. バランス」) */
const LV_DMG_PCT = 2;
const lvDmg = (d, me) => d + Math.ceil(d * LV_DMG_PCT * (Math.max(1, me || state.lv) - 1) / 100);
const weaponDmg = (e, lv, me) => e.dmg ? lvDmg(e.dmg[(lv || weaponLv(e)) - 1], me) + gemAddDmg : 0;
// 覚醒の数 (強化の段が AWAKE_EVERY の倍数に届くごとに 1)。lv を省くといまの段
const AWAKE_EVERY = 10;
const weaponAwake = (e, lv) => e.awake ? Math.floor((lv || weaponLv(e)) / AWAKE_EVERY) : 0;
const weaponMaxAwake = e => e.awake ? Math.floor(weaponMaxLv(e) / AWAKE_EVERY) : 0;
/* 覚醒する段の強化 (Lv 10n − 1 → 10n) は、素材ではなくフラグメントだけで払う (ユーザーの指示)。覚醒 n 回目の値段 = AWAKE_FRAG[n − 1]
   up の表のその段を { frag: 個数 } に置きかえる (強化の費用の表の中で、FRAG_KEY だけは素材ではなく state.frag)。
   フラグメントの使い道はサブ機 (data/station.js の SUB_COSTS) と分け合うので、星核までに出せる数 (check.js の「10. バランス」) と合わせて決める */
const FRAG_KEY = "frag";
/* 値段はかなり高く (ユーザーの声「フラグメントの必要個数はかなり多く」: 前は 500 → 950。1 つの武器の覚醒しきりで 7,250 → 17,720)。
   最終バランス (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・フラグメントもフルに活用): 大水晶から 1 回に出る数を掘り進んだ地層ごとに (data/station.js の
   FRAG_YIELDS: 地表 1 → 浅い層 3 → 深い層から 6。ユーザーの声「序盤のフラグメントが余りすぎ」)、星全部の素材を持ち帰って出るフラグメント (約 55 万。深い層の装備を足したとき深い層からを 6 に) の 9 割ほどで、
   全部の武器の覚醒しきり・化石ボットの進化しきり・サブ機・スキルが払えるようにした (星核までには 約 21 万 = 5 割ほど。よく使う武器から先に)。check.js の「10. バランス」が、使い道の合計と星全部のフラグメントを比べる。
   あとの覚醒をあまり高くすると、深い所 (フラグメントが少ししか出ない) で強化が止まる。
   蒸気ドリル (組み合わせの装備) を足したとき、武器が 1 つ増えた分だけ 1 割弱下げた (17,720 → 16,650。星全部のフラグメントに収まるように) */
const AWAKE_FRAG = [600, 780, 950, 1180, 1400, 1700, 1980, 2300, 2680, 3080];
/* ---------- 覚醒の段 (ユーザーの指示: 覚醒 3 回目・6 回目・最大の覚醒で、見た目が大きく変わり、攻撃の追加効果が付く) ----------
   awakeTier(e) = 0 (覚醒 0〜2) / 1 (覚醒 3〜5) / 2 (覚醒 6〜9) / 3 (最大の覚醒)。毎フレーム呼んでよい (何も作らない)
   絵は段ごとに別のアセット "<art>_a1" / "_a2" / "_a3" (js/svg/awake-equip.js・awake-nature.js・awake-fossil.js)。equipArt / equipIcon が段の名前を返す
   追加効果は装備の awk[段 − 1] = { name: 効果の名前, desc: 小さな解説, …数字 }。段が上がっても、前の段の効果はそのまま残る (足していく)。効果は game/awake.js
   desc = 強化の詳細のバッジに出す、わかりやすい小さな解説 (ユーザーの指示)。12 字まで・数字は書かない・どれも別の文 (check.js の「5. 抜け」が見る)
   mul = 武器の威力の何倍か (整数に丸めて 1 以上) / r = 半径 / cd = 何秒ごとか (ワールド単位・秒) */
const AWAKE_TIERS = [3, 6, 10];
/* 化石ボットの進化 (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も): 30 段のうち Lv10・20・30 が進化 (覚醒 1・2・3 回目が そのまま段 1・2・3)。
   進化の値段 (フラグメント) */
const FOS_TIERS = [1, 2, 3];
const FOS_EVO_FRAG = [2000, 3600, 5600];
for (const k in EQUIPS) if (EQUIPS[k].fossil) Object.assign(EQUIPS[k], { tiers: FOS_TIERS, awakeFrag: FOS_EVO_FRAG });
// 装備ごとの覚醒のしくみ (化石ボットは進化の表。ほかは武器の表): 見た目が変わる覚醒の数 / 覚醒 n 回目の値段
const awakeTiers = e => e.tiers || AWAKE_TIERS;
const awakeFragAt = (e, n) => (e.awakeFrag || AWAKE_FRAG)[n - 1];
// 画面の言葉: 武器は「覚醒」、化石ボットは「進化」
const awakeWord = e => e.fossil ? "進化" : "覚醒";
for (const k in EQUIPS){
  const e = EQUIPS[k];
  if (e.awake) for (let a = 1; a * AWAKE_EVERY <= weaponMaxLv(e); a++) e.up[a * AWAKE_EVERY - 2] = { [FRAG_KEY]: awakeFragAt(e, a) };
}
function awakeTier(e, lv){
  if (!e || !e.awk) return 0;
  const a = weaponAwake(e, lv), T = awakeTiers(e);
  return a >= T[2] ? 3 : a >= T[1] ? 2 : a >= T[0] ? 1 : 0;
}
const equipArt = (e, lv) => e.art + AWK_SUFFIX[awakeTier(e, lv)];
const equipIcon = (e, lv) => (e.icon || e.art) + AWK_SUFFIX[awakeTier(e, lv)];
const AWK = {
  drill_starter: [{ name: "衝撃波", desc: "削った所から衝撃の輪", every: 6, r: 18, mul: 2 },                        // 6 回当てるごとに、削っている所から衝撃の輪
    { name: "ツインドリル", desc: "ドリルの穂先が増える", bits: [[21, -4.5, 8], [21, 4.5, 8]], bitK: 1 },                      // ドリルが 2 本 ([前, 横, 半径] ワールド単位。絵のビットの位置 (svg/awake-equip.js) と合わせる。まんなかは重なって何度も当たる)
    { name: "トライドリル", desc: "穂先がもっと増える", bits: [[23.5, -10.2, 8.5], [23.5, 10.2, 8.5], [25, 0, 6]] }], // 3 本 (左右の金の腕の先と、まんなかの大きな 1 本。先は重なる)
  gun_water: [{ name: "水しぶき", desc: "当たった所にしぶき", r: 12, mul: 0.5 },                                    // 当たった所のまわりにしぶき
    { name: "アクアキャノン", desc: "ときどき大きな水の弾", cd: 1, r: 8, speed: 560, range: 360, pierce: 3, mul: 4 },   // 大きな水の弾 (ブロックを 3 つ貫く)
    { name: "水素爆発", desc: "当たった所で大爆発", cd: 1.6, r: 36, mul: 6 }],                                       // 当たった所で水素が爆発する
  ray_ice: [{ name: "冷気の爆ぜ", desc: "光線の先で冷気がはじける", r: 16, mul: 1, freeze: 4 },                            // 光線の先で冷気がはじけ、まわりを凍らせる
    { name: "分光", desc: "光線が先で枝分かれ", n: 2, ang: 0.5, len: 90, pierce: 2 },                                      // 光線の先で 2 本に分かれる
    { name: "絶対零度", desc: "大きな冷気の爆発で凍る", cd: 2.5, r: 44, mul: 3, freeze: 5 }],                            // 光線の先で大きな冷気の爆発 (まわりを全部凍らせる)
  blade_leaf: [{ name: "木の葉手裏剣", desc: "切る間、手裏剣が飛ぶ", n: 1, cd: 0.45, r: 4, speed: 380, range: 150, pierce: 2, mul: 1 },   // 切っている間、葉の手裏剣を前へ飛ばす
    { name: "つむじ風", desc: "まわりに葉の風が舞う", cd: 2.2, r: 38, mul: 1.5 },                                      // 機体のまわりに木の葉のつむじ風
    { name: "大輪斬", desc: "大きな刃の輪を飛ばす", cd: 1.8, r: 13, speed: 300, range: 230, pierce: 8, mul: 3 }],     // 大きな刃の輪を前へ飛ばす (8 つ貫く)
  gun_sand: [{ name: "砂つぶて", desc: "弾からつぶてが飛び散る", n: 2, r: 3, speed: 200, range: 60, mul: 0.6 },          // 弾がはじけると、つぶてが飛び散る
    { name: "砂嵐", desc: "前に砂嵐がしばらく吹く", cd: 2.5, r: 26, sec: 2, hz: 5, mul: 0.6, ahead: 50 },               // 前に砂嵐がしばらく吹く
    { name: "砂丘崩し", desc: "砂の大波が前へ進む", cd: 3, n: 6, step: 22, r: 18, mul: 2.5 }],                       // 砂の大波が前へ進む
  boom_coral: [{ name: "真珠", desc: "飛びながら真珠を落とす", cd: 0.2, r: 9, mul: 1 },                                  // 飛びながら真珠を落とす (落ちた所ではじける)
    { name: "分裂", desc: "遠くで小さな刃に分かれる", n: 2, ang: 1, k: 0.6 },                                                    // いちばん遠い所で小さなブーメランが 2 つに分かれる
    { name: "渦潮", desc: "いちばん遠い所に渦潮", r: 30, sec: 2.2, hz: 4, mul: 1 }],                                   // いちばん遠い所に渦潮
  gun_snow: [{ name: "つらら", desc: "砕けるとつららが飛ぶ", n: 4, r: 8, mul: 1, freeze: 3 },                          // 砕けると、つららが飛び散る
    { name: "雪崩", desc: "砕けると小雪玉が転がる", n: 2, k: 0.6, roll: 1.2 },                                           // 砕けると、小さな雪玉が 2 つ転がり出す
    { name: "吹雪", desc: "前に吹雪が吹いて凍る", cd: 3, r: 40, sec: 2.5, hz: 3, mul: 1, ahead: 60, freeze: 3 }],     // 前に吹雪 (触れたブロックを凍らせる)
  bot_cloud: [{ name: "連鎖雷", desc: "雷がとなりへ飛び移る", n: 1, reach: 48, mul: 1 },                                     // 雷がとなりのブロックへ飛び移る
    { name: "にわか雨", desc: "狙った所に雨雲がわく", cd: 3, r: 22, sec: 2, hz: 3, mul: 0.7 },                         // 狙ったブロックに雨雲
    { name: "雷神の太鼓", desc: "まわりに雷の輪が落ちる", cd: 4.5, n: 6, ring: 70, r: 14, mul: 3 }],                     // 持ち主のまわりに雷が輪になって落ちる
  bot_flower: [{ name: "花の香り", desc: "吸い込む範囲が広がる", suck: 1.5 },                                          // 吸い込む範囲 × 1.5
    { name: "花吹雪", desc: "ときどき一気に吸い込む", cd: 3, sec: 0.5, suck: 2.2 },                                      // ときどき花吹雪で、まわりの素材を一気に吸い込む (広げすぎると、一度に動く山が多くて重い)
    { name: "花畑", desc: "船の吸引範囲も広がる", mag: 1.6 }],                                                          // 持ち主の船の吸引範囲 × 1.6
  bot_worm: [{ name: "酸の唾", desc: "頭から酸を吐く", n: 1, cd: 0.8, r: 3, speed: 260, range: 100, burst: 10, mul: 1.5 },   // 頭から酸を吐く
    { name: "地響き", desc: "もぐる間、まわりが揺れる", cd: 2.5, r: 26, mul: 1.5 },                                        // もぐっている間、まわりを揺らす
    { name: "竜の顎", desc: "かみつく範囲が大きい", r: 13, mul: 2 }],                                                   // かみつくと、頭のまわりを大きくかじる
  bomb_soil: [{ name: "破片", desc: "爆発で岩の破片が飛ぶ", n: 4, r: 8, mul: 0.6 },                                     // 爆発で岩の破片が飛び散る
    { name: "余震", desc: "少しあとにもう一度揺れる", n: 1, delay: 0.35, rk: 1.3, mul: 0.8 },                                    // 少しあとに、もう 1 度大きく揺れる
    { name: "大地割り", desc: "地面の奥へ割れ目が走る", n: 4, step: 20, r: 14, mul: 1.2 }],                               // 地面の奥へ割れ目が走る
  bomb_mushroom: [{ name: "胞子増殖", desc: "毒の雲が左右に増える", n: 2, rk: 0.55 },                                   // 毒の雲が左右に増える
    { name: "漂う毒霧", desc: "毒の雲が星の奥へ漂う", v: 12, life: 1 },                                                          // 毒の雲が星の奥へ漂っていく
    { name: "キノコの森", desc: "胞子袋が飛び散り毒の雲", n: 5, rk: 0.5 }],                                               // キノコの胞子袋が飛び散り、落ちた所に毒の雲
  bomb_fruit: [{ name: "果汁", desc: "はじけた所に果汁が残る", rk: 1, sec: 2, hz: 2, mul: 0.5 },                         // はじけた所に果汁がしばらく残る
    { name: "二度はじけ", desc: "種がもう一度はじける", n: 2, pct: 60 },                                                // 種がもう 1 度はじけて、小さな種を飛ばす
    { name: "黄金の実", desc: "ときどき大きくはじける", every: 3, rk: 1.6, mul: 3 }],                                     // 3 つに 1 つが黄金の実 (大きく強くはじける)
  // 掘り進んだ先の素材の武器 (game/volt.js・prism.js・moss.js・hammer.js)
  drill_copper: [{ name: "飛び火", desc: "電気がとなりの鉱脈へ移る", jump: 1, k: 0.5 },                                     // 電気が鉱脈の端から、となりの別の素材の鉱脈へ飛び移る (volt × k 個まで)
    { name: "過電流", desc: "走った跡が後からはじける", delay: 0.35, r: 13, mul: 0.6, max: 10 },                           // 電気が走ったブロックが、少しあとに小さくはじける (max 個まで)
    { name: "超伝導", desc: "当てるたび電気が走り強く", mul: 2 }],                                                          // 当てるたびに電気が走り、電気の威力 × 2
  ray_prism: [{ name: "虹の欠片", desc: "跳ねた所で虹がはじける", r: 12, mul: 0.6 },                                      // 跳ね返った所で虹のかけらがはじける
    { name: "残光", desc: "光線の跡に光が残る", sec: 1.2, hz: 4, r: 6, mul: 0.4, max: 4 },                           // 光線の通った所に光がしばらく残る (跳ねた所 max 個まで)
    { name: "ミラーボール", desc: "回る玉がまわりへ光を放つ", cd: 3, sec: 2.4, n: 6, len: 70, hz: 4, mul: 1 }],            // 光線の先に回る水晶の玉。6 本の光をまわりへ放つ
  bomb_moss: [{ name: "苔の芽吹き", desc: "苔の灯がとなりへ広がる", every: 6, gen: 2 },                                  // 苔の灯が every 秒ごとに、となりへ新しい苔の灯を芽吹かせる (gen 代まで)
    { name: "光合成", desc: "灯の中の武器が強くなる", pow: 1.5 },                                                        // 苔の灯の中にいる船の武器の威力 × 1.5
    { name: "苔の楽園", desc: "大きな苔の灯ができる", rk: 2.2, heal: 3, sec: 2 }],                                     // ボムのはじけた所に大きな苔の灯 (半径 × rk・回復 × heal・長さ × sec)
  hammer_bedrock: [{ name: "大振り", desc: "ときどき大きく振り回す", cd: 2.4, sec: 0.8, k: 1.7 },                         // ときどき鎖を伸ばして大きく振り回す (輪 × k)
    { name: "流星落とし", desc: "ハンマーを星の奥へ投げる", n: 1, cd: 3, speed: 420, range: 260, pierce: 6, r: 10, mul: 2.5, endR: 26 },   // ハンマーを星の中心へ投げ落とし、6 つ貫いて大きくはじける
    { name: "星の環", desc: "外側に小さな岩盤が回る", n: 6, k: 1.9, r: 5, mul: 0.6, spin: -1.6 }],                       // 外側に 6 つの小さな岩盤の星が逆向きに回る
  // 組み合わせの装備 (game/steam.js)。圧の倍率 = 1 + (press ÷ 100 − 1) × 圧
  drill_steam: [{ name: "ピストン打ち", desc: "満圧で打撃が二度入る", k: 2, at: 1 },                                             // 圧が満ちている間は、1 回の当たりが k 回分になる
    { name: "圧力解放", desc: "離すと蒸気が爆ぜる", min: 0.5, r: 20, mul: 1.5 },                                        // 削るのをやめると、残っていた圧 (min より多ければ) が削っていた所で爆ぜる (半径 r × 圧・威力 × mul × 圧の倍率)
    { name: "間欠泉", desc: "まわりに蒸気が噴き上がる", cd: 2.5, n: 4, range: 96, r: 13, mul: 1.2, sec: 0.35 }],           // 満圧の間 cd 秒ごとに、削っている所のまわり range のブロック n か所から、少しあとに蒸気が噴き上がる
  // 深い層の装備 (game/delve.js・game/delve-bot.js)
  pile_iron: [{ name: "楔打ち", desc: "杭の左右に割れ目が走る", n: 2, step: 13, r: 10, mul: 0.8 },                       // 杭を打つたびに、先端の左右へ n か所ずつ割れ目が走る
    { name: "炸薬杭", desc: "杭の奥で遅れて爆ぜる", r: 22, mul: 1.6, sec: 0.25 },                                         // 杭がいちばん奥に届いた所で、少しあとに爆ぜる
    { name: "鉄杭の雨", desc: "鉄の杭が雨と降りそそぐ", cd: 3, n: 5, speed: 520, range: 300, r: 5, pierce: 6, mul: 1.5 }],   // 機体のまわりから、打った所へ杭が n 本飛ぶ (6 つ貫く)
  gun_magma: [{ name: "溶岩だまり", desc: "流れの果てに溶岩が残る", r: 16, sec: 3, hz: 2, mul: 0.5 },                    // 溶岩が流れきった所に、しばらく溶岩だまりが残る
    { name: "噴火", desc: "焼ける所がときどき噴く", cd: 1.2, r: 18, mul: 1.2 },                                           // 焼けているブロックの 1 つが噴き上がる
    { name: "火山弾", desc: "砕けると火の玉が飛ぶ", n: 3, speed: 170, range: 120, r: 4, endR: 14, mul: 1, max: 6 }],       // 焼けたブロックが砕けると、火の玉が空の側へ飛んで落ちる (1 秒に max 回まで)
  flame_coal: [{ name: "火の粉", desc: "火の粉が舞って燃える", cd: 0.4, n: 2, speed: 90, range: 90, r: 3, endR: 10, mul: 0.6 },   // 噴いている間、火の粉が舞い、落ちた所で燃える
    { name: "陽炎", desc: "炎の先がゆらいで焼く", cd: 1, r: 18, sec: 1.2, hz: 3, mul: 0.5 },                               // 炎の先に熱がこもり、しばらく焼く
    { name: "火炎旋風", desc: "炎の渦が前へ進む", cd: 3, r: 22, sec: 2.2, hz: 4, mul: 1, speed: 60 }],                   // 炎の渦が前へ進みながら焼く
  saw_iron: [{ name: "刃こぼれ", desc: "欠けた刃が前へ飛ぶ", cd: 0.5, speed: 300, range: 120, r: 3, pierce: 2, mul: 0.8 },   // 削っている間、欠けた刃が前へ飛ぶ
    { name: "丸鋸", desc: "回る鋸が地面を走る", cd: 2.5, speed: 160, range: 200, r: 10, pierce: 10, mul: 1.5 },          // 大きな丸鋸を前へ転がす (10 個貫く)
    { name: "双頭鋸", desc: "後ろにも鋸が伸びる", k: 0.7 }],                                                              // 両翼の後ろにも鋸の帯が伸びる (長さ × k)
  bot_turret: [{ name: "曲射", desc: "壁の向こうへ撃ちこむ", depth: 3, r: 8, mul: 1 },                                  // 撃つたびに 1 発は、狙ったブロックの奥 (depth 個まで) へ落とす
    { name: "狙撃", desc: "遠くの壁を撃ち抜く", cd: 2.5, speed: 900, range: 360, r: 4, pierce: 6, mul: 2 },             // ときどき、いちばん遠い的へ貫く弾
    { name: "砲台増設", desc: "小さな砲台が増える", n: 2, mul: 0.6 }],                                                   // 両わきに小さな砲台が n 基。撃つたびにそれぞれ 1 発
  bot_bell: [{ name: "余韻", desc: "響きがしばらく残る", sec: 1.5, hz: 3, rk: 0.8, mul: 0.4 },                           // 鳴ったあと、鈴のまわりに響きが残る (触れたブロック全部)
    { name: "鈴なり", desc: "小さな鈴が散って鳴る", n: 4, speed: 140, range: 110, r: 3, endR: 12, mul: 0.6 },             // 鳴るたびに小さな鈴が散り、当たった所で鳴る
    { name: "大梵鐘", desc: "ときどき大きな鐘が鳴る", every: 5, rk: 2.2, mul: 3 }],                                        // every 回に 1 回、響きが × rk に広がり 威力 × mul
  bomb_blast: [{ name: "速射発破", desc: "発破の間かくが縮む", k: 0.55 },                                                  // 発破の間かくが × k
    { name: "誘導発破", desc: "発破が奥へ移って続く", step: 22, k: 0.5 },                                                  // 最後の発破のあと、星の中心の側へ step 進んだ所で、発破の回数 × k の続きが始まる (1 度だけ)
    { name: "地雷原", desc: "まわりに発破を仕掛ける", n: 5, ring: 44, r: 16, mul: 1.5, sec: 0.6 }],                        // はじけた所のまわりに、少しあとに爆ぜる発破を n 個
  bomb_auger: [{ name: "削りかす", desc: "掘った跡から石が飛ぶ", n: 2, speed: 140, range: 80, r: 3, endR: 8, mul: 0.6 },  // 1 つ掘り抜くたびに、削りかすが空の側へ飛び散る
    { name: "分岐", desc: "途中で左右に分かれる", ang: 0.6, bk: 1 },                                                              // 半分掘り進んだ所で、左右へ分かれたドリルが続きを掘る
    { name: "大掘削", desc: "最後に穴が大きく開く", rk: 2.6, mul: 2 }],                                                    // 行き着いた所のはじけ方が、半径 × rk・威力 × mul
  // ネオンの星の装備 (game/neon-arms.js)
  gun_tick: [{ name: "歯車の欠片", desc: "爆ぜると歯車が飛び散る", n: 3, speed: 160, range: 90, r: 3, endR: 10, mul: 0.6 },   // 時限弾がはじけると、歯車の欠片が飛び散って落ちた所ではじける
    { name: "二度刻み", desc: "遅れてもう一度爆ぜる", sec: 0.5, rk: 0.8, mul: 0.7 },                                  // はじけた所で、少しあとにもう 1 度 (半径 × rk)
    { name: "大時計の鐘", desc: "仕掛けた所が一斉に鳴る", cd: 3.5, rk: 1.4, mul: 1.5 }],                               // cd 秒ごとに、仕掛けてある時限弾の所が全部いっせいに爆ぜる (時限弾はそのまま)
  gun_glass: [{ name: "二度割れ", desc: "かけらがもう一度割れる", n: 2, rk: 0.6 },                                       // かけらが当たると、もう 1 度 n 枚に割れる (飛ぶ距離 × rk)
    { name: "バラ窓", desc: "前にバラ窓が光って削る", cd: 3, r: 24, sec: 1.6, hz: 4, mul: 0.6, ahead: 50 },             // 前にバラ窓の光がしばらく残り、触れたブロックを削る
    { name: "大聖堂の光", desc: "光の筋が扇に貫いていく", cd: 3.5, n: 7, speed: 520, range: 240, r: 4, pierce: 5, mul: 1.2 }],   // 色ガラスの光の筋が前へ扇に n 本、5 つずつ貫く
  gun_horn: [{ name: "反響", desc: "波が奥で跳ね返ってくる", rk: 0.5, mul: 0.5 },                                   // 波が行き着いた所から、向きを逆にした波が range × rk 戻ってくる (威力 × mul)
    { name: "共鳴", desc: "揺れた所が遅れてはじける", n: 1, r: 8, sec: 0.4, mul: 0.5 },                              // 波の輪ごとに n か所が、少しあとにはじける
    { name: "大霧笛", desc: "まわり全部へ音の波", cd: 4, range: 190, mul: 1 }],                                     // cd 秒ごとに、船のまわり全部へ音の波 (range まで・威力 × mul)
  bomb_gas: [{ name: "残り火", desc: "燃えた所に火が残る", n: 2, r: 10, sec: 1.5, hz: 3, mul: 0.3 },                  // 燃えたマスのうち n か所に、しばらく火が残って削る
    { name: "誘爆", desc: "ガスの端で大きく爆ぜる", n: 1, r: 16, sec: 0.3, mul: 1 },                               // ガスのいちばん遠いマスから n か所で、少しあとに大きくはじける
    { name: "大爆燃", desc: "ガスが倍に広がり燃える", cd: 5, k: 2, mul: 1.5 }],                                     // cd 秒ごとに、ガスが k 倍のマスに広がり、威力 × mul で燃える
  bot_owl: [{ name: "貫くくちばし", desc: "つついた奥まで割れる", depth: 1, mul: 0.5 },                                // つつくたびに、つついたブロックの奥 depth 個にも (威力 × mul・装甲を無視)
    { name: "羽ばたき", desc: "羽ばたきの風で削る", cd: 2.5, r: 18, mul: 0.8 },                                       // cd 秒ごとに、とまった所のまわり r を羽ばたきで削る
    { name: "真夜中の鐘", desc: "羽根が扇に飛んでいく", cd: 5, n: 8, speed: 380, range: 200, r: 3, pierce: 3, mul: 1 }],   // cd 秒ごとに、鋼の羽根を前へ扇に n 本 (3 つずつ貫く)
  bomb_rust: [{ name: "錆び落ち", desc: "錆びて崩れた所がはじける", r: 10, mul: 0.6 },                                 // 錆びたブロックが壊れると、その所が半径 r ではじける
    { name: "酸の雨", desc: "はじけた所に酸が降る", n: 3, speed: 140, range: 90, r: 3, endR: 8, mul: 0.5 },          // はじけた所から、星の奥へ酸のしずくが n 滴
    { name: "朽ちる日", desc: "錆がいっせいに崩れる", cd: 6, mul: 1.2 }],
  hook_chain: [{ name: "引き裂き", desc: "裂けた所がはじける", r: 10, mul: 0.5 },                                       // 刺さったブロックを壊すと、その所が半径 r ではじける
    { name: "鎖打ち", desc: "張った鎖も削る", n: 2, mul: 0.3 },                                                        // ひっぱるたびに、張った鎖の上 n か所のブロックも
    { name: "振り回し", desc: "鉤を振り回して砕く", cd: 4, r: 30, mul: 1.2 }],                                          // cd 秒ごとに、刺さった鉤を振り回し 半径 r を砕く
  bot_gear: [{ name: "火花散らし", desc: "火花が飛んで削る", n: 2, speed: 260, range: 60, r: 2, mul: 0.3 },              // 削るたびに、火花が n 粒まわりへ飛ぶ
    { name: "食い込み", desc: "同じ所ほど深く食い込む", k: 0.15, max: 2 },                                             // 同じブロックを削り続けると、1 回ごとに 威力が k ずつ増える (max 倍まで)
    { name: "大歯車", desc: "大きな歯車が転がる", cd: 5, speed: 200, range: 220, r: 14, pierce: 12, mul: 1 }],         // cd 秒ごとに、大きな歯車を前へ転がす
  gun_mortar: [{ name: "散弾", desc: "爆発で破片が飛び散る", n: 4, speed: 200, range: 70, r: 3, mul: 0.4 },               // 砲弾がはじけると、破片が n 個まわりへ
    { name: "時間差", desc: "少しあとにもう一度爆ぜる", sec: 0.5, rk: 0.8, mul: 0.7 },                                 // はじけた所が sec 秒あとに もう一度 (半径 × rk)
    { name: "一斉砲撃", desc: "砲弾が雨のように降る", cd: 5, n: 5, mul: 0.8 }],                                       // cd 秒ごとに、砲弾を n 発まとめて扇に撃つ
  bot_bat: [{ name: "超音波", desc: "かじった所のまわりも響く", r: 8, mul: 0.4 },                                     // かじるたびに、まわり半径 r にも
    { name: "群れ呼び", desc: "こうもりがもっと集まる", n: 2, sp: 1.2 },                                              // こうもりが n 匹増え、飛ぶ速さが sp 倍
    { name: "夜の帳", desc: "群れがいっせいにはじける", cd: 6, r: 14, mul: 1.2 }],                                    // cd 秒ごとに、こうもりのいる所が全部 半径 r ではじける
  scythe_mist: [{ name: "霧の刃", desc: "薙いだ先へ霧の刃が飛ぶ", speed: 320, range: 110, r: 6, pierce: 4, mul: 0.6 },   // 薙ぐたびに、霧の刃が前へ飛ぶ (pierce 個まで貫く)
    { name: "返し刃", desc: "逆向きにもう一度薙ぐ", sec: 0.2, mul: 0.5 },                                             // sec 秒あとに 逆向きにもう一度 (威力 × mul)
    { name: "大鎌の輪", desc: "まわり全部を薙ぎ払う", cd: 5, rk: 1.5, mul: 1 }],                                       // cd 秒ごとに、まわり全部を 届く長さ × rk で
  bomb_toll: [{ name: "遠鳴り", desc: "鳴るたびに響きが遠くまで", rk: 1.6, mul: 0.3 },                                // 鳴るたびに、半径 × rk の輪にも (威力 × mul)
    { name: "割れ鐘", desc: "鳴り終えると砕けて散る", n: 4, speed: 180, range: 80, r: 3, mul: 0.6 },                   // 鳴り終えた鐘が砕け、かけらが n 個飛ぶ
    { name: "晩鐘", desc: "残った鐘がいっせいに鳴る", cd: 5, mul: 1.5 }],                                             // cd 秒ごとに、残っている鐘が全部 威力 × mul で鳴る
  gun_tube: [{ name: "放電", desc: "消える管がはじける", r: 14, mul: 0.6 },                                            // 管が消えるとき、その所が半径 r ではじける
    { name: "枝分かれ", desc: "二つ前の管にもつながる", mul: 0.6 },                                                    // つなぐたびに、二つ前の管との線も (威力 × mul)
    { name: "ネオン街", desc: "全部の管がいっせいに光る", cd: 5, mul: 2 }],                                            // cd 秒ごとに、自分の管のつないだ線が全部 威力 × mul で光る
  bomb_fire: [{ name: "枝垂れ柳", desc: "火の粉が垂れて落ちる", n: 3, speed: 90, range: 140, r: 3, mul: 0.35 },       // はじけた所から、星の奥へ向けて火の粉が n 粒ゆっくり垂れる
    { name: "二段咲き", desc: "少しあとにもう一度咲く", sec: 0.6, k: 0.6, mul: 0.7 },                                  // sec 秒あとに、同じ所から星が sparks × k 個 (威力 × mul)
    { name: "スターマイン", desc: "まわりで次々に咲く", cd: 6, n: 3, d: 50, mul: 1 }],                                 // cd 秒ごとに、はじけた所のまわり d に n 発、続けて咲く
  umb_mist: [{ name: "雨粒", desc: "傘から雨粒が飛び散る", speed: 220, range: 70, r: 2, pierce: 2, mul: 0.3 },     // 削るたびに、傘の回る向きへ雨粒が飛ぶ
    { name: "風車", desc: "傘が四本になる", mul: 0.6 },                                                               // 傘が 4 本 (増えた 2 本は威力 × mul)
    { name: "霧の嵐", desc: "まわりを嵐が吹き荒れる", cd: 5, rk: 1.6, mul: 1.5 }],                                      // cd 秒ごとに、まわり 回る半径 × rk を
  bot_mouse: [{ name: "かじり跡", desc: "掘った跡のまわりも崩れる", r: 10, mul: 0.35 },                                  // 掘ったマスのいくつかで、まわり半径 r も
    { name: "子だくさん", desc: "一度に何匹も飛び出す", n: 1, mul: 0.7 },                                              // 放つたびに、ほかのブロックへ n 匹多く (威力 × mul)
    { name: "大行進", desc: "鼠がいっせいに散っていく", cd: 6, n: 8, mul: 1 }],                                       // cd 秒ごとに、巣箱からまわり全部へ n 匹
  gun_heat: [{ name: "余熱", desc: "噴いたあとも熱が残る", lv: 1 },                                                   // 噴き出したあとも、熱が lv 残る (次が早い)
    { name: "溶け落ち", desc: "溶けた鉄が垂れ落ちる", n: 2, speed: 120, range: 90, r: 3, pierce: 3, mul: 0.5 },          // 噴き出すと、星の奥へ溶けた鉄が n 滴
    { name: "白熱", desc: "熱がいっせいに噴き出す", cd: 5, mul: 1.2 }],                                              // cd 秒ごとに、自分の熱い所が全部噴き出す
  wire_saw: [{ name: "二重の糸", desc: "前にもう一本の糸が張る", d: 22, k: 0.8, mul: 0.6 },                             // 糸の d 前に、長さ × k の糸がもう一本
    { name: "火花", desc: "糸の端から火花が散る", p: 0.5, speed: 260, range: 70, r: 2, mul: 0.4 },                      // 切るたびに 確率 p で、糸の両端から火花
    { name: "切り払い", desc: "長い糸で前をなぎ払う", cd: 5, k: 2, n: 3, mul: 1.2 }],                                  // cd 秒ごとに、長さ × k の糸で前を n 列
  bomb_wedge: [{ name: "割れ目", desc: "楔の左右に割れ目が走る", d: 14, r: 8, mul: 0.5 },                                 // 打ち込むたびに、左右 d の所も半径 r で割る
    { name: "二本楔", desc: "ななめにも楔が刺さる", a: 0.45, mul: 0.7 },                                              // はじけると、左右ななめ a (rad) にも楔 (威力 × mul)
    { name: "地割れ", desc: "楔がまわり全部へ走る", cd: 6, n: 6, mul: 1.1 }],                                           // cd 秒ごとに、まわり全部へ n 本の楔
  bot_lamp: [{ name: "二筋", desc: "光がもう一筋のびる", mul: 0.6 },                                                   // 反対へ振れる光がもう一筋 (威力 × mul)
    { name: "焼き付け", desc: "光の先が焼けて弾ける", p: 0.35, r: 9, mul: 0.6 },                                         // 当たった光の先が 確率 p ではじける
    { name: "全灯", desc: "光がまわり全部を照らす", cd: 6, n: 8, mul: 1.1 }],                                          // cd 秒ごとに、まわり全部へ n 筋の光
  gun_arc: [{ name: "帯電", desc: "当たった所が弾ける", p: 0.3, r: 9, mul: 0.5 },                                       // 電気が当たるたびに 確率 p ではじける
    { name: "二股", desc: "電気が二手に分かれる", k: 0.6, mul: 0.7 },                                               // 最初のブロックから、飛び移る数 × k のもう一筋
    { name: "雷雲", desc: "空から雷が落ちてくる", cd: 6, n: 4, range: 140, j: 2, mul: 1 }],                          // cd 秒ごとに、まわり range のブロックへ n 本 (j 回飛び移る)
  plane_paper: [{ name: "紙吹雪", desc: "当たると紙吹雪が弾ける", p: 0.4, r: 9, mul: 0.5 },                              // 当たるたびに 確率 p ではじける
    { name: "折り返し", desc: "向きを返して次を切る", k: 1, mul: 0.8 },                                             // k 回まで向きを返して次のブロックへ (威力 × mul ずつ)
    { name: "編隊", desc: "まわり全部へ飛び立つ", cd: 5, n: 8, mul: 1 }],                                            // cd 秒ごとに、まわり全部へ n 機
  bomb_boil: [{ name: "熱湯", desc: "蒸気の先が熱く弾ける", p: 0.4, r: 9, mul: 0.5 },                                      // 当たった蒸気の先が 確率 p ではじける
    { name: "八方", desc: "蒸気がまわり全部に噴く", n: 8 },                                                         // 噴く向きが n 方向に
    { name: "釜鳴り", desc: "釜がすぐに大きく噴く", cd: 6, k: 2, mul: 1.2 }],                                        // cd 秒ごとに、残ったとたん 8 方向へ 長さ × k の蒸気
  bot_pend: [{ name: "打ち砕き", desc: "当たった所が砕け散る", p: 0.4, r: 10, mul: 0.6 },                                 // 当たるたびに 確率 p ではじける
    { name: "二連球", desc: "長い鎖にもう一つの鉄球", mul: 0.7 },                                                    // 鎖 × 1.5 の鉄球がもう 1 つ (逆に振れる)
    { name: "大回転", desc: "鉄球がぐるりと回る", cd: 6, sec: 1.5, mul: 1.3 }],                                       // cd 秒ごとに、sec 秒だけ鉄球がまわり全部を回る (威力 × mul)
  gun_gatling: [{ name: "焼夷弾", desc: "弾が当たると燃えて弾ける", p: 0.3, r: 8, mul: 0.5 },                          // 弾が 確率 p で、当たるとはじける弾になる
    { name: "二連装", desc: "二本目の砲身も回る", mul: 0.7 },                                                     // もう 1 本の砲身からも同じ数 (威力 × mul)
    { name: "弾幕", desc: "しばらく撃ちまくる", cd: 6, sec: 2 }],                                                  // cd 秒ごとに sec 秒、砲身が回りきって 1 発多い
  fist_spring: [{ name: "拳圧", desc: "殴った先まで衝撃が届く", d: 14, r: 9, mul: 0.5 },                               // 殴った所の d 先ではじける
    { name: "連打", desc: "もう片方の拳も出る", p: 0.4, mul: 0.8 },                                                // 確率 p で、反対の翼の拳も続けて
    { name: "大振りかぶり", desc: "両の拳で大きく殴る", cd: 5, r: 22, mul: 2 }],                                     // cd 秒ごとに、両翼の大きな拳 (半径 r・威力 × mul)
  bomb_lead: [{ name: "溶けた鉛", desc: "落ちた玉が熱く弾ける", p: 0.35, r: 9, mul: 0.6 },                              // 鉛玉が 確率 p で、落ちるとはじける玉になる
    { name: "跳ね玉", desc: "玉がもう一度跳ねて砕く", k: 1 },                                                       // 鉛玉が k 個多くのブロックに当たる
    { name: "鉛の豪雨", desc: "空から鉛玉が降りそそぐ", cd: 5, n: 10, w: 90, mul: 1.2 }],                              // cd 秒ごとに、はじけた所の上から n 粒 (幅 w) がまっすぐ降る
  gun_fork: [{ name: "倍音", desc: "震えた所が弾ける", p: 0.15, r: 8, mul: 0.5 },                                        // 共鳴したブロックが 確率 p ではじける
    { name: "和音", desc: "ちがう素材も鳴る", mul: 0.8 },                                                  // いちばん近いちがう素材も共鳴させる (威力 × mul)
    { name: "大共鳴", desc: "遠くまで同じ素材が崩れる", cd: 6, k: 2.5, mul: 1.2 }],                                    // cd 秒ごとに、共鳴の広さ × k (威力 × mul)
  bubble_soap: [{ name: "大玉", desc: "大きな泡がときどき出る", p: 0.25, k: 1.8, mul: 1.6 },                             // 確率 p で、k 倍の大きさ・威力 × mul の泡
    { name: "泡つなぎ", desc: "はじけると近くの泡も", reach: 40 },                                                  // はじけると、reach 以内の同じ船の泡も次にはじける
    { name: "泡の嵐", desc: "まわり全部へ泡を吹く", cd: 5, n: 10, mul: 1 }],                                          // cd 秒ごとに、まわり全部へ n 個
  bomb_cracker: [{ name: "癇癪玉", desc: "ときどき大きく爆ぜる", p: 0.2, r: 12, mul: 1 },                            // 鳴るたびに 確率 p で、半径 r ではじける
    { name: "ふた筋", desc: "爆竹が二手に分かれる", k: 0.6, mul: 0.8 },                                              // はじけた所から、もう 1 本 (回数 × k・威力 × mul)
    { name: "爆竹の雨", desc: "まわりで爆竹が鳴りだす", cd: 5, n: 5, range: 90, mul: 1 }],                            // cd 秒ごとに、まわり range の n か所からも鳴りだす
  bot_organ: [{ name: "低音", desc: "低い音で奥まで崩す", p: 0.15, r: 10, mul: 0.6 },                                // 輪が当たるたびに 確率 p で、半径 r ではじける
    { name: "残響", desc: "音の輪がもう一度来る", sec: 0.4, mul: 0.7 },                                              // sec 秒あとに、同じ輪がもう 1 つ (威力 × mul)
    { name: "大音響", desc: "大きな音の輪が広がる", cd: 5, k: 2.2, mul: 1.5 }],                                       // cd 秒ごとに、広さ × k の輪 (威力 × mul)
  gun_sign: [{ name: "点滅", desc: "光った所が弾ける", p: 0.06, r: 8, mul: 0.5 },                                     // 形の点ごとに 確率 p ではじける
    { name: "二枚看板", desc: "奥にもう一枚かかげる", d: 5, mul: 0.7 },                                               // 看板の d 点ぶん奥に、もう 1 枚 (威力 × mul)
    { name: "大看板", desc: "大きな看板を押しつける", cd: 6, k: 2.2, mul: 1.2 }],                                     // cd 秒ごとに、大きさ × k の看板
  yoyo_steel: [{ name: "摩擦熱", desc: "回る所が熱く弾ける", p: 0.25, r: 9, mul: 0.6 },                                // 回って削るたびに 確率 p ではじける
    { name: "往復", desc: "戻りながらも削る", mul: 0.7 },                                                            // 戻る途中も YOYO_TICK ごとに削る (威力 × mul)
    { name: "世界一周", desc: "ぐるりと大きく振り回す", cd: 5, k: 1.4, r: 10, mul: 1.2 }],                            // cd 秒ごとに、船のまわり 糸 × k を 1 周 (半径 r)
  bomb_domino: [{ name: "勢い", desc: "倒れた札がときどき弾ける", p: 0.15, r: 11, mul: 0.8 },                         // 札が倒れるたびに 確率 p ではじける
    { name: "二段積み", desc: "一段下も倒れる", mul: 0.7 },                                                         // 倒れた所の一段下も削る (威力 × mul)
    { name: "大ドミノ", desc: "大きな札が遠くまで倒れる", cd: 5, k: 1.8, rk: 1.6, mul: 1.3 }],                        // cd 秒ごとに、枚数 × k・半径 × rk の札も左右へ
  bot_wisp: [{ name: "狐火", desc: "鬼火がときどき燃え上がる", p: 0.2, r: 12, mul: 0.7 },                               // 焼くたびに 確率 p ではじける
    { name: "二つ火", desc: "鬼火がもう一つ飛ぶ", mul: 0.7 },                                                        // 8 の字の反対側にもう 1 つ (威力 × mul)
    { name: "百鬼夜行", desc: "鬼火が四方へ飛び散る", cd: 5, n: 8, speed: 160, range: 140, r: 5, pierce: 4, mul: 1 }],   // cd 秒ごとに、まわりへ n 個 (地面をすり抜けて pierce 個まで)
  gun_rail: [{ name: "焼け溝", desc: "溝のあちこちが弾ける", p: 0.15, r: 9, mul: 0.5 },                                   // 削れた点ごとに 確率 p ではじける
    { name: "二条", desc: "となりにもう一筋撃つ", d: 2.2, mul: 0.7 },                                                // 半径 × d 横にずらして、もう 1 本 (威力 × mul)
    { name: "惑星貫通", desc: "太い光が星を貫く", cd: 6, k: 2.5, r: 11, mul: 1.2 }],                                  // cd 秒ごとに、長さ × k・半径 r の線
  net_iron: [{ name: "網の目", desc: "網の目が弾ける", p: 0.15, r: 9, mul: 0.5 },                                      // 削れた点ごとに 確率 p ではじける
    { name: "二重網", desc: "少し奥でもう一度削る", d: 10, mul: 0.7 },                                               // d 奥でもう一度 (威力 × mul)
    { name: "大漁網", desc: "大きな網で根こそぎ", cd: 5, k: 2.2, d: 30, mul: 1.2 }],                                  // cd 秒ごとに、船の d 前に 幅 × k の網
  bomb_anchor: [{ name: "錨鎖", desc: "沈む道がときどき弾ける", p: 0.15, r: 11, mul: 0.6 },                              // 1 歩ごとに 確率 p ではじける
    { name: "二本錨", desc: "錨をもう一つ落とす", d: 2.2, mul: 0.7 },                                                 // 半径 × d 横にもう 1 本 (威力 × mul)
    { name: "大錨", desc: "巨大な錨が深く沈む", cd: 6, k: 2, rk: 1.8, mul: 1.2 }],                                    // cd 秒ごとに、深さ × k・半径 × rk の錨
  bot_jelly: [{ name: "しびれ", desc: "触れた所がしびれて弾ける", p: 0.1, r: 9, mul: 0.5 },                           // 刺したたびに 確率 p ではじける
    { name: "絡む触手", desc: "触手が二本増える", mul: 0.7 },                                                         // 外側に 2 本 (威力 × mul)
    { name: "大クラゲ", desc: "触手が全方位へ伸びる", cd: 5, n: 8, k: 1.5, mul: 1.2 }],                               // cd 秒ごとに n 本の触手を全方位へ (長さ × k)
  gun_twig: [{ name: "枝咲き", desc: "枝の先が弾けて咲く", p: 0.2, r: 9, mul: 0.5 },                                      // 最後の代の枝が当たると 確率 p ではじける
    { name: "三叉", desc: "枝が三つに分かれる", mul: 0.7 },                                                           // 分かれるとき、まん中にもう 1 本 (威力 × mul)
    { name: "大樹", desc: "太い幹が大きく枝を張る", cd: 6, r: 9, mul: 1.2 }],                                         // cd 秒ごとに、2 代多く分かれる半径 r の枝
  pin_sew: [{ name: "糸引き", desc: "糸でつながった針も弾ける", r: 40, mul: 0.6 },                                    // はじけたとき、r 以内のいちばん近い刺さった所も
    { name: "返し針", desc: "奥のブロックにも針を刺す", d: 8 },                                                       // 刺さった所の d 奥にも 1 本
    { name: "千本針", desc: "扇いっぱいに針を放つ", cd: 5, n: 12, fan: 1.6, k: 1.4, mul: 1.1 }],                       // cd 秒ごとに、開き fan の扇に n 本 (長さ × k)
  bomb_vortex: [{ name: "渦の芯", desc: "中心で霧がはじける", r: 14, mul: 0.8 },                                           // 渦が中心に着くと、半径 r ではじける
    { name: "二重渦", desc: "内側にもう一つ渦を巻く", k: 0.55, mul: 0.7 },                                               // 半径 × k の渦をもう 1 つ (威力 × mul)
    { name: "霧の大渦", desc: "大きな渦が巻きこむ", cd: 6, k: 2.2, mul: 1.1 }],                                          // cd 秒ごとに、半径 × k の大きな渦
  bot_mirror: [{ name: "合わせ鏡", desc: "真後ろにも映して叩く", p: 0.3, r: 12, mul: 0.7 },                              // 確率 p で、持ち主の反対側に映した所を半径 r
    { name: "万華鏡", desc: "四方に映して叩く", mul: 0.7 },                                                                // 持ち主のまわりに 90° 回した 2 か所も (威力 × mul)
    { name: "鏡の間", desc: "ぐるりに映して砕く", cd: 5, n: 8, k: 1, r: 12, mul: 1 }],                                    // cd 秒ごとに、持ち主のまわりぐるりに n か所 (距離 × k・半径 r)
  gun_helix: [{ name: "ねじ山", desc: "削った所がねじれて弾ける", p: 0.18, r: 9, mul: 0.5 },                              // 弾が削るたびに 確率 p ではじける
    { name: "三重螺旋", desc: "まん中にもう一本走る", mul: 0.7 },                                                      // まっすぐ進む 3 本目 (威力 × mul)
    { name: "大螺旋", desc: "太い螺旋が大きくうねる", cd: 4, k: 2.4, r: 10, mul: 1.2 }],                               // cd 秒ごとに、幅 × k・半径 r の太い 2 本
  pinch_iron: [{ name: "引きちぎり", desc: "壊すと奥もむしり取る", p: 0.4, r: 8, mul: 0.6 },                         // 挟んで壊したら 確率 p で、その奥の半径 r も
    { name: "二丁やっとこ", desc: "両方の翼で別々に挟む", mul: 0.8 },                                                  // もう一方の翼も別のブロックを挟む (威力 × mul)
    { name: "閻魔のやっとこ", desc: "弱った所をまとめて挟む", cd: 5, n: 8, k: 2.5, mul: 1.1 }],                         // cd 秒ごとに、まわり reach × k のいちばん傷んだ n 個
  bomb_smoke: [{ name: "煤だまり", desc: "輪の上で煤がはじける", p: 0.35, r: 10, mul: 0.7 },                                  // 輪が 1 段広がるたびに確率 p で、輪の上の 1 か所を半径 r
    { name: "二重の輪", desc: "あとからもう一つ広がる", k: 0.8, mul: 0.7 },                                               // 少しあとに、半径 × k の輪をもう 1 つ (威力 × mul)
    { name: "大煙幕", desc: "大きな煙の輪が広がる", cd: 5, k: 2.2, mul: 1.1 }],                                           // cd 秒ごとに、半径 × k の大きな輪
  bot_moth: [{ name: "鱗粉の帯", desc: "飛んだ跡にも粉が舞う", p: 0.5, r: 8, mul: 0.6 },                                 // 目当てのまわりで MOTH_TRAIL 秒ごとに確率 p で、蛾のいる所を半径 r
    { name: "番いの蛾", desc: "もう一匹が別を狙う", k: 0.8, mul: 0.7 },                                                    // 鱗粉をまくたびに、別のむき出しのブロックを半径 × k (威力 × mul)
    { name: "蛾の大群", desc: "群れが一斉に舞い降りる", cd: 5, n: 7, k: 1.3, r: 10, mul: 1 }],                          // cd 秒ごとに、まわり range × k の n か所を半径 r
  gun_warp: [{ name: "空間の傷", desc: "入口の壁も裂けて崩れる", p: 0.3, r: 9, mul: 0.6 },                                  // 撃つたびに確率 p で、入口を半径 r
    { name: "二段転送", desc: "出口からさらに奥へ跳ぶ", k: 0.8, mul: 0.7 },                                               // 出口から warpD × k 奥にもう 1 つ出口 (威力 × mul)
    { name: "大転移", desc: "門がいくつも並んで開く", cd: 5, n: 5, k: 2.2, r: 10, mul: 1 }],                              // cd 秒ごとに、入口から warpD × k までに n 個の出口
  grind_iron: [{ name: "研ぎ火花", desc: "火の粉が前ではじける", p: 0.3, d: 14, r: 8, mul: 0.6 },                       // 削れたら確率 p で、線のまん中から d 前を半径 r
    { name: "両刃研ぎ", desc: "斜め前も削り広げる", k: 0.8, mul: 0.7 },                                                    // 斜め前へも reach × k の線 (威力 × mul)
    { name: "大砥石", desc: "まわり一面を研ぎ払う", cd: 5, n: 8, k: 1.6, r: 6, mul: 1 }],                                 // cd 秒ごとに、まわり n 本の線 (長さ reach × k)
  bomb_cross: [{ name: "赤信号", desc: "道の先で信号がはじける", p: 0.4, r: 8, mul: 0.8 },                                // 4 本の道の先で、確率 p ずつ半径 r
    { name: "斜めの横断", desc: "斜めの道にも爆風が走る", k: 0.7, mul: 0.6 },                                             // 斜めの 4 本にも、長さ × k (威力 × mul)
    { name: "大交差点", desc: "太く長い十字が走る", cd: 5, k: 1.6, r: 7, mul: 1 }],                                       // cd 秒ごとに、長さ × k・半径 r の太い十字
  bot_pigeon: [{ name: "封蝋の火", desc: "封蝋が燃えて広く焼く", p: 0.35, r: 10, mul: 0.8 },                            // 手紙を落とすたびに確率 p で、半径 r
    { name: "二羽の鳩", desc: "もう一羽が別へ届ける", k: 0.9, mul: 0.7 },                                                 // 手紙を落とすたびに、別の遠い所を半径 × k (威力 × mul)
    { name: "鳩の群れ", desc: "群れが手紙を一斉に配る", cd: 5, n: 6, k: 1.3, r: 9, mul: 1 }],                            // cd 秒ごとに、まわり range × k の遠い n か所を半径 r
  gun_rod: [{ name: "誘雷", desc: "雷が針のまわりで弾ける", p: 0.4, r: 8, mul: 0.8 },                                     // 雷が落ちるたびに確率 p で、避雷針のまわり半径 r
    { name: "地を這う雷", desc: "雷が地中へも走る", k: 0.6, mul: 0.6 },                                                    // 中心の側へも rodL × k の線 (威力 × mul)
    { name: "雷鳴の嵐", desc: "全部の針に雷が落ちる", cd: 5, k: 1.6, r: 7, mul: 1 }],                                    // cd 秒ごとに、刺さっている避雷針の全部へ rodL × k の太い雷
  wind_spring: [{ name: "巻き戻し", desc: "勢いがさらに前へ跳ぶ", p: 0.6, d: 14, r: 8, mul: 0.7 },                        // ほどいたとき確率 p で、さらに d 前を半径 r
    { name: "二重ゼンマイ", desc: "二つ目のばねも弾ける", k: 0.6, mul: 0.7 },                                              // ほどいたとき、reach × (1 + k) 前も打つ (威力 × mul)
    { name: "大ゼンマイ", desc: "大きなばねが一気に戻る", cd: 5, k: 1.8, r: 12, mul: 1.2 }],                              // cd 秒ごとに、reach から reach × k までの 3 か所を半径 r
  bomb_grate: [{ name: "格子の鋲", desc: "網の四隅が強く弾ける", p: 0.4, r: 8, mul: 0.8 },                                // 網の四隅で、確率 p ずつ半径 r
    { name: "二重格子", desc: "ずらした網がもう一枚", k: 0.7, mul: 0.6 },                                                // 半目ずらした網 (大きさ × k・威力 × mul)
    { name: "大鉄格子", desc: "大きく太い網が広がる", cd: 5, k: 1.6, r: 5, mul: 1 }],                                    // cd 秒ごとに、大きさ × k・1 点の半径 r の網
  bot_scope: [{ name: "照準線", desc: "狙った線の上も撃ち抜く", p: 0.5, mul: 0.5 },                                       // 撃つたびに確率 p で、望遠鏡から的までの線を削る
    { name: "二つ目の的", desc: "次に硬い所も撃つ", k: 0.8, mul: 0.6 },                                                   // 次に硬いブロックも (半径 × k・威力 × mul)
    { name: "星図", desc: "広く硬い所を一斉に撃つ", cd: 6, n: 5, k: 1.4, r: 8, mul: 1.2 }],                              // cd 秒ごとに、range × k の中の硬いブロック n か所
  gun_quake: [{ name: "揺り返し", desc: "揺れの両端が弾ける", p: 0.5, r: 8, mul: 0.8 },                                  // 撃つたびに確率 p ずつ、揺れの両端を半径 r
    { name: "深い揺れ", desc: "一段深い所も揺れる", d: 16, mul: 0.6 },                                                 // 震源より d 深い所にも同じ長さの揺れ
    { name: "大地震", desc: "長く太い揺れが走る", cd: 6, k: 2, r: 6, mul: 1 }],                                       // cd 秒ごとに、長さ × k・半径 r の揺れ
  stamp_type: [{ name: "朱肉", desc: "判のまんなかがにじむ", p: 0.4, r: 7, mul: 0.8 },                                // 押すたびに確率 p で、判の奥を半径 r
    { name: "刷り重ね", desc: "奥へもう一枚押す", k: 1, mul: 0.6 },                                                    // 奥へ STAMP_D × 2 × k ずらしてもう一枚
    { name: "輪転機", desc: "大きな判を次々押す", cd: 5, k: 1.6, n: 3, mul: 1 }],                                    // cd 秒ごとに、両翼から 横 × k の判を n 枚奥へ順に
  bomb_tether: [{ name: "もやい結び", desc: "綱の結び目が弾ける", p: 0.5, r: 8, mul: 0.8 },                         // つなぐたびに確率 p で、綱の先を半径 r
    { name: "三角張り", desc: "ふたつ前ともつなぐ", k: 1, mul: 0.6 },                                                   // ふたつ前の所とも (長さ × k まで)
    { name: "大張り網", desc: "太い綱で網を張る", cd: 6, k: 1.5, r: 6, mul: 1 }],                                     // cd 秒ごとに、最近の 3 か所とここを全部、半径 r の綱で
  bot_snail: [{ name: "粘液だまり", desc: "這った所がぬるりと弾ける", p: 0.3, r: 7, mul: 0.8 },                       // かじるたびに確率 p で、いまの所を半径 r
    { name: "分かれ道", desc: "となりも一緒にかじる", k: 1, mul: 0.6 },                                                // もう一方のとなりを半径 SNAIL_HIT × k
    { name: "大行列", desc: "一気に先まで這う", cd: 5, n: 6, r: 6, mul: 1 }],                                         // cd 秒ごとに、n 歩ぶん一気に這って半径 r で
  gun_camera: [{ name: "現像", desc: "写った一つが弾ける", p: 0.4, r: 8, mul: 0.8 },                         // 写すたびに確率 p で、写ったブロックの 1 つを半径 r
    { name: "二重露光", desc: "同じ所を重ねて写す", mul: 0.6 },                                                         // 同じ枠をもう 1 度
    { name: "パノラマ", desc: "横長に大きく写す", cd: 6, k: 3, mul: 1 }],                                               // cd 秒ごとに、横 × k の大きな枠
  stone_skip: [{ name: "波紋", desc: "最後に跳ねた所が波打つ", p: 0.4, r: 8, mul: 0.8 },                               // 投げるたびに確率 p で、最後に跳ねた所を半径 r
    { name: "二枚投げ", desc: "もう一方の翼からも投げる", k: 1.5, mul: 0.6 },                                         // もう一方の翼から、跳ねる長さ × k
    { name: "百段跳び", desc: "扇に石を何枚も投げる", cd: 5, n: 5, mul: 1 }],                                          // cd 秒ごとに、扇に n 個
  bomb_fuse: [{ name: "口火", desc: "燃え尽きた先が爆ぜる", p: 0.5, r: 10, mul: 1 },                                  // 確率 p で、導火線の先を半径 r
    { name: "枝火", desc: "先で左右に分かれる", k: 1, mul: 0.6 },                                                      // 導火線の先から左右へ (長さ × 0.5 × k)
    { name: "大導火線", desc: "太い火が四方へ走る", cd: 6, n: 4, k: 1.2, r: 8, mul: 0.8 }],                          // cd 秒ごとに、太さ r の導火線を n 本 (長さ × k)
  bot_knight: [{ name: "駒取り", desc: "跳んだ先がはじける", p: 0.3, r: 8, mul: 0.8 },                                // 跳ぶたびに確率 p で、着いた所を半径 r
    { name: "両取り", desc: "二か所を同時に突く", k: 1, mul: 0.6 },                                                    // 着いた所から跳べるもう 1 か所を半径 KNIGHT_HIT × k
    { name: "八方跳び", desc: "跳び先を八つ同時に突く", cd: 5, r: 6, mul: 0.8 }],                                     // cd 秒ごとに、跳べる 8 か所を半径 r
  gun_loom: [{ name: "ほつれ", desc: "ほつれた糸が弾ける", p: 0.4, r: 8, mul: 0.8 },                                   // 織るたびに確率 p で、段のどこかを半径 r
    { name: "二丁杼", desc: "二本の杼で二段織る", k: 1, mul: 0.6 },                                                      // 1 段奥を逆向きに、幅 × k
    { name: "大織機", desc: "何段も一度に織る", cd: 6, n: 4, k: 1.4, mul: 0.8 }],                                       // cd 秒ごとに、手前から n 段を幅 × k
  top_steel: [{ name: "はじき独楽", desc: "止まる時に弾ける", p: 0.4, r: 9, mul: 1 },                                  // 放つたびに確率 p で、止まるときに半径 r
    { name: "二つ独楽", desc: "もう一方からも独楽を放つ", k: 1, mul: 0.6 },                                            // もう一方の翼から、歩数 × k
    { name: "大独楽", desc: "大きな独楽が広く削る", cd: 5, r: 10, k: 1.5, mul: 1 }],                                   // cd 秒ごとに、半径 r の独楽 (歩数 × k)
  bomb_spring: [{ name: "反動", desc: "ほどけきると中心が爆ぜる", p: 0.5, r: 12, mul: 1 },                         // 確率 p で、ほどけきったとき中心を半径 r
    { name: "二重ぜんまい", desc: "逆巻きにもう一本ほどける", k: 1, mul: 0.6 },                                         // 逆向きの渦巻き (長さ × k)
    { name: "大ぜんまい", desc: "太い渦が大きく広がる", cd: 6, k: 1.3, r: 8, mul: 0.8 }],                              // cd 秒ごとに、太さ r で広がり方 2 倍の渦巻き (長さ × k)
  bot_chisel: [{ name: "欠け飛び", desc: "欠けがとなりを砕く", p: 0.3, r: 8, mul: 0.8 },                               // 削るたびに確率 p で、となりのブロックを半径 r
    { name: "二本鑿", desc: "二番目の出っぱりも削る", k: 1, mul: 0.6 },                                                // 2 番目に出っぱったブロックを半径 CHISEL_HIT × k
    { name: "大彫刻", desc: "出っぱりをまとめて削る", cd: 5, n: 10, r: 6, mul: 0.8 }],                                // cd 秒ごとに、面が 2 つ以上のブロックを n 個まで半径 r
  gun_morse: [{ name: "雑音", desc: "信号に雑音がはじける", p: 0.4, r: 8, mul: 0.8 },                                  // 撃つたびに確率 p で、打った信号のどこかを半径 r
    { name: "二本の電線", desc: "横の電線にも同じ字", k: 1, mul: 0.6 },                                                // 横にずれた電線にも、点の半径 × k で
    { name: "一斉送信", desc: "扇に長い信号を送る", cd: 6, n: 3, k: 2, mul: 0.8 }],                                   // cd 秒ごとに、扇に n 本、k 字ずつ
  rake_iron: [{ name: "土くれ", desc: "かき終わりに土がはじける", p: 0.4, r: 10, mul: 1 },                             // 撃つたびに確率 p で、かき寄せ終えた所を半径 r
    { name: "二本熊手", desc: "両方の翼でかき寄せる", k: 1.5, mul: 0.6 },                                              // もう一方の翼からも、歩数 × k
    { name: "大熊手", desc: "幅の広い熊手でかく", cd: 5, n: 7, k: 2, r: 9, mul: 0.8 }],                               // cd 秒ごとに、幅 × k に太さ r の爪 n 本
  bot_spider: [{ name: "毒牙", desc: "かんだ所に毒が回る", p: 0.35, r: 10, mul: 0.6 },                                  // かむたびに 確率 p ではじける
    { name: "八つ脚", desc: "となりのブロックもかむ", mul: 0.6 },                                                   // となりのむき出しのブロックも (威力 × mul)
    { name: "蜘蛛の巣", desc: "まわりに巣を張って締める", cd: 5, r: 26, mul: 1.6 }],                                // cd 秒ごとに、蜘蛛のまわり r に巣 (威力 × mul)
  // 化石ボットの進化 (game/fossil-bot.js。威力は fosFx = 進化の追加効果の威力の表 fxDmg × 太古の目覚め。ティラノはかむ力)。ボットなので耐久は使わない
  bot_trilo: [{ name: "共鳴音波", desc: "削った列の奥まで響く", depth: 2, mul: 0.7 },                                   // 削った列から音波が岩の奥へ響き、奥 depth 列のブロックも揺さぶる (装甲を無視)
    { name: "弱点看破", desc: "まわりの装甲が消える", r: 4, max: 28, sec: 20 },                                         // 削った所のまわり r ブロックは、sec 秒のあいだ装甲が消える (どの船のどの武器でも)
    { name: "カンブリア爆発", desc: "群れがまわりへ突っ込む", cd: 4, n: 10, speed: 310, range: 440, r: 4, pierce: 3, endR: 14, mul: 1.3 }],   // 小さな三葉虫の群れが、まわりのむき出しのブロックへ泳いでいく
  bot_ammo: [{ name: "泡ぶく", desc: "泡が空へのぼってはじける", n: 3, speed: 95, range: 230, r: 4, endR: 14, mul: 1.1 },   // 水を飲むたびに泡が空の側へのぼり、ブロックに当たってはじける
    { name: "一気飲み", desc: "まわりの水を一気に飲む", cd: 3, r: 4, max: 34 },                                           // ときどき、まわり r ブロックの水を一気に飲みほす
    { name: "殻の砲弾", desc: "殻を撃ち出して貫く", cd: 3.5, speed: 530, range: 360, r: 14, pierce: 10, endR: 30, mul: 2.6 }],   // 殻を回しながら撃ち出し、10 個貫いて大きくはじける
  bot_ptera: [{ name: "つかみ取り", desc: "急降下してつかみ取る", cd: 1.2, range: 180, mul: 1.5 },                       // 持ち主のまわりのブロックへ急降下して、かぎ爪でつかみ取る
    { name: "追い風", desc: "持ち主の船が速くなる", mul: 1.3 },                                                         // 持ち主の船の速さ × 1.3
    { name: "翼竜の群れ", desc: "仲間が増えて多く運ぶ", n: 2 }],                                                         // 2 羽の仲間といっしょに運ぶ (1 回で運ぶ数 × 3)
  bot_rex: [{ name: "狩りの昂り", desc: "かむほど速くなる", per: 0.25, max: 7, keep: 3 },                          // かみ砕くたびに昂り、かむのが速くなる (最大 × 2.75)
    { name: "地鳴りの足音", desc: "足音でまわりが割れる", step: 26, r: 16, mul: 0.8 },                                  // 突進する足音で、まわりのブロックが揺れて割れる
    { name: "暴君の咆哮", desc: "咆哮が扇に広がり砕く", cd: 4, rows: 3, step: 28, ang: 0.45, r: 17, mul: 1.7 }],        // 咆哮が扇に広がり、前のブロックを次々に砕く
};
for (const k in AWK) EQUIPS[k].awk = AWK[k];
/* ---------- 覚醒 1 回ごとの伸び (ユーザーの指示: すべての武器の効果を、1 回覚醒するごとに少しずつ攻撃回数が増えたり豪華に) ----------
   追加効果は付いたあとも、覚醒 (化石ボットは進化) 1 回ごとに少しずつ強くなる。AWK_GROW[装備] = [段 1, 段 2] の、最大の覚醒 (武器は覚醒 10・化石ボットは進化 3) のときの数字。
   付いた覚醒 (AWK の数字) から最大の覚醒まで、1 回ごとに等しく伸びる (書いていない性能は伸びない)。AWK_INT の性能 (数・貫く数・上限 …) は整数に丸める。
   段 3 (最大の覚醒で付く効果) は、そのあとの覚醒が無いので伸びない。
   伸ばすのは「攻撃の回数」(数・貫く数・間かく cd を短く・まわりの数 …) と「大きさ・長さ」(半径・続く秒 …)。1 回の覚醒で、どの効果もどれか 1 つは必ず変わる (check.js の「5. 抜け」が見る)。
   見た目も豪華に: 伸びた分だけ、効果の絵に光の粒 (fx/awk_lux) と飛ぶものの光の尾が付く (render/awake-fx.js の awkLux)。
   新しい装備にも、段 1・段 2 の伸びを書く (check.js が見る) */
const AWK_GROW = {
  drill_starter: [{ every: 4, r: 22 }, { bitK: 1.25 }],                    // 衝撃波が早く・大きく / 穂先の削る円が大きく
  gun_water: [{ r: 16, mul: 0.7 }, { cd: 0.7, pierce: 5, r: 10 }],         // しぶきが大きく / 水の弾が速く撃てて、たくさん貫く
  ray_ice: [{ r: 22, mul: 1.4 }, { n: 4, len: 120 }],                      // 冷気が大きく / 分かれる光線が 4 本に・長く
  blade_leaf: [{ n: 2, cd: 0.4 }, { cd: 1.5, r: 48 }],                     // 手裏剣が 2 枚ずつ・速く / つむじ風が速く・大きく
  gun_sand: [{ n: 4, range: 75 }, { cd: 1.9, r: 32, sec: 2.5 }],           // つぶてが増える / 砂嵐が早く・大きく・長く
  boom_coral: [{ cd: 0.13, r: 11 }, { n: 4, k: 0.7 }],                     // 真珠をたくさん / 4 つに分かれる
  gun_snow: [{ n: 7, r: 10 }, { n: 4, roll: 1.6 }],                        // つららが増える / 小雪玉が 4 つ・長く転がる
  bot_cloud: [{ n: 3, reach: 58 }, { cd: 2.2, r: 28 }],                    // 3 回まで飛び移る / 雨雲が早く・大きく
  bot_flower: [{ suck: 1.7 }, { cd: 2.2 }],                                 // 吸い込む範囲 / 花吹雪が早く (広げすぎると重い)
  bot_worm: [{ n: 2, cd: 0.6, burst: 13 }, { cd: 1.8, r: 32 }],            // 酸を 2 つずつ・速く / 地響きが早く・大きく
  bomb_soil: [{ n: 7, r: 10 }, { n: 2, rk: 1.5 }],                          // 破片が増える / 余震が 2 回に・大きく
  bomb_mushroom: [{ n: 4, rk: 0.62 }, { v: 18, life: 1.35 }],              // 毒の雲が 4 つに / 遠くまで漂い、長く残る
  bomb_fruit: [{ rk: 1.3, sec: 2.8, hz: 3 }, { n: 4, pct: 72 }],           // 果汁が大きく・長く / 小さな種が増える
  drill_copper: [{ jump: 3, k: 0.65 }, { max: 16, r: 15 }],                // 3 つ先の鉱脈まで飛び移る / はじける数が増える
  ray_prism: [{ r: 16, mul: 0.85 }, { max: 6, sec: 1.7 }],                 // 虹の欠片が大きく / 残る光が増える・長く
  bomb_moss: [{ every: 4.2, gen: 3 }, { pow: 1.75 }],                       // 早く・もう 1 代先まで芽吹く / 光合成が強く
  hammer_bedrock: [{ cd: 1.7, sec: 1.1 }, { n: 2, cd: 2.4, endR: 32 }],    // 大振りが早く・長く / 流星が 2 つに
  drill_steam: [{ k: 3, at: 0.8 }, { r: 26, mul: 2 }],                      // 打撃が三度に・早く始まる / 大きく爆ぜる
  pile_iron: [{ n: 3, r: 12 }, { r: 28, mul: 2.1 }],                        // 割れ目が増える / 大きく爆ぜる
  gun_magma: [{ r: 20, sec: 4, hz: 3 }, { cd: 0.8, r: 23 }],               // 溶岩だまりが大きく・長く / 噴火が早く・大きく
  flame_coal: [{ n: 4, endR: 13 }, { cd: 0.75, r: 23 }],                   // 火の粉が増える / 陽炎が早く・大きく
  saw_iron: [{ cd: 0.33, pierce: 3 }, { cd: 1.8, r: 13, pierce: 14 }],     // 刃こぼれが速く・貫く / 丸鋸が早く・大きく
  bot_turret: [{ depth: 5, r: 10 }, { cd: 1.7, pierce: 9 }],               // 曲射が奥まで / 狙撃が早く・貫く
  bot_bell: [{ sec: 2.1, hz: 4, rk: 0.95 }, { n: 7, endR: 15 }],           // 余韻が長く・広く / 鈴が増える
  bomb_blast: [{ k: 0.38 }, { k: 0.85 }],                                   // 発破がもっと速く / 続きの発破が増える
  bomb_auger: [{ n: 4, mul: 0.9 }, { bk: 1.7 }],                            // 削りかすが増え・強く (はじける大きさは変えない: 掘っている穴を自分で空けてしまう) / 分かれたドリルが長く掘る
  gun_tick: [{ n: 6, endR: 13 }, { rk: 1.1, mul: 0.9 }],                   // 欠片が増える / 二度目が大きく・強く
  gun_glass: [{ n: 4, rk: 1 }, { cd: 2, r: 32, sec: 2.2 }],                // 二度割れのかけらが増え・遠くまで / バラ窓が早く・大きく・長く
  gun_horn: [{ rk: 0.9, mul: 0.8 }, { n: 3, r: 11, mul: 0.75 }],            // 反響が遠くまで・強く / 共鳴が増え・大きく
  bomb_gas: [{ n: 5, sec: 2.2, mul: 0.45 }, { n: 3, r: 22, mul: 1.4 }],     // 残り火が増え・長く / 誘爆が増え・大きく
  bot_owl: [{ depth: 3, mul: 0.8 }, { cd: 1.6, r: 26 }],                   // 奥まで深く・強く / 羽ばたきが早く・広く
  bomb_rust: [{ r: 14, mul: 0.9 }, { n: 6, endR: 11 }],                     // 錆び落ちが大きく・強く / 酸のしずくが増え・大きく
  hook_chain: [{ r: 14, mul: 0.8 }, { n: 4, mul: 0.45 }],                   // 引き裂きが大きく・強く / 鎖打ちが増え・強く
  bot_gear: [{ n: 4, mul: 0.45 }, { k: 0.25, max: 3 }],                     // 火花が増え・強く / 早く・深く食い込む
  gun_mortar: [{ n: 7, mul: 0.55 }, { rk: 1.1, mul: 0.9 }],                // 破片が増え・強く / 二度目が大きく・強く
  bot_bat: [{ r: 12, mul: 0.6 }, { n: 5, sp: 1.6 }],                        // 超音波が広く・強く / もっと集まり・速く
  scythe_mist: [{ range: 170, mul: 0.85 }, { sec: 0.15, mul: 0.8 }],       // 霧の刃が遠くまで・強く / 返し刃が早く・強く
  bomb_toll: [{ rk: 2.2, mul: 0.45 }, { n: 7, mul: 0.8 }],                 // 遠鳴りが遠くまで・強く / かけらが増え・強く
  gun_tube: [{ r: 20, mul: 0.9 }, { mul: 0.9 }],                           // 放電が大きく・強く / 枝分かれが強く
  bomb_fire: [{ n: 6, mul: 0.5 }, { k: 1, mul: 1 }],                        // 火の粉が増え・強く / 二段目が満開に・強く
  umb_mist: [{ pierce: 4, mul: 0.5 }, { mul: 0.9 }],                       // 雨粒が深く・強く / 増えた傘が強く
  bot_mouse: [{ r: 14, mul: 0.55 }, { n: 3, mul: 0.9 }],                   // かじり跡が大きく・強く / もっと何匹も・強く
  gun_heat: [{ lv: 2 }, { n: 4, mul: 0.8 }],                                // 余熱が多く / 溶けた鉄が増え・強く
  wire_saw: [{ k: 1, mul: 0.85 }, { p: 0.9, mul: 0.6 }],                   // 二本目の糸が長く・強く / 火花がよく散り・強く
  bomb_wedge: [{ d: 18, r: 11, mul: 0.65 }, { a: 0.35, mul: 0.95 }],       // 割れ目が大きく・強く / ななめの楔が強く
  bot_lamp: [{ mul: 0.9 }, { p: 0.6, r: 12, mul: 0.8 }],                   // 二筋目が強く / よく焼けて・大きく
  gun_arc: [{ p: 0.5, r: 12, mul: 0.6 }, { k: 1, mul: 0.85 }],             // よく弾けて・大きく / もう一筋が長く・強く
  plane_paper: [{ p: 0.7, r: 11, mul: 0.6 }, { k: 2, mul: 0.9 }],          // よく弾けて・大きく / 何度も折り返す
  bomb_boil: [{ p: 0.6, r: 12, mul: 0.6 }, { n: 12 }],                     // よく弾けて・大きく / 12 方向に
  bot_pend: [{ p: 0.6, r: 13, mul: 0.7 }, { mul: 0.9 }],                   // よく砕けて・大きく / 2 つ目が強く
  gun_gatling: [{ p: 0.5, r: 11, mul: 0.6 }, { mul: 0.9 }],               // よく燃えて・大きく / 二本目が強く
  fist_spring: [{ d: 20, r: 12, mul: 0.65 }, { p: 0.7, mul: 0.9 }],        // 遠くまで・大きく / よく続いて・強く
  bomb_lead: [{ p: 0.55, r: 12, mul: 0.7 }, { k: 2 }],                     // よく溶けて・大きく / 何度も跳ねる
  gun_fork: [{ p: 0.3, r: 10, mul: 0.6 }, { mul: 1 }],                      // よく弾けて・大きく / ちがう素材も強く
  bubble_soap: [{ p: 0.45, k: 2.2, mul: 1.8 }, { reach: 64 }],            // よく出て・大きく / 遠くの泡も
  bot_spider: [{ p: 0.6, r: 13, mul: 0.7 }, { mul: 0.9 }],
  bomb_cracker: [{ p: 0.35, r: 15, mul: 1.2 }, { k: 0.9, mul: 1 }],          // よく爆ぜて・大きく / 二本目も長く・強く
  bot_organ: [{ p: 0.3, r: 13, mul: 0.7 }, { mul: 0.9 }],
  gun_sign: [{ p: 0.12, r: 10, mul: 0.6 }, { mul: 0.9 }],                  // よく弾けて・大きく / 二枚目も強く
  yoyo_steel: [{ p: 0.45, r: 12, mul: 0.7 }, { mul: 0.9 }],
  bomb_domino: [{ p: 0.3, r: 14, mul: 1 }, { mul: 0.9 }],                  // よく弾けて・大きく / 一段下も強く
  bot_wisp: [{ p: 0.35, r: 14, mul: 0.8 }, { mul: 0.9 }],                  // よく燃えて・大きく / 二つ目も強く
  bomb_anchor: [{ p: 0.3, r: 13, mul: 0.8 }, { d: 2.6, mul: 0.9 }],        // よく弾けて・大きく / 二本目も強く
  bot_jelly: [{ p: 0.22, r: 11, mul: 0.7 }, { mul: 0.9 }],                 // よく弾けて・大きく / 外の触手も強く
  gun_twig: [{ p: 0.35, r: 11, mul: 0.7 }, { mul: 0.9 }],                  // よく咲いて・大きく / まん中も強く
  pin_sew: [{ r: 70, mul: 0.8 }, { d: 12 }],                                // 遠くまでつながり・強く / もっと奥へ
  bomb_vortex: [{ r: 20, mul: 1 }, { k: 0.65, mul: 0.9 }],                  // 大きく・強く / 内の渦も大きく
  bot_mirror: [{ p: 0.5, r: 16, mul: 0.9 }, { mul: 0.9 }],                  // よく映して・大きく / 四方も強く
  bomb_smoke: [{ p: 0.6, r: 14, mul: 0.9 }, { k: 0.95, mul: 0.9 }],         // よくはじけて・大きく / 二つ目も大きく
  bot_moth: [{ p: 0.8, r: 12, mul: 0.8 }, { k: 1, mul: 0.9 }],              // よく舞って・大きく / もう一匹も同じ広さで
  gun_warp: [{ p: 0.5, r: 12, mul: 0.8 }, { k: 1, mul: 0.9 }],              // よく裂けて・大きく / 二つ目も遠く
  grind_iron: [{ p: 0.5, r: 11, mul: 0.8 }, { k: 1, mul: 0.9 }],            // よく散って・大きく / 斜めも長く
  bomb_cross: [{ p: 0.7, r: 12, mul: 1 }, { k: 0.9, mul: 0.8 }],            // よくはじけて・大きく / 斜めも長く
  bot_pigeon: [{ p: 0.7, r: 14, mul: 1 }, { k: 1.1, mul: 0.9 }],            // よく燃えて・大きく / 二羽目も大きく
  gun_rod: [{ p: 0.7, r: 12, mul: 1 }, { k: 0.9, mul: 0.8 }],               // よく弾けて・大きく / 地中へも長く
  wind_spring: [{ p: 0.95, d: 20, r: 12, mul: 0.9 }, { k: 0.9, mul: 0.9 }],  // よく跳んで・遠く大きく / 二つ目も遠く
  bomb_grate: [{ p: 0.7, r: 12, mul: 1 }, { k: 1.2, mul: 0.9 }],             // よく弾けて・大きく / 二枚目も大きく
  bot_scope: [{ p: 0.9, mul: 0.8 }, { k: 1.3, mul: 0.9 }],                   // よく撃ち抜いて / 二つ目も大きく
  gun_quake: [{ p: 0.9, r: 12, mul: 1 }, { d: 24, mul: 0.9 }],               // よく弾けて・大きく / もっと深く
  stamp_type: [{ p: 0.8, r: 10, mul: 1 }, { k: 1.4, mul: 0.9 }],             // よくにじんで・大きく / もっと奥へ
  bomb_tether: [{ p: 0.9, r: 12, mul: 1 }, { k: 1.4, mul: 0.9 }],            // よく弾けて・大きく / もっと遠くとも
  bot_snail: [{ p: 0.7, r: 11, mul: 1 }, { k: 1.6, mul: 0.9 }],              // よく弾けて・大きく / となりを大きく
  gun_camera: [{ p: 0.8, r: 12, mul: 1 }, { mul: 1 }],                       // よく弾けて・大きく / 重ねた 1 枚も強く
  stone_skip: [{ p: 0.8, r: 12, mul: 1 }, { k: 2.2, mul: 0.9 }],             // よく波打って・大きく / もっと長く跳ねる
  bomb_fuse: [{ p: 0.9, r: 14, mul: 1.2 }, { k: 1.6, mul: 0.9 }],            // よく爆ぜて・大きく / 枝を長く
  bot_knight: [{ p: 0.7, r: 12, mul: 1 }, { k: 1.6, mul: 0.9 }],             // よくはじけて・大きく / もう 1 か所を大きく
  gun_loom: [{ p: 0.8, r: 12, mul: 1.2 }, { k: 1.6, mul: 0.9 }],             // よくほつれて・大きく / 二段目を広く
  top_steel: [{ p: 0.8, r: 13, mul: 1.4 }, { k: 1.8, mul: 0.9 }],            // よく弾けて・大きく / もう一つを長く
  bomb_spring: [{ p: 0.9, r: 16, mul: 1.2 }, { k: 1.6, mul: 0.9 }],          // よく爆ぜて・大きく / 逆巻きを長く
  bot_chisel: [{ p: 0.7, r: 12, mul: 1 }, { k: 1.6, mul: 0.9 }],             // よく欠けて・大きく / 二本目を太く
  gun_morse: [{ p: 0.8, r: 12, mul: 1.2 }, { k: 1.6, mul: 0.9 }],              // よく雑音がはじけ・大きく / 二本目を太く
  rake_iron: [{ p: 0.8, r: 14, mul: 1.3 }, { k: 2.2, mul: 0.9 }],              // よくはじけ・大きく / もう一方を長く
  gun_helix: [{ p: 0.3, r: 11, mul: 0.7 }, { mul: 0.9 }],                  // よく弾けて・大きく / まん中も強く
  pinch_iron: [{ p: 0.6, r: 11, mul: 0.8 }, { mul: 1 }],                   // よくむしり・大きく / もう一方も強く
  gun_rail: [{ p: 0.25, r: 11, mul: 0.6 }, { mul: 0.9 }],                  // よく弾けて・大きく / 二本目も強く
  net_iron: [{ p: 0.28, r: 11, mul: 0.6 }, { mul: 0.9 }],                   // よく弾けて・大きく / 二度目も強く
  bot_trilo: [{ depth: 4, mul: 0.9 }, { max: 40 }],                         // 音波が奥まで / 装甲の消える所が増える
  bot_ammo: [{ n: 5, endR: 18 }, { cd: 2.3, max: 46 }],                     // 泡が増える / 早く・たくさん飲む
  bot_ptera: [{ cd: 0.8, mul: 1.9 }, { mul: 1.4 }],                         // つかみ取りが早く・強く / 追い風が強く
  bot_rex: [{ max: 9, keep: 4 }, { step: 20, r: 20 }],                      // 昂りが高く・長く / 足音が多く・大きく
};
const AWK_INT = { n: 1, pierce: 1, max: 1, gen: 1, depth: 1, jump: 1, rows: 1 };   // 整数に丸める性能 (数・貫く数・上限・代・奥行き)
/* 覚醒の数ごとの効果の数字を、起動のときに作り置く: e.awkUp[段 − 1][覚醒の数]。付く前の覚醒の数は付いたときの数字 (使わない) */
for (const k in AWK){
  const e = EQUIPS[k], T = awakeTiers(e), M = weaponMaxAwake(e), G = AWK_GROW[k] || [];
  e.awkUp = e.awk.map((base, t) => {
    const g = G[t], from = T[t], span = M - from, out = [];
    for (let a = 0; a <= M; a++){
      if (!g || a <= from || span <= 0){ out.push(base); continue; }
      const o = Object.assign({}, base), f = (a - from) / span;
      for (const q in g){ const v = base[q] + (g[q] - base[q]) * f; o[q] = AWK_INT[q] ? Math.round(v) : v; }
      out.push(o);
    }
    return out;
  });
}
// 段 t の効果の、いまの覚醒の数での数字 (段に届いているかは見ない: 投げたときの段を覚えているボムなど)。lv を省くといまの段
const awkNow = (e, t, lv) => e.awkUp[t - 1][weaponAwake(e, lv)];
// 段ごとの効果の数字 (いまの段までの効果だけ。無ければ null)。覚醒 1 回ごとに伸びた数字 (awkUp)
const awkOf = (e, t) => e.awk && awakeTier(e) >= t ? awkNow(e, t) : null;
// 段 t の効果が、付いてから何回伸びたか (伸びない効果は 0) / 伸びきるまでの割合 (0〜1)。lv を省くといまの段
function awkGrowN(e, t, lv){
  const G = AWK_GROW[e.key];
  if (!e.awk || !G || !G[t - 1]) return 0;
  return Math.max(0, weaponAwake(e, lv) - awakeTiers(e)[t - 1]);
}
function awkGrowF(e, t, lv){
  const span = weaponMaxAwake(e) - awakeTiers(e)[t - 1];
  return span > 0 ? awkGrowN(e, t, lv) / span : 0;
}
// 威力の mul 倍 (整数。1 以上)
const awkDmg = (dmg, mul) => Math.max(1, Math.round(dmg * mul));
// 化石ボットの進化の追加効果の威力 (段の表 fxDmg か かむ力 × 太古の目覚め。整数・1 以上)。data/fossil.js の fosMul は関数の中から呼ぶ
//   自機のレベルの分 (lvDmg) も上乗せする (ほかの武器と同じ。かむ力は weaponDmg の中で上乗せされる)
const fosFx = (e, lv) => Math.max(1, Math.round((e.fxDmg ? lvDmg(e.fxDmg[(lv || weaponLv(e)) - 1]) : weaponDmg(e, lv)) * fosMul()));
// 覚醒の段の効果で、掘る速さがおよそ何倍になるか (見積もり用: tools/check.js の「10. バランス」)
const AWK_GAIN = [1, 1.1, 1.25, 1.45];
// 覚醒 1 回ごとの伸びの分 (段 1・段 2 の効果が伸びきったときに足す)。武器 e の Lv lv の、掘る速さのおよその倍率
const AWK_GROW_GAIN = [0.1, 0.07];
function awkGain(e, lv){
  const t = awakeTier(e, lv);
  let g = AWK_GAIN[t];
  for (let k = 1; k <= 2 && k <= t; k++) g += AWK_GROW_GAIN[k - 1] * awkGrowF(e, k, lv);
  return g;
}

// 覚醒の段か (lv → lv + 1 の強化で覚醒する)
const awakeStep = (e, lv) => !!e.awake && (lv + 1) % AWAKE_EVERY === 0;
// 性能 (覚醒で強くなる性能なら、その分を足す。2 つ目の性能 key2 も)。毎フレーム呼んでよい (何も作らない)
// awake.max があれば、1 つ目の性能はそこまでしか上がらない (クラウドボットの雷の本数)
function weaponStat(e, key, lv){
  const a = e.awake;
  if (!a) return e[key];
  const per = (a.key === key ? a.per : 0) + (a.key2 === key ? a.per2 : 0);
  if (!per) return e[key];
  const v = e[key] + per * weaponAwake(e, lv);
  return a.max !== undefined && a.key === key && v > a.max ? a.max : v;
}
// 覚醒の効果の見せ方: 「11/秒」「133%」「2本」。2 つ目の性能があれば「40%・109%」
const awakeOne = (e, key, unit, pct, lv) => { const v = Math.round(weaponStat(e, key, lv) * 100) / 100; return pct ? Math.round(v / e[key] * 100) + "%" : v + (unit || ""); };
const awakeText = (e, lv) => { const a = e.awake; return awakeOne(e, a.key, a.unit, a.pct, lv) + (a.key2 ? "・" + awakeOne(e, a.key2, a.unit2, a.pct2, lv) : ""); };
// 回収範囲 (ワールド単位。回収の装備だけ: フラワーボット)。毎フレーム呼んでよい
const grabRange = (e, lv) => Math.round(e.grab[(lv || weaponLv(e)) - 1] * weaponStat(e, "grabMul", lv) / 100);
// ボットのまわりの吸い込む範囲 (ワールド単位。回収の装備だけ)。覚醒で広がる
const grabSuck = (e, lv) => Math.round(e.suck * weaponStat(e, "grabMul", lv) / 100);
// 1 回に撃つ弾の数 (飛び道具 = 1 つの銃口の数 × 銃口の数。光線は貫く数、投げる武器 (ブーメラン・雪玉) は 1 つで何回も当たる分 hits も。ほかは 1)
const weaponShots = (e, lv) => !e.shot ? (e.kind === "hammer" ? e.count : 1) : weaponStat(e, "count", lv) * e.muzzles.length * (e.shot.mode === "ray" ? weaponStat(e, "pierce", lv) : e.shot.mode === "prism" ? weaponStat(e, "bounce", lv) + 1 : e.shot.hits || 1);
// 毎秒の威力 (整数。装甲は引く前)
const weaponDps = (e, lv) => e.dmg ? weaponDmg(e, lv) * weaponStat(e, "hz", lv) * weaponShots(e, lv) : 0;
// 1 つのブロックに 1 秒に当てる回数の目安 (サブ機の道さがし。飛び道具の扇は広がるので、1 つのブロックには 2 発まで数える)
const weaponHitHz = (e, lv) => weaponStat(e, "hz", lv) * (e.pile || 1) * (e.shot && (e.shot.mode === "ray" || e.shot.mode === "prism") ? 1 : Math.min(2, weaponShots(e, lv)));   // (パイルバンカーは 1 発が pile 倍)
// 飛び道具の届く距離 (覚醒で伸びる reach があれば、それ)
const gunRange = e => e.reach && e.shot ? weaponStat(e, "reach") : e.shot.range;

/* ---------- 船の装備 (自機 = state.equip / サブ機 k = state.subs[k].equip: game/sub.js / オプション q = state.opts[q].equip: game/option.js) ----------
   装備は1つずつしか無いので、どれか1つの船の1つの受け口にしか付かない (付けると、ほかの船からは外れる)。
   eq を省くと自機の装備 */
// 全部の船の装備 (自機・持っているサブ機・持っているオプションの順。付け替えのときだけ呼ぶ)
const shipEquipMaps = () => [state.equip].concat(state.subs.map(S => S.equip), state.opts.map(O => O.equip));
const equipOf = (eq, slot) => EQUIPS[eq[slot]] || null;
const equippedIn = slot => EQUIPS[state.equip[slot]] || null;
// その種類の受け口に付いている最初の装備 (右パネルの枠の絵)
const equippedOfType = type => { for (const s of slotsOfType(type)) if (EQUIPS[state.equip[s]]) return EQUIPS[state.equip[s]]; return null; };
// 装備が船 eq (省くと自機) のどこかの受け口に付いているか
const isEquipped = (key, eq) => { eq = eq || state.equip; for (const s of SLOT_KEYS) if (eq[s] === key) return true; return false; };
// 装備を付けているサブ機の番号 + 1 (どのサブ機にも付いていなければ 0)
const onSub = key => { for (let k = 0; k < state.subs.length; k++) if (isEquipped(key, state.subs[k].equip)) return k + 1; return 0; };
// 装備を付けているオプションの番号 + 1 (どのオプションにも付いていなければ 0)
const onOpt = key => { for (let q = 0; q < state.opts.length; q++) if (isEquipped(key, state.opts[q].equip)) return q + 1; return 0; };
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
  return !!e && !!e.cost && !state.owned[key] && hasMats(e.cost) && (!e.fossil || fosDone(e.fossil));   // 化石ボットは図鑑でその種類がそろってから (data/fossil.js)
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
