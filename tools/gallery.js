"use strict";
/* =========================================================
   tools/gallery.js - アセット図鑑の中身
   素材 (星ごと。アイコン + ブロックのテクスチャの明るさ4段) / 自機と装備 (メインウェポン・サブウェポン・ボット・ボム) / 覚醒の段 (覚醒 3・6・最大の絵と追加効果の絵) / 宇宙基地 / 増設基地 / 化石 (博物館・標本・化石ボット) / UI アイコン / 全アセットの一覧 (大きさ)
   ========================================================= */

(() => {
  const out = document.getElementById("out");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- 素材 ----
  let html = `<h2 id="sec-mat">素材 <small>${MAT_LIST.length} 種 ・ アイコン (mat/キー) と、ブロックのテクスチャ (128px のシート / 明るさ4段)</small></h2>`;
  for (let k = 0; k < STARS.length; k++){
    const ms = MAT_LIST.filter(m => m.star === k);
    if (!ms.length) continue;
    html += `<h3 class="sub">${esc(STARS[k].name)} <small>${ms.length} 種${STARS[k].liq ? " ・ 流れるもの: " + esc(MATS[MAT_ID[STARS[k].liq]].name) : ""}</small></h3><div class="grid mats">`;
  for (const m of ms){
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
  }

  // ---- 自機と装備 ----
  html += `<h2 id="sec-ship">自機と装備 <small>格納庫と同じ合成 (shipComposite) ・ 装備は単体でも表示</small></h2><div class="big">`;
  html += `<div class="card">${shipComposite({ animate: true })}<div class="lbl">自機 + 装備中の装備 <code>ship/body</code></div></div>`;
  const full = {};
  for (const [k, e] of Object.entries(EQUIPS)) if (!full[e.slot]) full[e.slot] = k;   // スロットごとに最初の装備を全部付けた姿
  html += `<div class="card">${shipComposite({ animate: true, equip: full })}<div class="lbl">全スロットに装備</div></div>`;
  for (const [k, e] of Object.entries(EQUIPS)){
    const cost = e.cost ? " ・ 制作: " + Object.entries(e.cost).map(([m, n]) => `${esc(MATS[MAT_ID[m]].name)} ${n}`).join(" + ") : "";
    html += `<div class="card">${svgInline(e.art, "", { anim: true })}<div class="lbl">${esc(e.name)} <code>${e.art}</code> ・ ${SLOTS[e.slot].name} ・ ${e.dmg ? `威力 ${e.dmg.join(" → ")} (強化 ${e.dmg.length} 段) × ${e.hz}回/秒` : e.grab ? `回収範囲 ${e.grab[0]} → ${e.grab[e.grab.length - 1]} (強化 ${e.grab.length} 段)` : `${esc(e.stat)} ${e.pow[0]} → ${e.pow[e.pow.length - 1]}${esc(e.unit || "")} (強化 ${e.pow.length} 段)`}${cost}</div></div>`;
    if (e.icon) html += `<div class="card">${svgInline(e.icon, "")}<div class="lbl">一覧のアイコン <code>${e.icon}</code></div></div>`;
  }
  for (const n of ["ship/flame", "ship/ghost", "ship/shadow", "ship/pod", "equip/drill_heat", "equip/bomb_rack", "equip/soil_ball", "fx/soil_burst",
                   "fx/water_drop", "fx/water_splash", "fx/water_flash", "fx/sand_grain", "fx/sand_puff", "fx/sand_flash", "equip/mushroom_ball", "fx/spore_burst", "fx/spore_cloud",
                   "equip/bot_flower_petals", "equip/bot_flower_leaves", "equip/bot_flower_core", "fx/flower_glow",
                   "fx/ice_flash", "fx/ice_flake", "fx/ice_hit", "fx/frost", "equip/coral_rang", "equip/boom_mount", "fx/snow_ball", "fx/snow_flash", "fx/snow_burst",
                   "equip/worm_head", "equip/worm_seg", "equip/worm_saddle", "equip/worm_tail", "equip/fruit_ball", "equip/fruit_seed", "fx/fruit_burst", "fx/seed_burst",
                   "equip/drill_spark", "fx/volt_spark", "fx/prism_hit", "fx/mirror_ball", "equip/moss_ball", "fx/moss_burst", "fx/moss_spore", "fx/moss_lamp", "fx/moss_tuft",
                   "equip/hammer_mount", "equip/hammer_head", "fx/hammer_link", "fx/hammer_star", "equip/steam_glow"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  for (const k of [1, 2, 3]) html += `<div class="card">${svgCompose(SHIP_VB, [{ name: "ship/body" }, { name: "ship/coat", args: { k } }])}<div class="lbl"><code>ship/coat</code> 耐圧コート 段 ${k}</div></div>`;
  html += `<div class="card">${svgInline("equip/blade_leaf_one", "", { lo: true })}<div class="lbl"><code>equip/blade_leaf_one</code> 下の翼用 (lo)</div></div>`;
  html += `<div class="card">${svgInline("equip/gun_sand_one", "", { lo: true })}<div class="lbl"><code>equip/gun_sand_one</code> 下の翼用 (lo)</div></div>`;
  html += `</div>`;

  // ---- 覚醒の段 (覚醒 3・6・最大で見た目が大きく変わる。絵は js/svg/awake-equip.js・awake-nature.js、効果の絵は js/svg/awake-fx.js) ----
  {
    const T = AWAKE_TIERS, tierLbl = t => t ? `覚醒 ${T[t - 1]}${t === 3 ? " (最大)" : ""}` : "はじめ";
    const row = (name, lbl, args) => `<div class="awk">${[0, 1, 2, 3].map(t => { const n = name + AWK_SUFFIX[t];
      return `<div>${svgHas(n) ? svgInline(n, "", args) : ""}<small>${lbl(t)}</small></div>`; }).join("")}</div>`;
    html += `<h2 id="sec-awk">覚醒の段 <small>覚醒 ${T.join("・")} で装備の絵が変わる (名前 + ${AWK_SUFFIX.slice(1).join(" / ")}) ・ 段ごとに攻撃の追加効果</small></h2><div class="big">`;
    for (const e of Object.values(EQUIPS)){
      if (!e.awk) continue;
      html += `<div class="card">${row(e.art, t => tierLbl(t) + (t ? ` 「${esc(e.awk[t - 1].name)}」` : ""), { anim: true })}<div class="lbl">${esc(e.name)} <code>${e.art}</code></div></div>`;
      if (e.icon) html += `<div class="card">${row(e.icon, tierLbl)}<div class="lbl">一覧のアイコン <code>${e.icon}</code></div></div>`;
    }
    for (const n of ["equip/blade_leaf_spin", "equip/bot_flower_back", "equip/bot_flower_petals", "equip/bomb_rack", "equip/soil_ball", "equip/mushroom_ball", "equip/fruit_ball",
                     "equip/coral_rang", "fx/snow_ball", "equip/worm_head", "equip/worm_seg", "equip/worm_saddle", "equip/worm_tail", "equip/moss_ball", "equip/hammer_head"])
      html += `<div class="card">${row(n, tierLbl)}<div class="lbl">キャンバスで焼く部品 <code>${n}</code></div></div>`;
    for (const n of Object.keys(SVG_ASSETS).filter(n => n.startsWith("fx/awk_"))) html += `<div class="card fx">${svgInline(n, "")}<div class="lbl">攻撃の追加効果 <code>${n}</code></div></div>`;
    // 覚醒の追加効果のバッジ (強化の詳細の覚醒メーター): 六角形の枠 awk/frame_<段> にアイコン awk/<装備>_<段> を重ねる (js/svg/awake-icons.js)
    const badge = (k, t) => svgCompose([0, 0, 32, 32], [{ name: "awk/frame_" + t }, { name: `awk/${k}_${t}`, transform: "translate(7 7) scale(.75)" }]);
    for (const [k, e] of Object.entries(EQUIPS)){
      if (!e.awk) continue;
      const Te = awakeTiers(e);
      html += `<div class="card"><div class="awk">${[1, 2, 3].map(t => `<div>${badge(k, t)}<small>${awakeWord(e)} ${Te[t - 1]} 「${esc(e.awk[t - 1].name)}」</small></div>`).join("")}</div><div class="lbl">覚醒のバッジ ${esc(e.name)} <code>awk/${k}_1〜3</code></div></div>`;
    }
    html += `</div>`;
  }

  // ---- 宇宙基地 (キャンバスで描くものを、DOM で重ねて見せる。並べ方は render/base.js の drawBase と同じ) ----
  html += `<h2 id="sec-base">宇宙基地 <small>base/* ・ ワールドの大きさ (ブロック 1 辺 = 24) ・ 外壁に囲まれた要塞。左右の翼が倉庫 ・ リングはゲームの中でゆっくり回る</small></h2><div class="big">`;
  {
    const W = BASE_HALF_W, th = BASE_WALL, parts = [];
    for (const y of [-130, 40]) parts.push({ name: "base/panel", transform: `translate(${W - 6} ${y}) scale(1.3)` }, { name: "base/panel", transform: `translate(${-W + 6} ${y}) scale(-1.3 1.3)` });
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 6; tx++) parts.push({ name: "base/floor", transform: `translate(${-W + th + tx * 118} ${BASE_TOP + th + ty * 92})` });
    parts.push({ name: "base/runway", transform: "translate(0 106)" });
    for (let j = 0; j < WH_COLS * WH_ROWS * 2; j++){
      const [x, y] = baseBayXY(j), m = MAT_LIST[j];
      parts.push({ name: "base/bay", transform: `translate(${x} ${y})` });
      if (!m) continue;
      const n = (j * 7) % 16;   // 見本: 区画ごとにちがう数の素材のアイコン (山の並びは render/base.js の WH_PILE_X / WH_PILE_Y)
      for (let k = 0; k < n; k++) parts.push({ name: "mat/" + m.key, transform: `translate(${x + WH_PILE_X[k] - 8} ${y + WH_PILE_Y[k] - 8}) scale(${(WH_ICON / 48).toFixed(4)})` });
      parts.push({ name: "mat/" + m.key, transform: `translate(${x + 3.5} ${y + 3.5}) scale(.25)` });
    }
    parts.push({ name: "base/bridge", transform: "translate(0 -182)" }, { name: "base/crystal", transform: "translate(0 -180)" }, { name: "base/ring" }, { name: "base/hub" });
    for (let k = 0; k < 8; k++) parts.push({ name: "base/wall", transform: `translate(${-W + k * 95} ${BASE_TOP})` });
    for (let k = 0; k < 3; k++) parts.push({ name: "base/wall", transform: `translate(${-W + k * 95} ${BASE_BOT}) scale(1 -1)` }, { name: "base/wall", transform: `translate(${BASE_GATE + k * 95} ${BASE_BOT}) scale(1 -1)` });
    const side = (BASE_BOT - BASE_TOP - th * 2) / 4;
    for (let k = 0; k < 4; k++) parts.push({ name: "base/wall", transform: `translate(${-W} ${BASE_BOT - th - k * side}) rotate(-90) scale(${side / 95} 1)` }, { name: "base/wall", transform: `translate(${W} ${BASE_TOP + th + k * side}) rotate(90) scale(${side / 95} 1)` });
    for (const [x, y] of [[-W, BASE_TOP], [W, BASE_TOP], [-W, BASE_BOT], [W, BASE_BOT]]) parts.push({ name: "base/tower", transform: `translate(${x} ${y})` });
    parts.push({ name: "base/gatepost", transform: `translate(${-BASE_GATE} ${BASE_BOT - th / 2})` }, { name: "base/gatepost", transform: `translate(${BASE_GATE} ${BASE_BOT - th / 2})` });
    parts.push({ name: "ship/body", transform: "rotate(90) scale(.75)" });
    html += `<div class="card" style="width:100%">${svgCompose([-560, -300, 1120, 520], parts, "", "width:100%;height:auto;max-width:1120px")}<div class="lbl">宇宙基地の全体 + 入港した自機 (倉庫の素材の山の数は見本)</div></div>`;
  }
  for (const n of ["base/floor", "base/wall", "base/tower", "base/gatepost", "base/bridge", "base/crystal", "base/crystal_broken", "base/shard", "base/glint", "base/runway", "base/bay", "base/ring", "base/hub", "base/panel"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  html += `<div class="card">${svgCompose([-48, -48, 96, 76], [{ name: "base/crystal" }, { name: "base/crystal_crack", args: { k: 6 } }])}<div class="lbl"><code>base/crystal_crack</code> ひびの段 6 (いちばん削れた)</div></div>`;
  // 星核砲 (js/svg/cannon.js。宇宙基地の真上に浮かぶ。まだの部品は設計図の点線)
  for (const k of [0, 3, 7, 10]) html += `<div class="card">${svgInline("base/cannon", "", { k })}<div class="lbl"><code>base/cannon</code> 星核砲 ${k} / 10</div></div>`;
  for (const n of ["fx/cannon_glow", "ui/cannon", "star/neon", "star/none"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  html += `</div>`;

  // ---- 増設基地 (js/svg/outpost.js。惑星の外を向くように回して描く: render/outpost.js) ----
  html += `<h2 id="sec-out">増設基地 <small>out/* ・ 西 (緑)・東 (橙)・南 (青) ・ 左のサイロの窓に格納庫の量のバー ・ 屋根に輸送便</small></h2><div class="big">`;
  OUT_COLORS.forEach((c, k) => { html += `<div class="card">${svgCompose([-160, -156, 320, 236], [{ name: "out/station", args: { c } }, { name: "out/shuttle", args: { c }, transform: `translate(0 ${OUT_SHUTTLE_Y})` }])}<div class="lbl"><code>out/station</code> + <code>out/shuttle</code> 基地 ${k}</div></div>`; });
  html += `<div class="card">${svgInline("out/site", "")}<div class="lbl"><code>out/site</code> まだ建てていない場所</div></div>`;
  html += `<div class="card">${svgInline("out/shuttle", "", { c: OUT_COLORS[0] })}<div class="lbl"><code>out/shuttle</code> 輸送便</div></div>`;
  html += `</div>`;

  // ---- 遺跡 (js/svg/ruins.js。遺跡の素材で作る ゴーレムとワープ門: render/ruins.js) ----
  html += `<h2 id="sec-ruin">遺跡 <small>golem/* gate/* ・ 遺跡のゴーレム (胴・腕・背中の蔦の網。3 段階に進化すると見た目が変わる) ・ ワープ門 (石の環と虹色の渦。西 = 緑・東 = 橙)</small></h2><div class="big">`;
  {
    // 進化の段 (ユーザーの指示: 1 = 攻撃を覚える・2 = 高速移動・3 = ファンネル。段ごとに golem/body・golem/arm の絵が変わる。数字と名前は js/data/ruins.js)
    const GOL_T = ["攻撃を覚える", "高速移動", "ファンネル"], gTier = t => t ? `進化 ${t}${t === 3 ? " (最大)" : ""} ${GOL_T[t - 1]}` : "はじめ";
    const gBox = t => { const [, y, w, h] = GOLEM_VB[t]; return [-(w / 2 + 22), y - 14, w + 44, h + 40]; };
    for (const t of [0, 1, 2, 3]){
      const bd = "golem/body" + AWK_SUFFIX[t], am = "golem/arm" + AWK_SUFFIX[t];
      html += `<div class="card">${svgCompose(gBox(t), [{ name: "golem/bag", transform: "translate(-17 -4)" }, { name: am, transform: "translate(-19 -8) rotate(-6)" }, { name: bd }, { name: am, transform: "translate(19 -8) rotate(9)" }])}<div class="lbl">遺跡のゴーレム (組み立て) ${gTier(t)}</div></div>`;
    }
    html += `<div class="card">${svgCompose([-50, -80, 100, 116], [{ name: "golem/arm", transform: "translate(-19 -8) rotate(146)" }, { name: "golem/body" }, { name: "golem/arm", transform: "translate(19 -8) rotate(-146)" }])}<div class="lbl">持ち上げる腕</div></div>`;
    const gRow = (name, lbl) => `<div class="awk">${[0, 1, 2, 3].map(t => { const n = name + AWK_SUFFIX[t];
      return `<div>${svgHas(n) ? svgInline(n, "") : ""}<small>${lbl(t)}</small></div>`; }).join("")}</div>`;
    for (const n of ["golem/body", "golem/arm", "ui/golem"]) html += `<div class="card">${gRow(n, gTier)}<div class="lbl">進化の段 <code>${n}${AWK_SUFFIX.slice(1).join(" / ")}</code></div></div>`;
    html += `<div class="card"><div class="awk">${[1, 2, 3].map(t => `<div>${svgCompose([0, 0, 32, 32], [{ name: "awk/frame_" + t }, { name: `awk/golem_${t}`, transform: "translate(7 7) scale(.75)" }])}<small>${gTier(t)}</small></div>`).join("")}</div><div class="lbl">進化のバッジ <code>awk/golem_1〜3</code></div></div>`;
    for (const lit of [0, 1]) html += `<div class="card">${svgInline("golem/funnel", "", { lit })}<div class="lbl"><code>golem/funnel</code> 虹晶のファンネル (進化 3)${lit ? " 撃つとき (lit)" : ""}</div></div>`;
  }
  for (const n of ["golem/body", "golem/arm", "golem/bag", "gate/swirl", "gate/site"]) html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  OUT_COLORS.slice(0, 2).forEach((c, k) => { html += `<div class="card">${svgCompose([-58, -58, 116, 116], [{ name: "gate/swirl" }, { name: "gate/arch", args: { c } }])}<div class="lbl"><code>gate/arch</code> + <code>gate/swirl</code> ${["西", "東"][k]}</div></div>`; });
  html += `</div>`;

  // ---- 化石 (js/svg/fossil.js。博物館は宇宙基地の上に浮かぶ: render/museum.js) ----
  html += `<h2 id="sec-fos">化石 <small>fos/* ・ 標本は見つけた部位だけ骨 (ほかは青写真) ・ 博物館と太古の卵 ・ 化石ボット (よみがえった古代の相棒) のコマ</small></h2><div class="big">`;
  {
    const parts = [{ name: "fos/museum" }];
    MUS_CASE_X.forEach((x, k) => { const key = Object.keys(FOS_ART)[k]; parts.push({ name: "fos/" + key, args: { have: [15, 5, 1, 0][k] }, transform: `translate(${x} ${MUS_CASE_Y}) scale(${MUS_SPEC_S})` }, { name: "fos/glass", transform: `translate(${x} ${MUS_CASE_Y})` }); });
    parts.push({ name: "fos/egg", transform: `translate(0 ${MUS_EGG_Y})` });
    html += `<div class="card" style="width:100%">${svgCompose([-290, -170, 580, 240], parts, "", "width:100%;height:auto;max-width:1000px")}<div class="lbl">化石の博物館 (標本は見本: 4 / 2 / 1 / 0 部位)</div></div>`;
    html += `<div class="card" style="width:100%">${svgCompose([-290, -170, 580, 240], [{ name: "fos/museum", args: { on: true } }].concat(MUS_CASE_X.flatMap((x, k) => [{ name: "fos/" + Object.keys(FOS_ART)[k], args: { have: 15, glow: true }, transform: `translate(${x} ${MUS_CASE_Y}) scale(${MUS_SPEC_S})` }, { name: "fos/glass", transform: `translate(${x} ${MUS_CASE_Y})` }]), [{ name: "fos/egg", args: { on: true }, transform: `translate(0 ${MUS_EGG_Y})` }]), "", "width:100%;height:auto;max-width:1000px")}<div class="lbl">太古の目覚めのあと</div></div>`;
  }
  for (const k of Object.keys(FOS_ART)) for (const have of [15, 0]) html += `<div class="card">${svgInline("fos/" + k, "", { have })}<div class="lbl"><code>fos/${k}</code> ${have ? "全部" : "まだ"}</div></div>`;
  for (const on of [false, true]) html += `<div class="card">${svgInline("fos/egg", "", { on })}<div class="lbl"><code>fos/egg</code> ${on ? "かえった" : ""}</div></div>`;
  for (const [n, fs] of [["equip/bot_trilo", [0, 1]], ["equip/bot_ammo", [0, 1]], ["equip/bot_ptera", [0, 1, 2]], ["equip/bot_rex", [0, 1]]])
    for (const f of fs) html += `<div class="card">${svgInline(n, "", { f })}<div class="lbl"><code>${n}</code> コマ ${f}</div></div>`;
  html += `<div class="card">${svgInline("equip/bot_rex_jaw", "")}<div class="lbl"><code>equip/bot_rex_jaw</code> 下あご</div></div>`;
  html += `</div>`;

  // ---- 宝石 (ジェム。素材を壊すと超低確率で出る。部位ごとに効果がちがう) ----
  html += `<h2 id="sec-gem">宝石 <small>${GEM_KEYS.length} 種 ・ 素材ごとに 1 種類 ・ 挿す部位 (機首 / 両翼 / ボット / ボム / 機体) で切り方がちがう</small></h2><div class="grid">`;
  for (const k of GEM_KEYS){
    const g = GEMS[k];
    html += `<div class="card"><div class="ico">${svgInline("gem/" + k, "")}</div><div class="lbl"><b>${esc(g.name)}</b> <code>gem/${k}</code>
      <div class="meta">${esc(GEM_PART_NAME[g.part])} ・ ${esc(g.desc)}<br>${esc(gemInfo(g))} ・ ${g.every.toLocaleString()} 個ごと</div></div></div>`;
  }
  html += `</div><div class="grid">`;
  for (const n of ["ui/gem", "ui/socket", "ui/socket_lock", "gem/bit", "gem/edge", "gem/weight"])
    html += `<div class="card">${svgInline(n, "")}<div class="lbl"><code>${n}</code></div></div>`;
  for (const n of Object.keys(SVG_ASSETS).filter(n => n.startsWith("fx/gem_")))
    html += `<div class="card fx">${svgInline(n, "")}<div class="lbl">宝石の効果 <code>${n}</code></div></div>`;
  html += `</div>`;

  // ---- 秘宝と激レア鉱石・レアな雲 (はじまりの星に 40 種。砕くと秘宝 = 激レア武器が出る。どれも別の武器・別の攻撃) ----
  const swKeys = Object.keys(SW_ART), swTier = ["空のレアな雲", "浅い層", "深い層", "地底"];
  html += `<h2 id="sec-sword">秘宝と激レア鉱石 <small>${swKeys.length} 種 ・ 空のレアな雲 10 ・ 浅い層 / 深い層 / 地底の激レア鉱石 各 10</small></h2>`;
  for (let t = 0; t < 4; t++){
    html += `<h3>${swTier[t]}</h3><div class="grid">`;
    for (const k of swKeys.filter(k => SW_ART_TIER[k] === t)){
      html += `<div class="card"><div class="ico">${svgInline("sword/" + k, "")}</div><div class="lbl"><code>sword/${k}</code></div></div>`;
      html += `<div class="card"><div class="ico">${svgInline("ore/" + k, "")}</div><div class="lbl">${t ? "鉱石" : "雲"} <code>ore/${k}</code></div></div>`;
      for (let e = 1; e <= 3; e++)   // 進化の段 (Lv30 刻印・Lv60 双翼・Lv100 天輪。js/svg/sword-evo.js)
        html += `<div class="card"><div class="ico">${svgInline("sword/" + k + AWK_SUFFIX[e], "")}</div><div class="lbl">Lv${[0, 30, 60, 100][e]} <code>_a${e}</code></div></div>`;
    }
    html += `</div>`;
  }
  html += `<div class="grid"><div class="card">${svgInline("ui/sword", "")}<div class="lbl"><code>ui/sword</code></div></div>`;
  for (let e = 0; e <= 3; e++) html += `<div class="card fx">${svgInline("fx/sw_mount", "", { t: e })}<div class="lbl">台座 <code>fx/sw_mount</code> 段 ${e}</div></div>`;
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
