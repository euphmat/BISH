"use strict";
/* =========================================================
   svg/sword.js - 剣と激レア鉱石の絵 (ユーザーの指示: はじまりの星に眠る激レア鉱石 30 種を砕くと、剣が手に入る)

   剣は「属性 6 つ × 型 5 つ」= 30 本 (表と数字は data/sword.js の SWORDS)。キーは <属性>_<型> (例: flame_thrust)
     sword/<キー>  剣の絵。+x が切っ先、原点 = 握り (双刃は柄のまんなか)。キャンバス (render/sword.js が焼く) と DOM の両方
     ore/<キー>    激レア鉱石の絵 (32x32)。ブロックのテクスチャの上に重ねる (render/sword.js の drawOres)
     ui/sword      剣のアイコン (24x24。装備画面の剣の枠・倉庫のタブ・素材の画面のタブ)
   - 属性 (SW_PAL) が色と飾り (炎の揺らめき・氷のとげ・稲妻の溝・蝕むとげ・埋めた琥珀) を、型 (SW_SHAPE) が刃の形を決める。
     どの剣も、形 (型) と色・飾り (属性) の組み合わせが 1 つだけ = 30 本とも見た目がちがう
   - 鉱石は 型で結晶の形 (鋼玉 = 六角の柱 / 針晶 = 細い針 / 輪石 = 晶洞 / 翼晶 = 扇の欠片 / 牙石 = 牙)、属性で色
   - 描き方のきまり: 光は左上から・面は上が明るく下が暗い・輪郭は暗い線・上の縁につや
   - 名前と数字は data/sword.js (このファイルは data より先に読まれるので、キーの並びだけここに書く。並びは data/sword.js と同じ)
   ========================================================= */

// 属性の色: [明るい刃, 刃, 暗い刃, 輪郭, 柄, 鍔, 玉, 光 (r,g,b)]
const SW_PAL = {
  silver: ["#ffffff", "#cfd9e8", "#6f7d96", "#1f2738", "#33405a", "#d6dfec", "#9fe9ff", "220,236,255"],
  flame:  ["#fff2c4", "#ff8a3a", "#b0260f", "#3a0a04", "#3a1208", "#e0a446", "#ff3a1a", "255,120,60"],
  frost:  ["#ffffff", "#aee9ff", "#3d86c6", "#0c2440", "#1a2f4a", "#e4f8ff", "#7fd8ff", "140,220,255"],
  volt:   ["#f6ecff", "#b88eff", "#5a2aa8", "#1c0b38", "#1c0f33", "#ecd46a", "#ffe95a", "190,140,255"],
  rot:    ["#eeffd8", "#86e07a", "#2b6a28", "#0d2209", "#142410", "#5a4630", "#c4f03c", "150,230,110"],
  amber:  ["#fff2cc", "#ffbe4a", "#985812", "#2c1604", "#2a1806", "#6e4c2c", "#ff8a1a", "255,180,70"],
};
const SW_EL_KEYS = Object.keys(SW_PAL);
const SW_MO_KEYS = ["slash", "thrust", "spin", "wave", "combo"];

/* 型ごとの刃の形。L = 刃の長さ。blade(L) = 刃の外形 / back = 峰の線 (飾りを乗せる線) / vb = viewBox */
const SW_SHAPE = {
  // 大太刀: 長く反った片刃
  slash:  { L: 54, vb: [-12, -9, 70, 18], guard: 3.2,
            blade: L => `M4 -1.7C${nf(L * 0.4)} -3.6 ${nf(L * 0.8)} -4.6 ${nf(L)} -6C${nf(L * 0.82)} -1.6 ${nf(L * 0.42)} 1.6 4 2Z`,
            back: L => `M5 -1.6C${nf(L * 0.4)} -3.4 ${nf(L * 0.8)} -4.4 ${nf(L - 2)} -5.6` },
  // 細剣: 細く長い突きの剣・巻いた鍔
  thrust: { L: 52, vb: [-12, -9, 68, 18], guard: 4.2,
            blade: L => `M4 -1.2L${nf(L - 4)} -0.5L${nf(L)} 0L${nf(L - 4)} 0.5L4 1.2Z`,
            back: L => `M5 0H${nf(L - 5)}` },
  // 双刃: 柄の両側に刃 (くるくる回る)
  spin:   { L: 30, vb: [-36, -8, 72, 16], guard: 2.6, twin: true,
            blade: L => `M4 -2.2L${nf(L - 6)} -3.4L${nf(L)} 0L${nf(L - 6)} 3.4L4 2.2Z`,
            back: L => `M5 -2.1L${nf(L - 7)} -3.1` },
  // 飛燕剣: 幅広の刃・燕の尾の切っ先
  wave:   { L: 44, vb: [-12, -11, 60, 22], guard: 4.6,
            blade: L => `M4 -3.4L${nf(L - 9)} -5.6L${nf(L)} -7.4L${nf(L - 5)} 0L${nf(L)} 7.4L${nf(L - 9)} 5.6L4 3.4Z`,
            back: L => `M5 -3.2L${nf(L - 10)} -5.2` },
  // 小太刀: 短い片刃 (速く何度も)
  combo:  { L: 30, vb: [-10, -8, 44, 16], guard: 2.8,
            blade: L => `M4 -1.8C${nf(L * 0.45)} -2.8 ${nf(L * 0.8)} -3.4 ${nf(L)} -4.4C${nf(L * 0.8)} -0.6 ${nf(L * 0.45)} 1.8 4 2.1Z`,
            back: L => `M5 -1.7C${nf(L * 0.45)} -2.6 ${nf(L * 0.8)} -3.2 ${nf(L - 2)} -4` },
};

// 属性の飾り (刃の上)。L = 刃の長さ / p = 色
const SW_DECO = {
  silver: (L, p) => `<path d="M8 0H${nf(L * 0.78)}" stroke="#ffffff" stroke-width=".7" opacity=".7"/>`
    + `<circle cx="${nf(L * 0.55)}" cy="-1" r="1" fill="#ffffff" opacity=".9"/>`,
  flame: (L, p) => {   // 峰に沿って揺らめく炎
    let d = "M6 -1.6";
    for (let x = 6; x < L - 6; x += 6) d += `Q${nf(x + 1.5)} -5.6 ${nf(x + 3)} -2.2Q${nf(x + 4.5)} -4 ${nf(x + 6)} -1.8`;
    return `<path d="${d}" fill="none" stroke="${p[6]}" stroke-width="1.2" stroke-linejoin="round" opacity=".85"/>`
      + `<path d="M7 0.2H${nf(L * 0.7)}" stroke="#fff4b0" stroke-width=".8" opacity=".75"/>`;
  },
  frost: (L, p) => {   // 峰から生える氷のとげ
    let d = "";
    for (let x = 9; x < L - 5; x += 7) d += `M${nf(x)} -1.6L${nf(x + 2)} -5.2L${nf(x + 3.2)} -1.4Z`;
    return `<path d="${d}" fill="#e8fbff" stroke="${p[3]}" stroke-width=".45" stroke-linejoin="round"/>`
      + `<path d="M7 0.3H${nf(L * 0.75)}" stroke="#ffffff" stroke-width=".7" opacity=".8"/>`;
  },
  volt: (L, p) => {   // 刃の中を走る稲妻の溝
    let d = "M6 0.4";
    for (let x = 6, k = 0; x < L - 6; x += 4, k++) d += `L${nf(x + 4)} ${k % 2 ? 0.6 : -1.4}`;
    return `<path d="${d}" fill="none" stroke="${p[6]}" stroke-width="1" stroke-linejoin="round"/>`;
  },
  rot: (L, p) => {   // 刃こぼれのような蝕むとげと、したたる滴
    let d = "";
    for (let x = 10; x < L - 6; x += 8) d += `M${nf(x)} 1.4L${nf(x + 1.4)} 3.8L${nf(x + 2.8)} 1.2Z`;
    return `<path d="${d}" fill="${p[1]}" stroke="${p[3]}" stroke-width=".45"/>`
      + `<path d="M8 -0.6H${nf(L * 0.7)}" stroke="${p[6]}" stroke-width=".9" stroke-dasharray="2.4 1.6" opacity=".9"/>`;
  },
  amber: (L, p) => {   // 刃に埋めた琥珀の粒
    let s = "";
    for (let x = 10, k = 0; x < L - 6; x += 9, k++) s += `<circle cx="${nf(x)}" cy="${k % 2 ? 0.4 : -0.8}" r="1.4" fill="${p[6]}" stroke="${p[3]}" stroke-width=".4"/><circle cx="${nf(x - 0.4)}" cy="${k % 2 ? 0 : -1.2}" r=".45" fill="#fff6d0"/>`;
    return s;
  },
};

/* 1 本の剣 (+x が切っ先。原点 = 握り) */
function swordArt(el, mo){
  const p = SW_PAL[el], S = SW_SHAPE[mo], L = S.L;
  const one = (flip) => `<g${flip ? ` transform="scale(-1 1)"` : ""}>
    <path d="${S.blade(L)}" fill="url(#$bl)" stroke="${p[3]}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="${S.back(L)}" fill="none" stroke="${p[0]}" stroke-width=".8" opacity=".9"/>
    ${SW_DECO[el](L, p)}
  </g>`;
  const g = S.guard;
  const hilt = S.twin
    ? `<rect x="-4" y="-1.8" width="8" height="3.6" rx="1.4" fill="${p[4]}" stroke="${p[3]}" stroke-width=".6"/>
       <path d="M-4 -${g}V${g}M4 -${g}V${g}" stroke="${p[5]}" stroke-width="1.6" stroke-linecap="round"/>`
    : `<rect x="-9" y="-1.6" width="10" height="3.2" rx="1.2" fill="${p[4]}" stroke="${p[3]}" stroke-width=".6"/>
       <path d="M-8 -1.4L-6.4 1.4M-5.4 -1.4L-3.8 1.4M-2.8 -1.4L-1.2 1.4" stroke="${p[5]}" stroke-width=".5" opacity=".7"/>
       <circle cx="-10" cy="0" r="1.6" fill="${p[5]}" stroke="${p[3]}" stroke-width=".5"/>
       ${mo === "thrust"
         ? `<path d="M2.4 -${g}C-2.6 -${g} -4.2 -1 -4.2 0C-4.2 1 -2.6 ${g} 2.4 ${g}" fill="none" stroke="${p[5]}" stroke-width="1.2"/>`
         : ""}
       <rect x="1.4" y="-${g}" width="2.6" height="${nf(g * 2)}" rx="1" fill="${p[5]}" stroke="${p[3]}" stroke-width=".6"/>`;
  return `<defs>
      ${SV.lin("bl", 0, -5, 0, 5, [[0, p[0]], [0.42, p[1]], [1, p[2]]])}
      ${SV.rad("gl", L * 0.5, 0, L * 0.62, [[0, `rgb(${p[7]})`, 0.35], [1, `rgb(${p[7]})`, 0]])}
    </defs>
    <ellipse cx="${S.twin ? 0 : nf(L * 0.5)}" cy="0" rx="${nf(S.twin ? L + 4 : L * 0.62)}" ry="${nf(S.vb[3] * 0.42)}" fill="url(#$gl)"/>
    ${one(false)}${S.twin ? one(true) : ""}
    ${hilt}
    <circle cx="${S.twin ? 0 : 2.7}" cy="0" r="1.1" fill="${p[6]}" stroke="${p[3]}" stroke-width=".4"/>`;
}

/* 激レア鉱石 (32x32。ブロックの上に重ねる)。結晶の形は型、色は属性 */
const ORE_SHAPE = {
  // 鋼玉: 斜めに立つ六角の柱 3 本
  slash: () => [[11, 22, -24, 4.4, 13], [20, 23, 14, 4, 11], [16, 25, -4, 5, 15]].map(([x, y, a, w, h]) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-w} 0V${-h + w}L0 ${-h}L${w} ${-h + w}V0Z" fill="url(#$c)" stroke="$ink" stroke-width=".9" stroke-linejoin="round"/><path d="M0 ${-h}V0" stroke="$hi" stroke-width=".8" opacity=".8"/></g>`).join(""),
  // 針晶: 放射状の細い針
  thrust: () => { let s = ""; for (let k = 0; k < 7; k++){ const a = -150 + k * 20, r = k % 2 ? 11 : 14; s += `<path d="M${npt(a - 7, 2.6, 16, 24)}L${npt(a, r, 16, 24)}L${npt(a + 7, 2.6, 16, 24)}Z" fill="url(#$c)" stroke="$ink" stroke-width=".7" stroke-linejoin="round"/>`; } return s; },
  // 輪石: 割れた晶洞 (外の殻と中の結晶)
  spin: () => `<circle cx="16" cy="17" r="10.5" fill="#2a2430" stroke="$ink" stroke-width="1"/><circle cx="16" cy="17" r="7.6" fill="url(#$c)"/>`
    + (() => { let s = ""; for (let k = 0; k < 8; k++){ const a = k * 45; s += `<path d="M${npt(a - 14, 7.4, 16, 17)}L${npt(a, 3, 16, 17)}L${npt(a + 14, 7.4, 16, 17)}Z" fill="$hi" opacity="${k % 2 ? 0.55 : 0.85}"/>`; } return s; })()
    + `<circle cx="16" cy="17" r="2" fill="$hi"/>`,
  // 翼晶: 扇に開いた欠片
  wave: () => { let s = ""; for (let k = 0; k < 5; k++){ const a = -160 + k * 35; s += `<path d="M16 25L${npt(a - 10, 12, 16, 25)}L${npt(a + 2, 14.5, 16, 25)}L${npt(a + 12, 9, 16, 25)}Z" fill="url(#$c)" stroke="$ink" stroke-width=".8" stroke-linejoin="round"/>`; } return s; },
  // 牙石: 下の岩から並んで生える牙
  combo: () => [[8, 8], [13, 12], [19, 10], [24, 7]].map(([x, h], k) =>
    `<path d="M${x - 3} 26C${x - 2.6} ${26 - h * 0.6} ${x - 0.8} ${26 - h} ${x + 0.6} ${25 - h - 2}C${x + 0.6} ${26 - h * 0.5} ${x + 2.2} ${26 - h * 0.2} ${x + 3} 26Z" fill="url(#$c)" stroke="$ink" stroke-width=".8" stroke-linejoin="round"/>`).join(""),
};
function oreArt(el, mo){
  const p = SW_PAL[el];
  const body = ORE_SHAPE[mo]().replace(/\$ink/g, p[3]).replace(/\$hi/g, p[0]);
  return `<defs>
      ${SV.rad("h", 16, 17, 16, [[0, `rgb(${p[7]})`, 0.55], [0.6, `rgb(${p[7]})`, 0.16], [1, `rgb(${p[7]})`, 0]])}
      ${SV.lin("c", 8, 6, 24, 28, [[0, p[0]], [0.45, p[1]], [1, p[2]]])}
    </defs>
    <circle cx="16" cy="17" r="16" fill="url(#$h)"/>
    <path d="M4 27C7 24.4 11 25.4 16 24.6C21 25.4 25 24.4 28 27C24 29.4 8 29.4 4 27Z" fill="#1d1820" opacity=".55"/>
    ${body}
    <path d="M24.6 5.4L25.4 7.6L27.6 8.4L25.4 9.2L24.6 11.4L23.8 9.2L21.6 8.4L23.8 7.6Z" fill="#ffffff" opacity=".95"/>
    <circle cx="7" cy="9.4" r=".9" fill="#ffffff" opacity=".8"/>`;
}

for (const el of SW_EL_KEYS) for (const mo of SW_MO_KEYS){
  const key = el + "_" + mo;
  defSVG("sword/" + key, SW_SHAPE[mo].vb, () => swordArt(el, mo), { canvas: true, dom: true });
  defSVG("ore/" + key, [0, 0, 32, 32], () => oreArt(el, mo), { canvas: true, dom: true });
}

/* 剣のアイコン (24x24) */
defSVG("ui/sword", [0, 0, 24, 24], () => `<defs>${SV.lin("b", 6, 6, 18, 18, [[0, "#ffffff"], [0.45, "#cfd9e8"], [1, "#6f7d96"]])}</defs>
  <path d="M19.6 3.2L20.8 4.4L10.6 15.4L8.6 13.4Z" fill="url(#$b)" stroke="#1f2738" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M6 12.8L11.2 18M7.6 16.4L4 20" stroke="#ffc83d" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="3.6" cy="20.4" r="1.6" fill="#ffc83d" stroke="#5e3c02" stroke-width=".8"/>`, { dom: true });
