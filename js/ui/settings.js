"use strict";
/* =========================================================
   ui/settings.js - 設定ポップアップ (開いている間はゲームが止まる)
   ========================================================= */

let settingsOpen = false;

function setSettings(open){
  if (open && equipOpen) setEquipModal(false);   // 設定と装備モーダルは同時に開かない
  if (open && cargoOpen) setCargoModal(false);   // 積み荷の画面も
  if (open && newsOpen) setNews(false);          // アップデート情報も
  if (open && museumOpen) setMuseum(false);      // 化石の図鑑も
  if (open && matsOpen) setMatsModal(false);     // 素材の画面も
  if (open && travelOpen) setTravel(false);      // 旅立ちの画面も
  if (open && skillOpen) setSkillModal(false);   // 優先採掘の設定も
  if (open !== settingsOpen) sfx(open ? "ui/open" : "ui/close");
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
    sfx(fx.checked ? "ui/on" : "ui/off");
    saveState();
  });
  // 省電力モードでは、残響 (重い) も切る
  ps.addEventListener("change", () => { state.powerSave = ps.checked; applyPowerSave(); sndVerb(!state.powerSave); sfx(ps.checked ? "ui/on" : "ui/off"); saveState(); });

  $("gearBtn").addEventListener("click", () => setSettings(true));
  $("settingsClose").addEventListener("click", () => setSettings(false));
  // 枠の外 (暗い背景) を押したら閉じる
  $("settingsOverlay").addEventListener("click", e => { if (e.target.id === "settingsOverlay") setSettings(false); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && settingsOpen) setSettings(false); });

  $("resetBtn").addEventListener("click", () => {
    sfx("ui/warn");
    if (confirm("セーブを削除して最初からやり直しますか？ (元に戻せません)")) resetSave();
  });
})();
