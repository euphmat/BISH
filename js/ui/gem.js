"use strict";
/* =========================================================
   ui/gem.js - 宝石 (ジェム) を挿す段 (装備モーダルの中。開いている間はゲームが止まる)

   宝石は **素材を壊したときに超低確率で手に入り、装備と船体に挿す** (data/gem.js・game/gem.js)。
   ここは挿す・外す・移すと、磨く (同じ宝石を 1 つ使って ★ を上げる。data/gem.js の gemPolish)。持っている宝石が 1 つも無い間は、この段を出さない (はじめは画面を増やさない)。
   - 上の段 = 挿す所: 見ている機体に付けている装備と「機体」(船体)。装備の絵と、ソケットの点 (GEM_SOCKETS 個)。
       どの機体にも付けていない装備に挿したままの宝石も出す (外せるように)
       点: 挿してある = 宝石の絵 / 空き = 黄色の点線の六角 / まだ開いていない = 灰色の鍵 (下に開く条件の札)
   - 下の段 = 持っている宝石 (右上に余っている数・名前の上に ★。全部挿してあるものは薄く)。
       磨ける宝石 (同じものが余っている) には下に「磨く」の札。押すと磨く (宇宙基地でだけ。外では暗く、押すと断りの音)
   - ドラッグ: 宝石 → 点 で挿す / 点 → 点 で移す / 点 → 下の段 で外す (ほかの所で離すと何もしない)
   - タップ: 宝石を押す → 挿せる所が 1 つならそこへ、いくつもあれば光らせて選ばせる (装備の付け替えと同じ)
             空きの点を押す → 挿せる宝石が 1 つならそれを、いくつもあれば光らせて選ばせる
             挿してある点を押す → 外す / まだ開いていない点 → 開く条件を札に出す
   - 挿した宝石は札に 名前・小さな解説・いちばん大事な数字 (gemInfo) を出す
   - 宝石は **装備そのもの** に挿すので、装備をサブ機へ付け替えると宝石も一緒に動く (data/gem.js)
   - 強化の画面 (ui/panel.js) の詳細にも同じ点の段を出す (押すとこの画面が開く)
   ========================================================= */

let gemSel = "";       // 選んでいる宝石 (キー。いくつも挿せる所があるとき)
let gemPickS = null;   // 選んでいる空きのソケット { owner, n }
let gemDrag = null;    // ドラッグ中 { key, from: { owner, n } | null, dot, id, x0, y0, moving, over: { owner, n } | "shelf" | null }
let gemGhost = null;   // 指について来る宝石
let gemNote = "";      // 下の札 (選んだ宝石の効果 / ソケットが開く条件)
const gmEl = { wrap: $("gemWrap"), parts: $("gemParts"), shelf: $("gemShelf"), note: $("gemNote") };

const gemUiReset = () => { gemSel = ""; gemPickS = null; gemNote = ""; };
// いま動かしている (選んでいる) 宝石
const gmHeld = () => (gemDrag && gemDrag.moving ? gemDrag.key : gemSel);
const gemOwnerName = owner => owner === GEM_HULL ? GEM_PART_NAME.hull : (PANEL_SHORT[owner] || EQUIPS[owner].name);
const gemOwnerArt = owner => owner === GEM_HULL ? "ship/body" : equipIcon(EQUIPS[owner]);
const gemLine = k => { const g = GEMS[k]; return `<b>${g.name}<i class="gm-star">${gemStarText(k)}</i></b><small>${g.desc}</small><em>${gemInfo(g)}</em>`; };

// 挿す所の並び: 見ている機体の装備 (受け口の順) → 機体 → どの機体にも付けていないのに宝石が入っている装備
function gemOwnerList(){
  const eq = eqmEq(), out = [];
  for (const s of SLOT_KEYS){ const k = eq[s]; if (k && EQUIPS[k] && !out.includes(k)) out.push(k); }
  out.push(GEM_HULL);
  for (const k in state.socket){
    if (k === GEM_HULL || !EQUIPS[k] || out.includes(k)) continue;
    const a = state.socket[k];
    if (Array.isArray(a) && a.some(Boolean) && !isEquipped(k) && !onSub(k)) out.push(k);
  }
  return out;
}

/* ---------- 画面を作る (開いたとき・挿したときだけ。毎フレームではない) ---------- */
function gemChipHTML(owner){
  const a = gemSocket(owner), open = gemSlots(owner), held = gmHeld(), d = gemDrag && gemDrag.moving ? gemDrag : null;
  let dots = "";
  for (let n = 0; n < GEM_SOCKETS; n++){
    const k = a[n], lock = n >= open;
    const fit = !!held && !lock && gemFits(held, owner) && !a.includes(held) && (gemFree(held) > 0 || !!(d && d.from));
    const cls = ["gm-dot", k ? "on" : lock ? "lk" : "em", fit ? "fit" : "",
      d && d.over && d.over.owner === owner && d.over.n === n ? "over" : "",
      gemPickS && gemPickS.owner === owner && gemPickS.n === n ? "sel" : "",
      d && d.from && d.from.owner === owner && d.from.n === n ? "lifted" : ""].join(" ");
    const title = k ? GEMS[k].name : lock ? gemSlotNeed(owner, n) : GEM_PART_NAME[owner === GEM_HULL ? "hull" : EQUIPS[owner].slot];
    dots += `<button class="${cls}" data-own="${owner}" data-n="${n}" title="${title}">${
      k ? svgUse("gem/" + k, "gm-dsvg") : uiIcon(lock ? "socket_lock" : "socket", "gm-dsvg")}</button>`;
  }
  return `<div class="gm-chip${owner === GEM_HULL ? " hull" : ""}">
    <span class="gm-top">${svgUse(gemOwnerArt(owner), "gm-eq")}<b>${gemOwnerName(owner)}</b></span>
    <span class="gm-dots">${dots}</span>
    ${open < GEM_SOCKETS ? `<span class="gm-need">${gemSlotNeed(owner, open)}</span>` : ""}</div>`;
}

function gemShelfHTML(){
  const keys = gemOwnedKeys(), p = gemPickS;
  return keys.map(k => {
    const g = GEMS[k], free = gemFree(k);
    const fit = !!p && free > 0 && gemFits(k, p.owner) && !gemSocket(p.owner).includes(k);
    return `<button class="gm-item${free ? "" : " used"}${gemSel === k ? " sel" : ""}${fit ? " fit" : ""}${
      gemDrag && gemDrag.moving && gemDrag.key === k && !gemDrag.from ? " lifted" : ""}" data-gkey="${k}" title="${g.name}">${
      svgUse("gem/" + k, "gm-svg")}<i class="gm-star s${gemStar(k)}">${gemStarText(k)}</i><b>${g.name}</b><em>${free}</em>${
      gemCanPolish(k) ? `<span class="gm-pol${atBase() ? "" : " off"}" data-polish="${k}">磨く ${"★".repeat(gemStar(k) + 1)}</span>` : ""}</button>`;
  }).join("");
}

function gemRender(){
  if (!gmEl.wrap) return;
  const show = gemOwnedKeys().length > 0;
  setHidden(gmEl.wrap, !show);
  if (!show) return;
  setHTML(gmEl.parts, gemOwnerList().map(gemChipHTML).join(""));
  setHTML(gmEl.shelf, gemShelfHTML());
  setCls(gmEl.shelf, "gm-shelf" + (gemDrag && gemDrag.over === "shelf" ? " over" : ""));
  setHTML(gmEl.note, gemNote);
  setHidden(gmEl.note, !gemNote);
}

/* ---------- 挿す / 外す ---------- */
// change() が true を返したら音と保存。kind: "put" = 挿した・移した / "take" = 外した
function gemCommit(change, kind, k){
  if (change()){
    kind === "take" ? sfx("eq/detach") : sfx("crystal/chip", 0.7, 1.22);
    gemSel = ""; gemPickS = null;
    gemNote = kind === "take" ? "" : gemLine(k);
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
  } else { sfx("ui/deny"); }
  gemRender();
}

function gemTapGem(k){
  if (gemPickS && gemFits(k, gemPickS.owner) && gemFree(k) > 0 && !gemSocket(gemPickS.owner).includes(k)){
    const p = gemPickS;
    gemCommit(() => gemPut(k, p.owner, p.n), "put", k);
    return;
  }
  const spots = [];
  if (gemFree(k) > 0) for (const o of gemOwnerList()){ const n = gemFits(k, o) ? gemFreeSlot(k, o) : -1; if (n >= 0) spots.push({ owner: o, n }); }
  if (!spots.length){ gemUiReset(); gemNote = gemLine(k); sfx("ui/deny"); gemRender(); return; }   // 挿せる所が無い (全部挿してある・部位が無い)
  if (spots.length === 1){ gemCommit(() => gemPut(k, spots[0].owner, spots[0].n), "put", k); return; }
  gemSel = gemSel === k ? "" : k;   // いくつもある: 光らせて選ばせる
  gemPickS = null;
  gemNote = gemSel ? gemLine(k) : "";
  sfx("eq/hover", 1, 1.3);
  gemRender();
}

function gemTapDot(owner, n){
  const a = gemSocket(owner);
  if (a[n]){ const k = a[n]; gemCommit(() => gemTake(owner, n), "take", k); return; }   // 挿してある: 外す
  if (n >= gemSlots(owner)){   // まだ開いていない
    gemUiReset();
    gemNote = `<b>${gemOwnerName(owner)}</b><small>${gemSlotNeed(owner, n)} で開く</small>`;
    sfx("ui/deny"); gemRender(); return;
  }
  if (gemSel && gemFits(gemSel, owner) && gemFree(gemSel) > 0 && !a.includes(gemSel)){
    const k = gemSel;
    gemCommit(() => gemPut(k, owner, n), "put", k);
    return;
  }
  const fits = gemOwnedKeys().filter(k => gemFits(k, owner) && gemFree(k) > 0 && !a.includes(k));
  if (!fits.length){ gemUiReset(); sfx("ui/deny"); gemRender(); return; }
  if (fits.length === 1){ gemCommit(() => gemPut(fits[0], owner, n), "put", fits[0]); return; }
  gemPickS = gemPickS && gemPickS.owner === owner && gemPickS.n === n ? null : { owner, n };   // 挿せる宝石を光らせて選ばせる
  gemSel = ""; gemNote = "";
  sfx("eq/hover", 1, 1.15);
  gemRender();
}

/* ---------- 磨く (同じ宝石を 1 つ使って ★ を上げる。宇宙基地でだけ) ---------- */
function gemTapPolish(k){
  gemUiReset();
  if (gemPolish(k)){
    sfx("crystal/chip", 0.8, 1.5); sfx("awaken", 0.6);
    gemNote = gemLine(k);
    gemPolished = k;
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
  } else { sfx("ui/deny"); gemNote = gemLine(k); }
  gemRender();
  if (gemPolished && gmEl.note && gmEl.note.animate) gmEl.note.animate([{ transform: "scale(1.12)", filter: "brightness(1.8)" }, { transform: "scale(1)", filter: "brightness(1)" }], { duration: 420, easing: "ease-out" });
  gemPolished = "";
}
let gemPolished = "";   // 直前に磨いた宝石 (札を光らせる)

/* ---------- ドラッグ (マウス・指・ペン共通の pointer イベント) ---------- */
function gemEndDrag(){
  if (gemGhost){ gemGhost.remove(); gemGhost = null; }
  gemDrag = null;
}

if (gmEl.wrap) gmEl.wrap.addEventListener("pointerdown", e => {
  if (gemDrag) return;
  const pol = e.target.closest("[data-polish]");
  if (pol){ e.preventDefault(); gemTapPolish(pol.dataset.polish); return; }
  const item = e.target.closest(".gm-item"), dot = e.target.closest(".gm-dot");
  if (item){
    const k = item.dataset.gkey;
    if (!k) return;
    gemDrag = { key: gemFree(k) > 0 ? k : "", from: null, dot: null, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: null };
    gemDrag.tap = k;
  } else if (dot){
    const owner = dot.dataset.own, n = +dot.dataset.n, k = gemSocket(owner)[n];
    gemDrag = { key: k || "", from: k ? { owner, n } : null, dot: { owner, n }, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: null };
  } else return;
  e.preventDefault();
});

window.addEventListener("pointermove", e => {
  const d = gemDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (!d.key || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまではタップ扱い
    d.moving = true;
    gemGhost = document.createElement("div");
    gemGhost.className = "gm-ghost";
    gemGhost.innerHTML = svgUse("gem/" + d.key, "gm-gsvg");
    document.body.appendChild(gemGhost);
    sfx("eq/lift");
    gemRender();
  }
  if (gemGhost) gemGhost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const dot = hit && hit.closest(".gm-dot.fit");
  const over = dot ? { owner: dot.dataset.own, n: +dot.dataset.n } : hit && d.from && hit.closest(".gm-shelf") ? "shelf" : null;
  const same = over === d.over || (over && d.over && over !== "shelf" && d.over !== "shelf" && over.owner === d.over.owner && over.n === d.over.n);
  if (!same){
    if (over) over === "shelf" ? sfx("ui/tick", 0.8, dspSemi(-7)) : sfx("eq/hover", 1, 1.25);
    d.over = over;
    gemRender();
  }
});

function gemPointerUp(e, cancelled){
  const d = gemDrag;
  if (!d || e.pointerId !== d.id) return;
  const moved = d.moving;
  gemEndDrag();
  if (cancelled){ gemRender(); return; }
  if (!moved){ d.dot ? gemTapDot(d.dot.owner, d.dot.n) : gemTapGem(d.tap); return; }
  if (d.over === "shelf"){ gemCommit(() => gemTake(d.from.owner, d.from.n), "take", d.key); return; }   // 下の段へ出した: 外す
  if (d.over){
    const o = d.over, f = d.from, k = d.key;
    gemCommit(() => {
      if (f) gemTake(f.owner, f.n);
      const ok = gemPut(k, o.owner, o.n);
      if (!ok && f) gemPut(k, f.owner, f.n);   // 挿せなかったら元へ戻す
      return ok;
    }, "put", k);
    return;
  }
  sfx("eq/cancel"); gemRender();   // どこにも挿さなかった
}
window.addEventListener("pointerup", e => gemPointerUp(e, false));
window.addEventListener("pointercancel", e => gemPointerUp(e, true));

// 下の段の宝石にカーソルを乗せると、札に効果が出る (札だけ書き換える)
if (gmEl.shelf){
  gmEl.shelf.addEventListener("pointerover", e => {
    const it = e.target.closest(".gm-item");
    if (!it || gemDrag || gemSel) return;
    const k = it.dataset.gkey;
    if (k){ setHTML(gmEl.note, gemLine(k)); setHidden(gmEl.note, false); }
  });
  gmEl.shelf.addEventListener("pointerout", () => {
    if (gemDrag || gemSel) return;
    setHTML(gmEl.note, gemNote);
    setHidden(gmEl.note, !gemNote);
  });
}

/* ---------- 強化の画面 (ui/panel.js) の詳細に出す点の段 ----------
   読むだけ (押すと装備画面が開く)。持っている宝石が無い間・ソケットがまだ無い間は出さない */
function gemSockRow(owner, own){
  if (!own || !gemOwnedKeys().length) return "";
  const a = gemSocket(owner), open = gemSlots(owner);
  if (!open && !a.some(Boolean)) return "";
  let dots = "";
  for (let n = 0; n < GEM_SOCKETS; n++){
    const k = a[n], lock = !k && n >= open;
    dots += `<i class="ug-dot${k ? " on" : lock ? " lk" : ""}">${
      k ? svgUse("gem/" + k, "ug-svg") : uiIcon(lock ? "socket_lock" : "socket", "ug-svg")}</i>`;
  }
  return `<button class="ud-gems" data-gown="${owner}">${uiIcon("gem", "ug-ico")}${dots}</button>`;
}
// 点の段を押したら、その装備を付けている機体の装備画面へ
$("tabBody").addEventListener("click", e => {
  const b = e.target.closest("[data-gown]");
  if (!b) return;
  const o = b.dataset.gown, k = o === GEM_HULL ? 0 : onSub(o);
  setEquipModal(true, o === GEM_HULL ? undefined : k ? k - 1 : "main");
});

/* ---------- 宝石を手に入れたときの札 (ユーザーの指示: 豪華な演出) ----------
   画面のまん中あたりに 3 秒ほど出て消える。光条が回り、宝石が大きく飛び出し、名前・部位・解説・数字が並ぶ。
   動きは CSS だけ (節目の知らせと同じ a / b のクラスの入れ替えで、出すたびにはじめから動かす)。
   タイマーも毎フレームの JS も無く、終わると何も残らない。キャンバスの光は render/gem-fx.js の drawGemBorn */
const ggEl = { card: $("ggCard"), rays: $("ggRays"), art: $("ggArt"), name: $("ggName"), part: $("ggPart"),
               desc: $("ggDesc"), info: $("ggInfo"), alt: false, last: "", n: 0 };
function gemGetCard(g, n){
  const E = ggEl;
  if (!E.card) return;
  E.alt = !E.alt; E.last = g.key; E.n++;
  setHTML(E.art, svgUse("gem/" + g.key, "gg-svg"));
  if (!E.rays.firstChild) setHTML(E.rays, svgUse("fx/gem_rays", "gg-rsvg"));
  setText(E.name, gemStar(g.key) > 1 ? g.name + " " + gemStarText(g.key) : g.name);   // (磨いた宝石は ★ も)
  setText(E.part, GEM_PART_NAME[g.part]);
  setText(E.desc, g.desc);
  setText(E.info, (n > 1 ? `${gemInfo(g)} ×${n}` : gemInfo(g)) + (gemCanPolish(g.key) ? `・磨ける ${"★".repeat(gemStar(g.key) + 1)}` : ""));
  E.card.className = `gg-card ${E.alt ? "a" : "b"}${state.fxLow ? " low" : ""}`;
}
