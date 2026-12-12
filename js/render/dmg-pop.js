"use strict";
/* =========================================================
   render/dmg-pop.js - 与ダメージの数字 (ブロックに当てるたびに、そのブロックから数字が跳ねて消える)

   数千個が一度に出ても重くならない作り:
   - 数字は型付き配列のリング (POP_CAP 個) に書くだけ。出すのは O(1) で、新しい配列やオブジェクトを作らない。
     あふれたら古いものから上書きする (同時に描くのは最大 POP_CAP 個)
   - 位置・大きさ・濃さは「出た時刻」から計算する (毎フレームの更新処理は無い)
   - 文字を毎フレーム fillText しない。初めて出すときに「字の表」(0〜9 . K M B T Q a i) を色ごとに1回だけ焼く。
     さらに数字の並び (例 "12" の白) を「札」に焼いて取っておく (POP_SLOTS 枚。長く使っていない札から入れ替える)
     → 数字1つは drawImage 1回。札が足りないフレーム (別々の数字が多すぎる) だけ、字の表から1字ずつ描く
   - 画面の外は描かない
   書き方は util.js の fmt と同じ (1万以上は 12.3K など。カンマは付けない)
   色は武器の種類ごと (data/equipment.js の EQUIP_KINDS の pop)。出すのは game/drill.js の damageBlock
   ========================================================= */

const POP_CAP = 1024;          // 同時に出せる数 (2 の累乗)
const POP_MASK = POP_CAP - 1;
const POP_LIFE = 650;          // 出てから消えるまで (ms)
const POP_IN = 150;            // 跳ねて元の大きさに落ち着くまで (ms)
const POP_H = 27;              // 数字の札の高さ (CSS px。ズーム 1 のとき。字そのものはこの約半分)
const POP_RISE = 30;           // 消えるまでに上がる高さ (CSS px)
const POP_DRIFT = 12;          // 横に流れる幅 (CSS px)
const POP_GLYPHS = "0123456789.KMBTQai";
const POP_UNIT = [[], [11], [12], [13], [14], [15, 16], [15, 17]];   // fmt の単位 "", K, M, B, T, Qa, Qi (字の番号)
const POP_FONT = '800 32px "Avenir Next","Arial Black","Segoe UI","Hiragino Sans",system-ui,sans-serif';
const POP_GF = 32, POP_PAD = 5, POP_GH = 48, POP_BASE = 34;   // 焼く字の大きさ・横の余白・1段の高さ・字の下端 (焼いた px)
const POP_STYLES = 32;         // 色の段の上限 (札のキー = 字の並び × 32 + 色の段)
const POP_SLOTS = 192, POP_SW = 176, POP_COLS = 8;              // 札の枚数 (よく出る数 × 色が収まるように)・1枚の幅 (焼いた px)・並べる列

// 出ている数字 (リング。古い順に head - len 〜 head - 1)
const dmgPop = {
  x: new Float32Array(POP_CAP), y: new Float32Array(POP_CAP),   // 出た場所 (ワールド座標)
  dx: new Float32Array(POP_CAP),                                // 横に流れる向きと幅 (-1〜1)
  t: new Float64Array(POP_CAP),                                 // 出た時刻 (ms)
  v: new Float64Array(POP_CAP),                                 // 与ダメージ
  key: new Float64Array(POP_CAP),                               // 札のキー (字の並び と 色)
  big: new Uint8Array(POP_CAP),                                 // 1 = とどめ (ブロックを壊した一撃。大きく出す)
  head: 0, len: 0,
  total: 0,                                                     // これまでに出した数 (点検用)
};

// 武器の種類 → 色の段 (EQUIP_KINDS の順)
const POP_KINDS = Object.keys(EQUIP_KINDS);
const POP_STYLE = {};
POP_KINDS.forEach((k, n) => { POP_STYLE[k] = n; });

/* ---------- 数 → 字の並び (POP_G に書く。使い回す) ---------- */
const POP_G = new Uint8Array(8);
// 0 以上の整数 w の各桁を POP_G[n] から書き、書き終えた位置を返す
function popDigits(w, n){
  let p = 1;
  while (p * 10 <= w) p *= 10;
  for (; p >= 1; p /= 10) POP_G[n++] = Math.floor(w / p) % 10;
  return n;
}
// fmt と同じ書き方 (カンマなし)。字の数を返す
function popGlyphs(v){
  if (!(v > 0)) v = 0;
  if (v < 10000) return popDigits(Math.floor(v), 0);
  if (v > 9.99e20) v = 9.99e20;
  let u = 0, n;
  while (v >= 1000 && u < POP_UNIT.length - 1){ v /= 1000; u++; }
  if (v < 100){ const d = Math.round(v * 10); n = popDigits(Math.floor(d / 10), 0); POP_G[n++] = 10; POP_G[n++] = d % 10; }
  else n = popDigits(Math.floor(v), 0);
  const U = POP_UNIT[u];
  for (let k = 0; k < U.length; k++) POP_G[n++] = U[k];
  return n;
}
// 字の並び (POP_G の n 字) と色の段 → 札のキー (1字を 19 進の1桁に。下 4 ビットが色)
function popKeyOf(n, style){
  let k = 0;
  for (let j = 0; j < n; j++) k = k * 19 + POP_G[j] + 1;
  return k * POP_STYLES + style;
}
// 札のキー → POP_G に字の並びを戻し、字の数を返す (色の段は key % POP_STYLES)
function popDecode(key){
  let k = Math.floor(key / POP_STYLES), n = 0;
  while (k > 0){ POP_G[n++] = k % 19 - 1; k = Math.floor(k / 19); }
  for (let a = 0, b = n - 1; a < b; a++, b--){ const t = POP_G[a]; POP_G[a] = POP_G[b]; POP_G[b] = t; }
  return n;
}

/* ---------- 出す (game/drill.js の damageBlock から。1回当てるごとに1つ) ----------
   i = ブロックのセル / v = 与ダメージ / kind = 武器の種類 (EQUIP_KINDS のキー) / kill = その一撃で壊した */
function spawnDmgPop(i, v, kind, kill, now){
  spawnDmgPopAt(g2w(i % D) + BS * (0.5 + (Math.random() - 0.5) * 0.6), g2w((i / D) | 0) + BS * (0.4 + (Math.random() - 0.5) * 0.4), v, kind, kill, now);
}
// ワールド座標 (x, y) から出す (ブロックでないもの: 宇宙基地の大水晶。game/crystal.js)
function spawnDmgPopAt(x, y, v, kind, kill, now){
  const P = dmgPop, k = P.head;
  P.head = (k + 1) & POP_MASK;
  if (P.len < POP_CAP) P.len++;
  P.x[k] = x; P.y[k] = y;
  P.dx[k] = Math.random() * 2 - 1;
  P.t[k] = now; P.v[k] = v; P.big[k] = kill ? 1 : 0;
  P.key[k] = popKeyOf(popGlyphs(v), POP_STYLE[kind] | 0);
  P.total++;
}

/* ---------- 字の表と札 (初めて数字を描くときに焼く) ---------- */
let popGlyphCv = null, popStripCv = null, popStripG = null;
const popGX = new Float32Array(POP_GLYPHS.length);   // 字の表での x
const popGW = new Float32Array(POP_GLYPHS.length);   // 字の表での幅 (縁取りの余白込み)
const popGA = new Float32Array(POP_GLYPHS.length);   // 並べるときの送り
function popBake(){
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  g.font = POP_FONT;
  let x = 0;
  for (let k = 0; k < POP_GLYPHS.length; k++){
    const w = Math.ceil(g.measureText(POP_GLYPHS[k]).width || POP_GF * 0.62);
    popGX[k] = x; popGW[k] = w + POP_PAD * 2; popGA[k] = w + 1; x += popGW[k] + 2;
  }
  cv.width = Math.ceil(x); cv.height = POP_GH * POP_KINDS.length;
  g.font = POP_FONT; g.textBaseline = "alphabetic"; g.lineJoin = "round";
  for (let s = 0; s < POP_KINDS.length; s++){
    const c = EQUIP_KINDS[POP_KINDS[s]].pop || ["#ffffff", "#d8d8d8", "#000000"], by = s * POP_GH + POP_BASE;
    const gr = g.createLinearGradient(0, by - POP_GF * 0.72, 0, by);   // 光は上から: 上が明るい
    gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]);
    for (let k = 0; k < POP_GLYPHS.length; k++){
      const ch = POP_GLYPHS[k], gx = popGX[k] + POP_PAD;
      g.lineWidth = 7; g.strokeStyle = "rgba(0,0,0,.45)"; g.strokeText(ch, gx, by + 2.5);   // 落ち影
      g.lineWidth = 6; g.strokeStyle = c[2]; g.strokeText(ch, gx, by);                      // 縁取り
      g.fillStyle = gr; g.fillText(ch, gx, by);
    }
  }
  popGlyphCv = cv;
  popStripCv = document.createElement("canvas");
  popStripCv.width = POP_SW * POP_COLS; popStripCv.height = POP_GH * Math.ceil(POP_SLOTS / POP_COLS);
  popStripG = popStripCv.getContext("2d");
}
// 字の並び (POP_G の n 字・色の段 style) を、左上 (x, y) から s 倍で並べて描く
function popPutGlyphs(g, n, style, x, y, s){
  const sy = style * POP_GH;
  for (let j = 0; j < n; j++){
    const c = POP_G[j];
    g.drawImage(popGlyphCv, popGX[c], sy, popGW[c], POP_GH, x, y, popGW[c] * s, POP_GH * s);
    x += popGA[c] * s;
  }
}
// 字の並び (POP_G の n 字) の幅 (焼いた px)
function popWidth(n){
  let w = POP_PAD * 2 - 1;
  for (let j = 0; j < n; j++) w += popGA[POP_G[j]];
  return w;
}

const popSlotKey = new Float64Array(POP_SLOTS).fill(-1);   // 札に焼いてあるキー (-1 = 空き)
const popSlotUse = new Uint32Array(POP_SLOTS);             // 札を最後に使ったフレーム
const popSlotW = new Float32Array(POP_SLOTS);              // 札の幅 (焼いた px)
const popSlotOf = new Map();                               // キー → 札の番号
let popFrame = 1;
// キーの札の番号 (無ければ、いちばん長く使っていない札に焼く)。このフレームで全部の札を使っていたら -1
function popSlot(key){
  let s = popSlotOf.get(key);
  if (s === undefined){
    s = 0;
    for (let k = 1; k < POP_SLOTS; k++) if (popSlotUse[k] < popSlotUse[s]) s = k;
    if (popSlotUse[s] === popFrame) return -1;
    if (popSlotKey[s] >= 0) popSlotOf.delete(popSlotKey[s]);
    popSlotKey[s] = key; popSlotOf.set(key, s);
    const n = popDecode(key), x = (s % POP_COLS) * POP_SW, y = ((s / POP_COLS) | 0) * POP_GH;
    popStripG.clearRect(x, y, POP_SW, POP_GH);
    popPutGlyphs(popStripG, n, key % POP_STYLES, x, y, 1);
    popSlotW[s] = Math.min(POP_SW, popWidth(n));
  }
  popSlotUse[s] = popFrame;
  return s;
}

/* ---------- 描く (render/draw.js の最後) ----------
   跳ねる: 小さく出て一瞬大きくなり、すぐ元の大きさに落ち着く。上がりながら横に流れ、最後は縮みながら消える */
function drawDmgPops(now){
  const P = dmgPop;
  let start = (P.head - P.len) & POP_MASK;
  while (P.len > 0 && now - P.t[start] >= POP_LIFE){ start = (start + 1) & POP_MASK; P.len--; }   // 古い順に並んでいるので先頭から落とす
  perf.pops = 0;
  if (!P.len) return;
  if (!popGlyphCv) popBake();
  popFrame++;
  const zk = clamp(0.5 + 0.5 * zoom, 0.6, 1.25), base = POP_H * zk / POP_GH, rise = POP_RISE * zk, drift = POP_DRIFT * zk;
  let drawn = 0, alpha = 1;
  ctx.globalAlpha = 1;
  for (let k = 0, i = start; k < P.len; k++, i = (i + 1) & POP_MASK){
    const ms = now - P.t[i];
    if (ms < 0 || ms >= POP_LIFE) continue;
    const a = ms / POP_LIFE, ea = 1 - (1 - a) * (1 - a) * (1 - a);
    const x = toScreenX(P.x[i]) + P.dx[i] * drift * ea, y = toScreenY(P.y[i]) - rise * ea;
    if (x < -120 || x > CW + 120 || y < -60 || y > CH + 60) continue;
    const u = ms < POP_IN ? ms / POP_IN - 1 : 0, fade = a > 0.55 ? (a - 0.55) / 0.45 : 0;
    const s = base * (0.3 + 0.7 * (1 + 5 * u * u * u + 4 * u * u)) * (1 - 0.3 * fade) * (P.big[i] ? 1.3 : 1);
    const al = 1 - fade * fade;
    if (al !== alpha) ctx.globalAlpha = alpha = al;
    const key = P.key[i], slot = popSlot(key);
    if (slot >= 0){
      const w = popSlotW[slot];
      ctx.drawImage(popStripCv, (slot % POP_COLS) * POP_SW, ((slot / POP_COLS) | 0) * POP_GH, w, POP_GH,
        x - w * s / 2, y - POP_GH * s / 2, w * s, POP_GH * s);
    } else {
      const n = popDecode(key);
      popPutGlyphs(ctx, n, key % POP_STYLES, x - popWidth(n) * s / 2, y - POP_GH * s / 2, s);
    }
    drawn++;
  }
  ctx.globalAlpha = 1;
  perf.pops = drawn;
}
