"use strict";
/* =========================================================
   game/gate.js - 遺跡のワープ門 (ユーザーの指示: 宇宙基地の左右の出っ張りのあたりに門。西と東の増設基地へワープでき、帰ってもこられる)

   - 門 k (0 = 西・1 = 東) は 1 組で 2 つの口を持つ: 宇宙基地の側 (左右の太陽電池パネルのあいだ。外壁の外) と、増設基地 k の側 (屋根の上)
   - 建てるのは宇宙基地で、古代石と虹晶 (data/ruins.js)。つながる増設基地を建ててから。はじまりの星でだけ建てられる
   - 自機が口の真ん中 (GATE_IN) に入ると、もう一方の口へ一瞬で移る。積み荷も耐久もそのまま (使わない)。
     着いた口には、いちど離れるまで入らない (gate.lock。着いたとたんに戻らない)。救難の間は使えない
   - 描画は render/ruins.js (石のアーチと虹色の渦・くぐったときの光)
   ========================================================= */

const GATE_N = GATE_NAMES.length;
const GATE_IN = 26;          // この距離に入るとくぐる (口の真ん中)
const GATE_OUT = 70;         // 着いた口から、この距離より離れたら また使える
// 宇宙基地の側の口: 外壁の外、左右の太陽電池パネル (render/base.js の BASE_PANEL_Y = -130・40) のあいだ
const GATE_BASE_DX = BASE_HALF_W + 74, GATE_BASE_DY = -45;
// 増設基地の側の口: 屋根の上 (基地の座標。惑星の外へ)
const GATE_OUT_LY = -232;
const GATE_CLEAR = 72;       // 口のまわりのこの距離に、生まれたときのブロック (雲・浮島・木 …) が無い所に立てる
// 口 e = 門 × 2 + 側 (0 = 宇宙基地・1 = 増設基地) のワールド座標と、絵を回す角度 (絵の −y が宇宙の側)
const GATE_EX = new Float64Array(GATE_N * 2), GATE_EY = new Float64Array(GATE_N * 2), GATE_ER = new Float64Array(GATE_N * 2);
// (x, y) のまわり r に生まれたときのブロックがあるか
function gateGenNear(x, y, r){
  for (let gy = w2g(y - r); gy <= w2g(y + r); gy++) for (let gx = w2g(x - r); gx <= w2g(x + r); gx++){
    if (gx < 0 || gy < 0 || gx >= D || gy >= D || !GEN[gy * D + gx]) continue;
    const cx = clamp(x, g2w(gx), g2w(gx) + BS), cy = clamp(y, g2w(gy), g2w(gy) + BS);
    if ((cx - x) * (cx - x) + (cy - y) * (cy - y) < r * r) return true;
  }
  return false;
}
// 口 e を (x, y) から 宇宙の側 (ux, uy) へ、まわりが空いている所までずらして置く (起動時に 1 回。星ごとに地形が違うため)
function gatePlace(e, x, y, ux, uy, rot){
  let s = 0;
  while (s < 600 && gateGenNear(x + ux * s, y + uy * s, GATE_CLEAR)) s += 24;
  GATE_EX[e] = x + ux * s; GATE_EY[e] = y + uy * s; GATE_ER[e] = rot;
}
for (let k = 0; k < GATE_N; k++){
  gatePlace(k * 2, BASE_X + (k ? GATE_BASE_DX : -GATE_BASE_DX), BASE_Y + GATE_BASE_DY, 0, -1, 0);
  gatePlace(k * 2 + 1, outWX(k, 0, GATE_OUT_LY), outWY(k, 0, GATE_OUT_LY), Math.cos(OUT_ANGS[k]), Math.sin(OUT_ANGS[k]), OUT_ROT[k]);
}
// 門 k がいま使えるか (建てた・つながる増設基地がある)
const gateOn = k => gateBuilt(k) && outBuilt(k);

const gate = {
  lock: -1,        // 着いた口 (離れるまで入らない)
  at: -1e9,        // くぐった時刻 (光の演出)
  from: -1, to: -1,   // くぐった口と着いた口
  n: 0,            // くぐった回数 (点検用)
};

function updateGates(dt, now){
  if (rescue.on) return;
  for (let e = 0; e < GATE_N * 2; e++){
    if (!gateOn(e >> 1)) continue;
    const d = Math.hypot(player.x - GATE_EX[e], player.y - GATE_EY[e]);
    if (gate.lock === e){ if (d > GATE_OUT) gate.lock = -1; continue; }
    if (d < GATE_IN){ gateWarp(e, now); return; }
  }
}

// 口 e からくぐって、もう一方の口へ
function gateWarp(e, now){
  const to = e ^ 1;
  gate.from = e; gate.to = to; gate.at = now; gate.lock = to; gate.n++;
  player.x = GATE_EX[to]; player.y = GATE_EY[to]; player.vx = player.vy = 0;
  state.px = player.x; state.py = player.y;
  player.boosting = false;
  sfx("discover", 0.8, 1.35); sfx("boost/on", 0.55, 0.62);
  sndMusicDuck(1.2);
  saveState();
}
