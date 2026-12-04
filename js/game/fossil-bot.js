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
for (const k of ["coal", "copper", "iron", "fossil", "crystal", "core"]) FOS_WANT[MAT_ID[k]] = 1;

const sonar = {
  i: new Int32Array(SONAR_MAX).fill(-1), t: new Float64Array(SONAR_MAX), head: 0,
  on: new Uint8Array(NCELL),                 // 印が付いているセル (同じセルに 2 つ付けない)
  px: new Float32Array(SONAR_PING_MAX), py: new Float32Array(SONAR_PING_MAX), pr: new Float32Array(SONAR_PING_MAX), pt: new Float64Array(SONAR_PING_MAX).fill(-1e9), ph: 0,
  pings: 0, marks: 0,                        // 出した音の輪・付けた印 (点検用)
};
const fosBot = { drank: 0, bites: 0, trips: 0, carried: 0 };   // 点検用 (飲んだ水・かんだ回数・運んだ回数と数)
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
  if (b.hitT > 0 || !c.active()) return;
  b.hitT = e.every;
  sonarPing(b.x, b.y, fosPow(e) * BS, now);
}
function sonarPing(x, y, R, now){
  const S = sonar, h = S.ph;
  S.px[h] = x; S.py[h] = y; S.pr[h] = R; S.pt[h] = now; S.ph = (h + 1) % SONAR_PING_MAX; S.pings++;
  const r = Math.ceil(R / BS), cgx = w2g(x), cgy = w2g(y), r2 = (R / BS) * (R / BS);
  let found = 0;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if ((gx - cgx) * (gx - cgx) + (gy - cgy) * (gy - cgy) > r2 || !blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (!FOS_WANT[ORIG[i]] || S.on[i]) continue;
      const k = S.head, old = S.i[k];
      if (old >= 0) S.on[old] = 0;
      S.i[k] = i; S.t[k] = now; S.on[i] = 1; S.head = (k + 1) % SONAR_MAX; S.marks++;
      found++;
    }
  }
  sfxAt("fossil/sonar", x, y, found ? 0.7 : 0.45);
}
// 印がまだ生きているか (keep 秒の間・ブロックが残っている間)。消えた印はここで外す
function sonarAlive(k, now, keep){
  const i = sonar.i[k];
  if (i < 0) return false;
  if (now - sonar.t[k] > keep * 1000 || !cellAlive(i)){ sonar.on[i] = 0; sonar.i[k] = -1; return false; }
  return true;
}
const sonarKeep = () => EQUIPS.bot_trilo.keep;

/* ---------- アンモナイト: 水を飲む ---------- */
function ammoFind(b, o, range){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range, W = MAT_ID.water;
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
  const W = MAT_ID.water;
  if (b.target >= 0 && (!cellAlive(b.target) || ORIG[b.target] !== W || !live)) b.target = -1;   // (持ち主の耐久が尽きたら飲まない)
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){ b.seekT = AMMO_SEEK_SEC; b.target = ammoFind(b, o, e.range); }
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
}

/* ---------- 翼竜: 運び屋 ---------- */
// 船 c の積み荷 (自機 = state.cargo / サブ機 = state.subs[k].cargo) と、その数・上限
const shipCargoObj = c => c.id ? subs[c.id - 1].S.cargo : state.cargo;
const shipCargoN = c => c.id ? subs[c.id - 1].n : cargo.n;
const shipCargoCap = c => c.id ? subCap() : cargoCap();
function pteraStep(b, c, e, o, dt, now){
  b.spin += dt * (b.fos ? 9 : 4.5);   // 羽ばたき (描画用)
  if (b.fos === 1){   // 港へ運ぶ
    const px = b.fosTo ? OUT_X[b.fosTo - 1] : BASE_X, py = b.fosTo ? OUT_Y[b.fosTo - 1] : BASE_Y;
    fosSteer(b, px, py, e.speed, dt);
    if (Math.hypot(b.x - px, b.y - py) < PTERA_NEAR) pteraDeliver(b, c, now);
    return;
  }
  if (b.fos === 2){   // 持ち主のところへ戻る
    fosSteer(b, o.x, o.y - 20, e.speed, dt);
    if (Math.hypot(b.x - o.x, b.y - o.y) < PTERA_NEAR){ b.fos = 0; b.fosN = 0; }
    return;
  }
  fosOrbit(b, o, e, dt);
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 0.5;
  // 持ち主が港の外にいて、積み荷が take 割を超えたら、つかんで運ぶ
  const n = shipCargoN(c), docked = c.id ? subs[c.id - 1].docked : base.docked;
  if (!c.active() || docked || n < Math.max(1, shipCargoCap(c) * e.take)) return;
  const P = nearestPort(b.x, b.y);
  if (P.port && outCap(P.port - 1) - siloCount(P.port - 1) <= 0){ b.fosTo = 0; } else b.fosTo = P.port;   // 格納庫が満杯なら宇宙基地へ
  b.fosN = Math.min(n, Math.round(fosPow(e)));
  // いちばん多い素材の絵をつかむ
  const C = shipCargoObj(c);
  let top = "", tn = 0;
  for (const m in C) if (C[m] > tn){ tn = C[m]; top = m; }
  b.fosM = top ? MAT_ID[top] : 0;
  b.fos = 1; b.zapAt = now;
  sfxAt("fossil/flap", b.x, b.y, 0.8);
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
  if (al > 40) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 1 / e.hz;
  if (crystalTouch(cx, cy, e.biteR)) return;   // (大水晶はかまない: 共鳴をボットが勝手に使わない)
  b.zapAt = now; b.pull = 1;
  const dmg = Math.max(1, Math.round(weaponDmg(e) * fosMul()));
  cutCircle(cx, cy, e.biteR, 1, dmg, now, fosCut, b.x, b.y, REX_POP);
  fosBot.bites++;
  sfxAt("fossil/bite", cx, cy, 0.8);
}
