"use strict";
/* =========================================================
   svg/sword-evo.js - 秘宝の進化の絵と、機体のそばの台座の光
   (ユーザーの指示: 秘宝はフラグメントで Lv100 まで強化・成長するごとにメインやサブの装備のように 3 段階で絵が進化する・
    付けたときの見た目を良くする)

     sword/<キー>_a1  Lv30 「刻印」 秘宝のうしろに 回る刻印の輪・握りのそばに浮かぶ 2 つの結晶・きらめき
     sword/<キー>_a2  Lv60 「双翼」 握りから 刃の羽の翼が 1 対・二重の刻印の輪・まわりを回る 3 つの宝玉・光のにじみ
     sword/<キー>_a3  Lv100「天輪」 うしろに 8 方へ伸びる光の筋と金の天輪・翼が 2 対 (金の縁)・4 つの宝玉・金の飾り
     fx/sw_mount      機体のそばに浮かぶ秘宝の足もとの魔法陣 (args.t = 進化の段 0〜3。段ごとに 刻印 → 二重の輪 → 六芒星 → 金の八芒星)
   - 進化の絵は、もとの絵 (js/svg/sword.js の SW_ART) をそのまま真ん中に置き、まわりに飾りを足して作る (40 個 × 3 段 = 120 個)。
     飾りの色は秘宝の色 (SW_ART_COL)。もとの絵の大きさ (viewBox) から飾りの大きさを決めるので、どの武器にも合う。
     viewBox は広げるが、原点 (握り) と 1 単位の大きさは同じ = 機体のそばでも同じ大きさに描ける (render/sword.js の SW_ART_K はもとの絵から)
   - 光は左上から・輪郭は暗い線・上の縁につや (描き方のきまり)。id は $ev… (もとの絵の id と重ねない)
   ========================================================= */

// 飾りの大きさ (もとの絵の半径 R に対して) と、広げた viewBox の倍率
const SWE_K = [1, 1.18, 1.34, 1.56];
const sweN = v => (+v).toFixed(2);
// 角度 a (度) で中心 (cx, cy) から r の点 "x y"
const swePt = (a, r, cx, cy) => `${sweN(cx + Math.cos(a * Math.PI / 180) * r)} ${sweN(cy + Math.sin(a * Math.PI / 180) * r)}`;
// 刻印の輪: 半径 r の円に、n 本の目盛り (長さ L) と、ひとつおきに小さな菱形
function sweRunes(cx, cy, r, n, L, col, w, a0){
  let d = "", g = "";
  for (let k = 0; k < n; k++){
    const a = (a0 || 0) + k * 360 / n;
    d += `M${swePt(a, r - L, cx, cy)}L${swePt(a, r + L * 0.4, cx, cy)}`;
    if (k % 2){ const m = a + 180 / n, s = L * 0.55; g += `M${swePt(m, r + s, cx, cy)}L${swePt(m + 4, r, cx, cy)}L${swePt(m, r - s, cx, cy)}L${swePt(m - 4, r, cx, cy)}Z`; }
  }
  return `<circle cx="${sweN(cx)}" cy="${sweN(cy)}" r="${sweN(r)}" fill="none" stroke="${col}" stroke-width="${sweN(w)}" opacity=".75"/>`
    + `<path d="${d}" stroke="${col}" stroke-width="${sweN(w * 0.8)}" stroke-linecap="round" opacity=".85"/>`
    + (g ? `<path d="${g}" fill="${col}" opacity=".9"/>` : "");
}
// 刃の羽 1 枚 (原点から向き a 度へ長さ L・幅 w)。左右非対称の木の葉の形
function sweFeather(a, L, w, ox, oy){
  const r = a * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), px = -sa, py = ca;
  const tx = ox + ca * L, ty = oy + sa * L, mx = ox + ca * L * 0.5, my = oy + sa * L * 0.5;
  return `M${sweN(ox)} ${sweN(oy)}Q${sweN(mx + px * w)} ${sweN(my + py * w)} ${sweN(tx)} ${sweN(ty)}Q${sweN(mx - px * w * 0.45)} ${sweN(my - py * w * 0.45)} ${sweN(ox)} ${sweN(oy)}Z`;
}
// 翼 (上と下の 1 対)。羽 n 枚を a0 度から da 度ずつ広げる (上の翼。下は鏡写し)
function sweWing(ox, oy, L, w, n, a0, da, fill, ink, iw, trim){
  let up = "", dn = "", rib = "";
  for (let k = 0; k < n; k++){
    const a = a0 + k * da, l = L * (1 - k * 0.16), ww = w * (1 - k * 0.1);
    up += sweFeather(a, l, ww, ox, oy); dn += sweFeather(-a, l, -ww, ox, -oy);
    rib += `M${sweN(ox)} ${sweN(oy)}L${swePt(a, l * 0.82, ox, oy)}M${sweN(ox)} ${sweN(-oy)}L${swePt(-a, l * 0.82, ox, -oy)}`;
  }
  return `<path d="${up}${dn}" fill="${fill}" stroke="${ink}" stroke-width="${sweN(iw)}" stroke-linejoin="round"/>`
    + `<path d="${rib}" stroke="${trim || "#ffffff"}" stroke-width="${sweN(iw * 0.7)}" opacity=".7" stroke-linecap="round"/>`;
}
// 宝玉 (小さな菱形の結晶)
const sweGem = (x, y, r, fill, ink, iw) => `<path d="M${sweN(x)} ${sweN(y - r)}L${sweN(x + r * 0.72)} ${sweN(y)}L${sweN(x)} ${sweN(y + r)}L${sweN(x - r * 0.72)} ${sweN(y)}Z" fill="${fill}" stroke="${ink}" stroke-width="${sweN(iw)}" stroke-linejoin="round"/>`
  + `<path d="M${sweN(x - r * 0.3)} ${sweN(y - r * 0.4)}L${sweN(x)} ${sweN(y - r * 0.78)}" stroke="#ffffff" stroke-width="${sweN(iw * 0.9)}" stroke-linecap="round" opacity=".9"/>`;
// 4 方向のきらめき
const sweTw = (x, y, r, c, a) => `<path d="M${sweN(x)} ${sweN(y - r)}L${sweN(x + r * 0.22)} ${sweN(y - r * 0.22)}L${sweN(x + r)} ${sweN(y)}L${sweN(x + r * 0.22)} ${sweN(y + r * 0.22)}L${sweN(x)} ${sweN(y + r)}L${sweN(x - r * 0.22)} ${sweN(y + r * 0.22)}L${sweN(x - r)} ${sweN(y)}L${sweN(x - r * 0.22)} ${sweN(y - r * 0.22)}Z" fill="${c || "#ffffff"}" opacity="${a || 0.95}"/>`;
// 光の筋 (n 方へ細く伸びる星形)
function sweBurst(cx, cy, r0, r1, n, a0){
  let d = "";
  for (let k = 0; k < n * 2; k++) d += (k ? "L" : "M") + swePt((a0 || 0) + k * 180 / n, k % 2 ? r1 : r0, cx, cy);
  return d + "Z";
}

/* 進化の段 t (1〜3) の絵の本文。key = 秘宝のキー / vb = もとの viewBox / body = もとの絵 */
function swordEvoBody(key, vb, body, args, t){
  const col = SW_ART_COL[key], [x0, y0, w, h] = vb, cx = x0 + w / 2, cy = y0 + h / 2, R = Math.max(w, h) / 2, u = R / 20;
  const gold = "#ffd60a", ink = col[2];
  let back = "", front = "";
  const defs = SV.radBox("eva", [[0, `rgb(${col[3]})`, 0.5], [0.5, `rgb(${col[3]})`, 0.18], [1, `rgb(${col[3]})`, 0]])
    + SV.lin("evw", cx - R, cy - R, cx + R * 0.2, cy + R * 0.6, [[0, "#ffffff"], [0.35, col[0]], [0.75, col[1]], [1, ink]])
    + SV.lin("evg", -4 * u, -4 * u, 4 * u, 4 * u, [[0, "#ffffff"], [0.4, col[1]], [1, ink]])
    + SV.radBox("evs", [[0, "#ffffff", 0.95], [0.35, t >= 3 ? gold : col[0], 0.55], [1, col[1], 0]])
    + SV.lin("evh", cx, cy - R, cx, cy + R, [[0, "#fff6c8"], [0.45, gold], [1, "#a8700a"]]);
  // にじむ光 (段が上がるほど大きく)
  back += `<ellipse cx="${sweN(cx)}" cy="${sweN(cy)}" rx="${sweN(R * (0.95 + t * 0.12))}" ry="${sweN(R * (0.95 + t * 0.12))}" fill="url(#$eva)"/>`;
  if (t >= 3){   // 天輪: 8 方への光の筋と金の輪
    back += `<path d="${sweBurst(cx, cy, R * 1.5, R * 0.16, 8, -90)}" fill="url(#$evs)" opacity=".85"/>`;
    back += `<path d="${sweBurst(cx, cy, R * 1.12, R * 0.12, 8, -67.5)}" fill="url(#$evs)" opacity=".6"/>`;
  }
  // 刻印の輪
  back += sweRunes(cx, cy, R * 1.02, t >= 2 ? 16 : 12, 1.6 * u, t >= 3 ? gold : col[0], 0.7 * u, t * 7);
  if (t >= 2) back += sweRunes(cx, cy, R * 0.84, 8, 1.2 * u, col[1], 0.55 * u, 22.5);
  if (t >= 3) back += `<circle cx="${sweN(cx)}" cy="${sweN(cy)}" r="${sweN(R * 1.2)}" fill="none" stroke="url(#$evh)" stroke-width="${sweN(1.6 * u)}"/>`
    + `<circle cx="${sweN(cx)}" cy="${sweN(cy)}" r="${sweN(R * 1.2)}" fill="none" stroke="#fff6c8" stroke-width="${sweN(0.5 * u)}" stroke-dasharray="${sweN(1.2 * u)} ${sweN(2.4 * u)}"/>`;
  // 翼 (握りから後ろへ)
  if (t >= 2){
    const L = R * (t >= 3 ? 1.05 : 0.86), ww = 3.6 * u;
    back += sweWing(0, -1.2 * u, L, ww, 3, -150, -22, "url(#$evw)", ink, 0.7 * u, t >= 3 ? gold : "#ffffff");
    if (t >= 3) back += sweWing(-2 * u, -0.6 * u, L * 0.7, ww * 0.8, 3, -122, -20, "url(#$evw)", ink, 0.6 * u, gold);
  }
  // 宝玉 (まわりを囲む)
  const gn = t === 1 ? 2 : t === 2 ? 3 : 4;
  for (let k = 0; k < gn; k++){
    const a = t === 1 ? (k ? 135 : -135) : -90 + k * 360 / gn + 45, r = t === 1 ? R * 0.55 : R * 1.02;
    const gx = t === 1 ? Math.cos(a * Math.PI / 180) * r * 0.5 : cx + Math.cos(a * Math.PI / 180) * r;
    const gy = t === 1 ? Math.sin(a * Math.PI / 180) * r : cy + Math.sin(a * Math.PI / 180) * r;
    front += sweGem(gx, gy, (t >= 3 ? 2.6 : 2.2) * u, "url(#$evg)", ink, 0.55 * u);
  }
  // 金の飾り (握りのまわりの弧) と、きらめき
  if (t >= 3) front += `<path d="M${swePt(-140, 4.6 * u, 0, 0)}A${sweN(4.6 * u)} ${sweN(4.6 * u)} 0 0 1 ${swePt(-40, 4.6 * u, 0, 0)}M${swePt(140, 4.6 * u, 0, 0)}A${sweN(4.6 * u)} ${sweN(4.6 * u)} 0 0 0 ${swePt(40, 4.6 * u, 0, 0)}" fill="none" stroke="${gold}" stroke-width="${sweN(1.1 * u)}" stroke-linecap="round"/>`;
  front += sweTw(cx + R * 0.78, cy - R * 0.66, 2.6 * u, "#ffffff") + sweTw(cx - R * 0.7, cy + R * 0.72, 1.8 * u, t >= 3 ? "#fff2a8" : col[0]);
  if (t >= 2) front += sweTw(cx + R * 0.2, cy + R * 0.98, 2 * u, t >= 3 ? gold : "#ffffff", 0.9);
  return `<defs>${defs}</defs>${back}<g>${body(args)}</g>${front}`;
}
// 広げた viewBox (原点はそのまま・まん中はもとの絵のまん中)
function swordEvoVB(vb, t){
  const [x0, y0, w, h] = vb, cx = x0 + w / 2, cy = y0 + h / 2, R = Math.max(w, h) / 2 * SWE_K[t];
  return [Math.floor(cx - R), Math.floor(cy - R), Math.ceil(R * 2) + 1, Math.ceil(R * 2) + 1];
}
Object.keys(SW_ART).forEach(key => {
  const [vb, body] = SW_ART[key];
  defAwake("sword/" + key, [1, 2, 3].map(t => swordEvoVB(vb, t)), (args, t) => swordEvoBody(key, vb, body, args, t), { canvas: true, dom: true });
});

/* 機体のそばの台座の魔法陣 (半径 20。白い線で、下に置く秘宝の色の光が透ける)。t = 進化の段 0〜3 */
defSVG("fx/sw_mount", [-22, -22, 44, 44], args => {
  const t = args.t | 0, gold = "#ffd60a";
  let s = `<defs>${SV.radBox("m", [[0, "#ffffff", 0.32], [0.7, "#ffffff", 0.08], [1, "#ffffff", 0]])}</defs>`
    + `<circle r="19" fill="url(#$m)"/>`
    + sweRunes(0, 0, 18, 8 + t * 4, 2, t >= 3 ? gold : "#ffffff", 0.9, 0);
  if (t >= 1) s += `<circle r="13.5" fill="none" stroke="#ffffff" stroke-width=".7" stroke-dasharray="2.4 1.6" opacity=".8"/>`;
  if (t >= 2) s += `<path d="${[0, 1].map(q => [0, 1, 2].map(k => (k ? "L" : "M") + swePt(-90 + q * 60 + k * 120, 12.6, 0, 0)).join("") + "Z").join("")}" fill="none" stroke="#ffffff" stroke-width=".8" stroke-linejoin="round" opacity=".85"/>`;
  if (t >= 3) s += `<path d="${sweBurst(0, 0, 10.6, 3.2, 8, -90)}" fill="${gold}" opacity=".55"/><circle r="21" fill="none" stroke="${gold}" stroke-width="1" opacity=".9"/>`;
  return s + `<circle r="2.2" fill="#ffffff" opacity=".9"/>`;
}, { canvas: true });
