"use strict";
/* =========================================================
   ui/upgrade-fx.js - 強化したときの演出 (ユーザーの指示: 強化した時の喜びのために)
   右パネルの詳細 (ui/panel.js) の上で:
     強化       = 払った素材のアイコンが素材のバーから絵へ吸い込まれ → 絵が光ってはね、光の筋・輪・火花がはじけ、
                  Lv がめくれて効果の数字が金に光り、絵の上に「Lv13」の札。一覧のタイルもはねる
     まとめて   = 吸い込む素材が多く、札は「Lv17」と上がった段の数「+5」
     一括強化   = 上がったタイルが全部光り、札は「一括強化」と上がった段の合計「+12」(覚醒・進化したものがあれば札が金の覚醒の色)
     押しっぱなし = 1 段ごとに軽く (輪と少しの火花・Lv がめくれる)。札は続けて上げた数「+N」
     覚醒       = 詳細いっぱいに金の光、大きな光の波、長く回る光の筋、絵が大きくはねる。札は「覚醒 N」と、新しく付いた効果の名前 (無ければ覚醒の効果)
     制作       = 絵が下から上へ光の線で組み上がり、はじけて「完成」(復元・建設・購入 (解放)・搭載も同じ形)
   キャンバスでも、自機のまわりに光の輪と昇る光 (render/fx.js の spawnUpgradeFx)。はじける時刻は効果音のベルに合わせる (sound/sfx.js)
   軽さ: 部品 (光・輪・火花・飛ぶ素材・札) は起動時に 1 回だけ作って使い回す。動きは Web Animations で transform と opacity だけ
         (毎フレームの JS は無い・終わったら何も残らない)。タイマー (setTimeout) は使わない
   「演出を控えめにする」・OS の「視差効果を減らす」では、絵が光って Lv がめくれるだけ
   ========================================================= */

const UFX_SPARKS = 16, UFX_FLY = 8;
// root: 演出の層 (index.html の #upFx。右パネルいっぱい) / n: 演出の回数 / last: 最後の演出 (点検) / combo: 押しっぱなしで続けて上げた数
const upFx = { root: $("upFx"), n: 0, last: null, combo: 0, comboKey: "", comboAt: 0, N: null };
const ufxRM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const ufxLow = () => !!state.fxLow || !!(ufxRM && ufxRM.matches);
// 札の字: ボタンの名前 (ui/panel.js の buyLabel) → できたときの字
const UFX_MADE = { 制作: "完成", 復元: "復元", 建設: "建設", 購入: "解放", 搭載: "搭載" };

// 部品を 1 つ作って演出の層に入れる (起動時だけ)
function ufxMake(cls, tag){
  const el = document.createElement(tag || "i");
  el.className = "ufx-" + cls;
  if (upFx.root) upFx.root.appendChild(el);
  return el;
}
{
  const N = upFx.N = { veil: ufxMake("veil"), rays: ufxMake("rays"), flash: ufxMake("flash"), ring: [ufxMake("ring"), ufxMake("ring b")], wave: ufxMake("ring w"),
    scan: ufxMake("scan"), stamp: ufxMake("stamp", "span"), spark: [], fly: [], main: document.createElement("b"), sub: document.createElement("small") };
  for (let k = 0; k < UFX_SPARKS; k++) N.spark.push(ufxMake("spark"));
  for (let k = 0; k < UFX_FLY; k++) N.fly.push(ufxMake("fly"));
  N.stamp.appendChild(N.main); N.stamp.appendChild(N.sub);
}

/* ---------- 小道具 ---------- */
// Web Animations で 1 回動かす (終わったら css の形に戻る = 部品は見えなくなる)。使えない環境 (点検) や古いブラウザでは何もしない
function ufxRun(el, kf, ms, delay, ease){
  if (!el || !el.animate) return;
  try { el.animate(kf, { duration: ms, delay: Math.max(0, delay || 0), easing: ease || "cubic-bezier(.2,.75,.3,1)" }); } catch (err) {}
}
// 要素の中心・左上・大きさ (演出の層の中の座標)。要素が無ければ null
function ufxBox(el){
  if (!el || !el.getBoundingClientRect || !upFx.root) return null;
  const R = upFx.root.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;   // 隠れている
  return { x: r.left + r.width / 2 - R.left, y: r.top + r.height / 2 - R.top, l: r.left - R.left, t: r.top - R.top, w: r.width, h: r.height };
}
const ufxPut = (el, x, y) => { el.style.left = x.toFixed(1) + "px"; el.style.top = y.toFixed(1) + "px"; };

/* ---------- 演出 ----------
   kind = up (強化) / bulk (まとめて) / all (一括強化。o.tiles = 上がったもの・o.awoke = 覚醒・進化したものがある) / hold (押しっぱなしの 1 段) / awake (覚醒) / make (制作・復元・建設・購入・搭載)
   o = { mats: 払った素材の表, n: 上げた段の数, tier: 強化する前の覚醒の段, label: ボタンの名前 } */
function upgradeFx(kind, t, o){
  const now = performance.now();
  upFx.combo = kind === "hold" && upFx.comboKey === t.key && now - upFx.comboAt < 900 ? upFx.combo + 1 : 1;
  upFx.comboKey = t.key; upFx.comboAt = now;
  upFx.n++; upFx.last = { kind, key: t.key, n: o.n };
  if (typeof spawnUpgradeFx === "function") spawnUpgradeFx(kind);   // キャンバス: 自機のまわりの光の輪 (render/fx.js)
  const low = ufxLow(), D = low || kind === "hold" ? 0 : kind === "awake" ? 560 : kind === "make" ? 520 : 380;   // はじける時刻 (ms。音のベルに合わせる)
  if (kind === "all") for (const u of o.tiles) ufxTile(u, kind, D, low);   // 一括強化: 上がったタイルが全部光る
  else ufxTile(t, kind, D, low);
  ufxPunch(kind, D, low);
  const a = ufxBox(udEl.art);
  if (low || !a) return;
  if (kind !== "hold") ufxFlyMats(t, o.mats, a, kind === "bulk" || kind === "all" || kind === "awake" ? UFX_FLY : 6);
  if (kind === "make") ufxBuild(a, D);
  ufxBurst(kind, a, D);
  ufxStamp(kind, t, o, a, D);
  if (kind === "awake") ufxAwake(t, o, a, D);
}
// タイルを選んだ: 詳細の絵と名前がすっと入れ替わる
function panelPickFx(){
  if (ufxRM && ufxRM.matches) return;
  ufxRun(udEl.art, [{ opacity: 0.3, transform: "translateY(6px) scale(.92)" }, { opacity: 1, transform: "none" }], 200, 0, "ease-out");
  ufxRun(udEl.name, [{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], 200, 0, "ease-out");
}

// 一覧のタイルが金に光ってはねる
function ufxTile(t, kind, D, low){
  const el = $("ut-" + t.key), hold = kind === "hold";
  ufxRun(el, [{ transform: low ? "none" : "scale(1.1)", boxShadow: "0 0 0 2px #ffd60a, 0 0 22px rgba(255,214,10,.75)" }, { transform: "none" }], hold ? 320 : 640, D);
}
// 詳細: 絵が光ってはね、Lv がめくれ、効果の数字が金に光る。ボタンも押し返す
function ufxPunch(kind, D, low){
  const awk = kind === "awake", hold = kind === "hold", s = awk ? 1.34 : hold ? 1.08 : 1.2;
  ufxRun(udEl.art, low ? [{ filter: "brightness(2)" }, { filter: "brightness(1)" }]
    : [{ transform: "scale(1)" }, { transform: `scale(${s})`, filter: "brightness(1.9)", offset: 0.26 }, { transform: "scale(.97)", offset: 0.62 }, { transform: "scale(1)", filter: "brightness(1)" }],
    awk ? 820 : hold ? 300 : 520, D, "ease-out");
  const q = (el, sel) => el && el.querySelector ? el.querySelector(sel) : null;
  ufxRun(q(udEl.lv, ".lv-now"), low ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "translateY(90%)", opacity: 0 }, { transform: "translateY(-14%)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], hold ? 220 : 360, D);
  ufxRun(q(udEl.lv, ".lv-nx"), [{ opacity: 0 }, { opacity: 1 }], 300, D + 140);
  if (low) return;
  const vals = udEl.eff && udEl.eff.querySelectorAll ? udEl.eff.querySelectorAll(".uc-eff > b:not(.ue-nx)") : [];
  for (const b of vals) ufxRun(b, [{ transform: "scale(1.45)", color: "#ffe066", textShadow: "0 0 14px rgba(255,214,10,.9)" }, { transform: "none" }], hold ? 300 : 600, D + 40, "ease-out");
  if (!hold) ufxRun(udBtn.buy, [{ transform: "scale(.95)" }, { transform: "scale(1.03)", offset: 0.45 }, { transform: "none" }], 300, 0, "ease-out");
}
// 払った素材のアイコンが、素材のバー (無ければボタン) から絵へ弧を描いて吸い込まれる
function ufxFlyMats(t, mats, a, n){
  const keys = mats ? Object.keys(mats) : [];
  if (!keys.length) return;
  for (let q = 0; q < n; q++){
    const m = keys[q % keys.length], el = upFx.N.fly[q];
    if (el._m !== m){ el._m = m; el.innerHTML = m === FRAG_KEY ? uiIcon("frag", "ufx-fsvg") : matIcon(m, "ufx-fsvg"); }
    const chip = ufxBox($("chip-" + t.key + "-" + m)), from = chip || ufxBox(udBtn.buy) || a;
    const sx = (chip ? chip.l + 20 : from.x) + (Math.random() - 0.5) * 12, sy = from.y + (Math.random() - 0.5) * 8;   // チップなら左のアイコンのあたりから
    const cx = (sx + a.x) / 2 + (Math.random() - 0.5) * 70, cy = Math.min(sy, a.y) - 30 - Math.random() * 45;
    ufxPut(el, sx, sy);
    const kf = [];
    for (let i = 0; i <= 4; i++){   // 2 次のベジェ曲線を 5 点で
      const u = i / 4, v = 1 - u, x = v * v * sx + 2 * v * u * cx + u * u * a.x, y = v * v * sy + 2 * v * u * cy + u * u * a.y;
      kf.push({ transform: `translate(${(x - sx).toFixed(1)}px,${(y - sy).toFixed(1)}px) scale(${(1.15 - u * 0.75).toFixed(2)})`, opacity: i ? i === 4 ? 0.2 : 1 : 0 });
    }
    ufxRun(el, kf, 360, q * 30, "cubic-bezier(.45,.05,.8,.55)");   // 終わりほど速く (吸い込まれる)
  }
}
// 制作: 絵が下から上へ、光の線で組み上がる
function ufxBuild(a, D){
  const N = upFx.N, art = udEl.art && udEl.art.firstElementChild;
  ufxRun(art, [{ clipPath: "inset(100% 0 0 0)", opacity: 0.4 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }], D, 0, "linear");
  N.scan.style.width = a.w.toFixed(0) + "px";
  ufxPut(N.scan, a.l, a.y);
  const h = (a.h / 2).toFixed(0);
  ufxRun(N.scan, [{ opacity: 1, transform: `translateY(${h}px)` }, { opacity: 1, transform: `translateY(-${h}px)`, offset: 0.92 }, { opacity: 0, transform: `translateY(-${h}px)` }], D, 0, "linear");
}
// はじける: 光・光の筋・輪・火花
function ufxBurst(kind, a, D){
  const N = upFx.N, awk = kind === "awake", hold = kind === "hold";
  ufxPut(N.flash, a.x, a.y);
  ufxRun(N.flash, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1)", offset: 0.22 }, { opacity: 0, transform: `scale(${awk ? 2.2 : 1.5})` }], awk ? 900 : hold ? 360 : 560, D, "ease-out");
  ufxPut(N.ring[0], a.x, a.y);
  ufxRun(N.ring[0], [{ opacity: 0.95, transform: "scale(.25)" }, { opacity: 0, transform: `scale(${hold ? 1.1 : awk ? 2.6 : 1.8})` }], hold ? 380 : 620, D, "cubic-bezier(.15,.75,.35,1)");
  if (!hold){
    ufxPut(N.ring[1], a.x, a.y);
    ufxRun(N.ring[1], [{ opacity: 0.8, transform: "scale(.3)" }, { opacity: 0, transform: `scale(${awk ? 3.4 : 2.4})` }], 760, D + 90, "cubic-bezier(.15,.75,.35,1)");
    ufxPut(N.rays, a.x, a.y);
    ufxRun(N.rays, [{ opacity: 0, transform: "rotate(-25deg) scale(.35)" }, { opacity: awk ? 1 : 0.8, transform: "rotate(0deg) scale(1)", offset: 0.3 },
      { opacity: 0, transform: `rotate(${awk ? 70 : 30}deg) scale(${awk ? 1.9 : 1.3})` }], awk ? 1500 : 820, D - 40, "ease-out");
  }
  const n = hold ? 6 : awk ? UFX_SPARKS : 12, R = hold ? 46 : awk ? 125 : 84;
  for (let k = 0; k < n; k++){
    const el = N.spark[k], deg = (k * 360 / n + Math.random() * 14).toFixed(0), r = (R * (0.6 + Math.random() * 0.55)).toFixed(0);
    ufxPut(el, a.x, a.y);
    ufxRun(el, [{ opacity: 1, transform: `rotate(${deg}deg) translateX(8px) scaleX(1.4)` }, { opacity: 0, transform: `rotate(${deg}deg) translateX(${r}px) scaleX(.3)` }],
      480 + Math.random() * 260, D, "cubic-bezier(.1,.8,.3,1)");
  }
}
// 札: 絵の上に「Lv13」(まとめて = 「+5」も・押しっぱなし = 続けて上げた数・覚醒 = 「覚醒 N」と効果の名前・制作 = 「完成」)
function ufxStamp(kind, t, o, a, D){
  const N = upFx.N, e = EQUIPS[t.key], lv = itemLv(t);
  let main, sub = "";
  if (kind === "hold") main = "+" + upFx.combo;
  else if (kind === "make"){ main = UFX_MADE[o.label] || "完成"; if (t.kind === "subs") sub = "サブ機 " + lv; else if (t.kind === "opts") sub = "オプション " + lv; }
  else if (kind === "awake" && t.kind === "sword"){ main = "進化 " + swordTier(t.sw); sub = SW_EVO_NAME[swordTier(t.sw)]; }   // 秘宝の進化 (刻印・双翼・天輪)
  else if (kind === "awake"){
    const tier = awakeTier(e);
    main = awakeWord(e) + " " + weaponAwake(e);   // (化石ボットは「進化」)
    sub = tier > o.tier && e.awk ? e.awk[tier - 1].name : e.awake.name + " " + awakeText(e);   // 新しい追加効果 (覚醒 3・6・最大) か、覚醒の効果
  } else if (kind === "all"){ main = "一括強化"; sub = "+" + o.n; }
  else { main = "Lv" + lv; if (kind === "bulk") sub = "+" + o.n; }
  setText(N.main, main); setText(N.sub, sub);
  setCls(N.stamp, "ufx-stamp" + (kind === "hold" ? " s" : kind === "awake" || (kind === "all" && o.awoke) ? " awk" : ""));
  ufxPut(N.stamp, a.x, a.t > 56 ? a.t - 4 : a.y + 18);   // 絵の上 (上に場所が無ければ絵に重ねる)。札の下の端を合わせる
  const ms = kind === "hold" ? 560 : kind === "awake" ? 1800 : 1200;
  ufxRun(N.stamp, [{ opacity: 0, transform: "translateY(-100%) scale(1.9)" }, { opacity: 1, transform: "translateY(-100%) scale(.94)", offset: 0.14 },
    { opacity: 1, transform: "translateY(-100%) scale(1)", offset: 0.24 }, { opacity: 1, transform: "translateY(-110%) scale(1)", offset: 0.74 },
    { opacity: 0, transform: "translateY(-135%) scale(1)" }], ms, kind === "hold" ? 0 : D - 30, "ease-out");
}
// 覚醒: 詳細いっぱいに金の光・大きな光の波・覚醒の数がはねて、新しく付いた追加効果の名前が光る
function ufxAwake(t, o, a, D){
  const N = upFx.N, d = ufxBox($("udock"));
  if (d){
    Object.assign(N.veil.style, { left: d.l.toFixed(0) + "px", top: d.t.toFixed(0) + "px", width: d.w.toFixed(0) + "px", height: d.h.toFixed(0) + "px" });
    ufxRun(N.veil, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], 1500, D - 120, "ease-out");
  }
  ufxPut(N.wave, a.x, a.y);
  ufxRun(N.wave, [{ opacity: 0.9, transform: "scale(.3)" }, { opacity: 0, transform: "scale(7)" }], 1000, D + 60, "cubic-bezier(.2,.7,.3,1)");
  const ex = udEl.extra;
  if (!ex || !ex.querySelector) return;
  ufxRun(ex.querySelector(".ua-n b"), [{ transform: "scale(2.2)", color: "#ffffff" }, { transform: "none" }], 700, D + 80, "ease-out");
  const sw = t.kind === "sword", tier = sw ? swordTier(t.sw) : awakeTier(EQUIPS[t.key]);
  if (tier > o.tier || sw){   // 新しく付いた追加効果のバッジ (秘宝は新しい段の絵): 札が光り、バッジがはねる
    const chip = ex.querySelectorAll(sw ? ".sw-evs > i" : ".ua-sk > i")[tier - 1];
    ufxRun(chip, [{ transform: "scale(1.15)", boxShadow: "0 0 0 2px #ffd60a, 0 0 18px rgba(255,214,10,.8)" }, { transform: "none" }], 1100, D + 200, "ease-out");
    if (chip) ufxRun(chip.querySelector(sw ? ".sw-evsvg" : ".ua-b"), [{ transform: "scale(1.9) rotate(-12deg)" }, { transform: "scale(.92)", offset: 0.6 }, { transform: "none" }], 900, D + 200, "cubic-bezier(.2,.7,.3,1)");
  }
  // 前から付いていた追加効果が育った (data/equipment.js の AWK_GROW): その札の「+N」がはねる
  ex.querySelectorAll(".ua-sk > i.on .ua-g").forEach((g, k) => ufxRun(g, [{ transform: "scale(2.4)", filter: "brightness(2)" }, { transform: "none", filter: "none" }], 800, D + 260 + k * 90, "cubic-bezier(.2,.7,.3,1)"));
}
