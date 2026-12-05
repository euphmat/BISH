"use strict";
/* =========================================================
   render/chunks.js - 惑星のブロックの作り置き (区画 = チャンク)

   ブロックを 1 つずつ毎フレーム描くと、ふつうのズームでも数千回の drawImage になる (スマホ・大きな画面で重い)。
   そこで惑星を CK × CK セルの区画に分け、区画ごとに画像 (キャンバス) へ焼いておき、
   毎フレームは見えている区画の画像を貼るだけにする (1 画面で数十〜数百回)。
   - 焼く大きさは画面の実ピクセルちょうど (1 セル = P px。P = ブロックの画面 px × DPR)。1 つのブロックの描き方は
     render/blocks.js の blockCell と同じなので、見た目は 1 つずつ描くのと変わらない
   - 見た目が変わったセル (壊れた・水が流れた・明るさが変わった: data/planet.js の cellLog) は、
     そのセルと上下左右 (辺の光と影・角の丸みが変わる) だけを焼き直す。地圧のかかった地層が変わったら全部
   - 水のある区画は、水のコマ (WATER_FRAMES) ごとに画像を持つ (初めて要るときに焼く)
   - ひび・凍り・光る素材の光は毎フレーム上に描く (変わりやすいので焼かない)
   - ズームや解像度が変わったら焼き直す。1 フレームに焼くのは CK_BUDGET_MS / CK_BUDGET_CELLS まで (初めて見る区画も同じ)。
     超えた分は、前の画像があればそれを拡大・縮小して貼り、無ければブロックを 1 つずつ描く (ckDirect)。焼くのは次のフレーム
   - 画像の合計が CK_MEM を超えたら、しばらく使っていない区画から捨てる
   - 寄りすぎ (P > CK_PMAX) は区画の画像が大きくなりすぎるので使わない (見えるブロックが少ないので 1 つずつ描いても軽い)
   配列やオブジェクトは区画を初めて作るときだけ作る (毎フレームは作らない)
   ========================================================= */

const CK = 8;                      // 区画の 1 辺 (セル)
const CKN = Math.ceil(D / CK);     // 区画の数 (1 辺)
const CK_PMAX = 64;                // 1 セルの実ピクセルがこれ以下のときだけ区画を使う (区画の画像は 512px 四方まで)
const CK_BUDGET_MS = 3;            // 1 フレームに焼き直す時間の目安 (前の画像で代わりに描ける区画)
const CK_BUDGET_CELLS = 1536;      // 同じく、1 フレームに焼き直すブロックの数の上限 (速い端末でも 1 フレームに詰め込みすぎない)
const CK_MEM = ((typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) ? 64 : 128) * 1048576;   // 作り置きの画像の合計の上限 (スマホは小さく)
const CK_KEEP_FRAMES = 120;        // 捨てるとき、まずこれだけのフレーム使っていない区画から
const CK_WATER = LIQ;   // 流れる素材 (水・霧)。コマごとの画像が要る
const ckE = new Array(CKN * CKN).fill(null);   // 区画 → { v: [コマごとの画像], water: 水があるか, used: 最後に使ったフレーム }
/* off = 区画を使わない (点検で比べる用) / bytes = 画像の合計 / drawn = このフレームに貼った数 / baked = 焼き直した数
   cells = このフレームに焼いたブロックの数 / direct = 焼かずに 1 つずつ描いた区画の数 (1 フレームの目安を超えた分) */
// verify = 焼いたときのセルの様子を覚えておく (点検用: ckVerify で今のブロックと比べる)
const ck = { off: false, verify: false, frame: 0, bytes: 0, press: -1, pool: [], drawn: 0, baked: 0, cells: 0, direct: 0, entries: 0 };

// 区画を作る (水があるかを数える)
function ckEntry(cx, cy){
  const k = cy * CKN + cx;
  let e = ckE[k];
  if (e) return e;
  e = ckE[k] = { v: [null, null, null, null], water: false, used: 0, shown: null };
  ck.entries++;
  ckWaterCheck(e, cx, cy);
  return e;
}
function ckWaterCheck(e, cx, cy){
  e.water = false;
  for (let ly = 0; ly < CK && !e.water; ly++){
    const gy = cy * CK + ly;
    if (gy >= D) break;
    for (let lx = 0; lx < CK; lx++){
      const gx = cx * CK + lx;
      if (gx >= D) break;
      const i = gy * D + gx;
      if (ORIG[i] === CK_WATER && !DEAD[i]){ e.water = true; break; }
    }
  }
}
const ckInside = (gx, gy) => gx >= 1 && gy >= 1 && gx <= D - 2 && gy <= D - 2;

// 画像を捨てる (キャンバスは 0 の大きさにしてメモリを返し、使い回す)
function ckFree(v){
  if (!v || !v.cv) return;
  ck.bytes -= v.cv.width * v.cv.height * 4;
  v.cv.width = v.cv.height = 0;
  if (ck.pool.length < 64) ck.pool.push(v.cv);
  v.cv = v.g = null;
}

// 区画 (cx, cy) のコマ f を、1 セル P px で全部焼く
function ckBake(e, f, cx, cy, P){
  let v = e.v[f];
  if (!v) v = e.v[f] = { cv: null, g: null, f, P: 0, dpr: 0, dirty: new Uint8Array(CK * CK), dn: 0, stale: true, empty: false, sig: null };
  v.dirty.fill(0); v.dn = 0; v.stale = false; v.P = P; v.dpr = DPR;
  if (ck.verify) ckSigAll(v, cx, cy);
  let n = 0;
  for (let ly = 0; ly < CK; ly++) for (let lx = 0; lx < CK; lx++){
    const gx = cx * CK + lx, gy = cy * CK + ly;
    if (ckInside(gx, gy) && cellAlive(gy * D + gx)) n++;
  }
  ck.baked++;
  if (!n){ ckFree(v); v.empty = true; return v; }   // ブロックが 1 つも無い (宇宙・掘りつくした): 画像は持たない
  v.empty = false;
  const S = CK * P;
  if (!v.cv){ v.cv = ck.pool.pop() || document.createElement("canvas"); v.g = v.cv.getContext("2d"); }
  if (v.cv.width !== S || v.cv.height !== S){
    ck.bytes += (S * S - v.cv.width * v.cv.height) * 4;
    v.cv.width = S; v.cv.height = S;   // 大きさを変えると中身は消える
  } else v.g.clearRect(0, 0, S, S);
  const g = v.g, b = P / DPR, edge = Math.max(1, Math.round(b * 0.09)) * DPR, rad = b >= ROUND_PX ? P * 0.34 : 0;
  g.imageSmoothingEnabled = false;
  const c0 = blockStat.cells;
  for (let ly = 0; ly < CK; ly++) for (let lx = 0; lx < CK; lx++){
    const gx = cx * CK + lx, gy = cy * CK + ly, i = gy * D + gx;
    if (ckInside(gx, gy) && cellAlive(i) && blockCell(g, i, lx * P, ly * P, P, P, edge, rad, f)) g.restore();
  }
  ck.cells += blockStat.cells - c0;   // このフレームに焼いたブロックの数 (1 フレームの目安 CK_BUDGET_CELLS まで)
  return v;
}

// 見た目が変わったセルだけ焼き直す
function ckMend(e, v, cx, cy){
  if (v.empty || !v.cv){ ckBake(e, v.f, cx, cy, v.P); return; }
  const g = v.g, P = v.P, b = P / v.dpr, edge = Math.max(1, Math.round(b * 0.09)) * v.dpr, rad = b >= ROUND_PX ? P * 0.34 : 0;
  g.imageSmoothingEnabled = false;
  for (let li = 0; li < CK * CK; li++){
    if (!v.dirty[li]) continue;
    v.dirty[li] = 0;
    const lx = li % CK, ly = (li / CK) | 0, gx = cx * CK + lx, gy = cy * CK + ly, i = gy * D + gx;
    g.clearRect(lx * P, ly * P, P, P);
    if (ckInside(gx, gy) && cellAlive(i) && blockCell(g, i, lx * P, ly * P, P, P, edge, rad, v.f)) g.restore();
    if (v.sig) v.sig[li] = ckSig(i);
  }
  v.dn = 0;
}

// セル j の見た目が変わった: その区画のどのコマにも「焼き直す」印を付ける
function ckTouch(j){
  if (j < 0 || j >= NCELL) return;
  const gx = j % D, gy = (j / D) | 0, e = ckE[((gy / CK) | 0) * CKN + ((gx / CK) | 0)];
  if (!e) return;
  if (ORIG[j] === CK_WATER && !DEAD[j]) e.water = true;   // 水が流れ込んだ (コマごとの画像が要る)
  const li = (gy % CK) * CK + gx % CK;
  for (let q = 0; q < WATER_FRAMES; q++){
    const v = e.v[q];
    if (v && !v.dirty[li]){ v.dirty[li] = 1; v.dn++; }
  }
}
// 前のフレームからの変化を読む (data/planet.js の cellLog)
function ckSync(){
  let press = 0;   // 地圧のかかった地層 (掘り出した面を暗く描く。掘りつくして 0 になったら、その地層は全部描き直す)
  for (let k = 0; k < LAYERS.length; k++) if (layers.press[k] > 0) press |= 1 << k;
  if (press !== ck.press){ ck.press = press; cellLogAll = true; }
  if (cellLogAll){
    // 全部変わった: どの画像も「古い」にする (焼き直すまでは代わりに使う)
    for (let k = 0; k < ckE.length; k++){
      const e = ckE[k];
      if (!e) continue;
      ckWaterCheck(e, k % CKN, (k / CKN) | 0);
      for (let q = 0; q < WATER_FRAMES; q++) if (e.v[q]) e.v[q].stale = true;
    }
    cellLogAll = false; cellLogN = 0;
    return;
  }
  for (let n = 0; n < cellLogN; n++){
    const i = cellLog[n];
    ckTouch(i); ckTouch(i - 1); ckTouch(i + 1); ckTouch(i - D); ckTouch(i + D);
  }
  cellLogN = 0;
}

/* 区画を焼かずに、そのブロックを 1 つずつ今の画面へ描く (ユーザーの声: 飛ぶとカクカクする)。
   初めて見る区画を必ず焼いていたので、速く飛ぶと 1 フレームに十数枚の画像を作ることがあった
   (キャンバスを作る分は 1 つずつ描くより重い)。焼く分が 1 フレームの目安を超えたらこれで描き、焼くのは次のフレームに回す。
   描くものは blockCell なので見た目は同じ。座標は drawPlanetChunks と同じ実ピクセル */
function ckDirect(cx, cy, P, f){
  const b = P / DPR, edge = Math.max(1, Math.round(b * 0.09)) * DPR, rad = b >= ROUND_PX && !NEON ? P * 0.34 : 0;
  for (let ly = 0; ly < CK; ly++){
    const gy = cy * CK + ly;
    const Y = Math.round(toScreenY(g2w(gy)) * DPR), H = Math.round(toScreenY(g2w(gy + 1)) * DPR) - Y;
    for (let lx = 0; lx < CK; lx++){
      const gx = cx * CK + lx, i = gy * D + gx;
      if (!ckInside(gx, gy) || !cellAlive(i)) continue;
      const X = Math.round(toScreenX(g2w(gx)) * DPR), W = Math.round(toScreenX(g2w(gx + 1)) * DPR) - X;
      if (blockCell(ctx, i, X, Y, W, H, edge, rad, f)) ctx.restore();
    }
  }
}

// 代わりに貼れる画像 (ズームが変わる前の画像・別の水のコマ)
function ckFallback(e, v){
  if (v && (v.cv || v.empty)) return v;
  for (let q = 0; q < WATER_FRAMES; q++){ const o = e.v[q]; if (o && (o.cv || o.empty)) return o; }
  return null;
}

/* 見えている区画 (セルの範囲 gx0〜gx1 × gy0〜gy1) を貼り、ひび・凍り・光を重ねる。P = 1 セルの実ピクセル、wf = 水のコマ。
   座標は実ピクセルで計算する (区画の境目がぴったり合うように) */
function drawPlanetChunks(gx0, gx1, gy0, gy1, P, wf){
  ckSync();
  const fr = ++ck.frame, t0 = performance.now();
  const cx0 = (gx0 / CK) | 0, cx1 = (gx1 / CK) | 0, cy0 = (gy0 / CK) | 0, cy1 = (gy1 / CK) | 0;
  ck.drawn = ck.baked = ck.cells = ck.direct = 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  for (let cy = cy0; cy <= cy1; cy++){
    const Y0 = Math.round(toScreenY(g2w(cy * CK)) * DPR), Y1 = Math.round(toScreenY(g2w(cy * CK + CK)) * DPR);
    for (let cx = cx0; cx <= cx1; cx++){
      const e = ckEntry(cx, cy);
      e.used = fr;
      let v = e.v[e.water ? wf : 0];
      if (!v || v.stale || v.P !== P || v.dpr !== DPR){
        // 焼くのは 1 フレームの目安まで。超えたら、前の画像があればそれで・無ければ 1 つずつ描いて、焼くのは次のフレームに回す
        if (blockStat.cells < CK_BUDGET_CELLS && performance.now() - t0 < CK_BUDGET_MS) v = ckBake(e, e.water ? wf : 0, cx, cy, P);
        else {
          const fb = ckFallback(e, v);
          if (fb) v = fb;
          else { ckDirect(cx, cy, P, e.water ? wf : 0); ck.direct++; e.shown = null; continue; }
        }
      }
      if (v.dn) ckMend(e, v, cx, cy);
      e.shown = v;
      if (v.empty) continue;
      const X0 = Math.round(toScreenX(g2w(cx * CK)) * DPR), X1 = Math.round(toScreenX(g2w(cx * CK + CK)) * DPR);
      ctx.drawImage(v.cv, X0, Y0, X1 - X0, Y1 - Y0);
      ck.drawn++;
    }
  }
  ckMarks(gx0, gx1, gy0, gy1, P);
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  perf.chunks = ck.drawn;
  if (ck.bytes > CK_MEM) ckEvict(fr);
}

/* 毎フレーム上に描くもの: ひび・霜 (render/blocks.js の blockMarks) と、光る素材の位置 (planetGlows)。
   見るのは見えているセルだけで、描くのは当てはまるセルだけ。角の丸いセルは丸く切り抜く (1 つずつ描くときと同じ) */
function ckMarks(gx0, gx1, gy0, gy1, P){
  const glows = planetGlows, rad = P / DPR >= ROUND_PX && !NEON ? P * 0.34 : 0;   // (ネオンの星は角を丸めない)
  for (let gy = gy0; gy <= gy1; gy++){
    let Y = -1, H = 0;
    for (let gx = gx0; gx <= gx1; gx++){
      const i = gy * D + gx, m = ORIG[i];
      if (!m || DEAD[i]) continue;
      const glow = MATS[m].glow, hurt = HP[i] < MAXHP[i] * 0.999 || FROZEN[i];
      if (!glow && !hurt) continue;
      if (Y < 0){ Y = Math.round(toScreenY(g2w(gy)) * DPR); H = Math.round(toScreenY(g2w(gy + 1)) * DPR) - Y; }
      const X = Math.round(toScreenX(g2w(gx)) * DPR), W = Math.round(toScreenX(g2w(gx + 1)) * DPR) - X;
      if (hurt){
        let clip = false;
        if (rad){
          const up = cellAlive(i - D), dn = cellAlive(i + D), lf = cellAlive(i - 1), rt = cellAlive(i + 1);
          const tl = !up && !lf, tr = !up && !rt, br = !dn && !rt, bl = !dn && !lf;
          if (tl || tr || br || bl){
            clip = true;
            BLOCK_RADII[0] = tl ? rad : 0; BLOCK_RADII[1] = tr ? rad : 0; BLOCK_RADII[2] = br ? rad : 0; BLOCK_RADII[3] = bl ? rad : 0;
            ctx.save(); ctx.beginPath(); ctx.roundRect(X, Y, W, H, BLOCK_RADII); ctx.clip();
          }
        }
        blockMarks(i, X, Y, W, H);
        if (clip) ctx.restore();
      }
      if (glow && glows.length < 600) glows.push((X + W / 2) / DPR, (Y + H / 2) / DPR, m);
    }
  }
}

// 画像の合計が上限を超えた: まずしばらく使っていない区画、足りなければこのフレームに使っていない区画から捨てる
function ckEvict(fr){
  for (let pass = 0; pass < 2 && ck.bytes > CK_MEM * 0.75; pass++){
    const keep = pass ? fr : fr - CK_KEEP_FRAMES;
    for (let k = 0; k < ckE.length && ck.bytes > CK_MEM * 0.75; k++){
      const e = ckE[k];
      if (!e || e.used >= keep) continue;
      for (let q = 0; q < WATER_FRAMES; q++) ckFree(e.v[q]);
      ckE[k] = null; ck.entries--;
    }
  }
}

/* ---------- 点検用 (tools/check.js。ck.verify = true のときだけ) ----------
   セルの見た目を決めるもの (素材・明るさ・上下左右のブロック・地圧の暗さ) を 1 つの数に */
function ckSig(i){
  if (!cellAlive(i)) return 0;
  return ORIG[i] | lightLevel(i) << 8 | (cellAlive(i - D) | cellAlive(i + D) << 1 | cellAlive(i - 1) << 2 | cellAlive(i + 1) << 3) << 10
    | (LIGHT[i] === 1 && layers.press[LAYER[i]] > 0 ? 1 : 0) << 14 | 1 << 15;
}
function ckSigAll(v, cx, cy){
  if (!v.sig) v.sig = new Uint32Array(CK * CK);
  for (let li = 0; li < CK * CK; li++){
    const gx = cx * CK + li % CK, gy = cy * CK + ((li / CK) | 0);
    v.sig[li] = ckInside(gx, gy) ? ckSig(gy * D + gx) : 0;
  }
}
// このフレームに貼った画像 (焼き直しの済んだもの) が、今のブロックとずれているセルの数
function ckVerify(){
  let bad = 0, seen = 0;
  for (let k = 0; k < ckE.length; k++){
    const e = ckE[k], v = e && e.shown;
    if (!v || e.used !== ck.frame || v.stale || v.dpr !== DPR || !v.sig) continue;
    const cx = k % CKN, cy = (k / CKN) | 0;
    for (let li = 0; li < CK * CK; li++){
      const gx = cx * CK + li % CK, gy = cy * CK + ((li / CK) | 0);
      if (!ckInside(gx, gy)) continue;
      seen++;
      if (v.sig[li] !== ckSig(gy * D + gx)) bad++;
    }
  }
  return { bad, seen };
}
