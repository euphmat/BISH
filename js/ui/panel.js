"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)。強化の画面
   ヘッダー: 惑星の名前と破壊率
   機体カード: 自機と装備の絵 (止まった絵) + 掘る力。押すと装備モーダル (ui/equip-modal.js) が開く
   タブ:     Ready (いま → 帰れば → もうすぐ) | メイン | サブ | ボット | ボム | 機体 | 基地 (ユーザーの指示: ジャンルごとにタブで分ける)。一覧を送っても上に残る
               ジャンルのタブは選んでいるもののジャンル (ほかの画面から飛んできたら、そのジャンルが開く)。タブには そのジャンルで強化できる数 (▲N)
               state.pfilter = "ready" (Ready) / それ以外 (ジャンル)。タブを押すと、そのジャンルで前に選んでいたもの (無ければ先頭) を選ぶ
   タイル:   選んだタブのものを 4 列に並べる (入れ子にしない)。付けている装備が先
               絵・短い名前・Lv・覚醒の数 (◆)・次の強化までのバー (倉庫 = 実線 + 積み荷 = 斜線)。次の強化で覚醒するものはバーが金の斜め線
               右上: そろったら ▲ (金 = いま強化できる / 薄い = 積み荷と合わせればそろう)。まだなら、いちばん足りない素材 (か開く条件) の絵
               左上: 付けている機体 (自機 = シアンの点 / サブ機 = 紫の番号)。覚醒の段 (覚醒 3・6・最大) で枠の内側の色が変わる
             「強化できる」の枠の中は、使っているもの (付けている装備・機体・基地) が先
   詳細:     選んだもの 1 つ。パネルの下にいつも固定 (強化のボタンの位置が動かない)。部品は index.html に置いたまま、変わった部品だけ書き換える
               [絵] 名前 Lv12 ▸ 13 / ひとことの説明 (PANEL_BRIEF。ユーザーの指示: どんな強化か、ごく短く) / 効果 いま → 次 (黄)
               覚醒メーター (武器。次の強化で覚醒するときは覚醒の効果も いま → 次 で出す) / 付ける機体 / 素材のバー
               [強化] 押しっぱなしで続けて強化 (覚醒の手前で止まる) ・ [まとめて ×N] 倉庫の素材で上げられるだけ一度に (フラグメントは使わない)
             サブ機のタイルは、持っている機体の様子 (押すとその装備) と次の 1 機
             サブ機のスキル (data/sub-skill.js) のタイルは「機体」の枠のサブ機のとなり。段 = 搭載したサブ機の数 / 持っているサブ機の数。
               フラグメントで 1 機ずつ搭載する。詳細にサブ機ごとの設定 (優先採掘なら優先の素材 3 つ) の行。押すと設定の画面 (ui/sub-skill.js)
   覚醒する段の強化はフラグメントだけで払う (data/equipment.js の AWAKE_FRAG)。覚醒したら、その効果をいつも出す
   倉庫の素材は、宇宙基地の倉庫に素材のアイコンが積み上がって見える (render/base.js)。パネルには並べない
   制作と強化のボタンは、宇宙基地に入港している間だけ押せる (game/base.js の atBase)
   強化したときの演出 (素材が吸い込まれて光がはじける・Lv がめくれる・覚醒の金の光) は ui/upgrade-fx.js
   軽さ (ユーザーの指示: 負荷も軽く):
   - タイルは並び (タブ・Ready の顔ぶれ) が変わったときだけ組み直す。ふだんはタイルごとに変わった所だけ書き換える (setCls / setText)
   - バーは幅ではなく transform で動かす (setBar。レイアウトをやり直さない)
   - 機体カードの絵は動かさない (いつも見えている右パネルで SVG のアニメーションが毎フレーム描き直されるため)。ずっと続く動きはパネルに置かない
   - スマホでシートを閉じている間は、左下の「強化」の印のほかは何もしない (開くときに組み直す: ui/mobile.js の setSheet)
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・制作・強化・入港・新素材・レベルアップ) 組み直す
/* tiles: 並んでいるタイル (要素と、前に書いた値) / layout: タイルの並びの目印 / ready: そろったか (キー → 0〜2)
   cost: 詳細の素材のバー / subs: サブ機の様子 / ship: 機体カードの中身の目印 / bulk: まとめて上げられる段の数 / dig: 掘り進みの札
   last: ジャンルごとに前に選んでいたもの (ジャンルのキー → 項目のキー。タブを押したときに戻す) */
const panelEl = { tiles: [], layout: "", ready: {}, cost: [], subs: null, ship: "", bulk: 0, dig: null, last: {} };
// 詳細の下のボタン (index.html に置いたまま使い回す): 強化 (制作・購入) / まとめて / 最大の札
const udBtn = { buy: $("udBuy"), text: $("udBuyText"), bulk: $("udBulk"), bulkN: $("udBulkN"), max: $("udMax") };
// 詳細の部品 (index.html に置いたまま。変わった部品だけ書き換える)
const udEl = { card: $("tabBody"), art: $("udArt"), name: $("udName"), lv: $("udLv"), desc: $("udDesc"), eff: $("udEff"), extra: $("udExtra"), who: $("udWho"), mats: $("udMats") };
// サブ機の様子の名前 (game/sub.js の subStatus)
const SUB_ST_NAME = { dock: "修復", idle: "待機", go: "採掘", hunt: "優先", sweep: "回収", home: "帰還", sos: "救難" };
// 優先採掘で追いかけている素材の絵 (HUD と右パネルのサブ機の行。追いかけていなければ空)
const subHuntIcon = s => s.hunt ? matIcon(MATS[s.hunt].key, "sr-msvg") : "";

const equipsOfSlot = slot => Object.keys(EQUIPS).filter(k => EQUIPS[k].slot === slot);
// タイルの枠: slot = その種類の装備を並べる / items = 装備ではないもの (機体の強化・サブ機・基地の施設)
const PANEL_GROUPS = [
  { key: "main", name: "メイン", slot: "nose" },
  { key: "sub",  name: "サブ",   slot: "wing" },
  { key: "bot",  name: "ボット", slot: "bot" },
  { key: "bomb", name: "ボム",   slot: "bomb" },
  { key: "hull", name: "機体", items: ["hull", "cargo", "coat", "boost", "subs"].concat(SKILL_KEYS.map(k => "sk_" + k)) },   // サブ機のスキルはサブ機のとなり
  { key: "base", name: "基地", items: FAC_KEYS.concat(OUT_NAMES.map((_, k) => "out" + k)) },   // 修復ドック・増設基地 (西・東・南: data/outpost.js)
];
// タイルに出す短い名前 (数が多いので、絵だけでは見分けにくい。装備を足すときはここにも)
const PANEL_SHORT = { drill_starter: "ドリル", gun_water: "水鉄砲", ray_ice: "フロスト", blade_leaf: "リーフ", gun_sand: "サンド", boom_coral: "コーラル", gun_snow: "雪玉",
  bot_cloud: "クラウド", bot_flower: "フラワー", bot_worm: "ワーム", bot_trilo: "三葉虫", bot_ammo: "アンモ", bot_ptera: "翼竜", bot_rex: "ティラノ",
  bomb_soil: "土爆弾", bomb_mushroom: "キノコ", bomb_fruit: "フルーツ", hull: "船体", cargo: "積載量", coat: "コート", boost: "ブースト", subs: "サブ機", dock: "修復", out0: "西", out1: "東", out2: "南" };
for (const k of SKILL_KEYS) PANEL_SHORT["sk_" + k] = SUB_SKILLS[k].name;
/* 詳細に出すひとことの説明 (ユーザーの指示: 非常に簡潔に、どんな強化か)。数字は書かない (効果の行に出る)。装備・強化を足すときはここにも (check.js が見る) */
const PANEL_BRIEF = {
  drill_starter: "機首で触れたブロックを削る", gun_water: "水の弾を前へ撃つ。少し離れても届く", ray_ice: "ブロックを貫いて凍らせる光線",
  blade_leaf: "両翼の刃で触れたブロックを切る", gun_sand: "両翼から砂の弾。はじけて広く当たる", boom_coral: "突き抜けて戻る。帰りは威力 2 倍",
  gun_snow: "転がるほど大きくなる雪玉",
  bot_cloud: "まわりを飛び、ブロックに雷を落とす", bot_flower: "散らばった素材を集めて届ける", bot_worm: "ブロックにもぐってかじり進む",
  bot_trilo: "ソナーでめずらしい素材に印", bot_ammo: "まわりの水を飲みほす", bot_ptera: "積み荷を港へ運ぶ", bot_rex: "めずらしい素材を装甲ごとかむ",
  bomb_soil: "後ろにまき、落ちた所を吹き飛ばす", bomb_mushroom: "爆発のあと毒の雲が残る", bomb_fruit: "はじけた種も次々にはじける",
  hull: "耐久の上限が増える", cargo: "一度に持ち帰れる量が増える", coat: "深い所で耐久が減りにくくなる", boost: "高速移動が速くなる",
  subs: "自分で掘って帰ってくる僚機", sk_prio: "サブ機が選んだ素材を優先して掘る",
  dock: "宇宙基地での修復が速くなる", out0: "西の港。積み荷を下ろし、修復できる", out1: "東の港。積み荷を下ろし、修復できる", out2: "南の港。積み荷を下ろし、修復できる",
};
// 強化できるもの: キー → { key, kind, g (枠) }。kind = equip / hull / cargo / coat / boost / subs / fac / out (増設基地。n = 番号) / skill (サブ機のスキル。sk = スキルのキー)
const PANEL_ITEMS = {};
for (const g of PANEL_GROUPS){
  if (g.slot) g.items = equipsOfSlot(g.slot);
  for (const k of g.items) PANEL_ITEMS[k] = { key: k, g, kind: EQUIPS[k] ? "equip" : FACILITIES[k] ? "fac" : /^out\d$/.test(k) ? "out" : /^sk_/.test(k) ? "skill" : k,
    n: +k.slice(3) || 0, sk: /^sk_/.test(k) ? k.slice(3) : "" };
}
const SUB_COST_MAPS = SUB_COSTS.map(n => ({ [FRAG_KEY]: n }));   // サブ機の値段を費用の表の形で
// いま選んでいるもの (古いセーブのタブなど、無いものなら最初のもの)
const panelItem = () => PANEL_ITEMS[state.tab] || PANEL_ITEMS[PANEL_GROUPS[0].items[0]];

/* ---------- 強化できるものを同じ形で扱う ---------- */
// いまの段 (持っていない装備は 0。サブ機は持っている数)
function itemLv(t){
  switch (t.kind){
    case "equip": return state.owned[t.key] ? weaponLv(EQUIPS[t.key]) : 0;
    case "hull": return hullLv();
    case "cargo": return cargoLv();
    case "coat": return coatLv();
    case "boost": return boostLv();
    case "out": return outLv(t.n);   // 0 = まだ建てていない
    case "subs": return subCount();
    case "skill": return subSkillCount(t.sk);   // 搭載したサブ機の数
    default: return facLv(t.key);
  }
}
// 段 lv → lv + 1 の費用 (いちばん上なら null)
function itemCostAt(t, lv){
  switch (t.kind){
    case "equip": { const e = EQUIPS[t.key]; return (lv < 1 ? e.cost : lv < weaponMaxLv(e) ? e.up[lv - 1] : null) || null; }
    case "hull": return lv < HULL.length ? HULL[lv].cost : null;
    case "cargo": return lv < CARGO.length ? CARGO[lv].cost : null;
    case "coat": return lv < COAT.length ? COAT[lv].cost : null;
    case "boost": return lv < BOOST.length ? BOOST[lv].cost : null;
    case "out": return lv < OUT_CAP.length ? OUT_COST[lv] : null;
    case "subs": return lv < subLimit() ? SUB_COST_MAPS[lv] : null;
    case "skill": return lv < Math.max(1, subCount()) ? SKILL_COST_MAPS[t.sk] : null;   // (サブ機が無いときも値段は見せる。搭載はできない: itemLocked)
    default: return lv < facMaxLv(t.key) ? FACILITIES[t.key].up[lv - 1] : null;
  }
}
const itemCost = t => itemCostAt(t, itemLv(t));
function itemBuy(t){
  switch (t.kind){
    case "equip": return state.owned[t.key] ? upgradeItem(t.key) : craftItem(t.key);
    case "hull": return hullUpgrade();
    case "cargo": return cargoUpgrade();
    case "coat": return coatUpgrade();
    case "boost": return boostUpgrade();
    case "out": return outUpgrade(t.n);
    case "subs": return subBuy();
    case "skill": return subSkillBuy(t.sk);
    default: return facUpgrade(t.key);
  }
}
const itemName = t => t.kind === "equip" ? EQUIPS[t.key].name : t.kind === "fac" ? FACILITIES[t.key].name : t.kind === "coat" ? "耐圧コート"
  : t.kind === "boost" ? "ブースター" : t.kind === "out" ? OUT_NAMES[t.n] : t.kind === "skill" ? SUB_SKILLS[t.sk].name : PANEL_SHORT[t.key];
// まだ持っていない (制作・建設・搭載の前): 作っていない装備と、建てていない増設基地と、どのサブ機にも搭載していないスキル
const itemNone = t => (t.kind === "equip" || t.kind === "out" || t.kind === "skill") && !itemLv(t);
function itemArt(t, cls){
  if (t.kind === "equip") return svgUse(equipIcon(EQUIPS[t.key]), cls);   // 覚醒の段の絵
  return t.kind === "subs" ? svgUse("ship/sub", cls) : uiIcon(t.kind === "fac" ? FACILITIES[t.key].icon : t.kind === "skill" ? SUB_SKILLS[t.sk].icon : t.key, cls);
}
// 強化のボタンの名前 (= 何をするか)。演出の札もこれで決まる (ui/upgrade-fx.js)
const buyLabel = t => t.kind === "subs" ? "購入" : t.kind === "skill" ? "搭載" : !itemNone(t) ? "強化" : t.kind === "out" ? "建設" : itemFossil(t) ? "復元" : "制作";
// 素材がそろったか: 2 = 倉庫の分でそろう (いま強化できる) / 1 = 積み荷と合わせればそろう (帰れば) / 0
const costReady = c => !c ? 0 : hasMats(c) ? 2 : hasMatsSoon(c) ? 1 : 0;
/* 覚醒の段に要る掘り進み (data/equipment.js の AWAKE_DIG。地層の番号 + 割合。覚醒の段でなければ 0) と、まだ足りないか。
   足りない間は素材 (フラグメント) がそろっていても強化できない (▲ も出さない) */
const itemDig = t => t.kind === "equip" && state.owned[t.key] ? awakeDig(EQUIPS[t.key], itemLv(t)) : 0;
// 化石ボットの復元は、図鑑でその種類の部位がそろってから (data/fossil.js)
const itemFossil = t => t.kind === "equip" && !state.owned[t.key] && EQUIPS[t.key].fossil ? EQUIPS[t.key].fossil : "";
// サブ機のスキルは、サブ機を持ってから
const itemNoSub = t => t.kind === "skill" && !subCount();
const itemLocked = t => { const v = itemDig(t), f = itemFossil(t); return (v > 0 && !digAt(v)) || (!!f && !fosDone(f)) || itemNoSub(t); };
const itemReady = t => itemLocked(t) ? 0 : costReady(itemCost(t));
function panelReadyMap(){
  const r = {};
  for (const k in PANEL_ITEMS) r[k] = itemReady(PANEL_ITEMS[k]);
  return r;
}
// 次の強化までの割合 (いちばん足りない素材)。carry = 積み荷の分も数える
const costCarry = m => m === FRAG_KEY ? 0 : state.cargo[m] || 0;
function costFrac(c, carry){
  let f = 1;
  for (const m in c) f = Math.min(f, (costHave(m) + (carry ? costCarry(m) : 0)) / c[m]);
  return f;
}
// まとめて: いまの素材で続けて上げられる段の数。フラグメントを払う段 (覚醒・サブ機) の手前で止まる
function bulkCount(t){
  if (t.kind === "subs" || t.kind === "skill" || itemNone(t)) return 0;
  const sum = {};
  let lv = itemLv(t), n = 0;
  for (;; n++, lv++){
    const c = itemCostAt(t, lv);
    if (!c || c[FRAG_KEY]) return n;
    for (const m in c){ sum[m] = (sum[m] || 0) + c[m]; if (sum[m] > costHave(m)) return n; }
  }
}

// 強化できるもの全部 (帰還の集計の「次の強化まで」: ui/bank.js)。{ name, icon, cost }
function upgradeTargets(){
  const r = [];
  for (const k in PANEL_ITEMS){
    const t = PANEL_ITEMS[k], cost = t.kind === "subs" || t.kind === "skill" ? null : itemCost(t), lv = itemLv(t);
    if (cost) r.push({ name: itemName(t) + (lv ? ` Lv${lv + 1}` : ""), icon: itemArt(t, "bk-nsvg"), cost });
  }
  return r;
}

/* ---------- 小道具 ---------- */
// バー: 幅ではなく transform で動かす (レイアウトをやり直さない)。f = 0〜1。同じ値 (0.5% 刻み) なら何もしない。css で left から右へ伸びる形
function setBar(el, f){
  if (!el) return;
  const v = Math.round(clamp(f, 0, 1) * 200);
  if (el._b === v) return;
  el._b = v;
  el.style.transform = `translateX(${(v / 2 - 100).toFixed(1)}%)`;
}
// クラスの書き換え (変わったときだけ)
function setCls(el, cls){ if (el && el._cls !== cls){ el._cls = cls; el.className = cls; } }
// 右パネルが見えているか (スマホでシートを閉じている間は見えない: ui/mobile.js)
const panelShown = () => typeof SHEET_MQ === "undefined" || !SHEET_MQ.matches || sheetOpen();

/* ---------- 組み立て ---------- */
function renderPanel(r){
  panelDirty = false;
  panelEl.ready = r || panelReadyMap();
  renderShipCard();
  renderTiles();
  renderDetail();
  panelTick();
}

// 機体カード: 機体の絵 (止まった絵) と掘る力だけ。押すと装備モーダルが開く。装備が変わったときだけ描き直す
function renderShipCard(){
  const p = digPower(state.equip), key = p + JSON.stringify(state.equip) + coatStage();
  if (panelEl.ship === key) return;
  panelEl.ship = key;
  $("shipCard").innerHTML = `
    <span class="sc-view"><span class="sc-grid"></span>${shipComposite({ cls: "sc-ship" })}</span>
    <span class="sc-foot">
      <span class="sc-stat">${p ? `掘る力 <b>${fmt(p)}</b>/秒` : `<span class="none">武器なし</span>`}</span>
      <span class="sc-btn">装備<kbd class="b-long">E</kbd></span>
    </span>`;
}

/* タブ: Ready (いま → 帰れば → もうすぐ) / ジャンル (PANEL_GROUPS。選んでいるもののジャンル)
   どのタブでも、同じ形のタイルが 1 枚の一覧に並ぶ (入れ子にしない) */
const PANEL_NEXT_N = 4;   // 「もうすぐ」に出す数
// "ready" (Ready のタブ) / "all" (ジャンルのタブ。古いセーブの "equip" もこれ)
const panelFilter = () => state.pfilter === "ready" ? "ready" : "all";
const itemEquipped = t => t.kind === "equip" && !!state.owned[t.key] && (isEquipped(t.key) || !!onSub(t.key));
// もうすぐ: まだそろっていないうち、次の強化にいちばん近いもの (積み荷の分も数える。掘り進みなどで開いていないものは出さない)
function panelNext(r){
  return Object.values(PANEL_ITEMS).map(t => ({ t, c: !r[t.key] && !itemLocked(t) && itemCost(t) }))
    .filter(x => x.c).map(x => ({ t: x.t, f: costFrac(x.c, true) }))
    .sort((a, b) => b.f - a.f).slice(0, PANEL_NEXT_N).map(x => x.t);
}
// 使っているもの (付けている装備・機体と基地の強化) が先、付けていない装備があと。同じ順位なら種類の枠の順のまま
const inUseFirst = list => list.filter(t => t.kind !== "equip" || itemEquipped(t)).concat(list.filter(t => t.kind === "equip" && !itemEquipped(t)));
/* いまのタブの枠: [{ key, name, items: [項目] }] (空の枠は出さない。ジャンルのタブは選んでいるもののジャンル 1 つ)
   「強化できる」では、選んでいるものを一覧から消さない (押しっぱなしで強化している間に、タイルが消えて詳細とずれないように。無ければ「もうすぐ」の先頭へ) */
function panelSections(f, r){
  const all = Object.values(PANEL_ITEMS);
  const secs = f === "ready" ? [
      { key: "now", name: "いま強化できる", items: inUseFirst(all.filter(t => r[t.key] === 2)) },
      { key: "soon", name: "帰れば強化できる", items: inUseFirst(all.filter(t => r[t.key] === 1)) },
      { key: "next", name: "もうすぐ", items: panelNext(r) },
    ] : [groupSection(panelItem().g)];
  const cur = PANEL_ITEMS[state.tab];
  if (f === "ready" && cur && !secs.some(s => s.items.includes(cur))) secs[2].items.unshift(cur);
  return secs.filter(s => s.items.length);
}
const groupSection = g => ({ key: g.key, name: g.name, items: inUseFirst(g.items.map(k => PANEL_ITEMS[k])) });
// 一覧に出ているか (いまのタブの中)
const panelShows = t => panelSections(panelFilter(), panelReadyMap()).some(s => s.items.includes(t));
const PANEL_EMPTY = { all: "", ready: "強化できるものはありません" };
// タブの数の札: ジャンルで強化できる数 (金 = いま強化できるものがある)
function readyBadge(keys, r){
  let n = 0, now = false;
  for (const k of keys){ const v = r[k]; if (v){ n++; if (v > 1) now = true; } }
  return n ? `<b class="pf-n${now ? " now" : ""}">${n}</b>` : "";
}
const tabBtn = (v, on, name, badge) => `<button class="pf${on ? " on" : ""}" role="tab" aria-selected="${on}" data-filter="${v}">${name}${badge}</button>`;

/* タイル: 並び (どのタイルがどの枠に並ぶか) が変わったときだけ組み直す。中身 (Lv・印・バー) は updateTiles が変わった所だけ書く */
function renderTiles(){
  const r = panelEl.ready, f = panelFilter(), secs = panelSections(f, r), cur = panelItem();
  panelEl.last[cur.g.key] = cur.key;   // ジャンルのタブに戻ったときに選び直す
  // タブ: Ready (強化できる数の合計) と ジャンル (そのジャンルで強化できる数)。数が変わると組み直しになる (renderPanel) ので、ここで書けば足りる
  setHTML($("panelFilter"), tabBtn("ready", f === "ready", "Ready", readyBadge(Object.keys(r), r))
    + PANEL_GROUPS.map(g => tabBtn("g:" + g.key, f !== "ready" && cur.g === g, g.name, readyBadge(g.items, r))).join(""));
  const layout = f + "|" + secs.map(g => g.key + ":" + g.items.map(t => t.key).join(",")).join("|");
  if (layout === panelEl.layout) return;
  panelEl.layout = layout;
  // Ready の枠には見出し (いま強化できる・帰れば・もうすぐ) と並んでいる数。ジャンルのタブは見出しなし (タブが名前)
  setHTML($("panelTabs"), secs.map(g => `<div class="ug g-${g.key}">${f === "ready" ? `<span class="ug-name">${g.name}<b class="ug-n${g.key === "now" ? " now" : ""}">${g.items.length}</b></span>` : ""}`
    + `<div class="ug-row">${g.items.map(tileHTML).join("")}</div></div>`).join("") || `<div class="ug-empty">${PANEL_EMPTY[f]}</div>`);
  panelEl.tiles = secs.flatMap(g => g.items).map(t => ({ t, el: $("ut-" + t.key), ico: $("uti-" + t.key), eq: $("ute-" + t.key), lv: $("utl-" + t.key), awk: $("uta-" + t.key),
    need: $("utn-" + t.key), bar: $("utb-" + t.key), car: $("utc-" + t.key), art: itemArtKey(t), nk: null, sel: null }));
}
// タイルの絵の目印 (装備は覚醒の段で絵が変わる)
const itemArtKey = t => t.kind === "equip" ? equipIcon(EQUIPS[t.key]) : t.key;
// タイルの形だけ (中身は updateTile)。下のバーは 積み荷の分 (斜線) の上に 倉庫の分 (実線) を重ねる
const tileHTML = t => `<button class="ptab k-${t.kind}" id="ut-${t.key}" role="tab" aria-selected="false" data-tab="${t.key}" aria-label="${itemName(t)}" title="${itemName(t)}">`
  + `<i class="ut-eq" id="ute-${t.key}"></i><span class="pt-ico" id="uti-${t.key}">${itemArt(t, "pt-svg")}</span>`
  + `<span class="pt-name">${PANEL_SHORT[t.key]}</span><span class="pt-cap"><em class="pt-lv" id="utl-${t.key}"></em><i class="pt-awk" id="uta-${t.key}"></i></span>`
  + `<span class="pt-need" id="utn-${t.key}"></span><i class="pt-dot"></i><span class="pt-bar"><i class="carry" id="utc-${t.key}"></i><i id="utb-${t.key}"></i></span></button>`;
// タイルの Lv の字: サブ機 = 持っている数 / 解放できる数・まだ持っていない = 何をするか・いちばん上 = MAX
const tileLvText = (t, lv, cost, own) => t.kind === "subs" ? `${lv}/${subLimit()}` : !own ? t.kind === "out" ? "建設" : itemFossil(t) ? "復元" : t.kind === "skill" ? "搭載" : "制作"
  : t.kind === "skill" ? `${lv}/${subCount()}` : cost ? "Lv" + lv : "MAX";
// タイルの状態のクラス: on (選んでいる) / none (まだ持っていない) / now・soon (そろった) / max / wake (次の強化で覚醒) / lock (開いていない) / t1〜t3 (覚醒の段)
function tileCls(t, lv, cost, own){
  const r = panelEl.ready[t.key], mine = own && t.kind === "equip", e = mine ? EQUIPS[t.key] : null, tier = e ? awakeTier(e) : 0;
  return "ptab k-" + t.kind + (t.key === state.tab ? " on" : "") + (own ? "" : " none") + (r ? r > 1 ? " now" : " soon" : "") + (cost ? "" : " max")
    + (mine && cost && cost[FRAG_KEY] ? " wake" : "") + (cost && !r && itemLocked(t) ? " lock" : "") + (tier ? " t" + tier : "");
}
function updateTile(u){
  const t = u.t, lv = itemLv(t), cost = itemCostAt(t, lv), own = !itemNone(t), mine = own && t.kind === "equip", e = mine ? EQUIPS[t.key] : null;
  setCls(u.el, tileCls(t, lv, cost, own));
  const sel = t.key === state.tab;
  if (u.sel !== sel){ u.sel = sel; if (u.el && u.el.setAttribute) u.el.setAttribute("aria-selected", String(sel)); }
  setText(u.lv, tileLvText(t, lv, cost, own));
  setText(u.awk, e && e.awake && weaponAwake(e, lv) ? "◆" + weaponAwake(e, lv) : "");
  // 付けている機体: 自機 = 点 / サブ機 = 番号
  const me = mine && isEquipped(t.key), sn = mine && !me ? onSub(t.key) : 0;
  setCls(u.eq, "ut-eq" + (me ? " me" : sn ? " sub" : ""));
  setText(u.eq, sn ? String(sn) : "");
  if (e){ const art = equipIcon(e); if (art !== u.art){ u.art = art; setHTML(u.ico, svgUse(art, "pt-svg")); } }   // 覚醒の段で絵が変わる
  if (cost){ setBar(u.car, costFrac(cost, true)); setBar(u.bar, costFrac(cost, false)); }
  const nk = cost ? tileNeed(t, cost) : "";
  if (nk !== u.nk){ u.nk = nk; setHTML(u.need, tileNeedArt(nk)); }
}
// 選んでいるタイルを見える所へ (ほかの画面から飛んできたとき)
function panelReveal(){
  const el = $("ut-" + state.tab);
  if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
}
/* タブを変える: v = "ready" / "g:<ジャンル>"。ジャンルは、そこで前に選んでいたもの (無ければ先頭 = 付けている装備が先) を選ぶ。
   Ready で選んでいるものが一覧に無ければ、いちばん上を選ぶ (詳細と一覧をそろえる) */
function setPanelFilter(v){
  const g = PANEL_GROUPS.find(x => "g:" + x.key === v);
  if (g){
    state.pfilter = "all";
    const k = panelEl.last[g.key];
    state.tab = PANEL_ITEMS[k] && PANEL_ITEMS[k].g === g ? k : groupSection(g).items[0].key;
  } else {
    state.pfilter = "ready";
    const items = panelSections("ready", panelReadyMap()).flatMap(s => s.items);
    if (items.length && !items.includes(PANEL_ITEMS[state.tab])) state.tab = items[0].key;
  }
  panelDirty = true; updatePanel();
  $("panels").scrollTop = 0;
}
// いま開いているタブ (目印: "ready" / "g:<ジャンル>")
const panelTabNow = () => panelFilter() === "ready" ? "ready" : "g:" + panelItem().g.key;
/* タイルの右上の「足りないもの」: 開く条件 (掘り進み・図鑑・サブ機) か、いちばん足りない素材。そろっていれば空 (▲ が出る)
   返すのは目印のキー ("" / "ui:アイコン" / 素材のキー)。絵は変わったときだけ組む (tileNeedArt) */
function tileNeed(t, c){
  if (panelEl.ready[t.key]) return "";
  if (itemLocked(t)) return "ui:" + (itemFossil(t) ? "fossil" : itemNoSub(t) ? "sub" : "depth");
  let worst = "", f = 1;
  for (const m in c){ const v = (costHave(m) + costCarry(m)) / c[m]; if (v < f){ f = v; worst = m; } }
  return worst === FRAG_KEY ? "ui:frag" : worst;
}
const tileNeedArt = k => !k ? "" : k.startsWith("ui:") ? uiIcon(k.slice(3), "pn-svg") : matIcon(k, "pn-svg");

/* 素材のバー: アイコン・名前・倉庫の数 / 要る数・バー (倉庫 = 実線 + 積み荷 = 斜線)
   数は panelTick が書く。そろったら緑 (ok)、積み荷と合わせればそろうなら黄 (soon)
   フラグメント (FRAG_KEY。覚醒の段・サブ機) も同じ形 (持っている数。積み荷の分は無い) */
function matChipState(m, need){
  const have = costHave(m);
  return have >= need ? "ok" : have + costCarry(m) >= need ? "soon" : "";
}
const chipCls = (m, st) => "mchip " + st + (m === FRAG_KEY ? " frag" : "");
function costChips(id, cost, more){
  return `<div class="uc-mats">${Object.keys(cost).map(m => {
    const need = cost[m], frag = m === FRAG_KEY, name = frag ? "フラグメント" : MATS[MAT_ID[m]].name, key = id + "-" + m;
    panelEl.cost.push({ m, need, key });
    return `<div class="${chipCls(m, matChipState(m, need))}" id="chip-${key}">${frag ? uiIcon("frag", "mc-ico") : matIcon(m, "mc-ico")}<span class="mc-name">${name}</span>`
      + `<span class="mc-n"><b id="cost-${key}"></b>/${fmt(need)}</span>`
      + `<span class="mc-bar"><i class="carry" id="costcar-${key}"></i><i id="costbar-${key}"></i></span></div>`;
  }).join("")}${more || ""}</div>`;
}
/* 掘り進みの札 (覚醒の段): 地層のアイコン・地層の名前・掘った % / 要る %・バー。数は panelTick が書く。届いたら緑 (ok)
   v = AWAKE_DIG の値 (2.6 = 深い層を 60%) */
function digChip(v){
  const k = Math.floor(v), need = Math.round((v - k) * 100);
  panelEl.dig = { k, need, v };
  return `<div class="mchip dig${digAt(v) ? " ok" : ""}" id="chip-dig">${uiIcon("depth", "mc-ico")}<span class="mc-name">${LAYERS[k].name}</span>`
    + `<span class="mc-n"><b id="dig-n"></b>/${need}%</span><span class="mc-bar"><i id="digbar"></i></span></div>`;
}
// 図鑑の札 (まだ復元できない化石ボット): 図鑑のアイコン・種類の名前・見つけた部位 / 4・バー。そろったら緑
function fosChip(k){
  const n = fosCount(k);
  return `<div class="mchip dig${n >= FOS_PARTS ? " ok" : ""}">${uiIcon("fossil", "mc-ico")}<span class="mc-name">${FOS_BY_KEY[k].name}</span>`
    + `<span class="mc-n"><b>${n}</b>/${FOS_PARTS}</span><span class="mc-bar"><i style="transform:translateX(${(n / FOS_PARTS * 100 - 100).toFixed(0)}%)"></i></span></div>`;
}
// サブ機の札 (サブ機のスキル。サブ機を持つまで搭載できない): サブ機のアイコン・持っている数 / 解放できる数
const subChip = () => `<div class="mchip dig">${uiIcon("sub", "mc-ico")}<span class="mc-name">サブ機</span><span class="mc-n"><b>${subCount()}</b>/${subLimit()}</span><span class="mc-bar"><i></i></span></div>`;
// 効果の行: 「耐久の上限 120 → 125」。次が無い (いちばん上・まだ作っていない) ときは、いまの値だけ
const effLine = (k, v, nv, cls) => `<div class="uc-eff${cls || ""}">${k} <b>${v}</b>${nv !== "" && nv !== undefined ? `<i class="ue-arr"></i><b class="ue-nx">${nv}</b>` : ""}</div>`;
// 武器のいちばん大事な効果: 威力 (回収の装備 = フラワーボットは回収範囲。ブロックの数で)。nlv = 次の段 (0 = 出さない)
function mainEff(e, nlv){
  if (e.pow) return effLine(e.stat, fosPowText(e), nlv ? fosPowText(e, nlv) : "");   // 化石ボット (data/fossil.js)
  if (e.grab){ const g = lv => (grabRange(e, lv) / BS).toFixed(1); return effLine("回収範囲", g(), nlv ? g(nlv) : ""); }
  return effLine("威力", fmt(weaponDmg(e)), nlv ? fmt(weaponDmg(e, nlv)) : "");
}
/* 覚醒メーター: 「覚醒 N」と、次の覚醒までの 10 マス (いまの段の分が埋まる。最後のマスが覚醒)
   次の覚醒が最大の段より先なら、マスは出さず数だけ */
function awakeMeter(e, lv){
  const a = weaponAwake(e, lv), next = (a + 1) * AWAKE_EVERY, can = next <= weaponMaxLv(e), fill = lv - a * AWAKE_EVERY;
  let pips = "";
  if (can) for (let k = 1; k <= AWAKE_EVERY; k++) pips += `<i class="${k <= fill ? "on" : ""}${k === AWAKE_EVERY ? " awk" : ""}${k === fill + 1 ? " nx" : ""}"></i>`;
  // 覚醒 3・6・10 で付く追加効果の名前 (届いた段は光る。data/equipment.js の AWK)
  const sk = e.awk ? `<span class="ua-sk">${e.awk.map((s, k) => `<i class="${a >= AWAKE_TIERS[k] ? "on" : ""}"><b>${AWAKE_TIERS[k]}</b>${s.name}</i>`).join("")}</span>` : "";
  return `<div class="uc-awk${a ? " got" : ""}"><span class="ua-n">覚醒<b>${a}</b></span>${can ? `<span class="ua-pips">${pips}</span>` : ""}${sk}</div>`;
}
// 詳細の Lv: 「Lv12 ▸ 13」(次は金)・いちばん上は「Lv28 MAX」・サブ機とスキルは数 / 数。まだ持っていないものは出さない
function lvTagHTML(t, lv, cost, own){
  if (t.kind === "subs") return `<b class="lv-now">${lv}/${subLimit()}</b>`;
  if (t.kind === "skill") return subCount() ? `<b class="lv-now">${lv}/${subCount()}</b>` : "";
  if (!own) return "";
  return `<b class="lv-now">Lv${lv}</b>` + (cost ? `<i class="lv-arr"></i><b class="lv-nx">${lv + 1}</b>` : `<b class="lv-max">MAX</b>`);
}

// 詳細 (選んだもの 1 つ)。部品ごとに、文字列が変わったときだけ書き換える (setHTML)
function renderDetail(){
  panelEl.cost = []; panelEl.subs = null; panelEl.dig = null;
  const t = panelItem(), lv = itemLv(t), cost = itemCostAt(t, lv), ready = itemReady(t), eq = t.kind === "equip", own = !itemNone(t), dig = itemDig(t);
  const e = eq ? EQUIPS[t.key] : null;
  // 次の強化で覚醒する: 覚醒の効果も いま → 次 で出す
  const awk = eq && own && !!e.awake, wake = awk && !!cost && weaponAwake(e, lv + 1) > weaponAwake(e, lv), tier = eq && own ? awakeTier(e) : 0;
  let eff = "", extra = "";
  if (eq){
    eff = mainEff(e, own && cost ? lv + 1 : 0)
      + (wake ? effLine(e.awake.name, awakeText(e, lv), awakeText(e, lv + 1), " awk")
              : awk && weaponAwake(e, lv) ? effLine(e.awake.name, awakeText(e, lv), "", " awk got") : "");   // 覚醒した効果はいつも出す
    if (awk) extra = awakeMeter(e, lv);
  } else if (t.kind === "hull") eff = effLine("耐久の上限", fmt(shipMaxHp()), cost ? fmt(shipMaxHp(state.lv, lv + 1)) : "");
  else if (t.kind === "cargo") eff = effLine("積み荷の上限", fmt(cargoCap()), cost ? fmt(cargoCap(lv + 1)) : "");
  else if (t.kind === "coat") eff = effLine("深い所の消費", "−" + coatPct() + "%", cost ? "−" + coatPct(lv + 1) + "%" : "");
  else if (t.kind === "boost") eff = effLine("高速移動", "×" + boostMul(), cost ? "×" + boostMul(lv + 1) : "");
  else if (t.kind === "out") eff = effLine("格納庫", fmt(outCap(t.n)), cost ? fmt(outCap(t.n, lv + 1)) : "");
  else if (t.kind === "fac"){ const f = FACILITIES[t.key], u = v => (f.pre || "") + v + f.unit; eff = effLine(f.stat, u(facVal(t.key)), cost ? u(facVal(t.key, lv + 1)) : ""); }
  else if (t.kind === "skill"){ eff = effLine("優先する素材", PRIO_N); extra = `<div class="ud-skill">${state.subs.map((S, k) => skillRowHTML(t.sk, k)).join("")}</div>`; }
  else extra = `<div class="ud-subs">${state.subs.map((S, k) => subRowHTML(k)).join("")}</div>`;
  panelEl.bulk = bulkCount(t);
  setCls(udEl.card, "up-card k-" + t.kind + (own ? " own" : "") + (ready > 1 ? " ready" : "") + (wake ? " wake" : "") + (tier ? " t" + tier : "") + (cost ? "" : " max"));
  setHTML(udEl.art, itemArt(t, "uc-svg"));
  setHTML(udEl.name, itemName(t));
  setHTML(udEl.lv, lvTagHTML(t, lv, cost, own));
  setText(udEl.desc, PANEL_BRIEF[t.key] || "");
  setHTML(udEl.eff, eff);
  setHTML(udEl.extra, extra);
  setHTML(udEl.who, eq && own ? whoRow(t.key) : "");
  setHTML(udEl.mats, cost ? costChips(t.key, cost, dig ? digChip(dig) : itemFossil(t) ? fosChip(itemFossil(t)) : itemNoSub(t) ? subChip() : "") : "");
  // ボタンは作り直さない (押しっぱなしの指が外れない・押している途中で消えない)
  const multi = own && t.kind !== "subs" && t.kind !== "skill", dock = atBase();
  setText(udBtn.text, buyLabel(t));
  udBtn.buy.disabled = !(ready > 1 && dock);
  setHidden(udBtn.buy, !cost);
  setHidden(udBtn.max, !!cost);
  setHidden(udBtn.bulk, !cost || !multi);
  udBtn.bulk.disabled = !(panelEl.bulk > 1 && dock);
  setText(udBtn.bulkN, panelEl.bulk > 1 ? "×" + panelEl.bulk : "");
  // 数回/秒の書き換えのために、組み立てたあとで要素を拾う
  for (const c of panelEl.cost){ c.chip = $("chip-" + c.key); c.el = $("cost-" + c.key); c.bar = $("costbar-" + c.key); c.car = $("costcar-" + c.key); }
  if (panelEl.dig) Object.assign(panelEl.dig, { chip: $("chip-dig"), n: $("dig-n"), bar: $("digbar") });
  if (t.kind === "subs") panelEl.subs = subs.map((s, k) => ({ row: $("subMini" + k), st: $("subSt" + k), mat: $("subMat" + k), hp: $("subHpFill" + k), cg: $("subCgFill" + k) }));
}
/* 付ける機体: 自機 | サブ1 … (持っている分)。付けている機体が光る。押すとそこへ付け替え、光っている所を押すと外す (どこでもできる)
   サブ機が無ければ「付ける / 装備中」の 1 つ */
function whoRow(k){
  const n = subCount(), on = isEquipped(k), sn = onSub(k);
  const chip = (who, name, art, act) => `<button class="uw${act ? " on" : ""}${who === "main" ? "" : " sub"}" data-who="${who}" data-key="${k}" aria-pressed="${!!act}">${art ? svgUse(art, "uw-svg") : ""}<span>${name}</span></button>`;
  if (!n) return `<div class="ud-who one">${chip("main", on ? "装備中" : "付ける", "ship/body", on)}</div>`;
  return `<div class="ud-who">${chip("main", "自機", "ship/body", on)}${state.subs.map((S, i) => chip(i, "サブ" + (i + 1), n < 3 ? "ship/sub" : "", sn === i + 1)).join("")}</div>`;
}
// 持っているサブ機 k: 様子 (耐久・積み荷のゲージ)。押すとその装備
const subRowHTML = k => `<button class="sub-row" id="subMini${k}" data-subequip="${k}"><span class="sr-ico">${uiIcon("sub", "sr-svg")}</span><em class="sr-n">${k + 1}</em><b class="sr-st" id="subSt${k}"></b>`
  + `<span class="sr-mat" id="subMat${k}"></span><span class="sr-bars"><span class="sr-bar hp"><i id="subHpFill${k}"></i></span><span class="sr-bar cg"><i id="subCgFill${k}"></i></span></span></button>`;
/* サブ機 k のスキルの行 (スキルの詳細): 番号・優先の素材 3 つ (まだ見つけていない素材は影)。押すと設定の画面 (ui/sub-skill.js)。
   搭載していないサブ機は薄く「未搭載」 */
function skillRowHTML(sk, k){
  const S = state.subs[k], on = !!S.sk[sk];
  const slots = on ? S.prio.map((m, q) => `<span class="skr-slot${m ? "" : " empty"}"><b>${q + 1}</b>${m ? prioIcon(m, "skr-svg") : ""}</span>`).join("") : `<span class="skr-off">未搭載</span>`;
  return `<button class="sk-row${on ? "" : " off"}" data-skillsub="${k}"${on ? "" : " disabled"}><span class="sr-ico">${uiIcon("sub", "sr-svg")}</span><em class="sr-n">${k + 1}</em>`
    + `<span class="skr-slots">${slots}</span>${on ? `<span class="skr-go">設定</span>` : ""}</button>`;
}
// 優先の素材の絵 (まだ見つけていない素材は、素材の色の影: css の .unk)
const prioIcon = (key, cls) => matIcon(key, cls + (state.found[key] ? "" : " unk"));
// サブ機の数字 (数回/秒)
function updateSubCards(){
  for (let k = 0; k < SUB_MAX; k++){
    const h = panelEl.subs[k], s = subs[k];
    if (!s.S || !h.st) continue;
    const st = subStatus(s);
    setText(h.st, SUB_ST_NAME[st]);
    setHTML(h.mat, subHuntIcon(s));
    setCls(h.row, "sub-row s-" + st);
    setWidth(h.hp, s.S.hp / subMaxHp() * 100);
    setWidth(h.cg, s.n / subCap() * 100);
  }
}

/* ---------- 制作・強化・付け替え ---------- */
// t を 1 段上げる (制作・購入も)。hold = 押しっぱなしの 1 段 (音と演出を軽く)。うまくいったら true
function panelBuy(t, hold){
  const e = EQUIPS[t.key], first = itemNone(t), made = t.kind === "subs" || t.kind === "skill" || (t.kind === "equip" && !state.owned[t.key]);
  const a = made || !e ? 0 : weaponAwake(e), tier = e && !made ? awakeTier(e) : 0, label = buyLabel(t), mats = itemCost(t);
  if (!itemBuy(t)){ sfx("ui/deny"); return false; }
  const awoke = !made && !!e && weaponAwake(e) > a;
  if (made){
    // 組み上げて「できた」→ そのまま付いたら、付ける音を続けて (BGM は少し下げる)
    sfx("craft"); sndMusicDuck(2);
    if (e && isEquipped(t.key)) sndAttach(e.slot, 0.9);
  } else if (awoke){ sfx("awaken"); sndMusicDuck(2.5); }   // 覚醒した: 大きな音と、金の光 (ui/upgrade-fx.js)
  else { sfx("upgrade", hold ? 0.6 : 1); sndMusicDuck(1.5); }
  panelDone();
  upgradeFx(made || first ? "make" : awoke ? "awake" : hold ? "hold" : "up", t, { mats, n: 1, tier, label });
  return true;
}
// まとめて: 上げられるだけ一度に (フラグメントを払う段の手前まで)。音は 1 回
function panelBulk(t){
  let n = atBase() ? bulkCount(t) : 0, done = 0;
  const mats = itemCost(t);
  while (n-- > 0 && itemBuy(t)) done++;
  if (!done){ sfx("ui/deny"); return; }
  sfx("upgrade"); sndMusicDuck(1.5);
  panelDone();
  upgradeFx(done > 1 ? "bulk" : "up", t, { mats, n: done, tier: 0, label: "強化" });
}
// 付け替え: who = "main" (自機) / サブ機の番号。付いている所をもう一度押すと外す
function panelWho(k, who){
  const S = who === "main" ? null : state.subs[+who], eq = who === "main" ? state.equip : S && S.equip;
  if (!eq) return;
  const slot = SLOT_KEYS.find(s => eq[s] === k);
  if (slot ? !unequipSlot(slot, eq) : !equipItem(k, null, eq)){ sfx("ui/deny"); return; }
  if (slot) sfx("eq/detach"); else sndAttach(EQUIPS[k].slot);
  panelDone();
}
function panelDone(){ saveState(); panelDirty = true; updatePanel(); updateHUD(); }
// 強化の画面を出す (装備モーダルから)。key を渡すとそれを選ぶ
function panelGo(key){
  if (key && PANEL_ITEMS[key]){
    state.tab = key;
    if (!panelShows(PANEL_ITEMS[key])) state.pfilter = "all";
  }
  if (equipOpen) setEquipModal(false);
  if (SHEET_MQ.matches) setSheet(true);
  panelDirty = true; updatePanel();
  panelReveal();
}

// 数回/秒 (loop.js の hudT) と操作のたび。シートを閉じている間は左下の印だけ
function updatePanel(){
  const r = panelReadyMap();
  let any = 0;
  for (const k in r) if (r[k] > any) any = r[k];   // ほかのタブのものも数える
  // スマホの左下の「強化」の印 (そろったものがある)
  setHidden($("mPanelDot"), !any);
  setCls($("mPanelDot"), "pt-dot " + (any > 1 ? "now" : "soon"));
  if (!panelShown()) return;
  // 素材がそろったか・まとめて上げられる数が変わったら組み直す
  if (!panelDirty){
    for (const k in r) if (r[k] !== panelEl.ready[k]){ panelDirty = true; break; }
    if (!panelDirty && bulkCount(panelItem()) !== panelEl.bulk) panelDirty = true;
  }
  if (panelDirty) renderPanel(r);
  else panelTick();
}
// 数字とバーだけ書き換える (変わった所だけ)
function panelTick(){
  setWidth($("sideProgress"), planetBroken / PLANET_TOTAL * 100);
  setText($("sidePct"), pctText(planetBroken, PLANET_TOTAL));
  const lk = layerNow();   // いま掘っている地層と、掘った割合
  setText($("layerName"), LAYERS[lk].name);
  setText($("layerPct"), pctText(Math.max(0, layers.total[lk] - layers.left[lk]), layers.total[lk]));
  for (const u of panelEl.tiles) updateTile(u);
  if (panelEl.subs) updateSubCards();
  for (const c of panelEl.cost){
    const have = costHave(c.m);
    setText(c.el, fmt(have));
    setBar(c.bar, have / c.need);
    setBar(c.car, (have + costCarry(c.m)) / c.need);
    setCls(c.chip, chipCls(c.m, matChipState(c.m, c.need)));
  }
  const d = panelEl.dig;   // 覚醒の段の掘り進み
  if (d){
    const ok = digAt(d.v), pc = Math.min(d.need, Math.floor(layerDug(d.k) * 100));
    setText(d.n, ok ? d.need : pc);
    setBar(d.bar, ok ? 1 : pc / d.need);
    setCls(d.chip, "mchip dig" + (ok ? " ok" : ""));
  }
}

/* ---------- 操作 ---------- */
$("planetIco").innerHTML = uiIcon("planet", "ph-svg");
setText($("planetName"), PLANET_NAME);
$("sheetEquipIco").innerHTML = svgUse("ship/body", "sw-svg");
$("eqmUpIco").innerHTML = uiIcon("level", "sw-svg");
$("shipCard").addEventListener("click", () => setEquipModal(true));
$("panelTabs").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]");
  if (!b || b.dataset.tab === state.tab) return;
  state.tab = b.dataset.tab;
  // 枠ごとに D6 / E6 / G6 / A6 / B6 / D7
  sfx("ui/tab", 1, dspSemi([0, 2, 5, 7, 9, 12][PANEL_GROUPS.indexOf(panelItem().g)] || 0));
  panelDirty = true; updatePanel();
  panelPickFx();   // 詳細の絵がすっと入れ替わる (ui/upgrade-fx.js)
});
$("panelFilter").addEventListener("click", e => {
  const b = e.target.closest("[data-filter]");
  if (!b || b.dataset.filter === panelTabNow()) return;
  // Ready / メイン … 基地 で D6 から上へ
  sfx("ui/tab", 1, dspSemi([0, 2, 4, 5, 7, 9, 12][PANEL_GROUPS.findIndex(g => "g:" + g.key === b.dataset.filter) + 1] || 0));
  setPanelFilter(b.dataset.filter);
  panelPickFx();
});
/* 強化のボタンの押しっぱなし: しばらく押すと続けて強化する (だんだん速く)。素材が切れたら・覚醒の手前で止まる */
const UP_HOLD_WAIT = 380, UP_HOLD_STEP = 170, UP_HOLD_MIN = 70;   // ミリ秒
const upHold = { t: null, id: 0, timer: 0, gap: 0, fired: false };
function upHoldStep(){
  const t = upHold.t, c = t && itemCost(t);
  if (!c || c[FRAG_KEY] || !hasMats(c) || !atBase() || panelItem() !== t){ upHoldEnd(); return; }
  upHold.fired = true;
  udBtn.buy.classList.add("hold");
  if (!panelBuy(t, true)){ upHoldEnd(); return; }
  upHold.gap = Math.max(UP_HOLD_MIN, upHold.gap * 0.9);
  upHold.timer = setTimeout(upHoldStep, upHold.gap);
}
function upHoldEnd(){ clearTimeout(upHold.timer); upHold.t = null; udBtn.buy.classList.remove("hold"); }
udBtn.buy.addEventListener("pointerdown", e => {
  upHoldEnd(); upHold.fired = false;
  const t = panelItem();
  if (udBtn.buy.disabled || t.kind === "subs" || t.kind === "skill" || !itemLv(t)) return;   // 制作と購入・搭載は 1 回ずつ
  upHold.t = t; upHold.id = e.pointerId; upHold.gap = UP_HOLD_STEP;
  upHold.timer = setTimeout(upHoldStep, UP_HOLD_WAIT);
});
for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, e => { if (upHold.t && e.pointerId === upHold.id) upHoldEnd(); });
window.addEventListener("blur", upHoldEnd);
udBtn.buy.addEventListener("contextmenu", e => e.preventDefault());   // 指の長押しのメニューを出さない
udBtn.buy.addEventListener("click", () => {
  const fired = upHold.fired;
  upHoldEnd(); upHold.fired = false;
  if (!fired) panelBuy(panelItem());   // 押しっぱなしで強化したあとの click は数えない
});
udBtn.bulk.addEventListener("click", () => panelBulk(panelItem()));
$("tabBody").addEventListener("click", e => {
  const w = e.target.closest("[data-who]");
  if (w){ panelWho(w.dataset.key, w.dataset.who); return; }
  const se = e.target.closest("[data-subequip]");
  if (se){ setEquipModal(true, +se.dataset.subequip); return; }
  const sk = e.target.closest("[data-skillsub]");
  if (sk) setSkillModal(true, +sk.dataset.skillsub);
});
