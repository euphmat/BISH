"use strict";
/* =========================================================
   ui/equip-modal.js - 装備モーダル (開いている間はゲームが止まる)

   大きな機体の上に、スロットごとの「受け口」がある。受け口は付く所の形に描く (SVG の path。data/equipment.js の SLOTS.shapes):
     メインウェポン = 機首 / サブウェポン = 両翼 (左右の翼の形) / ボム = エンジンの間 / ボット = 機体の右の格納庫に 3 つ
   - 予備の装備を受け口へドラッグ → 付く (付いていた装備は予備に戻る)
   - 付いている装備を機体の外へドラッグ → 外れて予備に戻る。付いている装備をタップしても外れる
   - 予備の装備をタップ → その種類の空いている受け口に付く
   - 空きの受け口をタップ → 付けられる予備が1つならそれが付く。いくつもあれば、それらが光り、次にタップしたものがその受け口に付く
   - ドラッグ中は、付けたらどう見えるかを機体にそのまま映す
   予備の欄は小さなタイルの格子 (スマホでも 1 画面に収まるように)。まだ作っていない装備も薄く並べる (制作の素材だけ)。
     押すと強化の画面でその装備が開く (panelGo。制作は宇宙基地で)
   機体の枠は画面の高さから大きさを決める (css の .eqm-ship-box)。縮めて切れることはない
   サブ機を持っていれば、見出しの切り替え (自機 | サブ1 | … | サブ4) で、サブ機の装備も同じように付け替えられる (game/sub.js)。
     装備は1つずつ: ほかの機体に付いている装備は予備に出ない (外すと予備に入る)
     優先採掘 (サブ機のスキル) を搭載したサブ機を見ているときは、見出しに「優先採掘」と優先の素材 3 つ。押すと設定の画面 (ui/sub-skill.js)
   装備は「機体の上」か「予備」のどちらか1か所にだけ出す (同じ絵を何度も並べない)。
   開く: 右パネルの機体カード / HUD の装備 / E キー / スマホの左下メニュー
   ========================================================= */

let equipOpen = false;
let eqmDrag = null;      // ドラッグ中 { key, from: スロット名 | "inv", id, x0, y0, moving, over: スロット名 | "inv" | null }
let eqmPreview = null;   // ドラッグ中に機体へ映す装備の組み合わせ (null = いまの装備)
let eqmGhost = null;
let eqmPick = null;      // 空きの受け口をタップして選んでいる (次にタップした予備をここへ付ける)
let eqmWho = "main";     // 付け替えている機体 ("main" = 自機 / "0"〜"3" = サブ機 k)
const eqmEl = { root: $("equipOverlay"), invWrap: $("eqmInvWrap"), ship: $("eqmShip"), sockets: $("eqmSockets"), inv: $("eqmInv"), stat: $("eqmStat"), bay: $("eqmBotBay"), who: $("eqmWho"), skill: $("eqmSkill") };
// 付け替えているサブ機 (自機なら null) / 付け替えている機体の装備
const eqmSub = () => { const s = eqmWho === "main" ? null : subs[+eqmWho]; return s && s.S ? s : null; };
const eqmEq = () => { const s = eqmSub(); return s ? s.S.equip : state.equip; };

// who = 開くときの機体 ("main" で自機・数でサブ機 k。省くと前のまま。そのサブ機を持っていなければ自機)
function setEquipModal(open, who){
  if (who !== undefined) who = who === "main" ? "main" : String(who);
  if (open && who !== undefined && who !== eqmWho && equipOpen){ eqmWho = who; eqmPick = null; gemUiReset(); if (!eqmSub()) eqmWho = "main"; renderEquipModal(); return; }
  if (open === equipOpen) return;
  if (who !== undefined) eqmWho = who;
  if (!eqmSub()) eqmWho = "main";
  if (open && settingsOpen) setSettings(false);
  if (open && cargoOpen) setCargoModal(false);   // 積み荷の画面とは同時に開かない
  if (open && newsOpen) setNews(false);          // アップデート情報とも
  if (open && museumOpen) setMuseum(false);      // 化石の図鑑とも
  if (open && matsOpen) setMatsModal(false);     // 素材の画面とも
  if (open && travelOpen) setTravel(false);      // 旅立ちの画面とも
  if (open && skillOpen) setSkillModal(false);   // 優先採掘の設定とも
  if (open && typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
  equipOpen = open;
  sfx(open ? "eq/open" : "eq/close");
  eqmEl.root.hidden = !open;
  eqmPick = null;
  if (open){ clearInput(); if (window.mobileStickReset) mobileStickReset(); gemUiReset(); renderEquipModal(); }
  else eqmEndDrag();
  syncUiOpen();
}

// 機体アートの座標 → 機体の箱の中の % (札・格納庫の位置)
const eqmPx = x => ((x - SHIP_VIEW[0]) / SHIP_VIEW[2] * 100).toFixed(2) + "%";
const eqmPy = y => ((y - SHIP_VIEW[1]) / SHIP_VIEW[3] * 100).toFixed(2) + "%";
// 予備の装備で、その受け口に付けられるもの
const eqmFits = (slot, equip) => spareEquips(equip, eqmEq()).filter(k => EQUIPS[k].slot === slotType(slot));

function renderEquipModal(justSlot){
  const cur = eqmEq(), equip = eqmPreview || cur, d = eqmDrag && eqmDrag.moving ? eqmDrag : null, V = SHIP_VIEW, isSub = cur !== state.equip;
  // 機体の切り替え (サブ機を持っているときだけ): 自機 | サブ1 | … (持っている分)
  eqmEl.who.hidden = !subCount();
  if (subCount()) setHTML(eqmEl.who, [["main", "自機", "ship/body"]].concat(state.subs.map((S, k) => [String(k), "サブ" + (k + 1), "ship/sub"])).map(([k, n, art]) => {
    const on = k === eqmWho;
    return `<button class="eqw${on ? " on" : ""}" data-who="${k}" role="tab" aria-selected="${on}">${svgUse(art, "eqw-svg")}<span>${n}</span></button>`;
  }).join(""));
  // 優先採掘 (サブ機のスキル): 搭載したサブ機を見ているときだけ。優先の素材 3 つ (空きは点)
  const sub = eqmSub(), sk = !!(sub && sub.S.sk.prio);
  setHidden(eqmEl.skill, !sk);
  if (sk) setHTML(eqmEl.skill, `${uiIcon("prio", "eqs-svg")}<span>${SUB_SKILLS.prio.name}</span>${sub.S.prio.map(k => k ? prioIcon(k, "eqs-mat") : `<i class="eqs-none"></i>`).join("")}`);
  eqmEl.ship.innerHTML = shipComposite({ equip, animate: true, cls: "eqm-svg", body: isSub ? "ship/sub" : "ship/body" });
  // ボットの格納庫 (機体の右の列): 付いている数 / 受け口の数
  const nBot = BOT_SLOTS.filter(s => equip[s]).length;
  eqmEl.bay.style.cssText = `left:${eqmPx(BOT_BAY_X - 8)};width:${(16 / V[2] * 100).toFixed(2)}%;top:${eqmPy(-BOT_BAY_DY - 8.4)};height:${(BOT_BAY_DY * 2 + 16.4) / V[3] * 100}%`;
  setHTML(eqmEl.bay, `<span class="bb-tag">ボット <b>${nBot}</b>/${BOT_SLOTS.length}</span>`);
  // 受け口: 付く所の形の path (翼は左右2つ)。空きには「+」。名前の札は種類ごとに1つ (ボットは格納庫の札)
  let paths = "", plus = "", tags = "";
  for (const slot of SLOT_KEYS){
    const S = SLOTS[slot], filled = !!equip[slot];
    const cls = ["socket", filled ? "filled" : "empty", d && canEquip(d.key, slot) ? "valid" : "", d && d.over === slot ? "over" : "",
      justSlot === slot ? "just" : "", eqmPick === slot ? "pick" : ""].join(" ");
    const title = filled ? `${EQUIPS[equip[slot]].name} (タップで外す)` : S.name;
    for (const sh of S.shapes) paths += `<path class="${cls}" data-slot="${slot}" d="${sh}"><title>${title}</title></path>`;
    if (!filled) for (const [cx, cy] of S.c) plus += `<path class="sock-plus" d="M${cx - 1.8} ${cy}h3.6M${cx} ${cy - 1.8}v3.6"/>`;
    if (S.tag) tags += `<span class="socket-tag${filled ? " filled" : ""}${d && canEquip(d.key, slot) ? " valid" : ""}" style="left:${eqmPx(S.tag[0])};top:${eqmPy(S.tag[1])}">${S.name}</span>`;
  }
  eqmEl.sockets.innerHTML = `<svg class="eqm-socks" viewBox="${V.join(" ")}" aria-hidden="true">${paths}${plus}</svg>${tags}`;
  // 予備: 持っていて付けていない装備 (ドラッグ・タップで付ける) → まだ作っていない装備 (鍵つき・薄く。制作の素材)
  const spares = spareEquips(equip, cur), fits = eqmPick ? eqmFits(eqmPick, equip) : [];
  const locked = Object.keys(EQUIPS).filter(k => !state.owned[k] && EQUIPS[k].cost);
  eqmEl.inv.innerHTML = spares.length || locked.length ? spares.map(k => {
    const e = EQUIPS[k], dragging = d && d.key === k;
    return `<button class="inv-item k-${e.slot}${dragging ? " lifted" : ""}${fits.includes(k) ? " fit" : ""}" data-key="${k}">
      ${svgUse(equipIcon(e), "inv-svg")}<b>${e.name}</b><em>Lv${weaponLv(e)}</em></button>`;
  }).join("") + locked.map(k => {
    const e = EQUIPS[k];
    return `<button class="inv-item locked k-${e.slot}" data-lock="${k}">
      ${svgUse(e.icon || e.art, "inv-svg")}<b>${e.name}</b><span class="inv-cost">${Object.keys(e.cost).map(m => `${matIcon(m, "inv-mat")}${fmt(e.cost[m])}`).join("")}</span></button>`;
  }).join("") : `<div class="inv-empty">外した装備はここに入る</div>`;
  eqmEl.invWrap.classList.toggle("over", !!(d && d.over === "inv"));
  const p = digPower(equip), now = digPower(cur);
  eqmEl.stat.innerHTML = p
    ? `掘る力 <b>${fmt(p)}</b><small>/秒</small>${eqmPreview && p !== now ? `<em class="${p > now ? "up" : "down"}">${p > now ? "▲" : "▼"} ${fmt(Math.abs(p - now))}</em>` : ""}`
    : `<span class="none">武器が無いと掘れない</span>`;
  gemRender();   // 宝石 (ジェム) を挿す段 (ui/gem.js)
}

// 付け替えを確定する。sound = うまくいったときの音 (付けた: スロットの音 / 外した: eq/detach)
function eqmCommit(change, slot, sound){
  eqmPreview = null;
  if (change()){
    sfx(sound);
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
    renderEquipModal(slot);
  } else { sfx("ui/deny"); renderEquipModal(); }
}

/* ---------- ドラッグ (マウス・指・ペン共通の pointer イベント) ---------- */
function eqmPreviewFor(d){
  const base = Object.assign({}, eqmEq());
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
  if (!item && !sock){
    // 空きの受け口: タップで選ぶ (ドラッグはしない)
    const empty = e.target.closest(".socket");
    if (empty) eqmDrag = { key: "", from: "empty", slot: empty.dataset.slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: null };
    return;
  }
  if (item && !item.dataset.key) return;   // まだ作っていない装備 (押すと強化の画面へ: 下の click)
  const key = item ? item.dataset.key : eqmEq()[sock.dataset.slot];
  if (!key) return;
  eqmDrag = { key, from: item ? "inv" : sock.dataset.slot, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: item ? null : sock.dataset.slot };
  e.preventDefault();
});
window.addEventListener("pointermove", e => {
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (!d.key || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまではタップ扱い (空きの受け口は動かさない)
    d.moving = true;
    eqmGhost = document.createElement("div");
    eqmGhost.className = "eqm-ghost";
    eqmGhost.innerHTML = svgUse(equipIcon(EQUIPS[d.key]), "inv-svg");
    document.body.appendChild(eqmGhost);
    eqmEl.root.classList.add("dragging");
    sfx("eq/lift");
  }
  eqmMoveGhost(e.clientX, e.clientY);
  // 指の下にあるもの: 付けられる受け口 / 予備の置き場 / それ以外
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const sock = hit && hit.closest(".socket"), slot = sock && sock.dataset.slot;
  const over = slot && canEquip(d.key, slot) ? slot : hit && hit.closest(".eqm-inv-wrap") ? "inv" : null;
  if (over !== d.over || !eqmPreview){
    // 付けられる受け口に来た: 磁石に吸われる音 (スロットごとに音程) / 予備の置き場: 目盛りの音
    if (over && over !== d.over) over === "inv" ? d.from !== "inv" && sfx("ui/tick", 0.8, dspSemi(-7)) : sfx("eq/hover", 1, SND_HOVER_RATE[slotType(over)] || 1);
    d.over = over; eqmPreview = eqmPreviewFor(d); renderEquipModal();
  }
});
function eqmPointerUp(e, cancelled){
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  const moved = d.moving;
  eqmEndDrag();
  if (cancelled){ eqmPreview = null; renderEquipModal(); return; }
  if (!moved){ eqmTap(d); return; }
  eqmPick = null;
  if (d.over && d.over !== "inv") eqmCommit(() => equipItem(d.key, d.over, eqmEq()), d.over, SND_ATTACH[slotType(d.over)]);   // 受け口に落とした
  else if (d.from !== "inv") eqmCommit(() => unequipSlot(d.from, eqmEq()), null, "eq/detach");                     // 機体から外へ出した
  else { eqmPreview = null; renderEquipModal(); sfx("eq/cancel"); }                                         // どこにも付けなかった
}
/* タップ (動かさずに離した)
   予備の装備 → 選んでいる空きの受け口があればそこへ、無ければその種類の空いている受け口へ付ける
   付いている装備 → 外して予備へ / 空きの受け口 → 付けられる予備が1つなら付ける。いくつもあれば選ぶ (光らせる) */
function eqmTap(d){
  if (d.from === "inv"){
    const slot = eqmPick && canEquip(d.key, eqmPick) ? eqmPick : slotFor(d.key, eqmEq());
    eqmPick = null;
    eqmCommit(() => equipItem(d.key, slot, eqmEq()), slot, SND_ATTACH[slotType(slot)]);
  } else if (d.from === "empty"){
    const fits = eqmFits(d.slot, eqmEq());
    if (fits.length === 1){ eqmPick = null; eqmCommit(() => equipItem(fits[0], d.slot, eqmEq()), d.slot, SND_ATTACH[slotType(d.slot)]); }
    else if (fits.length){ eqmPick = eqmPick === d.slot ? null : d.slot; sfx("eq/hover", 1, SND_HOVER_RATE[slotType(d.slot)] || 1); renderEquipModal(); }
    else { eqmPick = null; sfx("ui/deny"); renderEquipModal(); }   // 付けられる予備が無い
  } else {
    eqmPick = null;
    eqmCommit(() => unequipSlot(d.from, eqmEq()), null, "eq/detach");
  }
}
window.addEventListener("pointerup", e => eqmPointerUp(e, false));
window.addEventListener("pointercancel", e => eqmPointerUp(e, true));

/* ---------- 開く / 閉じる ---------- */
$("eqmClose").addEventListener("click", () => setEquipModal(false));
// スマホ: 見出しの「強化」で強化の画面へ / まだ作っていない装備を押すと、強化の画面でその装備を開く
$("eqmUp").addEventListener("click", () => panelGo());
eqmEl.skill.addEventListener("click", () => { const s = eqmSub(); if (s) setSkillModal(true, s.k); });   // 優先採掘の設定へ
eqmEl.inv.addEventListener("click", e => {
  const b = e.target.closest("[data-lock]");
  if (b) panelGo(b.dataset.lock);
});
// 機体の切り替え (自機 | サブ1〜4)
eqmEl.who.addEventListener("click", e => {
  const b = e.target.closest("[data-who]");
  if (!b || b.dataset.who === eqmWho || eqmDrag) return;
  eqmWho = b.dataset.who; eqmPick = null; eqmPreview = null; gemUiReset();
  sfx("ui/tab", 1, dspSemi(eqmWho === "main" ? 0 : [5, 7, 9, 12][+eqmWho] || 5));
  renderEquipModal();
});
eqmEl.root.addEventListener("click", e => { if (e.target === eqmEl.root) setEquipModal(false); });   // 暗い背景を押したら閉じる
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && equipOpen){ setEquipModal(false); return; }
  if (e.key.toLowerCase() === "e" && !e.repeat && !settingsOpen) setEquipModal(!equipOpen);
});
