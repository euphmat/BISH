"use strict";
/* =========================================================
   ui/mobile.js - スマホ対応
     1. バーチャルスティック
     2. ピンチズーム / ズーム ± / 高速移動トグル
     3. 右パネル = ボトムシート、左下メニュー
   PC では操作系を CSS で隠しているので、ここは何もしないのと同じ。
   ========================================================= */

if (TOUCH_UI) document.body.classList.add("touch");

/* ---------- 1. バーチャルスティック ----------
   触れた所が中心になる (触れただけでは動かない。ユーザーの声「感度が高すぎる」: 中心が固定だと、ずれて触れた瞬間に急に動いた)。
   右下の広い場所 (#stickZone) のどこに触れてもよい。ふだんの土台は右下に出しておく (触る場所の目印)。
   指が振れ幅より外へ出ると、中心が指の方へついてくる (逆へ切り返しやすい)。速さと向きは game/input.js の stickAxis。
   ユーザーの声「コントローラーを直して」で直した所:
   - 中心を置ける範囲を場所いっぱいに近づけた (CENTER_EDGE)。前は土台が場所からはみ出さない所 (縁から 66px) までだったので、
     親指が自然に行く下の端・右の端に触れると中心が最大 66px もずれ、その分が遊びになって「押しても動き出さない」感じになっていた。
     土台の絵が少しはみ出してもよいことにして、触れた所がそのまま中心になるようにした
   - 指を置き直したら、新しい指が中心になる (前は 1 本目の指を離すまで効かなかった)
   - 指を離したことを取りこぼしても固まらない: 離す・取り消し・取り上げられた を場所だけでなく window でも見る
     (場所の外で離した・オーバーレイが出て場所が消えた ときに、押しっぱなしのまま飛び続けることがあった) */
(() => {
  const zone = $("stickZone"), base = $("stickBase"), knob = $("stickKnob");
  if (!zone) return;
  const MAXR_K = 0.47;   // 振れ幅 = 土台の幅 × これ (土台の縁の少し内側)
  const CENTER_EDGE = 20;   // 中心を置ける範囲の余白 (px)。触れた所が中心になることを、土台の絵が収まることより先にする
  let id = null, cx = 0, cy = 0, rx = 0, ry = 0, maxr = 60, dead = 0;
  let zl = 0, zt = 0, zr = 0, zb = 0;   // 中心を置ける範囲 (場所の縁から CENTER_EDGE まで)

  const reset = () => {
    id = null;
    touchAxis.on = false; touchAxis.x = touchAxis.y = touchAxis.mag = 0; touchAxis.ra = NaN;
    zone.classList.remove("on");
    knob.style.transform = "translate(0,0)";
    base.style.transform = "";
  };
  const aim = (px, py) => {
    let dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
    if (d > maxr){   // 中心が指の方へついてくる
      const f = (d - maxr) / d;
      cx = clamp(cx + dx * f, zl, zr); cy = clamp(cy + dy * f, zt, zb);
      dx = px - cx; dy = py - cy; d = Math.hypot(dx, dy);
      base.style.transform = `translate(${cx - rx}px, ${cy - ry}px)`;
    }
    if (d < dead) dead = d;   // 端に触れて中心をずらした分の遊びは、指が中心へ寄るほど元に戻す
    stickAxis(dx, dy, maxr, touchAxis, dead + STICK_DEAD);
    const k = d > maxr ? maxr / d : 1;   // つまみは指の下 (振れ幅まで)
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  };

  zone.addEventListener("pointerdown", e => {
    if (id !== null && id !== e.pointerId) reset();   // 指を置き直した: 新しい指が中心 (前の指の「離した」を取りこぼしていても固まらない)
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch (err) {}
    base.style.transform = "";
    const w = base.offsetWidth > 0 ? base.offsetWidth : 132;
    maxr = w * MAXR_K;
    const b = base.getBoundingClientRect(), z = zone.getBoundingClientRect();
    rx = b.left + b.width / 2; ry = b.top + b.height / 2;
    zl = z.left; zt = z.top; zr = Math.max(zl, z.left + z.width - CENTER_EDGE); zb = Math.max(zt, z.top + z.height - CENTER_EDGE);
    cx = clamp(e.clientX, zl, zr); cy = clamp(e.clientY, zt, zb);
    dead = Math.hypot(e.clientX - cx, e.clientY - cy);   // ふつうは 0 (触れた所が中心)。端に触れたときだけ、ずらした分を遊びにして急に動かさない
    touchAxis.ra = NaN; touchAxis.on = true; zone.classList.add("on");
    base.style.transform = `translate(${cx - rx}px, ${cy - ry}px)`;
    aim(e.clientX, e.clientY);
    e.preventDefault();
  });
  zone.addEventListener("pointermove", e => { if (e.pointerId === id){ aim(e.clientX, e.clientY); e.preventDefault(); } });
  const up = e => { if (e.pointerId === id) reset(); };
  zone.addEventListener("pointerup", up);
  zone.addEventListener("pointercancel", up);
  zone.addEventListener("lostpointercapture", up);   // 場所が消えた (オーバーレイが出た) ときなど
  // 取りこぼし防止: 場所の外で離した・ほかの要素に取られた ときも必ず止める (押しっぱなしのまま飛び続けない)
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  window.mobileStickReset = reset;
})();

/* ---------- 2. ピンチズーム / ズーム ± / 高速移動トグル ---------- */
(() => {
  const pts = new Map();
  let pinchD = 0;
  const two = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) pinchD = two();
  }, { passive: true });
  cv.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2){
      const d = two();
      if (pinchD > 8 && d > 8) applyZoom(d / pinchD);
      pinchD = d;
    }
  }, { passive: true });
  const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinchD = 0; };
  cv.addEventListener("pointerup", end, { passive: true });
  cv.addEventListener("pointercancel", end, { passive: true });

  // ズーム ± (押しっぱなしで連続)
  const holdZoom = (btn, f) => {
    if (!btn) return;
    let t = 0;
    const stop = () => { clearInterval(t); t = 0; };
    btn.addEventListener("pointerdown", e => {
      e.preventDefault(); applyZoom(f);
      stop(); t = setInterval(() => applyZoom(f), 70);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, stop));
  };
  holdZoom($("mZoomIn"), 1.07);
  holdZoom($("mZoomOut"), 1 / 1.07);

  // 高速移動トグル: ON の間はスティック移動がブースト速度になる
  const boost = $("mBoost");
  if (boost) boost.addEventListener("click", () => {
    boostTouchOn = !boostTouchOn;
    sfx(boostTouchOn ? "ui/on" : "ui/off");
    boost.classList.toggle("on", boostTouchOn);
    boost.setAttribute("aria-pressed", boostTouchOn ? "true" : "false");
  });

  // iOS Safari の「2本指で画面を拡大」を止める (ゲーム内のピンチと喧嘩するため)
  ["gesturestart", "gesturechange", "gestureend"].forEach(ev =>
    document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
})();

/* ---------- 3. 右パネル = ボトムシート ---------- */
const SHEET_MQ = matchMedia("(max-width: 860px)");   // 右パネルがボトムシートになる幅 (css/mobile.css と同じ)
const sheetOpen = () => document.body.classList.contains("sheet-open");
function setSheet(open){
  if (open === sheetOpen()) return;
  document.body.classList.toggle("sheet-open", open);
  sfx(open ? "ui/open" : "ui/close", 0.75, dspSemi(2));
  $("side").style.transform = "";
  if (open){ updateHUD(); panelDirty = true; updatePanel(); if (window.mobileStickReset) mobileStickReset(); }   // 閉じている間は強化の画面を書き換えていない (ui/panel.js)
}
(() => {
  const side = $("side"), handle = $("sheetHandle");
  $("mMenuPanel").addEventListener("click", () => setSheet(!sheetOpen()));
  $("mMenuEquip").addEventListener("click", () => { setSheet(false); setEquipModal(true); });
  $("mMenuGear").addEventListener("click", () => setSettings(true));
  $("sheetBack").addEventListener("click", () => setSheet(false));
  $("sheetClose").addEventListener("click", () => setSheet(false));
  $("sheetEquip").addEventListener("click", () => { setSheet(false); setEquipModal(true); });

  // つまみを下にスワイプ (またはタップ) で閉じる
  let id = null, y0 = 0, dy = 0;
  handle.addEventListener("pointerdown", e => {
    id = e.pointerId; y0 = e.clientY; dy = 0;
    try { handle.setPointerCapture(id); } catch (err) {}
    side.style.transition = "none";
    e.preventDefault();
  });
  handle.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return;
    dy = Math.max(0, e.clientY - y0);
    side.style.transform = `translateY(${dy}px)`;
  });
  const done = e => {
    if (e.pointerId !== id) return;
    id = null;
    side.style.transition = "";
    side.style.transform = "";
    if (dy > 70 || dy < 6) setSheet(false);   // 十分下げた / ただのタップ
  };
  handle.addEventListener("pointerup", done);
  handle.addEventListener("pointercancel", done);

  // PC 幅に戻ったらシートの状態を解除
  const q = SHEET_MQ;
  const onChange = () => { if (!q.matches) setSheet(false); };
  if (q.addEventListener) q.addEventListener("change", onChange); else q.addListener(onChange);
})();
