"use strict";
/* =========================================================
   svg/awake-nature.js - 覚醒した地表の素材の武器の絵 (ユーザーの指示: 覚醒 3・6・最大で見た目が大きく変わる)

   作りは svg/awake-equip.js と同じ (段 t の絵 = もとの名前 + "_a1" / "_a2" / "_a3"。defAwake で登録)
     フロストレイ      equip/ray_ice_a*                     横の氷の結晶と霜の輪 → 三つ又の氷の槍と六角の輪 → 氷の冠 (とげ・回るかけら・オーロラ)
     コーラルブーメラン equip/coral_rang_a* / boom_coral_one_a* / boom_coral_a*   三つ又 → 十字の二重 → 珊瑚の円月輪 (チャクラム)
     スノーボール      equip/gun_snow_one_a* / gun_snow_a* / fx/snow_ball_a* (雪玉)   2 つのドームとつらら → 雪だるまの砲台 → 吹雪の氷の大砲
                       雪玉 = とげの雪玉 → 氷の殻 → 光る芯の氷の岩
     ワームボット      equip/worm_head_a* / worm_seg_a* / worm_saddle_a* / worm_tail_a* / bot_worm_a*   大あごと角 → 鎧の板とドリルの角 → 竜
     フルーツボム      equip/fruit_ball_a* / bomb_fruit_a*  葉の冠 → ぶどうの房 → 黄金の実
   ========================================================= */

const AV_ICE = [[0, "#ffffff"], [0.4, "#bdeeff"], [0.8, "#5fb4e0"], [1, "#2f86b8"]];

/* ---------- フロストレイ ---------- もとの絵 (equip/ray_ice) に、氷の結晶を足していく。光線の出る所 (RAY_ICE_TIP) は変えない */
const AV_SHARD = "M7.8 -3.8L12.6 -7.6L15.8 -7.2L12.4 -4.2Z";
const AV_PRONG = "M10.6 -4.4L20.8 -7.6L23.4 -7L13.4 -2.8Z";
defAwake("equip/ray_ice", [[-1.6, -8.8, 24, 17.6], [-1.6, -9.6, 26, 19.2], [-3.4, -14.4, 29, 28.8]], (a, t) => {
  const spin = a.anim ? `<animateTransform attributeName="transform" type="rotate" from="0 10.6 0" to="360 10.6 0" dur="6s" repeatCount="indefinite"/>` : "";
  const ice = `<defs>${SV.lin("ia", 0, -8, 0, 8, AV_ICE)}${SV.lin("ib", 0, -14, 0, 14, AV_ICE)}</defs>`;
  const shards = `<g fill="url(#$ia)" stroke="#f0fcff" stroke-width=".35" stroke-linejoin="round"><path d="${AV_SHARD}"/><path d="${svgMirrorY(AV_SHARD)}"/></g>
    <path d="M9 -4.2L14.6 -7M9 4.2L14.6 7" stroke="#ffffff" stroke-width=".3" opacity=".85"/>`;
  const prongs = `<g fill="url(#$ib)" stroke="#e8fbff" stroke-width=".4" stroke-linejoin="round"><path d="${AV_PRONG}"/><path d="${svgMirrorY(AV_PRONG)}"/></g>
    <path d="M12 -4L22.4 -7.1M12 4L22.4 7.1" stroke="#ffffff" stroke-width=".35" opacity=".9"/>${natGlint(22.6, -7.1, 1.3)}${natGlint(22.6, 7.1, 1.3)}`;
  let hex = "";
  for (let k = 0; k < 6; k++) hex += (k ? "L" : "M") + npt(k * 60 + 30, 5.8, 10.6, 0);
  const ring = `<path d="${hex}Z" fill="none" stroke="${SHIP_CYAN}" stroke-width="1.2" opacity=".35"/><path d="${hex}Z" fill="none" stroke="#ffffff" stroke-width=".4"/>`;
  if (t === 1) return `${ice}${shards}${SVG_ASSETS["equip/ray_ice"].body(a)}
    <ellipse cx="10.6" cy="0" rx="6.6" ry="5.4" fill="none" stroke="#dff7ff" stroke-width=".45" stroke-dasharray="1.2 .9" opacity=".85"/>
    <path d="M12.6 -3.8l.6 -.6l.6 .6l-.6 .6zM12.6 3.8l.6 -.6l.6 .6l-.6 .6z" fill="#ffd24a"/>`;
  if (t === 2) return `${ice}${avAura("xu", 13, 0, 12, 9, "#8fe6ff", 0.3)}${prongs}${shards}${SVG_ASSETS["equip/ray_ice"].body(a)}${ring}`;
  // 最大の覚醒: 背中に氷のとげの冠・まわりを回る 4 つのかけら・オーロラ
  const SPK = ["M4 -4L1.2 -12.6L6.4 -5.2Z", "M6.6 -4.6L8.2 -13.8L9.8 -5Z", "M9.6 -4.6L15.6 -11.8L12.4 -4.2Z"];
  let orb = "";
  for (let k = 0; k < 4; k++){ const [x, y] = npt(k * 90 + 45, 8.2, 10.6, 0).split(" "); orb += `<path d="M${x} ${nf(y - 1.3)}l.8 1.3l-.8 1.3l-.8 -1.3z"/>`; }
  return `${ice}<defs>${SV.radBox("ar", [[0, "#b8fff0", 0.55], [0.45, "#5fd4ff", 0.3], [0.8, "#b38cff", 0.15], [1, "#b38cff", 0]])}</defs>
    <ellipse cx="11" cy="0" rx="14.4" ry="13.6" fill="url(#$ar)"/>
    <g fill="url(#$ib)" stroke="#e8fbff" stroke-width=".35" stroke-linejoin="round">${SPK.map(d => `<path d="${d}"/><path d="${svgMirrorY(d)}"/>`).join("")}</g>
    ${prongs}${shards}${SVG_ASSETS["equip/ray_ice"].body(a)}${ring}
    <g fill="#ffffff" stroke="${SHIP_CYAN}" stroke-width=".3"><g>${spin}${orb}</g></g>
    ${natGlint(8.2, -13.8, 1.4)}${natGlint(1.2, 12.6, 1.1, 0.85)}`;
}, { canvas: true, dom: true });

/* ---------- コーラルブーメラン ---------- 原点 = 回る中心 */
function avRang(t, tier){
  const st = [[0, "#ffe0d2"], [0.3, "#ff9d90"], [0.62, "#f0606a"], [1, "#a8283e"]];
  const pearl = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$${t}p)" stroke="#6e1526" stroke-width=".25"/><circle cx="${nf(x - r * 0.35)}" cy="${nf(y - r * 0.35)}" r="${nf(r * 0.3)}" fill="#ffffff"/>`;
  const defs = `<defs>${SV.lin(t + "c", -8, -8, 8, 8, st)}${SV.rad(t + "p", -0.4, -0.4, 1.8, [[0, "#ffffff"], [0.45, "#fff0f4"], [0.8, "#e0c4da"], [1, "#9a7fa6"]])}${SV.lin(t + "g", 0, -9, 0, 9, AV_GOLD)}</defs>`;
  // 1 本の腕 (原点から +x へ、先が 2 つに分かれる珊瑚の枝)
  const arm = (id, len) => `<g id="$${id}"><path d="M0 -1.2C${nf(len * 0.3)} -1.6 ${nf(len * 0.6)} -1.2 ${nf(len * 0.8)} -2.4Q${nf(len)} -3.4 ${nf(len * 1.02)} -2Q${nf(len * 0.9)} -.4 ${nf(len * 1.04)} .8Q${nf(len * 0.92)} 2 ${nf(len * 0.76)} 1.2C${nf(len * 0.55)} 1.6 ${nf(len * 0.3)} 1.6 0 1.2Z" fill="url(#$${t}c)" stroke="#6e1526" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M${nf(len * 0.15)} -.6Q${nf(len * 0.5)} -1 ${nf(len * 0.82)} -1.9" stroke="#fff2ea" stroke-width=".45" fill="none" opacity=".85" stroke-linecap="round"/>
    <g fill="#fff4ee"><circle cx="${nf(len * 1.0)}" cy="-2.4" r=".5"/><circle cx="${nf(len * 1.02)}" cy=".8" r=".5"/><circle cx="${nf(len * 0.5)}" cy=".4" r=".28"/></g></g>`;
  const ring3 = (id, n, rot) => { let s = ""; for (let k = 0; k < n; k++) s += `<use href="#$${id}" transform="rotate(${rot + k * 360 / n})"/>`; return s; };
  if (tier === 1) return `${defs}<defs>${arm(t + "A", 8.4)}</defs>${ring3(t + "A", 3, -90)}
    <circle r="2" fill="none" stroke="url(#$${t}g)" stroke-width=".8"/>${pearl(0, 0, 1.5)}`;
  if (tier === 2) return `${defs}<defs>${arm(t + "A", 8.8)}${arm(t + "B", 6)}</defs>${ring3(t + "B", 4, 0)}${ring3(t + "A", 4, 45)}
    <circle r="2.6" fill="none" stroke="url(#$${t}g)" stroke-width="1"/>${pearl(0, 0, 1.8)}
    ${pearl(6.2, 6.2, 0.8)}${pearl(-6.2, 6.2, 0.8)}${pearl(6.2, -6.2, 0.8)}${pearl(-6.2, -6.2, 0.8)}`;
  // 最大の覚醒: 珊瑚の円月輪 (輪のまわりに 8 本の枝・輪に真珠・まんなかは海の青に光る)
  let sp = "", pe = "";
  for (let k = 0; k < 8; k++){
    sp += `<path d="M${npt(k * 45 - 9, 6.6)}Q${npt(k * 45 + 4, 9.4)} ${npt(k * 45 + 14, 10.4)}Q${npt(k * 45 + 8, 8.4)} ${npt(k * 45 + 9, 6.6)}Z"/>`;
    const [x, y] = npt(k * 45 + 22.5, 5.6).split(" ");
    pe += pearl(+x, +y, 0.75);
  }
  return `${avAura(t + "a", 0, 0, 10.8, 10.8, "#5fd4ff", 0.45)}${defs}
    <g fill="url(#$${t}c)" stroke="#6e1526" stroke-width=".4" stroke-linejoin="round">${sp}</g>
    <circle r="5.6" fill="none" stroke="#6e1526" stroke-width="2.9"/><circle r="5.6" fill="none" stroke="url(#$${t}c)" stroke-width="2.2"/>
    <circle r="5.6" fill="none" stroke="url(#$${t}g)" stroke-width=".35" stroke-dasharray="1.4 1"/>${pe}
    <circle r="3" fill="#0a3a5e" opacity=".55"/>${pearl(0, 0, 1.6)}`;
}
const AV_RANG_VB = [[-9.6, -9.6, 19.2, 19.2], [-10.2, -10.2, 20.4, 20.4], [-11.2, -11.2, 22.4, 22.4]];
defAwake("equip/coral_rang", AV_RANG_VB, (a, t) => avRang("r", t), { canvas: true, dom: true });
const avBoomOne = (t, tier, lo, anim) => `${boomMount(t + "k", lo)}<g transform="translate(${RANG_X} 0)"><g>${anim ? `<animateTransform attributeName="transform" type="rotate" values="0;-10;0;8;0" dur="3.2s" repeatCount="indefinite"/>` : ""}${avRang(t, tier)}</g></g>`;
defAwake("equip/boom_coral_one", [[-2, -10, 18.2, 20], [-2, -10.6, 18.8, 21.2], [-2, -11.6, 19.8, 23.2]], (a, t) => avBoomOne("o", t, !!a.lo, a.anim), { canvas: true, dom: true });
defAwake("equip/boom_coral", [[-2, -26.4, 18.2, 52.8], [-2, -26.8, 18.8, 53.6], [-2, -27.6, 19.8, 55.2]], (a, t) =>
  `<g transform="translate(0 ${-RANG_ROOT_Y}) scale(.82)">${avBoomOne("u", t, false, a.anim)}</g><g transform="translate(0 ${RANG_ROOT_Y}) scale(.82 -.82)">${avBoomOne("l", t, true, a.anim)}</g>`, { dom: true });

/* ---------- スノーボール ---------- 1 本の座標はもとと同じ (原点 = 付け根・-y が外側・口 x = GUN_SNOW_TIP) */
function avSnow(t, tier, lo, anim){
  const fall = anim ? `<animateTransform attributeName="transform" type="translate" values="0 -2.4;0 2.4" dur="2.6s" repeatCount="indefinite"/>` : "";
  const barrel = (y, h) => `<defs>${avLin(t + "b", h, [[0, "#ffffff"], [0.3, "#dfe9f5"], [0.7, "#7688a0"], [1, "#26323e"]], lo)}</defs>
    <rect x="2.2" y="${nf(y - h)}" width="11" height="${nf(h * 2)}" rx="1" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>`;
  const icicles = `<path d="M5 1.9l.4 1.8l.5 -1.8zM7.4 1.9l.3 2.4l.6 -2.4zM10 1.9l.4 1.5l.4 -1.5zM12.2 2.2l.3 2l.5 -2z" fill="#c6ebff" stroke="#6fb0d8" stroke-width=".15"/>`;
  const dome = (cx, cy, r, id) => `<defs>${SV.rad(id + "g", cx - r * 0.3, cy - r * 0.4, r * 1.4, [[0, "#ffffff", 0.35], [0.6, "#8fc4f0", 0.28], [1, "#2c5f96", 0.75]])}<clipPath id="$${id}d"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#$${id}g)"/>
    <g clip-path="url(#$${id}d)"><path d="M${nf(cx - r)} ${nf(cy + r * 0.35)}Q${cx} ${nf(cy - r * 0.05)} ${nf(cx + r)} ${nf(cy + r * 0.3)}V${nf(cy + r)}H${nf(cx - r)}Z" fill="#ffffff"/>
      <g fill="#ffffff">${fall}<circle cx="${nf(cx - r * 0.45)}" cy="${nf(cy - r * 0.4)}" r=".3"/><circle cx="${nf(cx + r * 0.1)}" cy="${nf(cy - r * 0.65)}" r=".25"/><circle cx="${nf(cx + r * 0.5)}" cy="${nf(cy - r * 0.2)}" r=".3"/></g></g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e8f5ff" stroke-width=".4"/>`;
  const mouth = (r) => `<path d="M11.8 ${-r}Q13.2 ${nf(-r - 0.5)} 14.6 ${nf(-r + 0.1)}V${nf(r - 0.1)}Q13.2 ${nf(r + 0.5)} 11.8 ${r}Z" fill="#eef6ff" stroke="#5b7798" stroke-width=".3"/><ellipse cx="${GUN_SNOW_TIP}" cy="0" rx=".5" ry="${nf(r * 0.65)}" fill="#142a44"/>`;
  if (tier === 1) return `${barrel(0, 1.9)}${icicles}${mouth(2.5)}
    <rect x="8.6" y="-2" width=".9" height="4" fill="#ffc83d"/>
    ${dome(4, -3.6, 2.6, t + "x")}${dome(8.4, -3.3, 2.2, t + "y")}
    <path d="M1.6 -5.6Q4 -7.4 6.4 -5.8Q8.4 -6.8 10.6 -5.2" stroke="#ffffff" stroke-width="1" fill="none" stroke-linecap="round"/>
    ${avMount(t, lo)}`;
  if (tier === 2){   // 雪だるまの砲台: 大きな雪玉の胴・小さな頭・赤いマフラー・炭の目・にんじんの鼻
    return `${barrel(0, 2.1)}${icicles}${mouth(2.7)}
    <defs>${SV.rad(t + "s", 4, -5, 4.6, [[0, "#ffffff"], [0.6, "#eef5ff"], [1, "#9fb8d8"]])}</defs>
    <circle cx="5.6" cy="-3.6" r="3.2" fill="url(#$${t}s)" stroke="#6a89b4" stroke-width=".4"/>
    <circle cx="5.6" cy="-7.6" r="2.1" fill="url(#$${t}s)" stroke="#6a89b4" stroke-width=".35"/>
    <path d="M3.6 -5.9Q5.6 -5.2 7.6 -5.9L7.8 -5.2Q5.6 -4.4 3.4 -5.2Z" fill="#e0303a" stroke="#7a1010" stroke-width=".2"/><path d="M7 -5.4l.9 2l.6 -.2l-.6 -2z" fill="#c0202a"/>
    <g fill="#1c1c24"><circle cx="5.9" cy="-8" r=".28"/><circle cx="7" cy="-7.9" r=".28"/><circle cx="5.6" cy="-3.4" r=".3"/><circle cx="5.6" cy="-2.2" r=".3"/></g>
    <path d="M7.4 -7.4L9.6 -7L7.4 -6.8Z" fill="#ff8a2a"/>
    <path d="M4.4 -9.4H7.2V-10.4Q5.8 -11.2 4.4 -10.4Z" fill="#26323e" stroke="#0e161e" stroke-width=".2"/>
    ${avMount(t, lo)}`;
  }
  // 最大の覚醒: 吹雪の大砲 (透きとおる六角の氷の砲身・雪の結晶の紋・口のまわりの氷のとげ・上に渦巻く吹雪の雲)
  const spin = anim ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="5s" repeatCount="indefinite"/>` : "";
  return `${avAura(t + "a", 8, -2, 10, 7.4, "#c6ebff", 0.4)}
    <defs>${avLin(t + "i", 2.6, AV_ICE, lo)}${SV.rad(t + "c", 6, -5.6, 4, [[0, "#ffffff"], [0.6, "#dfe9f5"], [1, "#7688a0"]])}</defs>
    <path d="M2.2 -2L3 -2.8H12.4L13.4 -2V2L12.4 2.8H3L2.2 2Z" fill="url(#$${t}i)" stroke="#2f86b8" stroke-width=".35" stroke-linejoin="round" opacity=".95"/>
    <path d="M3 -1.6H12.4" stroke="#ffffff" stroke-width=".4" opacity=".8"/>
    <path d="M13.2 -2.6L16.2 -4.4L14.6 -1.6ZM13.2 2.6L16.2 4.4L14.6 1.6ZM13.6 -1.2L16.6 -1.4L14.8 0Z" fill="url(#$${t}i)" stroke="#e8fbff" stroke-width=".25" stroke-linejoin="round"/>
    <ellipse cx="${GUN_SNOW_TIP}" cy="0" rx=".5" ry="1.7" fill="#142a44"/>
    <g transform="translate(7.6 0)"><g>${spin}${natFlake(1.8, 0.3, "#ffffff", 0.95)}</g></g>
    <path d="M2 -4.6Q2 -8 5.4 -7.8Q6.6 -9.6 9 -8.6Q11.6 -8.6 11.4 -5.8Q11.6 -3.6 9 -3.8H3.6Q2 -3.8 2 -4.6Z" fill="url(#$${t}c)" stroke="#5b7798" stroke-width=".35"/>
    <path d="M4.4 -5.2Q6.4 -7.2 8.2 -5.6Q6.8 -4.6 5.6 -5.6" stroke="#5b7798" stroke-width=".4" fill="none" stroke-linecap="round"/>
    ${natGlint(10.4, -8.6, 1)}${natGlint(3.6, 2.2, 0.8, 0.8)}
    ${avMount(t, lo)}`;
}
const AV_SNOW_VB = [[-2, -7.6, 17.6, 12], [-2, -11.6, 17.6, 15.6], [-2, -10.2, 19, 15.4]];
defAwake("equip/gun_snow_one", AV_SNOW_VB, (a, t) => avSnow("s", t, !!a.lo, a.anim), { canvas: true, dom: true });
defAwake("equip/gun_snow", [[-2, -23, 17.6, 46], [-2, -27, 17.6, 54], [-2, -25.6, 19, 51.2]], (a, t) =>
  `<g transform="translate(0 ${-GUN_SNOW_ROOT_Y})">${avSnow("u", t, false, a.anim)}</g><g transform="translate(0 ${GUN_SNOW_ROOT_Y}) scale(1 -1)">${avSnow("l", t, true, a.anim)}</g>`, { dom: true });
// 雪玉 (半径 10。転がって回る)
defAwake("fx/snow_ball", [[-14.4, -14.4, 28.8, 28.8], [-12.2, -12.2, 24.4, 24.4], [-14, -14, 28, 28]], (a, t) => {
  const base = SVG_ASSETS["fx/snow_ball"].body(a);
  if (t === 1){   // とげの雪玉: まわりに 8 本のつらら
    let sp = "";
    for (let k = 0; k < 8; k++) sp += `<path d="M${npt(k * 45 - 9, 9)}L${npt(k * 45, 14)}L${npt(k * 45 + 9, 9)}Z"/>`;
    return `<defs>${SV.radBox("ic", [[0, "#ffffff"], [0.6, "#bdeeff"], [1, "#5fb4e0"]])}</defs><g fill="url(#$ic)" stroke="#2f86b8" stroke-width=".35" stroke-linejoin="round">${sp}</g>${base}`;
  }
  if (t === 2){   // 氷の殻: 雪玉を六角の氷の板が包む
    let pl = "";
    for (let k = 0; k < 6; k++) pl += `<path d="M${npt(k * 60 + 8, 4.4)}L${npt(k * 60 + 8, 11)}L${npt(k * 60 + 52, 11)}L${npt(k * 60 + 52, 4.4)}Z"/>`;
    return `${base}<defs>${SV.lin("sh", -10, -10, 10, 10, [[0, "#ffffff", 0.85], [0.5, "#9fe0f8", 0.55], [1, "#2f86b8", 0.75]])}</defs>
      <g fill="url(#$sh)" stroke="#e8fbff" stroke-width=".55" stroke-linejoin="round">${pl}</g>${natGlint(-5, -7, 2)}`;
  }
  // 光る芯の氷の岩: 切り子の氷のかたまり、中に青く光る芯
  const R = [12.4, 10.6, 12.8, 11.2, 12.2, 10.4, 12.6, 11];
  let out = "", fac = "";
  for (let k = 0; k < 8; k++){
    out += (k ? "L" : "M") + npt(k * 45 + 10, R[k]);
    fac += `<path d="M0 0L${npt(k * 45 + 10, R[k])}L${npt(k * 45 + 55, R[(k + 1) % 8])}Z" fill="${k % 2 ? "#7fd0f0" : "#bdeeff"}" opacity="${k < 4 ? 0.55 : 0.35}"/>`;
  }
  return `${avAura("au", 0, 0, 14, 14, SHIP_CYAN, 0.4)}<defs>${SV.rad("ic", -3, -4, 14, [[0, "#ffffff"], [0.4, "#bdeeff"], [1, "#2f86b8"]])}${SV.radBox("co", [[0, "#ffffff"], [0.4, SHIP_CYAN, 0.8], [1, SHIP_CYAN, 0]])}</defs>
    <path d="${out}Z" fill="url(#$ic)" stroke="#1c5a8c" stroke-width=".6" stroke-linejoin="round"/>${fac}
    <circle r="5.4" fill="url(#$co)"/>${natFlake(3.4, 0.5, "#ffffff", 0.9)}
    <path d="${out}Z" fill="none" stroke="#f0fcff" stroke-width=".35" stroke-linejoin="round"/>${natGlint(-5.4, -6.4, 2)}${natGlint(6, 3, 1.2, 0.8)}`;
}, { canvas: true, dom: true });

/* ---------- ワームボット ---------- 頭・節・帯・しっぽ (どれも +x が進む向き) */
const AV_DRAGON = [[0, "#ffe6b8"], [0.3, "#ff9a4a"], [0.65, "#c0302a"], [1, "#4a0c0c"]];
function avWormHead(t, tier){
  const jaws = `<path d="M3.6 -2.4Q7.2 -4.4 9 -1.8Q7.2 -2.4 4.4 -1ZM3.6 2.4Q7.2 4.4 9 1.8Q7.2 2.4 4.4 1Z" fill="url(#$${t}j)" stroke="#2a1606" stroke-width=".3" stroke-linejoin="round"/>`;
  const jd = `<defs>${SV.lin(t + "j", 0, -4.4, 0, 4.4, [[0, "#fff3b0"], [0.4, "#c48a10"], [1, "#3a2402"]])}</defs>`;
  if (tier === 1) return `${jd}${jaws}${wormHead(t)}<path d="M-1.4 -4.6L-3 -7.8L.2 -5.2Z" fill="url(#$${t}j)" stroke="#3a2402" stroke-width=".25"/>`;
  if (tier === 2) return `${jd}${jaws}<defs>${SV.lin(t + "d", 0, -1.4, 0, 1.4, AV_BIT_STEEL)}</defs>
    <path d="M4.6 -1.4L9.8 0L4.6 1.4Z" fill="url(#$${t}d)" stroke="#1c252e" stroke-width=".25"/><path d="M5.6 -1.1l.7 2M7 -.7l.5 1.4M8.2 -.4l.3 .8" stroke="#1c252e" stroke-width=".3" opacity=".6"/>
    ${wormHead(t)}<defs>${SV.lin(t + "p", 0, -6, 0, -1, AV_STEEL)}</defs>
    <path d="M-4 -1.1L-3.8 -4.6Q.6 -6.8 4.8 -3.2L5.2 -1.8Q.6 -3 -4 -1.1Z" fill="url(#$${t}p)" stroke="#1c252e" stroke-width=".3" stroke-linejoin="round"/>
    <g fill="#ffd24a"><circle cx="-2.6" cy="-3.2" r=".35"/><circle cx=".4" cy="-4.4" r=".35"/><circle cx="3.2" cy="-3.6" r=".35"/></g>
    <path d="M-2.4 -5L-3.6 -7.4L-1 -5.6ZM1 -5.6L.6 -8.2L2.4 -5.4Z" fill="url(#$${t}p)" stroke="#1c252e" stroke-width=".25"/>`;
  // 最大の覚醒: 竜の頭 (後ろへ伸びる金の角・長い鼻・牙の並ぶあご・金に光る目・ひげ)
  return `${avAura(t + "a", 2, -1, 9, 7, "#ff8a2a", 0.3)}<defs>${SV.lin(t + "s", 0, -4.6, 0, 4, AV_DRAGON)}${SV.lin(t + "h", 0, -11, 0, -3, AV_GOLD)}
      ${SV.rad(t + "e", 1.8, -2.2, 1.2, [[0, "#ffffff"], [0.4, "#ffe14a"], [1, "#c05a00"]])}</defs>
    <path d="M-1.6 -3.6Q-5.6 -6.4 -7.6 -9.8Q-4 -7.8 -.2 -5.2ZM1 -4.2Q-1.4 -8 -2 -10.8Q.8 -8.2 2.6 -4.8Z" fill="url(#$${t}h)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M-4.2 -1.6L-7 -2.6L-4.6 -.2ZM-4.4 .8L-7.2 .6L-4.6 2.2Z" fill="#c0302a" stroke="#4a0c0c" stroke-width=".25"/>
    <path d="M-3.6 1.2C-1.6 3.8 1.6 4.2 4.4 2.8L8.8 1.3Q9.2 .8 8.6 .5L4.8 .7Z" fill="#8a1a1a" stroke="#2a0606" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M5 .9l.4 1l.4 -.9l.5 .9l.4 -.8l.5 .7l.4 -.7" fill="none" stroke="#ffffff" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M-4.4 0C-4.4 -3 -2 -4.7 .8 -4.7C3.2 -4.7 4.6 -3.4 6 -2.6L9.4 -1.6Q10.3 -1 9.4 -.2L5.4 .3L-3.6 1.2Z" fill="url(#$${t}s)" stroke="#2a0606" stroke-width=".4" stroke-linejoin="round"/>
    <path d="M-2.6 -2.6Q-.6 -4.2 2 -4" stroke="#ffe6b8" stroke-width=".45" fill="none" stroke-linecap="round" opacity=".85"/>
    <path d="M-1.2 -.4Q.6 .6 2.6 -.2M.4 -1.6Q1.8 -.8 3.4 -1.4" stroke="#4a0c0c" stroke-width=".3" fill="none" opacity=".55"/>
    <ellipse cx="1.8" cy="-2.2" rx="1.3" ry=".9" fill="url(#$${t}e)" stroke="#2a0606" stroke-width=".25"/><path d="M1.9 -2.9V-1.5" stroke="#2a0606" stroke-width=".35"/>
    <circle cx="8.6" cy="-1.1" r=".3" fill="#2a0606"/>
    <path d="M8.4 -.2Q6 1.6 3 1.8M8 -1.6Q6.8 -3.8 4.4 -4.8" stroke="#ffd24a" stroke-width=".3" fill="none" stroke-linecap="round"/>`;
}
function avWormSeg(t, tier, r, belt){
  const f = v => nf(v * r);
  if (tier === 1) return `${wormSeg(t, r, belt)}<path d="M${f(-0.5)} ${f(-0.95)}L${f(-0.25)} ${f(-1.45)}L${f(0.05)} ${f(-0.95)}ZM${f(0.15)} ${f(-0.92)}L${f(0.4)} ${f(-1.38)}L${f(0.65)} ${f(-0.85)}Z" fill="#ffd24a" stroke="#5e3c02" stroke-width="${f(0.06)}"/>`;
  if (tier === 2) return `${wormSeg(t, r, belt)}<defs>${SV.lin(t + "p", 0, -r * 1.1, 0, -r * 0.3, AV_STEEL)}</defs>
    <path d="M${f(-1)} ${f(-0.35)}Q${f(-0.95)} ${f(-1.1)} 0 ${f(-1.18)}Q${f(0.95)} ${f(-1.1)} ${f(1)} ${f(-0.35)}Q0 ${f(-0.75)} ${f(-1)} ${f(-0.35)}Z" fill="url(#$${t}p)" stroke="#1c252e" stroke-width="${f(0.07)}"/>
    <path d="M${f(-0.15)} ${f(-1.15)}L${f(0.1)} ${f(-1.6)}L${f(0.35)} ${f(-1.1)}Z" fill="#ffd24a" stroke="#5e3c02" stroke-width="${f(0.05)}"/>
    <g fill="#ffd24a"><circle cx="${f(-0.6)}" cy="${f(-0.62)}" r="${f(0.08)}"/><circle cx="${f(0.6)}" cy="${f(-0.62)}" r="${f(0.08)}"/></g>`;
  // 竜のうろこの節: 背びれ (金の膜) と腹のうろこ
  return `<defs>${SV.lin(t + "s", 0, -r, 0, r, AV_DRAGON)}${SV.lin(t + "f", 0, -r * 2, 0, -r, AV_GOLD)}</defs>
    <path d="M${f(-0.7)} ${f(-0.85)}L${f(-0.2)} ${f(-1.75)}L${f(0.15)} ${f(-1.5)}L${f(0.55)} ${f(-0.85)}Z" fill="url(#$${t}f)" stroke="#5e3c02" stroke-width="${f(0.06)}" stroke-linejoin="round"/>
    <ellipse rx="${f(1.12)}" ry="${r}" fill="url(#$${t}s)" stroke="#2a0606" stroke-width="${f(0.1)}"/>
    <path d="M${f(-0.7)} ${f(-0.4)}q${f(0.25)} ${f(0.3)} ${f(0.5)} 0q${f(0.25)} ${f(0.3)} ${f(0.5)} 0q${f(0.25)} ${f(0.3)} ${f(0.5)} 0M${f(-0.45)} ${f(0.15)}q${f(0.25)} ${f(0.3)} ${f(0.5)} 0q${f(0.25)} ${f(0.3)} ${f(0.5)} 0" stroke="#4a0c0c" stroke-width="${f(0.07)}" fill="none" opacity=".6"/>
    <path d="M${f(-0.7)} ${f(0.72)}Q0 ${f(1.05)} ${f(0.7)} ${f(0.72)}" stroke="${belt ? "#ffd24a" : "#ffe6b8"}" stroke-width="${f(0.22)}" fill="none" stroke-linecap="round"/>
    <path d="M${f(-0.35)} ${f(-0.62)}Q${f(0.15)} ${f(-0.86)} ${f(0.62)} ${f(-0.52)}" stroke="#ffffff" stroke-width="${f(0.13)}" stroke-linecap="round" fill="none" opacity=".6"/>`;
}
function avWormTail(t, tier){
  if (tier === 1) return `${wormTail(t)}<path d="M-4.6 0L-7.2 -1.2L-6.4 0L-7.2 1.2Z" fill="#ffd24a" stroke="#5e3c02" stroke-width=".25"/>`;
  if (tier === 2) return `<defs>${SV.rad(t + "m", -6.6, -0.6, 2.4, AV_STEEL)}</defs>${wormTail(t)}
    <path d="M-6.4 -2.4V2.4M-8.8 0H-4" stroke="#1c252e" stroke-width=".5"/><circle cx="-6.4" cy="0" r="1.6" fill="url(#$${t}m)" stroke="#1c252e" stroke-width=".3"/>`;
  return `<defs>${SV.lin(t + "s", 0, -2.4, 0, 2.4, AV_DRAGON)}${SV.lin(t + "f", 0, -4, 0, 4, AV_GOLD)}</defs>
    <path d="M-3.6 0L-8.6 -3.8L-7.2 0L-8.6 3.8Z" fill="url(#$${t}f)" stroke="#5e3c02" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M2.4 -2.4C.4 -2.4 -2.6 -1.4 -5 .1C-2.6 1.5 .4 2.4 2.4 2.4C3.4 1.4 3.4 -1.4 2.4 -2.4Z" fill="url(#$${t}s)" stroke="#2a0606" stroke-width=".35" stroke-linejoin="round"/>
    <path d="M1.4 -1.5Q-.8 -1.4 -2.4 -.6" stroke="#ffe6b8" stroke-width=".4" stroke-linecap="round" fill="none" opacity=".8"/>`;
}
defAwake("equip/worm_head", [[-4.8, -8.2, 14.4, 13], [-4.8, -8.6, 15.2, 13.4], [-8.2, -11.4, 18.6, 16]], (a, t) => avWormHead("h", t), { canvas: true, dom: true });
defAwake("equip/worm_seg", [[-4.4, -5.4, 8.8, 10.2], [-4.4, -5.8, 8.8, 10.6], [-4.4, -6.4, 8.8, 11.2]], (a, t) => avWormSeg("s", t, 3.4, false), { canvas: true, dom: true });
defAwake("equip/worm_saddle", [[-4.8, -5.8, 9.6, 10.8], [-4.8, -6.2, 9.6, 11.2], [-4.8, -6.8, 9.6, 11.8]], (a, t) => avWormSeg("b", t, 3.7, true), { canvas: true, dom: true });
defAwake("equip/worm_tail", [[-7.6, -2.8, 11.2, 5.6], [-9.2, -2.8, 12.8, 5.6], [-9, -4.2, 12.6, 8.4]], (a, t) => avWormTail("t", t), { canvas: true, dom: true });
defAwake("equip/bot_worm", [[-9.4, -9, 19.2, 16.2], [-9.6, -9.4, 19.6, 16.6], [-9.8, -10.6, 19.6, 18]], (a, t) => {
  const wave = k => a.anim ? `<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 ${k % 2 ? 0.7 : -0.7};0 0" dur="1.6s" begin="${nf(-k * 0.22)}s" repeatCount="indefinite"/>` : "";
  const at = (x, y, ang, q, body, k) => `<g transform="translate(${x} ${y})"><g>${wave(k)}<g transform="rotate(${ang}) scale(${q})">${body}</g></g></g>`;
  const seg = `<use href="#$S"/>`;   // 同じ節は 1 つを使い回す (アセットを小さく)
  return `<defs><g id="$S">${avWormSeg("s", t, 3.4, false)}</g></defs>` + at(-6.2, 2.4, -38, 0.62, avWormTail("t", t), 5) + at(-4.2, 3.9, 12, 0.62, seg, 4) + at(-1.7, 3.6, -42, 0.66, seg, 3)
    + at(-0.2, 1.4, -62, 0.7, avWormSeg("c", t, 3.7, true), 2) + at(0.6, -1.2, -50, 0.72, seg, 1) + at(3.4, -2.6, -4, 0.82, avWormHead("h", t), 0);
}, { canvas: true, dom: true });

/* ---------- フルーツボム ---------- 黄金の実は、覚醒した黄金の実のボム (game/awake.js の awkGold) にも使う */
function avFruitBall(t, tier, r){
  const f = v => nf(v * r);
  const leaf = (x, y, a, s) => `<path d="M0 0Q${f(0.35 * s)} ${f(-0.5 * s)} ${f(0.95 * s)} ${f(-0.3 * s)}Q${f(0.6 * s)} ${f(0.2 * s)} 0 0Z" transform="translate(${f(x)} ${f(y)}) rotate(${a})" fill="url(#$${t}v)" stroke="#1c4a1a" stroke-width="${f(0.05)}"/>`;
  const ldef = SV.lin(t + "v", 0, -1.3 * r, 0, -0.4 * r, [[0, "#c8f09a"], [0.5, "#5fae3e"], [1, "#22591f"]]);
  if (tier === 1) return `<defs>${ldef}</defs>${leaf(0, -0.85, -150, 1)}${leaf(0, -0.85, -40, 1)}${leaf(0, -0.85, -95, 0.8)}${fruitBall(t, r)}
    <g transform="translate(${f(-0.55)} ${f(-0.95)})"><circle r="${f(0.22)}" fill="#ffffff"/><circle r="${f(0.1)}" fill="#ffd60a"/></g>`;
  if (tier === 2){   // ぶどうの房
    const G = [[-0.45, -0.35], [0.1, -0.45], [0.62, -0.3], [-0.22, 0.12], [0.36, 0.1], [0.05, 0.58], [-0.62, 0.22], [0.75, 0.25]];
    return `<defs>${ldef}${SV.radBox(t + "g", [[0, "#f0d0ff"], [0.35, "#a055d0"], [1, "#3a1050"]])}</defs>
      <path d="M0 ${f(-0.7)}Q${f(0.02)} ${f(-1)} ${f(-0.15)} ${f(-1.2)}" stroke="#5a3418" stroke-width="${f(0.14)}" stroke-linecap="round" fill="none"/>${leaf(0.05, -0.85, -30, 1.1)}
      <g fill="url(#$${t}g)" stroke="#2a0a3a" stroke-width="${f(0.05)}">${G.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.36)}"/>`).join("")}</g>
      <g fill="#ffffff" opacity=".75">${G.map(([x, y]) => `<circle cx="${f(x - 0.12)}" cy="${f(y - 0.12)}" r="${f(0.08)}"/>`).join("")}</g>
      <path d="M${f(-0.95)} ${f(0)}Q0 ${f(0.25)} ${f(0.95)} ${f(0)}" stroke="#ffc83d" stroke-width="${f(0.16)}" fill="none"/>`;
  }
  // 黄金の実: 金の果実と葉の冠・きらめき
  return `${avAura(t + "a", 0, 0, r * 1.6, r * 1.6, "#ffe14a", 0.5)}<defs>${ldef}${SV.rad(t + "m", -0.38 * r, -0.42 * r, r * 1.55, [[0, "#ffffff"], [0.25, "#fff1a0"], [0.6, "#ffc21a"], [1, "#7a4a00"]])}</defs>
    ${leaf(0, -0.85, -150, 1.1)}${leaf(0, -0.85, -30, 1.1)}
    <path d="M0 ${f(-0.82)}C${f(-0.5)} ${f(-1.06)} ${f(-1)} ${f(-0.7)} ${f(-1)} ${f(0)}C${f(-1)} ${f(0.62)} ${f(-0.58)} ${f(1)} 0 ${f(1)}C${f(0.58)} ${f(1)} ${f(1)} ${f(0.62)} ${f(1)} 0C${f(1)} ${f(-0.7)} ${f(0.5)} ${f(-1.06)} 0 ${f(-0.82)}Z" fill="url(#$${t}m)" stroke="#5e3c02" stroke-width="${f(0.1)}"/>
    <path d="M${f(-0.4)} ${f(-0.9)}L${f(-0.25)} ${f(-1.3)}L0 ${f(-1)}L${f(0.25)} ${f(-1.3)}L${f(0.4)} ${f(-0.9)}Z" fill="#ffd24a" stroke="#5e3c02" stroke-width="${f(0.05)}"/>
    <ellipse cx="${f(-0.46)}" cy="${f(-0.4)}" rx="${f(0.24)}" ry="${f(0.13)}" transform="rotate(-38 ${f(-0.46)} ${f(-0.4)})" fill="#ffffff" opacity=".9"/>
    <circle cx="${f(0.45)}" cy="${f(0.1)}" r="${f(0.22)}" fill="#c9d6e2" stroke="#3a4652" stroke-width="${f(0.06)}"/><circle cx="${f(0.45)}" cy="${f(0.1)}" r="${f(0.11)}" fill="${SHIP_CYAN}"/>
    ${natGlint(+f(0.9), +f(-0.9), +f(0.32))}${natGlint(+f(-0.95), +f(0.6), +f(0.22), 0.8)}`;
}
defAwake("equip/fruit_ball", [[-4.4, -5.6, 8.8, 9.8], [-4.4, -5.2, 8.8, 9.4], [-5.6, -6.2, 11.2, 11.4]], (a, t) => avFruitBall("m", t, BOMB_BALL_R), { canvas: true, dom: true });
defAwake("equip/bomb_fruit", AV_RACK_VB, (a, t) => avRack("r", t) + avInRack(avFruitBall, "a", -BOMB_RACK_X, t) + avInRack(avFruitBall, "b", BOMB_RACK_X, t), { canvas: true, dom: true });
