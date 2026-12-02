"use strict";
/* =========================================================
   svg/equip-nature.js - 地表の素材 (氷・珊瑚・雪・腐葉土・果実・泥) の装備の SVG アセット (ユーザーの指示で足した武器と強化)

   作りのきまりは svg/equip.js と同じ (原点 = スロットの取り付け点・+x が機首・光は左上から。args.anim = DOM 用の動き / args.lo = 下の翼用)
     フロストレイ (機首):        equip/ray_ice / fx/ice_flash (銃口) / fx/ice_flake (光線の中の雪の結晶) / fx/ice_hit (貫いた所) / fx/frost (凍ったブロックにかぶせる霜)
     コーラルブーメラン (両翼):  equip/boom_coral (左右。DOM) / boom_coral_one (一覧) / boom_mount (金具) / coral_rang (ブーメラン。飛ぶものも同じ)
     スノーボール (両翼):        equip/gun_snow (左右。DOM) / gun_snow_one / fx/snow_ball (雪玉) / fx/snow_flash / fx/snow_burst (砕けた所)
     ワームボット (随伴):        equip/bot_worm (DOM) / worm_head / worm_seg / worm_saddle (帯) / worm_tail
     フルーツボム (背中):        equip/bomb_fruit / fruit_ball / fruit_seed / fx/fruit_burst / fx/seed_burst
     耐圧コート (機体):          ship/coat (args.k = 装甲板の段 1〜3)
   ========================================================= */

const nf = v => (+v).toFixed(2);
// 角度 a (度)・半径 r の点
const npt = (a, r, x, y) => `${nf((x || 0) + Math.cos(a * Math.PI / 180) * r)} ${nf((y || 0) + Math.sin(a * Math.PI / 180) * r)}`;
// 雪の結晶 (6 本の枝と小枝)。r = 大きさ
function natFlake(r, w, col, op){
  let d = "";
  for (let k = 0; k < 6; k++){
    const a = k * 60;
    d += `M0 0L${npt(a, r)}`;
    for (const [q, l] of [[0.45, 0.3], [0.72, 0.22]]){
      const x = Math.cos(a * Math.PI / 180) * r * q, y = Math.sin(a * Math.PI / 180) * r * q;
      d += `M${nf(x)} ${nf(y)}L${npt(a + 55, r * l, x, y)}M${nf(x)} ${nf(y)}L${npt(a - 55, r * l, x, y)}`;
    }
  }
  return `<path d="${d}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none" opacity="${op}"/>`;
}
// きらめき (4 方向の細い星)
const natGlint = (x, y, r, op) => `<path d="M${nf(x)} ${nf(y - r)}Q${nf(x + r * 0.12)} ${nf(y - r * 0.12)} ${nf(x + r)} ${nf(y)}Q${nf(x + r * 0.12)} ${nf(y + r * 0.12)} ${nf(x)} ${nf(y + r)}Q${nf(x - r * 0.12)} ${nf(y + r * 0.12)} ${nf(x - r)} ${nf(y)}Q${nf(x - r * 0.12)} ${nf(y - r * 0.12)} ${nf(x)} ${nf(y - r)}Z" fill="#ffffff" opacity="${op || 0.95}"/>`;
// 極座標の点 [角度 (度), 半径] の並びを、なめらかに閉じた形にする (点と点のまんなかを通る 2 次曲線)
function natBlob(p){
  const xy = p.map(([a, r]) => [Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r]), n = xy.length, mid = k => { const A = xy[k % n], B = xy[(k + 1) % n]; return `${nf((A[0] + B[0]) / 2)} ${nf((A[1] + B[1]) / 2)}`; };
  return `M${mid(n - 1)}` + xy.map((q, k) => `Q${nf(q[0])} ${nf(q[1])} ${mid(k)}`).join("") + "Z";
}
// 機首のハブ (ほかのメインウェポンと同じ形)
const natHub = () => `<rect x="-0.6" y="-5.4" width="4.2" height="10.8" rx="1" fill="url(#$hb)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="-3.7" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="3.7" r=".5" fill="#e8eef4"/>`;

/* ---------- フロストレイ (メインウェポン。氷) ----------
   ハブ → 霜のついた冷却の輪 → 3 本の爪が、切り子の大きな氷の結晶を抱える。結晶の芯が青く光り、まわりに雪の結晶が浮かぶ。
   光線は結晶の先 (x = RAY_ICE_TIP) から出る */
const RAY_ICE_TIP = 20.4;
defSVG("equip/ray_ice", [-1, -6, 23, 12], (args) => {
  const pulse = args.anim ? `<animate attributeName="opacity" values=".55;1;.55" dur="1.8s" repeatCount="indefinite"/>` : "";
  const spin = args.anim ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="9s" repeatCount="indefinite"/>` : "";
  const claw = `M3.2 -4.6C6 -6 10.4 -5.6 13.2 -3.7L12.4 -2.9C9.8 -4.2 6.6 -4.3 3.8 -3.1Z`;
  return `<defs>
    ${SV.lin("hb", 0, -5.4, 0, 5.4, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]])}
    ${SV.lin("cw", 0, -5.6, 0, 5.6, [[0, "#f4f8fb"], [0.35, "#a9bccb"], [0.7, "#4d5f70"], [1, "#1d2731"]])}
    ${SV.lin("rg", 0, -4.9, 0, 4.9, [[0, "#ffffff"], [0.4, "#a8e2f6"], [1, "#1f5f86"]])}
    ${SV.lin("f1", 4, -4, 12, 0, [[0, "#ffffff"], [0.5, "#d4f5ff"], [1, "#7fd0f0"]])}
    ${SV.lin("f2", 8, -4, 16, 1, [[0, "#f2fcff"], [0.6, "#8fdcf8"], [1, "#4aa9d8"]])}
    ${SV.lin("f3", 5, 0, 12, 4.4, [[0, "#86d4f2"], [0.6, "#3a94c6"], [1, "#1c5a8c"]])}
    ${SV.lin("f4", 10, 0, 18, 3.4, [[0, "#5cb8e0"], [1, "#154f80"]])}
    ${SV.rad("co", 10.6, 0, 5.4, [[0, "#ffffff"], [0.3, "#c8f6ff", 0.9], [0.7, "#5fd4ff", 0.35], [1, "#5fd4ff", 0]])}
    ${SV.rad("au", 11.5, 0, 9.5, [[0.35, "#8fe6ff", 0.4], [1, "#8fe6ff", 0]])}
  </defs>
  <ellipse cx="11.6" cy="0" rx="9.4" ry="5.9" fill="url(#$au)">${pulse}</ellipse>
  ${natHub()}
  <rect x="3.2" y="-4.9" width="1.9" height="9.8" rx=".7" fill="url(#$rg)" stroke="#0f3a58" stroke-width=".25"/>
  <path d="M3.4 -3.6l1.5 .9M3.4 -1.2l1.5 .9M3.4 1.2l1.5 .9M3.4 3.4l1.5 .7" stroke="#ffffff" stroke-width=".3" opacity=".75"/>
  <path d="M5 0L7.6 -3.7L14.4 -2.7L${RAY_ICE_TIP} 0L14.4 2.7L7.6 3.7Z" fill="#2f86b8"/>
  <path d="M5 0L7.6 -3.7L10.4 -1.1L9.2 .5Z" fill="url(#$f1)"/>
  <path d="M7.6 -3.7L14.4 -2.7L15.2 -.7L10.4 -1.1Z" fill="url(#$f2)"/>
  <path d="M14.4 -2.7L${RAY_ICE_TIP} 0L15.2 -.7Z" fill="#e6fbff"/>
  <path d="M5 0L9.2 .5L10 2.2L7.6 3.7Z" fill="url(#$f3)"/>
  <path d="M7.6 3.7L10 2.2L15.4 1.2L14.4 2.7Z" fill="url(#$f4)"/>
  <path d="M15.4 1.2L${RAY_ICE_TIP} 0L14.4 2.7Z" fill="#2a78ae"/>
  <path d="M10.4 -1.1L15.2 -.7L${RAY_ICE_TIP} 0L15.4 1.2L10 2.2L9.2 .5Z" fill="#9fe4fb"/>
  <path d="M10.4 -1.1L15.2 -.7L${RAY_ICE_TIP} 0L12 .3Z" fill="#ffffff" opacity=".75"/>
  <ellipse cx="10.6" cy="0" rx="5" ry="3" fill="url(#$co)">${pulse}</ellipse>
  <path d="M5 0L7.6 -3.7L14.4 -2.7L${RAY_ICE_TIP} 0L14.4 2.7L7.6 3.7Z" fill="none" stroke="#f0fcff" stroke-width=".4" stroke-linejoin="round"/>
  <path d="M7.6 -3.7L10.4 -1.1M14.4 -2.7L15.2 -.7M7.6 3.7L10 2.2M14.4 2.7L15.4 1.2" stroke="#ffffff" stroke-width=".22" opacity=".8"/>
  <g transform="translate(10.6 0)"><g>${spin}${natFlake(1.9, 0.26, "#ffffff", 0.9)}</g></g>
  <g fill="url(#$cw)" stroke="#16202a" stroke-width=".3" stroke-linejoin="round"><path d="${claw}"/><path d="${svgMirrorY(claw)}"/></g>
  <path d="M4.4 -4.6C6.8 -5.4 10 -5.1 12 -3.9" stroke="#ffffff" stroke-width=".35" stroke-linecap="round" fill="none" opacity=".85"/>
  <circle cx="5.6" cy="-4.3" r=".45" fill="#ffc83d"/><circle cx="5.6" cy="4.3" r=".45" fill="#ffc83d"/>
  <path d="M12.6 -3.2l.4 1.3l.5 -1zM6.4 3.9l.2 1.3l.7 -1zM9.2 4.3l.3 1l.5 -.9z" fill="#dff7ff"/>
  ${natGlint(8.4, -2.4, 1.3)}${natGlint(18.4, -0.2, 1)}${natGlint(13.6, 1.7, 0.7, 0.8)}`;
}, { canvas: true, dom: true });
defSVG("fx/ice_flash", [-6, -6, 12, 12], () => `<defs>${SV.rad("f", 0, 0, 6, [[0, "#ffffff"], [0.3, "#d0f6ff", 0.9], [1, "#5fd4ff", 0]])}</defs><circle r="6" fill="url(#$f)"/>${natGlint(0, 0, 5.4, 0.9)}`, { canvas: true });
defSVG("fx/ice_flake", [-5, -5, 10, 10], () => `<defs>${SV.rad("g", 0, 0, 5, [[0, "#ffffff", 0.7], [0.5, "#9fe8ff", 0.25], [1, "#9fe8ff", 0]])}</defs><circle r="5" fill="url(#$g)"/>${natFlake(4.1, 0.55, "#ffffff", 1)}<circle r=".7" fill="#ffffff"/>`, { canvas: true });
// 光線が貫いた所: 氷のかけらが放射状に割れる
defSVG("fx/ice_hit", [-12, -12, 24, 24], () => {
  let s = "", t = "";
  for (let k = 0; k < 10; k++){
    const a = k * 36 + (k % 3) * 7, r = 7.5 + (k % 3) * 1.8;
    s += `M${npt(a - 9, 2.4)}L${npt(a, r)}L${npt(a + 9, 2.4)}Z`;
    t += `M${npt(a, 2.6)}L${npt(a, r)}`;
  }
  return `<defs>${SV.rad("g", 0, 0, 11, [[0, "#ffffff", 0.95], [0.35, "#b8f0ff", 0.6], [1, "#5fd4ff", 0]])}${SV.rad("s", 0, 0, 10, [[0, "#ffffff"], [0.5, "#bdeeff"], [1, "#4fb4e0", 0.7]])}</defs>
  <circle r="11" fill="url(#$g)"/><path d="${s}" fill="url(#$s)" stroke="#2f86b8" stroke-width=".25" stroke-linejoin="round"/>
  <path d="${t}" stroke="#ffffff" stroke-width=".3" opacity=".8"/><circle r="2.2" fill="#ffffff"/>`;
}, { canvas: true });
// 凍ったブロックにかぶせる霜 (24x24 = ブロック 1 つ): 角からのびる氷の針と、まんなかの雪の結晶
defSVG("fx/frost", [0, 0, 24, 24], () => {
  let n = "";
  const corner = (x, y, sx, sy) => { for (const [a, b, c, d] of [[0, 0, 9, 2.2], [0, 0, 2.4, 8], [0, 0, 6.6, 6.2], [5, 0, 6.6, 3], [0, 4.4, 3, 6.4]]) n += `M${x + a * sx} ${y + b * sy}L${nf(x + (c - 0.6) * sx)} ${nf(y + (d + 0.6) * sy)}L${x + c * sx} ${y + d * sy}L${nf(x + (a + 1.5) * sx)} ${nf(y + b * sy)}Z`; };
  corner(0, 0, 1, 1); corner(24, 0, -1, 1); corner(0, 24, 1, -1); corner(24, 24, -1, -1);
  return `<defs>${SV.lin("i", 0, 0, 24, 24, [[0, "#f4fdff", 0.75], [0.45, "#9fe0f8", 0.42], [1, "#3f9ccc", 0.6]])}${SV.lin("n", 0, 0, 24, 24, [[0, "#ffffff", 0.95], [1, "#bdeaff", 0.8]])}</defs>
  <rect width="24" height="24" fill="url(#$i)"/>
  <path d="${n}" fill="url(#$n)"/>
  <path d="M3 13L9 7M5 16L15 6M16 20L21 15" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" opacity=".55"/>
  <g transform="translate(12 12) rotate(14)">${natFlake(6, 0.75, "#ffffff", 0.9)}</g>
  <path d="M.6 23.4V.6H23.4" stroke="#ffffff" stroke-width="1" fill="none" opacity=".7"/>`;
}, { canvas: true });

/* ---------- コーラルブーメラン (サブウェポン。珊瑚) ----------
   「く」の字に組んだ珊瑚の枝。枝先は丸い小枝に分かれ、ポリプの白い点と、根元の真珠・金の留め輪。原点 = 回る中心。光は左上。
   翼には受け台 (equip/boom_mount) が付き、投げている間は台だけになる */
const RANG_ROOT_Y = BLADE_ROOT_Y, RANG_X = 6.4;   // 付け根 (ほかの翼の武器と同じ) と、台に載るブーメランの位置
const RANG_BODY = "M-3.4 0C-3 -1.7 -1.4 -2.4 .2 -3.5C2 -4.8 3 -6.6 3.9 -8.2C4.6 -9.3 6.3 -8.7 5.9 -7.3C5.3 -5.2 4 -3.3 2.4 -1.5C1.6 -.6 1.6 .6 2.4 1.5C4 3.3 5.3 5.2 5.9 7.3C6.3 8.7 4.6 9.3 3.9 8.2C3 6.6 2 4.8 .2 3.5C-1.4 2.4 -3 1.7 -3.4 0Z";
const RANG_TWIGS = "M4.6 -6.4Q6.6 -6.4 7.4 -7.9M3.4 -4.6Q5.4 -4.2 6.9 -5M1.6 -4.5Q1.4 -6 .4 -6.9M2.9 -6.5Q2.2 -7.8 1.9 -8.8M4.6 6.4Q6.6 6.4 7.4 7.9M3.4 4.6Q5.4 4.2 6.9 5M1.6 4.5Q1.4 6 .4 6.9M2.9 6.5Q2.2 7.8 1.9 8.8M-1.6 -2.2Q-2.4 -3.4 -3.6 -3.7M-1.6 2.2Q-2.4 3.4 -3.6 3.7";
function coralRang(t){
  const tips = [[7.4, -7.9], [6.9, -5], [0.4, -6.9], [1.9, -8.8], [7.4, 7.9], [6.9, 5], [0.4, 6.9], [1.9, 8.8], [-3.6, -3.7], [-3.6, 3.7]];
  const polyp = [[-1.6, -0.6], [0.4, -2.2], [1.8, -3.3], [3, -4.9], [4.3, -6.7], [0.3, 1.9], [1.7, 3.2], [3.2, 5], [4.5, 7.1], [-0.4, 0.8]];
  return `<defs>
    ${SV.lin(t + "c", -2, -9, 4, 9, [[0, "#ffe0d2"], [0.3, "#ff9d90"], [0.62, "#f0606a"], [1, "#a8283e"]])}
    ${SV.rad(t + "p", -0.6, -0.6, 1.7, [[0, "#ffffff"], [0.45, "#fff0f4"], [0.8, "#e0c4da"], [1, "#9a7fa6"]])}
    ${SV.lin(t + "g", 0, -2.2, 0, 2.2, [[0, "#fff0b8"], [0.5, "#e0a63a"], [1, "#7a4c0a"]])}
  </defs>
  <path d="${RANG_TWIGS}" stroke="#6e1526" stroke-width="2" stroke-linecap="round" fill="none"/>
  <path d="${RANG_BODY}" fill="#6e1526" stroke="#6e1526" stroke-width="1" stroke-linejoin="round"/>
  <path d="${RANG_TWIGS}" stroke="#f57a7a" stroke-width="1.25" stroke-linecap="round" fill="none"/>
  <path d="${RANG_TWIGS}" stroke="#ffc2b4" stroke-width=".4" stroke-linecap="round" fill="none" opacity=".8" transform="translate(-.2 -.25)"/>
  <path d="${RANG_BODY}" fill="url(#$${t}c)"/>
  <path d="M-2.4 -.7C-1.8 -1.5 -.8 -2 .5 -2.9C2.3 -4.2 3.4 -6 4.3 -7.7" stroke="#fff2ea" stroke-width=".6" stroke-linecap="round" fill="none" opacity=".85"/>
  <path d="M1.2 1.5C2.8 3.1 4 5 4.9 7.4" stroke="#8a1c30" stroke-width=".5" stroke-linecap="round" fill="none" opacity=".45"/>
  <g fill="#fff4ee">${tips.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".62"/>`).join("")}</g>
  <g fill="#fff4ee" opacity=".9">${polyp.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k % 2 ? 0.34 : 0.26}"/>`).join("")}</g>
  <path d="M-3 -1.5Q-1.4 -.9 -1.2 0Q-1.4 .9 -3 1.5" stroke="url(#$${t}g)" stroke-width=".9" fill="none" stroke-linecap="round"/>
  <circle cx="-.1" cy="0" r="1.35" fill="url(#$${t}p)" stroke="#6e1526" stroke-width=".3"/>
  <circle cx="-.5" cy="-.45" r=".38" fill="#ffffff"/>`;
}
// 翼の受け台: 金具と、ブーメランの内側を支える 2 本の爪 (原点 = 付け根)
function boomMount(t, lo){
  return `<defs>${SV.lin(t + "m", 0, -1.6, 0, 1.6, lo ? [[0, "#1c252e"], [0.5, "#566676"], [1, "#d4dee8"]] : [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}</defs>
  <path d="M1.4 0H${RANG_X - 1}" stroke="#1c252e" stroke-width="1.9" stroke-linecap="round"/>
  <path d="M1.4 0H${RANG_X - 1}" stroke="#8fa0b0" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M1.6 ${lo ? 0.25 : -0.25}H${RANG_X - 1.2}" stroke="#f0f5f9" stroke-width=".3" stroke-linecap="round"/>
  <path d="M${RANG_X - 2.4} 0L${RANG_X - 0.4} -2.6M${RANG_X - 2.4} 0L${RANG_X - 0.4} 2.6" stroke="#1c252e" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M${RANG_X - 2.4} 0L${RANG_X - 0.4} -2.6M${RANG_X - 2.4} 0L${RANG_X - 0.4} 2.6" stroke="#b7c5d2" stroke-width=".65" stroke-linecap="round"/>
  <rect x="-1.5" y="-1.6" width="3.8" height="3.2" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <rect x="1.7" y="-1.3" width=".7" height="2.6" fill="#ffc83d"/><circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
const boomOne = (t, lo, anim) => `${boomMount(t + "k", lo)}<g transform="translate(${RANG_X} 0)"><g>${anim ? `<animateTransform attributeName="transform" type="rotate" values="0;-10;0;8;0" dur="3.2s" repeatCount="indefinite"/>` : ""}${coralRang(t)}</g></g>`;
defSVG("equip/boom_coral_one", [-2, -10, 17, 20], (args) => boomOne("o", !!args.lo, args.anim), { canvas: true, dom: true });
defSVG("equip/coral_rang", [-5, -10, 13.6, 20], () => coralRang("r"), { canvas: true, dom: true });
defSVG("equip/boom_mount", [-2, -3.4, 9, 6.8], (args) => boomMount("m", !!args.lo), { canvas: true });
defSVG("equip/boom_coral", [-2, -26, 17, 52], (args) =>
  `<g transform="translate(0 ${-RANG_ROOT_Y}) scale(.82)">${boomOne("u", false, args.anim)}</g><g transform="translate(0 ${RANG_ROOT_Y}) scale(.82 -.82)">${boomOne("l", true, args.anim)}</g>`, { dom: true });

/* ---------- スノーボール (サブウェポン。雪) ----------
   太く短い発射筒 (口に霜と氷柱) の上に、雪を詰めたガラスのドーム (スノードーム)。1本の座標は サンドガンと同じ (原点 = 付け根)。
   雪玉は、丸めた跡のある雪のかたまり (転がると回る) */
const GUN_SNOW_ROOT_Y = BLADE_ROOT_Y, GUN_SNOW_TIP = 14.6;
function gunSnowOne(t, lo, anim){
  const fall = anim ? `<animateTransform attributeName="transform" type="translate" values="0 -2.6;0 2.6" dur="2.6s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin(t + "b", 0, -2, 0, 2, lo ? [[0, "#26323e"], [0.4, "#7688a0"], [0.75, "#dfe9f5"], [1, "#ffffff"]] : [[0, "#ffffff"], [0.3, "#dfe9f5"], [0.7, "#7688a0"], [1, "#26323e"]])}
    ${SV.lin(t + "m", 0, -1.6, 0, 1.6, lo ? [[0, "#1c252e"], [0.5, "#566676"], [1, "#d4dee8"]] : [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}
    ${SV.rad(t + "g", 4.2, lo ? -2.2 : -4.4, 4.2, [[0, "#ffffff", 0.35], [0.6, "#8fc4f0", 0.28], [1, "#2c5f96", 0.75]])}
    ${SV.lin(t + "s", 0, -4.4, 0, -1, [[0, "#ffffff"], [1, "#b9cfea"]])}
    <clipPath id="$${t}d"><circle cx="5" cy="-3.2" r="3"/></clipPath>
  </defs>
  <rect x="2.2" y="-1.75" width="11" height="3.5" rx="1" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>
  <rect x="8.6" y="-1.9" width=".9" height="3.8" fill="#ffc83d"/><path d="M8.6 -1l.9 -.7M8.6 .6l.9 -.7M8.6 2l.9 -.7" stroke="#2c1d05" stroke-width=".28"/>
  <path d="M11.8 -2.4Q13.2 -2.9 14.6 -2.3V2.3Q13.2 2.9 11.8 2.4Z" fill="#eef6ff" stroke="#5b7798" stroke-width=".3"/>
  <path d="M12 2.4l.3 1.3l.5 -1.2l.4 1.7l.5 -1.8l.4 .9l.4 -1.1z" fill="#c6ebff" stroke="#6fb0d8" stroke-width=".15"/>
  <ellipse cx="${GUN_SNOW_TIP}" cy="0" rx=".5" ry="1.55" fill="#142a44"/>
  <path d="M12.2 ${lo ? 1.9 : -1.9}H14.2" stroke="#ffffff" stroke-width=".4" stroke-linecap="round"/>
  <path d="M2.6 -1.6H7.6L7 -.4H3.2Z" fill="#44566a" stroke="#1c252e" stroke-width=".3"/>
  <circle cx="5" cy="-3.2" r="3" fill="url(#$${t}g)"/>
  <g clip-path="url(#$${t}d)">
    <path d="M1.6 -2.1Q3.2 -3.3 4.6 -2.6Q6 -3.6 8.6 -2.2V.4H1.6Z" fill="url(#$${t}s)"/>
    <g fill="#ffffff">${fall}<circle cx="3.4" cy="-4.4" r=".32"/><circle cx="5.2" cy="-5.2" r=".26"/><circle cx="6.6" cy="-4" r=".34"/><circle cx="4.6" cy="-3.6" r=".22"/><circle cx="6" cy="-2.6" r=".24"/></g>
  </g>
  <circle cx="5" cy="-3.2" r="3" fill="none" stroke="#e8f5ff" stroke-width=".4"/>
  <path d="M3 -4.6Q3.8 -5.7 5.1 -5.8" stroke="#ffffff" stroke-width=".55" stroke-linecap="round" fill="none" opacity="${lo ? 0.5 : 0.9}"/>
  <path d="M3 ${lo ? 1.1 : -1.1}H8" stroke="#ffffff" stroke-width=".3" stroke-linecap="round" opacity=".6"/>
  <rect x="-1.5" y="-1.5" width="4" height="3" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
defSVG("equip/gun_snow_one", [-2, -6.8, 17.6, 11.2], (args) => gunSnowOne("s", !!args.lo, args.anim), { canvas: true, dom: true });
defSVG("equip/gun_snow", [-2, -22, 17.6, 44], (args) =>
  `<g transform="translate(0 ${-GUN_SNOW_ROOT_Y})">${gunSnowOne("u", false, args.anim)}</g><g transform="translate(0 ${GUN_SNOW_ROOT_Y}) scale(1 -1)">${gunSnowOne("l", true, args.anim)}</g>`, { dom: true });
// 雪玉 (半径 10。描くときに大きさを合わせる)。転がって回るので、影は縁にぐるりと (向きの付かない陰)
defSVG("fx/snow_ball", [-11.5, -11.5, 23, 23], () => {
  const blob = natBlob(Array.from({ length: 20 }, (_, k) => [k * 18, 9.9 + Math.sin(k * 2.7) * 0.5 + (k % 2) * 0.4]));
  const lumps = [[-4.6, -3.2, 2.1], [3.6, -4.6, 1.7], [4.8, 2.6, 2.3], [-2.2, 4.8, 1.9], [-0.4, -0.6, 2.6], [-6.4, 2.4, 1.3]];
  return `<defs>${SV.rad("b", 0, 0, 10.4, [[0, "#ffffff"], [0.55, "#f2f8ff"], [0.82, "#cfe0f4"], [1, "#8fabd0"]])}${SV.radBox("l", [[0, "#ffffff"], [0.6, "#ffffff", 0.7], [1, "#ffffff", 0]])}</defs>
  <path d="${blob}" fill="url(#$b)" stroke="#6a89b4" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M-8 -2.6Q-3 -7 3.2 -6.4Q8 -5.6 7.6 -.6Q7 4.4 2 5.2Q-3 5.8 -4.2 2Q-4.8 -1.4 -1.2 -2.2Q2.6 -2.6 2.8 .4" stroke="#a9c2e2" stroke-width="1" stroke-linecap="round" fill="none" opacity=".75"/>
  <path d="M-8 -3.2Q-3 -7.6 3.2 -7Q8.4 -6.2 8 -1" stroke="#ffffff" stroke-width=".7" stroke-linecap="round" fill="none" opacity=".9"/>
  ${lumps.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#$l)"/>`).join("")}
  <g fill="#8fabd0" opacity=".55"><circle cx="-5.4" cy="5" r=".5"/><circle cx="6" cy="-2.4" r=".45"/><circle cx="-2" cy="-5.2" r=".4"/><circle cx="2.6" cy="7" r=".45"/></g>
  <path d="M5.2 5.6l1.7 1.2M-7 -.6l-1.4 .7" stroke="#7a5a3a" stroke-width=".55" stroke-linecap="round"/>
  <path d="M-3.4 6.4q1.3 -.7 2.1 .3q-1.2 .8 -2.1 -.3z" fill="#5fae3e" stroke="#2c5a24" stroke-width=".25"/>
  ${natGlint(-4.2, -4.4, 1.6)}${natGlint(4.2, 3, 1.1, 0.85)}${natGlint(1.4, -7.4, 0.9, 0.85)}`;
}, { canvas: true, dom: true });
defSVG("fx/snow_flash", [-5, -5, 10, 10], () => `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.4, "#e4f1ff", 0.8], [1, "#b9d4f4", 0]])}</defs><circle r="5" fill="url(#$f)"/>`, { canvas: true });
// 雪玉が砕けた: 雪煙と、飛び散る雪のかけらと結晶 (半径 16)
defSVG("fx/snow_burst", [-20, -20, 40, 40], () => {
  let puff = "", bits = "", fl = "";
  for (let k = 0; k < 11; k++) puff += `<circle cx="${nf(Math.cos(k * 0.571) * (9 + (k % 2) * 2))}" cy="${nf(Math.sin(k * 0.571) * (9 + (k % 2) * 2))}" r="${nf(4.6 + (k % 3) * 0.9)}"/>`;
  for (let k = 0; k < 14; k++){ const a = k * 25.7 + (k % 2) * 9, r = 14 + (k % 4) * 1.4; bits += `<path d="M${npt(a, r)}L${npt(a + 5, r + 1.8)}L${npt(a + 9, r - 0.2)}L${npt(a + 4, r - 1.4)}Z"/>`; }
  for (let k = 0; k < 4; k++) fl += `<g transform="translate(${npt(k * 90 + 40, 12.6)}) rotate(${k * 23})">${natFlake(2.6, 0.45, "#ffffff", 0.95)}</g>`;
  return `<defs>${SV.rad("p", 0, 0, 17, [[0, "#ffffff"], [0.55, "#f0f7ff", 0.9], [1, "#b9d0ee", 0.35]])}</defs>
  <circle r="17" fill="none" stroke="#ffffff" stroke-width="1" opacity=".5"/>
  <g fill="url(#$p)">${puff}<circle r="9"/></g><g fill="#f4f9ff" stroke="#8fabd0" stroke-width=".3">${bits}</g>${fl}
  <circle r="4.6" fill="#ffffff" opacity=".9"/>`;
}, { canvas: true });

/* ---------- ワームボット (ボット。腐葉土) ----------
   つやのある赤茶の節が連なる機械のミミズ。頭にヘッドランプつきのヘルメットとシアンの目、口に 3 本の歯。体のなかほどに明るい帯 (環帯)、節の継ぎ目に金の輪。
   キャンバスでは頭・節・帯・しっぽを別に焼き、体の並びに沿って置く (どれも +x が進む向き) */
const wormSkin = (t, r) => SV.lin(t, 0, -r, 0, r, [[0, "#ffd9c4"], [0.25, "#e8957a"], [0.6, "#b0533f"], [1, "#4e1d16"]]);
const wormBelt = (t, r) => SV.lin(t, 0, -r, 0, r, [[0, "#fff2e0"], [0.3, "#ffc4a0"], [0.65, "#e0845e"], [1, "#7a3420"]]);
function wormSeg(t, r, belt){
  return `<defs>${(belt ? wormBelt : wormSkin)(t + "s", r)}${SV.lin(t + "g", 0, -r, 0, r, [[0, "#fff2b8"], [0.45, "#d99a2b"], [1, "#5e3608"]])}</defs>
  <ellipse rx="${nf(r * 1.12)}" ry="${r}" fill="url(#$${t}s)" stroke="#3a120c" stroke-width="${nf(r * 0.11)}"/>
  <path d="M${nf(-r * 0.62)} ${nf(-r * 0.8)}Q${nf(-r * 0.95)} 0 ${nf(-r * 0.62)} ${nf(r * 0.8)}" stroke="url(#$${t}g)" stroke-width="${nf(r * 0.24)}" fill="none" stroke-linecap="round"/>
  <path d="M${nf(r * 0.25)} ${nf(-r * 0.86)}Q${nf(r * 0.02)} 0 ${nf(r * 0.25)} ${nf(r * 0.86)}" stroke="#3a120c" stroke-width="${nf(r * 0.1)}" fill="none" opacity=".45"/>
  <path d="M${nf(-r * 0.35)} ${nf(-r * 0.62)}Q${nf(r * 0.15)} ${nf(-r * 0.86)} ${nf(r * 0.62)} ${nf(-r * 0.52)}" stroke="#ffffff" stroke-width="${nf(r * 0.16)}" stroke-linecap="round" fill="none" opacity=".75"/>
  <g stroke="#7a3420" stroke-width="${nf(r * 0.1)}" stroke-linecap="round"><path d="M${nf(r * 0.05)} ${nf(-r)}L${nf(-r * 0.15)} ${nf(-r * 1.28)}M${nf(r * 0.05)} ${nf(r)}L${nf(-r * 0.15)} ${nf(r * 1.28)}"/></g>`;
}
function wormHead(t){
  return `<defs>${wormSkin(t + "s", 4)}
    ${SV.lin(t + "h", 0, -4.4, 0, 1, [[0, "#fff3b0"], [0.45, "#ffc83d"], [1, "#a86a08"]])}
    ${SV.lin(t + "t", 0, -1.6, 0, 1.6, [[0, "#ffffff"], [0.5, "#b7c5d2"], [1, "#4a5a68"]])}
    ${SV.rad(t + "e", 2.4, 0.2, 1.4, [[0, "#f2ffff"], [0.45, SHIP_CYAN], [1, "#0a4a66"]])}
    ${SV.rad(t + "l", 4, -3.7, 3.4, [[0, "#fffbe0", 0.95], [0.4, "#ffe98a", 0.5], [1, "#ffe98a", 0]])}</defs>
  <g fill="url(#$${t}t)" stroke="#2a3540" stroke-width=".25" stroke-linejoin="round"><path d="M4 -1.9L6.6 -1.1L4.3 -.4Z"/><path d="M4.3 -.35L7.2 .5L4.3 1.2Z"/><path d="M4.2 1.2L6.3 2.1L3.6 2.6Z"/></g>
  <path d="M-4 0C-4 -2.7 -1.8 -4 .6 -4C3.4 -4 5.1 -2 5 .3C4.9 2.7 3 4 .6 4C-1.8 4 -4 2.7 -4 0Z" fill="url(#$${t}s)" stroke="#3a120c" stroke-width=".45"/>
  <path d="M-2.6 2.6Q.4 3.9 3.4 2.3" stroke="#3a120c" stroke-width=".35" fill="none" opacity=".5"/>
  <rect x="-.2" y="-1.1" width="4.9" height="2.5" rx="1.25" fill="#0b1a26" stroke="#3a5a74" stroke-width=".3"/>
  <ellipse cx="2.4" cy=".2" rx="1.2" ry=".85" fill="url(#$${t}e)"/><circle cx="2" cy="-.1" r=".3" fill="#ffffff"/>
  <path d="M-3.6 -1.3C-3.2 -4 -.9 -5.2 1.2 -5C3.2 -4.8 4.3 -3.5 4.5 -2Q.6 -2.5 -3.6 -1.3Z" fill="url(#$${t}h)" stroke="#5e3608" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M-2.6 -2.5Q-1.4 -4.2 .6 -4.4" stroke="#ffffff" stroke-width=".5" stroke-linecap="round" fill="none" opacity=".85"/>
  <path d="M-3.9 -1.2Q.6 -2.4 5 -1.9" stroke="#7a4a06" stroke-width=".5" fill="none"/>
  <circle cx="4" cy="-3.7" r="3.2" fill="url(#$${t}l)"/><circle cx="3.2" cy="-3.6" r="1" fill="#c9d6e2" stroke="#3a4652" stroke-width=".25"/><circle cx="3.4" cy="-3.6" r=".62" fill="#fffbe0"/>`;
}
const wormTail = t => `<defs>${wormSkin(t + "s", 2.4)}</defs>
  <path d="M2.4 -2.4C.4 -2.4 -2.6 -1.4 -5 .1C-2.6 1.5 .4 2.4 2.4 2.4C3.4 1.4 3.4 -1.4 2.4 -2.4Z" fill="url(#$${t}s)" stroke="#3a120c" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M1.4 -1.5Q-.8 -1.4 -2.4 -.6" stroke="#ffffff" stroke-width=".4" stroke-linecap="round" fill="none" opacity=".7"/>
  <path d="M1 -2.2Q.4 0 1 2.2M-1.1 -1.7Q-1.6 0 -1.1 1.7" stroke="#3a120c" stroke-width=".28" fill="none" opacity=".5"/>`;
defSVG("equip/worm_head", [-4.6, -7.2, 12.4, 11.8], () => wormHead("h"), { canvas: true, dom: true });
defSVG("equip/worm_seg", [-4.4, -4.8, 8.8, 9.6], () => wormSeg("s", 3.4, false), { canvas: true, dom: true });
defSVG("equip/worm_saddle", [-4.8, -5, 9.6, 10], () => wormSeg("b", 3.7, true), { canvas: true, dom: true });
defSVG("equip/worm_tail", [-5.4, -2.8, 9, 5.6], () => wormTail("t"), { canvas: true, dom: true });
// DOM: 「S」の字にくねった全身 (しっぽから順に重ねる)
defSVG("equip/bot_worm", [-8.6, -8.4, 17.6, 15.4], (args) => {
  const wave = k => args.anim ? `<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 ${k % 2 ? 0.7 : -0.7};0 0" dur="1.6s" begin="${nf(-k * 0.22)}s" repeatCount="indefinite"/>` : "";
  const at = (x, y, a, q, body, k) => `<g transform="translate(${x} ${y})"><g>${wave(k)}<g transform="rotate(${a}) scale(${q})">${body}</g></g></g>`;
  return at(-6.2, 2.4, -38, 0.62, wormTail("t"), 5) + at(-4.2, 3.9, 12, 0.62, wormSeg("a", 3.4, false), 4) + at(-1.7, 3.6, -42, 0.66, wormSeg("b", 3.4, false), 3)
    + at(-0.2, 1.4, -62, 0.7, wormSeg("c", 3.7, true), 2) + at(0.6, -1.2, -50, 0.72, wormSeg("d", 3.4, false), 1) + at(3.4, -2.6, -4, 0.82, wormHead("h"), 0);
}, { canvas: true, dom: true });

/* ---------- フルーツボム (ボム。果実) ----------
   土爆弾と同じ台 (bombRack) に、熟した果実のボムを 2 つ。赤いつや玉に葉と柄、切り口の窓から種が見える。警告帯とシアンの起爆灯。
   はじけると果汁のしぶき (fx/fruit_burst)、飛び散る種 (equip/fruit_seed) もはじける (fx/seed_burst) */
function fruitBall(t, r){
  const f = v => (v * r).toFixed(2);
  const seeds = [[-0.12, 0.22, -20], [0.16, 0.2, 18], [0.02, 0.48, 0]].map(([x, y, a]) => `<path d="M0 ${f(-0.13)}Q${f(0.1)} ${f(0.03)} 0 ${f(0.12)}Q${f(-0.1)} ${f(0.03)} 0 ${f(-0.13)}Z" transform="translate(${f(x)} ${f(y)}) rotate(${a})" fill="#3a1608"/>`).join("");
  return `<defs>
    ${SV.rad(t + "m", -0.38 * r, -0.42 * r, r * 1.55, [[0, "#ffd0c4"], [0.22, "#ff7a72"], [0.6, "#d92d3c"], [1, "#5c0a18"]])}
    ${SV.rad(t + "w", 0, 0.3 * r, r * 0.55, [[0, "#fff6d8"], [0.6, "#ffe0a0"], [1, "#ffb45c"]])}
    ${SV.lin(t + "l", 0, -1.25 * r, 0.8 * r, -0.7 * r, [[0, "#c8f09a"], [0.5, "#5fae3e"], [1, "#22591f"]])}
  </defs>
  <path d="M0 ${f(-0.82)}C${f(-0.5)} ${f(-1.06)} ${f(-1)} ${f(-0.7)} ${f(-1)} ${f(0)}C${f(-1)} ${f(0.62)} ${f(-0.58)} ${f(1)} 0 ${f(1)}C${f(0.58)} ${f(1)} ${f(1)} ${f(0.62)} ${f(1)} 0C${f(1)} ${f(-0.7)} ${f(0.5)} ${f(-1.06)} 0 ${f(-0.82)}Z" fill="url(#$${t}m)" stroke="#3a0610" stroke-width="${f(0.11)}" stroke-linejoin="round"/>
  <ellipse cx="0" cy="${f(0.3)}" rx="${f(0.47)}" ry="${f(0.5)}" fill="url(#$${t}w)" stroke="#8c1620" stroke-width="${f(0.08)}"/>${seeds}
  <path d="M${f(-0.97)} ${f(-0.14)}Q${f(-0.6)} ${f(0.02)} ${f(-0.46)} ${f(0.12)}M${f(0.46)} ${f(0.12)}Q${f(0.6)} ${f(0.02)} ${f(0.97)} ${f(-0.14)}" stroke="#ffc83d" stroke-width="${f(0.2)}" fill="none" opacity=".95"/>
  <path d="M0 ${f(-0.8)}Q${f(0.02)} ${f(-1.05)} ${f(-0.14)} ${f(-1.25)}" stroke="#5a3418" stroke-width="${f(0.16)}" stroke-linecap="round" fill="none"/>
  <path d="M0 ${f(-0.92)}Q${f(0.3)} ${f(-1.42)} ${f(0.92)} ${f(-1.12)}Q${f(0.62)} ${f(-0.66)} 0 ${f(-0.92)}Z" fill="url(#$${t}l)" stroke="#1c4a1a" stroke-width="${f(0.06)}"/>
  <path d="M${f(0.08)} ${f(-0.94)}Q${f(0.45)} ${f(-1.1)} ${f(0.82)} ${f(-1.1)}" stroke="#e6ffc8" stroke-width="${f(0.05)}" fill="none"/>
  <circle cx="${f(0.5)}" cy="${f(-0.44)}" r="${f(0.22)}" fill="#c9d6e2" stroke="#3a4652" stroke-width="${f(0.06)}"/><circle cx="${f(0.5)}" cy="${f(-0.44)}" r="${f(0.11)}" fill="${SHIP_CYAN}"/>
  <ellipse cx="${f(-0.46)}" cy="${f(-0.46)}" rx="${f(0.24)}" ry="${f(0.13)}" transform="rotate(-38 ${f(-0.46)} ${f(-0.46)})" fill="#ffffff" opacity=".85"/><circle cx="${f(-0.74)}" cy="${f(-0.12)}" r="${f(0.07)}" fill="#ffffff" opacity=".7"/>`;
}
const fruitInRack = (t, x) => `<g transform="translate(${x} .3) scale(${BOMB_IN_RACK})">${fruitBall(t, BOMB_BALL_R)}</g>`;
defSVG("equip/bomb_fruit", [-5.6, -5, 11.6, 10.4], () => bombRack("r") + fruitInRack("a", -BOMB_RACK_X) + fruitInRack("b", BOMB_RACK_X), { canvas: true, dom: true });
defSVG("equip/fruit_ball", [-4.2, -5, 8.4, 9], fruitBall("m", BOMB_BALL_R), { canvas: true, dom: true });
// 飛び散る種 (+x が進む向き。しずく形の種と、果汁の尾)
defSVG("equip/fruit_seed", [-4.6, -2.2, 7.6, 4.4], `<defs>${SV.lin("s", 0, -1.6, 0, 1.6, [[0, "#ffe2a8"], [0.4, "#b5682a"], [1, "#3a1608"]])}${SV.lin("j", -4.4, 0, 1, 0, [[0, "#ff5a68", 0], [1, "#ff8a8a", 0.85]])}</defs>
  <path d="M-4.4 0C-2.6 -.9 -.6 -1.5 .8 -1.4V1.4C-.6 1.5 -2.6 .9 -4.4 0Z" fill="url(#$j)"/>
  <path d="M-1.6 0C-.8 -1.1 .4 -1.6 1.3 -1.5C2.4 -1.4 2.7 -.7 2.7 0C2.7 .7 2.4 1.4 1.3 1.5C.4 1.6 -.8 1.1 -1.6 0Z" fill="url(#$s)" stroke="#2a0e04" stroke-width=".3"/>
  <ellipse cx="1.2" cy="-.65" rx=".75" ry=".32" fill="#ffffff" opacity=".8"/>`, { canvas: true, dom: true });
// はじけた果実: 果汁の王冠と、果肉のかけら・種・葉 (半径 16)
defSVG("fx/fruit_burst", [-20, -20, 40, 40], () => {
  let drops = "", pulp = "";
  // 果汁の王冠: 細い首の先が丸くふくらむ
  const arms = [];
  for (let k = 0; k < 11; k++){ const a = k * 360 / 11, r = 14 + (k % 3) * 1.6; arms.push([a - 13, 8.4], [a - 4.5, 10.6], [a - 7.5, r], [a, r + 2.6], [a + 7.5, r], [a + 4.5, 10.6]); }
  const crown = natBlob(arms);
  for (let k = 0; k < 12; k++){
    const a = k * 30, r = 13.4 + (k % 3) * 1.5;
    drops += `<circle cx="${nf(Math.cos((a + 8) * Math.PI / 180) * (r + 2.6))}" cy="${nf(Math.sin((a + 8) * Math.PI / 180) * (r + 2.6))}" r="${nf(0.6 + (k % 3) * 0.3)}"/>`;
  }
  for (let k = 0; k < 7; k++) pulp += `<path d="M0 -1.9Q1.5 -.4 .6 1.5Q-1.3 1.6 -1.5 0Q-1.3 -1.4 0 -1.9Z" transform="translate(${npt(k * 51 + 12, 9.6)}) rotate(${k * 67})"/>`;
  return `<defs>${SV.rad("j", -2, -3, 16, [[0, "#fff6d8"], [0.3, "#ffb072", 0.95], [0.65, "#f0414f", 0.9], [1, "#8c1020", 0.75]])}${SV.rad("g", 0, 0, 8, [[0, "#ffffff", 0.95], [0.5, "#fff0b8", 0.6], [1, "#ffd27a", 0]])}</defs>
  <circle r="17.5" fill="none" stroke="#ffc9b0" stroke-width="1" opacity=".5"/>
  <path d="${crown}" fill="url(#$j)" stroke="#6e0a18" stroke-width=".7" stroke-linejoin="round"/>
  <g fill="#ff5a64" stroke="#8c1020" stroke-width=".25">${drops}</g>
  <g fill="#ffd27a" stroke="#b8661a" stroke-width=".3">${pulp}</g>
  <path d="M-7 -11Q-3.6 -15 1 -13.4Q-2 -9.6 -7 -11Z" fill="#6cc048" stroke="#22591f" stroke-width=".35"/>
  <circle r="8" fill="url(#$g)"/>`;
}, { canvas: true });
// 種がはじけた (小さな果汁のはじけ。半径 16 で描いて小さく使う)
defSVG("fx/seed_burst", [-18, -18, 36, 36], () => {
  let star = "", dots = "";
  for (let k = 0; k < 16; k++) star += `${k ? "L" : "M"}${npt(k * 22.5, k % 2 ? 7 : 14 - (k % 4) * 0.8)}`;
  for (let k = 0; k < 8; k++) dots += `<circle cx="${nf(Math.cos(k * 0.785 + 0.4) * 14.5)}" cy="${nf(Math.sin(k * 0.785 + 0.4) * 14.5)}" r="${1 + (k % 2) * 0.6}"/>`;
  return `<defs>${SV.rad("s", 0, 0, 14, [[0, "#ffffff"], [0.35, "#ffe08a", 0.95], [0.75, "#ff6d58", 0.8], [1, "#b01a2c", 0.5]])}</defs>
  <path d="${star}Z" fill="url(#$s)" stroke="#8c1020" stroke-width=".5" stroke-linejoin="round"/><g fill="#ffb45c">${dots}</g>`;
}, { canvas: true });

/* ---------- 耐圧コート (機体。泥) ----------
   泥を焼き固めた陶の装甲板 (金継ぎの線が走る)。k = 1: 翼の縁 / 2: + エンジン / 3: + 胴体。機体の絵 (ship/body) の上に重ねる。光は左上 */
const COAT_WING = "M4 -6.8L-3.2 -14.2L-8.8 -15.8L-11.4 -14L-10.6 -11.6L-6 -11.8L-.4 -7.4Z";
defSVG("ship/coat", [-21, -19, 39, 38], (args) => {
  const k = args.k || 1, plate = (d, f) => `<path d="${d}" fill="url(#$${f})" stroke="#2c1c10" stroke-width=".5" stroke-linejoin="round"/>`;
  const gold = d => `<path d="${d}" stroke="#5e3608" stroke-width=".75" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#ffd86a" stroke-width=".42" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  let s = plate(COAT_WING, "u") + plate(svgMirrorY(COAT_WING), "d")
    + gold("M2.2 -7.4L-2.4 -10L-3.6 -13.6M-2.4 -10L-6 -10.8L-8.4 -14.6") + gold("M2.2 7.4L-2.4 10L-3.6 13.6M-2.4 10L-6 10.8L-8.4 14.6")
    + `<path d="M3 -7.4L-3.4 -13.6L-8.6 -15.2" stroke="#ffe9d0" stroke-width=".45" fill="none" opacity=".7" stroke-linecap="round"/>`;
  if (k > 1) s += `<rect x="-15.8" y="-10" width="4.6" height="4.2" rx="1.2" fill="url(#$u)" stroke="#2c1c10" stroke-width=".4"/><rect x="-9.6" y="-10" width="5" height="4.2" rx="1.2" fill="url(#$u)" stroke="#2c1c10" stroke-width=".4"/>`
    + `<rect x="-15.8" y="5.8" width="4.6" height="4.2" rx="1.2" fill="url(#$d)" stroke="#2c1c10" stroke-width=".4"/><rect x="-9.6" y="5.8" width="5" height="4.2" rx="1.2" fill="url(#$d)" stroke="#2c1c10" stroke-width=".4"/>`
    + gold("M-14.8 -9.4L-13.2 -7.8L-11.8 -8.2M-8.8 -6.4L-7 -8L-5.4 -7.6") + gold("M-14.8 9.4L-13.2 7.8L-11.8 8.2M-8.8 6.4L-7 8L-5.4 7.6");
  if (k > 2) s += plate("M1.6 -5.6L-7.6 -5L-7.6 -1.5L.8 -1.9Z", "u") + plate("M1.6 5.6L-7.6 5L-7.6 1.5L.8 1.9Z", "d") + plate("M-8.6 -4.8L-13.6 -3.6L-13.6 -1.3L-8.6 -1.4Z", "u") + plate("M-8.6 4.8L-13.6 3.6L-13.6 1.3L-8.6 1.4Z", "d")
    + gold("M.6 -4.6L-2.8 -3.4L-5 -4.2L-7 -2.6M-9.2 -2L-11 -3.2L-13 -2.4") + gold("M.6 4.6L-2.8 3.4L-5 4.2L-7 2.6M-9.2 2L-11 3.2L-13 2.4");
  return `<defs>${SV.lin("u", 0, -16, 0, -1, [[0, "#d8b48c"], [0.45, "#94714f"], [1, "#573f2a"]])}${SV.lin("d", 0, 1, 0, 16, [[0, "#7d5f42"], [0.5, "#5a432e"], [1, "#2e2116"]])}</defs>${s}`;
}, { canvas: true, dom: true });
