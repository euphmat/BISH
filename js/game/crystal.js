"use strict";
/* =========================================================
   game/crystal.js - 司令塔の大水晶 (宇宙基地の上の段、司令塔のドームにはまった巨大な水晶)

   - 星核よりもとてつもなく硬い (CRYSTAL_HP・CRYSTAL_AR。data/station.js)。いまの武器では 1 回に 1 しか入らない
     (自機のレベル・宝石で威力が上がっても、装甲までに止める: crystalHit)
   - 武器 (ドリル・ブレード) は cutCircle (game/drill.js) を通して、ブロックと同じように当たる。ダメージは整数
     (crystalDmg = max(1, 威力 − 装甲))。与ダメージの数字も出る (render/dmg-pop.js)
   - 大水晶は基地の壁の内側にあるので、削っている間も入港中 = 耐久は減らない (修復を待つ間に削れる)
   - 残りの HP は state.crystalHp にずっと覚えておく (セーブされる)。削った割合でひびが増える (CRYSTAL_CRACKS)
   - 自機はぶつかる (game/base.js の resolveBaseWalls)。壊れたら通り抜けられる
   - 当てるとフラグメント (専用の通貨) が出る。ただし削り放題にならないよう「共鳴」を通す (data/station.js の FRAG_*):
     共鳴は積み荷を宇宙基地に持ち帰ったときだけ溜まり (fragCharge。素材 1 個で FRAG_PER_MAT = 10)、当てた 1 回ごとに FRAG_COST 使って fragYield() 個出る (掘り進んだ地層で 1 → 3 → 6)。
     威力によらず 1 回で 1 つ (強い武器でも一気に増えない)。
     共鳴が足りなければ削れない (ダメージも入らない・数字も出ない。ユーザーの指示)。削れたのは共鳴を使った回数だけ
   - 出たフラグメントは素材と同じように飛び散り (game/drops.js の spawnFragDrop)、少しすると入港中の自機へ自動で吸い込まれて state.frag に入る (積み荷ではない)
   - 削れる数 (共鳴 ÷ FRAG_COST) と残りの HP は、大水晶の上の表示板にいつも出す (render/crystal-panel.js。右パネルには出さない)
   - 削る手ごたえ (ユーザーの指示: 爽快に。見た目と音だけ。出る数は変えない):
     勢い (crystal.flow) … 削り続けると CRYSTAL_FLOW_SEC 秒で満ち、止めると CRYSTAL_REST_MS で途切れる。かけら・光・音の高さが上がる
     一片 … CRYSTAL_CHIP_N 回削るごとに (どんなに速くても CRYSTAL_CHIP_MS に1回まで) 大きく割れる。武器が強くても騒がしくならない。
            割れるとき、共鳴をさらに CRYSTAL_BURST 回分まで使って、フラグメントがまとめてはじけ出る (ユーザーの指示: 一気に削れる爽快さ)。
            フラグメント 1 つに共鳴 FRAG_COST は変わらない (出る数の合計は同じ。早く削れるだけ)。共鳴を使い切ったら削りきりの締め
     削りきり … CRYSTAL_END_N 回以上続けて削って共鳴を使い切ったら、締めの一撃
   - 音は武器の種類や数によらず「キン」と、一片が割れる音・削りきった音だけ (game/sound.js の sndCrystal。素材の水晶の削る音・擦れる音は鳴らさない)
   - ボット (クラウドボット・ワームボット・ティラノ) とボムも、持ち主の船が宇宙基地に入港している間は大水晶を狙う (shipAtCrystal。ユーザーの指示)。
     ボットは耐久を使わないが、共鳴は使う (削れる数は同じ。フラグメントになるだけ)
   - 星核砲 (game/cannon.js) で大水晶を砕くと、次の星へ旅立てる。壊れたときは crystalBreak → cannonCrystalBroke (旅立ちの画面)
   描画は render/base.js の drawCrystalArt と render/crystal-fx.js (かけら・光・波) (絵は svg/base.js の base/crystal・base/crystal_crack・base/crystal_broken)
   ========================================================= */

const CRYSTAL_CELL = -2;   // 大水晶に当たっているときの contactI (ブロックのセルの代わり。音を分けるため)
const CRYSTAL_FLOW_SEC = 4, CRYSTAL_REST_MS = 1200;                          // 勢いが満ちるまでの秒・これだけ間があくと途切れる
const CRYSTAL_CHIP_N = 6, CRYSTAL_CHIP_MS = 800, CRYSTAL_END_N = 15;         // 一片が割れるまでの回数と間隔・削りきりになる回数
const CRYSTAL_BURST = 100;                                                   // 一片が割れたとき、まとめてはじけ出るフラグメントの数 (共鳴があるだけ。素材 1 つで削れる数を 10 にしたとき 10 → 100: 削る時間は前と同じくらい)
const CRYSTAL_BURST_DROPS = 10;                                              // まとめて出す分を、いくつの落とし物に分けて飛ばすか (100 個を 1 つずつ飛ばさない)
const crystal = {
  flow: 0,         // 勢い (0〜1)
  run: 0,          // 続けて削った回数 (削りきり)
  chipN: 0,        // 一片が割れるまでに削った回数
  chipAt: -1e9,    // 最後に一片が割れた時刻
  chips: 0,        // 割れた数 (音の高さ・点検用)
  hitAt: -1e9,     // 最後に削れた時刻 (光る・揺れる)
  denyAt: -1e9,    // 最後に「共鳴が足りず削れなかった」時刻 (表示板が赤く光る)
  denied: 0,       // 共鳴が足りず削れなかった回数 (点検用)
  brokeAt: -1e9,   // 壊れた時刻 (演出)
  total: 0,        // 当てた回数 (点検用)
  fragAt: -1e9,    // 最後にフラグメントが出た時刻 (表示板のバーが光る)
  fragN: 0,        // 削れた回数 (共鳴を使った数。出たフラグメントはこの fragYield() 倍。点検用)
  burstN: 0,       // 一片が割れてまとめて出たフラグメントの数 (点検用)
};
/* ボットとボムも大水晶を攻撃する (ユーザーの指示): 船 c が宇宙基地に入港していて、大水晶を削れる (共鳴がある) ときだけ狙う。
   サブ機は宇宙基地にしか入港しない。自機は増設基地では狙わない。当てるのは crystalHit (共鳴が足りる回数だけ。音は「キン」だけ) */
const shipAtCrystal = c => c.docked() && (c.sub ? c.sub.at === 0 : base.port === 0) && crystalAlive() && fragReady() > 0;   // (宇宙基地に入港しているときだけ。増設基地で休んでいるサブ機・自機とオプションは削らない)
// ボットが大水晶のまわりに浮かぶ位置 (船 id のボット k ごとに、上の側の扇へ散らす)。o に x, y を書く
function crystalPerch(id, k, gap, now, o){
  const n = id * 3 + k, a = -Math.PI / 2 + (((n * 0.618034) % 1) - 0.5) * 2.8 + Math.sin(now / 900 + n) * 0.08;
  o.x = CRYSTAL_X + Math.cos(a) * (CRYSTAL_RX + gap); o.y = CRYSTAL_Y + Math.sin(a) * (CRYSTAL_RY + gap);
  return o;
}
// 帰還の集計で、持ち帰った素材 n 個の分だけ共鳴を溜める (上限まで。game/cargo.js の bankCargo・game/sub.js)
function fragChargeAdd(n){ state.fragCharge = Math.min(FRAG_CHARGE_MAX, (state.fragCharge | 0) + Math.max(0, n | 0) * FRAG_PER_MAT); }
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
  o.contactMat = MAT_ID.crystal; o.contactI = CRYSTAL_CELL;
  if (n <= 0) return;
  // 削れるのは共鳴が足りる回数だけ (当てた 1 回につき共鳴 FRAG_COST で、フラグメントが fragYield() 個出る)
  const f = Math.min(n, fragReady());
  if (f <= 0){ crystal.denyAt = now; crystal.denied += n; sndCrystal(false, o.contactX, o.contactY, now); return; }   // 共鳴が無い: ダメージは入らない (鈍い「コッ」)
  const b = crystalFeel(o.contactX, o.contactY, f, now), t = f + b;   // b = 一片が割れて、まとめてはじけ出る数
  // 武器の威力は、自機のレベル・宝石の上乗せがあっても装甲までに止める (= 1 ずつ。大水晶を砕くのは星核砲: game/cannon.js)
  const d = Math.min(state.crystalHp, t * crystalDmg(Math.min(dmg, CRYSTAL_AR)));
  state.crystalHp -= d;
  crystal.hitAt = now; crystal.total += t;
  const kill = state.crystalHp <= 0;
  state.fragCharge -= t * FRAG_COST; crystal.fragAt = now; crystal.fragN += t;
  const fy = fragYield();
  spawnFragDrop(o.contactX, o.contactY, CRYSTAL_X, CRYSTAL_Y, f * fy, now);   // 素材と同じように飛び散る。自機に吸い込まれて state.frag へ (game/drops.js)
  for (let left = b, per = Math.ceil(b / CRYSTAL_BURST_DROPS); left > 0; left -= per) spawnFragDrop(o.contactX, o.contactY, CRYSTAL_X, CRYSTAL_Y, Math.min(per, left) * fy, now, 1.7);   // 広く速くはじける (CRYSTAL_BURST_DROPS 個までに分ける)
  crystal.burstN += b;
  spawnDmgPopAt(o.contactX, o.contactY, d, e ? e.popKind || e.kind : "", kill, now);
  if (kill) crystalBreak(now);
}

// 削れた手ごたえ (勢い・一片が割れる・削りきり)。crystal.hitAt はまだ前に削れた時刻。
// 返す値 = 一片が割れて、まとめてはじけ出るフラグメントの数 (共鳴はまだ引いていない。引くのは crystalHit)
function crystalFeel(x, y, f, now){
  const C = crystal, gap = now - C.hitAt, rest = !(gap >= 0 && gap < CRYSTAL_REST_MS);
  if (rest){ C.flow = 0; C.run = 0; C.chipN = 0; }
  else C.flow = Math.min(1, C.flow + Math.min(gap, 400) / 1000 / CRYSTAL_FLOW_SEC);   // 武器の速さによらず、削り続けた時間で満ちる
  C.run += f; C.chipN += f;
  crystalFxHit(x, y, C.flow, now);
  const left = fragReady() - f;   // この 1 回のあとに残る、削れる数
  let end = C.run >= CRYSTAL_END_N && left <= 0, b = 0;
  if (end || (C.chipN >= CRYSTAL_CHIP_N && !(now >= C.chipAt && now - C.chipAt < CRYSTAL_CHIP_MS))){
    C.chipN = 0; C.chipAt = now; C.chips++;
    b = Math.max(0, Math.min(CRYSTAL_BURST, left));
    if (b > 0 && b >= left) end = true;   // まとめて出して共鳴を使い切った: 削りきりの締め
    crystalFxChip(x, y, end ? 2 : 1, now);
    sndCrystalChip(end, x, y, now);
    if (end){ C.run = 0; C.flow = 0; }
  }
  else sndCrystal(true, x, y, now);   // 「キン」 (game/sound.js)
  return b;
}

// 壊れた: 破片を飛ばして知らせ、少しあとに旅立ちの画面 (game/cannon.js)
function crystalBreak(now){
  state.crystalHp = 0;
  crystal.brokeAt = now;
  hitPunch(CRYSTAL_X, CRYSTAL_Y, 4);
  const m = MAT_ID.crystal;
  for (let k = 0; k < 14; k++){
    const a = k / 14 * Math.PI * 2;
    spawnBreakFx(CRYSTAL_X + Math.cos(a) * CRYSTAL_RX * 0.7, CRYSTAL_Y + Math.sin(a) * CRYSTAL_RY * 0.7, m, now);
  }
  crystalFxChip(CRYSTAL_X, CRYSTAL_Y + 1, 2, now);
  sndBreak(m, CRYSTAL_X, CRYSTAL_Y);
  sndDiscover();
  saveState();
  cannonCrystalBroke(now);
}
