"use strict";
/* =========================================================
   svg/gem-fx.js - 宝石 (ジェム) の専用エフェクトの絵

   どれもキャンバス用 (render/gem-fx.js が焼いて drawImage するだけ)。GEM_FX_ART の並びで使う。
   宝石の中身は「別の装備の得意技を 1 つ足す」ので、もとの装備と同じ絵は使い回す
   (水の弾 = fx/water_drop・砂の弾 = fx/sand_grain・雪玉 = fx/snow_ball・毒 = fx/spore_cloud …)。
   ここにあるのは、使い回せない **宝石だけの絵**:
     fx/gem_shine (宝石が出たきらめき) / fx/gem_coral (戻る刃) / fx/gem_ghost (化石の影) / fx/gem_bite (かじり跡) /
     fx/gem_bolt (雷の着弾) / fx/gem_flame (噴射の火) / fx/gem_crush (体当たり) / fx/gem_heal (若草の光) /
     fx/gem_ward (古代の守り) / fx/gem_vine (蔦。+x へ伸ばして描く)
   ========================================================= */

const GFB = [-20, -20, 40, 40];   // 広がるもの (半径 16 + 余白)

// 宝石が出たきらめき: 大きな四芒星・虹色の輪・小さなかけら
defSVG("fx/gem_shine", GFB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.35, "#dcc6ff", 0.6], [0.7, "#8f7cff", 0.25], [1, "#8f7cff", 0]])}
  ${SV.lin("s", -14, -14, 14, 14, [[0, "#ffffff"], [0.5, "#e6d8ff"], [1, "#b99aff"]])}</defs>
  <circle r="15" fill="url(#$g)"/>
  <path d="M0 -18L2.6 -2.6L18 0L2.6 2.6L0 18L-2.6 2.6L-18 0L-2.6 -2.6Z" fill="url(#$s)"/>
  <path d="M-11 -11L-1.6 -1.6L11 11L1.6 1.6Z" fill="#ffffff" opacity=".55"/>
  <circle r="16.4" fill="none" stroke="#e6d8ff" stroke-width=".9" opacity=".6"/>
  <g fill="#ffffff">${avRing(6, 12.4, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.7 + (k % 3) * 0.4}"/>`, 24)}</g>
  <circle r="3" fill="#ffffff"/>`, { canvas: true });

// 戻る刃 (珊瑚晶。+x が進む向き。回しながら描く)
defSVG("fx/gem_coral", [-5.6, -5.6, 11.2, 11.2], () => `<defs>${SV.lin("c", 0, -5, 0, 5, [[0, "#ffd7cf"], [0.45, "#ff8277"], [1, "#a8392f"]])}</defs>
  <g fill="url(#$c)" stroke="#7d261f" stroke-width=".4" stroke-linejoin="round">
    <path d="M0 -1.2C2.6 -4.6 4.6 -5.2 5.2 -4.2C5.6 -3.4 4.4 -1.8 1.6 0.6Z"/>
    <path d="M-1.2 0C-4.6 -2.6 -5.2 -4.6 -4.2 -5.2C-3.4 -5.6 -1.8 -4.4 0.6 -1.6Z"/>
    <path d="M0 1.2C-2.6 4.6 -4.6 5.2 -5.2 4.2C-5.6 3.4 -4.4 1.8 -1.6 -0.6Z"/>
    <path d="M1.2 0C4.6 2.6 5.2 4.6 4.2 5.2C3.4 5.6 1.8 4.4 -0.6 1.6Z"/>
  </g>
  <circle r="1.3" fill="#ffe7e0" stroke="#7d261f" stroke-width=".35"/>`, { canvas: true });

// 化石の影 (太古晶。+x が進む向き。骨の影がブロックを突き抜ける)
defSVG("fx/gem_ghost", [-10, -8, 20, 16], () => `<defs>${SV.lin("b", -9, 0, 9, 0, [[0, "#d8ccb0", 0.1], [0.4, "#e8e0c8", 0.75], [1, "#fffaf0", 0.95]])}
  ${SV.rad("h", 3, 0, 10, [[0, "#fff6d8", 0.55], [1, "#d8ccb0", 0]])}</defs>
  <ellipse cx="2" rx="9.6" ry="6.4" fill="url(#$h)"/>
  <g fill="url(#$b)">
    <path d="M9.4 -2.6C7 -4.6 3.6 -4.8 1 -3.6L-2 -4.6L-0.6 -2.4L-6.4 -4.2L-3.8 -1.4L-9.6 -1.8L-3.6 0.6L-9 2.6L-2.6 2.4L-5.4 5L0.2 2.4L-1 5.4L2.4 3C5.2 3.6 8.2 2.4 9.4 0.2Z"/>
  </g>
  <g stroke="#8f8468" stroke-width=".5" fill="none" opacity=".7"><path d="M1 -3.4C2.6 -1 2.6 1 1.2 3M4.6 -3.8V3.4"/></g>
  <circle cx="7.4" cy="-0.6" r="1.1" fill="#4a4336" opacity=".8"/>`, { canvas: true });

// かじり跡 (腐葉晶。歯のあと 2 列と、こぼれた土)
defSVG("fx/gem_bite", [-13, -13, 26, 26], () => `<defs>${SV.radBox("d", [[0, "#8a6a46", 0.6], [0.6, "#5c452c", 0.35], [1, "#5c452c", 0]])}</defs>
  <circle r="12" fill="url(#$d)"/>
  <g fill="#f3ead6" stroke="#6b5636" stroke-width=".5">
    ${avRing(5, 7.2, (x, y, k) => `<path d="M${nf(x)} ${nf(y - 2.2 - (k % 2) * 0.6)}L${nf(x + 1.8)} ${nf(y + 2.2)}L${nf(x - 1.8)} ${nf(y + 2.2)}Z"/>`, 196)}
    ${avRing(5, 7.2, (x, y, k) => `<path d="M${nf(x)} ${nf(y + 2.2 + (k % 2) * 0.6)}L${nf(x + 1.8)} ${nf(y - 2.2)}L${nf(x - 1.8)} ${nf(y - 2.2)}Z"/>`, 16)}
  </g>
  <g fill="#6b4f30">${avRing(7, 11, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.7 + (k % 3) * 0.4}"/>`, 11)}</g>`, { canvas: true });

// 雷の着弾 (浮雲晶。白熱の芯と、散る火花)
defSVG("fx/gem_bolt", [-15, -15, 30, 30], () => `<defs>${SV.radBox("f", [[0, "#ffffff"], [0.3, "#dff6ff", 0.85], [0.65, "#7df9ff", 0.4], [1, "#4aa8ff", 0]])}</defs>
  <circle r="13" fill="url(#$f)"/>
  <path d="M-2.4 -13L-6 -1.4H-1.6L-4.4 12L6.2 -2.6H1.2L4.4 -13Z" fill="#ffffff" opacity=".95"/>
  <g stroke="#bdfaff" stroke-width="1.1" stroke-linecap="round" opacity=".9">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 6 + (k % 2) * 1.4)}L${npt(a, 12 + (k % 3))}"/>`, 14)}</g>
  <circle r="3.4" fill="#ffffff"/>`, { canvas: true });

// 噴射の火 (炭火晶。+x が進む向き = 後ろへ伸びる炎)
defSVG("fx/gem_flame", [-4, -9, 22, 18], () => `<defs>${SV.lin("f", -2, 0, 17, 0, [[0, "#fff6d0"], [0.25, "#ffc34a"], [0.65, "#ff6a2a"], [1, "#8a2410", 0]])}
  ${SV.lin("i", -2, 0, 11, 0, [[0, "#ffffff"], [0.5, "#ffe9a8"], [1, "#ffb347", 0]])}</defs>
  <path d="M-3 0C-3 -4.6 0 -7.4 4 -8C9 -6 14 -3.4 17.4 0C14 3.4 9 6 4 8C0 7.4 -3 4.6 -3 0Z" fill="url(#$f)"/>
  <path d="M-2 0C-2 -2.6 0 -4.2 2.4 -4.6C5.6 -3.4 8.6 -1.8 11 0C8.6 1.8 5.6 3.4 2.4 4.6C0 4.2 -2 2.6 -2 0Z" fill="url(#$i)"/>
  <g fill="#ffd27a">${avRing(4, 0, (x, y, k) => `<circle cx="${nf(13 + k * 1.6)}" cy="${nf((k % 2 ? 1 : -1) * (2.4 + k * 0.6))}" r="${0.8 - k * 0.12}"/>`, 0)}</g>`, { canvas: true });

// 体当たり (堅岩晶。ひびと、飛び散る石の粉)
defSVG("fx/gem_crush", [-17, -17, 34, 34], () => `<defs>${SV.radBox("s", [[0, "#ffffff", 0.75], [0.45, "#cfd6de", 0.35], [1, "#8c9097", 0]])}</defs>
  <circle r="14" fill="url(#$s)"/>
  <g stroke="#f2f6fa" stroke-width="1.4" stroke-linecap="round" opacity=".85">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a, 3)}L${npt(a + 7, 8.6)}L${npt(a - 4, 14 + (k % 2) * 1.6)}"/>`, 8)}</g>
  <g fill="#9aa2ad">${avRing(9, 13.4, (x, y, k) => `<path d="M${nf(x)} ${nf(y)}l${1 + (k % 3) * 0.5} ${0.6 + (k % 2)}l-1.4 ${0.9 + (k % 3) * 0.3}Z"/>`, 19)}</g>
  <circle r="4" fill="#ffffff" opacity=".7"/>`, { canvas: true });

// 若草の光 (若草晶。耐久が戻るときに昇る葉)
defSVG("fx/gem_heal", [-15, -15, 30, 30], () => `<defs>${SV.radBox("g", [[0, "#f0ffd8", 0.7], [0.5, "#8fe06a", 0.3], [1, "#5fae3e", 0]])}</defs>
  <circle r="13" fill="url(#$g)"/>
  <g fill="#8fe06a" stroke="#2f7a28" stroke-width=".4">${avRing(6, 8.4, (x, y, k, a) => `<path d="M${nf(x)} ${nf(y)}Q${npt(a - 38, 4.4, x, y)} ${npt(a, 6.2, x, y)}Q${npt(a + 38, 4.4, x, y)} ${nf(x)} ${nf(y)}Z"/>`, 12)}</g>
  <g stroke="#f4ffd8" stroke-width="1" stroke-linecap="round" opacity=".8"><path d="M0 5.4V-6M0 -1.4L-3.4 -4.4M0 -3.6L3.4 -6.4"/></g>
  <g fill="#ffffff" opacity=".85">${avRing(4, 4.4, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".9"/>`, 45)}</g>`, { canvas: true });

// 古代の守り (古代晶。耐久が尽きても耐えた瞬間の壁)
defSVG("fx/gem_ward", GFB, () => `<defs>${SV.radBox("w", [[0.55, "#d9ceb4", 0], [0.78, "#f2e6c4", 0.45], [0.94, "#fffaea", 0.8], [1, "#fffaea", 0]])}
  ${SV.lin("r", 0, -16, 0, 16, [[0, "#fffaea"], [1, "#b8a27a"]])}</defs>
  <circle r="17" fill="url(#$w)"/>
  <g fill="none" stroke="url(#$r)" stroke-width="1.6" opacity=".9">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a - 24, 13.4)}A13.4 13.4 0 0 1 ${npt(a + 24, 13.4)}"/>`, 0)}</g>
  <g fill="#f6ecd2" opacity=".9">${avRing(6, 13.4, (x, y, k, a) => `<path d="M${npt(a, 16.4)}L${npt(a - 7, 11.6)}L${npt(a + 7, 11.6)}Z"/>`, 30)}</g>
  <circle r="6.4" fill="none" stroke="#fffaea" stroke-width="1.1" stroke-dasharray="2.2 1.8" opacity=".75"/>`, { canvas: true });

// 蔦 (蔦晶。+x へ伸びる。長さに合わせて x だけ伸ばして描く)
defSVG("fx/gem_vine", [0, -4.4, 16, 8.8], () => `<defs>${SV.lin("v", 0, 0, 16, 0, [[0, "#2f7a3c"], [0.5, "#4cb06a"], [1, "#9ae08a"]])}</defs>
  <path d="M0 0C3.4 -2.6 6.6 2.4 10 -0.6C12.4 -2.6 14.4 -1 16 0" fill="none" stroke="url(#$v)" stroke-width="1.7" stroke-linecap="round"/>
  <g fill="#6cc463" stroke="#1f5d2a" stroke-width=".3">
    <path d="M3.6 -1.8C4.6 -4.2 6.6 -4.4 7.4 -3.2C8 -2.2 6.4 -0.8 3.6 -1.8Z"/>
    <path d="M8.4 1.2C9.4 3.6 11.4 3.8 12.2 2.6C12.8 1.6 11.2 0.2 8.4 1.2Z"/>
  </g>
  <circle cx="16" r="1.5" fill="#9ae08a" stroke="#1f5d2a" stroke-width=".35"/>`, { canvas: true });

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
