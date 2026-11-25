"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)
   ヘッダー: 惑星の名前と破壊率
   機体:     自機と装備の絵 + 掘る力。押すと装備モーダル (ui/equip-modal.js) が開く
   素材:     素材ごとの個数 (まだ見つけていないものは伏せる)
   記録:     プレイ時間・移動距離・壊した数・最深到達
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・新素材・レベルアップ) 組み直す
const panelEl = {};

function renderPanel(){
  panelDirty = false;
  $("planetIco").innerHTML = uiIcon("planet", "ph-svg");
  setText($("planetName"), PLANET_NAME);
  renderShipCard();
  renderMaterials();
  renderRecords();
  updatePanel();
}

// 機体カード: 機体の絵と掘る力だけ。押すと装備モーダルが開く (付け替えはモーダルでだけ行う)
function renderShipCard(){
  const p = digPower(state.equip);
  $("shipCard").innerHTML = `
    <div class="sc-view"><div class="sc-grid"></div>${shipComposite({ cls: "sc-ship", animate: true })}</div>
    <div class="sc-foot">
      <span class="sc-stat">${p ? `掘る力 <b>${fmt1(p)}</b>/秒` : `<span class="none">ドリル無し</span>`}</span>
      <span class="sc-btn">装備を変更<kbd class="b-long">E</kbd></span>
    </div>`;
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

$("shipCard").addEventListener("click", () => setEquipModal(true));
