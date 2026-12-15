"use strict";
/* =========================================================
   render/block-tex-corner.js - 四隅の星の素材 8 種のブロックのテクスチャ (TEX_PIXEL に足す。しくみは render/block-tex.js)

   どの星も、外側の殻 (やわらかい砂・蝋・結晶) と内側の芯 (固い石) の 2 種。宇宙に浮かぶ小さな星なので、どれも少しだけ光る点を入れる。
   ノイズは周期的なものだけ (pn / pf / ph / cellsAt)。どれも 128 四方でつながる
   ========================================================= */

Object.assign(TEX_PIXEL, {
  // 星屑: 青みがかった灰色の砂に、白く光る粒
  stardust(x, y){
    const n = ph(x, y, 901);
    if (n > 0.975) return [244, 248, 255];
    if (n > 0.95) return [196, 210, 255];
    return shade([150, 160, 196], 0.78 + pf(x, y, 902) * 0.3 + (ph(x, y, 903) - 0.5) * 0.12);
  },
  // 隕鉄: 黒い鉄に、交差する細い縞 (ウィドマンシュテッテン模様) と、溶けた跡の光
  meteor(x, y){
    const a = (x + y) & 15, b = (x - y + 128) & 15, sheen = pf(x, y, 911);
    if ((a === 0 || b === 0) && pn(x, y, 16, 912) > 0.4) return shade([150, 156, 176], 0.9 + sheen * 0.2);
    if (Math.abs(pf(x, y, 913) - 0.5) < 0.012) return [40, 42, 52];          // ひび
    return shade([92, 96, 114], 0.7 + sheen * 0.45);
  },
  // 月砂: 細かい灰色の砂に、小さなくぼみ (クレーター) の影と縁
  moonsand(x, y){
    const [d1, , id] = cellsAt(x, y, 32, 921), r = 3 + id * 5;
    if (id > 0.45 && d1 < r){
      if (d1 > r - 1.2) return shade([236, 232, 216], 1);                     // 縁
      return shade([170, 166, 152], 0.85 + d1 / r * 0.15);                    // くぼみ
    }
    return shade([214, 210, 194], 0.84 + pf(x, y, 922) * 0.22 + (ph(x, y, 923) - 0.5) * 0.08);
  },
  // 月長石: 乳白色の石に、青く揺らめく光の帯
  moonstone(x, y){
    const w = Math.sin((x + pf(x, y, 931) * 40) / 128 * TAU * 2) * 0.5 + 0.5, v = pf(x, y, 932);
    if (ph(x, y, 933) > 0.985) return [255, 255, 255];
    return [Math.round(196 + w * 30 - v * 20), Math.round(214 + w * 24 - v * 10), Math.round(232 + w * 22)];
  },
  // 蜜蝋: 六角の巣 (ボロノイの目地) に、黄色い蝋
  wax(x, y){
    const [d1, d2, id] = cellsAt(x, y, 16, 941);
    if (d2 - d1 < 1.4) return [176, 120, 30];                                 // 巣の壁
    const k = 1 - Math.min(1, d1 / 8);
    return shade([242, 196, 90], 0.82 + id * 0.14 + k * 0.16);
  },
  // 琥珀: 透きとおる飴色に、中の泡と、明るいつや
  amber(x, y){
    const [d1, , id] = cellsAt(x, y, 32, 951);
    if (id > 0.7 && d1 < 2.2) return [255, 226, 150];                         // 泡
    const v = pf(x, y, 952);
    if (v > 0.68) return shade([255, 186, 90], 1.05);
    return shade([224, 122, 31], 0.7 + v * 0.55);
  },
  // 硫黄: 黄色い結晶の面 (面ごとに明るさが違う) と、白い粉
  sulfur(x, y){
    const [d1, d2, id] = cellsAt(x, y, 16, 961);
    if (d2 - d1 < 0.9) return [176, 160, 30];
    if (ph(x, y, 962) > 0.97) return [252, 250, 200];
    return shade([228, 220, 60], 0.72 + id * 0.4 - Math.min(1, d1 / 10) * 0.08);
  },
  // 硝石: 白くとがった結晶 (細長い面) と、灰色の割れ目
  niter(x, y){
    const s = (x * 2 + y) & 31, row = Math.floor((x * 2 + y) / 32) & 7, id = hash2(row, (y >> 3) & 15, 971);
    if (s === 0) return [150, 156, 150];
    if (Math.abs(pf(x, y, 972) - 0.5) < 0.01) return [120, 126, 122];
    return shade([238, 240, 232], 0.82 + id * 0.16 + (s / 31) * 0.06);
  },
});
