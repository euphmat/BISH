"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)
   ヘッダー: 惑星の名前と破壊率
   機体:     自機と装備の絵 + 掘る力。押すと装備モーダル (ui/equip-modal.js) が開く
   強化:     タブ1列 (アイコンが主役)  メイン | サブ | ボット | ボム | 機体 | 基地
               武器のタブ: その種類の装備を並べる。持っていなければ制作、持っていれば強化と付け替え
                           覚醒する段の強化はフラグメントだけで払う (data/equipment.js の AWAKE_FRAG)。覚醒したら、その効果をいつも出す
               機体のタブ: 自機の強化 = 船体 (耐久の上限)・積載量 (積み荷の上限)。data/ship.js
                           サブ機 (4 機まで。持っている機体の様子と装備・次の 1 機をフラグメントで買う)。game/sub.js (ユーザーの指示: 基地から機体へ)
               基地のタブ: 宇宙基地の施設 (修復ドック = 耐久の回復の速さ)。data/station.js
   カード:   [絵] 名前 Lv / 効果 いま → 次 (黄)  [ボタン]
             武器は効果の下に覚醒メーター (覚醒の数と、次の覚醒までの 10 マス)。次の強化で覚醒するときは、覚醒の効果も いま → 次 で出す
             その下に素材のチップ (大きなアイコン・名前・持っている数 / 要る数・バー)。説明文は書かない
   倉庫の素材は、宇宙基地の倉庫に素材のアイコンが積み上がって見える (render/base.js)。パネルには並べない
   制作と強化のボタンは、宇宙基地に入港している間だけ押せる (game/base.js の atBase)。
   素材が「倉庫 + 積み荷」でそろったら、カードとタブに黄色の印を出す (基地へ戻る目安)
   素材のバーは、倉庫の分 (実線) のあとに積み荷の分 (斜線。帰れば使える) を続けて描く
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・制作・強化・入港・新素材・レベルアップ) 組み直す
const panelEl = { cost: [], ready: {}, awoke: "", subs: null };   // subs: 機体のタブのサブ機の、数回/秒で書き換える要素
// サブ機の様子の名前 (game/sub.js の subStatus)
const SUB_ST_NAME = { dock: "修復", idle: "待機", go: "採掘", sweep: "回収", home: "帰還", sos: "救難" };   // awoke: いま覚醒した装備 (そのカードを1回だけ光らせる)

// タブ: slot = そのタブに並べる装備のスロット (data/equipment.js の SLOTS)。slot が無いのは船体と基地
const PANEL_TABS = [
  { key: "main", name: "メイン", slot: "nose" },
  { key: "sub",  name: "サブ",   slot: "wing" },
  { key: "bot",  name: "ボット", slot: "bot" },
  { key: "bomb", name: "ボム",   slot: "bomb" },
  { key: "hull", name: "機体", tip: "船体・積載量・サブ機" },
  { key: "base", name: "基地", tip: "宇宙基地の施設" },
];
const panelTab = () => PANEL_TABS.find(t => t.key === state.tab) || PANEL_TABS[0];
const equipsOfSlot = slot => Object.keys(EQUIPS).filter(k => EQUIPS[k].slot === slot);

/* 素材が「倉庫 + 積み荷」でそろったか (タブの印・カードの黄色)。キー → 判定
   "c:<装備>" 制作 / "u:<装備>" 強化 / "hull" 船体 / "cargo" 積載量 / "f:<施設>" 基地の施設 */
function panelReadyMap(){
  const r = {};
  for (const k in EQUIPS){
    if (!state.owned[k]){ if (EQUIPS[k].cost) r["c:" + k] = hasMatsSoon(EQUIPS[k].cost); }
    else { const c = upCost(k); if (c) r["u:" + k] = hasMatsSoon(c); }
  }
  const h = hullCost(); if (h) r.hull = hasMatsSoon(h);
  const c = cargoUpCost(); if (c) r.cargo = hasMatsSoon(c);
  for (const k of FAC_KEYS){ const f = facCost(k); if (f) r["f:" + k] = hasMatsSoon(f); }
  if (subCount() < SUB_MAX) r.sub = canBuySub();   // 次のサブ機 (フラグメント)
  return r;
}
const slotReady = (ready, slot) => equipsOfSlot(slot).some(k => ready["c:" + k] || ready["u:" + k]);
function tabReady(ready, t){
  if (t.slot) return slotReady(ready, t.slot);
  if (t.key === "hull") return !!(ready.hull || ready.cargo || ready.sub);   // 機体のタブ (サブ機も)
  return FAC_KEYS.some(k => ready["f:" + k]);   // 基地のタブ
}

// 強化できるもの全部 (帰還の集計の「次の強化まで」: ui/bank.js)。{ name, icon, cost }
function upgradeTargets(){
  const r = [];
  for (const k in EQUIPS){
    const e = EQUIPS[k], icon = svgUse(e.icon || e.art, "bk-nsvg");
    if (!state.owned[k]){ if (e.cost) r.push({ name: e.name, icon, cost: e.cost }); continue; }
    const c = upCost(k);
    if (c) r.push({ name: `${e.name} Lv${weaponLv(e) + 1}`, icon, cost: c });
  }
  const h = hullCost(); if (h) r.push({ name: `船体 Lv${hullLv() + 1}`, icon: uiIcon("hull", "bk-nsvg"), cost: h });
  const c = cargoUpCost(); if (c) r.push({ name: `積載量 Lv${cargoLv() + 1}`, icon: uiIcon("cargo", "bk-nsvg"), cost: c });
  for (const k of FAC_KEYS){ const f = facCost(k); if (f) r.push({ name: `${FACILITIES[k].name} Lv${facLv(k) + 1}`, icon: uiIcon(FACILITIES[k].icon, "bk-nsvg"), cost: f }); }
  return r;
}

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
// タブの絵と段: 武器のタブは付けている装備 (無ければその種類の最初の装備を薄く)、船体は自機、基地は宇宙基地
function tabArt(t){
  if (t.key === "hull") return { art: svgUse("ship/body", "pt-svg"), lv: `Lv${hullLv()}`, none: false };
  if (t.key === "base") return { art: uiIcon("base", "pt-svg"), lv: "", none: false };
  const e = equippedOfType(t.slot) || EQUIPS[equipsOfSlot(t.slot)[0]];
  if (!e) return { art: "", lv: "", none: true };
  const on = isEquipped(e.key);
  return { art: svgUse(e.icon || e.art, "pt-svg"), lv: on ? `Lv${weaponLv(e)}` : "", none: !on };
}
function renderTabs(){
  const cur = panelTab();
  panelEl.ready = panelReadyMap();   // 変わったら組み直す (updatePanel)
  const r = panelEl.ready;
  $("panelTabs").innerHTML = `<div class="ptabs-row">${PANEL_TABS.map(t => {
    const a = tabArt(t), on = t === cur;
    return `<button class="ptab t-${t.key}${on ? " on" : ""}${a.none ? " none" : ""}" role="tab" aria-selected="${on}" data-tab="${t.key}" title="${t.slot ? SLOTS[t.slot].name : t.tip}">
      <span class="pt-ico">${a.art}</span><span class="pt-name">${t.name}</span><em class="pt-lv">${a.lv || "&nbsp;"}</em>${tabReady(r, t) ? `<i class="pt-dot"></i>` : ""}</button>`;
  }).join("")}</div>`;
  panelEl.cost = []; panelEl.subs = null;
  if (cur.slot) renderWeaponTab(cur);
  else if (cur.key === "hull") renderHullTab();
  else renderBaseTab();
  panelEl.awoke = "";   // 覚醒の光は1回だけ
}

/* 素材のチップ: 大きなアイコン・名前・倉庫の数 / 要る数・バー (倉庫 = 実線 + 積み荷 = 斜線)
   id は数回/秒の書き換え用 (updatePanel)。そろったら緑 (ok)、積み荷と合わせればそろうなら黄 (soon)
   フラグメント (FRAG_KEY。覚醒の段) も同じ形 (持っている数。積み荷の分は無い) */
const pctOf = (a, b) => Math.min(100, a / b * 100).toFixed(1);
const costCarry = m => m === FRAG_KEY ? 0 : state.cargo[m] || 0;
function matChipState(m, need){
  const have = costHave(m);
  return have >= need ? "ok" : have + costCarry(m) >= need ? "soon" : "";
}
function costChips(id, cost){
  return `<div class="uc-mats">${Object.keys(cost).map(m => {
    const have = costHave(m), need = cost[m], carry = Math.min(costCarry(m), Math.max(0, need - have));
    const st = matChipState(m, need), frag = m === FRAG_KEY, name = frag ? "フラグメント" : MATS[MAT_ID[m]].name;
    panelEl.cost.push({ m, need, id, st });
    return `<div class="mchip ${st}${frag ? " frag" : ""}" id="chip-${id}-${m}" title="${name}">${frag ? uiIcon("frag", "mc-ico") : matIcon(m, "mc-ico")}<span class="mc-name">${name}</span>`
      + `<span class="mc-n"><b id="cost-${id}-${m}">${fmt(Math.min(have, need))}</b>/${fmt(need)}</span>`
      + `<span class="mc-bar"><i id="costbar-${id}-${m}" style="width:${pctOf(have, need)}%"></i><i class="carry" id="costcar-${id}-${m}" style="width:${pctOf(carry, need)}%"></i></span></div>`;
  }).join("")}</div>`;
}
// 数回/秒の書き換えのために、組み立てたあとで要素を拾う
function bindCostEls(){ for (const c of panelEl.cost){ c.chip = $(`chip-${c.id}-${c.m}`); c.el = $(`cost-${c.id}-${c.m}`); c.bar = $(`costbar-${c.id}-${c.m}`); c.car = $(`costcar-${c.id}-${c.m}`); } }

// 効果の行: 「耐久の上限 120 → 125」。次が無い (いちばん上・まだ作っていない) ときは、いまの値だけ
const effLine = (k, v, nv, cls) => `<div class="uc-eff${cls || ""}">${k} <b>${v}</b>${nv !== "" && nv !== undefined ? `<i class="ue-arr"></i><b class="ue-nx">${nv}</b>` : ""}</div>`;

/* 強化のカード (武器・船体・積載量・基地の施設で同じ形)
   o: { art (絵), wide (武器の横長の絵), name, lv (無ければ出さない), eff (効果の行), cost, id, ready, cls, act (右のボタン) } */
function upCardHTML(o){
  return `<div class="up-card${o.wide ? "" : " lv-card"}${o.cls || ""}${o.ready ? " ready" : ""}"${o.tip ? ` title="${o.tip}"` : ""}>
    <div class="uc-art">${o.art}</div>
    <div class="uc-main">
      <div class="uc-name">${o.name}${o.lv ? `<em class="uc-lv">Lv${o.lv}</em>` : ""}</div>
      ${o.eff}
    </div>
    <div class="uc-act">${o.act}</div>
    ${o.cost ? costChips(o.id, o.cost) : ""}${o.extra || ""}
  </div>`;
}
// 段のあるもの (船体・積載量・修復ドック): o = { icon, name, lv, k (効果の名前), v, nv, cost, id, data (ボタンの data 属性) }
function lvCard(o){
  const ready = !!o.cost && hasMatsSoon(o.cost);
  const act = o.cost ? `<button class="uc-btn craft" ${o.data}${ready && atBase() ? "" : " disabled"}>強化</button>` : `<span class="uc-tag max">最大</span>`;
  return upCardHTML({ art: uiIcon(o.icon, "uc-svg"), name: o.name, lv: o.lv, eff: effLine(o.k, o.v, o.cost ? o.nv : ""),
                      cost: o.cost, id: o.id, ready, cls: " own", act });
}

/* 覚醒メーター: 「覚醒 N」と、次の覚醒までの 10 マス (いまの段の分が埋まる。最後のマスが覚醒)
   次の覚醒が最大の段より先なら、マスは出さず数だけ。マウスを乗せると次の覚醒の効果 */
function awakeMeter(e, lv){
  const a = weaponAwake(e, lv), next = (a + 1) * AWAKE_EVERY, can = next <= weaponMaxLv(e), fill = lv - a * AWAKE_EVERY;
  let pips = "";
  if (can) for (let k = 1; k <= AWAKE_EVERY; k++) pips += `<i class="${k <= fill ? "on" : ""}${k === AWAKE_EVERY ? " awk" : ""}${k === fill + 1 ? " nx" : ""}"></i>`;
  const tip = can ? `Lv${next} で覚醒: ${e.awake.name} ${awakeText(e, lv)} → ${awakeText(e, next)}` : `${e.awake.name} ${awakeText(e, lv)}`;
  return `<div class="uc-awk${a ? " got" : ""}${can ? "" : " full"}" title="${tip}"><span class="ua-n">覚醒<b>${a}</b></span>${can ? `<span class="ua-pips">${pips}</span>` : ""}</div>`;
}

// 武器のタブ: その種類の装備のカード
function renderWeaponTab(t){
  const keys = equipsOfSlot(t.slot);
  $("tabBody").innerHTML = (keys.length ? `<div class="up-list">${keys.map(upCard).join("")}</div>` : `<div class="up-empty">まだ無い</div>`);
  bindCostEls();
}
function upCard(k){
  const e = EQUIPS[k], own = !!state.owned[k], on = isEquipped(k), base = atBase();
  const cost = own ? upCost(k) : e.cost, lv = weaponLv(e);
  const ready = !!cost && hasMatsSoon(cost);
  // 次の強化で覚醒する: 覚醒の効果も いま → 次 で出す
  const awk = own && !!e.awake, wake = awk && !!cost && weaponAwake(e, lv + 1) > weaponAwake(e, lv);
  // 自機に付いている: 装備中 / サブ機に付いている: その番号の印と「付ける」(自機へ付け替える) / 予備: 付ける
  const sn = own ? onSub(k) : 0;
  const tag = on ? `<span class="uc-tag">装備中</span>` : (sn ? `<span class="uc-tag sub-on">サブ${sn}</span>` : "") + (own ? `<button class="uc-btn" data-equip="${k}">付ける</button>` : "");
  const act = !own ? `<button class="uc-btn craft" data-craft="${k}"${ready && base ? "" : " disabled"}>制作</button>`
    : cost ? `<button class="uc-btn craft" data-up="${k}"${ready && base ? "" : " disabled"}>強化</button>`
    : `<span class="uc-tag max">最大</span>`;
  return upCardHTML({ art: svgUse(e.icon || e.art, "uc-svg"), wide: true, name: e.name, lv: own ? lv : 0, tip: e.desc,
                      eff: effLine("威力", fmt(weaponDmg(e)), own && cost ? fmt(weaponDmg(e, lv + 1)) : "")
                         + (wake ? effLine(e.awake.name, awakeText(e, lv), awakeText(e, lv + 1), " awk")
                                 : awk && weaponAwake(e, lv) ? effLine(e.awake.name, awakeText(e, lv), "", " awk got") : "")   // 覚醒した効果はいつも出す
                         + (awk ? awakeMeter(e, lv) : ""),
                      cost, id: (own ? "u-" : "c-") + k, ready, act: tag + act,
                      cls: (own ? " own" : "") + (on ? " on" : "") + (wake ? " wake" : "") + (panelEl.awoke === k ? " awoke" : "") });
}

// 機体のタブ: 自機の強化 = 耐久の上限 (船体)・積み荷の上限 (積載量)、そのあとにサブ機 (持っている機体と、次の 1 機)
function renderHullTab(){
  const hl = hullLv(), hc = hullCost(), cl = cargoLv(), cc = cargoUpCost();
  $("tabBody").innerHTML = `<div class="up-list">`
    + lvCard({ icon: "hull", name: "船体", lv: hl, k: "耐久の上限", v: fmt(shipMaxHp()), nv: hc ? fmt(shipMaxHp(state.lv, hl + 1)) : "",
               cost: hc, id: "hull", data: `data-hull="1"` })
    + lvCard({ icon: "cargo", name: "積載量", lv: cl, k: "積み荷の上限", v: fmt(cargoCap()), nv: cc ? fmt(cargoCap(cl + 1)) : "",
               cost: cc, id: "cargo", data: `data-cargo="1"` })
    + state.subs.map((S, k) => subCardHTML(k)).join("") + subBuyCardHTML()
    + `</div>`;
  bindCostEls();
  panelEl.subs = subs.map((s, k) => ({ st: $("subSt" + k), hpN: $("subHpN" + k), hp: $("subHpFill" + k), cg: $("subCgFill" + k), cls: "" }));
  panelEl.subs.fragN = $("subFragN"); panelEl.subs.fragBar = $("subFragBar");
}
// 基地のタブ: 宇宙基地の施設 (修復ドック: 1 秒に回復する耐久)。
// フラグメントの数は左上の HUD (ui/hud.js)、共鳴は大水晶を削っている間だけ大水晶の上に出す (render/base.js。ユーザーの指示)
function renderBaseTab(){
  $("tabBody").innerHTML = `<div class="up-list">` + FAC_KEYS.map(k => {
    const f = FACILITIES[k], lv = facLv(k), c = facCost(k), u = v => (f.pre || "") + v + f.unit;
    return lvCard({ icon: f.icon, name: f.name, lv, k: f.stat, v: u(facVal(k)), nv: c ? u(facVal(k, lv + 1)) : "",
                    cost: c, id: "f-" + k, data: `data-fac="${k}"` });
  }).join("") + `</div>`;
  bindCostEls();
}
// 持っているサブ機 k: 様子 (耐久・積み荷のゲージ) と「装備」
function subCardHTML(k){
  const s = subs[k], st = subStatus(s);
  return upCardHTML({ art: svgUse("ship/sub", "uc-svg"), wide: true, name: `サブ機 ${k + 1}<span class="uc-tag sub-st s-${st}" id="subSt${k}">${SUB_ST_NAME[st]}</span>`, cls: " own sub",
    eff: `<div class="uc-eff">耐久 <b id="subHpN${k}">${fmt(s.S.hp)}</b></div>`
       + `<div class="uc-subbars"><span class="usb hp"><i id="subHpFill${k}" style="width:${pctOf(s.S.hp, subMaxHp())}%"></i></span><span class="usb cg"><i id="subCgFill${k}" style="width:${pctOf(s.n, subCap())}%"></i></span></div>`,
    act: `<button class="uc-btn" data-subequip="${k}">装備</button>` });
}
// 次のサブ機 (4 機そろったら出さない): フラグメントのチップと「購入」
function subBuyCardHTML(){
  const n = subCount(), cost = subNextCost();
  if (!cost) return "";
  const ok = canBuySub(), st = ok ? "ok" : "";
  const chip = `<div class="uc-mats"><div class="mchip frag ${st}" id="subFragChip">${uiIcon("frag", "mc-ico")}<span class="mc-name">フラグメント</span>`
    + `<span class="mc-n"><b id="subFragN">${fmt(Math.min(state.frag, cost))}</b>/${fmt(cost)}</span>`
    + `<span class="mc-bar"><i id="subFragBar" style="width:${pctOf(state.frag, cost)}%"></i></span></div></div>`;
  return upCardHTML({ art: svgUse("ship/sub", "uc-svg"), wide: true, name: `サブ機 ${n + 1}`, eff: "", ready: ok, extra: chip, cls: n ? " sub-next" : "",
    act: `<button class="uc-btn craft" data-subbuy="1"${ok && atBase() ? "" : " disabled"}>購入</button>` });
}
// 機体のタブのサブ機の数字 (数回/秒)
function updateSubCards(){
  const E = panelEl.subs;
  if (!E) return;
  const cost = subNextCost();
  if (E.fragN && cost){ setText(E.fragN, fmt(Math.min(state.frag, cost))); setWidth(E.fragBar, state.frag / cost * 100); }
  for (let k = 0; k < SUB_MAX; k++){
    const h = E[k], s = subs[k];
    if (!s.S || !h.st) continue;
    const st = subStatus(s);
    setText(h.st, SUB_ST_NAME[st]);
    if (h.cls !== st){ h.cls = st; h.st.className = "uc-tag sub-st s-" + st; }
    setText(h.hpN, fmt(s.S.hp));
    setWidth(h.hp, s.S.hp / subMaxHp() * 100);
    setWidth(h.cg, s.n / subCap() * 100);
  }
}
// サブ機を買う (機体のタブの「購入」)
function panelSubBuy(){
  if (!subBuy()){ sfx("ui/deny"); return; }
  sfx("craft"); sndMusicDuck(2);
  panelDone();
}

// 制作 (武器のタブの「制作」)
function panelCraft(k){
  const e = EQUIPS[k];
  if (!craftItem(k)){ sfx("ui/deny"); return; }
  const on = isEquipped(k);
  // 組み上げて「できた」→ そのまま付いたら、付ける音を続けて (BGM は少し下げる)
  sfx("craft"); sndMusicDuck(2);
  if (on) sndAttach(e.slot, 0.9);
  panelDone();
}
// 強化 (武器のタブの「強化」)
function panelUpgrade(k){
  const e = EQUIPS[k], a = weaponAwake(e);
  if (!upgradeItem(k)){ sfx("ui/deny"); return; }
  if (weaponAwake(e) > a){   // 覚醒した: 大きな音と、カードが光る
    panelEl.awoke = k;
    sfx("awaken"); sndMusicDuck(2.5);
    panelDone();
    return;
  }
  panelUpDone();
}
// 船体の強化
function panelHull(){
  if (!hullUpgrade()){ sfx("ui/deny"); return; }
  panelUpDone();
}
// 積載量の強化
function panelCargo(){
  if (!cargoUpgrade()){ sfx("ui/deny"); return; }
  panelUpDone();
}
// 基地の施設の強化
function panelFac(k){
  if (!facUpgrade(k)){ sfx("ui/deny"); return; }
  const f = FACILITIES[k];
  panelUpDone();
}
function panelUpDone(){ sfx("upgrade"); sndMusicDuck(1.5); panelDone(); }
function panelEquip(k){
  if (!equipItem(k)){ sfx("ui/deny"); return; }
  sndAttach(EQUIPS[k].slot);
  panelDone();
}
function panelDone(){ saveState(); panelDirty = true; updatePanel(); updateHUD(); }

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
  if (state.tab === "hull") updateSubCards();
  for (const c of panelEl.cost){
    const have = costHave(c.m), st = matChipState(c.m, c.need);
    setText(c.el, fmt(Math.min(have, c.need)));
    setWidth(c.bar, have / c.need * 100);
    setWidth(c.car, Math.min(costCarry(c.m), Math.max(0, c.need - have)) / c.need * 100);
    if (st !== c.st && c.chip){ c.st = st; c.chip.className = "mchip " + st; }   // 変わったときだけ
  }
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
  if (e.target.closest("[data-cargo]")){ panelCargo(); return; }
  const f = e.target.closest("[data-fac]");
  if (f){ panelFac(f.dataset.fac); return; }
  if (e.target.closest("[data-subbuy]")){ panelSubBuy(); return; }
  const se = e.target.closest("[data-subequip]");
  if (se){ setEquipModal(true, +se.dataset.subequip); return; }
  const q = e.target.closest("[data-equip]");
  if (q) panelEquip(q.dataset.equip);
});
