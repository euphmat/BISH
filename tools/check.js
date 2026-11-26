#!/usr/bin/env node
"use strict";
/* =========================================================
   tools/check.js - BISH の点検 (変更したら必ず実行する)

     node tools/check.js          全部
     node tools/check.js --quick  遊びのシミュレーションを省く

   ブラウザを使わずに、Node の上で次を確かめる:
   1. 構文と読み込み順 (index.html の <script> が全部あり、構文エラーが無い)
   2. ファイルをまたいだトップレベルの名前の重複 (ブラウザではファイルごと読めなくなる)
   3. SVG アセット: 壊れた形・id の書き方 ($名前)・参照切れ・使ってはいけない要素・大きさの上限
   4. 抜け: 素材のアイコンとテクスチャ、装備の絵、コードで使っている SVG 名が全部あるか
   5. 起動: 仮の DOM で全部を読み込み、警告やエラーが出ないか
   6. 遊び: 宇宙基地から出撃して掘り、すり抜けないこと・素材が増えること・保存と読み込み
            装甲 (硬いブロックには 1 しか入らない)
            耐久 (掘る・時間・高速移動で減り、尽きたら掘れず高速移動もできない、入港するとゆっくり回復)
            レベルアップで耐久が増え、武器の威力は変わらないこと
            右パネルのタブ・制作と強化は宇宙基地でだけ (リーフブレード / クラウドボット / 船体)・ブレードとボットがブロックを壊すこと
            当てるたびに与ダメージの数字が出ること (値・とどめ・書き方)
   ダメージと HP はすべて 1 以上の整数 (小数は使わない) ことも確かめる
   7. 重さ: 1フレームの処理時間・描画命令の数・テクスチャを焼く時間が目安に収まるか
            与ダメージの数字を一度に数千出しても、描画命令と時間が目安に収まるか
   8. 音: 全部の効果音を焼いて、割れ・無音・NaN・ループのつなぎ目・焼く時間とメモリを確かめる。
          仮の Web Audio で鳴らし (掘る・壊す・装備・BGM)、効果音と BGM の大きさのバランスを LUFS で測る
   9. アセット図鑑が組み立てられるか
  10. バランス: 制作と強化に使う素材が星にある量に収まるか・星核にたどり着くまでの時間の見積もり
   ========================================================= */

const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const QUICK = process.argv.includes("--quick");

let fails = 0, warns = 0;
const ok = m => console.log("  \x1b[32m✔\x1b[0m " + m);
const ng = m => { fails++; console.log("  \x1b[31m✘ " + m + "\x1b[0m"); };
const warn = m => { warns++; console.log("  \x1b[33m! " + m + "\x1b[0m"); };
const head = m => console.log("\n\x1b[1m" + m + "\x1b[0m");
const check = (c, m) => c ? ok(m) : ng(m);

/* ---------- 予算 (重くならないための目安) ---------- */
const BUDGET = {
  assetBytes: 12 * 1024,     // SVG アセット1つの大きさ
  updateMs: 2,               // 移動と掘削 (Node で計測。ブラウザでもほぼ同じ)
  drawCallsDetail: 20000,    // 寄ったズームで1フレームに出す描画命令の数
  drawCallsFar: 1500,        // 引いたズーム (惑星を縮小画像で描く) の描画命令の数
  texBakeMs: 120,            // 素材1つのテクスチャ (シート) を焼く時間 (Node。ブラウザはもっと速い)
  planetGenMs: 600,          // 惑星の生成
  planetBlocks: [90000, 110000],
  soundBakeMs: 40,           // 効果音1つを焼く時間 (Node。空いている時間に焼くが、長いと1フレーム詰まる)
  soundMB: 32,               // 全部の効果音を焼いたときのメモリ
  soundMs: 0.3,              // 音の毎フレームの処理 (持続音・破壊の音のまとめ)
  soundNodesPerSec: 90,      // 掘っている間に1秒に作る Web Audio のノード (鳴らす音1つにつき1つ)
  dmgPopMs: 3,               // 与ダメージの数字を同時に出せるだけ出したときの描画の JS 時間 (Node)
  dmgPopCallsWorst: 6000,    // 同上で、全部ちがう数字のとき (札が足りず1字ずつ描く分が出る) の描画命令
  costShare: 0.6,            // 制作と強化に使う素材の合計 ÷ 星にある量 (星は増えないので、超えると先へ進めなくなる)
  coreHours: [12, 24],       // 星核にたどり着くまでの見積もり (むだなく動いたとき。実際は寄り道・探索で 1.5〜2 倍の 30 時間ほどを目指す)
};

/* ===== 1. 構文と読み込み順 ===== */
head("1. 構文と読み込み順");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const sources = {};
for (const s of scripts){
  const p = path.join(ROOT, s);
  if (!fs.existsSync(p)){ ng(`見つからない: ${s}`); continue; }
  sources[s] = fs.readFileSync(p, "utf8");
  try { new vm.Script(sources[s], { filename: s }); } catch (e){ ng(`構文エラー ${s}: ${e.message}`); }
}
check(Object.keys(sources).length === scripts.length, `${scripts.length} 個のスクリプト`);
const jsFiles = [];
(function walk(d){ for (const f of fs.readdirSync(d)){ const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith(".js")) jsFiles.push(path.relative(ROOT, p)); } })(path.join(ROOT, "js"));
const unused = jsFiles.filter(f => !scripts.includes(f));
check(!unused.length, unused.length ? `index.html から読まれていない JS: ${unused.join(", ")}` : "js/ の全ファイルが読み込まれている");
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
const dupIds = ids.filter((v, i) => ids.indexOf(v) !== i);
check(!dupIds.length, dupIds.length ? `index.html の id の重複: ${dupIds.join(", ")}` : `index.html の id ${ids.length} 個に重複なし`);

/* ===== 2. トップレベルの名前の重複 ===== */
head("2. ファイルをまたいだ名前の重複");
{
  const seen = {}; let dup = 0;
  for (const s of scripts){
    for (const m of (sources[s] || "").matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)){
      if (seen[m[1]]){ ng(`${m[1]} が ${seen[m[1]]} と ${s} の両方にある`); dup++; } else seen[m[1]] = s;
    }
  }
  if (!dup) ok(`トップレベルの名前 ${Object.keys(seen).length} 個に重複なし`);
}

/* ===== 起動 (仮の DOM) ===== */
const store = {};
/* 仮の Web Audio と <audio>。鳴らした数・作ったノード・AudioParam への書き込みを数え、NaN を見つける */
const audio = { now: 0, nodes: 0, sources: 0, params: 0, bad: [], els: 0, plays: 0, musicSrc: "", media: 0 };
class FakeParam {
  constructor(v){ this.value = v; }
  _w(v, k){ audio.params++; if (!Number.isFinite(v)) audio.bad.push(k); this.value = v; return this; }
  setValueAtTime(v){ return this._w(v, "setValueAtTime"); } setTargetAtTime(v){ return this._w(v, "setTargetAtTime"); }
  linearRampToValueAtTime(v){ return this._w(v, "linearRamp"); } exponentialRampToValueAtTime(v){ return this._w(v, "expRamp"); }
  cancelScheduledValues(){ return this; }
}
class FakeNode { constructor(){ audio.nodes++; } connect(n){ return n; } disconnect(){} }
class FakeAudioCtx {
  constructor(){ this.sampleRate = 48000; this.state = "running"; this.destination = new FakeNode(); }
  get currentTime(){ return audio.now; }
  createGain(){ const n = new FakeNode(); n.gain = new FakeParam(1); return n; }
  createStereoPanner(){ const n = new FakeNode(); n.pan = new FakeParam(0); return n; }
  createBiquadFilter(){ const n = new FakeNode(); n.frequency = new FakeParam(350); n.Q = new FakeParam(1); return n; }
  createDynamicsCompressor(){ const n = new FakeNode(); for (const k of ["threshold", "knee", "ratio", "attack", "release"]) n[k] = new FakeParam(0); return n; }
  createConvolver(){ return new FakeNode(); }
  createMediaElementSource(){ audio.media++; return new FakeNode(); }
  createBuffer(ch, len, sr){
    if (!(len > 0) || !(sr >= 8000 && sr <= 96000)) throw new Error(`createBuffer(${ch}, ${len}, ${sr})`);
    const d = Array.from({ length: ch }, () => new Float32Array(len));
    return { length: len, sampleRate: sr, numberOfChannels: ch, duration: len / sr, getChannelData: i => d[i], copyToChannel(src, i){ d[i].set(src); } };
  }
  createBufferSource(){
    const n = new FakeNode(); audio.sources++;
    n.playbackRate = new FakeParam(1);
    n.start = when => { if (n._on) throw new Error("start を2回"); if (!n.buffer) throw new Error("buffer なしで start"); if (!Number.isFinite(when)) audio.bad.push("start"); n._on = true; };
    n.stop = () => { if (!n._on) throw new Error("start 前に stop"); };
    return n;
  }
  resume(){ this.state = "running"; return Promise.resolve(); }
  suspend(){ this.state = "suspended"; return Promise.resolve(); }
}
class FakeAudio {
  constructor(){ audio.els++; this.paused = true; this.volume = 1; this.currentTime = 0; }
  set src(v){ audio.musicSrc = v; } get src(){ return audio.musicSrc; }
  addEventListener(){} setAttribute(){}
  play(){ this.paused = false; audio.plays++; return Promise.resolve(); }
  pause(){ this.paused = true; }
}
const consoleLog = [];
// ドラッグの試験用: 指の下にあるもの (document.elementFromPoint が返す)
let hitUnderPointer = null;
const fakeEl = (sel, data) => ({ closest: s => s === sel ? { dataset: data } : null });
function boot(){
  const listeners = {};
  const on = tgt => (ev, fn) => { (listeners[tgt + ":" + ev] ||= []).push(fn); };
  const fire = (tgt, ev, e) => (listeners[tgt + ":" + ev] || []).forEach(f => f(e));
  const calls = { n: 0, bad: [] };
  const ctx2d = new Proxy({}, {
    get(t, k){
      if (k in t) return t[k];
      if (k === "createImageData") return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return (...a) => { calls.n++; for (const v of a) if (typeof v === "number" && !isFinite(v)) calls.bad.push(String(k)); return { addColorStop(){} }; };
    },
    set(t, k, v){ t[k] = v; return true; },
  });
  const mkEl = id => {
    const cls = new Set();
    return { id, style: {}, checked: false, hidden: false, clientWidth: id === "minimap" ? 156 : 0, dataset: {},
      classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, f) => { (f === undefined ? !cls.has(c) : f) ? cls.add(c) : cls.delete(c); }, contains: c => cls.has(c) },
      addEventListener: on(id), setAttribute(){}, getContext: () => ctx2d, width: 0, height: 0, firstElementChild: { textContent: "" },
      querySelectorAll: () => [], querySelector: () => mkEl("_q"), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800 }),
      appendChild(){}, append(){}, insertBefore(){}, remove(){}, set innerHTML(v){ this._html = v; }, get innerHTML(){ return this._html; },
      set textContent(v){ this._text = v; }, get textContent(){ return this._text; } };
  };
  const els = Object.fromEntries(ids.map(i => [i, mkEl(i)]));
  let rafQ = [];
  const capture = level => (...a) => consoleLog.push([level, a.map(String).join(" ")]);
  const win = {
    addEventListener: on("window"), devicePixelRatio: 2, matchMedia: () => ({ matches: false, addEventListener(){} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    requestAnimationFrame: f => rafQ.push(f), setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){}, confirm: () => true,
    navigator: { maxTouchPoints: 0 }, location: { reload(){}, search: "", protocol: "http:" }, btoa, atob, performance,
    AudioContext: FakeAudioCtx, Audio: FakeAudio,
    Image: class { set src(v){ this._src = v; } },
    document: { getElementById: id => els[id] || null, createElement: () => mkEl("_new"), addEventListener: on("document"), hidden: false,
      body: mkEl("body"), getElementsByTagName: () => [], elementFromPoint: () => hitUnderPointer },
    console: { log: capture("log"), warn: capture("warn"), error: capture("error") },
  };
  win.window = win;
  const context = vm.createContext(win);
  const src = scripts.map(s => sources[s] || "").join("\n;\n");
  // Math を関数の中に持ち込む (vm のグローバル参照は遅く、ブラウザとかけ離れた時間になるため)
  vm.runInContext(`(function(){ const Math = globalThis.Math;\n${src}\n;globalThis.__G = {
    get player(){ return player; }, state, drill, get started(){ return started; }, get broken(){ return planetBroken; },
    PLANET_TOTAL, MATS, MAT_LIST, EQUIPS, SLOTS, SVG_ASSETS, svgBody, TEX_PIXEL, EQUIP_ART, texSheet, texStats, svgStats,
    blockAlive, w2g, g2w, BS, D, PLAYER_R, locationAt, drillStats, isPaused, setZoom: z => { zoom = z; }, updatePlayer, updateDrill, draw, perf,
    equipItem, unequipSlot, setEquipModal, get equipOpen(){ return equipOpen; },
    HP, MAXHP, ORIG, NCELL, cellAlive, weaponDmg, weaponDps, canCraft, updateBlade, updateBot, blade, bot,
    SFX, MAT_SFX, sfxBake, dspLoud, SND_LOUD, SND_SR, SND_MIX, MUSIC_SRC, snd, sndStats, bgm, gsnd, sfx, sndUnlock, sndPump, sndQueue, sndData,
    updateSound, volCurve, MUS_BPM,
    dmgPop, spawnDmgPop, drawDmgPops, popGlyphs, POP_G, POP_GLYPHS, fmt, damageBlock, EQUIP_KINDS,
    base, BASE_X, BASE_Y, DOCK_R, atBase, updateBase, shipMaxHp, HULL, HULL_BASE, HULL_PER_LV, hullLv, xpNeed, addXp,
    MAT_AR, MAT_ID, blockDmg, cutCircle, weaponLv, weaponMaxLv, upCost, canUpgrade, upgradeItem, hullUpgrade, SEA, GC,
    ENERGY_TIME, ENERGY_BOOST, REPAIR_SEC, energy };})()`,
    context, { filename: "bish-bundle.js" });
  let t = 0;
  const step = n => { for (let i = 0; i < n; i++){ t += 1000 / 60; audio.now = t / 1000; const q = rafQ; rafQ = []; q.forEach(f => f(t)); } };
  return { G: context.__G, fire, step, els, calls };
}

head("3. 起動");
let B;
const tBoot = performance.now();
try { B = boot(); ok(`仮の DOM で起動 (${(performance.now() - tBoot).toFixed(0)}ms、惑星の生成を含む)`); }
catch (e){ ng("起動に失敗: " + (e.stack || e).toString().split("\n").slice(0, 3).join(" / ")); process.exit(1); }
const G = B.G;
B.step(3);
const bootWarns = consoleLog.filter(([l]) => l !== "log");
check(!bootWarns.length, bootWarns.length ? `起動中の警告: ${bootWarns.map(w => w[1]).join(" | ")}` : "起動中の警告・エラーなし");
check(G.PLANET_TOTAL >= BUDGET.planetBlocks[0] && G.PLANET_TOTAL <= BUDGET.planetBlocks[1], `惑星のブロック数 ${G.PLANET_TOTAL.toLocaleString()} (目安 ${BUDGET.planetBlocks.join("〜")})`);
// ダメージと HP は 1 以上の整数 (BISH のきまり: 最小ダメージは 1、小数は使わない)
const hpNotInt = () => { let n = 0; for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i] && (!Number.isInteger(G.MAXHP[i]) || G.MAXHP[i] < 1 || !Number.isInteger(G.HP[i]) || G.HP[i] > G.MAXHP[i])) n++; return n; };
{
  const badMat = G.MAT_LIST.filter(m => !Number.isInteger(m.hp) || m.hp < 1).map(m => m.key);
  check(!badMat.length && !hpNotInt(), badMat.length ? `素材の hp が整数でない: ${badMat.join(", ")}` : "ブロックの HP はすべて 1 以上の整数");
  const bad = [];
  for (const [k, e] of Object.entries(G.EQUIPS)){
    if (!Array.isArray(e.dmg) || !e.dmg.length) { bad.push(`${k}: dmg は段ごとの配列`); continue; }
    if (!Array.isArray(e.up) || e.up.length !== e.dmg.length - 1) bad.push(`${k}: 強化の段 up は dmg より1つ少ない (${(e.up || []).length} / ${e.dmg.length - 1})`);
    if (!Number.isInteger(e.hz) || e.hz < 1 || !Number.isInteger(e.enHits) || e.enHits < 1) bad.push(`${k}: hz と enHits は 1 以上の整数`);
    e.dmg.forEach((d, i) => {
      if (!Number.isInteger(d) || d < 1) bad.push(`${k} Lv${i + 1}: 威力 ${d}`);
      if (i && d <= e.dmg[i - 1]) bad.push(`${k} Lv${i + 1}: 強化しても威力が上がらない (${e.dmg[i - 1]} → ${d})`);
      for (const m of G.MAT_LIST){ const x = G.blockDmg(d, m.id); if (!Number.isInteger(x) || x < 1) bad.push(`${k} Lv${i + 1} → ${m.key}: ${x}`); }
    });
  }
  check(!bad.length, bad.length ? `威力が整数でない・段がおかしい: ${bad.slice(0, 3).join(" | ")}` : `武器 ${Object.keys(G.EQUIPS).length} 種の威力は全部の段で 1 以上の整数・強化するほど上がる・装甲を引いても 1 以上`);
  const badAr = G.MAT_LIST.filter(m => !Number.isInteger(m.ar) || m.ar < 0).map(m => m.key);
  check(!badAr.length, badAr.length ? `素材の装甲 ar が 0 以上の整数でない: ${badAr.join(", ")}` : "素材の装甲はすべて 0 以上の整数");
  const lv0 = G.state.lv, badHp = [];
  for (let lv = 1; lv <= 150; lv++) for (let h = 1; h <= G.HULL.length; h++){ const v = G.shipMaxHp(lv, h); if (!Number.isInteger(v) || v < 1) badHp.push(`Lv${lv} 船体${h}: ${v}`); }
  G.state.lv = lv0;
  check(!badHp.length && Number.isInteger(G.state.hp), badHp.length ? `耐久の上限が整数でない: ${badHp.slice(0, 3).join(" | ")}` : `耐久の上限は自機 Lv 1〜150 ・船体 ${G.HULL.length} 段で整数`);
}

/* ===== 4. SVG アセット ===== */
head("4. SVG アセット");
// 最低限の XML 整形チェック (タグの対応と属性の引用符)
function xmlProblem(s){
  const stack = [];
  const re = /<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>|<[^>]*>/g;
  let m;
  while ((m = re.exec(s))){
    if (m[0].startsWith("<!--")) continue;
    if (!m[2]) return `読めないタグ: ${m[0].slice(0, 60)}`;
    const names = [...(m[3] || "").matchAll(/([\w:-]+)\s*=/g)].map(a => a[1]);
    const dupAttr = names.find((a, i) => names.indexOf(a) !== i);
    if (dupAttr) return `<${m[2]}> に ${dupAttr}= が2回ある (キャンバスに焼けなくなる)`;
    if (m[1]){ const top = stack.pop(); if (top !== m[2]) return `閉じタグの対応が違う: </${m[2]}> (開いていたのは <${top}>)`; }
    else if (!m[4]) stack.push(m[2]);
  }
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(s)) return "& はそのまま書けない (&amp; と書く)";
  return stack.length ? `閉じていないタグ: <${stack.join("> <")}>` : null;
}
const FORBIDDEN = [[/<text[\s>]/, "<text> (キャンバスに焼くとフォントが無い)"], [/<image[\s>]/, "<image>"], [/<script/, "<script>"], [/\son\w+\s*=/, "on〜 属性"], [/(?:href|url\()\s*=?\s*"?https?:/, "外部 URL"], [/<foreignObject/, "<foreignObject>"]];
let assetN = 0, assetBytes = 0;
for (const name of Object.keys(G.SVG_ASSETS)){
  const a = G.SVG_ASSETS[name];
  assetN++;
  const bad = msg => ng(`${name}: ${msg}`);
  if (!/^[a-z]+\/[A-Za-z0-9_]+$/.test(name)) bad("名前は 種類/キー の形にする");
  if (!Array.isArray(a.vb) || a.vb.length !== 4 || !a.vb.every(Number.isFinite) || a.vb[2] <= 0 || a.vb[3] <= 0){ bad("viewBox が不正"); continue; }
  const variants = typeof a.body === "function" ? [{}, { anim: true }, { off: 1 }] : [{}];
  for (const args of variants){
    let raw;
    try { raw = typeof a.body === "function" ? a.body(args) : a.body; } catch (e){ bad("本文を作れない: " + e.message); continue; }
    if (typeof raw !== "string" || !raw.trim()){ bad("本文が空"); continue; }
    assetBytes += raw.length;
    if (raw.length > BUDGET.assetBytes) bad(`大きすぎる ${(raw.length / 1024).toFixed(1)}KB (上限 ${BUDGET.assetBytes / 1024}KB)`);
    const px = xmlProblem(raw); if (px) bad(px);
    for (const [re, what] of FORBIDDEN) if (re.test(raw)) bad(`使えない要素: ${what}`);
    const defined = new Set([...raw.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]));
    for (const id of defined) if (!id.startsWith("$")) bad(`id="${id}" は $${id} と書く (自動で一意になる)`);
    for (const m of raw.matchAll(/(?:url\(#|href="#)([^)"]+)/g)){
      if (!m[1].startsWith("$")) bad(`#${m[1]} の参照は $ を付ける`);
      else if (!defined.has(m[1])) bad(`#${m[1]} を参照しているが定義が無い`);
    }
  }
}
if (!fails) ok(`${assetN} 個のアセット (合計 ${(assetBytes / 1024).toFixed(0)}KB) に問題なし`);

/* ===== 5. 抜け ===== */
head("5. 抜け (素材・装備・コードで使っている名前)");
{
  const missing = [];
  for (const m of G.MAT_LIST){
    if (!G.SVG_ASSETS["mat/" + m.key]) missing.push(`素材「${m.name}」のアイコン mat/${m.key} (js/svg/materials.js)`);
    if (!G.TEX_PIXEL[m.key]) missing.push(`素材「${m.name}」のテクスチャ TEX_PIXEL.${m.key} (js/render/block-tex.js)`);
    if (!/^#[0-9a-f]{6}$/i.test(m.color)) missing.push(`素材「${m.name}」の色 ${m.color}`);
  }
  for (const [k, e] of Object.entries(G.EQUIPS)){
    if (!G.SVG_ASSETS[e.art]) missing.push(`装備「${e.name}」の絵 ${e.art} (js/svg/equip.js)`);
    if (!G.EQUIP_ART[k]) missing.push(`装備「${e.name}」のキャンバスの描き方 EQUIP_ART.${k} (js/render/art.js)`);
    if (!G.SLOTS[e.slot]) missing.push(`装備「${e.name}」のスロット ${e.slot}`);
    if (e.icon && !G.SVG_ASSETS[e.icon]) missing.push(`装備「${e.name}」のアイコン ${e.icon} (js/svg/equip.js)`);
    for (const m in e.cost || {}) if (!G.MAT_LIST.some(x => x.key === m)) missing.push(`装備「${e.name}」の制作に使う素材 ${m}`);
    (e.up || []).forEach((c, i) => { for (const m in c) if (!G.MAT_LIST.some(x => x.key === m) || !(c[m] > 0)) missing.push(`装備「${e.name}」の強化 Lv${i + 2} に使う素材 ${m}`); });
  }
  // コードの中で文字列で指定している SVG の名前
  const used = new Set();
  for (const s of scripts){
    // 文字列そのままで指定しているものだけ ("ui/" + key のように組み立てる名前は、実行時の警告で見つかる)
    for (const m of (sources[s] || "").matchAll(/svg(?:Use|Inline|Bake|Body)\(\s*"([^"]+)"\s*[,)]/g)) used.add(m[1]);
    for (const m of (sources[s] || "").matchAll(/uiIcon\(\s*"([^"]+)"\s*[,)]/g)) used.add("ui/" + m[1]);
    for (const m of (sources[s] || "").matchAll(/matIcon\(\s*"([^"]+)"\s*[,)]/g)) used.add("mat/" + m[1]);
  }
  for (const n of used) if (!G.SVG_ASSETS[n]) missing.push(`コードで使っている SVG ${n}`);
  // 音: 素材の音色と、コードで鳴らしている音の名前 (sfx("…") / sfxAt("…") / sndWarm("…") と、"種類/キー" の形の文字列)
  for (const m of G.MAT_LIST) if (!G.MAT_SFX[m.key]) missing.push(`素材「${m.name}」の音 MAT_SFX.${m.key} (js/sound/mat-sfx.js)`);
  const usedSnd = new Set();
  for (const s of scripts){
    if (s.startsWith("js/svg/") || s.startsWith("js/sound/synth")) continue;
    for (const line of (sources[s] || "").split("\n")){
      if (!/\b(?:sfx|sfxAt|sndWarm|sndLoop|eqmCommit)\(|SND_ATTACH\s*=/.test(line)) continue;
      for (const m of line.matchAll(/\b(?:sfx|sfxAt|sndWarm|sndLoop)\(\s*"([^"]+)"/g)) usedSnd.add(m[1]);
      for (const m of line.matchAll(/"((?:ui|eq|boost|blade|bot|loop)\/[a-z_]+)"/g)) usedSnd.add(m[1]);
    }
  }
  for (const n of usedSnd) if (!G.SFX[n]) missing.push(`コードで鳴らしている音 ${n} (js/sound/sfx.js)`);
  G.HULL.forEach((h, i) => { for (const m in h.cost || {}) if (!G.MAT_LIST.some(x => x.key === m) || !(h.cost[m] > 0)) missing.push(`船体の強化 Lv${i + 1} に使う素材 ${m}`); });
  for (const k of Object.keys(G.SLOTS)) if (!G.SFX["eq/" + k]) missing.push(`スロット「${G.SLOTS[k].name}」に付けた音 eq/${k} (js/sound/sfx.js)`);
  if (missing.length) missing.forEach(m => ng("無い: " + m));
  else ok(`素材 ${G.MAT_LIST.length} 種・装備 ${Object.keys(G.EQUIPS).length} 種・コード中の SVG 名 ${used.size} 個・音の名前 ${usedSnd.size} 個がそろっている`);
}

/* ===== 6. 遊び ===== */
const overlap = () => {
  const p = G.player; let m = 0;
  for (let gy = G.w2g(p.y) - 2; gy <= G.w2g(p.y) + 2; gy++) for (let gx = G.w2g(p.x) - 2; gx <= G.w2g(p.x) + 2; gx++){
    if (!G.blockAlive(gx, gy)) continue;
    const bx = G.g2w(gx), by = G.g2w(gy);
    const cx = Math.max(bx, Math.min(p.x, bx + G.BS)), cy = Math.max(by, Math.min(p.y, by + G.BS));
    m = Math.max(m, G.PLAYER_R - Math.hypot(p.x - cx, p.y - cy));
  }
  return m;
};
const key = (k, down) => B.fire("window", down ? "keydown" : "keyup", { key: k, code: k === " " ? "Space" : "Key" + k.toUpperCase(), target: {}, preventDefault(){} });
if (!QUICK){
  head("6. 遊び");
  B.fire("startBtn", "click", {});
  check(!G.isPaused(), "出撃できる");
  B.step(1);
  check(G.atBase() && Math.hypot(G.player.x - G.BASE_X, G.player.y - G.BASE_Y) < 1 && G.state.hp === G.shipMaxHp(), `新しいゲームは宇宙基地の発着台から、耐久 ${G.state.hp} の満タンで始まる`);
  key("s", true);
  let ov = 0, firstDrill = -1;
  for (let f = 0; f < 60 * 20; f++){ B.step(1); ov = Math.max(ov, overlap()); if (firstDrill < 0 && G.drill.on) firstDrill = f; }
  key("s", false);
  check(firstDrill >= 0, `惑星に着いて掘り始める (${firstDrill} フレーム目)`);
  check(ov < 0.5, `ブロックをすり抜けない (めり込み最大 ${ov.toFixed(3)})`);
  const got = Object.values(G.state.mats).reduce((a, b) => a + b, 0);
  check(G.broken > 10 && got === G.broken, `掘ったブロック ${G.broken} 個 = 手に入れた素材 ${got} 個`);
  check(!G.atBase() && G.state.hp < G.shipMaxHp() && Number.isInteger(G.state.hp), `掘ると耐久が減る (${G.state.hp} / ${G.shipMaxHp()})`);
  key("w", true); key(" ", true); B.step(60 * 3); key("w", false); key(" ", false);
  check(G.locationAt(G.player.x, G.player.y).depth < 0, "掘った穴を通って宇宙へ戻れる");
  // 装甲: スターター・ドリル (威力 6) で石 (装甲 8) を削ると 1 ずつしか入らない
  {
    const stone = G.MAT_ID.stone, e = G.EQUIPS.drill_starter;
    let i = -1;
    for (let k = 0; k < G.NCELL && i < 0; k++) if (G.cellAlive(k) && G.ORIG[k] === stone && G.HP[k] > 10) i = k;
    const cx = G.g2w(i % G.D) + G.BS / 2, cy = G.g2w((i / G.D) | 0) + G.BS / 2, hp0 = G.HP[i];
    G.cutCircle(cx, cy, 2, 3, G.weaponDmg(e), 80000, {}, cx, cy, e);
    check(G.HP[i] === hp0 - 3 && G.blockDmg(15, stone) === 15 - G.MAT_AR[stone], `装甲: 威力 6 のドリルで石 (装甲 ${G.MAT_AR[stone]}) には 1 ずつ・威力 15 なら ${15 - G.MAT_AR[stone]} ずつ`);
  }
  // 耐久が尽きると掘れない → 宇宙基地に入港すると満タン
  {
    const p = G.player;
    let y = -6000; while (G.locationAt(0, y).depth < -0.6) y += 2;
    p.x = 0; p.y = y; p.angle = Math.PI / 2; G.state.hp = 0;
    const b0 = G.broken;
    key("s", true); B.step(60 * 2); key("s", false);
    check(G.broken === b0 && !G.drill.on && G.state.hp === 0, "耐久が尽きると、押し当ててもブロックを掘れない");
    p.x = G.BASE_X + 1500; p.y = G.BASE_Y;
    const x0 = p.x;
    key("a", true); key(" ", true); B.step(30); key("a", false); key(" ", false);
    check(!G.player.boosting && x0 - p.x < 200, `耐久が尽きると高速移動もできない (0.5秒で ${(x0 - p.x).toFixed(0)} 進む = ふつうの速さ)`);
    // 時間と高速移動でも減る (宇宙基地の外)
    G.state.hp = 80; G.energy.debt = 0; B.step(60 * 10);
    const idle = 80 - G.state.hp;
    G.state.hp = 80; G.energy.debt = 0;
    key("d", true); key(" ", true); B.step(60); key("d", false); key(" ", false);   // 基地から離れる向きへ
    const boost = 80 - G.state.hp;
    check(Math.abs(idle - 10 * G.ENERGY_TIME) <= 1 && Math.abs(boost - (G.ENERGY_TIME + G.ENERGY_BOOST)) <= 1,
      `宇宙基地の外では何もしなくても耐久が減り (10秒で ${idle})、高速移動の間はもっと減る (1秒で ${boost})`);
    // 入港するとゆっくり回復する
    G.state.hp = 0;
    p.x = G.BASE_X; p.y = G.BASE_Y + 20; B.step(60);
    const after1 = G.state.hp, max = G.shipMaxHp();
    check(G.atBase() && after1 > 0 && after1 < max * 0.2, `宇宙基地に入港すると、耐久がゆっくり回復する (1秒で ${after1} / ${max})`);
    B.step(60 * G.REPAIR_SEC);
    check(G.state.hp === max && !G.base.charging, `${G.REPAIR_SEC} 秒ほどで満タンになる (修復完了)`);
  }
  // レベルアップ: 耐久の上限が増え、武器の威力は変わらない
  {
    const e = G.EQUIPS.drill_starter, d0 = G.weaponDmg(e), m0 = G.shipMaxHp(), lv0 = G.state.lv;
    G.addXp(G.xpNeed(G.state.lv), 90000);
    check(G.state.lv === lv0 + 1 && G.weaponDmg(e) === d0 && G.shipMaxHp() === m0 + G.HULL_PER_LV, `レベルアップで耐久の上限が ${G.HULL_PER_LV} 増え、ドリルの威力 ${d0} は変わらない`);
  }
  check((B.els.shipCard._html || "").includes("<svg"), "右パネルの機体カードに機体の絵が出る");

  // 装備モーダル
  key("e", true); key("e", false);
  check(G.equipOpen && G.isPaused(), "E キーで装備モーダルが開き、ゲームが止まる");
  check((B.els.eqmShip._html || "").includes("<svg") && (B.els.eqmSockets._html || "").includes('data-slot="nose"'), "モーダルに機体と機首の受け口が出る");
  // ドラッグで外す: 付いているドリルを掴んで、機体の外で離す
  const ptr = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 1, clientX: x, clientY: 0, preventDefault(){} }, extra));
  hitUnderPointer = null;
  ptr("pointerdown", 0, { target: fakeEl(".socket.filled", { slot: "nose" }) });
  ptr("pointermove", 40); ptr("pointerup", 40);
  check(G.state.equip.nose === "" && !G.drillStats(), "ドラッグで機体の外へ出すとドリルが外れる");
  check((B.els.eqmInv._html || "").includes('data-key="drill_starter"'), "外したドリルは予備に入る");
  B.step(2);   // ドリル無しで描いても壊れない
  // ドラッグで付ける: 予備のドリルを掴んで、機首の受け口で離す
  ptr("pointerdown", 0, { target: fakeEl(".inv-item", { key: "drill_starter" }) });
  hitUnderPointer = fakeEl(".socket", { slot: "nose" });
  ptr("pointermove", 40);
  check((B.els.eqmStat._html || "").includes("掘る力"), "受け口の上では、付けたときの掘る力が見える");
  ptr("pointerup", 40);
  hitUnderPointer = null;
  check(G.state.equip.nose === "drill_starter" && !!G.drillStats(), "ドラッグで機首の受け口に落とすと付く");
  // タップで付ける
  G.unequipSlot("nose");
  ptr("pointerdown", 0, { target: fakeEl(".inv-item", { key: "drill_starter" }) }); ptr("pointerup", 0);
  check(G.state.equip.nose === "drill_starter", "予備の装備はタップでも付く");
  // 空きのスロットはセーブしても空きのまま (既定の装備が勝手に戻らない)
  G.unequipSlot("nose");
  B.fire("window", "pagehide", {});
  { const B3 = boot(); B3.step(1); check(B3.G.state.equip.nose === "" && !B3.G.drillStats(), "外した状態で保存して読み込んでも、外れたまま"); }
  G.equipItem("drill_starter");
  B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
  check(!G.equipOpen && !G.isPaused(), "Esc で閉じてゲームに戻る");
  // 保存 → 読み込み
  B.fire("window", "pagehide", {});
  const before = G.broken, lv = G.state.lv;
  const B2 = boot(); B2.step(2);
  check(B2.G.broken === before && B2.G.state.lv === lv, `保存して読み込むと元どおり (壊した ${before}・Lv ${lv})`);
  check(hpNotInt() === 0, "掘ったあとも、ブロックの HP は整数のまま");
  { const tb = B.els.tabBody._html || "", sc = B.els.shipCard._html || "";
    check(/威力 <b>[\d,]+<\/b>/.test(tb) && !/威力 <b>[\d,]*\./.test(tb) && /掘る力 <b>[\d,]+<\/b>/.test(sc), "威力の表示に小数が無い"); }

  // 右パネルのタブ
  const tabs = B.els.panelTabs._html || "";
  check(["メインウェポン", "サブウェポン", "ボット", "船体", "素材"].every(t => tabs.includes(`>${t}`)) && (tabs.match(/data-tab=/g) || []).length === 5, "右パネルに 5 つのタブ (メインウェポン | サブウェポン | ボット | 船体 | 素材)");
  const tab = k => B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: k }) });
  const craft = k => B.fire("tabBody", "click", { target: fakeEl("[data-craft]", { craft: k }) });
  const upgrade = k => B.fire("tabBody", "click", { target: fakeEl("[data-up]", { up: k }) });
  // 宇宙基地に入る / 出る (右パネルは 0.2 秒ごとに組み直すので、それより長く進める)
  const goBase = () => { G.player.x = G.BASE_X; G.player.y = G.BASE_Y; B.step(15); };
  const leaveBase = () => { G.player.x = G.BASE_X + 400; G.player.y = G.BASE_Y; B.step(15); };
  tab("mats");
  check(G.state.tab === "mats" && (B.els.tabBody._html || "").includes("mat-card"), "素材のタブに素材が並ぶ");
  tab("main");
  check((B.els.tabBody._html || "").includes("スターター・ドリル") && (B.els.tabBody._html || "").includes("装備中"), "メインウェポンのタブにスターター・ドリル (装備中)");
  // サブウェポン: 葉 500 枚でリーフブレードを作る
  G.state.mats.leaves = 499;
  tab("sub");
  check((B.els.tabBody._html || "").includes("リーフブレード") && /data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || ""), "サブウェポンのタブ: 葉が足りないとリーフブレードは作れない");
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === 499, "葉 499 枚では制作できない");
  G.state.mats.leaves = 520;
  leaveBase();   // 数回/秒の更新で「作れる」に変わる
  check(/data-tab="sub">サブウェポン<i class="pt-dot">/.test(B.els.panelTabs._html || "") && /data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || "") && (B.els.tabBody._html || "").includes("制作と強化は宇宙基地で"), "葉が 500 枚たまるとタブに印が付く。でも宇宙基地の外では制作できない");
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === 520, "宇宙基地の外では、素材がそろっていても制作されない");
  goBase();
  check(G.atBase() && !/data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || "") && (B.els.tabBody._html || "").includes("宇宙基地に入港中"), "宇宙基地に入港すると制作できる");
  craft("blade_leaf");
  check(G.state.owned.blade_leaf && G.state.equip.wing === "blade_leaf" && G.state.mats.leaves === 20, "リーフブレードを制作すると葉を 500 枚使い、サブウェポン (両翼) に付く");
  // 強化: 作った武器はその素材 (葉) で強くなる。宇宙基地でだけ
  {
    const e = G.EQUIPS.blade_leaf, need = e.up[0].leaves;
    G.state.mats.leaves = need; B.step(15);
    check((B.els.tabBody._html || "").includes('data-up="blade_leaf"') && !/data-up="blade_leaf" disabled/.test(B.els.tabBody._html || ""), `リーフブレードのカードに「強化」(葉 ${need} 枚)`);
    leaveBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 1 && G.state.mats.leaves === need, "宇宙基地の外では強化できない");
    goBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 2 && G.weaponDmg(e) === e.dmg[1] && G.state.mats.leaves === 0, `入港して強化すると葉を ${need} 枚使い、Lv2・威力 ${e.dmg[0]} → ${e.dmg[1]}`);
  }
  // 船体の強化: 耐久の上限が増える
  {
    tab("hull");
    const h = G.HULL[1], m0 = G.shipMaxHp();
    for (const m in h.cost) G.state.mats[m] = h.cost[m];
    B.step(15);
    check(/data-tab="hull">船体<i class="pt-dot">/.test(B.els.panelTabs._html || "") && (B.els.tabBody._html || "").includes("耐久"), "船体のタブ: 素材がそろうと印が付き、耐久が見える");
    const hp0 = G.state.hp;
    B.fire("tabBody", "click", { target: fakeEl("[data-hull]", { hull: "1" }) });
    check(G.hullLv() === 2 && G.shipMaxHp() === m0 + h.hp && G.state.hp === hp0 && Object.keys(h.cost).every(m => G.state.mats[m] === 0), `船体を強化すると耐久の上限が ${m0} → ${G.shipMaxHp()} (増えた分は基地でゆっくり回復)`);
    tab("sub");
  }
  // ブレード: 刃の当たりの円にあるブロックを、刃だけで壊せる
  {
    const e = G.EQUIPS.blade_leaf, p = G.player;
    let i = -1;
    for (let k = 0; k < G.NCELL && i < 0; k++) if (G.cellAlive(k) && G.MAXHP[k] <= 40) i = k;
    const cx = G.g2w(i % G.D) + G.BS / 2, cy = G.g2w((i / G.D) | 0) + G.BS / 2;
    p.angle = 0; p.x = cx - e.at[0]; p.y = cy + e.at[1];   // 上の翼の刃 (機体の -y 側) がブロックの中心に来る
    let on = false, f = 0;
    for (; f < 60 * 10 && G.cellAlive(i); f++){ G.updateBlade(1 / 60, 50000 + f * 16.7); on = on || G.blade.on; }
    check(on && !G.cellAlive(i), `リーフブレードが翼の先のブロックを切って壊す (${(f / 60).toFixed(1)}秒)`);
  }
  // 与ダメージの数字: 当てるたびに1つ出る・値は与えたダメージ・とどめは大きく・色は武器の種類ごと
  {
    const P = G.dmgPop, last = () => (P.head - 1) & (P.x.length - 1);
    check(P.total > 0, `掘っている間、当てるたびに与ダメージの数字が出る (ここまでで ${P.total.toLocaleString()} 個)`);
    let i = -1;
    for (let k = 0; k < G.NCELL && i < 0; k++) if (G.cellAlive(k) && G.HP[k] >= 3) i = k;
    const t0 = P.total, hp = G.HP[i];
    G.damageBlock(i, 1, 70000, G.EQUIPS.drill_starter);
    const a = last(), ok1 = P.total === t0 + 1 && P.v[a] === 1 && !P.big[a] && P.key[a] % 8 === Object.keys(G.EQUIP_KINDS).indexOf("drill");
    G.damageBlock(i, hp - 1, 70000, G.EQUIPS.bot_cloud);
    const b = last(), ok2 = P.total === t0 + 2 && P.v[b] === hp - 1 && P.big[b] === 1 && !G.cellAlive(i) && P.key[b] % 8 === Object.keys(G.EQUIP_KINDS).indexOf("bot");
    check(ok1 && ok2, "数字は与えたダメージの値・武器の種類の色で出て、とどめの一撃は大きく出る");
    check(Object.values(G.EQUIP_KINDS).every(k => Array.isArray(k.pop) && k.pop.length === 3) && Object.keys(G.EQUIP_KINDS).length <= 8, "武器の種類ごとに数字の色 (EQUIP_KINDS の pop) がある (8 種類まで)");
    const bad = [];
    for (const v of [1, 7, 10, 99, 100, 999, 1000, 4096, 9999, 10000, 12345, 99999, 100000, 654321, 999999, 1234567, 1e9, 2.5e12, 3.3e15, 7.7e18, 4.2e20]){
      const n = G.popGlyphs(v), s = Array.from(G.POP_G.subarray(0, n), g => G.POP_GLYPHS[g]).join("");
      if (s !== G.fmt(v).replace(/,/g, "")) bad.push(`${v}: ${s} (fmt ${G.fmt(v)})`);
    }
    check(!bad.length, bad.length ? `数字の書き方が fmt とちがう: ${bad.slice(0, 4).join(" | ")}` : "数字の書き方は fmt と同じ (1万以上は 12.3K など。カンマなし)");
  }
  // ボット: 雲 100 個でクラウドボットを作る → 自機が止まっていても、まわりのブロックを壊す
  goBase();
  G.state.mats.cloud = 100;
  tab("bot");
  craft("bot_cloud");
  check(G.state.owned.bot_cloud && G.state.equip.bot === "bot_cloud" && G.state.mats.cloud === 0, "クラウドボットを制作すると雲を 100 個使い、ボットに付く");
  {
    const p = G.player;
    let y = -6000; while (G.locationAt(0, y).depth < -0.8) y += 2;
    p.x = 0; p.y = y; p.angle = -Math.PI / 2;
    G.unequipSlot("nose"); G.unequipSlot("wing");   // ボットだけで壊せるか
    const b0 = G.broken, m0 = Object.values(G.state.mats).reduce((a, c) => a + c, 0);
    let far = 0;
    for (let f = 0; f < 60 * 8; f++){ B.step(1); far = Math.max(far, Math.hypot(G.bot.x - p.x, G.bot.y - p.y)); }
    const got = Object.values(G.state.mats).reduce((a, c) => a + c, 0) - m0, n = G.broken - b0;
    check(G.bot.active && n > 3 && got === n, `クラウドボットが自機のまわりのブロックを壊す (8秒で ${n} 個・素材 ${got} 個)`);
    check(G.bot.target < 0 || G.MAT_AR[G.ORIG[G.bot.target]] < G.weaponDmg(G.EQUIPS.bot_cloud), "ボットは威力が装甲に届かない硬いブロックを狙わない");
    check(far < G.EQUIPS.bot_cloud.range * 1.6, `ボットは自機から離れすぎない (最大 ${far.toFixed(0)})`);
    G.equipItem("drill_starter"); G.equipItem("blade_leaf");
  }
  check(hpNotInt() === 0, "ブレードとボットのあとも、ブロックの HP は整数のまま");
  // 装備モーダル: 3つの受け口
  key("e", true); key("e", false);
  check(["nose", "wing", "bot"].every(s => (B.els.eqmSockets._html || "").includes(`data-slot="${s}"`)), "装備モーダルにメインウェポン・サブウェポン・ボットの受け口が出る");
  B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
  // 作った装備は保存して読み込んでも残る
  B.fire("window", "pagehide", {});
  { const B4 = boot(); B4.step(1); const s4 = B4.G.state; check(s4.owned.blade_leaf && s4.owned.bot_cloud && s4.equip.wing === "blade_leaf" && s4.equip.bot === "bot_cloud" && s4.tab === "bot" && s4.wlv.blade_leaf === 2 && s4.hullLv === 2, "作った装備・強化の段・船体・タブは、保存して読み込んでも残る"); }
}

/* ===== 7. 重さ ===== */
head("7. 重さ (いちばん描くものが多い「地中」で計る)");
{
  // 自機を地表から少し潜った所 (花の草原の下) へ置く: 画面がブロックで埋まる
  const p = G.player, depthAt = 18;
  { let y = -6000; while (G.locationAt(0, y).depth < depthAt) y += 12; p.x = 0; p.y = y; }
  check(G.locationAt(p.x, p.y).depth >= depthAt, `計測地点: 地下 ${Math.floor(G.locationAt(p.x, p.y).depth)}m`);
  // 移動と掘削の処理時間 (全部の武器を付けて、下に押し当てて掘り続ける)
  for (const k in G.EQUIPS){ G.state.owned[k] = true; G.equipItem(k); }
  G.state.hp = 1e6;   // 計測中に耐久が尽きないように
  key("s", true);
  const N = 600, t0 = performance.now(); let drilling = 0, cutting = 0;
  for (let i = 0; i < N; i++){
    const now = 90000 + i * 16.7;
    G.updatePlayer(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateBot(1 / 60, now);
    if (G.drill.on) drilling++;
    if (G.blade.on) cutting++;
  }
  key("s", false);
  const upd = (performance.now() - t0) / N;
  check(drilling > N * 0.5, `計測中に掘っていた (ドリル ${drilling}/${N}・ブレード ${cutting}/${N} フレーム)`);
  check(upd < BUDGET.updateMs, `移動と掘削 (ドリル・ブレード・ボット) ${upd.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)`);
  // 描画命令の数と、描画の JS 側の時間 (キャンバスそのものの時間は含まない)
  for (const z of [2.4, 1.1, 0.5, 0.2]){
    G.setZoom(z);
    G.draw(1000);   // 1回目はテクスチャを焼くので数えない
    const c0 = B.calls.n, t1 = performance.now(); G.draw(1016); const ms = performance.now() - t1, n = B.calls.n - c0;
    const lim = z * G.BS >= 10 ? BUDGET.drawCallsDetail : BUDGET.drawCallsFar;
    check(n < lim, `ズーム x${z}: 描画命令 ${n.toLocaleString()} 回 (目安 ${lim.toLocaleString()})・JS ${ms.toFixed(2)}ms・ブロック ${G.perf.blocks.toLocaleString()}・角丸 ${G.perf.clips}・光 ${G.perf.glows}`);
  }
  // 与ダメージの数字を一度に 5,000 個出す (画面いっぱいに散らす)。同時に描くのは POP_CAP 個まで
  {
    G.setZoom(1.1);
    const P = G.dmgPop, cap = P.x.length, kinds = Object.keys(G.EQUIP_KINDS), cx = G.w2g(p.x), cy = G.w2g(p.y);
    // step: 数字の間隔 (1万未満なら、ちがう値はちがう字の並びになる)
    const burst = (n, distinct, step) => {
      P.len = 0;
      const t0 = performance.now();
      for (let k = 0; k < n; k++) G.spawnDmgPop((cy + (k % 29) - 14) * G.D + cx + ((k * 7) % 41) - 20, 1 + (k % distinct) * step, kinds[k % kinds.length], k % 9 === 0, 200000);
      return performance.now() - t0;
    };
    const measure = () => {
      G.drawDmgPops(200040);   // 1回目は字の表と札を焼くので数えない
      const c0 = B.calls.n, t1 = performance.now(); G.drawDmgPops(200056);
      return [performance.now() - t1, B.calls.n - c0, G.perf.pops];
    };
    const spawnMs = burst(5000, 24, 37), [ms, n, drawn] = measure();
    check(P.len === cap && drawn > cap * 0.5 && n <= drawn && ms < BUDGET.dmgPopMs,
      `与ダメージの数字 5,000 個を一度に出す: 出す ${spawnMs.toFixed(2)}ms・描いた ${drawn} 個 (最大 ${cap})・描画命令 ${n.toLocaleString()} 回 (数字1つ = 1回)・JS ${ms.toFixed(2)}ms (目安 ${BUDGET.dmgPopMs}ms)`);
    burst(5000, 5000, 1);   // 画面に 1,024 種類の数字 (札は 128 枚しかない)
    const [ms2, n2, drawn2] = measure();
    check(n2 > drawn2 && n2 < BUDGET.dmgPopCallsWorst && ms2 < BUDGET.dmgPopMs * 2,
      `全部ちがう数字でも: 描いた ${drawn2} 個・描画命令 ${n2.toLocaleString()} 回 (目安 ${BUDGET.dmgPopCallsWorst.toLocaleString()})・JS ${ms2.toFixed(2)}ms`);
    G.drawDmgPops(200000 + 5000);   // 寿命が過ぎたら全部消える
    check(P.len === 0 && G.perf.pops === 0, "寿命が過ぎた数字は消える");
  }
  G.setZoom(1.1);
  check(!B.calls.bad.length, B.calls.bad.length ? `NaN / Infinity を渡した描画命令: ${[...new Set(B.calls.bad)].join(", ")}` : "描画命令に NaN / Infinity なし");
  // テクスチャを焼く時間 (全素材)
  let worst = ["", 0];
  for (const m of G.MAT_LIST){
    const t1 = performance.now(); G.texSheet(m.id); const ms = performance.now() - t1;
    if (ms > worst[1]) worst = [m.name, ms];
  }
  check(worst[1] < BUDGET.texBakeMs, `テクスチャを焼く時間: いちばん重い「${worst[0]}」${worst[1].toFixed(0)}ms (目安 ${BUDGET.texBakeMs}ms)`);
  const mb = G.texStats.bytes / 1048576;
  (mb < 64 ? ok : warn)(`全素材のテクスチャを焼いたときのメモリ ${mb.toFixed(1)}MB (目安 64MB)`);
}

/* ===== 8. 音 ===== */
head("8. 音 (焼く・鳴らす・音量バランス)");
{
  // --- 8-1. 全部の音を焼く ---
  const SR = G.SND_SR, bad = [];
  let n = 0, bytes = 0, worst = ["", 0], quiet = ["", 0];
  for (const [name, d] of Object.entries(G.SFX)){
    for (let v = 0; v < d.vars; v++){
      const t0 = performance.now(), b = G.sfxBake(name, v), ms = performance.now() - t0;
      n++; bytes += b.length * 4;
      if (ms > worst[1]) worst = [`${name}#${v}`, ms];
      let pk = 0, nan = 0;
      for (let i = 0; i < b.length; i++){ const x = b[i]; if (!Number.isFinite(x)) nan++; else if (Math.abs(x) > pk) pk = Math.abs(x); }
      const sec = b.length / SR, loud = nan ? 0 : G.dspLoud(b), id = `${name}#${v}`;
      if (nan){ bad.push(`${id}: NaN が ${nan} 個`); continue; }
      if (pk > 1) bad.push(`${id}: 割れる (最大 ${pk.toFixed(2)})`);
      if (pk < 0.05) bad.push(`${id}: ほぼ無音 (最大 ${pk.toFixed(3)})`);
      if (sec > 4) bad.push(`${id}: 長すぎる ${sec.toFixed(1)}秒`);
      if (loud > G.SND_LOUD + 0.5) bad.push(`${id}: 大きすぎる ${loud.toFixed(1)}dB (そろえる大きさ ${G.SND_LOUD}dB)`);
      if (G.SND_LOUD - loud > quiet[1]) quiet = [id, G.SND_LOUD - loud];
      if (d.loop){
        let avg = 0;
        for (let i = 1; i < b.length; i++) avg += Math.abs(b[i] - b[i - 1]);
        avg /= b.length - 1;
        const seam = Math.abs(b[0] - b[b.length - 1]);
        if (seam > avg * 4 + 0.01) bad.push(`${name}: ループのつなぎ目に段差 ${seam.toFixed(3)} (ふだんの差 ${avg.toFixed(3)})`);
        if (Math.abs(sec - d.loop) > 0.002) bad.push(`${name}: ループの長さ ${sec.toFixed(3)}秒 (決めた長さ ${d.loop}秒)`);
      }
    }
  }
  bad.slice(0, 12).forEach(ng);
  check(!bad.length, `${Object.keys(G.SFX).length} 種・${n} コマの音を焼いた: 割れ・無音・NaN・ループのつなぎ目に問題なし (いちばん小さいのは「${quiet[0]}」で ${quiet[1].toFixed(1)}dB 控えめ)`);
  const again = G.sfxBake("brk/stone", 1), first = G.sfxBake("brk/stone", 1);
  check(again.length === first.length && again.every((x, i) => x === first[i]), "同じ音は何度焼いても同じ (乱数は名前から決まる)");
  check(worst[1] < BUDGET.soundBakeMs, `いちばん焼くのに時間がかかる音「${worst[0]}」${worst[1].toFixed(1)}ms (目安 ${BUDGET.soundBakeMs}ms。空いている時間に焼く)`);
  check(bytes / 1048576 < BUDGET.soundMB, `全部の音を焼いたときのメモリ ${(bytes / 1048576).toFixed(1)}MB (目安 ${BUDGET.soundMB}MB。使う音だけ焼く)`);

  // --- 8-2. 鳴らす (仮の Web Audio) ---
  check(!!G.snd.ctx, "キーやクリックで音が使えるようになる (AudioContext を作る)");
  check(fs.existsSync(path.join(ROOT, G.MUSIC_SRC)) && audio.musicSrc === G.MUSIC_SRC && audio.plays > 0, `BGM ${G.MUSIC_SRC} がある・流れ始める`);
  check(G.bgm.routed && audio.media === 1, "http(s) では BGM を Web Audio に通す (ダッキングとこもらせるため)");
  let threw = "";
  for (const name of Object.keys(G.SFX)) if (!G.SFX[name].loop){ try { G.sfx(name, 1, 1, 0.3); } catch (e){ threw = `${name}: ${e.message}`; break; } }
  check(!threw, threw ? `鳴らせない音: ${threw}` : "どの音も鳴らせる");
  // 掘る: 地中で全部の武器を付け、下に押し当てて 4 秒
  if (!G.started) B.fire("startBtn", "click", {});
  const p = G.player;
  { let y = -6000; while (G.locationAt(0, y).depth < 18) y += 12; p.x = 0; p.y = y; }
  for (const k in G.EQUIPS){ G.state.owned[k] = true; G.equipItem(k); }
  G.state.hp = 1e6;   // 計測中に耐久が尽きないように
  const by0 = Object.assign({}, G.sndStats.byName), sum = re => Object.entries(G.sndStats.byName).filter(([k]) => re.test(k)).reduce((a, [k, v]) => a + v - (by0[k] || 0), 0);
  key("s", true); B.step(30);
  const nodes0 = audio.nodes, params0 = audio.params, src0 = audio.sources, frames = 60 * 4;
  let grindOn = 0, motorOn = 0;
  for (let f = 0; f < frames; f++){ B.step(1); if (G.gsnd.grind) grindOn++; if (G.gsnd.motor) motorOn++; }
  key("s", false);
  const sec = frames / 60, nps = (audio.nodes - nodes0) / sec, pps = (audio.params - params0) / frames;
  check(sum(/^hit\//) > 20 && sum(/^brk\//) > 3 && sum(/^pickup/) > 2, `掘ると削る音 ${sum(/^hit\//)}・壊す音 ${sum(/^brk\//)}・かけらの音 ${sum(/^pickup/)} 回が鳴る (4秒)`);
  check(grindOn > frames * 0.4 && motorOn === frames, `ドリルのモーターと擦れる音が鳴り続ける (擦れる音 ${grindOn}/${frames} フレーム)`);
  check(sum(/^zap$/) > 0, `ボットの雷 ${sum(/^zap$/)} 回 (ブレードの刃 ${sum(/^blade\/slice$/)} 回: まっすぐ下に掘ると翼の先は当たらない)`);
  check(nps < BUDGET.soundNodesPerSec, `掘っている間に作るノード ${nps.toFixed(0)} 個/秒 (目安 ${BUDGET.soundNodesPerSec}・鳴らした音 ${((audio.sources - src0) / sec).toFixed(0)} 個/秒)`);
  check(pps < 4, `AudioParam への書き込み ${pps.toFixed(2)} 回/フレーム (変わったときだけ書く)`);
  check(G.perf.soundMs < BUDGET.soundMs, `音の毎フレームの処理 ${G.perf.soundMs.toFixed(3)}ms (目安 ${BUDGET.soundMs}ms)`);
  check(G.snd.pools.sfx.length + G.snd.pools.ui.length === 30 && !audio.bad.length, audio.bad.length ? `NaN を渡した: ${[...new Set(audio.bad)].join(", ")}` : "声は 30 (効果音 20・画面 10) を使い回す・NaN を渡していない");
  check(Math.abs(G.snd.mus.gain.value - G.SND_MIX.musicTrim * G.volCurve(G.state.musicVol)) < 1e-6 && G.snd.musDuck.gain.value < 1, "掘っている間は BGM を少し下げる (ダッキング)");

  // --- 8-3. 音量バランス (LUFS: ITU-R BS.1770 の K 特性・ゲート付き) ---
  const K = (x) => {   // 48kHz の K 特性 (2段の双二次)
    const y = new Float64Array(x.length);
    const run = (src, dst, b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < src.length; i++){ const v = b[0] * src[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = src[i]; y2 = y1; y1 = v; dst[i] = v; } };
    run(x, y, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]);
    run(y, y, [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
    return y;
  };
  const lufs = s => {   // s = 左右同じ信号 (片方の ch)。2ch の和として測る
    const k = K(s), W = Math.round(0.4 * SR), H = W / 4, blocks = [];
    for (let i = 0; i + W <= k.length; i += H){ let m = 0; for (let j = i; j < i + W; j++) m += k[j] * k[j]; blocks.push(2 * m / W); }
    const L = ms => -0.691 + 10 * Math.log10(ms);
    let g = blocks.filter(m => L(m) > -70);
    const rel = L(g.reduce((a, b) => a + b, 0) / g.length) - 10;
    g = g.filter(m => L(m) > rel);
    return L(g.reduce((a, b) => a + b, 0) / g.length);
  };
  const M = G.SND_MIX, fxv = M.sfxTrim * G.volCurve(G.state.sfxVol);
  // 声は真ん中に等パワーで振る (片 ch は 0.707 倍)。ループは振らずに両 ch へそのまま
  const mix = (sec, parts) => {
    const n = Math.round(sec * SR), out = new Float32Array(n);
    for (const q of parts){
      const g = q.gain * fxv * (q.loop ? 1 : Math.SQRT1_2);
      if (q.loop){ for (let i = 0; i < n; i++) out[i] += q.buf[i % q.buf.length] * g; continue; }
      let k = 0;
      for (let t = q.t0 || 0; t < sec; t += q.every, k++){
        const b = q.bufs[k % q.bufs.length], i0 = Math.round(t * SR);
        for (let i = 0; i < b.length && i0 + i < n; i++) out[i0 + i] += b[i] * g;
      }
    }
    return out;
  };
  const bufs = (name, vars) => Array.from({ length: vars }, (_, v) => G.sfxBake(name, v));
  const S = G.SFX;
  const dig = mat => lufs(mix(8, [
    { loop: true, buf: G.sfxBake("loop/motor", 0), gain: M.motorCut },
    { loop: true, buf: G.sfxBake("grind/" + mat, 0), gain: S["grind/" + mat].gain * M.grind },
    { loop: true, buf: G.sfxBake("loop/engine", 0), gain: M.engineMove * 0.6 },
    { bufs: bufs("hit/" + mat, 4), gain: S["hit/" + mat].gain, every: 0.1 },
    { bufs: bufs("brk/" + mat, 3), gain: S["brk/" + mat].gain * 1.2, every: 0.5, t0: 0.25 },
    { bufs: bufs("pickup", 1), gain: S.pickup.gain, every: 0.5, t0: 0.58 },
  ]));
  const digs = ["soil", "stone", "sand", "leaves", "iron", "crystal"].map(m => [m, dig(m)]);
  const digAvg = digs.reduce((a, d) => a + d[1], 0) / digs.length;
  const musicAt = duck => M.musicLufs + 20 * Math.log10(M.musicTrim * G.volCurve(G.state.musicVol) * duck);
  const musIdle = musicAt(1), musDig = musicAt(M.duckDig);
  const fly = lufs(mix(6, [{ loop: true, buf: G.sfxBake("loop/engine", 0), gain: M.engineMove }]));
  const spread = Math.max(...digs.map(d => d[1])) - Math.min(...digs.map(d => d[1]));
  console.log(`    掘っている音 (既定の音量 効果音 ${Math.round(G.state.sfxVol * 100)}・音楽 ${Math.round(G.state.musicVol * 100)}): ` + digs.map(([m, l]) => `${m} ${l.toFixed(1)}`).join(" / ") + " LUFS");
  console.log(`    BGM: ふだん ${musIdle.toFixed(1)} LUFS ・ 掘っている間 ${musDig.toFixed(1)} LUFS ・ 飛んでいるだけのエンジン ${fly.toFixed(1)} LUFS`);
  check(digAvg > -22 && digAvg < -16, `掘っている間の効果音 ${digAvg.toFixed(1)} LUFS (目安 -22〜-16)`);
  check(musIdle > -25 && musIdle < -19, `ふだんの BGM ${musIdle.toFixed(1)} LUFS (目安 -25〜-19)`);
  check(digAvg - musDig >= 2 && digAvg - musDig <= 8, `掘っている間は効果音が BGM より ${(digAvg - musDig).toFixed(1)} LU 前に出る (目安 2〜8: 削る音がはっきり聞こえ、BGM も消えない)`);
  check(spread < 4, `素材による掘る音の大きさの差 ${spread.toFixed(1)} LU (目安 4 未満)`);
  check(fly < musIdle - 4, `飛んでいるだけのエンジン音 ${fly.toFixed(1)} LUFS は BGM より十分小さい (BGM を邪魔しない)`);
}

/* ===== 9. アセット図鑑 (tools/gallery.html) ===== */
head("9. アセット図鑑");
{
  const gHtml = fs.readFileSync(path.join(ROOT, "tools/gallery.html"), "utf8");
  const gScripts = [...gHtml.matchAll(/<script src="([^"]+)"/g)].map(m => path.join(ROOT, "tools", m[1]));
  const missing = gScripts.filter(p => !fs.existsSync(p));
  check(!missing.length, missing.length ? `図鑑が読むファイルが無い: ${missing.map(p => path.relative(ROOT, p)).join(", ")}` : `図鑑が読む ${gScripts.length} 個のファイルがそろっている`);
  if (!missing.length){
    const els = {}, logs = [];
    const el = id => els[id] ||= { id, innerHTML: "", textContent: "", classList: { toggle(){} }, dataset: {}, appendChild(){}, append(){}, insertAdjacentHTML(){},
      set onclick(f){}, getContext: () => new Proxy({}, { get: (t, k) => k === "createImageData" ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop(){} }), set: () => true }) };
    let raf = [];
    const win = { document: { getElementById: el, createElement: () => el("_c" + Math.random()), documentElement: { dataset: {} }, body: el("body") },
      navigator: { maxTouchPoints: 0 }, matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null, setItem(){} },
      requestAnimationFrame: f => raf.push(f), performance, btoa, atob, Image: class { set src(v){} },
      console: { log(){}, warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) } };
    win.window = win;
    try {
      const ctx = vm.createContext(win);
      vm.runInContext("(function(){const Math=globalThis.Math;" + gScripts.map(p => fs.readFileSync(p, "utf8")).join("\n;\n") + "\n})()", ctx);
      for (let i = 0; i < 40 && raf.length; i++){ const q = raf; raf = []; q.forEach(f => f(i * 16)); }
      const n = (els.out.innerHTML.match(/class="card/g) || []).length;
      check(n > 0 && !logs.length, `図鑑を組み立てられる (カード ${n} 枚${logs.length ? "・警告: " + logs.slice(0, 3).join(" | ") : ""})`);
    } catch (e){ ng("図鑑の組み立てに失敗: " + e.message); }
  }
}

/* ===== 10. バランス ===== */
/* 星核にたどり着くまでの時間の見積もり (むだなく動くプレイヤーを数式で追う。ゲームを動かすわけではない)
   - いちばん早く手に入る強化 (ドリル・船体・ブレード・ボットの次の段) を順に買い、ドリルが最後の段になったら星核まで掘る
   - 素材 m を集めるときは、m がいちばん多く残っている深さ (半径 10 ブロックの帯) で掘る
       多い素材 (帯の 25% 以上) は全部掘る / めずらしい素材 (鉱石) は見えているかたまりへ一直線に掘る
       残りが少なくなるほど遠くなる。掘ったブロックはその帯の中身どおりに手に入り、経験値になる
   - ブロック1つの時間 = ceil(HP ÷ max(1, ドリルの威力 − 装甲)) ÷ 1秒に当てる回数 ÷ 1.3 (一度に2つに触れる分)
   - 耐久: 当てた回数 ÷ enHits と、時間 (ENERGY_TIME) で減る。尽きたら基地へ戻る
       行き帰り 30 秒 + 深さ 1 ブロックにつき 0.25 秒 (そのうち高速移動 (64 + 深さ) ÷ 28 秒) + 基地での回復 REPAIR_SEC 秒
       行き帰りで減る分は、その回に掘れる耐久から引く。ブレードとボットの手伝いは数えない
   寄り道・探索・迷う時間は入らないので、実際のプレイはこの 1.5〜2 倍ほどかかる */
function estimateCore(G){
  const NM = G.MATS.length, BW = 10, NB = 26, SIM = 1.3, TRIP_S = 30, TRIP_PER_BLOCK = 0.25;
  const cnt = [...Array(NB)].map(() => new Float64Array(NM)), hps = [...Array(NB)].map(() => new Float64Array(NM)), tot = new Float64Array(NB), supply = new Float64Array(NM);
  for (let i = 0; i < G.NCELL; i++){
    const m = G.ORIG[i]; if (!m) continue;
    const b = Math.min(NB - 1, Math.floor(Math.hypot(i % G.D - G.GC + 0.5, ((i / G.D) | 0) - G.GC + 0.5) / BW));
    cnt[b][m]++; hps[b][m] += G.MAXHP[i]; tot[b]++; supply[m]++;
  }
  const E = G.EQUIPS, drill = E.drill_starter;
  const S = { drill: 1, blade: 0, bot: 0, hull: 1, lv: 1, xp: 0, inv: new Float64Array(NM), taken: new Float64Array(NM), t: 0 };
  const maxHp = s => G.HULL_BASE + G.HULL_PER_LV * (s.lv - 1) + G.HULL[s.hull - 1].hp;
  // ブロックの HP を合わせて hits 回分、深さ depth で掘る秒 (基地との行き帰りと回復を含む)
  function mineTime(s, hits, depth){
    const ev = hits / SIM, sec = ev / drill.hz, en = ev / drill.enHits + sec * G.ENERGY_TIME;
    const travel = TRIP_S + depth * TRIP_PER_BLOCK, boost = (64 + depth) / 28;
    const usable = Math.max(maxHp(s) * 0.25, maxHp(s) - travel * G.ENERGY_TIME - boost * G.ENERGY_BOOST);
    return sec + en / usable * (travel + G.REPAIR_SEC);
  }
  // 素材 m を n 個集める (s を書き換える)。かかった秒を返す
  function gather(s, m, n){
    let t = 0;
    while (n > 0.01){
      const left = supply[m] - s.taken[m];
      if (left < 1) return Infinity;
      let b = -1, bw = 0;
      for (let k = 0; k < NB; k++){ const rem = cnt[k][m] * (1 - s.taken[m] / supply[m]); if (rem > bw){ bw = rem; b = k; } }
      const rho = cnt[b][m] / tot[b], scarce = 1 / Math.sqrt(Math.max(0.1, 1 - s.taken[m] / supply[m]));
      const per = (rho > 0.25 ? 1 / rho : 1 + 0.65 / Math.sqrt(rho)) * scarce;   // 1個あたりに掘るブロック
      const k = Math.min(n, Math.max(1, left * 0.05)), blocks = k * per, D = drill.dmg[s.drill - 1], other = tot[b] - cnt[b][m];
      let hits = 0;
      for (let x = 1; x < NM; x++){
        const nx = x === m ? k : (blocks - k) * cnt[b][x] / other;
        if (!nx) continue;
        hits += nx * Math.ceil(hps[b][x] / cnt[b][x] / G.blockDmg(D, x));
        s.inv[x] += nx; s.taken[x] = Math.min(supply[x], s.taken[x] + nx); s.xp += nx * G.MATS[x].xp;
      }
      t += mineTime(s, hits, Math.max(0, G.SEA - (b + 0.5) * BW));
      while (s.xp >= G.xpNeed(s.lv)){ s.xp -= G.xpNeed(s.lv); s.lv++; }
      n -= k;
    }
    return t;
  }
  function buy(s, cost){
    let t = 0;
    for (const k in cost){ const m = G.MAT_ID[k], need = cost[k] - s.inv[m]; if (need > 0) t += gather(s, m, need); if (!isFinite(t)) return Infinity; }
    for (const k in cost) s.inv[G.MAT_ID[k]] -= cost[k];
    return t;
  }
  const clone = s => Object.assign({}, s, { inv: s.inv.slice(), taken: s.taken.slice() });
  const steps = [];
  for (let guard = 0; guard < 300; guard++){
    const cs = [];
    if (S.drill < drill.dmg.length) cs.push(["drill", drill.up[S.drill - 1]]);
    if (S.hull < G.HULL.length) cs.push(["hull", G.HULL[S.hull].cost]);
    for (const [k, key] of [["blade", "blade_leaf"], ["bot", "bot_cloud"]]){ const e = E[key]; if (!S[k]) cs.push([k, e.cost]); else if (S[k] < e.dmg.length) cs.push([k, e.up[S[k] - 1]]); }
    if (!cs.length) break;
    let best = null;
    for (const [k, cost] of cs){ const t = buy(clone(S), cost); if (!best || t < best[1]) best = [k, t, cost]; }
    if (!isFinite(best[1])) return { stuck: `${best[0]} の素材が星に足りない`, hours: Infinity, steps };
    S.t += buy(S, best[2]); S[best[0]]++;
    steps.push({ what: best[0], lv: S[best[0]], h: S.t / 3600 });
  }
  // 最後: 地表から星核まで一直線に掘る (幅 2 ブロック)
  const D = drill.dmg[S.drill - 1];
  let hits = 0;
  for (let b = Math.floor(G.SEA / BW); b >= 0; b--) for (let x = 1; x < NM; x++) if (cnt[b][x]) hits += BW * 2 * cnt[b][x] / tot[b] * Math.ceil(hps[b][x] / cnt[b][x] / G.blockDmg(D, x));
  S.t += mineTime(S, hits, G.SEA / 2);
  return { hours: S.t / 3600, steps, lv: S.lv, maxHp: maxHp(S) };
}
head("10. バランス (星核までの道のり)");
{
  // 10-1. 制作と強化に使う素材の合計が、星にある量に収まるか (星は増えないので、超えると先へ進めなくなる)
  const supply = {}, need = {};
  for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i]){ const k = G.MATS[G.ORIG[i]].key; supply[k] = (supply[k] || 0) + 1; }
  const add = c => { for (const m in c || {}) need[m] = (need[m] || 0) + c[m]; };
  for (const e of Object.values(G.EQUIPS)){ add(e.cost); (e.up || []).forEach(add); }
  G.HULL.forEach(h => add(h.cost));
  const shares = Object.keys(need).map(m => [m, need[m] / (supply[m] || 0)]).sort((a, b) => b[1] - a[1]);
  const name = m => G.MATS[G.MAT_ID[m]].name, over = shares.filter(([, r]) => !(r <= BUDGET.costShare));
  check(!over.length, over.length ? `使う素材が星にある量の ${BUDGET.costShare * 100}% を超える: ${over.map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")}`
    : `制作と強化に使う素材は、星にある量の ${BUDGET.costShare * 100}% 以内 (多いもの: ${shares.slice(0, 4).map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")})`);
  // 10-2. 星核までの時間の見積もり
  const t0 = performance.now(), est = estimateCore(G), ms = performance.now() - t0;
  const at = (what, lv) => { const x = est.steps.find(q => q.what === what && q.lv === lv); return x ? x.h.toFixed(1) + "h" : "—"; };
  const dl = G.EQUIPS.drill_starter.dmg.length;
  console.log(`    ドリル: ${[2, 4, 6, 8, 10, 12, 14, dl].map(lv => `Lv${lv} ${at("drill", lv)}`).join(" / ")}`);
  console.log(`    船体: ${G.HULL.map((h, i) => i ? `Lv${i + 1} ${at("hull", i + 1)}` : "").filter(Boolean).join(" / ")}`);
  console.log(`    ブレード 制作 ${at("blade", 1)}・ボット 制作 ${at("bot", 1)} ・ 星核に着くころ 自機 Lv${est.lv}・耐久 ${(est.maxHp || 0).toLocaleString()}`);
  const [lo, hi] = BUDGET.coreHours;
  check(!est.stuck && est.hours >= lo && est.hours <= hi, est.stuck ? `見積もりが止まった: ${est.stuck}`
    : `星核にたどり着くまで 約 ${est.hours.toFixed(1)} 時間 (むだなく動いたとき。目安 ${lo}〜${hi} 時間 = 実際のプレイで 30 時間ほど・計算 ${ms.toFixed(0)}ms)`);
}

const late = consoleLog.filter(([l]) => l !== "log").slice(bootWarns.length);
check(!late.length, late.length ? `遊んでいる間の警告: ${[...new Set(late.map(w => w[1]))].slice(0, 5).join(" | ")}` : "遊んでいる間の警告・エラーなし");

console.log(`\n${fails ? "\x1b[31m✘ " + fails + " 件の問題" : "\x1b[32m✔ すべて OK"}\x1b[0m${warns ? `  (注意 ${warns} 件)` : ""}`);
process.exit(fails ? 1 : 0);
