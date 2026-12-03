"use strict";
/* =========================================================
   svg/kit.js - SVG アセットの土台 (BISH のグラフィックは全部ここを通す)

   ■ 登録
     defSVG("種類/キー", [x, y, w, h], 本文, { canvas, dom })
       - 名前は "mat/grass" "ui/clock" "ship/body" "equip/drill_starter" のように 種類/キー
       - 本文は文字列か、(args) => 文字列 (コマ違い・色違いなど引数で変わる絵)
       - 本文の中の id は必ず「$名前」と書く:  <linearGradient id="$body"> … fill="url(#$body)"
         使う場所ごとに自動で一意な id に置き換わるので、何百個並べても id が衝突しない
       - <text> は使わない (キャンバスに焼くとフォントが無い)。外部ファイルの参照もしない
       - 1アセットは 12KB まで (tools/check.js が確かめる)

   ■ 使い方は3通り (どれも重くならない使い方だけを用意している)
     svgUse(name, cls)          DOM に置く。<use> で共有のシンボルを指すだけなので、何個並べても軽い (アイコン・カード)
     svgInline(name, cls, args) DOM に中身ごと置く。アニメーションを止めたり、引数で絵を変えたいとき (HUD の回るドリル)
     svgBake(name, maxScale, args, key)
                                キャンバス用。初めて呼ばれたときに解像度の段 (ミップ) ごとに1回だけ画像へ焼き、
                                以後は同じものを返す。毎フレームの描画は焼いた画像の drawImage だけ (render/art.js)

   ■ 描き方のきまり (見た目をそろえるため)
     - 光は左上から。面は上が明るく下が暗いグラデーション (SV.lin)、輪郭は素材色を暗くした線
     - アイコン (mat/*, ui/*) は 48x48。地面の影 SV.ground()、つや SV.shine() を使う
     - 色は素材色 (data/materials.js) と揃える
   ========================================================= */

const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_ASSETS = Object.create(null);   // name -> { name, vb, body, opts }

function defSVG(name, vb, body, opts){
  if (SVG_ASSETS[name]) console.warn("defSVG: 同じ名前が2回登録された", name);
  SVG_ASSETS[name] = { name, vb, body, opts: opts || {} };
}
const svgHas = name => !!SVG_ASSETS[name];
/* 覚醒の段の絵 (ユーザーの指示: 覚醒 3・6・最大 で装備の見た目が大きく変わる)。段 t の絵の名前 = もとの名前 + AWK_SUFFIX[t]
   defAwake(name, vbs, body, opts): name + "_a1" / "_a2" / "_a3" を登録する。vbs = 段ごとの viewBox [段1, 段2, 段3]、body(args, 段) */
const AWK_SUFFIX = ["", "_a1", "_a2", "_a3"];
function defAwake(name, vbs, body, opts){
  for (let t = 1; t <= 3; t++) defSVG(name + AWK_SUFFIX[t], vbs[t - 1], args => body(args || {}, t), opts);
}
const svgVB = a => a.vb.join(" ");
const svgPrefix = (name, extra) => "s_" + name.replace(/[^A-Za-z0-9]/g, "_") + (extra === undefined ? "" : "_" + extra);

// 本文を作る ($名前 → 接頭辞付きの id)
function svgBody(name, prefix, args){
  const a = SVG_ASSETS[name];
  if (!a){ console.warn("svg: 未登録のアセット", name); return ""; }
  const raw = typeof a.body === "function" ? a.body(args || {}) : a.body;
  return raw.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, id) => prefix + "-" + id);
}

/* ---------- DOM: 共有シンボル (<use>) ----------
   隠しの <svg> (スプライト) に、使われたアセットだけ <symbol> として1回ずつ入れる。
   display:none にするとグラデーションが描かれないブラウザがあるので、大きさ 0 にして隠す */
let svgSprite = null;
const svgSymbols = new Set();
function svgEnsureSymbol(name){
  if (svgSymbols.has(name)) return true;
  const a = SVG_ASSETS[name];
  if (!a || typeof DOMParser === "undefined" || !document.createElementNS) return false;
  svgSymbols.add(name);
  if (!svgSprite){
    svgSprite = document.createElementNS(SVG_NS, "svg");
    svgSprite.setAttribute("aria-hidden", "true");
    svgSprite.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
    document.body.insertBefore(svgSprite, document.body.firstChild);
  }
  const id = svgPrefix(name);
  const doc = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}"><symbol id="${id}" viewBox="${svgVB(a)}">${svgBody(name, id)}</symbol></svg>`, "image/svg+xml");
  const sym = doc.querySelector("symbol");
  if (!sym || doc.querySelector("parsererror")){ console.warn("svg: 壊れた SVG", name); return false; }
  svgSprite.appendChild(document.importNode(sym, true));
  return true;
}
function svgUse(name, cls){
  const a = SVG_ASSETS[name];
  if (!a){ console.warn("svg: 未登録のアセット", name); return ""; }
  svgEnsureSymbol(name);
  // <use> の位置と大きさを viewBox にそろえる (省くと原点 (0, 0) に置かれ、viewBox が負から始まる絵 (装備など) がずれて切れる)
  const [x, y, w, h] = a.vb;
  return `<svg class="${cls || ""}" viewBox="${svgVB(a)}" aria-hidden="true"><use href="#${svgPrefix(name)}" x="${x}" y="${y}" width="${w}" height="${h}"/></svg>`;
}

/* ---------- DOM: 中身ごと置く ---------- */
let svgInlineN = 0;
function svgInline(name, cls, args){
  const a = SVG_ASSETS[name];
  if (!a){ console.warn("svg: 未登録のアセット", name); return ""; }
  return `<svg class="${cls || ""}" viewBox="${svgVB(a)}" aria-hidden="true">${svgBody(name, svgPrefix(name, ++svgInlineN), args)}</svg>`;
}
// 複数のアセットを1枚の <svg> に重ねる (機体 + 装備など)。parts: [{ name, args, transform }]
function svgCompose(vb, parts, cls, style){
  const n = ++svgInlineN;
  const inner = parts.map((p, k) => {
    const body = svgBody(p.name, svgPrefix(p.name, n + "_" + k), p.args);
    return p.transform ? `<g transform="${p.transform}">${body}</g>` : body;
  }).join("");
  return `<svg class="${cls || ""}" viewBox="${vb.join(" ")}" aria-hidden="true"${style ? ` style="${style}"` : ""}>${inner}</svg>`;
}

/* ---------- キャンバス: 解像度の段ごとに1回だけ焼く ---------- */
const SVG_MAXPX = 512;                         // 1枚の最大ピクセル (メモリの上限)
const SVG_BAKED = new Map();                   // key -> 焼いたアート
const svgStats = { sprites: 0, bytes: 0, bakeMs: 0 };
function svgBake(name, maxScale, args, key){
  const k = name + "|" + maxScale + "|" + (key !== undefined ? key : JSON.stringify(args || {}));
  let A = SVG_BAKED.get(k);
  if (A) return A;
  const a = SVG_ASSETS[name];
  if (!a){ console.warn("svg: 未登録のアセット", name); }
  A = svgBakeMarkup(a ? a.vb : [0, 0, 1, 1], maxScale, a ? svgBody(name, "b", args) : "");
  SVG_BAKED.set(k, A);
  return A;
}
// vb の絵を、最大倍率 maxScale から 1/2 ずつの段で焼く (小さく描くときにギザギザにならないように)
function svgBakeMarkup(vb, maxScale, inner){
  const t0 = performance.now();
  const [x0, y0, w, h] = vb;
  const top = Math.min(maxScale, SVG_MAXPX / Math.max(w, h));
  const lv = [], sc = [];
  for (let s = top; ; s /= 2){
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    lv.push(c); sc.push(s);
    svgStats.bytes += c.width * c.height * 4;
    if (Math.max(w, h) * s < 24) break;
  }
  svgStats.sprites++;
  const A = { x0, y0, w, h, lv, sc, ready: false };
  const img = new Image();
  img.onload = () => {
    for (const c of lv){ const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); }
    A.ready = true;
  };
  img.onerror = () => {   // 万一 SVG を読めない環境: 目印の丸だけ描いて、消えるのだけは避ける
    console.warn("svg: 焼けなかった", vb);
    for (const c of lv){ const g = c.getContext("2d"), r = Math.min(c.width, c.height) * 0.3; g.fillStyle = "#cfe6ff"; g.beginPath(); g.arc(-x0 / w * c.width, -y0 / h * c.height, r, 0, 7); g.fill(); }
    A.ready = true;
  };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    `<svg xmlns="${SVG_NS}" viewBox="${x0} ${y0} ${w} ${h}" width="${lv[0].width}" height="${lv[0].height}">${inner}</svg>`);
  svgStats.bakeMs += performance.now() - t0;
  return A;
}

/* ---------- 部品 (本文の中で呼ぶ。id は必ず "$名前") ---------- */
const svgStops = st => st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("");
const SV = {
  // 線形グラデーション (座標は絵の座標系)
  lin: (id, x1, y1, x2, y2, stops) => `<linearGradient id="$${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${svgStops(stops)}</linearGradient>`,
  // 放射グラデーション
  rad: (id, cx, cy, r, stops) => `<radialGradient id="$${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${svgStops(stops)}</radialGradient>`,
  // 放射グラデーション (塗る図形の外接矩形が基準。同じ光をいくつもの小さな図形に使うとき)
  radBox: (id, stops) => `<radialGradient id="$${id}" cx=".5" cy=".5" r=".5">${svgStops(stops)}</radialGradient>`,
  // ぼかし (光のにじみ)
  blur: (id, sd) => `<filter id="$${id}" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="${sd}"/></filter>`,
  // 上から下へ 明るい→暗い の3色グラデーション (面の基本)
  face: (id, y1, y2, hi, mid, lo) => SV.lin(id, 0, y1, 0, y2, [[0, hi], [0.5, mid], [1, lo]]),
  // アイコンの地面の影 (48x48 の下のほう)
  ground: (rx, a) => `<ellipse cx="24" cy="42.6" rx="${rx || 15}" ry="3.1" fill="#000" opacity="${a || 0.38}"/>`,
  // つや (白い小さな弧)
  shine: (d, w, a) => `<path d="${d}" stroke="#ffffff" stroke-width="${w || 1.4}" stroke-linecap="round" fill="none" opacity="${a || 0.75}"/>`,
};
// 線対称 (上下反転): パスの y を反転する。M/L の座標の組だけのパスに使う
const svgMirrorY = d => d.replace(/(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g, (m, x, y) => `${x} ${-parseFloat(y)}`);
