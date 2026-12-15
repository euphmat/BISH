"use strict";
/* =========================================================
   game/drops.js - 壊したブロックから飛び散る素材 (落とし物) と、その回収

   - ブロックが壊れると、その素材のアイコン (svg/materials.js の mat/<キー>) が1つ飛び散る (spawnDrop。game/drill.js の breakBlock から)
     近くにも、ときどき (DROP_FAR) 遠くへも散らばる。惑星の中心へ向かう弱い重力で落ち、ブロックに当たると跳ねて止まる
   - 出てしばらく (DROP_WAIT_MS。まだ飛んでいるものは DROP_WAIT_FLY_MS) は吸い寄せない: まず散らばり、自分で集めに行く
   - 自機の「吸引範囲」(dropMagR) に入ると吸い寄せられ、触れると積み荷に入る (cargoAddN。経験値もここで積み荷に入る)
   - フラワーボット (game/bot.js) も拾う者になる (dropCol の DROP_SHIPS 番から。船ごと・ボットの受け口ごとに 1 つ)。
     自分で落とし物のそばへ飛んで行き、まわりの小さな範囲 (grabSuck) を自分へ吸い寄せる。拾った素材は持ち主の船の積み荷へ (own)。
     行き先は dropNearestFor (持ち主の回収範囲の中で止まっている山のうち、ボットにいちばん近いもの。0.25 秒ごとにボットが探す)。
     吸い込んだ素材は flowerGot (game/bot.js) が持ち主の船へ飛ばして見せる (届いたときに拾う音)
     吸い寄せられている途中で 吸引範囲 × DROP_MAG_KEEP より離れると、吸引が切れてその場に落ちる (高速移動で振り切るなど)
     積み荷が満杯・拾わない素材 (state.skip) は吸い寄せない = その場に残る。積みきれなかった分も落ちる。あとで戻ってくれば拾える
   - 拾うのは自機とサブ機 (game/sub.js。最大 4 機) (DROP_COLS)。吸い寄せられている山は、だれへ向かっているか (to) を持つ。
     サブ機が拾ったものはサブ機の積み荷へ (subCargoAddN)。どちらも「拾わない素材」(state.skip) は拾わない
   - 落ちている素材は保存する (state.drops = 詰めたバイナリの base64。dropsSave / dropsLoad)
   - フラグメント (大水晶を削ると出る: game/crystal.js) も同じしくみで飛び散る (spawnFragDrop。素材の番号の代わりに DROP_FRAG)。
     宇宙基地の壁の内側は重力が無く、ふわっと散って、壁で跳ねる (基地の外へは出ない)。
     はじけ出て DROP_FRAG_WAIT_MS たつと、自機が宇宙基地の中にいれば、どこにあっても自機へ吸い込まれる (ユーザーの指示: 自動で吸い込む。dropFragAll)。
     自機が基地の外にいる間は、基地の中に浮かんで待つ (戻ると吸い込む)。
     拾うのは自機だけで、積み荷ではなく state.frag に入る (積み荷が満杯でも拾える・拾わない素材の設定は効かない)

   ---- 数千・数万 散らばっても重くならないしくみ ----
   1. 山にまとめる: 止まったとき、近く (DROP_MERGE_R) に同じ素材の山があれば、その山の数 (cnt) に足して自分の枠は空く。
      1つの枠が最大 DROP_STACK_MAX 個を持つので、枠の数 (DROP_MAX) よりずっと多くの素材を置ける
   2. 動いているものだけを毎フレーム動かす: 飛んでいる・吸い寄せられているものは詰めた並び (act) に入れ、それだけを回す
   3. 止まっているものは、ワールドを DROP_CHUNK 四方の区画に分けた連結リストに入れる (毎フレームは何もしない)。
      吸引は自機のまわりの区画だけ、描画は画面に入る区画だけ、
      落ち始めるかは「ブロックが壊れたとき」にそのまわりの区画だけを見る (dropsWake)。水が流れ込んだら、その中のものは浮かび上がる (dropsFlood)
   4. 描画は数に上限 (render/drops.js の DROP_DRAW_CAP)。超えたら一定の間引きで描く
   5. 枠があふれたら、止まっている山を古い順に上書きする。空き枠は積み上げ (free) から O(1) で取る
   毎フレームの処理では配列もオブジェクトも作らない。描くのは render/drops.js
   ========================================================= */

const DROP_MAX = 32768;         // 枠の数 (1枠 = 1つの山。全部で約 1.7MB)
const DROP_STACK_MAX = 60000;   // 1つの山の最大数
const DROP_R = 8;               // 当たりの半径 (ワールド単位。ブロックは 24)
const DROP_MAG_R = 80;          // 吸引範囲 (自機からこの距離に入ると吸い寄せる)
const DROP_MAG_KEEP = 1.3;      // 吸い寄せている途中は 吸引範囲 × これ まで離れても続く (この外で切れて落ちる)
const DROP_GET_R = 14;          // これより近いと積み荷に入る
const DROP_GRAV = 260;          // 惑星の中心へ向かう重力 (ワールド単位 / 秒²)
const DROP_DRAG = 1.2;          // 空気の抵抗 (1秒あたり)
const DROP_REST_V = 30;         // ぶつかったときにこれより遅ければ止まる
const DROP_FAR = 0.35;          // 遠くへ飛ぶ割合
const DROP_WAIT_MS = 1200;      // 出てからこの間は吸い寄せない (まず散らばって、自分で集めに行く)
const DROP_WAIT_FLY_MS = 3000;  // 飛んでいる (まだ止まっていない) ものは、ここまで吸い寄せない
const DROP_MERGE_R = 12;        // 止まったとき、この距離に同じ素材の山があればまとめる
const DROP_FLOAT = 160;         // 水に埋まったものが浮かび上がる速さ (ワールド単位 / 秒)
const DROP_CHUNK = 192;         // 止まっているものの区画の一辺 (ワールド単位 = ブロック 8 個)
const DROP_GRID = Math.ceil(WORLD_R * 2 / DROP_CHUNK) + 2;   // 区画の数 (一辺)

// フラグメントの落とし物 (素材の番号の代わり。MATS には無い番号)
const DROP_FRAG = 255;
/* 宝石 (ジェム) の落とし物: DROP_GEM + 宝石の番号 (data/gem.js の GEM_KEYS の番号)。
   拾うと積み荷ではなく持ち物 (state.gems) に入る (積載量を使わない・耐久切れでも落とさない)。拾えるのは自機とサブ機 */
const DROP_GEM = 160;
/* 秘宝 (激レア鉱石を砕くと出る: game/sword.js) の落とし物: DROP_SWORD + 秘宝の番号 (data/sword.js の SWORD_KEYS の番号)。
   宝石と同じく持ち物 (state.swords) に入り、拾えるのは自機だけ。dropIsGem は宝石と秘宝の両方 (= 持ち物になる落とし物) で真 */
const DROP_SWORD = 192;   // (秘宝 40 個: 192〜231。宝石は 160〜188)
const dropIsGem = m => m >= DROP_GEM && m < DROP_FRAG;
const dropIsSword = m => m >= DROP_SWORD && m < DROP_FRAG;
const DROP_FRAG_WAIT_MS = 380;   // フラグメントがはじけ出てから、自機へ吸い込まれ始めるまで (はじけるのを見せる)
const DROP_FRAG_PULL = 1.6;      // フラグメントを吸い込む強さ (素材の何倍。基地の端からでもすぐ届く)
let dropFragAll = false;         // いま基地の中のフラグメントを全部、自機へ吸い込むか (自機が宇宙基地の中にいる。dropColSet が書く)
const dropIsFrag = m => m === DROP_FRAG;
// 船の吸引範囲 (将来、強化で広げるならここ)
const dropMagR = () => DROP_MAG_R;
/* 拾う者: 0 = 自機 / k + 1 = サブ機 k / 1 + サブ機の数 + q = オプション q (体では拾わない。吸引範囲 0) /
   DROP_SHIPS + 船 × ボットの受け口の数 + 受け口 = その船のフラワーボット (dropFlowerCol)
   位置・吸い寄せる範囲 r・積み荷に入れる船 own (SHIPS の番号。オプションとそのフラワーボットは自機 = 0)・いま拾えるか。
   updateDrops のはじめに書く (毎フレーム何も作らない) */
const DROP_SHIPS = SHIPS.length;
const DROP_COLS = DROP_SHIPS * (1 + BOT_SLOTS.length);
const dropFlowerCol = (ship, k) => DROP_SHIPS + ship * BOT_SLOTS.length + k;
// on = 素材を拾えるか (持ち主の積み荷に空きがある) / frag = フラグメントを拾えるか (自機だけ。積み荷とは別) /
// hunt = 持ち主のサブ機が優先採掘で素材を追いかけている (優先の素材だけ拾う: game/sub.js の subTakes)
const dropCol = { x: new Float32Array(DROP_COLS), y: new Float32Array(DROP_COLS), r: new Float32Array(DROP_COLS), own: new Uint8Array(DROP_COLS), on: new Uint8Array(DROP_COLS), frag: new Uint8Array(DROP_COLS), gem: new Uint8Array(DROP_COLS), suck: new Uint8Array(DROP_COLS), hunt: new Uint8Array(DROP_COLS) };
for (let c = 0; c < DROP_COLS; c++){ const s = c < DROP_SHIPS ? c : ((c - DROP_SHIPS) / BOT_SLOTS.length) | 0; dropCol.own[c] = SHIPS[s].opt ? 0 : s; }
function dropColSet(){
  const C = dropCol;
  // 宝石 (蔦晶) が挿してあると、蔦が伸びている間だけ吸引範囲が広がる (game/gem.js の gemMagK)
  const magR = DROP_MAG_R * gemMagK;
  C.x[0] = player.x; C.y[0] = player.y; C.on[0] = !rescue.on && !cargoFull() ? 1 : 0; C.frag[0] = !rescue.on ? 1 : 0; C.r[0] = magR;
  C.gem[0] = !rescue.on ? 1 : 0;   // 宝石は積み荷が満杯でも拾える
  dropFragAll = C.frag[0] === 1 && insideBase(player.x, player.y);
  for (let k = 0; k < SUB_MAX; k++){
    C.on[k + 1] = subDropCol(subs[k], C, k + 1) ? 1 : 0;   // game/sub.js (位置も書く)
    C.frag[k + 1] = 0; C.gem[k + 1] = subs[k].S && !subs[k].stow ? 1 : 0; C.r[k + 1] = magR; C.hunt[k + 1] = subs[k].hunt ? 1 : 0;
  }
  // オプション: 体では拾わない (r = 0)。拾えるかは自機と同じ (そのフラワーボットが自機の積み荷へ拾う)
  for (let q = 0; q < OPT_MAX; q++){
    const o = opts[q], s = o.ship.id;
    C.x[s] = o.x; C.y[s] = o.y; C.r[s] = 0; C.on[s] = o.O ? C.on[0] : 0; C.frag[s] = C.gem[s] = C.hunt[s] = 0;
  }
  // フラワーボット: 飛んでいて、持ち主が拾えるときだけ
  for (let s = 0; s < DROP_SHIPS; s++){
    const sh = SHIPS[s], L = sh.bots, eq = sh.active() ? sh.eq() : null;
    for (let k = 0; k < L.length; k++){
      const c = dropFlowerCol(s, k), b = L[k], e = eq ? equipOf(eq, b.slot) : null;
      const gs = gemBotSuck(e);   // 宝石 (花蜜晶): フラワーボット以外のボットも落とし物を拾う (game/gem.js)
      C.frag[c] = C.gem[c] = C.suck[c] = 0; C.hunt[c] = C.hunt[s];
      if (!e || (!e.grab && !gs) || !b.active){ C.on[c] = 0; continue; }
      if (!e.grab) C.suck[c] = 1;   // 宝石 (花蜜晶) だけで拾う者になったボット
      C.on[c] = C.on[s]; C.x[c] = b.x; C.y[c] = b.y;
      C.r[c] = e.grab ? grabSuck(e) * awkSuck(e, b) : gs;   // 覚醒: 花の香り・花吹雪 (game/awake.js)
      if (C.on[c] && e.grab) C.r[C.own[c]] = Math.max(C.r[C.own[c]], magR * awkMag(e));      // 覚醒: 花畑 (持ち主の吸引範囲。オプションのフラワーボットは自機の)
    }
  }
}
// 拾う者 c が、いま素材 m (番号。DROP_FRAG も) を拾えるか。サブ機 (とそのフラワーボット) は、優先の素材を追いかけている間はそれだけ (game/sub.js の subTakes)
const dropCanTake = (c, m) => m === DROP_FRAG ? dropCol.frag[c] === 1 : dropIsGem(m) ? dropCol.gem[c] === 1
  : dropCol.on[c] === 1 && !state.skip[MATS[m].key] && (dropCol.hunt[c] === 0 || dropHuntTakes(c, m));
const dropHuntTakes = (c, m) => subs[dropCol.own[c] - 1].rank[m] > 0;
// 拾わない素材か (フラグメント・宝石は拾わないにできない)
const dropSkipped = m => m !== DROP_FRAG && !dropIsGem(m) && !!state.skip[MATS[m].key];
// 拾う者 c に素材 m を n 個積む。積めた数を返す。フラグメントは積み荷ではなく、そのまま持ち物 (state.frag) へ
function dropColAdd(c, m, n, x, y, now){
  if (m === DROP_FRAG){ state.frag += n; return n; }
  if (dropIsSword(m)) return swordGot(m - DROP_SWORD, n, x, y, now);   // 剣は持ち物へ (game/sword.js)
  if (dropIsGem(m)) return gemGot(m - DROP_GEM, n, x, y, now);   // 宝石は持ち物へ (game/gem.js)
  const o = dropCol.own[c], got = o ? subCargoAddN(subs[o - 1], MATS[m], n) : cargoAddN(MATS[m], n);
  if (got > 0 && dropCol.suck[c]) gemSucked();   // 宝石 (花蜜晶) で拾ったボット (game/gem.js)
  return got;
}
/* フラワーボット (拾う者 c) の行き先: 持ち主 (ox, oy) から R 以内で止まっている山のうち、ボット (bx, by) にいちばん近いもの (無ければ -1)
   待ち時間が過ぎていて、拾えるもの。持ち主の吸引範囲のすぐそばのものは持ち主が拾うので選ばない。区画のリストを見るだけ (何も作らない) */
function dropNearestFor(c, bx, by, ox, oy, R, now){
  const D_ = drops;
  if (!D_.n || !dropCol.on[c]) return -1;
  const ro = dropCol.r[dropCol.own[c]] * 0.8, R2 = R * R, near2 = ro * ro;   // (持ち主の吸引範囲の 8 割の内側だけ外す: その外は取りに行く。覚醒の花畑で広がる)
  const cx0 = dropChunkC(ox - R), cx1 = dropChunkC(ox + R), cy0 = dropChunkC(oy - R), cy1 = dropChunkC(oy + R);
  let best = -1, bd = Infinity;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
    for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0; j = D_.nx[j]){
      const x = D_.x[j], y = D_.y[j], ex = x - ox, ey = y - oy, e2 = ex * ex + ey * ey;
      if (e2 > R2 || e2 < near2) continue;
      const dx = x - bx, dy = y - by, d = dx * dx + dy * dy;
      if (d < bd && now - D_.born[j] >= DROP_WAIT_MS && dropCanTake(c, D_.m[j])){ bd = d; best = j; }
    }
  }
  return best;
}

// st: 0 = 空き / 1 = 飛んでいる / 2 = 止まっている / 3 = 自機へ吸い寄せられている
const drops = {
  n: 0,          // 使っている枠 (山) の数
  items: 0,      // 落ちている素材の数 (山の数の合計)
  magN: 0,       // いま自機へ吸い寄せられている山の数 (吸引範囲の輪を出す: render/drops.js)
  pullN: new Uint16Array(DROP_COLS),   // 拾う者ごとの、いま吸い寄せられている山の数 (フラワーボットの花びら: game/bot.js)
  x: new Float32Array(DROP_MAX), y: new Float32Array(DROP_MAX),
  vx: new Float32Array(DROP_MAX), vy: new Float32Array(DROP_MAX),
  m: new Uint8Array(DROP_MAX), st: new Uint8Array(DROP_MAX),
  to: new Uint8Array(DROP_MAX),       // 吸い寄せているのは誰か (0 = 自機 / k + 1 = サブ機 k)
  cnt: new Uint16Array(DROP_MAX),     // 山の数
  ph: new Float32Array(DROP_MAX),     // ゆれの位相 (描画用)
  born: new Float64Array(DROP_MAX),   // 生まれた時刻 (ms。吸い寄せるまでの待ち・描画の飛び出し)
  // 動くもの (st 1・3) の詰めた並びと、その中の位置
  act: new Int32Array(DROP_MAX), actN: 0, apos: new Int32Array(DROP_MAX),
  // 止まっているもの (st 2) の区画ごとの連結リスト
  head: new Int32Array(DROP_GRID * DROP_GRID),
  nx: new Int32Array(DROP_MAX), pv: new Int32Array(DROP_MAX), ck: new Int32Array(DROP_MAX),
  // 空き枠の積み上げ・あふれたときに上書きを探し始める位置
  free: new Int32Array(DROP_MAX), freeN: 0, evict: 0,
  dirty: false,  // 前回の保存から変わったか
};

const dropChunkC = v => clamp(Math.floor((v + WORLD_R) / DROP_CHUNK), 0, DROP_GRID - 1);

function dropsClear(){
  const D_ = drops;
  D_.st.fill(0); D_.cnt.fill(0); D_.ck.fill(-1); D_.head.fill(-1);
  D_.n = D_.items = D_.magN = D_.actN = 0; D_.pullN.fill(0);
  for (let i = 0; i < DROP_MAX; i++) D_.free[i] = DROP_MAX - 1 - i;
  D_.freeN = DROP_MAX; D_.evict = 0; D_.dirty = true;
}

/* ---------- 並びとリストの出し入れ (どれも O(1)) ---------- */
function dropActAdd(i){ const D_ = drops; D_.apos[i] = D_.actN; D_.act[D_.actN++] = i; }
function dropActRemove(i){
  const D_ = drops, k = D_.apos[i], last = D_.act[--D_.actN];
  D_.act[k] = last; D_.apos[last] = k;
}
function dropGridAdd(i){
  const D_ = drops, c = dropChunkC(D_.y[i]) * DROP_GRID + dropChunkC(D_.x[i]), h = D_.head[c];
  D_.ck[i] = c; D_.pv[i] = -1; D_.nx[i] = h;
  if (h >= 0) D_.pv[h] = i;
  D_.head[c] = i;
}
function dropGridRemove(i){
  const D_ = drops, c = D_.ck[i], p = D_.pv[i], n = D_.nx[i];
  if (c < 0) return;
  if (p >= 0) D_.nx[p] = n; else D_.head[c] = n;
  if (n >= 0) D_.pv[n] = p;
  D_.ck[i] = -1;
}
// 枠を空ける (並び・リストからは呼ぶ側で外しておく)
function dropFree(i){
  const D_ = drops;
  D_.items -= D_.cnt[i];
  D_.st[i] = 0; D_.cnt[i] = 0; D_.n--;
  D_.free[D_.freeN++] = i;
  D_.dirty = true;
}
// 空き枠を1つ取る。無ければ、止まっている山を古い順 (上書きの位置から) に消して使う
function dropAlloc(){
  const D_ = drops;
  if (!D_.freeN){
    let i = -1;
    for (let k = 0; k < DROP_MAX; k++){
      const j = (D_.evict + k) % DROP_MAX;
      if (D_.st[j] === 2){ i = j; break; }
    }
    if (i < 0){ i = D_.evict; dropActRemove(i); } else dropGridRemove(i);   // 全部動いているときは、それを消す
    D_.evict = (i + 1) % DROP_MAX;
    dropFree(i);
  }
  const i = D_.free[--D_.freeN];
  D_.n++;
  return i;
}

// (x, y) で素材 m (番号) のブロックが壊れた: 素材が飛び散る (n 個で1つの山。省略で 1 個)
function spawnDrop(x, y, m, now, n){
  const D_ = drops, i = dropAlloc(), c = n > 1 ? Math.min(n, DROP_STACK_MAX) : 1;
  const far = Math.random() < DROP_FAR;
  // 外向き (惑星の中心から離れる向き) を少し多めに: 跳ね上がってから落ちる
  const len = Math.hypot(x, y) || 1, ux = x / len, uy = y / len;
  const a = Math.random() * Math.PI * 2, sp = far ? 220 + Math.random() * 140 : 80 + Math.random() * 90, up = far ? 0.9 : 0.6;
  D_.x[i] = x + (Math.random() - 0.5) * 8; D_.y[i] = y + (Math.random() - 0.5) * 8;
  D_.vx[i] = Math.cos(a) * sp + ux * sp * up; D_.vy[i] = Math.sin(a) * sp + uy * sp * up;
  D_.m[i] = m; D_.st[i] = 1; D_.cnt[i] = c; D_.ph[i] = Math.random() * 6.28; D_.born[i] = now;
  D_.items += c; D_.dirty = true;
  dropActAdd(i);
  return i;
}

// (x0, y0) から (x, y) へ向かって、フラグメントが n 個 飛び散る (大水晶の接点から外へ: game/crystal.js)
// k = 勢い (一片が割れてまとめて出るときは 1.7: 広く・速くはじける)
function spawnFragDrop(x, y, x0, y0, n, now, k = 1){
  const i = spawnDrop(x, y, DROP_FRAG, now, n), D_ = drops;
  const len = Math.hypot(x - x0, y - y0) || 1, a = Math.atan2(y - y0, x - x0) + (Math.random() - 0.5) * 2.2 * Math.min(k, 1.4), sp = (90 + Math.random() * 170) * k;
  D_.x[i] = x + (x - x0) / len * 4; D_.y[i] = y + (y - y0) / len * 4;
  D_.vx[i] = Math.cos(a) * sp; D_.vy[i] = Math.sin(a) * sp;
  return i;
}

// 宝石が 1 つ飛び散る (game/gem.js の gemRoll から。上へ高く跳ね上がって目につく)。剣も同じ (game/sword.js: id = DROP_SWORD + 剣の番号)
function spawnGemDrop(x, y, gi, now, id){
  const i = spawnDrop(x, y, id === undefined ? DROP_GEM + gi : id, now), D_ = drops;
  const len = Math.hypot(x, y) || 1, sp = 150 + Math.random() * 90, a = Math.random() * Math.PI * 2;
  D_.vx[i] = Math.cos(a) * sp * 0.4 + x / len * sp; D_.vy[i] = Math.sin(a) * sp * 0.4 + y / len * sp;
  return i;
}

const dropSolidAt = (x, y) => blockAlive(w2g(x), w2g(y));
// 宇宙基地の壁の内側か (ローカル座標。フラグメントはここでは重力が無く、壁で跳ねる)
const FRAG_BX = BASE_HALF_W - BASE_WALL - DROP_R, FRAG_BY0 = BASE_TOP + BASE_WALL + DROP_R, FRAG_BY1 = BASE_BOT - BASE_WALL - DROP_R;
const dropInBase = (x, y) => { const lx = x - BASE_X, ly = y - BASE_Y; return lx > -FRAG_BX - 2 && lx < FRAG_BX + 2 && ly > FRAG_BY0 - 2 && ly < FRAG_BY1 + 2; };

// 基地の中のフラグメントを dt 秒だけ進める: 重力なし・空気の抵抗で止まる・壁で跳ねる
function dropFlyFrag(i, dt, kd){
  const D_ = drops;
  let vx = D_.vx[i] * kd, vy = D_.vy[i] * kd, lx = D_.x[i] - BASE_X + vx * dt, ly = D_.y[i] - BASE_Y + vy * dt;
  if (lx < -FRAG_BX){ lx = -FRAG_BX; vx = -vx * 0.5; } else if (lx > FRAG_BX){ lx = FRAG_BX; vx = -vx * 0.5; }
  if (ly < FRAG_BY0){ ly = FRAG_BY0; vy = -vy * 0.5; } else if (ly > FRAG_BY1){ ly = FRAG_BY1; vy = -vy * 0.5; }
  D_.x[i] = BASE_X + lx; D_.y[i] = BASE_Y + ly; D_.vx[i] = vx; D_.vy[i] = vy;
  if (vx * vx + vy * vy < DROP_REST_V * DROP_REST_V) dropRest(i);
}

// 止まった: 動くものの並びから外し、近くに同じ素材の山があればまとめる (無ければ区画のリストへ)
function dropRest(i){
  const D_ = drops;
  dropActRemove(i);
  D_.st[i] = 2; D_.vx[i] = D_.vy[i] = 0; D_.dirty = true;
  const x = D_.x[i], y = D_.y[i], m = D_.m[i], r2 = DROP_MERGE_R * DROP_MERGE_R;
  for (let j = D_.head[dropChunkC(y) * DROP_GRID + dropChunkC(x)]; j >= 0; j = D_.nx[j]){
    if (D_.m[j] !== m || D_.cnt[j] + D_.cnt[i] > DROP_STACK_MAX) continue;
    const dx = D_.x[j] - x, dy = D_.y[j] - y;
    if (dx * dx + dy * dy > r2) continue;
    D_.cnt[j] += D_.cnt[i];
    if (D_.born[i] > D_.born[j]) D_.born[j] = D_.born[i];   // まとめた山は新しい方の時刻 (出たばかりの分は待たせる)
    D_.cnt[i] = 0;   // (数は山へ移したので、dropFree で落ちている数から引かない)
    dropFree(i);
    return;
  }
  dropGridAdd(i);
}

// 止まっていたものが、また動き出す
function dropWakeOne(i){
  dropGridRemove(i);
  drops.st[i] = 1;
  dropActAdd(i);
}

// 飛んでいる1つを dt 秒だけ進める (kd = 空気の抵抗の倍率)。x と y を別々に動かし、ブロックに当たった向きだけ跳ね返す
function dropFly(i, dt, kd){
  const D_ = drops;
  let x = D_.x[i], y = D_.y[i], vx = D_.vx[i], vy = D_.vy[i];
  if (D_.m[i] === DROP_FRAG && dropInBase(x, y)){ dropFlyFrag(i, dt, kd); return; }
  // 重力の中心: 惑星の中心 (四隅の星の近くでは その星の中心: game/corner.js)
  const ck = cornerNear(x, y), rx = ck < 0 ? x : x - cornerCX(ck), ry = ck < 0 ? y : y - cornerCY(ck), len = Math.hypot(rx, ry) || 1;
  // ブロックの中にいる (水が流れ込んで埋まった: game/water.js): 外側 (重力の中心から離れる向き) へ浮かび上がる
  if (dropSolidAt(x, y)){
    D_.x[i] = x + rx / len * DROP_FLOAT * dt; D_.y[i] = y + ry / len * DROP_FLOAT * dt;
    D_.vx[i] = rx / len * 40; D_.vy[i] = ry / len * 40;
    return;
  }
  vx -= rx / len * DROP_GRAV * dt; vy -= ry / len * DROP_GRAV * dt;
  vx *= kd; vy *= kd;   // 空気の抵抗 (kd = exp(-DROP_DRAG × dt)。フレームで1回だけ計算する)
  let hit = false;
  const nx = x + vx * dt, sx = vx > 0 ? DROP_R : -DROP_R;
  if (dropSolidAt(nx + sx, y)){ vx = -vx * 0.45; vy *= 0.8; hit = true; } else x = nx;
  const ny = y + vy * dt, sy = vy > 0 ? DROP_R : -DROP_R;
  if (dropSolidAt(x, ny + sy)){ vy = -vy * 0.45; vx *= 0.8; hit = true; } else y = ny;
  // 宙域の外へ出たら消える
  if (x * x + y * y > WORLD_R * WORLD_R){ dropActRemove(i); dropFree(i); return; }
  D_.x[i] = x; D_.y[i] = y; D_.vx[i] = vx; D_.vy[i] = vy;
  if (hit && vx * vx + vy * vy < DROP_REST_V * DROP_REST_V) dropRest(i);
}

// 止まっているものの下 (惑星の中心の向き)・横・上にブロックがあるか
function dropSupported(i){
  const D_ = drops, x = D_.x[i], y = D_.y[i], r = DROP_R + 3;
  if (D_.m[i] === DROP_FRAG && dropInBase(x, y)) return true;   // 基地の中のフラグメントは浮かんで止まっている
  const ck = cornerNear(x, y), rx = ck < 0 ? x : x - cornerCX(ck), ry = ck < 0 ? y : y - cornerCY(ck), len = Math.hypot(rx, ry) || 1;   // (下 = 重力の中心の向き)
  return dropSolidAt(x - rx / len * r, y - ry / len * r) || dropSolidAt(x + r, y) || dropSolidAt(x - r, y) || dropSolidAt(x, y + r) || dropSolidAt(x, y - r);
}

// セル (gx, gy) のブロックが壊れた (game/drill.js の breakBlock から): そのまわりで止まっていたものが支えを失ったら、また落ちる
function dropsWake(gx, gy){
  const D_ = drops;
  if (!D_.n) return;
  const pad = DROP_R + 4, x0 = g2w(gx) - pad, x1 = g2w(gx) + BS + pad, y0 = g2w(gy) - pad, y1 = g2w(gy) + BS + pad;
  const cx0 = dropChunkC(x0), cx1 = dropChunkC(x1), cy0 = dropChunkC(y0), cy1 = dropChunkC(y1);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
    for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0;){
      const nj = D_.nx[j];   // (起こすとリストから外れるので、先に次を覚えておく)
      const x = D_.x[j], y = D_.y[j];
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !dropSupported(j)) dropWakeOne(j);
      j = nj;
    }
  }
}

// セル (gx, gy) に水が流れ込んだ (game/water.js): その中で止まっていたものは浮かび上がる
function dropsFlood(gx, gy){
  const D_ = drops;
  if (!D_.n) return;
  const x0 = g2w(gx) - DROP_R, x1 = g2w(gx) + BS + DROP_R, y0 = g2w(gy) - DROP_R, y1 = g2w(gy) + BS + DROP_R;
  const cx0 = dropChunkC(x0), cx1 = dropChunkC(x1), cy0 = dropChunkC(y0), cy1 = dropChunkC(y1);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
    for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0;){
      const nj = D_.nx[j], x = D_.x[j], y = D_.y[j];
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && dropSolidAt(x, y)) dropWakeOne(j);
      j = nj;
    }
  }
}

function updateDrops(dt, now){
  const D_ = drops, C = dropCol;
  D_.magN = 0; D_.pullN.fill(0);
  if (!D_.n) return;
  dropColSet();
  const kd = Math.exp(-DROP_DRAG * dt), kp = Math.exp(-5 * dt), get2 = DROP_GET_R * DROP_GET_R, K2 = DROP_MAG_KEEP * DROP_MAG_KEEP;

  // 1. 拾う者のまわりの区画で止まっているもの: 吸引範囲に入っていたら吸い寄せ始める
  for (let c = 0; c < DROP_COLS; c++){
    if (!C.on[c] && !C.frag[c] && !C.gem[c]) continue;
    const px = C.x[c], py = C.y[c], R = C.r[c], R2 = R * R;
    const cx0 = dropChunkC(px - R), cx1 = dropChunkC(px + R), cy0 = dropChunkC(py - R), cy1 = dropChunkC(py + R);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
      for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0;){
        const nj = D_.nx[j];
        const dx = px - D_.x[j], dy = py - D_.y[j];
        if (dx * dx + dy * dy < R2 && now - D_.born[j] >= DROP_WAIT_MS && dropCanTake(c, D_.m[j])){ dropWakeOne(j); D_.st[j] = 3; D_.to[j] = c; }
        j = nj;
      }
    }
  }

  // 1b. 自機が宇宙基地の中にいれば、基地の中で止まっているフラグメントは、どこにあっても自機へ吸い込む (基地の区画だけを見る)
  if (dropFragAll){
    const cx0 = dropChunkC(BASE_X - BASE_HALF_W), cx1 = dropChunkC(BASE_X + BASE_HALF_W), cy0 = dropChunkC(BASE_Y + BASE_TOP), cy1 = dropChunkC(BASE_Y + BASE_BOT);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
      for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0;){
        const nj = D_.nx[j];
        if (D_.m[j] === DROP_FRAG && now - D_.born[j] >= DROP_FRAG_WAIT_MS){ dropWakeOne(j); D_.st[j] = 3; D_.to[j] = 0; }
        j = nj;
      }
    }
  }

  // 2. 動いているものだけを回す (後ろから回す: 外したときに入れ替わりで来るのは、もう回した末尾のもの)
  let got = 0, rare = 0, frag = 0;
  for (let k = D_.actN - 1; k >= 0; k--){
    const i = D_.act[k];
    if (D_.st[i] === 1){
      // 飛んでいるもの: 待ち時間が過ぎて、どちらかの吸引範囲に入ったら吸い寄せる (自機が先)
      let c = -1;
      if (dropFragAll && D_.m[i] === DROP_FRAG && now - D_.born[i] >= DROP_FRAG_WAIT_MS) c = 0;   // フラグメント: はじけ出たら自機へ
      else if (now - D_.born[i] >= DROP_WAIT_FLY_MS){
        for (let q = 0; q < DROP_COLS; q++){
          if (!dropCanTake(q, D_.m[i])) continue;
          const dx = C.x[q] - D_.x[i], dy = C.y[q] - D_.y[i];
          if (dx * dx + dy * dy < C.r[q] * C.r[q]){ c = q; break; }
        }
      }
      if (c < 0){ dropFly(i, dt, kd); continue; }
      D_.st[i] = 3; D_.to[i] = c;
    }
    const c = D_.to[i], dx = C.x[c] - D_.x[i], dy = C.y[c] - D_.y[i], d2 = dx * dx + dy * dy, R = C.r[c];
    // 吸い寄せられている: 範囲の外へ離れた・満杯になった・拾わないにした → 吸引が切れて、その場に落ちる
    const m = D_.m[i], all = m === DROP_FRAG && dropFragAll;   // (基地の中のフラグメントは、どれだけ離れていても吸い込む)
    if (!dropCanTake(c, m) || (!all && d2 > R * R * K2)){ D_.st[i] = 1; D_.vx[i] *= 0.3; D_.vy[i] *= 0.3; continue; }
    if (d2 < get2){
      const n = D_.cnt[i], t = dropColAdd(c, m, n, D_.x[i], D_.y[i], now);   // 積めた数 (game/cargo.js・game/sub.js。フラグメントは state.frag・宝石は state.gems へ)
      if (t > 0 && c >= DROP_SHIPS){ flowerGot(c, m, t, now); if (!C.own[c]) panelDirty = true; }   // フラワーボット: 持ち主の船へ飛ばして見せる (音は届いたとき: game/bot.js)
      else if (t > 0 && !c){ if (m === DROP_FRAG) frag += t; else if (!dropIsGem(m)){ got += t; if (MATS[m].rare) rare = 1; } }   // (宝石を拾う音は game/gem.js の gemGot)
      if (t >= n){ dropActRemove(i); dropFree(i); }
      else { D_.cnt[i] = n - t; D_.items -= t; D_.st[i] = 1; D_.dirty = true; if (!t){ C.on[c] = 0; C.on[C.own[c]] = 0; } }   // 積みきれなかった分は、その場に落ちる
      continue;
    }
    // 拾う者へ向かって加速する (ブロックは通り抜ける)。ふつうの速さなら追いつき、高速移動なら振り切られる
    if (!c && !all) D_.magN++;   // (自機の吸引範囲の輪: render/drops.js。基地の中のフラグメントは輪を出さない)
    D_.pullN[c]++;
    const d = Math.sqrt(d2), pull = (2400 + (R - Math.min(d, R)) * 30) * (all ? DROP_FRAG_PULL : 1);
    D_.vx[i] += dx / d * pull * dt; D_.vy[i] += dy / d * pull * dt;
    D_.vx[i] *= kp; D_.vy[i] *= kp;
    D_.x[i] += D_.vx[i] * dt; D_.y[i] += D_.vy[i] * dt;
  }
  if (got){ sndPickup(got, rare, now); panelDirty = true; }   // game/sound.js
  if (frag){ sndFragPickup(now); panelDirty = true; }   // フラグメントは小さく (大水晶を削っている間ずっと続くので)
}

/* ---------- 保存 (core/state.js の saveState から) ----------
   1つの山 = 7 バイト (x: int16 / y: int16 / 素材: uint8 / 数: uint16) を詰めて base64 にする。変わったときだけ作り直す */
const DROP_REC = 7;
function dropsSave(){
  const D_ = drops;
  if (!D_.dirty && typeof state.drops === "string") return;
  D_.dirty = false;
  const b = new Uint8Array(D_.n * DROP_REC), v = new DataView(b.buffer);
  let o = 0;
  for (let i = 0; i < DROP_MAX && o < b.length; i++){
    if (D_.st[i] === 0) continue;
    v.setInt16(o, clamp(Math.round(D_.x[i]), -32767, 32767), true);
    v.setInt16(o + 2, clamp(Math.round(D_.y[i]), -32767, 32767), true);
    v.setUint8(o + 4, D_.m[i]); v.setUint16(o + 5, D_.cnt[i], true);
    o += DROP_REC;
  }
  let s = "";
  for (let k = 0; k < o; k += 8190) s += String.fromCharCode.apply(null, b.subarray(k, Math.min(o, k + 8190)));
  state.drops = btoa(s);
}
function dropsLoad(){
  dropsClear();
  let s = "";
  try { s = typeof state.drops === "string" ? atob(state.drops) : ""; } catch (e) { s = ""; }
  const D_ = drops, b = new Uint8Array(s.length);
  for (let k = 0; k < s.length; k++) b[k] = s.charCodeAt(k);
  const v = new DataView(b.buffer);
  for (let o = 0; o + DROP_REC <= b.length && D_.n < DROP_MAX; o += DROP_REC){
    const x = v.getInt16(o, true), y = v.getInt16(o + 2, true), m = v.getUint8(o + 4), c = v.getUint16(o + 5, true);
    if ((!MATS[m] && m !== DROP_FRAG && !(dropIsSword(m) ? SWORD_KEYS[m - DROP_SWORD] : dropIsGem(m) && GEM_KEYS[m - DROP_GEM])) || !c) continue;
    const i = dropAlloc();
    D_.x[i] = x; D_.y[i] = y; D_.vx[i] = D_.vy[i] = 0; D_.m[i] = m; D_.cnt[i] = c;
    D_.ph[i] = Math.random() * 6.28; D_.born[i] = -1e9; D_.items += c;
    D_.st[i] = 2; dropGridAdd(i);
    if (!dropSupported(i) || dropSolidAt(x, y)) dropWakeOne(i);   // 宙に浮いていたものは落ちる・水に埋まっていたものは浮かぶ
  }
  D_.dirty = false;
}
dropsLoad();
