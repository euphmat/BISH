"use strict";
/* =========================================================
   ui/sword.js - 秘宝の画面 (ユーザーの指示: 激レア鉱石・レアな雲を砕くと出る秘宝 (激レア武器 40 種) を、自機・サブ機・オプションに付けられる)

   - 装備画面 (ui/equip-modal.js): 機体の札の横に「秘宝」の札 (#eqmSword)。押すと選ぶ (eqmFocus = SW_FOCUS)。
       詳細 (右) = 付けている秘宝の絵・名前・★・段 (鉱石の地層)・威力と速さ・解説・[外す]。
       倉庫 (下) のタブ「秘宝」= 持っている秘宝 (★・余っている数・付けている機体)。押すと見ている機体へ付く (余りが無ければ、ほかの機体から移す)
     秘宝を 1 本も持っていない間は札もタブも出さない (はじめの遊びを変えない)
   - 素材の画面 (ui/mats-modal.js) のタブ「秘宝」= 40 個の一覧 (出る所ごと。まだのものは影と「？？？」と鉱石の地層)
   - 手に入れたときの札: 宝石の札 (#ggCard。ui/gem.js) を使い回す (swordGetCard)
   作り直すのは開いたとき・操作したときだけ (毎フレームではない)
   ========================================================= */

const SW_FOCUS = "sword";   // 装備画面の「秘宝」を選んでいるときの eqmFocus
const swEl = { btn: $("eqmSword") };

// 秘宝の短い一言 (名前と数字だけ = ユーザーの方針)
const swordTierText = s => SW_TIER_NAME[s.tier];

/* ---------- 装備画面 ---------- */
// 機体の札の横の「秘宝」の札 (eqmRenderStage から)
function swordStageRender(){
  if (!swEl.btn) return;
  const on = swordOwnedKeys().length > 0;
  setHidden(swEl.btn, !on);
  if (!on) return;
  const k = swordOf(eqmWho);
  setCls(swEl.btn, "eqm-sword" + (eqmFocus === SW_FOCUS ? " focus" : "") + (k ? " has" : ""));
  setHTML(swEl.btn, (k ? svgUse("sword/" + k, "esw-svg") : uiIcon("sword", "esw-svg")) + `<b>秘宝</b>` + (k ? `<em>${swordStarText(k)}</em>` : `<em class="none">空き</em>`));
}
// 詳細 (右)。{ head, body, acts }
function swordInspParts(){
  const k = swordOf(eqmWho), s = SWORDS[k];
  if (!s){
    const n = swordOwnedKeys().length;
    return {
      head: `<span class="ei-art empty">${uiIcon("sword", "ei-svg")}</span><span class="ei-tt"><small>${uiIcon("sword", "ei-ty")}秘宝</small><b>秘宝</b><em class="none">空き</em></span>`,
      body: `<div class="ei-empty${n ? " has" : ""}"><i>＋</i><span>${n ? `持っている秘宝 <b>${n}</b>` : "秘宝が無い"}</span></div>`,
      acts: "",
    };
  }
  return {
    head: `<span class="ei-art sw" style="--sc:${s.col[1]}">${svgUse("sword/" + k, "ei-svg")}</span>`
      + `<span class="ei-tt"><small>${uiIcon("sword", "ei-ty")}${s.type}・${swordTierText(s)}</small><b>${s.name}</b><em class="sw-star">${swordStarText(k)}</em></span>`,
    body: `<p class="ei-brief">${s.desc}</p><div class="ei-stat big"><span>威力<b>${swordPct(s)}%</b></span><span>速さ<b>${s.hz}</b><small>/秒</small></span></div>`,
    acts: `<button class="ei-btn off" data-act="swoff">${uiIcon("dump", "ei-bi")}外す</button>`,
  };
}
// 倉庫のタブ「秘宝」のタイル
function swordStoreHTML(){
  const list = swordOwnedKeys();
  const cur = swordOf(eqmWho);
  list.sort((a, b) => SWORDS[b].tier - SWORDS[a].tier || swordStar(b) - swordStar(a) || SWORDS[a].i - SWORDS[b].i);
  const tiles = list.map(k => {
    const s = SWORDS[k], free = swordFree(k), where = swordWhere(k, "");
    return `<button class="swi t${s.tier}${k === cur ? " on" : ""}${free > 0 ? "" : " away"}" data-sword="${k}" style="--sc:${s.col[1]}">`
      + `<span class="swi-art">${svgUse("sword/" + k, "swi-svg")}</span><b>${s.name}</b><em>${swordStarText(k)}</em>`
      + (free > 0 ? `<i class="swi-n">×${free}</i>` : where ? `<i class="eqi-on${where === "main" ? "" : eqmIsOpt(where) ? " opt" : " sub"}">${eqmWhoName(where)}</i>` : "")
      + `</button>`;
  }).join("");
  return tiles || `<div class="eqi-empty">${uiIcon("sword", "eqi-esvg")}<span>秘宝はまだ無い</span></div>`;
}
// 秘宝 k を見ている機体へ
function swordUseKey(k){
  return eqmCommit(() => { const ok = swordPut(k, eqmWho); if (ok) eqmFocus = SW_FOCUS; return ok; }, SND_ATTACH.wing);
}

/* ---------- 素材の画面のタブ「秘宝」 ---------- */
function mtmSwordTile(k){
  const s = SWORDS[k], have = swordHave(k);
  if (!have) return `<div class="gt-tile sw unk"><span class="gt-art">${svgUse("ore/" + k, "gt-svg")}</span><span class="gt-name">？？？</span><small class="gt-desc">${s.ore}・${swordTierText(s)}</small></div>`;
  const used = swordUsed(k);
  return `<div class="gt-tile sw" style="--mc:${s.col[1]}"><span class="gt-art">${svgUse("sword/" + k, "gt-svg")}</span>`
    + `<b class="gt-n">${have > 1 ? "×" + fmt(have) : ""}</b>`
    + `<span class="gt-name">${s.name}<i class="gt-star">${swordStarText(k)}</i></span><small class="gt-desc">${s.desc}</small><em class="gt-info">${swordInfo(s)}</em>`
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
  setHTML(E.art, svgUse("sword/" + s.key, "gg-svg"));
  if (!E.rays.firstChild) setHTML(E.rays, svgUse("fx/gem_rays", "gg-rsvg"));
  setText(E.name, swordHave(s.key) > 1 ? s.name + " " + swordStarText(s.key) : s.name);
  setText(E.part, s.type + "・" + swordTierText(s));
  setText(E.desc, s.desc);
  setText(E.info, (n > 1 ? `${swordInfo(s)} ×${n}` : swordInfo(s)) + (up ? `・${swordStarText(s.key)} に強化` : ""));
  E.card.className = `gg-card sw ${E.alt ? "a" : "b"}${state.fxLow ? " low" : ""}`;
}

if (swEl.btn) swEl.btn.addEventListener("click", () => { if (eqmDrag) return; eqmSetFocus(SW_FOCUS); renderEquipModal(); });
