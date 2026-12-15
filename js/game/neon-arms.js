"use strict";
/* =========================================================
   game/neon-arms.js - ネオンの星の装備の動き (ユーザーの指示: ネオンの星の武器の開発。印は neon: 1。数字は data/equipment.js)

   - 時限砲 (機首。飛び道具: 弾はふつうに飛ぶ = game/gun.js): 当たったブロックに時限弾を仕掛ける (tickStick)。時限弾は ticks のリングで、
       fuse 秒たつと半径 boomR に 威力 × boom % × 重ねた数 ではじける。同じブロックに同じ船がもう 1 発当てると、時間はそのままで 1 つ重なる (stackMax まで)
       覚醒: 歯車の欠片 (はじけると欠片が飛び散る) / 二度刻み (少しあとにもう 1 度) / 大時計の鐘 (仕掛けた所が一斉に爆ぜる。時限弾はそのまま)
   - ステンドグラス砲 (両翼。飛び道具): 弾が当たると砕け (shardBurst)、かけら shard 枚が当たった所から奥へ扇に飛び散る (開き SHARD_FAN)。
       かけらは shards のリングで、最初に入ったブロック (砕けた所のブロックは除く) に 威力 × shardPct % を 1 回当てて消える
       覚醒: 二度割れ (かけらがもう 1 度割れる) / バラ窓 (前に光がしばらく残る) / 大聖堂の光 (貫く光の筋が扇に)
   きまりはほかの武器と同じ: 当てるのは cutCircle (装甲・地圧・凍ったブロックは cellDmg)。撃った船の耐久が尽きていたら当てない。当たったら c.work()。
   宇宙基地に入港している間は、時限弾もかけらも出さない (大水晶にはふつうの弾だけ)。リングは型付き配列 (毎フレーム配列やオブジェクトを作らない)
   描画は render/art-neon.js、絵は js/svg/equip-neon.js
   ========================================================= */

const TICK_MAX = 48;          // 仕掛けてある時限弾の数の上限 (リング。あふれたら古いものから上書き = すぐにはじけさせる)
const TICK_NEAR = 30;         // この距離 (px) までの時限弾には重ねる (となりのブロックに当たっても重なる)
const SHARD_MAX = 192;        // 飛んでいるかけらの数の上限
const SHARD_FAN = 0.75;       // かけらが飛び散る扇の半分の開き (rad)
const SHARD_SPEED = 330;      // かけらの速さ
const SHARD_R = 3;            // かけらの当たりの半径
const NQ = { bell: 2, horn: 2, rose: 3, nave: 4, swing: 5, blaze: 6, volley: 2, ring: 5, city: 2, mine: 6, storm: 5, glow: 2, cut: 5, quake: 7, cloud: 2, fleet: 5, steam: 7, barrage: 2, haymaker: 5, leadrain: 6, grand: 1, foam: 4, crackrain: 7, bigsign: 0, world: 3, domino: 6, rail: 0, net: 3, anchor: 7, twig: 0, pin: 3, vortex: 7, helix: 0, pinch: 3, smoke: 6, warp: 0, grind: 3, cross: 6, rod: 0, wind: 3, grate: 6, seism: 0, press: 3, tether: 6, pano: 0, stone: 3, fuse: 6, loom: 0, top: 3, spring: 6, morse: 0, rake: 3 };   // 船の c.awk の番号 (機首 0〜2・両翼 3〜5: game/awake.js の AWK_Q と同じ分け方)
const WAVE_MAX = 32;          // 広がっている霧笛の波の数の上限
const WAVE_STEP = BS * 0.9;   // 波がブロックに当たる輪の間かく (この幅ごとに 1 回)
const WAVE_PT = BS * 0.8;     // 輪の上で当てる点の間かく
const WAVE_HIT_R = BS * 0.42; // 1 つの点の当たりの半径 (ブロック 1 つ)
const GAS_MAX = 768;          // ガスのマスの数の上限 (リング)
const GAS_SPAN = 9;           // ガスが広がるのは、はじけた所から このマス数まで
const GAS_POP = { kind: "gas" };   // 燃えたガスの与ダメージの数字の色
const OWL_HOVER = 15;         // からくり梟が、狙ったブロックの中心からこのくらい手前にとまる
const OWL_POP = { kind: "owl", pierce: true };   // 梟のくちばしの数字の色と、装甲を無視する印 (cutCircle)
const RUST_MAX = 512;         // 錆びているブロックの数の上限 (リング)
const RUST_GAP = 0.5;         // 錆がかじる間かく (秒)
const RUST_GEN = 3;           // 錆がうつる代の上限 (はじけた所が 0 代)
const RUST_POP = { kind: "rust" };   // 錆の数字の色
const HOOK_N = 16;            // 鎖の鉤の数 (船ごとに両翼で 2 本。船は 7 機まで)
const GEAR_POP = { kind: "gear" };   // 歯車ボットの数字の色
const SHELL_MAX = 64;         // 臼砲の砲弾の数の上限 (リング)
const SHELL_FX = 16;          // はじけた所の絵の数 (リング)
const BAT_PER = 24;           // 煤こうもり 1 つの こうもりの席の数
const BAT_N = BAT_PER * 21;   // こうもりの席 (船 7 機 × ボット 3)
const BAT_POP = { kind: "hook" };   // こうもりの数字の色
const SWEEP_FX = 16;          // 大鎌の薙いだ扇の絵の数 (リング)
const TOLL_MAX = 32;          // 黒曜の鐘の数の上限 (リング)
const TOLL_GAP = 0.45;        // 鐘が鳴る間かく (秒)
const TOLL_POP = { kind: "owl" };   // 鐘の数字の色
const TUBE_MAX = 64;          // 刺さっているネオン管の数の上限 (リング)
const TUBE_GAP = 0.3;         // つないだ線が光る間かく (秒)
const TUBE_NEAR = BS * 1.6;   // つないだ線から、中心がこの距離までのブロックに当たる (掘ったトンネルの壁まで届く)
const FIRE_LATER = 32;        // 少しあとに咲く花火の数の上限 (リング)
const MOUSE_MAX = 96;         // 走っている・掘っている ぜんまい鼠の数の上限 (リング)
const MOUSE_POP = { kind: "rust" };   // 鼠の数字の色
const HEAT_MAX = 32;          // 熱い所の数の上限 (リング)
const HEAT_NEAR = BS * 1.5;   // 光を当てた所から この距離までの熱い所が熱くなる
const HEAT_SEC = 2.5;         // この秒数 当てないと冷める
const HEAT_BEAM = 8;          // 灼熱灯の光線の絵の数 (リング)
const HEAT_POP = { kind: "gas" };   // 噴き出した所の数字の色
const WIRE_FX = 16;           // 鋼糸の鋸の糸の絵の数 (リング)
const WIRE_NEAR = BS * 0.75;  // 糸の線から、中心がこの距離までのブロックに当たる
const WEDGE_MAX = 48;         // 打ち込まれている楔の数の上限 (リング)
const WEDGE_GAP = 0.1;        // 楔が 1 回進む間かく (秒)
const WEDGE_POP = { kind: "auger" };   // 楔の数字の色
const LAMP_FX = 24;           // 探照灯の光の絵の数 (リング)
const LAMP_NEAR = BS * 0.6;   // 光の線から、中心がこの距離までのブロックに当たる
const ARC_FX = 48;            // 電弧砲の電気の道すじの絵の数 (リング)
const ARC_REACH = 2;          // 電気が飛び移る遠さ (マス)
const ARC_POP = { kind: "glass" };   // 電気の数字の色
const PLANE_MAX = 64;         // 飛んでいる紙飛行機の数の上限 (リング)
const PLANE_POP = { kind: "horn" };  // 紙飛行機の数字の色
const BOIL_MAX = 24;          // 残った蒸気釜の数の上限 (リング)
const BOIL_GAP = 0.5;         // 釜が蒸気を噴く間かく (秒)
const BOIL_NEAR = BS * 0.6;   // 蒸気の線から、中心がこの距離までのブロックに当たる
const GAT_REST = 0.6;         // 回転砲: この秒数撃たないと砲身が止まる
const FIST_FX = 16;           // 伸びた拳の絵の数 (リング)
const FIST_MS = 160;          // 拳が伸びて戻るまで (ms。絵だけ)
const LEAD_RANGE = 360;       // 鉛玉が飛べる長さ (これを過ぎると消える)
const SPIDER_POP = { kind: "owl" };   // からくり蜘蛛の数字の色
const FORK_FX = 16;           // 音叉砲の共鳴の輪の絵の数 (リング)
const BUBBLE_MAX = 64;        // 漂っている泡の数の上限 (リング)
const CRACK_MAX = 32;          // 鳴っている爆竹の数の上限 (リング)
const CRACK_GAP = 0.12;        // 爆竹が 1 回鳴る間かく (秒)
const CRACK_HOP = 40;          // 爆竹が次に跳ぶ遠さ
const ORGAN_MAX = 24;          // 広がっている音の輪の数の上限 (リング)
const ORGAN_SPEED = 160;       // 音の輪が広がる速さ
const SIGN_FX = 16;            // 押した看板の絵の数 (リング)
const YOYO_SPEED = 300;        // ヨーヨーが伸びる速さ (戻りはこの 1.3 倍)
const YOYO_TICK = 0.1;         // 回っているヨーヨーが削る間かく (秒)
const YLOOP_FX = 8;            // 世界一周の輪の絵の数 (リング)
const DOMINO_MAX = 32;         // 倒れているドミノの列の数の上限 (リング)
const DOMINO_FX = 96;          // 倒れた札の絵の数 (リング)
const DOMINO_GAP = 0.06;       // ドミノが 1 枚倒れる間かく (秒)
const DOMINO_STEP = 18;        // 1 枚で進む長さ
const DOMINO_CLIMB = 3;        // ドミノが上り下りできる段差 (マス)
const RAIL_FX = 16;            // レールガンの線の光の数 (リング)
const RAIL_STEP = 6;           // レールガンの線が削る点の間かく
const NET_MAX = 32;            // 飛んでいる網の数の上限 (リング)
const NET_SPEED = 260;         // 網が飛ぶ速さ
const NET_STEP = 7;            // 網が削る点の間かく
const NETFX_MAX = 16;          // 網で削った跡の光の数 (リング)
const ANCHOR_MAX = 24;          // 沈んでいる錨の数の上限 (リング)
const ANCHOR_GAP = 0.04;        // 錨が 1 歩沈む間かく (秒)
const ANCHOR_STEP = 8;          // 錨が 1 歩で沈む長さ
const ANCHOR_END = 1.8;         // 底で削る半径の倍率
const TENT_STEP = 8;            // クラゲの触手が刺す点の間かく
const TENT_SPREAD = 0.45;       // クラゲの触手どうしの開き (rad)
const TWIG_MAX = 128;           // 飛んでいる枝の弾の数の上限 (リング)
const TWIG_SPEED = 320;         // 枝の弾が飛ぶ速さ
const TWIG_GEN = 3;             // 枝が分かれる代の数 (大樹は 2 代多い)
const TWIG_ANG = 0.38;          // 分かれた枝が開く角度 (rad)
const TWIG_CUT = 8;             // 分かれる前の枝が突き抜けながら削る間かく
const PIN_MAX = 48;             // 針が刺さった所の数の上限 (リング)
const PIN_NEAR = 10;            // この近さの針は同じ所にたまる
const PIN_HIT = 3;              // 針 1 本が削る半径
const PIN_LIFE = 4;             // 刺さった針が抜けるまで (秒)
const PIN_FAN = 0.3;            // 針の扇の開き (rad)
const PINFX_MAX = 32;           // 飛んだ針の光の筋の数 (リング)
const VORT_MAX = 16;            // 巻いている渦の数の上限 (リング)
const VORT_GAP = 0.08;          // 渦の輪が 1 段縮む間かく (秒)
const VORT_STEPS = 10;          // 渦の輪が外から中心まで縮む段の数
const VORT_PT = 14;             // 渦の輪の上で削る点の間かく
const VORT_HIT = 6;             // 渦の輪の 1 点が削る半径
const HELIX_MAX = 48;           // 飛んでいる螺旋の弾の数の上限 (リング)
const HELIX_SPEED = 360;        // 螺旋の弾が進む速さ
const HELIX_WAVE = 40;          // 螺旋の弾が 1 回揺れるあいだに進む長さ
const HELIX_CUT = 8;            // 螺旋の弾が突き抜けながら削る間かく
const HELIX_RANGE = 1;          // 螺旋の弾が届く長さ (shot.range の何倍)
const HELIX_TRAIL = 6;          // 描く尾の点の数
const PINCH_FX = 24;            // 鉄のやっとこの光の数 (リング)
const PINCH_PICK = 16;          // 閻魔のやっとこが一度に挟む数の上限
const SMOKE_MAX = 16;           // 広がっている煙の輪の数の上限 (リング)
const SMOKE_GAP = 0.07;         // 煙の輪が 1 段広がる間かく (秒)
const SMOKE_STEPS = 10;         // 煙の輪がはじけた所から外まで広がる段の数
const SMOKE_R0 = 4;             // 煙の輪のはじめの半径
const SMOKE_PT = 12;            // 煙の輪の上で削る点の間かく
const SMOKE_HIT = 5;            // 煙の輪の 1 点が削る半径
const MOTH_STAY = 2.5;          // ネオンの蛾が 1 か所に鱗粉をまき続ける長さ (秒)
const MOTH_NEAR = 26;           // ネオンの蛾が目当てのこれだけそばに来たら鱗粉をまく
const MOTH_FLUT = 6;            // 目当てのまわりで羽ばたいて揺れる幅
const MOTH_TRAIL = 0.25;        // 鱗粉の帯をまくか確かめる間かく (秒)
const CROSS_FX = 24;           // 十字路の信号玉の道の光の数 (リング)
const CROSS_PT = 8;            // 十字路の信号玉の道の上で削る点の間かく
const CROSS_HIT = 5;           // 道の 1 点が削る半径
const PIGEON_TRY = 8;          // 伝書鳩が遠い目当てを探すときに見くらべる数
const PIGEON_HOME = 14;        // 伝書鳩がこれだけ持ち主のそばに戻ったら、帰ったことにする
const PIGEON_NEAR = 10;        // 伝書鳩が目当てのこれだけそばに来たら手紙を落とす
const PIGEON_GIVEUP = 2.5;     // 着けないまま これだけたったら、その場で手紙を落とす (秒)
const ROD_MAX = 12;            // 刺さっている避雷針の数 (リング)
const ROD_FX = 32;             // 避雷針砲の雷の光の数 (リング)
const ROD_GAP = 0.6;           // 避雷針に雷が落ちる間かく (秒)
const ROD_SEC = 3;             // 避雷針が残る秒
const ROD_PT = 8;              // 雷の線の上で削る点の間かく
const ROD_HIT = 5;             // 刺さった所と雷の点が削る半径
const WIND_FX = 16;            // ゼンマイ羽根の光の数 (リング)
const WIND_IDLE = 3;           // 撃っていない間に巻ける速さ (倍)
const WIND_POKE = 50;          // 巻いている間に突く威力 (%)
const GRATE_FX = 24;           // 鉄格子の玉の網の光の数 (リング)
const GRATE_PT = 8;            // 鉄格子の玉の網の目の間かく
const GRATE_HIT = 3;           // 網の 1 点が削る半径
const SCOPE_TRY = 10;          // 測量の望遠鏡が硬い的を探すときに見くらべる数
const SCOPE_PT = 8;            // 照準線の上で削る点の間かく
const SCOPE_HIT = 3;           // 照準線の 1 点が削る半径
const QUAKE_FX = 24;           // 震源砲の揺れの光の数 (リング)
const QUAKE_PT = 8;            // 揺れの上で削る点の間かく
const QUAKE_HIT = 4;           // 揺れの 1 点・震源が削る半径
const STAMP_FX = 32;           // 活字の判の跡の光の数 (リング)
const STAMP_PT = 4;            // 判の中で削る点の間かく
const STAMP_D = 5;             // 判の奥行きの半分
const STAMP_HIT = 3;           // 判の 1 点が削る半径
const TETHER_FX = 24;          // 張り綱の玉の綱の光の数 (リング)
const TETHER_PT = 8;           // 綱の上で削る点の間かく
const TETHER_HIT = 4;          // 綱の 1 点が削る半径
const TETHER_SEC = 4;          // この秒数より前にはじけた所とはつながない
const SNAIL_TRAIL = 8;         // ネオンの蝸牛の粘液の跡の数
const SNAIL_HIT = 3;           // 蝸牛が 1 か所を削る半径
const SNAIL_DX = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]);   // 蝸牛が這う 8 方向
const SNAIL_DY = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]);
const CAM_FX = 24;             // 霧の写真機の枠の光の数 (リング)
const CAM_D = 30;              // 写す枠の奥行きの半分
const CAM_CELLS = 128;         // 1 枚に写るブロックの上限
const CAM_KIND = 20;           // 写った素材の種類が 1 つ増えるごとの威力 (%)
const CAM_KIND_MAX = 6;        // 種類はここまで数える
const SKIP_FX = 48;            // 灰岩の水切り石の跳ねた弧の数 (リング)
const SKIP_HIT = 4;            // 石が 1 回跳ねて削る半径
const SKIP_GAP = 40;           // 1 回跳ねる長さ
const SKIP_FALL = 80;          // 1 回跳ねるごとに残る威力 (%)
const SKIP_FAN = 0.15;         // 百段跳びの石の扇の間かく (ラジアン)
const FUSE_MAX = 640;          // 導火線の玉の爆ぜる点の数 (リング)
const FUSE_STEP = 10;          // 導火線の点の間かく
const FUSE_TURN = 1;           // 1 点ごとに曲がる大きさ (ラジアン)
const FUSE_GAP = 0.06;         // 1 点ごとに燃え進む秒
const FUSE_HIT = 5;            // 1 点が爆ぜる半径
const KNIGHT_HIT = 4;          // 鉄の騎士駒が突く半径
const KNIGHT_DX = new Int8Array([1, 2, 2, 1, -1, -2, -2, -1]);   // 騎士の跳び方 (前へ 2・横へ 1) の 8 つ
const KNIGHT_DY = new Int8Array([2, 1, -1, -2, -2, -1, 1, 2]);
const LOOM_FX = 24;            // 機織りの杼砲の織った糸の光の数 (リング)
const LOOM_PT = 6;             // 1 段の中で削る点の間かく
const LOOM_HIT = 4;            // 1 点が削る半径
const LOOM_ROWS = 4;           // 奥へ織り進む段の数 (そのあと手前へ戻る)
const LOOM_ROW = 10;           // 1 段の奥行き
const TOP_MAX = 32;            // 回っている鋼の独楽の数 (リング)
const TOP_GAP = 0.12;          // 独楽が 1 歩進む秒
const TOP_STEP = 8;            // 独楽の 1 歩の長さ
const TOP_HIT = 5;             // 独楽が足もとを削る半径
const SPRING_MAX = 384;        // ぜんまいの玉の爆ぜる点の数 (リング)
const SPRING_STEP = 9;         // 渦巻きの点の間かく
const SPRING_R0 = 6;           // 渦巻きのはじめの半径
const SPRING_GROW = 1.6;       // 1 点ごとに広がる半径
const SPRING_GAP = 0.05;       // 1 点ごとに爆ぜ進む秒
const SPRING_HIT = 5;          // 1 点が爆ぜる半径
const CHISEL_HIT = 6;          // 鑿の石工が 1 回に削る半径
const CHISEL_FACE = 0.25;      // 空気の面が 1 つ増えるごとに強くなる割合
const MORSE_FX = 192;          // 電信の打鍵砲の打った点と線の光 (リング)
const MORSE_HIT = 5;           // 点 1 つが削る半径
const MORSE_SP = 3;            // 点と線のあいだのすきま
const MORSE_DASH = 14;         // 線の長さ
const MORSE_WIRE = 14;         // 二本の電線の横のずれ
const MORSE_LONG = 50;         // 一斉送信の 1 字ごとに奥へ進む長さ
const RAKE_MAX = 128;          // 鉄の熊手のかき寄せている爪の数 (リング)
const RAKE_W = 14;             // 爪を並べる横の半分
const RAKE_STEPS = 6;          // 爪がかき寄せる歩数
const RAKE_HIT = 6;            // 爪 1 本が 1 歩で削る半径
const RAKE_STEP = 8;           // 1 歩でかき寄せる長さ
const RAKE_GAP = 0.12;         // 1 歩ごとの秒
const RAKE_DIG = 10;           // 最初のブロックから爪を打ち込む深さ
const WARP_FX = 32;            // 転送砲の門の光の数 (リング)
const GRIND_FX = 32;           // 砥石車の火花の数 (リング)
const GRIND_PT = 8;            // 砥石車が線の上で削る点の間かく
const JET_FX = 64;            // 蒸気の絵の数 (リング)
const PEND_POP = { kind: "bell" };   // 鉄球の数字の色
const neonArm = { ticks: 0, stacks: 0, booms: 0, shards: 0, shardHits: 0, bells: 0, waves: 0, waveHits: 0, echoes: 0, gas: 0, gasCells: 0, burns: 0, gasHits: 0, owlPecks: 0, owlPerches: 0, owlDeep: 0, flaps: 0, feathers: 0, rusts: 0, rustBites: 0, rustSpread: 0, rustFalls: 0, decays: 0, hooks: 0, hookLatches: 0, hookYanks: 0, hookHops: 0, hookRips: 0, chainHits: 0, swings: 0, gearGrinds: 0, gearSparks: 0, gearBites: 0, bigGears: 0, shells: 0, shellDigs: 0, shellBooms: 0, shraps: 0, reBooms: 0, volleys: 0, bats: 0, batBites: 0, batSonics: 0, batCalls: 0, nightfalls: 0, reaps: 0, reapHits: 0, mistBlades: 0, backReaps: 0, reapRings: 0, bellsLeft: 0, tolls: 0, tollHits: 0, tollEchoes: 0, bellShards: 0, vespers: 0, tubes: 0, tubeLinks: 0, tubeZaps: 0, tubeHits: 0, tubeBursts: 0, tubeBranches: 0, neonCities: 0, fireworks: 0, blooms: 0, fireStars: 0, willows: 0, doubleBlooms: 0, starmines: 0, umbSpins: 0, umbHits: 0, umbDrops: 0, umbExtra: 0, umbStorms: 0, mice: 0, mouseDigs: 0, mouseGnaws: 0, mouseKids: 0, mouseMarches: 0, heatShots: 0, heatHits: 0, erupts: 0, heatSpread: 0, melts: 0, glows: 0, wires: 0, wireHits: 0, wireDoubles: 0, wireSparks: 0, wireSweeps: 0, wedges: 0, wedgeBooms: 0, wedgeHits: 0, wedgeCracks: 0, wedgeTwins: 0, quakes: 0, lamps: 0, lampHits: 0, lampTwins: 0, lampScorches: 0, lampFloods: 0, arcShots: 0, arcHits: 0, arcJumps: 0, arcCharges: 0, arcForks: 0, arcClouds: 0, planes: 0, planeHits: 0, confetti: 0, planeTurns: 0, fleets: 0, boilers: 0, jets: 0, jetHits: 0, scalds: 0, boilEights: 0, boilRoars: 0, pends: 0, pendHits: 0, pendSmashes: 0, pendTwins: 0, pendSpins: 0, gatVolleys: 0, gatBullets: 0, incends: 0, gatTwins: 0, gatBarrShots: 0, barrages: 0, fists: 0, fistHits: 0, fistWaves: 0, fistCombos: 0, haymakers: 0, leadBooms: 0, pellets: 0, leadMelts: 0, leadBounces: 0, leadRains: 0, spiderBites: 0, spiderHits: 0, venoms: 0, spiderTwins: 0, webs: 0, forkShots: 0, forkHits: 0, overtones: 0, chords: 0, grands: 0, bubbles: 0, bubblePops: 0, bubbleHits: 0, bigBubbles: 0, bubbleChains: 0, foams: 0, crackers: 0, crackForks: 0, crackRains: 0, crackHits: 0, crackPops: 0, tantrums: 0, organRings: 0, organEchoes: 0, organBlasts: 0, organHits: 0, basses: 0, signs: 0, signHits: 0, signBlinks: 0, signTwins: 0, bigSigns: 0, yoyos: 0, yoyoHits: 0, frictions: 0, yoyoBacks: 0, yoyoWorlds: 0, yoyoWorldHits: 0, dominoBooms: 0, dominos: 0, dominoHits: 0, dominoPushes: 0, dominoStacks: 0, bigDominos: 0, wispBurns: 0, wispHits: 0, foxfires: 0, wispTwins: 0, wispParades: 0, rails: 0, railHits: 0, railBurns: 0, railTwins: 0, bigRails: 0, bigRailHits: 0, nets: 0, netHits: 0, netKnots: 0, netTwins: 0, bigNets: 0, bigNetHits: 0, anchorBooms: 0, anchorTwins: 0, bigAnchors: 0, anchorHits: 0, anchorSteps: 0, anchorChains: 0, anchorEnds: 0, jellyStings: 0, jellyHits: 0, jellyShocks: 0, jellyExtra: 0, bigJellies: 0, bigJellyHits: 0, twigShots: 0, twigSplits: 0, twigHits: 0, twigBlooms: 0, twigTriples: 0, bigTwigs: 0, bigTwigHits: 0, pinShots: 0, pinHits: 0, pinBursts: 0, pinLinks: 0, pinBacks: 0, bigPins: 0, bigPinHits: 0, vortexBooms: 0, vortexSteps: 0, vortexHits: 0, vortexCores: 0, vortexTwins: 0, bigVortexes: 0, bigVortexHits: 0, mirrorShots: 0, mirrorHits: 0, mirrorTwins: 0, mirrorBacks: 0, kaleidos: 0, bigMirrors: 0, bigMirrorHits: 0, helixShots: 0, helixHits: 0, helixThreads: 0, helixTriples: 0, bigHelixes: 0, bigHelixHits: 0, pinches: 0, pinchDeep: 0, pinchRips: 0, pinchTwins: 0, bigPinches: 0, bigPinchHits: 0, smokeBooms: 0, smokeSteps: 0, smokeHits: 0, smokePuffs: 0, smokeTwins: 0, bigSmokes: 0, bigSmokeHits: 0, mothDusts: 0, mothHits: 0, mothTrails: 0, mothPairs: 0, bigMoths: 0, bigMothHits: 0, warps: 0, warpHits: 0, warpRifts: 0, warpTwins: 0, bigWarps: 0, bigWarpHits: 0, grinds: 0, grindHits: 0, grindSparks: 0, grindTwins: 0, bigGrinds: 0, bigGrindHits: 0, crossBooms: 0, crossHits: 0, crossEnds: 0, crossDiags: 0, bigCrosses: 0, bigCrossHits: 0, pigeonDrops: 0, pigeonHits: 0, pigeonHomes: 0, pigeonSeals: 0, pigeonPairs: 0, bigPigeons: 0, bigPigeonHits: 0, rodShots: 0, rodPins: 0, rodStrikes: 0, rodHits: 0, rodZaps: 0, rodDowns: 0, bigRods: 0, bigRodHits: 0, windPokes: 0, windPokeHits: 0, windReleases: 0, windHits: 0, windRewinds: 0, windTwins: 0, bigWinds: 0, bigWindHits: 0, grateBooms: 0, grateHits: 0, grateCores: 0, grateTwins: 0, bigGrates: 0, bigGrateHits: 0, scopeShots: 0, scopeHits: 0, scopeLines: 0, scopeLineHits: 0, scopeTwins: 0, bigScopes: 0, bigScopeHits: 0, quakeShots: 0, quakeCores: 0, quakeHits: 0, quakeAfters: 0, quakeDeeps: 0, bigQuakes: 0, bigQuakeHits: 0, stamps: 0, stampHits: 0, stampInks: 0, stampTwins: 0, bigStamps: 0, bigStampHits: 0, tetherBooms: 0, tetherLinks: 0, tetherHits: 0, tetherKnots: 0, tetherTris: 0, bigTethers: 0, bigTetherHits: 0, snailSteps: 0, snailHits: 0, slimeHits: 0, snailBlobs: 0, snailForks: 0, bigSnails: 0, bigSnailHits: 0, camShots: 0, camHits: 0, camKinds: 0, camDevs: 0, camTwins: 0, bigCams: 0, bigCamHits: 0, skips: 0, skipHops: 0, skipHits: 0, skipRipples: 0, skipTwins: 0, bigSkips: 0, bigSkipHits: 0, fuseBooms: 0, fusePops: 0, fuseHits: 0, fuseEnds: 0, fuseForks: 0, bigFuses: 0, bigFuseHits: 0, knightJumps: 0, knightHits: 0, knightCaps: 0, knightForks: 0, bigKnights: 0, bigKnightHits: 0, loomShots: 0, loomHits: 0, loomFrays: 0, loomTwins: 0, bigLooms: 0, bigLoomHits: 0, topThrows: 0, topSpins: 0, topHits: 0, topFlicks: 0, topTwins: 0, bigTops: 0, bigTopHits: 0, springBooms: 0, springPops: 0, springHits: 0, springBacks: 0, springTwins: 0, bigSprings: 0, bigSpringHits: 0, chiselCuts: 0, chiselHits: 0, chiselChips: 0, chiselTwins: 0, bigChisels: 0, bigChiselHits: 0, morseShots: 0, morseHits: 0, morseStatics: 0, morseTwins: 0, bigMorses: 0, bigMorseHits: 0, rakeThrows: 0, rakeSteps: 0, rakeHits: 0, rakeClods: 0, rakeTwins: 0, bigRakes: 0, bigRakeHits: 0 };   // 点検用の数

/* ---------- 時限砲 ---------- */
const ticks = {
  x: new Float32Array(TICK_MAX), y: new Float32Array(TICK_MAX), cell: new Int32Array(TICK_MAX), dmg: new Int32Array(TICK_MAX),
  at: new Float64Array(TICK_MAX), born: new Float64Array(TICK_MAX), stack: new Uint8Array(TICK_MAX), own: new Uint8Array(TICK_MAX),
  live: new Uint8Array(TICK_MAX), n: 0, head: 0,
  fx: new Float64Array(TICK_MAX).fill(-1e9), fxX: new Float32Array(TICK_MAX), fxY: new Float32Array(TICK_MAX), fxR: new Float32Array(TICK_MAX), fxHead: 0,   // はじけた絵 (描画)
};
// 船 c の時限砲 e の弾が、ブロック i ((x, y) は当たった所) に当たった (game/gun.js の shotHit から。入港中は呼ばない)
function tickStick(c, e, i, x, y, dmg, now){
  if (i < 0) return;
  const T = ticks, mx = e.stackMax;
  for (let k = 0; k < TICK_MAX; k++){
    if (!T.live[k] || T.own[k] !== c.id) continue;
    const dx = T.x[k] - x, dy = T.y[k] - y;
    if (T.cell[k] !== i && dx * dx + dy * dy > TICK_NEAR * TICK_NEAR) continue;   // (同じブロックか、すぐ近くの時限弾に重ねる)
    if (T.stack[k] < mx){ T.stack[k]++; neonArm.stacks++; }
    T.dmg[k] = Math.max(T.dmg[k], dmg);
    return;
  }
  const k = T.head;
  T.head = (k + 1) % TICK_MAX;
  if (T.live[k]) tickBoom(k, now);   // (あふれた: 古い時限弾をすぐにはじけさせる)
  T.x[k] = x; T.y[k] = y; T.cell[k] = i; T.dmg[k] = dmg; T.stack[k] = 1; T.own[k] = c.id; T.born[k] = now;
  T.at[k] = now + weaponStat(e, "fuse") * 1000; T.live[k] = 1; T.n++;
  neonArm.ticks++;
}
// 時限弾 k がはじける
function tickBoom(k, now){
  const T = ticks, c = SHIPS[T.own[k]], e = EQUIPS.gun_tick, x = T.x[k], y = T.y[k];
  T.live[k] = 0; T.n--;
  const R = weaponStat(e, "boomR"), d = awkDmg(T.dmg[k], e.boom / 100 * T.stack[k]);
  const hit = awkBlast(c, e, x, y, R, d, now, -1);
  const f = T.fxHead; T.fxHead = (f + 1) % TICK_MAX;
  T.fx[f] = now; T.fxX[f] = x; T.fxY[f] = y; T.fxR[f] = R * (1 + 0.12 * (T.stack[k] - 1));
  neonArm.booms++;
  if (!c.id){ if (hit) hitPunch(x, y, 0.1 + 0.04 * T.stack[k]); }
  sfxAt("bomb/boom", x, y, c.id ? 0.35 : 0.6 + 0.08 * T.stack[k], 1.5 - 0.08 * T.stack[k]);
  if (!state.fxLow && hit) spawnSparks(x, y, awkHitO.contactMat, now, Math.random() * 6.283);
  if (c.docked() || !c.live()) return;
  // 覚醒の追加効果
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A){   // 歯車の欠片
    const up = awkUp(x, y), dd = awkDmg(T.dmg[k], A.mul);
    for (let q = 0; q < A.n; q++) awkShotAdd(c, e, x, y, up + (q - (A.n - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.3, A.speed, A.range, A.r, dd, 1, AWK_FX.cog, true, AWK_END.blast, A.endR, dd, AWK_FX.cogpop);
    awkCount(e, 1);
  }
  if (B){   // 二度刻み
    awkLaterAdd(c, e, x, y, R * B.rk, awkDmg(d, B.mul), B.sec, AWK_FX.tock);
    awkCount(e, 2);
  }
}
// 毎フレーム: 時間の来た時限弾をはじけさせる・大時計の鐘
function ticksStep(now){
  const T = ticks;
  if (!T.n) return;
  for (let k = 0; k < TICK_MAX; k++) if (T.live[k] && now >= T.at[k]) tickBoom(k, now);
}
// 時限砲を撃った (game/gun.js の gunStep から。前にブロックがあるときだけ): 大時計の鐘
function tickBell(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.bell] || c.docked()) return;
  const T = ticks;
  let n = 0;
  for (let k = 0; k < TICK_MAX; k++){
    if (!T.live[k] || T.own[k] !== c.id) continue;
    awkBlast(c, e, T.x[k], T.y[k], weaponStat(e, "boomR") * C.rk, awkDmg(T.dmg[k], C.mul * T.stack[k]), now, AWK_FX.bell, 520);
    n++;
  }
  if (!n) return;
  q[NQ.bell] = now + C.cd * 1000;
  neonArm.bells++;
  sfxAt("bomb/boom", c.body.x, c.body.y, c.id ? 0.45 : 0.8, 0.6);
  awkCount(e, 3);
}

/* ---------- ステンドグラス砲 ---------- */
const shards = {
  x: new Float32Array(SHARD_MAX), y: new Float32Array(SHARD_MAX), vx: new Float32Array(SHARD_MAX), vy: new Float32Array(SHARD_MAX),
  left: new Float32Array(SHARD_MAX), dmg: new Int32Array(SHARD_MAX), own: new Uint8Array(SHARD_MAX), gen: new Uint8Array(SHARD_MAX),
  hue: new Uint8Array(SHARD_MAX), skip: new Int32Array(SHARD_MAX), live: new Uint8Array(SHARD_MAX), n: 0, head: 0,
};
// かけらを 1 枚足す (skip = 当てないブロック = 砕けた所)
function shardAdd(c, x, y, a, range, dmg, gen, skip){
  const S = shards, i = S.head;
  S.head = (i + 1) % SHARD_MAX;
  if (!S.live[i]) S.n++;
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * SHARD_SPEED; S.vy[i] = Math.sin(a) * SHARD_SPEED; S.left[i] = range; S.dmg[i] = dmg;
  S.own[i] = c.id; S.gen[i] = gen; S.hue[i] = (Math.random() * 4) | 0; S.skip[i] = skip; S.live[i] = 1;
  neonArm.shards++;
}
// 船 c のステンドグラス砲 e の弾が、ブロック i ((x, y) は当たった所・a は弾の向き) に当たって砕けた (game/gun.js の shotHit から。入港中は呼ばない)
function shardBurst(c, e, i, x, y, a, dmg, now){
  if (i < 0) return;
  const n = Math.round(weaponStat(e, "shard")), d = awkDmg(dmg, e.shardPct / 100);
  for (let k = 0; k < n; k++) shardAdd(c, x, y, a + (n > 1 ? (k / (n - 1) - 0.5) * 2 * SHARD_FAN : 0) + (Math.random() - 0.5) * 0.2, e.shardRange, d, 0, i);
}
// かけら s がブロックに入った: 当てて消える (二度割れなら、もう 1 度割れる)
function shardHit(s, gx, gy, now){
  const S = shards, c = SHIPS[S.own[s]], e = EQUIPS.gun_glass, x = S.x[s], y = S.y[s], n = c.live() ? 1 : 0;
  S.live[s] = 0; S.n--;
  hitOwn = S.own[s];
  const hit = cutCircle(x, y, SHARD_R, n, S.dmg[s], now, awkHitO, x, y, e) && n > 0;
  hitOwn = 0;
  if (!hit) return;
  c.work(); neonArm.shardHits++;
  if (!state.fxLow && Math.random() < 0.15) spawnSparks(x, y, awkHitO.contactMat, now, Math.atan2(-S.vy[s], -S.vx[s]));
  const A = S.gen[s] === 0 && !c.docked() ? awkOf(e, 1) : null;
  if (A){   // 二度割れ
    const a = Math.atan2(S.vy[s], S.vx[s]);
    for (let k = 0; k < A.n; k++) shardAdd(c, x, y, a + (A.n > 1 ? (k / (A.n - 1) - 0.5) * 2 * SHARD_FAN : 0), e.shardRange * A.rk, S.dmg[s], 1, gy * D + gx);
    awkCount(e, 1);
  }
}
function shardsStep(dt, now){
  const S = shards;
  if (!S.n) return;
  for (let s = 0; s < SHARD_MAX; s++){
    if (!S.live[s]) continue;
    const dist = SHARD_SPEED * dt, steps = Math.max(1, Math.ceil(dist / SHOT_STEP)), sx = S.vx[s] * dt / steps, sy = S.vy[s] * dt / steps, sl = dist / steps;
    for (let k = 0; k < steps; k++){
      S.x[s] += sx; S.y[s] += sy; S.left[s] -= sl;
      const gx = w2g(S.x[s]), gy = w2g(S.y[s]);
      if (blockAlive(gx, gy) && gy * D + gx !== S.skip[s]){ shardHit(s, gx, gy, now); break; }
      if (S.left[s] <= 0){ S.live[s] = 0; S.n--; break; }
    }
  }
}
// ステンドグラス砲を撃った (game/gun.js の gunStep から): バラ窓・大聖堂の光
function glassFire(c, e, now){
  if (c.docked()) return;
  const B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk, a = c.body.angle, dmg = weaponDmg(e);
  if (B && now >= q[NQ.rose]){
    q[NQ.rose] = now + B.cd * 1000;
    const o = awkAt(c, B.ahead, 0);
    awkZoneAdd(c, e, o.x, o.y, B.r, B.sec, B.hz, awkDmg(dmg, B.mul), AWK_FX.rose, 0, 0, 0);
    awkCount(e, 2);
  }
  if (C && now >= q[NQ.nave]){
    q[NQ.nave] = now + C.cd * 1000;
    const o = awkAt(c, 14, 0);
    for (let k = 0; k < C.n; k++) awkShotAdd(c, e, o.x, o.y, a + (k / (C.n - 1) - 0.5) * 0.9, C.speed, C.range, C.r, awkDmg(dmg, C.mul), C.pierce, AWK_FX.nave, false, AWK_END.none, 0, 0, AWK_FX.rosehit);
    sfxAt("gun/prism", o.x, o.y, c.id ? 0.45 : 0.85, 0.7);
    awkCount(e, 3);
  }
}

/* ---------- 霧笛砲 ---------- */
const waves = {
  x: new Float32Array(WAVE_MAX), y: new Float32Array(WAVE_MAX), a: new Float32Array(WAVE_MAX), half: new Float32Array(WAVE_MAX),
  r: new Float32Array(WAVE_MAX), next: new Float32Array(WAVE_MAX), range: new Float32Array(WAVE_MAX), speed: new Float32Array(WAVE_MAX),
  dmg: new Int32Array(WAVE_MAX), fall: new Float32Array(WAVE_MAX), own: new Uint8Array(WAVE_MAX), gen: new Uint8Array(WAVE_MAX),
  born: new Float64Array(WAVE_MAX), live: new Uint8Array(WAVE_MAX), n: 0, head: 0,
};
// 波を 1 つ足す ((x, y) から向き a・扇の半分の開き half・range まで。gen = 0 ふつう / 1 反響 / 2 大霧笛)
function waveAdd(c, x, y, a, half, range, speed, dmg, fall, gen, now){
  const W = waves, i = W.head;
  W.head = (i + 1) % WAVE_MAX;
  if (!W.live[i]) W.n++;
  W.x[i] = x; W.y[i] = y; W.a[i] = a; W.half[i] = half; W.r[i] = 0; W.next[i] = WAVE_STEP * 0.6; W.range[i] = range; W.speed[i] = speed;
  W.dmg[i] = dmg; W.fall[i] = fall; W.own[i] = c.id; W.gen[i] = gen; W.born[i] = now; W.live[i] = 1;
  neonArm.waves++;
}
// 撃つ (game/gun.js の gunFire から。弾は飛ばさない)
function hornFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]);
  waveAdd(c, o.x, o.y, c.body.angle, weaponStat(e, "arcDeg") * Math.PI / 360, e.shot.range, e.shot.speed, weaponDmg(e), e.falloff / 100, 0, now);
}
// 波 i が半径 R の輪に来た: 輪の上の点で、触れたブロックに 1 回ずつ当てる (壁を抜ける)
function waveRing(i, R, now){
  const W = waves, c = SHIPS[W.own[i]], e = EQUIPS.gun_horn, live = c.live() ? 1 : 0;
  if (!live) return;
  const span = W.half[i] * 2, n = Math.max(1, Math.ceil(span * R / WAVE_PT)), d = Math.max(1, Math.round(W.dmg[i] * (1 - (1 - W.fall[i]) * R / W.range[i])));
  const B = W.gen[i] !== 2 && !c.docked() ? awkOf(e, 2) : null;
  let hits = 0, bn = B ? Math.round(B.n) : 0;
  hitOwn = W.own[i];
  for (let k = 0; k < n; k++){
    const a = W.a[i] - W.half[i] + (n > 1 ? span * (k + 0.5) / n : W.half[i]), x = W.x[i] + Math.cos(a) * R, y = W.y[i] + Math.sin(a) * R;
    if (!blockAlive(w2g(x), w2g(y))) continue;
    if (cutCircle(x, y, WAVE_HIT_R, 1, d, now, awkHitO, x, y, e)){
      hits++;
      if (bn > 0 && Math.random() < 0.5){ bn--; awkLaterAdd(c, e, x, y, B.r, awkDmg(d, B.mul), B.sec, AWK_FX.hum); }   // 共鳴
    }
  }
  hitOwn = 0;
  if (!hits) return;
  c.work(); neonArm.waveHits += hits;
  if (B && bn < Math.round(B.n)) awkCount(e, 2);
}
function wavesStep(dt, now){
  const W = waves;
  if (!W.n) return;
  for (let i = 0; i < WAVE_MAX; i++){
    if (!W.live[i]) continue;
    W.r[i] += W.speed[i] * dt;
    while (W.next[i] <= W.r[i] && W.next[i] <= W.range[i]){ waveRing(i, W.next[i], now); W.next[i] += WAVE_STEP; }
    if (W.r[i] < W.range[i]) continue;
    W.live[i] = 0; W.n--;
    const c = SHIPS[W.own[i]], e = EQUIPS.gun_horn, A = W.gen[i] === 0 && c.live() && !c.docked() ? awkOf(e, 1) : null;
    if (A){   // 反響: 行き着いた所から、逆向きの波
      const ex = W.x[i] + Math.cos(W.a[i]) * W.range[i], ey = W.y[i] + Math.sin(W.a[i]) * W.range[i];
      waveAdd(c, ex, ey, W.a[i] + Math.PI, W.half[i], W.range[i] * A.rk, W.speed[i], awkDmg(W.dmg[i], A.mul), W.fall[i], 1, now);
      neonArm.echoes++; awkCount(e, 1);
    }
  }
}
// 霧笛砲を撃った (game/gun.js の gunStep から): 大霧笛
function hornBlast(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.horn] || c.docked()) return;
  q[NQ.horn] = now + C.cd * 1000;
  waveAdd(c, c.body.x, c.body.y, c.body.angle, Math.PI, C.range, e.shot.speed * 1.3, awkDmg(weaponDmg(e), C.mul), e.falloff / 100, 2, now);
  sfxAt("cannon/fire", c.body.x, c.body.y, c.id ? 0.35 : 0.6, 0.5);
  awkCount(e, 3);
}

/* ---------- ガス爆弾 ---------- */
const gas = {
  cell: new Int32Array(GAS_MAX), at: new Float64Array(GAS_MAX), born: new Float64Array(GAS_MAX), dmg: new Int32Array(GAS_MAX),
  own: new Uint8Array(GAS_MAX), far: new Uint8Array(GAS_MAX), live: new Uint8Array(GAS_MAX), n: 0, head: 0,
  fx: new Float64Array(GAS_MAX).fill(-1e9), fxCell: new Int32Array(GAS_MAX), lastFx: -1e9,   // 燃えた絵 (描画。同じ番号)・いちばん新しく燃えた時刻
};
let gasSeen = null, gasGen = 0;                 // 広げるときに通ったマスの印 (初めて使うときに作る)
const gasQ = new Int32Array(GAS_MAX), gasDist = new Uint8Array(GAS_MAX);   // 広げる順の並び (幅優先)
// マス i がガスの通れるマスか: 空いていて (流れるものも無い)、となり 8 マスのどれかがブロック
function gasRoom(i){
  if (i < 0 || i >= NCELL || !isAir(i)) return false;
  const gx = i % D, gy = (i / D) | 0;
  if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) return false;
  return cellAlive(i - 1) || cellAlive(i + 1) || cellAlive(i - D) || cellAlive(i + D) || cellAlive(i - D - 1) || cellAlive(i - D + 1) || cellAlive(i + D - 1) || cellAlive(i + D + 1);
}
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない): ガスが広がる
function gasRelease(c, e, x, y, dmg, now){
  if (!gasSeen) gasSeen = new Uint16Array(NCELL);
  if (++gasGen > 65000){ gasSeen.fill(0); gasGen = 1; }
  const C = awkOf(e, 3), q = c.awk, big = C && now >= q[NQ.blaze];
  if (big){ q[NQ.blaze] = now + C.cd * 1000; awkCount(e, 3); }
  const want = Math.min(GAS_MAX >> 2, Math.round(weaponStat(e, "gasCells") * (big ? C.k : 1))), d = awkDmg(dmg, e.gasPct / 100 * (big ? C.mul : 1));
  const gx = w2g(x), gy = w2g(y);
  let head = 0, tail = 0;
  for (let oy = -1; oy <= 1 && !tail; oy++) for (let ox = -1; ox <= 1 && !tail; ox++){   // はじけた所 (か、そのとなり) の空いたマスから
    const i = (gy + oy) * D + gx + ox;
    if (gasRoom(i)){ gasSeen[i] = gasGen; gasQ[tail] = i; gasDist[tail++] = 0; }
  }
  while (head < tail && tail < want){
    const i = gasQ[head], dd = gasDist[head++];
    if (dd >= GAS_SPAN) continue;
    for (let s = 0; s < 4 && tail < want; s++){
      const j = s === 0 ? i - 1 : s === 1 ? i + 1 : s === 2 ? i - D : i + D;
      if (gasSeen[j] === gasGen || !gasRoom(j)) continue;
      gasSeen[j] = gasGen; gasQ[tail] = j; gasDist[tail++] = dd + 1;
    }
  }
  if (!tail) return;
  const G = gas, sec = e.gasSec * 1000;
  for (let k = 0; k < tail; k++){
    const g = G.head; G.head = (g + 1) % GAS_MAX;
    if (G.live[g]) gasBurn(g, now);   // (あふれた: 古いガスをすぐに燃やす)
    G.cell[g] = gasQ[k]; G.born[g] = now; G.at[g] = now + sec + gasDist[k] * 30; G.dmg[g] = d; G.own[g] = c.id;
    G.far[g] = k >= tail - 1 ? 2 : 0;   // (2 = いちばん遠いマス: 誘爆)
    G.live[g] = 1; G.n++;
  }
  neonArm.gas++; neonArm.gasCells += tail;
  sfxAt("bomb/spore", x, y, c.id ? 0.4 : 0.7, 0.8);
}
// ガスのマス g が燃える
function gasBurn(g, now){
  const G = gas, c = SHIPS[G.own[g]], e = EQUIPS.bomb_gas, i = G.cell[g], x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2;
  G.live[g] = 0; G.n--;
  G.fx[g] = now; G.fxCell[g] = i; G.lastFx = now;
  neonArm.burns++;
  if (!c.live()) return;
  hitOwn = G.own[g];
  const hit = cutCircle(x, y, BS * 0.95, 1, G.dmg[g], now, awkHitO, x, y, GAS_POP);
  hitOwn = 0;
  if (hit){ c.work(); neonArm.gasHits++; }
  if (c.docked()) return;
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A && Math.random() < A.n / Math.max(4, weaponStat(e, "gasCells"))){   // 残り火 (燃えたマスの中から n か所ほど)
    awkZoneAdd(c, e, x, y, A.r, A.sec, A.hz, awkDmg(G.dmg[g], A.mul), AWK_FX.gasfire, 0, 0, 0);
    awkCount(e, 1);
  }
  if (B && G.far[g]){   // 誘爆 (いちばん遠いマスから)
    for (let k = 0; k < Math.round(B.n); k++) awkLaterAdd(c, e, x + (Math.random() - 0.5) * BS * 2 * k, y + (Math.random() - 0.5) * BS * 2 * k, B.r, awkDmg(G.dmg[g], B.mul * 100 / e.gasPct), B.sec + k * 0.15, AWK_FX.gasboom);
    awkCount(e, 2);
  }
}
function gasStep(now){
  const G = gas;
  if (!G.n) return;
  let snd = 0;
  for (let g = 0; g < GAS_MAX; g++) if (G.live[g] && now >= G.at[g]){ gasBurn(g, now); snd = g + 1; }
  if (snd){ const i = G.cell[snd - 1]; sfxAt("bomb/boom", g2w(i % D), g2w((i / D) | 0), 0.35, 1.3); }
}

/* ---------- からくり梟 ---------- */
// 持ち主 o のまわり R で、いちばん硬いむき出しのブロック (装甲 → 耐久の多い順。同じなら近い方)。ほかのボットが狙っているものは除く
function owlFind(b, o, R){
  const r = Math.ceil(R / BS), cgx = w2g(o.x), cgy = w2g(o.y), R2 = R * R;
  let best = -1, bs = -1;
  for (let gy = cgy - r; gy <= cgy + r; gy++) for (let gx = cgx - r; gx <= cgx + r; gx++){
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx;
    if (LIGHT[i] !== 1) continue;
    const dx = g2w(gx) + BS / 2 - o.x, dy = g2w(gy) + BS / 2 - o.y, d = dx * dx + dy * dy;
    if (d > R2 || botTaken(b, i)) continue;
    const sc = cellAr(i) * 1e7 + MAXHP[i] * 10 - d / R2;
    if (sc > bs){ bs = sc; best = i; }
  }
  return best;
}
// 船 c の からくり梟 b (game/bot.js の updateOneBot から)
function owlStep(b, c, e, o, live, dt, now){
  const docked = c.docked(), dp = Math.hypot(b.x - o.x, b.y - o.y), R = weaponStat(e, "eyeR");
  if (b.target >= 0 && (!cellAlive(b.target) || !live || docked)){ b.target = -1; b.tur = 0; b.seekT = 0.1; }
  if (b.target >= 0){   // 持ち主から離れすぎた: 探し直す
    const cx = g2w(b.target % D) + BS / 2 - o.x, cy = g2w((b.target / D) | 0) + BS / 2 - o.y, lim = R * 1.5;
    if (cx * cx + cy * cy > lim * lim){ b.target = -1; b.tur = 0; }
  }
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0){ b.seekT = 0.3; b.target = live && !docked ? owlFind(b, o, R) : -1; }
  let tx, ty;
  if (b.target >= 0){
    const cx = g2w(b.target % D) + BS / 2, cy = g2w((b.target / D) | 0) + BS / 2, dx = o.x - cx, dy = o.y - cy, l = Math.hypot(dx, dy) || 1;
    tx = cx + dx / l * OWL_HOVER; ty = cy + dy / l * OWL_HOVER;
    b.aimA = Math.atan2(cy - b.y, cx - b.x);
  } else {
    b.orbit = (b.orbit + dt * 1.1) % (Math.PI * 2);
    tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R; ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.7 - 14;
  }
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy), sp = e.speed * (1 + Math.min(2, dp / 300));
  if (l > 1){ const k = Math.min(1, sp * dt / l); b.vx = dx * k / dt; b.vy = dy * k / dt; b.x += dx * k; b.y += dy * k; } else { b.vx = b.vy = 0; }
  if (Math.abs(b.vx) > 4) b.face = b.vx > 0 ? 1 : -1;
  const perched = b.target >= 0 && l < 4;
  if (perched && !b.tur){ b.tur = 1; b.turT = 0; b.hitT = 0; neonArm.owlPerches++; }
  if (!perched) b.tur = 0;
  const hz = weaponStat(e, "hz"), n = hitCount(b, hz, dt);
  if (n <= 0) return;
  if (!perched){ hitSpend(b, hz, 0, false); return; }
  b.turT += dt;
  const i = b.target, cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, dmg = weaponDmg(e), A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  for (let v = 0; v < n; v++){
    cutCircle(cx, cy, 4, 1, dmg, now, awkHitO, b.x, b.y, OWL_POP);
    neonArm.owlPecks++;
    if (A){   // 貫くくちばし: つついた奥へ
      const ux = cx - b.x, uy = cy - b.y, ul = Math.hypot(ux, uy) || 1, dd = awkDmg(dmg, A.mul), dn = Math.round(A.depth);
      let got = 0;
      for (let k = 1; k <= dn; k++){
        const x = cx + ux / ul * BS * k, y = cy + uy / ul * BS * k;
        if (!blockAlive(w2g(x), w2g(y))) continue;
        cutCircle(x, y, 4, 1, dd, now, awkHitO, cx, cy, OWL_POP); got++;
      }
      if (got){ neonArm.owlDeep += got; awkCount(e, 1); }
    }
    if (!cellAlive(i)) break;
  }
  if (B && now >= b.aw[1]){   // 羽ばたき
    b.aw[1] = now + B.cd * 1000;
    awkBlast(c, e, b.x, b.y, B.r, awkDmg(dmg, B.mul), now, AWK_FX.flap, 360);
    neonArm.flaps++; awkCount(e, 2);
  }
  if (C && now >= b.aw[2]){   // 真夜中の鐘: 鋼の羽根を扇に
    b.aw[2] = now + C.cd * 1000;
    const dd = awkDmg(dmg, C.mul);
    for (let k = 0; k < C.n; k++) awkShotAdd(c, e, b.x, b.y, b.aimA + (k / Math.max(1, C.n - 1) - 0.5) * 1.4, C.speed, C.range, C.r, dd, C.pierce, AWK_FX.feather, false, AWK_END.none, 0, 0, AWK_FX.flap);
    neonArm.feathers += C.n; awkCount(e, 3);
    sfxAt("blade/swing", b.x, b.y, c.id ? 0.3 : 0.55, 0.7);
  }
  hitSpend(b, hz, n, true);
  b.zapAt = now;
  sfxAt("hammer/hit", b.x, b.y, c.id ? 0.12 : 0.22, 1.6);
}

/* ---------- 錆の瓶 ---------- */
const rust = {
  cell: new Int32Array(RUST_MAX), dmg: new Int32Array(RUST_MAX), base: new Int32Array(RUST_MAX), next: new Float64Array(RUST_MAX), born: new Float64Array(RUST_MAX),
  left: new Uint8Array(RUST_MAX), gen: new Uint8Array(RUST_MAX), own: new Uint8Array(RUST_MAX), live: new Uint8Array(RUST_MAX), n: 0, head: 0,
};
let rustOn = null;   // セルごと: 1 = 錆びている (同じブロックを重ねて錆びさせない。初めて使うときに作る)
// セル i を錆びさせる (dmg = 1 回の威力・base = ボムの威力)
function rustAdd(own, i, dmg, base, ticks, gen, now){
  if (rustOn[i] || !cellAlive(i)) return false;
  const R = rust, k = R.head;
  R.head = (k + 1) % RUST_MAX;
  if (R.live[k]){ rustOn[R.cell[k]] = 0; R.n--; }   // (あふれた: いちばん古い錆を消す)
  R.cell[k] = i; R.dmg[k] = dmg; R.base[k] = base; R.next[k] = now + RUST_GAP * 1000 * (0.6 + 0.4 * Math.random()); R.born[k] = now;
  R.left[k] = ticks; R.gen[k] = gen; R.own[k] = own; R.live[k] = 1; R.n++;
  rustOn[i] = 1; neonArm.rusts++;
  return true;
}
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない): 半径 rad と、そのひとまわり外 (爆発で残ったふち) のブロックを錆びさせる
function rustRelease(c, e, x, y, dmg, rad, now){
  if (!rustOn) rustOn = new Uint8Array(NCELL);
  const r = Math.ceil(rad / BS) + 1, cgx = w2g(x), cgy = w2g(y), R2 = (rad + BS) * (rad + BS), d = awkDmg(dmg, e.rustPct / 100), ticks = Math.round(weaponStat(e, "rustTicks"));
  for (let gy = cgy - r; gy <= cgy + r; gy++) for (let gx = cgx - r; gx <= cgx + r; gx++){
    if (!blockAlive(gx, gy)) continue;
    const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y;
    if (dx * dx + dy * dy <= R2) rustAdd(c.id, gy * D + gx, d, dmg, ticks, 0, now);
  }
  const B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  if (B){   // 酸の雨: 星の奥へしずく
    const down = awkUp(x, y) + Math.PI, dd = awkDmg(dmg, B.mul);
    for (let k = 0; k < B.n; k++) awkShotAdd(c, e, x, y, down + (Math.random() - 0.5) * 1.6, B.speed, B.range, B.r, dd, 1, AWK_FX.acid, false, AWK_END.blast, B.endR, dd, AWK_FX.acidhit);
    awkCount(e, 2);
  }
  if (C && now >= q[NQ.blaze]){   // 朽ちる日: 錆びているブロック全部に
    const R = rust;
    let n = 0;
    hitOwn = c.id;
    for (let k = 0; k < RUST_MAX; k++){
      if (!R.live[k] || R.own[k] !== c.id) continue;
      const i = R.cell[k], cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
      cutCircle(cx, cy, BS * 0.3, 1, awkDmg(R.base[k], C.mul), now, awkHitO, cx, cy, RUST_POP);
      if (n < 24) awkFxAdd(AWK_FX.decay, cx, cy, BS * 0.6, now, 420, e);
      n++;
    }
    hitOwn = 0;
    if (n){ q[NQ.blaze] = now + C.cd * 1000; neonArm.decays++; awkCount(e, 3); }
  }
}
// 錆 k が終わった (かじり終えた・ブロックが壊れた): となりの 2 つへうつる
function rustEnd(k, now){
  const R = rust, i = R.cell[k];
  R.live[k] = 0; R.n--; rustOn[i] = 0;
  if (R.gen[k] >= RUST_GEN || !SHIPS[R.own[k]].live()) return;
  const s0 = (Math.random() * 4) | 0;
  let got = 0;
  for (let q = 0; q < 4 && got < 2; q++){
    const s = (s0 + q) & 3, j = s === 0 ? i - 1 : s === 1 ? i + 1 : s === 2 ? i - D : i + D;
    if (j < 0 || j >= NCELL) continue;
    if (rustAdd(R.own[k], j, R.dmg[k], R.base[k], Math.max(2, Math.round(weaponStat(EQUIPS.bomb_rust, "rustTicks")) - 1 - R.gen[k]), R.gen[k] + 1, now)){ got++; neonArm.rustSpread++; }
  }
}
function rustStep(now){
  const R = rust;
  if (!R.n) return;
  for (let k = 0; k < RUST_MAX; k++){
    if (!R.live[k]) continue;
    const i = R.cell[k];
    if (!cellAlive(i)){ rustEnd(k, now); continue; }
    if (now < R.next[k]) continue;
    R.next[k] = now + RUST_GAP * 1000; R.left[k]--;
    const c = SHIPS[R.own[k]], e = EQUIPS.bomb_rust;
    if (c.live()){
      const cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
      hitOwn = R.own[k];
      if (cutCircle(cx, cy, BS * 0.3, 1, R.dmg[k], now, awkHitO, cx, cy, RUST_POP)){ c.work(); neonArm.rustBites++; }
      hitOwn = 0;
      if (!cellAlive(i)){
        const A = c.docked() ? null : awkOf(e, 1);
        if (A){ awkBlast(c, e, cx, cy, A.r, awkDmg(R.base[k], A.mul), now, AWK_FX.rustfall, 380); neonArm.rustFalls++; awkCount(e, 1); }   // 錆び落ち
      }
    }
    if (!cellAlive(i) || R.left[k] === 0) rustEnd(k, now);
  }
}

/* ---------- 鎖の鉤 ---------- */
// 鉤は船ごと・翼ごとに 1 本 (番号 = 船の番号 × 2 + 翼)。st: 0 = しまってある / 1 = 飛んでいる / 2 = 刺さっている / 3 = 巻き戻っている
const hooks = {
  st: new Uint8Array(HOOK_N), x: new Float32Array(HOOK_N), y: new Float32Array(HOOK_N), a: new Float32Array(HOOK_N), d: new Float32Array(HOOK_N),
  cell: new Int32Array(HOOK_N), hops: new Uint8Array(HOOK_N), t: new Float64Array(HOOK_N), born: new Float64Array(HOOK_N), yankAt: new Float64Array(HOOK_N), n: 0,
};
const hookOut = { x: 0, y: 0 };
// 鉤 h の付け根 (翼の口。船の番号と翼から)
function hookRoot(h){
  const c = SHIPS[h >> 1], e = EQUIPS.hook_chain, o = gunMuzzle(c, e.muzzles[h & 1]);
  hookOut.x = o.x; hookOut.y = o.y;
  return hookOut;
}
// 撃つ (game/gun.js の gunFire から): しまってある鉤を両翼から撃ち出す
function hookFire(c, e, now){
  const H = hooks;
  for (let s = 0; s < 2; s++){
    const h = c.id * 2 + s;
    if (h >= HOOK_N || H.st[h]) continue;
    const o = gunMuzzle(c, e.muzzles[s]);
    H.st[h] = 1; H.x[h] = o.x; H.y[h] = o.y; H.a[h] = c.body.angle; H.d[h] = 0; H.hops[h] = 0; H.cell[h] = -1; H.born[h] = now;
    H.n++; neonArm.hooks++;
  }
}
// 刺さった鉤 h のとなりで、ひっかけられるむき出しのブロック (近い順)
function hookNext(h){
  const H = hooks, cgx = w2g(H.x[h]), cgy = w2g(H.y[h]);
  let best = -1, bd = 1e9;
  for (let gy = cgy - 1; gy <= cgy + 1; gy++) for (let gx = cgx - 1; gx <= cgx + 1; gx++){
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx;
    if (LIGHT[i] !== 1) continue;
    const dx = g2w(gx) + BS / 2 - H.x[h], dy = g2w(gy) + BS / 2 - H.y[h], dd = dx * dx + dy * dy;
    if (dd < bd){ bd = dd; best = i; }
  }
  return best;
}
// ひっぱる: 刺さったブロックに 1 回。覚醒の 引き裂き・鎖打ち・大振り
function hookYank(h, c, e, now){
  const H = hooks, i = H.cell[h], cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, dmg = weaponDmg(e);
  H.yankAt[h] = now;
  hitOwn = c.id;
  const hit = cutCircle(cx, cy, BS * 0.3, 1, dmg, now, awkHitO, H.x[h], H.y[h], e);
  if (hit){ c.work(); neonArm.hookYanks++; }
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  if (A && !cellAlive(i)){ awkBlast(c, e, cx, cy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.rip, 360); neonArm.hookRips++; awkCount(e, 1); }   // 引き裂き
  if (B){   // 鎖打ち: 張った鎖の上
    const o = hookRoot(h), n = Math.round(B.n), dd = awkDmg(dmg, B.mul);
    let got = 0;
    for (let k = 1; k <= n; k++){
      const f = k / (n + 1), x = o.x + (H.x[h] - o.x) * f, y = o.y + (H.y[h] - o.y) * f;
      if (blockAlive(w2g(x), w2g(y)) && cutCircle(x, y, 5, 1, dd, now, awkHitO, x, y, e)) got++;
    }
    if (got){ neonArm.chainHits += got; awkCount(e, 2); }
  }
  hitOwn = 0;
  if (C && now >= c.awk[NQ.swing]){   // 振り回し
    c.awk[NQ.swing] = now + C.cd * 1000;
    awkBlast(c, e, H.x[h], H.y[h], C.r, awkDmg(dmg, C.mul), now, AWK_FX.hookswing, 480);
    neonArm.swings++; awkCount(e, 3);
    sfxAt("hammer/hit", H.x[h], H.y[h], c.id ? 0.3 : 0.6, 0.6);
  }
  if (!c.id && hit) sfxAt("blade/slice", cx, cy, 0.35, 0.8);
}
function hooksStep(dt, now){
  const H = hooks;
  if (!H.n) return;
  for (let h = 0; h < HOOK_N; h++){
    if (!H.st[h]) continue;
    const c = SHIPS[h >> 1], e = EQUIPS.hook_chain, on = c && equipOf(c.eq(), "wing") === e;
    if (!on){ H.st[h] = 0; H.n--; continue; }
    if (H.st[h] !== 3 && (!c.live() || c.docked())) H.st[h] = 3;
    if (H.st[h] === 1){   // 飛ぶ (6 px ずつ。当たる物に入ったら刺さる)
      const step = e.shot.speed * dt, ca = Math.cos(H.a[h]), sa = Math.sin(H.a[h]);
      for (let m = 0; m < step && H.st[h] === 1; m += 6){
        const k = Math.min(6, step - m);
        H.x[h] += ca * k; H.y[h] += sa * k; H.d[h] += k;
        const gx = w2g(H.x[h]), gy = w2g(H.y[h]);
        if (blockAlive(gx, gy)){ H.st[h] = 2; H.cell[h] = gy * D + gx; H.t[h] = now; neonArm.hookLatches++; }
        else if (crystalTouch(H.x[h], H.y[h], 0) || H.d[h] >= e.shot.range) H.st[h] = 3;
      }
    } else if (H.st[h] === 2){   // 刺さっている
      if (!cellAlive(H.cell[h])){
        const j = H.hops[h] < Math.round(weaponStat(e, "hop")) ? hookNext(h) : -1;
        if (j < 0){ H.st[h] = 3; continue; }
        H.cell[h] = j; H.hops[h]++; neonArm.hookHops++;
        H.x[h] += (g2w(j % D) + BS / 2 - H.x[h]) * 0.5; H.y[h] += (g2w((j / D) | 0) + BS / 2 - H.y[h]) * 0.5;
      }
      const o = hookRoot(h), dx = H.x[h] - o.x, dy = H.y[h] - o.y, lim = e.shot.range * 1.4;
      if (dx * dx + dy * dy > lim * lim){ H.st[h] = 3; continue; }
      if (now >= H.t[h]){ H.t[h] = now + 1000 / weaponStat(e, "hz"); hookYank(h, c, e, now); }
    } else {   // 巻き戻る
      const o = hookRoot(h), dx = o.x - H.x[h], dy = o.y - H.y[h], l = Math.hypot(dx, dy), k = Math.min(1, e.shot.speed * 1.6 * dt / Math.max(1, l));
      H.x[h] += dx * k; H.y[h] += dy * k;
      if (l < 8){ H.st[h] = 0; H.n--; }
    }
  }
}

/* ---------- 歯車ボット ---------- */
// 船 c の 歯車ボット b (game/bot.js の updateOneBot から)
function gearStep(b, c, e, o, live, dt, now){
  const docked = c.docked(), dmg = weaponDmg(e), R = weaponStat(e, "gearR");
  if (b.target >= 0){
    const i = b.target, cx = g2w(i % D) + BS / 2 - o.x, cy = g2w((i / D) | 0) + BS / 2 - o.y, lim = e.range * 1.25;
    if (!cellAlive(i) || cx * cx + cy * cy > lim * lim || !live || docked){ b.target = -1; b.tur = 0; }
  }
  b.seekT -= dt;
  if (b.target < 0 && b.seekT <= 0 && live && !docked){ b.seekT = 0.2; b.target = botFindTarget(b, o, e.range, dmg); b.aw[0] = 0; }
  let tx, ty, cx = 0, cy = 0;
  if (b.target >= 0){
    cx = g2w(b.target % D) + BS / 2; cy = g2w((b.target / D) | 0) + BS / 2;
    const dx = o.x - cx, dy = o.y - cy, l = Math.hypot(dx, dy) || 1;
    tx = cx + dx / l * BS * 0.55; ty = cy + dy / l * BS * 0.55;
    b.aimA = Math.atan2(cy - ty, cx - tx);
  } else {
    b.orbit = (b.orbit + dt * 1.2) % (Math.PI * 2);
    tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R; ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 6;
  }
  const dp = Math.hypot(b.x - o.x, b.y - o.y), dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy), sp = e.speed * (1 + Math.min(2, dp / 300));
  if (l > 1){ const k = Math.min(1, sp * dt / l); b.vx = dx * k / dt; b.vy = dy * k / dt; b.x += dx * k; b.y += dy * k; } else { b.vx = b.vy = 0; }
  if (Math.abs(b.vx) > 4) b.face = b.vx > 0 ? 1 : -1;
  b.turT += dt * (b.tur ? 14 : 4);   // 歯車の回り (描画用)
  const touch = b.target >= 0 && l < 5;
  b.tur = touch ? 1 : 0;
  const hz = weaponStat(e, "hz"), n = hitCount(b, hz, dt);
  if (n <= 0) return;
  if (!touch){ hitSpend(b, hz, 0, false); return; }
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), px = b.x + Math.cos(b.aimA) * R * 0.5, py = b.y + Math.sin(b.aimA) * R * 0.5;
  hitOwn = c.id;
  for (let v = 0; v < n; v++){
    let d = dmg;
    if (B){ b.aw[0] = Math.min(B.max - 1, b.aw[0] + B.k); d = Math.round(dmg * (1 + b.aw[0])); neonArm.gearBites++; if (v === 0) awkCount(e, 2); }   // 食い込み
    if (cutCircle(px, py, R, 1, d, now, awkHitO, b.x, b.y, GEAR_POP)) neonArm.gearGrinds++;
    if (A){   // 火花散らし
      const dd = awkDmg(dmg, A.mul);
      for (let k = 0; k < Math.round(A.n); k++) awkShotAdd(c, e, px, py, b.aimA + (Math.random() - 0.5) * 2.4, A.speed, A.range, A.r, dd, 1, AWK_FX.cogspark, false, AWK_END.none, 0, 0, AWK_FX.cogspark);
      neonArm.gearSparks += Math.round(A.n); awkCount(e, 1);
    }
    if (!cellAlive(b.target)) break;
  }
  hitOwn = 0;
  if (C && now >= b.aw[2]){   // 大歯車
    b.aw[2] = now + C.cd * 1000;
    awkShotAdd(c, e, b.x, b.y, b.aimA, C.speed, C.range, C.r, awkDmg(dmg, C.mul), C.pierce, AWK_FX.biggear, false, AWK_END.none, 0, 0, AWK_FX.hookswing);
    neonArm.bigGears++; awkCount(e, 3);
  }
  hitSpend(b, hz, n, true);
  b.zapAt = now;
  if (!c.id) sfxAt("blade/slice", px, py, 0.18, 1.4);
}

/* ---------- 白亜の臼砲 ---------- */
const shells = {
  x: new Float32Array(SHELL_MAX), y: new Float32Array(SHELL_MAX), vx: new Float32Array(SHELL_MAX), vy: new Float32Array(SHELL_MAX), d: new Float32Array(SHELL_MAX),
  dmg: new Int32Array(SHELL_MAX), dig: new Uint8Array(SHELL_MAX), own: new Uint8Array(SHELL_MAX), in: new Int32Array(SHELL_MAX), live: new Uint8Array(SHELL_MAX), n: 0, head: 0,
  fxX: new Float32Array(SHELL_FX), fxY: new Float32Array(SHELL_FX), fxR: new Float32Array(SHELL_FX), fxAt: new Float64Array(SHELL_FX), fxHead: 0,
};
function shellAdd(c, e, x, y, a, dmg){
  const S = shells, i = S.head;
  S.head = (i + 1) % SHELL_MAX;
  if (!S.live[i]) S.n++;
  const sp = e.shot.speed * (0.94 + 0.12 * Math.random());
  S.x[i] = x; S.y[i] = y; S.vx[i] = Math.cos(a) * sp; S.vy[i] = Math.sin(a) * sp; S.d[i] = 0;
  S.dmg[i] = dmg; S.dig[i] = Math.round(weaponStat(e, "dig")); S.own[i] = c.id; S.in[i] = -1; S.live[i] = 1;
  neonArm.shells++;
}
// 撃つ (game/gun.js の gunFire から)
function mortarFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]);
  shellAdd(c, e, o.x, o.y, c.body.angle + (Math.random() - 0.5) * e.shot.spread * 2, weaponDmg(e));
}
// 一斉砲撃 (撃ったときに: neonGunFire から)
function mortarVolley(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.volley] || c.docked()) return;
  q[NQ.volley] = now + C.cd * 1000;
  const o = gunMuzzle(c, e.muzzles[0]), n = Math.round(C.n), d = awkDmg(weaponDmg(e), C.mul);
  for (let k = 0; k < n; k++) shellAdd(c, e, o.x, o.y, c.body.angle + (k - (n - 1) / 2) * 0.16, d);
  neonArm.volleys++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.35 : 0.7, 0.7);
}
// 砲弾 i がはじける
function shellBoom(i, now){
  const S = shells, c = SHIPS[S.own[i]], e = EQUIPS.gun_mortar, x = S.x[i], y = S.y[i], R = weaponStat(e, "boomR");
  S.live[i] = 0; S.n--;
  const k = S.fxHead; S.fxHead = (k + 1) % SHELL_FX;
  S.fxX[k] = x; S.fxY[k] = y; S.fxR[k] = R; S.fxAt[k] = now;
  neonArm.shellBooms++;
  if (!c.live()) return;
  hitOwn = S.own[i];
  if (cutCircle(x, y, R, 1, S.dmg[i], now, awkHitO, x, y, e)) c.work();
  hitOwn = 0;
  if (!c.id) sfxAt("bomb/boom", x, y, 0.55, 1.1);
  if (c.docked()) return;
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A){   // 散弾
    const n = Math.round(A.n), d = awkDmg(S.dmg[i], A.mul), a0 = Math.random() * 6.283;
    for (let j = 0; j < n; j++) awkShotAdd(c, e, x, y, a0 + j / n * 6.283, A.speed, A.range, A.r, d, 1, AWK_FX.shrap, false, AWK_END.none, 0, 0, AWK_FX.shrap);
    neonArm.shraps += n; awkCount(e, 1);
  }
  if (B){ awkLaterAdd(c, e, x, y, R * B.rk, awkDmg(S.dmg[i], B.mul), B.sec, AWK_FX.reboom); neonArm.reBooms++; awkCount(e, 2); }   // 時間差
}
function shellsStep(dt, now){
  const S = shells;
  if (!S.n) return;
  for (let i = 0; i < SHELL_MAX; i++){
    if (!S.live[i]) continue;
    const c = SHIPS[S.own[i]];
    if (!c.live()){ S.live[i] = 0; S.n--; continue; }
    const l = Math.hypot(S.x[i], S.y[i]) || 1;
    S.vx[i] -= S.x[i] / l * DROP_GRAV * 1.6 * dt; S.vy[i] -= S.y[i] / l * DROP_GRAV * 1.6 * dt;
    const sp = Math.hypot(S.vx[i], S.vy[i]), step = sp * dt, ux = S.vx[i] / (sp || 1), uy = S.vy[i] / (sp || 1);
    for (let m = 0; m < step && S.live[i]; m += 6){
      const k = Math.min(6, step - m);
      S.x[i] += ux * k; S.y[i] += uy * k; S.d[i] += k;
      const gx = w2g(S.x[i]), gy = w2g(S.y[i]), j = gy * D + gx;
      if (blockAlive(gx, gy)){
        if (S.in[i] === j) continue;   // (同じブロックの中)
        S.in[i] = j;
        if (!S.dig[i]){ shellBoom(i, now); break; }
        S.dig[i]--; neonArm.shellDigs++;
        hitOwn = S.own[i];
        cutCircle(S.x[i], S.y[i], 4, 1, S.dmg[i], now, awkHitO, S.x[i], S.y[i], EQUIPS.gun_mortar);   // 掘り込む (ブロックに 1 回)
        hitOwn = 0;
        S.vx[i] *= 0.8; S.vy[i] *= 0.8;
      } else if (crystalTouch(S.x[i], S.y[i], 0)){ shellBoom(i, now); break; }
      else if (S.d[i] > EQUIPS.gun_mortar.shot.range * 2.5){ S.live[i] = 0; S.n--; }
    }
  }
}

/* ---------- 煤こうもり ---------- */
// こうもりはボットごとに BAT_PER 匹ぶんの席 (番号 = (船の番号 × 3 + ボットの番号) × BAT_PER + j)
const bats = {
  x: new Float32Array(BAT_N), y: new Float32Array(BAT_N), cell: new Int32Array(BAT_N), next: new Float64Array(BAT_N), at: new Float64Array(BAT_N),
  bite: new Float64Array(BAT_N), seek: new Float32Array(BAT_N), ph: new Float32Array(BAT_N), out: new Uint8Array(BAT_N),
};
// 持ち主 o のまわり range で、ほかのこうもりが狙っていないむき出しのブロックを、まばらに探す
function batFind(base, nb, o, range){
  for (let t = 0; t < 14; t++){
    const a = Math.random() * 6.283, r = range * Math.sqrt(Math.random()), gx = w2g(o.x + Math.cos(a) * r), gy = w2g(o.y + Math.sin(a) * r);
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx;
    if (LIGHT[i] !== 1) continue;
    let taken = false;
    for (let j = 0; j < nb && !taken; j++) if (bats.cell[base + j] === i) taken = true;
    if (!taken) return i;
  }
  return -1;
}
// 船 c の 煤こうもり b (game/bot.js の updateOneBot から): 籠は持ち主のそばを回り、こうもりが散ってかじる
function batStep(b, c, e, o, live, dt, now){
  const docked = c.docked(), B = awkOf(e, 2), nb = Math.min(BAT_PER, Math.round(weaponStat(e, "bats")) + (B ? Math.round(B.n) : 0)), base = ((c.id * 3 + b.k) % (BAT_N / BAT_PER)) * BAT_PER;
  b.orbit = (b.orbit + dt * 1.2) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 10, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  b.face = Math.cos(b.orbit) > 0 ? -1 : 1;
  const Z = bats, hz = weaponStat(e, "hz"), dmg = weaponDmg(e), A = awkOf(e, 1), go = live && !docked;
  if (B && b.aw[3] !== nb){ b.aw[3] = nb; awkCount(e, 2); neonArm.batCalls++; }   // 群れ呼び (増えた)
  let any = 0;
  for (let j = 0; j < BAT_PER; j++){
    const k = base + j;
    if (j >= nb){ Z.out[k] = 0; Z.cell[k] = -1; continue; }
    if (!Z.out[k] || now - Z.at[k] > 500){ Z.out[k] = 1; Z.x[k] = b.x; Z.y[k] = b.y; Z.cell[k] = -1; Z.seek[k] = j * 0.05; Z.ph[k] = Math.random() * 6.283; Z.bite[k] = -1e9; neonArm.bats++; }
    Z.at[k] = now;
    if (Z.cell[k] >= 0 && (!cellAlive(Z.cell[k]) || !go)) Z.cell[k] = -1;
    if (Z.cell[k] >= 0){
      const cx = g2w(Z.cell[k] % D) + BS / 2 - o.x, cy = g2w((Z.cell[k] / D) | 0) + BS / 2 - o.y, lim = e.range * 1.3;
      if (cx * cx + cy * cy > lim * lim) Z.cell[k] = -1;
    }
    Z.seek[k] -= dt;
    if (Z.cell[k] < 0 && go && Z.seek[k] <= 0){ Z.seek[k] = 0.25; Z.cell[k] = batFind(base, nb, o, e.range); }
    let gx, gy;
    if (Z.cell[k] >= 0){
      const cx = g2w(Z.cell[k] % D) + BS / 2, cy = g2w((Z.cell[k] / D) | 0) + BS / 2, ox = o.x - cx, oy = o.y - cy, ol = Math.hypot(ox, oy) || 1;
      gx = cx + ox / ol * BS * 0.6 + Math.cos(now / 120 + Z.ph[k]) * 2; gy = cy + oy / ol * BS * 0.6 + Math.sin(now / 90 + Z.ph[k]) * 2;
    } else { gx = b.x + Math.cos(now / 300 + Z.ph[k]) * 10; gy = b.y + Math.sin(now / 260 + Z.ph[k]) * 6; }
    const mx = gx - Z.x[k], my = gy - Z.y[k], ml = Math.hypot(mx, my), mk = ml > 0.5 ? Math.min(1, e.speed * (B ? B.sp : 1) * dt / ml) : 0;
    Z.x[k] += mx * mk; Z.y[k] += my * mk;
    if (Z.cell[k] >= 0 && ml < 4 && now >= Z.next[k]){
      Z.next[k] = now + 1000 / hz * (0.85 + 0.3 * Math.random());
      const i = Z.cell[k], cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2;
      hitOwn = c.id;
      if (cutCircle(cx, cy, BS * 0.3, 1, dmg, now, awkHitO, Z.x[k], Z.y[k], BAT_POP)){ neonArm.batBites++; Z.bite[k] = now; any++; }
      if (A && Math.random() < 0.35){ awkBlast(c, e, cx, cy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.sonic, 300); neonArm.batSonics++; awkCount(e, 1); }   // 超音波
      hitOwn = 0;
    }
  }
  const C = awkOf(e, 3);
  if (C && go && now >= b.aw[2]){   // 夜の帳
    let n = 0;
    for (let j = 0; j < nb; j++) if (bats.cell[base + j] >= 0){ awkBlast(c, e, bats.x[base + j], bats.y[base + j], C.r, awkDmg(dmg, C.mul), now, AWK_FX.nightfall, 420); n++; }
    if (n){ b.aw[2] = now + C.cd * 1000; neonArm.nightfalls++; awkCount(e, 3); sfxAt("bot/puff", b.x, b.y, c.id ? 0.3 : 0.6, 0.6); }
  }
  if (any && !c.id) sfxAt("bot/munch", b.x, b.y, 0.15, 1.5);
}

/* ---------- 霧の大鎌 ---------- */
// 薙いだ扇の絵 (リング): 中心・向き・半分の開き・届く長さ・向き (1 = 時計回り)
const sweeps = { x: new Float32Array(SWEEP_FX), y: new Float32Array(SWEEP_FX), a: new Float32Array(SWEEP_FX), half: new Float32Array(SWEEP_FX), reach: new Float32Array(SWEEP_FX),
  dir: new Int8Array(SWEEP_FX), at: new Float64Array(SWEEP_FX), head: 0, last: -1e9 };
let sweepSeen = null, sweepId = 0;   // セルごと: 同じ薙ぎで 2 度当てない印 (初めて使うときに作る)
// (x, y) から向き a・半分の開き half・届く長さ R の扇を薙ぐ。dir = 薙ぐ向き (絵だけ)。当てたブロックの数を返す
function sweepArc(c, e, x, y, a, half, R, dmg, dir, now){
  if (!sweepSeen) sweepSeen = new Uint32Array(NCELL);
  sweepId++;
  const W = sweeps, k = W.head; W.head = (k + 1) % SWEEP_FX;
  W.x[k] = x; W.y[k] = y; W.a[k] = a; W.half[k] = half; W.reach[k] = R; W.dir[k] = dir; W.at[k] = now; W.last = now;
  let hits = 0;
  hitOwn = c.id;
  for (let r = 8; r <= R; r += BS * 0.45){
    const n = Math.max(1, Math.ceil(half * 2 * r / (BS * 0.45)));
    for (let j = 0; j <= n; j++){
      const t = a - half + half * 2 * j / n, px = x + Math.cos(t) * r, py = y + Math.sin(t) * r, gx = w2g(px), gy = w2g(py);
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (sweepSeen[i] === sweepId) continue;
      sweepSeen[i] = sweepId;
      if (cutCircle(g2w(gx) + BS / 2, g2w(gy) + BS / 2, BS * 0.3, 1, dmg, now, awkHitO, x, y, e)) hits++;
    }
  }
  hitOwn = 0;
  if (hits){ c.work(); neonArm.reapHits += hits; }
  return hits;
}
// 撃つ (game/gun.js の gunFire から): 両翼の大鎌で前の扇を薙ぐ
function scytheFire(c, e, now){
  const R = weaponStat(e, "reach"), half = e.sweepDeg * Math.PI / 360, dmg = weaponDmg(e), a = c.body.angle, A = awkOf(e, 1), B = awkOf(e, 2);
  for (let s = 0; s < 2; s++){
    const o = gunMuzzle(c, e.muzzles[s]), ox = o.x, oy = o.y, aa = a + (s ? 0.35 : -0.35), dir = s ? -1 : 1;
    sweepArc(c, e, ox, oy, aa, half, R, dmg, dir, now);
    neonArm.reaps++;
    if (c.docked()) continue;
    if (A){ awkShotAdd(c, e, ox, oy, aa, A.speed, A.range, A.r, awkDmg(dmg, A.mul), A.pierce, AWK_FX.mistblade, false, AWK_END.none, 0, 0, AWK_FX.mistblade); neonArm.mistBlades++; awkCount(e, 1); }   // 霧の刃
    if (B) reapLaterAdd(c, s, now + B.sec * 1000, awkDmg(dmg, B.mul));   // 返し刃
  }
}
// 返し刃 (少しあとに逆向きにもう一度): 船ごと・翼ごとに 1 つ
const reapLater = { at: new Float64Array(HOOK_N), dmg: new Int32Array(HOOK_N), n: 0 };
function reapLaterAdd(c, s, at, dmg){
  const h = c.id * 2 + s;
  if (h >= HOOK_N) return;
  if (!reapLater.at[h]) reapLater.n++;
  reapLater.at[h] = at; reapLater.dmg[h] = dmg;
}
function reapStep(now){
  const L = reapLater;
  if (!L.n) return;
  for (let h = 0; h < HOOK_N; h++){
    if (!L.at[h] || now < L.at[h]) continue;
    L.at[h] = 0; L.n--;
    const c = SHIPS[h >> 1], e = EQUIPS.scythe_mist;
    if (!c || !c.live() || c.docked() || equipOf(c.eq(), "wing") !== e) continue;
    const o = gunMuzzle(c, e.muzzles[h & 1]), aa = c.body.angle + (h & 1 ? 0.35 : -0.35);
    sweepArc(c, e, o.x, o.y, aa, e.sweepDeg * Math.PI / 360, weaponStat(e, "reach"), L.dmg[h], h & 1 ? 1 : -1, now);
    neonArm.backReaps++; awkCount(e, 2);
  }
}
// 大鎌の輪 (撃ったときに: neonGunFire から)
function scytheRing(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.ring] || c.docked()) return;
  q[NQ.ring] = now + C.cd * 1000;
  const b = c.body;
  sweepArc(c, e, b.x, b.y, b.angle, Math.PI, weaponStat(e, "reach") * C.rk, awkDmg(weaponDmg(e), C.mul), 1, now);
  awkFxAdd(AWK_FX.reapring, b.x, b.y, weaponStat(e, "reach") * C.rk, now, 420, e);
  neonArm.reapRings++; awkCount(e, 3);
  sfxAt("blade/swing", b.x, b.y, c.id ? 0.4 : 0.8, 0.6);
}

/* ---------- 黒曜の鐘 ---------- */
const tolls = {
  x: new Float32Array(TOLL_MAX), y: new Float32Array(TOLL_MAX), dmg: new Int32Array(TOLL_MAX), left: new Uint8Array(TOLL_MAX), own: new Uint8Array(TOLL_MAX),
  next: new Float64Array(TOLL_MAX), ring: new Float64Array(TOLL_MAX), born: new Float64Array(TOLL_MAX), live: new Uint8Array(TOLL_MAX), n: 0, head: 0,
};
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない): その場に鐘を残す
function tollAdd(c, e, x, y, dmg, now){
  const T = tolls, k = T.head;
  T.head = (k + 1) % TOLL_MAX;
  if (!T.live[k]) T.n++;
  T.x[k] = x; T.y[k] = y; T.dmg[k] = dmg; T.left[k] = Math.round(weaponStat(e, "tolls")); T.own[k] = c.id;
  T.next[k] = now + TOLL_GAP * 1000; T.ring[k] = -1e9; T.born[k] = now; T.live[k] = 1;
  neonArm.bellsLeft++;
}
// 鐘 k が鳴る (mul = 威力の倍率)
function tollRing(k, mul, now){
  const T = tolls, c = SHIPS[T.own[k]], e = EQUIPS.bomb_toll, R = e.tollR, d = Math.max(1, Math.round(T.dmg[k] * e.tollPct / 100 * mul));
  T.ring[k] = now;
  neonArm.tolls++;
  if (!c.live()) return;
  hitOwn = T.own[k];
  if (cutCircle(T.x[k], T.y[k], R, 1, d, now, awkHitO, T.x[k], T.y[k], TOLL_POP)){ c.work(); neonArm.tollHits++; }
  hitOwn = 0;
  const A = c.docked() ? null : awkOf(e, 1);
  if (A){ awkBlast(c, e, T.x[k], T.y[k], R * A.rk, awkDmg(T.dmg[k], A.mul), now, AWK_FX.echo, 420); neonArm.tollEchoes++; awkCount(e, 1); }   // 遠鳴り
  if (!c.id) sfxAt("bot/thunder", T.x[k], T.y[k], 0.12, 2.2);
}
function tollsStep(now){
  const T = tolls;
  if (!T.n) return;
  for (let k = 0; k < TOLL_MAX; k++){
    if (!T.live[k] || now < T.next[k]) continue;
    T.next[k] = now + TOLL_GAP * 1000;
    tollRing(k, 1, now);
    if (--T.left[k] > 0) continue;
    T.live[k] = 0; T.n--;
    const c = SHIPS[T.own[k]], e = EQUIPS.bomb_toll, B = c.live() && !c.docked() ? awkOf(e, 2) : null;
    if (B){   // 割れ鐘
      const n = Math.round(B.n), d = awkDmg(T.dmg[k], B.mul), a0 = Math.random() * 6.283;
      for (let j = 0; j < n; j++) awkShotAdd(c, e, T.x[k], T.y[k], a0 + j / n * 6.283, B.speed, B.range, B.r, d, 1, AWK_FX.bellshard, false, AWK_END.none, 0, 0, AWK_FX.bellshard);
      neonArm.bellShards += n; awkCount(e, 2);
    }
  }
}
// 晩鐘 (ボムを投げたときに: bomb.js の bombBoom の鐘を足すときに見る)
function tollVesper(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.blaze]) return;
  const T = tolls;
  let n = 0;
  for (let k = 0; k < TOLL_MAX; k++) if (T.live[k] && T.own[k] === c.id){ tollRing(k, C.mul, now); n++; }
  if (!n) return;
  q[NQ.blaze] = now + C.cd * 1000;
  neonArm.vespers++; awkCount(e, 3);
  sfxAt("bot/thunder", c.body.x, c.body.y, c.id ? 0.3 : 0.6, 0.8);
}

/* ---------- ネオン管砲 ---------- */
// 管は TUBE_MAX のリング。id で「つないだ相手がまだ同じ管か」を見分ける (リングで上書きされたら別の管)
const tubes = {
  x: new Float32Array(TUBE_MAX), y: new Float32Array(TUBE_MAX), a: new Float32Array(TUBE_MAX), dmg: new Int32Array(TUBE_MAX), own: new Uint8Array(TUBE_MAX),
  id: new Uint32Array(TUBE_MAX), prev: new Int16Array(TUBE_MAX), prevId: new Uint32Array(TUBE_MAX), prev2: new Int16Array(TUBE_MAX), prev2Id: new Uint32Array(TUBE_MAX),
  die: new Float64Array(TUBE_MAX), next: new Float64Array(TUBE_MAX), zap: new Float64Array(TUBE_MAX), live: new Uint8Array(TUBE_MAX), n: 0, head: 0, serial: 0,
  last: new Int16Array(8).fill(-1), lastId: new Uint32Array(8),   // 船ごとの、いちばん新しい管
};
const tubeOk = (k, id) => k >= 0 && tubes.live[k] === 1 && tubes.id[k] === id;
// (x0, y0) → (x1, y1) の線のそば (中心が near 以内) のブロックに 1 回ずつ当てる (同じ線で同じブロックに 2 度当てない)。当てた数を返す (ネオン管砲・鋼糸の鋸)
function neonLine(c, e, x0, y0, x1, y1, dmg, near, now){
  if (!sweepSeen) sweepSeen = new Uint32Array(NCELL);
  sweepId++;
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / (BS * 0.5)));
  let hits = 0;
  hitOwn = c.id;
  for (let j = 0; j <= n; j++){
    const px = x0 + (x1 - x0) * j / n, py = y0 + (y1 - y0) * j / n, cx = w2g(px), cy = w2g(py);
    for (let gy = cy - 2; gy <= cy + 2; gy++) for (let gx = cx - 2; gx <= cx + 2; gx++){   // 線のそばのブロック (中心が near 以内)
      if (!blockAlive(gx, gy)) continue;
      const bx = g2w(gx) + BS / 2, by = g2w(gy) + BS / 2, i = gy * D + gx;
      if (sweepSeen[i] === sweepId || (bx - px) * (bx - px) + (by - py) * (by - py) > near * near) continue;
      sweepSeen[i] = sweepId;
      if (cutCircle(bx, by, BS * 0.3, 1, dmg, now, awkHitO, x0, y0, e)) hits++;
    }
  }
  hitOwn = 0;
  if (hits) c.work();
  return hits;
}
// 撃つ (game/gun.js の gunFire から): 前へまっすぐ調べ、最初のブロックの手前に管を刺す
function tubeFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = e.shot.range;
  let hx = o.x, hy = o.y, hit = false;
  for (let d = 0; d <= R; d += 5){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y)) || crystalTouch(x, y, 0)){ hit = true; break; }
    hx = x; hy = y;
  }
  if (!hit) return;
  const T = tubes, dmg = weaponDmg(e);
  hitOwn = c.id;
  if (cutCircle(hx + ux * 8, hy + uy * 8, e.shot.r + 3, 1, dmg, now, awkHitO, hx, hy, e)) c.work();
  hitOwn = 0;
  const k = T.head;
  T.head = (k + 1) % TUBE_MAX;
  if (!T.live[k]) T.n++;
  hx += ux * 8; hy += uy * 8;   // 管はブロックに少し刺さる (つないだ線がブロックの中を通るように)
  T.x[k] = hx; T.y[k] = hy; T.a[k] = a; T.dmg[k] = dmg; T.own[k] = c.id; T.id[k] = ++T.serial;
  T.die[k] = now + weaponStat(e, "tubeLife") * 100; T.next[k] = now + TUBE_GAP * 1000; T.zap[k] = -1e9; T.live[k] = 1;
  T.prev[k] = T.prev2[k] = -1;
  const p = T.last[c.id];
  if (tubeOk(p, T.lastId[c.id]) && Math.hypot(T.x[p] - hx, T.y[p] - hy) <= e.linkR){
    T.prev[k] = p; T.prevId[k] = T.id[p]; neonArm.tubeLinks++;
    const q = T.prev[p];
    if (tubeOk(q, T.prevId[p])){ T.prev2[k] = q; T.prev2Id[k] = T.id[q]; }
  }
  T.last[c.id] = k; T.lastId[c.id] = T.id[k];
  neonArm.tubes++;
}
// 管 k のつないだ線を光らせる (mul = 威力の倍率)。光った線の数を返す
function tubeZap(k, c, e, mul, now){
  const T = tubes, d = Math.max(1, Math.round(T.dmg[k] * e.linkPct / 100 * mul));
  let n = 0;
  if (tubeOk(T.prev[k], T.prevId[k])){ const p = T.prev[k]; neonArm.tubeHits += neonLine(c, e, T.x[p], T.y[p], T.x[k], T.y[k], d, TUBE_NEAR, now); n++; }
  const B = c.docked() ? null : awkOf(e, 2);
  if (B && tubeOk(T.prev2[k], T.prev2Id[k])){   // 枝分かれ
    const q = T.prev2[k];
    neonArm.tubeHits += neonLine(c, e, T.x[q], T.y[q], T.x[k], T.y[k], Math.max(1, Math.round(d * B.mul)), TUBE_NEAR, now);
    neonArm.tubeBranches++; awkCount(e, 2); n++;
  }
  if (n){ T.zap[k] = now; neonArm.tubeZaps++; }
  return n;
}
function tubesStep(now){
  const T = tubes;
  if (!T.n) return;
  const e = EQUIPS.gun_tube;
  for (let k = 0; k < TUBE_MAX; k++){
    if (!T.live[k]) continue;
    const c = SHIPS[T.own[k]];
    if (!c.live()){ T.live[k] = 0; T.n--; continue; }
    if (now >= T.die[k]){
      T.live[k] = 0; T.n--;
      const A = c.docked() ? null : awkOf(e, 1);
      if (A){ awkBlast(c, e, T.x[k], T.y[k], A.r, awkDmg(T.dmg[k], A.mul), now, AWK_FX.discharge, 360); neonArm.tubeBursts++; awkCount(e, 1); }   // 放電
      continue;
    }
    if (now < T.next[k]) continue;
    T.next[k] = now + TUBE_GAP * 1000;
    tubeZap(k, c, e, 1, now);
  }
}
// ネオン街 (撃ったときに: neonGunFire から)
function tubeCity(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.city] || c.docked()) return;
  const T = tubes;
  let n = 0;
  for (let k = 0; k < TUBE_MAX; k++) if (T.live[k] && T.own[k] === c.id && tubeZap(k, c, e, C.mul, now)){ awkFxAdd(AWK_FX.neoncity, T.x[k], T.y[k], 14, now, 380, e); n++; }
  if (!n) return;
  q[NQ.city] = now + C.cd * 1000;
  neonArm.neonCities++; awkCount(e, 3);
  sfxAt("gun/prism", c.body.x, c.body.y, c.id ? 0.35 : 0.7, 0.6);
}

/* ---------- 打ち上げ花火 ---------- */
// 少しあとに咲く花火 (二段咲き・スターマイン)
const fireLater = {
  x: new Float32Array(FIRE_LATER), y: new Float32Array(FIRE_LATER), dmg: new Int32Array(FIRE_LATER), own: new Uint8Array(FIRE_LATER), n: new Uint8Array(FIRE_LATER),
  mul: new Float32Array(FIRE_LATER), at: new Float64Array(FIRE_LATER), live: new Uint8Array(FIRE_LATER), cnt: 0, head: 0,
};
// (x, y) で咲く: 星を n 個、輪に飛ばす (星の中心へ落ち、当たった所で小さくはじける)
function fireBloom(c, e, x, y, dmg, n, mul, now){
  const d = Math.max(1, Math.round(dmg * e.sparkPct / 100 * mul)), a0 = Math.random() * 6.283;
  for (let j = 0; j < n; j++){
    const sp = e.sparkSpeed * (0.85 + 0.3 * Math.random());
    awkShotAdd(c, e, x, y, a0 + j / n * 6.283, sp, e.sparkRange, 3, d, 1, AWK_FX.firestar, true, AWK_END.blast, e.sparkR, d, AWK_FX.fireburst);
  }
  neonArm.fireStars += n; neonArm.blooms++;
  awkFxAdd(AWK_FX.fireburst, x, y, 14, now, 320, e);
  if (!c.id) sfxAt("bomb/boom", x, y, 0.3, 1.6);
}
function fireLaterAdd(c, x, y, dmg, n, mul, at){
  const L = fireLater, k = L.head;
  L.head = (k + 1) % FIRE_LATER;
  if (!L.live[k]) L.cnt++;
  L.x[k] = x; L.y[k] = y; L.dmg[k] = dmg; L.own[k] = c.id; L.n[k] = n; L.mul[k] = mul; L.at[k] = at; L.live[k] = 1;
}
function fireLaterStep(now){
  const L = fireLater;
  if (!L.cnt) return;
  for (let k = 0; k < FIRE_LATER; k++){
    if (!L.live[k] || now < L.at[k]) continue;
    L.live[k] = 0; L.cnt--;
    const c = SHIPS[L.own[k]];
    if (!c.live() || c.docked()) continue;
    fireBloom(c, EQUIPS.bomb_fire, L.x[k], L.y[k], L.dmg[k], L.n[k], L.mul[k], now);
  }
}
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない)
function fireBoom(c, e, x, y, dmg, now){
  const n = Math.round(weaponStat(e, "sparks"));
  fireBloom(c, e, x, y, dmg, n, 1, now);
  neonArm.fireworks++;
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  if (A){   // 枝垂れ柳: 星の奥へ向けて、火の粉がゆっくり垂れる
    const m = Math.round(A.n), down = Math.atan2(-y, -x), d = awkDmg(dmg, A.mul);
    for (let j = 0; j < m; j++) awkShotAdd(c, e, x, y, down + (j - (m - 1) / 2) * 0.35, A.speed, A.range, A.r, d, 1, AWK_FX.cinder, true, AWK_END.none, 0, 0, AWK_FX.cinder);
    neonArm.willows += m; awkCount(e, 1);
  }
  if (B){ fireLaterAdd(c, x, y, dmg, Math.max(1, Math.round(n * B.k)), B.mul, now + B.sec * 1000); neonArm.doubleBlooms++; awkCount(e, 2); }   // 二段咲き
  if (C && now >= q[NQ.mine]){   // スターマイン
    q[NQ.mine] = now + C.cd * 1000;
    const m = Math.round(C.n), a0 = Math.random() * 6.283;
    for (let j = 0; j < m; j++){
      const t = a0 + j / m * 6.283;
      fireLaterAdd(c, x + Math.cos(t) * C.d, y + Math.sin(t) * C.d, dmg, n, C.mul, now + 150 * (j + 1));
    }
    neonArm.starmines++; awkCount(e, 3);
  }
}

/* ---------- 霧傘 ---------- */
// 傘 s (0〜3) の今の位置 (船のまわりを回る。描くのと当てるのは同じ式)
const umbOut = { x: 0, y: 0 };
function umbAt(c, e, s, n, now){
  const a = now / 1000 * e.spin + s * 6.283 / n + c.id * 1.3, R = e.orbitR;
  umbOut.x = c.body.x + Math.cos(a) * R; umbOut.y = c.body.y + Math.sin(a) * R;
  return a;
}
// 撃つ (game/gun.js の gunFire から): 回っている傘が、それぞれの所で半径 umbR を削る
function umbFire(c, e, now){
  const B = c.docked() ? null : awkOf(e, 2), A = c.docked() ? null : awkOf(e, 1), n = B ? 4 : 2, dmg = weaponDmg(e), r = weaponStat(e, "umbR");
  hitOwn = c.id;
  for (let s = 0; s < n; s++){
    const a = umbAt(c, e, s, n, now), x = umbOut.x, y = umbOut.y, d = s >= 2 ? awkDmg(dmg, B.mul) : dmg;
    if (cutCircle(x, y, r, 1, d, now, awkHitO, c.body.x, c.body.y, e)){ c.work(); neonArm.umbHits++; }
    if (s >= 2){ neonArm.umbExtra++; awkCount(e, 2); }   // 風車 (傘が 4 本)
    if (A){ awkShotAdd(c, e, x, y, a + Math.PI / 2, A.speed, A.range, A.r, awkDmg(dmg, A.mul), A.pierce, AWK_FX.raindrop, false, AWK_END.none, 0, 0, AWK_FX.raindrop); neonArm.umbDrops++; awkCount(e, 1); }   // 雨粒
  }
  hitOwn = 0;
  neonArm.umbSpins++;
}
// 嵐 (撃ったときに: neonGunFire から)
function umbStorm(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.storm] || c.docked()) return;
  q[NQ.storm] = now + C.cd * 1000;
  const b = c.body, R = e.orbitR * C.rk;
  awkBlast(c, e, b.x, b.y, R, awkDmg(weaponDmg(e), C.mul), now, AWK_FX.umbstorm, 480);
  neonArm.umbStorms++; awkCount(e, 3);
  sfxAt("blade/swing", b.x, b.y, c.id ? 0.35 : 0.7, 0.5);
}

/* ---------- ぜんまい鼠 ---------- */
// 鼠は MOUSE_MAX のリング。st 0 = むき出しのブロックへ走る / 1 = ブロックをまっすぐ掘り進む
const mice = {
  x: new Float32Array(MOUSE_MAX), y: new Float32Array(MOUSE_MAX), ux: new Float32Array(MOUSE_MAX), uy: new Float32Array(MOUSE_MAX), d: new Float32Array(MOUSE_MAX),
  dmg: new Int32Array(MOUSE_MAX), left: new Uint8Array(MOUSE_MAX), own: new Uint8Array(MOUSE_MAX), st: new Uint8Array(MOUSE_MAX), in: new Int32Array(MOUSE_MAX),
  ph: new Float32Array(MOUSE_MAX), live: new Uint8Array(MOUSE_MAX), n: 0, head: 0,
};
// (x, y) から向き a へ鼠を 1 匹放つ
function mouseAdd(c, e, x, y, a, dmg){
  const M = mice, k = M.head;
  M.head = (k + 1) % MOUSE_MAX;
  if (!M.live[k]) M.n++;
  M.x[k] = x; M.y[k] = y; M.ux[k] = Math.cos(a); M.uy[k] = Math.sin(a); M.d[k] = 0; M.dmg[k] = dmg;
  M.left[k] = Math.round(weaponStat(e, "burrow")); M.own[k] = c.id; M.st[k] = 0; M.in[k] = -1; M.ph[k] = Math.random() * 6.283; M.live[k] = 1;
  neonArm.mice++;
}
// 持ち主 o のまわり range の、むき出しのブロックを 1 つ (まばらに探す)
function mouseFind(o, range){
  for (let t = 0; t < 12; t++){
    const a = Math.random() * 6.283, r = range * Math.sqrt(Math.random()), gx = w2g(o.x + Math.cos(a) * r), gy = w2g(o.y + Math.sin(a) * r);
    if (blockAlive(gx, gy) && LIGHT[gy * D + gx] === 1) return gy * D + gx;
  }
  return -1;
}
// 船 c の ぜんまい鼠 b (game/bot.js の updateOneBot から): 巣箱は持ち主のそばを回り、1 秒に hz 匹、鼠を放つ
function mouseStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 1.1) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 10, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  b.face = Math.cos(b.orbit) > 0 ? -1 : 1;
  if (!live || c.docked() || now < b.aw[0]) return;
  const i = mouseFind(o, e.range);
  if (i < 0){ b.aw[0] = now + 200; return; }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const dmg = weaponDmg(e), aim = cx => Math.atan2(g2w((cx / D) | 0) + BS / 2 - b.y, g2w(cx % D) + BS / 2 - b.x);
  mouseAdd(c, e, b.x, b.y, aim(i), dmg);
  b.zapAt = now;
  const B = awkOf(e, 2), C = awkOf(e, 3);
  if (B){   // 子だくさん
    const n = Math.round(B.n);
    for (let j = 0; j < n; j++){ const t = mouseFind(o, e.range); if (t >= 0){ mouseAdd(c, e, b.x, b.y, aim(t), awkDmg(dmg, B.mul)); neonArm.mouseKids++; } }
    awkCount(e, 2);
  }
  if (C && now >= b.aw[2]){   // 大行進
    b.aw[2] = now + C.cd * 1000;
    const n = Math.round(C.n), a0 = Math.random() * 6.283;
    for (let j = 0; j < n; j++) mouseAdd(c, e, b.x, b.y, a0 + j / n * 6.283, awkDmg(dmg, C.mul));
    neonArm.mouseMarches++; awkCount(e, 3);
    sfxAt("bot/munch", b.x, b.y, c.id ? 0.3 : 0.6, 0.7);
  }
}
function miceStep(dt, now){
  const M = mice;
  if (!M.n) return;
  const e = EQUIPS.bot_mouse;
  for (let k = 0; k < MOUSE_MAX; k++){
    if (!M.live[k]) continue;
    const c = SHIPS[M.own[k]];
    if (!c.live() || c.docked()){ M.live[k] = 0; M.n--; continue; }
    const step = (M.st[k] ? e.speed * 0.45 : e.speed) * dt, A = awkOf(e, 1);
    for (let m = 0; m < step && M.live[k]; m += 5){
      const s = Math.min(5, step - m);
      M.x[k] += M.ux[k] * s; M.y[k] += M.uy[k] * s; M.d[k] += s;
      const gx = w2g(M.x[k]), gy = w2g(M.y[k]), j = gy * D + gx;
      if (blockAlive(gx, gy)){
        M.st[k] = 1;
        if (M.in[k] === j) continue;   // (同じブロックの中)
        M.in[k] = j;
        hitOwn = M.own[k];
        if (cutCircle(g2w(gx) + BS / 2, g2w(gy) + BS / 2, BS * 0.3, 1, M.dmg[k], now, awkHitO, M.x[k], M.y[k], MOUSE_POP)){ c.work(); neonArm.mouseDigs++; }
        hitOwn = 0;
        if (A && Math.random() < 0.4){ awkBlast(c, e, M.x[k], M.y[k], A.r, awkDmg(M.dmg[k], A.mul), now, AWK_FX.gnaw, 280); neonArm.mouseGnaws++; awkCount(e, 1); }   // かじり跡
        if (--M.left[k] <= 0){ M.live[k] = 0; M.n--; }
      } else if (crystalTouch(M.x[k], M.y[k], 0) || M.d[k] > e.range * 2.2){ M.live[k] = 0; M.n--; }   // 大水晶に当たった・遠くまで走った
    }
  }
}

/* ---------- 灼熱灯 ---------- */
// 熱は「熱い所」のリング (HEAT_MAX)。光を当てた所から HEAT_NEAR 以内に自分の熱い所があれば、そこが熱くなる (無ければ新しく)。
// HEAT_SEC 秒当てないと冷める。熱が heatMax になると噴き出す
const heats = {
  x: new Float32Array(HEAT_MAX), y: new Float32Array(HEAT_MAX), lv: new Uint8Array(HEAT_MAX), own: new Uint8Array(HEAT_MAX), dmg: new Int32Array(HEAT_MAX), at: new Float64Array(HEAT_MAX),
  live: new Uint8Array(HEAT_MAX), n: 0, head: 0,
  bx: new Float32Array(HEAT_BEAM), by: new Float32Array(HEAT_BEAM), ex: new Float32Array(HEAT_BEAM), ey: new Float32Array(HEAT_BEAM), bt: new Float64Array(HEAT_BEAM), bHead: 0,   // 光線の絵
};
// (x, y) に光を当てた: 熱い所の番号を返す (熱が 1 上がる)
function heatAdd(c, x, y, dmg, now){
  const H = heats, R2 = HEAT_NEAR * HEAT_NEAR;
  let k = -1;
  for (let j = 0; j < HEAT_MAX && k < 0; j++) if (H.live[j] && H.own[j] === c.id && (H.x[j] - x) * (H.x[j] - x) + (H.y[j] - y) * (H.y[j] - y) <= R2) k = j;
  if (k < 0){
    k = H.head; H.head = (k + 1) % HEAT_MAX;
    if (!H.live[k]) H.n++;
    H.live[k] = 1; H.lv[k] = 0; H.own[k] = c.id;
  }
  H.x[k] = x; H.y[k] = y; H.lv[k] = Math.min(255, H.lv[k] + 1); H.dmg[k] = dmg; H.at[k] = now;
  return k;
}
// 熱い所 k が噴き出す (熱は 0 に戻る。余熱があれば少し残る)
function heatErupt(k, c, e, mul, now){
  const H = heats, x = H.x[k], y = H.y[k], d = Math.max(1, Math.round(H.dmg[k] * weaponStat(e, "eruptPct") / 100 * mul));
  H.lv[k] = 0;
  hitOwn = c.id;
  if (cutCircle(x, y, e.heatR, 1, d, now, awkHitO, x, y, HEAT_POP)) c.work();
  hitOwn = 0;
  awkFxAdd(AWK_FX.heatburst, x, y, e.heatR, now, 360, e);
  neonArm.erupts++;
  if (!c.id) sfxAt("bomb/boom", x, y, 0.25, 1.5);
  if (c.docked()) return;
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A){ H.lv[k] = Math.min(e.heatMax - 1, Math.round(A.lv)); neonArm.heatSpread++; awkCount(e, 1); }   // 余熱
  if (B){   // 溶け落ち
    const n = Math.round(B.n), down = Math.atan2(-y, -x), dd = awkDmg(H.dmg[k], B.mul);
    for (let j = 0; j < n; j++) awkShotAdd(c, e, x, y, down + (j - (n - 1) / 2) * 0.4, B.speed, B.range, B.r, dd, B.pierce, AWK_FX.melt, true, AWK_END.none, 0, 0, AWK_FX.melt);
    neonArm.melts += n; awkCount(e, 2);
  }
}
// 撃つ (game/gun.js の gunFire から): 前へまっすぐ光を当て、最初のブロックを熱くする (熱いほど強い)。heatMax で噴き出す
function heatFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = e.shot.range, H = heats;
  let gx = -1, gy = -1, ex = o.x + ux * R, ey = o.y + uy * R;
  for (let d = 0; d <= R; d += 5){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y))){ gx = w2g(x); gy = w2g(y); ex = x; ey = y; break; }
    if (crystalTouch(x, y, 0)){ ex = x; ey = y; break; }
  }
  const b = H.bHead; H.bHead = (b + 1) % HEAT_BEAM;
  H.bx[b] = o.x; H.by[b] = o.y; H.ex[b] = ex; H.ey[b] = ey; H.bt[b] = now;
  if (gx < 0) return;
  const base = weaponDmg(e), k = heatAdd(c, ex, ey, base, now), dmg = Math.round(base * (1 + (H.lv[k] - 1) * e.heatMul / 100));
  hitOwn = c.id;
  if (cutCircle(g2w(gx) + BS / 2, g2w(gy) + BS / 2, BS * 0.3, 1, dmg, now, awkHitO, o.x, o.y, e)){ c.work(); neonArm.heatHits++; }
  hitOwn = 0;
  neonArm.heatShots++;
  if (H.lv[k] >= e.heatMax) heatErupt(k, c, e, 1, now);
}
function heatsStep(now){
  const H = heats;
  if (!H.n) return;
  for (let k = 0; k < HEAT_MAX; k++) if (H.live[k] && now - H.at[k] > HEAT_SEC * 1000){ H.live[k] = 0; H.n--; }
}
// 白熱 (撃ったときに: neonGunFire から): 自分の熱い所がいっせいに噴き出す
function heatGlow(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.glow] || c.docked()) return;
  const H = heats;
  let n = 0;
  for (let k = 0; k < HEAT_MAX; k++) if (H.live[k] && H.own[k] === c.id && H.lv[k] >= 1){ heatErupt(k, c, e, C.mul, now); n++; }
  if (!n) return;
  q[NQ.glow] = now + C.cd * 1000;
  neonArm.glows++; awkCount(e, 3);
}

/* ---------- 鋼糸の鋸 ---------- */
// 両翼の先を結んだ鋼の糸が、船の前 ahead を横切る。撃つたびに糸の線のそばのブロックに当てる
const wires = { x0: new Float32Array(WIRE_FX), y0: new Float32Array(WIRE_FX), x1: new Float32Array(WIRE_FX), y1: new Float32Array(WIRE_FX), at: new Float64Array(WIRE_FX), w: new Float32Array(WIRE_FX), head: 0 };
function wireCut(c, e, ahead, span, dmg, w, now){
  const b = c.body, ux = Math.cos(b.angle), uy = Math.sin(b.angle), cx = b.x + ux * ahead, cy = b.y + uy * ahead, h = span / 2;
  const x0 = cx - uy * h, y0 = cy + ux * h, x1 = cx + uy * h, y1 = cy - ux * h;
  const W = wires, k = W.head; W.head = (k + 1) % WIRE_FX;
  W.x0[k] = x0; W.y0[k] = y0; W.x1[k] = x1; W.y1[k] = y1; W.at[k] = now; W.w[k] = w;
  const hits = neonLine(c, e, x0, y0, x1, y1, dmg, WIRE_NEAR, now);
  neonArm.wireHits += hits;
  return hits;
}
// 撃つ (game/gun.js の gunFire から)
function wireFire(c, e, now){
  const dmg = weaponDmg(e), span = weaponStat(e, "span");
  wireCut(c, e, e.ahead, span, dmg, 1, now);
  neonArm.wires++;
  if (c.docked()) return;
  const A = awkOf(e, 1), B = awkOf(e, 2);
  if (A){ wireCut(c, e, e.ahead + A.d, span * A.k, awkDmg(dmg, A.mul), 0.7, now); neonArm.wireDoubles++; awkCount(e, 1); }   // 二重の糸
  if (B && Math.random() < B.p){   // 火花: 糸の両端から外へ
    const a = c.body.angle;
    for (let s = -1; s <= 1; s += 2){
      const o = gunMuzzle(c, e.muzzles[s < 0 ? 0 : 1]);
      awkShotAdd(c, e, o.x, o.y, a + s * 0.6, B.speed, B.range, B.r, awkDmg(dmg, B.mul), 1, AWK_FX.cogspark, false, AWK_END.none, 0, 0, AWK_FX.cogspark);
    }
    neonArm.wireSparks += 2; awkCount(e, 2);
  }
}
// 切り払い (撃ったときに: neonGunFire から)
function wireSweep(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.cut] || c.docked()) return;
  q[NQ.cut] = now + C.cd * 1000;
  const span = weaponStat(e, "span") * C.k, dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < C.n; j++) wireCut(c, e, e.ahead + j * BS * 0.9, span, dmg, 1.4, now);
  neonArm.wireSweeps++; awkCount(e, 3);
  sfxAt("blade/slice", c.body.x, c.body.y, c.id ? 0.35 : 0.7, 0.7);
}

/* ---------- 鉄の楔 ---------- */
// 打ち込まれている楔のリング (WEDGE_MAX)。楔は WEDGE_GAP 秒ごとに 1 回割って wedgeStep 進み、left 回で終わる
const wedges = {
  x: new Float32Array(WEDGE_MAX), y: new Float32Array(WEDGE_MAX), ux: new Float32Array(WEDGE_MAX), uy: new Float32Array(WEDGE_MAX),
  dmg: new Int32Array(WEDGE_MAX), left: new Uint8Array(WEDGE_MAX), own: new Uint8Array(WEDGE_MAX), at: new Float64Array(WEDGE_MAX),
  live: new Uint8Array(WEDGE_MAX), n: 0, head: 0,
};
// (x, y) から a の向きへ楔を 1 本 (威力 dmg は割るたびの威力)
function wedgeAdd(c, e, x, y, a, dmg, now){
  const W = wedges, k = W.head;
  W.head = (k + 1) % WEDGE_MAX;
  if (!W.live[k]) W.n++;
  W.x[k] = x; W.y[k] = y; W.ux[k] = Math.cos(a); W.uy[k] = Math.sin(a); W.dmg[k] = dmg;
  W.left[k] = Math.min(255, Math.round(weaponStat(e, "wedges"))); W.own[k] = c.id; W.at[k] = now; W.live[k] = 1;
  neonArm.wedges++;
}
function wedgesStep(now){
  const W = wedges;
  if (!W.n) return;
  const e = EQUIPS.bomb_wedge;
  for (let k = 0; k < WEDGE_MAX; k++){
    if (!W.live[k] || now < W.at[k]) continue;
    const c = SHIPS[W.own[k]];
    if (!c.live() || c.docked()){ W.live[k] = 0; W.n--; continue; }
    const x = W.x[k], y = W.y[k];
    hitOwn = W.own[k];
    if (cutCircle(x, y, e.wedgeR, 1, W.dmg[k], now, awkHitO, x - W.ux[k] * 8, y - W.uy[k] * 8, WEDGE_POP)){ c.work(); neonArm.wedgeHits++; }
    hitOwn = 0;
    awkFxAdd(AWK_FX.wedgehit, x, y, e.wedgeR, now, 260, e);
    const A = awkOf(e, 1);
    if (A){   // 割れ目: 左右にも
      const d = awkDmg(W.dmg[k], A.mul);
      awkBlast(c, e, x - W.uy[k] * A.d, y + W.ux[k] * A.d, A.r, d, now, AWK_FX.wsplit, 260);
      awkBlast(c, e, x + W.uy[k] * A.d, y - W.ux[k] * A.d, A.r, d, now, AWK_FX.wsplit, 260);
      neonArm.wedgeCracks++; awkCount(e, 1);
    }
    if (!c.id) sfxAt("bomb/boom", x, y, 0.18, 2.2);
    W.x[k] = x + W.ux[k] * e.wedgeStep; W.y[k] = y + W.uy[k] * e.wedgeStep; W.at[k] = now + WEDGE_GAP * 1000;
    if (--W.left[k] <= 0 || crystalTouch(W.x[k], W.y[k], 0) || W.x[k] * W.x[k] + W.y[k] * W.y[k] < BS * BS){ W.live[k] = 0; W.n--; }
  }
}
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない): 星の中心へ楔を打ち込む
function wedgeBoom(c, e, x, y, dmg, now){
  const down = Math.atan2(-y, -x), d = Math.max(1, Math.round(dmg * e.wedgePct / 100));
  wedgeAdd(c, e, x, y, down, d, now);
  neonArm.wedgeBooms++;
  const B = awkOf(e, 2), C = awkOf(e, 3), q = c.awk;
  if (B){ const dd = awkDmg(d, B.mul); wedgeAdd(c, e, x, y, down - B.a, dd, now); wedgeAdd(c, e, x, y, down + B.a, dd, now); neonArm.wedgeTwins += 2; awkCount(e, 2); }   // 二本楔
  if (C && now >= q[NQ.quake]){   // 地割れ
    q[NQ.quake] = now + C.cd * 1000;
    const n = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let j = 0; j < n; j++) wedgeAdd(c, e, x, y, down + (j + 0.5) / n * 6.283, dd, now + 60);
    neonArm.quakes++; awkCount(e, 3);
  }
}

/* ---------- 探照灯ボット ---------- */
// 光の絵のリング (LAMP_FX)。当たりは neonLine (ネオン管砲・鋼糸の鋸と同じ)
const lamps = { x0: new Float32Array(LAMP_FX), y0: new Float32Array(LAMP_FX), x1: new Float32Array(LAMP_FX), y1: new Float32Array(LAMP_FX), at: new Float64Array(LAMP_FX).fill(-1e9), w: new Float32Array(LAMP_FX), head: 0 };
// (x, y) から a の向きへ長さ len の光を当てる (当たった数を返す)
function lampBeam(c, e, x, y, a, len, dmg, w, now){
  const L = lamps, k = L.head, x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
  L.head = (k + 1) % LAMP_FX;
  L.x0[k] = x; L.y0[k] = y; L.x1[k] = x1; L.y1[k] = y1; L.at[k] = now; L.w[k] = w;
  const hits = neonLine(c, e, x, y, x1, y1, dmg, LAMP_NEAR, now);
  neonArm.lampHits += hits;
  return hits;
}
// 船 c の 探照灯ボット b (game/bot.js の updateOneBot から): 灯は持ち主のそばを回り、星の中心のほうを左右に振って照らす
function lampStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.9) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 12, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  b.aw[1] = (b.aw[1] + e.turn * dt) % (Math.PI * 2);
  const down = Math.atan2(-b.y, -b.x), sw = Math.sin(b.aw[1]) * e.swing;
  b.aw[3] = down + sw;   // (灯の向き。描くのにも使う)
  if (!live || c.docked() || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const dmg = weaponDmg(e), len = weaponStat(e, "beamLen"), A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3);
  const hits = lampBeam(c, e, b.x, b.y, down + sw, len, dmg, 1, now);
  neonArm.lamps++;
  if (hits) b.zapAt = now;
  if (A){ lampBeam(c, e, b.x, b.y, down - sw, len, awkDmg(dmg, A.mul), 0.7, now); neonArm.lampTwins++; awkCount(e, 1); }   // 二筋
  if (B && hits && Math.random() < B.p){   // 焼き付け: 光の先がはじける
    const a = down + sw;
    awkBlast(c, e, b.x + Math.cos(a) * len, b.y + Math.sin(a) * len, B.r, awkDmg(dmg, B.mul), now, AWK_FX.scorch, 300);
    neonArm.lampScorches++; awkCount(e, 2);
  }
  if (C && now >= b.aw[2]){   // 全灯
    b.aw[2] = now + C.cd * 1000;
    const n = Math.round(C.n), d = awkDmg(dmg, C.mul);
    for (let j = 0; j < n; j++) lampBeam(c, e, b.x, b.y, down + j / n * 6.283, len, d, 1.4, now);
    neonArm.lampFloods++; awkCount(e, 3);
    sfxAt("gun/prism", b.x, b.y, c.id ? 0.3 : 0.6, 0.6);
  }
}

/* ---------- 電弧砲 ---------- */
// 前の最初のブロックに電気を当て、そこから近くのむき出しでなくてもよい生きたブロックへ jumps 回まで飛び移る (同じ 1 回で同じブロックへは戻らない: sweepSeen)
// 道すじの絵は arcs のリング (ARC_FX)
const arcs = { x0: new Float32Array(ARC_FX), y0: new Float32Array(ARC_FX), x1: new Float32Array(ARC_FX), y1: new Float32Array(ARC_FX), at: new Float64Array(ARC_FX).fill(-1e9), w: new Float32Array(ARC_FX), head: 0 };
function arcFxAdd(x0, y0, x1, y1, w, now){
  const A = arcs, k = A.head; A.head = (k + 1) % ARC_FX;
  A.x0[k] = x0; A.y0[k] = y0; A.x1[k] = x1; A.y1[k] = y1; A.at[k] = now; A.w[k] = w;
}
// セル i から ARC_REACH マス以内の、まだ当てていない生きたブロックのうち いちばん近いもの (無ければ -1)
function arcNext(i){
  const gx = i % D, gy = (i / D) | 0;
  let best = -1, bd = 1e9;
  for (let y = gy - ARC_REACH; y <= gy + ARC_REACH; y++) for (let x = gx - ARC_REACH; x <= gx + ARC_REACH; x++){
    if (!blockAlive(x, y)) continue;
    const j = y * D + x;
    if (sweepSeen[j] === sweepId) continue;
    const d = (x - gx) * (x - gx) + (y - gy) * (y - gy) + Math.random() * 0.5;   // (同じ近さなら ばらつかせる)
    if (d < bd){ bd = d; best = j; }
  }
  return best;
}
// (x0, y0) からセル i へ電気が走り、そこから n 回飛び移る。威力は飛ぶたびに arcPct %
function arcChain(c, e, x0, y0, i, dmg, n, w, now){
  const A = awkOf(e, 1);
  let px = x0, py = y0, d = dmg;
  for (let s = 0; s <= n && i >= 0; s++){
    sweepSeen[i] = sweepId;
    const bx = g2w(i % D) + BS / 2, by = g2w((i / D) | 0) + BS / 2;
    arcFxAdd(px, py, bx, by, w, now);
    hitOwn = c.id;
    if (cutCircle(bx, by, BS * 0.3, 1, d, now, awkHitO, px, py, ARC_POP)){ c.work(); neonArm.arcHits++; }
    hitOwn = 0;
    if (s) neonArm.arcJumps++;
    if (A && !c.docked() && Math.random() < A.p){ awkBlast(c, e, bx, by, A.r, awkDmg(d, A.mul), now, AWK_FX.charge, 260); neonArm.arcCharges++; awkCount(e, 1); }   // 帯電
    px = bx; py = by; d = Math.max(1, Math.round(d * e.arcPct / 100));
    if (s < n) i = arcNext(i);
  }
}
// 撃つ (game/gun.js の gunFire から)
function arcFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = e.shot.range;
  let i = -1;
  for (let d = 0; d <= R; d += 5){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y))){ i = w2g(y) * D + w2g(x); break; }
    if (crystalTouch(x, y, 0)) break;
  }
  if (i < 0) return;
  if (!sweepSeen) sweepSeen = new Uint32Array(NCELL);
  sweepId++;
  const dmg = weaponDmg(e), n = Math.round(weaponStat(e, "jumps"));
  arcChain(c, e, o.x, o.y, i, dmg, n, 1, now);
  neonArm.arcShots++;
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.35, 1.8);
  const B = awkOf(e, 2);
  if (B && !c.docked()){   // 二股: 最初のブロックから、もう一筋
    const j = arcNext(i);
    if (j >= 0){ arcChain(c, e, g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, j, awkDmg(dmg, B.mul), Math.max(1, Math.round(n * B.k)), 0.7, now); neonArm.arcForks++; awkCount(e, 2); }
  }
}
// 雷雲 (撃ったときに: neonGunFire から): 船のまわりのむき出しのブロックへ、空から雷が n 本落ちて飛び移る
function arcCloud(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.cloud] || c.docked()) return;
  q[NQ.cloud] = now + C.cd * 1000;
  if (!sweepSeen) sweepSeen = new Uint32Array(NCELL);
  sweepId++;
  const b = c.body, dmg = awkDmg(weaponDmg(e), C.mul), n = Math.round(C.n);
  for (let j = 0; j < n; j++){
    const i = mouseFind(b, C.range);
    if (i < 0 || sweepSeen[i] === sweepId) continue;
    const bx = g2w(i % D) + BS / 2, by = g2w((i / D) | 0) + BS / 2, l = Math.hypot(bx, by) || 1;
    arcChain(c, e, bx + bx / l * 90, by + by / l * 90, i, dmg, Math.round(C.j), 1.4, now);
  }
  neonArm.arcClouds++; awkCount(e, 3);
  sfxAt("bomb/boom", b.x, b.y, c.id ? 0.3 : 0.6, 1.2);
}

/* ---------- 紙飛行機 ---------- */
// 飛んでいる紙飛行機のリング (PLANE_MAX)。目当てのブロック (むき出し) へ向きを変えながら飛び、当たると切る
const planes = {
  x: new Float32Array(PLANE_MAX), y: new Float32Array(PLANE_MAX), a: new Float32Array(PLANE_MAX), tgt: new Int32Array(PLANE_MAX),
  dmg: new Int32Array(PLANE_MAX), own: new Uint8Array(PLANE_MAX), left: new Uint8Array(PLANE_MAX), fly: new Float32Array(PLANE_MAX), in: new Int32Array(PLANE_MAX),
  live: new Uint8Array(PLANE_MAX), n: 0, head: 0,
};
const planeAt = { x: 0, y: 0 };
function planeAdd(c, e, x, y, a, dmg){
  const P = planes, k = P.head, B = awkOf(e, 2);
  P.head = (k + 1) % PLANE_MAX;
  if (!P.live[k]) P.n++;
  planeAt.x = x; planeAt.y = y;
  P.x[k] = x; P.y[k] = y; P.a[k] = a; P.tgt[k] = mouseFind(planeAt, weaponStat(e, "seek")); P.dmg[k] = dmg;
  P.own[k] = c.id; P.left[k] = 1 + (B && !c.docked() ? Math.round(B.k) : 0); P.fly[k] = 0; P.in[k] = -1; P.live[k] = 1;
  neonArm.planes++;
}
// 撃つ (game/gun.js の gunFire から): 両翼から 1 機ずつ
function planeFire(c, e, now){
  const a = c.body.angle, dmg = weaponDmg(e);
  for (let s = 0; s < e.muzzles.length; s++){
    const o = gunMuzzle(c, e.muzzles[s]);
    planeAdd(c, e, o.x, o.y, a + (s ? 0.35 : -0.35), dmg);
  }
  if (!c.id) sfxAt("blade/slice", c.body.x, c.body.y, 0.3, 1.6);
}
function planesStep(dt, now){
  const P = planes;
  if (!P.n) return;
  const e = EQUIPS.plane_paper, sp = e.speed * dt, A = awkOf(e, 1), B = awkOf(e, 2), seek = weaponStat(e, "seek");
  for (let k = 0; k < PLANE_MAX; k++){
    if (!P.live[k]) continue;
    const c = SHIPS[P.own[k]];
    if (!c.live() || c.docked()){ P.live[k] = 0; P.n--; continue; }
    let t = P.tgt[k];
    if (t >= 0 && !blockAlive(t % D, (t / D) | 0)){ planeAt.x = P.x[k]; planeAt.y = P.y[k]; t = P.tgt[k] = mouseFind(planeAt, seek); }
    if (t >= 0){   // 目当てへ向きを変える
      const want = Math.atan2(g2w((t / D) | 0) + BS / 2 - P.y[k], g2w(t % D) + BS / 2 - P.x[k]);
      let da = want - P.a[k];
      da -= Math.round(da / 6.283) * 6.283;
      P.a[k] += Math.max(-e.turn * dt, Math.min(e.turn * dt, da));
    }
    const ux = Math.cos(P.a[k]), uy = Math.sin(P.a[k]);
    for (let m = 0; m < sp && P.live[k]; m += 4){
      const s = Math.min(4, sp - m);
      P.x[k] += ux * s; P.y[k] += uy * s; P.fly[k] += s;
      const gx = w2g(P.x[k]), gy = w2g(P.y[k]), j = gy * D + gx;
      if (blockAlive(gx, gy)){
        if (P.in[k] === j) continue;
        P.in[k] = j;
        hitOwn = P.own[k];
        if (cutCircle(g2w(gx) + BS / 2, g2w(gy) + BS / 2, BS * 0.3, 1, P.dmg[k], now, awkHitO, P.x[k] - ux * 6, P.y[k] - uy * 6, PLANE_POP)){ c.work(); neonArm.planeHits++; }
        hitOwn = 0;
        if (A && Math.random() < A.p){ awkBlast(c, e, P.x[k], P.y[k], A.r, awkDmg(P.dmg[k], A.mul), now, AWK_FX.confetti, 300); neonArm.confetti++; awkCount(e, 1); }   // 紙吹雪
        if (--P.left[k] <= 0){ P.live[k] = 0; P.n--; break; }
        if (B){ P.dmg[k] = awkDmg(P.dmg[k], B.mul); neonArm.planeTurns++; awkCount(e, 2); }   // 折り返し: 向きを返して次へ
        P.a[k] += Math.PI * 0.85; planeAt.x = P.x[k]; planeAt.y = P.y[k]; P.tgt[k] = mouseFind(planeAt, seek);
        break;
      }
      P.in[k] = -1;
      if (crystalTouch(P.x[k], P.y[k], 0) || P.fly[k] > e.life){ P.live[k] = 0; P.n--; }
    }
  }
}
// 編隊 (撃ったときに: neonGunFire から): 船のまわり全部へ n 機
function planeFleet(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.fleet] || c.docked()) return;
  q[NQ.fleet] = now + C.cd * 1000;
  const b = c.body, n = Math.round(C.n), dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < n; j++) planeAdd(c, e, b.x, b.y, b.angle + j / n * 6.283, dmg);
  neonArm.fleets++; awkCount(e, 3);
}

/* ---------- 蒸気釜 ---------- */
// 残った釜のリング (BOIL_MAX)。釜は BOIL_GAP 秒ごとに まわり dirs 方向へ蒸気を噴き (当たりは neonLine)、puffs 回で消える
const boilers = {
  x: new Float32Array(BOIL_MAX), y: new Float32Array(BOIL_MAX), a0: new Float32Array(BOIL_MAX), dmg: new Int32Array(BOIL_MAX), own: new Uint8Array(BOIL_MAX),
  left: new Uint8Array(BOIL_MAX), at: new Float64Array(BOIL_MAX), shake: new Float64Array(BOIL_MAX).fill(-1e9), live: new Uint8Array(BOIL_MAX), n: 0, head: 0,
};
// 蒸気の絵のリング (JET_FX)
const jets = { x0: new Float32Array(JET_FX), y0: new Float32Array(JET_FX), x1: new Float32Array(JET_FX), y1: new Float32Array(JET_FX), at: new Float64Array(JET_FX).fill(-1e9), w: new Float32Array(JET_FX), head: 0 };
// 釜 k から n 方向へ長さ len の蒸気 (威力 d)
function boilVent(c, e, k, n, len, d, w, now){
  const B = boilers, x = B.x[k], y = B.y[k], A = awkOf(e, 1), J = jets;
  for (let j = 0; j < n; j++){
    const a = B.a0[k] + j / n * 6.283, x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len, q = J.head;
    J.head = (q + 1) % JET_FX;
    J.x0[q] = x; J.y0[q] = y; J.x1[q] = x1; J.y1[q] = y1; J.at[q] = now; J.w[q] = w;
    const hits = neonLine(c, e, x, y, x1, y1, d, BOIL_NEAR, now);
    neonArm.jetHits += hits;
    if (A && hits && Math.random() < A.p){ awkBlast(c, e, x1, y1, A.r, awkDmg(d, A.mul), now, AWK_FX.scald, 300); neonArm.scalds++; awkCount(e, 1); }   // 熱湯: 蒸気の先がはじける
  }
  neonArm.jets += n;
  B.shake[k] = now;
}
function boilersStep(now){
  const B = boilers;
  if (!B.n) return;
  const e = EQUIPS.bomb_boil, D2 = awkOf(e, 2), n = D2 ? Math.round(D2.n) : 4;
  for (let k = 0; k < BOIL_MAX; k++){
    if (!B.live[k] || now < B.at[k]) continue;
    const c = SHIPS[B.own[k]];
    if (!c.live() || c.docked()){ B.live[k] = 0; B.n--; continue; }
    boilVent(c, e, k, n, e.jetLen, B.dmg[k], 1, now);
    if (D2){ neonArm.boilEights++; awkCount(e, 2); }   // 八方
    if (!c.id) sfxAt("bomb/spore", B.x[k], B.y[k], 0.3, 0.8);
    B.at[k] = now + BOIL_GAP * 1000;
    if (--B.left[k] <= 0){ B.live[k] = 0; B.n--; }
  }
}
// ボムがはじけた (game/bomb.js の bombBoom から。入港中は呼ばない): その場に釜が残る
function boilBoom(c, e, x, y, dmg, now){
  const B = boilers, k = B.head;
  B.head = (k + 1) % BOIL_MAX;
  if (!B.live[k]) B.n++;
  B.x[k] = x; B.y[k] = y; B.a0[k] = Math.random() * 1.57; B.dmg[k] = Math.max(1, Math.round(dmg * e.jetPct / 100)); B.own[k] = c.id;
  B.left[k] = Math.min(255, Math.round(weaponStat(e, "puffs"))); B.at[k] = now + BOIL_GAP * 1000; B.live[k] = 1;
  neonArm.boilers++;
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.steam]){   // 釜鳴り: すぐに 8 方向へ長く強く
    q[NQ.steam] = now + C.cd * 1000;
    boilVent(c, e, k, 8, e.jetLen * C.k, awkDmg(B.dmg[k], C.mul), 1.6, now);
    neonArm.boilRoars++; awkCount(e, 3);
  }
}

/* ---------- 鉄球ボット ---------- */
// 鉄球の位置 (描くのと当てるのは同じ式)。s = 0 が 1 つ目、1 が 二連球の 2 つ目
const pendOut = { x: 0, y: 0 };
function pendAt(b, e, s, now){
  const C = awkOf(e, 3), spin = C && now < b.aw[2] - (C.cd - C.sec) * 1000, rope = e.rope * (s ? 1.5 : 1);
  const down = Math.atan2(-b.y, -b.x), a = spin ? b.aw[1] * 2.2 + s * Math.PI : down + Math.sin(b.aw[1] + s * Math.PI) * e.amp;
  pendOut.x = b.x + Math.cos(a) * rope; pendOut.y = b.y + Math.sin(a) * rope;
  return pendOut;
}
// 船 c の 鉄球ボット b (game/bot.js の updateOneBot から): 持ち主のそばを回りながら、下に吊った鉄球を振る
function pendStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 14, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  b.aw[1] = (b.aw[1] + e.swingHz * dt) % (Math.PI * 200);
  if (!live || c.docked() || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), dmg = weaponDmg(e), r = weaponStat(e, "ballR");
  if (C && now >= b.aw[2]){ b.aw[2] = now + C.cd * 1000; neonArm.pendSpins++; awkCount(e, 3); sfxAt("blade/slice", b.x, b.y, c.id ? 0.3 : 0.6, 0.5); }   // 大回転
  const spin = C && now < b.aw[2] - (C.cd - C.sec) * 1000, mul = spin ? C.mul : 1;
  for (let s = 0; s < (B ? 2 : 1); s++){
    const p = pendAt(b, e, s, now), x = p.x, y = p.y, d = Math.max(1, Math.round(dmg * mul * (s ? B.mul : 1)));
    hitOwn = c.id;
    const hit = cutCircle(x, y, r, 1, d, now, awkHitO, b.x, b.y, PEND_POP);
    hitOwn = 0;
    if (hit){ c.work(); neonArm.pendHits++; b.zapAt = now; }
    if (s){ neonArm.pendTwins++; awkCount(e, 2); }   // 二連球
    if (A && hit && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(d, A.mul), now, AWK_FX.smash, 280); neonArm.pendSmashes++; awkCount(e, 1); }   // 打ち砕き
  }
  neonArm.pends++;
}

/* ---------- 回転砲 ---------- */
// 撃ち続けるほど砲身が回って、1 度に出る弾が増える (spinUp 回で 1 発。spinMax 発まで)。GAT_REST 秒 撃たないと止まる。
// 弾は覚醒の飛ぶもの (awkShotAdd) と同じ仕組み (焼夷弾は当たるとはじける弾)
const gatSpin = new Float32Array(SHIP_ID_MAX), gatLast = new Float64Array(SHIP_ID_MAX), gatBarr = new Float64Array(SHIP_ID_MAX);
function gatVolley(c, e, o, a, n, dmg, A, now){
  const R = weaponStat(e, "range"), sp = e.shot.speed;
  for (let j = 0; j < n; j++){
    const t = a + (j - (n - 1) / 2) * 0.07 + (Math.random() - 0.5) * 0.05, burn = A && Math.random() < A.p;
    awkShotAdd(c, e, o.x, o.y, t, sp * (0.92 + Math.random() * 0.16), R, e.shot.r, dmg, 1, AWK_FX.gatshot, false, burn ? AWK_END.blast : AWK_END.none, burn ? A.r : 0, burn ? awkDmg(dmg, A.mul) : 0, AWK_FX.incend);
    if (burn){ neonArm.incends++; awkCount(e, 1); }
  }
  neonArm.gatBullets += n;
}
// 撃つ (game/gun.js の gunFire から)
function gatFire(c, e, now){
  const id = c.id, a = c.body.angle, dmg = weaponDmg(e), A = c.docked() ? null : awkOf(e, 1), B = c.docked() ? null : awkOf(e, 2);
  if (now - gatLast[id] > GAT_REST * 1000) gatSpin[id] = 0;
  gatLast[id] = now;
  const barr = now < gatBarr[id];
  gatSpin[id] = barr ? e.spinMax : Math.min(e.spinMax, gatSpin[id] + 1 / e.spinUp);
  const n = 1 + Math.floor(gatSpin[id]) + (barr ? 1 : 0);
  gatVolley(c, e, gunMuzzle(c, e.muzzles[0]), a, n, dmg, A, now);
  neonArm.gatVolleys++;
  if (B){ gatVolley(c, e, gunMuzzle(c, e.muzzles[1]), a, n, awkDmg(dmg, B.mul), A, now); neonArm.gatTwins++; awkCount(e, 2); }   // 二連装
  if (barr) neonArm.gatBarrShots++;
}
// 弾幕 (撃ったときに: neonGunFire から): sec 秒のあいだ、砲身が回りきって 1 発多い
function gatBarrage(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.barrage] || c.docked()) return;
  q[NQ.barrage] = now + C.cd * 1000;
  gatBarr[c.id] = now + C.sec * 1000;
  neonArm.barrages++; awkCount(e, 3);
  sfxAt("gun/sand", c.body.x, c.body.y, c.id ? 0.3 : 0.6, 0.7);
}

/* ---------- ばね仕掛けの拳 ---------- */
// 両翼から交互に、ばねで拳を突き出す。前の reach までの最初のブロックを殴る (半径 fistR)。拳の絵は punches のリング (FIST_FX)
const punches = { x: new Float32Array(FIST_FX), y: new Float32Array(FIST_FX), a: new Float32Array(FIST_FX), len: new Float32Array(FIST_FX), sz: new Float32Array(FIST_FX), at: new Float64Array(FIST_FX).fill(-1e9), head: 0 };
const fistSide = new Uint8Array(SHIP_ID_MAX);
// 翼 s から殴る (当たったら true)
function fistPunch(c, e, s, dmg, r, sz, now){
  const o = gunMuzzle(c, e.muzzles[s]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = weaponStat(e, "reach");
  let len = R, hit = false;
  for (let d = 0; d <= R; d += 4){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y)) || crystalTouch(x, y, 0)){ len = d; hit = true; break; }
  }
  const F = punches, k = F.head; F.head = (k + 1) % FIST_FX;
  F.x[k] = o.x; F.y[k] = o.y; F.a[k] = a; F.len[k] = len; F.sz[k] = sz; F.at[k] = now;
  if (!hit) return false;
  const x = o.x + ux * (len + 4), y = o.y + uy * (len + 4);
  hitOwn = c.id;
  if (cutCircle(x, y, r, 1, dmg, now, awkHitO, o.x, o.y, e)){ c.work(); neonArm.fistHits++; }
  hitOwn = 0;
  const A = c.docked() ? null : awkOf(e, 1);
  if (A){ awkBlast(c, e, x + ux * A.d, y + uy * A.d, A.r, awkDmg(dmg, A.mul), now, AWK_FX.fistwave, 260); neonArm.fistWaves++; awkCount(e, 1); }   // 拳圧: 殴った先へ
  if (!c.id) sfxAt("bomb/boom", x, y, 0.2, 2);
  return true;
}
// 撃つ (game/gun.js の gunFire から)
function fistFire(c, e, now){
  const s = fistSide[c.id]; fistSide[c.id] = s ^ 1;
  const dmg = weaponDmg(e);
  fistPunch(c, e, s, dmg, e.fistR, 1, now);
  neonArm.fists++;
  const B = c.docked() ? null : awkOf(e, 2);
  if (B && Math.random() < B.p){ fistPunch(c, e, s ^ 1, awkDmg(dmg, B.mul), e.fistR, 0.9, now); neonArm.fistCombos++; awkCount(e, 2); }   // 連打: もう片方も
}
// 大振りかぶり (撃ったときに: neonGunFire から): 両翼の拳を大きくして同時に
function fistHaymaker(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.haymaker] || c.docked()) return;
  q[NQ.haymaker] = now + C.cd * 1000;
  const dmg = awkDmg(weaponDmg(e), C.mul);
  fistPunch(c, e, 0, dmg, C.r, 1.8, now); fistPunch(c, e, 1, dmg, C.r, 1.8, now);
  neonArm.haymakers++; awkCount(e, 3);
}

/* ---------- 鉛玉の壺 ---------- */
// はじけると、外 (星の外側) へ扇に pellets 粒の鉛玉を打ち上げる。鉛玉は重さで星へ落ちて当たる (覚醒の飛ぶもの awkShotAdd の grav)
function leadBoom(c, e, x, y, dmg, now){
  const l = Math.hypot(x, y) || 1, up = Math.atan2(y / l, x / l), n = Math.round(weaponStat(e, "pellets")), d = Math.max(1, Math.round(dmg * e.leadPct / 100));
  const A = awkOf(e, 1), B = awkOf(e, 2), pierce = 1 + (B ? Math.round(B.k) : 0);
  for (let j = 0; j < n; j++){
    const a = up + (n > 1 ? (j / (n - 1) - 0.5) * 2 * e.fan : 0) + (Math.random() - 0.5) * 0.15, melt = A && Math.random() < A.p;
    awkShotAdd(c, e, x, y, a, e.lift * (0.85 + Math.random() * 0.3), LEAD_RANGE, 3, d, pierce, AWK_FX.lead, true, melt ? AWK_END.blast : AWK_END.none, melt ? A.r : 0, melt ? awkDmg(d, A.mul) : 0, AWK_FX.leadmelt);
    if (melt){ neonArm.leadMelts++; awkCount(e, 1); }
    if (B){ neonArm.leadBounces++; awkCount(e, 2); }   // 跳ね玉
  }
  neonArm.leadBooms++; neonArm.pellets += n;
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.leadrain]){   // 鉛の豪雨: 空から n 粒がまっすぐ降る
    q[NQ.leadrain] = now + C.cd * 1000;
    const ux = x / l, uy = y / l, m = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let j = 0; j < m; j++){
      const s = (j / Math.max(1, m - 1) - 0.5) * C.w, h = 70 + Math.random() * 30, px = x + ux * h - uy * s, py = y + uy * h + ux * s;
      awkShotAdd(c, e, px, py, up + Math.PI, 160, LEAD_RANGE, 3, dd, pierce, AWK_FX.lead, true, AWK_END.blast, 7, dd, AWK_FX.leadmelt);
    }
    neonArm.leadRains++; awkCount(e, 3);
    sfxAt("bomb/boom", x, y, c.id ? 0.3 : 0.6, 0.8);
  }
}

/* ---------- からくり蜘蛛 ---------- */
// 糸巻きは持ち主のそばを回り、蜘蛛は糸を垂らして、持ち主から silk 以内のむき出しのブロックへ這っていき、1 秒に hz 回かむ (半径 biteR)。
// 蜘蛛の位置と狙いは船とボットごと (spiders。番号 = 船の番号 × 3 + ボットの受け口)
const spiders = { x: new Float32Array(SHIP_ID_MAX * 3), y: new Float32Array(SHIP_ID_MAX * 3), tgt: new Int32Array(SHIP_ID_MAX * 3).fill(-1), on: new Uint8Array(SHIP_ID_MAX * 3), bite: new Float64Array(SHIP_ID_MAX * 3).fill(-1e9) };
function spiderStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.9) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 12, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  const P = spiders, s = c.id * 3 + b.k, silk = weaponStat(e, "silk");
  if (!P.on[s] || Math.hypot(P.x[s] - b.x, P.y[s] - b.y) > silk * 2){ P.x[s] = b.x; P.y[s] = b.y; P.tgt[s] = -1; P.on[s] = 1; }
  let t = P.tgt[s];
  if (t >= 0 && (!blockAlive(t % D, (t / D) | 0) || Math.hypot(g2w(t % D) + BS / 2 - o.x, g2w((t / D) | 0) + BS / 2 - o.y) > silk * 1.2)) t = P.tgt[s] = -1;
  if (t < 0 && live && !c.docked()) t = P.tgt[s] = mouseFind(o, silk);
  const gx = t >= 0 ? g2w(t % D) + BS / 2 : b.x, gy = t >= 0 ? g2w((t / D) | 0) + BS / 2 : b.y, mx = gx - P.x[s], my = gy - P.y[s], ml = Math.hypot(mx, my);
  if (ml > 1){ const k = Math.min(1, e.crawl * (ml > BS * 2 ? 3 : 1) * dt / ml); P.x[s] += mx * k; P.y[s] += my * k; }   // (遠いうちは糸でぶら下がって速く寄る)
  if (!live || c.docked() || t < 0 || ml > BS * 0.7 || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), dmg = weaponDmg(e), x = P.x[s], y = P.y[s];
  hitOwn = c.id;
  const hit = cutCircle(x, y, e.biteR, 1, dmg, now, awkHitO, b.x, b.y, SPIDER_POP);
  if (B){   // 八つ脚: となりのむき出しのブロックも
    spiderAt.x = x; spiderAt.y = y;
    const j = mouseFind(spiderAt, BS * 1.6);
    if (j >= 0 && cutCircle(g2w(j % D) + BS / 2, g2w((j / D) | 0) + BS / 2, e.biteR, 1, awkDmg(dmg, B.mul), now, awkHitO, x, y, SPIDER_POP)){ neonArm.spiderTwins++; awkCount(e, 2); }
  }
  hitOwn = 0;
  neonArm.spiderBites++; P.bite[s] = now;
  if (hit){ neonArm.spiderHits++; b.zapAt = now; }
  if (A && hit && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.venom, 300); neonArm.venoms++; awkCount(e, 1); }   // 毒牙
  if (C && now >= b.aw[2]){ b.aw[2] = now + C.cd * 1000; awkBlast(c, e, x, y, C.r, awkDmg(dmg, C.mul), now, AWK_FX.web, 520); neonArm.webs++; awkCount(e, 3); }   // 蜘蛛の巣
}
const spiderAt = { x: 0, y: 0 };

/* ---------- 音叉砲 ---------- */
// 前の最初のブロックを鳴らすと、まわり reso の中の同じ素材のブロックが共鳴して揺れる (威力 × resoPct %)。共鳴の輪の絵は forks のリング (FORK_FX)
const forks = { x: new Float32Array(FORK_FX), y: new Float32Array(FORK_FX), r: new Float32Array(FORK_FX), at: new Float64Array(FORK_FX).fill(-1e9), head: 0 };
const forkLast = new Int32Array(SHIP_ID_MAX).fill(-1);   // 船ごとに、最後に鳴らしたセル (大共鳴の中心)
function forkRing(x, y, r, now){
  const F = forks, k = F.head; F.head = (k + 1) % FORK_FX;
  F.x[k] = x; F.y[k] = y; F.r[k] = r; F.at[k] = now;
}
// セル i のまわり R の、素材 m のブロックを全部揺らす。揺らした数を返す
function forkReso(c, e, i, m, R, dmg, A, now){
  const gx = i % D, gy = (i / D) | 0, n = Math.ceil(R / BS), R2 = (R / BS) * (R / BS);
  let got = 0;
  hitOwn = c.id;
  for (let y = gy - n; y <= gy + n; y++) for (let x = gx - n; x <= gx + n; x++){
    if ((x - gx) * (x - gx) + (y - gy) * (y - gy) > R2 || !blockAlive(x, y)) continue;
    const j = y * D + x;
    if (ORIG[j] !== m || j === i) continue;
    const cx = g2w(x) + BS / 2, cy = g2w(y) + BS / 2;
    if (cutCircle(cx, cy, BS * 0.3, 1, dmg, now, awkHitO, cx, cy, e)){ got++; c.work(); }
    if (A && Math.random() < A.p){ awkBlast(c, e, cx, cy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.overtone, 260); neonArm.overtones++; awkCount(e, 1); }   // 倍音
  }
  hitOwn = 0;
  neonArm.forkHits += got;
  forkRing(g2w(gx) + BS / 2, g2w(gy) + BS / 2, R, now);
  return got;
}
// 撃つ (game/gun.js の gunFire から)
function forkFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = e.shot.range;
  let i = -1;
  for (let d = 0; d <= R; d += 5){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y))){ i = w2g(y) * D + w2g(x); break; }
    if (crystalTouch(x, y, 0)) break;
  }
  if (i < 0) return;
  const m = ORIG[i], dmg = weaponDmg(e), cx = g2w(i % D) + BS / 2, cy = g2w((i / D) | 0) + BS / 2, rd = Math.max(1, Math.round(dmg * e.resoPct / 100));
  hitOwn = c.id;
  if (cutCircle(cx, cy, BS * 0.3, 1, dmg, now, awkHitO, o.x, o.y, e)) c.work();
  hitOwn = 0;
  const A = c.docked() ? null : awkOf(e, 1), B = c.docked() ? null : awkOf(e, 2), Rr = weaponStat(e, "reso");
  forkReso(c, e, i, m, Rr, rd, A, now);
  forkLast[c.id] = i;
  neonArm.forkShots++;
  if (B){   // 和音: いちばん近いちがう素材も鳴らす
    const gx = i % D, gy = (i / D) | 0;
    let best = -1, bd = 1e9;
    for (let y = gy - 3; y <= gy + 3; y++) for (let x = gx - 3; x <= gx + 3; x++){
      if (!blockAlive(x, y)) continue;
      const j = y * D + x, dd = (x - gx) * (x - gx) + (y - gy) * (y - gy);
      if (ORIG[j] !== m && dd < bd){ bd = dd; best = j; }
    }
    if (best >= 0){ forkReso(c, e, best, ORIG[best], Rr, awkDmg(rd, B.mul), A, now); neonArm.chords++; awkCount(e, 2); }
  }
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.3, 0.7);
}
// 大共鳴 (撃ったときに: neonGunFire から): 最後に鳴らした所から、reso × k の中の同じ素材を全部
function forkGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk, i = forkLast[c.id];
  if (!C || now < q[NQ.grand] || c.docked() || i < 0 || !blockAlive(i % D, (i / D) | 0)) return;
  q[NQ.grand] = now + C.cd * 1000;
  forkReso(c, e, i, ORIG[i], weaponStat(e, "reso") * C.k, awkDmg(weaponDmg(e), C.mul), null, now);
  neonArm.grands++; awkCount(e, 3);
  sfxAt("bomb/boom", c.body.x, c.body.y, c.id ? 0.3 : 0.6, 1.6);
}

/* ---------- シャボン玉 ---------- */
// 両翼から泡を吹く。泡はゆらゆら前へ漂い (life 秒)、ブロックに触れると半径 popR ではじける。泡は bubbles のリング (BUBBLE_MAX)
const bubbles = {
  x: new Float32Array(BUBBLE_MAX), y: new Float32Array(BUBBLE_MAX), vx: new Float32Array(BUBBLE_MAX), vy: new Float32Array(BUBBLE_MAX), ph: new Float32Array(BUBBLE_MAX),
  life: new Float32Array(BUBBLE_MAX), sz: new Float32Array(BUBBLE_MAX), dmg: new Int32Array(BUBBLE_MAX), own: new Uint8Array(BUBBLE_MAX), pop: new Uint8Array(BUBBLE_MAX),
  live: new Uint8Array(BUBBLE_MAX), popAt: new Float64Array(BUBBLE_MAX).fill(-1e9), px: new Float32Array(BUBBLE_MAX), py: new Float32Array(BUBBLE_MAX), pr: new Float32Array(BUBBLE_MAX), n: 0, head: 0,
};
function bubbleAdd(c, e, x, y, a, sp, dmg){
  const P = bubbles, k = P.head, A = c.docked() ? null : awkOf(e, 1), big = A && Math.random() < A.p;
  P.head = (k + 1) % BUBBLE_MAX;
  if (!P.live[k]) P.n++;
  P.x[k] = x; P.y[k] = y; P.vx[k] = Math.cos(a) * sp; P.vy[k] = Math.sin(a) * sp; P.ph[k] = Math.random() * 6.283;
  P.life[k] = e.life; P.sz[k] = big ? A.k : 1; P.dmg[k] = big ? awkDmg(dmg, A.mul) : dmg; P.own[k] = c.id; P.pop[k] = 0; P.live[k] = 1;
  neonArm.bubbles++;
  if (big){ neonArm.bigBubbles++; awkCount(e, 1); }   // 大玉
}
// 撃つ (game/gun.js の gunFire から): 両翼から 1 つずつ
function bubbleFire(c, e, now){
  const a = c.body.angle, dmg = weaponDmg(e);
  for (let s = 0; s < e.muzzles.length; s++){
    const o = gunMuzzle(c, e.muzzles[s]);
    bubbleAdd(c, e, o.x, o.y, a + (s ? 0.2 : -0.2) + (Math.random() - 0.5) * 0.3, e.speed * (0.8 + Math.random() * 0.4), dmg);
  }
  if (!c.id) sfxAt("blade/slice", c.body.x, c.body.y, 0.15, 2.2);
}
// k をはじく (ブロックに触れていれば当てる)
function bubblePop(k, now){
  const P = bubbles, c = SHIPS[P.own[k]], e = EQUIPS.bubble_soap, r = weaponStat(e, "popR") * P.sz[k], x = P.x[k], y = P.y[k];
  P.live[k] = 0; P.n--;
  P.px[k] = x; P.py[k] = y; P.pr[k] = r; P.popAt[k] = now;
  neonArm.bubblePops++;
  if (!c.live()) return;
  hitOwn = c.id;
  if (cutCircle(x, y, r, 1, P.dmg[k], now, awkHitO, x, y, e)){ neonArm.bubbleHits++; c.work(); }
  hitOwn = 0;
  const B = c.docked() ? null : awkOf(e, 2);
  if (B){   // 泡つなぎ: 近くの同じ船の泡も次のフレームにはじける
    const R2 = B.reach * B.reach;
    for (let j = 0; j < BUBBLE_MAX; j++){
      if (!P.live[j] || P.pop[j] || P.own[j] !== P.own[k]) continue;
      const dx = P.x[j] - x, dy = P.y[j] - y;
      if (dx * dx + dy * dy <= R2){ P.pop[j] = 1; neonArm.bubbleChains++; awkCount(e, 2); }
    }
  }
  if (!c.id) sfxAt("blade/slice", x, y, 0.12, 2.6);
}
function bubblesStep(dt, now){
  const P = bubbles;
  if (!P.n) return;
  for (let k = 0; k < BUBBLE_MAX; k++){
    if (!P.live[k]) continue;
    const c = SHIPS[P.own[k]];
    if (!c.live() || c.docked()){ P.live[k] = 0; P.n--; continue; }
    if (P.pop[k]){ bubblePop(k, now); continue; }
    P.life[k] -= dt; P.ph[k] += dt * 5;
    const vx = P.vx[k], vy = P.vy[k], l = Math.hypot(vx, vy) || 1, w = Math.cos(P.ph[k]) * 26;
    P.x[k] += (vx - vy / l * w) * dt; P.y[k] += (vy + vx / l * w) * dt;
    P.vx[k] = vx * (1 - dt * 0.4); P.vy[k] = vy * (1 - dt * 0.4);
    const x = P.x[k], y = P.y[k];
    if (blockAlive(w2g(x), w2g(y)) || crystalTouch(x, y, 0) || P.life[k] <= 0) bubblePop(k, now);
  }
}
// 泡の嵐 (撃ったときに: neonGunFire から): 船のまわり全部へ n 個
function bubbleStorm(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.foam] || c.docked()) return;
  q[NQ.foam] = now + C.cd * 1000;
  const b = c.body, n = Math.round(C.n), dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < n; j++) bubbleAdd(c, e, b.x, b.y, j * 6.283 / n, e.speed * 1.3, dmg);
  neonArm.foams++; awkCount(e, 3);
}

/* ---------- 爆竹 ---------- */
// はじけた所から爆竹が鳴りだし、CRACK_GAP 秒ごとに半径 crackR ではじけては、近くのむき出しのブロックへ跳んで pops 回まで鳴る (crackers のリング)
const crackers = {
  x: new Float32Array(CRACK_MAX), y: new Float32Array(CRACK_MAX), left: new Uint8Array(CRACK_MAX), at: new Float64Array(CRACK_MAX), dmg: new Int32Array(CRACK_MAX),
  own: new Uint8Array(CRACK_MAX), live: new Uint8Array(CRACK_MAX), fx: new Float64Array(CRACK_MAX).fill(-1e9), n: 0, head: 0,
};
function crackAdd(c, x, y, n, dmg, now){
  const K = crackers, k = K.head;
  K.head = (k + 1) % CRACK_MAX;
  if (!K.live[k]) K.n++;
  K.x[k] = x; K.y[k] = y; K.left[k] = Math.min(255, n); K.at[k] = now + CRACK_GAP * 1000; K.dmg[k] = dmg; K.own[k] = c.id; K.live[k] = 1;
  neonArm.crackers++;
}
function crackBoom(c, e, x, y, dmg, now){
  const n = Math.round(weaponStat(e, "pops")), d = Math.max(1, Math.round(dmg * e.crackPct / 100));
  crackAdd(c, x, y, n, d, now);
  const B = awkOf(e, 2);
  if (B){ crackAdd(c, x, y, Math.max(1, Math.round(n * B.k)), awkDmg(d, B.mul), now); neonArm.crackForks++; awkCount(e, 2); }   // ふた筋
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.crackrain]){   // 爆竹の雨: まわりのむき出しのブロック m か所から
    q[NQ.crackrain] = now + C.cd * 1000;
    crackAt.x = x; crackAt.y = y;
    for (let j = 0; j < Math.round(C.n); j++){
      const i = mouseFind(crackAt, C.range);
      if (i >= 0) crackAdd(c, g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, n, awkDmg(d, C.mul), now);
    }
    neonArm.crackRains++; awkCount(e, 3);
  }
}
const crackAt = { x: 0, y: 0 };
function crackersStep(now){
  const K = crackers;
  if (!K.n) return;
  const e = EQUIPS.bomb_cracker, A = awkOf(e, 1);
  for (let k = 0; k < CRACK_MAX; k++){
    if (!K.live[k] || now < K.at[k]) continue;
    const c = SHIPS[K.own[k]];
    if (!c.live() || c.docked()){ K.live[k] = 0; K.n--; continue; }
    const x = K.x[k], y = K.y[k];
    hitOwn = c.id;
    if (cutCircle(x, y, e.crackR, 1, K.dmg[k], now, awkHitO, x, y, e)) neonArm.crackHits++;
    hitOwn = 0;
    K.fx[k] = now; neonArm.crackPops++;
    if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(K.dmg[k], A.mul), now, AWK_FX.tantrum, 260); neonArm.tantrums++; awkCount(e, 1); }   // 癇癪玉
    if (!c.id && (neonArm.crackPops & 3) === 0) sfxAt("bomb/boom", x, y, 0.12, 2.4);
    if (--K.left[k] <= 0){ K.live[k] = 0; K.n--; continue; }
    crackAt.x = x; crackAt.y = y;
    const i = mouseFind(crackAt, CRACK_HOP);
    if (i < 0){ K.live[k] = 0; K.n--; continue; }
    K.x[k] = g2w(i % D) + BS / 2; K.y[k] = g2w((i / D) | 0) + BS / 2; K.at[k] = now + CRACK_GAP * 1000;
  }
}

/* ---------- パイプオルガン ---------- */
// オルガンは持ち主のそばを回り、1 秒に hz 回、音の輪を出す。輪は速さ ORGAN_SPEED で ringR まで広がり、輪の縁にふれたブロックに 1 回ずつ当てる (organs のリング)
const organs = {
  x: new Float32Array(ORGAN_MAX), y: new Float32Array(ORGAN_MAX), r: new Float32Array(ORGAN_MAX), max: new Float32Array(ORGAN_MAX), dmg: new Int32Array(ORGAN_MAX),
  own: new Uint8Array(ORGAN_MAX), id: new Uint32Array(ORGAN_MAX), at: new Float64Array(ORGAN_MAX), live: new Uint8Array(ORGAN_MAX), big: new Uint8Array(ORGAN_MAX), n: 0, head: 0, seq: 0,
};
let organSeen = null;   // セルごとに、最後に当てた輪の番号 (同じ輪で 2 度当てない)
function organAdd(c, x, y, max, dmg, at, big){
  const O = organs, k = O.head;
  O.head = (k + 1) % ORGAN_MAX;
  if (!O.live[k]) O.n++;
  O.x[k] = x; O.y[k] = y; O.r[k] = 4; O.max[k] = max; O.dmg[k] = dmg; O.own[k] = c.id; O.id[k] = ++O.seq; O.at[k] = at; O.big[k] = big ? 1 : 0; O.live[k] = 1;
}
function organStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.7) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 12, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  if (!live || c.docked() || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const B = awkOf(e, 2), C = awkOf(e, 3), dmg = weaponDmg(e), R = weaponStat(e, "ringR");
  organAdd(c, b.x, b.y, R, dmg, now, false);
  neonArm.organRings++; b.zapAt = now;
  if (B){ organAdd(c, b.x, b.y, R, awkDmg(dmg, B.mul), now + B.sec * 1000, false); neonArm.organEchoes++; awkCount(e, 2); }   // 残響
  if (C && now >= b.aw[2]){ b.aw[2] = now + C.cd * 1000; organAdd(c, b.x, b.y, R * C.k, awkDmg(dmg, C.mul), now, true); neonArm.organBlasts++; awkCount(e, 3); }   // 大音響
  if (!c.id) sfxAt("gun/prism", b.x, b.y, 0.12, 0.5);
}
function organsStep(dt, now){
  const O = organs;
  if (!O.n) return;
  if (!organSeen) organSeen = new Uint32Array(NCELL);
  const e = EQUIPS.bot_organ, A = awkOf(e, 1);
  for (let k = 0; k < ORGAN_MAX; k++){
    if (!O.live[k] || now < O.at[k]) continue;
    const c = SHIPS[O.own[k]];
    if (!c.live() || c.docked()){ O.live[k] = 0; O.n--; continue; }
    const r = O.r[k] = Math.min(O.max[k], O.r[k] + ORGAN_SPEED * dt), x = O.x[k], y = O.y[k], m = Math.max(8, Math.ceil(r * 6.2832 / (BS * 0.7))), id = O.id[k];
    hitOwn = c.id;
    for (let j = 0; j < m; j++){
      const a = j * 6.2832 / m, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, gx = w2g(px), gy = w2g(py);
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (organSeen[i] === id) continue;
      organSeen[i] = id;
      const cx = g2w(gx) + BS / 2, cy = g2w(gy) + BS / 2;
      if (cutCircle(cx, cy, BS * 0.3, 1, O.dmg[k], now, awkHitO, x, y, e)){
        neonArm.organHits++;
        if (A && Math.random() < A.p){ awkBlast(c, e, cx, cy, A.r, awkDmg(O.dmg[k], A.mul), now, AWK_FX.bass, 260); neonArm.basses++; awkCount(e, 1); }   // 低音
      }
    }
    hitOwn = 0;
    if (r >= O.max[k]){ O.live[k] = 0; O.n--; }
  }
}
/* ---------- ネオン看板砲 ---------- */
// 前の最初のブロックに、ネオン看板の形 (SIGN_SHAPES。5 × 5 マス: 星・ハート・矢印・輪を順に) を押す。形の点ごとに半径 stamp × 0.45 を削る (点の間かくは stamp)
const SIGN_SHAPES = [
  "..#..|.###.|#####|.###.|.#.#.",   // 星
  ".#.#.|#####|#####|.###.|..#..",   // ハート
  "..#..|.###.|#.#.#|..#..|..#..",   // 矢印 (前向き)
  ".###.|#...#|#...#|#...#|.###.",   // 輪
].map(t => { const o = []; t.split("|").forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "#") o.push(x - 2, y - 2); })); return Float32Array.from(o); });
const signs = { x: new Float32Array(SIGN_FX), y: new Float32Array(SIGN_FX), a: new Float32Array(SIGN_FX), s: new Float32Array(SIGN_FX), sh: new Uint8Array(SIGN_FX), at: new Float64Array(SIGN_FX).fill(-1e9), head: 0 };
const signNext = new Uint8Array(SHIP_ID_MAX);   // 船ごとに、次に押す形
// (x, y) を中心に、向き a・点の間かく sp で形 sh を押す。当たった点の数を返す
function signStamp(c, e, x, y, a, sp, sh, dmg, A, now){
  const P = SIGN_SHAPES[sh], ux = Math.cos(a), uy = Math.sin(a), r = sp * 0.45;
  let got = 0;
  hitOwn = c.id;
  for (let j = 0; j < P.length; j += 2){
    const fx = P[j + 1] * -1, fy = P[j];   // (形の上 = 前。横 = 翼の向き)
    const px = x + (ux * fx - uy * fy) * sp, py = y + (uy * fx + ux * fy) * sp;
    if (cutCircle(px, py, r, 1, dmg, now, awkHitO, x, y, e)){ got++; c.work(); }
    if (A && Math.random() < A.p){ awkBlast(c, e, px, py, A.r, awkDmg(dmg, A.mul), now, AWK_FX.blink, 220); neonArm.signBlinks++; awkCount(e, 1); }   // 点滅
  }
  hitOwn = 0;
  const L = signs, k = L.head; L.head = (k + 1) % SIGN_FX;
  L.x[k] = x; L.y[k] = y; L.a[k] = a; L.s[k] = sp; L.sh[k] = sh; L.at[k] = now;
  neonArm.signHits += got;
  return got;
}
// 撃つ (game/gun.js の gunFire から)
function signFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = e.shot.range;
  let hd = -1;
  for (let d = 0; d <= R; d += 5){
    const x = o.x + ux * d, y = o.y + uy * d;
    if (blockAlive(w2g(x), w2g(y))){ hd = d; break; }
    if (crystalTouch(x, y, 0)) break;
  }
  if (hd < 0) return;
  const sp = weaponStat(e, "stamp"), d0 = hd + sp * 2, dmg = weaponDmg(e), sh = signNext[c.id];
  signNext[c.id] = (sh + 1) % SIGN_SHAPES.length;
  const A = c.docked() ? null : awkOf(e, 1), B = c.docked() ? null : awkOf(e, 2);
  signStamp(c, e, o.x + ux * d0, o.y + uy * d0, a, sp, sh, dmg, A, now);
  neonArm.signs++;
  if (B){ const d1 = d0 + sp * B.d; signStamp(c, e, o.x + ux * d1, o.y + uy * d1, a, sp, sh, awkDmg(dmg, B.mul), null, now); neonArm.signTwins++; awkCount(e, 2); }   // 二枚看板: 奥にもう 1 枚
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.25, 1.2);
}
// 大看板 (撃ったときに: neonGunFire から): 大きさ × k の看板
function signGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.bigsign] || c.docked()) return;
  q[NQ.bigsign] = now + C.cd * 1000;
  const o = c.body, a = o.angle, sp = weaponStat(e, "stamp") * C.k, d = 20 + sp * 2.5;
  signStamp(c, e, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, a, sp, signNext[c.id], awkDmg(weaponDmg(e), C.mul), null, now);
  neonArm.bigSigns++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.3 : 0.6, 1.3);
}

/* ---------- 鋼のヨーヨー ---------- */
// 両翼から交互にヨーヨーを投げる。ヨーヨーは前へ reach まで (ブロックに当たればそこで) 伸び、spinT 秒その場で回って YOYO_TICK ごとに半径 yoR を削り、手もとへ戻る。
// ヨーヨーは yoyos (番号 = 船の番号 × 2 + 翼)。st: 0 = 手もと / 1 = 伸びる / 2 = 回る / 3 = 戻る
const yoyos = {
  len: new Float32Array(SHIP_ID_MAX * 2), st: new Uint8Array(SHIP_ID_MAX * 2), t: new Float64Array(SHIP_ID_MAX * 2), tick: new Float64Array(SHIP_ID_MAX * 2), dmg: new Int32Array(SHIP_ID_MAX * 2),
  x: new Float32Array(SHIP_ID_MAX * 2), y: new Float32Array(SHIP_ID_MAX * 2), ox: new Float32Array(SHIP_ID_MAX * 2), oy: new Float32Array(SHIP_ID_MAX * 2), n: 0,
};
const yoyoSide = new Uint8Array(SHIP_ID_MAX);
const yloops = { x: new Float32Array(YLOOP_FX), y: new Float32Array(YLOOP_FX), r: new Float32Array(YLOOP_FX), at: new Float64Array(YLOOP_FX).fill(-1e9), head: 0 };   // 世界一周の輪の絵
// 撃つ (game/gun.js の gunFire から): 手もとにある翼のヨーヨーを投げる
function yoyoFire(c, e, now){
  const Y = yoyos, s0 = yoyoSide[c.id];
  for (let q = 0; q < 2; q++){
    const s = s0 ^ q, k = c.id * 2 + s;
    if (Y.st[k]) continue;
    Y.st[k] = 1; Y.len[k] = 0; Y.dmg[k] = weaponDmg(e); Y.n++;
    yoyoSide[c.id] = s ^ 1;
    neonArm.yoyos++;
    if (!c.id) sfxAt("blade/slice", c.body.x, c.body.y, 0.2, 1.4);
    return;
  }
}
// ヨーヨー k の今の場所 (Y.x / Y.y) を、持ち主の翼と向きから
function yoyoPlace(c, e, k){
  const Y = yoyos, o = gunMuzzle(c, e.muzzles[k & 1]), a = c.body.angle;
  Y.ox[k] = o.x; Y.oy[k] = o.y; Y.x[k] = o.x + Math.cos(a) * Y.len[k]; Y.y[k] = o.y + Math.sin(a) * Y.len[k];
}
function yoyosStep(dt, now){
  const Y = yoyos;
  if (!Y.n) return;
  const e = EQUIPS.yoyo_steel, A = awkOf(e, 1), B = awkOf(e, 2), R = weaponStat(e, "reach");
  for (let k = 0; k < SHIP_ID_MAX * 2; k++){
    if (!Y.st[k]) continue;
    const c = SHIPS[k >> 1];
    if (!c || !c.live() || c.docked()){ Y.st[k] = 0; Y.n--; continue; }
    if (Y.st[k] === 1){   // 伸びる: ブロックに当たるか reach まで
      const l0 = Y.len[k];
      Y.len[k] = Math.min(R, l0 + YOYO_SPEED * dt);
      let hit = false;
      const o = gunMuzzle(c, e.muzzles[k & 1]), ux = Math.cos(c.body.angle), uy = Math.sin(c.body.angle);
      for (let d = l0; d <= Y.len[k]; d += 4){
        const x = o.x + ux * d, y = o.y + uy * d;
        if (blockAlive(w2g(x), w2g(y)) || crystalTouch(x, y, 0)){ Y.len[k] = d; hit = true; break; }
      }
      if (hit || Y.len[k] >= R){ Y.st[k] = 2; Y.t[k] = now; Y.tick[k] = 0; }
    } else if (Y.st[k] === 2){   // 回る: YOYO_TICK ごとに削る
      yoyoPlace(c, e, k);
      if (now >= Y.tick[k]){
        Y.tick[k] = now + YOYO_TICK * 1000;
        hitOwn = c.id;
        if (cutCircle(Y.x[k], Y.y[k], e.yoR, 1, Y.dmg[k], now, awkHitO, Y.ox[k], Y.oy[k], e)){ c.work(); neonArm.yoyoHits++; }
        hitOwn = 0;
        if (A && Math.random() < A.p){ awkBlast(c, e, Y.x[k], Y.y[k], A.r, awkDmg(Y.dmg[k], A.mul), now, AWK_FX.friction, 260); neonArm.frictions++; awkCount(e, 1); }   // 摩擦熱
      }
      if (now - Y.t[k] >= weaponStat(e, "spinT") * 1000){
        Y.st[k] = 3; Y.tick[k] = 0;
        if (B){   // 往復: 引き戻す瞬間に、もうひと削り
          hitOwn = c.id;
          cutCircle(Y.x[k], Y.y[k], e.yoR * 1.2, 1, awkDmg(Y.dmg[k], B.mul), now, awkHitO, Y.ox[k], Y.oy[k], e);
          hitOwn = 0;
          neonArm.yoyoBacks++; awkCount(e, 2);
        }
      }
    } else {   // 戻る
      Y.len[k] -= YOYO_SPEED * 1.3 * dt;
      if (Y.len[k] <= 0){ Y.st[k] = 0; Y.n--; continue; }
      yoyoPlace(c, e, k);
      if (B && now >= Y.tick[k]){   // 往復: 戻りながらも削る
        Y.tick[k] = now + YOYO_TICK * 1000;
        hitOwn = c.id;
        if (cutCircle(Y.x[k], Y.y[k], e.yoR, 1, awkDmg(Y.dmg[k], B.mul), now, awkHitO, Y.ox[k], Y.oy[k], e)){ neonArm.yoyoBacks++; awkCount(e, 2); }
        hitOwn = 0;
      }
    }
    if (Y.st[k] === 1) yoyoPlace(c, e, k);
  }
}
// 世界一周 (撃ったときに: neonGunFire から): ヨーヨーを船のまわりに大きく 1 周振り回す
function yoyoWorld(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.world] || c.docked()) return;
  q[NQ.world] = now + C.cd * 1000;
  const o = c.body, R = weaponStat(e, "reach") * C.k, m = Math.max(12, Math.round(R * 6.2832 / 14)), dmg = awkDmg(weaponDmg(e), C.mul);
  hitOwn = c.id;
  for (let j = 0; j < m; j++){
    const a = j * 6.2832 / m, x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R;
    if (cutCircle(x, y, C.r, 1, dmg, now, awkHitO, o.x, o.y, e)) neonArm.yoyoWorldHits++;
  }
  hitOwn = 0;
  const L = yloops, k = L.head; L.head = (k + 1) % YLOOP_FX;
  L.x[k] = o.x; L.y[k] = o.y; L.r[k] = R; L.at[k] = now;
  neonArm.yoyoWorlds++; awkCount(e, 3);
  sfxAt("blade/slice", o.x, o.y, c.id ? 0.3 : 0.6, 0.6);
}

/* ---------- ドミノの箱 ---------- */
// はじけると、星の地面に沿って左右へドミノが倒れていく (dominos のリング)。DOMINO_GAP 秒ごとに DOMINO_STEP 進み、地面の高さに合わせて上り下りして (DOMINO_CLIMB マスまで)、
// その場の地面を半径 domR 削る。tiles 枚ぶん進むか、段差が高すぎると止まる。倒れた札の絵は dtiles のリング (DOMINO_FX)
const dominos = {
  th: new Float32Array(DOMINO_MAX), rho: new Float32Array(DOMINO_MAX), dir: new Int8Array(DOMINO_MAX), left: new Uint8Array(DOMINO_MAX), at: new Float64Array(DOMINO_MAX),
  dmg: new Int32Array(DOMINO_MAX), r: new Float32Array(DOMINO_MAX), own: new Uint8Array(DOMINO_MAX), live: new Uint8Array(DOMINO_MAX), n: 0, head: 0,
};
const dtiles = { x: new Float32Array(DOMINO_FX), y: new Float32Array(DOMINO_FX), a: new Float32Array(DOMINO_FX), d: new Int8Array(DOMINO_FX), s: new Float32Array(DOMINO_FX), at: new Float64Array(DOMINO_FX).fill(-1e9), head: 0 };
function dominoAdd(c, x, y, dir, n, dmg, r, now){
  const P = dominos, k = P.head;
  P.head = (k + 1) % DOMINO_MAX;
  if (!P.live[k]) P.n++;
  P.th[k] = Math.atan2(y, x); P.rho[k] = Math.hypot(x, y); P.dir[k] = dir; P.left[k] = Math.min(255, n); P.at[k] = now + DOMINO_GAP * 1000;
  P.dmg[k] = dmg; P.r[k] = r; P.own[k] = c.id; P.live[k] = 1;
}
function dominoBoom(c, e, x, y, dmg, now){
  const n = Math.round(weaponStat(e, "tiles")), d = Math.max(1, Math.round(dmg * e.domPct / 100)), th = Math.atan2(y, x), g = dominoGround(th, Math.hypot(x, y), 8);
  if (g < 0) return;   // (近くに地面が無い)
  x = Math.cos(th) * g; y = Math.sin(th) * g;
  dominoAdd(c, x, y, 1, n, d, e.domR, now); dominoAdd(c, x, y, -1, n, d, e.domR, now);
  neonArm.dominoBooms++;
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.domino]){   // 大ドミノ: 大きな札が、遠くまで倒れていく
    q[NQ.domino] = now + C.cd * 1000;
    const m = Math.round(n * C.k), dd = awkDmg(d, C.mul);
    dominoAdd(c, x, y, 1, m, dd, e.domR * C.rk, now); dominoAdd(c, x, y, -1, m, dd, e.domR * C.rk, now);
    neonArm.bigDominos++; awkCount(e, 3);
  }
}
// (th, rho) の地面 (いちばん外のブロックの外側の縁) を探す。見つからなければ -1
function dominoGround(th, rho, climb){
  const ux = Math.cos(th), uy = Math.sin(th);
  let r = rho;
  if (blockAlive(w2g(ux * r), w2g(uy * r))){   // 埋まっている: 外へ
    for (let j = 0; j < climb; j++){ r += BS; if (!blockAlive(w2g(ux * r), w2g(uy * r))) return r - BS * 0.5; }
    return -1;
  }
  for (let j = 0; j < climb; j++){ r -= BS; if (blockAlive(w2g(ux * r), w2g(uy * r))) return r + BS * 0.5; }   // 浮いている: 内へ
  return -1;
}
function dominosStep(now){
  const P = dominos;
  if (!P.n) return;
  const e = EQUIPS.bomb_domino, A = awkOf(e, 1), B = awkOf(e, 2);
  for (let k = 0; k < DOMINO_MAX; k++){
    if (!P.live[k] || now < P.at[k]) continue;
    const c = SHIPS[P.own[k]];
    if (!c || !c.live() || c.docked()){ P.live[k] = 0; P.n--; continue; }
    const th = P.th[k] + P.dir[k] * DOMINO_STEP / Math.max(BS * 4, P.rho[k]), g = dominoGround(th, P.rho[k], DOMINO_CLIMB);
    if (g < 0){ P.live[k] = 0; P.n--; continue; }
    P.th[k] = th; P.rho[k] = g; P.at[k] = now + DOMINO_GAP * 1000;
    const ux = Math.cos(th), uy = Math.sin(th), x = ux * (g - BS * 0.3), y = uy * (g - BS * 0.3), r = P.r[k];
    hitOwn = c.id;
    if (cutCircle(x, y, r, 1, P.dmg[k], now, awkHitO, x - uy * P.dir[k] * 8, y + ux * P.dir[k] * 8, e)) neonArm.dominoHits++;
    if (B && cutCircle(x - ux * r * 1.6, y - uy * r * 1.6, r, 1, awkDmg(P.dmg[k], B.mul), now, awkHitO, x, y, e)){ neonArm.dominoStacks++; awkCount(e, 2); }   // 二段積み: 一段下も
    hitOwn = 0;
    if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(P.dmg[k], A.mul), now, AWK_FX.topple, 240); neonArm.dominoPushes++; awkCount(e, 1); }   // 勢い
    const T = dtiles, f = T.head; T.head = (f + 1) % DOMINO_FX;
    T.x[f] = ux * g; T.y[f] = uy * g; T.a[f] = th; T.d[f] = P.dir[k]; T.s[f] = r / e.domR; T.at[f] = now;
    neonArm.dominos++;
    if (!c.id && (neonArm.dominos & 3) === 0) sfxAt("blade/slice", x, y, 0.1, 2.2);
    if (--P.left[k] <= 0){ P.live[k] = 0; P.n--; }
  }
}

/* ---------- 鬼火のランタン ---------- */
// ランタンは持ち主のそばを回る。鬼火 (wisps。番号 = 船の番号 × 3 + ボットの受け口) は、持ち主の下 (星の中心のほう) wispDeep の所を中心に 8 の字に飛び、
// 地面の中もすり抜けて、1 秒に hz 回、重なったブロックを半径 wispR 削る (埋まったブロックにも当たる)
const wisps = { x: new Float32Array(SHIP_ID_MAX * 3), y: new Float32Array(SHIP_ID_MAX * 3), x2: new Float32Array(SHIP_ID_MAX * 3), y2: new Float32Array(SHIP_ID_MAX * 3), ph: new Float32Array(SHIP_ID_MAX * 3), on: new Uint8Array(SHIP_ID_MAX * 3) };
// 鬼火の場所 (位相 t) を out に
const wispOut = { x: 0, y: 0 };
function wispAt(o, e, t){
  const l = Math.hypot(o.x, o.y) || 1, ux = o.x / l, uy = o.y / l, R = weaponStat(e, "wispSpan"), cx = o.x - ux * e.wispDeep, cy = o.y - uy * e.wispDeep;
  const s = Math.sin(t) * R, h = Math.sin(t * 2) * R * 0.35;   // (横へ s・縦へ h の 8 の字)
  wispOut.x = cx - uy * s + ux * h; wispOut.y = cy + ux * s + uy * h;
  return wispOut;
}
function wispStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 - 12, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  const W = wisps, s = c.id * 3 + b.k, B = awkOf(e, 2);
  W.ph[s] = (W.ph[s] + dt * e.wispSpin) % (Math.PI * 2); W.on[s] = live && !c.docked() ? 1 : 0;
  let p = wispAt(o, e, W.ph[s] + b.k * 2.1); W.x[s] = p.x; W.y[s] = p.y;
  if (B){ p = wispAt(o, e, W.ph[s] + b.k * 2.1 + Math.PI); W.x2[s] = p.x; W.y2[s] = p.y; }
  if (!W.on[s] || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const A = awkOf(e, 1), C = awkOf(e, 3), dmg = weaponDmg(e), x = W.x[s], y = W.y[s];
  hitOwn = c.id;
  if (cutCircle(x, y, e.wispR, 1, dmg, now, awkHitO, b.x, b.y, e)){ neonArm.wispHits++; b.zapAt = now; }
  if (B && cutCircle(W.x2[s], W.y2[s], e.wispR, 1, awkDmg(dmg, B.mul), now, awkHitO, b.x, b.y, e)){ neonArm.wispTwins++; awkCount(e, 2); }   // 二つ火
  hitOwn = 0;
  neonArm.wispBurns++;
  if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.foxfire, 300); neonArm.foxfires++; awkCount(e, 1); }   // 狐火
  if (C && now >= b.aw[2]){   // 百鬼夜行: まわりへ鬼火が n 個飛び散り、地面をすり抜けて削る
    b.aw[2] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul);
    for (let j = 0; j < m; j++) awkShotAdd(c, e, x, y, j * 6.2832 / m + Math.random() * 0.3, C.speed, C.range, C.r, dd, C.pierce, AWK_FX.wispfly, false, AWK_END.none, 0, 0, 0);
    neonArm.wispParades++; awkCount(e, 3);
  }
}

/* ---------- レールガン ---------- */
// 機首から、まっすぐな光の線を長さ rail まで一瞬で撃つ。線はブロックを貫き、RAIL_STEP ごとに半径 railR を削る。線の光は rails (RAIL_FX のリング)
const rails = { x0: new Float32Array(RAIL_FX), y0: new Float32Array(RAIL_FX), x1: new Float32Array(RAIL_FX), y1: new Float32Array(RAIL_FX), w: new Float32Array(RAIL_FX), big: new Uint8Array(RAIL_FX), at: new Float64Array(RAIL_FX).fill(-1e9), head: 0 };
const railSide = new Uint8Array(SHIP_ID_MAX);   // 二条: 次にずらす側
// (x0, y0) から向き a に長さ len の線を撃つ。削れた点の数を返す
function railLine(c, e, x0, y0, a, len, r, dmg, A, big, now){
  const ux = Math.cos(a), uy = Math.sin(a), n = Math.max(1, Math.floor(len / RAIL_STEP));
  let got = 0;
  hitOwn = c.id;
  for (let j = 1; j <= n; j++){
    const x = x0 + ux * j * RAIL_STEP, y = y0 + uy * j * RAIL_STEP;
    if (cutCircle(x, y, r, 1, dmg, now, awkHitO, x0, y0, e)){
      got++;
      if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.groove, 240); neonArm.railBurns++; awkCount(e, 1); }   // 焼け溝
    }
  }
  hitOwn = 0;
  const L = rails, k = L.head; L.head = (k + 1) % RAIL_FX;
  L.x0[k] = x0; L.y0[k] = y0; L.x1[k] = x0 + ux * n * RAIL_STEP; L.y1[k] = y0 + uy * n * RAIL_STEP; L.w[k] = r; L.big[k] = big ? 1 : 0; L.at[k] = now;
  if (got) c.work();
  return got;
}
// 撃つ (game/gun.js の gunFire から)
function railFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, len = weaponStat(e, "rail"), dmg = weaponDmg(e);
  const A = c.docked() ? null : awkOf(e, 1), B = c.docked() ? null : awkOf(e, 2);
  neonArm.railHits += railLine(c, e, o.x, o.y, a, len, e.railR, dmg, A, false, now);
  neonArm.rails++;
  if (B){   // 二条: 横にずらして、もう 1 本
    const s = railSide[c.id] ? 1 : -1, off = e.railR * B.d;
    railSide[c.id] ^= 1;
    if (railLine(c, e, o.x - Math.sin(a) * off * s, o.y + Math.cos(a) * off * s, a, len, e.railR, awkDmg(dmg, B.mul), null, false, now)) neonArm.railTwins++;
    awkCount(e, 2);
  }
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.3, 0.7);
}
// 惑星貫通 (撃ったときに: neonGunFire から): 長さ × k・半径 r の太い線
function railGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.rail] || c.docked()) return;
  q[NQ.rail] = now + C.cd * 1000;
  const o = gunMuzzle(c, e.muzzles[0]);
  neonArm.bigRailHits += railLine(c, e, o.x, o.y, c.body.angle, weaponStat(e, "rail") * C.k, C.r, awkDmg(weaponDmg(e), C.mul), null, true, now);
  neonArm.bigRails++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.3 : 0.6, 1.6);
}

/* ---------- 鋼の投網 ---------- */
// 両翼から交互に網 (nets。NET_MAX のリング) を投げる。網は前へ NET_SPEED で飛びながら幅 netW まで広がり、網の前の縁がむき出しのブロックに触れたら、
// 網の幅いっぱい (飛ぶ向きに直角) に NET_STEP ごとに半径 netR を削って消える。届かなければ shot.range で消える。削った跡の光は netfx
const nets = {
  x: new Float32Array(NET_MAX), y: new Float32Array(NET_MAX), a: new Float32Array(NET_MAX), d: new Float32Array(NET_MAX), w: new Float32Array(NET_MAX),
  dmg: new Int32Array(NET_MAX), own: new Uint8Array(NET_MAX), live: new Uint8Array(NET_MAX), n: 0, head: 0,
};
const netfx = { x: new Float32Array(NETFX_MAX), y: new Float32Array(NETFX_MAX), a: new Float32Array(NETFX_MAX), w: new Float32Array(NETFX_MAX), at: new Float64Array(NETFX_MAX).fill(-1e9), head: 0 };
const netSide = new Uint8Array(SHIP_ID_MAX);
// (x, y) を真ん中に、向き a に直角な幅 w の線を削る。削れた点の数を返す
function netCut(c, e, x, y, a, w, dmg, A, now){
  const px = -Math.sin(a), py = Math.cos(a), m = Math.max(1, Math.floor(w * 0.5 / NET_STEP)), r = e.netR;
  let got = 0;
  hitOwn = c.id;
  for (let j = -m; j <= m; j++){
    const qx = x + px * j * NET_STEP, qy = y + py * j * NET_STEP;
    if (cutCircle(qx, qy, r, 1, dmg, now, awkHitO, x, y, e)){
      got++;
      if (A && Math.random() < A.p){ awkBlast(c, e, qx, qy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.knot, 220); neonArm.netKnots++; awkCount(e, 1); }   // 網の目
    }
  }
  hitOwn = 0;
  const L = netfx, k = L.head; L.head = (k + 1) % NETFX_MAX;
  L.x[k] = x; L.y[k] = y; L.a[k] = a; L.w[k] = m * NET_STEP * 2; L.at[k] = now;
  if (got) c.work();
  return got;
}
// 撃つ (game/gun.js の gunFire から)
function netFire(c, e, now){
  const s = netSide[c.id], o = gunMuzzle(c, e.muzzles[s]), L = nets, k = L.head;
  netSide[c.id] = s ^ 1; L.head = (k + 1) % NET_MAX;
  if (!L.live[k]) L.n++;
  L.live[k] = 1; L.x[k] = o.x; L.y[k] = o.y; L.a[k] = c.body.angle; L.d[k] = 0; L.w[k] = 0; L.dmg[k] = weaponDmg(e); L.own[k] = c.id;
  neonArm.nets++;
  if (!c.id) sfxAt("blade/slice", o.x, o.y, 0.2, 0.8);
}
function netsStep(dt, now){
  const L = nets;
  if (!L.n) return;
  const e = EQUIPS.net_iron, A = awkOf(e, 1), B = awkOf(e, 2), W = weaponStat(e, "netW"), R = e.shot.range;
  for (let k = 0; k < NET_MAX; k++){
    if (!L.live[k]) continue;
    const c = SHIPS[L.own[k]];
    if (!c || !c.live() || c.docked()){ L.live[k] = 0; L.n--; continue; }
    const a = L.a[k], ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, d0 = L.d[k];
    L.d[k] = Math.min(R, d0 + NET_SPEED * dt);
    let hit = false;
    for (let d = d0; d <= L.d[k] && !hit; d += 4){
      const w = W * Math.min(1, 0.3 + d / (R * 0.35)), cx = L.x[k] + ux * d, cy = L.y[k] + uy * d;
      L.w[k] = w;
      for (let s = -1; s <= 1; s++){
        const x = cx + px * w * 0.5 * s, y = cy + py * w * 0.5 * s;
        if (blockAlive(w2g(x), w2g(y))){ hit = true; L.d[k] = d; break; }
      }
    }
    if (hit){
      const d = L.d[k] + NET_STEP * 0.5, cx = L.x[k] + ux * d, cy = L.y[k] + uy * d;
      neonArm.netHits += netCut(c, e, cx, cy, a, L.w[k], L.dmg[k], A, now);
      if (B){   // 二重網: 少し奥にもう一度
        if (netCut(c, e, cx + ux * B.d, cy + uy * B.d, a, L.w[k], awkDmg(L.dmg[k], B.mul), null, now)) neonArm.netTwins++;
        awkCount(e, 2);
      }
      L.live[k] = 0; L.n--;
    } else if (L.d[k] >= R){ L.live[k] = 0; L.n--; }
  }
}
// 大漁網 (撃ったときに: neonGunFire から): 船の前に、幅 × k の大きな網
function netGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.net] || c.docked()) return;
  q[NQ.net] = now + C.cd * 1000;
  const o = c.body, a = o.angle, d = C.d;
  neonArm.bigNetHits += netCut(c, e, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, a, weaponStat(e, "netW") * C.k, awkDmg(weaponDmg(e), C.mul), null, now);
  neonArm.bigNets++; awkCount(e, 3);
  sfxAt("blade/slice", o.x, o.y, c.id ? 0.3 : 0.6, 0.5);
}

/* ---------- 鉄の錨 ---------- */
// はじけた所から、錨 (anchors。ANCHOR_MAX のリング) が星の中心へ向かって沈んでいく。ANCHOR_GAP 秒ごとに ANCHOR_STEP 沈み、
// その場を半径 anchorR 削る (威力 × anchorPct %)。sink の深さまで沈むと、底で半径 × ANCHOR_END をもう一度削って止まる
const anchors = {
  x: new Float32Array(ANCHOR_MAX), y: new Float32Array(ANCHOR_MAX), sx: new Float32Array(ANCHOR_MAX), sy: new Float32Array(ANCHOR_MAX), ux: new Float32Array(ANCHOR_MAX), uy: new Float32Array(ANCHOR_MAX),
  left: new Float32Array(ANCHOR_MAX), at: new Float64Array(ANCHOR_MAX), dmg: new Int32Array(ANCHOR_MAX), r: new Float32Array(ANCHOR_MAX), big: new Uint8Array(ANCHOR_MAX),
  own: new Uint8Array(ANCHOR_MAX), live: new Uint8Array(ANCHOR_MAX), n: 0, head: 0,
};
function anchorAdd(c, x, y, ux, uy, len, dmg, r, big, now){
  const P = anchors, k = P.head;
  P.head = (k + 1) % ANCHOR_MAX;
  if (!P.live[k]) P.n++;
  P.x[k] = P.sx[k] = x; P.y[k] = P.sy[k] = y; P.ux[k] = ux; P.uy[k] = uy; P.left[k] = len; P.at[k] = now + ANCHOR_GAP * 1000;
  P.dmg[k] = dmg; P.r[k] = r; P.big[k] = big ? 1 : 0; P.own[k] = c.id; P.live[k] = 1;
}
function anchorBoom(c, e, x, y, dmg, now){
  const l = Math.hypot(x, y) || 1, ux = -x / l, uy = -y / l, len = weaponStat(e, "sink"), d = Math.max(1, Math.round(dmg * e.anchorPct / 100));
  anchorAdd(c, x, y, ux, uy, len, d, e.anchorR, false, now);
  neonArm.anchorBooms++;
  const B = awkOf(e, 2);
  if (B){   // 二本錨: 横にもう 1 本
    const off = e.anchorR * B.d;
    anchorAdd(c, x - uy * off, y + ux * off, ux, uy, len, awkDmg(d, B.mul), e.anchorR, false, now);
    neonArm.anchorTwins++; awkCount(e, 2);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.anchor]){   // 大錨: 大きな錨が深く沈む
    q[NQ.anchor] = now + C.cd * 1000;
    anchorAdd(c, x, y, ux, uy, len * C.k, awkDmg(d, C.mul), e.anchorR * C.rk, true, now);
    neonArm.bigAnchors++; awkCount(e, 3);
  }
}
function anchorsStep(now){
  const P = anchors;
  if (!P.n) return;
  const e = EQUIPS.bomb_anchor, A = awkOf(e, 1);
  for (let k = 0; k < ANCHOR_MAX; k++){
    if (!P.live[k] || now < P.at[k]) continue;
    const c = SHIPS[P.own[k]];
    if (!c || !c.live() || c.docked()){ P.live[k] = 0; P.n--; continue; }
    const step = Math.min(ANCHOR_STEP, P.left[k]);
    P.x[k] += P.ux[k] * step; P.y[k] += P.uy[k] * step; P.left[k] -= step; P.at[k] = now + ANCHOR_GAP * 1000;
    const x = P.x[k], y = P.y[k], r = P.r[k];
    hitOwn = c.id;
    if (cutCircle(x, y, r, 1, P.dmg[k], now, awkHitO, x - P.ux[k] * 8, y - P.uy[k] * 8, e)) neonArm.anchorHits++;
    hitOwn = 0;
    neonArm.anchorSteps++;
    if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(P.dmg[k], A.mul), now, AWK_FX.sinkpop, 240); neonArm.anchorChains++; awkCount(e, 1); }   // 錨鎖
    if (P.left[k] <= 0){   // 底: もう一度大きく
      hitOwn = c.id;
      if (cutCircle(x, y, r * ANCHOR_END, 1, P.dmg[k] * 2, now, awkHitO, x - P.ux[k] * 8, y - P.uy[k] * 8, e)) neonArm.anchorEnds++;
      hitOwn = 0;
      P.live[k] = 0; P.n--;
      if (!c.id) sfxAt("bomb/boom", x, y, 0.2, 0.7);
    }
  }
}

/* ---------- ネオンクラゲ ---------- */
// クラゲは持ち主のそばをふわふわ回り、1 秒に hz 回、星の中心のほうへ tent 本の触手をのばす (長さ tentL)。触手は TENT_STEP ごとに半径 tentR を刺す
// (触手の通り道のむき出しのブロックも、埋まったブロックも刺す)。刺した時刻は b.zapAt (絵で触手を光らせる)
function jellyTent(c, e, x, y, a, len, dmg, A, now){
  const ux = Math.cos(a), uy = Math.sin(a);
  let got = 0;
  for (let d = TENT_STEP; d <= len; d += TENT_STEP){
    const px = x + ux * d, py = y + uy * d;
    if (cutCircle(px, py, e.tentR, 1, dmg, now, awkHitO, x, y, e)){
      got++;
      if (A && Math.random() < A.p){ awkBlast(c, e, px, py, A.r, awkDmg(dmg, A.mul), now, AWK_FX.sting, 220); neonArm.jellyShocks++; awkCount(e, 1); }   // しびれ
    }
  }
  return got;
}
function jellyStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.7) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.8 + Math.sin(now / 400 + b.k) * 4, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  if (!live || c.docked() || now < b.aw[0]) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), dmg = weaponDmg(e), L = weaponStat(e, "tentL"), a0 = Math.atan2(-b.y, -b.x), n = e.tent;
  let got = 0;
  hitOwn = c.id;
  for (let j = 0; j < n; j++) got += jellyTent(c, e, b.x, b.y, a0 + (j - (n - 1) * 0.5) * TENT_SPREAD, L, dmg, A, now);
  if (B){   // 絡む触手: 外側にもう 2 本
    const w = (n + 1) * 0.5 * TENT_SPREAD;
    if (jellyTent(c, e, b.x, b.y, a0 - w, L, awkDmg(dmg, B.mul), null, now) + jellyTent(c, e, b.x, b.y, a0 + w, L, awkDmg(dmg, B.mul), null, now)) neonArm.jellyExtra++;
    awkCount(e, 2);
  }
  if (C && now >= b.aw[2]){   // 大クラゲ: 触手が全方位へ
    b.aw[2] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul);
    for (let j = 0; j < m; j++) neonArm.bigJellyHits += jellyTent(c, e, b.x, b.y, a0 + j * 6.2832 / m, L * C.k, dd, null, now);
    neonArm.bigJellies++; awkCount(e, 3); b.bigAt = now;
  }
  hitOwn = 0;
  neonArm.jellyStings++; neonArm.jellyHits += got;
  b.zapAt = now;
}

/* ---------- 枝分かれ砲 ---------- */
// 機首から枝の弾 (twigs。TWIG_MAX のリング) を撃つ。弾は TWIG_SPEED で飛び、seg 進むごとに左右へ TWIG_ANG ずつ開いて 2 つに分かれる (TWIG_GEN 代まで)。
// 分かれる前の枝はブロックを突き抜けながら TWIG_CUT ごとに半径 twigR を削り、最後の代の枝はブロックに触れたら削って消える。分かれた所から今の所までの線が枝 (描くのは drawNeonTwigs)
const twigs = {
  x: new Float32Array(TWIG_MAX), y: new Float32Array(TWIG_MAX), sx: new Float32Array(TWIG_MAX), sy: new Float32Array(TWIG_MAX), a: new Float32Array(TWIG_MAX),
  go: new Float32Array(TWIG_MAX), all: new Float32Array(TWIG_MAX), cut: new Float32Array(TWIG_MAX), gen: new Uint8Array(TWIG_MAX), big: new Uint8Array(TWIG_MAX), dmg: new Int32Array(TWIG_MAX),
  own: new Uint8Array(TWIG_MAX), live: new Uint8Array(TWIG_MAX), n: 0, head: 0,
};
function twigAdd(c, x, y, a, gen, all, dmg, big){
  const T = twigs, k = T.head;
  T.head = (k + 1) % TWIG_MAX;
  if (!T.live[k]) T.n++;
  T.x[k] = T.sx[k] = x; T.y[k] = T.sy[k] = y; T.a[k] = a; T.go[k] = 0; T.all[k] = all; T.cut[k] = 0; T.gen[k] = gen; T.big[k] = big ? 1 : 0; T.dmg[k] = dmg; T.own[k] = c.id; T.live[k] = 1;
}
// 撃つ (game/gun.js の gunFire から)
function twigFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]);
  twigAdd(c, o.x, o.y, c.body.angle, 0, 0, weaponDmg(e), false);
  neonArm.twigShots++;
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.2, 1.3);
}
// 大樹 (撃ったときに: neonGunFire から): 太い幹が、ふだんより 2 代多く分かれる
function twigGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.twig] || c.docked()) return;
  q[NQ.twig] = now + C.cd * 1000;
  const o = gunMuzzle(c, e.muzzles[0]);
  twigAdd(c, o.x, o.y, c.body.angle, 0, 0, awkDmg(weaponDmg(e), C.mul), true);
  neonArm.bigTwigs++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.25 : 0.5, 1.4);
}
function twigsStep(dt, now){
  const T = twigs;
  if (!T.n) return;
  const e = EQUIPS.gun_twig, seg = weaponStat(e, "seg"), A = awkOf(e, 1), B = awkOf(e, 2), C = awkOf(e, 3), R = e.shot.range * 3;
  for (let k = 0; k < TWIG_MAX; k++){
    if (!T.live[k]) continue;
    const c = SHIPS[T.own[k]];
    if (!c || !c.live() || c.docked()){ T.live[k] = 0; T.n--; continue; }
    const big = T.big[k], gmax = TWIG_GEN + (big ? (B ? 1 : 2) : 0), r = big && C ? C.r : e.twigR, ux = Math.cos(T.a[k]), uy = Math.sin(T.a[k]);
    let move = TWIG_SPEED * dt, dead = false;
    while (move > 0 && !dead){
      const s = Math.min(4, move);
      move -= s; T.x[k] += ux * s; T.y[k] += uy * s; T.go[k] += s; T.all[k] += s;
      if (T.gen[k] < gmax && blockAlive(w2g(T.x[k]), w2g(T.y[k]))){   // 分かれる前の枝: 突き抜けながら削る
        if (T.go[k] - T.cut[k] >= TWIG_CUT || !T.cut[k]){
          T.cut[k] = T.go[k];
          hitOwn = c.id;
          if (cutCircle(T.x[k], T.y[k], r, 1, T.dmg[k], now, awkHitO, T.x[k] - ux * 6, T.y[k] - uy * 6, e)){ c.work(); if (big) neonArm.bigTwigHits++; else neonArm.twigHits++; }
          hitOwn = 0;
        }
      }
      if (T.gen[k] >= gmax && blockAlive(w2g(T.x[k]), w2g(T.y[k]))){   // 最後の代の枝が触れた: 削って消える
        const x = T.x[k], y = T.y[k], d = T.dmg[k];
        hitOwn = c.id;
        if (cutCircle(x, y, r, 1, d, now, awkHitO, x - ux * 6, y - uy * 6, e)){ c.work(); if (big) neonArm.bigTwigHits++; else neonArm.twigHits++; }
        hitOwn = 0;
        if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(d, A.mul), now, AWK_FX.bloom, 260); neonArm.twigBlooms++; awkCount(e, 1); }   // 枝咲き
        dead = true;
      } else if (T.all[k] >= R) dead = true;
      else if (T.go[k] >= seg && T.gen[k] < gmax){   // 分かれる (三叉なら真ん中にも 1 本)
        const x = T.x[k], y = T.y[k], a = T.a[k], g = T.gen[k] + 1, all = T.all[k], d = T.dmg[k];
        T.live[k] = 0; T.n--;
        twigAdd(c, x, y, a - TWIG_ANG, g, all, d, big); twigAdd(c, x, y, a + TWIG_ANG, g, all, d, big);
        if (B){ twigAdd(c, x, y, a, g, all, awkDmg(d, B.mul), big); neonArm.twigTriples++; awkCount(e, 2); }
        neonArm.twigSplits++;
        break;
      }
    }
    if (dead && T.live[k]){ T.live[k] = 0; T.n--; }
  }
}

/* ---------- 縫い針 ---------- */
// 両翼から交互に、count 本の針を扇に撃つ (すぐ届く)。最初に触れたむき出しのブロックを半径 PIN_HIT 削り、その場所に針が刺さる (pins。PIN_MAX のリング)。
// 刺さった所のそば (PIN_NEAR) に針がたまり、pins 本になると、その場で半径 pinR がはじける (威力 × pinPct %)。刺さった針は PIN_LIFE 秒で抜ける
const pins = { x: new Float32Array(PIN_MAX), y: new Float32Array(PIN_MAX), a: new Float32Array(PIN_MAX), cnt: new Uint8Array(PIN_MAX), at: new Float64Array(PIN_MAX), dmg: new Int32Array(PIN_MAX), own: new Uint8Array(PIN_MAX), live: new Uint8Array(PIN_MAX), n: 0, head: 0 };
const pinfx = { x0: new Float32Array(PINFX_MAX), y0: new Float32Array(PINFX_MAX), x1: new Float32Array(PINFX_MAX), y1: new Float32Array(PINFX_MAX), at: new Float64Array(PINFX_MAX).fill(-1e9), head: 0 };
const pinSide = new Uint8Array(SHIP_ID_MAX);
// 刺さった所 k がはじける
function pinBurst(c, e, k, dmg, now){
  const P = pins, x = P.x[k], y = P.y[k];
  P.live[k] = 0; P.n--;
  hitOwn = c.id;
  if (cutCircle(x, y, e.pinR, 1, Math.max(1, Math.round(dmg * e.pinPct / 100)), now, awkHitO, x, y, e)) c.work();
  hitOwn = 0;
  awkFxAdd(AWK_FX.stitch, x, y, e.pinR, now, 220, e);
  neonArm.pinBursts++;
}
// 針を 1 本、(x, y) から向き a へ。len まで。刺さったら true
function pinShoot(c, e, x, y, a, len, dmg, back, now){
  const ux = Math.cos(a), uy = Math.sin(a);
  for (let d = 4; d <= len; d += 4){
    const px = x + ux * d, py = y + uy * d;
    if (!blockAlive(w2g(px), w2g(py))) continue;
    hitOwn = c.id;
    if (cutCircle(px, py, PIN_HIT, 1, dmg, now, awkHitO, x, y, e)) c.work();
    hitOwn = 0;
    const F = pinfx, f = F.head; F.head = (f + 1) % PINFX_MAX;
    F.x0[f] = px - ux * Math.min(d, 18); F.y0[f] = py - uy * Math.min(d, 18); F.x1[f] = px; F.y1[f] = py; F.at[f] = now;
    pinStick(c, e, px, py, a, dmg, now);
    if (back){ pinStick(c, e, px + ux * back, py + uy * back, a, dmg, now); neonArm.pinBacks++; }   // 返し針: 奥にも 1 本
    return true;
  }
  return false;
}
// (x, y) に針を 1 本刺す。そばに刺さっている所があれば足し、pins 本たまればはじける
function pinStick(c, e, x, y, a, dmg, now){
  const P = pins, need = e.pins;
  let k = -1;
  for (let j = 0; j < PIN_MAX; j++){
    if (!P.live[j] || P.own[j] !== c.id) continue;
    const dx = P.x[j] - x, dy = P.y[j] - y;
    if (dx * dx + dy * dy < PIN_NEAR * PIN_NEAR){ k = j; break; }
  }
  if (k < 0){
    k = P.head; P.head = (k + 1) % PIN_MAX;
    if (!P.live[k]) P.n++;
    P.x[k] = x; P.y[k] = y; P.a[k] = a; P.cnt[k] = 0; P.own[k] = c.id; P.live[k] = 1;
  }
  P.dmg[k] = P.cnt[k] ? Math.max(P.dmg[k], dmg) : dmg; P.cnt[k]++; P.at[k] = now;
  if (P.cnt[k] < need) return;
  pinBurst(c, e, k, P.dmg[k], now);
  const A = awkOf(e, 1);
  if (!A) return;
  // 糸引き: いちばん近い、ほかの刺さった所も (糸でつながって) はじける
  let best = -1, bd = A.r * A.r;
  for (let j = 0; j < PIN_MAX; j++){
    if (!P.live[j] || P.own[j] !== c.id) continue;
    const dx = P.x[j] - x, dy = P.y[j] - y, d2 = dx * dx + dy * dy;
    if (d2 < bd){ bd = d2; best = j; }
  }
  if (best < 0) return;
  awkArcAdd(0, x, y, P.x[best], P.y[best], now);
  pinBurst(c, e, best, awkDmg(P.dmg[best], A.mul), now);
  neonArm.pinLinks++; awkCount(e, 1);
}
// 撃つ (game/gun.js の gunFire から)
function pinFire(c, e, now){
  const s = pinSide[c.id], o = gunMuzzle(c, e.muzzles[s]), n = Math.round(weaponStat(e, "count")), a0 = c.body.angle, dmg = weaponDmg(e), B = c.docked() ? null : awkOf(e, 2);
  pinSide[c.id] = s ^ 1;
  for (let j = 0; j < n; j++){
    const a = a0 + (n > 1 ? (j / (n - 1) - 0.5) * PIN_FAN : 0) + (Math.random() - 0.5) * 0.04;
    if (pinShoot(c, e, o.x, o.y, a, e.shot.range, dmg, B ? B.d : 0, now)) neonArm.pinHits++;
  }
  if (B) awkCount(e, 2);
  neonArm.pinShots++;
  if (!c.id) sfxAt("blade/slice", o.x, o.y, 0.12, 1.6);
}
// 千本針 (撃ったときに: neonGunFire から): 扇いっぱいに n 本、長さ × k
function pinGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.pin] || c.docked()) return;
  q[NQ.pin] = now + C.cd * 1000;
  const o = c.body, m = Math.round(C.n), dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < m; j++) if (pinShoot(c, e, o.x, o.y, o.angle + (j / (m - 1) - 0.5) * C.fan, e.shot.range * C.k, dmg, 0, now)) neonArm.bigPinHits++;
  neonArm.bigPins++; awkCount(e, 3);
  sfxAt("blade/slice", o.x, o.y, c.id ? 0.25 : 0.5, 0.8);
}
// 刺さった針は PIN_LIFE 秒で抜ける
function pinsStep(now){
  const P = pins;
  if (!P.n) return;
  for (let k = 0; k < PIN_MAX; k++) if (P.live[k] && now - P.at[k] > PIN_LIFE * 1000){ P.live[k] = 0; P.n--; }
}

/* ---------- 霧の渦玉 ---------- */
// はじけた所に渦 (vorts。VORT_MAX のリング) が巻く。渦の輪は半径 vortexR から VORT_GAP 秒ごとに 1 段ずつ縮み (VORT_STEPS 段で中心へ)、
// 輪の上に VORT_PT ごとに並んだ点で半径 VORT_HIT を削る (威力 × vortexPct %)。段ごとに点の並びが回るので、渦巻きの形に削れる
const vorts = {
  x: new Float32Array(VORT_MAX), y: new Float32Array(VORT_MAX), R: new Float32Array(VORT_MAX), rot: new Float32Array(VORT_MAX), at: new Float64Array(VORT_MAX),
  step: new Uint8Array(VORT_MAX), dmg: new Int32Array(VORT_MAX), big: new Uint8Array(VORT_MAX), own: new Uint8Array(VORT_MAX), live: new Uint8Array(VORT_MAX), n: 0, head: 0,
};
function vortAdd(c, x, y, R, dmg, big, now){
  const V = vorts, k = V.head;
  V.head = (k + 1) % VORT_MAX;
  if (!V.live[k]) V.n++;
  V.x[k] = x; V.y[k] = y; V.R[k] = R; V.rot[k] = Math.random() * 6.283; V.at[k] = now; V.step[k] = 0;
  V.dmg[k] = dmg; V.big[k] = big ? 1 : 0; V.own[k] = c.id; V.live[k] = 1;
}
function vortexBoom(c, e, x, y, dmg, now){
  const R = weaponStat(e, "vortexR"), d = Math.max(1, Math.round(dmg * e.vortexPct / 100));
  vortAdd(c, x, y, R, d, false, now);
  neonArm.vortexBooms++;
  const B = awkOf(e, 2);
  if (B){ vortAdd(c, x, y, R * B.k, awkDmg(d, B.mul), false, now + VORT_GAP * 500); neonArm.vortexTwins++; awkCount(e, 2); }   // 二重渦: 内側にもう 1 つ
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.vortex]){   // 大渦潮: 大きな渦
    q[NQ.vortex] = now + C.cd * 1000;
    vortAdd(c, x, y, R * C.k, awkDmg(d, C.mul), true, now);
    neonArm.bigVortexes++; awkCount(e, 3);
  }
}
function vortsStep(now){
  const V = vorts;
  if (!V.n) return;
  const e = EQUIPS.bomb_vortex, A = awkOf(e, 1);
  for (let k = 0; k < VORT_MAX; k++){
    if (!V.live[k] || now < V.at[k]) continue;
    const c = SHIPS[V.own[k]];
    if (!c || !c.live() || c.docked()){ V.live[k] = 0; V.n--; continue; }
    V.at[k] = now + VORT_GAP * 1000;
    const s = V.step[k]++, x = V.x[k], y = V.y[k], r = V.R[k] * (1 - s / VORT_STEPS), m = Math.min(48, Math.max(1, Math.ceil(r * 6.283 / VORT_PT)));
    V.rot[k] += 0.55;
    let got = 0;
    hitOwn = c.id;
    for (let j = 0; j < m; j++){
      const a = V.rot[k] + j * 6.283 / m, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (cutCircle(px, py, VORT_HIT, 1, V.dmg[k], now, awkHitO, x, y, e)) got++;
    }
    hitOwn = 0;
    if (got){ c.work(); neonArm.vortexHits += got; if (V.big[k]) neonArm.bigVortexHits += got; }
    neonArm.vortexSteps++;
    if (s >= VORT_STEPS){   // 中心に着いた
      V.live[k] = 0; V.n--;
      if (A){ awkBlast(c, e, x, y, A.r * (V.big[k] ? 1.6 : 1), awkDmg(V.dmg[k], A.mul), now, AWK_FX.swirl, 300); neonArm.vortexCores++; awkCount(e, 1); }   // 渦の芯
    }
  }
}

/* ---------- 鏡の人形 ---------- */
// 人形は持ち主のそばを回り、1 秒に hz 回、持ち主のまわり range のむき出しのブロックを 1 つ選んで半径 mirHit を叩く。
// 同時に、持ち主の向きの線で左右に映した所も叩く (掘り進む穴の両側の壁が同じように削れる)。叩いた 2 点は b.mx / b.my (絵で光の線)
function mirrorHit(c, e, x, y, r, dmg, now, o){
  return cutCircle(x, y, r, 1, dmg, now, awkHitO, o.x, o.y, e) ? 1 : 0;
}
function mirrorStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 1.3) % (Math.PI * 2);
  const tx = o.x + Math.cos(b.orbit + b.k * 2.1) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit + b.k * 2.1) * BOT_ORBIT_R * 0.7 - 8, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * 1.5 * dt / l); b.x += dx * k; b.y += dy * k; }
  b.face = Math.cos(b.orbit) > 0 ? -1 : 1;
  if (!live || c.docked() || now < b.aw[0]) return;
  const i = mouseFind(o, e.range);
  if (i < 0){ b.aw[0] = now + 200; return; }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const dmg = weaponDmg(e), R = weaponStat(e, "mirHit"), px = g2w(i % D) + BS / 2, py = g2w((i / D) | 0) + BS / 2;
  const ux = Math.cos(o.angle), uy = Math.sin(o.angle), vx = px - o.x, vy = py - o.y, al = vx * ux + vy * uy, pe = -vx * uy + vy * ux;
  const mx = o.x + al * ux + pe * uy, my = o.y + al * uy - pe * ux;
  let got = 0;
  hitOwn = c.id;
  got += mirrorHit(c, e, px, py, R, dmg, now, o);
  const mg = mirrorHit(c, e, mx, my, R, dmg, now, o);
  got += mg; neonArm.mirrorTwins += mg;
  const B = awkOf(e, 2);
  if (B){   // 万華鏡: 持ち主のまわりに 90° 回した 2 か所も
    const d2 = awkDmg(dmg, B.mul);
    neonArm.kaleidos += mirrorHit(c, e, o.x - vy, o.y + vx, R, d2, now, o) + mirrorHit(c, e, o.x + vy, o.y - vx, R, d2, now, o);
    awkCount(e, 2);
  }
  hitOwn = 0;
  neonArm.mirrorShots++; neonArm.mirrorHits += got;
  b.mx[0] = px; b.my[0] = py; b.mx[1] = mx; b.my[1] = my; b.zapAt = now;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){ awkBlast(c, e, o.x * 2 - px, o.y * 2 - py, A.r, awkDmg(dmg, A.mul), now, AWK_FX.mirror, 260); neonArm.mirrorBacks++; awkCount(e, 1); }   // 合わせ鏡: 真後ろに映した所
  const C = awkOf(e, 3);
  if (C && now >= b.aw[2]){   // 鏡の間: 持ち主のまわりぐるりに映す
    b.aw[2] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul), L = Math.hypot(vx, vy) * C.k, a0 = Math.atan2(vy, vx);
    for (let j = 1; j <= m; j++){
      const a = a0 + j * 6.283 / (m + 1), hx = o.x + Math.cos(a) * L, hy = o.y + Math.sin(a) * L;
      hitOwn = c.id;
      neonArm.bigMirrorHits += mirrorHit(c, e, hx, hy, C.r, dd, now, o);
      hitOwn = 0;
      awkFxAdd(AWK_FX.mirror, hx, hy, C.r, now, 300, e);
    }
    neonArm.bigMirrors++; awkCount(e, 3); b.bigAt = now;
  }
}

/* ---------- 二重螺旋砲 ---------- */
// 機首から 2 本の弾 (helices。HELIX_MAX のリング) を撃つ。弾は前へ HELIX_SPEED で進みながら、向きと直角に幅 helixW で揺れ (波の長さ HELIX_WAVE)、
// 2 本は半周ずれて絡み合う。弾はブロックを突き抜け、HELIX_CUT 進むごとに、触れた所を半径 helixR 削る。射程は shot.range × HELIX_RANGE
const helices = {
  x0: new Float32Array(HELIX_MAX), y0: new Float32Array(HELIX_MAX), a: new Float32Array(HELIX_MAX), d: new Float32Array(HELIX_MAX), ph: new Float32Array(HELIX_MAX),
  W: new Float32Array(HELIX_MAX), r: new Float32Array(HELIX_MAX), cut: new Float32Array(HELIX_MAX), dmg: new Int32Array(HELIX_MAX), big: new Uint8Array(HELIX_MAX),
  own: new Uint8Array(HELIX_MAX), live: new Uint8Array(HELIX_MAX), n: 0, head: 0,
};
const helixP = { x: 0, y: 0 };   // helixAt の答え (使い回す)
function helixAdd(c, x, y, a, ph, W, r, dmg, big){
  const H = helices, k = H.head;
  H.head = (k + 1) % HELIX_MAX;
  if (!H.live[k]) H.n++;
  H.x0[k] = x; H.y0[k] = y; H.a[k] = a; H.d[k] = 0; H.ph[k] = ph; H.W[k] = W; H.r[k] = r; H.cut[k] = -HELIX_CUT;
  H.dmg[k] = dmg; H.big[k] = big ? 1 : 0; H.own[k] = c.id; H.live[k] = 1;
}
// 弾 k が d 進んだときの場所 (helixP へ)
function helixAt(k, d){
  const H = helices, ux = Math.cos(H.a[k]), uy = Math.sin(H.a[k]), s = H.W[k] * Math.sin(d / HELIX_WAVE * 6.2832 + H.ph[k]);
  helixP.x = H.x0[k] + ux * d - uy * s; helixP.y = H.y0[k] + uy * d + ux * s;
  return helixP;
}
// 撃つ (game/gun.js の gunFire から)
function helixFire(c, e, now){
  const o = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, W = weaponStat(e, "helixW"), dmg = weaponDmg(e), B = awkOf(e, 2);
  helixAdd(c, o.x, o.y, a, 0, W, e.helixR, dmg, false);
  helixAdd(c, o.x, o.y, a, Math.PI, W, e.helixR, dmg, false);
  if (B){ helixAdd(c, o.x, o.y, a, 0, 0, e.helixR, awkDmg(dmg, B.mul), false); neonArm.helixTriples++; awkCount(e, 2); }   // 三重螺旋: まん中にもう 1 本
  neonArm.helixShots++;
  if (!c.id) sfxAt("gun/prism", o.x, o.y, 0.18, 0.9);
}
// 大螺旋 (撃ったときに: neonGunFire から): 幅 × k の太い 2 本
function helixGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.helix] || c.docked()) return;
  q[NQ.helix] = now + C.cd * 1000;
  const o = gunMuzzle(c, e.muzzles[0]), W = weaponStat(e, "helixW") * C.k, dmg = awkDmg(weaponDmg(e), C.mul);
  helixAdd(c, o.x, o.y, c.body.angle, 0, W, C.r, dmg, true);
  helixAdd(c, o.x, o.y, c.body.angle, Math.PI, W, C.r, dmg, true);
  neonArm.bigHelixes++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.25 : 0.5, 1.2);
}
function helixesStep(dt, now){
  const H = helices;
  if (!H.n) return;
  const e = EQUIPS.gun_helix, A = awkOf(e, 1), R = e.shot.range * HELIX_RANGE;
  for (let k = 0; k < HELIX_MAX; k++){
    if (!H.live[k]) continue;
    const c = SHIPS[H.own[k]];
    if (!c || !c.live() || c.docked()){ H.live[k] = 0; H.n--; continue; }
    let move = HELIX_SPEED * dt;
    while (move > 0){
      const s = Math.min(4, move);
      move -= s; H.d[k] += s;
      if (H.d[k] >= R) break;
      const p = helixAt(k, H.d[k]), x = p.x, y = p.y;
      if (H.d[k] - H.cut[k] < HELIX_CUT || !blockAlive(w2g(x), w2g(y))) continue;
      H.cut[k] = H.d[k];
      hitOwn = c.id;
      const hit = cutCircle(x, y, H.r[k], 1, H.dmg[k], now, awkHitO, x - Math.cos(H.a[k]) * 6, y - Math.sin(H.a[k]) * 6, e);
      hitOwn = 0;
      if (!hit) continue;
      c.work();
      if (H.big[k]) neonArm.bigHelixHits++; else neonArm.helixHits++;
      if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(H.dmg[k], A.mul), now, AWK_FX.thread, 240); neonArm.helixThreads++; awkCount(e, 1); }   // ねじ山
    }
    if (H.d[k] >= R){ H.live[k] = 0; H.n--; }
  }
}

/* ---------- 鉄のやっとこ ---------- */
// 両翼から交互に、前の range 以内のむき出しのブロックのうち、いちばん傷んだもの (同じならいちばん近いもの) を 1 つ挟んでつぶす。
// 傷んでいるほど強い: 威力 × (1 + pinchPct % × 減った HP の割合)。挟んだ光は pinchfx (PINCH_FX のリング)
const pinchfx = { x0: new Float32Array(PINCH_FX), y0: new Float32Array(PINCH_FX), x1: new Float32Array(PINCH_FX), y1: new Float32Array(PINCH_FX), at: new Float64Array(PINCH_FX).fill(-1e9), big: new Uint8Array(PINCH_FX), head: 0 };
const pinchSide = new Uint8Array(SHIP_ID_MAX);
const pinchSkip = new Int32Array(PINCH_PICK);   // 閻魔のやっとこで選んだブロック (同じものを 2 度選ばない)
// (x, y) から向き (ux, uy) の前 (ux = uy = 0 ならまわり全部) range 以内で、いちばん傷んだむき出しのブロック。skipN 個の pinchSkip は選ばない。無ければ -1
function pinchPick(x, y, ux, uy, range, skipN){
  const gx0 = w2g(x - range), gx1 = w2g(x + range), gy0 = w2g(y - range), gy1 = w2g(y + range), r2 = range * range;
  let best = -1, bs = -Infinity;
  for (let gy = gy0; gy <= gy1; gy++){
    for (let gx = gx0; gx <= gx1; gx++){
      if (!blockAlive(gx, gy)) continue;
      const i = gy * D + gx;
      if (LIGHT[i] !== 1) continue;
      const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, d2 = dx * dx + dy * dy;
      if (d2 > r2 || dx * ux + dy * uy < -BS * 0.5) continue;
      let used = false;
      for (let j = 0; j < skipN; j++) if (pinchSkip[j] === i){ used = true; break; }
      if (used) continue;
      const sc = (1 - HP[i] / MAXHP[i]) * 1000 - Math.sqrt(d2);
      if (sc > bs){ bs = sc; best = i; }
    }
  }
  return best;
}
// ブロック i を (x, y) から挟む。壊れたら true
function pinchHit(c, e, i, x, y, dmg, big, now){
  const gx = i % D, gy = (i / D) | 0, bx = g2w(gx) + BS / 2, by = g2w(gy) + BS / 2, miss = 1 - HP[i] / MAXHP[i];
  const d = Math.max(1, Math.round(dmg * (1 + e.pinchPct / 100 * miss)));
  if (miss > 0) neonArm.pinchDeep++;
  hitOwn = c.id;
  damageBlock(i, cellDmg(d, i, false), now, e);
  hitOwn = 0;
  c.work();
  const F = pinchfx, f = F.head; F.head = (f + 1) % PINCH_FX;
  F.x0[f] = x; F.y0[f] = y; F.x1[f] = bx; F.y1[f] = by; F.at[f] = now; F.big[f] = big ? 1 : 0;
  const dead = !blockAlive(gx, gy), A = awkOf(e, 1);
  if (dead && A && Math.random() < A.p){   // 引きちぎり: 壊したら、その奥のブロックもむしり取る
    const l = Math.hypot(bx - x, by - y) || 1, nx = bx + (bx - x) / l * BS, ny = by + (by - y) / l * BS;
    hitOwn = c.id;
    if (cutCircle(nx, ny, A.r, 1, awkDmg(d, A.mul), now, awkHitO, bx, by, e)){ neonArm.pinchRips++; awkCount(e, 1); awkFxAdd(AWK_FX.tear, nx, ny, A.r, now, 220, e); }
    hitOwn = 0;
  }
  return dead;
}
// 撃つ (game/gun.js の gunFire から)
function pinchFire(c, e, now){
  const s = pinchSide[c.id], a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = weaponStat(e, "reach"), dmg = weaponDmg(e);
  pinchSide[c.id] = s ^ 1;
  const o = gunMuzzle(c, e.muzzles[s]), x = o.x, y = o.y, i = pinchPick(x, y, ux, uy, R, 0);
  if (i < 0) return;
  pinchHit(c, e, i, x, y, dmg, false, now);
  neonArm.pinches++;
  const B = c.docked() ? null : awkOf(e, 2);
  if (B){   // 二丁やっとこ: もう一方の翼も別のブロックを挟む
    pinchSkip[0] = i;
    const o2 = gunMuzzle(c, e.muzzles[s ^ 1]), x2 = o2.x, y2 = o2.y, j = pinchPick(x2, y2, ux, uy, R, 1);
    if (j >= 0){ pinchHit(c, e, j, x2, y2, awkDmg(dmg, B.mul), false, now); neonArm.pinchTwins++; awkCount(e, 2); }
  }
  if (!c.id) sfxAt("blade/slice", x, y, 0.16, 0.7);
}
// 閻魔のやっとこ (撃ったときに: neonGunFire から): まわり reach × k のいちばん傷んだブロックを n 個まとめて挟む
function pinchGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.pinch] || c.docked()) return;
  const o = c.body, R = weaponStat(e, "reach") * C.k, m = Math.min(PINCH_PICK, Math.round(C.n)), dmg = awkDmg(weaponDmg(e), C.mul);
  let got = 0;
  for (let j = 0; j < m; j++){
    const i = pinchPick(o.x, o.y, 0, 0, R, got);
    if (i < 0) break;
    pinchSkip[got++] = i;
  }
  if (!got) return;
  q[NQ.pinch] = now + C.cd * 1000;
  for (let j = 0; j < got; j++){ pinchHit(c, e, pinchSkip[j], o.x, o.y, dmg, true, now); neonArm.bigPinchHits++; }
  neonArm.bigPinches++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.2 : 0.45, 0.7);
}

/* ---------- 煤の煙玉 ---------- */
// はじけた所から煙の輪 (smokes。SMOKE_MAX のリング) が広がる。輪は SMOKE_GAP 秒ごとに 1 段ずつ半径 smokeR まで広がり (SMOKE_STEPS 段)、
// 輪の上に SMOKE_PT ごとに並んだ点で半径 SMOKE_HIT を削る (威力 × smokePct %)。輪の中は削らない (はじけた所のまわりを縁から崩す)
const smokes = {
  x: new Float32Array(SMOKE_MAX), y: new Float32Array(SMOKE_MAX), R: new Float32Array(SMOKE_MAX), rot: new Float32Array(SMOKE_MAX), at: new Float64Array(SMOKE_MAX),
  step: new Uint8Array(SMOKE_MAX), dmg: new Int32Array(SMOKE_MAX), big: new Uint8Array(SMOKE_MAX), own: new Uint8Array(SMOKE_MAX), live: new Uint8Array(SMOKE_MAX), n: 0, head: 0,
};
function smokeAdd(c, x, y, R, dmg, big, now){
  const S = smokes, k = S.head;
  S.head = (k + 1) % SMOKE_MAX;
  if (!S.live[k]) S.n++;
  S.x[k] = x; S.y[k] = y; S.R[k] = R; S.rot[k] = Math.random() * 6.283; S.at[k] = now; S.step[k] = 0;
  S.dmg[k] = dmg; S.big[k] = big ? 1 : 0; S.own[k] = c.id; S.live[k] = 1;
}
function smokeBoom(c, e, x, y, dmg, now){
  const R = weaponStat(e, "smokeR"), d = Math.max(1, Math.round(dmg * e.smokePct / 100));
  smokeAdd(c, x, y, R, d, false, now);
  neonArm.smokeBooms++;
  const B = awkOf(e, 2);
  if (B){ smokeAdd(c, x, y, R * B.k, awkDmg(d, B.mul), false, now + SMOKE_GAP * 3000); neonArm.smokeTwins++; awkCount(e, 2); }   // 二重の輪: 少しあとにもう 1 つ
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.smoke]){   // 大煙幕: 大きな輪
    q[NQ.smoke] = now + C.cd * 1000;
    smokeAdd(c, x, y, R * C.k, awkDmg(d, C.mul), true, now);
    neonArm.bigSmokes++; awkCount(e, 3);
  }
}
function smokesStep(now){
  const S = smokes;
  if (!S.n) return;
  const e = EQUIPS.bomb_smoke, A = awkOf(e, 1);
  for (let k = 0; k < SMOKE_MAX; k++){
    if (!S.live[k] || now < S.at[k]) continue;
    const c = SHIPS[S.own[k]];
    if (!c || !c.live() || c.docked()){ S.live[k] = 0; S.n--; continue; }
    S.at[k] = now + SMOKE_GAP * 1000;
    const s = ++S.step[k], x = S.x[k], y = S.y[k], r = SMOKE_R0 + (S.R[k] - SMOKE_R0) * s / SMOKE_STEPS, m = Math.min(48, Math.max(4, Math.ceil(r * 6.283 / SMOKE_PT)));
    S.rot[k] += 0.3;
    let got = 0;
    hitOwn = c.id;
    for (let j = 0; j < m; j++){
      const a = S.rot[k] + j * 6.283 / m;
      if (cutCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, SMOKE_HIT, 1, S.dmg[k], now, awkHitO, x, y, e)) got++;
    }
    hitOwn = 0;
    if (got){ c.work(); neonArm.smokeHits += got; if (S.big[k]) neonArm.bigSmokeHits += got; }
    neonArm.smokeSteps++;
    if (A && Math.random() < A.p){   // 煤だまり: 輪の上の 1 か所で煤がはじける
      const a = Math.random() * 6.283;
      awkBlast(c, e, x + Math.cos(a) * r, y + Math.sin(a) * r, A.r, awkDmg(S.dmg[k], A.mul), now, AWK_FX.sootpuff, 280);
      neonArm.smokePuffs++; awkCount(e, 1);
    }
    if (s >= SMOKE_STEPS){ S.live[k] = 0; S.n--; }
  }
}

/* ---------- ネオンの蛾 ---------- */
// 蛾は持ち主のまわりを 8 の字に舞い、まわり range のむき出しのブロックを 1 つ見つけると (mouseFind) そこへ飛んでいって (b.mx[0] / b.my[0])、
// 羽ばたくたびに 1 秒に hz 回、まわり dustR に鱗粉をまいて削る (威力 × dustPct %。広く浅く)。MOTH_STAY 秒たつか削る物が無くなると次を探す。
// 覚醒 2 のもう一匹がまいた所は b.mx[1] / b.my[1] (絵)。b.aw = [次に鱗粉をまく時刻, 目当ての期限, 大群, 鱗粉の帯]
function mothStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 2.4) % (Math.PI * 2);
  const has = live && !c.docked() && now < b.aw[1];
  let tx, ty;
  if (has){ tx = b.mx[0] + Math.cos(b.orbit * 2) * MOTH_FLUT; ty = b.my[0] + Math.sin(b.orbit * 3) * MOTH_FLUT * 0.6 - 4; }
  else { const a = b.orbit + b.k * 2.1; tx = o.x + Math.sin(a) * BOT_ORBIT_R; ty = o.y + Math.sin(a * 2) * BOT_ORBIT_R * 0.45 - 10; }
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * (has ? 1.6 : 1.2) * dt / l); b.x += dx * k; b.y += dy * k; }
  if (Math.abs(dx) > 2) b.face = dx < 0 ? -1 : 1;
  if (!live || c.docked()){ b.aw[1] = 0; return; }
  const A = awkOf(e, 1), dmg = Math.max(1, Math.round(weaponDmg(e) * e.dustPct / 100));
  if (A && has && now >= b.aw[3]){   // 鱗粉の帯: 飛んでいる跡にも鱗粉が舞う
    b.aw[3] = now + MOTH_TRAIL * 1000;
    if (Math.random() < A.p){ awkBlast(c, e, b.x, b.y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.scale, 260); neonArm.mothTrails++; awkCount(e, 1); }
  }
  if (!has){   // 目当てを探す
    if (now < b.aw[0]) return;
    const i = mouseFind(o, e.range);
    if (i < 0){ b.aw[0] = now + 200; return; }
    b.mx[0] = g2w(i % D) + BS / 2; b.my[0] = g2w((i / D) | 0) + BS / 2; b.aw[1] = now + MOTH_STAY * 1000; b.aw[0] = now;
    return;
  }
  if (now < b.aw[0] || Math.hypot(b.x - b.mx[0], b.y - b.my[0]) > MOTH_NEAR) return;
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const R = weaponStat(e, "dustR");
  hitOwn = c.id;
  const got = cutCircle(b.mx[0], b.my[0], R, 1, dmg, now, awkHitO, b.x, b.y, e) ? 1 : 0;
  hitOwn = 0;
  neonArm.mothDusts++; neonArm.mothHits += got; b.zapAt = now;
  if (!got) b.aw[1] = 0;   // 削る物が無くなった: 次を探す
  const B = awkOf(e, 2);
  if (B){   // 番いの蛾: もう一匹が別の所へ
    const j = mouseFind(o, e.range);
    if (j >= 0){
      const x2 = g2w(j % D) + BS / 2, y2 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.mothPairs += cutCircle(x2, y2, R * B.k, 1, awkDmg(dmg, B.mul), now, awkHitO, x2, y2, e) ? 1 : 0;
      hitOwn = 0;
      b.mx[1] = x2; b.my[1] = y2; b.bigAt = now; awkCount(e, 2);
    }
  }
  const C = awkOf(e, 3);
  if (C && now >= b.aw[2]){   // 蛾の大群: まわりのあちこちへ一斉に舞い降りる
    b.aw[2] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul);
    for (let t = 0; t < m; t++){
      const j = mouseFind(o, e.range * C.k);
      if (j < 0) continue;
      const x3 = g2w(j % D) + BS / 2, y3 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.bigMothHits += cutCircle(x3, y3, C.r, 1, dd, now, awkHitO, x3, y3, e) ? 1 : 0;
      hitOwn = 0;
      awkFxAdd(AWK_FX.scale, x3, y3, C.r, now, 320, e);
    }
    neonArm.bigMoths++; awkCount(e, 3);
  }
}

/* ---------- 転送砲 ---------- */
// 機首の前 shot.range 以内で最初に当たるブロック (入口) を見つけ、そこからさらに warpD 奥 (出口) へ弾を跳ばして、出口の半径 warpR をまとめて削る。
// 入口は削らない (壁を素通りして奥ではじける)。入口と出口の光は warpfx (WARP_FX のリング)
const warpfx = { x0: new Float32Array(WARP_FX), y0: new Float32Array(WARP_FX), x1: new Float32Array(WARP_FX), y1: new Float32Array(WARP_FX), r: new Float32Array(WARP_FX), at: new Float64Array(WARP_FX).fill(-1e9), big: new Uint8Array(WARP_FX), head: 0 };
// (x, y) から向き (ux, uy) へ range まで進んで、最初に当たるブロックまでの長さ。無ければ -1
function warpEntry(x, y, ux, uy, range){
  for (let d = 0; d <= range; d += 4) if (blockAlive(w2g(x + ux * d), w2g(y + uy * d))) return d;
  return -1;
}
function warpFxAdd(x0, y0, x1, y1, r, big, now){
  const F = warpfx, k = F.head;
  F.head = (k + 1) % WARP_FX;
  F.x0[k] = x0; F.y0[k] = y0; F.x1[k] = x1; F.y1[k] = y1; F.r[k] = r; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// 出口 (x, y) で半径 r を削る。当たったら true
function warpHit(c, e, x, y, r, dmg, ux, uy, now){
  hitOwn = c.id;
  const hit = cutCircle(x, y, r, 1, dmg, now, awkHitO, x - ux * 6, y - uy * 6, e);
  hitOwn = 0;
  if (hit) c.work();
  return hit;
}
// 撃つ (game/gun.js の gunFire から)
function warpFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), x = m.x, y = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return;
  const D1 = weaponStat(e, "warpD"), dmg = weaponDmg(e), ex = x + ux * (d0 + D1), ey = y + uy * (d0 + D1), nx = x + ux * d0, ny = y + uy * d0;
  neonArm.warps++;
  if (warpHit(c, e, ex, ey, e.warpR, dmg, ux, uy, now)) neonArm.warpHits++;
  warpFxAdd(nx, ny, ex, ey, e.warpR, false, now);
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p && awkBlast(c, e, nx, ny, A.r, awkDmg(dmg, A.mul), now, AWK_FX.rift, 260)){ neonArm.warpRifts++; awkCount(e, 1); }   // 空間の傷: 入口も裂ける
  const B = awkOf(e, 2);
  if (B){   // 二段転送: 出口からさらに奥へもう一度跳ぶ
    const D2 = d0 + D1 * (1 + B.k), fx = x + ux * D2, fy = y + uy * D2;
    if (warpHit(c, e, fx, fy, e.warpR, awkDmg(dmg, B.mul), ux, uy, now)){ neonArm.warpTwins++; awkCount(e, 2); }
    warpFxAdd(ex, ey, fx, fy, e.warpR, false, now);
  }
  if (!c.id) sfxAt("gun/prism", nx, ny, 0.16, 0.6);
}
// 大転移 (撃ったときに: neonGunFire から): 入口から奥へ、n か所の出口がいっせいに開いて半径 r を削る
function warpGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.warp] || c.docked()) return;
  const m = gunMuzzle(c, e.muzzles[0]), x = m.x, y = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return;
  q[NQ.warp] = now + C.cd * 1000;
  const n = Math.round(C.n), L = weaponStat(e, "warpD") * C.k, dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 1; j <= n; j++){
    const d = d0 + L * j / n, px = x + ux * d, py = y + uy * d;
    if (warpHit(c, e, px, py, C.r, dmg, ux, uy, now)) neonArm.bigWarpHits++;
    warpFxAdd(x + ux * d0, y + uy * d0, px, py, C.r, true, now);
  }
  neonArm.bigWarps++; awkCount(e, 3);
  sfxAt("bomb/boom", x, y, c.id ? 0.22 : 0.45, 1.4);
}

/* ---------- 砥石車 ---------- */
// 両翼の砥石を外側へ押し当てて、翼の付け根から横へ reach までの線の上を GRIND_PT ごとに半径 grindR 削る (前ではなく横 = 掘った穴を左右へ広げる)。
// 1 回撃つと両翼とも削る。削った線の光は grindfx (GRIND_FX のリング)
const grindfx = { x0: new Float32Array(GRIND_FX), y0: new Float32Array(GRIND_FX), x1: new Float32Array(GRIND_FX), y1: new Float32Array(GRIND_FX), at: new Float64Array(GRIND_FX).fill(-1e9), big: new Uint8Array(GRIND_FX), head: 0 };
function grindFxAdd(x0, y0, x1, y1, big, now){
  const F = grindfx, k = F.head;
  F.head = (k + 1) % GRIND_FX;
  F.x0[k] = x0; F.y0[k] = y0; F.x1[k] = x1; F.y1[k] = y1; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) から向き (vx, vy) へ len までの線の上を削る。当たった点の数
function grindLine(c, e, x, y, vx, vy, len, r, dmg, now){
  let got = 0;
  hitOwn = c.id;
  for (let d = GRIND_PT; d <= len; d += GRIND_PT){
    const px = x + vx * d, py = y + vy * d;
    if (cutCircle(px, py, r, 1, dmg, now, awkHitO, x, y, e)) got++;
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
// 撃つ (game/gun.js の gunFire から)
function grindFire(c, e, now){
  const a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), R = weaponStat(e, "reach"), dmg = weaponDmg(e), A = awkOf(e, 1), B = awkOf(e, 2);
  for (let s = 0; s < 2; s++){
    const sg = s ? 1 : -1, m = gunMuzzle(c, e.muzzles[s]), x = m.x, y = m.y, vx = -sg * uy, vy = sg * ux;   // 翼の外側の向き
    const got = grindLine(c, e, x, y, vx, vy, R, e.grindR, dmg, now);
    neonArm.grinds++;
    if (got) neonArm.grindHits += got;
    grindFxAdd(x, y, x + vx * R, y + vy * R, false, now);
    if (got && A && Math.random() < A.p){   // 研ぎ火花: 削った所から火花が前へ飛び、先ではじける
      const px = x + vx * R * 0.5 + ux * A.d, py = y + vy * R * 0.5 + uy * A.d;
      if (awkBlast(c, e, px, py, A.r, awkDmg(dmg, A.mul), now, AWK_FX.whet, 220)){ neonArm.grindSparks++; awkCount(e, 1); }
    }
    if (B){   // 両刃研ぎ: 斜め前にも砥石を当てる
      const wx = (vx + ux) * 0.7071, wy = (vy + uy) * 0.7071;
      if (grindLine(c, e, x, y, wx, wy, R * B.k, e.grindR, awkDmg(dmg, B.mul), now)){ neonArm.grindTwins++; awkCount(e, 2); }
      grindFxAdd(x, y, x + wx * R * B.k, y + wy * R * B.k, false, now);
    }
  }
  if (!c.id) sfxAt("blade/slice", c.body.x, c.body.y, 0.14, 1.3);
}
// 大砥石 (撃ったときに: neonGunFire から): 機体のまわりの輪 (半径 reach × k) の上を n 本の線で削る
function grindGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.grind] || c.docked()) return;
  q[NQ.grind] = now + C.cd * 1000;
  const o = c.body, R = weaponStat(e, "reach") * C.k, n = Math.round(C.n), dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < n; j++){
    const t = o.angle + j * 6.2832 / n, vx = Math.cos(t), vy = Math.sin(t);
    neonArm.bigGrindHits += grindLine(c, e, o.x, o.y, vx, vy, R, C.r, dmg, now);
    grindFxAdd(o.x, o.y, o.x + vx * R, o.y + vy * R, true, now);
  }
  neonArm.bigGrinds++; awkCount(e, 3);
  sfxAt("bomb/boom", o.x, o.y, c.id ? 0.2 : 0.42, 1.6);
}

/* ---------- 十字路の信号玉 ---------- */
// はじけた所から、星の格子にそって上下左右の 4 本の道へ爆風が走る (長さ crossL)。道の上を CROSS_PT ごとに半径 CROSS_HIT 削る (威力 × crossPct %)。
// 丸く広がる爆発とちがい、細く長く届く。走った道の光は crossfx (CROSS_FX のリング)
const crossfx = { x: new Float32Array(CROSS_FX), y: new Float32Array(CROSS_FX), L: new Float32Array(CROSS_FX), diag: new Uint8Array(CROSS_FX), at: new Float64Array(CROSS_FX).fill(-1e9), big: new Uint8Array(CROSS_FX), head: 0 };
const CROSS_DIR = [1, 0, 0, 1, -1, 0, 0, -1, 0.7071, 0.7071, -0.7071, 0.7071, -0.7071, -0.7071, 0.7071, -0.7071];   // 上下左右 4 本と斜め 4 本の向き
function crossFxAdd(x, y, L, diag, big, now){
  const F = crossfx, k = F.head;
  F.head = (k + 1) % CROSS_FX;
  F.x[k] = x; F.y[k] = y; F.L[k] = L; F.diag[k] = diag ? 1 : 0; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) から 4 本の道 (diag = 斜めの 4 本) を長さ L まで走らせて削る。当たった点の数
function crossRun(c, e, x, y, L, r, dmg, diag, now){
  let got = 0;
  hitOwn = c.id;
  for (let j = 0; j < 4; j++){
    const vx = CROSS_DIR[(diag ? 8 : 0) + j * 2], vy = CROSS_DIR[(diag ? 8 : 0) + j * 2 + 1];
    for (let d = CROSS_PT; d <= L; d += CROSS_PT) if (cutCircle(x + vx * d, y + vy * d, r, 1, dmg, now, awkHitO, x, y, e)) got++;
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
function crossBoom(c, e, x, y, dmg, now){
  const L = weaponStat(e, "crossL"), d = Math.max(1, Math.round(dmg * e.crossPct / 100));
  neonArm.crossBooms++;
  neonArm.crossHits += crossRun(c, e, x, y, L, CROSS_HIT, d, false, now);
  crossFxAdd(x, y, L, false, false, now);
  const A = awkOf(e, 1);
  if (A){   // 赤信号: 道の先で確率 p ずつはじける
    for (let j = 0; j < 4; j++){
      if (Math.random() >= A.p) continue;
      const ex = x + CROSS_DIR[j * 2] * L, ey = y + CROSS_DIR[j * 2 + 1] * L;
      if (awkBlast(c, e, ex, ey, A.r, awkDmg(d, A.mul), now, AWK_FX.signal, 260)){ neonArm.crossEnds++; awkCount(e, 1); }
    }
  }
  const B = awkOf(e, 2);
  if (B){   // 斜めの横断: 斜めの 4 本にも走る
    if (crossRun(c, e, x, y, L * B.k, CROSS_HIT, awkDmg(d, B.mul), true, now)){ neonArm.crossDiags++; awkCount(e, 2); }
    crossFxAdd(x, y, L * B.k, true, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.cross]){   // 大交差点: 太く長い十字
    q[NQ.cross] = now + C.cd * 1000;
    neonArm.bigCrossHits += crossRun(c, e, x, y, L * C.k, C.r, awkDmg(d, C.mul), false, now);
    crossFxAdd(x, y, L * C.k, false, true, now);
    neonArm.bigCrosses++; awkCount(e, 3);
  }
}

/* ---------- 伝書鳩 ---------- */
// 鳩は持ち主のそばで待ち、1 秒に hz 回、まわり range のむき出しのブロックのうち 遠いもの (pigeonFind) へ手紙を運ぶ。
// 着いたら手紙がはじけて半径 letterR を削り、持ち主のもとへ帰ってくる (行って帰るまで次は飛ばない)。遠くの壁ほど得意。
// b.aw = [次に飛べる時刻, 0 待つ / 1 行く / 2 帰る, 鳩の群れ, -]。目当ては b.mx[0] / b.my[0]、二羽目が運んだ所は b.mx[1] / b.my[1] (絵)
function pigeonFind(o, range){
  let best = -1, bd = -1;
  for (let t = 0; t < PIGEON_TRY; t++){
    const i = mouseFind(o, range);
    if (i < 0) continue;
    const dx = g2w(i % D) + BS / 2 - o.x, dy = g2w((i / D) | 0) + BS / 2 - o.y, d = dx * dx + dy * dy;
    if (d > bd){ bd = d; best = i; }
  }
  return best;
}
function pigeonStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 1.6) % (Math.PI * 2);
  if (!live || c.docked()) b.aw[1] = 0;
  const ph = b.aw[1];
  let tx, ty, sp = e.speed;
  if (ph === 1){ tx = b.mx[0]; ty = b.my[0]; sp *= 1.4; }
  else { const a = b.orbit + b.k * 2.1; tx = o.x + Math.cos(a) * BOT_ORBIT_R * 0.8; ty = o.y + Math.sin(a) * BOT_ORBIT_R * 0.5 - 14; if (ph === 2) sp *= 1.6; }
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, sp * dt / l); b.x += dx * k; b.y += dy * k; }
  if (Math.abs(dx) > 2) b.face = dx < 0 ? -1 : 1;
  if (!live || c.docked()) return;
  if (ph === 2){ if (l < PIGEON_HOME){ b.aw[1] = 0; neonArm.pigeonHomes++; } return; }
  if (ph === 0){
    if (now < b.aw[0]) return;
    const i = pigeonFind(o, e.range);
    if (i < 0){ b.aw[0] = now + 200; return; }
    b.mx[0] = g2w(i % D) + BS / 2; b.my[0] = g2w((i / D) | 0) + BS / 2; b.aw[1] = 1; b.aw[0] = now + 1000 / weaponStat(e, "hz");
    return;
  }
  if (l > PIGEON_NEAR && now < b.aw[0] + PIGEON_GIVEUP * 1000) return;   // まだ着かない (着けないまま長くたったら、そこで落とす)
  b.aw[1] = 2;   // 手紙を落として帰る
  const R = weaponStat(e, "letterR"), dmg = weaponDmg(e), x = b.mx[0], y = b.my[0];
  hitOwn = c.id;
  const got = cutCircle(x, y, R, 1, dmg, now, awkHitO, b.x, b.y, e) ? 1 : 0;
  hitOwn = 0;
  neonArm.pigeonDrops++; neonArm.pigeonHits += got; b.zapAt = now;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){ awkBlast(c, e, x, y, A.r, awkDmg(dmg, A.mul), now, AWK_FX.seal, 300); neonArm.pigeonSeals++; awkCount(e, 1); }   // 封蝋の火
  const B = awkOf(e, 2);
  if (B){   // 二羽の鳩: もう一羽が別の遠い所へ
    const j = pigeonFind(o, e.range);
    if (j >= 0){
      const x2 = g2w(j % D) + BS / 2, y2 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.pigeonPairs += cutCircle(x2, y2, R * B.k, 1, awkDmg(dmg, B.mul), now, awkHitO, x2, y2, e) ? 1 : 0;
      hitOwn = 0;
      b.mx[1] = x2; b.my[1] = y2; b.bigAt = now; awkCount(e, 2);
    }
  }
  const C = awkOf(e, 3);
  if (C && now >= b.aw[2]){   // 鳩の群れ: 遠くのあちこちへ手紙がいっせいに届く
    b.aw[2] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul);
    for (let t = 0; t < m; t++){
      const j = pigeonFind(o, e.range * C.k);
      if (j < 0) continue;
      const x3 = g2w(j % D) + BS / 2, y3 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.bigPigeonHits += cutCircle(x3, y3, C.r, 1, dd, now, awkHitO, x3, y3, e) ? 1 : 0;
      hitOwn = 0;
      awkFxAdd(AWK_FX.seal, x3, y3, C.r, now, 340, e);
    }
    neonArm.bigPigeons++; awkCount(e, 3);
  }
}

/* ---------- 避雷針砲 ---------- */
// 機首の前 shot.range 以内で最初に当たるブロックへ避雷針を撃ち込む (刺さった所を半径 ROD_HIT 削る)。避雷針は ROD_SEC 秒残り、
// ROD_GAP 秒ごとに空から雷が落ちて、避雷針から星の外の側 (地表の側) へ長さ rodL の線の上を ROD_PT ごとに半径 ROD_HIT 削る (威力 × rodPct %)。
// 雷は空から来るので、掘った穴の天井 = 地表までのブロックを崩していく。避雷針は残るものなので耐久は使わない
const rods = {
  x: new Float32Array(ROD_MAX), y: new Float32Array(ROD_MAX), at: new Float64Array(ROD_MAX), end: new Float64Array(ROD_MAX), dmg: new Int32Array(ROD_MAX),
  own: new Uint8Array(ROD_MAX), live: new Uint8Array(ROD_MAX), n: 0, head: 0,
};
// 雷の光 (落ちた線と、地中へ走った線)
const rodfx = { x0: new Float32Array(ROD_FX), y0: new Float32Array(ROD_FX), x1: new Float32Array(ROD_FX), y1: new Float32Array(ROD_FX), at: new Float64Array(ROD_FX).fill(-1e9), big: new Uint8Array(ROD_FX), head: 0 };
function rodFxAdd(x0, y0, x1, y1, big, now){
  const F = rodfx, k = F.head;
  F.head = (k + 1) % ROD_FX;
  F.x0[k] = x0; F.y0[k] = y0; F.x1[k] = x1; F.y1[k] = y1; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
function rodAdd(c, x, y, dmg, now){
  const S = rods, k = S.head;
  S.head = (k + 1) % ROD_MAX;
  if (!S.live[k]) S.n++;
  S.x[k] = x; S.y[k] = y; S.at[k] = now + ROD_GAP * 1000; S.end[k] = now + ROD_SEC * 1000; S.dmg[k] = dmg; S.own[k] = c.id; S.live[k] = 1;
}
// (x, y) から星の外の側 (out = 1) か中心の側 (out = -1) へ長さ L の線の上を削る。当たった点の数
function rodLine(c, e, x, y, L, r, dmg, out, now){
  const h = Math.hypot(x, y) || 1, vx = x / h * out, vy = y / h * out;
  let got = 0;
  hitOwn = c.id;
  if (cutCircle(x, y, r, 1, dmg, now, awkHitO, x + vx * 8, y + vy * 8, e)) got++;
  for (let d = ROD_PT; d <= L; d += ROD_PT) if (cutCircle(x + vx * d, y + vy * d, r, 1, dmg, now, awkHitO, x + vx * (d + 8), y + vy * (d + 8), e)) got++;
  hitOwn = 0;
  rodFxAdd(x + vx * L, y + vy * L, x, y, false, now);
  return got;
}
// 避雷針 k に雷が落ちる
function rodStrike(k, now){
  const S = rods, c = SHIPS[S.own[k]], e = EQUIPS.gun_rod;
  if (!c || !c.live() || c.docked()) return;
  const L = weaponStat(e, "rodL"), x = S.x[k], y = S.y[k], d = S.dmg[k];
  neonArm.rodStrikes++;
  neonArm.rodHits += rodLine(c, e, x, y, L, ROD_HIT, d, 1, now);
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p && awkBlast(c, e, x, y, A.r, awkDmg(d, A.mul), now, AWK_FX.rodzap, 260)){ neonArm.rodZaps++; awkCount(e, 1); }   // 誘雷: 避雷針のまわりで雷がはじける
  const B = awkOf(e, 2);
  if (B && rodLine(c, e, x, y, L * B.k, ROD_HIT, awkDmg(d, B.mul), -1, now)){ neonArm.rodDowns++; awkCount(e, 2); }   // 地を這う雷: 地中の側へも走る
  if (!c.id) sfxAt("bot/thunder", x, y, 0.14, 1.2);
}
function rodsStep(now){
  const S = rods;
  if (!S.n) return;
  for (let k = 0; k < ROD_MAX; k++){
    if (!S.live[k]) continue;
    if (now >= S.end[k]){ S.live[k] = 0; S.n--; continue; }
    if (now < S.at[k]) continue;
    S.at[k] = now + ROD_GAP * 1000;
    rodStrike(k, now);
  }
}
// 撃つ (game/gun.js の gunFire から)
function rodFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), x = m.x, y = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return;
  const px = x + ux * d0, py = y + uy * d0, dmg = weaponDmg(e);
  hitOwn = c.id;
  const hit = cutCircle(px, py, ROD_HIT, 1, dmg, now, awkHitO, x, y, e);
  hitOwn = 0;
  if (hit){ c.work(); neonArm.rodPins++; }
  rodAdd(c, px, py, Math.max(1, Math.round(dmg * e.rodPct / 100)), now);
  neonArm.rodShots++;
  if (!c.id) sfxAt("gun/prism", px, py, 0.12, 1.4);
}
// 雷鳴の嵐 (撃ったときに: neonGunFire から): いま刺さっている避雷針の全部へ、太く長い雷がいっせいに落ちる
function rodGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.rod] || c.docked() || !rods.n) return;
  q[NQ.rod] = now + C.cd * 1000;
  const L = weaponStat(e, "rodL") * C.k, dmg = awkDmg(weaponDmg(e), C.mul);
  for (let k = 0; k < ROD_MAX; k++){
    if (!rods.live[k] || rods.own[k] !== c.id) continue;
    neonArm.bigRodHits += rodLine(c, e, rods.x[k], rods.y[k], L, C.r, dmg, 1, now);
    rodfx.big[(rodfx.head + ROD_FX - 1) % ROD_FX] = 1;
  }
  neonArm.bigRods++; awkCount(e, 3);
  sfxAt("bomb/boom", c.body.x, c.body.y, c.id ? 0.24 : 0.5, 1.8);
}

/* ---------- ゼンマイ羽根 ---------- */
// 両翼のゼンマイは時間とともに巻かれ (windSec 秒で満タン。撃っていない間は WIND_IDLE 倍の速さ)、撃つたびに翼の前 reach を小さく突く (威力 × WIND_POKE %)。
// 満タンで撃つと、ためた力を一気にほどいて、両翼の前 reach を半径 windR で強く打つ (威力 × windMul %)。休むほどすぐ大きな一撃が出る
const windT = new Float32Array(SHIP_ID_MAX), windLast = new Float64Array(SHIP_ID_MAX);
// 船 c が翼の前 (向き a・前へ d) を半径 r で打つ。当たったら true
function windHit(c, e, s, d, r, dmg, now){
  const m = gunMuzzle(c, e.muzzles[s]), a = c.body.angle, x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d;
  hitOwn = c.id;
  const hit = cutCircle(x, y, r, 1, dmg, now, awkHitO, m.x, m.y, e);
  hitOwn = 0;
  if (hit) c.work();
  return hit;
}
// 撃つ (game/gun.js の gunFire から)
function windFire(c, e, now){
  const id = c.id, gap = (now - windLast[id]) / 1000, hz = weaponStat(e, "hz");
  windLast[id] = now;
  const idle = gap > 2 / hz ? Math.min(gap, 10) * WIND_IDLE : Math.min(gap, 1);
  windT[id] = Math.min(1, windT[id] + idle / e.windSec);
  const R = weaponStat(e, "reach"), dmg = weaponDmg(e);
  if (windT[id] < 1){   // 巻いている間は小さく突く
    const s = neonArm.windPokes++ & 1;
    if (windHit(c, e, s, R, e.windR * 0.5, Math.max(1, Math.round(dmg * WIND_POKE / 100)), now)) neonArm.windPokeHits++;
    return;
  }
  windT[id] = 0;   // ほどく
  const r = weaponStat(e, "windR"), d = Math.max(1, Math.round(dmg * e.windMul / 100));
  neonArm.windReleases++;
  for (let s = 0; s < 2; s++) if (windHit(c, e, s, R, r, d, now)) neonArm.windHits++;
  windFxAdd(c, e, R, r, false, now);
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 巻き戻し: ほどけた勢いがさらに前へ跳ぶ
    const m = gunMuzzle(c, e.muzzles[neonArm.windReleases & 1]), a = c.body.angle, x = m.x + Math.cos(a) * (R + A.d), y = m.y + Math.sin(a) * (R + A.d);
    if (awkBlast(c, e, x, y, A.r, awkDmg(d, A.mul), now, AWK_FX.coil, 240)){ neonArm.windRewinds++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 二重ゼンマイ: 二つ目のばねが、もっと前で弾ける
    let got = 0;
    for (let s = 0; s < 2; s++) if (windHit(c, e, s, R * (1 + B.k), r, awkDmg(d, B.mul), now)) got++;
    windFxAdd(c, e, R * (1 + B.k), r, false, now);
    if (got){ neonArm.windTwins++; awkCount(e, 2); }
  }
  if (!c.id) sfxAt("blade/swing", c.body.x, c.body.y, 0.3, 1.5);
}
// ほどけた所の光
const windfx = { x: new Float32Array(WIND_FX), y: new Float32Array(WIND_FX), r: new Float32Array(WIND_FX), at: new Float64Array(WIND_FX).fill(-1e9), big: new Uint8Array(WIND_FX), head: 0 };
function windFxAdd(c, e, d, r, big, now){
  const F = windfx;
  for (let s = 0; s < 2; s++){
    const m = gunMuzzle(c, e.muzzles[s]), a = c.body.angle, k = F.head;
    F.head = (k + 1) % WIND_FX;
    F.x[k] = m.x + Math.cos(a) * d; F.y[k] = m.y + Math.sin(a) * d; F.r[k] = r; F.at[k] = now; F.big[k] = big ? 1 : 0;
  }
}
// 大ゼンマイ (撃ったときに: neonGunFire から): 大きなばねが一気に戻り、前の reach から reach × k までの 3 か所を半径 r で打つ
function windGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.wind] || c.docked()) return;
  q[NQ.wind] = now + C.cd * 1000;
  const R0 = weaponStat(e, "reach"), dmg = awkDmg(weaponDmg(e), C.mul);
  for (let j = 0; j < 3; j++){   // ばねが伸びきるまで、前へ 3 か所を打つ
    const R = R0 * (1 + (C.k - 1) * j / 2);
    for (let s = 0; s < 2; s++) if (windHit(c, e, s, R, C.r, dmg, now)) neonArm.bigWindHits++;
    windFxAdd(c, e, R, C.r, true, now);
  }
  neonArm.bigWinds++; awkCount(e, 3);
  sfxAt("bomb/boom", c.body.x, c.body.y, c.id ? 0.22 : 0.45, 1.5);
}

/* ---------- 鉄格子の玉 ---------- */
// はじけた所を中心に、星の格子にそって縦横 GRATE_PT ごとの点の網 (半分の大きさ grateS) を一度に削る (1 点の半径 GRATE_HIT・威力 × gratePct %)。
// 丸い爆発より薄く広く、四角い面をまとめて傷める。網の光は gratefx (GRATE_FX のリング)
const gratefx = { x: new Float32Array(GRATE_FX), y: new Float32Array(GRATE_FX), S: new Float32Array(GRATE_FX), off: new Uint8Array(GRATE_FX), at: new Float64Array(GRATE_FX).fill(-1e9), big: new Uint8Array(GRATE_FX), head: 0 };
function grateFxAdd(x, y, S, off, big, now){
  const F = gratefx, k = F.head;
  F.head = (k + 1) % GRATE_FX;
  F.x[k] = x; F.y[k] = y; F.S[k] = S; F.off[k] = off ? 1 : 0; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) を中心に、半分の大きさ S の網の点を全部削る (off = 半目ずらした網)。当たった点の数
function grateRun(c, e, x, y, S, r, dmg, off, now){
  const n = Math.floor(S / GRATE_PT), o = off ? GRATE_PT / 2 : 0;
  let got = 0;
  hitOwn = c.id;
  for (let a = -n; a <= n; a++){
    for (let b = -n; b <= n; b++){
      if (off && (a === n || b === n)) continue;
      if (cutCircle(x + a * GRATE_PT + o, y + b * GRATE_PT + o, r, 1, dmg, now, awkHitO, x, y, e)) got++;
    }
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
function grateBoom(c, e, x, y, dmg, now){
  const S = weaponStat(e, "grateS"), d = Math.max(1, Math.round(dmg * e.gratePct / 100));
  neonArm.grateBooms++;
  neonArm.grateHits += grateRun(c, e, x, y, S, GRATE_HIT, d, false, now);
  grateFxAdd(x, y, S, false, false, now);
  const A = awkOf(e, 1);
  if (A){   // 格子の鋲: 網の四隅が確率 p ずつ強くはじける
    for (let j = 0; j < 4; j++){
      if (Math.random() >= A.p) continue;
      const ex = x + (j & 1 ? S : -S), ey = y + (j & 2 ? S : -S);
      if (awkBlast(c, e, ex, ey, A.r, awkDmg(d, A.mul), now, AWK_FX.gcore, 280)){ neonArm.grateCores++; awkCount(e, 1); }
    }
  }
  const B = awkOf(e, 2);
  if (B){   // 二重格子: 半目ずらした網がもう一枚
    if (grateRun(c, e, x, y, S * B.k, GRATE_HIT, awkDmg(d, B.mul), true, now)){ neonArm.grateTwins++; awkCount(e, 2); }
    grateFxAdd(x, y, S * B.k, true, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.grate]){   // 大鉄格子: 大きく太い網
    q[NQ.grate] = now + C.cd * 1000;
    neonArm.bigGrateHits += grateRun(c, e, x, y, S * C.k, C.r, awkDmg(d, C.mul), false, now);
    grateFxAdd(x, y, S * C.k, false, true, now);
    neonArm.bigGrates++; awkCount(e, 3);
  }
}

/* ---------- 測量の望遠鏡 ---------- */
// 望遠鏡は持ち主のそばを回り、1 秒に hz 回、まわり range のむき出しのブロックのうち いちばん残りの HP が多いもの (scopeFind) を狙い撃つ
// (半径 scopeR・威力 × scopeMul %)。硬いブロックほど先に崩す。狙った所は b.mx[0] / b.my[0]、二つ目の的は b.mx[1] / b.my[1] (絵)
// b.aw = [次に撃てる時刻, 星図の次の時刻, -, -]
function scopeFind(o, range, skip){
  let best = -1, bh = -1;
  for (let t = 0; t < SCOPE_TRY; t++){
    const i = mouseFind(o, range);
    if (i < 0 || i === skip) continue;
    if (HP[i] > bh){ bh = HP[i]; best = i; }
  }
  return best;
}
function scopeStep(b, c, e, o, live, dt, now){
  b.orbit = (b.orbit + dt * 0.9) % (Math.PI * 2);
  const a = b.orbit + b.k * 2.1, tx = o.x + Math.cos(a) * BOT_ORBIT_R * 0.9, ty = o.y + Math.sin(a) * BOT_ORBIT_R * 0.6 - 16, dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * dt / l); b.x += dx * k; b.y += dy * k; }
  if (!live || c.docked() || now < b.aw[0]) return;
  const range = weaponStat(e, "range"), i = scopeFind(o, range, -1);
  if (i < 0){ b.aw[0] = now + 200; return; }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  const x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2, dmg = Math.max(1, Math.round(weaponDmg(e) * e.scopeMul / 100)), R = e.scopeR;
  b.face = x < b.x ? -1 : 1;
  b.mx[0] = x; b.my[0] = y; b.zapAt = now;
  hitOwn = c.id;
  const got = cutCircle(x, y, R, 1, dmg, now, awkHitO, b.x, b.y, e) ? 1 : 0;
  hitOwn = 0;
  neonArm.scopeShots++; neonArm.scopeHits += got;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 照準線: 望遠鏡から的までの線の上も削る
    const lx = x - b.x, ly = y - b.y, L = Math.hypot(lx, ly), dd = awkDmg(dmg, A.mul);
    let g = 0;
    hitOwn = c.id;
    for (let s = SCOPE_PT; s < L; s += SCOPE_PT) if (cutCircle(b.x + lx * s / L, b.y + ly * s / L, SCOPE_HIT, 1, dd, now, awkHitO, b.x, b.y, e)) g++;
    hitOwn = 0;
    neonArm.scopeLines++; neonArm.scopeLineHits += g; awkCount(e, 1);
  }
  const B = awkOf(e, 2);
  if (B){   // 二つ目の的: 次に硬いブロックも撃つ
    const j = scopeFind(o, range, i);
    if (j >= 0){
      const x2 = g2w(j % D) + BS / 2, y2 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.scopeTwins += cutCircle(x2, y2, R * B.k, 1, awkDmg(dmg, B.mul), now, awkHitO, b.x, b.y, e) ? 1 : 0;
      hitOwn = 0;
      b.mx[1] = x2; b.my[1] = y2; b.bigAt = now; awkCount(e, 2);
    }
  }
  const C = awkOf(e, 3);
  if (C && now >= b.aw[1]){   // 星図: 広い範囲の硬いブロックを、いっせいに撃ち抜く
    b.aw[1] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(dmg, C.mul);
    for (let t = 0; t < m; t++){
      const j = scopeFind(o, range * C.k, -1);
      if (j < 0) continue;
      const x3 = g2w(j % D) + BS / 2, y3 = g2w((j / D) | 0) + BS / 2;
      hitOwn = c.id;
      neonArm.bigScopeHits += cutCircle(x3, y3, C.r, 1, dd, now, awkHitO, x3, y3, e) ? 1 : 0;
      hitOwn = 0;
      awkFxAdd(AWK_FX.starmap, x3, y3, C.r, now, 360, e);
    }
    neonArm.bigScopes++; awkCount(e, 3);
  }
}

/* ---------- 震源砲 ---------- */
// 前の shot.range 以内で最初に当たるブロックを撃ち (半径 QUAKE_HIT)、そこを震源に、星の丸みにそって (中心からの距離はそのまま) 左右へ長さ quakeL の揺れが走る。
// 揺れの上を QUAKE_PT ごとに半径 QUAKE_HIT 削る (威力 × quakePct %)。同じ深さの地層を横にまとめて崩す。揺れの光は quakefx (QUAKE_FX のリング)
const quakefx = { h: new Float32Array(QUAKE_FX), a: new Float32Array(QUAKE_FX), L: new Float32Array(QUAKE_FX), at: new Float64Array(QUAKE_FX).fill(-1e9), big: new Uint8Array(QUAKE_FX), head: 0 };
function quakeFxAdd(h, a, L, big, now){
  const F = quakefx, k = F.head;
  F.head = (k + 1) % QUAKE_FX;
  F.h[k] = h; F.a[k] = a; F.L[k] = L; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// 中心から h・角度 a の所から、丸みにそって左右へ長さ L を半径 r で削る。当たった点の数
function quakeRun(c, e, h, a, L, r, dmg, now){
  let got = 0;
  hitOwn = c.id;
  for (let d = QUAKE_PT; d <= L; d += QUAKE_PT){
    const da = d / h;
    for (let s = -1; s <= 1; s += 2){
      const b = a + s * da, x = Math.cos(b) * h, y = Math.sin(b) * h;
      if (cutCircle(x, y, r, 1, dmg, now, awkHitO, x * 1.02, y * 1.02, e)) got++;
    }
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
function quakeFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), x = m.x, y = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return;
  const px = x + ux * d0, py = y + uy * d0, dmg = weaponDmg(e), h = Math.hypot(px, py);
  if (h < QUAKE_PT * 2) return;
  hitOwn = c.id;
  if (cutCircle(px, py, QUAKE_HIT, 1, dmg, now, awkHitO, x, y, e)){ c.work(); neonArm.quakeCores++; }
  hitOwn = 0;
  const L = weaponStat(e, "quakeL"), ang = Math.atan2(py, px), d = Math.max(1, Math.round(dmg * e.quakePct / 100));
  neonArm.quakeShots++;
  neonArm.quakeHits += quakeRun(c, e, h, ang, L, QUAKE_HIT, d, now);
  quakeFxAdd(h, ang, L, false, now);
  const A = awkOf(e, 1);
  if (A){   // 揺り返し: 揺れの両端が確率 p ずつはじける
    for (let s = -1; s <= 1; s += 2){
      if (Math.random() >= A.p) continue;
      const b = ang + s * L / h;
      if (awkBlast(c, e, Math.cos(b) * h, Math.sin(b) * h, A.r, awkDmg(d, A.mul), now, AWK_FX.tremor, 260)){ neonArm.quakeAfters++; awkCount(e, 1); }
    }
  }
  const B = awkOf(e, 2);
  if (B && h > B.d + QUAKE_PT * 2){   // 深い揺れ: 震源より d 深い所にも、同じ長さの揺れ
    if (quakeRun(c, e, h - B.d, ang, L, QUAKE_HIT, awkDmg(d, B.mul), now)){ neonArm.quakeDeeps++; awkCount(e, 2); }
    quakeFxAdd(h - B.d, ang, L, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.seism]){   // 大地震: 長く太い揺れ
    q[NQ.seism] = now + C.cd * 1000;
    neonArm.bigQuakeHits += quakeRun(c, e, h, ang, L * C.k, C.r, awkDmg(d, C.mul), now);
    quakeFxAdd(h, ang, L * C.k, true, now);
    neonArm.bigQuakes++; awkCount(e, 3);
    if (!c.id) sfxAt("bomb/boom", px, py, 0.3, 0.7);
  }
  if (!c.id) sfxAt("bomb/boom", px, py, 0.1, 1.6);
}

/* ---------- 活字の判 ---------- */
// 撃つたびに左右の翼が交互に、翼の前 reach に 四角い判 (横の半分 stampW・奥行きの半分 STAMP_D) を押しつけ、
// 判の中を STAMP_PT ごとの点で半径 STAMP_HIT 削る (威力 × stampPct %)。丸くではなく四角く、平らに削る。判の光は stampfx (STAMP_FX のリング)
const stampfx = { x: new Float32Array(STAMP_FX), y: new Float32Array(STAMP_FX), a: new Float32Array(STAMP_FX), w: new Float32Array(STAMP_FX), at: new Float64Array(STAMP_FX).fill(-1e9), big: new Uint8Array(STAMP_FX), head: 0 };
function stampFxAdd(x, y, a, w, big, now){
  const F = stampfx, k = F.head;
  F.head = (k + 1) % STAMP_FX;
  F.x[k] = x; F.y[k] = y; F.a[k] = a; F.w[k] = w; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// 中心 (x, y)・向き a・横の半分 w の判を押す。当たった点の数
function stampPress(c, e, x, y, a, w, dmg, now){
  const ux = Math.cos(a), uy = Math.sin(a), nw = Math.floor(w / STAMP_PT), nd = Math.floor(STAMP_D / STAMP_PT);
  let got = 0;
  hitOwn = c.id;
  for (let i = -nd; i <= nd; i++){
    for (let j = -nw; j <= nw; j++){
      const f = i * STAMP_PT, s = j * STAMP_PT, px = x + ux * f - uy * s, py = y + uy * f + ux * s;
      if (cutCircle(px, py, STAMP_HIT, 1, dmg, now, awkHitO, px - ux * 8, py - uy * 8, e)) got++;
    }
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
function stampFire(c, e, now){
  const s = neonArm.stamps++ & 1, m = gunMuzzle(c, e.muzzles[s]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const R = e.reach, w = weaponStat(e, "stampW"), x = m.x + ux * R, y = m.y + uy * R, d = Math.max(1, Math.round(weaponDmg(e) * e.stampPct / 100));
  neonArm.stampHits += stampPress(c, e, x, y, a, w, d, now);
  stampFxAdd(x, y, a, w, false, now);
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 朱肉: 判のまんなかが赤くにじんで弾ける
    if (awkBlast(c, e, x + ux * STAMP_D, y + uy * STAMP_D, A.r, awkDmg(d, A.mul), now, AWK_FX.inkpad, 260)){ neonArm.stampInks++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 刷り重ね: もう一枚、少し奥へ押す
    const f = STAMP_D * 2 * B.k;
    if (stampPress(c, e, x + ux * f, y + uy * f, a, w, awkDmg(d, B.mul), now)){ neonArm.stampTwins++; awkCount(e, 2); }
    stampFxAdd(x + ux * f, y + uy * f, a, w, false, now);
  }
  if (!c.id) sfxAt("blade/swing", x, y, 0.2, 0.8);
}
// 輪転機 (撃ったときに: neonGunFire から): 両翼の前へ、大きな判を n 枚 奥へ順に押しつける
function stampGrand(c, e, now){
  const C = awkOf(e, 3), q = c.awk;
  if (!C || now < q[NQ.press] || c.docked()) return;
  q[NQ.press] = now + C.cd * 1000;
  const a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a), w = weaponStat(e, "stampW") * C.k, d = awkDmg(Math.max(1, Math.round(weaponDmg(e) * e.stampPct / 100)), C.mul), n = Math.round(C.n);
  for (let s = 0; s < 2; s++){
    const m = gunMuzzle(c, e.muzzles[s]), x0 = m.x, y0 = m.y;
    for (let t = 0; t < n; t++){
      const f = e.reach + t * STAMP_D * 2, x = x0 + ux * f, y = y0 + uy * f;
      neonArm.bigStampHits += stampPress(c, e, x, y, a, w, d, now);
      stampFxAdd(x, y, a, w, true, now);
    }
  }
  neonArm.bigStamps++; awkCount(e, 3);
  if (!c.id) sfxAt("bomb/boom", c.body.x, c.body.y, 0.2, 1.3);
}

/* ---------- 張り綱の玉 ---------- */
// はじけるたびに、同じ船がひとつ前にはじけさせた所 (TETHER_SEC 秒以内・長さ tetherL 以内。無ければ長さ tetherL 以内のむき出しのブロックへ鉤を投げる) と綱でつなぎ、
// 綱の上を TETHER_PT ごとに半径 TETHER_HIT 削る (威力 × tetherPct %)。2 つのはじけた所のあいだを切り通す。
// 船ごとの最近の 3 か所は tetherPt (船の番号 × 3 + 新しい順)。綱の光は tetherfx (TETHER_FX のリング)
const tetherPt = { x: new Float32Array(SHIP_ID_MAX * 3), y: new Float32Array(SHIP_ID_MAX * 3), t: new Float64Array(SHIP_ID_MAX * 3).fill(-1e9) };
const tetherfx = { x1: new Float32Array(TETHER_FX), y1: new Float32Array(TETHER_FX), x2: new Float32Array(TETHER_FX), y2: new Float32Array(TETHER_FX), at: new Float64Array(TETHER_FX).fill(-1e9), big: new Uint8Array(TETHER_FX), head: 0 };
function tetherFxAdd(x1, y1, x2, y2, big, now){
  const F = tetherfx, k = F.head;
  F.head = (k + 1) % TETHER_FX;
  F.x1[k] = x1; F.y1[k] = y1; F.x2[k] = x2; F.y2[k] = y2; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x1, y1) から (x2, y2) までの綱の上を、半径 r で削る。当たった点の数
function tetherRun(c, e, x1, y1, x2, y2, r, dmg, now){
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  let got = 0;
  hitOwn = c.id;
  for (let s = 0; s <= L; s += TETHER_PT){
    const px = x1 + dx * s / L, py = y1 + dy * s / L;
    if (cutCircle(px, py, r, 1, dmg, now, awkHitO, px, py, e)) got++;
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
// 船の j 番目に新しい点 (0 = ひとつ前) が、(x, y) と綱でつなげるか
function tetherOk(base, j, x, y, L, now){
  const P = tetherPt, k = base + j;
  if (now - P.t[k] > TETHER_SEC * 1000) return false;
  const d = Math.hypot(P.x[k] - x, P.y[k] - y);
  return d > TETHER_PT && d <= L;
}
// 綱の先 (TETHER_O に書く): j 番目に新しくはじけた所とつなげればそこ、無ければ長さ L 以内のむき出しのブロックへ鉤を投げる。見つからなければ false
const TETHER_O = { x: 0, y: 0 };
function tetherAnchor(base, j, x, y, L, now){
  if (tetherOk(base, j, x, y, L, now)){ TETHER_O.x = tetherPt.x[base + j]; TETHER_O.y = tetherPt.y[base + j]; return true; }
  const o = TETHER_O;
  for (let t = 0; t < 3; t++){
    o.x = x; o.y = y;
    const i = mouseFind(o, L);
    if (i < 0) continue;
    const ax = g2w(i % D) + BS / 2, ay = g2w((i / D) | 0) + BS / 2;
    if (Math.hypot(ax - x, ay - y) > TETHER_PT * 2){ o.x = ax; o.y = ay; return true; }
  }
  return false;
}
function tetherBoom(c, e, x, y, dmg, now){
  const P = tetherPt, base = c.id * 3, L = weaponStat(e, "tetherL"), d = Math.max(1, Math.round(dmg * e.tetherPct / 100));
  neonArm.tetherBooms++;
  if (tetherAnchor(base, 0, x, y, L, now)){
    const px = TETHER_O.x, py = TETHER_O.y;
    neonArm.tetherLinks++;
    neonArm.tetherHits += tetherRun(c, e, px, py, x, y, TETHER_HIT, d, now);
    tetherFxAdd(px, py, x, y, false, now);
    const A = awkOf(e, 1);
    if (A && Math.random() < A.p){   // もやい結び: 綱の先の結び目がはじける
      if (awkBlast(c, e, px, py, A.r, awkDmg(d, A.mul), now, AWK_FX.mooring, 260)){ neonArm.tetherKnots++; awkCount(e, 1); }
    }
  }
  const B = awkOf(e, 2);
  if (B && tetherAnchor(base, 1, x, y, L * B.k, now)){   // 三角張り: ふたつ前の所 (無ければもう 1 本の鉤) とも綱でつなぐ
    const px = TETHER_O.x, py = TETHER_O.y;
    if (tetherRun(c, e, px, py, x, y, TETHER_HIT, awkDmg(d, B.mul), now)){ neonArm.tetherTris++; awkCount(e, 2); }
    tetherFxAdd(px, py, x, y, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.tether]){   // 大張り網: 最近の 3 か所とここを、太い綱で全部つなぐ
    q[NQ.tether] = now + C.cd * 1000;
    const dd = awkDmg(d, C.mul);
    let any = false;
    for (let j = 0; j < 3; j++){
      if (now - P.t[base + j] > TETHER_SEC * 1000 * C.k) continue;
      const ax = P.x[base + j], ay = P.y[base + j];
      neonArm.bigTetherHits += tetherRun(c, e, ax, ay, x, y, C.r, dd, now);
      tetherFxAdd(ax, ay, x, y, true, now);
      any = true;
      for (let m = j + 1; m < 3; m++){
        if (now - P.t[base + m] > TETHER_SEC * 1000 * C.k) continue;
        neonArm.bigTetherHits += tetherRun(c, e, ax, ay, P.x[base + m], P.y[base + m], C.r, dd, now);
        tetherFxAdd(ax, ay, P.x[base + m], P.y[base + m], true, now);
      }
    }
    if (any){ neonArm.bigTethers++; awkCount(e, 3); }
    else q[NQ.tether] = 0;   // つなぐ所が無ければ、次の玉で
  }
  // 最近の 3 か所をずらして、ここをいちばん新しく
  for (let j = 2; j > 0; j--){ P.x[base + j] = P.x[base + j - 1]; P.y[base + j] = P.y[base + j - 1]; P.t[base + j] = P.t[base + j - 1]; }
  P.x[base] = x; P.y[base] = y; P.t[base] = now;
}

/* ---------- ネオンの蝸牛 ---------- */
// 蝸牛は持ち主のそば range のむき出しのブロックに取り付き、1 秒に hz 回、いまのブロックを半径 SNAIL_HIT で削ってから
// となり (8 方向) のむき出しのブロックへ這って移る (通ったばかりの所は選ばない)。通った跡 SNAIL_TRAIL 個には粘液が残り、
// 這うたびに跡の全部を威力 × slimePct % で削る (表面にそった細い帯をじわじわ崩す)。跡は b.str (蝸牛ごと)。
// b.aw = [次に這う時刻, 大行列の次の時刻, いまのセル (-1 = なし), 跡の数]
function snailFree(i){
  const gx = i % D, gy = (i / D) | 0;
  return gx > 0 && gy > 0 && gx < D - 1 && gy < D - 1 && blockAlive(gx, gy) && LIGHT[i] === 1;
}
function snailNext(b, i, skip){
  const gx = i % D, gy = (i / D) | 0, n = b.aw[3];
  let best = -1, bn = -1;
  for (let t = 0; t < 8; t++){
    const j = (gy + SNAIL_DY[t]) * D + gx + SNAIL_DX[t];
    if (j === skip || !snailFree(j)) continue;
    let old = 0;
    for (let m = 0; m < n; m++) if (b.str[m] === j){ old = 1; break; }
    const sc = (old ? 0 : 10) + Math.random() * 3;
    if (sc > bn){ bn = sc; best = j; }
  }
  return best;
}
function snailTrailPush(b, i){
  const n = b.aw[3];
  if (n < SNAIL_TRAIL){ b.str[n] = i; b.aw[3] = n + 1; return; }
  b.str.copyWithin(0, 1);
  b.str[SNAIL_TRAIL - 1] = i;
}
function snailHitCell(c, e, i, r, dmg, now, fromX, fromY){
  const x = g2w(i % D) + BS / 2, y = g2w((i / D) | 0) + BS / 2;
  return cutCircle(x, y, r, 1, dmg, now, awkHitO, fromX, fromY, e);
}
function snailStep(b, c, e, o, live, dt, now){
  if (!b.str) b.str = new Int32Array(SNAIL_TRAIL);   // 初めてのときだけ作る
  let i = b.aw[2];
  if (i <= 0) i = -1;   // 0 = 付け替えたばかり (セル 0 は星の外で、取り付けない)
  // 体は、いまのブロックの表面 (無ければ持ち主のそば) へ寄る
  let tx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.8;
  if (i >= 0){ tx = g2w(i % D) + BS / 2; ty = g2w((i / D) | 0) + BS / 2; }
  else b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * (i >= 0 && l > BS * 3 ? 3 : 1) * dt / l); b.x += dx * k; b.y += dy * k; }
  if (Math.abs(dx) > 0.5) b.face = dx < 0 ? -1 : 1;
  if (!live || c.docked() || now < b.aw[0]) return;
  const range = weaponStat(e, "range");
  if (i < 0 || !snailFree(i) || Math.hypot(g2w(i % D) - o.x, g2w((i / D) | 0) - o.y) > range * 1.5){
    i = mouseFind(o, range); b.aw[2] = i; b.aw[3] = 0;
    b.aw[0] = now + (i < 0 ? 200 : 120);
    return;
  }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  if (l > BS){ return; }   // まだ着いていない
  const dmg = weaponDmg(e), sd = Math.max(1, Math.round(dmg * e.slimePct / 100));
  hitOwn = c.id;
  const got = snailHitCell(c, e, i, SNAIL_HIT, dmg, now, b.x, b.y) ? 1 : 0;
  let sl = 0;
  for (let m = 0; m < b.aw[3]; m++){ const j = b.str[m]; if (snailFree(j) && snailHitCell(c, e, j, SNAIL_HIT, sd, now, b.x, b.y)) sl++; }
  hitOwn = 0;
  neonArm.snailSteps++; neonArm.snailHits += got; neonArm.slimeHits += sl;
  b.zapAt = now;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 粘液だまり: いまの所がぬるりとはじける
    if (awkBlast(c, e, g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, A.r, awkDmg(dmg, A.mul), now, AWK_FX.slimepop, 280)){ neonArm.snailBlobs++; awkCount(e, 1); }
  }
  const nx = snailNext(b, i, -1);
  const B = awkOf(e, 2);
  if (B && nx >= 0){   // 分かれ道: もう一方のとなりも削る
    const j = snailNext(b, i, nx);
    if (j >= 0){
      hitOwn = c.id;
      if (snailHitCell(c, e, j, SNAIL_HIT * B.k, awkDmg(dmg, B.mul), now, b.x, b.y)){ neonArm.snailForks++; awkCount(e, 2); }
      hitOwn = 0;
      b.mx[1] = g2w(j % D) + BS / 2; b.my[1] = g2w((j / D) | 0) + BS / 2; b.bigAt = now;
    }
  }
  snailTrailPush(b, i);
  b.aw[2] = nx;
  const C = awkOf(e, 3);
  if (C && now >= b.aw[1] && nx >= 0){   // 大行列: n 歩ぶん一気に這い、通った所を全部削る
    b.aw[1] = now + C.cd * 1000;
    let cur = nx;
    const dd = awkDmg(dmg, C.mul), steps = Math.round(C.n);
    hitOwn = c.id;
    for (let s = 0; s < steps && cur >= 0; s++){
      if (snailHitCell(c, e, cur, C.r, dd, now, b.x, b.y)) neonArm.bigSnailHits++;
      awkFxAdd(AWK_FX.snailrun, g2w(cur % D) + BS / 2, g2w((cur / D) | 0) + BS / 2, C.r, now, 300, e);
      snailTrailPush(b, cur);
      cur = snailNext(b, cur, -1);
    }
    hitOwn = 0;
    b.aw[2] = cur;
    neonArm.bigSnails++; awkCount(e, 3);
  }
}

/* ---------- 霧の写真機 ---------- */
// 撃つたびにフラッシュをたき、機首の前の四角い枠 (前へ camAt・奥行きの半分 CAM_D・横の半分 camW) に写ったむき出しのブロックを全部 1 回ずつ削る。
// 威力は 威力 × camPct % に、枠に写った素材の種類の数で上乗せ (1 種類ふえるごとに CAM_KIND %。CAM_KIND_MAX 種まで)。いろいろな地層の境目ほど強い。
// 枠の光は camfx (CAM_FX のリング)。写った素材を数える印は camSeen (撃つたびに camStamp を進める = 配列を作らない)
const camfx = { x: new Float32Array(CAM_FX), y: new Float32Array(CAM_FX), a: new Float32Array(CAM_FX), w: new Float32Array(CAM_FX), at: new Float64Array(CAM_FX).fill(-1e9), big: new Uint8Array(CAM_FX), head: 0 };
const camSeen = new Uint32Array(256);
const camCells = new Int32Array(CAM_CELLS);
let camStamp = 0;
function camFxAdd(x, y, a, w, big, now){
  const F = camfx, k = F.head;
  F.head = (k + 1) % CAM_FX;
  F.x[k] = x; F.y[k] = y; F.a[k] = a; F.w[k] = w; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// 枠 (中心 x, y・向き a・横の半分 w) に写ったむき出しのブロックを camCells に集める。数を返す。写った素材の種類は camKinds に
let camKinds = 0;
function camFrame(x, y, a, w){
  const ux = Math.cos(a), uy = Math.sin(a), R = Math.hypot(CAM_D, w) + BS;
  const g0 = Math.max(1, w2g(x - R)), g1 = Math.min(D - 2, w2g(x + R)), h0 = Math.max(1, w2g(y - R)), h1 = Math.min(D - 2, w2g(y + R));
  camStamp = (camStamp + 1) >>> 0 || 1;
  let n = 0;
  camKinds = 0;
  for (let gy = h0; gy <= h1; gy++){
    for (let gx = g0; gx <= g1; gx++){
      const i = gy * D + gx;
      if (LIGHT[i] !== 1 || !blockAlive(gx, gy)) continue;
      const dx = g2w(gx) + BS / 2 - x, dy = g2w(gy) + BS / 2 - y, f = dx * ux + dy * uy, s = -dx * uy + dy * ux;
      if (f < -CAM_D || f > CAM_D || s < -w || s > w) continue;
      if (n < CAM_CELLS) camCells[n++] = i;
      const m = ORIG[i] & 255;
      if (camSeen[m] !== camStamp){ camSeen[m] = camStamp; camKinds++; }
    }
  }
  return n;
}
// 枠に写ったブロックを全部削る。壊したり当てた数を返す
function camShoot(c, e, x, y, a, w, dmg, now){
  const n = camFrame(x, y, a, w);
  if (!n) return 0;
  const k = Math.min(camKinds, CAM_KIND_MAX) - 1, d = Math.max(1, Math.round(dmg * (1 + k * CAM_KIND / 100)));
  neonArm.camKinds += camKinds;
  hitOwn = c.id;
  for (let j = 0; j < n; j++){
    const i = camCells[j];
    if (blockAlive(i % D, (i / D) | 0)) damageBlock(i, cellDmg(d, i, false), now, e);
  }
  hitOwn = 0;
  c.work();
  return n;
}
function cameraFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const at = e.camAt, w = weaponStat(e, "camW"), x = m.x + ux * at, y = m.y + uy * at, d = Math.max(1, Math.round(weaponDmg(e) * e.camPct / 100));
  neonArm.camShots++;
  const got = camShoot(c, e, x, y, a, w, d, now);
  neonArm.camHits += got;
  camFxAdd(x, y, a, w, false, now);
  const A = awkOf(e, 1);
  if (A && got && Math.random() < A.p){   // 現像: 写ったブロックの 1 つが浮かび上がってはじける
    const i = camCells[(Math.random() * got) | 0];
    if (awkBlast(c, e, g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, A.r, awkDmg(d, A.mul), now, AWK_FX.develop, 260)){ neonArm.camDevs++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 二重露光: 同じ枠をもう 1 度 (はじめの 1 枚で開いた奥の面も写る)
    if (camShoot(c, e, x, y, a, w, awkDmg(d, B.mul), now)){ neonArm.camTwins++; awkCount(e, 2); }
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.pano]){   // パノラマ: 横に長い大きな枠
    q[NQ.pano] = now + C.cd * 1000;
    neonArm.bigCamHits += camShoot(c, e, x, y, a, w * C.k, awkDmg(d, C.mul), now);
    camFxAdd(x, y, a, w * C.k, true, now);
    neonArm.bigCams++; awkCount(e, 3);
  }
  if (!c.id) sfxAt("gun/prism", x, y, 0.12, 1.6);
}

/* ---------- 灰岩の水切り石 ---------- */
// 撃つたびに左右の翼が交互に、前へ平たい石を投げる。最初に当たったブロックを半径 SKIP_HIT で削り、そこから星の表面にそって
// 前へ SKIP_GAP 跳ね、表面に落ちた所をまた削る … を skipHops 回 (跳ねるたびに威力 × SKIP_FALL %)。跳ねた弧の光は skipfx (SKIP_FX のリング)
const skipfx = { x1: new Float32Array(SKIP_FX), y1: new Float32Array(SKIP_FX), x2: new Float32Array(SKIP_FX), y2: new Float32Array(SKIP_FX), at: new Float64Array(SKIP_FX).fill(-1e9), big: new Uint8Array(SKIP_FX), head: 0 };
const SKIP_O = { x: 0, y: 0 };   // 跳ねた先 (skipLand が書く)
function skipFxAdd(x1, y1, x2, y2, big, now){
  const F = skipfx, k = F.head;
  F.head = (k + 1) % SKIP_FX;
  F.x1[k] = x1; F.y1[k] = y1; F.x2[k] = x2; F.y2[k] = y2; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) から向き (ux, uy) へ、星の表面にそって gap 跳ねた先の表面を SKIP_O に書く。見つからなければ false
function skipLand(x, y, ux, uy, gap){
  const h = Math.hypot(x, y);
  if (h < BS * 2) return false;
  const rx = x / h, ry = y / h;
  let tx = -ry, ty = rx;
  if (tx * ux + ty * uy < 0){ tx = -tx; ty = -ty; }   // 投げた向きに近い方へ
  const sx = x + tx * gap + rx * BS * 1.5, sy = y + ty * gap + ry * BS * 1.5;
  const d = warpEntry(sx, sy, -rx, -ry, BS * 4);
  if (d < 0) return false;
  SKIP_O.x = sx - rx * d; SKIP_O.y = sy - ry * d;
  return true;
}
// (x, y) から向き a へ石を投げて跳ねさせる。当たった数を返す。最後に跳ねた所は SKIP_O
function skipThrow(c, e, x, y, a, hops, gap, dmg, big, now){
  const ux = Math.cos(a), uy = Math.sin(a), d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return 0;
  let px = x + ux * d0, py = y + uy * d0, d = dmg, got = 0;
  hitOwn = c.id;
  if (cutCircle(px, py, SKIP_HIT, 1, d, now, awkHitO, x, y, e)) got++;
  skipFxAdd(x, y, px, py, big, now);
  for (let k = 0; k < hops; k++){
    if (!skipLand(px, py, ux, uy, gap)) break;
    const nx = SKIP_O.x, ny = SKIP_O.y;
    d = Math.max(1, Math.round(d * SKIP_FALL / 100));
    if (cutCircle(nx, ny, SKIP_HIT, 1, d, now, awkHitO, px, py, e)) got++;
    skipFxAdd(px, py, nx, ny, big, now);
    neonArm.skipHops++;
    px = nx; py = ny;
  }
  hitOwn = 0;
  SKIP_O.x = px; SKIP_O.y = py;
  if (got) c.work();
  return got;
}
function skipFire(c, e, now){
  const s = neonArm.skips++ & 1, m = gunMuzzle(c, e.muzzles[s]), mx = m.x, my = m.y, a = c.body.angle, hops = Math.round(weaponStat(e, "skipHops")), d = weaponDmg(e);
  neonArm.skipHits += skipThrow(c, e, mx, my, a, hops, SKIP_GAP, d, false, now);
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 波紋: 最後に跳ねた所に波紋が広がる
    if (awkBlast(c, e, SKIP_O.x, SKIP_O.y, A.r, awkDmg(d, A.mul), now, AWK_FX.ripple, 300)){ neonArm.skipRipples++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 二枚投げ: もう一方の翼からも、大きく跳ねる石を
    const m2 = gunMuzzle(c, e.muzzles[1 - s]);
    if (skipThrow(c, e, m2.x, m2.y, a, hops, SKIP_GAP * B.k, awkDmg(d, B.mul), false, now)){ neonArm.skipTwins++; awkCount(e, 2); }
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.stone]){   // 百段跳び: 扇に n 個投げ、どれも長く跳ねる
    q[NQ.stone] = now + C.cd * 1000;
    const n = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let t = 0; t < n; t++){
      const b = a + (t - (n - 1) / 2) * SKIP_FAN;
      neonArm.bigSkipHits += skipThrow(c, e, mx, my, b, hops * 2, SKIP_GAP, dd, true, now);
    }
    neonArm.bigSkips++; awkCount(e, 3);
  }
  if (!c.id) sfxAt("blade/swing", mx, my, 0.15, 1.4);
}

/* ---------- 導火線の玉 ---------- */
// はじけた所から導火線が星の中心の側へくねくねと燃え進み、FUSE_STEP ごとに少し間をあけて小さく爆ぜる。
// 爆ぜる点は fuseQ (FUSE_MAX のリング) に入れておき、時刻が来たら当てる (fuseStep)。kind = 0 導火線 / 1 口火 / 2 枝火 / 3 大導火線
const fuseQ = { x: new Float32Array(FUSE_MAX), y: new Float32Array(FUSE_MAX), px: new Float32Array(FUSE_MAX), py: new Float32Array(FUSE_MAX),
  t: new Float64Array(FUSE_MAX).fill(-1e9), lit: new Float64Array(FUSE_MAX).fill(-1e9), r: new Float32Array(FUSE_MAX), dmg: new Int32Array(FUSE_MAX),
  own: new Uint8Array(FUSE_MAX), eq: new Uint8Array(FUSE_MAX), kind: new Uint8Array(FUSE_MAX), on: new Uint8Array(FUSE_MAX), n: 0, head: 0 };
const FUSE_O = { x: 0, y: 0, a: 0 };   // 燃え進んだ先 (fuseLay が書く)
function fuseAdd(c, e, px, py, x, y, r, dmg, at, kind){
  const Q = fuseQ, k = Q.head;
  Q.head = (k + 1) % FUSE_MAX;
  if (!Q.on[k]) Q.n++;
  Q.px[k] = px; Q.py[k] = py; Q.x[k] = x; Q.y[k] = y; Q.r[k] = r; Q.dmg[k] = dmg; Q.t[k] = at; Q.lit[k] = -1e9;
  Q.own[k] = c.id; Q.eq[k] = e.awkI; Q.kind[k] = kind; Q.on[k] = 1;
}
// (x, y) から向き a へ、長さ len の導火線を敷く (曲がりながら)。at0 = 最初に爆ぜる時刻。敷いた点の数を返す
function fuseLay(c, e, x, y, a, len, r, dmg, at0, kind){
  const n = Math.max(1, Math.round(len / FUSE_STEP));
  let px = x, py = y;
  for (let s = 0; s < n; s++){
    a += (Math.random() - 0.5) * FUSE_TURN;
    const in_ = Math.atan2(-py, -px);   // 星の中心へ少し引かれる (地中へもぐる)
    a += Math.atan2(Math.sin(in_ - a), Math.cos(in_ - a)) * 0.15;
    const nx = px + Math.cos(a) * FUSE_STEP, ny = py + Math.sin(a) * FUSE_STEP;
    fuseAdd(c, e, px, py, nx, ny, r, dmg, at0 + s * FUSE_GAP * 1000, kind);
    px = nx; py = ny;
  }
  FUSE_O.x = px; FUSE_O.y = py; FUSE_O.a = a;
  return n;
}
function fuseBoom(c, e, x, y, dmg, now){
  const len = weaponStat(e, "fuseLen"), d = Math.max(1, Math.round(dmg * e.fusePct / 100)), a = Math.atan2(-y, -x) + (Math.random() - 0.5) * 1.2;
  neonArm.fuseBooms++;
  const n = fuseLay(c, e, x, y, a, len, FUSE_HIT, d, now + FUSE_GAP * 1000, 0);
  const ex = FUSE_O.x, ey = FUSE_O.y, ea = FUSE_O.a, endAt = now + (n + 1) * FUSE_GAP * 1000;
  const B = awkOf(e, 2);
  if (B){   // 枝火: 燃え尽きた先から、左右へ 2 本の枝が分かれて燃える
    const bl = len * 0.5 * B.k, bd = awkDmg(d, B.mul);
    fuseLay(c, e, ex, ey, ea + 0.9, bl, FUSE_HIT, bd, endAt, 2);
    fuseLay(c, e, ex, ey, ea - 0.9, bl, FUSE_HIT, bd, endAt, 2);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.fuse]){   // 大導火線: 太い導火線が n 本、放射状に燃え進む
    q[NQ.fuse] = now + C.cd * 1000;
    const m = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let j = 0; j < m; j++) fuseLay(c, e, x, y, a + (j - (m - 1) / 2) * 0.5, len * C.k, C.r, dd, now + FUSE_GAP * 1000, 3);
    neonArm.bigFuses++; awkCount(e, 3);
  }
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p) fuseAdd(c, e, ex, ey, ex, ey, A.r, awkDmg(d, A.mul), endAt, 1);   // 口火: 燃え尽きた先が大きく爆ぜる
  if (!c.id) sfxAt("bomb/spore", x, y, 0.12, 1.5);
}
function fuseStep(now){
  const Q = fuseQ;
  if (!Q.n) return;
  for (let k = 0; k < FUSE_MAX; k++){
    if (!Q.on[k] || now < Q.t[k]) continue;
    Q.on[k] = 0; Q.n--; Q.lit[k] = now;
    const c = SHIPS[Q.own[k]], e = EQUIPS[AWK_KEYS[Q.eq[k]]], kind = Q.kind[k];
    if (!c || !e || !c.live() || c.docked()) continue;
    if (kind === 1){
      awkBlast(c, e, Q.x[k], Q.y[k], Q.r[k], Q.dmg[k], now, AWK_FX.fusecap, 300); neonArm.fuseEnds++; awkCount(e, 1);
      continue;
    }
    hitOwn = c.id;
    const got = cutCircle(Q.x[k], Q.y[k], Q.r[k], 1, Q.dmg[k], now, awkHitO, Q.px[k], Q.py[k], e) ? 1 : 0;
    hitOwn = 0;
    neonArm.fusePops++;
    if (!got) continue;
    c.work();
    if (kind === 0) neonArm.fuseHits++;
    else if (kind === 2){ neonArm.fuseForks++; awkCount(e, 2); }
    else neonArm.bigFuseHits++;
  }
}

/* ---------- 鉄の騎士駒 ---------- */
// チェスの騎士の跳び方 (前へ 2・横へ 1) で、むき出しのブロックからブロックへ跳び移り、着いた所を突く
function knightFree(i){
  const gx = i % D, gy = (i / D) | 0;
  return gx > 0 && gy > 0 && gx < D - 1 && gy < D - 1 && blockAlive(gx, gy);
}
// i から騎士の跳び方で届く、生きているブロックを 1 つ (むき出しを先に。o から range より遠い所・skip は選ばない)。無ければ -1
function knightNext(i, o, range, skip){
  const gx = i % D, gy = (i / D) | 0, s = (Math.random() * 8) | 0;
  let alt = -1;
  for (let m = 0; m < 8; m++){
    const k = (s + m) & 7, nx = gx + KNIGHT_DX[k], ny = gy + KNIGHT_DY[k], j = ny * D + nx;
    if (j === skip || nx < 1 || ny < 1 || nx > D - 2 || ny > D - 2 || !blockAlive(nx, ny)) continue;
    if (Math.hypot(g2w(nx) + BS / 2 - o.x, g2w(ny) + BS / 2 - o.y) > range) continue;
    if (LIGHT[j] === 1) return j;
    if (alt < 0) alt = j;
  }
  return alt;
}
function knightHit(c, e, i, r, dmg, now, fromX, fromY){
  hitOwn = c.id;
  const got = cutCircle(g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, r, 1, dmg, now, awkHitO, fromX, fromY, e);
  hitOwn = 0;
  return got;
}
function knightStep(b, c, e, o, live, dt, now){
  let i = b.aw[2];
  if (i <= 0) i = -1;   // 0 = 付け替えたばかり
  let tx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.8;
  if (i >= 0){ tx = g2w(i % D) + BS / 2; ty = g2w((i / D) | 0) + BS / 2; }
  else b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * (i >= 0 ? 3 : 1) * dt / l); b.x += dx * k; b.y += dy * k; }
  if (Math.abs(dx) > 0.5) b.face = dx < 0 ? -1 : 1;
  if (!live || c.docked() || now < b.aw[0]) return;
  const range = weaponStat(e, "range");
  if (i < 0 || !knightFree(i) || Math.hypot(g2w(i % D) - o.x, g2w((i / D) | 0) - o.y) > range * 1.5){
    i = mouseFind(o, range); b.aw[2] = i;
    b.aw[0] = now + (i < 0 ? 200 : 120);
    return;
  }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  if (l > BS){ return; }   // まだ着いていない
  // いまの所から騎士の跳び方で次のブロックへ跳び、着いた所を突く
  const j = knightNext(i, o, range, -1);
  if (j < 0){ b.aw[2] = -1; return; }
  const dmg = weaponDmg(e), fx = g2w(i % D) + BS / 2, fy = g2w((i / D) | 0) + BS / 2;
  const got = knightHit(c, e, j, KNIGHT_HIT, dmg, now, fx, fy) ? 1 : 0;
  neonArm.knightJumps++; neonArm.knightHits += got;
  b.zapAt = now; b.mx[0] = fx; b.my[0] = fy;   // 跳んだ元 (跳んだ弧の光)
  const jx = g2w(j % D) + BS / 2, jy = g2w((j / D) | 0) + BS / 2;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 駒取り: 着いた所がはじける
    if (awkBlast(c, e, jx, jy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.knightcap, 260)){ neonArm.knightCaps++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 両取り: 着いた所から騎士の跳び方で届く、もう 1 つの所も同時に突く
    const m = knightNext(j, o, range * 1.5, i);
    if (m >= 0){
      if (knightHit(c, e, m, KNIGHT_HIT * B.k, awkDmg(dmg, B.mul), now, jx, jy)){ neonArm.knightForks++; awkCount(e, 2); }
      b.mx[1] = g2w(m % D) + BS / 2; b.my[1] = g2w((m / D) | 0) + BS / 2; b.bigAt = now;
    }
  }
  const C = awkOf(e, 3);
  if (C && now >= b.aw[1]){   // 八方跳び: 着いた所から騎士の跳び方で届く 8 か所を一度に突く
    b.aw[1] = now + C.cd * 1000;
    const gx = j % D, gy = (j / D) | 0, dd = awkDmg(dmg, C.mul);
    hitOwn = c.id;
    for (let k = 0; k < 8; k++){
      const nx = gx + KNIGHT_DX[k], ny = gy + KNIGHT_DY[k];
      if (nx < 1 || ny < 1 || nx > D - 2 || ny > D - 2) continue;
      const x = g2w(nx) + BS / 2, y = g2w(ny) + BS / 2;
      if (cutCircle(x, y, C.r, 1, dd, now, awkHitO, jx, jy, e)) neonArm.bigKnightHits++;
      awkFxAdd(AWK_FX.knightcap, x, y, C.r, now, 240, e);
    }
    hitOwn = 0;
    neonArm.bigKnights++; awkCount(e, 3);
    b.aw[3] = now;   // 八方の光
  }
  b.aw[2] = j;
  if (!c.id) sfxAt("hammer/hit", jx, jy, 0.1, 1.7);
}

/* ---------- 機織りの杼砲 ---------- */
// 撃つたびに、機首の前を杼 (ひ) が横切って 1 段織る: 前のいちばん近いブロック (無ければ loomAt) + 段 × LOOM_ROW の所を、横の半分 loomW の幅で
// LOOM_PT ごとに半径 LOOM_HIT で削る (威力 × loomPct %)。段は撃つたびに奥へ進み (LOOM_ROWS 段で手前へ戻る)、杼の向きは段ごとに折り返す。
// 船ごとの段は loomRow。織った糸の光は loomfx (LOOM_FX のリング)
const loomfx = { x1: new Float32Array(LOOM_FX), y1: new Float32Array(LOOM_FX), x2: new Float32Array(LOOM_FX), y2: new Float32Array(LOOM_FX), at: new Float64Array(LOOM_FX).fill(-1e9), big: new Uint8Array(LOOM_FX), head: 0 };
const loomRow = new Uint8Array(SHIP_ID_MAX);
const LOOM_O = { x: 0, y: 0 };   // 1 段のどこか (loomPass が書く。ほつれの所)
function loomFxAdd(x1, y1, x2, y2, big, now){
  const F = loomfx, k = F.head;
  F.head = (k + 1) % LOOM_FX;
  F.x1[k] = x1; F.y1[k] = y1; F.x2[k] = x2; F.y2[k] = y2; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) から前 (ux, uy) へ at の所を、横の半分 w で、向き dir (+1 / -1) に 1 段織る。当たった点の数を返す
function loomPass(c, e, x, y, ux, uy, at, w, dir, dmg, big, now){
  const cx = x + ux * at, cy = y + uy * at, n = Math.max(1, Math.round(w * 2 / LOOM_PT)), pick = (Math.random() * (n + 1)) | 0;
  let got = 0;
  hitOwn = c.id;
  for (let j = 0; j <= n; j++){
    const s = dir * (-w + j * w * 2 / n), px = cx - uy * s, py = cy + ux * s;
    if (cutCircle(px, py, LOOM_HIT, 1, dmg, now, awkHitO, x, y, e)) got++;
    if (j === pick){ LOOM_O.x = px; LOOM_O.y = py; }
  }
  hitOwn = 0;
  loomFxAdd(cx + uy * w * dir, cy - ux * w * dir, cx - uy * w * dir, cy + ux * w * dir, big, now);
  if (got) c.work();
  return got;
}
function loomFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), mx = m.x, my = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const f0 = warpEntry(mx, my, ux, uy, e.shot.range), base = f0 < 0 ? e.loomAt : f0 + LOOM_HIT * 0.5;   // 織りはじめは前のいちばん近いブロック (無ければ loomAt)
  const row = loomRow[c.id] % LOOM_ROWS, dir = row & 1 ? -1 : 1, at = base + row * LOOM_ROW, w = weaponStat(e, "loomW"), d = Math.max(1, Math.round(weaponDmg(e) * e.loomPct / 100));
  loomRow[c.id] = (row + 1) % LOOM_ROWS;
  neonArm.loomShots++;
  const got = loomPass(c, e, mx, my, ux, uy, at, w, dir, d, false, now);
  neonArm.loomHits += got;
  const A = awkOf(e, 1);
  if (A && got && Math.random() < A.p){   // ほつれ: 織った段のどこかで、ほつれた糸が弾ける
    if (awkBlast(c, e, LOOM_O.x, LOOM_O.y, A.r, awkDmg(d, A.mul), now, AWK_FX.fray, 260)){ neonArm.loomFrays++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 二丁杼: 1 段奥を、逆向きにもう 1 本の杼が織る
    if (loomPass(c, e, mx, my, ux, uy, at + LOOM_ROW, w * B.k, -dir, awkDmg(d, B.mul), false, now)){ neonArm.loomTwins++; awkCount(e, 2); }
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.loom]){   // 大織機: 手前から n 段をいちどに織る
    q[NQ.loom] = now + C.cd * 1000;
    const n = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let j = 0; j < n; j++) neonArm.bigLoomHits += loomPass(c, e, mx, my, ux, uy, base + j * LOOM_ROW, w * C.k, j & 1 ? -1 : 1, dd, true, now);
    neonArm.bigLooms++; awkCount(e, 3);
  }
  if (!c.id) sfxAt("blade/swing", mx, my, 0.12, 1.9);
}

/* ---------- 鋼の独楽 ---------- */
// 撃つたびに左右の翼が交互に、前へ独楽を放つ。独楽は最初に当たったブロックの上に降り、星の表面にそって投げた向きへ
// TOP_GAP 秒ごとに TOP_STEP ずつ回りながら進み、そのたびに足もとを半径 TOP_HIT で削る (topSpin 回。威力 × topPct %)。
// 回っている独楽は topQ (TOP_MAX のリング)。種類 kind: 0 = ふつう / 1 = 止まるときに弾ける (はじき独楽) / 2 = 二つ独楽 / 3 = 大独楽
const topQ = { x: new Float32Array(TOP_MAX), y: new Float32Array(TOP_MAX), ux: new Float32Array(TOP_MAX), uy: new Float32Array(TOP_MAX), r: new Float32Array(TOP_MAX),
  dmg: new Float32Array(TOP_MAX), next: new Float64Array(TOP_MAX), born: new Float64Array(TOP_MAX).fill(-1e9), left: new Uint16Array(TOP_MAX), own: new Uint8Array(TOP_MAX), eq: new Uint16Array(TOP_MAX),
  kind: new Uint8Array(TOP_MAX), pop: new Uint8Array(TOP_MAX), on: new Uint8Array(TOP_MAX), n: 0, head: 0 };
function topAdd(c, e, x, y, ux, uy, spins, r, dmg, kind, pop, now){
  const Q = topQ, k = Q.head;
  Q.head = (k + 1) % TOP_MAX;
  if (!Q.on[k]) Q.n++;
  Q.x[k] = x; Q.y[k] = y; Q.ux[k] = ux; Q.uy[k] = uy; Q.r[k] = r; Q.dmg[k] = dmg; Q.next[k] = now; Q.born[k] = now; Q.left[k] = spins;
  Q.own[k] = c.id; Q.eq[k] = e.awkI; Q.kind[k] = kind; Q.pop[k] = pop ? 1 : 0; Q.on[k] = 1;
}
// (x, y) から向き a へ独楽を放つ。最初に当たったブロックの上に降りたら true
function topThrow(c, e, x, y, a, spins, r, dmg, kind, pop, now){
  const ux = Math.cos(a), uy = Math.sin(a), d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return false;
  topAdd(c, e, x + ux * d0, y + uy * d0, ux, uy, spins, r, dmg, kind, pop, now);
  return true;
}
function topFire(c, e, now){
  const s = neonArm.topThrows++ & 1, m = gunMuzzle(c, e.muzzles[s]), mx = m.x, my = m.y, a = c.body.angle, spins = Math.round(weaponStat(e, "topSpin"));
  const d = Math.max(1, Math.round(weaponDmg(e) * e.topPct / 100)), A = awkOf(e, 1);
  topThrow(c, e, mx, my, a, spins, TOP_HIT, d, 0, A && Math.random() < A.p, now);
  const B = awkOf(e, 2);
  if (B){   // 二つ独楽: もう一方の翼から、逆へ回る独楽をもう 1 つ (長く回る)
    const m2 = gunMuzzle(c, e.muzzles[1 - s]);
    topThrow(c, e, m2.x, m2.y, a + Math.PI * 0.12 * (s ? 1 : -1), Math.round(spins * B.k), TOP_HIT, awkDmg(d, B.mul), 2, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.top]){   // 大独楽: 大きな独楽が長く回って広く削る
    if (topThrow(c, e, mx, my, a, Math.round(spins * C.k), C.r, awkDmg(d, C.mul), 3, false, now)){
      q[NQ.top] = now + C.cd * 1000;
      neonArm.bigTops++; awkCount(e, 3);
    }
  }
  if (!c.id) sfxAt("blade/swing", mx, my, 0.14, 1.2);
}
// 回っている独楽を進める (TOP_GAP 秒ごとに 1 歩)
function topsStep(now){
  const Q = topQ;
  if (!Q.n) return;
  for (let k = 0; k < TOP_MAX; k++){
    if (!Q.on[k] || now < Q.next[k]) continue;
    const c = SHIPS[Q.own[k]], e = EQUIPS[AWK_KEYS[Q.eq[k]]];
    if (!c || !e || !c.live() || c.docked()){ Q.on[k] = 0; Q.n--; continue; }
    Q.next[k] = now + TOP_GAP * 1000;
    hitOwn = c.id;
    const got = cutCircle(Q.x[k], Q.y[k], Q.r[k], 1, Q.dmg[k], now, awkHitO, Q.x[k] - Q.ux[k] * BS, Q.y[k] - Q.uy[k] * BS, e) ? 1 : 0;
    hitOwn = 0;
    neonArm.topSpins++;
    if (got){
      c.work();
      const kd = Q.kind[k];
      if (kd === 2){ neonArm.topTwins++; awkCount(e, 2); }
      else if (kd === 3) neonArm.bigTopHits++;
      else neonArm.topHits++;
    }
    const step = Q.kind[k] === 3 ? TOP_STEP * 1.5 : TOP_STEP;
    if (--Q.left[k] > 0 && skipLand(Q.x[k], Q.y[k], Q.ux[k], Q.uy[k], step)){
      const nx = SKIP_O.x, ny = SKIP_O.y, dx = nx - Q.x[k], dy = ny - Q.y[k], l = Math.hypot(dx, dy) || 1;
      Q.ux[k] = dx / l; Q.uy[k] = dy / l; Q.x[k] = nx; Q.y[k] = ny;
      continue;
    }
    Q.on[k] = 0; Q.n--; Q.born[k] = -1e9;
    if (Q.pop[k]){   // はじき独楽: 止まるときに弾けて、まわりを削る
      const A = awkOf(e, 1);
      if (A){ awkBlast(c, e, Q.x[k], Q.y[k], A.r, awkDmg(Q.dmg[k], A.mul), now, AWK_FX.topflick, 300); neonArm.topFlicks++; awkCount(e, 1); }
    }
  }
}

/* ---------- ぜんまいの玉 ---------- */
// はじけた所から、巻いたぜんまいがほどけるように渦巻きが外へ広がり、SPRING_GAP ごとに渦の上の点が小さく爆ぜる。
// 爆ぜる点は springQ (SPRING_MAX のリング) に入れておき、時刻が来たら当てる (springStep)。kind = 0 ぜんまい / 1 反動 / 2 二重ぜんまい / 3 大ぜんまい
const springQ = { x: new Float32Array(SPRING_MAX), y: new Float32Array(SPRING_MAX), px: new Float32Array(SPRING_MAX), py: new Float32Array(SPRING_MAX),
  t: new Float64Array(SPRING_MAX).fill(-1e9), lit: new Float64Array(SPRING_MAX).fill(-1e9), r: new Float32Array(SPRING_MAX), dmg: new Int32Array(SPRING_MAX),
  own: new Uint8Array(SPRING_MAX), eq: new Uint8Array(SPRING_MAX), kind: new Uint8Array(SPRING_MAX), on: new Uint8Array(SPRING_MAX), n: 0, head: 0 };
function springAdd(c, e, px, py, x, y, r, dmg, at, kind){
  const Q = springQ, k = Q.head;
  Q.head = (k + 1) % SPRING_MAX;
  if (!Q.on[k]) Q.n++;
  Q.px[k] = px; Q.py[k] = py; Q.x[k] = x; Q.y[k] = y; Q.r[k] = r; Q.dmg[k] = dmg; Q.t[k] = at; Q.lit[k] = -1e9;
  Q.own[k] = c.id; Q.eq[k] = e.awkI; Q.kind[k] = kind; Q.on[k] = 1;
}
// (x, y) を中心に、向き a から回る向き dir (1 / -1) へ、長さ len の渦巻きを敷く (半径は 1 点ごとに grow ずつ広がる)。敷いた点の数を返す
function springLay(c, e, x, y, a, dir, len, grow, r, dmg, at0, kind){
  const n = Math.max(2, Math.round(len / SPRING_STEP));
  let rad = SPRING_R0, px = x, py = y;
  for (let s = 0; s < n; s++){
    a += dir * SPRING_STEP / Math.max(SPRING_R0, rad);   // 同じ間かくで回る (内側ほど速く回る)
    rad += grow;
    const nx = x + Math.cos(a) * rad, ny = y + Math.sin(a) * rad;
    springAdd(c, e, px, py, nx, ny, r, dmg, at0 + s * SPRING_GAP * 1000, kind);
    px = nx; py = ny;
  }
  return n;
}
function springBoom(c, e, x, y, dmg, now){
  const len = weaponStat(e, "springLen"), d = Math.max(1, Math.round(dmg * e.springPct / 100)), a = Math.random() * Math.PI * 2;
  neonArm.springBooms++;
  const n = springLay(c, e, x, y, a, 1, len, SPRING_GROW, SPRING_HIT, d, now + SPRING_GAP * 1000, 0);
  const endAt = now + (n + 1) * SPRING_GAP * 1000;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p) springAdd(c, e, x, y, x, y, A.r, awkDmg(d, A.mul), endAt, 1);   // 反動: ほどけきると、中心がはね返って大きく爆ぜる
  const B = awkOf(e, 2);
  if (B) springLay(c, e, x, y, a + Math.PI, -1, len * B.k, SPRING_GROW, SPRING_HIT, awkDmg(d, B.mul), now + SPRING_GAP * 1000, 2);   // 二重ぜんまい: 逆巻きにもう 1 本
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.spring]){   // 大ぜんまい: 太い渦巻きが大きく広がる
    q[NQ.spring] = now + C.cd * 1000;
    springLay(c, e, x, y, a + Math.PI * 0.5, 1, len * C.k, SPRING_GROW * 2, C.r, awkDmg(d, C.mul), now + SPRING_GAP * 1000, 3);
    neonArm.bigSprings++; awkCount(e, 3);
  }
  if (!c.id) sfxAt("bomb/spore", x, y, 0.12, 1.8);
}
function springStep(now){
  const Q = springQ;
  if (!Q.n) return;
  for (let k = 0; k < SPRING_MAX; k++){
    if (!Q.on[k] || now < Q.t[k]) continue;
    Q.on[k] = 0; Q.n--; Q.lit[k] = now;
    const c = SHIPS[Q.own[k]], e = EQUIPS[AWK_KEYS[Q.eq[k]]], kind = Q.kind[k];
    if (!c || !e || !c.live() || c.docked()) continue;
    if (kind === 1){
      awkBlast(c, e, Q.x[k], Q.y[k], Q.r[k], Q.dmg[k], now, AWK_FX.recoil, 300);   // 当たらなくても、はね返った光は出す
      neonArm.springBacks++; awkCount(e, 1);
      continue;
    }
    hitOwn = c.id;
    const got = cutCircle(Q.x[k], Q.y[k], Q.r[k], 1, Q.dmg[k], now, awkHitO, Q.px[k], Q.py[k], e) ? 1 : 0;
    hitOwn = 0;
    neonArm.springPops++;
    if (!got) continue;
    c.work();
    if (kind === 0) neonArm.springHits++;
    else if (kind === 2){ neonArm.springTwins++; awkCount(e, 2); }
    else neonArm.bigSpringHits++;
  }
}

/* ---------- 鑿の石工 ---------- */
// まわりに空気の面がいちばん多い (いちばん出っぱった) むき出しのブロックを選んで、鑿で削る。面が多いほど強く削る
// セル i の上下左右のうち空気の数 (生きていなければ 0)
function chiselFaces(i){
  const gx = i % D, gy = (i / D) | 0;
  if (gx < 1 || gy < 1 || gx > D - 2 || gy > D - 2 || !blockAlive(gx, gy)) return 0;
  return (blockAlive(gx - 1, gy) ? 0 : 1) + (blockAlive(gx + 1, gy) ? 0 : 1) + (blockAlive(gx, gy - 1) ? 0 : 1) + (blockAlive(gx, gy + 1) ? 0 : 1);
}
// o から range 以内で、空気の面がいちばん多いむき出しのブロック (skip は選ばない)。無ければ -1。面の数は CHISEL_O.f
const CHISEL_O = { f: 0 };
function chiselFind(o, range, skip){
  const g0x = Math.max(1, w2g(o.x - range)), g1x = Math.min(D - 2, w2g(o.x + range)), g0y = Math.max(1, w2g(o.y - range)), g1y = Math.min(D - 2, w2g(o.y + range));
  const r2 = range * range;
  let best = -1, bf = 0, bd = 1e18;
  for (let gy = g0y; gy <= g1y; gy++){
    const wy = g2w(gy) + BS / 2 - o.y;
    for (let gx = g0x; gx <= g1x; gx++){
      const i = gy * D + gx;
      if (i === skip || LIGHT[i] !== 1) continue;
      const wx = g2w(gx) + BS / 2 - o.x, d2 = wx * wx + wy * wy;
      if (d2 > r2) continue;
      const f = chiselFaces(i);
      if (!f || f < bf || (f === bf && d2 >= bd)) continue;
      best = i; bf = f; bd = d2;
    }
  }
  CHISEL_O.f = bf;
  return best;
}
// 面の数 f のブロックへ当てる威力 (面が 1 つ増えるごとに 25% 強く)
const chiselDmg = (dmg, f) => Math.max(1, Math.round(dmg * (1 + (f - 1) * CHISEL_FACE)));
function chiselHit(c, e, i, r, dmg, now, fromX, fromY){
  hitOwn = c.id;
  const got = cutCircle(g2w(i % D) + BS / 2, g2w((i / D) | 0) + BS / 2, r, 1, dmg, now, awkHitO, fromX, fromY, e);
  hitOwn = 0;
  return got;
}
function chiselStep(b, c, e, o, live, dt, now){
  let i = b.aw[2];
  if (i <= 0) i = -1;   // 0 = 付け替えたばかり
  let tx = o.x + Math.cos(b.orbit) * BOT_ORBIT_R, ty = o.y + Math.sin(b.orbit) * BOT_ORBIT_R * 0.8;
  if (i >= 0){ tx = g2w(i % D) + BS / 2; ty = g2w((i / D) | 0) + BS / 2; }
  else b.orbit = (b.orbit + dt * 0.8) % (Math.PI * 2);
  const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy);
  if (l > 1){ const k = Math.min(1, e.speed * (i >= 0 ? 3 : 1) * dt / l); b.x += dx * k; b.y += dy * k; }
  if (Math.abs(dx) > 0.5) b.face = dx < 0 ? -1 : 1;
  if (!live || c.docked() || now < b.aw[0]) return;
  const range = weaponStat(e, "range");
  if (i < 0 || !chiselFaces(i) || LIGHT[i] !== 1){   // 次に削る所を選び直す
    i = chiselFind(o, range, -1); b.aw[2] = i;
    b.aw[0] = now + (i < 0 ? 200 : 120);
    return;
  }
  b.aw[0] = now + 1000 / weaponStat(e, "hz");
  if (l > BS){ return; }   // まだ着いていない
  const f = chiselFaces(i), dmg = weaponDmg(e), ix = g2w(i % D) + BS / 2, iy = g2w((i / D) | 0) + BS / 2;
  const got = chiselHit(c, e, i, CHISEL_HIT, chiselDmg(dmg, f), now, b.x, b.y) ? 1 : 0;
  neonArm.chiselCuts++; neonArm.chiselHits += got;
  b.zapAt = now;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 欠け飛び: 削った欠けが、となりの生きているブロックへ飛んではじける
    const gx = i % D, gy = (i / D) | 0, s = (Math.random() * 4) | 0;
    let hx = ix, hy = iy;   // となりに生きているブロックが無ければ、削った所ではじける
    for (let m = 0; m < 4; m++){
      const k = (s + m) & 3, nx = gx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = gy + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (!blockAlive(nx, ny)) continue;
      hx = g2w(nx) + BS / 2; hy = g2w(ny) + BS / 2;
      break;
    }
    awkBlast(c, e, hx, hy, A.r, awkDmg(dmg, A.mul), now, AWK_FX.chip, 240);
    neonArm.chiselChips++; awkCount(e, 1);
  }
  const B = awkOf(e, 2);
  if (B){   // 二本鑿: 2 番目に出っぱったブロックも同時に削る
    const m = chiselFind(o, range, i);
    if (m >= 0){
      if (chiselHit(c, e, m, CHISEL_HIT * B.k, awkDmg(chiselDmg(dmg, CHISEL_O.f), B.mul), now, ix, iy)){ neonArm.chiselTwins++; awkCount(e, 2); }
      b.mx[1] = g2w(m % D) + BS / 2; b.my[1] = g2w((m / D) | 0) + BS / 2; b.bigAt = now;
    }
  }
  const C = awkOf(e, 3);
  if (C && now >= b.aw[1]){   // 大彫刻: まわりの出っぱった (面が 2 つ以上の) ブロックを n 個まで、まとめて削る
    b.aw[1] = now + C.cd * 1000;
    const g0x = Math.max(1, w2g(o.x - range)), g1x = Math.min(D - 2, w2g(o.x + range)), g0y = Math.max(1, w2g(o.y - range)), g1y = Math.min(D - 2, w2g(o.y + range));
    const dd = awkDmg(dmg, C.mul), mx = Math.round(C.n), r2 = range * range;
    let cnt = 0;
    hitOwn = c.id;
    for (let gy = g0y; gy <= g1y && cnt < mx; gy++){
      for (let gx = g0x; gx <= g1x && cnt < mx; gx++){
        const j = gy * D + gx;
        if (LIGHT[j] !== 1) continue;
        const x = g2w(gx) + BS / 2, y = g2w(gy) + BS / 2;
        if ((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y) > r2 || chiselFaces(j) < 2) continue;
        cnt++;
        if (cutCircle(x, y, C.r, 1, dd, now, awkHitO, b.x, b.y, e)) neonArm.bigChiselHits++;
        awkFxAdd(AWK_FX.chip, x, y, C.r, now, 240, e);
      }
    }
    hitOwn = 0;
    neonArm.bigChisels++; awkCount(e, 3);
    b.aw[3] = now;   // 大彫刻の光
  }
  if (!c.id) sfxAt("hammer/hit", ix, iy, 0.1, 2.1);
}

/* ---------- 電信の打鍵砲 ---------- */
// 撃つたびに 1 字ぶんの信号 (MORSE の点と線) を、機首の前の最初のブロックから奥へ打ち込む。
// 点 = その所を半径 MORSE_HIT で 1 回 / 線 = MORSE_DASH の長さを 3 点で削る (威力 × morsePct %)。字は撃つたびに次へ進む (船ごとの morseIdx)。
// 打った点と線の光は morsefx (MORSE_FX のリング)
const MORSE = ["...", "---", "...", ".-", "-...", "-.-.", "..-.", "--.", "....", ".---", "-.-", ".-..", "--", "-.", "---.", ".--."];   // 打つ字の並び (はじめは SOS)
const morsefx = { x1: new Float32Array(MORSE_FX), y1: new Float32Array(MORSE_FX), x2: new Float32Array(MORSE_FX), y2: new Float32Array(MORSE_FX), at: new Float64Array(MORSE_FX).fill(-1e9), big: new Uint8Array(MORSE_FX), head: 0 };
const morseIdx = new Uint8Array(SHIP_ID_MAX);
const MORSE_O = { x: 0, y: 0 };   // 打った点か線のどこか (morseLine が書く。雑音の所)
function morseFxAdd(x1, y1, x2, y2, big, now){
  const F = morsefx, k = F.head;
  F.head = (k + 1) % MORSE_FX;
  F.x1[k] = x1; F.y1[k] = y1; F.x2[k] = x2; F.y2[k] = y2; F.at[k] = now; F.big[k] = big ? 1 : 0;
}
// (x, y) から前 (ux, uy) の start の所から、字 code の点と線を打つ。当たった数を返す
function morseLine(c, e, x, y, ux, uy, start, code, r, dmg, big, now){
  let s = start, got = 0;
  const pick = (Math.random() * code.length) | 0;
  hitOwn = c.id;
  for (let j = 0; j < code.length; j++){
    const px = x + ux * s, py = y + uy * s;
    if (code.charCodeAt(j) === 46){   // 点
      if (cutCircle(px, py, r, 1, dmg, now, awkHitO, x, y, e)) got++;
      morseFxAdd(px, py, px, py, big, now);
      s += r * 2 + MORSE_SP;
    } else {   // 線
      for (let m = 0; m < 3; m++) if (cutCircle(px + ux * MORSE_DASH * m / 2, py + uy * MORSE_DASH * m / 2, r, 1, dmg, now, awkHitO, x, y, e)) got++;
      morseFxAdd(px, py, px + ux * MORSE_DASH, py + uy * MORSE_DASH, big, now);
      s += MORSE_DASH + r * 2 + MORSE_SP;
    }
    if (j === pick){ MORSE_O.x = px; MORSE_O.y = py; }
  }
  hitOwn = 0;
  if (got) c.work();
  return got;
}
function morseFire(c, e, now){
  const m = gunMuzzle(c, e.muzzles[0]), mx = m.x, my = m.y, a = c.body.angle, ux = Math.cos(a), uy = Math.sin(a);
  const d0 = warpEntry(mx, my, ux, uy, e.shot.range), start = d0 < 0 ? e.morseAt : d0 + MORSE_HIT;
  const code = MORSE[morseIdx[c.id] % MORSE.length], d = Math.max(1, Math.round(weaponDmg(e) * e.morsePct / 100));
  morseIdx[c.id] = (morseIdx[c.id] + 1) % MORSE.length;
  neonArm.morseShots++;
  const got = morseLine(c, e, mx, my, ux, uy, start, code, MORSE_HIT, d, false, now);
  neonArm.morseHits += got;
  const A = awkOf(e, 1);
  if (A && Math.random() < A.p){   // 雑音: 打った信号のどこかで、雑音がはじける
    if (awkBlast(c, e, MORSE_O.x, MORSE_O.y, A.r, awkDmg(d, A.mul), now, AWK_FX.static, 260)){ neonArm.morseStatics++; awkCount(e, 1); }
  }
  const B = awkOf(e, 2);
  if (B){   // 二本の電線: 横にずれたもう 1 本の電線にも同じ字を打つ (点と線が太い)
    const s = (neonArm.morseShots & 1) ? MORSE_WIRE : -MORSE_WIRE;
    if (morseLine(c, e, mx - uy * s, my + ux * s, ux, uy, start, code, MORSE_HIT * B.k, awkDmg(d, B.mul), false, now)){ neonArm.morseTwins++; awkCount(e, 2); }
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.morse]){   // 一斉送信: 扇に n 本、長い信号 (SOS をくり返す) を打つ
    q[NQ.morse] = now + C.cd * 1000;
    const n = Math.round(C.n), dd = awkDmg(d, C.mul);
    for (let j = 0; j < n; j++){
      const b = a + (j - (n - 1) / 2) * 0.22, vx = Math.cos(b), vy = Math.sin(b);
      let s = start;
      for (let w = 0; w < Math.round(C.k); w++){
        neonArm.bigMorseHits += morseLine(c, e, mx, my, vx, vy, s, MORSE[w % 3], MORSE_HIT, dd, true, now);
        s += MORSE_LONG;
      }
    }
    neonArm.bigMorses++; awkCount(e, 3);
  }
  if (!c.id) sfxAt("crystal/tap", mx, my, 0.08, 1.6);
}

/* ---------- 鉄の熊手 ---------- */
// 撃つたびに左右の翼が交互に、前の最初のブロックの奥へ熊手の爪 rakeN 本を (横の半分 RAKE_W に並べて) 打ち込み、
// 爪は RAKE_GAP 秒ごとに RAKE_STEP ずつ船の側へかき寄せながら、そのたびに半径 RAKE_HIT で削る (RAKE_STEPS 歩。威力 × rakePct %)。
// かき寄せている爪は rakeQ (RAKE_MAX のリング)。kind: 0 = ふつう / 2 = 二本熊手 / 3 = 大熊手。pop = 止まるときに土くれがはじける
const rakeQ = { x: new Float32Array(RAKE_MAX), y: new Float32Array(RAKE_MAX), ux: new Float32Array(RAKE_MAX), uy: new Float32Array(RAKE_MAX), r: new Float32Array(RAKE_MAX),
  dmg: new Float32Array(RAKE_MAX), next: new Float64Array(RAKE_MAX), left: new Uint8Array(RAKE_MAX), own: new Uint8Array(RAKE_MAX), eq: new Uint16Array(RAKE_MAX),
  kind: new Uint8Array(RAKE_MAX), pop: new Uint8Array(RAKE_MAX), on: new Uint8Array(RAKE_MAX), n: 0, head: 0 };
function rakeAdd(c, e, x, y, ux, uy, steps, r, dmg, kind, pop, now){
  const Q = rakeQ, k = Q.head;
  Q.head = (k + 1) % RAKE_MAX;
  if (!Q.on[k]) Q.n++;
  Q.x[k] = x; Q.y[k] = y; Q.ux[k] = ux; Q.uy[k] = uy; Q.r[k] = r; Q.dmg[k] = dmg; Q.next[k] = now; Q.left[k] = steps;
  Q.own[k] = c.id; Q.eq[k] = e.awkI; Q.kind[k] = kind; Q.pop[k] = pop ? 1 : 0; Q.on[k] = 1;
}
// (x, y) から向き a の前の最初のブロックの奥へ、n 本の爪を横の半分 w に並べて打ち込む。打ち込めたら true
function rakeThrow(c, e, x, y, a, n, w, steps, r, dmg, kind, pop, now){
  const ux = Math.cos(a), uy = Math.sin(a), d0 = warpEntry(x, y, ux, uy, e.shot.range);
  if (d0 < 0) return false;
  const cx = x + ux * (d0 + RAKE_DIG), cy = y + uy * (d0 + RAKE_DIG);
  for (let j = 0; j < n; j++){
    const s = n > 1 ? -w + j * w * 2 / (n - 1) : 0;
    rakeAdd(c, e, cx - uy * s, cy + ux * s, -ux, -uy, steps, r, dmg, kind, pop && j === (n >> 1), now);   // 土くれは真ん中の爪だけ
  }
  return true;
}
function rakeFire(c, e, now){
  const s = neonArm.rakeThrows++ & 1, m = gunMuzzle(c, e.muzzles[s]), mx = m.x, my = m.y, a = c.body.angle, n = Math.round(weaponStat(e, "rakeN"));
  const d = Math.max(1, Math.round(weaponDmg(e) * e.rakePct / 100)), A = awkOf(e, 1);
  rakeThrow(c, e, mx, my, a, n, RAKE_W, RAKE_STEPS, RAKE_HIT, d, 0, A && Math.random() < A.p, now);
  const B = awkOf(e, 2);
  if (B){   // 二本熊手: もう一方の翼からも、長くかき寄せる熊手を
    const m2 = gunMuzzle(c, e.muzzles[1 - s]);
    rakeThrow(c, e, m2.x, m2.y, a, n, RAKE_W, Math.round(RAKE_STEPS * B.k), RAKE_HIT, awkDmg(d, B.mul), 2, false, now);
  }
  const C = awkOf(e, 3), q = c.awk;
  if (C && now >= q[NQ.rake]){   // 大熊手: 幅の広い大きな熊手で、太い爪 n 本をかき寄せる
    if (rakeThrow(c, e, mx, my, a, Math.round(C.n), RAKE_W * C.k, RAKE_STEPS, C.r, awkDmg(d, C.mul), 3, false, now)){
      q[NQ.rake] = now + C.cd * 1000;
      neonArm.bigRakes++; awkCount(e, 3);
    }
  }
  if (!c.id) sfxAt("blade/swing", mx, my, 0.12, 0.8);
}
// かき寄せている爪を進める (RAKE_GAP 秒ごとに 1 歩)
function rakesStep(now){
  const Q = rakeQ;
  if (!Q.n) return;
  for (let k = 0; k < RAKE_MAX; k++){
    if (!Q.on[k] || now < Q.next[k]) continue;
    const c = SHIPS[Q.own[k]], e = EQUIPS[AWK_KEYS[Q.eq[k]]];
    if (!c || !e || !c.live() || c.docked()){ Q.on[k] = 0; Q.n--; continue; }
    Q.next[k] = now + RAKE_GAP * 1000;
    hitOwn = c.id;
    const got = cutCircle(Q.x[k], Q.y[k], Q.r[k], 1, Q.dmg[k], now, awkHitO, Q.x[k] - Q.ux[k] * BS, Q.y[k] - Q.uy[k] * BS, e) ? 1 : 0;
    hitOwn = 0;
    neonArm.rakeSteps++;
    if (got){
      c.work();
      const kd = Q.kind[k];
      if (kd === 2){ neonArm.rakeTwins++; awkCount(e, 2); }
      else if (kd === 3) neonArm.bigRakeHits++;
      else neonArm.rakeHits++;
    }
    Q.x[k] += Q.ux[k] * RAKE_STEP; Q.y[k] += Q.uy[k] * RAKE_STEP;
    if (--Q.left[k] > 0) continue;
    Q.on[k] = 0; Q.n--;
    if (Q.pop[k]){   // 土くれ: かき寄せ終えた所で、集めた土くれがはじける
      const A = awkOf(e, 1);
      if (A){ awkBlast(c, e, Q.x[k], Q.y[k], A.r, awkDmg(Q.dmg[k], A.mul), now, AWK_FX.clod, 300); neonArm.rakeClods++; awkCount(e, 1); }
    }
  }
}

/* ---------- まとめ ---------- */
// 飛び道具を撃った (game/gun.js の gunStep から。前にブロックがあるときだけ)
function neonGunFire(c, e, now){
  if (e.key === "gun_tick") tickBell(c, e, now);
  else if (e.key === "gun_horn") hornBlast(c, e, now);
  else if (e.key === "gun_glass") glassFire(c, e, now);
  else if (e.key === "gun_mortar") mortarVolley(c, e, now);
  else if (e.key === "scythe_mist") scytheRing(c, e, now);
  else if (e.key === "gun_tube") tubeCity(c, e, now);
  else if (e.key === "umb_mist") umbStorm(c, e, now);
  else if (e.key === "gun_heat") heatGlow(c, e, now);
  else if (e.key === "wire_saw") wireSweep(c, e, now);
  else if (e.key === "gun_arc") arcCloud(c, e, now);
  else if (e.key === "plane_paper") planeFleet(c, e, now);
  else if (e.key === "gun_gatling") gatBarrage(c, e, now);
  else if (e.key === "fist_spring") fistHaymaker(c, e, now);
  else if (e.key === "gun_fork") forkGrand(c, e, now);
  else if (e.key === "bubble_soap") bubbleStorm(c, e, now);
  else if (e.key === "gun_sign") signGrand(c, e, now);
  else if (e.key === "yoyo_steel") yoyoWorld(c, e, now);
  else if (e.key === "gun_rail") railGrand(c, e, now);
  else if (e.key === "net_iron") netGrand(c, e, now);
  else if (e.key === "gun_twig") twigGrand(c, e, now);
  else if (e.key === "pin_sew") pinGrand(c, e, now);
  else if (e.key === "gun_helix") helixGrand(c, e, now);
  else if (e.key === "pinch_iron") pinchGrand(c, e, now);
  else if (e.key === "gun_warp") warpGrand(c, e, now);
  else if (e.key === "grind_iron") grindGrand(c, e, now);
  else if (e.key === "gun_rod") rodGrand(c, e, now);
  else if (e.key === "wind_spring") windGrand(c, e, now);
  else if (e.key === "stamp_type") stampGrand(c, e, now);
}
// 弾が当たった (game/gun.js の shotHit から。当たって耐久が残っているときだけ)
function neonShotHit(c, e, i, x, y, a, dmg, now){
  if (c.docked()) return;
  if (e.fuse) tickStick(c, e, i, x, y, dmg, now);
  else if (e.shard) shardBurst(c, e, i, x, y, a, dmg, now);
}
// 全部消す (game/gun.js の shotsClear から)
function neonArmsClear(){
  ticks.live.fill(0); ticks.n = 0; ticks.fx.fill(-1e9);
  shards.live.fill(0); shards.n = 0;
  waves.live.fill(0); waves.n = 0;
  gas.live.fill(0); gas.n = 0; gas.fx.fill(-1e9); gas.lastFx = -1e9;
  rust.live.fill(0); rust.n = 0; if (rustOn) rustOn.fill(0);
  hooks.st.fill(0); hooks.n = 0;
  shells.live.fill(0); shells.n = 0; shells.fxAt.fill(-1e9);
  bats.out.fill(0);
  sweeps.at.fill(-1e9); sweeps.last = -1e9; reapLater.at.fill(0); reapLater.n = 0;
  tolls.live.fill(0); tolls.n = 0;
  tubes.live.fill(0); tubes.n = 0; tubes.last.fill(-1);
  fireLater.live.fill(0); fireLater.cnt = 0;
  mice.live.fill(0); mice.n = 0;
  heats.live.fill(0); heats.n = 0; heats.bt.fill(-1e9);
  wires.at.fill(-1e9);
  wedges.live.fill(0); wedges.n = 0;
  lamps.at.fill(-1e9);
  arcs.at.fill(-1e9);
  planes.live.fill(0); planes.n = 0;
  boilers.live.fill(0); boilers.n = 0; jets.at.fill(-1e9);
  gatSpin.fill(0); gatBarr.fill(0); punches.at.fill(-1e9);
  spiders.on.fill(0); spiders.tgt.fill(-1);
  forks.at.fill(-1e9); forkLast.fill(-1);
  bubbles.live.fill(0); bubbles.n = 0; bubbles.popAt.fill(-1e9);
  crackers.live.fill(0); crackers.n = 0; crackers.fx.fill(-1e9);
  organs.live.fill(0); organs.n = 0;
  signs.at.fill(-1e9); yoyos.st.fill(0); yoyos.n = 0; yloops.at.fill(-1e9);
  dominos.live.fill(0); dominos.n = 0; dtiles.at.fill(-1e9); wisps.on.fill(0);
  rails.at.fill(-1e9); nets.live.fill(0); nets.n = 0; netfx.at.fill(-1e9);
  anchors.live.fill(0); anchors.n = 0;
  twigs.live.fill(0); twigs.n = 0; pins.live.fill(0); pins.n = 0; pinfx.at.fill(-1e9);
  vorts.live.fill(0); vorts.n = 0;
  helices.live.fill(0); helices.n = 0; pinchfx.at.fill(-1e9);
  smokes.live.fill(0); smokes.n = 0;
  warpfx.at.fill(-1e9); grindfx.at.fill(-1e9); crossfx.at.fill(-1e9);
  rods.live.fill(0); rods.n = 0; rodfx.at.fill(-1e9); windfx.at.fill(-1e9); windT.fill(0);
  gratefx.at.fill(-1e9); quakefx.at.fill(-1e9); stampfx.at.fill(-1e9); tetherfx.at.fill(-1e9); tetherPt.t.fill(-1e9); camfx.at.fill(-1e9); skipfx.at.fill(-1e9); fuseQ.on.fill(0); fuseQ.n = 0; fuseQ.lit.fill(-1e9); loomfx.at.fill(-1e9); loomRow.fill(0); topQ.on.fill(0); topQ.n = 0; springQ.on.fill(0); springQ.n = 0; springQ.lit.fill(-1e9); morsefx.at.fill(-1e9); rakeQ.on.fill(0); rakeQ.n = 0;
}
// 毎フレーム (game/loop.js)
function updateNeonArms(dt, now){
  ticksStep(now);
  shardsStep(dt, now);
  wavesStep(dt, now);
  gasStep(now);
  rustStep(now);
  hooksStep(dt, now);
  shellsStep(dt, now);
  reapStep(now);
  tollsStep(now);
  tubesStep(now);
  fireLaterStep(now);
  miceStep(dt, now);
  heatsStep(now);
  wedgesStep(now);
  planesStep(dt, now);
  boilersStep(now);
  bubblesStep(dt, now);
  crackersStep(now);
  organsStep(dt, now);
  yoyosStep(dt, now);
  netsStep(dt, now);
  anchorsStep(now);
  twigsStep(dt, now);
  pinsStep(now);
  vortsStep(now);
  helixesStep(dt, now);
  smokesStep(now);
  rodsStep(now);
  dominosStep(now);
  fuseStep(now);
  topsStep(now);
  springStep(now);
  rakesStep(now);
}
