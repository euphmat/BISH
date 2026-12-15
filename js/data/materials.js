"use strict";
/* =========================================================
   data/materials.js - 素材 (はじまりの星の自然の素材 26 種と遺跡の素材 3 種 + ネオンの星の素材 30 種)

   素材は全部の星で 1 つの表 (番号はセーブと惑星の配列が使うので、足すときは後ろへ)。
   star: その素材が出る星 (data/planet.js の STARS の番号。省くと 0 = はじまりの星)。いまの星の素材は STAR_MATS (data/planet.js)。
         倉庫の区画 (3 列 × 5 段 × 2 = 30) と優先採掘の一覧は、いまの星の素材だけを並べる。1 つの星の素材は 30 種まで
   liquid: 流れる素材 (水・霧。洞窟と海を満たし、惑星の中心へ流れる: game/water.js。星ごとに 1 つ = data/planet.js の LIQ)

   hp: 地表でのブロックの HP (整数。深いほど硬くなる: data/planet.js の hpDepthMul)
   ar: 装甲 (整数)。1回に与えるダメージ = max(1, 武器の威力 − 装甲) (blockDmg)
       威力が装甲を超えないと毎回 1 しか入らず、耐久 (エネルギー) ばかり減る = 深い層へ進むには武器の強化が要る
       ダメージはすべて 1 以上の整数 (小数は使わない)。スターター・ドリルの1回の威力が 6
   xp: 拾って持ち帰ったときの経験値。硬い素材ほど多い (地中の土・粘土・砂利・石・鉱石 …)。地中のブロックは掘るのに時間がかかるので、
       深い所でも地表と同じくらいの速さでレベルが上がるように (ユーザーの声「レベルアップが連続しすぎ」: 前は地表で連続して上がり、深い所ではほとんど上がらなかった)
   rare: めずらしい素材 (拾ったときの「めずらしい」音。game/drops.js・game/bot.js)
   glow: 暗がりで光る色 ("r,g,b")。洞窟の水晶・キノコ・星核 (ネオンの星はガス灯・色ガラス・魔石 …)
   index 0 は「何もない」
   deco: 星の飾りの素材 (強化の費用には使わない。check.js の「10. バランス」の「フルに活用」から外す)。いまは無い
         (はじまりの星の遺跡の素材 3 種 = 古代石・蔦・虹晶 は、ユーザーの指示で遺跡のゴーレムと遺跡のワープ門に使うようにした: data/ruins.js。番号はネオンの星の後ろ)
   ネオンの星の素材 (ユーザーの指示: Ender Magnolia を参考に、霧に沈む工業都市の星。はじまりの星より多い 30 種)は、
     はじまりの星を掘りつくした装備で掘るので、硬く・装甲も厚い。使い道 (強化の費用) はまだ無い (ユーザーが決める)
   ========================================================= */

const MAT_GROUPS = [
  ["sky",    "空と森"],
  ["water",  "水辺"],
  ["snow",   "雪山"],
  ["ground", "大地"],
  ["deep",   "地底"],
  ["ruins",  "古代の遺跡"],
  // ネオンの星
  ["n_town",  "霧の街"],
  ["n_wood",  "緋の樹海"],
  ["n_works", "工場"],
  ["n_mist",  "霧の沼と海"],
  ["n_deep",  "地下の遺構"],
  // はじまりの星のまわりの四隅の小さな星 (data/corner.js)
  ["corner",  "四隅の星"],
];

const MATS = [
  null,
  // --- 空と森 ---
  { key: "cloud",    g: "sky",    name: "雲",     color: "#e9f1fa", hp: 10,   ar: 0,  xp: 1,  desc: "空に浮かぶ、ふわふわの雲" },
  { key: "leaves",   g: "sky",    name: "葉",     color: "#3d9a4a", hp: 15,   ar: 0,  xp: 1,  desc: "空に向かって広がる木の葉" },
  { key: "fruit",    g: "sky",    name: "果実",   color: "#e5484d", hp: 15,   ar: 0,  xp: 3,  desc: "大樹の葉かげに実る赤い実" },
  { key: "wood",     g: "sky",    name: "木材",   color: "#a8733d", hp: 60,   ar: 2,  xp: 1,  desc: "木の幹と枝、地中に張った根" },
  { key: "grass",    g: "sky",    name: "草",     color: "#5fae3e", hp: 20,   ar: 0,  xp: 1,  desc: "草原と森の地面を覆う草" },
  { key: "flower",   g: "sky",    name: "花",     color: "#f07aa8", hp: 15,   ar: 0,  xp: 1,  desc: "花の草原に咲く小さな花" },
  { key: "humus",    g: "sky",    name: "腐葉土", color: "#4b3223", hp: 25,   ar: 0,  xp: 1,  desc: "落ち葉が積もった森の黒い土" },
  // --- 水辺 ---
  { key: "water",    g: "water",  name: "水",     color: "#3a8ee6", hp: 15,   ar: 0,  xp: 1,  liquid: 1, desc: "海と、地底湖の水" },
  { key: "sand",     g: "water",  name: "砂",     color: "#dcc27c", hp: 25,   ar: 0,  xp: 2,  desc: "浜辺と海の底の砂" },
  { key: "coral",    g: "water",  name: "珊瑚",   color: "#ff8277", hp: 60,   ar: 3,  xp: 2,  desc: "さんごの海の底に枝を広げる" },
  { key: "mud",      g: "water",  name: "泥",     color: "#5c4a37", hp: 25,   ar: 0,  xp: 1,  desc: "湿原のぬかるみ" },
  { key: "mushroom", g: "water",  name: "キノコ", color: "#3fd6c6", hp: 40,   ar: 1,  xp: 2,  desc: "湿原と洞窟に生える、ほのかに光るキノコ", glow: "63,214,198" },
  // --- 雪山 ---
  { key: "snow",     g: "snow",   name: "雪",     color: "#eef5fc", hp: 15,   ar: 0,  xp: 1,  desc: "山脈の頂を覆う雪" },
  { key: "ice",      g: "snow",   name: "氷",     color: "#9edcf4", hp: 80,   ar: 4,  xp: 2,  desc: "山のくぼみで凍った湖" },
  // --- 大地 ---
  { key: "soil",     g: "ground", name: "土",     color: "#7d5030", hp: 30,   ar: 0,  xp: 3,  desc: "惑星の浅いところをつくる土" },
  { key: "clay",     g: "ground", name: "粘土",   color: "#b9654a", hp: 60,   ar: 2,  xp: 5,  desc: "しっとり重い赤土の層" },
  { key: "gravel",   g: "ground", name: "砂利",   color: "#958a80", hp: 50,   ar: 3,  xp: 4,  desc: "土と石のあいだの小石の溜まり" },
  { key: "stone",    g: "ground", name: "石",     color: "#8c9097", hp: 200,  ar: 8,  xp: 6,  desc: "深い層と山の体をつくる石" },
  { key: "moss",     g: "ground", name: "苔石",   color: "#6b8a58", hp: 180,  ar: 7,  xp: 6,  desc: "洞窟の湿った壁に苔がむした石" },
  // --- 地底 ---
  { key: "coal",     g: "deep",   name: "石炭",   color: "#2e2b31", hp: 220,  ar: 10, xp: 10, desc: "石の層を横切る黒い筋" },
  { key: "copper",   g: "deep",   name: "銅鉱石", color: "#d58a52", hp: 300,  ar: 14, xp: 15, rare: 1, desc: "石の中に散らばる赤銅色の粒" },
  { key: "iron",     g: "deep",   name: "鉄鉱石", color: "#b49a8a", hp: 400,  ar: 20, xp: 20, rare: 1, desc: "深い石の層に眠る鉄の塊" },
  { key: "fossil",   g: "deep",   name: "化石",   color: "#d8ccb0", hp: 260,  ar: 12, xp: 40, rare: 1, desc: "大昔の生き物が石になったもの。めったに見つからない" },
  { key: "crystal",  g: "deep",   name: "水晶",   color: "#b99aff", hp: 500,  ar: 28, xp: 25, rare: 1, desc: "洞窟の奥と惑星の核のまわりで光る結晶", glow: "185,154,255" },
  { key: "bedrock",  g: "deep",   name: "岩盤",   color: "#4a4558", hp: 900,  ar: 45, xp: 20, rare: 1, desc: "惑星の核をつつむ、とても硬い岩" },
  { key: "core",     g: "deep",   name: "星核",   color: "#ffd36e", hp: 2400, ar: 70, xp: 150, rare: 1, desc: "はじまりの星の中心で脈打つ、光の核", glow: "255,211,110" },

  /* ===== ネオンの星 (霧に沈むネオンの工業都市) ===== */
  // --- 霧の街 ---
  { key: "smog",     star: 1, g: "n_town",  name: "煤煙",     color: "#6a6280", hp: 30,   ar: 6,   xp: 3,   desc: "工場の煙が空で固まった、紫がかった雲" },
  { key: "slate",    star: 1, g: "n_town",  name: "スレート", color: "#3d4b60", hp: 120,  ar: 14,  xp: 6,   desc: "尖った屋根と山の崖をおおう青黒い石板" },
  { key: "brick",    star: 1, g: "n_town",  name: "煉瓦",     color: "#a04a38", hp: 150,  ar: 16,  xp: 6,   desc: "霧の街の家並みと煙突を積み上げた赤い煉瓦" },
  { key: "cobble",   star: 1, g: "n_town",  name: "石畳",     color: "#7c7682", hp: 140,  ar: 15,  xp: 6,   desc: "下町の通りに敷きつめられた丸い石" },
  { key: "lamp",     star: 1, g: "n_town",  name: "ガス灯",   color: "#ffb347", hp: 60,   ar: 8,   xp: 8,   desc: "霧の中にともる窓と街灯の、琥珀色の灯", glow: "255,170,70" },
  { key: "glass",    star: 1, g: "n_town",  name: "色ガラス", color: "#3fbfae", hp: 90,   ar: 12,  xp: 9,   desc: "尖塔の窓と十字にはめこまれた、内から光る色ガラス", glow: "90,230,205" },
  { key: "ironwork", star: 1, g: "n_town",  name: "鋳鉄",     color: "#2e3540", hp: 260,  ar: 26,  xp: 10,  desc: "尖塔の骨組みと街灯の柱をつくる黒い鉄" },
  // --- 緋の樹海 ---
  { key: "redwood",  star: 1, g: "n_wood",  name: "緋木",     color: "#5e2a2c", hp: 120,  ar: 12,  xp: 4,   desc: "霧を吸って育った、ねじれた緋色の大樹" },
  { key: "redleaf",  star: 1, g: "n_wood",  name: "緋葉",     color: "#c23a4c", hp: 30,   ar: 5,   xp: 3,   desc: "樹海の空をおおい、地面に降り積もる緋色の葉" },
  { key: "glowbell", star: 1, g: "n_wood",  name: "灯り花",   color: "#bfe6ff", hp: 30,   ar: 5,   xp: 5,   desc: "緋葉の下に釣り鐘のように垂れて光る花", glow: "170,225,255" },
  { key: "ashsoil",  star: 1, g: "n_wood",  name: "灰土",     color: "#5d5249", hp: 70,   ar: 10,  xp: 6,   desc: "灰の混じった、ネオンの星の浅い地面" },
  // --- 工場 ---
  { key: "pipe",     star: 1, g: "n_works", name: "真鍮管",   color: "#c99a45", hp: 220,  ar: 24,  xp: 12,  desc: "工場と工場、地下の水路をつなぐ金色の管" },
  { key: "gear",     star: 1, g: "n_works", name: "歯車",     color: "#8a96a3", hp: 300,  ar: 30,  xp: 14,  desc: "工場の壁で止まったままの、巨大な鋼の歯車" },
  { key: "girder",   star: 1, g: "n_works", name: "鉄骨",     color: "#3f7f74", hp: 280,  ar: 28,  xp: 12,  desc: "緑青の吹いた、工場の骨組み" },
  { key: "soot",     star: 1, g: "n_works", name: "煤",       color: "#2a262c", hp: 80,   ar: 10,  xp: 5,   desc: "工場街の地面と地中の筋に積もった黒い煤" },
  { key: "slag",     star: 1, g: "n_works", name: "スラグ",   color: "#4a3636", hp: 180,  ar: 20,  xp: 9,   desc: "炉から捨てられた、まだ熾火の残るかす", glow: "255,110,50" },
  // --- 霧の沼と海 ---
  { key: "fume",     star: 1, g: "n_mist",  name: "霧",       color: "#5fc9b4", hp: 30,   ar: 4,   xp: 3,   liquid: 1, desc: "海と洞窟を満たし、星の中心へ流れ落ちる重い霧" },
  { key: "sludge",   star: 1, g: "n_mist",  name: "汚泥",     color: "#55603a", hp: 60,   ar: 8,   xp: 4,   desc: "工場の廃液がたまった瘴気の沼の泥" },
  { key: "spore",    star: 1, g: "n_mist",  name: "胞子茸",   color: "#9ccf3a", hp: 70,   ar: 9,   xp: 6,   desc: "沼と洞窟に生える、毒々しく光るキノコ", glow: "160,230,60" },
  { key: "ash",      star: 1, g: "n_mist",  name: "灰",       color: "#a9a49c", hp: 50,   ar: 8,   xp: 4,   desc: "霧の海の底と浜に降り積もった白い灰" },
  { key: "chalk",    star: 1, g: "n_mist",  name: "白亜",     color: "#dcd6c6", hp: 200,  ar: 20,  xp: 8,   desc: "霧の海に沈んだ水道橋のアーチの白い石" },
  // --- 地下の遺構 ---
  { key: "rubble",   star: 1, g: "n_deep",  name: "瓦礫",     color: "#84796d", hp: 160,  ar: 18,  xp: 8,   desc: "地中に埋もれた古い街のかけら" },
  { key: "ashstone", star: 1, g: "n_deep",  name: "灰岩",     color: "#5a5e68", hp: 320,  ar: 30,  xp: 10,  desc: "ネオンの星の深い層をつくる灰色の岩" },
  { key: "rust",     star: 1, g: "n_deep",  name: "錆鉄",     color: "#a35a2c", hp: 260,  ar: 26,  xp: 12,  desc: "地中で朽ちた機械が錆びて固まったもの" },
  { key: "blackiron", star: 1, g: "n_deep", name: "黒鉄鉱",   color: "#3a3d4a", hp: 600,  ar: 48,  xp: 40,  rare: 1, desc: "灰岩に眠る、青く光る筋の入った黒い鉱石" },
  { key: "magistone", star: 1, g: "n_deep", name: "魔石",     color: "#e040c8", hp: 700,  ar: 56,  xp: 55,  rare: 1, desc: "深い岩の中でネオンの色に脈打つ石", glow: "235,70,210" },
  { key: "relic",    star: 1, g: "n_deep",  name: "遺物",     color: "#b08a4a", hp: 420,  ar: 36,  xp: 80,  rare: 1, desc: "昔の工場の歯車と時計が埋もれたもの。めったに見つからない" },
  { key: "mistcrystal", star: 1, g: "n_deep", name: "霧晶",   color: "#8ff0dc", hp: 800,  ar: 62,  xp: 45,  rare: 1, desc: "霧が凍って結晶になった、洞窟の奥と核のまわりの石", glow: "130,245,220" },
  { key: "obsidian", star: 1, g: "n_deep",  name: "黒曜石",   color: "#221a2c", hp: 1400, ar: 80,  xp: 35,  rare: 1, desc: "霧の核をつつむ、紫の光沢の黒いガラスの岩" },
  { key: "mistcore", star: 1, g: "n_deep",  name: "霧核",     color: "#c8fff0", hp: 4000, ar: 95,  xp: 300, rare: 1, desc: "ネオンの星の中心で、霧を吐き続ける白い核", glow: "170,255,235" },

  /* ===== はじまりの星: 古代の遺跡 (星を作り直したときに足した素材。data/planet-origin.js が置く。遺跡のゴーレムと遺跡のワープ門に使う: data/ruins.js) ===== */
  { key: "ruin",     g: "ruins",  name: "古代石", color: "#d9ceb4", hp: 60,   ar: 3,  xp: 3,  desc: "草と花にのみこまれた、昔の街の白い石" },
  { key: "vine",     g: "ruins",  name: "蔦",     color: "#4cb06a", hp: 15,   ar: 0,  xp: 1,  desc: "遺跡と大樹から垂れ下がる、みずみずしい蔦" },
  { key: "iris",     g: "ruins",  name: "虹晶",   color: "#a9d6ff", hp: 80,   ar: 4,  xp: 6,  desc: "雪の峰と遺跡から突き出す、虹色にきらめく大きな結晶", glow: "175,205,255" },

  /* ===== はじまりの星のまわりの四隅の星 (ユーザーの指示: 宇宙基地のある星のななめ 4 か所に小さな星。どれも 2 種の素材でできている: data/corner.js) =====
     corner: 四隅の星の素材 (いまの星の素材 STAR_MATS には数えない = 倉庫の区画・優先採掘・30 種の数の外。素材の画面には「四隅の星」のまとまりで出る)
     使い道は四隅の星のショップの専用強化だけ (data/corner.js の CX)。宝石は無い。音はほかの素材の音を借りる (sound/mat-sfx.js の alias) */
  { key: "stardust",  g: "corner", corner: 1, name: "星屑",   color: "#b9c4e6", hp: 140, ar: 8,  xp: 4,  desc: "隕鉄の星の表面をおおう、青白く光る砂", glow: "190,205,255" },
  { key: "meteor",    g: "corner", corner: 1, name: "隕鉄",   color: "#5d6274", hp: 420, ar: 30, xp: 12, rare: 1, desc: "空から落ちてきた、ずっしり重い黒い鉄" },
  { key: "moonsand",  g: "corner", corner: 1, name: "月砂",   color: "#d9d5c3", hp: 120, ar: 6,  xp: 4,  desc: "月の星をおおう、きめの細かい灰色の砂" },
  { key: "moonstone", g: "corner", corner: 1, name: "月長石", color: "#cfe6ff", hp: 380, ar: 26, xp: 12, rare: 1, desc: "月の星の芯で青く揺らめく、乳白色の石", glow: "200,225,255" },
  { key: "wax",       g: "corner", corner: 1, name: "蜜蝋",   color: "#f2c45a", hp: 100, ar: 5,  xp: 4,  desc: "蜜の星をおおう、六角の巣の形の蝋" },
  { key: "amber",     g: "corner", corner: 1, name: "琥珀",   color: "#e07a1f", hp: 360, ar: 24, xp: 12, rare: 1, desc: "蜜の星の芯で固まった、透きとおる飴色の石", glow: "255,170,60" },
  { key: "sulfur",    g: "corner", corner: 1, name: "硫黄",   color: "#e3dc3c", hp: 130, ar: 7,  xp: 4,  desc: "火薬の星をおおう、黄色いもろい結晶" },
  { key: "niter",     g: "corner", corner: 1, name: "硝石",   color: "#eef0ea", hp: 400, ar: 28, xp: 12, rare: 1, desc: "火薬の星の芯にある、白くとがった結晶" },
];
const MAT_ID = {};
MATS.forEach((m, i) => { if (m){ m.id = i; m.rgb = hexRgb(m.color); m.star = m.star || 0; MAT_ID[m.key] = i; } });
const MAT_LIST = MATS.filter(Boolean);
// 素材の番号 → 装甲 (毎フレームの当たり判定で引くので型付き配列に)
const MAT_AR = Uint16Array.from(MATS, m => m ? m.ar : 0);
// 1回の威力 dmg で素材 m のブロックに与えるダメージ (1 以上の整数)
const blockDmg = (dmg, m) => { const d = dmg - MAT_AR[m]; return d > 1 ? d : 1; };
