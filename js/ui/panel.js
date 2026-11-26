"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)
   ヘッダー: 惑星の名前と破壊率
   機体:     自機と装備の絵 + 掘る力。押すと装備モーダル (ui/equip-modal.js) が開く
   強化:     タブで分ける  メインウェポン | サブウェポン | ボット | 船体 | 素材
               武器のタブ: その種類の装備を並べる。持っていなければ制作、持っていれば強化と付け替え
               船体のタブ: 船体の強化 (耐久の上限が増える。data/ship.js)
               素材のタブ: 素材ごとの個数 (まだ見つけていないものは伏せる)
   制作と強化のボタンは、宇宙基地に入港している間だけ押せる (game/base.js の atBase)。
   素材がそろったらカードとタブに黄色の印を出す (基地へ戻る目安)
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・制作・強化・入港・新素材・レベルアップ) 組み直す
const panelEl = { mat: {}, cost: [], ready: {} };

// タブ: slot = そのタブに並べる装備のスロット (data/equipment.js の SLOTS)
const PANEL_TABS = [
  { key: "main", name: "メインウェポン", slot: "nose" },
  { key: "sub",  name: "サブウェポン",   slot: "wing" },
  { key: "bot",  name: "ボット",         slot: "bot" },
  { key: "hull", name: "船体" },
  { key: "mats", name: "素材" },
];
const panelTab = () => PANEL_TABS.find(t => t.key === state.tab) || PANEL_TABS[0];
const equipsOfSlot = slot => Object.keys(EQUIPS).filter(k => EQUIPS[k].slot === slot);

/* 素材がそろったか (タブの印・カードの黄色)。キー → 判定
   "c:<装備>" 制作 / "u:<装備>" 強化 / "hull" 船体の強化 */
function panelReadyMap(){
  const r = {};
  for (const k in EQUIPS){
    if (!state.owned[k]){ if (EQUIPS[k].cost) r["c:" + k] = canCraft(k); }
    else if (upCost(k)) r["u:" + k] = canUpgrade(k);
  }
  if (hullCost()) r.hull = canHullUp();
  return r;
}
const slotReady = (ready, slot) => equipsOfSlot(slot).some(k => ready["c:" + k] || ready["u:" + k]);

function renderPanel(){
  panelDirty = false;
  $("planetIco").innerHTML = uiIcon("planet", "ph-svg");
  setText($("planetName"), PLANET_NAME);
  renderShipCard();
  renderTabs();
  updatePanel();
}

// 機体カード: 機体の絵と掘る力だけ。押すと装備モーダルが開く (付け替えはモーダルでも、武器のタブでもできる)
function renderShipCard(){
  const p = digPower(state.equip);
  $("shipCard").innerHTML = `
    <div class="sc-view"><div class="sc-grid"></div>${shipComposite({ cls: "sc-ship", animate: true })}</div>
    <div class="sc-foot">
      <span class="sc-stat">${p ? `掘る力 <b>${fmt(p)}</b>/秒` : `<span class="none">武器なし</span>`}</span>
      <span class="sc-btn">装備を変更<kbd class="b-long">E</kbd></span>
    </div>`;
}

/* ---------- タブ ---------- */
function renderTabs(){
  const cur = panelTab();
  panelEl.ready = panelReadyMap();   // 変わったら組み直す (updatePanel)
  $("panelTabs").innerHTML = PANEL_TABS.map(t => {
    const ready = t.slot ? slotReady(panelEl.ready, t.slot) : t.key === "hull" && panelEl.ready.hull;
    return `<button class="ptab${t === cur ? " on" : ""}" role="tab" aria-selected="${t === cur}" data-tab="${t.key}">${t.name}${ready ? `<i class="pt-dot"></i>` : ""}</button>`;
  }).join("");
  panelEl.cost = [];
  panelEl.mat = {};
  if (cur.slot) renderWeaponTab(cur);
  else if (cur.key === "hull") renderHullTab();
  else renderMaterials();
}

// 宇宙基地にいるか (制作と強化ができるか) の札
const baseNote = () => atBase()
  ? `<div class="base-note on">${uiIcon("base")}<span>宇宙基地に入港中</span></div>`
  : `<div class="base-note">${uiIcon("base")}<span>制作と強化は宇宙基地で</span></div>`;

// 素材の進み具合の行 (id は数回/秒の書き換え用: updatePanel)
function costRows(id, cost){
  return Object.keys(cost).map(m => {
    const have = state.mats[m] || 0, need = cost[m];
    panelEl.cost.push({ m, need, id });
    return `<div class="uc-cost">${matIcon(m, "uc-mat")}<span class="uc-bar"><i id="costbar-${id}-${m}" style="width:${Math.min(100, have / need * 100).toFixed(1)}%"></i></span><b id="cost-${id}-${m}">${fmt(Math.min(have, need))} / ${fmt(need)}</b></div>`;
  }).join("");
}
// 数回/秒の書き換えのために、組み立てたあとで要素を拾う
function bindCostEls(){ for (const c of panelEl.cost){ c.el = $(`cost-${c.id}-${c.m}`); c.bar = $(`costbar-${c.id}-${c.m}`); } }

// 武器のタブ: その種類の装備のカード
function renderWeaponTab(t){
  const keys = equipsOfSlot(t.slot);
  $("tabBody").innerHTML = baseNote() + (keys.length ? `<div class="up-list">${keys.map(upCard).join("")}</div>` : `<div class="up-empty">まだ無い</div>`);
  bindCostEls();
}
function upCard(k){
  const e = EQUIPS[k], own = !!state.owned[k], on = state.equip[e.slot] === k, base = atBase();
  const cost = own ? upCost(k) : e.cost, lv = weaponLv(e);
  const ready = own ? !!cost && canUpgrade(k) : canCraft(k);
  const tag = on ? `<span class="uc-tag">装備中</span>` : own ? `<button class="uc-btn" data-equip="${k}">付ける</button>` : "";
  const act = !own ? `<button class="uc-btn craft" data-craft="${k}"${ready && base ? "" : " disabled"}>制作</button>`
    : cost ? `<button class="uc-btn craft" data-up="${k}"${ready && base ? "" : " disabled"}>強化</button>`
    : `<span class="uc-tag max">最大</span>`;
  return `<div class="up-card${own ? " own" : ""}${on ? " on" : ""}${ready ? " ready" : ""}" title="${e.desc}">
    <div class="uc-art">${svgUse(e.icon || e.art, "uc-svg")}</div>
    <div class="uc-main">
      <div class="uc-name">${e.name}${own ? `<em class="uc-lv">Lv${lv}</em>` : ""}</div>
      <div class="uc-stat">威力 <b>${fmt(weaponDmg(e))}</b>${own && cost ? `<span class="uc-next">→ ${fmt(weaponDmg(e, lv + 1))}</span>` : ""}</div>
      ${cost ? costRows((own ? "u-" : "c-") + k, cost) : ""}
    </div>
    <div class="uc-act">${tag}${act}</div>
  </div>`;
}

// 船体のタブ: 耐久の上限を増やす
function renderHullTab(){
  const hl = hullLv(), cost = hullCost(), ready = canHullUp(), base = atBase();
  const act = cost ? `<button class="uc-btn craft" data-hull="1"${ready && base ? "" : " disabled"}>強化</button>` : `<span class="uc-tag max">最大</span>`;
  $("tabBody").innerHTML = baseNote() + `<div class="up-list"><div class="up-card own${ready ? " ready" : ""}">
    <div class="uc-art">${uiIcon("hull", "uc-svg hull")}</div>
    <div class="uc-main">
      <div class="uc-name">船体<em class="uc-lv">Lv${hl}</em></div>
      <div class="uc-stat">耐久 <b>${fmt(shipMaxHp())}</b>${cost ? `<span class="uc-next">→ ${fmt(shipMaxHp(state.lv, hl + 1))}</span>` : ""}</div>
      ${cost ? costRows("hull", cost) : ""}
    </div>
    <div class="uc-act">${act}</div>
  </div></div>`;
  bindCostEls();
}

// 制作 (武器のタブの「制作」)
function panelCraft(k){
  const e = EQUIPS[k];
  if (!craftItem(k)){ sfx("ui/deny"); return; }
  const on = state.equip[e.slot] === k;
  toast(`${e.name} を制作${on ? ` — ${SLOTS[e.slot].name}に装備` : ""}`, "good");
  // 組み上げて「できた」→ そのまま付いたら、付ける音を続けて (BGM は少し下げる)
  sfx("craft"); sndMusicDuck(2);
  if (on) sndAttach(e.slot, 0.9);
  panelDone();
}
// 強化 (武器のタブの「強化」)
function panelUpgrade(k){
  const e = EQUIPS[k];
  if (!upgradeItem(k)){ sfx("ui/deny"); return; }
  toast(`${e.name} を強化 — Lv${weaponLv(e)} 威力 ${fmt(weaponDmg(e))}`, "good", "upgrade");
  sfx("upgrade"); sndMusicDuck(1.5);
  panelDone();
}
// 船体の強化
function panelHull(){
  if (!hullUpgrade()){ sfx("ui/deny"); return; }
  toast(`船体を強化 — 耐久 ${fmt(shipMaxHp())}`, "good", "upgrade");
  sfx("upgrade"); sndMusicDuck(1.5);
  panelDone();
}
function panelEquip(k){
  if (!equipItem(k)){ sfx("ui/deny"); return; }
  sndAttach(EQUIPS[k].slot);
  panelDone();
}
function panelDone(){ saveState(); panelDirty = true; updatePanel(); updateHUD(); }

// 素材のめずらしさ (1〜3): 経験値の多い素材ほどめずらしい
const matRarity = m => m.xp >= 6 ? 3 : m.xp >= 3 ? 2 : 1;
// 素材は地方のまとまりごとに並べる。まだ見つけていないものは影絵にして、図鑑の空欄にする
function renderMaterials(){
  $("tabBody").innerHTML = `<div class="mat-groups">` + MAT_GROUPS.map(([g, label]) => {
    const list = MAT_LIST.filter(m => m.g === g), got = list.filter(m => state.found[m.key]).length;
    return `<div class="mat-group"><div class="mg-h"><span>${label}</span><em>${got} / ${list.length}</em></div>
      <div class="mg-grid">${list.map(m => {
        const f = !!state.found[m.key], rar = matRarity(m);
        return `<div class="mat-card r${rar} ${f ? "" : "locked"} ${m.glow ? "glow" : ""}" style="--mc:${m.color}" title="${f ? `${m.name} — 装甲 ${m.ar} — ${m.desc}` : "まだ見つけていない素材"}">
          <i class="mc-pips">${"<b></b>".repeat(rar)}</i>
          <div class="mc-art">${matIcon(m.key, "mc-ico")}</div>
          <span class="mc-name">${f ? m.name : "？？？"}</span>
          <b class="mc-n" data-mat="${m.key}">${f ? fmt(state.mats[m.key] || 0) : "—"}</b>
        </div>`;
      }).join("")}</div></div>`;
  }).join("") + `</div>`;
  $("tabBody").querySelectorAll("[data-mat]").forEach(el => { panelEl.mat[el.dataset.mat] = el; });
}

// 数回/秒: 数字だけ書き換える
function updatePanel(){
  // 素材がそろったかが変わったら組み直す (ボタンとタブの印)
  if (!panelDirty){
    const r = panelReadyMap();
    for (const k in r) if (r[k] !== panelEl.ready[k]){ panelDirty = true; break; }
  }
  if (panelDirty) return renderPanel();
  const pct = planetBroken / PLANET_TOTAL * 100;
  setWidth($("sideProgress"), pct);
  setText($("sidePct"), pctText(planetBroken, PLANET_TOTAL));
  for (const c of panelEl.cost){
    const have = state.mats[c.m] || 0;
    setText(c.el, `${fmt(Math.min(have, c.need))} / ${fmt(c.need)}`);
    setWidth(c.bar, have / c.need * 100);
  }
  for (const m of MAT_LIST) if (state.found[m.key]) setText(panelEl.mat[m.key], fmt(state.mats[m.key] || 0));
}

$("shipCard").addEventListener("click", () => setEquipModal(true));
$("panelTabs").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]");
  if (!b || b.dataset.tab === state.tab) return;
  state.tab = b.dataset.tab;
  // タブごとに D6 / E6 / G6 / A6 / B6
  sfx("ui/tab", 1, dspSemi([0, 2, 5, 7, 9][Math.max(0, PANEL_TABS.findIndex(t => t.key === state.tab))] || 0));
  renderTabs(); updatePanel();
});
$("tabBody").addEventListener("click", e => {
  const c = e.target.closest("[data-craft]");
  if (c){ panelCraft(c.dataset.craft); return; }
  const u = e.target.closest("[data-up]");
  if (u){ panelUpgrade(u.dataset.up); return; }
  if (e.target.closest("[data-hull]")){ panelHull(); return; }
  const q = e.target.closest("[data-equip]");
  if (q) panelEquip(q.dataset.equip);
});
