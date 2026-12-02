"use strict";
/* =========================================================
   render/crystal-panel.js - 大水晶の表示板 (司令塔の大水晶のすぐ上。基地が見えている間はいつも出す。ユーザーの指示)

   上の段: [フラグメント] 削れる数  いま削れる回数 / 上限 … 共鳴 (data/station.js の FRAG_*) を FRAG_COST で割った数。目盛りのバー
           0 なら数と縁が赤い。0 のまま武器を当てると縁が赤く点滅する (削れない)
   下の段: [水晶] 大水晶  残りの HP (1 ずつ減るのが見えるよう、略さずに全部の桁) とバー
   削れるたびにバーが白く光り、減った分は白い帯が遅れて追いかける。大水晶が壊れたら出さない

   大きさはズームに合わせて少しだけ変える (字が読める大きさを保つ)。大水晶が画面にあるのに板が上へはみ出すときは、画面の中へ寄せる
   板と字は1枚の画像に焼いておき、数が変わったときだけ (CP_REDRAW_MS に1回まで) 焼き直す。毎フレームは drawImage とバーの四角だけ
   ========================================================= */

const CP_W = 200, CP_H = 66, CP_PAD = 4, CP_TIP = 7;        // 板の大きさ・焼く余白・大水晶を指す三角の高さ (CSS px。k = 1 のとき)
const CP_BAKE = 3, CP_REDRAW_MS = 100;                      // 焼く倍率・焼き直す間隔
const CP_X0 = 36, CP_X1 = CP_W - 10;                        // 字とバーの左右
const CP_BAR_Y = 26, CP_BAR_H = 9, CP_HP_Y = 54, CP_HP_H = 5; // バーの上端と高さ (削れる数 / 残りの HP)
const CP_FAM = '"Avenir Next","Hiragino Sans","Segoe UI",system-ui,sans-serif';
const CP_LABEL = "700 11px " + CP_FAM, CP_NUM = "800 19px " + CP_FAM, CP_SUB = "700 11px " + CP_FAM, CP_HPNUM = "800 13px " + CP_FAM;
const CP_MAX = FRAG_CHARGE_MAX / FRAG_COST;                 // 溜められる「削れる数」の上限
const cpanel = { cv: null, g: null, ready: -1, hp: -1, at: -1e9, lag: 0, lagT: 0, shown: false, bottom: 0 };   // bottom = 板の下の端 (三角の先。画面の CSS px)

// 板と字を焼く (数が変わったときだけ)
function cpBake(ready){
  const P = cpanel;
  if (!P.cv){
    P.cv = document.createElement("canvas"); P.g = P.cv.getContext("2d");
    P.cv.width = (CP_W + CP_PAD * 2) * CP_BAKE; P.cv.height = (CP_H + CP_TIP + CP_PAD * 2) * CP_BAKE;
  }
  const g = P.g, hot = ready > 0;
  g.setTransform(CP_BAKE, 0, 0, CP_BAKE, CP_PAD * CP_BAKE, CP_PAD * CP_BAKE);
  g.clearRect(-CP_PAD, -CP_PAD, CP_W + CP_PAD * 2, CP_H + CP_TIP + CP_PAD * 2);
  // 板: 角を落とした形 + 大水晶を指す三角
  g.beginPath();
  g.moveTo(8, 0); g.lineTo(CP_W - 8, 0); g.lineTo(CP_W, 8); g.lineTo(CP_W, CP_H - 8); g.lineTo(CP_W - 8, CP_H);
  g.lineTo(CP_W / 2 + 9, CP_H); g.lineTo(CP_W / 2, CP_H + CP_TIP); g.lineTo(CP_W / 2 - 9, CP_H);
  g.lineTo(8, CP_H); g.lineTo(0, CP_H - 8); g.lineTo(0, 8); g.closePath();
  const gr = g.createLinearGradient(0, 0, 0, CP_H);
  gr.addColorStop(0, "rgba(34,22,66,.95)"); gr.addColorStop(1, "rgba(9,6,20,.95)");
  g.fillStyle = gr; g.fill();
  g.lineWidth = 1.5; g.strokeStyle = hot ? "#c79bff" : "#ff5a4d"; g.stroke();
  g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(9, 1.4, CP_W - 18, 1);   // 上の縁のつや
  // バーの溝
  g.fillStyle = "#05030c"; g.fillRect(CP_X0 - 1, CP_BAR_Y - 1, CP_X1 - CP_X0 + 2, CP_BAR_H + 2); g.fillRect(CP_X0 - 1, CP_HP_Y - 1, CP_X1 - CP_X0 + 2, CP_HP_H + 2);
  // 字
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.font = CP_LABEL; g.fillStyle = "#d9c8ff"; g.fillText("削れる数", CP_X0, 20); g.fillStyle = "#a99bc9"; g.fillText("大水晶", CP_X0, 49.5);
  g.textAlign = "right";
  g.font = CP_SUB; g.fillStyle = "#a99bc9";
  const max = "/ " + fmt(CP_MAX), w = g.measureText(max).width || 34;
  g.fillText(max, CP_X1, 20);
  g.font = CP_NUM; g.fillStyle = hot ? "#ffffff" : "#ff6b5e"; g.fillText(String(ready), CP_X1 - w - 4, 20.5);
  g.font = CP_HPNUM; g.fillStyle = "#e8dcff"; g.fillText(state.crystalHp.toLocaleString("en-US"), CP_X1, 50);
  P.ready = ready; P.hp = state.crystalHp;
}

// sx, sy = 基地の中心の画面の位置 / S = ズーム / A = 焼いた部品 (render/base.js の baseArt)
function drawCrystalPanel(now, sx, sy, S, A){
  const P = cpanel;
  P.shown = false;
  const bottom = sy + (CRYSTAL_DY + CRYSTAL_RY) * S;
  if (state.crystalHp <= 0 || S < 0.28 || bottom < 0 || sy + (CRYSTAL_DY - 50) * S > CH) return;
  const ready = fragReady();
  if ((ready !== P.ready || state.crystalHp !== P.hp) && (now - P.at >= CP_REDRAW_MS || now < P.at)){ P.at = now; cpBake(ready); }
  const k = clamp(0.6 + 0.4 * S, 0.72, 1.4), x = sx - CP_W / 2 * k;
  const y = Math.max(8, sy + (CRYSTAL_DY - 48) * S - (CP_H + CP_TIP) * k);   // 大水晶の頂のすぐ上 (画面の上へはみ出すなら中へ)
  P.shown = true; P.bottom = y + (CP_H + CP_TIP) * k;
  ctx.globalAlpha = 1;
  ctx.drawImage(P.cv, x - CP_PAD * k, y - CP_PAD * k, (CP_W + CP_PAD * 2) * k, (CP_H + CP_TIP + CP_PAD * 2) * k);
  // アイコン
  uaXf(x + 6 * k, y + 8 * k, 0); uaImg(A.frag || (A.frag = svgBake("ui/frag", 3)), 0, 0, k);
  uaXf(x + 8 * k, y + 39 * k, 0); uaImg(A.matCrystal || (A.matCrystal = svgBake("mat/crystal", 1.3)), 0, 0, k * 0.42);
  uaEnd();
  // 削れる数のバー: 減った分は白い帯が遅れて追いかける
  const v = Math.min(1, state.fragCharge / FRAG_CHARGE_MAX), dt = clamp((now - P.lagT) / 1000, 0, 0.1);
  P.lagT = now;
  P.lag = P.lag > v ? Math.max(v, P.lag - (0.04 + (P.lag - v) * 3) * dt) : v;
  const bw = (CP_X1 - CP_X0) * k, bx = x + CP_X0 * k, by = y + CP_BAR_Y * k, bh = CP_BAR_H * k;
  if (P.lag > v){ ctx.globalAlpha = 0.75; ctx.fillStyle = "#ffffff"; ctx.fillRect(bx + bw * v, by, bw * (P.lag - v), bh); ctx.globalAlpha = 1; }
  ctx.fillStyle = "#b07bff"; ctx.fillRect(bx, by, bw * v, bh);
  ctx.fillStyle = "#dcc4ff"; ctx.fillRect(bx, by, bw * v, bh * 0.35);   // 上のつや
  const fl = (now - crystal.fragAt) / 180;
  if (fl >= 0 && fl < 1){ ctx.globalAlpha = 0.7 * (1 - fl); ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, bw * v, bh); ctx.globalAlpha = 1; }
  ctx.fillStyle = "#05030c";
  for (let q = 1; q < 8; q++) ctx.fillRect(bx + bw * q / 8 - 0.5, by, 1, bh);   // 目盛り (上限の 1/8 ごと)
  // 残りの HP のバー
  ctx.fillStyle = "#8f6cff"; ctx.fillRect(bx, y + CP_HP_Y * k, bw * state.crystalHp / CRYSTAL_HP, CP_HP_H * k);
  // 削れないのに当てている: 縁が赤く点滅
  const dn = now - crystal.denyAt;
  if (ready <= 0 && dn >= 0 && dn < 400){
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 50); ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 2 * k;
    ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2); ctx.lineWidth = 1; ctx.globalAlpha = 1;
  }
}
