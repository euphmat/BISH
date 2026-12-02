"use strict";
/* =========================================================
   ui/mobile.js - スマホ対応
     1. バーチャルスティック
     2. ピンチズーム / ズーム ± / 高速移動トグル
     3. 右パネル = ボトムシート、左下メニュー
   PC では操作系を CSS で隠しているので、ここは何もしないのと同じ。
   ========================================================= */

if (TOUCH_UI) document.body.classList.add("touch");

/* ---------- 1. バーチャルスティック ---------- */
(() => {
  const zone = $("stickZone"), knob = $("stickKnob");
  if (!zone) return;
  const MAXR = 44, DEAD = 7;
  let id = null, cx = 0, cy = 0;

  const reset = () => {
    id = null;
    touchAxis.on = false; touchAxis.x = touchAxis.y = touchAxis.mag = 0;
    knob.style.transform = "translate(0,0)";
    zone.classList.remove("on");
  };
  const aim = (px, py) => {
    const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
    if (d < DEAD){ touchAxis.x = touchAxis.y = touchAxis.mag = 0; knob.style.transform = "translate(0,0)"; return; }
    const k = Math.min(1, (d - DEAD) / (MAXR - DEAD));
    touchAxis.x = dx / d; touchAxis.y = dy / d; touchAxis.mag = 0.25 + k * 0.75;   // 弾きすぎても急発進しないよう下限を付ける
    knob.style.transform = `translate(${touchAxis.x * MAXR * k}px, ${touchAxis.y * MAXR * k}px)`;
  };

  zone.addEventListener("pointerdown", e => {
    if (id !== null) return;
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch (err) {}
    const r = zone.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    touchAxis.on = true; zone.classList.add("on");
    aim(e.clientX, e.clientY);
    e.preventDefault();
  });
  zone.addEventListener("pointermove", e => { if (e.pointerId === id){ aim(e.clientX, e.clientY); e.preventDefault(); } });
  const up = e => { if (e.pointerId === id) reset(); };
  zone.addEventListener("pointerup", up);
  zone.addEventListener("pointercancel", up);
  window.addEventListener("blur", reset);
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
  if (open){ updateHUD(); if (window.mobileStickReset) mobileStickReset(); }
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
