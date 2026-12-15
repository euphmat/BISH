"use strict";
/* =========================================================
   ui/sub-skill.js - サブ機のスキル「優先採掘」の設定の画面 (開いている間はゲームが止まる。data/sub-skill.js・game/sub.js)

   上: 優先 1・2・3 の枠 (素材の絵と名前。選んでいる枠が光る)。下: 星の素材ぜんぶのタイル
       見つけた素材 = 絵と名前 / まだ見つけていない素材 = 素材の色の影と「？？？」 (未知の素材も選べる。サブ機が探しに行く)
       いま取りに行けない素材 (地圧のかかった深い地層にしか無い・いまの武器では硬すぎる: game/sub.js の subCanReach) は暗く、錠の印で選べない (ユーザーの指示)
   - 素材のタイルを枠へドラッグ → その枠に入る (ほかの枠にあった同じ素材とは入れかわる)
   - 素材のタイルをタップ → 選んでいる枠に入り、次の空いている枠を選ぶ
   - 枠をタップ → その枠を選ぶ。選んでいる枠をもう一度タップ → 空ける / 枠を枠へドラッグ → 入れかえ / 枠を外へドラッグ → 空ける
   - 枠の下の札 (説明文の代わり): 採掘中 (いまその素材を追いかけている)・届かない (いまは届く所に無い)・なし (星に残っていない)・拾わない (積み荷の画面で拾わないにした)
   サブ機がいくつもあれば、見出しの切り替え (サブ1〜4) で機体を選ぶ (スキルを搭載したサブ機だけ)
   開く: 右パネルの優先採掘の詳細 (サブ機の行) / 装備モーダルのサブ機の見出しの「優先採掘」
   ========================================================= */

let skillOpen = false;
let skmWho = 0;       // 設定しているサブ機の番号
let skmSel = 0;       // 選んでいる枠 (0〜2)
let skmDrag = null;   // ドラッグ中 { key (素材), from: 枠の番号 | -1 (素材のタイル), id, x0, y0, moving, over: 枠の番号 | -1 }
let skmGhost = null;
const skmEl = { root: $("skillOverlay"), who: $("skmWho"), slots: $("skmSlots"), grid: $("skmGrid") };
$("skmIco").innerHTML = uiIcon("prio", "skm-svg");

// 優先採掘を搭載したサブ機の番号
const skmSubs = () => { const r = []; state.subs.forEach((S, k) => { if (S.sk.prio) r.push(k); }); return r; };

// k = 開くサブ機の番号 (省くと前のまま。搭載していなければ、搭載した最初のサブ機)。搭載したサブ機が無ければ開かない
function setSkillModal(open, k){
  if (open === skillOpen && (!open || k === undefined || k === skmWho)) return;
  const own = skmSubs();
  if (open){
    if (!own.length){ sfx("ui/deny"); return; }
    if (k !== undefined) skmWho = k;
    if (!own.includes(skmWho)) skmWho = own[0];
    skmSel = skmFirstEmpty();
    if (skillOpen){ renderSkillModal(); return; }   // (開いたまま別のサブ機へ)
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (cargoOpen) setCargoModal(false);
    if (newsOpen) setNews(false);
    if (museumOpen) setMuseum(false);
    if (cxShopOn) setCxShop(false);   // 四隅の星のショップも (ui/corner-shop.js)
    if (matsOpen) setMatsModal(false);
    if (travelOpen) setTravel(false);
    if (typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
  }
  skillOpen = open;
  sfx(open ? "ui/open" : "ui/close");
  skmEl.root.hidden = !open;
  if (open){ clearInput(); if (window.mobileStickReset) mobileStickReset(); renderSkillModal(); }
  else skmEndDrag();
  syncUiOpen();
}
const skmS = () => state.subs[skmWho];
// はじめに選ぶ枠: 空いている最初の枠 (全部埋まっていれば 1 つ目)
function skmFirstEmpty(){ const S = skmS(); const q = S ? S.prio.indexOf("") : 0; return q < 0 ? 0 : q; }

// 枠の下の札: [クラス, 言葉]
function skmSlotState(key){
  const s = subs[skmWho], m = MAT_ID[key];
  if (!m) return null;
  if (state.skip[key]) return ["bad", "拾わない"];
  if (MAT_LEFT[m] <= 0) return ["off", "なし"];
  if (s.hunt === m) return ["on", "採掘中"];
  if (s.prioMiss > subClock || !subCanReach(s, m)) return ["off", "届かない"];
  return null;
}
const skmName = key => state.found[key] ? MATS[MAT_ID[key]].name : "？？？";

function renderSkillModal(){
  const S = skmS(), d = skmDrag && skmDrag.moving ? skmDrag : null, own = skmSubs();
  if (!S) return;
  // 機体の切り替え (搭載したサブ機が 2 機以上のときだけ)
  skmEl.who.hidden = own.length < 2;
  setHTML(skmEl.who, own.map(k => `<button class="eqw${k === skmWho ? " on" : ""}" data-who="${k}" role="tab" aria-selected="${k === skmWho}">${svgUse("ship/sub", "eqw-svg")}<span>サブ${k + 1}</span></button>`).join(""));
  // 優先 1〜3 の枠
  let h = "";
  for (let q = 0; q < PRIO_N; q++){
    const key = S.prio[q], m = MATS[MAT_ID[key]], st = key ? skmSlotState(key) : null;
    const cls = ["sk-slot", key ? "filled" : "empty", q === skmSel ? "sel" : "", d && d.over === q ? "over" : "", d && d.from === q ? "lifted" : ""].join(" ");
    h += `<button class="${cls}" data-slot="${q}"${m ? ` style="--mc:${m.color}"` : ""}><b class="sk-rank">${q + 1}</b>`
      + `<span class="sk-art">${key ? prioIcon(key, "sk-ico") : `<i class="sk-plus"></i>`}</span>`
      + `<span class="sk-name">${key ? skmName(key) : "—"}</span>${st ? `<em class="sk-st ${st[0]}">${st[1]}</em>` : ""}</button>`;
  }
  setHTML(skmEl.slots, h);
  // 素材のタイル (いまの星の素材の順。まだ見つけていない素材は影)。優先に入れた素材には番号
  const s = subs[skmWho];
  setHTML(skmEl.grid, STAR_MATS.map(m => {
    const r = S.prio.indexOf(m.key), known = !!state.found[m.key], far = r < 0 && MAT_LEFT[m.id] > 0 && !subCanReach(s, m.id);
    return `<button class="sk-mat${known ? "" : " unk"}${r >= 0 ? " picked" : ""}${d && d.from < 0 && d.key === m.key ? " lifted" : ""}${MAT_LEFT[m.id] <= 0 ? " gone" : ""}${far ? " far" : ""}" data-mat="${m.key}" style="--mc:${m.color}">`
      + `${r >= 0 ? `<b class="sk-badge">${r + 1}</b>` : far ? `<i class="sk-lock">${uiIcon("depth", "sk-lock-ico")}</i>` : ""}<span class="sk-mart">${prioIcon(m.key, "sk-mico")}</span><span class="sk-mname">${known ? m.name : "？？？"}</span></button>`;
  }).join(""));
}

// 枠 q に素材 key を入れる ("" = 空ける)。音を鳴らして保存
function skmSet(q, key, next){
  if (!subPrioSet(skmWho, q, key)){ sfx("ui/deny"); renderSkillModal(); return; }
  if (key) sfx("eq/hover", 1, dspSemi([7, 4, 0][q] || 0)); else sfx("eq/detach");
  if (next){ const e = skmS().prio.indexOf(""); skmSel = e < 0 ? q : e; }   // 次の空いている枠へ
  saveState(); panelDirty = true; updatePanel(); updateHUD();
  renderSkillModal();
}
// 枠 a の素材を枠 b へ (b にあった素材は a へ。subPrioSet が入れかえる)
function skmSwap(a, b){
  if (a === b || !subPrioSet(skmWho, b, skmS().prio[a])){ renderSkillModal(); sfx("eq/cancel"); return; }
  skmSel = b;
  sfx("eq/hover", 1, dspSemi(5));
  saveState(); panelDirty = true; updatePanel();
  renderSkillModal();
}

/* ---------- ドラッグ (マウス・指・ペン共通の pointer イベント) ---------- */
function skmEndDrag(){
  if (skmGhost){ skmGhost.remove(); skmGhost = null; }
  skmEl.root.classList.remove("dragging");
  skmDrag = null;
}
skmEl.root.addEventListener("pointerdown", e => {
  if (skmDrag) return;
  const t = e.target.closest(".sk-mat"), sl = e.target.closest(".sk-slot");
  if (!t && !sl) return;
  const from = t ? -1 : +sl.dataset.slot, key = t ? t.dataset.mat : skmS().prio[from];
  if (t && skmS().prio.indexOf(key) < 0 && !subCanReach(subs[skmWho], MAT_ID[key])){ sfx("ui/deny"); return; }   // いま取りに行けない素材は選べない
  skmDrag = { key, from, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: -1 };
  e.preventDefault();
});
window.addEventListener("pointermove", e => {
  const d = skmDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (!d.key || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまではタップ扱い (空きの枠は動かさない)
    d.moving = true;
    skmGhost = document.createElement("div");
    skmGhost.className = "cgm-ghost skm-ghost";
    skmGhost.innerHTML = prioIcon(d.key, "cg-ico");
    document.body.appendChild(skmGhost);
    skmEl.root.classList.add("dragging");
    sfx("eq/lift");
    renderSkillModal();
  }
  if (skmGhost) skmGhost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  const hit = document.elementFromPoint(e.clientX, e.clientY), sl = hit && hit.closest(".sk-slot"), over = sl ? +sl.dataset.slot : -1;
  if (over !== d.over){
    d.over = over;
    if (over >= 0) sfx("ui/tick", 0.9, dspSemi([7, 4, 0][over] || 0));
    renderSkillModal();
  }
});
function skmPointerUp(e, cancelled){
  const d = skmDrag;
  if (!d || e.pointerId !== d.id) return;
  skmEndDrag();
  if (cancelled){ renderSkillModal(); return; }
  if (!d.moving){ skmTap(d); return; }
  if (d.over >= 0 && d.from >= 0) skmSwap(d.from, d.over);                  // 枠を枠へ: 入れかえ
  else if (d.over >= 0){ skmSel = d.over; skmSet(d.over, d.key, false); }    // 素材を枠へ
  else if (d.from >= 0) skmSet(d.from, "", false);                         // 枠から外へ出した: 空ける
  else { renderSkillModal(); sfx("eq/cancel"); }                           // どこにも落とさなかった
}
// タップ: 素材 → 選んでいる枠へ (次の空いている枠を選ぶ) / 枠 → 選ぶ (選んでいる枠なら空ける)
function skmTap(d){
  if (d.from < 0){ skmSet(skmSel, d.key, true); return; }
  if (d.from === skmSel && d.key){ skmSet(d.from, "", false); return; }
  skmSel = d.from;
  sfx("ui/tick", 0.8, dspSemi([7, 4, 0][d.from] || 0));
  renderSkillModal();
}
window.addEventListener("pointerup", e => skmPointerUp(e, false));
window.addEventListener("pointercancel", e => skmPointerUp(e, true));

/* ---------- 開く / 閉じる ---------- */
$("skmClose").addEventListener("click", () => setSkillModal(false));
skmEl.root.addEventListener("click", e => { if (e.target === skmEl.root) setSkillModal(false); });   // 暗い背景を押したら閉じる
skmEl.who.addEventListener("click", e => {
  const b = e.target.closest("[data-who]");
  if (!b || +b.dataset.who === skmWho || skmDrag) return;
  skmWho = +b.dataset.who; skmSel = skmFirstEmpty();
  sfx("ui/tab", 1, dspSemi([5, 7, 9, 12][skmWho] || 5));
  renderSkillModal();
});
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && skillOpen) setSkillModal(false);
});
