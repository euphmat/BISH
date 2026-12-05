"use strict";
/* =========================================================
   svg/ruins.js - 遺跡の素材で作る機能の SVG アセット (キャンバスに焼いて描く: render/ruins.js)

   座標はワールド単位 (ブロック 1 辺 = 24)。色は遺跡の素材とそろえる: 古代石 #d9ceb4 / 蔦 #4cb06a / 虹晶 #a9d6ff と虹の 5 色。光は左上から
     golem/body   遺跡のゴーレムの胴と頭と足 (原点 = 胴の真ん中)。古代石の積み石に蔦がからみ、胸に虹晶の核・頭に苔と小さな花
     golem/arm    腕 1 本 (原点 = 肩。下へ伸びる)。render/ruins.js が左右に回して付ける (運ぶ・投げる・拳をたたきつける)
     golem/bag    抱えている素材を包む蔦の網
     golem/funnel 虹晶のファンネル 1 基 (進化 3。原点 = まんなか・前 = 右)。render/ruins.js が狙う方へ向けて飛ばす
   進化の段の絵 (ユーザーの指示: 3 段階に進化する。段ごとに見た目が大きく変わる。data/ruins.js の GOLEM_TIERS):
     _a1 石の拳   = 肩に積み石の肩当て・胸の核に石の輪・拳が大きな籠手に
     _a2 疾風の脚 = 背に風になびく蔦のマント・かかとと手首に虹晶の羽根
     _a3 ファンネル = 背に虹晶の環とファンネルの台座・頭に虹晶の冠・全身に虹のオーラ
     gate/arch    遺跡のワープ門の石の環 (12 個の積み石・要石の虹晶・垂れる蔦)。引数 c = つながる増設基地の色 (環の内の刻み)
     gate/swirl   門の中の虹色の渦 (render/ruins.js が回して重ねる)
     gate/site    まだ建てていない門の青写真 (点線)
     ui/golem・ui/gate0・ui/gate1   右パネルの「基地」の枠のタイル (24x24)
   ========================================================= */

const RUIN_RAINBOW = ["#ff8fb1", "#ffd36e", "#8ff0a8", "#7fd3ff", "#b99aff"];   // 虹晶の 5 色
const GATE_RING_R = 46;   // 門の環の外の半径 (渦はこの内側: game/gate.js の GATE_IN でくぐる)
// 石のグラデーション (左上が明るい)
const ruinStone = (id, x0, y0, x1, y1) => SV.lin(id, x0, y0, x1, y1, [[0, "#fbf6e8"], [0.35, "#e2d8bf"], [0.75, "#b9ab8b"], [1, "#857858"]]);
const ruinRainbow = (id, x0, y0, x1, y1) => SV.lin(id, x0, y0, x1, y1, RUIN_RAINBOW.map((c, k) => [k / 4, c]));
// 蔦の葉 1 枚 (x, y に、角度 a 度)
const ruinLeaf = (x, y, a, s) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s || 1})" d="M0 0 C1.6 -2.4 4.6 -2.4 5.6 0 C4.6 2.2 1.6 2.2 0 0Z" fill="#5cc27a" stroke="#2c6b3e" stroke-width=".45"/>`;

/* ---------- 遺跡のゴーレム (進化の段 t = 0〜3。段が上がると前の段の飾りも残る) ---------- */
const GOLEM_VB = [[-30, -46, 60, 76], [-34, -50, 68, 82], [-40, -56, 80, 90], [-46, -64, 92, 100]];
const GOLEM_ARM_VB = [[-9, -8, 18, 38], [-13, -9, 26, 44], [-17, -9, 34, 44], [-18, -11, 36, 48]];
// 虹晶の板 (羽根・環の破片)
const ruinIris = (id, x0, y0, x1, y1) => SV.lin(id, x0, y0, x1, y1, [[0, "#eaf6ff"], [0.45, "#a9d6ff"], [1, "#5f86b8"]]);

function golemBodySVG(t){
  const mantle = t < 2 ? "" : `<path d="M-15 -13 C-30 -6 -31 8 -27 20 Q-22 12 -17 15 Q-16 2 -9 -10 Z" fill="#2f7a45" stroke="#1d5530" stroke-width=".9" opacity=".92"/>
    <path d="M-15 -13 C-26 -5 -27 7 -24 17" stroke="#5cc27a" stroke-width="1" fill="none" opacity=".8"/>`;
  const ring = t < 3 ? "" : `<circle cy="-6" r="30" fill="url(#$au)"/>
    <circle cy="-6" r="28" fill="none" stroke="#a9d6ff" stroke-width="2.6" opacity=".8"/>
    <circle cy="-6" r="28" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".5"/>
    ${[-150, -115, -65, -30].map(a => `<g transform="rotate(${a}) translate(0 -28)"><path d="M0 -5.4 L3.4 0 L0 5.4 L-3.4 0Z" fill="url(#$rb)" stroke="#ffffff" stroke-width=".6"/></g>`).join("")}`;
  const racks = t < 3 ? "" : `<path d="M-23 -21 L-15 -23 L-14 -16 L-22 -14 Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1" stroke-linejoin="round"/>
    <path d="M23 -21 L15 -23 L14 -16 L22 -14 Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="-18.5" cy="-18.4" r="2.2" fill="#bfe6ff"/><circle cx="18.5" cy="-18.4" r="2.2" fill="#bfe6ff"/>`;
  const heels = t < 2 ? "" : `<path d="M-14.5 17.5 L-27 21.5 L-14.5 25.5 Z" fill="url(#$ir)" stroke="#6f93c0" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M14.5 17.5 L27 21.5 L14.5 25.5 Z" fill="url(#$ir)" stroke="#6f93c0" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M-20 10 h-9 M-23 14.5 h-6" stroke="#bfe6ff" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>`;
  const pads = t < 1 ? "" : `<path d="M-13 -9 L-12.4 -19.4 Q-21 -21 -25.6 -16 Q-27 -11.6 -23.4 -8 Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M13 -9 L12.4 -19.4 Q21 -21 25.6 -16 Q27 -11.6 23.4 -8 Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M-24.6 -12.6 L-13.4 -14.6 M24.6 -12.6 L13.4 -14.6" stroke="#7d7058" stroke-width=".8" opacity=".7"/>
    ${SV.shine("M-24 -15.4 Q-19 -19 -14 -18.4", 1.1, 0.75)}`;
  const chest = t < 1 ? "" : `<circle cy="-1" r="12.4" fill="none" stroke="#a89b7c" stroke-width="2.4"/>
    <circle cy="-1" r="12.4" fill="none" stroke="#efe6cd" stroke-width=".8" opacity=".6"/>`;
  const crown = t < 3 ? "" : `<path d="M-9 -40 L-7.4 -47.6 L-5 -41.6 L-2 -50.4 L1 -41.6 L3.6 -48 L5.4 -40.6 Z" fill="url(#$rb)" stroke="#ffffff" stroke-width=".7" stroke-linejoin="round"/>
    <circle cx="-2" cy="-50.4" r="2.6" fill="url(#$glow)"/>`;
  return `<defs>
    ${ruinStone("st", -20, -14, 18, 18)}
    ${ruinStone("hd", -12, -34, 10, -12)}
    ${SV.lin("lg", 0, 12, 0, 28, [[0, "#d2c6a8"], [1, "#7b6e52"]])}
    ${ruinRainbow("core", -7, -9, 7, 7)}
    ${t >= 2 ? ruinIris("ir", -27, 16, -14, 26) : ""}
    ${t >= 3 ? ruinRainbow("rb", -4, -5, 4, 5) + SV.rad("au", 0, -6, 30, [[0.72, "#b99aff", 0], [0.9, "#a9d6ff", 0.3], [1, "#b99aff", 0]]) : ""}
    ${SV.rad("glow", 0, -1, 15, [[0, "#ffffff", 0.95], [0.35, "#bfe6ff", 0.55], [1, "#b99aff", 0]])}
    ${SV.blur("b", 1.6)}
  </defs>
  ${ring}${racks}${mantle}
  <rect x="-14.5" y="12" width="10" height="14" rx="2.4" fill="url(#$lg)" stroke="#6e624b" stroke-width="1"/>
  <rect x="4.5" y="12" width="10" height="14" rx="2.4" fill="url(#$lg)" stroke="#6e624b" stroke-width="1"/>
  <path d="M-14.5 21.5h10M4.5 21.5h10" stroke="#6e624b" stroke-width=".7" opacity=".7"/>
  ${heels}
  <path d="M-20 -13 L20 -13 L17 16 Q17 18 15 18 L-15 18 Q-17 18 -17 16 Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M-19.2 3 H18.6 M-5 -13 V3 M7 3 V18 M-9 3 V18" stroke="#7d7058" stroke-width=".8" opacity=".75"/>
  <path d="M-16 -9 l3 2 M12 8 l3 3 l-1 3" stroke="#7d7058" stroke-width=".6" fill="none" opacity=".7"/>
  ${SV.shine("M-17.5 -11 H14", 1.2, 0.8)}
  ${pads}
  <circle cx="0" cy="-1" r="14" fill="url(#$glow)"/>
  ${chest}
  <path d="M0 -11 L9 -1 L0 9 L-9 -1Z" fill="#4b4231" stroke="#6e624b" stroke-width=".8"/>
  <path d="M0 -8.6 L6.6 -1 L0 6.6 L-6.6 -1Z" fill="url(#$core)" stroke="#ffffff" stroke-width=".6"/>
  <path d="M0 -8.6 L0 6.6 M-6.6 -1 H6.6" stroke="#ffffff" stroke-width=".5" opacity=".7"/>
  <path d="M-3.6 -4.6 L-1.2 -7" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity=".95"/>
  <rect x="-12" y="-35" width="24" height="21" rx="3.4" fill="url(#$hd)" stroke="#6e624b" stroke-width="1.2"/>
  <path d="M-12 -21 H12 M2 -35 V-27" stroke="#7d7058" stroke-width=".7" opacity=".7"/>
  <rect x="-9" y="-28.6" width="18" height="5.4" rx="2.4" fill="#2b2418"/>
  <rect x="-6.6" y="-27.4" width="4.4" height="3" rx="1.2" fill="#bff7ff"/><rect x="2.2" y="-27.4" width="4.4" height="3" rx="1.2" fill="#bff7ff"/>
  <rect x="-6.6" y="-27.4" width="4.4" height="3" rx="1.2" fill="#7fd3ff" filter="url(#$b)" opacity=".9"/><rect x="2.2" y="-27.4" width="4.4" height="3" rx="1.2" fill="#7fd3ff" filter="url(#$b)" opacity=".9"/>
  ${SV.shine("M-10 -33 H8", 1.1, 0.85)}
  <path d="M-12.4 -35 Q-6 -39.6 0 -36.4 Q6 -40 12.4 -35.2 L12 -33 Q0 -35.4 -12 -33 Z" fill="#5fae3e" stroke="#2c6b3e" stroke-width=".7"/>
  <path d="M-8 -37 l-1 -4 M-4 -37.4 l.4 -4.6 M5 -37.6 l1.2 -4 M9 -36.4 l2.4 -3" stroke="#5fae3e" stroke-width="1.1" stroke-linecap="round"/>
  <g transform="translate(-2 -41)"><circle r="2.4" fill="#f07aa8"/><circle cx="-2" cy="-1" r="1.6" fill="#ff9fc4"/><circle cx="2" cy="-1" r="1.6" fill="#ff9fc4"/><circle r="1" fill="#ffd36e"/></g>
  ${crown}
  <path d="M-12 -30 C-18 -22 -7 -16 -15 -6 C-21 3 -9 8 -14 18" stroke="#2c6b3e" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M-12 -30 C-18 -22 -7 -16 -15 -6 C-21 3 -9 8 -14 18" stroke="#4cb06a" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M12 -18 C18 -10 9 -4 16 6" stroke="#2c6b3e" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M12 -18 C18 -10 9 -4 16 6" stroke="#4cb06a" stroke-width="1" fill="none" stroke-linecap="round"/>
  ${ruinLeaf(-16, -22, 200)}${ruinLeaf(-10, -15, -20, 0.9)}${ruinLeaf(-18, -2, 160)}${ruinLeaf(-11, 6, -30, 0.85)}${ruinLeaf(-14, 14, 190, 0.8)}
  ${ruinLeaf(16, -12, -20, 0.85)}${ruinLeaf(12, -4, 170, 0.8)}${ruinLeaf(16, 4, -10, 0.75)}`;
}
defSVG("golem/body", GOLEM_VB[0], () => golemBodySVG(0), { canvas: true });
defAwake("golem/body", GOLEM_VB.slice(1), (a, t) => golemBodySVG(t), { canvas: true });

// 腕 1 本 (原点 = 肩。下へ伸びる)。段が上がるほど拳が大きく、虹晶の羽根と光が付く
function golemArmSVG(t){
  const hand = t < 1 ? `<rect x="-7" y="14" width="14" height="14" rx="3.4" fill="url(#$a)" stroke="#6e624b" stroke-width="1.1"/>
      <path d="M-7 21 H7 M-2 14 V21 M3 21 V28" stroke="#7d7058" stroke-width=".6" opacity=".7"/>`
    : `<rect x="-10" y="13" width="20" height="19" rx="4.4" fill="url(#$a)" stroke="#6e624b" stroke-width="1.2"/>
      <path d="M-10 22 H10 M-3.4 13 V22 M3.4 22 V32" stroke="#7d7058" stroke-width=".7" opacity=".7"/>
      <circle cx="-6" cy="26.6" r="2" fill="#efe6cd" stroke="#6e624b" stroke-width=".7"/><circle cx="0" cy="27.4" r="2" fill="#efe6cd" stroke="#6e624b" stroke-width=".7"/><circle cx="6" cy="26.6" r="2" fill="#efe6cd" stroke="#6e624b" stroke-width=".7"/>
      ${SV.shine("M-8.4 15.4 H6", 1.1, 0.8)}`;
  const fin = t < 2 ? "" : `<path d="M-6 6 L-16 10.6 L-6 13 Z" fill="url(#$ir)" stroke="#6f93c0" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M6 6 L16 10.6 L6 13 Z" fill="url(#$ir)" stroke="#6f93c0" stroke-width=".7" stroke-linejoin="round"/>`;
  const lit = t < 3 ? "" : `<circle cy="22.6" r="11" fill="url(#$gw)"/>
    <path d="M0 18.4 L3.6 22.6 L0 26.8 L-3.6 22.6Z" fill="url(#$rb)" stroke="#ffffff" stroke-width=".6"/>`;
  return `<defs>
    ${ruinStone("a", -7, -6, 7, 28)}
    ${SV.rad("sh", -2, -2, 8, [[0, "#fbf6e8"], [0.6, "#d9ceb4"], [1, "#8a7d5e"]])}
    ${t >= 2 ? ruinIris("ir", -16, 6, -6, 13) : ""}
    ${t >= 3 ? ruinRainbow("rb", -3, -4, 3, 4) + SV.rad("gw", 0, 22.6, 11, [[0, "#ffffff", 0.75], [0.45, "#bfe6ff", 0.4], [1, "#b99aff", 0]]) : ""}
  </defs>
  <rect x="-5" y="2" width="10" height="13" rx="2.4" fill="url(#$a)" stroke="#6e624b" stroke-width="1"/>
  ${fin}
  ${hand}
  ${lit}
  <path d="M-5.4 8 Q0 10.6 5.4 8" stroke="#2c6b3e" stroke-width="2.2" fill="none"/>
  <path d="M-5.4 8 Q0 10.6 5.4 8" stroke="#4cb06a" stroke-width="1.1" fill="none"/>
  ${ruinLeaf(4.6, 8.6, 20, 0.7)}
  <circle r="6.6" fill="url(#$sh)" stroke="#6e624b" stroke-width="1.1"/>
  ${SV.shine("M-4 -2.6 A4.6 4.6 0 0 1 1 -5", 1, 0.85)}`;
}
defSVG("golem/arm", GOLEM_ARM_VB[0], () => golemArmSVG(0), { canvas: true });
defAwake("golem/arm", GOLEM_ARM_VB.slice(1), (a, t) => golemArmSVG(t), { canvas: true });

/* 虹晶のファンネル (進化 3): 古代石の小さな砲台に虹晶のレンズ。前 = 右・原点 = まんなか。
   args.lit = 撃った直後の光り方 (0〜1) */
defSVG("golem/funnel", [-16, -11, 32, 22], (a) => {
  const lit = Math.max(0, Math.min(1, (a && a.lit) || 0));
  return `<defs>
    ${ruinStone("s", -12, -8, 8, 8)}
    ${ruinRainbow("rb", -3, -4, 3, 4)}
    ${SV.rad("gl", 9, 0, 7, [[0, "#ffffff", 0.9], [0.4, "#bfe6ff", 0.55], [1, "#b99aff", 0]])}
  </defs>
  <circle cx="9" cy="0" r="${(6 + lit * 4).toFixed(1)}" fill="url(#$gl)"/>
  <path d="M-12 -4 L-3 -7.4 L7 -5 L7 5 L-3 7.4 L-12 4 Z" fill="url(#$s)" stroke="#6e624b" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M-3 -7.4 V7.4 M-12 0 H7" stroke="#7d7058" stroke-width=".7" opacity=".7"/>
  <path d="M-4 -7 L-9 -11 L-1 -7.6 Z" fill="#4cb06a" stroke="#2c6b3e" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M-4 7 L-9 11 L-1 7.6 Z" fill="#4cb06a" stroke="#2c6b3e" stroke-width=".7" stroke-linejoin="round"/>
  ${SV.shine("M-10.6 -3.6 L-3.4 -6", 1, 0.8)}
  <path d="M7 -4.6 L12.6 0 L7 4.6 Z" fill="url(#$rb)" stroke="#ffffff" stroke-width=".6" stroke-linejoin="round"/>
  <circle cx="9" cy="0" r="${(1.6 + lit * 1.6).toFixed(1)}" fill="#ffffff"/>`;
}, { canvas: true });

defSVG("golem/bag", [-14, -14, 28, 28], () => `<defs>${SV.rad("n", -3, -4, 14, [[0, "#3f8a56", 0.8], [1, "#163a24", 0.9]])}</defs>
  <circle r="10.5" fill="url(#$n)" stroke="#2c6b3e" stroke-width="1.2"/>
  <path d="M-9 -4 Q0 2 9 -4 M-10 2 Q0 8 10 2 M-6 -9 Q-3 0 -6 9 M6 -9 Q3 0 6 9 M0 -10.5 V10.5" stroke="#5cc27a" stroke-width=".9" fill="none" opacity=".9"/>
  <path d="M-3 -11.6 Q0 -14 3 -11.6" stroke="#4cb06a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  ${ruinLeaf(3, -11, -40, 0.8)}
  ${SV.shine("M-7 -5 A8 8 0 0 1 -2 -8.6", 1, 0.5)}`, { canvas: true });

// 門の石の環: 12 個の積み石 (いちばん上が要石)。原点 = 渦の真ん中
defSVG("gate/arch", [-58, -58, 116, 116], (a) => {
  const c = a.c || "#7df9ff", R0 = 33, R1 = GATE_RING_R, N = 12, gap = 0.045;
  const P = (r, t) => `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  let stones = "", gems = "";
  for (let k = 0; k < N; k++){
    const t0 = (k / N) * Math.PI * 2 - Math.PI / 2 - Math.PI / N + gap, t1 = t0 + Math.PI * 2 / N - gap * 2, key = k === 0, ro = key ? R1 + 4 : R1;
    stones += `<path d="M${P(R0, t0)} L${P(ro, t0 - (key ? 0.03 : 0))} A${ro} ${ro} 0 0 1 ${P(ro, t1 + (key ? 0.03 : 0))} L${P(R0, t1)} A${R0} ${R0} 0 0 0 ${P(R0, t0)}Z" fill="url(#$st)" stroke="#6e624b" stroke-width="1.1" stroke-linejoin="round"/>`;
    const tm = (t0 + t1) / 2;
    stones += `<path d="M${P(R0 + 4, tm)} L${P(R1 - 4, tm)}" stroke="#7d7058" stroke-width=".7" opacity=".55"/>`;
  }
  // 虹晶: 要石 (上) と 左右と下
  for (const [t, s] of [[-Math.PI / 2, 1.35], [0, 0.9], [Math.PI, 0.9], [Math.PI / 2, 0.9]]){
    const x = (R0 + R1) / 2 * Math.cos(t) + (t === -Math.PI / 2 ? 0 : 0), y = ((R0 + R1) / 2 + (t === -Math.PI / 2 ? 2 : 0)) * Math.sin(t);
    gems += `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s})"><circle r="7" fill="url(#$gl)"/><path d="M0 -6 L4.2 0 L0 6 L-4.2 0Z" fill="url(#$rb)" stroke="#ffffff" stroke-width=".7"/><path d="M-1.6 -2.6 L-.4 -4.2" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>`;
  }
  return `<defs>
    ${ruinStone("st", -48, -48, 40, 50)}
    ${ruinRainbow("rb", -5, -6, 5, 6)}
    ${SV.rad("gl", 0, 0, 7, [[0, "#ffffff", 0.9], [0.4, "#bfe6ff", 0.5], [1, "#b99aff", 0]])}
    ${SV.rad("hz", 0, 0, R1 + 10, [[0.6, "#a9d6ff", 0], [0.78, "#a9d6ff", 0.25], [1, "#b99aff", 0]])}
  </defs>
  <circle r="${R1 + 10}" fill="url(#$hz)"/>
  <circle r="${R0 - 1.5}" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 4" opacity=".75"/>
  ${stones}
  <path d="M${P(R1 + 1, -2.6)} A${R1 + 1} ${R1 + 1} 0 0 1 ${P(R1 + 1, -1.8)}" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".7"/>
  ${gems}
  <path d="M${P(R1 - 1, -2.5)} Q-36 -30 -40 -26" stroke="#5fae3e" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M-40 -26 C-48 -10 -42 4 -50 16" stroke="#2c6b3e" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M-40 -26 C-48 -10 -42 4 -50 16" stroke="#4cb06a" stroke-width="1" fill="none" stroke-linecap="round"/>
  <path d="M30 34 C36 40 32 48 38 54" stroke="#2c6b3e" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M30 34 C36 40 32 48 38 54" stroke="#4cb06a" stroke-width="1" fill="none" stroke-linecap="round"/>
  ${ruinLeaf(-45, -14, 200)}${ruinLeaf(-43, -2, -20, 0.9)}${ruinLeaf(-48, 8, 170, 0.85)}${ruinLeaf(-50, 16, 120, 0.75)}${ruinLeaf(34, 42, -30, 0.85)}${ruinLeaf(35, 50, 160, 0.75)}
  <g transform="translate(-30 -36)"><circle r="2.2" fill="#f07aa8"/><circle cx="-1.8" cy="-1" r="1.4" fill="#ff9fc4"/><circle cx="1.8" cy="-1" r="1.4" fill="#ff9fc4"/><circle r=".9" fill="#ffd36e"/></g>`;
}, { canvas: true });

// 門の中の虹色の渦 (原点 = 真ん中)。5 本の腕が外へ巻く
defSVG("gate/swirl", [-34, -34, 68, 68], () => {
  let arms = "";
  for (let k = 0; k < 5; k++){
    let d = "";
    for (let q = 0; q <= 14; q++){
      const r = 3 + q * 2, t = k / 5 * Math.PI * 2 + q * 0.2;
      d += (q ? " L" : "M") + (r * Math.cos(t)).toFixed(1) + " " + (r * Math.sin(t)).toFixed(1);
    }
    arms += `<path d="${d}" stroke="${RUIN_RAINBOW[k]}" stroke-width="${(3.4 - k * 0.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".8"/>`;
  }
  return `<defs>
    ${SV.rad("bg", 0, 0, 32, [[0, "#ffffff", 0.95], [0.25, "#d6f1ff", 0.75], [0.7, "#8a7cff", 0.35], [1, "#3a2c7a", 0]])}
    ${SV.blur("b", 1.4)}
  </defs>
  <circle r="32" fill="url(#$bg)"/>
  <g filter="url(#$b)">${arms}</g>
  ${arms}
  <circle r="4" fill="#ffffff"/>`;
}, { canvas: true });

// まだ建てていない門 (青写真の点線)
defSVG("gate/site", [-58, -58, 116, 116], `<g fill="none" stroke="#7df9ff" stroke-width="1.6" opacity=".55">
    <circle r="${GATE_RING_R}" stroke-dasharray="7 6"/>
    <circle r="33" stroke-dasharray="3 5"/>
    <path d="M0 -${GATE_RING_R + 6} V-${GATE_RING_R - 16} M-${GATE_RING_R + 6} 0 H-${GATE_RING_R - 16} M${GATE_RING_R + 6} 0 H${GATE_RING_R - 16} M0 ${GATE_RING_R + 6} V${GATE_RING_R - 16}" stroke-dasharray="2 3"/>
  </g>
  <path d="M0 -6 L4.2 0 L0 6 L-4.2 0Z" fill="none" stroke="#a9d6ff" stroke-width="1.4"/>`, { canvas: true });

/* ---------- UI アイコン (24x24。右パネルの「基地」の枠のタイル) ---------- */
// 右パネルのタイルのアイコン (進化の段で絵が変わる: golemIcon。data/ruins.js)
const golemUiSVG = t => `<defs>${ruinStone("s", 4, 3, 20, 22)}${ruinRainbow("r", 9, 10, 15, 16)}${t >= 3 ? SV.rad("a", 12, 12, 11, [[0.6, "#b99aff", 0], [0.86, "#a9d6ff", 0.4], [1, "#b99aff", 0]]) : ""}</defs>
  ${t >= 3 ? `<circle cx="12" cy="12" r="11" fill="url(#$a)"/><circle cx="12" cy="12" r="10.4" fill="none" stroke="#a9d6ff" stroke-width="1.1" opacity=".8"/>` : ""}
  ${t >= 2 ? `<path d="M6.6 14 C3.4 17 3.6 20 4.6 21.6 Q6.4 19.6 8 20.4 Q7.6 17.4 9.4 14.6 Z" fill="#2f7a45" stroke="#1d5530" stroke-width=".6"/>` : ""}
  <rect x="7.6" y="18" width="3.4" height="4" rx=".8" fill="#b9ab8b" stroke="#6e624b" stroke-width=".9"/><rect x="13" y="18" width="3.4" height="4" rx=".8" fill="#b9ab8b" stroke="#6e624b" stroke-width=".9"/>
  ${t >= 2 ? `<path d="M7.4 19.6 L3.6 21 L7.4 22.2 Z" fill="#a9d6ff" stroke="#6f93c0" stroke-width=".5"/><path d="M16.6 19.6 L20.4 21 L16.6 22.2 Z" fill="#a9d6ff" stroke="#6f93c0" stroke-width=".5"/>` : ""}
  <rect x="2" y="9.4" width="3.8" height="9" rx="1.6" fill="url(#$s)" stroke="#6e624b" stroke-width=".9"/><rect x="18.2" y="9.4" width="3.8" height="9" rx="1.6" fill="url(#$s)" stroke="#6e624b" stroke-width=".9"/>
  <path d="M5.6 9 H18.4 L17.4 19 H6.6Z" fill="url(#$s)" stroke="#6e624b" stroke-width="1" stroke-linejoin="round"/>
  ${t >= 1 ? `<path d="M5.6 9 L4.4 6.6 Q7.4 5.6 9 7.2 L9 9.4 Z" fill="url(#$s)" stroke="#6e624b" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M18.4 9 L19.6 6.6 Q16.6 5.6 15 7.2 L15 9.4 Z" fill="url(#$s)" stroke="#6e624b" stroke-width=".9" stroke-linejoin="round"/>` : ""}
  <path d="M12 10.6 L14.6 13.6 L12 16.6 L9.4 13.6Z" fill="url(#$r)" stroke="#fff" stroke-width=".5"/>
  <rect x="8" y="2.6" width="8" height="6.6" rx="1.4" fill="url(#$s)" stroke="#6e624b" stroke-width="1"/>
  <rect x="9.2" y="4.8" width="5.6" height="1.8" rx=".8" fill="#2b2418"/><path d="M10 5.7h1.4M12.6 5.7H14" stroke="#7fd3ff" stroke-width="1.1" stroke-linecap="round"/>
  ${t >= 3 ? `<path d="M9.4 2.6 L10.6 0.6 L12 2.2 L13.4 0.4 L14.6 2.6 Z" fill="url(#$r)" stroke="#fff" stroke-width=".4"/>` : ""}
  <path d="M7.6 3.2 C5 7 9 9.6 6.4 13" stroke="#4cb06a" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
defSVG("ui/golem", [0, 0, 24, 24], () => golemUiSVG(0), { dom: true });
defAwake("ui/golem", [[0, 0, 24, 24], [0, 0, 24, 24], [0, 0, 24, 24]], (a, t) => golemUiSVG(t), { dom: true });
OUT_COLORS.slice(0, 2).forEach((c, k) => defSVG("ui/gate" + k, [0, 0, 24, 24], `<defs>${ruinStone("s", 2, 2, 22, 22)}${SV.rad("w", 12, 12, 7, [[0, "#ffffff"], [0.45, "#a9d6ff"], [1, "#8a7cff", 0.4]])}</defs>
  <circle cx="12" cy="12" r="6.4" fill="url(#$w)"/>
  <path d="M12 7.4 Q16 9 15 12.6 M12 16.6 Q8 15 9 11.4" stroke="#b99aff" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="8.4" fill="none" stroke="url(#$s)" stroke-width="3.6"/>
  <circle cx="12" cy="12" r="10.2" fill="none" stroke="#6e624b" stroke-width=".8"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#6e624b" stroke-width=".8"/>
  <path d="M12 1.8 L13.6 3.8 L12 5.8 L10.4 3.8Z" fill="#a9d6ff" stroke="#fff" stroke-width=".5"/>
  <circle cx="${k ? 19.6 : 4.4}" cy="19.6" r="2.4" fill="${c}" stroke="#0b1a26" stroke-width=".8"/>`, { dom: true }));
