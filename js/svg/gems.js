"use strict";
/* =========================================================
   svg/gems.js - 宝石 (ジェム) の絵  名前: gem/<素材のキー> (48x48)

   - カットは **挿せる部位ごと** (data/gem.js の part): 機首 = 雫 / 両翼 = 菱 / ボット = 丸 / ボム = 六角 / 機体 = 角。
     形を見るだけで、どこに挿せるかが分かる
   - 色は素材の色から作る (gmPal: 明るい面・素材色・暗い面・輪郭)。
     data/materials.js はこのファイルより後に読まれるので、もとの色は GEM_ICONS に書いてある
     (値は素材の color と同じ。素材の色を変えたらここも合わせる = tools/check.js が見比べる)
   - 天面に小さな模様 (その宝石の働き: 小ドリル・しずく・雷 …)。模様は宝石ごとに別のものにする
   - 描き方のきまりは素材アイコンと同じ: 光は左上から・下に地面の影・上の縁につや・輪郭は暗い線
   - 機体に付く部分 (gem/bit = 小ドリル / gem/edge = 小さな刃 / gem/weight = 分銅) はキャンバス用 (render/gem-fx.js が焼く)
   - 宝石を足したら (data/gem.js の GEMS) ここにも 1 行足す (tools/check.js が抜けを見つける)
   ========================================================= */

const GEM_VB = [0, 0, 48, 48];
// 色の混ぜ算 (素材の色から面の色を作る)
const gmHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const gmMix = (a, b, t) => "#" + gmHex(a).map((v, i) => Math.round(v + (gmHex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
// [明るい面, 素材色, 暗い面, 輪郭]
const gmPal = base => [gmMix(base, "#ffffff", 0.58), base, gmMix(base, "#1b1526", 0.42), gmMix(base, "#140f1c", 0.7)];

// 正 n 角形 / 天面の角から外へ伸びる面の切れ目
const gmPoly = (n, r, a0, cx, cy) => { let d = ""; for (let k = 0; k < n; k++) d += (k ? "L" : "M") + npt(a0 + k * 360 / n, r, cx, cy); return d + "Z"; };
const gmSpokes = (n, r0, r1, a0, cx, cy) => { let d = ""; for (let k = 0; k < n; k++){ const a = a0 + k * 360 / n; d += `M${npt(a, r0, cx, cy)}L${npt(a, r1, cx, cy)}`; } return d; };
// 右半分のふち (暗い面。外形 n 角形と天面 n 角形の間。-90°から +90°へ)
function gmHalf(n, r0, r1, a0, cx, cy){
  const st = 360 / n;
  let d = "", a = a0;
  for (; a <= a0 + 180.5; a += st) d += (d ? "L" : "M") + npt(a, r1, cx, cy);
  for (a -= st; a >= a0 - 0.5; a -= st) d += "L" + npt(a, r0, cx, cy);
  return d + "Z";
}

/* カット (研磨の形)。out = 外形 / tab = 天面 / sh = 暗い面 / cut = 面の切れ目 / shine = つや / m = 模様の中心 / c = 光の中心 / r = 大きさ */
const GEM_CUTS = {
  // 雫 (機首)
  nose: {
    out: "M24 4C32 12 38.5 20.5 38.5 28.5C38.5 36.5 32 42.5 24 42.5C16 42.5 9.5 36.5 9.5 28.5C9.5 20.5 16 12 24 4Z",
    tab: "M24 13C29 18.5 32.5 23.5 32.5 28C32.5 32.7 28.8 36 24 36C19.2 36 15.5 32.7 15.5 28C15.5 23.5 19 18.5 24 13Z",
    sh:  "M24 4C32 12 38.5 20.5 38.5 28.5C38.5 36.5 32 42.5 24 42.5V36C28.8 36 32.5 32.7 32.5 28C32.5 23.5 29 18.5 24 13Z",
    cut: "M24 4V13M9.5 28.5L15.5 28M38.5 28.5L32.5 28M14.6 37.4L19.2 34.4M33.4 37.4L28.8 34.4",
    shine: "M13.6 24.6C15.4 17.6 20 11.4 23.2 7.6",
    m: [24, 27], c: [24, 25], r: 15,
  },
  // 菱 (両翼)
  wing: {
    out: "M24 3.5L38.5 23L24 42.5L9.5 23Z",
    tab: "M24 12L32 23L24 34L16 23Z",
    sh:  "M24 3.5L38.5 23L24 42.5V34L32 23L24 12Z",
    cut: "M24 3.5V12M9.5 23H16M38.5 23H32M24 42.5V34M16 23L20.4 8.9M32 23L27.6 8.9",
    shine: "M12.8 22.4L22.4 9.4",
    m: [24, 23], c: [24, 23], r: 15,
  },
  // 丸 (ボット。ブリリアント)
  bot: {
    out: gmPoly(16, 15, -90, 24, 23),
    tab: gmPoly(8, 6.8, -90, 24, 23),
    sh:  "M24 8A15 15 0 0 1 24 38V29.8A6.8 6.8 0 0 0 24 16.2Z",
    cut: gmSpokes(8, 6.8, 15, -90, 24, 23) + gmPoly(8, 6.8, -67.5, 24, 23),
    shine: "M12.6 17.4A13 13 0 0 1 20.8 10.6",
    m: [24, 23], c: [24, 23], r: 15,
  },
  // 六角 (ボム)
  bomb: {
    out: gmPoly(6, 15, -90, 24, 23),
    tab: gmPoly(6, 7, -90, 24, 23),
    sh:  gmHalf(6, 7, 15, -90, 24, 23),
    cut: gmSpokes(6, 7, 15, -90, 24, 23) + gmPoly(6, 10.8, -60, 24, 23),
    shine: "M11.6 16.4L23 9.6",
    m: [24, 23], c: [24, 23], r: 15,
  },
  // 角 (機体。エメラルドカット)
  hull: {
    out: "M16.5 7H31.5L39.5 15V31L31.5 39H16.5L8.5 31V15Z",
    tab: "M21 15H27L31.5 19.5V26.5L27 31H21L16.5 26.5V19.5Z",
    sh:  "M31.5 7L39.5 15V31L31.5 39H16.5L18.5 35H29.5L35.5 29V17L29.5 11Z",
    cut: "M18.5 11H29.5L35.5 17V29L29.5 35H18.5L12.5 29V17ZM16.5 7L18.5 11M31.5 7L29.5 11M39.5 15L35.5 17M39.5 31L35.5 29M31.5 39L29.5 35M16.5 39L18.5 35M8.5 31L12.5 29M8.5 15L12.5 17",
    shine: "M11.4 16.4L17.4 10.2H28.6",
    m: [24, 23], c: [24, 23], r: 15,
  },
};

// 模様の部品 (線・塗り・点)
const gmL = (d, ink, w) => `<path d="${d}" stroke="${ink}" stroke-width="${w || 1}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".82"/>`;
const gmF = (d, ink, a) => `<path d="${d}" fill="${ink}" opacity="${a === undefined ? 0.5 : a}"/>`;
const gmD = (x, y, r, ink, a) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${r}" fill="${ink}" opacity="${a === undefined ? 0.55 : a}"/>`;

/* 宝石の表: キー → [挿せる部位, 素材の色, 天面の模様 (ink = 輪郭の色)]
   部位と色は data/gem.js / data/materials.js と同じ値 (check.js が見比べる) */
const GEM_ICONS = {
  /* ---- 機首 (雫) ---- */
  // 小ドリル
  gravel: ["nose", "#958a80", ink => gmF("M-4.4 -3.4L4.6 0L-4.4 3.4Z", ink, 0.42) + gmL("M-2.8 -2.2L-1.6 2.2M-0.6 -1.6L0.6 1.6", ink, 0.8)],
  // 水のしずく
  water: ["nose", "#3a8ee6", ink => gmF("M0 -4.8C2.8 -1.2 4.2 0.6 4.2 2.2A4.2 4.2 0 0 1 -4.2 2.2C-4.2 0.6 -2.8 -1.2 0 -4.8Z", ink, 0.45) + gmL("M-1.8 1.4A2.4 2.4 0 0 0 0.4 3.4", "#ffffff", 0.9)],
  // 雪の結晶 (凍る)
  ice: ["nose", "#9edcf4", ink => natFlake(4.4, 0.8, ink, 0.8)],
  // 稲妻 (走る電気)
  copper: ["nose", "#d58a52", ink => gmF("M-1.4 -4.6L-3.6 0.4H-0.8L-2.2 4.8L3.6 -1H0.6L2 -4.6Z", ink, 0.5)],
  // 四芒星 (跳ね返る光)
  crystal: ["nose", "#b99aff", ink => gmF("M0 -4.8L1.3 -1.3L4.8 0L1.3 1.3L0 4.8L-1.3 1.3L-4.8 0L-1.3 -1.3Z", ink, 0.5)],

  /* ---- 両翼 (菱) ---- */
  // 葉 (小さな刃)
  leaves: ["wing", "#3d9a4a", ink => gmF("M0 4.6C-4.2 1.6 -4.2 -2.8 0 -4.8C4.2 -2.8 4.2 1.6 0 4.6Z", ink, 0.42) + gmL("M0 4V-3.8M0 0.4L-2.2 -1.4M0 -1.6L2.2 -3.2", ink, 0.7)],
  // 散る粒 (はじける弾)
  sand: ["wing", "#dcc27c", ink => gmD(0, 0, 1.5, ink, 0.55) + gmD(-3.4, -1.6, 0.9, ink) + gmD(3.2, -2.4, 0.8, ink) + gmD(2.8, 2.2, 1, ink) + gmD(-2.4, 3, 0.8, ink)],
  // 枝 (戻る刃)
  coral: ["wing", "#ff8277", ink => gmL("M0 4.8V-1M0 1.6L-3.4 -2.2M0 0L3.4 -3.4M-3.4 -2.2V-4.2M3.4 -3.4L4.6 -4.6", ink, 1.1)],
  // 雪玉
  snow: ["wing", "#eef5fc", ink => `<circle r="3.2" fill="${ink}" opacity=".4"/>` + gmD(3.4, 2.4, 1.2, ink) + gmD(-3.6, 3, 0.9, ink) + gmL("M-1.4 -1.8A3 3 0 0 1 1 -2.8", "#ffffff", 0.9)],
  // 分銅
  bedrock: ["wing", "#4a4558", ink => gmF("M-3.2 4.4L-2.2 -0.8H2.2L3.2 4.4Z", ink, 0.5) + gmL("M0 -4.6A1.6 1.6 0 0 1 0 -1", ink, 0.9)],

  /* ---- ボット (丸) ---- */
  // 雲と雷
  cloud: ["bot", "#e9f1fa", ink => gmF("M-4.2 -0.6A2.2 2.2 0 0 1 -2.4 -3.4A2.8 2.8 0 0 1 2.6 -3A2 2 0 0 1 4.2 -0.6Z", ink, 0.45) + gmF("M-0.8 0.4L-2.4 4.6L1.8 1.2H-0.2L1.2 0.4Z", ink, 0.6)],
  // 花 (落とし物を拾う)
  flower: ["bot", "#f07aa8", ink => `<g fill="${ink}" opacity=".45">${avRing(5, 2.8, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.8"/>`, -90)}</g>` + gmD(0, 0, 1.3, "#ffffff", 0.85)],
  // うねる虫 (かじりつく)
  humus: ["bot", "#4b3223", ink => gmL("M-4.4 2.8C-2.2 -0.8 -1 3 1 -0.4C2.4 -2.8 3.4 -0.8 4.4 -2.8", ink, 1.2) + gmD(4.6, -3.2, 0.9, ink)],
  // 渦巻きの殻 (化石の影)
  fossil: ["bot", "#d8ccb0", ink => gmL(avSpiral(0.4, 4.2, 1.5, 0), ink, 0.95)],

  /* ---- ボム (六角) ---- */
  // 3 つの玉 (まく数が増える)
  soil: ["bomb", "#7d5030", ink => gmD(-3, 1.6, 2.1, ink, 0.5) + gmD(0.4, -2.4, 2.1, ink, 0.5) + gmD(3.4, 2, 2.1, ink, 0.5)],
  // キノコ (毒の雲)
  mushroom: ["bomb", "#3fd6c6", ink => gmF("M-4.4 -0.6A4.4 3.4 0 0 1 4.4 -0.6Z", ink, 0.5) + gmF("M-1.4 -0.6H1.4V3.6A1.4 1.4 0 0 1 -1.4 3.6Z", ink, 0.35)],
  // 種が飛ぶ
  fruit: ["bomb", "#e5484d", ink => gmF("M0 -1.6A1.6 2.4 0 0 1 0 2.8A1.6 2.4 0 0 1 0 -1.6Z", ink, 0.5) + gmD(-3.4, -2.2, 1, ink) + gmD(3.4, -2.6, 1, ink) + gmL("M-2.6 -3.6L-4 -4.8M2.6 -4L4 -4.8", ink, 0.7)],
  // 苔の灯
  moss: ["bomb", "#6b8a58", ink => gmD(0, 0.4, 1.8, "#ffffff", 0.8) + `<circle cy=".4" r="3.8" fill="none" stroke="${ink}" stroke-width=".8" opacity=".55"/>` + gmD(-3.6, -2.4, 0.9, ink) + gmD(3.6, -2.6, 0.9, ink)],

  /* ---- 機体 (角) ---- */
  // 炎 (噴射の火)
  coal: ["hull", "#2e2b31", ink => gmF("M0 -4.8C2.6 -2 3.8 -0.6 3.8 1.2A3.8 3.8 0 0 1 -3.8 1.2C-3.8 -0.8 -1.6 -1.4 0 -4.8Z", ink, 0.5) + gmL("M0 3.2A1.8 1.8 0 0 0 0 -0.4", "#ffffff", 0.9)],
  // 角張った石 (体当たり)
  stone: ["hull", "#8c9097", ink => gmF("M-4 1L-2.6 -3.4L2 -4L4.2 -0.6L2.4 3.6L-2.4 3.8Z", ink, 0.5)],
  // 芽 (止まると耐久が戻る)
  grass: ["hull", "#5fae3e", ink => gmL("M0 4.6V-1.4M0 0.6C-2.8 0.2 -4 -1.6 -4.2 -4C-1.6 -3.8 -0.2 -2.2 0 0.2M0 -0.8C2.4 -1.4 3.4 -3 3.6 -4.8C1.4 -4.4 0.2 -3 0 -1.2", ink, 1.1)],
  // 蔦の巻きひげ
  vine: ["hull", "#4cb06a", ink => gmL("M-4.6 4.6C-2.8 3.4 -1.2 1.6 -0.2 -0.6", ink, 1.2) + `<g transform="translate(1.4 -2) scale(.8)">${gmL(avSpiral(0.3, 3, 1.2, 90), ink, 1.3)}</g>`],
  // アーチ (一度だけ守る)
  ruin: ["hull", "#d9ceb4", ink => gmL("M-3.8 4.4V-0.4A3.8 3.8 0 0 1 3.8 -0.4V4.4M-4.6 4.6H4.6", ink, 1.2)],
  // 脈動する核
  core: ["hull", "#ffd36e", ink => gmD(0, 0, 2, ink, 0.6) + `<g fill="none" stroke="${ink}" stroke-width=".8" opacity=".5"><circle r="3.4"/><circle r="4.8" stroke-dasharray="1.6 1.4"/></g>`],
  // 虹の弧
  iris: ["hull", "#a9d6ff", ink => gmL("M-4.4 3A4.4 4.4 0 0 1 4.4 3M-2.6 3A2.6 2.6 0 0 1 2.6 3", ink, 1.1) + gmL("M-0.9 3A0.9 0.9 0 0 1 0.9 3", "#ffffff", 1)],
  // リベット (どの武器も威力が増す)
  iron: ["hull", "#b49a8a", ink => `<circle r="3.6" fill="none" stroke="${ink}" stroke-width="1.1" opacity=".6"/>` + gmL("M0 -2.2V2.2M-2.2 0H2.2", ink, 1.1)],
  // 盾 (耐久の上限)
  clay: ["hull", "#b9654a", ink => gmF("M0 -4.4L4 -2.8V0.6C4 3 2.2 4.2 0 5C-2.2 4.2 -4 3 -4 0.6V-2.8Z", ink, 0.45) + gmL("M0 -2.6V2.6", "#ffffff", 0.9)],
  // 年輪 (積み荷が多く積める)
  wood: ["hull", "#a8733d", ink => `<g fill="none" stroke="${ink}" stroke-width=".9" opacity=".6"><circle cx="-.4" r="4.4"/><circle cx="-.4" r="2.8"/></g>` + gmD(-0.4, 0, 1.1, ink, 0.6)],
  // 封をしたしずく (落とす積み荷が減る)
  mud: ["hull", "#5c4a37", ink => gmF("M0 -4.6C2.6 -1 4 0.8 4 2.2A4 4 0 0 1 -4 2.2C-4 0.8 -2.6 -1 0 -4.6Z", ink, 0.5) + gmL("M-3.4 1.4H3.4", "#ffffff", 1.1)],
};

/* 1 枚の宝石 */
function gemIconArt(key){
  const D = GEM_ICONS[key];
  if (!D) return "";
  const C = GEM_CUTS[D[0]] || GEM_CUTS.hull, pal = gmPal(D[1]);
  const [cx, cy] = C.c, [mx, my] = C.m, R = C.r * 1.55;
  return `<defs>
    ${SV.rad("hl", cx, cy, R, [[0, pal[0], 0.5], [0.45, pal[1], 0.2], [1, pal[1], 0]])}
    ${SV.lin("cw", cx, cy - C.r, cx, cy + C.r, [[0, pal[0]], [0.45, pal[1]], [1, pal[2]]])}
    ${SV.lin("tb", cx - C.r * 0.7, cy - C.r * 0.7, cx + C.r * 0.7, cy + C.r * 0.7, [[0, "#ffffff"], [0.32, pal[0]], [1, pal[1]]])}
  </defs>
  ${SV.ground(C.r * 0.74, 0.3)}
  <circle cx="${cx}" cy="${cy}" r="${nf(R)}" fill="url(#$hl)"/>
  <path d="${C.out}" fill="url(#$cw)" stroke="${pal[3]}" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="${C.sh}" fill="${pal[3]}" opacity=".26"/>
  <path d="${C.tab}" fill="url(#$tb)" stroke="${pal[3]}" stroke-width=".8" stroke-linejoin="round"/>
  <g transform="translate(${mx} ${my})">${D[2](pal[3])}</g>
  <path d="${C.cut}" stroke="${pal[3]}" stroke-width=".7" fill="none" opacity=".45"/>
  ${SV.shine(C.shine, 1.3, 0.8)}`;
}
for (const key in GEM_ICONS) defSVG("gem/" + key, GEM_VB, () => gemIconArt(key), { dom: true });

/* ---------- UI のアイコン (24x24) ---------- */
// 宝石 (装備画面の宝石の棚・右パネルのソケットの行)
defSVG("ui/gem", [0, 0, 24, 24], () => `<defs>${SV.lin("g", 12, 3, 12, 21, [[0, "#ffffff"], [0.4, "#b99aff"], [1, "#5b3ea8"]])}</defs>
  <path d="M8 3h8l4.5 6L12 21 3.5 9Z" fill="url(#$g)" stroke="#2d1b52" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M8 3 9.6 9 12 21M16 3 14.4 9 12 21M3.5 9h17" stroke="#2d1b52" stroke-width="1" fill="none" opacity=".5"/>
  <path d="M9.6 9 12 4.6 14.4 9Z" fill="#ffffff" opacity=".8"/>`, { dom: true });
// 空のソケット (挿せる所)
defSVG("ui/socket", [0, 0, 24, 24], () => `<path d="${gmPoly(6, 8.4, -90, 12, 12)}" fill="#0c1118" stroke="#ffc83d" stroke-width="1.6" stroke-dasharray="2.6 2" stroke-linejoin="round" opacity=".9"/>
  <circle cx="12" cy="12" r="2.4" fill="#ffc83d" opacity=".35"/>`, { dom: true });
// まだ開いていないソケット (鍵)
defSVG("ui/socket_lock", [0, 0, 24, 24], () => `<path d="${gmPoly(6, 8.4, -90, 12, 12)}" fill="#0c1118" stroke="#5b6472" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M9.4 12.4v-1.6a2.6 2.6 0 0 1 5.2 0v1.6" stroke="#8b95a4" stroke-width="1.4" fill="none"/>
  <rect x="8.6" y="12.2" width="6.8" height="5.2" rx="1.2" fill="#8b95a4"/>`, { dom: true });

/* ---------- 機体に付く部分 (キャンバス用。ワールドの大きさ) ---------- */
// 小ドリル (砂利晶。機首の外に生える。args.off = 回転のコマ)
defSVG("gem/bit", [-1, -3.6, 11.4, 7.2], (args) => {
  const off = args.off || 0, bands = [];
  for (let k = 0; k < 4; k++){
    const x = 1.4 + k * 1.9 + ((off * 0.5) % 1.9), w = 1.1 - k * 0.12;
    if (x < 9.2) bands.push(`<path d="M${nf(x)} ${nf(-2.5 + k * 0.42)}L${nf(x + w)} ${nf(2.5 - k * 0.42)}" stroke="#cfd8e4" stroke-width=".55" opacity=".8"/>`);
  }
  return `<defs>${SV.lin("b", 0, -2.8, 0, 2.8, [[0, "#e6edf6"], [0.45, "#9aa8bb"], [1, "#4e5664"]])}</defs>
    <path d="M0 -2.7L9.8 0L0 2.7Z" fill="url(#$b)" stroke="#2b3240" stroke-width=".5" stroke-linejoin="round"/>
    <path d="M0 -2.7L9.8 0L0 0Z" fill="#cdd6e2" opacity=".75"/>${bands.join("")}
    <circle cx="0" cy="0" r="2.1" fill="#6c7585" stroke="#2b3240" stroke-width=".5"/><circle cx="-0.5" cy="-0.6" r=".8" fill="#e8eef7" opacity=".8"/>`;
}, { canvas: true });
// 小さな刃 (翠葉晶。両翼で回る)
defSVG("gem/edge", [-5.6, -5.6, 11.2, 11.2], () => `<defs>${SV.lin("l", 0, -5, 0, 5, [[0, "#d2f7a4"], [0.4, "#62c252"], [1, "#1a5a28"]])}</defs>
  <g fill="url(#$l)" stroke="#123d1b" stroke-width=".35">${avRing(3, 0, (x, y, k, a) => `<path d="M0 0Q${npt(a - 26, 3.2)} ${npt(a, 5.2)}Q${npt(a + 26, 2.6)} 0 0Z"/>`, -90)}</g>
  <circle r="1.1" fill="#ffd24a" stroke="#5e3c02" stroke-width=".3"/>`, { canvas: true });
// 分銅 (岩盤晶。鎖の先で回る)
defSVG("gem/weight", [-3.4, -3.4, 6.8, 6.8], () => `<defs>${SV.lin("w", 0, -3, 0, 3, [[0, "#9b96ab"], [0.5, "#5a556b"], [1, "#2b2836"]])}</defs>
  <path d="M-2.4 2.9L-1.5 -1.4H1.5L2.4 2.9Z" fill="url(#$w)" stroke="#1d1b26" stroke-width=".5" stroke-linejoin="round"/>
  <path d="M0 -3A1.3 1.3 0 0 1 0 -1.2" stroke="#8e89a0" stroke-width=".7" fill="none"/>
  <path d="M-1.9 1.4H1.9" stroke="#b9b4c8" stroke-width=".45" opacity=".7"/>`, { canvas: true });
