"use strict";
/* =========================================================
   sound/mixer.js - 音を鳴らすしくみ (Web Audio) と BGM

   つなぎ方:
     効果音 (sfx) ─ 声 ×20 ┐
     持続音 (ドリル・エンジン) ┴→ [sfx バス] → [場所のフィルター] ┬────────→ [効果音の音量] → [リミッター] ─┐
                                                          └→ 残響 ─────↗                            │
     画面の音・知らせ (ui) ─ 声 ×10 → [ui バス] ──(少し残響)──→ [効果音の音量]                           ├→ スピーカー
     BGM (<audio>) → [こもらせるフィルター] → [フェード] → [ダッキング] → [音楽の音量] ──────────────────┘
   - 音は synth.js の sfxBake で焼いてから鳴らす。焼くのは空いている時間 (requestIdleCallback) に少しずつ (sndWarm)。
     焼けていない音を鳴らすときだけ、その場で焼く
   - 声 (チャンネル) は使い回す。1回鳴らすたびに作るノードは AudioBufferSourceNode 1つだけ。
     声が足りないときは、優先度が低く、いちばん早く終わる声を止めて使う
   - AudioParam は値が変わったときだけ動かす (sndSet)。毎フレーム同じ値を書かない
   - ブラウザは「ユーザーが触るまで音を出せない」ので、最初の操作 (ui/ui-sound.js) で sndUnlock を呼ぶ
   - BGM は大きいので焼かずに <audio> で流す。http(s) では Web Audio に通してダッキングとフィルターをかける。
     file:// で開いたときは Web Audio に通せない (無音になる) ので、<audio> の音量だけで同じことをする
   ========================================================= */

/* ---------- 音量バランス (tools/check.js が「掘っている間の効果音」と BGM の大きさを測って確かめる) ---------- */
const SND_MIX = {
  sfxTrim: 1.15,          // 効果音の音量 100% のときの倍率
  musicLufs: -13.7,       // BGM の大きさ (ffmpeg の ebur128 で測った積分ラウドネス)。曲を替えたら測り直す
  musicAt100: -16.5,      // 音楽の音量 100% のときの大きさ (LUFS)。ここまで下げて流す
  duckDig: 0.74,          // 掘っている間は音楽をここまで下げる (-2.6dB。削る音を聞かせる)
  duckEvent: 0.5,         // レベルアップ・発見・制作の音が鳴っている間 (-6dB)
  duckMenu: 0.8,          // 設定・装備を開いている間 (-2dB。あわせてこもらせる)
  menuLP: 900,            // そのときの音楽のローパス (Hz)
  waterLP: 1800,          // 海の中の音楽のローパス
  motorIdle: 0.045, motorMove: 0.08, motorCut: 0.17, motorCrystal: 0.09,   // (motorCrystal = 大水晶を削っている間) ドリルのモーター
  engineIdle: 0.03, engineMove: 0.1, engineBoost: 0.28,     // 自機のエンジン
  grind: 1,               // ドリルの擦れる音 (素材ごとの gain に掛ける)
};
SND_MIX.musicTrim = Math.pow(10, (SND_MIX.musicAt100 - SND_MIX.musicLufs) / 20);
const SND_VOICES = { sfx: 20, ui: 10 };
const MUSIC_SRC = "audio/orbiting-arpeggios.mp3";
// 音量のつまみ (0〜1) → 倍率。耳は対数で感じるので2乗にする (半分で -6dB)
const volCurve = v => v * v;

const snd = {
  ctx: null, hidden: false, envRate: 1,
  out: null, lim: null, fx: null, sfx: null, ui: null, env: null, verb: null, verbIn: null, sendSfx: null, sendUi: null, verbOn: true,
  pools: { sfx: [], ui: [] },
  mus: null, musFade: null, musDuck: null, musLP: null,
};
const sndStats = { bakeMs: 0, bytes: 0, buffers: 0, plays: 0, drops: 0, voices: 0, byName: {} };
const sndData = {};    // 名前 → コマごとの [Float32Array (焼いた) | AudioBuffer (鳴らせる) | 0 (順番待ち)]
const sndQueue = [];   // 焼く順番待ち: 名前, コマ, 名前, コマ, ...
const sndLastVar = {}; // 名前 → 前に鳴らしたコマ (同じコマを続けない)

/* ---------- 焼く ---------- */
function sndBakeNow(name, v){
  const t0 = performance.now(), data = sfxBake(name, v);
  sndStats.bakeMs += performance.now() - t0;
  sndStats.bytes += data.length * 4; sndStats.buffers++;
  return data;
}
// 焼く順番に入れる (空いている時間に焼く)。まだ AudioContext が無くても焼ける
function sndWarm(name){
  const d = SFX[name];
  if (!d) return;
  const a = sndData[name] || (sndData[name] = []);
  for (let v = 0; v < d.vars; v++) if (a[v] === undefined){ a[v] = 0; sndQueue.push(name, v); }
  sndKick();
}
let sndPumpOn = false;
function sndKick(){
  if (sndPumpOn || !sndQueue.length) return;
  sndPumpOn = true;
  if (typeof requestIdleCallback === "function") requestIdleCallback(sndPump, { timeout: 500 });
  else setTimeout(sndPump, 40);
}
// 空いている時間があるだけ焼く (requestIdleCallback が無いブラウザでは1回に1つ)
function sndPump(dl){
  sndPumpOn = false;
  do {
    if (!sndQueue.length) break;
    const name = sndQueue.shift(), v = sndQueue.shift(), a = sndData[name];
    if (!a[v]) a[v] = sndBakeNow(name, v);
  } while (dl && typeof dl.timeRemaining === "function" && dl.timeRemaining() > 8);
  sndKick();
}
// 鳴らせる形 (AudioBuffer) にする。焼けていなければここで焼く
function sndBuffer(name, v){
  const a = sndData[name] || (sndData[name] = []);
  let x = a[v];
  if (x && x.getChannelData) return x;
  if (!x) x = sndBakeNow(name, v);
  const b = snd.ctx.createBuffer(1, x.length, SND_SR);
  if (b.copyToChannel) b.copyToChannel(x, 0); else b.getChannelData(0).set(x);
  a[v] = b;
  return b;
}

/* ---------- 起動 ---------- */
/* スマホのマナーモード (iPhone の消音スイッチ) に従うか (ユーザーの声: マナーモードなのにガンガン鳴る)。
   BGM の <audio> が鳴っていると、ページの音は「再生」扱いになって消音スイッチを無視してしまう。
   設定「マナーモードで消音」が ON なら音の種類を ambient (まわりの音) にして、消音スイッチで全部消えるようにする。
   OFF なら playback (今までどおりマナーモードでも鳴る)。対応していないブラウザ (Android・PC) では何もしない */
function sndSession(){
  const as = typeof navigator !== "undefined" && navigator.audioSession;
  if (!as) return;
  const want = state.mannerMute ? "ambient" : "playback";
  if (as.type !== want){ try { as.type = want; } catch (e) {} }
}
// 最初の操作の中で呼ぶ: AudioContext を作る / 止まっていたら動かす / BGM を流し始める
function sndUnlock(){
  sndSession();   // 音を出す前に、マナーモードに従う種類にしておく
  if (!snd.ctx){
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { snd.ctx = new AC({ latencyHint: "interactive" }); } catch (e){ try { snd.ctx = new AC(); } catch (e2){ return false; } }
    sndBuild();
  }
  if (snd.ctx.state !== "running" && !snd.hidden){
    const p = snd.ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }
  sndMusicPlay();
  return true;
}
function sndBuild(){
  const c = snd.ctx, gain = v => { const g = c.createGain(); g.gain.value = v; return g; };
  snd.out = c.destination;
  snd.lim = c.createDynamicsCompressor();   // 効果音が重なったときに割れないように (BGM は通さない)
  for (const [k, v] of [["threshold", -9], ["knee", 6], ["ratio", 10], ["attack", 0.002], ["release", 0.12]]) if (snd.lim[k]) snd.lim[k].value = v;
  snd.lim.connect(snd.out);
  snd.fx = gain(0); snd.fx.connect(snd.lim);
  snd.sfx = gain(1);
  snd.env = c.createBiquadFilter(); snd.env.type = "lowpass"; snd.env.frequency.value = 20000; snd.env.Q.value = 0.5;
  snd.sfx.connect(snd.env); snd.env.connect(snd.fx);
  snd.ui = gain(1); snd.ui.connect(snd.fx);
  // 残響 (作った響き。地中ほど深く: game/sound.js が sendSfx を動かす)
  snd.verb = c.createConvolver(); snd.verb.buffer = sndImpulse(c, 1.6);
  snd.verbIn = gain(1); snd.verbIn.connect(snd.verb); snd.verb.connect(snd.fx);
  snd.sendSfx = gain(0.1); snd.env.connect(snd.sendSfx); snd.sendSfx.connect(snd.verbIn);
  snd.sendUi = gain(0.07); snd.ui.connect(snd.sendUi); snd.sendUi.connect(snd.verbIn);
  // 声
  for (const bus of ["sfx", "ui"]){
    for (let i = 0; i < SND_VOICES[bus]; i++){
      const g = gain(0), p = c.createStereoPanner ? c.createStereoPanner() : null;
      if (p){ g.connect(p); p.connect(snd[bus]); } else g.connect(snd[bus]);
      snd.pools[bus].push({ g, p, src: null, end: 0, pri: 0 });
    }
  }
  // BGM の通り道
  snd.musLP = c.createBiquadFilter(); snd.musLP.type = "lowpass"; snd.musLP.frequency.value = 20000; snd.musLP.Q.value = 0.6;
  snd.musFade = gain(0); snd.musDuck = gain(1); snd.mus = gain(0);
  snd.musLP.connect(snd.musFade); snd.musFade.connect(snd.musDuck); snd.musDuck.connect(snd.mus); snd.mus.connect(snd.out);
  sndVerb(!state.powerSave);
  sndVolumes();
}
// 残響の響き (1.6秒。12ms あけて初期反射、後ろほど暗くなる雑音)
function sndImpulse(c, sec){
  const sr = c.sampleRate, n = Math.round(sec * sr), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++){
    const d = b.getChannelData(ch), rnd = dspRng(4242 + ch), f = dspSvf();
    let sum = 0;
    for (let i = 0; i < n; i++){
      const t = i / sr;
      if ((i & 63) === 0) svfTune(f, (8000 * Math.exp(-t * 2.4) + 500) * SND_SR / sr, 0.6);
      svfStep(f, rnd() * 2 - 1);
      d[i] = t < 0.012 ? 0 : f.lp * Math.exp(-t * 6.9 / (sec * 0.8));
    }
    for (const [t, a] of [[0.017, 0.5], [0.023, -0.4], [0.031, 0.32], [0.043, -0.25], [0.057, 0.2]]){
      const i = Math.round((t + ch * 0.0023) * sr);
      if (i < n) d[i] += a;
    }
    for (let i = 0; i < n; i++) sum += d[i] * d[i];
    const k = 0.7 / Math.sqrt(sum || 1);
    for (let i = 0; i < n; i++) d[i] *= k;
  }
  return b;
}

/* ---------- 鳴らす ---------- */
/* 1回鳴らす。gain: 大きさの倍率 / rate: 速さ (= 音程) / pan: 左右 (-1〜1) / delay: 何秒後に。
   音を出せない間 (まだ触っていない・音量 0) は何もしない */
function sfx(name, gain, rate, pan, delay){
  const c = snd.ctx;
  if (!c || snd.hidden || state.mute || state.sfxVol <= 0) return;
  const d = SFX[name];
  if (!d) return;
  const now = c.currentTime, t = now + (delay || 0), pool = snd.pools[d.bus];
  // 空いている声 → 無ければ、優先度が低く早く終わる声を止める (自分より優先度の高い声は止めない)
  let ch = null, worst = null;
  for (let i = 0; i < pool.length; i++){
    const p = pool[i];
    if (p.end <= now){ ch = p; break; }
    if (!worst || p.pri < worst.pri || (p.pri === worst.pri && p.end < worst.end)) worst = p;
  }
  if (!ch){
    if (worst.pri > d.pri){ sndStats.drops++; return; }
    ch = worst;
  }
  if (ch.src){ ch.src.onended = null; try { ch.src.stop(); } catch (e){} ch.src.disconnect(); ch.src = null; }
  // コマ: 前と同じものを続けない
  let v = 0;
  if (d.vars > 1){
    const last = sndLastVar[name] ?? -1;
    v = Math.floor(Math.random() * (last < 0 ? d.vars : d.vars - 1));
    if (last >= 0 && v >= last) v++;
    sndLastVar[name] = v;
  }
  const buf = sndBuffer(name, v);
  let r = (rate || 1) * (1 + (Math.random() * 2 - 1) * d.jit);
  if (d.bus === "sfx") r *= snd.envRate;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = r;
  src.connect(ch.g);
  ch.g.gain.cancelScheduledValues(now);
  ch.g.gain.setValueAtTime(d.gain * (gain ?? 1), t);
  if (ch.p){ ch.p.pan.cancelScheduledValues(now); ch.p.pan.setValueAtTime(clamp(pan || 0, -1, 1), t); }
  src.onended = sndEnded;
  src.start(t);
  ch.src = src; ch.end = t + buf.duration / r; ch.pri = d.pri;
  sndStats.plays++;
  sndStats.byName[name] = (sndStats.byName[name] || 0) + 1;
}
function sndEnded(){ this.disconnect(); }
// いま鳴っている声の数 (開発者表示)
function sndVoices(){
  if (!snd.ctx) return 0;
  const now = snd.ctx.currentTime;
  let n = 0;
  for (const bus in snd.pools) for (const p of snd.pools[bus]) if (p.end > now) n++;
  return n;
}

/* ---------- 持続音 (ループ) ---------- */
// 鳴らし始める (大きさ 0 から。sndSet で上げる)。filter = true ならローパスを通す (L.f)
function sndLoop(name, filter){
  const c = snd.ctx, d = SFX[name];
  if (!c || !d) return null;
  const g = c.createGain(), L = { src: null, g, f: null };
  g.gain.value = 0;
  g.connect(snd[d.bus]);
  let head = g;
  if (filter){ L.f = c.createBiquadFilter(); L.f.type = "lowpass"; L.f.frequency.value = 600; L.f.Q.value = 0.7; L.f.connect(g); head = L.f; }
  const buf = sndBuffer(name, 0), src = c.createBufferSource();
  src.buffer = buf; src.loop = true; src.connect(head);
  src.start(c.currentTime, Math.random() * buf.duration);   // 頭をずらす (いつも同じところから始めない)
  L.src = src;
  return L;
}
function sndLoopStop(L, tc){
  if (!L) return;
  const c = snd.ctx, t = c.currentTime;
  L.g.gain.cancelScheduledValues(t);
  L.g.gain.setTargetAtTime(0, t, tc || 0.05);
  L.src.onended = () => { L.src.disconnect(); L.g.disconnect(); if (L.f) L.f.disconnect(); };
  try { L.src.stop(t + (tc || 0.05) * 8); } catch (e){}
}
// AudioParam を target へなめらかに。前と同じ値なら何もしない
function sndSet(p, v, tc){
  if (p._v !== undefined && Math.abs(p._v - v) <= Math.max(1e-4, Math.abs(v) * 0.004)) return;
  p._v = v;
  p.setTargetAtTime(v, snd.ctx.currentTime, tc);
}

/* ---------- 全体 ---------- */
function sndVolumes(){
  if (!snd.ctx) return;
  sndSet(snd.fx.gain, state.mute ? 0 : SND_MIX.sfxTrim * volCurve(state.sfxVol), 0.03);
}
// 効果音のバスを一時的に下げる (知らせの音を聞かせる)
function sndDuck(depth, hold){
  if (!snd.ctx) return;
  const t = snd.ctx.currentTime, g = snd.sfx.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(depth, t, 0.02);
  g.setTargetAtTime(1, t + hold, 0.3);
}
// 場所の響き: lp = 効果音のローパス / send = 残響の量 / rate = 音程 (海の中は少し低く)
function sndEnv(lp, send, rate){
  if (!snd.ctx) return;
  sndSet(snd.env.frequency, lp, 0.3);
  sndSet(snd.sendSfx.gain, send, 0.3);
  snd.envRate = rate;
}
// 残響のオン・オフ (省電力モードでは切る。畳み込みは重いので、つなぎを外す)
function sndVerb(on){
  if (!snd.ctx || snd.verbOn === on) return;
  snd.verbOn = on;
  if (on) snd.verbIn.connect(snd.verb); else snd.verbIn.disconnect();
}
// 裏に回ったら止める / 戻ったら続ける
function sndHide(h){
  snd.hidden = h;
  if (!snd.ctx) return;
  const p = h ? snd.ctx.suspend() : snd.ctx.resume();
  if (p && p.catch) p.catch(() => {});
  if (h){ if (bgm.el) bgm.el.pause(); }
  else sndMusicPlay();
}

/* ---------- BGM ---------- */
const bgm = {
  el: null, src: MUSIC_SRC, routed: false,
  gapT: 0,        // 1曲終わってから頭に戻るまでの間 (秒)
  evT: 0,         // 知らせの音のダッキングの残り (秒)
  fade: 0,        // <audio> だけで流すときのフェード (0〜1)
  duckV: 1, elVol: -1,
};
function sndMusicPlay(){
  if (!snd.ctx || typeof Audio === "undefined" || snd.hidden || bgm.gapT > 0) return;
  if (!bgm.el){
    const el = bgm.el = new Audio();
    el.preload = "auto";
    el.loop = false;   // 曲はフェードアウトで終わるので、少し間をおいてから頭に戻す (sndMusicTick)
    el.src = bgm.src;
    el.addEventListener("ended", () => { bgm.gapT = 2.2; });
    // http(s) なら Web Audio に通す (file:// では通すと無音になるので、<audio> の音量で鳴らす)
    if (typeof location !== "undefined" && /^https?:$/.test(location.protocol)){
      try { snd.ctx.createMediaElementSource(el).connect(snd.musLP); bgm.routed = true; } catch (e){ bgm.routed = false; }
    }
    sndMusicFadeIn();
  }
  if (!bgm.el.paused) return;
  const p = bgm.el.play();
  if (p && p.catch) p.catch(() => {});
}
function sndMusicFadeIn(){
  bgm.fade = 0;
  if (!bgm.routed) return;
  const g = snd.musFade.gain, t = snd.ctx.currentTime;
  g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + 2.5);
}
// 知らせの音の間、BGM を下げる
function sndMusicDuck(sec){ bgm.evT = Math.max(bgm.evT, sec); }
/* 毎フレーム: dig = 掘っている / menu = 設定・装備を開いている / water = 海の中 */
function sndMusicTick(dt, dig, menu, water){
  if (!bgm.el) return;
  if (bgm.gapT > 0){
    bgm.gapT -= dt;
    if (bgm.gapT <= 0){ bgm.gapT = 0; try { bgm.el.currentTime = 0; } catch (e){} sndMusicFadeIn(); sndMusicPlay(); }
  }
  if (bgm.evT > 0) bgm.evT = Math.max(0, bgm.evT - dt);
  const vol = state.mute ? 0 : SND_MIX.musicTrim * volCurve(state.musicVol);
  const duck = (dig ? SND_MIX.duckDig : 1) * (bgm.evT > 0 ? SND_MIX.duckEvent : 1) * (menu ? SND_MIX.duckMenu : 1);
  if (bgm.routed){
    sndSet(snd.mus.gain, vol, 0.05);
    if (duck !== bgm.duckV){ sndSet(snd.musDuck.gain, duck, duck < bgm.duckV ? 0.12 : 0.7); bgm.duckV = duck; }
    sndSet(snd.musLP.frequency, menu ? SND_MIX.menuLP : water ? SND_MIX.waterLP : 20000, 0.25);
  } else {
    // <audio> の音量だけ: フェードとダッキングをここでなめらかにする (こもらせることはできない)
    bgm.fade = Math.min(1, bgm.fade + dt / 2.5);
    bgm.duckV += (duck - bgm.duckV) * Math.min(1, dt * (duck < bgm.duckV ? 8 : 1.5));
    const v = clamp(vol * bgm.fade * bgm.duckV, 0, 1);
    if (Math.abs(v - bgm.elVol) > 0.003){ bgm.elVol = v; bgm.el.volume = v; }
  }
}
