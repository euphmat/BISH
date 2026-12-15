"use strict";
/* =========================================================
   ui/mats-modal.js - 素材の画面 (ユーザーの指示: 化石のボタンの代わりに、持っている素材とフラグメントを見られる画面。開いている間はゲームが止まる)

   上: フラグメント (state.frag) と、倉庫の合計・積み荷 (いま / 積載量)
   タブ (ユーザーの指示: 右上の素材ボタンから、手に入れた宝石の一覧と絵も見られるように): 素材 | 宝石。
       宝石のタブは、1 つでも手に入れてから出す (はじめの遊びを変えない = 装備画面の宝石の段と同じ)
   素材: 素材のまとまり (data/materials.js の MAT_GROUPS) ごとのタイル。絵・名前・倉庫の個数 (state.mats)。積んでいる分は「+N」と積み荷の印
       まだ見つけていない素材 (state.found に無い) は黒い影と「？？？」。いまの星の素材を先に、ほかの星の素材は持っている分だけ
   宝石: 挿せる部位 (機首・両翼・ボット・ボム・機体) ごとのタイル。絵 (svg/gems.js)・名前・解説・数字 (gemInfo)・持っている数と挿してある数。
       まだ手に入れていない宝石は影と「？？？」(29 種のうち どれだけ集めたかが分かる)
   説明文は書かない (名前と数だけ)。開いた時に 1 回組み立てる (止まっている間は数が変わらない)
   開く: 右上の素材のボタン (化石のボタンがあった所) / スマホは左下のメニューの「素材」 / I キー。「積み荷」で積み荷の画面 (ui/cargo-modal.js) へ
   ========================================================= */

let matsOpen = false, matsTab = "mat";   // 開いているタブ: mat (素材) / gem (宝石) / sword (剣: ui/sword.js)
const mtmEl = { root: $("matsOverlay"), body: $("mtmBody"), frag: $("mtmFrag"), stock: $("mtmStock"), load: $("mtmLoad"), tabs: $("mtmTabs"), tab: { mat: $("mtmTabM"), gem: $("mtmTabG"), sword: $("mtmTabS") } };
$("mtmIco").innerHTML = uiIcon("mats", "mtm-svg");
$("mtmFragIco").innerHTML = uiIcon("frag", "mtm-fsvg");
$("mtmCargoIco").innerHTML = uiIcon("cargo", "sw-svg");
$("matsIco").innerHTML = uiIcon("mats", "mats-btn-svg");
$("mMatsIco").innerHTML = uiIcon("mats", "mats-btn-svg");
$("mtmTabMat").innerHTML = uiIcon("mats", "mtm-tsvg");
$("mtmTabGem").innerHTML = uiIcon("gem", "mtm-tsvg");
$("mtmTabSword").innerHTML = uiIcon("sword", "mtm-tsvg");

function setMatsModal(open){
  if (open === matsOpen || (open && !started)) return;
  if (open){   // ほかの画面とは同時に開かない
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (newsOpen) setNews(false);
    if (museumOpen) setMuseum(false);
    if (cxShopOn) setCxShop(false);   // 四隅の星のショップも (ui/corner-shop.js)
    if (travelOpen) setTravel(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    renderMatsModal();
  }
  matsOpen = open;
  sfx(open ? "ui/open" : "ui/close");
  mtmEl.root.hidden = !open;
  syncUiOpen();
}

// 1 つの素材のタイル
function mtmTile(m){
  const n = state.mats[m.key] || 0, c = state.cargo[m.key] || 0;
  if (!state.found[m.key] && !n && !c){
    return `<div class="mt-tile unk"><div class="mt-art">${matIcon(m.key, "mt-ico")}</div><span class="mt-name">？？？</span><b class="mt-n">—</b></div>`;
  }
  return `<div class="mt-tile${n ? "" : " zero"}" style="--mc:${m.color}"><div class="mt-art">${matIcon(m.key, "mt-ico")}</div>`
    + `<span class="mt-name">${m.name}</span><b class="mt-n">${fmt(n)}</b>`
    + (c ? `<em class="mt-c">${uiIcon("cargo", "mt-csvg")}+${fmt(c)}</em>` : "") + `</div>`;
}
/* 1 つの宝石のタイル (手に入れていなければ影と「？？？」) */
function mtmGemTile(k){
  const g = GEMS[k], have = gemHave(k);
  if (!have) return `<div class="gt-tile unk"><span class="gt-art">${svgUse("gem/" + k, "gt-svg")}</span><span class="gt-name">？？？</span></div>`;
  const used = gemUsed(k);
  return `<div class="gt-tile" style="--mc:${MATS[g.mat].color}"><span class="gt-art">${svgUse("gem/" + k, "gt-svg")}</span>`
    + `<b class="gt-n">${have > 1 ? "×" + fmt(have) : ""}</b>`
    + `<span class="gt-name">${g.name}<i class="gt-star">${gemStarText(k)}</i></span><small class="gt-desc">${g.desc}</small><em class="gt-info">${gemInfo(g)}</em>`
    + (used ? `<span class="gt-in">${uiIcon("socket", "gt-isvg")}${used}</span>` : "") + `</div>`;
}
// 宝石の一覧 (挿せる部位ごと)
function mtmGemHTML(){
  let h = "";
  for (const pt of GEM_PARTS){
    const list = gemsOfPart(pt);
    if (!list.length) continue;
    const seen = list.filter(k => gemHave(k) > 0).length;
    h += `<section class="mt-sec"><div class="mt-head"><span>${GEM_PART_NAME[pt]}</span><b>${seen}/${list.length}</b></div>`
      + `<div class="gt-grid">${list.map(mtmGemTile).join("")}</div></section>`;
  }
  return h;
}

function renderMatsModal(){
  let h = "", stock = 0;
  const here = m => (m.star | 0) === STAGE;
  // いまの星のまとまりを先に (見つけていない素材も影で)。そのあと、ほかの星の素材を持っている分だけ
  for (const pass of [0, 1]){
    for (const [g, gname] of MAT_GROUPS){
      const list = MAT_LIST.filter(m => m.g === g && (pass === 0 ? here(m) : !here(m) && ((state.mats[m.key] || 0) + (state.cargo[m.key] || 0)) > 0));
      if (!list.length) continue;
      const seen = list.filter(m => state.found[m.key] || state.mats[m.key] || state.cargo[m.key]).length;
      h += `<section class="mt-sec"><div class="mt-head"><span>${gname}</span><b>${seen}/${list.length}</b></div><div class="mt-grid">${list.map(mtmTile).join("")}</div></section>`;
    }
  }
  for (const k in state.mats) stock += state.mats[k] || 0;
  setText(mtmEl.frag, fmt(state.frag));
  setText(mtmEl.stock, fmt(stock));
  setText(mtmEl.load, fmt(cargo.n) + "/" + fmt(cargoCap()));
  // 宝石・剣のタブ (1 つでも手に入れてから出す。無い間は素材の一覧だけ)
  const gemOn = gemOwnedKeys().length > 0, swordOn = swordOwnedKeys().length > 0;
  if ((!gemOn && matsTab === "gem") || (!swordOn && matsTab === "sword")) matsTab = "mat";
  setHidden(mtmEl.tabs, !gemOn && !swordOn);
  setHidden(mtmEl.tab.gem, !gemOn);
  setHidden(mtmEl.tab.sword, !swordOn);
  for (const q in mtmEl.tab) setCls(mtmEl.tab[q], "mtm-tab" + (q === matsTab ? " on" : ""));
  setHTML(mtmEl.body, matsTab === "gem" ? mtmGemHTML() : matsTab === "sword" ? mtmSwordHTML() : h);
}

/* ---------- 開く / 閉じる ---------- */
$("matsBtn").addEventListener("click", () => setMatsModal(true));
$("mMenuMats").addEventListener("click", () => setMatsModal(true));
$("mtmClose").addEventListener("click", () => setMatsModal(false));
$("mtmCargo").addEventListener("click", () => { setMatsModal(false); setCargoModal(true); });
mtmEl.tabs.addEventListener("click", e => {
  const b = e.target.closest("[data-mtab]");
  if (!b || b.dataset.mtab === matsTab) return;
  matsTab = b.dataset.mtab;
  sfx("ui/tab");
  renderMatsModal();
});
mtmEl.root.addEventListener("click", e => { if (e.target === mtmEl.root) setMatsModal(false); });   // 暗い背景を押したら閉じる
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && matsOpen){ setMatsModal(false); return; }
  if (e.key.toLowerCase() === "i" && !e.repeat && !settingsOpen && started) setMatsModal(!matsOpen);
});
