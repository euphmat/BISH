"use strict";
/* =========================================================
   ui/hud.js - ゲーム画面の HUD
   左上: Lv / 経験値 / 耐久 ・ 右上: 装備 / 現在地 / 速度 / 惑星破壊
   ========================================================= */

const hudEl = {};
["lvNum", "xpFill", "xpText", "hpFill", "hpText", "eqChip", "eqIco", "eqSlot", "eqName", "eqDps",
 "locIco", "locText", "spdIco", "spdText", "spdChip", "hudPct"].forEach(id => { hudEl[id] = $(id); });

function setWidth(el, pct){
  const w = clamp(pct, 0, 100).toFixed(2) + "%";
  if (el && el._w !== w){ el._w = w; el.style.width = w; }
}
function setHTML(el, h){ if (el && el._h !== h){ el._h = h; el.innerHTML = h; } }
const pctText = (n, total) => { const p = n / total * 100; return (p < 10 ? p.toFixed(3) : p.toFixed(2)) + "%"; };

// 装備チップ: 機首の装備の絵と性能。装備を付け替えたら描き直す
let hudEquipKey = null;
function renderEquipChip(){
  const key = state.equip.nose || "";
  if (key === hudEquipKey) return;
  hudEquipKey = key;
  const e = EQUIPS[key];
  setHTML(hudEl.eqIco, e ? svgInline(e.art, "eq-svg", { anim: true }) : "");   // 削っている間だけ回すので、中身ごと置く
  setText(hudEl.eqSlot, `${SLOTS.nose.name} ・ ${e ? EQUIP_KINDS[e.kind].name : "空き"}`);
  setText(hudEl.eqName, e ? e.name : "なし");
}
// ドリルの絵は削っている間だけ回す
let hudDrillAnim = null;
function syncEquipAnim(){
  const svg = hudEl.eqIco && hudEl.eqIco.firstElementChild;
  const on = drill.on || drill.heat > 0.05;
  if (!svg || on === hudDrillAnim || typeof svg.pauseAnimations !== "function") return;
  hudDrillAnim = on;
  if (on) svg.unpauseAnimations(); else svg.pauseAnimations();
  hudEl.eqChip.classList.toggle("working", on);
}

// 毎フレーム: 動きに合わせて変わる値
function updateLiveHUD(){
  const spd = Math.round(Math.hypot(player.vx, player.vy));
  setText(hudEl.spdText, player.boosting ? `BOOST ${fmt(spd)}` : `${fmt(spd)} /秒`);
  if (hudEl.spdChip) hudEl.spdChip.classList.toggle("boost", player.boosting);
  syncEquipAnim();
}

// 数回/秒: それ以外
let hudLocKind = "";
function updateHUD(){
  setText(hudEl.lvNum, String(state.lv));
  const need = xpNeed(state.lv);
  setWidth(hudEl.xpFill, state.xp / need * 100);
  setText(hudEl.xpText, `${fmt(state.xp)} / ${fmt(need)}`);
  setWidth(hudEl.hpFill, state.hp / state.maxHp * 100);
  setText(hudEl.hpText, `${fmt(state.hp)} / ${fmt(state.maxHp)}`);

  renderEquipChip();
  const ds = drillStats();
  setText(hudEl.eqDps, ds ? `威力 ${fmt1(ds.dps)}/秒` : "");

  // 現在地: 地中 (深さ) / 地表 / 宇宙 (惑星までの距離)
  const loc = locationAt(player.x, player.y);
  let kind, text;
  if (loc.depth > 1.5){ kind = "depth"; text = `地下 ${Math.floor(loc.depth)}m ・ ${loc.biome.name}`; }
  else if (loc.inSea){ kind = "depth"; text = `海中 ・ ${loc.biome.name}`; }
  else if (loc.depth > -16){ kind = "planet"; text = `地表 ・ ${loc.biome.name}`; }
  else if (loc.depth > -60){ kind = "space"; text = `上空 ・ ${loc.biome.name}`; }
  else { kind = "space"; text = `宇宙 ・ 惑星まで ${fmt(-loc.depth)}m`; }
  if (kind !== hudLocKind){ hudLocKind = kind; setHTML(hudEl.locIco, uiIcon(kind)); }
  setText(hudEl.locText, text);
  if (loc.depth > state.maxDepth) state.maxDepth = loc.depth;

  setText(hudEl.hudPct, pctText(planetBroken, PLANET_TOTAL));
}

(() => {
  setHTML(hudEl.spdIco, uiIcon("speed"));
  setHTML($("pctIco"), uiIcon("planet"));
})();
