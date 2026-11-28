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
            耐久 (掘る・時間・高速移動で減り、入港すると 1 秒に決まった量ずつ回復。上限が大きいほど時間がかかる)
            宇宙基地 (壁の内側に入ると入港・倉庫の区画に素材の数に応じた木箱が積まれる)
            積み荷 (掘った素材は積み荷へ・積載量まで・入港すると倉庫へ移って経験値が入る)
            救難 (耐久が尽きると積み荷の一部を残骸として落とし、宇宙基地へ戻される・残骸は拾える)・危ないときの HUD
            積み荷の画面 (捨てる: タップ / ハッチへドラッグ・戻す・拾わない素材)
            レベルアップで耐久が増え、武器の威力は変わらないこと
            右パネルのタブ・制作と強化は宇宙基地でだけ (リーフブレード / クラウドボット / 船体 / 積載量 / 基地の施設)・ブレードとボットがブロックを壊すこと
            当てるたびに与ダメージの数字が出ること (値・とどめ・書き方)
            操作 (押した方向へすぐ進み、機首だけがなめらかに回る)
            水 (洞窟は水で満ちている・掘ると惑星の中心へ流れ込む・数が変わらない・必ず止まる・自機に流れ込まない・保存)
            フラグメント (大水晶を削ると出る。共鳴が無ければ出ない・持ち帰った数だけ溜まる・1 回で 1 つ・上限)
            サブ機 (フラグメントで買う・装備を分け合う・ドリル / ブレード / ボットだけで、それぞれ何分も 採掘 → 帰還 → 修復 をくり返し、
                    耐久を切らさない・詰まらない・めり込まない・満杯で帰る・武器を外すと帰る・救難・保存)。別に起こしたゲームで試す
   ダメージと HP はすべて 1 以上の整数 (小数は使わない) ことも確かめる
   7. 重さ: 1フレームの処理時間・描画命令の数・テクスチャを焼く時間が目安に収まるか
            与ダメージの数字を一度に数千出しても、描画命令と時間が目安に収まるか
            水の流れ (海の底に縦穴を掘って、海が流れ込む間の 1 回の時間)
   8. 音: 全部の効果音を焼いて、割れ・無音・NaN・ループのつなぎ目・焼く時間とメモリを確かめる。
          仮の Web Audio で鳴らし (掘る・壊す・装備・BGM)、効果音と BGM の大きさのバランスを LUFS で測る
   9. アセット図鑑が組み立てられるか
  10. バランス: 制作と強化に使う素材が星にある量に収まるか・星核にたどり着くまでの時間の見積もり・サブ機が買える頃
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
  planetBlocks: [90000, 120000],   // 洞窟を全部水で満たした分 (ユーザーの指示) で 11 万ほど
  waterTickMs: 3,            // 水の流れ 1 回 (大きな海が縦穴へ流れ込むとき) の最大の時間 (Node。1 秒に WATER_HZ 回)
  soundBakeMs: 40,           // 効果音1つを焼く時間 (Node。空いている時間に焼くが、長いと1フレーム詰まる)
  soundMB: 32,               // 全部の効果音を焼いたときのメモリ
  soundMs: 0.3,              // 音の毎フレームの処理 (持続音・破壊の音のまとめ)
  soundNodesPerSec: 90,      // 掘っている間に1秒に作る Web Audio のノード (鳴らす音1つにつき1つ)
  dmgPopMs: 3,               // 与ダメージの数字を同時に出せるだけ出したときの描画の JS 時間 (Node)
  dmgPopCallsWorst: 6000,    // 同上で、全部ちがう数字のとき (札が足りず1字ずつ描く分が出る) の描画命令
  costShare: 0.6,            // 制作と強化に使う素材の合計 ÷ 星にある量 (星は増えないので、超えると先へ進めなくなる)
  navSliceMs: 2,             // サブ機の道さがし (1 フレームに NAV_SLICE ノード) のいちばん長い時間 (Node)
  subShare: [0.05, 0.3],     // 1 機目のサブ機が買える頃 (星核までの見積もりの割合。序盤〜中盤のごほうび。値段はユーザーの指示で 1,000)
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
    PLANET_TOTAL, MATS, MAT_LIST, EQUIPS, SLOTS, SLOT_TYPES, BOT_SLOTS, bots, SVG_ASSETS, svgBody, TEX_PIXEL, EQUIP_ART, texSheet, texStats, svgStats,
    blockAlive, w2g, g2w, BS, D, PLAYER_R, locationAt, drillStats, isPaused, setZoom: z => { zoom = z; }, updatePlayer, updateDrill, draw, perf,
    equipItem, unequipSlot, setEquipModal, get equipOpen(){ return equipOpen; },
    HP, MAXHP, ORIG, NCELL, cellAlive, weaponDmg, weaponDps, weaponStat, weaponAwake, weaponMaxAwake, awakeText, AWAKE_EVERY, thunder, bombsClear, canCraft, updateBlade, updateBot, blade, bot, updateBomb, bomb, BOMB_MAX,
    SFX, MAT_SFX, sfxBake, dspLoud, SND_LOUD, SND_SR, SND_MIX, MUSIC_SRC, snd, sndStats, bgm, gsnd, sfx, sndUnlock, sndPump, sndQueue, sndData,
    updateSound, volCurve, MUS_BPM,
    dmgPop, spawnDmgPop, drawDmgPops, popGlyphs, POP_G, POP_GLYPHS, fmt, damageBlock, EQUIP_KINDS,
    base, BASE_X, BASE_Y, insideBase, BASE_HALF_W, BASE_TOP, BASE_BOT, atBase, updateBase, shipMaxHp, HULL, HULL_BASE, HULL_PER_LV, hullLv, xpNeed, addXp,
    MAT_AR, MAT_ID, LIGHT, computeLight, blockDmg, cutCircle, weaponLv, weaponMaxLv, upCost, canUpgrade, upgradeItem, hullUpgrade, SEA, GC,
    ENERGY_TIME, ENERGY_BOOST, ENERGY_WORK, REPAIR_RATE, energy,
    cargo, rescue, bank, bankUi, updateCargo, cargoRecount, cargoCap, cargoLv, CARGO, hasWreck, wreckCount, riskLevel, returnCost, DROP_PCT, repairRate, repairTime, whCount, whShown, WH_TIERS, WH_PILE_N, drawBase, whFly, whArrive,
    FACILITIES, FAC_KEYS, facLv, facVal, crystal, CRYSTAL_X, CRYSTAL_Y, CRYSTAL_HP, CRYSTAL_AR, CRYSTAL_RY, CRYSTAL_CRACKS, crystalDmg, crystalStage, RESCUE_SEC, BANK_XP_SEC, cargoAdd, get cargoOpen(){ return cargoOpen; },
    drops, DROP_MAX, DROP_FRAG, DROP_MAG_R, DROP_MAG_KEEP, DROP_STACK_MAX, DROP_DRAW_CAP, dropMagR, dropArt, spawnDrop, updateDrops, drawDrops, dropsSave, dropsLoad, dropsClear, dropsWake, saveState, cargoFull, cargoAddN,
    GEN, BACK, DEAD, isAir, savePlanet, loadPlanet, water, updateWater, waterWakeAll, WATER_HZ, WATER_MOVES, destroyCell, BASE_LOW, BASE_CLEAR_ANG, surfaceR, get planetCv(){ return planetCv; },
    subs, SHIPS, SUB_M, SUB_MAX, SUB_COSTS, subBuy, canBuySub, subNextCost, subCount, updateSubs, subMaxHp, subCap, subStatus, subRescueStart, nav, NAV_WALL, SUB_PAD_Y, FRAG_COST, FRAG_CHARGE_MAX,
    FRAG_KEY, AWAKE_FRAG, costHave, SLOT_KEYS,
    fragChargeAdd, crystalHit, spareEquips, onSub, isEquipped, waterTouchesPlayer, SUB_R, DROP_GET_R, renderEquipModal, drawSub, updatePanel };})()`,
    context, { filename: "bish-bundle.js" });
  let t = 0;
  const step = n => { for (let i = 0; i < n; i++){ t += 1000 / 60; audio.now = t / 1000; const q = rafQ; rafQ = []; q.forEach(f => f(t)); } };
  return { G: context.__G, fire, step, els, calls, now: () => t };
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
// 洞窟は全部水で満たす (地中に空気のセルが無い)・はじめの水は止まっている (流れる先が無い)
{
  let air = 0, wet = 0;
  for (let i = 0; i < G.NCELL; i++){ if (G.BACK[i] && !G.ORIG[i]) air++; if (G.BACK[i] && G.ORIG[i] === G.MAT_ID.water) wet++; }
  check(!air && wet > 1000 && G.water.len === 0, `洞窟は全部水で満ちている (地中の空洞 ${air}・洞窟の水 ${wet.toLocaleString()})・はじめの水はどれも流れない`);
}
// 宇宙基地は地面のすぐ上 (とても近い)。基地に重なるブロックは無い
{
  let top = Infinity, inside = 0;
  const x0 = G.w2g(G.BASE_X - G.BASE_HALF_W - 40), x1 = G.w2g(G.BASE_X + G.BASE_HALF_W + 40), y0 = G.w2g(G.BASE_Y + G.BASE_TOP - 40), y1 = G.w2g(G.BASE_Y + G.BASE_LOW + 8 * G.BS);
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++){
    if (!G.blockAlive(gx, gy)) continue;
    top = Math.min(top, G.g2w(gy));
    if (G.g2w(gy) < G.BASE_Y + G.BASE_LOW) inside++;
  }
  const gap = (top - (G.BASE_Y + G.BASE_LOW)) / G.BS;
  check(!inside && gap >= 0.5 && gap <= 4, `宇宙基地は地面のすぐ上 (基地の下の端と地面のすきま ${gap.toFixed(1)} ブロック)・基地に重なるブロックは無い`);
}
// ダメージと HP は 1 以上の整数 (BISH のきまり: 最小ダメージは 1、小数は使わない)
const hpNotInt = () => { let n = 0; for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i] && (!Number.isInteger(G.MAXHP[i]) || G.MAXHP[i] < 1 || !Number.isInteger(G.HP[i]) || G.HP[i] > G.MAXHP[i])) n++; return n; };
{
  const badMat = G.MAT_LIST.filter(m => !Number.isInteger(m.hp) || m.hp < 1).map(m => m.key);
  check(!badMat.length && !hpNotInt(), badMat.length ? `素材の hp が整数でない: ${badMat.join(", ")}` : "ブロックの HP はすべて 1 以上の整数");
  const bad = [];
  for (const [k, e] of Object.entries(G.EQUIPS)){
    if (!Array.isArray(e.dmg) || !e.dmg.length) { bad.push(`${k}: dmg は段ごとの配列`); continue; }
    if (!Array.isArray(e.up) || e.up.length !== e.dmg.length - 1) bad.push(`${k}: 強化の段 up は dmg より1つ少ない (${(e.up || []).length} / ${e.dmg.length - 1})`);
    if (!Number.isInteger(e.hz) || e.hz < 1) bad.push(`${k}: hz は 1 以上の整数`);
    // 覚醒で強くなる性能: もとの値があり、どの段でも数 (hz・本数・個数は整数)
    if (!e.awake) bad.push(`${k}: 覚醒の効果 awake が無い`);
    else for (let lv = 1; lv <= e.dmg.length; lv++){
      const v = G.weaponStat(e, e.awake.key, lv);
      if (typeof e[e.awake.key] !== "number" || !isFinite(v) || (e.awake.key !== "radius" && !Number.isInteger(v)) || v < e[e.awake.key]){ bad.push(`${k} Lv${lv}: 覚醒の ${e.awake.key} = ${v}`); break; }
    }
    if ("enHits" in e) bad.push(`${k}: 耐久は装備ごとに使わない (enHits は廃止。掘っている間の ENERGY_WORK だけ: data/ship.js)`);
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
    (e.up || []).forEach((c, i) => { for (const m in c) if ((m !== G.FRAG_KEY && !G.MAT_LIST.some(x => x.key === m)) || !(c[m] > 0)) missing.push(`装備「${e.name}」の強化 Lv${i + 2} に使う素材 ${m}`); });
    // 覚醒する段 (Lv 10n − 1 → 10n) はフラグメントだけ・ほかの段にフラグメントは無い (ユーザーの指示)
    (e.up || []).forEach((c, i) => { const awk = !!e.awake && (i + 2) % G.AWAKE_EVERY === 0, keys = Object.keys(c);
      if (awk ? !(keys.length === 1 && keys[0] === G.FRAG_KEY) : keys.includes(G.FRAG_KEY)) missing.push(`装備「${e.name}」の Lv${i + 2} への強化: 覚醒の段はフラグメントだけ (${keys.join("・")})`); });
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
      for (const m of line.matchAll(/"((?:ui|eq|boost|blade|bot|bomb|loop)\/[a-z_]+)"/g)) usedSnd.add(m[1]);
    }
  }
  for (const n of usedSnd) if (!G.SFX[n]) missing.push(`コードで鳴らしている音 ${n} (js/sound/sfx.js)`);
  G.HULL.forEach((h, i) => { for (const m in h.cost || {}) if (!G.MAT_LIST.some(x => x.key === m) || !(h.cost[m] > 0)) missing.push(`船体の強化 Lv${i + 1} に使う素材 ${m}`); });
  G.CARGO.forEach((c, i) => {
    for (const m in c.cost || {}) if (!G.MAT_LIST.some(x => x.key === m) || !(c.cost[m] > 0)) missing.push(`積載量の強化 Lv${i + 1} に使う素材 ${m}`);
    if (!Number.isInteger(c.cap) || c.cap < 1 || (i && c.cap <= G.CARGO[i - 1].cap)) missing.push(`積載量 Lv${i + 1} の個数 ${c.cap} (整数で、段ごとに増える)`);
  });
  for (const [k, f] of Object.entries(G.FACILITIES)){
    if (!G.SVG_ASSETS["ui/" + f.icon]) missing.push(`施設「${f.name}」のアイコン ui/${f.icon} (js/svg/ui.js)`);
    if (f.up.length !== f.val.length - 1) missing.push(`施設「${f.name}」の強化の段 up は val より1つ少ない`);
    if (!f.val.every(Number.isInteger)) missing.push(`施設「${f.name}」の値 ${f.val} (整数)`);
    f.up.forEach((c, i) => { for (const m in c) if (!G.MAT_LIST.some(x => x.key === m) || !(c[m] > 0)) missing.push(`施設「${f.name}」の強化 Lv${i + 2} に使う素材 ${m}`); });
  }
  for (const k of G.SLOT_TYPES) if (!G.SFX["eq/" + k]) missing.push(`スロット「${G.SLOTS[k].name}」に付けた音 eq/${k} (js/sound/sfx.js)`);
  for (const k of Object.keys(G.SLOTS)) if (!G.SLOTS[k].shapes || !G.SLOTS[k].shapes.length || !G.SLOTS[k].c || G.SLOTS[k].c.length !== G.SLOTS[k].shapes.length) missing.push(`スロット ${k} の受け口の形 shapes と中心 c (data/equipment.js)`);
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
  {
    const got = G.cargo.n, cap = G.cargoCap(), sum = Object.values(G.state.cargo).reduce((a, b) => a + b, 0), lie = G.drops.items;
    check(G.broken >= 5 && got > 0 && got + lie === G.broken && got <= cap && sum === got && !Object.values(G.state.mats).some(v => v > 0) && G.state.xp === 0 && G.state.cargoXp > 0,
      `掘った素材は飛び散り、拾うと積み荷に入る (壊した ${G.broken} 個 → 積み荷 ${got} 個・まだ落ちている ${lie} 個 / 積載量 ${cap})。倉庫と経験値は宇宙基地に戻るまで増えない`);
    // 出たばかりの素材は、自機の上にあっても吸い寄せない
    const Dr = G.drops, i = G.spawnDrop(G.player.x, G.player.y, G.MAT_ID.core, B.now() + 16);   // (近くに無い素材: 落ちた山にまとまって枠が空かないように)
    B.step(30);
    check(Dr.st[i] !== 0 && Dr.st[i] !== 3, "出たばかりの素材は、すぐには吸い寄せない (まず散らばる)");
    G.dropsClear();   // (このあとの試験に混ざらないように)
  }
  check(!G.atBase() && G.state.hp < G.shipMaxHp() && Number.isInteger(G.state.hp), `掘ると耐久が減る (${G.state.hp} / ${G.shipMaxHp()})`);
  key("w", true); key(" ", true);
  for (let f = 0; f < 60 * 3 && G.locationAt(G.player.x, G.player.y).depth >= -1; f++) B.step(1);   // 地上に出たら止まる (真上はすぐ宇宙基地)
  key("w", false); key(" ", false);
  check(G.locationAt(G.player.x, G.player.y).depth < 0, "掘った穴を通って宇宙へ戻れる");
  // 操作: 押した方向へすぐ進み (旋回の途中で別の向きへ流れない)、機首だけがなめらかに回る。離しても回りきる
  {
    const p = G.player, sx = p.x, sy = p.y, hp = G.state.hp;
    p.x = G.BASE_X + 3000; p.y = G.BASE_Y - 2000; p.angle = 0; p.turnTo = NaN; B.step(1);
    const x0 = p.x, y0 = p.y;
    key("s", true); B.step(1);
    const dx1 = p.x - x0, dy1 = p.y - y0, a1 = p.angle;
    B.step(5); key("s", false);
    const x1 = p.x, a2 = p.angle;
    B.step(30);
    check(Math.abs(dx1) < 1e-6 && dy1 > 0 && Math.abs(x1 - x0) < 1e-6 && a1 > 0.05 && a1 < Math.PI / 2 - 0.05 && a2 < Math.PI / 2 && Math.abs(p.angle - Math.PI / 2) < 1e-6,
      `下を押すとすぐ真下へ進み (横に流れない)、機首は右から下へなめらかに回る (1 フレーム目 ${(a1 * 180 / Math.PI).toFixed(0)}°)・離しても回りきる`);
    p.x = sx; p.y = sy; G.state.hp = hp; B.step(1);
  }
  // 装甲: スターター・ドリル (威力 6) で石 (装甲 8) を削ると 1 ずつしか入らない
  {
    const stone = G.MAT_ID.stone, e = G.EQUIPS.drill_starter;
    let i = -1;
    for (let k = 0; k < G.NCELL && i < 0; k++) if (G.cellAlive(k) && G.ORIG[k] === stone && G.HP[k] > 10) i = k;
    const cx = G.g2w(i % G.D) + G.BS / 2, cy = G.g2w((i / G.D) | 0) + G.BS / 2, hp0 = G.HP[i];
    G.cutCircle(cx, cy, 2, 3, G.weaponDmg(e), 80000, {}, cx, cy, e);
    check(G.HP[i] === hp0 - 3 && G.blockDmg(15, stone) === 15 - G.MAT_AR[stone], `装甲: 威力 6 のドリルで石 (装甲 ${G.MAT_AR[stone]}) には 1 ずつ・威力 15 なら ${15 - G.MAT_AR[stone]} ずつ`);
  }
  // 宇宙基地に入る / 出る (右パネルは 0.2 秒ごとに組み直すので、それより長く進める)
  const goBase = () => { G.player.x = G.BASE_X; G.player.y = G.BASE_Y; B.step(15); };
  const leaveBase = () => { G.player.x = G.BASE_X + G.BASE_HALF_W + 300; G.player.y = G.BASE_Y; B.step(15); };
  const toSurface = () => { const p = G.player; let y = -6000; while (G.locationAt(0, y).depth < -0.6) y += 2; p.x = 0; p.y = y; p.angle = Math.PI / 2; };
  const sumMats = () => Object.values(G.state.mats).reduce((a, b) => a + b, 0);
  const cumXp = () => { let t = G.state.xp; for (let l = 1; l < G.state.lv; l++) t += G.xpNeed(l); return t; };
  {
    const p = G.player;
    // 時間と高速移動でも減る (宇宙基地の外)
    p.x = G.BASE_X + 1500; p.y = G.BASE_Y;
    G.state.hp = 80; G.energy.debt = 0; B.step(60 * 10);
    const idle = 80 - G.state.hp;
    G.state.hp = 80; G.energy.debt = 0;
    key("d", true); key(" ", true); B.step(60); key("d", false); key(" ", false);   // 基地から離れる向きへ
    const boost = 80 - G.state.hp;
    check(Math.abs(idle - 10 * G.ENERGY_TIME) <= 1 && Math.abs(boost - (G.ENERGY_TIME + G.ENERGY_BOOST)) <= 1,
      `宇宙基地の外では何もしなくても耐久が減り (10秒で ${idle})、高速移動の間はもっと減る (1秒で ${boost})`);
    // 入港すると、積み荷が倉庫へ移り (帰還の集計)、経験値が少しずつ入り、耐久がゆっくり回復する
    G.state.cargo = { soil: 12, grass: 5, clay: 3 }; G.state.cargoXp = 30; G.cargoRecount();   // (上の高速移動で基地を通り抜けて、掘った分はもう集計ずみ)
    const carried = G.cargo.n, xpc = G.state.cargoXp, m0 = sumMats(), x0 = cumXp();
    G.state.hp = 0;
    p.x = G.BASE_X; p.y = G.BASE_Y + 20; B.step(60);
    const after1 = G.state.hp, max = G.shipMaxHp();
    check(G.atBase() && !G.rescue.on && after1 > 0 && after1 < max * 0.2, `宇宙基地に入港すると、耐久がゆっくり回復する (1秒で ${after1} / ${max})`);
    check(G.cargo.n === 0 && sumMats() === m0 + carried && (B.els.bank._html || "").includes("bk-chip") && G.bankUi.on, `入港すると積み荷 ${carried} 個が倉庫へ移り、帰還の集計が出る`);
    const rt = G.repairTime();
    B.step(60 * rt);
    check(G.state.cargoXp === 0 && cumXp() === x0 + xpc, `積み荷の経験値 ${xpc} は、集計に合わせて少しずつ入る`);
    check(G.state.hp === max && !G.base.charging && rt === Math.ceil(max / G.REPAIR_RATE), `1 秒に ${G.repairRate()} ずつ回復し、${rt} 秒ほどで満タンになる (修復完了)`);
    check(!G.bankUi.on, "帰還の集計は数秒で消える");
    // 耐久の上限が大きいほど、満タンまで時間がかかる
    {
      const hl0 = G.state.hullLv;
      G.state.hullLv = 6; G.state.hp = 0;
      let f = 0; while (G.state.hp < G.shipMaxHp() && f < 60 * 300){ B.step(1); f++; }
      check(f / 60 > rt * 1.5 && Math.abs(f / 60 - G.shipMaxHp() / G.repairRate()) < 1, `耐久の上限が ${max} → ${G.shipMaxHp()} だと、満タンまで ${rt} → ${(f / 60).toFixed(0)} 秒 (1 秒の回復は同じ)`);
      G.state.hullLv = hl0; G.state.hp = G.shipMaxHp();
    }
    // 壁の内側なら、どこでも入港 (壁の外は出撃)
    p.x = G.BASE_X + G.BASE_HALF_W - 40; p.y = G.BASE_Y + G.BASE_TOP + 60; B.step(2);
    const inCorner = G.atBase();
    p.x = G.BASE_X + G.BASE_HALF_W + 60; B.step(2);
    check(inCorner && !G.atBase(), "宇宙基地の壁の内側なら、端のほうでも入港している (壁の外へ出ると出撃)");
    // 司令塔の大水晶: 武器で少しずつ削れる (装甲で 1 ずつ)。入港中なので耐久は減らない。HP はセーブに残る。ぶつかる。0 で壊れて通り抜けられる
    {
      const hp0 = G.state.crystalHp, full = G.shipMaxHp(), e = G.EQUIPS.drill_starter;
      check(hp0 === G.CRYSTAL_HP && Number.isInteger(hp0) && G.crystalStage() === 0, `司令塔の大水晶は無傷 (HP ${hp0.toLocaleString()}・装甲 ${G.CRYSTAL_AR}) で始まる`);
      // いまの武器は、どれもいちばん強くしても (ボットの雷は 威力 × boltMul) 装甲に届かない = 1 ずつ (壊せるのは、まだ作っていない星核の武器から)
      const over = Object.entries(G.EQUIPS).filter(([, w]) => G.crystalDmg(w.dmg[w.dmg.length - 1] * (w.boltMul || 1)) !== 1).map(([k]) => k);
      check(!over.length, over.length ? `大水晶の装甲 ${G.CRYSTAL_AR} を越える武器がある: ${over.join(", ")}` : `いまの武器 ${Object.keys(G.EQUIPS).length} 種は Lv100 でも大水晶の装甲 ${G.CRYSTAL_AR} に届かず、1 ずつしか入らない`);
      p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y + 60; p.angle = -Math.PI / 2; G.state.hp = full;
      // 共鳴が無ければ削れない (ダメージも数字も出ない)
      G.state.fragCharge = 0;
      const dn0 = G.crystal.denied, pop0 = G.dmgPop.total;
      key("w", true); B.step(60); key("w", false);
      check(G.state.crystalHp === hp0 && G.crystal.denied > dn0 && G.dmgPop.total === pop0,
        `共鳴が無いと、大水晶に当てても削れない (${G.crystal.denied - dn0} 回当てて HP ${hp0.toLocaleString()} のまま・ダメージの数字も出ない)`);
      G.state.fragCharge = G.FRAG_CHARGE_MAX;
      key("w", true); B.step(60 * 2); key("w", false);
      const d = hp0 - G.state.crystalHp;
      check(G.atBase() && d > 0 && Number.isInteger(G.state.crystalHp) && G.state.hp === full && p.y > G.CRYSTAL_Y + G.CRYSTAL_RY && G.crystal.total === d / G.crystalDmg(G.weaponDmg(e)),
        `大水晶をドリルで 2 秒削ると ${d} 減る (1 回 ${G.crystalDmg(G.weaponDmg(e))})。耐久は減らず、自機はぶつかって中に入れない`);
      G.saveState();
      check(JSON.parse(store["bish-save"]).crystalHp === G.state.crystalHp, "大水晶の残りの HP はセーブに残る");
      G.state.crystalHp = Math.floor(G.CRYSTAL_HP * (1 - G.CRYSTAL_CRACKS[2]));
      const st = G.crystalStage();
      G.state.crystalHp = 2; G.state.fragCharge = G.FRAG_CHARGE_MAX;
      key("w", true); B.step(60); key("w", false);
      const broke = G.state.crystalHp === 0 && G.crystal.brokeAt > 0;
      p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y; B.step(2);
      check(st === 3 && broke && Math.hypot(p.x - G.CRYSTAL_X, p.y - G.CRYSTAL_Y) < 1, `削った割合でひびが増え (${(G.CRYSTAL_CRACKS[2] * 100).toFixed(0)}% で ${st} 本)、HP が 0 になると壊れて通り抜けられる`);
      G.state.crystalHp = hp0 - d; G.state.fragCharge = 0; G.state.frag = 0; G.dropsClear();
    }
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(2);
  }
  // 救難: 耐久が尽きると、積み荷の一部を残骸として落とし、宇宙基地へ引き戻される
  {
    const p = G.player;
    toSurface();
    G.state.cargo = { soil: 40 }; G.state.cargoXp = 40; G.cargoRecount();
    G.state.hp = 3; G.energy.debt = 0; B.step(15);
    check(!B.els.hudRisk.hidden && /積み荷 −\d+/.test(B.els.riskText._t || "") && B.els.riskEdge.classList.contains("r2") && G.riskLevel() === 2,
      `耐久が尽きそうだと、HUD に落とす数「${B.els.riskText._t}」が出て、画面の縁が赤く光る`);
    const soil0 = G.state.mats.soil || 0, b0 = G.broken, pct = G.DROP_PCT, drop = Math.ceil(40 * pct / 100);
    G.state.hp = 0;
    key("s", true); B.step(30); key("s", false);
    check(G.rescue.on && G.broken === b0 && !G.drill.on, "耐久が尽きると救難: 掘れず、操作もできない");
    check(G.hasWreck() && G.wreckCount() === drop && G.cargo.n === 40 - drop && G.bankUi.sosOn, `積み荷の ${pct}% (${drop} 個) をその場に落として残骸になり、SOS が出る`);
    B.step(Math.ceil(60 * G.RESCUE_SEC));
    check(G.atBase() && !G.rescue.on && G.state.mats.soil === soil0 + 40 - drop, `${G.RESCUE_SEC} 秒で宇宙基地に引き戻され、残った積み荷 ${40 - drop} 個は倉庫へ`);
    // 残骸に触れると拾える
    G.state.hp = 60;
    p.x = G.state.wreckX; p.y = G.state.wreckY; B.step(2);
    check(!G.hasWreck() && G.cargo.n === drop && G.state.cargo.soil === drop, `残骸に触れると、落とした ${drop} 個を拾える`);
    // 満杯だと拾えない
    G.state.cargo = { soil: G.cargoCap() }; G.cargoRecount(); G.state.hp = 100;
    { let y = -6000; while (!G.blockAlive(G.w2g(240), G.w2g(y + G.PLAYER_R + 2))) y += 2; p.x = 240; p.y = y; p.angle = Math.PI / 2; }   // まだ掘っていない所 (地面のブロックのすぐ上)
    const b1 = G.broken;
    key("s", true); B.step(60 * 6); key("s", false);   // Lv1 のドリルは威力 1 なので長めに掘る
    B.step(15);
    check(G.broken > b1 && G.cargo.n === G.cargoCap() && !B.els.hudRisk.hidden && B.els.riskText._t === "積み荷が満杯",
      `積み荷が満杯 (${G.cargoCap()} 個) だと、壊しても拾えない (HUD に満杯の札)`);
    // 積み荷の画面: 捨てる (タップ / ハッチへドラッグ)・戻す・拾わない
    const xpOf = k => G.MATS[G.MAT_ID[k]].xp;
    G.state.cargo = { stone: 30, iron: 5 }; G.state.cargoXp = 30 * xpOf("stone") + 5 * xpOf("iron"); G.cargoRecount();
    key("c", true); key("c", false);
    check(G.cargoOpen && G.isPaused() && (B.els.cgmGrid._html || "").includes('data-mat="stone"') && (B.els.cgmGrid._html || "").includes('data-skip="iron"'), "C キーで積み荷の画面が開き、ゲームが止まる (積んでいる素材と、拾わないの切り替え)");
    const xp0 = G.state.cargoXp, cptr = (type, x, extra) => B.fire(type === "pointerdown" ? "cargoOverlay" : "window", type, Object.assign({ pointerId: 2, clientX: x, clientY: 0, preventDefault(){} }, extra));
    cptr("pointerdown", 0, { target: fakeEl(".cg-tile", { mat: "stone" }) }); cptr("pointerup", 0);
    check(!G.state.cargo.stone && G.cargo.n === 5 && G.state.cargoXp === xp0 - 30 * xpOf("stone"), "素材をタップすると、その素材を全部捨てる (その分の経験値も減る)");
    B.fire("cgmUndo", "click", {});
    check(G.state.cargo.stone === 30 && G.cargo.n === 35 && G.state.cargoXp === xp0, "「戻す」で、直前に捨てたものが戻る");
    cptr("pointerdown", 0, { target: fakeEl(".cg-tile", { mat: "iron" }) });
    hitUnderPointer = fakeEl(".cgm-hatch", {});
    cptr("pointermove", 40); cptr("pointerup", 40);
    hitUnderPointer = null;
    check(!G.state.cargo.iron && G.cargo.n === 30, "素材を「捨てる」のハッチへドラッグしても捨てられる");
    B.fire("cgmGrid", "click", { target: fakeEl("[data-skip]", { skip: "stone" }) });
    check(G.state.skip.stone === true && !G.cargoAdd(G.MATS[G.MAT_ID.stone]) && G.cargo.n === 30 && G.cargoAdd(G.MATS[G.MAT_ID.soil]) && G.cargo.n === 31,
      "「拾わない」にした素材は、壊しても積み荷に入らない (ほかの素材は入る)");
    B.fire("cgmGrid", "click", { target: fakeEl("[data-skip]", { skip: "stone" }) });
    check(!G.state.skip.stone, "もう一度押すと、また拾う");
    B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
    check(!G.cargoOpen && !G.isPaused(), "Esc で閉じてゲームに戻る");
    B.fire("cargoBar", "click", {});
    check(G.cargoOpen, "HUD の積み荷のゲージを押しても開く");
    B.fire("cgmClose", "click", {});
    goBase(); B.step(60 * 3);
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
  // 付いている装備をタップすると外れる / 空きの受け口をタップすると、付けられる予備が1つならそれが付く
  ptr("pointerdown", 0, { target: fakeEl(".socket.filled", { slot: "nose" }) }); ptr("pointerup", 0);
  check(G.state.equip.nose === "" && (B.els.eqmInv._html || "").includes('data-key="drill_starter"'), "付いている装備をタップすると外れて予備に入る");
  ptr("pointerdown", 0, { target: fakeEl(".socket", { slot: "nose" }) }); ptr("pointerup", 0);
  check(G.state.equip.nose === "drill_starter", "空きの受け口をタップすると、付けられる予備 (1つ) が付く");
  { const sk = B.els.eqmSockets._html || "", inv = B.els.eqmInv._html || "";
    check((sk.match(/data-slot="wing"/g) || []).length === 2 && G.BOT_SLOTS.every(s => sk.includes(`data-slot="${s}"`)) && sk.includes("<path") && (B.els.eqmBotBay._html || "").includes("/3"),
      "受け口は付く所の形: サブウェポンは左右の翼に2つ・ボットは格納庫に 3 つ (ボット n/3)");
    check(G.SLOTS.bomb.x < -12 && Math.abs(G.SLOTS.bomb.y) < 1, `ボムの台は機体の後ろ、2つのエンジンの間 (x ${G.SLOTS.bomb.x})`);
    check(/class="inv-item locked/.test(inv) && !/class="inv-item locked[^"]*" data-key/.test(inv), "まだ作っていない装備は予備の欄に鍵つきで並ぶ (ドラッグできない)"); }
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

  // 水: 惑星の中心へ向かって流れる (game/water.js)。数は変わらず・必ず止まる・自機には流れ込まない・保存して読み込んでも同じ場所
  {
    const W = G.MAT_ID.water, wet = i => G.ORIG[i] === W && G.DEAD[i] === 0, p = G.player;
    const waterSum = () => { let n = 0, r = 0; for (let i = 0; i < G.NCELL; i++) if (wet(i)){ n++; r += Math.hypot(i % G.D - G.GC + 0.5, ((i / G.D) | 0) - G.GC + 0.5); } return [n, r]; };
    // 中心へ向かう 1 マス (軸の近い方)
    const inward = i => { const dx = i % G.D - G.GC + 0.5, dy = ((i / G.D) | 0) - G.GC + 0.5; return Math.abs(dx) > Math.abs(dy) ? i - Math.sign(dx) : i - Math.sign(dy) * G.D; };
    // 洞窟の水の底 (外側に水が 4 マス以上続く) で、その下 (中心側) に水でないブロックが L 個続くところ
    const outward = i => { const dx = i % G.D - G.GC + 0.5, dy = ((i / G.D) | 0) - G.GC + 0.5; return Math.abs(dx) > Math.abs(dy) ? i + Math.sign(dx) : i + Math.sign(dy) * G.D; };
    const deep = i => { for (let k = 0, j = i; k < 4; k++){ j = outward(j); if (!wet(j)) return false; } return true; };
    const findShaft = (L, skip) => {
      for (let i = 0; i < G.NCELL; i++){
        if (!G.BACK[i] || !wet(i) || skip(i) || !deep(i)) continue;
        const cells = []; let j = i, good = true;
        for (let k = 0; k < L && good; k++){ j = inward(j); good = G.cellAlive(j) && !wet(j) && G.ORIG[j] !== G.MAT_ID.core; cells.push(j); }
        if (good) return [i, cells];
      }
      return [-1, []];
    };
    const far = i => Math.hypot(G.g2w(i % G.D) - p.x, G.g2w((i / G.D) | 0) - p.y) < 600;   // 自機から離れた所で試す
    const [w0, shaft] = findShaft(8, far), bottom = shaft[shaft.length - 1];
    const [n0, r0] = waterSum(), m0 = G.water.moves;
    shaft.forEach(j => G.destroyCell(j));   // 洞窟の下から縦穴を掘る (掘ったのは水ではないブロック)
    for (let f = 0; f < 60 * 3; f++) G.updateWater(1 / 60);
    const [n1, r1] = waterSum();
    check(w0 >= 0 && n1 === n0 && r1 < r0 && wet(bottom) && wet(shaft[0]) && G.water.moves - m0 > shaft.length * 2,
      `洞窟の下に縦穴を掘ると、水が惑星の中心へ向かって流れ込む (3 秒で ${G.water.moves - m0} マス動き、穴の底まで水・水の数 ${n0.toLocaleString()} は変わらない)`);
    // 流れている途中で保存 → 読み込むと、同じ場所に水がある (また流れ出す)
    G.saveState();
    const B5 = boot(); B5.step(1);
    let diff = 0; for (let i = 0; i < G.NCELL; i++) if (wet(i) !== (B5.G.ORIG[i] === W && B5.G.DEAD[i] === 0) || G.cellAlive(i) !== B5.G.cellAlive(i)) diff++;
    check(!diff && B5.G.broken === G.broken, `流れた水は、保存して読み込んでも同じ場所にある (ちがうセル ${diff}・壊した数 ${B5.G.broken} / ${G.broken})`);
    // 惑星のセーブが読めない (生成を変えた) ときは、前の場所に埋まらないよう宇宙基地から出撃し直す
    { const pk = Object.keys(store).find(k => k.startsWith("bish-planet-")), keep = store[pk];
      delete store[pk]; const B6 = boot(); B6.step(1); store[pk] = keep;
      check(Math.hypot(B6.G.player.x - B6.G.BASE_X, B6.G.player.y - B6.G.BASE_Y) < 1 && B6.G.state.lv === G.state.lv, "惑星のセーブが読めない (生成を変えた) ときは、レベルなどはそのままで、宇宙基地から出撃し直す"); }
    let f = 0; for (; f < 60 * 120 && G.water.len; f++) G.updateWater(1 / 60);
    check(!G.water.len && waterSum()[0] === n0, `水はいつか止まる (${(f / 60).toFixed(1)} 秒・止まったあとは何も調べない)`);
    // 自機に重なるセルには流れ込まない。どくと流れ込む
    const [w1, sh2] = findShaft(6, i => far(i) || Math.abs(i % G.D - w0 % G.D) < 30), b2 = sh2[sh2.length - 1];
    sh2.forEach(j => G.destroyCell(j));
    const px = p.x, py = p.y;
    p.x = G.g2w(b2 % G.D) + G.BS / 2; p.y = G.g2w((b2 / G.D) | 0) + G.BS / 2;
    let ov = 0; for (let k = 0; k < 60 * 3; k++){ G.updateWater(1 / 60); ov = Math.max(ov, overlap()); }
    const held = !wet(b2) && wet(sh2[sh2.length - 2]);
    p.x = px; p.y = py;
    for (let k = 0; k < 60; k++) G.updateWater(1 / 60);
    check(w1 >= 0 && held && ov < 0.5 && wet(b2), `自機がいるセルには水が流れ込まない (めり込み ${ov.toFixed(2)})・どくと流れ込む`);
  }
  { const tb = B.els.tabBody._html || "", sc = B.els.shipCard._html || "";
    check(/威力 <b>[\d,]+<\/b>/.test(tb) && !/威力 <b>[\d,]*\./.test(tb) && /掘る力 <b>[\d,]+<\/b>/.test(sc), "威力の表示に小数が無い"); }

  // 右パネルのタブ
  const tabs = B.els.panelTabs._html || "";
  const tabOf = k => new RegExp(`class="ptab[^"]*"[^>]*data-tab="${k}"`).test(B.els.panelTabs._html || "");
  // タブに「そろった」の黄色の印があるか
  const tabDot = (attr, k) => new RegExp(`class="ptab[^"]*"[^>]*${attr}="${k}"[^>]*>(?:(?!</button>)[\\s\\S])*pt-dot`).test(B.els.panelTabs._html || "");
  check(["main", "sub", "bot", "bomb", "hull", "base"].every(tabOf) && (tabs.match(/class="ptab /g) || []).length === 6 && !tabs.includes("倉庫"),
    "右パネルのタブは1列に 6 つ (メイン | サブ | ボット | ボム | 船体 | 基地)。倉庫のタブは無い");
  const tab = k => B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: k }) });
  const craft = k => B.fire("tabBody", "click", { target: fakeEl("[data-craft]", { craft: k }) });
  const upgrade = k => B.fire("tabBody", "click", { target: fakeEl("[data-up]", { up: k }) });
  tab("mats");
  check(G.state.tab === "mats" && (B.els.tabBody._html || "").includes("スターター・ドリル"), "無いタブ (古いセーブの倉庫) はメインのタブとして開く");
  tab("main");
  check((B.els.tabBody._html || "").includes("スターター・ドリル") && (B.els.tabBody._html || "").includes("装備中"), "メインウェポンのタブにスターター・ドリル (装備中)");
  // サブウェポン: 葉 (制作の素材の数) でリーフブレードを作る
  const LEAF = G.EQUIPS.blade_leaf.cost.leaves;
  G.state.mats.leaves = LEAF - 1;
  tab("sub");
  check((B.els.tabBody._html || "").includes("リーフブレード") && /data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || ""), "サブウェポンのタブ: 葉が足りないとリーフブレードは作れない");
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === LEAF - 1, `葉 ${LEAF - 1} 枚では制作できない`);
  G.state.mats.leaves = LEAF + 20;
  leaveBase();   // 数回/秒の更新で「作れる」に変わる
  check(tabDot("data-tab", "sub") && /data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || ""), `葉が ${LEAF} 枚たまるとタブに印が付く。でも宇宙基地の外では制作できない`);
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === LEAF + 20, "宇宙基地の外では、素材がそろっていても制作されない");
  goBase();
  check(G.atBase() && !/data-craft="blade_leaf" disabled/.test(B.els.tabBody._html || ""), "宇宙基地に入港すると制作できる");
  { const tb = B.els.tabBody._html || "", n = Object.keys(G.EQUIPS.blade_leaf.cost).length;
    check((tb.match(/class="mchip /g) || []).length >= n && tb.includes(">葉<") && /class="mchip ok"/.test(tb),
      "素材はチップで見える (大きなアイコン・名前・数)。そろった素材のチップは緑"); }
  craft("blade_leaf");
  check(G.state.owned.blade_leaf && G.state.equip.wing === "blade_leaf" && G.state.mats.leaves === 20, `リーフブレードを制作すると葉を ${LEAF} 枚使い、サブウェポン (両翼) に付く`);
  // 強化: 作った武器はその素材 (葉) で強くなる。宇宙基地でだけ
  {
    const e = G.EQUIPS.blade_leaf, need = e.up[0].leaves, other = Object.keys(e.up[0]).filter(m => m !== "leaves");
    for (const m in e.up[0]) G.state.mats[m] = e.up[0][m];   // 葉と、土の層の素材 (SUB_HARD)
    B.step(15);
    check((B.els.tabBody._html || "").includes('data-up="blade_leaf"') && !/data-up="blade_leaf" disabled/.test(B.els.tabBody._html || ""), `リーフブレードのカードに「強化」(葉 ${need} 枚${other.map(m => `・${G.MATS[G.MAT_ID[m]].name} ${e.up[0][m]}`).join("")})`);
    leaveBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 1 && G.state.mats.leaves === need, "宇宙基地の外では強化できない");
    goBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 2 && G.weaponDmg(e) === e.dmg[1] && Object.keys(e.up[0]).every(m => G.state.mats[m] === 0), `入港して強化すると葉を ${need} 枚使い、Lv2・威力 ${e.dmg[0]} → ${e.dmg[1]}`);
  }
  // 船体の強化: 耐久の上限が増える
  {
    tab("hull");
    const h = G.HULL[1], m0 = G.shipMaxHp();
    for (const m in h.cost) G.state.mats[m] = h.cost[m];
    B.step(15);
    check(tabDot("data-tab", "hull") && (B.els.tabBody._html || "").includes("耐久の上限") && !(B.els.tabBody._html || "").includes("data-fac="),
      "機体のタブ: 素材がそろうと印が付き、効果 (耐久の上限) が見える。基地の施設は混ぜない");
    const hp0 = G.state.hp;
    B.fire("tabBody", "click", { target: fakeEl("[data-hull]", { hull: "1" }) });
    check(G.hullLv() === 2 && G.shipMaxHp() === m0 + h.hp && G.state.hp === hp0 && Object.keys(h.cost).every(m => G.state.mats[m] === 0), `船体を強化すると耐久の上限が ${m0} → ${G.shipMaxHp()} (増えた分は基地でゆっくり回復)`);
    // 積載量: 同じ機体のタブで強化する
    const c = G.CARGO[1], cap0 = G.cargoCap();
    for (const m in c.cost) G.state.mats[m] = c.cost[m];
    B.step(15);
    check(tabDot("data-tab", "hull") && (B.els.tabBody._html || "").includes("積載量") && (B.els.tabBody._html || "").includes('data-cargo="1"'), "機体のタブに積載量。素材がそろうと印が付く");
    B.fire("tabBody", "click", { target: fakeEl("[data-cargo]", { cargo: "1" }) });
    check(G.cargoLv() === 2 && G.cargoCap() === c.cap && Object.keys(c.cost).every(m => G.state.mats[m] === 0), `積載量を強化すると ${cap0} → ${G.cargoCap()} 個まで積める`);
  }
  // 基地の施設: 基地のタブで、修復ドックを強化すると修復が速くなる (宇宙基地でだけ)
  {
    tab("base");
    const f = G.FACILITIES.dock, s0 = G.repairRate(), fac = k => B.fire("tabBody", "click", { target: fakeEl("[data-fac]", { fac: k }) });
    for (const m in f.up[0]) G.state.mats[m] = f.up[0][m];
    B.step(15);
    const tb = B.els.tabBody._html || "";
    check(tabDot("data-tab", "base") && !tabDot("data-tab", "hull") && Object.values(G.FACILITIES).every(x => tb.includes(x.name)) && tb.includes('data-fac="dock"') && !tb.includes("data-hull="),
      `基地のタブに基地の施設 (${Object.values(G.FACILITIES).map(x => x.name).join("・")})。素材がそろうと印が付く`);
    leaveBase(); fac("dock");
    check(G.facLv("dock") === 1, "宇宙基地の外では、基地の施設を強化できない");
    goBase(); fac("dock");
    check(G.facLv("dock") === 2 && G.repairRate() === f.val[1] && G.repairRate() > s0 && Object.keys(f.up[0]).every(m => G.state.mats[m] === 0), `修復ドックを強化すると、1 秒の回復が ${s0} → ${G.repairRate()} に`);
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
  // ボット: 雲 (制作の素材の数) でクラウドボットを作る → 自機が止まっていても、まわりのブロックを壊す
  goBase();
  G.state.mats.cloud = G.EQUIPS.bot_cloud.cost.cloud;
  tab("bot");
  craft("bot_cloud");
  check(G.state.owned.bot_cloud && G.state.equip.bot === "bot_cloud" && G.state.mats.cloud === 0, `クラウドボットを制作すると雲を ${G.EQUIPS.bot_cloud.cost.cloud} 個使い、ボットに付く`);
  {
    const p = G.player;
    let y = -6000; while (G.locationAt(0, y).depth < -0.8) y += 2;
    p.x = 0; p.y = y; p.angle = -Math.PI / 2;
    G.unequipSlot("nose"); G.unequipSlot("wing");   // ボットだけで壊せるか
    G.state.wlv.bot_cloud = 5;   // Lv1 は威力 1 で遅いので、強化したボット (威力 5) で見る (あとで戻す)
    G.state.hp = G.shipMaxHp();
    const b0 = G.broken, m0 = G.cargo.n, d0 = G.drops.items;
    let far = 0;
    for (let f = 0; f < 60 * 8; f++){ B.step(1); far = Math.max(far, Math.hypot(G.bot.x - p.x, G.bot.y - p.y)); }
    const got = G.cargo.n - m0, n = G.broken - b0, lie = G.drops.items - d0;
    check(G.bot.active && n > 3 && got + lie === n, `クラウドボットが自機のまわりのブロックを壊す (8秒で ${n} 個・拾った ${got} 個・落ちている ${lie} 個)`);
    check(G.bot.target < 0 || G.MAT_AR[G.ORIG[G.bot.target]] < G.weaponDmg(G.EQUIPS.bot_cloud), "ボットは威力が装甲に届かない硬いブロックを狙わない");
    check(far < G.EQUIPS.bot_cloud.range * 1.6, `ボットは自機から離れすぎない (最大 ${far.toFixed(0)})`);
    // ボットの攻撃は耐久を使わない (時間で減る分を除くため、ボットだけを動かす)
    {
      G.state.hp = 50; G.energy.debt = 0; G.energy.work = 0;
      const b1 = G.broken;
      for (let f = 0; f < 60 * 4; f++) G.updateBot(1 / 60, B.now() + f * 16);
      check(G.broken > b1 && G.state.hp === 50 && G.energy.debt === 0 && G.energy.work === 0, `ボットの攻撃は自機の耐久を使わない (「掘っている」に数えない。4秒で ${G.broken - b1} 個壊して 耐久 ${G.state.hp} / 50)`);
      G.state.hp = G.shipMaxHp();
    }
    // ボットは 3 体まで: 受け口は bot / bot2 / bot3。同じ装備は1つにしか付かない。2体を付けると、同じブロックは狙わない
    {
      check(G.BOT_SLOTS.length === 3 && G.BOT_SLOTS.every(s => G.SLOTS[s].type === "bot") && G.bots.length === 3, "ボットの受け口は 3 つ (受け口ごとに1体が飛ぶ)");
      G.equipItem("bot_cloud", "bot2");
      check(G.state.equip.bot2 === "bot_cloud" && !G.state.equip.bot, "同じボットは1つの受け口にしか付かない (付け替えると前の受け口は空く)");
      G.EQUIPS.bot_test = Object.assign({}, G.EQUIPS.bot_cloud, { key: "bot_test", name: "試験ボット", cost: null });
      G.state.owned.bot_test = true; G.state.wlv.bot_test = 5;
      G.equipItem("bot_test");   // 空いている受け口 (bot) へ
      let both = 0, same = 0;
      for (let f = 0; f < 60 * 4; f++){
        B.step(1);
        const a = G.bots[0], b = G.bots[1];
        if (a.active && b.active) both++;
        if (a.target >= 0 && a.target === b.target) same++;
      }
      check(G.state.equip.bot === "bot_test" && G.state.equip.bot2 === "bot_cloud" && both > 200 && same === 0, "ボットを 2 体付けると 2 体とも飛び、同じブロックは狙わない");
      G.unequipSlot("bot"); delete G.EQUIPS.bot_test; delete G.state.owned.bot_test; delete G.state.wlv.bot_test;
      G.equipItem("bot_cloud", "bot"); B.step(1);
      check(G.bots[0].active && !G.bots[1].active && !G.bots[2].active, "外したボットは飛ばなくなる");
    }
    G.state.wlv.bot_cloud = 1;
    G.equipItem("drill_starter"); G.equipItem("blade_leaf");
  }
  // ボム: 泥 (制作の素材の数) で泥爆弾を作る → 定期的にボムをまき、落ちた所のブロックを壊す。宇宙基地の中ではまかない
  goBase();
  G.state.mats.mud = G.EQUIPS.bomb_mud.cost.mud;
  tab("bomb");
  check((B.els.tabBody._html || "").includes("泥爆弾"), "ボムのタブに泥爆弾");
  craft("bomb_mud");
  check(G.state.owned.bomb_mud && G.state.equip.bomb === "bomb_mud" && G.state.mats.mud === 0, `泥爆弾を制作すると泥を ${G.EQUIPS.bomb_mud.cost.mud} 個使い、ボムに付く`);
  {
    const p = G.player, e = G.EQUIPS.bomb_mud, B0 = G.bomb;
    for (let f = 0; f < 60 * 3; f++) B.step(1);
    check(B0.n === 0, "宇宙基地の中ではボムをまかない");
    const bx = 700; let y = -6000; while (G.locationAt(bx, y).depth < -0.8 && !G.blockAlive(G.w2g(bx), G.w2g(y))) y += 2;   // ほかの点検が掘っていない地面
    p.x = bx; p.y = y - 30; p.angle = Math.PI / 2;
    G.unequipSlot("nose"); G.unequipSlot("wing"); G.unequipSlot("bot");   // ボムだけで壊せるか
    G.state.wlv.bomb_mud = 6;   // Lv1 は威力 1 で壊せないので、強化した泥爆弾 (威力 12) で見る (あとで戻す)
    B.step(2);   // 基地を出たことにする
    G.state.hp = G.shipMaxHp(); G.energy.debt = 0; G.energy.work = 0;
    const b0 = G.broken, n0 = B0.total, hp0 = G.state.hp;
    let most = 0;
    for (let f = 0; f < 60 * 6; f++){ G.updateBomb(1 / 60, 800000 + f * 16.7); most = Math.max(most, B0.n); }
    const booms = B0.total - n0, n = G.broken - b0;
    check(booms >= 4 && n > 0 && most <= G.BOMB_MAX, `泥爆弾は 1 秒に ${e.hz} 個まき、落ちた所で爆発してブロックを壊す (6秒で ${booms} 回爆発・${n} 個壊した)`);
    check(G.energy.work > 0 && G.state.hp === hp0 && G.energy.debt === 0, `ブロックに当てた爆発は「掘っている」に数える (爆発の数で耐久を使わない: ${booms} 回で 耐久 ${hp0 - G.state.hp})`);
    G.state.hp = 0;
    const n1 = B0.total;
    for (let f = 0; f < 60 * 3; f++) G.updateBomb(1 / 60, 900000 + f * 16.7);
    check(B0.n === 0 && B0.total - n1 <= G.BOMB_MAX, "耐久が尽きていたらボムをまかない");
    G.state.hp = G.shipMaxHp(); G.state.wlv.bomb_mud = 1;
    G.equipItem("drill_starter"); G.equipItem("blade_leaf"); G.equipItem("bot_cloud");
  }
  /* 耐久の減る速さは、武器をいくつ付けても・強化しても同じ (ユーザーの指示: 装備するほど・強くするほど減りが速いのはストレス)
     ドリルだけ (Lv 1) と、ドリル (覚醒あり)・ブレード・ボムを全部強くして付けたのとで、同じ秒だけ地面へ掘り進んで比べる */
  {
    const p = G.player, T = 4, per = G.ENERGY_TIME + G.ENERGY_WORK, W = G.state.wlv, w0 = Object.assign({}, W);
    const dig = x => {
      let y = -6000; while (G.locationAt(x, y).depth < -0.8 && !G.blockAlive(G.w2g(x), G.w2g(y))) y += 2;   // ほかの点検が掘っていない地面
      p.x = x; p.y = y - 16; p.angle = Math.PI / 2; B.step(2);
      G.state.hp = G.shipMaxHp(); G.energy.debt = 0; G.energy.work = 0;
      const hp0 = G.state.hp, b0 = G.broken;
      key("s", true); B.step(60 * T); key("s", false);
      return [hp0 - G.state.hp, G.broken - b0];
    };
    G.unequipSlot("wing"); G.unequipSlot("bomb"); G.unequipSlot("bot"); W.drill_starter = 1;
    const [one, b1] = dig(-700);
    W.drill_starter = G.EQUIPS.drill_starter.dmg.length; W.blade_leaf = G.EQUIPS.blade_leaf.dmg.length; W.bomb_mud = G.EQUIPS.bomb_mud.dmg.length;
    G.equipItem("blade_leaf"); G.equipItem("bomb_mud");
    const [all, b2] = dig(-1200);
    check(one > T * G.ENERGY_TIME + 1 && one <= Math.ceil(T * per) + 1, `掘っている間は 1 秒に ${per} ずつ耐久が減る (ドリル Lv 1 だけで ${T} 秒: ${one}・${b1} 個壊した)`);
    check(all <= Math.ceil(T * per) + 1 && all <= one + 1 && b2 > b1, `武器を全部付けて強くしても減る速さは同じ (${T} 秒: ${all}・${b2} 個壊した)`);
    for (const k in W) if (!(k in w0)) delete W[k];
    Object.assign(W, w0);
    G.equipItem("bot_cloud"); G.state.hp = G.shipMaxHp(); G.dropsClear();
  }
  // 覚醒: 強化の段が 10 の倍数に届くごとに 1 つ。ドリル = 攻撃速度 / ブレード = 刃の大きさ / ボット = 大きな雷 / ボム = まく数
  {
    const E = G.EQUIPS, d = E.drill_starter, bl = E.blade_leaf, bt = E.bot_cloud, bm = E.bomb_mud, A = G.AWAKE_EVERY;
    check(A === 10 && G.weaponAwake(d, 9) === 0 && G.weaponAwake(d, 10) === 1 && G.weaponAwake(d, 100) === 10 && [d, bl, bt, bm].every(e => G.weaponMaxLv(e) === 100 && G.weaponMaxAwake(e) === 10),
      `4つの武器は Lv100 まで育ち、Lv${A} ごとに覚醒が 1 つ (最大 ${G.weaponMaxAwake(d)})`);
    check(G.weaponStat(d, "hz", 9) === d.hz && G.weaponStat(d, "hz", 10) === d.hz + 1 && G.weaponStat(d, "hz", 100) === d.hz + 10 && G.weaponDps(d, 10) === d.dmg[9] * (d.hz + 1),
      `ドリルの覚醒: 攻撃速度 ${d.hz} → ${G.weaponStat(d, "hz", 10)} → … ${G.weaponStat(d, "hz", 100)} 回/秒 (掘る力にも入る)`);
    // ブレード: 刃が大きくなる (当たりの円と絵)
    {
      const keep = G.state.wlv.blade_leaf;
      G.state.wlv.blade_leaf = 10; G.updateBlade(1 / 60, 990000);
      const big = G.blade.size, r = G.weaponStat(bl, "radius");
      G.state.wlv.blade_leaf = keep; G.updateBlade(1 / 60, 990016);
      check(r > bl.radius && Math.abs(big - r / bl.radius) < 1e-9 && G.blade.size === 1, `ブレードの覚醒: 刃の円の半径 ${bl.radius} → ${r} (絵も ${G.awakeText(bl, 10)})`);
    }
    // ボム: 1 度にまく数が増える
    {
      const p = G.player, B0 = G.bomb, keep = G.state.wlv.bomb_mud, got = {};
      p.x = G.BASE_X + G.BASE_HALF_W + 400; p.y = G.BASE_Y; B.step(2);   // 基地の外 (空中)
      G.state.hp = G.shipMaxHp();
      for (const lv of [1, 10]){
        G.state.wlv.bomb_mud = lv; G.bombsClear(); B0.cd = 0;
        G.updateBomb(1 / 60, 995000 + lv);
        got[lv] = B0.n;
      }
      G.bombsClear(); G.state.wlv.bomb_mud = keep;
      check(got[1] === 1 && got[10] === 1 + bm.awake.per && got[10] === G.weaponStat(bm, "count", 10), `ボムの覚醒: 1 度にまく数 ${got[1]} → ${got[10]}`);
    }
    // ボット: ふだんの雷とは別に、空から大きな雷を落とす (耐久は使わない)。本数は覚醒の数
    {
      const p = G.player, keep = G.state.wlv.bot_cloud, T = G.thunder;
      const bx = -900; let y = -6000; while (G.locationAt(bx, y).depth < -0.8 && !G.blockAlive(G.w2g(bx), G.w2g(y))) y += 2;
      p.x = bx; p.y = y - 30; B.step(2);
      G.unequipSlot("nose"); G.unequipSlot("wing"); G.unequipSlot("bomb");
      G.state.wlv.bot_cloud = 9;
      G.state.hp = 50; G.energy.debt = 0;
      let t0 = T.total;
      for (let f = 0; f < 60 * 4; f++) G.updateBot(1 / 60, 1000000 + f * 16.7);
      const none = T.total - t0;
      G.state.wlv.bot_cloud = 10;
      t0 = T.total; const b0 = G.broken;
      for (let f = 0; f < 60 * 4; f++) G.updateBot(1 / 60, 1100000 + f * 16.7);
      const got = T.total - t0;
      check(none === 0 && got >= 2 && G.broken > b0 && G.state.hp === 50 && G.energy.debt === 0,
        `ボットの覚醒: 大きな雷を ${bt.boltCd} 秒ごとに ${G.weaponStat(bt, "bolts", 10)} 本 (覚醒前 ${none} 本 → 4秒で ${got} 本。耐久は使わない)`);
      G.state.wlv.bot_cloud = keep; G.state.hp = G.shipMaxHp();
      G.equipItem("drill_starter"); G.equipItem("blade_leaf"); G.equipItem("bomb_mud");
    }
    // 強化のカードの覚醒メーター: 次の強化で覚醒するときは効果を出し、強化すると覚醒してカードが光る
    {
      const keep = G.state.wlv.drill_starter, mats = Object.assign({}, G.state.mats), tab0 = G.state.tab;
      G.state.wlv.drill_starter = 9;
      goBase();
      const c = G.upCost("drill_starter"), frag0 = G.state.frag;
      G.state.frag = c[G.FRAG_KEY] || 0;
      tab("bomb"); tab("main");
      const h0 = B.els.tabBody._html || "";
      check(Object.keys(c).join() === G.FRAG_KEY && c[G.FRAG_KEY] === G.AWAKE_FRAG[0] && h0.includes("フラグメント") && !/data-up="drill_starter" disabled/.test(h0),
        `覚醒する段 (Lv9 → 10) の強化は、フラグメント ${G.AWAKE_FRAG[0]} だけで払う (覚醒 1〜10: ${G.AWAKE_FRAG.join(" / ")})`);
      const pips = ((h0.match(/<span class="ua-pips">([\s\S]*?)<\/span>/) || [])[1] || "").match(/<i /g) || [];
      check(h0.includes("uc-awk") && pips.length === A && /up-card[^"]*\bwake\b/.test(h0) && h0.includes("攻撃速度") && h0.includes("覚醒<b>0</b>"),
        `強化のカードに覚醒メーター (${pips.length} マス)。次の強化で覚醒するときは「攻撃速度 ${G.awakeText(d, 9)} → ${G.awakeText(d, 10)}」`);
      upgrade("drill_starter");
      const h1 = B.els.tabBody._html || "";
      tab("bomb"); tab("main");
      const h2 = B.els.tabBody._html || "";
      check(G.weaponLv(d) === 10 && G.weaponAwake(d) === 1 && G.state.frag === 0 && h1.includes("awoke") && h1.includes("覚醒<b>1</b>") && !h2.includes("awoke") && !/up-card[^"]*\bwake\b/.test(h2),
        "Lv10 に強化するとフラグメントを使って覚醒 1 になり、カードが1回だけ光る");
      check(/uc-eff awk got">攻撃速度 <b>/.test(h2) && h2.includes(G.awakeText(d, 10)), `覚醒したら、その効果をカードにいつも出す (攻撃速度 ${G.awakeText(d, 10)})`);
      G.state.wlv.drill_starter = keep; G.state.mats = mats; G.state.frag = frag0;
      tab(tab0 === "main" ? "bomb" : "main"); tab(tab0);
    }
  }
  check(hpNotInt() === 0, "ブレードとボットとボムのあとも、ブロックの HP は整数のまま");
  // 掘ったときの明るさの更新 (relightAround) が、全部を計算し直した値と同じ (ずれるとボットが掘った穴の縁を狙えない)
  {
    const inc = G.LIGHT.slice();
    G.computeLight();
    let diff = 0;
    for (let i = 0; i < G.NCELL; i++) if (inc[i] !== G.LIGHT[i]) diff++;
    check(diff === 0, `掘った穴の縁の明るさは、計算し直した値と同じ (ちがうセル ${diff})`);
  }
  // 宇宙基地の倉庫: 区画ごとに、倉庫の数に応じた木箱が積まれる (使うと減る)
  {
    const j = G.MAT_LIST.findIndex(m => m.key === "stone");
    G.state.found.stone = true; G.state.mats.stone = 0;
    G.player.x = G.BASE_X; G.player.y = G.BASE_Y; G.draw(300000);
    const c0 = G.whShown[j];
    G.state.mats.stone = 120; G.draw(300100);
    const c1 = G.whShown[j];
    G.state.mats.stone = 5; G.draw(300200);
    check(c0 === 0 && c1 === G.whCount(120) && c1 >= 5 && G.whShown[j] === G.whCount(5) && G.WH_TIERS.length === G.WH_PILE_N,
      `倉庫の石の区画: 0 個 → 120 個で素材のアイコンの山 ${c1} 個 → 使って 5 個に減ると ${G.whCount(5)} 個 (最大 ${G.WH_PILE_N} 個)`);
    // 入港すると、積み荷の素材がそれぞれの区画へ吸い込まれる (個数が多いほどたくさん飛ぶ・枠を超えない)
    const F = G.whFly, t0 = F.total, keep = Object.assign({}, G.state.cargo), keepXp = G.state.cargoXp, mats0 = Object.assign({}, G.state.mats);
    G.player.x = G.BASE_X + G.BASE_HALF_W + 300; B.step(15);
    G.state.cargo = { stone: 3, soil: 400, iron: 30 }; G.cargoRecount();
    G.player.x = G.BASE_X; G.player.y = G.BASE_Y; B.step(2);
    const flew = F.total - t0, bays = new Set();
    for (let f = 0; f < F.on.length; f++) if (F.on[f]) bays.add(F.bay[f]);
    const want = ["stone", "soil", "iron"].map(k => G.MAT_LIST.findIndex(m => m.key === k));
    check(flew >= 15 && flew <= F.on.length && want.every(j => bays.has(j)) && want.every(j => G.whArrive[j] > 0),
      `入港すると積み荷の素材 (${flew} 個) が、それぞれの倉庫の区画へ吸い込まれていく`);
    for (let f = 0; f < 60 * 4; f++) B.step(1);
    check(F.n === 0, "吸い込まれた素材は数秒で区画に届き終わる");
    G.state.mats = mats0; G.state.cargo = keep; G.state.cargoXp = keepXp; G.cargoRecount();
  }
  // 壊したブロックの素材は飛び散る (近く・ときどき遠く)。止まると山にまとまる。吸引範囲の中だけ吸い寄せ、満杯なら残る。保存しても残る
  {
    const p = G.player, Dr = G.drops, px = p.x, py = p.y, keepCargo = Object.assign({}, G.state.cargo), keepXp = G.state.cargoXp;
    const soil = G.MAT_ID.soil, R = G.dropMagR();
    const each = fn => { for (let i = 0; i < G.DROP_MAX; i++) if (Dr.st[i]) fn(i); };
    // 平らな地面のすぐ上で壊れたことにする (左右 3 マスが地面で、その上 5 マスが空いている所を探す)
    const A = G.blockAlive, flat = (gx, gy) => { for (let k = -3; k <= 3; k++){ if (!A(gx + k, gy + 1)) return false; for (let j = 0; j < 5; j++) if (A(gx + k, gy - j)) return false; } return true; };
    let fx = 0, fy = 0;
    for (let gx = G.w2g(-3000); gx < G.w2g(3000) && !fy; gx++) for (let gy = G.w2g(-4800); gy < G.w2g(-2000); gy++) if (flat(gx, gy)){ fx = gx; fy = gy; break; }
    G.dropsClear();
    const sx = G.g2w(fx) + G.BS / 2, sy = G.g2w(fy) + G.BS / 2, N = 200;
    p.x = sx; p.y = sy - 600;   // 自機は離れた所 (吸い寄せない)
    for (let k = 0; k < N; k++) G.spawnDrop(sx, sy, soil, 500000);
    for (let f = 0; f < 60 * 6; f++) G.updateDrops(1 / 60, 500000 + f * 16.7);
    let near = 0, far = 0, rest = 0, maxD = 0, sunk = 0;
    each(i => {
      const d = Math.hypot(Dr.x[i] - sx, Dr.y[i] - sy), c = Dr.cnt[i];
      maxD = Math.max(maxD, d);
      if (d < 72) near += c; else if (d > 96) far += c;
      if (Dr.st[i] === 2) rest += c;
      if (G.blockAlive(G.w2g(Dr.x[i]), G.w2g(Dr.y[i]))) sunk++;
    });
    check(fy && Dr.items === N && near > N * 0.3 && far > N * 0.1 && maxD < 600 && rest > N * 0.8 && !sunk,
      `素材が飛び散る: ${N} 個のうち 近く ${near}・遠く ${far} (最大 ${maxD.toFixed(0)})・地面に落ちて止まった ${rest}・ブロックに埋まらない`);
    check(Dr.n < N / 2 && Dr.actN === 0, `止まると近くの同じ素材は山にまとまる: ${N} 個 → ${Dr.n} 山 (動いているもの ${Dr.actN})`);
    // 満杯だと吸い寄せない (残る)
    G.state.cargo = { stone: G.cargoCap() }; G.cargoRecount();
    let ai = -1; each(i => { if (ai < 0) ai = i; });
    p.x = Dr.x[ai]; p.y = Dr.y[ai] - 10;
    for (let f = 0; f < 30; f++) G.updateDrops(1 / 60, 510000 + f * 16.7);
    check(Dr.items === N && G.cargo.n === G.cargoCap(), "積み荷が満杯のときは拾わず、その場に残る");
    // 保存して読み込んでも残る (詰めたバイナリ)
    const n0 = Dr.n;
    G.saveState(); const bytes = G.state.drops.length; G.dropsLoad();
    check(Dr.items === N && Dr.n === n0 && typeof G.state.drops === "string", `落ちている素材は保存して読み込んでも残る (${N} 個・${n0} 山 = ${bytes} 文字)`);
    for (let f = 0; f < 60; f++) G.updateDrops(1 / 60, 515000 + f * 16.7);
    // 吸引範囲の外は吸い寄せない
    G.state.cargo = {}; G.state.cargoXp = 0; G.cargoRecount();
    p.x = sx + R * 2.5 + 160; p.y = sy - R * 2;
    for (let f = 0; f < 30; f++) G.updateDrops(1 / 60, 518000 + f * 16.7);
    check(Dr.items === N && G.cargo.n === 0, `吸引範囲 (${R}) の外にあるものは吸い寄せない`);
    // 吸い寄せ始めたあと、自機が範囲の外へ離れる (高速移動で振り切る) と、吸引が切れてその場に落ちる
    {
      const i = G.spawnDrop(sx, sy - 300, G.MAT_ID.iron, 400000, 1);   // (地面の山から離れた空中で)
      Dr.vx[i] = Dr.vy[i] = 0;
      p.x = Dr.x[i] + R * 0.6; p.y = Dr.y[i];
      G.updateDrops(1 / 60, 519000);
      const pulled = Dr.st[i] === 3;
      p.x += R * 3;   // 振り切る
      G.updateDrops(1 / 60, 519017);
      const dropped = Dr.st[i] === 1;
      for (let f = 0; f < 60 * 6; f++) G.updateDrops(1 / 60, 519034 + f * 16.7);
      check(pulled && dropped && Dr.st[i] === 2 && !G.state.cargo.iron && Dr.items === N + 1,
        `吸い寄せている途中で自機が吸引範囲 × ${G.DROP_MAG_KEEP} より離れると、吸引が切れてその場に落ちる (無限には吸い寄せない)`);
    }
    // 空きがあれば、近づくと吸い寄せて拾う (山は積めるだけ。積みきれない分は落ちる)
    const it0 = Dr.items;
    for (let f = 0; f < 60 * 4; f++){ p.x = sx + Math.sin(f / 25) * 160; p.y = sy; G.updateDrops(1 / 60, 520000 + f * 16.7); }
    const got = it0 - Dr.items, soilGot = G.state.cargo.soil || 0;
    check(got >= Math.min(N * 0.5, G.cargoCap()) && G.cargo.n === got && G.state.cargoXp === soilGot * G.MATS[soil].xp + (G.state.cargo.iron || 0) * G.MATS[G.MAT_ID.iron].xp,
      `近づくと吸い寄せて拾う: ${got} 個が積み荷に入る (経験値も)`);
    {
      G.dropsClear(); G.state.cargo = { stone: G.cargoCap() - 3 }; G.cargoRecount();
      const i = G.spawnDrop(sx, sy - 10, soil, 400000, 10);
      Dr.vx[i] = Dr.vy[i] = 0; p.x = Dr.x[i]; p.y = Dr.y[i];
      for (let f = 0; f < 5; f++) G.updateDrops(1 / 60, 530000 + f * 16.7);
      check(G.state.cargo.soil === 3 && Dr.items === 7 && Dr.st[i] === 1, "10 個の山に触れても、積めるのは空きの 3 個まで。残り 7 個はその場に落ちる");
    }
    // 乗っていたブロックを壊すと、また落ちる
    {
      G.dropsClear(); G.state.cargo = {}; G.cargoRecount();
      p.x = sx; p.y = sy - 600;
      const i = G.spawnDrop(sx, sy, G.MAT_ID.iron, 400000, 1);   // (壊したブロックから出る素材とまとまらないように、ちがう素材で)
      Dr.vx[i] = 0; Dr.vy[i] = 60;
      for (let f = 0; f < 60 * 2; f++) G.updateDrops(1 / 60, 540000 + f * 16.7);
      const y0 = Dr.y[i], restBefore = Dr.st[i] === 2;
      G.damageBlock((fy + 1) * G.D + fx, 1e6, 541000);
      const woke = Dr.st[i] === 1;
      for (let f = 0; f < 60 * 2; f++) G.updateDrops(1 / 60, 542000 + f * 16.7);
      check(restBefore && woke && Dr.y[i] > y0 + G.BS * 0.5, `止まっていた素材は、乗っていたブロックを壊すと、また落ちる (${(Dr.y[i] - y0).toFixed(0)} 下へ)`);
    }
    // 描く (1つ = 描画命令 1〜2 回。山は後ろにもう1つ)
    G.dropsClear();
    for (let k = 0; k < 40; k++){ const i = G.spawnDrop(sx + k * 4 - 80, sy - 40, soil, 0, 1 + (k % 3)); }
    G.setZoom(1.1); p.x = sx; p.y = sy; G.drawDrops(530000);
    G.dropArt[soil].ready = true;   // (Node では画像が読み込まれないので、焼けたことにする)
    const c0 = B.calls.n; G.drawDrops(530016); const nc = B.calls.n - c0;
    check(G.perf.drops >= 40 && nc <= G.perf.drops + 4, `飛び散った素材を描く: ${G.perf.drops} 枚・描画命令 ${nc} 回`);
    G.dropsClear();
    G.state.cargo = keepCargo; G.state.cargoXp = keepXp; G.cargoRecount(); p.x = px; p.y = py;
  }
  // 装備モーダル: 3つの受け口
  key("e", true); key("e", false);
  check(["nose", "wing", "bot", "bomb"].every(s => (B.els.eqmSockets._html || "").includes(`data-slot="${s}"`)), "装備モーダルにメインウェポン・サブウェポン・ボット・ボムの受け口が出る");
  B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
  // 作った装備は保存して読み込んでも残る
  B.fire("window", "pagehide", {});
  { const B4 = boot(); B4.step(1); const s4 = B4.G.state; check(s4.owned.blade_leaf && s4.owned.bot_cloud && s4.equip.wing === "blade_leaf" && s4.equip.bot === "bot_cloud" && s4.owned.bomb_mud && s4.equip.bomb === "bomb_mud" && s4.tab === "bomb" && s4.wlv.blade_leaf === 2 && s4.hullLv === 2 && s4.cargoLv === 2 && s4.fac.dock === 2 && B4.G.cargo.n === G.cargo.n,
    "作った装備・強化の段・船体・積載量・基地の施設・積み荷・タブは、保存して読み込んでも残る"); }

  /* ----- フラグメント (大水晶を削ると出る通貨)。削り放題にならないよう「共鳴」を通す (data/station.js の FRAG_*) ----- */
  {
    const p = G.player, S = G.state, e = G.EQUIPS.drill_starter;
    G.equipItem("drill_starter");
    goBase();
    S.frag = 0; S.fragCharge = 0; S.hp = G.shipMaxHp();
    const hit2 = () => { p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y + 60; p.angle = -Math.PI / 2; key("w", true); B.step(60 * 2); key("w", false); };
    const c0 = G.crystal.total, dn0 = G.crystal.denied, hp1 = S.crystalHp; hit2();
    check(G.crystal.total === c0 && G.crystal.denied - dn0 > 5 && S.crystalHp === hp1 && S.frag === 0,
      `共鳴が無ければ、大水晶は削れず (${G.crystal.denied - dn0} 回当てて HP そのまま)、フラグメントも出ない`);
    S.cargo = { soil: 30, grass: 12 }; G.cargoRecount();
    leaveBase(); goBase();
    const ch = S.fragCharge;
    check(ch === 42, `積み荷を持ち帰ると、持ち帰った数だけ共鳴が溜まる (42 個 → 共鳴 ${ch})`);
    const want = Math.floor(ch / G.FRAG_COST), n0 = G.crystal.fragN, t0 = G.crystal.total;
    G.dropsClear();
    hit2(); hit2();
    const frags = () => { let n = 0; for (let i = 0; i < G.DROP_MAX; i++) if (G.drops.st[i] && G.drops.m[i] === G.DROP_FRAG) n += G.drops.cnt[i]; return n; };
    check(G.crystal.fragN - n0 === want && G.crystal.total - t0 === want && S.fragCharge === ch - want * G.FRAG_COST,
      `当てた 1 回ごとに共鳴を ${G.FRAG_COST} 使って削れ、フラグメントが 1 つ出る: 共鳴 ${ch} → ${want} 回だけ削れる (残りの共鳴 ${S.fragCharge})。尽きたら削れない`);
    // 出たフラグメントは飛び散り、基地の中に浮かんで止まる (基地の外へは出ない)。拾うと持ち物 (state.frag) に入る。積み荷には入らない
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(60 * 3);
    let inBase = true;
    for (let i = 0; i < G.DROP_MAX; i++) if (G.drops.st[i] && G.drops.m[i] === G.DROP_FRAG && !G.insideBase(G.drops.x[i], G.drops.y[i])) inBase = false;
    const lying = frags() + S.frag, cargo0 = G.cargo.n;
    for (let k = 0; k < 40 && frags() > 0; k++){
      for (let i = 0; i < G.DROP_MAX; i++) if (G.drops.st[i] && G.drops.m[i] === G.DROP_FRAG){ p.x = G.drops.x[i]; p.y = G.drops.y[i] + 30; break; }
      B.step(30);
    }
    check(inBase && lying === want && frags() === 0 && S.frag === want && G.cargo.n === cargo0 && Number.isInteger(S.frag),
      `フラグメント ${want} 個は素材と同じように飛び散って基地の中に浮かび、近づくと吸い寄せて拾える (持ち物 ${S.frag}・積み荷は ${cargo0} のまま)`);
    // 威力によらず 1 回で 1 つ (強い武器で一気に増えない)
    S.fragCharge = 30; const f0 = G.crystal.fragN;
    G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 100000, 600000, {}, e);
    check(G.crystal.fragN === f0 + 1 && S.fragCharge === 30 - G.FRAG_COST, "威力によらず、1 回当てて出るのは 1 つ");
    // 落ちているフラグメントは保存して読み込んでも残る
    G.saveState(); G.dropsLoad();
    check(frags() === 1, "落ちているフラグメントは保存して読み込んでも残る");
    G.fragChargeAdd(1e9);
    check(S.fragCharge === G.FRAG_CHARGE_MAX, `共鳴は ${G.FRAG_CHARGE_MAX} まで (溜め込んで一気に、ができない)`);
    S.fragCharge = 0; S.crystalHp = G.CRYSTAL_HP; G.dropsClear();
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(2); G.saveState();
  }

  /* ----- サブ機: フラグメントで買う (4 機まで)・装備を分け合う・自分で 採掘 → 帰還 → 修復 をくり返す (game/sub.js) -----
     サブ機は何分も掘り続けて地形を大きく変えるので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store);
    const B = boot(), G = B.G;
    B.fire("startBtn", "click", {}); B.step(2);
    const goBase = () => { G.player.x = G.BASE_X; G.player.y = G.BASE_Y; B.step(15); };
    const leaveBase = () => { G.player.x = G.BASE_X + G.BASE_HALF_W + 300; G.player.y = G.BASE_Y; B.step(15); };
    const p = G.player, S = G.state, M = G.SUB_M, W = S.wlv, C0 = G.SUB_COSTS[0];
    const sub = G.subs[0];
    // 買う: 宇宙基地でだけ・フラグメントが足りるときだけ
    check(G.SUB_MAX === 4 && G.SUB_COSTS.join() === "1000,10000,30000,60000", `サブ機は 4 機まで (値段 ${G.SUB_COSTS.map(c => c.toLocaleString()).join(" / ")})`);
    S.frag = C0 - 1; goBase();
    check(!G.canBuySub() && !G.subBuy(), `フラグメントが ${C0.toLocaleString()} に足りなければ買えない`);
    S.frag = C0 + 7; leaveBase();
    check(!G.subBuy() && !G.subCount(), "サブ機は宇宙基地でしか買えない");
    goBase(); B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: "base" }) });
    const baseHtml = B.els.tabBody._html || "";
    B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: "hull" }) });
    const hullHtml = B.els.tabBody._html || "";
    check(hullHtml.includes("data-subbuy") && !baseHtml.includes("data-subbuy") && hullHtml.includes("data-hull"), "サブ機の「購入」は右パネルの機体のタブにある (基地のタブには無い)");
    B.fire("tabBody", "click", { target: fakeEl("[data-subbuy]", { subbuy: "1" }) });
    B.step(2);
    const Sb = S.subs[0];
    check(G.subCount() === 1 && S.frag === 7 && sub.mode === M.DOCK && Math.hypot(sub.x - sub.padX, sub.y - sub.padY) < 1 && Sb.hp === G.subMaxHp(),
      `サブ機を ${C0.toLocaleString()} フラグメントで買うと、基地の発着台に満タン (耐久 ${Sb.hp}) で来る`);
    check(G.subNextCost() === G.SUB_COSTS[1] && (B.els.tabBody._html || "").includes("data-subequip=\"0\"") && (B.els.tabBody._html || "").includes(`/${G.fmt(G.SUB_COSTS[1])}<`),
      `機体のタブに買ったサブ機 (様子・装備) と、次の 1 機 (${G.SUB_COSTS[1].toLocaleString()})`);
    check(G.subs.every(s => !G.NAV_WALL[G.w2g(s.padY) * G.D + G.w2g(s.padX)] && G.insideBase(s.padX, s.padY)) && new Set(G.subs.map(s => s.padX)).size === 4
      && G.NAV_WALL[G.w2g(G.BASE_Y + G.BASE_TOP + 8) * G.D + G.w2g(G.BASE_X)] && !G.NAV_WALL[G.w2g(G.BASE_Y + G.BASE_BOT - 8) * G.D + G.w2g(G.BASE_X)],
      "4 機の発着台は基地の中に横に並ぶ・道さがしは基地の壁を通らない (門は通れる)");
    // 武器が無いと出撃しない
    B.step(60 * 3);
    check(sub.mode === M.DOCK && G.subStatus(sub) === "idle", "武器を付けていないサブ機は、基地で待つ");
    // 装備を分け合う: 1 つの装備はどれか1つの機体にだけ付く
    G.equipItem("blade_leaf"); G.equipItem("bot_cloud");
    const okEq = G.equipItem("drill_starter", "nose", Sb.equip);
    check(okEq && Sb.equip.nose === "drill_starter" && S.equip.nose === "" && G.onSub("drill_starter") === 1 && !G.isEquipped("drill_starter") && !G.spareEquips().includes("drill_starter"),
      "サブ機にドリルを付けると、自機からは外れる (予備にも出ない)");
    G.equipItem("drill_starter");
    check(S.equip.nose === "drill_starter" && Sb.equip.nose === "", "自機に付け直すと、サブ機からは外れる");
    // 装備モーダル: 自機 | サブ1 の切り替え
    G.setEquipModal(true, 0);
    check(!B.els.eqmWho.hidden && (B.els.eqmWho._h || "").includes('class="eqw on" data-who="0"') && (B.els.eqmShip._html || "").includes("#c79bff"), "装備モーダルでサブ機に切り替えられる (サブ機の絵)");
    G.setEquipModal(false);

    /* AI を動かす (描画は飛ばして、ゲームの処理だけを 1/30 秒ずつ)。自機は基地にいる */
    const overlapAt = (x, y, r) => { let m = 0; for (let gy = G.w2g(y) - 2; gy <= G.w2g(y) + 2; gy++) for (let gx = G.w2g(x) - 2; gx <= G.w2g(x) + 2; gx++){ if (!G.blockAlive(gx, gy)) continue; const bx = G.g2w(gx), by = G.g2w(gy); m = Math.max(m, r - Math.hypot(x - Math.max(bx, Math.min(x, bx + G.BS)), y - Math.max(by, Math.min(y, by + G.BS)))); } return m; };
    let simT = 700000;
    // sec 秒動かす。st は 1 機目 (sub) の記録 (all = 持っている全部の機体のめり込み・耐久)
    function runSub(sec, onFrame){
      const dt = 1 / 30, st = { sorties: 0, maxOv: 0, minHp: Infinity, maxD: 0, frames: 0, ms: 0, worst: 0, out: 0, badHp: 0, outWorld: 0, allOv: 0, allMinHp: Infinity };
      let was = sub.docked;
      p.x = G.BASE_X; p.y = G.BASE_Y;
      for (let f = 0; f < sec * 30; f++){
        simT += 1000 * dt;
        G.updateBase(dt, simT); G.updateCargo(dt, simT);
        const t0 = performance.now();
        G.updateSubs(dt, simT);
        const ms = performance.now() - t0;
        G.updateBot(dt, simT); G.updateBomb(dt, simT); G.updateWater(dt); G.updateDrops(dt, simT);
        st.frames++; st.ms += ms; st.worst = Math.max(st.worst, ms);
        if (was && !sub.docked) st.sorties++;
        was = sub.docked;
        if (!sub.docked){ st.out++; st.minHp = Math.min(st.minHp, Sb.hp); st.maxD = Math.max(st.maxD, Math.hypot(sub.x - sub.padX, sub.y - sub.padY)); }
        if (sub.mode !== M.RESCUE) st.maxOv = Math.max(st.maxOv, overlapAt(sub.x, sub.y, G.SUB_R));
        for (const s of G.subs){
          if (!s.S) continue;
          if (s.mode !== M.RESCUE) st.allOv = Math.max(st.allOv, overlapAt(s.x, s.y, G.SUB_R));
          if (!s.docked) st.allMinHp = Math.min(st.allMinHp, s.S.hp);
          if (!Number.isInteger(s.S.hp) || s.S.hp < 0 || s.S.hp > G.subMaxHp()) st.badHp++;
          if (Math.hypot(s.x, s.y) > 9000) st.outWorld++;
        }
        if (onFrame && onFrame(f)) break;
      }
      return st;
    }
    const sumMats = () => Object.values(S.mats).reduce((a, b) => a + b, 0);
    const cargoSum = () => Object.values(Sb.cargo).reduce((a, b) => a + b, 0);
    // 1) ドリル (Lv 1 = 序盤のいちばん弱い装備): それでも耐久を切らさず、掘って帰ってくる
    G.equipItem("drill_starter", "nose", Sb.equip); W.drill_starter = 1;
    G.dropsClear(); S.fragCharge = 0;
    {
      const m0 = sumMats(), t0 = sub.trips, b0 = G.broken, r0 = sub.rescues, w0_ = sub.warps, n0 = G.nav.total;
      const st = runSub(60 * 6);
      const got = sumMats() - m0, trips = sub.trips - t0;
      check(st.sorties >= 2 && trips >= 2 && sub.banked > 0 && got >= sub.banked && G.broken > b0,
        `ドリル Lv1 のサブ機: 6 分で ${st.sorties} 回出撃して ${trips} 回帰り、${sub.banked} 個を倉庫へ (壊したブロック ${G.broken - b0}・道さがし ${(G.nav.total - n0).toLocaleString()} ノード)`);
      check(sub.rescues === r0 && sub.warps === w0_ && st.minHp > 0, `耐久を切らさずに帰る (いちばん減って ${st.minHp} / ${G.subMaxHp()})・詰まって引き戻されない`);
      check(st.maxOv < 0.5 && !st.badHp && !st.outWorld, `ブロックにめり込まない (最大 ${st.maxOv.toFixed(2)})・耐久はいつも整数・宙域の外へ出ない`);
      check(S.fragCharge >= Math.min(G.FRAG_CHARGE_MAX, sub.banked), `サブ機が持ち帰った分も大水晶の共鳴になる (${S.fragCharge})`);
      check(st.ms / st.frames < 0.6 && G.nav.sliceMax < BUDGET.navSliceMs, `サブ機の処理 ${(st.ms / st.frames).toFixed(3)}ms / フレーム (いちばん長い ${st.worst.toFixed(2)}ms・道さがし 1 回 ${G.nav.sliceMax.toFixed(2)}ms。目安 ${BUDGET.navSliceMs}ms)`);
    }
    // 2) ドリル Lv 20 + ブレード: 強い装備だと深く・たくさん掘る。満杯になったら帰る
    W.drill_starter = 20; W.blade_leaf = 20;
    G.equipItem("blade_leaf", "wing", Sb.equip);
    {
      const m0 = sumMats(), t0 = sub.trips, r0 = sub.rescues, w0_ = sub.warps;
      let fullHome = 0;
      const st = runSub(60 * 6, () => { if (sub.mode === M.HOME && sub.n >= G.subCap()) fullHome++; return false; });
      const got = sumMats() - m0;
      check(sub.trips - t0 >= 2 && got > 0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5,
        `ドリル Lv20 + ブレードのサブ機: 6 分で ${sub.trips - t0} 回帰り ${got} 個 (いちばん遠く ${(st.maxD / G.BS).toFixed(0)} ブロック・いちばん減って 耐久 ${st.minHp})・耐久切れ・詰まり無し`);
      check(fullHome > 0, "積み荷が満杯になると帰る");
    }
    // 3) ブレードだけ (翼を向けて掘る)
    G.unequipSlot("nose", Sb.equip);
    {
      const m0 = sumMats(), r0 = sub.rescues, w0_ = sub.warps;
      const st = runSub(60 * 3);
      check(sumMats() > m0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5, `ブレードだけのサブ機も、翼を向けて掘って帰る (3 分で ${sumMats() - m0} 個)`);
    }
    // 4) ボットだけ (掘れるブロックのそばで浮かんで待つ)。遅いので、2 回帰ってくるまで (6 分まで) 動かす
    G.unequipSlot("wing", Sb.equip); G.equipItem("bot_cloud", "bot", Sb.equip); W.bot_cloud = 12;
    {
      const m0 = sumMats(), r0 = sub.rescues, w0_ = sub.warps, t0 = sub.trips;
      let hover = 0, f0 = 0;
      runSub(60 * 6, f => { if (sub.mode === M.HOVER) hover++; f0 = f; return sub.trips - t0 >= 2; });
      check(hover > 0 && sub.trips - t0 >= 2 && sumMats() > m0 && sub.rescues === r0 && sub.warps === w0_,
        `ボットだけのサブ機は、掘れるブロックのそばで浮かんで待ち、拾って帰る (${(f0 / 30 / 60).toFixed(1)} 分で ${sub.trips - t0} 回帰り ${sumMats() - m0} 個)`);
    }
    // 5) 出撃中に武器を外すと帰ってくる
    G.unequipSlot("bot", Sb.equip); G.equipItem("drill_starter", "nose", Sb.equip); W.drill_starter = 20;
    {
      let out = false;
      runSub(60, () => !sub.docked && sub.mode === M.GO && Math.hypot(sub.x - sub.padX, sub.y - sub.padY) > 200 && (out = true));
      G.unequipSlot("nose", Sb.equip);
      let home = false;
      runSub(90, () => (home = sub.docked && sub.mode === M.DOCK));
      check(out && home, "出撃中に武器を外すと、基地へ帰ってくる");
      G.equipItem("drill_starter", "nose", Sb.equip);
    }
    // 6) 耐久が尽きると、積み荷の半分をその場に落として引き戻される (落とした分は落とし物になる)
    {
      let out = false;
      runSub(90, () => out = !sub.docked && sub.mode === M.GO && sub.n > 0);
      Sb.cargo = { soil: 21 }; sub.n = 21; G.dropsClear();
      const drop = Math.ceil(21 * G.DROP_PCT / 100);
      Sb.hp = 1; sub.debt = 0.99;
      runSub(0.2);
      const rescued = sub.mode === M.RESCUE, lie = G.drops.items;
      runSub(G.RESCUE_SEC + 0.5);
      check(out && rescued && lie === drop && cargoSum() === 0 && sub.docked && (S.mats.soil || 0) > 0,
        `サブ機の耐久が尽きると、積み荷の ${G.DROP_PCT}% (${lie} 個) をその場に落とし、基地へ引き戻されて残りを倉庫へ`);
      G.dropsClear();
    }
    // 7) 4 機そろえる: 値段は順に上がり、4 機で買い止め。それぞれ別の武器で同時に動いても、詰まらず・耐久を切らさず・重くならない
    {
      goBase();
      let paid = true;
      for (let k = 1; k < G.SUB_MAX; k++){ S.frag = G.SUB_COSTS[k]; paid = paid && G.subBuy() && S.frag === 0; }
      S.frag = 999999;
      B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: "base" }) }); B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: "hull" }) });
      check(paid && G.subCount() === 4 && !G.canBuySub() && !G.subBuy() && !G.subNextCost() && !(B.els.tabBody._html || "").includes("data-subbuy"),
        `サブ機 2〜4 機目は ${G.SUB_COSTS.slice(1).map(c => c.toLocaleString()).join(" / ")} フラグメント。4 機そろうと買えない`);
      S.frag = 0;
      W.drill_starter = 20; W.blade_leaf = 20; W.bot_cloud = 12; W.bomb_mud = 12; S.owned.bomb_mud = true;
      for (const q of G.SLOT_KEYS) S.equip[q] = "";
      G.equipItem("drill_starter", "nose", S.subs[0].equip); G.equipItem("blade_leaf", "wing", S.subs[1].equip);
      G.equipItem("bot_cloud", "bot", S.subs[2].equip); G.equipItem("bomb_mud", "bomb", S.subs[3].equip);
      const t0 = G.subs.map(s => s.trips), r0 = G.subs.map(s => s.rescues + s.warps), m0 = sumMats(), nm0 = G.nav.sliceMax;
      G.nav.sliceMax = 0;
      const st = runSub(60 * 5);
      const trips = G.subs.map((s, k) => s.trips - t0[k]), bad = G.subs.map((s, k) => s.rescues + s.warps - r0[k]);
      check(trips.every(n => n >= 1) && bad.every(n => !n) && st.allOv < 0.5 && !st.badHp && st.allMinHp > 0 && sumMats() > m0,
        `4 機 (ドリル・ブレード・ボット・ボム) を同時に 5 分: 帰った回数 ${trips.join(" / ")}・耐久切れや詰まり ${bad.join(" / ")}・いちばん減って 耐久 ${st.allMinHp}・${sumMats() - m0} 個`);
      check(st.ms / st.frames < 1.2 && G.nav.sliceMax < BUDGET.navSliceMs,
        `4 機の処理 ${(st.ms / st.frames).toFixed(3)}ms / フレーム (道さがしは 1 つの表を順番に使う: 1 回 ${G.nav.sliceMax.toFixed(2)}ms。目安 ${BUDGET.navSliceMs}ms)`);
      G.nav.sliceMax = Math.max(nm0, G.nav.sliceMax);
      // 装備を付け替える: ほかの機体に付いている装備は予備に出ない
      check(G.onSub("bomb_mud") === 4 && !G.spareEquips(S.subs[0].equip).includes("bomb_mud") && G.equipItem("bomb_mud", "bomb", S.subs[0].equip) && S.subs[3].equip.bomb === "",
        "4 機目のボムを 1 機目に付けると、4 機目からは外れる");
      for (let k = 1; k < 4; k++) for (const q of G.SLOT_KEYS) G.unequipSlot(q, S.subs[k].equip);
      runSub(60 * 2, () => G.subs.slice(1).every(s => s.docked));
      G.equipItem("drill_starter", "nose", Sb.equip);
    }
    // 8) 水はサブ機に流れ込まない・保存して読み込んでも残る
    {
      sub.out = true; const j = G.w2g(sub.y) * G.D + G.w2g(sub.x), wt = G.waterTouchesPlayer(j); sub.out = false;
      check(wt, "水はサブ機のいるセルに流れ込まない");
      Sb.cargo = { clay: 5 }; sub.n = 5;
      B.fire("window", "pagehide", {});
      const B5 = boot(); B5.step(1);
      const s5 = B5.G.state.subs;
      check(s5.length === 4 && s5[0].equip.nose === "drill_starter" && s5[0].cargo.clay === 5 && B5.G.subs[0].n === 5 && B5.G.subs[3].S === s5[3] && B5.G.state.equip.nose === "",
        "4 機のサブ機・その装備と積み荷は、保存して読み込んでも残る");
      Sb.cargo = {}; sub.n = 0;
    }
    // 描く (焼いた機体と装備・ゲージ)
    {
      G.setZoom(1.1); p.x = sub.x; p.y = sub.y; sub.out = true;
      const c0 = B.calls.n; G.drawSub(800000); const nc = B.calls.n - c0;
      sub.out = false;
      check(nc > 3 && !B.calls.bad.length, `サブ機を描く (描画命令 ${nc} 回)`);
    }
    for (const k in store) delete store[k];
    Object.assign(store, snap);   // (このあとの点検は、サブ機を買う前のセーブのまま)
  }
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
    G.updatePlayer(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
    if (G.drill.on) drilling++;
    if (G.blade.on) cutting++;
  }
  key("s", false);
  const upd = (performance.now() - t0) / N;
  check(drilling > N * 0.5, `計測中に掘っていた (ドリル ${drilling}/${N}・ブレード ${cutting}/${N} フレーム)`);
  check(upd < BUDGET.updateMs, `移動と掘削 (積み荷・ドリル・ブレード・ボット・ボム・飛び散った素材) ${upd.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)`);
  // 覚醒した武器 (全部を最大の段: 速いドリル・大きな刃・ボムの数・大きな雷)。穴を広げないよう、別の場所で計る
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), th0 = G.thunder.total;
    { let y = -6000; while (G.locationAt(-1500, y).depth < depthAt) y += 12; p.x = -1500; p.y = y; }
    for (const k in G.EQUIPS) G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]);
    key("s", true);
    const M = 300, t0 = performance.now();
    for (let i = 0; i < M; i++){
      const now = 95000 + i * 16.7;
      G.updatePlayer(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
    }
    key("s", false);
    const ms = (performance.now() - t0) / M;
    G.state.wlv = wlvKeep; p.x = px; p.y = py;
    check(ms < BUDGET.updateMs && G.thunder.total > th0, `覚醒した武器 (全部 最大の段・大きな雷 ${G.thunder.total - th0} 本) ${ms.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)`);
  }
  G.state.wreckX = p.x + 80; G.state.wreckY = p.y; G.state.wreckMats = { soil: 5 };   // 残骸も画面に入れて描く
  // 水の流れ: さんごの海の底から縦穴 (幅 3・深さ 40) を掘り、海が流れ込む間の 1 回の時間を計る
  {
    const W = G.MAT_ID.water, th = 2.35, ux = Math.cos(th), uy = Math.sin(th);
    let r = G.SEA - 1; while (G.ORIG[G.w2g(uy * r * G.BS) * G.D + G.w2g(ux * r * G.BS)] === W) r -= 0.5;   // 海の底
    let dug = 0;
    for (let k = 0; k < 40; k++) for (let s = -1; s <= 1; s++){
      const rr = r - k, gx = G.w2g((ux * rr - uy * s) * G.BS), gy = G.w2g((uy * rr + ux * s) * G.BS);
      if (G.destroyCell(gy * G.D + gx)) dug++;
    }
    const m0 = G.water.moves;
    let worst = 0, sum = 0, ticks = 0;
    for (let f = 0; f < 60 * 10; f++){
      const t = performance.now(), mv0 = G.water.moves; G.updateWater(1 / 60); const ms = performance.now() - t;
      sum += ms; if (G.water.moves > mv0){ ticks++; worst = Math.max(worst, ms); }
    }
    check(G.water.moves - m0 > 1000 && worst < BUDGET.waterTickMs && sum / 600 < BUDGET.updateMs / 2,
      `海の底に縦穴 (${dug} マス) を掘る: 10 秒で水が ${(G.water.moves - m0).toLocaleString()} マス流れ込む・1 回の流れ いちばん重い ${worst.toFixed(2)}ms (目安 ${BUDGET.waterTickMs}ms・1 回 ${G.WATER_MOVES} マスまで)・1 フレームの平均 ${(sum / 600).toFixed(3)}ms`);
  }
  // 描画命令の数と、描画の JS 側の時間 (キャンバスそのものの時間は含まない)
  for (const z of [2.4, 1.1, 0.5, 0.2]){
    G.setZoom(z);
    G.draw(1000);   // 1回目はテクスチャを焼くので数えない
    const c0 = B.calls.n, t1 = performance.now(); G.draw(1016); const ms = performance.now() - t1, n = B.calls.n - c0;
    const lim = z * G.BS >= 10 ? BUDGET.drawCallsDetail : BUDGET.drawCallsFar;
    check(n < lim, `ズーム x${z}: 描画命令 ${n.toLocaleString()} 回 (目安 ${lim.toLocaleString()})・JS ${ms.toFixed(2)}ms・ブロック ${G.perf.blocks.toLocaleString()}・角丸 ${G.perf.clips}・光 ${G.perf.glows}`);
  }
  // 飛び散った素材を一度に 20,000 個 (地表のまわりに) ばらまき、落ちて山にまとまるまでと、そのあとの更新・描画を計る
  {
    const Dr = G.drops, px = p.x, py = p.y, keep = G.state.cargo, N = 20000;
    G.dropsClear();
    G.state.cargo = { stone: G.cargoCap() }; G.cargoRecount();   // 満杯にして吸い寄せない
    let y0 = -6000; while (G.locationAt(0, y0).depth < 0) y0 += 4;
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const t0 = performance.now();
    for (let k = 0; k < N;){
      const x = (rnd() - 0.5) * 3000, y = y0 + (rnd() - 0.7) * 1200;
      if (G.blockAlive(G.w2g(x), G.w2g(y))) continue;
      G.spawnDrop(x, y, 1 + (k % (G.MATS.length - 1)), 600000); k++;
    }
    const spawnMs = performance.now() - t0;
    let worst = 0, frames = 0;
    for (; frames < 60 * 8 && Dr.actN; frames++){ const t = performance.now(); G.updateDrops(1 / 60, 600000 + frames * 16.7); worst = Math.max(worst, performance.now() - t); }
    const t1 = performance.now(); for (let f = 0; f < 120; f++) G.updateDrops(1 / 60, 700000 + f * 16.7); const idle = (performance.now() - t1) / 120;
    let sum = 0; for (let i = 0; i < G.DROP_MAX; i++) if (Dr.st[i]) sum += Dr.cnt[i];
    check(Dr.items === sum && Dr.items > N * 0.99 && Dr.n < Dr.items / 2 && Dr.actN < 100 && worst < BUDGET.updateMs * 4 && idle < 0.05,
      `${N.toLocaleString()} 個ばらまく: 出す ${spawnMs.toFixed(1)}ms・${(frames / 60).toFixed(1)} 秒後に動いているもの ${Dr.actN} 山 (いちばん重いフレーム ${worst.toFixed(2)}ms)・${Dr.items.toLocaleString()} 個が ${Dr.n.toLocaleString()} 山にまとまる・止まったあとの更新 ${idle.toFixed(4)}ms / フレーム`);
    // 吸引: 自機のまわりの区画だけを見る (数万あっても変わらない)
    G.state.cargo = {}; G.cargoRecount();
    p.x = 0; p.y = y0 - 40;
    const t2 = performance.now(); for (let f = 0; f < 60; f++) G.updateDrops(1 / 60, 800000 + f * 16.7); const magMs = (performance.now() - t2) / 60;
    check(magMs < 0.5 && G.cargo.n > 0, `数万の中で吸い寄せて拾う: 更新 ${magMs.toFixed(3)}ms / フレーム (拾った ${G.cargo.n} 個)`);
    // 描く: 画面に入る区画だけ・数は DROP_DRAW_CAP まで
    for (const A of G.dropArt) if (A) A.ready = true;
    for (const z of [1.1, 0.5, 0.2]){
      G.setZoom(z); G.drawDrops(900000);
      for (const A of G.dropArt) if (A) A.ready = true;   // (Node では画像が読み込まれないので、焼けたことにする)
      const c0 = B.calls.n, t3 = performance.now(); G.drawDrops(900016); const dm = performance.now() - t3, n = B.calls.n - c0;
      check(n <= G.DROP_DRAW_CAP * 2 + 4 && dm < 3, `数万あるときの描画 ズーム x${z}: 描いた ${G.perf.drops.toLocaleString()} 枚・描画命令 ${n.toLocaleString()} 回 (上限 ${G.DROP_DRAW_CAP.toLocaleString()} 山)・JS ${dm.toFixed(2)}ms`);
    }
    // 枠 (DROP_MAX) があふれても壊れない: 古いものから上書きされ、数が合う
    G.dropsClear();
    for (let k = 0; k < G.DROP_MAX + 3000; k++) G.spawnDrop(0, y0 - 2000 - (k % 50), 1 + (k % 20), 950000);
    let sum2 = 0, act = 0; for (let i = 0; i < G.DROP_MAX; i++) if (Dr.st[i]){ sum2 += Dr.cnt[i]; act++; }
    check(Dr.n === G.DROP_MAX && Dr.items === sum2 && Dr.actN === act, `枠 ${G.DROP_MAX.toLocaleString()} があふれても、古いものから上書きされて数が合う`);
    G.dropsClear(); G.setZoom(1.1);
    G.state.cargo = keep; G.cargoRecount(); p.x = px; p.y = py;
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
  // 宇宙基地 (倉庫の区画が全部木箱でいっぱい) を描く
  {
    const keep = Object.assign({}, G.state.mats), keepFound = Object.assign({}, G.state.found), px = p.x, py = p.y;
    for (const m of G.MAT_LIST){ G.state.mats[m.key] = 99999; G.state.found[m.key] = true; }
    p.x = G.BASE_X; p.y = G.BASE_Y;
    for (const z of [1.1, 0.5]){
      G.setZoom(z);
      G.draw(400000);
      const c0 = B.calls.n, t1 = performance.now(); G.draw(400016); const ms = performance.now() - t1, n = B.calls.n - c0;
      check(n < BUDGET.drawCallsDetail, `宇宙基地 (倉庫がいっぱい) ズーム x${z}: 描画命令 ${n.toLocaleString()} 回 (目安 ${BUDGET.drawCallsDetail.toLocaleString()})・JS ${ms.toFixed(2)}ms`);
    }
    G.state.mats = keep; G.state.found = keepFound; p.x = px; p.y = py;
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
  { let y = -6000; while (G.locationAt(1200, y).depth < 18) y += 12; p.x = 1200; p.y = y; }   // まだ掘っていない所 (真下の宇宙基地からの縦穴を避ける)
  for (let gy = G.w2g(p.y) - 3; gy <= G.w2g(p.y) + 1; gy++) for (let gx = G.w2g(p.x) - 1; gx <= G.w2g(p.x) + 1; gx++) G.destroyCell(gy * G.D + gx);   // 自機が入る小さな穴
  for (const k in G.EQUIPS){ G.state.owned[k] = true; G.equipItem(k); }
  G.state.hp = 1e6;   // 計測中に耐久が尽きないように
  G.state.cargo = {}; G.cargoRecount();   // 飛び散った素材を拾えるように (満杯だと拾わない)
  const by0 = Object.assign({}, G.sndStats.byName), sum = re => Object.entries(G.sndStats.byName).filter(([k]) => re.test(k)).reduce((a, [k, v]) => a + v - (by0[k] || 0), 0);
  key("s", true); B.step(30);
  const nodes0 = audio.nodes, params0 = audio.params, src0 = audio.sources, frames = 60 * 4;
  let grindOn = 0, motorOn = 0;
  for (let f = 0; f < frames; f++){ B.step(1); if (G.gsnd.grind) grindOn++; if (G.gsnd.motor) motorOn++; }
  key("s", false);
  const sec = frames / 60, nps = (audio.nodes - nodes0) / sec, pps = (audio.params - params0) / frames;
  check(sum(/^hit\//) > 20 && sum(/^brk\//) > 3 && sum(/^pickup/) > 0, `掘ると削る音 ${sum(/^hit\//)}・壊す音 ${sum(/^brk\//)}・拾う音 ${sum(/^pickup/)} 回が鳴る (4秒)`);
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
   - いちばん早く手に入る強化 (ドリル・船体・積載量・ブレード・ボット・基地の施設の次の段) を順に買い、ドリルが最後の段になったら星核まで掘る
   - 素材 m を集めるときは、m がいちばん多く残っている深さ (半径 10 ブロックの帯) で掘る
       多い素材 (帯の 25% 以上) は全部掘る / めずらしい素材 (鉱石) は見えているかたまりへ一直線に掘る
       残りが少なくなるほど遠くなる。掘ったブロックはその帯の中身どおりに手に入り、経験値になる
   - ブロック1つの時間 = ceil(HP ÷ max(1, ドリルの威力 − 装甲)) ÷ 1秒に当てる回数 ÷ 1.3 (一度に2つに触れる分)
   - 耐久: 掘っている秒 × (ENERGY_WORK + ENERGY_TIME) で減る (武器の数・強さによらない)。尽きたら基地へ戻る
       行き帰り 30 秒 + 深さ 1 ブロックにつき 0.25 秒 (そのうち高速移動 (64 + 深さ) ÷ 28 秒) + 基地での回復 (使った耐久 ÷ 修復ドックの 1 秒の回復)
       行き帰りで減る分は、その回に掘れる耐久から引く。ブレードとボットの手伝いは数えない
   - サブウェポン・ボット・ボムの硬い素材が要る段は、ドリルの威力がその素材の装甲の 2 倍に届いてから強化する
   - 積み荷: 1回の出撃で拾えるのは積載量まで (ほしくない素材も積み荷に入る)。耐久と積載量の先に尽きた方で帰る
       最後に星核まで掘るときは素材を拾わなくてよいので、積載量では帰らない
   - フラグメント: 持ち帰った素材 FRAG_COST 個で 1 つ (共鳴。修復を待つ間に大水晶を削って出す)。
       覚醒の段の強化 (AWAKE_FRAG) と 1 機目のサブ機 (SUB_COSTS[0]) はフラグメントで払う。足りなければ、いちばん多く残っている素材を掘って持ち帰る
       サブ機の手伝いは数えない (2 機目から先は、星核のあとも続く目標)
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
  const F = G.FACILITIES;
  const S = { drill: 1, blade: 0, bot: 0, bomb: 0, sub: 0, hull: 1, cargo: 1, dock: 1, lv: 1, xp: 0, inv: new Float64Array(NM), taken: new Float64Array(NM), t: 0, clock: 0, lvAt: [0, 0], items: 0, fragSpent: 0 };
  const FK = G.FRAG_KEY, fragHave = s => Math.floor(s.items / G.FRAG_COST) - s.fragSpent;
  const maxHp = s => G.HULL_BASE + G.HULL_PER_LV * (s.lv - 1) + G.HULL[s.hull - 1].hp;
  // ブロックの HP を合わせて hits 回分 (拾うブロック blocks 個)、深さ depth で掘る秒 (基地との行き帰りと回復を含む)
  function mineTime(s, hits, blocks, depth){
    const ev = hits / SIM, sec = ev / G.weaponStat(drill, "hz", s.drill), en = sec * (G.ENERGY_WORK + G.ENERGY_TIME);   // 覚醒で攻撃速度が上がる
    const travel = TRIP_S + depth * TRIP_PER_BLOCK, boost = (64 + depth) / 28, tripEn = travel * G.ENERGY_TIME + boost * G.ENERGY_BOOST;
    const usable = Math.max(maxHp(s) * 0.25, maxHp(s) - tripEn);
    const trips = Math.max(en / usable, blocks / G.CARGO[s.cargo - 1].cap);   // 耐久か積載量の、先に尽きた方で帰る
    return sec + trips * travel + (en + trips * tripEn) / F.dock.val[s.dock - 1];   // 修復は 1 秒に決まった量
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
      let hits = 0, dx = 0;
      for (let x = 1; x < NM; x++){
        const nx = x === m ? k : (blocks - k) * cnt[b][x] / other;
        if (!nx) continue;
        hits += nx * Math.ceil(hps[b][x] / cnt[b][x] / G.blockDmg(D, x));
        s.inv[x] += nx; s.taken[x] = Math.min(supply[x], s.taken[x] + nx); dx += nx * G.MATS[x].xp;
      }
      const dt = mineTime(s, hits, blocks, Math.max(0, G.SEA - (b + 0.5) * BW));
      // 経験値は掘っている間に少しずつ入る。レベルが上がった時刻は、このかたまりの中で割り振る
      let rest = dx, c = s.clock;
      while (s.xp + rest >= G.xpNeed(s.lv)){
        const use = G.xpNeed(s.lv) - s.xp;
        c += dt * use / dx; rest -= use; s.xp = 0; s.lv++;
        if (s.lvAt) s.lvAt[s.lv] = c;
      }
      s.xp += rest;
      s.items += blocks;   // 持ち帰った素材 → 共鳴 → フラグメント
      t += dt; s.clock += dt;
      n -= k;
    }
    return t;
  }
  // 持ち帰る素材を n 個増やす (フラグメントが足りないとき): いちばん多く残っている素材を掘る
  function gatherItems(s, n){
    const goal = s.items + n;
    let t = 0;
    while (s.items < goal - 0.01){
      let m = 1, best = -1;
      for (let x = 1; x < NM; x++){ const left = supply[x] - s.taken[x]; if (left > best){ best = left; m = x; } }
      t += gather(s, m, Math.max(1, (goal - s.items) * 0.5));
      if (!isFinite(t)) return Infinity;
    }
    return t;
  }
  function buy(s, cost){
    let t = 0;
    for (const k in cost){
      if (k === FK){ const need = cost[k] - fragHave(s); if (need > 0) t += gatherItems(s, need * G.FRAG_COST); }
      else { const m = G.MAT_ID[k], need = cost[k] - s.inv[m]; if (need > 0) t += gather(s, m, need); }
      if (!isFinite(t)) return Infinity;
    }
    for (const k in cost){ if (k === FK) s.fragSpent += cost[k]; else s.inv[G.MAT_ID[k]] -= cost[k]; }
    return t;
  }
  const clone = s => Object.assign({}, s, { inv: s.inv.slice(), taken: s.taken.slice(), lvAt: null });
  const steps = [];
  for (let guard = 0; guard < 2000; guard++){   // 強化の段は全部で 600 ほど
    const cs = [];
    if (S.drill < drill.dmg.length) cs.push(["drill", drill.up[S.drill - 1]]);
    if (S.hull < G.HULL.length) cs.push(["hull", G.HULL[S.hull].cost]);
    if (S.cargo < G.CARGO.length) cs.push(["cargo", G.CARGO[S.cargo].cost]);
    for (const k of G.FAC_KEYS) if (S[k] < F[k].val.length) cs.push([k, F[k].up[S[k] - 1]]);
    if (!S.sub) cs.push(["sub", { [FK]: G.SUB_COSTS[0] }]);   // 1 機目のサブ機
    // サブウェポン・ボット・ボム: 硬い素材が要る段は、ドリルの威力がその素材の装甲の 2 倍に届いてから強化する
    // (手伝いは掘る速さに数えないので、むだなく動く人は、その層を楽に掘れるようになってから育てる)
    const dNow = drill.dmg[S.drill - 1], easy = c => Object.keys(c).every(m => m === FK || dNow >= 2 * G.MAT_AR[G.MAT_ID[m]]);
    for (const [k, key] of [["blade", "blade_leaf"], ["bot", "bot_cloud"], ["bomb", "bomb_mud"]]){ const e = E[key]; if (!S[k]) cs.push([k, e.cost]); else if (S[k] < e.dmg.length && easy(e.up[S[k] - 1])) cs.push([k, e.up[S[k] - 1]]); }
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
  S.t += mineTime(S, hits, 0, G.SEA / 2);
  return { hours: S.t / 3600, steps, lv: S.lv, maxHp: maxHp(S), lvAt: S.lvAt, items: S.items, fragSpent: S.fragSpent, fragLeft: fragHave(S) };
}
head("10. バランス (星核までの道のり)");
{
  // 10-1. 制作と強化に使う素材の合計が、星にある量に収まるか (星は増えないので、超えると先へ進めなくなる)
  const supply = {}, need = {};
  for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i]){ const k = G.MATS[G.ORIG[i]].key; supply[k] = (supply[k] || 0) + 1; }
  const add = c => { for (const m in c || {}) need[m] = (need[m] || 0) + c[m]; };
  for (const e of Object.values(G.EQUIPS)){ add(e.cost); (e.up || []).forEach(add); }
  delete need[G.FRAG_KEY];   // (覚醒の段のフラグメントは素材ではない: 下の「フラグメント」の行)
  G.HULL.forEach(h => add(h.cost));
  G.CARGO.forEach(c => add(c.cost));
  for (const f of Object.values(G.FACILITIES)) f.up.forEach(add);
  const shares = Object.keys(need).map(m => [m, need[m] / (supply[m] || 0)]).sort((a, b) => b[1] - a[1]);
  const name = m => G.MATS[G.MAT_ID[m]].name, over = shares.filter(([, r]) => !(r <= BUDGET.costShare));
  check(!over.length, over.length ? `使う素材が星にある量の ${BUDGET.costShare * 100}% を超える: ${over.map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")}`
    : `制作と強化に使う素材は、星にある量の ${BUDGET.costShare * 100}% 以内 (多いもの: ${shares.slice(0, 4).map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")})`);
  // 10-2. 星核までの時間の見積もり
  const t0 = performance.now(), est = estimateCore(G), ms = performance.now() - t0;
  const at = (what, lv) => { const x = est.steps.find(q => q.what === what && q.lv === lv); return x ? x.h.toFixed(1) + "h" : "—"; };
  const dl = G.EQUIPS.drill_starter.dmg.length;
  console.log(`    ドリル: ${[2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, dl].filter(lv => lv <= dl).map(lv => `Lv${lv} ${at("drill", lv)}`).join(" / ")}`);
  const every = (n, step) => [...Array(n)].map((_, i) => i + 1).filter(lv => lv > 1 && (lv % step === 1 || lv === n));   // 段が多いので飛び飛びに出す
  console.log(`    船体: ${every(G.HULL.length, 3).map(lv => `Lv${lv} ${at("hull", lv)}`).join(" / ")}`);
  console.log(`    積載量: ${every(G.CARGO.length, 3).map(lv => `Lv${lv} ${at("cargo", lv)}`).join(" / ")}`);
  console.log(`    基地: ${G.FAC_KEYS.map(k => `${G.FACILITIES[k].name} ${every(G.FACILITIES[k].val.length, 3).map(lv => `Lv${lv} ${at(k, lv)}`).join("・")}`).join(" / ")}`);
  console.log(`    ${[["blade", "ブレード"], ["bot", "ボット"], ["bomb", "ボム"]].map(([k, n]) => `${n} 制作 ${at(k, 1)}・Lv10 ${at(k, 10)}・Lv50 ${at(k, 50)}・Lv100 ${at(k, 100)}`).join(" / ")}`);
  console.log(`    星核に着くころ 自機 Lv${est.lv}・耐久 ${(est.maxHp || 0).toLocaleString()}`);
  const lvH = lv => est.lvAt[lv] === undefined ? "—" : est.lvAt[lv] < 3600 ? Math.round(est.lvAt[lv] / 60) + "分" : (est.lvAt[lv] / 3600).toFixed(1) + "h";
  console.log(`    自機: ${[2, 3, 5, 8, 10, 12, 15, est.lv].filter((lv, i, a) => lv <= est.lv && a.indexOf(lv) === i).map(lv => `Lv${lv} ${lvH(lv)}`).join(" / ")}`);
  // フラグメント (持ち帰った素材 FRAG_COST 個で 1 つ): 覚醒と 1 機目のサブ機に使う。2 機目から先は星核のあとも続く目標
  const frags = Math.floor(est.items / G.FRAG_COST), [slo, shi] = BUDGET.subShare, sub1 = est.steps.find(q => q.what === "sub");
  const subH = sub1 ? sub1.h : Infinity, awk = ["drill", "blade", "bot", "bomb"].map(w => est.steps.filter(q => q.what === w && q.lv % G.AWAKE_EVERY === 0).length);
  const perAwk = G.AWAKE_FRAG.reduce((a, b) => a + b, 0), rest = G.SUB_COSTS.slice(1).reduce((a, b) => a + b, 0);
  console.log(`    フラグメント: 星核までに出せる 約 ${frags.toLocaleString()} (覚醒 ${awk.reduce((a, b) => a + b, 0)} 回とサブ機 1 機で ${Math.round(est.fragSpent).toLocaleString()}・残り ${Math.round(est.fragLeft).toLocaleString()})。`
    + `覚醒 10 回で 1 つの武器に ${perAwk.toLocaleString()}・サブ機 2〜4 機目は合わせて ${rest.toLocaleString()} (星核のあとも続く目標)`);
  check(awk.every(n => n === G.weaponMaxAwake(G.EQUIPS.drill_starter)) && isFinite(subH) && subH >= est.hours * slo && subH <= est.hours * shi,
    `星核までに 4 つの武器を覚醒しきれる (覚醒 ${awk.join(" / ")} 回)・1 機目のサブ機 (${G.SUB_COSTS[0].toLocaleString()}) が買えるのは 約 ${subH.toFixed(1)} 時間 (星核までの ${(subH / est.hours * 100).toFixed(0)}%。目安 ${slo * 100}〜${shi * 100}%)`);
  const [lo, hi] = BUDGET.coreHours;
  check(!est.stuck && est.hours >= lo && est.hours <= hi, est.stuck ? `見積もりが止まった: ${est.stuck}`
    : `星核にたどり着くまで 約 ${est.hours.toFixed(1)} 時間 (むだなく動いたとき。目安 ${lo}〜${hi} 時間 = 実際のプレイで 30 時間ほど・計算 ${ms.toFixed(0)}ms)`);
}

const late = consoleLog.filter(([l]) => l !== "log").slice(bootWarns.length);
check(!late.length, late.length ? `遊んでいる間の警告: ${[...new Set(late.map(w => w[1]))].slice(0, 5).join(" | ")}` : "遊んでいる間の警告・エラーなし");

console.log(`\n${fails ? "\x1b[31m✘ " + fails + " 件の問題" : "\x1b[32m✔ すべて OK"}\x1b[0m${warns ? `  (注意 ${warns} 件)` : ""}`);
process.exit(fails ? 1 : 0);
