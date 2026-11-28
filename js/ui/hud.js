"use strict";
/* =========================================================
   ui/hud.js - ゲーム画面の HUD (左上) と、危ないときの画面の縁の光
   上から:
     見出し        機体の名前と、持っているフラグメント (state.frag。拾うと数がはねる)
     Lv と経験値   3 つのゲージ (経験値・耐久・積み荷) は同じ形。Lv はアイコンの六角形の中。
                   積み荷の経験値 (帰れば入る分) は斜線で続けて描く
     耐久          大きいゲージ。帰りに要る耐久の見積もり (returnCost) の所に線。
                   そろそろ帰る頃は黄色、危ないときは赤く脈打つ、尽きたら赤く点滅 (game/cargo.js の riskLevel)
     積み荷        個数 / 積載量 のゲージと、多く積んでいる素材のアイコン (拾わない素材があれば ⊘ と数)。満杯は金色。押すと積み荷の画面
     警告の帯      危ない間だけ「耐久切れで 積み荷 −N」(落とす数)。満杯なら「積み荷が満杯」
     サブ機        持っている分だけ (4 機まで・2 列): 番号・様子 (採掘・帰還・修復…) と、耐久 (緑) と積み荷 (金) の細いゲージ。
                   押すとそのサブ機の装備 (game/sub.js)
   画面の縁 (#riskEdge): そろそろ帰る頃は黄色く、危ないときは赤く脈打つ
   書き換えは 0.2 秒ごと (game/loop.js の hudT)。同じ値なら DOM に触らない
   ========================================================= */

const hudEl = {};
["hudTL", "hudFrag", "fragNum", "lvNum", "xpFill", "xpPend", "xpText", "xpMax", "xpPendText", "hpBar", "hpFill", "hpText", "hpMax", "hpLine",
 "cargoBar", "cargoFill", "cargoText", "cargoMax", "cargoMats", "hudRisk", "riskText", "riskEdge", "subRows"].forEach(id => { hudEl[id] = $(id); });
// サブ機の行 (4 つ。持っている分だけ出す)
const hudSubs = Array.from({ length: SUB_MAX }, (_, k) => ({ row: $("subRow" + k), st: $("subRowSt" + k), hp: $("subRowHp" + k), cg: $("subRowCg" + k), cls: "" }));
$("fragIco").innerHTML = uiIcon("frag", "hf-svg");
$("hpIco").innerHTML = uiIcon("energy", "g-svg");
$("cargoIco").innerHTML = uiIcon("cargo", "g-svg");
$("riskIco").innerHTML = uiIcon("warn", "hr-svg");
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
  // 耐久 (帰りに要る分の線)
  const max = shipMaxHp(), risk = riskLevel(), out = !base.docked && !rescue.on;
  setWidth(hudEl.hpFill, state.hp / max * 100);
  setText(hudEl.hpText, fmt(state.hp));
  setText(hudEl.hpMax, "/" + fmt(max));
  setHidden(hudEl.hpLine, !out);
  if (out) setLeft(hudEl.hpLine, returnCost() / max * 100);
  setClass(hudEl.hpBar, "low", risk === 1);
  setClass(hudEl.hpBar, "crit", risk === 2 && state.hp > 0);
  setClass(hudEl.hpBar, "empty", state.hp <= 0);
  setClass(hudEl.hpBar, "charge", base.charging);
  // 積み荷
  const cap = cargoCap(), n = cargo.n, full = n >= cap;
  setWidth(hudEl.cargoFill, n / cap * 100);
  setText(hudEl.cargoText, fmt(n));
  setText(hudEl.cargoMax, "/" + fmt(cap));
  cargoTop3();
  const sk = skipCount();   // 拾わない素材の数 (積み荷の画面: ui/cargo-modal.js)
  setHTML(hudEl.cargoMats, (hudTop1 ? matIcon(hudTop1, "g-mat") : "") + (hudTop2 ? matIcon(hudTop2, "g-mat") : "") + (hudTop3 ? matIcon(hudTop3, "g-mat") : "")
    + (sk ? `<span class="g-skip">${uiIcon("skip", "g-ssvg")}<b>${sk}</b></span>` : ""));
  setClass(hudEl.cargoBar, "full", full);
  setClass(hudEl.cargoBar, "risk", risk >= 1 && n > 0);
  // 警告の帯: 危ない間は落とす数、満杯なら満杯
  const warnDrop = risk >= 1 && n > 0;
  setHidden(hudEl.hudRisk, !warnDrop && !full);
  if (warnDrop) setText(hudEl.riskText, `耐久切れで 積み荷 −${fmt(dropCount())}`);
  else if (full) setText(hudEl.riskText, "積み荷が満杯");
  setClass(hudEl.hudRisk, "full", !warnDrop && full);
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
