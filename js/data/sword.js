"use strict";
/* =========================================================
   data/sword.js - 剣と激レア鉱石の表 (ユーザーの指示: はじまりの星には激レア鉱石が合計 30 種類眠っていて、
   その鉱石ブロックを砕くと 剣 が手に入る。剣は自機・サブ機・オプションに付けられ、さまざまな効果を持つ)

   - 剣は「属性 6 つ × 型 5 つ」= 30 本 (SWORDS。キー = <属性>_<型>)。激レア鉱石も 1 本に 1 種 (名前は SW_ELEMS.ore + SW_MOTIONS.ore)
       型   = 振り方 (薙ぎ払い・突き・回転斬り・飛ぶ斬撃・連撃) / 属性 = 当てたときの追加の効果 (深く斬る・焼く・凍らせる・雷・装甲を断つ・地を揺らす)
       どの剣も 型と属性の組み合わせが 1 つだけ = 効果は 30 本とも全部ちがう
   - 剣は 機体ごとに 1 本 (新しい枠「剣」。装備の受け口とは別)。自機・サブ機 4 機・オプション 2 機に付けられる (state.swordOn = 機体 → 剣のキー)。
     同じ剣を何本も持っていれば、持っている数だけの機体に付けられる
   - **手に入れるほど強くなる** (宝石と同じ考え方): 同じ剣を持っている数がそのまま ★ (★1〜SWORD_STAR_MAX)。★ で威力の % が上がる (SW_STAR_K)
   - 威力 = 付けている船のいちばん強い武器の威力 (game/gem.js の gemRef。無ければ段ごとの下限 SW_TIER_BASE × 自機のレベル) × pct %。整数 1 以上
   - 激レア鉱石 (RARE): はじまりの星の生まれたときのブロックに、1 種あたり ORE_PER 個ずつ埋まっている (合計 90 個)。
     段 (属性で決まる) ごとに深さがちがう: 段 1 = 浅い層 / 段 2 = 深い層 / 段 3 = 地底。深い鉱石ほど強い剣
     場所は星の種から決まる (乱数の種つき) のでセーブしない (壊したかは惑星のセーブ = DEAD でわかる)。
     「削った惑星を全部戻す」と鉱石も戻る = もう一度掘ると同じ剣がもう 1 本 (★ が上がる)
     ブロックの素材はもとのまま (HP・装甲・地圧もそのまま)。絵だけ鉱石を重ね (render/sword.js)、砕くと剣が飛び散る (game/sword.js)
   - 働きは game/sword.js、絵は js/svg/sword.js、描画は js/render/sword.js、装備画面の枠は js/ui/sword.js
   ========================================================= */

/* 属性: name = 剣の名前の頭 / ore = 鉱石の名前の頭 / tier = 段 (鉱石の深さと強さ) / pop = 与ダメージの数字の色 (EQUIP_KINDS) / desc = 解説の後ろ
     鋭 (silver): 威力 × SW_SHARP / 炎 (flame): 当てた所が燃え続ける / 氷 (frost): 当てたブロックを凍らせる (どの武器も 1.5 倍: game/frost.js) /
     雷 (volt): 当てた所から雷がまわりのブロックへ跳ぶ / 蝕 (rot): 装甲を無視する (地圧は無視できない) / 震 (amber): 少しあとに地面が揺れて爆ぜる */
const SW_ELEMS = {
  silver: { name: "白銀", ore: "銀", tier: 1, pop: "saw",    desc: "で深く斬る" },
  flame:  { name: "紅蓮", ore: "炎", tier: 1, pop: "flame",  desc: "で焼き焦がす" },
  frost:  { name: "蒼氷", ore: "氷", tier: 2, pop: "ice",    desc: "で凍らせる" },
  volt:   { name: "紫電", ore: "雷", tier: 2, pop: "prism",  desc: "で雷が跳ぶ" },
  rot:    { name: "翠蝕", ore: "翠", tier: 3, pop: "poison", desc: "で装甲を断つ" },
  amber:  { name: "琥珀", ore: "琥", tier: 3, pop: "turret", desc: "で地を揺らす" },
};
/* 型: name = 剣の名前の後ろ / ore = 鉱石の名前の後ろ / desc = 解説の頭 / hz = 1 秒に振る回数 / reach = 届く長さ (ブロック) / pct = 威力の % (段 1 のとき)
     薙ぎ払い (slash): 前の扇 (arc = 半分の開き rad) / 突き (thrust): 前へまっすぐ / 回転斬り (spin): まわり全部 /
     飛ぶ斬撃 (wave): 三日月の刃が飛び、pierce 回まで突き抜ける / 連撃 (combo): 前を速く何度も */
const SW_MOTIONS = {
  slash:  { name: "大太刀", ore: "鋼玉", desc: "薙ぎ払い", hz: 1.2, reach: 2.4, pct: 100, arc: 1.05 },
  thrust: { name: "細剣",   ore: "針晶", desc: "突き",     hz: 1.7, reach: 3.4, pct: 80 },
  spin:   { name: "双刃",   ore: "輪石", desc: "回転斬り", hz: 0.8, reach: 2.0, pct: 90 },
  wave:   { name: "飛燕剣", ore: "翼晶", desc: "飛ぶ斬撃", hz: 0.9, reach: 7,   pct: 85, speed: 340, pierce: 4 },
  combo:  { name: "小太刀", ore: "牙石", desc: "連撃",     hz: 4,   reach: 1.6, pct: 35 },
};
const SW_TIER_K = [0, 0.6, 0.8, 1];          // 段ごとの威力の倍率 (pct に掛ける)
const SW_TIER_BASE = [0, 12, 40, 90];        // 船に武器が無いときの威力の下限 (自機のレベルの分も上がる)
const SW_TIER_LAYER = [0, 1, 2, 3];          // 段ごとの鉱石の地層 (LAYERS の番号)
const SW_TIER_DEPTH = [0, [9, 24], [28, 56], [62, 100]];   // 段ごとの鉱石の深さ (地表からのブロック数)
const SW_SHARP = 1.3;                        // 白銀 (鋭): 威力の倍率
const SW_STAR_MAX = 5;
const SW_STAR_K = [1, 1.15, 1.3, 1.42, 1.52];   // ★1〜★5 の威力の倍率
// 属性の効果の数字 (炎: 燃える秒・1 秒に焼く回数・威力 % / 雷: 跳ぶ数・届く長さ (ブロック)・威力 % / 氷: 凍る秒 / 震: 遅れ (ms)・半径 (ブロック)・威力 %)
const SW_BURN = { sec: 2.4, hz: 2, pct: 30, r: 0.6 };
const SW_VOLT = { n: 3, hop: 2.4, pct: 50 };
const SW_FREEZE = 3;
const SW_QUAKE = { ms: 350, r: 1.2, pct: 60 };

/* 剣の表 (属性の順 × 型の順。i = 番号 = 鉱石の番号 RARE − 1) */
const SWORDS = {};
for (const el of SW_EL_KEYS) for (const mo of SW_MO_KEYS){
  const E = SW_ELEMS[el], M = SW_MOTIONS[mo], key = el + "_" + mo;
  SWORDS[key] = {
    key, el, mo, tier: E.tier,
    name: E.name + "の" + M.name, ore: E.ore + M.ore,
    desc: M.desc + E.desc,                       // 小さな解説 (12 字まで・数字は書かない・どれも別の文)
    hz: M.hz, reach: M.reach * BS, arc: M.arc || 0, speed: M.speed || 0, pierce: M.pierce || 0,
    pct: Math.round(M.pct * SW_TIER_K[E.tier] * (el === "silver" ? SW_SHARP : 1)),
    popO: { kind: E.pop, pierce: el === "rot" },  // 与ダメージの数字の色 (と、蝕は装甲を無視する: game/drill.js の cutCircle)
  };
}
const SWORD_KEYS = Object.keys(SWORDS);
SWORD_KEYS.forEach((k, i) => { SWORDS[k].i = i; });
const SWORD_N = SWORD_KEYS.length;

/* 画面に出す数字 (ユーザーの方針: 名前と、いちばん大事な数字だけ) */
const swordPct = s => Math.round(s.pct * SW_STAR_K[swordStar(s.key) - 1]);
const swordInfo = s => `威力 ${swordPct(s)}%・${s.hz}/秒`;
const SW_TIER_NAME = ["", "浅い層", "深い層", "地底"];

/* ---------- 持っている数と付けている機体 (セーブ: state.swords / state.swordOn) ---------- */
// 機体の名前 (装備画面の eqmWho と同じ: "main" = 自機 / "0"〜"3" = サブ機 / "o0"〜"o1" = オプション)。並びは SHIPS の番号と同じ
const SWORD_WHO = ["main"].concat(SUB_COSTS.map((_, k) => String(k)), OPT_COSTS.map((_, q) => "o" + q));
const swordHave = k => Math.max(0, Math.floor(state.swords[k]) || 0);
const swordStar = k => clamp(swordHave(k), 1, SW_STAR_MAX);
const swordStarText = k => "★".repeat(swordStar(k));
const swordOwnedKeys = () => SWORD_KEYS.filter(k => swordHave(k) > 0);
const swordOf = who => { const k = state.swordOn[who]; return k && SWORDS[k] ? k : ""; };
// いま付けている数 / 付けられる (余っている) 数
function swordUsed(k){ let n = 0; for (const w of SWORD_WHO) if (state.swordOn[w] === k) n++; return n; }
const swordFree = k => swordHave(k) - swordUsed(k);
// k を付けている機体 (except 以外。無ければ "")
const swordWhere = (k, except) => SWORD_WHO.find(w => w !== except && state.swordOn[w] === k) || "";
/* 機体 who に剣 k を付ける (宇宙基地の外でもできる = 付け替えと同じ)。余りが無ければ、ほかの機体から外して移す。できたら true */
function swordPut(k, who){
  if (!SWORDS[k] || !SWORD_WHO.includes(who) || swordHave(k) <= 0 || state.swordOn[who] === k) return false;
  if (swordFree(k) <= 0){ const o = swordWhere(k, who); if (!o) return false; state.swordOn[o] = ""; }
  state.swordOn[who] = k;
  swordApply();
  return true;
}
function swordTake(who){
  if (!swordOf(who)) return false;
  state.swordOn[who] = "";
  swordApply();
  return true;
}

/* 作り置き: 船の番号 → 付けている剣の番号 (−1 = 無し)。付け替え・読み込みのときだけ作り直す (毎フレームは読むだけ) */
const SWORD_ON = new Int8Array(SHIP_ID_MAX).fill(-1);
let swordAnyOn = false;
function swordApply(){
  SWORD_ON.fill(-1);
  swordAnyOn = false;
  SWORD_WHO.forEach((w, id) => { const k = swordOf(w); if (k){ SWORD_ON[id] = SWORDS[k].i; swordAnyOn = true; } });
}
/* 読み込んだセーブを整える: 持っていない剣・持っている数より多く付けている剣を外す */
function swordLoad(){
  if (!isPlainObj(state.swords)) state.swords = {};
  if (!isPlainObj(state.swordOn)) state.swordOn = {};
  for (const k in state.swords){ const n = Math.floor(state.swords[k]); if (!SWORDS[k] || !(n > 0)) delete state.swords[k]; else state.swords[k] = n; }
  for (const w in state.swordOn) if (!SWORD_WHO.includes(w)) delete state.swordOn[w];
  const seen = {};
  for (const w of SWORD_WHO){   // 自機 → サブ機 → オプション の順に残す
    if (!(w in state.swordOn)) continue;
    const k = state.swordOn[w];
    if (!k || !SWORDS[k] || (seen[k] || 0) >= swordHave(k)){ delete state.swordOn[w]; continue; }
    seen[k] = (seen[k] || 0) + 1;
  }
  swordApply();
}

/* ---------- 激レア鉱石 (はじまりの星の生まれたときのブロックに埋める) ----------
   RARE[セル] = 剣の番号 + 1 (0 = 鉱石ではない)。ORE_CELLS = 置いたセルの一覧 (描画と点検が速くなめる) */
const ORE_PER = 3;           // 1 種あたりの数 (30 種 × 3 = 90 個)
const ORE_GAP = 4;           // 鉱石どうしは、このマスより近くに置かない
const RARE = new Uint8Array(NCELL);
let ORE_CELLS = new Int32Array(0);
(function placeOres(){
  if (STAGE !== 0) return;   // はじまりの星だけ (ユーザーの指示)
  let seed = (PLANET_SEED * 2654435761 + 0x5eed) >>> 0;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cells = [];
  const near = (gx, gy) => cells.some(j => Math.abs(j % D - gx) < ORE_GAP && Math.abs(((j / D) | 0) - gy) < ORE_GAP);
  const ok = (i, tier) => GEN[i] && GEN[i] !== LIQ && BACK[i] && LAYER[i] === SW_TIER_LAYER[tier];
  for (let tier = 1; tier <= 3; tier++){
    const kinds = SWORD_KEYS.filter(k => SWORDS[k].tier === tier);
    // 種類の並びを混ぜて、同じ種類が星のぐるり (1/3 周ずつ) に散らばるように置く
    for (let q = kinds.length - 1; q > 0; q--){ const r = Math.floor(rnd() * (q + 1)); const t = kinds[q]; kinds[q] = kinds[r]; kinds[r] = t; }
    const n = kinds.length * ORE_PER, [d0, d1] = SW_TIER_DEPTH[tier], a0 = rnd() * Math.PI * 2;
    for (let j = 0; j < n; j++){
      const k = kinds[j % kinds.length];
      let put = -1;
      for (let t = 0; t < 60 && put < 0; t++){
        const a = a0 + (j + 0.5 + (rnd() - 0.5) * (t ? 1.6 : 0.7)) / n * Math.PI * 2, d = d0 + rnd() * (d1 - d0);
        const r = ANG_H[angIdx(a)] - d, gx = Math.floor(GC + Math.cos(a) * r), gy = Math.floor(GC + Math.sin(a) * r);
        if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) continue;
        const i = gy * D + gx;
        if (ok(i, tier) && !near(gx, gy)) put = i;
      }
      if (put < 0) continue;
      RARE[put] = SWORDS[k].i + 1;
      cells.push(put);
    }
  }
  ORE_CELLS = Int32Array.from(cells);
})();
// セル i がいま激レア鉱石か (生まれたときのブロックが残っている: 水が流れ込んだ・ゴーレムが運んだブロックは鉱石ではない)。剣の番号 (無ければ −1)
const oreAt = i => RARE[i] && DEAD[i] === 0 && ORIG[i] === GEN[i] ? RARE[i] - 1 : -1;
