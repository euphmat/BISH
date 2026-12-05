"use strict";
/* =========================================================
   svg/materials-neon.js - ネオンの星の素材のアイコン (48x48)  名前: mat/<素材のキー>

   霧の立ちこめるゴシックの工業都市の 30 種 (霧の青緑・ガス灯の琥珀・緋の木々・真鍮と錆・尖塔の十字の光)。
   描き方のきまりは svg/materials.js と同じ: 光は左上から・輪郭は素材色を暗くした線・下に地面の影・光る素材は後光 (MAT_HALO)。
   土台の MAT_ROCK / MAT_CUBE / MAT_HALO も svg/materials.js のものを使う (先に読まれている)
   ========================================================= */

const nicN = v => +v.toFixed(2);

// 平行四辺形の面に石積みの目地を引く (o = 角・u = 段の向き・v = 下の向き。rows 段 × cols 個、段ごとに半分ずらす)
function nicGrid(ox, oy, ux, uy, vx, vy, rows, cols){
  const P = (a, b) => `${nicN(ox + ux * a + vx * b)} ${nicN(oy + uy * a + vy * b)}`;
  let d = "";
  for (let r = 1; r < rows; r++) d += `M${P(0, r / rows)} L${P(1, r / rows)} `;
  for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++){
    const a = (c + (r % 2 ? 0.5 : 0)) / cols;
    if (a > 0.02 && a < 0.98) d += `M${P(a, r / rows)} L${P(a, (r + 1) / rows)} `;
  }
  return d;
}

// 歯車の輪郭 (歯 n 枚)
function nicGear(cx, cy, ro, ri, n){
  let d = "";
  const s = Math.PI * 2 / n;
  for (let k = 0; k < n; k++) for (const [r, o] of [[ri, -0.36], [ro, -0.2], [ro, 0.2], [ri, 0.36]])
    d += (d ? "L" : "M") + nicN(cx + Math.cos((k + o) * s) * r) + " " + nicN(cy + Math.sin((k + o) * s) * r) + " ";
  return d + "Z";
}

// 文字盤の目盛り (n 本。4 本に 1 本は長く)
function nicTicks(cx, cy, r1, r2, n){
  let d = "";
  for (let k = 0; k < n; k++){
    const a = k / n * Math.PI * 2, r0 = k % (n / 4) ? r1 : r1 - 1.4;
    d += `M${nicN(cx + Math.cos(a) * r0)} ${nicN(cy + Math.sin(a) * r0)} L${nicN(cx + Math.cos(a) * r2)} ${nicN(cy + Math.sin(a) * r2)} `;
  }
  return d;
}

// 4 つの角のきらめき
const nicStar = (x, y, r) => `M${nicN(x)} ${nicN(y - r)} L${nicN(x + r * 0.24)} ${nicN(y - r * 0.24)} L${nicN(x + r)} ${nicN(y)} L${nicN(x + r * 0.24)} ${nicN(y + r * 0.24)} L${nicN(x)} ${nicN(y + r)} L${nicN(x - r * 0.24)} ${nicN(y + r * 0.24)} L${nicN(x - r)} ${nicN(y)} L${nicN(x - r * 0.24)} ${nicN(y - r * 0.24)}Z`;

// 灯り花の釣り鐘 (x, y = 鐘のまんなか。上の端は y − 4・下の縁は y + 5)
const nicBell = (x, y) => `M${nicN(x - 4.2)} ${nicN(y + 5)} C${nicN(x - 4.6)} ${nicN(y - 1)} ${nicN(x - 3)} ${nicN(y - 4)} ${nicN(x)} ${nicN(y - 4)} C${nicN(x + 3)} ${nicN(y - 4)} ${nicN(x + 4.6)} ${nicN(y - 1)} ${nicN(x + 4.2)} ${nicN(y + 5)} Q${nicN(x + 2.8)} ${nicN(y + 3.6)} ${nicN(x + 1.4)} ${nicN(y + 5.2)} Q${nicN(x)} ${nicN(y + 3.8)} ${nicN(x - 1.4)} ${nicN(y + 5.2)} Q${nicN(x - 2.8)} ${nicN(y + 3.6)} ${nicN(x - 4.2)} ${nicN(y + 5)}Z`;

// スレートの屋根瓦 (下の段から重ねる: 上の段が下の段の頭を隠す)
function nicSlate(){
  let s = "";
  for (const [y, x0, n, g] of [[27, 7, 4, "t0"], [19, 11.25, 3, "t1"], [11, 15.5, 2, "t2"]]){
    for (let k = 0; k < n; k++){
      const x = nicN(x0 + k * 8.5), w = 8.5, h = 12, R = nicN(x + w), B = y + h;
      s += `<path d="M${x} ${y} H${R} V${B - 3} Q${R} ${B} ${nicN(R - 3)} ${B} H${nicN(x + 3)} Q${x} ${B} ${x} ${B - 3}Z" fill="url(#$${g})" stroke="#141a24" stroke-width="1"/>`;
      s += `<path d="M${nicN(x + 1.4)} ${B - 3.4} V${y + 5}" stroke="#c8d6ea" stroke-width=".8" opacity=".45" stroke-linecap="round"/>`;
      s += `<path d="M${nicN(x + 2)} ${B - 1.2} H${nicN(R - 2)}" stroke="#0e131a" stroke-width=".8" opacity=".5"/>`;
    }
  }
  return s;
}

// 宝石の切り子 (外の 8 点と台座の面 8 点のあいだに面を張る)
function nicGem(out, tab, cols){
  let s = "";
  for (let i = 0; i < out.length; i++){
    const j = (i + 1) % out.length;
    s += `<path d="M${out[i]} L${out[j]} L${tab[j]} L${tab[i]}Z" fill="${cols[i]}"/>`;
  }
  return s;
}

const NEON_ICONS = {
  /* ===== 霧の街 ===== */
  smog: `<defs>${SV.face("s", 8, 38, "#b3abc9", "#6a6280", "#342e42")}${SV.rad("m", 24, 34, 21, [[0, "#5fc9b4", 0.32], [1, "#5fc9b4", 0]])}</defs>
    <ellipse cx="24" cy="33" rx="21" ry="10" fill="url(#$m)"/>
    ${SV.ground(13, 0.22)}
    <g fill="#231e2c" stroke="#231e2c" stroke-width="2.6"><circle cx="13.6" cy="30" r="6.6"/><circle cx="22.6" cy="23.6" r="8.8"/><circle cx="32.6" cy="28.6" r="7.2"/><circle cx="30.4" cy="13.4" r="4.4"/><circle cx="35.6" cy="6.8" r="2.8"/><rect x="8" y="28" width="32" height="9" rx="4.5"/></g>
    <g fill="url(#$s)"><circle cx="13.6" cy="30" r="6.6"/><circle cx="22.6" cy="23.6" r="8.8"/><circle cx="32.6" cy="28.6" r="7.2"/><circle cx="30.4" cy="13.4" r="4.4"/><circle cx="35.6" cy="6.8" r="2.8"/><rect x="8" y="28" width="32" height="9" rx="4.5"/></g>
    <path d="M10.6 35.4 Q24 38.6 37.6 35.2" stroke="#3e3650" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M13.4 33 Q19 30.6 24 32 M27 32.6 Q31 30.4 35.4 32" stroke="#8ff0dc" stroke-width="1" fill="none" stroke-linecap="round" opacity=".6"/>
    <g fill="#17131c"><circle cx="18" cy="27" r="1"/><circle cx="27.6" cy="30.4" r=".8"/><circle cx="33" cy="24" r=".7"/><circle cx="14.4" cy="31.6" r=".6"/><circle cx="31" cy="14.6" r=".6"/></g>
    ${SV.shine("M16 19.6 A8 8 0 0 1 23.4 15.2", 1.6, 0.6)}${SV.shine("M27.6 11.6 A4 4 0 0 1 30.6 9.4", 1.1, 0.5)}`,

  slate: `<defs>${SV.face("t0", 27, 39, "#8a9ab4", "#4a5a72", "#1c2430")}${SV.face("t1", 19, 31, "#8a9ab4", "#4a5a72", "#1c2430")}${SV.face("t2", 11, 23, "#9aaac4", "#52627a", "#222a36")}${SV.face("rg", 8, 12.6, "#6a7684", "#2e3540", "#151a20")}</defs>
    ${SV.ground(18)}
    ${nicSlate()}
    <g fill="#5fc9b4" opacity=".55"><circle cx="10" cy="36.6" r=".9"/><circle cx="30.6" cy="29" r=".8"/><circle cx="21" cy="37.4" r=".7"/></g>
    <path d="M24 3.4 V9 M21.6 5.6 H26.4" stroke="#5fc9b4" stroke-width="3.4" stroke-linecap="round" opacity=".35"/>
    <path d="M24 3.4 V9 M21.6 5.6 H26.4" stroke="#c8fff4" stroke-width="1.3" stroke-linecap="round"/>
    <rect x="14.6" y="8.6" width="18.8" height="3.6" rx="1.6" fill="url(#$rg)" stroke="#0e1216" stroke-width=".9"/>
    ${SV.shine("M16.4 9.8 H25", 0.9, 0.5)}`,

  brick: MAT_CUBE({ top: ["#e0937a", "#b85e46"], left: ["#b4553e", "#7a2c1e"], right: ["#93412e", "#561c12"], line: "#2a0e08" },
    `<g stroke="#d4c0b0" stroke-width=".95" fill="none" stroke-linecap="round" opacity=".85">
       <path d="${nicGrid(8.5, 15.8, 15.5, 7.8, 0, 16.6, 4, 2)}${nicGrid(24, 23.6, 15.5, -7.8, 0, 16.6, 4, 2)}"/>
       <path d="${nicGrid(8.5, 15.8, 15.5, -7.8, 15.5, 7.8, 3, 2)}" opacity=".8"/>
     </g>
     <g fill="#3a140c" opacity=".35"><path d="M12 27.6 L16 29.6 L16 32.6 L12 30.6Z"/><path d="M30 31 L34 29 L34 32 L30 34Z"/></g>
     <g fill="#5fc9b4" opacity=".6"><circle cx="10.4" cy="31.6" r=".9"/><circle cx="12" cy="32.6" r=".6"/><circle cx="37.6" cy="30.4" r=".8"/></g>`),

  cobble: `<defs>${SV.face("sd", 26, 42, "#4e4856", "#38333f", "#1e1a24")}${SV.face("a", 18, 38, "#c3bdca", "#8e8898", "#5a5464")}${SV.face("b", 18, 38, "#a9a3b2", "#78727f", "#4a4552")}</defs>
    ${SV.ground(18)}
    <path d="M5 28 Q5 19.4 24 18.6 Q43 19.4 43 28 V31.6 Q43 40.6 24 41.4 Q5 40.6 5 31.6Z" fill="url(#$sd)" stroke="#141118" stroke-width="1.2"/>
    <ellipse cx="24" cy="28" rx="19" ry="9.4" fill="#26212c"/>
    <g stroke="#15121a" stroke-width=".9">
      <ellipse cx="18" cy="21.6" rx="3.8" ry="1.9" fill="url(#$a)"/><ellipse cx="26.8" cy="21.4" rx="3.9" ry="1.9" fill="url(#$b)"/>
      <ellipse cx="11.6" cy="25.2" rx="4" ry="2.1" fill="url(#$b)"/><ellipse cx="20.2" cy="25.4" rx="4" ry="2.1" fill="url(#$a)"/><ellipse cx="28.8" cy="25.2" rx="4" ry="2.1" fill="url(#$b)"/><ellipse cx="36.6" cy="25.4" rx="3.8" ry="2" fill="url(#$a)"/>
      <ellipse cx="9.8" cy="29.6" rx="4.2" ry="2.3" fill="url(#$a)"/><ellipse cx="18.6" cy="29.6" rx="4.2" ry="2.3" fill="url(#$b)"/><ellipse cx="27.4" cy="29.6" rx="4.2" ry="2.3" fill="url(#$a)"/><ellipse cx="36.2" cy="29.6" rx="4.2" ry="2.3" fill="url(#$b)"/>
      <ellipse cx="14.6" cy="33.8" rx="4.4" ry="2.3" fill="url(#$b)"/><ellipse cx="23.6" cy="33.8" rx="4.4" ry="2.3" fill="url(#$a)"/><ellipse cx="32.6" cy="33.8" rx="4.4" ry="2.3" fill="url(#$b)"/>
    </g>
    <g stroke="#ffffff" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".55"><path d="M15.8 21 Q17.4 20.2 19.4 20.4 M9 24.6 Q10.6 23.8 12.6 24 M17.6 24.8 Q19.4 24 21.4 24.2 M7.6 29 Q9.4 28.2 11.4 28.4 M24.8 29 Q26.6 28.2 28.6 28.4 M21 33.2 Q22.8 32.4 24.8 32.6"/></g>
    <g fill="#5fc9b4" opacity=".7"><circle cx="22.4" cy="23.4" r=".8"/><circle cx="15.4" cy="27.6" r=".7"/><circle cx="32" cy="31.8" r=".8"/><circle cx="24" cy="27.4" r=".6"/><circle cx="32.8" cy="23.2" r=".6"/></g>`,

  lamp: `${MAT_HALO("255,170,70", 23)}
    <defs>${SV.face("i", 6, 18, "#7a8696", "#2e3540", "#151a20")}${SV.rad("g", 24, 26, 11, [[0, "#fffbe6"], [0.35, "#ffd36e"], [0.8, "#ff9a2e"], [1, "#c25a14"]])}${SV.face("ib", 34, 39, "#5a6674", "#2e3540", "#151a20")}</defs>
    ${SV.ground(8, 0.25)}
    <path d="M24 38 V42.4" stroke="#151a20" stroke-width="2" stroke-linecap="round"/>
    <path d="M15.6 17 H32.4 L29.8 35 H18.2 Z" fill="url(#$g)" stroke="#11151a" stroke-width="1.4" stroke-linejoin="round"/>
    <ellipse cx="24" cy="27" rx="2.2" ry="3.6" fill="#fffdf0"/><path d="M24 22.6 C25.4 24.6 25.2 25.6 24 27" stroke="#fff" stroke-width=".8" fill="none"/>
    <path d="M20.8 17 L21.6 35 M27.2 17 L26.4 35" stroke="#1c2128" stroke-width="1.5"/>
    <path d="M13.4 17.4 L24 7.6 L34.6 17.4 Z" fill="url(#$i)" stroke="#0e1216" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M15.2 16.6 L24 9.2" stroke="#a8b8c8" stroke-width="1" opacity=".6" stroke-linecap="round"/>
    <rect x="13" y="16" width="22" height="2.6" rx="1" fill="#3e4854" stroke="#0e1216" stroke-width=".9"/>
    <path d="M17.6 35 H30.4 L28 38.6 H20 Z" fill="url(#$ib)" stroke="#0e1216" stroke-width="1"/>
    <path d="M24 2.2 L25.6 5.2 L24 7.8 L22.4 5.2Z" fill="#d8aa52" stroke="#5a3c10" stroke-width=".7"/>
    ${SV.shine("M17.4 19.6 L18.6 31", 1.4, 0.7)}`,

  glass: `${MAT_HALO("90,230,205", 23)}
    <defs>${SV.face("f", 4, 42, "#efe9dc", "#b9b2a2", "#6e675a")}
      <clipPath id="$w"><path d="M14 40.6 V20.4 Q14 11.6 24 7.4 Q34 11.6 34 20.4 V40.6 Z"/></clipPath>
      ${SV.lin("t", 14, 8, 34, 40, [[0, "#c8fff4"], [0.5, "#3fbfae"], [1, "#0e5a52"]])}
      ${SV.lin("o", 0, 24, 0, 41, [[0, "#ffe6a0"], [1, "#d08a1a"]])}
      ${SV.lin("p", 0, 16, 0, 24, [[0, "#ff9ae6"], [1, "#9a2a86"]])}</defs>
    ${SV.ground(14, 0.3)}
    <path d="M10.6 42 V20 Q10.6 8.6 24 3.6 Q37.4 8.6 37.4 20 V42 Z" fill="url(#$f)" stroke="#3e392f" stroke-width="1.2" stroke-linejoin="round"/>
    <g clip-path="url(#$w)">
      <rect x="13" y="4" width="22" height="38" fill="url(#$t)"/>
      <rect x="13" y="24" width="11" height="8" fill="url(#$o)"/><rect x="24" y="32" width="11" height="9" fill="url(#$o)"/>
      <rect x="24" y="16" width="11" height="8" fill="url(#$p)" opacity=".85"/><rect x="13" y="32" width="11" height="9" fill="#1f8a7e"/>
      <path d="M13 4 H24 L13 22Z" fill="#e8fffb" opacity=".35"/>
    </g>
    <circle cx="24" cy="14.4" r="4" fill="url(#$o)" stroke="#16221f" stroke-width="1.3"/>
    <path d="M24 10.4 V18.4 M20 14.4 H28" stroke="#16221f" stroke-width=".8"/>
    <path d="M24 18.4 V40.6 M14 24 H34 M14 32 H34 M24 7.4 V10.4" stroke="#16221f" stroke-width="1.3"/>
    <path d="M14 40.6 V20.4 Q14 11.6 24 7.4 Q34 11.6 34 20.4 V40.6 Z" fill="none" stroke="#16221f" stroke-width="1.4"/>
    <path d="M8.6 41.8 H39.4" stroke="#3e392f" stroke-width="2.4" stroke-linecap="round"/>
    ${SV.shine("M15.8 30 V21 Q15.8 13.6 21 10", 1.3, 0.75)}`,

  ironwork: `<defs>${SV.lin("i", 21, 0, 27, 0, [[0, "#8a9aaa"], [0.45, "#3a434f"], [1, "#161a20"]])}${SV.face("r", 36.4, 40, "#8a9aaa", "#3a434f", "#161a20")}${SV.face("h", 3, 17, "#9aaaba", "#46505c", "#1a1e24")}</defs>
    ${SV.ground(14)}
    <g fill="none" stroke-linecap="round">
      <path d="M22.6 34 C16 34 11.6 30.6 11.6 26 C11.6 22.6 14.6 21 16.8 22.4 C18.6 23.6 18 26.2 16 26 M25.4 34 C32 34 36.4 30.6 36.4 26 C36.4 22.6 33.4 21 31.2 22.4 C29.4 23.6 30 26.2 32 26" stroke="#0e1114" stroke-width="3.6"/>
      <path d="M22.6 34 C16 34 11.6 30.6 11.6 26 C11.6 22.6 14.6 21 16.8 22.4 C18.6 23.6 18 26.2 16 26 M25.4 34 C32 34 36.4 30.6 36.4 26 C36.4 22.6 33.4 21 31.2 22.4 C29.4 23.6 30 26.2 32 26" stroke="#3e4854" stroke-width="2"/>
      <path d="M12.4 28 C12 25 13.4 22.6 15.6 22.2 M26 33 C30 32.6 33.4 31 34.8 28.6" stroke="#9aaaba" stroke-width=".7" opacity=".8"/>
    </g>
    <rect x="22.4" y="15" width="3.2" height="23" fill="url(#$i)" stroke="#0e1114" stroke-width=".9"/>
    <rect x="8.4" y="36.4" width="31.2" height="3.6" rx="1.2" fill="url(#$r)" stroke="#0e1114" stroke-width=".9"/>
    <g fill="#a8b8c8"><circle cx="12" cy="38.2" r=".8"/><circle cx="24" cy="38.2" r=".8"/><circle cx="36" cy="38.2" r=".8"/></g>
    <g fill="url(#$h)" stroke="#0e1114" stroke-width="1" stroke-linejoin="round">
      <path d="M23 13.6 C18.4 14.2 14.8 11.4 15.6 7 C17.2 9.4 19.6 10.6 22.6 10.6Z"/><path d="M25 13.6 C29.6 14.2 33.2 11.4 32.4 7 C30.8 9.4 28.4 10.6 25.4 10.6Z"/>
      <path d="M24 2.6 C26.4 5.8 27.4 9 26 12.6 L24 14.6 L22 12.6 C20.6 9 21.6 5.8 24 2.6Z"/>
    </g>
    <rect x="20.6" y="14.2" width="6.8" height="2.6" rx="1" fill="#3e4854" stroke="#0e1114" stroke-width=".9"/>
    <g fill="#4fb3a0" opacity=".65"><circle cx="13" cy="27.4" r="1"/><circle cx="35" cy="29.4" r=".9"/><circle cx="20" cy="38.4" r=".9"/><circle cx="25" cy="24" r=".6"/></g>
    ${SV.shine("M23 5.6 C22 8 22 10.4 22.8 12", 1, 0.7)}`,

  /* ===== 緋の樹海 ===== */
  redwood: `<defs>${SV.face("b", 14, 38, "#ad4c4e", "#6e2c2e", "#3a1214")}${SV.rad("e", 33, 24.5, 9, [[0, "#ffc4ac"], [0.6, "#e0745e"], [1, "#a03a34"]])}${SV.face("lf", 6, 16, "#ff8a96", "#c23a4c", "#6e1424")}</defs>
    ${SV.ground(17)}
    <path d="M9 15 H33 V34 H9 Q5 34 5 24.5 Q5 15 9 15Z" fill="url(#$b)" stroke="#220809" stroke-width="1.2" stroke-linejoin="round"/>
    <g stroke="#2a0a0c" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".75"><path d="M8 19.5 H30 M11 24.5 H26 M8 29.6 H29"/></g>
    <g stroke="#e8907e" stroke-width=".8" stroke-linecap="round" fill="none" opacity=".55"><path d="M12 17.4 H24 M16 27 H22 M10 32 H18"/></g>
    <ellipse cx="33" cy="24.5" rx="7.6" ry="9.6" fill="url(#$e)" stroke="#220809" stroke-width="1.2"/>
    <g fill="none" stroke="#9a2e2a" stroke-width=".9"><ellipse cx="33" cy="24.5" rx="5.4" ry="6.8"/><ellipse cx="33" cy="24.5" rx="3.2" ry="4.1"/></g>
    <ellipse cx="33" cy="24.5" rx="1.2" ry="1.6" fill="#9a2e2a"/>
    <path d="M14 15 C13.6 11.4 15.6 9 18 8.6 C18.2 11.6 16.6 13.6 14 15Z" fill="url(#$lf)" stroke="#4a0a14" stroke-width=".8"/>
    <path d="M19.4 15 C20 12 22.6 10.6 24.6 11 C24 13.4 22 14.8 19.4 15Z" fill="url(#$lf)" stroke="#4a0a14" stroke-width=".8"/>`,

  redleaf: `<defs>${SV.face("l", 4, 34, "#ffa4ae", "#d0404e", "#6e1424")}${SV.face("l2", 10, 36, "#ec6474", "#a82a3a", "#540e1a")}</defs>
    ${SV.ground(11, 0.3)}
    <path d="M24 42 V24" stroke="#3a1214" stroke-width="2.2" stroke-linecap="round"/>
    <g stroke="#3e0810" stroke-width="1.1" stroke-linejoin="round">
      <path d="M22 29 C16 30 9 27 5 20 L8.4 19.6 L6.6 16.4 C12 14.6 19 18 22 29Z" fill="url(#$l2)"/>
      <path d="M26 29 C32 30 39 27 43 20 L39.6 19.6 L41.4 16.4 C36 14.6 29 18 26 29Z" fill="url(#$l2)"/>
      <path d="M24 3 C27 6 29 8 30.6 11.6 L28.8 12 C31.4 16.6 30 23 24 31 C18 23 16.6 16.6 19.2 12 L17.4 11.6 C19 8 21 6 24 3Z" fill="url(#$l)"/>
    </g>
    <g stroke="#ffd08a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85">
      <path d="M24 7 V28 M24 14 L20.6 11.4 M24 14 L27.4 11.4 M24 20 L20 16.8 M24 20 L28 16.8"/>
      <path d="M21 28 C15 27 10.6 23.6 8 19.6 M40 19.6 C37.4 23.6 33 27 27 28"/>
    </g>
    <path d="M38 34 C40.6 31 44 31.4 45 33.4 C43 36 40 36.4 38 34Z" fill="url(#$l)" stroke="#3e0810" stroke-width=".8"/>
    ${SV.shine("M20.6 12 C19.6 14.6 19.4 17 19.8 19.4", 1.3, 0.65)}`,

  glowbell: `${MAT_HALO("170,225,255", 23)}
    <defs>${SV.radBox("b", [[0, "#ffffff"], [0.55, "#ddf2ff"], [1, "#86c4f0"]])}${SV.face("st", 6, 42, "#7fc8b8", "#3e8a7a", "#1e4a40")}</defs>
    ${SV.ground(10, 0.3)}
    <path d="M14 41 C8 36 6 28 8 20 C12 26 14 33 14 41Z" fill="url(#$st)" stroke="#123a32" stroke-width=".9"/>
    <path d="M14 42 C13 30 16 14 26 8 C32 5 38 7 40 12" stroke="#123a32" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M14 42 C13 30 16 14 26 8 C32 5 38 7 40 12" stroke="url(#$st)" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M15.4 25.4 Q11 25.4 10.6 29 M19.8 15.4 Q22 15.4 22 18 M31 6.4 Q33 7.4 33 12.4" stroke="#1e4a40" stroke-width="1" fill="none" stroke-linecap="round"/>
    <g stroke="#3a6a9a" stroke-width=".8" fill="url(#$b)"><path d="${nicBell(10.6, 33)}"/><path d="${nicBell(22, 22)}"/><path d="${nicBell(33, 16.4)}"/></g>
    <g fill="#ffffff"><circle cx="10.6" cy="38.6" r="1"/><circle cx="22" cy="27.6" r="1"/><circle cx="33" cy="22" r="1"/></g>
    <circle cx="40" cy="12.6" r="2.2" fill="#d8f0ff" stroke="#3a6a9a" stroke-width=".7"/>
    ${SV.shine("M8.2 32 C8.2 30.4 8.8 29.4 9.8 29", 1, 0.9)}${SV.shine("M19.6 21 C19.6 19.4 20.2 18.4 21.2 18", 1, 0.9)}${SV.shine("M30.6 15.4 C30.6 13.8 31.2 12.8 32.2 12.4", 1, 0.9)}`,

  ashsoil: `<defs>${SV.rad("s", 19, 20, 22, [[0, "#9e9084"], [0.55, "#6a5e54"], [1, "#342b25"]])}</defs>
    ${SV.ground(17)}
    <path d="M7 31 C5 23 10 16 17 16.8 C19.4 12 27.6 10.6 31.6 15 C37.6 14 43 19.6 41.4 26.4 C42.6 33.6 35 39.4 26 38 C19.6 40.6 9.6 38 7 31Z" fill="url(#$s)" stroke="#1c1612" stroke-width="1.2"/>
    <g stroke="#d8d2c8" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"><path d="M10.6 27 C11 22.6 14.6 20.2 18.6 20.8"/><path d="M26.4 16.6 C29.6 15.4 33.4 16.6 35 19.4"/></g>
    <g fill="#28201a"><circle cx="18" cy="30" r="1.6"/><circle cx="34" cy="31" r="1.3"/><circle cx="25" cy="34" r="1.1"/><circle cx="12" cy="33.4" r=".9"/></g>
    <g fill="#ece8e0"><circle cx="22" cy="22.6" r=".9"/><circle cx="30.6" cy="27" r=".7"/><circle cx="15" cy="25" r=".6"/><circle cx="36.6" cy="24.4" r=".6"/><circle cx="28" cy="34.6" r=".5"/></g>
    <g><circle cx="21" cy="29" r="1.8" fill="#ff7a2a" opacity=".3"/><circle cx="21" cy="29" r=".7" fill="#ffc070"/><circle cx="32.6" cy="22" r="1.4" fill="#ff7a2a" opacity=".3"/><circle cx="32.6" cy="22" r=".5" fill="#ffc070"/></g>`,

  /* ===== 工場 ===== */
  pipe: `<defs>${SV.rad("gz", 37.4, 33.6, 4.6, [[0, "#ffffff"], [0.7, "#f2ead6"], [1, "#b8a888"]])}${SV.face("fv", 24, 38, "#ffe2a0", "#c99a45", "#6e4c14")}${SV.lin("fh", 22, 0, 36, 0, [[0, "#ffe2a0"], [0.5, "#c99a45"], [1, "#6e4c14"]])}</defs>
    ${SV.ground(17)}
    <path d="M5 31 H17 Q29 31 29 19 V6" stroke="#3a2606" stroke-width="12.4" fill="none"/>
    <path d="M5 31 H17 Q29 31 29 19 V6" stroke="#b08430" stroke-width="10" fill="none"/>
    <path d="M5 34.2 H17 Q32.2 34.2 32.2 19 V6" stroke="#6e4c14" stroke-width="3" fill="none" opacity=".75"/>
    <path d="M5 28 H17 Q26 28 26 19 V6" stroke="#f8e0a2" stroke-width="2.6" fill="none" opacity=".8"/>
    <ellipse cx="5" cy="31" rx="1.6" ry="5" fill="#241804" stroke="#3a2606" stroke-width=".8"/>
    <ellipse cx="29" cy="6" rx="5" ry="1.6" fill="#241804" stroke="#3a2606" stroke-width=".8"/>
    <rect x="10.4" y="24.2" width="3.6" height="13.6" rx="1.2" fill="url(#$fv)" stroke="#3a2606" stroke-width=".9"/>
    <rect x="22.2" y="11.2" width="13.6" height="3.6" rx="1.2" fill="url(#$fh)" stroke="#3a2606" stroke-width=".9"/>
    <g fill="#fff2c8"><circle cx="12.2" cy="26.2" r=".8"/><circle cx="12.2" cy="35.8" r=".8"/><circle cx="24.2" cy="13" r=".8"/><circle cx="33.8" cy="13" r=".8"/></g>
    <g fill="#4fb3a0" opacity=".7"><circle cx="20" cy="33.6" r="1"/><circle cx="21.6" cy="34.4" r=".6"/><circle cx="31" cy="23" r=".8"/></g>
    <path d="M31 28.4 L34 31" stroke="#3a2606" stroke-width="3" stroke-linecap="round"/><path d="M31 28.4 L34 31" stroke="#c99a45" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="37.4" cy="33.6" r="6.2" fill="#c99a45" stroke="#3a2606" stroke-width=".9"/>
    <circle cx="37.4" cy="33.6" r="4.6" fill="url(#$gz)" stroke="#6e4c14" stroke-width=".6"/>
    <path d="${nicTicks(37.4, 33.6, 3.2, 4.2, 8)}" stroke="#3a2a1a" stroke-width=".6"/>
    <path d="M37.4 33.6 L40.2 31" stroke="#c0282a" stroke-width="1" stroke-linecap="round"/><circle cx="37.4" cy="33.6" r=".8" fill="#2a1c08"/>
    ${SV.shine("M33.6 30.4 A4.6 4.6 0 0 1 36 28.6", 0.9, 0.8)}`,

  gear: `<defs>${SV.rad("g", 18, 18, 22, [[0, "#eef4fa"], [0.5, "#9aa6b4"], [1, "#4a5462"]])}${SV.rad("b", 34, 8, 9, [[0, "#ffe6a8"], [0.6, "#c99a45"], [1, "#6e4c14"]])}</defs>
    ${SV.ground(16)}
    <path d="${nicGear(36, 11, 7.6, 5.8, 8)}" fill="url(#$b)" stroke="#3a2606" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="36" cy="11" r="1.8" fill="#3a2606"/>
    <path d="${nicGear(22, 25, 16, 12.6, 12)}" fill="url(#$g)" stroke="#1e242c" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="22" cy="25" r="10.2" fill="none" stroke="#5a6472" stroke-width="1"/>
    <g fill="#1e242c" stroke="#5a6472" stroke-width=".6"><circle cx="22" cy="18.2" r="2.4"/><circle cx="28.5" cy="22.9" r="2.4"/><circle cx="26" cy="30.5" r="2.4"/><circle cx="18" cy="30.5" r="2.4"/><circle cx="15.5" cy="22.9" r="2.4"/></g>
    <circle cx="22" cy="25" r="3.6" fill="#ccd6e0" stroke="#1e242c" stroke-width="1"/><circle cx="22" cy="25" r="1.5" fill="#1e242c"/>
    <g fill="#a35a2c" opacity=".55"><circle cx="11" cy="31" r="1.1"/><circle cx="32.4" cy="33.4" r=".9"/></g>
    ${SV.shine("M10.4 19.6 A12.6 12.6 0 0 1 17 13.4", 1.6, 0.8)}`,

  girder: `<defs>${SV.lin("c", 0, 10, 0, 42, [[0, "#8ad8c8"], [0.5, "#3f7f74"], [1, "#163a34"]])}</defs>
    ${SV.ground(17)}
    <g stroke-linecap="round" fill="none">
      <path d="M5 29 L11 40 M15.67 23 L21.67 34 M26.33 17 L32.33 28 M37 11 L43 22 M5 29 L21.67 34 M11 40 L15.67 23 M15.67 23 L32.33 28 M21.67 34 L26.33 17 M26.33 17 L43 22 M32.33 28 L37 11" stroke="#0e2622" stroke-width="3.6"/>
      <path d="M5 29 L11 40 M15.67 23 L21.67 34 M26.33 17 L32.33 28 M37 11 L43 22 M5 29 L21.67 34 M11 40 L15.67 23 M15.67 23 L32.33 28 M21.67 34 L26.33 17 M26.33 17 L43 22 M32.33 28 L37 11" stroke="url(#$c)" stroke-width="2"/>
      <path d="M5 29 L37 11 M11 40 L43 22" stroke="#0e2622" stroke-width="6.4" stroke-linecap="square"/>
      <path d="M5 29 L37 11 M11 40 L43 22" stroke="url(#$c)" stroke-width="4.4" stroke-linecap="square"/>
      <path d="M5.4 27.4 L36.4 10 M11.4 38.4 L42.4 21" stroke="#c8fff4" stroke-width=".8" opacity=".7"/>
    </g>
    <g fill="#2e6a60" stroke="#0e2622" stroke-width=".8"><circle cx="15.67" cy="23" r="2.2"/><circle cx="26.33" cy="17" r="2.2"/><circle cx="21.67" cy="34" r="2.2"/><circle cx="32.33" cy="28" r="2.2"/></g>
    <g fill="#d8fff6"><circle cx="15.67" cy="23" r=".7"/><circle cx="26.33" cy="17" r=".7"/><circle cx="21.67" cy="34" r=".7"/><circle cx="32.33" cy="28" r=".7"/><circle cx="8.4" cy="27.2" r=".5"/><circle cx="40" cy="20.4" r=".5"/></g>
    <g fill="#a35a2c" opacity=".6"><circle cx="30" cy="14" r=".9"/><circle cx="17" cy="37" r=".8"/></g>`,

  soot: `<defs>${SV.face("s", 14, 40, "#5a5460", "#2a262c", "#0e0c10")}</defs>
    ${SV.ground(18, 0.4)}
    <path d="M4 39 C7 30 12 22 18 21 C20 17 26 15.6 30 18.6 C36 21 40 28 44 39 C38 40.6 10 40.6 4 39Z" fill="url(#$s)" stroke="#060508" stroke-width="1.1"/>
    <g fill="#141216"><ellipse cx="14" cy="33" rx="3" ry="1.6"/><ellipse cx="33" cy="31" rx="3.4" ry="1.8"/><ellipse cx="24" cy="27" rx="2.4" ry="1.3"/></g>
    <g stroke="#8a8494" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".6"><path d="M10 33 C12.6 28.4 15.4 25 18.6 23.6"/><path d="M22 20.6 C24.6 19 27.4 19 29.6 20.4"/></g>
    <g><circle cx="17" cy="35" r="2.2" fill="#ff6a1a" opacity=".35"/><circle cx="17" cy="35" r=".9" fill="#ffc070"/><circle cx="30" cy="28.6" r="1.9" fill="#ff6a1a" opacity=".35"/><circle cx="30" cy="28.6" r=".8" fill="#ffc070"/><circle cx="37" cy="36" r="1.6" fill="#ff6a1a" opacity=".3"/><circle cx="37" cy="36" r=".6" fill="#ffc070"/></g>
    <path d="M26 17 C23 13.6 28 11.4 25.4 7.8 C23.6 5.2 26 3.4 27.6 2.8" stroke="#6a6280" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".55"/>`,

  slag: `${MAT_HALO("255,110,50", 21)}
    <defs>${SV.face("s", 8, 40, "#745a5a", "#4a3636", "#1e1414")}</defs>
    ${SV.ground(16)}
    <path d="M7 32 L9 21 L17 13 L28 11 L38 17 L41 28 L35 37 L22 40 L12 38 Z" fill="url(#$s)" stroke="#120a0a" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M17 13 L21 22 L9 21 M21 22 L30 24 L38 17 M30 24 L35 37 M21 22 L22 40" stroke="#120a0a" stroke-width=".8" fill="none" opacity=".5"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 30 L17 27 L21 31 L27 28 L31 32 M24 17.6 L27 21.6 L33 20.6 M33 25 L36.6 28" stroke="#ff5a1a" stroke-width="3" opacity=".5"/>
      <path d="M12 30 L17 27 L21 31 L27 28 L31 32 M24 17.6 L27 21.6 L33 20.6 M33 25 L36.6 28" stroke="#ffc070" stroke-width="1.1"/>
    </g>
    <g fill="#1a0f0f"><circle cx="14" cy="24" r="1.4"/><circle cx="32.4" cy="31.4" r="1.1"/><circle cx="25" cy="35" r="1.2"/><circle cx="20" cy="15.6" r=".9"/></g>
    <circle cx="16" cy="35" r="1" fill="#ff9a40"/>
    ${SV.shine("M10 21 L17 14 L27 12", 1.2, 0.45)}`,

  /* ===== 霧の沼と海 ===== */
  fume: `${MAT_HALO("95,201,180", 21)}
    <defs>${SV.lin("m", 0, 4, 0, 42, [[0, "#f0fffc"], [0.5, "#8ff0dc"], [1, "#3fa898"]])}</defs>
    <ellipse cx="24" cy="40.6" rx="15" ry="3.6" fill="#3fa898" opacity=".45"/><ellipse cx="24" cy="40.6" rx="9.4" ry="2" fill="none" stroke="#c8fff4" stroke-width=".8" opacity=".6"/>
    <g fill="none" stroke-linecap="round">
      <path d="M10 38 C5.6 30 13.6 25.6 20 27.6 C27 29.8 30.4 24 26 18.6" stroke="#1e6a60" stroke-width="7" opacity=".35"/>
      <path d="M10 38 C5.6 30 13.6 25.6 20 27.6 C27 29.8 30.4 24 26 18.6" stroke="url(#$m)" stroke-width="5" opacity=".85"/>
      <path d="M38 37.4 C43 30 37 24 31 25.6 C25 27.2 21.6 20 25.6 15 C28.8 11 35 12 35 16" stroke="url(#$m)" stroke-width="3.6" opacity=".8"/>
      <path d="M20 10.4 C16.4 7.4 18.6 3.6 23 4.4 C26 5 26.4 8 24.4 9" stroke="url(#$m)" stroke-width="2.4" opacity=".75"/>
      <path d="M11.6 34 C10.6 30.4 13.6 28.6 17 29.4" stroke="#ffffff" stroke-width="1" opacity=".75"/>
      <path d="M33 27.6 C35.6 27.4 37.4 29 37.6 31.4" stroke="#ffffff" stroke-width=".9" opacity=".6"/>
    </g>
    <g fill="#ffffff"><path d="${nicStar(14, 17, 2.6)}"/><path d="${nicStar(37.4, 7.6, 2)}" opacity=".8"/><path d="${nicStar(31, 34, 1.6)}" opacity=".7"/></g>`,

  sludge: `<defs>${SV.face("m", 22, 40, "#7e8c52", "#55603a", "#262c16")}${SV.lin("pd", 0, 27, 0, 34, [[0, "#c8e070"], [1, "#4e5a20"]])}</defs>
    <path d="M4 34 C6 26 14 22.6 24 22.6 C34 22.6 42 26 44 34 C42 39.4 34 41.4 24 41.4 C14 41.4 6 39.4 4 34Z" fill="url(#$m)" stroke="#161a0a" stroke-width="1.2"/>
    <ellipse cx="22" cy="31.4" rx="11" ry="3.8" fill="url(#$pd)" opacity=".9"/><path d="M15 30 C18.6 28.6 23 28.4 27 29.2" stroke="#eaff9a" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M30 32 C32 31 34.4 31.4 35.4 33" stroke="#c87aff" stroke-width=".8" fill="none" opacity=".5"/>
    <g fill="#6e7a3e" stroke="#c0d868" stroke-width="1"><circle cx="35" cy="27.6" r="2.6"/><circle cx="10.6" cy="28.4" r="1.5"/><circle cx="29" cy="36.2" r="1.2"/></g>
    <circle cx="34.2" cy="26.8" r=".7" fill="#fff" opacity=".7"/>
    <path d="M38.6 22.4 C39.4 21.2 40.6 21.2 41.4 22.4" stroke="#c0d868" stroke-width=".8" fill="none" opacity=".7"/><circle cx="40" cy="19.4" r=".8" fill="none" stroke="#c0d868" stroke-width=".6" opacity=".6"/>
    <path d="M14.6 36.6 L16.6 35.4 L18.6 36.6 L18.6 38.2 L16.6 39.4 L14.6 38.2Z" fill="#a35a2c" stroke="#3a1a08" stroke-width=".7"/><circle cx="16.6" cy="36.8" r=".6" fill="#3a1a08"/>
    ${SV.shine("M8.6 30.6 C10.6 27 14.4 25 19 24.4", 1, 0.3)}`,

  spore: `${MAT_HALO("160,230,60", 23)}
    <defs>${SV.face("cap", 6, 26, "#efffa8", "#9ccf3a", "#4a6e12")}${SV.face("cap2", 23, 32, "#e0f88a", "#88b828", "#3e5a0e")}${SV.face("stem", 22, 42, "#f6f2dc", "#c8c49a", "#7a7650")}</defs>
    ${SV.ground(14, 0.3)}
    <path d="M34.4 30 H38 L38.6 39.6 C38.6 41 37.2 41.6 36.2 41.6 C35 41.6 33.8 41 33.8 39.6Z" fill="url(#$stem)" stroke="#5a5838" stroke-width=".9"/>
    <path d="M29.6 31 C29.6 26 32.6 23.6 36.2 23.6 C39.8 23.6 42.6 26 42.6 31 C40 32 32.2 32 29.6 31Z" fill="url(#$cap2)" stroke="#2e440a" stroke-width="1"/>
    <g fill="#f4ffc8"><circle cx="34" cy="26.6" r="1"/><circle cx="38.6" cy="27.6" r=".8"/></g>
    <path d="M18.4 24 H26.4 L27.4 39 C27.4 41 25 42 22.4 42 C19.8 42 17.4 41 17.4 39Z" fill="url(#$stem)" stroke="#5a5838" stroke-width="1.1"/>
    <path d="M5 24 C5 13 12.6 6.4 22.4 6.4 C32.2 6.4 39.8 13 39.8 23 C34 25.6 28 26.4 22.4 26.4 C16 26.4 10 25.8 5 24Z" fill="url(#$cap)" stroke="#2e440a" stroke-width="1.2"/>
    <path d="M8 24.8 C13 26 18 26.6 22.4 26.6 C28 26.6 33 25.8 37 24.4" stroke="#c8e070" stroke-width=".8" fill="none" opacity=".7"/>
    <g fill="#f6ffd0" stroke="#d0f070" stroke-width=".6"><circle cx="14" cy="15.6" r="2.6"/><circle cx="24.6" cy="11" r="2.2"/><circle cx="32.6" cy="17.4" r="2.8"/><circle cx="21.4" cy="20.4" r="1.7"/><circle cx="9.6" cy="21" r="1.2"/></g>
    <g fill="#e8ff9a"><circle cx="40.6" cy="12" r="1"/><circle cx="43" cy="18.4" r=".7"/><circle cx="6.4" cy="9.6" r=".9"/><circle cx="36" cy="5.6" r=".7" opacity=".7"/><circle cx="12" cy="4.4" r=".6" opacity=".6"/></g>
    ${SV.shine("M9.6 17.6 C11.6 12.4 16.4 9 21.8 8.2", 1.6, 0.8)}`,

  ash: `<defs>${SV.face("s", 16, 40, "#f4f1ea", "#bdb8b0", "#7a766e")}</defs>
    ${SV.ground(18, 0.3)}
    <path d="M4 39 C8 27.6 14.6 18.6 24 18 C33.4 18.6 40 27.6 44 39 C38 40.6 10 40.6 4 39Z" fill="url(#$s)" stroke="#55514b" stroke-width="1.1"/>
    <g stroke="#ffffff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".85"><path d="M11 31.4 C15.4 26.6 19.4 24.4 24 24.2"/><path d="M27 28.4 C30.4 28.6 33.4 30.2 36 32.8"/></g>
    <g stroke="#8e8a82" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".7"><path d="M15 36 C19 33.6 23 33 27 33.6"/></g>
    <g fill="#3a3640"><path d="M18 29 L20 28.2 L19.6 30Z"/><path d="M30 34.4 L32.2 33.8 L31.6 35.6Z"/><path d="M24.6 27 L26 26.4 L25.6 27.8Z"/><circle cx="34.4" cy="36.6" r=".6"/></g>
    <g fill="#d8d4cc" stroke="#8e8a82" stroke-width=".5"><path d="M13 11 L16 10 L15.2 12.4Z"/><path d="M32.4 8 L35.4 8.6 L33.4 10.4Z"/><path d="M38 15.4 L40 14.4 L39.8 16.6Z"/></g>`,

  chalk: MAT_CUBE({ top: ["#fdfaf2", "#e2dccc"], left: ["#e0d9c8", "#aea692"], right: ["#c8c0ac", "#8a8270"], line: "#544e40" },
    `<g transform="matrix(15.5 7.8 0 16.6 8.5 15.8)">
       <path d="M.22 .94 V.5 Q.22 .2 .5 .08 Q.78 .2 .78 .5 V.94 Z" fill="#f6f2e8" opacity=".55"/>
       <path d="M.3 .94 V.52 Q.3 .28 .5 .18 Q.7 .28 .7 .52 V.94 Z" fill="#4a4436" opacity=".55"/>
       <path d="M.46 .94 V.36 H.54 V.94Z" fill="#6e6656" opacity=".5"/>
     </g>
     <g transform="matrix(15.5 -7.8 0 16.6 24 23.6)" fill="#5a5444" opacity=".35">
       <rect x=".14" y=".14" width=".1" height=".74" rx=".05"/><rect x=".45" y=".14" width=".1" height=".74" rx=".05"/><rect x=".76" y=".14" width=".1" height=".74" rx=".05"/>
     </g>
     <g transform="matrix(15.5 -7.8 0 16.6 24 23.6)" fill="#ffffff" opacity=".4">
       <rect x=".24" y=".14" width=".04" height=".74"/><rect x=".55" y=".14" width=".04" height=".74"/>
     </g>
     <ellipse cx="24" cy="15.8" rx="7" ry="3.5" fill="none" stroke="#b8b0a0" stroke-width=".9"/>
     <path d="M24 13.2 V18.4 M18.8 15.8 H29.2" stroke="#b8b0a0" stroke-width=".7"/>
     <path d="M31 31 L33.6 28.6 L33 33.6" stroke="#6e6656" stroke-width=".7" fill="none" opacity=".7"/>
     <g fill="#5fc9b4" opacity=".55"><circle cx="10" cy="32" r=".9"/><circle cx="11.6" cy="33.2" r=".6"/><circle cx="38" cy="31.6" r=".7"/></g>`),

  /* ===== 地下の遺構 ===== */
  rubble: `<defs>${SV.face("a", 16, 40, "#bdb2a6", "#84796d", "#4e4640")}${SV.face("b", 20, 42, "#a6998a", "#6e645a", "#3e3832")}${SV.face("bt", 12, 24, "#e8927a", "#b45a44", "#7a2e20")}${SV.face("bf", 18, 28, "#b04c38", "#86321e", "#561c10")}</defs>
    ${SV.ground(18)}
    <g stroke="#2a2520" stroke-width="1.1" stroke-linejoin="round">
      <path d="M8 34 L11.6 21.6 L20.4 17.4 L27 22 L25 35 Z" fill="url(#$a)"/>
      <path d="M26 37 L27.6 24.6 L36.4 20.4 L43 28.4 L40.4 38 Z" fill="url(#$b)"/>
    </g>
    <path d="M11.6 21.6 L20.4 17.4 L27 22 M27.6 24.6 L36.4 20.4" stroke="#ffffff" stroke-width="1" fill="none" opacity=".45" stroke-linecap="round"/>
    <path d="M15 28 L18 26 L20.6 29.4 M33 30 L36 28.6" stroke="#2a2520" stroke-width=".8" fill="none" opacity=".7"/>
    <g stroke="#2a0e08" stroke-width="1" stroke-linejoin="round">
      <path d="M13 21.4 L28.6 14 L33 16.6 L31.4 17.4 L32.4 18.4 L17.4 24.2 Z" fill="url(#$bt)"/>
      <path d="M17.4 24.2 L32.4 18.4 L32.4 23.4 L30.6 22.8 L31 24.6 L17.4 29.4 Z" fill="url(#$bf)"/>
      <path d="M13 21.4 L17.4 24.2 L17.4 29.4 L13 26.6 Z" fill="#7a2e20"/>
    </g>
    <path d="M19 22.2 L22.6 20.8" stroke="#d4c0b0" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    <g stroke="#2a2520" stroke-width=".9" stroke-linejoin="round">
      <path d="M9 40 L11 36 L15.4 35.4 L16.6 39.6 Z" fill="url(#$b)"/><path d="M20 41 L21.6 37 L26 37.6 L25.6 41.4 Z" fill="url(#$a)"/><path d="M30 41 L32 38.6 L35.4 39.6 L34.4 42 Z" fill="url(#$bf)"/>
    </g>
    ${SV.shine("M14 20.6 L28 14.2", 1, 0.55)}`,

  ashstone: MAT_ROCK({ top: ["#b8becb", "#8a909c"], left: ["#7e8490", "#545a66"], right: ["#646a76", "#3c414a"], line: "#20232a" },
    `<g stroke="#b0b8c4" stroke-width="1" fill="none" opacity=".5" stroke-linecap="round"><path d="M9 29 L16.2 28.6 L26 31 L37.6 28.4 M8.6 32.4 L16 32.2 L25.4 35 L36.9 32"/></g>
     <g stroke="#2a2e34" stroke-width=".8" fill="none" stroke-linecap="round"><path d="M19 16.6 L22 19.6 L21 22.6 M31 27 L33 25"/></g>
     <g fill="#5fc9b4" opacity=".75"><circle cx="31" cy="16.6" r="1.4"/><circle cx="33.4" cy="18" r=".9"/><circle cx="29.6" cy="18.4" r=".7"/><circle cx="14" cy="24.6" r="1"/></g>`),

  rust: MAT_ROCK({ top: ["#e4965e", "#b0622e"], left: ["#a85a2c", "#743818"], right: ["#88461e", "#52260c"], line: "#2a1204" },
    `<g fill="#f4b878" opacity=".75"><path d="M15 18.6 L19 17 L20 19.6 L16.4 20.6Z"/><path d="M29 27 L33 26 L32.6 29.4 L29.6 30Z"/><path d="M12.6 29 L15.4 28.4 L15 31Z"/></g>
     <g fill="#4a2208" opacity=".6"><circle cx="18" cy="29" r="1.6"/><circle cx="22" cy="33" r="1"/><circle cx="33.4" cy="23.6" r="1.1"/></g>
     <path d="M22.4 18.4 L23.8 16.2 L26.4 16.2 L27.6 18.4 L26.4 20.6 L23.8 20.6Z" fill="#6e7480" stroke="#22242a" stroke-width=".8"/><circle cx="25" cy="18.4" r=".9" fill="#2e3036"/>
     <path d="M30.8 16 C31.6 15.2 32.8 15.4 33 16.4" stroke="#f6c890" stroke-width=".7" fill="none"/>
     <g fill="#4fb3a0" opacity=".5"><circle cx="35.4" cy="30" r=".8"/><circle cx="11" cy="26" r=".6"/></g>`),

  blackiron: MAT_ROCK({ top: ["#7e8292", "#52566a"], left: ["#4e5262", "#30333e"], right: ["#3c3f4c", "#22242c"], line: "#0e0f14" },
    `<defs>${SV.lin("bi", 14, 13, 32, 34, [[0, "#d0d8ff"], [0.3, "#5a6080"], [0.7, "#16181f"], [1, "#4a4a86"]])}</defs>
     <g stroke="#07070b" stroke-width=".9" stroke-linejoin="round" fill="url(#$bi)">
       <path d="M23 19.4 L23 15 L25.4 13.4 L27.8 15 L27.8 19.4 L25.4 21Z"/>
       <path d="M14.6 27.4 L14.6 20.4 L18.2 18 L21.8 20.4 L21.8 27.4 L18.2 29.8Z"/>
       <path d="M27.4 32 L27.4 25.8 L30.6 23.6 L33.8 25.8 L33.8 32 L30.6 34.2Z"/>
     </g>
     <g stroke="#a8b2f0" stroke-width=".6" opacity=".75"><path d="M18.2 18 V29.8 M25.4 13.4 V21 M30.6 23.6 V34.2"/></g>
     <g fill="#ffffff"><path d="${nicStar(16.4, 21.6, 1.8)}"/><circle cx="29" cy="26.4" r=".7"/><circle cx="24.4" cy="15.4" r=".5"/></g>`),

  magistone: `${MAT_HALO("235,70,210", 23)}
    <defs>${SV.lin("a", 16, 12, 32, 31, [[0, "#ffd8f8"], [0.45, "#f060d8"], [1, "#8a1478"]])}${SV.rad("c", 24, 21.6, 7, [[0, "#ffffff"], [0.5, "#ffaaf0", 0.8], [1, "#e040c8", 0]])}</defs>
    ${SV.ground(13, 0.32)}
    <path d="M24 5 L35 11 L40 22 L34 35 L24 41 L14 35 L8 22 L13 11 Z" fill="#3a0430" stroke="#3a0430" stroke-width="2.2" stroke-linejoin="round"/>
    ${nicGem(["24 5", "35 11", "40 22", "34 35", "24 41", "14 35", "8 22", "13 11"], ["24 12", "30 15", "32 22", "29 29", "24 31", "19 29", "16 22", "18 15"],
      ["#f478dc", "#d040bc", "#9a1a88", "#6a0a5a", "#8a1478", "#b8289e", "#e858cc", "#ffb4ee"])}
    <path d="M24 12 L30 15 L32 22 L29 29 L24 31 L19 29 L16 22 L18 15 Z" fill="url(#$a)" stroke="#5a0a4c" stroke-width=".6"/>
    <circle cx="24" cy="21.6" r="7" fill="url(#$c)"/>
    <circle cx="24" cy="21.6" r="3.6" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".75"/>
    <path d="${nicStar(24, 21.6, 3)}" fill="#ffffff"/>
    <path d="M13 11 L24 5 L35 11" stroke="#ffffff" stroke-width=".9" fill="none" opacity=".65"/>
    <g fill="#ffffff"><path d="${nicStar(39, 7.4, 2.4)}"/><path d="${nicStar(8.6, 33.4, 1.8)}" opacity=".8"/></g>
    ${SV.shine("M15.6 13.4 L20.4 10.8", 1.4, 0.9)}`,

  relic: `<defs>${SV.rad("c", 19, 18, 22, [[0, "#ffecb8"], [0.5, "#c9a050"], [1, "#5e3e12"]])}${SV.rad("d", 21, 21, 13, [[0, "#fffcf0"], [0.7, "#f0e6cc"], [1, "#c4b48a"]])}${SV.rad("gg", 28, 29, 5, [[0, "#ffe6a8"], [1, "#9a6e28"]])}</defs>
    ${SV.ground(15)}
    <path d="M22 5 C15 3.6 8.6 7.6 7.6 14.6 C7 18.6 8.4 22 10 24" stroke="#8a6a2a" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-dasharray="2.2 1.2"/>
    <circle cx="24" cy="4.8" r="2.6" fill="none" stroke="#3e2808" stroke-width="2.6"/><circle cx="24" cy="4.8" r="2.6" fill="none" stroke="#d8b060" stroke-width="1.3"/>
    <rect x="22.2" y="7" width="3.6" height="4.4" rx=".9" fill="#c9a050" stroke="#3e2808" stroke-width=".9"/>
    <circle cx="24" cy="26" r="14.6" fill="url(#$c)" stroke="#3a2406" stroke-width="1.2"/>
    <circle cx="24" cy="26" r="12" fill="url(#$d)" stroke="#7a5420" stroke-width="1"/>
    <path d="${nicTicks(24, 26, 9.8, 11.2, 12)}" stroke="#4a3418" stroke-width=".9"/>
    <circle cx="28.8" cy="30.4" r="4.6" fill="#2a1c08"/>
    <path d="${nicGear(28.8, 30.4, 4, 3.1, 10)}" fill="url(#$gg)" stroke="#5a3c10" stroke-width=".6"/><circle cx="28.8" cy="30.4" r="1" fill="#2a1c08"/>
    <path d="M24 26 L19.4 20.6" stroke="#2a1c08" stroke-width="1.6" stroke-linecap="round"/><path d="M24 26 L30.6 17.8" stroke="#2a1c08" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="24" cy="26" r="1.3" fill="#2a1c08"/>
    <path d="M14 20.4 L17.6 23 L16.8 27.2 M17.6 23 L20.4 22.6" stroke="#ffffff" stroke-width=".7" fill="none" opacity=".75"/>
    <g fill="#4fb3a0" opacity=".7"><circle cx="11.4" cy="31" r="1"/><circle cx="12.6" cy="32.6" r=".6"/><circle cx="36" cy="18.4" r=".8"/></g>
    ${SV.shine("M12.8 19.6 A12.6 12.6 0 0 1 18.6 13.8", 1.6, 0.85)}`,

  mistcrystal: `${MAT_HALO("130,245,220", 23)}
    <defs>${SV.lin("a", 0, 4, 0, 42, [[0, "#f2fffc"], [0.4, "#8ff0dc"], [1, "#1e7a6c"]])}${SV.lin("b", 0, 13, 0, 42, [[0, "#c8fff4"], [0.5, "#4fc8b4"], [1, "#0e4a42"]])}</defs>
    ${SV.ground(13, 0.32)}
    <g stroke="#0a3a34" stroke-width="1.1" stroke-linejoin="round">
      <path d="M12.6 41 L8 28 L11.4 15.6 L17 27 Z" fill="url(#$b)"/>
      <path d="M35 41 L31 27.6 L37.6 15 L41.4 28.4 Z" fill="url(#$b)"/>
      <path d="M23 41 L17.6 20 L24.4 4 L30.6 21 Z" fill="url(#$a)"/>
      <path d="M20 42 L17.6 35.4 L20.6 30 L24 36 Z" fill="url(#$b)"/>
    </g>
    <path d="M24.4 4 L30.6 21 L23 41 Z M11.4 15.6 L17 27 L12.6 41Z M37.6 15 L41.4 28.4 L35 41Z" fill="#ffffff" opacity=".2"/>
    <g fill="none" stroke-linecap="round">
      <path d="M5 38.6 C11 35 17 38 23.4 36.6 C30 35 36 38.4 43 35.6" stroke="#e6fffa" stroke-width="2.6" opacity=".45"/>
      <path d="M9 41.6 C14 40 19 41.6 25 40.6" stroke="#e6fffa" stroke-width="1.6" opacity=".35"/>
    </g>
    ${SV.shine("M22.8 10 L20.4 18.4", 1.4, 0.95)}<path d="${nicStar(28.4, 13, 2.2)}" fill="#ffffff"/>`,

  obsidian: `<defs>${SV.lin("a", 10, 8, 26, 26, [[0, "#8c78b0"], [1, "#2e2440"]])}${SV.lin("b", 6, 18, 24, 40, [[0, "#3e3256"], [1, "#0e0a16"]])}${SV.lin("c", 22, 6, 40, 20, [[0, "#5a4a7a"], [1, "#221a34"]])}</defs>
    ${SV.ground(16)}
    <path d="M7 34 L12 17 L22 6 L30 12 L40 15 L41 30 L30 40 L16 40 Z" fill="#030205" stroke="#030205" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M12 17 L22 6 L25 21 Z" fill="url(#$a)"/>
    <path d="M7 34 L12 17 L25 21 L16 40 Z" fill="url(#$b)"/>
    <path d="M22 6 L30 12 L40 15 L25 21 Z" fill="url(#$c)"/>
    <path d="M25 21 L40 15 L41 30 L30 40 Z" fill="#150f20"/>
    <path d="M16 40 L25 21 L30 40 Z" fill="#08060c"/>
    <g fill="none" stroke="#9a88c0" stroke-width=".8" opacity=".35"><path d="M10 31 C13 28 17 27.6 20.6 29"/><path d="M11 26 C14 23.6 18 23 21.6 24"/><path d="M29 33 C32 30.6 36 29 39.4 29.4"/><path d="M31 26 C34 23.6 37 22.6 40 22.8"/></g>
    <path d="M12 17 L22 6 L30 12" stroke="#ffffff" stroke-width="1" fill="none" opacity=".75" stroke-linecap="round"/>
    <path d="M22 6 L25 21 L40 15" stroke="#c8a8ff" stroke-width=".7" fill="none" opacity=".55"/>
    <path d="M25 21 L16 40" stroke="#c08aff" stroke-width=".6" opacity=".4"/>
    <path d="${nicStar(17.6, 12.6, 2)}" fill="#ffffff"/>`,

  mistcore: `${MAT_HALO("170,255,235", 24)}
    <defs>${SV.rad("o", 20, 19, 15, [[0, "#ffffff"], [0.28, "#e6fffa"], [0.65, "#8ff0dc"], [1, "#1e8a7a"]])}</defs>
    <g stroke="#d8fff4" stroke-width="1.6" stroke-linecap="round" opacity=".85"><path d="M24 2.6 V8 M24 40 V45.4 M2.6 24 H8 M40 24 H45.4"/></g>
    <g stroke="#8ff0dc" stroke-width="1.2" stroke-linecap="round" opacity=".7"><path d="M10 10 L12.8 12.8 M35.2 35.2 L38 38 M10 38 L12.8 35.2 M35.2 12.8 L38 10"/></g>
    <circle cx="24" cy="24" r="12.8" fill="url(#$o)" stroke="#0e5a50" stroke-width="1.2"/>
    <ellipse cx="24" cy="24" rx="18" ry="5" fill="none" stroke="#e6fffa" stroke-width="1.3" transform="rotate(-22 24 24)" stroke-dasharray="9 3 4 3" opacity=".85"/>
    <ellipse cx="24" cy="24" rx="16" ry="4" fill="none" stroke="#8ff0dc" stroke-width=".9" transform="rotate(28 24 24)" stroke-dasharray="6 4" opacity=".6"/>
    <path d="M17.6 27 C19.6 22.4 24 21 27 23 C29.6 24.8 29 29 26 29.6" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M24 15 V21 M21.4 17.4 H26.6" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>
    ${SV.shine("M15.6 19.6 C16.8 15.6 19.8 13.2 23.6 12.6", 1.8, 0.95)}`,
};
for (const key in NEON_ICONS) defSVG("mat/" + key, MAT_VB, NEON_ICONS[key], { dom: true });
