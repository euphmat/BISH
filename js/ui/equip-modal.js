"use strict";
/* =========================================================
   ui/equip-modal.js - 装備モーダル (開いている間はゲームが止まる)

   大きな機体の上に、スロットごとの「受け口」がある。
   - 予備の装備を受け口へドラッグ → 付く (付いていた装備は予備に戻る)
   - 付いている装備を機体の外へドラッグ → 外れて予備に戻る
   - ドラッグ中は、付けたらどう見えるかを機体にそのまま映す
   - 予備の装備をタップ (クリック) しても、そのスロットに付く (スマホで手早く)
   装備は「機体の上」か「予備」のどちらか1か所にだけ出す (同じ絵を何度も並べない)。
   開く: 右パネルの機体カード / HUD の装備 / E キー / スマホの左下メニュー
   ========================================================= */

let equipOpen = false;
let eqmDrag = null;      // ドラッグ中 { key, from: スロット名 | "inv", id, x0, y0, moving, over: スロット名 | "inv" | null }
let eqmPreview = null;   // ドラッグ中に機体へ映す装備の組み合わせ (null = いまの装備)
let eqmGhost = null;
const eqmEl = { root: $("equipOverlay"), ship: $("eqmShip"), sockets: $("eqmSockets"), inv: $("eqmInv"), stat: $("eqmStat") };

function setEquipModal(open){
  if (open === equipOpen) return;
  if (open && settingsOpen) setSettings(false);
  if (open && typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
  equipOpen = open;
  eqmEl.root.hidden = !open;
  if (open){ clearInput(); if (window.mobileStickReset) mobileStickReset(); renderEquipModal(); }
  else eqmEndDrag();
  syncUiOpen();
}

function renderEquipModal(justSlot){
  const equip = eqmPreview || state.equip, d = eqmDrag && eqmDrag.moving ? eqmDrag : null, V = SHIP_VIEW;
  eqmEl.ship.innerHTML = shipComposite({ equip, animate: true, cls: "eqm-svg" });
  eqmEl.sockets.innerHTML = Object.keys(SLOTS).map(slot => {
    const [ax, ay, aw, ah] = SLOTS[slot].area;
    const box = `left:${(ax - V[0]) / V[2] * 100}%;top:${(ay - V[1]) / V[3] * 100}%;width:${aw / V[2] * 100}%;height:${ah / V[3] * 100}%`;
    const cls = ["socket", equip[slot] ? "filled" : "empty",
      d && canEquip(d.key, slot) ? "valid" : "", d && d.over === slot ? "over" : "", justSlot === slot ? "just" : ""].join(" ");
    return `<div class="${cls}" data-slot="${slot}" style="${box}"><span class="socket-tag">${SLOTS[slot].name}</span></div>`;
  }).join("");
  const spares = spareEquips(equip);
  eqmEl.inv.innerHTML = spares.length ? spares.map(k => {
    const e = EQUIPS[k], dragging = d && d.key === k;
    return `<button class="inv-item${dragging ? " lifted" : ""}" data-key="${k}" title="${SLOTS[e.slot].name}へドラッグ (タップでも付く)">
      ${svgUse(e.art, "inv-svg")}<b>${e.name}</b><small>${SLOTS[e.slot].name}</small></button>`;
  }).join("") : `<div class="inv-empty">外した装備はここに入る</div>`;
  eqmEl.root.querySelector(".eqm-inv-wrap").classList.toggle("over", !!(d && d.over === "inv"));
  const p = digPower(equip), now = digPower(state.equip);
  eqmEl.stat.innerHTML = p
    ? `掘る力 <b>${fmt1(p)}</b><small>/秒</small>${eqmPreview && p !== now ? `<em class="${p > now ? "up" : "down"}">${p > now ? "▲" : "▼"} ${fmt1(Math.abs(p - now))}</em>` : ""}`
    : `<span class="none">ドリルが無いと掘れない</span>`;
}

// 付け替えを確定する
function eqmCommit(change, slot){
  eqmPreview = null;
  if (change()){
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
    renderEquipModal(slot);
  } else renderEquipModal();
}

/* ---------- ドラッグ (マウス・指・ペン共通の pointer イベント) ---------- */
function eqmPreviewFor(d){
  const base = Object.assign({}, state.equip);
  if (d.from !== "inv") base[d.from] = "";                    // 持ち上げた装備は機体から外れて見える
  if (d.over && d.over !== "inv"){ for (const s in base) if (base[s] === d.key) base[s] = ""; base[d.over] = d.key; }
  return base;
}
function eqmMoveGhost(x, y){ if (eqmGhost) eqmGhost.style.transform = `translate(${x}px, ${y}px)`; }
function eqmEndDrag(){
  if (eqmGhost){ eqmGhost.remove(); eqmGhost = null; }
  eqmEl.root.classList.remove("dragging");
  eqmDrag = null;
}

eqmEl.root.addEventListener("pointerdown", e => {
  if (eqmDrag) return;
  const item = e.target.closest(".inv-item"), sock = e.target.closest(".socket.filled");
  if (!item && !sock) return;
  const key = item ? item.dataset.key : state.equip[sock.dataset.slot];
  if (!key) return;
  eqmDrag = { key, from: item ? "inv" : sock.dataset.slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: item ? null : sock.dataset.slot };
  e.preventDefault();
});
window.addEventListener("pointermove", e => {
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまではタップ扱い
    d.moving = true;
    eqmGhost = document.createElement("div");
    eqmGhost.className = "eqm-ghost";
    eqmGhost.innerHTML = svgUse(EQUIPS[d.key].art, "inv-svg");
    document.body.appendChild(eqmGhost);
    eqmEl.root.classList.add("dragging");
  }
  eqmMoveGhost(e.clientX, e.clientY);
  // 指の下にあるもの: 付けられる受け口 / 予備の置き場 / それ以外
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const sock = hit && hit.closest(".socket"), slot = sock && sock.dataset.slot;
  const over = slot && canEquip(d.key, slot) ? slot : hit && hit.closest(".eqm-inv-wrap") ? "inv" : null;
  if (over !== d.over || !eqmPreview){ d.over = over; eqmPreview = eqmPreviewFor(d); renderEquipModal(); }
});
function eqmPointerUp(e, cancelled){
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  const moved = d.moving;
  eqmEndDrag();
  if (cancelled){ eqmPreview = null; renderEquipModal(); return; }
  if (!moved){   // タップ: 予備の装備なら、そのスロットに付ける
    if (d.from === "inv") eqmCommit(() => equipItem(d.key), EQUIPS[d.key].slot);
    return;
  }
  if (d.over && d.over !== "inv") eqmCommit(() => equipItem(d.key, d.over), d.over);   // 受け口に落とした
  else if (d.from !== "inv") eqmCommit(() => unequipSlot(d.from));                    // 機体から外へ出した
  else { eqmPreview = null; renderEquipModal(); }                                       // どこにも付けなかった
}
window.addEventListener("pointerup", e => eqmPointerUp(e, false));
window.addEventListener("pointercancel", e => eqmPointerUp(e, true));

/* ---------- 開く / 閉じる ---------- */
$("eqmClose").addEventListener("click", () => setEquipModal(false));
eqmEl.root.addEventListener("click", e => { if (e.target === eqmEl.root) setEquipModal(false); });   // 暗い背景を押したら閉じる
$("eqChip").addEventListener("click", () => setEquipModal(true));
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && equipOpen){ setEquipModal(false); return; }
  if (e.key.toLowerCase() === "e" && !e.repeat && !settingsOpen) setEquipModal(!equipOpen);
});
