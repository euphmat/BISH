"use strict";
/* =========================================================
   ui/equip-modal.js - 装備画面 (開いている間はゲームが止まる)

   ユーザーの指示 (装備画面があまりにも使いづらいので、サブ機・宝石の UI/UX を完全に作り変える。インタラクティブに) で作り直した。
   考え方は「選ぶ → 候補が光る → 押すと付く」。どこを押しても、次に何ができるかが画面に出ている。

   ┌ 見出し: 装備・掘る力 (付け替えを試している間は差 ▲▼)・(スマホ) 強化・×
   ├ 艦隊 (左。サブ機かオプションを持っているときだけ): 自機・サブ機・オプションのカード (絵・掘る力・付けている装備・様子)。押すとその機体へ。
   │   装備をカードへ落とすと、その機体に付く (ほかの機体の装備も、ここから運べる)
   ├ 機体 (まんなか): 大きな機体と受け口 (付く所の形)。受け口を押すと 選ぶ (外れない)。機体の胴を押すと「機体」(船体の宝石)
   │   受け口の札 = 付けている装備の短い名前と Lv・宝石の点。選んでいる受け口は白く光る
   ├ 詳細 (右): 選んでいる受け口の装備 = 絵・名前・Lv・覚醒の段・いちばん大事な数字・宝石のソケット 3 つ・[外す] [強化]
   │   サブ機を見ているときは、優先採掘 (サブ機のスキル) の設定もここから。オプション (game/option.js) には機体の宝石が無い (機体の胴・札を出さない)
   └ 倉庫 (下): タブ「装備 | 宝石」と絞り込み (選んでいる受け口の種類に自動で合う)。
       装備 = 持っている装備 (ほかの機体に付いているものは札つき。押すとここへ移る)・付けたときの掘る力の差 (▲▼)・まだ作っていない装備 (押すと強化の画面へ)
       宝石 = 持っている宝石 (★・余っている数)。押すと選んでいる装備のソケットへ (ほかに挿してあっても、ここへ移す)
   操作 (マウス・指・ペン共通の pointer イベント):
     - 押す: 倉庫の装備 → 選んでいる受け口へ (種類が違えば、その種類の空いている受け口へ) / 宝石 → 選んでいる装備へ
             受け口・機体の胴 → 選ぶ / 宝石のソケット → 挿してあれば外す・空きなら倉庫を宝石にして候補を光らせる・鍵なら開く条件
     - 引いて落とす: 装備 → 受け口 (同じ機体の受け口どうしは入れ替え)・艦隊のカード・倉庫 (外す)
                     宝石 → ソケット (入れ替え)・受け口 (その装備の空きへ)・機体の札・倉庫 (外す)
     - PC: 倉庫の装備に乗せると、付けたときの姿を機体に映し、掘る力の差を見出しに出す
     - キー: E で開く / Esc で閉じる / ← → で機体を切り替える
   見出しの [おすすめ] (全部の機体にいちばん火力の出る装備と宝石) [全部外す] (装備も宝石も) [戻す] は ui/equip-auto.js
   作り直すのは開いたとき・操作したときだけ (毎フレームではない)。宝石の部分は ui/gem.js
   開く: 右パネルの機体カード / E キー / スマホの左下メニュー / 強化の詳細のサブ機の行・宝石の点 (eqmShowItem)
   ========================================================= */

let equipOpen = false;
let eqmWho = "main";      // 見ている機体 ("main" = 自機 / "0"〜"3" = サブ機 k / "o0"〜"o1" = オプション q)
let eqmFocus = "nose";    // 選んでいる受け口 (SLOT_KEYS のどれか / GEM_HULL = 機体 / SW_FOCUS = 剣: ui/sword.js)
let eqmTab = "eq";        // 倉庫のタブ: "eq" = 装備 / "gem" = 宝石 / "sword" = 剣
let eqmChip = "";         // 倉庫の絞り込み ("all" / 種類・部位のキー。"" = 選んでいる受け口に合わせる)
let eqmHover = "";        // PC: 倉庫で乗せている装備 (機体に映す)
let eqmDrag = null;       // 引いている物 { kind: "eq" | "gem" | "tap", key, from, id, x0, y0, moving, over, tap }
let eqmPreview = null;    // 機体に映す装備の組み合わせ (null = いまの装備)
let eqmGhost = null;
let eqmJust = null;       // 直前に付けた・挿した所 (光らせる) { slot } / { owner, n }
const eqmEl = { root: $("equipOverlay"), main: $("eqmInvWrap"), ship: $("eqmShip"), sockets: $("eqmSockets"), inv: $("eqmInv"), stat: $("eqmStat"),
  bay: $("eqmBotBay"), who: $("eqmWho"), insp: $("eqmInsp"), head: $("eiHead"), body: $("eiBody"), acts: $("eiActs"), tabs: $("eqmTabs"), chips: $("eqmChips"), hull: $("eqmHull") };
// 機体 who がオプションか ("o0" など) / 機体の並び (艦隊: 自機・持っているサブ機・持っているオプション)
const eqmIsOpt = who => String(who)[0] === "o";
const eqmFleetList = () => ["main"].concat(state.subs.map((S, k) => String(k)), state.opts.map((O, q) => "o" + q));
// 見ているサブ機 / オプション (ほかの機体なら null) / 見ている機体の装備
const eqmSub = () => { const s = eqmWho === "main" || eqmIsOpt(eqmWho) ? null : subs[+eqmWho]; return s && s.S ? s : null; };
const eqmOpt = () => { const o = eqmIsOpt(eqmWho) ? opts[+eqmWho.slice(1)] : null; return o && o.O ? o : null; };
const eqmEq = () => { const s = eqmSub(), o = eqmOpt(); return s ? s.S.equip : o ? o.O.equip : state.equip; };
// 機体 who の装備 ("main" / "0"〜 / "o0"〜)
const eqmEqOf = who => who === "main" ? state.equip : eqmIsOpt(who) ? (state.opts[+who.slice(1)] || {}).equip || null : (state.subs[+who] || {}).equip || null;
// 機体 who の名前 (自機 / サブ1 / OP1)
const eqmWhoName = who => who === "main" ? "自機" : eqmIsOpt(who) ? "OP" + (+who.slice(1) + 1) : "サブ" + (+who + 1);
// 見ている機体が無い (持っていないサブ機・オプション) なら自機へ。オプションには機体 (船体の宝石) が無いので、選んでいれば機首へ
function eqmWhoFix(){
  if (!eqmSub() && !eqmOpt()) eqmWho = "main";
  if (eqmOpt() && eqmFocus === GEM_HULL) eqmFocus = "nose";
}
// 選んでいる受け口の種類 (宝石の部位と同じ名前。機体は "hull") / 宝石を挿す相手 (装備のキー / GEM_HULL / 空きなら "")
const eqmFocusType = () => eqmFocus === GEM_HULL ? "hull" : eqmFocus === SW_FOCUS ? "all" : slotType(eqmFocus);
const eqmOwner = () => eqmFocus === GEM_HULL ? GEM_HULL : eqmFocus === SW_FOCUS ? "" : eqmEq()[eqmFocus] || "";
const EQM_ICON = { nose: "g_main", wing: "g_sub", bot: "g_bot", bomb: "g_bomb", hull: "g_ship" };
const EQM_TYPE = { nose: "メイン", wing: "サブ", bot: "ボット", bomb: "ボム", hull: "機体" };
const eqmShort = k => PANEL_SHORT[k] || (EQUIPS[k] ? EQUIPS[k].name : "");

// who = 開くときの機体 ("main" で自機・数でサブ機 k。省くと前のまま。そのサブ機を持っていなければ自機)。focus = 選ぶ受け口 (省くと前のまま)
function setEquipModal(open, who, focus){
  if (who !== undefined) who = who === "main" ? "main" : String(who);
  if (open && equipOpen){
    if (who !== undefined) eqmWho = who;
    eqmWhoFix();
    if (focus) eqmSetFocus(focus, true);
    eqmHover = ""; eqmPreview = null; gemUiReset();
    renderEquipModal(); return;
  }
  if (open === equipOpen) return;
  if (who !== undefined) eqmWho = who;
  eqmWhoFix();
  if (open && settingsOpen) setSettings(false);
  if (open && cargoOpen) setCargoModal(false);   // 積み荷の画面とは同時に開かない
  if (open && newsOpen) setNews(false);          // アップデート情報とも
  if (open && museumOpen) setMuseum(false);      // 化石の図鑑とも
  if (open && cxShopOn) setCxShop(false);       // 四隅の星のショップも (ui/corner-shop.js)
  if (open && matsOpen) setMatsModal(false);     // 素材の画面とも
  if (open && travelOpen) setTravel(false);      // 旅立ちの画面とも
  if (open && skillOpen) setSkillModal(false);   // 優先採掘の設定とも
  if (open && typeof setSheet === "function") setSheet(false);   // スマホ: 右パネル (下から出るシート) は閉じる
  equipOpen = open;
  sfx(open ? "eq/open" : "eq/close");
  eqmEl.root.hidden = !open;
  if (open){
    clearInput(); if (window.mobileStickReset) mobileStickReset();
    if (focus) eqmSetFocus(focus, true);
    else if (!SLOTS[eqmFocus] && eqmFocus !== GEM_HULL && !(eqmFocus === SW_FOCUS && swordOwnedKeys().length)) eqmFocus = "nose";
    eqmWhoFix();
    eqmHover = ""; eqmPreview = null; eqmJust = null; gemUiReset();
    renderEquipModal();
  } else { eqmEndDrag(); eqmUndo = null; }   // (閉じたら「戻す」は消える)
  syncUiOpen();
}
/* 強化の詳細などから: その装備を付けている機体を開き、その受け口を選ぶ (宝石のタブで)。key = 装備のキー / GEM_HULL */
function eqmShowItem(key, tab){
  if (key === GEM_HULL){ eqmTab = tab || eqmTab; setEquipModal(true, undefined, GEM_HULL); return; }
  const who = eqmWhoHas(key) || "main", eq = eqmEqOf(who);
  let slot = null;
  for (const s of SLOT_KEYS) if (eq[s] === key) slot = s;
  if (tab) eqmTab = tab;
  setEquipModal(true, who, slot || (EQUIPS[key] ? slotsOfType(EQUIPS[key].slot)[0] : "nose"));
}
// 受け口を選ぶ。絞り込みはその種類に合わせる。quiet = 音を出さない
function eqmSetFocus(f, quiet){
  if (f === SW_FOCUS){   // 剣 (ui/sword.js)
    if (!swordOwnedKeys().length) return;
    const same = f === eqmFocus;
    eqmFocus = f; eqmChip = ""; eqmTab = "sword"; gemUiReset();
    if (!same) sfx("eq/hover", 0.8, dspSemi(9));
    return;
  }
  if (f !== GEM_HULL && !SLOTS[f]) return;
  if (f === GEM_HULL && eqmOpt()) return;   // (オプションには機体の宝石が無い)
  const same = f === eqmFocus;
  eqmFocus = f;
  eqmChip = "";
  if (f === GEM_HULL && gemOwnedKeys().length) eqmTab = "gem";
  else if (f !== GEM_HULL && !eqmEq()[f]) eqmTab = "eq";   // 空きの受け口: 付けられる装備を見せる
  else if (eqmTab === "sword") eqmTab = "eq";
  gemUiReset();
  if (!quiet && !same) sfx("eq/hover", 0.8, f === GEM_HULL ? dspSemi(-5) : SND_HOVER_RATE[slotType(f)] || 1);
}

// 機体アートの座標 → 機体の箱の中の % (札・格納庫の位置)
const eqmPx = x => ((x - SHIP_VIEW[0]) / SHIP_VIEW[2] * 100).toFixed(2) + "%";
const eqmPy = y => ((y - SHIP_VIEW[1]) / SHIP_VIEW[3] * 100).toFixed(2) + "%";
// 予備の装備で、その受け口に付けられるもの (ほかの機体に付いているものは入らない)
const eqmFits = (slot, equip) => spareEquips(equip, eqmEq()).filter(k => EQUIPS[k].slot === slotType(slot));
// その装備を付けている機体 ("main" / "0"〜 / "o0"〜。どこにも無ければ "")
const eqmWhoHas = key => isEquipped(key) ? "main" : onSub(key) ? String(onSub(key) - 1) : onOpt(key) ? "o" + (onOpt(key) - 1) : "";
// 装備のいちばん大事な数字 [名前, 値] (掘る力 = 毎秒の威力の合計。回収の装備は回収範囲・化石ボットはその力)
function eqmKeyStat(e){
  if (e.pow) return [e.stat, fosPowText(e)];
  if (e.grab) return ["回収範囲", (grabRange(e) / BS).toFixed(1)];
  return ["掘る力", fmt(weaponDps(e))];
}
// 装備 key を見ている機体の受け口 slot に付けたときの掘る力の差 (付けられなければ 0)
function eqmDelta(key, slot){
  if (!slot || slot === GEM_HULL || !canEquip(key, slot)) return 0;
  const cur = eqmEq(), eq = Object.assign({}, cur);
  for (const s in eq) if (eq[s] === key) eq[s] = "";
  eq[slot] = key;
  return digPower(eq) - digPower(cur);
}
// 種類 t の受け口のうち、key を付けるならどこか (選んでいる受け口が合えばそこ → 空いている所 → 最初の所)
const eqmSlotFor = key => { const e = EQUIPS[key]; return e && SLOTS[eqmFocus] && slotType(eqmFocus) === e.slot ? eqmFocus : slotFor(key, eqmEq()); };
const eqmDiamonds = e => { const a = weaponAwake(e); return a ? `<i class="eq-awk t${awakeTier(e)}">◆${a}</i>` : ""; };

/* ---------- 作る (開いたとき・操作したときだけ) ---------- */
function renderEquipModal(){
  eqmRenderFleet();
  eqmRenderStage();
  eqmRenderInsp();
  eqmRenderStore();
  eqmRenderAuto();   // 見出しの [おすすめ] [全部外す] [戻す] (ui/equip-auto.js)
}

/* 艦隊: 自機 | サブ1 … | OP1 … (持っている分)。様子は数字ではなく札と耐久の細いバー (オプションは自機の耐久で動くので、自機の耐久) */
function eqmFleetCard(who){
  const on = who === eqmWho, opt = eqmIsOpt(who), sub = who !== "main" && !opt, eq = eqmEqOf(who), s = sub ? subs[+who] : null;
  const d = eqmDrag && eqmDrag.moving && eqmDrag.kind === "eq" ? eqmDrag : null, drop = d && d.over && d.over.t === "who" && d.over.who === who;
  let icons = "";
  for (const sl of SLOT_KEYS){ const e = EQUIPS[eq[sl]]; icons += e ? svgUse(equipIcon(e), "eqf-i") : `<i class="eqf-none"></i>`; }
  let st = "";
  if (s && s.S){
    const k = subStatus(s);
    st = `<span class="eqf-st s-${k}">${SUB_ST_NAME[k]}</span><span class="eqf-hp"><i style="transform:scaleX(${clamp(s.S.hp / subMaxHp(), 0, 1).toFixed(3)})"></i></span>`;
  } else st = `<span class="eqf-st ${opt ? "opt" : "me"}">${opt ? "随伴" : base.docked ? "入港" : "出撃"}</span><span class="eqf-hp"><i style="transform:scaleX(${clamp(state.hp / shipMaxHp(), 0, 1).toFixed(3)})"></i></span>`;
  return `<button class="eqf${on ? " on" : ""}${sub ? " sub" : ""}${opt ? " opt" : ""}${d ? " can" : ""}${drop ? " drop" : ""}" data-who="${who}" role="tab" aria-selected="${on}">`
    + `<span class="eqf-art">${svgUse(opt ? "ship/opt" : sub ? "ship/sub" : "ship/body", "eqf-svg")}</span>`
    + `<span class="eqf-t"><b>${eqmWhoName(who)}</b><em>${fmt(digPower(eq))}</em></span>`
    + `<span class="eqf-eq">${icons}</span>${st}</button>`;
}
function eqmRenderFleet(){
  const n = subCount() + optCount();
  setHidden(eqmEl.who, !n);
  eqmEl.root.classList.toggle("fleet", !!n);
  if (n) setHTML(eqmEl.who, eqmFleetList().map(eqmFleetCard).join(""));
}

/* 機体: 大きな機体・受け口 (付く所の形)・札 (装備の短い名前・Lv・宝石の点)・機体の札 (船体の宝石) */
function eqmPips(owner){
  if (!owner || !gemOwnedKeys().length) return "";
  const a = gemSocket(owner), open = gemSlots(owner);
  if (!open && !a.some(Boolean)) return "";
  let s = "";
  for (let n = 0; n < GEM_SOCKETS; n++){ const k = a[n]; s += k ? `<i class="tp on" style="--gc:${MATS[MAT_ID[k]].color}"></i>` : `<i class="tp${n < open ? "" : " lk"}"></i>`; }
  return `<span class="tps">${s}</span>`;
}
function eqmRenderStage(){
  const cur = eqmEq(), equip = eqmPreview || cur, opt = !!eqmOpt(), isSub = !!eqmSub(), V = SHIP_VIEW;
  const d = eqmDrag && eqmDrag.moving ? eqmDrag : null, dEq = d && d.kind === "eq" ? d : null, dGem = d && d.kind === "gem" ? d : null;
  const aim = eqmHover ? eqmSlotFor(eqmHover) : "";
  eqmEl.ship.innerHTML = shipComposite({ equip, animate: true, cls: "eqm-svg", body: opt ? "ship/opt" : isSub ? "ship/sub" : "ship/body" });
  // ボットの格納庫 (機体の右の列): 付いている数 / 受け口の数
  const nBot = BOT_SLOTS.filter(s => equip[s]).length;
  eqmEl.bay.style.cssText = `left:${eqmPx(BOT_BAY_X - 8)};width:${(16 / V[2] * 100).toFixed(2)}%;top:${eqmPy(-BOT_BAY_DY - 8.4)};height:${(BOT_BAY_DY * 2 + 16.4) / V[3] * 100}%`;
  setHTML(eqmEl.bay, `<span class="bb-tag">ボット <b>${nBot}</b>/${BOT_SLOTS.length}</span>`);
  // 機体の胴 (押すと「機体」= 船体の宝石。オプションには無い) → 受け口 (翼は左右 2 つ)。空きには「+」
  let paths = opt ? "" : `<path class="hullhit${eqmFocus === GEM_HULL ? " focus" : ""}${dGem && gemFits(dGem.key, GEM_HULL) ? " valid" : ""}" data-hull="1" d="M-12 0C-12 -4.4 -6 -6.4 2 -6.2C8 -6 12 -3.4 12 0C12 3.4 8 6 2 6.2C-6 6.4 -12 4.4 -12 0Z"><title>機体</title></path>`;
  let plus = "", tags = "";
  for (const slot of SLOT_KEYS){
    const S = SLOTS[slot], key = equip[slot], filled = !!key, owner = cur[slot];
    const gemOk = dGem && owner && gemFits(dGem.key, owner) && gemSlots(owner) > 0;
    const cls = ["socket", filled ? "filled" : "empty", eqmFocus === slot ? "focus" : "",
      dEq && canEquip(dEq.key, slot) ? "valid" : "", gemOk ? "valid" : "", d && d.over && d.over.t === "slot" && d.over.slot === slot ? "over" : "",
      eqmJust && eqmJust.slot === slot ? "just" : "", aim === slot ? "aim" : ""].join(" ");
    const title = filled ? `${EQUIPS[key].name}` : S.name;
    for (const sh of S.shapes) paths += `<path class="${cls}" data-slot="${slot}" d="${sh}"><title>${title}</title></path>`;
    if (!filled) for (const [cx, cy] of S.c) plus += `<path class="sock-plus" d="M${cx - 1.8} ${cy}h3.6M${cx} ${cy - 1.8}v3.6"/>`;
    // 札: 受け口の名前 → 付けている装備の短い名前と Lv。ボットは受け口の下の端に宝石の点だけ
    const e = EQUIPS[key];
    if (S.tag) tags += `<span class="socket-tag${filled ? " filled" : ""}${eqmFocus === slot ? " focus" : ""}${dEq && canEquip(dEq.key, slot) ? " valid" : ""}" style="left:${eqmPx(S.tag[0])};top:${eqmPy(S.tag[1])}">`
      + (e ? `${eqmShort(key)}<em>Lv${weaponLv(e)}</em>` : S.name) + (key === owner ? eqmPips(owner) : "") + `</span>`;
    else if (e && key === owner){ const p = eqmPips(owner); if (p) tags += `<span class="socket-pips" style="left:${eqmPx(S.c[0][0])};top:${eqmPy(S.c[0][1] + 5.2)}">${p}</span>`; }
  }
  eqmEl.sockets.innerHTML = `<svg class="eqm-socks" viewBox="${V.join(" ")}" aria-hidden="true">${paths}${plus}</svg>${tags}`;
  // 機体の札 (船体の宝石のソケット。自機とサブ機の全部に効く。オプションには効かないので出さない)
  setHidden(eqmEl.hull, opt);
  const hullOver = d && d.over && d.over.t === "hull";
  setCls(eqmEl.hull, "eqm-hull" + (eqmFocus === GEM_HULL ? " focus" : "") + (dGem && gemFits(dGem.key, GEM_HULL) ? " valid" : "") + (hullOver ? " over" : ""));
  setHTML(eqmEl.hull, `${uiIcon("g_ship", "eh-svg")}<b>機体</b><em>Lv${hullLv()}</em>${eqmPips(GEM_HULL)}`);
  swordStageRender();   // 剣の札 (ui/sword.js)
  // 掘る力 (付け替えを試している間は差)
  const p = digPower(equip), now = digPower(cur);
  setHTML(eqmEl.stat, p
    ? `${uiIcon("energy", "es-svg")}掘る力 <b>${fmt(p)}</b><small>/秒</small>${eqmPreview && p !== now ? `<em class="${p > now ? "up" : "down"}">${p > now ? "▲" : "▼"} ${fmt(Math.abs(p - now))}</em>` : ""}`
    : `<span class="none">武器が無いと掘れない</span>`);
  eqmEl.root.classList.toggle("dragging", !!d);
}

/* 詳細: 選んでいる受け口の装備 (か空き・機体) */
function eqmRenderInsp(){
  const f = eqmFocus, eq = eqmEq(), sub = eqmSub();
  let head = "", body = "", acts = "";
  if (f === SW_FOCUS) ({ head, body, acts } = swordInspParts());   // 剣 (ui/sword.js)
  else if (f === GEM_HULL){
    const hp = sub ? subMaxHp() : shipMaxHp(), cap = sub ? subCap() : cargoCap();
    head = `<span class="ei-art hull">${svgUse(sub ? "ship/sub" : "ship/body", "ei-svg")}</span>`
      + `<span class="ei-tt"><small>${uiIcon("g_ship", "ei-ty")}機体</small><b>${sub ? "サブ" + (sub.k + 1) : "自機"}</b><em>船体 Lv${hullLv()}</em></span>`;
    body = `<div class="ei-stat"><span>${uiIcon("energy", "ei-si")}耐久の上限<b>${fmt(hp)}</b></span><span>${uiIcon("cargo", "ei-si")}積載量<b>${fmt(cap)}</b></span></div>`;
    acts = `<button class="ei-btn up" data-act="up" data-key="hull">${uiIcon("level", "ei-bi")}強化</button>`;
  } else {
    const key = eq[f], e = EQUIPS[key], S = SLOTS[f];
    if (e){
      const [sn, sv] = eqmKeyStat(e), t = awakeTier(e);
      head = `<span class="ei-art t${t}">${svgUse(equipIcon(e), "ei-svg")}</span>`
        + `<span class="ei-tt"><small>${uiIcon(EQM_ICON[S.type], "ei-ty")}${S.name}</small><b>${e.name}</b><em>Lv${weaponLv(e)}${eqmDiamonds(e)}</em></span>`;
      body = `<p class="ei-brief">${PANEL_BRIEF[key] || ""}</p><div class="ei-stat big"><span>${sn}<b>${sv}</b>${sn === "掘る力" ? "<small>/秒</small>" : ""}</span></div>`;
      if (e.awk){
        const tiers = awakeTiers(e), a = weaponAwake(e);
        body += `<div class="ei-tiers">${e.awk.map((w, k) => `<i class="eit t${k + 1}${a >= tiers[k] ? " on" : ""}" title="${awakeWord(e)} ${tiers[k]}・${w.name}">${svgUse("awk/frame_" + (k + 1), "eit-fr")}${svgUse(`awk/${e.key}_${k + 1}`, "eit-ic")}${a >= tiers[k] ? "" : svgUse("awk/lock", "eit-lk")}</i>`).join("")}</div>`;
      }
      acts = `<button class="ei-btn off" data-act="off">${uiIcon("dump", "ei-bi")}外す</button><button class="ei-btn up" data-act="up" data-key="${key}">${uiIcon("level", "ei-bi")}強化</button>`;
    } else {
      const n = eqmFits(f, eq).length;
      head = `<span class="ei-art empty">${uiIcon(EQM_ICON[S.type], "ei-svg")}</span><span class="ei-tt"><small>${uiIcon(EQM_ICON[S.type], "ei-ty")}${S.part}</small><b>${S.name}</b><em class="none">空き</em></span>`;
      body = `<div class="ei-empty${n ? " has" : ""}"><i>＋</i><span>${n ? `付けられる装備 <b>${n}</b>` : "付けられる装備が無い"}</span></div>`;
    }
  }
  // サブ機: 優先採掘 (サブ機のスキル) を搭載していれば設定へ
  if (sub && sub.S.sk.prio) acts += `<button class="ei-btn skill" data-act="skill">${uiIcon("prio", "ei-bi")}<span>${SUB_SKILLS.prio.name}</span>${sub.S.prio.map(k => k ? prioIcon(k, "ei-mat") : `<i class="ei-mnone"></i>`).join("")}</button>`;
  setHTML(eqmEl.head, head);
  setHTML(eqmEl.body, body);
  setHTML(eqmEl.acts, acts);
  setCls(eqmEl.insp, "eqm-insp" + (f === GEM_HULL ? " hull" : f === SW_FOCUS ? (swordOf(eqmWho, eqmSwSlot) ? " full sw" : " none sw") : eq[f] ? " full" : " none") + (sub ? " sub" : eqmOpt() ? " opt" : ""));
  gemRender();   // 宝石のソケット (ui/gem.js)
}

/* 倉庫: タブ (装備 | 宝石)・絞り込み・タイル */
function eqmRenderStore(){
  const haveGem = gemOwnedKeys().length > 0, haveSword = swordOwnedKeys().length > 0;
  if ((!haveGem && eqmTab === "gem") || (!haveSword && eqmTab === "sword")) eqmTab = "eq";
  const cur = eqmEq(), owned = Object.keys(EQUIPS).filter(k => state.owned[k] && !isEquipped(k, cur));
  setHTML(eqmEl.tabs, `<button class="es-tab${eqmTab === "eq" ? " on" : ""}" data-tab="eq" role="tab" aria-selected="${eqmTab === "eq"}">${uiIcon("g_main", "es-ti")}装備<em>${owned.length}</em></button>`
    + (haveGem ? `<button class="es-tab gem${eqmTab === "gem" ? " on" : ""}" data-tab="gem" role="tab" aria-selected="${eqmTab === "gem"}">${uiIcon("gem", "es-ti")}宝石<em>${gemOwnedKeys().reduce((c, k) => c + gemHave(k), 0)}</em></button>` : "")
    + (haveSword ? `<button class="es-tab sw${eqmTab === "sword" ? " on" : ""}" data-tab="sword" role="tab" aria-selected="${eqmTab === "sword"}">${uiIcon("sword", "es-ti")}秘宝<em>${swordOwnedKeys().reduce((c, k) => c + swordHave(k), 0)}</em></button>` : ""));
  if (eqmTab === "sword"){   // 剣 (ui/sword.js。絞り込みは無い)
    setHTML(eqmEl.chips, "");
    setCls(eqmEl.main, "eqm-store sw");
    setHTML(eqmEl.inv, swordStoreHTML());
    return;
  }
  const ft = eqmFocusType(), types = eqmTab === "gem" ? GEM_PARTS : SLOT_TYPES;
  const chip = eqmChip || (eqmTab === "eq" && ft === "hull" ? "all" : ft);
  setHTML(eqmEl.chips, `<button class="es-chip${chip === "all" ? " on" : ""}" data-chip="all">全部</button>` + types.map(t =>
    `<button class="es-chip${chip === t ? " on" : ""}${t === ft ? " here" : ""}" data-chip="${t}" title="${eqmTab === "gem" ? GEM_PART_NAME[t] : EQM_TYPE[t]}">${uiIcon(EQM_ICON[t], "es-ci")}<span>${eqmTab === "gem" ? GEM_PART_NAME[t] : EQM_TYPE[t]}</span></button>`).join(""));
  const d = eqmDrag && eqmDrag.moving ? eqmDrag : null;
  setCls(eqmEl.main, "eqm-store" + (eqmTab === "gem" ? " gem" : "") + (d && d.over && d.over.t === "store" ? " over" : "") + (d && d.from && d.from.t !== "store" ? " can" : ""));
  if (eqmTab === "gem"){ setHTML(eqmEl.inv, gemStoreHTML(chip)); return; }
  // 装備: 選んでいる受け口に付けられるもの → ほかの種類。付けると掘る力が上がる順
  const fs = SLOTS[eqmFocus] ? eqmFocus : "";
  const list = owned.filter(k => chip === "all" || EQUIPS[k].slot === chip);
  const rank = k => (fs && EQUIPS[k].slot === slotType(fs) ? 0 : 1);
  list.sort((a, b) => rank(a) - rank(b) || eqmDelta(b, eqmSlotFor(b)) - eqmDelta(a, eqmSlotFor(a)));
  const locked = Object.keys(EQUIPS).filter(k => !state.owned[k] && EQUIPS[k].cost && (!EQUIPS[k].neon || STAGE >= 1) && (chip === "all" || EQUIPS[k].slot === chip));   // (ネオンの星の装備は、ネオンの星に着いてから並べる: 素材がそこにしか無い)
  const tiles = list.map(k => {
    const e = EQUIPS[k], who = eqmWhoHas(k), fit = !!fs && e.slot === slotType(fs), dl = eqmDelta(k, eqmSlotFor(k));
    const lifted = d && d.kind === "eq" && d.key === k;
    return `<button class="eqi k-${e.slot}${fit ? " fit" : ""}${who ? " away" : ""}${lifted ? " lifted" : ""}${eqmHover === k ? " hov" : ""} t${awakeTier(e)}" data-key="${k}">`
      + `<span class="eqi-art">${svgUse(equipIcon(e), "eqi-svg")}</span><b>${eqmShort(k)}</b><em>Lv${weaponLv(e)}${eqmDiamonds(e)}</em>`
      + (who ? `<i class="eqi-on${who === "main" ? "" : eqmIsOpt(who) ? " opt" : " sub"}">${eqmWhoName(who)}</i>` : "")
      + (dl ? `<i class="eqi-d ${dl > 0 ? "up" : "down"}">${dl > 0 ? "▲" : "▼"}${fmt(Math.abs(dl))}</i>` : "")
      + eqmPips(k) + `</button>`;
  }).join("") + locked.map(k => {
    const e = EQUIPS[k];
    return `<button class="eqi locked k-${e.slot}" data-lock="${k}"><span class="eqi-art">${svgUse(e.icon || e.art, "eqi-svg")}</span><b>${eqmShort(k)}</b>`
      + `<span class="eqi-cost">${Object.keys(e.cost).slice(0, 3).map(m => `${matIcon(m, "eqi-mat")}${fmt(e.cost[m])}`).join("")}</span></button>`;
  }).join("");
  setHTML(eqmEl.inv, tiles || `<div class="eqi-empty">${uiIcon(EQM_ICON[chip] || "g_main", "eqi-esvg")}<span>外した装備はここに入る</span></div>`);
}

/* ---------- 付け替えを確定する ---------- */
// change() が true なら音・保存・作り直し。just = 光らせる所
function eqmCommit(change, sound, just){
  eqmPreview = null; eqmHover = "";
  eqmUndo = null;   // ほかの付け替えをしたら「戻す」は消える (まとめての付け替えは change() の中でまた取っておく: ui/equip-auto.js)
  if (change()){
    sfx(sound);
    eqmJust = just || null;
    saveState();
    panelDirty = true; updatePanel(); updateHUD();
    renderEquipModal();
    eqmJust = null;
    return true;
  }
  sfx("ui/deny"); renderEquipModal();
  return false;
}
// 倉庫の装備を使う: 選んでいる受け口へ (種類が違えば、その種類の空いている受け口へ。そこを選ぶ)。ほかの機体に付いていれば外して移す
function eqmUse(key){
  const e = EQUIPS[key];
  if (!e || !state.owned[key]) return false;
  const slot = eqmSlotFor(key);
  return eqmCommit(() => eqmFocusTo(equipItem(key, slot, eqmEq()), slot), SND_ATTACH[e.slot], { slot });
}
// うまくいったら、その受け口を選ぶ (付けた物が詳細に出る)
const eqmFocusTo = (ok, slot) => { if (ok && slot){ eqmFocus = slot; eqmChip = ""; } return ok; };
// 受け口 from の装備を、同じ機体の受け口 to へ (to に付いていた装備は from へ = 入れ替え)
function eqmMove(from, to){
  const eq = eqmEq(), a = eq[from], b = eq[to];
  if (!a || from === to || !canEquip(a, to)) return false;
  eq[to] = a; eq[from] = b && canEquip(b, from) ? b : "";
  return true;
}
// 装備 key を機体 who へ (その機体の空いている受け口。無ければ最初の受け口)
function eqmGive(key, who){
  const eq = eqmEqOf(who);
  return !!eq && equipItem(key, slotFor(key, eq), eq);
}
// 機体を切り替える (dir = +1 / −1 で次 / 前、または who を直接)
function eqmSwitch(who){
  if (who === eqmWho || !eqmEqOf(who)) return;
  eqmWho = who; eqmPreview = null; eqmHover = ""; gemUiReset();
  eqmWhoFix();
  if (SLOTS[eqmFocus] && !eqmEq()[eqmFocus]){ const f = SLOT_KEYS.find(s => eqmEq()[s]); if (f) eqmFocus = f; }
  sfx("ui/tab", 1, dspSemi(eqmWho === "main" ? 0 : eqmIsOpt(eqmWho) ? [2, 4][+eqmWho.slice(1)] || 2 : [5, 7, 9, 12][+eqmWho] || 5));
  renderEquipModal();
}

/* ---------- 引く (マウス・指・ペン共通の pointer イベント) ---------- */
function eqmPreviewFor(d){
  const base = Object.assign({}, eqmEq());
  if (d.from && d.from.t === "slot") base[d.from.slot] = "";   // 持ち上げた装備は機体から外れて見える
  const o = d.over;
  if (o && o.t === "slot"){
    const prev = base[o.slot];
    for (const s in base) if (base[s] === d.key) base[s] = "";
    base[o.slot] = d.key;
    if (d.from && d.from.t === "slot" && prev && prev !== d.key && canEquip(prev, d.from.slot)) base[d.from.slot] = prev;   // 入れ替え
  }
  return base;
}
function eqmMoveGhost(x, y){
  const g = eqmGhost;
  if (!g) return;
  const tilt = clamp((x - (g._x || x)) * 1.6, -14, 14);   // 動かした向きに少し傾く
  g._x = x;
  g.style.transform = `translate(${x}px, ${y}px) rotate(${tilt.toFixed(1)}deg)`;
}
function eqmEndDrag(){
  if (eqmGhost){ eqmGhost.remove(); eqmGhost = null; }
  eqmEl.root.classList.remove("dragging");
  eqmDrag = null;
}
// 指の下にある落とし先 (引いている物の種類ごと)。null = どこでもない
function eqmOverAt(d, x, y){
  const hit = document.elementFromPoint(x, y);
  if (!hit) return null;
  const sock = hit.closest(".socket"), slot = sock && sock.dataset.slot;
  if (d.kind === "eq"){
    if (slot && canEquip(d.key, slot)) return { t: "slot", slot };
    const card = hit.closest(".eqf");
    if (card && card.dataset.who !== eqmWho) return { t: "who", who: card.dataset.who };
    if (d.from && d.from.t === "slot" && hit.closest(".eqm-store")) return { t: "store" };
    return null;
  }
  // 宝石: ソケット → 受け口 (その装備の空き) → 機体の札・胴 → 倉庫 (外す)
  const gs = hit.closest(".gs");
  if (gs && gs.dataset.own){ const o = gs.dataset.own, n = +gs.dataset.n; if (gemFits(d.key, o) && n < gemSlots(o)) return { t: "gs", owner: o, n }; }
  if (slot){ const o = eqmEq()[slot]; if (o && gemFits(d.key, o) && gemSlots(o) > 0) return { t: "slot", slot, owner: o }; }
  if ((hit.closest(".eqm-hull") || hit.closest(".hullhit")) && gemFits(d.key, GEM_HULL) && gemSlots(GEM_HULL) > 0) return { t: "hull", owner: GEM_HULL };
  if (d.from && d.from.t === "gs" && hit.closest(".eqm-store")) return { t: "store" };
  return null;
}
const eqmSameOver = (a, b) => a === b || (!!a && !!b && a.t === b.t && a.slot === b.slot && a.who === b.who && a.owner === b.owner && a.n === b.n);

eqmEl.root.addEventListener("pointerdown", e => {
  if (eqmDrag) return;
  const t = e.target, base = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, over: null };
  const swt = t.closest(".swi");
  if (swt){ eqmDrag = Object.assign(base, { kind: "tap", key: "", from: null, tap: { t: "sword", key: swt.dataset.sword } }); e.preventDefault(); return; }   // 剣 (押すだけ)
  const tile = t.closest(".eqi"), gtile = t.closest(".gmi"), gs = t.closest(".gs"), sock = t.closest(".socket");
  if (tile){
    if (!tile.dataset.key) return;   // まだ作っていない装備 (押すと強化の画面へ: 下の click)
    eqmDrag = Object.assign(base, { kind: "eq", key: tile.dataset.key, from: { t: "store" }, tap: { t: "eq", key: tile.dataset.key } });
  } else if (gtile){
    const k = gtile.dataset.gkey;
    if (!k) return;
    eqmDrag = Object.assign(base, { kind: "gem", key: k, from: null, tap: { t: "gem", key: k } });
  } else if (gs){
    const o = gs.dataset.own, n = +gs.dataset.n, k = o ? gemSocket(o)[n] : "";
    eqmDrag = Object.assign(base, { kind: k ? "gem" : "tap", key: k || "", from: k ? { t: "gs", owner: o, n } : null, tap: { t: "gs", owner: o, n } });
  } else if (sock){
    const slot = sock.dataset.slot, k = eqmEq()[slot];
    eqmDrag = Object.assign(base, { kind: k ? "eq" : "tap", key: k || "", from: k ? { t: "slot", slot } : null, tap: { t: "slot", slot } });
  } else if (t.closest(".hullhit")){
    eqmDrag = Object.assign(base, { kind: "tap", key: "", from: null, tap: { t: "hull" } });
  } else return;
  e.preventDefault();
});
window.addEventListener("pointermove", e => {
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.moving){
    if (!d.key || d.kind === "tap" || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;   // 少し動かすまでは押しただけ
    d.moving = true;
    eqmGhost = document.createElement("div");
    eqmGhost.className = d.kind === "gem" ? "eqm-ghost gem" : "eqm-ghost";
    eqmGhost.innerHTML = d.kind === "gem" ? svgUse("gem/" + d.key, "eg-gsvg") : svgUse(equipIcon(EQUIPS[d.key]), "eg-svg");
    document.body.appendChild(eqmGhost);
    sfx("eq/lift");
    if (d.kind === "gem" && eqmTab !== "gem" && !d.from) eqmTab = "gem";
    renderEquipModal();
  }
  eqmMoveGhost(e.clientX, e.clientY);
  const over = eqmOverAt(d, e.clientX, e.clientY);
  if (!eqmSameOver(over, d.over)){
    // 付けられる所に来た: 磁石に吸われる音 (種類ごとに音程) / 倉庫: 目盛りの音
    if (over) over.t === "store" ? sfx("ui/tick", 0.8, dspSemi(-7)) : sfx("eq/hover", 1, d.kind === "gem" ? 1.25 : SND_HOVER_RATE[EQUIPS[d.key].slot] || 1);
    d.over = over;
    eqmPreview = d.kind === "eq" ? eqmPreviewFor(d) : null;
    renderEquipModal();
  }
});
function eqmPointerUp(e, cancelled){
  const d = eqmDrag;
  if (!d || e.pointerId !== d.id) return;
  const moved = d.moving;
  eqmEndDrag();
  eqmPreview = null;
  if (cancelled){ renderEquipModal(); return; }
  if (!moved){ eqmTap(d.tap); return; }
  const o = d.over;
  if (!o){ sfx("eq/cancel"); renderEquipModal(); return; }   // どこにも落とさなかった
  if (d.kind === "eq"){
    const type = EQUIPS[d.key].slot;
    if (o.t === "slot"){
      if (d.from.t === "slot") eqmCommit(() => eqmFocusTo(eqmMove(d.from.slot, o.slot), o.slot), SND_ATTACH[type], { slot: o.slot });
      else eqmCommit(() => eqmFocusTo(equipItem(d.key, o.slot, eqmEq()), o.slot), SND_ATTACH[type], { slot: o.slot });
    } else if (o.t === "who") eqmCommit(() => eqmGive(d.key, o.who), SND_ATTACH[type]);       // ほかの機体のカードへ
    else if (o.t === "store") eqmCommit(() => unequipSlot(d.from.slot, eqmEq()), "eq/detach");  // 倉庫へ: 外す
    return;
  }
  gemDrop(d, o);   // 宝石 (ui/gem.js)
}
/* 押した (動かさずに離した) */
function eqmTap(t){
  switch (t.t){
    case "eq": eqmUse(t.key); return;
    case "gem": gemUseKey(t.key); return;
    case "gs": gemTapSocket(t.owner, t.n); return;
    case "slot": eqmSetFocus(t.slot); renderEquipModal(); return;
    case "hull": eqmSetFocus(GEM_HULL); renderEquipModal(); return;
    case "sword": swordUseKey(t.key); return;
  }
}
window.addEventListener("pointerup", e => eqmPointerUp(e, false));
window.addEventListener("pointercancel", e => eqmPointerUp(e, true));

// PC: 倉庫の装備に乗せると、付けたときの姿を機体に映す (機体と見出しだけ作り直す = 乗せている札は消さない)
eqmEl.inv.addEventListener("pointerover", e => {
  if (eqmDrag || e.pointerType === "touch") return;
  const it = e.target.closest(".eqi"), k = it && it.dataset.key || "";
  if (k === eqmHover) return;
  eqmHover = k;
  if (k){ const slot = eqmSlotFor(k), eq = Object.assign({}, eqmEq()); for (const s in eq) if (eq[s] === k) eq[s] = ""; if (slot) eq[slot] = k; eqmPreview = eq; }
  else eqmPreview = null;
  eqmRenderStage();
});
eqmEl.inv.addEventListener("pointerleave", () => { if (eqmDrag || !eqmHover) return; eqmHover = ""; eqmPreview = null; eqmRenderStage(); });

/* ---------- ボタン ---------- */
$("eqmClose").addEventListener("click", () => setEquipModal(false));
$("eqmUp").addEventListener("click", () => panelGo());   // スマホ: 見出しの「強化」で強化の画面へ
eqmEl.inv.addEventListener("click", e => {   // まだ作っていない装備を押すと、強化の画面でその装備を開く
  const b = e.target.closest("[data-lock]");
  if (b) panelGo(b.dataset.lock);
});
eqmEl.who.addEventListener("click", e => {   // 艦隊のカード: その機体へ
  const b = e.target.closest("[data-who]");
  if (b && !eqmDrag) eqmSwitch(b.dataset.who);
});
eqmEl.hull.addEventListener("click", () => { if (eqmDrag) return; eqmSetFocus(GEM_HULL); renderEquipModal(); });
eqmEl.tabs.addEventListener("click", e => {
  const b = e.target.closest("[data-tab]");
  if (!b || b.dataset.tab === eqmTab) return;
  eqmTab = b.dataset.tab; eqmChip = "";
  sfx("ui/tab", 1, dspSemi(eqmTab === "gem" ? 7 : eqmTab === "sword" ? 9 : 0));
  eqmRenderStore();
});
eqmEl.chips.addEventListener("click", e => {
  const b = e.target.closest("[data-chip]");
  if (!b) return;
  eqmChip = b.dataset.chip;
  sfx("ui/tick", 0.7);
  eqmRenderStore();
});
eqmEl.insp.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;
  if (act === "swoff") eqmCommit(() => swordTake(eqmWho, eqmSwSlot), "eq/detach");   // 秘宝を外す (選んでいる枠)
  else if (act === "off" && SLOTS[eqmFocus]) eqmCommit(() => unequipSlot(eqmFocus, eqmEq()), "eq/detach");
  else if (act === "up") panelGo(b.dataset.key);
  else if (act === "skill"){ const s = eqmSub(); if (s) setSkillModal(true, s.k); }   // 優先採掘の設定へ
});
eqmEl.root.addEventListener("click", e => { if (e.target === eqmEl.root) setEquipModal(false); });   // 暗い背景を押したら閉じる
window.addEventListener("keydown", e => {
  if (isTypingTarget(e)) return;
  if (e.key === "Escape" && equipOpen){ setEquipModal(false); return; }
  if (equipOpen && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (subCount() || optCount()) && !eqmDrag){   // ← → で機体を切り替える
    const list = eqmFleetList(), i = list.indexOf(eqmWho);
    eqmSwitch(list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]);
    return;
  }
  if (e.key.toLowerCase() === "e" && !e.repeat && !settingsOpen) setEquipModal(!equipOpen);
});
$("eqmIco").innerHTML = uiIcon("g_ship", "eqm-hsvg");
