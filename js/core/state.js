"use strict";
/* =========================================================
   core/state.js - セーブ対象の状態と、保存 / 読み込み

   保存先は localStorage。惑星の破壊状況は data/planet.js が別のキーに持つ。
   開発中はセーブの形が変わったら SAVE_VERSION を上げ、古いセーブは読まずに新しく始める。
   ========================================================= */

const SAVE_KEY = "bish-save";
const SAVE_VERSION = 3;

function defaultState(){
  return {
    v: SAVE_VERSION,
    // --- 自機 (位置は player.js が「宇宙基地」に決める。NaN = まだ無い) ---
    px: NaN, py: NaN, angle: Math.PI / 2,
    lv: 1, xp: 0,
    hp: NaN,               // 耐久 (エネルギー)。NaN = 満タンで始める (上限は data/ship.js の shipMaxHp)
    hullLv: 1,             // 船体の強化の段 (data/ship.js の HULL)
    cargoLv: 1,            // 積載量の強化の段 (data/ship.js の CARGO)
    coatLv: 1,             // 耐圧コートの段 (data/ship.js の COAT)
    boostLv: 1,            // ブースター (高速移動の速さ) の段 (data/ship.js の BOOST。石炭で強化)
    out: [],               // 増設基地 (西・東・南): 段・格納庫・輸送便 (data/outpost.js が形を整える)
    fos: {},               // 化石の図鑑: 種類 → 見つけた部位のビット (data/fossil.js)
    fosDig: {},            // 化石の図鑑: 種類 → その地方で掘った化石の数
    fosWoke: false,        // 太古の目覚め (化石の種類が全部そろった) が起きたか
    fac: { dock: 1 },      // 宇宙基地の施設の段 (data/station.js の FACILITIES)
    stage: 0,              // いまの星 (data/planet.js の STARS の番号。0 = はじまりの星。星核砲で大水晶を砕くと次の星へ: game/cannon.js)
    cannon: 0,             // 星核砲の組み上がった段 (0 = まだ。data/station.js の CANNON_COST の数で完成。次の星へ旅立つと 0 に戻る)
    golem: {},             // 遺跡のゴーレム: { lv (0 = まだ作っていない), x, y, bag (抱えている素材), blk (運んでいるブロックの素材のキー), bhp } (data/ruins.js が形を整える)
    gate: [],              // 遺跡のワープ門 (西・東): 0 = まだ建てていない / 1 = 建てた (data/ruins.js)
    crystalHp: NaN,        // 司令塔の大水晶の残りの HP (整数。NaN = 無傷。0 = 壊した。game/crystal.js)
    // 宝石 (ジェム。素材を壊すと超低確率で手に入り、装備と船体に挿す: data/gem.js)
    gems: {},              // 持っている宝石: 素材のキー → 個数
    socket: {},            // 挿してある宝石: 装備のキー (か "hull") → ソケットの並び ["", "", ""]
    gemDig: {},            // 素材のキー → その素材を掘った数 (every 個ごとに 1 つ出る)
    // 秘宝 (内部の名前は前の形の「剣」のまま。はじまりの星の激レア鉱石とレアな雲を砕くと手に入り、機体ごとに 3 つまで付ける: data/sword.js)
    swords: {},            // 持っている秘宝: キー → 個数 (★ = 個数)
    swordOn: {},           // 付けている秘宝: 機体 ("main" / "0"〜"3" / "o0"〜"o1") → 枠ごとのキー ["", "", ""] (前の形はキーの文字。swordLoad が直す)
    swordLv: {},           // 秘宝の段: キー → 1〜100 (フラグメントで強化。無ければ 1)
    gemStar: {},           // (前の「磨く」の名残: 読み込んだら data/gem.js の gemLoad が使った宝石を戻して空にする。★ はいまは持っている数)
    // 四隅の星 (data/corner.js): 建ったショップ (星の番号 → 1) と、買った専用強化の段 (装備のキー → 1〜5)
    cxShop: [],
    cx: {},
    frag: 0,               // フラグメント (大水晶を削ると手に入る通貨。整数。data/station.js)
    fragCharge: 0,         // 大水晶の共鳴 (積み荷を持ち帰ると溜まり、フラグメントが出るたびに減る。整数)
    // 持っているサブ機 (フラグメントで買う。最大 4 機。自分で掘って帰ってくる: game/sub.js)。
    //   1 機 = { x, y, angle, hp, equip, cargo, sk (搭載したスキル), prio (優先採掘の素材 3 つ) }。位置が NaN なら発着台から
    subs: [],
    // 持っているオプション (フラグメントで買う。最大 2 機。自機の両脇について飛ぶ: game/option.js)。1 機 = { equip } (位置は自機から決まるので持たない)
    opts: [],
    // --- 積み荷: 掘った素材はまずここに入り、宇宙基地に入港すると倉庫 (mats) へ移る (game/cargo.js) ---
    cargo: {},             // キー → 個数 (合計は積載量まで)
    cargoXp: 0,            // 積み荷の経験値 (入港したときの集計で入る)
    skip: {},              // 拾わない素材: キー → true (積み荷の画面で切り替える。ui/cargo-modal.js)
    // 耐久切れで落とした積み荷の残骸 (NaN = 無い)。触れると拾える
    wreckX: NaN, wreckY: NaN, wreckXp: 0, wreckMats: {},
    // 壊したブロックから飛び散って、まだ拾っていない素材 (game/drops.js が詰めたバイナリの base64。保存のときに書く)
    drops: "",
    // --- 装備: スロット → 装備のキー (data/equipment.js。空きは "") / 持っている装備 / 強化の段 ---
    equip: { nose: "drill_starter", wing: "", bomb: "", bot: "", bot2: "", bot3: "" },   // ボットの受け口は 3 つ
    owned: { drill_starter: true },
    wlv: { drill_starter: 1 },
    // --- 素材 (倉庫): キー → 個数 (一度でも手に入れたものは found に残る) ---
    mats: {},
    found: {},
    // --- 記録 ---
    playTime: 0,     // 秒
    dist: 0,         // 移動したワールド距離
    maxDepth: 0,     // 最も深く潜った深さ (ブロック)
    // --- 画面 / 設定 ---
    tab: "",               // 右パネルの強化で選んでいるもの (ui/panel.js の PANEL_ITEMS のキー: 装備のキー / hull / cargo / subs / 施設のキー)
    zoom: 1.1,
    fxLow: false,
    powerSave: false,      // 省電力モード (30fps)。スマホでも最初は OFF で 60fps (ユーザーの指示)
    ps60: true,            // 60fps を既定にした移行が済んだ印 (前のセーブは読み込むときに省電力を一度 OFF にする)
    dev: false,            // 開発者表示 (重さの計測。ui/devhud.js)
    musicVol: 0.7,         // 音楽の音量 (0〜1。sound/mixer.js の volCurve で倍率にする)
    sfxVol: 0.8,           // 効果音の音量
    mute: false,           // M キーで全部消す
    mannerMute: true,      // スマホのマナーモード (消音スイッチ) で全部消す (sound/mixer.js の sndSession。最初から ON)
    newsSeen: "",          // 読んだいちばん新しいアップデート情報 (data/news.js の v。違えばボタンに点)
  };
}

const isPlainObj = v => !!v && typeof v === "object" && !Array.isArray(v);
// 読み込んだ値のうち、型が既定値と合うものだけ採用する (壊れたセーブで起動不能にしない)
function loadState(){
  const s = defaultState();
  let raw = null;
  // 名前を変えた装備は、前のセーブの名前を読みかえる (泥爆弾 bomb_mud → 土爆弾 bomb_soil)
  try { raw = JSON.parse((localStorage.getItem(SAVE_KEY) || "null").replace(/"bomb_mud"/g, '"bomb_soil"')); } catch (e) { raw = null; }
  if (!isPlainObj(raw) || raw.v !== SAVE_VERSION) return s;
  saveLoaded = true;
  for (const k of Object.keys(s)){
    const v = raw[k], d = s[k];
    if (isPlainObj(d)){ if (isPlainObj(v)) s[k] = Object.assign(d, v); }
    else if (typeof d === "number"){ if (typeof v === "number" && (isFinite(v) || isNaN(d))) s[k] = v; }
    else if (typeof v === typeof d) s[k] = v;
  }
  // スマホでも 60fps を既定に (ユーザーの指示): 前はスマホで最初から省電力 (30fps) だったので、
  // その既定のまま保存されているセーブも一度 OFF にする。あとで自分で ON にした分は ps60 があるのでそのまま
  if (raw.ps60 !== true){ s.powerSave = false; s.ps60 = true; }
  // 前の形 (サブ機が 1 機だけの state.sub) のセーブ: 1 機目にする
  if (!Array.isArray(raw.subs) && isPlainObj(raw.sub) && raw.sub.own === true) s.subs = [raw.sub];
  return s;
}

let saveLoaded = false;   // セーブを読み込めたか (読めなかったら新しいゲーム: 古い惑星の破壊も読まない)
const state = loadState();

let saveBlocked = false;   // セーブ削除中は、ページを離れる時の自動保存で書き戻さない
function saveState(){
  if (saveBlocked) return;
  if (typeof dropsSave === "function") dropsSave();
  if (typeof golemSave === "function") golemSave();   // (遺跡のゴーレムが落としている途中のブロック → 読み込むとゴーレムの積み荷)
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 容量不足・プライベートモード: 保存しないで続ける */ }
  if (typeof savePlanet === "function") savePlanet();
}

/* 自動保存を「空いている時間」に回す (ユーザーの声: カクカクする)
   5 秒ごとの自動保存は、文字列を作って localStorage に書く分だけ時間がかかる (惑星の分だけで数ミリ秒)。
   フレームの中で書くと、そのフレームだけ間に合わなくなって一瞬止まって見えた。
   requestIdleCallback があればフレームの合間に回す (timeout があるので、ずっと忙しくても必ず書く)。
   ページを離れるとき (pagehide・裏に回る) は待たずに saveState を直に呼ぶ */
let saveIdleOn = false;
function saveSoon(){
  if (saveBlocked || saveIdleOn) return;
  if (typeof requestIdleCallback !== "function"){ saveState(); return; }
  saveIdleOn = true;
  requestIdleCallback(() => { saveIdleOn = false; saveState(); }, { timeout: 2000 });
}
function resetSave(){
  saveBlocked = true;
  try {
    localStorage.removeItem(SAVE_KEY);
    if (typeof PLANET_KEY === "string") localStorage.removeItem(PLANET_KEY);
    if (typeof STARS === "object") STARS.forEach((_, k) => { if (k) localStorage.removeItem(planetKeyOf(k)); });   // ほかの星の分も
  } catch (e) {}
  location.reload();
}

// 次のレベルまでに必要な経験値 (10 の位で丸める)。レベルはなかなか上がらない (ユーザーの指示)
//   Lv 1→2 は 1,080、そのあとは 18,000 に近づく (7,850 → 11,910 → 14,350 …)。経験値は硬い素材ほど多い (data/materials.js) ので、
//   深い所でも同じくらいの間かくで上がる。前は 1.25 倍ずつで、地表の間に連続して上がり、深い所ではほとんど上がらなかった (ユーザーの声)
//   サブ機・ゴーレムが持ち帰った分も自機の経験値に入るようにしたとき (ユーザーの指示)、入る経験値が増えたぶん全体を 1.8 倍にした (もとは 600 → 10,000)
//   むだなく動いて、地表を掘りつくすころ Lv 5・星核に着くころ Lv 16 ほど (check.js の「10. バランス」)
const xpNeed = lv => Math.round(1.8 * (10000 - 9400 * Math.pow(0.6, lv - 1)) / 10) * 10;
