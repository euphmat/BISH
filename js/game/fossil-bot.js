"use strict";
/* =========================================================
   game/fossil-bot.js - 化石ボットの動き (よみがえった古代の相棒。ボットごとにユニークな機能: ユーザーの指示)

   game/bot.js の updateOneBot が、fossil のある装備をここへ回す (fossilBotStep)。どれもボットなので耐久は使わない。
   性能は data/fossil.js の fosPow (段の表 pow × 太古の目覚め)。絵は render/art.js の EQUIP_ART (svg/fossil.js)
     三葉虫 (trilo)      層削ぎ: 持ち主のまわり range の壁 (むき出しのブロック) のうち、面にそって長く並んでいる所に取り付き、
                         1 秒に hz 回、その面にそって並ぶ line 個のブロックをまとめて削る (削り跡は drawTrilo)。壁を溝のように広げ、地層を掘りつくすのが速い
     アンモナイト (ammo) 水を飲む: 持ち主のまわりの水のブロックへ泳いで行き、1 秒に pow 個飲みほす (水の素材になって飛び散る)。
                         水の洞窟を抜ける・水鉄砲とフラワーボットの強化に使う水が集まる。飲んだ水は殻に tank 個まで溜まる (b.fosN)
                         主な攻撃 = 噴流: 飲む水が無い間は、まわりのむき出しのブロックへ水の槍を撃ち込み、奥へ jet 個を貫く (溜めた水があれば 1 つ使って威力 × wetMul %)
     翼竜 (ptera)        運び屋: 持ち主の積み荷が take 割を超えると、pow 個をつかんでいちばん近い港 (宇宙基地か増設基地: game/outpost.js) へ運び、戻ってくる。
                         つかんだ素材は着いたときに積み荷から下ろす (飛んでいる間にセーブしても、なくならない)。自機の分は経験値も入る
                         主な攻撃 = 石落とし: 運んでいない間は、持ち主のまわりのむき出しのブロックへ空から石を投げ落とす (星の中心へ引かれて落ち、貫いてはじける。awkShots のリング)
     ティラノ (rex)      大あご: 持ち主のまわり range のうち、めずらしい素材を先に狙って突進し、半径 biteR を 1 秒に hz 回かみ砕く。
                         **装甲を無視する** (地圧は無視できない: data/planet.js の cellDmg)
   **進化** (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も。Lv10・20・30): 進化ごとに data/equipment.js の awake の性能が上がり、
   段ごとのユニークな追加効果 (AWK。前の段の効果は残る) が付く。威力は fosFx (進化の追加効果の威力の表 × 太古の目覚め)。リングは game/awake.js のものを使う
     三葉虫       共鳴音波 (削った列から音波が岩の奥へ響き、奥の列も揺さぶる。装甲を無視) / 弱点看破 (削った所のまわりは装甲が消える: WEAK。どの船の武器でも) /
                  カンブリア爆発 (小さな三葉虫の群れが、まわりのむき出しのブロックへ泳いで、貫いてはじける)
     アンモナイト 泡ぶく (飲むたびに泡が空の側へのぼってはじける) / 一気飲み (まわりの水をまとめて飲みほす) / 殻の砲弾 (持ち主の前へ殻を撃ち出し、貫いて大きくはじける)
     翼竜         つかみ取り (持ち主のまわりのブロックへ急降下してつかみ取る) / 追い風 (持ち主の船が速くなる: shipWind) / 翼竜の群れ (仲間 3 羽と運ぶ = 1 回で 4 倍)
     ティラノ     狩りの昂り (かみ砕くたびに速くかむ) / 地鳴りの足音 (突進の足音でまわりが割れる) / 暴君の咆哮 (前へ扇に広がる咆哮で次々に砕く)
   どれもボットなので耐久は使わず、大水晶は狙わない (共鳴を勝手に使わない: fosAwayCrystal)
   ========================================================= */

const FOS_ORBIT = 40;          // 用の無いときに持ち主のまわりを回る半径
const TRILO_SEEK_SEC = 0.3;    // 三葉虫が削る壁を探す間かく
const TRILO_LINE_MAX = 16;     // 1 回に削るブロックの上限 (進化 3 の 9 個より多めに)
const TRILO_CUT_MAX = 8;       // 削り跡の絵のリング
const TRILO_CUT_MS = 240;      // 削り跡が消えるまで
const TRILO_SND_MS = 90;       // 削る音の間かく (鳴らしすぎない)
const WEAK_MAX = 160;          // 弱点看破の印の数 (リング。超えたら古いものから上書き = 装甲が戻る。画面がうるさくならない数に)
const AMMO_SEEK_SEC = 0.3;     // アンモナイトが水を探す間かく
const REX_SEEK_SEC = 0.35;     // ティラノが獲物を探す間かく
const PTERA_NEAR = 70;         // 翼竜が港・持ち主に着いたとみなす距離
// めずらしい素材 (ティラノが先に狙う): 鉱石・化石・水晶・星核
const FOS_WANT = new Uint8Array(MATS.length);
for (const k of ["coal", "copper", "iron", "fossil", "crystal", "core", "blackiron", "magistone", "relic", "mistcrystal", "mistcore"]) FOS_WANT[MAT_ID[k]] = 1;   // (ネオンの星の鉱石も)

const triloLine = new Int32Array(TRILO_LINE_MAX);   // いま削る列のセル (使い回す)
const triloNear = new Float32Array(16);             // カンブリア爆発で狙う所までの距離 (近い順。使い回す)
let triloAxis = 0;                                  // いま削っている列の向き (0 = 横・1 = 縦)
const trilo = {
  // 削り跡 (面にそって削った線。描画用のリング)
  x0: new Float32Array(TRILO_CUT_MAX), y0: new Float32Array(TRILO_CUT_MAX), x1: new Float32Array(TRILO_CUT_MAX), y1: new Float32Array(TRILO_CUT_MAX),
  at: new Float64Array(TRILO_CUT_MAX).fill(-1e9), head: 0, sndAt: -1e9,
  // 弱点看破 (進化 2) の印 = 装甲が消えているセル (WEAK)
  i: new Int32Array(WEAK_MAX).fill(-1), t: new Float64Array(WEAK_MAX), wh: 0,
  on: new Uint8Array(NCELL),                 // 印が付いているセル (同じセルに 2 つ付けない)
  n: 0, sweepAt: 0,                          // 生きている印の数・次に消えた印を外す時刻
  scrapes: 0, cells: 0, marks: 0,            // 削った回数・削ったブロックの数・付けた印 (点検用)
};
const fosBot = { drank: 0, bites: 0, trips: 0, carried: 0, snatched: 0, stomps: 0, roars: 0, jets: 0, jetCells: 0, wetJets: 0, stones: 0 };   // 点検用 (飲んだ水・かんだ回数・運んだ回数と数・つかみ取り・足音・咆哮・噴流の数と当てたブロックと溜めた水で撃った数・落とした石)
const AMMO_JET_SEEK = 0.3;     // アンモナイトが噴流で撃つ壁を探す間かく (水が無いとき)
const AMMO_JET_STAND = 46;     // 噴流を撃つときに壁から離れて浮かぶ距離 (体の大きさを掛ける)
const AMMO_JET_FIRE = 80;      // この距離より近ければ撃てる (体の大きさを掛ける)
const PTERA_STONE_SPEED = 430; // 翼竜が投げ落とす石の速さ
const WEAK_SWEEP_MS = 1000;    // 消えた印 (弱点看破の装甲) を戻す間かく (描いていない間も: updateBot から)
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
  const R = FOS_ORBIT * fosBody(e), gx = o.x + Math.cos(b.orbit) * R, gy = o.y + Math.sin(b.orbit) * R * 0.7 - 12;   // (体が大きいほど大きな輪: data/fossil.js の fosBody)
  fosSteer(b, gx, gy, e.speed + Math.max(0, Math.hypot(b.x - o.x, b.y - o.y) - R * 2) * 6, dt);
}

/* ---------- 三葉虫: 層削ぎ (ユーザーの指示: ソナーは弱すぎた → 強い別の働きに) ---------- */
function triloStep(b, c, e, o, dt, now){
  const live = c.live() && c.active(), dmg = fosFx(e);
  if (b.target >= 0 && (!cellAlive(b.target) || cellAr(b.target) >= dmg || !live)){ b.target = -1; b.seekT = 0; }   // (壊れた・硬すぎる・持ち主の耐久が尽きた → すぐ次の壁を探す)
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){ b.seekT = TRILO_SEEK_SEC; b.target = triloFind(b, o, e.range, dmg); }
  b.spin += dt * (2 + Math.hypot(b.vx, b.vy) * 0.03);   // 足の動き (描画用)
  b.pull = Math.max(0, b.pull - dt * 3);                // 削った勢い (描画用)
  if (live) triloSwarm(b, c, e, now);                   // 進化 3 カンブリア爆発
  if (b.target < 0){
    fosOrbit(b, o, e, dt);
    if (Math.hypot(b.vx, b.vy) > 12) b.wa += wrapAng(Math.atan2(b.vy, b.vx) - b.wa) * Math.min(1, dt * 6);   // 進む向きに体を向ける (描画用)
    return;
  }
  // 壁に取り付く: ブロックの、いま自分がいる側のすぐ外に浮かぶ
  const i = b.target, cx = cellCX(i), cy = cellCY(i);
  let ax = b.x - cx, ay = b.y - cy;
  const al = Math.hypot(ax, ay) || 1;
  ax /= al; ay /= al;
  const z = fosBody(e);   // (体が大きいほど、少し離れて取り付く)
  fosSteer(b, cx + ax * 20 * z, cy + ay * 20 * z, e.speed, dt);
  b.wa += wrapAng(Math.atan2(-ay, -ax) - b.wa) * Math.min(1, dt * 8);   // 岩の面を向く (描画用)
  b.face = cx > b.x ? 1 : -1;
  if (al > 44 * z) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 1 / weaponStat(e, "hz");
  triloScrape(b, c, e, i, -ax, -ay, now);
}

/* 取り付く壁を選ぶ: 持ち主 o から range 以内の **むき出しのブロック** (LIGHT = 1) のうち、面にそって長く並んでいる所 (一度にたくさん削れる所) を先に。
   装甲 + 地圧 (cellAr) が威力に届かない硬いブロックは狙わない (1 ずつしか入らない: game/bot.js と同じきまり)。ほかのボットが狙っているブロックも狙わない */
function triloFind(b, o, range, dmg){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range;
  let best = -1, bs = 0;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || cellAr(i) >= dmg) continue;
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
      if ((cx - o.x) * (cx - o.x) + (cy - o.y) * (cy - o.y) > r2 || botTaken(b, i)) continue;
      const run = Math.max(triloRun(gx, gy, 1, 0), triloRun(gx, gy, 0, 1));   // 面にそって並ぶ数 (横・縦)
      const s = run / (Math.hypot(cx - b.x, cy - b.y) + 80);                  // たくさん削れて、近い所から
      if (s > bs){ bs = s; best = i; }
    }
  }
  return best;
}
// (gx, gy) から (dx, dy) の向きに並んでいるブロックの数 (両どなりへ・自分をふくむ・TRILO_LINE_MAX まで)
function triloRun(gx, gy, dx, dy){
  let n = 1;
  for (let s = -1; s <= 1; s += 2) for (let q = 1; n < TRILO_LINE_MAX && blockAlive(gx + dx * q * s, gy + dy * q * s); q++) n++;
  return n;
}
/* 削る列を作る (triloLine に入れて、入れた数を返す): 取り付いたブロックから、長く並んでいる向き (横か縦) へ、
   両どなりへ交互に line 個まで。すきまが空いたらそこで止める (面にそって並んでいる分だけ) */
function triloPick(i, line){
  const gx = i % D, gy = (i / D) | 0;
  triloAxis = triloRun(gx, gy, 1, 0) >= triloRun(gx, gy, 0, 1) ? 0 : 1;
  const dx = triloAxis ? 0 : 1, dy = triloAxis ? 1 : 0;
  triloLine[0] = i;
  let n = 1;
  for (let q = 1; n < line; q++){
    let add = 0;
    for (let s = -1; s <= 1 && n < line; s += 2){
      const x = gx + dx * q * s, y = gy + dy * q * s;
      if (!blockAlive(x, y)) continue;
      triloLine[n++] = y * D + x; add++;
    }
    if (!add) break;
  }
  return n;
}
/* 面にそって並ぶブロックをまとめて削る (装甲と地圧はブロックごとに引く: cellDmg)。nx, ny = 岩の奥へ向かう向き。
   ボットなので耐久は使わない (c.work() を呼ばない)。大水晶はブロックではないので削らない */
function triloScrape(b, c, e, i, nx, ny, now){
  const line = Math.min(TRILO_LINE_MAX, Math.max(1, Math.round(weaponStat(e, "line")))), dmg = fosFx(e);
  const n = triloPick(i, line), ho = hitOwn;
  let lo = Infinity, hi = -Infinity;
  hitOwn = c.id; hitAnc = fosAnc(e);   // 太古の力 (地層の硬さを無視する: data/fossil.js)
  for (let q = 0; q < n; q++){
    const j = triloLine[q], m = ORIG[j], v = triloAxis ? (j / D) | 0 : j % D;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    damageBlock(j, cellDmg(dmg, j), now, e);
    if (q < 3) spawnSparks(cellCX(j) - nx * BS * 0.4, cellCY(j) - ny * BS * 0.4, m, now, Math.atan2(-ny, -nx));
  }
  hitOwn = ho; hitAnc = 0;
  trilo.scrapes++; trilo.cells += n;
  b.pull = 1; b.zapAt = now;
  // 削り跡 (列の端から端まで。描画用)
  const T = trilo, k = T.head, cx = cellCX(i), cy = cellCY(i), c0 = g2w(lo) + BS / 2, c1 = g2w(hi) + BS / 2;
  T.head = (k + 1) % TRILO_CUT_MAX;
  T.x0[k] = triloAxis ? cx : c0; T.y0[k] = triloAxis ? c0 : cy;
  T.x1[k] = triloAxis ? cx : c1; T.y1[k] = triloAxis ? c1 : cy;
  T.at[k] = now;
  if (now - T.sndAt > TRILO_SND_MS){ T.sndAt = now; sfxAt("fossil/scrape", cx, cy, c.id ? 0.4 : 0.7); }
  triloSonic(b, c, e, n, nx, ny, now);   // 進化 1 共鳴音波
  triloWeak(e, cx, cy, now);             // 進化 2 弱点看破
}
/* 進化 1 共鳴音波: 削った列から音波が岩の奥へ響き、奥 depth 列のブロックも 威力 × mul で揺さぶる (装甲を無視する。地圧は無視できない) */
function triloSonic(b, c, e, n, nx, ny, now){
  const A = awkOf(e, 1);
  if (!A) return;
  const dmg = awkDmg(fosFx(e), A.mul), ho = hitOwn;
  let hit = 0;
  hitOwn = c.id; hitAnc = fosAnc(e);
  for (let q = 0; q < n; q++){
    const cx = cellCX(triloLine[q]), cy = cellCY(triloLine[q]);
    for (let d = 1; d <= A.depth; d++){
      const x = cx + nx * BS * d, y = cy + ny * BS * d;
      if (!blockAlive(w2g(x), w2g(y))) continue;
      const j = w2g(y) * D + w2g(x);
      let dup = false;
      for (let u = 0; u < n; u++) if (triloLine[u] === j){ dup = true; break; }   // (削った列には二重に当てない)
      if (dup) continue;
      damageBlock(j, cellDmg(dmg, j, true), now, e);
      if (d === 1) awkFxAdd(AWK_FX.sonic, x, y, BS * 0.8, now, 360, e);
      hit++;
    }
  }
  hitOwn = ho; hitAnc = 0;
  if (hit) awkCount(e, 1);
}
/* 進化 2 弱点看破: 削った所のまわり r ブロックは、sec 秒のあいだ装甲が消える (WEAK。どの船のどの武器でも。印が消えると戻る・セーブしない) */
function triloWeak(e, x, y, now){
  const B = awkOf(e, 2);
  if (!B) return;
  const r = B.r, cgx = w2g(x), cgy = w2g(y), r2 = r * r;
  let n = 0;
  for (let gy = cgy - r; gy <= cgy + r && n < B.max; gy++){
    for (let gx = cgx - r; gx <= cgx + r && n < B.max; gx++){
      if ((gx - cgx) * (gx - cgx) + (gy - cgy) * (gy - cgy) > r2 || !blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (trilo.on[i]) continue;
      weakMark(i, now); n++;
    }
  }
  if (n) awkCount(e, 2);
}
// 弱点看破の印を付ける (リング。超えたら古いものから外す = 装甲が戻る)
function weakMark(i, now){
  const T = trilo, k = T.wh, old = T.i[k];
  if (old >= 0){ T.on[old] = 0; WEAK[old] = 0; } else T.n++;
  T.i[k] = i; T.t[k] = now; T.on[i] = 1; WEAK[i] = 1; T.wh = (k + 1) % WEAK_MAX; T.marks++;
}
const weakKeep = () => awkNow(EQUIPS.bot_trilo, 2).sec;
// 印がまだ生きているか (sec 秒の間・ブロックが残っている間)。消えた印はここで外す (装甲が戻る)
function weakAlive(k, now, keep){
  const i = trilo.i[k];
  if (i < 0) return false;
  if (now - trilo.t[k] > keep * 1000 || !cellAlive(i)){ trilo.on[i] = 0; WEAK[i] = 0; trilo.i[k] = -1; trilo.n--; return false; }
  return true;
}
// 印と削り跡を全部消す (装甲も戻す。点検で時刻を巻き戻したとき)
function weakClear(){
  const T = trilo;
  for (let k = 0; k < WEAK_MAX; k++){ const i = T.i[k]; if (i >= 0){ T.on[i] = 0; WEAK[i] = 0; T.i[k] = -1; } }
  T.n = 0; T.at.fill(-1e9);
}
// 消えた印をまとめて外す (1 秒に 1 回。描いていない間も装甲が消えたままにならないように。game/bot.js の updateBot から)
function weakSweep(now){
  if (trilo.n <= 0 || now < trilo.sweepAt) return;
  trilo.sweepAt = now + WEAK_SWEEP_MS;
  const keep = weakKeep();
  for (let k = 0; k < WEAK_MAX; k++) if (trilo.i[k] >= 0) weakAlive(k, now, keep);
}
/* 進化 3 カンブリア爆発: cd 秒ごとに、小さな三葉虫の群れが、まわりのむき出しのブロック (近い順に n 個) へ泳いでいく (貫いて、最後にはじける) */
function triloSwarm(b, c, e, now){
  const C = awkOf(e, 3);
  if (!C || now < b.aw[0]) return;
  b.aw[0] = now + 500;   // (狙う所が無ければ 0.5 秒後にまた見る)
  if (!fosAwayCrystal(b.x, b.y, C.range)) return;
  const max = Math.min(C.n, FOS_PICK.length), r = Math.ceil(C.range / BS), cgx = w2g(b.x), cgy = w2g(b.y), r2 = C.range * C.range;
  let sent = 0;
  for (let gy = cgy - r; gy <= cgy + r; gy++){   // 近い順に max 個 (同じブロックへ 2 匹は行かない)
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;
      const dx = g2w(gx) + BS / 2 - b.x, dy = g2w(gy) + BS / 2 - b.y, d = dx * dx + dy * dy;
      if (d > r2 || (sent === max && d >= triloNear[max - 1])) continue;
      let q = Math.min(sent, max - 1);
      for (; q > 0 && triloNear[q - 1] > d; q--){ triloNear[q] = triloNear[q - 1]; FOS_PICK[q] = FOS_PICK[q - 1]; }
      triloNear[q] = d; FOS_PICK[q] = i;
      if (sent < max) sent++;
    }
  }
  if (!sent) return;
  const dmg = awkDmg(fosFx(e), C.mul);
  for (let q = 0; q < sent; q++){
    const i = FOS_PICK[q], a = Math.atan2(cellCY(i) - b.y, cellCX(i) - b.x);
    awkShotAdd(c, e, b.x, b.y, a, C.speed * (0.9 + 0.03 * q), Math.sqrt(triloNear[q]) + BS * 2, C.r, dmg, C.pierce, AWK_FX.trilo, false, AWK_END.blast, C.endR, dmg, AWK_FX.sonic);
  }
  b.aw[0] = now + C.cd * 1000;
  awkCount(e, 3);
  sfxAt("fossil/scrape", b.x, b.y, 0.5, 1.6);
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
  if (b.target >= 0 && (!cellAlive(b.target) || !live || (b.fos ? ORIG[b.target] === W || c.docked() : ORIG[b.target] !== W))){ b.target = -1; b.fos = 0; }   // (持ち主の耐久が尽きたら飲まない・撃たない)
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live){   // 飲む水を先に (進化で泳ぐ範囲が広がる)。無ければ噴流で撃つ壁
    const range = weaponStat(e, "range");
    b.seekT = AMMO_SEEK_SEC; b.fos = 0; b.target = ammoFind(b, o, range);
    if (b.target < 0 && !c.docked() && fosAwayCrystal(o.x, o.y, range)){ b.target = ammoJetFind(b, o, range, ammoJetDmg(e, b)); b.fos = b.target >= 0 ? 1 : 0; if (b.target < 0) b.seekT = AMMO_JET_SEEK; }
  }
  if (live) ammoShell(b, c, e, o, now);
  if (b.target < 0){ b.pull = Math.max(0, b.pull - dt * 3); fosOrbit(b, o, e, dt); return; }
  if (b.fos){ ammoJetStep(b, c, e, dt, now); return; }
  const i = b.target, cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, l = Math.hypot(cx, cy) || 1;
  const z = fosBody(e);
  fosSteer(b, cx + cx / l * 16 * z, cy + cy / l * 16 * z, e.speed, dt);   // 水のすぐ外側 (惑星の外の向き) に浮かぶ
  const near = Math.hypot(b.x - cx, b.y - cy) < 34 * z;
  b.pull += ((near ? 1 : 0) - b.pull) * Math.min(1, dt * 5);
  if (!near) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 1 / fosPow(e);
  b.zapAt = now; b.bolt[0] = cx; b.bolt[1] = cy;   // 飲みこむ渦の演出 (render/art.js)
  breakBlock(i, now);   // 水のブロックがなくなり、水の素材が飛び散る (game/drill.js)
  b.target = -1; b.seekT = 0;
  b.fosN = Math.min(e.tank, b.fosN + 1);   // 殻に水を溜める (噴流の威力になる)
  fosBot.drank++;
  ammoBubbles(c, e, cx, cy);
  ammoGulp(b, c, e, cx, cy, now);
}
/* ---------- アンモナイトの主な攻撃: 噴流 (ユーザーの指示: 攻撃方法を持たなかった) ----------
   飲む水が無い間は、持ち主のまわりのむき出しのブロックへ、殻に溜めた水を槍のように撃ち込む。槍は当たったブロックから奥へ jet 個を貫く。
   溜めた水 (b.fosN。飲むと増える) があるうちは 1 発ごとに 1 つ使って威力 × wetMul %。ボットなので耐久は使わない・大水晶は狙わない */
// 1 発の威力 (溜めた水があれば強く。整数・1 以上)
const ammoJetDmg = (e, b) => Math.max(1, Math.round(fosFx(e) * e.jetMul / 100 * (b.fosN > 0 ? e.wetMul / 100 : 1)));
// 撃つ壁を選ぶ: 持ち主 o から range 以内のむき出しのブロック (水ではない・装甲 + 地圧が威力に届くもの・ほかのボットが狙っていないもの) のうち、自分に近いもの
function ammoJetFind(b, o, range, dmg){
  const r = Math.ceil(range / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = range * range, W = LIQ;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || ORIG[i] === W || cellAr(i) >= dmg) continue;
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
      if ((cx - o.x) * (cx - o.x) + (cy - o.y) * (cy - o.y) > r2) continue;
      const d = (cx - b.x) * (cx - b.x) + (cy - b.y) * (cy - b.y);
      if (d < bd && !botTaken(b, i)){ bd = d; best = i; }
    }
  }
  return best;
}
// 壁から少し離れて浮かび、壁へ向けて 1 秒に jetHz 回撃つ
function ammoJetStep(b, c, e, dt, now){
  const i = b.target, cx = cellCX(i), cy = cellCY(i), z = fosBody(e);
  let ax = b.x - cx, ay = b.y - cy;
  const al = Math.hypot(ax, ay) || 1;
  ax /= al; ay /= al;
  fosSteer(b, cx + ax * AMMO_JET_STAND * z, cy + ay * AMMO_JET_STAND * z, e.speed, dt);
  b.face = cx > b.x ? 1 : -1;
  b.pull = Math.max(0, b.pull - dt * 2);
  b.hitT -= dt;
  if (al > AMMO_JET_FIRE * z || b.hitT > 0) return;
  b.hitT = 1 / e.jetHz;
  ammoJet(b, c, e, cx, cy, -ax, -ay, now);
  b.target = -1; b.fos = 0; b.seekT = 0;   // (撃つたびに選び直す: 水が見つかれば飲みに行く)
}
/* 噴流を 1 発: (x, y) の壁から (nx, ny) の向きへ、奥の jet 個のブロックを貫く (水のセルは通りぬける)。半マスずつ進んで、同じセルには 1 回だけ */
function ammoJet(b, c, e, x, y, nx, ny, now){
  const wet = b.fosN > 0, dmg = ammoJetDmg(e, b), n = Math.max(1, Math.round(weaponStat(e, "jet"))), W = LIQ, ho = hitOwn;
  if (wet){ b.fosN--; fosBot.wetJets++; }
  let hit = 0, last = -1, ex = x, ey = y;
  hitOwn = c.id; hitAnc = fosAnc(e);   // (太古の力: 地層の硬さの上乗せを無視する)
  for (let d = 0; d <= (n + 2) * BS && hit < n; d += BS * 0.5){
    const px = x + nx * d, py = y + ny * d, gx = w2g(px), gy = w2g(py), j = gy * D + gx;
    if (j === last || !blockAlive(gx, gy)) continue;
    last = j;
    if (ORIG[j] === W) continue;
    damageBlock(j, cellDmg(dmg, j), now, e);
    ex = px; ey = py; hit++;
  }
  hitOwn = ho; hitAnc = 0;
  fosBot.jets++; fosBot.jetCells += hit;
  b.pull = 0.7;   // (撃った瞬間、殻のまわりが青く光る: render/museum.js)
  awkArcAdd(1, b.x, b.y, ex, ey, now);   // 水の槍 (render/awake-fx.js の光線と同じ帯)
  awkFxAdd(AWK_FX.splash, ex, ey, BS * (wet ? 1.1 : 0.8), now, 320, e);
  sfxAt("gun/water", b.x, b.y, c.id ? 0.22 : 0.4, wet ? 0.9 : 1.25);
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
  b.fosN = Math.min(e.tank, b.fosN + n);
  awkFxAdd(AWK_FX.gulp, x, y, (r + 0.5) * BS, now, 620, e);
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
// 船 c の積み荷 (自機 = state.cargo / サブ機 = state.subs[k].cargo。オプションは積み荷を持たないので自機の分) と、その数・上限
const shipCargoObj = c => c.sub ? c.sub.S.cargo : state.cargo;
const shipCargoN = c => c.sub ? c.sub.n : cargo.n;
const shipCargoCap = c => c.sub ? subCap() : cargoCap();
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
  pteraStone(b, c, e, o, dt, now);   // 主な攻撃: 石落とし
  b.hitT -= dt;
  if (b.hitT > 0) return;
  b.hitT = 0.5;
  // 持ち主が港の外にいて、積み荷が take 割を超えたら、つかんで運ぶ
  const n = shipCargoN(c), docked = c.sub ? c.sub.docked : base.docked;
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
/* ---------- 翼竜の主な攻撃: 石落とし (ユーザーの指示: 攻撃方法を持たなかった) ----------
   運んでいない間、1 秒に dropHz 回、持ち主から dropRange 以内のむき出しのブロック (装甲 + 地圧が威力に届くもの) へ、空から石を投げ落とす。
   石は星の中心へ引かれて落ち (awkShots の grav)、dropPierce 個を貫いて、最後に半径 dropR ではじける。ボットなので耐久は使わない・大水晶は狙わない */
function pteraStone(b, c, e, o, dt, now){
  b.aw[2] -= dt;
  if (b.aw[2] > 0) return;
  b.aw[2] = 1 / e.dropHz;
  if (!c.live() || !c.active() || c.docked() || !fosAwayCrystal(o.x, o.y, e.dropRange)) return;
  const dmg = Math.max(1, Math.round(fosFx(e) * e.dropMul / 100)), R = e.dropRange;
  const r = Math.ceil(R / BS), cgx = w2g(o.x), cgy = w2g(o.y), r2 = R * R;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || ORIG[i] === LIQ || cellAr(i) >= dmg) continue;
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2, dx = cx - o.x, dy = cy - o.y;
      if (dx * dx + dy * dy > r2) continue;
      const d = (cx - b.x) * (cx - b.x) + (cy - b.y) * (cy - b.y) + Math.random() * 1600;   // (近い所から。少しばらす)
      if (d < bd){ bd = d; best = i; }
    }
  }
  if (best < 0){ b.aw[2] = 0.3; return; }
  const cx = cellCX(best), cy = cellCY(best), dist = Math.hypot(cx - b.x, cy - b.y);
  awkShotAdd(c, e, b.x, b.y, Math.atan2(cy - b.y, cx - b.x), PTERA_STONE_SPEED, dist + BS * 4, 5, dmg, e.dropPierce, AWK_FX.rock, true,
    AWK_END.blast, e.dropR, Math.max(1, Math.round(fosFx(e) * e.dropEnd / 100)), AWK_FX.crack);
  b.face = cx > b.x ? 1 : -1; b.zapAt = now;
  fosBot.stones++;
  sfxAt("fossil/flap", b.x, b.y, c.id ? 0.3 : 0.5, 1.7);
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
  hitOwn = c.id; hitAnc = fosAnc(e);
  damageBlock(i, cellDmg(awkDmg(fosFx(e), A.mul), i), now, e);
  hitOwn = ho; hitAnc = 0;
  awkFxAdd(AWK_FX.snatch, cx, cy, BS * 1.2, now, 360, e);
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
  awkFxAdd(AWK_FX.wind, o.x, o.y, 26, now, 520, e);
}
// 船 (SHIPS の番号) の速さの倍率 (翼竜の進化 2「追い風」を付けていれば)。毎フレーム呼んでよい
// 自機は、オプションに付けた翼竜でも追い風を受ける (オプションは自機について飛ぶので)
function shipWind(id){
  const e = EQUIPS.bot_ptera, B = awkOf(e, 2);
  if (!B) return 1;
  const S = id ? state.subs[id - 1] : null;
  return (id ? S && isEquipped(e.key, S.equip) : isEquipped(e.key) || onOpt(e.key) > 0) ? B.mul : 1;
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
  if (c.sub) c.sub.n -= total; else cargoRecount();
  if (c.sub) deliverXp(mats, now);   // サブ機の分は、運んだ素材の経験値が自機に入る (game/cargo.js)
  else if (state.cargoXp > 0){       // 自機 (とオプション) の分は、運んだ分の経験値も入る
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
  const z = fosBody(e), lunge = (b.hitT < 0.18 ? 6 : 22) * z;   // (体が大きいほど、少し離れてかむ)
  fosSteer(b, cx + ax * lunge, cy + ay * lunge, e.speed * 1.4, dt);
  b.face = cx > b.x ? 1 : -1;
  if (live) rexRoar(b, c, e, cx, cy, al, now);
  if (al > 40 * z) return;
  b.hitT -= dt;
  if (b.hitT > 0) return;
  const A = awkOf(e, 1);   // 進化 1 狩りの昂り: 昂っているほど速くかむ
  b.hitT = 1 / (e.hz * (A ? 1 + A.per * b.aw[0] : 1));
  const biteR = weaponStat(e, "biteR");   // (進化であごが大きくなる)
  if (crystalTouch(cx, cy, biteR)) return;   // (ブロックを狙っている間は大水晶をかまない。大水晶をかむのは入港している間: rexCrystal)
  b.zapAt = now; b.pull = 1;
  const ho = hitOwn;
  hitOwn = c.id; hitAnc = fosAnc(e);
  cutCircle(cx, cy, biteR, 1, fosFx(e), now, fosCut, b.x, b.y, REX_POP);
  hitOwn = ho; hitAnc = 0;
  fosBot.bites++;
  sfxAt("fossil/bite", cx, cy, 0.8);
  if (A && !cellAlive(i)){   // かみ砕いた: 昂る (keep 秒の間)
    b.aw[0] = Math.min(A.max, b.aw[0] + 1); b.aw[1] = now + A.keep * 1000;
    awkFxAdd(AWK_FX.frenzy, b.x, b.y, 14 + b.aw[0] * 2, now, 420, e);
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
  crystalHit(b.x, b.y, 1, Math.min(fosFx(e), CRYSTAL_AR), now, fosCut, e);   // (太古の目覚めのあとも、大水晶の装甲は越えない = 1 ずつ。星核砲より先に砕けないように)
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
  awkFxAdd(AWK_FX.roar, b.x, b.y, C.step * C.rows, now, 560, e);
  sfxAt("fossil/bite", b.x, b.y, 0.9, 0.55);
  if (!c.id) hitPunch(b.x, b.y, 0.15);
  fosBot.roars++;
  awkCount(e, 3);
}
