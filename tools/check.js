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
            覚醒の段 (覚醒 3・6・最大) の装備の絵 (_a1〜_a3)・攻撃の追加効果の絵がそろっているか
   5. 起動: 仮の DOM で全部を読み込み、警告やエラーが出ないか
   6. 遊び: 宇宙基地から出撃して掘り、すり抜けないこと・素材が増えること・保存と読み込み
            装甲 (硬いブロックには 1 しか入らない)
            耐久 (掘る・時間・高速移動で減り、入港すると 1 秒に決まった量ずつ回復。上限が大きいほど時間がかかる)
            宇宙基地 (壁の内側に入ると入港・倉庫の区画に素材の数に応じた木箱が積まれる)
            積み荷 (掘った素材は積み荷へ・積載量まで・入港すると倉庫へ移って経験値が入る)
            帰還計 (いまの様子・節目の知らせ・自機のまわりの計器)
            救難 (耐久が尽きると積み荷の一部を残骸として落とし、宇宙基地へ戻される・残骸は拾える)・危ないときの HUD
            積み荷の画面 (捨てる: タップ / ハッチへドラッグ・戻す・拾わない素材)
            レベルアップで 耐久の上限・積載量・武器の威力が上がること (サブ機も)
            右パネルの強化 (タイルと詳細・押しっぱなし・まとめて・付け替え)・制作と強化は宇宙基地でだけ (リーフブレード / クラウドボット / 船体 / 積載量 / 基地の施設)・ブレードとボットがブロックを壊すこと
            当てるたびに与ダメージの数字が出ること (値・とどめ・書き方)
            操作 (押した方向へすぐ進み、機首だけがなめらかに回る)
            ヒットストップ (硬いほど・まとめて砕くほど長い・止まっている割合の上限・サブ機やボットでは止まらない)
            水 (洞窟は水で満ちている・掘ると惑星の中心へ流れ込む・数が変わらない・必ず止まる・自機に流れ込まない・保存)
            フラグメント (大水晶を削ると出る。共鳴が無ければ出ない・持ち帰った数だけ溜まる・1 回で 1 つ・上限)
            サブ機 (フラグメントで買う・装備を分け合う・ドリル / ブレード / ボットだけで、それぞれ何分も 採掘 → 帰還 → 修復 をくり返し、
                    耐久を切らさない・詰まらない・めり込まない・満杯で帰る・武器を外すと帰る・救難・保存)。別に起こしたゲームで試す
   ダメージと HP はすべて 1 以上の整数 (小数は使わない) ことも確かめる
   7. 重さ: 1フレームの処理時間・描画命令の数・テクスチャを焼く時間が目安に収まるか
            1 フレームの中で「焼く」仕事をしないか (テクスチャは空いている時間に先に焼く・自動保存も空いている時間・
            惑星の区画の焼き直しは 1 フレームの目安まで = 初めて見る所へ飛んでも詰まらない)
            与ダメージの数字を一度に数千出しても、描画命令と時間が目安に収まるか
            水の流れ (海の底に縦穴を掘って、海が流れ込む間の 1 回の時間)
            覚醒の追加効果 (全部の武器を最大の段で: 3 段の効果がどれも出るか・重さ)
   8. 音: 全部の効果音を焼いて、割れ・無音・NaN・ループのつなぎ目・焼く時間とメモリを確かめる。
          仮の Web Audio で鳴らし (掘る・壊す・装備・BGM)、効果音と BGM の大きさのバランスを LUFS で測る
   9. アセット図鑑が組み立てられるか
  10. バランス: 制作と強化に使う素材が星にある量に収まるか・星核にたどり着くまでの時間の見積もり・サブ機が買える頃・
      少しずつ強くなるか (1 時間に上がる段・ドリルが遅れないか・自機のレベルの上がり方)。覚醒の段の追加効果の分 (AWK_GAIN) も見積もりに入れる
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
  planetBlocks: [90000, 130000],   // 洞窟を全部水で満たした分 (ユーザーの指示) で 11 万ほど。強化の費用を 2〜3 倍にして木と雲を増やし 12 万ほど (上限 13 万はユーザーの指示)
  waterTickMs: 3,            // 水の流れ 1 回 (大きな海が縦穴へ流れ込むとき) の最大の時間 (Node。1 秒に WATER_HZ 回)
  saveMs: 2.5,               // 惑星の自動保存 1 回 (Node。5 秒ごとに走るので、フレームの合間に収まる長さに。セルをなめるのは 1 回だけ = 下の passes でも見る)
  soundBakeMs: 40,           // 効果音1つを焼く時間 (Node。空いている時間に焼くが、長いと1フレーム詰まる)
  soundMB: 32,               // 全部の効果音を焼いたときのメモリ
  soundMs: 0.3,              // 音の毎フレームの処理 (持続音・破壊の音のまとめ)
  soundNodesPerSec: 90,      // 掘っている間に1秒に作る Web Audio のノード (鳴らす音1つにつき1つ)
  dmgPopMs: 3,               // 与ダメージの数字を同時に出せるだけ出したときの描画の JS 時間 (Node)
  dmgPopCallsWorst: 6000,    // 同上で、全部ちがう数字のとき (札が足りず1字ずつ描く分が出る) の描画命令
  costShare: 0.75,           // 制作と強化に使う素材の合計 ÷ 星にある量 (星は増えないので、超えると先へ進めなくなる)。武器の強化の素材を増やすため 60% から上げた (ユーザーの指示)
  navSliceMs: 2,             // サブ機の道さがし (1 フレームに NAV_SLICE ノード) のいちばん長い時間 (Node)
  subShare: [0.03, 0.3],     // 1 機目のサブ機が買える頃 (星核までの見積もりの割合。値段はユーザーの指示で 1,000)
  subGain: 1.1,              // サブ機なしだと、星核までの見積もりがこの倍より長い (サブ機が前提: ユーザーの指示)
  coreHours: [12, 24],         // 星核にたどり着くまでの見積もり (むだなく動いたとき)。地層を上から全部掘る硬さにした (ユーザーの指示) ので 12〜24 時間 (実際のプレイで 30 時間ほど)
  // 少しずつ強くなる (ユーザーの声「クラウドボットが強化しやすすぎ・ドリルが強化しづらい・レベルアップが連続しすぎてインフレ」)。どれも見積もりの上で見る
  drillBehind: 10,           // 地表を掘る間、ドリル (はじめから持っている主役の武器) がほかの武器より遅れる段はこれまで (覚醒の 1 つ分)
  mePerHour: 3,              // 自機のレベルが 1 時間に上がる数はこれまで (前は 1 時間に 6)
  meSurface: 0.5,            // 地表を掘りつくすころの自機のレベルは、星核に着くころのこの割合まで (前は 13 / 17 で、地表の間にほとんど上がりきっていた)
  // 最終バランス (ユーザーの指示: 手に入る素材をフルに活用・フラグメントもフルに活用)
  costMin: 0.68,             // どの素材も、制作と強化で星にある量のこの割合より多く使う (上は costShare)
  fragUse: [0.85, 1],        // 覚醒・進化・サブ機・スキルの値段の合計 ÷ 星全部の素材を持ち帰って出るフラグメント (全部を 3 段階まで進化できて、余りすぎない)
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
      appendChild(){}, append(){}, insertBefore(){}, remove(){}, set innerHTML(v){ this._html = v; if (SUB_PARENTS.has(id)) regIds(id, v); }, get innerHTML(){ return this._html; },
      set textContent(v){ this._text = v; }, get textContent(){ return this._text; } };
  };
  const els = Object.fromEntries(ids.map(i => [i, mkEl(i)]));
  /* 強化の画面 (ui/panel.js) はタイルと詳細の部品をその場で書き換える (作り直さない)。
     その中の id を仮の要素にして拾えるようにする (class は書いた HTML から。あとは setCls・setText で変わる) */
  const SUB_PARENTS = new Set(["panelTabs", "udArt", "udName", "udLv", "udEff", "udExtra", "udWho", "udMats"]), subIds = {}, fixedIds = new Set(ids);
  const regIds = (par, v) => {
    for (const k of subIds[par] || []) delete els[k];
    const got = subIds[par] = [];
    for (const m of String(v).matchAll(/<[a-z][\w-]*\b([^>]*)>/gi)){
      const im = /\bid="([^"]+)"/.exec(m[1]);
      if (!im || fixedIds.has(im[1])) continue;
      const e = mkEl(im[1]), cm = /\bclass="([^"]*)"/.exec(m[1]);
      e.className = cm ? cm[1] : "";
      els[im[1]] = e; got.push(im[1]);
    }
  };
  // 詳細 (#tabBody) の中身 = 部品の HTML をつないだもの (点検が「詳細に〜がある」を見るため)。先頭にカードの class
  const UD_PARTS = ["udArt", "udName", "udLv", "udEff", "udExtra", "udWho", "udMats"];
  Object.defineProperty(els.tabBody, "_html", { get(){ return `<div class="${this.className || ""}">` + UD_PARTS.map(i => (els[i]._html || "") + (els[i]._text || "")).join("") + "</div>"; }, set(){} });
  let rafQ = [];
  const timer = { fn: null };   // 最後の setTimeout (自分では動かない。点検から runTimer で呼ぶ)
  const capture = level => (...a) => consoleLog.push([level, a.map(String).join(" ")]);
  const win = {
    addEventListener: on("window"), devicePixelRatio: 2, matchMedia: () => ({ matches: false, addEventListener(){} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    requestAnimationFrame: f => rafQ.push(f), setTimeout: f => { timer.fn = f; return 1; }, clearTimeout(){ timer.fn = null; }, setInterval: () => 0, clearInterval(){}, confirm: () => true,
    navigator: { maxTouchPoints: 0, audioSession: { type: "auto" } }, location: { reload(){}, search: "", protocol: "http:" }, btoa, atob, performance,
    AudioContext: FakeAudioCtx, Audio: FakeAudio,
    // 焼いた SVG は読み込めたことにする (onload をすぐ呼ぶ)。描画命令の数がブラウザと同じになり、作り置き (倉庫など) も試せる
    Image: class { set src(v){ this._src = v; if (this.onload) this.onload(); } },
    document: { getElementById: id => els[id] || null, createElement: () => mkEl("_new"), addEventListener: on("document"), hidden: false,
      body: mkEl("body"), getElementsByTagName: () => [], elementFromPoint: () => hitUnderPointer },
    console: { log: capture("log"), warn: capture("warn"), error: capture("error") },
  };
  win.window = win;
  const context = vm.createContext(win);
  const src = scripts.map(s => sources[s] || "").join("\n;\n");
  // Math を関数の中に持ち込む (vm のグローバル参照は遅く、ブラウザとかけ離れた時間になるため)
  vm.runInContext(`(function(){ const Math = globalThis.Math;\n${src}\n;globalThis.__G = {
    get player(){ return player; }, state, drill, get started(){ return started; }, get broken(){ return planetBroken; }, setBroken: n => { planetBroken = n; },
    CX, CX_KEYS, CX_MAX, CORNERS, CORNER_CELLS, cornerLeft, cornerBuilt, cornerNeed, cxLv, cxv, cornerCX, cornerCY, cornerNear, cx, cxNext, cxCanPay, cxBuy, cxClear, cxBee, cxBombBoom, cxShots, cxZones, cxLater, get CORNER_SHOP_R(){ return CORNER_SHOP_R; }, get cxShopOn(){ return cxShopOn; }, setCxShop, renderCxShop, cxIn, cornerOn, breakBlock,
    PLANET_TOTAL, MATS, MAT_LIST, EQUIPS, SLOTS, SLOT_TYPES, BOT_SLOTS, bots, SVG_ASSETS, shipAtCrystal, SOIL_BANKS, HULL_EASE, svgBody, TEX_PIXEL, EQUIP_ART, texSheet, texStats, texWarm, texPump, texQueue, svgStats,
    blockAlive, w2g, g2w, BS, D, PLAYER_R, locationAt, drillStats, isPaused, setZoom: z => { zoom = z; }, updatePlayer, updateDrill, draw, perf,
    equipItem, unequipSlot, setEquipModal, eqmShowItem, eqmSetFocus, renderEquipModal, get equipOpen(){ return equipOpen; }, get eqmFocus(){ return eqmFocus; }, get eqmWho(){ return eqmWho; }, get eqmTab(){ return eqmTab; },
    HP, MAXHP, ORIG, NCELL, cellAlive, weaponDmg, LV_DMG_PCT, lvDmg, get gemAddDmg(){ return gemAddDmg; }, weaponDps, weaponStat, weaponAwake, weaponMaxAwake, awakeText, AWAKE_EVERY, thunder, bombsClear, canCraft, updateBlade, updateBot, blade, bot, updateBomb, bomb, BOMB_MAX,
    SFX, MAT_SFX, sfxBake, dspLoud, SND_LOUD, SND_SR, SND_MIX, MUSIC_SRC, snd, sndStats, bgm, gsnd, sfx, sndUnlock, sndSession, audioSessionType: () => navigator.audioSession.type, sndPump, sndQueue, sndData,
    updateSound, volCurve, MUS_BPM,
    dmgPop, spawnDmgPop, drawDmgPops, popGlyphs, POP_G, POP_GLYPHS, fmt, damageBlock, EQUIP_KINDS,
    base, BASE_X, BASE_Y, insideBase, BASE_HALF_W, BASE_TOP, BASE_BOT, atBase, updateBase, shipMaxHp, HULL, HULL_BASE, HULL_PER_LV, hullLv, xpNeed, addXp,
    MAT_AR, MAT_ID, LIGHT, computeLight, blockDmg, cutCircle, weaponLv, weaponMaxLv, upCost, canUpgrade, upgradeItem, hullUpgrade, SEA, GC,
    ENERGY_TIME, ENERGY_BOOST, ENERGY_WORK, energyMul, energyMulR, NAV_MUL, BASE_SPEED, REPAIR_RATE, energy,
    cargo, rescue, bank, bankUi, updateCargo, cargoRecount, cargoCap, cargoLv, CARGO, LV_CARGO_PCT, lvCargoK, hasWreck, wreckCount, riskLevel, returnCost, DROP_PCT, repairRate, repairTime, whCount, whShown, WH_TIERS, WH_PILE_N, drawBase, whFly, whArrive,
    trip, updateTrip, CARGO_NEAR, TRIP_CALL_MS, bankCargo, sg, sgSubs, SG_REST, drawShipGauge, shipGaugeOn: () => [sg.hpA, sg.cgA], get matsOpen(){ return matsOpen; }, setMatsModal,
    FACILITIES, FAC_KEYS, facLv, facVal, crystal, cpanel, CRYSTAL_X, CRYSTAL_Y, CRYSTAL_HP, CRYSTAL_AR, CRYSTAL_RY, CRYSTAL_CRACKS, crystalDmg, crystalStage, RESCUE_SEC, BANK_XP_SEC, cargoAdd, get cargoOpen(){ return cargoOpen; },
    drops, DROP_MAX, DROP_FRAG, DROP_MAG_R, DROP_MAG_KEEP, DROP_STACK_MAX, DROP_DRAW_CAP, dropMagR, dropArt, spawnDrop, updateDrops, drawDrops, dropsSave, dropsLoad, dropsClear, dropsWake, saveState, saveSoon, cargoFull, cargoAddN,
    LAYER, LAYERS, PRESS_MAX, SURFACE_D, layers, layerRecount, layerNow, cellAr, cellDmg, cellMaxHp, ANG_H, angIdx, GEN, BACK, DEAD, isAir, savePlanet, loadPlanet, water, updateWater, waterWakeAll, WATER_HZ, WATER_MOVES, destroyCell, BASE_LOW, BASE_CLEAR_ANG, surfaceR, get planetCv(){ return planetCv; },
    opts, OPT_MAX, OPT_COSTS, OPT_POS, OPT_SNAP, optBuy, canBuyOpt, optNextCost, optCount, updateOpts, onOpt, drawOpts, optAt, optSpot, SHIP_ID_MAX,
    subs, SHIPS, SUB_M, SUB_MAX, SUB_COSTS, SUB_STAGE_MAX, subStarMax, subBuy, canBuySub, subNextCost, subCount, updateSubs, subMaxHp, subCap, subStatus, subRescueStart, subPortPick, subStopAt, subBankOut, subBank, deliverXp, subGoHome, nav, NAV_WALL, SUB_PAD_Y, FRAG_COST, FRAG_PER_MAT, FRAG_YIELDS, fragYield, digLayer, DIG_NEXT, FRAG_CHARGE_MAX,
    FRAG_KEY, AWAKE_FRAG, upgradeTargets, layerDug, rampCost, costHave, SLOT_KEYS, grabRange, grabSuck, dropCol, dropColSet, dropFlowerCol, dropNearestFor, flowerFly,
    hitstop, hitKill, hitPunch, hitstopStep, hitstopCommit, hitCam, drawHitFx, HITSTOP_SHARE, HITSTOP_TANK, HITSTOP_MAX, setHitOwn: n => { hitOwn = n; }, hitOwnNow: () => hitOwn, hitCamNow: () => [camX, camY],
    frost, FROZEN, FROST_MAX, frostClear, freezeCell, updateFrost, rang, RANG_MAX, snowB, SNOWB_MAX, throwsClear, updateThrows, gunRange, WORM_MAX, COAT, coatLv, coatPct, coatStage, coatUpgrade, coatApply, navMulBuild,
    neonArm, ticks, shards, waves, gas, rust, hooks, shells, bats, sweeps, tolls, tubes, fireLater, mice, heats, wires, wedges, lamps, arcs, planes, boilers, bubbles, crackers, organs, dominos, jets, updateNeonArms, TICK_MAX, SHARD_MAX, WAVE_MAX, GAS_MAX, RUST_MAX, SHELL_MAX, TOLL_MAX, TUBE_MAX, MOUSE_MAX, HEAT_MAX, WEDGE_MAX, PLANE_MAX, BOIL_MAX, BUBBLE_MAX, CRACK_MAX, ORGAN_MAX, DOMINO_MAX,
    shots, guns, updateGun, updateShots, shotsClear, SHOT_MAX, spores, SPORE_MAX, poisonDmg, weaponShots, weaponHitHz, GUN_KEYS, BOMB_KEYS,
    ck, ckVerify, CK, CK_PMAX, CK_MEM, CK_BUDGET_CELLS, ckE, drawPlanet, planetVer: () => planetVer, frameGap, rafMs: () => rafMs, FPS_CAP, whWing, mmBg, drawMinimap, DPR: () => DPR,
    trackFrameRate, setDprCap, dprCap: () => dprCap, dprTop: () => dprTop, applyPowerSave,
    fragChargeAdd, crystalHit, CRYSTAL_CHIP_N, CRYSTAL_BURST, CSH_MAX, crystalFxStat: () => ({ n: csh.n, shard: cfx.shard || [], glint: cfx.glint || {} }), spareEquips, onSub, isEquipped, waterTouchesPlayer, SUB_R, DROP_GET_R, renderEquipModal, drawSub, updatePanel,
    stickAxis, stickSnap, touchAxis, readMoveInput, STICK_DEAD, STICK_SNAP,
    awk, awkClear, awkShots, awkZones, awkLater, AWK_SHOT_MAX, AWK_ZONE_MAX, AWK_LATER_MAX, AWK_FX, AWK_FX_ART, AWK_KEYS, AWK_GAIN, AWK_SUFFIX, AWAKE_TIERS, awakeTier, awkOf, awkNow, awkGrowN, awkGrowF, awkGain, AWK_GROW, AWK_INT, AWK_GROW_GAIN, awkLux, awkLuxRefresh, AWK_LUX, equipArt, equipIcon, awakeTiers, awakeFragAt, awakeWord, FOS_LV, FOS_EVO_FRAG, fosFx, WEAK, shipWind, cellAr, weakClear,
    BOOST, BOOST_MULS, boostLv, boostMul, boostEnergy, boostUpgrade,
    SAVE_KEY, defaultState, loadState, OUT_HALF_W, OUT_BOT, OUT_GAP, outBoxHas, outWX, outWY, craftItem, REX_POP, OUT_N, OUT_NAMES, OUT_COLORS, OUT_CAP, OUT_LOAD, OUT_REP, OUT_COST, OUT_X, OUT_Y, OUT_R, OUT_ANGS, OUT_WAIT, outpost, outLv, outBuilt, outCap, outRep, outUpgrade, siloCount, portAt, nearestPort, outBank, updateOutposts, outFlyAt, insideOut, depositMain,
    FOSSILS, FOS_BY_KEY, FOS_HOME, FOS_PARTS, FOS_FULL, FOS_EVERY, FOS_WAKE_MUL, fosMask, fosCount, fosDone, fosAllDone, fosMul, fosPow, fossil, fossilFound, fossilWake, biomeAt, fosAnc, fosAncMul, ancMulOf, fosSize, fosBody, FOS_ANC_EVO, FOS_SIZE_TIER, get hitAnc(){ return hitAnc; }, set hitAnc(v){ hitAnc = v; },
    trilo, WEAK_MAX, weakKeep, fosBot, MUS_DY, setMuseum, get museumOpen(){ return museumOpen; }, renderMuseum,
    NEWS, NEWS_TAGS, setNews, setSettings, restorePlanets, get newsOpen(){ return newsOpen; }, get settingsOpen(){ return settingsOpen; },
    upFx, upgradeFx, allCount, ALL_CAP, spawnUpgradeFx, panelShown, panelEl, panelReadyMap, readyBadge, tileCls, itemLv, itemCostAt, panelGo, PANEL_GROUPS, PANEL_ITEMS, PANEL_BRIEF, SHEET_MQ, setSheet, updateHUD, SUB_SKILLS, SKILL_KEYS, PRIO_N, PRIO_VAL, PRIO_RETRY, MAT_LEFT, subSkillBuy, canBuySkill, subSkillCount, subPrioSet, subPrioSync, subPrioReady, subTakes, subCanReach, MAT_LEFT_L, MAT_HP_L, setSkillModal, renderSkillModal, get skillOpen(){ return skillOpen; },
    volt, voltArcs, prism, mirrors, moss, mossFly, updateMoss, mossClear, mirrorsClear, SHIP_POW, hammer, hammerR, hammerHead, MOSS_MAX,
    SWORDS, SWORD_LIST, SWORD_KEYS, SWORD_N, SWORD_WHO, SW_TIER_LAYER, SW_TIER_NAME, SW_ACT, swShots, swZones, swLater, ORE_PER, ORE_CELLS, RARE, oreAt, sword, swordHave, swordStar, swordOf, swordPut, swordTake, swordFree, swordLoad, swordApply, swordOwnedKeys, swordGot, swordClear, DROP_SWORD, DROP_GEM, GEM_N_: () => GEM_N, SW_FOCUS, swordStep, updateSword, swordDmg, SWORD_ON, SWORD_SHIP, SW_SLOTS, SW_HANDS, SW_LV_MAX, SW_EVO_AT, SW_PANEL_PRE, swordLv, swordTier, swordLvUp, swordLvCost, swordLvCostAll, swordPct, swordHz, swordRow, swordCount, swordFreeSlot, swordWhere, subSwordTool, subTool, get swordAnyOn(){ return swordAnyOn; },
    SW_GROW, SW_GROW_INT, SW_LV_HZ, swordGrowAt, swordGrowSet, swordGrowN, swordGrowName, swordGrowKey, swordHzAt, swBurst,
    eaPlanBest, eaPlanClear, eaApply, eaSnap,
    steam, steamMul, steamHits, STEAM_HOLD, STEAM_TIP, get hitMul(){ return hitMul; }, set hitMul(v){ hitMul = v; },
    delve, delveBot, magma, blast, auger, turretTrace, updateDelve, MAGMA_MAX, drawDelve,
    cannon, cannonLv, cannonDone, cannonCost, cannonBuild, cannonFire, updateCannon, cannonArmed, starTravel, starNext, STAGE, STARS, STAR, NEON, LIQ, STAR_MATS, planetKeyOf, PLANET_NAME, PLANET_KEY,
    CANNON_COST, CANNON_CHARGE, CANNON_DMG, CANNON_CD, CANNON_X, CANNON_Y, crystalAlive, crystalBreak, fragReady, setTravel, get travelOpen(){ return travelOpen; }, drawCannon, BIOMES,
    GOLEM_COST, GOLEM_SPEED, GOLEM_BAG, GOLEM_DROP_WAIT_MS, GOLEM_AWAY, GOLEM_DROP_AWAY, GOLEM_GRAB_R, GOLEM_PEND_R, GOLEM_CHUNK_MISS, golemFindDrop, golemJumpChunk, golemPut, GOLEM_LAND_GRAB, GOLEM_HOP_WAIT, golemJumpWorth, golemSuck, GOLEM_FLOAT_MAX, GOLEM_WORK, GOLEM_WORK_SEC, golemWorkHere, golemCanAttack, golemCanHit, GOLEM_LEG, GOLEM_HOME_X, GOLEM_HOME_Y, GOLEM_SEEK, GOLEM_MOVE, GOLEM_JUMP, GOLEM_LAND, GOLEM_HOME, GOLEM_THROW,
    GOLEM_HOP_SEC, GOLEM_JUMP_SEC, GOLEM_SHOCK, golemShock, golemFallQ, golemFlyAdd, golemSave, golemFall, golemShockAt, sgGolem,
    golem, gscan, gscanStep, golemComp, golemLandBelow, golemLandAt, golemLift, updateGolem, golemUpgrade, golemBuilt, golemLv, golemBag, golemSpeed, drawGolem, ruinsHere, RUINS_STAGE,
    GOLEM_LV, GOLEM_TIERS, GOLEM_EVO_FRAG, GOLEM_AWK, GOLEM_DMG, GOLEM_SHOCK_PCT, GOLEM_SHOCK_HIT, GOLEM_SHOCK_MAX, golemTier, golemAwk, golemDmg, golemShockDmg, golemFunDmg, golemFunN,
    golemFuns, golemFists, GOLEM_FIST_N, GOLEM_FUN_MAX, GOLEM_FUN_MS, GOLEM_FIST_MS, golemShockHit, golemEvoMeter, golemIconKey,
    GEM_ICONS, GEMS, GEM_KEYS, GEM_N, GEM_SOCKETS, GEM_AWAKE_AT, GEM_HULL_LV, GEM_HULL, GEM_JITTER, GEM_PART_NAME, GEM_PARTS, gemOf, gemsOfPart, gemInfo, gemHave, gemSocket, gemSlots, gemSlotNeed, gemFits, gemUsed, gemFree, gemOwnedKeys, gemPut, gemTake, gemFreeSlot, gemApply, gemLoad, GEM_STAR_MAX, gemStar, gemStarText,
    gem, gemNeed, gemRoll, gemGot, gemClear, updateGem, gemShots, GEM_SHOT_MAX, gemFx, gemArcs, GEM_FX, GEM_FX_ART, gemWard, gemBombCount, gemAny: () => gemAnyOn, gemEvery: () => gemEveryK, gemMag: () => gemMagK, drawGem, gemSockRow, gemRender, gemTargets, gemStoreHTML, gemUiReset, gemUseKey, gemTapSocket, spawnGemDrop, DROP_GEM, dropIsGem, dropPct,
    gemBorns, gemBornAdd, GEM_BORN_MAX, GEM_BORN_MS, drawGemBorn, gemGetCard, ggEl, renderMatsModal, get matsTab(){ return matsTab; },
    GATE_COST, GATE_NAMES, GATE_N, GATE_EX, GATE_EY, GATE_IN, GATE_OUT, gate, gateBuild, gateBuilt, gateOn, gateLocked, updateGates, gateWarp, drawGates, PLANET_BYTES };})()`,
    context, { filename: "bish-bundle.js" });
  let t = 0;
  // ms = 画面のリフレッシュの間隔 (省くと 60Hz)
  const step = (n, ms) => { for (let i = 0; i < n; i++){ t += ms || 1000 / 60; audio.now = t / 1000; const q = rafQ; rafQ = []; q.forEach(f => f(t)); } };
  const runTimer = () => { const f = timer.fn; timer.fn = null; if (f) f(); return !!f; };
  /* 激レア鉱石の剣は、ほかの点検が掘っている間にたまたま拾うことがある (はじめての剣は自機に付く)。
     セーブに残った剣が次に起こしたゲームで勝手に振らないように、起こすたびに外しておく (剣の点検は自分で持たせる) */
  context.__G.state.swords = {}; context.__G.state.swordOn = {}; context.__G.swordLoad();
  return { G: context.__G, fire, step, els, calls, now: () => t, runTimer };
}

head("3. 起動");
let B;
const spareBoots = [];   // 別に起こしたゲーム (7. 重さ)。最後まで持っておく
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
// 地層 (ユーザーの指示: 地表はそのまま・少しでも地中に入るとぐっと硬い・惑星のまわりを全部掘らないと次の地層に歯が立たない)
{
  const L = G.LAYERS, n = G.layers, base = (i, m) => G.MATS[m].hp * (1 + 3 * Math.max(0, 1 - Math.hypot(i % G.D - G.GC, ((i / G.D) | 0) - G.GC) / G.SEA));
  let bad = 0, soft = 0;
  for (let i = 0; i < G.NCELL; i++){
    const m = G.ORIG[i]; if (!m) continue;
    if (Math.abs(G.MAXHP[i] - base(i, m) * L[G.LAYER[i]].hp) > 1) bad++;
    if (!G.LAYER[i]) soft++;
  }
  check(!bad && L[0].hp === 1 && L.every((l, k) => !k || (l.hp > L[k - 1].hp && l.d > L[k - 1].d && l.hp >= 10)) && n.total.reduce((a, b) => a + b, 0) === G.PLANET_TOTAL,
    `地層: ${L.map((l, k) => `${l.name} ${n.total[k].toLocaleString()} 個 (HP × ${l.hp})`).join(" / ")}`);
  check(n.press[0] === 0 && n.press.every((p, k) => !k || p === G.PRESS_MAX), `地圧: はじめは地表のほかの全部の地層に ${G.PRESS_MAX}`);
  // どれだけ掘れば、どの武器も通るか (いちばん強い武器 = 全部の装備の Lv100 と、ボットの大きな雷)
  let top = 0;
  for (const e of Object.values(G.EQUIPS)) if (e.dmg) top = Math.max(top, e.dmg[e.dmg.length - 1] * Math.max(e.boltMul || 1, e.burstMul || 1, e.backMul || 1));
  const open = 1 - top / G.PRESS_MAX;
  check(open >= 0.85 && open < 0.95, `上の地層を ${(open * 100).toFixed(0)}% 掘るまで、いちばん強い武器 (威力 ${top}) でも 1 ずつしか入らない (威力 60 なら ${((1 - 60 / G.PRESS_MAX) * 100).toFixed(0)}%)`);
  // 掘るほど地圧が下がり、全部掘ると 0 になる (別に数え直して、もとに戻す)
  const at = G.LAYER.findIndex((k, i) => k === 1 && G.ORIG[i] === G.MAT_ID.soil), was = [];
  const ar0 = G.cellDmg(250, at), poi0 = G.cellDmg(250, at, true);
  let k = 0;
  for (let i = 0; i < G.NCELL; i++) if (!G.LAYER[i] && G.cellAlive(i) && k++ < n.total[0] / 2){ was.push(i); G.DEAD[i] = 1; }
  G.layerRecount(); const half = n.press[1];
  for (let i = 0; i < G.NCELL; i++) if (!G.LAYER[i] && G.cellAlive(i)){ was.push(i); G.DEAD[i] = 1; }
  G.layerRecount(); const none = n.press[1], next = n.press[2], ar1 = G.cellDmg(250, at), now2 = G.layerNow();
  for (const i of was) G.DEAD[i] = 0;
  G.layerRecount();
  check(ar0 === 1 && poi0 === 1 && Math.abs(half - G.PRESS_MAX / 2) <= 1 && none === 0 && next === G.PRESS_MAX && ar1 === 250 && now2 === 1 && G.layerNow() === 0,
    `惑星のまわりを掘るほど次の地層の地圧が下がる: 手つかず 1 ずつ (毒も) → 半分で ${half} → 全部で 0 (威力 250 がそのまま入る)・その下の地層はまだ ${next}`);
  /* 化石ボットの太古の力 (ユーザーの声「地表を削りきったあと、ブロックが削れるのがかなり遅い」: data/fossil.js の fosAnc・data/planet.js の cellDmg):
     装甲と地圧を引いて残った分に、地層の硬さを無視する分を掛ける。地圧のあるうちは 1 のまま (地層を掘りつくして進むきまりは変えない)・地表は変わらない */
  {
    const E = G.EQUIPS, W = G.state.wlv, keep = Object.assign({}, W), ancs = [];
    for (const f of G.FOSSILS){ const e = E[f.bot]; for (let lv = 1; lv <= G.FOS_LV; lv++) ancs.push(G.fosAnc(e, lv)); }
    const grow = G.FOSSILS.every(f => { const e = E[f.bot]; let p = -1; for (let lv = 1; lv <= G.FOS_LV; lv++){ const a = G.fosAnc(e, lv); if (!(a > p) || a >= 1) return false; p = a; } return true; });
    const hit = (lv, i) => { W.bot_trilo = lv; G.hitAnc = G.fosAnc(E.bot_trilo); const d = G.cellDmg(60, i); G.hitAnc = 0; return d; };
    const sky = G.LAYER.findIndex((k, i) => k === 0 && G.ORIG[i] === G.MAT_ID.soil && G.GEN[i] === G.ORIG[i]);
    const p1 = hit(1, at);                         // 地圧がある (手つかず)
    for (const i of was) G.DEAD[i] = 1;
    G.layerRecount();
    const d1 = hit(1, at), d30 = hit(G.FOS_LV, at), plain = G.cellDmg(60, at), top0 = hit(G.FOS_LV, sky);
    for (const i of was) G.DEAD[i] = 0;
    G.layerRecount();
    for (const k in W) delete W[k];
    Object.assign(W, keep);
    const mul = lv => d => Math.abs(d - Math.round(60 * G.ancMulOf(L[1].hp, G.fosAnc(E.bot_trilo, lv)))) <= 0;
    check(grow && p1 === 1 && plain === 60 && mul(1)(d1) && mul(G.FOS_LV)(d30) && top0 === 60 && Number.isInteger(d1) && Number.isInteger(d30) && G.hitAnc === 0,
      `化石ボットの太古の力: 地層の硬さを Lv1 で ${Math.round(Math.min(...ancs) * 100)}% → 進化 3 で ${Math.round(Math.max(...ancs) * 100)}% 無視する (${L[1].name}の土に 威力 60 が ${plain} → 三葉虫 Lv1 ${d1.toLocaleString()}・Lv${G.FOS_LV} ${d30.toLocaleString()})・地圧のあるうちは 1・地表は変わらない`);
  }
  /* 蒸気ドリルの圧 (組み合わせの装備: game/steam.js・data/planet.js の hitMul): 装甲と地圧を引いて残った分にだけ掛ける。地圧のあるうちは 1 のまま */
  {
    const e = G.EQUIPS.drill_steam, top = G.weaponStat(e, "press", G.weaponMaxLv(e)) / 100;
    const sky = G.LAYER.findIndex((k, i) => k === 0 && G.ORIG[i] === G.MAT_ID.stone && G.GEN[i] === G.ORIG[i]);
    const ar = G.cellAr(sky), dmg = ar + 40;
    const at1 = (m, i) => { G.hitMul = m; const d = G.cellDmg(dmg, i); G.hitMul = 1; return d; };
    const pressed = at1(top, at), plain = at1(1, sky), full = at1(top, sky), half = at1(1 + (top - 1) / 2, sky);
    const tbl = e.dmg.every(Number.isInteger) && e.dmg.at(-1) <= 300 && [...Array(G.weaponMaxLv(e))].every((_, l) => Number.isInteger(G.weaponStat(e, "press", l + 1)));
    check(pressed === 1 && plain === 40 && full === Math.round(40 * top) && half === Math.round(40 * (1 + (top - 1) / 2)) && G.hitMul === 1 && tbl,
      `蒸気ドリルの圧: 装甲を引いた残りに掛ける (地表の石に 装甲 + 40 の威力が ${plain} → 半分の圧 ${half}・満圧 ${full} = 最大 ${top} 倍)・地圧のあるうちは 1 のまま`);
  }
}
/* ここから先の点検 (武器・サブ機・音・重さ …) は、地層の硬さと地圧を切った星で行う (硬さの点検は上と「10. バランス」) */
const softPlanet = g => { g.layers.hard = false; for (let i = 0; i < g.NCELL; i++) if (g.ORIG[i]){ const a = g.DEAD[i] === 0; g.MAXHP[i] = g.cellMaxHp(i, g.ORIG[i]); if (a) g.HP[i] = g.MAXHP[i]; } g.layerRecount(); };
const hardPlanet = g => { g.layers.hard = true; for (let i = 0; i < g.NCELL; i++) if (g.ORIG[i]){ g.MAXHP[i] = g.cellMaxHp(i, g.ORIG[i]); if (!g.DEAD[i]) g.HP[i] = g.MAXHP[i]; } g.layerRecount(); };
// ダメージと HP は 1 以上の整数 (BISH のきまり: 最小ダメージは 1、小数は使わない)
const hpNotInt = () => { let n = 0; for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i] && (!Number.isInteger(G.MAXHP[i]) || G.MAXHP[i] < 1 || !Number.isInteger(G.HP[i]) || G.HP[i] > G.MAXHP[i])) n++; return n; };
{
  const badMat = G.MAT_LIST.filter(m => !Number.isInteger(m.hp) || m.hp < 1).map(m => m.key);
  check(!badMat.length && !hpNotInt(), badMat.length ? `素材の hp が整数でない: ${badMat.join(", ")}` : "ブロックの HP はすべて 1 以上の整数");
  const bad = [];
  for (const [k, e] of Object.entries(G.EQUIPS)){
    // 化石ボット (fossil: 図鑑の種類。data/fossil.js): FOS_LV (30) 段・強化は化石だけ・Lv10・20・30 で進化 (ユーザーの指示: はじまりの星の装備は全部 3 段階に進化・化石も)。
    // 攻撃しないものは pow (段ごとの性能。強化するほど上がる)。進化の追加効果の威力は fxDmg (整数。ティラノは dmg)
    if (e.fossil){
      const nLv = G.weaponMaxLv(e), tab = e.dmg || e.pow, fx = e.fxDmg || e.dmg, inc = (t, int) => Array.isArray(t) && t.length === G.FOS_LV && t.every((v, i) => v > 0 && (!i || v > t[i - 1]) && (!int || Number.isInteger(v)));
      if (!G.FOS_BY_KEY[e.fossil] || G.FOS_BY_KEY[e.fossil].bot !== k) bad.push(`${k}: 化石ボットの種類 ${e.fossil}`);
      if (e.kind !== "bot" || !e.awake || !e.awk || G.awakeTiers(e).join() !== "1,2,3" || G.weaponMaxAwake(e) !== 3) bad.push(`${k}: 化石ボットはボットで、Lv10・20・30 で進化する`);
      if (!inc(tab, !!e.dmg) || !inc(fx, true)) bad.push(`${k}: 段ごとの性能と進化の威力は ${G.FOS_LV} 段・強化するほど上がる (威力は整数)`);
      if (!Array.isArray(e.up) || e.up.length !== nLv - 1 || e.up.some((c, i) => Object.keys(c).join() !== ((i + 2) % G.AWAKE_EVERY ? "fossil" : G.FRAG_KEY)) || Object.keys(e.cost || {}).join() !== "fossil") bad.push(`${k}: 復元と強化は化石だけ (進化の段はフラグメントだけ)`);
      continue;
    }
    // 回収の装備 (grab: フラワーボット) は攻撃しない: dmg・hz の代わりに、段ごとの回収範囲の表 grab (強化するほど広がる整数)
    if (e.grab){
      if (e.dmg || e.hz) bad.push(`${k}: 回収の装備は dmg / hz を持たない`);
      if (!Array.isArray(e.grab) || e.grab.length !== 100 || e.grab.some((r, i) => !Number.isInteger(r) || r <= G.DROP_MAG_R || (i && r <= e.grab[i - 1]))) bad.push(`${k}: 回収範囲 grab は 100 段・吸引範囲より広い整数・強化するほど広がる`);
      if (e.kind !== "bot") bad.push(`${k}: 回収の装備はボット`);
    } else if (!Array.isArray(e.dmg) || !e.dmg.length) { bad.push(`${k}: dmg は段ごとの配列`); continue; }
    const nLv = G.weaponMaxLv(e);
    if (!Array.isArray(e.up) || e.up.length !== nLv - 1) bad.push(`${k}: 強化の段 up は段の数より1つ少ない (${(e.up || []).length} / ${nLv - 1})`);
    if (!e.grab && (!Number.isInteger(e.hz) || e.hz < 1)) bad.push(`${k}: hz は 1 以上の整数`);
    // 覚醒で強くなる性能: もとの値があり、どの段でも数 (本数・個数は整数、hz は 0.5 きざみ)
    if (!e.awake) bad.push(`${k}: 覚醒の効果 awake が無い`);
    else for (const ak of [e.awake.key, e.awake.key2].filter(Boolean)) for (let lv = 1; lv <= nLv; lv++){   // 2 つ目の性能 (key2) も
      const v = G.weaponStat(e, ak, lv);
      if (typeof e[ak] !== "number" || !isFinite(v) || (!["radius", "roll", "boltR"].includes(ak) && !Number.isInteger(ak === "hz" ? v * 2 : v)) || v < e[ak]){ bad.push(`${k} Lv${lv}: 覚醒の ${ak} = ${v}`); break; }
    }
    // 飛び道具: 銃口と弾の性能がある
    if (e.shot && !(Array.isArray(e.muzzles) && e.muzzles.length && (e.shot.speed > 0 || ["ray", "boom", "prism", "flame"].includes(e.shot.mode)) && G.SFX[e.shot.snd] && e.shot.range > 0 && e.shot.r > 0 && Number.isInteger(e.count))) bad.push(`${k}: 飛び道具の muzzles / shot / count`);
    if ("enHits" in e) bad.push(`${k}: 耐久は装備ごとに使わない (enHits は廃止。掘っている間の ENERGY_WORK だけ: data/ship.js)`);
    (e.dmg || []).forEach((d, i) => {
      if (!Number.isInteger(d) || d < 1) bad.push(`${k} Lv${i + 1}: 威力 ${d}`);
      if (i && d <= e.dmg[i - 1]) bad.push(`${k} Lv${i + 1}: 強化しても威力が上がらない (${e.dmg[i - 1]} → ${d})`);
      for (const m of G.MAT_LIST){ const x = G.blockDmg(d, m.id); if (!Number.isInteger(x) || x < 1) bad.push(`${k} Lv${i + 1} → ${m.key}: ${x}`); }
    });
  }
  check(!bad.length, bad.length ? `威力が整数でない・段がおかしい: ${bad.slice(0, 3).join(" | ")}` : `武器 ${Object.values(G.EQUIPS).filter(e => e.dmg).length} 種の威力は全部の段で 1 以上の整数・強化するほど上がる・装甲を引いても 1 以上 (回収の装備 ${Object.values(G.EQUIPS).filter(e => e.grab).length} 種は回収範囲が段ごとに広がる)`);
  const badAr = G.MAT_LIST.filter(m => !Number.isInteger(m.ar) || m.ar < 0).map(m => m.key);
  check(!badAr.length, badAr.length ? `素材の装甲 ar が 0 以上の整数でない: ${badAr.join(", ")}` : "素材の装甲はすべて 0 以上の整数");
  const lv0 = G.state.lv, badHp = [];
  for (let lv = 1; lv <= 150; lv++) for (let h = 1; h <= G.HULL.length; h++){ const v = G.shipMaxHp(lv, h); if (!Number.isInteger(v) || v < 1) badHp.push(`Lv${lv} 船体${h}: ${v}`); }
  G.state.lv = lv0;
  check(!badHp.length && Number.isInteger(G.state.hp), badHp.length ? `耐久の上限が整数でない: ${badHp.slice(0, 3).join(" | ")}` : `耐久の上限は自機 Lv 1〜150 ・船体 ${G.HULL.length} 段で整数`);
}

/* 使い道の無かった地表の素材の武器 (氷・珊瑚・雪・腐葉土・果実): 1 秒に当たるブロックの数と、その威力の組 [[数, 威力], …]。ほかの武器は null
   強さの順の点検 (6. 遊び) と、星核までの見積もり (10. バランス) の両方で使う */
const areaN = (g, r) => Math.PI * r * r / (g.BS * g.BS) * 0.5 + 1;
function natHits(g, e, l){
  const d = g.weaponDmg(e, l), st = q => g.weaponStat(e, q, l);
  if (e.worm) return [[st("hz") * (st("segs") + 1) * 0.5, d]];                          // 頭と節の半分がブロックの中
  if (e.seeds) return [[areaN(g, st("radius")) * e.hz, d], [areaN(g, e.seedR) * 0.7 * st("seeds") * e.hz, Math.max(1, Math.floor(d * e.seedPct / 100))]];   // 種の 3 割は何にも当たらない
  const n = e.shot ? st("hz") * g.weaponShots(e, l) : 0, wide = e.shot ? 1 + (st("radius") - e.radius) * 0.12 : 0;
  if (e.kind === "ice") return [[n * 0.8, d], [n * 0.2, d]];                            // 貫く数
  if (e.kind === "coral") return [[n * wide / 2, d], [n * wide / 2, d * e.backMul]];    // 行きと帰り
  if (e.kind === "snow") return [[n * wide, d]];
  return null;
}
const natPower = (g, e, l) => natHits(g, e, l).reduce((r, [n, q]) => r + n * q, 0);

softPlanet(G);
/* スマホのスティック (ユーザーの声「感度が高すぎる」。game/input.js の stickAxis・ui/mobile.js):
   触れた所が中心 (触れただけでは動かない)・少し倒すとゆっくり・指のふるえで向きが揺れない・8 方向に吸い付く */
{
  const R = 62, o = { x: 0, y: 0, mag: 0, ra: NaN }, bad = [];
  const at = (dx, dy, keep) => { if (!keep) o.ra = NaN; return G.stickAxis(dx, dy, R, o); };
  const deg = a => a * 180 / Math.PI, ang = () => deg(Math.atan2(o.y, o.x));
  // 速さ: 遊びの中は 0・出た直後はゆっくり・倒すほど速い・振れ幅の 9 割で最大
  let prev = 0;
  for (let d = 0; d <= R + 30; d += 0.5){ const m = at(d, 0).mag; if (m < prev - 1e-9 || m > 1){ bad.push(`${d}px で速さ ${m}`); break; } prev = m; }
  const mDead = at(G.STICK_DEAD - 0.5, 0).mag, mStart = at(G.STICK_DEAD + 3, 0).mag, mHalf = at((G.STICK_DEAD + R) / 2, 0).mag, mFull = at(R * 0.95, 0).mag;
  if (mDead !== 0) bad.push("遊びの中で動く");
  if (!(mStart > 0 && mStart < 0.15)) bad.push(`遊びを出た直後の速さ ${mStart.toFixed(2)}`);
  if (!(mHalf < 0.5)) bad.push(`半分倒した速さ ${mHalf.toFixed(2)}`);
  if (mFull !== 1) bad.push(`振れ幅の 95% の速さ ${mFull.toFixed(2)}`);
  // 向き: 8 方向の近くはちょうどその方向・外側はつながっていて、どの向きにも向ける
  let pa = deg(G.stickSnap(-Math.PI)), gap = 0;
  for (let a = -180 + 0.1; a <= 180; a += 0.1){
    const s = deg(G.stickSnap(a * Math.PI / 180));
    if (s < pa - 1e-9){ bad.push(`向き ${a.toFixed(1)}° で戻る`); break; }
    gap = Math.max(gap, s - pa); pa = s;
  }
  if (gap > 0.25) bad.push(`向きが ${gap.toFixed(2)}° 飛ぶ`);
  if (at(40, 40 * Math.tan((G.STICK_SNAP - 1) * Math.PI / 180)).y !== 0 || Math.abs(ang() - 0) > 1e-9) bad.push("真横の近くで吸い付かない");
  if (Math.abs((at(40, 41.5), ang()) - 45) > 1e-9) bad.push("斜めの近くで吸い付かない");
  if (Math.abs((at(40, 40 * Math.tan(25 * Math.PI / 180)), ang()) - 25) > 6) bad.push(`25° に倒して ${ang().toFixed(1)}°`);
  // 指のふるえ: 25° の向きで 1.5px 揺れても向きは変わらず、90° 曲げたらすぐ曲がる
  const a25 = 25 * Math.PI / 180, px = 20 * Math.cos(a25), py = 20 * Math.sin(a25);
  at(px, py); const x0 = o.x, y0 = o.y;
  G.stickAxis(px - 1.5 * Math.sin(a25), py + 1.5 * Math.cos(a25), R, o);
  if (o.x !== x0 || o.y !== y0) bad.push("指のふるえで向きが揺れる");
  G.stickAxis(-py, px, R, o);
  if (Math.abs(ang() - deg(G.stickSnap(a25 + Math.PI / 2))) > 1e-6) bad.push("曲げてもすぐ曲がらない");
  // 触れた所が中心: どこに触れても動かない・ずらすと動く・振れ幅の外へ出ると中心がついてくる (切り返しが早い)・離すと止まる
  const T = G.touchAxis, ev = (type, x, y) => B.fire("stickZone", type, { pointerId: 7, clientX: x, clientY: y, preventDefault(){} });
  for (const [x, y] of [[300, 500], [700, 300], [1000, 700]]){
    ev("pointerdown", x, y);
    if (!T.on || T.mag !== 0 || G.readMoveInput(0) !== null) bad.push(`(${x}, ${y}) に触れただけで動く (速さ ${T.mag})`);
    ev("pointermove", x + 30, y);
    if (!(T.x === 1 && T.mag > 0 && T.mag < 0.6)) bad.push(`30px 右へずらして 向き ${T.x.toFixed(2)}・速さ ${T.mag.toFixed(2)}`);
    ev("pointermove", x + 200, y); ev("pointermove", x + 200 - R - 30, y);
    if (!(T.x === -1 && T.mag > 0)) bad.push(`右へ大きくずらしたあと、指 1 本分 (${R + 30}px) 戻して左へ向かない`);
    ev("pointerup", x, y);
    if (T.on || T.mag !== 0 || G.readMoveInput(0) !== null) bad.push("離しても止まらない");
  }
  /* 端に触れても急に動かないが、押せばすぐ動き出す (ユーザーの声「コントローラーを直して」)。
     中心を内側へずらす量を 土台の半分 (66px) から 20px に縮めたので、ずらした分の遊びも小さい
     (前は親指が下の端に行くと、90px 動かすまで動き出さなかった) */
  ev("pointerdown", 1199, 799);
  const edge0 = T.mag;
  ev("pointermove", 1189, 789); const edge1 = T.mag;   // 指のふるえほど: まだ動かない
  ev("pointermove", 1150, 750); const edge2 = T.mag;   // 内へ押した: ゆっくり動き出す
  ev("pointermove", 1000, 734);
  if (edge0 !== 0 || edge1 !== 0 || !(edge2 > 0 && edge2 < 0.5) || !(T.x < -0.9 && T.mag > 0))
    bad.push(`場所の右下の角に触れて 速さ ${edge0.toFixed(2)} → ${edge1.toFixed(2)} → 押して ${edge2.toFixed(2)}・内へずらして向き ${T.x.toFixed(2)}`);
  ev("pointerup", 1000, 734);
  // 指を置き直したら新しい指が中心になり、場所の外で離しても止まる (押しっぱなしのまま飛び続けない)
  ev("pointerdown", 400, 500); ev("pointermove", 460, 500);
  B.fire("stickZone", "pointerdown", { pointerId: 9, clientX: 300, clientY: 400, preventDefault(){} });
  if (T.mag !== 0) bad.push(`指を置き直しても前の指のまま (速さ ${T.mag.toFixed(2)})`);
  B.fire("stickZone", "pointermove", { pointerId: 9, clientX: 360, clientY: 400, preventDefault(){} });
  if (!(T.x === 1 && T.mag > 0)) bad.push("置き直した指で動かない");
  B.fire("window", "pointerup", { pointerId: 9, clientX: 0, clientY: 0, preventDefault(){} });
  if (T.on || T.mag !== 0) bad.push("場所の外で指を離しても止まらない");
  const mob = fs.readFileSync(path.join(ROOT, "css/mobile.css"), "utf8"), zi = sel => +((mob.match(new RegExp(`${sel} \\{[^}]*z-index:(\\d+)`)) || [])[1]);
  if (!(zi("#mBtns") > zi("#stickZone"))) bad.push("» / ズームのボタンがスティックの場所より下にある (css/mobile.css の z-index)");
  check(!bad.length, bad.length ? `スマホのスティック: ${bad.join(" | ")}` :
    `スマホのスティック: 触れた所が中心 (触れただけ・端に触れても動かない。端は押せばすぐ動く)・速さ 遊びの外 ${mStart.toFixed(2)} → 半分 ${mHalf.toFixed(2)} → 9 割で 1・指のふるえで向きが揺れない・8 方向に ${G.STICK_SNAP}° 吸い付く・指を置き直せる・場所の外で離しても止まる`);
}

/* アップデート情報 (ユーザーの指示: 設定ボタンの左に。どんな変更をしたか分かりやすく書いていく。data/news.js・ui/news.js) */
{
  const bad = [], N = G.NEWS, html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  // v は 日付 + 同じ日の番号 (-2 から)。番号は数で比べる (文字で比べると -10 が -9 より古くなる)
  const vKey = v => { const m = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?$/.exec(v); return m ? [m[1], +(m[2] || 1)] : null; };
  const newer = (a, b) => { const x = vKey(a), y = vKey(b); return !!x && !!y && (x[0] > y[0] || (x[0] === y[0] && x[1] > y[1])); };
  N.forEach((n, i) => {
    if (!/^\d{4}-\d{2}-\d{2}(-\d+)?$/.test(n.v)) bad.push(`v「${n.v}」は YYYY-MM-DD (同じ日の 2 つ目は -2)`);
    if (i && !newer(N[i - 1].v, n.v)) bad.push(`${n.v} が ${N[i - 1].v} より上にない (新しいものが上・同じ v は 1 つ)`);
    if (!n.title) bad.push(`${n.v}: 見出しが無い`);
    if (!Array.isArray(n.items) || !n.items.length) bad.push(`${n.v}: 項目が無い`);
    for (const it of n.items || []){
      if (!G.NEWS_TAGS[it[0]]) bad.push(`${n.v}: 種類「${it[0]}」(new / up / bal / fix)`);
      if (typeof it[1] !== "string" || !it[1] || /[<>`]/.test(it[1])) bad.push(`${n.v}: 文に HTML やコードの印「${String(it[1]).slice(0, 20)}」`);
    }
  });
  if (!(html.indexOf('id="newsBtn"') > 0 && html.indexOf('id="newsBtn"') < html.indexOf('id="gearBtn"') && html.indexOf('id="mMenuNews"') < html.indexOf('id="mMenuGear"')))
    bad.push("ボタンが設定ボタンの左 (前) にない");
  // まだ読んでいなければ点 → 開くと読んだことになり点が消える・いちばん新しいものだけ NEW・ゲームが止まる・ほかの画面とは同時に開かない
  G.state.newsSeen = "";
  B.fire("settingsClose", "click", {}); B.fire("newsClose", "click", {});
  const dot0 = !B.els.newsDot.hidden && !B.els.mNewsDot.hidden;
  B.fire("newsBtn", "click", {});
  const h = B.els.newsList._h || "", nNew = (h.match(/nw-new/g) || []).length;
  if (!dot0 || !G.newsOpen || G.state.newsSeen !== N[0].v || !B.els.newsDot.hidden || !B.els.mNewsDot.hidden) bad.push(`点 ${dot0} → 開いて ${G.newsOpen}・読んだ ${G.state.newsSeen}・点 ${!B.els.newsDot.hidden}`);
  if (nNew !== 1 || (h.match(/<li>/g) || []).length !== N.reduce((s, n) => s + n.items.length, 0)) bad.push(`はじめて開いて NEW ${nNew} 個・項目 ${(h.match(/<li>/g) || []).length}`);
  if (!/newsOpen/.test(G.isPaused.toString())) bad.push("開いている間ゲームが止まらない (isPaused)");
  G.setSettings(true);
  if (G.newsOpen || !G.settingsOpen) bad.push("設定を開いてもアップデート情報が閉じない");
  B.fire("mMenuNews", "click", {});
  if (!G.newsOpen || G.settingsOpen) bad.push("アップデート情報を開いても設定が閉じない");
  B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
  if (G.newsOpen) bad.push("Esc で閉じない");
  check(!bad.length, bad.length ? `アップデート情報: ${bad.join(" | ")}` :
    `アップデート情報: ${N.length} 回分・${N.reduce((s, n) => s + n.items.length, 0)} 項目 (いちばん新しいのは ${N[0].v})・設定ボタンの左・読んでいなければ点・開くとゲームが止まる・ほかの画面とは同時に開かない`);
}

/* 設定の「削った惑星を全部戻す」(ユーザーの指示): 全部の星の惑星のセーブを消し、レベル・倉庫はそのまま。
   落ちている素材・残骸は倉庫へ、フラグメントは持ち物へ。自機は宇宙基地から (位置 NaN) */
{
  const store0 = { ...store }, Br = boot(), Gr = Br.G, Sr = Gr.state;
  Sr.lv = 9; Sr.mats.stone = 3; Sr.frag = 10; Sr.px = 123; Sr.py = 456;
  Sr.wreckX = 1; Sr.wreckY = 2; Sr.wreckMats = { soil: 2 };
  Gr.spawnDrop(0, -4000, Gr.MAT_ID.stone, 0, 4);
  Gr.spawnDrop(0, -4000, Gr.DROP_FRAG, 0, 5);
  store[Gr.planetKeyOf(0)] = "x"; store[Gr.planetKeyOf(1)] = "y";
  let reloaded = 0;
  const went = Gr.restorePlanets(() => { reloaded++; }), sv = JSON.parse(store[Gr.SAVE_KEY] || "{}");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check(went && reloaded === 1 && html.includes('id="restorePlanetBtn"') && !store[Gr.planetKeyOf(0)] && !store[Gr.planetKeyOf(1)]
    && sv.lv === 9 && sv.mats.stone === 7 && sv.mats.soil === 2 && sv.frag === 15 && sv.px === null && !Object.keys(sv.wreckMats).length && sv.drops === "",
    `設定の「削った惑星を全部戻す」: 全部の星の惑星を新しく・レベル ${sv.lv} と倉庫はそのまま (石 3 + 落ちていた 4 = ${sv.mats.stone}・残骸の土 ${sv.mats.soil}・フラグメント 10 + 5 = ${sv.frag})・自機は宇宙基地から`);
  for (const k of Object.keys(store)) delete store[k];
  Object.assign(store, store0);
}

/* GitHub Pages (ユーザーの指示: ブランチは master 1 つだけ・master に push するたびに毎回デプロイ。.github/workflows/pages.yml):
   master の push で出す・index.html が読むもの・音楽・図鑑を「集める」に全部入れている */
{
  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/pages.yml"), "utf8"), html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const have = new Set(((wf.match(/cp -R ([^\n]+) _site\//) || [])[1] || "").trim().split(/\s+/)), need = new Set(["index.html", G.MUSIC_SRC.split("/")[0]]);
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) need.add(m[1].split("/")[0]);
  const miss = [...need].filter(n => !have.has(n)), gal = /cp tools\/gallery\.html tools\/gallery\.js _site\/tools\//.test(wf), every = /branches: \["master"\]/.test(wf);
  // 古い CSS / JS が残らないように、出すときに読み込みへ版 ?v= を付ける (同じ式で、index.html の CSS / JS の読み込みが全部置きかわるか)
  const refRe = /((?:src|href)="[^"?#:]+\.(?:css|js))"/g, nRef = (html.match(refRe) || []).length;
  const ver = /sed -i -E 's@\(\(src\|href\)="\[\^"\?#:\]\+\\\.\(css\|js\)\)"@\\1\?v='"\$v"'"@g'/.test(wf) && (html.replace(refRe, '$1?v=x"').match(/\?v=x"/g) || []).length === nRef && nRef > 0;
  check(!miss.length && gal && every && ver, `GitHub Pages: ` + (miss.length ? `出していない ${miss.join(", ")} (.github/workflows/pages.yml の「集める」に足す)` : !gal ? "図鑑 (tools/gallery.*) を出していない" : !every ? "master の push で出す設定になっていない" :
    !ver ? "CSS と JS の読み込みに版 ?v= を付けていない (古いファイルが残ってこわれる)" :
    `master の push で出す・遊ぶのに要るもの (${[...need].join("・")}) と図鑑を全部出している・CSS と JS の読み込み ${nRef} 個に版を付けて古いものを残さない`));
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
    if (e.awake && G.AWAKE_FRAG.length < G.weaponMaxAwake(e)) missing.push(`装備「${e.name}」の覚醒 ${G.weaponMaxAwake(e)} 回分の値段 AWAKE_FRAG`);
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
  // 覚醒の段 (覚醒 3・6・最大) の絵と追加効果 (ユーザーの指示: 見た目が大きく変わり、攻撃の追加効果が付く)
  //   DOM の絵 (art・icon) と、キャンバスで焼く部品 (render/ の tierArt と「名前 + AWK_SUFFIX」) の 3 段がそろっているか
  let tierN = 0, descN = 0;
  {
    const effName = new Set(), effDesc = new Set(), need = new Set(), T = G.AWAKE_TIERS;
    /* 効果の小さな解説 (ユーザーの指示: 覚醒の効果はわかりやすいように小さく解説する。AWK の desc → 強化の詳細のバッジ):
       どの段にも書いてある・12 字まで・数字は書かない (数字は性能の表が変わると古くなる)・どれも別の文 */
    const descNG = (a, who) => {
      if (!a.desc) missing.push(`${who}「${a.name}」の小さな解説 desc (data/equipment.js の AWK)`);
      else if (a.desc.length > 12 || /[0-9０-９]/.test(a.desc)) missing.push(`${who}「${a.name}」の解説「${a.desc}」は 12 字まで・数字は書かない`);
      else if (effDesc.has(a.desc)) missing.push(`効果の解説「${a.desc}」が 2 つある (効果は全部ちがうもの)`);
      else { effDesc.add(a.desc); descN++; }
    };
    for (const s of scripts.filter(s => s.startsWith("js/render/"))){
      const src = sources[s] || "";
      for (const m of src.matchAll(/tierArt\([^,()]+,\s*t,\s*"([^"]+)"/g)) need.add(m[1]);
      for (const line of src.split("\n")) if (/AWK_SUFFIX|const WORM_PARTS|ballName:/.test(line)) for (const m of line.matchAll(/"([a-z]+\/[A-Za-z0-9_]+)"/g)) need.add(m[1]);
    }
    for (const [k, e] of Object.entries(G.EQUIPS)){
      if (!e.awake) continue;
      if (!Array.isArray(e.awk) || e.awk.length !== 3 || !e.awk.every(a => a && a.name)){ missing.push(`装備「${e.name}」の覚醒の段の効果 awk (3 段: data/equipment.js の AWK)`); continue; }
      for (const a of e.awk){ if (effName.has(a.name)) missing.push(`覚醒の効果の名前「${a.name}」が 2 つある (効果は全部ちがうもの)`); effName.add(a.name); descNG(a, `装備「${e.name}」の${G.awakeWord(e)}`); }
      need.add(e.art); if (e.icon) need.add(e.icon);
      const Te = G.awakeTiers(e), lv = [1, Te[0] * G.AWAKE_EVERY - 1, Te[0] * G.AWAKE_EVERY, Te[1] * G.AWAKE_EVERY, G.weaponMaxLv(e)], want = [0, 0, 1, 2, 3];
      lv.forEach((l, i) => { if (G.awakeTier(e, l) !== want[i] || G.equipArt(e, l) !== e.art + G.AWK_SUFFIX[want[i]] || G.equipIcon(e, l) !== (e.icon || e.art) + G.AWK_SUFFIX[want[i]])
        missing.push(`装備「${e.name}」の Lv${l} の${G.awakeWord(e)}の段 ${G.awakeTier(e, l)} (${G.awakeWord(e)} ${Te.join("・")} で段 1・2・3) と絵の名前 ${G.equipArt(e, l)}`); });
    }
    for (const n of need) for (let t = 1; t <= 3; t++){ tierN++; if (!G.SVG_ASSETS[n + G.AWK_SUFFIX[t]]) missing.push(`覚醒の段 ${t} の絵 ${n + G.AWK_SUFFIX[t]} (js/svg/awake-equip.js・awake-nature.js)`); }
    // 攻撃の追加効果の絵: AWK_FX と同じ番号で AWK_FX_ART (render/awake-fx.js) に並ぶ
    const fx = Object.keys(G.AWK_FX);
    if (G.AWK_FX_ART.length !== fx.length || fx.some((f, i) => G.AWK_FX[f] !== i)) missing.push(`覚醒の効果の絵の表 AWK_FX_ART (${G.AWK_FX_ART.length} 個) と AWK_FX (${fx.length} 個) の番号`);
    G.AWK_FX_ART.forEach((a, i) => { if (!G.SVG_ASSETS[a[0]] || !(a[1] > 0)) missing.push(`覚醒の効果「${fx[i]}」の絵 ${a[0]} (js/svg/awake-fx.js)`); });
    // 覚醒の追加効果のバッジ (強化の詳細の覚醒メーター): 段ごとの枠と鍵・装備ごとに 3 つのアイコン awk/<装備>_<段> (js/svg/awake-icons.js)
    for (let t = 1; t <= 3; t++) if (!G.SVG_ASSETS["awk/frame_" + t]) missing.push(`覚醒のバッジの枠 awk/frame_${t} (js/svg/awake-icons.js)`);
    if (!G.SVG_ASSETS["awk/lock"]) missing.push("覚醒のバッジの鍵 awk/lock (js/svg/awake-icons.js)");
    for (const [k, e] of Object.entries(G.EQUIPS)) if (e.awk) for (let t = 1; t <= 3; t++){ tierN++; if (!G.SVG_ASSETS[`awk/${k}_${t}`]) missing.push(`覚醒の効果「${e.awk[t - 1].name}」のバッジのアイコン awk/${k}_${t} (js/svg/awake-icons.js)`); }
    // 遺跡のゴーレムの進化 (3 段。ユーザーの指示): 効果の名前はほかと重ねない・バッジのアイコンと、タイルのアイコンの段がそろっている
    G.GOLEM_AWK.forEach((a, k) => {
      if (effName.has(a.name)) missing.push(`進化の効果の名前「${a.name}」が 2 つある (効果は全部ちがうもの)`);
      effName.add(a.name);
      descNG(a, "ゴーレムの進化");
      tierN++;
      if (!G.SVG_ASSETS[`awk/golem_${k + 1}`]) missing.push(`ゴーレムの進化「${a.name}」のバッジのアイコン awk/golem_${k + 1} (js/svg/awake-icons.js)`);
      if (!G.SVG_ASSETS[`ui/golem${G.AWK_SUFFIX[k + 1]}`]) missing.push(`ゴーレムの進化 ${k + 1} のタイルのアイコン ui/golem${G.AWK_SUFFIX[k + 1]} (js/svg/ruins.js)`);
    });
    if (G.golemIconKey(G.GOLEM_TIERS[2]) !== "golem" + G.AWK_SUFFIX[3] || G.golemIconKey(1) !== "golem") missing.push("ゴーレムのタイルのアイコンが進化の段で変わる (ui/panel.js の golemIconKey)");
    /* 追加効果は、付いたあとの覚醒 1 回ごとに少しずつ育つ (ユーザーの指示: 攻撃回数が増えたり豪華に。data/equipment.js の AWK_GROW):
       覚醒 3・6 (化石ボットは進化 1・2) の効果は、付いてから最大の覚醒まで 1 回ごとにどれかの数字が変わり、最大で AWK_GROW の数字になる。
       数 (AWK_INT) は整数のまま・NaN なし・伸びる数字はもとの効果にある数字だけ。最大の段の効果 (覚醒 10) は付いたときが最後なので育たない */
    for (const [k, e] of Object.entries(G.EQUIPS)){
      if (!e.awk) continue;
      const Gr = G.AWK_GROW[k], T = G.awakeTiers(e), M = G.weaponMaxAwake(e), who = `${e.name}の追加効果`;
      if (!Gr || Gr.length !== 2) { missing.push(`${who}の育ち方 AWK_GROW.${k} (段 1・2 の 2 つ。data/equipment.js)`); continue; }
      for (let t = 1; t <= 2; t++){
        const g = Gr[t - 1], base = e.awk[t - 1], up = e.awkUp && e.awkUp[t - 1], name = `${who}「${base.name}」`;
        if (!g || !Object.keys(g).length) { missing.push(`${name}の育ち方 (AWK_GROW.${k}[${t - 1}])`); continue; }
        for (const q in g) if (typeof base[q] !== "number" || typeof g[q] !== "number" || g[q] === base[q]) missing.push(`${name}の育つ数字 ${q} (もとの効果にある数字で、ちがう値に)`);
        if (!up || up.length !== M + 1) { missing.push(`${name}の作り置き awkUp (覚醒 0〜${M})`); continue; }
        for (let a = 0; a <= M; a++) for (const q in up[a]) if (typeof up[a][q] === "number" && (!Number.isFinite(up[a][q]) || (G.AWK_INT[q] && !Number.isInteger(up[a][q])))) missing.push(`${name}の ${q} が覚醒 ${a} で ${up[a][q]} (数は整数・NaN なし)`);
        for (let a = T[t - 1] + 1; a <= M; a++) if (!Object.keys(g).some(q => up[a][q] !== up[a - 1][q])) missing.push(`${name}が覚醒 ${a} で育たない`);
        for (const q in g) if (Math.abs(up[M][q] - (G.AWK_INT[q] ? Math.round(g[q]) : g[q])) > 1e-9) missing.push(`${name}の ${q} が最大の覚醒で ${up[M][q]} (AWK_GROW は ${g[q]})`);
        if (up[T[t - 1]] !== base) for (const q in base) if (up[T[t - 1]][q] !== base[q]) missing.push(`${name}の ${q} が付いたときにもとの数字 ${base[q]} でない`);
      }
      if (e.awkUp && e.awkUp[2].some(x => x !== e.awk[2])) missing.push(`${who}「${e.awk[2].name}」(最大の段) は育たない`);
    }
  }
  /* 宝石 (ジェム。ユーザーの指示: 素材を破壊したときに超低確率で手に入り、装備と船体に挿す) ----
     はじまりの星の素材 1 つに 1 種類・挿せる部位 (機首 / 両翼 / ボット / ボム / 機体) が決まっている。
     絵 (gem/キー)・小さな解説 (12 字まで・数字なし・どれも別の文)・画面に出す数字・出る間かく・効果の絵がそろっているか */
  let gemN = 0;
  {
    const gemDesc = new Set(), gemName = new Set(), parts = {};
    for (const k of G.GEM_KEYS){
      const g = G.GEMS[k], m = G.MATS[G.MAT_ID[k]], who = `宝石「${g.name}」`;
      if (!m || m.star) missing.push(`${who}の素材 ${k} (はじまりの星の素材)`);
      if (!G.SVG_ASSETS["gem/" + k]) missing.push(`${who}の絵 gem/${k} (js/svg/gems.js)`);
      if (!G.GEM_PARTS.includes(g.part)) missing.push(`${who}の部位 ${g.part}`);
      else if (g.part !== G.GEM_HULL && !G.SLOT_TYPES.includes(g.part)) missing.push(`${who}の部位 ${g.part} (スロットの種類ではない)`);
      if (!g.desc || g.desc.length > 12 || /[0-9０-９]/.test(g.desc)) missing.push(`${who}の小さな解説「${g.desc}」は 12 字まで・数字は書かない`);
      else if (gemDesc.has(g.desc)) missing.push(`宝石の解説「${g.desc}」が 2 つある (効果は全部ちがうもの)`);
      else gemDesc.add(g.desc);
      if (gemName.has(g.name)) missing.push(`宝石の名前「${g.name}」が 2 つある`);
      gemName.add(g.name);
      if (!G.gemInfo(g)) missing.push(`${who}の画面に出す数字 show: "${g.show}" (data/gem.js の gemInfo)`);
      if (!Number.isInteger(g.every) || g.every < 1) missing.push(`${who}の出る間かく every = ${g.every}`);
      if (!G.EQUIP_KINDS[g.pop]) missing.push(`${who}の与ダメージの数字の色 pop = ${g.pop} (data/equipment.js の EQUIP_KINDS)`);
      const ic = G.GEM_ICONS[k];
      if (!ic || ic[0] !== g.part || !m || ic[1] !== m.color) missing.push(`${who}の絵の部位と色 (js/svg/gems.js の GEM_ICONS: ${ic ? ic[0] + "・" + ic[1] : "無い"} / 表: ${g.part}・${m && m.color})`);
      parts[g.part] = (parts[g.part] || 0) + 1;
      gemN++;
    }
    for (const m of G.MAT_LIST) if (!m.star && !m.corner && !G.GEMS[m.key]) missing.push(`素材「${m.name}」の宝石 (data/gem.js の GEMS。はじまりの星の素材はどれも 1 種類)`);
    for (const pt of G.GEM_PARTS) if (!parts[pt]) missing.push(`${G.GEM_PART_NAME[pt]}に挿せる宝石`);
    if (G.GEM_AWAKE_AT.length !== G.GEM_SOCKETS || G.GEM_HULL_LV.length !== G.GEM_SOCKETS) missing.push(`ソケットが開く条件 GEM_AWAKE_AT・GEM_HULL_LV (${G.GEM_SOCKETS} 個分)`);
    if (G.GEM_N > 32) missing.push(`宝石は 32 種まで (作り置きのビット GEM_BITS が 32 ビット): ${G.GEM_N} 種`);
    // 効果の絵: GEM_FX と同じ番号で GEM_FX_ART (js/render/gem-fx.js) に並ぶ
    const gfx = Object.keys(G.GEM_FX);
    if (G.GEM_FX_ART.length !== gfx.length || gfx.some((f, i) => G.GEM_FX[f] !== i)) missing.push(`宝石の効果の絵の表 GEM_FX_ART (${G.GEM_FX_ART.length} 個) と GEM_FX (${gfx.length} 個) の番号`);
    G.GEM_FX_ART.forEach((a, i) => { if (!G.SVG_ASSETS[a[0]] || !(a[1] > 0)) missing.push(`宝石の効果「${gfx[i]}」の絵 ${a[0]} (js/svg/gem-fx.js)`); });
    for (const n of ["ui/gem", "ui/socket", "ui/socket_lock", "gem/bit", "gem/edge", "gem/weight"]) if (!G.SVG_ASSETS[n]) missing.push(`宝石の絵 ${n} (js/svg/gems.js)`);
    // 手に入れたときの豪華な演出の絵 (キャンバスと、画面のまん中の札の両方で使う)
    for (const n of ["fx/gem_rays", "fx/gem_halo", "fx/gem_twinkle"]) if (!G.SVG_ASSETS[n]) missing.push(`宝石を見つけた演出の絵 ${n} (js/svg/gem-fx.js)`);
  }
  /* 秘宝と激レア鉱石・レアな雲 (ユーザーの指示: 全部ちがう面白い攻撃・属性攻撃・いろんな種類の武器。鉱石の絵もこだわる・序盤の雲にもレアな雲。合わせて 40 種) */
  {
    const swMiss = [], swDesc = new Set(), swName = new Set(), oreName = new Set(), perTier = [0, 0, 0, 0];
    const POSES = ["aim", "raise", "swing", "thrust", "spin", "pendulum", "throw"];
    for (const k of G.SWORD_KEYS){
      const sw = G.SWORDS[k];
      if (!G.SVG_ASSETS["sword/" + k]) swMiss.push(`秘宝の絵 sword/${k} (js/svg/sword.js)`);
      if (!G.SVG_ASSETS["ore/" + k]) swMiss.push(`鉱石の絵 ore/${k} (js/svg/sword.js)`);
      if (typeof G.SW_ACT[k] !== "function") swMiss.push(`秘宝「${sw.name}」の攻撃 SW_ACT.${k} (game/sword.js)`);
      if (!POSES.includes(sw.pose)) swMiss.push(`秘宝「${sw.name}」の構え ${sw.pose}`);
      if (!Array.isArray(sw.col) || sw.col.length !== 4 || !/^\d+,\d+,\d+$/.test(sw.col[3])) swMiss.push(`秘宝「${sw.name}」の色`);
      if (!sw.desc || [...sw.desc].length > 12 || /[0-9０-９]/.test(sw.desc)) swMiss.push(`秘宝「${sw.name}」の解説 (12 字まで・数字は書かない): ${sw.desc}`);
      if (swDesc.has(sw.desc)) swMiss.push(`秘宝の解説「${sw.desc}」が 2 つある`); swDesc.add(sw.desc);
      if (swName.has(sw.name)) swMiss.push(`秘宝の名前「${sw.name}」が 2 つある`); swName.add(sw.name);
      if (oreName.has(sw.ore)) swMiss.push(`鉱石の名前「${sw.ore}」が 2 つある`); oreName.add(sw.ore);
      if (!(sw.hz > 0) || !(sw.reach > 0) || !(sw.pct > 0) || ![0, 1, 2, 3].includes(sw.tier) || !sw.type) swMiss.push(`秘宝「${sw.name}」の数字`);
      if (!G.EQUIP_KINDS[sw.popO.kind]) swMiss.push(`秘宝「${sw.name}」の数字の色 ${sw.popO.kind} (EQUIP_KINDS)`);
      perTier[sw.tier]++;
      const kb = (() => { const a = G.SVG_ASSETS["sword/" + k]; return a ? (typeof a.body === "function" ? a.body({}) : a.body).length / 1024 : 0; })();
      const ko = (() => { const a = G.SVG_ASSETS["ore/" + k]; return a ? (typeof a.body === "function" ? a.body({}) : a.body).length / 1024 : 0; })();
      if (kb > 12 || ko > 12) swMiss.push(`秘宝「${sw.name}」の絵が 12KB を超える`);
    }
    if (G.SWORD_N !== 40 || perTier.some(n => n !== 10)) swMiss.push(`秘宝は 40 種 (空の雲・浅い層・深い層・地底 10 ずつ。いまは ${perTier.join(" / ")})`);
    if (!G.SVG_ASSETS["ui/sword"]) swMiss.push("秘宝の札の絵 ui/sword");
    if (G.DROP_SWORD < G.DROP_GEM + G.GEM_N_() || G.DROP_SWORD + G.SWORD_N > G.DROP_FRAG) swMiss.push(`落とし物の番号: 秘宝 ${G.DROP_SWORD}〜 が宝石・フラグメントと重なる`);
    check(!swMiss.length, swMiss.length ? `秘宝: ${swMiss.slice(0, 4).join(" / ")}` : `秘宝 ${G.SWORD_N} 種 (空のレアな雲 10・激レア鉱石 30): 武器と鉱石の絵・攻撃・構え・名前・解説 (12 字・どれも別)・数字・落とし物の番号がそろっている`);
    // レベルで攻撃が激しくなる (ユーザーの指示: 段数が増えたり頻度が増えたり): 40 個とも SW_GROW があり、いちばん大事な数 (矢・雷・波 …) が Lv100 で増える。
    // どの数字も Lv1 はもとの数字・段ごとに一方へだけ動く・数は整数。攻撃の速さも段ごとに上がる
    const grMiss = [], LV = G.SW_LV_MAX;
    for (const k in G.SW_GROW) if (!G.SWORDS[k]) grMiss.push(`SW_GROW の ${k} は無い秘宝`);
    let hzOk = true, grow2 = 0;
    for (const k of G.SWORD_KEYS){
      const sw = G.SWORDS[k], g = G.SW_GROW[k];
      if (!g || typeof g[0] !== "string" || !g[0] || [...g[0]].length > 8 || /[0-9０-９]/.test(g[0]) || !g[1] || !Object.keys(g[1]).length){ grMiss.push(`秘宝「${sw.name}」のレベルで増える数 (SW_GROW。名前は 8 字まで)`); continue; }
      const main = Object.keys(g[1])[0];
      if (!G.SW_GROW_INT[main] || !(G.swordGrowAt(sw, main, LV) > G.swordGrowAt(sw, main, 1))) grMiss.push(`秘宝「${sw.name}」のいちばん大事な数 ${main} は整数で、Lv${LV} で増える`);
      for (const q in g[1]){
        const v1 = G.swordGrowAt(sw, q, 1), vL = G.swordGrowAt(sw, q, LV);
        if (!Number.isFinite(sw.base[q]) || v1 !== sw.base[q] || !Number.isFinite(vL) || vL === v1){ grMiss.push(`秘宝「${sw.name}」の ${q} (もとの数字 ${sw.base[q]} → Lv${LV} ${vL})`); continue; }
        if (G.SW_GROW_INT[q] && !Number.isInteger(vL)) grMiss.push(`秘宝「${sw.name}」の ${q} は整数`);
        const up = vL > v1;
        for (let lv = 2; lv <= LV; lv++){ const a = G.swordGrowAt(sw, q, lv - 1), b = G.swordGrowAt(sw, q, lv); if (up ? b < a : b > a){ grMiss.push(`秘宝「${sw.name}」の ${q} が Lv${lv} で戻る`); break; } }
        grow2++;
      }
      for (let lv = 2; lv <= LV; lv++) if (G.swordHzAt(sw, lv) < G.swordHzAt(sw, lv - 1)) hzOk = false;
      if (!(G.swordHzAt(sw, 29) > G.swordHzAt(sw, 1)) || !(G.swordHzAt(sw, LV) >= sw.hz * (1 + G.SW_LV_HZ) * 1.3)) hzOk = false;
    }
    if (!hzOk) grMiss.push(`攻撃の速さが段ごとに上がらない (Lv1 → Lv29 でも上がる・Lv${LV} で ${1 + G.SW_LV_HZ} × 進化の倍率)`);
    const ex = G.SWORDS.knives;
    check(!grMiss.length, grMiss.length ? `秘宝のレベルで増える数: ${grMiss.slice(0, 4).join(" / ")}`
      : `秘宝 ${G.SWORD_N} 種とも、レベルで攻撃が激しくなる: いちばん大事な数が増え (例: ${G.swordGrowName(ex)} ${G.swordGrowN(ex, 1)} → ${G.swordGrowN(ex, LV)})・ほかに ${grow2 - G.SWORD_N} の数字も伸び・攻撃の速さも段ごとに上がる (${ex.hz} → ${G.swordHzAt(ex, LV)}/秒)`);
  }
  if (missing.length) missing.forEach(m => ng("無い: " + m));
  else ok(`覚醒の段の絵とバッジのアイコン ${tierN} 枚 (覚醒 ${G.AWAKE_TIERS.join("・")} の 3 段)・攻撃の追加効果の絵 ${G.AWK_FX_ART.length} 種・効果の小さな解説 ${descN} 文がそろっている`),
    ok(`宝石 ${gemN} 種 (はじまりの星の素材ごとに 1 つ): 絵・部位 (${G.GEM_PARTS.map(k => G.GEM_PART_NAME[k]).join("・")})・解説・数字・効果の絵 ${G.GEM_FX_ART.length} 種がそろっている`), ok(`素材 ${G.MAT_LIST.length} 種・装備 ${Object.keys(G.EQUIPS).length} 種・コード中の SVG 名 ${used.size} 個・音の名前 ${usedSnd.size} 個がそろっている`);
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
    check(Math.abs(idle - 10 * G.ENERGY_TIME) <= 1 && Math.abs(boost - (G.ENERGY_TIME + G.boostEnergy())) <= 1,
      `宇宙基地の外では何もしなくても耐久が減り (10秒で ${idle})、高速移動の間はもっと減る (1秒で ${boost}・ブースター Lv${G.boostLv()})`);
    // 深いほど耐久が早く減る (地表 1 倍 → 中心 約 12 倍)。帰りに要る耐久の見積もりも深いほど多い
    {
      const at = r => G.energyMul(0, r * G.BS), m = [G.SEA + 10, G.SEA, G.SEA - 16, 80, 0].map(at);
      const drain = y => { p.x = 0; p.y = y; p.boosting = false; G.base.docked = false; G.state.hp = 100000; G.energy.debt = 0; G.energy.work = 0; for (let f = 0; f < 60 * 10; f++) G.updateBase(1 / 60, 60000 + f * 16.7); return 100000 - G.state.hp; };
      const top = drain((G.SEA + 30) * G.BS), deep = drain(20 * G.BS);
      p.x = 1200; p.y = -20 * G.BS; const rc1 = G.returnCost(); p.y = -G.SEA * G.BS; const rc0 = G.returnCost();   // (基地の側で)
      check(m[0] === 1 && m[1] === 1 && Math.abs(m[2] - 2) < 1e-9 && m[4] > 10 && m.every((v, i) => !i || v >= m[i - 1]) && Math.abs(top - 10 * G.ENERGY_TIME) <= 1 && Math.abs(deep - 10 * G.ENERGY_TIME * at(20)) <= 1,
        `深いほど耐久が早く減る: 地表 ×1 → 16 ブロック下 ×2 → 中心 ×${m[4].toFixed(1)} (何もしない 10 秒で 地表 ${top}・中心のそば ${deep})`);
      check(rc1 > rc0 * 5 && G.HULL_BASE / ((G.ENERGY_TIME + G.ENERGY_WORK) * at(G.SEA - 30)) < 20, `はじめの耐久 ${G.HULL_BASE} では、30 ブロック下で掘ると ${(G.HULL_BASE / ((G.ENERGY_TIME + G.ENERGY_WORK) * at(G.SEA - 30))).toFixed(0)} 秒で尽きる (表面のまわりだけ)・帰りの見積もりも深いほど多い (地表 ${rc0}・中心のそば ${rc1})`);
    }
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
      const over = Object.entries(G.EQUIPS).filter(([, w]) => w.dmg && G.crystalDmg(w.dmg[w.dmg.length - 1] * (w.boltMul || 1)) !== 1).map(([k]) => k);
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
      const goneP = G.cpanel.shown;
      // 砕けると少しあとに旅立ちの画面が出る (ここでは閉じて、大水晶をもとに戻す。旅立ちは「星核砲と次の星」で)
      const toTravel = G.cannon.broke && G.cannon.travelAt > 0;
      G.cannon.travelAt = 0; G.cannon.broke = false; G.setTravel(false);
      check(toTravel, "大水晶が砕けると、少しあとに次の星への旅立ちの画面が出る");
      G.state.crystalHp = hp0 - d; G.state.fragCharge = 0;
      // 表示板: 武器を当てていなくても、基地が見えている間はいつも出る (削れる数 0 でも)。数が変わると焼き直す。壊れたら出さない
      p.x = G.BASE_X; p.y = G.BASE_Y - 60; B.step(30);
      const s0 = G.cpanel.shown, r0 = G.cpanel.ready;
      G.state.fragCharge = 300; B.step(30);
      check(!goneP && s0 && r0 === 0 && G.cpanel.shown && G.cpanel.ready === Math.floor(300 / G.FRAG_COST) && G.cpanel.hp === G.state.crystalHp,
        `大水晶の表示板: いつも出ている (削れる数 ${r0} → 共鳴 300 で ${G.cpanel.ready}・残りの HP ${G.cpanel.hp.toLocaleString()})。壊れたら出さない`);
      // 帰還の集計のカード (画面の下半分) は、入港中のどこにいても・どのズームでも、表示板に重ならない (板は自機 = 画面の真ん中より上)
      { let worst = -1e9;
        for (const z of [0.3, 0.6, 1, 1.6, 2.5]) for (const [dx, dy] of [[0, 100], [0, -60], [90, -214], [-340, -214], [340, 130]]){
          G.setZoom(z); p.x = G.BASE_X + dx; p.y = G.BASE_Y + dy; B.step(1);
          if (G.atBase() && G.cpanel.shown) worst = Math.max(worst, G.cpanel.bottom - 400);
        }
        G.setZoom(G.state.zoom);
        const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8"), mob = fs.readFileSync(path.join(ROOT, "css/mobile.css"), "utf8");
        check(worst > -1e9 && worst <= 0 && /\.bk-card \{[^}]*bottom:4%/.test(css) && /\.bk-card \{ top:calc\(50% \+ 34px\)/.test(mob),
          `帰還の集計のカードは画面の下半分に出て、大水晶の表示板 (削れる数) を隠さない (板の下の端は画面の真ん中から ${worst.toFixed(0)}px まで)`); }
      G.state.fragCharge = 0; G.state.frag = 0; G.dropsClear();
    }
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(2);
  }
  // 帰還計・節目の知らせ・自機のまわりの計器 (game/trip.js)
  {
    const p = G.player, T = G.trip, cap = G.cargoCap(), max = G.shipMaxHp(), keep = Object.assign({}, G.state.cargo), keepXp = G.state.cargoXp;
    const put = (n, hp) => { G.state.cargo = n ? { soil: n } : {}; G.state.cargoXp = n; G.cargoRecount(); G.state.hp = hp; G.energy.debt = 0; };
    const card = () => B.els.coCard.className || "";
    G.dropsClear();
    toSurface(); put(0, max); B.step(120);
    const num = t => Number(String(t).replace(/,/g, "")), rest = a => Math.abs(a - G.SG_REST) < 0.03, idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    check(T.need === G.returnCost() && !("left" in T) && !/tripNum|hudTL|museumBtn/.test(idx) && G.energy.load === 1 && G.shipGaugeOn().every(rest)
      && Math.abs(num(G.sg.lHp.t1) - G.state.hp) <= 1 && G.sg.lHp.t2 === "/" + G.fmt(max) && G.sg.lCg.t1 === "0" && G.sg.lCg.t2 === "/" + G.fmt(cap) && rest(G.sg.xpA) && G.sg.lXp.t1 === "Lv" + G.state.lv,
      `左上のステータス表示は無い (ユーザーの指示)。自機のまわりに耐久 ${G.sg.lHp.t1}${G.sg.lHp.t2}・積み荷 ${G.sg.lCg.t1}${G.sg.lCg.t2} の数と、下に経験値のバー (${G.sg.lXp.t1} ${G.sg.lXp.t2})。掘っていない平気な間は控えめ (濃さ ${G.SG_REST})`);
    // 掘っている間は、平気でも耐久と積み荷の弧がいつも出る (ユーザーの指示)。やめると消える
    let minA = 1;
    for (let f = 0; f < 60 * 6; f++){ G.energy.work = 0.25; B.step(1); if (f > 60) minA = Math.min(minA, ...G.shipGaugeOn()); }
    const digRate = G.energy.rate, dig2 = G.energy.load === 2, risk0 = G.riskLevel();
    put(0, max); B.step(60 * 4);
    check(minA > 0.95 && risk0 === 0 && dig2 && Math.abs(digRate - G.ENERGY_TIME - G.ENERGY_WORK) < 0.4 && G.shipGaugeOn().every(rest), `掘っている間は減りが速くなり (1 秒に ${digRate.toFixed(2)})、自機の左に耐久・右に積み荷の弧がはっきり出る。やめると控えめに戻る`);
    // 深い所・基地から遠い所では短い
    const y0 = p.y; p.y = -20 * G.BS; G.updateTrip(1 / 60, B.now()); const deepNeed = T.need; p.y = y0; G.updateTrip(1 / 60, B.now()); T.seen = 0;
    check(deepNeed > T.need * 3, `深い所では帰りの分が増える (${T.need} → ${deepNeed})`);
    // 積み荷の節目: 80% → 満載 (1 回ずつ)
    put(0, max); B.step(120); let c0 = T.calls;
    put(Math.ceil(cap * G.CARGO_NEAR), max); B.step(30);
    const near = card().includes("k-near") && T.calls === c0 + 1 && G.sg.lNote.t1 === `あと ${cap - Math.ceil(cap * G.CARGO_NEAR)}` && G.shipGaugeOn()[1] > 0.8 && G.sg.lCg.t1 === G.fmt(Math.ceil(cap * G.CARGO_NEAR));
    B.step(120); const once = T.calls === c0 + 1;
    put(cap, max); B.step(30);
    const full = card().includes("k-full") && T.calls === c0 + 2 && G.sg.lNote.t1 === "満載" && G.sg.lCg.c1 === "#ffe45c";
    B.step(120);
    check(near && once && full && T.calls === c0 + 2, `積み荷 80% で「あと ${cap - Math.ceil(cap * G.CARGO_NEAR)}」、満杯で「満載」を 1 回ずつ知らせ、自機の右に弧が出る`);
    // 耐久の節目: そろそろ → 今すぐ (1 回ずつ)
    put(10, Math.floor(max * 0.24)); c0 = T.calls; B.step(30);
    const low = card().includes("k-low") && T.calls === c0 + 1 && G.sg.lHp.c1 === "#ffd98a" && G.shipGaugeOn()[0] > 0.8;
    put(10, Math.floor(max * 0.09)); B.step(20);
    const crit = card().includes("k-crit") && T.calls === c0 + 2 && B.els.coNum._t === "−5";
    B.step(60);
    check(low && crit && T.calls === c0 + 2, `耐久が減ると「そろそろ帰還」→「今すぐ帰還 ${B.els.coNum._t}」を 1 回ずつ知らせ、自機の左に弧が出る`);
    put(cap, Math.floor(max * 0.09));
    G.state.cargoXp = 101; const soil0 = G.state.mats.soil || 0, ch0 = G.state.fragCharge;
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(1);
    check(G.bank.xpTotal === 101 && G.state.mats.soil === soil0 + cap && G.state.fragCharge === Math.min(G.FRAG_CHARGE_MAX, ch0 + cap * G.FRAG_PER_MAT),
      `満載・耐久わずかで帰っても、経験値は積んだ分のまま (${G.bank.xpTotal}。帰還ボーナスは廃止)・持ち帰った素材 1 個で共鳴が ${G.FRAG_PER_MAT} 溜まる`);
    // 修復している間は、耐久と積み荷の弧がいつも出る (ユーザーの指示)。満タンになると消える
    G.state.hp = 1; let minH = 1, healing = true;
    for (let f = 0; f < 60 * 4; f++){ B.step(1); healing = healing && G.base.charging; if (f > 60) minH = Math.min(minH, ...G.shipGaugeOn()); }
    const hp1 = G.state.hp;
    check(healing && hp1 > 1 && minH > 0.95, `入港して修復している間 (耐久 1 → ${hp1}) は、自機の左に耐久・右に積み荷の弧がはっきり出る`);
    G.state.hp = G.shipMaxHp(); B.step(60 * 4);
    check(!G.base.charging && G.shipGaugeOn().every(a => a < G.SG_REST + 0.05) && G.sg.lHp.t1 === G.fmt(G.shipMaxHp()), `修復が終わると、自機のまわりの計器は控えめに戻る (耐久 ${G.sg.lHp.t1}${G.sg.lHp.t2})`);
    G.state.mats.soil = soil0; G.state.fragCharge = ch0; G.state.cargo = keep; G.state.cargoXp = keepXp; G.cargoRecount(); B.step(60 * 8);
  }
  // 救難: 耐久が尽きると、積み荷の一部を残骸として落とし、宇宙基地へ引き戻される
  {
    const p = G.player;
    toSurface();
    G.state.cargo = { soil: 40 }; G.state.cargoXp = 40; G.cargoRecount();
    G.state.hp = 3; G.energy.debt = 0; B.step(15);
    check(G.sg.lNote.t1 === "−20" && G.sg.lNote.c1 === "#ff8a7a" && G.sg.lHp.c1 === "#ff8a7a" && G.shipGaugeOn().every(a => a > 0.8) && B.els.riskEdge.classList.contains("r2") && G.riskLevel() === 2,
      `耐久が尽きそうだと、自機の弧がはっきり出て、積み荷の横に落とす数「${G.sg.lNote.t1}」が赤く・耐久の数も赤くなり、画面の縁が赤く光る`);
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
    check(G.broken > b1 && G.cargo.n === G.cargoCap() && G.sg.lNote.t1 === "満載",
      `積み荷が満杯 (${G.cargoCap()} 個) だと、壊しても拾えない (自機のまわりに満載の札)`);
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
    // 素材の画面 (ユーザーの指示: 右上の化石のボタンの代わり): 倉庫の素材とフラグメントが見える。「積み荷」から積み荷の画面へ (スマホはここから)
    {
      const keepFrag = G.state.frag, keepStone = G.state.mats.stone;
      G.state.frag = 4321; G.state.mats.stone = 1234; G.state.found.stone = true;
      B.fire("matsBtn", "click", {});
      const mh = B.els.mtmBody._h || "", stoneName = G.MATS[G.MAT_ID.stone].name;
      const open = G.matsOpen && G.isPaused() && B.els.mtmFrag._t === "4,321" && mh.includes(`<span class="mt-name">${stoneName}</span><b class="mt-n">1,234</b>`)
        && G.STAR_MATS.every(m => mh.includes(`mat/${m.key}`) || mh.includes(`mat_${m.key}`)) && /<span class="mt-name">？？？<\/span>/.test(mh) === G.STAR_MATS.some(m => !G.state.found[m.key] && !G.state.mats[m.key] && !G.state.cargo[m.key]);
      B.fire("mtmCargo", "click", {});
      const swap = !G.matsOpen && G.cargoOpen;
      B.fire("cgmClose", "click", {});
      key("i", true); key("i", false);
      const byKey = G.matsOpen;
      B.fire("window", "keydown", { key: "Escape", code: "Escape", target: {}, preventDefault(){} });
      check(open && swap && byKey && !G.matsOpen && !G.isPaused(),
        `素材の画面: 右上のボタン / I キーで開き、止まる。フラグメント ${B.els.mtmFrag._t}・倉庫の素材 (${stoneName} 1,234)・まだ見つけていない素材は影。「積み荷」で積み荷の画面へ`);
      G.state.frag = keepFrag; G.state.mats.stone = keepStone;
    }
    goBase(); B.step(60 * 3);
  }
  // レベルアップ: 耐久の上限・積載量・武器の威力のすべてが上がる (ユーザーの指示)。サブ機の耐久と積載量 (自機の半分) にも効く
  {
    const e = G.EQUIPS.drill_starter, top = G.EQUIPS.bomb_soil, lv0 = G.state.lv, hp0 = G.state.hp;
    const d0 = G.weaponDmg(e), t0 = G.weaponDmg(top, 100), m0 = G.shipMaxHp(), c0 = G.cargoCap(), sh0 = G.subMaxHp(), sc0 = G.subCap();
    G.addXp(G.xpNeed(G.state.lv), 90000);
    const lv1 = G.state.lv, d1 = G.weaponDmg(e), m1 = G.shipMaxHp(), c1 = G.cargoCap(), sh1 = G.subMaxHp(), sc1 = G.subCap();
    // 何レベルも上げたとき: 威力はレベルとともに上がる (下がらない)・整数・1 以上。自機 Lv1 は表のまま・Lv2 からは威力の小さい武器でも少なくとも 1 上がる (切り上げ)
    const bad = [];
    for (const [k, w] of Object.entries(G.EQUIPS)) if (w.dmg) for (let me = 1; me <= 60; me++) for (const l of [1, Math.ceil(w.dmg.length / 2), w.dmg.length]){
      const v = G.weaponDmg(w, l, me);
      if (!Number.isInteger(v) || v < 1 || v < G.weaponDmg(w, l, me - 1 || 1)) bad.push(`${k} Lv${l} 自機 Lv${me}: ${v}`);
      if (me === 1 && v !== w.dmg[l - 1] + G.gemAddDmg) bad.push(`${k} Lv${l} 自機 Lv1: ${v} (表は ${w.dmg[l - 1]})`);
      if (me > 1 && v <= w.dmg[l - 1] + G.gemAddDmg) bad.push(`${k} Lv${l} 自機 Lv${me}: ${v} (表の ${w.dmg[l - 1]} から上がらない)`);
    }
    const up10 = G.weaponDmg(e, 1, 11) / G.weaponDmg(e, 1, 1);
    check(lv1 === lv0 + 1 && m1 === m0 + G.HULL_PER_LV && G.state.hp >= Math.min(m1, hp0 + G.HULL_PER_LV) && d1 >= d0 && G.weaponDmg(top, 100, lv1) > t0 && c1 > c0
      && sh1 > sh0 && sc1 >= sc0 && !bad.length && up10 > 1.2,
      bad.length ? `自機のレベルで威力がおかしい: ${bad.slice(0, 3).join(" | ")}`
        : `レベルアップで 耐久の上限 ${G.fmt(m0)} → ${G.fmt(m1)} (+${G.HULL_PER_LV})・積載量 ${c0} → ${c1} (+${G.LV_CARGO_PCT}%)・威力 +${G.LV_DMG_PCT}% (${G.EQUIPS.bomb_soil.name} Lv100 ${t0} → ${G.weaponDmg(top, 100, lv1)})。`
          + `サブ機も (耐久 ${sh0} → ${sh1}・積載量 ${sc0} → ${sc1})。自機 Lv1〜60 の威力はどれも 1 以上の整数で、レベルとともに上がる (Lv2 から少なくとも +1。強化していないドリルは自機 Lv11 で ${up10.toFixed(2)} 倍)`);
  }
  check((B.els.shipCard._html || "").includes("<svg"), "右パネルの機体カードに機体の絵が出る");

  // 装備モーダル
  key("e", true); key("e", false);
  check(G.equipOpen && G.isPaused(), "E キーで装備モーダルが開き、ゲームが止まる");
  check((B.els.eqmShip._html || "").includes("<svg") && (B.els.eqmSockets._html || "").includes('data-slot="nose"'), "モーダルに機体と機首の受け口が出る");
  // 作り直した装備画面 (ユーザーの指示: 使いづらい → 選ぶ → 候補が光る → 押すと付く)。受け口を押すと選ぶだけ (外れない)
  const ptr = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 1, clientX: x, clientY: 0, preventDefault(){} }, extra));
  hitUnderPointer = null;
  check(G.eqmFocus === "nose" && (B.els.eiHead._h || "").includes("スターター・ドリル") && (B.els.eiActs._h || "").includes('data-act="off"') && (B.els.eiActs._h || "").includes('data-act="up"')
    && (B.els.eqmSockets._html || "").includes("socket filled focus"), "開くと機首が選ばれ、詳細に付けている装備と [外す] [強化] が出る (選んでいる受け口は光る)");
  // 引いて倉庫へ落とすと外れる / どこにも落とさなければ元のまま
  ptr("pointerdown", 0, { target: fakeEl(".socket", { slot: "nose" }) });
  ptr("pointermove", 40); ptr("pointerup", 40);
  check(G.state.equip.nose === "drill_starter", "付いている装備を引いても、どこにも落とさなければ元のまま");
  ptr("pointerdown", 0, { target: fakeEl(".socket", { slot: "nose" }) });
  hitUnderPointer = fakeEl(".eqm-store", {});
  ptr("pointermove", 40);
  check((B.els.eqmInvWrap._cls || "").includes(" over"), "引いている装備を倉庫に乗せると、倉庫が光る");
  ptr("pointerup", 40); hitUnderPointer = null;
  check(G.state.equip.nose === "" && !G.drillStats(), "付いている装備を倉庫へ引いて落とすと外れる");
  check((B.els.eqmInv._html || "").includes('data-key="drill_starter"'), "外したドリルは倉庫に入る");
  B.step(2);   // ドリル無しで描いても壊れない
  // 引いて付ける: 倉庫のドリルを掴んで、機首の受け口で離す
  ptr("pointerdown", 0, { target: fakeEl(".eqi", { key: "drill_starter" }) });
  hitUnderPointer = fakeEl(".socket", { slot: "nose" });
  ptr("pointermove", 40);
  check((B.els.eqmStat._html || "").includes("掘る力") && (B.els.eqmStat._html || "").includes("▲") && (B.els.eqmSockets._html || "").includes(" over"),
    "受け口の上では、付けたときの掘る力と差 (▲) が見え、受け口が光る");
  ptr("pointerup", 40);
  hitUnderPointer = null;
  check(G.state.equip.nose === "drill_starter" && !!G.drillStats(), "引いて機首の受け口に落とすと付く");
  // 受け口を押すと選ぶ (外れない)。空きの受け口なら、付けられる装備の数が出る
  ptr("pointerdown", 0, { target: fakeEl(".socket", { slot: "nose" }) }); ptr("pointerup", 0);
  check(G.state.equip.nose === "drill_starter" && G.eqmFocus === "nose", "付いている装備の受け口を押しても外れない (選ぶだけ)");
  ptr("pointerdown", 0, { target: fakeEl(".socket", { slot: "bomb" }) }); ptr("pointerup", 0);
  check(G.eqmFocus === "bomb" && (B.els.eiBody._h || "").includes("ei-empty") && /class="es-chip on[^"]*" data-chip="bomb"/.test(B.els.eqmChips._h || ""),
    "空きの受け口を押すと選ばれ、倉庫がその種類に絞られる");
  // [外す] で外れ、倉庫の装備を押すと選んでいる受け口に付く
  G.eqmSetFocus("nose"); G.renderEquipModal();
  B.fire("eqmInsp", "click", { target: fakeEl("[data-act]", { act: "off" }) });
  check(G.state.equip.nose === "" && (B.els.eiBody._h || "").includes("付けられる装備"), "詳細の [外す] で外れ、空きの受け口になる");
  ptr("pointerdown", 0, { target: fakeEl(".eqi", { key: "drill_starter" }) }); ptr("pointerup", 0);
  check(G.state.equip.nose === "drill_starter" && G.eqmFocus === "nose", "倉庫の装備を押すと、選んでいる受け口に付く");
  // 機体の胴・機体の札を押すと「機体」(耐久の上限・積載量)
  ptr("pointerdown", 0, { target: fakeEl(".hullhit", {}) }); ptr("pointerup", 0);
  check(G.eqmFocus === G.GEM_HULL && (B.els.eiBody._h || "").includes("耐久の上限") && (B.els.eiBody._h || "").includes("積載量"), "機体の胴を押すと「機体」を選び、耐久の上限と積載量が出る");
  G.eqmSetFocus("nose"); G.renderEquipModal();
  { const sk = B.els.eqmSockets._html || "", inv = B.els.eqmInv._html || "";
    check((sk.match(/data-slot="wing"/g) || []).length === 2 && G.BOT_SLOTS.every(s => sk.includes(`data-slot="${s}"`)) && sk.includes("<path") && (B.els.eqmBotBay._html || "").includes("/3"),
      "受け口は付く所の形: サブウェポンは左右の翼に2つ・ボットは格納庫に 3 つ (ボット n/3)");
    check(G.SLOTS.bomb.x < -12 && Math.abs(G.SLOTS.bomb.y) < 1, `ボムの台は機体の後ろ、2つのエンジンの間 (x ${G.SLOTS.bomb.x})`);
    G.eqmSetFocus("nose"); B.fire("eqmChips", "click", { target: fakeEl("[data-chip]", { chip: "all" }) });
    const all = B.els.eqmInv._html || "";
    check(/class="eqi locked/.test(all) && !/class="eqi locked[^"]*" data-key/.test(all), "まだ作っていない装備は倉庫に薄く並ぶ (引けない)");
    B.fire("eqmInv", "click", { target: fakeEl("[data-lock]", { lock: "gun_water" }) });
    check(all.includes('data-lock="gun_water"') && !G.equipOpen && G.state.tab === "gun_water" && (B.els.tabBody._html || "").includes("水鉄砲") && B.els.udBuyText._text === "制作",
      "まだ作っていない装備を押すと、強化の画面でその装備が開く");
    G.setEquipModal(true); }
  // 装備モーダルの見た目のきまり (スマホで機体の枠が押しつぶされて切れたことがある)
  { const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8") + fs.readFileSync(path.join(ROOT, "css/mobile.css"), "utf8");
    check(/\.eqm > \* \{ flex:none/.test(css) && (css.match(/\.eqm-ship-box \{[^}]*width:min\(100%, [^}]*dvh/g) || []).length === 3 && /\.eqm \{[^}]*overflow-y:auto/.test(css),
      "装備モーダル: 機体の枠は縮まず、画面の高さに合わせた大きさで全部見える (PC・スマホ・横向き)"); }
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

  // 右パネルの強化: 強化できるもの全部のタイル (入れ子にしない) と、選んだ 1 つの詳細
  const tabs = B.els.panelTabs._html || "";
  const tabOf = k => new RegExp(`class="ptab[^"]*"[^>]*data-tab="${k}"`).test(B.els.panelTabs._html || "");
  // タイルの class (一覧は作り直さず、タイルの class だけ書き換わる)
  const tileCls = k => (B.els["ut-" + k] || {}).className || "";
  // タイルに「そろった」の印 (▲) があるか (now = いま強化できる / soon = 帰ればできる)
  const tabDot = (attr, k) => /\b(now|soon)\b/.test(tileCls(k));
  const TILES = Object.keys(G.EQUIPS).concat("golem", "hull", "cargo", "coat", "boost", "opts", "subs", G.SKILL_KEYS.map(k => "sk_" + k), G.FAC_KEYS, "out0", "out1", "out2", "cannon", "gate0", "gate1");
  // タブ: 6 つのジャンル (アイコンと名前)。タブを押すと、そのジャンルのタイルだけが並ぶ
  const genre = k => B.fire("panelGenre", "click", { target: fakeEl("[data-genre]", { genre: k }) });
  const genreOn = k => new RegExp(`class="pf g-${k} on"[^>]*data-genre="${k}"`).test(B.els.panelGenre._html || "");
  const tabKeys = () => [...(B.els.panelTabs._html || "").matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]);
  {
    const fh = B.els.panelGenre._html || "", seen = [], wrong = [];
    const GS = G.PANEL_GROUPS.filter(g => g.key !== "sword");   // (秘宝のタブは秘宝を持っている間だけ: 下の「秘宝と激レア鉱石」で見る)
    for (const g of GS){
      genre(g.key);
      const ks = tabKeys(), on = genreOn(g.key) && (B.els.panelGenre._html.match(/class="pf [^"]*\bon\b/g) || []).length === 1;
      if (!on || !ks.length || ks.some(k => G.PANEL_ITEMS[k].g !== g) || G.PANEL_ITEMS[G.state.tab].g !== g) wrong.push(g.key);
      seen.push(...ks);
    }
    const noIco = GS.filter(g => !G.SVG_ASSETS["ui/" + g.icon] || !new RegExp(`data-genre="${g.key}"><svg class="pf-svg"`).test(fh)).map(g => g.key);
    check(!wrong.length && !noIco.length && GS.length === 6 && G.PANEL_GROUPS.length === 7 && !fh.includes('data-genre="sword"') && ["メイン", "サブ", "ボット", "ボム", "機体", "基地"].every(n => fh.includes(`pf-name">${n}<`))
      && !/Ready|data-filter/.test(fh) && TILES.every(k => seen.includes(k)) && seen.length === TILES.length && !fh.includes("倉庫") && !tabs.includes("倉庫"),
      `右パネルの強化は 6 つのジャンルのタブ (SVG のアイコンと名前・Ready は無い。秘宝を持つと「秘宝」のタブが増える)。タブを押すとそのジャンルのタイルだけが並ぶ (全部で ${TILES.length} 枚)。倉庫は無い${wrong.length || noIco.length ? ` (おかしい: ${wrong.concat(noIco).join(" ")})` : ""}`);
    const nob = Object.keys(G.PANEL_ITEMS).filter(k => !G.PANEL_BRIEF[k] || G.PANEL_BRIEF[k].length > 20 || /\d/.test(G.PANEL_BRIEF[k].replace("2 倍", "")));
    check(!nob.length, `強化できるもの全部に、ごく短い説明 (20 字まで・数字は書かない) がある${nob.length ? ` (無い・長い: ${nob.join(" ")})` : ""}`);
  }
  {
    // タブの数の札: 素材で強化できる数 (金・薄い金) と、フラグメントで払える強化の数 (紫) を別に数える (ユーザーの指示)
    const f0 = G.state.frag, mats0 = G.state.mats;
    G.state.frag = 1e9; G.state.mats = {};
    const r = G.panelReadyMap(), r0 = G.panelEl.ready, ts = G.PANEL_ITEMS.subs, lv = G.itemLv(ts);
    G.panelEl.ready = r;
    const fcls = G.tileCls(ts, lv, G.itemCostAt(ts, lv), true);
    G.panelEl.ready = r0; G.state.frag = f0; G.state.mats = mats0;
    const b1 = G.readyBadge(["a", "b", "c", "d"], { a: 3, b: 2, c: 1, d: 0 }), b2 = G.readyBadge(["a"], { a: 3 }), b3 = G.readyBadge(["a"], { a: 1 });
    check(r.subs === 3 && r.hull !== 3 && /pf-n frag[^>]*>1</.test(b1) && /pf-n now">2</.test(b1) && /pf-n frag[^>]*>1</.test(b2) && !/pf-n"|pf-n now/.test(b2)
      && /pf-n">1</.test(b3) && !b3.includes("frag") && G.readyBadge(["a"], { a: 0 }) === "" && /\bfnow\b/.test(fcls),
      "タブの数の札: フラグメントで払える強化 (サブ機の購入・覚醒 …) は紫の札で別に数える (素材の札は金のまま)・タイルの ▲ も紫");
  }
  const tab = k => { G.state.tab = "_"; B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: k }) }); };
  const buy = k => { tab(k); B.fire("udBuy", "click", {}); };   // タイルを選んで大きなボタンを押す
  const craft = buy, upgrade = buy, buyOff = () => B.els.udBuy.disabled;
  const who = (k, w) => B.fire("tabBody", "click", { target: fakeEl("[data-who]", { key: k, who: w }) });
  tab("mats");
  check(G.state.tab === "mats" && (B.els.tabBody._html || "").includes("スターター・ドリル"), "無いもの (古いセーブのタブ) なら最初の装備が選ばれる");
  tab("drill_starter");
  check((B.els.tabBody._html || "").includes("スターター・ドリル") && (B.els.tabBody._html || "").includes("装備中") && B.els.udBuyText._text === "強化"
    && B.els.udDesc._text === G.PANEL_BRIEF.drill_starter, "タイルを選ぶと詳細が出る (スターター・ドリル・ひとことの説明・装備中・強化)");
  // 詳細から付け替え: 装備中を押すと外れ、付けるを押すと付く (どこでも)
  who("drill_starter", "main");
  check(G.state.equip.nose === "" && (B.els.tabBody._html || "").includes("付ける"), "詳細の「装備中」を押すと外れる");
  who("drill_starter", "main");
  check(G.state.equip.nose === "drill_starter", "詳細の「付ける」を押すと付く");
  // サブウェポン: 葉 (制作の素材の数) でリーフブレードを作る
  const LEAF = G.EQUIPS.blade_leaf.cost.leaves;
  G.state.mats.leaves = LEAF - 1;
  tab("blade_leaf");
  check((B.els.tabBody._html || "").includes("リーフブレード") && buyOff() && B.els.udBuyText._text === "制作", "葉が足りないとリーフブレードは作れない");
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === LEAF - 1, `葉 ${LEAF - 1} 枚では制作できない`);
  G.state.mats.leaves = LEAF + 20;
  leaveBase();   // 数回/秒の更新で「作れる」に変わる
  check(tabDot("data-tab", "blade_leaf") && buyOff(), `葉が ${LEAF} 枚たまるとタイルに印が付く。でも宇宙基地の外では制作できない`);
  craft("blade_leaf");
  check(!G.state.owned.blade_leaf && G.state.mats.leaves === LEAF + 20, "宇宙基地の外では、素材がそろっていても制作されない");
  goBase();
  check(G.atBase() && !buyOff(), "宇宙基地に入港すると制作できる");
  { const tb = B.els.tabBody._html || "", n = Object.keys(G.EQUIPS.blade_leaf.cost).length;
    check((tb.match(/class="mchip /g) || []).length >= n && tb.includes(">葉<") && /class="mchip ok"/.test(tb),
      "素材はバーで見える (大きなアイコン・名前・数)。そろった素材のチップは緑"); }
  craft("blade_leaf");
  check(G.state.owned.blade_leaf && G.state.equip.wing === "blade_leaf" && G.state.mats.leaves === 20, `リーフブレードを制作すると葉を ${LEAF} 枚使い、サブウェポン (両翼) に付く`);
  // 強化: 作った武器はその素材 (葉) で強くなる。宇宙基地でだけ
  {
    const e = G.EQUIPS.blade_leaf, need = e.up[0].leaves, other = Object.keys(e.up[0]).filter(m => m !== "leaves");
    for (const m in e.up[0]) G.state.mats[m] = e.up[0][m];   // 強化の素材 (葉)
    B.step(15);
    check((B.els.tabBody._html || "").includes("リーフブレード") && B.els.udBuyText._text === "強化" && !buyOff(), `リーフブレードの詳細に「強化」(葉 ${need} 枚${other.map(m => `・${G.MATS[G.MAT_ID[m]].name} ${e.up[0][m]}`).join("")})`);
    leaveBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 1 && G.state.mats.leaves === need, "宇宙基地の外では強化できない");
    goBase(); upgrade("blade_leaf");
    check(G.weaponLv(e) === 2 && G.weaponDmg(e, 0, 1) === e.dmg[1] + G.gemAddDmg && Object.keys(e.up[0]).every(m => G.state.mats[m] === 0), `入港して強化すると葉を ${need} 枚使い、Lv2・威力 ${e.dmg[0]} → ${e.dmg[1]}`);
    // まとめて: 倉庫の素材で上げられるだけ一度に。フラグメントを払う段 (覚醒) の手前で止まる
    const sum = (a, b) => e.up.slice(a, b).reduce((t, c) => t + (c.leaves || 0), 0), frag0 = G.state.frag, lv0 = G.state.wlv.blade_leaf;
    G.state.mats.leaves = sum(1, 4) + 1; B.step(15);
    const n3 = B.els.udBulkN._text, on3 = !B.els.udBulk.disabled;
    B.fire("udBulk", "click", {});
    check(n3 === "×3" && on3 && G.weaponLv(e) === 5 && G.state.mats.leaves === 1 && B.els.udBulk.disabled, "「まとめて ×3」で、素材の分だけ一度に強化できる (Lv2 → 5)");
    /* 一括強化 (ユーザーの指示: 並んでいるもの全部を払えるだけ・制作できる装備があるのに押せない・秘宝も全部・覚醒と進化も全部払う・右下に):
       倉庫の素材とフラグメントで 1 段ずつ順番に (使っているものが先)。制作・付けていない装備・秘宝・覚醒と進化も。宇宙基地でだけ */
    {
      const keepM = Object.assign({}, G.state.mats), keepW = Object.assign({}, G.state.wlv), keepO = Object.assign({}, G.state.owned), frag0 = G.state.frag;
      const gw = G.EQUIPS.gun_water, aw = e.up[8], swKeep = [G.state.swords, G.state.swordOn, G.state.swordLv];
      const zero = () => { for (const m in G.state.mats) G.state.mats[m] = 0; G.state.frag = 0; };
      for (const k in G.state.owned) if (G.state.owned[k] && k !== "blade_leaf") G.state.wlv[k] = 1;   // (ほかの装備が覚醒の段で取り合わないように)
      delete G.state.owned.gun_water; delete G.state.wlv.gun_water;
      const ud = html.slice(html.indexOf('class="ud-act"'), html.indexOf('id="upFx"'));
      check(ud.includes('id="upAll"') && ud.indexOf('id="upAll"') > ud.indexOf('id="udMax"') && !html.slice(html.indexOf('id="panels"'), html.indexOf('class="udock"')).includes("upAll"),
        "「一括強化」のボタンは詳細の右下 (強化・まとめての右)");
      // a. 付けている装備を素材の分だけ (Lv2 → 5)。演出は 1 回
      zero(); G.state.wlv.blade_leaf = 2; G.state.mats.leaves = sum(1, 4) + 1; B.step(15);
      const nA = B.els.upAllN._text, onA = !B.els.upAll.disabled, fxA = G.upFx.n;
      B.fire("upAll", "click", {});
      const lastA = G.upFx.last || {};
      check(nA === "+3" && onA && G.weaponLv(e) === 5 && G.state.mats.leaves === 1 && B.els.upAll.disabled && G.upFx.n === fxA + 1 && lastA.kind === "all" && lastA.n === 3,
        `「一括強化 +3」で、付けている装備を倉庫の素材の分だけまとめて強化できる (${nA}・Lv2 → ${G.weaponLv(e)}・演出 ${lastA.kind} +${lastA.n})`);
      // b. 付けている装備が上げられなくても、制作できる装備があれば押せる (ユーザーの声「強化、製作できる装備がいっぱいあるのに押せない」)
      zero(); G.state.mats.water = gw.cost.water; B.step(15);
      const nB = B.els.upAllN._text, onB = !B.els.upAll.disabled;
      B.fire("upAll", "click", {});
      check(nB === "+1" && onB && G.state.owned.gun_water && G.state.wlv.gun_water === 1 && G.state.mats.water === 0 && B.els.upAll.disabled,
        `付けている装備が上がらなくても、制作できる装備があれば押せて、制作する (${nB}・水鉄砲)`);
      // c. 付けていない装備も上がる。覚醒の段はフラグメントで払う (使っているものが先)。払えなければ覚醒の手前で止まる
      zero(); G.state.wlv.blade_leaf = 2; G.state.mats.leaves = 999999; G.state.mats.water = 999999; G.state.frag = aw[G.FRAG_KEY]; B.step(15);
      const nC = B.els.upAllN._text;
      B.fire("upAll", "click", {});
      const lastC = G.upFx.last || {}, stC = (G.upFx.N.stamp || {}).className || "";
      check(G.weaponLv(e) === 19 && G.weaponAwake(e) === 1 && G.state.frag === 0 && G.weaponLv(gw) === 9 && !G.isEquipped("gun_water") && lastC.kind === "all" && /\bawk\b/.test(stC),
        `付けていない装備も上がり、覚醒もフラグメントで払う (付けている装備が先。${nC}・リーフブレード Lv2 → ${G.weaponLv(e)} (覚醒 ${G.weaponAwake(e)})・水鉄砲 → Lv${G.weaponLv(gw)}・札 ${stC})`);
      // d. 秘宝もフラグメントで上がり、進化もする (Lv1 → 31。Lv30 で進化 1)
      const sk = G.SWORD_KEYS[3];
      G.state.swords = { [sk]: 1 }; G.state.swordOn = {}; G.state.swordLv = {}; G.swordLoad();
      zero(); G.state.wlv.blade_leaf = 15; G.state.wlv.gun_water = 5;
      let need = 0; for (let lv = 1; lv <= 30; lv++) need += G.swordLvCost(sk, lv);
      G.state.frag = need; B.step(15);
      const nD = B.els.upAllN._text;
      B.fire("upAll", "click", {});
      check(nD === "+30" && G.swordLv(sk) === 31 && G.swordTier(sk) === 1 && G.state.frag === 0 && G.weaponLv(e) === 15,
        `秘宝もフラグメントで上がり、進化もする (${nD}・Lv1 → ${G.swordLv(sk)}・進化 ${G.swordTier(sk)})`);
      // e. 宇宙基地の外では押せない (上がる数は出る)
      G.state.mats.leaves = 999999; leaveBase();
      const offA = B.els.upAll.disabled && (B.els.upAllN._text || "") !== "", lvOff = G.weaponLv(e);
      B.fire("upAll", "click", {});
      check(offA && G.weaponLv(e) === lvOff, "宇宙基地の外では「一括強化」は押せない (上がる数は出る・押しても上がらない)");
      goBase();
      // f. 重さ: 全部の装備と秘宝を持っていて、素材とフラグメントがいくらでもあるとき (数えるのは数回 / 秒・押すのは 1 回)。
      //    全部が上がるので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の段を変えない)
      {
        const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;
        const B2 = boot(), G2 = B2.G, S2 = G2.state;
        B2.fire("startBtn", "click", {}); B2.step(2);
        G2.player.x = G2.BASE_X; G2.player.y = G2.BASE_Y; B2.step(15);
        for (const k in G2.EQUIPS){ S2.owned[k] = true; S2.wlv[k] = 1; }
        S2.swords = {}; for (const k of G2.SWORD_KEYS) S2.swords[k] = 1; S2.swordOn = {}; S2.swordLv = {}; G2.swordLoad();
        for (const m of G2.MATS) if (m) S2.mats[m.key] = 1e9; S2.frag = 1e9;   // (フラグメントは 32 ビットの整数で読む所があるので 1e9 まで)
        let tc = performance.now(); const nF = G2.allCount(); for (let i = 0; i < 9; i++) G2.allCount(); tc = (performance.now() - tc) / 10;
        B2.step(15);
        const capF = B2.els.upAllN._text, onF = !B2.els.upAll.disabled, d0 = G2.weaponLv(G2.EQUIPS.drill_starter), s0 = G2.swordLv(G2.SWORD_KEYS[0]);
        let tb = performance.now(); B2.fire("upAll", "click", {}); tb = performance.now() - tb;
        const upF = G2.weaponLv(G2.EQUIPS.drill_starter) - d0, swF = G2.swordLv(G2.SWORD_KEYS[0]) - s0;
        check(tc < 0.5 && tb < 300 && nF === G2.ALL_CAP && capF === "+" + G2.ALL_CAP + "+" && onF && upF > 50 && swF > 50,
          `一括強化の重さ: 全部の装備と秘宝・素材とフラグメントがいくらでもあっても 数えるのは ${G2.ALL_CAP} 段まで (${tc.toFixed(3)}ms・「${capF}」)・押すと全部上がる (${tb.toFixed(1)}ms・ドリル +${upF}・秘宝 +${swF})`);
        for (const k in store) delete store[k];
        Object.assign(store, snap);
        audio.media = media0; audio.els = els0;
      }
      [G.state.swords, G.state.swordOn, G.state.swordLv] = swKeep; G.swordLoad();
      for (const m in G.state.mats) G.state.mats[m] = keepM[m] || 0;
      for (const k in G.state.wlv) if (!(k in keepW)) delete G.state.wlv[k];
      Object.assign(G.state.wlv, keepW);
      for (const k in G.state.owned) if (!keepO[k]) delete G.state.owned[k];
      Object.assign(G.state.owned, keepO);
      G.state.frag = frag0; G.state.wlv.blade_leaf = 5; B.step(15);
    }
    // 強化に掘り進みの条件は無い (ユーザーの指示: 地表の制限を完全廃止): 地表を 0% のままでも、素材があれば覚醒の手前まで上げられる
    const left0 = G.layers.left[0];
    G.layers.left[0] = G.layers.total[0]; G.state.wlv.blade_leaf = 5;
    G.state.mats.leaves = 999999; G.state.frag = 999999; B.step(15); tab("blade_leaf");
    const fxN = G.upFx.n;
    B.fire("udBulk", "click", {});
    const cls9 = tileCls("blade_leaf"), fx9 = G.upFx.last || {};
    check(G.weaponLv(e) === 9 && G.state.frag === 999999 && !buyOff() && B.els.udBulk.disabled && !/mchip dig/.test(B.els.tabBody._html || ""), "地表を 0% のままでも強化できる (掘り進みの札は無い)・「まとめて」は覚醒の手前 (Lv9) で止まり、フラグメントは使わない");
    check(G.upFx.n === fxN + 1 && fx9.kind === "bulk" && fx9.key === "blade_leaf" && fx9.n === 4 && /\bwake\b/.test(cls9),
      `まとめての強化は演出が 1 回 (${fx9.kind} +${fx9.n})・次の強化で覚醒する (1 回目も) タイルに覚醒の印 (${cls9})`);
    // 押しっぱなし: 続けて強化する。離したあとの click は数えない。覚醒の手前で止まる
    G.state.wlv.blade_leaf = 2; B.step(15); tab("blade_leaf");
    B.fire("udBuy", "pointerdown", { pointerId: 7 }); B.runTimer(); B.runTimer(); B.runTimer();
    const holding = B.els.udBuy.classList.contains("hold");
    B.fire("window", "pointerup", { pointerId: 7 }); const run1 = B.runTimer(); B.fire("udBuy", "click", {});
    check(holding && !B.els.udBuy.classList.contains("hold"), "押しっぱなしで強化している間だけ、ボタンに光が流れる");
    const hold5 = G.weaponLv(e);
    B.fire("udBuy", "pointerdown", { pointerId: 7 }); let hn = 0; while (B.runTimer() && hn < 50) hn++;
    B.fire("window", "pointerup", { pointerId: 7 }); B.fire("udBuy", "click", {});
    check(hold5 === 5 && !run1 && G.weaponLv(e) === 9 && G.state.frag === 999999, "「強化」を押しっぱなしにすると続けて強化し、離すと止まる・覚醒の手前 (Lv9) でも止まる");
    leaveBase();
    check(buyOff() && B.els.udBulk.disabled, "宇宙基地の外では「強化」も「まとめて」も押せない");
    goBase();
    G.state.wlv.blade_leaf = lv0; G.state.frag = frag0; G.state.mats.leaves = 0; G.layers.left[0] = left0; B.step(15);
  }
  // 強化のタブ: ジャンルは選んでいるもののジャンル (ほかの画面から飛んでも合う)・前に選んでいたものに戻る
  {
    const noName = Object.keys(G.EQUIPS).filter(k => { tab(k); return !(B.els.panelTabs._html || "").includes(`title="${G.EQUIPS[k].name}"`); });
    check(!noName.length && !(B.els.panelTabs._html || "").includes(">undefined<"), `タイルに装備が全部並び、短い名前がある${noName.length ? ` (無い: ${noName.join(" ")})` : ""}`);
    tab("hull");
    const follow = genreOn("hull") && tabOf("hull") && !tabOf("drill_starter");
    tab("gun_water"); genre("bomb"); const bomb = G.PANEL_ITEMS[G.state.tab].g.key === "bomb" && genreOn("bomb"); genre("main");
    check(follow && bomb && G.state.tab === "gun_water" && genreOn("main") && tabOf("gun_water") && !tabOf("hull"),
      "選んだもののジャンルのタブが開く・タブを押すとそのジャンルに切り替わり、前に選んでいたもの (水鉄砲) に戻る");
    G.panelGo("dock");
    check(G.state.tab === "dock" && genreOn("base") && tabOf("dock"), "ほかの画面から飛んでくると、そのジャンルのタブが開く");
    genre("main");
  }
  // 強化の画面の軽さ: 強化しても一覧を作り直さない (タイルはその場で書き換える)・バーは transform で動く・機体カードは止まった絵・
  // スマホでシートを閉じている間は書き換えない
  {
    const e = G.EQUIPS.blade_leaf, lv0 = G.state.wlv.blade_leaf, leaves0 = G.state.mats.leaves;
    tab("blade_leaf");
    const el0 = B.els["ut-blade_leaf"], html0 = B.els.panelTabs._html, n0 = G.upFx.n;
    for (const m in G.upCost("blade_leaf")) G.state.mats[m] = (G.state.mats[m] || 0) + G.upCost("blade_leaf")[m];
    B.step(15);
    const lvA = G.weaponLv(e);
    buy("blade_leaf");
    const same = B.els["ut-blade_leaf"] === el0 && B.els.panelTabs._html === html0, fx = G.upFx.last || {}, lvTxt = B.els["utl-blade_leaf"]._text;
    check(G.weaponLv(e) === lvA + 1 && same && lvTxt === "Lv" + (lvA + 1) && G.upFx.n === n0 + 1 && fx.kind === "up" && fx.key === "blade_leaf",
      `強化しても一覧は作り直さず、タイルの Lv だけ書き換わる (${lvTxt})・強化の演出が 1 回`);
    const bar = B.els["utb-blade_leaf"].style, car = B.els["utc-blade_leaf"].style;
    check(/^translateX\(-?[\d.]+%\)$/.test(bar.transform || "") && /^translateX\(-?[\d.]+%\)$/.test(car.transform || "") && bar.width === undefined,
      `タイルのバーは transform で動く (幅を変えない = 並べ直しが起きない: ${bar.transform})`);
    check(!/<animate/.test(B.els.shipCard._html || "") && (B.els.shipCard._html || "").includes("sc-ship"), "右パネルの機体カードは止まった絵 (いつも動く SVG を置かない)");
    // スマホ: シートを閉じている間は、一覧も詳細も書き換えない (開いたときにまとめて)
    G.state.wlv.blade_leaf = lv0; G.state.mats.leaves = leaves0;
    G.SHEET_MQ.matches = true; G.setSheet(false);
    const lvEl = B.els["utl-blade_leaf"]; lvEl._t = "?"; lvEl._text = "?";
    G.updatePanel();
    const skipped = lvEl._text === "?" && !G.panelShown();
    G.setSheet(true);
    const back = B.els["utl-blade_leaf"]._text === "Lv" + lv0;
    G.setSheet(false); G.SHEET_MQ.matches = false; G.updatePanel();
    check(skipped && back, "スマホでシートを閉じている間は強化の画面を書き換えず、開いたときに今の様子へ");
    B.step(15);
  }
  // 船体の強化: 耐久の上限が増える
  {
    tab("hull");
    const h = G.HULL[1], m0 = G.shipMaxHp();
    for (const m in h.cost) G.state.mats[m] = h.cost[m];
    B.step(15);
    check(tabDot("data-tab", "hull") && (B.els.tabBody._html || "").includes("耐久の上限"),
      "船体: 素材がそろうとタイルに印が付き、効果 (耐久の上限) が見える");
    const hp0 = G.state.hp;
    buy("hull");
    check(G.hullLv() === 2 && G.shipMaxHp() === m0 + h.hp && G.state.hp === hp0 && Object.keys(h.cost).every(m => G.state.mats[m] === 0), `船体を強化すると耐久の上限が ${m0} → ${G.shipMaxHp()} (増えた分は基地でゆっくり回復)`);
    // 序盤の船体の強化 (ユーザーの声「土と粘土が取れない・取りに行く距離も走れない」): はじめの段は安く、宇宙基地のまわりの地表 (土手) だけで集められる
    { const near = { soil: 0, clay: 0 }, R = G.SOIL_BANKS[G.SOIL_BANKS.length - 1][0] + 8;
      for (let i = 0; i < G.NCELL; i++){ const m = G.GEN[i]; if (!m || G.LAYER[i]) continue;
        const k = G.MATS[m].key; if (!(k in near)) continue;
        const gx = i % G.D - G.GC + 0.5, gy = ((i / G.D) | 0) - G.GC + 0.5;
        if (Math.abs(Math.atan2(gx, -gy)) * G.SEA <= R) near[k]++; }
      const sum = { soil: 0, clay: 0 }; let reach = 1;
      for (let l = 1; l < G.HULL.length; l++){ for (const m in sum) sum[m] += (G.HULL[l].cost || {})[m] || 0; if (sum.soil > near.soil || sum.clay > near.clay) break; reach = l + 1; }
      const lv2 = G.HULL[1].cost;
      check(reach >= 6 && lv2.soil <= 10 && lv2.clay <= 10,
        `序盤の船体の強化は安い (Lv2: 土 ${lv2.soil}・粘土 ${lv2.clay})。宇宙基地のまわり (±${R} ブロック) の地表の土手 (土 ${near.soil}・粘土 ${near.clay}) だけで Lv${reach} まで上げられる (目安 Lv6 以上)`); }
    // 積載量: 同じ機体のタブで強化する
    const c = G.CARGO[1], cap0 = G.cargoCap();
    for (const m in c.cost) G.state.mats[m] = c.cost[m];
    B.step(15);
    tab("cargo");
    check(tabDot("data-tab", "cargo") && !tabDot("data-tab", "hull") && (B.els.tabBody._html || "").includes("積み荷の上限"), "積載量: 素材がそろうとタイルに印が付く");
    buy("cargo");
    check(G.cargoLv() === 2 && G.cargoCap() === Math.round(c.cap * G.lvCargoK()) && Object.keys(c.cost).every(m => G.state.mats[m] === 0), `積載量を強化すると ${cap0} → ${G.cargoCap()} 個まで積める`);
  }
  // 基地の施設: 基地のタブで、修復ドックを強化すると修復が速くなる (宇宙基地でだけ)
  {
    tab("dock");
    const f = G.FACILITIES.dock, s0 = G.repairRate(), fac = buy;
    for (const m in f.up[0]) G.state.mats[m] = f.up[0][m];
    B.step(15);
    const tb = B.els.tabBody._html || "";
    check(tabDot("data-tab", "dock") && !tabDot("data-tab", "hull") && tb.includes(f.name),
      `基地の枠に基地の施設 (${Object.values(G.FACILITIES).map(x => x.name).join("・")})。素材がそろうと印が付く`);
    leaveBase(); fac("dock");
    check(G.facLv("dock") === 1, "宇宙基地の外では、基地の施設を強化できない");
    goBase(); fac("dock");
    check(G.facLv("dock") === 2 && G.repairRate() === f.val[1] && G.repairRate() > s0 && Object.keys(f.up[0]).every(m => G.state.mats[m] === 0), `修復ドックを強化すると、1 秒の回復が ${s0} → ${G.repairRate()} に`);
    tab("blade_leaf");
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
    const a = last(), ok1 = P.total === t0 + 1 && P.v[a] === 1 && !P.big[a] && P.key[a] % 32 === Object.keys(G.EQUIP_KINDS).indexOf("drill");
    G.damageBlock(i, hp - 1, 70000, G.EQUIPS.bot_cloud);
    const b = last(), ok2 = P.total === t0 + 2 && P.v[b] === hp - 1 && P.big[b] === 1 && !G.cellAlive(i) && P.key[b] % 32 === Object.keys(G.EQUIP_KINDS).indexOf("bot");
    check(ok1 && ok2, "数字は与えたダメージの値・武器の種類の色で出て、とどめの一撃は大きく出る");
    check(Object.values(G.EQUIP_KINDS).every(k => Array.isArray(k.pop) && k.pop.length === 3) && Object.keys(G.EQUIP_KINDS).length <= 32 && Object.values(G.EQUIPS).every(e => G.EQUIP_KINDS[e.popKind || e.kind]), "武器の種類ごとに数字の色 (EQUIP_KINDS の pop) がある (32 種類まで)");
    const bad = [];
    for (const v of [1, 7, 10, 99, 100, 999, 1000, 4096, 9999, 10000, 12345, 99999, 100000, 654321, 999999, 1234567, 1e9, 2.5e12, 3.3e15, 7.7e18, 4.2e20]){
      const n = G.popGlyphs(v), s = Array.from(G.POP_G.subarray(0, n), g => G.POP_GLYPHS[g]).join("");
      if (s !== G.fmt(v).replace(/,/g, "")) bad.push(`${v}: ${s} (fmt ${G.fmt(v)})`);
    }
    check(!bad.length, bad.length ? `数字の書き方が fmt とちがう: ${bad.slice(0, 4).join(" | ")}` : "数字の書き方は fmt と同じ (1万以上は 12.3K など。カンマなし)");
  }
  // ヒットストップ: 自機が硬いブロックを砕くとゲームの時間が少し止まる。止めすぎない・サブ機とボットと毒では止まらない
  {
    const H = G.hitstop, p = G.player, e = G.EQUIPS.drill_starter, px = p.x, py = p.y, dt = 1 / 60;
    let i = -1;
    for (let k = 0; k < G.NCELL && i < 0; k++) if (G.cellAlive(k) && G.MAXHP[k] >= 20 && G.ORIG[k] !== G.MAT_ID.water && G.ORIG[k] !== G.MAT_ID.cloud) i = k;
    p.x = G.g2w(i % G.D); p.y = G.g2w((i / G.D) | 0);
    const rest = () => { H.t = H.tail = H.pow = H.sx = H.sy = 0; H.gap = 0; H.tank = G.HITSTOP_TANK; };
    const run = f => { rest(); f(); G.hitstopCommit(75000); return { t: H.t, tail: H.tail }; };
    const hard = run(() => G.hitKill(i, 1, 75000, e)), soft = run(() => G.hitKill(i, G.MAXHP[i], 75000, e));
    const many = run(() => { for (let k = 0; k < 30; k++) G.hitKill(i, G.MAXHP[i], 75000, e); });
    check(hard.t > 0.02 && soft.t === 0 && many.t > hard.t && many.tail > 0 && many.t <= G.HITSTOP_MAX, `ヒットストップ: ${G.MAXHP[i]} 回で砕くと ${(hard.t * 1000).toFixed(0)}ms・まとめて 30 個砕くと ${(many.t * 1000).toFixed(0)}ms + 余韻・1 発で砕ける 1 つでは止まらない`);
    let sum = 0; run(() => G.hitKill(i, 1, 75000, e));
    const want = H.t; for (let f = 0; f < 30; f++) sum += G.hitstopStep(dt);
    check(Math.abs(30 * dt - sum - want) < 1e-6, "止まるのはその秒だけ (フレームの長さによらない)");
    const none = [["ボット", () => G.hitKill(i, 1, 75000, G.EQUIPS.bot_cloud)], ["毒", () => G.hitKill(i, 1, 75000, { kind: "poison", pierce: true })],
      ["サブ機", () => { G.setHitOwn(1); G.hitKill(i, 1, 75000, e); G.hitPunch(p.x, p.y, 2); G.setHitOwn(0); }], ["控えめ", () => { G.state.fxLow = true; G.hitKill(i, 1, 75000, e); G.state.fxLow = false; }],
      ["画面の外", () => { p.x += 1e5; G.hitKill(i, 1, 75000, e); p.x -= 1e5; }]].filter(([, fn]) => run(fn).t > 0);
    check(!none.length, none.length ? `止まってはいけないのに止まった: ${none.map(v => v[0])}` : "ボット・毒・サブ機・画面の外・「演出を控えめにする」では止まらない");
    rest(); const l0 = H.lost, s0 = H.stops;
    for (let k = 0; k < 60 * 60; k++) if (G.hitstopStep(dt) > 0){ for (let q = 0; q < 5; q++) G.hitKill(i, 1, 75000, e); G.hitstopCommit(75000); }
    const share = (H.lost - l0) / 60;
    check(share <= G.HITSTOP_SHARE + G.HITSTOP_TANK / 60 + 1e-6 && H.stops - s0 <= 90, `毎フレーム砕き続けても、止まっているのは ${(share * 100).toFixed(1)}% まで (1 分に ${H.stops - s0} 回)`);
    run(() => { for (let k = 0; k < 8; k++) G.hitKill(i, 1, 75000, e); });
    G.hitCam(75010); const c1 = Math.hypot(...G.hitCamNow()); G.drawHitFx(75010); G.hitCam(76000); const c2 = Math.hypot(...G.hitCamNow());
    check(c1 > 0 && c1 < 10 && c2 === 0, `画面が少し揺れて (${c1.toFixed(1)})、すぐおさまる`);
    // 本物のドリルで砕いても止まる / メインループは止まっている間ゲームを進めない
    const n0 = H.stops; rest(); G.HP[i] = 1; G.damageBlock(i, 1, 75100, G.EQUIPS.drill_starter); G.hitstopCommit(75100);
    check(H.pow === 0 && !G.cellAlive(i) && H.t > 0 && H.stops === n0 + 1 && G.hitOwnNow() === 0, "ブロックを壊す処理から手ごたえが届く");
    H.t = 0.05; H.tail = 0; const v0 = G.state.hp, e0 = G.energy.debt; B.step(2);
    check(G.isPaused() || (G.state.hp === v0 && G.energy.debt === e0), "止まっている間は耐久が減らない");
    rest(); H.kickAt = -1e9; H.at.fill(-1e9); H.rAt.fill(-1e9); H.lastAt = -1e9; p.x = px; p.y = py;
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
      // 当てていることは「HP が減ったブロックの数」で見る (壊した数だけだと、まわりに残ったのが硬い砂利ばかりのとき 4 秒で 1 つも壊れない)
      const b1 = G.broken, hp1 = G.HP.slice();
      for (let f = 0; f < 60 * 4; f++) G.updateBot(1 / 60, B.now() + f * 16);
      let hit = 0; for (let i = 0; i < G.NCELL; i++) if (G.HP[i] < hp1[i]) hit++;
      check(hit > 0 && G.state.hp === 50 && G.energy.debt === 0 && G.energy.work === 0, `ボットの攻撃は自機の耐久を使わない (「掘っている」に数えない。4秒で ${hit} 個に当てて ${G.broken - b1} 個壊し 耐久 ${G.state.hp} / 50)`);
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
  // フラワーボット (ユーザーの指示): 花で作る。攻撃はせず、回収範囲の中に散らばった素材へ自分で飛んで行って吸い込み、自機へ送り届ける。覚醒で範囲が増える
  goBase();
  G.state.mats.flower = G.EQUIPS.bot_flower.cost.flower;
  tab("bot_flower");
  check((B.els.tabBody._html || "").includes("フラワーボット") && (B.els.tabBody._html || "").includes("回収範囲"), "詳細にフラワーボット (効果は回収範囲)");
  craft("bot_flower");
  check(G.state.owned.bot_flower && G.isEquipped("bot_flower") && G.state.mats.flower === 0, `フラワーボットを制作すると花を ${G.EQUIPS.bot_flower.cost.flower} 個使い、空いているボットの受け口に付く`);
  {
    const p = G.player, e = G.EQUIPS.bot_flower, Dr = G.drops, F = G.flowerFly, keepCargo = Object.assign({}, G.state.cargo), keepXp = G.state.cargoXp;
    const keepEq = Object.assign({}, G.state.equip), px = p.x, py = p.y, fb = G.bots[0], col = G.dropFlowerCol(0, 0);
    const R1 = G.grabRange(e, 1);
    check(R1 > G.DROP_MAG_R * 2 && G.weaponDmg(e) === 0 && G.weaponDps(e) === 0 && G.weaponMaxLv(e) === 100 && G.weaponMaxAwake(e) === 10,
      `フラワーボットは攻撃しない (威力 0)・Lv100 まで・回収範囲 Lv1 ${R1} (自機の吸引範囲 ${G.DROP_MAG_R} の ${(R1 / G.DROP_MAG_R).toFixed(1)} 倍)`);
    const r9 = G.grabRange(e, 9), r10 = G.grabRange(e, 10), r100 = G.grabRange(e, 100);
    check(r10 > r9 * 1.08 && r100 >= r9 * 2 && G.grabSuck(e, 100) === G.grabSuck(e, 1) * 2 && G.awakeText(e, 10) === "110%" && G.awakeText(e, 100) === "200%" && [...Array(99)].every((_, i) => G.grabRange(e, i + 2) > G.grabRange(e, i + 1)),
      `回収範囲は強化するほど広がり、覚醒で大きく増える: Lv9 ${r9} → Lv10 ${r10} (覚醒 1) … Lv100 ${r100} (${G.awakeText(e, 100)} = ${(r100 / G.BS).toFixed(0)} ブロック・吸い込む範囲 ${G.grabSuck(e, 1)} → ${G.grabSuck(e, 100)})`);
    // 平らな地面の上で止まっている 3 つの山 (自機の吸引範囲の外・回収範囲の中)
    const A = G.blockAlive, flat = (gx, gy) => { for (let k = -3; k <= 3; k++){ if (!A(gx + k, gy + 1)) return false; for (let j = 0; j < 5; j++) if (A(gx + k, gy - j)) return false; } return true; };
    let fx = 0, fy = 0;
    for (let gx = G.w2g(-3000); gx < G.w2g(3000) && !fy; gx++) for (let gy = G.w2g(-4800); gy < G.w2g(-2000); gy++) if (flat(gx, gy)){ fx = gx; fy = gy; break; }
    const sx = G.g2w(fx) + G.BS / 2, sy = G.g2w(fy) + G.BS / 2;
    G.state.cargo = {}; G.state.cargoXp = 0; G.cargoRecount();
    for (const q of G.BOT_SLOTS) G.unequipSlot(q);
    G.state.wlv.bot_flower = 1;
    G.dropsClear();
    let t = 420000;
    p.x = sx; p.y = sy - 3000;   // 止まるまでは遠くにいる
    const piles = [-60, 0, 60].map(dx => { const i = G.spawnDrop(sx + dx, sy - 20, G.MAT_ID.iron, t - 20000, 5); Dr.x[i] = sx + dx; Dr.vx[i] = Dr.vy[i] = 0; return i; });   // (散らさずにまっすぐ落とす)
    for (let f = 0; f < 60 * 6; f++) G.updateDrops(1 / 60, t - 8000 + f * 16.7);
    const rested = piles.every(i => Dr.st[i] === 2) && Dr.n === 3;
    p.x = sx; p.y = sy - 170;
    const run = sec => { for (let f = 0; f < 60 * sec; f++, t += 16.7){ G.updateBot(1 / 60, t); G.updateDrops(1 / 60, t); } };
    run(1.5);
    const without = !G.state.cargo.iron && Dr.items === 15;
    G.equipItem("bot_flower", "bot");
    const fly0 = F.total;
    let sec = 0, out = 0, near = Infinity, pullSeen = 0;
    for (; sec < 10 && G.state.cargo.iron !== 15; sec += 1 / 60){
      run(1 / 60);
      out = Math.max(out, Math.hypot(fb.x - p.x, fb.y - p.y));
      for (const i of piles) if (Dr.st[i]) near = Math.min(near, Math.hypot(fb.x - Dr.x[i], fb.y - Dr.y[i]));
      pullSeen = Math.max(pullSeen, fb.pull);
    }
    const flew = F.total - fly0;
    run(2);
    check(rested && without && G.state.cargo.iron === 15 && Dr.items === 0 && out > 120 && near < G.grabSuck(e) && pullSeen > 0.1 && flew >= 3 && F.live === 0 && G.dropMagR() === G.DROP_MAG_R,
      `自機の吸引範囲 (${G.DROP_MAG_R}) の外に散らばった 3 つの山へ、フラワーボットが自分で飛んで行き (自機から最大 ${out.toFixed(0)} 離れる)、${sec.toFixed(1)} 秒で全部吸い込んで積み荷に入れる (外していると拾わない・送り届けるアイコン ${flew} 個は自機に届く)`);
    check(Math.hypot(fb.x - p.x, fb.y - p.y) < 90 && fb.drop < 0, `取りに行く物が無くなると、自機のそばへ戻る (${Math.hypot(fb.x - p.x, fb.y - p.y).toFixed(0)})`);
    // Lv100 (覚醒 10): 回収範囲のはしの山も取りに行く
    {
      G.state.cargo = {}; G.state.cargoXp = 0; G.cargoRecount(); G.dropsClear();
      G.state.wlv.bot_flower = 100;
      const R = G.grabRange(e), j = G.spawnDrop(sx, sy, G.MAT_ID.soil, t - 20000, 3);
      Dr.x[j] = sx; Dr.y[j] = sy - 20; Dr.vx[j] = Dr.vy[j] = 0;
      p.x = sx; p.y = sy - 4000;
      for (let f = 0; f < 60 * 6; f++) G.updateDrops(1 / 60, t - 8000 + f * 16.7);
      const rest = Dr.st[j] === 2 && !G.state.cargo.soil;
      p.x = Dr.x[j]; p.y = Dr.y[j] - R * 0.9;
      fb.x = p.x; fb.y = p.y - 30; fb.vx = fb.vy = 0;   // (自機を飛ばしたので、ボットもそばへ)
      let sec2 = 0, out2 = 0;
      for (; sec2 < 10 && G.state.cargo.soil !== 3; sec2 += 1 / 60){ run(1 / 60); out2 = Math.max(out2, Math.hypot(fb.x - p.x, fb.y - p.y)); }
      check(rest && G.state.cargo.soil === 3 && out2 > R * 0.8 && sec2 < 6, `Lv100 (回収範囲 ${R}) なら ${Math.round(R * 0.9)} 離れた山にも ${sec2.toFixed(1)} 秒で取りに行く (自機から最大 ${out2.toFixed(0)})`);
    }
    // 積み荷が満杯なら取りに行かない
    {
      G.dropsClear(); G.state.wlv.bot_flower = 1;
      G.state.cargo = { stone: G.cargoCap() }; G.cargoRecount();
      p.x = sx; p.y = sy - 3000;
      const j = G.spawnDrop(sx, sy, G.MAT_ID.iron, t - 20000, 2);
      Dr.x[j] = sx; Dr.y[j] = sy - 20; Dr.vx[j] = Dr.vy[j] = 0;
      for (let f = 0; f < 60 * 6; f++) G.updateDrops(1 / 60, t - 8000 + f * 16.7);
      p.x = Dr.x[j]; p.y = Dr.y[j] - 170; fb.x = p.x; fb.y = p.y - 30;
      let left = 0;
      for (let f = 0; f < 60 * 3; f++){ run(1 / 60); left = Math.max(left, Math.hypot(fb.x - p.x, fb.y - p.y)); }
      check(fb.drop < 0 && Dr.items === 2 && left < 90, "積み荷が満杯のときは取りに行かず、自機のそばにいる");
      G.state.cargo = {}; G.cargoRecount();
    }
    // 自機の耐久は使わない・何も壊さない
    {
      G.state.hp = 50; G.energy.debt = 0; G.energy.work = 0;
      const b1 = G.broken;
      for (let f = 0; f < 60 * 2; f++) G.updateBot(1 / 60, t + f * 16.7);
      check(G.broken === b1 && G.state.hp === 50 && G.energy.work === 0, "フラワーボットはブロックを壊さず、耐久も使わない");
      G.state.hp = G.shipMaxHp();
    }
    G.unequipSlot("bot"); run(1 / 60);
    check(!fb.active && !G.dropCol.on[col], "外すとフラワーボットは飛ばず、拾う者でもなくなる");
    G.state.wlv.bot_flower = 1; G.dropsClear();
    for (const q of G.SLOT_KEYS) G.state.equip[q] = keepEq[q];
    G.state.cargo = keepCargo; G.state.cargoXp = keepXp; G.cargoRecount(); p.x = px; p.y = py;
  }
  // ボム: 土 (制作の素材の数) で土爆弾を作る → 定期的にボムをまき、落ちた所のブロックを壊す。宇宙基地の中ではまかない
  goBase();
  G.state.mats.soil = G.EQUIPS.bomb_soil.cost.soil;
  tab("bomb_soil");
  check((B.els.tabBody._html || "").includes("土爆弾"), "詳細に土爆弾");
  craft("bomb_soil");
  check(G.state.owned.bomb_soil && G.state.equip.bomb === "bomb_soil" && G.state.mats.soil === 0, `土爆弾を制作すると土を ${G.EQUIPS.bomb_soil.cost.soil} 個使い、ボムに付く`);
  {
    const p = G.player, e = G.EQUIPS.bomb_soil, B0 = G.bomb;
    const ch0 = G.state.fragCharge; G.state.fragCharge = 0;
    for (let f = 0; f < 60 * 3; f++) B.step(1);
    check(B0.n === 0, "宇宙基地の中では、共鳴が無ければボムをまかない (共鳴があれば大水晶へ投げる: 下の「ボットとボムも大水晶を削る」)");
    G.state.fragCharge = ch0;
    // ほかの点検が掘っていない地面: 上の 3 段がやわらかいブロックだけで、その下まで 8 段つながっている所
    // (宇宙基地のそばの土手は粘土の縞があり Lv6 では壊れないことがある・木の上の花はボムが下へ落ちていく)
    const surf = x => { let y = -6000; while (G.locationAt(x, y).depth < -0.8 && !G.blockAlive(G.w2g(x), G.w2g(y))) y += 2; return y; };
    const softTop = (x, y) => {
      const gx = G.w2g(x), gy = G.w2g(y);
      for (let dy = 0; dy < 8; dy++) for (let dx = -2; dx <= 2; dx++){
        const i = (gy + dy) * G.D + gx + dx;
        if (!G.blockAlive(gx + dx, gy + dy)){ if (dy > 0) return false; continue; }
        if (dy < 3 && (G.HP[i] > 30 || G.MATS[G.ORIG[i]].ar > 0)) return false;
      }
      return true;
    };
    let bx = -1000;   // 宇宙基地の西 (東は飛び道具の点検・-900 はボットの雷の点検が使う)
    while (bx > -4000 && !softTop(bx, surf(bx))) bx -= 24;
    const y = surf(bx);
    p.x = bx; p.y = y - 30; p.angle = Math.PI / 2;
    G.unequipSlot("nose"); G.unequipSlot("wing"); G.unequipSlot("bot");   // ボムだけで壊せるか
    G.state.wlv.bomb_soil = 6;   // Lv1 は威力 1 で壊せないので、強化した土爆弾 (威力 8) で見る (あとで戻す)
    B.step(2);   // 基地を出たことにする
    G.state.hp = G.shipMaxHp(); G.energy.debt = 0; G.energy.work = 0;
    const b0 = G.broken, n0 = B0.total, hp0 = G.state.hp;
    let most = 0;
    for (let f = 0; f < 60 * 6; f++){ G.updateBomb(1 / 60, 800000 + f * 16.7); most = Math.max(most, B0.n); }
    const booms = B0.total - n0, n = G.broken - b0;
    check(booms >= 4 && n > 0 && most <= G.BOMB_MAX, `土爆弾は 1 秒に ${e.hz} 個まき、落ちた所で爆発してブロックを壊す (6秒で ${booms} 回爆発・${n} 個壊した)`);
    check(G.energy.work > 0 && G.state.hp === hp0 && G.energy.debt === 0, `ブロックに当てた爆発は「掘っている」に数える (爆発の数で耐久を使わない: ${booms} 回で 耐久 ${hp0 - G.state.hp})`);
    G.state.hp = 0;
    const n1 = B0.total;
    for (let f = 0; f < 60 * 3; f++) G.updateBomb(1 / 60, 900000 + f * 16.7);
    check(B0.n === 0 && B0.total - n1 <= G.BOMB_MAX, "耐久が尽きていたらボムをまかない");
    G.state.hp = G.shipMaxHp(); G.state.wlv.bomb_soil = 1;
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
      let sec = 0;   // 深さの倍率 (深いほど早く減る) を掛けた秒
      key("s", true); for (let f = 0; f < 60 * T; f++){ B.step(1); sec += G.energyMul(p.x, p.y) / 60; } key("s", false);
      return [hp0 - G.state.hp, G.broken - b0, sec];
    };
    G.unequipSlot("wing"); G.unequipSlot("bomb"); G.unequipSlot("bot"); W.drill_starter = 1;
    const [one, b1, s1] = dig(-700);
    W.drill_starter = G.EQUIPS.drill_starter.dmg.length; W.blade_leaf = G.EQUIPS.blade_leaf.dmg.length; W.bomb_soil = G.EQUIPS.bomb_soil.dmg.length;
    G.equipItem("blade_leaf"); G.equipItem("bomb_soil");
    const [all, b2, s2] = dig(-1200);
    check(one > T * G.ENERGY_TIME + 1 && one <= Math.ceil(s1 * per) + 1, `地表で掘っている間は 1 秒に ${per} ずつ耐久が減る (ドリル Lv 1 だけで ${T} 秒: ${one}・${b1} 個壊した)`);
    check(all <= Math.ceil(s2 * per) + 1 && b2 > b1, `武器を全部付けて強くしても減る速さは同じ (${T} 秒: ${all}・${b2} 個壊した。深く潜った分だけ早い: 1 秒に ${per} × 平均 ${(s2 / T).toFixed(2)} まで)`);
    for (const k in W) if (!(k in w0)) delete W[k];
    Object.assign(W, w0);
    G.equipItem("bot_cloud"); G.state.hp = G.shipMaxHp(); G.dropsClear();
  }
  // 覚醒: 強化の段が 10 の倍数に届くごとに 1 つ。ドリル = 攻撃速度 / ブレード = 刃の大きさ / ボット = 大きな雷 / ボム = まく数
  {
    const E = G.EQUIPS, d = E.drill_starter, bl = E.blade_leaf, bt = E.bot_cloud, bm = E.bomb_soil, A = G.AWAKE_EVERY;
    check(A === 10 && G.weaponAwake(d, 9) === 0 && G.weaponAwake(d, 10) === 1 && G.weaponAwake(d, 100) === 10 && [d, bl, bt, bm].every(e => G.weaponMaxLv(e) === 100 && G.weaponMaxAwake(e) === 10),
      `4つの武器は Lv100 まで育ち、Lv${A} ごとに覚醒が 1 つ (最大 ${G.weaponMaxAwake(d)})`);
    check(G.weaponStat(d, "hz", 9) === d.hz && G.weaponStat(d, "hz", 10) === d.hz + 1 && G.weaponStat(d, "hz", 100) === d.hz + 10 && G.weaponDps(d, 10) === G.weaponDmg(d, 10) * (d.hz + 1),
      `ドリルの覚醒: 攻撃速度 ${d.hz} → ${G.weaponStat(d, "hz", 10)} → … ${G.weaponStat(d, "hz", 100)} 回/秒 (掘る力にも入る)`);
    // はじめの速さ: ドリルとブレードは遅く (水鉄砲がドリルより強い)、ブレードは覚醒でだんだん速くなる。ボムには届く距離がある (ユーザーの指示)
    //   (はじめ = 自機 Lv1 で見る。自機のレベルでは威力が上がる: data/equipment.js の lvDmg)
    const meS = G.state.lv; G.state.lv = 1;
    check([1, 50, 100].every(lv => G.weaponDps(E.gun_water, lv) > G.weaponDps(d, lv)) && G.weaponDps(d, 1) <= 4 && G.weaponDps(bl, 1) <= 2 && G.weaponStat(bl, "hz", 100) > 2 * bl.hz,
      `毎秒の威力 (Lv1 / 50 / 100): ${[["ドリル", d], ["水鉄砲", E.gun_water], ["ブレード", bl]].map(([n, e]) => `${n} ${[1, 50, 100].map(lv => G.weaponDps(e, lv).toLocaleString()).join(" / ")}`).join("・")} (ブレードの速さ ${bl.hz} → ${G.weaponStat(bl, "hz", 100)} 回/秒。自機 Lv1)`);
    G.state.lv = meS;
    check(E.gun_water.shot.range > 2 * E.gun_sand.shot.range && Object.values(E).filter(e => e.slot === "bomb").every(e => e.range >= 300 && e.range <= 800), `水鉄砲の射程 ${(E.gun_water.shot.range / G.BS).toFixed(0)} ブロック・ボムの射程 ${Object.values(E).filter(e => e.slot === "bomb").map(e => `${e.name} ${(e.range / G.BS).toFixed(1)}`).join(" / ")} ブロック`);
    {
      const p = G.player, B0 = G.bomb;
      G.bombsClear(); p.x = 0; p.y = -7500; B.step(2); G.state.hp = G.shipMaxHp(); B0.cd = 0;
      G.updateBomb(1 / 60, 996000); B0.cd = 1e9;
      const n0 = B0.n, t0 = B0.total; let far = 0;
      for (let f = 0; f < 60 * 10 && B0.n; f++){ G.updateBomb(1 / 60, 996000 + f * 16.7); for (let i = 0; i < G.BOMB_MAX; i++) if (B0.st[i]) far = Math.max(far, Math.hypot(B0.x[i] - p.x, B0.y[i] - p.y)); }
      check(n0 > 0 && !B0.n && B0.total === t0 && far <= bm.range + 30, `ボムは射程 (${bm.range}) まで落ちて、何にも当たらなければ爆発せずに消える (いちばん遠く ${far.toFixed(0)})`);
      B0.cd = 0; G.bombsClear();
      // 毒は装甲を無視する
      const iron = G.MAT_ID.iron; let j = -1;
      for (let k = 0; k < G.NCELL && j < 0; k++) if (G.cellAlive(k) && G.ORIG[k] === iron && G.HP[k] > 50) j = k;
      const cx = G.g2w(j % G.D) + G.BS / 2, cy = G.g2w((j / G.D) | 0) + G.BS / 2, hp0 = G.HP[j];
      G.cutCircle(cx, cy, 2, 1, 5, 996500, {}, cx, cy, { kind: "poison", pierce: true });
      check(G.HP[j] === hp0 - 5, `マッシュルームボムの毒は装甲を無視する (鉄 = 装甲 ${G.MAT_AR[iron]} にも 毒 5 なら 5)`);
      G.HP[j] = hp0;
    }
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
      const p = G.player, B0 = G.bomb, keep = G.state.wlv.bomb_soil, got = {};
      p.x = G.BASE_X + G.BASE_HALF_W + 400; p.y = G.BASE_Y; B.step(2);   // 基地の外 (空中)
      G.state.hp = G.shipMaxHp();
      for (const lv of [1, 10]){
        G.state.wlv.bomb_soil = lv; G.bombsClear(); B0.cd = 0;
        G.updateBomb(1 / 60, 995000 + lv);
        got[lv] = B0.n;
      }
      G.bombsClear(); G.state.wlv.bomb_soil = keep;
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
      // 雷の本数は覚醒 3 回目の 3 本まで (ユーザーの指示: 強すぎた)。そのあとの覚醒は雷が大きくなる
      const nb = [1, 2, 3, 4, 6, 10].map(a => G.weaponStat(bt, "bolts", a * G.AWAKE_EVERY)), rb = [3, 10].map(a => G.weaponStat(bt, "boltR", a * G.AWAKE_EVERY));
      check(nb.join() === "1,2,3,3,3,3" && rb[1] > rb[0] && G.awakeText(bt, 100) !== G.awakeText(bt, 90),
        `クラウドボットの雷は覚醒しても 3 本まで (覚醒 1・2・3・4・6・10: ${nb.join(" / ")} 本)。そのあとは雷が大きくなる (半径 ${rb[0]} → ${rb[1]}・${G.awakeText(bt, 100)})`);
      G.state.wlv.bot_cloud = keep; G.state.hp = G.shipMaxHp();
      G.equipItem("drill_starter"); G.equipItem("blade_leaf"); G.equipItem("bomb_soil");
    }
    // 強化のカードの覚醒メーター: 次の強化で覚醒するときは効果を出し、強化すると覚醒してカードが光る
    {
      const keep = G.state.wlv.drill_starter, mats = Object.assign({}, G.state.mats), tab0 = G.state.tab, left0 = G.layers.left[0];
      G.state.wlv.drill_starter = 9;
      goBase();
      const c = G.upCost("drill_starter"), frag0 = G.state.frag;
      G.state.frag = c[G.FRAG_KEY] || 0;
      tab("drill_starter");
      const h0 = B.els.tabBody._html || "";
      check(Object.keys(c).join() === G.FRAG_KEY && c[G.FRAG_KEY] === G.AWAKE_FRAG[0] && h0.includes("フラグメント") && !buyOff(),
        `覚醒する段 (Lv9 → 10) の強化は、フラグメント ${G.AWAKE_FRAG[0]} だけで払う (覚醒 1〜10: ${G.AWAKE_FRAG.join(" / ")})`);
      const pips = ((h0.match(/<span class="ua-pips">([\s\S]*?)<\/span>/) || [])[1] || "").match(/<i /g) || [];
      check(h0.includes("uc-awk") && pips.length === A && /up-card[^"]*\bwake\b/.test(h0) && h0.includes("攻撃速度") && h0.includes("覚醒<b>0</b>"),
        `強化のカードに覚醒メーター (${pips.length} マス)。次の強化で覚醒するときは「攻撃速度 ${G.awakeText(d, 9)} → ${G.awakeText(d, 10)}」`);
      // 覚醒の追加効果のバッジ (ユーザーの指示: バッジと SVG のアイコンでリッチに): 3 つ・次の段は点線 (nx)・その先は鍵 (lk)・覚醒しきると全部光る (on)
      const badges = h => (h.match(/<i class="t[123] [^"]*"><span class="ua-b">/g) || []).map(m => m.match(/t[123] ([^"]*)/)[1]);
      const keepLv = G.state.wlv.drill_starter; G.state.wlv.drill_starter = 100; tab("drill_starter");
      const hMax = B.els.tabBody._html || "";
      G.state.wlv.drill_starter = 59; tab("drill_starter"); const h69 = B.els.tabBody._html || "";   // 覚醒 6 の手前 (覚醒 5 = 段 1 が 2 回育った・次の強化で段 1 も育つ)
      G.state.wlv.drill_starter = keepLv; tab("drill_starter");
      const b0 = badges(h0), bM = badges(hMax), pill = h => (h.match(/<s class="ua-g[^"]*">\+\d+<\/s>/g) || []).join(" ");
      // 付いたあとの覚醒で育った回数 (ユーザーの指示: 覚醒 1 回ごとに少しずつ): 届いた段に「+N」。次の強化で育つなら金 (up)。最大の段は育たないので出さない
      const pM = pill(hMax), p69 = pill(h69), p0 = pill(h0);
      check(b0.join() === "nx,lk,lk" && bM.join() === "on,on,on" && (h0.match(/class="ua-ic"/g) || []).length === 3 && (h0.match(/class="ua-lk"/g) || []).length === 2
        && d.awk.every(a => h0.includes(a.name) && h0.includes(`<em>${a.desc}</em>`))   // 効果の名前と、わかりやすい小さな解説 (ユーザーの指示)
        && !p0 && pM === '<s class="ua-g">+7</s> <s class="ua-g">+4</s>' && p69 === '<s class="ua-g up">+2</s>',
        `覚醒の追加効果はバッジ (六角形の枠と効果のアイコン・名前と小さな解説「${d.awk[0].desc}」) で並ぶ: 覚醒 0 = ${b0.join(" / ")}・最大 = ${bM.join(" / ")}・育った回数 = 覚醒 5 ${p69.replace(/<[^>]+>/g, "") || "なし"} / 最大 ${pM.replace(/<[^>]+>/g, "") || "なし"}`);
      upgrade("drill_starter");
      const h1 = B.els.tabBody._html || "", fx1 = (G.upFx.last || {}).kind, fxN = G.upFx.n;
      tab("drill_starter");
      const h2 = B.els.tabBody._html || "";
      check(G.weaponLv(d) === 10 && G.weaponAwake(d) === 1 && G.state.frag === 0 && fx1 === "awake" && G.upFx.n === fxN && h1.includes("覚醒<b>1</b>") && !/up-card[^"]*\bwake\b/.test(h2),
        "Lv10 に強化するとフラグメントを使って覚醒 1 になり、覚醒の演出が 1 回だけ出る");
      check(/uc-eff awk got">攻撃速度 <b>/.test(h2) && h2.includes(G.awakeText(d, 10)), `覚醒したら、その効果をカードにいつも出す (攻撃速度 ${G.awakeText(d, 10)})`);
      G.state.wlv.drill_starter = keep; G.state.mats = mats; G.state.frag = frag0; G.layers.left[0] = left0;
      tab(tab0);
    }
    // 覚醒に掘り進みの条件は無い (ユーザーの指示: 地表の制限を完全廃止): 地表を 0% のままでも、フラグメントがあれば覚醒できる
    {
      const keep = G.state.wlv.drill_starter, frag0 = G.state.frag, tab0 = G.state.tab, left0 = G.layers.left[0], lv = 2 * A - 1;
      G.state.wlv.drill_starter = lv;
      goBase();
      G.state.frag = G.upCost("drill_starter")[G.FRAG_KEY];
      G.layers.left[0] = G.layers.total[0];   // 地表を 0% 掘った
      tab("drill_starter");
      const h0 = B.els.tabBody._html || "", open = G.canUpgrade("drill_starter") && !buyOff() && !/mchip dig/.test(h0);
      upgrade("drill_starter");
      check(open && G.weaponAwake(d) === 2 && G.state.frag === 0, "覚醒 2 は地表を 0% のままでもできる (掘り進みの札は出ない)");
      G.layers.left[0] = left0; G.state.wlv.drill_starter = keep; G.state.frag = frag0;
      tab(tab0);
    }
  }
  /* ユーザーの指示で足した武器: 水鉄砲 (メイン) / サンドガン (サブ) / マッシュルームボム (ボム)
     宇宙基地で 1 つの素材 (水・砂・キノコ) で作る → 前のブロックを撃つ・毒の雲を残す → 覚醒 (発射数 / 毒と範囲) */
  {
    const E = G.EQUIPS, wg = E.gun_water, sg = E.gun_sand, mb = E.bomb_mushroom, p = G.player, Sh = G.shots, P = G.spores;
    const W = G.state.wlv, w0 = Object.assign({}, W), eq0 = Object.assign({}, G.state.equip), own0 = Object.assign({}, G.state.owned), mats0 = Object.assign({}, G.state.mats);
    const tab0 = G.state.tab, px0 = p.x, py0 = p.y, ang0 = p.angle;
    goBase();
    for (const k of ["gun_water", "gun_sand", "bomb_mushroom", "ray_ice", "boom_coral", "gun_snow", "bot_worm", "bomb_fruit", "drill_copper", "ray_prism", "bomb_moss", "hammer_bedrock"]){
      const e = E[k], m = Object.keys(e.cost)[0];
      G.state.mats[m] = e.cost[m]; tab(k);
      const listed = (B.els.tabBody._html || "").includes(e.name) && B.els.udBuyText._text === "制作" && !buyOff();
      craft(k);
      const one = e.up.every(c => Object.keys(c).length === 1 && (c[m] > 0 || c[G.FRAG_KEY] > 0));
      check(listed && G.state.owned[k] && G.state.mats[m] === 0 && Object.keys(e.cost).length === 1 && one,
        `${G.SLOTS[e.slot].name}: ${e.name}を作れる (${G.MATS[G.MAT_ID[m]].name} ${e.cost[m]})・強化も${G.MATS[G.MAT_ID[m]].name}だけ (覚醒の段はフラグメント)`);
    }
    // 組み合わせの装備 (ユーザーの指示: 既存の素材を複数組み合わせて新装備): 蒸気ドリルは 5 つの素材で作り、強化は水と砂利 (覚醒の段はフラグメント)
    {
      const k = "drill_steam", e = E[k], ms = Object.keys(e.cost);
      for (const m of ms) G.state.mats[m] = e.cost[m];
      G.state.mats[ms[0]]--; tab(k);
      const short = B.els.udBuyText._text === "制作" && buyOff();   // (1 つでも足りなければ作れない)
      G.state.mats[ms[0]]++; tab(k);
      const listed = (B.els.tabBody._html || "").includes(e.name) && B.els.udBuyText._text === "制作" && !buyOff();
      craft(k);
      const two = e.up.every(c => { const q = Object.keys(c); return q.length === 1 ? c[G.FRAG_KEY] > 0 : q.length === 2 && c.water > 0 && c.gravel > 0; });
      check(short && listed && G.state.owned[k] && ms.length >= 3 && ms.every(m => G.state.mats[m] === 0) && two,
        `組み合わせの装備: ${e.name}を ${ms.length} つの素材 (${ms.map(m => `${G.MATS[G.MAT_ID[m]].name} ${e.cost[m]}`).join("・")}) で作れる (1 つでも足りなければ作れない)・強化は水と砂利 (覚醒の段はフラグメント)`);
    }
    /* 深い層の装備 (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ): 作るのに掘り進みの条件は無い
       (ユーザーの指示: 強化画面の地表の概念を完全廃止)。地表も浅い層も 0% のままで、素材がそろえば作れる・掘り進みの札は出ない */
    {
      const deep = Object.keys(E).filter(k => E[k].delve), L = G.layers, keep = [L.left[0], L.left[1]], bad = [];
      L.left[0] = L.total[0]; L.left[1] = L.total[1];   // 地表も浅い層も 0% 掘った
      for (const k of deep){
        const e = E[k], ms = Object.keys(e.cost);
        for (const m of ms) G.state.mats[m] = e.cost[m] - 1;
        tab(k);
        const short = !G.canCraft(k) && buyOff();   // (素材が足りなければ作れない)
        for (const m of ms) G.state.mats[m] = e.cost[m];
        tab(k);
        const open = G.canCraft(k) && !buyOff() && !/mchip dig/.test(B.els.udMats._html || "") && !(B.els.tabBody._html || "").includes("chip-dig");
        craft(k);
        if (!(short && open && G.state.owned[k] && !("dig" in e))) bad.push(e.name);
      }
      L.left[0] = keep[0]; L.left[1] = keep[1];
      const per = ["nose", "wing", "bot", "bomb"].every(s => deep.filter(k => E[k].slot === s).length === 2);
      check(deep.length === 8 && per && !bad.length,
        `深い層の装備 ${deep.length} つ (機首・両翼・ボット・ボムに 2 つずつ): 地表も浅い層も 0% のままで、素材がそろえば作れる (掘り進みの札は出ない)${bad.length ? ` (だめ: ${bad.join("・")})` : ""}`);
    }
    // 自機に付けて、地面の少し上 (ドリルは届かない高さ) から下を向いて撃つ
    for (const s of G.SLOT_KEYS) G.unequipSlot(s);
    // 地面 (木の葉・幹・雲・蔦ではないブロック) の h 上へ、下を向いて置く。間にある木と雲はどける (葉を抜けると弾が届かなくなるので)。
    // 地面に 3 つほどうまった木の幹の根もとも (幹を撃つと硬くて壊れない)
    const TREE = ["leaves", "wood", "fruit", "cloud", "flower", "vine"].map(k => G.MAT_ID[k]);
    const spot = (x, h) => {
      let y = -6000;
      for (let k = 0; k < 4000; k++, y += 2){
        if (G.locationAt(x, y).depth >= -0.8) break;
        const i = G.w2g(y) * G.D + G.w2g(x);
        if (G.blockAlive(G.w2g(x), G.w2g(y)) && !TREE.includes(G.ORIG[i])) break;
      }
      const gx = G.w2g(x);
      for (let gy = G.w2g(y - 280); gy <= G.w2g(y) + 4; gy++) for (let dx = -2; dx <= 2; dx++){ const i = gy * G.D + gx + dx; if (G.cellAlive(i) && TREE.includes(G.ORIG[i])) G.destroyCell(i); }
      G.dropsClear();
      p.x = x; p.y = y - (h || 50); p.angle = Math.PI / 2;
    };
    const fresh = () => { G.state.hp = G.shipMaxHp(); G.energy.debt = 0; G.energy.work = 0; };
    let tt = 1200000;
    const shoot = sec => { G.guns.nose.hitT = G.guns.wing.hitT = 0; const f0 = Sh.fired, h0 = Sh.hits; for (let f = 0; f < 60 * sec; f++){ tt += 16.7; G.updateGun(1 / 60, tt); } return [Sh.fired - f0, Sh.hits - h0]; };
    G.equipItem("gun_water"); W.gun_water = 5;
    spot(1700, 250); B.step(2); fresh();   // 250 = 10 ブロックあまり上 (射程が長い)
    {
      const b0 = G.broken, hp0 = G.state.hp, [fired, hits] = shoot(2);
      check(G.drillStats() === null && fired >= (wg.hz * 2 - 1) * wg.count && hits >= fired * 0.6 && G.broken > b0 && G.energy.work > 0 && G.state.hp === hp0,
        `水鉄砲: 地面の 250 上 (射程 ${wg.shot.range}) から 1 秒に ${wg.hz} × ${wg.count} 発撃ち、届いた弾でブロックを壊す (2 秒で ${fired} 発・当たった ${hits}・壊した ${G.broken - b0})。当たると「掘っている」に数える`);
      p.x = 1700; p.y = -7500; p.angle = -Math.PI / 2;   // 雲より上の宇宙で、上を向く
      const [none] = shoot(2);
      spot(1760); G.state.hp = 0;
      const [dead] = shoot(2);
      fresh();
      check(none === 0 && dead === 0, "前に何も無いとき・耐久が尽きているときは撃たない");
      // 覚醒の前と後で、まだ撃っていない地面に 1 秒ずつ (掘り進むと届かなくなるので)
      W.gun_water = 9; spot(1820); const [n9] = shoot(1); W.gun_water = 10; spot(1880); const [n10] = shoot(1); W.gun_water = 100; spot(1940); const [n100] = shoot(1);
      check(G.weaponStat(wg, "count", 10) === 4 && n9 > 0 && Math.abs(n10 - 2 * n9) <= 4 && G.weaponStat(wg, "count", 100) === 22 && n100 >= 22 && n100 % 22 === 0 && G.awakeText(wg, 10) === "4発",
        `水鉄砲の覚醒: 発射数 ${wg.count} → ${G.weaponStat(wg, "count", 10)} → … ${G.weaponStat(wg, "count", 100)} 発 (1 秒で ${n9} → ${n10} 発・覚醒 10 で ${n100} 発)・掘る力にも入る (${G.weaponDps(wg, 10)}/秒)`);
    }
    // サンドガン: 両翼の筒から 1 発ずつ (1 組)。水鉄砲の穴 (覚醒 10 の扇は広い) から離れた、宇宙基地の西の手つかずの地面で
    //   (-1200 は耐久の点検が 最大の段のドリル・ブレード・ボムで掘る。覚醒の追加効果が育つと穴が広く深くなり、-1240 の地面が無くなることがある。
    //    なので -1240 から西へ、地面から 34 段の深さまで ほかの点検が掘っていない所を探す)
    G.unequipSlot("nose"); G.equipItem("gun_sand"); W.gun_sand = 8;
    B.step(2);
    const intact = x => {
      const gx = G.w2g(x); let y = -6000;
      while (G.locationAt(x, y).depth < -3) y += G.BS;
      for (let gy = G.w2g(y), d = 0; d < 34; d++) for (let dx = -3; dx <= 3; dx++){ const i = (gy + d) * G.D + gx + dx; if (G.GEN[i] && !TREE.includes(G.GEN[i]) && !G.cellAlive(i)) return false; }
      return true;
    };
    let sandX = -1240; while (sandX > -1900 && !intact(sandX)) sandX -= 48;
    {
      /* 地面へ降りながら 2.4 秒 (降りる速さ 240/秒 ≒ ふつうの速さ)。止まったままだと、はじけた穴がすぐ射程より深くなって撃たなくなる
         (銃口の前 射程 以内にブロックがあるときだけ撃つ = game/gun.js の gunAim)。なので「1 秒に hz 組まで・その半分以上は撃つ」を見る */
      spot(sandX); fresh();
      const b0 = G.broken, f0 = Sh.fired, h0 = Sh.hits, sets = Math.floor(sg.hz * 2.4);
      G.guns.nose.hitT = G.guns.wing.hitT = 0;
      for (let f = 0; f < 144; f++){ tt += 16.7; G.updateGun(1 / 60, tt); p.y += 4; }
      const fired = Sh.fired - f0, hits = Sh.hits - h0;
      check(fired >= sg.hz && fired <= sets * 2 && fired % 2 === 0 && hits >= fired / 3 && G.broken > b0,
        `サンドガン: 両翼から 1 組ずつ・1 秒に ${sg.hz} 組まで (2.4 秒で ${sets} 組まで) 撃ち、前のブロックを壊す (降りながら ${fired / 2} 組・${fired} 発・当たった ${hits}・壊した ${G.broken - b0})`);
      // 覚醒の前と後は、それぞれまだ撃っていない地面で短く (サンドガンの穴は広いので、となりではなく離れた所で)
      W.gun_sand = 9; spot(-2680); const [n9] = shoot(0.5); W.gun_sand = 10; spot(-2200); const [n10] = shoot(0.5);
      check(G.weaponShots(sg, 10) === 4 && n9 > 0 && Math.abs(n10 - 2 * n9) <= 4, `サンドガンの覚醒: 1 つの筒から撃つ数 1 → ${G.weaponStat(sg, "count", 10)} (0.5 秒で ${n9} → ${n10} 発)`);
      // 同じ段なら、両翼で当て続けたリーフブレードより強い (ユーザーの指示)
      let weak = 0;
      for (let lv = 1; lv <= 100; lv++) if (G.weaponDps(sg, lv) <= G.weaponDps(E.blade_leaf, lv) * 2) weak = weak || lv;
      check(!weak, weak ? `サンドガンが Lv${weak} でリーフブレードより弱い` : `サンドガンはどの段でもリーフブレードより強い (毎秒の威力 Lv1 ${G.weaponDps(sg, 1)} 対 ${G.weaponDps(E.blade_leaf, 1) * 2} … Lv100 ${G.weaponDps(sg, 100).toLocaleString()} 対 ${(G.weaponDps(E.blade_leaf, 100) * 2).toLocaleString()})`);
    }
    // マッシュルームボム: 爆発のあと毒の雲が残り、1 秒に poisonHz 回、まわりのブロックに毒を当てる
    G.unequipSlot("wing"); G.equipItem("bomb_mushroom"); W.bomb_mushroom = 6;
    spot(2260, 30); B.step(2); fresh(); G.shotsClear(); G.bombsClear();
    {
      const b0 = G.broken, n0 = G.bomb.total, t0 = P.ticks, h0 = P.hits;
      let most = 0, poisonPop = 0;
      const pk = Object.keys(G.EQUIP_KINDS).indexOf("poison");
      for (let f = 0; f < 60 * 6; f++){
        tt += 16.7; const before = G.dmgPop.total, h = G.dmgPop.head;
        G.updateBomb(1 / 60, tt); most = Math.max(most, P.n);
        for (let q = 0; q < G.dmgPop.total - before; q++){ const a = (h + q) & (G.dmgPop.x.length - 1); if (G.dmgPop.key[a] % 32 === pk) poisonPop++; }
      }
      const booms = G.bomb.total - n0, ticks = P.ticks - t0, hits = P.hits - h0;
      check(booms >= 4 && most > 0 && most <= G.SPORE_MAX && ticks >= booms * mb.poisonHz && hits > 0 && poisonPop > 0 && G.broken > b0,
        `マッシュルームボム: 爆発のあと毒の雲が ${mb.poisonSec} 秒残り、1 秒に ${mb.poisonHz} 回 毒を当てる (6 秒で 爆発 ${booms}・毒 ${ticks} 回・当たった ${hits}・毒の数字 ${poisonPop}・壊した ${G.broken - b0})`);
      const keepT = tt;
      G.state.hp = 0; G.bombsClear();
      for (let f = 0; f < 60 * 2; f++){ tt += 16.7; G.updateBomb(1 / 60, tt); }
      fresh();
      check(G.bomb.n === 0 && P.n === 0, "耐久が尽きていたらマッシュルームボムもまかない");
      tt = keepT + 3000;
      const r10 = G.weaponStat(mb, "radius", 10), r100 = G.weaponStat(mb, "radius", 100);
      W.bomb_mushroom = 20; G.bombsClear(); G.bomb.cd = 0; G.updateBomb(1 / 60, tt);
      let thrown = 0; for (let i = 0; i < G.BOMB_MAX; i++) if (G.bomb.st[i]) thrown = G.bomb.rad[i];
      check(G.weaponStat(mb, "poison", 9) === mb.poison && G.weaponStat(mb, "poison", 10) === mb.poison + mb.awake.per && r10 > mb.radius && Math.abs(thrown - G.weaponStat(mb, "radius", 20)) < 1e-6
        && G.poisonDmg(mb, 100) === Math.floor(G.weaponDmg(mb, 100) * G.weaponStat(mb, "poison", 100) / 100) && G.poisonDmg(mb, 1) === 1 && G.awakeText(mb, 10) === `${mb.poison + mb.awake.per}%・${Math.round(r10 / mb.radius * 100)}%`,
        `マッシュルームボムの覚醒: 毒 ${G.awakeText(mb, 1)} → ${G.awakeText(mb, 10)} → … ${G.awakeText(mb, 100)} (毒・範囲。範囲は爆発にも: 半径 ${mb.radius} → ${r100.toFixed(1)}・毒の威力 Lv1 ${G.poisonDmg(mb, 1)} → Lv100 ${G.poisonDmg(mb, 100)})`);
      G.bombsClear();
    }
    /* ---------- 使い道の無かった地表の素材の武器 (氷・珊瑚・雪・腐葉土・果実) と、耐圧コート (泥) (ユーザーの指示) ---------- */
    G.unequipSlot("bomb"); G.shotsClear(); G.bombsClear();
    {
      // 強さは素材の硬さ (HP) の順: どの段でも 果実 < 雪 < 腐葉土 < 珊瑚 < 氷
      const order = ["bomb_fruit", "gun_snow", "bot_worm", "boom_coral", "ray_ice"], mat = k => G.MATS[G.MAT_ID[Object.keys(E[k].cost)[0]]];
      let bad = "";
      for (let lv = 1; lv <= 100 && !bad; lv++) for (let q = 1; q < order.length; q++) if (natPower(G, E[order[q]], lv) <= natPower(G, E[order[q - 1]], lv)){ bad = `Lv${lv} ${E[order[q]].name}`; break; }
      check(!bad && order.every((k, q) => !q || mat(k).hp >= mat(order[q - 1]).hp), bad ? `強さの順がくずれる: ${bad}`
        : `強さは素材の硬さの順 (どの段でも): ${order.map(k => `${mat(k).name} (HP ${mat(k).hp}) ${E[k].name} ${[1, 50, 100].map(lv => Math.round(natPower(G, E[k], lv)).toLocaleString()).join("/")}`).join(" < ")}`);
      const F = G.frost, R = G.rang, Sn = G.snowB, ri = E.ray_ice, bc = E.boom_coral, gs = E.gun_snow, wm = E.bot_worm, bf = E.bomb_fruit;
      // フロストレイ: 貫いて凍らせる・凍ったブロックにはどの武器も 1.5 倍・時間がたつと溶ける
      G.equipItem("ray_ice"); W.ray_ice = 2; spot(1500, 90); B.step(1); fresh(); G.frostClear();
      {
        const b0 = G.broken, h0 = F.hits, t0 = F.total;
        G.guns.nose.hitT = 1; tt += 300; G.updateGun(1 / 60, tt);
        const first = F.hits - h0, froze = F.n;
        let i = -1; for (let k = 0; k < G.NCELL && i < 0; k++) if (G.FROZEN[k] && G.cellAlive(k)) i = k;
        const f = i >= 0 ? G.cellDmg(40, i) : 0, keep = i >= 0 ? G.FROZEN[i] : 0;
        if (i >= 0) G.FROZEN[i] = 0;
        const plain = i >= 0 ? G.cellDmg(40, i) : 0;
        if (i >= 0) G.FROZEN[i] = keep;
        for (let q = 0; q < 60 * 2; q++){ tt += 16.7; G.updateGun(1 / 60, tt); }
        check(first >= 2 && froze > 0 && f === plain + (plain >> 1) && F.total > t0 && G.broken > b0 && G.energy.work > 0,
          `フロストレイ: 1 回で手前から ${first} 個 (最大 ${G.weaponStat(ri, "pierce")} × ${Math.max(1, Math.round(first / G.weaponStat(ri, "pierce")))}) を貫いて凍らせ、凍ったブロックにはどの武器も 1.5 倍 (${plain} → ${f})`);
        for (let q = 0; q < 60 * 6; q++) G.updateFrost(1 / 60);
        check(F.n === 0 && G.FROZEN.every(v => v === 0), `${ri.freezeSec} 秒で溶ける`);
        p.x = 1500; p.y = -7500; p.angle = -Math.PI / 2; const h1 = F.hits; G.guns.nose.hitT = 1;
        for (let q = 0; q < 60; q++){ tt += 16.7; G.updateGun(1 / 60, tt); }
        check(F.hits === h1 && G.weaponStat(ri, "pierce", 100) === ri.pierce + 10 && G.awakeText(ri, 10) === `${ri.pierce + 1}個`, `前に何も無ければ撃たない・覚醒で貫通 ${ri.pierce} → ${G.weaponStat(ri, "pierce", 100)} 個`);
      }
      // コーラルブーメラン: 飛んで戻る・突き抜けて当たる・帰りは 2 倍
      G.unequipSlot("nose"); G.equipItem("boom_coral"); W.boom_coral = 8; spot(1560, 60); B.step(1); fresh(); G.throwsClear();
      {
        const b0 = G.broken, h0 = R.hits, c0 = R.caught, n0 = R.thrown;
        let most = 0;
        for (let q = 0; q < 60 * 5; q++){ tt += 16.7; G.updateGun(1 / 60, tt); most = Math.max(most, R.n); }
        p.y = -7500; for (let q = 0; q < 60 * 8; q++){ tt += 16.7; G.updateGun(1 / 60, tt); }
        check(R.thrown - n0 >= 4 && (R.thrown - n0) % 2 === 0 && R.hits > h0 && G.broken > b0 && R.caught > c0 && R.n === 0 && most <= G.RANG_MAX && bc.backMul === 2,
          `コーラルブーメラン: 5 秒で ${R.thrown - n0} 個投げ、突き抜けて ${R.hits - h0} 回当たり (帰りは ${bc.backMul} 倍)、船へ戻る (受け取った ${R.caught - c0}・壊した ${G.broken - b0})`);
        check(G.gunRange(bc) === G.weaponStat(bc, "reach") && G.awakeText(bc, 10) === "114%・110%", `ブーメランの覚醒: 大きさ・射程 ${G.awakeText(bc, 1)} → ${G.awakeText(bc, 10)} → … ${G.awakeText(bc, 100)}`);
      }
      // スノーボール: 転がりながら大きくなり、最後に砕ける
      G.unequipSlot("wing"); G.equipItem("gun_snow"); W.gun_snow = 8; spot(1620, 60); B.step(1); fresh(); G.throwsClear(); Sn.big = 0;
      {
        const b0 = G.broken, h0 = Sn.hits, u0 = Sn.bursts, n0 = Sn.thrown, x0 = p.x;
        let far = 0;
        for (let q = 0; q < 60 * 5; q++){ tt += 16.7; G.updateGun(1 / 60, tt); for (let k = 0; k < G.SNOWB_MAX; k++) if (Sn.st[k]) far = Math.max(far, Math.hypot(Sn.x[k] - p.x, Sn.y[k] - p.y)); }
        p.y = -7500; for (let q = 0; q < 60 * 6; q++){ tt += 16.7; G.updateGun(1 / 60, tt); }
        check(Sn.thrown - n0 >= 8 && Sn.hits > h0 && Sn.bursts - u0 === Sn.thrown - n0 && Sn.n === 0 && Sn.big > gs.startR * 1.5 && Sn.big <= G.weaponStat(gs, "radius") + 1e-6 && G.broken > b0,
          `スノーボール: 5 秒で ${Sn.thrown - n0} 個転がし (いちばん遠く ${far.toFixed(0)})、${Sn.hits - h0} 回当たって 半径 ${gs.startR} → ${Sn.big.toFixed(1)} に育ち、全部砕ける (壊した ${G.broken - b0})`);
        check(G.awakeText(gs, 10) === "112%・2.65秒", `スノーボールの覚醒: 大きさ・時間 ${G.awakeText(gs, 1)} → ${G.awakeText(gs, 10)} → … ${G.awakeText(gs, 100)}`);
      }
      // ワームボット: もぐってかじる・耐久を使わない・節が増える・離れすぎない
      G.unequipSlot("wing"); G.equipItem("bot_worm", "bot"); W.bot_worm = 8; spot(1680, 50); B.step(1); fresh();
      {
        const b0 = G.broken, hp0 = G.state.hp, wb = G.bots[0], q0 = wb.bites;
        let far = 0, inside = 0, gap = 0;
        G.energy.work = 0;
        for (let q = 0; q < 60 * 6; q++){
          tt += 16.7; G.updateBot(1 / 60, tt);
          far = Math.max(far, Math.hypot(wb.x - p.x, wb.y - p.y)); if (G.blockAlive(G.w2g(wb.x), G.w2g(wb.y))) inside++;
          for (let k = 1; k <= wb.wn; k++) gap = Math.max(gap, Math.hypot(wb.wx[k] - wb.wx[k - 1], wb.wy[k] - wb.wy[k - 1]));
        }
        check(G.broken > b0 && wb.bites > q0 && inside > 20 && G.state.hp === hp0 && G.energy.work === 0 && far < wm.range * 2 && gap < 9,
          `ワームボット: ブロックにもぐって (${inside} フレーム) 体じゅうでかじる (6 秒で ${wb.bites - q0} 回・壊した ${G.broken - b0})。耐久は使わない・離れすぎない (最大 ${far.toFixed(0)})・体はつながっている`);
        W.bot_worm = 100; tt += 16.7; G.updateBot(1 / 60, tt);
        check(wb.wn === G.weaponStat(wm, "segs") && wb.wn === wm.segs + 10 && wb.wn < G.WORM_MAX, `ワームボットの覚醒: 体の節 ${wm.segs} → ${wb.wn}`);
        G.state.hp = 0; const q1 = wb.bites; for (let q = 0; q < 60; q++){ tt += 16.7; G.updateBot(1 / 60, tt); }
        check(wb.bites === q1, "耐久が尽きていたらかじらない"); fresh();
        // 付け替えても、もとのボットとして動く
        G.state.owned.bot_cloud = true; G.equipItem("bot_cloud", "bot"); tt += 16.7; G.updateBot(1 / 60, tt); check(!wb.worm && wb.active, "ほかのボットに付け替えられる"); G.unequipSlot("bot"); tt += 16.7; G.updateBot(1 / 60, tt);
      }
      // フルーツボム: 種が飛び散り、種もはじける
      G.equipItem("bomb_fruit"); W.bomb_fruit = 8; spot(1740, 40); B.step(1); fresh(); G.bombsClear(); G.bomb.cd = 0;
      {
        const b0 = G.broken, t0 = G.bomb.total, s0 = G.bomb.seeds;
        let most = 0;
        for (let q = 0; q < 60 * 6; q++){ tt += 16.7; G.updateBomb(1 / 60, tt); most = Math.max(most, G.bomb.n); }
        const seeds = G.bomb.seeds - s0, booms = G.bomb.total - t0;
        check(seeds >= bf.seeds * 4 && seeds % bf.seeds === 0 && booms > seeds * 0.6 && G.broken > b0 && most <= G.BOMB_MAX,
          `フルーツボム: はじけるごとに種が ${bf.seeds} 個飛び散り (6 秒で 種 ${seeds}・はじけた数 ${booms})、種もはじける (壊した ${G.broken - b0})`);
        G.bombsClear(); G.bomb.cd = 0; W.bomb_fruit = 100; spot(1860, 40); fresh();
        const s1 = G.bomb.seeds; for (let q = 0; q < 60 * 4 && G.bomb.seeds === s1; q++){ tt += 16.7; G.updateBomb(1 / 60, tt); }
        check(G.bomb.seeds - s1 === bf.seeds + 10 && G.awakeText(bf, 100) === `${bf.seeds + 10}個`, `フルーツボムの覚醒: 種 ${bf.seeds} → ${G.bomb.seeds - s1} 個`);
      }
      // どの Lv100 も大水晶の装甲に届かない
      check(order.every(k => E[k].dmg[99] * Math.max(E[k].burstMul || 1, E[k].backMul || 1) < G.CRYSTAL_AR), `足した武器の Lv100 も大水晶の装甲 ${G.CRYSTAL_AR} に届かない`);
      check(hpNotInt() === 0, "足した武器のあとも、ブロックの HP は整数のまま");
      // 耐圧コート: 泥で強化・深い所の減りがやわらぐ・地表はそのまま・サブ機の表も
      G.unequipSlot("bomb"); G.bombsClear(); G.throwsClear(); G.frostClear();
      goBase();
      const c1 = G.COAT[1].cost.mud, deep = G.energyMulR(10), top = G.energyMulR(G.SEA + 5), j = G.GC * G.D + G.GC + 20, nm = G.NAV_MUL[j];
      G.state.mats.mud = c1; tab("coat");
      const eff = (B.els.tabBody._html || "").includes("耐圧コート");
      upgrade("coat");
      const d2 = G.energyMulR(10);
      check(eff && G.coatLv() === 2 && G.state.mats.mud === 0 && d2 < deep && G.energyMulR(G.SEA + 5) === top && G.NAV_MUL[j] < nm && G.coatStage() === 1,
        `耐圧コート: 泥 ${c1} で強化すると、深い所の減りがやわらぐ (中心のそば ×${deep.toFixed(1)} → ×${d2.toFixed(1)}。地表はそのまま・サブ機の道さがしにも)`);
      G.state.coatLv = G.COAT.length; G.coatApply();
      check(Math.abs(G.energyMulR(0) - (1 + G.SEA / 16 * 0.7)) < 0.01 && G.coatPct() === 30 && G.coatStage() === 3, `いちばん上の段でも中心は ×${G.energyMulR(0).toFixed(1)} (深いほど早く減るのは同じ)`);
      G.state.coatLv = 1; G.coatApply(); G.navMulBuild();
    }
    // もとに戻す (新しい武器は持っていないことにする。重さの計測で全部持つ)
    G.shotsClear(); G.bombsClear();
    for (const k in W) if (!(k in w0)) delete W[k];
    Object.assign(W, w0);
    for (const k in G.state.owned) if (!(k in own0)) delete G.state.owned[k];
    Object.assign(G.state.equip, eq0); G.state.mats = mats0; fresh();
    p.x = px0; p.y = py0; p.angle = ang0; B.step(2); tab(tab0);
  }
  check(hpNotInt() === 0, "ブレードとボットとボムと飛び道具・毒のあとも、ブロックの HP は整数のまま");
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
  { const B4 = boot(); B4.step(1); const s4 = B4.G.state; check(s4.owned.blade_leaf && s4.owned.bot_cloud && s4.equip.wing === "blade_leaf" && s4.equip.bot === "bot_cloud" && s4.owned.bomb_soil && s4.equip.bomb === "bomb_soil" && s4.tab === "bomb_soil" && s4.wlv.blade_leaf === 2 && s4.hullLv === 2 && s4.cargoLv === 2 && s4.fac.dock === 2 && B4.G.cargo.n === G.cargo.n,
    "作った装備・強化の段・船体・積載量・基地の施設・積み荷・選んでいるタイルは、保存して読み込んでも残る"); }

  /* ----- フラグメント (大水晶を削ると出る通貨)。削り放題にならないよう「共鳴」を通す (data/station.js の FRAG_*) ----- */
  {
    const p = G.player, S = G.state, e = G.EQUIPS.drill_starter, Y = G.fragYield();   // (1 回に出る数。いまの掘り進み = 地表)
    const keepEq = Object.assign({}, S.equip);
    for (const q of G.SLOT_KEYS) G.unequipSlot(q);   // ドリルだけで数える (入港中はボット・ボムも大水晶を削って共鳴を使う: 下の「ボットとボムも大水晶を削る」)
    G.equipItem("drill_starter"); G.bombsClear(); G.dropsClear();
    goBase();
    S.frag = 0; S.fragCharge = 0; S.hp = G.shipMaxHp();
    const hit2 = () => { p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y + 60; p.angle = -Math.PI / 2; key("w", true); B.step(60 * 2); key("w", false); };
    const c0 = G.crystal.total, dn0 = G.crystal.denied, hp1 = S.crystalHp; hit2();
    check(G.crystal.total === c0 && G.crystal.denied - dn0 > 5 && S.crystalHp === hp1 && S.frag === 0,
      `共鳴が無ければ、大水晶は削れず (${G.crystal.denied - dn0} 回当てて HP そのまま)、フラグメントも出ない`);
    S.cargo = { soil: 30, grass: 12 }; G.cargoRecount();
    leaveBase(); goBase();
    const ch = S.fragCharge;
    check(ch === 42 * G.FRAG_PER_MAT, `積み荷を持ち帰ると、持ち帰った 1 個につき共鳴が ${G.FRAG_PER_MAT} 溜まる (42 個 → 共鳴 ${ch})`);
    const want = Math.floor(ch / G.FRAG_COST), n0 = G.crystal.fragN, t0 = G.crystal.total;
    G.dropsClear();
    for (let q = 0; q < 12 && G.crystal.fragN - n0 < want; q++) hit2();
    hit2();
    const frags = () => { let n = 0; for (let i = 0; i < G.DROP_MAX; i++) if (G.drops.st[i] && G.drops.m[i] === G.DROP_FRAG) n += G.drops.cnt[i]; return n; };
    check(G.crystal.fragN - n0 === want && G.crystal.total - t0 === want && S.fragCharge === ch - want * G.FRAG_COST,
      `当てた 1 回ごとに共鳴を ${G.FRAG_COST} 使って削れ、フラグメントが 1 つ出る: 共鳴 ${ch} → ${want} 回だけ削れる (残りの共鳴 ${S.fragCharge})。尽きたら削れない`);
    // 出たフラグメントは、はじけ出たあと、自機が宇宙基地の中にいれば どこにあっても自動で吸い込まれる (ユーザーの指示)。持ち物 (state.frag) に入り、積み荷には入らない
    B.step(60 * 2);
    const got1 = S.frag, lying1 = frags(), cargo0 = G.cargo.n;
    p.x = G.BASE_X + G.BASE_HALF_W - 70; p.y = G.BASE_Y + 60; B.step(2);   // 大水晶から遠い基地の隅
    S.fragCharge = 5 * G.FRAG_COST; const fr0 = S.frag;
    G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 1, B.now(), {}, e);
    B.step(6);
    const burst = frags(), fr1 = S.frag;
    let inBase = true, far = 0;
    for (let i = 0; i < G.DROP_MAX; i++) if (G.drops.st[i] && G.drops.m[i] === G.DROP_FRAG){ if (!G.insideBase(G.drops.x[i], G.drops.y[i])) inBase = false; far = Math.max(far, Math.hypot(G.drops.x[i] - p.x, G.drops.y[i] - p.y)); }
    B.step(60 * 2);
    // 自機が基地の外にいる間は、基地の中に浮かんで待つ (戻ると吸い込む)
    S.fragCharge = 5 * G.FRAG_COST; p.x = G.BASE_X; p.y = G.BASE_Y + G.BASE_BOT + 400; B.step(2);
    G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 1, B.now(), {}, e); B.step(60 * 2);
    const wait = frags(), fr2 = S.frag;
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(60 * 2);
    check(got1 === want * Y && lying1 === 0 && burst === Y && fr1 === fr0 && inBase && far > G.DROP_MAG_R * 2 && fr2 === fr0 + Y && wait === Y
      && frags() === 0 && S.frag === fr0 + 2 * Y && G.cargo.n === cargo0 && Number.isInteger(S.frag),
      `フラグメント (削った ${want} 回 × ${Y} = ${got1}) は、はじけ出たあと 自機へ自動で吸い込まれる (基地の隅 ${far.toFixed(0)} 離れていても)・自機が基地の外にいる間は基地の中で待つ・積み荷は ${cargo0} のまま`);
    // 威力によらず 1 回で同じ数 (強い武器で一気に増えない)
    //   装甲を越える威力 (自機のレベル・宝石の上乗せで上がった分) でも、大水晶は 1 ずつ (砕くのは星核砲: game/crystal.js の crystalHit)
    S.fragCharge = 30; const f0 = G.crystal.fragN, h0 = S.crystalHp;
    G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 100000, 600000, {}, e);
    check(G.crystal.fragN === f0 + 1 && S.fragCharge === 30 - G.FRAG_COST && h0 - S.crystalHp === 1,
      `威力によらず、1 回当てて出るのは ${Y} つ (共鳴 ${G.FRAG_COST})・装甲を越える威力でも大水晶は 1 ずつ減る (${h0 - S.crystalHp})`);
    // 落ちているフラグメントは保存して読み込んでも残る
    G.saveState(); G.dropsLoad();
    check(frags() === Y, "落ちているフラグメントは保存して読み込んでも残る");
    // 1 回に出る数は、掘り進んだ地層しだい (ユーザーの声「序盤のフラグメントが余りすぎ」: 地表は少なく、硬い地中ほど多く)
    { const left0 = G.layers.left.slice(), got = [];
      for (let k = 0; k < G.LAYERS.length; k++){
        for (let q = 0; q < G.LAYERS.length; q++) G.layers.left[q] = q < k ? Math.floor(G.layers.total[q] * (1 - G.DIG_NEXT)) : G.layers.total[q];
        const at = G.digLayer(); G.dropsClear(); S.fragCharge = G.FRAG_COST;
        G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 1, 700000 + k * 5000, {}, e);
        got.push(at === k ? frags() : -1);
      }
      G.layers.left[0] = Math.floor(G.layers.total[0] * (1 - G.DIG_NEXT)) + 1;   // あと少しで次の地層
      const before = G.digLayer();
      G.layers.left.set(left0); G.dropsClear();
      check(got.every((n, k) => n === G.FRAG_YIELDS[k]) && got.every((n, k) => !k || n >= got[k - 1]) && got[0] < got[got.length - 1] && before === 0 && Y === G.fragYield(),
        `大水晶から 1 回に出るフラグメントは、掘り進んだ地層 (上の地層を ${G.DIG_NEXT * 100}% 掘ると次) で増える: ${G.LAYERS.map((L, k) => `${L.name} ${got[k]}`).join(" → ")}`); }
    // 一片が割れる (シャリン) と、共鳴を使ってフラグメントがまとめてはじけ出る。フラグメント 1 つに共鳴 FRAG_COST は同じ
    { const burst = (ch, t0) => { S.fragCharge = ch * G.FRAG_COST; const n0 = G.crystal.fragN, b0 = G.crystal.burstN, c0 = G.crystal.chips;
        for (let k = 0; k < G.CRYSTAL_CHIP_N; k++) G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, 1, 1, t0 + k * 100, {}, e);
        return { n: G.crystal.fragN - n0, b: G.crystal.burstN - b0, chip: G.crystal.chips - c0, left: S.fragCharge, flow: G.crystal.flow }; };
      const A0 = G.CRYSTAL_BURST * 2, A = burst(A0, 700000), Z = burst(G.CRYSTAL_CHIP_N + 3, 800000);
      check(A.chip === 1 && A.b === G.CRYSTAL_BURST && A.n === G.CRYSTAL_CHIP_N + G.CRYSTAL_BURST && A.left === (A0 - A.n) * G.FRAG_COST
        && Z.b === 3 && Z.left === 0 && Z.flow === 0,
        `一片が割れると、フラグメントが ${A.b} 個まとめてはじけ出る (${G.CRYSTAL_CHIP_N} 回で ${A.n} 個・共鳴は出た数だけ減る)。共鳴が足りなければあるだけ出て、削りきりの締め`);
      G.dropsClear(); }
    G.fragChargeAdd(1e9);
    check(S.fragCharge === G.FRAG_CHARGE_MAX, `共鳴は ${G.FRAG_CHARGE_MAX} まで (溜め込んで一気に、ができない)`);
    S.fragCharge = 0; S.crystalHp = G.CRYSTAL_HP; G.dropsClear();
    for (const q of G.SLOT_KEYS) S.equip[q] = keepEq[q];
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(2); G.saveState();
  }
  /* ----- ボットとボムも大水晶を削る (ユーザーの指示)。自機が宇宙基地に入港していて、共鳴がある間だけ (共鳴を勝手に使い切らないよう、出撃中は削らない) ----- */
  {
    const p = G.player, S = G.state, keepEq = Object.assign({}, S.equip), keepOwn = Object.assign({}, S.owned), keepWlv = Object.assign({}, S.wlv);
    const only = k => { for (const q of G.SLOT_KEYS) G.unequipSlot(q); S.owned[k] = true; G.equipItem(k); };
    const run = (k, ch, sec) => {   // k だけ付けて、共鳴 ch で sec 秒。削った回数・使った共鳴・壊したブロック
      only(k); G.bombsClear(); G.dropsClear(); S.fragCharge = ch; S.crystalHp = G.CRYSTAL_HP;
      const t0 = G.crystal.total, n0 = G.crystal.fragN, b0 = G.broken, bm0 = G.bomb.total;
      for (let f = 0; f < 60 * sec; f++) B.step(1);
      return { hit: G.crystal.total - t0, frag: G.crystal.fragN - n0, used: ch - S.fragCharge, broke: G.broken - b0, boom: G.bomb.total - bm0 };
    };
    p.x = G.BASE_X; p.y = G.BASE_Y; p.angle = -Math.PI / 2; B.step(15);
    const R = {}, N = {};
    // (共鳴は 6 秒のあいだ尽きない量: 一片が割れるたび CRYSTAL_BURST まとめて使う。尽きると入港中でもボットはまわりのブロックへ向かう)
    for (const k of ["bot_cloud", "bot_worm", "bot_rex", "bomb_soil", "bomb_mushroom"]){ R[k] = run(k, 300 * G.FRAG_PER_MAT, 6); N[k] = run(k, 0, 2); }
    const ok = k => R[k].hit > 0 && R[k].used === R[k].frag * G.FRAG_COST && R[k].broke === 0 && N[k].hit === 0 && N[k].used === 0;
    const why = ks => ks.filter(k => !ok(k)).map(k => ` [${k}: 削った ${R[k].hit}・使った共鳴 ${R[k].used}・出た ${R[k].frag}・壊した ${R[k].broke}・共鳴なしで削った ${N[k].hit} (使った ${N[k].used})]`).join("");
    check(["bot_cloud", "bot_worm", "bot_rex"].every(ok),
      `入港中はボットも大水晶を削る (6 秒で クラウドボット ${R.bot_cloud.hit}・ワームボット ${R.bot_worm.hit}・ティラノ ${R.bot_rex.hit} 回。フラグメント 1 つに共鳴 ${G.FRAG_COST}・共鳴が無ければ削らない・基地のまわりのブロックは壊さない)` + why(["bot_cloud", "bot_worm", "bot_rex"]));
    check(["bomb_soil", "bomb_mushroom"].every(ok) && R.bomb_soil.boom > 0 && N.bomb_soil.boom === 0,
      `入港中はボムを大水晶へ投げて削る (6 秒で 土爆弾 ${R.bomb_soil.hit} 回・マッシュルームボム ${R.bomb_mushroom.hit} 回。共鳴が無ければ投げない)`);
    // 出撃中 (宇宙基地の外) は、共鳴があっても大水晶を狙わない
    only("bot_cloud"); S.fragCharge = 300; p.x = G.BASE_X + G.BASE_HALF_W + 300; p.y = G.BASE_Y; B.step(15);
    const t1 = G.crystal.total; for (let f = 0; f < 60 * 3; f++) B.step(1);
    check(G.crystal.total === t1 && S.fragCharge === 300 && !G.shipAtCrystal(G.SHIPS[0]), "出撃中は、共鳴があってもボットは大水晶を削らない (共鳴は帰ってから)");
    S.fragCharge = 0; S.crystalHp = G.CRYSTAL_HP; G.bombsClear(); G.dropsClear();
    for (const q of G.SLOT_KEYS) S.equip[q] = keepEq[q];
    S.owned = keepOwn; S.wlv = keepWlv;
    p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); G.saveState();
  }

  /* ----- ユーザーの指示で足したもの: ブースター (石炭) / 増設基地 (石と鉄で 西・東・南) / 化石の図鑑と化石ボット -----
     化石ボットはブロックを壊し、輸送便は倉庫を増やすので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;   // (この中で鍵を押すと BGM がもう 1 つ Web Audio に通る: 「8. 音」の数を変えない)
    const B = boot(), G = B.G;
    softPlanet(G);
    B.fire("startBtn", "click", {}); B.step(2);
    const p = G.player, S = G.state, W = S.wlv;
    const key = (k, down) => B.fire("window", down ? "keydown" : "keyup", { key: k, code: k === " " ? "Space" : "Key" + k.toUpperCase(), target: {}, preventDefault(){} });
    const goBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); };
    const leaveBase = () => { p.x = G.BASE_X + G.BASE_HALF_W + 300; p.y = G.BASE_Y; B.step(15); };
    const sumMats = () => Object.values(S.mats).reduce((a, b) => a + b, 0);
    const cumXp = () => { let t = S.xp; for (let l = 1; l < S.lv; l++) t += G.xpNeed(l); return t; };
    const cellXY = i => [G.g2w(i % G.D) + G.BS / 2, G.g2w((i / G.D) | 0) + G.BS / 2];
    S.cargo = {}; S.cargoXp = 0; G.cargoRecount(); G.dropsClear();

    // 1) ブースター: はじめは遅く、石炭で強化するほど速い (ユーザーの指示)。同じ距離なら倍率によらず耐久は同じ
    {
      const BM = G.BOOST_MULS, per = BM.map((m, i) => G.boostEnergy(i + 1) / m);
      check(BM[0] <= 2.5 && BM[BM.length - 1] >= 12 && BM.every((m, i) => !i || m > BM[i - 1]) && G.BOOST.slice(1).every(b => Object.keys(b.cost).join() === "coal")
        && per.every(v => Math.abs(v - per[0]) < 1e-9) && S.boostLv === 1,
        `ブースター: 高速移動ははじめ ×${BM[0]} (遅い)、石炭で強化すると ×${BM[BM.length - 1]} まで (${BM.length} 段)。耐久は倍率に比例 (同じ距離なら同じだけ使う)`);
      // 宇宙で右へ 0.25 秒進んだ距離
      const fly = (lv, boost) => {
        S.boostLv = lv; S.hp = G.shipMaxHp(); p.x = G.BASE_X + 2500; p.y = G.BASE_Y - 2500; B.step(1);
        const x0 = p.x;
        key("d", true); if (boost) key(" ", true); B.step(15); key("d", false); key(" ", false); B.step(1);
        return p.x - x0;
      };
      const d0 = fly(1, false), d1 = fly(1, true), d20 = fly(BM.length, true);
      check(Math.abs(d1 / d0 - BM[0]) < 0.15 && Math.abs(d20 / d0 - BM[BM.length - 1]) < 0.4,
        `高速移動の速さ: ふつうの ${(d1 / d0).toFixed(1)} 倍 (Lv1) → ${(d20 / d0).toFixed(1)} 倍 (Lv${BM.length})`);
      S.boostLv = 1; S.mats.coal = 1000;
      leaveBase(); const out = G.boostUpgrade();
      goBase(); const c0 = S.mats.coal, ok = G.boostUpgrade();
      check(!out && ok && S.boostLv === 2 && S.mats.coal === c0 - G.BOOST[1].cost.coal,
        `ブースターの強化は宇宙基地でだけ (石炭 ${G.BOOST[1].cost.coal} で Lv2 = ×${BM[1]})`);
      S.boostLv = 1;
    }

    // 2) 増設基地: 惑星の左・右・下。石と鉄で建て、入港すると積み荷を格納庫へ (上限まで)。輸送便が宇宙基地へ運ぶ
    {
      const O = S.out;
      const inside = k => {   // 基地の箱の中に残っているブロック (水を除く)
        let n = 0;
        for (let gy = G.w2g(G.OUT_Y[k] - 300); gy <= G.w2g(G.OUT_Y[k] + 300); gy++) for (let gx = G.w2g(G.OUT_X[k] - 300); gx <= G.w2g(G.OUT_X[k] + 300); gx++){
          if (!G.blockAlive(gx, gy) || G.ORIG[gy * G.D + gx] === G.MAT_ID.water) continue;
          if (G.outBoxHas(k, G.g2w(gx) + G.BS / 2, G.g2w(gy) + G.BS / 2, 0)) n++;
        }
        return n;
      };
      const ground = k => {   // 基地のすぐ下に地面 (か海) がある
        for (let lx = -G.OUT_HALF_W; lx <= G.OUT_HALF_W; lx += 6) for (let ly = G.OUT_BOT; ly <= G.OUT_BOT + (G.OUT_GAP + 1.5) * G.BS; ly += 6)
          if (G.blockAlive(G.w2g(G.outWX(k, lx, ly)), G.w2g(G.outWY(k, lx, ly)))) return true;
        return false;
      };
      const R = G.SEA * G.BS, ks = [0, 1, 2];
      check(G.OUT_N === 3 && G.OUT_X[0] < -R && G.OUT_X[1] > R && G.OUT_Y[2] > R && ks.every(k => !G.outBuilt(k) && !inside(k) && ground(k)) && G.portAt(G.OUT_X[0], G.OUT_Y[0]) === -1,
        `増設基地の場所は 惑星の左・右・下 の地面のすぐ上 (箱の中にブロックは無い)。はじめは建てていない (入っても港にならない)`);
      S.mats.stone = 5000; S.mats.iron = 500;
      leaveBase(); const out = G.outUpgrade(0);
      goBase();
      const st0 = S.mats.stone, ir0 = S.mats.iron, ok = ks.every(k => G.outUpgrade(k));
      check(!out && ok && ks.every(k => G.outLv(k) === 1) && S.mats.stone === st0 - 3 * G.OUT_COST[0].stone && S.mats.iron === ir0 - 3 * G.OUT_COST[0].iron && G.OUT_COST.every(c => Object.keys(c).sort().join() === "iron,stone"),
        `増設基地は宇宙基地で、石 ${G.OUT_COST[0].stone}・鉄 ${G.OUT_COST[0].iron} で建てる (基地の外では建てられない)。強化も石と鉄`);
      // 西の基地に入港: 積み荷を格納庫へ下ろし、経験値が入り、修復する (宇宙基地より遅い)。制作・強化はできない
      for (const o of O){ o.silo = {}; o.fly = null; o.t = 0; o.p = 0; }
      S.cargo = { stone: 40, coal: 20 }; S.cargoXp = 300; G.cargoRecount();
      const xp0 = cumXp(), m0 = sumMats();
      p.x = G.OUT_X[0] - 900; p.y = G.OUT_Y[0]; B.step(2);
      S.hp = 40; G.energy.debt = 0;
      p.x = G.OUT_X[0]; p.y = G.OUT_Y[0]; B.step(2);
      const docked = G.base.docked && G.base.port === 1 && !G.atBase(), hp1 = S.hp;
      B.step(60);
      const rep = S.hp - hp1, want = G.repairRate() * G.OUT_REP[0] / 100;
      const gv0 = S.mats.gravel; S.mats.gravel = 1e6; const up = G.upgradeItem("drill_starter");
      if (gv0 === undefined) delete S.mats.gravel; else S.mats.gravel = gv0;   // ほかの点検の残りの砂利を消さない
      const why = [!docked && "入港しない", G.cargo.n && `積み荷が ${G.cargo.n} 残る`, G.siloCount(0) !== 60 && `格納庫 ${G.siloCount(0)}`, cumXp() - xp0 !== 300 && `経験値 ${cumXp() - xp0}`,
        sumMats() !== m0 && `倉庫が ${sumMats() - m0} 変わった`, Math.abs(rep - want) > 1 && `修復 ${rep} / ${want}`, up && "強化できた"].filter(Boolean).join("・");
      check(!why, `西の基地に入港すると、積み荷 60 個を格納庫へ下ろし、経験値 300 が入る (倉庫はまだ増えない)・修復は宇宙基地の ${G.OUT_REP[0]}% (1 秒で ${rep})・強化はできない${why ? ` (${why})` : ""}`);
      // 格納庫の上限: あふれた分は積み荷に残る
      O[0].silo = {}; S.cargo = { soil: G.outCap(0) + 25 }; S.cargoXp = 0; G.cargoRecount();
      G.outBank(0, B.now());
      check(G.siloCount(0) === G.outCap(0) && G.cargo.n === 25, `格納庫は Lv1 で ${G.outCap(0)} まで (あふれた 25 個は積み荷に残る)。強化すると ${G.OUT_CAP[G.OUT_CAP.length - 1].toLocaleString()} まで`);
      // 輸送便: 格納庫の素材を 1 便ずつ宇宙基地の倉庫へ。届くと共鳴も溜まる。飛んでいる便の中身もセーブされる
      p.x = G.BASE_X + 3000; p.y = G.BASE_Y - 3000; B.step(2);
      O[0].silo = { stone: 2 * G.OUT_LOAD[0] }; O[0].t = 0; S.fragCharge = 0;
      const s0 = S.mats.stone || 0, l0 = G.outpost.landed, F0 = G.outFlyAt(0, 0), f0x = F0.x, f0y = F0.y, F1 = G.outFlyAt(0, 1);
      let t = 3000000, sec = 0, saved = false;
      for (; sec < 90 && G.outpost.landed - l0 < 2; sec += 1 / 60){
        t += 1000 / 60; G.updateOutposts(1 / 60, t);
        if (O[0].fly && !saved){ G.saveState(); saved = JSON.parse(store[G.SAVE_KEY]).out[0].fly.stone === G.OUT_LOAD[0]; }
      }
      check(G.outpost.landed - l0 === 2 && S.mats.stone === s0 + 2 * G.OUT_LOAD[0] && G.siloCount(0) === 0 && S.fragCharge === 2 * G.OUT_LOAD[0] * G.FRAG_PER_MAT && saved && F0 === F1
        && Math.hypot(F1.x - G.BASE_X, F1.y - G.BASE_Y) < 2 && Math.hypot(f0x, f0y) > G.OUT_R[0],
        `輸送便が 1 便 ${G.OUT_LOAD[0]} 個ずつ宇宙基地の倉庫へ運ぶ (2 便 ${sec.toFixed(0)} 秒)・届くと共鳴も溜まる・飛んでいる便の中身もセーブされる`);
      // いちばん近い港: 帰りの見積もりと画面の端の矢印 (建てた増設基地か宇宙基地)
      p.x = G.OUT_X[0] - 500; p.y = G.OUT_Y[0];
      const near = G.nearestPort(p.x, p.y).port, rcNear = G.returnCost();
      for (const o of O) o.lv = 0;
      const far = G.nearestPort(p.x, p.y).port, rcFar = G.returnCost();
      for (const o of O) o.lv = 1;
      check(near === 1 && far === 0 && rcNear < rcFar, `帰りの見積もりは、いちばん近い港まで (西の基地のそばで 耐久 ${rcNear}・建てていなければ宇宙基地まで ${rcFar})`);
      for (const o of O){ o.silo = {}; o.fly = null; }
      S.cargo = {}; G.cargoRecount();
      goBase();
    }

    // 3) 化石の図鑑: 地方ごとの種類・部位は 1・8・15・22 個目に見つかる・そろうと復元・全部そろうと太古の目覚め
    {
      const FM = G.MAT_ID.fossil, spAt = i => G.FOS_HOME[G.biomeAt(Math.atan2(((i / G.D) | 0) - G.GC + 0.5, (i % G.D) - G.GC + 0.5)).key];
      const per = {}, cell = {};
      for (let i = 0; i < G.NCELL; i++) if (G.GEN[i] === FM){ const sp = spAt(i); per[sp] = (per[sp] || 0) + 1; if (!(sp in cell)) cell[sp] = i; }
      const need = 1 + G.FOS_EVERY * (G.FOS_PARTS - 1);
      check(G.FOSSILS.every(f => per[f.key] >= need * 3), `化石はどの種類の地方にもたっぷりある (${G.FOSSILS.map(f => `${f.name} ${per[f.key]}`).join("・")}。1 種類の部位 4 つは ${need} 個で見つかる)`);
      S.fos = {}; S.fosDig = {}; S.fosWoke = false;
      const found0 = G.fossil.found, dig = (sp, n) => { for (let q = 0; q < n; q++) G.fossilFound(cell[sp], 0, 0, B.now()); };
      dig("trilo", 1); const one = G.fosCount("trilo");
      dig("trilo", G.FOS_EVERY - 1); const still = G.fosCount("trilo");
      dig("trilo", 1); const two = G.fosCount("trilo");
      dig("trilo", 50);
      check(one === 1 && still === 1 && two === 2 && G.fosDone("trilo") && S.fosDig.trilo === need && G.fossil.found - found0 === 4 && !G.fosCount("ammo"),
        `化石を掘ると、その地方の種類の部位が見つかる (1・${1 + G.FOS_EVERY}・${1 + 2 * G.FOS_EVERY}・${need} 個目。運によらない)。草原の化石で三葉虫がそろう`);
      // 復元 (制作): その種類がそろってから・宇宙基地で・化石で
      goBase(); S.mats.fossil = 1000;
      const lock = !G.canCraft("bot_ammo"), ok = G.craftItem("bot_trilo");
      check(lock && ok && S.owned.bot_trilo && S.mats.fossil === 1000 - G.EQUIPS.bot_trilo.cost.fossil && !G.craftItem("bot_ammo"),
        `図鑑でそろった種類だけ、化石 ${G.EQUIPS.bot_trilo.cost.fossil} で化石ボットを復元できる (そろっていないアンモナイトはまだ)`);
      // 図鑑の画面 (止まる)
      G.setMuseum(true); B.step(1);
      const html = B.els.museumList._html || "";
      const open = G.museumOpen && G.isPaused() && G.FOSSILS.every(f => html.includes(f.name)) && B.els.museumCount._text === `4/${G.FOSSILS.length * G.FOS_PARTS}`;
      G.setMuseum(false); B.step(1);
      check(open && !G.museumOpen && !G.isPaused(), "化石の図鑑の画面: 4 種類が並び、見つけた部位の数が出る・開いている間は止まる");
      // 全部そろうと太古の目覚め: 化石ボットの性能が上がる
      const pow0 = G.fosPow(G.EQUIPS.bot_ammo, 1), fx0 = G.fosFx(G.EQUIPS.bot_trilo, 1);
      dig("ammo", need); dig("ptera", need); dig("rex", need);
      check(G.fosAllDone() && S.fosWoke && G.fosMul() === G.FOS_WAKE_MUL && G.fosPow(G.EQUIPS.bot_ammo, 1) === pow0 * G.FOS_WAKE_MUL && G.fosFx(G.EQUIPS.bot_trilo, 1) === Math.round(fx0 * G.FOS_WAKE_MUL),
        `4 種類がそろうと太古の目覚め: 化石ボットの性能が ×${G.FOS_WAKE_MUL} (アンモナイトの水を飲む ${pow0} → ${G.fosPow(G.EQUIPS.bot_ammo, 1)} /秒・三葉虫の削る力 ${fx0} → ${G.fosFx(G.EQUIPS.bot_trilo, 1)})`);
      S.fosWoke = false;
      for (const f of G.FOSSILS){ S.owned[f.bot] = true; W[f.bot] = 1; }
    }

    // 4) 化石ボット: ボットごとにちがう働き (層削ぎ / 水を飲む / 運び屋 / 大あご)。どれも耐久は使わない
    {
      const E = G.EQUIPS, FB = G.fosBot, bt = G.bots[0];
      for (const s of G.SLOT_KEYS) G.unequipSlot(s);
      leaveBase();   // (翼竜は持ち主が港にいる間は運ばない)
      let t = 4000000;
      const run = sec => { for (let f = 0; f < 60 * sec; f++){ t += 1000 / 60; G.updateBot(1 / 60, t); } };
      const firstCell = (want, ok) => { for (let i = 0; i < G.NCELL; i++) if (G.cellAlive(i) && G.ORIG[i] === want && (!ok || ok(i))) return i; return -1; };
      const park = i => { const [x, y] = cellXY(i), l = Math.hypot(x, y); p.x = x + x / l * 60; p.y = y + y / l * 60; bt.x = p.x; bt.y = p.y; bt.vx = bt.vy = 0; };
      const hp0 = () => { S.hp = G.shipMaxHp(); G.energy.debt = 0; G.energy.work = 0; };
      // 三葉虫: 壁に取り付いて、面にそって並ぶブロックを一列まとめて削る (ユーザーの指示: ソナーは弱すぎた → 層削ぎに)
      G.equipItem("bot_trilo", "bot"); hp0();
      const wall = firstCell(G.MAT_ID.stone, i => G.LIGHT[i] === 1 && G.LAYER[i] === 0);
      park(wall); bt.hitT = 0;
      const sc0 = G.trilo.scrapes, ce0 = G.trilo.cells, br0 = G.broken;
      run(4);
      const sc = G.trilo.scrapes - sc0, cells = G.trilo.cells - ce0;
      check(sc >= 2 && cells >= sc * 2 && G.broken > br0 && S.hp === G.shipMaxHp() && G.energy.work === 0,
        `三葉虫の層削ぎ: 壁に取り付いて 1 秒に ${E.bot_trilo.hz} 回、面にそって並ぶ ${Math.round(G.weaponStat(E.bot_trilo, "line"))} 個をまとめて削る (4 秒で ${sc} 回・${cells} ブロック)・耐久は使わない`);
      // アンモナイト: まわりの水のブロックを飲みほす (水の素材になる)
      G.unequipSlot("bot"); G.equipItem("bot_ammo", "bot"); hp0();
      const wet = firstCell(G.MAT_ID.water, i => G.LAYER[i] >= 1);
      park(wet);
      const d0 = FB.drank, b0 = G.broken;
      run(4);
      const drank = FB.drank - d0;
      check(drank >= 2 && G.broken - b0 >= drank && S.hp === G.shipMaxHp() && G.energy.work === 0,
        `アンモナイト: まわりの水へ泳いで行き、1 秒に ${G.fosPow(E.bot_ammo)} 個ずつ飲みほす (4 秒で ${drank} 個)・耐久は使わない`);
      G.dropsClear();
      // 主な攻撃 (ユーザーの指示: アンモナイトと翼竜は攻撃方法を持たなかった): 水の無い所では、噴流 / 石落とし でまわりの壁を攻撃する
      const tank = bt.fosN;
      const dryWall = () => { for (let i = 0; i < G.NCELL; i++){ if (G.cellAlive(i) && G.ORIG[i] === G.MAT_ID.soil && dryOk(i)) return i; } return -1; };   // (まわりに水の無い地表の土)
      const dryOk = i => {
        if (G.LIGHT[i] !== 1 || G.LAYER[i] !== 0) return false;
        const gx = i % G.D, gy = (i / G.D) | 0;
        for (let y = gy - 18; y <= gy + 18; y++) for (let x = gx - 18; x <= gx + 18; x++){ const j = y * G.D + x; if (G.cellAlive(j) && G.ORIG[j] === G.MAT_ID.water) return false; }
        return true;
      };
      const hpAround = () => { let h = 0; const cx = G.w2g(p.x), cy = G.w2g(p.y); for (let gy = cy - 16; gy <= cy + 16; gy++) for (let gx = cx - 16; gx <= cx + 16; gx++){ const i = gy * G.D + gx; if (G.cellAlive(i)) h += G.HP[i]; } return h; };
      {
        park(dryWall()); bt.target = -1; bt.seekT = 0; bt.fosN = 0;
        const j0 = FB.jets, jc0 = FB.jetCells, h0 = hpAround();
        run(4);
        const jets = FB.jets - j0, cells = FB.jetCells - jc0, dealt = h0 - hpAround();
        bt.fosN = 3; bt.target = -1; bt.seekT = 0;
        const w0 = FB.wetJets;
        run(3);
        const wet = FB.wetJets - w0;
        check(tank > 0 && jets >= 3 && cells >= jets && dealt > 0 && wet === 3 && bt.fosN === 0 && S.hp === G.shipMaxHp() && G.energy.work === 0,
          `アンモナイトの噴流: 水の無い所では 1 秒に ${E.bot_ammo.jetHz} 回、壁へ水の槍を撃ち込んで奥へ貫く (4 秒で ${jets} 発・${cells} ブロック・HP ${dealt})・飲んだ水を殻に溜め (${tank} 個)、溜めた水で撃つと威力 × ${E.bot_ammo.wetMul / 100} (3 発で 3 つ使う)・耐久は使わない`);
      }
      G.unequipSlot("bot"); G.equipItem("bot_ptera", "bot"); hp0();
      {
        park(dryWall()); bt.fos = 0; bt.aw.fill(0);
        const st0 = FB.stones, h0 = hpAround();
        for (let f = 0; f < 60 * 4; f++){ t += 1000 / 60; G.updateBot(1 / 60, t); G.updateGun(1 / 60, t); }   // (石は覚醒の飛ぶもののリングを飛ぶ)
        const stones = FB.stones - st0, dealt = h0 - hpAround();
        check(stones >= 3 && dealt > 0 && S.hp === G.shipMaxHp() && G.energy.work === 0,
          `翼竜の石落とし: 運んでいない間は 1 秒に ${E.bot_ptera.dropHz} 回、持ち主のまわりのブロックへ空から石を投げ落とす (4 秒で ${stones} 個・HP ${dealt})・耐久は使わない`);
        G.shotsClear();
      }
      // 翼竜: 積み荷が多くなると、つかんでいちばん近い港へ運ぶ
      G.unequipSlot("bot"); G.equipItem("bot_ptera", "bot"); hp0();
      for (const o of S.out){ o.silo = {}; o.fly = null; }
      p.x = G.OUT_X[0] - 700; p.y = G.OUT_Y[0]; bt.x = p.x; bt.y = p.y - 30; bt.vx = bt.vy = 0; bt.fos = 0; bt.hitT = 0;
      S.cargo = { stone: G.cargoCap() }; S.cargoXp = 100; G.cargoRecount();
      const n0 = G.cargo.n, tr0 = FB.trips, xp0 = cumXp();
      let far = 0;
      for (let f = 0; f < 60 * 5 && FB.trips === tr0; f++){ t += 1000 / 60; G.updateBot(1 / 60, t); far = Math.max(far, Math.hypot(bt.x - p.x, bt.y - p.y)); }
      const moved = n0 - G.cargo.n, pw = Math.round(G.fosPow(E.bot_ptera));
      let back = Infinity;   // (戻ると、積み荷がまだ多ければまた運ぶ)
      for (let f = 0; f < 60 * 2; f++){ t += 1000 / 60; G.updateBot(1 / 60, t); back = Math.min(back, Math.hypot(bt.x - p.x, bt.y - p.y)); }
      check(FB.trips === tr0 + 1 && moved === pw && G.siloCount(0) >= pw && cumXp() > xp0 && far > 500 && back < 90,
        `翼竜の運び屋: 積み荷が ${E.bot_ptera.take * 100}% を超えると ${pw} 個つかんで、いちばん近い港 (西の基地) の格納庫へ運び (${far.toFixed(0)} 離れる)、戻ってくる`);
      S.cargo = {}; S.cargoXp = 0; G.cargoRecount();
      // ティラノ: まわりのブロックにかみつく (めずらしい素材から・装甲を無視する)
      G.unequipSlot("bot"); G.equipItem("bot_rex", "bot"); hp0();
      const rock = firstCell(G.MAT_ID.stone, i => G.LIGHT[i] === 1 && G.LAYER[i] === 0);
      park(rock);
      const hpNear = () => { let h = 0; const cx = G.w2g(p.x), cy = G.w2g(p.y); for (let gy = cy - 9; gy <= cy + 9; gy++) for (let gx = cx - 9; gx <= cx + 9; gx++){ const i = gy * G.D + gx; if (G.cellAlive(i)) h += G.HP[i]; } return h; };
      const bi0 = FB.bites, h0 = hpNear();
      run(4);
      const bites = FB.bites - bi0, dealt = h0 - hpNear(), dmg = G.weaponDmg(E.bot_rex);
      check(bites >= 2 && dealt >= bites * Math.min(dmg, 15) && S.hp === G.shipMaxHp() && G.energy.work === 0,
        `ティラノの大あご: 突進して 1 秒に ${E.bot_rex.hz} 回かみつき (4 秒で ${bites} 回・HP ${dealt} 削る)・耐久は使わない`);
      // 装甲を無視する: 鉄鉱石 (装甲 ${G.MAT_AR[G.MAT_ID.iron]}) にも威力のまま入る
      const fe = firstCell(G.MAT_ID.iron, i => G.LAYER[i] === 0), fh = G.HP[fe], [fx, fy] = cellXY(fe);
      G.cutCircle(fx, fy, 2, 1, dmg, t, {}, fx, fy, G.REX_POP);
      check(fh - G.HP[fe] === Math.min(dmg, fh) && G.blockDmg(dmg, G.MAT_ID.iron) < dmg && G.FOSSILS.every(f => E[f.bot].fossil === f.key && E[f.bot].awake && G.weaponMaxLv(E[f.bot]) === G.FOS_LV && G.weaponMaxAwake(E[f.bot]) === 3),
        `ティラノは装甲を無視してかむ (鉄鉱石に ${fh - G.HP[fe]}。ふつうなら ${G.blockDmg(dmg, G.MAT_ID.iron)})・化石ボットは 4 種類とも ${G.FOS_LV} 段で、Lv10・20・30 で進化する`);
      // 進化 (Lv20 = 進化 2): 弱点看破 = 削った所のまわりのブロックは、どの武器にも装甲が消える / 追い風 = 翼竜を付けた船が速くなる
      G.unequipSlot("bot"); W.bot_trilo = 20; G.equipItem("bot_trilo", "bot"); hp0();
      G.weakClear();
      park(firstCell(G.MAT_ID.stone, i => G.LIGHT[i] === 1 && G.LAYER[i] === 0)); bt.hitT = 0;
      run(1.5);
      let mk = -1;
      for (let k = 0; k < G.WEAK_MAX && mk < 0; k++){ const i = G.trilo.i[k]; if (i >= 0 && G.cellAlive(i) && G.MAT_AR[G.ORIG[i]] > 0) mk = i; }
      const weak = mk >= 0 && G.WEAK[mk] === 1 && G.cellAr(mk) === 0 && G.trilo.on[mk] === 1;
      const mkName = mk >= 0 ? G.MATS[G.ORIG[mk]].name : "", mkAr = mk >= 0 ? G.MAT_AR[G.ORIG[mk]] : 0;
      G.unequipSlot("bot"); W.bot_ptera = 20; G.equipItem("bot_ptera", "bot");
      const wind = G.shipWind(0), Wind2 = G.awkOf(E.bot_ptera, 2).mul;
      G.unequipSlot("bot");
      check(weak && wind === Wind2 && G.shipWind(0) === 1 && G.awakeWord(E.bot_ptera) === "進化",
        `化石ボットの進化 2: 三葉虫が削った所のまわりの印 (${G.trilo.n} 個) は装甲が消える (${mkName} の装甲 ${mkAr} → 0。弱点看破)・翼竜を付けると自機の速さ × ${wind} (追い風)`);
      G.weakClear();
      W.bot_trilo = W.bot_ptera = 1;
      // 3 体同時でも重くない・描いても壊れない
      G.unequipSlot("bot"); G.equipItem("bot_trilo", "bot"); G.equipItem("bot_ammo", "bot2"); G.equipItem("bot_rex", "bot3"); hp0();
      for (const k of ["bot_trilo", "bot_ammo", "bot_rex"]) W[k] = 10;
      S.fosWoke = true;
      park(firstCell(G.MAT_ID.coal, i => G.LIGHT[i] === 1));
      const ms0 = performance.now(); run(5); const ms = (performance.now() - ms0) / 300;
      const c0 = B.calls.n; G.setZoom(1.2); G.draw(t); p.x = G.BASE_X; p.y = G.BASE_Y + 200; G.draw(t + 20);
      check(ms < 0.3 && B.calls.n > c0 && !B.calls.bad.length, `化石ボット 3 体 (Lv10・太古の目覚め) の更新 ${ms.toFixed(3)}ms / フレーム・描く (博物館と三葉虫の削り跡も)`);
      for (const s of G.SLOT_KEYS) G.unequipSlot(s);
      S.fosWoke = false;
    }
    for (const k in store) delete store[k];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }

  /* ----- ユーザーの指示で足したもの: 遺跡のワープ門 (古代石と虹晶) / 遺跡のゴーレム (古代石と蔦)。どちらも はじまりの星でだけ作れる -----
     ゴーレムはブロックを動かすので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;
    const B = boot(), G = B.G;
    B.fire("startBtn", "click", {}); B.step(2);
    const p = G.player, S = G.state, Dr = G.drops;
    const goBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); };
    const leaveBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y - 1500; B.step(15); };
    const keys = c => Object.keys(c).sort().join();
    const golemMat = G.GOLEM_COST.filter((c, lv) => !G.GOLEM_TIERS.includes(lv + 1)), golemEvo = G.GOLEM_TIERS.map(lv => G.GOLEM_COST[lv - 1]);
    check(G.ruinsHere() && golemMat.every(c => keys(c) === "ruin,vine") && golemEvo.every((c, k) => keys(c) === G.FRAG_KEY && c[G.FRAG_KEY] === G.GOLEM_EVO_FRAG[k])
      && G.GOLEM_COST.length === G.GOLEM_LV && G.GOLEM_TIERS.length === 3 && G.GOLEM_AWK.length === 3 && G.GOLEM_AWK.every(a => a && a.name)
      && keys(G.GATE_COST) === "iris,ruin" && ["ruin", "vine", "iris"].every(m => !G.MATS[G.MAT_ID[m]].deco)
      && G.GATE_NAMES.length === 2 && ["golem", "gate0", "gate1"].every(k => G.PANEL_ITEMS[k] && G.PANEL_BRIEF[k]),
      `遺跡のゴーレムは古代石と蔦 (${G.GOLEM_LV} 段。進化する Lv${G.GOLEM_TIERS.join("・")} はフラグメント ${G.GOLEM_EVO_FRAG.map(n => n.toLocaleString()).join("・")} で「${G.GOLEM_AWK.map(a => a.name).join("」「")}」)・`
      + `ワープ門は古代石 ${G.GATE_COST.ruin}・虹晶 ${G.GATE_COST.iris} で西と東に 1 つずつ。右パネルの「ボット」「基地」に並ぶ`);

    // 1) ワープ門: 宇宙基地の左右と、西・東の増設基地の上。つながる増設基地を建ててから・宇宙基地でだけ建てる
    {
      for (const o of S.out) o.lv = 0;
      S.gate = [0, 0]; S.mats.ruin = 5000; S.mats.vine = 500; S.mats.iris = 500; S.mats.stone = 5000; S.mats.iron = 500;
      goBase();
      const noOut = !G.gateBuild(0) && G.gateLocked(0);
      G.outUpgrade(0); G.outUpgrade(1);
      leaveBase(); const outside = !G.gateBuild(0);
      goBase();
      const r0 = S.mats.ruin, i0 = S.mats.iris, ok = G.gateBuild(0) && G.gateBuild(1), again = !G.gateBuild(0);
      check(noOut && outside && ok && again && G.gateOn(0) && G.gateOn(1) && S.mats.ruin === r0 - 2 * G.GATE_COST.ruin && S.mats.iris === i0 - 2 * G.GATE_COST.iris,
        `ワープ門は、つながる増設基地を建ててから・宇宙基地でだけ建てる (2 つで 古代石 ${2 * G.GATE_COST.ruin}・虹晶 ${2 * G.GATE_COST.iris})`);
      // 口のまわりにブロックが無い (着いたとたんに埋まらない)・宇宙基地の側は外壁の外・増設基地の側は港の外
      const blocked = [];
      for (let e = 0; e < G.GATE_N * 2; e++){
        const x = G.GATE_EX[e], y = G.GATE_EY[e], R = G.PLAYER_R + G.BS;
        for (let gy = G.w2g(y - R); gy <= G.w2g(y + R); gy++) for (let gx = G.w2g(x - R); gx <= G.w2g(x + R); gx++) if (G.blockAlive(gx, gy)){ blocked.push(e); gy = 1e9; break; }
        if (G.portAt(x, y) !== -1) blocked.push("港" + e);
      }
      check(!blocked.length && G.GATE_EX[0] < G.BASE_X - G.BASE_HALF_W && G.GATE_EX[2] > G.BASE_X + G.BASE_HALF_W && Math.abs(G.GATE_EY[0] - G.BASE_Y) < G.BASE_BOT,
        `ワープ門の口: 宇宙基地の外壁の左右の外と、西・東の増設基地の上。まわりにブロックは無く、港の中でもない${blocked.length ? ` (おかしい口: ${blocked.join(" ")})` : ""}`);
      // くぐる: 宇宙基地の西の口 → 西の増設基地の口。着いた口からは、いちど離れるまで戻らない。積み荷はそのまま
      S.cargo = { soil: 7 }; S.cargoXp = 0; G.cargoRecount();
      const n0 = G.gate.n, dist = e => Math.hypot(p.x - G.GATE_EX[e], p.y - G.GATE_EY[e]);
      p.x = G.GATE_EX[0]; p.y = G.GATE_EY[0]; B.step(2);
      const went = dist(1) < 30 && G.gate.lock === 1;
      B.step(40);
      const stay = dist(1) < 60 && G.gate.n === n0 + 1;
      const ox = G.GATE_EX[1], oy = G.GATE_EY[1], ol = Math.hypot(ox, oy);
      p.x = ox + ox / ol * (G.GATE_OUT + 40); p.y = oy + oy / ol * (G.GATE_OUT + 40); B.step(2);
      const freed = G.gate.lock === -1;
      p.x = ox; p.y = oy; B.step(2);
      const back = dist(0) < 30 && G.gate.n === n0 + 2;
      // 東の門も
      p.x = G.GATE_EX[2]; p.y = G.GATE_EY[2]; B.step(2);
      const east = dist(3) < 30 && G.gate.n === n0 + 3;
      check(went && stay && freed && back && east && G.cargo.n === 7 && !G.base.docked,
        `くぐると一瞬で もう一方の口へ (宇宙基地 → 西の増設基地 → 宇宙基地・東も)。着いた口からは離れるまで戻らない・積み荷はそのまま`
        + (went && stay && freed && back && east ? "" : ` (行き ${went}・とどまる ${stay}・離れる ${freed}・帰り ${back}・東 ${east})`));
      // 建てていない門はくぐれない
      S.gate[1] = 0; p.x = G.BASE_X; p.y = G.BASE_Y - 1500; B.step(2);
      const n1 = G.gate.n; p.x = G.GATE_EX[2]; p.y = G.GATE_EY[2]; B.step(3);
      check(G.gate.n === n1 && dist(2) < 30, "建てていない門は、口に入ってもくぐれない");
      S.gate[1] = 1;
      // 描く (渦と石の環・くぐった光)
      G.setZoom(1); G.gate.at = B.now(); G.gate.from = 0; G.gate.to = 1; p.x = G.GATE_EX[0]; p.y = G.GATE_EY[0] - 200;
      const c0 = B.calls.n; G.drawGates(B.now() + 100); G.draw(B.now() + 120);
      check(B.calls.n > c0 && !B.calls.bad.length, "ワープ門を描く (石の環・回る渦・くぐった光) で NaN なし");
      S.cargo = {}; G.cargoRecount();
      goBase();
    }

    // 2) 遺跡のゴーレム: 宇宙基地で作る。自機とは別に外で働く: 落とし物を先に拾い、定期的に跳んで衝撃で浮いたブロックを落とし、積み荷がいっぱいになったら帰って投げ入れる
    {
      leaveBase(); const outside = !G.golemUpgrade();
      goBase();
      const r0 = S.mats.ruin, v0 = S.mats.vine, ok = G.golemUpgrade();
      check(outside && ok && G.golemLv() === 1 && S.mats.ruin === r0 - G.GOLEM_COST[0].ruin && S.mats.vine === v0 - G.GOLEM_COST[0].vine,
        `遺跡のゴーレムは宇宙基地でだけ作る (古代石 ${G.GOLEM_COST[0].ruin}・蔦 ${G.GOLEM_COST[0].vine})`);
      // ここからは時計を自分で進める (ゴーレムと落とし物だけを動かす)
      G.dropsClear(); S.fragCharge = 0;
      const Gm = G.golem, Q = G.golemFallQ, cloudId = G.MAT_ID.cloud, cap = G.golemBag();
      let cloud0 = 0;
      for (let i = 0; i < G.NCELL; i++) if (G.GEN[i] === cloudId && G.cellAlive(i) && G.ORIG[i] === cloudId) cloud0++;
      let t = B.now() + 1000, maxMs = 0, sumMs = 0, nF = 0, lastLand = Gm.landAt, lands = 0, fallSeen = 0, maxN = 0;
      let noHop = false;   // 回収だけを見るあいだは跳ばせない (跳ぶと衝撃で地表のブロックが砕けて、別の素材が混ざる)
      const tick = () => {
        if (noHop) Gm.hop = 99;
        t += 1000 / 60; G.updateDrops(1 / 60, t);
        const a = performance.now(); G.updateGolem(1 / 60, t); const ms = performance.now() - a;
        if (nF++ > 0){ maxMs = Math.max(maxMs, ms); sumMs += ms; }
        fallSeen = Math.max(fallSeen, Q.n); maxN = Math.max(maxN, Gm.n);
        if (Gm.landAt !== lastLand){ lands++; lastLand = Gm.landAt; }   // 着地した回数
      };
      const pileAt = (th, m, n, old) => {   // 宇宙基地から離れた地表の上に落とし物の山 (old = 落ちてもう時間がたった)
        const sr = (G.surfaceR(th) + 8) * G.BS, x = Math.cos(th) * sr, y = Math.sin(th) * sr, j = G.spawnDrop(x, y, m, old ? t - G.GOLEM_DROP_WAIT_MS - 1000 : t, n);
        Dr.x[j] = x; Dr.y[j] = y; Dr.vx[j] = Dr.vy[j] = 0;
        for (let f = 0; f < 60 * 5 && Dr.st[j] !== 2; f++) tick();
        return j;
      };
      // ゴーレムを (th の地表の上 + up ブロック) に置く
      const placeAt = (th, up) => {
        const r = (G.surfaceR(th) + up) * G.BS;
        Gm.x = Math.cos(th) * r; Gm.y = Math.sin(th) * r; Gm.ux = Math.cos(th); Gm.uy = Math.sin(th); Gm.vx = Gm.vy = 0; Gm.h = 0;
        Gm.mode = G.GOLEM_SEEK; Gm.kind = 0; Gm.look = 0; Gm.going = 0; Gm.idle = 0; Gm.workT = 0;
      };
      const above = (j, d) => {   // ゴーレムを山 j の外 d (ワールド単位) に置く
        const l = Math.hypot(Dr.x[j], Dr.y[j]) || 1;
        placeAt(Math.atan2(Dr.y[j], Dr.x[j]), 0); Gm.x = Dr.x[j] + Dr.x[j] / l * d; Gm.y = Dr.y[j] + Dr.y[j] / l * d;
      };
      const stepTh = (th, dist) => th + dist / ((G.surfaceR(th) + 2) * G.BS);   // 地表にそって dist (ワールド単位) 進んだ角度
      const placeXY = (x, y) => {   // ゴーレムを (x, y) に置く (宇宙基地の上など)
        const l = Math.hypot(x, y) || 1;
        Gm.x = x; Gm.y = y; Gm.ux = x / l; Gm.uy = y / l; Gm.vx = Gm.vy = 0; Gm.h = 0;
        Gm.mode = G.GOLEM_SEEK; Gm.kind = 0; Gm.look = 0; Gm.going = 0; Gm.idle = 0; Gm.workT = 0; Gm.pend = 0; Gm.miss = 0;
      };
      /* (それまでの点検で砕けて浮いたかけらが残っていると、ゴーレムは帰る前にそれを落としに行く = 回収の間の圧縮。
          乱数しだいなので、回収と帰るのを見る点検の前に片づけておく) */
      const clearFloats = () => {
        for (let k = 0; k < 4; k++){
          const F = G.gscan, p0 = F.passes;
          if (F.phase === 3) F.wait = 0;
          for (let f = 0; f < 20000 && F.passes === p0 && !(F.phase === 3 && G.planetVer() === F.ver); f++) G.gscanStep(1 / 60);
          if (!F.candN) break;
          while (F.candN > 0){ const n = G.golemComp(F.cand[--F.candN]); for (const i of Array.from(F.list.subarray(0, Math.max(0, n)))) G.destroyCell(i); }
        }
        G.dropsClear();
      };
      clearFloats();
      /* a. 落とし物の山 (石炭 6 個): 落ちてすぐは拾わない・出撃中の自機の すぐそばは拾わない
            → 惑星のどこにあっても (宇宙基地の上から遠くても) 飛んで行き、跳ばなくても近づいただけで吸い寄せる
            → ほかに拾う素材も 落とすかたまりも無いので、すぐ持って帰る (ユーザーの指示: 回収するものが無くなったら帰還) */
      noHop = true;   // (跳ばせない: 吸い寄せるだけで拾えることを見る)
      const thA = -Math.PI / 2 - 0.45;
      const j = pileAt(thA, G.MAT_ID.coal, 6, false);
      const gx = G.w2g(Dr.x[j]), gy = G.w2g(Dr.y[j]), rested = Dr.st[j] === 2 && G.LAYER[gy * G.D + gx] === 0;
      const farOff = Math.hypot(Dr.x[j] - G.GOLEM_HOME_X, Dr.y[j] - G.GOLEM_HOME_Y) > G.GOLEM_PEND_R * 1.5;   // (前は拾いに行かなかった遠さ)
      placeAt(stepTh(thA, 320), 2);
      while (t - Dr.born[j] < G.GOLEM_DROP_WAIT_MS - 300) tick();
      const young = Gm.got === 0 && Dr.items === 6;
      G.base.docked = false; p.x = Dr.x[j]; p.y = Dr.y[j] - 120;
      for (let f = 0; f < 60 * 3; f++) tick();
      const shy = Gm.got === 0 && Dr.items === 6;
      p.x = G.BASE_X; p.y = G.BASE_Y; G.base.docked = true;
      const seen = G.golemFindDrop(G.GOLEM_HOME_X, G.GOLEM_HOME_Y, t) === j;   // (宇宙基地の上からでも見つける)
      placeXY(G.GOLEM_HOME_X, G.GOLEM_HOME_Y);
      const c0 = S.mats.coal || 0, j0 = Gm.jumps;
      let sec = 0;
      for (; sec < 40 && Gm.got < 6; sec += 1 / 60) tick();
      const jAtGot = Gm.jumps;   // 拾いきったときに跳んだ回数 (跳ばずに吸い寄せた = j0 のまま)
      let home = 0;
      for (; home < 3 && Gm.mode !== G.GOLEM_HOME && Gm.mode !== G.GOLEM_THROW && !Gm.trips; home += 1 / 60) tick();
      const gx0 = (() => { let v = S.xp; for (let l = 1; l < S.lv; l++) v += G.xpNeed(l); return v; })(), gcx0 = S.cargoXp;
      for (let f = 0; f < 60 * 40 && !Gm.trips; f++) tick();
      { const gx = (() => { let v = S.xp; for (let l = 1; l < S.lv; l++) v += G.xpNeed(l); return v; })() - gx0, want = 6 * G.MATS[G.MAT_ID.coal].xp;
        check(Gm.trips === 1 && gx === want && S.cargoXp === gcx0, `ゴーレムが投げ入れた素材 (石炭 6) の経験値 ${gx} は自機に入る (ユーザーの指示。目安 ${want})`); }
      check(rested && farOff && seen && young && shy && Gm.got === 6 && Dr.items === 0 && jAtGot === j0 && home < 1.5 && Gm.trips === 1 && S.mats.coal === c0 + 6,
        `ゴーレムは 惑星のどこに落ちている山へも (宇宙基地の上から ${Math.round(Math.hypot(Dr.x[j] - G.GOLEM_HOME_X, Dr.y[j] - G.GOLEM_HOME_Y) || 0)} 離れていても) ${G.GOLEM_DROP_WAIT_MS / 1000} 秒落ちたままの山 (出撃中の自機の すぐそば ${G.GOLEM_DROP_AWAY} は除く) へ飛んで行き (${sec.toFixed(1)} 秒)、`
        + `跳ばなくても まわり ${G.GOLEM_GRAB_R} を積み荷へ吸い寄せる。回収するものが無くなったら ${home.toFixed(1)} 秒で持って帰る (積み荷 6 / ${cap})`
        + (rested && farOff && seen && young && shy && jAtGot === j0 && home < 1.5 && Gm.trips === 1 ? "" : ` (止まった ${rested}・遠い山 ${farOff}/${seen}・すぐは拾わない ${young}・自機のそばは拾わない ${shy}・拾うまでに跳んだ ${jAtGot - j0}・帰るまで ${home.toFixed(1)} 秒・帰った ${Gm.trips})`));
      /* a2. 惑星のあちこちに落ちた山 (石炭 5 個ずつ 3 つ。互いに遠い) → 都度持って帰らず、1 回の外回りで全部拾ってから まとめて持って帰る
             (ユーザーの指示: いま惑星に存在するものを全て回収し、回収するものがなくなったら帰還) */
      {
        Gm.mode = G.GOLEM_LAND; Gm.t = -1e4;   // (山を置く間は止めておく)
        const ths = [-Math.PI / 2 + 0.7, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.5];
        const js = ths.map(th => pileAt(th, G.MAT_ID.coal, 5, true));
        let apart = Infinity;
        for (let a = 0; a < js.length; a++) for (let b = a + 1; b < js.length; b++) apart = Math.min(apart, Math.hypot(Dr.x[js[a]] - Dr.x[js[b]], Dr.y[js[a]] - Dr.y[js[b]]));
        placeXY(G.GOLEM_HOME_X, G.GOLEM_HOME_Y);
        const tr0 = Gm.trips, g0 = Gm.got, c1 = S.mats.coal || 0;
        let secA = 0, early = false;
        for (; secA < 150 && Gm.trips === tr0; secA += 1 / 60){ tick(); if (Gm.mode === G.GOLEM_HOME && Dr.items > 0) early = true; }
        check(apart > G.GOLEM_PEND_R * 2 && !early && Gm.trips === tr0 + 1 && Gm.got - g0 === 15 && S.mats.coal === c1 + 15 && Dr.items === 0,
          `惑星のあちこちに落ちた 3 つの山 (いちばん近い 2 つでも ${Math.round(apart)} 離れている) は、都度持って帰らず 1 回の外回りで全部拾い、まとめて持って帰る (${secA.toFixed(1)} 秒・${Gm.got - g0} 個)`
          + (!early && Gm.trips === tr0 + 1 ? "" : ` (拾い残して帰った ${early}・帰った ${Gm.trips - tr0})`));
      }
      // b. 近くの大きな山 (石炭 ${cap} + 50 個) → 積み荷がいっぱい (${cap}) になったら帰って投げ入れる (残りは次に)
      const nB = cap + 50, cB = S.mats.coal || 0, fB = S.fragCharge, trB = Gm.trips;
      const jB = pileAt(-Math.PI / 2 + 0.6, G.MAT_ID.coal, nB, true);
      for (let f = 0; f < 60 * 20 && Dr.st[jB] !== 2; f++) tick();
      above(jB, 320);
      maxN = 0;
      let turn = 0;
      for (; turn < 3 && !(Gm.kind === 1 && Gm.tj === jB && (Gm.mode === G.GOLEM_MOVE || Gm.mode === G.GOLEM_JUMP)); turn += 1 / 60) tick();
      let sec3 = 0;
      for (; sec3 < 90 && Gm.trips < trB + 1; sec3 += 1 / 60) tick();
      const leftB = Dr.st[jB] === 2 ? Dr.cnt[jB] : 0;
      check(turn < 2.5 && Gm.trips === trB + 1 && maxN === cap && S.mats.coal === cB + cap && S.fragCharge === Math.min(G.FRAG_CHARGE_MAX, fB + cap * G.FRAG_PER_MAT) && !Gm.n && !Object.keys(S.golem.bag).length && leftB === nB - cap
        && G.GOLEM_BAG.every((n, k) => n >= [60, 85, 110, 140, 175, 210, 250, 290, 340][k] * 2),
        `近くの山へ (見つけて ${turn.toFixed(1)} 秒)。積み荷がいっぱい (${cap}。段ごとに ${G.GOLEM_BAG.join("・")} = 前の 2 倍) になったら宇宙基地へ帰り、倉庫へ投げ入れる (共鳴も溜まる・残り ${leftB} は次に)`
        + ` (帰った ${Gm.trips - trB}・いちばん積んだ ${maxN}・倉庫 +${(S.mats.coal || 0) - cB})`);
      noHop = false;   // (ここからは跳ぶ)
      // c. 浮いたブロック: 浅い層に 6 × 6 の穴を掘り、まんなかの 2 × 2 を宙に残す → 跳んだ着地の衝撃で落ち、穴の底に積もる
      G.dropsClear();
      let hole = null;
      for (let a = 0.3; a < 1.4 && !hole; a += 0.05) for (const sg of [1, -1]){
        const t2 = -Math.PI / 2 + sg * a, r = G.surfaceR(t2) - 14;
        const gx0 = Math.round(Math.cos(t2) * r) + G.GC - 3, gy0 = Math.round(Math.sin(t2) * r) + G.GC - 3;
        let good = true;
        for (let dy = -3; dy < 9 && good; dy++) for (let dx = -3; dx < 9 && good; dx++){
          const i = (gy0 + dy) * G.D + gx0 + dx, inBox = dx >= 0 && dx < 6 && dy >= 0 && dy < 6;
          if (G.ORIG[i] === G.LIQ || G.GEN[i] === G.LIQ) good = false;   // (水のそばは掘らない: 流れ込む)
          else if (inBox && (!G.cellAlive(i) || G.LAYER[i] < 1)) good = false;
        }
        if (good){ hole = { gx0, gy0 }; break; }
      }
      const cellOf = (dx, dy) => (hole.gy0 + dy) * G.D + hole.gx0 + dx;
      const inner = hole ? [cellOf(2, 2), cellOf(3, 2), cellOf(2, 3), cellOf(3, 3)] : [];
      const count = () => { const c = {}; for (let dy = -2; dy < 8; dy++) for (let dx = -2; dx < 8; dx++){ const i = cellOf(dx, dy); if (G.cellAlive(i)) c[G.ORIG[i]] = (c[G.ORIG[i]] || 0) + 1; } return JSON.stringify(Object.entries(c).sort()); };
      if (hole) for (let dy = 0; dy < 6; dy++) for (let dx = 0; dx < 6; dx++) if (dx < 2 || dx > 3 || dy < 2 || dy > 3) G.destroyCell(cellOf(dx, dy));
      const before = hole ? count() : "", float0 = hole ? G.golemComp(inner[0]) : 0, f0 = Gm.falls;
      // (浮いたかたまりを見つけたところで、まだ若い山があれば、山がいちばん先)
      let sec2 = 0, prio = null, trC = -1;
      for (; hole && sec2 < 30 && !G.gscan.candN; sec2 += 1 / 60) tick();
      if (G.gscan.candN && G.cellAlive(inner[0])){
        const jC = pileAt(-Math.PI / 2 - 1.2, G.MAT_ID.stone, 3, true), keep = { m: Gm.mode, h: Gm.hop, x: Gm.x, y: Gm.y };
        above(jC, 320);
        Gm.mode = G.GOLEM_SEEK; Gm.look = 0; Gm.hop = 99; G.updateGolem(1 / 60, t);
        prio = Gm.kind === 1 && Gm.tj === jC;
        G.dropsClear(); Gm.mode = G.GOLEM_SEEK; Gm.look = 0; Gm.hop = keep.h; Gm.x = keep.x; Gm.y = keep.y;
        lastLand = Gm.landAt;   // (跳んでいる途中を止めたので、ここから数え直す)
        // 積み荷があっても、帰る前に浮いたかたまりを落としに行く (ユーザーの指示: 回収中に惑星の圧縮を徹底する。前は積み荷が空のときだけ)
        S.golem.bag = { coal: 3 }; Gm.n = 3; Gm.miss = 0; trC = Gm.trips;
      }
      for (; hole && sec2 < 150 && !(inner.every(i => !G.cellAlive(i)) && !Q.n); sec2 += 1 / 60) tick();
      const compressFirst = trC >= 0 && Gm.trips === trC;   // (かたまりを落とすまで帰らなかった)
      let homeC = 0;
      for (; compressFirst && homeC < 30 && Gm.trips === trC; homeC += 1 / 60) tick();   // (落としたら、積み荷を持って帰る)
      const thenHome = compressFirst && Gm.trips === trC + 1;
      const placed = [];
      if (hole) for (let dy = 0; dy < 6; dy++) for (let dx = 0; dx < 6; dx++) if ((dx < 2 || dx > 3 || dy < 2 || dy > 3) && G.cellAlive(cellOf(dx, dy))) placed.push(cellOf(dx, dy));
      const grounded = placed.every(i => G.golemComp(i) === -1);
      let cloud1 = 0;
      for (let i = 0; i < G.NCELL; i++) if (G.GEN[i] === cloudId && G.cellAlive(i) && G.ORIG[i] === cloudId) cloud1++;
      check(hole && float0 === 4 && prio && placed.length === 4 && grounded && count() === before && Gm.falls - f0 >= 4 && fallSeen >= 1 && cloud1 === cloud0 && G.gscan.passes >= 1 && compressFirst && thenHome,
        `掘って宙に浮いたブロック 4 つは、ゴーレムが跳んだ着地の衝撃で落ちて、穴の底に積もる (${sec2.toFixed(1)} 秒・落ちていく様子が見える・素材はそのまま)。そのときも回収されていない素材が先。`
        + `積み荷があっても帰る前に落としに行き (回収の間の圧縮)、落としたら ${homeC.toFixed(1)} 秒で持って帰る。生まれたときから浮いている雲 (${cloud0.toLocaleString()}) は落とさない`
        + (hole ? ` (浮いた ${float0}・山が先 ${prio}・積もった ${placed.length}・地面とつながる ${grounded}・落ちた ${Gm.falls - f0}・落とすまで帰らない ${compressFirst}・そのあと帰る ${thenHome})` : " (穴を掘る場所が無い)"));
      /* d. 跳ぶのは意味があるときだけ (ユーザーの指示: 意味のない時はジャンプしない)。
            外まわりの地面に足が着いていて、衝撃の届く所に 砕けるブロックか 落とせる浮いたかたまりがあるときだけ跳ぶ。
            宙を飛んでいる間・地中を通っている間・素材を拾いに行く途中は跳ばない */
      {
        /* (それまでの点検で砕けて浮いたかけらが残っていると、ゴーレムは見回りより先にそれを落としに行く
            = 星の反対側まで飛んで行って 16 秒の間に着地しないことがある。乱数しだいなので、先に片づけておく) */
        clearFloats(); S.golem.bag = {}; Gm.n = 0;
        const stand = (x, y) => {   // ゴーレムをその場に置いて、すぐ跳ぶか確かめられるようにする
          Gm.x = x; Gm.y = y;
          const r = Math.hypot(x, y) || 1;
          Gm.ux = x / r; Gm.uy = y / r; Gm.h = 0;
          Gm.mode = G.GOLEM_SEEK; Gm.kind = 0; Gm.look = 99; Gm.going = 0; Gm.hop = 0;
        };
        // 1) 外まわりの地面に立っている間は、いつもの間かくで跳ぶ (地表には砕けるむき出しのブロックがある)
        Gm.mode = G.GOLEM_SEEK; Gm.look = 0; Gm.hop = 0; Gm.idle = 0;
        const l0 = lands;
        for (let f = 0; f < 60 * 16; f++) tick();
        const onGround = lands - l0;
        // 2) 宙を飛んでいる間は跳ばない (衝撃がどこにも届かない)
        let thS = 0, found = false;
        const clearAt = (x, y) => {
          const gx = G.w2g(x), gy = G.w2g(y);
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (G.blockAlive(gx + dx, gy + dy)) return false;
          return true;
        };
        for (let a = 0; a < 6.3 && !found; a += 0.13){ const r = (G.surfaceR(a) + 40) * G.BS; if (clearAt(Math.cos(a) * r, Math.sin(a) * r)){ thS = a; found = true; } }
        const rS = (G.surfaceR(thS) + 40) * G.BS;
        stand(Math.cos(thS) * rS, Math.sin(thS) * rS);
        const skyWorth = G.golemJumpWorth(), jS = Gm.jumps;
        tick();
        const sky = found && !skyWorth && Gm.jumps === jS && Gm.mode !== G.GOLEM_JUMP && Gm.hop > 0;
        // 3) 地中では、砕けるブロックが無いので、落とせる浮いたかたまりが無ければ跳ばない (かたまりは地中でも落とす)
        const thU = -Math.PI / 2 + 0.3, rU = (G.surfaceR(thU) - 20) * G.BS, xU = Math.cos(thU) * rU, yU = Math.sin(thU) * rU;
        stand(xU, yU);
        G.gscan.candN = 0;   // (浮いたかたまりは無い)
        const layU = G.LAYER[G.w2g(yU) * G.D + G.w2g(xU)], underWorth = G.golemJumpWorth(), jU = Gm.jumps;
        tick();
        const under = layU >= 1 && !underWorth && Gm.jumps === jU && Gm.hop > 0;
        // 4) 素材を拾いに行く途中は跳ばない (回収が先)
        const jd = pileAt(-Math.PI / 2 + 1.1, G.MAT_ID.coal, 4, true);
        placeAt(stepTh(-Math.PI / 2 + 1.1, -340), 2);
        Gm.mode = G.GOLEM_SEEK; Gm.look = 0; Gm.hop = 99;
        let goT = 0;
        for (; goT < 4 && !(Gm.kind === 1 && Gm.mode === G.GOLEM_MOVE); goT += 1 / 60) tick();
        const onWay = Gm.kind === 1 && Gm.mode === G.GOLEM_MOVE && Dr.st[jd] === 2;
        const jW = Gm.jumps;
        Gm.hop = 0; tick();
        const noJumpOnWay = onWay && Gm.jumps === jW && Gm.hop > 0;
        /* 5) 拾いに行く途中でも、浮いたかたまりが衝撃の届く所にあれば跳んで落とし (回収中の圧縮の徹底)、そのまま山へ向かう。
              地面に立たせ、足もとの上の衝撃の届く空中に 1 つだけブロックを置く (どこにもつながらない = 浮いたかたまり) */
        let chunkJump = false, chunkFell = false, chunkOn = false, fc = -1;
        if (onWay){
          const th = Math.atan2(Gm.y, Gm.x), r = (G.surfaceR(th) + 1.5) * G.BS, ux = Math.cos(th), uy = Math.sin(th);
          Gm.x = ux * r; Gm.y = uy * r; Gm.ux = ux; Gm.uy = uy; Gm.h = 0; Gm.vx = Gm.vy = 0;
          const free = c => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!G.isAir(c + dy * G.D + dx)) return false; return true; };
          const fx0 = Gm.x - ux * G.GOLEM_LEG, fy0 = Gm.y - uy * G.GOLEM_LEG, fR = G.golemShock() * 0.8;
          for (let up = 3; up <= 7 && fc < 0; up++) for (let side = 0; side <= 8 && fc < 0; side++) for (const sg of [1, -1]){   // (足もとの上の、まわりがみな空気の所)
            const wx = fx0 + ux * up * G.BS - uy * sg * side * G.BS, wy = fy0 + uy * up * G.BS + ux * sg * side * G.BS;
            const c = G.w2g(wy) * G.D + G.w2g(wx);
            if (Math.hypot(wx - fx0, wy - fy0) < fR && free(c)){ fc = c; break; }
          }
          if (fc >= 0){
            G.golemPut(fc, G.MAT_ID.soil, 5);
            G.gscan.cand[0] = fc; G.gscan.candN = 1;
            const jC0 = Gm.jumps, fl0 = Gm.falls;
            Gm.hop = 0; tick();
            chunkJump = Gm.jumps === jC0 + 1 && Gm.mode === G.GOLEM_JUMP;
            for (let f = 0; f < 60 * 3 && Gm.falls === fl0; f++) tick();
            for (let f = 0; f < 60 * 3 && G.golemFallQ.n; f++) tick();
            chunkFell = Gm.falls > fl0 && !G.cellAlive(fc);
            for (let f = 0; f < 90 && Gm.mode !== G.GOLEM_MOVE; f++) tick();
            chunkOn = Gm.kind === 1 && Gm.mode === G.GOLEM_MOVE;   // (着地したら、そのまま山へ)
          }
        }
        const jumpForChunk = fc >= 0 && chunkJump && chunkFell && chunkOn;
        check(onGround >= 3 && sky && under && noJumpOnWay && jumpForChunk,
          `ゴーレムが跳ぶのは意味があるときだけ (地面に立っていて、衝撃の届く所に砕けるブロックか浮いたかたまりがあるとき): 地表では 16 秒に ${onGround} 回跳び、`
          + `宙を飛んでいる間 (地表 +40)・地中で落とせるかたまりが無いとき (地層 ${layU}) は跳ばない (次に確かめるのは ${G.GOLEM_HOP_WAIT} 秒後)。`
          + `素材を拾いに行く途中は、砕けるブロックだけなら跳ばず、浮いたかたまりが届くときだけ跳んで落とし、そのまま山へ向かう (回収中の圧縮の徹底)`
          + (onGround >= 3 && sky && under && noJumpOnWay && jumpForChunk ? "" : ` (地上 ${onGround}・宙 ${sky}(置ける ${found})・地中 ${under}・回収中 ${noJumpOnWay}(向かっている ${onWay})・かたまりで跳ぶ ${chunkJump}/落ちた ${chunkFell}/山へ ${chunkOn}(置けた ${fc >= 0}))`));
        // e. 掘った穴の底 (地中) に落ちた山も拾いに行く (ユーザーの指示: 全然拾わなかったので、どこに落ちていても拾う)
        let deepLay = 0, deepSec = 0, deepOk = false, deepJump = true;
        if (hole){
          G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
          Gm.mode = G.GOLEM_SEEK; Gm.look = 99;
          const dc = cellOf(3, 1), dx = G.g2w(dc % G.D) + G.BS / 2, dy = G.g2w((dc / G.D) | 0) + G.BS / 2;
          const jj = G.spawnDrop(dx, dy, G.MAT_ID.coal, t - G.GOLEM_DROP_WAIT_MS - 1000, 5);
          Dr.x[jj] = dx; Dr.y[jj] = dy; Dr.vx[jj] = Dr.vy[jj] = 0;
          for (let f = 0; f < 60 * 3 && Dr.st[jj] !== 2; f++) tick();
          deepLay = G.LAYER[G.w2g(Dr.y[jj]) * G.D + G.w2g(Dr.x[jj])];
          { const l = Math.hypot(Dr.x[jj], Dr.y[jj]) || 1, ux = Dr.x[jj] / l, uy = Dr.y[jj] / l;   // (穴の上の外へ 9 ブロック)
            Gm.x = Dr.x[jj] + ux * 9 * G.BS; Gm.y = Dr.y[jj] + uy * 9 * G.BS; Gm.ux = ux; Gm.uy = uy; Gm.h = 0; Gm.mode = G.GOLEM_SEEK; Gm.kind = 0; Gm.going = 0; }
          const g0 = Gm.got, jd0 = Gm.jumps;
          Gm.look = 0;
          for (; deepSec < 40 && Gm.got < g0 + 5; deepSec += 1 / 60) tick();
          deepOk = Gm.got >= g0 + 5 && (S.golem.bag.coal || 0) >= 5;
          deepJump = Gm.jumps === jd0;
        }
        check(hole && deepLay >= 1 && deepOk && deepJump,
          `穴の底 (地層 ${deepLay} = 地中) に落ちた石炭 5 個も、ゴーレムが降りて行って ${deepSec.toFixed(1)} 秒で拾う (地中では跳ばず、吸い寄せるだけ)`
          + (hole && deepOk && deepJump ? "" : ` (穴 ${!!hole}・拾った ${deepOk}・跳ばない ${deepJump})`));
        G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
      }
      // 重さ: つながり調べ (惑星の全部のセル) は 1 フレームに少しずつ
      check(maxMs < 3 && sumMs / Math.max(1, nF - 1) < 0.5, `ゴーレムの更新 (浮いたかたまりのつながり調べを少しずつ) 平均 ${(sumMs / Math.max(1, nF - 1)).toFixed(3)}ms・いちばん重いフレーム ${maxMs.toFixed(2)}ms / フレーム`);
      // 惑星のセーブ: 落としたブロックも残る。落ちている途中のブロックは、読み込むとゴーレムの積み荷になる
      const n0 = Gm.n, soilId = G.MAT_ID.soil;
      Q.n = 1; Q.m[0] = soilId; Q.x0[0] = Gm.x; Q.y0[0] = Gm.y; Q.ux[0] = 0; Q.uy[0] = 1; Q.len[0] = 1e9; Q.s[0] = 0; Q.v[0] = 0; Q.to[0] = 0; Q.hp[0] = 1;
      G.savePlanet(true); G.saveState();
      const B2 = boot(), G2 = B2.G;
      let diff = 0;
      for (let i = 0; i < G.NCELL; i++) if ((G.cellAlive(i) ? G.ORIG[i] : 0) !== (G2.cellAlive(i) ? G2.ORIG[i] : 0)) diff++;
      check(!diff && placed.every(i => G2.cellAlive(i) && G2.MAXHP[i] === G2.cellMaxHp(i, G2.ORIG[i])) && G2.golemBuilt() && G2.golem.n === n0 + 1 && G2.state.golem.bag.soil >= 1 && !Object.keys(G2.state.golem.fall).length,
        `落としたブロックは惑星のセーブに残る (読み込み直すと、どのセルも同じ${diff ? `: ${diff} セル違う` : ""})・落ちている途中のブロックは、読み込むとゴーレムの積み荷 (${G2.golem.n})`);
      // 描く (かがむ・跳ぶ・着地の衝撃・飛ぶ・投げる・落ちているブロック・吸い寄せる素材・積み荷のゲージ)
      Q.len[0] = 200; Q.s[0] = 60;
      p.x = Gm.x; p.y = Gm.y + 150; G.setZoom(1.2);
      G.golemFlyAdd(Gm.x + 80, Gm.y, G.MAT_ID.coal, t - 100);
      Gm.n = 30;
      const d0 = B.calls.n;
      for (const [mode, tt, land] of [[G.GOLEM_JUMP, 0.05, -1e9], [G.GOLEM_JUMP, 0.5, -1e9], [G.GOLEM_LAND, 0.1, t - 120], [G.GOLEM_MOVE, 0, -1e9], [G.GOLEM_THROW, 0.2, -1e9]]){
        Gm.mode = mode; Gm.t = tt; Gm.landAt = land; Gm.h = mode === G.GOLEM_JUMP && tt > 0.3 ? 40 : 0;
        G.drawGolem(t); G.draw(t + 16);
      }
      check(B.calls.n > d0 && !B.calls.bad.length && G.sgGolem.lCg.t1 === "30",
        "ゴーレムを描く (かがむ・跳ぶ・着地の衝撃の輪・飛ぶ・投げる・落ちているブロック・吸い寄せる素材) と積み荷のゲージ (30 / " + cap + ") で NaN なし");
      Q.n = 0; Gm.n = 0; Gm.h = 0; Gm.mode = G.GOLEM_SEEK; S.golem.bag = {};

      /* f. 3 段階の進化 (ユーザーの指示: 1 段階 = 攻撃を覚える・2 段階 = 高速移動・3 段階 = ファンネルが付く。
            初期状態でも、ジャンプの着地の衝撃でわずかにダメージ) */
      {
        G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
        const frag0 = S.frag, cry0 = G.crystal.hp, ruin0 = S.mats.ruin, planetHp = () => { let v = 0; for (let i = 0; i < G.NCELL; i++) if (G.cellAlive(i)) v += G.HP[i]; return v; };
        let fmax = 0, fsum = 0, fn = 0, lands2 = 0, lastL = Gm.landAt;
        const tickT = () => {
          t += 1000 / 60; G.updateDrops(1 / 60, t);
          const a = performance.now(); G.updateGolem(1 / 60, t); const d = performance.now() - a;
          if (fn++ > 0){ fmax = Math.max(fmax, d); fsum += d; }
          if (Gm.landAt !== lastL){ lands2++; lastL = Gm.landAt; }
        };
        const run = sec => { for (let f = 0; f < Math.round(sec * 60); f++) tickT(); };
        // 宇宙基地から離れた地表の上に立たせて、その場から跳ばせる
        const stand = (th = -Math.PI / 2 - 0.5) => {
          const r = (G.surfaceR(th) + 1.5) * G.BS;
          Gm.x = Math.cos(th) * r; Gm.y = Math.sin(th) * r;
          const l = Math.hypot(Gm.x, Gm.y) || 1;
          Gm.ux = Gm.x / l; Gm.uy = Gm.y / l; Gm.vx = Gm.vy = 0;
          Gm.mode = G.GOLEM_SEEK; Gm.kind = 0; Gm.look = 0; Gm.hop = 0; Gm.h = 0; Gm.fi = -1; Gm.idle = 0;   // (kind も戻す: 拾いに行く途中の印のまま跳ぶと、着地しても攻撃に戻らない)
        };
        // 1) 進化なし (Lv1) でも、着地の衝撃で足もとのむき出しのブロックがわずかに削れる
        S.golem.lv = 1;
        stand();
        const shockDmg = G.golemShockDmg(1), hp0 = planetHp(), s0 = Gm.shocks, b0 = G.broken;
        lands2 = 0;
        run(6);
        const hp1 = planetHp(), perLand = Gm.shocks - s0 <= lands2 * G.GOLEM_SHOCK_MAX;
        check(Gm.shocks > s0 && hp1 < hp0 && perLand && shockDmg === Math.max(1, Math.round(G.GOLEM_DMG[0] * G.GOLEM_SHOCK_PCT / 100)) && shockDmg * 3 <= G.golemDmg(1) && shockDmg >= 1,
          `進化なし (Lv1) でも、ジャンプの着地の衝撃で足もとのむき出しのブロックがわずかに削れる (1 回 ${shockDmg} = 威力 ${G.golemDmg(1)} の ${G.GOLEM_SHOCK_PCT}%・近い ${G.GOLEM_SHOCK_MAX} 個まで)。6 秒・着地 ${lands2} 回で ${Gm.shocks - s0} 当てて HP ${(hp0 - hp1).toLocaleString()} 削り・壊した ${G.broken - b0}`);
        // 2) 進化する段 (Lv3・6・9) はフラグメントだけで払う・宇宙基地でだけ
        goBase();
        S.frag = 0; S.mats.ruin = 9999; S.mats.vine = 999;
        const up2 = G.golemUpgrade(), noFrag = !G.golemUpgrade() && G.golemLv() === 2 && G.golemTier() === 0;
        S.frag = G.GOLEM_EVO_FRAG[0];
        leaveBase(); const outside = !G.golemUpgrade();
        goBase();
        const up3 = G.golemUpgrade(), ruinSame = S.mats.ruin === 9999 - G.GOLEM_COST[1].ruin;   // (進化の段は素材を取らない)
        check(up2 && noFrag && outside && up3 && G.golemLv() === 3 && G.golemTier() === 1 && S.frag === 0 && ruinSame,
          `ゴーレムの進化 (Lv${G.GOLEM_TIERS.join("・")}) はフラグメントだけで払い (${G.GOLEM_EVO_FRAG[0].toLocaleString()} → 進化 1「${G.GOLEM_AWK[0].name}」)、宇宙基地でだけ`);
        // 3) 進化 1 = 攻撃を覚える: 足もとのブロックを拳でたたいて壊し、落ちた素材は自分で拾う
        G.dropsClear();
        stand();
        const f0 = Gm.fists, fh0 = Gm.fistHits, br0 = G.broken;
        Gm.fistFar = 0;
        let fly2 = 0;   // (2 つの拳が同時に飛んでいたフレーム)
        for (let f = 0; f < 60 * 8; f++){ tickT(); if (G.golemFists.every(o => o.st)) fly2++; }
        const fa = G.GOLEM_AWK[0];
        // (ユーザーの指示: かなりの広範囲を、拳を飛ばして攻撃する・複数攻撃してよい)
        check(Gm.fists > f0 && G.broken > br0 && G.golemAwk(1) && !G.golemAwk(2) && Gm.fistFar > 6 * G.BS && Gm.fistFar <= fa.range + G.BS
          && Gm.fistHits - fh0 > Gm.fists - f0 && fly2 > 0 && fa.chain >= 1,
          `進化 1「${fa.name}」で攻撃を覚える: 拳を飛ばして まわり ${(fa.range / G.BS).toFixed(0)} ブロックの広い範囲を殴る。8 秒で ${Gm.fists - f0} 発 (いちばん遠い所 ${(Gm.fistFar / G.BS).toFixed(1)} ブロック・`
          + `1 発で着いた所のまわりも = 殴ったブロック ${Gm.fistHits - fh0}・続けて ${fa.chain} か所まで・左右の拳が同時に飛ぶ ${(fly2 / 60).toFixed(1)} 秒)、ブロックを ${G.broken - br0} 個壊した (威力 ${G.golemDmg()}・拾った ${Gm.got})`);
        /* 3b) ブロックの攻撃がメイン (ユーザーの指示): その場に立って攻撃し続け、素材が落ちても攻撃をやめない。
               攻撃を終えたら (GOLEM_WORK_SEC) まわりの素材を拾い、拾う物が無ければ すぐ持って帰る */
        G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
        S.golem.lv = 1;
        const noAtk = !G.golemCanAttack();   // (進化していなければ攻撃は無い = 見回って跳ぶ)
        S.golem.lv = 3;
        stand();
        Gm.workT = 0;   // (前の点検で攻撃していた秒を持ち越さない: 8 秒のうちに GOLEM_WORK_SEC を越えて、拾いに出てしまう)
        const fw = Gm.fists;
        let work = 0, mv = 0;
        for (let f = 0; f < 60 * 8; f++){
          tickT();
          if (Gm.mode === G.GOLEM_WORK || Gm.mode === G.GOLEM_JUMP) work++;
          else if (Gm.mode === G.GOLEM_MOVE) mv++;
        }
        const stays3 = work > mv && Gm.fists > fw && G.golemCanAttack();
        // 素材が落ちても、攻撃をやめない (たたける物が残っている新しい所で)
        G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
        // (たたける物がたくさん残っている所。少ししか無いと 3 秒のうちに砕きつくして次の所へ行ってしまう)
        const hitN = () => {
          const f = G.golemAwk(1), x = Gm.x, y = Gm.y, R = f.range, r = Math.ceil(R / G.BS), cx = G.w2g(x), cy = G.w2g(y);
          let n = 0;
          for (let gy = cy - r; gy <= cy + r; gy++) for (let gx = cx - r; gx <= cx + r; gx++){
            const i = gy * G.D + gx;
            if (!G.blockAlive(gx, gy) || G.LIGHT[i] !== 1) continue;
            const bx = G.g2w(gx), by = G.g2w(gy), qx = Math.min(Math.max(x, bx), bx + G.BS), qy = Math.min(Math.max(y, by), by + G.BS);
            if ((qx - x) ** 2 + (qy - y) ** 2 <= R * R && G.golemCanHit(i, G.golemDmg())) n++;
          }
          return n;
        };
        for (let a = 0.85; a < 2.5; a += 0.07){ stand(-Math.PI / 2 - a); if (G.golemWorkHere() && hitN() >= 6) break; }
        for (let f = 0; f < 120 && Gm.mode !== G.GOLEM_WORK; f++) tickT();   // (攻撃に入ってから素材を落とす: 置いてすぐの跳躍の途中を「やめた」と数えない)
        // (山は石の拳の届く所のすぐ外に置く: 届く所だと、拳が下のブロックを砕いて山が転がり、拾われたように見える)
        const pd = G.golemAwk(1).range + G.golemAwk(1).r + 2 * G.BS;
        const thp = Math.atan2(Gm.y, Gm.x) + pd / ((G.surfaceR(Math.atan2(Gm.y, Gm.x)) + 8) * G.BS), rp = (G.surfaceR(thp) + 8) * G.BS, px = Math.cos(thp) * rp, py = Math.sin(thp) * rp;
        const jp = G.spawnDrop(px, py, G.MAT_ID.coal, t - G.GOLEM_DROP_WAIT_MS - 1000, 9);
        Dr.x[jp] = px; Dr.y[jp] = py; Dr.vx[jp] = Dr.vy[jp] = 0;
        Gm.workT = 0;
        for (let f = 0; f < 60 * 3 && Dr.st[jp] !== 2; f++) tickT();
        let keepT = 0;
        for (; keepT < 2 && Gm.kind === 3 && (Gm.mode === G.GOLEM_WORK || Gm.mode === G.GOLEM_JUMP || Gm.mode === G.GOLEM_LAND); keepT += 1 / 60) tickT();
        const keeps = keepT >= 2 && Dr.st[jp] === 2 && Dr.cnt[jp] === 9;
        // 攻撃を終えたら、まわりの素材を拾って帰る (拾う山は近くに置き直す。上の山は転がって遠くへ行くことがある)
        G.dropsClear();
        const thq = Math.atan2(Gm.y, Gm.x) + 120 / ((G.surfaceR(Math.atan2(Gm.y, Gm.x)) + 3) * G.BS), rq = (G.surfaceR(thq) + 3) * G.BS;
        const jq = G.spawnDrop(Math.cos(thq) * rq, Math.sin(thq) * rq, G.MAT_ID.coal, t - G.GOLEM_DROP_WAIT_MS - 1000, 9);
        Dr.vx[jq] = Dr.vy[jq] = 0;
        Gm.workT = 0;
        for (let f = 0; f < 60 * 3 && Dr.st[jq] !== 2; f++) tickT();
        Gm.workT = G.GOLEM_WORK_SEC;
        const tr0 = Gm.trips;
        let toDrop = 0, toHome = 0;
        // (浮いたかたまりは無いことにする: 回収の間は かたまりを落としてから帰る (上の点検) ので、前の点検で掘った跡にかたまりが多く残ると
        //  惑星じゅうを回って 20 秒では帰らないことがある。ここで見るのは「拾う物が無くなれば帰る」だけ)
        const noChunk = () => { G.gscan.candN = 0; if (G.gscan.phase === 3) G.gscan.wait = 99; };
        noChunk();
        for (; toDrop < 4 && Gm.kind !== 1; toDrop += 1 / 60){ tickT(); noChunk(); }
        for (; toHome < 20 && Gm.mode !== G.GOLEM_HOME && Gm.mode !== G.GOLEM_THROW && Gm.trips === tr0; toHome += 1 / 60){ tickT(); noChunk(); }
        G.gscan.wait = 0;
        const picked = !(Dr.st[jq] === 2 && Dr.cnt[jq] === 9);
        const goesHome = toHome < 20;
        // 積み荷が空で、攻撃しきったら次の所へ移る
        G.dropsClear(); S.golem.bag = {}; Gm.n = 0;
        stand();
        Gm.workT = G.GOLEM_WORK_SEC;
        let moves = 0;
        for (; moves < 3 && Gm.mode !== G.GOLEM_MOVE && Gm.mode !== G.GOLEM_HOME; moves += 1 / 60) tickT();
        const movesOn = Gm.mode === G.GOLEM_MOVE || Gm.mode === G.GOLEM_HOME;
        check(noAtk && stays3 && keeps && toDrop < 4 && picked && goesHome && movesOn,
          `ブロックの攻撃がメイン: その場に立って攻撃する (8 秒のうち 立って攻撃 ${(work / 60).toFixed(1)} 秒・飛んでいる ${(mv / 60).toFixed(1)} 秒・${Gm.fists - fw} 回たたいた)。`
          + `素材が落ちても攻撃をやめず、${G.GOLEM_WORK_SEC} 秒攻撃したら まわりの素材を拾い (${toDrop.toFixed(1)} 秒で向かう)、拾う物が無くなれば ${toHome.toFixed(1)} 秒で持って帰る (進化していなければ攻撃は無く、見回って跳ぶ)`
          + (noAtk && stays3 && keeps && toDrop < 4 && picked && goesHome && movesOn ? "" : ` (進化なしは攻撃なし ${noAtk}・立って攻撃 ${stays3}・攻撃をやめない ${keeps}(${keepT.toFixed(1)})・拾った ${picked}・帰る ${goesHome}・次の所へ ${movesOn})`));
        // 4) 進化 2 = 高速移動: 飛ぶ速さが上がる (同じ所へ飛ぶと遠くまで進む)
        const far = th => { const r = (G.surfaceR(th) + 40) * G.BS; return [Math.cos(th) * r, Math.sin(th) * r]; };
        const dash = lv => {
          S.golem.lv = lv;
          stand();
          const [tx, ty] = far(-Math.PI / 2 + 1.2);
          Gm.mode = G.GOLEM_MOVE; Gm.kind = 0; Gm.tx = tx; Gm.ty = ty; Gm.going = 1; Gm.hop = 99; Gm.look = 99;
          const x0 = Gm.x, y0 = Gm.y;
          for (let f = 0; f < 60; f++){ tickT(); if (Gm.mode !== G.GOLEM_MOVE) break; }
          return Math.hypot(Gm.x - x0, Gm.y - y0);
        };
        const d5 = dash(5), d6 = dash(6);
        check(G.golemTier(6) === 2 && G.golemSpeed(6) === G.GOLEM_SPEED[5] * G.GOLEM_AWK[1].mul && d6 > d5 * 1.5,
          `進化 2「${G.GOLEM_AWK[1].name}」で高速移動 (飛ぶ速さ ×${G.GOLEM_AWK[1].mul}): 1 秒で ${d5.toFixed(0)} → ${d6.toFixed(0)} 進む`);
        // 5) 進化 3 = ファンネル: 本体から離れた砲台が、自分で狙って離れたブロックを撃つ
        S.golem.lv = 8;
        stand();
        run(0.5);
        const none = G.golemFunN() === 0 && G.golemFuns.every(f => !f.on);
        S.golem.lv = 9;
        G.dropsClear();
        // (前の点検で削った所を避けて、たたける物がいちばん多い所に立つ: 削りつくした所ではファンネルが狙う物が無く、1 発も撃たないことがある)
        { let bestA = 0.5, bestN = -1;
          for (let a = 0.5; a < 2.5; a += 0.1){ stand(-Math.PI / 2 - a); const n = hitN(); if (n > bestN){ bestN = n; bestA = a; } }
          stand(-Math.PI / 2 - bestA); }
        const u0 = Gm.funs, br1 = G.broken, s1 = Gm.shocks;
        lands2 = 0; fmax = 0; fsum = 0; fn = 0;   // (重さは、いちばん強い進化 3 を動かしている間だけ計る)
        run(8);
        const fun = G.golemFuns.filter(f => f.on), away = fun.length ? Math.max(...fun.map(f => Math.hypot(f.x - Gm.x, f.y - Gm.y))) : 0;
        check(none && G.golemFunN() === G.GOLEM_AWK[2].n && fun.length === G.GOLEM_AWK[2].n && away > 20 && Gm.funs > u0 && G.broken > br1
          && Gm.shocks - s1 <= lands2 * G.GOLEM_SHOCK_MAX,
          `進化 3「${G.GOLEM_AWK[2].name}」: ${G.GOLEM_AWK[2].n} 基が本体から離れて飛び (${away.toFixed(0)} 離れる)、自分で狙って撃つ (8 秒で ${Gm.funs - u0} 発・威力 ${G.golemFunDmg()} = 本体の ${G.GOLEM_AWK[2].pct}%・壊した ${G.broken - br1} 個)。進化 2 (Lv8) までは飛ばない`);
        // 6) 大水晶は削らない (共鳴を勝手に使わない)・重さ
        check(G.crystal.hp === cry0 && fmax < 3 && fsum / Math.max(1, fn - 1) < 0.5,
          `進化しても大水晶は削らない (共鳴は使わない)・いちばん強い進化 3 でも 平均 ${(fsum / Math.max(1, fn - 1)).toFixed(3)}ms・いちばん重いフレーム ${fmax.toFixed(2)}ms / フレーム`);
        // 7) 描く: 段ごとの絵・拳を振り下ろす・ファンネルの光の筋
        p.x = Gm.x; p.y = Gm.y + 150; G.setZoom(1.2);
        const d0 = B.calls.n, arts = [];
        for (const lv of [1, 3, 6, 9]){
          S.golem.lv = lv;
          Gm.mode = G.GOLEM_SEEK; Gm.t = 0.2; Gm.h = 0; Gm.landAt = -1e9; Gm.fistAt = t - 80;
          G.golemFists.forEach((o, q) => { o.st = q + 1; o.x = Gm.x + 90; o.y = Gm.y + 40 * q; o.tx = Gm.x + 200; o.ty = Gm.y; o.hitAt = t - 60; o.hx = Gm.x + 120; o.hy = Gm.y + 30; });
          for (const f of G.golemFuns) if (f.on){ f.shotAt = t - 60; f.sx = f.x + 60; f.sy = f.y + 30; }
          G.drawGolem(t); G.draw(t + 16);
          arts.push(G.SVG_ASSETS["golem/body" + G.AWK_SUFFIX[G.golemTier()]] ? 1 : 0);
          Gm.mode = G.GOLEM_MOVE; Gm.vx = 300; Gm.vy = -120;   // (進化 2 の残像)
          G.drawGolem(t + 20); G.draw(t + 32);
        }
        check(B.calls.n > d0 && !B.calls.bad.length && arts.every(v => v) && G.golemIconKey(9) === "golem" + G.AWK_SUFFIX[3]
          && G.GOLEM_AWK.every(a => G.golemEvoMeter(9).includes(a.name) && G.golemEvoMeter(9).includes(`<em>${a.desc}</em>`)) && G.golemEvoMeter(9).includes("進化"),
          "進化の段ごとの絵 (胴・腕・タイルのアイコン)・飛んでいる拳と殴った所の輪・ファンネルの光の筋・残像を描いて NaN なし。右パネルの詳細に進化メーターとバッジ 3 つ (名前と小さな解説)");
        // 片づけ (このあとの点検は進化していないゴーレムで)
        S.golem.lv = 1; S.golem.bag = {}; S.frag = frag0; S.mats.ruin = ruin0;
        Gm.n = 0; Gm.fi = -1; Gm.fistAt = -1e9; Gm.mode = G.GOLEM_SEEK; Gm.vx = Gm.vy = 0;
        for (const o of G.golemFists){ o.st = 0; o.tgt = -1; }
        Gm.x = G.GOLEM_HOME_X; Gm.y = G.GOLEM_HOME_Y;
        for (const f of G.golemFuns){ f.on = false; f.target = -1; }
        G.dropsClear();
      }
    }
    for (const k in store) delete store[k];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }

  /* ----- 宝石 (ジェム。ユーザーの指示: 素材を破壊したときに超低確率で手に入り、素材ごとに異なる効果。
       装備画面から メインウェポン・サブウェポン・ボット・ボム・船体 に挿す) -----
     宝石の効果はブロックを壊すので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;
    const B = boot(), G = B.G;
    softPlanet(G);
    B.fire("startBtn", "click", {}); B.step(2);
    const p = G.player, S = G.state, H = G.GEM_HULL;
    const key = (k, down) => B.fire("window", down ? "keydown" : "keyup", { key: k, code: k === " " ? "Space" : "Key" + k.toUpperCase(), target: {}, preventDefault(){} });
    const goBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); };
    const leaveBase = () => { p.x = G.BASE_X + G.BASE_HALF_W + 300; p.y = G.BASE_Y; B.step(15); };
    const clearSock = o => { for (let n = 0; n < G.GEM_SOCKETS; n++) G.gemTake(o, n); };
    const ptr = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 7, clientX: x, clientY: 0, preventDefault(){} }, extra));
    G.dropsClear();

    // a. 出方: 運によらず、その素材を every 個ほど掘るごとに必ず 1 つ (出るタイミングだけ ±GEM_JITTER でばらす)
    {
      S.gems = {}; S.socket = {}; S.gemDig = {}; G.gemLoad();
      const g = G.GEMS.soil, need = G.gemNeed(g), lo = Math.ceil(need * (1 - G.GEM_JITTER)), hi = Math.ceil(need * (1 + G.GEM_JITTER)), at = [];
      for (let r = 0; r < 3; r++){
        const n0 = G.gem.rolled;
        let i = 0;
        while (G.gem.rolled === n0 && i < hi + 10){ i++; G.gemRoll(G.MAT_ID.soil, p.x, p.y, B.now()); }
        at.push(i);
      }
      G.dropsClear();
      check(at.every(v => v >= lo && v <= hi), `宝石は運によらない: 土を ${at.join(" / ")} 個壊すごとに 1 つ (${need.toLocaleString()} 個ごと・${lo.toLocaleString()}〜${hi.toLocaleString()} 個目までには必ず)`);
      const every = G.GEM_KEYS.map(k => G.GEMS[k].every);
      const miss = G.GEM_KEYS.filter(k => {
        S.gemDig = {};
        const n0 = G.gem.rolled, h = Math.ceil(G.gemNeed(G.GEMS[k]) * (1 + G.GEM_JITTER));
        for (let i = 0; i < h && G.gem.rolled === n0; i++) G.gemRoll(G.MAT_ID[k], p.x, p.y, B.now());
        return G.gem.rolled === n0;
      });
      G.dropsClear();
      check(!miss.length, miss.length ? `出ない宝石: ${miss.join("・")}` : `${G.GEM_KEYS.length} 種とも、その素材を掘りつづければ必ず出る (${Math.min(...every).toLocaleString()}〜${Math.max(...every).toLocaleString()} 個ごと)`);
    }

    // b. 拾う: 宝石は積み荷ではなく持ち物 (state.gems) に入る。積載量を使わない・耐久が尽きても落とさない
    {
      S.gems = {}; S.gemDig = {}; S.cargo = { stone: G.cargoCap() }; G.cargoRecount(); G.dropsClear();
      leaveBase();
      const gd = G.spawnGemDrop(p.x, p.y, G.GEMS.soil.i, B.now());
      let got = 0;
      for (let f = 0; f < 60 * 8 && !got; f++){ p.x = G.drops.x[gd]; p.y = G.drops.y[gd] + 20; B.step(1); got = G.gemHave("soil"); }
      check(got === 1 && G.cargo.n === G.cargoCap(), "飛び散った宝石を拾うと持ち物に入る (積み荷が満杯でも拾える・積載量を使わない)");
      S.hp = 0;
      B.step(60 * (G.RESCUE_SEC + 2));
      check(G.gemHave("soil") === 1 && G.cargo.n < G.cargoCap(), "耐久が尽きて積み荷を落としても、宝石は落とさない");
      S.cargo = {}; G.cargoRecount(); G.dropsClear(); S.hp = G.shipMaxHp();
    }

    // c. ソケット: 装備は覚醒の数で・船体は船体の段で 1 つずつ開く。宝石は部位専用で、同じ装備に同じ宝石は 1 つまで
    {
      S.gems = {}; S.socket = {}; G.gemLoad();
      const k = "blade_leaf", e = G.EQUIPS[k];
      S.owned[k] = true; S.wlv[k] = 1; S.hullLv = 1; G.equipItem(k); G.gemApply();
      S.gems.leaves = 1; S.gems.clay = 1;
      const open0 = G.gemSlots(k), hull0 = G.gemSlots(H), no = !G.gemPut("leaves", k, 0);
      S.wlv[k] = G.AWAKE_EVERY * G.GEM_AWAKE_AT[0];
      const open1 = G.gemSlots(k);
      S.wlv[k] = G.AWAKE_EVERY * G.GEM_AWAKE_AT[G.GEM_SOCKETS - 1];
      S.hullLv = G.GEM_HULL_LV[G.GEM_SOCKETS - 1];
      check(open0 === 0 && hull0 === 0 && no && open1 === 1 && G.gemSlots(k) === G.GEM_SOCKETS && G.gemSlots(H) === G.GEM_SOCKETS
        && G.gemSlotNeed(k, 1).includes(G.awakeWord(e)) && G.gemSlotNeed(H, 1).includes("船体"),
        `ソケットは育てると開く: 装備は${G.awakeWord(e)} ${G.GEM_AWAKE_AT.join("・")} 回目・船体は Lv${G.GEM_HULL_LV.join("・")} で 1 つずつ (${G.GEM_SOCKETS} つまで。開いていないソケットには挿せない)`);
      const put = G.gemPut("leaves", k, 0), bad = !G.gemPut("clay", k, 1), dup = !G.gemPut("leaves", k, 1), fits = G.gemFits("clay", H) && !G.gemFits("clay", k);
      check(put && bad && dup && fits && G.gemFree("leaves") === 0 && G.gemSocket(k)[0] === "leaves",
        "宝石は部位専用 (両翼の宝石は両翼にだけ・機体の宝石は船体にだけ)・同じ装備に同じ宝石は 1 つまで・持っている数より多くは挿せない");
      // 宝石は装備そのものに挿す (機体ではない): 外しても・付け替えても一緒に動く
      G.unequipSlot("wing");
      const kept = G.gemSocket(k)[0] === "leaves";
      G.equipItem(k);
      check(kept && G.gemSocket(k)[0] === "leaves" && G.gemTake(k, 0) && !G.gemSocket(k)[0] && G.gemFree("leaves") === 1,
        "宝石は装備そのものに挿すので、付け替えても一緒に動く。外すと持ち物に戻る");
    }

    // d. 装備画面の宝石 (ui/gem.js): 持っていない間は出さない・選んでいる装備のソケット 3 つ・倉庫の「宝石」のタブ・ドラッグとタップで挿す / 外す / 移す
    {
      const k = "blade_leaf";
      S.gems = {}; S.socket = {}; G.gemLoad();
      G.setEquipModal(true, "main", "wing");
      const off = B.els.gemWrap.hidden && !(B.els.eqmTabs._h || "").includes('data-tab="gem"');
      S.gems.leaves = 1; S.gems.clay = 1;
      G.renderEquipModal();
      const socks = B.els.gemWrap._h || "";
      check(off && !B.els.gemWrap.hidden && socks.includes(`data-own="${k}"`) && socks.includes('#s_ui_socket"') && (B.els.eqmTabs._h || "").includes('data-tab="gem"')
        && G.gemTargets().includes(k) && G.gemTargets().includes(H),
        "装備画面の宝石: 持っていない間は出ない。持つと 選んでいる装備のソケット 3 つと、倉庫に「宝石」のタブが出る");
      B.fire("eqmTabs", "click", { target: fakeEl("[data-tab]", { tab: "gem" }) });
      const shelf = B.els.eqmInv._html || "";
      B.fire("eqmChips", "click", { target: fakeEl("[data-chip]", { chip: "all" }) });
      const shelfAll = B.els.eqmInv._html || "";
      check(G.eqmTab === "gem" && shelf.includes('data-gkey="leaves"') && !shelf.includes('data-gkey="clay"') && /class="gmi p-wing fit[^"]*" data-gkey="leaves"/.test(shelf)
        && shelfAll.includes('data-gkey="clay"') && !/class="gmi p-hull fit/.test(shelfAll),
        "倉庫の宝石のタブ: 選んでいる受け口の部位の宝石が光って並ぶ (「全部」でほかの部位も。合わないものは光らない)");
      // タップ: 宝石 → 選んでいる装備の空きへ / 挿してあるソケット → 外す
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) }); ptr("pointerup", 0);
      const tapIn = G.gemSocket(k)[0] === "leaves" && (B.els.gemNote._html || "").includes(G.GEMS.leaves.name);
      ptr("pointerdown", 0, { target: fakeEl(".gs", { own: k, n: "0" }) }); ptr("pointerup", 0);
      const tapOut = !G.gemSocket(k)[0] && G.gemFree("leaves") === 1;
      check(tapIn && tapOut, "タップで挿す (選んでいる装備の空きへ・札に効果) ・ 挿してあるソケットをタップで外す");
      // 合わない装備を選んでいても、見ている機体の合う装備の空きへ挿して、その装備を選ぶ
      G.eqmSetFocus("nose"); G.renderEquipModal();
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) }); ptr("pointerup", 0);
      check(G.gemSocket(k)[0] === "leaves" && G.eqmFocus === "wing", "選んでいる装備に合わない宝石を押すと、見ている機体の合う装備へ挿し、その装備を選ぶ");
      G.gemTake(k, 0);
      // 空きのソケットを押すと、倉庫が宝石になって合う宝石が光る (次に押した宝石がそこへ)
      G.eqmSetFocus("wing"); B.fire("eqmTabs", "click", { target: fakeEl("[data-tab]", { tab: "eq" }) });
      ptr("pointerdown", 0, { target: fakeEl(".gs", { own: k, n: "1" }) }); ptr("pointerup", 0);
      const lit = G.eqmTab === "gem" && /class="gmi p-wing fit pick/.test(B.els.eqmInv._html || "") && (B.els.gemWrap._h || "").includes(" sel");
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) }); ptr("pointerup", 0);
      check(lit && G.gemSocket(k)[1] === "leaves", "空きのソケットを押すと倉庫が宝石になって合う宝石が光り、押した宝石がそのソケットへ入る");
      G.gemTake(k, 1);
      // ドラッグ: 宝石 → ソケット で挿す / ソケット → 倉庫 で外す / 宝石 → 機体の受け口 (その装備の空き)
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) });
      hitUnderPointer = fakeEl(".gs", { own: k, n: "1" });
      ptr("pointermove", 40);
      const overLit = (B.els.gemWrap._h || "").includes(" over");
      ptr("pointerup", 40);
      const dragIn = G.gemSocket(k)[1] === "leaves";
      ptr("pointerdown", 0, { target: fakeEl(".gs", { own: k, n: "1" }) });
      hitUnderPointer = fakeEl(".eqm-store", {});
      ptr("pointermove", 40); ptr("pointerup", 40);
      const dragOut = !G.gemSocket(k)[1] && G.gemFree("leaves") === 1;
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) });
      hitUnderPointer = fakeEl(".socket", { slot: "wing" });
      ptr("pointermove", 40); ptr("pointerup", 40);
      hitUnderPointer = null;
      check(overLit && dragIn && dragOut && G.gemSocket(k)[0] === "leaves", "ドラッグでソケットに落として挿す (乗せると光る) ・ 倉庫へ出して外す ・ 機体の受け口に落とすとその装備の空きへ");
      // ほかの装備に挿してある宝石を押すと、ここへ移す (余りが無くても)
      G.gemTake(k, 0);
      const moved = (() => { S.socket.gun_sand = ["leaves", "", ""]; G.gemApply(); return G.gemFree("leaves") === 0; })();
      G.eqmSetFocus("wing"); G.renderEquipModal();
      ptr("pointerdown", 0, { target: fakeEl(".gmi", { gkey: "leaves" }) }); ptr("pointerup", 0);
      check(moved && G.gemSocket(k)[0] === "leaves" && !(G.gemSocket("gun_sand") || [])[0], "ほかの装備に挿してある宝石を押すと、外してここへ移す (宝石が迷子にならない)");
      delete S.socket.gun_sand; G.gemApply(); G.gemTake(k, 0);
      // 機体 (船体) の宝石は、機体の胴を押して選ぶ
      ptr("pointerdown", 0, { target: fakeEl(".hullhit", {}) }); ptr("pointerup", 0);
      check(G.eqmFocus === H && (B.els.gemWrap._h || "").includes(`data-own="${H}"`) && G.eqmTab === "gem", "機体の胴を押すと、機体の宝石のソケットと宝石のタブになる");
      // まだ開いていないソケットには挿せない (札に開く条件)
      G.eqmSetFocus("wing");
      S.wlv[k] = 1; G.gemApply(); G.renderEquipModal();
      ptr("pointerdown", 0, { target: fakeEl(".gs", { own: k, n: "0" }) }); ptr("pointerup", 0);
      const note = B.els.gemNote._html || "";
      check(!G.gemSocket(k)[0] && note.includes(G.gemSlotNeed(k, 0)) && (B.els.gemWrap._h || "").includes("#s_ui_socket_lock"),
        "まだ開いていないソケットには挿せず、開く条件が札に出る");
      S.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); G.gemApply();
      G.setEquipModal(false);
      // 強化の画面の詳細にも同じ点の段 (押すと装備画面のその装備へ)
      const row = G.gemSockRow(k, true);
      check(row.includes("data-gown=") && row.includes("#s_ui_socket") && !G.gemSockRow(k, false), "強化の詳細にも宝石の点の段が出る (まだ持っていないものには出さない)");
      B.fire("tabBody", "click", { target: fakeEl("[data-gown]", { gown: k }) });
      check(G.equipOpen && G.eqmFocus === "wing" && G.eqmTab === "gem", "強化の詳細の宝石の点を押すと、装備画面でその装備が選ばれ、宝石のタブが開く");
      G.setEquipModal(false);
    }

    // e. 効果: 29 種とも、挿した部位でそれぞれの絵のある攻撃が出る (ソケットは 3 つなので、何回かに分けて挿す)
    {
      const PASSIVE = ["iron", "clay", "wood", "mud", "core", "iris"];   // 攻撃のほかに、数字でも効く宝石 (機体)
      const want = { nose: "drill_starter", wing: "blade_leaf", bot: "bot_cloud", bomb: "bomb_soil" };
      S.gems = {}; S.socket = {}; S.gemDig = {};
      for (const q of G.GEM_KEYS) S.gems[q] = 1;
      S.hullLv = G.GEM_HULL_LV[G.GEM_SOCKETS - 1];
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);
      for (const sl in want){ const q = want[sl]; S.owned[q] = true; S.wlv[q] = G.weaponMaxLv(G.EQUIPS[q]); G.equipItem(q); }
      G.gemLoad();
      const byPart = {};
      for (const q of G.GEM_KEYS) (byPart[G.GEMS[q].part] = byPart[G.GEMS[q].part] || []).push(q);
      const rounds = Math.max(...Object.keys(byPart).map(pt => Math.ceil(byPart[pt].length / G.GEM_SOCKETS)));
      const t0 = performance.now();
      // 部位ごとに宝石 (list) を挿して 12 秒掘る (掘る → 高速移動で掘る → 止まる: 噴射の火・止まると戻る宝石のため)
      const round = list => {
        for (const pt in byPart){
          const o = pt === "hull" ? H : want[pt];
          clearSock(o);
          list.filter(q => G.GEMS[q].part === pt).slice(0, G.GEM_SOCKETS).forEach((q, n) => G.gemPut(q, o, n));
        }
        goBase(); S.hp = G.shipMaxHp();
        let ph = -1;
        for (let f = 0; f < 60 * 12; f++){
          const q = Math.floor(f / 90) % 3;
          if (q !== ph){ key("s", q !== 2); key(" ", q === 1); ph = q; }
          if (f % 30 === 0) S.hp = G.shipMaxHp();
          B.step(1);
        }
        key("s", false); key(" ", false);
      };
      for (let r = 0; r < rounds; r++) round(Object.values(byPart).flatMap(L => L.slice(r * G.GEM_SOCKETS, (r + 1) * G.GEM_SOCKETS)));
      // 運で出る宝石 (氷結晶 = 当たるたびに 10% …) は、12 秒で 1 度も出ないことがある: 出なかったものだけ、もう 1 回試す
      const late = G.GEM_KEYS.filter(q => !G.gem.fired[G.GEMS[q].i]);
      if (late.length) round(late);
      const ms = performance.now() - t0;
      /* 機体の宝石: 体当たりはブロックに触れている間・噴射の火は高速移動している間に効く。
         武器は道を開けてしまうので外して、地中のブロックに囲まれた所で見る */
      {
        clearSock(H); G.gemPut("stone", H, 0); G.gemPut("coal", H, 1);
        for (const q of G.SLOT_KEYS) G.unequipSlot(q);
        let ci = -1;   // 地中 (海面より下) で、まわりもブロックのセル。空の雲ではないこと
        for (let i = G.D + 1; i < G.NCELL - G.D - 1 && ci < 0; i++){
          if (!G.cellAlive(i) || !G.cellAlive(i - 1) || !G.cellAlive(i + 1) || !G.cellAlive(i - G.D) || !G.cellAlive(i + G.D)) continue;
          if (Math.hypot(i % G.D - G.GC + 0.5, ((i / G.D) | 0) - G.GC + 0.5) < G.SEA - 3) ci = i;
        }
        const st0 = G.gem.fired[G.GEMS.stone.i], co0 = G.gem.fired[G.GEMS.coal.i], br0 = G.broken;
        p.x = G.g2w(ci % G.D) + G.BS / 2; p.y = G.g2w((ci / G.D) | 0) + G.BS / 2;
        B.step(2);
        const x0 = p.x, y0 = p.y;
        for (let f = 0; f < 60 * 5; f++){
          if (f % 20 === 0) S.hp = G.shipMaxHp();
          if (f === 60 * 2){ key("a", true); key(" ", true); }   // 2 秒めから、壁に押しつけて高速移動 (噴射の火)
          B.step(1);
        }
        key("a", false); key(" ", false);
        const ram = G.gem.fired[G.GEMS.stone.i] - st0, flame = G.gem.fired[G.GEMS.coal.i] - co0;
        check(ram > 0 && flame > 0 && G.broken > br0,
          `機体の宝石: 地中のブロックに囲まれていると、体当たりで ${ram} 回・高速移動の噴射の火で ${flame} 回 削る (壊した ${G.broken - br0} 個・動いた ${Math.hypot(p.x - x0, p.y - y0).toFixed(0)})`);
      }
      const dead = G.GEM_KEYS.filter(q => !G.gem.fired[G.GEMS[q].i]);
      check(!dead.length, dead.length ? `効果が出なかった宝石: ${dead.map(q => G.GEMS[q].name).join("・")}`
        : `挿した ${G.GEM_KEYS.length} 種の宝石の攻撃がどれも出る (${rounds} 回に分けて ${(rounds * 12)} 秒・当てた ${G.gem.hits.toLocaleString()} 回・弾 ${G.gem.shots.toLocaleString()}・残るもの ${G.gem.zones}・魔法陣 ${G.gem.casts}・${(ms / (rounds * 720)).toFixed(3)}ms / フレーム)`);
      // 古代晶: 1 回の出撃に 1 度だけ、耐久が尽きても救難にならずに耐える
      clearSock(H); G.gemPut("ruin", H, 0);
      goBase();              // (入港すると古代の守りがまた使える)
      const w0 = G.gem.wards;
      leaveBase(); S.hp = 1;
      B.step(60 * 4);
      const kept = !G.rescue.on && S.hp > 0 && G.gem.wards === w0 + 1, hpKept = S.hp;
      S.hp = 0; B.step(30);
      check(kept && G.rescue.on, `古代晶: 耐久が尽きても 1 度だけ耐える (守り ${G.gem.wards - w0} 回・耐えたあとの耐久 ${hpKept})。同じ出撃の 2 度目は救難になる`);
      B.step(60 * (G.RESCUE_SEC + 2));
      // 数字で効く宝石 (機体): 挿すと表の数字が変わる
      clearSock(H);
      const e0 = G.EQUIPS.drill_starter, base0 = [G.weaponDmg(e0), G.shipMaxHp(), G.cargoCap(), G.dropPct(), G.fragYield(), G.gemNeed(G.GEMS.soil)], v = {};
      for (const q of PASSIVE){ clearSock(H); G.gemPut(q, H, 0); v[q] = [G.weaponDmg(e0), G.shipMaxHp(), G.cargoCap(), G.dropPct(), G.fragYield(), G.gemNeed(G.GEMS.soil)]; }
      clearSock(H);
      check(v.iron[0] === base0[0] + G.GEMS.iron.add && v.clay[1] > base0[1] && v.wood[2] > base0[2] && v.mud[3] < base0[3] && v.core[4] === base0[4] + G.GEMS.core.frag && v.iris[5] < base0[5],
        `機体の宝石は数字で効く: 威力 ${base0[0]} → ${v.iron[0]}・耐久の上限 ${base0[1]} → ${v.clay[1]}・積載量 ${base0[2]} → ${v.wood[2]}・落とす積み荷 ${base0[3]}% → ${v.mud[3]}%・フラグメント ${base0[4]} → ${v.core[4]}・宝石が出る間かく ${base0[5].toLocaleString()} → ${v.iris[5].toLocaleString()}`);
    }

    // f. 宇宙基地では宝石の効果を出さない (大水晶を勝手に削って共鳴を使わない)
    {
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);
      G.equipItem("drill_starter"); G.equipItem("blade_leaf");
      for (const o of [H, "drill_starter", "blade_leaf"]) clearSock(o);
      G.gemPut("gravel", "drill_starter", 0); G.gemPut("leaves", "blade_leaf", 0);
      G.gemPut("stone", H, 0); G.gemPut("coal", H, 1);
      G.bombsClear(); G.dropsClear();
      goBase();
      S.crystalHp = G.CRYSTAL_HP; S.fragCharge = G.FRAG_CHARGE_MAX; S.hp = G.shipMaxHp();
      const hit0 = G.gem.hits;
      B.step(60 * 3);
      check(S.crystalHp === G.CRYSTAL_HP && S.fragCharge === G.FRAG_CHARGE_MAX && G.gem.hits === hit0,
        "入港中は宝石の効果を出さない (大水晶を削らない・共鳴を勝手に使わない)");
    }

    // g. 保存: 持っている宝石と挿してあるソケットは残る。読み込めない組み合わせ (持っていない・部位が合わない) は外す
    {
      for (const o of [H, "drill_starter", "blade_leaf"]) clearSock(o);
      S.gems = { leaves: 1, clay: 1, soil: 1 };
      G.gemPut("leaves", "blade_leaf", 0); G.gemPut("clay", H, 0);
      S.socket.bomb_soil = ["soil", "leaves", ""];   // (部位の合わない宝石を混ぜる)
      G.saveState();
      const B2 = boot(); B2.step(1);
      const G2 = B2.G;
      check(G2.gemHave("leaves") === 1 && G2.gemSocket("blade_leaf")[0] === "leaves" && G2.gemSocket(H)[0] === "clay"
        && G2.gemSocket("bomb_soil")[0] === "soil" && G2.gemSocket("bomb_soil")[1] === "",
        "持っている宝石と挿してあるソケットは保存して読み込んでも残る (部位の合わない宝石は外れる)");
    }
    // i. 手に入れるほど強くなる (ユーザーの指示): 持っている数がそのまま ★ (種類ごと)。挿してある同じ宝石は全部強くなる・使って減らない
    {
      for (const o of [H, "drill_starter", "blade_leaf"]) clearSock(o);
      S.gems = { leaves: 1 }; S.gemStar = {}; G.gemLoad();
      const k = "blade_leaf", g = G.GEMS.leaves, pct = [g.pct], info1 = G.gemInfo(g);
      G.gemPut("leaves", k, 0);
      const n0 = G.ggEl.n;
      for (let q = 2; q <= G.GEM_STAR_MAX + 1; q++){ G.gemGot(g.i, 1, p.x, p.y, B.now()); pct.push(g.pct); }   // (★ の上限を超えても数は増える)
      const up = (B.els.ggInfo._text || "").includes("に強化") === false && G.ggEl.n > n0;   // (上限を超えた 1 つは ★ が上がらない)
      const stars = G.gemStar("leaves") === G.GEM_STAR_MAX && G.gemHave("leaves") === G.GEM_STAR_MAX + 1 && G.gemSocket(k)[0] === "leaves";
      const grow = pct.slice(0, G.GEM_STAR_MAX).every((v, q) => !q || v > pct[q - 1]) && pct[G.GEM_STAR_MAX] === pct[G.GEM_STAR_MAX - 1];
      // ★ の数字の表: どの宝石も ★ ごとに数字が良くなる
      const bad = G.GEM_KEYS.filter(q => { const x = G.GEMS[q]; if (!x.star || !Object.keys(x.star).length) return true;
        return Object.keys(x.star).some(f => { const v = [x.base[f], ...x.star[f]]; return v.length !== G.GEM_STAR_MAX || !v.every(Number.isFinite) || v.some((y, i) => i && !(y > v[i - 1])); }); });
      // 2 つ目を手に入れると札に「★★ に強化」
      S.gems = { sand: 1 }; G.gemApply();
      G.gemGot(G.GEMS.sand.i, 1, p.x, p.y, B.now());
      const card = (B.els.ggInfo._text || "").includes("★★ に強化") && (B.els.ggName._text || "").includes("★★");
      // 前の形 (磨いて減らした) のセーブは、使った宝石を戻す
      S.gems = { leaves: 1 }; S.gemStar = { leaves: 3 }; G.gemLoad();
      const back = G.gemHave("leaves") === 3 && G.gemStar("leaves") === 3 && !Object.keys(S.gemStar).length;
      G.saveState();
      const B2 = boot(); B2.step(1);
      check(stars && grow && up && card && back && !bad.length && G.gemInfo(g) !== info1 && B2.G.gemStar("leaves") === 3 && B2.G.GEMS.leaves.pct === G.GEMS.leaves.pct,
        bad.length ? `★ の数字がおかしい宝石: ${bad.join("・")}` : `手に入れるほど強くなる: 持っている数が ★ (★1〜★${G.GEM_STAR_MAX}。翠葉晶 威力 ${pct.slice(0, G.GEM_STAR_MAX).join("% → ")}%)・挿してある宝石もそのまま強くなる・★ が上がると札に「に強化」・前の「磨く」で使った宝石は戻る・保存して残る (stars ${stars} grow ${grow} up ${up} card ${card} back ${back})`);
      S.gems = {}; G.gemLoad();
    }
    /* h. 手に入れたときの豪華な演出 (ユーザーの指示) と、素材の画面の宝石の一覧 (ユーザーの指示: 右上の素材ボタンから) */
    {
      S.gems = {}; S.socket = {}; S.gemDig = {}; G.gemLoad(); G.gemClear(); G.dropsClear();
      leaveBase();
      // 出た瞬間: 演出のリングに入り、キャンバスに描ける (光の球・光条・きらめき・輪・大きな宝石)
      const bn0 = G.gem.born;
      S.gemDig.soil = Math.ceil(G.gemNeed(G.GEMS.soil) * (1 + G.GEM_JITTER)) - 1;   // (次の 1 個で必ず出る所まで掘った)
      G.gemRoll(G.MAT_ID.soil, p.x + 40, p.y, B.now());
      const born = G.gem.born > bn0, at = G.gemBorns.at[(G.gemBorns.head - 1 + G.GEM_BORN_MAX) % G.GEM_BORN_MAX];
      let drew = 0;
      for (const t of [0, 120, 600, 1200]){ const c = B.calls.n; G.draw(at + t); drew += B.calls.n - c; }
      const d1 = B.calls.n; G.drawGemBorn(at + 300); const only = B.calls.n - d1;   // 演出だけの描画命令
      check(born && only > 12 && drew > only && !B.calls.bad.length && G.GEM_BORN_MAX >= 2,
        `宝石が出ると豪華な演出 (光の球・回る光条・きらめき・走る輪・大きな宝石で 描画命令 ${only} 回・NaN なし)`);
      // 「演出を控えめにする」では光条ときらめきを出さない (軽くなる・落ちない)
      S.fxLow = true;
      const l0 = B.calls.n; G.drawGemBorn(at + 300); const lowN = B.calls.n - l0;
      S.fxLow = false;
      check(lowN > 0 && lowN < only && !B.calls.bad.length, `「演出を控えめにする」では光の球と輪だけ (描画命令 ${only} → ${lowN} 回)`);
      // 拾った瞬間: 画面のまん中の札 (名前・部位・解説・数字)
      G.dropsClear();
      const n0 = G.ggEl.n;
      G.gemGot(G.GEMS.coral.i, 1, p.x, p.y, B.now());
      const card = G.ggEl.card, nm = B.els.ggName, pt = B.els.ggPart, art = B.els.ggArt._html || "";
      check(G.ggEl.n === n0 + 1 && G.ggEl.last === "coral" && nm._text === G.GEMS.coral.name && pt._text === G.GEM_PART_NAME.wing
        && art.includes("#s_gem_coral") && /\bgg-card (a|b)\b/.test(card.className || ""),
        `宝石を手に入れると画面のまん中に札 (絵・名前「${G.GEMS.coral.name}」・部位・解説・数字。3 秒で消える)`);
      // 素材の画面: 持っていない間は宝石のタブを出さない
      S.gems = {}; S.socket = {}; G.gemLoad();
      G.setMatsModal(true);
      S.swords = {}; S.swordOn = {}; G.swordLoad();   // (掘っている間に激レア鉱石の剣を拾っていることがある: 剣のタブも出さない)
      G.renderMatsModal();
      const tabOff = B.els.mtmTabs.hidden;
      S.gems = { coral: 2, soil: 1 }; G.gemLoad();
      G.renderMatsModal();
      const bodyMat = B.els.mtmBody._html || "", tabOn = !B.els.mtmTabs.hidden;
      // 宝石のタブへ
      B.fire("mtmTabs", "click", { target: fakeEl("[data-mtab]", { mtab: "gem" }) });
      const bodyGem = B.els.mtmBody._html || "";
      const seen = G.GEM_KEYS.filter(k => bodyGem.includes("#s_gem_" + k)).length;
      check(tabOff && tabOn && bodyMat.includes("#s_mat_soil") && G.matsTab === "gem" && seen === G.GEM_KEYS.length
        && bodyGem.includes(G.GEMS.coral.name) && bodyGem.includes("×2") && bodyGem.includes("？？？")
        && G.GEM_PARTS.every(q => bodyGem.includes(G.GEM_PART_NAME[q])),
        `素材の画面の「宝石」のタブ: 手に入れた宝石は 絵・名前・解説・数字と持っている数、ほかは影と？？？ (${G.GEM_KEYS.length} 種・部位ごとに ${G.GEM_PARTS.length} 段)`);
      // 挿してある数も出る。素材のタブへ戻せる
      S.owned.boom_coral = true; S.wlv.boom_coral = G.weaponMaxLv(G.EQUIPS.boom_coral); G.gemApply();
      const put = G.gemPut("coral", "boom_coral", 0);
      G.renderMatsModal();
      const used = (B.els.mtmBody._html || "").includes("#s_ui_socket");
      B.fire("mtmTabs", "click", { target: fakeEl("[data-mtab]", { mtab: "mat" }) });
      const back = G.matsTab === "mat" && (B.els.mtmBody._html || "").includes("#s_mat_soil");
      G.setMatsModal(false);
      check(put && used && back, "挿してある宝石には印が付く ・ タブで素材の一覧に戻れる");
      delete S.owned.boom_coral; delete S.wlv.boom_coral;
      S.gems = {}; S.socket = {}; G.gemLoad(); G.gemClear(); G.dropsClear();
    }

    for (const q in store) delete store[q];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }

  /* ----- 四隅の星と専用強化のショップ (ユーザーの指示: はじまりの星のまわりの ななめ 4 か所に小さな星。どれも新しい素材 2 種。
       星を壊しつくすとショップが建ち、その枠の装備の専用強化 (覚醒とは別の向きの効果) を Lv1〜5 まで、フラグメント + その星の素材で買える) -----
     星を壊すので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;
    const B = boot(), G = B.G;
    softPlanet(G);
    B.fire("startBtn", "click", {}); B.step(2);
    const p = G.player, S = G.state;
    const key = (k, down) => B.fire("window", down ? "keydown" : "keyup", { key: k, code: k === " " ? "Space" : "Key" + k.toUpperCase(), target: {}, preventDefault(){} });
    const goBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); };
    G.dropsClear();

    // a. 星: 4 つ・それぞれ素材 2 種だけ・数は値段から決めたとおり (どの素材も専用強化で 7 割ほど使う)・惑星から離れている
    {
      const bad = [];
      G.CORNERS.forEach((C, k) => {
        const cells = G.CORNER_CELLS[k], need = G.cornerNeed(k), sh = G.MAT_ID[C.shell], co = G.MAT_ID[C.core];
        if (!cells || cells.length !== need.shell + need.core) bad.push(`${C.name}のブロックの数`);
        else if ([...cells].some(i => G.ORIG[i] !== sh && G.ORIG[i] !== co)) bad.push(`${C.name}にほかの素材`);
        if (G.MAT_LEFT[sh] !== need.shell || G.MAT_LEFT[co] !== need.core) bad.push(`${C.name}の素材の数 (${G.MAT_LEFT[sh]}・${G.MAT_LEFT[co]})`);
        if (Math.hypot(G.cornerCX(k), G.cornerCY(k)) < G.WORLD_R * 0.3) bad.push(`${C.name}が惑星に近い`);
        if (G.cornerNear(G.cornerCX(k) + 30, G.cornerCY(k) - 30) !== k || G.cornerNear(0, 0) !== -1) bad.push(`${C.name}の重力の範囲`);
        if (C.keys.some(q => G.EQUIPS[q].slot !== C.slot && !(C.slot === "bot" && G.EQUIPS[q].kind === "bot"))) bad.push(`${C.name}の売り物の枠`);
      });
      const all = G.CORNERS.flatMap(C => C.keys);
      if (all.length !== 30 || new Set(all).size !== 30 || all.some(q => !G.CX[q])) bad.push("専用強化は 30 の装備に 1 つずつ");
      const desc = new Set(G.CX_KEYS.map(q => G.CX[q].desc)), name = new Set(G.CX_KEYS.map(q => G.CX[q].name));
      if (desc.size !== 30 || name.size !== 30) bad.push("専用強化の名前と解説はどれも別");
      G.CX_KEYS.forEach(q => { if (!G.SVG_ASSETS["cx/" + q]) bad.push(`専用強化の絵 cx/${q}`); if (G.CX[q].desc.length > 12) bad.push(`解説が長い: ${G.CX[q].desc}`); });
      for (const s of ["nose", "wing", "bot", "bomb"]) if (!G.SVG_ASSETS["cx/shop_" + s]) bad.push(`ショップの絵 cx/shop_${s}`);
      check(!bad.length, bad.length ? `四隅の星: ${bad.join("・")}` : `四隅の星 4 つ (${G.CORNERS.map(C => C.name + " " + G.CORNER_CELLS[G.CORNERS.indexOf(C)].length).join("・")} ブロック)・専用強化 30 個の名前と解説と絵がそろっている`);
    }

    // b. 落とし物は四隅の星の近くでは その星へ落ちて止まる
    {
      G.dropsClear();
      const k = 0, cx0 = G.cornerCX(k), cy0 = G.cornerCY(k), D_ = G.drops;
      const i = G.spawnDrop(cx0 + 200, cy0 - 140, G.MAT_ID.stardust, B.now(), 1);
      for (let f = 0; f < 60 * 6 && D_.st[i] !== 2; f++) B.step(1);
      const d = Math.hypot(D_.x[i] - cx0, D_.y[i] - cy0);
      check(D_.st[i] === 2 && d < 260, `四隅の星のそばの落とし物は、その星へ落ちて止まる (中心から ${d.toFixed(0)})`);
      G.dropsClear();
    }

    // c. 壊しつくすとショップが建ち、入ると画面が開く (開いている間はゲームが止まる)
    {
      {
        const k = 1, cells = G.CORNER_CELLS[k];
        const b0 = G.cx.built;
        for (let q = 0; q < cells.length - 1; q++) G.breakBlock(cells[q], B.now());
        B.step(2);
        const early = G.cornerBuilt(k);
        G.breakBlock(cells[cells.length - 1], B.now());
        B.step(2);
        const built = G.cornerBuilt(k) && G.cx.built === b0 + 1 && G.cornerLeft(k) === 0;
        p.x = G.cornerCX(k) + G.CORNER_SHOP_R * 4; p.y = G.cornerCY(k); B.step(3);
        const before = G.cxShopOn;
        p.x = G.cornerCX(k); p.y = G.cornerCY(k); B.step(2);
        const opened = G.cxShopOn && G.isPaused() && (B.els.cxShopList._html || "").includes("#s_cx_" + G.CORNERS[k].keys[0]);
        G.setCxShop(false); B.step(3);
        const again = G.cxShopOn;   // 離れるまでは開き直さない
        p.x = G.cornerCX(k) + G.CORNER_SHOP_R * 4; B.step(3); p.x = G.cornerCX(k); B.step(2);
        const reopen = G.cxShopOn;
        G.setCxShop(false);
        check(!early && built && !before && opened && !again && reopen,
          `${G.CORNERS[k].name}を壊しつくすとショップが建つ (1 つ残っている間は建たない)。入ると画面が開いてゲームが止まり、閉じても離れるまでは開き直さない`);
      }
    }

    // d. 買う: フラグメント + 星の素材。素材は倉庫から先に、足りない分は積み荷から。5 段まで
    {
      const q = "blade_leaf", C = G.CORNERS[1];
      S.cx = {}; S.frag = 0; S.mats[C.shell] = 0; S.mats[C.core] = 0; S.cargo = {}; G.cargoRecount();
      const c1 = G.cxNext(q);
      const no = !G.cxCanPay(c1) && !G.cxBuy(q);
      S.frag = 1e6; S.mats[C.shell] = 1; S.cargo[C.shell] = 10; S.cargo[C.core] = 10; G.cargoRecount();
      const yes = G.cxBuy(q) && G.cxLv(q) === 1 && S.mats[C.shell] === 0 && S.cargo[C.shell] === 10 - (c1[C.shell] - 1) && S.frag === 1e6 - c1[G.FRAG_KEY];
      S.mats[C.shell] = 999; S.mats[C.core] = 999;
      let n = 0;
      while (G.cxBuy(q)) n++;
      const max = G.cxLv(q) === G.CX_MAX && n === G.CX_MAX - 1 && !G.cxNext(q);
      // 画面の押しボタンでも買える
      S.cx = {};
      G.setCxShop(true);
      B.fire("cxShopOverlay", "click", { target: Object.assign(fakeEl("[data-cx]", { cx: q }), { id: "" }) });
      const byBtn = G.cxLv(q) === 1;
      G.setCxShop(false);
      check(no && yes && max && byBtn, `専用強化を買う: 足りないと買えない・素材は倉庫から先に、足りない分は積み荷から払う・5 段まで (値段 Lv1 ${Object.entries(c1).map(([m, v]) => v + " " + (m === G.FRAG_KEY ? "フラグメント" : G.MATS[G.MAT_ID[m]].name)).join("・")})・画面の押しボタンでも買える`);
      S.cx = {}; S.cargo = {}; G.cargoRecount();
    }

    // e. 効果: 30 個とも付けた装備で出て、ブロックに当たる (メイン・サブ・ボット 3 つ・ボムを入れ替えながら掘る)
    {
      for (const q of G.CX_KEYS){ S.cx[q] = 3; S.owned[q] = true; S.wlv[q] = Math.min(10, G.weaponMaxLv(G.EQUIPS[q])); }   // (Lv10: 掘るのが速すぎると、遅れて当たる効果の先が もう掘れていて当たらない)
      const by = s => G.CORNERS.find(C => C.slot === s).keys;
      const nose = by("nose"), wing = by("wing"), bots = by("bot").filter(q => q !== "bot_flower"), bomb = by("bomb");
      const rounds = Math.max(nose.length, wing.length, Math.ceil(bots.length / 3), bomb.length);
      const deadNow = () => G.CX_KEYS.filter(q => q !== "bot_flower" && (!G.cx.fired[G.CX[q].i] || !G.cx.hit[G.CX[q].i]));
      // 1 回: メイン・サブ・ボム・ボット 3 つを付けて、宇宙基地から出て地表 (はじめに当たるブロックの上) まで運んでから 8 秒掘る
      // (掘る → 高速移動で掘る → 止まる)
      // 毎回ちがう縦の列の地表へ運ぶ (同じ穴を掘り続けると星の中心まで抜けて、当てるブロックが無くなるので)
      let col = 0;
      const ground = () => {
        p.x = G.BASE_X + ((col++ % 20) - 9.5) * 5 * G.BS;
        let y = G.BASE_Y + G.BASE_BOT;
        while (y < 0 && !G.blockAlive(G.w2g(p.x), G.w2g(y))) y += 4;
        return y;
      };
      const round = (n, w, bm, bs) => {
        for (const sl of G.SLOT_KEYS) G.unequipSlot(sl);
        G.equipItem(n); G.equipItem(w); G.equipItem(bm);
        for (const q of bs) G.equipItem(q);
        goBase(); S.hp = G.shipMaxHp(); G.bombsClear();
        key("s", true); for (let f = 0; f < 120 && G.base.docked; f++) B.step(1);
        const y = ground();
        p.y = y - G.PLAYER_R - 6; p.vx = p.vy = 0;
        let ph = -1;
        for (let f = 0; f < 60 * 8; f++){
          const q = Math.floor(f / 90) % 3;
          if (q !== ph){ key("s", q !== 2); key(" ", q === 1); ph = q; }
          if (f % 30 === 0) S.hp = G.shipMaxHp();
          B.step(1);
        }
        key("s", false); key(" ", false);
      };
      const t0 = performance.now();
      let runs = 0;
      for (let r = 0; r < rounds; r++, runs++) round(nose[r % nose.length], wing[r % wing.length], bomb[r % bomb.length], [0, 1, 2].map(q => bots[(r * 3 + q) % bots.length]));
      // ボムを投げる間合いや当たり方は運しだいなので、まだ出ていないものだけ付け直して 3 回までやり直す
      for (let r = 0; r < 3 && deadNow().length; r++, runs++){
        const d = deadNow(), pick = (list, k) => d.filter(q => list.includes(q))[k] || list[k % list.length];
        round(pick(nose, 0), pick(wing, 0), pick(bomb, 0), [pick(bots, 0), pick(bots, 1), pick(bots, 2)]);
      }
      // ボムの専用強化は、投げたボムがはじけた所から出る (game/bomb.js)。投げる間合いと落ちる所は運しだいなので、
      // 遊びの中で 1 つでも出ていればつながっていることにして、まだのものは地表でボムがはじけたことにして確かめる
      const bombLive = bomb.filter(q => G.cx.fired[G.CX[q].i] > 0).length;
      for (let t = 0; t < 3; t++) for (const q of bomb.filter(q => !G.cx.fired[G.CX[q].i] || !G.cx.hit[G.CX[q].i])){
        for (const sl of G.SLOT_KEYS) G.unequipSlot(sl);
        G.equipItem(q);
        goBase(); S.hp = G.shipMaxHp(); G.bombsClear();
        key("s", true); for (let f = 0; f < 120 && G.base.docked; f++) B.step(1); key("s", false);
        const y = ground();
        p.y = y - G.PLAYER_R - 40; p.vx = p.vy = 0;
        G.cxBombBoom(G.SHIPS[0], G.EQUIPS[q], p.x, y + 4 * G.BS, G.weaponDmg(G.EQUIPS[q]), 16, B.now());
        for (let f = 0; f < 120; f++){ p.vx = p.vy = 0; B.step(1); }
        runs++;
      }
      const ms = performance.now() - t0;
      check(bombLive > 0, `ボムの専用強化は、投げたボムがはじけると出る (遊びの中で ${bombLive} / ${bomb.length} 種)`);
      const dead = deadNow();
      check(!dead.length, dead.length ? `出ない (当たらない) 専用強化: ${dead.map(q => G.CX[q].name + " " + G.cx.fired[G.CX[q].i] + "/" + G.cx.hit[G.CX[q].i]).join("・")}`
        : `専用強化 29 個 (蜂のほか) がどれも出てブロックに当たる (${runs} 回に分けて ${runs * 8} 秒・当てた ${G.cx.hits.toLocaleString()} 回・飛ぶもの ${G.cx.shots}・残るもの ${G.cx.zones}・あとの爆発 ${G.cx.laters}・${(ms / (runs * 480)).toFixed(3)}ms / フレーム)`);
      check(G.cx.shots < 60 * runs * 8 * 4 && G.cxShots.n <= 160 && G.cxZones.cnt <= 48, `専用強化の飛ぶもの・残るものはリングの中に収まる (いま 飛ぶもの ${G.cxShots.n}・残るもの ${G.cxZones.cnt})`);
    }

    // f. 蜂 (ミツバチ): フラワーボットより遠くの落とし物を、何匹も同時に運んでくる (積み荷に入る)
    {
      for (const sl of G.SLOT_KEYS) G.unequipSlot(sl);
      G.equipItem("bot_flower");
      S.cx.bot_flower = 5; S.cargo = {}; G.cargoRecount(); G.dropsClear();
      goBase();
      p.x = G.BASE_X + G.BASE_HALF_W + 300; p.y = G.BASE_Y; B.step(10);
      const e = G.EQUIPS.bot_flower, R = G.grabRange(e);
      for (let q = 0; q < 12; q++){ const a = q / 12 * 6.283; G.spawnDrop(p.x + Math.cos(a) * R * 1.4, p.y + Math.sin(a) * R * 0.5, G.MAT_ID.soil, B.now(), 3); }
      const c0 = G.cx.carried, n0 = G.cargo.n, x0 = p.x, y0 = p.y;
      for (let f = 0; f < 60 * 12; f++){ p.x = x0; p.y = y0; if (f % 30 === 0) S.hp = G.shipMaxHp(); B.step(1); }
      const carried = G.cx.carried - c0, most = G.cxBee.n;
      check(carried > 0 && G.cargo.n > n0 && G.cx.fired[G.CX.bot_flower.i] > 0,
        `ミツバチ: フラワーボットの回収範囲の外の落とし物を、蜂が運んで積み荷に入れる (12 秒で ${carried} 個・積み荷 ${n0} → ${G.cargo.n}・回収範囲 ${R} の ${G.cxv(G.CX.bot_flower, "rangeK", 5)} 倍まで)`);
      G.cxClear();
      check(G.cxBee.n === 0, "止めると (旅立ち・読み込み) 運んでいる途中の素材も持ち主へ渡す (なくさない)");
    }

    // g. 入港中は専用強化を出さない (大水晶を削らない・共鳴を使わない)
    {
      for (const sl of G.SLOT_KEYS) G.unequipSlot(sl);
      G.equipItem("drill_starter"); G.equipItem("blade_leaf");   // (ボム・ボットなどは付けない: 入港中に大水晶を削るのはふつうの遊び。宝石の点検と同じ)
      G.cxClear(); G.bombsClear(); G.dropsClear();
      goBase();
      S.crystalHp = G.CRYSTAL_HP; S.fragCharge = G.FRAG_CHARGE_MAX; S.hp = G.shipMaxHp();
      const h0 = G.cx.hits, f0 = G.cx.fired.reduce((a, b) => a + b, 0);
      B.step(60 * 3);
      check(S.crystalHp === G.CRYSTAL_HP && S.fragCharge === G.FRAG_CHARGE_MAX && G.cx.hits === h0 && G.cx.fired.reduce((a, b) => a + b, 0) === f0, "入港中は専用強化を出さない (大水晶を削らない・共鳴を勝手に使わない)");
    }

    // h. 保存: 買った段と建ったショップは残る
    {
      S.cx = { gun_snow: 4 }; S.cxShop = [0, 1, 0, 0];
      G.saveState();
      const B2 = boot(); B2.step(1);
      const G2 = B2.G;
      check(G2.cxLv("gun_snow") === 4 && G2.cornerBuilt(1) && !G2.cornerBuilt(0), "買った専用強化の段と、建ったショップは保存される");
    }

    for (const q in store) delete store[q];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }

  /* ----- 秘宝と激レア鉱石・レアな雲 (ユーザーの指示: はじまりの星に激レア鉱石が眠っていて、砕くと武器が出る。
       → 作り直し: 全部ちがう面白い攻撃・属性攻撃・いろんな種類の武器。序盤の雲にもレアな雲。合わせて 40 種。
       秘宝は自機・サブ機・オプションに付けられる。宝石とは別のもの) -----
     秘宝はブロックを壊すので、ここまでのセーブから別のゲームを起こして試す */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els;
    const B = boot(), G = B.G;
    softPlanet(G);
    B.fire("startBtn", "click", {}); B.step(2);
    const p = G.player, S = G.state;
    const ptr = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 9, clientX: x, clientY: 0, preventDefault(){} }, extra));
    G.dropsClear();

    // a. 置き場所: 40 種 × ORE_PER 個。空のレアな雲は雲のブロック・激レア鉱石は段の地層の、生まれたときからあるブロック (水ではない)
    {
      const cnt = new Array(G.SWORD_N).fill(0), bad = [];
      for (const i of G.ORE_CELLS){
        const si = G.RARE[i] - 1, sw = G.SWORDS[G.SWORD_KEYS[si]];
        if (!sw){ bad.push("番号"); continue; }
        cnt[si]++;
        if (sw.tier ? G.LAYER[i] !== G.SW_TIER_LAYER[sw.tier] : G.GEN[i] !== G.MAT_ID.cloud) bad.push(`${sw.ore} の地層 ${G.LAYER[i]}`);
        if (!G.GEN[i] || G.MATS[G.GEN[i]].liquid) bad.push(`${sw.ore} が水の中`);
        if (G.oreAt(i) !== si) bad.push(`${sw.ore} が見えない`);
      }
      check(G.ORE_CELLS.length === G.SWORD_N * G.ORE_PER && cnt.every(n => n === G.ORE_PER) && !bad.length,
        `激レア鉱石とレアな雲: ${G.SWORD_N} 種 × ${G.ORE_PER} 個 = ${G.ORE_CELLS.length} 個が、空の雲・浅い層・深い層・地底にある` + (bad.length ? ` (${bad.slice(0, 3).join(" / ")})` : ""));
    }

    // b. 砕くと秘宝が飛び出し、拾うと持ち物 (state.swords) に入る (積み荷ではない・満杯でも拾える)。はじめての秘宝は自機に付く・2 つ目で ★2
    //    (空のレアな雲と、地中の激レア鉱石の両方で)
    {
      S.swords = {}; S.swordOn = {}; G.swordLoad();
      S.cargo = { stone: G.cargoCap() }; G.cargoRecount();
      const i = G.ORE_CELLS[0], si = G.RARE[i] - 1, k = G.SWORD_KEYS[si];
      const ores0 = G.sword.ores;
      G.damageBlock(i, 1e9, B.now());
      let d = -1;
      for (let q = 0; q < G.DROP_MAX && d < 0; q++) if (G.drops.st[q] && G.drops.m[q] === G.DROP_SWORD + si) d = q;
      const gone = G.oreAt(i) < 0 && G.sword.ores === ores0 + 1 && d >= 0;
      let got = 0;
      for (let f = 0; f < 60 * 8 && !got && d >= 0; f++){ p.x = G.drops.x[d]; p.y = G.drops.y[d] + 20; B.step(1); got = G.swordHave(k); }
      check(gone && got === 1 && G.cargo.n === G.cargoCap() && G.swordOf("main") === k,
        "レアな雲を砕くと秘宝が飛び出し、拾うと持ち物に入る (積み荷が満杯でも拾える)。はじめての秘宝は自機に付く");
      G.swordGot(si, 1, p.x, p.y, B.now());
      check(G.swordStar(k) === 2 && G.SWORDS[k].pct > 0, "同じ秘宝を 2 つ持つと ★2 (威力が上がる)");
      // 地中の激レア鉱石も
      const i2 = G.ORE_CELLS.find(j => G.SWORDS[G.SWORD_KEYS[G.RARE[j] - 1]].tier === 3), si2 = G.RARE[i2] - 1;
      G.dropsClear(); G.damageBlock(i2, 1e9, B.now());
      let d2 = -1;
      for (let q = 0; q < G.DROP_MAX && d2 < 0; q++) if (G.drops.st[q] && G.drops.m[q] === G.DROP_SWORD + si2) d2 = q;
      check(G.oreAt(i2) < 0 && d2 >= 0, "地底の激レア鉱石を砕いても秘宝が飛び出す");
      S.cargo = {}; G.cargoRecount(); G.dropsClear();
    }

    // c. 付ける: 1 つの機体に 3 つまで (ユーザーの指示)・自機・サブ機・オプション (1 つは 1 つの機体だけ。余りが無ければ移す)・セーブを整える
    {
      const [k, k2, k3, k4] = G.SWORD_KEYS;
      S.swords = { [k]: 1, [k2]: 1, [k3]: 1, [k4]: 1 }; S.swordOn = {}; G.swordLoad();
      const a = [G.swordPut(k, "main"), G.swordPut(k2, "main"), G.swordPut(k3, "main")], full = !G.swordPut(k4, "main");
      const three = a.every(v => v) && full && G.SW_SLOTS === 3 && G.swordCount("main") === 3 && G.SWORD_SHIP[0] === 3
        && G.SWORD_ON[0] === G.SWORDS[k].i && G.SWORD_ON[1] === G.SWORDS[k2].i && G.SWORD_ON[2] === G.SWORDS[k3].i;
      const dup = !G.swordPut(k, "main"), swap = G.swordPut(k3, "main", 0) && G.swordOf("main", 0) === k3 && G.swordOf("main", 2) === k;
      check(three && dup && swap, "秘宝は 1 つの機体に 3 つまで付く (4 つ目は空きが無い・同じ秘宝は 1 つの機体に 1 つ・枠どうしで入れかえ)");
      const o1 = G.SWORD_WHO.indexOf("o1");
      const b1 = G.swordPut(k, "0"), b2 = G.swordPut(k4, "o1");
      check(b1 && b2 && !G.swordOf("main", 2) && G.swordOf("0") === k && G.swordOf("o1") === k4 && G.SWORD_ON[2] === -1 && G.SWORD_SHIP[0] === 2
        && G.SWORD_ON[1 * G.SW_SLOTS] === G.SWORDS[k].i && G.SWORD_ON[o1 * G.SW_SLOTS] === G.SWORDS[k4].i && G.swordWhere(k) === "0",
        "秘宝はサブ機・オプションにも付く (1 つは 1 つの機体だけ: 余りが無ければ前の機体から移る)");
      const t1 = G.swordTake("main", 1), t2 = G.swordTake("main");
      check(t1 && t2 && !G.swordCount("main") && !G.SWORD_SHIP[0] && G.swordOf("0") === k, "枠ごとに外せる・まとめて外せる (ほかの機体はそのまま)");
      // 前の形 (1 つの機体に 1 つ = 文字) と、新しい形 (3 つの並び) の読み込み
      S.swords = { [k]: 1, bogus: 3, flame_slash: 2 }; S.swordOn = { main: k, "0": k, o1: "bogus", o0: "flame_slash", zz: k }; G.swordLoad();
      const old = !S.swords.bogus && !S.swords.flame_slash && !G.swordOf("o0") && G.swordOf("main", 0) === k && Array.isArray(S.swordOn.main) && !G.swordOf("0") && !G.swordOf("o1") && !("zz" in S.swordOn);
      S.swords = { [k]: 2, [k2]: 1 }; S.swordOn = { main: [k, k, k2], "0": [k2, 5, k, k3] }; S.swordLv = { [k]: 150, [k2]: 0.5, bogus: 3, [k3]: "40" }; G.swordLoad();
      const row = S.swordOn.main.join(), row0 = S.swordOn["0"].join();
      check(old && row === [k, "", k2].join() && row0 === ["", "", k].join() && S.swordLv[k] === 100 && !(k2 in S.swordLv) && !("bogus" in S.swordLv) && S.swordLv[k3] === 40,
        "読み込んだセーブを整える (前の形の 1 つの秘宝は 1 つ目の枠へ・無い秘宝・持っている数より多く付けた秘宝・1 つの機体に重なる秘宝・無い機体は外す・段は 1〜100)");
      S.swordLv = {};
    }

    // c2. 強化 (ユーザーの指示: フラグメントで Lv100 まで・3 段階で絵が進化): 宇宙基地でだけ・段ごとに威力が上がる・Lv30 / 60 / 100 で進化 (速さも上がる)
    {
      const k = G.SWORD_KEYS[12], sw = G.SWORDS[k];
      S.swords = { [k]: 1 }; S.swordOn = {}; S.swordLv = {}; G.swordLoad();
      p.x = G.BASE_X + G.BASE_HALF_W + 400; p.y = G.BASE_Y; B.step(10);
      S.frag = 1e9;
      const outside = !G.swordLvUp(k) && G.swordLv(k) === 1;
      p.x = G.BASE_X; p.y = G.BASE_Y; B.step(30);
      const c1 = G.swordLvCost(k, 1), f0 = S.frag, up1 = G.swordLvUp(k) && G.swordLv(k) === 2 && S.frag === f0 - c1;
      let mono = true, prev = G.swordPct(sw), tiers = [], evoCost = true, hz0 = G.swordHz(sw);
      for (let lv = 2; lv < G.SW_LV_MAX; lv++){
        const c = G.swordLvCost(k, lv), ev = G.SW_EVO_AT.includes(lv + 1), f1 = S.frag;
        if (ev && !(c >= 1000)) evoCost = false;
        if (!G.swordLvUp(k) || S.frag !== f1 - c){ mono = false; break; }
        const pc = G.swordPct(sw);
        if (pc < prev) mono = false;
        prev = pc;
        if (ev) tiers.push(`${lv + 1}:${G.swordTier(k)}`);
      }
      const maxed = G.swordLv(k) === G.SW_LV_MAX && !G.swordLvUp(k) && G.swordLvCost(k, G.SW_LV_MAX) === 0;
      S.frag = 0; S.swordLv[k] = 5;
      const poor = !G.swordLvUp(k) && G.swordLv(k) === 5;
      S.swordLv[k] = G.SW_LV_MAX;
      const pMax = G.swordPct(sw); S.swordLv[k] = 1; const p1 = G.swordPct(sw);
      check(outside && up1 && mono && evoCost && maxed && poor && tiers.join() === "30:1,60:2,100:3" && pMax >= p1 * 2.5 && G.swordHz(sw) === hz0,
        `秘宝の強化: 宇宙基地でだけ・フラグメントで 1 段ずつ Lv${G.SW_LV_MAX} まで (Lv1 → 2 は ${c1.toLocaleString()}・全部で ${G.swordLvCostAll(k).toLocaleString()})・Lv30 / 60 / 100 で進化・威力 ${p1}% → ${pMax}%`);
      S.swordLv[k] = G.SW_LV_MAX;
      const hzMax = G.swordHz(sw), artOk = [1, 2, 3].every(t => !!G.SVG_ASSETS["sword/" + k + G.AWK_SUFFIX[t]]);
      check(hzMax > hz0 && artOk && G.swordTier(k) === 3, `進化すると攻撃の速さも上がり (${hz0} → ${hzMax}/秒)、絵が 3 段階で変わる (sword/${k}_a1〜_a3)`);
      // 右パネルの強化の「秘宝」のタブ: 持っている間だけ出る・タイル・詳細の [強化] で上がる
      S.swordLv[k] = 29; S.frag = 0;
      G.panelGo(G.SW_PANEL_PRE + k);
      const html = el => el._html || el._h || "";
      const tabs = html(B.els.panelGenre), tile = html(B.els.panelTabs).includes(`data-tab="${G.SW_PANEL_PRE + k}"`);
      const meter = html(B.els.udExtra).includes("sw-evb");
      S.frag = G.swordLvCost(k, 29);
      G.panelGo(G.SW_PANEL_PRE + k);
      B.fire("udBuy", "click", {}); B.step(2);
      const bought = G.swordLv(k) === 30 && S.frag === 0 && G.swordTier(k) === 1;
      S.swords = {}; S.swordLv = {}; G.swordLoad(); G.panelGo("drill_starter");
      const gone = !html(B.els.panelGenre).includes('data-genre="sword"');
      check(tabs.includes('data-genre="sword"') && tile && meter && bought && gone,
        "右パネルの強化に「秘宝」のタブ (持っている間だけ): タイル・進化メーター・[強化] で上がり、Lv30 で 1 回目の進化");
    }

    // c3. レベルで攻撃が激しくなる (ユーザーの指示: 段数が増えたり頻度が増えたり): 40 個とも、Lv100 の攻撃は Lv1 より多く出て多く当たる
    //   (同じ所で攻撃を直に 4 回出し、飛ぶもの・残るもの・あとで当たるものを 1.5 秒動かして、出た数 + 当てた数を比べる。威力は 1 = ブロックを壊さない)
    {
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);
      S.swords = {}; for (const k of G.SWORD_KEYS) S.swords[k] = 1;
      S.swordOn = {}; S.swordLv = {}; G.swordLoad();   // (付けない: 攻撃は下で直に出す)
      let spot = -1;
      for (let r = G.SEA - 14; r > 14 && spot < 0; r -= 3) for (let a = 0.3; a < 6.5 && spot < 0; a += 0.17){
        const gx = Math.floor(G.GC + Math.cos(a) * r), gy = Math.floor(G.GC + Math.sin(a) * r);
        let ok = true;
        for (let dy = -10; dy <= 10 && ok; dy++) for (let dx = -10; dx <= 10 && ok; dx++) if (!G.cellAlive((gy + dy) * G.D + gx + dx)) ok = false;
        if (ok) spot = gy * G.D + gx;
      }
      const c = G.SHIPS[0], px0 = p.x, py0 = p.y, pa0 = p.angle, weak = [], hp0 = G.state.hp;
      const sx = G.g2w(spot % G.D) + G.BS / 2, sy = G.g2w((spot / G.D) | 0) + G.BS / 2;
      const run = (k, lv) => {
        const sw = G.SWORDS[k];
        G.swordClear(); G.swBurst.fill(0); G.swordGrowSet(sw, lv);
        p.x = sx; p.y = sy; p.angle = 0; S.hp = G.shipMaxHp();
        let t = B.now() + 1000, burst = 0;
        G.updateBase(1 / 60, t);   // (宇宙基地から来たので、入港を解く: 入港中の船の飛ぶものは消える)
        const w0 = G.sword.shots + G.sword.zones + G.sword.laters + G.sword.hits;
        for (let q = 0; q < 4; q++){
          G.SW_ACT[k](c, sw, q * 0.4, spot + 3, 1, t);
          for (let f = 0; f < 22; f++){ t += 16.7; G.updateSword(1 / 60, t); S.hp = G.shipMaxHp(); }
          burst += G.swBurst.reduce((a, b) => Math.max(a, b), 0); G.swBurst.fill(0);   // (雹は連射の数)
        }
        return G.sword.shots + G.sword.zones + G.sword.laters + G.sword.hits - w0 + burst;
      };
      let sum1 = 0, sumL = 0, low = Infinity, lowK = "";
      if (spot >= 0) for (const k of G.SWORD_KEYS){
        const a = run(k, 1), b = run(k, G.SW_LV_MAX);
        sum1 += a; sumL += b;
        if (!(b > a)) weak.push(`${G.SWORDS[k].name} ${a}→${b}`);
        if (b / Math.max(1, a) < low){ low = b / Math.max(1, a); lowK = G.SWORDS[k].name; }
      }
      for (const k of G.SWORD_KEYS) G.swordGrowSet(G.SWORDS[k], 1);
      G.swordClear(); S.swordLv = {}; p.x = px0; p.y = py0; p.angle = pa0; G.state.hp = hp0;
      check(spot >= 0 && !weak.length, spot < 0 ? "秘宝のレベルの点検: 地中に広く残った所が無い"
        : weak.length ? `秘宝が Lv${G.SW_LV_MAX} でも激しくならない: ${weak.slice(0, 5).join("・")}`
        : `秘宝 ${G.SWORD_N} 個とも、Lv${G.SW_LV_MAX} の攻撃は Lv1 より多く出て多く当たる (同じ 4 回の攻撃で 出たもの + 当てた数 ${sum1.toLocaleString()} → ${sumL.toLocaleString()}・いちばん伸びの小さい${lowK}でも ×${low.toFixed(1)})`);
    }

    // d. 攻撃: 40 個とも、地中で使うと当たる。燃え広がる・凍る・雷が跳ぶ・分かれる・飛ぶもの・残るもの・あとで当たるもの が出る。宇宙基地では攻撃しない
    {
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);   // ほかの武器が道を開けないように
      S.swords = {}; for (const k of G.SWORD_KEYS) S.swords[k] = 1;
      S.swordOn = {}; G.swordLoad();
      const cells = [];
      for (let i = G.D + 1; i < G.NCELL - G.D - 1 && cells.length < G.SWORD_N; i += 3){
        if (!G.cellAlive(i) || !G.cellAlive(i - 1) || !G.cellAlive(i + 1) || !G.cellAlive(i - G.D) || !G.cellAlive(i + G.D)) continue;
        const gx = i % G.D, gy = (i / G.D) | 0;
        if (Math.hypot(gx - G.GC + 0.5, gy - G.GC + 0.5) > G.SEA - 4) continue;
        if (cells.some(j => Math.hypot(j % G.D - gx, ((j / G.D) | 0) - gy) < 14)) continue;
        cells.push(i);
      }
      const t0 = performance.now(), f0 = G.sword.fired.slice(), a0 = G.sword.acts.slice(), st0 = Object.assign({}, G.sword);
      let over = "";
      G.SWORD_KEYS.forEach((k, n) => {
        G.swordTake("main"); G.swordPut(k, "main"); G.swordClear();   // (1 つずつ試す: 3 つの枠の前の秘宝は外す)
        let most = 0;
        const ci = cells[n % cells.length];
        for (let f = 0; f < 60 * 3; f++){
          if (f % 20 === 0){ p.x = G.g2w(ci % G.D) + G.BS / 2; p.y = G.g2w((ci / G.D) | 0) + G.BS / 2; S.hp = G.shipMaxHp(); }
          B.step(1);
          most = Math.max(most, G.swShots.n + G.swZones.n + G.swLater.n);
          if (G.swShots.n < 0 || G.swShots.n > 128 || G.swZones.n < 0 || G.swZones.n > 48 || G.swLater.n < 0 || G.swLater.n > 96) over = `${G.SWORDS[k].name} のリングの数`;
          if (f % 30 === 0){ try { G.draw(B.now()); } catch (e){ over = `${G.SWORDS[k].name} を描けない: ${e.message}`; } }
        }
      });
      const ms = performance.now() - t0;
      const miss = G.SWORD_KEYS.filter(k => G.sword.fired[G.SWORDS[k].i] === f0[G.SWORDS[k].i] || G.sword.acts[G.SWORDS[k].i] === a0[G.SWORDS[k].i]).map(k => G.SWORDS[k].name);
      const fx = ["burns", "freezes", "chains", "shots", "splits", "zones", "laters"].filter(q => !(G.sword[q] > st0[q]));
      check(cells.length >= 10 && !miss.length && !fx.length && !over,
        miss.length || fx.length || over ? `秘宝が当たらない: ${miss.slice(0, 4).join("・")} ${fx.join("・")} ${over}` : `秘宝 ${G.SWORD_N} 個とも地中で使うと当たる・燃え広がる / 凍る / 雷が跳ぶ / 分かれる / 飛ぶもの・残るもの・あとで当たるもの が出る・描ける (${(ms / (G.SWORD_N * 180)).toFixed(2)}ms/フレーム)`);
      // 宇宙基地 (入港中) では振らない = 大水晶を削らない
      G.swordTake("main"); G.swordPut(G.SWORD_KEYS[0], "main"); G.swordPut(G.SWORD_KEYS[1], "main"); G.swordPut(G.SWORD_KEYS[2], "main");
      p.x = G.BASE_X; p.y = G.BASE_Y; B.step(30);
      const sw0 = G.sword.swings, hp0 = S.crystalHp;
      B.step(60 * 3);
      check(G.base.docked && G.sword.swings === sw0 && (S.crystalHp === hp0 || (isNaN(S.crystalHp) && isNaN(hp0))), "宇宙基地に入港している間は秘宝で攻撃しない (大水晶を削らない)");
      // 描く (NaN・例外が出ない)
      let drawOk = true;
      try { G.draw(B.now()); } catch (e){ drawOk = false; }
      check(drawOk, "鉱石と秘宝を描ける");
    }

    // e. 装備画面の秘宝 (ui/sword.js): 持っていない間は出ない。「秘宝」の札を押すと 秘宝の詳細と倉庫の秘宝のタブ。押すと見ている機体へ付く・外す
    {
      S.swords = {}; S.swordOn = {}; G.swordLoad();
      G.setEquipModal(true, "main", "nose");
      const off = B.els.eqmSword.hidden && !(B.els.eqmTabs._h || "").includes('data-tab="sword"');
      const k = G.SWORD_KEYS[7], k2 = G.SWORD_KEYS[20];
      S.swords = { [k]: 1, [k2]: 2 }; G.swordLoad();
      G.renderEquipModal();
      const on = !B.els.eqmSword.hidden && (B.els.eqmTabs._h || "").includes('data-tab="sword"');
      B.fire("eqmSword", "click", { target: fakeEl("[data-sws]", { sws: "0" }) });
      const inv = B.els.eqmInv._html || "";
      const foc = G.eqmFocus === G.SW_FOCUS && G.eqmTab === "sword" && inv.includes(`data-sword="${k}"`) && inv.includes(`data-sword="${k2}"`);
      ptr("pointerdown", 10, { target: fakeEl(".swi", { sword: k2 }) });
      ptr("pointerup", 10, {});
      const put = G.swordOf("main") === k2 && (B.els.eiHead._h || "").includes(G.SWORDS[k2].name);
      B.fire("eqmInsp", "click", { target: fakeEl("[data-act]", { act: "swoff" }) });
      const off2 = !G.swordOf("main");
      G.setEquipModal(false);
      check(off && on && foc && put && off2, "装備画面の秘宝: 持っていない間は出ない。「秘宝」の札 (3 つ) で秘宝のタブになり、押すと付く・外す"
        + (off && on && foc && put && off2 ? "" : ` (出ない ${off}・出る ${on}・タブ ${foc}・付く ${put}・外す ${off2})`));
      // おすすめ / 全部外す
      const plan = G.eaPlanBest();
      G.eaApply(plan);
      const best = !!G.swordOf("main");
      G.eaApply(G.eaPlanClear());
      check(best && !G.swordOf("main"), "おすすめで秘宝も付き、全部外すで秘宝も外れる");
      // 素材の画面の「秘宝」のタブ
      G.setMatsModal(true);
      B.fire("mtmTabs", "click", { target: fakeEl("[data-mtab]", { mtab: "sword" }) });
      const body = B.els.mtmBody._html || "";
      G.setMatsModal(false);
      check(G.matsTab === "sword" && body.includes("#s_sword_" + k) && body.includes("？？？") && body.includes("#s_ore_") && body.includes("空のレアな雲") && body.includes("地底の激レア鉱石"),
        "素材の画面の「秘宝」のタブ: 出る所ごとに並び、手に入れた秘宝は絵と名前、まだの秘宝は鉱石 (雲) の絵と？？？");
    }
    S.swords = {}; S.swordOn = {}; G.swordLoad(); G.swordClear(); G.dropsClear();

    for (const q in store) delete store[q];
    Object.assign(store, snap);
    audio.media = media0; audio.els = els0;
  }

  /* ----- サブ機: フラグメントで買う (4 機まで)・装備を分け合う・自分で 採掘 → 帰還 → 修復 をくり返す (game/sub.js) -----
     サブ機は何分も掘り続けて地形を大きく変えるので、ここまでのセーブから別のゲームを起こして試す (このあとの点検の地形を変えない) */
  {
    const snap = Object.assign({}, store);
    const B = boot(), G = B.G;
    softPlanet(G);
    B.fire("startBtn", "click", {}); B.step(2);
    const goBase = () => { G.player.x = G.BASE_X; G.player.y = G.BASE_Y; B.step(15); };
    const leaveBase = () => { G.player.x = G.BASE_X + G.BASE_HALF_W + 300; G.player.y = G.BASE_Y; B.step(15); };
    const p = G.player, S = G.state, M = G.SUB_M, W = S.wlv, C0 = G.SUB_COSTS[0];
    const sub = G.subs[0];
    // 買う: 宇宙基地でだけ・フラグメントが足りるときだけ
    check(G.SUB_MAX === 4 && G.SUB_COSTS.join() === "1000,7000,18000,60000" && G.subStarMax() === 3,
      `サブ機のしくみは 4 機まで (値段 ${G.SUB_COSTS.map(c => c.toLocaleString()).join(" / ")})・はじまりの星では はじめから ${G.subStarMax()} 機まで買える`);
    S.frag = C0 - 1; goBase();
    check(!G.canBuySub() && !G.subBuy(), `フラグメントが ${C0.toLocaleString()} に足りなければ買えない`);
    S.frag = C0 + 7; leaveBase();
    check(!G.subBuy() && !G.subCount(), "サブ機は宇宙基地でしか買えない");
    const pick = k => B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: k }) });
    goBase(); pick("subs");
    const tiles = B.els.panelTabs._html || "", hullG = tiles.slice(tiles.indexOf("g-hull"), tiles.indexOf("g-base"));
    check(hullG.includes('data-tab="subs"') && B.els.udBuyText._text === "購入" && !B.els.udBuy.disabled && B.els.udBulk.hidden, "サブ機の「購入」は右パネルの機体の枠にある (まとめては無い)");
    B.fire("udBuy", "click", {});
    B.step(2);
    const Sb = S.subs[0];
    check(G.subCount() === 1 && S.frag === 7 && sub.mode === M.DOCK && Math.hypot(sub.x - sub.padX, sub.y - sub.padY) < 1 && Sb.hp === G.subMaxHp(),
      `サブ機を ${C0.toLocaleString()} フラグメントで買うと、基地の発着台に満タン (耐久 ${Sb.hp}) で来る`);
    /* 2 機目にも掘り進みの条件は無い (ユーザーの指示: 強化画面の地表の概念を完全廃止。前は地表を掘りつくすまで買えなかった)。
       地表を 0% 掘ったことにして見る (買うのは見るだけ: このあとの点検は 1 機で進める) */
    {
      const L = G.layers.left, was = Array.from(L);
      for (let k = 0; k < was.length; k++) L[k] = G.layers.total[k];   // どの地層も 0% 掘った
      S.frag = G.SUB_COSTS[1]; pick("hull"); pick("subs");
      const html = B.els.udMats._html || "", can = G.canBuySub() && G.subNextCost() === G.SUB_COSTS[1];
      const tile = !B.els.udBuy.hidden && !B.els.udBuy.disabled && html.includes("フラグメント") && !/mchip dig/.test(html) && !html.includes("/100%")
        && (B.els.tabBody._html || "").includes("data-subequip=\"0\"") && (B.els.tabBody._html || "").includes("1/3<");
      S.frag = G.SUB_COSTS[1] - 1; pick("hull"); pick("subs");
      const short = !G.canBuySub() && B.els.udBuy.disabled;
      for (let k = 0; k < was.length; k++) L[k] = was[k];
      S.frag = 7; pick("hull"); pick("subs");
      check(can && tile && short && G.subCount() === 1,
        `2 機目 (${G.SUB_COSTS[1].toLocaleString()} フラグメント) は地表を 0% のままでも買える: 掘り進みの札は出ず、フラグメントが足りなければ押せない (詳細は 1/3)`);
    }
    S.frag = 7;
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
    // 装備画面: 自機 | サブ1 の切り替え
    const ptr2 = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 1, clientX: x, clientY: 0, preventDefault(){} }, extra));
    G.setEquipModal(true, 0);
    check(!B.els.eqmWho.hidden && (B.els.eqmWho._h || "").includes('class="eqf on sub" data-who="0"') && (B.els.eqmShip._html || "").includes("#c79bff"), "装備画面の艦隊のカードでサブ機に切り替えられる (サブ機の絵)");
    // 艦隊のカードへ装備を引いて落とすと、その機体に付く (サブ機を見ながら自機へ・自機のドリルをサブ機へ)
    G.setEquipModal(true, "main");
    ptr2("pointerdown", 0, { target: fakeEl(".socket", { slot: "nose" }) });
    hitUnderPointer = fakeEl(".eqf", { who: "0" });
    ptr2("pointermove", 40);
    const dropLit = (B.els.eqmWho._h || "").includes('class="eqf sub can drop" data-who="0"');
    ptr2("pointerup", 40); hitUnderPointer = null;
    check(dropLit && Sb.equip.nose === "drill_starter" && S.equip.nose === "", "自機の装備を艦隊のサブ機のカードへ引いて落とすと、サブ機に付く (カードが光る)");
    B.fire("eqmWho", "click", { target: fakeEl("[data-who]", { who: "0" }) });
    check(G.eqmWho === "0" && (B.els.eiHead._h || "").includes("スターター・ドリル"), "艦隊のカードを押すと、その機体を見る");
    B.fire("eqmWho", "click", { target: fakeEl("[data-who]", { who: "main" }) });
    ptr2("pointerdown", 0, { target: fakeEl(".eqi", { key: "drill_starter" }) }); ptr2("pointerup", 0);
    check(S.equip.nose === "drill_starter" && Sb.equip.nose === "" && (B.els.eqmInv._html || "").includes('data-key="drill_starter"') === false,
      "ほかの機体に付いている装備も倉庫に札つきで並び、押すとここへ移る");
    // まとめての付け替え (ui/equip-auto.js。ユーザーの指示): [全部外す] は装備も宝石も・[おすすめ] は全部の機体にいちばん火力の出る装備と宝石・[戻す]
    {
      const keep = { owned: Object.assign({}, S.owned), wlv: Object.assign({}, S.wlv), gems: Object.assign({}, S.gems), socket: JSON.parse(JSON.stringify(S.socket)),
        eq: [S.equip, Sb.equip].map(m => Object.assign({}, m)) };
      for (const k in S.owned) S.owned[k] = false;
      for (const k of ["drill_starter", "gun_water", "blade_leaf", "bot_cloud"]) S.owned[k] = true;
      S.wlv.gun_water = G.weaponMaxLv(G.EQUIPS.gun_water); S.wlv.drill_starter = G.AWAKE_EVERY; S.wlv.blade_leaf = 1; S.wlv.bot_cloud = 1;
      S.gems = { crystal: 1, gravel: 2, water: 1, leaves: 1 }; S.socket = {}; G.gemApply();
      G.setEquipModal(true, "main");
      const lit = !B.els.eqmBest.disabled && (B.els.eqmBest._h || "").includes("おすすめ") && (B.els.eqmBest._h || "").includes("▲") && B.els.eqmUndo.hidden;
      B.fire("eqmBest", "pointerenter", { pointerType: "mouse" });
      const peek = (B.els.eqmStat._html || "").includes("▲");
      B.fire("eqmBest", "pointerleave", {});
      B.fire("eqmBest", "click", {});
      const sk = o => (S.socket[o] || []).filter(Boolean).sort().join(",");
      check(lit && peek && S.equip.nose === "gun_water" && Sb.equip.nose === "drill_starter" && S.equip.wing === "blade_leaf" && S.equip.bot === "bot_cloud"
        && sk("gun_water") === "crystal,gravel,water" && sk("drill_starter") === "gravel" && !sk("blade_leaf") && G.gemUsed("crystal") === 1 && B.els.eqmBest.disabled && !B.els.eqmUndo.hidden,
        "[おすすめ]: 強い装備から自機 → サブ機へ配り、宝石は強い装備の開いているソケットから火力の高い順に挿す (乗せると掘る力の差 ▲ が見える・押したあとは押せない・[戻す] が出る)");
      B.fire("eqmClear", "click", {});
      const none = [S.equip, Sb.equip].every(m => G.SLOT_KEYS.every(q => !m[q])) && Object.values(S.socket).every(a => !a.some(Boolean)) && G.gemUsed("crystal") === 0;
      check(none && B.els.eqmClear.disabled && G.gemUsed("gravel") === 0 && !B.els.eqmUndo.hidden, "[全部外す]: 全部の機体の装備と、挿してある宝石を全部外す (押したあとは押せない)");
      B.fire("eqmUndo", "click", {});
      check(S.equip.nose === "gun_water" && Sb.equip.nose === "drill_starter" && sk("gun_water") === "crystal,gravel,water" && G.gemUsed("gravel") === 2 && B.els.eqmUndo.hidden,
        "[戻す]: まとめて付け替える前の装備と宝石に戻る (戻したら消える)");
      B.fire("eqmClear", "click", {});
      ptr2("pointerdown", 0, { target: fakeEl(".eqi", { key: "drill_starter" }) }); ptr2("pointerup", 0);
      check(S.equip.nose === "drill_starter" && B.els.eqmUndo.hidden, "ほかの付け替えをすると [戻す] は消える");
      G.setEquipModal(false);
      Object.assign(S.owned, keep.owned); Object.assign(S.wlv, keep.wlv); S.gems = keep.gems; S.socket = keep.socket;
      Object.assign(S.equip, keep.eq[0]); Object.assign(Sb.equip, keep.eq[1]); G.gemApply();
    }
    G.setEquipModal(false);

    /* AI を動かす (描画は飛ばして、ゲームの処理だけを 1/30 秒ずつ)。自機は基地にいる */
    const overlapAt = (x, y, r) => { let m = 0; for (let gy = G.w2g(y) - 2; gy <= G.w2g(y) + 2; gy++) for (let gx = G.w2g(x) - 2; gx <= G.w2g(x) + 2; gx++){ if (!G.blockAlive(gx, gy)) continue; const bx = G.g2w(gx), by = G.g2w(gy); m = Math.max(m, r - Math.hypot(x - Math.max(bx, Math.min(x, bx + G.BS)), y - Math.max(by, Math.min(y, by + G.BS)))); } return m; };
    let simT = 700000;
    // sec 秒動かす。st は 1 機目 (sub) の記録 (all = 持っている全部の機体のめり込み・耐久)
    function runSub(sec, onFrame){
      const dt = 1 / 30, st = { sorties: 0, maxOv: 0, minHp: Infinity, maxD: 0, frames: 0, ms: 0, worst: 0, out: 0, badHp: 0, outWorld: 0, allOv: 0, allMinHp: Infinity, maxV: 0, nav: [0, 0, 0, 0, 0, 0, 0, 0] };
      let was = sub.docked;
      p.x = G.BASE_X; p.y = G.BASE_Y;
      for (let f = 0; f < sec * 30; f++){
        simT += 1000 * dt;
        G.updateBase(dt, simT); G.updateCargo(dt, simT);
        const t0 = performance.now();
        G.updateSubs(dt, simT);
        const ms = performance.now() - t0;
        G.updateShots(dt, simT); G.updateThrows(dt, simT); G.updateFrost(dt); G.updateBot(dt, simT); G.updateBomb(dt, simT); G.updateSword(dt, simT); G.updateWater(dt); G.updateDrops(dt, simT);
        // 道さがし 1 回の時間: いちばん長い 7 回は除いて 8 番目で見る (ほかのプロセスに割り込まれた数回で落ちないように)
        if (G.nav.sliceMax > st.nav[7]){ st.nav[7] = G.nav.sliceMax; st.nav.sort((a, b) => b - a); }
        G.nav.sliceMax = 0;
        st.frames++; st.ms += ms; st.worst = Math.max(st.worst, ms);
        if (was && !sub.docked) st.sorties++;
        was = sub.docked;
        if (!sub.docked){ st.out++; st.minHp = Math.min(st.minHp, Sb.hp); st.maxD = Math.max(st.maxD, Math.hypot(sub.x - sub.padX, sub.y - sub.padY)); }
        if (sub.mode !== M.RESCUE) st.maxOv = Math.max(st.maxOv, overlapAt(sub.x, sub.y, G.SUB_R));
        for (const s of G.subs){
          if (!s.S) continue;
          if (s.mode !== M.RESCUE && s.mode !== M.DOCK && !s.docked) st.maxV = Math.max(st.maxV, Math.hypot(s.vx, s.vy));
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
      const m0 = sumMats(), t0 = sub.trips, b0 = G.broken, r0 = sub.rescues, w0_ = sub.warps, n0 = G.nav.total, fn0 = G.crystal.fragN;
      const st = runSub(60 * 6);
      const got = sumMats() - m0, trips = sub.trips - t0;
      check(st.sorties >= 2 && trips >= 2 && sub.banked > 0 && got >= sub.banked && G.broken > b0,
        `ドリル Lv1 のサブ機: 6 分で ${st.sorties} 回出撃して ${trips} 回帰り、${sub.banked} 個を倉庫へ (壊したブロック ${G.broken - b0}・道さがし ${(G.nav.total - n0).toLocaleString()} ノード)`);
      check(sub.rescues === r0 && sub.warps === w0_ && st.minHp > 0, `耐久を切らさずに帰る (いちばん減って ${st.minHp} / ${G.subMaxHp()})・詰まって引き戻されない`);
      check(st.maxOv < 0.5 && !st.badHp && !st.outWorld, `ブロックにめり込まない (最大 ${st.maxOv.toFixed(2)})・耐久はいつも整数・宙域の外へ出ない`);
      check(st.maxV > 0 && st.maxV <= G.BASE_SPEED * 1.15, `サブ機は高速移動しない (いちばん速くて ${st.maxV.toFixed(0)} / 秒。自機のふつうの速さ ${G.BASE_SPEED})`);
      check(G.subMaxHp() === Math.floor(G.shipMaxHp() / 2) && G.subCap() === Math.floor(G.cargoCap() / 2), `サブ機の耐久と積載量は自機の半分 (耐久 ${G.subMaxHp()} / ${G.shipMaxHp()}・積載量 ${G.subCap()} / ${G.cargoCap()})`);
      { const used = (G.crystal.fragN - fn0) * G.FRAG_COST;   // (入港している機体のボット・ボムが大水晶を削って使った分も足す)
        check(S.fragCharge + used >= Math.min(G.FRAG_CHARGE_MAX, sub.banked * G.FRAG_PER_MAT), `サブ機が持ち帰った分も大水晶の共鳴になる (${S.fragCharge + used}。そのうち入港中のボット・ボムが大水晶に使った分 ${used})`); }
      check(st.ms / st.frames < 0.6 && st.nav[7] < BUDGET.navSliceMs, `サブ機の処理 ${(st.ms / st.frames).toFixed(3)}ms / フレーム (いちばん長い ${st.worst.toFixed(2)}ms・道さがし 1 回 ${st.nav[7].toFixed(2)}ms。目安 ${BUDGET.navSliceMs}ms)`);
    }
    // 1b) サブ機が持ち帰った素材の経験値は自機に入る (ユーザーの指示)。宇宙基地の倉庫へでも、増設基地の格納庫へでも
    {
      const xpOf = k => G.MATS[G.MAT_ID[k]].xp, cum = () => { let v = S.xp; for (let l = 1; l < S.lv; l++) v += G.xpNeed(l); return v; };
      const keep = { at: sub.at, cargo: Sb.cargo, n: sub.n, lv: S.out[0].lv, silo: S.out[0].silo }, cx0 = S.cargoXp;
      Sb.cargo = { stone: 10, iron: 2 }; sub.n = 12; sub.at = 0;
      const m0 = sumMats(), x0 = cum();
      G.subBank(sub, B.now());
      const gotMain = cum() - x0, wantMain = 10 * xpOf("stone") + 2 * xpOf("iron"), matsMain = sumMats() - m0;
      S.out[0].lv = 1; S.out[0].silo = {}; Sb.cargo = { clay: 7 }; sub.n = 7;
      const x1 = cum(); G.subBankOut(sub, 0, B.now());
      const gotOut = cum() - x1, wantOut = 7 * xpOf("clay"), siloN = G.siloCount(0);
      check(gotMain === wantMain && matsMain === 12 && gotOut === wantOut && siloN === 7 && S.cargoXp === cx0 && G.deliverXp({}, 0) === 0,
        `サブ機が宇宙基地へ持ち帰った素材 (石 10・鉄 2) の経験値 ${gotMain} (目安 ${wantMain})・増設基地へ下ろした素材 (粘土 7) の経験値 ${gotOut} (目安 ${wantOut}) は自機に入る (ユーザーの指示)`);
      Sb.cargo = keep.cargo; sub.n = keep.n; sub.at = keep.at; S.out[0].lv = keep.lv; S.out[0].silo = keep.silo;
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
    // 3b) 飛び道具だけ (ユーザーの指示で足した武器): 水鉄砲 → サンドガン …・掘り進んだ先の素材の武器 (導線ドリル・プリズム砲・岩盤ハンマー)。機首を向けて、前のブロックを撃って掘る
    G.unequipSlot("wing", Sb.equip);
    for (const [k, slot] of [["gun_water", "nose"], ["gun_sand", "wing"], ["ray_ice", "nose"], ["boom_coral", "wing"], ["gun_snow", "wing"], ["drill_copper", "nose"], ["ray_prism", "nose"], ["hammer_bedrock", "wing"], ["drill_steam", "nose"]]){
      S.owned[k] = true; W[k] = 20; G.equipItem(k, slot, Sb.equip);
      // (蒸気ドリルは「圧が溜まった」で数える: やわらかくした星ではブロックがすぐ砕けて、3 分のうちに満圧まで届かないことがある)
      G.steam.maxMul = 1;
      const shotN = () => G.shots.fired + G.frost.hits + G.rang.thrown + G.snowB.thrown + G.volt.fired + G.prism.fired + G.hammer.hits + G.steam.full + (G.steam.maxMul > 1 ? 1 : 0), m0 = sumMats(), r0 = sub.rescues, w0_ = sub.warps, f0 = shotN();
      const st = runSub(60 * 3);
      check(sumMats() > m0 && shotN() > f0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5,
        `${G.EQUIPS[k].name}だけのサブ機も、前のブロックを撃って掘って帰る (3 分で ${sumMats() - m0} 個・${(shotN() - f0).toLocaleString()} 発)`);
      G.unequipSlot(slot, Sb.equip);
    }
    // 4) ボットだけ (掘れるブロックのそばで浮かんで待つ)。遅いので、2 回帰ってくるまで (6 分まで) 動かす
    G.unequipSlot("wing", Sb.equip); G.equipItem("bot_cloud", "bot", Sb.equip); W.bot_cloud = 12; G.dropsClear();   // (前の点検の落とし物を拾って満杯にならないように)
    {
      const m0 = sumMats(), r0 = sub.rescues, w0_ = sub.warps, t0 = sub.trips;
      let hover = 0, f0 = 0;
      runSub(60 * 6, f => { if (sub.mode === M.HOVER) hover++; f0 = f; return sub.trips - t0 >= 2; });
      check(hover > 0 && sub.trips - t0 >= 2 && sumMats() > m0 && sub.rescues === r0 && sub.warps === w0_,
        `ボットだけのサブ機は、掘れるブロックのそばで浮かんで待ち、拾って帰る (${(f0 / 30 / 60).toFixed(1)} 分で ${sub.trips - t0} 回帰り ${sumMats() - m0} 個)`);
    }
    // 4b) フラワーボットだけ (回収係。ユーザーの指示: サブ機にフラワーボットを付けたら回収してほしい): 星に落ちている山へ空気の中を飛んで行き、回収して帰る
    G.unequipSlot("bot", Sb.equip); S.owned.bot_flower = true; W.bot_flower = 1; G.equipItem("bot_flower", "bot", Sb.equip); G.dropsClear();
    {
      // 基地の左右の地面の上に、土の山を 8 つ置く
      let put = 0;
      for (const dx of [-900, -760, -620, -480, 480, 620, 760, 900]){
        const gx = G.w2g(G.BASE_X + dx);
        for (let gy = G.w2g(G.BASE_Y + G.BASE_BOT); gy < G.w2g(G.BASE_Y + G.BASE_BOT) + 60; gy++){
          if (!G.blockAlive(gx, gy)) continue;
          G.spawnDrop(G.g2w(gx) + G.BS / 2, G.g2w(gy - 1) + G.BS / 2, G.MAT_ID.soil, simT, 12); put += 12; break;
        }
      }
      for (const s of G.subs) if (s.S){ s.x = s.padX; s.y = s.padY; s.S.hp = G.subMaxHp(); s.S.cargo = {}; s.n = 0; s.docked = true; s.mode = M.DOCK; s.think = 0.2; s.pathN = 0; s.wait = 0; s.req = 0; }
      const F = G.flowerFly, soil0 = S.mats.soil || 0, t0 = sub.trips, g0 = sub.gathered, r0 = sub.rescues, w0_ = sub.warps;
      let h0 = F.head, fl = 0, sweep = 0, out = false;
      const st = runSub(60 * 5, () => {
        while (h0 !== F.head){ if (F.own[h0] === 1) fl += F.n[h0]; h0 = (h0 + 1) % F.on.length; }
        if (!sub.docked){ out = true; if (G.subStatus(sub) === "sweep") sweep++; }
        return out && sub.docked && G.drops.items === 0;
      });
      const got = (S.mats.soil || 0) - soil0;
      check(put >= 72 && out && sub.gathered - g0 >= 2 && sweep > 0 && got >= put * 0.75 && fl > 0 && sub.trips > t0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5,
        `フラワーボットだけのサブ機 (回収係) は、星に落ちている山へ飛んで行って回収し、持ち帰る (置いた ${put} 個のうち ${got} 個・山へ ${sub.gathered - g0} 回・フラワーボットが ${fl} 個・様子は「回収」)・耐久切れ・詰まり無し`);
      G.dropsClear();
      const idle0 = sub.gathered; runSub(20);
      check(sub.docked && sub.mode === M.DOCK && sub.gathered === idle0 && G.subStatus(sub) === "idle", "落ちている山が無ければ、回収係は基地で待つ");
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
      const br0 = G.broken;
      runSub(0.2);
      const rescued = sub.mode === M.RESCUE, lie = G.drops.items, br = G.broken - br0;   // (尽きる直前のフレームで掘ったブロックの分も散らばる: 1 つで 2 個まで = 素材と宝石)
      runSub(G.RESCUE_SEC + 0.5);
      check(out && rescued && lie >= drop && lie <= drop + 2 + br * 2 && cargoSum() === 0 && sub.docked && (S.mats.soil || 0) > 0,
        `サブ機の耐久が尽きると、積み荷の ${G.DROP_PCT}% (${lie} 個) をその場に落とし、基地へ引き戻されて残りを倉庫へ`);
      G.dropsClear();
    }
    /* 6b) スキル「優先採掘」(ユーザーの指示): フラグメントでサブ機に搭載し、素材を 3 つまで優先の順に指定すると (未知の素材も)、
           サブ機はその素材へ向かって掘り、それだけを拾って持ち帰る。いま取りに行けない素材 (星核) は選べない (ユーザーの指示)。
           選んだあとで届かなくなった素材を指定していても、ふだんどおりに掘る */
    {
      const SK = G.SUB_SKILLS.prio, cost = SK.cost;
      check(G.SKILL_KEYS.includes("prio") && G.PRIO_N === 3 && G.PRIO_VAL.length === 3 && G.PRIO_VAL[0] > G.PRIO_VAL[1] && G.PRIO_VAL[1] > G.PRIO_VAL[2] && G.subSkillCount("prio") === 0 && !Sb.sk.prio && Sb.prio.join() === ",,",
        `サブ機のスキル「${SK.name}」: 優先の素材は ${G.PRIO_N} つ (価値 ${G.PRIO_VAL.join(" / ")})・はじめは搭載していない`);
      // 買う: 宇宙基地でだけ・フラグメントが足りるときだけ。右パネルの機体の枠 (サブ機のとなり) にタイル
      S.fragCharge = 0; G.dropsClear();   // (共鳴があると、入港中のボットとボムが大水晶を削ってフラグメントが増え、数が合わなくなる)
      S.frag = cost - 1; goBase();
      check(!G.canBuySkill("prio") && !G.subSkillBuy("prio"), `フラグメントが ${cost.toLocaleString()} に足りなければ搭載できない`);
      S.frag = cost + 5; leaveBase();
      check(!G.subSkillBuy("prio") && !Sb.sk.prio, "スキルは宇宙基地でしか搭載できない");
      goBase(); pick("sk_prio");
      const tiles = B.els.panelTabs._html || "", hullG = tiles.slice(tiles.indexOf("g-hull"), tiles.indexOf("g-base"));
      check(hullG.indexOf('data-tab="subs"') >= 0 && hullG.indexOf('data-tab="sk_prio"') > hullG.indexOf('data-tab="subs"') && B.els.udBuyText._text === "搭載" && !B.els.udBuy.disabled && B.els.udBulk.hidden
        && (B.els.tabBody._html || "").includes("優先採掘") && (B.els.tabBody._html || "").includes("未搭載"),
        "優先採掘の「搭載」は右パネルの機体の枠、サブ機のとなり (まとめては無い・詳細にサブ機の行)");
      B.fire("udBuy", "click", {});
      check(Sb.sk.prio === 1 && S.frag === 5 && G.subSkillCount("prio") === 1 && !G.canBuySkill("prio") && B.els.udBuy.hidden && (B.els["utl-sk_prio"] || {})._text === "1/1"
        && (B.els.tabBody._html || "").includes('data-skillsub="0"'),
        `${cost.toLocaleString()} フラグメントでサブ機 1 に搭載 (タイル 1/1・詳細のサブ機の行から設定へ)`);
      // 設定の画面: 右パネルのサブ機の行から開く。星の素材ぜんぶのタイル (まだ見つけていない素材は影と「？？？」)
      const unk = G.STAR_MATS.filter(m => !S.found[m.key]).map(m => m.key);
      B.fire("tabBody", "click", { target: fakeEl("[data-skillsub]", { skillsub: "0" }) });
      const grid = B.els.skmGrid._html || "";
      check(G.skillOpen && G.isPaused() && (grid.match(/class="sk-mat/g) || []).length === G.STAR_MATS.length && unk.length > 0 && unk.every(k => grid.includes(`sk-mat unk`) && grid.includes(`data-mat="${k}"`))
        && (grid.match(/？？？/g) || []).length === unk.length,
        `設定の画面が開いてゲームが止まる: いまの星の素材 ${G.STAR_MATS.length} 種のタイル (まだ見つけていない ${unk.length} 種は影と「？？？」でも選べる)`);
      // タップで入れる: 選んでいる枠 (はじめは 1) に入り、次の空いている枠へ。同じ素材はほかの枠と入れかわる
      const sptr = (type, extra) => B.fire(type === "pointerdown" ? "skillOverlay" : "window", type, Object.assign({ pointerId: 4, clientX: 0, clientY: 0, preventDefault(){} }, extra));
      const tapMat = k => { sptr("pointerdown", { target: fakeEl(".sk-mat", { mat: k }) }); sptr("pointerup", {}); };
      const tapSlot = q => { sptr("pointerdown", { target: fakeEl(".sk-slot", { slot: String(q) }) }); sptr("pointerup", {}); };
      // (選べるのは、いまのサブ機の武器で取りに行ける素材だけ: subCanReach。ここではドリル Lv20 で届く素材を 3 つ使う)
      const [ra, rb, rc] = G.STAR_MATS.filter(m => G.subCanReach(sub, m.id)).map(m => m.key);
      tapMat(ra); tapMat(rb);
      const a1 = Sb.prio.join();
      tapSlot(0); tapMat(rb);   // 1 に rb → 2 にあった rb と入れかわる
      const a2 = Sb.prio.join();
      tapSlot(0); tapSlot(0);       // 選んでいる枠をもう一度押すと空く
      const a3 = Sb.prio.join();
      // ドラッグ: 素材を枠 3 へ / 枠 2 を枠 1 へ (入れかえ) / 枠を外へ (空ける)
      hitUnderPointer = fakeEl(".sk-slot", { slot: "2" });
      sptr("pointerdown", { target: fakeEl(".sk-mat", { mat: rc }) }); sptr("pointermove", { clientX: 40 }); sptr("pointerup", {});
      hitUnderPointer = fakeEl(".sk-slot", { slot: "0" });
      sptr("pointerdown", { target: fakeEl(".sk-slot", { slot: "1" }) }); sptr("pointermove", { clientX: 40 }); sptr("pointerup", {});
      const a4 = Sb.prio.join();
      hitUnderPointer = null;
      sptr("pointerdown", { target: fakeEl(".sk-slot", { slot: "2" }) }); sptr("pointermove", { clientX: 40 }); sptr("pointerup", {});
      const a5 = Sb.prio.join();
      check(!!rc && a1 === `${ra},${rb},` && a2 === `${rb},${ra},` && a3 === `,${ra},` && a4 === `${ra},,${rc}` && a5 === `${ra},,` && (B.els.skmSlots._html || "").includes('data-slot="2"'),
        `優先の枠: タップで順に入る (${a1}) ・同じ素材は入れかわる (${a2}) ・押して空ける (${a3}) ・ドラッグで入れる / 入れかえる (${a4}) ・外へ出して空ける (${a5})`);
      // いま取りに行けない素材 (星核: いまの武器では満タンの耐久でも掘りきれない) は選べない。タイルは暗く、掘り進みの印。タップしてもドラッグしても入らない
      {
        const before = Sb.prio.join(), far = (B.els.skmGrid._html || "").match(/<button class="sk-mat[^"]*" data-mat="core"/), lock = /data-mat="core"[^>]*><i class="sk-lock">/.test(B.els.skmGrid._html || "");
        tapMat("core");
        hitUnderPointer = fakeEl(".sk-slot", { slot: "1" });
        sptr("pointerdown", { target: fakeEl(".sk-mat", { mat: "core" }) }); sptr("pointermove", { clientX: 40 }); sptr("pointerup", {});
        hitUnderPointer = null;
        const set = G.subPrioSet(0, 1, "core"), reachAll = G.STAR_MATS.filter(m => G.subCanReach(sub, m.id)).length;
        W.drill_starter = 100; const reach100 = G.STAR_MATS.filter(m => G.subCanReach(sub, m.id)).length; W.drill_starter = 20;
        check(!G.subCanReach(sub, G.MAT_ID.core) && far && far[0].includes(" far") && lock && Sb.prio.join() === before && !set && reach100 > reachAll,
          `いま取りに行けない素材 (星核) は選べない: タイルは暗く掘り進みの印・タップもドラッグも入らない (選べる素材 ${reachAll} 種 → ドリル Lv100 なら ${reach100} 種)`);
      }
      B.fire("skmClose", "click", {});   // (キーで閉じると、この起こしたゲームで音が使えるようになり、BGM の点検の数がずれる)
      check(!G.skillOpen && !G.isPaused(), "× で閉じる");
      // 装備画面でサブ機を見ると、詳細にも「優先採掘」(押すと設定の画面)
      G.setEquipModal(true, 0);
      const eqs = B.els.eiActs._h || "";
      check(eqs.includes('data-act="skill"') && eqs.includes("s_ui_prio") && eqs.includes("s_mat_" + ra) && eqs.includes("ei-mnone"), "装備画面でサブ機を見ると、詳細に優先採掘と優先の素材 (空きは点) が出る");
      B.fire("eqmInsp", "click", { target: fakeEl("[data-act]", { act: "skill" }) });
      check(G.skillOpen && !G.equipOpen, "詳細の優先採掘を押すと、装備画面を閉じて設定の画面が開く");
      G.setSkillModal(false);
      G.setEquipModal(true, "main");
      check(!(B.els.eiActs._h || "").includes('data-act="skill"'), "自機を見ているときは優先採掘を出さない");
      G.setEquipModal(false);

      // 動かす: 宇宙基地のそばにある素材を優先にすると、その素材ばかり持ち帰る
      const near = k => { const m = G.MAT_ID[k], cx = G.w2g(sub.padX), cy = G.w2g(sub.padY); let n = 0; for (let gy = cy; gy < cy + 70; gy++) for (let gx = cx - 60; gx <= cx + 60; gx++){ const i = gy * G.D + gx; if (G.ORIG[i] === m && G.cellAlive(i)) n++; } return n; };
      // (いちばん多く残っている素材: 前の点検のサブ機は強化に足りない砂利を先に掘るので、砂利がどれだけ残るかは回ごとにちがう)
      const want = ["gravel", "flower", "clay", "sand", "wood", "leaves", "fruit", "soil"].reduce((a, k) => near(k) > (a ? near(a) : 29) ? k : a, "");
      G.subPrioSet(0, 0, ""); G.subPrioSet(0, 1, ""); G.subPrioSet(0, 2, "");
      check(!!want, `宇宙基地のそばに優先にする素材がある (${want} ${want ? near(want) : 0} 個)`);
      for (const s of G.subs) if (s.S){ s.x = s.padX; s.y = s.padY; s.S.hp = G.subMaxHp(); s.S.cargo = {}; s.n = 0; s.docked = true; s.mode = M.DOCK; s.think = 0.2; s.pathN = 0; s.wait = 0; s.req = 0; }
      G.dropsClear();
      G.subPrioSet(0, 0, want);
      const m0 = Object.assign({}, S.mats), t0 = sub.trips, r0 = sub.rescues, w0_ = sub.warps, h0 = sub.hunted, wid = G.MAT_ID[want];
      let huntF = 0, bad = 0, startHunt = false, hudIco = false, wasDock = true, gaveUp = false;
      sub.prioMiss = -1e9;
      // (届く所の優先の素材を掘りつくすと、そこからはふだんどおりに掘る = 設計どおり。前の点検がどれだけ掘ったかで、4 分のうちにそうなる回がある。
      //  見るのは掘りつくすまで: あきらめたあと、積んでいた分を下ろしたところで止める)
      const st = runSub(60 * 4, () => {
        if (sub.prioMiss > simT) gaveUp = true;
        if (gaveUp && sub.docked && !sub.n && sub.trips > t0) return true;
        if (wasDock && !sub.docked) startHunt = !!sub.hunt;
        wasDock = sub.docked;
        if (sub.hunt){ huntF++; if (startHunt) for (const k in Sb.cargo) if (k !== want) bad++; }
        if (sub.hunt === wid && !hudIco) hudIco = G.subStatus(sub) === "hunt" && G.sgSubs[0].hpA > 0.02;
        return false;
      });
      const dm = {}; let tot = 0;
      for (const k in S.mats){ const d = (S.mats[k] || 0) - (m0[k] || 0); if (d > 0){ dm[k] = d; tot += d; } }
      const share = tot ? (dm[want] || 0) / tot : 0, got = dm[want] || 0;
      check(sub.trips - t0 >= (gaveUp ? 1 : 2) && sub.hunted - h0 >= 8 && share >= 0.6 && huntF > 0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5,
        `${G.MATS[wid].name}を優先 1 にすると: ${(st.frames / 30 / 60).toFixed(1)} 分で ${sub.trips - t0} 回帰り、持ち帰った ${tot} 個のうち ${G.MATS[wid].name} ${got} 個 (${(share * 100).toFixed(0)}%。優先の素材を掘った ${sub.hunted - h0} 回)・耐久切れ・詰まり無し`
        + (gaveUp ? ` (届く所の${G.MATS[wid].name}を掘りつくしたので、そこまで)` : ""));
      check(!bad, `優先の素材を追いかけている間は、ほかの素材を拾わない (道の途中で掘った素材は置いていく。違反 ${bad})`);
      check(hudIco, "追いかけている間、サブ機の様子は「優先」で、サブ機のまわりに計器が出る (その素材の絵も)");
      check(st.ms / st.frames < 0.6 && st.nav[7] < BUDGET.navSliceMs, `優先採掘の道さがしも重くない (${(st.ms / st.frames).toFixed(3)}ms / フレーム・1 回 ${st.nav[7].toFixed(2)}ms。目安 ${BUDGET.navSliceMs}ms)`);
      // 選んだあとで届かなくなった素材 (ここでは星核を直接入れる): 指定していても、ふだんどおりに掘って帰る。設定の画面の札は「届かない」
      Sb.prio[0] = "core"; G.subPrioSync(sub); sub.prioMiss = -1e9;
      for (const s of G.subs) if (s.S){ s.x = s.padX; s.y = s.padY; s.S.hp = G.subMaxHp(); s.S.cargo = {}; s.n = 0; s.docked = true; s.mode = M.DOCK; s.think = 0.2; s.pathN = 0; s.wait = 0; s.req = 0; }
      {
        const mm = Object.values(S.mats).reduce((a, b) => a + b, 0), t1 = sub.trips, r1 = sub.rescues + sub.warps;
        let hunt = 0;
        runSub(60 * 2, () => { if (sub.hunt) hunt++; return false; });
        G.setSkillModal(true, 0);
        const sl = B.els.skmSlots._html || "";
        G.setSkillModal(false);
        check(!hunt && sub.trips > t1 && Object.values(S.mats).reduce((a, b) => a + b, 0) > mm && sub.rescues + sub.warps === r1 && sl.includes("届かない") && G.MAT_LEFT[G.MAT_ID.core] > 0,
          `選んだあとで届かなくなった素材 (星核) が優先に入っていても、ふだんどおりに掘って帰る (2 分で ${sub.trips - t1} 回・枠の札は「届かない」)`);
      }
      // 星にもう無い素材は探さない / 拾わない素材にした優先の素材は探さない
      {
        const m = G.MAT_ID.core, keep = G.MAT_LEFT[m];
        G.MAT_LEFT[m] = 0; sub.prioMiss = -1e9;
        const none = !G.subPrioReady(sub, 0);
        G.MAT_LEFT[m] = keep;
        S.skip.core = true; const skip = !G.subPrioReady(sub, 0); delete S.skip.core;
        check(none && skip && G.subPrioReady(sub, 0), "優先の素材が星に残っていない・拾わない素材にしたときは、探さない");
      }
      // 素材の数 (MAT_LEFT) は壊しても水が流れても数え直しと合う
      { const c = new Int32Array(G.MATS.length); for (let i = 0; i < G.NCELL; i++) if (G.cellAlive(i)) c[G.ORIG[i]]++; check(c.every((n, k) => n === G.MAT_LEFT[k]), "素材ごとに残っている数 (優先採掘が見る) は、壊しても水が流れても数え直しと合う"); }
      G.subPrioSet(0, 0, "");   // (このあとの点検は、優先の素材なしで)
    }
    // 7) 4 機そろえる (次のステージのぶん。しくみを見るため上限を 4 にする): 値段は順に上がり、4 機で買い止め。それぞれ別の武器で同時に動いても、詰まらず・耐久を切らさず・重くならない
    {
      goBase();
      const lim0 = G.SUB_STAGE_MAX[0];
      G.SUB_STAGE_MAX[0] = G.SUB_MAX;   // (しくみを見るため、星ごとの上限を外す)
      let paid = true;
      for (let k = 1; k < G.SUB_MAX; k++){ S.frag = G.SUB_COSTS[k]; paid = paid && G.subBuy() && S.frag === 0; }
      S.frag = 999999;
      pick("hull"); pick("subs");
      check(paid && G.subCount() === 4 && !G.canBuySub() && !G.subBuy() && !G.subNextCost() && B.els.udBuy.hidden && !B.els.udMax.hidden && (B.els.tabBody._html || "").split("data-subequip=").length === 5,
        `サブ機 2〜4 機目は ${G.SUB_COSTS.slice(1).map(c => c.toLocaleString()).join(" / ")} フラグメント。4 機そろうと買えない`);
      S.frag = 0;
      W.drill_starter = 20; W.blade_leaf = 20; W.bot_cloud = 12; W.bomb_soil = 12; S.owned.bomb_soil = true;
      for (const q of G.SLOT_KEYS) S.equip[q] = "";
      G.equipItem("drill_starter", "nose", S.subs[0].equip); G.equipItem("blade_leaf", "wing", S.subs[1].equip);
      G.equipItem("bot_cloud", "bot", S.subs[2].equip); G.equipItem("bomb_soil", "bomb", S.subs[3].equip);
      const t0 = G.subs.map(s => s.trips), r0 = G.subs.map(s => s.rescues + s.warps), m0 = sumMats();
      const st = runSub(60 * 5);
      const trips = G.subs.map((s, k) => s.trips - t0[k]), bad = G.subs.map((s, k) => s.rescues + s.warps - r0[k]);
      check(trips.every(n => n >= 1) && bad.every(n => !n) && st.allOv < 0.5 && !st.badHp && st.allMinHp > 0 && sumMats() > m0,
        `4 機 (ドリル・ブレード・ボット・ボム) を同時に 5 分: 帰った回数 ${trips.join(" / ")}・耐久切れや詰まり ${bad.join(" / ")}・いちばん減って 耐久 ${st.allMinHp}・${sumMats() - m0} 個`);
      check(st.ms / st.frames < 1.2 && st.nav[7] < BUDGET.navSliceMs,
        `4 機の処理 ${(st.ms / st.frames).toFixed(3)}ms / フレーム (道さがしは 1 つの表を順番に使う: 1 回 ${st.nav[7].toFixed(2)}ms。目安 ${BUDGET.navSliceMs}ms)`);
      // 装備を付け替える: ほかの機体に付いている装備は予備に出ない
      check(G.onSub("bomb_soil") === 4 && !G.spareEquips(S.subs[0].equip).includes("bomb_soil") && G.equipItem("bomb_soil", "bomb", S.subs[0].equip) && S.subs[3].equip.bomb === "",
        "4 機目のボムを 1 機目に付けると、4 機目からは外れる");
      for (let k = 1; k < 4; k++) for (const q of G.SLOT_KEYS) G.unequipSlot(q, S.subs[k].equip);
      runSub(60 * 2, () => G.subs.slice(1).every(s => s.docked));
      G.equipItem("drill_starter", "nose", Sb.equip);
      G.SUB_STAGE_MAX[0] = lim0;
    }
    /* 7b) 建てた増設基地も港として使う (ユーザーの指示: 拠点を活用して休む): 近くの増設基地へ帰り、積み荷を格納庫へ下ろし、そこで修復して、そこから出撃する。
          格納庫に入りきらない・武器が無いときは宇宙基地へ。大水晶を削るのは宇宙基地にいるときだけ */
    {
      const O = S.out[0], lv0 = O.lv, s = sub, X = Sb, fc0 = S.fragCharge, eq0 = Object.assign({}, X.equip);
      const strip = () => { for (const q of G.SLOT_KEYS) if (X.equip[q]) G.unequipSlot(q, X.equip); };
      strip();
      runSub(120, () => s.docked && s.at === 0 && s.mode === M.DOCK);   // (まず宇宙基地に戻す)
      O.lv = 1; O.silo = {};
      G.equipItem("drill_starter", "nose", X.equip);
      const ox = s.pX[1], oy = s.pY[1], th = G.OUT_ANGS[0];
      s.x = ox + Math.cos(th) * 320; s.y = oy + Math.sin(th) * 320; s.vx = s.vy = 0;   // (西の基地の外の空中)
      s.docked = false; s.at = -1; s.fromP = 0; s.homeE = -1; s.track = 0;
      X.hp = Math.floor(G.subMaxHp() / 2); X.cargo = { stone: 20 }; s.n = 20;
      const r0 = s.outRests, b0 = s.outBanked, res0 = s.rescues + s.warps;
      G.subGoHome(s, false);
      const goOut = s.port === 1;
      runSub(60, () => s.mode === M.DOCK && s.at === 1);
      const siloN = O.silo.stone || 0, atOut = s.mode === M.DOCK && s.at === 1 && s.outRests === r0 + 1 && siloN === 20 && s.outBanked === b0 + 20 && !s.n && !Object.keys(X.cargo).length;
      S.fragCharge = 200;
      const crys = !G.shipAtCrystal(s.ship) && G.shipAtCrystal(G.subs[1].ship);   // (2 機目は宇宙基地の発着台にいる)
      S.fragCharge = fc0;
      // 修復は 増設基地の速さ (宇宙基地の outRep %)
      const h0 = X.hp; runSub(4); const rate = (X.hp - h0) / 4, want = G.repairRate() * G.outRep(0) / 100;
      const rep = Math.abs(rate - want) <= 1 && rate < G.repairRate() && s.at === 1;
      // 満タンになると、そこから出撃する
      let leftAt = -1, leftD = 0;
      runSub(120, () => { if (!s.docked){ leftAt = s.fromP; leftD = Math.hypot(s.x - ox, s.y - oy); return true; } return false; });
      const dep = leftAt === 1 && leftD < 260;
      // 格納庫に入りきらない・武器が無いときは、宇宙基地を選ぶ
      s.x = ox; s.y = oy; X.cargo = { stone: 5 }; s.n = 5;
      const pickOut = G.subPortPick(s);
      O.silo = { stone: G.outCap(0) - 2 }; const pickFull = G.subPortPick(s); O.silo = {};
      strip(); const pickNoW = G.subPortPick(s);
      X.cargo = {}; s.n = 0;
      runSub(150, () => s.docked && s.at === 0 && s.mode === M.DOCK);   // (武器を外されたので、宇宙基地へ帰る)
      const backMain = s.docked && s.at === 0 && s.mode === M.DOCK && s.rescues + s.warps === res0;
      check(goOut && atOut && crys && rep && dep && pickOut === 1 && pickFull === 0 && pickNoW === 0 && backMain,
        `サブ機は建てた増設基地も港として使う: 近い西の基地へ帰って 積み荷 20 を格納庫へ下ろし、そこで修復 (1 秒に ${rate.toFixed(1)}・宇宙基地の ${G.outRep(0)}%) して、そこから出撃する。`
        + `格納庫に入りきらない・武器が無いときは宇宙基地へ・大水晶を削るのは宇宙基地にいるときだけ`
        + (goOut && atOut && crys && rep && dep && pickOut === 1 && pickFull === 0 && pickNoW === 0 && backMain ? ""
          : ` (帰る港 ${s.port}/${goOut}・着いた ${atOut}(港 ${s.at} 休んだ ${s.outRests - r0} 格納庫 ${siloN})・大水晶 ${crys}・修復 ${rep}(${rate} / ${want})・出撃 ${dep}(${leftAt} ${leftD | 0})・選ぶ ${pickOut}/${pickFull}/${pickNoW}・宇宙基地へ ${backMain})`));
      O.lv = lv0; O.silo = {};
      for (const q in eq0) if (eq0[q]) G.equipItem(eq0[q], q, X.equip);   // (もとの装備に戻す)
    }
    // 8) 水はサブ機に流れ込まない・保存して読み込んでも残る
    {
      sub.out = true; const j = G.w2g(sub.y) * G.D + G.w2g(sub.x), wt = G.waterTouchesPlayer(j); sub.out = false;
      check(wt, "水はサブ機のいるセルに流れ込まない");
      Sb.cargo = { clay: 5 }; sub.n = 5;
      S.subs[0].prio = ["fossil", "", "core"]; G.subPrioSync(G.subs[0]);   // (選べるかは見ない: 保存の点検)
      B.fire("window", "pagehide", {});
      const B5 = boot(); B5.step(1);
      const s5 = B5.G.state.subs;
      check(s5.length === 4 && s5[0].equip.nose === "drill_starter" && s5[0].cargo.clay === 5 && B5.G.subs[0].n === 5 && B5.G.subs[3].S === s5[3] && B5.G.state.equip.nose === "",
        "4 機のサブ機・その装備と積み荷は、保存して読み込んでも残る");
      check(s5[0].sk.prio === 1 && s5[0].prio.join() === "fossil,,core" && B5.G.subs[0].rank[B5.G.MAT_ID.fossil] === 1 && B5.G.subs[0].rank[B5.G.MAT_ID.core] === 3 && !s5[1].sk.prio && s5[1].prio.join() === ",,",
        "サブ機のスキルと優先の素材も、保存して読み込んでも残る");
      G.subPrioSet(0, 0, ""); G.subPrioSet(0, 2, "");
      Sb.cargo = {}; sub.n = 0;
    }
    // 8b) 秘宝だけ (ユーザーの指示: 秘宝もサブ機が使う): 付けている秘宝のうちいちばん強いものを道具にして、機首を向けて近づき、掘って帰る
    //     (ほかの点検が見る基地のまわりの地形を変えないように、ここで。ほかのサブ機も動くので、このサブ機が持ち帰った数で見る)
    {
      const eqKeep = Object.assign({}, Sb.equip);
      for (const q of G.SLOT_KEYS) G.unequipSlot(q, Sb.equip);
      const ks = G.SWORD_LIST.filter(s => s.tier === 3 && !s.around).slice(0, 2).map(s => s.key);
      S.swords = { [ks[0]]: 1, [ks[1]]: 1 }; S.swordOn = {}; G.swordLoad();
      G.swordPut(ks[0], "0"); G.swordPut(ks[1], "0");
      const tool = G.subTool(sub), best = ks.map(k => G.SWORDS[k]).sort((a, b) => G.swordDmg(sub.ship, b) * G.swordHz(b) - G.swordDmg(sub.ship, a) * G.swordHz(a))[0];
      const fired = () => ks.reduce((a, k) => a + G.sword.fired[G.SWORDS[k].i], 0), f0 = fired(), bk = () => sub.banked + sub.outBanked, b0 = bk(), r0 = sub.rescues, w0_ = sub.warps;
      const st = runSub(60 * 3);
      check(tool && tool.kind === "sword" && tool.sw === best && G.SWORD_SHIP[sub.ship.id] === 2 && fired() > f0 && bk() > b0 && sub.rescues === r0 && sub.warps === w0_ && st.maxOv < 0.5,
        `秘宝だけのサブ機も、いちばん強い秘宝 (${best.name}) を向けて掘って帰る (3 分で ${bk() - b0} 個・秘宝の攻撃 ${(fired() - f0).toLocaleString()} 回)`);
      S.swords = {}; S.swordOn = {}; G.swordLoad(); G.swordClear();
      for (const q in eqKeep) if (eqKeep[q]) G.equipItem(eqKeep[q], q, Sb.equip);
    }
    // 9) 終盤: 基地のまわりを掘りつくしても止まらない。星の反対側・中心・拾わない素材・硬くて時間のかかるブロックまで、最後の 1 個まで壊す (ユーザーの指示)
    {
      const keepBy = [], R = (x, y) => Math.hypot(x, y);
      // 4 か所 (反対側の地表・左右の地表・星の中心) に少しずつだけ残して、あとは全部壊したことにする
      for (let i = 0; i < G.NCELL; i++){
        if (!G.cellAlive(i)) continue;
        const gx = i % G.D - G.GC, gy = ((i / G.D) | 0) - G.GC, far = gy > G.SEA - 4 && Math.abs(gx) < 2, side = Math.abs(gx) > G.SEA - 2 && Math.abs(gy) < 2, core = R(gx, gy) < 3.2;
        if (far || side || core) keepBy.push(i); else { G.DEAD[i] = 1; G.HP[i] = 0; }
      }
      G.computeLight(); G.dropsClear(); G.bombsClear(); G.shotsClear();
      G.setBroken(G.PLANET_TOTAL - keepBy.length);
      for (const q of G.SLOT_KEYS){ S.equip[q] = ""; for (const X of S.subs) X.equip[q] = ""; }
      const cases = [["gun_water", "nose", 0, 60], ["blade_leaf", "wing", 1, 60], ["bot_cloud", "bot", 2, 100], ["drill_starter", "nose", 3, 30]];
      for (const [k, slot, n, lv] of cases){ S.owned[k] = true; W[k] = lv; G.equipItem(k, slot, S.subs[n].equip); }
      S.hullLv = 20; S.lv = 12; S.fac.dock = 12; S.skip = { water: true, soil: true, sand: true, stone: true, grass: true };   // 拾わない素材も、ほかに無ければ掘る
      for (const s of G.subs){ s.x = s.padX; s.y = s.padY; s.S.hp = G.subMaxHp(); s.S.cargo = {}; s.n = 0; s.docked = true; s.mode = M.DOCK; s.think = 0.2; s.pathN = 0; s.wait = 0; s.req = 0; }
      const n0 = keepBy.length, w1 = G.subs.map(s => s.warps), r1 = G.subs.map(s => s.rescues);
      let sec = 0, last = 0, left = n0, idle = 0;
      const st = runSub(60 * 60, f => {
        if (f % 30) return false;
        sec = f / 30;
        let m = 0; for (const s of G.subs) if (G.subStatus(s) === "idle") m++;
        if (m === 4) idle++;
        const l = keepBy.reduce((a, i) => a + (G.DEAD[i] ? 0 : 1), 0);
        if (l !== left){ left = l; last = sec; }
        return !left;
      });
      const warps = G.subs.map((s, k) => s.warps - w1[k]), resc = G.subs.map((s, k) => s.rescues - r1[k]);
      check(!left && warps.every(n => n <= 1) && resc.every(n => !n) && st.allOv < 0.5, `終盤 (反対側・左右・中心に ${n0} 個だけ残した星) でもサブ機は止まらず、${left ? `残り ${left} 個` : `${(sec / 60).toFixed(1)} 分で最後の 1 個まで壊す`} (引き戻し ${warps.join(" / ")}・耐久切れ ${resc.join(" / ")}・4 機とも待機 ${idle} 秒)`);
      check(st.ms / st.frames < 0.3, `星全体から探しても重くない (平均 ${(st.ms / st.frames).toFixed(3)}ms / フレーム・4 機・道さがし 1 回 ${st.nav[7].toFixed(2)}ms)`);
    }
    // 10) 硬い地層: 地表を掘りつくした星では、地表の素材で強くしたサブ機 (と地圧の消えた浅い層) を掘って帰れる。はじめの武器では歯が立たない (ユーザーの指示)
    {
      G.dropsClear(); G.bombsClear(); G.shotsClear();
      for (let i = 0; i < G.NCELL; i++) if (G.GEN[i]){ G.ORIG[i] = G.GEN[i]; G.DEAD[i] = G.LAYER[i] ? 0 : 1; G.HP[i] = G.LAYER[i] ? 1 : 0; }
      hardPlanet(G); G.computeLight(); G.waterWakeAll(); G.setBroken(G.layers.total[0]);
      for (const q of G.SLOT_KEYS){ S.equip[q] = ""; for (const X of S.subs) X.equip[q] = ""; }
      for (const [k, slot, n, lv] of [["gun_water", "nose", 0, 45], ["gun_sand", "wing", 1, 70], ["drill_starter", "nose", 2, 40], ["blade_leaf", "wing", 2, 70], ["bomb_mushroom", "bomb", 0, 70], ["bot_cloud", "bot", 3, 70]]){ S.owned[k] = true; W[k] = lv; G.equipItem(k, slot, S.subs[n].equip); }
      S.hullLv = 3; S.lv = 13; S.fac.dock = 16; S.cargoLv = 28; S.skip = {};
      for (const s of G.subs){ s.x = s.padX; s.y = s.padY; s.S.hp = G.subMaxHp(); s.S.cargo = {}; s.n = 0; s.docked = true; s.mode = M.DOCK; s.think = 0.2; s.pathN = 0; s.wait = 0; s.req = 0; }
      const b0 = G.layers.left[1], r1 = G.subs.map(s => s.rescues + s.warps), m1 = sumMats(), p0 = G.layers.press[1];
      G.nav.sliceMax = 0;
      const st = runSub(60 * 15), dug = b0 - G.layers.left[1], bad = G.subs.map((s, k) => s.rescues + s.warps - r1[k]);
      check(p0 === 0 && dug > 60 && sumMats() > m1 && bad.every(n => n <= 2) && st.allOv < 0.5,
        `硬い浅い層 (HP × ${G.LAYERS[1].hp}): 地表の素材で強くしたサブ機 4 機が 15 分で ${dug} 個壊し ${sumMats() - m1} 個持ち帰る (耐久切れ・引き戻し ${bad.join(" / ")})`);
      // はじめのドリルで浅い層の土を 1 つ壊す時間
      const at = G.LAYER.findIndex((k, i) => k === 1 && G.cellAlive(i) && G.ORIG[i] === G.MAT_ID.soil), e = G.EQUIPS.drill_starter;
      const sec = Math.ceil(G.MAXHP[at] / G.cellDmg(e.dmg[0], at)) / e.hz;
      // (ユーザーの声「化石が強すぎる・ほかの武器が弱すぎる」で、浅い層はふつうの武器で突破できるように 120 → 20 倍にした。はじめのドリルでは 10 分 → 2 分より長く = 地表よりぐっと硬い)
      check(sec > 120, `地圧が無くても、はじめのドリルでは浅い層の土 1 つに ${(sec / 60).toFixed(0)} 分 (地表の草は ${Math.ceil(G.MATS[G.MAT_ID.grass].hp / e.dmg[0]) / e.hz} 秒)`);
      check(G.layers.left.every((n, k) => { let c = 0; for (let i = 0; i < G.NCELL; i++) if (G.LAYER[i] === k && G.cellAlive(i)) c++; return c === n; }), "地層に残っている数は、壊しても水が流れても数え直しと合う");
      softPlanet(G);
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

/* オプション (ユーザーの指示: 自機にだけ付く随伴機・機体の枠で買う・余った装備も付けられる。game/option.js)。
   新しいゲームを別に起こして、買う → 装備を付ける → ついてくる → 掘る → 保存して読み込む、まで (このあとの点検のセーブを変えない) */
{
  const snap = Object.assign({}, store);
  for (const k in store) delete store[k];
  const B = boot(), G = B.G, S = G.state, p = G.player, W = S.wlv;
  softPlanet(G);
  B.fire("startBtn", "click", {}); B.step(2);
  const goBase = () => { p.x = G.BASE_X; p.y = G.BASE_Y; B.step(15); };
  const leaveBase = () => { p.x = G.BASE_X + G.BASE_HALF_W + 300; p.y = G.BASE_Y; B.step(15); };
  const toSurface = () => { let y = -6000; while (G.locationAt(0, y).depth < -0.6) y += 2; p.x = 0; p.y = y; p.angle = Math.PI / 2; };
  const pick = k => B.fire("panelTabs", "click", { target: fakeEl("[data-tab]", { tab: k }) });
  const O1 = G.opts[0], O2 = G.opts[1], C = G.dropCol;
  // a. しくみ: 船 (SHIPS) の 5・6 番目。耐久・積み荷は持たず、拾った物は自機へ
  {
    const ids = G.opts.map(o => o.ship.id), sub = 1 + G.SUB_MAX;
    const own = G.opts.every(o => C.own[o.ship.id] === 0);
    check(G.OPT_MAX === 2 && G.OPT_COSTS.join() === "3000,12000" && G.SHIPS.length === 1 + G.SUB_MAX + G.OPT_MAX && G.SHIPS.length <= G.SHIP_ID_MAX
      && ids.join() === `${sub},${sub + 1}` && G.opts.every(o => G.SHIPS[o.ship.id] === o.ship && o.ship.opt === o && !o.ship.sub && !o.ship.active()) && own,
      `オプションは 2 機まで (値段 ${G.OPT_COSTS.map(c => c.toLocaleString()).join(" / ")})・船の番号 ${ids.join(" / ")} (船は ${G.SHIPS.length} / ${G.SHIP_ID_MAX})・拾った物は自機の積み荷へ`);
  }
  // b. 買う: 宇宙基地でだけ・フラグメントが足りるときだけ・右パネルの機体の枠 (サブ機の前)
  const C0 = G.OPT_COSTS[0];
  S.frag = C0 - 1; goBase();
  check(!G.canBuyOpt() && !G.optBuy() && !G.optCount(), `フラグメントが ${C0.toLocaleString()} に足りなければオプションは買えない`);
  S.frag = C0 + 5; leaveBase();
  check(!G.optBuy() && !G.optCount(), "オプションは宇宙基地でしか買えない");
  goBase(); pick("opts");
  {
    const tiles = B.els.panelTabs._html || "", hullG = tiles.slice(tiles.indexOf("g-hull"), tiles.indexOf("g-base"));
    const ok0 = hullG.includes('data-tab="opts"') && hullG.indexOf('data-tab="opts"') < hullG.indexOf('data-tab="subs"') && B.els.udBuyText._text === "購入" && !B.els.udBuy.disabled && B.els.udBulk.hidden
      && (B.els.tabBody._html || "").includes("0/2<");
    B.fire("udBuy", "click", {}); B.step(2);
    const d = Math.hypot(O1.x - p.x, O1.y - p.y);
    check(ok0 && G.optCount() === 1 && S.frag === 5 && O1.ship.active() && Math.abs(d - Math.hypot(G.OPT_POS[0][0], G.OPT_POS[0][1])) < 6 && Object.values(S.opts[0].equip).every(v => !v),
      `「購入」は右パネルの機体の枠 (サブ機の前・まとめては無い)。${C0.toLocaleString()} フラグメントで買うと、自機のそば (${d.toFixed(0)}) に何も付けずに来る`);
    pick("hull"); pick("opts");
    check((B.els.tabBody._html || "").includes('data-optequip="0"') && (B.els.tabBody._html || "").includes("1/2<") && B.els.udBuy.disabled, "詳細にオプションの行 (押すと装備画面)・2 機目はフラグメントが足りないと押せない");
    S.frag = G.OPT_COSTS[1]; pick("hull"); pick("opts");
    B.fire("udBuy", "click", {}); B.step(2);
    S.frag = 999999; pick("hull"); pick("opts");
    check(G.optCount() === 2 && !G.optNextCost() && !G.canBuyOpt() && !G.optBuy() && G.optCount() === 2 && B.els.udBuy.disabled && (B.els.tabBody._html || "").includes("2/2<"), "2 機買うともう買えない (2/2)");
    S.frag = 0;
  }
  // c. 余った装備を付ける: どの機体も付けていない装備を付ける・付けると自機から外れる
  for (const k of ["blade_leaf", "bot_cloud", "gun_water", "gun_sand", "bomb_soil", "bot_flower"]) if (G.EQUIPS[k]){ S.owned[k] = true; W[k] = W[k] || 1; }
  {
    const E1 = S.opts[0].equip, E2 = S.opts[1].equip;
    const spare0 = G.spareEquips().includes("blade_leaf");
    G.equipItem("blade_leaf", "wing", E1);
    const moved = G.equipItem("drill_starter", "nose", E1);
    check(spare0 && moved && E1.wing === "blade_leaf" && E1.nose === "drill_starter" && S.equip.nose === "" && G.onOpt("drill_starter") === 1 && G.onOpt("blade_leaf") === 1
      && !G.isEquipped("drill_starter") && !G.spareEquips().includes("drill_starter") && !G.spareEquips().includes("blade_leaf"),
      "余った装備 (リーフブレード) をオプションに付けられる・自機のドリルを付けると自機からは外れる (予備にも出ない)");
    G.equipItem("drill_starter");
    check(S.equip.nose === "drill_starter" && E1.nose === "" && !G.onOpt("drill_starter"), "自機に付け直すと、オプションからは外れる");
    G.equipItem("gun_water", "nose", E2); G.equipItem("bot_cloud", null, E2);
    check(E2.nose === "gun_water" && G.SLOT_KEYS.some(q => q.startsWith("bot") && E2[q] === "bot_cloud") && G.onOpt("bot_cloud") === 2, "2 機目のオプションにも、別の装備 (水鉄砲・クラウドボット) を付けられる");
  }
  // d. 装備画面: 艦隊のカードで OP1 / OP2 に切り替え・倉庫の装備を押すと付く・機体の宝石 (胴) は無い
  {
    const ptr = (type, x, extra) => B.fire(type === "pointerdown" ? "equipOverlay" : "window", type, Object.assign({ pointerId: 1, clientX: x, clientY: 0, preventDefault(){} }, extra));
    G.setEquipModal(true, "o0");
    const card = (B.els.eqmWho._h || "").includes('class="eqf on opt" data-who="o0"') && (B.els.eqmWho._h || "").includes('data-who="o1"') && !B.els.eqmWho.hidden;
    const art = (B.els.eqmShip._html || "").includes("#ffa94d") && B.els.eqmHull.hidden;
    G.eqmSetFocus("wing");
    ptr("pointerdown", 0, { target: fakeEl(".eqi", { key: "gun_sand" }) }); ptr("pointerup", 0);
    const E1 = S.opts[0].equip;
    check(G.eqmWho === "o0" && card && art && E1.wing === "gun_sand" && G.onOpt("gun_sand") === 1 && !G.onOpt("blade_leaf"),
      "装備画面の艦隊のカードでオプションに切り替えられる (琥珀の絵・胴の宝石の枠は出ない)・倉庫の装備を押すとオプションに付く");
    B.fire("eqmWho", "click", { target: fakeEl("[data-who]", { who: "main" }) });
    const back = G.eqmWho === "main";
    G.setEquipModal(true, "o5");
    check(back && G.eqmWho === "main", "持っていないオプションを開こうとすると自機に戻る");
    G.setEquipModal(false);
    // 強化の詳細の「付ける機体」(OP1 / OP2) でも付け替えられる
    goBase(); pick("blade_leaf");
    const chip = (B.els.tabBody._html || "").includes('data-who="o0"') && (B.els.tabBody._html || "").includes("OP1");
    B.fire("tabBody", "click", { target: fakeEl("[data-who]", { key: "blade_leaf", who: "o0" }) });
    check(chip && E1.wing === "blade_leaf" && G.onOpt("blade_leaf") === 1 && G.spareEquips().includes("gun_sand"), "強化の詳細の「付ける機体」に OP1 / OP2 があり、押すとオプションに付く (前の装備は予備へ)");
    B.fire("tabBody", "click", { target: fakeEl("[data-optequip]", { optequip: "1" }) });
    check(G.equipOpen && G.eqmWho === "o1", "詳細のオプションの行を押すと、そのオプションの装備画面が開く");
    G.setEquipModal(false);
  }
  // e. ついてくる: 自機の向きに合わせた両脇へ寄る・離れすぎたらすぐ移る
  {
    leaveBase();
    p.angle = 0; B.step(60);
    const near = G.opts.every(o => { G.optSpot(o.q); return Math.hypot(o.x - G.optAt.x, o.y - G.optAt.y) < 3; });
    const side = O1.y < p.y && O2.y > p.y;
    p.angle = Math.PI / 2; B.step(60);
    const turn = O1.x > p.x && O2.x < p.x && Math.abs(O1.angle - p.angle) < 0.05;
    p.x += G.OPT_SNAP * 3; B.step(1);
    const snapd = G.opts.every(o => Math.hypot(o.x - p.x, o.y - p.y) < 50);
    check(near && side && turn && snapd, "オプションは自機の両脇についてくる (自機が向きを変えると回りこむ・機首も同じ向き)・遠くへ移ると すぐそばへ");
  }
  // f. 掘る: 自機の武器が無くてもオプションが掘る・素材は自機が拾う・耐久の減る速さは変わらない・耐久が尽きると撃たない
  {
    const E1 = S.opts[0].equip, E2 = S.opts[1].equip;
    for (const q of G.SLOT_KEYS){ S.equip[q] = ""; E2[q] = ""; }
    E1.wing = ""; S.owned.drill_starter = true; G.equipItem("drill_starter", "nose", E1);
    G.dropsClear(); S.cargo = {}; G.cargoRecount();
    toSurface(); B.step(10);
    const dead0 = (() => { let n = 0; for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i] && !G.cellAlive(i)) n++; return n; })();
    S.hp = 80; G.energy.debt = 0;
    B.step(60 * 5);
    const used = 80 - S.hp;
    B.step(60 * 3);
    const dead1 = (() => { let n = 0; for (let i = 0; i < G.NCELL; i++) if (G.ORIG[i] && !G.cellAlive(i)) n++; return n; })();
    const got = G.cargo.n;
    check(dead1 > dead0 && got > 0 && used <= 5 * (G.ENERGY_TIME + G.ENERGY_WORK) + 1,
      `自機に武器が無くても、オプションのドリルが掘る (${dead1 - dead0} 個)・素材は自機が拾う (積み荷 ${got})・耐久は 5 秒で ${used} (自機だけで掘るのと同じ 1 秒 ${G.ENERGY_TIME + G.ENERGY_WORK} まで)`);
    // 自機とオプション 2 機が同時に掘っても、減る速さは同じ
    G.equipItem("blade_leaf", "wing", S.equip); G.equipItem("gun_water", "nose", E2);
    toSurface(); B.step(10);
    S.hp = 80; G.energy.debt = 0;
    B.step(60 * 5);
    const used3 = 80 - S.hp;
    check(used3 <= 5 * (G.ENERGY_TIME + G.ENERGY_WORK) + 1, `自機とオプション 2 機が同時に掘っても、耐久の減る速さは変わらない (5 秒で ${used3})`);
    // 耐久が尽きると撃たない (救難の前に直に回す)
    toSurface(); G.optSpot(0); O1.x = G.optAt.x; O1.y = G.optAt.y;
    S.hp = 0; const hp0 = Float64Array.from(G.HP);
    for (let f = 0; f < 60; f++) G.updateOpts(1 / 60, B.now() + f * 16);
    let hit = 0; for (let i = 0; i < G.NCELL; i++) if (G.HP[i] !== hp0[i]) hit++;
    check(!O1.ship.live() && !hit, "自機の耐久が尽きると、オプションも撃たない");
    S.hp = G.shipMaxHp();
  }
  // g. 重さ: 2 機に武器を付けて掘る間の updateOpts
  {
    // (自機を少しずつ地面へ沈める = オプションがいつもブロックに当たる。動かすのは updateOpts だけ)
    toSurface(); B.step(5);
    const E1 = S.opts[0].equip;
    W.drill_starter = 60; W.gun_water = 60; G.equipItem("gun_sand", "wing", E1);
    let ms = 0, worst = 0; const N = 240, hp0 = Float64Array.from(G.HP);
    for (let f = 0; f < N; f++){
      p.y += 0.6;
      const t0 = performance.now(); G.updateOpts(1 / 60, B.now() + f * 16); G.updateShots(1 / 60, B.now() + f * 16);
      const t = performance.now() - t0; ms += t; worst = Math.max(worst, t);
    }
    let hit = 0; for (let i = 0; i < G.NCELL; i++) if (G.HP[i] !== hp0[i]) hit++;
    check(hit > 10 && ms / N < 0.5, `オプション 2 機 (ドリル・サンドガン / 水鉄砲) が掘り続けても軽い (${hit} 個に当てて 平均 ${(ms / N).toFixed(3)}ms / フレーム・いちばん重い ${worst.toFixed(2)}ms)`);
    G.shotsClear(); W.drill_starter = 1; W.gun_water = 1;
  }
  // h. 描く: 焼いた機体と装備・自機とつなぐ光
  {
    G.setZoom(1.1);
    const c0 = B.calls.n, b0 = B.calls.bad.length; G.drawOpts(B.now()); const nc = B.calls.n - c0;
    check(nc > 3 && B.calls.bad.length === b0, `オプションを描く (描画命令 ${nc} 回)`);
  }
  // i. 保存と読み込み: 装備はそのまま・ほかの機体と重なる装備は外す
  {
    goBase(); G.saveState();
    const sv = JSON.parse(store[G.SAVE_KEY]);
    sv.opts[1].equip.nose = sv.equip.wing;   // (自機のリーフブレードを 2 機目にも書いた、こわれたセーブ)
    sv.opts.push({ equip: {} });              // (3 機目は無い)
    store[G.SAVE_KEY] = JSON.stringify(sv);
    const B2 = boot(), G2 = B2.G, S2 = G2.state;
    check(S2.opts.length === 2 && S2.opts[0].equip.nose === "drill_starter" && S2.equip.wing === "blade_leaf" && S2.opts[1].equip.nose === "" && G2.opts[0].ship.active() && Object.keys(S2.opts[0]).join() === "equip",
      "オプションは保存される (読み込むと装備もそのまま・ほかの機体と重なる装備と 3 機目は捨てる)");
  }
  for (const k in store) delete store[k];
  Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
}

/* 星核砲と次の星 (ユーザーの指示: 星核で組み上げ・大水晶を撃ち抜く・基地ごと次の星へ。次の星は霧のゴシック工業都市「ネオンの星」)。
   新しいゲームを別に起こして、組み上げ → 撃つ → 砕く → 旅立つ → 次の星で起動する、まで */
{
  const snap = Object.assign({}, store), log0 = consoleLog.length;
  for (const k in store) delete store[k];
  const B1 = boot(), G1 = B1.G, S = G1.state;
  B1.fire("startBtn", "click", {}); B1.step(2);
  // 組み上げ: 宇宙基地でだけ・星核で 1 段ずつ
  const core = G1.CANNON_COST.reduce((a, c) => a + (c.core || 0), 0);
  S.mats.core = core;
  G1.base.docked = false; const outside = !G1.cannonBuild(); G1.base.docked = true;
  let n = 0;
  while (n < 20 && G1.cannonBuild()) n++;
  check(outside && n === G1.CANNON_COST.length && G1.cannonDone() && !S.mats.core && G1.cannonCost() === null && G1.CANNON_COST.every(c => Object.keys(c).join() === "core"),
    `星核砲: 宇宙基地でだけ・星核 ${core} 個で ${n} 段組み上がる (基地の外では組めない)`);
  // 撃つ: 入港中に共鳴が CANNON_CHARGE あれば CANNON_CD 秒ためて 1 発 (大水晶に 威力 − 装甲・同じ数のフラグメント)
  const rest = 5;
  S.fragCharge = G1.CANNON_CHARGE * G1.FRAG_COST + rest;
  const hp0 = G1.crystalAlive() ? S.crystalHp : G1.CRYSTAL_HP, fn0 = G1.crystal.fragN, c0 = B1.calls.n;
  B1.step(Math.ceil(G1.CANNON_CD * 60) + 40);
  G1.drawCannon(B1.now());
  const shot = hp0 - S.crystalHp;
  check(G1.cannon.shots === 1 && shot === G1.crystalDmg(G1.CANNON_DMG) && S.fragCharge === rest && G1.crystal.fragN - fn0 === G1.CANNON_CHARGE && B1.calls.n > c0 && !B1.calls.bad.length,
    `星核砲を撃つ: ${G1.CANNON_CD} 秒ためて大水晶に ${shot.toLocaleString()} (共鳴 ${G1.CANNON_CHARGE} → フラグメント ${G1.CANNON_CHARGE * G1.fragYield()})・足りなくなると止まる (大水晶 ${Math.ceil(G1.CRYSTAL_HP / shot)} 発分)`);
  // 砕く → 旅立ちの画面 → 次の星へ (積み荷は倉庫へ・星核砲と大水晶は新しく)
  S.crystalHp = 100; S.fragCharge = G1.CANNON_CHARGE * G1.FRAG_COST;
  S.cargo = { stone: 7 }; S.mats.stone = 3; S.lv = 9; S.frag = 1234;
  B1.step(Math.ceil(G1.CANNON_CD * 60) + 40);
  const broke = !G1.crystalAlive() && G1.cannon.broke;
  B1.step(60 * 3);
  const opened = G1.travelOpen;
  let reloaded = 0;
  // 遺跡のゴーレムとワープ門 (はじまりの星でだけ作れる): 作ったものは次の星でも動く。ゴーレムが抱えている素材と運んでいるブロックは倉庫へ
  S.golem.lv = 2; S.golem.bag = { ruin: 4 }; S.gate = [1, 0];
  { const Q = G1.golemFallQ; Q.n = 1; Q.m[0] = G1.MAT_ID.soil; }   // (落としている途中のブロック)
  const ru0 = S.mats.ruin || 0, so0 = S.mats.soil || 0;
  const went = G1.starTravel(() => { reloaded++; }), sv = JSON.parse(store[G1.SAVE_KEY] || "{}");
  check(broke && opened && went && reloaded === 1 && sv.stage === 1 && sv.cannon === 0 && sv.crystalHp === null && sv.mats.stone === 10 && !Object.keys(sv.cargo).length && sv.lv === 9 && sv.frag >= 1234 && !store[G1.PLANET_KEY],
    "大水晶が砕けると旅立ちの画面・次の星へ: 積み荷は倉庫へ、レベル・フラグメントはそのまま、星核砲と大水晶と惑星は新しく"
    + (broke && opened && went ? "" : ` (砕けた ${broke}・画面 ${opened}・旅立ち ${went})`));
  // 次の星 (ネオンの星) で起動: 地形が違う・しくみ (ブロック数・洞窟の水・基地のすきま) は同じ・サブ機は 4 機まで買える
  const B2 = boot(), G2 = B2.G;
  B2.fire("startBtn", "click", {}); B2.step(3);
  {
    const S2 = G2.state;
    S2.mats.ruin = 9999; S2.mats.vine = 999; S2.mats.iris = 999;
    const noMake = !G2.golemUpgrade() && !G2.gateBuild(1);
    check(sv.mats.ruin === ru0 + 4 && sv.mats.soil === so0 + 1 && sv.golem.lv === 2 && !Object.keys(sv.golem.bag).length && !Object.keys(sv.golem.fall || {}).length && G2.golemBuilt() && G2.gateBuilt(0)
      && !G2.ruinsHere() && noMake && G2.PANEL_ITEMS.golem && G2.PANEL_ITEMS.gate0 && !G2.PANEL_ITEMS.gate1 && G2.golemLv() === 2,
      "遺跡のゴーレムとワープ門は、はじまりの星でだけ作れる。作ったものは次の星でも動く (旅立つとき、ゴーレムの積み荷と落としている途中のブロックは倉庫へ)・まだ作っていない門は次の星の右パネルに並ばない");
    S2.mats.ruin = 0; S2.mats.vine = 0; S2.mats.iris = 0;
  }
  let air = 0, wet = 0, diff = 0, top = Infinity, inside = 0;
  for (let i = 0; i < G2.NCELL; i++){
    if (G2.BACK[i] && !G2.ORIG[i]) air++;
    if (G2.BACK[i] && G2.ORIG[i] === G2.LIQ) wet++;
    if (G2.ORIG[i] !== G.GEN[i]) diff++;
  }
  {
    const x0 = G2.w2g(G2.BASE_X - G2.BASE_HALF_W - 40), x1 = G2.w2g(G2.BASE_X + G2.BASE_HALF_W + 40), y0 = G2.w2g(G2.BASE_Y + G2.BASE_TOP - 40), y1 = G2.w2g(G2.BASE_Y + G2.BASE_LOW + 8 * G2.BS);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++){
      if (!G2.blockAlive(gx, gy)) continue;
      top = Math.min(top, G2.g2w(gy));
      if (G2.g2w(gy) < G2.BASE_Y + G2.BASE_LOW) inside++;
    }
  }
  const gap = (top - (G2.BASE_Y + G2.BASE_LOW)) / G2.BS;
  check(G2.STAGE === 1 && G2.NEON && G2.PLANET_NAME !== G.PLANET_NAME && G2.BIOMES[0].name !== G.BIOMES[0].name && G2.state.mats.stone === 10 && G2.state.lv === 9 && G2.state.frag >= 1234 && G2.crystalAlive() && G2.state.crystalHp === G2.CRYSTAL_HP && !G2.cannonLv() && G2.atBase() && G2.subStarMax() === 4 && G2.subNextCost() === G2.SUB_COSTS[G2.subCount()] && !G2.starNext(),
    `${G2.PLANET_NAME}: 宇宙基地から始まる・倉庫とレベルはそのまま・大水晶は無傷・サブ機は ${G2.subStarMax()} 機まで買える (次の星はまだ無い)`);
  check(G2.PLANET_TOTAL >= BUDGET.planetBlocks[0] && G2.PLANET_TOTAL <= BUDGET.planetBlocks[1] && diff > G2.NCELL * 0.05 && !air && wet > 1000 && G2.water.len === 0 && !inside && gap >= 0.5 && gap <= 4,
    `${G2.PLANET_NAME}の地形: ブロック ${G2.PLANET_TOTAL.toLocaleString()}・はじまりの星と ${(diff / G2.NCELL * 100).toFixed(0)}% 違う・洞窟は${G2.MATS[G2.LIQ].name}で満ちて流れない (${wet.toLocaleString()})・基地と地面のすきま ${gap.toFixed(1)} ブロック`);
  // ネオンの星の素材: はじまりの星より多い・どれも地形に出る・はじまりの星の素材は出ない・流れるものは霧
  //   テクスチャの色が正しい (霧は 4 コマ)・倉庫の区画 (30) に収まる・惑星のセーブは星ごと (生成の版 gen 付き)
  const cnt2 = new Map();
  for (let i = 0; i < G2.NCELL; i++) if (G2.GEN[i]) cnt2.set(G2.GEN[i], (cnt2.get(G2.GEN[i]) || 0) + 1);
  const ms2 = G2.STAR_MATS, lost = ms2.filter(m => !cnt2.get(m.id)).map(m => m.name);
  const alien = [...cnt2.keys()].filter(id => G2.MATS[id].star !== 1).map(id => G2.MATS[id].name);
  let badPx = 0;
  for (const m of ms2){
    const fn = G2.TEX_PIXEL[m.key];
    if (!fn){ badPx++; continue; }
    for (let f = 0; f < (m.liquid ? 4 : 1); f++) for (let y = 0; y < 128; y += 3) for (let x = 0; x < 128; x += 3){
      const c = fn(x, y, f);
      if (!(c.length >= 3 && [c[0], c[1], c[2]].every(v => Number.isFinite(v) && v >= 0 && v <= 255.5))) badPx++;
    }
  }
  const few = ms2.filter(m => (cnt2.get(m.id) || 0) < 30).map(m => `${m.name} ${cnt2.get(m.id) || 0}`);
  check(ms2.length > G.STAR_MATS.length && ms2.length <= 30 && !lost.length && !alien.length && !badPx && G2.MATS[G2.LIQ].key === "fume" && G2.MATS[G2.LIQ].liquid
    && G2.PLANET_KEY !== G.PLANET_KEY && G2.PLANET_KEY === G2.planetKeyOf(1) && G.PLANET_KEY === G.planetKeyOf(0),
    `${G2.PLANET_NAME}の素材 ${ms2.length} 種 (はじまりの星 ${G.STAR_MATS.length} 種): どれも地形に出る・ほかの星の素材は無い・流れるものは「${G2.MATS[G2.LIQ].name}」・テクスチャの色はどれも正しい`
    + (lost.length ? ` (出ない: ${lost.join("・")})` : "") + (alien.length ? ` (ほかの星の素材: ${alien.join("・")})` : ""));
  (few.length ? warn : ok)(`${G2.PLANET_NAME}の素材の量: ` + (few.length ? `少なすぎる ${few.join("・")}` : ms2.map(m => `${m.name} ${(cnt2.get(m.id) || 0).toLocaleString()}`).join("・")));
  // ネオンの星の装備 (印 neon) の制作と強化 Lv99 までに使う素材は、ネオンの星にある量 (ブロックの数) の 75% 以内 (ユーザーの指示: 星の素材をフルに使う目安と同じ)
  {
    const need = new Map(), add = c => { for (const k in c){ if (k === G2.FRAG_KEY) continue; const id = G2.MAT_ID[k]; if (id === undefined) continue; need.set(id, (need.get(id) || 0) + c[k]); } };
    const ne = Object.values(G2.EQUIPS).filter(e => e.neon);
    for (const e of ne){ add(e.cost); (e.up || []).forEach(add); }
    const foreign = ne.filter(e => [e.cost].concat(e.up || []).some(c => Object.keys(c).some(k => k !== G2.FRAG_KEY && (G2.MAT_ID[k] === undefined || G2.MATS[G2.MAT_ID[k]].star !== 1)))).map(e => e.name + "(" + [e.cost].concat(e.up || []).flatMap(c => Object.keys(c)).filter((k, i, A) => A.indexOf(k) === i && k !== G2.FRAG_KEY && (G2.MAT_ID[k] === undefined || G2.MATS[G2.MAT_ID[k]].star !== 1)).join("・") + ")");
    const pct = [...need].map(([id, n]) => [G2.MATS[id].name, Math.round(n / Math.max(1, cnt2.get(id) || 0) * 100)]).sort((a, b) => b[1] - a[1]);
    const over = pct.filter(q => q[1] > 75);
    check(ne.length > 0 && !over.length && !foreign.length,
      `${G2.PLANET_NAME}の装備 ${ne.length} 種の制作と強化に使う素材は、星にある量の 75% 以内 (多いもの: ${pct.slice(0, 6).map(q => q[0] + " " + q[1] + "%").join("・")})`
      + (over.length ? ` (多すぎる: ${over.map(q => q[0]).join("・")})` : "") + (foreign.length ? ` (ほかの星の素材を使う: ${foreign.join("・")})` : ""));
  }
  // ネオンの星の素材の音: 焼ける (割れ・無音・NaN なし)・いまの星の音だけを登録するので、全部の音のメモリも目安に収まる
  {
    const badS = [], mine = new Set();
    for (const m of ms2) for (const p of ["hit/", "brk/", "grind/"]) mine.add(p + m.key);
    let bytesS = 0, nS = 0;
    for (const [name, d] of Object.entries(G2.SFX)) for (let v = 0; v < d.vars; v++){
      const b = G2.sfxBake(name, v); bytesS += b.length * 4;
      if (!mine.has(name)) continue;
      nS++;
      let pk = 0, nan = 0;
      for (let i = 0; i < b.length; i++){ const x = b[i]; if (!Number.isFinite(x)) nan++; else if (Math.abs(x) > pk) pk = Math.abs(x); }
      if (nan){ badS.push(`${name}#${v}: NaN`); continue; }
      if (pk > 1) badS.push(`${name}#${v}: 割れる ${pk.toFixed(2)}`);
      if (pk < 0.05) badS.push(`${name}#${v}: ほぼ無音`);
      const loud = G2.dspLoud(b);
      if (loud > G2.SND_LOUD + 0.5) badS.push(`${name}#${v}: 大きすぎる ${loud.toFixed(1)}dB`);
    }
    const lack = ms2.filter(m => !G2.SFX["hit/" + m.key]).map(m => m.name);
    badS.slice(0, 8).forEach(ng);
    check(!badS.length && !lack.length && !Object.keys(G2.SFX).some(k => /^hit\//.test(k) && !ms2.some(m => k === "hit/" + m.key)) && bytesS / 1048576 < BUDGET.soundMB,
      `${G2.PLANET_NAME}の素材の音 ${nS} コマ (${ms2.length} 種 × 削る・壊す・擦れる) を焼いた: 割れ・無音・NaN なし・ほかの星の素材の音は登録しない・全部の音 ${(bytesS / 1048576).toFixed(1)}MB (目安 ${BUDGET.soundMB}MB)`
      + (lack.length ? ` (音が無い: ${lack.join("・")})` : ""));
  }
  G2.setZoom(1.1);
  const d0 = B2.calls.n; G2.draw(B2.now() + 16); const dn = B2.calls.n - d0;
  G2.setZoom(0.08); G2.draw(B2.now() + 32);
  const warns = consoleLog.slice(log0).filter(([l]) => l !== "log");
  check(dn > 50 && !B2.calls.bad.length && !warns.length,
    `${G2.PLANET_NAME}を描く: 描画命令 ${dn.toLocaleString()} 回で NaN なし${warns.length ? ` (警告: ${warns.map(w => w[1]).join(" | ")})` : ""}`);
  for (const k in store) delete store[k];
  Object.assign(store, snap);
}

/* ===== 7. 重さ ===== */
head("7. 重さ (いちばん描くものが多い「地中」で計る)");
{
  // 自機を地表から少し潜った所 (花の草原の下) へ置く: 画面がブロックで埋まる
  const p = G.player, depthAt = 18;
  { let y = -6000; while (G.locationAt(0, y).depth < depthAt) y += 12; p.x = 0; p.y = y; }
  check(G.locationAt(p.x, p.y).depth >= depthAt, `計測地点: 地下 ${Math.floor(G.locationAt(p.x, p.y).depth)}m`);
  // 移動と掘削の処理時間 (全部の武器を付けて、下に押し当てて掘り続ける)
  for (const k in G.EQUIPS){ if (G.EQUIPS[k].fossil || G.EQUIPS[k].delve || G.EQUIPS[k].neon) continue; G.state.owned[k] = true; G.equipItem(k); }   // (化石ボットと深い層の装備は別に見る)
  for (const k of ["drill_starter", "blade_leaf", "bomb_soil"]) G.equipItem(k);   // もとの 4 つの武器で計る (足した武器は下で別に)
  G.state.hp = 1e6;   // 計測中に耐久が尽きないように
  key("s", true);
  const N = 600, t0 = performance.now(); let drilling = 0, cutting = 0;
  for (let i = 0; i < N; i++){
    const now = 90000 + i * 16.7;
    G.updatePlayer(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateGun(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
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
    G.shotsClear(); G.awk.fired.fill(0);   // 覚醒の追加効果が出た数 (このあとの 4 つの計測で、全部の武器の 3 段を見る。上の「遊び」で進んだ時刻の大技の待ちも消す)
    key("s", true);
    const M = 300, t0 = performance.now();
    let mostA = 0;
    for (let i = 0; i < M; i++){
      const now = 95000 + i * 16.7;
      G.updatePlayer(1 / 60, now); G.updateBase(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateGun(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
      mostA = Math.max(mostA, G.awkShots.n + G.awkZones.n + G.awkLater.n);
    }
    key("s", false);
    const ms = (performance.now() - t0) / M, now = 95000 + M * 16.7;
    G.draw(now);   // 1回目は焼くので数えない
    const c0 = B.calls.n, t2 = performance.now(); G.draw(now + 16); const dms = performance.now() - t2, dn = B.calls.n - c0;
    G.state.wlv = wlvKeep; p.x = px; p.y = py;
    check(ms < BUDGET.updateMs && G.thunder.total > th0 && dn < BUDGET.drawCallsDetail && dms < 8,
      `覚醒した武器 (全部 最大の段・大きな雷 ${G.thunder.total - th0} 本・覚醒の追加効果 同時に ${mostA}) ${ms.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)・描画命令 ${dn.toLocaleString()} 回・JS ${dms.toFixed(2)}ms`);
    G.shotsClear(); G.bombsClear();
  }
  // 足した武器 (水鉄砲・サンドガン・マッシュルームボム) を最大の段で: 扇に広がる弾 (覚醒 10 で 11 発 × 銃口) と毒の雲。描画も
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), f0 = G.shots.fired, t0 = G.spores.ticks;
    { let y = -6000; while (G.locationAt(1500, y).depth < depthAt) y += 12; p.x = 1500; p.y = y; }
    for (const k of ["gun_water", "gun_sand", "bomb_mushroom"]){ G.equipItem(k); G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); }
    key("s", true);
    const M = 300, t1 = performance.now();
    let most = 0, mostP = 0;
    for (let i = 0; i < M; i++){
      const now = 97000 + i * 16.7;
      G.updatePlayer(1 / 60, now); G.updateBase(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateGun(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
      most = Math.max(most, G.shots.n); mostP = Math.max(mostP, G.spores.n);
    }
    key("s", false);
    const ms = (performance.now() - t1) / M;
    G.draw(97000 + M * 16.7);   // 1回目は焼くので数えない
    const c0 = B.calls.n, t2 = performance.now(); G.draw(97016 + M * 16.7); const dms = performance.now() - t2, dn = B.calls.n - c0;
    check(ms < BUDGET.updateMs && G.shots.fired - f0 > 400 && most <= G.SHOT_MAX && G.spores.ticks > t0 && dn < BUDGET.drawCallsDetail,
      `足した武器 (最大の段: 弾 ${(G.shots.fired - f0).toLocaleString()} 発・同時に ${most} 発 (上限 ${G.SHOT_MAX})・毒の雲 同時に ${mostP}) ${ms.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)・描画命令 ${dn.toLocaleString()} 回・JS ${dms.toFixed(2)}ms`);
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); p.x = px; p.y = py; G.shotsClear(); G.bombsClear();
  }
  // 地表の素材の武器 (フロストレイ + ブーメラン / 雪玉・ワームボット・フルーツボム) を最大の段で
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    for (const wing of ["boom_coral", "gun_snow"]){
      { let y = -6000; while (G.locationAt(1400, y).depth < depthAt) y += 12; p.x = wing === "gun_snow" ? 1250 : 1400; p.y = y; }
      for (const k of ["ray_ice", wing, "bomb_fruit", "bot_worm"]){ G.state.owned[k] = true; G.state.wlv[k] = 100; G.equipItem(k, k === "bot_worm" ? "bot" : undefined); }
      key("s", true);
      const M = 300, f0 = G.frost.hits, s0 = G.bomb.seeds, t1 = performance.now();
      let mostB = 0, mostT = 0;
      for (let i = 0; i < M; i++){
        const now = 110000 + i * 16.7;
        G.updatePlayer(1 / 60, now); G.updateBase(1 / 60, now); G.updateCargo(1 / 60, now); G.updateDrill(1 / 60, now); G.updateBlade(1 / 60, now); G.updateGun(1 / 60, now); G.updateBot(1 / 60, now); G.updateBomb(1 / 60, now); G.updateDrops(1 / 60, now);
        mostB = Math.max(mostB, G.bomb.n); mostT = Math.max(mostT, G.rang.n + G.snowB.n);
      }
      key("s", false);
      const ms = (performance.now() - t1) / M, now = 110000 + M * 16.7;
      G.draw(now);
      const c0 = B.calls.n, t2 = performance.now(); G.draw(now + 16); const dms = performance.now() - t2, dn = B.calls.n - c0;
      check(ms < BUDGET.updateMs && G.frost.hits > f0 && mostB <= G.BOMB_MAX && mostT > 0 && dn < BUDGET.drawCallsDetail && dms < 8,
        `地表の素材の武器 (最大の段・${G.EQUIPS[wing].name}: 貫いた ${G.frost.hits - f0}・種 ${G.bomb.seeds - s0}・同時に ボム ${mostB} / 投げた物 ${mostT}・凍ったブロック ${G.frost.n}) ${ms.toFixed(3)}ms / フレーム・描画命令 ${dn.toLocaleString()} 回・JS ${dms.toFixed(2)}ms`);
    }
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; G.shotsClear(); G.bombsClear(); G.throwsClear(); G.frostClear();
  }
  // 近くで当てる両翼の武器 (サンドガン・スノーボール) を、機首のドリルと最大の段で (上の計測では水鉄砲・フロストレイが前を掘り抜いて届かない・雪玉が砕けるまで転がらない)
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip);
    let t = 120000;
    for (const [wing, x, M] of [["gun_sand", -1300, 300], ["gun_snow", -1150, 600]]){
      { let y = -6000; while (G.locationAt(x, y).depth < depthAt) y += 12; p.x = x; p.y = y; }
      for (const k of ["drill_starter", wing]){ G.equipItem(k); G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); }
      key("s", true);
      for (let i = 0; i < M; i++, t += 16.7){ G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateGun(1 / 60, t); G.updateBomb(1 / 60, t); G.updateDrops(1 / 60, t); }
      key("s", false);
      G.shotsClear(); G.throwsClear(); G.frostClear();
    }
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); p.x = px; p.y = py;
  }
  // 掘り進んだ先の素材の武器 (導線ドリル + 岩盤ハンマー + 苔の灯 / プリズム砲) を最大の段で: 電気・跳ね返る光線・苔の灯・回るハンマー。描画も
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    const v0 = G.volt.cells, h0 = G.hammer.hits, m0 = G.moss.planted, r0 = G.prism.bounces, pf0 = G.prism.fired;
    let t = 130000, mostM = 0, worst = 0, dworst = 0, dnMax = 0;
    for (const [nose, x, M] of [["drill_copper", -900, 600], ["ray_prism", 900, 600]]){
      { let y = 6000; while (G.locationAt(x, y).depth < depthAt) y -= 12; p.x = x; p.y = y; }   // (惑星の下の側: 地表の上の側で計る落とし物の点検の地形を変えない)
      for (const k of [nose, "hammer_bedrock", "bomb_moss"]){ G.state.owned[k] = true; G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); G.equipItem(k); }
      key("w", true);
      const t1 = performance.now();
      for (let i = 0; i < M; i++, t += 16.7){
        G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateBlade(1 / 60, t); G.updateGun(1 / 60, t); G.updateBot(1 / 60, t); G.updateBomb(1 / 60, t); G.updateMoss(1 / 60, t); G.updateDrops(1 / 60, t);
        mostM = Math.max(mostM, G.moss.n + G.mossFly.n);
        G.state.hp = 1e6;   // (苔の灯の回復は耐久の上限までにするので、計測用の大きな耐久を毎回戻す)
      }
      key("w", false);
      worst = Math.max(worst, (performance.now() - t1) / M);
      // 苔の芽吹き (段 1) は、ボムを投げるのをやめてから出る (苔の灯は 48 個まで・芽吹くのは植えて 4〜10 秒後なので、投げ続けると芽吹く前に古いものから消える)
      for (let i = 0; i < 600; i++, t += 16.7){ G.updateMoss(1 / 60, t); mostM = Math.max(mostM, G.moss.n + G.mossFly.n); G.state.hp = 1e6; }
      // 光合成 (段 2) は、船が段 2 以上の苔の灯の中にいるときに出る。掘り進む船がたまたま灯の外にいた回もあるので、残っている灯の中に 1 フレーム置いて確かめる
      { const P = G.moss; let q = -1; for (let i = 0; i < G.MOSS_MAX && q < 0; i++) if (P.left[i] > 0 && P.tier[i] >= 2) q = i;
        if (q >= 0){ p.x = P.x[q]; p.y = P.y[q]; G.updateMoss(1 / 60, t); G.state.hp = 1e6; } }
      G.draw(t);
      const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); dworst = Math.max(dworst, performance.now() - t2); dnMax = Math.max(dnMax, B.calls.n - c0);
    }
    check(worst < BUDGET.updateMs && G.volt.cells > v0 && G.hammer.hits > h0 && G.moss.planted > m0 && G.prism.bounces > r0 && G.EQUIPS.ray_prism.count >= 10 && G.prism.fired - pf0 >= 100 && mostM <= G.MOSS_MAX + 128 && dnMax < BUDGET.drawCallsDetail && dworst < 8,
      `掘り進んだ先の素材の武器 (最大の段: 電気が走った ${(G.volt.cells - v0).toLocaleString()}・ハンマー ${(G.hammer.hits - h0).toLocaleString()} 回・苔の灯 ${G.moss.planted - m0}・光線 ${G.EQUIPS.ray_prism.count} 本・発射 ${(G.prism.fired - pf0).toLocaleString()} 本・反射 ${(G.prism.bounces - r0).toLocaleString()}) ${worst.toFixed(3)}ms / フレーム・描画命令 ${dnMax.toLocaleString()} 回・JS ${dworst.toFixed(2)}ms`);
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; G.shotsClear(); G.bombsClear(); G.throwsClear(); G.frostClear(); G.mossClear(); G.mirrorsClear();
  }
  /* 組み合わせの装備 (蒸気ドリル) を最大の段で: 削り続けて圧を満たす (ピストン打ち・間欠泉) → 手を離して止まる (圧力解放)。描画も
     (惑星の下の側で計る: 地表の上の側で計る落とし物の点検の地形を変えない) */
  {
    const px = p.x, py = p.y, pa = p.angle, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    const e = G.EQUIPS.drill_steam, S0 = Object.assign({}, G.steam);
    { let y = 6000; while (G.locationAt(200, y).depth < depthAt) y -= 12; p.x = 200; p.y = y; }
    for (const q of G.SLOT_KEYS) G.unequipSlot(q);
    G.state.owned.drill_steam = true; G.state.wlv.drill_steam = G.weaponMaxLv(e); G.equipItem("drill_steam");
    let t = 175000, worst = 0;
    for (let round = 0; round < 3; round++){
      key("w", true);
      const t1 = performance.now();
      for (let i = 0; i < 360; i++, t += 16.7){ G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateGun(1 / 60, t); G.updateDrops(1 / 60, t); G.state.hp = 1e6; }
      worst = Math.max(worst, (performance.now() - t1) / 360);
      key("w", false);
      for (let i = 0; i < 90; i++, t += 16.7){ G.updatePlayer(1 / 60, t); G.updateDrill(1 / 60, t); G.updateGun(1 / 60, t); G.state.hp = 1e6; }
      p.angle += 2.1;   // (向きを変えて、また削り始める)
    }
    G.draw(t);
    const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); const dms = performance.now() - t2, dn = B.calls.n - c0;
    const d = k => G.steam[k] - S0[k], top = G.weaponStat(e, "press") / 100;
    check(worst < BUDGET.updateMs && d("full") > 0 && d("pistons") > 0 && d("vents") > 0 && d("geysers") > 0 && Math.abs(G.steam.maxMul - top) < 1e-6 && dn < BUDGET.drawCallsDetail && dms < 8,
      `蒸気ドリル (最大の段: 満圧 ${d("full")} 回・最大 × ${G.steam.maxMul}・ピストン打ち ${d("pistons").toLocaleString()} 回・圧力解放 ${d("vents")} 回・間欠泉 ${d("geysers")} か所) ${worst.toFixed(3)}ms / フレーム・描画命令 ${dn.toLocaleString()} 回・JS ${dms.toFixed(2)}ms`);
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; p.angle = pa; G.shotsClear(); G.awkClear(); G.drill.steam = 0;
  }
  /* 深い層の装備 (ユーザーの指示: 浅い層を突破したあとの新装備を各枠 2 つ) を最大の段で: 機首・両翼・ボム + 砲台ボットと土鈴ボットを付けて掘る (2 組)。
     ときどき向きを変える (双頭鋸の後ろの帯が壁に触れるように)。描画も (惑星の下の側で計る: 地表の上の側で計る落とし物の点検の地形を変えない) */
  {
    const px = p.x, py = p.y, pa = p.angle, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    const D0 = Object.assign({}, G.delve), B0 = Object.assign({}, G.delveBot), sets = [["pile_iron", "flame_coal", "bomb_blast"], ["gun_magma", "saw_iron", "bomb_auger"]];
    let t = 190000, worst = 0, dnMax = 0, dworst = 0, mostS = 0, burnMax = 0;
    const DELVE_STAY = 180;
    for (let r = 0; r < sets.length; r++){
      { const x = r ? -700 : 700; let y = 6000; while (G.locationAt(x, y).depth < depthAt) y -= 12; p.x = x; p.y = y; p.angle = -Math.PI / 2; }
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);
      for (const k of sets[r].concat(["bot_turret", "bot_bell"])){ G.state.owned[k] = true; G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); G.equipItem(k); }
      key("w", true);
      const t1 = performance.now();
      for (let i = 0; i < 600 + DELVE_STAY; i++, t += 16.7){
        G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateBlade(1 / 60, t); G.updateGun(1 / 60, t);
        G.updateBot(1 / 60, t); G.updateBomb(1 / 60, t); G.updateDelve(1 / 60, t); G.updateDrops(1 / 60, t); G.state.hp = 1e6;
        if (i % 150 === 149) p.angle += 2.4;
        if (i === 600) key("w", false);   // 最後は止まって掘る (やわらかくした星では船が速すぎて、砲台ボットが脚を下ろす前に離れてしまう。硬い深い層ではゆっくり進む)
        mostS = Math.max(mostS, G.awkShots.n + G.awkZones.n + G.awkLater.n); burnMax = Math.max(burnMax, G.magma.n);
      }
      worst = Math.max(worst, (performance.now() - t1) / (600 + DELVE_STAY));
      G.draw(t);
      const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); dworst = Math.max(dworst, performance.now() - t2); dnMax = Math.max(dnMax, B.calls.n - c0);
    }
    const d = k => G.delve[k] - D0[k], b = k => G.delveBot[k] - B0[k];
    check(worst < BUDGET.updateMs && d("piles") > 0 && d("deep") > 0 && d("flameCells") > 0 && d("burns") > 0 && d("drips") > 0 && d("saws") > 0 && b("shells") > 0 && b("rings") > 0 && b("pulses") > 0 && b("bored") > 0
      && burnMax <= G.MAGMA_MAX && dnMax < BUDGET.drawCallsDetail && dworst < 8 && !B.calls.bad.length,
      `深い層の装備 (最大の段: 杭 ${d("piles")} 発・突き抜け ${d("deep")}・炎 ${d("flameCells").toLocaleString()} か所・焼け ${d("burns")} 回 (流れ ${d("drips")})・鋸 ${d("saws").toLocaleString()} 回・砲弾 ${b("shells")} (曲射 ${b("lobs")}・狙撃 ${b("snipes")}・増設 ${b("minis")})・鈴 ${b("rings")} 回 (響いた ${b("cracked")})・発破 ${b("pulses")}・掘り抜き ${b("bored")}・同時に ${mostS}) ${worst.toFixed(3)}ms / フレーム・描画命令 ${dnMax.toLocaleString()} 回・JS ${dworst.toFixed(2)}ms`);
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; p.angle = pa; G.shotsClear(); G.awkClear(); G.bombsClear();
  }
  /* ネオンの星の装備 (ユーザーの指示: ネオンの星の武器を増やす) を最大の段で: 枠ごとに 1 つずつ付けた組を順に (時限砲・ステンドグラス砲・ガス爆弾 → 霧笛砲 …)。
     ときどき向きを変える。描画も (惑星の下の側で計る) */
  {
    const px = p.x, py = p.y, pa = p.angle, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    const N0 = Object.assign({}, G.neonArm), all = Object.keys(G.EQUIPS).filter(k => G.EQUIPS[k].neon), bySlot = {}, sets = [];
    for (const k of all) (bySlot[G.EQUIPS[k].slot] = bySlot[G.EQUIPS[k].slot] || []).push(k);
    for (let r = 0; ; r++){ const s = Object.values(bySlot).map(l => l[r]).filter(Boolean); if (!s.length) break; sets.push(s); }
    let t = 230000, worst = 0, mostT = 0, mostS = 0, mostW = 0, mostG = 0, mostR = 0, mostSh = 0, mostTl = 0, mostTb = 0, mostMc = 0, mostHt = 0, mostWd = 0, mostPl = 0, mostBo = 0, mostBu = 0, mostCk = 0, mostOg = 0, mostDm = 0, dnMax = 0, dworst = 0;
    const SET_X = [300, -300, 560, -560, 130, -130, 430, -1000, 1100, 1400, -1700, 2200, -2200, 1800, -1400, -1900, 1600, -2400];
    const runSet = (set, x) => {
      { let y = 6000; while (G.locationAt(x, y).depth < depthAt) y -= 12; p.x = x; p.y = y; p.angle = -Math.PI / 2; }
      for (const q of G.SLOT_KEYS) G.unequipSlot(q);
      for (const k of set){ G.state.owned[k] = true; G.state.wlv[k] = G.weaponMaxLv(G.EQUIPS[k]); G.equipItem(k); }
      key("w", true);
      const t1 = performance.now();
      for (let i = 0; i < 900; i++, t += 16.7){
        G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateGun(1 / 60, t); G.updateBot(1 / 60, t); G.updateBomb(1 / 60, t);
        G.updateNeonArms(1 / 60, t); G.updateDrops(1 / 60, t); G.state.hp = 1e6;
        if (i % 150 === 149) p.angle += 2.4;
        if (i === 600) key("w", false);
        mostT = Math.max(mostT, G.ticks.n); mostS = Math.max(mostS, G.shards.n); mostW = Math.max(mostW, G.waves.n); mostG = Math.max(mostG, G.gas.n); mostR = Math.max(mostR, G.rust.n); mostSh = Math.max(mostSh, G.shells.n); mostTl = Math.max(mostTl, G.tolls.n); mostTb = Math.max(mostTb, G.tubes.n); mostMc = Math.max(mostMc, G.mice.n); mostHt = Math.max(mostHt, G.heats.n); mostWd = Math.max(mostWd, G.wedges.n); mostPl = Math.max(mostPl, G.planes.n); mostBo = Math.max(mostBo, G.boilers.n); mostBu = Math.max(mostBu, G.bubbles.n); mostCk = Math.max(mostCk, G.crackers.n); mostDm = Math.max(mostDm, G.dominos.n); mostOg = Math.max(mostOg, G.organs.n);
      }
      key("w", false);
      worst = Math.max(worst, (performance.now() - t1) / 900);
      G.draw(t);
      const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); dworst = Math.max(dworst, performance.now() - t2); dnMax = Math.max(dnMax, B.calls.n - c0);
    };
    for (let r = 0; r < sets.length; r++) runSet(sets[r], SET_X[r % SET_X.length]);
    const d = k => G.neonArm[k] - N0[k], has = k => all.includes(k);
    const badOf = () => {
    const bad = [];
    if (has("gun_tick") && !(d("ticks") > 0 && d("stacks") > 0 && d("booms") > 0 && d("bells") > 0)) bad.push("時限砲");
    if (has("gun_glass") && !(d("shards") > 0 && d("shardHits") > 0)) bad.push("ステンドグラス砲");
    if (has("gun_horn") && !(d("waves") > 0 && d("waveHits") > 0 && d("echoes") > 0)) bad.push("霧笛砲");
    if (has("bomb_gas") && !(d("gas") > 0 && d("gasCells") > d("gas") && d("burns") > 0 && d("gasHits") > 0)) bad.push("ガス爆弾");
    if (has("bot_owl") && !(d("owlPerches") > 0 && d("owlPecks") > 0 && d("owlDeep") > 0 && d("flaps") > 0 && d("feathers") > 0)) bad.push("からくり梟");
    if (has("bomb_rust") && !(d("rusts") > 0 && d("rustBites") > 0 && d("rustSpread") > 0 && d("rustFalls") > 0 && d("decays") > 0)) bad.push("錆の瓶");
    if (has("hook_chain") && !(d("hooks") > 0 && d("hookLatches") > 0 && d("hookYanks") > 0 && d("hookHops") > 0 && d("hookRips") > 0 && d("chainHits") > 0 && d("swings") > 0)) bad.push("鎖の鉤");
    if (has("bot_gear") && !(d("gearGrinds") > 0 && d("gearSparks") > 0 && d("gearBites") > 0 && d("bigGears") > 0)) bad.push("歯車ボット");
    if (has("gun_mortar") && !(d("shells") > 0 && d("shellDigs") > 0 && d("shellBooms") > 0 && d("shraps") > 0 && d("reBooms") > 0 && d("volleys") > 0)) bad.push("白亜の臼砲");
    if (has("bot_bat") && !(d("bats") > 0 && d("batBites") > 0 && d("batSonics") > 0 && d("batCalls") > 0 && d("nightfalls") > 0)) bad.push("煤こうもり");
    if (has("scythe_mist") && !(d("reaps") > 0 && d("reapHits") > 0 && d("mistBlades") > 0 && d("backReaps") > 0 && d("reapRings") > 0)) bad.push("霧の大鎌");
    if (has("bomb_toll") && !(d("bellsLeft") > 0 && d("tolls") > d("bellsLeft") && d("tollHits") > 0 && d("tollEchoes") > 0 && d("bellShards") > 0 && d("vespers") > 0)) bad.push("黒曜の鐘");
    if (has("gun_tube") && !(d("tubes") > 0 && d("tubeLinks") > 0 && d("tubeZaps") > 0 && d("tubeHits") > 0 && d("tubeBursts") > 0 && d("tubeBranches") > 0 && d("neonCities") > 0)) bad.push("ネオン管砲");
    if (has("bomb_fire") && !(d("fireworks") > 0 && d("fireStars") >= d("fireworks") * 6 && d("willows") > 0 && d("doubleBlooms") > 0 && d("starmines") > 0 && d("blooms") > d("fireworks"))) bad.push("打ち上げ花火");
    if (has("umb_mist") && !(d("umbSpins") > 0 && d("umbHits") > 0 && d("umbDrops") > 0 && d("umbExtra") > 0 && d("umbStorms") > 0)) bad.push("霧傘");
    if (has("bot_mouse") && !(d("mice") > 0 && d("mouseDigs") > d("mice") && d("mouseGnaws") > 0 && d("mouseKids") > 0 && d("mouseMarches") > 0)) bad.push("ぜんまい鼠");
    if (has("gun_heat") && !(d("heatShots") > 0 && d("heatHits") > 0 && d("erupts") > 0 && d("heatSpread") > 0 && d("melts") > 0 && d("glows") > 0)) bad.push("灼熱灯");
    if (has("wire_saw") && !(d("wires") > 0 && d("wireHits") > d("wires") && d("wireDoubles") > 0 && d("wireSparks") > 0 && d("wireSweeps") > 0)) bad.push("鋼糸の鋸");
    if (has("bomb_wedge") && !(d("wedgeBooms") > 0 && d("wedges") > d("wedgeBooms") && d("wedgeHits") > d("wedgeBooms") && d("wedgeCracks") > 0 && d("wedgeTwins") > 0 && d("quakes") > 0)) bad.push("鉄の楔");
    if (has("bot_lamp") && !(d("lamps") > 0 && d("lampHits") > d("lamps") && d("lampTwins") > 0 && d("lampScorches") > 0 && d("lampFloods") > 0)) bad.push("探照灯ボット");
    if (has("gun_arc") && !(d("arcShots") > 0 && d("arcJumps") > d("arcShots") && d("arcHits") > d("arcShots") && d("arcCharges") > 0 && d("arcForks") > 0 && d("arcClouds") > 0)) bad.push("電弧砲");
    if (has("plane_paper") && !(d("planes") > 0 && d("planeHits") > 0 && d("confetti") > 0 && d("planeTurns") > 0 && d("fleets") > 0)) bad.push("紙飛行機");
    if (has("gun_gatling") && !(d("gatVolleys") > 0 && d("gatBullets") > d("gatVolleys") && d("incends") > 0 && d("gatTwins") > 0 && d("barrages") > 0 && d("gatBarrShots") > 0)) bad.push("回転砲");
    if (has("fist_spring") && !(d("fists") > 0 && d("fistHits") > 0 && d("fistWaves") > 0 && d("fistCombos") > 0 && d("haymakers") > 0)) bad.push("ばね仕掛けの拳");
    if (has("bomb_lead") && !(d("leadBooms") > 0 && d("pellets") > d("leadBooms") && d("leadMelts") > 0 && d("leadBounces") > 0 && d("leadRains") > 0)) bad.push("鉛玉の壺");
    if (has("bot_spider") && !(d("spiderBites") > 0 && d("spiderHits") > 0 && d("venoms") > 0 && d("spiderTwins") > 0 && d("webs") > 0)) bad.push("からくり蜘蛛");
    if (has("gun_fork") && !(d("forkShots") > 0 && d("forkHits") > d("forkShots") && d("overtones") > 0 && d("chords") > 0 && d("grands") > 0)) bad.push("音叉砲");
    if (has("bubble_soap") && !(d("bubbles") > 0 && d("bubblePops") > 0 && d("bubbleHits") > 0 && d("bigBubbles") > 0 && d("bubbleChains") > 0 && d("foams") > 0)) bad.push("シャボン玉");
    if (has("bomb_boil") && !(d("boilers") > 0 && d("jets") > d("boilers") && d("jetHits") > d("boilers") && d("scalds") > 0 && d("boilEights") > 0 && d("boilRoars") > 0)) bad.push("蒸気釜");
    if (has("bomb_cracker") && !(d("crackers") > 0 && d("crackPops") > d("crackers") && d("crackHits") > 0 && d("tantrums") > 0 && d("crackForks") > 0 && d("crackRains") > 0)) bad.push("爆竹");
    if (has("bot_organ") && !(d("organRings") > 0 && d("organHits") > d("organRings") && d("basses") > 0 && d("organEchoes") > 0 && d("organBlasts") > 0)) bad.push("パイプオルガン");
    if (has("gun_sign") && !(d("signs") > 0 && d("signHits") > d("signs") && d("signBlinks") > 0 && d("signTwins") > 0 && d("bigSigns") > 0)) bad.push("ネオン看板砲");
    if (has("gun_twig") && !(d("twigShots") > 0 && d("twigSplits") > d("twigShots") && d("twigHits") > 0 && d("twigBlooms") > 0 && d("twigTriples") > 0 && d("bigTwigs") > 0 && d("bigTwigHits") > 0)) bad.push("枝分かれ砲");
    if (has("pin_sew") && !(d("pinShots") > 0 && d("pinHits") > 0 && d("pinBursts") > 0 && d("pinLinks") > 0 && d("pinBacks") > 0 && d("bigPins") > 0 && d("bigPinHits") > 0)) bad.push("縫い針");
    if (has("bomb_vortex") && !(d("vortexBooms") > 0 && d("vortexSteps") > d("vortexBooms") && d("vortexHits") > 0 && d("vortexCores") > 0 && d("vortexTwins") > 0 && d("bigVortexes") > 0 && d("bigVortexHits") > 0)) bad.push("霧の渦玉");
    if (has("bot_mirror") && !(d("mirrorShots") > 0 && d("mirrorHits") > 0 && d("mirrorTwins") > 0 && d("mirrorBacks") > 0 && d("kaleidos") > 0 && d("bigMirrors") > 0 && d("bigMirrorHits") > 0)) bad.push("鏡の人形");
    if (has("gun_helix") && !(d("helixShots") > 0 && d("helixHits") > d("helixShots") && d("helixThreads") > 0 && d("helixTriples") > 0 && d("bigHelixes") > 0 && d("bigHelixHits") > 0)) bad.push("二重螺旋砲");
    if (has("pinch_iron") && !(d("pinches") > 0 && d("pinchDeep") > 0 && d("pinchRips") > 0 && d("pinchTwins") > 0 && d("bigPinches") > 0 && d("bigPinchHits") > d("bigPinches"))) bad.push("鉄のやっとこ");
    if (has("gun_rod") && !(d("rodShots") > 0 && d("rodPins") > 0 && d("rodStrikes") > 0 && d("rodHits") > 0 && d("rodZaps") > 0 && d("rodDowns") > 0 && d("bigRods") > 0 && d("bigRodHits") > 0)) bad.push("避雷針砲");
    if (has("wind_spring") && !(d("windPokes") > 0 && d("windPokeHits") > 0 && d("windReleases") > 0 && d("windHits") > 0 && d("windRewinds") > 0 && d("windTwins") > 0 && d("bigWinds") > 0 && d("bigWindHits") > 0)) bad.push("ゼンマイ羽根");
    if (has("bomb_grate") && !(d("grateBooms") > 0 && d("grateHits") > 0 && d("grateCores") > 0 && d("grateTwins") > 0 && d("bigGrates") > 0 && d("bigGrateHits") > 0)) bad.push("鉄格子の玉");
    if (has("bot_scope") && !(d("scopeShots") > 0 && d("scopeHits") > 0 && d("scopeLines") > 0 && d("scopeLineHits") > 0 && d("scopeTwins") > 0 && d("bigScopes") > 0 && d("bigScopeHits") > 0)) bad.push("測量の望遠鏡");
    if (has("gun_quake") && !(d("quakeShots") > 0 && d("quakeCores") > 0 && d("quakeHits") > 0 && d("quakeAfters") > 0 && d("quakeDeeps") > 0 && d("bigQuakes") > 0 && d("bigQuakeHits") > 0)) bad.push("震源砲");
    if (has("stamp_type") && !(d("stamps") > 0 && d("stampHits") > 0 && d("stampInks") > 0 && d("stampTwins") > 0 && d("bigStamps") > 0 && d("bigStampHits") > 0)) bad.push("活字の判");
    if (has("bomb_tether") && !(d("tetherBooms") > 0 && d("tetherLinks") > 0 && d("tetherHits") > 0 && d("tetherKnots") > 0 && d("tetherTris") > 0 && d("bigTethers") > 0 && d("bigTetherHits") > 0)) bad.push("張り綱の玉");
    if (has("bot_snail") && !(d("snailSteps") > 0 && d("snailHits") > 0 && d("slimeHits") > 0 && d("snailBlobs") > 0 && d("snailForks") > 0 && d("bigSnails") > 0 && d("bigSnailHits") > 0)) bad.push("ネオンの蝸牛");
    if (has("gun_camera") && !(d("camShots") > 0 && d("camHits") > 0 && d("camKinds") > 0 && d("camDevs") > 0 && d("camTwins") > 0 && d("bigCams") > 0 && d("bigCamHits") > 0)) bad.push("霧の写真機");
    if (has("stone_skip") && !(d("skips") > 0 && d("skipHops") > 0 && d("skipHits") > 0 && d("skipRipples") > 0 && d("skipTwins") > 0 && d("bigSkips") > 0 && d("bigSkipHits") > 0)) bad.push("灰岩の水切り石");
    if (has("bomb_fuse") && !(d("fuseBooms") > 0 && d("fusePops") > 0 && d("fuseHits") > 0 && d("fuseEnds") > 0 && d("fuseForks") > 0 && d("bigFuses") > 0 && d("bigFuseHits") > 0)) bad.push("導火線の玉");
    if (has("bot_knight") && !(d("knightJumps") > 0 && d("knightHits") > 0 && d("knightCaps") > 0 && d("knightForks") > 0 && d("bigKnights") > 0 && d("bigKnightHits") > 0)) bad.push("鉄の騎士駒");
    if (has("gun_loom") && !(d("loomShots") > 0 && d("loomHits") > 0 && d("loomFrays") > 0 && d("loomTwins") > 0 && d("bigLooms") > 0 && d("bigLoomHits") > 0)) bad.push("機織りの杼砲");
    if (has("top_steel") && !(d("topThrows") > 0 && d("topSpins") > 0 && d("topHits") > 0 && d("topFlicks") > 0 && d("topTwins") > 0 && d("bigTops") > 0 && d("bigTopHits") > 0)) bad.push("鋼の独楽");
    if (has("bomb_spring") && !(d("springBooms") > 0 && d("springPops") > 0 && d("springHits") > 0 && d("springBacks") > 0 && d("springTwins") > 0 && d("bigSprings") > 0 && d("bigSpringHits") > 0)) bad.push("ぜんまいの玉");
    if (has("bot_chisel") && !(d("chiselCuts") > 0 && d("chiselHits") > 0 && d("chiselChips") > 0 && d("chiselTwins") > 0 && d("bigChisels") > 0 && d("bigChiselHits") > 0)) bad.push("鑿の石工");
    if (has("gun_morse") && !(d("morseShots") > 0 && d("morseHits") > 0 && d("morseStatics") > 0 && d("morseTwins") > 0 && d("bigMorses") > 0 && d("bigMorseHits") > 0)) bad.push("電信の打鍵砲");
    if (has("rake_iron") && !(d("rakeThrows") > 0 && d("rakeSteps") > 0 && d("rakeHits") > 0 && d("rakeClods") > 0 && d("rakeTwins") > 0 && d("bigRakes") > 0 && d("bigRakeHits") > 0)) bad.push("鉄の熊手");
    if (has("bomb_cross") && !(d("crossBooms") > 0 && d("crossHits") > 0 && d("crossEnds") > 0 && d("crossDiags") > 0 && d("bigCrosses") > 0 && d("bigCrossHits") > 0)) bad.push("十字路の信号玉");
    if (has("bot_pigeon") && !(d("pigeonDrops") > 0 && d("pigeonHits") > 0 && d("pigeonHomes") > 0 && d("pigeonSeals") > 0 && d("pigeonPairs") > 0 && d("bigPigeons") > 0 && d("bigPigeonHits") > 0)) bad.push("伝書鳩");
    if (has("gun_warp") && !(d("warps") > 0 && d("warpHits") > 0 && d("warpRifts") > 0 && d("warpTwins") > 0 && d("bigWarps") > 0 && d("bigWarpHits") > 0)) bad.push("転送砲");
    if (has("grind_iron") && !(d("grinds") > 0 && d("grindHits") > 0 && d("grindSparks") > 0 && d("grindTwins") > 0 && d("bigGrinds") > 0 && d("bigGrindHits") > d("bigGrinds"))) bad.push("砥石車");
    if (has("bomb_smoke") && !(d("smokeBooms") > 0 && d("smokeSteps") > d("smokeBooms") && d("smokeHits") > 0 && d("smokePuffs") > 0 && d("smokeTwins") > 0 && d("bigSmokes") > 0 && d("bigSmokeHits") > 0)) bad.push("煤の煙玉");
    if (has("bot_moth") && !(d("mothDusts") > 0 && d("mothHits") > 0 && d("mothTrails") > 0 && d("mothPairs") > 0 && d("bigMoths") > 0 && d("bigMothHits") > 0)) bad.push("ネオンの蛾");
    if (has("bomb_anchor") && !(d("anchorBooms") > 0 && d("anchorSteps") > d("anchorBooms") && d("anchorHits") > 0 && d("anchorChains") > 0 && d("anchorTwins") > 0 && d("bigAnchors") > 0)) bad.push("鉄の錨");
    if (has("bot_jelly") && !(d("jellyStings") > 0 && d("jellyHits") > 0 && d("jellyShocks") > 0 && d("jellyExtra") > 0 && d("bigJellies") > 0 && d("bigJellyHits") > 0)) bad.push("ネオンクラゲ");
    if (has("gun_rail") && !(d("rails") > 0 && d("railHits") > d("rails") && d("railBurns") > 0 && d("railTwins") > 0 && d("bigRails") > 0 && d("bigRailHits") > 0)) bad.push("レールガン");
    if (has("net_iron") && !(d("nets") > 0 && d("netHits") > 0 && d("netKnots") > 0 && d("netTwins") > 0 && d("bigNets") > 0 && d("bigNetHits") > 0)) bad.push("鋼の投網");
    if (has("yoyo_steel") && !(d("yoyos") > 0 && d("yoyoHits") > d("yoyos") && d("frictions") > 0 && d("yoyoBacks") > 0 && d("yoyoWorlds") > 0 && d("yoyoWorldHits") > 0)) bad.push("鋼のヨーヨー");
    if (has("bomb_domino") && !(d("dominoBooms") > 0 && d("dominos") > d("dominoBooms") && d("dominoHits") > 0 && d("dominoPushes") > 0 && d("dominoStacks") > 0 && d("bigDominos") > 0)) bad.push("ドミノの箱");
    if (has("bot_wisp") && !(d("wispBurns") > 0 && d("wispHits") > 0 && d("foxfires") > 0 && d("wispTwins") > 0 && d("wispParades") > 0)) bad.push("鬼火のランタン");
    if (has("bot_pend") && !(d("pends") > 0 && d("pendHits") > 0 && d("pendSmashes") > 0 && d("pendTwins") > 0 && d("pendSpins") > 0)) bad.push("鉄球ボット");
    return bad;
    };
    /* やり直し: 掘る所の形と乱数しだいで、まれに 1 つの組の効果が出きらないことがある (2026-12-19 には 4 回に 1 回ほど、毎回ちがう装備で落ちていた)。
       動かなかった装備か、覚醒の追加効果が 1 段でも出なかった装備をふくむ組だけを、まだ掘っていない別の場所でもう一度動かす (数は足していく。3 回まで) */
    const RETRY_X = [2000, -2050, 2450, -2650, 2850, -2850];
    const awkMiss = e => e.awk && e.awkI != null && [0, 1, 2].some(q => !G.awk.fired[e.awkI * 3 + q]);
    let bad = badOf(), retried = 0;
    for (let tr = 0; tr < 3; tr++){
      const again = sets.filter(set => set.some(k => bad.includes(G.EQUIPS[k].name) || awkMiss(G.EQUIPS[k])));
      if (!again.length) break;
      for (const set of again) runSet(set, RETRY_X[retried++ % RETRY_X.length]);
      bad = badOf();
    }
    check(!bad.length && worst < BUDGET.updateMs && mostT <= G.TICK_MAX && mostS <= G.SHARD_MAX && mostW <= G.WAVE_MAX && mostG <= G.GAS_MAX && mostR <= G.RUST_MAX && mostSh <= G.SHELL_MAX && mostTl <= G.TOLL_MAX && mostTb <= G.TUBE_MAX && mostMc <= G.MOUSE_MAX && mostHt <= G.HEAT_MAX && mostWd <= G.WEDGE_MAX && mostPl <= G.PLANE_MAX && mostBo <= G.BOIL_MAX && mostBu <= G.BUBBLE_MAX && mostCk <= G.CRACK_MAX && mostOg <= G.ORGAN_MAX && mostDm <= G.DOMINO_MAX && dnMax < BUDGET.drawCallsDetail && dworst < 8 && !B.calls.bad.length,
      `ネオンの星の装備 ${all.length} 種 (最大の段・${sets.length} 組: 時限弾 ${d("ticks")} 発・重ね ${d("stacks")}・はじけた ${d("booms")}・鐘 ${d("bells")} / かけら ${d("shards").toLocaleString()} 枚 (当たり ${d("shardHits").toLocaleString()}) / `
      + `霧笛の波 ${d("waves")} (反響 ${d("echoes")}・当たり ${d("waveHits").toLocaleString()}) / ガス ${d("gas")} 回 ${d("gasCells")} マス (燃えて当たった ${d("gasHits")}) / `
      + `梟 ${d("owlPecks")} 回つつく (奥 ${d("owlDeep")}・羽ばたき ${d("flaps")}・羽根 ${d("feathers")}) / 錆 ${d("rusts")} マス (かじる ${d("rustBites")}・うつる ${d("rustSpread")}・錆び落ち ${d("rustFalls")}・朽ちる日 ${d("decays")}) / `
      + `鉤 ${d("hooks")} 本 (刺さる ${d("hookLatches")}・ひっぱる ${d("hookYanks")}・掛け直す ${d("hookHops")}・引き裂き ${d("hookRips")}・鎖打ち ${d("chainHits")}・振り回し ${d("swings")}) / `
      + `歯車 ${d("gearGrinds")} 回削る (火花 ${d("gearSparks")}・食い込み ${d("gearBites")}・大歯車 ${d("bigGears")}) / `
      + `砲弾 ${d("shells")} 発 (掘り込む ${d("shellDigs")}・はじけた ${d("shellBooms")}・散弾 ${d("shraps")}・時間差 ${d("reBooms")}・一斉砲撃 ${d("volleys")}) / `
      + `こうもり ${d("bats")} 匹 (かじる ${d("batBites")}・超音波 ${d("batSonics")}・群れ呼び ${d("batCalls")}・夜の帳 ${d("nightfalls")}) / `
      + `大鎌 ${d("reaps")} 回 (当たり ${d("reapHits").toLocaleString()}・霧の刃 ${d("mistBlades")}・返し刃 ${d("backReaps")}・大鎌の輪 ${d("reapRings")}) / `
      + `鐘 ${d("bellsLeft")} 個 ${d("tolls")} 回鳴る (当たり ${d("tollHits").toLocaleString()}・遠鳴り ${d("tollEchoes")}・割れ鐘 ${d("bellShards")}・晩鐘 ${d("vespers")}) / `
      + `ネオン管 ${d("tubes")} 本 (つなぐ ${d("tubeLinks")}・光る ${d("tubeZaps")}・当たり ${d("tubeHits").toLocaleString()}・放電 ${d("tubeBursts")}・枝分かれ ${d("tubeBranches")}・ネオン街 ${d("neonCities")}) / `
      + `花火 ${d("fireworks")} 発 ${d("blooms")} 回咲く (星 ${d("fireStars")}・枝垂れ柳 ${d("willows")}・二段咲き ${d("doubleBlooms")}・スターマイン ${d("starmines")}) / `
      + `霧傘 ${d("umbSpins")} 回 (当たり ${d("umbHits")}・雨粒 ${d("umbDrops")}・風車 ${d("umbExtra")}・霧の嵐 ${d("umbStorms")}) / `
      + `鼠 ${d("mice")} 匹 (掘る ${d("mouseDigs")}・かじり跡 ${d("mouseGnaws")}・子だくさん ${d("mouseKids")}・大行進 ${d("mouseMarches")}) / `
      + `灼熱灯 ${d("heatShots")} 回 (当たり ${d("heatHits")}・噴き出す ${d("erupts")}・余熱 ${d("heatSpread")}・溶け落ち ${d("melts")}・白熱 ${d("glows")}) / `
      + `鋼糸 ${d("wires")} 回 (当たり ${d("wireHits")}・二重の糸 ${d("wireDoubles")}・火花 ${d("wireSparks")}・切り払い ${d("wireSweeps")}) / `
      + `楔 ${d("wedgeBooms")} 回 (楔 ${d("wedges")}・割った ${d("wedgeHits")}・割れ目 ${d("wedgeCracks")}・二本楔 ${d("wedgeTwins")}・地割れ ${d("quakes")}) / `
      + `探照灯 ${d("lamps")} 回 (当たり ${d("lampHits")}・二筋 ${d("lampTwins")}・焼き付け ${d("lampScorches")}・全灯 ${d("lampFloods")}) / `
      + `電弧 ${d("arcShots")} 回 (当たり ${d("arcHits")}・飛び移り ${d("arcJumps")}・帯電 ${d("arcCharges")}・二股 ${d("arcForks")}・雷雲 ${d("arcClouds")}) / `
      + `紙飛行機 ${d("planes")} 機 (当たり ${d("planeHits")}・紙吹雪 ${d("confetti")}・折り返し ${d("planeTurns")}・編隊 ${d("fleets")}) / `
      + `回転砲 ${d("gatVolleys")} 回 (弾 ${d("gatBullets")}・焼夷弾 ${d("incends")}・二連装 ${d("gatTwins")}・弾幕 ${d("barrages")}) / `
      + `拳 ${d("fists")} 回 (当たり ${d("fistHits")}・拳圧 ${d("fistWaves")}・連打 ${d("fistCombos")}・大振りかぶり ${d("haymakers")}) / `
      + `鉛玉 ${d("leadBooms")} 回 ${d("pellets")} 粒 (溶けた鉛 ${d("leadMelts")}・跳ね玉 ${d("leadBounces")}・豪雨 ${d("leadRains")}) / `
      + `蜘蛛 ${d("spiderBites")} 回かむ (当たり ${d("spiderHits")}・毒牙 ${d("venoms")}・八つ脚 ${d("spiderTwins")}・巣 ${d("webs")}) / `
      + `音叉 ${d("forkShots")} 回 (共鳴 ${d("forkHits")}・倍音 ${d("overtones")}・和音 ${d("chords")}・大共鳴 ${d("grands")}) / `
      + `泡 ${d("bubbles")} 個 (はじけた ${d("bubblePops")}・当たり ${d("bubbleHits")}・大玉 ${d("bigBubbles")}・泡つなぎ ${d("bubbleChains")}・泡の嵐 ${d("foams")}) / `
      + `爆竹 ${d("crackers")} 本 ${d("crackPops")} 回鳴る (当たり ${d("crackHits")}・癇癪玉 ${d("tantrums")}・ふた筋 ${d("crackForks")}・爆竹の雨 ${d("crackRains")}) / `
      + `看板 ${d("signs")} 回 (当たり ${d("signHits")}・点滅 ${d("signBlinks")}・二枚看板 ${d("signTwins")}・大看板 ${d("bigSigns")}) / `
      + `枝 ${d("twigShots")} 回 (分かれた ${d("twigSplits")}・当たり ${d("twigHits")}・枝咲き ${d("twigBlooms")}・三叉 ${d("twigTriples")}・大樹 ${d("bigTwigs")} (${d("bigTwigHits")})) / `
      + `針 ${d("pinShots")} 回 (刺さった ${d("pinHits")}・はじけた ${d("pinBursts")}・糸引き ${d("pinLinks")}・返し針 ${d("pinBacks")}・千本針 ${d("bigPins")} (${d("bigPinHits")})) / `
      + `渦 ${d("vortexBooms")} 回 (段 ${d("vortexSteps")}・当たり ${d("vortexHits")}・渦の芯 ${d("vortexCores")}・二重渦 ${d("vortexTwins")}・大渦 ${d("bigVortexes")} (${d("bigVortexHits")})) / `
      + `鏡 ${d("mirrorShots")} 回 (当たり ${d("mirrorHits")}・映した ${d("mirrorTwins")}・合わせ鏡 ${d("mirrorBacks")}・万華鏡 ${d("kaleidos")}・鏡の間 ${d("bigMirrors")} (${d("bigMirrorHits")})) / `
      + `螺旋 ${d("helixShots")} 回 (当たり ${d("helixHits")}・ねじ山 ${d("helixThreads")}・三重螺旋 ${d("helixTriples")}・大螺旋 ${d("bigHelixes")} (${d("bigHelixHits")})) / `
      + `やっとこ ${d("pinches")} 回 (傷んだ所 ${d("pinchDeep")}・引きちぎり ${d("pinchRips")}・二丁 ${d("pinchTwins")}・閻魔 ${d("bigPinches")} (${d("bigPinchHits")})) / `
      + `避雷針 ${d("rodShots")} 発 (刺さった ${d("rodPins")}・雷 ${d("rodStrikes")} (${d("rodHits")})・誘雷 ${d("rodZaps")}・地を這う ${d("rodDowns")}・嵐 ${d("bigRods")} (${d("bigRodHits")})) / `
      + `ゼンマイ ${d("windReleases")} 回 (突く ${d("windPokes")} (${d("windPokeHits")})・当たり ${d("windHits")}・巻き戻し ${d("windRewinds")}・二重 ${d("windTwins")}・大ゼンマイ ${d("bigWinds")} (${d("bigWindHits")})) / `
      + `鉄格子 ${d("grateBooms")} 回 (${d("grateHits")}・鋲 ${d("grateCores")}・二重 ${d("grateTwins")}・大鉄格子 ${d("bigGrates")} (${d("bigGrateHits")})) / `
      + `望遠鏡 ${d("scopeShots")} 発 (${d("scopeHits")}・照準線 ${d("scopeLines")} (${d("scopeLineHits")})・二つ目 ${d("scopeTwins")}・星図 ${d("bigScopes")} (${d("bigScopeHits")})) / `
      + `震源砲 ${d("quakeShots")} 発 (震源 ${d("quakeCores")}・揺れ ${d("quakeHits")}・揺り返し ${d("quakeAfters")}・深い揺れ ${d("quakeDeeps")}・大地震 ${d("bigQuakes")} (${d("bigQuakeHits")})) / `
      + `活字 ${d("stamps")} 回 (${d("stampHits")}・朱肉 ${d("stampInks")}・刷り重ね ${d("stampTwins")}・輪転機 ${d("bigStamps")} (${d("bigStampHits")})) / `
      + `張り綱 ${d("tetherBooms")} 回 (つなぐ ${d("tetherLinks")}・当たり ${d("tetherHits")}・もやい結び ${d("tetherKnots")}・三角張り ${d("tetherTris")}・大張り網 ${d("bigTethers")} (${d("bigTetherHits")})) / `
      + `蝸牛 ${d("snailSteps")} 歩 (当たり ${d("snailHits")}・粘液 ${d("slimeHits")}・粘液だまり ${d("snailBlobs")}・分かれ道 ${d("snailForks")}・大行列 ${d("bigSnails")} (${d("bigSnailHits")})) / `
      + `写真機 ${d("camShots")} 枚 (当たり ${d("camHits")}・種類 ${d("camKinds")}・現像 ${d("camDevs")}・二重露光 ${d("camTwins")}・パノラマ ${d("bigCams")} (${d("bigCamHits")})) / `
      + `水切り石 ${d("skips")} 投 (跳ねた ${d("skipHops")}・当たり ${d("skipHits")}・波紋 ${d("skipRipples")}・二枚投げ ${d("skipTwins")}・百段跳び ${d("bigSkips")} (${d("bigSkipHits")})) / `
      + `導火線 ${d("fuseBooms")} 回 (爆ぜた ${d("fusePops")}・当たり ${d("fuseHits")}・口火 ${d("fuseEnds")}・枝火 ${d("fuseForks")}・大導火線 ${d("bigFuses")} (${d("bigFuseHits")})) / `
      + `騎士駒 ${d("knightJumps")} 跳び (当たり ${d("knightHits")}・駒取り ${d("knightCaps")}・両取り ${d("knightForks")}・八方跳び ${d("bigKnights")} (${d("bigKnightHits")})) / `
      + `杼砲 ${d("loomShots")} 段 (当たり ${d("loomHits")}・ほつれ ${d("loomFrays")}・二丁杼 ${d("loomTwins")}・大織機 ${d("bigLooms")} (${d("bigLoomHits")})) / `
      + `独楽 ${d("topThrows")} 個 (歩 ${d("topSpins")}・当たり ${d("topHits")}・はじき ${d("topFlicks")}・二つ独楽 ${d("topTwins")}・大独楽 ${d("bigTops")} (${d("bigTopHits")})) / `
      + `ぜんまい ${d("springBooms")} 回 (爆ぜた ${d("springPops")}・当たり ${d("springHits")}・反動 ${d("springBacks")}・二重 ${d("springTwins")}・大ぜんまい ${d("bigSprings")} (${d("bigSpringHits")})) / `
      + `石工 ${d("chiselCuts")} 回 (当たり ${d("chiselHits")}・欠け飛び ${d("chiselChips")}・二本鑿 ${d("chiselTwins")}・大彫刻 ${d("bigChisels")} (${d("bigChiselHits")})) / `
      + `電信 ${d("morseShots")} 字 (当たり ${d("morseHits")}・雑音 ${d("morseStatics")}・二本 ${d("morseTwins")}・一斉送信 ${d("bigMorses")} (${d("bigMorseHits")})) / `
      + `熊手 ${d("rakeThrows")} 回 (歩 ${d("rakeSteps")}・当たり ${d("rakeHits")}・土くれ ${d("rakeClods")}・二本 ${d("rakeTwins")}・大熊手 ${d("bigRakes")} (${d("bigRakeHits")})) / `
      + `十字路 ${d("crossBooms")} 回 (当たり ${d("crossHits")}・赤信号 ${d("crossEnds")}・斜め ${d("crossDiags")}・大交差点 ${d("bigCrosses")} (${d("bigCrossHits")})) / `
      + `鳩 ${d("pigeonDrops")} 通 (当たり ${d("pigeonHits")}・帰った ${d("pigeonHomes")}・封蝋 ${d("pigeonSeals")}・二羽 ${d("pigeonPairs")}・群れ ${d("bigPigeons")} (${d("bigPigeonHits")})) / `
      + `転送 ${d("warps")} 回 (当たり ${d("warpHits")}・空間の傷 ${d("warpRifts")}・二段 ${d("warpTwins")}・大転移 ${d("bigWarps")} (${d("bigWarpHits")})) / `
      + `砥石 ${d("grinds")} 回 (当たり ${d("grindHits")}・火花 ${d("grindSparks")}・両刃 ${d("grindTwins")}・大砥石 ${d("bigGrinds")} (${d("bigGrindHits")})) / `
      + `煙の輪 ${d("smokeBooms")} 回 (段 ${d("smokeSteps")}・当たり ${d("smokeHits")}・煤だまり ${d("smokePuffs")}・二重の輪 ${d("smokeTwins")}・大煙幕 ${d("bigSmokes")} (${d("bigSmokeHits")})) / `
      + `蛾 ${d("mothDusts")} 回 (当たり ${d("mothHits")}・鱗粉の帯 ${d("mothTrails")}・番い ${d("mothPairs")}・大群 ${d("bigMoths")} (${d("bigMothHits")})) / `
      + `錨 ${d("anchorBooms")} 回 (沈む ${d("anchorSteps")}・当たり ${d("anchorHits")}・底 ${d("anchorEnds")}・錨鎖 ${d("anchorChains")}・二本錨 ${d("anchorTwins")}・大錨 ${d("bigAnchors")}) / `
      + `クラゲ ${d("jellyStings")} 回 (当たり ${d("jellyHits")}・しびれ ${d("jellyShocks")}・絡む触手 ${d("jellyExtra")}・大クラゲ ${d("bigJellies")} (${d("bigJellyHits")})) / `
      + `レール ${d("rails")} 回 (当たり ${d("railHits")}・焼け溝 ${d("railBurns")}・二条 ${d("railTwins")}・惑星貫通 ${d("bigRails")} (${d("bigRailHits")})) / `
      + `投網 ${d("nets")} 回 (当たり ${d("netHits")}・網の目 ${d("netKnots")}・二重網 ${d("netTwins")}・大漁網 ${d("bigNets")} (${d("bigNetHits")})) / `
      + `ヨーヨー ${d("yoyos")} 回 (当たり ${d("yoyoHits")}・摩擦熱 ${d("frictions")}・往復 ${d("yoyoBacks")}・世界一周 ${d("yoyoWorlds")} (${d("yoyoWorldHits")})) / `
      + `ドミノ ${d("dominoBooms")} 回 ${d("dominos")} 枚 (当たり ${d("dominoHits")}・勢い ${d("dominoPushes")}・二段積み ${d("dominoStacks")}・大ドミノ ${d("bigDominos")}) / `
      + `鬼火 ${d("wispBurns")} 回 (当たり ${d("wispHits")}・狐火 ${d("foxfires")}・二つ火 ${d("wispTwins")}・百鬼夜行 ${d("wispParades")}) / `
      + `オルガン ${d("organRings")} 回 (当たり ${d("organHits")}・低音 ${d("basses")}・残響 ${d("organEchoes")}・大音響 ${d("organBlasts")}) / `
      + `蒸気釜 ${d("boilers")} 個 (蒸気 ${d("jets")}・当たり ${d("jetHits")}・熱湯 ${d("scalds")}・八方 ${d("boilEights")}・釜鳴り ${d("boilRoars")}) / `
      + `鉄球 ${d("pends")} 回 (当たり ${d("pendHits")}・打ち砕き ${d("pendSmashes")}・二連球 ${d("pendTwins")}・大回転 ${d("pendSpins")}) / `
      + `同時に 弾 ${mostT}・かけら ${mostS}・波 ${mostW}・ガス ${mostG}・錆 ${mostR}・砲弾 ${mostSh}・鐘 ${mostTl}・管 ${mostTb}・鼠 ${mostMc}・熱 ${mostHt}・楔 ${mostWd}・紙飛行機 ${mostPl}・釜 ${mostBo}) `
      + `${worst.toFixed(3)}ms / フレーム・描画命令 ${dnMax.toLocaleString()} 回・JS ${dworst.toFixed(2)}ms` + (retried ? `・別の場所でやり直した組 ${retried}` : "") + (bad.length ? ` (動かない: ${bad.join("・")})` : ""));
    G.state.wlv = wlvKeep; for (const q of G.SLOT_KEYS) G.unequipSlot(q); Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; p.angle = pa; G.shotsClear(); G.awkClear(); G.bombsClear();
    G.dropsClear();   // (ここで散らばった素材は、このあとの描画の点検に混ざらないように。組が増えるほど増えて、引いたズームの描画命令が目安を超える)
  }
  /* 宝石 (ジェム) を全部の部位に挿して (3 つ × 5 = 15 個) 掘る: 小ドリル・小さな刃・分銅・弾・雷・かじる・種・毒・苔の灯・体当たり・噴射の火・蔦。描画も
     (惑星の下の側で計る: 地表の上の側で計る落とし物の点検の地形を変えない) */
  {
    const px = p.x, py = p.y, wlvKeep = Object.assign({}, G.state.wlv), eqKeep = Object.assign({}, G.state.equip), ownKeep = Object.assign({}, G.state.owned);
    const gemKeep = Object.assign({}, G.state.gems), sockKeep = JSON.stringify(G.state.socket), hullKeep = G.state.hullLv;
    const SET = { drill_starter: ["gravel", "water", "crystal"], blade_leaf: ["leaves", "sand", "bedrock"], bot_cloud: ["cloud", "humus", "fossil"],
                  bomb_soil: ["soil", "mushroom", "fruit"], hull: ["coal", "stone", "vine"] };
    { let y = 6000; while (G.locationAt(-300, y).depth < depthAt) y -= 12; p.x = -300; p.y = y; }
    for (const q of G.SLOT_KEYS) G.unequipSlot(q);
    G.state.hullLv = G.GEM_HULL_LV[G.GEM_SOCKETS - 1];
    for (const o in SET){
      if (o !== G.GEM_HULL){ G.state.owned[o] = true; G.state.wlv[o] = G.weaponMaxLv(G.EQUIPS[o]); G.equipItem(o); }
      for (let n = 0; n < G.GEM_SOCKETS; n++) G.gemTake(o, n);
      SET[o].forEach((k, n) => { G.state.gems[k] = 1; G.gemPut(k, o, n); });
    }
    G.gem.fired.fill(0);
    key("w", true);
    const M = 600, h0 = G.gem.hits, t1 = performance.now();
    let t = 160000, most = 0;
    for (let i = 0; i < M; i++, t += 16.7){
      G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateDrill(1 / 60, t); G.updateBlade(1 / 60, t); G.updateGun(1 / 60, t);
      G.updateBot(1 / 60, t); G.updateBomb(1 / 60, t); G.updateMoss(1 / 60, t); G.updateGem(1 / 60, t); G.updateDrops(1 / 60, t);
      most = Math.max(most, G.gemShots.n);
      G.state.hp = 1e6;
    }
    key("w", false);
    const ms = (performance.now() - t1) / M;
    G.draw(t);   // 1 回目は焼くので数えない
    const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); const dms = performance.now() - t2, dn = B.calls.n - c0;
    const fired = G.gem.fired.reduce((a, b) => a + (b ? 1 : 0), 0);
    let fxN = 0; for (let q = 0; q < G.gemFx.at.length; q++) if (t - G.gemFx.at[q] < 600) fxN++;
    for (let q = 0; q < G.gemArcs.at.length; q++) if (t - G.gemArcs.at[q] < 600) fxN++;
    check(ms < BUDGET.updateMs && G.gem.hits > h0 && fired >= 9 && most <= G.GEM_SHOT_MAX && fxN <= G.gemFx.at.length + G.gemArcs.at.length
      && dn < BUDGET.drawCallsDetail && dms < 8,
      `宝石 15 個 (全部の部位に 3 つずつ): 効果 ${fired} 種が出て 当てた ${(G.gem.hits - h0).toLocaleString()} 回・弾は同時に ${most} 個 (上限 ${G.GEM_SHOT_MAX})・絵 ${fxN} 個 ${ms.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)・描画命令 ${dn.toLocaleString()} 回・JS ${dms.toFixed(2)}ms`);
    // 片づけ (このあとの点検は宝石なしで)
    for (const o in SET) for (let n = 0; n < G.GEM_SOCKETS; n++) G.gemTake(o, n);
    G.state.gems = gemKeep; Object.assign(G.state.socket, JSON.parse(sockKeep)); G.state.hullLv = hullKeep; G.gemApply(); G.gemClear();
    G.state.wlv = wlvKeep; Object.assign(G.state.equip, eqKeep); for (const k in G.state.owned) if (!(k in ownKeep)) delete G.state.owned[k];
    p.x = px; p.y = py; G.shotsClear(); G.bombsClear(); G.throwsClear(); G.frostClear(); G.mossClear(); G.mirrorsClear();
  }
  /* 秘宝を 3 つ (Lv100・★5) 付けて掘る (ユーザーの指示: 1 つの機体に 3 つまで・フラグメントで Lv100 まで)。40 個を 3 つずつの組にして、
     どの組も 1 フレームの重さ・飛ぶもの / 残るもの / あとで当たるものの数・描画を見る (惑星の下の側で。組ごとに場所を変える) */
  {
    const S = G.state, px = p.x, py = p.y, pa = p.angle, eqKeep = Object.assign({}, S.equip);
    const keep = JSON.stringify({ s: S.swords, o: S.swordOn, l: S.swordLv });
    for (const q of G.SLOT_KEYS) G.unequipSlot(q);
    S.swords = {}; S.swordLv = {}; for (const k of G.SWORD_KEYS){ S.swords[k] = 5; S.swordLv[k] = G.SW_LV_MAX; }
    S.swordOn = {}; G.swordLoad();
    let t = 190000, worst = 0, wk = "", most = 0, dnMax = 0, dworst = 0, bad = "";
    const f0 = G.sword.fired.reduce((a, b) => a + b, 0);
    for (let g = 0; g * 3 < G.SWORD_N; g++){
      const ks = G.SWORD_KEYS.slice(g * 3, g * 3 + 3);
      G.swordTake("main"); ks.forEach(k => G.swordPut(k, "main")); G.swordClear();
      const x = -1300 + g * 200;
      { let y = 6000; while (G.locationAt(x, y).depth < depthAt) y -= 12; p.x = x; p.y = y; p.angle = -Math.PI / 2; }
      const t1 = performance.now();
      for (let i = 0; i < 240; i++, t += 16.7){
        G.updatePlayer(1 / 60, t); G.updateBase(1 / 60, t); G.updateCargo(1 / 60, t); G.updateSword(1 / 60, t); G.updateDrops(1 / 60, t);
        most = Math.max(most, G.swShots.n + G.swZones.n + G.swLater.n);
        S.hp = 1e6;
      }
      const ms = (performance.now() - t1) / 240;
      if (ms > worst){ worst = ms; wk = ks.map(k => G.SWORDS[k].name).join("・"); }
      if (g % 3 === 0){
        try { G.draw(t); const c0 = B.calls.n, t2 = performance.now(); G.draw(t + 16); dworst = Math.max(dworst, performance.now() - t2); dnMax = Math.max(dnMax, B.calls.n - c0); }
        catch (e){ bad = `${wk} を描けない: ${e.message}`; }
      }
    }
    const fired = G.sword.fired.reduce((a, b) => a + b, 0) - f0;
    check(!bad && worst < BUDGET.updateMs && fired > G.SWORD_N * 3 && dnMax < BUDGET.drawCallsDetail && dworst < 8 && !B.calls.bad.length,
      `秘宝を 3 つ (Lv100・★5) 付けて掘る: 40 個を 3 つずつ、いちばん重い組 (${wk}) ${worst.toFixed(3)}ms / フレーム (目安 ${BUDGET.updateMs}ms)・攻撃 ${fired.toLocaleString()} 回・`
      + `飛ぶもの・残るもの・あとで当たるもの 同時に ${most}・描画命令 ${dnMax.toLocaleString()} 回・JS ${dworst.toFixed(2)}ms${bad ? " " + bad : ""}`);
    const K = JSON.parse(keep); S.swords = K.s; S.swordOn = K.o; S.swordLv = K.l; G.swordLoad(); G.swordClear();
    Object.assign(S.equip, eqKeep); p.x = px; p.y = py; p.angle = pa;
  }
  // 化石ボットの進化 (最大の段・太古の目覚め): 三葉虫・アンモナイト・ティラノ → 翼竜 (積み荷を多くして)。洞窟の水のそばで、12 の追加効果と重さ。
  // 水を飲む・積み荷を運ぶ・セーブを書くので、別に起こしたゲームで (このあとの点検の地形・音・セーブを変えない)。出た数は下の「覚醒の追加効果」へ足す
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els, B2 = boot(), G2 = B2.G, p2 = G2.player;   // (鍵を押すと BGM がもう 1 つ Web Audio に通る: 「8. 音」の数を変えない)
    spareBoots.push(B2);
    softPlanet(G2);
    B2.fire("startBtn", "click", {}); B2.step(2);
    const key2 = (k, down) => B2.fire("window", down ? "keydown" : "keyup", { key: k, code: "Key" + k.toUpperCase(), target: {}, preventDefault(){} });
    const W = G2.MAT_ID.water, B0 = Object.assign({}, G2.fosBot);
    let wet = -1;
    for (let i = 0; i < G2.NCELL && wet < 0; i++){ const y = G2.g2w((i / G2.D) | 0); if (y > 1500 && G2.cellAlive(i) && G2.ORIG[i] === W && G2.LAYER[i] >= 1) wet = i; }   // (惑星の下の側の洞窟の水)
    G2.state.fosWoke = true;
    let t = 140000, worst = 0, dnMax = 0;
    for (const set of [["bot_trilo", "bot_ammo", "bot_rex"], ["bot_ptera"]]){
      for (const s of G2.BOT_SLOTS) G2.unequipSlot(s);
      const wx = G2.g2w(wet % G2.D) + G2.BS / 2, wy = G2.g2w((wet / G2.D) | 0) + G2.BS / 2, l = Math.hypot(wx, wy);
      p2.x = wx + wx / l * 70; p2.y = wy + wy / l * 70;
      for (const k of ["drill_starter"].concat(set)){ G2.state.owned[k] = true; G2.state.wlv[k] = G2.weaponMaxLv(G2.EQUIPS[k]); G2.equipItem(k, k === "drill_starter" ? undefined : G2.BOT_SLOTS[set.indexOf(k)]); }
      key2("s", true);
      const t1 = performance.now();
      for (let i = 0; i < 600; i++, t += 16.7){
        if (set[0] === "bot_ptera" && G2.cargo.n < G2.cargoCap() * 0.5){ G2.state.cargo = { stone: G2.cargoCap() }; G2.cargoRecount(); }   // (翼竜が運ぶ積み荷)
        G2.updatePlayer(1 / 60, t); G2.updateBase(1 / 60, t); G2.updateCargo(1 / 60, t); G2.updateDrill(1 / 60, t); G2.updateGun(1 / 60, t); G2.updateBot(1 / 60, t); G2.updateDrops(1 / 60, t);
        G2.state.hp = 1e6;
      }
      key2("s", false);
      worst = Math.max(worst, (performance.now() - t1) / 600);
      G2.draw(t);
      const c0 = B2.calls.n; G2.draw(t + 16); dnMax = Math.max(dnMax, B2.calls.n - c0);
    }
    const F = G2.fosBot;
    check(wet >= 0 && worst < BUDGET.updateMs && dnMax < BUDGET.drawCallsDetail && !B2.calls.bad.length && G2.trilo.scrapes > 0 && F.snatched > B0.snatched && F.stomps > B0.stomps && F.roars > B0.roars,
      `化石ボットの進化 (最大の段): 削った列 ${G2.trilo.scrapes} (${G2.trilo.cells} ブロック)・飲んだ水 ${F.drank - B0.drank}・噴流 ${F.jets - B0.jets}・石落とし ${F.stones - B0.stones}・つかみ取り ${F.snatched - B0.snatched}・足音 ${F.stomps - B0.stomps}・咆哮 ${F.roars - B0.roars}・運んだ ${F.trips - B0.trips} 回 ${worst.toFixed(3)}ms / フレーム・描画命令 ${dnMax.toLocaleString()} 回`);
    for (const f of G.FOSSILS){ const a = G.EQUIPS[f.bot].awkI, b = G2.EQUIPS[f.bot].awkI; for (let q = 0; q < 3; q++) G.awk.fired[a * 3 + q] += G2.awk.fired[b * 3 + q]; }
    for (const k in store) delete store[k];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }
  // 覚醒の追加効果 (ユーザーの指示: 覚醒 3・6・最大で攻撃の追加効果): 上の 5 つの計測 (全部の武器を最大の段) で、どの武器も 3 段の効果がどれも出たか
  {
    const none = [], A = G.awk.fired;
    let all = 0;
    for (const k of G.AWK_KEYS){ const e = G.EQUIPS[k]; if (!e.awk) continue; for (let t = 1; t <= 3; t++){ const n = A[e.awkI * 3 + t - 1]; all += n; if (!n) none.push(`${e.name}「${e.awk[t - 1].name}」`); } }
    check(!none.length && G.awkShots.n <= G.AWK_SHOT_MAX && G.awkZones.n <= G.AWK_ZONE_MAX,
      none.length ? `覚醒の追加効果が出ない: ${none.join("・")}` : `覚醒の追加効果: ${Object.keys(G.EQUIPS).filter(k => G.EQUIPS[k].awk).length} 個の武器の 3 段がどれも出た (合わせて ${all.toLocaleString()} 回)`);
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
    // (はじめの 3 回は JIT がまだ準備中で、どの関数も遅い。いちばん重い回は、そのあとで見る。はじめの回は 3 倍まで)
    let worst = 0, first = 0, sum = 0, ticks = 0;
    for (let f = 0; f < 60 * 10; f++){
      const t = performance.now(), mv0 = G.water.moves; G.updateWater(1 / 60); const ms = performance.now() - t;
      sum += ms; if (G.water.moves > mv0){ ticks++; if (ticks > 3) worst = Math.max(worst, ms); else first = Math.max(first, ms); }
    }
    check(G.water.moves - m0 > 1000 && worst < BUDGET.waterTickMs && first < BUDGET.waterTickMs * 3 && sum / 600 < BUDGET.updateMs / 2,
      `海の底に縦穴 (${dug} マス) を掘る: 10 秒で水が ${(G.water.moves - m0).toLocaleString()} マス流れ込む・1 回の流れ いちばん重い ${worst.toFixed(2)}ms (目安 ${BUDGET.waterTickMs}ms・1 回 ${G.WATER_MOVES} マスまで。はじめの 3 回 ${first.toFixed(2)}ms)・1 フレームの平均 ${(sum / 600).toFixed(3)}ms`);
  }
  // 描画命令の数と、描画の JS 側の時間 (キャンバスそのものの時間は含まない)。
  // ここまでの武器の点検で自機は惑星を掘り抜けているので、まだ掘っていない地中 (惑星の左の側の地下 18m。掘った縦穴が画面に入らない所) へ置き直して計る
  { let r = 7000; while (G.locationAt(-r, 0).depth < depthAt) r -= 12; p.x = -r; p.y = 0; p.angle = 0; }
  G.state.wreckX = p.x + 80; G.state.wreckY = p.y;
  for (const z of [2.4, 1.1, 0.5, 0.2]){
    G.setZoom(z);
    for (let k = 0; k < 8; k++) G.draw(1000 + k);   // はじめはテクスチャや惑星の区画を焼くので数えない (区画の焼き直しは 1 フレームに少しずつ)
    const c0 = B.calls.n, t1 = performance.now(); G.draw(1016); const ms = performance.now() - t1, n = B.calls.n - c0;
    const lim = z * G.BS >= 10 ? BUDGET.drawCallsDetail : BUDGET.drawCallsFar;
    check(n < lim, `ズーム x${z}: 描画命令 ${n.toLocaleString()} 回 (目安 ${lim.toLocaleString()})・JS ${ms.toFixed(2)}ms・ブロック ${G.perf.blocks.toLocaleString()}・角丸 ${G.perf.clips}・光 ${G.perf.glows}・飛び散った素材 ${G.perf.drops}`);
  }
  /* テクスチャと自動保存をフレームの外へ (ユーザーの声「カクカクする」)。別に起こしたゲームで試す:
     - 素材のシートは「初めて画面に出たとき」に焼いていたので、見たことのない素材が画面に入ったフレームだけ数ミリ秒詰まっていた。
       いまは始めると いまの星の素材が順番待ちに入り、空いている時間に 1 つずつ焼ける (音と同じしくみ。render/block-tex.js の texWarm)
     - 5 秒ごとの自動保存も、フレームの中で書くと詰まる。いまは空いている時間に回す (core/state.js の saveSoon)。
       惑星の保存はセルを 1 回なめるだけ・入れ物は使い回す (data/planet.js の savePlanet) */
  {
    const snap = Object.assign({}, store), media0 = audio.media, els0 = audio.els, B2 = boot(), G2 = B2.G, p2 = G2.player;
    spareBoots.push(B2);
    B2.fire("startBtn", "click", {}); B2.step(2);
    const q0 = G2.texQueue.length;
    let n = 0;
    while (G2.texQueue.length && n++ < 300) G2.texPump();
    const mats0 = G2.texStats.mats, ms0 = G2.texStats.bakeMs;
    G2.setZoom(1.1);
    for (let k = 0; k < 24; k++){   // 惑星を 1 周描く (いろいろな素材が画面に入る)
      const a = k / 24 * Math.PI * 2, rr = (G2.SEA - 40) * G2.BS;
      p2.x = Math.cos(a) * rr; p2.y = Math.sin(a) * rr;
      G2.drawPlanet(3000 + k * 16.7);
    }
    check(q0 >= G2.STAR_MATS.length && !G2.texQueue.length && mats0 >= G2.STAR_MATS.length && G2.texStats.bakeMs === ms0,
      `テクスチャは空いている時間に先に焼く (始めると ${q0} 種が順番待ち → ${mats0} 種 焼き終わり、惑星を 1 周描いてもフレームの中では焼かない)`);
    // 自動保存: ループはフレームの中で書かない (saveSoon に回す)・惑星の保存の時間
    const srcLoop = fs.readFileSync(path.join(ROOT, "js/game/loop.js"), "utf8");
    for (let i = 0, dug = 0; i < G2.NCELL && dug < 2000; i++) if (G2.cellAlive(i)){ G2.destroyCell(i); dug++; }   // (保存する差を作る)
    const tSave = [];
    for (let k = 0; k < 7; k++){ const t1 = performance.now(); G2.savePlanet(true); tSave.push(performance.now() - t1); }
    tSave.sort((a, b) => a - b);
    const saveMs = tSave[3];   // 真ん中の 1 回 (1 回目は JIT の分だけ遅い)
    const inFrame = /saveT <= 0.*saveSoon\(\)/.test(srcLoop);                       // 5 秒ごとの自動保存は空いている時間に
    const onLeave = /"pagehide", saveState/.test(srcLoop) && /hidden\) saveState\(\)/.test(srcLoop);   // ページを離れるときは待たずに書く
    // 惑星の保存はセルを 1 回なめるだけ (時間は機械の混み具合で揺れるので、なめる回数も見る)
    const srcPlanet = fs.readFileSync(path.join(ROOT, "js/data/planet.js"), "utf8");
    const srcSave = srcPlanet.slice(srcPlanet.indexOf("function savePlanet"), srcPlanet.indexOf("function resetPlanet"));
    const passes = (srcSave.match(/< NCELL/g) || []).length;
    check(inFrame && onLeave && passes === 1 && saveMs < BUDGET.saveMs,
      `自動保存はフレームの中で書かず、空いている時間に回す・惑星の保存 セルをなめるのは ${passes} 回・${saveMs.toFixed(2)}ms (目安 ${BUDGET.saveMs}ms)`);
    for (const k in store) delete store[k];
    Object.assign(store, snap);   // (このあとの点検は、ここまでのセーブのまま)
    audio.media = media0; audio.els = els0;
  }
  /* 作り置き (惑星の区画・ミニマップ)・フレームの間引き・解像度の段は、別に起こしたゲームで試す
     (掘る・水を流す・ゲームを何秒も動かすので、このあとの点検の地形・音・バランスの数を変えないように)。
     起こしたゲームは最後まで持っておく (途中で捨てると、あとの時間の計測の最中にメモリの片付けが走って揺れる) */
  {
    const snap = Object.assign({}, store), B = boot(), G = B.G, p = G.player;
    spareBoots.push(B);
    B.fire("startBtn", "click", {}); B.step(2);
    G.state.hp = 1e6;
    { let r = 7000; while (G.locationAt(-r, 0).depth < depthAt) r -= 12; p.x = -r; p.y = 0; p.angle = 0; }   // 惑星の左の側の地下 18m
    // (x, y) のまわり (縦 ±ry・横 ±rx セル) の残っているブロックを 1 つ壊す
    let digSeed = 7;
    const digNear = (x, y, ry, rx) => {
      const gx = G.w2g(x), gy = G.w2g(y), rnd = () => (digSeed = (Math.imul(digSeed, 1103515245) + 12345) >>> 0) / 4294967296;
      for (let tries = 0; tries < 60; tries++){
        const i = (gy + Math.round((rnd() - 0.5) * 2 * ry)) * G.D + gx + Math.round((rnd() - 0.5) * 2 * rx);
        if (G.cellAlive(i) && G.destroyCell(i)) return true;
      }
      return false;
    };
    /* 惑星の区画の作り置き (render/chunks.js): 区画の画像を貼るので描画命令が少ない。
       掘っても・水が流れても・ズームを変えても・遠くへ飛んでも、貼った画像が今のブロックとずれない (ck.verify で焼いたときのセルの様子を覚えて比べる) */
    {
      const px = p.x, py = p.y, CC = G.CK * G.CK;
      const planetCalls = (off, now) => { G.ck.off = off; G.drawPlanet(now); G.drawPlanet(now + 16); const c0 = B.calls.n, t1 = performance.now(); G.drawPlanet(now + 33); return [B.calls.n - c0, performance.now() - t1]; };
      G.setZoom(1.1);
      const [nOff, msOff] = planetCalls(true, 600000), [nOn, msOn] = planetCalls(false, 600100);
      check(nOn * 5 < nOff && G.perf.chunks > 0,
        `惑星の区画の作り置き (ズーム x1.1): 描画命令 ${nOff.toLocaleString()} → ${nOn.toLocaleString()} 回・JS ${msOff.toFixed(2)} → ${msOn.toFixed(2)}ms (貼った区画 ${G.perf.chunks})`);
      // ズームを変える: 焼き直しは 1 フレームに少しずつ (その間は前の画像を拡大して貼る)
      G.ck.verify = true;
      let fr = 0, most = 0, now = 601000;
      G.setZoom(1.2);
      do { G.drawPlanet(now += 16.7); most = Math.max(most, G.perf.blocks); fr++; } while (G.ck.baked && fr < 120);
      const v0 = G.ckVerify();
      check(fr < 60 && most <= G.CK_BUDGET_CELLS + CC && v0.bad === 0 && v0.seen > 1000,
        `ズームを変えると ${fr} フレームで焼き直し終わる (1 フレームに焼くのは ${most.toLocaleString()} ブロックまで・上限 ${G.CK_BUDGET_CELLS.toLocaleString()})・ずれ ${v0.bad} / ${v0.seen.toLocaleString()} セル`);
      // 掘る: 自機のまわりを 1 フレームに 3 マスずつ壊しながら描く (明るさが変わる・角が丸くなる・辺の光が変わる)
      let bad = 0, seen = 0, dug = 0;
      for (let f = 0; f < 120; f++){
        for (let k = 0; k < 3; k++) if (digNear(p.x, p.y, 12, 18)) dug++;
        G.updateWater(1 / 60);
        G.drawPlanet(now += 16.7);
        const v = G.ckVerify(); bad += v.bad; seen += v.seen;
      }
      check(bad === 0 && dug > 100, `掘りながら描く (${dug} マス): 貼った画像と今のブロックのずれ ${bad} / ${seen.toLocaleString()} セル`);
      // 水が流れる: 海の底から縦穴を掘り、流れ込む間ずっと比べる (水のコマごとの画像も)
      {
        const W = G.MAT_ID.water;
        let th = 2.0, r = 0;
        for (; th < 2.8; th += 0.02){ r = G.SEA - 1; const i = G.w2g(Math.sin(th) * r * G.BS) * G.D + G.w2g(Math.cos(th) * r * G.BS); if (G.ORIG[i] === W && !G.DEAD[i]) break; }
        const ux = Math.cos(th), uy = Math.sin(th);
        while (G.ORIG[G.w2g(uy * r * G.BS) * G.D + G.w2g(ux * r * G.BS)] === W) r -= 0.5;   // 海の底
        p.x = ux * (r - 8) * G.BS; p.y = uy * (r - 8) * G.BS;
        G.setZoom(1.1); G.drawPlanet(now += 16.7);
        for (let k = 0; k < 24; k++) for (let s = -1; s <= 1; s++){
          const rr = r - k, cx = G.w2g((ux * rr - uy * s) * G.BS), cy = G.w2g((uy * rr + ux * s) * G.BS);
          G.destroyCell(cy * G.D + cx);
        }
        const m0 = G.water.moves; bad = 0; seen = 0;
        for (let f = 0; f < 300; f++){
          G.updateWater(1 / 60);
          G.drawPlanet(now += 16.7);
          const v = G.ckVerify(); bad += v.bad; seen += v.seen;
        }
        check(bad === 0 && G.water.moves - m0 > 100, `水が流れ込む間 (5 秒で ${(G.water.moves - m0).toLocaleString()} マス): ずれ ${bad} / ${seen.toLocaleString()} セル`);
      }
      // 遠くへ飛び回る: 画像の合計が上限を超えたら、使っていない区画から捨てる (戻ってきたら焼き直す)
      {
        let peak = 0, over = 0, evicted = 0;
        for (let k = 0; k < 48; k++){
          const a = k / 48 * Math.PI * 2, rr = (G.SEA - 30 - (k % 3) * 25) * G.BS;
          p.x = Math.cos(a) * rr; p.y = Math.sin(a) * rr;
          const e0 = G.ck.entries;
          G.drawPlanet(now += 16.7); G.drawPlanet(now += 16.7);
          if (G.ck.entries < e0) evicted++;
          peak = Math.max(peak, G.ck.bytes); if (G.ck.bytes > G.CK_MEM) over++;
        }
        p.x = px; p.y = py;
        for (let f = 0; f < 40; f++) G.drawPlanet(now += 16.7);
        const v = G.ckVerify();
        check(over === 0 && evicted > 0 && v.bad === 0 && v.seen > 1000,
          `惑星を 1 周飛び回る: 作り置きの画像 いちばん多いとき ${(peak / 1048576).toFixed(0)}MB (上限 ${(G.CK_MEM / 1048576).toFixed(0)}MB・捨てた ${evicted} 回)。戻ってきてもずれ ${v.bad}`);
      }
      /* 初めて見る所でも、1 フレームに焼く区画は目安まで (ユーザーの声「カクカクする」)。
         前は「前の画像の無い区画はすぐ焼く」で、速く飛ぶと 1 フレームに十数枚のキャンバスを作っていた。
         いまは目安を超えた分はブロックを 1 つずつ描き (ckDirect)、焼くのは次のフレームに回す (見た目は同じ = ずれ 0) */
      {
        const CC = G.CK * G.CK, lim = G.CK_BUDGET_CELLS + CC;   // 目安 + 焼き始めた 1 区画の分 (区画の数ではなくブロックの数で見る: 空きの多い区画は軽い)
        let most = 0, chunks = 0, direct = 0, bad = 0, seen = 0;
        for (let k = 0; k < 10; k++){
          const a = 1.1 + k * 0.37, rr = (G.SEA - 60 - k * 9) * G.BS;   // 毎回まったく別の所へ (1 画面ぜんぶ初めて見る区画)
          p.x = Math.cos(a) * rr; p.y = Math.sin(a) * rr;
          G.drawPlanet(now += 16.7);
          most = Math.max(most, G.ck.cells); chunks = Math.max(chunks, G.ck.baked); direct += G.ck.direct;
          for (let f = 0; f < 8; f++){ G.drawPlanet(now += 16.7); const v = G.ckVerify(); bad += v.bad; seen += v.seen; }
        }
        const rest = G.ck.baked;   // 何フレームか留まれば、焼き直しは終わっている
        check(most <= lim && direct > 0 && rest === 0 && bad === 0 && seen > 1000,
          `初めて見る所へ飛んでも 1 フレームに焼くのは ${most.toLocaleString()} ブロックまで (上限 ${lim.toLocaleString()}・${chunks} 区画)・` +
          `あふれた ${direct} 区画は焼かずに 1 つずつ描く (ずれ ${bad} / ${seen.toLocaleString()} セル)・留まれば焼き終わる (${rest})`);
      }
      G.ck.verify = false; p.x = px; p.y = py;
    }
    // ミニマップ: 動かない部分 (惑星の縮小画像など) は作り置き。掘っている間も描き直すのは 1 秒に 4 回まで
    {
      G.drawMinimap();
      const n0 = G.mmBg.n;
      let calls = 0, dug = 0;
      const t1 = performance.now();
      for (let f = 0; f < 120; f++){
        if (digNear(p.x * 0.9, p.y * 0.9, 10, 10)) dug++;   // まだ掘っていない所 (自機より惑星の中心寄り)
        const c0 = B.calls.n; G.drawMinimap(); calls += B.calls.n - c0;
      }
      const ms = performance.now() - t1, re = G.mmBg.n - n0;
      G.mmBg.at -= 1000; G.drawMinimap();   // 時間が経った: 掘った跡を映す
      check(dug > 30 && re <= 1 + ms / 250 && G.mmBg.n === n0 + re + 1 && calls / 120 < 40,
        `ミニマップ: 掘りながら (${dug} マス) 120 フレーム (${ms.toFixed(1)}ms) で描き直したのは ${re} 回 (0.25 秒ごとに掘った跡を映す)・描画命令 ${(calls / 120).toFixed(0)} 回 / フレーム`);
    }
    // フレームの間引き (game/loop.js): 画面のリフレッシュレートによらず 60fps 程度。省電力モードは 30fps・止まっている間は 4fps
    const fps = (hz, sec) => { B.step(Math.round(hz / 2), 1000 / hz); const f0 = G.perf.frames; B.step(Math.round(hz * sec), 1000 / hz); return (G.perf.frames - f0) / sec; };
    const want = { 60: 60, 90: 90, 120: 60, 144: 72, 240: 60 }, res = Object.keys(want).map(hz => [hz, fps(+hz, 1)]);
    check(!G.isPaused() && res.every(([hz, f]) => Math.abs(f - want[hz]) <= 2),
      `フレームの間引き: 画面 ${res.map(([hz, f]) => `${hz}Hz → ${f.toFixed(0)}fps`).join(" / ")} (120Hz 以上は 2〜4 回に 1 回だけ動かす)`);
    G.state.powerSave = true; G.applyPowerSave();
    const ps = fps(60, 2), psDpr = G.DPR();
    G.state.powerSave = false; G.applyPowerSave();
    G.setEquipModal(true); const pz = fps(60, 2); G.setEquipModal(false);
    check(Math.abs(ps - 30) <= 2 && psDpr === 1.5 && pz <= 5 && G.DPR() === 2,
      `省電力モード ${ps.toFixed(0)}fps・解像度 ${psDpr} 倍 / 止まっている間 (装備の画面) ${pz.toFixed(0)}fps`);
    // 解像度の段: 遅いフレームが続くと 0.25 ずつ下げ (1 倍まで)、軽くなったら 1 段戻す。戻してすぐ遅くなったら、そこで止める
    const T = 1000 / 60;
    let now = 700000;
    const run = (ms, sec) => { const seq = []; for (let s = 0; s < sec * 1000; s += ms){ now += ms; G.trackFrameRate(ms, T, now); if (seq[seq.length - 1] !== G.dprCap()) seq.push(G.dprCap()); } return seq; };
    G.applyPowerSave();
    const top = G.dprCap(), down = run(25, 12), dprLow = G.DPR(), up = run(T, 14), back = run(25, 5), hold = run(T, 30), topLow = G.dprTop();
    G.applyPowerSave(); run(T, 2); G.trackFrameRate(5000, T, now += 5000); const hiccup = run(T, 3);
    // スマホでも 60fps が既定 (ユーザーの指示): 新しいセーブは省電力 OFF・前のセーブの ON は一度 OFF・自分で ON にし直した分はそのまま
    store[G.SAVE_KEY] = JSON.stringify({ v: 3, powerSave: true });
    const mig = G.loadState();
    store[G.SAVE_KEY] = JSON.stringify({ v: 3, powerSave: true, ps60: true });
    const keep = G.loadState();
    check(G.defaultState().powerSave === false && mig.powerSave === false && mig.ps60 === true && keep.powerSave === true,
      "60fps が既定: 新しいセーブは省電力 OFF・前のセーブの省電力 ON は一度 OFF・ON にし直した分はそのまま");
    // マナーモードで消音 (ユーザーの声: マナーモードなのにガンガン鳴る): 最初から ON で音の種類が ambient・OFF にすると playback
    const mm0 = G.state.mannerMute, asT = () => G.audioSessionType();
    G.state.mannerMute = true; G.sndSession(); const asOn = asT();
    G.state.mannerMute = false; G.sndSession(); const asOff = asT();
    G.state.mannerMute = mm0; G.sndSession();
    check(G.defaultState().mannerMute === true && asOn === "ambient" && asOff === "playback" && fs.readFileSync(path.join(ROOT, "index.html"), "utf8").includes('id="mannerMuteToggle"'),
      `マナーモードで消音: 最初から ON (音の種類 ${asOn} = 消音スイッチで全部消える)・OFF にすると ${asOff} (マナーモードでも鳴る)`);
    check(top === 2 && down.join() === "2,1.75,1.5,1.25,1" && dprLow === 1 && up.join() === "1,1.25" && back.join() === "1.25,1" && hold.join() === "1" && topLow === 1 && hiccup.join() === "2",
      `解像度の段: 遅いと ${down.join(" → ")} 倍・軽くなると ${up.join(" → ")}・戻してすぐ遅いと ${back.join(" → ")} で止まる (30 秒 ${hold.join()})・裏から戻った 1 回の長いフレームでは下げない`);
    for (const k in store) delete store[k];
    Object.assign(store, snap);
  }
  // 動いているゲームの上の板にはぼかし (backdrop-filter) を付けない (毎フレーム、下の画面をぼかし直すことになり、スマホで重い)。
  // 付けてよいのは、ゲームが止まっている間に出る画面 (装備・積み荷・素材・設定) だけ。キャンバスは不透明 (alpha: false)
  {
    const BLUR_OK = /^(#equipOverlay|#cargoOverlay|#matsOverlay|\.eqm\.plate|\.cgm\.plate|\.mtm\.plate|\.settings-card\.plate)$/, badSel = [];
    for (const f of ["css/style.css", "css/mobile.css"]){
      const css = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
        if (!/backdrop-filter/.test(m[2])) continue;
        for (const sel of m[1].split(",").map(x => x.trim())) if (!BLUR_OK.test(sel)) badSel.push(`${f}: ${sel}`);
      }
    }
    check(!badSel.length && /getContext\("2d", \{ alpha: false \}\)/.test(sources["js/game/view.js"]),
      badSel.length ? `動いているゲームの上にぼかし (backdrop-filter): ${badSel.join(" / ")}` : "ぼかし (backdrop-filter) は止まっている間の画面だけ・キャンバスは不透明");
  }
  // 強化の画面 (右パネルはゲームの横にずっと出ている): ずっと動き続けるアニメーションは押しっぱなしの光とスマホの印だけ・バーは幅を動かさない。
  // 強化の演出 (ui/upgrade-fx.js) は部品を使い回し、タイマーも毎フレームの処理も使わない
  {
    const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8"), a = css.indexOf("/* ---------- 強化 (ui/panel.js"), b = css.indexOf("/* ---------- 設定");
    const sec = a >= 0 && b > a ? css.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, "") : "", LOOP_OK = /^(\.uc-btn\.big\.hold|#mPanelDot\.now)$/, loops = [], widthAnim = [];
    for (const m of sec.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
      if (/\binfinite\b/.test(m[2])) for (const s of m[1].split(",").map(x => x.trim())) if (!LOOP_OK.test(s)) loops.push(s);
      if (/transition[^;]*\bwidth\b/.test(m[2])) widthAnim.push(m[1].trim());
    }
    check(sec && !loops.length && !widthAnim.length,
      !sec ? "css/style.css に強化の画面の区切りが見つからない" : loops.length || widthAnim.length ? `強化の画面に、ずっと動くアニメーション (${loops.join(" / ")}) か幅の動き (${widthAnim.join(" / ")})`
        : "強化の画面にずっと動き続けるアニメーションが無い (押しっぱなしの光・スマホの印だけ)・バーは幅を動かさない");
    const fx = (sources["js/ui/upgrade-fx.js"] || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""), body = fx.slice(fx.indexOf("function ufxRun"));
    check(fx && !/setTimeout|setInterval|requestAnimationFrame/.test(fx) && !/createElement|insertAdjacent|appendChild/.test(body) && !/fill:\s*"(forwards|both)"/.test(fx),
      "強化の演出は起動時に作った部品を使い回す (タイマー・毎フレームの処理・残り続けるアニメーション無し)");
  }
  // 自機のまわりの計器と画面の端の印 (両方の弧と数字が出ている = いちばん多いとき)
  {
    const keep = G.state.cargo, hp0 = G.state.hp;
    G.state.cargo = { stone: G.cargoCap() - 3 }; G.cargoRecount(); G.state.hp = Math.ceil(G.shipMaxHp() * 0.08);
    for (let f = 0; f < 60; f++) G.drawShipGauge(500000 + f * 16.7);
    const on = G.sg.hpA > 0.9 && G.sg.cgA > 0.9, c0 = B.calls.n, t1 = performance.now();
    for (let f = 60; f < 120; f++){ G.state.hp = 8 + (f & 7); G.drawShipGauge(500000 + f * 16.7); }
    const ms = (performance.now() - t1) / 60, n = (B.calls.n - c0) / 60;
    check((on || !G.started) && n < 80 && ms < 0.3, `自機のまわりの計器 (弧 2 本と積み荷の数字): 描画命令 ${n.toFixed(0)} 回・JS ${ms.toFixed(3)}ms / フレーム`);
    G.state.cargo = keep; G.cargoRecount(); G.state.hp = hp0;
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
    { let bi = -1, bd = Infinity; for (let i = 0; i < G.DROP_MAX; i++) if (Dr.st[i]){ const d = Math.hypot(Dr.x[i] - p.x, Dr.y[i] - p.y); if (d < bd){ bd = d; bi = i; } }
      if (bi >= 0 && bd > 40){ p.x = Dr.x[bi]; p.y = Dr.y[bi] - 30; } }   // いちばん近い山のそばへ (山がどこに止まるかは地形しだい)
    const t2 = performance.now(); for (let f = 0; f < 60; f++) G.updateDrops(1 / 60, 800000 + f * 16.7); const magMs = (performance.now() - t2) / 60;
    check(magMs < 0.5 && G.cargo.n > 0, `数万の中で吸い寄せて拾う: 更新 ${magMs.toFixed(3)}ms / フレーム (拾った ${G.cargo.n} 個)`);
    // フラワーボットの最大の回収範囲 (覚醒 10) で、数万の中から取りに行く山を探して吸い込んでも重くならない
    {
      const keepEq = G.state.equip.bot, keepLv = G.state.wlv.bot_flower, keepOwn = G.state.owned.bot_flower, e = G.EQUIPS.bot_flower;
      G.state.owned.bot_flower = true; G.state.wlv.bot_flower = 100; G.equipItem("bot_flower", "bot");
      G.state.cargo = {}; G.cargoRecount();
      const R = G.grabRange(e), col = G.dropFlowerCol(0, 0);
      let worst = 0, worst1 = 0, scan = 0;   // (いちばん重いフレームは、1 回だけはねたもの (GC など) を除いて 2 番目で見る)
      const t4 = performance.now();
      let spent = 0, got = 0, busy = 0;
      for (let f = 0; f < 120; f++){
        const t = performance.now(); G.updateBot(1 / 60, 860000 + f * 16.7); G.updateDrops(1 / 60, 860000 + f * 16.7);
        const d = performance.now() - t; spent += d;
        if (d > worst1){ worst = worst1; worst1 = d; } else if (d > worst) worst = d;
        if (G.bots[0].drop >= 0) busy++;
        got += G.cargo.n; G.state.cargo = {}; G.cargoRecount(); G.dropColSet();   // (満杯にならないように、毎フレーム空ける。計る時間には入れない。覚醒の吸い込みは 1 フレームで満杯にするので、拾えるかも直す)
      }
      const flMs = spent / 120, on = G.dropCol.on[col], hit = G.dropNearestFor(col, p.x + 200, p.y, p.x, p.y, R, 900000);
      { const t = performance.now(); for (let k = 0; k < 20; k++) G.dropNearestFor(col, p.x + 200, p.y, p.x, p.y, R, 900000); scan = (performance.now() - t) / 20; }
      check(flMs < 0.5 && worst < BUDGET.updateMs && scan < 1 && on && hit >= 0 && busy > 60 && got > 0, `フラワーボット (回収範囲 ${R}) が数万の中から取りに行って吸い込む: 更新 ${flMs.toFixed(3)}ms / フレーム (重いフレーム ${worst.toFixed(3)}ms (2 番目。いちばん重い 1 回は ${worst1.toFixed(3)}ms)・山を探す 1 回 ${scan.toFixed(3)}ms (0.25 秒ごと)・取りに行っていた ${busy} / 120 フレーム・拾った ${got} 個)`);
      G.state.equip.bot = keepEq; G.state.wlv.bot_flower = keepLv; G.state.owned.bot_flower = keepOwn; G.updateBot(1 / 60, 870000);
    }
    // 描く: 画面に入る区画だけ・数は DROP_DRAW_CAP まで
    for (const A of G.dropArt) if (A) A.ready = true;
    for (const z of [1.1, 0.5, 0.2]){
      G.setZoom(z); G.drawDrops(900000);
      for (const A of G.dropArt) if (A) A.ready = true;   // (Node では画像が読み込まれないので、焼けたことにする)
      // (1 回だけ計ると、たまたま入った GC で数 ms はねる。3 回描いてまん中の時間を見る)
      const dms = []; let n = 0;
      for (let r = 0; r < 3; r++){ const c0 = B.calls.n, t3 = performance.now(); G.drawDrops(900016 + r * 16); dms.push(performance.now() - t3); n = Math.max(n, B.calls.n - c0); }
      const dm = dms.sort((a, b) => a - b)[1];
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
      for (let k = 0; k < n; k++) G.spawnDmgPop((cy + (k % 29) - 14) * G.D + cx + ((k * 7) % 41) - 20, 1 + (k % distinct) * step, kinds[(k % distinct) % kinds.length], k % 9 === 0, 200000);   // (色は数字ごとに決める: 種類の数が増えても、同じ数字と色の組が distinct 通りのまま)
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
      for (let k = 0; k < 8; k++) G.draw(400000 - 8 + k);
      const c0 = B.calls.n, t1 = performance.now(); G.draw(400016); const ms = performance.now() - t1, n = B.calls.n - c0;
      check(n < BUDGET.drawCallsDetail, `宇宙基地 (倉庫がいっぱい) ズーム x${z}: 描画命令 ${n.toLocaleString()} 回 (目安 ${BUDGET.drawCallsDetail.toLocaleString()})・JS ${ms.toFixed(2)}ms`);
    }
    // 倉庫の山は左右の翼ごとに作り置き (毎フレームは 2 枚貼るだけ)。山が増えると、置く演出の間だけ 1 つずつ描き、終わったら焼き直す
    {
      const W = G.whWing, cached = () => W.every(w => w.cv && w.ver === w.cur), m0 = G.MAT_LIST.find(m => m), w0 = W[0];   // いちばん初めの素材 = 左の翼
      const drawN = now => { const c0 = B.calls.n; G.drawBase(now); return B.calls.n - c0; };   // 宇宙基地だけ
      drawN(410000); const nCached = drawN(410033), ok0 = cached();   // (少しあとで: 大水晶のかけらなど、ほかの動きが消えてから)
      G.state.mats[m0.key] = 5; drawN(410050);
      G.state.mats[m0.key] = 99999;
      const nPop = drawN(410066), busy = w0.ver !== w0.cur;
      drawN(416000); const nAfter = drawN(416016);
      check(ok0 && busy && cached() && nPop > nCached && nAfter < nPop,
        `倉庫の作り置き: 宇宙基地の描画命令 ふだん ${nCached.toLocaleString()} 回 → 山が増える演出の間 ${nPop.toLocaleString()} 回 → 終わると ${nAfter.toLocaleString()} 回`);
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
  // いちばん遅かった音は 3 回焼き直していちばん速い時間を採る (ほかの処理と重なった瞬間のぶれで ✘ にしない)
  { const [nm, v] = worst[0].split("#"); for (let k = 0; k < 3; k++){ const t0 = performance.now(); G.sfxBake(nm, +v); worst[1] = Math.min(worst[1], performance.now() - t0); } }
  check(worst[1] < BUDGET.soundBakeMs, `いちばん焼くのに時間がかかる音「${worst[0]}」${worst[1].toFixed(1)}ms (目安 ${BUDGET.soundBakeMs}ms。空いている時間に焼く)`);
  check(bytes / 1048576 < BUDGET.soundMB, `全部の音を焼いたときのメモリ ${(bytes / 1048576).toFixed(1)}MB (目安 ${BUDGET.soundMB}MB。使う音だけ焼く)`);

  // --- 8-2. 鳴らす (仮の Web Audio) ---
  check(!!G.snd.ctx, "キーやクリックで音が使えるようになる (AudioContext を作る)");
  check(fs.existsSync(path.join(ROOT, G.MUSIC_SRC)) && audio.musicSrc === G.MUSIC_SRC && audio.plays > 0, `BGM ${G.MUSIC_SRC} がある・流れ始める`);
  check(G.bgm.routed && audio.media === 1, "http(s) では BGM を Web Audio に通す (ダッキングとこもらせるため)");
  let threw = "";
  for (const name of Object.keys(G.SFX)) if (!G.SFX[name].loop){ try { G.sfx(name, 1, 1, 0.3); } catch (e){ threw = `${name}: ${e.message}`; break; } }
  check(!threw, threw ? `鳴らせない音: ${threw}` : "どの音も鳴らせる");
  // いま全部鳴らした音 (長いジングルなど) が声をふさいだまま掘ると、削る音が鳴らない (乱数しだいで ✘ になる)。鳴り終わるまで進める
  { const busy = () => Object.values(G.snd.pools).some(pl => pl.some(v => v.end > G.snd.ctx.currentTime)); for (let k = 0; k < 60 * 30 && busy(); k++) B.step(6); }
  // 掘る: 地中で全部の武器を付け、下に押し当てて 4 秒
  if (!G.started) B.fire("startBtn", "click", {});
  const p = G.player;
  // まだ掘っていない所 (真下の宇宙基地からの縦穴を避ける)。下が土の所を選ぶ (粘土などの硬い所だと 4 秒で壊れる数が地形しだいになる)。
  // ドリルの通り道 (3 列) に、洞窟の水 (穴へ流れ込むと水を削るばかりで壊れない)・埋もれた遺跡・大樹の根・虹晶 (硬い) が無い所。基地の東、無ければ西
  let soft = false;
  const HARD = [G.MAT_ID.water, G.MAT_ID.ruin, G.MAT_ID.wood, G.MAT_ID.iris];
  for (const side of [1, -1]) for (let x0 = 1056; x0 < 3600 && !soft; x0 += 48){
    const x = side * x0, at = (k, q) => G.ORIG[(G.w2g(p.y) + k) * G.D + G.w2g(p.x) + q];
    let y = -6000; while (G.locationAt(x, y).depth < 18 && y < 6000) y += 12; p.x = x; p.y = y;
    soft = true;
    for (let k = 2; k <= 6 && soft; k++) soft = at(k, 0) === G.MAT_ID.soil;
    for (let k = -3; k <= 7 && soft; k++) for (let q = -1; q <= 1 && soft; q++) soft = !HARD.includes(at(k, q));
  }
  check(soft, soft ? `掘る音を聞く所: 下が土 (x ${p.x})` : "掘る音を聞く所: 下が土の所が見つからない (地形を変えたら探す範囲を広げる)");
  for (let gy = G.w2g(p.y) - 3; gy <= G.w2g(p.y) + 1; gy++) for (let gx = G.w2g(p.x) - 1; gx <= G.w2g(p.x) + 1; gx++) G.destroyCell(gy * G.D + gx);   // 自機が入る小さな穴
  for (const k in G.EQUIPS){ if (G.EQUIPS[k].fossil || G.EQUIPS[k].delve || G.EQUIPS[k].neon) continue; G.state.owned[k] = true; G.equipItem(k); }   // (化石ボットと深い層の装備は別に見る)
  ["bot_cloud", "bot_flower", ""].forEach((k, q) => { G.state.equip[G.BOT_SLOTS[q]] = k; });   // ボットも、もとの 2 体 (3 体とも埋まっていると、付け直しで外れる)
  for (const k of ["drill_starter", "blade_leaf", "bomb_soil"]) G.equipItem(k);   // ドリルのモーターを聞くので、もとの武器に (足した武器の音は「どの音も鳴らせる」で)
  G.state.hp = 1e6;   // 計測中に耐久が尽きないように
  G.state.wlv.drill_starter = Math.max(G.weaponLv(G.EQUIPS.drill_starter), 12);   // Lv1 は遅くて、4 秒ではほとんど壊れない (Lv8 でも 4 秒で 3〜6 個と、壊す音の数が乱数しだいだった)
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
  // 大水晶を削っている音: 気持ちよく聞こえるが、長く続くのでブロックを掘る音よりは静かに (ユーザーの指示: 爽快に・うるさすぎない)
  const cry = lufs(mix(8, [
    { loop: true, buf: G.sfxBake("loop/motor", 0), gain: M.motorCrystal },
    { bufs: bufs("crystal/tap", 3), gain: S["crystal/tap"].gain * 0.8125, every: 0.13 },   // (4 回に 1 回が 1 倍・ほかは 0.75 倍)
    { bufs: bufs("crystal/chip", 3), gain: S["crystal/chip"].gain, every: 0.8 },   // いちばん速く割れるとき
    { bufs: bufs("pickup", 1), gain: S.pickup.gain * 0.4, every: 0.22 },
  ]));
  check(cry < digAvg - 4 && cry > digAvg - 10, `大水晶を削っている音 ${cry.toFixed(1)} LUFS (ブロックを掘る音 ${digAvg.toFixed(1)} より 4〜10 LU 静か: 聞こえるが、うるさくない)`);
  // 実際に削って、鳴る音を数える: 素材の水晶の削る音・擦れる音・刃の音は鳴らず、「キン」と一片が割れる音だけ
  {
    const px = p.x, py = p.y, ch0 = G.state.fragCharge, by = Object.assign({}, G.sndStats.byName), cnt = re => Object.entries(G.sndStats.byName).filter(([k]) => re.test(k)).reduce((a, [k, v]) => a + v - (by[k] || 0), 0);
    G.state.fragCharge = G.FRAG_CHARGE_MAX; if (!(G.state.crystalHp > 0)) G.state.crystalHp = G.CRYSTAL_HP;
    p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y + 60; p.angle = -Math.PI / 2; B.step(2);
    const t0 = G.crystal.total;
    for (const k in by) delete by[k]; Object.assign(by, G.sndStats.byName);
    key("w", true); B.step(120); key("w", false);
    const grind = !!G.gsnd.grind && G.gsnd.want;
    check(G.crystal.total > t0 + 5 && cnt(/^crystal\/tap$/) > 3 && cnt(/^crystal\/tap$/) <= 16 && cnt(/^crystal\/chip$/) >= 1 && cnt(/^crystal\/chip$/) <= 3 && cnt(/^crystal\/end$/) === 0 && cnt(/^(hit|blade\/slice)/) === 0 && cnt(/^pickup_rare$/) === 0 && !grind,
      `大水晶を 2 秒削る (当てた ${G.crystal.total - t0} 回): 鳴るのは「キン」${cnt(/^crystal\/tap$/)} 回と一片が割れる音 ${cnt(/^crystal\/chip$/)} 回だけ (素材の削る音・刃・擦れる音・めずらしい音は鳴らない)`);
    // どんなに速い武器でも、音と「割れる」の数は増えない (1 秒に 60 回 × 5 発を 3 秒)。共鳴を使い切ったら締めが 1 回
    {
      const e = G.EQUIPS.drill_starter, o = {}, hit = (n, t) => G.crystalHit(G.CRYSTAL_X, G.CRYSTAL_Y + 30, n, 1, t, o, e);
      G.state.fragCharge = G.FRAG_CHARGE_MAX;
      for (const k in by) delete by[k]; Object.assign(by, G.sndStats.byName);
      // ブラウザでは大水晶の音はタイトルの間に空いている時間で焼いておく (game/sound.js)。仮の DOM には空き時間が無いので、ここで焼き終えておく
      while (G.sndQueue.length) G.sndPump();
      const ch1 = G.crystal.chips, T = 5e6; let worst = 0;
      for (let f = 0; f < 180; f++){ const t = performance.now(); hit(5, T + f * 16.7); worst = Math.max(worst, performance.now() - t); }
      const tap = cnt(/^crystal\/tap$/), chip = G.crystal.chips - ch1, flow = G.crystal.flow;
      check(tap <= 24 && chip >= 3 && chip <= 4 && flow > 0.6 && flow <= 1 && G.crystalFxStat().n <= G.CSH_MAX && worst < 2,
        `どんなに速く削っても騒がしくならない (3 秒に 900 回: 「キン」${tap} 回・割れる ${chip} 回・勢い ${flow.toFixed(2)}・かけら ${G.crystalFxStat().n} 個まで・いちばん重い 1 回 ${worst.toFixed(2)}ms)`);
      const end0 = cnt(/^crystal\/end$/);
      G.state.fragCharge = 20 * G.FRAG_COST;
      for (let f = 0; f < 40; f++) hit(1, T + 3100 + f * 100);
      const ends = cnt(/^crystal\/end$/) - end0;
      G.state.fragCharge = 100; hit(1, T + 20000);
      check(ends === 1 && G.crystal.flow === 0 && G.crystal.run === 1, `共鳴を使い切ると締めの音が ${ends} 回だけ鳴り、間があくと勢いは途切れる`);
      // 描画の重さ: かけらが上限まで出ているとき
      G.state.fragCharge = G.FRAG_CHARGE_MAX;
      for (let f = 0; f < 40; f++) hit(5, 6e6 + f * 2);
      p.x = G.CRYSTAL_X; p.y = G.CRYSTAL_Y + 60; G.draw(6e6 + 90);
      const A = G.crystalFxStat(); for (const s of A.shard) s.ready = true; A.glint.ready = true;
      const c0 = B.calls.n, t = performance.now(); G.draw(6e6 + 100); const ms = performance.now() - t, n = B.calls.n - c0;
      check(A.n > 60 && n < BUDGET.drawCallsDetail && ms < 8 && !B.calls.bad.length, `大水晶のかけら ${A.n} 個のとき: 描画命令 ${n.toLocaleString()} 回・JS ${ms.toFixed(2)}ms`);
      G.draw(6e6 + 9000);
      check(G.crystalFxStat().n === 0, "かけらは消えると枠を返す");
      G.crystal.hitAt = -1e9; G.crystal.chipAt = -1e9; G.state.crystalHp = G.CRYSTAL_HP;
    }
    G.state.fragCharge = ch0; p.x = px; p.y = py; G.dropsClear(); B.step(2);
  }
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
   - 地層 (data/planet.js の LAYERS) を上から順に、惑星ぐるり一周 EST_CLEAR (96%) まで掘る (地圧があるので、そこまで掘らないと次へ進めない)。
     最後の地底は星核まで一直線に掘る (幅 2 ブロック)
   - 1 回の出撃 (自機の積載量ぶん。地層の 1% まで) ごとに、拾った素材で買えるもの (制作・強化・機体・基地) を、持っている量に比べて安い順に買う。
     フラグメント (持ち帰った素材 FRAG_COST 個で、掘り進んだ地層の FRAG_YIELDS 個) は、はじめの EST_SUB_SAVE 機のサブ機を貯めて先に買い、そのあとは覚醒に使う。
     強化・覚醒に掘り進みの条件は無い。覚醒は、フラグメント 1 つあたりで船団の掘る速さがいちばん上がるものから。足りなければ貯める
   - 船の掘る速さ = 付けている武器の合計 (1 つの地層の平均のブロック)。武器は、みんなの合計がいちばん速くなるように自機とサブ機で分け合う
       1 回に触れるブロックの数 (刃の大きさ・爆発の半径・飛び道具のはじけ) は目安の数を掛ける。移動があるので 1 秒に 3 個 (サブ機は 1.5 個) まで
   - 耐久と積載量の先に尽きた方で帰る。行き帰り 20 秒 + 深さ 1 ブロックに 0.2 秒 (サブ機は高速移動しないので 45 秒 + 0.3 秒) と、修復の時間
   寄り道・探索・迷う時間は入らないので、実際のプレイはこの 1.5〜2 倍ほどかかる */
const EST_CLEAR = 0.96;
const EST_SUB_SAVE = 2;   // 見積もりで、覚醒より先に貯めて買うサブ機の数 (1 機目 1,000・2 機目 7,000。その星で持てる数 subStarMax() まで)
/* 自機のレベルで武器の威力が上がる (data/equipment.js の lvDmg)。威力の関数はいまのレベル (state.lv) を読むので、見積もりの間は見積もりのレベルを入れておく */
function estimateCore(G, maxSubs){
  const lv0 = G.state.lv;
  G.state.lv = 1;
  try { return estimateRun(G, maxSubs); } finally { G.state.lv = lv0; }
}
function estimateRun(G, maxSubs){
  const STEAM_EST = 0.8;   // 蒸気ドリルの圧の平均 (満ちるまでの間・ブロックを砕いて離れる間・帰り道の分を引いて)
  const NM = G.MATS.length, E = G.EQUIPS, F = G.FACILITIES, FK = G.FRAG_KEY, NL = G.LAYERS.length, wk = Object.keys(E).filter(k => !E[k].fossil && !E[k].neon);   // (化石ボットは図鑑しだいなので見積もらない)
  const cnt = [...Array(NL)].map(() => new Float64Array(NM)), hps = [...Array(NL)].map(() => new Float64Array(NM)), tot = new Float64Array(NL), mulS = new Float64Array(NL), depS = new Float64Array(NL);
  for (let i = 0; i < G.NCELL; i++){
    const m = G.GEN[i]; if (!m) continue;
    const k = G.LAYER[i], r = Math.hypot(i % G.D - G.GC + 0.5, ((i / G.D) | 0) - G.GC + 0.5);
    cnt[k][m]++; hps[k][m] += G.cellMaxHp(i, m); tot[k]++; mulS[k] += G.energyMulR(r); depS[k] += Math.max(0, G.SEA - r);
  }
  const lv = {};
  for (const k of wk) lv[k] = E[k].cost ? 0 : 1;
  const S = { hull: 1, cargo: 1, coat: 1, dock: 1, boost: 1, lv: 1, xp: 0, xpAll: 0, frag: 0, fragAll: 0, subs: 0, opts: 0, t: 0, items: 0, dig: 0 }, inv = new Float64Array(NM), subAt = [], optAt = [], phase = [];
  const maxHp = () => G.HULL_BASE + G.HULL_PER_LV * (S.lv - 1) + G.HULL[S.hull - 1].hp;
  const capOf = () => Math.round(G.CARGO[S.cargo - 1].cap * G.lvCargoK(S.lv));   // (積載量も自機のレベルで上がる: data/ship.js の lvCargoK)
  // 地層 k の平均のブロックを壊すのに当てる回数 (地圧は 0 になったあと)
  //   mul = 装甲を引いたあとに掛ける倍率 (蒸気ドリルの圧: data/planet.js の hitMul)
  const hitsOf = (k, dmg, pierce, mul) => { let h = 0; for (let x = 1; x < NM; x++) if (cnt[k][x]) h += cnt[k][x] * Math.ceil(hps[k][x] / cnt[k][x] / ((pierce ? dmg : G.blockDmg(dmg, x)) * (mul || 1))); return h / tot[k]; };
  // 武器の、1 秒に壊すブロックの数 (覚醒 3・6・最大の段の追加効果の分 AWK_GAIN と、覚醒 1 回ごとに伸びる分 AWK_GROW_GAIN も掛ける: data/equipment.js の awkGain)
  const rateOf = (key, k) => { const l = lv[key], r = rateBase(key, k); return r && l ? r * G.awkGain(E[key], l) : r; };
  function rateBase(key, k){
    const e = E[key], l = lv[key];
    if (!l || !e.dmg) return 0;
    const d = G.weaponDmg(e, l), st = q => G.weaponStat(e, q, l), h = hitsOf(k, d);
    const nat = natHits(G, e, l);   // 地表の素材の武器 (氷・珊瑚・雪・腐葉土・果実)
    if (nat) return nat.reduce((r, [n, q]) => r + n / hitsOf(k, q), 0);
    switch (e.kind){
      case "drill":
        if (e.pile) return st("hz") * (1.5 / hitsOf(k, d, false, e.pile) + st("depth") * 0.5 / hitsOf(k, Math.max(1, Math.round(d * 0.6))));   // (パイルバンカー: 先端は × pile・奥へ突き抜けた分も)
        return st("hz") * 1.5 / (e.press ? hitsOf(k, d, false, 1 + (st("press") / 100 - 1) * STEAM_EST) : h);   // (蒸気ドリルは、圧が平均で STEAM_EST まで満ちているとして)
      case "magma": return st("hz") * G.weaponShots(e, l) * 0.8 / h + e.burnHz * 1.2 / hitsOf(k, Math.max(1, Math.round(d * e.burn / 100)));   // (溶岩砲: 弾と、焼けているブロック)
      case "flame": return st("hz") * e.muzzles.length * 2.5 * (st("reach") / e.reach) / h;   // (火炎放射器: 炎の扇の中の面をまとめて)
      case "saw": return st("hz") * 2 * 1.2 * (st("len") / e.len) / h;   // (チェーンソー: 両翼の帯)
      case "blade": return st("hz") * (1.2 + (st("radius") - e.radius) * 0.2) / h;
      case "bot":
        if (e.turret) return st("hz") * st("count") / h;   // (砲台ボット: 1 回に count 発)
        if (e.bell) return st("hz") * 2.5 * (st("ringR") / e.ringR) / h;   // (土鈴ボット: 響きの中の傷んだブロック)
        return st("hz") / h + st("bolts") / e.boltCd * 2 * (st("boltR") / e.boltR) ** 2 / hitsOf(k, d * e.boltMul);   // (大きな雷は 1 本でブロック 2 つほど。覚醒で大きくなる分も)
      case "bomb": {
        const area = Math.PI * st("radius") ** 2 / (G.BS * G.BS) * 0.5 + 1, n = area * st("count") * e.hz;
        let r = n / h + (e.poison ? n * e.poisonSec * e.poisonHz / hitsOf(k, G.poisonDmg(e, l), true) : 0);
        if (e.pulses) r += n * st("pulses") / h;   // (連続発破: 同じ所で続けて)
        if (e.auger) r += st("count") * e.hz * (Math.min(st("bore"), e.augerHz * e.augerSec / h) + area / h);   // (ドリル爆弾: 掘り進んで、行き着いた所ではじける)
        return r;
      }
      default: return st("hz") * G.weaponShots(e, l) * (e.shot.r > 4 ? 1.6 : 0.8) / h;   // 飛び道具 (はじける弾は、まわりも)
    }
  }
  // 武器 list を付けた船が、1 秒に持ち帰るブロックの数 (帰り・修復も入れて)
  function shipRate(list, k, hp, cap, top, boost){
    let r = 0;
    for (const w of list) r += rateOf(w, k);
    if (r <= 0) return 0;
    const sec = 1 / r + 1 / top, mul = 1 + (mulS[k] / tot[k] - 1) * (1 - G.COAT[S.coat - 1].pct / 100), dep = depS[k] / tot[k], en = sec * (G.ENERGY_WORK + G.ENERGY_TIME) * mul;
    // 行き帰り: ふつうの速さで 45 + 深さ × 0.3 秒・高速移動 ×10 で 20 + 深さ × 0.2 秒 (その間は = 一定の分 + 速さに反比例する分)。
    //   ブースター (data/ship.js の BOOST) の段の倍率で。高速移動の耐久は倍率に比例するので、同じ道のりなら倍率によらず同じ
    const bm = boost ? G.BOOST_MULS[S.boost - 1] : 1, slow = 45 + dep * 0.3, fast = 20 + dep * 0.2, bk = (slow - fast) / 0.9;
    const travel = slow - bk + bk / bm, tripEn = travel * G.ENERGY_TIME * (1 + mul) / 2 + (boost ? (90 + dep) / 28 * G.ENERGY_BOOST : 0);
    const trips = Math.max(en / Math.max(hp * 0.1, hp - tripEn), 1 / cap);
    return 1 / (sec + trips * travel + (en + trips * tripEn) / F.dock.val[S.dock - 1]);
  }
  // 船ごとの武器: 掘る速さの大きい武器から順に、みんなの合計がいちばん増える船 (その受け口が空いている船) へ
  //   自機はオプション (自機について飛び、自機の耐久と積み荷で掘る: game/option.js) の数だけ、同じ種類の受け口が多い (cap)
  function rates(k){
    const ships = [...Array(S.subs + 1)].map((_, n) => ({ list: [], used: {}, v: 0, cap: n ? 1 : 1 + S.opts })), hp = maxHp(), cap = capOf();
    const of = (list, n) => n ? shipRate(list, k, Math.floor(hp / 2), Math.floor(cap / 2), 1.5, false) : shipRate(list, k, hp, cap, 3, true);
    let raw = 0;
    for (const w of wk.filter(x => E[x].dmg && lv[x]).sort((x, y) => rateOf(y, k) - rateOf(x, k))){
      let best = null, bg = -1, bv = 0;
      ships.forEach((q, n) => { if ((q.used[E[w].slot] || 0) >= q.cap) return; const v = of(q.list.concat(w), n); if (v - q.v > bg){ bg = v - q.v; best = q; bv = v; } });
      if (!best) continue;
      best.used[E[w].slot] = (best.used[E[w].slot] || 0) + 1; best.list.push(w); best.v = bv;
    }
    for (const w of ships[0].list) raw += rateOf(w, k);
    return { raw, main: ships[0].v, sub: ships.slice(1).reduce((a, q) => a + q.v, 0) };
  }
  const isAwake = (e, l) => l < G.weaponMaxLv(e) && FK in e.up[l - 1];
  function buyAll(k){
    for (;;){
      // 素材で買えるもの (制作・覚醒でない段の強化・機体・基地): 持っている量に比べて安い順に
      let best = null;
      const see = (cost, fn) => {
        if (!cost) return;
        let w = 0;
        for (const c in cost){ const have = inv[G.MAT_ID[c]]; if (have < cost[c]) return; w = Math.max(w, cost[c] / have); }
        if (!best || w < best.w) best = { w, cost, fn };
      };
      for (const key of wk){ const e = E[key], l = lv[key]; if (!l) see(e.cost, () => { lv[key] = 1; }); else if (l < G.weaponMaxLv(e) && !isAwake(e, l)) see(e.up[l - 1], () => { lv[key]++; }); }
      if (S.hull < G.HULL.length) see(G.HULL[S.hull].cost, () => { S.hull++; });
      if (S.cargo < G.CARGO.length) see(G.CARGO[S.cargo].cost, () => { S.cargo++; });
      if (S.coat < G.COAT.length) see(G.COAT[S.coat].cost, () => { S.coat++; });
      if (S.boost < G.BOOST.length) see(G.BOOST[S.boost].cost, () => { S.boost++; });
      if (S.dock < F.dock.val.length) see(F.dock.up[S.dock - 1], () => { S.dock++; });
      if (best){ for (const c in best.cost) inv[G.MAT_ID[c]] -= best.cost[c]; best.fn(); continue; }
      // フラグメント: はじめの EST_SUB_SAVE 機のサブ機は貯めて先に買う。そのあとのサブ機は買えたら買う
      if (S.subs < maxSubs && (S.subs < EST_SUB_SAVE || S.frag >= G.SUB_COSTS[S.subs])){
        if (S.frag < G.SUB_COSTS[S.subs]) return;
        S.frag -= G.SUB_COSTS[S.subs]; S.subs++; subAt.push(S.t / 3600);
        continue;
      }
      // 覚醒: フラグメント 1 つあたりで船団の掘る速さがいちばん上がるもの
      //   (覚醒のあとの段も素材で強化できるとして、次の覚醒の手前まで上げて比べる)。足りなければ貯める。
      //   フラグメントは全部の武器を覚醒しきるほどは無いので、よく効く武器にしぼることになる (使っていない武器は覚醒しない)
      const fleet = () => { const r = rates(k); return r.main + r.sub; }, now = fleet();
      let aw = null;
      for (const key of wk){
        const e = E[key], l = lv[key];
        if (!l || !isAwake(e, l)) continue;
        const c = e.up[l - 1][FK];
        const to = Math.min(l + G.AWAKE_EVERY, G.weaponMaxLv(e));
        lv[key] = to; const g = (fleet() - now) / c; lv[key] = l;
        if (g > 0 && (!aw || g > aw.g)) aw = { key, c, g };
      }
      // オプション (data/option.js): 覚醒と同じく、フラグメント 1 つあたりで船団の掘る速さがいちばん上がるなら買う
      if (S.opts < G.OPT_MAX){
        const c = G.OPT_COSTS[S.opts];
        S.opts++; const g = (fleet() - now) / c; S.opts--;
        if (g > 0 && (!aw || g > aw.g)) aw = { key: "", c, g };
      }
      if (!aw || S.frag < aw.c) return;
      S.frag -= aw.c;
      if (aw.key) lv[aw.key]++; else { S.opts++; optAt.push(S.t / 3600); }
    }
  }
  // 1 歩 = 自機の積載量ぶん (1 回の出撃。地層の 1% より多くはしない)。出撃のたびに買う (少しずつ強くなるかを見るため)
  const trace = [];
  const mark = k => trace.push({ t: S.t / 3600, k, dig: S.dig, items: S.items, frag: S.frag, me: S.lv, xp: S.xpAll, hull: S.hull, cargo: S.cargo, coat: S.coat, dock: S.dock, subs: S.subs, opts: S.opts, lv: Object.assign({}, lv) });
  for (let k = 0; k < NL - 1; k++){
    const t0 = S.t, r0 = rates(k), goal = tot[k] * EST_CLEAR;
    for (let done = 0; done < goal - 1e-6;){
      const r = rates(k);
      if (!(r.main + r.sub > 0)) return { hours: Infinity, phase, trace };
      const n = Math.min(goal - done, tot[k] / 100, capOf()), f = n / tot[k];
      S.t += n / (r.main + r.sub);
      for (let x = 1; x < NM; x++){ const got = cnt[k][x] * f; inv[x] += got; const xp = got * G.MATS[x].xp; S.xp += xp; S.xpAll += xp; }   // (サブ機が持ち帰った分の経験値も自機に入る: deliverXp)
      S.items += n; done += n;
      while (S.xp >= G.xpNeed(S.lv)){ S.xp -= G.xpNeed(S.lv); S.lv++; }
      G.state.lv = S.lv;   // (威力は自機のレベルで上がる)
      S.dig = k + done / tot[k];
      const fy = n * G.FRAG_PER_MAT / G.FRAG_COST * G.FRAG_YIELDS[done / tot[k] >= G.DIG_NEXT - 1e-9 ? k + 1 : k];   // (持ち帰って削る数は、掘り進んだ地層しだい: data/planet.js の digLayer)
      S.frag += fy; S.fragAll += fy;
      buyAll(k);
      mark(k);
    }
    phase.push({ h: (S.t - t0) / 3600, first: 1 / r0.raw, last: 1 / rates(k).raw, lv: Object.assign({}, lv), hull: S.hull, cargo: S.cargo, dock: S.dock, me: S.lv, subs: S.subs, opts: S.opts, hp: maxHp() });
  }
  const k = NL - 1, line = rates(k), t = (G.SEA - G.LAYERS[k].d) * 2 / (line.main + 1e-9);
  S.t += t; S.dig = k;
  mark(k);
  phase.push({ h: t / 3600, first: 1 / line.raw, last: 1 / line.raw, lv: Object.assign({}, lv), hull: S.hull, cargo: S.cargo, dock: S.dock, me: S.lv, subs: S.subs, opts: S.opts, hp: maxHp() });
  return { hours: S.t / 3600, phase, items: S.items, subAt, optAt, frag: S.frag, fragAll: S.fragAll, trace };
}
head("10. バランス (星核までの道のり)");
{
  hardPlanet(G);
  // 10-1. 制作と強化に使う素材の合計が、星にある量に収まるか (星は増えないので、超えると先へ進めなくなる)
  const supply = {}, need = {};
  for (let i = 0; i < G.NCELL; i++) if (G.GEN[i]){ const k = G.MATS[G.GEN[i]].key; supply[k] = (supply[k] || 0) + 1; }   // (生まれたときの星。いまの ORIG は掘った所に水が流れ込んで変わっている)
  const add = c => { for (const m in c || {}) need[m] = (need[m] || 0) + c[m]; };
  for (const e of Object.values(G.EQUIPS)){ if (e.neon) continue; add(e.cost); (e.up || []).forEach(add); }
  G.HULL.forEach(h => add(h.cost));
  G.CARGO.forEach(c => add(c.cost));
  G.COAT.forEach(c => add(c.cost));
  G.BOOST.forEach(c => add(c.cost));
  for (let k = 0; k < G.OUT_NAMES.length; k++) G.OUT_COST.forEach(add);   // 増設基地 3 つ
  for (const f of Object.values(G.FACILITIES)) f.up.forEach(add);
  G.CANNON_COST.forEach(add);   // 星核砲 (星核)
  G.GOLEM_COST.forEach(add);    // 遺跡のゴーレム (古代石・蔦)
  for (let k = 0; k < G.GATE_NAMES.length; k++) add(G.GATE_COST);   // 遺跡のワープ門 2 つ (古代石・虹晶)
  for (const k of G.CX_KEYS) G.CX[k].cost.forEach(add);   // 四隅の星のショップの専用強化 30 個の Lv1〜5 (星屑・隕鉄 …: data/corner.js)
  delete need[G.FRAG_KEY];   // (覚醒・進化の段のフラグメントは素材ではない: 下の「フラグメント」の行)
  const shares = Object.keys(need).map(m => [m, need[m] / (supply[m] || 0)]).sort((a, b) => b[1] - a[1]);
  const name = m => G.MATS[G.MAT_ID[m]].name, over = shares.filter(([, r]) => !(r <= BUDGET.costShare));
  check(!over.length, over.length ? `使う素材が星にある量の ${BUDGET.costShare * 100}% を超える: ${over.map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}% (使う ${need[m].toLocaleString()} / 星 ${(supply[m] || 0).toLocaleString()})`).join("・")}`
    : `制作と強化に使う素材は、星にある量の ${BUDGET.costShare * 100}% 以内 (多いもの: ${shares.map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")})`);
  // 手に入る素材をフルに活用 (ユーザーの指示): 星にあるどの素材も、制作と強化で costMin より多く使う (使い道の無い素材・余りすぎる素材を作らない)
  //   飾りの素材 (deco) は数えない。飾りの素材は強化の費用に使わない (いまは無い: 古代石・蔦・虹晶 は遺跡のゴーレムとワープ門で使う = ユーザーの指示)
  const decoKeys = Object.keys(supply).filter(m => G.MATS[G.MAT_ID[m]].deco), decoUsed = decoKeys.filter(m => need[m]);
  check(!decoUsed.length, decoUsed.length ? `飾りの素材 (deco) を制作・強化に使っている: ${decoUsed.map(name).join("・")} (使うなら deco を外して 68〜75% に)`
    : decoKeys.length ? `飾りの素材 ${decoKeys.length} 種 (${decoKeys.map(m => `${name(m)} ${supply[m].toLocaleString()}`).join("・")}) は制作・強化に使わない`
    : "飾りの素材 (使い道の無い素材) は無い (古代石・蔦・虹晶 は遺跡のゴーレムとワープ門で使う)");
  const under = Object.keys(supply).filter(m => !G.MATS[G.MAT_ID[m]].deco && !((need[m] || 0) / supply[m] >= BUDGET.costMin));
  check(!under.length, under.length ? `使いきれない素材 (星にある量の ${BUDGET.costMin * 100}% より少ない): ${under.map(m => `${name(m)} ${((need[m] || 0) / supply[m] * 100).toFixed(0)}%`).join("・")}`
    : `星にある ${Object.keys(supply).length - decoKeys.length} 種の素材 (飾りの素材のほか) はどれも、制作と強化で ${BUDGET.costMin * 100}% 以上使う (フルに活用。いちばん少ないもの: ${shares.slice(-3).map(([m, r]) => `${name(m)} ${(r * 100).toFixed(0)}%`).join("・")})`);
  // 10-2. 星核までの時間の見積もり (地層を上から順に掘りつくす)
  const t0 = performance.now(), est = estimateCore(G, G.subStarMax()), solo = estimateCore(G, 0), ms = performance.now() - t0;
  est.phase.forEach((p, k) => {
    console.log(`    ${G.LAYERS[k].name} (HP × ${G.LAYERS[k].hp}): ${p.h.toFixed(1)}h・自機の武器で平均のブロック 1 つ ${p.first.toFixed(1)} → ${p.last.toFixed(1)} 秒・終わるころ 自機 Lv${p.me}・耐久 ${p.hp.toLocaleString()}・船体 ${p.hull}・積載量 ${p.cargo}・修復 ${p.dock}・サブ機 ${p.subs}・オプション ${p.opts}`);
    console.log(`        ${Object.keys(p.lv).map(w => `${G.EQUIPS[w].name} ${p.lv[w]}`).join(" / ")}`);
  });
  // 星全部のフラグメント: 地層ごとに、DIG_NEXT までは その地層の数・残りは次の地層の数 (掘り進んだ地層しだい: data/planet.js の digLayer)
  const Y = G.FRAG_YIELDS, NL = G.LAYERS.length, yAt = k => Y[Math.min(k, NL - 1)];
  const frags = Math.floor(est.fragAll), perAwk = G.AWAKE_FRAG.reduce((a, b) => a + b, 0);
  const all = Math.floor(G.LAYERS.reduce((a, L, k) => a + G.layers.total[k] * G.FRAG_PER_MAT / G.FRAG_COST * (G.DIG_NEXT * yAt(k) + (1 - G.DIG_NEXT) * yAt(k + 1)), 0));
  console.log(`    フラグメント (1 回に ${G.LAYERS.map((L, k) => `${L.name} ${Y[k]}`).join("・")}): 星核までに 約 ${frags.toLocaleString()}・星全部で ${all.toLocaleString()} (武器 1 つの覚醒しきり ${perAwk.toLocaleString()}・サブ機 ${G.subStarMax()} 機まで ${G.SUB_COSTS.slice(0, G.subStarMax()).reduce((a, b) => a + b, 0).toLocaleString()})。サブ機は ${est.subAt.map((h, k) => `${k + 1} 機目 ${h.toFixed(1)}h`).join(" / ")}・オプションは ${est.optAt.length ? est.optAt.map((h, k) => `${k + 1} 機目 ${h.toFixed(1)}h`).join(" / ") : "星核までに買わない"}`);
  // フラグメントもフルに活用 (ユーザーの指示): 使い道 (全部の武器の覚醒しきり・化石ボットの進化しきり・この星のサブ機とスキル・オプション) の合計が、星全部のフラグメントの fragUse に収まる
  {
    // (ネオンの星の装備の覚醒は、ネオンの星で掘って出るフラグメントで払うので、この星の分には入れない。neonEvo は表示だけ)
    const awkSum = e => { let a = 0; for (let n = 1; n <= G.weaponMaxAwake(e); n++) a += G.awakeFragAt(e, n); return a; };
    const evo = Object.values(G.EQUIPS).filter(e => e.awake && !e.neon).reduce((a, e) => a + awkSum(e), 0), neonEvo = Object.values(G.EQUIPS).filter(e => e.awake && e.neon).reduce((a, e) => a + awkSum(e), 0);
    const golemEvo = G.GOLEM_EVO_FRAG.reduce((a, b) => a + b, 0);   // 遺跡のゴーレムの進化 3 段 (ユーザーの指示)
    const nSub = G.subStarMax(), subs = G.SUB_COSTS.slice(0, nSub).reduce((a, b) => a + b, 0), skills = Object.values(G.SUB_SKILLS).reduce((a, k) => a + k.cost * nSub, 0);
    const optC = G.OPT_COSTS.reduce((a, b) => a + b, 0);   // オプション 2 機 (ユーザーの指示: 自機にだけ付く随伴機)
    const swLv = G.SWORD_KEYS.reduce((a, k) => a + G.swordLvCostAll(k), 0);   // 秘宝 40 個の Lv100 まで (ユーザーの指示: フラグメントで強化)
    const cxF = G.CX_KEYS.reduce((a, k) => a + G.CX[k].cost.reduce((b, c) => b + (c[G.FRAG_KEY] || 0), 0), 0);   // 四隅の星の専用強化 30 個の Lv5 まで (ユーザーの指示)
    const use = (evo + golemEvo + subs + skills + optC + swLv + cxF) / all;
    check(use >= BUDGET.fragUse[0] && use <= BUDGET.fragUse[1] && Object.values(G.EQUIPS).every(e => e.awake && G.awakeTiers(e).length === 3 && G.weaponMaxAwake(e) >= G.awakeTiers(e)[2]),
      `フラグメントもフルに活用: 覚醒・進化 ${evo.toLocaleString()} + ゴーレム ${golemEvo.toLocaleString()} + サブ機 ${subs.toLocaleString()} + スキル ${skills.toLocaleString()} + オプション ${optC.toLocaleString()} + 秘宝の強化 ${swLv.toLocaleString()} + 専用強化 ${cxF.toLocaleString()} = 星全部のフラグメント ${all.toLocaleString()} の ${(use * 100).toFixed(0)}% (目安 ${BUDGET.fragUse.map(v => v * 100).join("〜")}%。星核までに ${(frags / all * 100).toFixed(0)}%。ネオンの星の装備の覚醒 ${neonEvo.toLocaleString()} はネオンの星の分)・${Object.keys(G.EQUIPS).length} の装備と遺跡のゴーレムはどれも 3 段階に進化する`);
  }
  const [slo, shi] = BUDGET.subShare, sh = est.subAt.length ? est.subAt[0] / est.hours : Infinity;
  check(sh >= slo && sh <= shi && all >= G.SUB_COSTS.reduce((a, b) => a + b, 0), `1 機目のサブ機 (${G.SUB_COSTS[0].toLocaleString()}) は 約 ${est.subAt[0]?.toFixed(1)} 時間で買える (星核までの ${(sh * 100).toFixed(0)}%。目安 ${slo * 100}〜${shi * 100}%)・4 機とも星のブロックで買える`);
  check(solo.hours > est.hours * BUDGET.subGain, `サブ機が前提の硬さ: サブ機なしだと 約 ${solo.hours.toFixed(1)} 時間 (${(solo.hours / est.hours * 100 - 100).toFixed(0)}% 長い。目安 ${Math.round(BUDGET.subGain * 100 - 100)}% 以上)`);
  const [lo, hi] = BUDGET.coreHours;
  check(est.hours >= lo && est.hours <= hi, `星核にたどり着くまで 約 ${est.hours.toFixed(1)} 時間 (むだなく動いたとき。目安 ${lo}〜${hi} 時間。実際のプレイはこの 1.5〜2 倍・計算 ${ms.toFixed(0)}ms)`);
  // 1 つの武器に注げば、星核までのフラグメントで覚醒しきれる (強化・覚醒に掘り進みの条件は無い: ユーザーの指示で地表の制限を廃止)
  {
    const nSave = Math.min(EST_SUB_SAVE, G.subStarMax()), spare = frags - G.SUB_COSTS.slice(0, nSave).reduce((a, b) => a + b, 0);
    console.log(`    星核までの覚醒 ${Object.keys(est.trace[est.trace.length - 1].lv).reduce((a, k) => a + G.weaponAwake(G.EQUIPS[k], est.trace[est.trace.length - 1].lv[k] || 1), 0)} 回`);
    check(perAwk <= spare, `1 つの武器の覚醒しきり ${perAwk.toLocaleString()} は星核までのフラグメント (サブ機 ${nSave} 機のあと ${spare.toLocaleString()}) で払える`);
  }
  // 10-3. 少しずつ強くなるか (見積もりの出撃ごとの記録 est.trace で見る)
  {
    const tr = est.trace, keys = Object.keys(G.EQUIPS).filter(k => G.EQUIPS[k].dmg && !G.EQUIPS[k].fossil && !G.EQUIPS[k].neon), nm = k => G.EQUIPS[k].name;
    let most = [0, "", 0], me = [0, 0], behind = [0, "", 0];
    for (let i = 0, j = 0; i < tr.length; i++){
      while (tr[i].t - tr[j].t > 1) j++;   // tr[j] 〜 tr[i] = 1 時間
      for (const k of keys){ const d = tr[i].lv[k] - tr[j].lv[k]; if (d > most[0]) most = [d, k, tr[j].t]; }
      if (tr[i].me - tr[j].me > me[0]) me = [tr[i].me - tr[j].me, tr[j].t];
      // (ドリルが覚醒を待っている間は数えない: フラグメントをどの武器に使うかはプレイヤーが選ぶ。ここで見るのは素材の強化の遅れ)
      const dr = tr[i].lv.drill_starter, cap = Math.ceil((dr + 1) / G.AWAKE_EVERY) * G.AWAKE_EVERY - 1;
      if (tr[i].k === 0) for (const k of keys){ const d = Math.min(tr[i].lv[k], cap) - dr; if (d > behind[0]) behind = [d, k, tr[i].t]; }
    }
    const at = h => tr.find(r => r.t >= h) || tr[tr.length - 1], end0 = tr.filter(r => r.k === 0).pop(), last = tr[tr.length - 1];
    console.log(`    経過: ${[1, 2, 3, 5].map(h => { const r = at(h); return `${h}h ドリル ${r.lv.drill_starter}・${nm("bot_cloud")} ${r.lv.bot_cloud}・自機 Lv${r.me}`; }).join(" / ")}`);
    console.log(`    1 時間に上がる武器の段は いちばん多くて ${most[0]} 段 (${nm(most[1])}・${most[2].toFixed(1)}h から。強化に掘り進みの条件が無いので点検はしない: ユーザーの指示)`);
    check(behind[0] <= BUDGET.drillBehind, `地表を掘る間、ドリルは素材の強化でほかの武器より ${BUDGET.drillBehind} 段以上は遅れない (いちばん遅れて ${behind[0]} 段: ${behind[1] ? nm(behind[1]) : "-"}・${behind[2].toFixed(1)}h)`);
    check(me[0] <= BUDGET.mePerHour && end0.me <= last.me * BUDGET.meSurface,
      `自機のレベルは少しずつ上がる: 1 時間に いちばん多くて ${me[0]} (${me[1].toFixed(1)}h から。目安 ${BUDGET.mePerHour} まで)・地表を掘りつくすころ Lv${end0.me} → 星核のころ Lv${last.me} (地表の間は ${BUDGET.meSurface * 100}% まで)`);
  }
}

const late = consoleLog.filter(([l]) => l !== "log").slice(bootWarns.length);
check(!late.length, late.length ? `遊んでいる間の警告: ${[...new Set(late.map(w => w[1]))].slice(0, 5).join(" | ")}` : "遊んでいる間の警告・エラーなし");

console.log(`\n${fails ? "\x1b[31m✘ " + fails + " 件の問題" : "\x1b[32m✔ すべて OK"}\x1b[0m${warns ? `  (注意 ${warns} 件)` : ""}`);
process.exit(fails ? 1 : 0);
