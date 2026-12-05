"use strict";
/* =========================================================
   game/cannon.js - 星核砲と、次の星への旅立ち (ユーザーの指示: 星核を持ち帰るたびに砲が組み上がる・完成すると大水晶を撃ち抜く・基地ごと次の星へ)

   - 星核砲は宇宙基地の真上 (CANNON_DY) に浮かぶ砲台。宇宙基地そのものには手を加えない。数字は data/station.js の CANNON_*
   - 組み上げ (cannonBuild) は宇宙基地で、星核で 1 段ずつ (右パネルの「基地」の枠)。段ごとに砲台の部品が増える (svg/cannon.js の base/cannon)
   - 完成すると、自機が宇宙基地に入港している間、共鳴が CANNON_CHARGE あれば CANNON_CD 秒ためて撃つ (cannonFire):
     大水晶に CANNON_DMG − 装甲 を 1 回。共鳴を CANNON_CHARGE 使い、その fragYield() 倍のフラグメントがはじけ出る (共鳴 1 でフラグメント fragYield() は武器と同じ)
   - 大水晶が砕けると (game/crystal.js の crystalBreak → cannonCrystalBroke)、少しあとに旅立ちの画面 (ui/travel.js) を出す。
     「次の星へ」で starTravel: 星の番号を進め、惑星・大水晶・星核砲・落とし物・残骸を新しくして、読み込み直す。
     レベル・装備・倉庫・フラグメント・サブ機・増設基地の段・化石の図鑑はそのまま。積み荷と格納庫・輸送便の中身は倉庫へ入れてから出る
   - 描画は render/cannon.js (砲台・ためている光・撃った光線)
   ========================================================= */

const cannon = { charge: 0, firedAt: -1e9, shots: 0, travelAt: 0, broke: false };   // charge = ためている割合 (0〜1) / travelAt = 旅立ちの画面を出す時刻 (0 = 出さない)
const cannonLv = () => clamp(Math.floor(state.cannon) || 0, 0, CANNON_COST.length);
const cannonDone = () => cannonLv() >= CANNON_COST.length;
// 次の段の費用 (完成していれば null)
const cannonCost = () => cannonDone() ? null : CANNON_COST[cannonLv()];
const canCannon = () => { const c = cannonCost(); return !!c && hasMats(c); };
function cannonBuild(){
  if (!atBase() || !canCannon()) return false;
  payMats(cannonCost());
  state.cannon = cannonLv() + 1;
  return true;
}
// 砲台の中心と砲口 (ワールド)
const CANNON_X = BASE_X, CANNON_Y = BASE_Y + CANNON_DY, CANNON_MX = CANNON_X, CANNON_MY = CANNON_Y + CANNON_MUZZLE;
// いま撃てるか (完成・大水晶が残っている・自機が宇宙基地に入港している・共鳴が足りる)
const cannonArmed = () => cannonDone() && crystalAlive() && atBase() && fragReady() >= CANNON_CHARGE;

function updateCannon(dt, now){
  if (cannon.travelAt && now >= cannon.travelAt){ cannon.travelAt = 0; setTravel(true); }
  if (!cannonArmed()){ cannon.charge = Math.max(0, cannon.charge - dt * 1.5); return; }
  if (cannon.charge === 0) sfxAt("cannon/charge", CANNON_MX, CANNON_MY, 0.7);
  cannon.charge = Math.min(1, cannon.charge + dt / CANNON_CD);
  if (cannon.charge >= 1) cannonFire(now);
}

// 撃つ: 大水晶に 1 回 (共鳴 CANNON_CHARGE を使い、その fragYield() 倍のフラグメントがはじけ出る)
function cannonFire(now){
  cannon.charge = 0; cannon.firedAt = now; cannon.shots++;
  const x = CRYSTAL_X, y = CRYSTAL_Y - CRYSTAL_RY * 0.6, d = Math.min(state.crystalHp, crystalDmg(CANNON_DMG));
  state.crystalHp -= d;
  state.fragCharge -= CANNON_CHARGE * FRAG_COST;
  crystal.hitAt = now; crystal.fragAt = now; crystal.fragN += CANNON_CHARGE;
  const n = CANNON_CHARGE * fragYield() / 8;   // (120 × 4 ÷ 8 = 60 ずつ。CANNON_CHARGE は 8 の倍数)
  for (let k = 0; k < 8; k++) spawnFragDrop(x, y, CRYSTAL_X, CRYSTAL_Y, n, now, 1.6);
  spawnDmgPopAt(x, y, d, "copper", state.crystalHp <= 0, now);
  crystalFxChip(x, y, 2, now);
  hitPunch(x, y, 1.1);
  sfxAt("cannon/fire", CANNON_MX, CANNON_MY, 1);
  if (state.crystalHp <= 0) crystalBreak(now);
}

// 大水晶が砕けた (game/crystal.js の crystalBreak から): 少しあとに旅立ちの画面
function cannonCrystalBroke(now){ cannon.broke = true; cannon.travelAt = now + 2600; panelDirty = true; }
// 次の星があるか
const starNext = () => STAGE + 1 < STARS.length;

/* 次の星へ旅立つ: 状態を整えて保存し、読み込み直す (惑星は読み込みで新しい星として生まれる: data/planet.js)
   reload = 読み込み直す関数 (点検では差しかえる) */
function starTravel(reload){
  if (!starNext() || crystalAlive()) return false;
  // 持っている物は倉庫へ (積み荷・残骸は新しい星には持っていけない分だけ消える。サブ機の積み荷・増設基地の格納庫と輸送便は倉庫へ)
  const put = o => { for (const m in o) if (o[m] > 0) state.mats[m] = (state.mats[m] || 0) + o[m]; };
  put(state.cargo); state.cargo = {}; state.cargoXp = 0;
  for (const S of state.subs){ put(S.cargo || {}); S.cargo = {}; S.x = S.y = NaN; S.hp = NaN; }
  for (const O of state.out){ if (!O) continue; put(O.silo || {}); put(O.fly || {}); O.silo = {}; O.fly = null; O.p = 0; O.t = 0; }
  // 遺跡のゴーレムが抱えている素材と運んでいるブロックも倉庫へ (ゴーレムは新しい星の宇宙基地の上から)
  const Gm = state.golem;
  put(Gm.bag); if (Gm.blk) put({ [Gm.blk]: 1 });
  Gm.bag = {}; Gm.blk = ""; Gm.x = Gm.y = NaN;
  state.wreckX = state.wreckY = NaN; state.wreckXp = 0; state.wreckMats = {};
  state.drops = "";
  state.px = state.py = NaN; state.angle = Math.PI / 2; state.hp = NaN;
  state.crystalHp = NaN; state.cannon = 0;
  state.stage = STAGE + 1;
  state.maxDepth = 0;
  dropsClear();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); localStorage.removeItem(PLANET_KEY); } catch (e) {}
  saveBlocked = true;   // (読み込み直すまでに、前の星の惑星を書き戻さない)
  (reload || (() => location.reload()))();
  return true;
}
