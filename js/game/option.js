"use strict";
/* =========================================================
   game/option.js - オプション (自機にだけ付く随伴機。ユーザーの指示: 自機と同じように装備を付けられ、自機の近くについてくる・余った装備も付けられる)

   - 宇宙基地でフラグメントで買う (右パネルの「機体」の枠・optBuy)。数と値段は data/option.js (OPT_COSTS・最大 OPT_MAX = 2 機)
   - 自機の両脇 (OPT_POS) について飛ぶ。ブロックは通り抜ける (掘った穴に閉じこめられない)。機首は自機と同じ向きへなめらかに回る。
     離れすぎたら (救難で基地へ引き戻された・ワープ門をくぐった) すぐ位置へ移る (OPT_SNAP)
   - 受け口は自機と同じ (機首・両翼・ボット 3・ボム)。付けるのは、どの機体も付けていない装備 (予備) = 装備画面 (ui/equip-modal.js) の見出しで切り替える
   - 船 (SHIPS) の 1 つ (番号 1 + サブ機の数 + q = 5・6)。武器の処理は自機・サブ機と同じ関数 (drillStep / bladeStep / gunStep。ボット・ボム・宝石は SHIPS を回す)
   - 耐久と積み荷は持たない: 自機の耐久で動き (尽きると撃てない)、掘ると自機と同じ「掘っている」(markWork) になるだけ = 耐久の減る速さは変わらない。
     壊したブロックの素材は自機が拾う (オプションのフラワーボットは自機の積み荷へ: game/drops.js)。経験値も自機に入る
   - ヒットストップはしない (hitOwn = 船の番号)。削る音は小さく・間引いて
   - 機体の宝石 (船体のソケット) はオプションには効かない (自機の分と重ねない: game/gem.js)
   - セーブは state.opts[q] = { equip }。位置は自機から決まるのでセーブしない
   ========================================================= */

// オプション q の動きの状態 (セーブしない)。O = state.opts[q] (持っていなければ null)
function optMake(q){
  const o = { q, O: null, x: 0, y: 0, angle: 0, vx: 0, vy: 0, moving: false, boosting: false, sndT: q * 0.07, placed: false };
  o.ship = {
    id: 1 + SUB_MAX + q, body: o, eq: () => o.O ? o.O.equip : SUB_NO_EQ, active: () => !!o.O,
    live: () => !!o.O && state.hp > 0, docked: () => base.docked, work: markWork, sub: null, opt: o,
    drill: drillMake(), blade: bladeMake(), guns: gunsMake(), bombW: { cd: 0, reload: 1 }, bots: BOT_SLOTS.map((_, k) => botMake(k)), awk: awkMake(), gem: gemMake(),
  };
  return o;
}
const opts = Array.from({ length: OPT_MAX }, (_, q) => optMake(q));
for (const o of opts) SHIPS.push(o.ship);

const optCount = () => state.opts.length;                                    // 持っているオプションの数
const optNextCost = () => optCount() < OPT_MAX ? OPT_COSTS[optCount()] : 0;  // 次に買うオプションの値段 (全部持っていれば 0)
const canBuyOpt = () => optCount() < OPT_MAX && state.frag >= optNextCost();
const optFresh = () => ({ equip: Object.assign({}, SUB_NO_EQ) });

// いるべき位置 (自機の向きに合わせて回した OPT_POS[q])。optAt に書く
const optAt = { x: 0, y: 0 };
function optSpot(q){
  const p = player, P = OPT_POS[q], ca = Math.cos(p.angle), sa = Math.sin(p.angle);
  optAt.x = p.x + ca * P[0] - sa * P[1]; optAt.y = p.y + sa * P[0] + ca * P[1];
}
// その場 (いるべき位置) へすぐ移す
function optPlace(o){
  optSpot(o.q);
  o.x = optAt.x; o.y = optAt.y; o.angle = player.angle; o.vx = o.vy = 0; o.placed = true;
}

/* ---------- 読み込み (セーブの形を整える) ---------- */
(() => {
  if (!Array.isArray(state.opts)) state.opts = [];
  state.opts = state.opts.filter(isPlainObj).slice(0, OPT_MAX);
  const used = {};   // ほかの機体に付いている装備 (自機・サブ機・前のオプション)
  for (const q of SLOT_KEYS) if (state.equip[q]) used[state.equip[q]] = true;
  for (const S of state.subs) for (const q of SLOT_KEYS) if (S.equip[q]) used[S.equip[q]] = true;
  state.opts.forEach((O, k) => {
    const o = opts[k];
    o.O = O;
    if (!isPlainObj(O.equip)) O.equip = {};
    for (const q of SLOT_KEYS){
      const v = O.equip[q];
      O.equip[q] = typeof v === "string" && EQUIPS[v] && state.owned[v] && !used[v] && EQUIPS[v].slot === slotType(q) ? v : "";
      if (O.equip[q]) used[O.equip[q]] = true;
    }
    for (const key in O) if (key !== "equip") delete O[key];
    optPlace(o);
  });
})();

// 買う (宇宙基地でだけ)。新しいオプションは自機のそばに、何も付けずに来る (装備画面で付ける)
function optBuy(){
  if (!atBase() || !canBuyOpt()) return false;
  state.frag -= optNextCost();
  const O = optFresh(), o = opts[state.opts.length];
  state.opts.push(O);
  o.O = O;
  optPlace(o);
  return true;
}

/* ---------- 毎フレーム (game/loop.js。自機とサブ機のあと) ---------- */
function updateOpts(dt, now){
  if (!state.opts.length) return;
  const p = player, k = 1 - Math.exp(-OPT_FOLLOW * dt);
  for (let q = 0; q < state.opts.length; q++){
    const o = opts[q];
    if (!o.O) continue;
    // 動き: いるべき位置へなめらかに寄る (ブロックは通り抜ける)。離れすぎたらすぐ
    optSpot(q);
    const dx = optAt.x - o.x, dy = optAt.y - o.y, ox = o.x, oy = o.y;
    if (!o.placed || dx * dx + dy * dy > OPT_SNAP * OPT_SNAP){ optPlace(o); }
    else { o.x += dx * k; o.y += dy * k; o.angle = turnToward(o.angle, p.angle, dt); }
    o.vx = dt > 0 ? (o.x - ox) / dt : 0; o.vy = dt > 0 ? (o.y - oy) / dt : 0;
    o.moving = p.moving; o.boosting = p.boosting;
    // 武器 (自機と同じ処理。耐久は自機の分を使う)
    const c = o.ship;
    hitOwn = c.id;   // オプションの攻撃ではヒットストップしない (game/hitstop.js)
    drillStep(c, dt, now);
    bladeStep(c, dt, now, false);
    gunStep(c, "nose", dt, now, false);
    gunStep(c, "wing", dt, now, false);
    hitOwn = 0;
    optHitSound(o, dt);
  }
}
// 削る音 (小さく・間引いて。自機の削る音のループは鳴らさない)
function optHitSound(o, dt){
  o.sndT -= dt;
  const c = o.ship, w = c.drill.hitN > 0 ? c.drill : c.blade.hitN > 0 ? c.blade : null;
  if (!w || o.sndT > 0 || !snd.ctx) return;
  o.sndT = 0.26;
  if (sndAtt(w.contactX, w.contactY) > 0.12) sfxAt(SND_HIT[w.contactMat], w.contactX, w.contactY, 0.35);
}
