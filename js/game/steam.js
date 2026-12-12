"use strict";
/* =========================================================
   game/steam.js - 蒸気ドリル (メインウェポン。組み合わせの装備 = 水・石炭・石・粘土・木材。ユーザーの指示: 既存の素材を複数組み合わせて新装備)

   - 削るのはスターター・ドリルと同じ (kind drill: game/drill.js の drillStep)。ここは **蒸気の圧** だけ:
       削っている間 (c.drill.on) は圧 (c.drill.steam。0〜1) が steamSec 秒で満ちる。ブロックを砕いて先端が離れても STEAM_HOLD 秒は残り、
       そのあとは STEAM_DROP 秒で抜ける。威力の倍率 = 1 + (press ÷ 100 − 1) × 圧 (steamMul。press は満圧のときの %)。drillStep が当てる前に hitMul へ書き、当てたら 1 に戻す
       (data/planet.js の cellDmg が、装甲と地圧を引いて 1 以上残った分にだけ掛ける = 地圧の壁はそのまま)。大水晶には掛けない (cellDmg を通らない)
   - 覚醒の追加効果 (data/equipment.js の AWK.drill_steam):
       ピストン打ち (段 1) = 圧が満ちている間は、1 回の当たりが k 回分 (steamHits)
       圧力解放 (段 2) = 削るのをやめて圧が抜けるとき、残っていた圧が min より多ければ、削っていた所で爆ぜる (半径 r × 圧・威力 × mul × 圧の倍率)
       間欠泉 (段 3) = 満圧の間 cd 秒ごとに、削っている所のまわり range のブロック n か所から、少しあとに蒸気が噴き上がる (awkLater)
   - 宇宙基地に入港している間は、圧力解放と間欠泉を出さない (大水晶を削らない: 大水晶を削るのは入港中のふつうの攻撃だけ)
   - どれも撃った船の耐久が尽きていたら当てない・当たったら c.work() (awkBlast)。圧が満ちている間は、ボイラーの弁から湯気 (見た目だけ)
   船ごとの状態はドリルの入れ物 (c.drill: game/drill.js の drillMake): steam = 圧 / steamIdle = 離れてからの秒 / steamX・steamY = 最後に削った所 / puffT = 湯気の間かく
   描画は render/art-deep.js の EQUIP_ART.drill_steam (圧の計器が光る)。絵は js/svg/equip-steam.js
   ========================================================= */

const STEAM_HOLD = 0.45;   // ブロックを砕いて先端が離れても、この秒は圧が残る (掘り進む間に抜けないように)
const STEAM_DROP = 0.6;    // そのあと、満圧から 0 まで抜ける秒
const steam = { full: 0, pistons: 0, vents: 0, geysers: 0, maxMul: 1 };   // 点検用

// いまの圧の威力の倍率 (1〜press ÷ 100)
const steamMul = (c, e) => 1 + (weaponStat(e, "press") / 100 - 1) * c.drill.steam;
// このフレームに当てる回数 (ピストン打ち: 満圧なら k 倍)
function steamHits(c, e, n){
  const A = awkOf(e, 1);   // (覚醒ごとに、打撃の数が増え (k)、満圧の手前 (at) から打てる)
  return A && n > 0 && c.drill.steam >= A.at ? n * Math.round(A.k) : n;
}

// 船 c の蒸気ドリル e の圧 (drillStep から。当てたあと。n = このフレームに当てた回数・dmg = 威力)
function steamStep(c, e, dt, now, n, dmg){
  const w = c.drill, live = c.live();
  if (w.on){
    w.steamIdle = 0; w.steamX = w.contactX; w.steamY = w.contactY;
    const p0 = w.steam;
    w.steam = Math.min(1, w.steam + dt / e.steamSec);
    if (w.steam >= 1 && p0 < 1) steam.full++;
    { const A = awkOf(e, 1); if (n > 0 && A && w.steam >= A.at){ steam.pistons += n; awkCount(e, 1); } }
    steam.maxMul = Math.max(steam.maxMul, steamMul(c, e));
  } else if (w.steam > 0){
    w.steamIdle += dt;
    if (w.steamIdle > STEAM_HOLD){
      // 圧力解放: 削るのをやめた。残っていた圧が削っていた所で爆ぜる
      const B = awkOf(e, 2);
      if (B && w.steam >= B.min && live && !c.docked()){
        const p = w.steam;
        hitMul = steamMul(c, e);
        awkBlast(c, e, w.steamX, w.steamY, B.r * (0.5 + 0.5 * p), awkDmg(dmg, B.mul), now, AWK_FX.vent, 520);
        hitMul = 1;
        if (!c.id) hitPunch(w.steamX, w.steamY, 0.16 * p);
        sfxAt("bomb/boom", w.steamX, w.steamY, (c.id ? 0.2 : 0.36) * p, 1.35);
        steam.vents++; awkCount(e, 2);
        w.steam = 0;
      } else w.steam = Math.max(0, w.steam - dt / STEAM_DROP);
    }
  }
  if (w.steam < 1) return;
  // 満圧: ボイラーの弁から湯気 (見た目だけ。機体の後ろの上)
  w.puffT -= dt;
  if (w.puffT <= 0 && !state.fxLow){
    w.puffT = 0.22;
    const o = awkAt(c, 3, -7.5);
    awkFxAdd(AWK_FX.vent, o.x, o.y, 4.5, now, 700);
  }
  // 間欠泉: まわりのブロックから蒸気が噴き上がる
  const C = awkOf(e, 3), q = c.awk;
  if (!C || !live || c.docked() || now < q[AWK_Q.geyser]) return;
  q[AWK_Q.geyser] = now + C.cd * 1000;
  const x0 = w.steamX, y0 = w.steamY, d = awkDmg(dmg, C.mul * steamMul(c, e));
  let got = 0;
  for (let k = 0; k < C.n * 4 && got < C.n; k++){
    const a = Math.random() * 6.283, l = 20 + Math.random() * (C.range - 20);
    const gx = w2g(x0 + Math.cos(a) * l), gy = w2g(y0 + Math.sin(a) * l);
    if (!blockAlive(gx, gy)) continue;
    const x = g2w(gx) + BS / 2, y = g2w(gy) + BS / 2;
    awkLaterAdd(c, e, x, y, C.r, d, C.sec + got * 0.09, AWK_FX.geyser);
    awkFxAdd(AWK_FX.vent, x, y, C.r * 0.45, now, 360);   // 噴き上がる前の小さな湯気
    got++;
  }
  if (got){ steam.geysers += got; awkCount(e, 3); sfxAt("gun/water", x0, y0, c.id ? 0.25 : 0.45, 0.55); }
}
