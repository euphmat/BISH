"use strict";
/* =========================================================
   ui/hud.js - ゲーム画面の HUD (左上) と、危ないときの画面の縁の光 (節目の知らせは ui/callout.js・自機のまわりの計器は render/ship-gauge.js)
   上から:
     見出し        機体の名前と、持っているフラグメント (state.frag。拾うと数がはねる)
     Lv と経験値   3 つのゲージ (経験値・耐久・積み荷) は同じ形。Lv はアイコンの六角形の中。
                   積み荷の経験値 (帰れば入る分) は斜線で続けて描く
     耐久          緑 → 黄 (そろそろ帰る頃) → 赤く脈打つ (危ない。game/cargo.js の riskLevel)。減った分は白い帯が遅れて追いかける
                   帰りに要る耐久 (trip.need) は赤い斜線の帯
                   名前の横の矢じり ‹‹‹ = いまの減り方 (時間だけ 1・掘る 2・高速移動 3) と、深い所では減る速さの倍率 (×3.2)
     積み荷        バーは積んでいる素材の色 (多い順に 3 つと、残り)。80% から「あと N」、満載は金色
                   危ない間は、耐久切れで落とす数 (−N) と、落とす分の赤い斜線。拾わない素材があれば ⊘ と数。押すと積み荷の画面
     帰還計        いまの様子 (出撃中・そろそろ帰還・満載・修復中 …)。秒数は出さない (ユーザーの指示)
     サブ機        持っている分だけ (4 機まで・2 列): 番号・様子 (採掘・帰還・修復…) と、耐久 (緑) と積み荷 (金) の細いゲージ。
                   優先採掘 (サブ機のスキル) で素材を追いかけている間は「優先」と、その素材の絵
                   押すとそのサブ機の装備 (game/sub.js)
   画面の縁 (#riskEdge): そろそろ帰る頃は黄色く、危ないときは赤く脈打つ
   書き換えは 0.2 秒ごと (game/loop.js の hudT)。同じ値なら DOM に触らない
   ========================================================= */

const hudEl = {};
["hudTL", "hudFrag", "fragNum", "lvNum", "xpFill", "xpPend", "xpText", "xpMax", "xpPendText", "hpBar", "hpFill", "hpText", "hpMax", "hpMul",
 "hpGhost", "hpNeed", "hpDrain",
 "cargoBar", "cargoText", "cargoMax", "cargoMats", "cargoNote", "cargoLose", "hudTrip", "tripIco", "tripText", "riskEdge", "subRows"].forEach(id => { hudEl[id] = $(id); });
// サブ機の行 (4 つ。持っている分だけ出す)
const hudSubs = Array.from({ length: SUB_MAX }, (_, k) => ({ row: $("subRow" + k), st: $("subRowSt" + k), mat: $("subRowMat" + k), hp: $("subRowHp" + k), cg: $("subRowCg" + k), cls: "" }));
$("fragIco").innerHTML = uiIcon("frag", "hf-svg");
$("hpIco").innerHTML = uiIcon("energy", "g-svg");
$("cargoIco").innerHTML = uiIcon("cargo", "g-svg");
const hudSegs = [$("cargoSeg0"), $("cargoSeg1"), $("cargoSeg2"), $("cargoSeg3")];   // 積み荷のバー (多い素材 3 つと残り)
let hudGhost = 1;   // 耐久の、遅れて追いかける白い帯 (0〜1)
hudSubs.forEach((h, k) => {
  $("subIco" + k).innerHTML = uiIcon("sub", "sr-svg");
  h.row.addEventListener("click", () => setEquipModal(true, k));
});

function setWidth(el, pct){
  const w = clamp(pct, 0, 100).toFixed(2) + "%";
  if (el && el._w !== w){ el._w = w; el.style.width = w; }
}
function setLeft(el, pct){
  const v = clamp(pct, 0, 100).toFixed(2) + "%";
  if (el && el._l !== v){ el._l = v; el.style.left = v; }
}
function setBg(el, c){ if (el && el._bg !== c){ el._bg = c; el.style.backgroundColor = c; } }
function setHTML(el, h){ if (el && el._h !== h){ el._h = h; el.innerHTML = h; } }
function setClass(el, cls, on){ const k = "_c_" + cls; if (el && el[k] !== on){ el[k] = on; el.classList.toggle(cls, on); } }
function setHidden(el, h){ if (el && el.hidden !== h) el.hidden = h; }
const pctText = (n, total) => { const p = n / total * 100; return (p < 10 ? p.toFixed(3) : p.toFixed(2)) + "%"; };

// 積み荷のうち多い素材のキー (3つまで)。配列を作らずに選ぶ
let hudTop1 = "", hudTop2 = "", hudTop3 = "";
function cargoTop3(){
  let a = "", b = "", c = "", na = 0, nb = 0, nc = 0;
  for (const k in state.cargo){
    const n = state.cargo[k];
    if (n > na){ c = b; nc = nb; b = a; nb = na; a = k; na = n; }
    else if (n > nb){ c = b; nc = nb; b = k; nb = n; }
    else if (n > nc){ c = k; nc = n; }
  }
  hudTop1 = a; hudTop2 = b; hudTop3 = c;
}

function hudSeg(k, key, n, cap){
  setWidth(hudSegs[k], n / cap * 100);
  if (key) setBg(hudSegs[k], MATS[MAT_ID[key]].color);
}
// 帰還計: 状態 (板の色) ・アイコン・言葉
let hudTripSt = "";
function updateTripHud(max, risk, full){
  const E = hudEl;
  const st = rescue.on ? "sos" : base.docked ? (state.hp < max ? "dock" : "ready") : risk === 2 ? "r2" : risk === 1 ? "r1" : full ? "full" : "ok";
  if (hudTripSt !== st){
    if (hudTripSt) E.hudTrip.classList.remove("t-" + hudTripSt);
    E.hudTrip.classList.add("t-" + st);
    hudTripSt = st;
    setHTML(E.tripIco, uiIcon(TRIP_ST[st].icon, "ht-svg"));
    setText(E.tripText, TRIP_ST[st].name);
  }
}
const TRIP_ST = {
  ok: { icon: "speed", name: "出撃中" }, r1: { icon: "warn", name: "そろそろ帰還" }, r2: { icon: "warn", name: "今すぐ帰還" }, full: { icon: "full", name: "満載" },
  dock: { icon: "dock", name: "修復中" }, ready: { icon: "energy", name: "修復完了" }, sos: { icon: "beacon", name: "救難" },
};

// 数回/秒
function updateHUD(){
  // Lv と経験値 (積み荷の分は斜線)
  setText(hudEl.lvNum, String(state.lv));
  const need = xpNeed(state.lv), pend = state.cargoXp;
  setWidth(hudEl.xpFill, state.xp / need * 100);
  setWidth(hudEl.xpPend, Math.min(pend, need - state.xp) / need * 100);
  setText(hudEl.xpText, fmt(state.xp));
  setText(hudEl.xpMax, "/" + fmt(need));
  setText(hudEl.xpPendText, pend > 0 ? `+${fmt(pend)}` : "");
  // フラグメント (増えたら数がはねる)
  const fr = state.frag, fe = hudEl.hudFrag;
  setText(hudEl.fragNum, fmt(fr));
  if (fe && fe._n !== fr){
    if (fe._n !== undefined && fr > fe._n){ fe.classList.remove("bump"); void fe.offsetWidth; fe.classList.add("bump"); }
    fe._n = fr;
  }
  // 耐久: 減った分の白い帯・帰りに要る分・減り方の矢じり
  const max = shipMaxHp(), risk = riskLevel(), out = !base.docked && !rescue.on, hp = state.hp / max;
  setWidth(hudEl.hpFill, hp * 100);
  hudGhost = out && hudGhost > hp ? Math.max(hp, hudGhost - 0.004 - (hudGhost - hp) * 0.25) : hp;
  setWidth(hudEl.hpGhost, hudGhost * 100);
  setText(hudEl.hpText, fmt(state.hp));
  setText(hudEl.hpMax, "/" + fmt(max));
  // 深いほど早く減る: 減る速さの倍率 (地表では出さない)
  const deep = out ? energyMul(player.x, player.y) : 1, load = out ? energy.load : 0;
  setText(hudEl.hpMul, deep >= 1.1 ? "×" + deep.toFixed(1) : "");
  setClass(hudEl.hpDrain, "d1", load >= 1); setClass(hudEl.hpDrain, "d2", load >= 2); setClass(hudEl.hpDrain, "d3", load >= 3);
  setHidden(hudEl.hpNeed, !out);
  if (out) setWidth(hudEl.hpNeed, trip.need / max * 100);
  setClass(hudEl.hpBar, "low", risk === 1);
  setClass(hudEl.hpBar, "crit", risk === 2 && state.hp > 0);
  setClass(hudEl.hpBar, "empty", state.hp <= 0);
  setClass(hudEl.hpBar, "charge", base.charging);
  // 積み荷: 素材の色のバー・落とす分
  const cap = cargoCap(), n = cargo.n, full = n >= cap, near = !full && n >= cap * CARGO_NEAR, lose = risk >= 1 && n > 0 ? dropCount() : 0;
  cargoTop3();
  const n1 = state.cargo[hudTop1] || 0, n2 = state.cargo[hudTop2] || 0, n3 = state.cargo[hudTop3] || 0;
  hudSeg(0, hudTop1, n1, cap); hudSeg(1, hudTop2, n2, cap); hudSeg(2, hudTop3, n3, cap); hudSeg(3, "", n - n1 - n2 - n3, cap);
  setText(hudEl.cargoText, fmt(n));
  setText(hudEl.cargoMax, "/" + fmt(cap));
  setText(hudEl.cargoNote, lose ? `−${fmt(lose)}` : full ? "満載" : near ? `あと ${fmt(cap - n)}` : "");
  setHidden(hudEl.cargoLose, !lose);
  if (lose){ setLeft(hudEl.cargoLose, (n - lose) / cap * 100); setWidth(hudEl.cargoLose, lose / cap * 100); }
  const sk = skipCount();   // 拾わない素材の数 (積み荷の画面: ui/cargo-modal.js)
  setHTML(hudEl.cargoMats, (hudTop1 ? matIcon(hudTop1, "g-mat") : "") + (hudTop2 ? matIcon(hudTop2, "g-mat") : "") + (hudTop3 ? matIcon(hudTop3, "g-mat") : "")
    + (sk ? `<span class="g-skip">${uiIcon("skip", "g-ssvg")}<b>${sk}</b></span>` : ""));
  setClass(hudEl.cargoBar, "near", near);
  setClass(hudEl.cargoBar, "full", full);
  setClass(hudEl.cargoBar, "risk", lose > 0);
  updateTripHud(max, risk, full);
  // サブ機 (持っている分だけ)
  const nSub = subCount();
  setHidden(hudEl.subRows, !nSub);
  setClass(hudEl.subRows, "one", nSub === 1);
  for (let k = 0; k < SUB_MAX; k++){
    const h = hudSubs[k], s = subs[k];
    setHidden(h.row, !s.S);
    if (!s.S) continue;
    const st = subStatus(s);
    setText(h.st, SUB_ST_NAME[st]);
    setHTML(h.mat, subHuntIcon(s));   // 優先採掘で追いかけている素材 (ui/panel.js)
    setWidth(h.hp, s.S.hp / subMaxHp() * 100);
    setWidth(h.cg, s.n / subCap() * 100);
    if (h.cls !== st){ if (h.cls) h.row.classList.remove("s-" + h.cls); h.row.classList.add("s-" + st); h.cls = st; }
  }
  // HUD の板と画面の縁
  setClass(hudEl.hudTL, "r1", risk === 1);
  setClass(hudEl.hudTL, "r2", risk === 2);
  setClass(hudEl.riskEdge, "r1", risk === 1);
  setClass(hudEl.riskEdge, "r2", risk === 2);
}
