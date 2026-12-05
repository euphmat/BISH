"use strict";
/* =========================================================
   ui/hud.js - 危ないときの画面の縁の光と、DOM をその場で書き換える小さな道具
   (節目の知らせは ui/callout.js・自機とサブ機のまわりの計器は render/ship-gauge.js・素材とフラグメントは ui/mats-modal.js)

   左上のステータス表示 (機体の名前・フラグメント・経験値・耐久・積み荷・帰還計・サブ機の行) はユーザーの指示で廃止した。
     耐久と積み荷 = 自機のまわりの弧と数 / 経験値 = 自機の下のバー / サブ機 = サブ機のまわりの弧と数 / フラグメントと素材 = 素材の画面
   画面の縁 (#riskEdge): そろそろ帰る頃は黄色く、危ないときは赤く脈打つ
   書き換えは 0.2 秒ごと (game/loop.js の hudT)。同じ値なら DOM に触らない
   ========================================================= */

const hudEl = { riskEdge: $("riskEdge") };

function setWidth(el, pct){
  const w = clamp(pct, 0, 100).toFixed(2) + "%";
  if (el && el._w !== w){ el._w = w; el.style.width = w; }
}
function setHTML(el, h){ if (el && el._h !== h){ el._h = h; el.innerHTML = h; } }
function setClass(el, cls, on){ const k = "_c_" + cls; if (el && el[k] !== on){ el[k] = on; el.classList.toggle(cls, on); } }
function setHidden(el, h){ if (el && el.hidden !== h) el.hidden = h; }
const pctText = (n, total) => { const p = n / total * 100; return (p < 10 ? p.toFixed(3) : p.toFixed(2)) + "%"; };

// 数回/秒
function updateHUD(){
  const risk = riskLevel();
  setClass(hudEl.riskEdge, "r1", risk === 1);
  setClass(hudEl.riskEdge, "r2", risk === 2);
}
