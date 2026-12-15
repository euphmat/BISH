"use strict";
/* =========================================================
   ui/corner-shop.js - 四隅の星のショップの画面 (自機が建ったショップに入ると開く。開いている間はゲームが止まる)

   見出し: ショップの名前・売っている枠・持っているフラグメント
   1 行に 1 つの装備: 専用強化の絵・名前 (と装備の名前)・小さな解説・段の点 (5 つ)・次の段の値段 (フラグメント + その星の素材 2 種。
   持っている数 = 倉庫 + 積み荷)・「強化」の押しボタン。5 段まで買ったら「最大」。まだ持っていない装備にも買える (付けたときに効く)
   買うと game/corner.js の cxBuy (倉庫から先に払い、足りない分は積み荷から)
   ========================================================= */

let cxShopOn = false, cxShopK = 0;
// 値段の札 (アイコン・名前・持っている数 / 要る数。足りなければ赤)
function cxCostHTML(cost){
  return Object.keys(cost).map(m => {
    const frag = m === FRAG_KEY, have = matHave(m), need = cost[m];
    return `<span class="cx-c${have >= need ? "" : " no"}">${frag ? uiIcon("frag", "cx-ci") : matIcon(m, "cx-ci")}`
      + `<span>${frag ? "フラグメント" : MATS[MAT_ID[m]].name}</span><b>${fmt(have)}/${fmt(need)}</b></span>`;
  }).join("");
}
function cxShopHTML(k){
  let h = "";
  for (const key of CORNERS[k].keys){
    const u = CX[key], lv = cxLv(key), cost = cxNext(key), e = EQUIPS[key];
    let pips = "";
    for (let q = 0; q < CX_MAX; q++) pips += `<i class="${q < lv ? "on" : ""}"></i>`;
    h += `<div class="cx-row${lv >= CX_MAX ? " max" : ""}" style="--cc:${u.color}">
      <div class="cx-ico">${svgUse("cx/" + key, "cx-svg")}</div>
      <div class="cx-main">
        <div class="cx-name">${u.name}<small>${e.name}${state.owned[key] ? "" : "・まだ持っていない"}</small></div>
        <div class="cx-desc">${u.desc}</div>
        <div class="cx-pips">${pips}<span>Lv${lv}</span></div>
        ${cost ? `<div class="cx-cost">${cxCostHTML(cost)}</div>` : ""}
      </div>
      <button class="cx-buy" data-cx="${key}"${cost && cxCanPay(cost) ? "" : " disabled"}>${cost ? "強化" : "最大"}</button>
    </div>`;
  }
  return h;
}
function renderCxShop(){
  const C = CORNERS[cxShopK];
  setText($("cxShopTitle"), C.shop);
  setText($("cxShopSub"), CORNER_SLOT_NAME[C.slot] + "の専用強化");
  setHTML($("cxShopFrag"), uiIcon("frag", "cx-ci") + `<b>${fmt(state.frag)}</b>`);
  setHTML($("cxShopList"), cxShopHTML(cxShopK));
}
function setCxShop(open){
  if (open === cxShopOn) return;
  if (open){   // ほかの画面とは同時に開かない
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (matsOpen) setMatsModal(false);
    if (newsOpen) setNews(false);
    if (museumOpen) setMuseum(false);
    if (travelOpen) setTravel(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    renderCxShop();
  }
  sfx(open ? "ui/open" : "ui/close");
  cxShopOn = open;
  $("cxShopOverlay").classList.toggle("open", open);
  syncUiOpen();
}
// ショップ k に入った (game/corner.js の cornerShopStep から)
function cxShopOpen(k){
  cxShopK = k;
  if (cxShopOn) renderCxShop(); else setCxShop(true);
}

(() => {
  $("cxShopClose").addEventListener("click", () => setCxShop(false));
  $("cxShopOverlay").addEventListener("click", e => {
    if (e.target.id === "cxShopOverlay"){ setCxShop(false); return; }
    const b = e.target.closest ? e.target.closest("[data-cx]") : null;
    if (!b) return;
    if (cxBuy(b.dataset.cx)){
      sfx("ui/press", 1, 1.1); sfx("charged", 0.5, 1.25, 0, 0.05);
      saveState();
      renderCxShop();
      updateHUD();
    } else sfx("ui/deny");
  });
  window.addEventListener("keydown", e => {
    if (isTypingTarget(e)) return;
    if (e.key === "Escape" && cxShopOn) setCxShop(false);
  });
})();
