"use strict";
/* =========================================================
   ui/devhud.js - 開発者表示 (重さの計測。F3 / 設定 / URL に ?dev で表示)

   グラフィックを足したら、これを出したまま遊んで数字が目安 (core/perf.js) に収まるか確かめる。
   表示の更新は 1秒に4回だけ (表示そのものが重くならないように)
   ========================================================= */

let devHudT = 0;
const devHudEl = $("devHud");
function setDevHud(on){
  state.dev = on;
  devHudEl.hidden = !on;
  const t = $("devToggle");
  if (t) t.checked = on;
}
function updateDevHud(now){
  if (!state.dev || now < devHudT) return;
  devHudT = now + 250;
  const ok = (v, lim) => v <= lim ? "" : " class=\"over\"";
  devHudEl.innerHTML =
    `<b${ok(perf.frameMs, 20)}>${perf.fps.toFixed(0)} fps</b> <span>${perf.frameMs.toFixed(1)}ms</span><br>` +
    `update <b${ok(perf.updateMs, 2)}>${perf.updateMs.toFixed(2)}ms</b>  draw <b${ok(perf.drawMs, 8)}>${perf.drawMs.toFixed(2)}ms</b><br>` +
    `blocks <b${ok(perf.blocks, 4000)}>${fmt(perf.blocks)}</b>  round ${perf.clips}  glow ${perf.glows}  pop ${perf.pops}  drop ${perf.drops}  water ${water.len}<br>` +
    `chunks ${perf.chunks} (${ck.entries} / ${fmtMB(ck.bytes)})  refresh ${(1000 / rafMs).toFixed(0)}Hz → ${(1000 / frameGap(false)).toFixed(0)}fps<br>` +
    `sprites ${svgStats.sprites} (${fmtMB(svgStats.bytes)})  sheets ${texStats.sheets}/${texStats.mats}mat (${fmtMB(texStats.bytes)})<br>` +
    `bake svg ${svgStats.bakeMs.toFixed(0)}ms tex ${texStats.bakeMs.toFixed(0)}ms snd ${sndStats.bakeMs.toFixed(0)}ms  DOM ${document.getElementsByTagName("*").length}<br>` +
    `sound <b${ok(perf.soundMs, 0.5)}>${perf.soundMs.toFixed(2)}ms</b>  voices ${sndVoices()}  ${sndStats.buffers} snd (${fmtMB(sndStats.bytes)})${snd.ctx ? "" : "  (音: 未起動)"}<br>` +
    `zoom x${zoom.toFixed(2)}  dpr ${DPR}  ${state.powerSave ? "省電力" : ""}`;
}
window.addEventListener("keydown", e => { if (e.key === "F3"){ e.preventDefault(); setDevHud(!state.dev); sfx(state.dev ? "ui/on" : "ui/off"); } });
$("devToggle").addEventListener("change", e => { setDevHud(e.target.checked); sfx(e.target.checked ? "ui/on" : "ui/off"); saveState(); });
if (/[?&]dev\b/.test(location.search || "")) state.dev = true;
setDevHud(!!state.dev);
