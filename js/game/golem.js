"use strict";
/* =========================================================
   game/golem.js - 遺跡のゴーレム (ユーザーの指示: 少し変わったボット。自機とは別に、いつも独りで外で働く。
   積み荷のゲージを持ち、素材を集めながらその場でジャンプして、着地の衝撃で浮いたブロックを惑星へ落とす。
   積み荷がいっぱいになったら基地へ戻る。ちゃんと外で活躍してから戻る)

   動き (数字は data/ruins.js)。行き先へはブロックを通り抜けて飛ぶ。耐久は無い。立つのは地面の上 (golemStandAt)
   ユーザーの指示: **惑星に落ちている素材を全部回収し、回収するものが無くなったら帰還する** (都度持って帰らない)・
                   **回収の間に惑星の圧縮 (浮いたかたまりを落とす) を徹底する**・積み荷は前の 2 倍 (data/ruins.js の GOLEM_BAG)
   - 回収: 外にいる間は毎フレーム、まわり GOLEM_GRAB_R の落とし物を積み荷へ吸い寄せる (golemSuck。飛んでいる途中でも)。
       着地の衝撃では、衝撃の届く範囲 (golemShock × GOLEM_LAND_GRAB) まで吸い寄せる。拾いに行く山は **惑星のどこでも** (golemFindDrop)
   - 探す (SEEK): 積み荷がいっぱい → 帰る
                  → その場で攻撃できる (1 回の外回りで GOLEM_WORK_SEC 秒まで) → 攻撃
                  → 惑星に落ちたままの山 (GOLEM_DROP_WAIT_MS たったもの。穴の底・星の反対側も) → 拾いに行く
                  → 落ちたばかりの山がそばにある (golemDropPending) → 拾えるようになるまで待つ (1 回の外回りで GOLEM_PEND_SEC まで。拳で砕き続けて帰れなくならない)
                  → 浮いたかたまり (近いもの) → 横に立って跳び、惑星へ落とす (積み荷があっても = 回収の間の圧縮。続けて GOLEM_CHUNK_MISS 回落とせなければ、その外回りではあきらめる)
                  → 積み荷が 1 つでもある → 回収するものが無くなったので帰る
                  → 外まわりの見回り (となりの地面へ。行く途中でも、山が見つかれば山へ)
   - 攻撃 (WORK): **その場に立ってブロックを攻撃する** (石の拳で殴る・ファンネルを飛ばして撃つ)。進化していなければ (golemCanAttack が false) 見回って跳ぶ (着地の衝撃が攻撃)。
       GOLEM_WORK_SEC 秒 か たたける物が無くなるまで立ち続ける (素材が落ちても攻撃をやめない。まわりは吸い寄せる)。終わったら 惑星じゅうの素材を拾って帰る。
       行き先に着いたとき・跳び終わったときも、攻撃できるブロックがあれば この段へ (golemAfterArrive。拾いに来たときは除く)
   - 跳ぶ (JUMP): **意味があるときだけ** (ユーザーの指示: 意味のない時はジャンプしない。golemJumpWorth):
       地面に足が着いていて (宙を飛んでいる間は跳ばない)、衝撃の届く所に 砕けるむき出しのブロック (外まわりだけ) か
       落とせる浮いたかたまり (地中でも) があるとき。素材を拾いに行く途中は、浮いたかたまりが届くときだけ跳ぶ (圧縮の徹底。砕くだけなら回収が先)。
       意味が無ければ GOLEM_HOP_WAIT 秒あけてまた確かめる。跳ぶのは 行き先に着いたとき と、外にいる間は GOLEM_HOP_SEC ごと
       (かがんで → 跳んで → 着地)。着地 (golemLand) の衝撃で
       1. まわりの落とし物を広く吸い寄せて積み荷へ (上限まで)
       2. 衝撃の届く範囲 (golemShock) の浮いたかたまりを惑星へ落とす (golemShockAt → golemFall)。
          いちばん中心に近いブロックから順に、真下 (中心の向き) の空いている所 (水の中は沈む) を決めて落ちていき、着いたらそこに積もる
       3. 足もとのむき出しのブロックをわずかに砕く (golemShockHit。ユーザーの指示: 初期状態でも衝撃波でわずかにダメージ)
     → 行き先の手前なら そのまま進み、着いていれば少し止まって (LAND) また探す
   - 進化 (3 段。data/ruins.js の GOLEM_TIERS と GOLEM_AWK。ユーザーの指示): 段が上がっても前の段の効果は残る
       1 (Lv3) 石の拳: 攻撃の段 (WORK) で地面に足が着いている間、1 秒に hz 回 拳を飛ばし、まわり range の広い範囲のブロックを殴る
          (着いた所の半径 r をまとめて・続けて chain 回 別のブロックへ。golemFistStep / golemFistFly。威力そのまま)
       2 (Lv6) 疾風の脚: 飛ぶ速さ × mul (golemSpeed。render/ruins.js で残像)
       3 (Lv9) 虹晶のファンネル: n 基が本体から離れて飛び、まわり range のむき出しのブロックを自分で選んで撃つ (golemFunStep。威力 × pct %)
     どれも耐久は使わない (ゴーレムに耐久は無い)。硬いブロック (装甲 + 地圧が威力より高い) は狙わない。大水晶は削らない (共鳴を勝手に使わない)
   - 帰る (HOME) → 投げ入れる (THROW): 宇宙基地の屋根の上から倉庫へ (depositMain: 倉庫の区画へ飛ぶ・大水晶の共鳴も溜まる。経験値は自機に入る = deliverXp) → また外へ
   - 自機 (入港しているときは除く)・出撃しているサブ機のそばには手を出さない (取り合わない): ブロックと浮いたかたまりは GOLEM_AWAY・
     落とし物は すぐそば (GOLEM_DROP_AWAY) だけ譲る (その人が吸い込める所。遠くに置き捨てられた山はゴーレムが拾う)
   - 生まれたときから浮いているもの (雲・浮島 …) は落とさない (gscan.nat)
   浮いたかたまりを見つけるのは「つながり調べ」(gscan): 惑星の全部のブロック (水を除く) をつながりごとに数える。重くならないように
   1 フレームに GSCAN_SLICE セルずつ進め、終わったら GSCAN_SEC 秒あけて (星が変わっていれば) また数える。いちばん大きなかたまり = 惑星の本体。
   落とす直前にもう一度、そのかたまりが本当に浮いているか (GOLEM_FLOAT_MAX 個以内で閉じているか) を確かめる (golemComp)
   落ちている途中のブロックは型付き配列 (golemFallQ。落ちる先は golemRes で取っておく)。見た目が変わるセルは paintCell を通す。
   セーブするときは、落ちている途中のブロックをゴーレムが受け止めたことにする (golemSave → state.golem.fall → 読み込むと積み荷)
   描画は render/ruins.js・積み荷のゲージは render/ship-gauge.js。毎フレームの処理では配列もオブジェクトも作らない
   ========================================================= */

const GOLEM_HOME_X = BASE_X - 212, GOLEM_HOME_Y = BASE_Y + BASE_TOP - 40;   // 投げ入れる所 (宇宙基地の上の外壁の上)
const GOLEM_REACH = 8;         // 着いたとする距離
const GOLEM_LOOK_SEC = 0.4;    // 仕事を探す間かく
const GOLEM_THROW_SEC = 0.9, GOLEM_THROW_AT = 0.4;   // 投げ入れる動きの長さと、手を離す時刻
const GOLEM_CROUCH = 0.2;      // ジャンプのはじめの かがむ割合
const GOLEM_LAND_SEC = 0.45;   // 着地のあと止まる秒
const GOLEM_FOOT = 18;         // 立つ所: 地面の上のセルの真ん中から、外へこれだけ (足が地面に着く)
const GOLEM_LEG = 30;          // 体の真ん中から足の裏まで (svg/ruins.js の golem/body)
const GOLEM_PATROL = 7;        // 見回りで 1 回に進むブロックの数
const GOLEM_HOP_SEC = 2.2;     // 外にいる間、この秒ごとに いつも跳ぶ (行く途中でも。衝撃でブロックを落とす)
const GOLEM_FLOAT_REACH = 30 * BS;   // 浮いたかたまりの代表のセルが、衝撃の範囲からこれ以上離れていたら見ない (かたまりの大きさの分の余裕)
const GOLEM_FALL_MAX = 512, GOLEM_FALL_G = 1500;   // 一度に落ちているブロックの数の上限・落ちる加速 (ワールド単位 / 秒²)
const GOLEM_FLY_MAX = 32, GOLEM_FLY_MS = 420;      // 吸い寄せる素材のアイコン (見た目だけ)
const GOLEM_SIDE = [4, -4, 6, -6, 2, -2];          // 浮いたかたまりの横の、立つ所を探す向きと距離 (ブロック)
const GSCAN_SLICE = 3000;      // つながり調べで 1 フレームに見るセルの数 (惑星の全部で 50 フレームほど)
const GSCAN_SEC = 6;           // つながり調べの間かく
const GSCAN_SMALL = 512;       // 1 回のつながり調べで覚える小さなかたまりの数
const GOLEM_POP = { kind: "hammer" };   // 与ダメージの数字の色 (石の色: data/equipment.js の EQUIP_KINDS。種類は 16 までなので岩盤ハンマーと同じ色)
const GOLEM_FUN_POP = { kind: "prism" };   // ファンネルの光の数字の色 (虹晶の色)
const GOLEM_FIST_SEEK = 0.3;   // 拳で狙うブロックが無かったとき、次に探すまで (秒)
const GOLEM_FIST_MS = 260;     // 拳を飛ばした反動の長さ・当てた所の輪 (描画)
const GOLEM_FIST_N = 2;        // 飛ばす拳の数 (左右の腕)
const GOLEM_FIST_SPLASH = 6;   // 拳の 1 発で殴るブロックの数の上限 (着いた所の近い順)
const GOLEM_FIST_CAND = 96;    // 狙いを散らして選ぶ候補の数
const GOLEM_FIST_BACK = 1.4;   // 戻る速さ = 飛ぶ速さ × これ
const GOLEM_FUN_MAX = 4;       // ファンネルの数の上限 (しくみ。いまは進化 3 で GOLEM_AWK[2].n 基)
const GOLEM_FUN_SPEED = 420;   // ファンネルの速さ (ワールド単位 / 秒)
const GOLEM_FUN_SEEK = 0.25;   // ファンネルが狙うブロックを探す間かく (秒)
const GOLEM_FUN_ZAP = 34;      // 狙ったブロックの面にこれだけ近づいたら撃つ
const GOLEM_FUN_MS = 170;      // 光の筋が消えるまで (描画)
// 仕事の段: 探す / 行く / 跳ぶ / 着地 / その場で攻撃 / 基地へ帰る / 投げ入れる
const GOLEM_SEEK = 0, GOLEM_MOVE = 1, GOLEM_JUMP = 2, GOLEM_LAND = 3, GOLEM_HOME = 4, GOLEM_THROW = 5, GOLEM_WORK = 6;

const golem = {
  x: isFinite(state.golem.x) ? state.golem.x : GOLEM_HOME_X, y: isFinite(state.golem.y) ? state.golem.y : GOLEM_HOME_Y,
  vx: 0, vy: 0, face: 1, mode: GOLEM_SEEK, t: 0, look: 0,
  tx: 0, ty: 0, kind: 0,         // 行き先 (立つ所) と、用事 (0 = 見回り・1 = 落とし物・2 = 浮いたかたまり)
  tc: -1, clock: 0,              // 向かっている浮いたかたまり (のセル)・ゴーレムの時計 (秒。見送ったかたまりを数える)
  tj: -1, tm: 0,                 // 向かっている落とし物の枠・素材
  h: 0, ux: 0, uy: -1,           // ジャンプの高さ・立っている所の「上」(惑星の外の向き)
  idle: 0, pdir: 1, workT: 0, pend: 0,    // 仕事が見つからない秒・見回りの向き・いまの所で攻撃している秒 (GOLEM_WORK_SEC で次の所へ)・落ちたばかりの素材を待った秒 (GOLEM_PEND_SEC まで)
  miss: 0,                       // 浮いたかたまりの横まで行ったのに落とせなかった回数 (続けて。GOLEM_CHUNK_MISS で その外回りは かたまりをあきらめる)
  hop: GOLEM_HOP_SEC, going: 0,  // 次に跳ぶまでの秒・行き先へ向かっている途中か
  landAt: -1e9, lx: 0, ly: 0, sndAt: -1e9, pickAt: -1e9,   // 着地した時刻と足もと (衝撃の輪)・ブロックが積もる音の時刻・素材を拾った音の時刻
  n: 0,                          // 積み荷の数
  hitT: 0, fi: -1, fistT: 0, fistNext: 0,   // 石の拳 (進化 1): 飛ばす間かくの溜め・最後に狙ったセル・次に探すまでの秒・次に飛ばす腕
  fistAt: -1e9,                  // 拳を飛ばした時刻 (反動の描画)
  got: 0, falls: 0, jumps: 0, thrown: 0, trips: 0,   // 拾った数・落としたブロック・跳んだ回数・投げ入れた数・投げ入れた回数 (点検用)
  shocks: 0, fists: 0, funs: 0,  // 衝撃・拳・ファンネルで当てた回数 (点検用)
  fistHits: 0, fistFar: 0,       // 拳が殴ったブロックの数・拳が殴った所のいちばん遠い距離 (点検用)
};
/* 着いても跳ぶ意味が無かった (そこから衝撃が届かない) 浮いたかたまりは、GOLEM_SKIP_SEC のあいだ選ばない
   (選ぶ → 着く → 跳ばない → また選ぶ、をくり返して、見回りにも出ずに固まらないように) */
const GOLEM_SKIP_N = 8, GOLEM_SKIP_SEC = 20;
const golemSkipC = new Int32Array(GOLEM_SKIP_N).fill(-1), golemSkipT = new Float64Array(GOLEM_SKIP_N);
let golemSkipI = 0;
function golemSkipAdd(c){
  if (c < 0) return;
  golemSkipC[golemSkipI] = c; golemSkipT[golemSkipI] = golem.clock + GOLEM_SKIP_SEC;
  golemSkipI = (golemSkipI + 1) % GOLEM_SKIP_N;
}
function golemSkipped(c){
  for (let k = 0; k < GOLEM_SKIP_N; k++) if (golemSkipC[k] === c && golemSkipT[k] > golem.clock) return true;
  return false;
}
/* 着いても吸い寄せられなかった落とし物の山 (枠の番号) も、しばらく選ばない (惑星じゅうの山を拾いに行くので、拾えない山の前で固まらないように) */
const golemDropSkipJ = new Int32Array(GOLEM_SKIP_N).fill(-1), golemDropSkipT = new Float64Array(GOLEM_SKIP_N);
let golemDropSkipI = 0;
function golemDropSkipAdd(j){
  golemDropSkipJ[golemDropSkipI] = j; golemDropSkipT[golemDropSkipI] = golem.clock + GOLEM_SKIP_SEC;
  golemDropSkipI = (golemDropSkipI + 1) % GOLEM_SKIP_N;
}
function golemDropSkipped(j){
  for (let k = 0; k < GOLEM_SKIP_N; k++) if (golemDropSkipJ[k] === j && golemDropSkipT[k] > golem.clock) return true;
  return false;
}
/* ファンネル (進化 3): 本体から離れて飛び、自分で狙って撃つ。耐久は無い。毎フレーム何も作らない */
const golemFuns = [];
for (let k = 0; k < GOLEM_FUN_MAX; k++) golemFuns.push({
  k, on: false, x: 0, y: 0, vx: 0, vy: 0, face: 1,
  target: -1, seekT: k * 0.08, hitT: 0, orbit: k * Math.PI * 2 / GOLEM_FUN_MAX,
  shotAt: -1e9, sx: 0, sy: 0, spin: k * 1.3,
});
for (const k in state.golem.bag) golem.n += state.golem.bag[k];
{ const r = Math.hypot(golem.x, golem.y) || 1; golem.ux = golem.x / r; golem.uy = golem.y / r; }

// 落ちている途中のブロック (並びの前から n 個。着いたら最後のものと入れかえる)
const golemFallQ = {
  n: 0, x0: new Float32Array(GOLEM_FALL_MAX), y0: new Float32Array(GOLEM_FALL_MAX), ux: new Float32Array(GOLEM_FALL_MAX), uy: new Float32Array(GOLEM_FALL_MAX),
  len: new Float32Array(GOLEM_FALL_MAX), s: new Float32Array(GOLEM_FALL_MAX), v: new Float32Array(GOLEM_FALL_MAX),
  to: new Int32Array(GOLEM_FALL_MAX), m: new Uint8Array(GOLEM_FALL_MAX), hp: new Float64Array(GOLEM_FALL_MAX),
};
let golemRes = null;   // 落ちる先として取ってあるセル (1)。初めて使うときに作る
// 吸い寄せる素材のアイコン (リング。render/ruins.js が描く)
const golemFly = { x: new Float32Array(GOLEM_FLY_MAX), y: new Float32Array(GOLEM_FLY_MAX), m: new Uint8Array(GOLEM_FLY_MAX), at: new Float64Array(GOLEM_FLY_MAX).fill(-1e9), head: 0 };
function golemFlyAdd(x, y, m, now){
  const F = golemFly, k = F.head;
  F.head = (k + 1) % GOLEM_FLY_MAX;
  F.x[k] = x; F.y[k] = y; F.m[k] = m; F.at[k] = now;
}

/* ---------- つながり調べ (浮いたかたまりを見つける) ---------- */
const GSCAN_NB = new Int32Array([-D - 1, -D, -D + 1, -1, 1, D - 1, D, D + 1]);   // となりの 8 マス
const gsSolid = i => ORIG[i] !== 0 && DEAD[i] === 0 && ORIG[i] !== LIQ;           // いまのブロック (水は支えにならない)
const gsGenSolid = i => GEN[i] !== 0 && GEN[i] !== LIQ;                            // 生まれたときのブロック
const gscan = {
  // 段: 0 = まだ / 1 = 生まれたときの星を数えている / 2 = 生まれたときから浮いているものに印 / 3 = 待ち / 4 = いまの星を数えている
  phase: 0, wait: 0, ver: -1, passes: 0,
  nat: null, lab: null, stk: null,   // 生まれたときから浮いているセル (1) / かたまりの番号 / 調べる積み上げ (初めて使うときに作る)
  cur: 0, sp: 0, id: 0, base: 0, open: 0, size: 0, hasNat: 0, rep: 0,
  bigId: 0, bigN: 0,
  smallId: new Int32Array(GSCAN_SMALL), smallRep: new Int32Array(GSCAN_SMALL), smallN: 0,
  cand: new Int32Array(GSCAN_SMALL), candN: 0,   // 浮いたかたまり (の 1 つのセル)。ゴーレムが落とす
  // 落とす前の確かめ (golemComp)
  mark: null, stamp: 0, list: new Int32Array(GOLEM_FLOAT_MAX),
};
function gscanBegin(gen){
  const F = gscan;
  F.phase = gen ? 1 : 4; F.cur = 0; F.sp = 0; F.base = F.id; F.open = 0; F.bigId = 0; F.bigN = 0; F.smallN = 0;
  if (!gen) F.ver = planetVer;
}
function gscanFinish(gen){
  const F = gscan;
  F.open = 0;
  if (F.size > F.bigN){ F.bigN = F.size; F.bigId = F.id; }
  if (!gen && F.size <= GOLEM_FLOAT_MAX && !F.hasNat && F.smallN < GSCAN_SMALL){ F.smallId[F.smallN] = F.id; F.smallRep[F.smallN++] = F.rep; }
}
function gscanEnd(gen){
  const F = gscan;
  if (F.open) gscanFinish(gen);
  if (gen){ F.phase = 2; F.cur = 0; return; }
  F.candN = 0;
  if (F.bigN > GOLEM_FLOAT_MAX) for (let q = 0; q < F.smallN; q++) if (F.smallId[q] !== F.bigId) F.cand[F.candN++] = F.smallRep[q];
  F.phase = 3; F.wait = GSCAN_SEC; F.passes++;
}
function gscanStep(dt){
  const F = gscan;
  if (F.phase === 3){
    F.wait -= dt;
    if (F.wait > 0 || planetVer === F.ver) return;
    gscanBegin(false);
  }
  if (F.phase === 0){
    F.nat = new Uint8Array(NCELL); F.lab = new Int32Array(NCELL); F.stk = new Int32Array(NCELL); F.mark = new Int32Array(NCELL);
    golemRes = new Uint8Array(NCELL);
    gscanBegin(true);
  }
  if (F.phase === 2){   // 生まれたときの本体でないブロック = 生まれたときから浮いている (雲・浮島 …)
    const end = Math.min(NCELL, F.cur + GSCAN_SLICE * 8), lab = F.lab, big = F.bigId;
    for (let i = F.cur; i < end; i++) F.nat[i] = gsGenSolid(i) && lab[i] !== big ? 1 : 0;
    F.cur = end;
    if (end >= NCELL){ F.phase = 3; F.wait = 0; F.ver = -1; }
    return;
  }
  const gen = F.phase === 1, lab = F.lab, stk = F.stk, base = F.base, nat = F.nat;
  let work = 0;
  while (work < GSCAN_SLICE){
    if (F.sp > 0){
      const i = stk[--F.sp];
      work++; F.size++;
      if (!gen && nat[i] && ORIG[i] === GEN[i]) F.hasNat = 1;
      for (let q = 0; q < 8; q++){
        const j = i + GSCAN_NB[q];
        if (lab[j] <= base && (gen ? gsGenSolid(j) : gsSolid(j))){ lab[j] = F.id; stk[F.sp++] = j; }
      }
      continue;
    }
    if (F.open) gscanFinish(gen);
    let c = F.cur;
    while (c < NCELL && (lab[c] > base || !(gen ? gsGenSolid(c) : gsSolid(c)))){ c++; work += 0.02; if (work >= GSCAN_SLICE) break; }
    F.cur = c;
    if (c >= NCELL){ gscanEnd(gen); return; }
    if (work >= GSCAN_SLICE) return;
    F.id++; lab[c] = F.id; stk[F.sp++] = c;
    F.open = 1; F.size = 0; F.hasNat = 0; F.rep = c;
  }
}

/* セル i をふくむかたまりが浮いているか確かめる: GOLEM_FLOAT_MAX 個以内で閉じていて、生まれたときから浮いているもの・凍ったブロック・激レア鉱石をふくまない。
   浮いていれば数 (セルは gscan.list)、でなければ -1 */
function golemComp(i){
  const F = gscan;
  if (!F.mark || !gsSolid(i)) return -1;
  const mark = F.mark, list = F.list, st = ++F.stamp;
  let n = 0;
  mark[i] = st; list[n++] = i;
  for (let h = 0; h < n; h++){
    const c = list[h];
    if ((F.nat[c] && ORIG[c] === GEN[c]) || FROZEN[c] || oreAt(c) >= 0) return -1;   // (激レア鉱石は動かさない: 砕くと剣が出る所。data/sword.js)
    for (let q = 0; q < 8; q++){
      const j = c + GSCAN_NB[q];
      if (mark[j] === st || !gsSolid(j)) continue;
      if (n >= GOLEM_FLOAT_MAX) return -1;
      mark[j] = st; list[n++] = j;
    }
  }
  return n;
}
// セル i の真下 (惑星の中心の向き) の、地面の上のいちばん下の空いたセル (i のすぐ下が空いていなければ -1)
function golemLandBelow(i){
  const x = i % D - GC + 0.5, y = ((i / D) | 0) - GC + 0.5, r = Math.hypot(x, y);
  if (r < 2) return -1;
  const ux = -x / r, uy = -y / r;
  let last = -1, prev = i;
  for (let s = 0.5; s < r - 1; s += 0.5){
    const j = Math.floor(y + uy * s + GC) * D + Math.floor(x + ux * s + GC);
    if (j === prev) continue;
    prev = j;
    if (!isAir(j)) break;
    last = j;
  }
  return last;
}
// ワールドの (x, y) から真下へ落としたときに止まるセル。(x, y) がブロックの中なら、まず外へ出たところから
function golemLandAt(x, y){
  const gx = w2g(x), gy = w2g(y);
  if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) return -1;
  let i = gy * D + gx;
  if (!isAir(i)){
    const cx = gx - GC + 0.5, cy = gy - GC + 0.5, r = Math.hypot(cx, cy) || 1;
    let s = 0.5, j = i;
    for (; s < 80; s += 0.5){
      const ax = Math.floor(cx + cx / r * s + GC), ay = Math.floor(cy + cy / r * s + GC);
      if (ax < 1 || ay < 1 || ax >= D - 1 || ay >= D - 1) return -1;
      j = ay * D + ax;
      if (isAir(j)) break;
    }
    if (!isAir(j)) return -1;
    i = j;
  }
  const b = golemLandBelow(i);
  return b >= 0 ? b : i;
}
const golemCellX = i => g2w(i % D) + BS / 2, golemCellY = i => g2w((i / D) | 0) + BS / 2;
// セル c の上に立つ所を、行き先 (golem.tx, ty) にする
function golemStandCell(c){
  const cx = golemCellX(c), cy = golemCellY(c), r = Math.hypot(cx, cy) || 1;
  golem.tx = cx + cx / r * GOLEM_FOOT; golem.ty = cy + cy / r * GOLEM_FOOT;
}
// (x, y) の真下の地面の上に立つ所を、行き先にする。立てなければ false
function golemStandAt(x, y){
  const c = golemLandAt(x, y);
  if (c < 0) return false;
  golemStandCell(c);
  return true;
}
// (x, y) は外まわり (地表の地層と空) か
const golemOuter = (x, y) => { const gx = w2g(x), gy = w2g(y); return gx < 0 || gy < 0 || gx >= D || gy >= D || LAYER[gy * D + gx] === 0; };
/* (x, y) のそばに自機か、出撃しているサブ機がいる (取り合わない。入港している自機は数えない)
   R を省くとブロックの分 (GOLEM_AWAY = 掘っている所を取り合わない)。落とし物は GOLEM_DROP_AWAY = すぐそばだけ譲る */
function golemNearShip(x, y, R){
  const r = R || GOLEM_AWAY, R2 = r * r;
  if (!base.docked){ const dx = player.x - x, dy = player.y - y; if (dx * dx + dy * dy < R2) return true; }
  for (let k = 0; k < SUB_MAX; k++){
    const s = subs[k];
    if (!s.out) continue;
    const dx = s.x - x, dy = s.y - y;
    if (dx * dx + dy * dy < R2) return true;
  }
  return false;
}

/* ---------- 仕事を探す ---------- */
// いちばん近い浮いたかたまりの横に立つ所を行き先にする (無ければ false)
function golemPickChunk(){
  const F = gscan, G = golem;
  for (let tries = 0; tries < 6 && F.candN > 0; tries++){
    let best = -1, bd = Infinity;
    for (let q = 0; q < F.candN; q++){
      const c = F.cand[q], x = golemCellX(c), y = golemCellY(c), d = Math.hypot(x - G.x, y - G.y);
      if (d < bd && !golemNearShip(x, y) && !golemSkipped(c)){ bd = d; best = q; }
    }
    if (best < 0) return false;
    G.tc = F.cand[best];
    const n = golemComp(F.cand[best]);
    if (n <= 0){ F.cand[best] = F.cand[--F.candN]; continue; }   // もう浮いていない
    // いちばん中心に近いブロックの横 (真下に立つと、落ちてくるブロックに埋まる)
    let low = F.list[0], lr = Infinity;
    for (let q = 0; q < n; q++){ const r = golemR2(F.list[q]); if (r < lr){ lr = r; low = F.list[q]; } }
    const lx = golemCellX(low), ly = golemCellY(low), l = Math.hypot(lx, ly) || 1, tx = -ly / l, ty = lx / l, R = golemShock() * 0.8;
    for (let s = 0; s < GOLEM_SIDE.length; s++){
      const k = GOLEM_SIDE[s];
      if (golemStandAt(lx + tx * k * BS, ly + ty * k * BS) && Math.hypot(G.tx - lx, G.ty - ly) <= R) return true;
    }
    const b = golemLandBelow(low);   // (横に立てない: 真下)
    if (b >= 0){
      golemStandCell(b);
      if (Math.hypot(G.tx - lx, G.ty - ly) <= golemShock()) return true;
    }
    F.cand[best] = F.cand[--F.candN];   // (衝撃が届く所に立てない = 跳んでも落とせない。次のつながり調べでまた見る)
  }
  return false;
}
/* 惑星のどこかに止まっている落とし物の山のうち、多くて近いもの (無ければ -1)。
   ユーザーの指示: いま惑星に存在するものを全て回収する (穴の底・地中・星の反対側も。前は まわり 20 ブロックの内だけ)。
   宇宙基地の壁の内側・自機とサブ機のすぐそば (その人が吸い込める所)・着いても拾えなかった山は選ばない */
function golemFindDrop(x, y, now){
  const D_ = drops;
  if (!D_.n) return -1;
  let best = -1, bs = 0;
  for (let i = 0; i < DROP_MAX; i++){
    if (D_.st[i] !== 2 || D_.m[i] === DROP_FRAG || dropIsGem(D_.m[i]) || now - D_.born[i] < GOLEM_DROP_WAIT_MS) continue;   // (フラグメントと宝石は自機だけが拾う)
    const px = D_.x[i], py = D_.y[i];
    const d = Math.hypot(px - x, py - y), s = D_.cnt[i] / (d + 600);
    if (s > bs && !insideBase(px, py) && !golemNearShip(px, py, GOLEM_DROP_AWAY) && !golemDropSkipped(i)){ bs = s; best = i; }
  }
  return best;
}
/* まわり GOLEM_PEND_R に、まだ拾えない山 (飛んでいる・落ちたばかり) があるか。
   帰る前に待つため (攻撃で砕いた素材を置いて帰らない) */
function golemDropPending(x, y, now){
  const D_ = drops, R2 = GOLEM_PEND_R * GOLEM_PEND_R;
  if (!D_.n) return false;
  for (let i = 0; i < DROP_MAX; i++){
    const st = D_.st[i];
    if (st !== 1 && st !== 2) continue;
    if (st === 2 && now - D_.born[i] >= GOLEM_DROP_WAIT_MS) continue;   // (もう拾える山は golemFindDrop が見る)
    if (D_.m[i] === DROP_FRAG || dropIsGem(D_.m[i])) continue;
    const dx = D_.x[i] - x, dy = D_.y[i] - y;
    if (dx * dx + dy * dy <= R2 && !golemNearShip(D_.x[i], D_.y[i], GOLEM_DROP_AWAY)) return true;
  }
  return false;
}
// 見回り: 外まわりの となりの地面へ (行けなければ向きを変える)
function golemPatrol(){
  const G = golem, r = Math.hypot(G.x, G.y) || 1;
  for (let k = 0; k < 2; k++){
    const th = Math.atan2(G.y, G.x) + G.pdir * GOLEM_PATROL * BS / r, R = (surfaceR(th) + 10) * BS;
    if (golemStandAt(Math.cos(th) * R, Math.sin(th) * R)) return true;
    G.pdir = -G.pdir;
  }
  return false;
}

/* ---------- 動き ---------- */
// (tx, ty) へ飛ぶ (着く前はゆっくり)。残りの距離を返す
function golemMove(tx, ty, dt){
  const G = golem, dx = tx - G.x, dy = ty - G.y, d = Math.hypot(dx, dy);
  if (d < 0.5){ G.vx = G.vy = 0; return d; }
  const sp = Math.min(golemSpeed(), 40 + d * 3), st = Math.min(d, sp * dt);
  G.x += dx / d * st; G.y += dy / d * st;
  G.vx = dx / d * sp; G.vy = dy / d * sp;
  const side = dx * -G.uy + dy * G.ux;   // 立っている所の「右」の向きの成分 (向きは地面に沿って決める)
  if (Math.abs(side) > 3) G.face = side > 0 ? 1 : -1;
  return d - st;
}
// 落とし物の山 j を抱える (積み荷の上限まで。残りはその場に)。抱えた数を返す
function golemTakeDrop(j){
  const D_ = drops, room = golemBag() - golem.n;
  if (room <= 0 || D_.st[j] !== 2) return 0;
  const c = D_.cnt[j], t = Math.min(c, room), key = MATS[D_.m[j]].key, bag = state.golem.bag;
  if (t >= c){ dropGridRemove(j); dropFree(j); }
  else { D_.cnt[j] = c - t; D_.items -= t; D_.dirty = true; }
  bag[key] = (bag[key] || 0) + t;
  golem.n += t; golem.got += t;
  return t;
}

/* まわり R の落とし物を吸い寄せて積み荷へ (ユーザーの指示: 回収の効率を格段に上げる)。
   跳んだ着地のときだけでなく、飛んでいる間も立っている間も いつも 呼ぶ。拾った数を返す。
   区画のリスト (game/drops.js) の、まわりの区画だけを見る (毎フレーム何も作らない) */
function golemSuck(R, now){
  const G = golem, D_ = drops, cap = golemBag();
  if (!D_.n || G.n >= cap) return 0;
  const R2 = R * R, x = G.x, y = G.y;
  const cx0 = dropChunkC(x - R), cx1 = dropChunkC(x + R), cy0 = dropChunkC(y - R), cy1 = dropChunkC(y + R);
  let got = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
    for (let j = D_.head[cy * DROP_GRID + cx], nx = -1; j >= 0; j = nx){
      nx = D_.nx[j];   // (拾うとリストから外れるので、先に次を覚える)
      if (D_.m[j] === DROP_FRAG || dropIsGem(D_.m[j]) || now - D_.born[j] < GOLEM_DROP_WAIT_MS) continue;
      const px = D_.x[j], py = D_.y[j], dx = px - x, dy = py - y;
      if (dx * dx + dy * dy > R2 || golemNearShip(px, py, GOLEM_DROP_AWAY)) continue;
      const m = D_.m[j], t = golemTakeDrop(j);
      if (t > 0){ got += t; golemFlyAdd(px, py, m, now); }
      if (G.n >= cap) return got;
    }
  }
  if (got && now - G.pickAt > 220){ G.pickAt = now; sfxAt("pickup", x, y, 0.3, 0.62, 0.12); }
  return got;
}

/* ---------- 攻撃 (ユーザーの指示: 初期状態でも衝撃波でわずかにダメージ・進化 1 で攻撃を覚える・進化 3 でファンネル) ----------
   どれも耐久は使わない (markWork しない)。装甲 + 地圧 (cellAr) が威力より高いブロックは狙わない (1 ずつしか入らないので)。
   当てるのは外まわり (地表の地層と空) のブロックだけ・自機とサブ機のそばには手を出さない (取り合わない)・大水晶は削らない */
// ブロック (セル i) を狙えるか: 生きていて・威力が装甲 + 地圧に届き・外まわりで・船のそばでない
function golemCanHit(i, dmg){
  if (!cellAlive(i) || cellAr(i) >= dmg) return false;
  const x = golemCellX(i), y = golemCellY(i);
  return golemOuter(x, y) && !golemNearShip(x, y);
}
/* 着地の衝撃: 足もとのまわりのむき出しのブロックをわずかに砕く (半径は落とす範囲より狭い・近い順に GOLEM_SHOCK_MAX 個まで)。
   当てた数を返す。並びは使い回す (毎フレーム何も作らない) */
const golemShockCell = new Int32Array(GOLEM_SHOCK_MAX), golemShockDist = new Float32Array(GOLEM_SHOCK_MAX);
// 砕けるむき出しのブロックを近い順に選ぶ (golemShockCell に入れ、数を返す)。跳ぶ意味があるかの判断にも使う
function golemShockPick(x, y, dmg){
  const R = golemShock() * GOLEM_SHOCK_HIT, R2 = R * R;
  const gx0 = w2g(x - R), gx1 = w2g(x + R), gy0 = w2g(y - R), gy1 = w2g(y + R);
  let n = 0;
  for (let gy = gy0; gy <= gy1; gy++){
    for (let gx = gx0; gx <= gx1; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || !golemCanHit(i, dmg)) continue;   // むき出しのブロックだけ (衝撃は地面に沿って走る)
      const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS);
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d > R2 || (n === GOLEM_SHOCK_MAX && d >= golemShockDist[n - 1])) continue;
      let q = Math.min(n, GOLEM_SHOCK_MAX - 1);   // (近い順に入れる。いちばん遠いものは押し出す)
      while (q > 0 && golemShockDist[q - 1] > d){ golemShockDist[q] = golemShockDist[q - 1]; golemShockCell[q] = golemShockCell[q - 1]; q--; }
      golemShockDist[q] = d; golemShockCell[q] = i;
      if (n < GOLEM_SHOCK_MAX) n++;
    }
  }
  return n;
}
function golemShockHit(x, y, now){
  const dmg = golemShockDmg(), n = golemShockPick(x, y, dmg);
  for (let k = 0; k < n; k++) damageBlock(golemShockCell[k], cellDmg(dmg, golemShockCell[k]), now, GOLEM_POP);
  golem.shocks += n;
  return n;
}
/* 石の拳 (進化 1。ユーザーの指示: かなりの広範囲を、拳を飛ばして攻撃する): 左右の腕の拳 GOLEM_FIST_N 個を飛ばす。
   攻撃の段で足が地面に着いている間、1 秒に hz 回、腕に付いている拳を 1 つ、まわり range のむき出しのブロックへ飛ばす
   (狙いは届く所のうちから散らして選ぶ = 広い範囲をまんべんなく砕く。ほかの拳・ファンネルが狙っている所は選ばない)。
   拳は speed で飛び、着いた所の半径 r のブロックを GOLEM_FIST_SPLASH 個まで (近い順) 威力そのままで殴る。
   殴ったあと、まだ chain 回あれば 届く所の別のブロックへ そのまま飛んで殴り (ユーザーの指示: 広範囲を複数攻撃してよい)、終わったら肩へ戻ってくる。
   飛んでいる拳は、ゴーレムが跳んでも動いても最後まで飛んで戻る (golemFistFly。毎フレーム)。並びは起動時に作って使い回す */
const golemFists = [];
for (let k = 0; k < GOLEM_FIST_N; k++) golemFists.push({ k, st: 0, x: 0, y: 0, tx: 0, ty: 0, tgt: -1, left: 0, launchAt: -1e9, hitAt: -1e9, hx: 0, hy: 0 });
const golemFistCand = new Int32Array(GOLEM_FIST_CAND);
const golemFistSpl = new Int32Array(GOLEM_FIST_SPLASH), golemFistSplD = new Float32Array(GOLEM_FIST_SPLASH);
// 拳 k の肩 (ワールド)。k = 0 は手前の腕・1 は奥の腕 (render/ruins.js の腕の付け根 (±19, −8) と同じ所)
function golemShoulderX(k){ const G = golem, ox = (k ? -19 : 19) * G.face; return G.x - G.uy * ox + G.ux * 8; }
function golemShoulderY(k){ const G = golem, ox = (k ? -19 : 19) * G.face; return G.y + G.ux * ox + G.uy * 8; }
// ほかの拳かファンネルが狙っているか
function golemFistTaken(i){
  for (let k = 0; k < GOLEM_FIST_N; k++){ const f = golemFists[k]; if (f.st === 1 && f.tgt === i) return true; }
  for (let k = 0; k < GOLEM_FUN_MAX; k++){ const o = golemFuns[k]; if (o.on && o.target === i) return true; }
  return false;
}
// 拳で狙うブロック: ゴーレムから range 以内のむき出しのブロックのうちから、散らして 1 つ (無ければ -1)
function golemFistTarget(range, dmg){
  const G = golem, r = Math.ceil(range / BS), cgx = w2g(G.x), cgy = w2g(G.y), r2 = range * range;
  let n = 0;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;   // むき出しのブロックだけ (拳は空を飛んで面に当たる)
      const dx = golemCellX(i) - G.x, dy = golemCellY(i) - G.y;
      if (dx * dx + dy * dy > r2 || !golemCanHit(i, dmg) || golemFistTaken(i)) continue;
      if (n < GOLEM_FIST_CAND) golemFistCand[n] = i;   // (候補が多いときは、どれも同じ見込みで残す)
      else { const q = (Math.random() * (n + 1)) | 0; if (q < GOLEM_FIST_CAND) golemFistCand[q] = i; }
      n++;
    }
  }
  return n ? golemFistCand[(Math.random() * Math.min(n, GOLEM_FIST_CAND)) | 0] : -1;
}
// 拳を飛ばす (攻撃の段で、足が地面に着いている間だけ呼ばれる)
function golemFistStep(dt, now){
  const A = golemAwk(1);
  if (!A) return;
  const G = golem, n = hitCount(G, A.hz, dt);
  G.fistT -= dt;
  if (n <= 0) return;
  let f = null;
  for (let q = 0; q < GOLEM_FIST_N && !f; q++){ const o = golemFists[(G.fistNext + q) % GOLEM_FIST_N]; if (o.st === 0) f = o; }
  if (!f || G.fistT > 0){ hitSpend(G, A.hz, n, false); return; }   // (拳が戻るのを待つ・探す間かく)
  const i = golemFistTarget(A.range, golemDmg());
  if (i < 0){ G.fistT = GOLEM_FIST_SEEK; G.fi = -1; hitSpend(G, A.hz, n, false); return; }
  const tx = golemCellX(i), ty = golemCellY(i), side = (tx - G.x) * -G.uy + (ty - G.y) * G.ux;
  if (Math.abs(side) > 3) G.face = side > 0 ? 1 : -1;   // 狙う方を向く
  f.st = 1; f.tgt = i; f.tx = tx; f.ty = ty; f.x = golemShoulderX(f.k); f.y = golemShoulderY(f.k); f.launchAt = now; f.left = A.chain;
  G.fi = i; G.fistAt = now; G.fistNext = (f.k + 1) % GOLEM_FIST_N;
  sfxAt("bomb/throw", f.x, f.y, 0.3, 0.8);
  hitSpend(G, A.hz, 1, true);
}
// 拳が着いた所: 半径 r のブロックを近い順に GOLEM_FIST_SPLASH 個まで殴る。殴った数を返す
function golemFistHit(f, A, now){
  const G = golem, dmg = golemDmg(), x = f.tx, y = f.ty, R = A.r, R2 = R * R;
  const gx0 = w2g(x - R), gx1 = w2g(x + R), gy0 = w2g(y - R), gy1 = w2g(y + R);
  let n = 0;
  for (let gy = gy0; gy <= gy1; gy++){
    for (let gx = gx0; gx <= gx1; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (!golemCanHit(i, dmg)) continue;
      const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS);
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d > R2 || (n === GOLEM_FIST_SPLASH && d >= golemFistSplD[n - 1])) continue;
      let q = Math.min(n, GOLEM_FIST_SPLASH - 1);   // (近い順に入れる)
      while (q > 0 && golemFistSplD[q - 1] > d){ golemFistSplD[q] = golemFistSplD[q - 1]; golemFistSpl[q] = golemFistSpl[q - 1]; q--; }
      golemFistSplD[q] = d; golemFistSpl[q] = i;
      if (n < GOLEM_FIST_SPLASH) n++;
    }
  }
  for (let k = 0; k < n; k++){ const i = golemFistSpl[k]; damageBlock(i, cellDmg(dmg, i), now, GOLEM_POP); }
  f.hitAt = now; f.hx = x; f.hy = y;
  G.fists++; G.fistHits += n;
  const far = Math.hypot(x - G.x, y - G.y);
  if (far > G.fistFar) G.fistFar = far;
  if (n){
    const m = ORIG[golemFistSpl[0]];
    spawnSparks(x, y, m >= 0 ? m : 0, now, Math.atan2(G.y - y, G.x - x));
    hitShake(x, y, 0.8, now);
  }
  sfxAt("hammer/hit", x, y, 0.5, 0.95);
  return n;
}
// 飛んでいる拳を動かす (毎フレーム。行き = 狙った所へ・帰り = 肩へ。進化が外れたら腕へ戻す)
function golemFistFly(dt, now){
  const A = golemAwk(1);
  for (let k = 0; k < GOLEM_FIST_N; k++){
    const f = golemFists[k];
    if (f.st === 0) continue;
    if (!A){ f.st = 0; f.tgt = -1; continue; }
    const back = f.st === 2, gx = back ? golemShoulderX(k) : f.tx, gy = back ? golemShoulderY(k) : f.ty;
    const dx = gx - f.x, dy = gy - f.y, d = Math.hypot(dx, dy), step = A.speed * (back ? GOLEM_FIST_BACK : 1) * dt;
    if (d <= step){
      f.x = gx; f.y = gy;
      if (back){ f.st = 0; f.tgt = -1; }
      else {
        golemFistHit(f, A, now);
        f.tgt = -1;
        const nx = f.left > 0 && golemCanAttack() ? golemFistTarget(A.range, golemDmg()) : -1;   // 次のブロックへ (届く所に残っていれば)
        if (nx >= 0){ f.left--; f.tgt = nx; f.tx = golemCellX(nx); f.ty = golemCellY(nx); }
        else f.st = 2;
      }
    } else { f.x += dx / d * step; f.y += dy / d * step; }
  }
}
// ほかのファンネルが狙っているか
function golemFunTaken(f, i){
  for (let k = 0; k < GOLEM_FUN_MAX; k++){ const o = golemFuns[k]; if (o !== f && o.on && o.target === i) return true; }
  return false;
}
// ファンネルが狙うブロック: ゴーレムから range 以内で空気に面していて、このファンネルにいちばん近いもの (無ければ -1)
function golemFunTarget(f, range, dmg){
  const r = Math.ceil(range / BS), G = golem, cgx = w2g(G.x), cgy = w2g(G.y), r2 = range * range;
  let best = -1, bd = Infinity;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;
      const mx = golemCellX(i), my = golemCellY(i), gdx = mx - G.x, gdy = my - G.y;
      if (gdx * gdx + gdy * gdy > r2) continue;
      const dx = mx - f.x, dy = my - f.y, d = dx * dx + dy * dy;
      if (d >= bd || !golemCanHit(i, dmg) || golemFunTaken(f, i)) continue;
      bd = d; best = i;
    }
  }
  return best;
}
/* 虹晶のファンネル (進化 3): 本体のまわりを回り、狙ったブロックのそばまで飛んで 1 秒に hz 回 光を撃つ。
   本体が宇宙基地へ帰っている間 (out = false) は撃たずについて行く */
function golemFunStep(dt, now, out){
  const G = golem, A = golemAwk(3), n = golemFunN(), dmg = golemFunDmg();
  for (let k = 0; k < GOLEM_FUN_MAX; k++){
    const f = golemFuns[k];
    if (k >= n){ f.on = false; f.target = -1; continue; }
    if (!f.on){ f.on = true; f.x = G.x; f.y = G.y; f.vx = f.vy = 0; f.target = -1; f.hitT = 0; }
    f.spin = (f.spin + dt * 2.6) % (Math.PI * 2);
    if (f.target >= 0 && !golemCanHit(f.target, dmg)) f.target = -1;
    f.seekT -= dt;
    if (!out) f.target = -1;
    else if (f.target < 0 && f.seekT <= 0){ f.seekT = GOLEM_FUN_SEEK; f.target = golemFunTarget(f, A.range, dmg); }
    // 行き先: 狙ったブロックの本体の側 / 無ければ本体のまわりを回る
    let gx, gy;
    if (f.target >= 0){
      const cx = golemCellX(f.target), cy = golemCellY(f.target), dx = G.x - cx, dy = G.y - cy, d = Math.hypot(dx, dy) || 1;
      gx = cx + dx / d * A.hover; gy = cy + dy / d * A.hover;
    } else {
      const a = f.orbit + now / 1400 + G.face * 0.4;
      gx = G.x + Math.cos(a) * A.orbit - G.ux * 18; gy = G.y + Math.sin(a) * A.orbit - G.uy * 18;
    }
    let wx = (gx - f.x) * 5, wy = (gy - f.y) * 5;
    const wl = Math.hypot(wx, wy), max = GOLEM_FUN_SPEED + Math.max(0, Math.hypot(G.x - f.x, G.y - f.y) - A.range) * 4;
    if (wl > max){ wx *= max / wl; wy *= max / wl; }
    const kk = Math.min(1, dt * 9);
    f.vx += (wx - f.vx) * kk; f.vy += (wy - f.vy) * kk;
    f.x += f.vx * dt; f.y += f.vy * dt;
    // 撃つ: 狙ったブロックの面に届いたら
    const hits = hitCount(f, A.hz, dt);
    let zapping = false;
    if (f.target >= 0){
      const i = f.target, bx = g2w(i % D), by = g2w((i / D) | 0);
      const cx = clamp(f.x, bx, bx + BS), cy = clamp(f.y, by, by + BS);
      if ((cx - f.x) * (cx - f.x) + (cy - f.y) * (cy - f.y) < GOLEM_FUN_ZAP * GOLEM_FUN_ZAP){
        zapping = true;
        f.face = cx >= f.x ? 1 : -1;
        if (hits > 0){
          const m = ORIG[i];
          damageBlock(i, hits * cellDmg(dmg, i), now, GOLEM_FUN_POP);
          f.shotAt = now; f.sx = cx; f.sy = cy; G.funs += hits;
          spawnSparks(cx, cy, m, now, Math.atan2(f.y - cy, f.x - cx));
          sfxAt("gun/prism", f.x, f.y, 0.3, 1.25);
        }
      }
    } else if (Math.abs(f.vx) > 25) f.face = f.vx > 0 ? 1 : -1;
    hitSpend(f, A.hz, hits, zapping);
  }
}

/* 攻撃できる進化があるか (進化 1 の石の拳・進化 3 のファンネル。ユーザーの指示: 拾う素材が無いときはブロックを攻撃する) */
const golemCanAttack = () => !!golemAwk(1) || !!golemAwk(3);
// (x, y) から半径 R に、攻撃できるむき出しのブロックがあるか
function golemHitNear(x, y, R, dmg){
  const r = Math.ceil(R / BS), cgx = w2g(x), cgy = w2g(y), R2 = R * R;
  for (let gy = cgy - r; gy <= cgy + r; gy++){
    for (let gx = cgx - r; gx <= cgx + r; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;   // むき出しのブロックだけ (拳もファンネルも面を狙う)
      const bx = g2w(gx), by = g2w(gy), cx = clamp(x, bx, bx + BS), cy = clamp(y, by, by + BS);
      if ((cx - x) * (cx - x) + (cy - y) * (cy - y) > R2) continue;
      if (golemCanHit(i, dmg)) return true;
    }
  }
  return false;
}
// いまの場所で、立ったまま攻撃できるブロックがあるか (石の拳の届く所・ファンネルの届く所)
function golemWorkHere(){
  const G = golem, f = golemAwk(1), u = golemAwk(3);
  if (f && golemHitNear(G.x, G.y, f.range, golemDmg())) return true;
  return !!u && golemHitNear(G.x, G.y, u.range, golemFunDmg());
}

/* ---------- 着地の衝撃 ---------- */
function golemLand(now){
  const G = golem, x = G.x, y = G.y;
  G.landAt = now; G.lx = x - G.ux * GOLEM_LEG; G.ly = y - G.uy * GOLEM_LEG;
  // 1. まわりの落とし物を広く (衝撃の届く範囲で) 吸い寄せて積み荷へ
  const got = golemSuck(golemShock() * GOLEM_LAND_GRAB, now);
  // 2. 衝撃の届く浮いたかたまりを落とす
  const fell = golemShockAt(G.lx, G.ly, golemShock());
  // 3. 足もとのむき出しのブロックをわずかに砕く (進化していなくても。ユーザーの指示)
  const cracked = golemShockHit(G.lx, G.ly, now);
  if (got || fell || cracked) G.idle = 0;
  if (fell) G.miss = 0;   // (浮いたかたまりを落とせた: また次のかたまりへ)
  sfxAt("hammer/hit", x, y, 0.75, 0.4);
  if (fell) sfxAt("bomb/throw", x, y, 0.4, 0.5);   // (拾った音は golemSuck が鳴らす)
  hitShake(G.lx, G.ly, fell ? 2.6 : 1.4, now);
}
// (x, y) から半径 R に届く浮いたかたまりを落とす。落としたブロックの数を返す
function golemShockAt(x, y, R){
  const F = gscan;
  let fell = 0;
  for (let q = F.candN - 1; q >= 0; q--){
    if (q >= F.candN) continue;
    const c = F.cand[q], cx = golemCellX(c), cy = golemCellY(c);
    if (Math.hypot(cx - x, cy - y) > R + GOLEM_FLOAT_REACH || golemNearShip(cx, cy)) continue;
    const n = golemComp(c);
    if (n <= 0){ F.cand[q] = F.cand[--F.candN]; continue; }
    let hit = false;
    for (let k = 0; k < n && !hit; k++){ const dx = golemCellX(F.list[k]) - x, dy = golemCellY(F.list[k]) - y; hit = dx * dx + dy * dy <= R * R; }
    if (!hit) continue;
    const m = golemFall(n);
    fell += m;
    if (m >= n) F.cand[q] = F.cand[--F.candN];   // (全部落ちた。残りは次の着地で)
  }
  return fell;
}
// 中心からの距離の 2 乗 (セル)
const golemR2 = i => { const x = i % D - GC + 0.5, y = ((i / D) | 0) - GC + 0.5; return x * x + y * y; };
// gscan.list の n 個のブロックを落とす (中心に近い順に、落ちる先を取っていく)。落とし始めた数を返す
function golemFall(n){
  const L = gscan.list, Q = golemFallQ;
  for (let a = 1; a < n; a++){   // (挿入ソート。n は GOLEM_FLOAT_MAX まで)
    const c = L[a], r = golemR2(c);
    let b = a - 1;
    while (b >= 0 && golemR2(L[b]) > r){ L[b + 1] = L[b]; b--; }
    L[b + 1] = c;
  }
  let k = 0;
  for (; k < n && Q.n < GOLEM_FALL_MAX; k++){
    const c = L[k], m = ORIG[c], hp = Math.max(1, HP[c]);
    golemLift(c);
    const to = golemFallTo(c);
    if (to < 0){ golemPut(c, m, hp); continue; }   // (すぐ下がふさがっている: その場に戻す)
    const q = Q.n++, x0 = golemCellX(c), y0 = golemCellY(c), dx = golemCellX(to) - x0, dy = golemCellY(to) - y0, len = Math.hypot(dx, dy) || 1;
    Q.x0[q] = x0; Q.y0[q] = y0; Q.ux[q] = dx / len; Q.uy[q] = dy / len; Q.len[q] = len; Q.s[q] = 0; Q.v[q] = 0;
    Q.to[q] = to; Q.m[q] = m; Q.hp[q] = hp;
    golemRes[to] = 1;
    golem.falls++;
  }
  return k;
}
// セル i から真下へ落ちたときに止まるセル (空気と水の中を通る。ほかのブロックの落ちる先の手前で止まる)。すぐ下がふさがっていれば -1
function golemFallTo(i){
  const x = i % D - GC + 0.5, y = ((i / D) | 0) - GC + 0.5, r = Math.hypot(x, y);
  if (r < 2) return -1;
  const ux = -x / r, uy = -y / r, R = golemRes;
  let last = -1, prev = i;
  for (let s = 0.5; s < r - 1; s += 0.5){
    const j = Math.floor(y + uy * s + GC) * D + Math.floor(x + ux * s + GC);
    if (j === prev) continue;
    prev = j;
    if (R[j] || !(isAir(j) || ORIG[j] === LIQ)) break;
    last = j;
  }
  return last;
}
// セル i のブロックを持ち上げる (壊さない: 素材は落ちない)
function golemLift(i){
  DEAD[i] = 1; HP[i] = 0; WEAK[i] = 0;
  planetBroken++; planetDirty = true;
  layerCount(i, -1);
  paintCell(i); relightAround(i);
  waterWakeAround(i);
  dropsWake(i % D, (i / D) | 0);
}
// セル j に素材 m のブロックを置く (水があれば押しのける)
function golemPut(j, m, hp){
  if (cellAlive(j)) layerCount(j, -1);
  else planetBroken = Math.max(0, planetBroken - 1);
  ORIG[j] = m; DEAD[j] = 0; FROZEN[j] = 0; WEAK[j] = 0;
  MAXHP[j] = cellMaxHp(j, m); HP[j] = Math.max(1, Math.min(MAXHP[j], hp));
  planetDirty = true;
  layerCount(j, 1);
  relightFill(j); paintCell(j);
  dropsFlood(j % D, (j / D) | 0);
  golemRes[j] = 0;
}
// 落ちているブロックを動かす。着いたら積もる
function golemFallStep(dt, now){
  const Q = golemFallQ;
  for (let k = 0; k < Q.n; k++){
    Q.v[k] += GOLEM_FALL_G * dt; Q.s[k] += Q.v[k] * dt;
    if (Q.s[k] < Q.len[k]) continue;
    Q.s[k] = Q.len[k];
    const to = Q.to[k];
    if (waterTouchesPlayer(to)){ Q.v[k] = 0; continue; }   // 自機・サブ機がいる: どくのを待つ
    const x = golemCellX(to), y = golemCellY(to);
    if (isAir(to) || ORIG[to] === LIQ) golemPut(to, Q.m[k], Q.hp[k]);
    else { golemRes[to] = 0; spawnDrop(x, y, Q.m[k], now, 1); }   // (ふさがった: 素材になってこぼれる。あとでゴーレムが拾う)
    if (now - golem.sndAt > 70){ golem.sndAt = now; sfxAt("hammer/hit", x, y, 0.3, 0.7); }
    const z = --Q.n;   // (最後のものと入れかえる)
    if (k !== z){
      Q.x0[k] = Q.x0[z]; Q.y0[k] = Q.y0[z]; Q.ux[k] = Q.ux[z]; Q.uy[k] = Q.uy[z]; Q.len[k] = Q.len[z]; Q.s[k] = Q.s[z]; Q.v[k] = Q.v[z];
      Q.to[k] = Q.to[z]; Q.m[k] = Q.m[z]; Q.hp[k] = Q.hp[z];
    }
    k--;
  }
}
// セーブ: 落ちている途中のブロックは、読み込むとゴーレムの積み荷になる (core/state.js の saveState が呼ぶ)
function golemSave(){
  const Q = golemFallQ, f = state.golem.fall = {};
  for (let k = 0; k < Q.n; k++){ const key = MATS[Q.m[k]].key; f[key] = (f[key] || 0) + 1; }
}

/* ---------- 跳ぶ意味があるか (ユーザーの指示: 意味のない時はジャンプしない) ----------
   着地の衝撃がするのは「浮いたかたまりを落とす」と「足もとのむき出しのブロックをわずかに砕く」(どちらも地面に足が着いていないと届かない)。
   宙を飛んでいる間は跳ばない。砕けるブロックは外まわりだけ (golemCanHit) ・浮いたかたまりは地中でも落とす (掘った穴の中など) */
// 足もと (x, y) が地面 (ブロック) に着いているか
function golemGrounded(x, y){
  const G = golem;
  for (let s = 0; s <= 1.5; s += 0.5){
    if (blockAlive(w2g(x - G.ux * s * BS), w2g(y - G.uy * s * BS))) return true;
  }
  return false;
}
// 足もと (x, y) から半径 R に、落とせる浮いたかたまりがあるか (落とすのは golemShockAt)
function golemChunkNear(x, y, R){
  const F = gscan, R2 = R * R;
  for (let q = F.candN - 1; q >= 0; q--){
    const c = F.cand[q], cx = golemCellX(c), cy = golemCellY(c);
    if (Math.hypot(cx - x, cy - y) > R + GOLEM_FLOAT_REACH || golemNearShip(cx, cy)) continue;
    const n = golemComp(c);
    if (n <= 0){ F.cand[q] = F.cand[--F.candN]; continue; }   // もう浮いていない
    for (let k = 0; k < n; k++){ const dx = golemCellX(F.list[k]) - x, dy = golemCellY(F.list[k]) - y; if (dx * dx + dy * dy <= R2) return true; }
  }
  return false;
}
// いま跳ぶ意味があるか
function golemJumpWorth(){
  const G = golem, x = G.x - G.ux * GOLEM_LEG, y = G.y - G.uy * GOLEM_LEG;
  if (!golemGrounded(x, y)) return false;                       // 宙を飛んでいる間は、衝撃がどこにも届かない
  if (golemShockPick(x, y, golemShockDmg()) > 0) return true;   // 砕けるむき出しのブロックがある (軽い方を先に見る)
  return golemChunkNear(x, y, golemShock());                    // 落とせる浮いたかたまりがある
}
/* 素材を拾いに行く途中に跳ぶか: 浮いたかたまりが衝撃の届く所にあるときだけ (ユーザーの指示: 回収中に惑星の圧縮を徹底する)。
   砕けるブロックしか無いときは跳ばない (砕くと素材が増えて、回収が終わらない) */
function golemJumpChunk(){
  const G = golem, x = G.x - G.ux * GOLEM_LEG, y = G.y - G.uy * GOLEM_LEG;
  return G.n < golemBag() && golemGrounded(x, y) && golemChunkNear(x, y, golemShock());
}

/* 行き先に着いた (跳び終わった) あと: 攻撃できるブロックがあれば その場に立って攻撃し (GOLEM_WORK。ユーザーの指示)、
   無ければ少し止まって (GOLEM_LAND) また仕事を探す */
function golemAfterArrive(){
  const G = golem;
  G.going = 0; G.t = 0;
  if (G.kind !== 1 && golemCanAttack() && G.workT < GOLEM_WORK_SEC && golemWorkHere()){   // (素材を拾いに来たとき・もう長く攻撃したときは、攻撃を始めずに SEEK へ = まだ拾う物があるか・帰るか)
    G.kind = 3; G.mode = GOLEM_WORK; G.look = GOLEM_LOOK_SEC;
    G.tx = G.x; G.ty = G.y;   // (跳んでも その場に居続ける)
  } else G.mode = GOLEM_LAND;
}

// 跳びはじめる (行き先 tx, ty へ向かいながら)
function golemJump(){
  const G = golem;
  G.mode = GOLEM_JUMP; G.t = 0; G.jumps++;
}
// いちばんよい落とし物の山のそばに立つ所を行き先にする (無ければ false)
function golemGoDrop(now){
  const G = golem;
  if (G.n >= golemBag()) return false;
  const j = golemFindDrop(G.x, G.y, now);
  if (j < 0) return false;
  const px = drops.x[j], py = drops.y[j];
  // 立てない所 (岩の中など)・立つ所が山から離れている所 (吸い寄せが届かない) は、山まで飛んで吸い寄せる
  if (!golemStandAt(px, py) || Math.hypot(G.tx - px, G.ty - py) > GOLEM_GRAB_R * 0.7){ G.tx = px; G.ty = py; }
  G.tj = j; G.tm = drops.m[j];
  G.idle = 0;   // (拾いに行く山がある = 仕事がある。星の反対側まで飛ぶ間に「仕事が無い」で帰らない)
  return true;
}

function updateGolem(dt, now){
  if (!golemBuilt()) return;
  gscanStep(dt);
  golemFallStep(dt, now);
  const G = golem;
  G.t += dt; G.clock += dt;
  // 「上」(惑星の外の向き) は、いまの場所に合わせてなめらかに
  { const r = Math.hypot(G.x, G.y) || 1, k = Math.min(1, dt * 6); G.ux += (G.x / r - G.ux) * k; G.uy += (G.y / r - G.uy) * k; const l = Math.hypot(G.ux, G.uy) || 1; G.ux /= l; G.uy /= l; }
  const out = G.mode !== GOLEM_HOME && G.mode !== GOLEM_THROW;
  if (out){
    G.idle += dt;   // (素材を拾うか、着地で何かを落とすと 0 に戻る)
    if (golemSuck(GOLEM_GRAB_R, now)) G.idle = 0;   // 飛んでいる間も立っている間も、いつもまわりの素材を吸い寄せる (ユーザーの指示)
  }
  /* 拳とファンネルは攻撃の段 (その場に立って攻撃している間・その場で跳んでいる間) だけ。
     拾っている間・帰る前に待つ間も砕き続けると、素材が落ち続けて帰れなくなる (ユーザーの指示: 回収する素材が無ければ すぐ帰る) */
  const atk = out && (G.mode === GOLEM_WORK || (G.kind === 3 && (G.mode === GOLEM_JUMP || G.mode === GOLEM_LAND)));
  if (atk && G.h <= 2) golemFistStep(dt, now);   // 進化 1: 足が地面に着いている間、拳を飛ばす
  else G.fi = -1;
  golemFistFly(dt, now);                         // 飛んでいる拳は最後まで飛んで戻る
  golemFunStep(dt, now, atk);                    // 進化 3: ファンネル (攻撃の段でなければ、本体のまわりを回る)
  if (out && G.mode !== GOLEM_JUMP && G.mode !== GOLEM_LAND){   // 跳ぶのは意味があるときだけ (ユーザーの指示)
    G.hop -= dt;
    if (G.hop <= 0){
      if (G.mode === GOLEM_MOVE && G.kind === 1){   // 素材を拾いに行く途中: 浮いたかたまりが届くときだけ跳ぶ (圧縮の徹底)
        if (golemJumpChunk()){ G.tx = G.x; G.ty = G.y; G.going = 0; golemJump(); }   // (その場で跳ぶ = 衝撃がかたまりに届く。着地したら また山へ: golemAfterArrive → SEEK)
        else G.hop = GOLEM_HOP_WAIT;
      }
      else if (!golemJumpWorth()) G.hop = GOLEM_HOP_WAIT;                       // 衝撃が何にも届かない (宙・地中・まわりに何も無い)
      else {
        if (G.mode === GOLEM_SEEK || G.mode === GOLEM_WORK){ G.tx = G.x; G.ty = G.y; G.going = 0; }   // (その場で)
        golemJump();
      }
    }
  }
  switch (G.mode){
    case GOLEM_SEEK: {
      G.look -= dt;
      if (G.look > 0) break;
      G.look = GOLEM_LOOK_SEC;
      if (G.n >= golemBag() || (G.n > 0 && G.idle >= GOLEM_IDLE_HOME)){ G.mode = GOLEM_HOME; G.t = 0; break; }   // 積み荷がいっぱい (か、長く仕事が無い)
      if (golemCanAttack() && G.workT < GOLEM_WORK_SEC && golemWorkHere()){   // ブロックの攻撃がメイン (ユーザーの指示): その場に立って攻撃する
        G.kind = 3; G.mode = GOLEM_WORK; G.t = 0; G.going = 0; G.look = GOLEM_LOOK_SEC; G.pend = 0;
        G.tx = G.x; G.ty = G.y;
        break;
      }
      if (golemGoDrop(now)) G.kind = 1;      // 惑星に落ちている素材を拾う (どこにあっても。ユーザーの指示: いま惑星にあるものを全部回収する)
      else if (G.pend < GOLEM_PEND_SEC && golemDropPending(G.x, G.y, now)){ G.pend += GOLEM_LOOK_SEC; break; }   // 落ちたばかりの素材がそばにある: 拾えるようになるまで待つ (1 回の外回りで GOLEM_PEND_SEC まで)
      else if (G.miss < GOLEM_CHUNK_MISS && golemPickChunk()){ G.kind = 2; G.idle = 0; }   // 浮いたかたまりを落としに行く (積み荷があっても = 回収の間の圧縮の徹底)
      else if (G.n > 0){ G.mode = GOLEM_HOME; G.t = 0; break; }   // 回収するものが無くなった: 素材を持って帰る (ユーザーの指示)
      else if (golemPatrol()){ G.kind = 0; G.miss = 0; }
      else { G.workT = 0; G.miss = 0; break; }   // (見回りに出られない: その場でまた働く)
      G.mode = GOLEM_MOVE; G.t = 0; G.going = 1;
      if (G.kind === 0) G.workT = 0;   // (見回りで別の所へ行く = 着いたらそこで働ける。拾いに行く・かたまりを落としに行くときは数え直さない = 回収を終えたら帰る)
      break;
    }
    case GOLEM_MOVE: {
      if (G.kind === 1 && (drops.st[G.tj] !== 2 || drops.m[G.tj] !== G.tm)){ G.mode = GOLEM_SEEK; G.look = 0; break; }   // 誰かが拾った
      G.look -= dt;
      if (G.kind !== 1 && G.look <= 0){ G.look = GOLEM_LOOK_SEC; if (golemGoDrop(now)) G.kind = 1; }   // 途中でも、山が見つかれば山へ
      if (golemMove(G.tx, G.ty, dt) > GOLEM_REACH) break;
      G.going = 0;
      if (G.kind === 1 && drops.st[G.tj] === 2 && drops.m[G.tj] === G.tm && G.n < golemBag()) golemDropSkipAdd(G.tj);   // (着いたのに吸い寄せられなかった山: しばらく選ばない)
      if (golemJumpWorth()) golemJump();   // 着いて、衝撃が届くものがあれば跳ぶ
      else {   // 意味がなければ跳ばず、その場で攻撃するか次の仕事へ
        if (G.kind === 2){ golemSkipAdd(G.tc); G.miss++; }   // (浮いたかたまりの横に着いたのに届かない: しばらくそのかたまりは選ばない)
        golemAfterArrive(); G.hop = GOLEM_HOP_WAIT;
      }
      break;
    }
    case GOLEM_JUMP: {
      golemMove(G.tx, G.ty, dt);
      const p = G.t / GOLEM_JUMP_SEC, q = (p - GOLEM_CROUCH) / (1 - GOLEM_CROUCH);
      G.h = q > 0 && q < 1 ? 4 * GOLEM_JUMP_H * q * (1 - q) : 0;
      if (p < 1) break;
      G.h = 0; golemLand(now); G.hop = GOLEM_HOP_SEC;   // (次に跳ぶ意味があるかは golemJumpWorth が見る)
      if (G.going && Math.hypot(G.tx - G.x, G.ty - G.y) > GOLEM_REACH){ G.mode = GOLEM_MOVE; G.t = 0; }   // 行く途中: そのまま進む
      else golemAfterArrive();   // その場で攻撃するか、少し止まって次の仕事へ
      break;
    }
    case GOLEM_LAND: {
      if (G.t >= GOLEM_LAND_SEC){ G.mode = GOLEM_SEEK; G.look = 0; }
      break;
    }
    /* その場でブロックを攻撃する (ユーザーの指示: ブロックの攻撃がメイン。石の拳で殴る・ファンネルを飛ばして撃つ)。
       攻撃そのものは golemFistStep (立っている間) と golemFunStep (いつも) がする。ここは「動かずに そこにいる」段。
       素材が落ちても攻撃をやめない (まわりは吸い寄せる)・長くいすぎたら SEEK へ (惑星じゅうの素材を拾い、浮いたかたまりを落としてから帰る。1 か所を掘り下げ続けない) */
    case GOLEM_WORK: {
      G.workT += dt;
      G.look -= dt;
      if (G.look > 0) break;
      G.look = GOLEM_LOOK_SEC;
      if (G.n >= golemBag()){ G.mode = GOLEM_HOME; G.t = 0; break; }
      if (G.workT >= GOLEM_WORK_SEC || !golemWorkHere()){ G.mode = GOLEM_SEEK; G.look = 0; }   // 長くいすぎた・たたける物が無くなった → 惑星じゅうの素材を拾って帰る (か次の所へ)
      break;
    }
    case GOLEM_HOME: {
      if (golemMove(GOLEM_HOME_X, GOLEM_HOME_Y, dt) > 4) break;
      G.face = 1; G.mode = GOLEM_THROW; G.t = 0;
      break;
    }
    case GOLEM_THROW: {
      if (G.n > 0 && G.t >= GOLEM_THROW_AT){
        deliverXp(state.golem.bag, now);   // 投げ入れた素材の経験値は自機に入る (game/cargo.js。ユーザーの指示)
        const n = depositMain(state.golem.bag, now, G.x + 10, G.y - 16);   // 倉庫の区画へ飛んでいく (render/base.js)・大水晶の共鳴も溜まる
        state.golem.bag = {}; G.n = 0; G.thrown += n; G.trips++;
        sfxAt("bomb/throw", G.x, G.y, 0.5, 0.7);
      }
      if (G.t >= GOLEM_THROW_SEC){ G.mode = GOLEM_SEEK; G.look = 0; G.idle = 0; G.workT = 0; G.pend = 0; G.miss = 0; G.hop = GOLEM_HOP_SEC; }
      break;
    }
  }
  state.golem.x = G.x; state.golem.y = G.y;
}
