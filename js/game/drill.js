"use strict";
/* =========================================================
   game/drill.js - ドリル (メインウェポン。機首の近接装備) と、ブロックへのダメージ・壊した時の獲得

   - ダメージはすべて 1 以上の整数。1秒に hz 回、max(1, 威力 − 装甲) ずつ HP を減らす (blockDmg。小数は使わない)
   - enHits 回当てるごとに機体の耐久 (エネルギー) が 1 減る。尽きたら掘れない (空回り) → 宇宙基地で修復 (game/base.js)
   - 威力が装甲に届かない硬いブロックを掘ると「強化しよう」と知らせる
   - 機首の先 (reach) にある半径 radius の円に触れているブロックを削る
   - 止まっていても、先端が触れているブロックは削り続ける (壊れて届かなくなったら止まる)
   - 当てるたびに与ダメージの数字が出る (render/dmg-pop.js。とどめの一撃は大きく)
   - 壊したブロックの素材はその場で手に入る。経験値でレベルが上がると耐久の上限が増える (武器の威力は上がらない)
   サブウェポン (game/blade.js) とボット (game/bot.js) も、ここの hitCount / cutCircle / damageBlock を使う
   音 (削る・壊す・レベルアップ・発見) は game/sound.js の sndHit / sndBreak などを呼ぶだけ
   ========================================================= */

// 描画とHUDが見るドリルの状態
const drill = {
  on: false,          // いまブロックを削っているか
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // 削っている点 (火花を出す場所・削る音) とそのセル
  spin: 0,            // ビットの回転位相 (描画用)
  heat: 0,            // 先端の赤熱 (0〜1)
  sparkT: 0,
  hitT: 0,            // 次に当てるまでの溜め (hitCount)
};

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
  spawnDmgPop(i, dmg, e ? e.kind : "", kill, now);
  if (kill) breakBlock(i, now);
}

/* 円 (tx, ty, rad) に触れているブロック全部に、威力 dmg を n 回当てる (装甲はブロックごとに引く。n = 0 なら触れているかを見るだけ)。
   触れていたら true。o.contactX / contactY / contactMat / contactI に、(nx, ny) にいちばん近い接点を書く (火花の位置・削る音)
   e = 当てた装備 (damageBlock へ) */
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
      if (n > 0) damageBlock(i, n * blockDmg(dmg, ORIG[i]), now, e);
    }
  }
  return hit;
}

let hardT = 0;   // 「硬すぎる」の知らせの間隔
function updateDrill(dt, now){
  const e = equippedIn("nose");
  drill.on = false;
  hardT -= dt;
  if (e && e.kind === "drill"){
    const dmg = weaponDmg(e), n = energyHits(hitCount(drill, e.hz, dt));
    const tx = player.x + Math.cos(player.angle) * e.reach, ty = player.y + Math.sin(player.angle) * e.reach;
    const touch = cutCircle(tx, ty, e.radius, n, dmg, now, drill, player.x, player.y, e);
    drill.on = touch && state.hp > 0;   // 耐久が尽きたら空回り
    if (touch && n > 0){
      spendHits(e, n);
      if (MAT_AR[drill.contactMat] >= dmg && hardT <= 0){   // 威力が装甲に届かない
        hardT = 45;
        toast(`${MATS[drill.contactMat].name}は硬すぎる — 宇宙基地でドリルを強化しよう`, "warn", "hard");
      }
    }
    if (touch && !drill.on) noteEmpty();
    if (drill.on && n > 0) sndHit(0, drill.contactMat, drill.contactX, drill.contactY, drill.contactI);   // 削る音 (game/sound.js)
    hitSpend(drill, e.hz, n, drill.on);
  }
  // 回転: 削っている間は速く、移動中は中くらい、止まっていてもゆっくり回る
  const spinSpeed = drill.on ? 30 : player.moving ? 12 : 4;
  drill.spin = (drill.spin + spinSpeed * dt) % 1000;
  drill.heat = clamp(drill.heat + (drill.on ? 0.7 : -0.9) * dt, 0, 1);
  if (drill.on){
    drill.sparkT -= dt;
    if (drill.sparkT <= 0){ drill.sparkT = 0.035; spawnSparks(drill.contactX, drill.contactY, drill.contactMat, now, player.angle + Math.PI); }
  }
}

function breakBlock(i, now){
  const m = ORIG[i];
  if (!destroyCell(i)) return;
  const mat = MATS[m], gx = i % D, gy = (i / D) | 0;
  const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
  // 素材の獲得
  state.mats[mat.key] = (state.mats[mat.key] || 0) + 1;
  if (!state.found[mat.key]){
    state.found[mat.key] = true;
    toast(`新素材「${mat.name}」を発見`, "good");
    sndDiscover();
    panelDirty = true;
  }
  spawnBreakFx(cx, cy, m, now);
  sndBreak(m, cx, cy);   // 壊す音 (このフレームの分をまとめて鳴らす: game/sound.js)
  addXp(mat.xp, now);
  if (planetBroken >= PLANET_TOTAL){ toast(`${PLANET_NAME} を掘り尽くした！`, "good"); sndClear(); }
}

// 経験値。レベルが上がると耐久の上限が増え、増えた分だけ耐久も回復する (武器の威力は上がらない)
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
    toast(`レベルアップ！ Lv ${state.lv} — 耐久 ${fmt(shipMaxHp())}`, "good", "lvup");
    spawnLevelFx(now);
    sndLevelUp();
    panelDirty = true;
  }
}
