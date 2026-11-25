"use strict";
/* =========================================================
   ui/settings.js - 設定ポップアップ (開いている間はゲームが止まる)
   ========================================================= */

let settingsOpen = false;

function setSettings(open){
  if (open && equipOpen) setEquipModal(false);   // 設定と装備モーダルは同時に開かない
  settingsOpen = open;
  $("settingsOverlay").classList.toggle("open", open);
  if (open){ clearInput(); if (window.mobileStickReset) mobileStickReset(); }
  syncUiOpen();
}

(() => {
  const fx = $("fxLowToggle"), ps = $("powerSaveToggle");
  fx.checked = state.fxLow;
  ps.checked = state.powerSave;
  fx.addEventListener("change", () => {
    state.fxLow = fx.checked;
    if (state.fxLow){ boostGhosts.length = 0; boostParts.length = 0; sparks.length = 0; debris.length = 0; }
    saveState();
  });
  ps.addEventListener("change", () => { state.powerSave = ps.checked; applyPowerSave(); saveState(); });

  $("gearBtn").addEventListener("click", () => setSettings(true));
  $("settingsClose").addEventListener("click", () => setSettings(false));
  // 枠の外 (暗い背景) を押したら閉じる
  $("settingsOverlay").addEventListener("click", e => { if (e.target.id === "settingsOverlay") setSettings(false); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && settingsOpen) setSettings(false); });

  $("resetBtn").addEventListener("click", () => {
    if (confirm("セーブを削除して最初からやり直しますか？ (元に戻せません)")) resetSave();
  });
})();
