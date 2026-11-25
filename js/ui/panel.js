"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)
   ヘッダー: 惑星の名前と破壊率
   格納庫:   自機と装備の SVG、スロットの一覧、ドリルの性能、持っている装備 (付け替え)
   素材:     素材ごとの個数 (まだ見つけていないものは伏せる)
   記録:     プレイ時間・移動距離・壊した数・最深到達
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・新素材・レベルアップ) 組み直す
const panelEl = {};

function renderPanel(){
  panelDirty = false;
  $("planetIco").innerHTML = uiIcon("planet", "ph-svg");
  setText($("planetName"), PLANET_NAME);
  renderHangar();
  renderMaterials();
  renderRecords();
  updatePanel();
}

function renderHangar(){
  const ds = drillStats(), noseKey = state.equip.nose, nose = EQUIPS[noseKey];
  const slotRows = Object.keys(SLOTS).map(slot => {
    const key = state.equip[slot], e = EQUIPS[key];
    return `<div class="slot-row ${e ? "filled" : ""}">
      <span class="slot-k">${SLOTS[slot].name}</span>
      <span class="slot-ico">${e ? svgUse(e.art, "eq-svg") : ""}</span>
      <div class="slot-main"><b>${e ? e.name : "空き"}</b><small>${e ? EQUIP_KINDS[e.kind].name : "—"}</small></div>
      ${e ? `<span class="tag on">装備中</span>` : ""}
    </div>`;
  }).join("");
  const owned = Object.keys(EQUIPS).filter(k => state.owned[k]).map(k => {
    const e = EQUIPS[k], on = state.equip[e.slot] === k;
    return `<div class="own-card ${on ? "on" : ""}">
      <span class="own-ico">${svgUse(e.art, "eq-svg")}</span>
      <div class="own-main"><b>${e.name}</b><small>${SLOTS[e.slot].name} ・ ${EQUIP_KINDS[e.kind].name}</small></div>
      <button class="own-btn" data-equip="${k}" ${on ? "disabled" : ""}>${on ? "装備中" : "付ける"}</button>
    </div>`;
  }).join("");
  $("hangar").innerHTML = `
    <div class="hangar-view">
      <div class="hv-grid"></div>
      ${shipComposite({ cls: "hv-ship", animate: true })}
      <span class="hv-tag" style="--x:72%">${SLOTS.nose.name}</span>
    </div>
    <div class="slot-list">${slotRows}</div>
    ${ds ? `<div class="eq-stats">
      <div class="st"><em>威力</em><b id="pnDps">${fmt1(ds.dps)}</b><small>/秒</small></div>
      <div class="st"><em>レベル補正</em><b id="pnLvMul">×${lvPower(state.lv).toFixed(2)}</b></div>
      <div class="st"><em>掘る幅</em><b>${fmt1(ds.radius * 2 / BS)}</b><small>ブロック</small></div>
    </div>
    <p class="eq-desc">${nose.desc} レベルが 1 上がるごとに威力 ×${LV_POWER}。</p>` : ""}
    <div class="own-h">持っている装備</div>
    <div class="own-list">${owned}</div>`;
}

// 素材のめずらしさ (1〜3): 経験値の多い素材ほどめずらしい
const matRarity = m => m.xp >= 6 ? 3 : m.xp >= 3 ? 2 : 1;
// 素材は地方のまとまりごとに並べる。まだ見つけていないものは影絵にして、図鑑の空欄にする
function renderMaterials(){
  panelEl.mat = {};
  $("matGrid").innerHTML = MAT_GROUPS.map(([g, label]) => {
    const list = MAT_LIST.filter(m => m.g === g), got = list.filter(m => state.found[m.key]).length;
    return `<div class="mat-group"><div class="mg-h"><span>${label}</span><em>${got} / ${list.length}</em></div>
      <div class="mg-grid">${list.map(m => {
        const f = !!state.found[m.key], rar = matRarity(m);
        return `<div class="mat-card r${rar} ${f ? "" : "locked"} ${m.glow ? "glow" : ""}" style="--mc:${m.color}" title="${f ? m.name + " — " + m.desc : "まだ見つけていない素材"}">
          <i class="mc-pips">${"<b></b>".repeat(rar)}</i>
          <div class="mc-art">${matIcon(m.key, "mc-ico")}</div>
          <span class="mc-name">${f ? m.name : "？？？"}</span>
          <b class="mc-n" data-mat="${m.key}">${f ? fmt(state.mats[m.key] || 0) : "—"}</b>
        </div>`;
      }).join("")}</div></div>`;
  }).join("");
  $("matGrid").querySelectorAll("[data-mat]").forEach(el => { panelEl.mat[el.dataset.mat] = el; });
}

const REC_ROWS = [
  ["clock", "プレイ時間", "recTime"],
  ["route", "移動距離", "recDist"],
  ["blocks", "壊したブロック", "recBroken"],
  ["deep", "最深到達", "recDeep"],
];
function renderRecords(){
  $("recGrid").innerHTML = REC_ROWS.map(([ic, k, id]) => `<div class="rec">${uiIcon(ic)}<em>${k}</em><b id="${id}"></b></div>`).join("");
}

// 数回/秒: 数字だけ書き換える
function updatePanel(){
  if (panelDirty) return renderPanel();
  const pct = planetBroken / PLANET_TOTAL * 100;
  setWidth($("sideProgress"), pct);
  setText($("sidePct"), pctText(planetBroken, PLANET_TOTAL));
  setText($("sideCount"), `${fmt(planetBroken)} / ${fmt(PLANET_TOTAL)}`);
  let total = 0;
  for (const m of MAT_LIST){
    const n = state.mats[m.key] || 0;
    total += n;
    if (state.found[m.key]) setText(panelEl.mat[m.key], fmt(n));
  }
  setText($("matTotal"), `発見 ${MAT_LIST.filter(m => state.found[m.key]).length} / ${MAT_LIST.length} ・ 計 ${fmt(total)}`);
  setText($("recTime"), fmtTime(state.playTime));
  setText($("recDist"), fmt(state.dist / BS) + "m");
  setText($("recBroken"), fmt(planetBroken));
  setText($("recDeep"), Math.floor(Math.max(0, state.maxDepth)) + "m");
}

// 装備の付け替え (持っている装備のボタン)
$("hangar").addEventListener("click", e => {
  const b = e.target.closest("[data-equip]");
  if (!b || b.disabled) return;
  if (equipItem(b.dataset.equip)){ panelDirty = true; updatePanel(); updateHUD(); saveState(); }
});
