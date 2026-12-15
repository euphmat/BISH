"use strict";
/* =========================================================
   game/corner.js - 四隅の星のショップと、専用強化 (CX) の働き (ユーザーの指示)

   数字は data/corner.js の CX・CORNERS。絵は js/svg/corner.js、描画は js/render/corner.js、ショップの画面は js/ui/corner-shop.js
   - 四隅の星のブロックを全部壊すと、その場所にショップが建つ (state.cxShop[k] = 1。札と音で知らせる)。
     建ったショップに自機が入ると (中心から CORNER_SHOP_R)、その枠の専用強化の画面が開く。いったん離れる (2 倍の距離) までは開き直さない
   - 買う (cxBuy): 値段はフラグメント + その星の素材 2 種。素材は倉庫から先に、足りない分は積み荷から払う (cxPay)
   - 働き: 付けている装備に専用強化があれば、その装備の分だけ効く (自機・サブ機・オプション。入港している船は何も出さない)
       メインウェポン・サブウェポン (cxWeapon) = 前に当てるブロックがあるとき / ボット (cxBotStep) = ボットのまわりのブロックへ /
       ボム (cxBombBoom) = 爆弾が爆発したとき。蜂 (ミツバチ) だけはブロックを壊さず、遠くの落とし物を運んでくる (cxBees)
   - 威力は どれも「付けた装備の威力 × pct %」(ボムは爆弾の威力 × pct %)。整数 1 以上 (ダメージのきまり)
   - 当てるのは cxBlast と飛ぶものだけ (cutCircle。装甲・地圧・凍ったブロックは cellDmg がみる)。大水晶は削らない (crystalTouch)。
     船から撃つ飛ぶもの・まわりを打つものは、当たったら撃った船を「掘っている」にする (c.work)。ボットの分・あとに残るもの・
     少しあとの爆発は耐久を使わない (宝石と同じきまり)
   - リング (どれも型付き配列。毎フレーム配列もオブジェクトも作らない):
       cxShots (飛ぶもの) / cxZones (残るもの) / cxLater (少しあとの爆発) / cxFx (広がって消える輪・線) / cxBee (蜂)
   - 船ごとの時計は c.cxT、ボットごとは b.cxT (どれも CX の番号。このファイルを読むときに 1 回だけ作る。ボムの分は次に出せる時刻)
   ========================================================= */

cxLoad();   // 専用強化の表を整える (値段・どの星のものか: data/corner.js)
const CX_N = CX_KEYS.length;
for (const c of SHIPS){ c.cxT = new Float64Array(CX_N); for (const b of c.bots) b.cxT = new Float64Array(CX_N); }
if (!Array.isArray(state.cxShop)) state.cxShop = [];
if (!state.cx || typeof state.cx !== "object") state.cx = {};

// 点検用の数 (check.js。fired = 専用強化ごとに出た数 / hit = 当てた数 / carried = 蜂が運んだ素材の数)
const cx = { shots: 0, zones: 0, laters: 0, hits: 0, carried: 0, built: 0, opened: 0, bought: 0,
             fired: new Uint32Array(CX_N), hit: new Uint32Array(CX_N), sndAt: new Float64Array(CX_N).fill(-1e9) };
const cxU = i => CX[CX_KEYS[i]];
// 威力 (付けた装備の威力 × pct %。1 以上の整数)
const cxDmg = (d, u, lv) => Math.max(1, Math.round(d * cxv(u, "pct", lv) / 100));
const cxHitO = { contactX: 0, contactY: 0, contactMat: 0, contactI: -1 };   // cutCircle が書く接点

// 音 (もとの装備の音を使う。新しい音は足さない): [名前, 大きさ, 高さ]
const CX_SND = {
  drill_starter: ["bomb/throw", 0.35, 0.7], gun_water: ["gun/water", 0.3, 1.3], ray_ice: ["gun/ice", 0.4, 0.7], drill_copper: ["volt/zap", 0.35, 0.8],
  ray_prism: ["gun/prism", 0.32, 1.2], drill_steam: ["bomb/spore", 0.3, 0.6], pile_iron: ["hammer/hit", 0.4, 0.7], gun_magma: ["cannon/fire", 0.32, 1.1],
  blade_leaf: ["blade/swing", 0.22, 1.5], gun_sand: ["gun/sand", 0.32, 0.7], boom_coral: ["gun/coral", 0.3, 1.3], gun_snow: ["gun/snow", 0.3, 1],
  hammer_bedrock: ["hammer/hit", 0.45, 0.55], flame_coal: ["cannon/charge", 0.3, 1.4], saw_iron: ["blade/slice", 0.3, 0.9],
  bot_cloud: ["bot/thunder", 0.25, 1.2], bot_flower: ["bot/puff", 0.25, 1.4], bot_worm: ["bot/munch", 0.28, 1.3], bot_trilo: ["fossil/scrape", 0.3, 1],
  bot_ammo: ["gun/water", 0.28, 0.6], bot_ptera: ["fossil/flap", 0.32, 1], bot_rex: ["fossil/bite", 0.4, 0.7], bot_turret: ["cannon/fire", 0.3, 0.9],
  bot_bell: ["crystal/tap", 0.35, 0.8],
  bomb_soil: ["bomb/seed", 0.35, 0.8], bomb_mushroom: ["bomb/spore", 0.35, 1.2], bomb_fruit: ["bomb/fruit", 0.35, 1], bomb_moss: ["bomb/moss", 0.3, 1.1],
  bomb_blast: ["bomb/boom", 0.3, 1.3], bomb_auger: ["bomb/throw", 0.3, 0.6],
};
// 同じ専用強化は 0.1 秒に 1 回まで・サブ機は小さく
function cxSnd(c, u, x, y, now){
  if (now - cx.sndAt[u.i] < 100) return;
  cx.sndAt[u.i] = now;
  const s = CX_SND[u.key];
  if (s) sfxAt(s[0], x, y, c.id ? s[1] * 0.55 : s[1], s[2]);
}

/* ---------- 重力の中心 (四隅の星の重力の内なら その星。落とし物・山なりに飛ぶもの: game/drops.js も使う) ---------- */
const cxGX = (x, y) => { const k = cornerNear(x, y); return k < 0 ? 0 : cornerCX(k); };
const cxGY = (x, y) => { const k = cornerNear(x, y); return k < 0 ? 0 : cornerCY(k); };

/* ---------- 見た目 (広がって消える輪・線)。typ 0 = 輪 / 1 = 絵がはじける / 2 = 線 (雷・雨) ---------- */
const CX_FX_MAX = 128;
const cxFx = { x: new Float32Array(CX_FX_MAX), y: new Float32Array(CX_FX_MAX), x1: new Float32Array(CX_FX_MAX), y1: new Float32Array(CX_FX_MAX),
               r: new Float32Array(CX_FX_MAX), dur: new Float32Array(CX_FX_MAX), at: new Float64Array(CX_FX_MAX).fill(-1e9),
               ui: new Uint8Array(CX_FX_MAX), typ: new Uint8Array(CX_FX_MAX), head: 0, last: -1e9 };
function cxFxAdd(typ, u, x, y, r, now, dur, x1, y1){
  if (state.fxLow && typ === 1) return;
  const F = cxFx, k = F.head;
  F.head = (k + 1) % CX_FX_MAX;
  F.x[k] = x; F.y[k] = y; F.x1[k] = x1 === undefined ? x : x1; F.y1[k] = y1 === undefined ? y : y1;
  F.r[k] = r; F.dur[k] = dur || 360; F.at[k] = F.last = now; F.ui[k] = u.i; F.typ[k] = typ;
}

/* ---------- 当てる ---------- */
// 船 c の専用強化 u: 半径 r に触れたブロック全部に dmg を 1 回。bot = 耐久を使わない。fx = 輪を出すか
function cxBlast(c, u, x, y, r, dmg, now, bot, fx){
  if (fx) cxFxAdd(0, u, x, y, r, now, 360);
  if (c.docked() || crystalTouch(x, y, r)) return false;   // 入港した船の分・大水晶は当てない (共鳴を使わない)
  const live = c.live(), ho = hitOwn;
  hitOwn = c.id;
  const hit = cutCircle(x, y, r, live ? 1 : 0, dmg, now, cxHitO, x, y, u.popO) && live;
  hitOwn = ho;
  if (hit){ cx.hits++; cx.hit[u.i]++; if (!bot) c.work(); }
  return hit;
}
// (x, y) から向き a に range までで、はじめに当たるブロックの距離 (無い・大水晶が先なら -1)
function cxAim(x, y, a, range){
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let d = BS * 0.5; d <= range; d += BS * 0.5){
    const px = x + ca * d, py = y + sa * d;
    if (crystalTouch(px, py, 0)) return -1;
    if (blockAlive(w2g(px), w2g(py))) return d;
  }
  return -1;
}

/* ---------- 飛ぶもの ---------- */
const CX_SHOT_MAX = 160;
const cxShots = {
  x: new Float32Array(CX_SHOT_MAX), y: new Float32Array(CX_SHOT_MAX), vx: new Float32Array(CX_SHOT_MAX), vy: new Float32Array(CX_SHOT_MAX),
  left: new Float32Array(CX_SHOT_MAX), range: new Float32Array(CX_SHOT_MAX), r: new Float32Array(CX_SHOT_MAX), dmg: new Int32Array(CX_SHOT_MAX),
  sp: new Float32Array(CX_SHOT_MAX), spin: new Float32Array(CX_SHOT_MAX), own: new Uint8Array(CX_SHOT_MAX), ui: new Uint8Array(CX_SHOT_MAX),
  pierce: new Uint8Array(CX_SHOT_MAX), bot: new Uint8Array(CX_SHOT_MAX), lv: new Uint8Array(CX_SHOT_MAX), depth: new Uint8Array(CX_SHOT_MAX),
  far: new Float32Array(CX_SHOT_MAX), bounce: new Uint8Array(CX_SHOT_MAX), home: new Float32Array(CX_SHOT_MAX), grav: new Uint8Array(CX_SHOT_MAX),
  ret: new Uint8Array(CX_SHOT_MAX), endR: new Float32Array(CX_SHOT_MAX), kid: new Uint8Array(CX_SHOT_MAX),
  tgT: new Float32Array(CX_SHOT_MAX), tx: new Float32Array(CX_SHOT_MAX), ty: new Float32Array(CX_SHOT_MAX), tg: new Uint8Array(CX_SHOT_MAX),
  last: new Int32Array(CX_SHOT_MAX), live: new Uint8Array(CX_SHOT_MAX), n: 0, head: 0,
};
// 1 発。k = 大きさの倍率 (分かれた子爆弾は小さい)
function cxShotAdd(c, u, lv, x, y, a, dmg, bot, depth, k){
  const S = cxShots, i = S.head, sp = cxv(u, "speed", lv) * (k < 1 ? 1.1 : 1);
  S.head = (i + 1) % CX_SHOT_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * sp; S.vy[i] = Math.sin(a) * sp; S.sp[i] = sp;
  S.left[i] = S.range[i] = cxv(u, "range", lv) * k; S.r[i] = cxv(u, "r", lv) * k; S.dmg[i] = dmg; S.spin[i] = Math.random() * 6.3;
  S.own[i] = c.id; S.ui[i] = u.i; S.lv[i] = lv; S.pierce[i] = clamp(cxv(u, "pierce", lv) || 1, 1, 255); S.bot[i] = bot ? 1 : 0; S.depth[i] = depth;
  S.far[i] = cxv(u, "far", lv) || 0; S.bounce[i] = u.bounce ? 1 : 0; S.home[i] = cxv(u, "home", lv) || 0; S.grav[i] = u.grav ? 1 : 0;
  S.ret[i] = u.ret ? 2 : 0; S.endR[i] = (cxv(u, "endR", lv) || 0) * k; S.kid[i] = k < 1 ? 1 : 0;
  S.tgT[i] = 0; S.tg[i] = 0; S.last[i] = -1; S.live[i] = 1;
  cx.shots++;
  return i;
}
// n 発を広げて撃つ (spread = 広がり。6.283 なら全方向へ等しく)
function cxShotFan(c, u, lv, x, y, a, dmg, bot){
  const n = cxv(u, "n", lv) || 1, spr = u.spread || 0, full = spr > 6;
  for (let q = 0; q < n; q++){
    const t = n > 1 ? (full ? q / n : q / (n - 1) - 0.5) : 0;
    cxShotAdd(c, u, lv, x, y, a + t * spr + (full ? Math.random() * 0.4 : 0), dmg, bot, cxv(u, "depth", lv) || 0, 1);
  }
}
// 飛び終わった。blast = 飛び終わりの爆発・残るもの・分かれるもの を出す
function cxShotDie(i, now, blast){
  const S = cxShots, u = cxU(S.ui[i]), c = SHIPS[S.own[i]], x = S.x[i], y = S.y[i], lv = S.lv[i];
  S.live[i] = 0; S.n--;
  if (!blast) return;
  if (S.endR[i] > 0){
    cxBlast(c, u, x, y, S.endR[i], S.dmg[i], now, 1, true);
    cxFxAdd(1, u, x, y, S.endR[i], now, 420);
    if (!c.id && S.endR[i] >= 20) hitShake(x, y, 0.18, now);
  }
  if (u.zr) cxZoneAdd(c, u, lv, x, y, u.zr, cxv(u, "zsec", lv), u.zhz, S.dmg[i]);   // 丸ノコ: 刺さったまま削る
  if (u.split && S.depth[i] > 0 && S.n < CX_SHOT_MAX * 0.7){   // 大分裂: 飛ぶ向きの外側へ split 個に分かれ、子爆弾もまた分かれる (リングが混んでいたら分かれない)
    const a0 = Math.atan2(y - cxGY(x, y), x - cxGX(x, y));
    for (let q = 0; q < u.split; q++){
      const j = cxShotAdd(c, u, lv, x, y, a0 + (q - (u.split - 1) / 2) * 1.1 + (Math.random() - 0.5) * 0.3, Math.max(1, Math.round(S.dmg[i] * 0.8)), 1, S.depth[i] - 1, 0.75);
      S.depth[j] = S.depth[i] - 1;
    }
  }
}
// ブロック ci に入った: 半径 r に 1 回 (遠当ては飛んだ分だけ強い)。当たれる数を使いきったら止まる
function cxShotHit(i, now, ci){
  const S = cxShots, u = cxU(S.ui[i]), c = SHIPS[S.own[i]];
  let d = S.dmg[i];
  if (S.far[i] > 0) d = Math.max(1, Math.round(d * (1 + S.far[i] * (1 - S.left[i] / S.range[i]))));
  cxBlast(c, u, S.x[i], S.y[i], S.r[i], d, now, S.bot[i], false);
  if (S.ret[i]) return;   // 戻る輪は突き抜ける (帰りに当て直す)
  if (--S.pierce[i] <= 0){ cxShotDie(i, now, true); return; }
  if (S.bounce[i]){   // 反射鏡: 来た向きへ、少しずれて跳ね返る
    const a = Math.atan2(-S.vy[i], -S.vx[i]) + (Math.random() - 0.5) * 1.8;
    S.vx[i] = Math.cos(a) * S.sp[i]; S.vy[i] = Math.sin(a) * S.sp[i];
    cxFxAdd(0, u, S.x[i], S.y[i], 10, now, 200);
  } else if (S.home[i] > 0) S.tgT[i] = 0;   // 追う: すぐ次のブロックを探す
}
function cxShotsStep(dt, now){
  const S = cxShots;
  if (!S.n) return;
  for (let i = 0; i < CX_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    let vx = S.vx[i], vy = S.vy[i], x = S.x[i], y = S.y[i];
    if (S.home[i] > 0){   // 火の鳥: ときどき近くのブロックを探して、そちらへ曲がる
      if ((S.tgT[i] -= dt) <= 0){
        S.tgT[i] = 0.12;
        const j = gemNearCell(x, y, S.home[i], S.last[i]);
        S.tg[i] = j >= 0 ? 1 : 0;
        if (j >= 0){ S.tx[i] = gemCX(j); S.ty[i] = gemCY(j); }
      }
      if (S.tg[i]){
        const cur = Math.atan2(vy, vx);
        let da = Math.atan2(S.ty[i] - y, S.tx[i] - x) - cur;
        while (da > Math.PI) da -= 6.283185;
        while (da < -Math.PI) da += 6.283185;
        const turn = 8 * dt, na = cur + (da > turn ? turn : da < -turn ? -turn : da);
        vx = Math.cos(na) * S.sp[i]; vy = Math.sin(na) * S.sp[i];
      }
    }
    if (S.grav[i]){   // 山なり: 惑星 (四隅の星の近くでは その星) へ落ちる
      const gx = x - cxGX(x, y), gy = y - cxGY(x, y), l = Math.hypot(gx, gy) || 1;
      vx -= gx / l * DROP_GRAV * 1.4 * dt; vy -= gy / l * DROP_GRAV * 1.4 * dt;
    }
    if (S.ret[i] === 1){   // 群れ珊瑚: 船へ戻る
      const b = SHIPS[S.own[i]].body, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1;
      vx = dx / d * S.sp[i]; vy = dy / d * S.sp[i];
      if (d < 20){ cxShotDie(i, now, false); continue; }
    }
    S.vx[i] = vx; S.vy[i] = vy;
    S.spin[i] += dt * 10;
    const dist = Math.hypot(vx, vy) * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = vx * dt / steps, sy = vy * dt / steps, sl = dist / steps;
    for (let k = 0; k < steps; k++){
      x += sx; y += sy; S.left[i] -= sl;
      S.x[i] = x; S.y[i] = y;
      const gx = w2g(x), gy = w2g(y);
      if (blockAlive(gx, gy)){
        const ci = gy * D + gx;
        if (ci !== S.last[i]){
          S.last[i] = ci;
          const bo = S.bounce[i];
          cxShotHit(i, now, ci);
          if (!S.live[i]) break;
          if (bo){ x -= sx; y -= sy; S.x[i] = x; S.y[i] = y; break; }   // 跳ね返った: 外へ戻して、次のフレームから新しい向きへ
        }
      }
      if (S.left[i] <= 0 || x * x + y * y > WORLD_R * WORLD_R){
        if (S.ret[i] === 2){ S.ret[i] = 1; S.left[i] = 900; S.last[i] = -1; }   // 行きが終わった: 戻ってくる
        else cxShotDie(i, now, true);
        break;
      }
    }
  }
}

/* ---------- 残るもの ---------- */
const CX_ZONE_MAX = 48;
const cxZones = {
  x: new Float32Array(CX_ZONE_MAX), y: new Float32Array(CX_ZONE_MAX), r: new Float32Array(CX_ZONE_MAX), left: new Float32Array(CX_ZONE_MAX),
  life: new Float32Array(CX_ZONE_MAX), tick: new Float32Array(CX_ZONE_MAX), hz: new Float32Array(CX_ZONE_MAX), dmg: new Int32Array(CX_ZONE_MAX),
  own: new Uint8Array(CX_ZONE_MAX), ui: new Uint8Array(CX_ZONE_MAX), lv: new Uint8Array(CX_ZONE_MAX), flash: new Float64Array(CX_ZONE_MAX),
  live: new Uint8Array(CX_ZONE_MAX), cnt: 0, head: 0,
};
function cxZoneAdd(c, u, lv, x, y, r, sec, hz, dmg){
  const Z = cxZones, i = Z.head;
  Z.head = (i + 1) % CX_ZONE_MAX;
  if (!Z.live[i]) Z.cnt++;
  Z.x[i] = x; Z.y[i] = y; Z.r[i] = r; Z.left[i] = Z.life[i] = sec; Z.tick[i] = 0.15; Z.hz[i] = hz || 2; Z.dmg[i] = dmg;
  Z.own[i] = c.id; Z.ui[i] = u.i; Z.lv[i] = lv; Z.flash[i] = -1e9; Z.live[i] = 1;
  cx.zones++;
  return i;
}
function cxZonesStep(dt, now){
  const Z = cxZones;
  if (!Z.cnt) return;
  for (let i = 0; i < CX_ZONE_MAX; i++){
    if (!Z.live[i]) continue;
    if ((Z.left[i] -= dt) <= 0){ Z.live[i] = 0; Z.cnt--; continue; }
    if ((Z.tick[i] -= dt) > 0) continue;
    Z.tick[i] += 1 / Z.hz[i];
    const u = cxU(Z.ui[i]), c = SHIPS[Z.own[i]], lv = Z.lv[i], x = Z.x[i], y = Z.y[i], r = Z.r[i];
    Z.flash[i] = now;
    if (u.strike){   // 避雷針・にわか雨: まわりのブロックへ 何本か落とす (空の側から線を引く)
      const n = cxv(u, "strike", lv), gx = cxGX(x, y), gy = cxGY(x, y), l = Math.hypot(x - gx, y - gy) || 1, ux = (x - gx) / l, uy = (y - gy) / l;
      for (let q = 0; q < n; q++){
        const j = gemNearCell(x + (Math.random() - 0.5) * r * 1.6, y + (Math.random() - 0.5) * r * 1.6, BS * 1.5, -1);
        if (j < 0) continue;
        const jx = gemCX(j), jy = gemCY(j);
        cxBlast(c, u, jx, jy, BS * 0.7, Z.dmg[i], now, 1, false);
        cxFxAdd(2, u, jx + ux * 70, jy + uy * 70, 8, now, 220, jx, jy);
      }
    } else if (u.throw){   // 雪だるま: 近くのブロックへ雪玉を投げる
      const j = gemNearCell(x, y, u.trange, -1);
      if (j >= 0){
        const a = Math.atan2(gemCY(j) - y, gemCX(j) - x), s = cxShotAdd(c, u, lv, x, y, a, Z.dmg[i], 1, 0, 1);
        const S = cxShots;
        S.sp[s] = u.tsp; S.vx[s] = Math.cos(a) * u.tsp; S.vy[s] = Math.sin(a) * u.tsp; S.left[s] = S.range[s] = u.trange; S.r[s] = u.tr; S.pierce[s] = 1; S.endR[s] = u.tr * 1.6;
      }
    } else cxBlast(c, u, x, y, r, Z.dmg[i], now, 1, false);
  }
}

/* ---------- 少しあとの爆発 (fall = 空から落ちてくる絵: 氷山・熟れた実) ---------- */
const CX_LATER_MAX = 160;
const cxLater = { x: new Float32Array(CX_LATER_MAX), y: new Float32Array(CX_LATER_MAX), at: new Float64Array(CX_LATER_MAX), t0: new Float64Array(CX_LATER_MAX),
                  r: new Float32Array(CX_LATER_MAX), dmg: new Int32Array(CX_LATER_MAX), own: new Uint8Array(CX_LATER_MAX), ui: new Uint8Array(CX_LATER_MAX),
                  bot: new Uint8Array(CX_LATER_MAX), fall: new Uint8Array(CX_LATER_MAX), live: new Uint8Array(CX_LATER_MAX), n: 0, head: 0 };
function cxLaterAdd(c, u, x, y, at, r, dmg, bot, fall, now){
  const L = cxLater, i = L.head;
  L.head = (i + 1) % CX_LATER_MAX;
  if (!L.live[i]) L.n++;
  L.x[i] = x; L.y[i] = y; L.at[i] = at; L.t0[i] = now; L.r[i] = r; L.dmg[i] = dmg; L.own[i] = c.id; L.ui[i] = u.i;
  L.bot[i] = bot ? 1 : 0; L.fall[i] = fall ? 1 : 0; L.live[i] = 1;
  cx.laters++;
}
function cxLaterStep(now){
  const L = cxLater;
  if (!L.n) return;
  for (let i = 0; i < CX_LATER_MAX; i++){
    if (!L.live[i] || now < L.at[i]) continue;
    L.live[i] = 0; L.n--;
    const u = cxU(L.ui[i]), c = SHIPS[L.own[i]];
    cxBlast(c, u, L.x[i], L.y[i], L.r[i], L.dmg[i], now, L.bot[i], true);
    if (L.fall[i] || L.r[i] >= 30) cxFxAdd(1, u, L.x[i], L.y[i], L.r[i] * 0.8, now, 420);
    if (!c.id && L.r[i] >= 30) hitShake(L.x[i], L.y[i], 0.2, now);
  }
}

/* ---------- 出す (kind ごと)。(x, y) から向き a・d 先に当てるブロックがある ---------- */
function cxFire(c, u, lv, x, y, a, d, dmg, now, bot){
  const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
  const k = u.kind;
  if (k === "shot") cxShotFan(c, u, lv, x, y, u.down ? Math.atan2(cxGY(x, y) - y, cxGX(x, y) - x) : a, dmg, bot);
  else if (k === "zone") cxZoneAdd(c, u, lv, px, py, cxv(u, "r", lv), cxv(u, "sec", lv), cxv(u, "hz", lv), dmg);
  else if (k === "late") cxLaterAdd(c, u, px, py, now + u.delay * 1000, cxv(u, "r", lv), dmg, 1, 1, now);
  else if (k === "line"){   // 衝撃波: 当たった所から まっすぐ先へ、少しずつ遅れて続く
    const n = cxv(u, "n", lv);
    for (let q = 0; q < n; q++) cxLaterAdd(c, u, px + Math.cos(a) * u.step * q, py + Math.sin(a) * u.step * q, now + u.gap * 1000 * q, u.r, dmg, 1, 0, now);
  } else if (k === "nova") cxNova(c, u, lv, x, y, dmg, now, bot);
  cx.fired[u.i]++;
  cxFxAdd(1, u, x, y, 14, now, 300);
  cxSnd(c, u, x, y, now);
}
// まわりを打つ (大地震・咆哮・共鳴)。echo = あとから gap 秒おきに響く回数
function cxNova(c, u, lv, x, y, dmg, now, bot){
  const r = cxv(u, "r", lv), echo = cxv(u, "echo", lv) || 0;
  cxBlast(c, u, x, y, r, dmg, now, bot, true);
  for (let q = 1; q <= echo; q++) cxLaterAdd(c, u, x, y, now + u.gap * 1000 * q, r * (1 - q * 0.12), dmg, 1, 0, now);
  if (!c.id) hitShake(x, y, 0.25, now);
}

/* ---------- 船のまわりを回るもの (葉の渦)。船ごとの角度と、当てる時計 ---------- */
const cxOrb = { ph: new Float32Array(SHIPS.length), t: new Float32Array(SHIPS.length), n: new Uint8Array(SHIPS.length), ui: new Uint8Array(SHIPS.length), lv: new Uint8Array(SHIPS.length) };
function cxOrbit(c, u, lv, dmg, dt, now, live){
  const O = cxOrb, s = c.id, n = cxv(u, "n", lv), b = c.body;
  O.n[s] = n; O.ui[s] = u.i; O.lv[s] = lv;
  O.ph[s] = (O.ph[s] + dt * 3.2) % 6.283185;
  if (!live || (O.t[s] -= dt) > 0) return;
  O.t[s] = 1 / u.hz;
  for (let q = 0; q < n; q++){
    const a = O.ph[s] + q * 6.283185 / n;
    if (cxBlast(c, u, b.x + Math.cos(a) * u.R, b.y + Math.sin(a) * u.R, u.r, dmg, now, 0, false)) cxSnd(c, u, b.x, b.y, now);
  }
  cx.fired[u.i]++;
}

/* ---------- メインウェポン・サブウェポン ---------- */
function cxWeapon(c, e, dt, now, live){
  const u = e ? CX[e.key] : null, lv = u ? cxLv(e.key) : 0;
  if (!lv) return;
  const b = c.body, T = c.cxT, i = u.i, dmg = cxDmg(weaponDmg(e), u, lv);
  if (u.kind === "orbit"){ cxOrbit(c, u, lv, dmg, dt, now, live); return; }
  if ((T[i] -= dt) > 0) return;
  if (!live){ T[i] = 0.3; return; }
  if (u.kind === "nova"){
    if (gemNearCell(b.x, b.y, cxv(u, "r", lv) * 0.8, -1) < 0){ T[i] = 0.3; return; }
    T[i] = cxv(u, "cd", lv);
    cxFire(c, u, lv, b.x, b.y, b.angle, 0, dmg, now, 0);
    return;
  }
  const d = cxAim(b.x, b.y, b.angle, cxv(u, "range", lv));
  if (d < 0){ T[i] = 0.3; return; }
  T[i] = cxv(u, "cd", lv);
  cxFire(c, u, lv, b.x, b.y, b.angle, d, dmg, now, 0);
}
function cxShipStep(c, dt, now){
  cxOrb.n[c.id] = 0;
  if (!c.active() || c.docked()) return;   // 宇宙基地では出さない (大水晶を削らない)
  const eq = c.eq(), live = c.live();
  cxWeapon(c, EQUIPS[eq.nose], dt, now, live);
  cxWeapon(c, EQUIPS[eq.wing], dt, now, live);
}

/* ---------- ボット (game/bot.js の updateOneBot から。耐久は使わない) ---------- */
function cxBotStep(b, c, e, live, dt, now){
  const u = e ? CX[e.key] : null, lv = u ? cxLv(e.key) : 0;
  if (!lv || c.docked() || !live) return;
  const T = b.cxT, i = u.i;
  if ((T[i] -= dt) > 0) return;
  if (u.kind === "bees"){ T[i] = cxBees(b, c, e, u, lv, now) ? cxv(u, "cd", lv) : 0.5; return; }
  const dmg = cxDmg(weaponDmg(e) || gemRef(c), u, lv);
  if (u.kind === "nova"){
    if (gemNearCell(b.x, b.y, cxv(u, "r", lv) * 0.8, -1) < 0){ T[i] = 0.4; return; }
    T[i] = cxv(u, "cd", lv);
    cxFire(c, u, lv, b.x, b.y, 0, 0, dmg, now, 1);
    return;
  }
  const j = gemNearCell(b.x, b.y, cxv(u, "range", lv), -1);
  if (j < 0){ T[i] = 0.4; return; }
  T[i] = cxv(u, "cd", lv);
  const jx = gemCX(j), jy = gemCY(j);
  cxFire(c, u, lv, b.x, b.y, Math.atan2(jy - b.y, jx - b.x), Math.max(0, Math.hypot(jx - b.x, jy - b.y) - BS * 0.3), dmg, now, 1);
}

/* ---------- 蜂 (ミツバチ): ボットから飛んで、遠くで止まっている落とし物の山を 1 つずつ運んでくる ----------
   行き先はフラワーボットと同じ探し方 (game/drops.js の dropNearestFor: 持ち主から ボットの回収範囲 × rangeK 以内・持ち主がすぐ拾える所は外す)。
   ボットが 1 つずつ取りに行く間に、蜂は何匹も同時に、ボットより遠くまで飛ぶ。
   着いたら山を落とし物から外して抱え (st 2)、ボットへ戻って持ち主の積み荷に入れる (dropColAdd)。入りきらない分はそこへ落とす */
const CX_BEE_MAX = 32;
const cxBee = { x: new Float32Array(CX_BEE_MAX), y: new Float32Array(CX_BEE_MAX), sp: new Float32Array(CX_BEE_MAX), t: new Float32Array(CX_BEE_MAX),
                own: new Uint8Array(CX_BEE_MAX), bk: new Uint8Array(CX_BEE_MAX), st: new Uint8Array(CX_BEE_MAX), j: new Int32Array(CX_BEE_MAX),
                m: new Uint8Array(CX_BEE_MAX), cnt: new Uint32Array(CX_BEE_MAX), ui: new Uint8Array(CX_BEE_MAX), n: 0 };
const cxBeeClaimed = j => { for (let q = 0; q < CX_BEE_MAX; q++) if (cxBee.st[q] === 1 && cxBee.j[q] === j) return true; return false; };
function cxBees(b, c, e, u, lv, now){
  const B = cxBee, col = dropFlowerCol(c.id, b.k), o = c.body, R = grabRange(e) * cxv(u, "rangeK", lv), n = cxv(u, "n", lv);
  let sent = 0;
  for (let q = 0; q < n; q++){
    // 2 匹めからは 少しずれた所から探す (同じ山へ行かない)
    const sx = q ? b.x + Math.cos(q * 2.4 + now * 0.001) * R * 0.5 : b.x, sy = q ? b.y + Math.sin(q * 2.4 + now * 0.001) * R * 0.5 : b.y;
    const j = dropNearestFor(col, sx, sy, o.x, o.y, R, now);
    if (j < 0 || cxBeeClaimed(j)) continue;
    let s = -1;
    for (let k = 0; k < CX_BEE_MAX; k++) if (!B.st[k]){ s = k; break; }
    if (s < 0) break;
    B.x[s] = b.x; B.y[s] = b.y; B.own[s] = c.id; B.bk[s] = b.k; B.st[s] = 1; B.j[s] = j; B.m[s] = drops.m[j]; B.cnt[s] = 0; B.t[s] = 0; B.ui[s] = u.i;
    B.sp[s] = Math.max(260, Math.hypot(drops.x[j] - b.x, drops.y[j] - b.y) / u.fly);
    B.n++; sent++;
  }
  if (sent){ cx.fired[u.i]++; cxSnd(c, u, b.x, b.y, now); }
  return sent > 0;
}
// 蜂が運んできた素材を 持ち主へ (入りきらない分は落とす)
function cxBeeGive(s, now){
  const B = cxBee, c = SHIPS[B.own[s]], col = dropFlowerCol(c.id, B.bk[s]), n = B.cnt[s], x = B.x[s], y = B.y[s];
  B.st[s] = 0; B.n--;
  if (!n) return;
  const got = dropColAdd(col, B.m[s], n, x, y, now);
  if (got < n) spawnDrop(x, y, B.m[s], now, n - got);
  if (got > 0){
    cx.carried += got; cx.hit[B.ui[s]]++;
    if (!dropIsGem(B.m[s]) && !dropIsSword(B.m[s]) && B.m[s] !== DROP_FRAG && typeof flowerGot === "function") flowerGot(col, B.m[s], got, now);
  }
}
function cxBeesStep(dt, now){
  const B = cxBee, D_ = drops;
  if (!B.n) return;
  for (let s = 0; s < CX_BEE_MAX; s++){
    if (!B.st[s]) continue;
    B.t[s] += dt;
    let tx, ty;
    if (B.st[s] === 1){
      const j = B.j[s];
      if (D_.st[j] !== 2 || D_.m[j] !== B.m[s] || B.t[s] > 6){ B.st[s] = 2; B.t[s] = 0; continue; }   // 山が無くなった: 手ぶらで戻る
      tx = D_.x[j]; ty = D_.y[j];
    } else {
      const c = SHIPS[B.own[s]], bt = c.bots[B.bk[s]];
      tx = bt && bt.active ? bt.x : c.body.x; ty = bt && bt.active ? bt.y : c.body.y;
      if (B.t[s] > 6){ cxBeeGive(s, now); continue; }
    }
    const dx = tx - B.x[s], dy = ty - B.y[s], d = Math.hypot(dx, dy), step = B.sp[s] * dt;
    if (d <= Math.max(step, 10)){
      B.x[s] = tx; B.y[s] = ty;
      if (B.st[s] === 1){   // 着いた: 山を抱える
        const j = B.j[s];
        B.cnt[s] = D_.cnt[j];
        dropGridRemove(j); dropFree(j);
        B.st[s] = 2; B.t[s] = 0;
      } else cxBeeGive(s, now);
      continue;
    }
    B.x[s] += dx / d * step; B.y[s] += dy / d * step;
  }
}

/* ---------- ボム (game/bomb.js の bombBoom から) ---------- */
const cxChain = new Int32Array(16);
const CX_BOMB_GAP = 300;
function cxBombBoom(c, e, x, y, dmg, rad, now){
  const u = e ? CX[e.key] : null, lv = u ? cxLv(e.key) : 0;
  if (!lv || !c.live() || c.docked() || insideBase(x, y)) return;   // 宇宙基地の中では出さない
  if (now < c.cxT[u.i]) return;   // ボムをたくさんまいても、専用強化は CX_BOMB_GAP ミリ秒に 1 回まで (子爆弾が増えすぎない)
  c.cxT[u.i] = now + CX_BOMB_GAP;
  const d = cxDmg(dmg, u, lv), k = u.kind;
  if (k === "shot") cxShotFan(c, u, lv, x, y, u.down ? Math.atan2(cxGY(x, y) - y, cxGX(x, y) - x) : Math.random() * 6.283, d, 1);
  else if (k === "zone") cxZoneAdd(c, u, lv, x, y, cxv(u, "r", lv), cxv(u, "sec", lv), u.hz, d);
  else if (k === "scatter"){   // 熟れ落ち: まわりに実が少し遅れて落ちる
    const n = cxv(u, "n", lv);
    for (let q = 0; q < n; q++){
      const a = Math.random() * 6.283, rr = u.R * (0.35 + 0.65 * Math.sqrt(Math.random()));
      cxLaterAdd(c, u, x + Math.cos(a) * rr, y + Math.sin(a) * rr, now + u.delay * 1000 + q * 90, u.r, d, 1, 1, now);
    }
  } else if (k === "chain"){   // 誘爆: 近くのブロックへ次々にとび移って爆発する
    const n = Math.min(cxv(u, "n", lv), cxChain.length);
    let px = x, py = y, m = 0;
    for (let q = 0; q < n; q++){
      const j = cxNearFree(px, py, u.hop, m);
      if (j < 0) break;
      cxChain[m++] = j;
      const jx = gemCX(j), jy = gemCY(j);
      cxLaterAdd(c, u, jx, jy, now + u.gap * 1000 * (q + 1), u.r, d, 1, 0, now);
      cxFxAdd(2, u, px, py, 6, now + u.gap * 1000 * q, 260, jx, jy);
      px = jx; py = jy;
    }
  }
  cx.fired[u.i]++;
  cxSnd(c, u, x, y, now);
}
// (x, y) から r 以内で、まだとび移っていない生きたブロック (cxChain の先頭 n 個は除く)。少し離れた所を選ぶ (同じ所で爆発しない)
function cxNearFree(x, y, r, n){
  const gx0 = w2g(x - r), gx1 = w2g(x + r), gy0 = w2g(y - r), gy1 = w2g(y + r), lo = (r * 0.45) * (r * 0.45);
  let best = -1, bd = Infinity;
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const j = gy * D + gx;
    let used = false;
    for (let q = 0; q < n; q++) if (cxChain[q] === j){ used = true; break; }
    if (used) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, dd = dx * dx + dy * dy;
    if (dd > r * r) continue;
    const s = Math.abs(dd - lo);
    if (s < bd){ bd = s; best = j; }
  }
  return best;
}

/* ---------- ショップ (建つ・入る・買う) ---------- */
const cxIn = new Uint8Array(CORNERS.length);   // いまショップの中にいるか (離れるまで開き直さない)
function cornerShopStep(now){
  if (!cornerOn()) return;
  for (let k = 0; k < CORNERS.length; k++){
    if (!cornerBuilt(k)){
      if (CORNER_CELLS[k] && cornerLeft(k) <= 0){   // 星を壊しつくした: ショップが建つ
        state.cxShop[k] = 1; cx.built++;
        const x = cornerCX(k), y = cornerCY(k), u = CX[CORNERS[k].keys[0]];
        cxFxAdd(0, u, x, y, 90, now, 900); cxFxAdd(1, u, x, y, 40, now, 700);
        if (typeof showCallout === "function") showCallout("shop", "cx_shop", CORNERS[k].shop + "が建った", "");
        sfx("discover", 0.9, 1.05); sfx("charged", 0.5, 1.2, 0, 0.1);
        panelDirty = true;
      }
      continue;
    }
    const dx = player.x - cornerCX(k), dy = player.y - cornerCY(k), d2 = dx * dx + dy * dy, R = CORNER_SHOP_R;
    if (d2 < R * R){
      if (!cxIn[k] && !rescue.on && !base.docked){ cxIn[k] = 1; cx.opened++; if (typeof cxShopOpen === "function") cxShopOpen(k); }
    } else if (d2 > 4 * R * R) cxIn[k] = 0;
  }
}
// 次の段の値段 (5 段まで買ったら null)
const cxNext = key => { const lv = cxLv(key); return lv < CX_MAX ? CX[key].cost[lv] : null; };
// 払えるか (素材は倉庫 + 積み荷)
const cxCanPay = cost => !!cost && hasMatsSoon(cost);
// 払う: フラグメント・倉庫の素材を先に、足りない分は積み荷から
function cxPay(cost){
  for (const m in cost){
    let n = cost[m];
    if (m === FRAG_KEY){ state.frag -= n; continue; }
    const fromMats = Math.min(n, state.mats[m] || 0);
    state.mats[m] = (state.mats[m] || 0) - fromMats; n -= fromMats;
    if (n > 0) state.cargo[m] = (state.cargo[m] || 0) - n;
  }
  cargoRecount();
}
// 専用強化 key を 1 段上げる。上げたら true
function cxBuy(key){
  const cost = cxNext(key);
  if (!cxCanPay(cost)) return false;
  cxPay(cost);
  state.cx[key] = cxLv(key) + 1;
  cx.bought++;
  panelDirty = true;
  return true;
}

function cxClear(){
  cxShots.live.fill(0); cxShots.n = 0;
  cxZones.live.fill(0); cxZones.cnt = 0;
  cxLater.live.fill(0); cxLater.n = 0;
  for (let s = 0; s < CX_BEE_MAX; s++) if (cxBee.st[s]) cxBeeGive(s, 0);   // 運んでいた素材は持ち主へ (なくさない)
  cxBee.n = 0;
  for (const c of SHIPS){ c.cxT.fill(0); for (const b of c.bots) b.cxT.fill(0); }
}

function updateCorner(dt, now){
  for (let s = 0; s < SHIPS.length; s++) cxShipStep(SHIPS[s], dt, now);
  // 飛んでいるもの・残るもの・少しあとの爆発は、外しても最後まで (入港した船の分は当てない)
  cxShotsStep(dt, now);
  cxZonesStep(dt, now);
  cxLaterStep(now);
  cxBeesStep(dt, now);
  cornerShopStep(now);
}
