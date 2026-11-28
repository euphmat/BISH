"use strict";
/* =========================================================
   game/crystal.js - 司令塔の大水晶 (宇宙基地の上の段、司令塔のドームにはまった巨大な水晶)

   - 星核よりもとてつもなく硬い (CRYSTAL_HP・CRYSTAL_AR。data/station.js)。いまの武器では 1 回に 1 しか入らない
   - 武器 (ドリル・ブレード) は cutCircle (game/drill.js) を通して、ブロックと同じように当たる。ダメージは整数
     (crystalDmg = max(1, 威力 − 装甲))。与ダメージの数字も出る (render/dmg-pop.js)
   - 大水晶は基地の壁の内側にあるので、削っている間も入港中 = 耐久は減らない (修復を待つ間に削れる)
   - 残りの HP は state.crystalHp にずっと覚えておく (セーブされる)。削った割合でひびが増える (CRYSTAL_CRACKS)
   - 自機はぶつかる (game/base.js の resolveBaseWalls)。壊れたら通り抜けられる
   - 当てるとフラグメント (専用の通貨) が出る。ただし削り放題にならないよう「共鳴」を通す (data/station.js の FRAG_*):
     共鳴は積み荷を宇宙基地に持ち帰ったときだけ溜まり (fragCharge)、当てた 1 回ごとに FRAG_COST 使って 1 つ出る。
     威力によらず 1 回で 1 つ (強い武器でも一気に増えない)。
     共鳴が足りなければ削れない (ダメージも入らない・数字も出ない。ユーザーの指示)。削れたのは共鳴を使った回数だけ
   - 出たフラグメントは素材と同じように飛び散り (game/drops.js の spawnFragDrop)、拾うと state.frag に入る (積み荷ではない)
   - 共鳴は、武器が大水晶に触れている間だけ、大水晶の下に出す (render/base.js の drawCrystalUi。右パネルには出さない)
   - 展望 (まだ作らない): 星核の武器で大水晶を壊すと、次のステージへ進める。壊れたときは crystalBreak が呼ばれる
   描画は render/base.js の drawCrystal (絵は svg/base.js の base/crystal・base/crystal_crack・base/crystal_broken)
   ========================================================= */

const crystal = {
  hitAt: -1e9,     // 最後に削れた時刻 (光る・揺れる)
  touchAt: -1e9,   // 最後に武器が触れた時刻 (削れなくても。残りの HP と共鳴を出す)
  denyAt: -1e9,    // 最後に「共鳴が足りず削れなかった」時刻 (共鳴のゲージが赤く光る)
  denied: 0,       // 共鳴が足りず削れなかった回数 (点検用)
  brokeAt: -1e9,   // 壊れた時刻 (演出)
  total: 0,        // 当てた回数 (点検用)
  fragAt: -1e9,    // 最後にフラグメントが出た時刻 (共鳴のゲージが光る・音)
  fragN: 0,        // 出たフラグメントの数 (飛び散った数。点検用)
};
// 帰還の集計で、持ち帰った素材 n 個の分だけ共鳴を溜める (上限まで。game/cargo.js の bankCargo・game/sub.js)
function fragChargeAdd(n){ state.fragCharge = Math.min(FRAG_CHARGE_MAX, (state.fragCharge | 0) + Math.max(0, n | 0)); }
// いまの共鳴で出せるフラグメントの数
const fragReady = () => Math.floor(state.fragCharge / FRAG_COST);
const crystalAlive = () => state.crystalHp > 0;
// ひびの段 (0 = 無傷 〜 CRYSTAL_CRACKS.length)
function crystalStage(){
  const p = 1 - state.crystalHp / CRYSTAL_HP;
  let k = 0;
  while (k < CRYSTAL_CRACKS.length && p >= CRYSTAL_CRACKS[k]) k++;
  return k;
}
// 円 (x, y, r) が大水晶の楕円に触れているか (楕円を r だけふくらませて見る)
function crystalTouch(x, y, r){
  if (state.crystalHp <= 0) return false;
  const dx = x - CRYSTAL_X, dy = y - CRYSTAL_Y, a = CRYSTAL_RX + r, b = CRYSTAL_RY + r;
  if (dx > a || dx < -a || dy > b || dy < -b) return false;
  return dx * dx / (a * a) + dy * dy / (b * b) <= 1;
}

/* 武器の円 (x, y) が触れた (cutCircle から)。威力 dmg を n 回当てる (共鳴が足りる回数だけ)。o に接点を書く (火花・削る音)。e = 当てた装備 */
function crystalHit(x, y, n, dmg, now, o, e){
  const dx = x - CRYSTAL_X, dy = y - CRYSTAL_Y, k = Math.sqrt(dx * dx / (CRYSTAL_RX * CRYSTAL_RX) + dy * dy / (CRYSTAL_RY * CRYSTAL_RY));
  // 接点: 円の中心から楕円の中心へ向かう線と、楕円の縁が交わる所
  o.contactX = k > 1 ? CRYSTAL_X + dx / k : x; o.contactY = k > 1 ? CRYSTAL_Y + dy / k : y;
  o.contactMat = MAT_ID.crystal; o.contactI = -1;
  crystal.touchAt = now;
  if (n <= 0) return;
  // 削れるのは共鳴が足りる回数だけ (当てた 1 回につき共鳴 FRAG_COST で、フラグメントが 1 つ出る)
  const f = Math.min(n, fragReady());
  if (f <= 0){ crystal.denyAt = now; crystal.denied += n; return; }   // 共鳴が無い: ダメージは入らない
  const d = Math.min(state.crystalHp, f * crystalDmg(dmg));
  state.crystalHp -= d;
  crystal.hitAt = now; crystal.total += f;
  const kill = state.crystalHp <= 0;
  if (now - crystal.fragAt > 140) sfxAt("pickup", CRYSTAL_X, CRYSTAL_Y, 0.4, dspSemi(7 + (crystal.fragN % 3) * 2));   // 小さな「チン」(鳴らしすぎない)
  state.fragCharge -= f * FRAG_COST; crystal.fragAt = now; crystal.fragN += f;
  spawnFragDrop(o.contactX, o.contactY, CRYSTAL_X, CRYSTAL_Y, f, now);   // 素材と同じように飛び散る。拾うと state.frag へ (game/drops.js)
  spawnDmgPopAt(o.contactX, o.contactY, d, e ? e.kind : "", kill, now);
  if (kill) crystalBreak(now);
}

// 壊れた: 破片を飛ばして知らせる。次のステージへ進むのはまだ作らない (展望: CLAUDE.md「大水晶と次のステージ」)
function crystalBreak(now){
  state.crystalHp = 0;
  crystal.brokeAt = now;
  const m = MAT_ID.crystal;
  for (let k = 0; k < 14; k++){
    const a = k / 14 * Math.PI * 2;
    spawnBreakFx(CRYSTAL_X + Math.cos(a) * CRYSTAL_RX * 0.7, CRYSTAL_Y + Math.sin(a) * CRYSTAL_RY * 0.7, m, now);
  }
  sndBreak(m, CRYSTAL_X, CRYSTAL_Y);
  sndDiscover();   // 次のステージができたら、そちらの演出に
  saveState();
}
