"use strict";
/* =========================================================
   game/gun.js - 飛び道具 (ユーザーの指示: 水鉄砲 = メインウェポン / サンドガン = サブウェポン)
   shot.mode がある装備は、ここの gunStep (撃つ間隔・前に物があるか) から別の撃ち方をする:
     ray = フロストレイ (game/frost.js) / prism = プリズム砲 (game/prism.js) / boom = コーラルブーメラン・snow = スノーボール (game/throw.js)

   - 装備に shot がある武器 (data/equipment.js の gun_water・gun_sand) を、受け口 (nose / wing) ごとに動かす (gunStep)
   - 1秒に hz 回、銃口 (muzzles。機体の中心から [前, 横]) から機首の向きへ弾を撃つ。1 つの銃口から 1 度に count 発 (覚醒で増える。扇に広げる)
   - 撃つのは、銃口の前 shot.range 以内にブロック (か宇宙基地の大水晶) があるときだけ (gunAim)。何も無い所へは撃たない (音も弾も出さない)
     耐久が尽きていたら撃たない (自機は「耐久切れ」の知らせ: noteEmpty)
   - 弾はまっすぐ飛び、ブロックに当たったら消えて、半径 shot.r に触れたブロックに max(1, 威力 − 装甲) を1回 (cutCircle。大水晶にも当たる)
     届く距離を飛んだら消える。当たったら撃った船を「掘っている」にする (markWork。耐久の減る速さは武器の数・強さによらない: data/ship.js)
   - 自機とサブ機 (game/sub.js) のどちらも撃つ。船ごとに受け口の状態 (c.guns.nose / c.guns.wing) を持つ。
     飛んでいる弾は1つの並び (shots) に入れ、撃った船 (own)・威力・弾の種類を覚えておく (付け替えても、撃った弾はそのまま当たる)
   弾は型付き配列のリング (SHOT_MAX 発。あふれたら古いものを上書き)。当たった所のしぶきも型付き配列のリング (SPLASH_MAX)。毎フレーム何も作らない
   描画は render/art.js の EQUIP_ART.gun_water / gun_sand (機体の銃) と drawShots (飛んでいる弾・しぶき)
   ========================================================= */

const SHOT_MAX = 256;         // 同時に飛んでいる弾 (5 機 × 覚醒 10 の扇でも足りる数)
const SHOT_STEP = 7;          // 1 回に進む距離の上限 (ワールド単位。ブロック 24 をすり抜けない)
const SPLASH_MAX = 48;        // 当たった所のしぶき (描画用のリング)
const SPLASH_MS = 260;        // しぶきが消えるまで
// 飛び道具の装備 (弾の種類の番号 = この並びの番号。描画と与ダメージの数字の色)
const GUN_KEYS = Object.keys(EQUIPS).filter(k => EQUIPS[k].shot);
for (let k = 0; k < GUN_KEYS.length; k++) EQUIPS[GUN_KEYS[k]].shotI = k;
const shots = {
  x: new Float32Array(SHOT_MAX), y: new Float32Array(SHOT_MAX),
  vx: new Float32Array(SHOT_MAX), vy: new Float32Array(SHOT_MAX),
  left: new Float32Array(SHOT_MAX),     // まだ飛べる距離
  r: new Float32Array(SHOT_MAX),        // 当たりの半径
  dmg: new Int32Array(SHOT_MAX),        // 撃ったときの威力
  own: new Uint8Array(SHOT_MAX),        // 撃った船 (SHIPS の番号)
  kind: new Uint8Array(SHOT_MAX),       // 弾の種類 (GUN_KEYS の番号)
  live: new Uint8Array(SHOT_MAX),
  n: 0, head: 0,
  splX: new Float32Array(SPLASH_MAX), splY: new Float32Array(SPLASH_MAX), splA: new Float32Array(SPLASH_MAX),
  splK: new Uint8Array(SPLASH_MAX), splAt: new Float64Array(SPLASH_MAX).fill(-1e9), splHead: 0,
  contactX: 0, contactY: 0, contactMat: 0, contactI: -1,   // cutCircle が書く接点 (火花・削る音)
  sndAt: -1e9,                          // 自機の弾が当たった音を最後に鳴らした時刻
  fired: 0, hits: 0,                    // 撃った数・当たった数 (点検用)
};

// 船ごとに1つ (受け口ごとの撃つ間隔と、描画用の銃口の光)。自機は guns、サブ機は game/sub.js が gunsMake で作る
// ray〜 = フロストレイの光線の絵 (届いた所・撃った時刻・貫いた所の並び: game/frost.js)
// pX・pY・pNs・pAt = プリズム砲の光線の折れ線 (PRISM_BEAMS 本ぶん。跳ね返った所の並び: game/prism.js)
const RAY_MARKS = 12, PRISM_PTS = 18, PRISM_BEAMS = 10;   // 光線は 10 本 (ユーザーの指示: 発射本数は 10 本以上)
const gunMake = () => ({ hitT: 0, on: false, flash: 0, aimed: false, rayX: 0, rayY: 0, rayAt: -1e9, rayN: 0, markX: new Float32Array(RAY_MARKS), markY: new Float32Array(RAY_MARKS),
  pX: new Float32Array(PRISM_BEAMS * PRISM_PTS), pY: new Float32Array(PRISM_BEAMS * PRISM_PTS), pNs: new Uint8Array(PRISM_BEAMS), pAt: -1e9, flameAt: -1e9, flameR: 0 });   // (flameAt・flameR = 火炎放射器が最後に噴いた時刻と炎の長さ: game/delve.js)
const gunsMake = () => ({ nose: gunMake(), wing: gunMake() });
const guns = gunsMake();

function shotsClear(){ shots.live.fill(0); shots.n = 0; awkClear(); gemClear(); magmaClear(); delveBotClear(); swordClear(); cxClear(); neonArmsClear(); }   // 覚醒の飛ぶもの・残るもの・少しあとの爆発と、宝石のリングも (game/awake.js・game/gem.js)

// 船 c の銃口 m ([前, 横]) のワールドの位置 (out に書く)
const gunOut = { x: 0, y: 0 };
function gunMuzzle(c, m){
  const b = c.body, ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  gunOut.x = b.x + ca * m[0] - sa * m[1]; gunOut.y = b.y + sa * m[0] + ca * m[1];
  return gunOut;
}
// 弾が当たる物があるか (ブロック・大水晶)
const shotSolid = (x, y) => blockAlive(w2g(x), w2g(y)) || crystalTouch(x, y, 0);
// どれかの銃口の前 (機首の向き) range 以内に、当たる物があるか
function gunAim(c, e){
  const b = c.body, ca = Math.cos(b.angle), sa = Math.sin(b.angle), R = gunRange(e), st = BS * 0.4;
  for (let k = 0; k < e.muzzles.length; k++){
    const o = gunMuzzle(c, e.muzzles[k]), x0 = o.x, y0 = o.y;
    for (let d = 0; d <= R; d += st) if (shotSolid(x0 + ca * d, y0 + sa * d)) return true;
  }
  return false;
}
// 1 発を並びに入れる (あふれたら古い弾を上書き)
function shotAdd(x, y, a, e, own){
  const S = shots, i = S.head;
  S.head = (i + 1) % SHOT_MAX;
  if (S.live[i]) S.n--;
  const sp = e.shot.speed;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * sp; S.vy[i] = Math.sin(a) * sp;
  S.left[i] = e.shot.range; S.r[i] = e.shot.r; S.dmg[i] = weaponDmg(e); S.own[i] = own; S.kind[i] = e.shotI; S.live[i] = 1;
  S.n++; S.fired++;
}
// 1 度に撃つ: 銃口ごとに count 発を扇に広げる (光線・ブーメラン・雪玉は、それぞれの撃ち方)
function gunFire(c, e, now){
  const mode = e.shot.mode;
  if (mode === "ray") return rayFire(c, e, now);
  if (mode === "prism") return prismFire(c, e, now);
  if (mode === "boom") return boomFire(c, e);
  if (mode === "snow") return snowFire(c, e);
  if (mode === "flame") return flameFire(c, e, now);   // 火炎放射器 (弾は飛ばない: game/delve.js)
  if (mode === "horn") return hornFire(c, e, now);     // 霧笛砲 (音の波: game/neon-arms.js)
  if (mode === "hook") return hookFire(c, e, now);     // 鎖の鉤 (game/neon-arms.js)
  if (mode === "mortar") return mortarFire(c, e, now); // 白亜の臼砲 (game/neon-arms.js)
  if (mode === "scythe") return scytheFire(c, e, now); // 霧の大鎌 (game/neon-arms.js)
  if (mode === "tube") return tubeFire(c, e, now);     // ネオン管砲 (game/neon-arms.js)
  if (mode === "umbrella") return umbFire(c, e, now); // 霧傘 (game/neon-arms.js)
  if (mode === "heat") return heatFire(c, e, now);     // 灼熱灯 (game/neon-arms.js)
  if (mode === "wire") return wireFire(c, e, now);     // 鋼糸の鋸 (game/neon-arms.js)
  if (mode === "arc") return arcFire(c, e, now);       // 電弧砲 (game/neon-arms.js)
  if (mode === "plane") return planeFire(c, e, now);   // 紙飛行機 (game/neon-arms.js)
  if (mode === "gatling") return gatFire(c, e, now);  // 回転砲 (game/neon-arms.js)
  if (mode === "fist") return fistFire(c, e, now);    // ばね仕掛けの拳 (game/neon-arms.js)
  if (mode === "fork") return forkFire(c, e, now);    // 音叉砲 (game/neon-arms.js)
  if (mode === "bubble") return bubbleFire(c, e, now); // シャボン玉 (game/neon-arms.js)
  if (mode === "sign") return signFire(c, e, now);     // ネオン看板砲 (game/neon-arms.js)
  if (mode === "yoyo") return yoyoFire(c, e, now);     // 鋼のヨーヨー (game/neon-arms.js)
  if (mode === "rail") return railFire(c, e, now);     // レールガン (game/neon-arms.js)
  if (mode === "net") return netFire(c, e, now);       // 鋼の投網 (game/neon-arms.js)
  if (mode === "twig") return twigFire(c, e, now);     // 枝分かれ砲 (game/neon-arms.js)
  if (mode === "pin") return pinFire(c, e, now);       // 縫い針 (game/neon-arms.js)
  if (mode === "helix") return helixFire(c, e, now);   // 二重螺旋砲 (game/neon-arms.js)
  if (mode === "pinch") return pinchFire(c, e, now);   // 鉄のやっとこ (game/neon-arms.js)
  if (mode === "warp") return warpFire(c, e, now);     // 転送砲 (game/neon-arms.js)
  if (mode === "grind") return grindFire(c, e, now);   // 砥石車 (game/neon-arms.js)
  if (mode === "rod") return rodFire(c, e, now);       // 避雷針砲 (game/neon-arms.js)
  if (mode === "wind") return windFire(c, e, now);     // ゼンマイ羽根 (game/neon-arms.js)
  if (mode === "quake") return quakeFire(c, e, now);   // 震源砲 (game/neon-arms.js)
  if (mode === "stamp") return stampFire(c, e, now);   // 活字の判 (game/neon-arms.js)
  if (mode === "camera") return cameraFire(c, e, now); // 霧の写真機 (game/neon-arms.js)
  if (mode === "skip") return skipFire(c, e, now);     // 灰岩の水切り石 (game/neon-arms.js)
  if (mode === "loom") return loomFire(c, e, now);     // 機織りの杼砲 (game/neon-arms.js)
  if (mode === "top") return topFire(c, e, now);       // 鋼の独楽 (game/neon-arms.js)
  if (mode === "morse") return morseFire(c, e, now);   // 電信の打鍵砲 (game/neon-arms.js)
  if (mode === "rake") return rakeFire(c, e, now);     // 鉄の熊手 (game/neon-arms.js)
  const n = weaponStat(e, "count"), fan = e.shot.spread, jit = e.shot.jit, a0 = c.body.angle;
  for (let k = 0; k < e.muzzles.length; k++){
    const o = gunMuzzle(c, e.muzzles[k]), x = o.x, y = o.y;
    for (let q = 0; q < n; q++) shotAdd(x, y, a0 + (q - (n - 1) / 2) * fan + (Math.random() - 0.5) * 2 * jit, e, c.id);
  }
}

/* 船 c の受け口 slot ("nose" / "wing") の飛び道具。前に当たる物があれば true (撃てたかは c.guns[slot].on)
   sound = 撃つ音を大きく鳴らす (自機。サブ機は離れるほど小さく) */
function gunStep(c, slot, dt, now, sound){
  const e = equipOf(c.eq(), slot), g = c.guns[slot];
  g.on = false;
  g.flash = Math.max(0, g.flash - dt * 9);
  if (!e || !e.shot){ g.hitT = 0; g.aimed = false; return false; }
  const hz = weaponStat(e, "hz"), n = hitCount(g, hz, dt);
  if (n <= 0) return g.aimed;
  g.aimed = gunAim(c, e);
  const fire = g.aimed && c.live();
  hitSpend(g, hz, fire ? n : 0, fire);
  if (!fire) return g.aimed;
  for (let v = 0; v < n; v++) gunFire(c, e, now);
  awkGunFire(c, e, now);   // 覚醒の大技 (game/awake.js)
  if (e.neon) neonGunFire(c, e, now);   // ネオンの星の装備の覚醒 (game/neon-arms.js)
  g.on = true; g.flash = 1;
  const o = gunMuzzle(c, e.muzzles[0]);
  sfxAt(e.shot.snd, o.x, o.y, sound ? 1 : 0.6);
  return true;
}

// 弾が当たった: 撃った船の耐久が残っていれば、半径 r に触れたブロックに威力を1回
function shotHit(i, now){
  const S = shots, x = S.x[i], y = S.y[i], c = SHIPS[S.own[i]], e = EQUIPS[GUN_KEYS[S.kind[i]]];
  S.live[i] = 0; S.n--;
  const n = c.live() ? 1 : 0;
  hitOwn = S.own[i];   // 撃った船 (ヒットストップは自機だけ: game/hitstop.js)
  const hit = cutCircle(x, y, S.r[i], n, S.dmg[i], now, S, x, y, e);
  hitOwn = 0;
  const a = Math.atan2(S.vy[i], S.vx[i]);
  if (hit && n > 0){
    c.work(); S.hits++;
    if (!S.own[i] && now - S.sndAt > 90){ S.sndAt = now; sndHit(2, S.contactMat, S.contactX, S.contactY, S.contactI); }
    if (!state.fxLow && Math.random() < 0.35) spawnSparks(S.contactX, S.contactY, S.contactMat, now, a + Math.PI);
    gemNoseHit(c, e, S.dmg[i], now, S.contactX, S.contactY, S.contactI);   // 宝石 (機首の弾が当たった: game/gem.js)
    if (e.burn && !c.docked()) magmaStick(c, e, S.contactI, S.dmg[i], now);   // 溶岩砲: 当たったブロックが焼ける (game/delve.js)
    if (e.neon) neonShotHit(c, e, S.contactI, S.contactX, S.contactY, a, S.dmg[i], now);   // 時限砲・ステンドグラス砲 (game/neon-arms.js)
  }
  awkShotLand(c, e, x, y, a, S.dmg[i], hit && n > 0, now);   // 覚醒: 水しぶき・水素爆発・砂つぶて (game/awake.js)
  const k = S.splHead; S.splHead = (k + 1) % SPLASH_MAX;
  S.splX[k] = x; S.splY[k] = y; S.splA[k] = a; S.splK[k] = S.kind[i]; S.splAt[k] = now;
}

// 飛んでいる弾を進める (1 回に SHOT_STEP まで。当たる物に入ったら当てる)
function updateShots(dt, now){
  const S = shots;
  if (!S.n) return;
  for (let i = 0; i < SHOT_MAX; i++){
    if (!S.live[i]) continue;
    const vx = S.vx[i], vy = S.vy[i], dist = Math.hypot(vx, vy) * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP));
    const sx = vx * dt / steps, sy = vy * dt / steps, sl = dist / steps;
    let x = S.x[i], y = S.y[i];
    for (let k = 0; k < steps; k++){
      if (shotSolid(x, y)){ S.x[i] = x; S.y[i] = y; shotHit(i, now); break; }
      x += sx; y += sy; S.left[i] -= sl;
      if (S.left[i] <= 0){ S.live[i] = 0; S.n--; break; }   // 届く距離を飛んだ
    }
    if (S.live[i]){ S.x[i] = x; S.y[i] = y; }
  }
}

// 自機の飛び道具 (機首・両翼) と、飛んでいる弾 (サブ機が撃った弾も)
function updateGun(dt, now){
  const a = gunStep(SHIP_MAIN, "nose", dt, now, true), b = gunStep(SHIP_MAIN, "wing", dt, now, true);
  if ((a || b) && !SHIP_MAIN.live()) noteEmpty();   // 前にブロックがあるのに耐久が尽きている
  updateShots(dt, now);
  updateThrows(dt, now);   // ブーメランと雪玉 (game/throw.js)
  updateAwake(dt, now);    // 覚醒の追加効果 (飛ぶもの・残るもの・少しあとの爆発: game/awake.js)
  updateFrost(dt);         // 凍ったブロック (game/frost.js)
  updateMirrors(dt, now);  // プリズム砲の覚醒のミラーボール (game/prism.js)
}
