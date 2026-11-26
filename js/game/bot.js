"use strict";
/* =========================================================
   game/bot.js - ボット (自機のまわりを飛び回り、近くのブロックを自分で選んで壊す)

   - 自機から range 以内で空気に面しているブロックのうち、ボットにいちばん近いものを狙う (0.2秒ごとに探す)
     威力が装甲に届かない硬いブロックは狙わない (耐久のむだ使いになるので)
   - 狙ったブロックの、自機の側のそばまで飛び、1秒に hz 回 雷を落とす (ダメージは max(1, 威力 − 装甲))
   - 雷を enHits 回落とすごとに機体の耐久が 1 減る。耐久が尽きたら狙わずに自機のまわりを回る
   - 狙うものが無いときは自機のまわりを回る。自機から離れるほど速く追いかけ (高速移動にもついて来る)、
     離れすぎたら自機のそばへ飛び移る
   - ボットは雲なので、ブロックを通り抜けて飛ぶ
   描画は render/art.js の EQUIP_ART.bot_cloud.drawWorld
   ========================================================= */

const BOT_ORBIT_R = 34;    // 狙うものが無いときに回る半径
const BOT_HOVER = 22;      // 狙ったブロックの中心から、このくらい離れて浮かぶ
const BOT_ZAP_R = 30;      // 雷が届く距離 (ブロックの面まで)
const BOT_WARP = 900;      // これより離れたら自機のそばへ飛び移る
const bot = {
  active: false,           // ボットを付けていて、いま飛んでいるか
  x: 0, y: 0, vx: 0, vy: 0, face: 1,
  target: -1,              // 狙っているセル (-1 = なし)
  seekT: 0, hitT: 0, orbit: 0,
  zapAt: -1e9,             // 最後に雷を落とした時刻 (描画用)
  bolt: new Float32Array(12),   // 雷の折れ線 (6点・ワールド座標。落とすたびに書き直す)
};

function botPlace(){ bot.x = player.x - 30; bot.y = player.y - 24; bot.vx = bot.vy = 0; bot.target = -1; }

// 狙うブロック: 自機から range 以内・空気に面している (LIGHT = 1)・装甲が威力 dmg より低い・ボットにいちばん近い
function botFindTarget(range, dmg){
  const r = Math.ceil(range / BS), cgx = w2g(player.x), cgy = w2g(player.y), r2 = range * range;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || MAT_AR[ORIG[i]] >= dmg) continue;
      const cx = g2w(gx) + BS / 2 - player.x, cy = g2w(gy) + BS / 2 - player.y;
      if (cx * cx + cy * cy > r2) continue;
      const bx = cx + player.x - bot.x, by = cy + player.y - bot.y, d = bx * bx + by * by;
      if (d < bd){ bd = d; best = i; }
    }
  }
  return best;
}

function updateBot(dt, now){
  const e = equippedIn("bot");
  if (!e || e.kind !== "bot"){ bot.active = false; return; }
  if (!bot.active){ bot.active = true; botPlace(); }
  let dp = Math.hypot(bot.x - player.x, bot.y - player.y);
  if (dp > BOT_WARP){ botPlace(); dp = Math.hypot(bot.x - player.x, bot.y - player.y); }

  // 狙い: 壊れた / 自機から離れすぎたら探し直す
  if (bot.target >= 0){
    const i = bot.target, cx = g2w(i % D) + BS / 2 - player.x, cy = g2w((i / D) | 0) + BS / 2 - player.y, lim = e.range * 1.25;
    if (!cellAlive(i) || cx * cx + cy * cy > lim * lim) bot.target = -1;
  }
  const dmg = weaponDmg(e);
  if (state.hp <= 0) bot.target = -1;   // 耐久が尽きた
  bot.seekT -= dt;
  if (bot.target < 0 && bot.seekT <= 0 && state.hp > 0){ bot.seekT = 0.2; bot.target = botFindTarget(e.range, dmg); }

  // 行き先: 狙ったブロックの自機の側 / 無ければ自機のまわり
  let gx, gy;
  if (bot.target >= 0){
    const cx = g2w(bot.target % D) + BS / 2, cy = g2w((bot.target / D) | 0) + BS / 2;
    const dx = player.x - cx, dy = player.y - cy, d = Math.hypot(dx, dy) || 1;
    gx = cx + dx / d * BOT_HOVER; gy = cy + dy / d * BOT_HOVER;
  } else {
    bot.orbit = (bot.orbit + dt * 1.3) % (Math.PI * 2);
    gx = player.x + Math.cos(bot.orbit) * BOT_ORBIT_R; gy = player.y + Math.sin(bot.orbit) * BOT_ORBIT_R * 0.8 - 6;
  }
  // 速さ: ふだんは speed。自機から range より離れるほど速く
  const max = e.speed + Math.max(0, dp - e.range) * 6;
  let wx = (gx - bot.x) * 5, wy = (gy - bot.y) * 5;
  const wl = Math.hypot(wx, wy);
  if (wl > max){ wx *= max / wl; wy *= max / wl; }
  const k = Math.min(1, dt * 8);
  bot.vx += (wx - bot.vx) * k; bot.vy += (wy - bot.vy) * k;
  bot.x += bot.vx * dt; bot.y += bot.vy * dt;
  if (Math.abs(bot.vx) > 25) bot.face = bot.vx > 0 ? 1 : -1;

  // 雷: 狙ったブロックの面に届く距離なら当てる
  const n = energyHits(hitCount(bot, e.hz, dt));
  let zapping = false;
  if (bot.target >= 0){
    const i = bot.target, bx = g2w(i % D), by = g2w((i / D) | 0);
    const cx = clamp(bot.x, bx, bx + BS), cy = clamp(bot.y, by, by + BS);
    if ((cx - bot.x) * (cx - bot.x) + (cy - bot.y) * (cy - bot.y) < BOT_ZAP_R * BOT_ZAP_R){
      zapping = true;
      bot.face = cx >= bot.x ? 1 : -1;
      if (n > 0){
        const m = ORIG[i];
        botBolt(cx, cy, now);
        damageBlock(i, n * blockDmg(dmg, m), now, e);
        spendHits(e, n);
        sndZap(cx, cy, m, i);   // 雷と削る音 (game/sound.js)
        spawnSparks(cx, cy, m, now, Math.atan2(bot.y - cy, bot.x - cx));
      }
    }
  }
  hitSpend(bot, e.hz, n, zapping);
}

// 雷の折れ線を作る (雲の下から当たる点まで。途中の4点を横に揺らす)
function botBolt(x, y, now){
  bot.zapAt = now;
  const sx = bot.x, sy = bot.y + 3, dx = x - sx, dy = y - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, b = bot.bolt;
  for (let k = 0; k < 6; k++){
    const t = k / 5, j = k === 0 || k === 5 ? 0 : (Math.random() - 0.5) * 8;
    b[k * 2] = sx + dx * t + nx * j; b[k * 2 + 1] = sy + dy * t + ny * j;
  }
}
