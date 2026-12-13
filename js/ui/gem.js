"use strict";
/* =========================================================
   ui/gem.js - 宝石 (ジェム) を挿す所 (装備画面の中。開いている間はゲームが止まる)

   宝石は **素材を壊したときに超低確率で手に入り、装備と船体に挿す** (data/gem.js・game/gem.js)。
   ここは挿す・外す・移すだけ (★ は手に入れた数で上がる: data/gem.js の gemStar)。持っている宝石が 1 つも無い間は、どこにも出さない (はじめは画面を増やさない)。
   装備画面 (ui/equip-modal.js) の作り直し (ユーザーの指示: 使いづらい → インタラクティブに) で、宝石は 選んでいる装備 を中心に扱う:
   - 詳細 (右) = 選んでいる受け口の装備 (か「機体」= 船体) の大きなソケット 3 つ (GEM_SOCKETS) と、挿してある宝石の名前と数字 (gemInfo)
       ソケット: 挿してある = 宝石の絵 (押すと外す) / 空き = 光る点線の六角 (押すと倉庫が宝石になり、合う宝石が光る) / 鍵 = 開く条件
   - 倉庫 (下) の「宝石」のタブ = 持っている宝石 (★・余っている数)。選んでいる装備に合うものが前で光る。
       押す → 選んでいる装備の空きへ (合わなければ、見ている機体の合う装備の空きへ)。ほかに挿してあっても、ここへ移す (宝石が迷子にならない)
   - 引いて落とす: 宝石 → ソケット (入っていれば入れ替え)・機体の受け口 (その装備の空き)・機体の札と胴 (船体)・倉庫 (外す)
   - 機体の受け口の札と倉庫の装備にも、挿してある宝石の点 (色 = 素材の色)
   - 宝石は **装備そのもの** に挿すので、装備をサブ機へ付け替えると宝石も一緒に動く (data/gem.js)
   - 強化の画面 (ui/panel.js) の詳細にも同じ点の段を出す (押すと、この画面でその装備が開く)
   ========================================================= */

let gemPickS = null;   // 押して選んだ空きのソケット { owner, n } (次に押した宝石をここへ)
let gemNote = "";      // 詳細の下の札 (挿した宝石の効果 / ソケットが開く条件 / 挿せないわけ)
const gmEl = { wrap: $("gemWrap"), note: $("gemNote") };

const gemUiReset = () => { gemPickS = null; gemNote = ""; };
const gemOwnerName = owner => owner === GEM_HULL ? GEM_PART_NAME.hull : (PANEL_SHORT[owner] || EQUIPS[owner].name);
const gemLine = k => { const g = GEMS[k]; return `${svgUse("gem/" + k, "gn-svg")}<b>${g.name}<i class="gm-star">${gemStarText(k)}</i></b><small>${g.desc}</small><em>${gemInfo(g)}</em>`; };
// 見ている機体で宝石を挿せる所 (受け口の順の装備 → 機体)
function gemTargets(){
  const eq = eqmEq(), out = [];
  for (const s of SLOT_KEYS){ const k = eq[s]; if (k && EQUIPS[k] && !out.includes(k)) out.push(k); }
  if (!eqmOpt()) out.push(GEM_HULL);   // (オプションには機体の宝石が無い)
  return out;
}
// その宝石を挿してある所 (無ければ "")。ここ (except) 以外で、どの機体にも付けていない装備 → ほかの機体 → 見ている機体の順に探す
function gemWhere(k, except){
  let best = "", rank = 9;
  for (const o in state.socket){
    if (o === except || !Array.isArray(state.socket[o]) || !state.socket[o].includes(k)) continue;
    const r = o === GEM_HULL ? 2 : !isEquipped(o) && !onSub(o) && !onOpt(o) ? 0 : isEquipped(o, eqmEq()) ? 2 : 1;
    if (r < rank){ rank = r; best = o; }
  }
  return best;
}
// 宝石 k を owner の n 番目へ。余りが無ければ、ほかに挿してあるものを外して移す。できたら true
function gemPutAny(k, owner, n){
  if (!gemFits(k, owner) || n >= gemSlots(owner)) return false;
  const a = gemSocket(owner);
  if (a.includes(k)) return false;   // 同じ装備に同じ宝石は 1 つまで
  if (a[n]) gemTake(owner, n);       // (入っていた宝石は持ち物へ)
  if (gemFree(k) <= 0){
    const o = gemWhere(k, owner);
    if (!o) return false;
    gemTake(o, gemSocket(o).indexOf(k));
  }
  return gemPut(k, owner, n);
}
// 宝石を挿す相手の受け口を選ぶ (詳細にその装備が出る)
function gemFocusOwner(owner){
  if (owner === GEM_HULL){ eqmFocus = GEM_HULL; return; }
  const eq = eqmEq();
  for (const s of SLOT_KEYS) if (eq[s] === owner){ eqmFocus = s; return; }
}
// 挿せないわけ (札に出す)
function gemWhyNot(k, owner){
  const g = GEMS[k];
  if (!owner) return `<b>${g.name}</b><small>${GEM_PART_NAME[g.part]}の宝石</small>`;
  if (!gemFits(k, owner)) return `<b>${g.name}</b><small>${GEM_PART_NAME[g.part]}の宝石</small>`;
  const open = gemSlots(owner);
  if (!open) return `<b>${gemOwnerName(owner)}</b><small>${gemSlotNeed(owner, 0)} で開く</small>`;
  if (gemSocket(owner).includes(k)) return `<b>${g.name}</b><small>同じ宝石は 1 つまで</small>`;
  return `<b>${gemOwnerName(owner)}</b><small>${open < GEM_SOCKETS ? gemSlotNeed(owner, open) + " で次が開く" : "ソケットがいっぱい"}</small>`;
}

/* ---------- 詳細のソケット (開いたとき・挿したときだけ作り直す) ---------- */
function gemRender(){
  if (!gmEl.wrap) return;
  const show = gemOwnedKeys().length > 0, owner = eqmOwner();
  setHidden(gmEl.wrap, !show || !owner);
  setHidden(gmEl.note, !show || !gemNote);
  setHTML(gmEl.note, gemNote);
  if (!show || !owner) return;
  const a = gemSocket(owner), open = gemSlots(owner), d = eqmDrag && eqmDrag.moving && eqmDrag.kind === "gem" ? eqmDrag : null;
  let dots = "", lines = "";
  for (let n = 0; n < GEM_SOCKETS; n++){
    const k = a[n], lock = n >= open;
    const fit = !!d && !lock && gemFits(d.key, owner) && (!a.includes(d.key) || (d.from && d.from.owner === owner));
    const cls = ["gs", k ? "on" : lock ? "lk" : "em", fit ? "fit" : "",
      d && d.over && d.over.t === "gs" && d.over.owner === owner && d.over.n === n ? "over" : "",
      gemPickS && gemPickS.owner === owner && gemPickS.n === n ? "sel" : "",
      d && d.from && d.from.owner === owner && d.from.n === n ? "lifted" : "",
      eqmJust && eqmJust.owner === owner && eqmJust.n === n ? "pop" : ""].join(" ");
    const col = k ? MATS[MAT_ID[k]].color : "";
    dots += `<button class="${cls}" data-own="${owner}" data-n="${n}"${k ? ` style="--gc:${col}"` : ""} title="${k ? GEMS[k].name : lock ? gemSlotNeed(owner, n) : "空き"}">`
      + `<span class="gs-fr">${uiIcon(lock ? "socket_lock" : "socket", "gs-svg")}</span>${k ? svgUse("gem/" + k, "gs-gem") : ""}`
      + `<small>${k ? gemStarText(k) : lock ? gemSlotNeed(owner, n) : "空き"}</small></button>`;
    if (k) lines += `<div class="gs-line" style="--gc:${col}">${svgUse("gem/" + k, "gl-svg")}<b>${GEMS[k].name}</b><em>${gemInfo(GEMS[k])}</em></div>`;
  }
  setHTML(gmEl.wrap, `<div class="gs-head">${uiIcon("gem", "gs-hi")}<b>宝石</b><em>${a.filter(Boolean).length}/${open}</em></div><div class="gs-row">${dots}</div>${lines ? `<div class="gs-lines">${lines}</div>` : ""}`);
}

/* ---------- 倉庫の「宝石」のタブ ---------- */
function gemStoreHTML(chip){
  const owner = eqmOwner(), p = gemPickS, d = eqmDrag && eqmDrag.moving && eqmDrag.kind === "gem" ? eqmDrag : null;
  const keys = gemOwnedKeys().filter(k => chip === "all" || GEMS[k].part === chip);
  const fits = k => !!owner && gemFits(k, owner);
  keys.sort((a, b) => (fits(b) ? 1 : 0) - (fits(a) ? 1 : 0));
  if (!keys.length) return `<div class="eqi-empty">${uiIcon("gem", "eqi-esvg")}<span>${chip === "all" ? "" : GEM_PART_NAME[chip] + "の"}宝石はまだ無い</span></div>`;
  return keys.map(k => {
    const g = GEMS[k], free = gemFree(k), here = !!owner && gemSocket(owner).includes(k), fit = fits(k) && !here;
    const glow = fit && (!!p || !!owner);
    return `<button class="gmi p-${g.part}${fit ? " fit" : ""}${glow && p ? " pick" : ""}${here ? " here" : ""}${free ? "" : " used"}${d && d.key === k && !d.from ? " lifted" : ""}" data-gkey="${k}" style="--gc:${MATS[MAT_ID[k]].color}" title="${g.name}・${g.desc}・${gemInfo(g)}">`
      + `<span class="gmi-art">${svgUse("gem/" + k, "gmi-svg")}</span><i class="gm-star s${gemStar(k)}">${gemStarText(k)}</i><b>${g.name}</b>`
      + `<small>${gemInfo(g)}</small><em class="gmi-n">${free}<i>/${gemHave(k)}</i></em>${gemUsed(k) ? uiIcon("socket", "gmi-used") : ""}</button>`;
  }).join("");
}

/* ---------- 挿す / 外す ---------- */
// change() が true を返したら音と保存。kind: "put" = 挿した・移した / "take" = 外した。at = 光らせるソケット
function gemCommit(change, kind, k, at){
  if (change()){
    kind === "take" ? sfx("eq/detach") : (sfx("crystal/chip", 0.7, 1.22), sfx("eq/hover", 0.6, 1.5));
    gemPickS = null; eqmUndo = null;   // (宝石を挿し替えたら、まとめての付け替えの「戻す」は消える)
    gemNote = kind === "take" ? "" : gemLine(k);
    eqmJust = kind === "take" ? null : at || null;
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
    renderEquipModal();
    eqmJust = null;
    return true;
  }
  sfx("ui/deny"); renderEquipModal();
  return false;
}
// 倉庫の宝石を押した: 選んだ空きのソケット → 選んでいる装備の空き → 見ている機体の合う装備の空き (そこを選ぶ)
function gemUseKey(k){
  const owner = eqmOwner(), p = gemPickS;
  let tgt = null;
  if (p && p.owner === owner && gemFits(k, owner) && !gemSocket(owner).includes(k) && p.n < gemSlots(owner)) tgt = p;
  if (!tgt && owner && gemFits(k, owner)){ const n = gemFreeSlot(k, owner); if (n >= 0) tgt = { owner, n }; }
  if (!tgt && !(owner && gemFits(k, owner))) for (const o of gemTargets()){
    if (!gemFits(k, o)) continue;
    const n = gemFreeSlot(k, o);
    if (n >= 0){ tgt = { owner: o, n }; break; }
  }
  if (!tgt){
    const o = owner && gemFits(k, owner) ? owner : gemTargets().find(q => gemFits(k, q)) || "";
    gemPickS = null; gemNote = gemWhyNot(k, o); sfx("ui/deny"); renderEquipModal(); return false;
  }
  return gemCommit(() => { if (!gemPutAny(k, tgt.owner, tgt.n)) return false; gemFocusOwner(tgt.owner); return true; }, "put", k, tgt);
}
// 詳細のソケットを押した
function gemTapSocket(owner, n){
  if (!owner) return;
  const a = gemSocket(owner);
  if (a[n]){ const k = a[n]; gemCommit(() => gemTake(owner, n), "take", k); return; }   // 挿してある: 外す
  if (n >= gemSlots(owner)){   // まだ開いていない
    gemPickS = null;
    gemNote = `<b>${gemOwnerName(owner)}</b><small>${gemSlotNeed(owner, n)} で開く</small>`;
    sfx("ui/deny"); renderEquipModal(); return;
  }
  // 空き: 倉庫を宝石にして、合う宝石を光らせる (次に押した宝石がここへ)
  const has = gemOwnedKeys().some(k => gemFits(k, owner) && !a.includes(k));
  gemPickS = has ? { owner, n } : null;
  gemNote = has ? "" : `<b>${gemOwnerName(owner)}</b><small>合う宝石がまだ無い</small>`;
  eqmTab = "gem"; eqmChip = owner === GEM_HULL ? "hull" : EQUIPS[owner].slot;
  has ? sfx("eq/hover", 1, 1.15) : sfx("ui/deny");
  renderEquipModal();
}
// 引いて落とした (ui/equip-modal.js の eqmPointerUp から)。o = 落とし先 { t: "gs" | "slot" | "hull" | "store", owner, n }
function gemDrop(d, o){
  const k = d.key, f = d.from && d.from.t === "gs" ? d.from : null;
  if (o.t === "store"){ if (f) gemCommit(() => gemTake(f.owner, f.n), "take", k); return; }   // 倉庫へ: 外す
  let n = o.n;
  if (o.t !== "gs"){   // 受け口・機体: その装備の空き
    if (f && f.owner === o.owner){ sfx("eq/cancel"); renderEquipModal(); return; }
    n = gemFreeSlot(k, o.owner);
    if (n < 0){ gemNote = gemWhyNot(k, o.owner); sfx("ui/deny"); renderEquipModal(); return; }
  }
  if (f && f.owner === o.owner && f.n === n){ sfx("eq/cancel"); renderEquipModal(); return; }
  gemCommit(() => {
    const y = gemSocket(o.owner)[n];   // 入っていた宝石 (ソケットから引いたときは入れ替え)
    if (f) gemTake(f.owner, f.n);
    if (y) gemTake(o.owner, n);
    if (!gemPutAny(k, o.owner, n)){ if (f) gemPut(k, f.owner, f.n); if (y) gemPut(y, o.owner, n); return false; }   // 挿せなかったら元へ
    if (f && y && y !== k && gemFits(y, f.owner) && !gemSocket(f.owner).includes(y)) gemPut(y, f.owner, f.n);
    gemFocusOwner(o.owner);
    return true;
  }, "put", k, { owner: o.owner, n });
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
  eqmShowItem(b.dataset.gown, "gem");   // その装備 (か機体) を選んで、宝石のタブで (ui/equip-modal.js)
});

/* ---------- 宝石を手に入れたときの札 (ユーザーの指示: 豪華な演出) ----------
   画面のまん中あたりに 3 秒ほど出て消える。★ が上がったとき (up) は数字の横に「★★ に強化」。光条が回り、宝石が大きく飛び出し、名前・部位・解説・数字が並ぶ。
   動きは CSS だけ (節目の知らせと同じ a / b のクラスの入れ替えで、出すたびにはじめから動かす)。
   タイマーも毎フレームの JS も無く、終わると何も残らない。キャンバスの光は render/gem-fx.js の drawGemBorn */
const ggEl = { card: $("ggCard"), rays: $("ggRays"), art: $("ggArt"), name: $("ggName"), part: $("ggPart"),
               desc: $("ggDesc"), info: $("ggInfo"), alt: false, last: "", n: 0 };
function gemGetCard(g, n, up){
  const E = ggEl;
  if (!E.card) return;
  E.alt = !E.alt; E.last = g.key; E.n++;
  setHTML(E.art, svgUse("gem/" + g.key, "gg-svg"));
  if (!E.rays.firstChild) setHTML(E.rays, svgUse("fx/gem_rays", "gg-rsvg"));
  setText(E.name, gemStar(g.key) > 1 ? g.name + " " + gemStarText(g.key) : g.name);   // (磨いた宝石は ★ も)
  setText(E.part, GEM_PART_NAME[g.part]);
  setText(E.desc, g.desc);
  setText(E.info, (n > 1 ? `${gemInfo(g)} ×${n}` : gemInfo(g)) + (up ? `・${gemStarText(g.key)} に強化` : ""));   // (2 つ目からは ★ が上がって強くなる)
  E.card.className = `gg-card ${E.alt ? "a" : "b"}${state.fxLow ? " low" : ""}`;
}
