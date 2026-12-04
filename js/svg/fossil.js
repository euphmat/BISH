"use strict";
/* =========================================================
   svg/fossil.js - 化石の SVG アセット (図鑑・博物館・化石ボット)

   化石 (ユーザーの指示: 種類ごとに集めて基地に飾る・全部そろうと何かが起きる・十分集めると古代の生き物がボットとしてよみがえる)。
   種類と部位は data/fossil.js の FOSSILS (三葉虫・アンモナイト・翼竜・ティラノ × 4 つの部位)。
     fos/<種類>       骨格の標本。引数 have = 見つけた部位のビット。無い部位は青写真 (青い点線の輪郭) だけ。glow = 太古の目覚めの金の光
     fos/museum       宇宙基地の上に浮かぶ化石の博物館 (柱と破風・4 つの陳列ケース・まんなかの台)。引数 on = 太古の目覚め (金の飾りとオーロラ)
     fos/glass        陳列ケースのガラスのつや (標本の上に重ねる)
     fos/egg          まんなかの太古の卵 (石の卵に琥珀の筋)。引数 on = かえった (割れて、金の光の中から小さな竜の頭骨がのぞく)
     equip/bot_<種類> 化石ボット (よみがえった古代の相棒。原点 = 体の中心・+x が前)。骨と石の体に、シアンの目と琥珀の「命の核」
                      (自機の色と、太古の琥珀)。動く部分はコマで焼く: 三葉虫の足 f・アンモナイトの腕 f・翼竜の翼 f・ティラノの足 f とあご (bot_rex_jaw)
     ui/fossil        図鑑のアイコン (アンモナイトの渦)
   座標: 博物館はワールド単位 (原点 = 床の中心。宇宙基地の中心から MUS_DY 上)。標本は [-40, -32, 80, 64] の中に描く
   骨の色: 象牙 #f3ead2 → #dccca4 → 影 #a8946a、輪郭 #6b5a3c。青写真 #5aa9ff
   ========================================================= */

const MUS_DY = -520;                       // 宇宙基地の中心から博物館の床の中心まで (上が −)
const MUS_HALF_W = 270, MUS_TOP = -160, MUS_BOT = 60;   // 博物館の大きさ (data/planet.js がまわりの雲を消すのに使う)
const MUS_CASE_X = [-200, -95, 95, 200];   // 陳列ケースの中心 (data/fossil.js の FOSSILS の順)
const MUS_CASE_Y = -46, MUS_CASE_HW = 44, MUS_CASE_HH = 48;   // ケースの中心の高さと、半分の幅・高さ
const MUS_SPEC_S = 0.98;                   // 標本の倍率 (ケースの中)
const MUS_EGG_Y = -40;                     // 太古の卵の中心

/* ---------- 骨格の標本 ----------
   部位ごとに { s: 形 (塗りと輪郭はまとめて付ける), d: 細部 (見つけた部位だけ。色は自分で持つ) } */
const BONE = "#6b5a3c";
// 渦巻き (アンモナイトの殻の中・ボット・アイコン): 中心 (cx, cy) から r0 → r1 まで turns 回
function fosSpiral(cx, cy, r0, r1, turns, n){
  let d = "";
  for (let k = 0; k <= n; k++){
    const t = k / n, a = t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t;
    d += (k ? "L" : "M") + (cx + Math.cos(a) * r).toFixed(2) + " " + (cy + Math.sin(a) * r).toFixed(2);
  }
  return d;
}
// 輪の上に並ぶ肋 (アンモナイトの隔壁)
function fosRibs(cx, cy, r0, r1, n, w, a0){
  let d = "";
  for (let k = 0; k < n; k++){
    const a = a0 + k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), px = -s * w, py = c * w;
    const x0 = cx + c * r0, y0 = cy + s * r0, x1 = cx + c * r1, y1 = cy + s * r1;
    d += `M${(x0 - px * 0.6).toFixed(2)} ${(y0 - py * 0.6).toFixed(2)}L${(x1 - px).toFixed(2)} ${(y1 - py).toFixed(2)}L${(x1 + px).toFixed(2)} ${(y1 + py).toFixed(2)}L${(x0 + px * 0.6).toFixed(2)} ${(y0 + py * 0.6).toFixed(2)}Z`;
  }
  return d;
}
// 背骨の骨 (点の列に丸を並べる)
function fosBeads(pts, r0, r1){
  let s = "";
  for (let k = 0; k < pts.length; k++){ const r = r0 + (r1 - r0) * k / Math.max(1, pts.length - 1); s += `<ellipse cx="${pts[k][0]}" cy="${pts[k][1]}" rx="${(r * 1.15).toFixed(2)}" ry="${r.toFixed(2)}"/>`; }
  return s;
}

const FOS_ART = {
  // 三葉虫 (上から見た形。頭が上)
  trilo: [
    { s: `<path d="M-17 -12C-18 -22 -10 -28 0 -28C10 -28 18 -22 17 -12L21 -1L14 -9.4L-14 -9.4L-21 -1Z"/>`,
      d: `<path d="M-15 -12.5Q0 -15 15 -12.5" stroke="${BONE}" stroke-width=".7" fill="none" opacity=".6"/>` },
    { s: `<path d="M-4.6 -26.4C-2 -27.8 2 -27.8 4.6 -26.4L5.6 -10.8L-5.6 -10.8Z"/><path d="M-12.6 -21C-9.6 -22.2 -8 -19 -8.6 -15.4C-10.6 -16 -12.6 -18 -12.6 -21Z"/><path d="M12.6 -21C9.6 -22.2 8 -19 8.6 -15.4C10.6 -16 12.6 -18 12.6 -21Z"/>`,
      d: `<g fill="${BONE}" opacity=".55"><circle cx="-10.6" cy="-18.6" r=".7"/><circle cx="-11.4" cy="-20.4" r=".6"/><circle cx="-9.6" cy="-17" r=".6"/><circle cx="10.6" cy="-18.6" r=".7"/><circle cx="11.4" cy="-20.4" r=".6"/><circle cx="9.6" cy="-17" r=".6"/></g>
        <path d="M-3.2 -22H3.2M-3.6 -18H3.6M-4 -14H4" stroke="${BONE}" stroke-width=".6" opacity=".5"/>` },
    { s: Array.from({ length: 8 }, (_, k) => { const y = -8.4 + k * 2.6, w = 17.4 - k * 0.9; return `<rect x="${-w}" y="${y}" width="${w * 2}" height="2.2" rx="1.1"/>`; }).join(""),
      d: `<path d="${Array.from({ length: 8 }, (_, k) => { const y = -8.4 + k * 2.6; return `M-5.4 ${y + 0.3}v1.6M5.4 ${y + 0.3}v1.6`; }).join("")}" stroke="${BONE}" stroke-width=".7" opacity=".7"/>` },
    { s: `<path d="M-13.4 12.6C-13.4 21 -6 26 0 26.6C6 26 13.4 21 13.4 12.6Z"/>`,
      d: `<path d="M-5 14v9M5 14v9M-10 15.5Q-6 19 -4.6 22M10 15.5Q6 19 4.6 22" stroke="${BONE}" stroke-width=".6" fill="none" opacity=".55"/>` },
  ],
  // アンモナイト (横から見た殻。口が左)
  ammo: [
    { s: `<path fill-rule="evenodd" d="M31 0A25 25 0 1 1 -19 0A25 25 0 1 1 31 0ZM22 0A16 16 0 1 0 -10 0A16 16 0 1 0 22 0Z"/>`,
      d: `<path d="M6 -24.4A24.4 24.4 0 0 1 30.2 -4" stroke="#fff8e6" stroke-width="1.2" fill="none" opacity=".5"/>` },
    { s: `<circle cx="6" cy="0" r="15.4"/>`,
      d: `<path d="${fosSpiral(6, 0, 1.2, 14.6, 2.6, 60)}" stroke="${BONE}" stroke-width="1" fill="none" opacity=".7"/><circle cx="6" cy="0" r="1.6" fill="${BONE}" opacity=".6"/>` },
    { s: `<path d="M-18 -6C-26 -12 -33 -11 -38 -7C-32 -8 -26 -7 -18 -2Z"/><path d="M-18.6 -1C-28 -3 -34 0 -38 4C-32 1.6 -26 1.4 -18.6 2.6Z"/><path d="M-18 4C-25 8 -29 13 -33 15C-27 13 -22 10 -16.6 7Z"/><path d="M-16.6 -9C-21 -16 -25 -19 -30 -20C-25 -17 -21 -13 -18.4 -6Z"/>`,
      d: `<g fill="${BONE}" opacity=".45"><circle cx="-30" cy="-8.4" r=".7"/><circle cx="-26" cy="-8.6" r=".7"/><circle cx="-31" cy="1.6" r=".7"/><circle cx="-27" cy=".9" r=".7"/></g>` },
    { s: `<path d="${fosRibs(6, 0, 16.4, 24.4, 16, 0.9, 0.2)}"/>`, d: "" },
  ],
  // 翼竜 (翼を広げた形。頭が右)
  ptera: [
    { s: `<path d="M9.6 -9.4C13.6 -12.6 20 -11.4 35 -7.2L14 -4.2C11.6 -4.2 9.4 -6 9.6 -9.4Z"/><path d="M10.6 -10.6L2.4 -20.4L14.6 -11.6Z"/><path d="M13 -5.4L30 -6.2L15 -2.6Z"/>`,
      d: `<circle cx="14" cy="-8.4" r="1.5" fill="#3a2f1e"/><path d="M17 -7.4L31 -7" stroke="${BONE}" stroke-width=".5" opacity=".6"/>` },
    { s: `<path d="M-4 -3C-12 -12 -24 -22 -39 -27C-31 -18 -22 -8 -8 3Z"/><path d="M2 -4C8 -14 15 -23 20 -30C21 -20 16 -9 7 2Z"/>`,
      d: `<path d="M-5 -2L-38 -26M-14 -6L-30 -11M-6 0L-22 -4M3 -3L19.6 -28.6M5 -1L16 -12" stroke="${BONE}" stroke-width=".8" fill="none" opacity=".7"/>` },
    { s: `<path d="M-9 -2.4C-7 -7 6 -7.6 9 -3.6C9 2.6 -6 5 -9 2Z"/><path d="M7 -4.8L11 -8.6L12.6 -6.6L8.6 -1.8Z"/>`,
      d: `<path d="M-5 -5.4Q-4 0 -5 3.4M-1.6 -6Q-.4 0 -1.4 4M1.8 -6Q3 0 2 3.8M5.2 -5.4Q6.2 -1 5.6 2.6" stroke="${BONE}" stroke-width=".7" fill="none" opacity=".65"/>` },
    { s: `<path d="M-6.4 2L-12.6 13L-10.4 13.8L-4 4Z"/><path d="M-1.4 3L-4.2 15.4L-2 15.6L1 4Z"/><path d="M-8.4 -.4L-22 3.6L-21.6 5.2L-8.4 2.2Z"/><path d="M-22.6 2.4l-3.4 1.8 3.8.9z"/>`,
      d: `<path d="M-13 13.4h3.6M-4.6 15.6h3.6" stroke="${BONE}" stroke-width=".9" stroke-linecap="round"/>` },
  ],
  // ティラノ (横から見た骨格。頭が右)
  rex: [
    { s: `<path d="M13.6 -19.4C19 -24.6 30 -23.6 36.4 -18C38.6 -15 37.6 -11.8 34 -11L20 -10C16.6 -10 13.6 -13 13.6 -19.4Z"/><path d="M18.4 -9.6L35.2 -9.6C33.6 -5.4 28 -4.4 21 -5.6Z"/>`,
      d: `<circle cx="23" cy="-17.4" r="2.4" fill="#3a2f1e"/><path d="M27.4 -19.4l4 -.6-1 3.4-3.6.6z" fill="#3a2f1e" opacity=".7"/>
        <path d="M22 -10.6l.8 1.6.8 -1.6M25 -10.6l.8 1.8.8 -1.8M28 -10.6l.8 1.8.8 -1.8M31 -10.8l.7 1.6.7 -1.6M23.4 -9.4l.7 -1.4.7 1.4M27 -9.4l.7 -1.5.7 1.5M30.4 -9.4l.6 -1.3.6 1.3" fill="#fffdf2" stroke="none"/>` },
    { s: fosBeads([[12.4, -15], [10, -12.2], [7, -10.4], [3.6, -9.6], [0, -9.2], [-3.6, -8.8], [-7, -8.2], [-10.6, -7], [-14.4, -5.4], [-18.4, -3.4], [-22.4, -1.2], [-26.4, 1], [-30.2, 3], [-34, 4.6], [-37.4, 6]], 2.3, 0.9)
        + `<path d="M7.6 -9.6C8.6 -4 7.2 .6 5 2.4C6.6 -.6 6.6 -5 5.6 -9.6Z"/><path d="M4 -8.8C5 -3 3.8 1.6 1.4 3.4C3 .2 3 -4.4 2 -8.8Z"/><path d="M.4 -8.4C1.4 -2.8 .2 1.8 -2.2 3.4C-.6 .4 -.6 -4.2 -1.6 -8.4Z"/>`,
      d: "" },
    { s: `<path d="M8.6 -4.4L12.8 -.6L14 -1.6L10.2 -5.6Z"/><path d="M12.6 -.8l1.8 1.6.6 -.8M13.2 -1.6l2 .6"/><path d="M6.6 -3.2L9.6 .8L10.6 0L7.8 -4Z"/>`,
      d: `<path d="M13.8 -.4l1.6 1.4M14 -1.8l2 .4" stroke="${BONE}" stroke-width=".7" stroke-linecap="round"/>` },
    { s: `<path d="M-8.6 -8.6C-2.4 -10 0 -4 -3 1.6L-5.4 11.6L-1.4 19.4L-8.4 19.6L-9.8 12L-11.4 -.4Z"/><path d="M-1.4 19L3.6 19.6L3.4 21.4L-2 21.2Z"/><path d="M-14 -5.6C-9.6 -6.6 -8 -2 -10.2 2.4L-11.6 11L-8.8 17.6L-14.2 17.8L-15.4 11L-16.4 0Z"/><path d="M-9 17.4L-4.8 18L-5 19.6L-9.4 19.4Z"/>`,
      d: `<path d="M-7 -4Q-5.4 -1 -6.6 2" stroke="${BONE}" stroke-width=".7" fill="none" opacity=".6"/>` },
  ],
};
function fosSpecimen(key, have, glow){
  const P = FOS_ART[key];
  let s = "", miss = "", det = "";
  for (let p = 0; p < P.length; p++){
    if (have & (1 << p)){ s += P[p].s; det += P[p].d; }
    else miss += P[p].s;
  }
  return `<defs>${SV.lin("b", 0, -30, 0, 30, [[0, "#fbf5e4"], [0.45, "#e6d8b4"], [1, "#b8a47a"]])}
      ${SV.radBox("g", [[0, "#ffd27a", 0.75], [1, "#ffd27a", 0]])}</defs>
    ${glow && s ? `<ellipse cx="0" cy="0" rx="44" ry="34" fill="url(#$g)"/>` : ""}
    ${miss ? `<g fill="#5aa9ff" fill-opacity=".07" stroke="#5aa9ff" stroke-width=".7" stroke-dasharray="2 1.6" stroke-opacity=".75">${miss}</g>` : ""}
    ${s ? `<g fill="url(#$b)" stroke="${BONE}" stroke-width=".9" stroke-linejoin="round">${s}</g>${det}` : ""}`;
}
for (const k in FOS_ART) defSVG("fos/" + k, [-42, -33, 84, 66], (a) => fosSpecimen(k, a.have | 0, !!a.glow), { canvas: true, dom: true });

/* ---------- 化石の博物館 (宇宙基地の上に浮かぶ) ----------
   石造りの正面: 6 本の柱・破風 (まんなかにアンモナイトの紋章)・4 つの陳列ケース (暗い背景。標本は render/museum.js が上に描く)・
   まんなかの卵の台。下は浮かぶ台座と 2 つの反重力の光 (宇宙基地と同じシアン)。on = 太古の目覚め (金の縁とオーロラ) */
defSVG("fos/museum", [-282, -166, 564, 236], (a) => {
  const on = !!a.on, gold = on ? "#ffd27a" : "#c9b48a";
  const colX = [-250, -147, -42, 42, 147, 250];
  let cols = "", cases = "";
  for (const x of colX) cols += `<rect x="${x - 9}" y="-104" width="18" height="122" fill="url(#$col)"/><rect x="${x - 12}" y="-108" width="24" height="6" rx="1" fill="${gold}"/><rect x="${x - 12}" y="16" width="24" height="5" rx="1" fill="#a99b80"/>
      <path d="M${x - 4.5} -100V14M${x + 4.5} -100V14" stroke="#b5a688" stroke-width="1.2" opacity=".7"/>`;
  for (const cx of MUS_CASE_X){
    const x0 = cx - MUS_CASE_HW, y0 = MUS_CASE_Y - MUS_CASE_HH;
    cases += `<rect x="${x0 - 3}" y="${y0 - 3}" width="${MUS_CASE_HW * 2 + 6}" height="${MUS_CASE_HH * 2 + 6}" rx="3" fill="#4a5a6a"/>
      <rect x="${x0}" y="${y0}" width="${MUS_CASE_HW * 2}" height="${MUS_CASE_HH * 2}" rx="1.5" fill="url(#$case)"/>
      <rect x="${x0 - 6}" y="${MUS_CASE_Y + MUS_CASE_HH + 3}" width="${MUS_CASE_HW * 2 + 12}" height="9" rx="1.5" fill="url(#$plinth)"/>
      <rect x="${cx - 9}" y="${MUS_CASE_Y + MUS_CASE_HH + 5.2}" width="18" height="4" rx="1" fill="${gold}" opacity=".85"/>
      <path d="M${x0 + 4} ${MUS_CASE_Y + MUS_CASE_HH - 2}h${MUS_CASE_HW * 2 - 8}" stroke="#7df9ff" stroke-width="1" opacity=".35"/>`;
  }
  return `<defs>
    ${SV.lin("wall", 0, -110, 0, 22, [[0, "#efe6d0"], [0.6, "#d9ccad"], [1, "#b6a785"]])}
    ${SV.lin("col", -9, 0, 9, 0, [[0, "#c8b994"], [0.35, "#fbf5e4"], [0.7, "#e3d6b6"], [1, "#a8996f"]])}
    ${SV.lin("roof", 0, -160, 0, -104, [[0, "#f6efdc"], [1, "#c9b993"]])}
    ${SV.lin("case", 0, -94, 0, 2, [[0, "#1a2636"], [1, "#0c131c"]])}
    ${SV.lin("plinth", 0, 0, 0, 12, [[0, "#d6c9a8"], [1, "#8d7f60"]])}
    ${SV.face("deck", 22, 46, "#eef4fa", "#a9bccd", "#5f7488")}
    ${SV.rad("grav", 0, 0, 16, [[0, "#e9ffff"], [0.4, "#7df9ff", 0.85], [1, "#7df9ff", 0]])}
    ${SV.rad("aur", 0, -60, 300, [[0, "#ffd27a", 0.4], [0.5, "#ff9fd0", 0.16], [1, "#7df9ff", 0]])}
  </defs>
  ${on ? `<ellipse cx="0" cy="-60" rx="300" ry="120" fill="url(#$aur)"/>` : ""}
  <circle cx="-180" cy="56" r="14" fill="url(#$grav)"/><circle cx="180" cy="56" r="14" fill="url(#$grav)"/>
  <path d="M-200 44L-160 44L-170 56L-190 56Z M160 44L200 44L190 56L170 56Z" fill="#3e4f60"/>
  <path d="M-266 22H266L254 44H-254Z" fill="url(#$deck)" stroke="#5f7488" stroke-width="1.2"/>
  <path d="M-250 36H250" stroke="#ffc83d" stroke-width="2" stroke-dasharray="8 6" opacity=".7"/>
  <rect x="-258" y="-104" width="516" height="126" fill="url(#$wall)"/>
  <path d="M-258 -60H258M-258 -20H258" stroke="#c4b591" stroke-width="1" opacity=".55"/>
  ${cols}
  <path d="M-272 -104H272L262 -114H-262Z" fill="${gold}"/>
  <path d="M-262 -114L0 -160L262 -114Z" fill="url(#$roof)" stroke="#a8996f" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M-232 -118L0 -152L232 -118" fill="none" stroke="${gold}" stroke-width="1.6" opacity=".8"/>
  <circle cx="0" cy="-130" r="12" fill="#2a2418" stroke="${gold}" stroke-width="2"/>
  <path d="${fosSpiral(0, -130, 1, 10, 2.2, 40)}" stroke="${gold}" stroke-width="1.6" fill="none"/>
  ${cases}
  <path d="M-30 22H30L24 -6H-24Z" fill="url(#$plinth)" stroke="#8d7f60" stroke-width="1"/>
  <ellipse cx="0" cy="-6" rx="24" ry="4" fill="#c9b993" stroke="${gold}" stroke-width="1.4"/>
  <ellipse cx="0" cy="-8" rx="16" ry="2.6" fill="#7df9ff" opacity="${on ? 0.6 : 0.3}"/>`;
}, { canvas: true, dom: true });

// 陳列ケースのガラスのつや (標本の上に重ねる)
defSVG("fos/glass", [-MUS_CASE_HW, -MUS_CASE_HH, MUS_CASE_HW * 2, MUS_CASE_HH * 2], () => `<defs>${SV.lin("gl", -44, -48, 44, 48, [[0, "#ffffff", 0.22], [0.35, "#ffffff", 0.04], [0.55, "#ffffff", 0.12], [1, "#ffffff", 0.02]])}</defs>
  <rect x="${-MUS_CASE_HW}" y="${-MUS_CASE_HH}" width="${MUS_CASE_HW * 2}" height="${MUS_CASE_HH * 2}" rx="1.5" fill="url(#$gl)" stroke="#bfefff" stroke-width="1.2" stroke-opacity=".5"/>
  <path d="M${-MUS_CASE_HW + 8} ${-MUS_CASE_HH + 4}L${-MUS_CASE_HW + 30} ${-MUS_CASE_HH + 4}L${-MUS_CASE_HW + 6} ${MUS_CASE_HH - 18}Z" fill="#ffffff" opacity=".08"/>`, { canvas: true });

/* ---------- 太古の卵 (博物館のまんなか) ----------
   石の卵に琥珀の筋 (中で何かが眠っている)。on = かえった: 上の殻が浮き、金の光の中から小さな竜の頭骨がのぞく */
defSVG("fos/egg", [-24, -34, 48, 58], (a) => {
  const on = !!a.on;
  const veins = `<path d="M-6 -14Q-2 -6 -7 2Q-4 8 -8 14M5 -18Q8 -8 3 -1Q7 6 4 15M-12 -2Q-8 0 -10 6" stroke="#ffb347" stroke-width="1.1" fill="none" opacity=".85"/>`;
  const shell = (top) => top
    ? `<path d="M-15 -6C-15 -22 -8 -30 0 -30C8 -30 15 -22 15 -6L10 -9L6 -4L1 -10L-4 -4L-8 -10Z" fill="url(#$egg)" stroke="#5a4c36" stroke-width="1"/>`
    : `<path d="M-15 -6L-8 -10L-4 -4L1 -10L6 -4L10 -9L15 -6C16 8 9 18 0 18C-9 18 -16 8 -15 -6Z" fill="url(#$egg)" stroke="#5a4c36" stroke-width="1"/>`;
  return `<defs>
    ${SV.lin("egg", -14, -30, 14, 18, [[0, "#d9cfb6"], [0.5, "#a89a7a"], [1, "#5f5340"]])}
    ${SV.radBox("halo", [[0, "#fff2c0", 0.95], [0.4, "#ffd27a", 0.55], [1, "#ffd27a", 0]])}
    ${SV.lin("sk", 0, -20, 0, 0, [[0, "#fffaf0"], [1, "#e0cd9c"]])}
  </defs>
  ${on ? `<circle cx="0" cy="-8" r="26" fill="url(#$halo)"/>` : ""}
  ${on ? `<g transform="translate(0 -12) rotate(-8)">${shell(true)}</g>
    <path d="M-7 -8C-6 -16 4 -18 9 -13L13 -12L9 -9C5 -6 -3 -4 -7 -8Z" fill="url(#$sk)" stroke="${BONE}" stroke-width=".8"/>
    <circle cx="2" cy="-12" r="1.4" fill="#7df9ff"/><path d="M-6 -14L-11 -20L-4 -16Z" fill="url(#$sk)" stroke="${BONE}" stroke-width=".6"/>`
    : `<path d="M-15 -6C-15 -22 -8 -30 0 -30C8 -30 15 -22 15 -6Z" fill="url(#$egg)"/>`}
  ${shell(false)}
  ${on ? "" : veins}
  ${SV.shine("M-10 -16Q-8 -24 -2 -26", 1.4, 0.5)}`;
}, { canvas: true, dom: true });

/* ---------- 化石ボット (原点 = 体の中心・+x が前。大きさはほかのボットと同じくらい: 幅 16〜26) ---------- */
const FB_DEFS = `${SV.lin("bn", 0, -8, 0, 8, [[0, "#fbf5e4"], [0.5, "#e2d3ad"], [1, "#a8946a"]])}
    ${SV.rad("eye", 0, 0, 1.4, [[0, "#f2ffff"], [0.45, "#7df9ff"], [1, "#0a4a66"]])}
    ${SV.radBox("core", [[0, "#fff2c0"], [0.45, "#ffb347"], [1, "#ffb347", 0]])}`;

// 三葉虫: 上から見た殻 (頭が +x)。足は 2 コマ (f)
defSVG("equip/bot_trilo", [-10.6, -9.4, 21.4, 18.8], (a) => {
  const f = a.f | 0;
  let legs = "", segs = "";
  for (let k = 0; k < 5; k++){
    const x = 3.2 - k * 2, sw = ((k + f) % 2 ? 1 : -1) * 0.9;
    legs += `<path d="M${x} -5.4L${x + sw} -8.4M${x} 5.4L${x - sw} 8.4"/>`;
  }
  for (let k = 0; k < 6; k++){ const x = 2.4 - k * 1.6; segs += `<path d="M${x} -6.2Q${x - 0.5} 0 ${x} 6.2"/>`; }
  return `<defs>${FB_DEFS}${SV.lin("sh", 0, -7, 0, 7, [[0, "#f5ecd4"], [0.5, "#cdbb92"], [1, "#8f7b55"]])}</defs>
    <g stroke="${BONE}" stroke-width=".7" stroke-linecap="round">${legs}</g>
    <path d="M9.4 0C9.4 -4.2 7.2 -7 3.6 -7.2L-5 -6.4C-8 -5.8 -9.8 -3 -9.8 0C-9.8 3 -8 5.8 -5 6.4L3.6 7.2C7.2 7 9.4 4.2 9.4 0Z" fill="url(#$sh)" stroke="${BONE}" stroke-width=".7"/>
    <path d="M3.6 -7.2L6.2 -8.6L4.4 -5.6M3.6 7.2L6.2 8.6L4.4 5.6" fill="#cdbb92" stroke="${BONE}" stroke-width=".5" stroke-linejoin="round"/>
    <g fill="none" stroke="${BONE}" stroke-width=".55" opacity=".7">${segs}</g>
    <path d="M8.4 -1.6Q9.4 0 8.4 1.6L-8 1.2Q-9 0 -8 -1.2Z" fill="#e8dcbc" stroke="${BONE}" stroke-width=".45"/>
    <path d="M7 0H-7.6" stroke="#ffb347" stroke-width=".7" opacity=".85"/>
    <circle cx="5.4" cy="-3.2" r="1.15" fill="url(#$eye)"/><circle cx="5.4" cy="3.2" r="1.15" fill="url(#$eye)"/>
    ${SV.shine("M6.6 -5.6Q2 -6.6 -3 -5.8", 0.7, 0.6)}`;
}, { canvas: true, dom: true });

// アンモナイト: 横から見た巻き貝の殻 (口が +x)。腕は 2 コマ (f)
defSVG("equip/bot_ammo", [-9.6, -8.8, 21.4, 17.6], (a) => {
  const f = a.f | 0, w = f ? 1 : -1;
  return `<defs>${FB_DEFS}${SV.rad("sh", -2.6, -2.6, 9, [[0, "#fff6dc"], [0.55, "#ddc79a"], [1, "#9c8058"]])}</defs>
    <g fill="#d9c49a" stroke="${BONE}" stroke-width=".45" stroke-linejoin="round">
      <path d="M6.2 -1.6C8.6 -3 10.4 ${-3.4 + w * 0.6} 11.6 ${-2.2 + w}C10.2 -2.2 8.6 -1.6 6.6 -.4Z"/>
      <path d="M6.6 0C9 ${0.4 - w * 0.4} 10.8 ${1 + w * 0.6} 11.4 ${2.4 - w * 0.4}C10 1.8 8.6 1.4 6.4 1.2Z"/>
      <path d="M6 1.6C7.8 3 8.8 ${4.4 + w * 0.5} 9 ${5.8 - w * 0.3}C7.8 4.8 6.8 3.8 5.4 2.6Z"/>
    </g>
    <circle cx="-1" cy="0" r="7.6" fill="url(#$sh)" stroke="${BONE}" stroke-width=".7"/>
    <path d="${fosRibs(-1, 0, 4.6, 7.4, 12, 0.32, 0.3)}" fill="#b89c6c" opacity=".75"/>
    <path d="${fosSpiral(-1, 0, 0.4, 4.4, 1.8, 30)}" stroke="${BONE}" stroke-width=".55" fill="none"/>
    <circle cx="-1" cy="0" r="1.1" fill="url(#$core)"/>
    <path d="M4.2 -5.6C7 -4.4 7.4 3.4 4.4 5.4C5.6 2 5.6 -2.4 4.2 -5.6Z" fill="#c8b083" stroke="${BONE}" stroke-width=".45"/>
    <circle cx="6.4" cy="-2.6" r="1.2" fill="url(#$eye)"/>
    ${SV.shine("M-6.4 -3Q-4.6 -6.6 -.4 -7", 0.8, 0.6)}`;
}, { canvas: true, dom: true });

// 翼竜: 横から見た姿 (頭が +x)。翼は 3 コマ (f: 0 = 上・1 = 横・2 = 下)
defSVG("equip/bot_ptera", [-15, -13, 30, 25], (a) => {
  const f = a.f | 0, ty = [-11.6, -2.4, 9][f], tx = [-6, -12.4, -7][f], mx = [-2.6, -6.4, -3][f], my = [-5.6, -0.6, 4.6][f];
  const wing = (o) => `<path d="M1.2 -.6L${tx + o} ${ty}Q${mx - 1 + o} ${my + 1.2} -4.4 1.6Z" fill="url(#$wg)" stroke="${BONE}" stroke-width=".55" stroke-linejoin="round" opacity="${o ? 0.55 : 1}"/>
      <path d="M1.2 -.6L${tx + o} ${ty}" stroke="#f3ead2" stroke-width=".8" stroke-linecap="round" opacity="${o ? 0.55 : 1}"/>`;
  return `<defs>${FB_DEFS}${SV.lin("wg", 0, -12, 0, 10, [[0, "#e8d8b2", 0.95], [1, "#b49a6a", 0.85]])}</defs>
    ${wing(3.2)}
    <path d="M-5.2 .6L-10.6 1.8L-10.4 2.6L-5 1.6Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".4"/>
    <path d="M-5.6 -.4C-4 -2.8 2.6 -3 4.4 -1.4C4.8 1 1.6 2.6 -1.8 2.4C-4 2.2 -5.8 1.2 -5.6 -.4Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".6"/>
    <path d="M-2.4 -2Q-2 0 -2.6 1.8M0 -2.4Q.4 0 0 2" stroke="${BONE}" stroke-width=".45" fill="none" opacity=".7"/>
    <circle cx="-1.2" cy="0" r=".9" fill="url(#$core)"/>
    <path d="M-2.4 2.2L-3.6 5L-2.8 5.2L-1.6 2.4M.6 2.2L0 5.2L.8 5.2L1.4 2.4" stroke="${BONE}" stroke-width=".55" fill="none" stroke-linecap="round"/>
    <path d="M3.6 -1.8L6 -3.6L6.8 -2.6L4.4 -.6Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".4"/>
    <path d="M5.4 -3.8C6.6 -5.4 9 -5 14.6 -3.2L7.6 -1.8C6.2 -1.8 5 -2.6 5.4 -3.8Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".55" stroke-linejoin="round"/>
    <path d="M6 -4.4L1.6 -8.6L7.6 -4.6Z" fill="#e2d3ad" stroke="${BONE}" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M7 -2.4L12.4 -2.6" stroke="${BONE}" stroke-width=".35" opacity=".7"/>
    <circle cx="7.4" cy="-3.6" r=".85" fill="url(#$eye)"/>
    ${wing(0)}`;
}, { canvas: true, dom: true });

// ティラノ: 横から見た骨格 (頭が +x)。足は 2 コマ (f)。下あごは別 (bot_rex_jaw。かむときに開く)
defSVG("equip/bot_rex", [-13.6, -10.6, 27.4, 21], (a) => {
  const f = a.f | 0, l1 = f ? 1.2 : -1, l2 = -l1;
  const leg = (x, s, o) => `<path d="M${x} 0.6C${x + 2.4} 0 ${x + 2.6} 2.6 ${x + 1.4} 4.4L${x + 0.6 + s} 7.6L${x + 2.6 + s} 8.6L${x - 0.6 + s} 8.8L${x - 1.2 + s} 7.4L${x - 1.4} 3.2Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".5" stroke-linejoin="round" opacity="${o}"/>`;
  return `<defs>${FB_DEFS}</defs>
    ${leg(-2.6, l2, 0.6)}
    <path d="M-3.4 -1.4L-8 .4L-12.6 2.6L-12.8 1.8L-8.4 -.8L-4 -3.2Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M-4.6 -2.6C-3.4 -4.4 2.6 -5 4.6 -3.4C5.4 -1.2 3.6 1.4 .4 1.8C-2.6 2 -5 .2 -4.6 -2.6Z" fill="#1c1812" opacity=".35"/>
    <path d="M-4.4 -3C-2 -5 3 -5.2 4.8 -3.6M3.6 -3.8Q4.2 -1 2.6 1.2M1.4 -4.4Q2 -1.4 .6 1.4M-.8 -4.4Q-.2 -1.6 -1.4 1.2M-2.8 -4Q-2.2 -1.6 -3.2 .6" stroke="#f3ead2" stroke-width=".7" fill="none" stroke-linecap="round"/>
    <path d="M-4.4 -3C-2 -5 3 -5.2 4.8 -3.6" stroke="${BONE}" stroke-width=".35" fill="none"/>
    <circle cx=".8" cy="-1.6" r="1.1" fill="url(#$core)"/>
    <path d="M3.8 -2.6L6 .2L6.6 -.2L4.8 -3" stroke="#f3ead2" stroke-width=".6" fill="none" stroke-linecap="round"/>
    ${leg(-1.2, l1, 1)}
    <path d="M4 -4.4L6.6 -6.2L7.4 -5.2L5 -3.2Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".4"/>
    <path d="M6 -7C7.6 -9.6 11.6 -9.6 13.4 -7.6C14.2 -6.4 13.8 -5.2 12.6 -4.8L7.8 -4.6C6.4 -4.6 5.6 -5.6 6 -7Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".55" stroke-linejoin="round"/>
    <circle cx="9.2" cy="-7.2" r="1" fill="url(#$eye)"/>
    <path d="M10.6 -8.2l1.4 -.2-.4 1.2-1.2.2z" fill="#3a2f1e" opacity=".7"/>
    <path d="M8.6 -4.8l.3.7.3-.7M10.2 -4.8l.3.7.3-.7M11.8 -4.9l.3.6.3-.6" fill="#fffdf2"/>`;
}, { canvas: true, dom: true });
// ティラノの下あご (付け根 = 原点。+x へのびる。かむときに回して開く: render/art.js)
defSVG("equip/bot_rex_jaw", [-0.6, -0.8, 7.6, 2.8], () => `<defs>${FB_DEFS}</defs>
    <path d="M0 0L6.8 0C6.2 1.4 4.4 1.8 1.4 1.6Z" fill="url(#$bn)" stroke="${BONE}" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M2.2 0l.3 -.6.3.6M3.8 0l.3 -.6.3.6M5.4 0l.3 -.6.3.6" fill="#fffdf2"/>`, { canvas: true, dom: true });

// 図鑑のアイコン: 金の縁の中のアンモナイトの渦 (UI。24x24)
defSVG("ui/fossil", [0, 0, 24, 24], `<circle cx="12" cy="12" r="9.4" fill="#2a2418" stroke="#e9d9b0" stroke-width="1.6"/>
  <path d="${fosSpiral(12, 12, 0.8, 8, 2.3, 44)}" stroke="#f3ead2" stroke-width="1.7" fill="none" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="1.3" fill="#ffb347"/>`, { dom: true });
