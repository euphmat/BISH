"use strict";
/* =========================================================
   game/sword.js - 秘宝 (激レア武器) の働き
   (ユーザーの指示: 激レア鉱石・レアな雲を砕くと武器が手に入る。全部ちがう面白い攻撃・属性攻撃・いろんな種類の武器)

   数字は data/sword.js の SWORD_LIST。絵は js/svg/sword.js、描画は js/render/sword.js、画面は js/ui/sword.js
   - 激レア鉱石 (レアな雲) を砕く (game/drill.js の breakBlock → oreBroke): その秘宝が飛び散る (落とし物 DROP_SWORD + 番号。宝石と同じく上へ跳ね上がる)。
     拾うと積み荷ではなく持ち物 (state.swords) へ。手に入れるほど ★ が上がって強くなる。画面のまん中に札 (ui/sword.js)
   - 攻撃 (swordStep): 秘宝を付けた船は、届く所 (reach。around でなければ前の扇) にブロックがあると 1 秒に hz 回、
     いちばん近いブロックへ向けて その秘宝だけの攻撃 (SW_ACT[キー]) を出す。40 個とも攻撃がちがう:
       飛ぶもの (swShots: まっすぐ・重力で落ちる・追う・跳ね返る・投げて戻る・螺旋・まわりを回る・渦を巻く) /
       残るもの (swZones: 燃え広がる火・溶岩の溜まり・重力の渦・裂け目・小さな太陽・竜巻・雨雲・毒針・薙ぐ光線・溶かし進む酸) /
       少しあとに当たるもの (swLater: 円・扇の帯・横一列・極太の光線・刻んだ傷) / その場で当てる (扇・線・鞭 …)
   - きまりはほかの武器と同じ: 耐久が尽きた船・入港している船は攻撃しない (大水晶を削らない)。
     船から撃つもの (bot = 0) が当たったら撃った船を「掘っている」にする (耐久の減る速さは変わらない)。残るもの (bot = 1) は耐久を使わない。
     当てるのは damageBlock + cellDmg (装甲・地圧・凍ったブロック。pierce は装甲を無視・地圧は無視できない)。ダメージは 1 以上の整数
   - リングはどれも型付き配列 (毎フレーム配列もオブジェクトも作らない)
   ========================================================= */

const SW_SHOT_MAX = 384, SW_ZONE_MAX = 128, SW_LATER_MAX = 256, SW_FX_MAX = 320, SW_HIT_MEM = 10;   // (秘宝 3 つ × 7 機。ユーザーの指示で 1 機に 3 つまで)
const SWING_MS = 300;   // 構えの動きの長さ (render/sword.js)
// 点検用の数 (check.js。fired = 秘宝ごとに当たった数 / acts = 攻撃を出した数)
const sword = { swings: 0, hits: 0, ores: 0, got: 0, shots: 0, zones: 0, laters: 0, freezes: 0, chains: 0, splits: 0, burns: 0,
  fired: new Uint32Array(SWORD_N), acts: new Uint32Array(SWORD_N) };
// 手ごと (= 船の番号 × SW_SLOTS + 枠。data/sword.js の SWORD_ON と同じ並び): 次に攻撃できるまでの秒 / 攻撃した時刻 / 向き / 振る側 / 数 (連打) /
// 振り子の位相 / 連射の残り・間 / 投げて手から消えている間 (時刻) / ためた時刻。音の間かくだけは船ごと
const swCd = new Float32Array(SW_HANDS), swAt = new Float64Array(SW_HANDS).fill(-1e9), swA = new Float32Array(SW_HANDS), swSide = new Int8Array(SW_HANDS).fill(1);
const swCnt = new Uint16Array(SW_HANDS), swPh = new Float32Array(SW_HANDS), swBurst = new Uint8Array(SW_HANDS), swBurstT = new Float32Array(SW_HANDS);
const swHide = new Float64Array(SW_HANDS), swChargeAt = new Float64Array(SW_HANDS).fill(-1e9), swBurstSi = new Int8Array(SW_HANDS).fill(-1);
const swordSndAt = new Float64Array(SHIP_ID_MAX).fill(-1e9);
let swH = 0;   // いま攻撃している手 (swordStep が SW_ACT を呼ぶ前に書く。SW_ACT の中で手ごとの数を読む)
// 船 id で秘宝 si を付けている手 (無ければ −1。1 つの船に同じ秘宝は 1 つまで)
const swHandOf = (id, si) => { const h = id * SW_SLOTS; for (let j = 0; j < SW_SLOTS; j++) if (SWORD_ON[h + j] === si) return h + j; return -1; };

/* 飛ぶもの。mode: SM の番号 / left = 残りの長さ (秒で数えるものは秒) / t = 飛んだ秒 / gen = 分かれた代 / ax, ay・p1, p2 = mode ごとの数 / tg = 狙うセル
   mem = 当てたセル (同じブロックに重ねて当てない) / bot = 1 なら耐久を使わない / col = 見た目の色の番号 (虹の矢) */
const SM = { line: 0, fall: 1, home: 2, bounce: 3, ret: 4, spiral: 5, orbit: 6, swirl: 7 };
const swShots = { x: new Float32Array(SW_SHOT_MAX), y: new Float32Array(SW_SHOT_MAX), vx: new Float32Array(SW_SHOT_MAX), vy: new Float32Array(SW_SHOT_MAX),
  left: new Float32Array(SW_SHOT_MAX), t: new Float32Array(SW_SHOT_MAX), dmg: new Int32Array(SW_SHOT_MAX), own: new Uint8Array(SW_SHOT_MAX), si: new Uint8Array(SW_SHOT_MAX),
  mode: new Uint8Array(SW_SHOT_MAX), r: new Float32Array(SW_SHOT_MAX), pierce: new Uint8Array(SW_SHOT_MAX), gen: new Uint8Array(SW_SHOT_MAX), bot: new Uint8Array(SW_SHOT_MAX),
  ax: new Float32Array(SW_SHOT_MAX), ay: new Float32Array(SW_SHOT_MAX), p1: new Float32Array(SW_SHOT_MAX), p2: new Float32Array(SW_SHOT_MAX), ph: new Uint8Array(SW_SHOT_MAX),
  tg: new Int32Array(SW_SHOT_MAX).fill(-1), col: new Uint8Array(SW_SHOT_MAX), a: new Float32Array(SW_SHOT_MAX),
  mem: new Int32Array(SW_SHOT_MAX * SW_HIT_MEM).fill(-1), live: new Uint8Array(SW_SHOT_MAX), n: 0, head: 0 };
/* 残るもの。mode: ZM の番号 / per = 当てる間かく (秒) / cell = 付いているセル / p1, p2 = mode ごとの数 */
const ZM = { burn: 0, pool: 1, hole: 2, rift: 3, sun: 4, tornado: 5, rain: 6, needle: 7, sweep: 8, acid: 9 };
const swZones = { x: new Float32Array(SW_ZONE_MAX), y: new Float32Array(SW_ZONE_MAX), vx: new Float32Array(SW_ZONE_MAX), vy: new Float32Array(SW_ZONE_MAX),
  r: new Float32Array(SW_ZONE_MAX), left: new Float32Array(SW_ZONE_MAX), life: new Float32Array(SW_ZONE_MAX), tick: new Float32Array(SW_ZONE_MAX), per: new Float32Array(SW_ZONE_MAX),
  dmg: new Int32Array(SW_ZONE_MAX), own: new Uint8Array(SW_ZONE_MAX), si: new Uint8Array(SW_ZONE_MAX), mode: new Uint8Array(SW_ZONE_MAX), bot: new Uint8Array(SW_ZONE_MAX),
  p1: new Float32Array(SW_ZONE_MAX), p2: new Float32Array(SW_ZONE_MAX), cell: new Int32Array(SW_ZONE_MAX).fill(-1), gen: new Uint8Array(SW_ZONE_MAX),
  live: new Uint8Array(SW_ZONE_MAX), n: 0, head: 0 };
const SW_BURNING = new Uint8Array(NCELL);   // 燃えているセル (炎の斧の火が同じブロックに重ならない)
/* 少しあとに当たるもの。kind: LK の番号 / r0..r = 帯の内と外 (扇・円) / a, half = 向きと開き / x1, y1 = 横一列の端 / fz = 凍らせる数 */
const LK = { circle: 0, sector: 1, seg: 2, beam: 3, cell: 4 };
const swLater = { x: new Float32Array(SW_LATER_MAX), y: new Float32Array(SW_LATER_MAX), x1: new Float32Array(SW_LATER_MAX), y1: new Float32Array(SW_LATER_MAX),
  at: new Float64Array(SW_LATER_MAX), t0: new Float64Array(SW_LATER_MAX), r: new Float32Array(SW_LATER_MAX), r0: new Float32Array(SW_LATER_MAX), a: new Float32Array(SW_LATER_MAX), half: new Float32Array(SW_LATER_MAX),
  dmg: new Int32Array(SW_LATER_MAX), own: new Uint8Array(SW_LATER_MAX), si: new Uint8Array(SW_LATER_MAX), kind: new Uint8Array(SW_LATER_MAX), bot: new Uint8Array(SW_LATER_MAX),
  fz: new Uint8Array(SW_LATER_MAX), cell: new Int32Array(SW_LATER_MAX).fill(-1), live: new Uint8Array(SW_LATER_MAX), n: 0, head: 0 };
/* 見た目だけ: typ = SWFX の番号 (render/sword.js)。x1, y1 = 線の先 / a = 向き / r = 大きさ / h = 開き */
const SWFX = { arc: 0, thrust: 1, ring: 2, bolt: 3, glow: 4, beam: 5, spike: 6, ore: 7, wave: 8, whip: 9, sky: 10, cone: 11, splash: 12, shard: 13, row: 14, slam: 15 };
const swFx = { x: new Float32Array(SW_FX_MAX), y: new Float32Array(SW_FX_MAX), x1: new Float32Array(SW_FX_MAX), y1: new Float32Array(SW_FX_MAX),
  a: new Float32Array(SW_FX_MAX), r: new Float32Array(SW_FX_MAX), h: new Float32Array(SW_FX_MAX), side: new Int8Array(SW_FX_MAX), at: new Float64Array(SW_FX_MAX).fill(-1e9),
  dur: new Float32Array(SW_FX_MAX), typ: new Uint8Array(SW_FX_MAX), si: new Uint8Array(SW_FX_MAX), head: 0, last: -1e9 };
const SW_FX_MS = 1200;   // いちばん長い見た目
const swChain = new Int32Array(16);
const swSegMem = new Int32Array(192);
const swPickCells = new Int32Array(24);
const swPick = { i: -1, d: 0, far: -1, fd: 0 };   // 当てたブロックのうち いちばん近い / 遠いもの
let swHitN = 0;   // いまの攻撃で当たった数

function swFxAdd(typ, si, x, y, a, r, dur, now, side, x1, y1, h){
  const F = swFx, k = F.head;
  F.head = (k + 1) % SW_FX_MAX;
  F.typ[k] = typ; F.si[k] = si; F.x[k] = x; F.y[k] = y; F.a[k] = a || 0; F.r[k] = r; F.dur[k] = dur; F.at[k] = F.last = now;
  F.side[k] = side || 1; F.x1[k] = x1 || 0; F.y1[k] = y1 || 0; F.h[k] = h || 0;
}
function swordClear(){
  swShots.live.fill(0); swShots.n = 0; swShots.mem.fill(-1);
  for (let k = 0; k < SW_ZONE_MAX; k++) if (swZones.live[k] && swZones.cell[k] >= 0 && swZones.mode[k] === ZM.burn) SW_BURNING[swZones.cell[k]] = 0;
  swZones.live.fill(0); swZones.n = 0;
  swLater.live.fill(0); swLater.n = 0;
  swFx.at.fill(-1e9); swFx.last = -1e9;
  swCd.fill(0); swAt.fill(-1e9); swBurst.fill(0); swHide.fill(0); swChargeAt.fill(-1e9);
}

/* ---------- 激レア鉱石を砕いた (game/drill.js の breakBlock から) ---------- */
function oreBroke(si, x, y, now){
  const s = SWORD_LIST[si];
  if (!s) return;
  sword.ores++;
  spawnGemDrop(x, y, 0, now, DROP_SWORD + si);   // 宝石と同じく上へ跳ね上がる (game/drops.js)
  swFxAdd(SWFX.ore, si, x, y, 0, BS * 1.5, 1000, now);
  gemFxAdd(GEM_FX.shine, x, y, 30, now, 700);
  if (!state.fxLow) for (let q = 0; q < 3; q++) spawnSparks(x, y, s.tier ? MAT_ID.crystal : MAT_ID.cloud, now, q * 2.094);
  hitPunch(x, y, 1.8);
  hitShake(x, y, 0.6, now);
  sfxAt("crystal/chip", x, y, 0.9, 0.9);
  sfxAt("discover", x, y, 0.9, 1.05, 0.06);
  sfxAt("awaken", x, y, 0.55, 1.2, 0.14);
}

/* 秘宝を拾った (game/drops.js の dropColAdd から。積み荷ではなく持ち物 state.swords へ・積載量を使わない) */
function swordGot(si, n, x, y, now){
  const k = SWORD_KEYS[si];
  if (!k) return n;
  const st0 = swordStar(k), first = swordHave(k) === 0;
  state.swords[k] = swordHave(k) + n;
  sword.got += n;
  const up = !first && swordStar(k) !== st0;
  // はじめての秘宝: 自機の秘宝の枠が空いていれば、そのまま付ける (付け替えは装備画面で)
  if (first && swordFreeSlot("main") >= 0) swordPut(k, "main");
  panelDirty = true;
  swFxAdd(SWFX.ore, si, x, y, 0, BS * 1.8, 1000, now);
  gemFxAdd(GEM_FX.shine, x, y, 34, now, 760);
  if (typeof swordGetCard === "function") swordGetCard(SWORDS[k], n, up);   // 画面のまん中の札 (ui/sword.js)
  hitPunch(x, y, 1);
  sfx("pickup_rare", 1, 1.15);
  sfx("awaken", 0.6, 1.05, 0, 0.06);
  sfx("blade/swing", 0.7, 0.8, 0, 0.16);
  return n;
}

/* ---------- 威力 ---------- */
// 付けている船のいちばん強い武器 (無ければ段ごとの下限 × 自機のレベル) × pct % × ★。1 以上の整数
const swordDmg = (c, s) => Math.max(1, Math.round(Math.max(gemRef(c), lvDmg(SW_TIER_BASE[s.tier])) * swordPct(s) / 100));
const swPart = (dmg, pct) => Math.max(1, Math.round(dmg * pct / 100));

/* ---------- 当てる (呼ぶ前に hitOwn = 船の番号) ---------- */
function swDmg1(s, i, dmg, now){
  damageBlock(i, cellDmg(dmg, i, s.pierce), now, s.popO);
  swHitN++; sword.hits++; sword.fired[s.i]++;
}
// (x, y) のまわり r に触れたブロック全部に 1 回。mem = 当てたことのあるセルの並び (省くと見ない)。近い/遠いブロックは swPick
function swCircle(s, x, y, r, dmg, now, mem, m0){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r), r2 = r * r;
  let n = 0;
  swPick.i = -1; swPick.d = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS), d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
    if (d2 > r2) continue;
    const i = gy * D + gx;
    if (mem){
      let seen = false;
      for (let q = 0; q < SW_HIT_MEM; q++) if (mem[m0 + q] === i){ seen = true; break; }
      if (seen) continue;
      for (let q = SW_HIT_MEM - 1; q > 0; q--) mem[m0 + q] = mem[m0 + q - 1];
      mem[m0] = i;
    }
    if (d2 < swPick.d){ swPick.d = d2; swPick.i = i; }
    swDmg1(s, i, dmg, now);
    n++;
  }
  return n;
}
// 扇の帯: (x, y) から r0〜r1 の距離・向き a から ±half (π 以上ならまわり全部) のブロックに 1 回。fz = 凍らせる数 (近い順ではなく、見つけた順)
function swSector(s, x, y, r0, r1, a, half, dmg, now, fz){
  const gx0 = w2g(x - r1 - BS), gx1 = w2g(x + r1 + BS), gy0 = w2g(y - r1 - BS), gy1 = w2g(y + r1 + BS), hb = BS * 0.5;
  let n = 0;
  swPick.i = swPick.far = -1; swPick.d = Infinity; swPick.fd = -1;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const cx = g2w(gx) + hb, cy = g2w(gy) + hb, dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy);
    if (d > r1 + hb || d < r0 - hb) continue;
    if (half < Math.PI){
      let da = Math.atan2(dy, dx) - a;
      da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(da) > half + Math.atan2(hb, Math.max(d, 1))) continue;
    }
    const i = gy * D + gx;
    if (d < swPick.d){ swPick.d = d; swPick.i = i; }
    if (d > swPick.fd){ swPick.fd = d; swPick.far = i; }
    if (fz && n < fz){ freezeCell(i, s.freeze || 2); sword.freezes++; }
    swDmg1(s, i, dmg, now);
    n++;
  }
  return n;
}
// 線分 (x0, y0)→(x1, y1) の太さ w に触れたブロックに、近い順に max 個まで 1 回。最後に当てたセルは swPick.far
function swSeg(s, x0, y0, x1, y1, w, dmg, now, max){
  const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / (BS * 0.4))), r = w * 0.5, r2 = r * r;
  let n = 0, m = 0;
  swPick.far = -1;
  for (let q = 0; q <= steps && n < max; q++){
    const px = x0 + (x1 - x0) * q / steps, py = y0 + (y1 - y0) * q / steps;
    const gx0 = w2g(px - r), gx1 = w2g(px + r), gy0 = w2g(py - r), gy1 = w2g(py + r);
    for (let gy = gy0; gy <= gy1 && n < max; gy++) for (let gx = gx0; gx <= gx1 && n < max; gx++){
      if (!blockAlive(gx, gy)) continue;
      const bx = g2w(gx), by = g2w(gy), cx = clamp(px, bx, bx + BS), cy = clamp(py, by, by + BS);
      if ((px - cx) * (px - cx) + (py - cy) * (py - cy) > r2) continue;
      const i = gy * D + gx;
      let seen = false;
      for (let k = 0; k < m; k++) if (swSegMem[k] === i){ seen = true; break; }
      if (seen) continue;
      if (m < swSegMem.length) swSegMem[m++] = i;
      swPick.far = i;
      swDmg1(s, i, dmg, now);
      n++;
    }
  }
  return n;
}
// (x, y) から r 以内で、まだ跳んでいない生きたブロック (swChain の先頭 n 個は除く。いちばん近いもの。無ければ −1)
function swNearFree(x, y, r, n){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r);
  let best = -1, bd = r * r;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    let used = false;
    for (let q = 0; q < n; q++) if (swChain[q] === j){ used = true; break; }
    if (used) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d = dx * dx + dy * dy;
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}
// 届く所で ばらばらに n 個のブロックを選ぶ (swPickCells に書く。同じブロックは選ばない)。選べた数
function swPickN(x, y, range, n){
  let got = 0;
  for (let t = 0; t < n * 3 && got < n; t++){
    const j = gemPickCell(x, y, range);
    if (j < 0) continue;
    let dup = false;
    for (let q = 0; q < got; q++) if (swPickCells[q] === j){ dup = true; break; }
    if (!dup) swPickCells[got++] = j;
  }
  return got;
}
// 外向き (空の側) の向き
const swUpX = (x, y) => x / (Math.hypot(x, y) || 1), swUpY = (x, y) => y / (Math.hypot(x, y) || 1);

/* ---------- 足す ---------- */
function swShotAdd(c, s, mode, x, y, a, speed, range, r, dmg, pierce, bot){
  const S = swShots, k = S.head;
  S.head = (k + 1) % SW_SHOT_MAX;
  if (!S.live[k]) S.n++;
  S.x[k] = x; S.y[k] = y; S.vx[k] = Math.cos(a) * speed; S.vy[k] = Math.sin(a) * speed; S.a[k] = a;
  S.left[k] = range; S.t[k] = 0; S.dmg[k] = dmg; S.own[k] = c.id; S.si[k] = s.i; S.mode[k] = mode; S.r[k] = r;
  S.pierce[k] = Math.max(1, Math.min(255, pierce)); S.gen[k] = 0; S.bot[k] = bot ? 1 : 0; S.ax[k] = x; S.ay[k] = y; S.p1[k] = S.p2[k] = 0; S.ph[k] = 0;
  S.tg[k] = -1; S.col[k] = 0; S.live[k] = 1;
  S.mem.fill(-1, k * SW_HIT_MEM, (k + 1) * SW_HIT_MEM);
  sword.shots++;
  return k;
}
function swZoneAdd(c, s, mode, x, y, r, life, per, dmg, bot){
  const Z = swZones, k = Z.head;
  Z.head = (k + 1) % SW_ZONE_MAX;
  if (Z.live[k]){ if (Z.cell[k] >= 0 && Z.mode[k] === ZM.burn) SW_BURNING[Z.cell[k]] = 0; } else Z.n++;
  Z.x[k] = x; Z.y[k] = y; Z.vx[k] = Z.vy[k] = 0; Z.r[k] = r; Z.left[k] = Z.life[k] = life; Z.per[k] = per; Z.tick[k] = per * 0.5;
  Z.dmg[k] = dmg; Z.own[k] = c.id; Z.si[k] = s.i; Z.mode[k] = mode; Z.bot[k] = bot ? 1 : 0; Z.p1[k] = Z.p2[k] = 0; Z.cell[k] = -1; Z.gen[k] = 0; Z.live[k] = 1;
  sword.zones++;
  return k;
}
function swLaterAdd(c, s, kind, x, y, at, r, dmg, now, bot){
  const L = swLater, k = L.head;
  L.head = (k + 1) % SW_LATER_MAX;
  if (!L.live[k]) L.n++;
  L.kind[k] = kind; L.x[k] = x; L.y[k] = y; L.at[k] = at; L.t0[k] = now; L.r[k] = r; L.r0[k] = 0; L.a[k] = 0; L.half[k] = Math.PI;
  L.dmg[k] = dmg; L.own[k] = c.id; L.si[k] = s.i; L.bot[k] = bot ? 1 : 0; L.fz[k] = 0; L.cell[k] = -1; L.x1[k] = L.y1[k] = 0; L.live[k] = 1;
  sword.laters++;
  return k;
}
function swZoneDie(k){
  const Z = swZones;
  if (!Z.live[k]) return;
  Z.live[k] = 0; Z.n--;
  if (Z.cell[k] >= 0 && Z.mode[k] === ZM.burn) SW_BURNING[Z.cell[k]] = 0;
}
// 船 c の秘宝 si の、mode の飛ぶものがいくつあるか
function swShotCount(id, si, mode){ let n = 0; for (let k = 0; k < SW_SHOT_MAX; k++) if (swShots.live[k] && swShots.own[k] === id && swShots.si[k] === si && swShots.mode[k] === mode) n++; return n; }

/* ---------- 秘宝ごとの攻撃 ----------
   SW_ACT[キー](c, s, a, ti, dmg, now): c = 船 / a = 狙う向き / ti = 狙うセル (いちばん近いブロック) / dmg = 威力。
   その場で当てたものは swHitN に数える (呼んだ swordStep が c.work())。音は SW_SND */
const SW_ACT = {
  /* ----- 空のレアな雲 ----- */
  rainbow(c, s, a, ti, dmg, now){   // 虹の矢: 当たると七色の小さな矢に分かれて扇に飛ぶ
    const b = c.body;
    swShotAdd(c, s, SM.line, b.x + Math.cos(a) * BS * 0.6, b.y + Math.sin(a) * BS * 0.6, a, s.speed, s.reach * 1.3, BS * 0.4, dmg, 1, 0);
  },
  thunder(c, s, a, ti, dmg, now){   // 雷鼓: 届く所のブロックに雷を落とす (少し前に印)
    const b = c.body, n = swPickN(b.x, b.y, s.reach, s.n);
    if (!n){ swPickCells[0] = ti; }
    for (let q = 0; q < Math.max(1, n); q++){
      const j = swPickCells[q], x = gemCX(j), y = gemCY(j);
      swLaterAdd(c, s, LK.circle, x, y, now + s.ms + q * 110, BS * s.r, dmg, now, 0);
    }
  },
  rain(c, s, a, ti, dmg, now){   // 雨雲の傘: 狙ったブロックの空の側に雨雲を浮かべ、雨粒を降らせる
    const x = gemCX(ti), y = gemCY(ti), ux = swUpX(x, y), uy = swUpY(x, y);
    for (let q = 0; q < s.n; q++){   // (段が上がると雨雲が増え、横に並ぶ)
      const off = (q - (s.n - 1) / 2) * BS * s.w * 1.7;
      const k = swZoneAdd(c, s, ZM.rain, x + ux * BS * 4.2 - uy * off, y + uy * BS * 4.2 + ux * off, BS * s.w, s.sec, s.gap, swPart(dmg, 100), 1);
      swZones.p1[k] = Math.atan2(-uy, -ux);   // 降る向き
    }
  },
  whirl(c, s, a, ti, dmg, now){   // 旋風の扇: 竜巻が前へ走り、触れたブロックを削り続ける
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると竜巻が増え、扇に走る)
      const aa = a + (q - (s.n - 1) / 2) * 0.34;
      const k = swZoneAdd(c, s, ZM.tornado, b.x + Math.cos(aa) * BS * 1.2, b.y + Math.sin(aa) * BS * 1.2, BS * s.r, s.sec, 1 / s.tick, dmg, 1);
      swZones.vx[k] = Math.cos(aa) * s.speed; swZones.vy[k] = Math.sin(aa) * s.speed;
    }
  },
  cotton(c, s, a, ti, dmg, now){   // 綿雲の杖: 跳ね返る綿玉
    const b = c.body;
    for (let q = 0; q < s.n; q++){
      const aa = a + (q - (s.n - 1) / 2) * 0.28;
      swShotAdd(c, s, SM.bounce, b.x + Math.cos(aa) * BS * 0.6, b.y + Math.sin(aa) * BS * 0.6, aa, s.speed, BS * 16, BS * s.r * 0.6, dmg, s.bounce + 1, 0);
    }
  },
  dawn(c, s, a, ti, dmg, now){   // 茜の手鏡: 光線が扇に動いて薙ぎ払う
    const b = c.body, side = swSide[swH], k = swZoneAdd(c, s, ZM.sweep, b.x, b.y, s.reach * 1.15, s.sec, s.tick, dmg, 0);
    swZones.p1[k] = a - s.arc * side; swZones.p2[k] = a + s.arc * side;
  },
  stardust(c, s, a, ti, dmg, now){   // 星屑のワンド: 星屑が空へ舞い上がり、落ちて弾ける
    const b = c.body, ux = swUpX(b.x, b.y), uy = swUpY(b.x, b.y);
    for (let q = 0; q < s.n; q++){
      const f = (q / (s.n - 1) - 0.5) * 2, vx = Math.cos(a) * 170 + ux * 230 + -uy * f * 150, vy = Math.sin(a) * 170 + uy * 230 + ux * f * 150;
      const k = swShotAdd(c, s, SM.fall, b.x, b.y, Math.atan2(vy, vx), Math.hypot(vx, vy) * (0.85 + Math.random() * 0.3), 2.6, BS * 0.32, dmg, 1, 0);
      swShots.col[k] = q;
    }
  },
  hail(c, s, a, ti, dmg, now){   // 雹のスリング: 続けて雹を撃つ (残りは swordStep が連射する)
    swBurst[swH] = s.n; swBurstT[swH] = 0; swBurstSi[swH] = s.i;
  },
  scale(c, s, a, ti, dmg, now){   // 鱗雲の円盤: 円盤が機体のまわりを回る (回っている間は出さない)
    if (swShotCount(c.id, s.i, SM.orbit)) return;
    const b = c.body;
    for (let q = 0; q < s.n; q++){
      const k = swShotAdd(c, s, SM.orbit, b.x, b.y, 0, 0, s.sec, BS * 0.55, dmg, 255, 0);
      swShots.p1[k] = a + q * Math.PI * 2 / s.n;
    }
  },
  plume(c, s, a, ti, dmg, now){   // 彩雲の羽根: 羽根がそれぞれのブロックを追いかける
    const b = c.body, n = swPickN(b.x, b.y, s.reach, s.n);
    for (let q = 0; q < s.n; q++){
      const k = swShotAdd(c, s, SM.home, b.x, b.y, a + (q / (s.n - 1) - 0.5) * 2.2, s.speed, 2.6, BS * 0.32, dmg, s.pierceN, 0);
      swShots.tg[k] = n ? swPickCells[q % n] : ti; swShots.col[k] = q;
    }
  },

  /* ----- 浅い層 ----- */
  icespear(c, s, a, ti, dmg, now){   // 氷の槍: まっすぐ貫き、当たったブロックを凍らせる
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると槍が増え、少し開いて飛ぶ)
      const aa = a + (q - (s.n - 1) / 2) * 0.13;
      swShotAdd(c, s, SM.line, b.x + Math.cos(aa) * BS * 0.8, b.y + Math.sin(aa) * BS * 0.8, aa, s.speed, s.reach * 1.5, BS * 0.42, dmg, s.pierceN, 0);
    }
    swHide[swH] = now + 260;
  },
  fireaxe(c, s, a, ti, dmg, now){   // 炎の斧: 振り下ろした前の扇。いちばん近いブロックに火が付き、となりへ燃え広がる
    const b = c.body;
    if (swSector(s, b.x, b.y, 0, s.reach, a, s.arc, dmg, now) && swPick.i >= 0) swIgnite(c, s, swPick.i, swPart(dmg, s.burnPct), 0);
    swFxAdd(SWFX.arc, s.i, b.x, b.y, a, s.reach, 280, now, swSide[swH], 0, 0, s.arc);
  },
  maul(c, s, a, ti, dmg, now){   // 大地の戦槌: たたきつけ、衝撃波が輪になって広がる
    const b = c.body, x = b.x + Math.cos(a) * s.reach * 0.7, y = b.y + Math.sin(a) * s.reach * 0.7;
    swCircle(s, x, y, BS * 1.05, dmg, now);
    for (let q = 1; q <= s.waves; q++){
      const k = swLaterAdd(c, s, LK.sector, x, y, now + q * s.gapMs, BS * (q + 1.1), swPart(dmg, s.wavePct), now, 0);
      swLater.r0[k] = BS * (q + 0.1);
    }
    swFxAdd(SWFX.slam, s.i, x, y, a, BS * 1.4, 420, now);
    hitShake(x, y, c.id ? 0 : 0.35, now);
  },
  trident(c, s, a, ti, dmg, now){   // 水の三叉槍: 三つ又で突き、突いた先から水が噴き上がる
    const b = c.body;
    for (let p = 0; p < s.prongs; p++){   // (段が上がると穂先が増える)
      const aa = a + (p - (s.prongs - 1) / 2) * s.spread, x1 = b.x + Math.cos(aa) * s.reach, y1 = b.y + Math.sin(aa) * s.reach;
      swSeg(s, b.x, b.y, x1, y1, BS * 0.7, dmg, now, 2);
      if (swPick.far >= 0){
        const j = swPick.far;
        const k = swLaterAdd(c, s, LK.circle, gemCX(j), gemCY(j), now + 140, BS * 0.75, swPart(dmg, s.spoutPct), now, 0);
        swLater.a[k] = Math.atan2(gemCY(j), gemCX(j));
      }
      swFxAdd(SWFX.thrust, s.i, b.x, b.y, aa, s.reach, 240, now);
    }
  },
  whip(c, s, a, ti, dmg, now){   // 茨の鞭: しなる鞭の弧に沿って打ち、先で鋭く鳴る
    const b = c.body, R = s.reach;
    for (let l = 0; l < s.lash; l++){   // (段が上がると鞭が増える: 左右へ交互に、外へ大きくしなる)
      const side = swSide[swH] * (l % 2 ? -1 : 1), bend = 0.45 + (l >> 1) * 0.32, aa = a + (l ? (l % 2 ? -1 : 1) * 0.12 * ((l + 1) >> 1) : 0);
      const ca = Math.cos(aa), sa = Math.sin(aa);
      const cx = b.x + ca * R * 0.5 - sa * side * R * bend, cy = b.y + sa * R * 0.5 + ca * side * R * bend, tx = b.x + ca * R, ty = b.y + sa * R;
      let m = 0;
      for (let q = 1; q <= s.seg; q++){
        const t = q / s.seg, u = 1 - t, px = u * u * b.x + 2 * u * t * cx + t * t * tx, py = u * u * b.y + 2 * u * t * cy + t * t * ty;
        const gx = w2g(px), gy = w2g(py);
        if (!blockAlive(gx, gy)) continue;
        const i = gy * D + gx;
        let seen = false;
        for (let k = 0; k < m; k++) if (swSegMem[k] === i){ seen = true; break; }
        if (seen) continue;
        swSegMem[m++] = i;
        swDmg1(s, i, q === s.seg ? swPart(dmg, s.tipK * 100) : dmg, now);
      }
      swFxAdd(SWFX.whip, s.i, b.x, b.y, aa, R, 300, now, side, cx, cy);
    }
  },
  scythe(c, s, a, ti, dmg, now){   // 砂の大鎌: まわりをぐるりと刈り取る
    const b = c.body;
    swSector(s, b.x, b.y, BS * s.r0, s.reach, a, s.arc, dmg, now);
    swFxAdd(SWFX.arc, s.i, b.x, b.y, a, s.reach, 360, now, swSide[swH], 0, 0, s.arc);
    for (let q = 1; q < s.spins; q++){   // (段が上がると続けて刈る: 少しずつ回りながら)
      const k = swLaterAdd(c, s, LK.sector, b.x, b.y, now + q * 130, s.reach, dmg, now, 0);
      swLater.r0[k] = BS * s.r0; swLater.a[k] = a + q * swSide[swH] * 1.2; swLater.half[k] = s.arc;
    }
  },
  gauntlet(c, s, a, ti, dmg, now){   // 雷の手甲: 拳の連打。何発かに 1 回、拳の先に雷が落ちる
    const b = c.body, x1 = b.x + Math.cos(a) * s.reach, y1 = b.y + Math.sin(a) * s.reach;
    swSeg(s, b.x, b.y, x1, y1, BS * 0.7, dmg, now, 1);
    swFxAdd(SWFX.thrust, s.i, b.x, b.y, a, s.reach, 140, now);
    if (++swCnt[swH] % s.every === 0){
      const j = swPick.far >= 0 ? swPick.far : ti, x = gemCX(j), y = gemCY(j);
      swLaterAdd(c, s, LK.circle, x, y, now + 60, BS * s.boltR, swPart(dmg, s.boltPct), now, 0);
      // (段が上がると雷が増え、拳の先のまわりにも落ちる)
      const m = s.bolts > 1 ? swPickN(x, y, BS * 3, s.bolts - 1) : 0;
      for (let q = 0; q < m; q++) swLaterAdd(c, s, LK.circle, gemCX(swPickCells[q]), gemCY(swPickCells[q]), now + 110 + q * 60, BS * s.boltR, swPart(dmg, s.boltPct), now, 0);
    }
  },
  dart(c, s, a, ti, dmg, now){   // 毒の吹き矢: 刺さった針がまわりを蝕み続ける
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると針が増える)
      const aa = a + (q - (s.n - 1) / 2) * 0.1;
      swShotAdd(c, s, SM.line, b.x + Math.cos(aa) * BS * 0.6, b.y + Math.sin(aa) * BS * 0.6, aa, s.speed, s.reach * 1.3, BS * 0.3, dmg, 1, 0);
    }
  },
  pendulum(c, s, a, ti, dmg, now){   // 琥珀の振り子: 振り子の刃が前を行ったり来たり
    const b = c.body, id = swH;
    swPh[id] = (swPh[id] + Math.PI / 3) % (Math.PI * 2);
    const aa = a + Math.sin(swPh[id]) * s.swing;
    swA[id] = aa;
    swCircle(s, b.x + Math.cos(aa) * s.reach * 0.85, b.y + Math.sin(aa) * s.reach * 0.85, BS * s.r, dmg, now);
    if (s.blades > 1){   // (段が上がると、反対の位相で 2 枚目の刃が振れる)
      const a2 = a - Math.sin(swPh[id]) * s.swing, x2 = b.x + Math.cos(a2) * s.reach * 0.85, y2 = b.y + Math.sin(a2) * s.reach * 0.85;
      swCircle(s, x2, y2, BS * s.r, dmg, now);
      swFxAdd(SWFX.glow, s.i, x2, y2, 0, BS * s.r * 1.2, 160, now);
    }
  },
  shuriken(c, s, a, ti, dmg, now){   // 風の手裏剣: 扇に投げ、壁で跳ね返る
    const b = c.body;
    for (let q = 0; q < s.n; q++) swShotAdd(c, s, SM.bounce, b.x, b.y, a + (q - (s.n - 1) / 2) * s.spread, s.speed, BS * 12, BS * 0.36, dmg, s.bounce + 1, 0);
  },

  /* ----- 深い層 ----- */
  magmablade(c, s, a, ti, dmg, now){   // 溶岩の大剣: 大きく薙ぎ、斬った所に溶岩の溜まりが残る
    const b = c.body;
    if (swSector(s, b.x, b.y, 0, s.reach, a, s.arc, dmg, now)){
      const i0 = swPick.i, i1 = swPick.far, pd = swPart(dmg, s.poolPct);
      let made = 0;
      if (i0 >= 0){ swZoneAdd(c, s, ZM.pool, gemCX(i0), gemCY(i0), BS * s.r, s.sec, 0.33, pd, 1); made++; }
      if (i1 >= 0 && i1 !== i0 && made < s.pools){ swZoneAdd(c, s, ZM.pool, gemCX(i1), gemCY(i1), BS * s.r, s.sec, 0.33, pd, 1); made++; }
      // (段が上がると溜まりが増え、斬った届く所に散らばる)
      const m = made < s.pools ? swPickN(b.x, b.y, s.reach, s.pools - made) : 0;
      for (let q = 0; q < m; q++) swZoneAdd(c, s, ZM.pool, gemCX(swPickCells[q]), gemCY(swPickCells[q]), BS * s.r, s.sec, 0.33, pd, 1);
    }
    swFxAdd(SWFX.arc, s.i, b.x, b.y, a, s.reach, 340, now, swSide[swH], 0, 0, s.arc);
  },
  thunderstaff(c, s, a, ti, dmg, now){   // 雷霆の杖: 雷がブロックからブロックへ連鎖して跳ぶ
    const b = c.body;
    let px = b.x + Math.cos(a) * BS, py = b.y + Math.sin(a) * BS, d = dmg, n = 0, j = ti;
    for (let h = 0; h <= s.hops && j >= 0; h++){
      swChain[n++] = j;
      const jx = gemCX(j), jy = gemCY(j);
      swDmg1(s, j, d, now);
      swFxAdd(SWFX.bolt, s.i, px, py, 0, 0, 300, now, 1, jx, jy);
      px = jx; py = jy; d = Math.max(1, Math.round(d * s.fall));
      if (h) sword.chains++;
      j = n < swChain.length ? swNearFree(px, py, s.hop * BS, n) : -1;
    }
  },
  anchor(c, s, a, ti, dmg, now){   // 重力の錨: 投げた錨が止まった所に重力の渦
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると錨が増え、扇に飛んでそれぞれ渦を作る)
      const aa = a + (q - (s.n - 1) / 2) * 0.42;
      swShotAdd(c, s, SM.line, b.x, b.y, aa, s.speed, s.reach * 1.2, BS * 0.5, dmg, 1, 0);
    }
    swHide[swH] = now + 3000;   // (錨が飛んでいる間は手から消える: 渦ができたら戻る)
  },
  crossbow(c, s, a, ti, dmg, now){   // 玻璃の弩: 貫く矢。通ったあとから結晶のとげが生える
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると矢が増える)
      const aa = a + (q - (s.n - 1) / 2) * 0.11;
      swShotAdd(c, s, SM.line, b.x + Math.cos(aa) * BS * 0.6, b.y + Math.sin(aa) * BS * 0.6, aa, s.speed, s.reach * 1.3, BS * 0.34, dmg, s.pierceN, 0);
    }
  },
  kusari(c, s, a, ti, dmg, now){   // 鎖鎌: 鎌を投げ、先で回して引き戻す (行きも帰りも当たる)
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると鎌が増え、扇に飛ぶ)
      const aa = a + (q - (s.n - 1) / 2) * 0.38;
      swShotAdd(c, s, SM.ret, b.x, b.y, aa, s.speed, s.reach, BS * s.r, dmg, 255, 0);
    }
    swHide[swH] = now + 3000;
  },
  harp(c, s, a, ti, dmg, now){   // 響きの竪琴: 音の波が扇に広がり、ブロックを抜けて奥まで響く
    const b = c.body;
    for (let q = 1; q <= s.waves; q++){
      const k = swLaterAdd(c, s, LK.sector, b.x, b.y, now + q * s.gapMs, BS * (q * 0.85 + 0.6), dmg, now, 0);
      swLater.r0[k] = BS * (q * 0.85 - 0.25); swLater.a[k] = a; swLater.half[k] = s.half;
    }
  },
  shield(c, s, a, ti, dmg, now){   // 鏡の大盾: 盾を押し出し、前の横一列を 1 列ずつ押し潰す
    const b = c.body, ca = Math.cos(a), sa = Math.sin(a), w = BS * s.w * 0.5;
    for (let q = 0; q < s.rows; q++){
      const d = BS * (1 + q * 0.95), x = b.x + ca * d, y = b.y + sa * d;
      const k = swLaterAdd(c, s, LK.seg, x - sa * w, y + ca * w, now + q * s.gapMs, BS, swPart(dmg, Math.max(40, 100 - q * 15)), now, 0);
      swLater.x1[k] = x + sa * w; swLater.y1[k] = y - ca * w; swLater.a[k] = a;
    }
  },
  flask(c, s, a, ti, dmg, now){   // 酸のフラスコ: 投げたフラスコが割れ、酸が星の中心へ溶かし進む
    const b = c.body, ux = swUpX(b.x, b.y), uy = swUpY(b.x, b.y), vx = Math.cos(a) * s.speed + ux * 140, vy = Math.sin(a) * s.speed + uy * 140;
    swShotAdd(c, s, SM.fall, b.x, b.y, Math.atan2(vy, vx), Math.hypot(vx, vy), 2.4, BS * 0.4, dmg, 1, 0);
    swHide[swH] = now + 2400;
  },
  twinblade(c, s, a, ti, dmg, now){   // 磁鉄の双剣: 二本の剣が前の一点で渦を巻き、戻ってくる
    const b = c.body, cx = b.x + Math.cos(a) * BS * s.dist, cy = b.y + Math.sin(a) * BS * s.dist;
    for (let q = 0; q < s.blades; q++){   // (段が上がると剣が増え、同じ渦を巻く)
      const k = swShotAdd(c, s, SM.swirl, b.x, b.y, a + (q % 2 ? 0.5 : -0.5) * (1 + (q >> 1) * 0.7), s.speed, 6, BS * 0.6, dmg, 255, 0);
      swShots.ax[k] = cx; swShots.ay[k] = cy; swShots.p1[k] = q * Math.PI * 2 / s.blades; swShots.col[k] = q % 2;
    }
    swHide[swH] = now + 4000;
  },
  hourglass(c, s, a, ti, dmg, now){   // 時の砂時計: まわりのブロックに傷を刻み、少しあとに まとめて爆ぜる
    const b = c.body, n = swPickN(b.x, b.y, s.reach, s.n);
    if (!n){ swPickCells[0] = ti; }
    for (let q = 0; q < Math.max(1, n); q++){
      const j = swPickCells[q];
      swDmg1(s, j, dmg, now);
      const k = swLaterAdd(c, s, LK.cell, gemCX(j), gemCY(j), now + s.ms, BS * 0.6, swPart(dmg, s.k * 100), now, 1);
      swLater.cell[k] = j;
    }
  },

  /* ----- 地底 ----- */
  skyspear(c, s, a, ti, dmg, now){   // 天槍: 空から光の槍が何本も降ってくる
    const b = c.body, n = swPickN(b.x, b.y, s.reach, s.n);
    if (!n){ swPickCells[0] = ti; }
    for (let q = 0; q < Math.max(1, n); q++){
      const j = swPickCells[q], x = gemCX(j), y = gemCY(j), ux = swUpX(x, y), uy = swUpY(x, y), h = BS * (s.high + q * 1.6);
      swShotAdd(c, s, SM.line, x + ux * h, y + uy * h, Math.atan2(-uy, -ux), s.speed, h + BS * 3, BS * 0.42, dmg, s.pierceN, 0);
    }
  },
  voidscythe(c, s, a, ti, dmg, now){   // 黒曜の大鎌: 斬った跡が裂け目になり、まわりを呑み込み続ける
    const b = c.body;
    swSector(s, b.x, b.y, 0, s.reach, a, s.arc, dmg, now);
    for (let q = 0; q < s.n; q++){   // (段が上がると裂け目が増え、斬った弧に並ぶ)
      const aa = a + (q - (s.n - 1) / 2) * s.arc * 0.55, x = b.x + Math.cos(aa) * s.reach * 0.75, y = b.y + Math.sin(aa) * s.reach * 0.75;
      const k = swZoneAdd(c, s, ZM.rift, x, y, BS * 0.65, s.sec, 1 / s.tick, swPart(dmg, s.riftPct), 1);
      swZones.p1[k] = aa + Math.PI / 2; swZones.p2[k] = s.len * BS * 0.5;
    }
    swFxAdd(SWFX.arc, s.i, b.x, b.y, a, s.reach, 380, now, swSide[swH], 0, 0, s.arc);
  },
  sunstaff(c, s, a, ti, dmg, now){   // 太陽の錫杖: 機体の前に小さな太陽が灯り、まわりを焼く
    // 灯っている太陽は灯し直す。段が上がると太陽が増え、機体の前に並ぶ (gen = 並びの番号)
    let have = 0;
    const Z = swZones;
    for (let k = 0; k < SW_ZONE_MAX; k++){
      if (!Z.live[k] || Z.own[k] !== c.id || Z.si[k] !== s.i || Z.mode[k] !== ZM.sun) continue;
      Z.left[k] = Z.life[k] = s.sec; Z.dmg[k] = dmg; Z.r[k] = BS * s.r; Z.per[k] = 1 / s.tick;
      have |= 1 << Z.gen[k];
    }
    for (let q = 0; q < s.n; q++){
      if (have & (1 << q)) continue;
      const k = swZoneAdd(c, s, ZM.sun, c.body.x, c.body.y, BS * s.r, s.sec, 1 / s.tick, dmg, 1);
      Z.gen[k] = q;
    }
  },
  meteor(c, s, a, ti, dmg, now){   // 流星錘: 空から隕石を落とす
    // (段が上がると隕石が増え、届く所のほかのブロックにも降る)
    const b = c.body, m = s.n > 1 ? swPickN(b.x, b.y, s.reach, s.n - 1) : 0;
    for (let q = 0; q < s.n; q++){
      const j = q && m ? swPickCells[(q - 1) % m] : ti;
      const x = gemCX(j), y = gemCY(j), ux = swUpX(x, y), uy = swUpY(x, y), h = BS * (s.high + q * 1.5), side = swSide[swH] * BS * 3 * (q % 2 ? -1 : 1);
      const sx = x + ux * h - uy * side, sy = y + uy * h + ux * side;
      swShotAdd(c, s, SM.line, sx, sy, Math.atan2(y - sy, x - sx), s.speed, h * 1.3, BS * 0.6, dmg, 1, 0);
    }
  },
  horn(c, s, a, ti, dmg, now){   // 氷竜の角笛: 吹雪を何度も吹きつけ、扇の中を凍らせる
    const b = c.body;
    for (let q = 0; q < s.puffs; q++){
      const k = swLaterAdd(c, s, LK.sector, b.x, b.y, now + q * s.gapMs, s.reach, dmg, now, 0);
      swLater.a[k] = a; swLater.half[k] = s.half; swLater.fz[k] = q ? 0 : s.maxFreeze;
    }
  },
  cannon(c, s, a, ti, dmg, now){   // 光の大砲: 力を溜めて、極太の光線を撃つ
    swChargeAt[swH] = now;
    for (let q = 0; q < s.n; q++){   // (段が上がると光線が増え、扇に撃つ)
      const k = swLaterAdd(c, s, LK.beam, 0, 0, now + s.charge + q * 70, BS * s.len, dmg, now, 0);
      swLater.r0[k] = BS * s.w; swLater.a[k] = a + (q % 2 ? 1 : -1) * ((q + 1) >> 1) * 0.24;
    }
  },
  narwhal(c, s, a, ti, dmg, now){   // 螺旋の角槍: 螺旋を描いて飛び、通った所を穿つ
    const b = c.body;
    for (let q = 0; q < s.n; q++){   // (段が上がると螺旋が増え、同じ芯のまわりを位相をずらして回る)
      const k = swShotAdd(c, s, SM.spiral, b.x, b.y, a, s.speed, BS * s.range, BS * 0.48, dmg, s.pierceN, 0);
      swShots.p1[k] = q * Math.PI * 2 / s.n; swShots.col[k] = q;
    }
    swHide[swH] = now + 300;
  },
  darkorb(c, s, a, ti, dmg, now){   // 闇の宝珠: 当たると弾けて二つに分かれ、それがまた分かれる
    const b = c.body;
    swShotAdd(c, s, SM.line, b.x + Math.cos(a) * BS * 0.6, b.y + Math.sin(a) * BS * 0.6, a, s.speed, s.reach * 1.2, BS * 0.4, dmg, 1, 0);
  },
  knives(c, s, a, ti, dmg, now){   // 千刃の投げナイフ: 刃を扇にばらまく
    const b = c.body;
    for (let q = 0; q < s.n; q++) swShotAdd(c, s, SM.line, b.x, b.y, a + (q / (s.n - 1) - 0.5) * s.spread, s.speed * (0.92 + (q % 3) * 0.05), s.reach * 1.1, BS * 0.3, dmg, s.pierceN, 0);
  },
  phantom(c, s, a, ti, dmg, now){   // 虹晶の剣: 幻の剣が機体のまわりに並び、それぞれのブロックへ飛ぶ
    const b = c.body, n = swPickN(b.x, b.y, s.reach, s.n);
    for (let q = 0; q < s.n; q++){
      const k = swShotAdd(c, s, SM.home, b.x, b.y, a, 0, 3, BS * 0.42, dmg, s.pierceN, 0);
      swShots.tg[k] = n ? swPickCells[q % n] : ti; swShots.p1[k] = a + q * Math.PI * 2 / s.n; swShots.ph[k] = 1; swShots.col[k] = q;
    }
  },
};
// 雹のスリング: 連射の 1 発
function swHailShot(c, s, a, dmg){
  const b = c.body;
  const k = swShotAdd(c, s, SM.line, b.x + Math.cos(a) * BS * 0.5, b.y + Math.sin(a) * BS * 0.5, a + (Math.random() - 0.5) * 0.22, s.speed, s.reach * 1.2, BS * 0.32, dmg, 1, 0);
  swShots.col[k] = (Math.random() * 3) | 0;
}
// 炎の斧の火: セル i に火を付ける (燃えているセルには重ねない)
function swIgnite(c, s, i, dmg, gen){
  if (SW_BURNING[i] || !cellAlive(i)) return;
  const k = swZoneAdd(c, s, ZM.burn, gemCX(i), gemCY(i), BS * 0.5, s.sec, 1 / s.burnHz, dmg, 1);
  swZones.cell[k] = i; swZones.gen[k] = gen;
  SW_BURNING[i] = 1;
  sword.burns++;
}

/* 攻撃の音 [名前, 大きさ, 速さ] (もとの装備の音を使う。新しい音は足さない) */
const SW_SND = {
  rainbow: ["gun/coral", 0.4, 1.5], thunder: ["bot/thunder", 0.4, 1.1], rain: ["gun/water", 0.35, 0.8], whirl: ["blade/swing", 0.5, 0.6],
  cotton: ["bot/puff", 0.5, 1.2], dawn: ["gun/prism", 0.4, 0.9], stardust: ["bomb/seed", 0.45, 1.4], hail: ["gun/ice", 0.3, 1.4],
  scale: ["gun/coral", 0.4, 1.1], plume: ["blade/slice", 0.4, 1.5], icespear: ["gun/ice", 0.5, 0.8], fireaxe: ["blade/swing", 0.55, 0.75],
  maul: ["hammer/hit", 0.6, 0.7], trident: ["gun/water", 0.45, 1.25], whip: ["blade/swing", 0.5, 1.6], scythe: ["blade/swing", 0.55, 0.65],
  gauntlet: ["hammer/hit", 0.3, 1.6], dart: ["gun/sand", 0.35, 1.7], pendulum: ["blade/slice", 0.3, 0.9], shuriken: ["blade/slice", 0.45, 1.3],
  magmablade: ["blade/swing", 0.6, 0.55], thunderstaff: ["volt/zap", 0.5, 1], anchor: ["bomb/throw", 0.5, 0.6], crossbow: ["gun/prism", 0.45, 1.4],
  kusari: ["blade/swing", 0.5, 1.1], harp: ["gun/prism", 0.4, 0.7], shield: ["hammer/hit", 0.55, 0.85], flask: ["bomb/throw", 0.45, 1.2],
  twinblade: ["blade/slice", 0.5, 1.05], hourglass: ["charged", 0.35, 1.3], skyspear: ["cannon/charge", 0.35, 1.6], voidscythe: ["blade/swing", 0.6, 0.45],
  sunstaff: ["bomb/moss", 0.45, 0.8], meteor: ["cannon/charge", 0.45, 0.9], horn: ["gun/snow", 0.5, 0.7], cannon: ["cannon/charge", 0.5, 1.1],
  narwhal: ["gun/coral", 0.45, 0.8], darkorb: ["bot/puff", 0.5, 0.6], knives: ["blade/slice", 0.45, 1.7], phantom: ["awaken", 0.3, 1.3],
};
function swSnd(c, name, vol, rate, x, y, now){
  if (now - swordSndAt[c.id] < 90) return;
  swordSndAt[c.id] = now;
  sfxAt(name, x, y, c.id ? vol * 0.45 : vol, rate);
}

/* 届く所でいちばん近いブロック (around でなければ機体の前の扇)。無ければ −1 */
function swTarget(c, s){
  const b = c.body, R = s.reach, hb = BS * 0.5, ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  const gx0 = w2g(b.x - R - hb), gx1 = w2g(b.x + R + hb), gy0 = w2g(b.y - R - hb), gy1 = w2g(b.y + R + hb);
  let best = -1, bd = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const dx = g2w(gx) + hb - b.x, dy = g2w(gy) + hb - b.y, d = Math.hypot(dx, dy);
    if (d > R + hb || d >= bd) continue;
    if (!s.around && d > BS * 0.8 && (dx * ca + dy * sa) < d * 0.6) continue;   // 前の扇 (±53°) だけ
    bd = d; best = gy * D + gx;
  }
  return best;
}

/* ---------- 攻撃する (船 1 つ。付けている秘宝 3 つまで、手ごとに) ---------- */
function swordStep(c, dt, now){
  const n = SWORD_SHIP[c.id];
  if (!n || !c.active() || c.docked()) return;   // 宇宙基地では攻撃しない (大水晶を削らない)
  for (let j = 0, h = c.id * SW_SLOTS; j < SW_SLOTS; j++, h++){
    const si = SWORD_ON[h];
    if (si >= 0) swordHand(c, h, si, dt, now);
  }
}
function swordHand(c, id, si, dt, now){
  const s = SWORD_LIST[si], b = c.body;
  swH = id;
  // 雹の連射の続き
  if (swBurst[id] && swBurstSi[id] === si){
    if ((swBurstT[id] -= dt) <= 0 && c.live()){
      swBurstT[id] = s.gap; swBurst[id]--;
      swHailShot(c, s, swA[id], swordDmg(c, s));
      swSnd(c, "gun/snow", 0.3, 1.5 + Math.random() * 0.3, b.x, b.y, now);
    }
  }
  if ((swCd[id] -= dt) > 0) return;
  if (!c.live()){ swCd[id] = 0.3; return; }
  const lv = swordLv(s.key);
  if (s.lvNow !== lv) swordGrowSet(s, lv);   // (段が変わった: 攻撃の数字をその段に書き直す。data/sword.js)
  const ti = swTarget(c, s);
  if (ti < 0){ swCd[id] = 0.2; return; }
  swCd[id] = 1 / swordHz(s);
  const a = Math.atan2(gemCY(ti) - b.y, gemCX(ti) - b.x);
  if (s.pose !== "pendulum"){ swA[id] = a; swSide[id] = -swSide[id]; }
  swAt[id] = now;
  sword.swings++; sword.acts[si]++;
  const dmg = swordDmg(c, s), ho = hitOwn;
  hitOwn = c.id; swHitN = 0;
  SW_ACT[s.key](c, s, a, ti, dmg, now);
  hitOwn = ho;
  if (swHitN > 0) c.work();
  const sn = SW_SND[s.key];
  if (sn) swSnd(c, sn[0], sn[1], sn[2], b.x, b.y, now);
}

/* ---------- 飛ぶもの ---------- */
// 飛ぶもの k がブロックに当たった (cell i = 最初に当てたセル)。秘宝ごとの当たり方
function swShotOnHit(k, c, s, i, now){
  const S = swShots;
  switch (s.key){
    case "icespear": if (cellAlive(i)){ freezeCell(i, s.freeze); sword.freezes++; } break;
    case "dart": if (!S.gen[k]){ const z = swZoneAdd(c, s, ZM.needle, gemCX(i), gemCY(i), BS * 0.5, s.sec, 1 / s.tickHz, S.dmg[k], 1); swZones.cell[z] = i; S.gen[k] = 1; } break;
  }
}
// 飛び終わった (blast = 当たって止まった・行ききった)。弾けるもの・分かれるもの
function swShotEnd(k, c, s, now, blast){
  const S = swShots, x = S.x[k], y = S.y[k];
  S.live[k] = 0; S.n--;
  if (s.pose === "throw"){ const h = swHandOf(c.id, s.i); if (h >= 0 && swHide[h] > now) swHide[h] = now + 150; }   // 投げた武器が手へ戻る
  if (!blast || c.docked() || !c.live()){ swFxAdd(SWFX.glow, s.i, x, y, 0, BS * 0.6, 220, now); return; }
  const ho = hitOwn;
  hitOwn = c.id; swHitN = 0;
  switch (s.key){
    case "rainbow":   // 七色の小さな矢に分かれる
      if (!S.gen[k]){
        const a = Math.atan2(S.vy[k], S.vx[k]);
        for (let q = 0; q < s.split; q++){
          const j = swShotAdd(c, s, SM.line, x - S.vx[k] * 0.02, y - S.vy[k] * 0.02, a + (q / (s.split - 1) - 0.5) * 1.3, s.speed * 0.8, BS * 3.4, BS * 0.28, swPart(S.dmg[k], 55), 1, 0);
          swShots.gen[j] = 1; swShots.col[j] = q; swShots.mem[j * SW_HIT_MEM] = S.mem[k * SW_HIT_MEM];
        }
        sword.splits++;
        swFxAdd(SWFX.ring, s.i, x, y, 0, BS * 1.2, 320, now);
      }
      break;
    case "stardust": swCircle(s, x, y, BS * s.r, S.dmg[k], now); swFxAdd(SWFX.shard, s.i, x, y, 0, BS * s.r * 1.4, 360, now); break;
    case "hail": swFxAdd(SWFX.shard, s.i, x, y, 0, BS * 0.5, 200, now); break;
    case "anchor": {   // 重力の渦
      const z = swZoneAdd(c, s, ZM.hole, x, y, BS * s.r0, s.sec, 1 / s.tick, swPart(S.dmg[k], 100), 1);
      swZones.p1[z] = BS * s.r0; swZones.p2[z] = BS * s.r1;
      sfxAt("cannon/charge", x, y, c.id ? 0.15 : 0.35, 0.5);
      break;
    }
    case "flask": {   // 割れて酸が溶かし進む
      const ux = swUpX(x, y), uy = swUpY(x, y);
      for (let q = 0; q < s.drops; q++){
        const off = (q - (s.drops - 1) / 2) * BS * 0.9;
        const z = swZoneAdd(c, s, ZM.acid, x - uy * off, y + ux * off, BS * 0.35, s.sec, 1 / s.tick, swPart(S.dmg[k], 100), 1);
        swZones.vx[z] = -ux; swZones.vy[z] = -uy;
      }
      swFxAdd(SWFX.splash, s.i, x, y, 0, BS * 1.3, 380, now);
      sfxAt("bomb/spore", x, y, c.id ? 0.15 : 0.35, 1.3);
      break;
    }
    case "meteor":   // 隕石が落ちて大きく弾ける
      swCircle(s, x, y, BS * s.r, S.dmg[k], now);
      swFxAdd(SWFX.slam, s.i, x, y, 0, BS * s.r * 1.3, 560, now);
      hitShake(x, y, c.id ? 0 : 0.7, now);
      sfxAt("bomb/boom", x, y, c.id ? 0.25 : 0.6, 0.7);
      break;
    case "darkorb":   // 弾けて二つに分かれる
      swCircle(s, x, y, BS * s.r, swPart(S.dmg[k], 60), now);
      swFxAdd(SWFX.ring, s.i, x, y, 0, BS * s.r * 1.3, 300, now);
      if (S.gen[k] < s.gens){
        const a = Math.atan2(S.vy[k], S.vx[k]);
        for (let q = -1; q <= 1; q += 2){
          const j = swShotAdd(c, s, SM.line, x - S.vx[k] * 0.03, y - S.vy[k] * 0.03, a + q * s.fork, s.speed * 0.9, BS * 5, BS * 0.34, swPart(S.dmg[k], 80), 1, 0);
          swShots.gen[j] = S.gen[k] + 1; swShots.mem[j * SW_HIT_MEM] = S.mem[k * SW_HIT_MEM];
        }
        sword.splits++;
      }
      break;
    default: swFxAdd(SWFX.glow, s.i, x, y, 0, BS * 0.7, 220, now);
  }
  hitOwn = ho;
  if (swHitN > 0 && !S.bot[k]) c.work();
}
function swordShotsStep(dt, now){
  const S = swShots;
  if (!S.n) return;
  for (let k = 0; k < SW_SHOT_MAX; k++){
    if (!S.live[k]) continue;
    const c = SHIPS[S.own[k]], s = SWORD_LIST[S.si[k]], m0 = k * SW_HIT_MEM;
    if (!c || !c.active() || c.docked()){ S.live[k] = 0; S.n--; continue; }
    S.t[k] += dt;
    const mode = S.mode[k], b = c.body;
    let die = false, hitR = S.r[k];
    switch (mode){
      case SM.line: case SM.bounce: {
        const ox = S.x[k], oy = S.y[k];
        S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
        S.left[k] -= Math.hypot(S.vx[k], S.vy[k]) * dt;
        if (S.left[k] <= 0) die = true;
        if (mode === SM.bounce && !die){   // 跳ね返る: 入ったブロックの面で向きを返す
          const gx = w2g(S.x[k]), gy = w2g(S.y[k]);
          if (blockAlive(gx, gy)){
            const ho = hitOwn; hitOwn = S.own[k]; swHitN = 0;
            const n = c.live() ? swCircle(s, S.x[k], S.y[k], BS * (s.key === "cotton" ? s.r : 0.5), S.dmg[k], now) : 0;
            hitOwn = ho;
            if (n){ if (!S.bot[k]) c.work(); }
            const hx = blockAlive(w2g(S.x[k]), w2g(oy)), hy = blockAlive(w2g(ox), w2g(S.y[k]));
            if (hx || !hy) S.vx[k] = -S.vx[k];
            if (hy || !hx) S.vy[k] = -S.vy[k];
            S.x[k] = ox; S.y[k] = oy;
            swFxAdd(s.key === "cotton" ? SWFX.splash : SWFX.glow, s.i, ox, oy, 0, BS * (s.key === "cotton" ? s.r : 0.5), 240, now);
            if (--S.pierce[k] <= 0) die = true;
            if (s.key === "cotton") sfxAt("bot/puff", ox, oy, c.id ? 0.1 : 0.25, 1.4 + Math.random() * 0.3);
          }
          hitR = 0;
        }
        break;
      }
      case SM.fall: {   // 重力 (星の中心へ)
        const r = Math.hypot(S.x[k], S.y[k]) || 1;
        S.vx[k] -= S.x[k] / r * 620 * dt; S.vy[k] -= S.y[k] / r * 620 * dt;
        S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
        if ((S.left[k] -= dt) <= 0) die = true;
        if (!die && blockAlive(w2g(S.x[k]), w2g(S.y[k]))){ swShotEnd(k, c, s, now, true); continue; }
        hitR = 0;   // (落ちるものは触れたら弾ける: 上)
        break;
      }
      case SM.home: {
        if (S.ph[k] === 1){   // 幻の剣: 機体のまわりに並んで待つ
          const ang = S.p1[k] + S.t[k] * 2.4, R = BS * 1.7;
          S.x[k] = b.x + Math.cos(ang) * R; S.y[k] = b.y + Math.sin(ang) * R; S.a[k] = ang;
          if (S.t[k] >= s.wait + S.col[k] * 0.05){ S.ph[k] = 0; S.t[k] = 0; }
          hitR = 0;
          break;
        }
        let tg = S.tg[k];
        if (tg < 0 || !cellAlive(tg)){ tg = S.tg[k] = gemNearCell(S.x[k], S.y[k], BS * 5, -1); }
        const sp = s.speed;
        if (tg >= 0){
          const want = Math.atan2(gemCY(tg) - S.y[k], gemCX(tg) - S.x[k]);
          let cur = Math.hypot(S.vx[k], S.vy[k]) > 1 ? Math.atan2(S.vy[k], S.vx[k]) : want, da = want - cur;
          da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
          cur += clamp(da, -7 * dt, 7 * dt);
          const v = Math.min(sp, Math.hypot(S.vx[k], S.vy[k]) + sp * 3 * dt);
          S.vx[k] = Math.cos(cur) * v; S.vy[k] = Math.sin(cur) * v;
        }
        S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
        if ((S.left[k] -= dt) <= 0) die = true;
        break;
      }
      case SM.ret: {   // 鎖鎌: 行く (ph 0) → 先で回る (ph 1) → 引き戻す (ph 2)
        if (S.ph[k] === 0){
          S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
          if ((S.left[k] -= Math.hypot(S.vx[k], S.vy[k]) * dt) <= 0){ S.ph[k] = 1; S.p1[k] = 0; S.mem.fill(-1, m0, m0 + SW_HIT_MEM); }
        } else if (S.ph[k] === 1){
          S.p1[k] += dt;
          if (((S.p1[k] / 0.12) | 0) !== (((S.p1[k] - dt) / 0.12) | 0)) S.mem.fill(-1, m0, m0 + SW_HIT_MEM);   // 回っている間は何度も当たる
          if (S.p1[k] >= s.spinSec){ S.ph[k] = 2; S.mem.fill(-1, m0, m0 + SW_HIT_MEM); }
        } else {
          const dx = b.x - S.x[k], dy = b.y - S.y[k], d = Math.hypot(dx, dy) || 1, v = s.speed * 1.6;
          S.vx[k] = dx / d * v; S.vy[k] = dy / d * v;
          S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
          if (d < BS * 0.8) die = true;
        }
        S.a[k] += dt * 18;
        if (S.t[k] > 4) die = true;
        break;
      }
      case SM.spiral: {   // 螺旋: まっすぐ進む芯のまわりを回る
        S.ax[k] += S.vx[k] * dt; S.ay[k] += S.vy[k] * dt;
        const sp = Math.hypot(S.vx[k], S.vy[k]) || 1, nx = -S.vy[k] / sp, ny = S.vx[k] / sp, o = Math.sin(S.t[k] * s.freq + S.p1[k]) * s.amp * BS;
        S.x[k] = S.ax[k] + nx * o; S.y[k] = S.ay[k] + ny * o;
        if ((S.left[k] -= sp * dt) <= 0) die = true;
        break;
      }
      case SM.orbit: {   // 機体のまわりを回る
        S.p1[k] += s.spin * dt;
        S.x[k] = b.x + Math.cos(S.p1[k]) * BS * s.orbit; S.y[k] = b.y + Math.sin(S.p1[k]) * BS * s.orbit;
        if (((S.t[k] / 0.3) | 0) !== (((S.t[k] - dt) / 0.3) | 0)) S.mem.fill(-1, m0, m0 + SW_HIT_MEM);
        if ((S.left[k] -= dt) <= 0) die = true;
        break;
      }
      case SM.swirl: {   // 双剣: 行く (ph 0) → 渦を巻く (ph 1) → 戻る (ph 2)
        if (S.ph[k] === 0){
          const dx = S.ax[k] - S.x[k], dy = S.ay[k] - S.y[k], d = Math.hypot(dx, dy) || 1;
          const want = Math.atan2(dy, dx);
          let cur = Math.atan2(S.vy[k], S.vx[k]), da = want - cur;
          da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
          cur += clamp(da, -9 * dt, 9 * dt);
          S.vx[k] = Math.cos(cur) * s.speed; S.vy[k] = Math.sin(cur) * s.speed;
          S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
          if (d < BS * s.orbit || S.t[k] > 1.2){ S.ph[k] = 1; S.p2[k] = 0; S.p1[k] = Math.atan2(S.y[k] - S.ay[k], S.x[k] - S.ax[k]); }
        } else if (S.ph[k] === 1){
          S.p2[k] += dt; S.p1[k] += dt * 9;
          S.x[k] = S.ax[k] + Math.cos(S.p1[k]) * BS * s.orbit; S.y[k] = S.ay[k] + Math.sin(S.p1[k]) * BS * s.orbit;
          if (((S.p2[k] / 0.15) | 0) !== (((S.p2[k] - dt) / 0.15) | 0)) S.mem.fill(-1, m0, m0 + SW_HIT_MEM);
          if (S.p2[k] >= s.sec){ S.ph[k] = 2; S.mem.fill(-1, m0, m0 + SW_HIT_MEM); }
        } else {
          const dx = b.x - S.x[k], dy = b.y - S.y[k], d = Math.hypot(dx, dy) || 1, v = s.speed * 1.4;
          S.vx[k] = dx / d * v; S.vy[k] = dy / d * v;
          S.x[k] += S.vx[k] * dt; S.y[k] += S.vy[k] * dt;
          if (d < BS * 0.8) die = true;
        }
        S.a[k] += dt * 20;
        if ((S.left[k] -= dt) <= 0) die = true;
        break;
      }
    }
    if (!die && crystalTouch(S.x[k], S.y[k], BS * 0.6)) die = true;
    // 触れたブロックに当てる (貫く数を使いきったら止まる)
    if (!die && hitR > 0 && c.live()){
      const ho = hitOwn;
      hitOwn = S.own[k]; swHitN = 0;
      const n = swCircle(s, S.x[k], S.y[k], hitR, S.dmg[k], now, S.mem, m0);
      hitOwn = ho;
      if (n > 0){
        if (!S.bot[k]) c.work();
        swShotOnHit(k, c, s, S.mem[m0], now);
        if (s.key === "crossbow"){   // 玻璃の弩: 通った所に少しあとで結晶のとげ
          if (S.p2[k] < s.spikes){ S.p2[k]++; swLaterAdd(c, s, LK.circle, S.x[k], S.y[k], now + s.spikeMs, BS * 0.8, swPart(S.dmg[k], s.spikePct), now, 1); }
        }
        if (mode !== SM.ret && mode !== SM.orbit && mode !== SM.swirl){
          if (S.pierce[k] <= n){ swShotEnd(k, c, s, now, true); continue; }
          S.pierce[k] -= n;
        }
      }
    }
    if (die){
      swShotEnd(k, c, s, now, s.key === "anchor");   // (行ききった錨も渦を作る)
    }
  }
}

/* ---------- 残るもの ---------- */
function swordZonesStep(dt, now){
  const Z = swZones;
  if (!Z.n) return;
  for (let k = 0; k < SW_ZONE_MAX; k++){
    if (!Z.live[k]) continue;
    const c = SHIPS[Z.own[k]], s = SWORD_LIST[Z.si[k]], mode = Z.mode[k];
    if (!c || !c.active() || c.docked()){ swZoneDie(k); continue; }
    if ((Z.left[k] -= dt) <= 0){ swZoneDie(k); continue; }
    const b = c.body;
    // 動くもの
    if (mode === ZM.tornado){ Z.x[k] += Z.vx[k] * dt; Z.y[k] += Z.vy[k] * dt; }
    else if (mode === ZM.sun){
      const g = Z.gen[k], ao = b.angle + (g ? (g % 2 ? 1 : -1) * ((g + 1) >> 1) * 1.15 : 0);   // (2 つ目からは左右に並ぶ)
      const tx = b.x + Math.cos(ao) * BS * s.dist, ty = b.y + Math.sin(ao) * BS * s.dist, f = Math.min(1, dt * 6);
      Z.x[k] += (tx - Z.x[k]) * f; Z.y[k] += (ty - Z.y[k]) * f;
    } else if (mode === ZM.hole) Z.r[k] = Z.p1[k] + (Z.p2[k] - Z.p1[k]) * Math.min(1, 1 - Z.left[k] / Z.life[k] + 0.15);
    else if (mode === ZM.sweep){ Z.x[k] = b.x; Z.y[k] = b.y; }
    if ((Z.tick[k] -= dt) > 0) continue;
    Z.tick[k] += Z.per[k];
    if (!c.live()) continue;
    const ho = hitOwn;
    hitOwn = Z.own[k]; swHitN = 0;
    switch (mode){
      case ZM.burn: {   // 燃えているセル: 焼いて、ときどき となりへ燃え広がる
        const i = Z.cell[k];
        if (!cellAlive(i)){ swZoneDie(k); break; }
        swDmg1(s, i, Z.dmg[k], now);
        if (Z.gen[k] < s.gen && Z.p1[k] === 0 && Math.random() < 0.6){
          const q = (Math.random() * 4) | 0, j = i + (q === 0 ? 1 : q === 1 ? -1 : q === 2 ? D : -D);
          if (j >= 0 && j < NCELL && cellAlive(j) && !SW_BURNING[j]){ Z.p1[k] = 1; swIgnite(c, s, j, Z.dmg[k], Z.gen[k] + 1); }
        }
        break;
      }
      case ZM.needle: {   // 毒針: 刺さったブロックと上下左右を蝕む
        const i = Z.cell[k];
        if (cellAlive(i)) swDmg1(s, i, Z.dmg[k], now);
        for (let q = 0; q < 4; q++){ const j = i + (q === 0 ? 1 : q === 1 ? -1 : q === 2 ? D : -D); if (j >= 0 && j < NCELL && cellAlive(j)) swDmg1(s, j, swPart(Z.dmg[k], 50), now); }
        if (!cellAlive(i)) Z.left[k] = Math.min(Z.left[k], 0.6);
        break;
      }
      case ZM.pool: case ZM.sun: case ZM.tornado:
        swCircle(s, Z.x[k], Z.y[k], Z.r[k], Z.dmg[k], now);
        break;
      case ZM.hole:   // 重力の渦: 大きくなるほど強く
        swCircle(s, Z.x[k], Z.y[k], Z.r[k], swPart(Z.dmg[k], 100 + 100 * (1 - Z.left[k] / Z.life[k])), now);
        break;
      case ZM.rift: {   // 裂け目: 線に沿って呑み込む
        const ca = Math.cos(Z.p1[k]), sa = Math.sin(Z.p1[k]), L = Z.p2[k];
        for (let q = -2; q <= 2; q++) swCircle(s, Z.x[k] + ca * L * q / 2, Z.y[k] + sa * L * q / 2, Z.r[k], Z.dmg[k], now);
        break;
      }
      case ZM.rain: {   // 雨雲: 雨粒を降らせる (雨粒は耐久を使わない)
        const ca = Math.cos(Z.p1[k]), sa = Math.sin(Z.p1[k]), off = (Math.random() - 0.5) * 2 * Z.r[k];
        const j = swShotAdd(c, s, SM.line, Z.x[k] - sa * off, Z.y[k] + ca * off, Z.p1[k] + (Math.random() - 0.5) * 0.1, 430, BS * 9, BS * 0.26, Z.dmg[k], 1, 1);
        swShots.col[j] = (Math.random() * 3) | 0;
        break;
      }
      case ZM.sweep: {   // 薙ぐ光線: 向きが p1 → p2 へ動く (船から撃つもの)
        const f = 1 - Z.left[k] / Z.life[k], aa = Z.p1[k] + (Z.p2[k] - Z.p1[k]) * f;
        swSeg(s, b.x, b.y, b.x + Math.cos(aa) * Z.r[k], b.y + Math.sin(aa) * Z.r[k], BS * 0.6, Z.dmg[k], now, s.pierceN);
        break;
      }
      case ZM.acid: {   // 酸: いまの所にブロックがあれば溶かし、無ければ星の中心へ進む
        const gx = w2g(Z.x[k]), gy = w2g(Z.y[k]);
        if (blockAlive(gx, gy)) swDmg1(s, gy * D + gx, Z.dmg[k], now);
        else { Z.x[k] += Z.vx[k] * BS * 0.5; Z.y[k] += Z.vy[k] * BS * 0.5; }
        break;
      }
    }
    hitOwn = ho;
    if (swHitN > 0 && !Z.bot[k]) c.work();
  }
}

/* ---------- 少しあとに当たるもの ---------- */
function swordLaterStep(now){
  const L = swLater;
  if (!L.n) return;
  for (let k = 0; k < SW_LATER_MAX; k++){
    if (!L.live[k] || now < L.at[k]) continue;
    L.live[k] = 0; L.n--;
    const c = SHIPS[L.own[k]], s = SWORD_LIST[L.si[k]];
    if (!c || !c.active() || c.docked() || !c.live()) continue;
    const ho = hitOwn, kind = L.kind[k];
    hitOwn = L.own[k]; swHitN = 0;
    switch (kind){
      case LK.circle:
        swCircle(s, L.x[k], L.y[k], L.r[k], L.dmg[k], now);
        swFxAdd(s.key === "thunder" || s.key === "gauntlet" ? SWFX.sky : s.key === "trident" ? SWFX.splash : SWFX.spike, s.i, L.x[k], L.y[k], L.a[k], L.r[k], 380, now);
        if (s.key === "thunder" || s.key === "gauntlet") sfxAt("volt/zap", L.x[k], L.y[k], L.own[k] ? 0.15 : 0.35, s.key === "thunder" ? 0.9 : 1.3);
        break;
      case LK.sector:
        swSector(s, L.x[k], L.y[k], L.r0[k], L.r[k], L.a[k], L.half[k], L.dmg[k], now, L.fz[k]);
        swFxAdd(s.key === "horn" ? SWFX.cone : SWFX.wave, s.i, L.x[k], L.y[k], L.a[k], L.r[k], 340, now, 1, 0, 0, L.half[k]);
        break;
      case LK.seg:
        swSeg(s, L.x[k], L.y[k], L.x1[k], L.y1[k], L.r[k], L.dmg[k], now, 12);
        swFxAdd(SWFX.row, s.i, L.x[k], L.y[k], L.a[k], 0, 260, now, 1, L.x1[k], L.y1[k]);
        break;
      case LK.beam: {   // 光の大砲: 機体の いまの位置から
        const b = c.body, ca = Math.cos(L.a[k]), sa = Math.sin(L.a[k]), x0 = b.x + ca * BS * 0.8, y0 = b.y + sa * BS * 0.8;
        swSeg(s, x0, y0, x0 + ca * L.r[k], y0 + sa * L.r[k], L.r0[k], L.dmg[k], now, 96);
        swFxAdd(SWFX.beam, s.i, x0, y0, L.a[k], L.r0[k], 520, now, 1, x0 + ca * L.r[k], y0 + sa * L.r[k]);
        hitShake(x0, y0, L.own[k] ? 0 : 0.4, now);
        sfxAt("cannon/fire", x0, y0, L.own[k] ? 0.2 : 0.5, 1.2);
        break;
      }
      case LK.cell:   // 刻んだ傷が爆ぜる
        if (cellAlive(L.cell[k])) swDmg1(s, L.cell[k], L.dmg[k], now);
        swFxAdd(SWFX.ring, s.i, L.x[k], L.y[k], 0, BS * 0.9, 320, now);
        break;
    }
    hitOwn = ho;
    if (swHitN > 0 && !L.bot[k]) c.work();
  }
}

/* ---------- 毎フレーム (game/loop.js から) ---------- */
function updateSword(dt, now){
  if (swordAnyOn) for (let s = 0; s < SHIPS.length; s++) swordStep(SHIPS[s], dt, now);
  swordShotsStep(dt, now);   // 飛んでいるもの・残るものは、秘宝を外しても最後まで
  swordZonesStep(dt, now);
  swordLaterStep(now);
}
swordLoad();   // セーブを整えて、作り置きの表を作る (data/sword.js)
