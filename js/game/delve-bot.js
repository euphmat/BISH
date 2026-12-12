"use strict";
/* =========================================================
   game/delve-bot.js - 深い層の装備のボットとボム (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ)

   - 砲台ボット (e.turret。game/bot.js の updateOneBot から turretStep): 持ち主のそばのブロック (botFindTarget) の前へ飛んで行き、脚を下ろす (b.tur = 1)。
       下ろしている間 (stay 秒まで)、1 秒に hz 回、まわり fireR のむき出しのブロックから近い順に count 個へ砲弾を撃ちこむ (飛ばない砲弾 = すぐ当たる。曳光は turretTrace のリング)。
       撃つ物が無くなるか stay 秒たつか、持ち主から離れすぎたら、また移る。持ち主が入港している間は撃たない (大水晶は削らない)
       覚醒: 曲射 (狙ったブロックの奥へも 1 発) / 狙撃 (いちばん遠い的へ貫く弾) / 砲台増設 (両わきの小さな砲台も撃つ)
   - 土鈴ボット (e.bell。bellStep): 持ち主の前 (ahead) に浮かび、1 秒に hz 回鳴る。鳴るたびに、まわり ringR の **傷んだブロック** (HP が減っているもの) 全部に威力を 1 回。
       傷んだブロックが無ければ、いちばん近いむき出しのブロックを 1 つ打つ (削りかけを作る)。持ち主が入港している間は鳴らない
       覚醒: 余韻 (まわりに響きが残る) / 鈴なり (小さな鈴が散って鳴る) / 大梵鐘 (every 回に 1 回、大きく鳴る)
   - 連続発破 (e.pulses。game/bomb.js の bombBoom から delveBoom): はじけた所で BLAST_GAP 秒ごとに、さらに pulses 回の発破 (blast のリング)
       覚醒: 速射発破 (間かくが縮む) / 誘導発破 (最後の発破のあと、星の奥の側で続きが始まる) / 地雷原 (まわりに少しあとに爆ぜる発破)
   - ドリル爆弾 (e.auger。delveBoom → auger のリング): はじけたあと、そこから星の中心へ向かって掘り進む。1 秒に augerHz 回、先端 augerR を削り、
       先端にブロックが無ければ進む。bore 個を掘り抜くか augerSec 秒で、行き着いた所で半径 radius にはじける
       覚醒: 削りかす (掘り抜くたびに空の側へ飛び散る) / 分岐 (半分掘るか、時間の途中で左右に分かれる) / 大掘削 (行き着いた所で大きくはじける)
   ボットはどれも耐久を使わない (c.work しない)。ボムの発破は撃った船を「掘っている」にする (耐久の減る速さは変わらない)。
   覚醒の追加効果は大水晶を狙わない。リングは型付き配列 (毎フレーム配列やオブジェクトを作らない)。描画は render/art-delve.js
   ========================================================= */

const TURRET_HOVER = 26;      // 狙ったブロックの中心から、このくらい手前に脚を下ろす
const TURRET_CAND = 160;      // 1 回に見る的の候補の数の上限
const TURRET_TRACE_MAX = 64;  // 曳光 (描画のリング)
const TURRET_TRACE_MS = 140;
const BELL_ORBIT = 26;        // 土鈴ボットが持ち主の前で揺れる幅
const BLAST_MAX = 48;         // 続いている発破の数
const BLAST_GAP = 0.22;       // 発破の間かく (秒)
const AUGER_MAX = 32;         // 掘り進んでいるドリル爆弾の数
const AUGER_SPLIT_T = 0.35;   // 分岐: 掘り進む時間のこの割合を過ぎて 1 つ掘り抜いたら分かれる (硬い所で半分まで届かなくても)
const AUGER_SIDE = 1.45;      // 分岐: 穴に抜けて分かれるときの開き (ラジアン。まわりの壁へ向かう)
const AUGER_AIR = 8;          // 先端がブロックの無い所をこの回数進んだら、そこではじける (穴の中を飛び続けない)
const delveBot = { volleys: 0, shells: 0, lobs: 0, snipes: 0, minis: 0, rings: 0, cracked: 0, taps: 0, bigRings: 0, pulses: 0, chains: 0, mines: 0, bored: 0, splits: 0, augers: 0, bigBooms: 0 };   // 点検用

/* ---------- 砲台ボット ---------- */
const turretTrace = { x0: new Float32Array(TURRET_TRACE_MAX), y0: new Float32Array(TURRET_TRACE_MAX), x1: new Float32Array(TURRET_TRACE_MAX), y1: new Float32Array(TURRET_TRACE_MAX), at: new Float64Array(TURRET_TRACE_MAX).fill(-1e9), head: 0, last: -1e9 };
function turretTraceAdd(x0, y0, x1, y1, now){
  const T = turretTrace, k = T.head;
  T.head = (k + 1) % TURRET_TRACE_MAX;
  T.x0[k] = x0; T.y0[k] = y0; T.x1[k] = x1; T.y1[k] = y1; T.at[k] = T.last = now;
}
const turCand = new Int32Array(TURRET_CAND), turDist = new Float32Array(TURRET_CAND);
// (x, y) から半径 R のむき出しのブロックで、威力 dmg が装甲 + 地圧を超えるもの (turCand に入れて数を返す)
function turretGather(x, y, R, dmg){
  const r = Math.ceil(R / BS), cgx = w2g(x), cgy = w2g(y), R2 = R * R;
  let n = 0;
  for (let gy = cgy - r; gy <= cgy + r && n < TURRET_CAND; gy++) for (let gx = cgx - r; gx <= cgx + r && n < TURRET_CAND; gx++){
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx;
    if (LIGHT[i] !== 1 || cellAr(i) >= dmg) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d > R2) continue;
    turCand[n] = i; turDist[n] = d; n++;
  }
  return n;
}
// 候補の近い方から k 個を前へ並べる (選び出し。k は小さい)
function turretSort(n, k){
  for (let a = 0; a < k && a < n; a++){
    let m = a;
    for (let q = a + 1; q < n; q++) if (turDist[q] < turDist[m]) m = q;
    const ti = turCand[a]; turCand[a] = turCand[m]; turCand[m] = ti;
    const td = turDist[a]; turDist[a] = turDist[m]; turDist[m] = td;
  }
}
// 砲台が (x, y) からセル i へ 1 発 (すぐ当たる)
function turretShell(c, e, x, y, i, dmg, now){
  const cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
  cutCircle(cx, cy, 4, 1, dmg, now, awkHitO, x, y, e);
  turretTraceAdd(x, y, cx, cy, now);
  delveBot.shells++;
}
function turretStep(b, c, e, o, live, dt, now){
  const dmg = weaponDmg(e), hz = weaponStat(e, "hz"), docked = c.docked();
  const dp = Math.hypot(b.x - o.x, b.y - o.y);
  if (b.tur && (!live || docked || b.turT > e.stay || dp > e.range * 1.8)){ b.tur = 0; b.target = -1; b.seekT = 0.15; }
  if (!b.tur){
    // 移る: 狙うブロックの手前へ飛ぶ
    b.seekT -= dt;
    if (b.target >= 0 && !cellAlive(b.target)) b.target = -1;
    if (b.target < 0 && b.seekT <= 0){ b.seekT = 0.25; b.target = live && !docked ? botFindTarget(b, o, e.range, dmg) : -1; }
    let tx, ty;
    if (b.target >= 0){
      const cx = g2w(b.target % D) + BS / 2, cy = g2w((b.target / D) | 0) + BS / 2, dx = o.x - cx, dy = o.y - cy, l = Math.hypot(dx, dy) || 1;
      tx = cx + dx / l * TURRET_HOVER; ty = cy + dy / l * TURRET_HOVER;
      b.aimA = Math.atan2(cy - b.y, cx - b.x);   // (描画: 砲を狙う向きへ)
    } else {
      b.orbit += dt * 1.2;
      tx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R; ty = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.6 - 18;
    }
    const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy), sp = e.speed * (1 + Math.min(2, dp / 300));
    if (l > 1){ const k = Math.min(1, sp * dt / l); b.vx = dx * k / dt; b.vy = dy * k / dt; b.x += dx * k; b.y += dy * k; } else { b.vx = b.vy = 0; }
    if (Math.abs(b.vx) > 4) b.face = b.vx > 0 ? 1 : -1;
    if (b.target >= 0 && l < 5){ b.tur = 1; b.turT = 0; b.hitT = 0; }   // 着いた: 脚を下ろす
    return;
  }
  // 脚を下ろしている: 撃つ
  b.vx = b.vy = 0; b.turT += dt;
  const n = hitCount(b, hz, dt);
  if (n <= 0) return;
  const R = e.fireR, cnt = weaponStat(e, "count"), A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  const nc = turretGather(b.x, b.y, B ? R * 1.6 : R, dmg);
  let near = 0;   // fireR の内の候補 (狙撃は外まで見る)
  for (let q = 0; q < nc; q++) if (turDist[q] <= R * R){ const ti = turCand[near]; turCand[near] = turCand[q]; turCand[q] = ti; const td = turDist[near]; turDist[near] = turDist[q]; turDist[q] = td; near++; }
  if (!near){ hitSpend(b, hz, 0, false); b.tur = 0; b.target = -1; b.seekT = 0; return; }   // 撃つ物が無い: 移る
  const minis = C ? C.n : 0;
  turretSort(near, cnt + minis);
  { const i = turCand[0]; b.aimA = Math.atan2(g2w((i / D) | 0) + BS / 2 - b.y, g2w(i % D) + BS / 2 - b.x); }
  for (let v = 0; v < n; v++){
    const k = Math.min(cnt, near);
    for (let q = 0; q < k; q++) turretShell(c, e, b.x, b.y, turCand[q], dmg, now);
    delveBot.volleys++;
    if (A){   // 曲射: いちばん近い的の奥 (むき出しでないブロック) へ落とす。奥がむき出しばかり (穴だらけの所) なら、的の奥のいちばん近いブロックへ
      const i = turCand[0], cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, dx = cx - b.x, dy = cy - b.y, l = Math.hypot(dx, dy) || 1;
      let lx = 0, ly = 0, got = 0;
      for (let s = 1; s <= A.depth; s++){
        const x = cx + dx / l * BS * s, y = cy + dy / l * BS * s, gx = w2g(x), gy = w2g(y), j = gy * D + gx;
        if (!blockAlive(gx, gy) || j === i) continue;
        if (!got || LIGHT[j] !== 1){ lx = x; ly = y; got = 1; }
        if (LIGHT[j] !== 1){ got = 2; break; }
      }
      if (got){
        awkBlast(c, e, lx, ly, A.r, awkDmg(dmg, A.mul), now, AWK_FX.blast, 300);
        turretTraceAdd(b.x, b.y, lx, ly, now);
        delveBot.lobs++; awkCount(e, 1);
      }
    }
    if (C) for (let m = 0; m < minis; m++){   // 砲台増設: 両わきの小さな砲台も撃つ (次に近い的)
      const side = m % 2 ? 1 : -1, mx = b.x + side * 15 * b.face, my = b.y + 5;
      const i = turCand[Math.min(near - 1, k + m)];
      turretShell(c, e, mx, my, i, awkDmg(dmg, C.mul), now);
      delveBot.minis++; awkCount(e, 3);
    }
  }
  if (B && now >= b.aw[1] && nc > near){   // 狙撃: fireR の外のいちばん遠い的へ、貫く弾
    b.aw[1] = now + B.cd * 1000;
    let f = near;
    for (let q = near + 1; q < nc; q++) if (turDist[q] > turDist[f]) f = q;
    const i = turCand[f], cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
    awkShotAdd(c, e, b.x, b.y, Math.atan2(cy - b.y, cx - b.x), B.speed, B.range, B.r, awkDmg(dmg, B.mul), B.pierce, AWK_FX.bullet, false, AWK_END.none, 0, 0, -1);
    delveBot.snipes++; awkCount(e, 2);
  }
  hitSpend(b, hz, n, true);
  b.zapAt = now;
  sfxAt("gun/sand", b.x, b.y, c.id ? 0.2 : 0.4, 0.62);
}

/* ---------- 土鈴ボット ---------- */
function bellStep(b, c, e, o, live, dt, now){
  // 持ち主の前に浮かぶ (少し揺れる)
  b.orbit += dt * 1.6;
  const ca = Math.cos(o.angle), sa = Math.sin(o.angle), sw = Math.sin(b.orbit + b.k * 2) * BELL_ORBIT * 0.5;
  const tx = o.x + ca * e.ahead - sa * sw - ca * b.k * 10, ty = o.y + sa * e.ahead + ca * sw - sa * b.k * 10;
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy), sp = e.speed * (1 + Math.min(3, l / 120));
  if (l > 0.5){ const k = Math.min(1, sp * dt / l); b.vx = dx * k / dt; b.vy = dy * k / dt; b.x += dx * k; b.y += dy * k; } else { b.vx = b.vy = 0; }
  if (Math.abs(b.vx) > 4) b.face = b.vx > 0 ? 1 : -1;
  const hz = weaponStat(e, "hz"), n = hitCount(b, hz, dt);
  if (n <= 0) return;
  if (!live || c.docked()){ hitSpend(b, hz, 0, false); return; }
  for (let v = 0; v < n; v++) bellRing(b, c, e, now);
  hitSpend(b, hz, n, true);
}
// 1 回鳴る: まわりの傷んだブロック全部に (無ければ近いむき出しのブロックを 1 つ)
function bellRing(b, c, e, now){
  const dmg0 = weaponDmg(e), A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  b.aw[3]++;
  const big = C && b.aw[3] % C.every === 0, R = weaponStat(e, "ringR") * (big ? C.rk : 1), dmg = big ? awkDmg(dmg0, C.mul) : dmg0;
  const r = Math.ceil(R / BS), cgx = w2g(b.x), cgy = w2g(b.y), R2 = R * R;
  let got = 0, best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++) for (let gx = cgx - r; gx <= cgx + r; gx++){
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx, ddx = g2w(gx) + BS / 2 - b.x, ddy = g2w(gy) + BS / 2 - b.y, d = ddx * ddx + ddy * ddy;
    if (d > R2) continue;
    if (HP[i] < MAXHP[i]){ damageBlock(i, cellDmg(dmg, i, false), now, e); got++; }
    else if (LIGHT[i] === 1 && d < bd && cellAr(i) < dmg){ bd = d; best = i; }
  }
  if (!got && best >= 0){ damageBlock(best, cellDmg(dmg, best, false), now, e); delveBot.taps++; }
  delveBot.rings++; delveBot.cracked += got;
  b.ring = now; b.ringK = R / BS;
  sfxAt("charged", b.x, b.y, (c.id ? 0.12 : 0.22) * (big ? 1.6 : 1), big ? 0.5 : 0.85);
  if (big){ delveBot.bigRings++; awkCount(e, 3); awkFxAdd(AWK_FX.toll, b.x, b.y, R, now, 700, e); }
  if (A){ awkZoneAdd(c, e, b.x, b.y, R * A.rk, A.sec, A.hz, awkDmg(dmg0, A.mul), AWK_FX.toll, 0, 0, 0); awkCount(e, 1); }   // 余韻
  if (B){   // 鈴なり
    const d = awkDmg(dmg0, B.mul), a0 = Math.random() * 6.283;
    for (let k = 0; k < B.n; k++) awkShotAdd(c, e, b.x, b.y, a0 + k * 6.283 / B.n, B.speed, B.range, B.r, d, 1, AWK_FX.chime, false, AWK_END.blast, B.endR, d, AWK_FX.toll);
    awkCount(e, 2);
  }
}

/* ---------- 連続発破 と ドリル爆弾 ---------- */
const blast = {
  x: new Float32Array(BLAST_MAX), y: new Float32Array(BLAST_MAX), r: new Float32Array(BLAST_MAX), dmg: new Int32Array(BLAST_MAX),
  left: new Uint8Array(BLAST_MAX), t: new Float32Array(BLAST_MAX), gap: new Float32Array(BLAST_MAX),
  own: new Uint8Array(BLAST_MAX), eq: new Uint8Array(BLAST_MAX), chain: new Uint8Array(BLAST_MAX), live: new Uint8Array(BLAST_MAX), n: 0, head: 0,
};
const auger = {
  x: new Float32Array(AUGER_MAX), y: new Float32Array(AUGER_MAX), a: new Float32Array(AUGER_MAX), dmg: new Int32Array(AUGER_MAX), rad: new Float32Array(AUGER_MAX),
  left: new Uint8Array(AUGER_MAX), half: new Uint8Array(AUGER_MAX), air: new Uint8Array(AUGER_MAX), t: new Float32Array(AUGER_MAX), tick: new Float32Array(AUGER_MAX),
  own: new Uint8Array(AUGER_MAX), eq: new Uint8Array(AUGER_MAX), tier: new Uint8Array(AUGER_MAX), spin: new Float32Array(AUGER_MAX), live: new Uint8Array(AUGER_MAX), n: 0, head: 0,
};
function delveBotClear(){ blast.live.fill(0); blast.n = 0; auger.live.fill(0); auger.n = 0; }
function blastAdd(c, e, x, y, r, dmg, pulses, gap, chain){
  const B = blast, k = B.head;
  B.head = (k + 1) % BLAST_MAX;
  if (!B.live[k]) B.n++;
  B.x[k] = x; B.y[k] = y; B.r[k] = r; B.dmg[k] = dmg; B.left[k] = Math.max(1, pulses); B.t[k] = gap; B.gap[k] = gap;
  B.own[k] = c.id; B.eq[k] = e.awkI; B.chain[k] = chain; B.live[k] = 1;
}
function augerAdd(c, e, x, y, a, dmg, rad, left, tier, half){
  const G = auger, k = G.head;
  G.head = (k + 1) % AUGER_MAX;
  if (!G.live[k]) G.n++;
  G.x[k] = x; G.y[k] = y; G.a[k] = a; G.dmg[k] = dmg; G.rad[k] = rad; G.left[k] = Math.max(1, left); G.half[k] = half; G.air[k] = 0;
  G.t[k] = 0; G.tick[k] = 0; G.own[k] = c.id; G.eq[k] = e.awkI; G.tier[k] = tier; G.spin[k] = Math.random() * 6; G.live[k] = 1;
}
// ボムがはじけた (game/bomb.js の bombBoom から。大水晶へ投げたボム・種は来ない)。t = 投げたときの覚醒の段
function delveBoom(c, e, x, y, dmg, rad, t, now){
  if (c.docked()) return;
  if (e.pulses){
    const A = t >= 1 ? awkNow(e, 1) : null, C = t >= 3 ? awkNow(e, 3) : null;
    blastAdd(c, e, x, y, rad, dmg, weaponStat(e, "pulses"), BLAST_GAP * (A ? A.k : 1), 0);
    if (A) awkCount(e, 1);
    if (C){   // 地雷原
      const a0 = Math.random() * 6.283;
      for (let k = 0; k < C.n; k++){ const a = a0 + k * 6.283 / C.n; awkLaterAdd(c, e, x + Math.cos(a) * C.ring, y + Math.sin(a) * C.ring, C.r, awkDmg(dmg, C.mul), C.sec + k * 0.06, AWK_FX.blast); }
      delveBot.mines += C.n; awkCount(e, 3);
    }
  }
  if (e.auger) augerAdd(c, e, x, y, Math.atan2(-y, -x), dmg, rad, weaponStat(e, "bore"), t, 0);
}
function blastStep(dt, now){
  const B = blast;
  if (!B.n) return;
  for (let k = 0; k < BLAST_MAX; k++){
    if (!B.live[k]) continue;
    B.t[k] -= dt;
    if (B.t[k] > 0) continue;
    const c = SHIPS[B.own[k]], e = EQUIPS[AWK_KEYS[B.eq[k]]], x = B.x[k], y = B.y[k], live = c.live() ? 1 : 0;
    hitOwn = B.own[k];
    if (cutCircle(x, y, B.r[k], live, B.dmg[k], now, awkHitO, x, y, e) && live) c.work();
    hitOwn = 0;
    awkFxAdd(AWK_FX.blast, x, y, B.r[k], now, 380, e);
    sfxAt("bomb/boom", x, y, c.id ? 0.25 : 0.45, 1.15 + Math.random() * 0.2);
    if (!state.fxLow && Math.random() < 0.5) spawnSparks(x, y, awkHitO.contactMat, now, Math.random() * 6.283);
    delveBot.pulses++;
    if (--B.left[k] > 0){ B.t[k] = B.gap[k]; continue; }
    B.live[k] = 0; B.n--;
    const C = awkOf(e, 2);
    if (C && !B.chain[k] && !c.docked()){   // 誘導発破: 星の奥の側で続きが始まる
      const l = Math.hypot(x, y) || 1;
      blastAdd(c, e, x - x / l * C.step, y - y / l * C.step, B.r[k], B.dmg[k], Math.round(weaponStat(e, "pulses") * C.k), B.gap[k], 1);
      delveBot.chains++; awkCount(e, 2);
    }
  }
}
// ドリル爆弾の行き着いた所 (はじける)
function augerEnd(k, now){
  const G = auger, c = SHIPS[G.own[k]], e = EQUIPS[AWK_KEYS[G.eq[k]]], x = G.x[k], y = G.y[k], C = G.tier[k] >= 3 ? awkNow(e, 3) : null, live = c.live() ? 1 : 0;
  G.live[k] = 0; G.n--;
  const r = G.rad[k] * (C ? C.rk : 1), d = C ? awkDmg(G.dmg[k], C.mul) : G.dmg[k];
  hitOwn = G.own[k];
  if (cutCircle(x, y, r, live, d, now, awkHitO, x, y, e) && live) c.work();
  hitOwn = 0;
  awkFxAdd(AWK_FX.blast, x, y, r, now, C ? 620 : 420, e);
  sfxAt("bomb/boom", x, y, c.id ? 0.4 : 0.75, C ? 0.8 : 1);
  if (!c.id) hitPunch(x, y, C ? 0.3 : 0.15);
  delveBot.augers++;
  if (C){ delveBot.bigBooms++; awkCount(e, 3); }
}
function augerStep(dt, now){
  const G = auger;
  if (!G.n) return;
  for (let k = 0; k < AUGER_MAX; k++){
    if (!G.live[k]) continue;
    G.t[k] += dt; G.tick[k] += dt; G.spin[k] += dt * 24;
    const c = SHIPS[G.own[k]], e = EQUIPS[AWK_KEYS[G.eq[k]]];
    if (G.t[k] > e.augerSec){ augerEnd(k, now); continue; }
    const gap = 1 / e.augerHz;
    if (G.tick[k] < gap) continue;
    G.tick[k] -= gap;
    const ca = Math.cos(G.a[k]), sa = Math.sin(G.a[k]), hx = G.x[k] + ca * 6, hy = G.y[k] + sa * 6, gx = w2g(hx), gy = w2g(hy);
    if (!blockAlive(gx, gy)){   // 先端にブロックが無い: 進む
      G.x[k] += ca * BS * 0.5; G.y[k] += sa * BS * 0.5;
      if (++G.air[k] >= AUGER_AIR){
        // 分岐: まだ分かれていなければ、穴に抜けたところで左右の壁へ分かれて掘り続ける (掘った穴の中を落ちてきたときも働くように)
        const B = G.tier[k] >= 2 && !G.half[k] ? awkNow(e, 2) : null;
        if (B && c.live()) augerSplit(c, e, k, B, AUGER_SIDE); else augerEnd(k, now);
      }
      continue;
    }
    G.air[k] = 0;
    const i = gy * D + gx, live = c.live() ? 1 : 0;
    hitOwn = G.own[k];
    cutCircle(hx, hy, e.augerR, live, G.dmg[k], now, awkHitO, G.x[k], G.y[k], e);
    hitOwn = 0;
    if (!live) continue;
    c.work();
    if (cellAlive(i)) continue;
    // 1 つ掘り抜いた
    delveBot.bored++;
    G.left[k]--;
    const A = G.tier[k] >= 1 ? awkNow(e, 1) : null, B = G.tier[k] >= 2 ? awkNow(e, 2) : null;
    if (A){   // 削りかす
      const up = awkUp(hx, hy), d = awkDmg(G.dmg[k], A.mul);
      // (覚醒ごとに数が増える。扇に広げて、穴のまわりの壁へ飛ばす: 先端の前に落ちると、掘っている穴を自分で空けてしまう)
      for (let q = 0; q < A.n; q++) awkShotAdd(c, e, G.x[k] - ca * 4, G.y[k] - sa * 4, up + (A.n > 1 ? (q / (A.n - 1) - 0.5) * 2.2 : 0) + (Math.random() - 0.5) * 0.4, A.speed, A.range, A.r, d, 1, AWK_FX.rock, true, AWK_END.blast, A.endR, d, -1);
      awkCount(e, 1);
    }
    if (G.left[k] <= 0){ augerEnd(k, now); continue; }
    if (B && !G.half[k] && (G.left[k] <= Math.floor(weaponStat(e, "bore") / 2) || G.t[k] >= e.augerSec * AUGER_SPLIT_T)) augerSplit(c, e, k, B, B.ang);   // 分岐: 半分掘ったか、時間の途中で左右へ分かれる
  }
}
// 分岐 (覚醒 6): 左右へ分かれる (いまのものが片方になる)。覚醒ごとに、分かれたドリルが長く掘る (bk)
function augerSplit(c, e, k, B, ang){
  const G = auger;
  G.half[k] = 1; G.air[k] = 0;
  G.left[k] = Math.max(G.left[k], Math.round(G.left[k] * B.bk));
  augerAdd(c, e, G.x[k], G.y[k], G.a[k] - ang, G.dmg[k], G.rad[k], G.left[k], G.tier[k], 1);
  G.a[k] += ang;
  delveBot.splits++; awkCount(e, 2);
}
// 毎フレーム (game/delve.js の updateDelve から)
function delveBotStep(dt, now){ blastStep(dt, now); augerStep(dt, now); }
