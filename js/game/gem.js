"use strict";
/* =========================================================
   game/gem.js - 宝石 (ジェム) の働き (ユーザーの指示: 素材を壊すと超低確率で手に入り、部位ごとに専用の効果)

   数字はすべて data/gem.js の GEMS。絵は js/svg/gems.js・js/svg/gem-fx.js、描画は js/render/gem-fx.js、挿す画面は js/ui/gem.js
   - 手に入り方 (gemRoll。game/drill.js の breakBlock から): その素材を every 個 (虹光晶で短く) 掘るごとに必ず 1 つ出る。
     出る所だけ乱数でばらす (GEM_JITTER) ので、遊んでいる体感は「超低確率でふいに出た」。落とし物として飛び散る (game/drops.js の spawnGemDrop)
   - 見つけたときの豪華な演出 (ユーザーの指示): 光の球・回る光条・きらめき・走る輪と、大きな宝石がゆっくり昇る (gemBorns → render/gem-fx.js の drawGemBorn)。
     強い手ごたえ (hitPunch) と画面の揺れ・素材の色のかけら・音を 3 つ重ねる。拾うと 画面のまん中に札 (ui/gem.js の gemGetCard)
   - 効果 (ユーザーの指示「ジェムの効果が地味 → すべてグラフィックが伴う攻撃 + 豪華な効果に」): どの宝石も 絵のある攻撃 を 1 つ持つ。
     機首 = メインウェポンが当たったとき (双ドリルだけは前にブロックがあるとき) / 両翼 = 前にブロックがあるとき / ボット = そのボットのまわり /
     ボム = 爆発したとき / 機体 = 船のまわりへ自分で (機体の宝石の数字の効き目 = 威力 +・耐久の上限 … も残す)。
     攻撃が出ると、出た所に宝石の魔法陣が一瞬ひらく (gemCast)。大きな一撃は画面が揺れ、素材の色のかけらが散り、もとの装備の音が鳴る
   - 威力はどれも「挿した装備の威力 × pct %」(機体は その船のいちばん強い武器 × pct か dpct %)。整数 1 以上 (ダメージのきまり)
   - 当てるのは gemCut だけ (装甲・地圧・凍ったブロックは cellDmg がみる)。耐久が尽きた船・入港している船は当てない。
     船から撃つもの (弾・体当たり・噴射の火) は当たったら撃った船を「掘っている」にする (耐久の減る速さは変わらない)。
     ボットの宝石・機体の宝石が自分で撃つもの・あとに残るもの (竜巻・雷雲・柱 …) は 耐久を使わない (work しない)
   - 大水晶は削らない (共鳴を使わない。覚醒の追加効果・遺跡のゴーレムと同じ)。宇宙基地に入港している間は何も出さない
   - リング (どれも型付き配列。毎フレーム配列もオブジェクトも作らない):
       gemShots (飛ぶもの。まっすぐ・うねる・追う・跳ね返る・転がって育つ) / gemZones (しばらく残るもの。竜巻・雷雲・大あご・キノコ雲・聖域・火) /
       gemLater (少しあとの爆発。地割れのとげ・柱・根の槍 …。描画は 予兆の輪) / gemFx (広がって消える絵) / gemArcs (線: 雷・光・蔦・金の光線・虹の橋 …) /
       gemCasts (魔法陣) / gemBorns (見つけたときの演出)
   - 船ごとの時計は c.gem (GQ の番号。game/sub.js が gemMake で作る)、ボットごとは b.gm (GQB)
   ========================================================= */

let gemEveryK = 1;   // 虹光晶: 宝石が出る間かくの倍率 (data/gem.js の gemApply が書き直す)

/* ---------- 抽選 ---------- */
// 宝石が 1 つ出るまでに掘る数 (虹光晶の分だけ短く)
const gemNeed = g => Math.max(1, Math.round(g.every * gemEveryK));
/* ブロックが壊れた (game/drill.js の breakBlock)。その素材の宝石が出るか見る。
   need の (1 − GEM_JITTER) 個目から出はじめ、(1 + GEM_JITTER) 個目までには必ず出る (残りの数で割った確率) */
function gemRoll(m, x, y, now){
  const mat = MATS[m], g = mat ? GEMS[mat.key] : null;
  if (!g) return;
  const need = gemNeed(g), n = (state.gemDig[mat.key] || 0) + 1;
  state.gemDig[mat.key] = n;
  const lo = Math.ceil(need * (1 - GEM_JITTER)), hi = Math.max(lo, Math.ceil(need * (1 + GEM_JITTER)));
  if (n < lo) return;
  const left = hi - n + 1;
  if (left > 1 && Math.random() * left >= 1) return;
  state.gemDig[mat.key] = 0;
  spawnGemDrop(x, y, g.i, now);   // game/drops.js (拾うと state.gems へ)
  gem.rolled++;
  gemBornAdd(0, x, y, g.i, now);  // 豪華な演出 (ユーザーの指示。光の柱・光条・輪・大きな宝石: render/gem-fx.js)
  gemFxAdd(GEM_FX.shine, x, y, 26, now, 620);
  if (!state.fxLow) for (let q = 0; q < 3; q++) spawnSparks(x, y, m, now, q * 2.094);   // 素材の色のかけらが全方向へ (render/fx.js)
  hitPunch(x, y, 1.6);            // 強い手ごたえ (スローの余韻。game/hitstop.js。上限は HITSTOP_SHARE で守られる)
  hitShake(x, y, 0.5, now);
  sfxAt("crystal/chip", x, y, 0.9, 1.3);
  sfxAt("discover", x, y, 0.9, 1.18, 0.07);
  sfxAt("charged", x, y, 0.55, 1.12, 0.16);
}

/* 宝石を拾った (game/drops.js の dropColAdd から。積み荷ではなく持ち物 state.gems へ・積載量を使わない) */
function gemGot(gi, n, x, y, now){
  const g = GEMS[GEM_KEYS[gi]];
  if (!g) return n;
  const st0 = gemStar(g.key);
  state.gems[g.key] = gemHave(g.key) + n;
  gem.got += n;
  const up = gemStar(g.key) !== st0;
  if (up) gemApply();   // 手に入れるほど強くなる: ★ が上がった (data/gem.js)
  panelDirty = true;
  gemBornAdd(1, x, y, g.i, now);   // 自機に吸い込まれた所で光がはじける (render/gem-fx.js)
  gemFxAdd(GEM_FX.shine, x, y, 30, now, 700);
  if (typeof gemGetCard === "function") gemGetCard(g, n, up);   // 画面のまん中の札 (ui/gem.js。節目の知らせより豪華)
  hitPunch(x, y, 0.9);
  sfx("pickup_rare", 1, 1.3);
  sfx("awaken", 0.5, 1.15, 0, 0.06);
  sfx("discover", 0.75, 1.25, 0, 0.14);
  return n;
}

/* ---------- リング ---------- */
const GEM_SHOT_MAX = 128, GEM_FX_MAX = 128, GEM_ARC_MAX = 48, GEM_ZONE_MAX = 32, GEM_LATER_MAX = 128, GEM_CAST_MAX = 12;
/* 飛ぶもの。mode: 0 = まっすぐ / 1 = うねる (a0 のまわりを amp・wave で揺れる) / 2 = 追う (home 以内のブロックへ曲がる) /
   3 = 跳ね返る (当たるたびに向きを変える) / 4 = 転がって育つ (当てるたびに r が grow 大きく・威力も上がる)。
   ret: 2 = 行き・1 = 船へ戻っている (珊瑚晶) / frz: 当てたブロックを凍らせる秒 / tr: 後ろに残す絵 (番号 + 1。0 = 無し) / bot: 耐久を使わない */
const gemShots = {
  x: new Float32Array(GEM_SHOT_MAX), y: new Float32Array(GEM_SHOT_MAX), vx: new Float32Array(GEM_SHOT_MAX), vy: new Float32Array(GEM_SHOT_MAX),
  left: new Float32Array(GEM_SHOT_MAX), r: new Float32Array(GEM_SHOT_MAX), dmg: new Int32Array(GEM_SHOT_MAX), spin: new Float32Array(GEM_SHOT_MAX),
  own: new Uint8Array(GEM_SHOT_MAX), gi: new Uint8Array(GEM_SHOT_MAX), fx: new Uint8Array(GEM_SHOT_MAX), pierce: new Uint8Array(GEM_SHOT_MAX),
  grav: new Uint8Array(GEM_SHOT_MAX), ret: new Uint8Array(GEM_SHOT_MAX), mode: new Uint8Array(GEM_SHOT_MAX), bot: new Uint8Array(GEM_SHOT_MAX),
  endR: new Float32Array(GEM_SHOT_MAX), endDmg: new Int32Array(GEM_SHOT_MAX), endFx: new Int8Array(GEM_SHOT_MAX),
  a0: new Float32Array(GEM_SHOT_MAX), sp: new Float32Array(GEM_SHOT_MAX), t: new Float32Array(GEM_SHOT_MAX), ph: new Float32Array(GEM_SHOT_MAX),
  amp: new Float32Array(GEM_SHOT_MAX), wave: new Float32Array(GEM_SHOT_MAX), home: new Float32Array(GEM_SHOT_MAX), tgT: new Float32Array(GEM_SHOT_MAX),
  tx: new Float32Array(GEM_SHOT_MAX), ty: new Float32Array(GEM_SHOT_MAX), tg: new Uint8Array(GEM_SHOT_MAX),
  frz: new Float32Array(GEM_SHOT_MAX), grow: new Float32Array(GEM_SHOT_MAX), rmax: new Float32Array(GEM_SHOT_MAX),
  tr: new Uint8Array(GEM_SHOT_MAX), trT: new Float32Array(GEM_SHOT_MAX),
  last: new Int32Array(GEM_SHOT_MAX), live: new Uint8Array(GEM_SHOT_MAX), n: 0, head: 0,
};
/* しばらく残るもの。mode: 0 = 触れたブロックを 1 秒に hz 回けずる (竜巻・火) / 1 = 雷雲 (tx, ty のまわりへ n 本の雷) /
   2 = 見た目だけ (大あご・キノコ雲) / 3 = 脈打つ (1 秒に hz 回、まわり br をけずる波。苔の聖域)。r = 絵の大きさ・br = 当たりの半径 */
const gemZones = {
  x: new Float32Array(GEM_ZONE_MAX), y: new Float32Array(GEM_ZONE_MAX), vx: new Float32Array(GEM_ZONE_MAX), vy: new Float32Array(GEM_ZONE_MAX),
  r: new Float32Array(GEM_ZONE_MAX), br: new Float32Array(GEM_ZONE_MAX), left: new Float32Array(GEM_ZONE_MAX), life: new Float32Array(GEM_ZONE_MAX),
  tick: new Float32Array(GEM_ZONE_MAX), hz: new Float32Array(GEM_ZONE_MAX), dmg: new Int32Array(GEM_ZONE_MAX),
  tx: new Float32Array(GEM_ZONE_MAX), ty: new Float32Array(GEM_ZONE_MAX), n: new Uint8Array(GEM_ZONE_MAX), flash: new Float64Array(GEM_ZONE_MAX),
  own: new Uint8Array(GEM_ZONE_MAX), gi: new Uint8Array(GEM_ZONE_MAX), fx: new Uint8Array(GEM_ZONE_MAX), mode: new Uint8Array(GEM_ZONE_MAX),
  live: new Uint8Array(GEM_ZONE_MAX), cnt: 0, head: 0,
};
// 少しあとの爆発 (at に半径 r を 1 回)。描くのは 予兆の輪 (render/gem-fx.js)。shake = 自機のなら画面を揺らす
const gemLater = {
  x: new Float32Array(GEM_LATER_MAX), y: new Float32Array(GEM_LATER_MAX), at: new Float64Array(GEM_LATER_MAX), r: new Float32Array(GEM_LATER_MAX),
  dmg: new Int32Array(GEM_LATER_MAX), own: new Uint8Array(GEM_LATER_MAX), gi: new Uint8Array(GEM_LATER_MAX), fx: new Int8Array(GEM_LATER_MAX),
  bot: new Uint8Array(GEM_LATER_MAX), shake: new Float32Array(GEM_LATER_MAX), live: new Uint8Array(GEM_LATER_MAX), n: 0, head: 0,
};
// 見た目だけ: 広がって消える絵 (a = 向き) と 線 (typ は GEM_ARC)
const gemFx = { x: new Float32Array(GEM_FX_MAX), y: new Float32Array(GEM_FX_MAX), r: new Float32Array(GEM_FX_MAX), a: new Float32Array(GEM_FX_MAX),
                dur: new Float32Array(GEM_FX_MAX), at: new Float64Array(GEM_FX_MAX).fill(-1e9), fx: new Uint8Array(GEM_FX_MAX), head: 0, last: -1e9 };
const gemArcs = { x0: new Float32Array(GEM_ARC_MAX), y0: new Float32Array(GEM_ARC_MAX), x1: new Float32Array(GEM_ARC_MAX), y1: new Float32Array(GEM_ARC_MAX),
                  at: new Float64Array(GEM_ARC_MAX).fill(-1e9), typ: new Uint8Array(GEM_ARC_MAX), head: 0, last: -1e9 };
// 線の種類と、消えるまでの時間 (ms)
const GEM_ARC = { bolt: 0, light: 1, vine: 2, laser: 3, rainbow: 4, prism: 5, chain: 6 };
const GEM_ARC_DUR = [260, 260, 420, 200, 640, 240, 300];
const GEM_ARC_MS = 640;   // いちばん長い線
// 宝石の魔法陣 (攻撃が出た所に一瞬ひらく。宝石の絵が浮かぶ)。同じ宝石は GEM_CAST_GAP ms に 1 回まで
const GEM_CAST_MS = 520, GEM_CAST_GAP = 650;
const gemCasts = { x: new Float32Array(GEM_CAST_MAX), y: new Float32Array(GEM_CAST_MAX), at: new Float64Array(GEM_CAST_MAX).fill(-1e9),
                   gi: new Uint8Array(GEM_CAST_MAX), head: 0, last: -1e9 };
/* 宝石を見つけたときの豪華な演出 (ユーザーの指示)。kind 0 = ブロックから出た / 1 = 拾った。
   描くのは render/gem-fx.js の drawGemBorn。数が少ないので小さなリングで足りる (同時に 4 つまで) */
const GEM_BORN_MAX = 4, GEM_BORN_MS = 1500;
const gemBorns = { x: new Float32Array(GEM_BORN_MAX), y: new Float32Array(GEM_BORN_MAX), at: new Float64Array(GEM_BORN_MAX).fill(-1e9),
                   gi: new Uint8Array(GEM_BORN_MAX), kind: new Uint8Array(GEM_BORN_MAX), head: 0, last: -1e9 };
function gemBornAdd(kind, x, y, gi, now){
  const B = gemBorns, i = B.head++ % GEM_BORN_MAX;
  B.x[i] = x; B.y[i] = y; B.at[i] = now; B.gi[i] = gi; B.kind[i] = kind; B.last = now;
  gem.born++;
}
/* 見た目の番号 (render/gem-fx.js の GEM_FX_ART と同じ並び)。どの宝石にも専用の絵 (js/svg/gem-fx.js) があり、
   水しぶき・雪玉・種だけ もとの装備の絵を使い回す */
const GEM_FX = { shine: 0, bit: 1, gravel: 2, wave: 3, splash: 4, icicle: 5, bloom: 6, volt: 7, prism: 8,
                 leaf: 9, tornado: 10, coral: 11, bubbles: 12, snow: 13, snowpop: 14, quake: 15,
                 cloud: 16, bolt: 17, petals: 18, jaws: 19, beast: 20, bones: 21,
                 crater: 22, shroom: 23, seed: 24, firework: 25, sanctum: 26,
                 flame: 27, fire: 28, crush: 29, shock: 30, sprout: 31, heal: 32, lash: 33, pillar: 34, ward: 35,
                 laser: 36, rainbow: 37, stake: 38, stakehit: 39, clay: 40, claypop: 41, root: 42, mud: 43, mudpop: 44, cast: 45 };
const gemHitO = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };   // cutCircle が書く接点
// 点検用の数 (check.js。fired = 宝石ごとに効果が出た数)
const gem = { rolled: 0, got: 0, born: 0, hits: 0, shots: 0, blasts: 0, zones: 0, casts: 0, vineOn: 0, vineT: 0, ward: 1, wards: 0,
              sparkAt: -1e9, fired: new Uint32Array(GEM_N), sndAt: new Float64Array(GEM_N).fill(-1e9), castAt: new Float64Array(GEM_N).fill(-1e9) };
const gemFired = g => { gem.fired[g.i]++; };
// 船ごとの時計 (game/sub.js の船が持つ c.gem)。water・beam・ice は時刻 (ms)、volt は当てた数、spin・coreSpin は角度、ほかは残りの秒
const GQ = { water: 0, beam: 1, volt: 2, ice: 3, bit: 4, edge: 5, sand: 6, coral: 7, snow: 8, weight: 9, spin: 10, quake: 11,
             flame: 12, fire: 13, ram: 14, wave: 15, grass: 16, vine: 17, ruin: 18, core: 19, coreSpin: 20, iris: 21, iron: 22,
             clay: 23, wood: 24, mud: 25 };
const GQ_N = 26;
const gemMake = () => new Float64Array(GQ_N);
// ボットごとの時計 (game/bot.js の b.gm)
const GQB = { bolt: 0, petal: 1, bite: 2, ghost: 3 };
const gemBotMake = () => new Float64Array(4);
// 連鎖の雷がとび移ったブロック (同じブロックへ戻らない)
const gemChain = new Int32Array(16);

function gemClear(){
  gemShots.live.fill(0); gemShots.n = 0;
  gemZones.live.fill(0); gemZones.cnt = 0;
  gemLater.live.fill(0); gemLater.n = 0;
  gemBorns.at.fill(-1e9); gemBorns.last = -1e9;
  gem.vineOn = gem.vineT = 0; gem.ward = 1;
  for (const c of SHIPS){ c.gem.fill(0); for (const b of c.bots) b.gm.fill(0); }
}

/* ---------- 当てる ---------- */
// 円に 1 回当てる。大水晶は削らない (共鳴を使わない)。当たったら true
function gemCut(x, y, r, n, dmg, now, pop){
  if (crystalTouch(x, y, r)) return false;
  return cutCircle(x, y, r, n, dmg, now, gemHitO, x, y, pop);
}
// 見た目を足す (a = 向き。省くと ばらばら)
function gemFxAdd(fx, x, y, r, now, dur, a){
  const F = gemFx, k = F.head;
  F.head = (k + 1) % GEM_FX_MAX;
  F.x[k] = x; F.y[k] = y; F.r[k] = r; F.a[k] = a === undefined ? Math.random() * 6.283 : a; F.dur[k] = dur || 380; F.at[k] = F.last = now; F.fx[k] = fx;
}
// 線
function gemArcAdd(typ, x0, y0, x1, y1, now){
  const A = gemArcs, k = A.head;
  A.head = (k + 1) % GEM_ARC_MAX;
  A.x0[k] = x0; A.y0[k] = y0; A.x1[k] = x1; A.y1[k] = y1; A.at[k] = A.last = now; A.typ[k] = typ;
}
// 宝石の魔法陣 (攻撃が出た所。同じ宝石は GEM_CAST_GAP に 1 回まで・「演出を控えめにする」では出さない)
function gemCast(g, x, y, now){
  if (state.fxLow || now - gem.castAt[g.i] < GEM_CAST_GAP) return;
  gem.castAt[g.i] = now; gem.casts++;
  const C = gemCasts, k = C.head;
  C.head = (k + 1) % GEM_CAST_MAX;
  C.x[k] = x; C.y[k] = y; C.at[k] = C.last = now; C.gi[k] = g.i;
}
// 音 (もとの装備の音を使う。新しい音は足さない)。同じ宝石は 0.1 秒に 1 回まで・サブ機は小さく
function gemSnd(c, g, name, x, y, vol, rate, now){
  if (now - gem.sndAt[g.i] < 100) return;
  gem.sndAt[g.i] = now;
  sfxAt(name, x, y, c.id ? vol * 0.55 : vol, rate);
}
// 大きな一撃の手ごたえ: 素材の色のかけら (自機の分だけ・0.06 秒に 1 回まで) と画面の揺れ
function gemBoom(c, g, x, y, k, now){
  if (c.id) return;
  hitShake(x, y, k, now);
  if (now - gem.sparkAt < 60) return;
  gem.sparkAt = now;
  spawnSparks(x, y, g.mat, now, Math.atan2(y, x));
}
/* 船 c の宝石 g の爆発: 半径 r に触れたブロック全部に dmg を 1 回。bot = 耐久を使わない (ボット・機体が自分で撃つもの・残るもの) */
function gemBlast(c, g, x, y, r, dmg, now, fx, bot){
  if (fx >= 0) gemFxAdd(fx, x, y, r, now);
  gem.blasts++;
  if (c.docked()) return false;   // 入港した船の分は当てない (大水晶を削らない)
  const live = c.live(), ho = hitOwn;
  hitOwn = c.id;
  const hit = gemCut(x, y, r, live ? 1 : 0, dmg, now, g.popO) && live;
  hitOwn = ho;
  if (hit){ gem.hits++; gemFired(g); if (!bot) c.work(); }
  return hit;
}
// 威力 (挿した装備の威力 × pct %。1 以上の整数)
const gemDmg = (dmg, g) => Math.max(1, Math.round(dmg * (g.pct || 100) / 100));
// 機体の宝石の攻撃の威力 (dpct があれば dpct。pct を数字の効き目に使っている宝石のため)
const gemDmgH = (dmg, g) => Math.max(1, Math.round(dmg * (g.dpct || g.pct || 100) / 100));
// 前に当てる物があるか (何も無い所へは撃たない: gun.js と同じ)。宇宙基地の大水晶は狙わない
function gemAimed(x, y, a, range){
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let d = BS * 0.5; d <= range; d += BS * 0.5){
    const px = x + ca * d, py = y + sa * d;
    if (crystalTouch(px, py, 0)) return false;
    if (blockAlive(w2g(px), w2g(py))) return true;
  }
  return false;
}
// 機体の宝石の基準の威力 (その船のいちばん強い武器。無ければ 1)
function gemRef(c){
  const eq = c.eq();
  let d = 0;
  for (let k = 0; k < SLOT_KEYS.length; k++){
    const e = EQUIPS[eq[SLOT_KEYS[k]]];
    if (e && e.dmg){ const v = weaponDmg(e); if (v > d) d = v; }
  }
  return d || 1;
}
// セル j の中心
const gemCX = j => g2w(j % D) + BS / 2, gemCY = j => g2w((j / D) | 0) + BS / 2;
// (x, y) から r 以内で、セル skip ではない生きたブロック (いちばん近いもの。無ければ -1)
function gemNearCell(x, y, r, skip){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  let best = -1, bd = r * r + BS * BS;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    if (j === skip) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}
// 連鎖の雷: (x, y) から r 以内で、まだとび移っていない生きたブロック (gemChain の先頭 n 個は除く)
function gemNearFree(x, y, r, n){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  let best = -1, bd = r * r;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    let used = false;
    for (let q = 0; q < n; q++) if (gemChain[q] === j){ used = true; break; }
    if (used) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}
// (x, y) から range 以内の ばらばらの所の生きたブロック (3 回まで探す。無ければ -1)。機体の宝石が自分で狙う所
function gemPickCell(x, y, range){
  for (let t = 0; t < 3; t++){
    const a = Math.random() * 6.283, d = range * (0.25 + 0.75 * Math.sqrt(Math.random()));
    const j = gemNearCell(x + Math.cos(a) * d, y + Math.sin(a) * d, BS * 1.6, -1);
    if (j >= 0) return j;
  }
  return -1;
}

/* ---------- 飛ぶもの ---------- */
function gemShotAdd(c, g, x, y, a, speed, range, r, dmg, pierce, fx, grav, endR, endFx, ret){
  const S = gemShots, i = S.head;
  S.head = (i + 1) % GEM_SHOT_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * speed; S.vy[i] = Math.sin(a) * speed;
  S.left[i] = range; S.r[i] = r; S.dmg[i] = dmg; S.spin[i] = Math.random() * 6;
  S.own[i] = c.id; S.gi[i] = g.i; S.fx[i] = fx; S.pierce[i] = Math.max(1, Math.min(255, pierce)); S.grav[i] = grav ? 1 : 0; S.ret[i] = ret ? 2 : 0;
  S.endR[i] = endR || 0; S.endDmg[i] = endR ? dmg : 0; S.endFx[i] = endFx === undefined ? -1 : endFx;
  S.mode[i] = 0; S.bot[i] = 0; S.a0[i] = a; S.sp[i] = speed; S.t[i] = 0; S.ph[i] = 0; S.amp[i] = 0; S.wave[i] = 0;
  S.home[i] = 0; S.tgT[i] = 0; S.tg[i] = 0; S.frz[i] = 0; S.grow[i] = 0; S.rmax[i] = r; S.tr[i] = 0; S.trT[i] = 0;
  S.last[i] = -1; S.live[i] = 1;
  gem.shots++;
  gemFired(g);
  return i;
}
// 飛び終わった。blast = 爆発する (当たって止まった・行ききった)
function gemShotDie(i, now, blast){
  const S = gemShots, g = GEMS[GEM_KEYS[S.gi[i]]], c = SHIPS[S.own[i]], x = S.x[i], y = S.y[i];
  S.live[i] = 0; S.n--;
  if (blast && S.endR[i] > 0){
    gemBlast(c, g, x, y, S.endR[i], S.endDmg[i], now, S.endFx[i], S.bot[i]);
    // 大きなはじけ方 (宝石ごと)
    if (g === GEMS.fruit){   // 果実の花火: はじけたあと、まわりで小さく 3 回ぱちぱち
      for (let q = 0; q < 3; q++){
        const a = Math.random() * 6.283, d = S.endR[i] * (0.6 + Math.random() * 0.5);
        gemLaterAdd(c, g, x + Math.cos(a) * d, y + Math.sin(a) * d, now + 110 + q * 90, BS * 0.45, Math.max(1, S.endDmg[i] >> 1), GEM_FX.firework, 1, 0);
      }
      gemSnd(c, g, "bomb/seed", x, y, 0.4, 1.5, now);
    } else if (g === GEMS.fossil || g === GEMS.mud || g === GEMS.snow){
      gemBoom(c, g, x, y, g === GEMS.snow ? 0.2 : 0.32, now);
      if (g === GEMS.snow) gemSnd(c, g, "snow/burst", x, y, 0.4, 1.1, now);
      else gemSnd(c, g, "bomb/boom", x, y, 0.32, g === GEMS.mud ? 0.8 : 1.25, now);
    } else if (g === GEMS.gravel) gemSnd(c, g, "hammer/hit", x, y, 0.22, 1.4, now);
  } else if (S.endFx[i] >= 0) gemFxAdd(S.endFx[i], x, y, Math.max(S.r[i] * 1.6, 10), now, 260);
}
// ブロック ci に入った: 半径 r に 1 回。当たれる数を使いきったら止まる
function gemShotHit(i, now, ci){
  const S = gemShots, g = GEMS[GEM_KEYS[S.gi[i]]], c = SHIPS[S.own[i]];
  if (c.docked()){ gemShotDie(i, now, false); return; }
  const live = c.live(), ho = hitOwn;
  hitOwn = S.own[i];
  const hit = gemCut(S.x[i], S.y[i], S.r[i], live ? 1 : 0, S.dmg[i], now, g.popO);
  hitOwn = ho;
  if (hit && live){
    gem.hits++;
    if (!S.bot[i]) c.work();
    if (S.frz[i] > 0 && cellAlive(ci)) freezeCell(ci, S.frz[i]);   // 氷の針: 当てたブロックが凍る
  }
  if (S.ret[i]) return;   // 戻る輪は突き抜ける (帰りに当て直す)
  if (S.mode[i] === 4 && hit){   // 転がって育つ: 当てるたびに大きく・強く
    S.r[i] = Math.min(S.rmax[i], S.r[i] + S.grow[i]);
    S.dmg[i] = Math.round(S.dmg[i] * 1.1) + 1;
    S.endDmg[i] = S.dmg[i];
  }
  if (--S.pierce[i] <= 0){ gemShotDie(i, now, true); return; }
  if (S.mode[i] === 3){   // 跳ね返る: 来た向きへ、少しずれて返る
    const a = Math.atan2(-S.vy[i], -S.vx[i]) + (Math.random() - 0.5) * 1.6, sp = S.sp[i];
    S.vx[i] = Math.cos(a) * sp; S.vy[i] = Math.sin(a) * sp;
    gemFxAdd(GEM_FX.claypop, S.x[i], S.y[i], 9, now, 220);
  } else if (S.mode[i] === 2) S.tgT[i] = 0;   // 追う手裏剣: すぐ次のブロックを探す
}
function gemShotsStep(dt, now){
  const S = gemShots;
  if (!S.n) return;
  for (let i = 0; i < GEM_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    let vx = S.vx[i], vy = S.vy[i], x = S.x[i], y = S.y[i];
    S.t[i] += dt;
    const mode = S.mode[i];
    if (mode === 1){   // うねる: 向きが a0 のまわりで揺れる
      const a = S.a0[i] + S.amp[i] * Math.sin(S.t[i] * S.wave[i] + S.ph[i]);
      vx = Math.cos(a) * S.sp[i]; vy = Math.sin(a) * S.sp[i];
    } else if (mode === 2){   // 追う: ときどき近くのブロックを探して、そちらへ曲がる
      if ((S.tgT[i] -= dt) <= 0){
        S.tgT[i] = 0.12;
        const j = gemNearCell(x, y, S.home[i], S.last[i]);
        S.tg[i] = j >= 0 ? 1 : 0;
        if (j >= 0){ S.tx[i] = gemCX(j); S.ty[i] = gemCY(j); }
      }
      if (S.tg[i]){
        const want = Math.atan2(S.ty[i] - y, S.tx[i] - x), cur = Math.atan2(vy, vx);
        let da = want - cur;
        while (da > Math.PI) da -= 6.283185;
        while (da < -Math.PI) da += 6.283185;
        const turn = 9 * dt, na = cur + (da > turn ? turn : da < -turn ? -turn : da);
        vx = Math.cos(na) * S.sp[i]; vy = Math.sin(na) * S.sp[i];
      }
    }
    if (S.grav[i]){ const l = Math.hypot(x, y) || 1; vx -= x / l * DROP_GRAV * dt; vy -= y / l * DROP_GRAV * dt; }
    if (S.ret[i] === 1){   // 船へ戻る (珊瑚晶)
      const b = SHIPS[S.own[i]].body, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(vx, vy) || 1;
      vx = dx / d * sp; vy = dy / d * sp;
      if (d < 20){ gemShotDie(i, now, false); continue; }
    }
    S.vx[i] = vx; S.vy[i] = vy;
    // 後ろに残す絵 (泡)
    if (S.tr[i] && (S.trT[i] -= dt) <= 0){ S.trT[i] = 0.08; gemFxAdd(S.tr[i] - 1, x, y, S.r[i] * 0.9, now, 420); }
    const dist = Math.hypot(vx, vy) * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = vx * dt / steps, sy = vy * dt / steps, sl = dist / steps;
    S.spin[i] += dt * 12;
    for (let k = 0; k < steps; k++){
      x += sx; y += sy; S.left[i] -= sl;
      S.x[i] = x; S.y[i] = y;
      const gx = w2g(x), gy = w2g(y);
      if (blockAlive(gx, gy)){
        const ci = gy * D + gx;
        if (ci !== S.last[i]){
          S.last[i] = ci;
          const m0 = S.mode[i];
          gemShotHit(i, now, ci);
          if (!S.live[i]) break;
          if (m0 === 3){ x -= sx; y -= sy; S.x[i] = x; S.y[i] = y; break; }   // 跳ね返った: 外へ戻して、次のフレームから新しい向きへ
        }
      }
      if (S.left[i] <= 0 || x * x + y * y > WORLD_R * WORLD_R){
        if (S.ret[i] === 2){   // 行きが終わった: 帰りは威力が上がって戻ってくる
          const g = GEMS[GEM_KEYS[S.gi[i]]];
          S.ret[i] = 1; S.left[i] = 900; S.dmg[i] = Math.max(1, S.dmg[i] * (g.back || 1)); S.last[i] = -1;
        } else {
          gemShotDie(i, now, S.endR[i] > 0);
        }
        break;
      }
    }
  }
}

/* ---------- しばらく残るもの ---------- */
function gemZoneAdd(c, g, mode, fx, x, y, r, life, hz, dmg){
  const Z = gemZones, i = Z.head;
  Z.head = (i + 1) % GEM_ZONE_MAX;
  if (!Z.live[i]) Z.cnt++;
  Z.x[i] = x; Z.y[i] = y; Z.vx[i] = 0; Z.vy[i] = 0; Z.r[i] = r; Z.br[i] = r; Z.left[i] = Z.life[i] = life;
  Z.tick[i] = 0; Z.hz[i] = hz; Z.dmg[i] = dmg; Z.tx[i] = x; Z.ty[i] = y; Z.n[i] = 0; Z.flash[i] = -1e9;
  Z.own[i] = c.id; Z.gi[i] = g.i; Z.fx[i] = fx; Z.mode[i] = mode; Z.live[i] = 1;
  gem.zones++;
  gemFired(g);
  return i;
}
function gemZonesStep(dt, now){
  const Z = gemZones;
  if (!Z.cnt) return;
  for (let i = 0; i < GEM_ZONE_MAX; i++){
    if (!Z.live[i]) continue;
    if ((Z.left[i] -= dt) <= 0){ Z.live[i] = 0; Z.cnt--; continue; }
    Z.x[i] += Z.vx[i] * dt; Z.y[i] += Z.vy[i] * dt;
    const mode = Z.mode[i];
    if (mode === 2 || Z.hz[i] <= 0) continue;
    Z.tick[i] += dt * Z.hz[i];
    if (Z.tick[i] < 1) continue;
    Z.tick[i] -= 1;
    const g = GEMS[GEM_KEYS[Z.gi[i]]], c = SHIPS[Z.own[i]];
    if (mode === 0){   // 竜巻・火: 触れたブロックをけずる
      gemBlast(c, g, Z.x[i], Z.y[i], Z.br[i], Z.dmg[i], now, -1, 1);
    } else if (mode === 1){   // 雷雲: 下のブロックへ雷を 1 本
      if (Z.n[i] > 0){
        Z.n[i]--;
        const j = gemNearCell(Z.tx[i] + (Math.random() - 0.5) * 40, Z.ty[i] + (Math.random() - 0.5) * 40, 60, -1);
        if (j >= 0){
          const jx = gemCX(j), jy = gemCY(j);
          gemArcAdd(GEM_ARC.bolt, Z.x[i], Z.y[i], jx, jy, now);
          gemBlast(c, g, jx, jy, Z.br[i], Z.dmg[i], now, GEM_FX.bolt, 1);
          gemSnd(c, g, "bot/thunder", jx, jy, 0.26, 1.15 + Math.random() * 0.2, now);
          Z.flash[i] = now;
        }
        if (!Z.n[i]) Z.left[i] = Math.min(Z.left[i], 0.45);
      }
    } else if (mode === 3){   // 聖域: 緑の波が脈打つ
      gemBlast(c, g, Z.x[i], Z.y[i], Z.br[i], Z.dmg[i], now, -1, 1);
      gemFxAdd(GEM_FX.shock, Z.x[i], Z.y[i], Z.br[i], now, 520);
      Z.flash[i] = now;
    }
  }
}

/* ---------- 少しあとの爆発 ---------- */
function gemLaterAdd(c, g, x, y, at, r, dmg, fx, bot, shake){
  const L = gemLater, i = L.head;
  L.head = (i + 1) % GEM_LATER_MAX;
  if (!L.live[i]) L.n++;
  L.x[i] = x; L.y[i] = y; L.at[i] = at; L.r[i] = r; L.dmg[i] = dmg; L.own[i] = c.id; L.gi[i] = g.i; L.fx[i] = fx;
  L.bot[i] = bot ? 1 : 0; L.shake[i] = shake || 0; L.live[i] = 1;
}
function gemLaterStep(now){
  const L = gemLater;
  if (!L.n) return;
  for (let i = 0; i < GEM_LATER_MAX; i++){
    if (!L.live[i] || L.at[i] > now) continue;
    L.live[i] = 0; L.n--;
    const g = GEMS[GEM_KEYS[L.gi[i]]], c = SHIPS[L.own[i]];
    gemBlast(c, g, L.x[i], L.y[i], L.r[i], L.dmg[i], now, L.fx[i], L.bot[i]);
    if (L.shake[i] > 0) gemBoom(c, g, L.x[i], L.y[i], L.shake[i], now);
  }
}

/* ========== 機首: 当てたときの効果 (drill.js・gun.js・frost.js・prism.js から) ========== */
function gemNoseHit(c, e, dmg, now, x, y, i){
  if (!gemAnyOn || e.slot !== "nose" || c.docked() || !c.live()) return;
  const bits = GEM_BITS[e.gemI];
  if (!bits) return;
  const T = c.gem, b = c.body;
  // 氷結晶: odds % で氷の花が咲き、まわりへ氷の針が飛ぶ (針が当たったブロックは凍る)
  const ice = GEMS.ice;
  if ((bits & ice.bit) && now >= T[GQ.ice] && Math.random() * 100 < ice.odds){
    T[GQ.ice] = now + 250;
    const j = i >= 0 && cellAlive(i) ? i : gemNearCell(x, y, BS * 1.5, -1);
    if (j >= 0) freezeCell(j, ice.sec);
    gemFxAdd(GEM_FX.bloom, x, y, 18, now, 560);
    const d = gemDmg(dmg, ice), a0 = Math.random() * 6.283;
    for (let k = 0; k < ice.n; k++){
      const s = gemShotAdd(c, ice, x, y, a0 + k * 6.283 / ice.n, ice.speed, ice.range, ice.r, d, 1, GEM_FX.icicle, 0, 0, GEM_FX.bloom);
      gemShots.frz[s] = ice.sec; gemShots.last[s] = j;
    }
    gemCast(ice, x, y, now);
    gemSnd(c, ice, "gun/ice", x, y, 0.32, 1.35, now);
  }
  // 導銅晶: each 回当てるごとに、雷がまわりのブロックへ鎖のように volt 回とび移る
  const cu = GEMS.copper;
  if (bits & cu.bit){
    if (++T[GQ.volt] >= cu.each){
      T[GQ.volt] = 0;
      const d = gemDmg(dmg, cu), n = Math.min(cu.volt, gemChain.length - 1);
      let px = x, py = y, m = 0;
      if (i >= 0) gemChain[m++] = i;
      const m0 = m;
      for (let h = 0; h < n; h++){
        const j = gemNearFree(px, py, cu.hop, m);
        if (j < 0) break;
        gemChain[m++] = j;
        const jx = gemCX(j), jy = gemCY(j);
        gemArcAdd(GEM_ARC.chain, px, py, jx, jy, now);
        gemLaterAdd(c, cu, jx, jy, now + h * 45, BS * 0.55, d, GEM_FX.volt, 0, 0);
        px = jx; py = jy;
      }
      if (m > m0){
        gemFired(cu);
        gemCast(cu, x, y, now);
        gemSnd(c, cu, "volt/zap", x, y, 0.34, 1.2, now);
      } else T[GQ.volt] = cu.each - 1;   // とび移る先が無い: 次に当てたときにまた試す
    }
  }
  // 水脈晶: うねる水流 2 本 (からみ合う。cd 秒に 1 回まで)
  const wa = GEMS.water;
  if ((bits & wa.bit) && now >= T[GQ.water]){
    T[GQ.water] = now + wa.cd * 1000;
    const ox = b.x + Math.cos(b.angle) * 14, oy = b.y + Math.sin(b.angle) * 14, d = gemDmg(dmg, wa);
    for (let s = 0; s < 2; s++){
      const k = gemShotAdd(c, wa, ox, oy, b.angle, wa.speed, wa.range, wa.r, d, 1, GEM_FX.wave, 0, wa.endR, GEM_FX.splash);
      gemShots.mode[k] = 1; gemShots.amp[k] = wa.amp; gemShots.wave[k] = wa.wave; gemShots.ph[k] = s * Math.PI;
    }
    gemCast(wa, ox, oy, now);
    gemSnd(c, wa, "gun/water", b.x, b.y, 0.3, 1.15, now);
  }
  // 星屑晶: 当てた所から虹の光線が 3 本に分かれて突き抜ける
  const cr = GEMS.crystal;
  if ((bits & cr.bit) && now >= T[GQ.beam]){
    T[GQ.beam] = now + cr.cd * 1000;
    const d = gemDmg(dmg, cr);
    let any = false;
    for (let s = -1; s <= 1; s++){
      const a = b.angle + s * cr.spread, ca = Math.cos(a), sa = Math.sin(a);
      let hits = 0, ex = x + ca * cr.reach, ey = y + sa * cr.reach, lastC = i;
      for (let dd = BS * 0.5; dd <= cr.reach && hits < cr.pierce; dd += BS * 0.5){
        const px = x + ca * dd, py = y + sa * dd, gx = w2g(px), gy = w2g(py);
        if (crystalTouch(px, py, 0)){ ex = px; ey = py; break; }
        if (!blockAlive(gx, gy)) continue;
        const j = gy * D + gx;
        if (j === lastC) continue;
        lastC = j; hits++;
        gemLaterAdd(c, cr, gemCX(j), gemCY(j), now + dd * 0.6, BS * 0.5, d, GEM_FX.prism, 0, 0);
        if (hits >= cr.pierce){ ex = px; ey = py; }
      }
      if (hits){ any = true; gemArcAdd(GEM_ARC.prism, x, y, ex, ey, now); }
    }
    if (any){
      gemFired(cr);
      gemCast(cr, x, y, now);
      gemSnd(c, cr, "gun/prism", x, y, 0.28, 1.25, now);
    } else T[GQ.beam] = now + 150;
  }
}

/* ========== 分銅 (岩盤晶): 鎖の先の分銅 2 つが機体のまわりを回ってたたく ========== */
function gemOrbit(c, g, dmg, dt, now, live){
  const T = c.gem, b = c.body, hz = g.hz, d = gemDmg(dmg, g);
  T[GQ.spin] = (T[GQ.spin] + g.spin * dt) % 6.283185;
  T[GQ.weight] = Math.min(T[GQ.weight] + dt, 2 / hz);
  const n = Math.floor(T[GQ.weight] * hz), ho = hitOwn;
  let touch = false;
  hitOwn = c.id;
  for (let s = 0; s < 2; s++){
    const a = T[GQ.spin] + s * Math.PI, px = b.x + Math.cos(a) * g.orbit, py = b.y + Math.sin(a) * g.orbit;
    if (gemCut(px, py, g.r, live ? n : 0, d, now, g.popO)) touch = true;
  }
  hitOwn = ho;
  if (touch && live){
    c.work();
    if (n > 0){ gem.hits += n; gemFired(g); gemSnd(c, g, "hammer/hit", b.x, b.y, 0.22, 1.45, now); }
  }
  if (touch && live) T[GQ.weight] -= n / hz;
  else if (T[GQ.weight] > 1 / hz) T[GQ.weight] = 1 / hz;
}
// 地揺れ (岩盤晶): 分銅を地面へ打ちつけ、衝撃の輪を 3 重に走らせる
function gemQuake(c, g, dmg, now){
  const b = c.body, Q = g.quake, d = gemDmg(dmg, g);
  for (let ring = 0; ring < 3; ring++){
    const n = 5 + ring * 3, rr = Q * (0.32 + ring * 0.34), a0 = Math.random() * 6.283;
    for (let k = 0; k < n; k++){
      const a = a0 + k * 6.283 / n;
      gemLaterAdd(c, g, b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, now + 40 + ring * 110, BS * 0.5, d, ring === 2 ? GEM_FX.gravel : -1, 0, 0);
    }
  }
  gemFxAdd(GEM_FX.quake, b.x, b.y, Q, now, 620);
  gemFxAdd(GEM_FX.shock, b.x, b.y, Q * 0.7, now, 420);
  gemBoom(c, g, b.x, b.y, 0.3, now);
  gemCast(g, b.x, b.y, now);
  gemSnd(c, g, "hammer/hit", b.x, b.y, 0.36, 0.7, now);
  gemFired(g);
}

/* ========== 船 1 つの宝石 (機首・両翼・機体) ========== */
function gemShipStep(c, dt, now){
  if (!c.active() || c.docked()) return;   // 宇宙基地では出さない (大水晶を削らない)
  const b = c.body, eq = c.eq(), live = c.live(), T = c.gem;
  const nose = EQUIPS[eq.nose], wing = EQUIPS[eq.wing], ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  // --- 機首: 砂利晶 (双ドリルが飛び出す。前にブロックがあるとき) ---
  if (nose && GEM_BITS[nose.gemI] && gemOn(nose, GEMS.gravel)){
    const g = GEMS.gravel;
    if ((T[GQ.bit] -= dt) <= 0){
      if (live && gemAimed(b.x, b.y, b.angle, g.range)){
        T[GQ.bit] = g.cd;
        const d = gemDmg(weaponDmg(nose), g);
        for (let s = -1; s <= 1; s += 2){
          const px = b.x + ca * g.reach - sa * g.side * s, py = b.y + sa * g.reach + ca * g.side * s;
          gemShotAdd(c, g, px, py, b.angle - s * 0.05, g.speed, g.range, g.r, d, g.pierce, GEM_FX.bit, 0, g.endR, GEM_FX.gravel);
        }
        gemCast(g, b.x + ca * g.reach, b.y + sa * g.reach, now);
        gemSnd(c, g, "bomb/throw", b.x, b.y, 0.3, 1.6, now);
      } else T[GQ.bit] = 0.25;
    }
  }
  // --- 両翼 ---
  if (wing && GEM_BITS[wing.gemI]){
    const wd = weaponDmg(wing), bits = GEM_BITS[wing.gemI];
    const le = GEMS.leaves, be = GEMS.bedrock, sn = GEMS.snow, sd = GEMS.sand, co = GEMS.coral;
    // 翠葉晶: 両翼から葉の手裏剣が飛び、近くのブロックを追いかける
    if ((bits & le.bit) && (T[GQ.edge] -= dt) <= 0){
      const j = live ? gemNearCell(b.x, b.y, le.home, -1) : -1;
      if (j >= 0){
        T[GQ.edge] = le.cd;
        const d = gemDmg(wd, le);
        for (let k = 0; k < le.n; k++){
          const s = k % 2 ? 1 : -1, px = b.x + ca * le.at - sa * le.side * s, py = b.y + sa * le.at + ca * le.side * s;
          const i = gemShotAdd(c, le, px, py, b.angle + s * 0.9, le.speed, le.range, le.r, d, le.pierce, GEM_FX.leaf, 0, 0, GEM_FX.lash);
          gemShots.mode[i] = 2; gemShots.home[i] = le.home;
        }
        gemCast(le, b.x, b.y, now);
        gemSnd(c, le, "blade/swing", b.x, b.y, 0.3, 1.35, now);
      } else T[GQ.edge] = 0.4;
    }
    // 岩盤晶: 分銅が回ってたたき、ときどき地を揺らす
    if (bits & be.bit){
      gemOrbit(c, be, wd, dt, now, live);
      if ((T[GQ.quake] -= dt) <= 0){
        if (live && gemNearCell(b.x, b.y, be.quake * 0.8, -1) >= 0){ T[GQ.quake] = be.cd; gemQuake(c, be, wd, now); }
        else T[GQ.quake] = 0.5;
      }
    }
    // 砂塵晶: 砂の竜巻が前へ進む
    if ((bits & sd.bit) && (T[GQ.sand] -= dt) <= 0){
      if (live && gemAimed(b.x, b.y, b.angle, sd.range)){
        T[GQ.sand] = sd.cd;
        const z = gemZoneAdd(c, sd, 0, GEM_FX.tornado, b.x + ca * 22, b.y + sa * 22, sd.r, sd.sec, sd.hz, gemDmg(wd, sd));
        gemZones.vx[z] = ca * sd.speed; gemZones.vy[z] = sa * sd.speed; gemZones.br[z] = sd.r * 0.85;
        gemCast(sd, b.x + ca * 22, b.y + sa * 22, now);
        gemSnd(c, sd, "gun/sand", b.x, b.y, 0.36, 0.75, now);
      } else T[GQ.sand] = 0.4;
    }
    // 珊瑚晶: 珊瑚の大輪が突き抜けて飛び、泡を引いて戻る
    if ((bits & co.bit) && (T[GQ.coral] -= dt) <= 0){
      if (live && gemAimed(b.x, b.y, b.angle, co.reach)){
        T[GQ.coral] = co.cd;
        const i = gemShotAdd(c, co, b.x, b.y, b.angle, co.speed, co.reach, co.r, gemDmg(wd, co), 99, GEM_FX.coral, 0, 0, -1, true);
        gemShots.tr[i] = GEM_FX.bubbles + 1;
        gemCast(co, b.x, b.y, now);
        gemSnd(c, co, "gun/coral", b.x, b.y, 0.34, 1, now);
      } else T[GQ.coral] = 0.4;
    }
    // 霜花晶: 雪玉が転がり、当てるたびに大きくなる
    if ((bits & sn.bit) && (T[GQ.snow] -= dt) <= 0){
      if (live && gemAimed(b.x, b.y, b.angle, sn.range)){
        T[GQ.snow] = sn.cd;
        const i = gemShotAdd(c, sn, b.x, b.y, b.angle, sn.speed, sn.range, sn.r, gemDmg(wd, sn), sn.pierce, GEM_FX.snow, 1, sn.endR, GEM_FX.snowpop);
        gemShots.mode[i] = 4; gemShots.grow[i] = sn.grow; gemShots.rmax[i] = sn.rmax;
        gemCast(sn, b.x, b.y, now);
        gemSnd(c, sn, "gun/snow", b.x, b.y, 0.32, 1, now);
      } else T[GQ.snow] = 0.4;
    }
  }
  // --- 機体 (自機とサブ機の全部に効く。オプションには効かない = 自機の分と重ねない) ---
  if (!GEM_HULL_BIT || c.opt) return;
  const ref = gemRef(c), H = GEM_HULL_BIT;
  // 炭火晶: 高速移動の噴射が後ろを焼き、燃える火の跡を残す
  const cl = GEMS.coal;
  if ((H & cl.bit) && b.boosting){
    const hz = cl.hz, px = b.x - ca * cl.back, py = b.y - sa * cl.back;
    T[GQ.flame] = Math.min(T[GQ.flame] + dt, 2 / hz);
    const n = Math.floor(T[GQ.flame] * hz);
    if (n > 0){
      T[GQ.flame] -= n / hz;
      gemFxAdd(GEM_FX.flame, px, py, cl.r, now, 300, b.angle + Math.PI);
      if (gemBlast(c, cl, px, py, cl.r, gemDmg(ref, cl), now, -1)) gem.hits += n - 1;
    }
    if ((T[GQ.fire] -= dt) <= 0 && live){
      T[GQ.fire] = cl.fire;
      gemZoneAdd(c, cl, 0, GEM_FX.fire, px, py, cl.r, cl.fsec, 3, gemDmg(ref, cl));
    }
  } else if (T[GQ.flame] > 0) T[GQ.flame] = 0;
  // 堅岩晶: 体当たりで削り、ときどき衝撃波
  const st = GEMS.stone;
  if (H & st.bit){
    const hz = st.hz;
    T[GQ.ram] = Math.min(T[GQ.ram] + dt, 2 / hz);
    T[GQ.wave] -= dt;
    const n = Math.floor(T[GQ.ram] * hz);
    if (n > 0){
      T[GQ.ram] -= n / hz;
      if (gemBlast(c, st, b.x, b.y, st.r, gemDmg(ref, st), now, GEM_FX.crush)){
        gem.hits += n - 1;
        if (T[GQ.wave] <= 0){
          T[GQ.wave] = st.cd;
          const W = st.wave, a0 = Math.random() * 6.283, d = gemDmg(ref, st);
          for (let k = 0; k < 8; k++){
            const a = a0 + k * 0.785;
            gemLaterAdd(c, st, b.x + Math.cos(a) * W * 0.62, b.y + Math.sin(a) * W * 0.62, now + 90, BS * 0.6, d, -1, 1, 0);
          }
          gemFxAdd(GEM_FX.shock, b.x, b.y, W, now, 480);
          gemBoom(c, st, b.x, b.y, 0.28, now);
          gemCast(st, b.x, b.y, now);
          gemSnd(c, st, "hammer/hit", b.x, b.y, 0.32, 0.62, now);
        }
      }
    }
  }
  // 若草晶: 止まっている間、耐久が少しずつ戻り、まわりのブロックから草の刃が芽吹く
  const gr = GEMS.grass;
  if ((H & gr.bit) && live && !b.moving){
    shipHeal(c, gr.heal * dt);
    if (!c.id && Math.random() < dt * 2) gemFxAdd(GEM_FX.heal, b.x, b.y, 22, now, 520);
    gemFired(gr);
    if ((T[GQ.grass] -= dt) <= 0){
      T[GQ.grass] = gr.cd;
      const d = gemDmgH(ref, gr);
      let m = 0;
      for (let k = 0; k < gr.n; k++){
        const j = gemPickCell(b.x, b.y, gr.range);
        if (j < 0) continue;
        gemLaterAdd(c, gr, gemCX(j), gemCY(j), now + 120 + k * 80, BS * 0.55, d, GEM_FX.sprout, 1, 0);
        m++;
      }
      if (m){ gemCast(gr, b.x, b.y, now); gemSnd(c, gr, "blade/slice", b.x, b.y, 0.24, 1.6, now); }
      else T[GQ.grass] = 0.5;
    }
  }
  // 蔦晶: 蔦の鞭がまわりのブロックを打つ (吸引範囲を広げるのは自機だけ: gemVineStep)
  const vi = GEMS.vine;
  if ((H & vi.bit) && live && (T[GQ.vine] -= dt) <= 0){
    T[GQ.vine] = vi.cd;
    const d = gemDmgH(ref, vi);
    let m = 0;
    for (let k = 0; k < vi.n; k++){
      const j = gemPickCell(b.x, b.y, vi.range);
      if (j < 0) continue;
      const jx = gemCX(j), jy = gemCY(j);
      gemArcAdd(GEM_ARC.vine, b.x, b.y, jx, jy, now);
      gemLaterAdd(c, vi, jx, jy, now + 110, BS * 0.55, d, GEM_FX.lash, 1, 0);
      m++;
    }
    if (m){ gemFired(vi); gemSnd(c, vi, "blade/swing", b.x, b.y, 0.26, 0.85, now); }
    else T[GQ.vine] = 0.5;
  }
  // 古代晶: 古代の紋が浮かび、まわりのブロックから石の柱が突き上げる
  const ru = GEMS.ruin;
  if ((H & ru.bit) && live && (T[GQ.ruin] -= dt) <= 0){
    T[GQ.ruin] = ru.cd;
    const d = gemDmgH(ref, ru);
    let m = 0;
    for (let k = 0; k < ru.n; k++){
      const j = gemPickCell(b.x, b.y, ru.range);
      if (j < 0) continue;
      const jx = gemCX(j), jy = gemCY(j);
      gemFxAdd(GEM_FX.cast, jx, jy, ru.r * 1.2, now, 460);
      gemLaterAdd(c, ru, jx, jy, now + 420 + k * 90, ru.r, d, GEM_FX.pillar, 1, 0.22);
      m++;
    }
    if (m){ gemFired(ru); gemSnd(c, ru, "fossil/scrape", b.x, b.y, 0.3, 0.8, now); }
    else T[GQ.ruin] = 0.6;
  }
  // 星核晶: 星核の衛星が機体のまわりを回り、近くのブロックへ金の光線を撃つ
  const cc = GEMS.core;
  if (H & cc.bit){
    T[GQ.coreSpin] = (T[GQ.coreSpin] + 2.4 * dt) % 6.283185;
    if (live && (T[GQ.core] -= dt) <= 0){
      const sx = b.x + Math.cos(T[GQ.coreSpin]) * cc.orbit, sy = b.y + Math.sin(T[GQ.coreSpin]) * cc.orbit;
      const j = gemNearCell(sx, sy, cc.range, -1);
      if (j >= 0){
        T[GQ.core] = cc.cd;
        const jx = gemCX(j), jy = gemCY(j);
        gemArcAdd(GEM_ARC.laser, sx, sy, jx, jy, now);
        gemBlast(c, cc, jx, jy, BS * 0.55, gemDmgH(ref, cc), now, GEM_FX.laser, 1);
        gemFired(cc);
        gemSnd(c, cc, "gun/prism", sx, sy, 0.2, 1.7, now);
      } else T[GQ.core] = 0.4;
    }
  }
  // 虹光晶: 虹の橋が遠くのブロックへ架かり、着いた所ではじける
  const ir = GEMS.iris;
  if ((H & ir.bit) && live && (T[GQ.iris] -= dt) <= 0){
    let j = -1;
    for (let t = 0; t < 3 && j < 0; t++){
      const a = Math.random() * 6.283, dd = ir.range * (0.55 + Math.random() * 0.45);
      j = gemNearCell(b.x + Math.cos(a) * dd, b.y + Math.sin(a) * dd, BS * 2, -1);
    }
    if (j >= 0){
      T[GQ.iris] = ir.cd;
      const jx = gemCX(j), jy = gemCY(j);
      gemArcAdd(GEM_ARC.rainbow, b.x, b.y, jx, jy, now);
      gemLaterAdd(c, ir, jx, jy, now + 330, ir.r, gemDmgH(ref, ir), GEM_FX.rainbow, 1, 0.24);
      gemFired(ir);
      gemCast(ir, b.x, b.y, now);
      gemSnd(c, ir, "charged", b.x, b.y, 0.3, 1.35, now);
    } else T[GQ.iris] = 0.6;
  }
  // 鉄芯晶: 空から鉄の杭が降りそそいで突き刺さる
  const fe = GEMS.iron;
  if ((H & fe.bit) && live && (T[GQ.iron] -= dt) <= 0){
    T[GQ.iron] = fe.cd;
    const d = gemDmgH(ref, fe);
    let m = 0;
    for (let k = 0; k < fe.n; k++){
      const j = gemPickCell(b.x, b.y, fe.range);
      if (j < 0) continue;
      const jx = gemCX(j), jy = gemCY(j), l = Math.hypot(jx, jy) || 1, ux = jx / l, uy = jy / l;
      const sx = jx + ux * fe.sky + (Math.random() - 0.5) * 30, sy = jy + uy * fe.sky + (Math.random() - 0.5) * 30;
      const i = gemShotAdd(c, fe, sx, sy, Math.atan2(jy - sy, jx - sx), fe.speed * (0.85 + k * 0.1), fe.sky + 60, fe.r, d, fe.pierce, GEM_FX.stake, 0, 0, GEM_FX.stakehit);
      gemShots.bot[i] = 1;
      m++;
    }
    if (m){ gemCast(fe, b.x, b.y, now); gemSnd(c, fe, "bomb/throw", b.x, b.y, 0.26, 0.7, now); }
    else T[GQ.iron] = 0.6;
  }
  // 粘土晶: 跳ねる土玉を撃つ
  const cy = GEMS.clay;
  if ((H & cy.bit) && live && (T[GQ.clay] -= dt) <= 0){
    if (gemAimed(b.x, b.y, b.angle, cy.range * 0.6)){
      T[GQ.clay] = cy.cd;
      const i = gemShotAdd(c, cy, b.x + ca * 12, b.y + sa * 12, b.angle, cy.speed, cy.range, cy.r, gemDmgH(ref, cy), cy.bounce + 1, GEM_FX.clay, 0, 14, GEM_FX.claypop);
      gemShots.mode[i] = 3; gemShots.bot[i] = 1;
      gemCast(cy, b.x + ca * 12, b.y + sa * 12, now);
      gemSnd(c, cy, "bomb/throw", b.x, b.y, 0.26, 1.25, now);
    } else T[GQ.clay] = 0.4;
  }
  // 年輪晶: 前の地面に根の槍が次々に突き出す
  const wo = GEMS.wood;
  if ((H & wo.bit) && live && (T[GQ.wood] -= dt) <= 0){
    const d = gemDmgH(ref, wo);
    let m = 0;
    for (let k = 1; k <= wo.n; k++){
      const px = b.x + ca * wo.step * k, py = b.y + sa * wo.step * k;
      const j = gemNearCell(px, py, BS * 0.9, -1);
      if (j < 0) continue;
      gemLaterAdd(c, wo, gemCX(j), gemCY(j), now + 60 + k * 70, wo.r, d, GEM_FX.root, 1, k === wo.n ? 0.16 : 0);
      m++;
    }
    if (m){ T[GQ.wood] = wo.cd; gemFired(wo); gemCast(wo, b.x + ca * wo.step, b.y + sa * wo.step, now); gemSnd(c, wo, "fossil/scrape", b.x, b.y, 0.3, 1.25, now); }
    else T[GQ.wood] = 0.4;
  }
  // 封泥晶: 泥の砲弾を打ち上げ、落ちた所で大きくはじける
  const mu = GEMS.mud;
  if ((H & mu.bit) && live && (T[GQ.mud] -= dt) <= 0){
    const j = gemNearCell(b.x, b.y, mu.range * 0.6, -1);
    if (j >= 0){
      T[GQ.mud] = mu.cd;
      const dx = gemCX(j) - b.x, dy = gemCY(j) - b.y, dl = Math.hypot(dx, dy) || 1, l = Math.hypot(b.x, b.y) || 1;
      const a = Math.atan2(dy / dl + b.y / l * 0.9, dx / dl + b.x / l * 0.9);   // 狙う向きと空の向きのあいだへ打ち上げる
      const i = gemShotAdd(c, mu, b.x, b.y, a, mu.speed, mu.range, mu.r, gemDmgH(ref, mu), 1, GEM_FX.mud, 1, mu.endR, GEM_FX.mudpop);
      gemShots.bot[i] = 1;
      gemCast(mu, b.x, b.y, now);
      gemSnd(c, mu, "bomb/throw", b.x, b.y, 0.3, 0.8, now);
    } else T[GQ.mud] = 0.5;
  }
}

/* ========== ボットの宝石 (game/bot.js の updateOneBot から。耐久は使わない) ========== */
function gemBotStep(b, c, e, live, dt, now){
  if (!gemAnyOn || c.docked() || !live) return;
  const bits = GEM_BITS[e.gemI];
  if (!bits) return;
  const T = b.gm, dmg = weaponDmg(e) || gemRef(c);
  // 浮雲晶: 狙ったブロックの上に雷雲がわき、雷を次々に落とす
  const cl = GEMS.cloud;
  if ((bits & cl.bit) && (T[GQB.bolt] -= dt) <= 0){
    const j = gemNearCell(b.x, b.y, cl.range, -1);
    if (j >= 0){
      T[GQB.bolt] = cl.cd;
      const jx = gemCX(j), jy = gemCY(j), l = Math.hypot(jx, jy) || 1;
      const z = gemZoneAdd(c, cl, 1, GEM_FX.cloud, jx + jx / l * cl.sky, jy + jy / l * cl.sky, 24, cl.n * 0.3 + 0.9, 1 / 0.3, gemDmg(dmg, cl));
      gemZones.tx[z] = jx; gemZones.ty[z] = jy; gemZones.n[z] = cl.n; gemZones.br[z] = cl.r; gemZones.tick[z] = 0.4;
      gemCast(cl, b.x, b.y, now);
    } else T[GQB.bolt] = 0.4;
  }
  // 花蜜晶: ボットのまわりに花吹雪が舞って切る (落とし物を吸い込むのは game/drops.js の gemBotSuck)
  const fl = GEMS.flower;
  if ((bits & fl.bit) && (T[GQB.petal] -= dt) <= 0){
    if (gemNearCell(b.x, b.y, fl.r, -1) >= 0){
      T[GQB.petal] = fl.cd;
      gemBlast(c, fl, b.x, b.y, fl.r, gemDmg(dmg, fl), now, GEM_FX.petals, true);
      gemFxAdd(GEM_FX.petals, b.x, b.y, fl.r * 0.7, now, 700);
      gemFired(fl);
      gemCast(fl, b.x, b.y, now);
      gemSnd(c, fl, "blade/slice", b.x, b.y, 0.24, 1.4, now);
    } else T[GQB.petal] = 0.5;
  }
  // 腐葉晶: 狙ったブロックから土の大あごが生えて、2 度かみつく
  const hu = GEMS.humus;
  if ((bits & hu.bit) && (T[GQB.bite] -= dt) <= 0){
    const j = gemNearCell(b.x, b.y, hu.range, -1);
    if (j >= 0){
      T[GQB.bite] = hu.cd;
      const jx = gemCX(j), jy = gemCY(j), d = gemDmg(dmg, hu);
      gemZoneAdd(c, hu, 2, GEM_FX.jaws, jx, jy, hu.r, 0.62, 0, 0);
      gemLaterAdd(c, hu, jx, jy, now + 170, hu.r, d, GEM_FX.gravel, 1, 0.12);
      gemLaterAdd(c, hu, jx, jy, now + 430, hu.r, d, GEM_FX.gravel, 1, 0.12);
      gemSnd(c, hu, "bot/munch", jx, jy, 0.34, 0.85, now);
    } else T[GQB.bite] = 0.4;
  }
  // 太古晶: 古代の獣の霊が突進し、ブロックを突き抜けて、最後にはじける
  const fo = GEMS.fossil;
  if ((bits & fo.bit) && (T[GQB.ghost] -= dt) <= 0){
    const j = gemNearCell(b.x, b.y, fo.range * 0.5, -1);
    if (j >= 0){
      T[GQB.ghost] = fo.cd;
      const a = Math.atan2(gemCY(j) - b.y, gemCX(j) - b.x);
      const i = gemShotAdd(c, fo, b.x, b.y, a, fo.speed, fo.range, fo.r, gemDmg(dmg, fo), fo.pierce, GEM_FX.beast, 0, fo.endR, GEM_FX.bones);
      gemShots.bot[i] = 1;
      gemCast(fo, b.x, b.y, now);
      gemSnd(c, fo, "fossil/bite", b.x, b.y, 0.34, 0.85, now);
    } else T[GQB.ghost] = 0.6;
  }
}
// そのボットの装備に「落とし物も拾う」の宝石 (花蜜晶) が挿してあるか → 吸い込む範囲 (0 = 無い。game/drops.js)
const gemBotSuck = e => e && GEM_BITS[e.gemI] && gemOn(e, GEMS.flower) ? GEMS.flower.suck : 0;
// 花蜜晶のおかげでボットが落とし物を拾った (game/drops.js の dropColAdd から)
const gemSucked = () => { gemFired(GEMS.flower); };

/* ========== ボムの宝石 (game/bomb.js から) ========== */
const GEM_SPORE = { poisonSec: GEMS.mushroom.sec, poisonHz: GEMS.mushroom.hz };   // 毒の雲の持ち (sporeAdd が読む)
// 1 度にまくボムに足す数 (土塊晶)
function gemBombCount(e){
  if (!gemAnyOn || !e || !GEM_BITS[e.gemI] || !gemOn(e, GEMS.soil)) return 0;
  gemFired(GEMS.soil);
  return GEMS.soil.count;
}
// ボムが爆発した (bombBoom の終わりに)
function gemBombBoom(c, e, x, y, dmg, rad, now){
  if (!gemAnyOn || !e || !c.live()) return;
  const bits = GEM_BITS[e.gemI];
  if (!bits || insideBase(x, y)) return;   // 宇宙基地の中では出さない
  // 土塊晶: 爆発のまわりの地面から岩のとげが輪になって突き出す
  const so = GEMS.soil;
  if (bits & so.bit){
    const d = gemDmg(dmg, so), rr = rad * so.ring, a0 = Math.random() * 6.283;
    for (let k = 0; k < so.n; k++){
      const a = a0 + k * 6.283 / so.n;
      gemLaterAdd(c, so, x + Math.cos(a) * rr, y + Math.sin(a) * rr, now + 70 + k * 45, BS * 0.6, d, GEM_FX.crater, 1, k === so.n - 1 ? 0.2 : 0);
    }
    gemCast(so, x, y, now);
    gemSnd(c, so, "hammer/hit", x, y, 0.3, 0.8, now);
  }
  // 胞子晶: 毒のキノコ雲が立ちのぼり、毒の胞子が残る (装甲を無視する)
  const mu = GEMS.mushroom;
  if (bits & mu.bit){
    sporeAdd(x, y, rad, gemDmg(dmg, mu), c.id, GEM_SPORE, 0, 0);
    const l = Math.hypot(x, y) || 1, z = gemZoneAdd(c, mu, 2, GEM_FX.shroom, x, y, rad * 1.1, 1.8, 0, 0);
    gemZones.vx[z] = x / l * 24; gemZones.vy[z] = y / l * 24;
    gemSnd(c, mu, "bomb/spore", x, y, 0.36, 0.85, now);
  }
  // 蜜果晶: 種が打ち上がり、花火になってはじける
  const fr = GEMS.fruit;
  if (bits & fr.bit){
    const up = Math.atan2(y, x);
    for (let k = 0; k < fr.n; k++){
      const a = up + (fr.n > 1 ? (k / (fr.n - 1) - 0.5) * 2.4 : 0) + (Math.random() - 0.5) * 0.3;
      gemShotAdd(c, fr, x + Math.cos(a) * 4, y + Math.sin(a) * 4, a, fr.speed, fr.range, fr.r, gemDmg(dmg, fr), 1, GEM_FX.seed, 1, fr.endR, GEM_FX.firework);
    }
    gemCast(fr, x, y, now);
    gemSnd(c, fr, "bomb/fruit", x, y, 0.4, 1.2, now);
  }
  // 苔生晶: 苔の灯がともり (中の船の耐久が戻る: game/moss.js)、緑の波が脈打ってまわりをけずる
  const mo = GEMS.moss;
  if (bits & mo.bit){
    mossPlant(x, y, mo.r, mo.sec, mo.heal, 1, 0, false);
    gemZoneAdd(c, mo, 3, GEM_FX.sanctum, x, y, mo.r * 1.4, mo.wave, mo.hz, gemDmg(dmg, mo));
    gemCast(mo, x, y, now);
    gemSnd(c, mo, "bomb/moss", x, y, 0.4, 1.1, now);
  }
}

/* ========== 機体の宝石のうち、船ごとではないもの ========== */
// 蔦晶: cd 秒ごとに蔦が伸びて、吸引範囲が k 倍になる (GEM_VINE_SEC 秒)。game/drops.js の dropColSet が gemMagK を掛ける
const GEM_VINE_SEC = 0.7;
let gemMagK = 1;
function gemVineStep(dt, now){
  const g = GEMS.vine;
  if (!(GEM_HULL_BIT & g.bit)){ gem.vineOn = 0; gemMagK = 1; return; }
  if (gem.vineOn > 0){
    gem.vineOn -= dt;
    gemMagK = gem.vineOn > 0 ? g.k : 1;
    return;
  }
  gemMagK = 1;
  if (base.docked || rescue.on) return;
  gem.vineT -= dt;
  if (gem.vineT > 0) return;
  gem.vineT = g.cd;
  gem.vineOn = GEM_VINE_SEC;
  gemMagK = g.k;
  gemFired(g);
  // 伸びた蔦を見せる: 広がった範囲で止まっている山のうち、近い 3 つへ
  const R = dropMagR() * g.k, D_ = drops;
  let shown = 0;
  if (D_.n){
    const cx0 = dropChunkC(player.x - R), cx1 = dropChunkC(player.x + R), cy0 = dropChunkC(player.y - R), cy1 = dropChunkC(player.y + R);
    for (let cy = cy0; cy <= cy1 && shown < 3; cy++) for (let cx = cx0; cx <= cx1 && shown < 3; cx++){
      for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0 && shown < 3; j = D_.nx[j]){
        const dx = D_.x[j] - player.x, dy = D_.y[j] - player.y, d2 = dx * dx + dy * dy;
        if (d2 > R * R || d2 < dropMagR() * dropMagR()) continue;
        gemArcAdd(GEM_ARC.vine, player.x, player.y, D_.x[j], D_.y[j], now);
        shown++;
      }
    }
  }
  if (shown) sfxAt("blade/swing", player.x, player.y, 0.24, 0.8);
}
/* 古代晶: 1 回の出撃に 1 度だけ、耐久が尽きても救難にならずに耐える (game/cargo.js の updateCargo から)。
   耐えたら true (そのぶんの耐久が戻る)。次の出撃まで (宇宙基地に入港するまで) もう使えない */
function gemWard(now){
  const g = GEMS.ruin;
  if (!(GEM_HULL_BIT & g.bit) || !gem.ward) return false;
  gem.ward = 0; gem.wards++;
  gemFired(g);
  state.hp = g.hp;
  energy.debt = 0;
  gemFxAdd(GEM_FX.ward, player.x, player.y, 38, now, 760);
  gemFxAdd(GEM_FX.cast, player.x, player.y, 30, now, 700);
  showCallout("gem", "gem", "古代の守り", g.hp);   // ui/callout.js
  sfx("fossil/wake", 0.7, 1.2);
  hitPunch(player.x, player.y, 0.5);
  return true;
}

/* ---------- 毎フレーム (game/loop.js から) ---------- */
function updateGem(dt, now){
  if (base.docked) gem.ward = 1;   // 入港したら、古代の守りがまた使える
  if (gemAnyOn){
    for (let s = 0; s < SHIPS.length; s++) gemShipStep(SHIPS[s], dt, now);
    gemVineStep(dt, now);
  } else gemMagK = 1;
  // 飛んでいるもの・残るもの・少しあとの爆発は、宝石を外しても最後まで (入港した船の分は当てない)
  gemShotsStep(dt, now);
  gemZonesStep(dt, now);
  gemLaterStep(now);
}
gemLoad();   // セーブを整えて、作り置きの表を作る (data/gem.js)
