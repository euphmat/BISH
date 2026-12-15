"use strict";
/* =========================================================
   game/awake.js - 覚醒の追加効果 (ユーザーの指示: 覚醒 3 回目・6 回目・最大の覚醒で、武器ごとに攻撃の追加効果が付く)

   どの効果も、段ごとの数字は data/equipment.js の AWK (装備の awk[段 − 1])。段は awakeTier(e) (段が上がっても前の段の効果は残る)
   武器の処理 (game/drill.js・blade.js・gun.js・frost.js・throw.js・bot.js・worm.js・bomb.js) が、ここの awk〜 を呼ぶだけ:
     ドリル        衝撃波 (6 回当てるごとに輪) / ツインドリル・トライドリル (当たりの円が増える。重なる所は何度も当たる)
     水鉄砲        水しぶき / アクアキャノン (貫く大きな水の弾) / 水素爆発 (当たった所で爆発)
     フロストレイ  冷気の爆ぜ (先でまわりを凍らせる) / 分光 (先で 2 本に分かれる) / 絶対零度 (大きな冷気の爆発)
     リーフブレード 木の葉手裏剣 / つむじ風 (機体のまわり) / 大輪斬 (貫く刃の輪)
     サンドガン    砂つぶて / 砂嵐 (前にしばらく) / 砂丘崩し (前へ進む砂の大波)
     コーラルブーメラン 真珠 (飛びながら落とす) / 分裂 (いちばん遠い所で小さな 2 つ) / 渦潮
     スノーボール  つらら / 雪崩 (小さな雪玉が 2 つ) / 吹雪 (前に。触れたブロックを凍らせる)
     クラウドボット 連鎖雷 / にわか雨 / 雷神の太鼓 (持ち主のまわりに雷の輪)
     フラワーボット 花の香り / 花吹雪 (ときどき一気に吸い込む) / 花畑 (持ち主の吸引範囲) … 攻撃はしない (回収の装備)
     ワームボット  酸の唾 / 地響き / 竜の顎
     土爆弾        破片 / 余震 / 大地割り      マッシュルームボム 胞子増殖 / 漂う毒霧 / キノコの森      フルーツボム 果汁 / 二度はじけ / 黄金の実
     掘り進んだ先の素材の武器は、それぞれのファイルにある (ここのリングを使う):
       導線ドリル 飛び火 / 過電流 / 超伝導 (game/volt.js)        プリズム砲 虹の欠片 / 残光 / ミラーボール (game/prism.js)
       苔の灯 苔の芽吹き / 光合成 / 苔の楽園 (game/moss.js)      岩盤ハンマー 大振り / 流星落とし / 星の環 (game/hammer.js)
     組み合わせの装備: 蒸気ドリル ピストン打ち / 圧力解放 / 間欠泉 (game/steam.js)
     化石ボットの進化も game/fossil-bot.js にある (ここのリングを使う):
       三葉虫 共鳴音波 / 弱点看破 / カンブリア爆発      アンモナイト 泡ぶく / 一気飲み / 殻の砲弾
       翼竜 つかみ取り / 追い風 / 翼竜の群れ            ティラノ 狩りの昂り / 地鳴りの足音 / 暴君の咆哮
   きまりは武器と同じ: 当てるのは cutCircle / damageBlock (装甲・地圧・凍ったブロックの 1.5 倍はそこで)。撃った船の耐久が尽きていたら当てない。
   当たったら撃った船を「掘っている」にする (c.work。耐久の減る速さは変わらない)。**ボットの効果は耐久を使わない** (work しない)
   飛ぶもの (awkShots)・しばらく残るもの (awkZones)・少しあとの爆発 (awkLater)・見た目 (awkFx・awkArcs) は型付き配列のリング (あふれたら古いものを上書き)。
   毎フレーム配列やオブジェクトを作らない。描画は render/awake-fx.js、絵は js/svg/awake-fx.js
   覚醒 1 回ごとの伸び (ユーザーの指示: 1 回覚醒するごとに少しずつ攻撃回数が増えたり豪華に): 数字は awkOf / awkNow が読む覚醒の数ごとの表
   (data/equipment.js の AWK_GROW → awkUp)。数 n が増える効果は、ここで扇や輪に並べて出す (手裏剣・分光・分裂・連鎖雷・酸の唾・余震・胞子増殖 …)。
   見た目は伸びた分だけ光の粒と光の尾が付く (render/awake-fx.js の awkLux)
   ========================================================= */

// 装備の番号 (飛ぶもの・残るものに、どの装備の効果かを覚えておく)
const AWK_KEYS = Object.keys(EQUIPS);
for (let k = 0; k < AWK_KEYS.length; k++) EQUIPS[AWK_KEYS[k]].awkI = k;
// 見た目の種類 (render/awake-fx.js の AWK_FX_ART と同じ番号)
const AWK_FX = {
  shock: 0, splash: 1, aqua: 2, h2: 3, chill: 4, nova: 5, leaf: 6, whirl: 7, slash: 8, grit: 9, storm: 10, dune: 11, pearl: 12, pool: 13,
  icicle: 14, blizzard: 15, rain: 16, drum: 17, acid: 18, quake: 19, rock: 20, crack: 21, juice: 22, gold: 23, goldfruit: 24, pod: 25, petal: 26, acidhit: 27, sandhit: 28,
  volt: 29, prism: 30, afterglow: 31, meteor: 32, crater: 33, sprout: 34, swing: 35,   // 掘り進んだ先の素材の武器 (過電流・虹の欠片・残光・流星落とし・芽吹き・大振り)
  sonic: 36, trilo: 37, bubble: 38, pop: 39, gulp: 40, shell: 41, snatch: 42, wind: 43, frenzy: 44, stomp: 45, roar: 46,   // 化石ボットの進化 (game/fossil-bot.js)
  vent: 47, geyser: 48,   // 蒸気ドリル (圧力解放・湯気 / 間欠泉: game/steam.js)
  stake: 49, lava: 50, erupt: 51, ember: 52, flare: 53, haze: 54, tooth: 55, disc: 56, toll: 57, chime: 58, blast: 59, bullet: 60,   // 深い層の装備 (game/delve.js・game/delve-bot.js)
  lux: 61,   // 覚醒 1 回ごとの豪華さ: 効果の絵に重ねる光の粒 (render/awake-fx.js の awkLux)
  cog: 62, cogpop: 63, tock: 64, bell: 65, rose: 66, rosehit: 67, nave: 68, hum: 69, gasfire: 70, gasboom: 71, flap: 72, feather: 73, rustfall: 74, decay: 75, rip: 76, hookswing: 77, cogspark: 78, biggear: 79, shrap: 80, reboom: 81, nightfall: 82, mistblade: 83, reapring: 84, echo: 85, bellshard: 86, firestar: 87, fireburst: 88, cinder: 89, discharge: 90, neoncity: 91, raindrop: 92, umbstorm: 93, gnaw: 94, heatburst: 95, melt: 96, wedgehit: 97, wsplit: 98, scorch: 99, charge: 100, confetti: 101, scald: 102, smash: 103, gatshot: 104, incend: 105, fistwave: 106, lead: 107, leadmelt: 108, venom: 109, web: 110, overtone: 111, tantrum: 112, bass: 113, blink: 114, friction: 115, topple: 116, foxfire: 117, wispfly: 118, groove: 119, knot: 120, sinkpop: 121, sting: 122, bloom: 123, stitch: 124, swirl: 125, mirror: 126, thread: 127, tear: 128, sootpuff: 129, scale: 130, rift: 131, whet: 132, signal: 133, seal: 134, rodzap: 135, coil: 136, gcore: 137, starmap: 138, tremor: 139, inkpad: 140, mooring: 141, slimepop: 142, snailrun: 143, develop: 144, ripple: 145, fusecap: 146, knightcap: 147, fray: 148, topflick: 149, recoil: 150, chip: 151, static: 152, clod: 153,   // ネオンの星の装備 (game/neon-arms.js)
};
const AWK_SHOT_MAX = 192, AWK_ZONE_MAX = 40, AWK_LATER_MAX = 96, AWK_FX_MAX = 96, AWK_ARC_MAX = 48;
const AWK_END = { none: 0, blast: 1, spore: 2, ice: 3 };   // 飛ぶものが止まったとき (はじける・毒の雲・はじけて凍らせる)

/* 飛ぶもの: 弾・手裏剣・真珠・つらら・破片・胞子袋 …。pierce = 当たれるブロックの数 (0 になったら止まる)。grav = 星の中心へ落ちる
   ブロックを貫くときは、入ったセルごとに 1 回 (last = 最後に当たったセル) */
const awkShots = {
  x: new Float32Array(AWK_SHOT_MAX), y: new Float32Array(AWK_SHOT_MAX), vx: new Float32Array(AWK_SHOT_MAX), vy: new Float32Array(AWK_SHOT_MAX),
  left: new Float32Array(AWK_SHOT_MAX), r: new Float32Array(AWK_SHOT_MAX), dmg: new Int32Array(AWK_SHOT_MAX), spin: new Float32Array(AWK_SHOT_MAX),
  own: new Uint8Array(AWK_SHOT_MAX), eq: new Uint8Array(AWK_SHOT_MAX), fx: new Uint8Array(AWK_SHOT_MAX), pierce: new Uint8Array(AWK_SHOT_MAX), grav: new Uint8Array(AWK_SHOT_MAX),
  end: new Uint8Array(AWK_SHOT_MAX), endR: new Float32Array(AWK_SHOT_MAX), endDmg: new Int32Array(AWK_SHOT_MAX), endFx: new Int8Array(AWK_SHOT_MAX),
  last: new Int32Array(AWK_SHOT_MAX), live: new Uint8Array(AWK_SHOT_MAX), n: 0, head: 0,
};
// しばらく残るもの: 砂嵐・渦潮・吹雪・雨雲・果汁。1 秒に hz 回、半径 r に触れたブロック全部に当てる (frz > 0 なら凍らせる)。vx・vy で漂う
const awkZones = {
  x: new Float32Array(AWK_ZONE_MAX), y: new Float32Array(AWK_ZONE_MAX), vx: new Float32Array(AWK_ZONE_MAX), vy: new Float32Array(AWK_ZONE_MAX),
  r: new Float32Array(AWK_ZONE_MAX), left: new Float32Array(AWK_ZONE_MAX), life: new Float32Array(AWK_ZONE_MAX), tick: new Float32Array(AWK_ZONE_MAX), hz: new Float32Array(AWK_ZONE_MAX),
  dmg: new Int32Array(AWK_ZONE_MAX), frz: new Float32Array(AWK_ZONE_MAX), own: new Uint8Array(AWK_ZONE_MAX), eq: new Uint8Array(AWK_ZONE_MAX), fx: new Uint8Array(AWK_ZONE_MAX),
  n: 0, head: 0,
};
// 少しあとの爆発 (余震・大地割り・砂丘崩し)。left 秒たったら、半径 r に威力を 1 回
const awkLater = {
  x: new Float32Array(AWK_LATER_MAX), y: new Float32Array(AWK_LATER_MAX), r: new Float32Array(AWK_LATER_MAX), left: new Float32Array(AWK_LATER_MAX),
  dmg: new Int32Array(AWK_LATER_MAX), own: new Uint8Array(AWK_LATER_MAX), eq: new Uint8Array(AWK_LATER_MAX), fx: new Uint8Array(AWK_LATER_MAX),
  n: 0, head: 0,
};
// 見た目だけ: 広がって消える絵 (爆発・輪) と、線 (連鎖雷・分光の光線)
// (eq = どの装備の効果か。覚醒 1 回ごとの豪華さに使う。255 = わからない)
const awkFx = { x: new Float32Array(AWK_FX_MAX), y: new Float32Array(AWK_FX_MAX), r: new Float32Array(AWK_FX_MAX), a: new Float32Array(AWK_FX_MAX), dur: new Float32Array(AWK_FX_MAX), at: new Float64Array(AWK_FX_MAX).fill(-1e9), fx: new Uint8Array(AWK_FX_MAX), eq: new Uint8Array(AWK_FX_MAX).fill(255), head: 0, last: -1e9 };
const awkArcs = { x0: new Float32Array(AWK_ARC_MAX), y0: new Float32Array(AWK_ARC_MAX), x1: new Float32Array(AWK_ARC_MAX), y1: new Float32Array(AWK_ARC_MAX), at: new Float64Array(AWK_ARC_MAX).fill(-1e9), typ: new Uint8Array(AWK_ARC_MAX), head: 0, last: -1e9 };
const AWK_ARC_MS = 240;
// cutCircle が書く接点 (火花・音には使わない) と、点検用の数
const awkHitO = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };
const awk = { fired: new Uint32Array(AWK_KEYS.length * 3), blasts: 0, shots: 0, zones: 0, splashAt: -1e9 };
// 効果が出た (点検用: 装備ごと・段ごとの数)
const awkCount = (e, t) => { awk.fired[e.awkI * 3 + t - 1]++; };

// 船ごとの覚醒の状態 (game/sub.js の船が持つ c.awk)。受け口ごとに番号を分ける: 機首 0〜2 / 両翼 3〜5 / ボム 6〜7 (次に出せる時刻 ms か、数)
const awkMake = () => new Float64Array(8);
const AWK_Q = { shock: 0, aqua: 1, h2: 2, nova: 1, mirror: 2, geyser: 2, leaf: 3, whirl: 4, slash: 5, storm: 3, dune: 4, bliz: 3, swing: 3, meteor: 4, gold: 6 };

// 全部消す (飛ぶもの・残るもの・少しあとの爆発と、船とボットの「次に出せる時刻」。時刻を巻き戻したとき = 点検で、大技が出なくならないように)
function awkClear(){
  awkShots.live.fill(0); awkShots.n = 0; awkZones.left.fill(0); awkZones.n = 0; awkLater.left.fill(0); awkLater.n = 0; mirrorsClear();
  for (const c of SHIPS){ c.awk.fill(0); for (const b of c.bots) b.aw.fill(0); }
}

// 見た目を足す (半径 r の絵が dur ms で広がって消える)。e = どの装備の効果か (覚醒 1 回ごとに豪華になる。省くと もとの絵だけ)
function awkFxAdd(fx, x, y, r, now, dur, e){
  const F = awkFx, k = F.head;
  F.head = (k + 1) % AWK_FX_MAX;
  F.x[k] = x; F.y[k] = y; F.r[k] = r; F.a[k] = Math.random() * 6.283; F.dur[k] = dur || 420; F.at[k] = F.last = now; F.fx[k] = fx;
  F.eq[k] = e && e.awkI !== undefined ? e.awkI : 255;
}
function awkArcAdd(typ, x0, y0, x1, y1, now){
  const A = awkArcs, k = A.head;
  A.head = (k + 1) % AWK_ARC_MAX;
  A.x0[k] = x0; A.y0[k] = y0; A.x1[k] = x1; A.y1[k] = y1; A.at[k] = A.last = now; A.typ[k] = typ;
}

/* 船 c の装備 e の爆発: 半径 r に触れたブロック全部に dmg を 1 回 (cutCircle)。当たったら true。fx = 見た目 (−1 = 出さない) */
function awkBlast(c, e, x, y, r, dmg, now, fx, dur){
  const n = c.live() ? 1 : 0, ho = hitOwn;
  hitOwn = c.id; hitAnc = e.fossil ? fosAnc(e) : 0;   // (化石ボットの進化の追加効果は、太古の力で地層の硬さを無視する: data/fossil.js)
  const hit = cutCircle(x, y, r, n, dmg, now, awkHitO, x, y, e) && n > 0;
  hitOwn = ho; hitAnc = 0;
  if (hit && e.slot !== "bot") c.work();   // ボットの効果は耐久を使わない
  if (fx >= 0) awkFxAdd(fx, x, y, r, now, dur, e);
  awk.blasts++;
  return hit;
}
// (x, y) から半径 r のブロックを sec 秒凍らせる (フロストレイの効果。凍ったブロックにはどの武器も 1.5 倍: game/frost.js)
function awkFreeze(x, y, r, sec){
  const r2 = r * r, gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS);
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) freezeCell(gy * D + gx, sec);
  }
}

/* ---------- 飛ぶもの ---------- */
function awkShotAdd(c, e, x, y, a, speed, range, r, dmg, pierce, fx, grav, end, endR, endDmg, endFx){
  const S = awkShots, i = S.head;
  S.head = (i + 1) % AWK_SHOT_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * speed; S.vy[i] = Math.sin(a) * speed; S.left[i] = range; S.r[i] = r; S.dmg[i] = dmg;
  S.spin[i] = Math.random() * 6; S.own[i] = c.id; S.eq[i] = e.awkI; S.fx[i] = fx; S.pierce[i] = Math.max(1, pierce); S.grav[i] = grav ? 1 : 0;
  S.end[i] = end; S.endR[i] = endR; S.endDmg[i] = endDmg; S.endFx[i] = endFx; S.last[i] = -1; S.live[i] = 1;
  awk.shots++;
}
// 止まった (はじける・毒の雲・はじけて凍らせる)
function awkShotEnd(i, now){
  const S = awkShots, c = SHIPS[S.own[i]], e = EQUIPS[AWK_KEYS[S.eq[i]]], x = S.x[i], y = S.y[i];
  S.live[i] = 0; S.n--;
  const end = S.end[i];
  if (end === AWK_END.blast || end === AWK_END.ice){
    awkBlast(c, e, x, y, S.endR[i], S.endDmg[i], now, S.endFx[i]);
    if (end === AWK_END.ice) awkFreeze(x, y, S.endR[i], 3);
  } else if (end === AWK_END.spore){
    if (c.live()) sporeAdd(x, y, S.endR[i], S.endDmg[i], S.own[i], e, 0, 0);
    awkFxAdd(AWK_FX.pod, x, y, S.endR[i] * 0.5, now, 300, e);
  } else if (S.endFx[i] >= 0) awkFxAdd(S.endFx[i], x, y, S.r[i] * 1.6, now, 260, e);
}
// ブロック (か大水晶) に入った: 半径 r に 1 回当てる。当たれる数を使いきったら止まる
function awkShotHit(i, now){
  const S = awkShots, c = SHIPS[S.own[i]], e = EQUIPS[AWK_KEYS[S.eq[i]]], n = c.live() ? 1 : 0, ho = hitOwn;
  hitOwn = S.own[i]; hitAnc = e.fossil ? fosAnc(e) : 0;
  if (cutCircle(S.x[i], S.y[i], S.r[i], n, S.dmg[i], now, awkHitO, S.x[i], S.y[i], e) && n && e.slot !== "bot") c.work();
  hitOwn = ho; hitAnc = 0;
  if (--S.pierce[i] <= 0) awkShotEnd(i, now);
}
function awkShotsStep(dt, now){
  const S = awkShots;
  if (!S.n) return;
  for (let i = 0; i < AWK_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    let vx = S.vx[i], vy = S.vy[i], x = S.x[i], y = S.y[i];
    if (S.grav[i]){ const l = Math.hypot(x, y) || 1; vx -= x / l * DROP_GRAV * dt; vy -= y / l * DROP_GRAV * dt; S.vx[i] = vx; S.vy[i] = vy; }
    const dist = Math.hypot(vx, vy) * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = vx * dt / steps, sy = vy * dt / steps, sl = dist / steps;
    S.spin[i] += dt * 14;
    for (let k = 0; k < steps; k++){
      x += sx; y += sy; S.left[i] -= sl;
      S.x[i] = x; S.y[i] = y;
      const gx = w2g(x), gy = w2g(y);
      if (blockAlive(gx, gy) || crystalTouch(x, y, 0)){
        const ci = gy * D + gx;
        if (ci !== S.last[i]){ S.last[i] = ci; awkShotHit(i, now); if (!S.live[i]) break; }
      }
      if (S.left[i] <= 0 || x * x + y * y > WORLD_R * WORLD_R){
        if (S.pierce[i] && S.last[i] >= 0) awkShotEnd(i, now);   // 1 つでも貫いていれば、最後にはじける
        else { S.live[i] = 0; S.n--; }
        break;
      }
    }
  }
}

/* ---------- しばらく残るもの ---------- */
function awkZoneAdd(c, e, x, y, r, sec, hz, dmg, fx, frz, vx, vy){
  const Z = awkZones, i = Z.head;
  Z.head = (i + 1) % AWK_ZONE_MAX;
  if (Z.left[i] <= 0) Z.n++;
  Z.x[i] = x; Z.y[i] = y; Z.vx[i] = vx || 0; Z.vy[i] = vy || 0; Z.r[i] = r; Z.left[i] = Z.life[i] = sec; Z.hz[i] = hz; Z.tick[i] = 0.08;
  Z.dmg[i] = dmg; Z.frz[i] = frz || 0; Z.own[i] = c.id; Z.eq[i] = e.awkI; Z.fx[i] = fx;
  awk.zones++;
}
function awkZonesStep(dt, now){
  const Z = awkZones;
  if (!Z.n) return;
  for (let i = 0; i < AWK_ZONE_MAX; i++){
    if (Z.left[i] <= 0) continue;
    Z.left[i] -= dt; Z.tick[i] -= dt;
    Z.x[i] += Z.vx[i] * dt; Z.y[i] += Z.vy[i] * dt;
    if (Z.tick[i] <= 0){
      Z.tick[i] += 1 / Z.hz[i];
      const c = SHIPS[Z.own[i]], e = EQUIPS[AWK_KEYS[Z.eq[i]]];
      awkBlast(c, e, Z.x[i], Z.y[i], Z.r[i], Z.dmg[i], now, -1);
      if (Z.frz[i] > 0) awkFreeze(Z.x[i], Z.y[i], Z.r[i], Z.frz[i]);
    }
    if (Z.left[i] <= 0) Z.n--;
  }
}

/* ---------- 少しあとの爆発 ---------- */
function awkLaterAdd(c, e, x, y, r, dmg, sec, fx){
  const L = awkLater, i = L.head;
  L.head = (i + 1) % AWK_LATER_MAX;
  if (L.left[i] <= 0) L.n++;
  L.x[i] = x; L.y[i] = y; L.r[i] = r; L.dmg[i] = dmg; L.left[i] = sec; L.own[i] = c.id; L.eq[i] = e.awkI; L.fx[i] = fx;
}
function awkLaterStep(dt, now){
  const L = awkLater;
  if (!L.n) return;
  for (let i = 0; i < AWK_LATER_MAX; i++){
    if (L.left[i] <= 0) continue;
    L.left[i] -= dt;
    if (L.left[i] > 0) continue;
    L.n--;
    const c = SHIPS[L.own[i]], e = EQUIPS[AWK_KEYS[L.eq[i]]];
    if (awkBlast(c, e, L.x[i], L.y[i], L.r[i], L.dmg[i], now, L.fx[i]) && !L.own[i]) hitPunch(L.x[i], L.y[i], 0.12);
    if (!state.fxLow) spawnSparks(L.x[i], L.y[i], awkHitO.contactMat, now, Math.random() * 6.283);
  }
}

// 毎フレーム (game/gun.js の updateGun から。自機とサブ機の分をまとめて)
function updateAwake(dt, now){ awkShotsStep(dt, now); awkZonesStep(dt, now); awkLaterStep(dt, now); }

/* ========== 武器ごとの効果 (それぞれの武器の処理から呼ぶ) ========== */
// 船 c の機体の座標 (前 f, 横 s) → ワールド (out に書く)
const awkOut = { x: 0, y: 0 };
function awkAt(c, f, s){
  const b = c.body, ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  awkOut.x = b.x + ca * f - sa * s; awkOut.y = b.y + sa * f + ca * s;
  return awkOut;
}
// 空の側 (星の外へ向かう向き) の角度
const awkUp = (x, y) => Math.atan2(y, x);

/* ドリル: ツインドリル・トライドリルの当たりの円 (段 2〜)。どれかに触れていたら true */
function awkDrillBits(c, e, n, dmg, now){
  const t = awakeTier(e);
  if (t < 2 || !e.awk[t - 1].bits) return false;   // (導線ドリルの覚醒は電気: game/volt.js)
  const X = awkNow(e, t), B = X.bits, rk = X.bitK || 1, w = c.drill, b = c.body;   // (ツインドリルは覚醒ごとに穂先の円が大きく: bitK)
  let hit = false;
  for (let k = 0; k < B.length; k++){
    const o = awkAt(c, B[k][0], B[k][1]);
    if (cutCircle(o.x, o.y, B[k][2] * rk, n, dmg, now, w, b.x, b.y, e)) hit = true;
  }
  if (hit && n > 0){ awkCount(e, 2); if (t === 3) awkCount(e, 3); }   // (トライドリルは、ツインドリルの 2 本に 1 本足したもの)
  return hit;
}
// ドリル: 衝撃波 (段 1〜)。当てた回数を数え、every 回ごとに削っている所から輪
function awkDrillShock(c, e, n, dmg, now){
  const A = awkOf(e, 1);
  if (!A || !A.every) return;
  const q = c.awk, w = c.drill;
  q[AWK_Q.shock] += n;
  if (q[AWK_Q.shock] < A.every) return;
  q[AWK_Q.shock] = 0;
  awkBlast(c, e, w.contactX, w.contactY, A.r, awkDmg(dmg, A.mul), now, AWK_FX.shock, 360);
  if (!c.id) hitPunch(w.contactX, w.contactY, 0.12);
  sfxAt("bomb/boom", w.contactX, w.contactY, c.id ? 0.18 : 0.3, 1.7);
  awkCount(e, 1);
}

/* 飛び道具の弾が当たった (game/gun.js の shotHit から): 水しぶき・水素爆発 / 砂つぶて */
function awkShotLand(c, e, x, y, a, dmg, hit, now){
  if (!e.awk || !hit) return;
  if (e.key === "gun_water"){
    const A = awkOf(e, 1);
    if (A){
      const show = now - awk.splashAt > 45;   // 見た目は間引く (弾はとても多い)
      if (show) awk.splashAt = now;
      awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, show ? AWK_FX.splash : -1, 300);
      awkCount(e, 1);
    }
    const H = awkOf(e, 3);
    if (H && now >= c.awk[AWK_Q.h2]){
      c.awk[AWK_Q.h2] = now + H.cd * 1000;
      awkBlast(c, e, x, y, H.r, awkDmg(dmg, H.mul), now, AWK_FX.h2, 620);
      if (!c.id) hitPunch(x, y, 0.45);
      sfxAt("bomb/boom", x, y, c.id ? 0.6 : 1, 0.75);
      if (!state.fxLow) for (let s = 0; s < 4; s++) spawnSparks(x, y, awkHitO.contactMat, now, Math.random() * 6.283);
      awkCount(e, 3);
    }
  } else if (e.key === "gun_sand"){
    const A = awkOf(e, 1);
    if (A && Math.random() < 0.5){
      for (let k = 0; k < A.n; k++) awkShotAdd(c, e, x - Math.cos(a) * 4, y - Math.sin(a) * 4, a + Math.PI + (k - (A.n - 1) / 2) * 1.6 + (Math.random() - 0.5) * 0.6,
        A.speed, A.range, A.r, awkDmg(dmg, A.mul), 1, AWK_FX.grit, true, AWK_END.none, 0, 0, AWK_FX.sandhit);
      awkCount(e, 1);
    }
  }
}

/* 飛び道具を撃った (game/gun.js の gunStep から。前にブロックがあるときだけ): 間をあけて出す大技 */
function awkGunFire(c, e, now){
  if (!e.awk) return;
  const q = c.awk, b = c.body, a = b.angle;
  if (e.key === "gun_water"){
    const A = awkOf(e, 2);
    if (A && now >= q[AWK_Q.aqua]){
      q[AWK_Q.aqua] = now + A.cd * 1000;
      const o = gunMuzzle(c, e.muzzles[0]);
      awkShotAdd(c, e, o.x, o.y, a, A.speed, A.range, A.r, awkDmg(weaponDmg(e), A.mul), A.pierce, AWK_FX.aqua, false, AWK_END.blast, A.r * 1.4, awkDmg(weaponDmg(e), A.mul), AWK_FX.splash);
      sfxAt("gun/water", o.x, o.y, c.id ? 0.5 : 0.9, 0.6);
      awkCount(e, 2);
    }
  } else if (e.key === "gun_sand"){
    const A = awkOf(e, 2), B = awkOf(e, 3);
    if (A && now >= q[AWK_Q.storm]){
      q[AWK_Q.storm] = now + A.cd * 1000;
      const o = awkAt(c, A.ahead, 0);
      awkZoneAdd(c, e, o.x, o.y, A.r, A.sec, A.hz, awkDmg(weaponDmg(e), A.mul), AWK_FX.storm, 0, Math.cos(a) * 22, Math.sin(a) * 22);
      sfxAt("gun/sand", o.x, o.y, c.id ? 0.4 : 0.7, 0.55);
      awkCount(e, 2);
    }
    if (B && now >= q[AWK_Q.dune]){
      q[AWK_Q.dune] = now + B.cd * 1000;
      for (let k = 0; k < B.n; k++){ const o = awkAt(c, 26 + k * B.step, 0); awkLaterAdd(c, e, o.x, o.y, B.r, awkDmg(weaponDmg(e), B.mul), 0.05 + k * 0.07, AWK_FX.dune); }
      sfxAt("bomb/boom", b.x, b.y, c.id ? 0.4 : 0.7, 1.3);
      awkCount(e, 3);
    }
  } else if (e.key === "gun_snow"){
    const A = awkOf(e, 3);
    if (A && now >= q[AWK_Q.bliz]){
      q[AWK_Q.bliz] = now + A.cd * 1000;
      const o = awkAt(c, A.ahead, 0);
      awkZoneAdd(c, e, o.x, o.y, A.r, A.sec, A.hz, awkDmg(weaponDmg(e), A.mul), AWK_FX.blizzard, A.freeze, Math.cos(a) * 14, Math.sin(a) * 14);
      sfxAt("snow/burst", o.x, o.y, c.id ? 0.5 : 0.9, 0.7);
      awkCount(e, 3);
    }
  }
}

/* フロストレイ: 光線の先 (x, y) で (game/frost.js の rayFire から。1 つでも当たったときだけ)。(ca, sa) = 光線の向き */
function awkRay(c, e, x, y, ca, sa, dmg, now){
  if (!e.awk) return;
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  if (A){ awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.chill, 320); awkFreeze(x, y, A.r, A.freeze); awkCount(e, 1); }
  if (B){   // 分光: 先から左右へ n 本 (覚醒ごとに増える。2 本なら左右・3 本からはまんなかにも)
    const a0 = Math.atan2(sa, ca);
    for (let j = 0; j < B.n; j++){
      const a = a0 + (B.n > 1 ? j / (B.n - 1) * 2 - 1 : 0) * B.ang, bx = Math.cos(a), by = Math.sin(a);
      let left = B.pierce, last = -1, px = x, py = y;
      for (let d = RAY_STEP; d <= B.len && left > 0; d += RAY_STEP){
        px = x + bx * d; py = y + by * d;
        const gx = w2g(px), gy = w2g(py), i = gy * D + gx;
        if (i === last || !blockAlive(gx, gy)) continue;
        last = i; left--;
        if (c.live()){ const ho = hitOwn; hitOwn = c.id; damageBlock(i, cellDmg(dmg, i), now, e); hitOwn = ho; if (cellAlive(i)) freezeCell(i, e.freezeSec); c.work(); }
      }
      awkArcAdd(1, x, y, px, py, now);
    }
    awkCount(e, 2);
  }
  if (C && now >= c.awk[AWK_Q.nova]){
    c.awk[AWK_Q.nova] = now + C.cd * 1000;
    awkBlast(c, e, x, y, C.r, awkDmg(dmg, C.mul), now, AWK_FX.nova, 700);
    awkFreeze(x, y, C.r, C.freeze);
    if (!c.id) hitPunch(x, y, 0.4);
    sfxAt("gun/ice", x, y, c.id ? 0.6 : 1, 0.55);
    awkCount(e, 3);
  }
}

/* リーフブレード: 切っている間 (game/blade.js の bladeStep から) */
function awkBlade(c, e, dmg, now){
  if (!e.awk) return;
  const q = c.awk, b = c.body, a = b.angle, A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  if (A && now >= q[AWK_Q.leaf]){
    q[AWK_Q.leaf] = now + A.cd * 1000;
    for (let side = -1; side <= 1; side += 2) for (let j = 0; j < A.n; j++){   // (覚醒ごとに 1 つの翼から飛ぶ数が増える)
      const o = awkAt(c, e.at[0], e.at[1] * side);
      awkShotAdd(c, e, o.x, o.y, a + side * 0.12 + (j - (A.n - 1) / 2) * 0.18, A.speed, A.range, A.r, awkDmg(dmg, A.mul), A.pierce, AWK_FX.leaf, false, AWK_END.none, 0, 0, AWK_FX.leaf);
    }
    awkCount(e, 1);
  }
  if (B && now >= q[AWK_Q.whirl]){
    q[AWK_Q.whirl] = now + B.cd * 1000;
    awkBlast(c, e, b.x, b.y, B.r, awkDmg(dmg, B.mul), now, AWK_FX.whirl, 520);
    sfxAt("blade/swing", b.x, b.y, c.id ? 0.5 : 0.9, 0.7);
    awkCount(e, 2);
  }
  if (C && now >= q[AWK_Q.slash]){
    q[AWK_Q.slash] = now + C.cd * 1000;
    const o = awkAt(c, 18, 0);
    awkShotAdd(c, e, o.x, o.y, a, C.speed, C.range, C.r, awkDmg(dmg, C.mul), C.pierce, AWK_FX.slash, false, AWK_END.blast, C.r * 1.4, awkDmg(dmg, C.mul), AWK_FX.whirl);
    sfxAt("blade/slice", o.x, o.y, c.id ? 0.5 : 1, 0.6);
    awkCount(e, 3);
  }
}

/* コーラルブーメラン (game/throw.js の rangStep から) */
// 飛んでいる間: 真珠を落とす (段 1〜。小さなブーメランは落とさない)
function awkRangFly(i, c, e, dt, now){
  const A = awkOf(e, 1), T = rang;
  if (!A || T.mini[i]) return;
  T.pt[i] -= dt;
  if (T.pt[i] > 0) return;
  T.pt[i] = A.cd;
  awkShotAdd(c, e, T.x[i], T.y[i], awkUp(T.x[i], T.y[i]) + (Math.random() - 0.5) * 1.6, 40, 400, 3, awkDmg(T.dmg[i], A.mul), 1, AWK_FX.pearl, true, AWK_END.blast, A.r, awkDmg(T.dmg[i], A.mul), AWK_FX.splash);
  awkCount(e, 1);
}
// いちばん遠い所 (行き → 帰り): 分裂・渦潮
function awkRangApex(i, c, e, now){
  const T = rang;
  if (T.mini[i]) return;
  const B = awkOf(e, 2), C = awkOf(e, 3);
  if (B){   // (覚醒ごとに分かれる数が増える: 扇に広げる)
    for (let q = 0; q < B.n; q++){
      const j = T.head, u = B.n > 1 ? q / (B.n - 1) * 2 - 1 : 0, side = u < 0 || (u === 0 && q % 2) ? -1 : 1;
      T.head = (j + 1) % RANG_MAX;
      if (!T.st[j]) T.n++;
      T.x[j] = T.x[i]; T.y[j] = T.y[i]; T.a[j] = T.a[i] + u * B.ang; T.side[j] = side; T.t[j] = 0;
      T.reach[j] = T.reach[i] * 0.5; T.r[j] = T.r[i] * B.k; T.k[j] = T.k[i] * B.k; T.dmg[j] = T.dmg[i]; T.own[j] = T.own[i];
      T.tick[j] = 0.04; T.spin[j] = T.spin[i]; T.st[j] = 1; T.mini[j] = 1; T.pt[j] = 0;
    }
    awkCount(e, 2);
  }
  if (C){
    awkZoneAdd(c, e, T.x[i], T.y[i], C.r, C.sec, C.hz, awkDmg(T.dmg[i], C.mul), AWK_FX.pool, 0, 0, 0);
    sfxAt("gun/water", T.x[i], T.y[i], c.id ? 0.4 : 0.7, 0.5);
    awkCount(e, 3);
  }
}

/* スノーボール: 雪玉が砕けた (game/throw.js の snowBurst から。小さな雪玉 (雪崩) からは出ない) */
function awkSnowBurst(i, c, e, now){
  const S = snowB;
  if (S.kid[i]) return;
  const A = awkOf(e, 1), B = awkOf(e, 2), x = S.x[i], y = S.y[i], up = awkUp(x, y);
  if (A){
    for (let k = 0; k < A.n; k++){
      const a = up + (k / (A.n - 1) - 0.5) * 2.4 + (Math.random() - 0.5) * 0.3;
      awkShotAdd(c, e, x + Math.cos(a) * 4, y + Math.sin(a) * 4, a, 170 + Math.random() * 60, 200, 3, awkDmg(S.dmg[i], A.mul), 1, AWK_FX.icicle, true, AWK_END.ice, A.r, awkDmg(S.dmg[i], A.mul), AWK_FX.chill);
    }
    awkCount(e, 1);
  }
  if (B){
    for (let k = 0; k < B.n; k++){
      const j = S.head, dir = k % 2 ? 1 : -1, l = Math.hypot(x, y) || 1, tx = -y / l * dir, ty = x / l * dir;
      S.head = (j + 1) % SNOWB_MAX;
      if (!S.st[j]) S.n++;
      S.x[j] = x + x / l * 4; S.y[j] = y + y / l * 4; S.vx[j] = tx * 120 + x / l * 60; S.vy[j] = ty * 120 + y / l * 60; S.dir[j] = dir;
      S.r[j] = e.startR; S.max[j] = Math.max(e.startR, S.max[i] * B.k); S.left[j] = B.roll; S.tick[j] = 0.05; S.rot[j] = 0;
      S.dmg[j] = S.dmg[i]; S.own[j] = S.own[i]; S.st[j] = 1; S.kid[j] = 1;
    }
    awkCount(e, 2);
  }
}

/* クラウドボット: 雷を落とした (game/bot.js の updateOneBot から)。連鎖雷 = となりのブロックへ飛び移る (段 1〜) */
/* 覚醒ごとに飛び移る回数が増える (n 回まで。前に当てたブロックへは戻らない: awkZapSeen) */
const awkZapSeen = new Int32Array(8);
function awkZap(b, c, e, i, x, y, dmg, now){
  const A = awkOf(e, 1);
  if (!A) return;
  const R = Math.ceil(A.reach / BS), hits = Math.min(A.n, awkZapSeen.length - 1), d1 = awkDmg(dmg, A.mul);
  let from = i, fx = x, fy = y, got = 0;
  awkZapSeen[0] = i;
  for (let h = 0; h < hits; h++){
    const gx0 = from % D, gy0 = (from / D) | 0;
    let best = -1, bd = A.reach * A.reach;
    for (let gy = gy0 - R; gy <= gy0 + R; gy++) for (let gx = gx0 - R; gx <= gx0 + R; gx++){
      if ((gx === gx0 && gy === gy0) || !blockAlive(gx, gy)) continue;
      const j = gy * D + gx;
      if (cellAr(j) >= dmg) continue;
      let seen = false;
      for (let q = 0; q <= h; q++) if (awkZapSeen[q] === j){ seen = true; break; }
      if (seen) continue;
      const dx = g2w(gx) + BS / 2 - fx, dy = g2w(gy) + BS / 2 - fy, d = dx * dx + dy * dy;
      if (d < bd){ bd = d; best = j; }
    }
    if (best < 0) break;
    const tx = cellCX(best), ty = cellCY(best);
    damageBlock(best, cellDmg(d1, best), now, e);
    awkArcAdd(0, fx, fy, tx, ty, now);
    awkZapSeen[h + 1] = best; from = best; fx = tx; fy = ty; got++;
  }
  if (got) awkCount(e, 1);
}
// クラウドボットの大技 (game/bot.js の updateOneBot から。耐久が残っている間): にわか雨・雷神の太鼓
function awkBotStep(b, c, e, o, now){
  if (!e.awk) return;
  const B = awkOf(e, 2), C = awkOf(e, 3), dmg = weaponDmg(e);
  if (B && b.target >= 0 && now >= b.aw[0]){
    b.aw[0] = now + B.cd * 1000;
    awkZoneAdd(c, e, cellCX(b.target), cellCY(b.target), B.r, B.sec, B.hz, awkDmg(dmg, B.mul), AWK_FX.rain, 0, 0, 0);
    awkCount(e, 2);
  }
  if (C && now >= b.aw[1]){
    let got = 0;
    for (let k = 0; k < C.n; k++){
      const a = k / C.n * 6.283 + b.k * 0.5 + now * 0.0004, px = o.x + Math.cos(a) * C.ring, py = o.y + Math.sin(a) * C.ring;
      if (crystalTouch(px, py, C.r) || !cutCircle(px, py, C.r, 0, 0, now, awkHitO, px, py, e)) continue;   // 触れるブロックがある所だけ (大水晶は狙わない: 共鳴をボットが勝手に使わないように)
      thunderBolt(px, py, now);
      awkBlast(c, e, px, py, C.r, awkDmg(dmg, C.mul), now, -1);
      got++;
    }
    b.aw[1] = now + (got ? C.cd : 0.6) * 1000;
    if (got){
      awkFxAdd(AWK_FX.drum, o.x, o.y, C.ring, now, 560, e);
      sfxAt("bot/thunder", o.x, o.y, c.id ? 0.5 : 1, 0.8);
      if (!c.id) hitPunch(o.x, o.y, 0.3);
      awkCount(e, 3);
    }
  }
}
/* フラワーボット (game/bot.js の flowerStep から): 花吹雪 = ときどき吸い込む範囲が一気に広がる (b.aw[2] = 残りの秒)
   吸い込む範囲・持ち主の吸引範囲は game/drops.js の dropColSet が awkSuck / awkMag で読む */
function awkFlower(b, c, e, dt, now){
  if (!e.awk) return;
  b.aw[2] = Math.max(0, b.aw[2] - dt);
  const B = awkOf(e, 2);
  if (B && now >= b.aw[0]){
    b.aw[0] = now + B.cd * 1000; b.aw[2] = B.sec + AWK_PETAL_FADE;
    awkFxAdd(AWK_FX.petal, b.x, b.y, grabSuck(e) * B.suck, now, 520, e);
    awkCount(e, 2);
  }
  if (awkOf(e, 1)) awk.fired[e.awkI * 3]++;
  if (awkOf(e, 3)) awk.fired[e.awkI * 3 + 2]++;
}
// フラワーボット b の吸い込む範囲の倍率 / 持ち主の船の吸引範囲の倍率
// (花吹雪の吸い込む範囲は、終わりの AWK_PETAL_FADE 秒でゆっくり戻す: 急に縮めると、吸い寄せている途中の素材が落ちるため)
const AWK_PETAL_FADE = 0.8;
const awkSuck = (e, b) => { const A = awkOf(e, 1), B = awkOf(e, 2); return (A ? A.suck : 1) * (B && b.aw[2] > 0 ? 1 + (B.suck - 1) * Math.min(1, b.aw[2] / AWK_PETAL_FADE) : 1); };
const awkMag = e => { const C = awkOf(e, 3); return C ? C.mag : 1; };

/* ワームボット (game/worm.js の wormStep から): 酸の唾・地響き。q = このフレームにかみつく回数。竜の顎は awkWormBite */
function awkWorm(b, c, e, live, now){
  if (!e.awk || !live) return;
  const A = awkOf(e, 1), B = awkOf(e, 2), dmg = weaponDmg(e), x = b.wx[0], y = b.wy[0];
  if (A && b.target >= 0 && now >= b.aw[0]){
    b.aw[0] = now + A.cd * 1000;
    for (let j = 0; j < A.n; j++)   // (覚醒ごとに一度に吐く数が増える)
      awkShotAdd(c, e, x, y, b.wa + (j - (A.n - 1) / 2) * 0.32, A.speed, A.range, A.r, awkDmg(dmg, A.mul), 1, AWK_FX.acid, false, AWK_END.blast, A.burst, awkDmg(dmg, A.mul), AWK_FX.acidhit);
    awkCount(e, 1);
  }
  if (B && b.dig > 0.5 && now >= b.aw[1]){
    b.aw[1] = now + B.cd * 1000;
    awkBlast(c, e, x, y, B.r, awkDmg(dmg, B.mul), now, AWK_FX.quake, 480);
    if (!c.id) sfxAt("bomb/boom", x, y, 0.35, 0.6);
    awkCount(e, 2);
  }
}
function awkWormBite(b, c, e, q, now){
  const C = awkOf(e, 3);
  if (!C || q <= 0) return;
  const ho = hitOwn;
  hitOwn = c.id;
  if (cutCircle(b.wx[0], b.wy[0], C.r, q, awkDmg(weaponDmg(e), C.mul), now, awkHitO, b.wx[0], b.wy[0], e)) awkCount(e, 3);
  hitOwn = ho;
}

/* ボム (game/bomb.js の bombBoom から)。i = 爆発したボム。hit = ブロックに当たったか */
function awkBoom(i, c, e, x, y, now){
  const t = bomb.tier[i];
  if (!t || !e.awk) return;
  const dmg = bomb.dmg[i], rad = bomb.rad[i], seed = bomb.seed[i], up = awkUp(x, y), l = Math.hypot(x, y) || 1;
  if (e.key === "bomb_soil"){
    const A = awkNow(e, 1), B = awkNow(e, 2), C = awkNow(e, 3);
    for (let k = 0; k < A.n; k++){
      const a = up + (k / (A.n - 1) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.3;
      awkShotAdd(c, e, x + Math.cos(a) * 4, y + Math.sin(a) * 4, a, 150 + Math.random() * 60, 220, 3, awkDmg(dmg, A.mul), 1, AWK_FX.rock, true, AWK_END.blast, A.r, awkDmg(dmg, A.mul), AWK_FX.shock);
    }
    awkCount(e, 1);
    if (t >= 2){   // 余震 (覚醒ごとに回数が増える: 少しずつ大きく、間をあけて)
      for (let k = 0; k < B.n; k++) awkLaterAdd(c, e, x, y, rad * B.rk * (1 + 0.15 * k), awkDmg(dmg, B.mul), B.delay * (1 + 0.9 * k), AWK_FX.quake);
      awkCount(e, 2);
    }
    if (t >= 3){
      for (let k = 1; k <= C.n; k++) awkLaterAdd(c, e, x - x / l * C.step * k, y - y / l * C.step * k, C.r, awkDmg(dmg, C.mul), 0.08 + 0.07 * k, AWK_FX.crack);
      awkCount(e, 3);
    }
  } else if (e.poison){
    const A = awkNow(e, 1), B = awkNow(e, 2), C = awkNow(e, 3), poi = bomb.poi[i], tx = -y / l, ty = x / l;
    if (!poi) return;
    for (let k = 0; k < A.n; k++){   // (覚醒ごとに増える。3 つ目からは 1 つ外側に)
      const s = (k % 2 ? 1 : -1) * (0.9 + (k >> 1) * 0.8);
      sporeAdd(x + tx * rad * s, y + ty * rad * s, rad * A.rk, poi, bomb.own[i], e, t >= 2 ? -x / l * B.v : 0, t >= 2 ? -y / l * B.v : 0);
    }
    awkCount(e, 1);
    if (t >= 2) awkCount(e, 2);
    if (t >= 3){
      for (let k = 0; k < C.n; k++){
        const a = up + (k / (C.n - 1) - 0.5) * 2.6 + (Math.random() - 0.5) * 0.3;
        awkShotAdd(c, e, x + Math.cos(a) * 4, y + Math.sin(a) * 4, a, 130 + Math.random() * 60, 260, 3, 1, 1, AWK_FX.pod, true, AWK_END.spore, rad * C.rk, poi, -1);
      }
      awkCount(e, 3);
    }
  } else if (e.seeds){
    const A = awkNow(e, 1), B = awkNow(e, 2);
    if (!seed){ awkZoneAdd(c, e, x, y, rad * A.rk, A.sec, A.hz, awkDmg(dmg, A.mul), AWK_FX.juice, 0, 0, 0); awkCount(e, 1); }
    if (seed === 1 && t >= 2){ bombSeeds(x, y, bomb.own[i], bomb.typ[i], Math.max(1, Math.round(dmg * B.pct / e.seedPct)), B.n, 2, t); awkCount(e, 2); }
    if (bomb.gold[i]){
      awkFxAdd(AWK_FX.gold, x, y, rad, now, 640, e);
      if (!c.id) hitPunch(x, y, 0.4);
      sfxAt("bomb/boom", x, y, c.id ? 0.6 : 1, 0.85);
      awkCount(e, 3);
    }
  }
}
// フルーツボムの黄金の実: every 個に 1 つ (投げた船ごとに数える)。黄金なら true
function awkGold(c, e){
  const C = awkOf(e, 3);
  if (!C || !e.seeds) return false;
  if (++c.awk[AWK_Q.gold] < C.every) return false;
  c.awk[AWK_Q.gold] = 0;
  return true;
}
