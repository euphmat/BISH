"use strict";
/* =========================================================
   game/bomb.js - ボム (機体の後ろ、2つのエンジンの間の台から、定期的にボムをまく)

   - 1秒に hz 回、エンジンの間のスロットから後ろへボムを投げる (EQUIPS の throwV。少し横にばらける)。耐久が尽きている間はまかない
   - 宇宙基地の中では、大水晶を削れる (共鳴がある) ときだけ、大水晶へ向けて投げる (ユーザーの指示: ボムも大水晶を攻撃する。game/crystal.js の shipAtCrystal)。
     そのボム (aim) は重力を受けず (基地の壁の内側はフラグメントと同じく重力が無い)、大水晶へ曲がりながら飛び、触れると止まって爆発する (爆発は cutCircle → crystalHit)。
     大水晶に触れずに BOMB_AIM_SEC 秒たつか、大水晶が壊れたら消える。基地の中ではじけた種 (フルーツボム) も大水晶へ向かう。共鳴が無ければ基地の中ではまかない
     1回に投げる数は count。覚醒するごとに 1 つ増える (weaponStat(e, "count"))。増えた分は横に広げてまく
   - ボムは惑星の中心へ向かう重力で落ち (飛び散る素材と同じ DROP_GRAV)、ブロックに当たるとそこで止まる
   - **空中では爆発しない** (ユーザーの指示: 最後まで落ちる)。ブロックに当たって止まってから BOMB_STUCK_FUSE 秒で爆発し、
     半径 radius に触れたブロック全部に威力を1回当てる。装備の range (届く距離。ユーザーの指示: 無制限だと強すぎる) だけ飛んだボムは、小さくなって爆発せずに消える (BOMB_FLY_MAX 秒たったものも)
     ダメージは整数 (max(1, 威力 − 装甲))。ドリルと同じ cutCircle を使う (game/drill.js)
   - ブロックに当てた爆発は、しばらく「掘っている」にする (markWork。耐久の減る速さはドリルと合わせて ENERGY_WORK のまま。
     いくつまいても・強化しても速さは変わらない: data/ship.js)。何にも当たらなかった爆発は耐久を使わない
   - 自機とサブ機 (game/sub.js) のどちらも投げる。投げる間隔 (cd・reload) は船ごと (自機は bomb、サブ機は c.bombW)。
     飛んでいるボムは同じ並びに入れ、投げた船 (own)・ボムの種類 (typ)・威力・半径・毒を覚えておく (付け替えても、投げたものはそのまま爆発する)
   - 毒のあるボム (マッシュルームボム。EQUIPS の poison: ユーザーの指示) は、爆発した所に毒の胞子の雲 (spores) を残す。
     雲は poisonSec 秒のあいだ、1 秒に poisonHz 回、半径に触れたブロック全部に 毒の威力 = max(1, 威力 × 毒 % ÷ 100) を1回当てる (cutCircle。毒は装甲を無視する)。
     当たったら投げた船を「掘っている」にする (耐久の減る速さは変わらない)。投げた船の耐久が尽きていたら当てない。
     覚醒すると 毒 (poison) と範囲 (radius。爆発も雲も) が上がる (weaponStat)。毒の数字は黄緑 (EQUIP_KINDS.poison)
   - 苔の灯 (EQUIPS の spread: ユーザーの指示で足したボム) は、はじけると苔の胞子を振りまく (game/moss.js の mossScatter)
   - フルーツボム (EQUIPS の seeds: ユーザーの指示で足したボム) は、はじけると種を seeds 個、空の側へ扇に飛び散らせる (bombSeeds)。
     種も同じ並びのボム (seed = 1) で、落ちてブロックに当たるとすぐはじけ、半径 seedR に 威力 × seedPct % を 1 回。覚醒で種が増える
   ボムと雲は型付き配列に入れて使い回す (BOMB_MAX 個・SPORE_MAX 個まで。毎フレーム配列やオブジェクトを作らない)
   描画は render/art.js の EQUIP_ART.<ボム> (背中の台と、飛んでいるボム・爆発のしぶき) と drawBombs (雲も)
   ========================================================= */

const BOMB_MAX = 192;         // 同時に飛んでいるボムと種の数 (土爆弾の覚醒 10 で 1 回に 11 個・フルーツボムは 1 個から種 13 個)
const SEED_FUSE = 0.05;       // フルーツボムの種がブロックに当たってからはじけるまでの秒
const BOMB_R = 2.6;           // ボムの半径 (ブロックに当たる判定。ワールド単位 = 絵の BOMB_BALL_R × SHIP_SCALE)
const BOMB_STUCK_FUSE = 0.18; // ブロックに当たってから爆発するまでの秒
const BOMB_FLY_MAX = 20;      // これより長く飛んでいるボムは爆発せずに消える (空中では爆発しない)
const BOMB_AIM_V = 230;       // 大水晶へ投げたボムの速さ (ワールド単位/秒)
const BOMB_AIM_TURN = 5;      // 大水晶へ曲がる強さ (1 秒に、行きたい向きへ速さが寄る割合)
const BOMB_AIM_SEC = 4;       // 大水晶へ投げたボムが、触れずにこの秒たったら消える
const BOMB_AIM_ARM = 0.12;    // 投げてからこの秒は大水晶に触れても止まらない (基地の中ではじけた種が、いったん飛び出してから戻るように)
const BOOM_MAX = 48;          // 爆発の土しぶき (描画用のリング)
const BOOM_MS = 420;          // 土しぶきが消えるまで
const bomb = {
  cd: 0,                      // 自機が次に投げるまでの秒 (サブ機は c.bombW)
  reload: 1,                  // 自機の背中の台のボムが戻った割合 (0〜1。描画用)
  x: new Float32Array(BOMB_MAX), y: new Float32Array(BOMB_MAX),
  vx: new Float32Array(BOMB_MAX), vy: new Float32Array(BOMB_MAX),
  t: new Float32Array(BOMB_MAX),       // 投げてからの秒
  fuse: new Float32Array(BOMB_MAX),    // この秒で爆発する (飛んでいる間は Infinity。止まったら決まる)
  left: new Float32Array(BOMB_MAX),    // まだ飛べる距離 (装備の range)
  rot: new Float32Array(BOMB_MAX),     // 回りながら飛ぶ (描画用)
  st: new Uint8Array(BOMB_MAX),        // 0 = 空き / 1 = 飛んでいる / 2 = ブロックに当たって止まった
  own: new Uint8Array(BOMB_MAX),       // 投げた船 (SHIPS の番号: 0 = 自機 / 1〜 = サブ機)
  seed: new Uint8Array(BOMB_MAX),      // 1 = フルーツボムから飛び散った種 / 2 = 種から飛び散った小さな種 (覚醒の二度はじけ)
  typ: new Uint8Array(BOMB_MAX),       // ボムの種類 (BOMB_KEYS の番号。絵と毒)
  dmg: new Int32Array(BOMB_MAX), rad: new Float32Array(BOMB_MAX),   // 投げたときの威力と爆発の半径
  poi: new Int32Array(BOMB_MAX),       // 投げたときの毒の威力 (毒の無いボムは 0)
  tier: new Uint8Array(BOMB_MAX),      // 投げたときの覚醒の段 (絵と追加効果: game/awake.js)
  gold: new Uint8Array(BOMB_MAX),      // 覚醒の黄金の実 (フルーツボム。大きく強くはじける)
  aim: new Uint8Array(BOMB_MAX),       // 1 = 宇宙基地の中で大水晶へ投げた (重力なし・大水晶へ曲がる)
  n: 0,                                // 飛んでいる数
  boomX: new Float32Array(BOOM_MAX), boomY: new Float32Array(BOOM_MAX), boomR: new Float32Array(BOOM_MAX), boomAt: new Float64Array(BOOM_MAX).fill(-1e9), boomHead: 0,
  boomT: new Uint8Array(BOOM_MAX), boomS: new Uint8Array(BOOM_MAX),   // 爆発したボムの種類・種か (しぶきの絵)
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点 (使わない)
  total: 0, seeds: 0,                  // 爆発した数・飛び散った種の数 (点検用)
};
const BOMB_POP = { kind: "bomb" };   // 与ダメージの数字の色 (投げたあとで外しても、ボムの色で出す)
const FRUIT_POP = { kind: "fruit" };   // フルーツボムの種の数字の色
const POISON_POP = { kind: "poison", pierce: true };   // 毒の数字の色と、装甲を無視する印 (cutCircle)
const bombSolidAt = (x, y) => blockAlive(w2g(x), w2g(y));
// ボムの装備 (種類の番号 = この並びの番号)
const BOMB_KEYS = Object.keys(EQUIPS).filter(k => EQUIPS[k].slot === "bomb");
for (let k = 0; k < BOMB_KEYS.length; k++) EQUIPS[BOMB_KEYS[k]].bombI = k;

/* 毒の胞子の雲 (マッシュルームボム)。型付き配列のリング: あふれたら古い雲を上書き */
const SPORE_MAX = 64;
const spores = {
  x: new Float32Array(SPORE_MAX), y: new Float32Array(SPORE_MAX), r: new Float32Array(SPORE_MAX),
  dmg: new Int32Array(SPORE_MAX),      // 1 回の毒の威力
  own: new Uint8Array(SPORE_MAX),      // 投げた船
  left: new Float32Array(SPORE_MAX),   // 消えるまでの秒 (0 以下 = 空き)
  life: new Float32Array(SPORE_MAX),   // 出たときの秒 (描画の濃さ)
  tick: new Float32Array(SPORE_MAX),   // 次に毒を当てるまでの秒
  vx: new Float32Array(SPORE_MAX), vy: new Float32Array(SPORE_MAX),   // 漂う速さ (覚醒の漂う毒霧。ふだんは 0)
  hz: new Float32Array(SPORE_MAX),     // 1 秒に当てる回数
  n: 0, head: 0,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点 (使わない)
  ticks: 0, hits: 0,                   // 毒を当てた回数・当たった回数 (点検用)
};
// 毒の 1 回の威力 (整数。1 以上)
const poisonDmg = (e, lv) => Math.max(1, Math.floor(weaponDmg(e, lv) * weaponStat(e, "poison", lv) / 100));

function bombsClear(){ bomb.st.fill(0); bomb.n = 0; spores.left.fill(0); spores.n = 0; mossClear(); }   // (苔の灯も: game/moss.js)

function sporeAdd(x, y, r, dmg, own, e, vx, vy){
  const P = spores, i = P.head;
  P.head = (i + 1) % SPORE_MAX;
  if (P.left[i] > 0) P.n--;
  P.x[i] = x; P.y[i] = y; P.r[i] = r; P.dmg[i] = dmg; P.own[i] = own; P.vx[i] = vx || 0; P.vy[i] = vy || 0;
  const W = awkOf(e, 2);   // (覚醒の漂う毒霧は、覚醒ごとに雲が長く残る: life)
  P.left[i] = P.life[i] = e.poisonSec * (W && W.life ? W.life : 1); P.hz[i] = e.poisonHz; P.tick[i] = 1 / e.poisonHz;   // 最初の毒は爆発の少しあと
  P.n++;
}
// 雲の毒を当てる。雲が消えたら空ける
function updateSpores(dt, now){
  const P = spores;
  if (!P.n) return;
  for (let i = 0; i < SPORE_MAX; i++){
    if (P.left[i] <= 0) continue;
    P.left[i] -= dt; P.tick[i] -= dt;
    P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt;
    if (P.tick[i] <= 0){
      P.tick[i] += 1 / P.hz[i];
      const c = SHIPS[P.own[i]], n = c.live() ? 1 : 0;
      P.ticks++;
      hitOwn = P.own[i];
      if (cutCircle(P.x[i], P.y[i], P.r[i], n, P.dmg[i], now, P, P.x[i], P.y[i], POISON_POP) && n > 0){ c.work(); P.hits++; }
      hitOwn = 0;
    }
    if (P.left[i] <= 0) P.n--;
  }
}

// 船 c のエンジンの間のスロットから1つ投げる。k / of = 1 回に投げる中の何個目か (横に広げる)。aim = 大水晶へ (宇宙基地の中)
function bombThrow(c, e, k, of, aim){
  let i = 0;
  while (i < BOMB_MAX && bomb.st[i]) i++;
  if (i === BOMB_MAX) return;
  const b = c.body, a = b.angle, ca = Math.cos(a), sa = Math.sin(a), s = SLOTS.bomb;
  const side = of > 1 ? (k / (of - 1) - 0.5) * Math.min(6, 2.2 + 0.4 * of) + (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 2, v = e.throwV * (of > 1 ? 0.85 + 0.3 * Math.random() : 1);   // 数が多いほど広く
  const fx = s.x * SHIP_SCALE, fy = s.y * SHIP_SCALE;   // スロットは機体アートの座標
  bomb.x[i] = b.x + ca * fx - sa * fy; bomb.y[i] = b.y + sa * fx + ca * fy;
  bomb.vx[i] = -ca * v - sa * side * 45 + b.vx * 0.3;
  bomb.vy[i] = -sa * v + ca * side * 45 + b.vy * 0.3;
  bomb.aim[i] = aim ? 1 : 0;
  if (aim){   // 大水晶へ: その向きに広げて投げる (飛びながら曲がって当たる)
    const a = Math.atan2(CRYSTAL_Y - bomb.y[i], CRYSTAL_X - bomb.x[i]) + (of > 1 ? (k / (of - 1) - 0.5) * 1.6 : 0) + (Math.random() - 0.5) * 0.5;
    bomb.vx[i] = Math.cos(a) * BOMB_AIM_V; bomb.vy[i] = Math.sin(a) * BOMB_AIM_V;
  }
  bomb.t[i] = 0; bomb.fuse[i] = Infinity; bomb.left[i] = e.range; bomb.rot[i] = Math.random() * 6; bomb.st[i] = 1;
  bomb.seed[i] = 0; bomb.own[i] = c.id; bomb.typ[i] = e.bombI; bomb.dmg[i] = weaponDmg(e); bomb.rad[i] = weaponStat(e, "radius");
  bomb.poi[i] = e.poison ? poisonDmg(e) : 0;
  bomb.tier[i] = awakeTier(e); bomb.gold[i] = 0;
  if (awkGold(c, e)){ const G = awkNow(e, 3); bomb.gold[i] = 1; bomb.dmg[i] = awkDmg(bomb.dmg[i], G.mul); bomb.rad[i] *= G.rk; }   // 覚醒: 黄金の実 (game/awake.js)
  bomb.n++;
  c.bombW.reload = 0;
  if (!k) sfxAt("bomb/throw", bomb.x[i], bomb.y[i], c.id ? 0.6 : 1);
}

// フルーツボムがはじけた: 種を n 個、空の側へ広がるように飛び散らせる (種も同じ並びのボム。威力は seedPct %)
// gen = 種の代 (1 = ボムから / 2 = 種から: 覚醒の二度はじけ。小さく、近くへ) / tier = 覚醒の段
function bombSeeds(x, y, own, typ, dmg, n, gen, tier){
  const e = EQUIPS[BOMB_KEYS[typ]], up = Math.atan2(y, x), d = Math.max(1, Math.floor(dmg * e.seedPct / 100));
  let i = 0;
  for (let k = 0; k < n; k++){
    while (i < BOMB_MAX && bomb.st[i]) i++;
    if (i === BOMB_MAX) return;
    const a = up + (n > 1 ? (k / (n - 1) - 0.5) * 2.7 : 0) + (Math.random() - 0.5) * 0.3, v = (120 + Math.random() * 70) * (gen === 2 ? 0.6 : 1);   // 空の側の扇
    bomb.x[i] = x + Math.cos(a) * 3; bomb.y[i] = y + Math.sin(a) * 3; bomb.vx[i] = Math.cos(a) * v; bomb.vy[i] = Math.sin(a) * v;
    bomb.t[i] = 0; bomb.fuse[i] = Infinity; bomb.left[i] = e.seedRange * (gen === 2 ? 0.5 : 1); bomb.rot[i] = a; bomb.st[i] = 1; bomb.seed[i] = gen || 1;
    bomb.own[i] = own; bomb.typ[i] = typ; bomb.dmg[i] = d; bomb.rad[i] = e.seedR * (gen === 2 ? 0.7 : 1); bomb.poi[i] = 0; bomb.tier[i] = tier || 0; bomb.gold[i] = 0;
    bomb.aim[i] = crystalAlive() && insideBase(x, y) ? 1 : 0;   // (宇宙基地の中ではじけた種は大水晶へ)
    bomb.n++; if (gen !== 2) bomb.seeds++;
  }
}

// 爆発: 半径に触れたブロック全部に威力を1回。当たったら、投げた船を「掘っている」にする。毒のボムは胞子の雲を残す
function bombBoom(i, now){
  const x = bomb.x[i], y = bomb.y[i], c = SHIPS[bomb.own[i]];
  bomb.st[i] = 0; bomb.n--; bomb.total++;
  const n = c.live() ? 1 : 0;
  hitOwn = bomb.own[i];   // 投げた船 (ヒットストップは自機だけ: game/hitstop.js)
  bomb.contactI = -1;
  const hit = cutCircle(x, y, bomb.rad[i], n, bomb.dmg[i], now, bomb, x, y, bomb.seed[i] ? FRUIT_POP : BOMB_POP), cry = bomb.contactI === CRYSTAL_CELL;   // (cry = 大水晶に当たった)
  if (hit && n > 0){ c.work(); if (!bomb.seed[i] && !cry) hitPunch(x, y, 0.2); }   // 爆発はそれだけで少し手ごたえがある (大水晶では止めない)
  hitOwn = 0;
  const k = bomb.boomHead; bomb.boomHead = (k + 1) % BOOM_MAX;
  bomb.boomX[k] = x; bomb.boomY[k] = y; bomb.boomR[k] = bomb.rad[i]; bomb.boomAt[k] = now; bomb.boomT[k] = bomb.typ[i]; bomb.boomS[k] = bomb.seed[i];
  if (hit && !state.fxLow) for (let s = 0; s < 3; s++) spawnSparks(x, y, bomb.contactMat, now, Math.random() * Math.PI * 2);
  const poi = bomb.poi[i], e = EQUIPS[BOMB_KEYS[bomb.typ[i]]], drift = poi && bomb.tier[i] >= 2 ? awkNow(e, 2).v / (Math.hypot(x, y) || 1) : 0;
  if (poi) sporeAdd(x, y, bomb.rad[i], poi, bomb.own[i], e, -x * drift, -y * drift);   // (覚醒の漂う毒霧: 星の奥へ漂う)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.gasCells && !c.docked()) gasRelease(c, e, x, y, bomb.dmg[i], now);   // ガス爆弾 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.rustTicks && !c.docked()) rustRelease(c, e, x, y, bomb.dmg[i], bomb.rad[i], now);   // 錆の瓶 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.tolls && !c.docked()){ tollVesper(c, e, now); tollAdd(c, e, x, y, bomb.dmg[i], now); }   // 黒曜の鐘 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.sparks && !c.docked()) fireBoom(c, e, x, y, bomb.dmg[i], now);   // 打ち上げ花火 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.wedges && !c.docked()) wedgeBoom(c, e, x, y, bomb.dmg[i], now);   // 鉄の楔 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.puffs && !c.docked()) boilBoom(c, e, x, y, bomb.dmg[i], now);   // 蒸気釜 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.pellets && !c.docked()) leadBoom(c, e, x, y, bomb.dmg[i], now);   // 鉛玉の壺 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.pops && !c.docked()) crackBoom(c, e, x, y, bomb.dmg[i], now);   // 爆竹 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.tiles && !c.docked()) dominoBoom(c, e, x, y, bomb.dmg[i], now);   // ドミノの箱 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.sink && !c.docked()) anchorBoom(c, e, x, y, bomb.dmg[i], now);   // 鉄の錨 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.vortexR && !c.docked()) vortexBoom(c, e, x, y, bomb.dmg[i], now);   // 霧の渦玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.smokeR && !c.docked()) smokeBoom(c, e, x, y, bomb.dmg[i], now);   // 煤の煙玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.crossL && !c.docked()) crossBoom(c, e, x, y, bomb.dmg[i], now);   // 十字路の信号玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.grateS && !c.docked()) grateBoom(c, e, x, y, bomb.dmg[i], now);   // 鉄格子の玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.tetherL && !c.docked()) tetherBoom(c, e, x, y, bomb.dmg[i], now);   // 張り綱の玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.fuseLen && !c.docked()) fuseBoom(c, e, x, y, bomb.dmg[i], now);   // 導火線の玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && e.springLen && !c.docked()) springBoom(c, e, x, y, bomb.dmg[i], now);   // ぜんまいの玉 (game/neon-arms.js)
  if (n && !bomb.aim[i] && !bomb.seed[i] && (e.pulses || e.auger)) delveBoom(c, e, x, y, bomb.dmg[i], bomb.rad[i], bomb.tier[i], now);   // 連続発破・ドリル爆弾 (game/delve-bot.js)
  if (n) awkBoom(i, c, e, x, y, now);   // 覚醒: 破片・余震・大地割り / 胞子増殖・キノコの森 / 果汁・二度はじけ・黄金の実 (game/awake.js)
  const vol = (hit ? 1 : 0.6) * (c.id ? 0.6 : 1) * (cry ? 0.4 : 1);   // (大水晶を削る音はうるさすぎないように、小さく)
  if (bomb.seed[i]){ sfxAt("bomb/seed", x, y, vol); return; }
  if (e.spread && n) mossScatter(x, y, bomb.own[i], e, bomb.dmg[i], bomb.tier[i]);   // 苔の灯: 胞子を振りまく (game/moss.js)
  if (e.seeds) sfxAt("bomb/fruit", x, y, vol);
  else sfxAt(poi ? "bomb/spore" : e.spread ? "bomb/moss" : "bomb/boom", x, y, vol);
  if (e.seeds) bombSeeds(x, y, bomb.own[i], bomb.typ[i], bomb.dmg[i], weaponStat(e, "seeds"), 1, bomb.tier[i]);
  if (!bomb.seed[i]) gemBombBoom(c, e, x, y, bomb.dmg[i], bomb.rad[i], now);
  if (!bomb.seed[i]) cxBombBoom(c, e, x, y, bomb.dmg[i], bomb.rad[i], now);    // 専用強化 (大分裂・誘爆 …: game/corner.js)   // 宝石 (胞子晶・蜜果晶・苔生晶: game/gem.js)
}

// 船 c が投げる: 耐久切れ (救難の間も) ではまかない。入港中は、宇宙基地で大水晶を削れるときだけ大水晶へ投げる
function bombThrowStep(c, dt){
  const e = equipOf(c.eq(), "bomb"), w = c.bombW;
  if (!e || e.kind !== "bomb"){ w.cd = 0; w.reload = 1; return; }
  w.reload = Math.min(1, w.reload + dt * e.hz * 1.6);
  w.cd -= dt;
  if (w.cd > 0) return;
  const aim = c.docked() && c.live() && shipAtCrystal(c);
  if ((!c.docked() || aim) && c.live()){
    w.cd = 1 / e.hz;
    const n = weaponStat(e, "count") + gemBombCount(e);   // 宝石 (土塊晶): まく数が増える (game/gem.js)
    for (let k = 0; k < n; k++) bombThrow(c, e, k, n, aim);
  }
  else w.cd = 0.1;
}

function updateBomb(dt, now){
  for (let s = 0; s < SHIPS.length; s++) if (SHIPS[s].active()) bombThrowStep(SHIPS[s], dt);
  updateSpores(dt, now);
  if (!bomb.n) return;
  // 飛ぶ: 惑星の中心へ落ち、ブロックに当たったら止まる
  const kd = Math.exp(-0.6 * dt);
  for (let i = 0; i < BOMB_MAX; i++){
    const st = bomb.st[i];
    if (!st) continue;
    bomb.t[i] += dt;
    if (st === 1 && bomb.aim[i]){   // 大水晶へ: 重力なし・大水晶へ曲がる。触れたら止まる
      if (!crystalAlive() || bomb.t[i] > BOMB_AIM_SEC){ bomb.st[i] = 0; bomb.n--; continue; }
      let x = bomb.x[i], y = bomb.y[i], vx = bomb.vx[i], vy = bomb.vy[i];
      const dx = CRYSTAL_X - x, dy = CRYSTAL_Y - y, d = Math.hypot(dx, dy) || 1, kk = Math.min(1, dt * BOMB_AIM_TURN);
      vx += (dx / d * BOMB_AIM_V - vx) * kk; vy += (dy / d * BOMB_AIM_V - vy) * kk;
      x += vx * dt; y += vy * dt;
      bomb.x[i] = x; bomb.y[i] = y; bomb.vx[i] = vx; bomb.vy[i] = vy; bomb.rot[i] += dt * 7;
      if (bomb.t[i] > BOMB_AIM_ARM && crystalTouch(x, y, BOMB_R)){ bomb.st[i] = 2; bomb.fuse[i] = bomb.t[i] + (bomb.seed[i] ? SEED_FUSE : BOMB_STUCK_FUSE); }
    }
    else if (st === 1){
      let x = bomb.x[i], y = bomb.y[i], vx = bomb.vx[i], vy = bomb.vy[i];
      const len = Math.hypot(x, y) || 1;
      vx = (vx - x / len * DROP_GRAV * dt) * kd; vy = (vy - y / len * DROP_GRAV * dt) * kd;
      x += vx * dt; y += vy * dt;
      bomb.x[i] = x; bomb.y[i] = y; bomb.vx[i] = vx; bomb.vy[i] = vy;
      bomb.rot[i] += dt * 7; bomb.left[i] -= Math.hypot(vx, vy) * dt;
      if (bombSolidAt(x + (vx > 0 ? BOMB_R : -BOMB_R), y) || bombSolidAt(x, y + (vy > 0 ? BOMB_R : -BOMB_R)) || bombSolidAt(x, y)){
        bomb.st[i] = 2;
        bomb.fuse[i] = bomb.t[i] + (bomb.seed[i] ? SEED_FUSE : BOMB_STUCK_FUSE);
      } else if (x * x + y * y > WORLD_R * WORLD_R || bomb.left[i] <= 0 || bomb.t[i] > BOMB_FLY_MAX){ bomb.st[i] = 0; bomb.n--; continue; }
    }
    if (bomb.t[i] >= bomb.fuse[i]) bombBoom(i, now);
  }
}
