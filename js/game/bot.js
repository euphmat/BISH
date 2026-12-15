"use strict";
/* =========================================================
   game/bot.js - ボット (自機のまわりを飛び回り、近くのブロックを自分で選んで壊す)

   - 自機から range 以内で空気に面しているブロックのうち、ボットにいちばん近いものを狙う (0.2秒ごとに探す)
     威力が装甲 + 地圧 (cellAr) に届かない硬いブロックは狙わない (1 ずつしか入らないので)
   - 狙ったブロックの、自機の側のそばまで飛び、1秒に hz 回 雷を落とす (ダメージは max(1, 威力 − 装甲))
   - ボットの雷は機体の耐久を使わない (ユーザーの指示。markWork しない = 「掘っている」に数えない)。耐久が尽きたら (救難の間) 狙わずに自機のまわりを回る
   - 狙うものが無いときは自機のまわりを回る。自機から離れるほど速く追いかけ (高速移動にもついて来る)、
     離れすぎたら自機のそばへ飛び移る
   - ボットは雲なので、ブロックを通り抜けて飛ぶ
   - 持ち主が宇宙基地に入港している間は、共鳴があれば大水晶のまわりに浮かんで雷を落とす (大きな雷も。ユーザーの指示: ボットも大水晶を攻撃する。game/crystal.js の shipAtCrystal)
   - 自機のボットは bots、サブ機のボットは subs[k].ship.bots (game/sub.js)。どちらも持ち主 (船 c) のまわりを飛び、持ち主の耐久で動く/止まる
   - ボットの受け口は 3 つ (data/equipment.js の BOT_SLOTS)。受け口ごとに1体が飛ぶ (bots[k] = BOT_SLOTS[k] のボット)。
     回る位置は 1/3 周ずつずらし、ほかのボットが狙っているブロックは狙わない (同じブロックに群がらない)
   - 覚醒すると (data/equipment.js の awake)、ふだんの雷とは別に boltCd 秒ごとに、空から大きな雷を bolts 本落とす (botThunder。3 本まで・そのあとは大きくなる boltR)
     自機から range 以内で空気に面したブロックから、本数分を散らして選ぶ。威力 × boltMul を半径 boltR に1回 (まわりも巻き込む)
     大きな雷は型付き配列のリング (thunder。BOT_THUNDER_MAX 本) に書くだけ。毎フレーム何も作らない
   - フラワーボット (grab がある装備。ユーザーの指示): 攻撃はしない。持ち主から grabRange(e) 以内で止まっている落とし物のうち、
     いちばん近い山へ自分で飛んで行き (0.25 秒ごとに探す: game/drops.js の dropNearestFor)、まわり grabSuck(e) を吸い込む
     (ボットは拾う者の 1 つ: dropFlowerCol)。吸い込んだ素材はすぐ持ち主の積み荷に入り、アイコンが持ち主の船へ飛んで行く
     (flowerFly のリング。届いたときに拾う音)。取りに行く物が無いときは持ち主のまわりを回る。吸い込んでいる間 (b.pull) は花びらが速く回る
   描画は render/art.js の EQUIP_ART.<ボット>.drawBot(now, ボット) と drawThunder(now)
   ========================================================= */

const BOT_ORBIT_R = 34;    // 狙うものが無いときに回る半径
const BOT_HOVER = 22;      // 狙ったブロックの中心から、このくらい離れて浮かぶ
const BOT_ZAP_R = 30;      // 雷が届く距離 (ブロックの面まで)
const BOT_WARP = 900;      // これより離れたら自機のそばへ飛び移る
const BOT_THUNDER_MAX = 40;   // 描く大きな雷の数 (リング。超えたら古いものを上書き。覚醒しても 1 体 3 本まで: data/equipment.js の awake.max)
const BOT_THUNDER_PTS = 9;    // 大きな雷の折れ線の点の数
const BOT_THUNDER_MS = 280;   // 大きな雷が消えるまで
const BOT_FLOWER_ORBIT = 46;   // フラワーボットが回る半径 (取りに行く物が無いとき)
const FLOWER_SEEK_SEC = 0.25;  // 取りに行く山を探す間かく (秒)
const FLOWER_GIVEUP = 5;       // 同じ山をこの秒より長く取れなければ、ほかを探す
const FLOWER_FLY_MAX = 64;     // 持ち主の船へ飛んで行くアイコンの数 (リング。超えたら古いものを上書き)
const FLOWER_FLY_PER = 3;      // 1 回に吸い込んだ山から飛ばすアイコンの数の上限
// 吸い込んだ素材が持ち主の船へ飛んで行くアイコン (描画は render/art.js の drawFlowerFly)
const flowerFly = {
  x: new Float32Array(FLOWER_FLY_MAX), y: new Float32Array(FLOWER_FLY_MAX),   // 出た所 (ワールド座標)
  m: new Uint8Array(FLOWER_FLY_MAX), own: new Uint8Array(FLOWER_FLY_MAX),     // 素材の番号・届け先の船 (SHIPS の番号)
  n: new Uint16Array(FLOWER_FLY_MAX),                                         // 届いたときに鳴らす数 (アイコン 1 つ目だけ。ほかは 0)
  at: new Float64Array(FLOWER_FLY_MAX).fill(-1e9), dur: new Float32Array(FLOWER_FLY_MAX),   // 出た時刻 (ms) と、届くまで (ms)
  on: new Uint8Array(FLOWER_FLY_MAX), head: 0, total: 0, live: 0,
};
const BOT_THUNDER_SKY = 190;  // 大きな雷は、当たる所からこれだけ空の側 (惑星の外) から落ちる
const thunder = {
  pts: new Float32Array(BOT_THUNDER_MAX * BOT_THUNDER_PTS * 2),   // 折れ線 (ワールド座標)
  x: new Float32Array(BOT_THUNDER_MAX), y: new Float32Array(BOT_THUNDER_MAX),   // 当たった所
  at: new Float64Array(BOT_THUNDER_MAX).fill(-1e9), head: 0,
  k: new Float32Array(BOT_THUNDER_MAX).fill(1),   // 大きさ (覚醒で雷が大きくなった分。当たった所の光の大きさ)
  pick: new Int32Array(12),     // 1回で狙ったセル (同じ所に重ねない。本数は 12 まで)
  total: 0,                     // 落とした数 (点検用)
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点
};
const botCry = { x: 0, y: 0, contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };   // 大水晶のまわりの浮かぶ位置 (crystalPerch) と、crystalHit が書く接点
const WORM_MAX = 15;             // ワームボットの体の節の数の上限 (覚醒 10 で 14 + しっぽ。game/worm.js)
const botMake = k => ({
  k, slot: BOT_SLOTS[k],   // 何体目か・受け口
  active: false,           // この受け口にボットを付けていて、いま飛んでいるか
  x: 0, y: 0, vx: 0, vy: 0, face: 1,
  target: -1,              // 狙っているセル (-1 = なし)
  seekT: k * 0.07, hitT: 0, orbit: k * Math.PI * 2 / 3,
  zapAt: -1e9,             // 最後に雷を落とした時刻 (描画用)
  bolt: new Float32Array(12),   // 雷の折れ線 (6点・ワールド座標。落とすたびに書き直す)
  sndOn: false,            // 現れた音を鳴らしたか (game/sound.js)
  boltT: 0.6 + k * 0.5,    // 次に大きな雷を落とすまでの秒 (覚醒してから。ボットごとにずらす)
  spin: k * 1.1, pull: 0,  // フラワーボットの花びらの回転 (rad) と、吸い込んでいる強さ (0〜1。描画用)
  worm: false, wx: new Float32Array(WORM_MAX + 1), wy: new Float32Array(WORM_MAX + 1), wa: 0, wph: k * 2, wn: 0, dig: 0, bites: 0,   // ワームボットの頭と節の位置・向き・くねり・節の数・もぐっている強さ (game/worm.js)
  drop: -1, dropT: 0,      // フラワーボットが取りに行っている落とし物 (drops の番号。-1 = なし) と、その秒
  aw: new Float64Array(4), // 覚醒の大技を次に出せる時刻 (ms) など (game/awake.js・化石ボットの進化 game/fossil-bot.js)
  mx: new Float32Array(2), my: new Float32Array(2),   // 鏡の人形が叩いた 2 か所 (描画。game/neon-arms.js の mirrorStep)
  gm: gemBotMake(),        // 宝石 (ジェム) の効果の間かく (game/gem.js の GQB)
  ek: "",                  // いま付いているボットの装備のキー (付け替えたら狙い・間かくを初めから)
  tur: 0, turT: 0, aimA: 0, ring: -1e9, ringK: 1,   // 砲台ボット: 0 = 移る / 1 = 脚を下ろした・下ろしてからの秒 / 土鈴ボットが最後に鳴った時刻と響きの大きさ (描画。game/delve-bot.js)
  fos: 0, fosN: 0, fosTo: 0, fosM: 0,   // 翼竜の運び屋: 0 = 待つ / 1 = 港へ運ぶ / 2 = 戻る・つかんだ数・行き先の港・つかんだ素材の絵 (game/fossil-bot.js)
});
const bots = BOT_SLOTS.map((s, k) => botMake(k));
const bot = bots[0];       // 1体目 (点検用の呼び名)

function botPlace(b, o){ b.x = o.x - 30 + b.k * 18; b.y = o.y - 24 - b.k * 10; b.vx = b.vy = 0; b.target = -1; b.drop = -1; }
// ほかのボット (どちらの船のものでも) が狙っているか
function botTaken(b, i){
  for (let s = 0; s < SHIPS.length; s++){
    const L = SHIPS[s].bots;
    for (let k = 0; k < L.length; k++) if (L[k] !== b && L[k].active && L[k].target === i) return true;
  }
  return false;
}

// 狙うブロック: 持ち主 o から range 以内・空気に面している (LIGHT = 1)・装甲が威力 dmg より低い・ほかのボットが狙っていない・このボットにいちばん近い
function botFindTarget(b, o, range, dmg){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || cellAr(i) >= dmg) continue;
      const cx = g2w(gx) + BS / 2 - o.x, cy = g2w(gy) + BS / 2 - o.y;
      if (cx * cx + cy * cy > r2) continue;
      const bx = cx + o.x - b.x, by = cy + o.y - b.y, d = bx * bx + by * by;
      if (d < bd && !botTaken(b, i)){ bd = d; best = i; }
    }
  }
  return best;
}

function updateBot(dt, now){
  for (let s = 0; s < SHIPS.length; s++){
    const c = SHIPS[s], on = c.active();
    hitOwn = c.id;   // 持ち主の船 (ヒットストップは自機だけ: game/hitstop.js)
    for (let k = 0; k < c.bots.length; k++){
      const b = c.bots[k];
      if (on) updateOneBot(b, c, dt, now); else { b.active = false; b.target = -1; b.drop = -1; b.fos = 0; }
    }
  }
  hitOwn = 0;
  flowerFlyStep(now);
  weakSweep(now);    // 三葉虫の弱点看破の消えた印を外す = 装甲が戻る (game/fossil-bot.js)
}
// 船 c のボット b
function updateOneBot(b, c, dt, now){
  const e = equipOf(c.eq(), b.slot), o = c.body, live = c.live();
  if (!e || e.kind !== "bot"){ b.active = false; b.target = -1; b.drop = -1; b.worm = false; b.fos = 0; return; }
  if (b.ek !== e.key){ b.ek = e.key; b.target = -1; b.drop = -1; b.seekT = 0; b.hitT = 0; b.fos = 0; b.fosN = 0; b.tur = 0; b.aw.fill(0); b.gm.fill(0); }   // 付け替えた: 前のボットの狙い・間かく (三葉虫の削る間かくなど) を持ち越さない
  if (b.worm && !e.worm) b.worm = false;   // (ほかのボットに付け替えた)
  if (!b.active){ b.active = true; botPlace(b, o); }
  cxBotStep(b, c, e, live, dt, now);    // 専用強化 (四隅の星のショップで買う: game/corner.js)
  gemBotStep(b, c, e, live, dt, now);   // 宝石 (浮雲晶・腐葉晶・太古晶。どのボットでも。耐久は使わない: game/gem.js)
  let dp = Math.hypot(b.x - o.x, b.y - o.y);
  if (e.fossil){ fossilBotStep(b, c, e, o, live, dp, dt, now); return; }   // 化石ボット (game/fossil-bot.js)
  const warp = e.grab ? Math.max(BOT_WARP, grabRange(e) * 1.5) : BOT_WARP;   // (フラワーボットは回収範囲の外まで取りに行くことがある)
  if (dp > warp){ b.worm = false; botPlace(b, o); dp = Math.hypot(b.x - o.x, b.y - o.y); }
  if (e.grab){ flowerStep(b, c, e, o, dp, dt, now); return; }
  if (e.worm){ wormStep(b, c, e, o, live, dp, dt, now); return; }   // ワームボット (game/worm.js)
  if (e.turret){ turretStep(b, c, e, o, live, dt, now); return; }   // 砲台ボット (game/delve-bot.js)
  if (e.bell){ bellStep(b, c, e, o, live, dt, now); return; }       // 土鈴ボット (game/delve-bot.js)
  if (e.owl){ owlStep(b, c, e, o, live, dt, now); return; }         // からくり梟 (game/neon-arms.js)
  if (e.gear){ gearStep(b, c, e, o, live, dt, now); return; }       // 歯車ボット (game/neon-arms.js)
  if (e.bat){ batStep(b, c, e, o, live, dt, now); return; }         // 煤こうもり (game/neon-arms.js)
  if (e.mouse){ mouseStep(b, c, e, o, live, dt, now); return; }     // ぜんまい鼠 (game/neon-arms.js)
  if (e.lamp){ lampStep(b, c, e, o, live, dt, now); return; }       // 探照灯ボット (game/neon-arms.js)
  if (e.pend){ pendStep(b, c, e, o, live, dt, now); return; }       // 鉄球ボット (game/neon-arms.js)
  if (e.spider){ spiderStep(b, c, e, o, live, dt, now); return; }   // からくり蜘蛛 (game/neon-arms.js)
  if (e.organ){ organStep(b, c, e, o, live, dt, now); return; }     // パイプオルガン (game/neon-arms.js)
  if (e.wisp){ wispStep(b, c, e, o, live, dt, now); return; }       // 鬼火のランタン (game/neon-arms.js)
  if (e.jelly){ jellyStep(b, c, e, o, live, dt, now); return; }     // ネオンクラゲ (game/neon-arms.js)
  if (e.mirror){ mirrorStep(b, c, e, o, live, dt, now); return; }   // 鏡の人形 (game/neon-arms.js)
  if (e.moth){ mothStep(b, c, e, o, live, dt, now); return; }       // ネオンの蛾 (game/neon-arms.js)
  if (e.pigeon){ pigeonStep(b, c, e, o, live, dt, now); return; }   // 伝書鳩 (game/neon-arms.js)
  if (e.scopeBot){ scopeStep(b, c, e, o, live, dt, now); return; }   // 測量の望遠鏡 (game/neon-arms.js)
  if (e.snailBot){ snailStep(b, c, e, o, live, dt, now); return; }   // ネオンの蝸牛 (game/neon-arms.js)
  if (e.knightBot){ knightStep(b, c, e, o, live, dt, now); return; }   // 鉄の騎士駒 (game/neon-arms.js)
  if (e.chiselBot){ chiselStep(b, c, e, o, live, dt, now); return; }   // 鑿の石工 (game/neon-arms.js)

  // 大水晶 (ユーザーの指示: ボットも大水晶を攻撃する): 持ち主が宇宙基地に入港していて共鳴があれば、ブロックの代わりに大水晶へ雷を落とす (game/crystal.js)
  const cry = live && shipAtCrystal(c);
  // 狙い: 壊れた / 自機から離れすぎたら探し直す
  if (b.target >= 0){
    const i = b.target, cx = g2w(i % D) + BS / 2 - o.x, cy = g2w((i / D) | 0) + BS / 2 - o.y, lim = e.range * 1.25;
    if (!cellAlive(i) || cx * cx + cy * cy > lim * lim) b.target = -1;
  }
  const dmg = weaponDmg(e);
  if (!live || cry) b.target = -1;   // 耐久が尽きた・大水晶を狙う
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live && !cry){ b.seekT = 0.2; b.target = botFindTarget(b, o, e.range, dmg); }

  // 行き先: 大水晶のまわり / 狙ったブロックの自機の側 / 無ければ自機のまわり (ボットごとに 1/3 周ずつずれて回る)
  let gx, gy;
  if (cry){ crystalPerch(c.id, b.k, BOT_HOVER, now, botCry); gx = botCry.x; gy = botCry.y; }
  else if (b.target >= 0){
    const cx = g2w(b.target % D) + BS / 2, cy = g2w((b.target / D) | 0) + BS / 2;
    const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy) || 1;
    gx = cx + dx / d * BOT_HOVER; gy = cy + dy / d * BOT_HOVER;
  } else {
    b.orbit = (b.orbit + dt * 1.3) % (Math.PI * 2);
    gx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R; gy = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.8 - 6;
  }
  // 速さ: ふだんは speed。自機から range より離れるほど速く
  const max = e.speed + Math.max(0, dp - e.range) * 6;
  let wx = (gx - b.x) * 5, wy = (gy - b.y) * 5;
  const wl = Math.hypot(wx, wy);
  if (wl > max){ wx *= max / wl; wy *= max / wl; }
  const kk = Math.min(1, dt * 8);
  b.vx += (wx - b.vx) * kk; b.vy += (wy - b.vy) * kk;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (Math.abs(b.vx) > 25) b.face = b.vx > 0 ? 1 : -1;

  // 雷: 狙ったブロックの面に届く距離なら当てる
  const n = hitCount(b, e.hz, dt);   // 耐久は使わない (markWork しない)
  let zapping = false;
  if (cry){
    if (crystalTouch(b.x, b.y, BOT_ZAP_R)){
      zapping = true;
      b.face = CRYSTAL_X >= b.x ? 1 : -1;
      if (n > 0 && fragReady() > 0){
        crystalHit(b.x, b.y, n, dmg, now, botCry, e);   // (音は大水晶の「キン」だけ)
        botBolt(b, botCry.contactX, botCry.contactY, now);
        spawnSparks(botCry.contactX, botCry.contactY, MAT_ID.crystal, now, Math.atan2(b.y - botCry.contactY, b.x - botCry.contactX));
      }
    }
  } else if (b.target >= 0){
    const i = b.target, bx = g2w(i % D), by = g2w((i / D) | 0);
    const cx = clamp(b.x, bx, bx + BS), cy = clamp(b.y, by, by + BS);
    if ((cx - b.x) * (cx - b.x) + (cy - b.y) * (cy - b.y) < BOT_ZAP_R * BOT_ZAP_R){
      zapping = true;
      b.face = cx >= b.x ? 1 : -1;
      if (n > 0){
        const m = ORIG[i];
        botBolt(b, cx, cy, now);
        damageBlock(i, n * cellDmg(dmg, i), now, e);
        if (live) awkZap(b, c, e, i, cx, cy, dmg, now);   // 覚醒: 連鎖雷 (game/awake.js)
        if (!c.id) sndZap(cx, cy, m, i);   // 雷と削る音 (game/sound.js。サブ機のボットは鳴らさない)
        spawnSparks(cx, cy, m, now, Math.atan2(b.y - cy, b.x - cx));
      }
    }
  }
  hitSpend(b, e.hz, n, zapping);
  if (live) awkBotStep(b, c, e, o, now);   // 覚醒: にわか雨・雷神の太鼓 (game/awake.js)

  // 覚醒の大きな雷 (耐久は使わない)。落とせる所が無ければ少しあとにまた探す
  const nb = weaponStat(e, "bolts");
  if (nb > 0 && live){
    b.boltT -= dt;
    if (b.boltT <= 0) {
      const got = cry ? botThunderCrystal(e, nb, dmg, now) : botThunder(e, nb, dmg, now, o);
      b.boltT = got ? e.boltCd : 0.3;
      if (got && !cry) hitPunch(o.x, o.y, 0.3 + 0.1 * got);   // 自機のボットの大きな雷は手ごたえがある (game/hitstop.js。大水晶では止めない)
    }
  }
}

/* フラワーボット: 攻撃しない (耐久も使わない)。持ち主の回収範囲の中で止まっている山へ飛んで行き、吸い込む (game/drops.js の拾う者)
   取りに行く山: 0.25 秒ごとに探す。消えた (吸い込んだ)・ほかの者が吸い寄せた・落ち始めた・持ち主から離れすぎた・長く取れない → 探し直す
   (消えた・落ち始めた・ほかの者が吸い寄せたときは待たずにすぐ探す: 覚醒で吸い込む範囲が広いと、すぐ取り終わるため) */
function flowerStep(b, c, e, o, dp, dt, now){
  b.target = -1;
  const D_ = drops, col = dropFlowerCol(c.id, b.k), R = grabRange(e);
  if (b.drop >= 0){
    const i = b.drop, st = D_.st[i], ex = D_.x[i] - o.x, ey = D_.y[i] - o.y, lim = R * 1.3;
    b.dropT += dt;
    if (st === 0 || st === 1 || (st === 3 && D_.to[i] !== col) || ex * ex + ey * ey > lim * lim || b.dropT > FLOWER_GIVEUP || !dropCol.on[c.id]){ b.drop = -1; b.seekT = st <= 1 || st === 3 ? 0 : FLOWER_SEEK_SEC; }
  }
  b.seekT -= dt;
  if (b.drop < 0 && b.seekT <= 0){
    b.seekT = FLOWER_SEEK_SEC;
    b.drop = dropNearestFor(col, b.x, b.y, o.x, o.y, R, now);
    b.dropT = 0;
  }
  awkFlower(b, c, e, dt, now);   // 覚醒: 花吹雪 (吸い込む範囲は game/drops.js の dropColSet が awkSuck で読む)
  const pulling = D_.pullN[col] > 0;
  b.pull += ((pulling ? 1 : 0) - b.pull) * Math.min(1, dt * 5);
  b.spin = (b.spin + dt * (1.2 + 9 * b.pull)) % (Math.PI * 2);
  // 行き先: 取りに行く山の少し上 (惑星の外の向き) / 無ければ持ち主のまわり
  let gx, gy, max;
  if (b.drop >= 0){
    const x = D_.x[b.drop], y = D_.y[b.drop], l = Math.hypot(x, y) || 1;
    gx = x + x / l * 12; gy = y + y / l * 12;
    max = e.speed;
  } else {
    b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
    gx = o.x + Math.cos(b.orbit) * BOT_FLOWER_ORBIT; gy = o.y + Math.sin(b.orbit) * BOT_FLOWER_ORBIT * 0.7 - 10;
    max = e.speed + Math.max(0, dp - BOT_FLOWER_ORBIT * 2) * 6;   // 離れるほど速く追いかける (高速移動にもついて来る)
  }
  let wx = (gx - b.x) * 4, wy = (gy - b.y) * 4;
  const wl = Math.hypot(wx, wy);
  if (wl > max){ wx *= max / wl; wy *= max / wl; }
  const kk = Math.min(1, dt * 6);
  b.vx += (wx - b.vx) * kk; b.vy += (wy - b.vy) * kk;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (Math.abs(b.vx) > 25) b.face = b.vx > 0 ? 1 : -1;
}

/* フラワーボット (拾う者 col) が素材 m を t 個吸い込んだ (game/drops.js から。積み荷にはもう入っている):
   アイコンを持ち主の船へ飛ばす (数に応じて 1〜FLOWER_FLY_PER 個)。届く時間は距離で決める */
function flowerGot(col, m, t, now){
  const F = flowerFly, own = dropCol.own[col], x = dropCol.x[col], y = dropCol.y[col], o = SHIPS[own].body;
  const n = Math.min(FLOWER_FLY_PER, t), dur = 300 + Math.min(900, Math.hypot(o.x - x, o.y - y) * 0.9);
  for (let k = 0; k < n; k++){
    const h = F.head;
    F.head = (h + 1) % FLOWER_FLY_MAX; F.total++;
    if (!F.on[h]) F.live++;
    F.on[h] = 1; F.x[h] = x + (Math.random() - 0.5) * 10; F.y[h] = y + (Math.random() - 0.5) * 10;
    F.m[h] = m; F.own[h] = own; F.n[h] = k ? 0 : t; F.at[h] = now + k * 70; F.dur[h] = dur;
  }
}
// 飛んで行くアイコン: 届いたら消える。自機に届いたら拾う音 (game/sound.js)
function flowerFlyStep(now){
  const F = flowerFly;
  if (!F.live) return;
  let got = 0, rare = 0;
  for (let h = 0; h < FLOWER_FLY_MAX; h++){
    if (!F.on[h] || now - F.at[h] < F.dur[h]) continue;
    F.on[h] = 0; F.live--;
    if (!F.own[h] && F.n[h]){ got += F.n[h]; if (MATS[F.m[h]].rare) rare = 1; }
  }
  if (got) sndPickup(got, rare, now);
}

/* 大きな雷を nb 本落とす。落とした本数を返す
   狙い: 持ち主 o から range 以内・空気に面している・装甲が威力 dmg より低いブロックから、1本ずつ散らして選ぶ (同じセルは選ばない) */
function botThunder(e, nb, dmg, now, o){
  const T = thunder, r = Math.ceil(e.range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = e.range * e.range, R = weaponStat(e, "boltR");
  let got = 0;
  for (; got < nb && got < T.pick.length; got++){
    let best = -1, seen = 0;
    for (let gy = cgy - r; gy <= cgy + r; gy++){
      for (let gx = cgx - r; gx <= cgx + r; gx++){
        if (!blockAlive(gx, gy)) continue;
        const i = gy * D + gx;
        if (LIGHT[i] !== 1 || cellAr(i) >= dmg) continue;
        const cx = g2w(gx) + BS / 2 - o.x, cy = g2w(gy) + BS / 2 - o.y;
        if (cx * cx + cy * cy > r2) continue;
        let dup = false;
        for (let k = 0; k < got; k++) if (T.pick[k] === i){ dup = true; break; }
        if (dup) continue;
        if (Math.random() * ++seen < 1) best = i;   // 候補から1つを同じ確率で
      }
    }
    if (best < 0) break;
    T.pick[got] = best;
  }
  for (let k = 0; k < got; k++){
    const i = T.pick[k], x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2;
    thunderBolt(x, y, now, R / e.boltR);
    cutCircle(x, y, R, 1, dmg * e.boltMul, now, T, x, y, e);
    if (!k) sfxAt("bot/thunder", x, y, Math.min(1.6, 0.8 + 0.2 * got));   // 音は1回分 (本数が多いほど少し大きく)
    if (!state.fxLow) for (let s = 0; s < 3; s++) spawnSparks(x, y, T.contactMat, now, Math.random() * Math.PI * 2);
  }
  return got;
}
// 大きな雷を大水晶へ nb 本 (持ち主が宇宙基地に入港している間。共鳴が足りる本数だけ)。落とした本数を返す
function botThunderCrystal(e, nb, dmg, now){
  const T = thunder, k = weaponStat(e, "boltR") / e.boltR;
  let got = 0;
  for (; got < nb && fragReady() > 0; got++){
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, x = CRYSTAL_X + Math.cos(a) * CRYSTAL_RX * 0.75, y = CRYSTAL_Y + Math.sin(a) * CRYSTAL_RY * 0.75;
    thunderBolt(x, y, now, k);
    crystalHit(x, y, 1, dmg * e.boltMul, now, T, e);
  }
  if (got) sfxAt("bot/thunder", CRYSTAL_X, CRYSTAL_Y, 0.45 + 0.1 * got);   // (大水晶を削る音はうるさすぎないように、小さめ)
  return got;
}
// 大きな雷の折れ線: 空の側 (惑星の外へ向かう向き) から当たる所まで。途中を横に揺らす。k = 大きさ (当たった所の光)
function thunderBolt(x, y, now, k){
  const T = thunder, h = T.head;
  T.head = (h + 1) % BOT_THUNDER_MAX; T.total++;
  T.x[h] = x; T.y[h] = y; T.at[h] = now; T.k[h] = k || 1;
  const l = Math.hypot(x, y) || 1, ux = x / l, uy = y / l, side = (Math.random() - 0.5) * 70;
  const sx = x + ux * BOT_THUNDER_SKY - uy * side, sy = y + uy * BOT_THUNDER_SKY + ux * side;
  const dx = x - sx, dy = y - sy, dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, o = h * BOT_THUNDER_PTS * 2;
  for (let k = 0; k < BOT_THUNDER_PTS; k++){
    const t = k / (BOT_THUNDER_PTS - 1), j = k === 0 || k === BOT_THUNDER_PTS - 1 ? 0 : (Math.random() - 0.5) * 34 * (1 - t * 0.6);
    T.pts[o + k * 2] = sx + dx * t + nx * j; T.pts[o + k * 2 + 1] = sy + dy * t + ny * j;
  }
}

// 雷の折れ線を作る (雲の下から当たる点まで。途中の4点を横に揺らす)
function botBolt(b, x, y, now){
  b.zapAt = now;
  const sx = b.x, sy = b.y + 3, dx = x - sx, dy = y - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, o = b.bolt;
  for (let k = 0; k < 6; k++){
    const t = k / 5, j = k === 0 || k === 5 ? 0 : (Math.random() - 0.5) * 8;
    o[k * 2] = sx + dx * t + nx * j; o[k * 2 + 1] = sy + dy * t + ny * j;
  }
}
