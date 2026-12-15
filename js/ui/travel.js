"use strict";
/* =========================================================
   ui/travel.js - 旅立ちの画面 (星核砲で大水晶を砕いたあと。開いている間はゲームが止まる)
   次の星の名前と絵 (svg/cannon.js の star/<キー>) と「旅立つ」「あとで」だけ。旅立つと game/cannon.js の starTravel。
   あとでにしても、右パネルの「基地」の星核砲から何度でも開ける (大水晶を砕いたあとはボタンが「旅立つ」になる)
   次の星が無い (いちばん先の星) ときは、旅立つボタンを出さない
   ========================================================= */

let travelOpen = false;

function setTravel(open){
  if (open === travelOpen) return;
  if (open){   // ほかの画面とは同時に開かない
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (newsOpen) setNews(false);
    if (museumOpen) setMuseum(false);
    if (cxShopOn) setCxShop(false);   // 四隅の星のショップも (ui/corner-shop.js)
    if (matsOpen) setMatsModal(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    const next = starNext() ? STARS[STAGE + 1] : null;
    setText($("travelFrom"), PLANET_NAME);
    setText($("travelName"), next ? next.name : "？？？");
    setHTML($("travelArt"), svgUse("star/" + (next ? next.key : "none"), "tv-star"));
    setHidden($("travelGo"), !next);
    $("travelCard").classList.toggle("neon", !!next && next.theme === "neon");
  }
  sfx(open ? "ui/open" : "ui/close");
  travelOpen = open;
  $("travelOverlay").classList.toggle("open", open);
  syncUiOpen();
}

(() => {
  $("travelGo").addEventListener("click", () => {
    if (!starTravel()) return;
    sfx("ui/open");
    $("travelCard").classList.add("go");
  });
  $("travelLater").addEventListener("click", () => setTravel(false));
  $("travelOverlay").addEventListener("click", e => { if (e.target.id === "travelOverlay") setTravel(false); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && travelOpen) setTravel(false); });
})();
