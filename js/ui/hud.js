"use strict";
/* =========================================================
   ui/hud.js - ゲーム画面の HUD
   左上: Lv / 経験値 / 耐久 (エネルギー。少ないと黄色、尽きたら赤く点滅)
   ========================================================= */

const hudEl = {};
["lvNum", "xpFill", "xpText", "hpBar", "hpFill", "hpText"].forEach(id => { hudEl[id] = $(id); });

function setWidth(el, pct){
  const w = clamp(pct, 0, 100).toFixed(2) + "%";
  if (el && el._w !== w){ el._w = w; el.style.width = w; }
}
function setHTML(el, h){ if (el && el._h !== h){ el._h = h; el.innerHTML = h; } }
const pctText = (n, total) => { const p = n / total * 100; return (p < 10 ? p.toFixed(3) : p.toFixed(2)) + "%"; };

// 数回/秒
function updateHUD(){
  setText(hudEl.lvNum, String(state.lv));
  const need = xpNeed(state.lv);
  setWidth(hudEl.xpFill, state.xp / need * 100);
  setText(hudEl.xpText, `${fmt(state.xp)} / ${fmt(need)}`);
  const max = shipMaxHp(), lvl = state.hp <= 0 ? "empty" : state.hp < max * ENERGY_LOW ? "low" : "";
  setWidth(hudEl.hpFill, state.hp / max * 100);
  setText(hudEl.hpText, `${fmt(state.hp)} / ${fmt(max)}`);
  if (hudEl.hpLvl !== lvl){
    hudEl.hpLvl = lvl;
    hudEl.hpBar.classList.toggle("low", lvl === "low");
    hudEl.hpBar.classList.toggle("empty", lvl === "empty");
  }
}
