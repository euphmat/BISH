"use strict";
/* =========================================================
   sound/synth.js - 効果音を合成する道具と、音の登録 (音のファイルは使わず、すべてここで計算して作る)

   音は「焼く」: 初めて鳴らすとき (か、空いたフレーム) に1回だけサンプルを計算して Float32Array にし、
   あとは再生するだけ (sound/mixer.js)。毎フレーム合成することはしない。
   乱数は名前とコマ番号から決まるので、何度焼いても同じ音になる (tools/check.js で確かめられる)。

   登録: sfxDef("名前", { bus, vars, gain, jit, pri, loop }, (rnd, v) => Float32Array)
     bus:  "sfx" (ゲームの音。場所の響きが付く) / "ui" (画面の操作の音)
     vars: 焼くコマ数 (同じ音の言い回し違い。続けて鳴らしても機械的に聞こえないように)
     gain: 鳴らす大きさ (焼いた音はどれも最大 0.9 にそろえてあるので、ここで混ぜ具合を決める)
     jit:  鳴らすたびに音程を ±jit だけ揺らす / pri: 声が足りないときの優先度 (大きいほど消されにくい)
     loop: 秒。つなぎ目の無いループにする (ドリル・エンジンの持続音)
   名前は「種類/キー」か「キー」。素材の音は hit/<素材> (削る) brk/<素材> (壊す) grind/<素材> (擦り続ける)

   合成の道具はどれも out に「足し込む」。時間は秒、周波数は Hz
   ========================================================= */

let SND_SR = 48000;   // 焼く音のサンプリング周波数 (mixer.js が鳴らす環境に合わせる)
const SFX = {};       // 名前 → { bus, vars, gain, jit, pri, loop, make }

/* 音楽 (audio/orbiting-arpeggios.mp3) は ト長調・約 107.5 BPM (tools で調べた値)。
   音程のある効果音は、すべてト長調の音 (おもに G A B D E の5音) で作る: BGM と濁らない。アルペジオの間隔は 32分音符 */
const MUS_BPM = 107.5, MUS_32 = 60 / MUS_BPM / 8;
const NOTE = n => 392 * Math.pow(2, n / 12);   // G4 から n 半音上 (ト長調: 0 G / 2 A / 4 B / 5 C / 7 D / 9 E / 11 F#)
const PENTA = [0, 2, 4, 7, 9];                 // ト長調の5音 (G A B D E)
const pentaSemi = i => PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);   // 5音の i 番目 (G4 = 0 番目) の半音数
// lo〜hi 半音のあいだにある5音から1つ選ぶ
function pentaPick(rnd, lo, hi){
  let i0 = Math.floor(lo / 12) * 5 - 5, list = 0;
  for (let i = i0; pentaSemi(i) <= hi; i++) if (pentaSemi(i) >= lo) list++;
  let k = Math.floor(rnd() * list);
  for (let i = i0; ; i++) if (pentaSemi(i) >= lo && k-- === 0) return pentaSemi(i);
}
// ループの長さ L 秒にちょうど収まる周波数 (L 秒で整数回まわる)
const loopHz = (f, L) => Math.max(1, Math.round(f * L)) / L;

function sfxDef(name, o, make){
  SFX[name] = { bus: o.bus || "sfx", vars: o.vars || 1, gain: o.gain ?? 0.5, jit: o.jit ?? 0.03, pri: o.pri ?? 1, loop: o.loop || 0, make };
}

// 種から決まる乱数 (0〜1)
function dspRng(seed){
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) | 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
// 文字列 → 整数 (音の名前から乱数の種を作る)
function dspHash(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h | 0;
}
const dspLen = sec => Math.max(1, Math.round(sec * SND_SR));
const dspNew = sec => new Float32Array(dspLen(sec));
const dspSemi = n => Math.pow(2, n / 12);
const dspPick = (rnd, lo, hi) => lo * Math.pow(hi / lo, rnd());   // lo〜hi を対数で均等に
// 正弦の表 (焼く時間を短くする。位相は 0〜1 で1周。表を線形補間するので誤差は 100万分の1以下)
const DSP_SIN = (() => { const t = new Float32Array(4097); for (let i = 0; i <= 4096; i++) t[i] = Math.sin(i / 4096 * Math.PI * 2); return t; })();
function dspSin(ph){
  ph -= Math.floor(ph);
  const x = ph * 4096, i = x | 0;
  return DSP_SIN[i] + (DSP_SIN[i + 1] - DSP_SIN[i]) * (x - i);
}

/* ---------- フィルター (TPT 型の状態変数フィルター。周波数を動かしても暴れない) ---------- */
function dspSvf(){ return { a1: 0, a2: 0, a3: 0, k: 1, s1: 0, s2: 0, lp: 0, bp: 0, hp: 0 }; }
function svfTune(f, fc, q){
  const g = Math.tan(Math.PI * clamp(fc, 12, SND_SR * 0.45) / SND_SR);
  f.k = 1 / Math.max(0.2, q);
  f.a1 = 1 / (1 + g * (g + f.k)); f.a2 = g * f.a1; f.a3 = g * f.a2;
}
function svfStep(f, x){
  const v3 = x - f.s2, v1 = f.a1 * f.s1 + f.a2 * v3, v2 = f.s2 + f.a2 * f.s1 + f.a3 * v3;
  f.s1 = 2 * v1 - f.s1; f.s2 = 2 * v2 - f.s2;
  f.lp = v2; f.bp = v1 * f.k; f.hp = x - f.k * v1 - v2;   // bp は中心で 1 倍
}
const svfOut = (f, type) => type === "lp" ? f.lp : type === "hp" ? f.hp : f.bp;

/* ---------- 雑音 (砕ける・擦れる・吹き抜ける・噴射) ----------
   o: { t: 始まり, len: 長さ, amp, a: 立ち上がり, d: 減衰の時定数 (無ければ減衰しない), hold: 立ち上がり後に保つ秒,
        type: "lp" | "bp" | "hp", f: [始めの周波数, 終わりの周波数], sweep: 周波数が動く秒 (指数で), q,
        brown: 0〜1 (低音寄りの雑音を混ぜる), am: [Hz, 深さ] 規則的な揺れ, rough: [Hz, 深さ] でたらめな揺れ,
        f2: 2段目の同じフィルターを重ねる (切れを鋭く) } */
function dspNoise(out, rnd, o){
  const i0 = Math.round((o.t || 0) * SND_SR), n = Math.min(out.length - i0, dspLen(o.len));
  if (n <= 0) return;
  const type = o.type || "bp", q = o.q || 0.707, f0 = o.f[0], f1 = o.f[1] ?? o.f[0], sw = Math.max(1, (o.sweep ?? o.len) * SND_SR);
  const fa = dspSvf(), fb = o.f2 ? dspSvf() : null;
  const amp = o.amp ?? 1, A = Math.max(1, (o.a || 0.0006) * SND_SR), H = A + (o.hold || 0) * SND_SR;
  const dm = o.d ? Math.exp(-1 / (o.d * SND_SR)) : 1, brown = o.brown || 0;
  const amW = o.am ? 2 * Math.PI * o.am[0] / SND_SR : 0, amD = o.am ? o.am[1] : 0;
  const rN = o.rough ? Math.max(8, Math.round(SND_SR / o.rough[0])) : 0, rD = o.rough ? o.rough[1] : 0;
  let e = 1, br = 0, ph = rnd() * 6.283, r0 = 1, r1 = 1;
  for (let j = 0; j < n; j++){
    if ((j & 15) === 0){
      const fc = f0 * Math.pow(f1 / f0, Math.min(1, j / sw));
      svfTune(fa, fc, q); if (fb) svfTune(fb, fc, q);
    }
    let x = rnd() * 2 - 1;
    if (brown){ br = br * 0.985 + x * 0.12; x = x * (1 - brown) + br * 2.2 * brown; }
    svfStep(fa, x); let y = svfOut(fa, type);
    if (fb){ svfStep(fb, y); y = svfOut(fb, type); }
    let g = j < A ? j / A : 1;
    if (j >= H){ e *= dm; if (e < 1e-4) break; }   // 聞こえなくなったら打ち切る
    g *= e;
    if (amW){ ph += amW; g *= 1 - amD * (0.5 + 0.5 * dspSin(ph * 0.159154943)); }
    if (rN){ const k = j % rN; if (k === 0){ r0 = r1; r1 = 1 - rD * rnd(); } g *= r0 + (r1 - r0) * (k / rN); }
    out[i0 + j] += y * g * amp;
  }
}

/* ---------- 音程のある音 ----------
   o: { t, len, amp, a, d, hold, f: [始め, 終わり], glide: 音程が終わりへ近づく時定数,
        wave: "sine" | "tri" | "saw" | "sq", fm: [変調の比, 深さ, 深さの減衰の時定数], vib: [Hz, 深さ (比)] } */
function dspTone(out, rnd, o){
  const i0 = Math.round((o.t || 0) * SND_SR), n = Math.min(out.length - i0, dspLen(o.len));
  if (n <= 0) return;
  const amp = o.amp ?? 1, A = Math.max(1, (o.a || 0.0008) * SND_SR), H = A + (o.hold || 0) * SND_SR;
  const dm = o.d ? Math.exp(-1 / (o.d * SND_SR)) : 1, wave = o.wave || "sine";
  const f1 = o.f[1] ?? o.f[0], gm = o.glide ? Math.exp(-1 / (o.glide * SND_SR)) : 0;
  let fd = o.f[0] - f1;   // 終わりの音程との差 (指数で 0 に近づく)
  const fmR = o.fm ? o.fm[0] : 0, fmM = o.fm && o.fm[2] ? Math.exp(-1 / (o.fm[2] * SND_SR)) : 1;
  let fmI = o.fm ? o.fm[1] : 0, mp = 0;
  const vW = o.vib ? 2 * Math.PI * o.vib[0] / SND_SR : 0, vD = o.vib ? o.vib[1] : 0;
  let ph = o.phase ?? rnd(), e = 1;
  // ビブラートの正弦は回転の漸化式で (1 サンプルごとに表を引かない。焼く時間の対策: 長い和音の音が 40ms を超えていた)
  const vc = Math.cos(vW), vs = Math.sin(vW);
  let vx = 1, vy = 0;
  // 波の形 (1 サンプルごとに文字を比べない): 0 正弦 / 1 三角 / 2 のこぎり / 3 矩形 / 4 FM (変調が消えたら 0 へ)
  let W = fmR ? 4 : wave === "sine" ? 0 : wave === "tri" ? 1 : wave === "saw" ? 2 : 3;
  const T = DSP_SIN, steady = !vW && !gm;   // steady = 音程が動かない (ビブラートもグライドも無い)
  let j = 0, rot = false;
  for (; j < n; j++){
    let f = f1 + fd; fd *= gm;
    if (vW){ const nx = vx * vc - vy * vs; vy = vx * vs + vy * vc; vx = nx; f *= 1 + vD * vy; }
    const dt = f / SND_SR;
    ph += dt; ph -= Math.floor(ph);
    let y;
    if (W === 4){
      mp += dt * fmR; mp -= Math.floor(mp);
      let x = mp * 4096, i = x | 0;
      let q = ph + fmI * 0.159154943 * (T[i] + (T[i + 1] - T[i]) * (x - i));
      q -= Math.floor(q); x = q * 4096; i = x | 0;
      y = T[i] + (T[i + 1] - T[i]) * (x - i);
      fmI *= fmM; if (fmI < 1e-5) W = 0;   // (変調が聞こえなくなったら、ただの正弦)
    }
    else if (W === 0){ const x = ph * 4096, i = x | 0; y = T[i] + (T[i + 1] - T[i]) * (x - i); }
    else if (W === 1) y = 1 - 4 * Math.abs(ph - 0.5);
    else if (W === 2) y = 2 * ph - 1 - dspBlep(ph, dt);
    else y = (ph < 0.5 ? 1 : -1) + dspBlep(ph, dt) - dspBlep((ph + 0.5) % 1, dt);
    if (j >= H){ e *= dm; if (e < 1e-4) break; }   // 聞こえなくなったら打ち切る
    out[i0 + j] += y * (j < A ? j / A : 1) * e * amp;
    if (W === 0 && steady && j > 0 && j >= A){ j++; rot = true; break; }   // ただの正弦になった: 下の回転へ
  }
  // 音程の動かない正弦 (鐘の余韻など) は、立ち上がりのあと回転の漸化式で続ける (表を引かない。焼く時間の対策)
  if (rot){
    const w = 2 * Math.PI * f1 / SND_SR, c = Math.cos(w), sn = Math.sin(w);
    let x = Math.cos(2 * Math.PI * ph), y = Math.sin(2 * Math.PI * ph);
    for (; j < n; j++){
      const nx = x * c - y * sn; y = x * sn + y * c; x = nx;
      if (j >= H){ e *= dm; if (e < 1e-4) break; }
      out[i0 + j] += y * e * amp;
    }
  }
}
// のこぎり波・矩形波の折り返し雑音を減らす (polyBLEP)
function dspBlep(t, dt){
  if (t < dt){ t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt){ t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

/* ---------- 共鳴 (叩いたときの、木・石・金属・ガラスの固有の響き) ----------
   減衰する正弦波の和。o: { t, amp, a, modes: [[Hz, 減衰の時定数, 大きさ], ...], jitter: 周波数のゆらぎ (比) } */
function dspModes(out, rnd, o){
  const i0 = Math.round((o.t || 0) * SND_SR), amp = o.amp ?? 1, A = Math.max(1, (o.a || 0.0004) * SND_SR), jit = o.jitter || 0;
  for (const [fm, dec, ma] of o.modes){
    const f = fm * (1 + (rnd() - 0.5) * 2 * jit);
    if (f >= SND_SR * 0.46 || f <= 0) continue;
    const n = Math.min(out.length - i0, Math.round(dec * 7 * SND_SR));
    const w = 6.283185307 * f / SND_SR, c = Math.cos(w), s = Math.sin(w), r = Math.exp(-1 / (dec * SND_SR));
    let x = Math.cos(rnd() * 6.283), y = Math.sin(rnd() * 6.283);
    const k = amp * (ma ?? 1);
    for (let j = 0; j < n; j++){
      const nx = (x * c - y * s) * r, ny = (x * s + y * c) * r;
      x = nx; y = ny;
      out[i0 + j] += y * k * (j < A ? j / A : 1);
    }
  }
}

/* ---------- 粒 (砂・砂利・破片・葉のざわめき・氷のかけら・火花のパチパチ) ----------
   o: { t, len: ばらまく時間, n: 数, f: [下, 上], g: 1粒の長さ (秒), amp, kind: "noise" | "tone",
        notes: [下, 上] 半音 (tone の粒をト長調の5音から選ぶ。f の代わり),
        fall: 大きいほど始めに集まる (0 = 均等), ampFall: 後ろほど小さく (0〜1), q: 雑音の粒の鋭さ } */
function dspGrains(out, rnd, o){
  const i0 = Math.round((o.t || 0) * SND_SR), fall = o.fall ?? 1, af = o.ampFall ?? 0.6, kind = o.kind || "noise";
  const flt = dspSvf(), q = o.q || 1.4;
  for (let k = 0; k < o.n; k++){
    const u = Math.pow(rnd(), 1 + fall), at = i0 + Math.round(u * o.len * SND_SR);
    const f = o.notes ? NOTE(pentaPick(rnd, o.notes[0], o.notes[1])) : dspPick(rnd, o.f[0], o.f[1]);
    const g = o.g * (0.6 + rnd() * 0.8), a = o.amp * (0.35 + rnd() * 0.65) * (1 - af * u);
    const n = Math.min(out.length - at, Math.round(g * 4.6 * SND_SR));
    if (n <= 0 || f >= SND_SR * 0.46) continue;
    const r = Math.exp(-1 / (g * SND_SR));
    if (kind === "tone"){
      const w = 6.283185307 * f / SND_SR, c = Math.cos(w), s = Math.sin(w);
      let x = 1, y = 0;
      for (let j = 0; j < n; j++){ const nx = (x * c - y * s) * r, ny = (x * s + y * c) * r; x = nx; y = ny; out[at + j] += y * a; }
    } else {
      svfTune(flt, f, q); flt.s1 = flt.s2 = 0;
      let e = 1;
      for (let j = 0; j < n; j++){ svfStep(flt, rnd() * 2 - 1); out[at + j] += flt.bp * e * a * (j < 24 ? j / 24 : 1); e *= r; }
    }
  }
}

/* ---------- 泡 (水・泥・果実の汁): 音程が上がりながら消える正弦波 (泡がはじける音) ----------
   o: { t, len, n, f: [下, 上], d: 1つの減衰, rise: 音程の上がり方 (1秒あたりの比), amp, fall } */
function dspBubbles(out, rnd, o){
  const i0 = Math.round((o.t || 0) * SND_SR), fall = o.fall ?? 0.5;
  for (let k = 0; k < o.n; k++){
    const u = Math.pow(rnd(), 1 + fall), at = i0 + Math.round(u * o.len * SND_SR);
    const f0 = dspPick(rnd, o.f[0], o.f[1]), d = o.d * (0.6 + rnd() * 0.8), rise = o.rise * (0.6 + rnd() * 0.8);
    const a = o.amp * (0.4 + rnd() * 0.6) * (1 - 0.5 * u), n = Math.min(out.length - at, Math.round(d * 6 * SND_SR));
    const r = Math.exp(-1 / (d * SND_SR)), A = 0.0015 * SND_SR;
    let ph = 0, e = 1;
    for (let j = 0; j < n; j++){
      const t = j / SND_SR;
      ph += f0 * (1 + rise * t) / SND_SR;
      out[at + j] += dspSin(ph) * a * e * (j < A ? j / A : 1);
      e *= r;
    }
  }
}

/* ---------- 仕上げ ---------- */
// やわらかく飽和させる (低音の重さに芯を出す)
function dspDrive(out, k){
  const n = Math.tanh(k);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k) / n;
}
/* 直流を除き、端をなめらかにし、最大を peak にそろえる。後ろの無音は切り落とす (メモリを節約)。
   ループの音は切らない (loop = true) */
function dspFinish(out, peak, loop){
  if (loop){   // ループは平均を引くだけ (フィルターを通すと、つなぎ目に段差ができる)
    let m = 0;
    for (let i = 0; i < out.length; i++) m += out[i];
    m /= out.length;
    for (let i = 0; i < out.length; i++) out[i] -= m;
  } else {
    let p1 = 0, q1 = 0;
    const R = 1 - 2 * Math.PI * 18 / SND_SR;   // 18Hz より下を落とす
    for (let i = 0; i < out.length; i++){ const x = out[i], y = x - p1 + R * q1; p1 = x; q1 = y; out[i] = y; }
  }
  let mx = 0;
  for (let i = 0; i < out.length; i++){ const a = Math.abs(out[i]); if (a > mx) mx = a; }
  if (!(mx > 1e-9)) return out;
  const k = (peak || 0.9) / mx;
  for (let i = 0; i < out.length; i++) out[i] *= k;
  if (loop) return out;
  let end = out.length;
  const floor = 0.0009;
  while (end > 1 && Math.abs(out[end - 1]) < floor) end--;
  end = Math.min(out.length, end + Math.round(0.004 * SND_SR));
  const res = end < out.length ? out.slice(0, end) : out;
  const fi = Math.min(res.length >> 2, Math.round(0.0003 * SND_SR)), fo = Math.min(res.length >> 1, Math.round(0.006 * SND_SR));
  for (let i = 0; i < fi; i++) res[i] *= i / fi;
  for (let i = 0; i < fo; i++) res[res.length - 1 - i] *= i / fo;
  return res;
}
// つなぎ目の無いループにする: 最後の x 秒を頭に重ね (等パワーで混ぜ)、そのぶん切り落とす
function dspLoop(out, x){
  const n = Math.min(out.length >> 1, dspLen(x)), L = out.length - n, res = out.slice(0, L);
  for (let i = 0; i < n; i++){
    const t = (i + 0.5) / n;
    res[i] = out[i] * Math.sin(t * Math.PI / 2) + out[L + i] * Math.cos(t * Math.PI / 2);
  }
  return res;
}

/* ループの音の作り方: make は loopSec(L) 秒ぶん作る → 最後の重ね代を頭に混ぜて、ちょうど L 秒のループになる
   (音程のある音は L 秒に周期がちょうど収まる周波数にすると、重ねても打ち消し合わない) */
const loopXf = L => Math.min(0.15, L * 0.2);
const loopSec = L => L + loopXf(L);

/* 聞こえの大きさ (dB)。耳の感じ方 (K 特性: 低音を落とし高音を少し持ち上げる) で重みを付けた、100ms の平均の最大。
   焼いた音はこれを SND_LOUD にそろえる (いちばん大きいところが 0.98 を超えない範囲で)。
   なので sfxDef の gain は「聞こえの大きさの比」になる: 0.5 なら、どの音でもだいたい同じ 6dB 小さく聞こえる */
const SND_LOUD = -16;
function dspLoud(out){
  const hp = dspSvf(), hs = dspSvf();
  svfTune(hp, 40, 0.55); svfTune(hs, 1700, 0.7);
  const k = 1 - Math.exp(-1 / (0.1 * SND_SR)), shelf = Math.pow(10, 4 / 20) - 1;
  let ms = 0, mx = 1e-12;
  for (let i = 0; i < out.length; i++){
    svfStep(hp, out[i]); const x = hp.hp;
    svfStep(hs, x); const y = x + shelf * hs.hp;
    ms += (y * y - ms) * k;
    if (ms > mx) mx = ms;
  }
  return 10 * Math.log10(mx);
}

// 1つの音を焼く (名前・コマ番号 → Float32Array)。Node でも動く (点検と図鑑が使う)
function sfxBake(name, v){
  const d = SFX[name];
  if (!d) return null;
  const rnd = dspRng(dspHash(name) + (v | 0) * 7919);
  const raw = d.make(rnd, v | 0);
  const out = d.loop ? dspFinish(dspLoop(raw, loopXf(d.loop)), 0.9, true) : dspFinish(raw, 0.9, false);
  const k = Math.min(Math.pow(10, (SND_LOUD - dspLoud(out)) / 20), 0.98 / 0.9);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}
