"use strict";
/* =========================================================
   ui/sword.js - 秘宝の画面 (ユーザーの指示: 激レア鉱石・レアな雲を砕くと出る秘宝 (激レア武器 40 種) を、自機・サブ機・オプションに付けられる)

   - 装備画面 (ui/equip-modal.js): 機体の枠の右下に「秘宝」の札が 3 つ (#eqmSword。ユーザーの指示: 1 つの機体に 3 つまで)。押すとその枠を選ぶ (eqmFocus = SW_FOCUS・eqmSwSlot)。
       詳細 (右) = 選んでいる枠の秘宝の絵 (進化の段の絵)・名前・Lv・★・段 (鉱石の地層)・威力と速さ・解説・進化の印・[外す] [強化]。
       倉庫 (下) のタブ「秘宝」= 持っている秘宝 (Lv・★・余っている数・付けている機体)。押すと選んでいる枠へ付く
       (選んでいる枠が埋まっていれば空いている枠へ・空きが無ければ入れかえ・余りが無ければ、ほかの機体から移す。付けた枠を選ぶ)
   - 強化は右パネルの「秘宝」のタブ (ui/panel.js。フラグメントだけで Lv100 まで。Lv30・60・100 で進化)
     秘宝を 1 本も持っていない間は札もタブも出さない (はじめの遊びを変えない)
   - 素材の画面 (ui/mats-modal.js) のタブ「秘宝」= 40 個の一覧 (出る所ごと。まだのものは影と「？？？」と鉱石の地層)
   - 手に入れたときの札: 宝石の札 (#ggCard。ui/gem.js) を使い回す (swordGetCard)
   作り直すのは開いたとき・操作したときだけ (毎フレームではない)
   ========================================================= */

const SW_FOCUS = "sword";   // 装備画面の「秘宝」を選んでいるときの eqmFocus (どの枠かは eqmSwSlot)
let eqmSwSlot = 0;          // 選んでいる秘宝の枠 (0〜SW_SLOTS − 1)
const swEl = { btn: $("eqmSword") };
const SW_EVO_NAME = ["", "刻印", "双翼", "天輪"];   // 進化の段の名前 (絵: js/svg/sword-evo.js)

// 秘宝の短い一言 (名前と数字だけ = ユーザーの方針)
const swordTierText = s => SW_TIER_NAME[s.tier];
// 秘宝の絵の名前 (いまの進化の段)
const swordArt = k => "sword/" + k + AWK_SUFFIX[swordTier(k)];

/* ---------- 装備画面 ---------- */
// 機体の枠の右下の「秘宝」の札 3 つ (eqmRenderStage から)。押すとその枠を選ぶ
function swordStageRender(){
  if (!swEl.btn) return;
  const on = swordOwnedKeys().length > 0;
  setHidden(swEl.btn, !on);
  if (!on) return;
  let h = "";
  for (let j = 0; j < SW_SLOTS; j++){
    const k = swordOf(eqmWho, j);
    h += `<button class="eqm-sword${eqmFocus === SW_FOCUS && eqmSwSlot === j ? " focus" : ""}${k ? " has t" + swordTier(k) : ""}" data-sws="${j}" title="秘宝 ${j + 1}">`
      + (k ? svgUse(swordArt(k), "esw-svg") : uiIcon("sword", "esw-svg")) + `<b>${j + 1}</b>`
      + (k ? `<em>Lv${swordLv(k)}</em>` : `<em class="none">空き</em>`) + `</button>`;
  }
  setHTML(swEl.btn, h);
}
// 進化の段の印 (3 つ。届いた段は光る)
const swordEvoPips = k => `<span class="sw-evo">${SW_EVO_AT.map((lv, q) => `<i class="${swordLv(k) >= lv ? "on" : ""}" title="Lv${lv} ${SW_EVO_NAME[q + 1]}">${SW_EVO_NAME[q + 1]}</i>`).join("")}</span>`;
// 詳細 (右)。{ head, body, acts }
function swordInspParts(){
  const k = swordOf(eqmWho, eqmSwSlot), s = SWORDS[k];
  if (!s){
    const n = swordOwnedKeys().filter(q => swordSlotOf(eqmWho, q) < 0).length;
    return {
      head: `<span class="ei-art empty">${uiIcon("sword", "ei-svg")}</span><span class="ei-tt"><small>${uiIcon("sword", "ei-ty")}秘宝 ${eqmSwSlot + 1}</small><b>秘宝</b><em class="none">空き</em></span>`,
      body: `<div class="ei-empty${n ? " has" : ""}"><i>＋</i><span>${n ? `付けられる秘宝 <b>${n}</b>` : "付けられる秘宝が無い"}</span></div>`,
      acts: "",
    };
  }
  return {
    head: `<span class="ei-art sw t${swordTier(k)}" style="--sc:${s.col[1]}">${svgUse(swordArt(k), "ei-svg")}</span>`
      + `<span class="ei-tt"><small>${uiIcon("sword", "ei-ty")}秘宝 ${eqmSwSlot + 1}・${s.type}・${swordTierText(s)}</small><b>${s.name}</b><em>Lv${swordLv(k)} <i class="sw-star">${swordStarText(k)}</i></em></span>`,
    body: `<p class="ei-brief">${s.desc}</p><div class="ei-stat big"><span>威力<b>${swordPct(s)}%</b></span><span>速さ<b>${swordHz(s)}</b><small>/秒</small></span></div>${swordEvoPips(k)}`,
    acts: `<button class="ei-btn off" data-act="swoff">${uiIcon("dump", "ei-bi")}外す</button><button class="ei-btn up" data-act="up" data-key="${SW_PANEL_PRE + k}">${uiIcon("level", "ei-bi")}強化</button>`,
  };
}
// 倉庫のタブ「秘宝」のタイル
function swordStoreHTML(){
  const list = swordOwnedKeys();
  const cur = swordOf(eqmWho, eqmSwSlot);
  list.sort((a, b) => SWORDS[b].tier - SWORDS[a].tier || swordLv(b) - swordLv(a) || swordStar(b) - swordStar(a) || SWORDS[a].i - SWORDS[b].i);
  const tiles = list.map(k => {
    const s = SWORDS[k], free = swordFree(k), here = swordSlotOf(eqmWho, k), where = swordWhere(k, eqmWho);
    return `<button class="swi t${s.tier} e${swordTier(k)}${k === cur ? " on" : ""}${here >= 0 ? " here" : free > 0 ? "" : " away"}" data-sword="${k}" style="--sc:${s.col[1]}">`
      + `<span class="swi-art">${svgUse(swordArt(k), "swi-svg")}</span><b>${s.name}</b><em>Lv${swordLv(k)} ${swordStarText(k)}</em>`
      + (here >= 0 ? `<i class="eqi-on">${here + 1}</i>` : free > 0 ? `<i class="swi-n">×${free}</i>` : where ? `<i class="eqi-on${where === "main" ? "" : eqmIsOpt(where) ? " opt" : " sub"}">${eqmWhoName(where)}</i>` : "")
      + `</button>`;
  }).join("");
  return tiles || `<div class="eqi-empty">${uiIcon("sword", "eqi-esvg")}<span>秘宝はまだ無い</span></div>`;
}
// 秘宝 k を見ている機体へ付ける (余りが無ければほかの機体から移す)。付ける枠:
//   選んでいる枠が空き → そこ / 選んでいる枠が埋まっていて空きがある → 空いている枠 (3 つを続けて押すだけで付く) / 空きが無い → 選んでいる枠と入れかえ
//   この機体のほかの枠にある秘宝 → 選んでいる枠と入れかえ。付けた枠を選び直す (詳細にいま付けた秘宝が出る)
function swordUseKey(k){
  return eqmCommit(() => {
    let j = eqmSwSlot;
    if (swordSlotOf(eqmWho, k) < 0 && swordOf(eqmWho, j)){ const f = swordFreeSlot(eqmWho); if (f >= 0) j = f; }
    const ok = swordPut(k, eqmWho, j);
    if (ok){ eqmFocus = SW_FOCUS; eqmSwSlot = Math.max(0, swordSlotOf(eqmWho, k)); }
    return ok;
  }, SND_ATTACH.wing);
}
// 秘宝の枠 j を選ぶ
function swordFocus(j){
  if (!swordOwnedKeys().length) return;
  const j0 = eqmSwSlot;
  eqmSwSlot = clamp(j | 0, 0, SW_SLOTS - 1);
  if (eqmFocus === SW_FOCUS && j0 !== eqmSwSlot) sfx("eq/hover", 0.8, dspSemi(9 + eqmSwSlot * 2));
  eqmSetFocus(SW_FOCUS);
}

/* ---------- 素材の画面のタブ「秘宝」 ---------- */
function mtmSwordTile(k){
  const s = SWORDS[k], have = swordHave(k);
  if (!have) return `<div class="gt-tile sw unk"><span class="gt-art">${svgUse("ore/" + k, "gt-svg")}</span><span class="gt-name">？？？</span><small class="gt-desc">${s.ore}・${swordTierText(s)}</small></div>`;
  const used = swordUsed(k);
  return `<div class="gt-tile sw" style="--mc:${s.col[1]}"><span class="gt-art">${svgUse(swordArt(k), "gt-svg")}</span>`
    + `<b class="gt-n">${have > 1 ? "×" + fmt(have) : ""}</b>`
    + `<span class="gt-name">${s.name}<i class="gt-star">Lv${swordLv(k)} ${swordStarText(k)}</i></span><small class="gt-desc">${s.desc}</small><em class="gt-info">${swordInfo(s)}</em>`
    + (used ? `<span class="gt-in">${uiIcon("sword", "gt-isvg")}${used}</span>` : "") + `</div>`;
}
function mtmSwordHTML(){
  let h = "";
  for (let t = 0; t < SW_TIER_NAME.length; t++){   // 出る所ごと (空の雲 → 浅い層 → 深い層 → 地底)
    const list = SWORD_KEYS.filter(k => SWORDS[k].tier === t);
    const seen = list.filter(k => swordHave(k) > 0).length;
    h += `<section class="mt-sec"><div class="mt-head"><span>${t ? SW_TIER_NAME[t] + "の激レア鉱石" : "空のレアな雲"}</span><b>${seen}/${list.length}</b></div>`
      + `<div class="gt-grid">${list.map(mtmSwordTile).join("")}</div></section>`;
  }
  return h;
}

/* ---------- 手に入れたときの札 (宝石の札を使い回す。動きは CSS だけ) ---------- */
function swordGetCard(s, n, up){
  const E = ggEl;
  if (!E.card || !s) return;
  E.alt = !E.alt; E.last = s.key; E.n++;
  setHTML(E.art, svgUse(swordArt(s.key), "gg-svg"));
  if (!E.rays.firstChild) setHTML(E.rays, svgUse("fx/gem_rays", "gg-rsvg"));
  setText(E.name, swordHave(s.key) > 1 ? s.name + " " + swordStarText(s.key) : s.name);
  setText(E.part, s.type + "・" + swordTierText(s));
  setText(E.desc, s.desc);
  setText(E.info, (n > 1 ? `${swordInfo(s)} ×${n}` : swordInfo(s)) + (up ? `・${swordStarText(s.key)} に強化` : ""));
  E.card.className = `gg-card sw ${E.alt ? "a" : "b"}${state.fxLow ? " low" : ""}`;
}

if (swEl.btn) swEl.btn.addEventListener("click", e => {
  const b = e.target && e.target.closest ? e.target.closest("[data-sws]") : null;
  if (!b || eqmDrag) return;
  swordFocus(+b.dataset.sws); renderEquipModal();
});
