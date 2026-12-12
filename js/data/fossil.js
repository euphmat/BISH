"use strict";
/* =========================================================
   data/fossil.js - 化石の図鑑 (種類・部位・どこで出るか・全部そろったときの効果)

   ユーザーの指示: 化石を種類ごとに集めて基地に飾る (博物館)・全部そろうと何かが起きる・十分集めると古代の生き物がボットとしてよみがえる。
   - 化石のブロックを壊す (自機・サブ機・ボットのどれでも) と、その地方の種類の化石を掘ったことになる (state.fosDig)。
     その地方で 1 つ目・そこから FOS_EVERY 個ごとに、まだ見つけていない部位が 1 つ見つかる (state.fos = 種類ごとの部位のビット)。
     運に左右されない (同じだけ掘れば同じだけ見つかる)。見つける処理は game/fossil.js
   - 部位が 4 つそろうと、その種類の化石ボットを化石で **復元** (= 制作) できる (data/equipment.js の bot_ammo など。宇宙基地で)
   - 全部の種類がそろうと **太古の目覚め**: 博物館のまんなかの太古の卵がかえり、化石ボットの性能がすべて FOS_WAKE_MUL 倍
   地方: 草原・林 = 三葉虫 / 海・湿原 = アンモナイト / 虹晶の雪嶺 = 翼竜 / 世界樹の森 = ティラノ (data/planet.js の BIOMES)
   絵は svg/fossil.js (骨格の標本・博物館・化石ボット)、博物館は render/museum.js、図鑑の画面は ui/museum.js
   ========================================================= */

const FOSSILS = [
  { key: "trilo", name: "三葉虫",       bot: "bot_trilo", home: ["meadow", "grove"], parts: ["頭", "目", "胴", "尾"] },
  { key: "ammo",  name: "アンモナイト", bot: "bot_ammo",  home: ["ocean", "swamp"],  parts: ["殻", "渦", "腕", "隔壁"] },
  { key: "ptera", name: "翼竜",         bot: "bot_ptera", home: ["snow"],            parts: ["頭骨", "翼", "胴", "足"] },
  { key: "rex",   name: "ティラノ",     bot: "bot_rex",   home: ["forest"],          parts: ["頭骨", "背骨", "腕", "足"] },
];
const FOS_PARTS = 4, FOS_FULL = (1 << FOS_PARTS) - 1;
const FOS_EVERY = 7;          // その地方で 1 つ目と、そこからこの数の化石を掘るごとに部位が 1 つ見つかる (1・8・15・22 個目)
const FOS_WAKE_MUL = 1.5;     // 太古の目覚めのあと、化石ボットの性能がこの倍
const FOS_BY_KEY = {}, FOS_HOME = {};   // 種類のキー → 種類 / 地方のキー → 種類のキー
for (const f of FOSSILS){ FOS_BY_KEY[f.key] = f; for (const h of f.home) FOS_HOME[h] = f.key; }

// セーブの形を整える (数でないものは捨てる)
for (const o of [state.fos, state.fosDig]) for (const k in o){ const v = Math.floor(o[k]); if (!FOS_BY_KEY[k] || !(v > 0)) delete o[k]; else o[k] = v; }
for (const k in state.fos) state.fos[k] &= FOS_FULL;

const fosMask = k => state.fos[k] | 0;
const fosCount = k => { let m = fosMask(k), n = 0; while (m){ n += m & 1; m >>= 1; } return n; };
const fosDone = k => fosMask(k) === FOS_FULL;
const fosAllDone = () => { for (const f of FOSSILS) if (!fosDone(f.key)) return false; return true; };
const fosTotal = () => { let n = 0; for (const f of FOSSILS) n += fosCount(f.key); return n; };
const fosMul = () => state.fosWoke ? FOS_WAKE_MUL : 1;
// 化石ボットのいちばん大事な性能 (段ごとの表 pow × 太古の目覚め)。毎フレーム呼んでよい
const fosPow = (e, lv) => e.pow[(lv || weaponLv(e)) - 1] * fosMul();
const fosPowText = (e, lv) => (Math.round(fosPow(e, lv) * 10) / 10) + (e.unit || "");
/* 太古の力 (ユーザーの声「地表を削りきったあと、ブロックが削れるのがかなり遅い」で足した): 化石ボットは大昔からその地層に棲んでいた生き物なので、
   地層の硬さ (data/planet.js の LAYERS の hp 倍) のうち この割合 (0〜1) を無視して砕く (data/planet.js の cellDmg・hitAnc)。
   無視するのは「硬さの上乗せの分」の割合 = 化石ボットには地層の倍率が 1 + (hp − 1) × (1 − 割合) に見える (割合 45% で 約 1.7 倍の速さ)。
   段の表 anc (%) + 進化 1 回ごとに FOS_ANC_EVO (%)。装甲と地圧はほかの武器と同じに引く (地層を掘りつくして進むきまりは変えない)。毎フレーム呼んでよい
   (ユーザーの声「浅い層を突破するための化石が強すぎる」で弱めた: 前は 20〜80% を、入るダメージに 1 + (hp − 1) × 割合 倍 = 浅い層で 25〜96 倍 と掛けていた) */
const FOS_ANC_EVO = 5;
const fosAnc = (e, lv) => e.anc ? (e.anc[(lv || weaponLv(e)) - 1] + FOS_ANC_EVO * weaponAwake(e, lv)) / 100 : 0;
/* 大型モンスター (ユーザーの指示: 化石ボットを超強化・大型モンスターになるように): 化石ボットは育つほど体が大きくなる。
   描く大きさ = もとの絵の × fosSize (Lv1 = 1。進化するたびに大きく跳ね上がり、進化 3 で 約 3 倍: render/museum.js)。
   体が大きいぶん、取り付く距離・かむ距離・持ち主のまわりを回る輪も fosBody 倍 (game/fossil-bot.js)。毎フレーム呼んでよい */
const FOS_SIZE_TIER = [0, 0.45, 0.9, 1.6];
const fosSize = (e, lv) => { const l = lv || weaponLv(e); return 1 + (l - 1) * 0.014 + FOS_SIZE_TIER[awakeTier(e, l)]; };
const fosBody = (e, lv) => 0.6 + 0.4 * fosSize(e, lv);
// 地層の倍率 hp のブロックに、太古の力 a (0〜1) で入るダメージの倍率 (data/planet.js の cellDmg と同じ式)
const ancMulOf = (hp, a) => hp / (1 + (hp - 1) * (1 - a));
// 浅い層 (LAYERS[1]) で、地層の硬さを無視する分を入れたダメージの倍率 (右パネルの「太古の力」の数字)
const fosAncMul = (e, lv) => Math.round(ancMulOf(LAYERS[1].hp, fosAnc(e, lv)) * 10) / 10;
