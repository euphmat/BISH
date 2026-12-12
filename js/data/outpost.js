"use strict";
/* =========================================================
   data/outpost.js - 増設基地の数字 (段ごとの格納庫・輸送便・修復・建てる費用)

   ユーザーの指示: 上の宇宙基地には手を加えず、惑星の左 (西)・右 (東)・下 (南) に基地を増やせる。石と鉄で建てて強化する。
   基地ごとに **格納庫 (サイロ) の上限** があり、強化すると増える (基地を増やす・育てる目的)。
     - 入港すると積み荷を格納庫へ下ろす (上限まで。あふれた分は積み荷に残る)。経験値はその分だけ入る
     - 格納庫の素材は **輸送便** が宇宙基地の倉庫へ少しずつ運ぶ (1 便 outLoad。放っておいても届く)。届くと大水晶の共鳴も溜まる
     - 入港している間は修復できる (宇宙基地の修復の outRep %)。制作・強化は宇宙基地でだけ (atBase は宇宙基地だけ)
   場所と大きさは data/planet.js の OUT_ANGS / OUT_R と svg/outpost.js。動きは game/outpost.js、絵は render/outpost.js
   建てる・強化するのは宇宙基地で、右パネルの「基地」の枠から (ui/panel.js)。Lv 0 = まだ建てていない
   ========================================================= */

const OUT_NAMES = ["西の基地", "東の基地", "南の基地"];
const OUT_CAP = [300, 450, 650, 900, 1200, 1550, 1950, 2400, 2900, 3500];   // 格納庫の上限 (段ごと)
const OUT_LOAD = [15, 20, 26, 33, 41, 50, 60, 72, 85, 100];                  // 輸送便 1 便で運ぶ数
const OUT_REP = [40, 47, 54, 61, 68, 75, 82, 88, 94, 100];                   // 修復の速さ (宇宙基地の何 %)
const OUT_FLY_SPEED = 900;   // 輸送便の速さ (ワールド単位 / 秒)
const OUT_WAIT = 4;          // 格納庫に素材が入ってから輸送便が出るまでの秒
// 費用: OUT_COST[lv] = Lv lv → lv + 1 (Lv 0 → 1 = 建てる)。石と鉄の 2 つ (石は浅い層に多く、鉄は粘土の中と岩の露頭に少し。深い層の装備を足したとき最後の段を 石 420 → 370・鉄 34 → 32)
const OUT_COST = [{ stone: 145, iron: 14 }].concat(rampCost(OUT_CAP.length - 1, { stone: [112, 370], iron: [11, 32] }));

// セーブの形を整える (state.out = 基地ごとの { lv, silo: 格納庫の素材, fly: 飛んでいる輸送便の素材 | null, p: 輸送便の進み 0〜1, t: 出るまでの秒 })
const cleanMats = o => { const r = {}; if (isPlainObj(o)) for (const k in o){ const n = Math.floor(o[k]); if (MAT_ID[k] && n > 0) r[k] = n; } return r; };
(() => {
  const L = Array.isArray(state.out) ? state.out : [];
  state.out = OUT_NAMES.map((_, k) => {
    const o = isPlainObj(L[k]) ? L[k] : {}, fly = cleanMats(o.fly);
    return { lv: clamp(Math.floor(o.lv) || 0, 0, OUT_CAP.length), silo: cleanMats(o.silo), fly: Object.keys(fly).length ? fly : null,
      p: clamp(+o.p || 0, 0, 1), t: clamp(+o.t || 0, 0, OUT_WAIT) };
  });
})();

const outLv = k => state.out[k].lv;
const outBuilt = k => state.out[k].lv > 0;
const outCap = (k, lv) => { const l = lv === undefined ? outLv(k) : lv; return l ? OUT_CAP[l - 1] : 0; };
const outLoad = k => outLv(k) ? OUT_LOAD[outLv(k) - 1] : 0;
const outRep = k => outLv(k) ? OUT_REP[outLv(k) - 1] : 0;
const outCost = k => outLv(k) < OUT_CAP.length ? OUT_COST[outLv(k)] : null;
const siloCount = k => { let n = 0; const s = state.out[k].silo; for (const m in s) n += s[m]; return n; };
const canOutUp = k => { const c = outCost(k); return !!c && hasMats(c); };
// 建てる・強化する (宇宙基地でだけ)
function outUpgrade(k){
  if (!atBase() || !canOutUp(k)) return false;
  payMats(outCost(k));
  state.out[k].lv++;
  return true;
}
