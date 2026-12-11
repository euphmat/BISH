"use strict";
/* =========================================================
   game/gem.js - 宝石 (ジェム) の働き (ユーザーの指示: 素材を壊すと超低確率で手に入り、部位ごとに専用の効果)

   数字はすべて data/gem.js の GEMS。絵は js/svg/gems.js・js/svg/gem-fx.js、描画は js/render/gem-fx.js、挿す画面は js/ui/gem.js
   - **手に入り方** (gemRoll。game/drill.js の breakBlock から): その素材を every 個 (虹光晶で短く) 掘るごとに必ず 1 つ出る。
     出る所だけ乱数でばらす (GEM_JITTER) ので、遊んでいる体感は「超低確率でふいに出た」。落とし物として飛び散る (game/drops.js の spawnGemDrop)
   - **豪華な演出** (ユーザーの指示): 出た瞬間は 光の球・回る光条・きらめき・走る輪と、大きな宝石がゆっくり昇る (gemBorns → render/gem-fx.js の drawGemBorn)。
     強い手ごたえ (hitPunch) と画面の揺れ・素材の色のかけら・音を 3 つ重ねる。拾うと 画面のまん中に札 (ui/gem.js の gemGetCard)。
     手に入れた宝石の一覧は 素材の画面の「宝石」のタブ (ui/mats-modal.js)
   - **効果** は 5 つの部位ごと: 機首・両翼 = 挿した武器に別の得意技を足す / ボット = そのボットに / ボム = 爆発に / 機体 = 船そのものに。
     威力はどれも「挿した装備の威力 × pct %」(機体は その船のいちばん強い武器)。整数 1 以上 (ダメージのきまり)
   - 当てるのは gemCut / gemBlast だけ (装甲・地圧・凍ったブロックは cellDmg がみる)。耐久が尽きた船は当てない。
     当たったら撃った船を「掘っている」にする (耐久の減る速さは変わらない)。**ボットの宝石は耐久を使わない** (work しない)
   - **大水晶は削らない** (共鳴を使わない。覚醒の追加効果・遺跡のゴーレムと同じ)。宇宙基地に入港している間は何も出さない
   - 飛ぶもの (gemShots)・見た目 (gemFx)・線 (gemArcs) は型付き配列のリング。毎フレーム配列もオブジェクトも作らない
   - 船ごとの時計は c.gem (GQ の番号。game/sub.js が gemMake で作る)、ボットごとは b.gm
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
const GEM_SHOT_MAX = 96, GEM_FX_MAX = 64, GEM_ARC_MAX = 24;
// 飛ぶもの: 水の弾・砂の弾・戻る刃・雪玉・化石の影・種。ret = 1 なら船へ戻っている (珊瑚晶)
const gemShots = {
  x: new Float32Array(GEM_SHOT_MAX), y: new Float32Array(GEM_SHOT_MAX), vx: new Float32Array(GEM_SHOT_MAX), vy: new Float32Array(GEM_SHOT_MAX),
  left: new Float32Array(GEM_SHOT_MAX), r: new Float32Array(GEM_SHOT_MAX), dmg: new Int32Array(GEM_SHOT_MAX), spin: new Float32Array(GEM_SHOT_MAX),
  own: new Uint8Array(GEM_SHOT_MAX), gi: new Uint8Array(GEM_SHOT_MAX), fx: new Uint8Array(GEM_SHOT_MAX), pierce: new Uint8Array(GEM_SHOT_MAX),
  grav: new Uint8Array(GEM_SHOT_MAX), ret: new Uint8Array(GEM_SHOT_MAX),
  endR: new Float32Array(GEM_SHOT_MAX), endDmg: new Int32Array(GEM_SHOT_MAX), endFx: new Int8Array(GEM_SHOT_MAX),
  last: new Int32Array(GEM_SHOT_MAX), live: new Uint8Array(GEM_SHOT_MAX), n: 0, head: 0,
};
// 見た目だけ: 広がって消える絵 と 線 (雷・光・蔦)
const gemFx = { x: new Float32Array(GEM_FX_MAX), y: new Float32Array(GEM_FX_MAX), r: new Float32Array(GEM_FX_MAX), a: new Float32Array(GEM_FX_MAX),
                dur: new Float32Array(GEM_FX_MAX), at: new Float64Array(GEM_FX_MAX).fill(-1e9), fx: new Uint8Array(GEM_FX_MAX), head: 0, last: -1e9 };
const gemArcs = { x0: new Float32Array(GEM_ARC_MAX), y0: new Float32Array(GEM_ARC_MAX), x1: new Float32Array(GEM_ARC_MAX), y1: new Float32Array(GEM_ARC_MAX),
                  at: new Float64Array(GEM_ARC_MAX).fill(-1e9), typ: new Uint8Array(GEM_ARC_MAX), head: 0, last: -1e9 };
const GEM_ARC_MS = 260;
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
/* 見た目の番号 (render/gem-fx.js の GEM_FX_ART と同じ並び)。もとの装備と同じ絵は使い回す */
const GEM_FX = { shine: 0, drop: 1, splash: 2, ice: 3, beam: 4, grain: 5, puff: 6, coral: 7, snow: 8, snowpop: 9,
                 bolt: 10, bite: 11, ghost: 12, seed: 13, pop: 14, flame: 15, crush: 16, heal: 17, ward: 18 };
const gemHitO = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };   // cutCircle が書く接点
// 点検用の数 (check.js。fired = 宝石ごとに効果が出た数)
const gem = { rolled: 0, got: 0, born: 0, hits: 0, shots: 0, blasts: 0, vineOn: 0, vineT: 0, ward: 1, wards: 0, sndAt: -1e9, fired: new Uint32Array(GEM_N) };
const gemFired = g => { gem.fired[g.i]++; };
// 船ごとの時計 (game/sub.js の船が持つ c.gem)
const GQ = { water: 0, beam: 1, volt: 2, sand: 3, coral: 4, snow: 5, flame: 6, ram: 7, bit: 8, edge: 9, weight: 10, spin: 11 };
const gemMake = () => new Float64Array(12);
// ボットごとの時計 (game/bot.js の b.gm)
const GQB = { bolt: 0, bite: 1, ghost: 2 };
const gemBotMake = () => new Float64Array(3);

function gemClear(){
  gemShots.live.fill(0); gemShots.n = 0;
  gemBorns.at.fill(-1e9); gemBorns.last = -1e9;
  gem.vineOn = gem.vineT = 0; gem.ward = 1;
  for (const c of SHIPS){ c.gem.fill(0); for (const b of c.bots) b.gm.fill(0); }
}

/* ---------- 当てる ---------- */
// 円に 1 回当てる。**大水晶は削らない** (共鳴を使わない)。当たったら true
function gemCut(x, y, r, n, dmg, now, pop){
  if (crystalTouch(x, y, r)) return false;
  return cutCircle(x, y, r, n, dmg, now, gemHitO, x, y, pop);
}
// 見た目を足す
function gemFxAdd(fx, x, y, r, now, dur){
  const F = gemFx, k = F.head;
  F.head = (k + 1) % GEM_FX_MAX;
  F.x[k] = x; F.y[k] = y; F.r[k] = r; F.a[k] = Math.random() * 6.283; F.dur[k] = dur || 380; F.at[k] = F.last = now; F.fx[k] = fx;
}
// 線 (typ: 0 = 雷 / 1 = 光 / 2 = 蔦)
function gemArcAdd(typ, x0, y0, x1, y1, now){
  const A = gemArcs, k = A.head;
  A.head = (k + 1) % GEM_ARC_MAX;
  A.x0[k] = x0; A.y0[k] = y0; A.x1[k] = x1; A.y1[k] = y1; A.at[k] = A.last = now; A.typ[k] = typ;
}
/* 船 c の宝石 g の爆発: 半径 r に触れたブロック全部に dmg を 1 回。bot = ボットの効果 (耐久を使わない) */
function gemBlast(c, g, x, y, r, dmg, now, fx, bot){
  const live = c.live(), ho = hitOwn;
  hitOwn = c.id;
  const hit = gemCut(x, y, r, live ? 1 : 0, dmg, now, g.popO) && live;
  hitOwn = ho;
  if (hit && !bot) c.work();
  if (fx >= 0) gemFxAdd(fx, x, y, r, now);
  gem.blasts++;
  if (hit) gemFired(g);
  return hit;
}
// 威力 (挿した装備の威力 × pct %。1 以上の整数)
const gemDmg = (dmg, g) => Math.max(1, Math.round(dmg * (g.pct || 100) / 100));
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

/* ---------- 飛ぶもの ---------- */
function gemShotAdd(c, g, x, y, a, speed, range, r, dmg, pierce, fx, grav, endR, endFx, ret){
  const S = gemShots, i = S.head;
  S.head = (i + 1) % GEM_SHOT_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * speed; S.vy[i] = Math.sin(a) * speed;
  S.left[i] = range; S.r[i] = r; S.dmg[i] = dmg; S.spin[i] = Math.random() * 6;
  S.own[i] = c.id; S.gi[i] = g.i; S.fx[i] = fx; S.pierce[i] = Math.max(1, pierce); S.grav[i] = grav ? 1 : 0; S.ret[i] = ret ? 2 : 0;
  S.endR[i] = endR || 0; S.endDmg[i] = endR ? dmg : 0; S.endFx[i] = endFx === undefined ? -1 : endFx;
  S.last[i] = -1; S.live[i] = 1;
  gem.shots++;
  gemFired(g);
}
function gemShotDie(i, now, blast){
  const S = gemShots, g = GEMS[GEM_KEYS[S.gi[i]]], c = SHIPS[S.own[i]];
  S.live[i] = 0; S.n--;
  if (blast && S.endR[i] > 0) gemBlast(c, g, S.x[i], S.y[i], S.endR[i], S.endDmg[i], now, S.endFx[i]);
  else if (S.endFx[i] >= 0) gemFxAdd(S.endFx[i], S.x[i], S.y[i], S.r[i] * 1.6, now, 240);
}
// ブロックに入った: 半径 r に 1 回。当たれる数を使いきったら止まる
function gemShotHit(i, now){
  const S = gemShots, g = GEMS[GEM_KEYS[S.gi[i]]], c = SHIPS[S.own[i]], live = c.live(), ho = hitOwn;
  hitOwn = S.own[i];
  const hit = gemCut(S.x[i], S.y[i], S.r[i], live ? 1 : 0, S.dmg[i], now, g.popO);
  hitOwn = ho;
  if (hit && live) c.work();
  if (S.ret[i]) return;   // 戻る刃は突き抜ける (帰りに当て直す)
  if (--S.pierce[i] <= 0) gemShotDie(i, now, true);
}
function gemShotsStep(dt, now){
  const S = gemShots;
  if (!S.n) return;
  for (let i = 0; i < GEM_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    let vx = S.vx[i], vy = S.vy[i], x = S.x[i], y = S.y[i];
    if (S.grav[i]){ const l = Math.hypot(x, y) || 1; vx -= x / l * DROP_GRAV * dt; vy -= y / l * DROP_GRAV * dt; }
    if (S.ret[i] === 1){   // 船へ戻る (珊瑚晶)
      const b = SHIPS[S.own[i]].body, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(vx, vy) || 1;
      vx = dx / d * sp; vy = dy / d * sp;
      if (d < 20){ gemShotDie(i, now, false); continue; }
    }
    S.vx[i] = vx; S.vy[i] = vy;
    const dist = Math.hypot(vx, vy) * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = vx * dt / steps, sy = vy * dt / steps, sl = dist / steps;
    S.spin[i] += dt * 12;
    for (let k = 0; k < steps; k++){
      x += sx; y += sy; S.left[i] -= sl;
      S.x[i] = x; S.y[i] = y;
      const gx = w2g(x), gy = w2g(y);
      if (blockAlive(gx, gy)){
        const ci = gy * D + gx;
        if (ci !== S.last[i]){ S.last[i] = ci; gemShotHit(i, now); if (!S.live[i]) break; }
      }
      if (S.left[i] <= 0 || x * x + y * y > WORLD_R * WORLD_R){
        if (S.ret[i] === 2){   // 行きが終わった: 帰りは威力が上がって戻ってくる
          const g = GEMS[GEM_KEYS[S.gi[i]]];
          S.ret[i] = 1; S.left[i] = 900; S.dmg[i] = Math.max(1, S.dmg[i] * (g.back || 1)); S.last[i] = -1;
        } else {
          gemShotDie(i, now, S.last[i] >= 0);
        }
        break;
      }
    }
  }
}

/* ========== 機首: 当てたときの効果 (drill.js・gun.js・frost.js・prism.js から) ========== */
function gemNoseHit(c, e, dmg, now, x, y, i){
  if (!gemAnyOn || e.slot !== "nose" || c.docked() || !c.live()) return;
  const bits = GEM_BITS[e.gemI];
  if (!bits) return;
  const T = c.gem, b = c.body;
  // 氷結晶: 当てた所が odds % で凍る (凍ったブロックにはどの武器も 1.5 倍: game/frost.js)
  const ice = GEMS.ice;
  if ((bits & ice.bit) && Math.random() * 100 < ice.odds){
    // 当てたブロックが砕けていたら、すぐ近くのブロックが凍る
    const j = i >= 0 && cellAlive(i) ? i : gemNearCell(x, y, BS * 1.5, -1);
    if (j >= 0){
      freezeCell(j, ice.sec);
      gemFxAdd(GEM_FX.ice, x, y, 10, now, 300);
      gemFired(ice);
    }
  }
  // 導銅晶: each 回当てるごとに、同じ素材のつながりへ電気が走る (game/volt.js)
  const cu = GEMS.copper;
  if (bits & cu.bit){
    if (++T[GQ.volt] >= cu.each){
      // 当てたブロックが砕けていたら、すぐ近くの生きたブロックから走らせる (届くブロックが無い間は溜めたまま)
      const j = i >= 0 && cellAlive(i) && ORIG[i] !== LIQ ? i : gemNearCell(x, y, BS * 1.5, -1);
      if (j >= 0 && ORIG[j] !== LIQ){ T[GQ.volt] = 0; voltFire(c, e, j, ORIG[j], dmg, now, cu); gemFired(cu); }
      else T[GQ.volt] = cu.each;
    }
  }
  // 水脈晶: 水の弾が 1 発おまけで飛ぶ (cd 秒に 1 回まで)
  const wa = GEMS.water;
  if ((bits & wa.bit) && now >= T[GQ.water]){
    T[GQ.water] = now + wa.cd * 1000;
    gemShotAdd(c, wa, b.x + Math.cos(b.angle) * 14, b.y + Math.sin(b.angle) * 14, b.angle, wa.speed, wa.range, wa.r,
               gemDmg(dmg, wa), 1, GEM_FX.drop, 0, wa.endR, GEM_FX.splash);
    sfxAt("gun/water", b.x, b.y, c.id ? 0.18 : 0.3, 1.3);
  }
  // 星屑晶: 当てた所から光が近くの別のブロックへ跳ね返る
  const cr = GEMS.crystal;
  if ((bits & cr.bit) && now >= T[GQ.beam]){
    const j = gemNearCell(x, y, cr.reach, i);
    if (j >= 0){
      T[GQ.beam] = now + cr.cd * 1000;
      const jx = g2w(j % D) + BS / 2, jy = g2w((j / D) | 0) + BS / 2;
      gemArcAdd(1, x, y, jx, jy, now);
      gemBlast(c, cr, jx, jy, BS * 0.5, gemDmg(dmg, cr), now, GEM_FX.beam);
    }
  }
}
// (x, y) から r 以内で、セル skip ではない生きたブロック (いちばん近いもの。無ければ -1)
function gemNearCell(x, y, r, skip){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  let best = -1, bd = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    if (j === skip) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}

/* ========== 付いた小さな武器 (小ドリル・小さな刃・分銅) ========== */
// 機体の (fw, ±side) の円を 1 秒に hz 回。hitCount / hitSpend と同じ溜め方
function gemPair(c, g, dmg, fw, side, qi, dt, now, live){
  const T = c.gem, b = c.body, hz = g.hz, d = gemDmg(dmg, g);
  T[qi] = Math.min(T[qi] + dt, 2 / hz);
  const n = Math.floor(T[qi] * hz), ca = Math.cos(b.angle), sa = Math.sin(b.angle), ho = hitOwn;
  let touch = false;
  hitOwn = c.id;
  for (let s = -1; s <= 1; s += 2){
    const px = b.x + ca * fw - sa * side * s, py = b.y + sa * fw + ca * side * s;
    if (gemCut(px, py, g.r, live ? n : 0, d, now, g.popO)) touch = true;
  }
  hitOwn = ho;
  if (touch && live){ c.work(); if (n > 0){ gem.hits += n; gemFired(g); } }
  if (touch && live) T[qi] -= n / hz;
  else if (T[qi] > 1 / hz) T[qi] = 1 / hz;
}
// 鎖の先の分銅 2 つが機体のまわりを回る (岩盤晶)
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
    if (n > 0){ gem.hits += n; gemFired(g); if (!c.id && now - gem.sndAt > 110){ gem.sndAt = now; sfxAt("hammer/hit", b.x, b.y, 0.22, 1.45); } }
  }
  if (touch && live) T[GQ.weight] -= n / hz;
  else if (T[GQ.weight] > 1 / hz) T[GQ.weight] = 1 / hz;
}

/* ========== 船 1 つの宝石 (機首・両翼・機体) ========== */
function gemShipStep(c, dt, now){
  if (!c.active() || c.docked()) return;   // 宇宙基地では出さない (大水晶を削らない)
  const b = c.body, eq = c.eq(), live = c.live(), T = c.gem;
  const nose = EQUIPS[eq.nose], wing = EQUIPS[eq.wing];
  // --- 機首: 砂利晶 (小ドリル) ---
  if (nose && GEM_BITS[nose.gemI]){
    const g = GEMS.gravel;
    if (gemOn(nose, g)) gemPair(c, g, weaponDmg(nose), g.reach, g.side, GQ.bit, dt, now, live);
  }
  // --- 両翼 ---
  if (wing && GEM_BITS[wing.gemI]){
    const wd = weaponDmg(wing), bits = GEM_BITS[wing.gemI];
    const le = GEMS.leaves, be = GEMS.bedrock, sa = GEMS.sand, co = GEMS.coral, sn = GEMS.snow;
    if (bits & le.bit) gemPair(c, le, wd, le.at, le.side, GQ.edge, dt, now, live);
    if (bits & be.bit) gemOrbit(c, be, wd, dt, now, live);
    // 砂塵晶: はじける弾
    if (bits & sa.bit){
      T[GQ.sand] -= dt;
      if (T[GQ.sand] <= 0 && live){
        const s = Math.random() < 0.5 ? 1 : -1, ca = Math.cos(b.angle), sb = Math.sin(b.angle);
        const ox = b.x + ca * 4 - sb * 11 * s, oy = b.y + sb * 4 + ca * 11 * s;
        if (gemAimed(ox, oy, b.angle, sa.range)){
          T[GQ.sand] = sa.cd;
          gemShotAdd(c, sa, ox, oy, b.angle, sa.speed, sa.range, sa.r, gemDmg(wd, sa), 1, GEM_FX.grain, 0, sa.endR, GEM_FX.puff);
          sfxAt("gun/sand", b.x, b.y, c.id ? 0.2 : 0.34, 1.2);
        }
      }
    }
    // 珊瑚晶: 戻る刃
    if (bits & co.bit){
      T[GQ.coral] -= dt;
      if (T[GQ.coral] <= 0 && live && gemAimed(b.x, b.y, b.angle, co.reach)){
        T[GQ.coral] = co.cd;
        gemShotAdd(c, co, b.x, b.y, b.angle, co.speed, co.reach, co.r, gemDmg(wd, co), 99, GEM_FX.coral, 0, 0, -1, true);
        sfxAt("gun/coral", b.x, b.y, c.id ? 0.2 : 0.34, 1.25);
      }
    }
    // 霜花晶: 雪玉 (星の中心へ落ちながら転がる)
    if (bits & sn.bit){
      T[GQ.snow] -= dt;
      if (T[GQ.snow] <= 0 && live && gemAimed(b.x, b.y, b.angle, sn.range)){
        T[GQ.snow] = sn.cd;
        gemShotAdd(c, sn, b.x, b.y, b.angle, sn.speed, sn.range, sn.r, gemDmg(wd, sn), 3, GEM_FX.snow, 1, sn.endR, GEM_FX.snowpop);
        sfxAt("gun/snow", b.x, b.y, c.id ? 0.2 : 0.32, 1.2);
      }
    }
  }
  // --- 機体 (自機とサブ機の全部に効く) ---
  if (!GEM_HULL_BIT) return;
  const ref = gemRef(c);
  // 炭火晶: 高速移動の噴射が後ろを焼き削る
  const co2 = GEMS.coal;
  if ((GEM_HULL_BIT & co2.bit) && b.boosting){
    const hz = co2.hz;
    T[GQ.flame] = Math.min(T[GQ.flame] + dt, 2 / hz);
    const n = Math.floor(T[GQ.flame] * hz);
    if (n > 0){
      T[GQ.flame] -= n / hz;
      const px = b.x - Math.cos(b.angle) * co2.back, py = b.y - Math.sin(b.angle) * co2.back;
      if (gemBlast(c, co2, px, py, co2.r, gemDmg(ref, co2), now, GEM_FX.flame)) gem.hits += n;
    }
  } else if (T[GQ.flame] > 0) T[GQ.flame] = 0;
  // 堅岩晶: 体当たりで削る
  const st = GEMS.stone;
  if (GEM_HULL_BIT & st.bit){
    const hz = st.hz;
    T[GQ.ram] = Math.min(T[GQ.ram] + dt, 2 / hz);
    const n = Math.floor(T[GQ.ram] * hz);
    if (n > 0){
      T[GQ.ram] -= n / hz;
      if (gemBlast(c, st, b.x, b.y, st.r, gemDmg(ref, st), now, GEM_FX.crush)) gem.hits += n;
    }
  }
  // 若草晶: 止まっている間、耐久が少しずつ戻る
  const gr = GEMS.grass;
  if ((GEM_HULL_BIT & gr.bit) && live && !b.moving){
    shipHeal(c, gr.heal * dt);
    if (!c.id && Math.random() < dt * 2) gemFxAdd(GEM_FX.heal, b.x, b.y, 22, now, 520);
    gemFired(gr);
  }
}

/* ========== ボットの宝石 (game/bot.js の updateOneBot から。耐久は使わない) ========== */
function gemBotStep(b, c, e, live, dt, now){
  if (!gemAnyOn || c.docked() || !live) return;
  const bits = GEM_BITS[e.gemI];
  if (!bits) return;
  const T = b.gm, dmg = weaponDmg(e) || gemRef(c);
  // 浮雲晶: 空から雷を落とす
  const cl = GEMS.cloud;
  if (bits & cl.bit){
    T[GQB.bolt] -= dt;
    if (T[GQB.bolt] <= 0){
      const j = gemNearCell(b.x, b.y, cl.range, -1);
      if (j >= 0){
        T[GQB.bolt] = cl.cd;
        const jx = g2w(j % D) + BS / 2, jy = g2w((j / D) | 0) + BS / 2, l = Math.hypot(jx, jy) || 1;
        gemArcAdd(0, jx + jx / l * cl.sky, jy + jy / l * cl.sky, jx, jy, now);
        gemBlast(c, cl, jx, jy, cl.r, gemDmg(dmg, cl), now, GEM_FX.bolt, true);
        sfxAt("bot/thunder", jx, jy, c.id ? 0.2 : 0.34, 1.15);
      } else T[GQB.bolt] = 0.4;
    }
  }
  // 腐葉晶: かじりついて削る
  const hu = GEMS.humus;
  if (bits & hu.bit){
    const hz = hu.hz;
    T[GQB.bite] = Math.min(T[GQB.bite] + dt, 2 / hz);
    const n = Math.floor(T[GQB.bite] * hz);
    if (n > 0){
      const j = gemNearCell(b.x, b.y, hu.r * 2, -1);
      if (j >= 0){
        T[GQB.bite] -= n / hz;
        const jx = g2w(j % D) + BS / 2, jy = g2w((j / D) | 0) + BS / 2, ho = hitOwn;
        hitOwn = c.id;
        if (gemCut(jx, jy, hu.r, n, gemDmg(dmg, hu), now, hu.popO)){ gem.hits += n; gemFired(hu); gemFxAdd(GEM_FX.bite, jx, jy, 12, now, 300); }
        hitOwn = ho;
      } else if (T[GQB.bite] > 1 / hz) T[GQB.bite] = 1 / hz;
    }
  }
  // 太古晶: 化石の影がわき、ブロックを突き抜けて消える
  const fo = GEMS.fossil;
  if (bits & fo.bit){
    T[GQB.ghost] -= dt;
    if (T[GQB.ghost] <= 0){
      const a = Math.atan2(c.body.y - b.y, c.body.x - b.x) + Math.PI;
      if (gemAimed(b.x, b.y, a, fo.range)){
        T[GQB.ghost] = fo.cd;
        gemShotAdd(c, fo, b.x, b.y, a, fo.speed, fo.range, fo.r, gemDmg(dmg, fo), fo.pierce, GEM_FX.ghost, 0, 0, -1);
        sfxAt("fossil/flap", b.x, b.y, c.id ? 0.2 : 0.3, 0.9);
      } else T[GQB.ghost] = 0.6;
    }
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
  // 胞子晶: 毒の雲が残る (装甲を無視する)
  const mu = GEMS.mushroom;
  if (bits & mu.bit){ sporeAdd(x, y, rad, gemDmg(dmg, mu), c.id, GEM_SPORE, 0, 0); gemFired(mu); }
  // 蜜果晶: 種が飛び散る
  const fr = GEMS.fruit;
  if (bits & fr.bit){
    const up = Math.atan2(y, x);
    for (let k = 0; k < fr.n; k++){
      const a = up + (fr.n > 1 ? (k / (fr.n - 1) - 0.5) * 2.4 : 0) + (Math.random() - 0.5) * 0.3;
      gemShotAdd(c, fr, x + Math.cos(a) * 4, y + Math.sin(a) * 4, a, fr.speed, fr.range, fr.r, gemDmg(dmg, fr), 1, GEM_FX.seed, 1, fr.endR, GEM_FX.pop);
    }
    sfxAt("bomb/seed", x, y, c.id ? 0.3 : 0.5, 1.15);
  }
  // 苔生晶: 小さな苔の灯がともる (中の船の耐久が戻る: game/moss.js)
  const mo = GEMS.moss;
  if (bits & mo.bit){ mossPlant(x, y, mo.r, mo.sec, mo.heal, 1, 0, false); gemFired(mo); sfxAt("bomb/moss", x, y, c.id ? 0.3 : 0.5, 1.2); }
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
        gemArcAdd(2, player.x, player.y, D_.x[j], D_.y[j], now);
        shown++;
      }
    }
  }
  if (!shown) gemArcAdd(2, player.x, player.y, player.x + Math.cos(player.angle) * R * 0.7, player.y + Math.sin(player.angle) * R * 0.7, now);
  sfxAt("blade/swing", player.x, player.y, 0.3, 0.85);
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
  showCallout("gem", "gem", "古代の守り", g.hp);   // ui/callout.js
  sfx("fossil/wake", 0.7, 1.2);
  hitPunch(player.x, player.y, 0.5);
  return true;
}

/* ---------- 毎フレーム (game/loop.js から) ---------- */
function updateGem(dt, now){
  if (base.docked) gem.ward = 1;   // 入港したら、古代の守りがまた使える
  if (!gemAnyOn){ gemMagK = 1; return; }
  for (let s = 0; s < SHIPS.length; s++) gemShipStep(SHIPS[s], dt, now);
  gemVineStep(dt, now);
  gemShotsStep(dt, now);
}
gemLoad();   // セーブを整えて、作り置きの表を作る (data/gem.js)
