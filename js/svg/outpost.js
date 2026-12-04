"use strict";
/* =========================================================
   svg/outpost.js - 増設基地の SVG アセット (キャンバスに焼いて描く: render/outpost.js)

   増設基地 (ユーザーの指示: 上の宇宙基地には手を加えず、惑星の左・右・下に基地を増やす。石と鉄で建てる)。
   座標はワールド単位 (ブロック 1 辺 = 24)。原点 = 発着台の中心 (自機が入港する所)。
   **+y が惑星の側 (下)、−y が宇宙の側 (上)**。ゲームの中では惑星の外を向くように回して描く (render/outpost.js)
     out/station   基地の本体: 左 = 格納庫のサイロ (中の量は窓のバーで出す: render/outpost.js) / 右 = 管制塔とパラボラ /
                   上 = 屋根のトラス (基地ごとの色の帯) / 下 = 甲板と、浮かせる 2 つの反重力の脚。引数 c = 基地の色
     out/shuttle   輸送便 (サイロの素材を宇宙基地の倉庫へ運ぶ小さな運び屋。+x が前)。引数 c = 基地の色
     out/site      まだ建てていない場所の目印 (青写真の枠と、建設予定のブイ)
   大きさ: 横 OUT_HALF_W × 2・上 OUT_TOP 〜 下 OUT_BOT。この中に入ると入港 (game/outpost.js)。壁は無い (どこからでも入れる)
   色: 白銀の船体 + 濃紺のパネル + シアンの灯 (自機・宇宙基地と同じ) + 基地ごとの色の帯 (西 = 緑・東 = 橙・南 = 青)
   ========================================================= */

const OUT_HALF_W = 150, OUT_TOP = -150, OUT_BOT = 70;   // 増設基地の大きさ (原点からの距離。data/planet.js が場所を決めるのに使う)
const OUT_SILO_X = -117, OUT_SILO_Y0 = -78, OUT_SILO_Y1 = 10, OUT_SILO_W = 12;   // サイロの窓 (中の量のバー: render/outpost.js)
const OUT_SHUTTLE_Y = -132;                                                       // 輸送便が休む所 (屋根の上)
const OUT_BEACON = [118, -146];                                                   // 管制塔の頂の灯
const OUT_COLORS = ["#57e39a", "#ff9f43", "#5aa9ff"];                             // 基地ごとの色 (西・東・南。屋根の帯・格納庫のバー・ミニマップ・アイコン)

defSVG("out/station", [-156, -152, 312, 228], (a) => {
  const c = a.c || "#57e39a";
  // 甲板の前の灯 (等間隔)
  let lamps = "";
  for (let k = 0; k < 9; k++) lamps += `<circle cx="${-112 + k * 28}" cy="29" r="1.6" fill="${k % 2 ? c : "#7df9ff"}"/>`;
  // サイロの帯
  let bands = "";
  for (let y = -88; y <= 16; y += 26) bands += `<rect x="-143" y="${y}" width="52" height="4" fill="url(#$band)"/>`;
  // 管制塔の窓
  let wins = "";
  for (let y = -84; y <= 4; y += 16) wins += `<rect x="101" y="${y}" width="30" height="6" rx="1.5" fill="#0b2233"/><rect x="103" y="${y + 1.2}" width="${y % 32 ? 26 : 18}" height="3.6" rx="1" fill="#7df9ff" opacity=".75"/>`;
  return `<defs>
    ${SV.face("deck", 20, 40, "#eef4fa", "#a9bccd", "#5f7488")}
    ${SV.lin("keel", 0, 36, 0, 60, [[0, "#4c6074"], [1, "#1c2733"]])}
    ${SV.lin("silo", -144, 0, -90, 0, [[0, "#6f8599"], [0.3, "#f2f7fb"], [0.62, "#b8c8d6"], [1, "#55697d"]])}
    ${SV.lin("band", -144, 0, -90, 0, [[0, "#3c4d5e"], [0.35, "#9fb3c4"], [1, "#2a3746"]])}
    ${SV.lin("tower", 92, 0, 140, 0, [[0, "#5f7488"], [0.3, "#e9f1f8"], [0.65, "#a9bccd"], [1, "#4c6074"]])}
    ${SV.lin("truss", 0, -128, 0, -100, [[0, "#dce7f1"], [1, "#6f8599"]])}
    ${SV.rad("grav", 0, 0, 14, [[0, "#e9ffff"], [0.4, "#7df9ff", 0.85], [1, "#7df9ff", 0]])}
    ${SV.rad("pad", 0, 22, 44, [[0, "#1b3350"], [1, "#0a1520"]])}
    ${SV.blur("b", 3)}
  </defs>
  <!-- 反重力の脚 (光) -->
  <g transform="translate(-62 62)"><ellipse rx="22" ry="7" fill="#7df9ff" opacity=".25" filter="url(#$b)"/><ellipse rx="11" ry="4.5" fill="url(#$grav)"/></g>
  <g transform="translate(62 62)"><ellipse rx="22" ry="7" fill="#7df9ff" opacity=".25" filter="url(#$b)"/><ellipse rx="11" ry="4.5" fill="url(#$grav)"/></g>
  <!-- 竜骨 (甲板の下) -->
  <path d="M-118 36 H118 L84 58 H40 L34 54 H-34 L-40 58 H-84 Z" fill="url(#$keel)" stroke="#8ea4b8" stroke-width=".8"/>
  <path d="M-80 58 h36 v5 h-36z M44 58 h36 v5 h-36z" fill="#2a3746" stroke="#8ea4b8" stroke-width=".6"/>
  <!-- 屋根のトラス (サイロの上から管制塔へ) -->
  <path d="M-116 -98 Q0 -136 104 -104" stroke="url(#$truss)" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M-116 -98 Q0 -136 104 -104" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>
  <path d="M-80 -110 l10 12 M-50 -118 l8 13 M-20 -121 l6 14 M10 -121 l-6 14 M40 -118 l-8 13 M70 -111 l-10 12" stroke="#8ea4b8" stroke-width="1.6" stroke-linecap="round"/>
  <!-- 屋根の上の輸送便の台 -->
  <path d="M-18 -124 h36 l-5 6 h-26z" fill="#4c6074" stroke="#dce7f1" stroke-width=".8"/>
  <!-- サイロ -->
  <ellipse cx="-117" cy="-96" rx="26" ry="9" fill="#dce7f1" stroke="#6f8599" stroke-width=".8"/>
  <rect x="-143" y="-96" width="52" height="120" fill="url(#$silo)" stroke="#55697d" stroke-width=".9"/>
  ${bands}
  <ellipse cx="-117" cy="-96" rx="20" ry="6" fill="url(#$silo)" opacity=".9"/>
  <path d="M-133 -100 q16 -7 32 0" stroke="#fff" stroke-width="1.3" fill="none" opacity=".8"/>
  <rect x="${OUT_SILO_X - OUT_SILO_W / 2 - 2}" y="${OUT_SILO_Y0 - 2}" width="${OUT_SILO_W + 4}" height="${OUT_SILO_Y1 - OUT_SILO_Y0 + 4}" rx="3" fill="#2a3746" stroke="#dce7f1" stroke-width=".8"/>
  <rect x="${OUT_SILO_X - OUT_SILO_W / 2}" y="${OUT_SILO_Y0}" width="${OUT_SILO_W}" height="${OUT_SILO_Y1 - OUT_SILO_Y0}" rx="2" fill="#060b10"/>
  <path d="M-141 12 h48" stroke="${c}" stroke-width="3"/>
  <!-- サイロから発着台への搬入口 -->
  <path d="M-91 -6 h18 v28 h-18z" fill="#3c4d5e" stroke="#a6bfd0" stroke-width=".7"/>
  <path d="M-89 -2 h14 M-89 4 h14 M-89 10 h14" stroke="#ffc83d" stroke-width="1.4" stroke-dasharray="2.4 1.8"/>
  <!-- 管制塔 -->
  <path d="M94 22 L98 -96 H134 L138 22 Z" fill="url(#$tower)" stroke="#4c6074" stroke-width=".9"/>
  ${wins}
  <path d="M92 -96 h44 l-6 -10 h-32z" fill="#c9d8e6" stroke="#55697d" stroke-width=".8"/>
  <path d="M96 -100 h40" stroke="${c}" stroke-width="2.4"/>
  <!-- パラボラとアンテナ -->
  <path d="M118 -106 V${OUT_BEACON[1] + 3}" stroke="#dce7f1" stroke-width="1.6"/>
  <path d="M100 -118 q12 -16 26 -4 l-12 8z" fill="#eef4fa" stroke="#6f8599" stroke-width=".8"/>
  <path d="M112 -118 l6 -8" stroke="#55697d" stroke-width="1.2"/>
  <!-- 甲板 -->
  <rect x="-136" y="22" width="272" height="15" rx="4" fill="url(#$deck)" stroke="#4c6074" stroke-width=".9"/>
  <path d="M-134 24 H134" stroke="#fff" stroke-width="1" opacity=".7"/>
  <path d="M-134 33 h22 M112 33 h22" stroke="#ffc83d" stroke-width="3" stroke-dasharray="4 3"/>
  ${lamps}
  <!-- 発着台 (甲板の上の印) -->
  <ellipse cx="0" cy="22" rx="46" ry="6" fill="url(#$pad)" stroke="#9fb6c8" stroke-width=".9"/>
  <ellipse cx="0" cy="22" rx="30" ry="3.6" fill="none" stroke="#7df9ff" stroke-width="1.2" opacity=".85"/>
  <path d="M-40 22 l6 -2.6 M-40 22 l6 2.6 M40 22 l-6 -2.6 M40 22 l-6 2.6" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
});

// 輸送便: 素材の箱を抱えた小さな運び屋 (+x が前。原点 = 中心)
defSVG("out/shuttle", [-22, -13, 44, 26], (a) => {
  const c = a.c || "#57e39a";
  return `<defs>
    ${SV.face("h", -8, 8, "#f2f7fb", "#b8c8d6", "#55697d")}
    ${SV.lin("box", 0, -6, 0, 7, [[0, "#c9935a"], [1, "#6e4626"]])}
    ${SV.rad("j", 0, 0, 6, [[0, "#ffffff"], [0.4, "#7df9ff", 0.9], [1, "#7df9ff", 0]])}
  </defs>
  <ellipse cx="-19" cy="-6" rx="5" ry="2.6" fill="url(#$j)"/><ellipse cx="-19" cy="6" rx="5" ry="2.6" fill="url(#$j)"/>
  <path d="M-16 -9 h6 v6 h-6z M-16 3 h6 v6 h-6z" fill="#4c6074" stroke="#dce7f1" stroke-width=".6"/>
  <path d="M-11 -8 H10 L18 -3 V3 L10 8 H-11 Z" fill="url(#$h)" stroke="#4c6074" stroke-width=".8" stroke-linejoin="round"/>
  <rect x="-8" y="-5" width="14" height="10" rx="1.5" fill="url(#$box)" stroke="#f3d6ae" stroke-width=".6"/>
  <path d="M-8 0 h14 M-1 -5 v10" stroke="#5a3a1e" stroke-width=".7"/>
  <path d="M10 -6 L16 -2.6 V2.6 L10 6z" fill="#0b2233"/><path d="M11 -4 L14.6 -1.6" stroke="#7df9ff" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M-11 -8 H10" stroke="${c}" stroke-width="1.6"/>
  ${SV.shine("M-9 -6.6 H7", 1, 0.7)}`;
});

// まだ建てていない場所: 青写真の枠 (点線) と、建設予定のブイ (灯は render/outpost.js が点滅させる)
defSVG("out/site", [-156, -152, 312, 228], `<g fill="none" stroke="#7df9ff" stroke-width="1.6" stroke-dasharray="7 6" opacity=".55">
    <rect x="-136" y="22" width="272" height="15" rx="4"/>
    <rect x="-143" y="-96" width="52" height="120"/>
    <path d="M94 22 L98 -96 H134 L138 22 Z"/>
    <path d="M-116 -98 Q0 -136 104 -104"/>
    <path d="M-118 36 H118 L84 58 H-84 Z"/>
  </g>
  <g transform="translate(0 6)">
    <path d="M-7 14 h14 l-3 -22 h-8z" fill="#1b3350" stroke="#9fb6c8" stroke-width="1"/>
    <path d="M-6 6 h12 M-5 0 h10" stroke="#ffc83d" stroke-width="2" stroke-dasharray="2.6 2"/>
    <path d="M0 -8 V-18" stroke="#dce7f1" stroke-width="1.4"/>
  </g>`);

/* ---------- UI アイコン (24x24。右パネルの「基地」の枠のタイル) ----------
   増設基地: 屋根のトラスと、基地の色の帯・サイロ・管制塔。ui/out0 = 西 / ui/out1 = 東 / ui/out2 = 南 */
OUT_COLORS.forEach((c, k) => defSVG("ui/out" + k, [0, 0, 24, 24], `<path d="M2.6 9.4Q12 2.6 21.4 9.4" fill="none" stroke="#dce7f1" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M4.6 8.4Q12 3.8 19.4 8.4" fill="none" stroke="${c}" stroke-width="1.5"/>
    <rect x="3.4" y="9.6" width="5.4" height="9.8" rx="1.4" fill="#1b3350" stroke="#dce7f1" stroke-width="1.1"/>
    <rect x="4.9" y="${14.8 - k}" width="2.4" height="${3.4 + k}" rx=".5" fill="${c}"/>
    <rect x="15.6" y="9.2" width="5" height="10.2" rx="1.1" fill="#3e6a90" stroke="#dce7f1" stroke-width="1.1"/>
    <path d="M16.6 11.4h3M16.6 13.6h3M16.6 15.8h3" stroke="#7df9ff" stroke-width="1"/>
    <path d="M2 19.6h20" stroke="#dce7f1" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="12" cy="17.8" rx="2.8" ry="1" fill="none" stroke="#7df9ff" stroke-width="1"/>
    <path d="M7.4 21.6l1.6-2M16.6 21.6l-1.6-2" stroke="#7df9ff" stroke-width="1.2" stroke-linecap="round"/>`, { dom: true }));
