"use strict";
/* =========================================================
   ui/callout.js - 節目の知らせ (画面の上のまん中に、2 秒ほど出て消える札)

   出すのは game/trip.js: そろそろ帰還 (黄) / 今すぐ帰還 (赤・落とす数) / 積み荷 80% (琥珀) / 満載 (金)
   アイコンと短い言葉と数字だけ。動きは CSS (出すたびに a / b のクラスを入れ替えて、はじめから動かす)
   ========================================================= */

const coEl = { card: $("coCard"), ico: $("coIco"), text: $("coText"), num: $("coNum"), alt: false };
function showCallout(kind, icon, text, num){
  const E = coEl;
  if (!E.card) return;
  E.alt = !E.alt;
  setHTML(E.ico, uiIcon(icon, "co-svg"));
  setText(E.text, text);
  setText(E.num, num);
  setHidden(E.num, !num);
  E.card.className = `co-card k-${kind} ${E.alt ? "a" : "b"}`;
}
