"use strict";
/* =========================================================
   ui/notify.js - 通知ログ (toast)
   画面の左下 (スマホは上部) に小さく積む。最大4件・約4秒で消える。
   同じ文言 / 同じ group が続いたら、行を足さずに「×n」をまとめる。
   ========================================================= */

const NOTE_MAX = 4, NOTE_LIFE = 4200;
const noteRecs = [];   // {el, text, n, cnt, label, group, timer}

// kind: "info" (白) / "good" (金) / "warn" (赤)
function toast(text, kind, group){
  const box = $("noteLog");
  if (!box) return;
  const last = noteRecs[noteRecs.length - 1];
  if (last && (last.text === text || (group && last.group === group))){
    last.n++;
    if (last.text !== text){ last.text = text; last.label.textContent = text; }
    last.cnt.textContent = "×" + last.n;
    clearTimeout(last.timer);
    last.timer = setTimeout(() => noteRemove(last), NOTE_LIFE);
    return;
  }
  while (noteRecs.length >= NOTE_MAX) noteRemove(noteRecs[0], true);
  const el = document.createElement("div");
  el.className = "note " + (kind || "info");
  const label = document.createElement("span"); label.textContent = text;
  const cnt = document.createElement("b");
  el.append(label, cnt);
  box.appendChild(el);
  const rec = { el, text, n: 1, cnt, label, group, timer: 0 };
  rec.timer = setTimeout(() => noteRemove(rec), NOTE_LIFE);
  noteRecs.push(rec);
  requestAnimationFrame(() => el.classList.add("show"));
}
function noteRemove(rec, instant){
  const i = noteRecs.indexOf(rec);
  if (i < 0) return;
  noteRecs.splice(i, 1);
  clearTimeout(rec.timer);
  if (instant){ rec.el.remove(); return; }
  rec.el.classList.remove("show");
  setTimeout(() => rec.el.remove(), 300);
}
