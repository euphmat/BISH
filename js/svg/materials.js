"use strict";
/* =========================================================
   svg/materials.js - 素材のアイコン (48x48)  名前: mat/<素材のキー>

   描き方のきまり:
   - 光は左上から。面はグラデーション (上が明るい)、輪郭は素材色を暗くした線
   - 下に地面の影 (SV.ground)、上の縁につや (SV.shine)
   - 石・鉱石の仲間は MAT_ROCK (面が3つの岩)、層のある素材は MAT_CUBE (斜めから見た立方体) を土台にする
     → 新しい鉱石や石を足すときは、パレットと上に乗せる模様を変えるだけでよい
   - 光る素材は後ろに放射グラデーションの光をしく
   素材を足したら、ここにアイコンも足す (tools/check.js が抜けを見つける)
   ========================================================= */

const MAT_VB = [0, 0, 48, 48];

/* ---------- 土台: 面が3つの岩 ----------
   pal: { top:[明, 暗], left:[明, 暗], right:[明, 暗], line: 輪郭 }  extra: 上に重ねる模様 */
const ROCK_OUT = "M8 33 L11 20 L20 12 L31 13 L39 21 L37 33 L25 38 Z";
const ROCK_TOP = "M11 20 L20 12 L31 13 L39 21 L27 23.5 L16 24.5 Z";
const ROCK_LEFT = "M8 33 L11 20 L16 24.5 L27 23.5 L25 38 Z";
const ROCK_RIGHT = "M27 23.5 L39 21 L37 33 L25 38 Z";
function MAT_ROCK(pal, extra){
  return `<defs>
    ${SV.lin("rt", 0, 12, 0, 25, [[0, pal.top[0]], [1, pal.top[1]]])}
    ${SV.lin("rl", 8, 22, 26, 38, [[0, pal.left[0]], [1, pal.left[1]]])}
    ${SV.lin("rr", 27, 22, 38, 36, [[0, pal.right[0]], [1, pal.right[1]]])}
  </defs>
  ${SV.ground(15)}
  <path d="${ROCK_OUT}" fill="${pal.line}" stroke="${pal.line}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="${ROCK_TOP}" fill="url(#$rt)"/><path d="${ROCK_LEFT}" fill="url(#$rl)"/><path d="${ROCK_RIGHT}" fill="url(#$rr)"/>
  <path d="M16 24.5 L27 23.5 L25 38 M27 23.5 L39 21" stroke="${pal.line}" stroke-width=".7" fill="none" opacity=".55"/>
  ${extra || ""}
  ${SV.shine("M12.2 19.6 L20.2 13.2 L29.6 14", 1.3, 0.55)}`;
}

/* ---------- 土台: 斜めから見た立方体 ----------
   pal: { top:[明, 暗], left:[明, 暗], right:[明, 暗], line } */
const CUBE_OUT = "M24 8 L39.5 15.8 V32.4 L24 40.2 L8.5 32.4 V15.8 Z";
const CUBE_TOP = "M24 8 L39.5 15.8 L24 23.6 L8.5 15.8 Z";
const CUBE_LEFT = "M8.5 15.8 L24 23.6 V40.2 L8.5 32.4 Z";
const CUBE_RIGHT = "M39.5 15.8 L24 23.6 V40.2 L39.5 32.4 Z";
function MAT_CUBE(pal, extra, opacity){
  const o = opacity ? ` opacity="${opacity}"` : "";
  return `<defs>
    ${SV.lin("ct", 9, 9, 38, 22, [[0, pal.top[0]], [1, pal.top[1]]])}
    ${SV.lin("cl", 0, 17, 0, 40, [[0, pal.left[0]], [1, pal.left[1]]])}
    ${SV.lin("cr", 0, 17, 0, 40, [[0, pal.right[0]], [1, pal.right[1]]])}
  </defs>
  ${SV.ground(16)}
  <path d="${CUBE_OUT}" fill="${pal.line}" stroke="${pal.line}" stroke-width="2.2" stroke-linejoin="round"/>
  <g${o}><path d="${CUBE_TOP}" fill="url(#$ct)"/><path d="${CUBE_LEFT}" fill="url(#$cl)"/><path d="${CUBE_RIGHT}" fill="url(#$cr)"/></g>
  ${extra || ""}
  ${SV.shine("M9.8 15.8 L24 8.9 L37.6 15.6", 1.2, 0.6)}
  <path d="M24 23.6 V39.6" stroke="#ffffff" stroke-width=".8" opacity=".35"/>`;
}

// 光る素材の後光
const MAT_HALO = (rgb, r) => `<defs>${SV.rad("halo", 24, 24, r || 23, [[0, `rgb(${rgb})`, 0.55], [0.45, `rgb(${rgb})`, 0.18], [1, `rgb(${rgb})`, 0]])}</defs><circle cx="24" cy="24" r="${r || 23}" fill="url(#$halo)"/>`;

const MAT_ICONS = {
  /* ===== 空と森 ===== */
  cloud: `<defs>${SV.face("c", 11, 36, "#ffffff", "#e7eff9", "#a9bfdc")}</defs>
    ${SV.ground(13, 0.2)}
    <g fill="#7189ab" stroke="#7189ab" stroke-width="2.6"><circle cx="15" cy="28" r="7"/><circle cx="24.5" cy="21" r="9.6"/><circle cx="33.5" cy="26.5" r="7.4"/><rect x="9.5" y="26" width="30" height="9.4" rx="4.7"/></g>
    <g fill="url(#$c)"><circle cx="15" cy="28" r="7"/><circle cx="24.5" cy="21" r="9.6"/><circle cx="33.5" cy="26.5" r="7.4"/><rect x="9.5" y="26" width="30" height="9.4" rx="4.7"/></g>
    <path d="M12 33.6 Q24 37 37.5 33.4" stroke="#c3d4ea" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    ${SV.shine("M17.6 17.8 A8.6 8.6 0 0 1 25.6 12.4", 1.8, 0.95)}${SV.shine("M10.6 26 A5.4 5.4 0 0 1 14 22.8", 1.4, 0.8)}`,

  leaves: `<defs>${SV.face("l", 6, 38, "#8ee07a", "#3d9a4a", "#1f6a2c")}${SV.face("l2", 10, 38, "#6cc463", "#2f8a40", "#175a24")}</defs>
    ${SV.ground(11, 0.3)}
    <path d="M24 42 V24" stroke="#6b4428" stroke-width="2.2" stroke-linecap="round"/>
    <g stroke="#164d22" stroke-width="1.1" stroke-linejoin="round">
      <path d="M22 29 C13 31 6 26 5 17 C13 15 20 19 22 29Z" fill="url(#$l2)"/>
      <path d="M26 29 C35 31 42 26 43 17 C35 15 28 19 26 29Z" fill="url(#$l2)"/>
      <path d="M24 5 C32 10 34 20 24 31 C14 20 16 10 24 5Z" fill="url(#$l)"/>
    </g>
    <g stroke="#c6f7a6" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85">
      <path d="M24 9 V28 M24 15 L20 12 M24 15 L28 12 M24 21 L19.6 17.6 M24 21 L28.4 17.6"/>
      <path d="M21 28 C15 27 10 23 7.6 18.6 M38 18.6 C36 23 31 27 27 28"/>
    </g>
    ${SV.shine("M20.4 11.6 C19.4 14 19.2 16.4 19.6 18.8", 1.3, 0.7)}`,

  fruit: `<defs>${SV.rad("a", 19, 20, 17, [[0, "#ff8f8f"], [0.45, "#e5484d"], [1, "#8c1620"]])}${SV.face("lf", 6, 16, "#9be07a", "#4c9a34", "#2c6e22")}</defs>
    ${SV.ground(12)}
    <path d="M24 15 C20.5 11.5 9 11 8 21 C7 31 14 41 20.5 41 C22.5 41 23 40.2 24 40.2 C25 40.2 25.5 41 27.5 41 C34 41 41 31 40 21 C39 11 27.5 11.5 24 15Z" fill="url(#$a)" stroke="#6d0f18" stroke-width="1.2"/>
    <path d="M24 15 C23.6 11 24.6 7.6 27.4 5.4" stroke="#5b3a1e" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M27 8.6 C31 4.6 37 5 39 8 C35 11.6 30.4 11.6 27 8.6Z" fill="url(#$lf)" stroke="#235a1a" stroke-width=".9"/>
    ${SV.shine("M13 20 C13.8 16.8 16.4 15.4 19 15.8", 2.2, 0.85)}<circle cx="13.4" cy="24.4" r="1.2" fill="#fff" opacity=".7"/>`,

  wood: `<defs>${SV.face("b", 14, 38, "#b98252", "#7c4f24", "#4a2c12")}${SV.rad("e", 33, 24.5, 9, [[0, "#f2c88e"], [0.6, "#d8a466"], [1, "#a8733d"]])}</defs>
    ${SV.ground(17)}
    <path d="M9 15 H33 V34 H9 Q5 34 5 24.5 Q5 15 9 15Z" fill="url(#$b)" stroke="#3a220e" stroke-width="1.2" stroke-linejoin="round"/>
    <g stroke="#3e2410" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".75"><path d="M8 19.5 H30 M11 24.5 H26 M8 29.6 H29"/></g>
    <g stroke="#d9a76c" stroke-width=".8" stroke-linecap="round" fill="none" opacity=".6"><path d="M12 17.4 H24 M16 27 H22 M10 32 H18"/></g>
    <ellipse cx="33" cy="24.5" rx="7.6" ry="9.6" fill="url(#$e)" stroke="#3a220e" stroke-width="1.2"/>
    <g fill="none" stroke="#a46a33" stroke-width=".9"><ellipse cx="33" cy="24.5" rx="5.4" ry="6.8"/><ellipse cx="33" cy="24.5" rx="3.2" ry="4.1"/></g>
    <ellipse cx="33" cy="24.5" rx="1.2" ry="1.6" fill="#a46a33"/>
    <path d="M14 15 C13.6 11.4 15.6 9 18 8.6 C18.2 11.6 16.6 13.6 14 15Z" fill="#5fae3e" stroke="#2f6e22" stroke-width=".8"/>`,

  grass: `<defs>${SV.face("so", 26, 40, "#9a6a40", "#6b4428", "#3e2614")}${SV.face("gr", 22, 33, "#a4e46e", "#5fae3e", "#3a7a28")}${SV.face("bl", 5, 30, "#d4f8a6", "#7fd14f", "#3c8a2a")}</defs>
    ${SV.ground(16)}
    <path d="M8.5 30 Q8.5 27 11.5 27 H36.5 Q39.5 27 39.5 30 V36.5 Q39.5 40 36 40 H12 Q8.5 40 8.5 36.5Z" fill="url(#$so)" stroke="#2e1c0e" stroke-width="1.1"/>
    <circle cx="15" cy="35" r="1.1" fill="#2e1c0e"/><circle cx="28" cy="36.4" r="1.3" fill="#a89a8a"/><circle cx="33.6" cy="34" r=".9" fill="#2e1c0e"/>
    <path d="M8 30.4 Q9.6 25.4 15 26.4 Q18.4 24 22.4 26 Q26.4 23.6 30.4 26 Q34.4 24.6 37.4 26.8 Q41 27.6 39.8 31 Q36.2 33 31.2 31.6 Q27.2 33.6 23.2 31.8 Q18.2 33.4 14.2 31.6 Q10.6 33 8 30.4Z" fill="url(#$gr)" stroke="#2a6a1e" stroke-width="1"/>
    <path d="M14 28 C13 21 11 16.6 7.6 12.6 C13 15.6 16 21 16.6 28Z M21.6 27 C21.4 18 22.8 11.6 25.4 5.6 C26.8 12.6 26 20 24.8 27Z M29.6 27 C30.6 21 33.6 16 39 12.4 C35.4 17 33.8 22 33 27Z" fill="url(#$bl)" stroke="#2a6a1e" stroke-width=".85" stroke-linejoin="round"/>
    ${SV.shine("M23.8 24 C23.6 17 24.2 12 25.2 8.6", 1, 0.8)}
    <circle cx="36.6" cy="9.4" r="2.4" fill="#ffd34d" stroke="#c99a1a" stroke-width=".7"/><circle cx="35.9" cy="8.7" r=".8" fill="#fff6c2"/>`,

  flower: `<defs>${SV.rad("p", 24, 16, 13, [[0, "#ffe0ee"], [0.5, "#f58ab6"], [1, "#c8467e"]])}${SV.face("st", 22, 42, "#7fd14f", "#4c9a34", "#2c6e22")}${SV.rad("c", 23, 15, 4.6, [[0, "#fff6c2"], [0.6, "#ffd34d"], [1, "#e09a14"]])}</defs>
    ${SV.ground(10, 0.3)}
    <path d="M24 42 V24" stroke="url(#$st)" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24 35 C18 35 14.4 31.6 13.6 27.4 C19 27 23 30 24 35Z M24 31 C29 30.4 32.6 27.4 33.4 24 C28.6 23.8 25 26.4 24 31Z" fill="url(#$st)" stroke="#2a6a1e" stroke-width=".9"/>
    <g fill="url(#$p)" stroke="#a8336a" stroke-width="1">
      <ellipse cx="24" cy="8.4" rx="4.6" ry="5.4"/><ellipse cx="31.6" cy="13.6" rx="4.6" ry="5.4" transform="rotate(72 31.6 13.6)"/>
      <ellipse cx="28.8" cy="22.4" rx="4.6" ry="5.4" transform="rotate(144 28.8 22.4)"/><ellipse cx="19.2" cy="22.4" rx="4.6" ry="5.4" transform="rotate(216 19.2 22.4)"/>
      <ellipse cx="16.4" cy="13.6" rx="4.6" ry="5.4" transform="rotate(288 16.4 13.6)"/>
    </g>
    <circle cx="24" cy="15.6" r="4.4" fill="url(#$c)" stroke="#b07812" stroke-width=".9"/>
    <g fill="#b07812"><circle cx="22.6" cy="16.8" r=".6"/><circle cx="25.4" cy="16.4" r=".6"/><circle cx="24" cy="18.2" r=".6"/></g>
    ${SV.shine("M21.6 5.6 C22.6 4.6 24 4.4 25.2 4.8", 1.2, 0.85)}`,

  humus: `<defs>${SV.face("h", 18, 40, "#6b4a34", "#4b3223", "#2a1a10")}${SV.face("o", 12, 22, "#ffcf6e", "#e0892e", "#a8521a")}${SV.face("y", 14, 24, "#fff0a0", "#e9c04a", "#b8861a")}</defs>
    ${SV.ground(17)}
    <path d="M6 36 C7 28 14 20 24 19.4 C34 20 41 28 42 36 C42 39 38 40 24 40 C10 40 6 39 6 36Z" fill="url(#$h)" stroke="#1e120a" stroke-width="1.2"/>
    <g fill="#24160c"><circle cx="15" cy="32" r="1.3"/><circle cx="31" cy="34.6" r="1.1"/><circle cx="24" cy="29" r=".9"/><circle cx="36" cy="30" r=".8"/></g>
    <path d="M14 28.5 L30.5 24.6" stroke="#8a5a32" stroke-width="1.6" stroke-linecap="round"/><path d="M24.6 25.9 L27.6 21.8" stroke="#8a5a32" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M9 25 C12 19.6 18 19 21 22.8 C17 26.4 12.4 27 9 25Z" fill="url(#$o)" stroke="#7a3a10" stroke-width=".9"/><path d="M10 24.8 L20 22.9" stroke="#7a3a10" stroke-width=".6"/>
    <path d="M27.6 21.4 C30.4 15.8 36.6 15.4 39.6 19.2 C35.6 22.8 31 23.4 27.6 21.4Z" fill="url(#$y)" stroke="#8a6210" stroke-width=".9"/><path d="M28.6 21.2 L38.6 19.3" stroke="#8a6210" stroke-width=".6"/>
    ${SV.shine("M12 27.4 C15 23.8 19 22 23 21.8", 1.1, 0.35)}`,

  /* ===== 水辺 ===== */
  water: `<defs>${SV.lin("w", 10, 6, 36, 42, [[0, "#8fd0ff"], [0.45, "#3a8ee6"], [1, "#1a4f9c"]])}</defs>
    <ellipse cx="24" cy="42.4" rx="14" ry="3.2" fill="#3a8ee6" opacity=".35"/><ellipse cx="24" cy="42.4" rx="9" ry="1.9" fill="none" stroke="#9fd3ff" stroke-width=".8" opacity=".7"/>
    <path d="M24 4 C24 4 11 18.6 11 27.2 A13 13 0 0 0 37 27.2 C37 18.6 24 4 24 4Z" fill="url(#$w)" stroke="#123c78" stroke-width="1.2"/>
    <path d="M24 4 C24 4 11 18.6 11 27.2 A13 13 0 0 0 24 40.2 C18 36 16.4 28 24 4Z" fill="#ffffff" opacity=".12"/>
    ${SV.shine("M16.6 27.4 A7.4 7.4 0 0 0 21.6 34.4", 2.4, 0.9)}<circle cx="19.4" cy="18.6" r="1.6" fill="#fff" opacity=".8"/>`,

  sand: `<defs>${SV.face("s", 14, 40, "#f6e2a6", "#dcc27c", "#a8894a")}</defs>
    ${SV.ground(18, 0.3)}
    <path d="M4 39 C8 27.6 14.6 18.6 24 18 C33.4 18.6 40 27.6 44 39 C38 40.6 10 40.6 4 39Z" fill="url(#$s)" stroke="#7a6230" stroke-width="1.1"/>
    <g stroke="#fff3c8" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".85"><path d="M11 31.4 C15.4 26.6 19.4 24.4 24 24.2"/><path d="M27 28.4 C30.4 28.6 33.4 30.2 36 32.8"/></g>
    <g stroke="#b8975a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".7"><path d="M15 36 C19 33.6 23 33 27 33.6"/></g>
    <g fill="#9a7a40"><circle cx="18" cy="30" r=".7"/><circle cx="30" cy="35" r=".8"/><circle cx="24" cy="28" r=".6"/><circle cx="34" cy="36.4" r=".6"/></g>
    <path d="M33 37.4 C33 35 35 33.6 37 34.6 C37.8 36.2 36 38 33 37.4Z" fill="#ffd7cc" stroke="#c98a7a" stroke-width=".6"/>`,

  coral: `<defs>${SV.lin("c", 0, 6, 0, 40, [[0, "#ffd0b8"], [0.4, "#ff8277"], [1, "#c23b46"]])}${SV.face("sd", 34, 42, "#f6e2a6", "#dcc27c", "#a8894a")}</defs>
    ${SV.ground(15, 0.3)}
    <path d="M9 41 C11 35.6 37 35.6 39 41Z" fill="url(#$sd)" stroke="#7a6230" stroke-width=".9"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M24 38 V27 M24 27 L16.6 19 V10.6 M24 27 L32 18.4 V8.6 M16.6 19 L11 14.6 V8.6 M32 18.4 L37 14 V7.4 M24 27 V16.6" stroke="#8c2032" stroke-width="5.6"/>
      <path d="M24 38 V27 M24 27 L16.6 19 V10.6 M24 27 L32 18.4 V8.6 M16.6 19 L11 14.6 V8.6 M32 18.4 L37 14 V7.4 M24 27 V16.6" stroke="url(#$c)" stroke-width="3.8"/>
    </g>
    <g fill="#ffe4d8" stroke="#c23b46" stroke-width=".6"><circle cx="16.6" cy="10.4" r="1.6"/><circle cx="11" cy="8.4" r="1.5"/><circle cx="32" cy="8.4" r="1.6"/><circle cx="37" cy="7.2" r="1.5"/><circle cx="24" cy="16.4" r="1.6"/></g>
    <g fill="#fff" opacity=".7"><circle cx="21" cy="30" r=".8"/><circle cx="29" cy="22" r=".7"/><circle cx="14" cy="16" r=".7"/></g>`,

  mud: `<defs>${SV.face("m", 22, 40, "#7a6650", "#5c4a37", "#33281c")}${SV.lin("pd", 0, 27, 0, 34, [[0, "#9a8a70"], [1, "#4a3c2c"]])}</defs>
    <path d="M4 34 C6 26 14 22.6 24 22.6 C34 22.6 42 26 44 34 C42 39.4 34 41.4 24 41.4 C14 41.4 6 39.4 4 34Z" fill="url(#$m)" stroke="#221a12" stroke-width="1.2"/>
    <ellipse cx="22" cy="31.4" rx="11" ry="3.8" fill="url(#$pd)"/><path d="M15 30 C18.6 28.6 23 28.4 27 29.2" stroke="#d8ccb4" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".85"/>
    <g fill="none" stroke="#a8977c" stroke-width="1"><circle cx="35" cy="27.6" r="2.4"/><circle cx="10.6" cy="28.4" r="1.4"/><circle cx="31" cy="36" r="1.1"/></g>
    <circle cx="34.2" cy="26.8" r=".7" fill="#fff" opacity=".7"/>
    ${SV.shine("M8.6 30.6 C10.6 27 14.4 25 19 24.4", 1, 0.3)}`,

  mushroom: `${MAT_HALO("63,214,198", 23)}
    <defs>${SV.face("cap", 6, 26, "#a6fff4", "#3fd6c6", "#127a72")}${SV.face("stem", 22, 42, "#ffffff", "#dff4f0", "#8fb8b2")}</defs>
    ${SV.ground(11, 0.3)}
    <path d="M19.4 24 H28.6 L30.4 39 C30.4 41 27.6 42 24 42 C20.4 42 17.6 41 17.6 39Z" fill="url(#$stem)" stroke="#5a8a84" stroke-width="1.1"/>
    <path d="M5 25 C5 13 13.4 5.6 24 5.6 C34.6 5.6 43 13 43 25 C37.4 27 31 28 24 28 C17 28 10.6 27 5 25Z" fill="url(#$cap)" stroke="#0a5a54" stroke-width="1.2"/>
    <path d="M5 25 C10.6 27 17 28 24 28 C31 28 37.4 27 43 25" stroke="#0a5a54" stroke-width="1.2" fill="none"/>
    <g fill="#e6fffb" stroke="#7ae8dc" stroke-width=".6"><circle cx="15" cy="16" r="2.8"/><circle cx="25.6" cy="11" r="2.4"/><circle cx="33.4" cy="18" r="3"/><circle cx="23" cy="21" r="1.8"/></g>
    ${SV.shine("M10 17.6 C12 12.4 16.6 9 22 8.2", 1.6, 0.8)}`,

  /* ===== 雪山 ===== */
  snow: `<defs>${SV.face("s", 16, 40, "#ffffff", "#eef5fc", "#b9cde6")}</defs>
    ${SV.ground(17, 0.25)}
    <path d="M4 39 C6 30 11 24 16 24 C18 19 22 16.6 27 17.6 C33 18.6 37 24 39 29 C42 31 44 35 44 39 C38 41 10 41 4 39Z" fill="url(#$s)" stroke="#7b93b6" stroke-width="1.1"/>
    <path d="M16 24 C18.6 27 22.4 28 26.6 27.2 M30 32 C33.4 31.6 36.4 30.4 39 29" stroke="#c6d8ee" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    ${SV.shine("M9 33 C10.6 28.6 13 25.8 16 24.6", 1.4, 0.95)}
    <g stroke="#9fd8ff" stroke-width="1.4" stroke-linecap="round"><path d="M34 4.6 V15.4 M29.3 7.3 L38.7 12.7 M29.3 12.7 L38.7 7.3"/></g>
    <g fill="#ffffff"><circle cx="22" cy="21.6" r=".9"/><circle cx="12" cy="31" r=".7"/><circle cx="33" cy="25" r=".8"/></g>`,

  ice: MAT_CUBE({ top: ["#effcff", "#bfeafb"], left: ["#a8e2f6", "#5fb4d8"], right: ["#7cc8e8", "#3f8cb8"], line: "#2a6a90" },
    `<path d="M14 18.6 L22 14.6 M30.6 13.4 L35 15.6" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>
     <path d="M12.6 24 L19.6 34.6 M29 26 L33.6 23.2 L31 33" stroke="#e8fbff" stroke-width=".9" fill="none" opacity=".75"/>
     <path d="M24 23.6 L20.4 30 L22.6 33.4" stroke="#2f7fa8" stroke-width=".8" fill="none" opacity=".7"/>`, 0.94),

  /* ===== 大地 ===== */
  soil: `<defs>${SV.rad("s", 19, 20, 22, [[0, "#a87346"], [0.55, "#7d5030"], [1, "#4a2c16"]])}</defs>
    ${SV.ground(17)}
    <path d="M7 31 C5 23 10 16 17 16.8 C19.4 12 27.6 10.6 31.6 15 C37.6 14 43 19.6 41.4 26.4 C42.6 33.6 35 39.4 26 38 C19.6 40.6 9.6 38 7 31Z" fill="url(#$s)" stroke="#2e1a0c" stroke-width="1.2"/>
    <g stroke="#c4955e" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".8"><path d="M10.6 27 C11 22.6 14.6 20.2 18.6 20.8"/><path d="M26.4 16.6 C29.6 15.4 33.4 16.6 35 19.4"/></g>
    <g fill="#3a2212"><circle cx="18" cy="30" r="1.6"/><circle cx="34" cy="31" r="1.3"/><circle cx="25" cy="34" r="1.1"/><circle cx="12" cy="33.4" r=".9"/></g>
    <g><ellipse cx="28.6" cy="26.4" rx="2.8" ry="2.2" fill="#a89c8e" stroke="#5e554c" stroke-width=".7"/><ellipse cx="27.8" cy="25.6" rx=".9" ry=".6" fill="#fff" opacity=".7"/></g>
    <path d="M14 24 C16 25.4 16.6 27.6 16 29.6" stroke="#b07a4a" stroke-width=".9" fill="none" stroke-linecap="round"/>`,

  clay: MAT_CUBE({ top: ["#f0a888", "#d07a5c"], left: ["#c26a4e", "#8c4630"], right: ["#a85a40", "#6e3220"], line: "#4e2014" },
    `<g stroke="#e09070" stroke-width="1" fill="none" opacity=".8"><path d="M8.5 21.4 L24 29.2 L39.5 21.4"/><path d="M8.5 27.4 L24 35.2 L39.5 27.4"/></g>
     <g stroke="#6e3220" stroke-width=".8" fill="none" opacity=".6"><path d="M8.5 24.4 L24 32.2 L39.5 24.4"/></g>
     <g fill="#ffd0bc" opacity=".7"><circle cx="20" cy="13" r=".8"/><circle cx="29" cy="16" r=".7"/><circle cx="24" cy="11.4" r=".6"/></g>`),

  gravel: `<defs>${SV.face("a", 22, 40, "#c8bfb4", "#958a80", "#5e554c")}${SV.face("b", 24, 40, "#a89c90", "#7a7068", "#4a423c")}${SV.face("c", 14, 30, "#d8cfc0", "#b0a596", "#7a6e60")}</defs>
    ${SV.ground(18)}
    <g stroke="#3a332e" stroke-width="1.1">
      <ellipse cx="14" cy="34" rx="8" ry="5.6" fill="url(#$a)"/><ellipse cx="32.6" cy="34.6" rx="9.2" ry="6" fill="url(#$b)"/>
      <ellipse cx="23.4" cy="23.4" rx="7.8" ry="5.6" fill="url(#$c)"/><ellipse cx="36.4" cy="23.6" rx="4.6" ry="3.6" fill="url(#$b)"/><ellipse cx="10.6" cy="23.4" rx="4" ry="3.2" fill="url(#$a)"/>
    </g>
    <g stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"><path d="M9.6 31.6 C11.4 30 13.6 29.4 16 29.8"/><path d="M18.6 21 C20.6 19.4 23 19 25.4 19.4"/><path d="M27.8 32 C30 30.4 32.8 30 35.4 30.4"/></g>`,

  stone: MAT_ROCK({ top: ["#d4d8de", "#a3a8b0"], left: ["#9ea3ab", "#6e737b"], right: ["#7c8189", "#50555c"], line: "#34373d" },
    `<path d="M15 30 L19 27.6 L20.6 32.4 M30.6 27.4 L33.4 30.6" stroke="#45494f" stroke-width=".9" fill="none" stroke-linecap="round"/>`),

  moss: MAT_ROCK({ top: ["#c4c9cf", "#969ba3"], left: ["#8e939b", "#62676e"], right: ["#70757c", "#474b51"], line: "#2e3134" },
    `<defs>${SV.face("ms", 10, 26, "#b4e88a", "#6b9a4e", "#3c6a2a")}</defs>
     <path d="M11 20 L20 12 L31 13 L39 21 C36 23.6 33 22.4 30.4 24 C27.6 25.8 24.6 24 21.6 25.6 C18.4 27.2 15 25 12.4 26.4 C10.6 25 10.4 22.4 11 20Z" fill="url(#$ms)" stroke="#2c4e1e" stroke-width=".9"/>
     <g stroke="#3c6a2a" stroke-width="1.6" stroke-linecap="round"><path d="M14 26.4 V29.6 M22 25.6 V30.4 M31 24 V27"/></g>
     <g fill="#d8ffb6"><circle cx="18" cy="17" r=".9"/><circle cx="27" cy="15.6" r=".8"/><circle cx="33" cy="19.6" r=".7"/></g>`),

  /* ===== 地底 ===== */
  coal: MAT_ROCK({ top: ["#5a5662", "#3a3740"], left: ["#3c3942", "#24222a"], right: ["#2c2a31", "#17161b"], line: "#0b0a0d" },
    `<g fill="#9a9ab8"><path d="M17 17.4 L18.6 15.8 L19.4 18.2Z"/><path d="M29.6 28 L31.4 26.6 L31.8 29Z"/><path d="M14 31 L15.4 30 L15.6 31.8Z"/></g>
     <g fill="#ffffff"><circle cx="24" cy="16.6" r=".7"/><circle cx="34.6" cy="23.6" r=".6"/></g>`),

  copper: MAT_ROCK({ top: ["#b8bcc4", "#8c9098"], left: ["#878b93", "#5c6067"], right: ["#6a6e75", "#43464c"], line: "#2c2e33" },
    `<defs>${SV.rad("cu", 19, 19, 6, [[0, "#ffe0c0"], [0.35, "#f0a56c"], [1, "#9a5424"]])}${SV.rad("cu2", 30, 28, 5, [[0, "#ffe0c0"], [0.35, "#e09058"], [1, "#8a4a1e"]])}</defs>
     <g stroke="#5a2c10" stroke-width=".9"><circle cx="20" cy="20.4" r="4.4" fill="url(#$cu)"/><circle cx="31" cy="29" r="3.6" fill="url(#$cu2)"/><circle cx="15.4" cy="30.4" r="2.6" fill="url(#$cu2)"/><circle cx="31" cy="18.4" r="2.2" fill="url(#$cu)"/></g>`),

  iron: MAT_ROCK({ top: ["#a9adb5", "#7c8088"], left: ["#787c84", "#50535a"], right: ["#5e6168", "#3a3c42"], line: "#25262a" },
    `<defs>${SV.lin("fe", 14, 16, 30, 32, [[0, "#fff4ea"], [0.35, "#d8bcaa"], [0.7, "#a8806a"], [1, "#6e4a38"]])}</defs>
     <g stroke="#4a2e20" stroke-width=".9" fill="url(#$fe)"><path d="M14 22 L19.6 17.4 L25.4 19.6 L23.6 25.2 L16.6 26.4Z"/><path d="M27.6 27.6 L32.4 24.6 L35.6 27.6 L33.6 32 L28.6 31.6Z"/><path d="M12.6 30 L16 28.6 L17.6 31.8 L14.4 33.4Z"/></g>
     <path d="M16.6 20.6 L21 18.8" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".85"/>`),

  fossil: `<defs>${SV.face("st", 10, 40, "#ece2c8", "#d0c4a4", "#9a8c6a")}${SV.rad("sh", 22, 21, 13, [[0, "#fff8e8"], [0.6, "#e6d6b0"], [1, "#b09a70"]])}</defs>
    ${SV.ground(17)}
    <path d="M7 28 C6 18 13 10 24 9.6 C35 10 42 18 41 28 C40.4 35.6 33 40 24 40 C15 40 7.6 35.6 7 28Z" fill="url(#$st)" stroke="#6e6044" stroke-width="1.2"/>
    <circle cx="24" cy="25" r="11.6" fill="url(#$sh)" stroke="#7a6640" stroke-width="1.2"/>
    <path d="M24 25 A2 2 0 1 1 26 27 A4.6 4.6 0 1 1 21.4 22.4 A7.4 7.4 0 1 1 28.8 29.8 A10 10 0 0 1 14.4 27" stroke="#7a6640" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <g stroke="#9a8458" stroke-width=".9" stroke-linecap="round"><path d="M33.2 18.4 L35.2 16.6 M35.4 24 L38 23.4 M34.4 30.4 L36.6 31.8 M17 16 L15.4 14"/></g>
    ${SV.shine("M15.6 19 C17 16.4 19.6 14.6 22.6 14.2", 1.3, 0.8)}`,

  crystal: `${MAT_HALO("185,154,255", 23)}
    <defs>${SV.lin("a", 0, 4, 0, 42, [[0, "#f4ecff"], [0.4, "#b99aff"], [1, "#5a3aa8"]])}${SV.lin("b", 0, 12, 0, 42, [[0, "#d8c8ff"], [0.5, "#8f73e0"], [1, "#3e2680"]])}</defs>
    ${SV.ground(13, 0.32)}
    <g stroke="#2e1a66" stroke-width="1.1" stroke-linejoin="round">
      <path d="M13.6 41 L9 26.6 L13.6 14.6 L18.4 26.6 Z" fill="url(#$b)"/>
      <path d="M34.6 41 L31.6 29 L36.6 19.6 L40.6 29 Z" fill="url(#$b)"/>
      <path d="M24 41 L18 22 L24 5 L30 22 Z" fill="url(#$a)"/>
    </g>
    <path d="M24 5 L30 22 L24 41 Z" fill="#ffffff" opacity=".22"/><path d="M13.6 14.6 L18.4 26.6 L13.6 41Z M36.6 19.6 L40.6 29 L34.6 41Z" fill="#ffffff" opacity=".16"/>
    ${SV.shine("M22.4 11 L20.4 18.4", 1.4, 0.95)}<circle cx="27.6" cy="15" r="1.1" fill="#fff"/>`,

  bedrock: MAT_ROCK({ top: ["#6c6680", "#4a4558"], left: ["#4a4558", "#2e2a38"], right: ["#38343f", "#1e1b24"], line: "#0f0d13" },
    `<path d="M14 26 L18 29.6 L16.6 34 M30 25.4 L28 30.6 L32 33.4 M21.6 15.6 L25 18.6 L29.6 17" stroke="#100e15" stroke-width="1.1" fill="none" stroke-linecap="round"/>
     <g fill="#b99aff"><path d="M24.6 30 L26 27.4 L27.4 30 L26 32Z"/><circle cx="17" cy="21" r=".8"/><circle cx="34" cy="28" r=".7"/></g>`),

  core: `${MAT_HALO("255,211,110", 24)}
    <defs>${SV.rad("o", 20, 19, 15, [[0, "#ffffff"], [0.25, "#fff2c0"], [0.6, "#ffd36e"], [1, "#d8821a"]])}</defs>
    <g stroke="#fff2c0" stroke-width="1.6" stroke-linecap="round" opacity=".85"><path d="M24 2.6 V8 M24 40 V45.4 M2.6 24 H8 M40 24 H45.4 M8.8 8.8 L12.6 12.6 M35.4 35.4 L39.2 39.2 M8.8 39.2 L12.6 35.4 M35.4 12.6 L39.2 8.8"/></g>
    <circle cx="24" cy="24" r="13" fill="url(#$o)" stroke="#a8600e" stroke-width="1.2"/>
    <ellipse cx="24" cy="24" rx="17.6" ry="5.2" fill="none" stroke="#ffe7a0" stroke-width="1.2" transform="rotate(-24 24 24)" opacity=".8"/>
    <path d="M17 25 C19 20 23 18 28 18.6 M21 30.4 C25 28.6 28.4 26 30.6 22" stroke="#fffbe8" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>
    ${SV.shine("M15.4 19.6 C16.6 15.6 19.6 13.2 23.4 12.6", 1.8, 0.95)}`,

  /* ===== 古代の遺跡 (はじまりの星の飾りの素材) ===== */
  // 古代石: 白い切り石の塊。互い違いの目地・丸い紋の彫り・上に苔と小さな花・右の面に垂れる蔦
  ruin: MAT_CUBE({ top: ["#fbf4e2", "#ddd2b8"], left: ["#e6dbc0", "#b9ab8b"], right: ["#c9bb9a", "#908163"], line: "#5a4e38" },
    `<defs>${SV.face("mo", 9, 24, "#b8ec8c", "#68a850", "#3a6e2c")}</defs>
     <g stroke="#8c7d5e" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85">
       <path d="M8.5 24.1 L24 31.9 L39.5 24.1 M16.2 19.7 V28 M12 25.9 V34.2 M20 29.9 V38.2 M31.8 19.7 V28 M28 29.9 V38.2 M36 25.9 V34.2"/>
     </g>
     <ellipse cx="15.6" cy="31" rx="2.6" ry="3.1" transform="rotate(-27 15.6 31)" fill="none" stroke="#7a6a4a" stroke-width="1.1"/>
     <path d="M8.5 15.8 L17.6 11.2 C20.6 12.6 20.2 14.8 23.2 16.2 C21.4 18 17.6 17.4 15.4 19 C14 21.4 12.6 23.2 11.2 22.2 C10.6 20.2 9.4 18.8 8.5 17.8Z" fill="url(#$mo)" stroke="#2c5a20" stroke-width=".8"/>
     <circle cx="14.2" cy="14.8" r="1.3" fill="#ff9ec6"/><circle cx="14.2" cy="14.8" r=".5" fill="#ffe680"/>
     <path d="M34.6 18.4 C33.2 21.6 35.6 24 34.2 27.4 C33.4 29.4 34.4 31 33.8 33" stroke="#2f7a3c" stroke-width="1.2" fill="none" stroke-linecap="round"/>
     <g fill="#5cbf68" stroke="#25602e" stroke-width=".6"><ellipse cx="32.4" cy="22.6" rx="1.8" ry="1.2"/><ellipse cx="35.8" cy="27.4" rx="1.8" ry="1.2"/><ellipse cx="32.6" cy="31.4" rx="1.6" ry="1.1"/></g>`),

  // 蔦: 上の枝から垂れる蔓に、左右互い違いのハート形の葉と巻きひげ
  vine: `<defs>${SV.face("v", 6, 40, "#a8ec84", "#4cb06a", "#246a38")}${SV.face("v2", 6, 40, "#8ed874", "#3a9a58", "#1c5a2e")}</defs>
    ${SV.ground(12, 0.25)}
    <path d="M9 6.4 C16 4.6 30 4.4 39 6.8" stroke="#6b4428" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M22 6 C17 12 27 17 22 23 C18 28 26 33 23 41" stroke="#2f7a3c" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M30 6.2 C33 10 29.6 13.4 32 16.6 C33.4 18.6 35.6 18.4 35.6 16.4" stroke="#2f7a3c" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <g stroke="#1d5228" stroke-width=".9" stroke-linejoin="round">
      <path transform="translate(20.6 11) rotate(-40)" d="M0 0 C-4.6 -4.2 -9.4 0.2 -6.2 4.6 C-4.4 7 -1.4 7.6 0 9.4 C1.4 7.6 4.4 7 6.2 4.6 C9.4 0.2 4.6 -4.2 0 0Z" fill="url(#$v)"/>
      <path transform="translate(24.4 18.4) rotate(38)" d="M0 0 C-4.2 -3.8 -8.6 0.2 -5.6 4.2 C-4 6.4 -1.2 7 0 8.6 C1.2 7 4 6.4 5.6 4.2 C8.6 0.2 4.2 -3.8 0 0Z" fill="url(#$v2)"/>
      <path transform="translate(20.4 27) rotate(-44)" d="M0 0 C-4.4 -4 -9 0.2 -5.9 4.4 C-4.2 6.7 -1.3 7.3 0 9 C1.3 7.3 4.2 6.7 5.9 4.4 C9 0.2 4.4 -4 0 0Z" fill="url(#$v)"/>
      <path transform="translate(24.6 33.8) rotate(34)" d="M0 0 C-3.6 -3.3 -7.4 0.2 -4.8 3.6 C-3.4 5.5 -1 6 0 7.4 C1 6 3.4 5.5 4.8 3.6 C7.4 0.2 3.6 -3.3 0 0Z" fill="url(#$v2)"/>
    </g>
    <g stroke="#d4ffb4" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".75"><path d="M17.8 12.6 L14.6 15.4 M22.6 22.4 L26 24.2 M17.6 28.6 L14.4 31.4"/></g>
    <circle cx="27.6" cy="29.4" r="1.5" fill="#ffb0d0" stroke="#c0507e" stroke-width=".5"/><circle cx="27.6" cy="29.4" r=".55" fill="#ffe680"/>`,

  // 虹晶: 虹色の大きな結晶の群れ (桃 → 藤 → 空 → 薄荷)。白い稜線ときらめき
  iris: `${MAT_HALO("175,205,255", 23)}
    <defs>${SV.lin("a", 18, 4, 30, 42, [[0, "#fff4fb"], [0.25, "#ffb0de"], [0.5, "#c8b0ff"], [0.75, "#96ceff"], [1, "#5a8ad8"]])}
      ${SV.lin("b", 8, 12, 18, 42, [[0, "#f4faff"], [0.4, "#9ef0de"], [0.75, "#8ab8ff"], [1, "#4a62b8"]])}
      ${SV.lin("c", 31, 16, 41, 42, [[0, "#fffaf0"], [0.4, "#ffe2a8"], [0.75, "#ffa8d4"], [1, "#9a5ab8"]])}</defs>
    ${SV.ground(14, 0.3)}
    <g stroke="#3a3a8a" stroke-width="1.1" stroke-linejoin="round">
      <path d="M12.4 41 L7.2 28 L10.6 15.4 L17 26.6 Z" fill="url(#$b)"/>
      <path d="M35.6 41 L31 30 L37.4 18.6 L41.2 29.4 Z" fill="url(#$c)"/>
      <path d="M23.6 41 L17 21.4 L25 4.6 L31 22 Z" fill="url(#$a)"/>
    </g>
    <path d="M25 4.6 L31 22 L23.6 41 Z" fill="#ffffff" opacity=".24"/><path d="M10.6 15.4 L17 26.6 L12.4 41Z M37.4 18.6 L41.2 29.4 L35.6 41Z" fill="#ffffff" opacity=".18"/>
    ${SV.shine("M22.6 11 L20.2 18.6", 1.4, 0.95)}<path d="M33 9 L33.8 11.2 L36 12 L33.8 12.8 L33 15 L32.2 12.8 L30 12 L32.2 11.2Z" fill="#fff"/><circle cx="12.6" cy="20.4" r="1" fill="#fff"/>`,
};
for (const key in MAT_ICONS) defSVG("mat/" + key, MAT_VB, MAT_ICONS[key], { dom: true });
