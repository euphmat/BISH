"use strict";
/* =========================================================
   sound/sfx.js - 効果音のレシピ (画面の操作・装備・ゲームの出来事・持続音)。素材の音は sound/mat-sfx.js

   - 音程のある音はすべてト長調 (BGM の調。sound/synth.js の NOTE / PENTA)。続けて鳴る音は5音の上を上がっていく
   - 押した手ごたえ (カチッ) と、結果の音 (開く・付く・作れた) は別の音にして重ねる (ui/ui-sound.js が押した音を鳴らす)
   - gain は聞こえの大きさの比 (焼いた音は同じ大きさにそろえてある: synth.js の SND_LOUD)。全体の混ぜ具合は mixer.js の SND_MIX
   ========================================================= */

/* ---------- 部品 ---------- */
// ガラスのようなベル (FM)。n = G4 からの半音
function sfxBell(o, rnd, t, n, d, amp, bright){
  const f = NOTE(n);
  dspTone(o, rnd, { t, len: d * 6, f: [f], a: 0.0012, d, amp, fm: [3.007, bright ?? 1.4, d * 0.22] });
  dspTone(o, rnd, { t, len: d * 3, f: [f * 2.001], a: 0.001, d: d * 0.4, amp: amp * 0.18 });
}
// 鋭い「カチッ」
function sfxClick(o, rnd, t, amp, f){ dspNoise(o, rnd, { t, len: 0.012, type: "hp", f: [f || 4000], q: 0.8, a: 0.0002, d: 0.0018, amp }); }
// 空気を切る「シュッ」(f0 → f1 へ中心が動く)
function sfxWhoosh(o, rnd, t, len, f0, f1, amp, q){ dspNoise(o, rnd, { t, len, type: "bp", f: [f0, f1], q: q || 1.2, a: len * 0.4, d: len * 0.13, amp }); }
// 金属の「ガチャン」(棒の固有振動の比)
function sfxClank(o, rnd, t, f, d, amp){
  dspModes(o, rnd, { t, amp, modes: [[f, d, 1], [f * 2.756, d * 0.7, 0.6], [f * 5.404, d * 0.5, 0.4], [f * 8.933, d * 0.35, 0.25]], jitter: 0.01 });
  sfxClick(o, rnd, t, amp * 0.8, 3500);
  dspNoise(o, rnd, { t, len: 0.06, type: "lp", f: [1400], d: 0.012, amp: amp * 0.5 });
}

/* =========================================================
   画面の操作 (bus "ui")
   ========================================================= */
// マウスを乗せた: ごく小さな「ティッ」
sfxDef("ui/hover", { bus: "ui", gain: 0.05, jit: 0 }, rnd => {
  const o = dspNew(0.05);
  dspTone(o, rnd, { len: 0.04, f: [NOTE(31)], a: 0.0015, d: 0.008, amp: 0.7 });
  dspNoise(o, rnd, { len: 0.012, type: "hp", f: [7500], d: 0.002, amp: 0.2 });
  return o;
});
// 押した: 質のいいボタンの「コトッ」(低い胴鳴り + 高い接点)
sfxDef("ui/press", { bus: "ui", gain: 0.22, vars: 3, jit: 0.03 }, rnd => {
  const o = dspNew(0.09);
  dspTone(o, rnd, { len: 0.06, f: [1150, 470], glide: 0.007, a: 0.0004, d: 0.013, amp: 1 });
  dspNoise(o, rnd, { len: 0.015, type: "bp", f: [3600 + rnd() * 900], q: 1.1, a: 0.0002, d: 0.002, amp: 0.8 });
  dspNoise(o, rnd, { len: 0.03, type: "lp", f: [900], d: 0.006, amp: 0.3 });
  return o;
});
// タブ: ベル1音 (タブごとに D6 E6 G6 A6 へ音程を変えて鳴らす)
sfxDef("ui/tab", { bus: "ui", gain: 0.16, jit: 0 }, rnd => {
  const o = dspNew(0.35);
  sfxBell(o, rnd, 0, 19, 0.07, 1, 1.1);
  dspNoise(o, rnd, { len: 0.03, type: "bp", f: [2500, 5000], q: 1, a: 0.004, d: 0.008, amp: 0.15 });
  return o;
});
// 開く: 上へ吹き抜ける風 + D5 → A5
sfxDef("ui/open", { bus: "ui", gain: 0.24, jit: 0 }, rnd => {
  const o = dspNew(0.7);
  sfxWhoosh(o, rnd, 0, 0.26, 500, 4200, 0.5, 1.3);
  sfxBell(o, rnd, 0.06, 7, 0.12, 0.55, 0.9);
  sfxBell(o, rnd, 0.06 + MUS_32 * 2, 14, 0.18, 0.5, 0.9);
  return o;
});
// 閉じる: 下へ抜ける風 + A5 → D5
sfxDef("ui/close", { bus: "ui", gain: 0.2, jit: 0 }, rnd => {
  const o = dspNew(0.55);
  sfxWhoosh(o, rnd, 0, 0.22, 3800, 500, 0.5, 1.3);
  sfxBell(o, rnd, 0.03, 14, 0.07, 0.45, 0.7);
  sfxBell(o, rnd, 0.03 + MUS_32 * 1.5, 7, 0.12, 0.45, 0.7);
  return o;
});
// スイッチを入れる / 切る
sfxDef("ui/on", { bus: "ui", gain: 0.2, jit: 0 }, rnd => {
  const o = dspNew(0.4);
  sfxBell(o, rnd, 0, 12, 0.04, 0.7, 0.8);
  sfxBell(o, rnd, MUS_32, 19, 0.09, 0.8, 0.8);
  return o;
});
sfxDef("ui/off", { bus: "ui", gain: 0.18, jit: 0 }, rnd => {
  const o = dspNew(0.35);
  sfxBell(o, rnd, 0, 19, 0.035, 0.6, 0.5);
  sfxBell(o, rnd, MUS_32, 12, 0.07, 0.7, 0.5);
  return o;
});
// 目盛り (音量・ズーム): 音程を5音の上で動かして鳴らす
sfxDef("ui/tick", { bus: "ui", gain: 0.12, jit: 0 }, rnd => {
  const o = dspNew(0.1);
  dspTone(o, rnd, { len: 0.08, f: [NOTE(19)], a: 0.0008, d: 0.014, amp: 0.8, fm: [2, 0.8, 0.006] });
  sfxClick(o, rnd, 0, 0.25, 6000);
  return o;
});
// できない: こもった「ブッブ」(G3)
sfxDef("ui/deny", { bus: "ui", gain: 0.22, jit: 0 }, rnd => {
  const o = dspNew(0.26);
  for (const t of [0, 0.085]){
    dspTone(o, rnd, { t, len: 0.075, f: [NOTE(-12)], wave: "tri", a: 0.002, hold: 0.03, d: 0.012, amp: 0.8 });
    dspTone(o, rnd, { t, len: 0.075, f: [NOTE(-24)], a: 0.002, hold: 0.03, d: 0.015, amp: 0.6 });
  }
  return o;
});
// 気をつけて (セーブの削除): 沈む D5 → G4
sfxDef("ui/warn", { bus: "ui", gain: 0.24, jit: 0 }, rnd => {
  const o = dspNew(0.7);
  dspTone(o, rnd, { len: 0.6, f: [NOTE(7), NOTE(0)], glide: 0.06, wave: "tri", a: 0.004, hold: 0.05, d: 0.12, amp: 0.7 });
  dspTone(o, rnd, { len: 0.6, f: [NOTE(-12)], a: 0.01, hold: 0.05, d: 0.15, amp: 0.6 });
  return o;
});

/* =========================================================
   装備 (bus "ui")
   ========================================================= */
// 格納庫を開く: 空気が抜け、サーボが回り、扉が「ガコン」と止まる。最後に G5 + D6
sfxDef("eq/open", { bus: "ui", gain: 0.3, jit: 0 }, rnd => {
  const o = dspNew(1.0);
  dspNoise(o, rnd, { len: 0.35, type: "hp", f: [3200, 5200], q: 0.7, a: 0.01, d: 0.1, amp: 0.4 });
  dspTone(o, rnd, { len: 0.36, f: [150, 400], glide: 0.12, wave: "saw", a: 0.03, hold: 0.18, d: 0.05, amp: 0.13, vib: [23, 0.01] });
  dspTone(o, rnd, { len: 0.36, f: [300, 800], glide: 0.12, a: 0.03, hold: 0.18, d: 0.05, amp: 0.08 });
  sfxClank(o, rnd, 0.3, NOTE(-17), 0.09, 0.8);
  dspTone(o, rnd, { t: 0.3, len: 0.2, f: [110, 55], glide: 0.02, a: 0.002, d: 0.05, amp: 0.6 });
  sfxBell(o, rnd, 0.33, 12, 0.2, 0.22, 0.7);
  sfxBell(o, rnd, 0.33 + MUS_32, 19, 0.25, 0.2, 0.7);
  return o;
});
// 格納庫を閉じる: サーボが下がり「ガコン」、空気が入る
sfxDef("eq/close", { bus: "ui", gain: 0.26, jit: 0 }, rnd => {
  const o = dspNew(0.7);
  dspTone(o, rnd, { len: 0.22, f: [420, 150], glide: 0.07, wave: "saw", a: 0.02, hold: 0.1, d: 0.04, amp: 0.12, vib: [23, 0.01] });
  sfxClank(o, rnd, 0.18, NOTE(-19), 0.08, 0.75);
  dspTone(o, rnd, { t: 0.18, len: 0.2, f: [100, 50], glide: 0.02, a: 0.002, d: 0.05, amp: 0.55 });
  dspNoise(o, rnd, { t: 0.2, len: 0.3, type: "hp", f: [4500, 2500], q: 0.7, a: 0.01, d: 0.08, amp: 0.3 });
  return o;
});
// 装備を持ち上げた: 軽い「フワッ」と、金具のかすかな「チリッ」
sfxDef("eq/lift", { bus: "ui", gain: 0.2, vars: 2, jit: 0.03 }, rnd => {
  const o = dspNew(0.25);
  sfxWhoosh(o, rnd, 0, 0.12, 900, 2600, 0.6, 1);
  dspModes(o, rnd, { t: 0.02, amp: 0.3, modes: [[2400, 0.03, 1], [3530, 0.025, 0.7], [5010, 0.02, 0.5]] });
  dspModes(o, rnd, { t: 0.05, amp: 0.2, modes: [[2620, 0.025, 1], [3900, 0.02, 0.6]] });
  return o;
});
// 付けられる受け口の上に来た: 磁石に吸われる「ン」(スロットごとに D4 / E4 / G4)
sfxDef("eq/hover", { bus: "ui", gain: 0.2, jit: 0 }, rnd => {
  const o = dspNew(0.3);
  dspTone(o, rnd, { len: 0.25, f: [NOTE(-5)], a: 0.008, d: 0.06, amp: 0.7, vib: [32, 0.015] });
  dspTone(o, rnd, { len: 0.2, f: [NOTE(7)], a: 0.004, d: 0.035, amp: 0.3 });
  sfxClick(o, rnd, 0, 0.3, 5000);
  return o;
});
// どこにも付けずに離した: 予備へ戻る「スッ」
sfxDef("eq/cancel", { bus: "ui", gain: 0.18, jit: 0.02 }, rnd => {
  const o = dspNew(0.3);
  sfxWhoosh(o, rnd, 0, 0.16, 2400, 700, 0.6, 1);
  dspTone(o, rnd, { len: 0.12, f: [NOTE(-5), NOTE(-12)], glide: 0.04, a: 0.003, d: 0.04, amp: 0.3 });
  return o;
});
// 外した: 「カシュッ」(留め金が外れ、空気が抜ける)
sfxDef("eq/detach", { bus: "ui", gain: 0.28, jit: 0.02 }, rnd => {
  const o = dspNew(0.55);
  sfxClank(o, rnd, 0, NOTE(-12), 0.06, 0.6);
  dspNoise(o, rnd, { t: 0.01, len: 0.22, type: "bp", f: [4200, 1600], q: 0.9, a: 0.002, d: 0.05, amp: 0.7 });
  dspTone(o, rnd, { len: 0.15, f: [140, 85], glide: 0.03, a: 0.002, d: 0.04, amp: 0.5 });
  dspTone(o, rnd, { t: 0.05, len: 0.2, f: [600, 250], glide: 0.06, a: 0.01, d: 0.06, amp: 0.12 });
  return o;
});
// ドリルを付けた: 重い「ガシャン」→ モーターが回り出す → ロックの「プシュー」
sfxDef("eq/nose", { bus: "ui", gain: 0.36, jit: 0 }, rnd => {
  const o = dspNew(1.1);
  sfxClick(o, rnd, 0, 0.9, 3000);
  sfxClank(o, rnd, 0.004, NOTE(-15), 0.22, 1);
  dspTone(o, rnd, { len: 0.3, f: [160, 60], glide: 0.02, a: 0.001, d: 0.08, amp: 0.9 });
  dspTone(o, rnd, { t: 0.08, len: 0.55, f: [NOTE(-29), NOTE(-5)], glide: 0.16, wave: "saw", a: 0.06, hold: 0.15, d: 0.12, amp: 0.13 });
  dspTone(o, rnd, { t: 0.08, len: 0.55, f: [NOTE(-17), NOTE(7)], glide: 0.16, a: 0.06, hold: 0.15, d: 0.12, amp: 0.07 });
  dspNoise(o, rnd, { t: 0.38, len: 0.3, type: "hp", f: [5200], q: 0.7, a: 0.006, d: 0.08, amp: 0.25 });
  return o;
});
// ブレードを付けた: 刃がすべり込み「シャキーン」(両翼なので2枚)
sfxDef("eq/wing", { bus: "ui", gain: 0.3, jit: 0 }, rnd => {
  const o = dspNew(1.2);
  dspNoise(o, rnd, { len: 0.15, type: "bp", f: [1800, 6500], q: 2.5, a: 0.06, d: 0.04, amp: 0.45 });
  sfxClick(o, rnd, 0.12, 0.9, 5000);
  const ring = f => [[f, 0.5, 1], [f * 1.72, 0.4, 0.6], [f * 2.41, 0.3, 0.45], [f * 3.37, 0.22, 0.3], [f * 4.61, 0.15, 0.2]];
  dspModes(o, rnd, { t: 0.12, amp: 0.6, modes: ring(NOTE(28)) });
  sfxClick(o, rnd, 0.12 + MUS_32, 0.6, 5000);
  dspModes(o, rnd, { t: 0.12 + MUS_32, amp: 0.45, modes: ring(NOTE(31)) });
  return o;
});
// ボットを付けた: ふわっと雲が集まり、起動音「ピポパポ」(G6 B6 D7 G7)
sfxDef("eq/bot", { bus: "ui", gain: 0.3, jit: 0 }, rnd => {
  const o = dspNew(1.1);
  dspNoise(o, rnd, { len: 0.32, type: "lp", f: [500, 1800], q: 0.6, a: 0.12, d: 0.08, amp: 0.45 });
  [24, 28, 31, 36].forEach((n, i) => dspTone(o, rnd, { t: 0.13 + i * MUS_32, len: 0.25, f: [NOTE(n)], a: 0.002, d: i === 3 ? 0.12 : 0.04, amp: 0.4, fm: [2, 0.6, 0.02] }));
  dspNoise(o, rnd, { t: 0.13 + 3 * MUS_32, len: 0.05, type: "hp", f: [6500], d: 0.008, amp: 0.15 });
  return o;
});
// ボムを付けた: 台が「ガコン」と固定され、玉を2つ「コトッ、コトッ」と載せる
sfxDef("eq/bomb", { bus: "ui", gain: 0.32, jit: 0 }, rnd => {
  const o = dspNew(1.0);
  sfxClick(o, rnd, 0, 0.8, 2600);
  sfxClank(o, rnd, 0.004, NOTE(-12), 0.18, 0.9);
  dspTone(o, rnd, { len: 0.25, f: [140, 70], glide: 0.03, a: 0.001, d: 0.07, amp: 0.7 });
  [0.2, 0.2 + MUS_32].forEach((t, i) => {
    dspTone(o, rnd, { t, len: 0.15, f: [NOTE(i ? 7 : 4), NOTE(i ? -5 : -8)], glide: 0.03, a: 0.001, d: 0.04, amp: 0.5 });
    dspNoise(o, rnd, { t, len: 0.08, type: "lp", f: [900], q: 0.8, a: 0.001, d: 0.02, amp: 0.35, brown: 0.5 });
  });
  return o;
});
// 制作: 3回打って組み上げ、G のコードで「できた」
sfxDef("craft", { bus: "ui", gain: 0.36, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.0);
  [NOTE(0), NOTE(4), NOTE(7)].forEach((f, i) => sfxClank(o, rnd, i * MUS_32 * 2, f * 1.0, 0.16, 0.6));
  sfxWhoosh(o, rnd, MUS_32 * 4, 0.45, 600, 5000, 0.28, 1);
  const t = MUS_32 * 8;
  [19, 24, 28, 31].forEach((n, i) => sfxBell(o, rnd, t + i * MUS_32, n, 0.35, 0.45, 1.2));
  [7, 12, 16].forEach(n => dspTone(o, rnd, { t: t + 0.02, len: 1.2, f: [NOTE(n)], wave: "tri", a: 0.05, d: 0.45, amp: 0.12, vib: [5, 0.003] }));
  dspGrains(o, rnd, { t, len: 0.7, n: 16, notes: [36, 52], g: 0.05, amp: 0.13, kind: "tone", fall: 0.5 });
  return o;
});

// 強化: 2回打って締め、上がっていく唸りの先で「強くなった」ベル (D → G)
sfxDef("upgrade", { bus: "ui", gain: 0.34, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.6);
  [NOTE(-5), NOTE(0)].forEach((f, i) => sfxClank(o, rnd, i * MUS_32 * 2, f, 0.14, 0.6));
  dspTone(o, rnd, { t: MUS_32 * 3, len: 0.5, f: [NOTE(-12), NOTE(7)], glide: 0.35, wave: "saw", a: 0.25, d: 0.08, amp: 0.08 });
  const t = MUS_32 * 6;
  [14, 19, 24].forEach((n, i) => sfxBell(o, rnd, t + i * MUS_32, n, 0.3, 0.45, 1.3));
  dspGrains(o, rnd, { t, len: 0.5, n: 10, notes: [36, 52], g: 0.05, amp: 0.1, kind: "tone", fall: 0.5 });
  return o;
});
// 覚醒 (強化で段が 10 の倍数に届いた): 強化の音より大きく、和音が駆け上がって光が満ちる
sfxDef("awaken", { bus: "ui", gain: 0.42, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.8);
  [NOTE(-5), NOTE(0), NOTE(7)].forEach((f, i) => sfxClank(o, rnd, i * MUS_32 * 1.5, f, 0.16, 0.6));
  sfxWhoosh(o, rnd, MUS_32 * 3, 0.7, 300, 8000, 0.3, 0.9);
  dspTone(o, rnd, { t: MUS_32 * 3, len: 0.8, f: [NOTE(-24), NOTE(12)], glide: 0.6, wave: "saw", a: 0.4, d: 0.1, amp: 0.08 });
  const t = MUS_32 * 8;
  [12, 16, 19, 24, 28, 31].forEach((n, i) => sfxBell(o, rnd, t + i * MUS_32 * 0.6, n, 0.4, 0.45, 1.5));
  [0, 7, 12, 16].forEach(n => dspTone(o, rnd, { t, len: 2, f: [NOTE(n)], wave: "tri", a: 0.05, hold: 0.2, d: 0.55, amp: 0.14, vib: [5.5, 0.004] }));
  dspTone(o, rnd, { t, len: 0.8, f: [NOTE(-24) * 1.5, NOTE(-24)], glide: 0.03, a: 0.003, d: 0.25, amp: 0.45 });
  dspGrains(o, rnd, { t, len: 1.6, n: 40, notes: [31, 57], g: 0.06, amp: 0.16, kind: "tone", fall: 0.35 });
  return o;
});
// 宇宙基地に入港: 発着台に固定する「ガシャン」→ 修復が始まる低いうなり
sfxDef("dock", { bus: "ui", gain: 0.34, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.2);
  sfxClank(o, rnd, 0, NOTE(-12), 0.2, 0.7);
  dspNoise(o, rnd, { len: 0.18, type: "lp", f: [900, 300], q: 0.7, a: 0.004, d: 0.06, amp: 0.4, brown: 0.5 });
  dspTone(o, rnd, { t: 0.12, len: 0.8, f: [NOTE(-24), NOTE(-12)], glide: 0.5, wave: "tri", a: 0.25, d: 0.25, amp: 0.25 });
  sfxBell(o, rnd, 0.16, 12, 0.3, 0.2, 1);
  return o;
});
// 修復完了 (耐久が満タン): G の和音が上がって「満ちた」
sfxDef("charged", { bus: "ui", gain: 0.3, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.6);
  [12, 16, 19, 24].forEach((n, i) => sfxBell(o, rnd, i * MUS_32 * 0.7, n, 0.3, 0.4, 1.2));
  [0, 4, 7].forEach(n => dspTone(o, rnd, { t: MUS_32 * 2, len: 1, f: [NOTE(n + 12)], wave: "tri", a: 0.04, d: 0.35, amp: 0.13, vib: [5, 0.003] }));
  return o;
});

/* =========================================================
   ゲームの出来事。知らせの音 (出撃・レベルアップ・発見・警告) は ui バス (場所の響きやダッキングを受けず、いつも澄んで聞こえる)。
   世界の中の音 (かけら・雷・噴射) は sfx バス (地中で響き、海の中でこもる)
   ========================================================= */
// 出撃: エンジンに火が入り、うなりが上がって飛び出す
sfxDef("start", { bus: "ui", gain: 0.5, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.4);
  dspTone(o, rnd, { len: 0.8, f: [120, 42], glide: 0.07, a: 0.003, d: 0.3, amp: 1 });
  dspNoise(o, rnd, { len: 1.9, type: "lp", f: [180, 1100], sweep: 1.2, q: 0.8, a: 0.35, hold: 0.3, d: 0.45, amp: 0.7, brown: 0.6 });
  dspNoise(o, rnd, { t: 0.2, len: 1.6, type: "bp", f: [400, 3800], sweep: 1.0, q: 0.9, a: 0.55, d: 0.35, amp: 0.4 });
  dspTone(o, rnd, { t: 0.1, len: 1.4, f: [NOTE(-36), NOTE(-17)], glide: 0.45, wave: "saw", a: 0.4, d: 0.4, amp: 0.1 });
  sfxBell(o, rnd, 0.9, 19, 0.35, 0.25, 1);
  sfxBell(o, rnd, 0.9 + MUS_32 * 2, 24, 0.45, 0.25, 1);
  return o;
});
// レベルアップ: 上がっていくアルペジオ (G5 B5 D6 G6 B6) → G のコード → きらめき
sfxDef("levelup", { bus: "ui", gain: 0.42, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.6);
  sfxWhoosh(o, rnd, 0, 0.6, 400, 6000, 0.25, 0.9);
  [12, 16, 19, 24, 28].forEach((n, i) => sfxBell(o, rnd, i * MUS_32, n, 0.32, 0.5, 1.5));
  const t = MUS_32 * 5;
  [0, 4, 7, 12].forEach(n => dspTone(o, rnd, { t, len: 1.8, f: [NOTE(n)], wave: "tri", a: 0.05, hold: 0.15, d: 0.5, amp: 0.15, vib: [5.5, 0.004] }));
  dspTone(o, rnd, { t, len: 0.7, f: [NOTE(-24) * 1.5, NOTE(-24)], glide: 0.03, a: 0.003, d: 0.2, amp: 0.45 });
  dspGrains(o, rnd, { t, len: 1.4, n: 34, notes: [31, 55], g: 0.06, amp: 0.16, kind: "tone", fall: 0.4 });
  return o;
});
// 新しい素材を見つけた: 5音を駆け上がるきらめきと、ふわっと広がる和音
sfxDef("discover", { bus: "ui", gain: 0.34, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.0);
  for (let i = 0; i < 8; i++) sfxBell(o, rnd, i * MUS_32 * 0.5, pentaSemi(12 + i), 0.22, 0.35, 1.1);
  [21, 24, 28].forEach(n => dspTone(o, rnd, { t: 0.12, len: 1.5, f: [NOTE(n)], a: 0.12, d: 0.45, amp: 0.12, vib: [6, 0.005] }));
  dspGrains(o, rnd, { t: 0.1, len: 1.2, n: 26, notes: [33, 57], g: 0.05, amp: 0.15, kind: "tone", fall: 0.3 });
  return o;
});
/* ---------- 化石 (game/fossil.js・game/fossil-bot.js) ---------- */
// 化石の部位を見つけた: 骨の「コトン」と、古い木琴のような 3 音
sfxDef("fossil/find", { bus: "ui", gain: 0.3, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.6);
  dspModes(o, rnd, { t: 0, amp: 0.5, modes: [[NOTE(-12), 0.09, 1], [NOTE(-12) * 3.93, 0.05, 0.5], [NOTE(-12) * 9.1, 0.03, 0.25]], jitter: 0.01 });
  dspModes(o, rnd, { t: MUS_32, amp: 0.4, modes: [[NOTE(-5), 0.08, 1], [NOTE(-5) * 3.93, 0.04, 0.4]], jitter: 0.01 });
  [7, 12, 16].forEach((n, i) => sfxBell(o, rnd, MUS_32 * (2 + i), n, 0.22, 0.32, 0.9));
  dspTone(o, rnd, { t: MUS_32 * 2, len: 1.1, f: [NOTE(-12)], wave: "tri", a: 0.04, d: 0.35, amp: 0.12, vib: [5, 0.004] });
  return o;
});
// 種類がそろった (復元できる): 骨が組み上がる「コトコトコト」→ 明るい和音
sfxDef("fossil/done", { bus: "ui", gain: 0.36, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(2.4);
  for (let i = 0; i < 6; i++) dspModes(o, rnd, { t: i * MUS_32 * 0.5, amp: 0.3, modes: [[NOTE(-12 + i * 2), 0.07, 1], [NOTE(-12 + i * 2) * 3.93, 0.04, 0.4]], jitter: 0.01 });
  const t = MUS_32 * 3.5;
  [0, 4, 7, 12, 16].forEach((n, i) => sfxBell(o, rnd, t + i * MUS_32 * 0.5, n + 12, 0.3, 0.36, 1.2));
  [0, 7, 12, 16].forEach(n => dspTone(o, rnd, { t, len: 1.6, f: [NOTE(n)], wave: "tri", a: 0.05, d: 0.45, amp: 0.13, vib: [5.5, 0.004] }));
  return o;
});
// 太古の目覚め: 地の底から響く低い音 → 卵が割れる → 金の和音が高く昇る
sfxDef("fossil/wake", { bus: "ui", gain: 0.46, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(4.2);
  dspTone(o, rnd, { len: 1.6, f: [NOTE(-36), NOTE(-31)], glide: 1.2, wave: "saw", a: 0.5, d: 0.5, amp: 0.16 });
  dspNoise(o, rnd, { len: 1.4, type: "lp", f: [180, 600], a: 0.6, d: 0.4, amp: 0.25 });
  const t = MUS_32 * 6;
  [0, 1, 2].forEach(i => dspModes(o, rnd, { t: t + i * 0.05, amp: 0.35, modes: [[900 + i * 300, 0.05, 1], [2400 + i * 500, 0.03, 0.5]], jitter: 0.03 }));
  [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => sfxBell(o, rnd, t + 0.1 + i * MUS_32 * 0.6, n + 12, 0.45, 0.32, 1.4));
  [0, 7, 12, 16, 19].forEach(n => dspTone(o, rnd, { t: t + 0.1, len: 2.8, f: [NOTE(n)], wave: "tri", a: 0.3, hold: 0.5, d: 0.8, amp: 0.11, vib: [5, 0.005] }));
  dspGrains(o, rnd, { t: t + 0.1, len: 2, n: 48, notes: [31, 60], g: 0.06, amp: 0.15, kind: "tone", fall: 0.3 });
  return o;
});
// 三葉虫の層削ぎ: 殻が岩の面をこする「ジャリッ」と、削り取る低い響き
sfxDef("fossil/scrape", { bus: "sfx", gain: 0.15, vars: 3, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.5);
  dspNoise(o, rnd, { t: 0, len: 0.22, type: "bp", f: [2800, 900], q: 1.3, a: 0.004, d: 0.09, amp: 0.5 });
  dspNoise(o, rnd, { t: 0.03, len: 0.14, type: "hp", f: [1500], q: 0.7, a: 0.002, d: 0.05, amp: 0.2 });
  dspTone(o, rnd, { len: 0.18, f: [160, 70], glide: 0.07, a: 0.003, d: 0.07, amp: 0.4 });
  return o;
});
// 翼竜の羽ばたき: 2 回の「バサッ」
sfxDef("fossil/flap", { bus: "sfx", gain: 0.2, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.6);
  sfxWhoosh(o, rnd, 0, 0.16, 500, 1400, 0.8, 0.9);
  sfxWhoosh(o, rnd, 0.2, 0.16, 450, 1300, 0.6, 0.9);
  dspTone(o, rnd, { len: 0.12, f: [140, 80], glide: 0.05, a: 0.003, d: 0.04, amp: 0.25 });
  return o;
});
// ティラノのかみつき: 骨の歯が合わさる「ガチッ」と、砕ける音
sfxDef("fossil/bite", { bus: "sfx", gain: 0.26, vars: 3, jit: 0.04, pri: 2 }, rnd => {
  const o = dspNew(0.7);
  dspModes(o, rnd, { t: 0, amp: 0.55, modes: [[620, 0.035, 1], [620 * 2.7, 0.02, 0.6], [620 * 5.3, 0.015, 0.35]], jitter: 0.03 });
  dspNoise(o, rnd, { t: 0.01, len: 0.18, type: "bp", f: [1800, 700], q: 0.9, a: 0.001, d: 0.05, amp: 0.45 });
  dspTone(o, rnd, { len: 0.2, f: [120, 55], glide: 0.06, a: 0.002, d: 0.06, amp: 0.6 });
  return o;
});

// 素材のかけらが自機に届いた「チン」(G5。続けて取ると5音を上がる)
sfxDef("pickup", { bus: "sfx", gain: 0.11, jit: 0, pri: 1 }, rnd => {
  const o = dspNew(0.4);
  sfxBell(o, rnd, 0, 12, 0.08, 0.8, 1.6);
  sfxClick(o, rnd, 0, 0.12, 7000);
  return o;
});
// 大水晶を削る「キン」: やわらかいガラス。頭に小さな「カッ」で手ごたえを出し、余韻は短く (長く続いても耳に刺さらないよう、高い雑音は入れない)
sfxDef("crystal/tap", { bus: "sfx", gain: 0.24, vars: 3, jit: 0.006, pri: 1 }, rnd => {
  const o = dspNew(0.4);
  dspTone(o, rnd, { len: 0.38, f: [NOTE(0)], a: 0.002, d: 0.06, amp: 0.6 });
  dspTone(o, rnd, { len: 0.3, f: [NOTE(12)], a: 0.0015, d: 0.045, amp: 0.4 });
  dspTone(o, rnd, { len: 0.12, f: [NOTE(19)], a: 0.0015, d: 0.018, amp: 0.16 });
  dspTone(o, rnd, { len: 0.08, f: [300, 150], glide: 0.012, a: 0.001, d: 0.018, amp: 0.45 });
  dspNoise(o, rnd, { len: 0.03, type: "bp", f: [2000 + rnd() * 400], q: 0.9, a: 0.0006, d: 0.005, amp: 0.4 });
  return o;
});
// 大水晶の一片が割れる「シャリン」: 低い「トン」+ 開いた和音 (G D G。5音の上で音程を変えても BGM と濁らない) + こぼれ落ちるかけら
sfxDef("crystal/chip", { bus: "sfx", gain: 0.32, vars: 3, jit: 0, pri: 2 }, rnd => {
  const o = dspNew(1.0);
  dspTone(o, rnd, { len: 0.22, f: [190, 82], glide: 0.02, a: 0.002, d: 0.05, amp: 0.75 });
  dspNoise(o, rnd, { len: 0.09, type: "bp", f: [2600, 1300], q: 0.8, a: 0.001, d: 0.018, amp: 0.4 });
  [0, 7, 12].forEach((n, i) => sfxBell(o, rnd, i * 0.022, n, 0.16, 0.34, 0.7));
  dspGrains(o, rnd, { t: 0.03, len: 0.4, n: 14, notes: [24, 38], g: 0.035, amp: 0.2, kind: "tone", fall: 0.6 });
  return o;
});
// 共鳴を削りきった: 5音を駆け上がり、開いた和音がふわっと残る
sfxDef("crystal/end", { bus: "sfx", gain: 0.38, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.9);
  dspTone(o, rnd, { len: 0.4, f: [170, NOTE(-29)], glide: 0.03, a: 0.002, d: 0.1, amp: 0.7 });
  dspNoise(o, rnd, { len: 0.14, type: "bp", f: [2600, 1000], q: 0.8, a: 0.001, d: 0.03, amp: 0.4 });
  [0, 2, 4, 5, 7].forEach((k, i) => sfxBell(o, rnd, i * MUS_32, pentaSemi(k), 0.2, 0.32, 0.8));
  [0, 7, 12, 16].forEach(n => dspTone(o, rnd, { t: MUS_32 * 4, len: 1.4, f: [NOTE(n)], a: 0.03, d: 0.35, amp: 0.13, vib: [5, 0.003] }));
  dspGrains(o, rnd, { t: 0.05, len: 0.9, n: 22, notes: [24, 40], g: 0.04, amp: 0.15, kind: "tone", fall: 0.4 });
  return o;
});
// 大水晶を削れない (共鳴が無い): 鈍い「コッ」
sfxDef("crystal/deny", { bus: "sfx", gain: 0.09, vars: 2, jit: 0.02, pri: 1 }, rnd => {
  const o = dspNew(0.16);
  dspTone(o, rnd, { len: 0.14, f: [NOTE(-12), NOTE(-17)], glide: 0.03, a: 0.002, d: 0.025, amp: 0.6 });
  dspNoise(o, rnd, { len: 0.05, type: "lp", f: [700], q: 0.7, a: 0.001, d: 0.01, amp: 0.5 });
  return o;
});
// めずらしい素材のかけら: 「チン」+ きらきら
sfxDef("pickup_rare", { bus: "sfx", gain: 0.15, jit: 0, pri: 2 }, rnd => {
  const o = dspNew(0.7);
  sfxBell(o, rnd, 0, 12, 0.1, 0.8, 1.8);
  dspGrains(o, rnd, { t: 0.02, len: 0.35, n: 7, notes: [31, 50], g: 0.05, amp: 0.35, kind: "tone", fall: 0.3 });
  return o;
});
// 宙域の果て: 「ピポ・ピポ」(B5 / F#5)
sfxDef("edge", { bus: "ui", gain: 0.24, jit: 0, pri: 2 }, rnd => {
  const o = dspNew(0.95);
  [[0, 16], [0.15, 11], [0.4, 16], [0.55, 11]].forEach(([t, n]) => {
    dspTone(o, rnd, { t, len: 0.14, f: [NOTE(n)], wave: "tri", a: 0.003, hold: 0.06, d: 0.02, amp: 0.6 });
    dspTone(o, rnd, { t, len: 0.14, f: [NOTE(n + 12)], a: 0.003, hold: 0.06, d: 0.02, amp: 0.18 });
  });
  return o;
});
// 高速移動に入る「ブォン」/ 抜ける「フシュー」
sfxDef("boost/on", { bus: "sfx", gain: 0.3, jit: 0.03, pri: 2 }, rnd => {
  const o = dspNew(0.9);
  dspNoise(o, rnd, { len: 0.8, type: "bp", f: [300, 3200], sweep: 0.25, q: 0.8, a: 0.012, d: 0.2, amp: 0.8 });
  dspTone(o, rnd, { len: 0.4, f: [95, 45], glide: 0.05, a: 0.002, d: 0.12, amp: 0.7 });
  dspTone(o, rnd, { len: 0.4, f: [NOTE(-24), NOTE(-5)], glide: 0.08, wave: "saw", a: 0.01, d: 0.15, amp: 0.08 });
  return o;
});
sfxDef("boost/off", { bus: "sfx", gain: 0.2, jit: 0.03, pri: 1 }, rnd => {
  const o = dspNew(0.8);
  dspNoise(o, rnd, { len: 0.75, type: "bp", f: [2500, 400], sweep: 0.4, q: 0.7, a: 0.004, d: 0.22, amp: 0.7 });
  return o;
});
// ボットの雷: パチパチ + 「ジッ」と落ちる音程 + 遠い「ゴロ」
sfxDef("zap", { bus: "sfx", gain: 0.22, vars: 4, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.5);
  dspGrains(o, rnd, { len: 0.07, n: 40, f: [3000, 12000], g: 0.0018, amp: 0.7, kind: "noise", fall: 0.4, q: 0.9 });
  dspTone(o, rnd, { len: 0.1, f: [3400 + rnd() * 600, 500], glide: 0.025, wave: "saw", a: 0.0004, d: 0.03, amp: 0.3 });
  dspNoise(o, rnd, { len: 0.06, type: "hp", f: [7000], a: 0.0004, d: 0.015, amp: 0.45 });
  dspNoise(o, rnd, { t: 0.015, len: 0.45, type: "lp", f: [420, 110], q: 0.7, a: 0.01, d: 0.11, amp: 0.55, brown: 0.6, rough: [30, 0.6] });
  return o;
});
// 覚醒したボットの大きな雷: 裂ける「バリッ」+ 重い「ドン」+ 長い「ゴロゴロ」
sfxDef("bot/thunder", { bus: "sfx", gain: 0.3, vars: 3, jit: 0.04, pri: 2 }, rnd => {
  const o = dspNew(1.3);
  dspGrains(o, rnd, { len: 0.12, n: 70, f: [2500, 12000], g: 0.0022, amp: 0.8, kind: "noise", fall: 0.35, q: 0.9 });
  dspNoise(o, rnd, { len: 0.08, type: "hp", f: [5000], a: 0.0003, d: 0.02, amp: 0.6 });
  dspTone(o, rnd, { len: 0.35, f: [110, 38], glide: 0.06, a: 0.002, d: 0.12, amp: 0.9 });
  dspNoise(o, rnd, { t: 0.02, len: 1.2, type: "lp", f: [600, 90], q: 0.7, a: 0.02, d: 0.35, amp: 0.8, brown: 0.7, rough: [18, 0.7] });
  return o;
});
// ボットが現れた: 雲が「ポフッ」
sfxDef("bot/puff", { bus: "sfx", gain: 0.2, jit: 0.02, pri: 1 }, rnd => {
  const o = dspNew(0.4);
  dspNoise(o, rnd, { len: 0.3, type: "lp", f: [400, 1500], q: 0.6, a: 0.04, d: 0.08, amp: 0.6 });
  dspTone(o, rnd, { len: 0.2, f: [NOTE(19), NOTE(24)], glide: 0.03, a: 0.004, d: 0.05, amp: 0.25 });
  return o;
});
// ブレードが切った: 刃が抜ける「シャッ」(素材の音に重ねる)
sfxDef("blade/slice", { bus: "sfx", gain: 0.16, vars: 3, jit: 0.06, pri: 1 }, rnd => {
  const o = dspNew(0.14);
  dspNoise(o, rnd, { len: 0.1, type: "bp", f: [6000, 3600], q: 2, a: 0.002, d: 0.018, amp: 0.7 });
  dspModes(o, rnd, { amp: 0.25, modes: [[NOTE(28), 0.03, 1], [NOTE(28) * 2.41, 0.02, 0.5]], jitter: 0.004 });
  dspGrains(o, rnd, { len: 0.03, n: 5, f: [2000, 6000], g: 0.004, amp: 0.3, kind: "noise", fall: 0.2 });
  return o;
});
// ブレードを振った: 風を切る「ヒュッ」
sfxDef("blade/swing", { bus: "sfx", gain: 0.08, vars: 3, jit: 0.06, pri: 0 }, rnd => {
  const o = dspNew(0.3);
  dspNoise(o, rnd, { len: 0.14, type: "bp", f: [700, 2300], q: 1.6, a: 0.07, d: 0.03, amp: 0.6 });
  dspNoise(o, rnd, { t: 0.08, len: 0.18, type: "bp", f: [2300, 800], q: 1.6, a: 0.01, d: 0.04, amp: 0.4 });
  return o;
});
// ボムを投げた: 台から「ポンッ」と押し出す (低い破裂 + 短い風切り)
sfxDef("bomb/throw", { bus: "sfx", gain: 0.14, vars: 3, jit: 0.05, pri: 0 }, rnd => {
  const o = dspNew(0.3);
  dspTone(o, rnd, { len: 0.1, f: [NOTE(-5), NOTE(-17)], glide: 0.03, a: 0.001, d: 0.03, amp: 0.7 });
  dspNoise(o, rnd, { len: 0.06, type: "bp", f: [1400], q: 1.2, a: 0.001, d: 0.015, amp: 0.4 });
  dspNoise(o, rnd, { t: 0.03, len: 0.18, type: "bp", f: [900, 2400], q: 1.4, a: 0.04, d: 0.05, amp: 0.25 });
  return o;
});
// ボムの爆発: 泥がはじける「ボフッ」(低い胴鳴り + こもった破裂 + 泥のしぶき「ベシャ」)
sfxDef("bomb/boom", { bus: "sfx", gain: 0.3, vars: 4, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.8);
  dspTone(o, rnd, { len: 0.45, f: [130, 38], glide: 0.12, a: 0.002, d: 0.16, amp: 0.95 });
  dspNoise(o, rnd, { len: 0.5, type: "lp", f: [1400, 160], q: 0.7, a: 0.002, d: 0.14, amp: 0.8, brown: 0.6, rough: [24, 0.5] });
  dspNoise(o, rnd, { t: 0.02, len: 0.2, type: "bp", f: [700, 420], q: 1.1, a: 0.004, d: 0.05, amp: 0.5 });
  dspGrains(o, rnd, { t: 0.04, len: 0.3, n: 14, f: [500, 2200], g: 0.012, amp: 0.3, kind: "noise", fall: 0.4, q: 1.2 });
  return o;
});
// 水鉄砲を撃った (ユーザーの指示で足した武器): 水が押し出される「ピュッ」(上がる短い音 + 水の泡 + 細いしぶき)
sfxDef("gun/water", { bus: "sfx", gain: 0.12, vars: 3, jit: 0.06, pri: 0 }, rnd => {
  const o = dspNew(0.22);
  dspTone(o, rnd, { len: 0.07, f: [NOTE(7), NOTE(19)], glide: 0.04, wave: "tri", a: 0.002, d: 0.025, amp: 0.45 });
  dspBubbles(o, rnd, { len: 0.16, n: 4, f: [900, 2600], d: 0.012, rise: 6, amp: 0.35 });
  dspNoise(o, rnd, { len: 0.12, type: "bp", f: [2600, 4200], q: 1.6, a: 0.004, d: 0.03, amp: 0.35 });
  return o;
});
// サンドガンを撃った: 砂の弾が飛び出す「ザッ」(短い破裂 + 砂粒のざらつき)
sfxDef("gun/sand", { bus: "sfx", gain: 0.085, vars: 3, jit: 0.06, pri: 0 }, rnd => {
  const o = dspNew(0.2);
  dspTone(o, rnd, { len: 0.05, f: [NOTE(-5), NOTE(-12)], glide: 0.02, a: 0.001, d: 0.015, amp: 0.5 });
  dspNoise(o, rnd, { len: 0.09, type: "bp", f: [1800, 3200], q: 1.1, a: 0.001, d: 0.022, amp: 0.55 });
  dspGrains(o, rnd, { t: 0.01, len: 0.12, n: 16, f: [2500, 8000], g: 0.003, amp: 0.3, kind: "noise", fall: 0.3 });
  return o;
});
// マッシュルームボムの爆発: 胞子がはじける「ボフン」+ 毒の煙が広がる「シュワー」
sfxDef("bomb/spore", { bus: "sfx", gain: 0.28, vars: 3, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.9);
  dspTone(o, rnd, { len: 0.35, f: [150, 52], glide: 0.1, a: 0.002, d: 0.12, amp: 0.8 });
  dspNoise(o, rnd, { len: 0.35, type: "lp", f: [1100, 220], q: 0.7, a: 0.003, d: 0.1, amp: 0.7, brown: 0.6 });
  dspNoise(o, rnd, { t: 0.05, len: 0.75, type: "bp", f: [2400, 5200], q: 0.9, a: 0.12, d: 0.22, amp: 0.35 });
  dspBubbles(o, rnd, { t: 0.06, len: 0.5, n: 6, f: [500, 1600], d: 0.02, rise: 4, amp: 0.25 });
  return o;
});
// フロストレイ: 冷気の「キィン」(高いガラスのベル + 凍る「パキパキ」+ 細い風)
sfxDef("gun/ice", { bus: "sfx", gain: 0.085, vars: 3, jit: 0.05, pri: 0 }, rnd => {
  const o = dspNew(0.26);
  dspModes(o, rnd, { amp: 0.3, modes: [[NOTE(31), 0.06, 1], [NOTE(31) * 2.32, 0.035, 0.5], [NOTE(31) * 3.9, 0.02, 0.3]], jitter: 0.006 });
  dspGrains(o, rnd, { t: 0.01, len: 0.14, n: 12, f: [4000, 10000], g: 0.003, amp: 0.35, kind: "noise", fall: 0.35 });
  dspNoise(o, rnd, { len: 0.18, type: "bp", f: [5200, 2600], q: 2.2, a: 0.006, d: 0.05, amp: 0.4 });
  return o;
});
// コーラルブーメランを投げた: 回りながら飛び出す「フォン」(2 回うねる風切り + 木琴のような芯)
sfxDef("gun/coral", { bus: "sfx", gain: 0.11, vars: 3, jit: 0.05, pri: 0 }, rnd => {
  const o = dspNew(0.36);
  dspModes(o, rnd, { amp: 0.3, modes: [[NOTE(7), 0.05, 1], [NOTE(7) * 2.76, 0.025, 0.4]], jitter: 0.006 });
  dspNoise(o, rnd, { len: 0.13, type: "bp", f: [600, 1700], q: 1.8, a: 0.05, d: 0.03, amp: 0.55 });
  dspNoise(o, rnd, { t: 0.13, len: 0.13, type: "bp", f: [700, 1500], q: 1.8, a: 0.05, d: 0.03, amp: 0.4 });
  return o;
});
// スノーボールを撃った: 雪玉が押し出される「ポスッ」
sfxDef("gun/snow", { bus: "sfx", gain: 0.12, vars: 3, jit: 0.05, pri: 0 }, rnd => {
  const o = dspNew(0.24);
  dspTone(o, rnd, { len: 0.08, f: [NOTE(0), NOTE(-10)], glide: 0.03, a: 0.002, d: 0.025, amp: 0.6 });
  dspNoise(o, rnd, { len: 0.16, type: "lp", f: [2200, 500], q: 0.7, a: 0.003, d: 0.04, amp: 0.6 });
  dspGrains(o, rnd, { t: 0.02, len: 0.12, n: 10, f: [1500, 4500], g: 0.005, amp: 0.25, kind: "noise", fall: 0.3 });
  return o;
});
// 雪玉が砕けた: 「ボスッ、シャラ…」(こもった破裂 + 雪のかけら)
sfxDef("snow/burst", { bus: "sfx", gain: 0.2, vars: 3, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.6);
  dspTone(o, rnd, { len: 0.22, f: [120, 48], glide: 0.06, a: 0.002, d: 0.07, amp: 0.7 });
  dspNoise(o, rnd, { len: 0.3, type: "lp", f: [1800, 260], q: 0.7, a: 0.002, d: 0.08, amp: 0.7, brown: 0.3 });
  dspGrains(o, rnd, { t: 0.03, len: 0.45, n: 22, f: [2500, 8000], g: 0.006, amp: 0.3, kind: "noise", fall: 0.45 });
  return o;
});
// フルーツボムの爆発: 熟した実がはじける「パシャッ」+ 甘い上がる音
sfxDef("bomb/fruit", { bus: "sfx", gain: 0.27, vars: 3, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.6);
  dspTone(o, rnd, { len: 0.28, f: [170, 60], glide: 0.07, a: 0.002, d: 0.09, amp: 0.8 });
  dspNoise(o, rnd, { len: 0.22, type: "bp", f: [2400, 700], q: 0.8, a: 0.001, d: 0.06, amp: 0.7 });
  dspBubbles(o, rnd, { t: 0.03, len: 0.35, n: 8, f: [600, 2400], d: 0.016, rise: 6, amp: 0.35 });
  dspModes(o, rnd, { t: 0.02, amp: 0.16, modes: [[NOTE(14), 0.1, 1], [NOTE(19), 0.1, 0.8]], jitter: 0.004 });
  return o;
});
// 種がはじけた: 小さな「パチッ」
sfxDef("bomb/seed", { bus: "sfx", gain: 0.13, vars: 4, jit: 0.08, pri: 0 }, rnd => {
  const o = dspNew(0.18);
  dspTone(o, rnd, { len: 0.08, f: [420, 140], glide: 0.02, a: 0.001, d: 0.025, amp: 0.6 });
  dspNoise(o, rnd, { len: 0.07, type: "bp", f: [2800, 1500], q: 1, a: 0.0006, d: 0.014, amp: 0.7 });
  return o;
});
// 導線ドリルの電気が鉱脈を走った: 「バチバチッ」(はじける電気の粒 + 唸る短い音 + 金属の鳴り)
sfxDef("volt/zap", { bus: "sfx", gain: 0.11, vars: 3, jit: 0.06, pri: 0 }, rnd => {
  const o = dspNew(0.26);
  dspTone(o, rnd, { len: 0.12, f: [NOTE(19), NOTE(7)], glide: 0.04, wave: "saw", a: 0.001, d: 0.035, amp: 0.3 });
  dspNoise(o, rnd, { len: 0.16, type: "bp", f: [5200, 2600], q: 1.4, a: 0.001, d: 0.04, amp: 0.5, rough: [90, 0.85] });
  dspGrains(o, rnd, { len: 0.2, n: 18, f: [3000, 9000], g: 0.002, amp: 0.45, kind: "noise", fall: 0.25 });
  return o;
});
// プリズム砲を撃った: 澄んだ光の「キラン」(水晶の高い鳴り + 跳ね返る小さな鈴)
sfxDef("gun/prism", { bus: "sfx", gain: 0.08, vars: 3, jit: 0.04, pri: 0 }, rnd => {
  const o = dspNew(0.3);
  dspModes(o, rnd, { amp: 0.32, modes: [[NOTE(26), 0.07, 1], [NOTE(26) * 2.01, 0.05, 0.45], [NOTE(33), 0.04, 0.35]], jitter: 0.004 });
  dspModes(o, rnd, { t: 0.05, amp: 0.16, modes: [[NOTE(31), 0.04, 1], [NOTE(38), 0.03, 0.5]], jitter: 0.004 });
  dspNoise(o, rnd, { len: 0.08, type: "hp", f: [7000], q: 0.7, a: 0.001, d: 0.02, amp: 0.25 });
  return o;
});
// 岩盤ハンマーがたたいた: 重く低い「ゴンッ」(岩の胴鳴り + 低い衝撃 + 砕けるかけら)
sfxDef("hammer/hit", { bus: "sfx", gain: 0.17, vars: 3, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.34);
  dspTone(o, rnd, { len: 0.24, f: [NOTE(-17), NOTE(-26)], glide: 0.05, a: 0.001, d: 0.08, amp: 0.9 });
  dspModes(o, rnd, { amp: 0.28, modes: [[NOTE(-5), 0.09, 1], [NOTE(-5) * 2.63, 0.05, 0.5], [NOTE(-5) * 4.1, 0.03, 0.3]], jitter: 0.006 });
  dspNoise(o, rnd, { len: 0.12, type: "lp", f: [1600, 300], q: 0.8, a: 0.001, d: 0.03, amp: 0.6, brown: 0.5 });
  dspGrains(o, rnd, { t: 0.02, len: 0.2, n: 9, f: [800, 3000], g: 0.006, amp: 0.3, kind: "noise", fall: 0.35 });
  return o;
});
// 苔の灯がはじけた: やわらかい「ポフッ」と、胞子が舞う「シャララ」(明るい和音)
sfxDef("bomb/moss", { bus: "sfx", gain: 0.24, vars: 2, jit: 0.05, pri: 1 }, rnd => {
  const o = dspNew(0.62);
  dspTone(o, rnd, { len: 0.26, f: [140, 60], glide: 0.08, a: 0.002, d: 0.09, amp: 0.7 });
  dspNoise(o, rnd, { len: 0.28, type: "lp", f: [1300, 260], q: 0.7, a: 0.002, d: 0.08, amp: 0.6, brown: 0.5 });
  dspModes(o, rnd, { t: 0.06, amp: 0.13, modes: [[NOTE(19), 0.16, 1], [NOTE(23), 0.16, 0.8], [NOTE(26), 0.16, 0.7]], jitter: 0.004 });
  dspGrains(o, rnd, { t: 0.08, len: 0.45, n: 16, f: [3000, 8000], g: 0.004, amp: 0.2, kind: "tone", fall: 0.5 });
  return o;
});
// 星核砲が力をためはじめた: 上がっていく唸り (2 秒の間に高くなる)
sfxDef("cannon/charge", { bus: "sfx", gain: 0.16, vars: 1, jit: 0, pri: 2 }, rnd => {
  const o = dspNew(2.3);
  dspTone(o, rnd, { len: 2.3, f: [NOTE(-12), NOTE(12)], glide: 0.9, wave: "tri", a: 0.4, hold: 1.4, d: 0.15, amp: 0.45, vib: [9, 0.01] });
  dspTone(o, rnd, { len: 2.3, f: [NOTE(-5), NOTE(19)], glide: 0.9, a: 0.6, hold: 1.2, d: 0.15, amp: 0.25 });
  dspNoise(o, rnd, { len: 2.3, type: "bp", f: [400, 3200], q: 2, a: 0.8, hold: 1, d: 0.2, amp: 0.2 });
  return o;
});
// 星核砲を撃った: 大きな「ドォン」と、光の「キィィン」(低い爆発 + 金のベル)
sfxDef("cannon/fire", { bus: "sfx", gain: 0.4, vars: 1, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(1.3);
  dspTone(o, rnd, { len: 0.8, f: [110, 30], glide: 0.2, a: 0.002, d: 0.3, amp: 1 });
  dspNoise(o, rnd, { len: 0.9, type: "lp", f: [2600, 140], q: 0.7, a: 0.002, d: 0.22, amp: 0.9, brown: 0.5, rough: [30, 0.4] });
  [0, 7, 12, 16].forEach((n, i) => sfxBell(o, rnd, 0.02 + i * 0.03, n + 12, 0.9, 0.22, 1.2));
  return o;
});
// ワームボットがかじった: 「モグッ」(歯車の噛む音 + 土のこぼれ)
sfxDef("bot/munch", { bus: "sfx", gain: 0.13, vars: 4, jit: 0.07, pri: 0 }, rnd => {
  const o = dspNew(0.2);
  dspTone(o, rnd, { len: 0.07, f: [260, 150], glide: 0.02, wave: "tri", a: 0.002, d: 0.022, amp: 0.6 });
  dspNoise(o, rnd, { len: 0.05, type: "bp", f: [1100, 700], q: 1.6, a: 0.001, d: 0.014, amp: 0.6 });
  dspGrains(o, rnd, { t: 0.02, len: 0.13, n: 10, f: [900, 3200], g: 0.005, amp: 0.35, kind: "noise", fall: 0.3 });
  return o;
});
// 星を掘り尽くした
sfxDef("clear", { bus: "ui", gain: 0.5, jit: 0, pri: 3 }, rnd => {
  const o = dspNew(3.4);
  [0, 4, 7, 12, 16, 19, 24, 28, 31, 36].forEach((n, i) => sfxBell(o, rnd, i * MUS_32, n, 0.5, 0.4, 1.3));
  [-12, 0, 4, 7].forEach(n => dspTone(o, rnd, { t: MUS_32 * 10, len: 2.6, f: [NOTE(n)], wave: "tri", a: 0.1, hold: 0.3, d: 0.7, amp: 0.15, vib: [5, 0.004] }));
  dspTone(o, rnd, { t: MUS_32 * 10, len: 1.2, f: [NOTE(-24), NOTE(-36)], glide: 0.06, a: 0.003, d: 0.4, amp: 0.6 });
  dspGrains(o, rnd, { t: MUS_32 * 10, len: 2.2, n: 60, notes: [31, 57], g: 0.06, amp: 0.15, kind: "tone", fall: 0.3 });
  return o;
});

/* =========================================================
   持続音 (ループ)。game/sound.js が音程と大きさを動かし続ける
   ========================================================= */
/* ドリルのモーター: G2 の倍音 (うなり) + 歯車の鳴き + 刃先のガタつき。0.5秒でちょうど周期がそろう。
   鳴らすときの速さ: 止まっている 0.749 (D2) / 動いている 1 (G2) / 削っている 1.498 (D3) */
sfxDef("loop/motor", { bus: "sfx", gain: 1, loop: 0.5 }, rnd => {
  const L = 0.5, o = dspNew(loopSec(L)), f0 = loopHz(NOTE(-24), L);
  for (let h = 1; h <= 14; h++) dspTone(o, rnd, { len: loopSec(L), f: [f0 * h], amp: 0.55 / Math.pow(h, 1.15), a: 0.0001 });
  dspTone(o, rnd, { len: loopSec(L), f: [f0 * 7], amp: 0.12, a: 0.0001 });
  dspTone(o, rnd, { len: loopSec(L), f: [f0 * 12], amp: 0.06, a: 0.0001 });
  dspNoise(o, rnd, { len: loopSec(L), type: "bp", f: [2400], q: 1, amp: 0.3, am: [f0 / 2, 0.85] });
  dspNoise(o, rnd, { len: loopSec(L), type: "lp", f: [300], q: 0.7, amp: 0.25, brown: 0.6 });
  return o;
});
// 自機のエンジン (噴射の雑音 + G1 の低いうなり)。鳴らすときにローパスの開き具合で明るさを変える
sfxDef("loop/engine", { bus: "sfx", gain: 1, loop: 1 }, rnd => {
  const L = 1, o = dspNew(loopSec(L));
  dspNoise(o, rnd, { len: loopSec(L), type: "lp", f: [900], q: 0.6, amp: 0.8, brown: 0.7, rough: [9, 0.3] });
  dspNoise(o, rnd, { len: loopSec(L), type: "bp", f: [1600], q: 0.7, amp: 0.25, rough: [14, 0.4] });
  dspTone(o, rnd, { len: loopSec(L), f: [loopHz(NOTE(-36), L)], amp: 0.35, a: 0.0001 });
  dspTone(o, rnd, { len: loopSec(L), f: [loopHz(NOTE(-24), L)], amp: 0.12, a: 0.0001 });
  return o;
});
