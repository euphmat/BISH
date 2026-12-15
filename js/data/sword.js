"use strict";
/* =========================================================
   data/sword.js - 秘宝 (激レア武器) と激レア鉱石・レアな雲の表
   (ユーザーの指示: はじまりの星に激レア鉱石が眠り、砕くと武器が手に入る。
    → 作り直し: 全部ちがう面白い攻撃・属性攻撃 (氷の槍 …)・いろんな種類の武器に。鉱石ブロックの絵もこだわる。
      序盤の雲にもレアな雲を足して、合わせて 40 種)

   - 秘宝は 40 個 (SWORD_LIST の順 = 番号 = 鉱石の番号 RARE − 1)。どれも武器の種類も攻撃もちがう (弓・槍・斧・鞭・大鎌・錨・竪琴・大砲 …)。
     攻撃の働きは game/sword.js の SW_ACT (キーごとに 1 つ)・絵は js/svg/sword.js・描画は js/render/sword.js・画面は js/ui/sword.js
   - 出る所 (tier): 0 = 空のレアな雲 (はじまりの星の雲のブロック。序盤から) / 1 = 浅い層 / 2 = 深い層 / 3 = 地底 の激レア鉱石。深いほど強い
   - 秘宝は 機体ごとに 3 つまで (枠「秘宝」1〜3。装備の受け口とは別。ユーザーの指示)。自機・サブ機 4 機・オプション 2 機に付けられる
     (state.swordOn = 機体 → 枠ごとのキー 3 つ)。1 つの機体に同じ秘宝は 1 つまで。同じ秘宝を何個も持っていれば、持っている数だけの機体に付けられる
   - フラグメントで Lv100 まで強化 (ユーザーの指示。段は種類ごと = state.swordLv)。Lv30・60・100 で進化して、威力と速さが上がり絵が変わる
   - **手に入れるほど強くなる** (宝石と同じ考え方): 同じ秘宝を持っている数がそのまま ★ (★1〜SW_STAR_MAX)。★ で威力の % が上がる (SW_STAR_K)
   - 威力 = 付けている船のいちばん強い武器の威力 (game/gem.js の gemRef。無ければ段ごとの下限 SW_TIER_BASE × 自機のレベル) × pct % (★ と段で上がる)。整数 1 以上
   - 激レア鉱石・レアな雲 (RARE): はじまりの星の生まれたときのブロックに、1 種あたり ORE_PER 個ずつ (合計 120 個)。
     場所は星の種から決まる (乱数の種つき) のでセーブしない (壊したかは惑星のセーブ = DEAD でわかる)。
     「削った惑星を全部戻す」と鉱石も戻る = もう一度掘ると同じ秘宝がもう 1 つ (★ が上がる)
     ブロックの素材はもとのまま (HP・装甲・地圧もそのまま)。絵だけ鉱石を重ね (render/sword.js)、砕くと秘宝が飛び散る (game/sword.js)
   - 内部の名前は前の形 (剣) のまま: sword* / SW_* / state.swords (セーブと画面の部品をそのまま使う)
   ========================================================= */

/* 秘宝の表。
     key = キー / tier = 出る所 / name = 名前 / type = 武器の種類 / ore = 鉱石 (雲) の名前 / desc = 小さな解説 (12 字まで・数字は書かない・どれも別の文)
     hz = 1 秒に攻撃する回数 / reach = 攻撃を始める距離 (ブロック) / pct = 威力の % (段の倍率 SW_TIER_K を掛ける前) / pose = 機体のそばでの構え (render/sword.js)
     pop = 与ダメージの数字の色 (EQUIP_KINDS) / col = 色 [明るい, 主, 暗い, 光 (r,g,b)] / pierce = 装甲を無視する / around = まわり全部を見る (前だけでなく)
     そのほかの数字は攻撃ごと (game/sword.js の SW_ACT が読む) */
const SWORD_LIST = [
  /* ---------- 空のレアな雲 (tier 0: 序盤の雲の中に眠る) ---------- */
  { key: "rainbow", tier: 0, name: "虹の弓", type: "弓", ore: "虹雲", desc: "矢が七色に分かれる", hz: 0.9, reach: 7, pct: 70, pose: "aim",
    pop: "prism", col: ["#ffffff", "#ff8ad8", "#6a3aa8", "255,170,230"], speed: 520, split: 7 },
  { key: "thunder", tier: 0, name: "雷鼓", type: "太鼓", ore: "雷雲", desc: "雷を呼び落とす", hz: 0.7, reach: 6, pct: 90, pose: "raise", around: true,
    pop: "turret", col: ["#fffbe0", "#ffd84a", "#5a4a1a", "255,226,110"], n: 3, ms: 380, r: 0.95 },
  { key: "rain", tier: 0, name: "雨雲の傘", type: "傘", ore: "雨雲", desc: "雨粒を降らせる", hz: 0.35, reach: 6, pct: 26, pose: "raise",
    pop: "water", col: ["#e8f6ff", "#6fb6f0", "#24486e", "130,190,255"], sec: 2.6, gap: 0.07, w: 2.2, n: 1 },
  { key: "whirl", tier: 0, name: "旋風の扇", type: "扇", ore: "旋雲", desc: "竜巻を走らせる", hz: 0.45, reach: 6, pct: 34, pose: "swing",
    pop: "blade", col: ["#f0fff6", "#7fe0b8", "#1f6a52", "140,240,200"], sec: 2.2, speed: 95, r: 1.05, tick: 6, n: 1 },
  { key: "cotton", tier: 0, name: "綿雲の杖", type: "杖", ore: "綿雲", desc: "跳ねる綿玉を撃つ", hz: 0.8, reach: 6, pct: 60, pose: "aim",
    pop: "coral", col: ["#fff4fa", "#ffb8d8", "#a04878", "255,190,220"], speed: 300, bounce: 6, r: 0.75, n: 1 },
  { key: "dawn", tier: 0, name: "茜の手鏡", type: "鏡", ore: "茜雲", desc: "光線で薙ぎ払う", hz: 0.5, reach: 6, pct: 34, pose: "aim",
    pop: "drill", col: ["#fff6dc", "#ffa04a", "#a8361e", "255,170,90"], sec: 0.5, arc: 1.1, tick: 0.05, pierceN: 3 },
  { key: "stardust", tier: 0, name: "星屑のワンド", type: "ワンド", ore: "夜光雲", desc: "星屑をまき散らす", hz: 0.6, reach: 6, pct: 46, pose: "raise",
    pop: "turret", col: ["#fffbe6", "#ffe27a", "#26306e", "255,236,150"], n: 8, r: 0.7 },
  { key: "hail", tier: 0, name: "雹のスリング", type: "スリング", ore: "雹雲", desc: "雹を連射する", hz: 0.8, reach: 6, pct: 30, pose: "aim",
    pop: "snow", col: ["#ffffff", "#bfe4ff", "#3e6a96", "200,235,255"], n: 6, gap: 0.06, speed: 560 },
  { key: "scale", tier: 0, name: "鱗雲の円盤", type: "円盤", ore: "鱗雲", desc: "円盤が周りを回る", hz: 0.33, reach: 3.2, pct: 34, pose: "raise", around: true,
    pop: "bot", col: ["#ffffff", "#b8d8ff", "#4a5f9a", "190,220,255"], n: 3, sec: 3, orbit: 2.3, spin: 3.6 },
  { key: "plume", tier: 0, name: "彩雲の羽根", type: "投げ矢", ore: "彩雲", desc: "追いかける羽根", hz: 0.7, reach: 7, pct: 40, pose: "aim", around: true,
    pop: "coral", col: ["#fffaf0", "#ffc89a", "#7a4ab0", "255,210,170"], n: 4, speed: 300, pierceN: 2 },

  /* ---------- 浅い層の激レア鉱石 (tier 1) ---------- */
  { key: "icespear", tier: 1, name: "氷の槍", type: "槍", ore: "氷槍石", desc: "槍が貫き凍らせる", hz: 0.8, reach: 7, pct: 95, pose: "thrust",
    pop: "ice", col: ["#ffffff", "#8fe6ff", "#1f5c96", "140,225,255"], speed: 640, pierceN: 6, freeze: 3, n: 1 },
  { key: "fireaxe", tier: 1, name: "炎の斧", type: "斧", ore: "火打石", desc: "炎が燃え広がる", hz: 0.9, reach: 2.4, pct: 120, pose: "swing",
    pop: "flame", col: ["#fff2c4", "#ff8a3a", "#a8240c", "255,130,60"], arc: 0.8, sec: 2.2, burnHz: 2, burnPct: 30, gen: 3 },
  { key: "maul", tier: 1, name: "大地の戦槌", type: "戦槌", ore: "地鳴石", desc: "衝撃波が輪に広がる", hz: 0.55, reach: 2.2, pct: 150, pose: "swing",
    pop: "hammer", col: ["#f4ead8", "#b08a5a", "#4a3218", "220,180,120"], waves: 3, gapMs: 80, wavePct: 55 },
  { key: "trident", tier: 1, name: "水の三叉槍", type: "三叉槍", ore: "水脈石", desc: "三つ又で突き水が噴く", hz: 1.1, reach: 3.2, pct: 70, pose: "thrust",
    pop: "water", col: ["#eafcff", "#4fc8e8", "#0f4a6e", "90,200,240"], spread: 0.38, spoutPct: 60, prongs: 3 },
  { key: "whip", tier: 1, name: "茨の鞭", type: "鞭", ore: "茨石", desc: "しなる鞭で打つ", hz: 1.3, reach: 4.6, pct: 50, pose: "swing",
    pop: "moss", col: ["#f2ffd8", "#7cc84a", "#2a4a12", "150,230,110"], seg: 8, tipK: 2, lash: 1 },
  { key: "scythe", tier: 1, name: "砂の大鎌", type: "大鎌", ore: "砂鉄石", desc: "大鎌で刈り取る", hz: 0.6, reach: 2.7, pct: 105, pose: "spin", around: true,
    pop: "sand", col: ["#fff8dc", "#e8c66a", "#6a4a10", "240,200,110"], arc: 2.6, r0: 1.1, spins: 1 },
  { key: "gauntlet", tier: 1, name: "雷の手甲", type: "手甲", ore: "雷銅鉱", desc: "拳の連打で雷撃", hz: 5, reach: 1.6, pct: 34, pose: "thrust",
    pop: "copper", col: ["#fff4e2", "#ffa65a", "#5a2208", "255,190,110"], every: 6, boltR: 1.7, boltPct: 160, bolts: 1 },
  { key: "dart", tier: 1, name: "毒の吹き矢", type: "吹き矢", ore: "毒針石", desc: "刺さった針が蝕む", hz: 1.4, reach: 7, pct: 26, pose: "aim", pierce: true,
    pop: "poison", col: ["#f6ffd2", "#b4e83a", "#3a4a0a", "190,240,80"], speed: 700, sec: 3.6, tickHz: 3, n: 1 },
  { key: "pendulum", tier: 1, name: "琥珀の振り子", type: "振り子", ore: "琥珀石", desc: "振り子の刃が往復", hz: 6, reach: 2.6, pct: 30, pose: "pendulum",
    pop: "bell", col: ["#fff2cc", "#ffb43a", "#7a3e08", "255,190,80"], swing: 1.15, r: 0.85, blades: 1 },
  { key: "shuriken", tier: 1, name: "風の手裏剣", type: "手裏剣", ore: "風切石", desc: "跳ね返る手裏剣", hz: 0.9, reach: 6, pct: 38, pose: "aim",
    pop: "saw", col: ["#f4fff8", "#a8e0c8", "#2a5a48", "180,240,215"], n: 3, spread: 0.32, speed: 460, bounce: 4 },

  /* ---------- 深い層の激レア鉱石 (tier 2) ---------- */
  { key: "magmablade", tier: 2, name: "溶岩の大剣", type: "大剣", ore: "溶岩石", desc: "溶岩の溜まりを残す", hz: 0.6, reach: 3, pct: 140, pose: "swing",
    pop: "magma", col: ["#fff0c0", "#ff6a1a", "#3a0c04", "255,110,40"], arc: 1.15, pools: 2, sec: 3, poolPct: 35, r: 1.1 },
  { key: "thunderstaff", tier: 2, name: "雷霆の杖", type: "杖", ore: "雷霆晶", desc: "雷が連鎖して跳ぶ", hz: 0.8, reach: 6, pct: 90, pose: "aim", around: true,
    pop: "prism", col: ["#fbf0ff", "#c08aff", "#3a1478", "200,150,255"], hops: 6, hop: 2.6, fall: 0.85 },
  { key: "anchor", tier: 2, name: "重力の錨", type: "錨", ore: "重力石", desc: "重力の渦で砕く", hz: 0.32, reach: 6, pct: 40, pose: "throw",
    pop: "hammer", col: ["#efe6ff", "#8a6ad8", "#1c0f3a", "160,120,255"], speed: 380, sec: 3, r0: 1, r1: 2.3, tick: 4, n: 1 },
  { key: "crossbow", tier: 2, name: "玻璃の弩", type: "弩", ore: "玻璃石", desc: "矢の跡に結晶が生える", hz: 0.7, reach: 8, pct: 80, pose: "aim",
    pop: "prism", col: ["#ffffff", "#d8c8ff", "#5a4a9a", "220,210,255"], speed: 760, pierceN: 3, spikes: 8, spikeMs: 420, spikePct: 70, n: 1 },
  { key: "kusari", tier: 2, name: "鎖鎌", type: "鎖鎌", ore: "鎖鉄鉱", desc: "鎌を投げて引き戻す", hz: 0.65, reach: 6, pct: 70, pose: "throw",
    pop: "saw", col: ["#f4f6f8", "#c8d0da", "#2a2f38", "210,220,235"], speed: 520, spinSec: 0.45, r: 0.8, n: 1 },
  { key: "harp", tier: 2, name: "響きの竪琴", type: "竪琴", ore: "響石", desc: "音の波が奥まで響く", hz: 0.6, reach: 5, pct: 60, pose: "aim",
    pop: "bell", col: ["#f0fffc", "#7fe8d8", "#1a5a52", "130,240,220"], waves: 6, gapMs: 60, half: 0.45 },
  { key: "shield", tier: 2, name: "鏡の大盾", type: "大盾", ore: "鏡銀鉱", desc: "盾で前を押し潰す", hz: 0.7, reach: 2.2, pct: 110, pose: "thrust",
    pop: "pile", col: ["#ffffff", "#d0e4f4", "#3a5068", "220,240,255"], rows: 3, gapMs: 70, w: 3.2 },
  { key: "flask", tier: 2, name: "酸のフラスコ", type: "フラスコ", ore: "酸晶石", desc: "酸が下へ溶かし進む", hz: 0.4, reach: 6, pct: 50, pose: "throw", pierce: true,
    pop: "poison", col: ["#f2ffe0", "#9cf03a", "#22500a", "170,255,90"], speed: 330, drops: 3, sec: 3.2, tick: 5 },
  { key: "twinblade", tier: 2, name: "磁鉄の双剣", type: "双剣", ore: "磁鉄鉱", desc: "双剣が渦を巻く", hz: 0.55, reach: 5, pct: 46, pose: "throw",
    pop: "saw", col: ["#ffffff", "#ff7a8a", "#3a6ad8", "255,140,170"], dist: 3.6, orbit: 1.25, sec: 1.1, speed: 420, blades: 2 },
  { key: "hourglass", tier: 2, name: "時の砂時計", type: "砂時計", ore: "時砂石", desc: "刻んだ傷が遅れて爆ぜる", hz: 0.5, reach: 4, pct: 30, pose: "raise", around: true,
    pop: "turret", col: ["#fff8e0", "#f0c870", "#5a3a10", "250,215,130"], n: 6, ms: 1200, k: 4 },

  /* ---------- 地底の激レア鉱石 (tier 3) ---------- */
  { key: "skyspear", tier: 3, name: "天槍", type: "槍", ore: "天降石", desc: "天から槍が降る", hz: 0.45, reach: 7, pct: 110, pose: "raise", around: true,
    pop: "drill", col: ["#ffffff", "#ffe8a0", "#8a5a10", "255,240,180"], n: 5, high: 10, speed: 900, pierceN: 4 },
  { key: "voidscythe", tier: 3, name: "黒曜の大鎌", type: "大鎌", ore: "虚曜石", desc: "裂け目が呑み込む", hz: 0.45, reach: 3, pct: 120, pose: "swing",
    pop: "prism", col: ["#f0e0ff", "#9a4af0", "#14061f", "160,80,255"], arc: 1, len: 3.4, sec: 2.6, tick: 5, riftPct: 30, n: 1 },
  { key: "sunstaff", tier: 3, name: "太陽の錫杖", type: "錫杖", ore: "陽光石", desc: "小さな太陽を灯す", hz: 0.3, reach: 4, pct: 42, pose: "raise",
    pop: "flame", col: ["#fffbe0", "#ffb020", "#a83a0a", "255,200,80"], sec: 3.2, r: 1.5, dist: 2.2, tick: 4, n: 1 },
  { key: "meteor", tier: 3, name: "流星錘", type: "流星錘", ore: "隕鉄", desc: "隕石を落とす", hz: 0.4, reach: 7, pct: 260, pose: "raise",
    pop: "blast", col: ["#fff0d8", "#ff7a3a", "#4a1a10", "255,140,80"], high: 13, speed: 760, r: 2.1, n: 1 },
  { key: "horn", tier: 3, name: "氷竜の角笛", type: "角笛", ore: "氷竜晶", desc: "吹雪で凍てつかせる", hz: 0.6, reach: 4.6, pct: 60, pose: "aim",
    pop: "ice", col: ["#ffffff", "#9ad8ff", "#1a3a6e", "160,215,255"], half: 0.42, puffs: 3, gapMs: 90, freeze: 2.5, maxFreeze: 14 },
  { key: "cannon", tier: 3, name: "光の大砲", type: "大砲", ore: "光核石", desc: "溜めて極太の光線", hz: 0.33, reach: 8, pct: 190, pose: "aim",
    pop: "drill", col: ["#ffffff", "#fff0a0", "#a07a10", "255,245,170"], charge: 700, len: 10, w: 1.7, n: 1 },
  { key: "narwhal", tier: 3, name: "螺旋の角槍", type: "角槍", ore: "螺旋石", desc: "螺旋を描いて穿つ", hz: 0.7, reach: 7, pct: 85, pose: "thrust",
    pop: "coral", col: ["#f4fffe", "#8ae8e0", "#1a5a6a", "150,240,230"], speed: 300, amp: 1, freq: 16, pierceN: 10, range: 10, n: 1 },
  { key: "darkorb", tier: 3, name: "闇の宝珠", type: "宝珠", ore: "闇晶", desc: "玉が分裂し続ける", hz: 0.45, reach: 7, pct: 95, pose: "aim",
    pop: "prism", col: ["#efe0ff", "#7a3ad8", "#12061e", "140,70,230"], speed: 280, gens: 3, fork: 0.9, r: 0.9 },
  { key: "knives", tier: 3, name: "千刃の投げナイフ", type: "投げナイフ", ore: "千刃石", desc: "刃を扇に投げ放つ", hz: 0.75, reach: 6, pct: 50, pose: "aim",
    pop: "saw", col: ["#ffffff", "#d8e0ea", "#3a4250", "225,235,250"], n: 9, spread: 1.4, speed: 620, pierceN: 2 },
  { key: "phantom", tier: 3, name: "虹晶の剣", type: "剣", ore: "幻虹石", desc: "幻の剣が舞い飛ぶ", hz: 0.4, reach: 7, pct: 95, pose: "swing", around: true,
    pop: "prism", col: ["#ffffff", "#c8f0ff", "#6a3ab0", "200,230,255"], n: 6, wait: 0.35, speed: 640, pierceN: 3 },
];

const SW_TIER_K = [0.55, 0.65, 0.85, 1.05];  // 段ごとの威力の倍率 (pct に掛ける)
const SW_TIER_BASE = [6, 12, 40, 90];        // 船に武器が無いときの威力の下限 (自機のレベルの分も上がる)
const SW_TIER_LAYER = [0, 1, 2, 3];          // 段ごとの地層 (LAYERS の番号。0 = 空の雲)
const SW_TIER_DEPTH = [null, [9, 24], [28, 56], [62, 100]];   // 段ごとの鉱石の深さ (地表からのブロック数)
const SW_TIER_NAME = ["空の雲", "浅い層", "深い層", "地底"];
const SW_STAR_MAX = 5;
const SW_STAR_K = [1, 1.15, 1.3, 1.42, 1.52];   // ★1〜★5 の威力の倍率

/* 表を整える (番号・威力・数字の色) */
const SWORDS = {};
SWORD_LIST.forEach((s, i) => {
  s.i = i;
  s.reach *= BS;
  s.pct = Math.round(s.pct * SW_TIER_K[s.tier]);
  s.pierce = !!s.pierce;
  s.popO = { kind: s.pop, pierce: s.pierce };   // 与ダメージの数字の色 (と、装甲を無視するか: game/drill.js の cutCircle と同じ形)
  SWORDS[s.key] = s;
});
const SWORD_KEYS = SWORD_LIST.map(s => s.key);
const SWORD_N = SWORD_KEYS.length;

/* ---------- 強化 (ユーザーの指示: 秘宝はフラグメントで Lv100 まで強化・成長すると 3 段階で絵が進化する) ----------
   段は秘宝の種類ごと (state.swordLv = キー → 段。同じ秘宝を何個持っていても 1 つ)。強化は宇宙基地でだけ・フラグメントだけで払う (swordLvUp)。
   段ごとに威力の % が SW_LV_PCT ずつ上がり、進化の段 (SW_EVO_AT = Lv30・60・100。武器の覚醒 3・6・10 回目と同じ) で
   威力 (SW_EVO_PCT) と攻撃の速さ (SW_EVO_HZ) が大きく上がって、絵が sword/<キー>_a1〜_a3 に変わる (js/svg/sword-evo.js)。
   費用は SW_LV_FRAG (段ごと・なだらかに増える) と、進化の段の SW_EVO_FRAG。出る所の段ごとに SW_TIER_FRAG を掛ける (深いほど高い)。
   全部の秘宝の Lv100 までの合計は、星全部のフラグメントの使い道に入る (check.js の「10. バランス」の fragUse) */
const SW_LV_MAX = 100;
const SW_PANEL_PRE = "sw_";                  // 右パネルの強化のタイルのキーの頭 ("sw_" + 秘宝のキー。ui/panel.js)
const SW_EVO_AT = [30, 60, 100];              // 進化する段 (この段に上がると進化)
const SW_LV_PCT = 1.5;                        // 1 段ごとに威力 +% (もとの % に対して)
const SW_EVO_PCT = [0, 15, 35, 70];           // 進化の段ごとの威力の上乗せ % (段 0〜3)
const SW_EVO_HZ = [1, 1.1, 1.2, 1.35];        // 進化の段ごとの攻撃の速さの倍率
const SW_LV_HZ = 0.3;                         // 段ごとにも攻撃の速さが上がる (Lv100 で もとの何割増しか。進化の段の倍率とは別に掛ける)
const SW_EVO_FRAG = [4400, 8800, 17500];      // 進化する段の強化の費用 (フラグメント。SW_TIER_FRAG を掛ける)
const SW_TIER_FRAG = [0.6, 0.85, 1.15, 1.4];  // 出る所の段ごとの費用の倍率 (空の雲 → 地底)
// ふつうの段の費用 (Lv n → n + 1 は SW_LV_FRAG[n − 1])。進化する段は SW_EVO_FRAG で置きかえる
const SW_LV_FRAG = rampCost(SW_LV_MAX - 1, { frag: [230, 2300] }).map(c => c.frag);
const swordLv = k => clamp(Math.floor(state.swordLv[k]) || 1, 1, SW_LV_MAX);
const swordTierOfLv = lv => lv >= SW_EVO_AT[2] ? 3 : lv >= SW_EVO_AT[1] ? 2 : lv >= SW_EVO_AT[0] ? 1 : 0;
const swordTier = k => swordTierOfLv(swordLv(k));
// 段 lv → lv + 1 の費用 (フラグメント。整数・10 の倍数)。Lv100 なら 0
function swordLvCost(k, lv){
  const s = SWORDS[k];
  if (!s || lv >= SW_LV_MAX) return 0;
  const evo = SW_EVO_AT.indexOf(lv + 1), base = evo >= 0 ? SW_EVO_FRAG[evo] : SW_LV_FRAG[lv - 1];
  return Math.max(10, Math.round(base * SW_TIER_FRAG[s.tier] / 10) * 10);
}
// Lv1 から Lv100 までの合計 (check.js のフラグメントの使い道)
const swordLvCostAll = k => { let n = 0; for (let lv = 1; lv < SW_LV_MAX; lv++) n += swordLvCost(k, lv); return n; };
// 段 lv の威力の倍率 (もとの % に掛ける)
const swordLvK = lv => 1 + ((lv - 1) * SW_LV_PCT + SW_EVO_PCT[swordTierOfLv(lv)]) / 100;
/* 1 段上げる (宇宙基地でだけ。フラグメントだけで払う)。できたら true */
function swordLvUp(k){
  const lv = swordLv(k), cost = swordLvCost(k, lv);
  if (!SWORDS[k] || swordHave(k) <= 0 || !cost || !atBase() || (state.frag | 0) < cost) return false;
  state.frag -= cost;
  state.swordLv[k] = lv + 1;
  return true;
}

/* ---------- レベルで攻撃が激しくなる (ユーザーの指示: レベルが上がるごとに秘宝の攻撃は激しさを増す。段数が増えたり頻度が増えたり) ----------
   SW_GROW[キー] = [いちばん大事な数の名前, { 性能: Lv100 の数字 }]。Lv1 は SWORD_LIST の数字で、そのあいだは段ごとにまっすぐ伸ばす
   (数 = SW_GROW_INT は整数に丸める)。いちばん前の性能が強化の詳細に出す数 (どれも数: 矢・雷・波 …)。
   いまの段の数字は swordGrowSet が s に書きこむ (もとの数字は s.base。宝石の ★ と同じ考え方 = 働きのファイルは s を読むだけ)。
   game/sword.js が攻撃を出す前に段を見て、変わっていれば書き直す (s.lvNow)。攻撃の速さは どの秘宝も段ごとに上がる (SW_LV_HZ) */
const SW_GROW = {
  rainbow: ["分かれる矢", { split: 13 }],
  thunder: ["落ちる雷", { n: 7, r: 1.3 }],
  rain: ["雨雲", { n: 3, gap: 0.05, sec: 3.4 }],
  whirl: ["竜巻", { n: 3, sec: 3, tick: 9 }],
  cotton: ["綿玉", { n: 3, bounce: 10 }],
  dawn: ["貫く数", { pierceN: 7, arc: 1.6, tick: 0.035 }],
  stardust: ["星屑", { n: 16, r: 0.9 }],
  hail: ["雹", { n: 14, gap: 0.04 }],
  scale: ["円盤", { n: 6, sec: 4.5 }],
  plume: ["羽根", { n: 9, pierceN: 4 }],
  icespear: ["槍", { n: 3, pierceN: 10, freeze: 5 }],
  fireaxe: ["燃え広がり", { gen: 7, burnHz: 3.5, arc: 1.05 }],
  maul: ["衝撃波", { waves: 6, wavePct: 70 }],
  trident: ["穂先", { prongs: 5, spoutPct: 90 }],
  whip: ["鞭", { lash: 3, seg: 12 }],
  scythe: ["刈る回数", { spins: 3, arc: 3.1 }],
  gauntlet: ["落ちる雷", { bolts: 3, every: 4, boltR: 2.2 }],
  dart: ["針", { n: 3, sec: 5 }],
  pendulum: ["刃", { blades: 2, r: 1.15 }],
  shuriken: ["手裏剣", { n: 7, bounce: 7 }],
  magmablade: ["溶岩の溜まり", { pools: 5, sec: 4.2 }],
  thunderstaff: ["連鎖", { hops: 14, fall: 0.92 }],
  anchor: ["重力の渦", { n: 3, r1: 3.2, tick: 6 }],
  crossbow: ["矢", { n: 3, spikes: 14 }],
  kusari: ["鎌", { n: 3, spinSec: 0.8 }],
  harp: ["音の波", { waves: 12, half: 0.7 }],
  shield: ["押し潰す列", { rows: 6, w: 4.6 }],
  flask: ["酸のしずく", { drops: 7, sec: 4.2 }],
  twinblade: ["剣", { blades: 4, sec: 1.6 }],
  hourglass: ["刻む傷", { n: 14, k: 6 }],
  skyspear: ["降る槍", { n: 12, pierceN: 7 }],
  voidscythe: ["裂け目", { n: 3, tick: 7 }],
  sunstaff: ["太陽", { n: 3, r: 2, tick: 6 }],
  meteor: ["隕石", { n: 4, r: 2.6 }],
  horn: ["吹雪", { puffs: 7, maxFreeze: 26 }],
  cannon: ["光線", { n: 3, w: 2.4, charge: 500 }],
  narwhal: ["螺旋", { n: 3, pierceN: 18 }],
  darkorb: ["分かれる回数", { gens: 4 }],
  knives: ["刃", { n: 17, pierceN: 4 }],
  phantom: ["幻の剣", { n: 12, pierceN: 5 }],
};
const SW_GROW_INT = { n: 1, split: 1, bounce: 1, pierceN: 1, waves: 1, seg: 1, gen: 1, every: 1, hops: 1, spikes: 1, pools: 1, drops: 1, gens: 1,
  rows: 1, puffs: 1, prongs: 1, lash: 1, blades: 1, spins: 1, bolts: 1, maxFreeze: 1 };
SWORD_LIST.forEach(s => {
  const g = SW_GROW[s.key];
  s.base = {}; s.lvNow = 1;
  if (g) for (const p in g[1]) s.base[p] = s[p];
});
// 秘宝 s の性能 p の、段 lv の数字 (伸びない性能は もとの数字)
function swordGrowAt(s, p, lv){
  const g = SW_GROW[s.key], to = g && g[1][p];
  if (to === undefined) return s.base[p] !== undefined ? s.base[p] : s[p];
  const v = s.base[p] + (to - s.base[p]) * (clamp(lv, 1, SW_LV_MAX) - 1) / (SW_LV_MAX - 1);
  return SW_GROW_INT[p] ? Math.round(v) : v;
}
// いちばん大事な数 (強化の詳細に出す) の名前と、段 lv の数
const swordGrowKey = s => { const g = SW_GROW[s.key]; return g ? Object.keys(g[1])[0] : ""; };
const swordGrowName = s => (SW_GROW[s.key] || [""])[0];
const swordGrowN = (s, lv) => swordGrowAt(s, swordGrowKey(s), lv);
// s の数字を段 lv の数字に書きかえる (段が変わったときだけ呼ぶ)
function swordGrowSet(s, lv){
  const g = SW_GROW[s.key];
  s.lvNow = lv;
  if (g) for (const p in g[1]) s[p] = swordGrowAt(s, p, lv);
}

/* 画面に出す数字 (ユーザーの方針: 名前と、いちばん大事な数字だけ) */
const swordPctAt = (s, lv) => Math.round(s.pct * SW_STAR_K[swordStar(s.key) - 1] * swordLvK(lv));
const swordPct = s => swordPctAt(s, swordLv(s.key));
const swordHzAt = (s, lv) => Math.round(s.hz * (1 + SW_LV_HZ * (lv - 1) / (SW_LV_MAX - 1)) * SW_EVO_HZ[swordTierOfLv(lv)] * 100) / 100;
const swordHz = s => swordHzAt(s, swordLv(s.key));
const swordInfo = s => `威力 ${swordPct(s)}%・${swordHz(s)}/秒`;
// おすすめで付ける順 (段の下限の威力 × % × 速さ。ui/equip-auto.js)
const swordPow = s => SW_TIER_BASE[s.tier] * swordPct(s) * swordHz(s);

/* ---------- 持っている数と付けている機体 (セーブ: state.swords / state.swordOn) ----------
   ユーザーの指示: 秘宝は 1 つの機体に SW_SLOTS (3) つまで。state.swordOn = 機体の名前 → 枠ごとのキー ["", "", ""]。
   1 つの機体に同じ秘宝は 1 つまで (攻撃の残るもの・飛ぶものを、船と秘宝の番号で見分けるため) */
const SW_SLOTS = 3;
// 機体の名前 (装備画面の eqmWho と同じ: "main" = 自機 / "0"〜"3" = サブ機 / "o0"〜"o1" = オプション)。並びは SHIPS の番号と同じ
const SWORD_WHO = ["main"].concat(SUB_COSTS.map((_, k) => String(k)), OPT_COSTS.map((_, q) => "o" + q));
const swordHave = k => Math.max(0, Math.floor(state.swords[k]) || 0);
const swordStar = k => clamp(swordHave(k), 1, SW_STAR_MAX);
const swordStarText = k => "★".repeat(swordStar(k));
const swordOwnedKeys = () => SWORD_KEYS.filter(k => swordHave(k) > 0);
// 機体 who の枠 j の秘宝 (無ければ "")。j を省くと いちばん前の枠の秘宝
function swordOf(who, j){
  const a = state.swordOn[who];
  if (!Array.isArray(a)) return "";
  if (j === undefined){ for (let q = 0; q < SW_SLOTS; q++) if (a[q] && SWORDS[a[q]]) return a[q]; return ""; }
  const k = a[j];
  return k && SWORDS[k] ? k : "";
}
// 機体 who の枠の並び (いつも長さ SW_SLOTS。無ければ作る)
function swordRow(who){
  let a = state.swordOn[who];
  if (!Array.isArray(a)){ a = state.swordOn[who] = []; }
  while (a.length < SW_SLOTS) a.push("");
  return a;
}
const swordSlotOf = (who, k) => { const a = state.swordOn[who]; return Array.isArray(a) ? a.indexOf(k) : -1; };
const swordCount = who => { let n = 0; for (let j = 0; j < SW_SLOTS; j++) if (swordOf(who, j)) n++; return n; };
// いま付けている数 / 付けられる (余っている) 数
function swordUsed(k){ let n = 0; for (const w of SWORD_WHO) if (swordSlotOf(w, k) >= 0) n++; return n; }
const swordFree = k => swordHave(k) - swordUsed(k);
// k を付けている機体 (except 以外。無ければ "")
const swordWhere = (k, except) => SWORD_WHO.find(w => w !== except && swordSlotOf(w, k) >= 0) || "";
// 機体 who のいちばん前の空いている枠 (無ければ −1)
const swordFreeSlot = who => { for (let j = 0; j < SW_SLOTS; j++) if (!swordOf(who, j)) return j; return -1; };
/* 機体 who の枠 j に秘宝 k を付ける (宇宙基地の外でもできる = 付け替えと同じ)。
   j を省くと空いている枠 (無ければ付けない)。同じ機体のほかの枠に付いていれば入れかえる。
   余りが無ければ、ほかの機体から外して移す。できたら true */
function swordPut(k, who, j){
  if (!SWORDS[k] || !SWORD_WHO.includes(who) || swordHave(k) <= 0) return false;
  const row = swordRow(who), at = row.indexOf(k);
  if (j === undefined){ if (at >= 0) return false; j = swordFreeSlot(who); if (j < 0) return false; }
  if (!(j >= 0 && j < SW_SLOTS) || row[j] === k) return false;
  if (at >= 0){ row[at] = swordOf(who, j); row[j] = k; swordApply(); return true; }   // 同じ機体の中で入れかえ
  if (swordFree(k) <= 0){ const o = swordWhere(k, who); if (!o) return false; const r = swordRow(o); r[r.indexOf(k)] = ""; }
  row[j] = k;
  swordApply();
  return true;
}
// 機体 who の枠 j の秘宝を外す (j を省くと全部)
function swordTake(who, j){
  if (j === undefined){ if (!swordCount(who)) return false; state.swordOn[who] = ["", "", ""]; swordApply(); return true; }
  if (!swordOf(who, j)) return false;
  swordRow(who)[j] = "";
  swordApply();
  return true;
}

/* 作り置き: 手 (船の番号 × SW_SLOTS + 枠) → 付けている秘宝の番号 (−1 = 無し)。付け替え・読み込みのときだけ作り直す (毎フレームは読むだけ)。
   SWORD_SHIP[船の番号] = その船に付いている数 */
const SW_HANDS = SHIP_ID_MAX * SW_SLOTS;
const SWORD_ON = new Int8Array(SW_HANDS).fill(-1);
const SWORD_SHIP = new Uint8Array(SHIP_ID_MAX);
let swordAnyOn = false;
function swordApply(){
  SWORD_ON.fill(-1); SWORD_SHIP.fill(0);
  swordAnyOn = false;
  SWORD_WHO.forEach((w, id) => {
    for (let j = 0; j < SW_SLOTS; j++){ const k = swordOf(w, j); if (k){ SWORD_ON[id * SW_SLOTS + j] = SWORDS[k].i; SWORD_SHIP[id]++; swordAnyOn = true; } }
  });
}
/* 読み込んだセーブを整える: 無い秘宝 (前の形の剣のキーも)・持っている数より多く付けている秘宝・1 つの機体に重なる秘宝を外す。
   前の形 (1 つの機体に 1 つ = 機体 → キーの文字) は、いちばん前の枠へ。段 (state.swordLv) は 1〜100 の整数に */
function swordLoad(){
  if (!isPlainObj(state.swords)) state.swords = {};
  if (!isPlainObj(state.swordOn)) state.swordOn = {};
  if (!isPlainObj(state.swordLv)) state.swordLv = {};
  for (const k in state.swords){ const n = Math.floor(state.swords[k]); if (!SWORDS[k] || !(n > 0)) delete state.swords[k]; else state.swords[k] = n; }
  for (const k in state.swordLv){ const n = Math.floor(state.swordLv[k]); if (!SWORDS[k] || !(n > 1)) delete state.swordLv[k]; else state.swordLv[k] = Math.min(SW_LV_MAX, n); }
  for (const w in state.swordOn) if (!SWORD_WHO.includes(w)) delete state.swordOn[w];
  const seen = {};
  for (const w of SWORD_WHO){   // 自機 → サブ機 → オプション の順に残す
    if (!(w in state.swordOn)) continue;
    const v = state.swordOn[w], src = typeof v === "string" ? [v] : Array.isArray(v) ? v : [], row = ["", "", ""];
    for (let j = 0; j < SW_SLOTS; j++){
      const k = src[j];
      if (typeof k !== "string" || !SWORDS[k] || row.includes(k) || (seen[k] || 0) >= swordHave(k)) continue;
      seen[k] = (seen[k] || 0) + 1; row[j] = k;
    }
    if (row.some(k => k)) state.swordOn[w] = row; else delete state.swordOn[w];
  }
  swordApply();
}

/* ---------- 激レア鉱石とレアな雲 (はじまりの星の生まれたときのブロックに埋める) ----------
   RARE[セル] = 秘宝の番号 + 1 (0 = 鉱石ではない)。ORE_CELLS = 置いたセルの一覧 (描画と点検が速くなめる) */
const ORE_PER = 3;           // 1 種あたりの数 (40 種 × 3 = 120 個)
const ORE_GAP = 4;           // 鉱石どうしは、このマスより近くに置かない
const RARE = new Uint8Array(NCELL);
let ORE_CELLS = new Int32Array(0);
(function placeOres(){
  if (STAGE !== 0) return;   // はじまりの星だけ (ユーザーの指示)
  let seed = (PLANET_SEED * 2654435761 + 0x5eed) >>> 0;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cells = [];
  const near = (gx, gy, gap) => cells.some(j => Math.abs(j % D - gx) < gap && Math.abs(((j / D) | 0) - gy) < gap);
  const ok = (i, tier) => GEN[i] && GEN[i] !== LIQ && BACK[i] && LAYER[i] === SW_TIER_LAYER[tier];
  // 種類の並びを混ぜて、同じ種類が星のぐるり (1/3 周ずつ) に散らばるように置く
  const kindsOf = tier => {
    const kinds = SWORD_KEYS.filter(k => SWORDS[k].tier === tier);
    for (let q = kinds.length - 1; q > 0; q--){ const r = Math.floor(rnd() * (q + 1)); const t = kinds[q]; kinds[q] = kinds[r]; kinds[r] = t; }
    return kinds;
  };
  // 空のレアな雲: 雲のブロックのうち、狙った方角にいちばん近いもの (雲のかたまりどうしは離す)
  {
    const kinds = kindsOf(0), n = kinds.length * ORE_PER, list = [];
    for (let i = 0; i < NCELL; i++) if (GEN[i] === MAT_ID.cloud) list.push(i);
    const angOf = i => Math.atan2(((i / D) | 0) - GC + 0.5, i % D - GC + 0.5);
    const a0 = rnd() * Math.PI * 2;
    for (let j = 0; j < n && list.length; j++){
      const want = a0 + (j + 0.5 + (rnd() - 0.5) * 0.6) / n * Math.PI * 2;
      let put = -1, bd = Infinity;
      for (const i of list){
        let da = angOf(i) - want;
        da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
        const d = Math.abs(da) + rnd() * 0.02;
        if (d < bd && !near(i % D, (i / D) | 0, 7)){ bd = d; put = i; }
      }
      if (put < 0) continue;
      RARE[put] = SWORDS[kinds[j % kinds.length]].i + 1;
      cells.push(put);
    }
  }
  // 地中の激レア鉱石
  for (let tier = 1; tier <= 3; tier++){
    const kinds = kindsOf(tier);
    const n = kinds.length * ORE_PER, [d0, d1] = SW_TIER_DEPTH[tier], a0 = rnd() * Math.PI * 2;
    for (let j = 0; j < n; j++){
      const k = kinds[j % kinds.length];
      let put = -1;
      for (let t = 0; t < 60 && put < 0; t++){
        const a = a0 + (j + 0.5 + (rnd() - 0.5) * (t ? 1.6 : 0.7)) / n * Math.PI * 2, d = d0 + rnd() * (d1 - d0);
        const r = ANG_H[angIdx(a)] - d, gx = Math.floor(GC + Math.cos(a) * r), gy = Math.floor(GC + Math.sin(a) * r);
        if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) continue;
        const i = gy * D + gx;
        if (ok(i, tier) && !near(gx, gy, ORE_GAP)) put = i;
      }
      if (put < 0) continue;
      RARE[put] = SWORDS[k].i + 1;
      cells.push(put);
    }
  }
  ORE_CELLS = Int32Array.from(cells);
})();
// セル i がいま激レア鉱石 (レアな雲) か (生まれたときのブロックが残っている: 水が流れ込んだ・ゴーレムが運んだブロックは鉱石ではない)。秘宝の番号 (無ければ −1)
const oreAt = i => RARE[i] && DEAD[i] === 0 && ORIG[i] === GEN[i] ? RARE[i] - 1 : -1;
