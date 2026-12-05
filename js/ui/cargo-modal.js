"use strict";
/* =========================================================
   ui/cargo-modal.js - 積み荷の画面 (開いている間はゲームが止まる)

   見つけた素材を並べる (積んでいるものが先・多い順)。素材ごとに:
   - 「捨てる」のハッチへドラッグ → その素材を全部捨てる (タップでも捨てる)。直前の1回だけ「戻す」で戻せる
   - 右上の丸 (拾わない) → 押すと、その素材は壊しても積み荷に入らなくなる (もう一度押すと戻る)
     例: 鉄を探しているあいだ石を拾わない。宇宙基地でも切り替えられる (出撃の前に決めておける)
   説明文は出さない。アイコン・名前・個数だけ
   開く: HUD の積み荷のゲージ (と帰還計) / C キー。救難の途中は開かない
   ========================================================= */

let cargoOpen = false;
let cgmDrag = null;    // ドラッグ中 { key, id, x0, y0, moving, over }
let cgmGhost = null;
let cgmUndo = null;    // 直前に捨てたもの (戻せる) { key, n, xp }
const cgmEl = { root: $("cargoOverlay"), grid: $("cgmGrid"), hatch: $("cgmHatch"), undo: $("cgmUndo"), n: $("cgmN"), cap: $("cgmCap"), bar: $("cgmBar"), fill: $("cgmFill") };
$("cgmIco").innerHTML = uiIcon("cargo", "cgm-svg");
$("cgmHatchIco").innerHTML = uiIcon("dump", "cgm-hsvg");

function setCargoModal(open){
  if (open === cargoOpen || (open && rescue.on)) return;
  if (open){
    if (settingsOpen) setSettings(false);
    if (equipOpen) setEquipModal(false);
    if (newsOpen) setNews(false);
    if (museumOpen) setMuseum(false);
    if (travelOpen) setTravel(false);
    if (skillOpen) setSkillModal(false);
    if (typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
  }
  cargoOpen = open;
  sfx(open ? "eq/open" : "eq/close", 0.9, dspSemi(-3));
  cgmEl.root.hidden = !open;
  cgmUndo = null;
  if (open){ clearInput(); if (window.mobileStickReset) mobileStickReset(); renderCargoModal(); }
  else cgmEndDrag();
  syncUiOpen();
}

// 並べる素材: 積んでいるもの (多い順) → いまの星の見つけたもの (素材の順。拾わない素材を決められる)
function cgmList(){
  const carried = MAT_LIST.filter(m => state.cargo[m.key] > 0).sort((a, b) => state.cargo[b.key] - state.cargo[a.key]);
  return carried.concat(STAR_MATS.filter(m => state.found[m.key] && !(state.cargo[m.key] > 0)));
}
function renderCargoModal(){
  const d = cgmDrag && cgmDrag.moving ? cgmDrag : null, cap = cargoCap();
  setText(cgmEl.n, fmt(cargo.n));
  setText(cgmEl.cap, "/" + fmt(cap));
  setWidth(cgmEl.fill, cargo.n / cap * 100);
  setClass(cgmEl.bar, "full", cargo.n >= cap);
  const list = cgmList();
  cgmEl.grid.innerHTML = list.length ? list.map(m => {
    const n = state.cargo[m.key] || 0, skip = !!state.skip[m.key];
    return `<div class="cg-tile${n ? " carry" : " zero"}${skip ? " skip" : ""}${d && d.key === m.key ? " lifted" : ""}" data-mat="${m.key}" style="--mc:${m.color}">
      <button class="cg-skip" data-skip="${m.key}" aria-pressed="${skip}" title="拾わない">${uiIcon("skip", "cg-ssvg")}</button>
      <div class="cg-art">${matIcon(m.key, "cg-ico")}</div>
      <span class="cg-name">${m.name}</span><b class="cg-n">${n ? fmt(n) : "—"}</b>
    </div>`;
  }).join("") : `<div class="cg-empty">${uiIcon("cargo", "cg-esvg")}</div>`;
  cgmEl.hatch.classList.toggle("armed", !!d);
  cgmEl.hatch.classList.toggle("over", !!(d && d.over));
  cgmEl.undo.hidden = !cgmUndo;
  if (cgmUndo) cgmEl.undo.innerHTML = `${matIcon(cgmUndo.key, "cgm-usvg")}<span>戻す</span><b>+${fmt(cgmUndo.n)}</b>`;
}

// 捨てる / 戻す / 拾わない
function cgmDump(key){
  const u = dumpMat(key);
  if (!u){ sfx("ui/deny"); return; }
  cgmUndo = u;
  sfx("eq/detach"); sfx("boost/off", 0.8, 0.8, 0, 0.08);
  cgmChanged();
}
function cgmUndoLast(){
  if (!cgmUndo || !undumpMat(cgmUndo)){ sfx("ui/deny"); return; }
  cgmUndo = null;
  sfx("eq/nose", 0.8);
  cgmChanged();
}
function cgmSkip(key){
  const on = toggleSkip(key);
  sfx(on ? "ui/off" : "ui/on");
  cgmChanged();
}
function cgmChanged(){ saveState(); panelDirty = true; updatePanel(); updateHUD(); renderCargoModal(); }

/* ---------- ドラッグ (マウス・指・ペン共通の pointer イベント) ---------- */
function cgmEndDrag(){
  if (cgmGhost){ cgmGhost.remove(); cgmGhost = null; }
  cgmEl.root.classList.remove("dragging");
  cgmDrag = null;
}
cgmEl.root.addEventListener("pointerdown", e => {
  if (cgmDrag || e.target.closest("[data-skip]")) return;
  const t = e.target.closest(".cg-tile");
  if (!t || !(state.cargo[t.dataset.mat] > 0)) return;
  cgmDrag = { key: t.dataset.mat, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: false };
  e.preventDefault();
});
window.addEventListener("pointermove", e => {
  const d = cgmDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまではタップ扱い
    d.moving = true;
    cgmGhost = document.createElement("div");
    cgmGhost.className = "cgm-ghost";
    cgmGhost.innerHTML = matIcon(d.key, "cg-ico");
    document.body.appendChild(cgmGhost);
    cgmEl.root.classList.add("dragging");
    sfx("eq/lift");
    renderCargoModal();
  }
  if (cgmGhost) cgmGhost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  const hit = document.elementFromPoint(e.clientX, e.clientY), over = !!(hit && hit.closest(".cgm-hatch"));
  if (over !== d.over){
    d.over = over;
    if (over) sfx("ui/tick", 0.9, dspSemi(-5));
    renderCargoModal();
  }
});
function cgmPointerUp(e, cancelled){
  const d = cgmDrag;
  if (!d || e.pointerId !== d.id) return;
  cgmEndDrag();
  if (cancelled){ renderCargoModal(); return; }
  if (!d.moving || d.over) cgmDump(d.key);            // タップ / ハッチに落とした
  else { renderCargoModal(); sfx("eq/cancel"); }       // どこにも落とさなかった
}
window.addEventListener("pointerup", e => cgmPointerUp(e, false));
window.addEventListener("pointercancel", e => cgmPointerUp(e, true));

/* ---------- 開く / 閉じる ---------- */
cgmEl.grid.addEventListener("click", e => { const s = e.target.closest("[data-skip]"); if (s) cgmSkip(s.dataset.skip); });
cgmEl.undo.addEventListener("click", cgmUndoLast);
$("cgmClose").addEventListener("click", () => setCargoModal(false));
cgmEl.root.addEventListener("click", e => { if (e.target === cgmEl.root) setCargoModal(false); });   // 暗い背景を押したら閉じる
$("cargoBar").addEventListener("click", () => setCargoModal(true));
$("hudTrip").addEventListener("click", () => setCargoModal(true));
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && cargoOpen){ setCargoModal(false); return; }
  if (e.key.toLowerCase() === "c" && !e.repeat && !settingsOpen && started) setCargoModal(!cargoOpen);
});
