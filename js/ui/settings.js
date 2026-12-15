"use strict";
/* =========================================================
   ui/settings.js - 設定ポップアップ (開いている間はゲームが止まる)
   ========================================================= */

let settingsOpen = false;

/* 削った惑星を全部、生まれたときの姿に戻す (ユーザーの指示: 設定に置く)。
   全部の星の惑星のセーブを消して読み込み直す。レベル・装備・倉庫・フラグメント・サブ機・増設基地・
   大水晶の HP はそのまま。惑星に落ちている素材と残骸は、戻したブロックに埋まって取れなくならないよう
   倉庫・持ち物へ入れてから戻す。自機・サブ機・ゴーレムは宇宙基地から始める (埋まらないように)。
   reload = 読み込み直す関数 (点検では差しかえる) */
function restorePlanets(reload){
  const put = o => { for (const m in o) if (o[m] > 0){ state.mats[m] = (state.mats[m] || 0) + o[m]; state.found[m] = true; } };
  for (let i = 0; i < DROP_MAX; i++){
    if (!drops.st[i] || !drops.cnt[i]) continue;
    const m = drops.m[i], n = drops.cnt[i];
    if (m === DROP_FRAG) state.frag += n;
    else if (dropIsSword(m)){ const k = SWORD_KEYS[m - DROP_SWORD]; if (k) state.swords[k] = (state.swords[k] || 0) + n; }
    else if (dropIsGem(m)){ const k = GEM_KEYS[m - DROP_GEM]; if (k) state.gems[k] = (state.gems[k] || 0) + n; }
    else if (MATS[m]) put({ [MATS[m].key]: n });
  }
  dropsClear();
  state.drops = "";
  put(state.wreckMats);
  state.wreckX = state.wreckY = NaN; state.wreckXp = 0; state.wreckMats = {};
  golemSave();   // 落ちている途中のブロックは、読み込むとゴーレムの積み荷になる
  state.golem.x = state.golem.y = NaN;
  for (const S of state.subs){ S.x = S.y = NaN; S.angle = Math.PI / 2; }
  state.px = state.py = NaN; state.angle = Math.PI / 2;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    STARS.forEach((_, k) => localStorage.removeItem(planetKeyOf(k)));   // 全部の星の分
  } catch (e) {}
  saveBlocked = true;   // (読み込み直すまでに、削った惑星を書き戻さない)
  (reload || (() => location.reload()))();
  return true;
}

function setSettings(open){
  if (open && equipOpen) setEquipModal(false);   // 設定と装備モーダルは同時に開かない
  if (open && cargoOpen) setCargoModal(false);   // 積み荷の画面も
  if (open && newsOpen) setNews(false);          // アップデート情報も
  if (open && museumOpen) setMuseum(false);      // 化石の図鑑も
  if (open && cxShopOn) setCxShop(false);       // 四隅の星のショップも (ui/corner-shop.js)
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
  const fx = $("fxLowToggle"), ps = $("powerSaveToggle"), mm = $("mannerMuteToggle");
  fx.checked = state.fxLow;
  ps.checked = state.powerSave;
  mm.checked = state.mannerMute;
  fx.addEventListener("change", () => {
    state.fxLow = fx.checked;
    if (state.fxLow){ boostFxClear(); sparks.length = 0; debris.length = 0; }
    sfx(fx.checked ? "ui/on" : "ui/off");
    saveState();
  });
  // マナーモードで消音: 音の種類を切り替える (sound/mixer.js の sndSession)
  mm.addEventListener("change", () => { state.mannerMute = mm.checked; sndSession(); sfx(mm.checked ? "ui/on" : "ui/off"); saveState(); });
  // 省電力モードでは、残響 (重い) も切る
  ps.addEventListener("change", () => { state.powerSave = ps.checked; applyPowerSave(); sndVerb(!state.powerSave); sfx(ps.checked ? "ui/on" : "ui/off"); saveState(); });

  $("gearBtn").addEventListener("click", () => setSettings(true));
  $("settingsClose").addEventListener("click", () => setSettings(false));
  // 枠の外 (暗い背景) を押したら閉じる
  $("settingsOverlay").addEventListener("click", e => { if (e.target.id === "settingsOverlay") setSettings(false); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && settingsOpen) setSettings(false); });

  $("restorePlanetBtn").addEventListener("click", () => {
    sfx("ui/warn");
    if (confirm("削った惑星を全部、生まれたときの姿に戻しますか？ (掘った跡は元に戻せません。レベル・装備・倉庫の素材はそのままです)")) restorePlanets();
  });

  $("resetBtn").addEventListener("click", () => {
    sfx("ui/warn");
    if (confirm("セーブを削除して最初からやり直しますか？ (元に戻せません)")) resetSave();
  });
})();
