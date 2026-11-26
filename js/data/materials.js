"use strict";
/* =========================================================
   data/materials.js - 素材 (はじまりの星をつくる、自然の素材 26種)

   hp: 地表でのブロックの HP (整数。深いほど硬くなる: data/planet.js の hpDepthMul)
       ダメージはすべて 1 以上の整数 (小数は使わない)。スターター・ドリルの1回の威力が 6
   xp: 壊したときの経験値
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
  { key: "cloud",    g: "sky",    name: "雲",     color: "#e9f1fa", hp: 10,   xp: 2,  desc: "空に浮かぶ、ふわふわの雲" },
  { key: "leaves",   g: "sky",    name: "葉",     color: "#3d9a4a", hp: 15,   xp: 1,  desc: "空に向かって広がる木の葉" },
  { key: "fruit",    g: "sky",    name: "果実",   color: "#e5484d", hp: 15,   xp: 5,  desc: "大樹の葉かげに実る赤い実" },
  { key: "wood",     g: "sky",    name: "木材",   color: "#a8733d", hp: 60,   xp: 2,  desc: "木の幹と枝、地中に張った根" },
  { key: "grass",    g: "sky",    name: "草",     color: "#5fae3e", hp: 20,   xp: 1,  desc: "草原と森の地面を覆う草" },
  { key: "flower",   g: "sky",    name: "花",     color: "#f07aa8", hp: 15,   xp: 2,  desc: "花の草原に咲く小さな花" },
  { key: "humus",    g: "sky",    name: "腐葉土", color: "#4b3223", hp: 25,   xp: 1,  desc: "落ち葉が積もった森の黒い土" },
  // --- 水辺 ---
  { key: "water",    g: "water",  name: "水",     color: "#3a8ee6", hp: 15,   xp: 1,  desc: "海と、地底湖の水" },
  { key: "sand",     g: "water",  name: "砂",     color: "#dcc27c", hp: 25,   xp: 1,  desc: "浜辺と海の底の砂" },
  { key: "coral",    g: "water",  name: "珊瑚",   color: "#ff8277", hp: 40,   xp: 3,  desc: "さんごの海の底に枝を広げる" },
  { key: "mud",      g: "water",  name: "泥",     color: "#5c4a37", hp: 25,   xp: 1,  desc: "湿原のぬかるみ" },
  { key: "mushroom", g: "water",  name: "キノコ", color: "#3fd6c6", hp: 30,   xp: 3,  desc: "湿原と洞窟に生える、ほのかに光るキノコ", glow: "63,214,198" },
  // --- 雪山 ---
  { key: "snow",     g: "snow",   name: "雪",     color: "#eef5fc", hp: 15,   xp: 1,  desc: "山脈の頂を覆う雪" },
  { key: "ice",      g: "snow",   name: "氷",     color: "#9edcf4", hp: 50,   xp: 2,  desc: "山のくぼみで凍った湖" },
  // --- 大地 ---
  { key: "soil",     g: "ground", name: "土",     color: "#7d5030", hp: 30,   xp: 1,  desc: "惑星の浅いところをつくる土" },
  { key: "clay",     g: "ground", name: "粘土",   color: "#b9654a", hp: 50,   xp: 2,  desc: "しっとり重い赤土の層" },
  { key: "gravel",   g: "ground", name: "砂利",   color: "#958a80", hp: 40,   xp: 1,  desc: "土と石のあいだの小石の溜まり" },
  { key: "stone",    g: "ground", name: "石",     color: "#8c9097", hp: 120,  xp: 3,  desc: "深い層と山の体をつくる石" },
  { key: "moss",     g: "ground", name: "苔石",   color: "#6b8a58", hp: 100,  xp: 3,  desc: "洞窟の湿った壁に苔がむした石" },
  // --- 地底 ---
  { key: "coal",     g: "deep",   name: "石炭",   color: "#2e2b31", hp: 90,   xp: 4,  desc: "石の層を横切る黒い筋" },
  { key: "copper",   g: "deep",   name: "銅鉱石", color: "#d58a52", hp: 140,  xp: 6,  desc: "石の中に散らばる赤銅色の粒" },
  { key: "iron",     g: "deep",   name: "鉄鉱石", color: "#b49a8a", hp: 180,  xp: 8,  desc: "深い石の層に眠る鉄の塊" },
  { key: "fossil",   g: "deep",   name: "化石",   color: "#d8ccb0", hp: 100,  xp: 15, desc: "大昔の生き物が石になったもの。めったに見つからない" },
  { key: "crystal",  g: "deep",   name: "水晶",   color: "#b99aff", hp: 180,  xp: 8,  desc: "洞窟の奥と惑星の核のまわりで光る結晶", glow: "185,154,255" },
  { key: "bedrock",  g: "deep",   name: "岩盤",   color: "#4a4558", hp: 300,  xp: 6,  desc: "惑星の核をつつむ、とても硬い岩" },
  { key: "core",     g: "deep",   name: "星核",   color: "#ffd36e", hp: 600,  xp: 60, desc: "はじまりの星の中心で脈打つ、光の核", glow: "255,211,110" },
];
const MAT_ID = {};
MATS.forEach((m, i) => { if (m){ m.id = i; m.rgb = hexRgb(m.color); MAT_ID[m.key] = i; } });
const MAT_LIST = MATS.filter(Boolean);
