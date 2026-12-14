"use strict";
/* =========================================================
   game/sword.js - 剣の働き (ユーザーの指示: はじまりの星の激レア鉱石を砕くと剣が出る。剣は自機・サブ機・オプションに付けられ、さまざまな効果)

   数字は data/sword.js の SWORDS。絵は js/svg/sword.js、描画は js/render/sword.js、装備画面の枠は js/ui/sword.js
   - 激レア鉱石を砕く (game/drill.js の breakBlock → oreBroke): その鉱石の剣が飛び散る (落とし物 DROP_SWORD + 番号。宝石と同じく上へ跳ね上がる)。
     見つけた瞬間は宝石と同じ豪華な演出 (光の球・光条・輪・大きな絵が昇る: render/gem-fx.js の drawGemBorn を剣の絵で)。
     拾うと積み荷ではなく持ち物 (state.swords) へ。手に入れるほど ★ が上がって強くなる。画面のまん中に札 (ui/sword.js)
   - 振る (swordStep): 剣を付けた船は、届く所にむき出しのブロックがあると 1 秒に hz 回振る (前に何も無ければ振らない)。
       薙ぎ払い = 前の扇 / 突き = 前へまっすぐ / 回転斬り = まわり全部 / 連撃 = 前を速く / 飛ぶ斬撃 = 三日月の刃が飛んで突き抜ける (swShots)
     当てるのは届く所のブロック全部に 1 回ずつ (重ねて当てない)。装甲・地圧・凍ったブロックは cellDmg (蝕は装甲を無視する)
   - 属性の効果は、いちばん切っ先に近いブロック (飛ぶ斬撃は当たったブロック) に:
       鋭 = 威力が高い (表) / 炎 = 当てた所が燃え続ける (swZones) / 氷 = 凍らせる (game/frost.js の freezeCell) /
       雷 = まわりのブロックへ跳ぶ / 蝕 = 装甲を無視する (表の popO.pierce) / 震 = 少しあとに地面が揺れて爆ぜる (swLater)
   - きまりはほかの武器と同じ: 耐久が尽きた船・入港している船は振らない (大水晶を削らない)・当たったら振った船を「掘っている」にする
     (耐久の減る速さは変わらない)。燃える所・揺れて爆ぜる所は 残るもの なので耐久を使わない。ダメージは 1 以上の整数
   - リングはどれも型付き配列 (毎フレーム配列もオブジェクトも作らない)
   ========================================================= */

const SW_SHOT_MAX = 32, SW_ZONE_MAX = 32, SW_LATER_MAX = 32, SW_FX_MAX = 64, SW_HIT_MEM = 6;
const SWING_MS = 260;   // 振る絵の長さ (render/sword.js)
// 点検用の数 (check.js。fired = 剣ごとに当たった数)
const sword = { swings: 0, hits: 0, ores: 0, got: 0, shots: 0, burns: 0, freezes: 0, chains: 0, quakes: 0, fired: new Uint32Array(SWORD_N) };
// 船ごと (SHIPS の番号): 次に振れるまでの秒 / 振った時刻 / 振った向き / 振る側 (薙ぎ払い・連撃は左右に振り分ける)
const swCd = new Float32Array(SHIP_ID_MAX), swAt = new Float64Array(SHIP_ID_MAX).fill(-1e9), swA = new Float32Array(SHIP_ID_MAX), swSide = new Int8Array(SHIP_ID_MAX).fill(1);
// 飛ぶ斬撃。mem = 当てたセル (同じブロックに重ねて当てない)
const swShots = { x: new Float32Array(SW_SHOT_MAX), y: new Float32Array(SW_SHOT_MAX), vx: new Float32Array(SW_SHOT_MAX), vy: new Float32Array(SW_SHOT_MAX),
  left: new Float32Array(SW_SHOT_MAX), dmg: new Int32Array(SW_SHOT_MAX), own: new Uint8Array(SW_SHOT_MAX), si: new Uint8Array(SW_SHOT_MAX),
  pierce: new Uint8Array(SW_SHOT_MAX), a: new Float32Array(SW_SHOT_MAX), mem: new Int32Array(SW_SHOT_MAX * SW_HIT_MEM).fill(-1),
  live: new Uint8Array(SW_SHOT_MAX), n: 0, head: 0 };
// 燃える所 (炎)
const swZones = { x: new Float32Array(SW_ZONE_MAX), y: new Float32Array(SW_ZONE_MAX), left: new Float32Array(SW_ZONE_MAX), tick: new Float32Array(SW_ZONE_MAX),
  dmg: new Int32Array(SW_ZONE_MAX), own: new Uint8Array(SW_ZONE_MAX), si: new Uint8Array(SW_ZONE_MAX), live: new Uint8Array(SW_ZONE_MAX), n: 0, head: 0 };
// 少しあとに爆ぜる所 (震)
const swLater = { x: new Float32Array(SW_LATER_MAX), y: new Float32Array(SW_LATER_MAX), at: new Float64Array(SW_LATER_MAX), dmg: new Int32Array(SW_LATER_MAX),
  own: new Uint8Array(SW_LATER_MAX), si: new Uint8Array(SW_LATER_MAX), live: new Uint8Array(SW_LATER_MAX), n: 0, head: 0 };
/* 見た目だけ: typ 0 = 薙ぎ払いの弧 / 1 = 突きの線 / 2 = 回転の輪 / 3 = 連撃の弧 / 4 = 揺れの輪 / 5 = 雷 (x1, y1 まで) / 6 = 燃え上がる火 / 7 = 鉱石が砕けた光 */
const swFx = { x: new Float32Array(SW_FX_MAX), y: new Float32Array(SW_FX_MAX), x1: new Float32Array(SW_FX_MAX), y1: new Float32Array(SW_FX_MAX),
  a: new Float32Array(SW_FX_MAX), r: new Float32Array(SW_FX_MAX), side: new Int8Array(SW_FX_MAX), at: new Float64Array(SW_FX_MAX).fill(-1e9),
  dur: new Float32Array(SW_FX_MAX), typ: new Uint8Array(SW_FX_MAX), si: new Uint8Array(SW_FX_MAX), head: 0, last: -1e9 };
const SW_FX_MS = 700;   // いちばん長い見た目
const swChain = new Int32Array(SW_VOLT.n + 2);
const swPick = { i: -1, d: 0 };   // 当てたブロックのうち切っ先にいちばん近いもの

function swFxAdd(typ, si, x, y, a, r, dur, now, side, x1, y1){
  const F = swFx, k = F.head;
  F.head = (k + 1) % SW_FX_MAX;
  F.typ[k] = typ; F.si[k] = si; F.x[k] = x; F.y[k] = y; F.a[k] = a; F.r[k] = r; F.dur[k] = dur; F.at[k] = F.last = now;
  F.side[k] = side || 1; F.x1[k] = x1 || 0; F.y1[k] = y1 || 0;
}
function swordClear(){
  swShots.live.fill(0); swShots.n = 0; swShots.mem.fill(-1);
  swZones.live.fill(0); swZones.n = 0;
  swLater.live.fill(0); swLater.n = 0;
  swFx.at.fill(-1e9); swFx.last = -1e9;
  swCd.fill(0); swAt.fill(-1e9);
}

/* ---------- 激レア鉱石を砕いた (game/drill.js の breakBlock から) ---------- */
function oreBroke(si, x, y, now){
  const s = SWORDS[SWORD_KEYS[si]];
  if (!s) return;
  sword.ores++;
  spawnGemDrop(x, y, 0, now, DROP_SWORD + si);   // 宝石と同じく上へ跳ね上がる (game/drops.js)
  swFxAdd(7, si, x, y, 0, BS * 1.4, 900, now);
  gemFxAdd(GEM_FX.shine, x, y, 30, now, 700);
  if (!state.fxLow) for (let q = 0; q < 3; q++) spawnSparks(x, y, MAT_ID.crystal, now, q * 2.094);
  hitPunch(x, y, 1.8);
  hitShake(x, y, 0.6, now);
  sfxAt("crystal/chip", x, y, 0.9, 0.9);
  sfxAt("discover", x, y, 0.9, 1.05, 0.06);
  sfxAt("awaken", x, y, 0.55, 1.2, 0.14);
}

/* 剣を拾った (game/drops.js の dropColAdd から。積み荷ではなく持ち物 state.swords へ・積載量を使わない) */
function swordGot(si, n, x, y, now){
  const k = SWORD_KEYS[si];
  if (!k) return n;
  const st0 = swordStar(k), first = swordHave(k) === 0;
  state.swords[k] = swordHave(k) + n;
  sword.got += n;
  const up = !first && swordStar(k) !== st0;
  // はじめての剣: 自機に剣が無ければ、そのまま付ける (付け替えは装備画面で)
  if (first && !swordOf("main")) swordPut(k, "main");
  panelDirty = true;
  swFxAdd(7, si, x, y, 0, BS * 1.8, 900, now);
  gemFxAdd(GEM_FX.shine, x, y, 34, now, 760);
  if (typeof swordGetCard === "function") swordGetCard(SWORDS[k], n, up);   // 画面のまん中の札 (ui/sword.js)
  hitPunch(x, y, 1);
  sfx("pickup_rare", 1, 1.15);
  sfx("awaken", 0.6, 1.05, 0, 0.06);
  sfx("blade/swing", 0.7, 0.8, 0, 0.16);
  return n;
}

/* ---------- 威力 ---------- */
// 付けている船のいちばん強い武器 (無ければ段ごとの下限 × 自機のレベル) × pct % × ★。1 以上の整数
const swordDmg = (c, s) => Math.max(1, Math.round(Math.max(gemRef(c), lvDmg(SW_TIER_BASE[s.tier])) * swordPct(s) / 100));

/* 船の位置 (bx, by)・向き a から届く所のブロックに当てる (probe = 当てずに、あるかだけ見る)。
   形: 薙ぎ払い・連撃 = 扇 (開き arc) / 突き = 前へ幅 1 ブロックの帯 / 回転斬り = まわりの円。当てた数を返す。切っ先にいちばん近いブロックは swPick */
function swArea(c, s, bx, by, a, dmg, now, probe){
  const R = s.reach, mo = s.mo, ca = Math.cos(a), sa = Math.sin(a), half = BS * 0.5;
  const arc = mo === "slash" ? s.arc : mo === "combo" ? 0.62 : 0;
  const tx = bx + ca * R * 0.8, ty = by + sa * R * 0.8;
  const gx0 = w2g(bx - R - half), gx1 = w2g(bx + R + half), gy0 = w2g(by - R - half), gy1 = w2g(by + R + half);
  let n = 0;
  swPick.i = -1; swPick.d = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const cx = g2w(gx) + half, cy = g2w(gy) + half, dx = cx - bx, dy = cy - by, d = Math.hypot(dx, dy);
    if (d > R + half) continue;
    if (mo === "thrust"){
      const t = dx * ca + dy * sa, p = Math.abs(dy * ca - dx * sa);
      if (t < -half || p > half * 1.15) continue;
    } else if (arc){
      let da = Math.atan2(dy, dx) - a;
      da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(da) > arc + Math.atan2(half, Math.max(d, 1))) continue;
    }
    const i = gy * D + gx;
    if (probe) return 1;
    const pd = (cx - tx) * (cx - tx) + (cy - ty) * (cy - ty);
    if (pd < swPick.d){ swPick.d = pd; swPick.i = i; }
    damageBlock(i, cellDmg(dmg, i, s.popO.pierce), now, s.popO);
    n++;
  }
  return n;
}
// (x, y) のまわり r に触れたブロック全部に dmg を 1 回 (燃える所・爆ぜる所・飛ぶ斬撃)。mem = 当てたことのあるセルの並び (省くと見ない)
function swRing(s, x, y, r, dmg, now, mem, m0){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r), r2 = r * r;
  let n = 0;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS);
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r2) continue;
    const i = gy * D + gx;
    if (mem){
      let seen = false;
      for (let q = 0; q < SW_HIT_MEM; q++) if (mem[m0 + q] === i){ seen = true; break; }
      if (seen) continue;
      for (let q = SW_HIT_MEM - 1; q > 0; q--) mem[m0 + q] = mem[m0 + q - 1];
      mem[m0] = i;
    }
    damageBlock(i, cellDmg(dmg, i, s.popO.pierce), now, s.popO);
    n++;
  }
  return n;
}

/* ---------- 属性の効果 (当てたブロック i・その中心 x, y) ---------- */
function swElem(c, s, i, x, y, dmg, now){
  switch (s.el){
    case "flame": {   // 当てた所が燃え続ける (残るもの = 耐久を使わない)
      const Z = swZones, k = Z.head;
      Z.head = (k + 1) % SW_ZONE_MAX;
      if (!Z.live[k]) Z.n++;
      Z.x[k] = x; Z.y[k] = y; Z.left[k] = SW_BURN.sec; Z.tick[k] = 1 / SW_BURN.hz; Z.dmg[k] = Math.max(1, Math.round(dmg * SW_BURN.pct / 100));
      Z.own[k] = c.id; Z.si[k] = s.i; Z.live[k] = 1;
      sword.burns++;
      return;
    }
    case "frost":   // 凍らせる (凍ったブロックには、どの武器も 1.5 倍: data/planet.js の cellDmg)
      if (cellAlive(i)){ freezeCell(i, SW_FREEZE); sword.freezes++; }
      return;
    case "volt": {   // 雷がまわりのブロックへ跳ぶ
      const vd = Math.max(1, Math.round(dmg * SW_VOLT.pct / 100));
      let n = 0, px = x, py = y;
      swChain[n++] = i;
      for (let h = 0; h < SW_VOLT.n; h++){
        const j = swNearFree(px, py, SW_VOLT.hop * BS, n);
        if (j < 0) break;
        swChain[n++] = j;
        const jx = gemCX(j), jy = gemCY(j);
        damageBlock(j, cellDmg(vd, j, false), now, s.popO);
        swFxAdd(5, s.i, px, py, 0, 0, 260, now, 1, jx, jy);
        px = jx; py = jy;
        sword.chains++;
      }
      if (n > 1) sfxAt("volt/zap", x, y, c.id ? 0.25 : 0.45, 1.3);
      return;
    }
    case "amber": {   // 少しあとに地面が揺れて爆ぜる (残るもの = 耐久を使わない)
      const L = swLater, k = L.head;
      L.head = (k + 1) % SW_LATER_MAX;
      if (!L.live[k]) L.n++;
      L.x[k] = x; L.y[k] = y; L.at[k] = now + SW_QUAKE.ms; L.dmg[k] = Math.max(1, Math.round(dmg * SW_QUAKE.pct / 100));
      L.own[k] = c.id; L.si[k] = s.i; L.live[k] = 1;
      return;
    }
  }
}
// (x, y) から r 以内で、まだ跳んでいない生きたブロック (swChain の先頭 n 個は除く。いちばん近いもの。無ければ −1)
function swNearFree(x, y, r, n){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  let best = -1, bd = r * r;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    let used = false;
    for (let q = 0; q < n; q++) if (swChain[q] === j){ used = true; break; }
    if (used) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}

/* ---------- 振る (船 1 つ) ---------- */
function swordStep(c, dt, now){
  const si = SWORD_ON[c.id];
  if (si < 0 || !c.active() || c.docked()) return;   // 宇宙基地では振らない (大水晶を削らない)
  const id = c.id;
  if ((swCd[id] -= dt) > 0) return;
  if (!c.live()){ swCd[id] = 0.3; return; }
  const s = SWORDS[SWORD_KEYS[si]], b = c.body, a = b.angle;
  // 届く所に当てる物があるか (何も無い所では振らない。飛ぶ斬撃は前 4 ブロックまでを見る)
  const has = s.mo === "wave" ? gemAimed(b.x, b.y, a, BS * 4) : swArea(c, s, b.x, b.y, a, 0, now, true) > 0;
  if (!has){ swCd[id] = 0.2; return; }
  swCd[id] = 1 / s.hz;
  swAt[id] = now; swA[id] = a; swSide[id] = -swSide[id];
  sword.swings++;
  const dmg = swordDmg(c, s), ho = hitOwn;
  hitOwn = id;
  if (s.mo === "wave"){   // 三日月の刃が飛ぶ (当てるのは swordShotsStep)
    const S = swShots, k = S.head;
    S.head = (k + 1) % SW_SHOT_MAX;
    if (!S.live[k]) S.n++;
    const x = b.x + Math.cos(a) * BS * 0.6, y = b.y + Math.sin(a) * BS * 0.6;
    S.x[k] = x; S.y[k] = y; S.vx[k] = Math.cos(a) * s.speed; S.vy[k] = Math.sin(a) * s.speed; S.a[k] = a;
    S.left[k] = s.reach; S.dmg[k] = dmg; S.own[k] = id; S.si[k] = s.i; S.pierce[k] = s.pierce; S.live[k] = 1;
    S.mem.fill(-1, k * SW_HIT_MEM, (k + 1) * SW_HIT_MEM);
    sword.shots++;
    swFxAdd(0, s.i, b.x, b.y, a, s.reach * 0.12 + BS, 200, now, swSide[id]);
  } else {
    const n = swArea(c, s, b.x, b.y, a, dmg, now, false);
    if (n > 0){
      sword.hits += n; sword.fired[s.i]++;
      c.work();
      const i = swPick.i;
      if (i >= 0) swElem(c, s, i, gemCX(i), gemCY(i), dmg, now);
    }
    const typ = s.mo === "thrust" ? 1 : s.mo === "spin" ? 2 : s.mo === "combo" ? 3 : 0;
    swFxAdd(typ, s.i, b.x, b.y, a, s.reach, typ === 2 ? 320 : SWING_MS, now, swSide[id]);
  }
  hitOwn = ho;
  if (now - swordSndAt[id] > 90){
    swordSndAt[id] = now;
    sfxAt("blade/swing", b.x, b.y, id ? 0.22 : 0.5, s.mo === "combo" ? 1.5 : s.mo === "spin" ? 0.85 : s.mo === "thrust" ? 1.3 : 1.05);
  }
}
const swordSndAt = new Float64Array(SHIP_ID_MAX).fill(-1e9);

/* ---------- 飛ぶ斬撃・燃える所・爆ぜる所 ---------- */
function swordShotsStep(dt, now){
  const S = swShots;
  if (!S.n) return;
  for (let k = 0; k < SW_SHOT_MAX; k++){
    if (!S.live[k]) continue;
    const c = SHIPS[S.own[k]], s = SWORDS[SWORD_KEYS[S.si[k]]];
    S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
    S.left[k] -= Math.hypot(S.vx[k], S.vy[k]) * dt;
    let die = S.left[k] <= 0 || crystalTouch(S.x[k], S.y[k], BS * 0.6) || !c || !c.live() || c.docked();
    if (!die){
      const ho = hitOwn;
      hitOwn = S.own[k];
      const n = swRing(s, S.x[k], S.y[k], BS * 0.62, S.dmg[k], now, S.mem, k * SW_HIT_MEM);
      hitOwn = ho;
      if (n > 0){
        sword.hits += n; sword.fired[s.i]++;
        c.work();
        const i = S.mem[k * SW_HIT_MEM];
        if (i >= 0){ hitOwn = S.own[k]; swElem(c, s, i, gemCX(i), gemCY(i), S.dmg[k], now); hitOwn = ho; }
        if (S.pierce[k] <= n) die = true; else S.pierce[k] -= n;
      }
    }
    if (die){ S.live[k] = 0; S.n--; swFxAdd(6, S.si[k], S.x[k], S.y[k], S.a[k], BS * 0.8, 260, now); }
  }
}
function swordZonesStep(dt, now){
  const Z = swZones;
  if (Z.n){
    for (let k = 0; k < SW_ZONE_MAX; k++){
      if (!Z.live[k]) continue;
      if ((Z.left[k] -= dt) <= 0){ Z.live[k] = 0; Z.n--; continue; }
      if ((Z.tick[k] -= dt) > 0) continue;
      Z.tick[k] += 1 / SW_BURN.hz;
      const c = SHIPS[Z.own[k]];
      if (!c || c.docked()) continue;
      const ho = hitOwn;
      hitOwn = Z.own[k];
      if (swRing(SWORDS[SWORD_KEYS[Z.si[k]]], Z.x[k], Z.y[k], SW_BURN.r * BS, Z.dmg[k], now) > 0) sword.hits++;
      hitOwn = ho;
    }
  }
  const L = swLater;
  if (L.n){
    for (let k = 0; k < SW_LATER_MAX; k++){
      if (!L.live[k] || now < L.at[k]) continue;
      L.live[k] = 0; L.n--;
      const c = SHIPS[L.own[k]];
      swFxAdd(4, L.si[k], L.x[k], L.y[k], 0, SW_QUAKE.r * BS, 420, now);
      sword.quakes++;
      if (!c || c.docked()) continue;
      const ho = hitOwn;
      hitOwn = L.own[k];
      if (swRing(SWORDS[SWORD_KEYS[L.si[k]]], L.x[k], L.y[k], SW_QUAKE.r * BS, L.dmg[k], now) > 0) sword.hits++;
      hitOwn = ho;
      if (!L.own[k]) hitShake(L.x[k], L.y[k], 0.25, now);
      sfxAt("hammer/hit", L.x[k], L.y[k], L.own[k] ? 0.2 : 0.4, 0.7);
    }
  }
}

/* ---------- 毎フレーム (game/loop.js から) ---------- */
function updateSword(dt, now){
  if (swordAnyOn) for (let s = 0; s < SHIPS.length; s++) swordStep(SHIPS[s], dt, now);
  swordShotsStep(dt, now);   // 飛んでいるもの・残るものは、剣を外しても最後まで
  swordZonesStep(dt, now);
}
swordLoad();   // セーブを整えて、作り置きの表を作る (data/sword.js)
