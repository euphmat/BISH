"use strict";
/* =========================================================
   game/hitstop.js - ヒットストップ (自機の武器でブロックを砕いた瞬間、ほんの少しゲームの時間を止める) と、画面の揺れ・砕けた光

   - 止めるのはゲームの時間だけ (hitstopStep が本当の秒 → ゲームの秒にする。game/loop.js)。耐久も減らず、サブ機も止まる。
     火花・破片・数字・揺れは now で動くので止まらない (固まったのではなく「当たった」に見える)
   - 手ごたえ (pow) = ブロックを壊すのにかかる回数が多いほど大きい (hitKill)。同じフレームの分は足す (爆発でまとめて砕くほど大きい)。
     1 発で砕けるやわらかいブロック 1 つでは止まらない。大きいときは、止まったあと少しの間ゆっくり (スローの余韻)
   - 数えるのは自機の武器と、自機のボットの大きな雷 (hitPunch)。ふだんのボット・サブ機・毒・画面の外では止めない。
     だれの攻撃かは hitOwn (0 = 自機 / 1〜 = サブ機。弾やボムは撃った船 own) と、当てた装備 e で見分ける
   - 止めすぎない: 止めた時間は溜め (tank) から払い、溜めは 1 秒に HITSTOP_SHARE ずつ戻る (止まっている割合はこれより増えない)。
     小さな手ごたえは溜めを HITSTOP_KEEP より減らさない (大きな一撃のために残す)
   - 「演出を控えめにする」(state.fxLow) では、止めない・揺らさない・光らせない
   描画: hitCam (揺れ → game/view.js の camX / camY) と drawHitFx (砕けたブロックの白い光と輪)。どれも型付き配列を使い回す
   ========================================================= */

const HITSTOP_SHARE = 0.06;                        // 1 秒に戻る溜め (秒)
const HITSTOP_TANK = 0.18, HITSTOP_KEEP = 0.06;    // 溜めの上限 / 小さな手ごたえでは使わない分
const HITSTOP_MIN = 0.02, HITSTOP_MAX = 0.11;      // 止まる秒 (手ごたえで MIN 〜 MAX)
const HITSTOP_GAP = 0.1;                           // 次に止まるまで空ける秒
const HITSTOP_POW = 0.15, HITSTOP_BIG = 1;         // 止まる / 大きな一撃 になる手ごたえ
const HITSTOP_TAIL = 0.1, HITSTOP_SLOW = 0.4;      // 大きな一撃の余韻の秒と、その間のゲームの速さ
const HITFX_MAX = 64, HITFX_MS = 170, HITFX_HOLD = 45;   // 砕けたブロックの光 (同時の数・消えるまで・白いままの ms)
const HITRING_MAX = 6, HITRING_MS = 320;           // 大きな一撃の輪
const HITCAM_MS = 220;                             // 揺れがおさまるまで

let hitOwn = 0;   // いま当てている船 (0 = 自機)
const hitstop = {
  t: 0, tail: 0, tank: HITSTOP_TANK, gap: 0,       // 止まる残りの秒・余韻の残りの秒・溜め・次まで
  pow: 0, sx: 0, sy: 0,                            // このフレームの手ごたえと、その重心 (× pow)
  kickAt: -1e9, kick: 0, dx: 0, dy: 0,             // 揺れ
  x: new Float32Array(HITFX_MAX), y: new Float32Array(HITFX_MAX), at: new Float64Array(HITFX_MAX).fill(-1e9), head: 0, lastAt: -1e9,
  rx: new Float32Array(HITRING_MAX), ry: new Float32Array(HITRING_MAX), rr: new Float32Array(HITRING_MAX), rAt: new Float64Array(HITRING_MAX).fill(-1e9), rHead: 0,
  stops: 0, lost: 0,                               // 止まった回数・止まった秒 (点検用)
};

// 画面に見えているか
const hitSeen = (x, y) => Math.abs(x - player.x) * zoom < CW / 2 && Math.abs(y - player.y) * zoom < CH / 2;

// 手ごたえ pow を足す (このフレームの終わりに hitstopCommit がまとめる)
function hitPunch(x, y, pow){
  const H = hitstop;
  if (state.fxLow || hitOwn || !hitSeen(x, y)) return;
  H.pow += pow; H.sx += x * pow; H.sy += y * pow;
}
// セル i を威力 dmg (装甲を引いたあと) の一撃で砕いた (game/drill.js の damageBlock から)
function hitKill(i, dmg, now, e){
  if (hitOwn || state.fxLow || !e || e.pierce || e.slot === "bot") return;
  const x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2, m = ORIG[i], H = hitstop;
  if (!hitSeen(x, y)) return;
  const hits = Math.max(1, MAXHP[i] / dmg), soft = m === LIQ || m === MAT_ID.cloud || m === MAT_ID.smog ? 0.3 : 1;
  hitPunch(x, y, (0.05 + 0.4 * Math.log10(hits)) * soft);
  const k = H.head; H.head = (k + 1) % HITFX_MAX;
  H.x[k] = x; H.y[k] = y; H.at[k] = H.lastAt = now;
}

// 本当の秒 dt → ゲームの秒 (止まっていれば 0)
function hitstopStep(dt){
  const H = hitstop;
  H.tank = Math.min(HITSTOP_TANK, H.tank + dt * HITSTOP_SHARE);
  H.gap -= dt;
  let g = dt;
  if (H.t > 0){ const u = Math.min(H.t, g); H.t -= u; g -= u; H.lost += u; }
  if (H.t <= 0 && H.tail > 0 && g > 0){ const u = Math.min(H.tail, g), l = u * (1 - HITSTOP_SLOW); H.tail -= u; g -= l; H.lost += l; }
  return g > 1e-6 ? g : 0;
}
// このフレームの手ごたえをまとめて、止める (1 フレームの処理の最後に)
function hitstopCommit(now){
  const H = hitstop, p = H.pow;
  if (p <= 0) return;
  const x = H.sx / p, y = H.sy / p;
  H.pow = H.sx = H.sy = 0;
  if (p < HITSTOP_POW || H.gap > 0) return;
  const big = p >= HITSTOP_BIG, amp = 1 - Math.exp(-p);
  const t = HITSTOP_MIN + (HITSTOP_MAX - HITSTOP_MIN) * amp;
  if (t > H.tank - (big ? 0 : HITSTOP_KEEP)) return;   // 溜めが足りなければ止めない (短く切ると、カクついて見える)
  H.t = t; H.tank -= t; H.gap = t + HITSTOP_GAP; H.stops++;
  H.tail = 0;
  if (big){
    const tail = Math.min(HITSTOP_TAIL, H.tank / (1 - HITSTOP_SLOW));
    H.tail = tail; H.tank -= tail * (1 - HITSTOP_SLOW);
    const k = H.rHead; H.rHead = (k + 1) % HITRING_MAX;
    H.rx[k] = x; H.ry[k] = y; H.rr[k] = BS * (1.6 + 1.6 * amp); H.rAt[k] = H.lastAt = now;
  }
  const dx = x - player.x, dy = y - player.y, l = Math.hypot(dx, dy);
  H.dx = l > 1 ? dx / l : Math.cos(player.angle); H.dy = l > 1 ? dy / l : Math.sin(player.angle);
  H.kick = 1 + 3.5 * amp; H.kickAt = now;
}

// 画面を揺らすだけ (止めない)。(x, y) が画面に見えている間だけ・自機から遠いほど小さく。いまの揺れより小さければ何もしない (遺跡のゴーレムの着地)
function hitShake(x, y, k, now){
  const H = hitstop;
  if (state.fxLow || !hitSeen(x, y) || (now - H.kickAt < HITCAM_MS && H.kick > k)) return;
  const dx = x - player.x, dy = y - player.y, l = Math.hypot(dx, dy);
  H.dx = l > 1 ? dx / l : 0; H.dy = l > 1 ? dy / l : 1;
  H.kick = k * clamp(1 - l / 900, 0.25, 1); H.kickAt = now;
}

// 画面の揺れ (当たった向きに跳ねて、すぐおさまる)。描く前に 1 回 (render/draw.js)
function hitCam(now){
  const H = hitstop, t = now - H.kickAt;
  if (t < 0 || t >= HITCAM_MS || state.fxLow){ camX = camY = 0; return; }
  const k = H.kick * Math.exp(-t / 55) * Math.cos(t * 0.1) / zoom;
  camX = H.dx * k; camY = H.dy * k;
}
// 砕けたブロックが白く光ってふくらむ・大きな一撃の輪
function drawHitFx(now){
  const H = hitstop;
  if (state.fxLow || now - H.lastAt > 1000) return;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "#fff";
  for (let k = 0; k < HITFX_MAX; k++){
    const t = now - H.at[k];
    if (t < 0 || t >= HITFX_MS) continue;
    const u = t < HITFX_HOLD ? 0 : (t - HITFX_HOLD) / (HITFX_MS - HITFX_HOLD), s = BS * zoom * (1 + 0.35 * u);
    ctx.globalAlpha = 0.7 * (1 - u) * (1 - u);
    ctx.fillRect(toScreenX(H.x[k]) - s / 2, toScreenY(H.y[k]) - s / 2, s, s);
  }
  ctx.strokeStyle = "#fff";
  for (let k = 0; k < HITRING_MAX; k++){
    const u = (now - H.rAt[k]) / HITRING_MS;
    if (u < 0 || u >= 1) continue;
    const q = 1 - (1 - u) * (1 - u) * (1 - u);
    ctx.globalAlpha = 0.75 * (1 - u); ctx.lineWidth = 1 + 4 * (1 - u);
    ctx.beginPath(); ctx.arc(toScreenX(H.rx[k]), toScreenY(H.ry[k]), H.rr[k] * zoom * (0.4 + 0.8 * q), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1;
}
