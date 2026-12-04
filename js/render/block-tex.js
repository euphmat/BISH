"use strict";
/* =========================================================
   render/block-tex.js - ブロックのテクスチャ

   前作は 8x8 のドット絵を1ブロックずつ貼っていたので、地面が「タイルの格子」に見えた。
   BISH では素材ごとに 128x128 の「つながる1枚絵 (シート)」を作り、各ブロックはその中の
   32x32 を位置 (セル座標 mod 4) で切り出して貼る。隣り合う同じ素材は模様が途切れずにつながる。
   - ノイズは 128 で周期的 (シートの端どうしもつながる)
   - 明るさ 4段 (空気からの距離) の版を前もって焼く (掘った跡には何も描かないので、奥の壁の版は無い)
   - 水は 4コマ (波が流れる)
   - 素材のシートは初めて画面に出たときに作る (起動を軽くする)
   - サイバーの星 (CYBER) では、どの素材もネオンの回路の板にする (cyberPx)
   ========================================================= */

const SHEET = 128, TILE = 32, TILES = SHEET / TILE;
const WATER_FRAMES = 4;

/* ---------- 周期的なノイズ ---------- */
// 値ノイズ (格子の間隔 sc px。sc は 128 の約数)
function pn(x, y, sc, s){
  const P = SHEET / sc, fx = x / sc, fy = y / sc, xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % P) + P) % P, x1 = (x0 + 1) % P, y0 = ((yi % P) + P) % P, y1 = (y0 + 1) % P;
  const a = hash2(x0, y0, s), b = hash2(x1, y0, s), c = hash2(x0, y1, s), d = hash2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const pf = (x, y, s) => pn(x, y, 32, s) * 0.5 + pn(x, y, 16, s + 1) * 0.3 + pn(x, y, 8, s + 2) * 0.2;
const ph = (x, y, s) => hash2(x & 127, y & 127, s);
// ボロノイ (粒・葉・斑点・結晶の面): [一番近い点までの距離, 二番目, 点の id(0〜1)]
function cellsAt(x, y, cs, s){
  const P = SHEET / cs, cx = Math.floor(x / cs), cy = Math.floor(y / cs);
  let d1 = 1e9, d2 = 1e9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++){
    const gx = cx + i, gy = cy + j, wx = ((gx % P) + P) % P, wy = ((gy % P) + P) % P;
    const fx = (gx + 0.15 + hash2(wx, wy, s) * 0.7) * cs, fy = (gy + 0.15 + hash2(wx, wy, s + 1) * 0.7) * cs;
    const d = Math.hypot(x + 0.5 - fx, y + 0.5 - fy);
    if (d < d1){ d2 = d1; d1 = d; id = hash2(wx, wy, s + 2); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
}
const TAU = Math.PI * 2;

/* ---------- 素材ごとの模様 (x, y: シート座標 0〜127、f: 水のコマ) → [r, g, b] ---------- */
function stonePx(x, y, s, base){
  if (Math.abs(pf(x, y, s + 5) - 0.5) < 0.011) return shade(base, 0.62);   // ひび
  const n = ph(x, y, s);
  if (n > 0.965) return shade(base, 1.32);
  return shade(base, 0.8 + pf(x, y, s) * 0.34 + (n - 0.5) * 0.06);
}
function grassPx(x, y){
  const seg = Math.floor((y + ph(x, 0, 101) * 8) / 6);
  if (ph(x, seg, 102) > 0.8 && (y + Math.floor(ph(x, 0, 101) * 8)) % 6 < 4) return shade([140, 206, 92], 0.9 + ph(x, y, 104) * 0.2);
  if (ph(x, y, 103) < 0.035) return [44, 98, 34];
  return shade([84, 158, 56], 0.78 + pf(x, y, 100) * 0.38);
}
const FLOWER_COLS = [[255, 138, 184], [255, 250, 250], [255, 214, 80], [190, 140, 255], [255, 160, 90]];
const TEX_PIXEL = {
  cloud(x, y){
    const b = pf(x, y, 10);
    if (pn(x, y, 16, 11) > 0.64) return [255, 255, 255];
    return mixRgb([238, 245, 252], [196, 212, 234], clamp((0.5 - b) * 2.2, 0, 1));
  },
  leaves(x, y){
    const [d1, d2] = cellsAt(x, y, 8, 120);
    if (d2 - d1 < 0.9) return [24, 78, 34];                                    // 葉と葉のすき間
    if (ph(x, y, 121) > 0.965) return [150, 220, 120];
    return shade([50, 138, 62], 0.68 + (1 - Math.min(1, d1 / 6)) * 0.42 + (pf(x, y, 122) - 0.5) * 0.25);
  },
  fruit(x, y){
    const [d1, , id] = cellsAt(x, y, 32, 130);
    if (id < 0.75 && d1 < 6.2){
      const [c1] = cellsAt(x + 2, y + 2, 32, 130);                             // 左上にハイライト
      if (c1 < 2.2) return [255, 190, 190];
      return shade([218, 48, 56], 1.05 - d1 / 14);
    }
    if (id < 0.75 && d1 < 7.4) return [120, 20, 28];
    return TEX_PIXEL.leaves(x, y);
  },
  wood(x, y){
    const g = Math.sin((x + (pf(x, y, 141) - 0.5) * 20) * TAU * 6 / SHEET);
    const [d1, , id] = cellsAt(x, y, 32, 142);
    if (id < 0.45 && d1 < 2.2) return [86, 52, 22];                            // 節
    let c = shade([170, 112, 58], 0.78 + 0.24 * (g * 0.5 + 0.5) + (ph(x, y, 143) - 0.5) * 0.06);
    if (id < 0.45 && d1 < 3.8) c = shade(c, 0.76);
    if (g < -0.86) c = shade(c, 0.66);                                          // 樹皮の溝
    return c;
  },
  grass: grassPx,
  flower(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 110);
    if (id < 0.6 && d1 < 3.2){
      if (d1 < 1.1) return [255, 196, 60];
      const col = FLOWER_COLS[Math.floor(id / 0.6 * FLOWER_COLS.length)];
      return shade(col, 1.05 - d1 * 0.08);
    }
    return grassPx(x, y);
  },
  humus(x, y){
    const n = ph(x, y, 150);
    if (n > 0.95) return n > 0.975 ? [196, 150, 60] : [168, 98, 44];             // 落ち葉
    if (Math.abs(pn(x, y, 16, 151) - 0.5) < 0.016) return [110, 80, 50];          // 小枝
    return shade([74, 50, 35], 0.78 + pf(x, y, 152) * 0.34);
  },
  water(x, y, f){
    const b = pf(x, y, 160);
    const w = Math.sin(TAU * (4 * x + 2 * y) / SHEET + f * Math.PI / 2 + b * 3);
    if (w > 0.93 && ph(x, y, 161) > 0.25) return [176, 222, 255];
    const c = shade([52, 134, 224], 0.84 + b * 0.26);
    return w < -0.93 ? shade(c, 0.84) : c;
  },
  sand(x, y){
    const n = ph(x, y, 170);
    if (n > 0.955) return [246, 234, 184];
    if (n < 0.03) return [168, 138, 80];
    const rip = Math.sin(TAU * (3 * x + 5 * y) / SHEET + pf(x, y, 171) * 6) > 0.86;
    return shade([222, 196, 126], (rip ? 0.88 : 1) * (0.92 + pf(x, y, 172) * 0.14));
  },
  coral(x, y){
    const [d1, d2] = cellsAt(x, y, 8, 180);
    if (d1 < 1.4) return [255, 206, 186];                                        // ポリプ
    if (d1 < 2.5) return [250, 140, 126];
    if (d2 - d1 < 1) return [140, 46, 58];
    return shade([234, 102, 98], 0.8 + pf(x, y, 181) * 0.3);
  },
  mud(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 191);
    if (id < 0.18 && d1 < 1.6) return [136, 120, 94];                            // 泡
    if (pn(x, y, 32, 190) > 0.64){                                               // 水たまり
      return ph(x, y, 192) > 0.92 ? [158, 148, 128] : shade([66, 54, 42], 0.9 + pf(x, y, 193) * 0.2);
    }
    return shade([92, 74, 55], 0.8 + pf(x, y, 194) * 0.32);
  },
  mushroom(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 200);
    if (id < 0.7 && d1 < 3.2) return d1 < 1.4 ? [240, 255, 252] : [196, 255, 244];
    if (id < 0.7 && d1 < 4.2) return [110, 226, 214];
    if (ph(x, y, 201) > 0.985) return [255, 255, 255];
    return shade([40, 178, 168], 0.78 + pf(x, y, 202) * 0.4);
  },
  snow(x, y){
    if (ph(x, y, 210) > 0.985) return [255, 255, 255];
    return mixRgb([238, 245, 252], [192, 210, 236], clamp((0.48 - pf(x, y, 211)) * 2.4, 0, 1));
  },
  ice(x, y){
    if (Math.abs(pf(x, y, 221) - 0.5) < 0.01) return [96, 160, 196];             // ひび
    if (((x - y + 512 + Math.floor(pn(x, y, 32, 222) * 12)) % 32) < 2) return [226, 246, 255];   // 光の筋
    return shade([150, 212, 238], 0.88 + pf(x, y, 220) * 0.2);
  },
  soil(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 231);
    if (id < 0.3 && d1 < 2.6) return d1 < 1 ? [196, 186, 172] : shade([150, 138, 124], 0.85 + ph(x, y, 232) * 0.25);   // 小石
    if (Math.abs(pn(x, y, 16, 233) - 0.5) < 0.014) return [146, 100, 60];       // 細い根
    if (ph(x, y, 234) < 0.05) return [78, 48, 26];
    return shade([122, 78, 46], 0.78 + pf(x, y, 230) * 0.34);
  },
  clay(x, y){
    if (ph(x, y, 241) > 0.955) return [218, 146, 116];
    const band = Math.sin(TAU * 6 * y / SHEET + pf(x, y, 242) * 3);
    return shade([184, 100, 72], (0.9 + 0.12 * band) * (0.92 + pf(x, y, 240) * 0.14));
  },
  gravel(x, y){
    const [d1, d2, id] = cellsAt(x, y, 8, 250);
    if (d2 - d1 < 1.1) return [64, 58, 54];
    const pal = [[150, 144, 138], [124, 116, 108], [176, 164, 142], [110, 104, 100], [162, 150, 132]];
    const c = shade(pal[Math.floor(id * pal.length)], 0.82 + (1 - Math.min(1, d1 / 5)) * 0.3);
    const [h1] = cellsAt(x + 1.5, y + 1.5, 8, 250);
    return h1 < 1.2 ? shade(c, 1.3) : c;
  },
  stone: (x, y) => stonePx(x, y, 260, [136, 140, 148]),
  moss(x, y){
    const m = pf(x, y, 270);
    if (m > 0.47) return m < 0.5 ? [62, 96, 46] : shade([92, 148, 64], 0.8 + (m - 0.5) * 1.2 + (ph(x, y, 271) - 0.5) * 0.2);
    return stonePx(x, y, 272, [124, 130, 128]);
  },
  coal(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 280);
    if (id < 0.62 && d1 < 4.8) return ph(x, y, 281) > 0.93 ? [150, 150, 172] : shade([26, 24, 30], 0.9 + d1 * 0.04);
    return stonePx(x, y, 282, [70, 68, 76]);
  },
  copper(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 290);
    if (id < 0.55 && d1 < 4.4){
      if (d1 < 1.3) return [255, 200, 156];
      if (d1 < 3.6) return shade([214, 128, 72], 1.08 - d1 * 0.06);
      return [118, 66, 38];
    }
    return stonePx(x, y, 291, [128, 132, 138]);
  },
  iron(x, y){
    const [d1, , id] = cellsAt(x, y, 16, 300);
    if (id < 0.5 && d1 < 4.6){
      if (d1 < 1.3) return [238, 214, 200];
      return ph(x, y, 301) > 0.5 ? shade([196, 160, 140], 1.05 - d1 * 0.05) : shade([166, 116, 92], 1.05 - d1 * 0.05);
    }
    return stonePx(x, y, 302, [112, 112, 120]);
  },
  fossil(x, y){
    // 64x64 ごとにアンモナイトがひとつ入るかもしれない
    const qx = x >> 6, qy = y >> 6, cx = qx * 64 + 32, cy = qy * 64 + 32, r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (hash2(qx, qy, 310) < 0.6 && r < 15){
      const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
      if (r > 13.2) return [120, 106, 80];
      const sp = (r + (a + Math.PI) / TAU * 3.4) % 3.4;                            // 渦巻き
      if (sp < 0.9) return [140, 126, 98];
      if (Math.sin(a * 16) > 0.75 && r > 4) return [214, 204, 178];
      return shade([240, 230, 204], 0.9 + (1 - r / 15) * 0.15);
    }
    return shade([196, 186, 160], 0.84 + pf(x, y, 311) * 0.26 + (ph(x, y, 312) - 0.5) * 0.06);
  },
  crystal(x, y){
    const [d1, d2, id] = cellsAt(x, y, 16, 320);
    if (d2 - d1 < 1) return [236, 226, 255];                                    // 稜線
    if (ph(x, y, 321) > 0.985) return [255, 255, 255];
    return shade([124, 90, 206], 0.66 + id * 0.6 + (1 - Math.min(1, d1 / 9)) * 0.2);
  },
  bedrock(x, y){
    if (ph(x, y, 331) > 0.985) return [182, 152, 250];
    return stonePx(x, y, 330, [74, 68, 90]);
  },
  core(x, y){
    const v = Math.abs(pf(x, y, 340) - 0.5);
    if (v < 0.025) return [255, 255, 236];                                       // 光の脈
    if (v < 0.05) return [255, 236, 170];
    return shade([250, 196, 88], 0.82 + pf(x, y, 341) * 0.34);
  },
};

/* ---------- サイバーの星 (CYBER。data/planet.js) のブロック: ネオンの回路の板 ----------
   ユーザーの指示「次はサイバーパンクな感じで、デザイン性を」。どの素材も同じ作り (素材の見分けは色と、もとの模様の陰影):
   - 板の地 = 素材のもとの模様 (TEX_PIXEL) の明るさを、暗い板の色 (cyD) の濃淡にして残す
   - ブロックの継ぎ目 (32px ごと): 左上に光の線・右下に影 (板を並べた見た目)
   - 回路 = 8px の格子の点を、素材ごとの乱数でつなぐ線 (光る線と消えている線)・行き止まりはビアの輪・まわりにうっすら光
   - ブロックの 3 割ほどに IC チップ (黒い板に足)
   - 水 (データの海) は回路の代わりに、流れ落ちるデータの粒 (4 コマで 32px 動く = つながってくり返す)
   周期は 128 (シートの端がつながる) */
function cyberPx(m){
  const M = MATS[m], src = TEX_PIXEL[M.key], N = M.cyN, B = M.cyD, s = 500 + m * 37;
  const hEdge = (cx, cy) => hash2(cx & 15, cy & 15, s) < 0.34;       // (cx, cy) → (cx + 1, cy) の線
  const vEdge = (cx, cy) => hash2(cx & 15, cy & 15, s + 1) < 0.34;   // (cx, cy) → (cx, cy + 1) の線
  const lit = (cx, cy, k) => hash2(cx & 15, cy & 15, s + 2 + k) < 0.55;   // その線が光っているか
  // (x, y) が回路の線の上なら明るさ (0〜1)、そうでなければ -1
  function trace(x, y){
    x &= 127; y &= 127;
    const cx = x >> 3, cy = y >> 3, lx = x & 7, ly = y & 7;
    if (ly === 3){
      if (lx >= 3 && hEdge(cx, cy)) return lit(cx, cy, 0) ? 1 : 0.32;
      if (lx <= 3 && hEdge(cx - 1, cy)) return lit(cx - 1, cy, 0) ? 1 : 0.32;
    }
    if (lx === 3){
      if (ly >= 3 && vEdge(cx, cy)) return lit(cx, cy, 1) ? 1 : 0.32;
      if (ly <= 3 && vEdge(cx, cy - 1)) return lit(cx, cy - 1, 1) ? 1 : 0.32;
    }
    return -1;
  }
  // 点の線の数 (行き止まり = 1 はビアの輪にする)
  const degree = (cx, cy) => hEdge(cx, cy) + hEdge(cx - 1, cy) + vEdge(cx, cy) + vEdge(cx, cy - 1);
  const water = M.key === "water";
  return (x, y, f) => {
    const o = src(x, y, f), L = (o[0] * 0.3 + o[1] * 0.55 + o[2] * 0.15) / 255;
    let c = shade(B, 0.62 + L * 0.95);
    if (water){
      // データの海: もとの波の明るさをネオンの濃淡に・流れ落ちるデータの粒
      c = mixRgb(B, N, clamp(L * 0.55 - 0.08, 0, 0.45));
      const col = x >> 1;
      if (hash2(col & 63, 0, s + 9) > 0.72 && ((y - f * 8 + Math.floor(hash2(col & 63, 1, s + 9) * 32)) & 31) < 4) c = mixRgb(c, [230, 255, 255], 0.75);
      return c;
    }
    const bx = x & 31, by = y & 31;
    // IC チップ (ブロックの真ん中に。3 割ほど)
    if (hash2(x >> 5, y >> 5, s + 5) < 0.3 && bx >= 9 && bx <= 22 && by >= 10 && by <= 21){
      if ((by === 10 || by === 21) && (bx & 1)) return shade(N, 0.75);           // 足
      if (bx === 9 || bx === 22 || by === 11 || by === 20) return shade(B, 0.5);
      if (bx === 10 && by === 12) return N;                                       // 1 番ピンの印
      return shade(B, 0.28 + L * 0.12);
    }
    const t = trace(x, y);
    if (t >= 0) return mixRgb(c, N, 0.35 + 0.65 * t);
    // ビア (行き止まりの点の輪)
    const lx = x & 7, ly = y & 7, cx = x >> 3, cy = y >> 3, dx = lx - 3, dy = ly - 3, r2 = dx * dx + dy * dy;
    if (r2 <= 5 && degree(cx, cy) === 1) return r2 <= 1 ? shade(B, 0.3) : mixRgb(c, N, 0.8);
    // 線のまわりの光
    if (trace(x + 1, y) > 0.5 || trace(x - 1, y) > 0.5 || trace(x, y + 1) > 0.5 || trace(x, y - 1) > 0.5) c = mixRgb(c, N, 0.16);
    // 板の継ぎ目 (左上は光・右下は影)
    if (bx === 31 || by === 31) return shade(c, 0.42);
    if (bx === 0 || by === 0) return mixRgb(c, N, 0.22);
    return c;
  };
}

/* ---------- シートを焼く ---------- */
const newCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; };
function bakeSheet(fn, f){
  const c = newCanvas(SHEET), g = c.getContext("2d"), img = g.createImageData(SHEET, SHEET), px = img.data;
  for (let y = 0; y < SHEET; y++) for (let x = 0; x < SHEET; x++){
    const col = fn(x, y, f), o = (y * SHEET + x) * 4;
    px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
// 元の絵を k 倍の明るさにした版
function dimmed(src, k){
  const c = newCanvas(SHEET), g = c.getContext("2d");
  g.drawImage(src, 0, 0);
  g.fillStyle = `rgba(0,0,0,${(1 - k).toFixed(3)})`; g.fillRect(0, 0, SHEET, SHEET);
  return c;
}
// texSheet(m) → { lv: [明るさ 0〜3 の版] }。水は { frames: [ {lv} × 4 ] }
const texCache = [];
const texStats = { mats: 0, sheets: 0, bytes: 0, bakeMs: 0 };   // 開発者表示用 (焼いた枚数・メモリ・時間)
function texSheet(m){
  let t = texCache[m];
  if (t) return t;
  const t0 = performance.now();
  const fn = CYBER ? cyberPx(m) : TEX_PIXEL[MATS[m].key];
  const make = f => { const base = bakeSheet(fn, f); return { lv: LIGHT_K.map((k, i) => i ? dimmed(base, k) : base) }; };
  t = MATS[m].key === "water" ? { frames: Array.from({ length: WATER_FRAMES }, (_, f) => make(f)) } : make(0);
  texCache[m] = t;
  const n = (t.frames ? t.frames.length : 1) * LIGHT_K.length;
  texStats.mats++; texStats.sheets += n; texStats.bytes += n * SHEET * SHEET * 4; texStats.bakeMs += performance.now() - t0;
  return t;
}

// ひび (3段階、透明の上に暗い線)。32x32 で、段階が進むほど線が増えて長くなる
const crackTex = [2, 3, 5].map((lines, stage) => {
  const c = newCanvas(TILE), g = c.getContext("2d");
  g.strokeStyle = "rgba(16,10,6,.8)"; g.lineWidth = 1.4; g.lineCap = "round";
  for (let l = 0; l < lines; l++){
    let x = 13 + hash2(l, stage, 900) * 6, y = 13 + hash2(l, stage, 901) * 6;
    const a0 = hash2(l, stage, 902) * TAU;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 3 + stage * 2; s++){
      const a = a0 + (hash2(l, s, 903 + stage) - 0.5) * 1.4;
      x = clamp(x + Math.cos(a) * 3, 0, TILE); y = clamp(y + Math.sin(a) * 3, 0, TILE);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
});

// 光る素材の光 (色ごとに前計算)
const glowSprCache = {};
function glowSpr(rgb){
  let c = glowSprCache[rgb];
  if (c) return c;
  c = newCanvas(64); const g = c.getContext("2d");
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, `rgba(${rgb},.55)`); rg.addColorStop(0.4, `rgba(${rgb},.18)`); rg.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return (glowSprCache[rgb] = c);
}
