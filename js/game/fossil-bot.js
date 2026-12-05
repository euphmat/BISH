"use strict";
/* =========================================================
   game/fossil-bot.js - 化石ボットの動き (よみがえった古代の相棒。ボットごとにユニークな機能: ユーザーの指示)

   game/bot.js の updateOneBot が、fossil のある装備をここへ回す (fossilBotStep)。どれもボットなので耐久は使わない。
   性能は data/fossil.js の fosPow (段の表 pow × 太古の目覚め)。絵は render/art.js の EQUIP_ART (svg/fossil.js)
     三葉虫 (trilo)      ソナー: every 秒ごとに音の輪を出し、まわり pow ブロックのめずらしい素材 (鉱石・化石・水晶・星核) に印を付ける
                         (keep 秒。画面の印は drawSonar・ミニマップは sonarMinimap)。地中の鉱石の場所がわかる
     アンモナイト (ammo) 水を飲む: 持ち主のまわりの水のブロックへ泳いで行き、1 秒に pow 個飲みほす (水の素材になって飛び散る)。
                         水の洞窟を抜ける・水鉄砲とフラワーボットの強化に使う水が集まる
     翼竜 (ptera)        運び屋: 持ち主の積み荷が take 割を超えると、pow 個をつかんでいちばん近い港 (宇宙基地か増設基地: game/outpost.js) へ運び、戻ってくる。
                         つかんだ素材は着いたときに積み荷から下ろす (飛んでいる間にセーブしても、なくならない)。自機の分は経験値も入る
     ティラノ (rex)      大あご: 持ち主のまわり range のうち、めずらしい素材を先に狙って突進し、半径 biteR を 1 秒に hz 回かみ砕く。
                         **装甲を無視する** (地圧は無視できない: data/planet.js の cellDmg)
   **進化** (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も。Lv10・20・30): 進化ごとに data/equipment.js の awake の性能が上がり、
   段ごとのユニークな追加効果 (AWK。前の段の効果は残る) が付く。威力は fosFx (進化の追加効果の威力の表 × 太古の目覚め)。リングは game/awake.js のものを使う
     三葉虫       共鳴音波 (ソナーの輪が印のブロックを揺さぶる。装甲を無視) / 弱点看破 (印のブロックは装甲が消える: WEAK。どの船の武器でも) /
                  カンブリア爆発 (小さな三葉虫の群れが印のブロックへ泳いで、貫いてはじける)
     アンモナイト 泡ぶく (飲むたびに泡が空の側へのぼってはじける) / 一気飲み (まわりの水をまとめて飲みほす) / 殻の砲弾 (持ち主の前へ殻を撃ち出し、貫いて大きくはじける)
     翼竜         つかみ取り (持ち主のまわりのブロックへ急降下してつかみ取る) / 追い風 (持ち主の船が速くなる: shipWind) / 翼竜の群れ (仲間 2 羽と運ぶ = 1 回で 3 倍)
     ティラノ     狩りの昂り (かみ砕くたびに速くかむ) / 地鳴りの足音 (突進の足音でまわりが割れる) / 暴君の咆哮 (前へ扇に広がる咆哮で次々に砕く)
   どれもボットなので耐久は使わず、大水晶は狙わない (共鳴を勝手に使わない: fosAwayCrystal)
   ========================================================= */

const FOS_ORBIT = 40;          // 用の無いときに持ち主のまわりを回る半径
const SONAR_MAX = 240;         // 三葉虫のソナーの印の数 (リング。超えたら古いものから上書き)
const SONAR_PING_MAX = 6;      // 広がる音の輪の数 (リング)
const SONAR_PING_MS = 900;     // 音の輪が広がりきるまで
const AMMO_SEEK_SEC = 0.3;     // アンモナイトが水を探す間かく
const REX_SEEK_SEC = 0.35;     // ティラノが獲物を探す間かく
const PTERA_NEAR = 70;         // 翼竜が港・持ち主に着いたとみなす距離
// めずらしい素材 (三葉虫が印を付け、ティラノが先に狙う): 鉱石・化石・水晶・星核
const FOS_WANT = new Uint8Array(MATS.length);
for (const k of ["coal", "copper", "iron", "fossil", "crystal", "core", "blackiron", "magistone", "relic", "mistcrystal", "mistcore"]) FOS_WANT[MAT_ID[k]] = 1;   // (ネオンの星の鉱石も)

const sonar = {
  i: new Int32Array(SONAR_MAX).fill(-1), t: new Float64Array(SONAR_MAX), head: 0,
  on: new Uint8Array(NCELL),                 // 印が付いているセル (同じセルに 2 つ付けない)
  px: new Float32Array(SONAR_PING_MAX), py: new Float32Array(SONAR_PING_MAX), pr: new Float32Array(SONAR_PING_MAX), pt: new Float64Array(SONAR_PING_MAX).fill(-1e9), ph: 0,
  n: 0, sweepAt: 0,                          // 生きている印の数・次に消えた印を外す時刻
  pings: 0, marks: 0,                        // 出した音の輪・付けた印 (点検用)
};
const fosBot = { drank: 0, bites: 0, trips: 0, carried: 0, snatched: 0, stomps: 0, roars: 0 };   // 点検用 (飲んだ水・かんだ回数・運んだ回数と数・つかみ取り・足音・咆哮)
const SONAR_SWEEP_MS = 1000;   // 消えた印 (と弱点看破) を外す間かく (描いていない間も: updateBot から)
// 大水晶から十分はなれているか (進化の追加効果は大水晶に当てない: 共鳴をボットが勝手に使わない)
const fosAwayCrystal = (x, y, reach) => !crystalAlive() || Math.hypot(x - CRYSTAL_X, y - CRYSTAL_Y) > reach + CRYSTAL_RX + 40;
const FOS_PICK = new Int32Array(16);   // カンブリア爆発で狙う印 (群れの中で同じ印を狙わない。使い回す)
const REX_POP = { kind: "bot", pierce: true };   // かみつき: 数字の色と、装甲を無視する印 (game/drill.js の cutCircle)
const fosCut = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };

function fossilBotStep(b, c, e, o, live, dp, dt, now){
  if (e.fossil !== "ptera" || !b.fos){   // (運んでいる翼竜は持ち主から遠く離れてよい)
    if (dp > BOT_WARP){ botPlace(b, o); b.fos = 0; }
  } else if (b.fos && !c.active()){ b.fos = 0; botPlace(b, o); }
  switch (e.fossil){
    case "trilo": triloStep(b, c, e, o, dt, now); break;
    case "ammo": ammoStep(b, c, e, o, live, dt, now); break;
    case "ptera": pteraStep(b, c, e, o, dt, now); break;
    case "rex": rexStep(b, c, e, o, live, dt, now); break;
  }
}

// (gx, gy) へ向かう (離れるほど速い。max = 速さの上限)。慣性は少し
function fosSteer(b, gx, gy, max, dt){
  let wx = (gx - b.x) * 4, wy = (gy - b.y) * 4;
  const wl = Math.hypot(wx, wy);
  if (wl > max){ wx *= max / wl; wy *= max / wl; }
  const k = Math.min(1, dt * 6);
  b.vx += (wx - b.vx) * k; b.vy += (wy - b.vy) * k;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (Math.abs(b.vx) > 20) b.face = b.vx > 0 ? 1 : -1;
}
// 持ち主のまわりを回る (ボットごとにずれる)
function fosOrbit(b, o, e, dt){
  b.orbit = (b.orbit + dt * 0.9) % (Math.PI * 2);
  const gx = o.x + Math.cos(b.orbit) * FOS_ORBIT, gy = o.y + Math.sin(b.orbit) * FOS_ORBIT * 0.7 - 12;
  fosSteer(b, gx, gy, e.speed + Math.max(0, Math.hypot(b.x - o.x, b.y - o.y) - FOS_ORBIT * 2) * 6, dt);
}

/* ---------- 三葉虫: ソナー ---------- */
function triloStep(b, c, e, o, dt, now){
  fosOrbit(b, o, e, dt);
  if (Math.hypot(b.vx, b.vy) > 12) b.wa += wrapAng(Math.atan2(b.vy, b.vx) - b.wa) * Math.min(1, dt * 6);   // 進む向きに体を向ける (描画用)
  b.spin += dt * (2 + Math.hypot(b.vx, b.vy) * 0.03);   // 足の動き (描画用)
  b.hitT -= dt;
  if (!c.active()) return;
  if (b.hitT <= 0){
    b.hitT = 60 / weaponStat(e, "ping");   // (進化で 1 分に鳴らす回数が増える)
    sonarPing(b, c, e, now);
  }
  if (c.live()) triloSwarm(b, c, e, now);
}
// ソナーの音の輪: まわり pow ブロックのめずらしい素材に印。進化 1 = 共鳴音波 (揺さぶる)・進化 2 = 弱点看破 (装甲が消える)
function sonarPing(b, c, e, now){
  const S = sonar, h = S.ph, x = b.x, y = b.y, R = fosPow(e) * BS;
  S.px[h] = x; S.py[h] = y; S.pr[h] = R; S.pt[h] = now; S.ph = (h + 1) % SONAR_PING_MAX; S.pings++;
  const A = awkOf(e, 1), W = awkOf(e, 2), shake = A && c.live() && fosAwayCrystal(x, y, R) ? awkDmg(fosFx(e), A.mul) : 0;
  const r = Math.ceil(R / BS), cgx = w2g(x), cgy = w2g(y), r2 = (R / BS) * (R / BS), ho = hitOwn;
  let found = 0, shook = 0, weak = 0;
  hitOwn = c.id;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if ((gx - cgx) * (gx - cgx) + (gy - cgy) * (gy - cgy) > r2 || !blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (!FOS_WANT[ORIG[i]]) continue;
      if (!S.on[i]){
        const k = S.head, old = S.i[k];
        if (old >= 0){ S.on[old] = 0; WEAK[old] = 0; } else S.n++;
        S.i[k] = i; S.t[k] = now; S.on[i] = 1; S.head = (k + 1) % SONAR_MAX; S.marks++;
        found++;
      }
      if (W && !WEAK[i]){ WEAK[i] = 1; weak++; }
      if (shake && shook < A.max){
        const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
        damageBlock(i, cellDmg(shake, i, true), now, e);   // (装甲を無視する。地圧は無視できない)
        awkFxAdd(AWK_FX.sonic, cx, cy, BS * 0.9, now, 420);
        shook++;
      }
    }
  }
  hitOwn = ho;
  if (shook) awkCount(e, 1);
  if (weak) awkCount(e, 2);
  sfxAt("fossil/sonar", x, y, found ? 0.7 : 0.45);
}
// 印がまだ生きているか (keep 秒の間・ブロックが残っている間)。消えた印はここで外す (弱点看破も)
function sonarAlive(k, now, keep){
  const i = sonar.i[k];
  if (i < 0) return false;
  if (now - sonar.t[k] > keep * 1000 || !cellAlive(i)){ sonar.on[i] = 0; WEAK[i] = 0; sonar.i[k] = -1; sonar.n--; return false; }
  return true;
}
const sonarKeep = () => EQUIPS.bot_trilo.keep;
// 印と音の輪を全部消す (弱点看破も。点検で時刻を巻き戻したとき)
function sonarClear(){
  const S = sonar;
  for (let k = 0; k < SONAR_MAX; k++){ const i = S.i[k]; if (i >= 0){ S.on[i] = 0; WEAK[i] = 0; S.i[k] = -1; } }
  S.n = 0; S.pt.fill(-1e9);
}
// 消えた印をまとめて外す (1 秒に 1 回。描いていない間も弱点看破が残らないように。game/bot.js の updateBot から)
function sonarSweep(now){
  if (sonar.n <= 0 || now < sonar.sweepAt) return;
  sonar.sweepAt = now + SONAR_SWEEP_MS;
  const keep = sonarKeep();
  for (let k = 0; k < SONAR_MAX; k++) if (sonar.i[k] >= 0) sonarAlive(k, now, keep);
}
// 進化 3 カンブリア爆発: cd 秒ごとに、小さな三葉虫の群れが印のブロック (近い順に n 個) へ泳いでいく (貫いて、最後にはじける)
function triloSwarm(b, c, e, now){
  const C = awkOf(e, 3);
  if (!C || now < b.aw[0]) return;
  b.aw[0] = now + 500;   // (印が無ければ 0.5 秒後にまた見る)
  if (sonar.n <= 0 || !fosAwayCrystal(b.x, b.y, C.range)) return;
  const S = sonar, keep = sonarKeep(), dmg = awkDmg(fosFx(e), C.mul), n = Math.min(C.n, FOS_PICK.length);
  let sent = 0;
  for (; sent < n; sent++){
    let best = -1, bd = C.range * C.range;
    for (let k = 0; k < SONAR_MAX; k++){
      if (S.i[k] < 0 || !sonarAlive(k, now, keep)) continue;
      let dup = false;
      for (let q = 0; q < sent; q++) if (FOS_PICK[q] === k){ dup = true; break; }
      if (dup) continue;
      const dx = cellCX(S.i[k]) - b.x, dy = cellCY(S.i[k]) - b.y, d = dx * dx + dy * dy;
      if (d < bd){ bd = d; best = k; }
    }
    if (best < 0) break;
    FOS_PICK[sent] = best;
    const i = S.i[best], a = Math.atan2(cellCY(i) - b.y, cellCX(i) - b.x);
    awkShotAdd(c, e, b.x, b.y, a, C.speed * (0.9 + 0.03 * sent), Math.sqrt(bd) + BS * 2, C.r, dmg, C.pierce, AWK_FX.trilo, false, AWK_END.blast, C.endR, dmg, AWK_FX.sonic);
  }
  if (!sent) return;
  b.aw[0] = now + C.cd * 1000;
  awkCount(e, 3);
  sfxAt("fossil/sonar", b.x, b.y, 0.6, 1.6);
}

/* ---------- アンモナイト: 水を飲む ---------- */
function ammoFind(b, o, range){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range, W = LIQ;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (ORIG[i] !== W) continue;
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
      if ((cx - o.x) * (cx - o.x) + (cy - o.y) * (cy - o.y) > r2) continue;
      const d = (cx - b.x) * (cx - b.x) + (cy - b.y) * (cy - b.y) + (LIGHT[i] === 1 ? 0 : 900);   // (空気に面した水から)
      if (d < bd && !botTaken(b, i)){ bd = d; best = i; }
    }
  }
  return best;
}
function ammoStep(b, c, e, o, live, dt, now){
  b.spin = (b.spin + dt * (1.5 + b.pull * 8)) % (Math.PI * 2);
  const W = LIQ;
  if (b.target >= 0 && (!cellAlive(b.target) || ORIG[b.target] !== W || !live)) b.target = -1;   // (持ち主の耐久が尽きたら飲まない)
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){ b.seekT = AMMO_SEEK_SEC; b.target = ammoFind(b, o, weaponStat(e, "range")); }   // (進化で泳ぐ範囲が広がる)
  if (live) ammoShell(b, c, e, o, now);
  if (b.target < 0){ b.pull = Math.max(0, b.pull - dt * 3); fosOrbit(b, o, e, dt); return; }
  const i = b.target, cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, l = Math.hypot(cx, cy) || 1;
  fosSteer(b, cx + cx / l * 16, cy + cy / l * 16, e.speed, dt);   // 水のすぐ外側 (惑星の外の向き) に浮かぶ
  const near = Math.hypot(b.x - cx, b.y - cy) < 34;
  b.pull += ((near ? 1 : 0) - b.pull) * Math.min(1, dt * 5);
  if (!near) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 1 / fosPow(e);
  b.zapAt = now; b.bolt[0] = cx; b.bolt[1] = cy;   // 飲みこむ渦の演出 (render/art.js)
  breakBlock(i, now);   // 水のブロックがなくなり、水の素材が飛び散る (game/drill.js)
  b.target = -1; b.seekT = 0;
  fosBot.drank++;
  ammoBubbles(c, e, cx, cy);
  ammoGulp(b, c, e, cx, cy, now);
}
// 進化 1 泡ぶく: 飲んだ所から泡が空の側へのぼり、ブロックに当たるとはじける
function ammoBubbles(c, e, x, y){
  const A = awkOf(e, 1);
  if (!A || !fosAwayCrystal(x, y, A.range)) return;
  const up = awkUp(x, y), dmg = awkDmg(fosFx(e), A.mul);
  for (let k = 0; k < A.n; k++)
    awkShotAdd(c, e, x, y, up + (k - (A.n - 1) / 2) * 0.45, A.speed * (0.85 + 0.15 * k), A.range, A.r, dmg, 1, AWK_FX.bubble, false, AWK_END.blast, A.endR, dmg, AWK_FX.pop);
  awkCount(e, 1);
}
// 進化 2 一気飲み: cd 秒ごとに、飲んだ所のまわり r ブロックの水をまとめて飲みほす (max 個まで)
function ammoGulp(b, c, e, x, y, now){
  const B = awkOf(e, 2);
  if (!B || now < b.aw[0]) return;
  b.aw[0] = now + B.cd * 1000;
  const W = LIQ, cgx = w2g(x), cgy = w2g(y), r = B.r, r2 = r * r;
  let n = 0;
  for (let gy = cgy - r; gy <= cgy + r && n < B.max; gy++){
    for (let gx = cgx - r; gx <= cgx + r && n < B.max; gx++){
      if ((gx - cgx) * (gx - cgx) + (gy - cgy) * (gy - cgy) > r2 || !blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (ORIG[i] !== W) continue;
      breakBlock(i, now); n++;
    }
  }
  if (!n) return;
  fosBot.drank += n;
  awkFxAdd(AWK_FX.gulp, x, y, (r + 0.5) * BS, now, 620);
  sfxAt("gun/water", x, y, 0.6, 0.6);
  awkCount(e, 2);
}
// 進化 3 殻の砲弾: cd 秒ごとに、持ち主の前にブロックがあれば、回る殻を撃ち出す (貫いて、最後に大きくはじける)
function ammoShell(b, c, e, o, now){
  const C = awkOf(e, 3);
  if (!C || now < b.aw[1] || c.docked()) return;
  b.aw[1] = now + 400;   // (前に何も無ければ 0.4 秒後にまた見る)
  const ca = Math.cos(o.angle), sa = Math.sin(o.angle);
  let hit = false;
  for (let d = 40; d <= C.range * 0.6 && !hit; d += 40) hit = blockAlive(w2g(o.x + ca * d), w2g(o.y + sa * d));
  if (!hit || !fosAwayCrystal(o.x, o.y, C.range)) return;
  b.aw[1] = now + C.cd * 1000;
  const dmg = awkDmg(fosFx(e), C.mul);
  awkShotAdd(c, e, b.x, b.y, Math.atan2(o.y + sa * 60 - b.y, o.x + ca * 60 - b.x), C.speed, C.range, C.r, dmg, C.pierce, AWK_FX.shell, false, AWK_END.blast, C.endR, dmg, AWK_FX.pop);
  sfxAt("bomb/boom", b.x, b.y, 0.35, 1.5);
  awkCount(e, 3);
}

/* ---------- 翼竜: 運び屋 ---------- */
// 船 c の積み荷 (自機 = state.cargo / サブ機 = state.subs[k].cargo) と、その数・上限
const shipCargoObj = c => c.id ? subs[c.id - 1].S.cargo : state.cargo;
const shipCargoN = c => c.id ? subs[c.id - 1].n : cargo.n;
const shipCargoCap = c => c.id ? subCap() : cargoCap();
function pteraStep(b, c, e, o, dt, now){
  b.spin += dt * (b.fos ? 9 : 4.5);   // 羽ばたき (描画用)
  const sp = weaponStat(e, "speed");  // (進化で速く飛ぶ)
  if (awkOf(e, 2)) pteraWind(b, c, e, o, now);
  if (b.fos === 3){ pteraSnatch(b, c, e, sp, dt, now); return; }   // つかみ取り (進化 1)
  if (b.fos === 1){   // 港へ運ぶ
    const px = b.fosTo ? OUT_X[b.fosTo - 1] : BASE_X, py = b.fosTo ? OUT_Y[b.fosTo - 1] : BASE_Y;
    fosSteer(b, px, py, sp, dt);
    if (Math.hypot(b.x - px, b.y - py) < PTERA_NEAR) pteraDeliver(b, c, now);
    return;
  }
  if (b.fos === 2){   // 持ち主のところへ戻る
    fosSteer(b, o.x, o.y - 20, sp, dt);
    if (Math.hypot(b.x - o.x, b.y - o.y) < PTERA_NEAR){ b.fos = 0; b.fosN = 0; }
    return;
  }
  fosOrbit(b, o, e, dt);
  pteraDive(b, c, e, o, now);
  if (b.fos) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 0.5;
  // 持ち主が港の外にいて、積み荷が take 割を超えたら、つかんで運ぶ
  const n = shipCargoN(c), docked = c.id ? subs[c.id - 1].docked : base.docked;
  if (!c.active() || docked || n < Math.max(1, shipCargoCap(c) * e.take)) return;
  const P = nearestPort(b.x, b.y);
  if (P.port && outCap(P.port - 1) - siloCount(P.port - 1) <= 0){ b.fosTo = 0; } else b.fosTo = P.port;   // 格納庫が満杯なら宇宙基地へ
  const C = awkOf(e, 3);   // 進化 3 翼竜の群れ: 仲間といっしょに運ぶ (1 回で運ぶ数 × (1 + 仲間の数))
  b.fosN = Math.min(n, Math.round(fosPow(e) * (C ? 1 + C.n : 1)));
  if (C) awkCount(e, 3);
  // いちばん多い素材の絵をつかむ
  const H = shipCargoObj(c);
  let top = "", tn = 0;
  for (const m in H) if (H[m] > tn){ tn = H[m]; top = m; }
  b.fosM = top ? MAT_ID[top] : 0;
  b.fos = 1; b.zapAt = now;
  sfxAt("fossil/flap", b.x, b.y, 0.8);
}
// 進化 1 つかみ取り: cd 秒ごとに、持ち主のまわりの空気に面したブロック (残りの HP がいちばん少ないもの) へ急降下する (b.fos = 3)
function pteraDive(b, c, e, o, now){
  const A = awkOf(e, 1);
  if (!A || now < b.aw[0] || !c.live() || c.docked()) return;
  b.aw[0] = now + A.cd * 1000;
  if (!fosAwayCrystal(o.x, o.y, A.range)) return;
  const r = Math.ceil(A.range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = A.range * A.range;
  let best = -1, bh = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;
      const dx = g2w(gx) + BS / 2 - o.x, dy = g2w(gy) + BS / 2 - o.y;
      if (dx * dx + dy * dy > r2 || botTaken(b, i)) continue;
      if (HP[i] < bh){ bh = HP[i]; best = i; }
    }
  }
  if (best < 0) return;
  b.target = best; b.fos = 3;
}
function pteraSnatch(b, c, e, sp, dt, now){
  const i = b.target;
  if (i < 0 || !cellAlive(i) || !c.live()){ b.fos = 0; b.target = -1; return; }
  const cx = cellCX(i), cy = cellCY(i), l = Math.hypot(cx, cy) || 1;
  fosSteer(b, cx + cx / l * 10, cy + cy / l * 10, sp * 1.3, dt);   // ブロックのすぐ外側 (空の側) へ急降下
  if (Math.hypot(b.x - cx, b.y - cy) > 26) return;
  const A = awkOf(e, 1), ho = hitOwn;
  hitOwn = c.id;
  damageBlock(i, cellDmg(awkDmg(fosFx(e), A.mul), i), now, e);
  hitOwn = ho;
  awkFxAdd(AWK_FX.snatch, cx, cy, BS * 1.2, now, 360);
  sfxAt("fossil/flap", cx, cy, 0.55, 1.5);
  fosBot.snatched++;
  awkCount(e, 1);
  b.fos = 0; b.target = -1; b.zapAt = now;
}
// 進化 2 追い風: 翼竜を付けた船は速くなる (shipWind。プレイヤーとサブ機の動き)。動いている間、ときどき風の筋を出す
function pteraWind(b, c, e, o, now){
  awk.fired[e.awkI * 3 + 1]++;
  if (now < b.aw[1] || state.fxLow) return;
  b.aw[1] = now + 450;
  awkFxAdd(AWK_FX.wind, o.x, o.y, 26, now, 520);
}
// 船 (SHIPS の番号) の速さの倍率 (翼竜の進化 2「追い風」を付けていれば)。毎フレーム呼んでよい
function shipWind(id){
  const e = EQUIPS.bot_ptera, B = awkOf(e, 2);
  if (!B) return 1;
  const S = id ? state.subs[id - 1] : null;
  return (id ? S && isEquipped(e.key, S.equip) : isEquipped(e.key)) ? B.mul : 1;
}
// 港に着いた: 持ち主の積み荷から、つかんだ数だけ下ろす (多い素材から。格納庫は入るだけ)
function pteraDeliver(b, c, now){
  b.fos = 2;
  const C = shipCargoObj(c), before = shipCargoN(c), k = b.fosTo - 1;
  let room = b.fosN;
  if (b.fosTo) room = Math.min(room, outCap(k) - siloCount(k));
  if (room <= 0 || before <= 0) return;
  const mats = {}, keys = Object.keys(C).sort((a, z) => C[z] - C[a]);
  let total = 0;
  for (let q = 0; q < keys.length && room > 0; q++){
    const m = keys[q], n = Math.min(C[m], room);
    mats[m] = n; room -= n; total += n;
    if (C[m] - n > 0) C[m] -= n; else delete C[m];
  }
  if (c.id) subs[c.id - 1].n -= total; else cargoRecount();
  if (!c.id && state.cargoXp > 0){   // 自機の分は、運んだ分の経験値も入る
    const xp = total >= before ? state.cargoXp : Math.floor(state.cargoXp * total / before);
    state.cargoXp -= xp; if (xp > 0) addXp(xp, now);
  }
  if (b.fosTo) depositSilo(k, mats, now); else depositMain(mats, now, b.x, b.y);
  fosBot.trips++; fosBot.carried += total;
  sfxAt("fossil/flap", b.x, b.y, 0.6, 1.3);
}

/* ---------- ティラノ: 大あご ---------- */
function rexFind(b, o, range){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range;
  let best = -1, bs = -1;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;   // 空気に面したブロックだけ
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2, dx = cx - o.x, dy = cy - o.y;
      if (dx * dx + dy * dy > r2) continue;
      const s = (FOS_WANT[ORIG[i]] ? 12 : 1) / (Math.hypot(cx - b.x, cy - b.y) + 60);   // めずらしい素材を先に
      if (s > bs && !botTaken(b, i)){ bs = s; best = i; }
    }
  }
  return best;
}
function rexStep(b, c, e, o, live, dt, now){
  if (b.aw[0] > 0 && now > b.aw[1]) b.aw[0] = 0;   // 狩りの昂りが冷めた
  if (live && shipAtCrystal(c)){ rexCrystal(b, c, e, dt, now); return; }   // 宇宙基地では大水晶をかむ (ユーザーの指示: ボットも大水晶を攻撃する)
  if (live && awkOf(e, 2)) rexStomp(b, c, e, dt, now);
  if (b.target >= 0){
    const i = b.target, dx = g2w(i % D) + BS / 2 - o.x, dy = g2w((i / D) | 0) + BS / 2 - o.y, lim = e.range * 1.3;
    if (!cellAlive(i) || dx * dx + dy * dy > lim * lim || !live) b.target = -1;   // (持ち主の耐久が尽きたらかまない)
  }
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){ b.seekT = REX_SEEK_SEC; b.target = rexFind(b, o, e.range); }
  b.pull = Math.max(0, b.pull - dt * 2.5);   // かみついた勢い (描画用)
  if (b.target < 0){ fosOrbit(b, o, e, dt); return; }
  const i = b.target, cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
  let ax = b.x - cx, ay = b.y - cy;
  const al = Math.hypot(ax, ay) || 1;
  ax /= al; ay /= al;
  // かむ直前に下がって、かむ瞬間に突っ込む
  const lunge = b.hitT < 0.18 ? 6 : 22;
  fosSteer(b, cx + ax * lunge, cy + ay * lunge, e.speed * 1.4, dt);
  b.face = cx > b.x ? 1 : -1;
  if (live) rexRoar(b, c, e, cx, cy, al, now);
  if (al > 40) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  const A = awkOf(e, 1);   // 進化 1 狩りの昂り: 昂っているほど速くかむ
  b.hitT = 1 / (e.hz * (A ? 1 + A.per * b.aw[0] : 1));
  const biteR = weaponStat(e, "biteR");   // (進化であごが大きくなる)
  if (crystalTouch(cx, cy, biteR)) return;   // (ブロックを狙っている間は大水晶をかまない。大水晶をかむのは入港している間: rexCrystal)
  b.zapAt = now; b.pull = 1;
  cutCircle(cx, cy, biteR, 1, fosFx(e), now, fosCut, b.x, b.y, REX_POP);
  fosBot.bites++;
  sfxAt("fossil/bite", cx, cy, 0.8);
  if (A && !cellAlive(i)){   // かみ砕いた: 昂る (keep 秒の間)
    b.aw[0] = Math.min(A.max, b.aw[0] + 1); b.aw[1] = now + A.keep * 1000;
    awkFxAdd(AWK_FX.frenzy, b.x, b.y, 14 + b.aw[0] * 2, now, 420);
    awkCount(e, 1);
  }
}
// 持ち主が宇宙基地に入港している間 (共鳴があるとき): 大水晶のまわりに浮かび、突っ込んでかむ (共鳴が足りる回数だけ。大水晶の装甲は無視できない: game/crystal.js)
function rexCrystal(b, c, e, dt, now){
  b.target = -1;
  b.pull = Math.max(0, b.pull - dt * 2.5);
  crystalPerch(c.id, b.k, b.hitT < 0.18 ? 4 : 26, now, botCry);   // (かむ直前に下がって、かむ瞬間に突っ込む)
  fosSteer(b, botCry.x, botCry.y, e.speed * 1.4, dt);
  b.face = CRYSTAL_X > b.x ? 1 : -1;
  if (!crystalTouch(b.x, b.y, 40)) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 1 / e.hz;
  if (fragReady() <= 0) return;
  b.zapAt = now; b.pull = 1;
  crystalHit(b.x, b.y, 1, fosFx(e), now, fosCut, e);
  fosBot.bites++;
}
// 進化 2 地鳴りの足音: 突進して step 進むごとに、足もとのまわり r のブロックが揺れて割れる
function rexStomp(b, c, e, dt, now){
  const B = awkOf(e, 2);
  b.aw[2] += Math.hypot(b.vx, b.vy) * dt;
  if (b.aw[2] < B.step) return;
  b.aw[2] = 0;
  if (!fosAwayCrystal(b.x, b.y, B.r)) return;
  if (awkBlast(c, e, b.x, b.y, B.r, awkDmg(fosFx(e), B.mul), now, AWK_FX.stomp, 380)){
    fosBot.stomps++;
    awkCount(e, 2);
    if (!c.id) sfxAt("bomb/boom", b.x, b.y, 0.22, 0.5);
  }
}
// 進化 3 暴君の咆哮: cd 秒ごとに、獲物の向きへ扇に咆哮。rows 列 × 3 つの爆発が手前から順に起きる (awkLater)
function rexRoar(b, c, e, tx, ty, dist, now){
  const C = awkOf(e, 3);
  if (!C || now < b.aw[3] || dist > C.step * (C.rows + 1)) return;
  if (!fosAwayCrystal(b.x, b.y, C.step * C.rows + C.r)) return;
  b.aw[3] = now + C.cd * 1000;
  const a = Math.atan2(ty - b.y, tx - b.x), dmg = awkDmg(fosFx(e), C.mul);
  for (let r = 1; r <= C.rows; r++) for (let j = -1; j <= 1; j++){
    const q = a + j * C.ang, d = C.step * r;
    awkLaterAdd(c, e, b.x + Math.cos(q) * d, b.y + Math.sin(q) * d, C.r, dmg, 0.07 * r, AWK_FX.stomp);
  }
  awkFxAdd(AWK_FX.roar, b.x, b.y, C.step * C.rows, now, 560);
  sfxAt("fossil/bite", b.x, b.y, 0.9, 0.55);
  if (!c.id) hitPunch(b.x, b.y, 0.15);
  fosBot.roars++;
  awkCount(e, 3);
}
