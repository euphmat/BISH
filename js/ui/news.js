"use strict";
/* =========================================================
   ui/news.js - アップデート情報 (設定ボタンの左のボタン。開いている間はゲームが止まる)
   中身は data/news.js の NEWS。まだ読んでいないお知らせがあると、ボタンに点を付ける
   (state.newsSeen = 読んだいちばん新しいお知らせの v)
   PC は右パネルの見出しの設定ボタンの左 (#newsBtn)、スマホは左下のメニューの設定の前 (#mMenuNews)
   ========================================================= */

let newsOpen = false;

const newsEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const newsLatest = () => NEWS.length ? NEWS[0].v : "";
const newsUnread = () => newsLatest() !== "" && state.newsSeen !== newsLatest();

/* seen = 開く前に読んでいたいちばん新しい v。それより新しいものに NEW (はじめて開く人は、いちばん新しいものだけ) */
function newsHTML(seen){
  let h = "";
  NEWS.forEach((n, i) => {
    const fresh = seen ? n.v > seen : i === 0;
    h += `<section class="nw"><div class="nw-head">${fresh ? '<b class="nw-new">NEW</b>' : ""}` +
      `<span class="nw-date">${n.v.slice(0, 10).replace(/-/g, ".")}</span><span class="nw-title">${newsEsc(n.title)}</span></div><ul class="nw-list">`;
    for (const [t, s] of n.items) h += `<li><span class="nw-tag ${t}">${NEWS_TAGS[t]}</span><span class="nw-t">${newsEsc(s)}</span></li>`;
    h += "</ul></section>";
  });
  return h;
}

function newsDot(){
  const on = newsUnread();
  setHidden($("newsDot"), !on);
  setHidden($("mNewsDot"), !on);
}

function setNews(open){
  if (open === newsOpen) return;
  if (open){   // ほかの画面とは同時に開かない
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (museumOpen) setMuseum(false);
    if (cxShopOn) setCxShop(false);   // 四隅の星のショップも (ui/corner-shop.js)
    if (matsOpen) setMatsModal(false);
    if (travelOpen) setTravel(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) も閉じる
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    const list = $("newsList");
    setHTML(list, newsHTML(state.newsSeen));
    list.scrollTop = 0;
    state.newsSeen = newsLatest();   // 開いたら読んだことにする
    saveState();
    newsDot();
  }
  sfx(open ? "ui/open" : "ui/close");
  newsOpen = open;
  $("newsOverlay").classList.toggle("open", open);
  syncUiOpen();
}

(() => {
  $("newsBtn").addEventListener("click", () => setNews(true));
  $("mMenuNews").addEventListener("click", () => setNews(true));
  $("newsClose").addEventListener("click", () => setNews(false));
  // 枠の外 (暗い背景) を押したら閉じる
  $("newsOverlay").addEventListener("click", e => { if (e.target.id === "newsOverlay") setNews(false); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && newsOpen) setNews(false); });
  newsDot();
})();
