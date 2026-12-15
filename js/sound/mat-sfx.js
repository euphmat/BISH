"use strict";
/* =========================================================
   sound/mat-sfx.js - 素材の音 (はじまりの星 29 種・ネオンの星 30 種)。素材ごとに3つの音を作る (いまの星の素材だけ登録する)
     hit/<キー>   削る音: 武器が1回当たるたびに鳴る短い音 (4コマ)
     brk/<キー>   壊す音: ブロックが壊れたとき (3コマ)
     grind/<キー> 擦り続ける音: ドリルが押し当たっている間のループ (0.8秒)

   音色は MAT_SFX の「層」の組み合わせで決める。値はどれも「壊す音」の基準で、削る音は短く・軽くして使う。
     tick:    硬い物の鋭い「カチッ」(大きさ)。tickF = その高さ
     crunch:  [中心 Hz, Q, "lp"|"bp"|"hp", 減衰秒]  砕ける雑音 (素材の手ざわりの中心)
     thump:   [Hz, 減衰秒, 大きさ]   重さの「ドスッ」
     modes:   [基音 Hz, [倍率...], 減衰秒, 大きさ]   響き (木・石・金属・ガラス)。鳴る物はト長調の音に合わせる
     grains:  [下 Hz, 上 Hz, 数, 1粒の秒, 大きさ, "noise"|"tone"]  こぼれる破片。fall = 破片が落ち切る秒
     rustle:  [下 Hz, 上 Hz, 数, 大きさ]   葉・草のざわめき
     bubbles: [下 Hz, 上 Hz, 数, 大きさ]   泡
     squish:  [Hz, 大きさ]   水気の「グチュ」
     puff:    [Hz, 大きさ, 秒]   ふわっとした空気 (雲・雪・胞子)
     sparkle: [下, 上 (G4 からの半音), 数, 大きさ]   きらめき (ト長調の5音)
     extra:   (out, rnd, 壊す?) => {}   その素材だけの音
     grind:   { f, q, type, am: 刃のガタつき Hz, amD, rough, rh, brown, low: [Hz, 大きさ], screech: [Hz, Q, 大きさ],
                crackle: [下, 上, 数, 大きさ, 種類], bub: [下, 上, 数, 大きさ], extra }
     vol: 全体の大きさ / bvol: 壊す音だけの大きさ / len: 壊す音の長さ / jit: 鳴らすたびの音程の揺れ (鳴る物は小さく)
   素材を足したら、ここにも足す (tools/check.js が抜けを見つける)
   ========================================================= */

const MAT_SFX = {
  /* ---------- 空と森 ---------- */
  cloud: { vol: 0.75, puff: [700, 1, 0.6], sparkle: [24, 43, 4, 0.22],
    grind: { f: 900, type: "lp", q: 0.6, am: 9, amD: 0.3, rough: 0.35, rh: 8, brown: 0.3 } },
  leaves: { vol: 0.9, rustle: [1800, 7000, 140, 0.9], crunch: [3200, 0.8, "bp", 0.012],
    grind: { f: 3400, q: 0.7, am: 30, amD: 0.3, rough: 0.7, rh: 40, crackle: [2000, 7500, 120, 0.9] } },
  fruit: { squish: [650, 1], bubbles: [380, 1100, 10, 0.7], thump: [140, 0.05, 0.5], crunch: [1400, 1.2, "bp", 0.02],
    extra: (o, rnd, B) => dspTone(o, rnd, { t: 0.004, len: 0.25, f: [NOTE(-5), NOTE(-17)], glide: 0.03, a: 0.002, d: B ? 0.06 : 0.025, amp: B ? 0.6 : 0.3 }),
    grind: { f: 800, q: 1.4, am: 24, amD: 0.6, rough: 0.6, bub: [300, 1000, 28, 0.8] } },
  wood: { tick: 0.5, tickF: 2500, crunch: [1900, 1.1, "bp", 0.016], modes: [NOTE(-5), [1, 2.17, 3.6, 5.1], 0.05, 0.9],
    grains: [1500, 4500, 28, 0.006, 0.5, "noise"], thump: [130, 0.05, 0.5], fall: 0.3,
    grind: { f: 1500, q: 1.1, am: 46, amD: 0.75, rough: 0.4, low: [400, 0.35], crackle: [1500, 5000, 40, 0.6] } },
  grass: { rustle: [1300, 5200, 90, 0.8], crunch: [2400, 1.2, "bp", 0.01], thump: [110, 0.04, 0.3],
    extra: (o, rnd, B) => { if (B) for (let k = 0; k < 4; k++) dspGrains(o, rnd, { t: 0.03 + k * 0.045, len: 0.025, n: 8, f: [1800, 5000], g: 0.003, amp: 0.7, fall: 0 }); },
    grind: { f: 2600, q: 0.8, am: 34, amD: 0.4, rough: 0.6, crackle: [1300, 6000, 90, 0.8] } },
  flower: { vol: 0.85, rustle: [2000, 6500, 60, 0.6], puff: [1200, 0.3, 0.3], sparkle: [19, 36, 5, 0.35],
    grind: { f: 3000, q: 0.8, am: 30, amD: 0.4, rough: 0.6, crackle: [2000, 7000, 70, 0.6] } },
  humus: { crunch: [650, 0.8, "lp", 0.03], grains: [250, 1100, 30, 0.007, 0.6, "noise"], rustle: [1500, 4500, 30, 0.3], thump: [90, 0.06, 0.6],
    grind: { f: 700, type: "lp", q: 0.7, am: 30, amD: 0.5, rough: 0.6, brown: 0.4, crackle: [400, 2500, 50, 0.5] } },

  /* ---------- 水辺 ---------- */
  water: { bubbles: [500, 1800, 16, 0.9], crunch: [2200, 0.7, "hp", 0.05], thump: [160, 0.04, 0.4],
    extra: (o, rnd, B) => { if (B) dspNoise(o, rnd, { t: 0.06, len: 0.3, type: "bp", f: [1300, 500], q: 0.8, a: 0.01, d: 0.06, amp: 0.5 }); },
    grind: { f: 1400, type: "lp", q: 0.7, am: 7, amD: 0.4, rough: 0.5, rh: 10, bub: [400, 1600, 60, 1] } },
  sand: { grains: [2500, 9500, 220, 0.0025, 0.6, "noise"], crunch: [4200, 0.7, "hp", 0.02], thump: [100, 0.04, 0.3], fall: 0.6,
    grind: { f: 5200, q: 0.6, am: 50, amD: 0.3, rough: 0.5, rh: 60, crackle: [3000, 10000, 300, 0.5] } },
  coral: { tick: 0.4, crunch: [3000, 1.3, "bp", 0.012], modes: [NOTE(19), [1, 1.83, 2.9], 0.03, 0.6],
    grains: [2000, 7000, 40, 0.004, 0.6, "tone"], bubbles: [700, 1800, 6, 0.4],
    grind: { f: 2800, q: 1.2, am: 40, amD: 0.5, rough: 0.6, crackle: [2000, 7000, 90, 0.7, "tone"], bub: [600, 1600, 10, 0.4] } },
  mud: { squish: [420, 1], bubbles: [150, 450, 14, 0.9], crunch: [500, 0.8, "lp", 0.04], thump: [80, 0.07, 0.6],
    extra: (o, rnd, B) => dspTone(o, rnd, { t: 0.01, len: 0.3, f: [NOTE(-17), NOTE(-29)], glide: 0.04, a: 0.004, d: B ? 0.08 : 0.03, amp: B ? 0.5 : 0.25 }),
    grind: { f: 450, type: "lp", q: 1.2, am: 16, amD: 0.7, rough: 0.6, brown: 0.5, bub: [140, 420, 30, 1] } },
  mushroom: { squish: [700, 0.5], puff: [900, 0.5, 0.4], sparkle: [24, 40, 6, 0.4],
    // 「ポヨン」: D4 から G4 へ、ゆれながら跳ねる
    extra: (o, rnd, B) => dspTone(o, rnd, { t: 0.005, len: 0.4, f: [NOTE(-5), NOTE(0)], glide: 0.03, a: 0.004, d: B ? 0.09 : 0.035, amp: B ? 0.55 : 0.35, vib: [11, 0.04] }),
    grind: { f: 900, q: 2.5, am: 12, amD: 0.6, rough: 0.5, screech: [NOTE(7), 14, 0.35] } },

  /* ---------- 雪山 ---------- */
  snow: { vol: 0.9, grains: [2000, 6500, 70, 0.0035, 0.7, "noise"], crunch: [3400, 1, "bp", 0.02], puff: [1600, 0.5, 0.35],
    grind: { f: 3200, q: 0.9, am: 26, amD: 0.5, rough: 0.8, rh: 30, crackle: [1800, 6000, 140, 0.7] } },
  ice: { jit: 0.015, tick: 1, tickF: 4500, crunch: [5000, 0.8, "hp", 0.012], modes: [NOTE(33), [1, 2.32, 4.25, 6.63], 0.12, 0.55],
    grains: [3000, 10000, 30, 0.03, 0.4, "tone"], thump: [120, 0.04, 0.3], fall: 0.5,
    grind: { f: 4200, q: 1, am: 44, amD: 0.4, rough: 0.6, screech: [NOTE(31), 18, 0.25], crackle: [3000, 9000, 60, 0.6, "tone"] } },

  /* ---------- 大地 ---------- */
  soil: { crunch: [1100, 0.8, "lp", 0.03], grains: [300, 1600, 40, 0.006, 0.7, "noise"], thump: [105, 0.06, 0.7],
    grind: { f: 1300, type: "lp", q: 0.8, am: 32, amD: 0.55, rough: 0.6, brown: 0.3, crackle: [500, 2500, 70, 0.6] } },
  clay: { crunch: [720, 0.9, "lp", 0.035], squish: [380, 0.35], thump: [88, 0.08, 0.85], grains: [250, 900, 10, 0.009, 0.5, "noise"],
    grind: { f: 800, type: "lp", q: 1, am: 20, amD: 0.4, rough: 0.4, brown: 0.4 } },
  gravel: { tick: 0.4, grains: [1400, 5200, 90, 0.008, 0.8, "tone"], crunch: [2600, 0.9, "bp", 0.015], thump: [110, 0.05, 0.45], fall: 0.5,
    grind: { f: 2300, q: 0.9, am: 38, amD: 0.5, rough: 0.7, crackle: [1400, 5000, 110, 0.9, "tone"] } },
  stone: { tick: 0.9, crunch: [2300, 1, "bp", 0.018], modes: [480, [1, 2.71, 5.15, 8.1], 0.03, 0.55],
    grains: [800, 3500, 45, 0.006, 0.6, "tone"], thump: [115, 0.07, 0.8],
    grind: { f: 2500, q: 1.2, am: 62, amD: 0.6, rough: 0.6, low: [500, 0.4], screech: [5200, 3, 0.25], crackle: [2000, 6000, 80, 0.6] } },
  moss: { tick: 0.4, crunch: [1500, 0.9, "bp", 0.02], modes: [420, [1, 2.6, 5], 0.02, 0.35], grains: [600, 2600, 30, 0.006, 0.5, "noise"],
    thump: [105, 0.07, 0.7], rustle: [1500, 4000, 25, 0.25],
    grind: { f: 1700, q: 1, am: 50, amD: 0.5, rough: 0.6, low: [450, 0.4], crackle: [1000, 4000, 50, 0.5] } },

  /* ---------- 地底 ---------- */
  coal: { tick: 0.6, crunch: [1700, 1, "bp", 0.016], grains: [900, 3600, 110, 0.005, 0.7, "noise"], modes: [380, [1, 2.4, 4.6], 0.015, 0.3],
    thump: [100, 0.05, 0.6], fall: 0.45,
    grind: { f: 1800, q: 1, am: 55, amD: 0.55, rough: 0.7, low: [450, 0.35], crackle: [900, 3600, 150, 0.8] } },
  copper: { jit: 0.02, bvol: 1.05, tick: 0.8, crunch: [2400, 1, "bp", 0.016], modes: [NOTE(19), [1, 2.756, 5.404], 0.14, 0.6],
    grains: [1500, 5000, 30, 0.006, 0.5, "tone"], thump: [120, 0.06, 0.6],
    grind: { f: 2600, q: 1.2, am: 60, amD: 0.55, rough: 0.6, low: [500, 0.35], screech: [NOTE(31), 22, 0.45], crackle: [1500, 5000, 70, 0.6] } },
  iron: { jit: 0.02, bvol: 1.05, tick: 0.9, crunch: [2000, 1.1, "bp", 0.018], modes: [NOTE(12), [1, 2.756, 5.404, 8.933], 0.2, 0.65],
    thump: [100, 0.08, 0.8], grains: [1200, 4200, 30, 0.007, 0.5, "tone"],
    grind: { f: 2200, q: 1.2, am: 58, amD: 0.6, rough: 0.6, low: [450, 0.4], screech: [NOTE(28), 20, 0.45], crackle: [1200, 4500, 70, 0.6] } },
  fossil: { tick: 0.7, crunch: [2800, 1.4, "bp", 0.01], modes: [NOTE(14), [1, 2.1, 3.3], 0.025, 0.5],
    grains: [1500, 5000, 35, 0.005, 0.6, "tone"], sparkle: [24, 36, 4, 0.3],
    grind: { f: 2700, q: 1.4, am: 48, amD: 0.5, rough: 0.6, crackle: [1500, 5000, 80, 0.7, "tone"] } },
  crystal: { vol: 0.85, jit: 0.01, bvol: 1.1, len: 1.4, tick: 0.8, tickF: 5000, crunch: [6000, 0.7, "hp", 0.01], modes: [NOTE(28), [1, 2.32, 4.25, 6.63], 0.35, 0.8],
    grains: [0, 0, 40, 0.04, 0.5, "tone", [26, 50]], sparkle: [31, 48, 10, 0.4], fall: 0.7,
    // 割れたあとに残る G のコード (G6 B6 D7)
    extra: (o, rnd, B) => { if (B) [24, 28, 31].forEach((n, i) => sfxBell(o, rnd, 0.03 + i * MUS_32, n, 0.4, 0.22, 0.8)); },
    grind: { f: 5000, q: 1.2, am: 40, amD: 0.4, rough: 0.5, screech: [NOTE(31), 30, 0.5], crackle: [3000, 10000, 40, 0.5, "tone"],
      extra: (o, rnd, len) => dspNoise(o, rnd, { len, type: "bp", f: [NOTE(36)], q: 30, amp: 0.3, rough: [5, 0.8], f2: true }) } },
  bedrock: { bvol: 1.15, len: 1.3, tick: 0.7, crunch: [1400, 0.9, "bp", 0.022], modes: [230, [1, 2.65, 4.9], 0.025, 0.5],
    thump: [62, 0.16, 1], grains: [500, 2400, 60, 0.008, 0.6, "tone"], fall: 0.6,
    extra: (o, rnd, B) => { if (B) dspNoise(o, rnd, { len: 1.1, type: "lp", f: [300, 90], q: 0.7, a: 0.01, d: 0.3, amp: 0.7, brown: 0.7 }); },
    grind: { f: 1100, q: 0.9, am: 28, amD: 0.65, rough: 0.6, brown: 0.3, low: [260, 0.7], crackle: [600, 2600, 60, 0.6] } },
  core: { jit: 0, bvol: 1.3, len: 2.4, tick: 0.5, crunch: [2500, 0.8, "bp", 0.02], thump: [NOTE(-36), 0.25, 1], sparkle: [24, 48, 20, 0.5],
    extra: (o, rnd, B) => {
      if (!B){ [12, 16, 19].forEach(n => sfxBell(o, rnd, 0.005, n, 0.1, 0.25, 0.9)); return; }
      // 星核が割れる: 低い響き → 上がっていく G の和音 → 長く残る光の和音
      sfxWhoosh(o, rnd, 0, 0.9, 300, 6000, 0.4, 0.8);
      [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => sfxBell(o, rnd, 0.04 + i * MUS_32, n, 0.5, 0.35, 1.3));
      [-12, -5, 0, 4].forEach(n => dspTone(o, rnd, { t: 0.1, len: 2.2, f: [NOTE(n)], wave: "tri", a: 0.15, hold: 0.2, d: 0.6, amp: 0.13, vib: [5, 0.004] }));
    },
    grind: { f: 1800, q: 2, am: 1 / (MUS_32 * 2), amD: 0.5, rough: 0.3, crackle: [3000, 9000, 40, 0.4, "tone"],
      // 光の核のうなり: G2 D3 G3 を少しずらして重ね、ゆっくりうねらせる
      extra: (o, rnd, len) => [[-24, 0.4], [-17, 0.3], [-12, 0.25], [-12.1, 0.2]].forEach(([n, a]) => dspTone(o, rnd, { len, f: [loopHz(NOTE(n), 0.8)], amp: a, a: 0.0001 })) } },
};

/* ---------- ネオンの星の素材 (30 種): はじまりの星の音色を土台に、手ざわりを変える ----------
   鳴る物 (鉄・真鍮・ガラス・結晶) はト長調の音に合わせる。霧は泡ではなく、ふわっと抜ける空気の音 */
Object.assign(MAT_SFX, {
  // 霧の街
  smog: { ...MAT_SFX.cloud, puff: [520, 1, 0.55], sparkle: [19, 31, 3, 0.16] },
  slate: { ...MAT_SFX.stone, tick: 1, tickF: 3800, modes: [NOTE(14), [1, 2.4, 4.2], 0.03, 0.45], grains: [1800, 5200, 40, 0.004, 0.6, "tone"] },
  brick: { ...MAT_SFX.clay, tick: 0.5, crunch: [1500, 1, "bp", 0.022], grains: [700, 2600, 40, 0.006, 0.6, "noise"], thump: [96, 0.07, 0.8] },
  cobble: { ...MAT_SFX.stone, modes: [420, [1, 2.6, 5], 0.035, 0.5], thump: [110, 0.08, 0.85] },
  lamp: { ...MAT_SFX.ice, jit: 0.015, modes: [NOTE(31), [1, 2.32, 4.25], 0.09, 0.5], sparkle: [26, 43, 6, 0.3], thump: [140, 0.03, 0.2] },
  glass: { ...MAT_SFX.ice, jit: 0.01, modes: [NOTE(28), [1, 2.32, 4.25, 6.63], 0.16, 0.6], sparkle: [31, 48, 8, 0.35], fall: 0.6 },
  ironwork: { ...MAT_SFX.iron, modes: [NOTE(7), [1, 2.756, 5.404, 8.933], 0.22, 0.6], thump: [92, 0.09, 0.85] },
  // 緋の樹海
  redwood: { ...MAT_SFX.wood, modes: [NOTE(-7), [1, 2.17, 3.6, 5.1], 0.05, 0.85] },
  redleaf: { ...MAT_SFX.leaves, rustle: [1500, 6000, 120, 0.85] },
  glowbell: { ...MAT_SFX.flower, sparkle: [24, 43, 7, 0.4],
    extra: (o, rnd, B) => { if (B) [12, 16, 19].forEach((n, i) => sfxBell(o, rnd, 0.02 + i * MUS_32, n + 12, 0.25, 0.15, 0.5)); } },
  ashsoil: { ...MAT_SFX.soil, crunch: [950, 0.8, "lp", 0.03], puff: [900, 0.25, 0.25] },
  // 工場
  pipe: { ...MAT_SFX.copper, modes: [NOTE(12), [1, 2.76, 5.4], 0.24, 0.55], thump: [130, 0.05, 0.5] },
  gear: { ...MAT_SFX.iron, tick: 1, tickF: 3600, modes: [NOTE(19), [1, 2.756, 5.404], 0.16, 0.55], grains: [1600, 5200, 26, 0.007, 0.55, "tone"] },
  girder: { ...MAT_SFX.iron, modes: [NOTE(0), [1, 2.756, 5.404, 8.933], 0.26, 0.6], thump: [80, 0.1, 0.9] },
  soot: { ...MAT_SFX.coal, grains: [700, 3000, 120, 0.005, 0.6, "noise"], puff: [700, 0.4, 0.4] },
  slag: { ...MAT_SFX.coal, tick: 0.7, crunch: [2100, 1.1, "bp", 0.015], grains: [1500, 5000, 50, 0.006, 0.6, "tone"],
    extra: (o, rnd, B) => { if (B) dspNoise(o, rnd, { t: 0.02, len: 0.35, type: "hp", f: [5200, 3000], q: 0.7, a: 0.01, d: 0.12, amp: 0.25 }); } },
  // 霧の沼と海
  fume: { vol: 0.85, puff: [800, 1, 0.5], crunch: [1800, 0.6, "lp", 0.04], sparkle: [24, 36, 3, 0.18],
    grind: { f: 1100, type: "lp", q: 0.6, am: 8, amD: 0.35, rough: 0.4, rh: 9, brown: 0.3 } },
  sludge: { ...MAT_SFX.mud, bubbles: [120, 400, 18, 0.9] },
  spore: { ...MAT_SFX.mushroom, puff: [700, 0.7, 0.45], sparkle: [19, 36, 6, 0.32] },
  ash: { ...MAT_SFX.sand, grains: [2200, 8500, 200, 0.0025, 0.5, "noise"], puff: [1400, 0.4, 0.3] },
  chalk: { ...MAT_SFX.stone, tick: 0.8, tickF: 3400, modes: [NOTE(9), [1, 2.5, 4.6], 0.03, 0.5], grains: [1200, 4200, 40, 0.005, 0.6, "tone"] },
  // 地下の遺構
  rubble: { ...MAT_SFX.gravel, thump: [100, 0.06, 0.6], grains: [1000, 4600, 80, 0.008, 0.75, "tone"] },
  ashstone: { ...MAT_SFX.stone, modes: [440, [1, 2.71, 5.15, 8.1], 0.03, 0.55] },
  rust: { ...MAT_SFX.iron, modes: [NOTE(5), [1, 2.756, 5.404], 0.07, 0.4], crunch: [1600, 1, "bp", 0.022], grains: [900, 3600, 60, 0.006, 0.6, "noise"] },
  blackiron: { ...MAT_SFX.iron, modes: [NOTE(9), [1, 2.756, 5.404, 8.933], 0.2, 0.65], sparkle: [28, 40, 3, 0.2] },
  magistone: { ...MAT_SFX.crystal, len: 1.1, modes: [NOTE(26), [1, 2.32, 4.25, 6.63], 0.3, 0.75],
    extra: (o, rnd, B) => { if (B) [19, 23, 26].forEach((n, i) => sfxBell(o, rnd, 0.03 + i * MUS_32, n, 0.4, 0.2, 0.7)); } },
  relic: { ...MAT_SFX.fossil, modes: [NOTE(16), [1, 2.756, 5.404], 0.12, 0.5], sparkle: [24, 40, 5, 0.3] },
  mistcrystal: { ...MAT_SFX.crystal, modes: [NOTE(31), [1, 2.32, 4.25, 6.63], 0.35, 0.8] },
  obsidian: { ...MAT_SFX.bedrock, tick: 1, tickF: 4200, modes: [NOTE(2), [1, 2.32, 4.25], 0.05, 0.45] },
  mistcore: { ...MAT_SFX.core },
});

/* ---------- はじまりの星の古代の遺跡の素材 (3 種): 切り石・蔦・虹色の結晶 ---------- */
Object.assign(MAT_SFX, {
  ruin: { ...MAT_SFX.stone, tick: 0.7, modes: [NOTE(4), [1, 2.6, 4.9], 0.03, 0.45], grains: [1100, 4200, 50, 0.006, 0.6, "noise"], thump: [120, 0.06, 0.6] },
  vine: { ...MAT_SFX.leaves, rustle: [1400, 6200, 110, 0.85], crunch: [2600, 0.9, "bp", 0.012] },
  iris: { ...MAT_SFX.crystal, len: 1.2, modes: [NOTE(31), [1, 2.32, 4.25, 6.63], 0.3, 0.75], sparkle: [28, 48, 8, 0.32] },
});

/* ---------- 層を重ねる ---------- */
function matLayers(o, rnd, P, B){   // B: true = 壊す音 / false = 削る音
  if (P.tick) dspNoise(o, rnd, { len: 0.02, type: "hp", f: [P.tickF || 3000], q: 0.8, a: 0.0002, d: B ? 0.003 : 0.0018, amp: P.tick });
  if (P.crunch){
    const [f, q, type, d] = P.crunch, fj = f * (0.9 + rnd() * 0.2);
    dspNoise(o, rnd, { len: d * (B ? 7 : 4), type, f: B ? [fj * 1.25, fj * 0.75] : [fj * 1.1, fj], q, a: 0.0008, d: B ? d : d * 0.45, amp: 1, rough: [B ? 90 : 160, 0.5] });
  }
  if (P.thump){
    const [f, d, a] = P.thump;
    dspTone(o, rnd, { len: d * 6, f: [f * 2, f], glide: 0.015, a: 0.0015, d: B ? d : d * 0.4, amp: a * (B ? 1 : 0.4) });
  }
  if (P.modes){
    const [base, ratios, d, a] = P.modes, f0 = base * (1 + (rnd() - 0.5) * 0.01);
    dspModes(o, rnd, { t: 0.0005, amp: a * (B ? 1 : 0.6), jitter: 0.006, modes: ratios.map((r, i) => [f0 * r, (B ? d : d * 0.45) / (1 + i * 0.3), 1 / (1 + i * 0.7)]) });
  }
  if (P.grains){
    const [lo, hi, n, g, a, kind, notes] = P.grains;
    dspGrains(o, rnd, { t: B ? 0.012 : 0.003, len: B ? (P.fall || 0.4) : 0.06, n: B ? n : Math.max(2, Math.round(n * 0.18)), f: [lo, hi], notes, g, amp: a, kind, fall: B ? 1.3 : 0.3, ampFall: 0.75 });
  }
  if (P.rustle){
    const [lo, hi, n, a] = P.rustle;
    dspGrains(o, rnd, { len: B ? 0.45 : 0.09, n: B ? n : Math.round(n * 0.25), f: [lo, hi], g: 0.0035, amp: a, kind: "noise", fall: B ? 0.9 : 0.2, ampFall: 0.6, q: 1.1 });
  }
  if (P.bubbles){
    const [lo, hi, n, a] = P.bubbles;
    dspBubbles(o, rnd, { t: B ? 0.01 : 0.005, len: B ? 0.5 : 0.08, n: B ? n : Math.max(1, Math.round(n * 0.25)), f: [lo, hi], d: 0.018, rise: 14, amp: a, fall: B ? 0.8 : 0 });
  }
  if (P.squish){
    const [f, a] = P.squish;
    dspNoise(o, rnd, { len: B ? 0.3 : 0.1, type: "bp", f: [f * 1.6, f * 0.8], q: 3, a: 0.004, d: B ? 0.07 : 0.03, amp: a, am: [B ? 38 : 55, 0.7] });
  }
  if (P.puff){
    const [f, a, len] = P.puff;
    dspNoise(o, rnd, { len: B ? len : len * 0.35, type: "lp", f: B ? [f * 2.2, f * 0.6] : [f * 1.4, f], q: 0.6, a: B ? 0.025 : 0.01, d: B ? len * 0.3 : len * 0.1, amp: a });
  }
  if (P.sparkle){
    const [lo, hi, n, a] = P.sparkle;
    dspGrains(o, rnd, { t: B ? 0.02 : 0.004, len: B ? 0.6 : 0.08, n: B ? n : Math.max(1, Math.round(n * 0.2)), notes: [lo, hi], g: B ? 0.08 : 0.04, amp: a, kind: "tone", fall: 0.6, ampFall: 0.5 });
  }
  if (P.extra) P.extra(o, rnd, B);
}
function matSound(P, rnd, B){
  const o = dspNew(B ? (P.len || 0.9) : 0.26);
  matLayers(o, rnd, P, B);
  return o;
}
// ドリルが擦り続ける音 (0.8秒のループ)
function matGrind(P, rnd){
  const G = P.grind, L = 0.8, len = loopSec(L), o = dspNew(len);
  dspNoise(o, rnd, { len, type: G.type || "bp", f: [G.f], q: G.q || 0.9, amp: 1, am: [G.am || 42, G.amD ?? 0.5], rough: [G.rh || 22, G.rough ?? 0.5], brown: G.brown || 0 });
  if (G.low) dspNoise(o, rnd, { len, type: "lp", f: [G.low[0]], q: 0.7, amp: G.low[1], rough: [12, 0.4], brown: 0.6 });
  if (G.screech){ const [f, q, a] = G.screech; dspNoise(o, rnd, { len, type: "bp", f: [f], q, amp: a, rough: [6, 0.8], f2: true }); }
  if (G.crackle){ const [lo, hi, n, a, kind] = G.crackle; dspGrains(o, rnd, { len: len - 0.03, n, f: [lo, hi], g: 0.004, amp: a, kind: kind || "noise", fall: 0, ampFall: 0 }); }
  if (G.bub){ const [lo, hi, n, a] = G.bub; dspBubbles(o, rnd, { len: len - 0.06, n, f: [lo, hi], d: 0.02, rise: 12, amp: a, fall: 0 }); }
  if (G.extra) G.extra(o, rnd, len);
  return o;
}

/* 四隅の星の素材 8 種 (data/corner.js) は、はじまりの星の素材の音を借りる (alias = 借りる素材のキー。新しい音は焼かない = 音のメモリを増やさない)。
   鳴らす名前は game/sound.js の SND_HIT・SND_BRK・SND_GRIND が借りる先に読みかえる */
Object.assign(MAT_SFX, {
  stardust: { alias: "sand" }, meteor: { alias: "iron" },
  moonsand: { alias: "snow" }, moonstone: { alias: "crystal" },
  wax: { alias: "clay" },      amber: { alias: "ice" },
  sulfur: { alias: "gravel" }, niter: { alias: "stone" },
});
const matSnd = key => (MAT_SFX[key] && MAT_SFX[key].alias) || key;   // 鳴らす音の素材のキー

// 登録 (いまの星の素材の一覧の順。ほかの星の素材は掘らないので焼かない = 音のメモリを増やさない)
// 素材の多い星 (ネオンの星 30 種) は、壊す音の種類を 3 → 2 にして、全部の音のメモリを目安 (32MB) に収める (高さの揺らぎ jit で変化は残る)
const MAT_BRK_VARS = STAR_MATS.length > 26 ? 2 : 3;
for (const m of STAR_MATS){
  const P = MAT_SFX[m.key];
  if (!P || P.alias) continue;
  const vol = P.vol || 1;
  sfxDef("hit/" + m.key, { gain: 0.36 * vol, vars: 4, jit: P.jit ?? 0.05, pri: 1 }, rnd => matSound(P, rnd, false));
  sfxDef("brk/" + m.key, { gain: 0.5 * vol * (P.bvol || 1), vars: MAT_BRK_VARS, jit: P.jit ?? 0.04, pri: 2 }, rnd => matSound(P, rnd, true));
  sfxDef("grind/" + m.key, { gain: 0.34 * vol, loop: 0.8 }, rnd => matGrind(P, rnd));
}
