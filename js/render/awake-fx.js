"use strict";
/* =========================================================
   render/awake-fx.js - 覚醒の攻撃の追加効果を描く (game/awake.js のリング: 飛ぶもの awkShots・残るもの awkZones・広がるもの awkFx・線 awkArcs)

   絵は js/svg/awake-fx.js (と、もとからある fx/ice_hit・fx/sand_grain・fx/sand_puff)。はじめて出たときに焼き、毎フレームは drawImage だけ。
   毎フレーム配列やオブジェクトを作らない。画面の外は描かない。render/draw.js の drawEquipWorld から 1 回だけ呼ぶ (自機とサブ機の分をまとめて)
   覚醒 1 回ごとの豪華さ (ユーザーの指示): 伸びた分だけ光の粒と光の尾 (AWK_LUX・awkLux)
   ========================================================= */

/* AWK_FX と同じ番号: [アセットの名前, 半径 (絵の単位: 効果の半径がこの大きさに描かれる), 向き, 光らせるか]
   向き: 0 = 回す / 1 = 進む向き (+x) / 2 = +y を星の中心へ (雨) */
const AWK_FX_ART = [
  ["fx/awk_shock", 16, 0, 1], ["fx/awk_splash", 16, 0, 0], ["fx/awk_aqua", 4, 1, 0], ["fx/awk_h2", 16, 0, 1], ["fx/ice_hit", 11, 0, 1],
  ["fx/awk_nova", 16, 0, 1], ["fx/awk_leaf", 4, 0, 0], ["fx/awk_whirl", 16, 0, 0], ["fx/awk_slash", 5, 0, 1], ["fx/sand_grain", 2.2, 1, 0],
  ["fx/awk_storm", 16, 0, 0], ["fx/awk_dune", 16, 0, 0], ["fx/awk_pearl", 3.4, 0, 0], ["fx/awk_pool", 16, 0, 0], ["fx/awk_icicle", 2, 1, 0],
  ["fx/awk_blizzard", 16, 0, 0], ["fx/awk_rain", 16, 2, 0], ["fx/awk_drum", 16, 0, 1], ["fx/awk_acid", 2.2, 1, 0], ["fx/awk_quake", 16, 0, 0],
  ["fx/awk_rock", 3.8, 0, 0], ["fx/awk_crack", 16, 0, 1], ["fx/awk_juice", 16, 0, 0], ["fx/awk_gold", 16, 0, 1], ["fx/awk_goldfruit", 10, 0, 1],
  ["fx/awk_pod", 3.2, 0, 0], ["fx/awk_petal", 16, 0, 0], ["fx/awk_acidhit", 14, 0, 0], ["fx/sand_puff", 9, 0, 0],
  ["fx/awk_volt", 16, 0, 1], ["fx/awk_prism", 16, 0, 1], ["fx/awk_afterglow", 16, 0, 1], ["fx/awk_meteor", 4, 1, 0], ["fx/awk_crater", 16, 0, 0],
  ["fx/awk_sprout", 16, 0, 0], ["fx/awk_swing", 16, 0, 1],
  ["fx/awk_sonic", 16, 0, 1], ["fx/awk_trilo", 4, 1, 0], ["fx/awk_bubble", 4, 0, 0], ["fx/awk_pop", 16, 0, 0], ["fx/awk_gulp", 16, 0, 0],   // 化石ボットの進化
  ["fx/awk_shell", 4, 0, 0], ["fx/awk_snatch", 16, 0, 1], ["fx/awk_wind", 16, 0, 0], ["fx/awk_frenzy", 16, 0, 1], ["fx/awk_stomp", 16, 0, 0],
  ["fx/awk_roar", 16, 0, 1],
  ["fx/awk_vent", 16, 0, 0], ["fx/awk_geyser", 16, 0, 0],   // 蒸気ドリル (圧力解放・湯気 / 間欠泉)
  ["fx/awk_stake", 4, 1, 0], ["fx/awk_lava", 16, 0, 1], ["fx/awk_erupt", 16, 0, 1], ["fx/awk_ember", 4, 0, 1], ["fx/awk_flare", 16, 0, 1],   // 深い層の装備 (svg/equip-delve.js)
  ["fx/awk_haze", 16, 0, 0], ["fx/awk_tooth", 3, 0, 0], ["fx/awk_disc", 10, 0, 0], ["fx/awk_toll", 16, 0, 1], ["fx/awk_chime", 4, 0, 0],
  ["fx/awk_blast", 16, 0, 1], ["fx/awk_bullet", 4, 1, 1],
  ["fx/awk_lux", 16, 0, 1],   // 覚醒 1 回ごとの豪華さ (光の粒。下の awkLux)
  ["fx/awk_cog", 3, 0, 0], ["fx/awk_cogpop", 16, 0, 1], ["fx/awk_tock", 16, 0, 1], ["fx/awk_bell", 16, 0, 1],   // ネオンの星の装備 (svg/equip-neon.js)
  ["fx/awk_rose", 16, 0, 1], ["fx/awk_rosehit", 16, 0, 1], ["fx/awk_nave", 4, 1, 1], ["fx/awk_hum", 16, 0, 1], ["fx/awk_gasfire", 16, 0, 1], ["fx/awk_gasboom", 16, 0, 1], ["fx/awk_flap", 16, 0, 1], ["fx/awk_feather", 4, 1, 0], ["fx/awk_rustfall", 16, 0, 0], ["fx/awk_decay", 16, 0, 0], ["fx/awk_rip", 16, 0, 1], ["fx/awk_hookswing", 16, 0, 1], ["fx/awk_cogspark", 2.5, 1, 1], ["fx/awk_biggear", 16, 1, 0], ["fx/awk_shrap", 3, 1, 0], ["fx/awk_reboom", 16, 0, 1], ["fx/awk_nightfall", 16, 0, 0], ["fx/awk_mistblade", 6, 1, 1], ["fx/awk_reapring", 16, 0, 1], ["fx/awk_echo", 16, 0, 1], ["fx/awk_bellshard", 3, 1, 0], ["fx/awk_firestar", 3, 1, 1], ["fx/awk_fireburst", 16, 0, 1], ["fx/awk_cinder", 2.5, 1, 1], ["fx/awk_discharge", 16, 0, 1], ["fx/awk_neoncity", 16, 0, 1], ["fx/awk_raindrop", 3, 1, 1], ["fx/awk_umbstorm", 16, 0, 1], ["fx/awk_gnaw", 16, 0, 0], ["fx/awk_heatburst", 16, 0, 1], ["fx/awk_melt", 3, 1, 1], ["fx/awk_wedgehit", 16, 0, 1], ["fx/awk_wsplit", 16, 0, 0], ["fx/awk_scorch", 16, 0, 1], ["fx/awk_charge", 16, 0, 1], ["fx/awk_confetti", 16, 1, 0], ["fx/awk_scald", 16, 0, 1], ["fx/awk_smash", 16, 1, 0], ["fx/awk_gatshot", 3, 1, 1], ["fx/awk_incend", 16, 0, 1], ["fx/awk_fistwave", 16, 0, 1], ["fx/awk_lead", 3, 0, 0], ["fx/awk_leadmelt", 16, 0, 1], ["fx/awk_venom", 16, 0, 1], ["fx/awk_web", 16, 1, 0], ["fx/awk_overtone", 16, 0, 1], ["fx/awk_tantrum", 16, 0, 1], ["fx/awk_bass", 16, 0, 1], ["fx/awk_blink", 16, 0, 1], ["fx/awk_friction", 16, 0, 1], ["fx/awk_topple", 16, 0, 0], ["fx/awk_foxfire", 16, 0, 1], ["fx/awk_wispfly", 3, 1, 1], ["fx/awk_groove", 16, 0, 1], ["fx/awk_knot", 16, 0, 1], ["fx/awk_sinkpop", 16, 0, 1], ["fx/awk_sting", 14, 0, 1], ["fx/awk_bloom", 14, 0, 1], ["fx/awk_stitch", 14, 0, 1], ["fx/awk_swirl", 14, 0, 1], ["fx/awk_mirror", 14, 0, 1], ["fx/awk_thread", 14, 0, 1], ["fx/awk_tear", 14, 0, 1], ["fx/awk_sootpuff", 14, 0, 0], ["fx/awk_scale", 14, 0, 1], ["fx/awk_rift", 14, 0, 0], ["fx/awk_whet", 14, 0, 0], ["fx/awk_signal", 14, 0, 1], ["fx/awk_seal", 14, 0, 1], ["fx/awk_rodzap", 14, 0, 1], ["fx/awk_coil", 14, 0, 1], ["fx/awk_gcore", 14, 0, 1], ["fx/awk_starmap", 14, 0, 1], ["fx/awk_tremor", 14, 0, 1], ["fx/awk_inkpad", 14, 0, 1], ["fx/awk_mooring", 14, 0, 1], ["fx/awk_slimepop", 14, 0, 1], ["fx/awk_snailrun", 14, 0, 1], ["fx/awk_develop", 14, 0, 1], ["fx/awk_ripple", 14, 0, 1], ["fx/awk_fusecap", 14, 0, 1], ["fx/awk_knightcap", 14, 0, 1], ["fx/awk_fray", 14, 0, 1], ["fx/awk_topflick", 14, 0, 1], ["fx/awk_recoil", 14, 0, 1], ["fx/awk_chip", 14, 0, 0], ["fx/awk_static", 14, 0, 1], ["fx/awk_clod", 14, 0, 0],
];
const awkFxBaked = new Array(AWK_FX_ART.length).fill(null);
/* 覚醒 1 回ごとの豪華さ (ユーザーの指示: 1 回覚醒するごとに少しずつ豪華に): 装備ごとに 0〜1 (段 1 の効果が付いてから最大の覚醒までに伸びた割合。
   data/equipment.js の awkGrowF)。伸びた分だけ、広がるもの・残るものに光の粒 (fx/awk_lux) が重なり、飛ぶものに光の尾が付く。
   描くフレームに 1 回だけ数え直す (何も作らない)。「演出を控えめにする」では付けない */
const AWK_LUX = new Float32Array(AWK_KEYS.length);
const awkLux = e => e && e.awk && AWK_GROW[e.key] ? awkGrowF(e, 1) : 0;
function awkLuxRefresh(){
  const off = state.fxLow;
  for (let k = 0; k < AWK_KEYS.length; k++) AWK_LUX[k] = off ? 0 : awkLux(EQUIPS[AWK_KEYS[k]]);
}
// 番号 f の焼いた絵 (はじめて使うときに焼く。小さい絵ほど高い倍率で)
const awkFxImg = f => awkFxBaked[f] || (awkFxBaked[f] = svgBake(AWK_FX_ART[f][0], AWK_FX_ART[f][1] < 8 ? 8 : 4));

function drawAwake(now){
  const S = awkShots, Z = awkZones, F = awkFx, A = awkArcs, m = 80;
  const fxOn = now - F.last < 1500, arcOn = now - A.last < AWK_ARC_MS;
  if (!S.n && !Z.n && !fxOn && !arcOn) return;   // 何も無い
  const z = zoom, zz = Math.max(zoom, SHIP_MIN_ZOOM * 0.7);
  awkLuxRefresh();
  // 残るもの (砂嵐・渦潮・吹雪・雨雲・果汁): ふわっと出て、回りながら、終わりに薄くなる (覚醒で伸びた分だけ、光の粒が逆に回る)
  if (Z.n) for (let i = 0; i < AWK_ZONE_MAX; i++){
    if (Z.left[i] <= 0) continue;
    const x = toScreenX(Z.x[i]), y = toScreenY(Z.y[i]), R = Z.r[i] * z;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const f = Z.fx[i], D = AWK_FX_ART[f], age = Z.life[i] - Z.left[i];
    ctx.globalAlpha = Math.min(1, age * 5, Z.left[i] / 0.4) * 0.92;
    const rot = D[2] === 2 ? Math.atan2(Z.x[i], -Z.y[i]) : (f === AWK_FX.juice ? i : now / (f === AWK_FX.pool ? 260 : 330) + i);
    uaXf(x, y, rot);
    const sc = z * Z.r[i] / D[1] * (0.85 + 0.15 * Math.min(1, age * 3));
    uaImg(awkFxImg(f), 0, 0, sc);
    const L = AWK_LUX[Z.eq[i]];
    if (L > 0){
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha *= 0.2 + 0.45 * L;
      uaXf(x, y, -now / 900 - i);
      uaImg(awkFxImg(AWK_FX.lux), 0, 0, sc * D[1] / 16 * (1.02 + 0.06 * Math.sin(now / 160 + i)));
      ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.globalAlpha = 1;
  // 広がって消えるもの (爆発・輪)。花吹雪だけは内へ縮む (吸い込む)
  if (fxOn) for (let k = 0; k < AWK_FX_MAX; k++){
    const age = (now - F.at[k]) / F.dur[k];
    if (age < 0 || age >= 1) continue;
    const x = toScreenX(F.x[k]), y = toScreenY(F.y[k]), R = F.r[k] * z * 1.3;
    if (x < -R - m || y < -R - m || x > CW + R + m || y > CH + R + m) continue;
    const f = F.fx[k], D = AWK_FX_ART[f], ease = 1 - (1 - age) * (1 - age);
    const grow = f === AWK_FX.petal || f === AWK_FX.gulp ? 1.25 - 0.55 * ease : f === AWK_FX.drum ? 0.9 + 0.15 * ease : f === AWK_FX.roar ? 0.3 + 0.8 * ease : 0.55 + 0.6 * ease;
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 - age * age;
    uaXf(x, y, F.a[k] + (f === AWK_FX.petal || f === AWK_FX.whirl || f === AWK_FX.gulp || f === AWK_FX.wind ? age * 4 : age * 0.4));
    uaImg(awkFxImg(f), 0, 0, z * F.r[k] / D[1] * grow);
    const L = F.eq[k] < 255 ? AWK_LUX[F.eq[k]] : 0;
    if (L > 0){   // 覚醒で伸びた分だけ、光の粒が少し外側に広がって消える
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (1 - age) * (0.25 + 0.55 * L);
      uaXf(x, y, F.a[k] - age * 1.2);
      uaImg(awkFxImg(AWK_FX.lux), 0, 0, z * F.r[k] / 16 * (grow + 0.15 + 0.25 * age));
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  // 飛ぶもの (進む向きに向けるか、回す)
  if (S.n) for (let i = 0; i < AWK_SHOT_MAX; i++){
    if (!S.live[i]) continue;
    const x = toScreenX(S.x[i]), y = toScreenY(S.y[i]);
    if (x < -m || y < -m || x > CW + m || y > CH + m) continue;
    const f = S.fx[i], D = AWK_FX_ART[f], img = awkFxImg(f), rot = D[2] === 1 ? Math.atan2(S.vy[i], S.vx[i]) : S.spin[i], sc = zz * Math.max(S.r[i], 3) / D[1], L = AWK_LUX[S.eq[i]];
    if (D[3]) ctx.globalCompositeOperation = "lighter";
    if (L > 0){   // 覚醒で伸びた分だけ、うしろに光の尾 (残像 2 つ。進む向きの反対へ)
      const tx = -S.vx[i] * z * 0.022, ty = -S.vy[i] * z * 0.022;
      for (let q = 1; q <= 2; q++){
        ctx.globalAlpha = L * (q === 1 ? 0.42 : 0.2);
        uaXf(x + tx * q, y + ty * q, rot);
        uaImg(img, 0, 0, sc * (1 - 0.14 * q));
      }
      ctx.globalAlpha = 1;
    }
    uaXf(x, y, rot);
    uaImg(img, 0, 0, sc);
    if (D[3]) ctx.globalCompositeOperation = "source-over";
  }
  uaEnd();
  if (arcOn) drawAwkArcs(now);
}

/* 線: 連鎖雷 (typ 0。折れ線がちらつく) / 分光の光線 (typ 1。フロストレイの光線と同じ 3 本の帯) */
function drawAwkArcs(now){
  const A = awkArcs, flick = Math.floor(now / 45);
  ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let h = 0; h < AWK_ARC_MAX; h++){
    const age = (now - A.at[h]) / AWK_ARC_MS;
    if (age < 0 || age >= 1) continue;
    const x0 = toScreenX(A.x0[h]), y0 = toScreenY(A.y0[h]), x1 = toScreenX(A.x1[h]), y1 = toScreenY(A.y1[h]);
    if (Math.max(x0, x1) < -60 || Math.max(y0, y1) < -60 || Math.min(x0, x1) > CW + 60 || Math.min(y0, y1) > CH + 60) continue;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, fade = 1 - age;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    if (A.typ[h] === 0){
      for (let k = 1; k < 6; k++){   // 6 つの折れ目 (場所は番号と時刻から決める: 何も作らない)
        const t = k / 6, off = Math.sin(h * 7.3 + k * 3.1 + flick * 1.7) * len * 0.14;
        ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
      }
      ctx.lineTo(x1, y1);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "rgba(125,249,255,.35)"; ctx.lineWidth = Math.max(3, 8 * zoom); ctx.stroke();
      ctx.strokeStyle = "rgba(190,252,255,.85)"; ctx.lineWidth = Math.max(1.5, 3 * zoom); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, 1.2 * zoom); ctx.stroke();
    } else {
      ctx.lineTo(x1, y1);
      const w = Math.max(zoom, SHIP_MIN_ZOOM) * (1 - 0.5 * age);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "rgba(70,180,255,.28)"; ctx.lineWidth = 10 * w; ctx.stroke();
      ctx.strokeStyle = "rgba(160,235,255,.65)"; ctx.lineWidth = 4.5 * w; ctx.stroke();
      ctx.strokeStyle = "#f4fdff"; ctx.lineWidth = 1.6 * w; ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.lineCap = "butt";
}
