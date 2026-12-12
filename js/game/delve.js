"use strict";
/* =========================================================
   game/delve.js - 深い層の装備のメインウェポンとサブウェポン (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ)

   - パイルバンカー (機首。kind drill の入れ物 c.drill で、drillStep の代わりに pileStep):
       1 秒に hz 回ぶん杭がたまり (c.drill.pile 0〜1)、先端がブロックに触れていれば 1 発。先端に 威力 × pile 倍 (装甲と地圧を引いたあと = hitMul) を当て、
       そのまま奥へ depth 個のブロックへ一直線に突き抜ける (奥は × PILE_DEEP)。押し当てている間は「掘っている」(耐久の減る速さはドリルと同じ)
       覚醒: 楔打ち (先端の左右に割れ目) / 炸薬杭 (いちばん奥で少しあとに爆ぜる) / 鉄杭の雨 (まわりから杭が打ちこまれる)
   - 溶岩砲 (機首。飛び道具: 弾はふつうに飛ぶ = game/gun.js): 当たったブロックを焼く (magmaStick)。焼けは magma のリングで、
       1 秒に burnHz 回 × burnSec 秒、威力 × burn % を当てる。焼けたまま砕けると、星の中心の側のとなりのブロックへ溶岩が流れて焼き続ける (drip 回まで)
       覚醒: 溶岩だまり (流れきった所に残る) / 噴火 (焼ける所がときどき噴く) / 火山弾 (焼けたブロックが砕けると火の玉)
   - 火炎放射器 (両翼。飛び道具の撃つ間かく: gunStep → gunFire → flameFire): 炎の扇 (長さ reach・半分の開き shot.cone) の中のむき出しのブロックに、
       筒ごとに FLAME_CELLS 個まで 1 回ずつ当てる (弾は飛ばない)。宇宙基地では大水晶にも当たる (ふつうの攻撃)
       覚醒: 火の粉 (舞って落ちた所で燃える) / 陽炎 (炎の先がしばらく焼く) / 火炎旋風 (炎の渦が前へ進む)
   - チェーンソー (両翼。kind saw: bladeStep → sawStep。入れ物は c.blade): 翼の付け根から前へ伸びる鋸の帯 (長さ len・太さ radius) に触れたブロックを 1 秒に hz 回削る
       覚醒: 刃こぼれ (欠けた刃が前へ飛ぶ) / 丸鋸 (大きな丸鋸が地面を走る) / 双頭鋸 (後ろにも帯が伸びる)
   きまりはほかの武器と同じ: 当てるのは cutCircle / damageBlock (装甲・地圧・凍ったブロックは cellDmg)。撃った船の耐久が尽きていたら当てない。当たったら c.work()。
   覚醒の追加効果は大水晶を狙わない・宇宙基地に入港している間は出さない。リングは型付き配列 (毎フレーム配列やオブジェクトを作らない)
   描画は render/art-delve.js、絵は js/svg/equip-delve.js
   ========================================================= */

const PILE_DEEP = 0.6;     // 杭が奥へ突き抜けたブロックの威力 (先端の何倍か)
const PILE_KICK = 0.14;    // 杭が伸びて戻るまでの秒 (描画)
const MAGMA_MAX = 96;      // 焼けているブロックの数の上限 (リング。あふれたら古いものから上書き)
const FLAME_CELLS = 10;    // 炎の扇 1 つが 1 回に焼くブロックの数の上限
const FLAME_SHOW_MS = 260; // 炎を描き続ける時間 (最後に噴いてから)
const DQ = { rain: 1, erupt: 0, ember: 2, spark: 3, haze: 4, vortex: 5, chip: 3, disc: 4 };   // 船の c.awk の番号 (機首 0〜2・両翼 3〜5: game/awake.js の AWK_Q と同じ分け方)
const delve = { piles: 0, deep: 0, wedges: 0, burns: 0, drips: 0, flames: 0, flameCells: 0, saws: 0 };   // 点検用の数

/* ---------- パイルバンカー ---------- */
// 船 c の機首のパイルバンカー e (game/drill.js の drillStep から)。先端がブロックに触れていたら true
function pileStep(c, e, dt, now){
  const w = c.drill, b = c.body, live = c.live(), dmg = weaponDmg(e), hz = weaponStat(e, "hz");
  const ca = Math.cos(b.angle), sa = Math.sin(b.angle), tx = b.x + ca * e.reach, ty = b.y + sa * e.reach;
  w.pile = Math.min(1, w.pile + dt * hz);
  w.kick = Math.max(0, w.kick - dt / PILE_KICK);
  const touch = cutCircle(tx, ty, e.radius, 0, dmg, now, w, b.x, b.y, e);
  w.on = touch && live;
  if (!w.on || w.pile < 1) return touch;
  // 1 発: 先端に強く当て、奥へ突き抜ける
  w.pile = 0; w.kick = 1; w.hitN = 1; delve.piles++;
  c.work();
  hitMul = e.pile;
  cutCircle(tx, ty, e.radius, 1, dmg, now, w, b.x, b.y, e);
  const docked = c.docked(), dep = weaponStat(e, "depth"), dd = awkDmg(dmg, PILE_DEEP);
  let ex = tx, ey = ty;
  if (!docked) for (let k = 1; k <= dep; k++){
    const x = tx + ca * BS * k, y = ty + sa * BS * k;
    if (!blockAlive(w2g(x), w2g(y))) continue;   // (穴は飛ばして奥へ)
    cutCircle(x, y, 4, 1, dd, now, awkHitO, x, y, e);
    ex = x; ey = y; delve.deep++;
  }
  hitMul = 1;
  if (!c.id){ hitPunch(tx, ty, 0.18); hitShake(tx, ty, 1.6, now); }
  sfxAt("hammer/hit", tx, ty, c.id ? 0.45 : 0.85, 0.78);
  if (!state.fxLow) for (let s = 0; s < 3; s++) spawnSparks(w.contactX, w.contactY, w.contactMat, now, b.angle + Math.PI + (s - 1) * 0.6);
  if (!docked) pileAwk(c, e, dmg, tx, ty, ex, ey, ca, sa, now);
  gemNoseHit(c, e, dmg, now, w.contactX, w.contactY, w.contactI);   // 宝石 (機首の宝石: 杭を 1 発打つごと。game/gem.js)
  return touch;
}
// パイルバンカーの覚醒の追加効果 (1 発ごと)
function pileAwk(c, e, dmg, tx, ty, ex, ey, ca, sa, now){
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  if (A){   // 楔打ち: 先端の左右へ割れ目
    for (let side = -1; side <= 1; side += 2) for (let k = 1; k <= A.n; k++){
      const x = tx - sa * A.step * k * side, y = ty + ca * A.step * k * side;
      if (blockAlive(w2g(x), w2g(y))) awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.crack, 360);
    }
    delve.wedges++; awkCount(e, 1);
  }
  if (B){ awkLaterAdd(c, e, ex, ey, B.r, awkDmg(dmg, B.mul), B.sec, AWK_FX.erupt); awkCount(e, 2); }   // 炸薬杭: いちばん奥で少しあとに爆ぜる
  if (C && now >= q[DQ.rain]){   // 鉄杭の雨: まわりから杭が打ちこまれる
    q[DQ.rain] = now + C.cd * 1000;
    const b = c.body;
    for (let k = 0; k < C.n; k++){
      const s = (k - (C.n - 1) / 2) * 11, f = -6 - Math.abs(k - (C.n - 1) / 2) * 4;
      const x = b.x + ca * f - sa * s, y = b.y + sa * f + ca * s;
      awkShotAdd(c, e, x, y, Math.atan2(ty - y, tx - x) + (Math.random() - 0.5) * 0.08, C.speed, C.range, C.r, awkDmg(dmg, C.mul), C.pierce, AWK_FX.stake, false, AWK_END.none, 0, 0, -1);
    }
    sfxAt("hammer/hit", tx, ty, c.id ? 0.3 : 0.6, 1.25);
    awkCount(e, 3);
  }
}

/* ---------- 溶岩砲 (焼けているブロックのリング) ---------- */
const magma = {
  cell: new Int32Array(MAGMA_MAX), own: new Uint8Array(MAGMA_MAX), eq: new Uint8Array(MAGMA_MAX),
  dmg: new Int32Array(MAGMA_MAX), base: new Int32Array(MAGMA_MAX), left: new Float32Array(MAGMA_MAX), tick: new Float32Array(MAGMA_MAX),
  drip: new Uint8Array(MAGMA_MAX), live: new Uint8Array(MAGMA_MAX), at: new Float64Array(MAGMA_MAX),
  n: 0, head: 0, total: 0,
};
function magmaClear(){ magma.live.fill(0); magma.n = 0; }
// 船 c の溶岩砲 e の弾が、セル i に当たった (game/gun.js の shotHit から)。dmg = 弾の威力
function magmaStick(c, e, i, dmg, now){
  if (i < 0 || i === CRYSTAL_CELL || !cellAlive(i)) return;
  const M = magma;
  for (let k = 0; k < MAGMA_MAX; k++) if (M.live[k] && M.cell[k] === i){ M.left[k] = e.burnSec; return; }   // もう焼けている: 焼ける時間を戻すだけ
  const k = M.head;
  M.head = (k + 1) % MAGMA_MAX;
  if (!M.live[k]) M.n++;
  M.cell[k] = i; M.own[k] = c.id; M.eq[k] = e.awkI; M.base[k] = dmg; M.dmg[k] = Math.max(1, Math.round(dmg * e.burn / 100));
  M.left[k] = e.burnSec; M.tick[k] = 0; M.drip[k] = weaponStat(e, "drip"); M.live[k] = 1; M.at[k] = now;
  M.total++;
}
// 焼けていたブロックが砕けた: 溶岩が星の中心の側のとなりへ流れる (流れる先が無ければ終わり)
function magmaFlow(k, now){
  const M = magma, i = M.cell[k], c = SHIPS[M.own[k]], e = EQUIPS[AWK_KEYS[M.eq[k]]];
  const gx = i % D, gy = (i / D) | 0, x = g2w(gx) + BS / 2, y = g2w(gy) + BS / 2, r0 = Math.hypot(x, y);
  const tC = awkOf(e, 3);
  if (tC && !c.docked() && now >= c.awk[DQ.ember]){   // 火山弾: 砕けた所から火の玉
    c.awk[DQ.ember] = now + 1000 / tC.max;
    const up = awkUp(x, y), d = awkDmg(M.base[k], tC.mul);
    for (let q = 0; q < tC.n; q++) awkShotAdd(c, e, x, y, up + (q - (tC.n - 1) / 2) * 0.7 + (Math.random() - 0.5) * 0.3, tC.speed, tC.range, tC.r, d, 1, AWK_FX.ember, true, AWK_END.blast, tC.endR, d, AWK_FX.erupt);
    awkCount(e, 3);
  }
  let best = -1, br = r0 + BS * 0.3;
  if (M.drip[k] > 0) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){
    if (!dx && !dy || !blockAlive(gx + dx, gy + dy)) continue;
    const r = Math.hypot(x + dx * BS, y + dy * BS);
    if (r < br){ br = r; best = (gy + dy) * D + gx + dx; }
  }
  if (best >= 0){ M.cell[k] = best; M.drip[k]--; M.left[k] = e.burnSec; M.tick[k] = 0; M.at[k] = now; delve.drips++; return; }
  M.live[k] = 0; M.n--;
  const A = awkOf(e, 1);
  if (A && !c.docked()){ awkZoneAdd(c, e, x, y, A.r, A.sec, A.hz, awkDmg(M.base[k], A.mul), AWK_FX.lava, 0, 0, 0); awkCount(e, 1); }   // 溶岩だまり
}
function magmaStep(dt, now){
  const M = magma;
  if (!M.n) return;
  for (let k = 0; k < MAGMA_MAX; k++){
    if (!M.live[k]) continue;
    const i = M.cell[k], c = SHIPS[M.own[k]], e = EQUIPS[AWK_KEYS[M.eq[k]]];
    if (!cellAlive(i)){ magmaFlow(k, now); continue; }
    M.left[k] -= dt;
    if (M.left[k] <= 0){ M.live[k] = 0; M.n--; continue; }
    M.tick[k] += dt;
    const gap = 1 / e.burnHz;
    if (M.tick[k] < gap) continue;
    M.tick[k] -= gap;
    if (!c.live()) continue;
    hitOwn = M.own[k];
    damageBlock(i, cellDmg(M.dmg[k], i, false), now, e);
    c.work(); delve.burns++;
    const B = awkOf(e, 2);
    if (B && !c.docked() && now >= c.awk[DQ.erupt]){   // 噴火
      c.awk[DQ.erupt] = now + B.cd * 1000;
      awkBlast(c, e, g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, B.r, awkDmg(M.base[k], B.mul), now, AWK_FX.erupt, 520);
      awkCount(e, 2);
    }
    hitOwn = 0;
    if (!cellAlive(i)) magmaFlow(k, now);
  }
}

/* ---------- 火炎放射器 ---------- */
// 船 c の火炎放射器 e が 1 回噴く (game/gun.js の gunFire から)
function flameFire(c, e, now){
  const b = c.body, ca = Math.cos(b.angle), sa = Math.sin(b.angle), R = weaponStat(e, "reach"), cone = e.shot.cone, cc = Math.cos(cone);
  const dmg = weaponDmg(e), live = c.live(), g = c.guns.wing;
  g.flameAt = now; g.flameR = R;
  if (!live) return;
  hitOwn = c.id;
  let hit = false;
  for (let m = 0; m < e.muzzles.length; m++){
    const o = gunMuzzle(c, e.muzzles[m]), x0 = o.x, y0 = o.y;
    const gx0 = w2g(Math.min(x0, x0 + ca * R) - R * 0.45), gx1 = w2g(Math.max(x0, x0 + ca * R) + R * 0.45);
    const gy0 = w2g(Math.min(y0, y0 + sa * R) - R * 0.45), gy1 = w2g(Math.max(y0, y0 + sa * R) + R * 0.45);
    let got = 0;
    for (let gy = gy0; gy <= gy1 && got < FLAME_CELLS; gy++) for (let gx = gx0; gx <= gx1 && got < FLAME_CELLS; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;   // むき出しのブロックだけ (炎は面を焼く)
      const dx = g2w(gx) + BS / 2 - x0, dy = g2w(gy) + BS / 2 - y0, l = Math.hypot(dx, dy);
      if (l > R + BS * 0.5 || (l > BS * 0.7 && (dx * ca + dy * sa) / l < cc)) continue;
      damageBlock(i, cellDmg(dmg, i, false), now, e);
      got++; hit = true; delve.flameCells++;
    }
    // 宇宙基地では大水晶にも当たる (ふつうの攻撃)
    const mx = x0 + ca * R * 0.6, my = y0 + sa * R * 0.6;
    if (crystalTouch(mx, my, R * 0.3)){ crystalHit(mx, my, 1, dmg, now, awkHitO, e); hit = true; }
  }
  hitOwn = 0;
  if (!hit) return;
  c.work(); delve.flames++;
  if (!state.fxLow && Math.random() < 0.3) spawnSparks(b.x + ca * R * 0.7, b.y + sa * R * 0.7, MAT_ID.coal, now, b.angle + Math.PI);
  if (c.docked()) return;
  // 覚醒の追加効果
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  const tx = b.x + ca * (R * 0.9 + 8), ty = b.y + sa * (R * 0.9 + 8);
  if (A && now >= q[DQ.spark]){   // 火の粉
    q[DQ.spark] = now + A.cd * 1000;
    const up = awkUp(tx, ty), d = awkDmg(dmg, A.mul);
    for (let k = 0; k < A.n; k++) awkShotAdd(c, e, tx, ty, up + (Math.random() - 0.5) * 1.6, A.speed, A.range, A.r, d, 1, AWK_FX.ember, true, AWK_END.blast, A.endR, d, AWK_FX.ember);
    awkCount(e, 1);
  }
  if (B && now >= q[DQ.haze]){   // 陽炎
    q[DQ.haze] = now + B.cd * 1000;
    awkZoneAdd(c, e, tx, ty, B.r, B.sec, B.hz, awkDmg(dmg, B.mul), AWK_FX.haze, 0, 0, 0);
    awkCount(e, 2);
  }
  if (C && now >= q[DQ.vortex]){   // 火炎旋風
    q[DQ.vortex] = now + C.cd * 1000;
    const o = awkAt(c, 30, 0);
    awkZoneAdd(c, e, o.x, o.y, C.r, C.sec, C.hz, awkDmg(dmg, C.mul), AWK_FX.flare, 0, ca * C.speed, sa * C.speed);
    sfxAt("bomb/boom", o.x, o.y, c.id ? 0.25 : 0.45, 1.6);
    awkCount(e, 3);
  }
}

/* ---------- チェーンソー ---------- */
// 線分 (x0, y0)-(x1, y1) の太さ rad の帯に触れたブロックに、威力 dmg を n 回 (cutCircle の帯の版)。触れていたら true
function sawCut(x0, y0, x1, y1, rad, n, dmg, now, o, e){
  const vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy || 1, r2 = rad * rad;
  const gx0 = w2g(Math.min(x0, x1) - rad), gx1 = w2g(Math.max(x0, x1) + rad), gy0 = w2g(Math.min(y0, y1) - rad), gy1 = w2g(Math.max(y0, y1) + rad);
  let hit = false, best = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const bx = g2w(gx), by = g2w(gy), mx = bx + BS / 2, my = by + BS / 2;
    const t = clamp(((mx - x0) * vx + (my - y0) * vy) / vv, 0, 1), px = x0 + vx * t, py = y0 + vy * t;   // 帯の上でブロックの中心にいちばん近い点
    const cx = clamp(px, bx, bx + BS), cy = clamp(py, by, by + BS);
    if ((px - cx) * (px - cx) + (py - cy) * (py - cy) > r2) continue;
    const i = gy * D + gx;
    hit = true;
    const pd = (cx - x0) * (cx - x0) + (cy - y0) * (cy - y0);
    if (pd < best){ best = pd; o.contactX = cx; o.contactY = cy; o.contactMat = ORIG[i]; o.contactI = i; }
    if (n > 0) damageBlock(i, n * cellDmg(dmg, i, false), now, e);
  }
  if (crystalTouch(x1, y1, rad)){ hit = true; crystalHit(x1, y1, n, dmg, now, o, e); }   // (宇宙基地の大水晶: ふつうの攻撃)
  return hit;
}
// 船 c の両翼のチェーンソー e (game/blade.js の bladeStep から)。sound = 削る音を鳴らす (自機)
function sawStep(c, e, dt, now, sound){
  const w = c.blade, b = c.body, live = c.live(), dmg = weaponDmg(e), hz = weaponStat(e, "hz"), n0 = hitCount(w, hz, dt), n = live ? n0 : 0;
  const ca = Math.cos(b.angle), sa = Math.sin(b.angle), L = weaponStat(e, "len"), rad = e.radius, f = e.at[0];
  const C = awkOf(e, 3), back = C ? L * C.k : 0;
  w.size = L / e.len;
  let sounded = !sound;
  const spark = w.sparkT <= 0 && !state.fxLow;
  for (let side = -1; side <= 1; side += 2){
    const s = e.at[1] * side, x0 = b.x + ca * f - sa * s, y0 = b.y + sa * f + ca * s;
    let on = sawCut(x0, y0, x0 + ca * L, y0 + sa * L, rad, n, dmg, now, w, e);
    if (back && sawCut(x0 - ca * 4, y0 - sa * 4, x0 - ca * (4 + back), y0 - sa * (4 + back), rad, n, dmg, now, awkHitO, e)){   // 双頭鋸: 後ろにも
      on = true;
      if (n > 0) awkCount(e, 3);
    }
    if (!on || !live) continue;
    w.on = true;
    if (n > 0 && !sounded){ sounded = true; sndHit(1, w.contactMat, w.contactX, w.contactY, w.contactI); }
    if (spark) spawnSparks(w.contactX, w.contactY, w.contactMat, now, Math.atan2(b.y - w.contactY, b.x - w.contactX));
  }
  if (w.on){
    c.work(); w.hitN = n;
    if (n > 0) delve.saws += n;
    if (!c.docked()){
      const A = awkOf(e, 1), B = awkOf(e, 2), q = c.awk;
      if (A && now >= q[DQ.chip]){   // 刃こぼれ: 両方の帯の先から
        q[DQ.chip] = now + A.cd * 1000;
        for (let side = -1; side <= 1; side += 2){
          const o = awkAt(c, f + L, e.at[1] * side);
          awkShotAdd(c, e, o.x, o.y, b.angle + side * 0.12 + (Math.random() - 0.5) * 0.2, A.speed, A.range, A.r, awkDmg(dmg, A.mul), A.pierce, AWK_FX.tooth, false, AWK_END.none, 0, 0, -1);
        }
        awkCount(e, 1);
      }
      if (B && now >= q[DQ.disc]){   // 丸鋸
        q[DQ.disc] = now + B.cd * 1000;
        const o = awkAt(c, 24, 0);
        awkShotAdd(c, e, o.x, o.y, b.angle, B.speed, B.range, B.r, awkDmg(dmg, B.mul), B.pierce, AWK_FX.disc, false, AWK_END.none, 0, 0, -1);
        sfxAt("blade/slice", o.x, o.y, c.id ? 0.4 : 0.8, 0.7);
        awkCount(e, 2);
      }
    }
  }
  hitSpend(w, hz, n, w.on);
  if (spark && w.on) w.sparkT = 0.07;
  w.sparkT -= dt;
  w.amp = clamp(w.amp + (w.on ? 5 : -2.5) * dt, 0, 1);
  w.spin = (w.spin + dt * (6 + 10 * w.amp)) % 1000;   // 鋸の歯が流れる (描画)
}

// 毎フレーム (game/loop.js): 焼けているブロック
function updateDelve(dt, now){
  magmaStep(dt, now);
  delveBotStep(dt, now);   // 連続発破とドリル爆弾 (game/delve-bot.js)
}
