"use strict";
/* =========================================================
   ui/museum.js - 化石の図鑑 (右パネルの見出しのボタン / Z キー / スマホは左下のメニュー。開いている間はゲームが止まる)

   4 つの種類 (data/fossil.js の FOSSILS) のカード: 骨格の標本 (見つけた部位だけ骨・ほかは青写真)・名前・部位の 4 つの札・
   よみがえった相棒 (化石ボット) の絵と「復元済み / 復元できる」。下に太古の卵 (全部そろうと太古の目覚め)。
   新しい部位を見つけてから開いていないと、ボタンに点 (museumNew)
   ========================================================= */

let museumOpen = false;
let museumNew = false;   // まだ図鑑で見ていない部位がある (ボタンの点)
let museumDirty = false; // 開いている間に見つけた (組み直す)

function museumDot(){
  setHidden($("museumDot"), !museumNew);
  setHidden($("mMuseumDot"), !museumNew);
}
function museumHTML(){
  let h = "";
  for (const f of FOSSILS){
    const have = fosMask(f.key), done = have === FOS_FULL, e = EQUIPS[f.bot], own = !!state.owned[f.bot];
    let parts = "";
    for (let p = 0; p < FOS_PARTS; p++) parts += `<span class="mu-part${have & (1 << p) ? " on" : ""}">${have & (1 << p) ? f.parts[p] : "?"}</span>`;
    h += `<section class="mu-card${done ? " done" : ""}">
      <div class="mu-spec">${svgInline("fos/" + f.key, "mu-svg", { have, glow: done && state.fosWoke })}</div>
      <div class="mu-name">${f.name}<b>${fosCount(f.key)}/${FOS_PARTS}</b></div>
      <div class="mu-parts">${parts}</div>
      <div class="mu-bot${own ? " own" : done ? " ready" : ""}">${svgUse(equipArt(e), "mu-bsvg")}<span>${own ? "復元済み" : done ? "復元できる" : e.name}</span></div>
    </section>`;
  }
  const n = FOSSILS.filter(f => fosDone(f.key)).length;
  h += `<section class="mu-wake${state.fosWoke ? " on" : ""}">${svgInline("fos/egg", "mu-egg", { on: !!state.fosWoke })}
    <div class="mu-wt"><span>太古の目覚め</span><b>${state.fosWoke ? "×" + FOS_WAKE_MUL : n + "/" + FOSSILS.length}</b></div></section>`;
  return h;
}
function renderMuseum(){
  museumDirty = false;
  setText($("museumCount"), fosTotal() + "/" + FOSSILS.length * FOS_PARTS);
  setHTML($("museumList"), museumHTML());
}
function setMuseum(open){
  if (open === museumOpen) return;
  if (open){   // ほかの画面とは同時に開かない
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (newsOpen) setNews(false);
    if (travelOpen) setTravel(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    renderMuseum();
    museumNew = false; museumDot();
  }
  sfx(open ? "ui/open" : "ui/close");
  museumOpen = open;
  $("museumOverlay").classList.toggle("open", open);
  syncUiOpen();
}

(() => {
  setHTML($("museumIco"), uiIcon("fossil", "mu-btn-svg"));
  setHTML($("mMuseumIco"), uiIcon("fossil", "mu-btn-svg"));
  $("museumBtn").addEventListener("click", () => setMuseum(true));
  $("mMenuMuseum").addEventListener("click", () => setMuseum(true));
  $("museumClose").addEventListener("click", () => setMuseum(false));
  $("museumOverlay").addEventListener("click", e => { if (e.target.id === "museumOverlay") setMuseum(false); });
  window.addEventListener("keydown", e => {
    if (isTypingTarget(e)) return;
    if (e.key === "Escape" && museumOpen){ setMuseum(false); return; }
    if (e.key.toLowerCase() === "z" && !e.repeat && !settingsOpen && started) setMuseum(!museumOpen);
  });
  museumDot();
})();
