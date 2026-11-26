"use strict";
/* =========================================================
   tools/gallery.js - アセット図鑑の中身
   素材 (アイコン + ブロックのテクスチャの明るさ4段と奥の壁) / 自機と装備 (メインウェポン・サブウェポン・ボット) / 宇宙基地 / UI アイコン / 全アセットの一覧 (大きさ)
   ========================================================= */

(() => {
  const out = document.getElementById("out");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- 素材 ----
  let html = `<h2 id="sec-mat">素材 <small>${MAT_LIST.length} 種 ・ アイコン (mat/キー) と、ブロックのテクスチャ (128px のシート / 明るさ4段 / 掘った跡の奥の壁)</small></h2><div class="grid mats">`;
  for (const m of MAT_LIST){
    html += `<div class="card mat" style="--mc:${m.color}">
      <div class="ico">${svgHas("mat/" + m.key) ? matIcon(m.key, "") : "?"}</div>
      <div>
        <h3>${esc(m.name)} <code>${m.key}</code></h3>
        <div class="meta"><span class="sw"></span> ${m.color} ・ HP ${m.hp} ・ 装甲 ${m.ar} ・ XP ${m.xp}${m.glow ? " ・ 光る" : ""} ・ ${esc(MAT_GROUPS.find(g => g[0] === m.g)[1])}<br>${esc(m.desc)}<br><span id="bake-${m.key}"></span></div>
        <div class="tex" id="tex-${m.key}"></div>
      </div>
    </div>`;
  }
  html += `</div>`;

  // ---- 自機と装備 ----
  html += `<h2 id="sec-ship">自機と装備 <small>格納庫と同じ合成 (shipComposite) ・ 装備は単体でも表示</small></h2><div class="big">`;
  html += `<div class="card">${shipComposite({ animate: true })}<div class="lbl">自機 + 装備中の装備 <code>ship/body</code></div></div>`;
  const full = {};
  for (const [k, e] of Object.entries(EQUIPS)) if (!full[e.slot]) full[e.slot] = k;   // スロットごとに最初の装備を全部付けた姿
  html += `<div class="card">${shipComposite({ animate: true, equip: full })}<div class="lbl">全スロットに装備</div></div>`;
  for (const [k, e] of Object.entries(EQUIPS)){
    const cost = e.cost ? " ・ 制作: " + Object.entries(e.cost).map(([m, n]) => `${esc(MATS[MAT_ID[m]].name)} ${n}`).join(" + ") : "";
    html += `<div class="card">${svgInline(e.art, "", { anim: true })}<div class="lbl">${esc(e.name)} <code>${e.art}</code> ・ ${SLOTS[e.slot].name} ・ 威力 ${e.dmg.join(" → ")} (強化 ${e.dmg.length} 段) × ${e.hz}回/秒${cost}</div></div>`;
    if (e.icon) html += `<div class="card">${svgInline(e.icon, "")}<div class="lbl">一覧のアイコン <code>${e.icon}</code></div></div>`;
  }
  for (const n of ["ship/flame", "ship/ghost", "ship/shadow", "equip/drill_heat"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  html += `<div class="card">${svgInline("equip/blade_leaf_one", "", { lo: true })}<div class="lbl"><code>equip/blade_leaf_one</code> 下の翼用 (lo)</div></div>`;
  html += `</div>`;

  // ---- 宇宙基地 (キャンバスで描くものを、DOM で重ねて見せる) ----
  html += `<h2 id="sec-base">宇宙基地 <small>base/* ・ ワールドの大きさ (ブロック 1 辺 = 24) ・ リングはゲームの中でゆっくり回る</small></h2><div class="big">`;
  html += `<div class="card">${svgCompose([-150, -80, 300, 160], [
    { name: "base/panel", transform: "translate(30 0)" }, { name: "base/panel", transform: "translate(-30 0) scale(-1 1)" },
    { name: "base/ring" }, { name: "base/hub" }, { name: "ship/body", transform: "rotate(90) scale(.75)" }], "")}<div class="lbl">宇宙基地 + 入港した自機</div></div>`;
  for (const n of ["base/ring", "base/hub", "base/panel"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  html += `</div>`;

  // ---- UI アイコン ----
  const uiNames = Object.keys(SVG_ASSETS).filter(n => n.startsWith("ui/"));
  html += `<h2 id="sec-ui">UI アイコン <small>${uiNames.length} 個</small></h2><div class="grid icons">`;
  for (const n of uiNames) html += `<div class="card">${svgUse(n, "")}<code>${n}</code></div>`;
  html += `</div>`;

  // ---- 全アセットの一覧 ----
  let total = 0;
  const rows = Object.keys(SVG_ASSETS).sort().map(n => {
    const a = SVG_ASSETS[n], body = typeof a.body === "function" ? a.body({}) : a.body, kb = body.length / 1024;
    total += body.length;
    return `<tr><td><code>${n}</code></td><td>${a.vb.join(" ")}</td><td class="num${kb > 12 ? " over" : ""}">${kb.toFixed(1)}KB</td><td>${typeof a.body === "function" ? "引数あり" : ""}</td><td>${a.opts.canvas ? "キャンバス " : ""}${a.opts.dom ? "DOM" : ""}</td></tr>`;
  }).join("");
  html += `<h2 id="sec-list">全アセット <small>${Object.keys(SVG_ASSETS).length} 個 ・ 合計 ${(total / 1024).toFixed(0)}KB ・ 1個 12KB まで</small></h2>
    <div class="card"><table><tr><th>名前</th><th>viewBox</th><th>大きさ</th><th>種類</th><th>使い道</th></tr>${rows}</table></div>`;
  out.innerHTML = html;

  // ---- テクスチャは後から少しずつ焼く (一度に焼くとページが固まるので) ----
  const list = MAT_LIST.slice();
  const next = () => {
    const m = list.shift();
    if (!m) return;
    const t0 = performance.now(), t = texSheet(m.id), ms = performance.now() - t0, sh = t.frames ? t.frames[0] : t;
    const box = document.getElementById("tex-" + m.key);
    const cv = (src, size, sx, sy, sw) => {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
      g.drawImage(src, sx || 0, sy || 0, sw || SHEET, sw || SHEET, 0, 0, size, size);
      return c;
    };
    box.appendChild(cv(sh.lv[0], 128));
    sh.lv.forEach((c, i) => { const w = document.createElement("div"); w.className = "lv"; w.append(cv(c, 40, 0, 0, TILE)); w.insertAdjacentHTML("beforeend", `<small>明${i}</small>`); box.appendChild(w); });
    const w = document.createElement("div"); w.className = "lv"; w.append(cv(sh.back, 40, 0, 0, TILE)); w.insertAdjacentHTML("beforeend", "<small>奥</small>"); box.appendChild(w);
    document.getElementById("bake-" + m.key).textContent = `テクスチャを焼く時間 ${ms.toFixed(1)}ms`;
    document.getElementById("stat").textContent = `アセット ${Object.keys(SVG_ASSETS).length} 個 ・ テクスチャ ${texStats.mats}/${MAT_LIST.length} 素材 (${fmtMB(texStats.bytes)}、${texStats.bakeMs.toFixed(0)}ms)`;
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);

  // ---- 背景の切り替え (暗い背景 / 明るい背景で輪郭や色の見え方を確かめる) ----
  const setBg = v => { document.documentElement.dataset.bg = v; document.getElementById("bgDark").classList.toggle("on", v === "dark"); document.getElementById("bgLight").classList.toggle("on", v === "light"); };
  document.getElementById("bgDark").onclick = () => setBg("dark");
  document.getElementById("bgLight").onclick = () => setBg("light");
})();
