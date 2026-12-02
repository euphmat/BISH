"use strict";
/* =========================================================
   data/materials.js - 素材 (はじまりの星をつくる、自然の素材 26種)

   hp: 地表でのブロックの HP (整数。深いほど硬くなる: data/planet.js の hpDepthMul)
   ar: 装甲 (整数)。1回に与えるダメージ = max(1, 武器の威力 − 装甲) (blockDmg)
       威力が装甲を超えないと毎回 1 しか入らず、耐久 (エネルギー) ばかり減る = 深い層へ進むには武器の強化が要る
       ダメージはすべて 1 以上の整数 (小数は使わない)。スターター・ドリルの1回の威力が 6
   xp: 拾って持ち帰ったときの経験値。硬い素材ほど多い (地中の土・粘土・砂利・石・鉱石 …)。地中のブロックは掘るのに時間がかかるので、
       深い所でも地表と同じくらいの速さでレベルが上がるように (ユーザーの声「レベルアップが連続しすぎ」: 前は地表で連続して上がり、深い所ではほとんど上がらなかった)
   rare: めずらしい素材 (拾ったときの「めずらしい」音。game/drops.js・game/bot.js)
   glow: 暗がりで光る色 ("r,g,b")。洞窟の水晶・キノコ・星核
   index 0 は「何もない」
   ========================================================= */

const MAT_GROUPS = [
  ["sky",    "空と森"],
  ["water",  "水辺"],
  ["snow",   "雪山"],
  ["ground", "大地"],
  ["deep",   "地底"],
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
  { key: "water",    g: "water",  name: "水",     color: "#3a8ee6", hp: 15,   ar: 0,  xp: 1,  desc: "海と、地底湖の水" },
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
];
const MAT_ID = {};
MATS.forEach((m, i) => { if (m){ m.id = i; m.rgb = hexRgb(m.color); MAT_ID[m.key] = i; } });
const MAT_LIST = MATS.filter(Boolean);
// 素材の番号 → 装甲 (毎フレームの当たり判定で引くので型付き配列に)
const MAT_AR = Uint16Array.from(MATS, m => m ? m.ar : 0);
// 1回の威力 dmg で素材 m のブロックに与えるダメージ (1 以上の整数)
const blockDmg = (dmg, m) => { const d = dmg - MAT_AR[m]; return d > 1 ? d : 1; };
