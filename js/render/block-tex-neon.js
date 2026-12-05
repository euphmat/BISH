"use strict";
/* =========================================================
   render/block-tex-neon.js - ネオンの星の素材 30 種のブロックのテクスチャ (TEX_PIXEL に足す。しくみは render/block-tex.js)

   ユーザーの指示: Ender Magnolia を参考に、霧に沈むネオンの工業都市の星をリッチに。
   色の考え方: 地は くすんだ青緑・灰・煤の黒・錆の茶 (霧と煙の街)。そこに 灯の琥珀・霧の青緑・魔石のマゼンタ・熾火の橙 が光る。
     建物の素材 (煉瓦・スレート・石畳・鋳鉄・鉄骨・白亜) は、ひとつのブロック (32px) に 煉瓦 4 段・瓦 4 段のように、形がはっきり分かる目の大きさ
   ノイズは周期的なものだけ (pn / pf / ph / cellsAt と、この中の ntCell。sin は 128 で割り切れる周期)。どれも 128 四方でつながる
   ========================================================= */

// ボロノイの一番近い点への向き: [dx, dy, id, d1, d2] (点から (x, y) への差・点の id 0〜1・一番近い距離・二番目)。形 (釣り鐘・粒) を描くのに使う
function ntCell(x, y, cs, s){
  const P = SHEET / cs, cx = Math.floor(x / cs), cy = Math.floor(y / cs);
  let d1 = 1e9, d2 = 1e9, bx = 0, by = 0, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++){
    const gx = cx + i, gy = cy + j, wx = ((gx % P) + P) % P, wy = ((gy % P) + P) % P;
    const fx = (gx + 0.2 + hash2(wx, wy, s) * 0.6) * cs, fy = (gy + 0.2 + hash2(wx, wy, s + 1) * 0.6) * cs;
    const dx = x + 0.5 - fx, dy = y + 0.5 - fy, d = Math.hypot(dx, dy);
    if (d < d1){ d2 = d1; d1 = d; bx = dx; by = dy; id = hash2(wx, wy, s + 2); } else if (d < d2) d2 = d;
  }
  return [bx, by, id, d1, d2];
}
// 煉瓦積み (行 rh px・煉瓦の幅 bw px・1 段ごとに半分ずらす)。[目地か, 煉瓦の番号の乱数, 煉瓦の中の x, y]
function ntBrick(x, y, bw, rh, s){
  const row = Math.floor(y / rh), ox = (row & 1) * (bw >> 1), lx = (x + ox) % bw, ly = y % rh, tx = Math.floor((x + ox) / bw) % (SHEET / bw);
  return [lx === bw - 1 || ly === rh - 1, hash2(tx, row & 31, s), lx, ly];
}
// 岩の地 (stonePx) に、深い光る筋を足すときの筋の近さ (0 = 筋の上)
const ntVein = (x, y, s) => Math.abs(pf(x, y, s) - 0.5);

Object.assign(TEX_PIXEL, {
  /* ===== 霧の街 ===== */
  // 煤煙: 紫がかった灰の煙の塊。上はうっすら明るく、ときどき火の粉
  smog(x, y){
    if (ph(x, y, 600) > 0.993) return [255, 156, 90];
    const b = pf(x, y, 601), puff = pn(x, y, 16, 602);
    let c = mixRgb([136, 126, 160], [58, 52, 74], clamp((0.56 - b) * 2.3, 0, 1));
    if (puff > 0.64) c = mixRgb(c, [176, 166, 196], (puff - 0.64) * 1.8);
    return c;
  },
  // スレート: 横に並ぶ瓦 (8px の段・半分ずらし)。上の縁が光り、下へ暗くなる
  slate(x, y){
    const [joint, v, lx, ly] = ntBrick(x, y, 8, 8, 610);
    if (joint) return [20, 25, 34];
    if (ly === 0) return shade([116, 136, 160], 0.88 + v * 0.22);
    if (lx === 0) return [70, 86, 108];
    return shade(mixRgb([64, 80, 104], [42, 50, 68], v), 1.1 - ly * 0.045 + (pf(x, y, 611) - 0.5) * 0.18);
  },
  // 煉瓦: 16 × 8px の赤煉瓦。色むら・煤の汚れ・欠け
  brick(x, y){
    const [joint, v, lx, ly] = ntBrick(x, y, 16, 8, 620);
    if (joint) return shade([66, 58, 60], 0.8 + pf(x, y, 621) * 0.35);
    let c = mixRgb([176, 86, 64], [112, 44, 36], v);
    if (v > 0.86) c = [140, 98, 78];                                         // 焼きの違う煉瓦
    c = shade(c, 0.82 + pf(x, y, 622) * 0.3);
    if (lx === 0 || ly === 0) c = shade(c, 1.18);
    const soot = pn(x, y, 32, 623);
    if (soot > 0.6) c = mixRgb(c, [34, 28, 32], (soot - 0.6) * 1.6);       // 煤
    return ph(x, y, 624) > 0.975 ? shade(c, 0.7) : c;
  },
  // 石畳: 丸い石 (ボロノイ 8px)・暗い目地・左上につや
  cobble(x, y){
    const [d1, d2, id] = cellsAt(x, y, 8, 630);
    if (d2 - d1 < 1.3) return [36, 34, 42];
    const [h1] = cellsAt(x + 1.3, y + 1.3, 8, 630);
    let c = shade(mixRgb([146, 140, 152], [92, 88, 102], id), 0.78 + (1 - Math.min(1, d1 / 4.6)) * 0.34 + (pf(x, y, 631) - 0.5) * 0.12);
    if (h1 < 1.5) c = shade(c, 1.22);
    if (pn(x, y, 16, 632) > 0.72) c = mixRgb(c, [64, 120, 112], 0.28);      // 霧のしみ
    return c;
  },
  // ガス灯: 鉄の枠と十字の桟の窓。真ん中ほど明るい琥珀の灯
  lamp(x, y){
    const bx = x & 31, by = y & 31;
    if (bx < 3 || bx > 28 || by < 3 || by > 28) return bx < 2 || by < 2 ? [74, 64, 70] : [32, 26, 30];
    if (bx === 15 || bx === 16 || by === 15 || by === 16) return [84, 48, 34];
    const d = Math.hypot(bx - 15.5, by - 15.5) / 17 + (pf(x, y, 640) - 0.5) * 0.25;
    if (ph(x, y, 641) > 0.985) return [255, 252, 222];
    return mixRgb([255, 240, 182], [214, 96, 36], clamp(d, 0, 1));
  },
  // 色ガラス: 鉛の線で区切った色とりどりのかけら (青緑・群青・マゼンタ・琥珀・緑)
  glass(x, y){
    const [d1, d2, id] = cellsAt(x, y, 8, 650);
    if (d2 - d1 < 1.1) return [22, 20, 28];
    const pal = [[64, 220, 196], [44, 108, 206], [212, 66, 180], [246, 186, 72], [96, 206, 118], [130, 236, 246]];
    const c = shade(pal[Math.floor(id * pal.length)], 0.72 + (1 - Math.min(1, d1 / 5)) * 0.42 + (pf(x, y, 651) - 0.5) * 0.14);
    return ((x + y) & 31) < 3 ? mixRgb(c, [255, 255, 255], 0.25) : c;     // 斜めの光
  },
  // 鋳鉄: 16px の鉄板。継ぎ目・光の縁・四隅の鋲・緑青のしみ
  ironwork(x, y){
    const bx = x & 15, by = y & 15;
    if (bx === 0 || by === 0) return [12, 15, 20];
    if (bx === 1 || by === 1) return [74, 86, 102];
    if ((bx === 3 || bx === 13) && (by === 3 || by === 13)) return [132, 146, 162];
    if ((bx === 4 || bx === 14) && (by === 4 || by === 14)) return [8, 10, 14];
    let c = shade([48, 55, 66], 0.82 + pf(x, y, 660) * 0.32);
    const p = pn(x, y, 16, 661);
    if (p > 0.68) c = mixRgb(c, [58, 128, 116], (p - 0.68) * 1.6);
    return ph(x, y, 662) > 0.98 ? shade(c, 1.4) : c;
  },

  /* ===== 緋の樹海 ===== */
  // 緋木: ねじれた暗い緋色の樹皮 (斜めの溝)
  redwood(x, y){
    const g = Math.sin((x + y * 0.5 + (pf(x, y, 670) - 0.5) * 24) * TAU * 4 / SHEET);
    let c = shade([112, 46, 50], 0.76 + 0.3 * (g * 0.5 + 0.5) + (ph(x, y, 671) - 0.5) * 0.08);
    if (g < -0.82) c = [42, 16, 22];
    if (g > 0.9) c = shade(c, 1.25);
    return pn(x, y, 32, 672) > 0.74 ? mixRgb(c, [60, 110, 96], 0.3) : c;  // 苔
  },
  // 緋葉: 重なる緋色の葉 (ボロノイ)・葉脈・ときどき金色の葉
  redleaf(x, y){
    const [d1, d2, id] = cellsAt(x, y, 8, 680);
    if (d2 - d1 < 0.9) return [62, 14, 24];
    if (ph(x, y, 681) > 0.97) return [255, 170, 140];
    const base = id > 0.86 ? [226, 138, 62] : id > 0.5 ? [206, 58, 72] : [168, 36, 58];
    return shade(base, 0.66 + (1 - Math.min(1, d1 / 6)) * 0.44 + (pf(x, y, 682) - 0.5) * 0.24);
  },
  // 灯り花: 暗い緋葉の地に、青白く光る釣り鐘の花が垂れる
  glowbell(x, y){
    const [dx, dy, id] = ntCell(x, y, 16, 690);
    if (id < 0.8){
      if (dy < -4.5 && dy > -8 && Math.abs(dx) < 0.8) return [96, 30, 44];            // 茎
      const hw = dy < -4.5 ? 0 : dy < 2.5 ? 2.2 + (dy + 4.5) * 0.36 : dy < 4 ? 5.4 : 0;   // 釣り鐘の半分の幅
      if (Math.abs(dx) < hw){
        if (dy > 2.5) return [150, 206, 255];                                           // 縁
        const k = 1 - Math.abs(dx) / hw;
        return mixRgb([110, 170, 236], [244, 252, 255], clamp(k * 0.9 + (dy + 4.5) * 0.04, 0, 1));
      }
      if (dy >= 4 && dy < 5.6 && Math.abs(dx) < 0.7) return [255, 255, 236];           // しべの光
    }
    return shade([84, 24, 38], 0.7 + pf(x, y, 691) * 0.4);
  },
  // 灰土: 灰色がかった茶の土。白い灰の粒・小石・まれに熾火
  ashsoil(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 700);
    if (id < 0.25 && d1 < 2.4) return d1 < 1 ? [176, 170, 162] : [124, 116, 108];
    const n = ph(x, y, 701);
    if (n > 0.993) return [240, 130, 70];
    if (n > 0.95) return [184, 178, 170];
    return shade([98, 86, 76], 0.76 + pf(x, y, 702) * 0.36);
  },

  /* ===== 工場 ===== */
  // 真鍮管: 横に走る管 (16px の筒の陰影)・32px ごとのつばと鋲・緑青
  pipe(x, y){
    const ly = y & 15, bx = x & 31, cyl = Math.sin((ly + 0.5) / 16 * Math.PI);
    if (ly === 0 || ly === 15) return [44, 30, 12];
    let c = mixRgb([96, 62, 22], [244, 206, 120], Math.pow(cyl, 0.9) * (ly < 8 ? 1 : 0.82));
    if (bx >= 28){
      c = shade(c, bx === 28 ? 0.6 : 1.16);
      if ((ly === 4 || ly === 11) && bx === 30) return [255, 236, 180];
    }
    if (ly === 4 && bx < 28) c = mixRgb(c, [255, 244, 210], 0.45);          // つや
    const p = pn(x, y, 16, 710);
    return p > 0.72 ? mixRgb(c, [78, 150, 122], (p - 0.72) * 1.8) : c;
  },
  // 歯車: 1 ブロックに 1 つの鋼の歯車 (歯・輻・軸の穴)。奥は暗い機械
  gear(x, y){
    const qx = x >> 5, qy = y >> 5, dx = (x & 31) - 15.5, dy = (y & 31) - 15.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const rot = hash2(qx, qy, 720) * 6.3, R = 11.2 + (Math.cos(a * 10 + rot) > 0.25 ? 3 : 0);
    if (r < 2.6) return [16, 18, 24];
    if (r < 4.8) return r < 3.4 ? [200, 210, 222] : [150, 160, 174];
    if (r < R){
      if (r > 6 && r < 9.2 && Math.cos(a * 5 + rot) < 0.1) return [26, 30, 38];       // 輻のすき間
      const lit = clamp(0.8 + (-dx - dy) / 40 + (1 - r / R) * 0.2, 0.5, 1.3);
      return shade(r > R - 1 ? [110, 120, 134] : [152, 162, 176], lit);
    }
    return shade([40, 44, 54], 0.75 + pf(x, y, 721) * 0.3);
  },
  // 鉄骨: 緑青の鋼の枠と X の筋交い・鋲・錆
  girder(x, y){
    const bx = x & 31, by = y & 31, frame = bx < 4 || bx > 27 || by < 4 || by > 27, diag = Math.abs(bx - by) < 2.6 || Math.abs(bx + by - 31) < 2.6;
    if (frame || diag){
      if ((bx === 1 || bx === 30) && (by % 8) === 4) return [196, 236, 222];             // 鋲
      let c = shade([74, 146, 132], 0.8 + pf(x, y, 730) * 0.28);
      if (bx === 0 || by === 0) c = shade(c, 1.3);
      if (bx === 31 || by === 31) c = shade(c, 0.55);
      const p = pn(x, y, 16, 731);
      return p > 0.7 ? mixRgb(c, [150, 82, 40], (p - 0.7) * 1.8) : c;
    }
    return shade([20, 38, 38], 0.75 + pf(x, y, 732) * 0.35);
  },
  // 煤: 黒い粉の渦・にぶい光の粒・まれに熾火
  soot(x, y){
    const n = ph(x, y, 740);
    if (n > 0.995) return [255, 120, 50];
    if (n > 0.975) return [96, 92, 104];
    const s = Math.sin((x * 2 + pf(x, y, 741) * 40) * TAU / SHEET);
    return shade([42, 38, 44], 0.72 + pf(x, y, 742) * 0.4 + s * 0.06);
  },
  // スラグ: 暗いガラス質の塊と、すき間で燃える熾火の橙
  slag(x, y){
    const [d1, d2, id] = cellsAt(x, y, 10, 750);
    const gap = d2 - d1;
    if (gap < 1) return [255, 196, 96];
    if (gap < 2.2) return mixRgb([255, 96, 30], [120, 34, 20], (gap - 1) / 1.2);
    const [h1] = cellsAt(x + 1.5, y + 1.5, 10, 750);
    let c = shade(mixRgb([86, 66, 64], [52, 40, 44], id), 0.7 + (1 - Math.min(1, d1 / 6)) * 0.3);
    if (h1 < 1.6) c = shade(c, 1.35);
    return c;
  },

  /* ===== 霧の沼と海 ===== */
  // 霧 (4 コマ): 青緑に光る重い霧の渦。明るい筋が流れ、光の粒が舞う
  fume(x, y, f){
    const b = pf(x, y, 760), w = Math.sin(TAU * (2 * x + 3 * y) / SHEET + (f || 0) * Math.PI / 2 + b * 5);
    let c = mixRgb([20, 64, 68], [92, 204, 182], clamp(b * 0.95 + w * 0.14, 0, 1));
    if (w > 0.9 && ph(x, y, 761) > 0.35) c = mixRgb(c, [214, 255, 242], 0.55);
    if (ph(x + (f || 0) * 8, y, 762) > 0.994) c = [236, 255, 250];
    return c;
  },
  // 汚泥: くすんだオリーブの泥・毒の泡・油の虹のにじみ
  sludge(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 770);
    if (id < 0.22 && d1 < 2.2) return d1 < 0.9 ? [214, 240, 140] : [130, 168, 70];   // 泡
    const oil = pn(x, y, 32, 771);
    let c = shade([82, 92, 56], 0.74 + pf(x, y, 772) * 0.36);
    if (oil > 0.66) c = mixRgb(c, [[150, 70, 170], [60, 150, 170], [170, 150, 60]][Math.floor(pf(x, y, 773) * 2.99)], (oil - 0.66) * 1.2);
    return c;
  },
  // 胞子茸: 黄緑に光る肉・暗い襞の筋・明るい胞子の点
  spore(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 780);
    if (id < 0.6 && d1 < 3) return d1 < 1.3 ? [250, 255, 214] : [208, 250, 120];
    if (Math.sin((x + pf(x, y, 781) * 14) * TAU * 8 / SHEET) > 0.86) return [70, 92, 30];
    return shade([150, 206, 64], 0.66 + pf(x, y, 782) * 0.44);
  },
  // 灰: 白っぽい灰のさざ波・黒い粒・白いかけら
  ash(x, y){
    const n = ph(x, y, 790);
    if (n > 0.97) return [236, 234, 228];
    if (n < 0.025) return [80, 76, 74];
    const rip = Math.sin(TAU * (2 * x + 6 * y) / SHEET + pf(x, y, 791) * 6) > 0.84;
    return shade([172, 166, 158], (rip ? 0.86 : 1) * (0.88 + pf(x, y, 792) * 0.16));
  },
  // 白亜: 切り石を積んだ白い石 (32 × 16px)・細い目地・風化と霧のしみ
  chalk(x, y){
    const [joint, v, lx, ly] = ntBrick(x, y, 32, 16, 800);
    if (joint) return [150, 146, 136];
    let c = shade(mixRgb([236, 232, 220], [204, 198, 184], v), 0.88 + pf(x, y, 801) * 0.16);
    if (lx === 0 || ly === 0) c = shade(c, 1.06);
    if (ly === 14 || lx === 30) c = shade(c, 0.9);
    const st = pn(x, y, 32, 802);
    if (st > 0.66) c = mixRgb(c, [96, 176, 160], (st - 0.66) * 0.9);         // 霧のしみ
    return ph(x, y, 803) > 0.985 ? shade(c, 0.8) : c;
  },

  /* ===== 地下の遺構 ===== */
  // 瓦礫: 煉瓦のかけら・灰色の石・砂ぼこり
  rubble(x, y){
    const [d1, d2, id] = cellsAt(x, y, 10, 810);
    if (d2 - d1 < 1.2) return shade([62, 56, 52], 0.8 + ph(x, y, 811) * 0.3);
    const pal = [[150, 84, 64], [132, 124, 118], [104, 98, 96], [166, 156, 140], [120, 66, 52]];
    const [h1] = cellsAt(x + 1.4, y + 1.4, 10, 810);
    const c = shade(pal[Math.floor(id * pal.length)], 0.74 + (1 - Math.min(1, d1 / 6)) * 0.3 + (pf(x, y, 812) - 0.5) * 0.1);
    return h1 < 1.4 ? shade(c, 1.25) : c;
  },
  // 灰岩: つめたい灰色の岩に、白い灰の筋
  ashstone(x, y){
    if (ntVein(x, y, 820) < 0.012) return [176, 178, 184];
    return stonePx(x, y, 821, [96, 100, 112]);
  },
  // 錆鉄: 赤茶の錆のうろこ・黒い穴・ところどころ鋼の地肌
  rust(x, y){
    const [d1, d2, id] = cellsAt(x, y, 8, 830);
    if (d2 - d1 < 0.9) return [66, 30, 16];
    if (id > 0.84) return shade([120, 124, 132], 0.8 + (1 - Math.min(1, d1 / 5)) * 0.3);   // 鋼の地肌
    if (ph(x, y, 831) > 0.975) return [36, 18, 12];
    return shade(mixRgb([196, 110, 52], [128, 56, 28], id), 0.76 + (1 - Math.min(1, d1 / 5)) * 0.3 + (pf(x, y, 832) - 0.5) * 0.16);
  },
  // 黒鉄鉱: 暗い岩に、黒くつやのある鉱石の塊と青い光の筋
  blackiron(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 840);
    if (id < 0.55 && d1 < 4.8){
      if (d1 < 1.1) return [190, 220, 255];
      if (Math.abs(d1 - 3) < 0.4) return [80, 130, 210];
      return shade([30, 32, 42], 1.25 - d1 * 0.06);
    }
    return stonePx(x, y, 841, [74, 76, 88]);
  },
  // 魔石: 暗い岩をマゼンタの光の筋が走り、結晶の面が脈打つ
  magistone(x, y){
    const v = ntVein(x, y, 850);
    if (v < 0.012) return [255, 214, 250];
    if (v < 0.03) return mixRgb([255, 90, 220], [150, 30, 140], (v - 0.012) / 0.018);
    const [d1, d2, id] = cellsAt(x, y, 16, 851);
    if (id < 0.4){
      if (d2 - d1 < 1) return [255, 170, 240];
      return shade([170, 40, 160], 0.7 + (1 - Math.min(1, d1 / 8)) * 0.5);
    }
    return stonePx(x, y, 852, [62, 50, 72]);
  },
  // 遺物: 灰岩の中に、古い真鍮の時計の文字盤と歯車が埋まる (64px ごとに 1 つ)
  relic(x, y){
    const qx = x >> 6, qy = y >> 6, cx = qx * 64 + 32, cy = qy * 64 + 32, dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (hash2(qx, qy, 860) < 0.75 && r < 17){
      if (r > 15) return [92, 62, 26];                                                 // 縁
      if (r > 13 && Math.cos(a * 12) > 0.5) return [250, 226, 150];                     // 目盛り
      const hand = (q, len) => r < len && Math.abs(Math.sin(a - q)) * r < 0.9 && Math.cos(a - q) > 0;
      if (hand(-1.1, 11) || hand(0.6, 8)) return [60, 36, 14];                         // 針
      if (r < 1.6) return [255, 240, 190];
      return shade([214, 172, 96], 0.86 + (1 - r / 15) * 0.22 + (pf(x, y, 861) - 0.5) * 0.12);
    }
    const [d1, , id] = cellsAt(x, y, 16, 862);                                         // 小さな歯車のかけら
    if (id < 0.25 && d1 < 3.4) return d1 < 1 ? [40, 30, 20] : shade([180, 140, 70], 0.9 + ph(x, y, 863) * 0.2);
    return stonePx(x, y, 864, [100, 96, 90]);
  },
  // 霧晶: 淡い青緑の結晶の面・白い稜線・内からの光
  mistcrystal(x, y){
    const [d1, d2, id] = cellsAt(x, y, 16, 870);
    if (d2 - d1 < 1) return [236, 255, 250];
    if (ph(x, y, 871) > 0.985) return [255, 255, 255];
    return shade([90, 196, 180], 0.66 + id * 0.56 + (1 - Math.min(1, d1 / 9)) * 0.22);
  },
  // 黒曜石: 紫がかった黒いガラス・貝殻状の割れ目の弧・青緑と紫のつやの筋
  obsidian(x, y){
    const [d1, d2] = cellsAt(x, y, 32, 880);
    if (Math.abs((d1 * 1.6) % 6 - 3) < 0.35 && d2 - d1 > 2) return [70, 56, 92];     // 割れ目の弧
    const s = pf(x, y, 881), sheen = Math.sin((x - y + s * 40) * TAU * 2 / SHEET);
    let c = shade([34, 26, 46], 0.8 + s * 0.4);
    if (sheen > 0.88) c = mixRgb(c, [120, 200, 220], (sheen - 0.88) * 3);
    if (sheen < -0.9) c = mixRgb(c, [170, 90, 220], (-0.9 - sheen) * 3);
    return ph(x, y, 882) > 0.99 ? [210, 190, 255] : c;
  },
  // 霧核: 白く脈打つ核。青緑の霧の渦が巻き、光の脈が走る
  mistcore(x, y){
    const v = Math.abs(pf(x, y, 890) - 0.5);
    if (v < 0.022) return [255, 255, 255];
    if (v < 0.05) return [200, 255, 240];
    const sw = Math.sin(TAU * (x + y) * 3 / SHEET + pf(x, y, 891) * 7);
    return mixRgb([110, 214, 196], [236, 255, 250], clamp(pf(x, y, 892) * 0.8 + sw * 0.2, 0, 1));
  },
});
