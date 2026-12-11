"use strict";
/* =========================================================
   render/art-steam.js - 組み合わせの装備を機体に描く (ユーザーの指示: 既存の素材を複数組み合わせて新装備)
     EQUIP_ART.drill_steam (蒸気ドリル。機首)
   絵は js/svg/equip-steam.js。はじめて使う段のコマだけ焼く (tierArt と同じ考え方)。毎フレームは drawImage だけ
   ========================================================= */

Object.assign(EQUIP_ART, {
  /* 蒸気ドリル: スターター・ドリルと同じく 6 コマで回り、削っている間は震える。蒸気の圧 (c.drill.steam: game/steam.js) が満ちるほど
     計器が赤く光り、満圧では強く震える (ピストンの打ちこみ) */
  drill_steam: {
    frames: Array.from({ length: DRILL_FRAMES }, (_, f) => svgBake("equip/drill_steam", 4.5, { off: f * DRILL_PITCH / DRILL_FRAMES }, "f" + f)),
    tf: [null, [], [], []],   // 覚醒の段ごとのコマ (ツインピストン → 安全弁と銅の配管 → 双煙突と金のビット)
    glow: svgBake("equip/steam_glow", 4),
    heat: svgBake("equip/drill_heat", 4),
    draw(slot, S, now, c){
      const w = c.drill, fi = Math.floor(w.spin) % DRILL_FRAMES, t = awakeTier(EQUIPS.drill_steam), F = t ? this.tf[t] : this.frames;
      const A = F[fi] || (F[fi] = svgBake("equip/drill_steam" + AWK_SUFFIX[t], 4.5, { off: fi * DRILL_PITCH / DRILL_FRAMES }, "f" + fi));
      const p = w.steam, full = p >= 1;
      // 削っている間は震え、満圧ではピストンが前後に打ちこむ
      const jx = w.on && !state.fxLow ? (Math.random() - 0.5) * (full ? 0.9 : 0.5) * S + (full ? Math.max(0, Math.sin(now / 28)) * 0.6 * S : 0) : 0;
      uaImg(A, slot.x * S + jx, slot.y * S, S);
      if (w.heat > 0.02){   // 先端の赤熱
        ctx.globalAlpha = w.heat * (0.75 + 0.25 * Math.sin(now / 40));
        uaImg(this.heat, (slot.x + STEAM_TIP[t]) * S + jx, slot.y * S, S * (0.8 + w.heat * 0.6));
        ctx.globalAlpha = 1;
      }
      if (p > 0.05){   // 圧の計器が光る (満圧は脈打つ)
        const G = STEAM_GAUGE[t];
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(1, p) * (full ? 0.75 + 0.25 * Math.sin(now / 60) : 0.6);
        uaImg(this.glow, (slot.x + G[0]) * S + jx, (slot.y + G[1]) * S, S * (0.5 + 0.5 * p));
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    },
  },
});
