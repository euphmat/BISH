"use strict";
/* =========================================================
   ui/title.js - タイトル画面のイラスト (SVG)
   はじまりの星の縁: 大樹と花の草原、空に浮かぶ雲、地中の洞窟のキノコ。
   その真ん中で、自機がドリルを地面に押し当てて掘っている。
   ブロックの色は本物の素材の色、自機とドリルは render/art.js と同じ SVG を使う。
   ========================================================= */

function titleArtSVG(){
  const W = 420, H = 230, CX = 210, CY = 650, R = 480, CELL = 10, GW = W / CELL, GH = H / CELL;
  const grid = Array.from({ length: GH }, () => new Array(GW).fill(null));
  const put = (gx, gy, m) => { if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) grid[gy][gx] = m; };
  const surfY = gx => CY - Math.sqrt(R * R - Math.pow(gx * CELL + CELL / 2 - CX, 2));   // 地表の y (px)

  // 地面
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++){
    const y = gy * CELL + CELL / 2, d = (y - surfY(gx)) / CELL;
    if (d < 0) continue;
    let m;
    if (d < 1) m = gx > 30 && gx < 37 ? "sand" : "grass";
    else if (d < 3.2) m = gx > 30 && gx < 37 ? "sand" : gx < 12 ? "humus" : "soil";
    else if (d < 5) m = vnoise(gx / 3, gy / 3, 9) > 0.68 ? "clay" : "soil";
    else m = vnoise(gx / 3, gy / 3, 10) > 0.5 ? "stone" : "soil";
    put(gx, gy, m);
  }
  // 洞窟 (右下) と光るキノコ
  for (let gy = 19; gy < GH; gy++) for (let gx = 27; gx < 36; gx++){
    if (Math.hypot((gx - 31.5) / 4.2, (gy - 21) / 1.6) < 1) put(gx, gy, "cave");
  }
  [[28, 22], [33, 22], [30, 20]].forEach(([x, y]) => put(x, y, "mushroom"));
  // 掘った穴 (ドリルの先)
  for (let gy = 16; gy < 19; gy++) for (let gx = 20; gx < 22; gx++) if (grid[gy][gx]) put(gx, gy, "dug");
  // 大樹 (左) と小さな木 (右)
  const tree = (gx, trunk, rc, fruit) => {
    const base = Math.floor(surfY(gx) / CELL);
    for (let k = 1; k <= trunk; k++){ put(gx, base - k, "wood"); put(gx + 1, base - k, "wood"); }
    const cy = base - trunk - rc * 0.4, cx = gx + 0.5;
    for (let y = Math.floor(cy - rc - 1); y <= cy + rc + 1; y++) for (let x = Math.floor(cx - rc - 1.5); x <= cx + rc + 1.5; x++){
      if (Math.hypot((x + 0.5 - cx) / 1.25, y + 0.5 - cy) < rc * (0.82 + 0.3 * vnoise(x * 0.7, y * 0.7, 4)) && !grid[y]?.[x])
        put(x, y, fruit && hash2(x, y, 61) < 0.08 ? "fruit" : "leaves");
    }
  };
  tree(6, 7, 3.6, true);
  tree(37, 3, 2.2, false);
  // 花
  for (let gx = 10; gx < 30; gx++){
    if (gx >= 18 && gx <= 23) continue;
    if (hash2(gx, 1, 62) < 0.4){ const base = Math.floor(surfY(gx) / CELL); if (!grid[base - 1]?.[gx]) put(gx, base - 1, "flower"); }
  }
  // 雲 (右上)
  for (let gy = 1; gy < 6; gy++) for (let gx = 27; gx < 39; gx++){
    if (Math.hypot((gx - 31) / 3, gy - 3.4) < 1.15 || Math.hypot((gx - 35) / 2.4, gy - 3.8) < 1.1) put(gx, gy, "cloud");
  }

  let blocks = "", glow = "";
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++){
    const m = grid[gy][gx];
    if (!m) continue;
    const x = gx * CELL, y = gy * CELL;
    if (m === "cave" || m === "dug"){
      blocks += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${rgbStr(shade(MATS[MAT_ID.stone].rgb, 0.22))}"/>`;
      continue;
    }
    const c = shade(MATS[MAT_ID[m]].rgb, 0.86 + hash2(gx, gy, 502) * 0.24);
    blocks += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${rgbStr(c)}"/>`;
    const air = (dx, dy) => { const n = grid[gy + dy]?.[gx + dx]; return !n || n === "cave" || n === "dug"; };
    if (air(0, -1)) blocks += `<rect x="${x}" y="${y}" width="${CELL}" height="1.6" fill="rgba(255,255,255,.28)"/>`;
    if (air(0, 1)) blocks += `<rect x="${x}" y="${y + CELL - 1.6}" width="${CELL}" height="1.6" fill="rgba(0,0,0,.35)"/>`;
    if (m === "mushroom") glow += `<circle cx="${x + 5}" cy="${y + 5}" r="13" fill="url(#ttGlow)"/>`;
  }
  let stars = "";
  for (let k = 0; k < 46; k++){
    const x = hash2(k, 1, 501) * W, y = hash2(k, 2, 501) * 140, r = 0.4 + hash2(k, 3, 501) * 1.1;
    stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.25 + hash2(k, 4, 501) * 0.6).toFixed(2)}"/>`;
  }
  // 火花 (CSS でまたたかせる)
  let sparks = "";
  for (let k = 0; k < 9; k++){
    const a = -Math.PI / 2 + (hash2(k, 5, 503) - 0.5) * 2.4, l = 10 + hash2(k, 6, 503) * 26;
    const x1 = 210 + Math.cos(a) * 4, y1 = 160 + Math.sin(a) * 4, x2 = 210 + Math.cos(a) * l, y2 = 160 + Math.sin(a) * l;
    sparks += `<line class="t-spark" style="animation-delay:${(hash2(k, 7, 503) * 0.6).toFixed(2)}s" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${k % 3 ? "#ffd27a" : "#ffffff"}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs>
      <radialGradient id="ttAtm" cx="${CX}" cy="${CY}" r="${R + 60}" gradientUnits="userSpaceOnUse"><stop offset=".86" stop-color="#5ab0ff" stop-opacity=".42"/><stop offset="1" stop-color="#5ab0ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="ttHeat" cx="210" cy="164" r="14" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffc060" stop-opacity=".8"/><stop offset="1" stop-color="#ff6a1a" stop-opacity="0"/></radialGradient>
      <radialGradient id="ttGlow"><stop offset="0" stop-color="#3fd6c6" stop-opacity=".7"/><stop offset="1" stop-color="#3fd6c6" stop-opacity="0"/></radialGradient>
      <linearGradient id="ttFl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7df9ff" stop-opacity="0"/><stop offset="1" stop-color="#7df9ff" stop-opacity=".9"/></linearGradient>
    </defs>
    ${stars}
    <circle cx="${CX}" cy="${CY}" r="${R + 60}" fill="url(#ttAtm)"/>
    ${blocks}
    <g style="mix-blend-mode:screen">${glow}</g>
    <g class="t-ship">
      <path d="M194.5 79 L197.8 48 L201 79Z M219 79 L222.2 48 L225.4 79Z" fill="url(#ttFl)" class="t-flame"/>
      <g transform="translate(210 107) rotate(90) scale(1.55)">${svgBody("ship/body", "tt")}<g transform="translate(${SLOTS.nose.x} 0)">${svgBody("equip/drill_starter", "ttd", { anim: true })}</g></g>
    </g>
    <circle cx="210" cy="164" r="14" fill="url(#ttHeat)" class="t-heat"/>
    ${sparks}
  </svg>`;
}
$("titleArt").innerHTML = titleArtSVG();
