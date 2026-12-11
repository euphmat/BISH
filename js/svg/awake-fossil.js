"use strict";
/* =========================================================
   svg/awake-fossil.js - 化石ボットの進化の絵 (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も。見た目にこだわる)

   進化 1・2・3 (Lv10・20・30) ごとに別のアセット equip/bot_<種類>_a1〜_a3 (defAwake: svg/kit.js)。動くコマ (f) と原点・向き (+x が前) は
   もとの絵 (svg/fossil.js) と同じ。描くのは render/museum.js (tierArt で、はじめて出たときに焼く)
     進化 1「目覚めの機械」 骨の体に、鋼の板とシアンの回路・琥珀の光る筋 (よみがえりの技術がむき出し)
     進化 2「太古の肉体」   肉と殻と鱗がよみがえり、生きていたころの色に
                            (三葉虫 = 藍の殻と金の縁・長いほお棘 / アンモナイト = 真珠層の縞と長い腕 / 翼竜 = 紅の翼膜と大きな冠 / ティラノ = 深緑の鱗と骨の装甲)
     進化 3「伝説の古代種」 金の体に、大水晶と同じ紫の結晶のとげ・光の輪 (オーラ)
   大型モンスター (ユーザーの指示: 化石ボットを超強化・大型モンスターになるように・SVG も強化): 進化するたびに描く大きさが跳ね上がる
   (data/fossil.js の fosSize。進化 3 で もとの 約 3 倍) ので、大きく描いても映えるように 殻のふちの棘・三つ又の角 (三葉虫) / 殻のこぶ・かぎ爪のくちばし・長い腕 (アンモナイト) /
   翼の爪・牙・尾の棘 (翼竜) / 背と尾の棘・角・腕の爪・牙 (ティラノ) を段ごとに足す (faHorn・faFangs)
   ティラノの下あご (bot_rex_jaw) は付け根 = 原点をそろえる (render/museum.js があごを回して開く)
   ========================================================= */

const FA_EYE = ["#7df9ff", "#7df9ff", "#ffd24a", "#f2e6ff"];
const FA_CRY = [[0, "#ffffff"], [0.35, "#eadcff"], [0.75, "#c79bff"], [1, "#5a32a0"]];   // 紫の結晶 (大水晶・フラグメントの色)
const FA_STEEL = [[0, "#e4eef4"], [0.5, "#7c90a2"], [1, "#2a3846"]];
// 進化の段 t の共通の defs (骨 bn・琥珀の核 core は svg/fossil.js の FB_DEFS)
const faDefs = t => `${FB_DEFS}
    ${SV.rad("fe", 0, 0, 1.6, [[0, "#ffffff"], [0.45, FA_EYE[t]], [1, t === 1 ? "#0a4a66" : t === 2 ? "#6a3a00" : "#4a2a8a"]])}
    ${SV.lin("cr", 0, -4, 0, 4, FA_CRY)}${SV.lin("au", 0, -8, 0, 8, AV_GOLD)}${SV.lin("mt", 0, -4, 0, 4, FA_STEEL)}`;
// 紫の結晶のとげ: (x, y) から角度 a (度) へ長さ len・根元の半分の幅 w
const faSpike = (x, y, a, len, w) => `<path d="M${npt(a - 90, w, x, y)}L${npt(a, len, x, y)}L${npt(a + 90, w, x, y)}Z" fill="url(#$cr)" stroke="#4a2a8a" stroke-width=".3" stroke-linejoin="round"/><path d="M${npt(a - 90, w * 0.3, x, y)}L${npt(a, len * 0.85, x, y)}" stroke="#ffffff" stroke-width=".3" opacity=".8"/>`;
// 光る目 (r = 大きさ)。進化 3 は光の輪も
const faEye = (x, y, r, t) => `${t === 3 ? `<circle cx="${x}" cy="${y}" r="${nf(r * 2)}" fill="#e9d8ff" opacity=".35"/>` : ""}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$fe)"/>`;
// 琥珀の命の核 (進化するほど大きく光る)
/* 大型モンスターの部品: 角・爪・棘 = (x, y) から角度 a (度) へ長さ len・根元の半分の幅 w・先が bend (度) 曲がる / 牙の列 = x0 から x1 へ n 本 (h = 長さ。+ で下向き) */
const faHorn = (x, y, a, len, w, bend, fill, line) => `<path d="M${npt(a - 90, w, x, y)}Q${npt(a - 7 + bend * 0.5, len * 0.55, x, y)} ${npt(a + bend, len, x, y)}Q${npt(a + 7 + bend * 0.5, len * 0.55, x, y)} ${npt(a + 90, w, x, y)}Z" fill="${fill}" stroke="${line}" stroke-width=".3" stroke-linejoin="round"/>`;
const faFangs = (x0, x1, y0, y1, n, h, col) => {
  let d = "";
  for (let k = 0; k < n; k++){ const q = (k + 0.5) / n, x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q, w = Math.abs(x1 - x0) / n * 0.4; d += `M${nf(x - w)} ${nf(y)}L${nf(x)} ${nf(y + h)}L${nf(x + w)} ${nf(y)}Z`; }
  return `<path d="${d}" fill="${col}" stroke="#2a2218" stroke-width=".18" stroke-linejoin="round"/>`;
};
// 段ごとの棘の塗り (1 = 鋼・2 = 生きた色 (live)・3 = 金) と、光る筋の色
const faPlate = (t, live) => t === 1 ? "url(#$mt)" : t === 2 ? live : "url(#$au)";
const faCore = (x, y, t) => `<circle cx="${x}" cy="${y}" r="${nf(1 + t * 0.5)}" fill="url(#$core)"/>${t === 3 ? `<circle cx="${x}" cy="${y}" r=".5" fill="#ffffff"/>` : ""}`;

/* ---------- 三葉虫 (上から見た殻。頭が +x。足は 2 コマ f) ---------- */
defAwake("equip/bot_trilo", [[-11.4, -10.6, 26.4, 21.2], [-12.8, -11.6, 29.4, 23.2], [-14.6, -13.4, 33.4, 26.8]], (a, t) => {
  const f = a.f | 0;
  const P = [null,
    { s: [[0, "#eef4f6"], [0.5, "#a7b8c2"], [1, "#4f6270"]], line: "#2e3e4a", seg: "#7df9ff", leg: "#2e3e4a" },
    { s: [[0, "#9fdcf0"], [0.45, "#2f6f9a"], [1, "#13283f"]], line: "#d9a441", seg: "#d9a441", leg: "#3a2a12" },
    { s: AV_GOLD, line: "#5e3c02", seg: "#fff0b0", leg: "#5e3c02" }][t];
  let legs = "", segs = "";
  for (let k = 0; k < 5; k++){
    const x = 3.2 - k * 2, sw = ((k + f) % 2 ? 1 : -1) * 0.9;
    legs += `<path d="M${nf(x)} -5.4L${nf(x + sw)} -8.4M${nf(x)} 5.4L${nf(x - sw)} 8.4"/>`;
  }
  for (let k = 0; k < 6; k++){ const x = 2.4 - k * 1.6; segs += `<path d="M${nf(x)} -6.2Q${nf(x - 0.5)} 0 ${nf(x)} 6.2"/>`; }
  const body = "M9.4 0C9.4 -4.2 7.2 -7 3.6 -7.2L-5 -6.4C-8 -5.8 -9.8 -3 -9.8 0C-9.8 3 -8 5.8 -5 6.4L3.6 7.2C7.2 7 9.4 4.2 9.4 0Z";
  const tip = t > 1 ? 14.2 : 12.8, tipY = t > 1 ? 5.2 : 4;
  const ant = `<path d="M8.6 -1.8Q11.6 -4.6 ${tip} ${-tipY}M8.6 1.8Q11.6 4.6 ${tip} ${tipY}" stroke="${t === 1 ? "#7df9ff" : P.line}" stroke-width=".55" fill="none" stroke-linecap="round"/>
    ${t === 3 ? `<circle cx="${tip}" cy="${-tipY}" r=".8" fill="#f2e6ff"/><circle cx="${tip}" cy="${tipY}" r=".8" fill="#f2e6ff"/>` : ""}`;
  // ほお棘 (進化 2 から: 後ろへ長くのびる) と尾の棘
  const spines = t < 2 ? "" : `<path d="M3.6 -7.2C0 -9.6 -6 -10.6 ${t === 3 ? -13.4 : -11.8} -10.2C-7 -8.8 -3 -7.6 1.2 -6.6ZM3.6 7.2C0 9.6 -6 10.6 ${t === 3 ? -13.4 : -11.8} 10.2C-7 8.8 -3 7.6 1.2 6.6Z" fill="url(#$sh)" stroke="${P.line}" stroke-width=".5" stroke-linejoin="round"/>
    <path d="M-9.4 0L${t === 3 ? -13.8 : -12.4} 0" stroke="${P.line}" stroke-width="1.1" stroke-linecap="round"/>`;
  // 進化 1: 鋼の板とシアンの回路
  const mech = t !== 1 ? "" : `<g fill="url(#$mt)" stroke="#7df9ff" stroke-width=".3"><path d="M1.2 -6.4L-3.8 -6L-3.8 -3.2L1.2 -3.4Z"/><path d="M1.2 6.4L-3.8 6L-3.8 3.2L1.2 3.4Z"/><path d="M8 -2.6L5.4 -2.4L5.4 -1.4L8.4 -1.4Z"/></g>
    <g stroke="#7df9ff" stroke-width=".35" fill="none"><path d="M-1.3 -5.6V-4M-1.3 5.6V4M-5.4 -4.6L-7 -3.4M-5.4 4.6L-7 3.4"/></g>
    <g fill="#7df9ff"><circle cx="-1.3" cy="-5.6" r=".4"/><circle cx="-1.3" cy="5.6" r=".4"/><circle cx="-7" cy="-3.4" r=".35"/><circle cx="-7" cy="3.4" r=".35"/></g>`;
  // 進化 2: 殻のまだらの模様
  const spots = t !== 2 ? "" : `<g fill="#9fdcf0" opacity=".55">${[[-3, -4.4], [-6, -3.4], [0.4, -4.8], [-3, 4.4], [-6, 3.4], [0.4, 4.8]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".9" ry=".5"/>`).join("")}</g>`;
  // 進化 3: 背の結晶のとげと光の輪
  // 大型モンスター: 殻のふちの棘 (進化するほど長い) と、頭の三つ又の角 (進化 2 から。進化 3 は結晶)
  const SP = [0, 1.8, 2.6, 3.4][t], spF = faPlate(t, "url(#$sh)");
  let rim = "";
  for (let k = 0; k < 5; k++){ const x = 2.6 - k * 2.3, y = 6.5 - k * 0.12, L = SP + k * 0.3; rim += faHorn(x, -y, -100 - k * 10, L, 0.75, -16, spF, P.line) + faHorn(x, y, 100 + k * 10, L, 0.75, 16, spF, P.line); }
  const hF = t === 3 ? "url(#$cr)" : "url(#$sh)", hL = t === 3 ? "#4a2a8a" : P.line, H = t === 3 ? 8 : 6.2;
  const horn = t < 2 ? "" : faHorn(9, 0, 0, H, 0.95, 0, hF, hL) + faHorn(8.4, -1.3, -30, H * 0.66, 0.6, 22, hF, hL) + faHorn(8.4, 1.3, 30, H * 0.66, 0.6, -22, hF, hL);
  const aura = t !== 3 ? "" : avAura("ga", 0, 0, 15.4, 12.6, "#ffd24a", 0.4);
  const crys = t !== 3 ? "" : faSpike(-1, -6.2, -115, 4.6, 1) + faSpike(-1, 6.2, 115, 4.6, 1) + faSpike(-5.4, -5.2, -140, 3.6, 0.9) + faSpike(-5.4, 5.2, 140, 3.6, 0.9) + faSpike(5.4, 0, 0, 2.6, 1.2);
  return `<defs>${faDefs(t)}${SV.lin("sh", 0, -7, 0, 7, P.s)}</defs>
    ${aura}
    <g stroke="${P.leg}" stroke-width="${t === 1 ? 0.75 : 0.7}" stroke-linecap="round">${legs}</g>
    ${spines}${rim}${crys}
    <path d="${body}" fill="url(#$sh)" stroke="${P.line}" stroke-width="${t === 2 ? 0.9 : 0.7}"/>
    ${spots}${mech}
    <g fill="none" stroke="${P.seg}" stroke-width=".55" opacity="${t === 1 ? 0.75 : 0.7}">${segs}</g>
    <path d="M8.4 -1.6Q9.4 0 8.4 1.6L-8 1.2Q-9 0 -8 -1.2Z" fill="${t === 1 ? "#d8e2e8" : t === 2 ? "#3f8ab8" : "#ffe28a"}" stroke="${P.line}" stroke-width=".45"/>
    <path d="M7 0H-7.6" stroke="#ffb347" stroke-width="${t === 1 ? 1.5 : 0.8}" opacity=".35"/><path d="M7 0H-7.6" stroke="${t === 3 ? "#ffffff" : "#ffb347"}" stroke-width=".7"/>
    ${faCore(-1.2, 0, t)}${ant}${horn}
    ${faEye(5.4, -3.2, t === 2 ? 1.45 : 1.2, t)}${faEye(5.4, 3.2, t === 2 ? 1.45 : 1.2, t)}
    ${SV.shine("M6.6 -5.6Q2 -6.6 -3 -5.8", 0.7, 0.65)}`;
}, { canvas: true, dom: true });

/* ---------- アンモナイト (横から見た巻き貝の殻。口が +x。腕は 2 コマ f) ---------- */
defAwake("equip/bot_ammo", [[-11.6, -11, 24.4, 22], [-11.6, -11, 27, 22], [-12.6, -12.2, 31, 24.4]], (a, t) => {
  const f = a.f | 0, w = f ? 1 : -1;
  const P = [null,
    { s: [[0, "#f4f8fa"], [0.55, "#b7c6d0"], [1, "#56697a"]], rib: "#7df9ff", line: "#2e3e4a", arm: "#c9d6e0" },
    { s: [[0, "#fffaf0"], [0.5, "#f0dcc8"], [1, "#b48a6a"]], rib: "#a0462a", line: "#5a2a18", arm: "#e48aa8" },
    { s: [[0, "#fff6c8"], [0.45, "#ffd24a"], [1, "#9a6408"]], rib: "#fff0b0", line: "#5e3c02", arm: "#ffe28a" }][t];
  // 腕 (進化 2 から 5 本で長い。進化 3 は先が光る)
  const L = t >= 3 ? 1.9 : t >= 2 ? 1.5 : 1;
  const arms = [[-1.6, -3.4, -2.2], [0, 0.4, 1], [1.6, 4.2, 5.8]].concat(t >= 2 ? [[-0.6, -1.4, -0.4], [0.9, 2.4, 3.4]] : []).map(([y0, y1, y2], k) => {
    const sw = (k % 2 ? -w : w) * 0.6, ex = 6.4 + 5.2 * L, ey = y2 + sw;
    return `<path d="M6.2 ${y0 - 0.6}C8.6 ${y1 - 0.8} ${nf(9 + 2 * L)} ${nf(y1 + sw)} ${nf(ex)} ${nf(ey)}C${nf(9.4 + L)} ${nf(y1 + 0.6)} 8.4 ${y0 + 0.4} 6.4 ${y0 + 0.8}Z"/>${t === 3 ? `<circle cx="${nf(ex)}" cy="${nf(ey)}" r=".55" fill="#7df9ff" stroke="none"/>` : ""}`;
  }).join("");
  // 殻の模様: 進化 1 = シアンの回路の輪 / 進化 2 = 真珠層と赤茶の縞 / 進化 3 = 結晶の飾り
  const band = t === 1 ? `<circle cx="-1" cy="0" r="8.2" fill="none" stroke="#7df9ff" stroke-width=".45" stroke-dasharray="1.6 .8" opacity=".85"/>
      <g fill="url(#$mt)" stroke="#7df9ff" stroke-width=".3"><path d="M-7.4 -3.4L-8.6 -2.4L-8.6 2.4L-7.4 3.4Z"/><path d="M-3.6 -7.6L-2.2 -8.4L.6 -8.2L.4 -7.2Z"/></g>`
    : t === 2 ? `<g fill="none" stroke="#a0462a" stroke-width=".9" opacity=".55">${[0, 1, 2, 3, 4, 5, 6].map(k => `<path d="M${npt(k * 51 + 10, 4.8, -1, 0)}A7 7 0 0 1 ${npt(k * 51 + 34, 7.4, -1, 0)}"/>`).join("")}</g>
      <circle cx="-1" cy="0" r="7.6" fill="none" stroke="#ffe8f4" stroke-width=".5" opacity=".5"/>`
    : avRing(8, 7.6, (x, y, k, ang) => faSpike(x - 1, y, ang, 2.8 + (k % 2) * 1.4, 0.8), -90);
  const aura = t !== 3 ? "" : avAura("ga", 0, 0, 14, 12, "#7df9ff", 0.3) + avAura("gb", -1, 0, 10, 10, "#ffd24a", 0.35);
  // 大型モンスター: 殻のふちのこぶ (進化 1 = 鋼の円すい・進化 2 = 骨のこぶ。進化 3 は結晶の輪) と、かぎ爪のくちばし (進化 2 から)
  let knob = "";
  if (t < 3) for (let k = 0; k < 10; k++){ const an = 62 + k * 24, [x, y] = npt(an, 7.3, -1, 0).split(" ").map(Number); knob += faHorn(x, y, an, t === 1 ? 2.2 : 1.6, 0.75, 0, faPlate(t, "#efe0c2"), P.line); }
  const beak = t < 2 ? "" : `<path d="M6.2 .4Q9.8 .6 10.2 2.6Q8.4 2 6.6 2.8Z" fill="${t === 3 ? "url(#$au)" : "#3a2418"}" stroke="${P.line}" stroke-width=".35" stroke-linejoin="round"/>`;
  return `<defs>${faDefs(t)}${SV.rad("sh", -2.6, -2.6, 9, P.s)}</defs>
    ${aura}
    <g fill="${P.arm}" stroke="${P.line}" stroke-width=".4" stroke-linejoin="round">${arms}</g>
    ${beak}${knob}
    ${t === 3 ? band : ""}
    <circle cx="-1" cy="0" r="7.6" fill="url(#$sh)" stroke="${P.line}" stroke-width=".7"/>
    <path d="${fosRibs(-1, 0, 4.6, 7.4, 12, 0.32, 0.3)}" fill="${P.rib}" opacity="${t === 1 ? 0.55 : 0.7}"/>
    ${t !== 3 ? band : ""}
    <path d="${fosSpiral(-1, 0, 0.4, 4.4, 1.8, 30)}" stroke="${t === 3 ? "#5e3c02" : P.line}" stroke-width=".6" fill="none"/>
    ${faCore(-1, 0, t)}
    <path d="M4.2 -5.6C7 -4.4 7.4 3.4 4.4 5.4C5.6 2 5.6 -2.4 4.2 -5.6Z" fill="${t === 1 ? "url(#$mt)" : t === 2 ? "#e8c8b0" : "url(#$au)"}" stroke="${P.line}" stroke-width=".45"/>
    ${faEye(6.4, -2.6, t === 2 ? 1.5 : 1.25, t)}
    ${SV.shine("M-6.4 -3Q-4.6 -6.6 -.4 -7", 0.8, 0.65)}`;
}, { canvas: true, dom: true });

/* ---------- 翼竜 (横から見た姿。頭が +x。翼は 3 コマ f: 0 = 上・1 = 横・2 = 下) ---------- */
defAwake("equip/bot_ptera", [[-15.6, -13.6, 31.6, 26], [-16.4, -15.2, 33.6, 28.2], [-18, -16.6, 37.4, 31]], (a, t) => {
  const f = a.f | 0, ty = [-11.6, -2.4, 9][f], tx = [-6, -12.4, -7][f], mx = [-2.6, -6.4, -3][f], my = [-5.6, -0.6, 4.6][f];
  const P = [null,
    { w: [[0, "#dfe8ee", 0.95], [1, "#7c90a2", 0.85]], bone: "#f3ead2", line: "#2e3e4a" },
    { w: [[0, "#ff8a6a", 0.95], [0.6, "#c0283a", 0.9], [1, "#6a0f22", 0.9]], bone: "#f6ecd6", line: "#4a1410" },
    { w: [[0, "#fff6c8", 0.95], [0.5, "#ffd24a", 0.92], [1, "#a06a0a", 0.9]], bone: "#fffbe8", line: "#5e3c02" }][t];
  const k = t === 3 ? 1.15 : 1;   // (進化 3 は翼が大きい)
  const wy = nf(ty * k);
  const wing = o => `<path d="M1.2 -.6L${nf(tx * k + o)} ${wy}Q${nf(mx - 1 + o)} ${nf(my + 1.2)} -4.4 1.6Z" fill="url(#$wg)" stroke="${P.line}" stroke-width=".55" stroke-linejoin="round" opacity="${o ? 0.55 : 1}"/>
      ${t === 2 ? `<path d="M1.2 -.6Q${nf((tx * k + o) * 0.5)} ${nf(ty * k * 0.4)} ${nf(mx - 1 + o)} ${nf(my + 1.2)}" stroke="#6a0f22" stroke-width=".35" fill="none" opacity="${o ? 0.4 : 0.8}"/>` : ""}
      ${t === 1 ? `<path d="M1.2 -.6L${nf((tx * k + o) * 0.55)} ${nf(ty * k * 0.55)}" stroke="#7df9ff" stroke-width=".4" opacity="${o ? 0.4 : 0.9}"/>` : ""}
      <path d="M1.2 -.6L${nf(tx * k + o)} ${wy}" stroke="${P.bone}" stroke-width=".8" stroke-linecap="round" opacity="${o ? 0.55 : 1}"/>
      ${o ? "" : faHorn(1.2 + (tx * k - 1.2) * 0.46, -0.6 + (ty * k + 0.6) * 0.46, Math.atan2(ty, tx) * 180 / Math.PI - 70, 1.8 + t * 0.3, 0.4, -50, P.bone, P.line)}
      ${t === 3 && !o ? faSpike(tx * k, ty * k, Math.atan2(ty, tx) * 180 / Math.PI, 3.2, 0.8) : ""}`;
  // 冠: 進化 1 = 鋼の板 / 進化 2 = 大きな紅の冠 / 進化 3 = 金の冠と結晶
  const crest = t === 1 ? `<path d="M6 -4.4L1.6 -8.6L7.6 -4.6Z" fill="url(#$mt)" stroke="#7df9ff" stroke-width=".35" stroke-linejoin="round"/>`
    : t === 2 ? `<path d="M6 -4.4C3 -8 0 -11.6 -2.6 -12.6C1.6 -11.8 5.4 -9 8 -4.6Z" fill="#c0283a" stroke="#4a1410" stroke-width=".45" stroke-linejoin="round"/><path d="M5.4 -5.2Q2 -9 -1 -11.4" stroke="#ff8a6a" stroke-width=".35" fill="none"/>`
    : `<path d="M6 -4.4C3 -8 0 -11.6 -2.6 -12.6C1.6 -11.8 5.4 -9 8 -4.6Z" fill="url(#$au)" stroke="#5e3c02" stroke-width=".45" stroke-linejoin="round"/>${faSpike(-2.2, -12.2, -150, 3, 0.8)}${faSpike(1.4, -9.6, -120, 2.4, 0.7)}`;
  const aura = t !== 3 ? "" : avAura("ga", 0, -1, 17, 13, "#ffd24a", 0.32);
  // 大型モンスター: 背の棘・尾の先の棘 (進化 2 から)・くちばしの牙 (進化 2 から)
  const spF = faPlate(t, "#f6ecd6");
  const back = [[-3.4, -1.9, 1.2], [-1.2, -2.5, 1.6], [1, -2.5, 1.9]].map(([x, y, L]) => faHorn(x, y, -100, L + t * 0.3, 0.5, -20, spF, P.line)).join("");
  const tail = t < 2 ? "" : faHorn(-10.4, 2.2, 168, 3.2, 1.3, 0, t === 3 ? "url(#$cr)" : "#c0283a", P.line);
  const fangs = t < 2 ? "" : faFangs(8, 14.4, -1.95, -2.9, 6, 0.9, t === 3 ? "#f2e6ff" : "#fffdf2");
  return `<defs>${faDefs(t)}${SV.lin("wg", 0, -12, 0, 10, P.w)}${SV.lin("bd", 0, -3, 0, 3, t === 2 ? [[0, "#f6ecd6"], [0.6, "#c8a07a"], [1, "#6a4a2a"]] : t === 3 ? AV_GOLD : [[0, "#fbf5e4"], [0.5, "#e2d3ad"], [1, "#a8946a"]])}</defs>
    ${aura}
    ${wing(3.2)}
    ${tail}
    <path d="M-5.2 .6L-10.6 1.8L-10.4 2.6L-5 1.6Z" fill="url(#$bd)" stroke="${P.line}" stroke-width=".4"/>
    ${back}
    ${t === 2 ? `<path d="M-10.6 1.8L-12.6 .6L-12.4 3.4Z" fill="#c0283a" stroke="#4a1410" stroke-width=".35"/>` : ""}
    <path d="M-5.6 -.4C-4 -2.8 2.6 -3 4.4 -1.4C4.8 1 1.6 2.6 -1.8 2.4C-4 2.2 -5.8 1.2 -5.6 -.4Z" fill="url(#$bd)" stroke="${P.line}" stroke-width=".6"/>
    ${t === 1 ? `<path d="M-3.6 -2.4L.8 -2.6L.6 1.8L-3.4 1.6Z" fill="url(#$mt)" stroke="#7df9ff" stroke-width=".3" opacity=".9"/>` : `<path d="M-2.4 -2Q-2 0 -2.6 1.8M0 -2.4Q.4 0 0 2" stroke="${P.line}" stroke-width=".45" fill="none" opacity=".6"/>`}
    ${faCore(-1.2, 0, t)}
    <path d="M-2.4 2.2L-3.6 5L-2.8 5.2L-1.6 2.4M.6 2.2L0 5.2L.8 5.2L1.4 2.4" stroke="${P.line}" stroke-width=".55" fill="none" stroke-linecap="round"/>
    <path d="M3.6 -1.8L6 -3.6L6.8 -2.6L4.4 -.6Z" fill="url(#$bd)" stroke="${P.line}" stroke-width=".4"/>
    ${crest}
    <path d="M5.4 -3.8C6.6 -5.4 9 -5 ${t > 1 ? 16 : 14.6} -3.2L7.6 -1.8C6.2 -1.8 5 -2.6 5.4 -3.8Z" fill="url(#$bd)" stroke="${P.line}" stroke-width=".55" stroke-linejoin="round"/>
    <path d="M7 -2.4L${t > 1 ? 13.6 : 12.4} -2.6" stroke="${P.line}" stroke-width=".35" opacity=".7"/>
    ${fangs}
    ${faEye(7.4, -3.6, t === 2 ? 1.05 : 0.9, t)}
    ${wing(0)}`;
}, { canvas: true, dom: true });

/* ---------- ティラノ (横から見た姿。頭が +x。足は 2 コマ f。下あごは別の bot_rex_jaw) ---------- */
defAwake("equip/bot_rex", [[-14, -12.4, 28.2, 23], [-15, -13.4, 29.8, 24], [-16.6, -15, 32.6, 26.2]], (a, t) => {
  const f = a.f | 0, l1 = f ? 1.2 : -1, l2 = -l1;
  const P = [null,
    { b: "url(#$bn)", line: "#2e3e4a", skin: "" },
    { b: "url(#$sk)", line: "#16240e", skin: [[0, "#8fc06a"], [0.45, "#3f6a2a"], [1, "#16240e"]] },
    { b: "url(#$au)", line: "#5e3c02", skin: "" }][t];
  const leg = (x, s, o) => `<path d="M${x} 0.6C${nf(x + 2.4)} 0 ${nf(x + 2.6)} 2.6 ${nf(x + 1.4)} 4.4L${nf(x + 0.6 + s)} 7.6L${nf(x + 2.6 + s)} 8.6L${nf(x - 0.6 + s)} 8.8L${nf(x - 1.2 + s)} 7.4L${nf(x - 1.4)} 3.2Z" fill="${P.b}" stroke="${P.line}" stroke-width=".5" stroke-linejoin="round" opacity="${o}"/>
      ${t === 3 ? `<path d="M${nf(x + 0.6 + s)} 7.6L${nf(x + 3.2 + s)} 8.4" stroke="#c79bff" stroke-width=".5" stroke-linecap="round" opacity="${o}"/>` : ""}`;
  // 胴: 進化 1 = 肋の上に鋼の胸当て / 進化 2・3 = 肉の付いた胴 (2 = 鱗の縞・3 = 金の装甲)
  const torso = t === 1
    ? `<path d="M-4.6 -2.6C-3.4 -4.4 2.6 -5 4.6 -3.4C5.4 -1.2 3.6 1.4 .4 1.8C-2.6 2 -5 .2 -4.6 -2.6Z" fill="#1c1812" opacity=".35"/>
      <path d="M-4.4 -3C-2 -5 3 -5.2 4.8 -3.6M3.6 -3.8Q4.2 -1 2.6 1.2M1.4 -4.4Q2 -1.4 .6 1.4M-.8 -4.4Q-.2 -1.6 -1.4 1.2M-2.8 -4Q-2.2 -1.6 -3.2 .6" stroke="#f3ead2" stroke-width=".7" fill="none" stroke-linecap="round"/>
      <path d="M-1.6 -3.6L3.8 -3.4L3.2 .6L-1.4 1Z" fill="url(#$mt)" stroke="#7df9ff" stroke-width=".35" opacity=".92"/>
      <path d="M-4.4 -3C-2 -5 3 -5.2 4.8 -3.6" stroke="#7df9ff" stroke-width=".45" fill="none"/>`
    : `<path d="M-4.8 -2.4C-3.4 -4.8 2.8 -5.4 4.8 -3.6C5.8 -1.2 3.8 1.8 .4 2.2C-2.8 2.4 -5.4 .4 -4.8 -2.4Z" fill="${P.b}" stroke="${P.line}" stroke-width=".55"/>
      ${t === 2 ? `<path d="M-2.8 -4.2Q-2.2 -1.6 -3.2 .8M-.8 -4.6Q-.2 -1.6 -1.2 1.6M1.4 -4.6Q2 -1.4 1 1.6M3.4 -4Q4 -1.2 2.6 1.4" stroke="#8fc06a" stroke-width=".45" fill="none" opacity=".55"/>
        <path d="M-3.6 1Q0 2.8 3.6 .6" stroke="#e8d8a2" stroke-width=".9" fill="none" opacity=".7"/>` : `<path d="M-3.6 -3.4L3.6 -3.6L3 .4L-3.4 .8Z" fill="url(#$cr)" opacity=".35"/>`}`;
  // 背の骨の装甲 (進化 2: 骨のとげ) と結晶 (進化 3)
  const back = t === 2 ? [[-3.6, -3.8], [-1.6, -4.7], [.6, -5], [2.8, -4.6]].map(([x, y], k) => `<path d="M${nf(x - 0.9)} ${nf(y + 0.5)}L${nf(x - 0.3)} ${nf(y - 1.8 - (k % 2) * 0.5)}L${nf(x + 0.9)} ${nf(y + 0.4)}Z" fill="#f3ead2" stroke="${P.line}" stroke-width=".35"/>`).join("")
    : t === 3 ? faSpike(-3.6, -3.6, -115, 3.2, 0.8) + faSpike(-1.4, -4.6, -100, 4.4, 0.9) + faSpike(1, -4.9, -88, 4.8, 0.9) + faSpike(3.2, -4.4, -72, 3.4, 0.8) + faSpike(-9, 0.6, -140, 2.6, 0.6) : "";
  // 頭: 進化 1 = 骨の頭骨に鋼の額 / 進化 2 = 肉の頭と赤い目の筋 / 進化 3 = 金の頭と結晶の冠
  const head = `<path d="M6 -7C7.6 -9.6 11.6 -9.6 13.4 -7.6C14.2 -6.4 13.8 -5.2 12.6 -4.8L7.8 -4.6C6.4 -4.6 5.6 -5.6 6 -7Z" fill="${P.b}" stroke="${P.line}" stroke-width=".55" stroke-linejoin="round"/>
    ${t === 1 ? `<path d="M7.6 -9L11.6 -9.2L12.2 -8L8 -7.6Z" fill="url(#$mt)" stroke="#7df9ff" stroke-width=".3"/>` : ""}
    ${t === 2 ? `<path d="M8.2 -7.8L11.2 -8.6" stroke="#c0283a" stroke-width=".7" stroke-linecap="round"/><path d="M8.6 -8.8L9.6 -10.2L10.4 -8.8Z" fill="#f3ead2" stroke="${P.line}" stroke-width=".3"/>` : ""}
    ${t === 3 ? faSpike(8.6, -9, -110, 3.6, 0.8) + faSpike(10.6, -9.2, -80, 3, 0.7) + faSpike(7, -8.2, -150, 2.6, 0.6) : ""}
    ${faEye(9.2, -7.2, t === 2 ? 1.05 : 1, t)}
    <path d="M8.6 -4.8l.3.7.3-.7M10.2 -4.8l.3.7.3-.7M11.8 -4.9l.3.6.3-.6" fill="#fffdf2"/>`;
  const aura = t !== 3 ? "" : avAura("ga", 0, -1, 16, 13, "#ffd24a", 0.32) + avAura("gb", 0, -2, 10, 8, "#c79bff", 0.3);
  // 大型モンスター: 尾の棘・目の上の曲がった角 (進化 3 は結晶の冠)・腕の爪・大きな牙。進化 1 は背に鋼の装甲板
  const spF = faPlate(t, "#f3ead2");
  const tailSp = [[-5.4, -2.5, 1.8], [-8, -1, 1.6], [-10.8, .5, 1.3]].map(([x, y, L]) => faHorn(x, y, -112, L + t * 0.35, 0.55, -24, spF, P.line)).join("");
  const brow = t === 3 ? "" : faHorn(11, -8.9, -72, 2 + t * 0.6, 0.55, 34, spF, P.line);
  const claw = faHorn(6.3, 0, 60, 1.3, 0.28, 40, t === 3 ? "#e9d8ff" : "#fffdf2", P.line) + faHorn(5.8, .3, 95, 1.1, 0.25, 40, t === 3 ? "#e9d8ff" : "#fffdf2", P.line);
  const fangs = t < 2 ? "" : faFangs(8.2, 12.8, -4.75, -4.9, 4, 1.15, t === 3 ? "#f2e6ff" : "#fffdf2");
  const armor = t !== 1 ? "" : `<g fill="url(#$mt)" stroke="#7df9ff" stroke-width=".3">${[[-3.4, -4], [-1, -4.9], [1.6, -5]].map(([x, y]) => `<path d="M${nf(x - 1.1)} ${nf(y + 0.6)}Q${nf(x)} ${nf(y - 1.4)} ${nf(x + 1.1)} ${nf(y + 0.5)}Z"/>`).join("")}</g>`;
  return `<defs>${faDefs(t)}${P.skin ? SV.lin("sk", 0, -6, 0, 6, P.skin) : ""}</defs>
    ${aura}
    ${leg(-2.6, l2, 0.6)}
    ${tailSp}
    <path d="M-3.4 -1.4L-8 .4L${t > 1 ? -14 : -12.6} ${t > 1 ? 3.2 : 2.6}L${t > 1 ? -13.8 : -12.8} ${t > 1 ? 2 : 1.8}L-8.4 -.8L-4 -3.2Z" fill="${P.b}" stroke="${P.line}" stroke-width=".45" stroke-linejoin="round"/>
    ${back}${torso}${armor}
    ${faCore(.8, -1.6, t)}
    <path d="M3.8 -2.6L6 .2L6.6 -.2L4.8 -3" stroke="${t === 3 ? "#fff0b0" : "#f3ead2"}" stroke-width=".6" fill="none" stroke-linecap="round"/>
    ${claw}
    ${leg(-1.2, l1, 1)}
    <path d="M4 -4.4L6.6 -6.2L7.4 -5.2L5 -3.2Z" fill="${P.b}" stroke="${P.line}" stroke-width=".4"/>
    ${head}${brow}${fangs}`;
}, { canvas: true, dom: true });
// ティラノの下あご (付け根 = 原点。+x へのびる)。進化 1 = 鋼 / 2 = 肉と牙 / 3 = 金と結晶の牙
defAwake("equip/bot_rex_jaw", [[-0.8, -1, 8.2, 3.4], [-0.8, -1, 8.4, 3.6], [-0.8, -1.2, 8.6, 3.8]], (a, t) => `<defs>${faDefs(t)}${SV.lin("sk", 0, -1, 0, 2, [[0, "#8fc06a"], [1, "#16240e"]])}</defs>
    <path d="M0 0L${t > 1 ? 7.2 : 6.8} 0C6.2 1.4 4.4 ${t > 1 ? 2 : 1.8} 1.4 1.6Z" fill="${t === 1 ? "url(#$mt)" : t === 2 ? "url(#$sk)" : "url(#$au)"}" stroke="${t === 1 ? "#7df9ff" : t === 2 ? "#16240e" : "#5e3c02"}" stroke-width=".45" stroke-linejoin="round"/>
    <path d="M2.2 0l.3 -.7.3.7M3.8 0l.3 -.7.3.7M5.4 0l.3 -.7.3.7" fill="${t === 3 ? "#e9d8ff" : "#fffdf2"}"/>
    ${t < 2 ? "" : faFangs(1.6, 6.4, 0, 0, 3, -1.05, t === 3 ? "#f2e6ff" : "#fffdf2")}`, { canvas: true, dom: true });
