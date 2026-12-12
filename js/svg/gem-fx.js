"use strict";
/* =========================================================
   svg/gem-fx.js - 宝石 (ジェム) の攻撃と演出の絵

   どれもキャンバス用 (render/gem-fx.js が初めて出たときに焼いて drawImage するだけ)。GEM_FX_ART の並びで使う。
   ユーザーの指示「ジェムの効果が地味 → すべてグラフィックが伴う攻撃 + 豪華な効果に」で、宝石ごとに専用の絵を持つ。
   向きのきまり (GEM_FX_ART の 3 つ目):
     - 回す絵 (はじける光・輪) は原点が中心
     - 進む向きの絵 (弾・杭・獣) は +x が前
     - 立つ絵 (竜巻・雷雲・キノコ雲・柱・草の刃・根・炎) は −y が空 (星の外) の側。原点が地面
   光は左上から。色は素材の色 (data/materials.js) にそろえる
   ========================================================= */

const GFB = [-20, -20, 40, 40];   // 広がるもの (半径 16 + 余白)
const GFW = [-24, -24, 48, 48];   // 大きく広がるもの (半径 20 + 余白)

// 宝石が出たきらめき / 宝石の攻撃が出た所の光: 大きな四芒星・虹色の輪・小さなかけら
defSVG("fx/gem_shine", GFB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.35, "#dcc6ff", 0.6], [0.7, "#8f7cff", 0.25], [1, "#8f7cff", 0]])}
  ${SV.lin("s", -14, -14, 14, 14, [[0, "#ffffff"], [0.5, "#e6d8ff"], [1, "#b99aff"]])}</defs>
  <circle r="15" fill="url(#$g)"/>
  <path d="M0 -18L2.6 -2.6L18 0L2.6 2.6L0 18L-2.6 2.6L-18 0L-2.6 -2.6Z" fill="url(#$s)"/>
  <path d="M-11 -11L-1.6 -1.6L11 11L1.6 1.6Z" fill="#ffffff" opacity=".55"/>
  <circle r="16.4" fill="none" stroke="#e6d8ff" stroke-width=".9" opacity=".6"/>
  <g fill="#ffffff">${avRing(6, 12.4, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.7 + (k % 3) * 0.4}"/>`, 24)}</g>
  <circle r="3" fill="#ffffff"/>`, { canvas: true });

// 宝石の魔法陣 (攻撃が出る所に一瞬ひらく。古代の柱の予兆にも)
defSVG("fx/gem_cast", GFB, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.5], [0.5, "#c9b4ff", 0.18], [0.82, "#8f7cff", 0.32], [1, "#8f7cff", 0]])}</defs>
  <circle r="17" fill="url(#$c)"/>
  <g fill="none" stroke="#efe6ff" stroke-linecap="round">
    <circle r="15" stroke-width="1.1" opacity=".85"/>
    <circle r="12.2" stroke-width=".6" stroke-dasharray="1.4 1.6" opacity=".8"/>
    <path d="${avRing(3, 0, (x, y, k, a) => `M${npt(a, 12.2)}L${npt(a + 120, 12.2)}`, -90)}" stroke-width=".8" opacity=".75"/>
    <path d="${avRing(3, 0, (x, y, k, a) => `M${npt(a, 12.2)}L${npt(a + 120, 12.2)}`, 90)}" stroke-width=".8" opacity=".75"/>
    <circle r="5.2" stroke-width=".9" opacity=".9"/>
  </g>
  <g fill="#ffffff">${avRing(6, 15, (x, y, k, a) => `<path d="M${npt(a, 17)}L${npt(a + 4, 15)}L${npt(a, 13)}L${npt(a - 4, 15)}Z"/>`, 0)}</g>
  <g fill="#d9c8ff" opacity=".9">${avRing(12, 9, (x, y, k) => `<rect x="${nf(x - 0.5)}" y="${nf(y - (k % 2 ? 1.2 : 0.6))}" width="1" height="${k % 2 ? 2.4 : 1.2}" rx=".4"/>`, 15)}</g>
  <circle r="1.8" fill="#ffffff"/>`, { canvas: true });

/* ---------- 機首 ---------- */

// 砂利晶: 双ドリルが砕けた所 (飛び散る小石と砂ぼこり)
defSVG("fx/gem_gravel", GFB, () => `<defs>${SV.radBox("d", [[0, "#fff4dc", 0.8], [0.4, "#c9b48c", 0.45], [1, "#8a7652", 0]])}
  ${SV.lin("p", -3, -3, 3, 3, [[0, "#e9e1cf"], [1, "#7d7262"]])}</defs>
  <circle r="15" fill="url(#$d)"/>
  <g stroke="#fff6e0" stroke-width="1.3" stroke-linecap="round" opacity=".8">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 5)}L${npt(a, 11 + (k % 3) * 1.6)}"/>`, 10)}</g>
  <g fill="url(#$p)" stroke="#5a5145" stroke-width=".4">${avRing(7, 12.6, (x, y, k, a) => `<path d="M${npt(a, 2.2 + (k % 2), x, y)}L${npt(a + 120, 1.8, x, y)}L${npt(a + 230, 2 + (k % 3) * 0.5, x, y)}Z"/>`, 30)}</g>
  <circle r="3.4" fill="#ffffff" opacity=".85"/>`, { canvas: true });

// 水脈晶: うねる水流の頭 (+x が前。後ろへ尾を引く)
defSVG("fx/gem_wave", [-12, -7, 20, 14], () => `<defs>${SV.lin("w", -11, 0, 7, 0, [[0, "#5ac8ff", 0], [0.45, "#62c6ff", 0.7], [1, "#e6f8ff"]])}
  ${SV.rad("h", 2.4, -1.4, 5, [[0, "#ffffff"], [0.5, "#bfeaff"], [1, "#3aa6ef"]])}</defs>
  <path d="M-11 0C-7 -1.4 -3 -5 1.6 -5.2C5.4 -5.4 7.4 -2.8 7.4 0C7.4 2.8 5.4 5.4 1.6 5.2C-3 5 -7 1.4 -11 0Z" fill="url(#$w)"/>
  <circle cx="2" r="4.6" fill="url(#$h)" stroke="#1f7fc9" stroke-width=".5"/>
  <path d="M-0.4 -2.6C0.8 -3.8 3 -3.8 4 -2.6" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round"/>
  <g fill="#bfeaff">${avRing(3, 0, (x, y, k) => `<circle cx="${nf(-5 - k * 2.6)}" cy="${nf((k % 2 ? 1 : -1) * (2.6 + k * 0.6))}" r="${nf(1 - k * 0.2)}"/>`, 0)}</g>`, { canvas: true });

// 氷結晶: 飛ぶ氷柱 (+x が前)
defSVG("fx/gem_icicle", [-7, -3.4, 14, 6.8], () => `<defs>${SV.lin("i", -6, -2, 6, 2, [[0, "#ffffff"], [0.5, "#bff0ff"], [1, "#5fb8e8"]])}</defs>
  <path d="M6.6 0L-1 -2.8L-6 -1.2L-4.6 0L-6 1.2L-1 2.8Z" fill="url(#$i)" stroke="#3b8fc0" stroke-width=".4" stroke-linejoin="round"/>
  <path d="M5.4 0L-3.4 -0.8" stroke="#ffffff" stroke-width=".7" stroke-linecap="round"/>`, { canvas: true });

// 氷結晶: 当てた所に咲く氷の花 (6 枚の結晶の花びら)
defSVG("fx/gem_bloom", GFB, () => `<defs>${SV.radBox("b", [[0, "#ffffff", 0.85], [0.45, "#bff0ff", 0.4], [1, "#7fd6ff", 0]])}
  ${SV.lin("p", 0, -16, 0, 0, [[0, "#ffffff"], [0.6, "#c8f2ff"], [1, "#6ec4ec"]])}</defs>
  <circle r="16" fill="url(#$b)"/>
  <g fill="url(#$p)" stroke="#3b8fc0" stroke-width=".45" stroke-linejoin="round">${avRing(6, 0, (x, y, k, a) => `<path d="M0 0L${npt(a - 13, 9)}L${npt(a, 16)}L${npt(a + 13, 9)}Z"/>`, -90)}</g>
  <g fill="#e6fbff" opacity=".9">${avRing(6, 0, (x, y, k, a) => `<path d="M0 0L${npt(a - 9, 6)}L${npt(a, 10)}L${npt(a + 9, 6)}Z"/>`, -60)}</g>
  <g stroke="#ffffff" stroke-width=".6" opacity=".9">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a, 3)}L${npt(a, 14)}"/>`, -90)}</g>
  <circle r="2.6" fill="#ffffff"/>`, { canvas: true });

// 導銅晶: 雷の鎖が当たった所 (黄色と水色の稲光)
defSVG("fx/gem_volt", GFB, () => `<defs>${SV.radBox("v", [[0, "#ffffff"], [0.3, "#fff6b0", 0.85], [0.65, "#7df9ff", 0.35], [1, "#4aa8ff", 0]])}</defs>
  <circle r="14" fill="url(#$v)"/>
  <g fill="none" stroke="#fff6b0" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">${avRing(5, 0, (x, y, k, a) => `<path d="M${npt(a, 4)}L${npt(a + 14, 8)}L${npt(a - 8, 11)}L${npt(a + 6, 16)}"/>`, 18)}</g>
  <g fill="none" stroke="#bdfaff" stroke-width=".7" stroke-linecap="round">${avRing(5, 0, (x, y, k, a) => `<path d="M${npt(a, 5)}L${npt(a - 10, 10)}L${npt(a + 4, 13)}"/>`, 54)}</g>
  <circle r="3.6" fill="#ffffff"/>`, { canvas: true });

// 星屑晶: 虹の光線が当たった所 (虹色の光の星)
defSVG("fx/gem_prism", GFB, () => `<defs>${SV.radBox("p", [[0, "#ffffff"], [0.35, "#f1e6ff", 0.7], [1, "#b99aff", 0]])}</defs>
  <circle r="13" fill="url(#$p)"/>
  ${["#ff7a8a", "#ffc94a", "#8fe06a", "#5fd0ff", "#a98fff", "#ff8fe0"].map((col, k) => `<path d="M${npt(k * 60, 17)}L${npt(k * 60 + 7, 4)}L${npt(k * 60 - 7, 4)}Z" fill="${col}" opacity=".85"/>`).join("")}
  <path d="M0 -10L1.6 -1.6L10 0L1.6 1.6L0 10L-1.6 1.6L-10 0L-1.6 -1.6Z" fill="#ffffff"/>
  <circle r="15.6" fill="none" stroke="#ffffff" stroke-width=".6" stroke-dasharray="1 2" opacity=".7"/>`, { canvas: true });

/* ---------- 両翼 ---------- */

// 翠葉晶: 葉の手裏剣 (回しながら飛ぶ)
defSVG("fx/gem_leafstar", [-7.4, -7.4, 14.8, 14.8], () => `<defs>${SV.lin("l", -6, -6, 6, 6, [[0, "#d8ffb0"], [0.5, "#6cc463"], [1, "#2f7a3c"]])}</defs>
  <g fill="url(#$l)" stroke="#1f5d2a" stroke-width=".4" stroke-linejoin="round">${avRing(4, 0, (x, y, k, a) => `<path d="M0 0Q${npt(a - 40, 5)} ${npt(a, 7)}Q${npt(a + 10, 3.6)} 0 0Z"/>`, 0)}</g>
  <g stroke="#f0ffd8" stroke-width=".5" opacity=".85">${avRing(4, 0, (x, y, k, a) => `<path d="M${npt(a - 6, 1.4)}L${npt(a - 4, 5.6)}"/>`, 0)}</g>
  <circle r="1.7" fill="#f6e27a" stroke="#7d6a1f" stroke-width=".4"/>`, { canvas: true });

// 砂塵晶: 進む砂嵐 (立つ絵。上が広い漏斗)
defSVG("fx/gem_tornado", [-26, -30, 52, 34], () => `<defs>${SV.lin("t", 0, -28, 0, 3, [[0, "#f4e2b0", 0.15], [0.35, "#e8c97c", 0.75], [0.8, "#c99a55", 0.9], [1, "#8a6a36", 0.6]])}
  ${SV.lin("s", -20, 0, 20, 0, [[0, "#fff4d4", 0], [0.5, "#fff4d4", 0.7], [1, "#fff4d4", 0]])}</defs>
  <path d="M-23 -27C-14 -30 14 -30 23 -27C18 -18 10 -12 6 -6C4 -2 2 1 0 2.6C-2 1 -4 -2 -6 -6C-10 -12 -18 -18 -23 -27Z" fill="url(#$t)"/>
  <g fill="none" stroke="url(#$s)" stroke-linecap="round">
    <path d="M-20 -25C-8 -21 8 -21 20 -25" stroke-width="1.4"/>
    <path d="M-14 -17C-5 -14 5 -14 14 -17" stroke-width="1.2"/>
    <path d="M-9 -10C-3 -8 3 -8 9 -10" stroke-width="1"/>
    <path d="M-4.6 -4C-1.6 -3 1.6 -3 4.6 -4" stroke-width=".8"/>
  </g>
  <g fill="#c99a55">${avRing(9, 0, (x, y, k) => `<circle cx="${nf(-22 + k * 5.4)}" cy="${nf(-29 + (k % 3) * 9 + (k % 2) * 3)}" r="${0.6 + (k % 3) * 0.35}"/>`, 0)}</g>`, { canvas: true });

// 珊瑚晶: 巡る珊瑚の大輪 (回しながら飛ぶ。6 本の枝)
defSVG("fx/gem_coral", [-12.4, -12.4, 24.8, 24.8], () => `<defs>${SV.lin("c", 0, -11, 0, 11, [[0, "#ffd7cf"], [0.45, "#ff8277"], [1, "#a8392f"]])}
  ${SV.radBox("g", [[0, "#ffe7e0", 0.7], [0.6, "#ff9a8a", 0.2], [1, "#ff9a8a", 0]])}</defs>
  <circle r="12" fill="url(#$g)"/>
  <g fill="url(#$c)" stroke="#7d261f" stroke-width=".5" stroke-linejoin="round">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a - 14, 2.6)}C${npt(a - 30, 8)} ${npt(a + 10, 11.6)} ${npt(a + 22, 11)}C${npt(a + 30, 9)} ${npt(a + 4, 6)} ${npt(a + 16, 2.6)}Z"/>`, 0)}</g>
  <g fill="#ffe7e0">${avRing(6, 9.6, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".8"/>`, 30)}</g>
  <circle r="3" fill="#ffd7cf" stroke="#7d261f" stroke-width=".5"/>
  <circle r="1.2" fill="#ff8277"/>`, { canvas: true });

// 珊瑚晶: 大輪のあとに残る泡
defSVG("fx/gem_bubbles", [-11, -11, 22, 22], () => `<defs>${SV.rad("b", -1.4, -1.4, 4, [[0, "#ffffff", 0.9], [0.5, "#d6f4ff", 0.35], [1, "#9adcff", 0.15]])}</defs>
  ${[[-4, -3, 4], [4, -5, 2.6], [5, 3, 3.2], [-3, 5, 2.2], [0.6, 0.4, 1.6], [-7, 1, 1.4]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) scale(${nf(r / 4)})"><circle r="4" fill="url(#$b)" stroke="#cdeeff" stroke-width=".6"/><circle cx="-1.4" cy="-1.6" r="1" fill="#ffffff"/></g>`).join("")}`, { canvas: true });

// 岩盤晶: 分銅が地を揺らす (ひびの入った地面の輪)
defSVG("fx/gem_quake", GFW, () => `<defs>${SV.radBox("q", [[0.45, "#8c7f70", 0], [0.72, "#b9ab96", 0.45], [0.9, "#e8ddc8", 0.65], [1, "#e8ddc8", 0]])}</defs>
  <circle r="22" fill="url(#$q)"/>
  <g fill="none" stroke="#4a4038" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".8">${avRing(7, 0, (x, y, k, a) => `<path d="M${npt(a, 9)}L${npt(a + 8, 14)}L${npt(a - 3, 18)}L${npt(a + 5, 21.6)}"/>`, 12)}</g>
  <g fill="#a39684" stroke="#4a4038" stroke-width=".4">${avRing(10, 19, (x, y, k, a) => `<path d="M${npt(a, 2.4, x, y)}L${npt(a + 130, 1.8, x, y)}L${npt(a + 240, 2.2, x, y)}Z"/>`, 4)}</g>
  <circle r="20" fill="none" stroke="#fff6e0" stroke-width="1" opacity=".6"/>`, { canvas: true });

/* ---------- ボット ---------- */

// 浮雲晶: 雷雲 (立つ絵。原点は雲の底。下に雷を降らす)
defSVG("fx/gem_cloud", [-22, -20, 44, 26], () => `<defs>${SV.lin("c", 0, -18, 0, 4, [[0, "#d8dcf0"], [0.5, "#8a90b8"], [1, "#4a4e74"]])}
  ${SV.lin("e", 0, -18, 0, -8, [[0, "#ffffff", 0.8], [1, "#ffffff", 0]])}</defs>
  <path d="M-19 2C-22 2 -22 -5 -17 -5.6C-18 -11 -11 -13.6 -7.4 -10.6C-6 -17.4 4 -18.6 6.4 -12C9.6 -15.6 16.4 -13 15.6 -7C21.6 -7.4 22 2 17 2Z" fill="url(#$c)" stroke="#3a3d5e" stroke-width=".7"/>
  <path d="M-15 -6C-14 -9.6 -10.4 -10.6 -7.4 -9M-6 -11C-4 -15.6 3.4 -16 5.6 -11.4M7 -11C10 -13.6 14.6 -11.4 14 -7" fill="none" stroke="url(#$e)" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M-3 0L-6 5.4H-3L-5 10L2 3.4H-1L1 0Z" fill="#fff6b0" opacity=".95"/>
  <g fill="#bdfaff" opacity=".8"><circle cx="-11" cy="1" r=".8"/><circle cx="9" cy="0.4" r=".9"/></g>`, { canvas: true });

// 浮雲晶: 雷が落ちた所 (白熱の芯と、散る火花)
defSVG("fx/gem_bolt", [-15, -15, 30, 30], () => `<defs>${SV.radBox("f", [[0, "#ffffff"], [0.3, "#dff6ff", 0.85], [0.65, "#7df9ff", 0.4], [1, "#4aa8ff", 0]])}</defs>
  <circle r="13" fill="url(#$f)"/>
  <path d="M-2.4 -13L-6 -1.4H-1.6L-4.4 12L6.2 -2.6H1.2L4.4 -13Z" fill="#ffffff" opacity=".95"/>
  <g stroke="#bdfaff" stroke-width="1.1" stroke-linecap="round" opacity=".9">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 6 + (k % 2) * 1.4)}L${npt(a, 12 + (k % 3))}"/>`, 14)}</g>
  <circle r="3.4" fill="#ffffff"/>`, { canvas: true });

// 花蜜晶: 花吹雪 (渦を巻く花びら)
defSVG("fx/gem_petals", GFW, () => `<defs>${SV.radBox("g", [[0, "#fff0f6", 0.6], [0.55, "#ffb3d6", 0.22], [1, "#ff8fc6", 0]])}
  ${SV.lin("p", -2, -3, 2, 3, [[0, "#ffffff"], [0.5, "#ffc2df"], [1, "#e86aa8"]])}</defs>
  <circle r="21" fill="url(#$g)"/>
  <path d="${avSpiral(3, 19, 1.4, 0)}" fill="none" stroke="#ffe0f0" stroke-width=".7" opacity=".7"/>
  <g fill="url(#$p)" stroke="#b8467e" stroke-width=".3">${avRing(14, 0, (x, y, k, a) => { const r = 6 + (k % 7) * 2.2, [px, py] = npt(a + k * 9, r).split(" ").map(Number);
    return `<path d="M${nf(px)} ${nf(py)}q${npt(a + 70, 2.2)} ${npt(a + 30, 3.6)}q${npt(a - 80, 1.6)} ${npt(a + 210, 3.6)}Z"/>`; }, 0)}</g>
  <g fill="#fff6b0">${avRing(5, 4, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9"/>`, 20)}</g>`, { canvas: true });

// 腐葉晶: 大地の顎 (上あご 1 つ。下あごは上下を返して描く。原点はかみ合わせ)
defSVG("fx/gem_jaw", [-18, -13, 36, 16], () => `<defs>${SV.lin("j", 0, -12, 0, 0, [[0, "#9a7a50"], [0.6, "#6b4f30"], [1, "#3e2c18"]])}</defs>
  <path d="M-17 0C-16 -6 -10 -11.6 0 -12C10 -11.6 16 -6 17 0Z" fill="url(#$j)" stroke="#2e2010" stroke-width=".7"/>
  <path d="M-12 -4C-9 -8 -4 -9.6 0 -9.6" fill="none" stroke="#c8a878" stroke-width="1" stroke-linecap="round" opacity=".7"/>
  <g fill="#f3ead6" stroke="#6b5636" stroke-width=".4">${avRing(7, 0, (x, y, k) => { const cx = -13.6 + k * 4.5, h = k === 0 || k === 6 ? 2.2 : 3.2 + (k % 2) * 0.8; return `<path d="M${nf(cx - 1.8)} 0L${nf(cx)} ${nf(h)}L${nf(cx + 1.8)} 0Z"/>`; }, 0)}</g>
  <g fill="#4cb06a" opacity=".85"><path d="M-6 -11.4C-6.6 -14 -4 -15 -3.4 -12.6Z"/><path d="M5 -11.6C6 -14 8.4 -13.4 7.6 -11Z"/></g>`, { canvas: true });

// 太古晶: 突進する古代獣の幻影 (+x が前。骨の頭と光の尾)
defSVG("fx/gem_beast", [-16, -10, 32, 20], () => `<defs>${SV.lin("t", -16, 0, 4, 0, [[0, "#ffe9b0", 0], [1, "#ffe9b0", 0.6]])}
  ${SV.lin("s", -2, -8, 14, 6, [[0, "#fffaf0"], [0.6, "#e8dcc0"], [1, "#b8a27a"]])}
  ${SV.rad("h", 6, 0, 12, [[0, "#fff6d8", 0.65], [1, "#ffd27a", 0]])}</defs>
  <ellipse cx="4" rx="12" ry="8.6" fill="url(#$h)"/>
  <path d="M-16 0C-10 -5 -4 -6 2 -5L2 5C-4 6 -10 5 -16 0Z" fill="url(#$t)"/>
  <path d="M-1 -4C2 -8.4 8 -8.6 12 -6C14.6 -4.4 15.6 -2 15.4 0L12.6 1L13.6 2.6L10 3L10.6 4.6L6.6 4.4C4 6.6 0 6 -1.6 3.6Z" fill="url(#$s)" stroke="#6b5a3a" stroke-width=".55" stroke-linejoin="round"/>
  <path d="M2 4.6C5 7.6 9.6 7.4 12.4 5.4L11.4 4" fill="none" stroke="#6b5a3a" stroke-width=".55"/>
  <g fill="#fffaf0" stroke="#6b5a3a" stroke-width=".3"><path d="M7 4.2L7.6 6.4L8.4 4.2Z"/><path d="M9.6 3.8L10.2 5.8L10.8 3.6Z"/></g>
  <circle cx="7.6" cy="-2.6" r="1.6" fill="#3e3424"/><circle cx="7.6" cy="-2.6" r=".7" fill="#ffd27a"/>
  <path d="M1.6 -3.4C2.6 -1.4 2.4 1 1.4 2.6" fill="none" stroke="#a8946a" stroke-width=".6"/>`, { canvas: true });

// 太古晶: 古代獣がはじけた所 (飛び散る骨と光)
defSVG("fx/gem_bones", GFW, () => `<defs>${SV.radBox("b", [[0, "#fff6d8", 0.8], [0.45, "#ffd27a", 0.35], [1, "#c99a45", 0]])}</defs>
  <circle r="20" fill="url(#$b)"/>
  <g fill="#f6ecd2" stroke="#8a7650" stroke-width=".45">${avRing(6, 13, (x, y, k, a) => `<g transform="translate(${nf(x)} ${nf(y)}) rotate(${nf(a + 90)})"><rect x="-.8" y="-3.2" width="1.6" height="6.4" rx=".6"/><circle cx="-.9" cy="-3.2" r="1"/><circle cx=".9" cy="-3.2" r="1"/><circle cx="-.9" cy="3.2" r="1"/><circle cx=".9" cy="3.2" r="1"/></g>`, 15)}</g>
  <g stroke="#fffaf0" stroke-width="1.2" stroke-linecap="round" opacity=".85">${avRing(10, 0, (x, y, k, a) => `<path d="M${npt(a, 5)}L${npt(a, 9 + (k % 3) * 2.4)}"/>`, 0)}</g>
  <circle r="4" fill="#ffffff" opacity=".85"/>`, { canvas: true });

/* ---------- ボム ---------- */

// 土塊晶: 地割れから突き出す岩のとげ (立つ絵)
defSVG("fx/gem_crater", [-9, -15, 18, 19], () => `<defs>${SV.lin("r", -6, -14, 6, 2, [[0, "#d8b98a"], [0.5, "#8a6a46"], [1, "#4e3a24"]])}</defs>
  <path d="M-8 3C-6 -2 -3.6 -6 -1 -14L1.4 -6.4L3.4 -10L5.6 -2C6.6 0 8 2 8 3Z" fill="url(#$r)" stroke="#33240f" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M-1 -12L-2 -4M3.2 -8.6L2.6 -2" stroke="#f0dcb4" stroke-width=".7" stroke-linecap="round" opacity=".8"/>
  <g fill="#8a6a46">${avRing(4, 0, (x, y, k) => `<circle cx="${nf(-7 + k * 4.6)}" cy="${nf(-3 - (k % 2) * 3)}" r="${0.7 + (k % 2) * 0.4}"/>`, 0)}</g>`, { canvas: true });

// 胞子晶: 立ちのぼるキノコ雲 (立つ絵。原点は根もと)
defSVG("fx/gem_shroom", [-24, -40, 48, 44], () => `<defs>${SV.lin("c", 0, -38, 0, -18, [[0, "#f6e6ff"], [0.5, "#c79bff"], [1, "#7a4fb8"]])}
  ${SV.lin("s", -5, 0, 5, 0, [[0, "#b98ae8", 0.5], [0.5, "#e6d0ff", 0.85], [1, "#b98ae8", 0.5]])}
  ${SV.radBox("g", [[0, "#e6d0ff", 0.5], [1, "#b98ae8", 0]])}</defs>
  <ellipse cy="-28" rx="23" ry="12" fill="url(#$g)"/>
  <path d="M-4 2C-5 -6 -4 -14 -3 -20H3C4 -14 5 -6 4 2Z" fill="url(#$s)"/>
  <path d="M-20 -20C-23 -24 -20 -30 -14 -30C-13 -36 -5 -39 0 -36C5 -39 13 -36 14 -30C20 -30 23 -24 20 -20C14 -17 -14 -17 -20 -20Z" fill="url(#$c)" stroke="#5a3a8a" stroke-width=".7"/>
  <g fill="#fff6ff" opacity=".85">${avRing(5, 0, (x, y, k) => `<circle cx="${nf(-13 + k * 6.6)}" cy="${nf(-26 - (k % 2) * 4)}" r="${1.4 + (k % 3) * 0.5}"/>`, 0)}</g>
  <ellipse cy="1" rx="11" ry="2.4" fill="#d8bcff" opacity=".45"/>`, { canvas: true });

// 蜜果晶: 果実の花火 (色とりどりの光がはじける)
defSVG("fx/gem_firework", GFW, () => `<defs>${SV.radBox("f", [[0, "#ffffff", 0.9], [0.3, "#ffe0a8", 0.5], [1, "#ff7a8a", 0]])}</defs>
  <circle r="12" fill="url(#$f)"/>
  ${["#ff7a8a", "#ffc94a", "#8fe06a", "#ff8fe0", "#ffb347", "#c79bff"].map((col, q) => `<g stroke="${col}" stroke-width="1.1" stroke-linecap="round">${avRing(3, 0, (x, y, k, a) => `<path d="M${npt(a, 6)}L${npt(a, 17)}"/>`, q * 20)}</g><g fill="${col}">${avRing(3, 19, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="1.4"/>`, q * 20)}</g>`).join("")}
  <circle r="3.2" fill="#ffffff"/>`, { canvas: true });

// 苔生晶: 苔の聖域 (波打つ緑の輪と葉の印)
defSVG("fx/gem_sanctum", GFW, () => `<defs>${SV.radBox("s", [[0.5, "#7fe07a", 0], [0.8, "#9ef08a", 0.4], [0.94, "#e0ffd0", 0.75], [1, "#e0ffd0", 0]])}</defs>
  <circle r="22" fill="url(#$s)"/>
  <circle r="17" fill="none" stroke="#c8ffb0" stroke-width=".7" stroke-dasharray="2 2.4" opacity=".8"/>
  <g fill="#6cc463" stroke="#2f7a28" stroke-width=".35">${avRing(8, 19.6, (x, y, k, a) => `<path d="M${npt(a, 2.8, x, y)}Q${npt(a + 90, 1.8, x, y)} ${npt(a + 180, 2.8, x, y)}Q${npt(a - 90, 1.8, x, y)} ${npt(a, 2.8, x, y)}Z"/>`, 0)}</g>
  <g fill="#f0ffd8">${avRing(8, 14, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".8"/>`, 22)}</g>`, { canvas: true });

/* ---------- 機体 ---------- */

// 噴射の火 (炭火晶。+x が進む向き = 後ろへ伸びる炎)
defSVG("fx/gem_flame", [-4, -9, 22, 18], () => `<defs>${SV.lin("f", -2, 0, 17, 0, [[0, "#fff6d0"], [0.25, "#ffc34a"], [0.65, "#ff6a2a"], [1, "#8a2410", 0]])}
  ${SV.lin("i", -2, 0, 11, 0, [[0, "#ffffff"], [0.5, "#ffe9a8"], [1, "#ffb347", 0]])}</defs>
  <path d="M-3 0C-3 -4.6 0 -7.4 4 -8C9 -6 14 -3.4 17.4 0C14 3.4 9 6 4 8C0 7.4 -3 4.6 -3 0Z" fill="url(#$f)"/>
  <path d="M-2 0C-2 -2.6 0 -4.2 2.4 -4.6C5.6 -3.4 8.6 -1.8 11 0C8.6 1.8 5.6 3.4 2.4 4.6C0 4.2 -2 2.6 -2 0Z" fill="url(#$i)"/>
  <g fill="#ffd27a">${avRing(4, 0, (x, y, k) => `<circle cx="${nf(13 + k * 1.6)}" cy="${nf((k % 2 ? 1 : -1) * (2.4 + k * 0.6))}" r="${0.8 - k * 0.12}"/>`, 0)}</g>`, { canvas: true });

// 炭火晶: 炎の尾が残した火 (立つ絵)
defSVG("fx/gem_fire", [-13, -24, 26, 27], () => `<defs>${SV.lin("o", 0, -22, 0, 2, [[0, "#ff6a2a", 0], [0.35, "#ff6a2a", 0.85], [1, "#8a2410"]])}
  ${SV.lin("m", 0, -16, 0, 2, [[0, "#ffc34a", 0], [0.4, "#ffc34a"], [1, "#ff8a2a"]])}
  ${SV.lin("c", 0, -9, 0, 2, [[0, "#ffffff", 0], [0.5, "#fff6d0"], [1, "#ffe9a8"]])}</defs>
  <path d="M-11 2C-12 -4 -8 -9 -6 -13C-5 -9 -3.6 -8 -3 -11C-2 -16 0 -19 1 -22C2 -17 5 -14 6 -10C7 -11.6 8.6 -13 9 -15C11 -10 12.6 -4 11 2Z" fill="url(#$o)"/>
  <path d="M-7 2C-8 -2 -5 -6 -3.4 -8C-2.6 -6 -1.6 -5.6 -1 -7.6C0 -11 1.6 -13 2.4 -15C3 -11 5.6 -8 6 -5C7 -6 7.6 -7 8 -8C9 -4 9 -1 7.6 2Z" fill="url(#$m)"/>
  <path d="M-3.4 2C-4 0 -2.4 -2.6 -1 -4C0 -2.6 0.6 -3.4 1 -5C2 -3 3.6 -1 3.4 2Z" fill="url(#$c)"/>
  <g fill="#ffd27a">${avRing(4, 0, (x, y, k) => `<circle cx="${nf(-8 + k * 5.4)}" cy="${nf(-17 - (k % 2) * 4)}" r="${0.6 + (k % 2) * 0.4}"/>`, 0)}</g>`, { canvas: true });

// 体当たり (堅岩晶。ひびと、飛び散る石の粉)
defSVG("fx/gem_crush", [-17, -17, 34, 34], () => `<defs>${SV.radBox("s", [[0, "#ffffff", 0.75], [0.45, "#cfd6de", 0.35], [1, "#8c9097", 0]])}</defs>
  <circle r="14" fill="url(#$s)"/>
  <g stroke="#f2f6fa" stroke-width="1.4" stroke-linecap="round" opacity=".85">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a, 3)}L${npt(a + 7, 8.6)}L${npt(a - 4, 14 + (k % 2) * 1.6)}"/>`, 8)}</g>
  <g fill="#9aa2ad">${avRing(9, 13.4, (x, y, k) => `<path d="M${nf(x)} ${nf(y)}l${1 + (k % 3) * 0.5} ${0.6 + (k % 2)}l-1.4 ${0.9 + (k % 3) * 0.3}Z"/>`, 19)}</g>
  <circle r="4" fill="#ffffff" opacity=".7"/>`, { canvas: true });

// 堅岩晶: 体当たりの衝撃波 (広がる白い輪と速さの線)
defSVG("fx/gem_shock", GFW, () => `<defs>${SV.radBox("w", [[0.6, "#cfd6de", 0], [0.86, "#f2f6fa", 0.55], [0.95, "#ffffff", 0.85], [1, "#ffffff", 0]])}</defs>
  <circle r="22" fill="url(#$w)"/>
  <g stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".7">${avRing(12, 0, (x, y, k, a) => `<path d="M${npt(a, 12 + (k % 2) * 2)}L${npt(a, 17 + (k % 3))}"/>`, 7)}</g>
  <circle r="20.6" fill="none" stroke="#9aa2ad" stroke-width=".6" opacity=".6"/>`, { canvas: true });

// 若草の光 (若草晶。耐久が戻るときに昇る葉)
defSVG("fx/gem_heal", [-15, -15, 30, 30], () => `<defs>${SV.radBox("g", [[0, "#f0ffd8", 0.7], [0.5, "#8fe06a", 0.3], [1, "#5fae3e", 0]])}</defs>
  <circle r="13" fill="url(#$g)"/>
  <g fill="#8fe06a" stroke="#2f7a28" stroke-width=".4">${avRing(6, 8.4, (x, y, k, a) => `<path d="M${nf(x)} ${nf(y)}Q${npt(a - 38, 4.4, x, y)} ${npt(a, 6.2, x, y)}Q${npt(a + 38, 4.4, x, y)} ${nf(x)} ${nf(y)}Z"/>`, 12)}</g>
  <g stroke="#f4ffd8" stroke-width="1" stroke-linecap="round" opacity=".8"><path d="M0 5.4V-6M0 -1.4L-3.4 -4.4M0 -3.6L3.4 -6.4"/></g>
  <g fill="#ffffff" opacity=".85">${avRing(4, 4.4, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9"/>`, 45)}</g>`, { canvas: true });

// 若草晶: 芽吹く草の刃 (立つ絵。鋭い葉が地面から突き出す)
defSVG("fx/gem_sprout", [-13, -17, 26, 20], () => `<defs>${SV.lin("b", 0, -16, 0, 2, [[0, "#e6ffb8"], [0.5, "#7fd65a"], [1, "#2f7a28"]])}</defs>
  <g fill="url(#$b)" stroke="#1f5d2a" stroke-width=".45" stroke-linejoin="round">
    <path d="M-2 2C-2.6 -5 -1.6 -11 0 -16C1.6 -11 2.6 -5 2 2Z"/>
    <path d="M-4 2C-6 -3 -8.6 -7 -11.6 -10C-8 -9 -4.6 -5 -1.4 2Z"/>
    <path d="M4 2C6 -3 8.6 -7 11.6 -10C8 -9 4.6 -5 1.4 2Z"/>
    <path d="M-7 2C-8.6 0 -10.6 -2 -12.6 -3.4C-10 -3.4 -7.6 -1.6 -5 2Z"/>
    <path d="M7 2C8.6 0 10.6 -2 12.6 -3.4C10 -3.4 7.6 -1.6 5 2Z"/>
  </g>
  <path d="M0 -14V0M-9.6 -8.6L-3 0M9.6 -8.6L3 0" stroke="#f0ffd8" stroke-width=".5" opacity=".8"/>`, { canvas: true });

// 蔦 (蔦晶。+x へ伸びる。長さに合わせて x だけ伸ばして描く)
defSVG("fx/gem_vine", [0, -4.4, 16, 8.8], () => `<defs>${SV.lin("v", 0, 0, 16, 0, [[0, "#2f7a3c"], [0.5, "#4cb06a"], [1, "#9ae08a"]])}</defs>
  <path d="M0 0C3.4 -2.6 6.6 2.4 10 -0.6C12.4 -2.6 14.4 -1 16 0" fill="none" stroke="url(#$v)" stroke-width="1.7" stroke-linecap="round"/>
  <g fill="#6cc463" stroke="#1f5d2a" stroke-width=".3">
    <path d="M3.6 -1.8C4.6 -4.2 6.6 -4.4 7.4 -3.2C8 -2.2 6.4 -0.8 3.6 -1.8Z"/>
    <path d="M8.4 1.2C9.4 3.6 11.4 3.8 12.2 2.6C12.8 1.6 11.2 0.2 8.4 1.2Z"/>
  </g>
  <circle cx="16" r="1.5" fill="#9ae08a" stroke="#1f5d2a" stroke-width=".35"/>`, { canvas: true });

// 蔦晶: 鞭が打った所 (はじける緑の星と葉)
defSVG("fx/gem_lash", [-14, -14, 28, 28], () => `<defs>${SV.radBox("l", [[0, "#ffffff", 0.85], [0.4, "#c8ffb0", 0.45], [1, "#4cb06a", 0]])}</defs>
  <circle r="12" fill="url(#$l)"/>
  <path d="M0 -12L2 -2L12 0L2 2L0 12L-2 2L-12 0L-2 -2Z" fill="#e6ffd0" opacity=".9"/>
  <g fill="#6cc463" stroke="#1f5d2a" stroke-width=".3">${avRing(5, 9, (x, y, k, a) => `<path d="M${nf(x)} ${nf(y)}Q${npt(a + 50, 2.4, x, y)} ${npt(a, 4, x, y)}Q${npt(a - 50, 2.4, x, y)} ${nf(x)} ${nf(y)}Z"/>`, 20)}</g>
  <circle r="2.4" fill="#ffffff"/>`, { canvas: true });

// 古代の守り (古代晶。耐久が尽きても耐えた瞬間の壁)
defSVG("fx/gem_ward", GFB, () => `<defs>${SV.radBox("w", [[0.55, "#d9ceb4", 0], [0.78, "#f2e6c4", 0.45], [0.94, "#fffaea", 0.8], [1, "#fffaea", 0]])}
  ${SV.lin("r", 0, -16, 0, 16, [[0, "#fffaea"], [1, "#b8a27a"]])}</defs>
  <circle r="17" fill="url(#$w)"/>
  <g fill="none" stroke="url(#$r)" stroke-width="1.6" opacity=".9">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a - 24, 13.4)}A13.4 13.4 0 0 1 ${npt(a + 24, 13.4)}"/>`, 0)}</g>
  <g fill="#f6ecd2" opacity=".9">${avRing(6, 13.4, (x, y, k, a) => `<path d="M${npt(a, 16.4)}L${npt(a - 7, 11.6)}L${npt(a + 7, 11.6)}Z"/>`, 30)}</g>
  <circle r="6.4" fill="none" stroke="#fffaea" stroke-width="1.1" stroke-dasharray="2.2 1.8" opacity=".75"/>`, { canvas: true });

// 古代晶: 地面から突き上がる古代の柱 (立つ絵。光る紋と崩れた頭)
defSVG("fx/gem_pillar", [-10, -30, 20, 34], () => `<defs>${SV.lin("p", -7, 0, 7, 0, [[0, "#f2e6c4"], [0.45, "#d9ceb4"], [1, "#8a7a5a"]])}
  ${SV.lin("g", 0, -28, 0, 2, [[0, "#fff6d8", 0.7], [1, "#ffd27a", 0]])}</defs>
  <path d="M-9 -28H9L7 2H-7Z" fill="url(#$g)" opacity=".5"/>
  <path d="M-6 2V-22H6V2Z" fill="url(#$p)" stroke="#5a4a30" stroke-width=".6"/>
  <path d="M-8 -22H8V-25.4L6 -27H-3L-5 -25.6L-8 -26Z" fill="#e8dcc0" stroke="#5a4a30" stroke-width=".6" stroke-linejoin="round"/>
  <path d="M-2.6 -22V2M2.6 -22V2" stroke="#a8946a" stroke-width=".5" opacity=".8"/>
  <g fill="none" stroke="#ffd27a" stroke-width=".9" stroke-linecap="round"><path d="M0 -18L-2 -15L0 -12L2 -15Z"/><path d="M-2 -8H2M0 -10V-6"/></g>
  <path d="M-8 2H8" stroke="#5a4a30" stroke-width="1"/>`, { canvas: true });

// 星核晶: 機体のまわりを回る星核の衛星
defSVG("fx/gem_sat", [-8, -8, 16, 16], () => `<defs>${SV.rad("o", -1.6, -1.6, 6, [[0, "#ffffff"], [0.4, "#ffe9a0"], [1, "#e0901a"]])}
  ${SV.radBox("h", [[0, "#ffe9a0", 0.6], [1, "#ffb347", 0]])}</defs>
  <circle r="7.6" fill="url(#$h)"/>
  <ellipse rx="7" ry="2.2" fill="none" stroke="#fff2c0" stroke-width=".7" transform="rotate(-24)" opacity=".85"/>
  <circle r="3.8" fill="url(#$o)" stroke="#a8600e" stroke-width=".45"/>
  <circle cx="-1.2" cy="-1.4" r="1" fill="#ffffff"/>`, { canvas: true });

// 星核晶: 金の光線が当たった所
defSVG("fx/gem_laser", [-13, -13, 26, 26], () => `<defs>${SV.radBox("l", [[0, "#ffffff"], [0.35, "#fff2c0", 0.7], [1, "#ffb347", 0]])}</defs>
  <circle r="11" fill="url(#$l)"/>
  <path d="M0 -12L1.4 -1.4L12 0L1.4 1.4L0 12L-1.4 1.4L-12 0L-1.4 -1.4Z" fill="#fff6d0"/>
  <g stroke="#ffd27a" stroke-width=".8" stroke-linecap="round">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 4)}L${npt(a, 8 + (k % 2) * 2)}"/>`, 22.5)}</g>
  <circle r="2.6" fill="#ffffff"/>`, { canvas: true });

// 虹光晶: 虹の橋が落ちた所 (虹色の輪と光)
defSVG("fx/gem_rainbow", GFW, () => `<defs>${SV.radBox("c", [[0, "#ffffff", 0.9], [0.35, "#f6eaff", 0.5], [1, "#c9b4ff", 0]])}</defs>
  <circle r="14" fill="url(#$c)"/>
  ${["#ff7a8a", "#ffc94a", "#8fe06a", "#5fd0ff", "#a98fff"].map((col, k) => `<circle r="${nf(20 - k * 1.6)}" fill="none" stroke="${col}" stroke-width="1.3" opacity=".8"/>`).join("")}
  <g fill="#ffffff">${avRing(8, 21.6, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.8 + (k % 2) * 0.5}"/>`, 11)}</g>
  <path d="M0 -8L1.2 -1.2L8 0L1.2 1.2L0 8L-1.2 1.2L-8 0L-1.2 -1.2Z" fill="#ffffff"/>`, { canvas: true });

// 鉄晶: 空から降る鉄の杭 (+x が前 = 先端)
defSVG("fx/gem_stake", [-10, -3.4, 19, 6.8], () => `<defs>${SV.lin("s", 0, -2.4, 0, 2.4, [[0, "#f2f6fa"], [0.5, "#a8b0bc"], [1, "#4a5260"]])}</defs>
  <path d="M-9 -1.8H3L8.6 0L3 1.8H-9Z" fill="url(#$s)" stroke="#2e333c" stroke-width=".45" stroke-linejoin="round"/>
  <path d="M-9.4 -3H-6.6V3H-9.4Z" fill="#6a7280" stroke="#2e333c" stroke-width=".4"/>
  <path d="M-6 -0.9H6.4" stroke="#ffffff" stroke-width=".6" opacity=".8"/>
  <path d="M-5 -1.8V1.8M-1 -1.8V1.8" stroke="#2e333c" stroke-width=".35" opacity=".6"/>`, { canvas: true });

// 鉄晶: 杭が刺さった所 (金属の火花)
defSVG("fx/gem_stakehit", [-14, -14, 28, 28], () => `<defs>${SV.radBox("h", [[0, "#ffffff", 0.9], [0.35, "#e0e8f2", 0.45], [1, "#8c96a4", 0]])}</defs>
  <circle r="12" fill="url(#$h)"/>
  <g stroke="#ffe9a8" stroke-width="1" stroke-linecap="round">${avRing(9, 0, (x, y, k, a) => `<path d="M${npt(a, 3 + (k % 2))}L${npt(a + 6, 9 + (k % 3) * 1.6)}"/>`, 5)}</g>
  <g fill="#c8d0dc" stroke="#4a5260" stroke-width=".3">${avRing(5, 10.6, (x, y, k, a) => `<path d="M${npt(a, 1.6, x, y)}L${npt(a + 140, 1.2, x, y)}L${npt(a + 250, 1.4, x, y)}Z"/>`, 30)}</g>
  <circle r="2.8" fill="#ffffff"/>`, { canvas: true });

// 粘土晶: 跳ねる土玉
defSVG("fx/gem_clay", [-7, -7, 14, 14], () => `<defs>${SV.rad("c", -1.8, -2, 6.4, [[0, "#f0c8a0"], [0.5, "#c07a4a"], [1, "#7a4420"]])}</defs>
  <circle r="5.6" fill="url(#$c)" stroke="#4e2a10" stroke-width=".55"/>
  <path d="M-3 -2.4C-2 -3.8 0 -4.2 1.4 -3.6" fill="none" stroke="#ffe6cc" stroke-width=".9" stroke-linecap="round"/>
  <g fill="#8a5030" opacity=".8"><circle cx="1.6" cy="1.4" r=".9"/><circle cx="-1.8" cy="2.4" r=".6"/><circle cx="3" cy="-1" r=".5"/></g>`, { canvas: true });

// 粘土晶: 土玉がはじけた所
defSVG("fx/gem_claypop", [-14, -14, 28, 28], () => `<defs>${SV.radBox("p", [[0, "#ffe6cc", 0.75], [0.5, "#c07a4a", 0.3], [1, "#7a4420", 0]])}
  ${SV.lin("k", -2, -2, 2, 2, [[0, "#e0a070"], [1, "#7a4420"]])}</defs>
  <circle r="12" fill="url(#$p)"/>
  <g fill="url(#$k)" stroke="#4e2a10" stroke-width=".35">${avRing(7, 9.4, (x, y, k, a) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx="${nf(1.6 + (k % 3) * 0.5)}" ry="${nf(1.1 + (k % 2) * 0.4)}" transform="rotate(${nf(a)} ${nf(x)} ${nf(y)})"/>`, 12)}</g>
  <circle r="3" fill="#fff4e6" opacity=".7"/>`, { canvas: true });

// 木材晶: 地を走る根の槍 (立つ絵。とがった根が突き出す)
defSVG("fx/gem_root", [-10, -20, 20, 23], () => `<defs>${SV.lin("r", -4, 0, 4, 0, [[0, "#c8a070"], [0.5, "#8a5a30"], [1, "#4e3018"]])}</defs>
  <g fill="url(#$r)" stroke="#2e1a08" stroke-width=".5" stroke-linejoin="round">
    <path d="M-2.4 2C-2.6 -6 -1.4 -13 0 -19C1.6 -13 2.6 -6 2.4 2Z"/>
    <path d="M-4 2C-5 -2 -6.4 -6 -8.6 -9C-5 -7.6 -3 -4 -1.6 2Z"/>
    <path d="M4 2C5 -1 6.4 -4 8.6 -6.4C5.6 -5.6 3.4 -2 1.6 2Z"/>
  </g>
  <path d="M0 -16C-0.6 -10 -0.4 -4 0.2 0" fill="none" stroke="#f0d6aa" stroke-width=".6" opacity=".8"/>
  <g fill="#6cc463" stroke="#1f5d2a" stroke-width=".3"><path d="M0.8 -12C3 -14 4.6 -13 4 -11.6C3.4 -10.6 2 -11 0.8 -12Z"/></g>
  <g fill="#6b4a2a">${avRing(3, 0, (x, y, k) => `<circle cx="${nf(-6 + k * 6)}" cy="${nf(1.4 - (k % 2) * 1.6)}" r=".8"/>`, 0)}</g>`, { canvas: true });

// 泥晶: 打ち上げる泥の砲弾 (+x が前。後ろへしずくを引く)
defSVG("fx/gem_mud", [-10, -7, 18, 14], () => `<defs>${SV.rad("m", 1.4, -1.6, 6.4, [[0, "#b89a74"], [0.5, "#7a5a3a"], [1, "#3e2a18"]])}</defs>
  <path d="M-9 0C-6 -2 -3 -4.6 1 -5L1 5C-3 4.6 -6 2 -9 0Z" fill="#6b4a2a" opacity=".55"/>
  <circle cx="2" r="5.4" fill="url(#$m)" stroke="#2a1a0c" stroke-width=".55"/>
  <path d="M-0.6 -3C0.6 -4.2 2.6 -4.4 3.8 -3.6" fill="none" stroke="#e0c8a4" stroke-width=".8" stroke-linecap="round"/>
  <g fill="#5a3e24"><circle cx="-5" cy="-2.4" r=".9"/><circle cx="-7" cy="1.6" r=".7"/></g>`, { canvas: true });

// 泥晶: 泥の砲弾が落ちた所 (大きな泥しぶき)
defSVG("fx/gem_mudpop", GFW, () => `<defs>${SV.radBox("p", [[0, "#c8aa84", 0.75], [0.5, "#7a5a3a", 0.45], [1, "#3e2a18", 0]])}
  ${SV.lin("k", -3, -3, 3, 3, [[0, "#a8865e"], [1, "#4e3420"]])}</defs>
  <circle r="20" fill="url(#$p)"/>
  <path d="${avRing(9, 0, (x, y, k, a) => `${k ? "L" : "M"}${npt(a - 12, 9)}L${npt(a, 15 + (k % 3) * 2)}`, 0)}Z" fill="#6b4a2a" opacity=".7"/>
  <g fill="url(#$k)" stroke="#2a1a0c" stroke-width=".35">${avRing(8, 18, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(1.4 + (k % 3) * 0.6)}"/>`, 20)}</g>
  <circle r="5" fill="#d8bc94" opacity=".6"/>`, { canvas: true });

/* ---------- 宝石を見つけたときの豪華な演出 (ユーザーの指示。game/gem.js の gemBorns・render/gem-fx.js) ----------
   どれも色を持たない (白〜淡い紫) ので、どの宝石でも使える。キャンバスでは加算合成で重ねる */
const GFR = [-64, -64, 128, 128];   // 大きく広がるもの (半径 64)

// 放射する光条 (回しながら大きくする)。長短を交互に・根もとは細く
const gmRay = (a, L, w, r0) => {
  const t = a * Math.PI / 180, cx = Math.cos(t), cy = Math.sin(t);
  return `M${nf(cx * L)} ${nf(cy * L)}L${nf(cx * r0 - cy * w)} ${nf(cy * r0 + cx * w)}L${nf(cx * r0 + cy * w)} ${nf(cy * r0 - cx * w)}Z`;
};
defSVG("fx/gem_rays", GFR, () => `<defs>
  ${SV.lin("ry", 0, -62, 0, -6, [[0, "#ffffff", 0], [0.35, "#f1e6ff", 0.85], [1, "#ffffff", 0.95]])}
  ${SV.radBox("rc", [[0, "#ffffff", 0.9], [0.4, "#e7d8ff", 0.45], [1, "#b99aff", 0]])}</defs>
  <circle r="26" fill="url(#$rc)"/>
  <g fill="url(#$ry)">${avRing(16, 0, (x, y, k, a) => `<path d="${gmRay(a, k % 2 ? 36 : 62, k % 2 ? 2.2 : 3.6, 7)}"/>`, 0)}</g>
  <g fill="#ffffff" opacity=".9">${avRing(4, 0, (x, y, k, a) => `<path d="${gmRay(a, 60, 1.2, 14)}"/>`, 45)}</g>`, { canvas: true, dom: true });

// やわらかい光の球と二重の輪 (光条の下に重ねる)
defSVG("fx/gem_halo", GFR, () => `<defs>
  ${SV.radBox("hb", [[0, "#ffffff", 0.95], [0.22, "#f2e8ff", 0.6], [0.52, "#a98fff", 0.28], [1, "#8f7cff", 0]])}</defs>
  <circle r="62" fill="url(#$hb)"/>
  <circle r="38" fill="none" stroke="#f4ecff" stroke-width="1.6" opacity=".55"/>
  <circle r="50" fill="none" stroke="#c9b4ff" stroke-width="1" opacity=".4"/>
  <g fill="#ffffff">${avRing(12, 44, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${1 + (k % 3) * 0.7}" opacity="${0.5 + (k % 2) * 0.4}"/>`, 15)}</g>`, { canvas: true, dom: true });

// 小さなきらめき (四芒星。まわりで点滅させる)
defSVG("fx/gem_twinkle", [-10, -10, 20, 20], () => `<defs>${SV.radBox("tw", [[0, "#ffffff", 0.9], [1, "#ffffff", 0]])}</defs>
  <circle r="4.4" fill="url(#$tw)"/>
  <path d="M0 -9.6L1.5 -1.5L9.6 0L1.5 1.5L0 9.6L-1.5 1.5L-9.6 0L-1.5 -1.5Z" fill="#ffffff"/>`, { canvas: true, dom: true });
