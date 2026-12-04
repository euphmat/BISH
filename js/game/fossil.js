"use strict";
/* =========================================================
   game/fossil.js - 化石の図鑑の進み (部位が見つかる・種類がそろう・太古の目覚め)

   化石のブロックが壊れる (game/drill.js の breakBlock。自機・サブ機・ボットのどれでも) と fossilFound が呼ばれる。
   その場所の地方 (data/planet.js の biomeAt) の種類の数 state.fosDig を 1 つ進め、1 つ目と FOS_EVERY 個ごとに、
   まだ見つけていない部位を 1 つ見つける (data/fossil.js)。見つけた部位は骨のアイコンになって浮かび、節目の知らせに出る。
   種類がそろうと、その化石ボットを宇宙基地で復元できる。全部の種類がそろうと太古の目覚め (一度だけ)
   ========================================================= */

const fossil = {
  at: -1e9, x: 0, y: 0, sp: "", part: -1,   // いちばん新しく見つけた部位 (浮かぶ骨の演出: render/museum.js)
  wakeAt: -1e9,                              // 太古の目覚めの時刻 (博物館が光る)
  found: 0,                                  // このゲームで見つけた数 (点検用)
};
const FOS_MISS = new Int8Array(FOS_PARTS);   // (使い回す)

// 化石のブロック i (中心 x, y) が壊れた
function fossilFound(i, x, y, now){
  const th = Math.atan2(((i / D) | 0) - GC + 0.5, (i % D) - GC + 0.5), sp = FOS_HOME[biomeAt(th).key];
  if (!sp || fosDone(sp)) return;
  const n = state.fosDig[sp] = (state.fosDig[sp] || 0) + 1;
  if ((n - 1) % FOS_EVERY) return;
  // まだ見つけていない部位から 1 つ
  const got = fosMask(sp);
  let m = 0;
  for (let p = 0; p < FOS_PARTS; p++) if (!(got & (1 << p))) FOS_MISS[m++] = p;
  const part = FOS_MISS[Math.floor(Math.random() * m)];
  state.fos[sp] = got | (1 << part);
  fossil.at = now; fossil.x = x; fossil.y = y; fossil.sp = sp; fossil.part = part; fossil.found++;
  const F = FOS_BY_KEY[sp];
  hitPunch(x, y, 0.5);
  panelDirty = true;
  museumNew = true; museumDot();   // 図鑑のボタンの点 (ui/museum.js)
  if (museumOpen) renderMuseum();
  if (fosDone(sp)){
    showCallout("fossil", "fossil", F.name + " 復元できる", FOS_PARTS + "/" + FOS_PARTS);
    sfx("fossil/done");
  } else {
    showCallout("fossil", "fossil", F.name + "の" + F.parts[part], fosCount(sp) + "/" + FOS_PARTS);
    sfx("fossil/find");
  }
  if (!state.fosWoke && fosAllDone()) fossilWake(now);
  saveState();
}

// 太古の目覚め: 全部の種類がそろった (一度だけ)。化石ボットの性能が FOS_WAKE_MUL 倍 (data/fossil.js の fosMul)
function fossilWake(now){
  state.fosWoke = true;
  fossil.wakeAt = now;
  showCallout("wake", "fossil", "太古の目覚め", "×" + FOS_WAKE_MUL);
  sfx("fossil/wake"); sndMusicDuck(2.5);
  panelDirty = true;
}
