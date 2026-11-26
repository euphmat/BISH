"use strict";
/* =========================================================
   ui/ui-sound.js - 画面の操作の音と、音量の設定

   - 最初の操作 (クリック・タップ・キー) で音を出せるようにし、BGM を流し始める (ブラウザのきまり)
   - すべてのボタン: 押したら「コトッ」、押せないボタンは「ブッブ」、マウスを乗せたらごく小さく「ティッ」(指では鳴らさない)
     押した結果の音 (開く・付く・作れた) は、それぞれの画面のファイルが重ねて鳴らす
   - 設定: 音楽 / 効果音 の音量 (0〜100)。M キーで全部消す / 戻す
   - 裏に回ったら音を止める
   ========================================================= */

for (const ev of ["pointerdown", "keydown", "touchend", "click"]) window.addEventListener(ev, sndUnlock, true);
document.addEventListener("visibilitychange", () => sndHide(document.hidden));

document.addEventListener("pointerdown", e => {
  const b = e.target && e.target.closest ? e.target.closest("button") : null;
  if (b) sfx(b.disabled ? "ui/deny" : "ui/press");
}, true);
let uiHoverEl = null, uiHoverT = 0;
document.addEventListener("pointerover", e => {
  if (e.pointerType !== "mouse" || eqmDrag || !e.target.closest) return;
  const b = e.target.closest("button, .socket.filled");
  if (!b || b === uiHoverEl) return;
  uiHoverEl = b;
  const now = performance.now();
  if (now - uiHoverT < 45 || b.disabled) return;
  uiHoverT = now;
  sfx("ui/hover");
});
document.addEventListener("pointerout", e => { if (uiHoverEl && !(e.relatedTarget && uiHoverEl.contains(e.relatedTarget))) uiHoverEl = null; });

/* ---------- 音量 ---------- */
(() => {
  for (const [key, id] of [["musicVol", "musicVol"], ["sfxVol", "sfxVol"]]){
    const inp = $(id), out = $(id + "Text");
    if (!inp) continue;
    let tickT = 0;
    // つまみの左側を塗る (css の --p)
    const show = () => { const t = String(Math.round(state[key] * 100)); setText(out, t); if (inp.style.setProperty) inp.style.setProperty("--p", t + "%"); };
    inp.value = String(Math.round(state[key] * 100));
    show();
    inp.addEventListener("input", () => {
      state[key] = clamp(Number(inp.value) / 100, 0, 1);
      if (state.mute && state[key] > 0) state.mute = false;
      show();
      sndVolumes();
      // つまみの位置を音程で返す (5音の上で。効果音のつまみなら、その大きさで鳴る)
      const now = performance.now();
      if (now - tickT > 60){ tickT = now; sfx("ui/tick", 1, dspSemi(pentaSemi(5 + Math.round(state[key] * 10)) - 19)); }
    });
    inp.addEventListener("change", saveState);
  }
})();
window.addEventListener("keydown", e => {
  if (isTypingTarget(e) || e.repeat || e.key.toLowerCase() !== "m") return;
  state.mute = !state.mute;
  sndVolumes();
  if (!state.mute) sfx("ui/on");
  toast(state.mute ? "音を消した (M で戻す)" : "音を戻した", "info", "mute");
  saveState();
});
