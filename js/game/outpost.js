"use strict";
/* =========================================================
   game/outpost.js - 増設基地の動き (入港・格納庫へ下ろす・輸送便)

   ユーザーの指示: 上の宇宙基地には手を加えず、惑星の左・右・下に基地を増やす (数字は data/outpost.js)。
   - 建てた基地の箱 (svg/outpost.js の大きさ。壁は無く、どこからでも入れる) に入ると入港 (game/base.js の updateBase が portAt で見る)。
     入港すると積み荷を格納庫へ下ろし (outBank。上限まで)、耐久を修復する (宇宙基地の outRep %)。制作・強化は宇宙基地でだけ
   - 格納庫に素材があると、輸送便が屋根から飛び立ち、惑星のまわりを弧を描いて宇宙基地へ運ぶ (1 便 outLoad 個)。
     届くと倉庫へ入り、大水晶の共鳴も溜まる (宇宙基地へ持ち帰ったのと同じ)。輸送便の中身もセーブされる (なくならない)
   - 帰りの見積もり・画面の端の矢印は、いちばん近い港 (宇宙基地か、建てた増設基地) を見る (nearestPort)。救難は宇宙基地へ
   サブ機も建てた増設基地を港として使う (ユーザーの指示: 拠点を活用して休む)。荷を格納庫へ下ろして修復し、そこから出撃する (game/sub.js の subPortPick)
   ========================================================= */

const OUT_N = OUT_ANGS.length;
const OUT_X = OUT_ANGS.map((th, k) => Math.cos(th) * OUT_R[k]), OUT_Y = OUT_ANGS.map((th, k) => Math.sin(th) * OUT_R[k]);
const OUT_ROT = OUT_ANGS.map(th => th + Math.PI / 2);   // 絵を回す角度 (絵の −y が惑星の外を向く)
// 基地の中の座標 (lx = 横, ly = 惑星の側が +) からワールドへ
const outWX = (k, lx, ly) => OUT_X[k] - Math.sin(OUT_ANGS[k]) * lx - Math.cos(OUT_ANGS[k]) * ly;
const outWY = (k, lx, ly) => OUT_Y[k] + Math.cos(OUT_ANGS[k]) * lx - Math.sin(OUT_ANGS[k]) * ly;

// 輸送便の道: 屋根の上から、惑星のまわりを弧を描いて宇宙基地の真ん中へ (極座標でなめらかに)
const OUT_FLY = OUT_ANGS.map((th, k) => {
  const r0 = OUT_R[k] - OUT_SHUTTLE_Y, r1 = -BASE_Y, dth = wrapAng(-Math.PI / 2 - th), bulge = 380 + Math.abs(dth) * 260;
  return { th0: th, dth, r0, r1, bulge, len: Math.abs(dth) * ((r0 + r1) / 2 + bulge * 0.64) + 200 };
});
const outFlyPos = { x: 0, y: 0, a: 0 };   // 使い回す
function outFlyAt(k, p){
  const F = OUT_FLY[k], q = p * p * (3 - 2 * p), q2 = Math.min(1, q + 0.01);   // ゆっくり出て、速く飛び、ゆっくり着く
  const t1 = F.th0 + F.dth * q, r1 = F.r0 + (F.r1 - F.r0) * q + Math.sin(Math.PI * q) * F.bulge;
  const t2 = F.th0 + F.dth * q2, r2 = F.r0 + (F.r1 - F.r0) * q2 + Math.sin(Math.PI * q2) * F.bulge;
  outFlyPos.x = Math.cos(t1) * r1; outFlyPos.y = Math.sin(t1) * r1;
  outFlyPos.a = Math.atan2(Math.sin(t2) * r2 - outFlyPos.y, Math.cos(t2) * r2 - outFlyPos.x);
  return outFlyPos;
}

const outpost = {
  suckAt: new Float64Array(OUT_N).fill(-1e9),   // 格納庫に下ろした時刻 (光る)
  landAt: new Float64Array(OUT_N).fill(-1e9),   // 輸送便が宇宙基地に着いた時刻
  fullAt: new Float64Array(OUT_N).fill(-1e9),   // 格納庫が満杯で下ろせなかった時刻 (知らせ)
  sent: 0, landed: 0,                           // 出た便・届いた便 (点検用)
};

const insideOut = (k, x, y) => outBuilt(k) && outBoxHas(k, x, y, 0);
// (x, y) がどの港の中か: 0 = 宇宙基地 / k + 1 = 増設基地 k / -1 = どこでもない
function portAt(x, y){
  if (insideBase(x, y)) return 0;
  for (let k = 0; k < OUT_N; k++) if (insideOut(k, x, y)) return k + 1;
  return -1;
}
// いちばん近い港 (宇宙基地か、建てた増設基地)。結果は使い回す
const nearPort = { port: 0, x: 0, y: 0, d: 0 };
function nearestPort(x, y){
  let port = 0, px = BASE_X, py = BASE_Y, bd = Math.hypot(x - BASE_X, y - BASE_Y);
  for (let k = 0; k < OUT_N; k++){
    if (!outBuilt(k)) continue;
    const d = Math.hypot(x - OUT_X[k], y - OUT_Y[k]);
    if (d < bd){ bd = d; port = k + 1; px = OUT_X[k]; py = OUT_Y[k]; }
  }
  nearPort.port = port; nearPort.x = px; nearPort.y = py; nearPort.d = bd;
  return nearPort;
}

/* 増設基地 k に入港: 積み荷を格納庫へ (上限まで。多い素材から)。経験値は下ろした分だけすぐ入る。集計の画面 (ui/bank.js) に渡す中身を返す */
function outBank(k, now){
  if (!cargo.n) return null;
  const o = state.out[k];
  let room = outCap(k) - siloCount(k);
  if (room <= 0){
    if (now - outpost.fullAt[k] > 6000){ outpost.fullAt[k] = now; sfx("ui/warn", 0.6); }
    return null;
  }
  const before = cargo.n, items = [];
  let total = 0;
  const keys = Object.keys(state.cargo).sort((a, c) => state.cargo[c] - state.cargo[a]);
  for (let i = 0; i < keys.length && room > 0; i++){
    const m = keys[i], n = Math.min(state.cargo[m], room);
    if (n <= 0) continue;
    o.silo[m] = (o.silo[m] || 0) + n;
    if (state.cargo[m] - n > 0) state.cargo[m] -= n; else delete state.cargo[m];
    room -= n; total += n;
    items.push({ key: m, n });
  }
  cargoRecount();
  if (!total) return null;
  const xp = total >= before ? state.cargoXp : Math.floor(state.cargoXp * total / before);
  state.cargoXp -= xp;
  bank.xpTotal = state.cargoXp + xp; bank.xpRate = 0;   // (集計の画面の経験値の数字。ここではすぐ入れる)
  if (xp > 0) addXp(xp, now);
  outpost.suckAt[k] = now;
  panelDirty = true;
  return { items, total, xp, now };
}

/* 素材を宇宙基地の倉庫へ入れる (輸送便・翼竜の運び屋から)。共鳴も溜まる。アイコンは (x, y) から倉庫の区画へ吸い込まれる */
function depositMain(mats, now, x, y){
  const items = [];
  let total = 0;
  for (const m in mats){ const n = mats[m]; if (!(n > 0)) continue; state.mats[m] = (state.mats[m] || 0) + n; items.push({ key: m, n }); total += n; }
  if (!total) return 0;
  items.sort((a, c) => c.n - a.n);
  whSuck(items, now, x, y);   // render/base.js
  fragChargeAdd(total);       // game/crystal.js
  panelDirty = true;
  return total;
}
/* 素材を増設基地 k の格納庫へ (翼竜の運び屋から)。入った数を返す (残りは mats に残る) */
function depositSilo(k, mats, now){
  let room = outCap(k) - siloCount(k), total = 0;
  const s = state.out[k].silo;
  for (const m in mats){
    if (room <= 0) break;
    const n = Math.min(mats[m], room);
    if (n <= 0) continue;
    s[m] = (s[m] || 0) + n; mats[m] -= n; room -= n; total += n;
  }
  if (total) outpost.suckAt[k] = now;
  return total;
}

/* 輸送便: 格納庫に素材があれば OUT_WAIT 秒後に飛び立ち、宇宙基地へ運んで戻る (戻りは描かない: 次の便はまた屋根から) */
function updateOutposts(dt, now){
  for (let k = 0; k < OUT_N; k++){
    if (!outBuilt(k)) continue;
    const o = state.out[k];
    if (o.fly){
      o.p = Math.min(1, o.p + dt * OUT_FLY_SPEED / OUT_FLY[k].len);
      if (o.p >= 1){
        depositMain(o.fly, now, BASE_X, BASE_Y);
        o.fly = null; o.p = 0;
        outpost.landAt[k] = now; outpost.landed++;
        sfxAt("dock", BASE_X, BASE_Y, 0.35, 1.3);
      }
      continue;
    }
    if (!siloCount(k)){ o.t = 0; continue; }
    o.t += dt;
    if (o.t < OUT_WAIT) continue;
    // 積む: 多い素材から 1 便の分だけ
    let room = outLoad(k);
    const fly = {}, keys = Object.keys(o.silo).sort((a, c) => o.silo[c] - o.silo[a]);
    for (let i = 0; i < keys.length && room > 0; i++){
      const m = keys[i], n = Math.min(o.silo[m], room);
      fly[m] = n; room -= n;
      if (o.silo[m] - n > 0) o.silo[m] -= n; else delete o.silo[m];
    }
    o.fly = fly; o.p = 0; o.t = 0;
    outpost.sent++;
    sfxAt("boost/on", OUT_X[k], OUT_Y[k], 0.35, 1.4);
  }
}
