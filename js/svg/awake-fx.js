"use strict";
/* =========================================================
   svg/awake-fx.js - 覚醒の攻撃の追加効果の絵 (ユーザーの指示: 攻撃のグラフィックも足して、ユーザーへの喜びを)

   どれもキャンバス用 (render/awake-fx.js が焼いて drawImage するだけ)。game/awake.js の AWK_FX と同じ番号の並び (AWK_FX_ART) で使う
     広がって消えるもの (半径 16 ≒ 効果の半径。描くときに大きさを合わせる):
       fx/awk_shock (ドリルの衝撃波) / awk_splash (水しぶき) / awk_h2 (水素爆発) / awk_nova (絶対零度) / awk_whirl (つむじ風) / awk_dune (砂丘崩し) /
       awk_drum (雷神の太鼓) / awk_quake (地響き・余震) / awk_crack (大地割り) / awk_gold (黄金の実) / awk_petal (花吹雪) / awk_acidhit (酸がはじける)
     しばらく残るもの (半径 16): awk_storm (砂嵐) / awk_pool (渦潮) / awk_blizzard (吹雪) / awk_rain (にわか雨。+y が星の中心の向き) / awk_juice (果汁)
     飛ぶもの (+x が進む向き。半径 4 ≒ 弾の半径): awk_aqua (アクアキャノン) / awk_leaf (木の葉手裏剣) / awk_slash (大輪斬) / awk_pearl (真珠) /
       awk_icicle (つらら) / awk_acid (酸の唾) / awk_rock (破片) / awk_pod (胞子袋)
     awk_goldfruit = 黄金の実のボムの後ろの光
     化石ボットの進化: awk_sonic (共鳴音波) / awk_trilo (カンブリア爆発の三葉虫。+x が進む向き) / awk_bubble・awk_pop (泡ぶく) / awk_gulp (一気飲み) /
       awk_shell (殻の砲弾) / awk_snatch (つかみ取り) / awk_wind (追い風) / awk_frenzy (狩りの昂り) / awk_stomp (地鳴りの足音) / awk_roar (暴君の咆哮)
     awk_lux = 覚醒 1 回ごとの豪華さ (どの効果の絵にも重ねる光の粒。伸びた分だけ濃く)
   ========================================================= */

// 円の上の n 個の点に、同じ形 (str(x, y, k)) を並べる
const avRing = (n, r, str, a0) => { let s = ""; for (let k = 0; k < n; k++){ const a = (a0 || 0) + k * 360 / n, [x, y] = npt(a, r).split(" "); s += str(+x, +y, k, a); } return s; };
// らせん (中心から外へ。渦・竜巻)
function avSpiral(r0, r1, turns, a0){
  let d = "";
  const n = Math.ceil(turns * 16);
  for (let k = 0; k <= n; k++){ const q = k / n; d += (k ? "L" : "M") + npt(a0 + q * turns * 360, r0 + (r1 - r0) * q); }
  return d;
}
const FXB = [-20, -20, 40, 40];   // 広がるもの・残るもののviewBox (半径 16 + 余白)

// ドリルの衝撃波: 白熱の輪と、外へ飛ぶ土の筋
defSVG("fx/awk_shock", FXB, () => `<defs>${SV.radBox("g", [[0.55, "#ffe08a", 0], [0.8, "#ffb347", 0.55], [0.92, "#ffffff", 0.9], [1, "#ffffff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g stroke="#ffd27a" stroke-width="1.1" stroke-linecap="round">${avRing(10, 0, (x, y, k, a) => `<path d="M${npt(a, 10 + (k % 3))}L${npt(a, 17 + (k % 2) * 1.5)}"/>`, 9)}</g>
  <g fill="#8c5a34">${avRing(8, 15, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.8 + (k % 3) * 0.35}"/>`, 25)}</g>`, { canvas: true });
// 水しぶき (大きな王冠)
defSVG("fx/awk_splash", FXB, () => `<defs>${SV.radBox("s", [[0, "#ffffff", 0.9], [0.5, "#8fd2ff", 0.55], [1, "#3a8ee6", 0]])}</defs>
  <circle r="13" fill="url(#$s)"/><circle r="11" fill="none" stroke="#cfeeff" stroke-width="1.2" opacity=".8"/>
  <g fill="#8fd2ff" stroke="#1d5fc0" stroke-width=".3">${avRing(12, 14.5, (x, y, k) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx="${1.1 + (k % 2) * 0.6}" ry="${0.8 + (k % 3) * 0.3}"/>`, 8)}</g>
  <g fill="#ffffff">${avRing(6, 7, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".7"/>`, 30)}</g>`, { canvas: true });
// アクアキャノン: 渦を巻く大きな水の玉と尾
defSVG("fx/awk_aqua", [-9, -6, 15, 12], () => `<defs>${SV.lin("t", -9, 0, 2, 0, [[0, "#6cc0ff", 0], [1, "#6cc0ff", 0.8]])}${SV.rad("b", 1, -1.4, 5.4, [[0, "#ffffff"], [0.35, "#9ad8ff"], [0.75, "#3a8ee6"], [1, "#0d3e8a"]])}</defs>
  <path d="M-8.6 0C-5 -1.6 -2 -3.4 1.4 -3.6V3.6C-2 3.4 -5 1.6 -8.6 0Z" fill="url(#$t)"/>
  <circle cx="1.4" r="4.2" fill="url(#$b)" stroke="#0d3e8a" stroke-width=".35"/>
  <path d="${avSpiral(0.4, 3.2, 1.3, 0).replace(/(-?\d+\.\d+) (-?\d+\.\d+)/g, (m, x, y) => `${nf(+x + 1.4)} ${y}`)}" stroke="#e4f6ff" stroke-width=".45" fill="none" opacity=".85"/>
  <ellipse cx="2.4" cy="-2" rx="1.2" ry=".6" fill="#ffffff" opacity=".9"/>`, { canvas: true });
// 水素爆発: 白い芯・青白い炎の舌・衝撃の輪
defSVG("fx/awk_h2", FXB, () => {
  const tongues = avRing(9, 0, (x, y, k, a) => `<path d="M${npt(a - 14, 6)}Q${npt(a - 4, 13)} ${npt(a, 16 + (k % 3) * 1.4)}Q${npt(a + 4, 13)} ${npt(a + 14, 6)}Z"/>`, 12);
  return `<defs>${SV.radBox("o", [[0, "#ffffff"], [0.3, "#d6f6ff", 0.95], [0.6, "#6cc0ff", 0.7], [1, "#5a3ae0", 0]])}${SV.rad("f", 0, 0, 17, [[0, "#ffffff"], [0.4, "#bff0ff"], [0.75, "#7a8cff"], [1, "#7a5ae0", 0.4]])}</defs>
    <circle r="17.5" fill="none" stroke="#bff8ff" stroke-width="1.4" opacity=".7"/>
    <g fill="url(#$f)" opacity=".85">${tongues}</g><circle r="11" fill="url(#$o)"/><circle r="4.4" fill="#ffffff"/>
    <g fill="#ffffff">${avRing(8, 15, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.5 + (k % 2) * 0.4}"/>`, 3)}</g>`;
}, { canvas: true });
// 絶対零度: 氷のとげが放射状に・大きな雪の結晶・霜の輪
defSVG("fx/awk_nova", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.45, "#b8f0ff", 0.55], [1, "#5fd4ff", 0]])}${SV.radBox("s", [[0, "#ffffff"], [0.5, "#bdeeff"], [1, "#4fb4e0"]])}</defs>
  <circle r="17" fill="url(#$g)"/>
  <g fill="url(#$s)" stroke="#2f86b8" stroke-width=".3" stroke-linejoin="round">${avRing(12, 0, (x, y, k, a) => `<path d="M${npt(a - 6, 5)}L${npt(a, 12 + (k % 2) * 4)}L${npt(a + 6, 5)}Z"/>`, 0)}</g>
  <circle r="16.5" fill="none" stroke="#ffffff" stroke-width=".8" stroke-dasharray="2 1.4" opacity=".75"/>${natFlake(6.4, 0.8, "#ffffff", 0.95)}<circle r="1.6" fill="#ffffff"/>`, { canvas: true });
// 木の葉手裏剣 (回る。4 枚の葉)
defSVG("fx/awk_leaf", [-5.4, -5.4, 10.8, 10.8], () => `<defs>${SV.lin("f", 0, -5, 0, 5, [[0, "#d2f7a4"], [0.4, "#62c252"], [1, "#164d22"]])}</defs>
  <g fill="url(#$f)" stroke="#123d1b" stroke-width=".3">${avRing(4, 0, (x, y, k, a) => `<path d="M0 0Q${npt(a - 30, 3)} ${npt(a, 5)}Q${npt(a + 30, 2)} 0 0Z"/>`, 0)}</g>
  <circle r="1" fill="#ffd24a" stroke="#5e3c02" stroke-width=".25"/>`, { canvas: true });
// つむじ風: 渦の筋と舞う葉
defSVG("fx/awk_whirl", FXB, () => `<defs>${SV.radBox("g", [[0, "#e8ffd8", 0.5], [0.7, "#a8e88a", 0.2], [1, "#a8e88a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round"><path d="${avSpiral(3, 15.5, 1.1, 0)}" stroke="#ffffff" stroke-width="1.2" opacity=".85"/><path d="${avSpiral(3, 14, 1.1, 120)}" stroke="#c8f09a" stroke-width=".9" opacity=".8"/><path d="${avSpiral(3, 15, 1.1, 240)}" stroke="#ffffff" stroke-width=".7" opacity=".7"/></g>
  <g fill="#5fae3e" stroke="#1f5a22" stroke-width=".25">${avRing(5, 12, (x, y, k, a) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx="1.6" ry=".7" transform="rotate(${nf(a + 70)} ${nf(x)} ${nf(y)})"/>`, 15)}</g>`, { canvas: true });
// 大輪斬: 金の縁の葉の刃が輪になって回る (半径 4 の弾として描く大きさ = 刃の輪の半径)
defSVG("fx/awk_slash", [-5.4, -5.4, 10.8, 10.8], () => `<defs>${SV.radBox("g", [[0.5, "#c8f08a", 0], [0.8, "#c8f08a", 0.5], [1, "#c8f08a", 0]])}${SV.lin("f", 0, -5, 0, 5, [[0, "#f4ffd8"], [0.4, "#7fd06a"], [1, "#1f5a22"]])}</defs>
  <circle r="5.2" fill="url(#$g)"/>
  <g fill="url(#$f)" stroke="#ffd24a" stroke-width=".22" stroke-linejoin="round">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 2.4)}Q${npt(a + 18, 4.2)} ${npt(a + 40, 5)}Q${npt(a + 22, 3.4)} ${npt(a + 4, 2)}Z"/>`, 0)}</g>
  <circle r="2.3" fill="none" stroke="#ffd24a" stroke-width=".4"/>`, { canvas: true });
// 砂嵐: 砂の渦の帯と砂つぶ
defSVG("fx/awk_storm", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff0c0", 0.65], [0.6, "#d8b060", 0.4], [1, "#a07830", 0]])}</defs>
  <circle r="16.5" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round"><path d="${avSpiral(2, 15.5, 1.4, 0)}" stroke="#a07830" stroke-width="2" opacity=".55"/><path d="${avSpiral(2, 14, 1.4, 180)}" stroke="#fff0c0" stroke-width="1.2" opacity=".75"/><path d="${avSpiral(5, 15, 1, 90)}" stroke="#c9a24e" stroke-width="1" opacity=".7"/></g>
  <g fill="#7a5a22">${avRing(14, 11, (x, y, k) => `<circle cx="${nf(x * (0.6 + (k % 3) * 0.25))}" cy="${nf(y * (0.6 + (k % 3) * 0.25))}" r="${0.4 + (k % 2) * 0.3}"/>`, 7)}</g>`, { canvas: true });
// 砂丘崩し: 砂の噴き上がり
defSVG("fx/awk_dune", FXB, () => {
  const blob = natBlob(Array.from({ length: 16 }, (_, k) => [k * 22.5, 12 + (k % 2 ? 3 : -1) + Math.sin(k * 1.9) * 1.2]));
  return `<defs>${SV.rad("p", -2, -3, 15, [[0, "#fff6d8", 0.95], [0.5, "#e0bf68", 0.8], [1, "#9a7630", 0.5]])}</defs>
    <path d="${blob}" fill="url(#$p)" stroke="#7a5a22" stroke-width=".7"/>
    <g fill="#c9a24e" stroke="#7a5a22" stroke-width=".2">${avRing(10, 16.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.8 + (k % 3) * 0.4}"/>`, 11)}</g>
    <path d="M-9 2Q-4 -5 0 -1Q4 -6 9 1" stroke="#fff6d8" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>`;
}, { canvas: true });
// 真珠 (半径 4)
defSVG("fx/awk_pearl", [-4.6, -4.6, 9.2, 9.2], () => `<defs>${SV.rad("p", -1.2, -1.2, 4.6, [[0, "#ffffff"], [0.45, "#fff0f4"], [0.8, "#e0c4da"], [1, "#9a7fa6"]])}</defs>
  <circle r="4.4" fill="#ffc2e0" opacity=".3"/><circle r="3.4" fill="url(#$p)" stroke="#6e1526" stroke-width=".3"/><circle cx="-1.2" cy="-1.2" r="1" fill="#ffffff"/>`, { canvas: true });
// 渦潮: 青い渦と白い泡
defSVG("fx/awk_pool", FXB, () => `<defs>${SV.radBox("w", [[0, "#06264a", 0.75], [0.45, "#1d5fc0", 0.55], [0.85, "#6cc0ff", 0.35], [1, "#6cc0ff", 0]])}</defs>
  <circle r="16.5" fill="url(#$w)"/>
  <g fill="none" stroke-linecap="round"><path d="${avSpiral(1.5, 15.5, 1.6, 0)}" stroke="#e4f6ff" stroke-width="1.1" opacity=".85"/><path d="${avSpiral(1.5, 14, 1.6, 120)}" stroke="#8fd2ff" stroke-width=".9" opacity=".8"/><path d="${avSpiral(1.5, 15, 1.6, 240)}" stroke="#ffffff" stroke-width=".6" opacity=".65"/></g>
  <g fill="#ffffff" opacity=".85">${avRing(10, 14.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.5 + (k % 3) * 0.3}"/>`, 0)}</g>`, { canvas: true });
// つらら (+x が先)
defSVG("fx/awk_icicle", [-6, -2.6, 11, 5.2], () => `<defs>${SV.lin("i", 0, -2, 0, 2, AV_ICE)}</defs>
  <path d="M-5.4 -1.9L4.6 0L-5.4 1.9Q-6 0 -5.4 -1.9Z" fill="url(#$i)" stroke="#2f86b8" stroke-width=".3" stroke-linejoin="round"/>
  <path d="M-4.6 -1L3.4 0" stroke="#ffffff" stroke-width=".4" opacity=".85"/>${natGlint(-3, -.4, 1.2)}`, { canvas: true });
// 吹雪: 白い渦と雪の結晶
defSVG("fx/awk_blizzard", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.7], [0.6, "#c6e4ff", 0.4], [1, "#8fabd0", 0]])}</defs>
  <circle r="16.5" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round"><path d="${avSpiral(2, 15.5, 1.3, 0)}" stroke="#ffffff" stroke-width="1.4" opacity=".9"/><path d="${avSpiral(2, 14, 1.3, 180)}" stroke="#bfe0ff" stroke-width="1" opacity=".8"/></g>
  ${avRing(5, 10, (x, y, k) => `<g transform="translate(${nf(x)} ${nf(y)}) rotate(${k * 17})">${natFlake(1.8, 0.35, "#ffffff", 0.95)}</g>`, 20)}
  <g fill="#ffffff">${avRing(9, 14.6, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.45 + (k % 2) * 0.3}"/>`, 7)}</g>`, { canvas: true });
// にわか雨: 上に小さな雨雲、下 (+y = 星の中心の向き) へ雨の筋
defSVG("fx/awk_rain", FXB, () => `<defs>${SV.lin("c", 0, -18, 0, -8, [[0, "#e4edf7"], [1, "#7a8796"]])}${SV.lin("r", 0, -8, 0, 16, [[0, "#9ad8ff", 0.9], [1, "#9ad8ff", 0]])}</defs>
  <g stroke="url(#$r)" stroke-width=".8" stroke-linecap="round">${Array.from({ length: 9 }, (_, k) => `<path d="M${nf(-12 + k * 3)} ${-8 + (k % 3) * 1.5}L${nf(-13.4 + k * 3)} ${14 - (k % 2) * 3}"/>`).join("")}</g>
  <g fill="url(#$c)" stroke="#5a6a7c" stroke-width=".5"><circle cx="-7" cy="-11" r="4.4"/><circle cx="0" cy="-13.6" r="5.4"/><circle cx="7" cy="-11.2" r="4.2"/><rect x="-11" y="-11.4" width="22" height="4.6" rx="2.3"/></g>
  <g fill="#9ad8ff">${avRing(5, 15, (x, y, k) => `<ellipse cx="${nf(x * 0.8)}" cy="${nf(Math.abs(y) * 0.4 + 12)}" rx="1.2" ry=".4"/>`, 0)}</g>`, { canvas: true });
// 雷神の太鼓: 雷を帯びた太鼓の輪 (半径 16 = 輪の半径)
defSVG("fx/awk_drum", FXB, () => `<defs>${SV.radBox("g", [[0.7, "#c79bff", 0], [0.9, "#c79bff", 0.5], [1, "#c79bff", 0]])}</defs>
  <circle r="17" fill="url(#$g)"/><circle r="16" fill="none" stroke="#ffd24a" stroke-width=".8" stroke-dasharray="3 2"/>
  ${avRing(6, 16, (x, y) => `<g transform="translate(${nf(x)} ${nf(y)})"><circle r="2.4" fill="#7a1a1a" stroke="#ffd24a" stroke-width=".6"/><circle r="1.2" fill="#c0302a"/><path d="M-1.8 -2.6L-.6 -1L-1.4 -.6L0 1.6" stroke="#ffffff" stroke-width=".4" fill="none"/></g>`, 0)}
  <g stroke="${SHIP_CYAN}" stroke-width=".6" fill="none">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a + 30, 13.5)}L${npt(a + 26, 16)}L${npt(a + 34, 15.6)}L${npt(a + 30, 18.4)}"/>`, 0)}</g>`, { canvas: true });
// 酸の唾 (+x が進む向き)
defSVG("fx/awk_acid", [-6, -3, 9.6, 6], () => `<defs>${SV.rad("a", 1, -.8, 3.4, [[0, "#f4ffd0"], [0.4, "#b6f03c"], [1, "#3a7a10"]])}</defs>
  <path d="M-5.6 0C-3.4 -.8 -1.2 -2.2 1 -2.2A2.2 2.2 0 0 1 1 2.2C-1.2 2.2 -3.4 .8 -5.6 0Z" fill="url(#$a)" stroke="#2a5a0a" stroke-width=".3"/>
  <circle cx="-2.6" cy=".8" r=".5" fill="#b6f03c"/><ellipse cx="1.6" cy="-1" rx=".8" ry=".4" fill="#ffffff" opacity=".85"/>`, { canvas: true });
// 酸がはじける: 黄緑のしぶきと泡
defSVG("fx/awk_acidhit", FXB, () => {
  const blob = natBlob(Array.from({ length: 12 }, (_, k) => [k * 30, 10 + (k % 2 ? 3 : -1.5)]));
  return `<defs>${SV.rad("a", -2, -2, 14, [[0, "#f4ffd0", 0.95], [0.5, "#b6f03c", 0.8], [1, "#3a7a10", 0.5]])}</defs>
    <path d="${blob}" fill="url(#$a)" stroke="#2a5a0a" stroke-width=".6"/>
    <g fill="none" stroke="#f4ffd0" stroke-width=".5">${avRing(7, 7, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${1 + (k % 3) * 0.5}"/>`, 15)}</g>
    <g fill="#b6f03c">${avRing(9, 15.5, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.6 + (k % 2) * 0.5}"/>`, 5)}</g>`;
}, { canvas: true });
// 地響き: 土色の衝撃の輪と、飛ぶ岩のかけら
defSVG("fx/awk_quake", FXB, () => `<defs>${SV.radBox("g", [[0.45, "#c9a070", 0], [0.8, "#8c5a34", 0.55], [0.93, "#ffe0b0", 0.75], [1, "#8c5a34", 0]])}</defs>
  <circle r="16.5" fill="url(#$g)"/><circle r="9" fill="none" stroke="#5a3720" stroke-width="1" opacity=".55"/>
  <g fill="#6e4a2c" stroke="#2e1a0e" stroke-width=".3" stroke-linejoin="round">${avRing(9, 14.5, (x, y, k) => `<path d="M${nf(x - 1.2)} ${nf(y)}L${nf(x)} ${nf(y - 1.3)}L${nf(x + 1.3)} ${nf(y - 0.2)}L${nf(x + 0.4)} ${nf(y + 1.1)}Z"/>`, 20)}</g>`, { canvas: true });
// 破片 (回る岩のかけら)
defSVG("fx/awk_rock", [-4.4, -4.4, 8.8, 8.8], () => `<defs>${SV.rad("r", -1, -1.2, 4.6, [[0, "#d19a66"], [0.5, "#6e4a2c"], [1, "#2e1a0e"]])}</defs>
  <path d="M-3.6 -.8L-1.4 -3.4L2.2 -2.8L3.8 .4L1.6 3.4L-2.4 2.8Z" fill="url(#$r)" stroke="#1a0e06" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M-2.6 -1.2L-1.2 -2.6L1.6 -2.2" stroke="#ffe0b0" stroke-width=".4" fill="none" opacity=".7"/>`, { canvas: true });
// 大地割り: 赤く光る割れ目が走る
defSVG("fx/awk_crack", FXB, () => {
  let d = "";
  for (let k = 0; k < 6; k++){ const a = k * 60 + (k % 2) * 14; d += `M0 0L${npt(a + 8, 5.5)}L${npt(a - 6, 10)}L${npt(a + 5, 16)}`; }
  return `<defs>${SV.radBox("g", [[0, "#ffd27a", 0.75], [0.5, "#ff6a1a", 0.35], [1, "#8c2a0a", 0]])}</defs>
    <circle r="16" fill="url(#$g)"/>
    <path d="${d}" stroke="#2e0a04" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" stroke="#ff8a2a" stroke-width="1.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" stroke="#fff0a0" stroke-width=".4" fill="none" stroke-linejoin="round"/><circle r="3" fill="#fff0a0"/>`;
}, { canvas: true });
// 果汁: 赤い果汁の水たまりと、しずく
defSVG("fx/awk_juice", FXB, () => {
  const blob = natBlob(Array.from({ length: 14 }, (_, k) => [k * 25.7, 13 + (k % 2 ? 2.4 : -1.2) + Math.sin(k * 2.3)]));
  return `<defs>${SV.rad("j", -3, -3, 16, [[0, "#ffd0c4", 0.85], [0.4, "#ff5a68", 0.65], [1, "#a01828", 0.45]])}</defs>
    <path d="${blob}" fill="url(#$j)" stroke="#8c1620" stroke-width=".6"/>
    <g fill="none" stroke="#ffe0e4" stroke-width=".55" opacity=".85">${avRing(6, 8, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${1.2 + (k % 3) * 0.6}"/>`, 25)}</g>
    <g fill="#3a1608">${avRing(5, 5, (x, y, k, a) => `<ellipse cx="${nf(x)}" cy="${nf(y)}" rx=".9" ry=".45" transform="rotate(${nf(a)} ${nf(x)} ${nf(y)})"/>`, 10)}</g>`;
}, { canvas: true });
// 黄金の実がはじける: 金の光の筋ときらめき
defSVG("fx/awk_gold", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.35, "#fff1a0", 0.8], [0.7, "#ffc21a", 0.4], [1, "#ffc21a", 0]])}</defs>
  <g fill="#ffd24a" opacity=".85">${avRing(12, 0, (x, y, k, a) => `<path d="M${npt(a - 4, 4)}L${npt(a, 16 + (k % 2) * 2.5)}L${npt(a + 4, 4)}Z"/>`, 0)}</g>
  <circle r="11" fill="url(#$g)"/>${natGlint(0, 0, 6, 0.95)}
  ${avRing(6, 13, (x, y, k) => natGlint(x, y, 1.2 + (k % 2) * 0.6, 0.9), 15)}`, { canvas: true });
// 黄金の実のボムの後ろの光 (半径 4 のボムに合わせる)
defSVG("fx/awk_goldfruit", [-10, -10, 20, 20], () => `<defs>${SV.radBox("g", [[0, "#fff6c8", 0.9], [0.45, "#ffd24a", 0.45], [1, "#ffc21a", 0]])}</defs>
  <circle r="10" fill="url(#$g)"/>${avRing(4, 7.4, (x, y, k) => natGlint(x, y, 1.3, 0.9), 45)}`, { canvas: true });
// 胞子袋 (飛ぶ。落ちたところで毒の雲)
defSVG("fx/awk_pod", [-4.4, -4.4, 8.8, 8.8], () => `<defs>${SV.rad("p", -1, -1, 4.4, [[0, "#d8fff9"], [0.4, "#5fe6d6"], [1, "#073b36"]])}</defs>
  <circle r="4.2" fill="#3fd6c6" opacity=".3"/><ellipse rx="3.2" ry="2.8" fill="url(#$p)" stroke="#04221f" stroke-width=".3"/>
  <g fill="#c4f03c"><circle cx="-1" cy="-.6" r=".45"/><circle cx="1" cy=".4" r=".4"/><circle cx="0" cy="1.5" r=".35"/></g>`, { canvas: true });
// 花吹雪: 花びらが渦になって吸い込む
defSVG("fx/awk_petal", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffd0e6", 0.6], [0.6, "#f07aa8", 0.2], [1, "#f07aa8", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><path d="${avSpiral(3, 15.5, 1, 0)}" stroke="#ffe0ee" stroke-width=".8" fill="none" opacity=".75"/>
  <g fill="#ff9cc6" stroke="#c24a7c" stroke-width=".25">${avRing(12, 0, (x, y, k, a) => { const r = 5 + k * 0.9, [px, py] = npt(a + k * 9, r).split(" "); return `<path d="M0 -1.2Q1 -.2 0 1.2Q-1 -.2 0 -1.2Z" transform="translate(${px} ${py}) rotate(${nf(a + 40)})"/>`; }, 0)}</g>`, { canvas: true });

/* ---------- 掘り進んだ先の素材の武器 (導線ドリル・プリズム砲・苔の灯・岩盤ハンマー) ---------- */
// 過電流: 青白い電気がはじける (稲妻の筋が外へ)
defSVG("fx/awk_volt", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.95], [0.3, "#c8fbff", 0.75], [0.7, "#3fdcff", 0.3], [1, "#3fdcff", 0]])}</defs>
  <circle r="12" fill="url(#$g)"/>
  <g fill="none" stroke-linejoin="round">${avRing(7, 0, (x, y, k, a) => { const d = dpZig(+npt(a, 3).split(" ")[0], +npt(a, 3).split(" ")[1], +npt(a + 8, 15.5).split(" ")[0], +npt(a + 8, 15.5).split(" ")[1], 4, 1.4, k); return `<path d="${d}" stroke="#7df9ff" stroke-width="1.6" opacity=".45"/><path d="${d}" stroke="#ffffff" stroke-width=".55"/>`; }, 10)}</g>
  ${natGlint(0, 0, 5, 1)}`, { canvas: true });
// 虹の欠片: 7 色の三角のかけらが外へ
defSVG("fx/awk_prism", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.4, "#efe6ff", 0.45], [1, "#b99aff", 0]])}</defs>
  <circle r="10" fill="url(#$g)"/>
  ${DP_RAINBOW.map((c, k) => { const a = k / 7 * 360 + 12; return `<path d="M${npt(a - 7, 7)}L${npt(a, 15.5)}L${npt(a + 7, 7)}Z" fill="${c}" stroke="#ffffff" stroke-width=".35" opacity=".9"/>`; }).join("")}
  ${natGlint(0, 0, 5.4, 1)}`, { canvas: true });
// 残光: 光が残る (虹の輪が重なる、やわらかい光)
defSVG("fx/awk_afterglow", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.75], [0.35, "#f3ecff", 0.4], [1, "#c6b2ff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>${DP_RAINBOW.map((c, k) => `<circle r="${nf(7 + k * 1.1)}" fill="none" stroke="${c}" stroke-width=".55" opacity=".45"/>`).join("")}
  ${natGlint(0, 0, 3.4, 0.9)}`, { canvas: true });
// 流星落とし: 尾を引いて落ちる岩盤 (+x が進む向き)
defSVG("fx/awk_meteor", [-14, -6, 20, 12], () => `<defs>${SV.lin("t", -14, 0, 2, 0, [[0, "#ff5a1a", 0], [0.6, "#ff9a3a", 0.55], [1, "#fff0b0", 0.9]])}${SV.lin("r", 0, -4, 0, 4, DP_ROCK)}</defs>
  <path d="M-13.6 0C-8 -2.4 -3 -4.2 1.4 -4.2V4.2C-3 4.2 -8 2.4 -13.6 0Z" fill="url(#$t)"/>
  <path d="${natBlob([[0, 4], [60, 3.4], [120, 3.8], [180, 3.2], [240, 3.8], [300, 3.4]]).replace(/(-?\d+\.\d+) (-?\d+\.\d+)/g, (m, x, y) => `${nf(+x + 1.6)} ${y}`)}" fill="url(#$r)" stroke="#0e0c14" stroke-width=".4"/>
  <path d="M.4 -1.6L2 0L1 1.6" stroke="#ffb347" stroke-width=".5" fill="none"/>`, { canvas: true });
// 流星が落ちた所: 岩と土ぼこりの輪
defSVG("fx/awk_crater", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff0b0", 0.8], [0.3, "#ff9a3a", 0.5], [0.65, "#6a5a7a", 0.4], [1, "#2a2438", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="13" fill="none" stroke="#c4b8d8" stroke-width="1.4" opacity=".5"/>
  <g fill="#4a4558" stroke="#15131c" stroke-width=".35">${avRing(9, 13.5, (x, y, k) => `<path d="M${nf(x - 1.3)} ${nf(y)}L${nf(x)} ${nf(y - 1.4 - (k % 2) * 0.6)}L${nf(x + 1.3)} ${nf(y + 0.4)}L${nf(x + 0.2)} ${nf(y + 1.3)}Z"/>`, 7)}</g>`, { canvas: true });
// 苔の芽吹き: 双葉がぱっと開き、胞子が舞う
defSVG("fx/awk_sprout", FXB, () => `<defs>${SV.radBox("g", [[0, "#f4ffb0", 0.8], [0.5, "#9aff5a", 0.35], [1, "#3fd17a", 0]])}${SV.lin("l", 0, -12, 0, 0, [[0, "#d8ff8a"], [1, "#3f8a24"]])}</defs>
  <circle r="14" fill="url(#$g)"/>
  <path d="M0 2Q.6 -3 0 -6" stroke="#4f9a2a" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  <path d="M0 -6C-3 -10 -8 -9 -9 -6C-6 -4.4 -2.6 -4.6 0 -6Z" fill="url(#$l)" stroke="#2a5a14" stroke-width=".4"/>
  <path d="M0 -6C3 -10 8 -9 9 -6C6 -4.4 2.6 -4.6 0 -6Z" fill="url(#$l)" stroke="#2a5a14" stroke-width=".4"/>
  <g fill="#f4ff9a">${avRing(8, 11, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${0.6 + (k % 3) * 0.3}"/>`, 20)}</g>`, { canvas: true });
// 大振り: 鎖を伸ばした大きな輪の風切り
defSVG("fx/awk_swing", FXB, () => `<defs>${SV.radBox("g", [[0.7, "#c4b8d8", 0], [0.9, "#c4b8d8", 0.35], [1, "#c4b8d8", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round">${avRing(3, 0, (x, y, k, a) => `<path d="M${npt(a, 15)}A15 15 0 0 1 ${npt(a + 80, 15)}" stroke="#efe8ff" stroke-width="1.6" opacity=".75"/><path d="M${npt(a + 10, 13)}A13 13 0 0 1 ${npt(a + 60, 13)}" stroke="#a49cbc" stroke-width=".8" opacity=".6"/>`, 0)}</g>`, { canvas: true });

/* ---------- 化石ボットの進化 (game/fossil-bot.js。三葉虫・アンモナイト・翼竜・ティラノ) ---------- */
// ギザギザの輪 (咆哮の音の波)
const afZig = (r, n, amp) => { let d = ""; for (let k = 0; k < n; k++) d += (k ? "L" : "M") + npt(k * 360 / n, r + (k % 2 ? amp : -amp)); return d + "Z"; };
// 共鳴音波: シアンの音の輪がはじける (削った列の奥のブロック)
defSVG("fx/awk_sonic", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffffff", 0.9], [0.25, "#bffcff", 0.6], [0.6, "#7df9ff", 0.25], [1, "#7df9ff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke="#7df9ff"><circle r="6" stroke-width="1.2" opacity=".9"/><circle r="10.5" stroke-width=".9" opacity=".6"/><circle r="14.5" stroke-width=".6" opacity=".35"/></g>
  <path d="M0 -4L4 0L0 4L-4 0Z" fill="#ffffff" opacity=".85"/>
  <g stroke="#e9ffff" stroke-width=".6" stroke-linecap="round">${avRing(8, 0, (x, y, k, a) => `<path d="M${npt(a, 7.5)}L${npt(a, 9.5)}"/>`, 22.5)}</g>`, { canvas: true });
// カンブリア爆発: 泳いでいく小さな琥珀の三葉虫 (+x が進む向き。シアンの尾を引く)
defSVG("fx/awk_trilo", [-6.4, -4.4, 11.4, 8.8], () => `<defs>${SV.lin("t", -6.4, 0, -1, 0, [[0, "#7df9ff", 0], [1, "#7df9ff", 0.6]])}${SV.lin("b", 0, -3, 0, 3, [[0, "#fff3d0"], [0.5, "#ffcf6a"], [1, "#b07a2a"]])}</defs>
  <path d="M-6.4 0L-1 -2.2L-1 2.2Z" fill="url(#$t)"/>
  <path d="M1.6 -2.4L2 -3.6M0 -2.6L.2 -3.8M-1.6 -2.4L-1.6 -3.6M1.6 2.4L2 3.6M0 2.6L.2 3.8M-1.6 2.4L-1.6 3.6" stroke="#5a4320" stroke-width=".4" stroke-linecap="round"/>
  <path d="M4.4 0C4.4 -2 3.4 -3 1.6 -3L-2.4 -2.6C-3.6 -2.2 -4 -1 -4 0C-4 1 -3.6 2.2 -2.4 2.6L1.6 3C3.4 3 4.4 2 4.4 0Z" fill="url(#$b)" stroke="#5a4320" stroke-width=".4"/>
  <path d="M1.4 -2.6Q1 0 1.4 2.6M-.4 -2.6Q-.8 0 -.4 2.6M-2 -2.4Q-2.4 0 -2 2.4" stroke="#7a5a28" stroke-width=".3" fill="none"/>
  <path d="M3.6 0H-3.4" stroke="#7df9ff" stroke-width=".55"/>
  <circle cx="2.8" cy="-1.3" r=".55" fill="#7df9ff"/><circle cx="2.8" cy="1.3" r=".55" fill="#7df9ff"/>`, { canvas: true });
// 泡ぶく: のぼっていく泡 (半径 4)
defSVG("fx/awk_bubble", [-5, -5, 10, 10], () => `<defs>${SV.rad("g", -1.2, -1.4, 4.8, [[0, "#ffffff", 0.9], [0.35, "#cfeeff", 0.35], [0.8, "#5aa9ff", 0.25], [1, "#2a6ad8", 0.7]])}</defs>
  <circle r="4" fill="url(#$g)" stroke="#bfe6ff" stroke-width=".35"/>
  <path d="M-2.4 -1.2A2.8 2.8 0 0 1 -.6 -2.8" stroke="#ffffff" stroke-width=".7" fill="none" stroke-linecap="round"/>
  <circle cx="1.6" cy="1.8" r=".5" fill="#ffffff" opacity=".6"/>`, { canvas: true });
// 泡がはじける・殻の砲弾がはじける: 白い輪としずく
defSVG("fx/awk_pop", FXB, () => `<defs>${SV.radBox("g", [[0, "#e9f6ff", 0], [0.55, "#9fd4ff", 0.25], [0.8, "#5aa9ff", 0.45], [1, "#5aa9ff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/><circle r="12" fill="none" stroke="#ffffff" stroke-width="1" opacity=".7"/>
  <g fill="#cfeeff" stroke="#3f8ad8" stroke-width=".3">${avRing(10, 14, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(0.9 + (k % 3) * 0.45)}"/>`, 9)}</g>
  <g fill="#ffffff">${avRing(6, 8, (x, y) => `<circle cx="${nf(x)}" cy="${nf(y)}" r=".6"/>`, 30)}</g>`, { canvas: true });
// 一気飲み: 水が渦を巻いて吸い込まれる (内へ縮む: render/awake-fx.js)
defSVG("fx/awk_gulp", FXB, () => `<defs>${SV.radBox("g", [[0, "#0a2a66", 0.9], [0.35, "#2a6ad8", 0.6], [0.75, "#5aa9ff", 0.3], [1, "#5aa9ff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round">${[0, 120, 240].map(a => `<path d="${avSpiral(1.5, 15, 1.1, a)}" stroke="#cfeeff" stroke-width=".9" opacity=".7"/>`).join("")}</g>
  <g fill="#e9f6ff">${avRing(8, 11, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(0.5 + (k % 2) * 0.4)}"/>`, 15)}</g>`, { canvas: true });
// 殻の砲弾: 回るアンモナイトの殻 (半径 4。シアンの光の縁)
defSVG("fx/awk_shell", [-5.2, -5.2, 10.4, 10.4], () => `<defs>${SV.rad("s", -1.2, -1.2, 5, [[0, "#fffbea"], [0.5, "#f2d79a"], [1, "#9c7a3c"]])}${SV.radBox("a", [[0.6, "#7df9ff", 0], [0.85, "#7df9ff", 0.5], [1, "#7df9ff", 0]])}</defs>
  <circle r="5.2" fill="url(#$a)"/>
  <circle r="4" fill="url(#$s)" stroke="#5a4320" stroke-width=".35"/>
  <path d="${avSpiral(0.3, 3.6, 2, 0)}" stroke="#7a5a28" stroke-width=".4" fill="none"/>
  <g stroke="#b8924a" stroke-width=".25">${avRing(10, 0, (x, y, k, a) => `<path d="M${npt(a, 2.6)}L${npt(a, 3.9)}"/>`, 0)}</g>
  <circle r=".7" fill="#ffb347"/>`, { canvas: true });
// つかみ取り: かぎ爪の 3 本の筋
defSVG("fx/awk_snatch", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff6c8", 0.55], [0.5, "#ffd27a", 0.2], [1, "#ffd27a", 0]])}</defs>
  <circle r="14" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round">${[-5, 0, 5].map(o => { const d = `M${nf(-11 + o * 0.3)} ${-9 + o}Q0 ${-2 + o} ${nf(11 + o * 0.3)} ${7 + o}`; return `<path d="${d}" stroke="#ffd27a" stroke-width="2.4" opacity=".45"/><path d="${d}" stroke="#ffffff" stroke-width=".9"/>`; }).join("")}</g>`, { canvas: true });
// 追い風: 船のまわりを吹く風の筋
defSVG("fx/awk_wind", FXB, () => `<defs>${SV.radBox("g", [[0.5, "#e9fbff", 0], [0.85, "#bfe9ff", 0.18], [1, "#bfe9ff", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke-linecap="round">${avRing(4, 0, (x, y, k, a) => `<path d="M${npt(a, 15)}A15 15 0 0 1 ${npt(a + 55, 15)}" stroke="#ffffff" stroke-width="1.1" opacity=".7"/><path d="M${npt(a + 20, 11)}A11 11 0 0 1 ${npt(a + 60, 11)}" stroke="#bfe9ff" stroke-width=".7" opacity=".6"/>`, 0)}</g>`, { canvas: true });
// 狩りの昂り: ティラノのまわりに燃え立つ赤い気
defSVG("fx/awk_frenzy", FXB, () => `<defs>${SV.radBox("g", [[0, "#ffcf8a", 0], [0.45, "#ff7a3a", 0.35], [0.8, "#ff3a2a", 0.25], [1, "#ff3a2a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="#ffb347" opacity=".75">${avRing(9, 0, (x, y, k, a) => `<path d="M${npt(a - 6, 10)}L${npt(a, 15.5 - (k % 2) * 2)}L${npt(a + 6, 10)}Z"/>`, 0)}</g>`, { canvas: true });
// 地鳴りの足音: 土ぼこりの輪と、割れ目と、はねる石
defSVG("fx/awk_stomp", FXB, () => `<defs>${SV.radBox("g", [[0, "#e8d8b2", 0], [0.55, "#b49a6a", 0.3], [0.85, "#8a6a44", 0.45], [1, "#8a6a44", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g stroke="#5a4320" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round" fill="none">${avRing(6, 0, (x, y, k, a) => `<path d="M${npt(a, 2)}L${npt(a + 8, 7)}L${npt(a - 4, 11)}"/>`, 15)}</g>
  <g fill="#7a6a54" stroke="#2a2418" stroke-width=".3">${avRing(8, 14, (x, y) => `<path d="M${nf(x - 1)} ${nf(y)}L${nf(x)} ${nf(y - 1.2)}L${nf(x + 1.1)} ${nf(y + 0.3)}L${nf(x)} ${nf(y + 1)}Z"/>`, 10)}</g>`, { canvas: true });
// 暴君の咆哮: ギザギザの音の波が 3 重に広がる
defSVG("fx/awk_roar", FXB, () => `<defs>${SV.radBox("g", [[0, "#fff0b0", 0], [0.6, "#ffb347", 0.2], [0.9, "#ff7a3a", 0.35], [1, "#ff7a3a", 0]])}</defs>
  <circle r="16" fill="url(#$g)"/>
  <g fill="none" stroke-linejoin="round">${[7, 11, 15].map((r, q) => `<path d="${afZig(r, 28 + q * 8, 0.8)}" stroke="${q ? "#ffd27a" : "#ffffff"}" stroke-width="${nf(1.4 - q * 0.3)}" opacity="${nf(0.9 - q * 0.2)}"/>`).join("")}</g>`, { canvas: true });
/* 覚醒 1 回ごとの豪華さ (ユーザーの指示: 1 回覚醒するごとに少しずつ豪華に): どの効果の絵にも重ねる光の粒。
   やわらかい光の輪と、まわりにきらめく 4 本の光の星 (大小 2 重)。白と淡い金なので、どの色の効果に重ねてもなじむ (render/awake-fx.js が明るく重ねる) */
const avStar = (x, y, r, w) => `<path d="M${nf(x)} ${nf(y - r)}Q${nf(x + w)} ${nf(y - w)} ${nf(x + r)} ${nf(y)}Q${nf(x + w)} ${nf(y + w)} ${nf(x)} ${nf(y + r)}Q${nf(x - w)} ${nf(y + w)} ${nf(x - r)} ${nf(y)}Q${nf(x - w)} ${nf(y - w)} ${nf(x)} ${nf(y - r)}Z"/>`;
defSVG("fx/awk_lux", FXB, () => `<defs>${SV.radBox("g", [[0.45, "#fff6d8", 0], [0.78, "#ffe7a3", 0.22], [0.9, "#ffffff", 0.32], [1, "#ffffff", 0]])}</defs>
  <circle r="17" fill="url(#$g)"/>
  <g fill="#ffffff">${avRing(6, 14.5, (x, y, k) => avStar(x, y, k % 2 ? 1.6 : 2.6, k % 2 ? 0.3 : 0.45), 15)}</g>
  <g fill="#ffe7a3" opacity=".85">${avRing(6, 10.5, (x, y, k) => avStar(x, y, k % 2 ? 1.1 : 1.5, 0.25), 45)}</g>
  <g fill="#ffffff" opacity=".7">${avRing(12, 17, (x, y, k) => `<circle cx="${nf(x)}" cy="${nf(y)}" r="${nf(0.35 + (k % 3) * 0.2)}"/>`, 7)}</g>`, { canvas: true });
