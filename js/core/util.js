"use strict";
/* =========================================================
   core/util.js - 共通の小道具 (DOM 取得・数値表示・乱数とノイズ)
   ========================================================= */

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

// タッチ主体の端末か (スマホ / タブレット)
const TOUCH_UI = (window.matchMedia && matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0;

// 入力欄にフォーカスがあるときはゲームのキー操作を止める
const isTypingTarget = e => {
  const t = e && e.target, tag = t && t.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(t && t.isContentEditable);
};

// 数値表示: 1万未満はカンマ区切り、それ以上は K / M / B / T
const FMT_UNITS = ["", "K", "M", "B", "T", "Qa", "Qi"];
function fmt(n){
  if (!isFinite(n)) return "0";
  const sign = n < 0 ? "-" : "";
  n = Math.abs(n);
  if (n < 10000) return sign + Math.floor(n).toLocaleString("en-US");
  let u = 0;
  while (n >= 1000 && u < FMT_UNITS.length - 1){ n /= 1000; u++; }
  return sign + (n < 100 ? n.toFixed(1) : Math.floor(n)) + FMT_UNITS[u];
}
// 小数を少しだけ見せる (威力など): 10 未満は小数1桁
const fmt1 = n => n < 10 ? n.toFixed(1) : fmt(n);
// 秒 → "h:mm:ss" / "m:ss"
function fmtTime(sec){
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  const pad = v => String(v).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
// 同じ文言なら DOM を触らない (毎フレーム呼んでも軽い)
function setText(el, t){ if (el && el._t !== t){ el._t = t; el.textContent = t; } }

/* ---------- 決定的な乱数とノイズ (惑星の生成・テクスチャに使う) ---------- */
// 整数座標 → [0, 1)
function hash2(x, y, s){
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// なめらかな値ノイズ (0〜1)
function vnoise(x, y, s){
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// 3オクターブ重ねたノイズ (0〜1)
const fbm = (x, y, s) => vnoise(x, y, s) * 0.57 + vnoise(x * 2.03, y * 2.03, s + 17) * 0.29 + vnoise(x * 4.1, y * 4.1, s + 31) * 0.14;

// "#rrggbb" → [r, g, b]
const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgbStr = (c, a) => a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const shade = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
