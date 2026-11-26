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
    // --- 装備: スロット → 装備のキー (data/equipment.js。空きは "") / 持っている装備 / 強化の段 ---
    equip: { nose: "drill_starter", wing: "", bot: "" },
    owned: { drill_starter: true },
    wlv: { drill_starter: 1 },
    // --- 素材: キー → 個数 (一度でも手に入れたものは found に残る) ---
    mats: {},
    found: {},
    // --- 記録 ---
    playTime: 0,     // 秒
    dist: 0,         // 移動したワールド距離
    maxDepth: 0,     // 最も深く潜った深さ (ブロック)
    // --- 画面 / 設定 ---
    tab: "main",           // 右パネルで開いているタブ (ui/panel.js の PANEL_TABS)
    zoom: 1.1,
    fxLow: false,
    powerSave: TOUCH_UI,   // スマホは最初から省電力
    dev: false,            // 開発者表示 (重さの計測。ui/devhud.js)
    musicVol: 0.7,         // 音楽の音量 (0〜1。sound/mixer.js の volCurve で倍率にする)
    sfxVol: 0.8,           // 効果音の音量
    mute: false,           // M キーで全部消す
  };
}

const isPlainObj = v => !!v && typeof v === "object" && !Array.isArray(v);
// 読み込んだ値のうち、型が既定値と合うものだけ採用する (壊れたセーブで起動不能にしない)
function loadState(){
  const s = defaultState();
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { raw = null; }
  if (!isPlainObj(raw) || raw.v !== SAVE_VERSION) return s;
  saveLoaded = true;
  for (const k of Object.keys(s)){
    const v = raw[k], d = s[k];
    if (isPlainObj(d)){ if (isPlainObj(v)) s[k] = Object.assign(d, v); }
    else if (typeof d === "number"){ if (typeof v === "number" && (isFinite(v) || isNaN(d))) s[k] = v; }
    else if (typeof v === typeof d) s[k] = v;
  }
  return s;
}

let saveLoaded = false;   // セーブを読み込めたか (読めなかったら新しいゲーム: 古い惑星の破壊も読まない)
const state = loadState();

let saveBlocked = false;   // セーブ削除中は、ページを離れる時の自動保存で書き戻さない
function saveState(){
  if (saveBlocked) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 容量不足・プライベートモード: 保存しないで続ける */ }
  if (typeof savePlanet === "function") savePlanet();
}
function resetSave(){
  saveBlocked = true;
  try {
    localStorage.removeItem(SAVE_KEY);
    if (typeof PLANET_KEY === "string") localStorage.removeItem(PLANET_KEY);
  } catch (e) {}
  location.reload();
}

// 次のレベルまでに必要な経験値
const xpNeed = lv => Math.round(15 * Math.pow(1.3, lv - 1));
