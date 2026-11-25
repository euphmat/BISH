"use strict";
/* =========================================================
   main.js - 起動 (全ファイルを読み終えた後に最後に実行する)
   ========================================================= */

$("startBtn").addEventListener("click", startGame);
// タイトル画面では Enter でも開始できる
window.addEventListener("keydown", e => { if (!started && e.key === "Enter" && !isTypingTarget(e)) startGame(); });
if (state.playTime > 0) $("startBtn").firstElementChild.textContent = "再出撃する";

resize();
syncUiOpen();
renderPanel();
updateHUD();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
