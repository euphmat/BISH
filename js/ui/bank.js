"use strict";
/* =========================================================
   ui/bank.js - 帰還の集計 (入港したとき) と、救難 (耐久切れ) の画面

   帰還の集計 (#bank): 宇宙基地に入港すると、ゲーム画面の下のほう (自機より下) にカードが出る
     - 大水晶の表示板 (削れる数) を隠さない (ユーザーの指示): 入港中の自機は大水晶の板より必ず下にいる = 板は画面の真ん中より上なので、
       カードは画面の下半分に収める (css の .bk-card。合計・経験値を 1 行にまとめて低くする)
     - 積み荷の素材のアイコンが自機から飛んで来て、素材ごとの数が 0 から数え上がる (基地では倉庫の区画へ吸い込まれ、山が積み上がる: render/base.js)
     - 経験値が数え上がり、そのあいだにレベルが上がる (経験値は game/cargo.js が少しずつ入れる)
     - 「次の強化まで」のバー: 今回の積み荷で進んだ強化のうち、いちばん完成に近いもの。そろったら金色
     説明文は出さない。アイコンと数字だけ。数秒で消える (出撃するとすぐ消える)
   救難 (#sos): 耐久が尽きたとき、画面の真ん中に SOS と落とした積み荷の数を出す
   作るのは出すときに1回だけ。毎フレームは数字を書き換えるだけ (updateBankUI。出ていない間は何もしない)
   ========================================================= */

const BANK_HOLD = 3.2;   // 数え終わってから消えるまでの秒
const bankUi = { on: false, t0: 0, chips: [], total: 0, totalEl: null, xpEl: null, lvEl: null, nextEl: null, pctEl: null,
                 b0: 0, b1: 0, tChips: 0, tEnd: 0, out: false, sosUntil: 0, sosOn: false, now: 0 };   // now = 最後のフレームの時刻

// 素材がどれだけそろったか (0〜1)。have(m) = 持っている数
function costRatio(cost, have){
  let a = 0, b = 0;
  for (const m in cost){ a += Math.min(have(m), cost[m]); b += cost[m]; }
  return b ? a / b : 1;
}

function showBank(sum){
  const box = $("bank");
  if (!box) return;
  const added = {};
  for (const it of sum.items) added[it.key] = it.n;
  // 次の強化まで: 今回の積み荷で進んだもののうち、いちばん完成に近いもの
  const before = m => (state.mats[m] || 0) - (added[m] || 0), after = m => state.mats[m] || 0;
  let next = null;
  for (const t of upgradeTargets()){
    const r0 = costRatio(t.cost, before), r1 = costRatio(t.cost, after);
    if (r1 > r0 && (!next || r1 > next.r1)) next = Object.assign(t, { r0, r1 });
  }
  const show = sum.items.slice(0, 8), rest = sum.items.slice(8).reduce((a, it) => a + it.n, 0);
  const step = Math.min(0.14, 1.1 / Math.max(1, show.length));
  box.innerHTML = `<div class="bk-card plate">
    <div class="bk-top"><div class="bk-head">${uiIcon("cargo", "bk-hsvg")}<b class="bk-total" id="bkTotal">+0</b></div>
      ${sum.xp > 0 ? `<div class="bk-xp">${uiIcon("level", "bk-xsvg")}<b id="bkXp">+0</b><span class="bk-lv">LV<b id="bkLv">${state.lv}</b></span></div>` : ""}
    </div>
    ${show.length ? `<div class="bk-mats">${show.map((it, i) => `<div class="bk-chip" style="--mc:${MATS[MAT_ID[it.key]].color};--d:${(0.15 + i * step).toFixed(2)}s">
      ${matIcon(it.key, "bk-mat")}<b id="bkc${i}">+0</b></div>`).join("")}${rest ? `<div class="bk-chip more" style="--d:${(0.15 + show.length * step).toFixed(2)}s"><b>+${fmt(rest)}</b></div>` : ""}</div>` : ""}
    ${next ? `<div class="bk-next${next.r1 >= 1 ? " ready" : ""}"><span class="bk-nico">${next.icon}</span><span class="bk-nname">${next.name}</span>
      <span class="bk-bar"><i class="bk-b0" style="width:${(next.r0 * 100).toFixed(1)}%"></i><i class="bk-b1" id="bkNext" style="width:${(next.r0 * 100).toFixed(1)}%"></i></span>
      <b id="bkPct">${Math.floor(next.r0 * 100)}%</b></div>` : ""}
  </div>`;
  box.hidden = false;
  box.classList.remove("out");
  box.classList.add("show");
  const U = bankUi;
  U.on = true; U.out = false; U.t0 = sum.now;
  U.chips = show.map((it, i) => ({ el: $("bkc" + i), v: it.n, d: 0.15 + i * step, shown: -1 }));
  U.total = sum.total; U.totalEl = $("bkTotal"); U.totalShown = -1;
  U.xpEl = $("bkXp"); U.lvEl = $("bkLv"); U.xpShown = -1;
  U.nextEl = $("bkNext"); U.pctEl = $("bkPct"); U.b0 = next ? next.r0 : 0; U.b1 = next ? next.r1 : 0; U.pctShown = -1; U.ready = !!next && next.r1 >= 1;
  U.tChips = 0.15 + show.length * step + 0.45;
  U.tEnd = Math.max(U.tChips + 0.9, BANK_XP_SEC + 0.4) + BANK_HOLD;
  // 素材を受け取る音 (少しずつ高く)
  show.forEach((it, i) => sfx(i % 3 === 2 ? "pickup_rare" : "pickup", 0.9, dspSemi(pentaSemi(i)), 0, 0.2 + i * step));
  if (U.ready) sfx("charged", 0.8, 1, 0, U.tChips + 0.5);
  requestAnimationFrame(bankFlies);
}
// 素材のアイコンが自機 (画面の真ん中) からカードの各素材へ飛んで来る
function bankFlies(){
  const box = $("bank"), main = $("main");
  if (!box || !main || !bankUi.on) return;
  const mr = main.getBoundingClientRect(), cx = mr.width / 2, cy = mr.height / 2;
  box.querySelectorAll(".bk-chip:not(.more)").forEach((chip, i) => {
    const r = chip.getBoundingClientRect(), icon = chip.querySelector(".bk-mat");
    if (!icon || !r.width) return;
    const f = document.createElement("div");
    f.className = "bk-fly";
    f.innerHTML = icon.outerHTML;
    const x1 = r.left - mr.left + 4, y1 = r.top - mr.top + r.height / 2 - 11;
    f.style.cssText = `--x0:${(cx - x1).toFixed(0)}px;--y0:${(cy - y1).toFixed(0)}px;left:${x1.toFixed(0)}px;top:${y1.toFixed(0)}px;animation-delay:${Math.max(0, bankUi.chips[i] ? bankUi.chips[i].d - 0.35 : 0).toFixed(2)}s`;
    box.appendChild(f);
  });
}
function bankLeave(){
  if (!bankUi.on) return;
  bankUi.tEnd = Math.min(bankUi.tEnd, (bankUi.now - bankUi.t0) / 1000);
}

// 救難: 画面の真ん中に SOS と、落とした積み荷の数
function showRescue(lost, pct){
  const el = $("sos");
  if (!el) return;
  el.innerHTML = `<div class="sos-card">
    <div class="sos-ring">${uiIcon("beacon", "sos-svg")}</div>
    <div class="sos-main"><b>SOS</b><span>耐久切れ</span></div>
    ${lost ? `<div class="sos-lost">${uiIcon("cargo", "sos-csvg")}<b>−${fmt(lost)}</b><small>${pct}%</small></div>` : ""}
  </div>`;
  el.hidden = false;
  el.classList.add("show");
  bankUi.sosOn = true;
  bankUi.sosUntil = bankUi.now + 2600;
  document.body.classList.add("rescuing");
}

// 毎フレーム (game/loop.js)。出ていない間は何もしない
const easeOut = p => 1 - (1 - p) * (1 - p);
function updateBankUI(now){
  const U = bankUi;
  U.now = now;
  if (U.sosOn && now > U.sosUntil){
    U.sosOn = false;
    const el = $("sos"); el.classList.remove("show"); el.hidden = true;
    document.body.classList.remove("rescuing");
  }
  if (!U.on) return;
  const t = (now - U.t0) / 1000;
  for (let i = 0; i < U.chips.length; i++){
    const c = U.chips[i], v = Math.round(c.v * easeOut(clamp((t - c.d) / 0.45, 0, 1)));
    if (v !== c.shown){ c.shown = v; setText(c.el, "+" + fmt(v)); }
  }
  const tot = Math.round(U.total * easeOut(clamp(t / U.tChips, 0, 1)));
  if (tot !== U.totalShown){ U.totalShown = tot; setText(U.totalEl, "+" + fmt(tot)); }
  if (U.xpEl){
    const xp = bank.xpTotal - state.cargoXp;
    if (xp !== U.xpShown){ U.xpShown = xp; setText(U.xpEl, "+" + fmt(xp)); setText(U.lvEl, String(state.lv)); }
  }
  if (U.nextEl && t > U.tChips){
    setWidth(U.nextEl, U.b1 * 100);
    const p = Math.floor((U.b0 + (U.b1 - U.b0) * easeOut(clamp((t - U.tChips) / 0.8, 0, 1))) * 100);
    if (p !== U.pctShown){ U.pctShown = p; setText(U.pctEl, p >= 100 ? "OK" : p + "%"); }
  }
  if (!U.out && t > U.tEnd){ U.out = true; $("bank").classList.add("out"); }
  if (U.out && t > U.tEnd + 0.5){ U.on = false; const box = $("bank"); box.classList.remove("show"); box.classList.remove("out"); box.hidden = true; box.innerHTML = ""; }
}
