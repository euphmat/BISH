"use strict";
/* =========================================================
   data/gem.js - 宝石 (ジェム。ユーザーの指示: 素材を壊したときに超低確率で手に入り、装備と船体に挿す)

   宝石は **素材ごとに 1 種類** (はじまりの星の 29 素材)。名前は「素材 + 晶」
   - **磨く** (ユーザーの指示: 同じ宝石を複数手に入れる意味を): 同じ宝石があまっていれば 1 つ使って、その種類の宝石を磨く (★1 → ★2 → ★3)。
     ★ は種類ごと (state.gemStar) なので、挿してある全部の同じ宝石が強くなる。3 つ手に入れたら「★3 を 1 つ」「★2 を 2 つ」「★1 を 3 つ」から選べる。
     数字は表の star (gemApply が g の数字を書きかえる = 働きのファイルはいつも g を読むだけ)。磨くのは宇宙基地でだけ (強化と同じ)
   - 手に入り方: ブロックが壊れると、その素材を every 個掘るごとに必ず 1 つ出る (運によらない = 化石の図鑑と同じ考え方)。
     出るタイミングだけ乱数でばらす (GEM_JITTER) ので、遊んでいる体感は「超低確率でふいに出た」。落とし物として飛び散り、
     拾うと積み荷ではなく持ち物 (state.gems) に入る (積載量を使わない・耐久切れでも落とさない。game/gem.js)
   - **宝石は部位専用** (ユーザーの指示): 機首 / 両翼 / ボット / ボム / 機体 のどれかにだけ挿せる。
     素材と、その素材で作る装備が中身を決める (砂利 = ドリル / 水 = 水鉄砲 / 葉 = リーフブレード / 土 = 土爆弾 …)
   - 中身は **その部位に、別の装備の得意技を 1 つ足す** (水鉄砲に小さなドリルが生える・ボムのまく数が増える …)。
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
     every: その素材を何個掘るごとに 1 つ / show: 画面に出す数字の形 (gemInfo) / pct: 挿した装備の威力の何 %
   星にある数から逆算してある (機首・両翼・ボム・機体 = 星全体で 3 個 / ボット = 4 個。合わせて約 90 個)
     star: 磨いたときの数字 { 性能のキー: [★2, ★3] } (下の「磨く」。★1 は表のもとの数字) */
const GEMS = {
  /* ---------- 機首 (メインウェポン) ---------- */
  // 小ドリル: 機首の外に小さなドリルが生え、触れたブロックを削る (水鉄砲・プリズム砲でも近接で掘れる)
  gravel:   { part: "nose", name: "砂利晶", desc: "小さなドリルが生える", every: 5200, show: "hz",   pop: "drill", pct: 40, hz: 2, r: 6, reach: 26, side: 10, star: { pct: [60, 80], hz: [3, 4] } },
  // 水の弾: 当てるたびに水の弾が 1 発おまけで飛ぶ (cd = 続けて出せる間かく)
  water:    { part: "nose", name: "水脈晶", desc: "水の弾がおまけで飛ぶ", every: 4800, show: "pct",  pop: "water", pct: 50, cd: 0.12, speed: 520, range: 170, r: 3, endR: 9, star: { pct: [75, 100] } },
  // 凍らせる: 当てたブロックが odds % で凍る (凍ったブロックにはどの武器も 1.5 倍: game/frost.js)
  ice:      { part: "nose", name: "氷結晶", desc: "当てた所が凍る",       every: 220,  show: "odds", pop: "ice", odds: 10, sec: 3, star: { odds: [15, 20] } },
  // 走る電気: each 回当てるごとに、同じ素材のつながりへ電気が volt 個まで走る (game/volt.js の voltFire)
  copper:   { part: "nose", name: "導銅晶", desc: "鉱脈に電気が走る",     every: 230,  show: "volt", pop: "copper", pct: 40, each: 8, volt: 4, star: { pct: [50, 60], volt: [6, 8] } },
  // 跳ね返り: 当てた所から光が 1 回跳ね返り、近くの別のブロックへ当たる
  crystal:  { part: "nose", name: "星屑晶", desc: "光が跳ね返る",         every: 220,  show: "pct",  pop: "prism", pct: 60, reach: 44, cd: 0.1, star: { pct: [90, 120] } },

  /* ---------- 両翼 (サブウェポン) ---------- */
  // 小さな刃: 両翼で小さな刃が回り、触れたブロックを切る
  leaves:   { part: "wing", name: "翠葉晶", desc: "小さな刃が回る",       every: 3400, show: "hz",   pop: "blade", pct: 40, hz: 2, r: 5, at: 5, side: 11, star: { pct: [60, 80], hz: [3, 4] } },
  // はじける弾: 翼から砂の弾。当たるとはじけて、まわりのブロック全部に当たる
  sand:     { part: "wing", name: "砂塵晶", desc: "はじける弾を撃つ",     every: 1200, show: "pct",  pop: "sand", pct: 40, cd: 1, speed: 440, range: 130, r: 4, endR: 11, star: { pct: [60, 80] } },
  // 戻る刃: 突き抜けて飛び、船へ戻ってくる (帰りは威力 back 倍)
  coral:    { part: "wing", name: "珊瑚晶", desc: "戻る刃が飛ぶ",         every: 290,  show: "back", pop: "coral", pct: 50, cd: 2.5, speed: 320, reach: 110, r: 7, back: 2, star: { pct: [75, 100] } },
  // 雪玉: 星の中心へ落ちながら転がり、最後に砕けてはじける
  snow:     { part: "wing", name: "霜花晶", desc: "雪玉を転がす",         every: 240,  show: "pct",  pop: "snow", pct: 40, cd: 3, speed: 210, range: 150, r: 7, endR: 15, endPct: 60, star: { pct: [60, 80] } },
  // 分銅: 鎖の先の分銅が機体のまわりを回り、触れたブロックをたたく (前以外も掘れる)
  bedrock:  { part: "wing", name: "岩盤晶", desc: "分銅がまわりを回る",   every: 500,  show: "hz",   pop: "hammer", pct: 40, hz: 2, r: 7, orbit: 40, spin: 2.2, star: { pct: [60, 80], hz: [3, 4] } },

  /* ---------- ボット (受け口ごとに挿す。耐久は使わない) ---------- */
  // 雷: ボットのまわりのブロックへ、空から雷が落ちる
  cloud:    { part: "bot",  name: "浮雲晶", desc: "雷を落とす",           every: 1450, show: "cd",   pop: "bot", pct: 150, cd: 3, r: 12, sky: 150, range: 150, star: { pct: [225, 300] } },
  // 回収: そのボットが、まわりの落とし物を持ち主へ吸い込む (フラワーボット以外も拾う)
  flower:   { part: "bot",  name: "花蜜晶", desc: "落とし物も拾う",       every: 195,  show: "suck", pop: "bot", suck: 240, star: { suck: [320, 400] } },
  // かじる: ボットがブロックにかじりついて削る
  humus:    { part: "bot",  name: "腐葉晶", desc: "かじりついて削る",     every: 175,  show: "hz",   pop: "worm", pct: 50, hz: 4, r: 9, star: { pct: [75, 100] } },
  // 化石の影: ときどき化石の影がわき、まわりのブロックを突き抜けて消える
  fossil:   { part: "bot",  name: "太古晶", desc: "化石の影がわく",       every: 210,  show: "cd",   pop: "bot", pct: 60, cd: 10, speed: 260, range: 280, r: 8, pierce: 3, star: { pct: [90, 120] } },

  /* ---------- ボム ---------- */
  // まく数 (ユーザーの例): 1 度にまくボムが count 個増える
  soil:     { part: "bomb", name: "土塊晶", desc: "まく数が増える",       every: 10500, show: "count", pop: "bomb", count: 1, star: { count: [2, 3] } },
  // 毒の雲: 爆発した所に毒の胞子が残る (装甲を無視する: game/bomb.js)
  mushroom: { part: "bomb", name: "胞子晶", desc: "毒の雲が残る",         every: 650,  show: "pct",  pop: "poison", pct: 30, sec: 2, hz: 2, star: { pct: [45, 60] } },
  // 種: 爆発すると種が飛び散り、落ちた所で小さくはじける
  fruit:    { part: "bomb", name: "蜜果晶", desc: "種が飛び散る",         every: 250,  show: "n",    pop: "fruit", pct: 40, n: 3, speed: 180, range: 120, r: 4, endR: 10, star: { n: [4, 5] } },
  // 苔の灯: 爆発した所に小さな苔の灯がともり、中の船の耐久が戻る (game/moss.js)
  moss:     { part: "bomb", name: "苔生晶", desc: "苔の灯がともる",       every: 255,  show: "moss", pop: "moss", r: 30, sec: 15, heal: 0.8, star: { sec: [20, 25], heal: [1.1, 1.4] } },

  /* ---------- 機体 (船体のソケット。自機とサブ機の全部に効く) ---------- */
  // 噴射の火: 高速移動の噴射が、後ろのブロックを焼き削る
  coal:     { part: "hull", name: "炭火晶", desc: "噴射の火で削る",       every: 1335, show: "pct",  pop: "bomb", pct: 20, hz: 4, r: 12, back: 20, star: { pct: [30, 40] } },
  // 体当たり: 機体が触れているブロックを削る
  stone:    { part: "hull", name: "堅岩晶", desc: "体当たりで削る",       every: 3135, show: "pct",  pop: "hammer", pct: 30, hz: 1, r: 22, star: { pct: [45, 60] } },
  // その場の手あて: 基地の外で止まっている間、耐久が少しずつ戻る
  grass:    { part: "hull", name: "若草晶", desc: "止まると耐久が戻る",   every: 545,  show: "regen", pop: "moss", heal: 0.5, star: { heal: [0.8, 1.1] } },
  // 蔦の鞭: ときどき蔦が伸びて、吸引範囲の外の山を引き寄せる
  vine:     { part: "hull", name: "蔦晶",   desc: "蔦が遠くの山を引く",   every: 40,   show: "k",    pop: "blade", cd: 2, k: 3, star: { k: [4, 5] } },
  // 古代の守り: 1 回の出撃に 1 度だけ、耐久が尽きても救難にならずに耐える
  ruin:     { part: "hull", name: "古代晶", desc: "一度だけ耐久を守る",   every: 535,  show: "hp",   pop: "drill", hp: 20, star: { hp: [35, 50] } },
  // 星核の脈動: 大水晶を削って出るフラグメントが増える (data/station.js の fragYield)
  core:     { part: "hull", name: "星核晶", desc: "大水晶から多く出る",   every: 53,   show: "frag", pop: "prism", frag: 1, star: { frag: [2, 3] } },
  // 虹のかけら: 宝石が出る間かくが縮む
  iris:     { part: "hull", name: "虹光晶", desc: "宝石が見つかりやすい", every: 85,  show: "gem",  pop: "prism", pct: 15, star: { pct: [25, 35] } },
  // 鉄の芯: 付けている全部の武器の威力に足す (固定値。硬い装甲に効く)
  iron:     { part: "hull", name: "鉄芯晶", desc: "どの武器も威力が増す", every: 280,  show: "add",  pop: "drill", add: 8, star: { add: [14, 20] } },
  // 装甲板: 耐久の上限が増える (data/ship.js の shipMaxHp)
  clay:     { part: "hull", name: "粘土晶", desc: "耐久の上限が増える",   every: 4335, show: "up",   pop: "drill", pct: 5, star: { pct: [8, 12] } },
  // 積み荷の棚: 積載量が増える (data/ship.js の cargoCap)
  wood:     { part: "hull", name: "年輪晶", desc: "積み荷が多く積める",   every: 1665, show: "up",   pop: "drill", pct: 8, star: { pct: [12, 16] } },
  // 泥のよろい: 耐久が尽きたときに落とす積み荷が減る (game/cargo.js の dropPct)
  mud:      { part: "hull", name: "封泥晶", desc: "落とす積み荷が減る",   every: 160,  show: "down", pop: "poison", pct: 20, star: { pct: [30, 40] } },
};
// 素材の順に並べる (倉庫・素材の画面と同じ順)。i = 宝石の番号 (作り置きの表とビットの位置)
const GEM_KEYS = Object.keys(GEMS).sort((a, b) => MAT_ID[a] - MAT_ID[b]);
GEM_KEYS.forEach((k, i) => {
  const g = GEMS[k];
  g.key = k; g.i = i; g.bit = 1 << i; g.mat = MAT_ID[k];
  g.popO = { kind: g.pop };
  g.base = {};   // ★1 の数字 (磨いた段の数字は gemApply が g へ書く)
  for (const q in g.star) g.base[q] = g[q];   // 与ダメージの数字の色 (その技のもとの装備と同じ色。render/dmg-pop.js。起動のときに 1 つずつ作る)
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
    case "volt":  return `電気 ${g.volt} 個`;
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
// 磨いた段 (★1〜GEM_STAR_MAX。種類ごと)
const GEM_STAR_MAX = 3;
const gemStar = k => clamp(Math.floor(state.gemStar[k]) || 1, 1, GEM_STAR_MAX);
// 磨けるか: ★ が上がる余地があり、挿していないものが 1 つ余っていて、磨いたあとも 1 つ残る
const gemCanPolish = k => !!GEMS[k] && gemStar(k) < GEM_STAR_MAX && gemHave(k) >= 2 && gemFree(k) >= 1;
// 磨く (宇宙基地でだけ)。できたら true
function gemPolish(k){
  if (!atBase() || !gemCanPolish(k)) return false;
  state.gems[k] = gemHave(k) - 1;
  state.gemStar[k] = gemStar(k) + 1;
  gemApply();
  return true;
}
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
  for (let i = 0; i < GEM_N; i++){   // 磨いた段の数字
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
  if (!isPlainObj(state.gemStar)) state.gemStar = {};
  for (const k in state.gemStar){ const n = Math.floor(state.gemStar[k]); if (!GEMS[k] || !(n > 1)) delete state.gemStar[k]; else state.gemStar[k] = Math.min(GEM_STAR_MAX, n); }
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
