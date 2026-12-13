"use strict";
/* =========================================================
   game/cargo.js - 積み荷・帰還の集計・救難 (耐久切れ)・残骸・危なさ

   - 壊したブロックの素材は飛び散り (game/drops.js)、拾うと素材と経験値が「積み荷」(state.cargo / state.cargoXp) に入る
     積み荷が積載量 (cargoCap。data/ship.js) に達すると、それ以上は拾えない (素材も経験値も入らない)
     積み荷の画面 (ui/cargo-modal.js) で、素材を捨てる (dumpMat) / 拾わない素材を決める (state.skip) ことができる
   - 宇宙基地に入港すると「帰還の集計」(bankCargo): 積み荷が倉庫 (state.mats) へ移る (持ち帰った数だけ大水晶の共鳴も溜まる: game/crystal.js) (素材が倉庫の区画へ吸い込まれ、アイコンの山が積み上がる: render/base.js)。
     経験値は集計の演出に合わせて BANK_XP_SEC 秒かけて入る (レベルアップもそこで起きる)。画面は ui/bank.js
   - 基地の外で耐久が尽きると「救難」(startRescue): 積み荷の DROP_PCT% (端数は落とす側)
     をその場に落とし、RESCUE_SEC 秒後に宇宙基地へ引き戻される。
     落とした積み荷は「残骸」になって残り、触れると積載量の分だけ拾える。残骸は1つだけ: また落とすと前の残骸は消える
   - 危なさ (riskLevel): 耐久と、基地へ帰るのに要る耐久の見積もり (returnCost) から 0〜2。HUD・画面の縁・矢印・節目の知らせ (game/trip.js) が見る
   毎フレームの処理では配列もオブジェクトも作らない (積み荷の個数は cargo.n に数えておく)
   ========================================================= */

const RESCUE_SEC = 1.6;    // 救難: 耐久が尽きてから宇宙基地に着くまで (この間は操作できない)
const WRECK_R = 36;        // 残骸を拾える距離 (ワールド単位)
const BANK_XP_SEC = 1.8;   // 帰還の集計: 経験値を入れ切るまでの秒
const DROP_PCT = 50;       // 救難: 積み荷のうち落とす割合 (%)
// 宝石 (封泥晶) の分の倍率 (data/gem.js の gemApply が書き直す。挿していなければ 1)
let gemLossK = 1;
// いま救難で落とす割合 (%)
const dropPct = () => Math.max(0, Math.round(DROP_PCT * gemLossK));

const cargo = { n: 0, fullT: 0 };                                // n = 積み荷の個数 (state.cargo の合計)
const rescue = { on: false, t: 0, at: -1e9, lost: 0, x: 0, y: 0 };   // 救難の途中か・落とした個数
const bank = { xpRate: 0, xpTotal: 0 };                          // 集計で経験値を入れる速さ (1秒あたり)

function cargoRecount(){
  let n = 0;
  for (const k in state.cargo){
    const v = Math.floor(state.cargo[k]) || 0;
    if (v > 0 && MAT_ID[k]) state.cargo[k] = v; else delete state.cargo[k];
    n += v > 0 && MAT_ID[k] ? v : 0;
  }
  cargo.n = n;
  if (!(state.cargoXp > 0)) state.cargoXp = 0;
  state.cargoXp = Math.floor(state.cargoXp);
}
cargoRecount();
const cargoFull = () => cargo.n >= cargoCap();
// 倉庫 + 積み荷 (帰れば使える数。右パネルの「そろった」の印に使う)。フラグメント (FRAG_KEY) は持っている数
const matHave = m => m === FRAG_KEY ? state.frag : (state.mats[m] || 0) + (state.cargo[m] || 0);
const hasMatsSoon = cost => { for (const m in cost) if (matHave(m) < cost[m]) return false; return true; };

// 素材 mat を1つ積む。拾わない素材・満杯なら積めずに false
function cargoAdd(mat){
  if (state.skip[mat.key]) return false;
  if (cargo.n >= cargoCap()){ noteFull(); return false; }
  state.cargo[mat.key] = (state.cargo[mat.key] || 0) + 1;
  state.cargoXp += mat.xp;
  cargo.n++;
  return true;
}
// 拾った素材 mat を n 個まとめて積む (game/drops.js の山)。積めた数を返す (拾わない素材は 0・満杯なら入るだけ)
function cargoAddN(mat, n){
  if (state.skip[mat.key]) return 0;
  const t = Math.min(n, cargoCap() - cargo.n);
  if (t <= 0){ noteFull(); return 0; }
  state.cargo[mat.key] = (state.cargo[mat.key] || 0) + t;
  state.cargoXp += mat.xp * t;
  cargo.n += t;
  return t;
}
/* サブ機・ゴーレム・翼竜が納品した素材 mats (キー → 数) の経験値を自機に入れる (ユーザーの指示: ほかの機体が持ち帰った分も自機の経験値に)。
   数は自機が拾ったときと同じ (素材の xp × 数)。入れた経験値を返す */
function deliverXp(mats, now){
  let xp = 0;
  for (const k in mats){ const n = mats[k], i = MAT_ID[k]; if (n > 0 && i !== undefined) xp += MATS[i].xp * n; }
  xp = Math.floor(xp);
  if (xp > 0) addXp(xp, now);   // game/drill.js
  return xp;
}
function noteFull(){
  if (cargo.fullT > 0) return;
  cargo.fullT = 25;
  sfx("ui/warn");
}

/* ---------- 捨てる・拾わない (積み荷の画面: ui/cargo-modal.js) ----------
   捨てた素材は宇宙へ放り出す (戻らない)。その分の経験値も減る。直前の1回だけ undumpMat で戻せる */
function dumpMat(key){
  const n = state.cargo[key] | 0;
  if (n <= 0) return null;
  const m = MATS[MAT_ID[key]], xp = Math.min(state.cargoXp, n * m.xp);
  delete state.cargo[key];
  state.cargoXp -= xp;
  cargoRecount();
  return { key, n, xp };
}
function undumpMat(u){
  if (!u || cargo.n + u.n > cargoCap()) return false;
  state.cargo[u.key] = (state.cargo[u.key] || 0) + u.n;
  state.cargoXp += u.xp;
  cargoRecount();
  return true;
}
// 拾わない素材の切り替え。拾わないにした素材は、壊しても積み荷に入らない
function toggleSkip(key){
  if (!MAT_ID[key]) return false;
  if (state.skip[key]) delete state.skip[key]; else state.skip[key] = true;
  return !!state.skip[key];
}
const skipCount = () => { let n = 0; for (const k in state.skip) if (state.skip[k]) n++; return n; };

/* ---------- 帰還の集計 (game/base.js の baseDock から) ----------
   積み荷を倉庫へ移し、集計の画面 (ui/bank.js) に渡す中身を返す。何も無ければ null
   経験値は state.cargoXp に残し、入港している間に updateCargo が少しずつ入れる */
function bankCargo(now){
  const items = [];
  let total = 0;
  for (const k in state.cargo){
    const n = state.cargo[k];
    state.mats[k] = (state.mats[k] || 0) + n;
    items.push({ key: k, n });
    total += n;
  }
  state.cargo = {};
  cargo.n = 0;
  cargo.fullT = 0;
  fragChargeAdd(total);   // 持ち帰った素材の分だけ、大水晶の共鳴が溜まる (フラグメント: game/crystal.js)
  bank.xpTotal = state.cargoXp;
  bank.xpRate = state.cargoXp / BANK_XP_SEC;
  if (!items.length && state.cargoXp <= 0) return null;
  items.sort((a, c) => c.n - a.n);
  panelDirty = true;
  whSuck(items, now);   // 素材のアイコンが倉庫の区画へ吸い込まれていく (render/base.js)
  return { items, total, xp: state.cargoXp, now };
}
// 集計の経験値を入れる (入港中だけ)。出撃したら残りを一度に入れる (bankFlush)
function bankXpStep(dt, now){
  if (!(bank.xpRate > 0)) bank.xpRate = Math.max(1, state.cargoXp / BANK_XP_SEC);
  const k = Math.min(state.cargoXp, Math.max(1, Math.ceil(bank.xpRate * dt)));
  state.cargoXp -= k;
  addXp(k, now);
  if (state.cargoXp <= 0) bank.xpRate = 0;
}
function bankFlush(now){
  if (state.cargoXp > 0){ const k = state.cargoXp; state.cargoXp = 0; addXp(k, now); }
  bank.xpRate = 0;
}

/* ---------- 救難 (耐久切れ) ---------- */
function startRescue(now){
  const pct = dropPct();
  let lost = 0, lostXp = 0;
  const mats = {};
  for (const k in state.cargo){
    const n = state.cargo[k], d = Math.min(n, Math.ceil(n * pct / 100));
    if (d <= 0) continue;
    mats[k] = d; lost += d;
    if (n - d > 0) state.cargo[k] = n - d; else delete state.cargo[k];
  }
  if (lost){ lostXp = Math.min(state.cargoXp, Math.ceil(state.cargoXp * pct / 100)); state.cargoXp -= lostXp; }
  cargoRecount();
  // 前の残骸は消え、ここに新しい残骸が残る
  if (lost){ state.wreckX = player.x; state.wreckY = player.y; state.wreckXp = lostXp; state.wreckMats = mats; }
  rescue.on = true; rescue.t = RESCUE_SEC; rescue.at = now; rescue.lost = lost; rescue.x = player.x; rescue.y = player.y;
  player.boosting = false;
  showRescue(lost, pct);   // ui/bank.js
  sfx("ui/warn"); sfx("edge", 1, 0.8, 0, 0.15); sndMusicDuck(2);
  saveState();
}
// 宇宙基地の発着台へ着く (次のフレームで入港 → 修復と集計: game/base.js)
function rescueArrive(){
  const sp = baseSpawn();
  player.x = sp.x; player.y = sp.y; player.angle = sp.angle;
  player.vx = player.vy = 0;
  energy.debt = 0;
  rescue.on = false;
}

/* ---------- 残骸 ---------- */
const hasWreck = () => isFinite(state.wreckX) && isFinite(state.wreckY);
function wreckCount(){ let n = 0; for (const k in state.wreckMats) n += Math.floor(state.wreckMats[k]) || 0; return n; }
function clearWreck(){ state.wreckX = state.wreckY = NaN; state.wreckXp = 0; state.wreckMats = {}; }
// 触れたら、積載量の分だけ拾う (拾いきれなかった分は残る)
function wreckTouch(){
  const dx = player.x - state.wreckX, dy = player.y - state.wreckY;
  if (dx * dx + dy * dy > WRECK_R * WRECK_R) return;
  const all = wreckCount();
  if (all <= 0){ clearWreck(); return; }
  let free = cargoCap() - cargo.n, got = 0;
  if (free <= 0){ noteFull(); return; }
  for (const k in state.wreckMats){
    if (free <= 0) break;
    const n = Math.floor(state.wreckMats[k]) || 0, t = Math.min(n, free);
    if (t <= 0) continue;
    state.cargo[k] = (state.cargo[k] || 0) + t;
    state.wreckMats[k] = n - t;
    free -= t; got += t;
  }
  const xp = got >= all ? state.wreckXp : Math.floor(state.wreckXp * got / all);
  state.cargoXp += xp; state.wreckXp -= xp;
  cargoRecount();
  if (got >= all) clearWreck();
  sfx("discover"); sfx("pickup_rare", 1, 1.25, 0, 0.12);
  panelDirty = true;
}

/* ---------- 危なさ ---------- */
// 基地へ帰るのに要る耐久の見積もり (まっすぐ・ふつうの速さで × 1.5 = 洞窟の曲がりの分 + 2。深いほど早く減る分も)。
// いちばん近い港 (宇宙基地か、建てた増設基地: game/outpost.js の nearestPort) までで見る
function returnCost(){
  if (base.docked) return 0;
  const P = nearestPort(player.x, player.y);
  return Math.ceil(P.d / BASE_SPEED * ENERGY_TIME * 1.5 * energyMulPath(player.x, player.y, P.x, P.y)) + 2;
}
// 0 = 平気 / 1 = そろそろ帰る (耐久 25% か、帰りの 2 倍を切った) / 2 = 危ない (10% か、帰りの 1.25 倍を切った)
function riskLevel(){
  if (base.docked || rescue.on) return 0;
  const max = shipMaxHp(), rc = returnCost(), hp = state.hp;
  if (hp <= Math.max(max * 0.1, rc * 1.25)) return 2;
  if (hp <= Math.max(max * ENERGY_LOW, rc * 2)) return 1;
  return 0;
}
// 耐久が尽きたら落とす個数 (HUD の警告)
function dropCount(){ let n = 0; const p = dropPct(); for (const k in state.cargo) n += Math.min(state.cargo[k], Math.ceil(state.cargo[k] * p / 100)); return n; }

function updateCargo(dt, now){
  cargo.fullT -= dt;
  if (rescue.on){
    rescue.t -= dt;
    if (rescue.t <= 0) rescueArrive();
    return;
  }
  if (!base.docked && state.hp <= 0){
    if (gemWard(now)) return;   // 宝石 (古代晶): 1 回の出撃に 1 度だけ、耐久が尽きても耐える (game/gem.js)
    startRescue(now); return;
  }
  if (hasWreck()) wreckTouch();
  if (!base.docked) return;
  if (cargo.n){ const s = base.port ? outBank(base.port - 1, now) : bankCargo(now); if (s) showBank(s); }   // 入港したまま積んだ分 (基地の近くの残骸) も集計する
  if (state.cargoXp > 0 && !base.port) bankXpStep(dt, now);   // (増設基地では下ろした分の経験値を outBank がすぐ入れる。残りは積み荷の分)
}
