"use strict";
/* =========================================================
   ui/equip-auto.js - 装備画面の まとめての付け替え (ユーザーの指示): 見出しの [おすすめ] [全部外す] [戻す]

   - 全部外す: 自機・サブ機・オプションの全部の装備を外し、宝石も全部 (装備と機体のソケット) 外す
   - おすすめ: 全部の機体に、いちばん火力の出る装備と宝石の組み合わせを付ける
       装備 = 持っている装備を種類ごとに掘る力 (毎秒の威力) の強い順に、受け口ごとに 自機 → サブ機 → オプション の順で配る
              (ボットの受け口 3 つも 1 つ目を全部の機体へ配ってから 2 つ目へ = どの機体もなるべく何か持つ。火力の無い装備 (フラワーボット) は残った受け口へ)
       宝石 = 持っている宝石を火力の見積もり (gemPowerEst) の高い順に、開いているソケットのうち、その部位でいちばん強い装備から挿す
              (宝石の威力は挿した装備の威力 × % なので、強い装備ほど得。機体の宝石は火力の高い順に船体へ)
   - 戻す: 直前のまとめての付け替えの前に戻す (ほかの付け替えをしたら・画面を閉じたら消える)
   PC: [おすすめ] に乗せると、見ている機体の付けたときの姿と掘る力の差を映す (倉庫の装備に乗せたときと同じ)
   どれも付け替えと同じく、宇宙基地の外でもできる。作り直すのは開いたとき・操作したときだけ (renderEquipModal から)
   ========================================================= */

let eqmUndo = null;   // まとめての付け替えの前の様子 { eq: 機体ごとの装備の写し, socket: 宝石のソケットの写し } (無ければ null)
const eaEl = { best: $("eqmBest"), clear: $("eqmClear"), undo: $("eqmUndo") };

// 宝石の火力のおよその値 (挿した装備の威力の何 % を 1 秒に出すか。おすすめの順位にだけ使う。★ の数字は gemApply が g に書いてある)
function gemPowerEst(g){
  const pct = g.part === "hull" && g.dpct !== undefined ? g.dpct : g.pct || 0;
  let v = pct * (g.hz || (g.cd ? 1 / g.cd : 1)) * (g.n || 1) * Math.min(g.pierce || 1, 3);
  if (g.odds) v *= g.odds / 100;          // 当たったときに出る見込み
  if (g.volt) v *= g.volt / (g.each || 1);
  if (g.count) v += g.count * 100;        // まくボムが増える (ボム 1 つ分)
  if (g.add) v += g.add * 40;             // 全部の武器の威力に足す (固定値)
  return v;
}

// 機体ごとの装備の写し (全部空き)
const eaBlank = () => { const o = {}; for (const s of SLOT_KEYS) o[s] = ""; return o; };
// いまの様子の写し (戻す用)
function eaSnap(){
  const socket = {};
  for (const o in state.socket) if (Array.isArray(state.socket[o])) socket[o] = state.socket[o].slice();
  const sword = {};
  for (const w of SWORD_WHO) if (swordCount(w)) sword[w] = swordRow(w).slice();
  return { eq: shipEquipMaps().map(m => Object.assign(eaBlank(), m)), socket, sword };
}
// 全部外したときの様子
const eaPlanClear = () => ({ eq: shipEquipMaps().map(eaBlank), socket: {}, sword: {} });
// おすすめの様子 (付けはしない。機体の並びは shipEquipMaps と同じ = 自機・サブ機・オプション)
function eaPlanBest(){
  const maps = shipEquipMaps(), eq = maps.map(eaBlank), pool = {};
  const dps = k => weaponDps(EQUIPS[k]);
  for (const t of SLOT_TYPES) pool[t] = Object.keys(EQUIPS).filter(k => state.owned[k] && EQUIPS[k].slot === t).sort((a, b) => dps(b) - dps(a));
  for (const s of SLOT_KEYS) for (const m of eq){ const k = pool[slotType(s)].shift(); if (k) m[s] = k; }
  // 宝石: 挿せる所 (開いているソケットのある装備。強い順) → 機体
  const owners = [];
  for (const m of eq) for (const s of SLOT_KEYS){ const k = m[s]; if (k && gemSlots(k) > 0) owners.push(k); }
  owners.sort((a, b) => dps(b) - dps(a));
  if (gemSlots(GEM_HULL) > 0) owners.push(GEM_HULL);
  const copies = [];
  for (const k of gemOwnedKeys()) for (let n = gemHave(k); n > 0; n--) copies.push(k);
  copies.sort((a, b) => gemPowerEst(GEMS[b]) - gemPowerEst(GEMS[a]));
  const socket = {};
  for (const k of copies) for (const o of owners){
    const a = socket[o] || (socket[o] = []);
    if (gemFits(k, o) && a.length < gemSlots(o) && !a.includes(k)){ a.push(k); break; }
  }
  // 秘宝 (ui/sword.js): 強い順に、枠ごとに 自機 → サブ機 → オプション へ 1 つずつ (同じ秘宝は持っている数まで・1 つの機体に同じ秘宝は 1 つまで)
  const sword = {}, blades = [], fleet = eqmFleetList();
  for (const k of swordOwnedKeys()) for (let n = swordHave(k); n > 0; n--) blades.push(k);
  const swPow = k => swordPow(SWORDS[k]);
  blades.sort((a, b) => swPow(b) - swPow(a));
  for (let j = 0; j < SW_SLOTS; j++) for (const who of fleet){
    const row = sword[who] || (sword[who] = ["", "", ""]), q = blades.findIndex(k => !row.includes(k));
    if (q >= 0){ row[j] = blades[q]; blades.splice(q, 1); }
  }
  for (const w in sword) if (!sword[w].some(Boolean)) delete sword[w];
  return { eq, socket, sword };
}
// 様子を付ける (宝石は全部外してから挿し直し、作り置きの表を 1 回だけ作り直す)
function eaApply(plan){
  shipEquipMaps().forEach((m, i) => { for (const s of SLOT_KEYS) m[s] = plan.eq[i] ? plan.eq[i][s] || "" : ""; });
  for (const o in state.socket) state.socket[o] = ["", "", ""];
  for (const o in plan.socket){ const a = gemSocket(o); plan.socket[o].forEach((k, n) => { if (n < GEM_SOCKETS) a[n] = k; }); }
  gemApply();
  state.swordOn = {};
  for (const w in plan.sword || {}) state.swordOn[w] = plan.sword[w].slice();
  swordApply();
}
// 様子がいまと同じか (宝石はソケットの並びによらず、挿してある組で見る)
function eaSame(plan){
  const maps = shipEquipMaps();
  for (let i = 0; i < maps.length; i++) for (const s of SLOT_KEYS) if ((maps[i][s] || "") !== ((plan.eq[i] || {})[s] || "")) return false;
  const key = a => (a || []).filter(Boolean).sort().join(",");
  for (const o in state.socket) if (key(state.socket[o]) !== key(plan.socket[o])) return false;
  for (const o in plan.socket) if (key(state.socket[o]) !== key(plan.socket[o])) return false;
  const sw = plan.sword || {};
  for (const w of SWORD_WHO) for (let j = 0; j < SW_SLOTS; j++) if (swordOf(w, j) !== ((sw[w] || [])[j] || "")) return false;
  return true;
}
// 全部の機体の掘る力の合計
const eaPower = eqs => eqs.reduce((p, m) => p + digPower(m), 0);
// 見ている機体の並びの番号 (eqmFleetList と shipEquipMaps は同じ並び)
const eaWhoI = () => Math.max(0, eqmFleetList().indexOf(eqmWho));

/* ---------- ボタン (renderEquipModal が作り直すたびに) ---------- */
function eqmRenderAuto(){
  const best = eaPlanBest(), up = eaPower(best.eq) - eaPower(shipEquipMaps());
  eaEl.best.disabled = eaSame(best);
  setHTML(eaEl.best, `${uiIcon("level", "ea-svg")}<b>おすすめ</b>${up > 0 ? `<em>▲${fmt(up)}</em>` : ""}`);
  eaEl.clear.disabled = eaSame(eaPlanClear());
  setHidden(eaEl.undo, !eqmUndo);
}
// plan を付ける (できたら戻せるように前の様子を取っておく)
function eaDo(plan, sound){
  if (eqmDrag || eaSame(plan)){ sfx("ui/deny"); return false; }
  const snap = eaSnap();
  return eqmCommit(() => { eaApply(plan); eqmUndo = snap; return true; }, sound);
}
eaEl.best.addEventListener("click", () => eaDo(eaPlanBest(), SND_ATTACH.nose));
eaEl.clear.addEventListener("click", () => eaDo(eaPlanClear(), "eq/detach"));
eaEl.undo.addEventListener("click", () => {
  const snap = eqmUndo;
  if (!snap || eqmDrag) return;
  eqmCommit(() => { eaApply(snap); return true; }, "eq/cancel");   // (eqmCommit が eqmUndo を消す)
});
// PC: [おすすめ] に乗せると、見ている機体の付けたときの姿と掘る力の差を映す
eaEl.best.addEventListener("pointerenter", e => {
  if (eqmDrag || e.pointerType === "touch" || eaEl.best.disabled) return;
  eqmPreview = eaPlanBest().eq[eaWhoI()] || null;
  eqmRenderStage();
});
eaEl.best.addEventListener("pointerleave", () => { if (eqmDrag || !eqmPreview) return; eqmPreview = null; eqmRenderStage(); });
$("eqmClearIco").innerHTML = uiIcon("dump", "ea-svg");
$("eqmUndoIco").innerHTML = uiIcon("return", "ea-svg");
