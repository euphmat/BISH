"use strict";
/* =========================================================
   game/drill.js - ドリル (メインウェポン。機首の近接装備) と、ブロックへのダメージ・壊した時の獲得

   - ダメージはすべて 1 以上の整数。1秒に hz 回、max(1, 威力 − 装甲) ずつ HP を減らす (blockDmg。小数は使わない)。地中では地圧も引く (data/planet.js の cellDmg)
   - 削っている間は機体の耐久 (エネルギー) が決まった速さで減る (markWork → ENERGY_WORK。武器の数・強さによらない: data/ship.js)
     尽きたら掘れない (空回り) → 宇宙基地で修復 (game/base.js)
   - 機首の先 (reach) にある半径 radius の円に触れているブロックを削る
   - 覚醒すると攻撃速度 (1秒に当てる回数) が上がる (data/equipment.js の awake。weaponStat(e, "hz"))
   - 止まっていても、先端が触れているブロックは削り続ける (壊れて届かなくなったら止まる)
   - 当てるたびに与ダメージの数字が出る (render/dmg-pop.js。とどめの一撃は大きく)
   - 壊したブロックの素材は飛び散り、拾うと積み荷に入る (game/drops.js。積載量まで。宇宙基地で倉庫へ移り、経験値もそこで入る: game/cargo.js)
     経験値でレベルが上がると、耐久の上限・積載量・武器の威力が上がる (ユーザーの指示)
   サブウェポン (game/blade.js) とボット (game/bot.js) も、ここの hitCount / cutCircle / damageBlock を使う
   武器は「船」(自機 SHIP_MAIN / サブ機 subs[k].ship: game/sub.js) を受け取って動く (drillStep)。updateDrill は自機の分 (耐久切れの知らせ・削る音)
   cutCircle は宇宙基地の大水晶にも当たる (game/crystal.js)
   音 (削る・壊す・レベルアップ・発見) は game/sound.js の sndHit / sndBreak などを呼ぶだけ
   ========================================================= */

// 描画とHUDが見るドリルの状態 (船ごとに1つ。自機は drill、サブ機は game/sub.js が drillMake で作る)
const drillMake = () => ({
  on: false,          // いまブロックを削っているか
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // 削っている点 (火花を出す場所・削る音) とそのセル
  spin: 0,            // ビットの回転位相 (描画用)
  heat: 0,            // 先端の赤熱 (0〜1)
  sparkT: 0,
  hitT: 0,            // 次に当てるまでの溜め (hitCount)
  hitN: 0,            // このフレームに当てた回数 (音)
  voltN: 0,           // 導線ドリル: 次に電気が走るまでに当てた回数 (game/volt.js)
  steam: 0, steamIdle: 0, steamX: 0, steamY: 0, puffT: 0,   // 蒸気ドリル: 蒸気の圧 (0〜1)・離れてからの秒・最後に削った所・湯気の間かく (game/steam.js)
  pile: 0, kick: 0,   // パイルバンカー: 杭のたまり (0〜1)・杭が伸びて戻る (1 → 0。描画) (game/delve.js)
});
const drill = drillMake();

/* 1秒に hz 回当てる。このフレームに当てる回数を返す。
   何にも触れていない間は1回分だけ溜めておく (触れた瞬間に当たる): 当てたあと hitSpend で溜めを使う */
function hitCount(o, hz, dt){
  o.hitT = Math.min(o.hitT + dt, 2 / hz);
  return Math.floor(o.hitT * hz);
}
function hitSpend(o, hz, n, touched){
  if (touched) o.hitT -= n / hz;
  else if (o.hitT > 1 / hz) o.hitT = 1 / hz;
}

// ブロックに整数のダメージを与える (装甲は引いたあとの値)。HP が 0 以下になったら壊す。e = 当てた装備 (与ダメージの数字の色: render/dmg-pop.js)
function damageBlock(i, dmg, now, e){
  HP[i] -= dmg;
  const kill = HP[i] <= 0;
  spawnDmgPop(i, dmg, e ? e.popKind || e.kind : "", kill, now);
  if (kill){ hitKill(i, dmg, now, e); breakBlock(i, now); }   // 手ごたえ (ヒットストップ: game/hitstop.js)
}

/* 円 (tx, ty, rad) に触れているブロック全部に、威力 dmg を n 回当てる (装甲はブロックごとに引く。n = 0 なら触れているかを見るだけ)。
   触れていたら true。o.contactX / contactY / contactMat / contactI に、(nx, ny) にいちばん近い接点を書く (火花の位置・削る音)
   e = 当てた装備 (damageBlock へ)。e.pierce なら装甲を引かない (毒。地圧は引く: data/planet.js の cellDmg) */
function cutCircle(tx, ty, rad, n, dmg, now, o, nx, ny, e){
  const r2 = rad * rad;
  const gx0 = w2g(tx - rad), gx1 = w2g(tx + rad), gy0 = w2g(ty - rad), gy1 = w2g(ty + rad);
  let best = Infinity, hit = false;
  for (let gy = gy0; gy <= gy1; gy++){
    for (let gx = gx0; gx <= gx1; gx++){
      if (!blockAlive(gx, gy)) continue;
      const bx = g2w(gx), by = g2w(gy);
      const cx = clamp(tx, bx, bx + BS), cy = clamp(ty, by, by + BS);
      if ((tx - cx) * (tx - cx) + (ty - cy) * (ty - cy) > r2) continue;
      const i = gy * D + gx;
      hit = true;
      const pd = (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny);
      if (pd < best){ best = pd; o.contactX = cx; o.contactY = cy; o.contactMat = ORIG[i]; o.contactI = i; }
      if (n > 0) damageBlock(i, n * cellDmg(dmg, i, !!e && e.pierce), now, e);
    }
  }
  // 宇宙基地の司令塔の大水晶 (ブロックではないが、同じように当たる: game/crystal.js)
  if (crystalTouch(tx, ty, rad)){ hit = true; crystalHit(tx, ty, n, dmg, now, o, e); }
  return hit;
}

/* 船 c (自機 SHIP_MAIN / サブ機 subs[k].ship: game/sub.js) のドリル。先端がブロックに触れていたら true (削れたかは c.drill.on)
   c.body = 位置と向き (x, y, angle, moving) / c.eq() = 装備 / c.live() = 耐久が残っているか / c.work() = 「掘っている」にする */
function drillStep(c, dt, now){
  const e = equipOf(c.eq(), "nose"), w = c.drill, b = c.body;
  w.on = false; w.hitN = 0;
  let touch = false;
  if (e && e.pile){ touch = pileStep(c, e, dt, now); w.steam = 0; }   // パイルバンカー (game/delve.js)
  else if (e && e.kind === "drill"){
    const live = c.live(), dmg = weaponDmg(e), hz = weaponStat(e, "hz"), n0 = hitCount(w, hz, dt), n = live ? n0 : 0;
    const tx = b.x + Math.cos(b.angle) * e.reach, ty = b.y + Math.sin(b.angle) * e.reach;
    if (e.press) hitMul = steamMul(c, e);   // 蒸気ドリル: 蒸気の圧の分だけ強く・満圧ならピストン打ち (game/steam.js)
    touch = cutCircle(tx, ty, e.radius, e.press ? steamHits(c, e, n) : n, dmg, now, w, b.x, b.y, e);
    hitMul = 1;
    if (awkDrillBits(c, e, n, dmg, now)) touch = true;   // 覚醒: ツインドリル・トライドリル (game/awake.js)
    w.on = touch && live;   // 耐久が尽きたら空回り
    if (w.on){
      c.work(); w.hitN = n;
      if (n > 0){
        awkDrillShock(c, e, n, dmg, now);   // 覚醒: 衝撃波 (game/awake.js)
        if (e.volt) voltStep(c, e, n, dmg, now);   // 導線ドリルの電気 (game/volt.js)
        gemNoseHit(c, e, dmg, now, w.contactX, w.contactY, w.contactI);   // 宝石: 氷結晶・導銅晶・水脈晶・星屑晶 (game/gem.js)
      }
    }
    if (e.press) steamStep(c, e, dt, now, n, dmg);
    else w.steam = 0;
    hitSpend(w, hz, n, w.on);
  } else w.steam = 0;
  // 回転: 削っている間は速く、移動中は中くらい、止まっていてもゆっくり回る
  const spinSpeed = w.on ? 30 : b.moving ? 12 : 4;
  w.spin = (w.spin + spinSpeed * dt) % 1000;
  w.heat = clamp(w.heat + (w.on ? 0.7 : -0.9) * dt, 0, 1);
  if (w.on){
    w.sparkT -= dt;
    if (w.sparkT <= 0){ w.sparkT = 0.035; spawnSparks(w.contactX, w.contactY, w.contactMat, now, b.angle + Math.PI); }
  }
  return touch;
}
// 自機のドリル (耐久切れの知らせと、削る音)
function updateDrill(dt, now){
  const touch = drillStep(SHIP_MAIN, dt, now);
  if (touch && !drill.on) noteEmpty();
  if (drill.on && drill.hitN > 0) sndHit(0, drill.contactMat, drill.contactX, drill.contactY, drill.contactI);   // 削る音 (game/sound.js)
}

function breakBlock(i, now){
  const m = ORIG[i], ore = RARE[i] ? oreAt(i) : -1;   // 激レア鉱石 (壊す前に見る: data/sword.js)
  if (!destroyCell(i)) return;
  const mat = MATS[m], gx = i % D, gy = (i / D) | 0;
  const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
  // 素材はその場に飛び散る。自機が近づくと拾って積み荷へ (満杯・拾わない素材は残る。game/drops.js)。経験値も積み荷と一緒に、宇宙基地で入る
  spawnDrop(cx, cy, m, now);
  gemRoll(m, cx, cy, now);   // 宝石 (ジェム): その素材を決まった数だけ掘ると 1 つ出る (game/gem.js)
  if (ore >= 0) oreBroke(ore, cx, cy, now);   // 激レア鉱石: 剣が飛び散る (game/sword.js)
  dropsWake(gx, gy);   // このブロックに乗っていた素材は、また落ちる
  if (!state.found[mat.key]){
    state.found[mat.key] = true;
    sndDiscover();
    hitPunch(cx, cy, 0.6);   // はじめての素材は手ごたえも大きく
    panelDirty = true;
  }
  if (m === MAT_ID.fossil) fossilFound(i, cx, cy, now);   // 化石の図鑑 (game/fossil.js)
  spawnBreakFx(cx, cy, m, now);
  sndBreak(m, cx, cy);   // 壊す音 (このフレームの分をまとめて鳴らす: game/sound.js)
  if (planetBroken >= PLANET_TOTAL) sndClear();
}

// 経験値 (宇宙基地での帰還の集計から: game/cargo.js)。レベルが上がると耐久の上限が増え、増えた分だけ耐久も回復する。
//   積載量 (data/ship.js の lvCargoK) と武器の威力 (data/equipment.js の lvDmg) も上がる (ユーザーの指示)
function addXp(n, now){
  state.xp += n;
  let up = 0;
  while (state.xp >= xpNeed(state.lv)){
    state.xp -= xpNeed(state.lv);
    state.lv++;
    up++;
  }
  if (up){
    state.hp = Math.min(shipMaxHp(), state.hp + HULL_PER_LV * up);
    spawnLevelFx(now);
    sndLevelUp();
    panelDirty = true;
  }
}
