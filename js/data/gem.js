"use strict";
/* =========================================================
   data/gem.js - 宝石 (ジェム。ユーザーの指示: 素材を壊したときに超低確率で手に入り、装備と船体に挿す)

   宝石は **素材ごとに 1 種類** (はじまりの星の 29 素材)。名前は「素材 + 晶」
   - **手に入れるほど強くなる** (ユーザーの指示): 同じ宝石を持っている数がそのまま ★ (★1〜GEM_STAR_MAX)。使って減ることは無い。
     ★ は種類ごとなので、挿してある同じ宝石は全部強くなる (2 つ目を別の装備に挿しても、どちらも ★2)。
     数字は表の star (gemApply が g の数字を書きかえる = 働きのファイルはいつも g を読むだけ)。手に入れたときにも gemApply
   - 手に入り方: ブロックが壊れると、その素材を every 個掘るごとに必ず 1 つ出る (運によらない = 化石の図鑑と同じ考え方)。
     出るタイミングだけ乱数でばらす (GEM_JITTER) ので、遊んでいる体感は「超低確率でふいに出た」。落とし物として飛び散り、
     拾うと積み荷ではなく持ち物 (state.gems) に入る (積載量を使わない・耐久切れでも落とさない。game/gem.js)
   - **宝石は部位専用** (ユーザーの指示): 機首 / 両翼 / ボット / ボム / 機体 のどれかにだけ挿せる。
     素材と、その素材で作る装備が中身を決める (砂利 = ドリル / 水 = 水鉄砲 / 葉 = リーフブレード / 土 = 土爆弾 …)
   - 中身は その部位に、絵のある攻撃を 1 つ足す (ユーザーの指示: 効果が地味だった → どの宝石も絵のある攻撃と豪華な演出に作り直した。
     機首から双ドリルが飛び出す・雷雲が雷を降らす・果実の花火があがる …)。機体の宝石は、もとの数字の効き目 (威力 +・耐久の上限 …) も残す。
     威力は「挿した装備の威力 × pct %」なので、Lv1 でも Lv100 でも意味があり、序盤のバランスを壊さない
   - ソケット: 装備は覚醒の数 (GEM_AWAKE_AT) で、船体は船体の段 (GEM_HULL_LV) で 1 つずつ開く (どちらも 3 つまで)。
     宝石は装備に挿すので、装備をサブ機へ付け替えると宝石も一緒に動く。1 つの装備に同じ宝石は 1 つまで
   - 船体 (GEM_HULL) のソケットは機体に 1 組。自機とサブ機の全部に効く
   - 効果の数字は全部この表にある。働きは game/gem.js、絵は js/svg/gems.js・js/svg/gem-fx.js、描画は js/render/gem-fx.js
   - 作り置き: 挿す・外す・付け替え・覚醒・読み込みのときだけ gemApply() が表を作り直す (毎フレームは表を読むだけ。重さのきまり)。
     機体の宝石の分の数字 (gemAddDmg・gemHpK・gemCapK・gemLossK・gemFragN・gemEveryK) は、**それを読むファイルに置いてある**
     (data/equipment.js・data/ship.js・data/station.js・game/cargo.js・game/gem.js)。ここの gemApply が書き直す (data/ship.js の coatK と同じ考え方)
   ========================================================= */

const GEM_SOCKETS = 3;              // 1 つの装備 / 船体に挿せる数
const GEM_AWAKE_AT = [1, 4, 8];     // 装備のソケットが開く覚醒の数 (覚醒 1・4・8 回目)
const GEM_HULL_LV = [3, 12, 22];    // 船体のソケットが開く船体の段
const GEM_HULL = "hull";            // 船体のソケットのキー (state.socket の中の名前)
const GEM_JITTER = 0.4;             // 出るタイミングのばらつき (every の ±40%)
const GEM_PART_NAME = { nose: "機首", wing: "両翼", bot: "ボット", bomb: "ボム", hull: "機体" };
const GEM_PARTS = Object.keys(GEM_PART_NAME);

/* 宝石の表 (キー = 素材のキー)
     part: 挿せる部位 / name: 名前 / desc: 小さな解説 (12 字まで・数字は書かない・どれも別の文) /
     every: その素材を何個掘るごとに 1 つ / show: 画面に出す数字の形 (gemInfo) / pct: 挿した装備の威力の何 % (機体の宝石で pct を別の数字に使うものは dpct)
   星にある数から逆算してある (機首・両翼・ボム・機体 = 星全体で 3 個 / ボット = 4 個。合わせて約 90 個)
     star: ★ ごとの数字 { 性能のキー: [★2, ★3, ★4, ★5] } (★1 は表のもとの数字。★4・★5 は虹光晶で出やすくしたとき)
   どの宝石も、絵のある攻撃と豪華な演出が出る (ユーザーの指示: 地味だった → 全部作り直した)。働きは game/gem.js・絵は js/svg/gem-fx.js。
     cd: 続けて出せる間かく (秒) / speed・range・r: 飛ぶもの / endR: 飛び終わりの爆発 / pierce: 当たれる数 */
const GEMS = {
  /* ---------- 機首 (メインウェポンが当たったときに出る) ---------- */
  // 双ドリル: 機首の両脇に生えた小さなドリル 2 本が、突き抜けながら飛び出し、最後に砕ける (また生える)
  gravel:   { part: "nose", name: "砂利晶", desc: "双ドリルが飛び出す",   every: 5200, show: "cd",   pop: "drill", pct: 70, cd: 1.4, speed: 380, range: 170, r: 7, pierce: 3, endR: 16, reach: 22, side: 10, star: { pct: [100, 130, 155, 170] } },
  // うねる水流: 水の弾 2 発が、からみ合うようにうねって飛び、はじける
  water:    { part: "nose", name: "水脈晶", desc: "うねる水流を放つ",     every: 4800, show: "pct",  pop: "water", pct: 45, cd: 0.45, speed: 460, range: 210, r: 5, amp: 0.55, wave: 13, endR: 14, star: { pct: [65, 85, 100, 110] } },
  // 氷の花: 当てた所に odds % で氷の花が咲き、まわりへ氷の針が飛ぶ。針が当たったブロックは凍る (凍ったブロックにはどの武器も 1.5 倍: game/frost.js)
  ice:      { part: "nose", name: "氷結晶", desc: "氷の花が咲く",         every: 220,  show: "odds", pop: "ice", odds: 10, sec: 3, pct: 35, n: 6, speed: 300, range: 80, r: 4, star: { odds: [15, 20, 24, 26] } },
  // 連鎖の雷: each 回当てるごとに、雷がまわりのブロックへ鎖のように volt 回とび移る
  copper:   { part: "nose", name: "導銅晶", desc: "雷が鎖になって走る",   every: 230,  show: "volt", pop: "copper", pct: 45, each: 8, volt: 4, hop: 72, star: { pct: [55, 65, 72, 77], volt: [6, 8, 10, 11] } },
  // 虹の三条: 当てた所から虹の光線が 3 本に分かれて突き抜ける (spread = 広がりの角度)
  crystal:  { part: "nose", name: "星屑晶", desc: "虹の光線が分かれ走る", every: 220, show: "pct", pop: "prism", pct: 55, cd: 0.6, reach: 150, spread: 0.42, pierce: 3, star: { pct: [80, 105, 125, 140] } },

  /* ---------- 両翼 (サブウェポン。前にブロックがあると出る) ---------- */
  // 葉の手裏剣: 両翼から手裏剣が飛び、近くのブロックを追いかけて切り、次のブロックへ跳ぶ
  leaves:   { part: "wing", name: "翠葉晶", desc: "葉の手裏剣が追う",     every: 3400, show: "cd",   pop: "blade", pct: 55, cd: 1.1, n: 2, speed: 300, range: 200, r: 6, pierce: 3, home: 150, side: 11, at: 5, star: { pct: [80, 105, 125, 140] } },
  // 砂嵐: 砂の竜巻が前へゆっくり進み、触れたブロックを 1 秒に hz 回けずる
  sand:     { part: "wing", name: "砂塵晶", desc: "砂嵐が進む",           every: 1200, show: "pct",  pop: "sand", pct: 25, cd: 3.5, sec: 2.4, speed: 90, r: 26, hz: 5, range: 130, star: { pct: [36, 48, 57, 63] } },
  // 珊瑚の大輪: 大きな珊瑚の輪が突き抜けて飛び、泡を引いて船へ戻る (帰りは威力 back 倍)
  coral:    { part: "wing", name: "珊瑚晶", desc: "珊瑚の大輪が巡る",     every: 290,  show: "back", pop: "coral", pct: 55, cd: 2.4, speed: 300, reach: 130, r: 11, back: 2, star: { pct: [80, 105, 125, 140] } },
  // 雪崩玉: 雪玉が星の中心へ落ちながら転がり、当てるたびに大きくなり、最後に大きく砕ける
  snow:     { part: "wing", name: "霜花晶", desc: "雪玉が転がって育つ",   every: 240,  show: "pct",  pop: "snow", pct: 40, cd: 3, speed: 210, range: 230, r: 7, grow: 1.6, rmax: 20, pierce: 5, endR: 20, star: { pct: [60, 80, 95, 105] } },
  // 地揺れの分銅: 鎖の先の分銅が機体のまわりを回ってたたき、ときどき地面へ打ちつけて衝撃の輪を 3 重に走らせる
  bedrock:  { part: "wing", name: "岩盤晶", desc: "分銅が地を揺らす",     every: 500,  show: "hz",   pop: "hammer", pct: 40, hz: 2, r: 7, orbit: 40, spin: 2.2, cd: 2.6, quake: 64, star: { pct: [60, 80, 95, 105], hz: [3, 4, 5, 6] } },

  /* ---------- ボット (受け口ごとに挿す。耐久は使わない) ---------- */
  // 雷雲: ボットが狙ったブロックの上に雷雲がわき、n 本の雷を次々に落とす
  cloud:    { part: "bot",  name: "浮雲晶", desc: "雷雲が雷を降らす",     every: 1450, show: "cd",   pop: "bot", pct: 120, cd: 4.5, n: 4, r: 12, sky: 90, range: 170, star: { pct: [180, 240, 285, 315] } },
  // 花吹雪: ボットのまわりに花吹雪が舞ってブロックを切り、落とし物を持ち主へ吸い込む (フラワーボット以外も拾う)
  flower:   { part: "bot",  name: "花蜜晶", desc: "花吹雪で吸い寄せる",   every: 195,  show: "suck", pop: "bot", suck: 240, pct: 40, cd: 2.5, r: 40, star: { suck: [320, 400, 460, 500] } },
  // 大地の顎: 狙ったブロックから土の大あごが生えて、2 度かみつく
  humus:    { part: "bot",  name: "腐葉晶", desc: "大地の顎がかむ",       every: 175,  show: "cd",   pop: "worm", pct: 90, cd: 1.6, r: 16, range: 70, star: { pct: [130, 170, 200, 220] } },
  // 古代獣: 古代の獣の霊が突進し、ブロックを突き抜けて、最後に咆哮ではじける
  fossil:   { part: "bot",  name: "太古晶", desc: "古代獣が突進する",     every: 210,  show: "cd",   pop: "bot", pct: 70, cd: 7, speed: 300, range: 320, r: 14, pierce: 8, endR: 28, star: { pct: [105, 140, 165, 185] } },

  /* ---------- ボム (爆発したときに出る) ---------- */
  // 地割れ (まく数はユーザーの例): 1 度にまくボムが count 個増え、爆発のまわりの地面から岩のとげが輪になって突き出す
  soil:     { part: "bomb", name: "土塊晶", desc: "まく数が増えて地割れ", every: 10500, show: "count", pop: "bomb", count: 1, pct: 30, n: 6, ring: 1.25, star: { count: [2, 3, 4, 5] } },
  // キノコ雲: 爆発した所に毒のキノコ雲が立ちのぼり、毒の胞子が残る (装甲を無視する: game/bomb.js)
  mushroom: { part: "bomb", name: "胞子晶", desc: "キノコ雲が立ちのぼる", every: 650,  show: "pct",  pop: "poison", pct: 30, sec: 2, hz: 2, star: { pct: [45, 60, 71, 79] } },
  // 果実の花火: 爆発すると種が打ち上がり、色とりどりの花火になってはじける
  fruit:    { part: "bomb", name: "蜜果晶", desc: "果実の花火があがる",   every: 250,  show: "n",    pop: "fruit", pct: 40, n: 3, speed: 230, range: 120, r: 4, endR: 15, star: { n: [4, 5, 6, 7] } },
  // 苔の聖域: 爆発した所に苔の灯がともり (中の船の耐久が戻る: game/moss.js)、緑の波が脈打ってまわりをけずる
  moss:     { part: "bomb", name: "苔生晶", desc: "苔の聖域が波打つ",     every: 255,  show: "moss", pop: "moss", r: 30, sec: 15, heal: 0.8, pct: 25, hz: 1, wave: 5, star: { sec: [20, 25, 29, 31], heal: [1.1, 1.4, 1.62, 1.77] } },

  /* ---------- 機体 (船体のソケット。自機とサブ機の全部に効く。機体の宝石の攻撃は耐久を使わない) ---------- */
  // 炎の尾: 高速移動の噴射が後ろを焼き、燃える火の跡を残す
  coal:     { part: "hull", name: "炭火晶", desc: "炎の尾を引く",         every: 1335, show: "pct",  pop: "bomb", pct: 20, hz: 4, r: 12, back: 20, fire: 0.3, fsec: 1.6, star: { pct: [30, 40, 48, 52] } },
  // 衝撃波: 機体が触れているブロックを削り、ときどき衝撃の輪がまわりへ走る
  stone:    { part: "hull", name: "堅岩晶", desc: "体当たりで衝撃波",     every: 3135, show: "pct",  pop: "hammer", pct: 30, hz: 1, r: 22, cd: 1.2, wave: 58, star: { pct: [45, 60, 71, 79] } },
  // 草の刃: 基地の外にいる間 (動いていても)、耐久が少しずつ戻り、まわりのブロックから草の刃が芽吹いて切る
  grass:    { part: "hull", name: "若草晶", desc: "まわりに草の刃が芽吹く", every: 545, show: "regen", pop: "moss", heal: 0.5, pct: 35, cd: 1.2, n: 3, range: 80, star: { heal: [0.8, 1.1, 1.33, 1.48] } },
  // 蔦の鞭: ときどき蔦の鞭がまわりのブロックを打ち、吸引範囲の外の山を引き寄せる (自機)
  vine:     { part: "hull", name: "蔦晶",   desc: "蔦の鞭が打ち引き寄せる", every: 40,  show: "k",    pop: "blade", cd: 2, k: 3, pct: 40, n: 3, range: 110, star: { k: [4, 5, 6, 7] } },
  // 古代の柱: ときどき古代の紋が浮かび、まわりのブロックから石の柱が突き上げる。1 回の出撃に 1 度だけ、耐久が尽きても耐える
  ruin:     { part: "hull", name: "古代晶", desc: "古代の柱が守り撃つ",   every: 535,  show: "hp",   pop: "drill", hp: 20, dpct: 60, cd: 5, n: 3, range: 120, r: 12, star: { hp: [35, 50, 61, 69] } },
  // 星核の衛星: 小さな星核が機体のまわりを回り、近くのブロックへ光線を撃つ。大水晶を削って出るフラグメントも増える (data/station.js の fragYield)
  core:     { part: "hull", name: "星核晶", desc: "星核の衛星が撃つ",     every: 53,   show: "frag", pop: "prism", frag: 1, dpct: 35, cd: 0.8, orbit: 30, range: 150, star: { frag: [2, 3, 4, 5] } },
  // 虹の橋: ときどき虹の橋が遠くのブロックへ架かり、着いた所ではじける。宝石が出る間かくも縮む
  iris:     { part: "hull", name: "虹光晶", desc: "虹の橋が遠くを撃つ",   every: 85,   show: "gem",  pop: "prism", pct: 15, dpct: 70, cd: 3.5, range: 240, r: 22, star: { pct: [25, 35, 42, 48] } },
  // 鉄の杭: ときどき空から鉄の杭が降りそそいで突き刺さる。付けている全部の武器の威力にも足す (固定値。硬い装甲に効く)
  iron:     { part: "hull", name: "鉄芯晶", desc: "鉄の杭が降りそそぐ",   every: 280,  show: "add",  pop: "drill", add: 8, dpct: 50, cd: 3, n: 3, range: 120, sky: 110, speed: 620, r: 6, pierce: 3, star: { add: [14, 20, 24, 28] } },
  // 跳ねる土玉: ときどき土玉を撃ち、ブロックに当たるたびに跳ね返る。耐久の上限も増える (data/ship.js の shipMaxHp)
  clay:     { part: "hull", name: "粘土晶", desc: "跳ねる土玉を撃つ",     every: 4335, show: "up",   pop: "drill", pct: 5, dpct: 45, cd: 2.2, speed: 330, range: 280, r: 6, bounce: 4, star: { pct: [8, 12, 15, 17] } },
  // 根の槍: ときどき前の地面に根の槍が次々に突き出す。積み荷も多く積める (data/ship.js の cargoCap)
  wood:     { part: "hull", name: "年輪晶", desc: "根の槍が地を走る",     every: 1665, show: "up",   pop: "drill", pct: 8, dpct: 55, cd: 3, n: 6, step: 20, r: 11, range: 90, star: { pct: [12, 16, 19, 21] } },
  // 泥の砲弾: ときどき泥の砲弾を打ち上げ、落ちた所で大きくはじける。耐久が尽きたときに落とす積み荷も減る (game/cargo.js の dropPct)
  mud:      { part: "hull", name: "封泥晶", desc: "泥の砲弾を打ち上げる", every: 160,  show: "down", pop: "poison", pct: 20, dpct: 60, cd: 3.2, speed: 270, range: 300, r: 7, endR: 28, star: { pct: [30, 40, 48, 52] } },
};
// 素材の順に並べる (倉庫・素材の画面と同じ順)。i = 宝石の番号 (作り置きの表とビットの位置)
const GEM_KEYS = Object.keys(GEMS).sort((a, b) => MAT_ID[a] - MAT_ID[b]);
GEM_KEYS.forEach((k, i) => {
  const g = GEMS[k];
  g.key = k; g.i = i; g.bit = 1 << i; g.mat = MAT_ID[k];
  g.popO = { kind: g.pop };   // 与ダメージの数字の色 (その技のもとの装備と同じ色。render/dmg-pop.js。起動のときに 1 つずつ作る)
  g.base = {};       // ★1 の数字 (★ の数字は gemApply が g へ書く)
  for (const q in g.star) g.base[q] = g[q];
});
const GEM_N = GEM_KEYS.length;
const gemOf = k => GEMS[k] || null;
// 部位ごとの宝石 (装備モーダルの並び)
const gemsOfPart = p => GEM_KEYS.filter(k => GEMS[k].part === p);

// 画面に出す数字 (ユーザーの方針: 名前と、いちばん大事な数字だけ)
function gemInfo(g){
  switch (g.show){
    case "hz":    return `威力 ${g.pct}%・${g.hz}/秒`;
    case "pct":   return `威力 ${g.pct}%`;
    case "odds":  return `${g.odds}% で凍る`;
    case "volt":  return `連鎖 ${g.volt} 回`;
    case "back":  return `威力 ${g.pct}%・帰り ${g.back} 倍`;
    case "cd":    return `${g.cd} 秒ごと・威力 ${g.pct}%`;
    case "suck":  return `吸い込み ${g.suck}`;
    case "count": return `まく数 +${g.count}`;
    case "n":     return `種 ${g.n} 個`;
    case "moss":  return `灯 ${g.sec} 秒`;
    case "regen": return `${g.heal}/秒 戻る`;
    case "k":     return `範囲 ${g.k} 倍`;
    case "hp":    return `耐久 ${g.hp} で耐える`;
    case "frag":  return `フラグメント +${g.frag}`;
    case "gem":   return `出やすさ +${g.pct}%`;
    case "add":   return `威力 +${g.add}`;
    case "up":    return `+${g.pct}%`;
    case "down":  return `−${g.pct}%`;
  }
  return "";
}

/* ---------- 持っている数とソケット (セーブ: state.gems / state.socket / state.gemDig) ---------- */
// ★ (種類ごと) = 持っている数 (1〜GEM_STAR_MAX)。手に入れるほど強くなる (ユーザーの指示)
const GEM_STAR_MAX = 5;
const gemStar = k => clamp(gemHave(k), 1, GEM_STAR_MAX);
const gemStarText = k => "★".repeat(gemStar(k));
const gemHave = k => Math.max(0, Math.floor(state.gems[k]) || 0);
// 挿す所 (装備のキー / GEM_HULL) のソケットの並び。無ければ作る (長さは GEM_SOCKETS)
function gemSocket(owner){
  let a = state.socket[owner];
  if (!Array.isArray(a)){ a = ["", "", ""]; state.socket[owner] = a; }
  while (a.length < GEM_SOCKETS) a.push("");
  if (a.length > GEM_SOCKETS) a.length = GEM_SOCKETS;
  return a;
}
// 開いているソケットの数 (装備 = 覚醒の数 / 船体 = 船体の段)
function gemSlots(owner){
  if (owner === GEM_HULL){ const lv = hullLv(); let n = 0; for (const q of GEM_HULL_LV) if (lv >= q) n++; return n; }
  const e = EQUIPS[owner];
  if (!e || !state.owned[owner]) return 0;
  const a = weaponAwake(e);
  let n = 0;
  for (const q of GEM_AWAKE_AT) if (a >= q) n++;
  return n;
}
// n 番目のソケットが開く条件の文 (まだ開いていないとき。札に出す)
const gemSlotNeed = (owner, n) => owner === GEM_HULL ? `船体 Lv${GEM_HULL_LV[n]}` : `${awakeWord(EQUIPS[owner] || {})} ${GEM_AWAKE_AT[n]}`;
// その宝石を挿せる所か (部位が合う・船体は hull)
const gemFits = (k, owner) => { const g = GEMS[k]; return !!g && (owner === GEM_HULL ? g.part === "hull" : !!EQUIPS[owner] && g.part !== "hull" && EQUIPS[owner].slot === g.part); };
// いま挿している数 (全部の装備と船体)
function gemUsed(k){
  let n = 0;
  for (const o in state.socket){ const a = state.socket[o]; if (Array.isArray(a)) for (let q = 0; q < a.length; q++) if (a[q] === k) n++; }
  return n;
}
// 挿せる (余っている) 数
const gemFree = k => gemHave(k) - gemUsed(k);
// 持っている宝石のキー (素材の順)
const gemOwnedKeys = () => GEM_KEYS.filter(k => gemHave(k) > 0);

// 挿す / 外す (宇宙基地の外でもできる = 付け替えと同じ)。できたら true
function gemPut(k, owner, n){
  const a = gemSocket(owner);
  if (!gemFits(k, owner) || n >= gemSlots(owner) || gemFree(k) <= 0 || a.includes(k)) return false;   // 同じ装備に同じ宝石は 1 つまで
  a[n] = k;
  gemApply();
  return true;
}
function gemTake(owner, n){
  const a = gemSocket(owner);
  if (!a[n]) return false;
  a[n] = "";
  gemApply();
  return true;
}
// 空いているソケットの番号 (無ければ -1)
function gemFreeSlot(k, owner){
  const a = gemSocket(owner), n = gemSlots(owner);
  if (a.includes(k)) return -1;
  for (let q = 0; q < n; q++) if (!a[q]) return q;
  return -1;
}

/* ---------- 作り置きの表 (挿す・外す・付け替え・覚醒・読み込みのときだけ作り直す) ----------
   宝石は **装備そのもの** に挿すので、表も装備ごと (どの船に付けても一緒に動く)。
   GEM_BITS[装備の番号] = その装備に挿してある宝石のビット / GEM_HULL_BIT = 船体に挿してある宝石のビット /
   gemAnyOn = どこかに 1 つでも挿してあるか (毎フレームの早い切り上げ) */
const GEM_EQ_KEYS = Object.keys(EQUIPS);
for (let i = 0; i < GEM_EQ_KEYS.length; i++) EQUIPS[GEM_EQ_KEYS[i]].gemI = i;
const GEM_BITS = new Uint32Array(GEM_EQ_KEYS.length);
let GEM_HULL_BIT = 0, gemAnyOn = false;
/* 機体の宝石から決まる数字は、それを読むファイルに置いてある (gemApply が書き直す):
     gemAddDmg (鉄芯晶。data/equipment.js の weaponDmg) / gemHpK (粘土晶。data/ship.js の shipMaxHp) /
     gemCapK (年輪晶。data/ship.js の cargoCap) / gemLossK (封泥晶。game/cargo.js の救難) /
     gemFragN (星核晶。data/station.js の fragYield) / gemEveryK (虹光晶。game/gem.js の抽選) */
// 装備 e に宝石 g が挿してあるか / 船体にあるか
const gemOn = (e, g) => (GEM_BITS[e.gemI] & g.bit) !== 0;
const gemHull = g => (GEM_HULL_BIT & g.bit) !== 0;

function gemApply(){
  for (let i = 0; i < GEM_N; i++){   // ★ の数字
    const g = GEMS[GEM_KEYS[i]], st = gemStar(g.key);
    for (const q in g.star) g[q] = st > 1 ? g.star[q][st - 2] : g.base[q];
  }
  GEM_BITS.fill(0);
  GEM_HULL_BIT = 0;
  const hull = gemSocket(GEM_HULL), hn = gemSlots(GEM_HULL);
  for (let q = 0; q < hn; q++){ const g = GEMS[hull[q]]; if (g && g.part === "hull") GEM_HULL_BIT |= g.bit; }
  for (let i = 0; i < GEM_EQ_KEYS.length; i++){
    const key = GEM_EQ_KEYS[i], a = state.socket[key];
    if (!Array.isArray(a)) continue;
    const n = gemSlots(key);
    let bits = 0;
    for (let q = 0; q < n && q < a.length; q++){ const g = GEMS[a[q]]; if (g && gemFits(g.key, key)) bits |= g.bit; }
    GEM_BITS[i] = bits;
  }
  gemAnyOn = GEM_HULL_BIT !== 0;
  if (!gemAnyOn) for (let i = 0; i < GEM_BITS.length; i++) if (GEM_BITS[i]){ gemAnyOn = true; break; }
  gemAddDmg = gemHull(GEMS.iron) ? GEMS.iron.add : 0;
  gemHpK = gemHull(GEMS.clay) ? 1 + GEMS.clay.pct / 100 : 1;
  gemCapK = gemHull(GEMS.wood) ? 1 + GEMS.wood.pct / 100 : 1;
  gemLossK = gemHull(GEMS.mud) ? 1 - GEMS.mud.pct / 100 : 1;
  gemFragN = gemHull(GEMS.core) ? GEMS.core.frag : 0;
  gemEveryK = gemHull(GEMS.iris) ? 1 - GEMS.iris.pct / 100 : 1;
}

/* 読み込んだセーブを整える: 持っていない宝石・部位の合わない宝石・同じ宝石の重なりを外す (game/gem.js が起動のときに 1 回呼ぶ) */
function gemLoad(){
  if (!isPlainObj(state.gems)) state.gems = {};
  if (!isPlainObj(state.socket)) state.socket = {};
  if (!isPlainObj(state.gemDig)) state.gemDig = {};
  // (前の「磨く」で使って減らした宝石を戻す: 磨いた ★ − 1 つ。いまは持っている数がそのまま ★)
  if (isPlainObj(state.gemStar)){
    for (const k in state.gemStar){ const n = Math.floor(state.gemStar[k]); if (GEMS[k] && n > 1 && state.gems[k] > 0) state.gems[k] += n - 1; }
  }
  state.gemStar = {};   // (前の形の名残。もう使わない)
  for (const k in state.gems){ const n = Math.floor(state.gems[k]); if (!GEMS[k] || !(n > 0)) delete state.gems[k]; else state.gems[k] = n; }
  for (const k in state.gemDig){ const n = Math.floor(state.gemDig[k]); if (!(MAT_ID[k] >= 0) || !(n > 0)) delete state.gemDig[k]; else state.gemDig[k] = n; }
  const seen = {};
  for (const o in state.socket){
    if (o !== GEM_HULL && !EQUIPS[o]){ delete state.socket[o]; continue; }
    const a = gemSocket(o);
    for (let q = 0; q < a.length; q++){
      const k = a[q];
      if (!k) continue;
      seen[k] = (seen[k] || 0) + 1;
      if (!gemFits(k, o) || seen[k] > gemHave(k)){ a[q] = ""; seen[k]--; }
    }
  }
  gemApply();
}
