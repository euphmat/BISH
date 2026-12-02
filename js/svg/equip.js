"use strict";
/* =========================================================
   svg/equip.js - 装備の SVG アセット

   1つの装備 = 1つのアセット "equip/<装備のキー>" (data/equipment.js の EQUIPS[key].art)。
   原点 = 機体のスロットの取り付け点。+x が機首の向き。
   引数 args:
     anim: true  → DOM 用。SMIL で動かす (格納庫・HUD)
     off:  数値  → キャンバス用のコマ (回転などを数コマに焼き分ける。render/art.js の EQUIP_ART)
   メインウェポン (機首): equip/drill_starter
   サブウェポン   (両翼): equip/blade_leaf (左右2枚) / equip/blade_leaf_one (1枚。キャンバスと一覧のアイコン)
   ボット         (随伴): equip/bot_cloud / equip/bot_flower (DOM。キャンバスは equip/bot_flower_petals (回る花びら) + equip/bot_flower_leaves + equip/bot_flower_core + fx/flower_glow)
   ボム           (背中): equip/bomb_soil (台 + 土爆弾 2つ。DOM) / equip/bomb_rack (台だけ) / equip/soil_ball (土爆弾1つ) / fx/soil_burst (爆発の土しぶき)
   ユーザーの指示で足した武器:
     水鉄砲 (機首): equip/gun_water / fx/water_drop (弾) / fx/water_splash (当たった所) / fx/water_flash (銃口の光)
     サンドガン (両翼): equip/gun_sand (左右2本。DOM) / equip/gun_sand_one (1本。キャンバスと一覧のアイコン) / fx/sand_grain / fx/sand_puff / fx/sand_flash
     マッシュルームボム (背中): equip/bomb_mushroom (台 + 2つ) / equip/mushroom_ball (1つ) / fx/spore_burst (爆発) / fx/spore_cloud (毒の胞子の雲)
   ========================================================= */

/* ---------- スターター・ドリル ----------
   ハブ (ボルト留め) → 銅色の駆動リング → 螺旋の溝が入った円すいのビット。
   回転は「溝の縞が先端へ流れる」ことで表す */
const DRILL_FRAMES = 6, DRILL_PITCH = 4, DRILL_TIP = 21;
defSVG("equip/drill_starter", [-1, -6, 23, 12], (args) => {
  const off = args.off || 0;
  let fl = "", hl = "";
  for (let k = -1; k <= 5; k++){
    const x = 4 + k * DRILL_PITCH + off;
    fl += `M${x} -5.2 L${x + 1.6} -5.2 L${x + 4.6} 5.2 L${x + 3} 5.2 Z `;
    hl += `M${x + 1.6} -5.2 L${x + 4.6} 5.2 `;
  }
  const anim = args.anim ? `<animateTransform attributeName="transform" type="translate" from="0 0" to="${DRILL_PITCH} 0" dur="0.32s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin("bt", 0, -4.6, 0, 4.6, [[0, "#ffffff"], [0.28, "#e3eaf0"], [0.6, "#8796a5"], [1, "#2b3641"]])}
    ${SV.lin("hb", 0, -5.4, 0, 5.4, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]])}
    ${SV.lin("rg", 0, -4.8, 0, 4.8, [[0, "#ffe0a0"], [0.45, "#d9862b"], [1, "#5e330b"]])}
    <clipPath id="$cn"><path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z"/></clipPath>
  </defs>
  <rect x="-0.6" y="-5.4" width="4.2" height="10.8" rx="1" fill="url(#$hb)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="-3.7" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="3.7" r=".5" fill="#e8eef4"/>
  <rect x="3.3" y="-4.9" width="2" height="9.8" rx=".6" fill="url(#$rg)"/>
  <path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z" fill="url(#$bt)"/>
  <g clip-path="url(#$cn)"><g>${anim}
    <path d="${fl}" fill="#17212c" fill-opacity=".55"/>
    <path d="${hl}" stroke="#ffffff" stroke-opacity=".5" stroke-width=".35" fill="none"/>
  </g></g>
  <path d="M5 -4.5 L${DRILL_TIP} 0 L5 4.5 Z" fill="none" stroke="#eef5fb" stroke-width=".45" stroke-linejoin="round"/>
  <circle cx="${DRILL_TIP - 0.8}" cy="0" r=".7" fill="#ffffff"/>`;
}, { canvas: true, dom: true });

// ドリルの先端の赤熱 (原点 = 先端)
defSVG("equip/drill_heat", [-6, -6, 12, 12], `<defs>${SV.rad("h", 0, 0, 6, [[0, "#ffffff"], [0.25, "#ffe08a"], [0.55, "#ff8a2a", 0.7], [1, "#ff5a1a", 0]])}</defs><circle r="6" fill="url(#$h)"/>`, { canvas: true });

/* ---------- リーフブレード (サブウェポン) ----------
   葉の形の刃を、両翼の前に出した軸に付けて、装着中は常に回す (葉の真ん中が回転の軸)。
   1枚の座標: 原点 = 付け根 (金具)、+x へ伸び、-y が外側 (刃)。
   機体には「付け根 (0, ∓BLADE_ROOT_Y)」で付き、付け根から前へ BLADE_HUB の所に回転の軸がある
   (原点はスロット wing の取り付け点)。金具と軸は翼に残り、葉だけが回る。
   lo: 下の翼用 (上下を反転して描くので、光の当たり方を逆にした版) */
const BLADE_ROOT_Y = 14.6, BLADE_HUB = 9.5;
const BLADE_CX = 8.1, BLADE_CY = -0.6;   // 1枚の座標での回転の中心 (葉の真ん中)
const BLADE_LEAF = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0C10.2 2 4.2 2.3 0.4 0Z";
const BLADE_EDGE = "M0.4 0C3.4 -4.1 9.8 -4 15.8 0";
// 葉 (刃) だけ
function bladeLeafShape(t, lo){
  const face = lo
    ? [[0, "#1d5a2a"], [0.45, "#3a9a46"], [0.8, "#5cbf4f"], [1, "#a6e07e"]]
    : [[0, "#d2f7a4"], [0.32, "#62c252"], [0.68, "#2f8a3c"], [1, "#164d22"]];
  return `<defs>${SV.lin(t + "f", 0, -3.4, 0, 2, face)}</defs>
  <path d="${BLADE_EDGE}" stroke="${SHIP_CYAN}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".22"/>
  <path d="${BLADE_LEAF}" fill="url(#$${t}f)" stroke="#123d1b" stroke-width=".45" stroke-linejoin="round"/>
  <path d="M4 -0.3L5.4 -2.3M6.8 -0.45L8.4 -2.7M9.6 -0.45L11.1 -2.3M12.3 -0.3L13.4 -1.4M5 -0.2L6.2 1.2M8.2 -0.35L9.4 1.15M11.2 -0.3L12.2 0.75" stroke="#1c5326" stroke-width=".3" opacity=".6" fill="none"/>
  <path d="M1 0.1Q8 -0.5 15.2 0" stroke="#e3f7c8" stroke-width=".45" opacity=".75" fill="none"/>
  <path d="${BLADE_EDGE}" stroke="#f4ffe4" stroke-width=".55" stroke-linecap="round" fill="none" opacity="${lo ? 0.7 : 0.95}"/>`;
}
// 付け根の金具 (原点)
function bladeMount(t){
  return `<defs>${SV.lin(t + "m", 0, -1.5, 0, 1.5, [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}</defs>
  <rect x="-1.5" y="-1.5" width="3.6" height="3" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <rect x="1.5" y="-1.2" width=".7" height="2.4" fill="#ffc83d"/>
  <circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
// 金具から回転の軸までの細い軸 (原点 = 付け根)
const bladeArm = t => `
  <path d="M1.8 0H${BLADE_HUB}" stroke="#1c252e" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M1.8 0H${BLADE_HUB}" stroke="#7d8d9c" stroke-width=".8" stroke-linecap="round"/>
  <path d="M2 -0.2H${BLADE_HUB - 0.2}" stroke="#d4dee8" stroke-width=".25" stroke-linecap="round"/>
  ${bladeMount(t)}`;
// 回転の軸の留め具 (原点 = 軸。丸いので回しても見た目が変わらない)
const bladeCap = t => `<defs>${SV.rad(t + "c", 0, 0, 1.3, [[0, "#ffffff"], [0.45, "#aebccb"], [1, "#3a4652"]])}</defs>
  <circle r="1.25" fill="url(#$${t}c)" stroke="#1c252e" stroke-width=".3"/><circle r=".45" fill="#ffc83d"/>`;
// 葉を軸に合わせて置く (原点 = 回転の軸)
const bladeLeafCentered = (t, lo) => `<g transform="translate(${-BLADE_CX} ${-BLADE_CY})">${bladeLeafShape(t, lo)}</g>`;
// 刃を回す (DOM 用)。下の翼は上下反転の中にあるので、逆回りになって左右対称に見える
const bladeSpin = anim => anim ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur=".5s" repeatCount="indefinite"/>` : "";

// 1枚 + 金具 (一覧のアイコン)
defSVG("equip/blade_leaf_one", [-1.8, -4.4, 18.2, 7.2], (args) => bladeLeafShape("b", !!args.lo) + bladeMount("b"), { canvas: true, dom: true });
// キャンバス用: 回る葉 (原点 = 回転の軸) / 金具と軸 (原点 = 付け根)
defSVG("equip/blade_leaf_spin", [-9.4, -9.4, 18.8, 18.8], (args) => bladeLeafCentered("s", !!args.lo) + bladeCap("s"), { canvas: true });
defSVG("equip/blade_arm", [-1.9, -1.9, BLADE_HUB + 2.6, 3.8], bladeArm("a"), { canvas: true });
// 機体に付けた両翼の2枚 (DOM: 格納庫・装備モーダル)
const bladeSide = (t, y, lo, anim) => `<g transform="translate(0 ${y})">${bladeArm(t)}
  <g transform="translate(${BLADE_HUB} 0)${lo ? " scale(1 -1)" : ""}"><g>${bladeSpin(anim)}${bladeLeafCentered(t, lo)}</g>${bladeCap(t)}</g></g>`;
defSVG("equip/blade_leaf", [-2, -24, BLADE_HUB + 9.2, 48], (args) => bladeSide("u", -BLADE_ROOT_Y, false, args.anim) + bladeSide("l", BLADE_ROOT_Y, true, args.anim), { dom: true });

/* ---------- クラウドボット (ボット) ----------
   雲のかたまりに、黒いバイザーとシアンの目、黄色いアンテナ。原点 = 雲の中心。
   輪郭は「同じ形を太い線で描いてから、上を塗りだけで重ねる」(ふくらみの境目に線を出さない) */
const BOT_PUFFS = `<circle cx="-3.6" cy=".8" r="3.3"/><circle cx=".4" cy="-1.6" r="4.3"/><circle cx="4.2" cy=".9" r="3.1"/><rect x="-5.8" y=".2" width="12.2" height="4" rx="2"/>`;
defSVG("equip/bot_cloud", [-7.8, -9.4, 15.8, 15], (args) => {
  const bob = args.anim ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1.2;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="2.4s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin("c", 0, -6, 0, 4.4, [[0, "#ffffff"], [0.55, "#e4edf7"], [1, "#9fb2c6"]])}
    ${SV.rad("e", 1.7, 0.3, 1.5, [[0, "#f2ffff"], [0.45, SHIP_CYAN], [1, "#0a4a66"]])}
    ${SV.radBox("g", [[0, SHIP_CYAN, 0.55], [1, SHIP_CYAN, 0]])}
  </defs>
  <g>${bob}
    <path d="M.4 -5.9L1.4 -7.8" stroke="#8fa3b8" stroke-width=".55" stroke-linecap="round"/>
    <circle cx="1.5" cy="-8.1" r=".8" fill="#ffd60a"/><circle cx="1.25" cy="-8.35" r=".25" fill="#fff8d0"/>
    <g fill="none" stroke="#6f86a0" stroke-width="1.1">${BOT_PUFFS}</g>
    <g fill="url(#$c)">${BOT_PUFFS}</g>
    <ellipse cx=".3" cy="3.5" rx="5.6" ry="1" fill="#6f84a0" opacity=".3"/>
    <rect x="-3.4" y="-.9" width="7.6" height="3" rx="1.5" fill="#0b1a26" stroke="#3a5a74" stroke-width=".35"/>
    <circle cx="1.8" cy=".6" r="2.4" fill="url(#$g)"/>
    <ellipse cx="1.8" cy=".6" rx="1.35" ry="1" fill="url(#$e)"/>
    <circle cx="1.35" cy=".25" r=".32" fill="#ffffff"/>
    ${SV.shine("M-2.4 -3.4Q-.6 -5.3 1.9 -5.2", 0.9, 0.85)}
  </g>`;
}, { canvas: true, dom: true });

/* ---------- フラワーボット (ボット。ユーザーの指示: 広い範囲の素材を回収する) ----------
   6 枚の花びら (中心から外へ濃くなるピンク) のまんなかに、黄色い花芯とバイザー・シアンの目。下に茎と 2 枚の葉。原点 = 花の中心。
   キャンバスでは花びらだけを回す (葉・花びら・花芯を別に焼く: render/art.js)。花びらは回るので、光は中心から (回しても変わらない) */
const FLOWER_PETAL = "M0 -1.4Q2.7 -3.4 .25 -6.7Q0 -7 -.25 -6.7Q-2.7 -3.4 0 -1.4Z";
function flowerPetals(t){
  let p = "", v = "";
  for (let k = 0; k < 6; k++){
    p += `<path d="${FLOWER_PETAL}" transform="rotate(${k * 60})"/>`;
    v += `<path d="M0 -2.4V-5.2" transform="rotate(${k * 60})"/>`;
  }
  return `<defs>${SV.rad(t + "p", 0, 0, 7, [[0, "#fff0f6"], [0.35, "#ffb3d1"], [0.75, "#f07aa8"], [1, "#c24a7c"]])}</defs>
  <g fill="url(#$${t}p)" stroke="#9c3560" stroke-width=".45" stroke-linejoin="round">${p}</g>
  <g stroke="#ffffff" stroke-width=".35" stroke-linecap="round" opacity=".5">${v}</g>`;
}
// 茎と葉 (花の下にぶら下がる)
const flowerLeaves = () => `<path d="M0 2.2Q.5 5.5 -.2 8.4" stroke="#3d7a32" stroke-width=".8" fill="none" stroke-linecap="round"/>
  <path d="M.1 5.4Q2.8 3.6 4.4 5.2Q2.6 7 .1 5.4Z" fill="#5fae3e" stroke="#2c5a24" stroke-width=".35"/>
  <path d="M-.1 6.6Q-2.9 4.9 -4.3 6.6Q-2.4 8.2 -.1 6.6Z" fill="#4c9a35" stroke="#2c5a24" stroke-width=".35"/>`;
// 花芯 (黄色) とバイザー・目
function flowerCore(t){
  return `<defs>${SV.rad(t + "c", -0.9, -1, 3.6, [[0, "#fff6b8"], [0.5, "#ffd60a"], [1, "#c98a00"]])}
    ${SV.rad(t + "e", 0.9, -0.1, 1.3, [[0, "#f2ffff"], [0.45, SHIP_CYAN], [1, "#0a4a66"]])}</defs>
  <circle r="2.8" fill="url(#$${t}c)" stroke="#8a5a00" stroke-width=".4"/>
  <rect x="-2" y="-.85" width="4" height="1.7" rx=".85" fill="#0b1a26" stroke="#3a5a74" stroke-width=".25"/>
  <ellipse cx=".85" cy="0" rx="1" ry=".7" fill="url(#$${t}e)"/>
  <circle cx=".55" cy="-.25" r=".22" fill="#ffffff"/>
  ${SV.shine("M-1.9 -1.4Q-1.1 -2.4 .2 -2.5", 0.5, 0.8)}`;
}
defSVG("equip/bot_flower", [-7.6, -7.6, 15.2, 16.8], (args) => {
  const spin = args.anim ? `<animateTransform attributeName="transform" type="rotate" values="0;360" dur="9s" repeatCount="indefinite"/>` : "";
  const bob = args.anim ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="2.8s" repeatCount="indefinite"/>` : "";
  return `<g>${bob}${flowerLeaves()}<g>${spin}${flowerPetals("a")}</g>${flowerCore("b")}</g>`;
}, { canvas: true, dom: true });
defSVG("equip/bot_flower_petals", [-7.4, -7.4, 14.8, 14.8], () => flowerPetals("a"), { canvas: true });
defSVG("equip/bot_flower_leaves", [-4.8, 1.6, 9.6, 7.4], flowerLeaves(), { canvas: true });
defSVG("equip/bot_flower_core", [-3.4, -3.4, 6.8, 6.8], () => flowerCore("b"), { canvas: true });
// 吸い寄せている間の、花のまわりのやわらかい光
defSVG("fx/flower_glow", [-10, -10, 20, 20], () => `<defs>${SV.radBox("g", [[0, "#ffd0e6", 0.75], [0.5, "#f07aa8", 0.3], [1, "#f07aa8", 0]])}</defs><circle r="10" fill="url(#$g)"/>`, { canvas: true });

/* ---------- 土爆弾 (ボム) ----------
   背中の台 (金属の枠・警告帯・2つの受け皿) に、土を丸めた爆弾を2つ載せる。原点 = スロット bomb の取り付け点 (台の中心)。
   爆弾は土の玉 (左上から光・こぶ・つや) に、警告帯の帯とシアンの起爆灯。キャンバスでは台と玉を別に焼いて、投げた玉が戻る様子を描く */
const BOMB_BALL_R = 3.4, BOMB_RACK_X = 2.2, BOMB_IN_RACK = 0.63;   // 玉の半径 (soil_ball) / 台の受け皿の位置 / 台に載せるときの大きさ
function soilBall(t, r){
  const f = v => (v * r).toFixed(2);
  const lumps = [[-0.5, 0.35, 0.22], [0.35, 0.5, 0.18], [-0.1, -0.15, 0.14], [0.55, -0.05, 0.12]]
    .map(([x, y, q]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="#4a2c18" opacity=".55"/>`).join("");
  return `<defs>${SV.rad(t + "m", -0.35 * r, -0.4 * r, r * 1.5, [[0, "#d19a66"], [0.35, "#8c5a34"], [0.75, "#5a3720"], [1, "#2e1a0e"]])}</defs>
  <circle r="${r}" fill="url(#$${t}m)" stroke="#24140a" stroke-width="${f(0.12)}"/>
  ${lumps}
  <path d="M${f(-0.95)} ${f(0.1)}Q0 ${f(0.35)} ${f(0.95)} ${f(-0.1)}" stroke="#ffc83d" stroke-width="${f(0.2)}" fill="none" opacity=".9"/>
  <circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.3)}" fill="#c9d6e2" stroke="#3a4652" stroke-width="${f(0.06)}"/>
  <circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.14)}" fill="${SHIP_CYAN}"/>
  ${SV.shine(`M${f(-0.62)} ${f(-0.3)}Q${f(-0.45)} ${f(-0.68)} ${f(-0.05)} ${f(-0.78)}`, f(0.16), 0.7)}`;
}
// 台 (枠・警告帯・受け皿)
function bombRack(t){
  return `<defs>${SV.lin(t + "f", 0, -4.4, 0, 4.4, [[0, "#d4dee8"], [0.45, "#566676"], [1, "#1c252e"]])}</defs>
  <rect x="-5" y="-4.3" width="10" height="8.6" rx="1.6" fill="#000" opacity=".4" transform="translate(.5 .7)"/>
  <rect x="-5" y="-4.3" width="10" height="8.6" rx="1.6" fill="url(#$${t}f)" stroke="#c9d6e2" stroke-width=".4"/>
  <path d="M-5 -2.6h1.2v5.2h-1.2zM3.8 -2.6h1.2v5.2h-1.2z" fill="#ffc83d"/>
  <path d="M-5 -1.2l1.2 -1M-5 .8l1.2 -1M-5 2.6l1.2 -1M3.8 -1.2l1.2 -1M3.8 .8l1.2 -1M3.8 2.6l1.2 -1" stroke="#2c1d05" stroke-width=".35"/>
  <circle cx="${-BOMB_RACK_X}" cy="0" r="2.45" fill="#0b1118" stroke="#2c3a48" stroke-width=".35"/>
  <circle cx="${BOMB_RACK_X}" cy="0" r="2.45" fill="#0b1118" stroke="#2c3a48" stroke-width=".35"/>
  <path d="M-4.4 -3.7H4.4" stroke="#ffffff" stroke-width=".35" opacity=".6" stroke-linecap="round"/>`;
}
const bombInRack = (t, x) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${soilBall(t, BOMB_BALL_R)}</g>`;
defSVG("equip/bomb_soil", [-5.6, -5, 11.6, 10.4], () => bombRack("r") + bombInRack("a", -BOMB_RACK_X) + bombInRack("b", BOMB_RACK_X), { canvas: true, dom: true });
defSVG("equip/bomb_rack", [-5.6, -5, 11.6, 10.4], bombRack("r"), { canvas: true });
defSVG("equip/soil_ball", [-4, -4, 8, 8], soilBall("m", BOMB_BALL_R), { canvas: true, dom: true });

/* 爆発の土しぶき (原点 = 爆発の中心。半径 16 ≒ ボムの半径。描くときに広げながら消す: render/art.js) */
defSVG("fx/soil_burst", [-20, -20, 40, 40], () => {
  let blob = "", drops = "";
  for (let k = 0; k < 16; k++){
    const a = k / 16 * Math.PI * 2, r = 10.5 + (k % 2 ? 3.2 : -0.8) + Math.sin(k * 2.3) * 1.4;
    blob += `${k ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)} `;
  }
  for (let k = 0; k < 9; k++){
    const a = (k + 0.3) / 9 * Math.PI * 2 + Math.sin(k) * 0.2, r = 15 + (k % 3) * 1.4, q = 1.1 + (k % 2) * 0.7;
    drops += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${q}" fill="#7d5030"/>`;
  }
  return `<defs>${SV.rad("b", -2, -3, 15, [[0, "#ffe7c2", 0.95], [0.3, "#c98d5a", 0.9], [0.75, "#7d5030", 0.85], [1, "#3a2212", 0.6]])}</defs>
  <circle r="16.5" fill="none" stroke="#ffe8c8" stroke-width="1.2" opacity=".45"/>
  <path d="${blob}Z" fill="url(#$b)" stroke="#3a2212" stroke-width=".8" stroke-linejoin="round"/>
  ${drops}
  <circle r="4.5" fill="#fff6e4" opacity=".75"/>`;
}, { canvas: true });

/* ---------- 水鉄砲 (メインウェポン。ユーザーの指示) ----------
   機首のハブ → 水を詰めたガラスのタンク (金属の帯) → 細くなるノズル (警告帯・青い銃口)。原点 = スロット nose の取り付け点。
   銃口は x = GUN_WATER_TIP (data/equipment.js の muzzles と合わせる: (16.6 + 20.4) × 0.75 ≒ 27 ワールド単位)。DOM ではタンクの泡が上る */
const GUN_WATER_TIP = 20.4;
defSVG("equip/gun_water", [-1, -6, 23, 12], (args) => {
  const rise = args.anim ? `<animateTransform attributeName="transform" type="translate" values="0 2.4;0 -2.2" dur="1.7s" repeatCount="indefinite"/>` : "";
  return `<defs>
    ${SV.lin("hb", 0, -5.4, 0, 5.4, [[0, "#b3c2cf"], [0.5, "#465564"], [1, "#1a222b"]])}
    ${SV.lin("gl", 0, -4.8, 0, 4.8, [[0, "#3a6a8e"], [0.5, "#0e2c46"], [1, "#061524"]])}
    ${SV.lin("wt", 0, -1.6, 0, 4.8, [[0, "#9ad8ff"], [0.45, "#3a8ee6"], [1, "#0d3e8a"]])}
    ${SV.lin("nz", 0, -2.2, 0, 2.2, [[0, "#ffffff"], [0.3, "#d6e1ea"], [0.7, "#6d7d8c"], [1, "#24303b"]])}
    ${SV.lin("bd", 0, -5, 0, 5, [[0, "#e8eef4"], [0.5, "#6d7d8c"], [1, "#1c252e"]])}
    <clipPath id="$tk"><rect x="3" y="-4.8" width="10.4" height="9.6" rx="4.2"/></clipPath>
  </defs>
  <rect x="-0.6" y="-5.4" width="4.2" height="10.8" rx="1" fill="url(#$hb)" stroke="#c9d6e2" stroke-width=".4"/>
  <circle cx="1.5" cy="-3.7" r=".5" fill="#e8eef4"/><circle cx="1.5" cy="3.7" r=".5" fill="#e8eef4"/>
  <path d="M13 -2.3 L18.8 -1.55 L18.8 1.55 L13 2.3 Z" fill="url(#$nz)" stroke="#1c252e" stroke-width=".3" stroke-linejoin="round"/>
  <rect x="14.4" y="-2.1" width="1.1" height="4.2" fill="#ffc83d"/>
  <path d="M14.4 -1.2l1.1 -.8M14.4 .6l1.1 -.8M14.4 2.1l1.1 -.8" stroke="#2c1d05" stroke-width=".3"/>
  <rect x="18.4" y="-2" width="2" height="4" rx=".6" fill="#5fb4ff" stroke="#0d3e8a" stroke-width=".3"/>
  <ellipse cx="${GUN_WATER_TIP}" cy="0" rx=".45" ry="1.2" fill="#06264a"/>
  <path d="M18.7 -1.6H20.1" stroke="#e4f6ff" stroke-width=".35" stroke-linecap="round"/>
  <rect x="3" y="-4.8" width="10.4" height="9.6" rx="4.2" fill="url(#$gl)"/>
  <g clip-path="url(#$tk)">
    <path d="M3 -1.1 Q5.6 -2.1 8.2 -1.1 T13.4 -1.1 V4.8 H3 Z" fill="url(#$wt)"/>
    <path d="M3 -1.1 Q5.6 -2.1 8.2 -1.1 T13.4 -1.1" stroke="#e4f6ff" stroke-width=".35" fill="none" opacity=".85"/>
    <g fill="#e4f6ff" opacity=".8">${rise}<circle cx="5.4" cy="2.6" r=".55"/><circle cx="8.6" cy="3.4" r=".4"/><circle cx="11" cy="1.8" r=".6"/><circle cx="7" cy="1" r=".3"/></g>
  </g>
  <rect x="3" y="-4.8" width="10.4" height="9.6" rx="4.2" fill="none" stroke="#cfe9ff" stroke-width=".45"/>
  <rect x="5.4" y="-5" width="1" height="10" rx=".3" fill="url(#$bd)"/>
  <rect x="10" y="-5" width="1" height="10" rx=".3" fill="url(#$bd)"/>
  ${SV.shine("M4.4 -3.6 Q7 -4.5 9.4 -4.1", 0.5, 0.8)}`;
}, { canvas: true, dom: true });

// 水の弾 (原点 = 弾の中心。+x が進む向き。丸い頭と、後ろへ細くなる尾)
defSVG("fx/water_drop", [-5.4, -3, 9.4, 6], `<defs>${SV.lin("d", 0, -2.2, 0, 2.2, [[0, "#f0faff"], [0.4, "#6cc0ff"], [1, "#1d5fc0"]])}</defs>
  <path d="M-4.8 0C-2.6 -.7 -.4 -2.1 1.6 -2.1A2.1 2.1 0 0 1 1.6 2.1C-.4 2.1 -2.6 .7 -4.8 0Z" fill="url(#$d)" stroke="#0d3e8a" stroke-width=".3"/>
  <ellipse cx="2" cy="-.9" rx=".9" ry=".5" fill="#ffffff" opacity=".9"/>`, { canvas: true });
// 水の弾が当たった所 (原点 = 当たった所。描くときに広げながら消す)
defSVG("fx/water_splash", [-12, -12, 24, 24], () => {
  let d = "";
  for (let k = 0; k < 9; k++){
    const a = k / 9 * Math.PI * 2 + 0.3, r = 7.5 + (k % 3) * 1.3, q = 0.9 + (k % 2) * 0.6;
    d += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${q}"/>`;
  }
  return `<defs>${SV.rad("s", 0, 0, 7, [[0, "#ffffff", 0.9], [0.45, "#8fd2ff", 0.6], [1, "#3a8ee6", 0]])}</defs>
  <circle r="7" fill="url(#$s)"/>
  <circle r="5.6" fill="none" stroke="#cfeeff" stroke-width=".9" opacity=".8"/>
  <g fill="#8fd2ff" stroke="#1d5fc0" stroke-width=".25">${d}</g>`;
}, { canvas: true });
// 撃った瞬間の銃口の光 (原点 = 銃口)
defSVG("fx/water_flash", [-5, -5, 10, 10], `<defs>${SV.rad("f", 0, 0, 5, [[0, "#ffffff"], [0.35, "#bfe8ff", 0.85], [1, "#3a8ee6", 0]])}</defs><circle r="5" fill="url(#$f)"/>`, { canvas: true });

/* ---------- サンドガン (サブウェポン。ユーザーの指示) ----------
   翼の付け根の金具 → 砂を詰めたホッパー (外側) → 前へ伸びる筒。1本の座標: 原点 = 付け根、+x が前、-y が外側 (翼の先)。
   機体にはリーフブレードの金具と同じ所 (0, ∓GUN_SAND_ROOT_Y) に付く。銃口は x = GUN_SAND_TIP
   (data/equipment.js の muzzles と合わせる: (−3.2 + 14.6) × 0.75 ≒ 8.5、横は 14.6 × 0.75 ≒ 11)。
   lo: 下の翼用 (上下を反転して描くので、光の当たり方を逆にした版) */
const GUN_SAND_ROOT_Y = BLADE_ROOT_Y, GUN_SAND_TIP = 14.6;
function gunSandOne(t, lo){
  const up = (a, b) => lo ? b : a;
  return `<defs>
    ${SV.lin(t + "h", 0, -3.9, 0, 1.2, lo ? [[0, "#6e521e"], [0.5, "#c9a24e"], [1, "#f6e3a8"]] : [[0, "#f6e3a8"], [0.5, "#c9a24e"], [1, "#6e521e"]])}
    ${SV.lin(t + "b", 0, -1.2, 0, 1.2, lo ? [[0, "#24303b"], [0.4, "#6d7d8c"], [0.75, "#d6e1ea"], [1, "#ffffff"]] : [[0, "#ffffff"], [0.3, "#d6e1ea"], [0.7, "#6d7d8c"], [1, "#24303b"]])}
    ${SV.lin(t + "m", 0, -1.6, 0, 1.6, lo ? [[0, "#1c252e"], [0.5, "#566676"], [1, "#d4dee8"]] : [[0, "#d4dee8"], [0.5, "#566676"], [1, "#1c252e"]])}
  </defs>
  <rect x="2.6" y="-1.15" width="11.2" height="2.3" rx=".6" fill="url(#$${t}b)" stroke="#1c252e" stroke-width=".3"/>
  <rect x="6.6" y="-1.3" width=".8" height="2.6" fill="#ffc83d"/>
  <rect x="12.6" y="-1.6" width="2" height="3.2" rx=".5" fill="#b08a3a" stroke="#3a2a08" stroke-width=".3"/>
  <ellipse cx="${GUN_SAND_TIP}" cy="0" rx=".4" ry="1" fill="#2a1e06"/>
  <path d="M1.6 -1.1 L2.6 -3.9 H7.6 L8.4 -1.1 Z" fill="url(#$${t}h)" stroke="#3a2a08" stroke-width=".3" stroke-linejoin="round"/>
  <g fill="#7a5a22" opacity=".7"><circle cx="3.6" cy="-2.6" r=".3"/><circle cx="5" cy="-1.9" r=".25"/><circle cx="6.3" cy="-2.9" r=".3"/><circle cx="7.1" cy="-1.8" r=".22"/><circle cx="4.4" cy="-3.3" r=".2"/></g>
  <path d="M2.9 -3.6 H7.3" stroke="#fff6d8" stroke-width=".35" stroke-linecap="round" opacity="${up(0.9, 0.5)}"/>
  <path d="M3 ${up(-0.75, 0.75)} H12.6" stroke="#ffffff" stroke-width=".3" stroke-linecap="round" opacity=".55"/>
  <rect x="-1.5" y="-1.5" width="3.8" height="3" rx=".8" fill="url(#$${t}m)" stroke="#c9d6e2" stroke-width=".35"/>
  <circle cx=".2" cy="0" r=".45" fill="#e8eef4"/>`;
}
defSVG("equip/gun_sand_one", [-2, -4.4, 17.4, 6.4], (args) => gunSandOne("s", !!args.lo), { canvas: true, dom: true });
defSVG("equip/gun_sand", [-2, -20, 17.4, 40], () =>
  `<g transform="translate(0 ${-GUN_SAND_ROOT_Y})">${gunSandOne("u", false)}</g><g transform="translate(0 ${GUN_SAND_ROOT_Y}) scale(1 -1)">${gunSandOne("l", true)}</g>`, { dom: true });
// 砂の弾 (原点 = 中心。+x が進む向き)
defSVG("fx/sand_grain", [-3, -2.2, 6, 4.4], `<defs>${SV.rad("g", -0.6, -0.7, 2.6, [[0, "#fff4cc"], [0.45, "#e0bf68"], [1, "#7a5a22"]])}</defs>
  <path d="M2.2 0C2 -1.3 .6 -1.7 -.6 -1.6C-1.9 -1.4 -2.4 -.5 -2.2 .4C-2 1.4 -.8 1.7 .4 1.6C1.6 1.4 2.3 .9 2.2 0Z" fill="url(#$g)" stroke="#3a2a08" stroke-width=".25"/>
  <circle cx=".6" cy=".5" r=".3" fill="#7a5a22" opacity=".7"/><circle cx="-.7" cy=".1" r=".22" fill="#7a5a22" opacity=".6"/>`, { canvas: true });
// 砂の弾が当たった所: 砂ぼこりが広がる
defSVG("fx/sand_puff", [-12, -12, 24, 24], () => {
  let blob = "", d = "";
  for (let k = 0; k < 12; k++){
    const a = k / 12 * Math.PI * 2, r = 6.4 + (k % 2 ? 1.8 : -0.4) + Math.sin(k * 1.7) * 0.8;
    blob += `${k ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)} `;
  }
  for (let k = 0; k < 8; k++){
    const a = (k + 0.5) / 8 * Math.PI * 2, r = 9 + (k % 3) * 0.8;
    d += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${0.6 + (k % 2) * 0.4}"/>`;
  }
  return `<defs>${SV.rad("p", -1, -1.5, 9, [[0, "#fff6d8", 0.9], [0.5, "#e0bf68", 0.7], [1, "#9a7630", 0.45]])}</defs>
  <path d="${blob}Z" fill="url(#$p)" stroke="#7a5a22" stroke-width=".5" stroke-linejoin="round"/>
  <g fill="#c9a24e">${d}</g>`;
}, { canvas: true });
defSVG("fx/sand_flash", [-4, -4, 8, 8], `<defs>${SV.rad("f", 0, 0, 4, [[0, "#ffffff"], [0.35, "#ffe9a8", 0.85], [1, "#c9a24e", 0]])}</defs><circle r="4" fill="url(#$f)"/>`, { canvas: true });

/* ---------- マッシュルームボム (ボム。ユーザーの指示) ----------
   土爆弾と同じ台 (bombRack) に、光るキノコ (素材のキノコと同じ青緑) を丸めたボムを2つ。笠の白い斑点・警告帯・毒の黄緑の起爆灯。
   爆発は胞子の煙 (fx/spore_burst)、そのあとに毒の胞子の雲 (fx/spore_cloud。半径 16 ≒ ボムの半径。描くときに広げる) */
function mushroomBall(t, r){
  const f = v => (v * r).toFixed(2);
  const spots = [[-0.45, -0.15, 0.2], [0.22, -0.52, 0.16], [0.5, 0.28, 0.18], [-0.1, 0.5, 0.14], [-0.6, 0.45, 0.1], [0.05, 0.05, 0.11]]
    .map(([x, y, q]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="#f4ffe8" opacity=".9"/>`).join("");
  return `<defs>
    ${SV.rad(t + "g", 0, 0, r * 1.15, [[0.75, "#3fd6c6", 0.45], [1, "#3fd6c6", 0]])}
    ${SV.rad(t + "m", -0.35 * r, -0.4 * r, r * 1.5, [[0, "#d8fff9"], [0.3, "#5fe6d6"], [0.72, "#1f9c90"], [1, "#073b36"]])}
  </defs>
  <circle r="${f(1.15)}" fill="url(#$${t}g)"/>
  <circle r="${r}" fill="url(#$${t}m)" stroke="#04221f" stroke-width="${f(0.12)}"/>
  ${spots}
  <path d="M${f(-0.95)} ${f(0.12)}Q0 ${f(0.38)} ${f(0.95)} ${f(-0.08)}" stroke="#ffc83d" stroke-width="${f(0.2)}" fill="none" opacity=".9"/>
  <circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.3)}" fill="#c9d6e2" stroke="#3a4652" stroke-width="${f(0.06)}"/>
  <circle cx="${f(0.42)}" cy="${f(-0.5)}" r="${f(0.14)}" fill="#c4f03c"/>
  ${SV.shine(`M${f(-0.62)} ${f(-0.3)}Q${f(-0.45)} ${f(-0.68)} ${f(-0.05)} ${f(-0.78)}`, f(0.16), 0.75)}`;
}
const mushroomInRack = (t, x) => `<g transform="translate(${x} 0) scale(${BOMB_IN_RACK})">${mushroomBall(t, BOMB_BALL_R)}</g>`;
defSVG("equip/bomb_mushroom", [-5.6, -5, 11.6, 10.4], () => bombRack("r") + mushroomInRack("a", -BOMB_RACK_X) + mushroomInRack("b", BOMB_RACK_X), { canvas: true, dom: true });
defSVG("equip/mushroom_ball", [-4, -4, 8, 8], mushroomBall("m", BOMB_BALL_R), { canvas: true, dom: true });
// 爆発: 胞子の煙がはじける (原点 = 爆発の中心。半径 16 ≒ ボムの半径)
defSVG("fx/spore_burst", [-20, -20, 40, 40], () => {
  let blob = "", d = "";
  for (let k = 0; k < 14; k++){
    const a = k / 14 * Math.PI * 2, r = 11 + (k % 2 ? 2.6 : -1) + Math.sin(k * 2.1) * 1.2;
    blob += `${k ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)} `;
  }
  for (let k = 0; k < 12; k++){
    const a = (k + 0.4) / 12 * Math.PI * 2 + Math.sin(k) * 0.2, r = 14.5 + (k % 3) * 1.3;
    d += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${0.9 + (k % 2) * 0.6}" fill="${k % 3 ? "#c4f03c" : "#9ff5ea"}"/>`;
  }
  return `<defs>${SV.rad("b", -2, -3, 15, [[0, "#f2fff0", 0.95], [0.35, "#7fe8c8", 0.85], [0.75, "#1f9c90", 0.75], [1, "#0a4a44", 0.5]])}</defs>
  <circle r="16.5" fill="none" stroke="#c4f03c" stroke-width="1.1" opacity=".45"/>
  <path d="${blob}Z" fill="url(#$b)" stroke="#0a4a44" stroke-width=".8" stroke-linejoin="round"/>
  ${d}
  <circle r="4.5" fill="#f4ffe8" opacity=".7"/>`;
}, { canvas: true });
// 毒の胞子の雲 (原点 = 雲の中心。半径 16 ≒ 毒が届く半径)。ふくらみと、ただよう胞子の粒
defSVG("fx/spore_cloud", [-20, -20, 40, 40], () => {
  let puffs = "", d = "";
  for (let k = 0; k < 7; k++){
    const a = k / 7 * Math.PI * 2 + 0.4, r = 8.5 + (k % 2) * 1.5;
    puffs += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${(6.5 + (k % 3) * 0.8).toFixed(1)}"/>`;
  }
  for (let k = 0; k < 18; k++){
    const a = k * 2.399, r = 3 + (k * 7 % 13);
    d += `<circle cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r="${0.45 + (k % 3) * 0.25}" fill="${k % 2 ? "#c4f03c" : "#e8fff8"}"/>`;
  }
  return `<defs>
    ${SV.rad("c", 0, 0, 17, [[0, "#9ff5ea", 0.55], [0.6, "#3fd6c6", 0.35], [1, "#3fd6c6", 0]])}
    ${SV.rad("p", 0, 0, 17, [[0, "#c4f03c", 0.35], [0.7, "#7fe8c8", 0.22], [1, "#1f9c90", 0]])}
  </defs>
  <circle r="17" fill="url(#$c)"/>
  <g fill="url(#$p)">${puffs}</g>
  ${d}`;
}, { canvas: true });
