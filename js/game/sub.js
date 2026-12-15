"use strict";
/* =========================================================
   game/sub.js - サブ機 (フラグメントで買う。最大 SUB_MAX = 4 機。自分で考えて掘り、積み荷を持ち帰り、基地で修復する) と、船の形

   船 (SHIPS): 武器の処理 (game/drill.js・blade.js・bot.js・bomb.js) は「船」を受け取って動く。
     自機 = SHIP_MAIN (id 0) / サブ機 k = subs[k].ship (id k + 1)。SHIPS = [自機, サブ機 1〜4] (持っていないサブ機は active() が false)
     { id, body (位置と向き: x, y, angle, vx, vy, moving), eq() 装備, active() 動いているか, live() 耐久が残っているか,
       docked() 入港中か, work() 「掘っている」にする, drill・blade (武器の状態), guns (飛び道具: game/gun.js), bombW (ボムを投げる間隔), bots (ボット 3 体),
                awk (覚醒の大技の間かく: game/awake.js) }

   サブ機のきまり (ユーザーの指示: 完全に独立して、自機と同じように 採掘 → 素材を持ち帰る → 耐久を回復 をくり返す)
   - 宇宙基地でフラグメントで買う (subBuy)。値段は 1 機目から順に SUB_COSTS (data/station.js: 1,000 / 7,000 / 18,000 / 60,000)。
     持てる数は星ごとの上限 SUB_STAGE_MAX まで (掘り進みの条件は無い = ユーザーの指示)。しくみは 4 機まで動く
     右パネルの「機体」のタブ (ui/panel.js)。発着台は基地の誘導路の上に横に並ぶ (SUB_PAD_DX)
   - 持っているサブ機は state.subs (1 機 = { x, y, angle, hp, equip, cargo, sk, prio })。動きの状態は subs[k] (セーブしない)
   - 装備は、どの機体も付けていない装備 (予備) を付ける (装備モーダルの見出しで機体を切り替える: ui/equip-modal.js)。
     装備は1つずつなので、付けるとほかの機体からは外れる
   - 耐久・積み荷は自機と同じきまり: 基地の外で 時間・掘る で耐久が減る (data/ship.js の ENERGY_*。深いほど早い: energyMul) / 拾った素材は積み荷へ (積載量まで) /
     入港すると倉庫へ移り、大水晶の共鳴も溜まり、持ち帰った分の経験値が自機に入る (deliverXp。ユーザーの指示) / 修復は 1 秒に repairRate() ずつ /
     耐久が尽きると積み荷の半分 (DROP_PCT) をその場に落とし (落とし物になる。だれでも拾える)、宇宙基地へ引き戻される
   - **建てた増設基地も港として使う** (ユーザーの指示: サブ機も建設した拠点を活用して休む): 帰るときは 宇宙基地と、建てた増設基地 (格納庫に積み荷が全部入るもの) の
     うち いちばん近い港へ (subPortPick。深さの倍率も入れた見積もり)。増設基地では積み荷を格納庫へ下ろし (輸送便が宇宙基地へ運ぶ = 共鳴はそこで溜まる)、
     宇宙基地の outRep % の速さで修復して、そこからまた出撃する。通りがかった増設基地では荷を下ろすだけ (subStopAt)。
     武器の無いサブ機・増設基地への道が引けなかったときは宇宙基地へ。救難は宇宙基地へ引き戻す
   - 耐久の上限と積載量は自機の半分 (ユーザーの指示: 強すぎた。subMaxHp / subCap)
   - 高速移動はしない (ユーザーの指示: 速すぎた)。いつも自機のふつうの速さ (SUB_SPEED)
   - 拾わない素材 (state.skip) は、サブ機も拾わない (掘るのも、ほかに掘る物が無いときだけ)
   - 全部のブロックを壊しつくすまで動く (ユーザーの指示): 近くに無ければ広く (NAV_WIDE)、それでも無ければ星全体を見わたして、硬さを問わずいちばん近い (浅い・やわらかい) ものを選び、そこへ A* で向かう (scope 2・navPickAll)

   考え方 (AI)
   - 状態 (s.mode): 入港 (修復・次の行き先を考える) → 出撃 (道をたどって掘る) ⇄ 回収 (散らばった素材を拾う) → 帰還 → 入港 …
     武器がボットとボムだけなら、掘れるブロックのそばの空気まで行き、しばらく浮かんで待つ (浮遊)
     港 (s.at = いま中にいる港 / s.port = 帰る港・休んでいる港 / s.fromP = 出てきた港): 0 = 宇宙基地・k + 1 = 増設基地 k・−1 = どこでもない
   - 道さがし (nav): 惑星の格子の上のダイクストラ (掘る所さがし) / A* (帰り道)。1 フレームに NAV_SLICE ノードずつ進める (重くならないように)
     道さがしの表は1つだけで、サブ機が順番に使う (navAsk で頼み、空いたら順に始まる。帰りの見積もりは後回し)。だから機体が増えても 1 フレームの重さは同じ
     コスト (秒): 空気 = 1 マス進む時間 / ブロック = 進む時間 + 掘る時間 × SUB_DIG_W (耐久を多く使う)。水は × 2 (洞窟を開けると水が流れ込む)。
     どちらも深さの倍率 (NAV_MUL = energyMul) を掛ける (深いほど耐久が早く減るので、浅い所から掘る)
     掘るのに SUB_DIG_MAX 秒より長くかかる硬いブロック (星全体から探すときは通る)・宇宙基地の壁 (NAV_WALL)・掘れなかったブロック (しばらく) は通れない。
     斜めは、空気どうしで角を削らないときだけ
   - 掘るブロックの選び方 (navStartMine): いまの場所からダイクストラで広げ、届いたブロックごとに
       点数 = 道の途中で掘るブロックの価値の合計 ÷ (道のコスト + SUB_C)
     価値 (subWant): 次の強化に足りない素材 6 / ほかの強化に使う素材 2 / 使わない素材 0.5 (× めずらしさ)・拾わない素材 0
     ほかのサブ機が向かっているブロックのそば (NAV_CLAIM マス) は選ばない (同じ所に群がらない)
     いちばん点数の高いブロックまで掘り進み、着いたらまた選ぶ (鉱脈を自然にたどる)。行ける遠さは残りの耐久で決める
   - 帰るとき (subCheckReturn): 積み荷が満杯 / 耐久が帰りに要る分 (subHomeNeed) を切った / 掘れる所が無い / 武器が無くなった
     帰りに要る耐久は、ときどき (SUB_HOME_EVERY 秒) 基地までの A* の道を引いて見積もる (水が流れ込んだ穴を掘り直す分も入る)
   - 動き: 道のセルの中心をたどり、見通せる所まで先を狙う。次のセルがブロックなら、武器をそちらへ向けて押し当てる
   - 帰り道では武器をしまう (s.stow。トンネルの壁を削って耐久を使わないように)。道がふさがっていて掘るときだけ出す
   - 回収: いくつか掘ったら・帰る前に、まわり (SUB_SWEEP_R) の見通せる落とし物を拾いに行く (出たばかりのものは少し待つ)
   - 回収係 (ユーザーの指示: サブ機にフラワーボットを付けたら回収してほしい): 掘る武器が無くてもフラワーボットがあれば、星に落ちている山へ
     空気の中だけを通って (掘れないので) 飛んで行き (NAV_GATHER の A*)、着いたらまわりを回収する (フラワーボットも拾う)。満杯・耐久・山が無くなったら帰る。
     行き先は subGatherPick (数が多く・めずらしく・近い山。優先採掘の素材は 4 倍。ほかのサブ機が向かう山のそばは選ばない)
   - 詰まらない: 進めない時間が続いたら道を引き直す。掘りきれないブロックはしばらく避ける。何度も詰まったら基地へ引き戻す (積み荷は落とさない)
   スキル (フラグメントでサブ機ごとに搭載する。data/sub-skill.js。ユーザーの指示)
   - 優先採掘 (prio): 素材を 3 つまで優先の順に指定する (S.prio。まだ見つけていない素材も)。入港中と、掘り終えて次を選ぶときに、
     まず「優先の素材だけを探す道さがし」(scope 3。navRun の nav.prio) をする: 点数 = 優先の価値 PRIO_VAL ÷ (道のコスト + SUB_C)。
     見つかったら、その素材を追いかける (s.hunt = 素材の番号): 追いかけている間は優先の素材だけを拾い (subTakes。道の途中の土などは置いていく)、
     1 つ掘るごとにまわりの落とし物を拾う。届く所にもう無くなったら、優先の素材を積んでいれば持ち帰る (帰還)。
     はじめから届く所に無ければ (星核など)、ふだんどおりに掘り、PRIO_RETRY のあいだは探さない (重い道さがしをくり返さない)
   描画は render/sub.js。右パネルの「機体」のタブ (ui/panel.js) で買い、HUD (ui/hud.js) とミニマップに様子が出る
   毎フレームの処理では配列もオブジェクトも作らない (道さがしは型付き配列を使い回す。新しい行き先を考えるときだけ価値の表を作り直す)
   ========================================================= */

const SUB_MAX = SUB_COSTS.length;                      // サブ機の数の上限 (4)
const SUB_R = PLAYER_R;                                // 当たり半径 (自機と同じ)
const SUB_PAD_Y = BASE_Y + 104;                        // サブ機の発着台 (基地の誘導路の上、門のすぐ内側)
const SUB_PAD_DX = [-28, 28, -84, 84];                 // 発着台の横の位置 (基地の中心から。買った順)
const SUB_SPEED = BASE_SPEED;                          // 速さ (自機のふつうの速さ。高速移動はしない)
const SUB_DIG_SPEED = 90;      // 掘っている間に押し当てる速さ
const SUB_DIG_MAX = 12;        // 掘るのにこれより長くかかるブロックは通らない (秒。星全体から探すとき・優先の素材を探すときは通る)
const SUB_REACH_TANK = 0.85;   // 優先採掘で選べる素材: その地層の平均のブロックを、満タンの耐久のこの割合で掘れる (残りは行き帰り: subCanReach)
const SUB_DIG_W = 2;           // 掘る時間のコストの重み (掘っている間は耐久が 5 倍減る)
const SUB_C = 4;               // 点数の分母に足す秒 (すぐそばの安いブロックばかり選ばない)
const SUB_HOME_K = 1.4;        // 帰りに要る耐久の見積もりの倍率
const SUB_RESERVE = 0.08;      // さらに残しておく耐久 (上限の割合)
const SUB_HOME_EVERY = 4;      // 帰り道の見積もりを引き直す間隔 (秒)
const SUB_SWEEP_R = 220;       // 回収で拾いに行く落とし物の距離
const SUB_SWEEP_MAX = 10;      // 回収の長さの上限 (秒)
const SUB_SWEEP_EVERY = 4;     // ブロックをこれだけ掘ったら回収する
const SUB_SWEEP_WAIT = 2.6;    // 出たばかりの落とし物を待つ長さの上限 (秒)
const SUB_HOVER_MAX = 10;      // 浮遊 (ボットとボムだけ) で同じ所にいる長さ (秒)
const SUB_IDLE_RETRY = 12;     // 掘れる所が見つからなかったら、これだけ待ってまた考える (秒)
const SUB_STUCK_T = 1.5, SUB_STUCK_N = 4;   // この秒ごとに進んだかを見る / 続けてこれだけ詰まったら基地へ引き戻す
const NAV_SLICE = 800;         // 道さがしの 1 フレームのノード数 (サブ機が何機でも、1 フレームにこれだけ)
const NAV_LOCAL = 6000, NAV_WIDE = 40000, NAV_FULL = NCELL, NAV_HOME = NCELL;   // 道さがしのノードの上限 (近くの次の行き先 / 基地から・近くに無いとき / 星全体 / 帰り道)
const NAV_PATH_MAX = 4096, NAV_OPEN_MAX = 1 << 16;
const NAV_STEP = BS / SUB_SPEED;   // 空気を 1 マス進む秒
const NAV_CLAIM = 3;               // ほかのサブ機が向かっているブロックから、このマス以内は選ばない
const SUB_M = { DOCK: 0, GO: 1, SWEEP: 2, HOVER: 3, HOME: 4, RESCUE: 5 };
const NAV_MINE = 1, NAV_HOMEJ = 2, NAV_HOMEBG = 3, NAV_GATHER = 4;   // 道さがしの種類 (掘る所 / 帰り道 / 帰りの見積もり / 回収係が落とし物の山へ)
const SUB_GATHER_FAIL = 3;     // 回収係: 山へ続けてこれだけ道が引けなかったら、帰ってしばらく待つ
const SUB_OUT_LY = 0;          // 増設基地の発着台 (基地の座標で、原点 = 発着台の中心からの縦。横は SUB_PAD_DX)
const SUB_PORT_BAN = 30000;    // 増設基地への道が引けなかったら、この間 (ミリ秒) は宇宙基地へ帰る

/* ---------- 船 ---------- */
const SHIP_MAIN = {
  id: 0, body: player, eq: () => state.equip, active: () => true, live: () => state.hp > 0,
  docked: () => base.docked, work: markWork, drill, blade, guns, bombW: bomb, bots, awk: awkMake(), gem: gemMake(),
  sub: null, opt: null,   // sub = サブ機の動きの状態 (subs[k]) / opt = オプションの動きの状態 (game/option.js の opts[q])。自機はどちらも null
};
// サブ機 k の動きの状態 (セーブしない)。S = state.subs[k] (持っていなければ null)
function subMake(k){
  const s = {
    k, S: null, padX: BASE_X + SUB_PAD_DX[k], padY: SUB_PAD_Y,
    // 港ごとの発着台 (0 = 宇宙基地・k + 1 = 増設基地 k) と、いまの港 (上のコメント)・帰り道の見積もりの港 (homeP。bgP = 見積もり中)・増設基地へ帰らない時刻 (portBan)
    pX: [BASE_X + SUB_PAD_DX[k]].concat(OUT_ANGS.map((_, q) => outWX(q, SUB_PAD_DX[k], SUB_OUT_LY))),
    pY: [SUB_PAD_Y].concat(OUT_ANGS.map((_, q) => outWY(q, SUB_PAD_DX[k], SUB_OUT_LY))),
    at: 0, port: 0, fromP: 0, homeP: 0, bgP: 0, portBan: -1e9,
    x: BASE_X + SUB_PAD_DX[k], y: SUB_PAD_Y, angle: Math.PI / 2, vx: 0, vy: 0, moving: false,
    mode: SUB_M.DOCK, docked: true, out: false,   // out = 基地の外で動いている (水が流れ込まない・落とし物を拾う)
    n: 0,                       // 積み荷の個数
    work: 0, debt: 0, fill: 0,  // 「掘っている」の残りの秒 / 耐久の減りと回復の端数
    path: new Int32Array(NAV_PATH_MAX), pathN: 0, pi: 0, aimK: 0, aimT: 0,   // たどっている道 (セル) と、狙っている先
    air: false,                 // いまの道は空気だけ (ボットとボムだけ: 着いたら浮遊)
    target: false,              // いまの道の最後が掘りに行くブロック (無くなったら着いたことにする)
    wait: 0,                    // 結果を待っている道さがしの種類 (頼んだ・進んでいる)
    req: 0, reqMax: 0, reqG: 0, scope: 0, allOut: false, // 頼んでいて、まだ始まっていない道さがし (種類・ノードの上限・行ける遠さ) / scope = 探す広さ (0 = 近く・1 = 広く・2 = 星全体) / allOut = 基地で星全体から探して出てきた (外でも星全体から探す)
    think: 0,                   // 入港中: 次に考えるまでの秒
    homeT: 0, homeE: -1, homeX: 0, homeY: 0, track: 0,   // 帰りの見積もり (homeE = (homeX, homeY) から帰るのに要る耐久。-1 = まだ) / track = 出撃してから進むのに使った耐久の合計
    wantHome: false, direct: 0,                // 回収のあと帰る / 帰り道が引けなかった (まっすぐ帰る: 1 = 門の下へ・2 = 発着台へ)
    digCell: -1, digT: 0, digMax: 0,           // 掘っているセルと、掘っている秒 (長すぎたら避ける)
    stuckT: 0, stuckX: 0, stuckY: 0, stuckN: 0, holding: false,
    stow: false,                // 武器をしまっている (帰り道。掘るときだけ出す)
    sweepT: 0, sweepCnt: 0, dropI: -1, dropT: 0, scanT: 0, young: 0, hoverT: 0, hoverX: 0, hoverY: 0,
    rescueT: 0, rescueAt: -1e9, dockAt: -1e9, sndT: k * 0.05,
    trips: 0, banked: 0, rescues: 0, warps: 0, mined: 0, outRests: 0, outBanked: 0,   // 記録 (点検用。outRests = 増設基地で休んだ回数・outBanked = 増設基地の格納庫へ下ろした数)
    // 優先採掘 (スキル): rank = 素材の番号 → 優先の順 (1〜3。0 = 優先ではない) / hunt = いま追いかけている優先の素材 (0 = ふだんどおり) /
    // prioMiss = この時刻 (ミリ秒) までは優先の素材を探さない (届く所に無かった) / hunted = 優先の素材を掘った数 (点検用)
    rank: new Uint8Array(MATS.length), hunt: 0, prioMiss: -1e9, hunted: 0,
    // 回収係 (掘る武器が無く、フラワーボットがある): gather = いまの道は落とし物の山へ / gatherI = 向かっている山 (drops の枠) / gatherCell = そのセル / gatherFail = 続けて道が引けなかった数 / gathered = 回収に出た数 (点検用)
    gather: false, gatherI: -1, gatherCell: -1, gatherFail: 0, gathered: 0,
    swTool: { kind: "sword", sw: null },   // 秘宝を掘る道具にするときの入れ物 (subSwordTool)
  };
  s.ship = {
    id: k + 1, body: s, eq: () => s.S ? s.S.equip : SUB_NO_EQ, active: () => !!s.S, sub: s, opt: null,
    live: () => !!s.S && s.S.hp > 0 && s.mode !== SUB_M.RESCUE && !s.stow, docked: () => s.docked,
    work: () => { s.work = WORK_HOLD; },
    drill: drillMake(), blade: bladeMake(), guns: gunsMake(), bombW: { cd: 0, reload: 1 }, bots: BOT_SLOTS.map((_, q) => botMake(q)), awk: awkMake(), gem: gemMake(),
  };
  return s;
}
const SUB_NO_EQ = { nose: "", wing: "", bomb: "", bot: "", bot2: "", bot3: "" };   // 持っていないサブ機の装備 (空き)
const subs = Array.from({ length: SUB_MAX }, (_, k) => subMake(k));
const SHIPS = [SHIP_MAIN].concat(subs.map(s => s.ship));   // (このあと game/option.js がオプション 2 機を足す: 番号 5・6)

const subCount = () => state.subs.length;                      // 持っているサブ機の数
const subMaxHp = () => Math.floor(shipMaxHp() / 2);            // 耐久と積載量は自機の半分 (ユーザーの指示)
const subCap = () => Math.floor(cargoCap() / 2);
// 掘る道具: 機首 (ドリル・水鉄砲) → 両翼 (ブレード・サンドガン) の順。飛び道具は機首を向けて前のブロックを撃つ。
// どちらも無ければ、付けている秘宝 (ユーザーの指示: サブ機も秘宝を使う。いちばん強いもの) を道具にする = s.swTool (kind "sword"。機首を向けて近づく)
const subTool = s => { const q = s.S.equip, d = EQUIPS[q.nose], b = EQUIPS[q.wing]; return d && (d.kind === "drill" || d.shot) ? d : b && (b.kind === "blade" || b.kind === "hammer" || b.kind === "saw" || b.shot) ? b : subSwordTool(s); };   // (岩盤ハンマーはまわり全部に当たるので、向けずに近づくだけ)
// サブ機に付いている秘宝のうち、いちばん掘る力の強いもの (無ければ null)。道具の入れ物 s.swTool に入れて返す (毎回オブジェクトを作らない)
function subSwordTool(s){
  if (!SWORD_SHIP[s.ship.id]) return null;
  let best = null, bp = 0;
  for (let j = 0, h = s.ship.id * SW_SLOTS; j < SW_SLOTS; j++, h++){
    const si = SWORD_ON[h];
    if (si < 0) continue;
    const w = SWORD_LIST[si], p = swordDmg(s.ship, w) * swordHz(w);
    if (p > bp){ bp = p; best = w; }
  }
  if (!best) return null;
  s.swTool.sw = best;
  return s.swTool;
}
// 道具の 1 回の威力と 1 秒に当てる回数 (秘宝は data/sword.js の段と ★ で。ふつうの武器は強化の段の表)
const subToolDmg = (s, e) => e.kind === "sword" ? swordDmg(s.ship, e.sw) : weaponDmg(e);
const subToolHz = (s, e) => e.kind === "sword" ? swordHz(e.sw) : weaponHitHz(e);
// ボットとボムで壊せる装甲 (いちばん強いものの威力。無ければ 0)
function subHelpDmg(s){
  let d = 0;
  for (const q of SLOT_KEYS){ const e = EQUIPS[s.S.equip[q]]; if (e && (e.kind === "bot" || e.kind === "bomb")) d = Math.max(d, weaponDmg(e)); }
  return d;
}
// ボットがあるか (ボムだけなら、ブロックの真上から落とす: navRun)
const subHasBot = s => { for (const q of BOT_SLOTS){ const e = EQUIPS[s.S.equip[q]]; if (e && e.dmg) return true; } return false; };
const subHasBomb = s => !!EQUIPS[s.S.equip.bomb];
const subCanMine = s => !!subTool(s) || subHelpDmg(s) > 1;
// フラワーボット (回収の装備) を付けているか (掘る武器が無くても、落とし物を回収しに出る: 回収係)
const subCanGather = s => { for (const q of BOT_SLOTS){ const e = EQUIPS[s.S.equip[q]]; if (e && e.grab) return true; } return false; };

/* ---------- 読み込み (セーブの形を整える) ---------- */
function subFresh(){ return { x: NaN, y: NaN, angle: Math.PI / 2, hp: NaN, equip: Object.assign({}, SUB_NO_EQ), cargo: {}, sk: {}, prio: subPrioBlank() }; }
const subPrioBlank = () => Array.from({ length: PRIO_N }, () => "");
// スキルと優先採掘の素材の形を整える (読み込み・買ったとき)。優先の素材は 3 つ・同じ素材は 1 つだけ・知らないキーは空き
function subSkillFix(S){
  if (!isPlainObj(S.sk)) S.sk = {};
  for (const k in S.sk){ if (SUB_SKILLS[k] && S.sk[k]) S.sk[k] = 1; else delete S.sk[k]; }
  const P = Array.isArray(S.prio) ? S.prio : [];
  S.prio = subPrioBlank().map((_, q) => typeof P[q] === "string" && MAT_ID[P[q]] && P.indexOf(P[q]) === q ? P[q] : "");
}
(() => {
  if (!Array.isArray(state.subs)) state.subs = [];
  state.subs = state.subs.filter(isPlainObj).slice(0, SUB_MAX);
  const used = {};   // ほかの機体に付いている装備 (自機・前のサブ機)
  for (const q of SLOT_KEYS) if (state.equip[q]) used[state.equip[q]] = true;
  state.subs.forEach((S, k) => {
    const s = subs[k];
    s.S = S;
    if (!isPlainObj(S.equip)) S.equip = {};
    for (const q of SLOT_KEYS){
      const v = S.equip[q];
      S.equip[q] = typeof v === "string" && EQUIPS[v] && state.owned[v] && !used[v] && EQUIPS[v].slot === slotType(q) ? v : "";
      if (S.equip[q]) used[S.equip[q]] = true;
    }
    if (!isPlainObj(S.cargo)) S.cargo = {};
    subSkillFix(S); subPrioSync(s);
    let n = 0;
    for (const m in S.cargo){ const v = Math.floor(S.cargo[m]) || 0; if (v > 0 && MAT_ID[m]){ S.cargo[m] = v; n += v; } else delete S.cargo[m]; }
    s.n = n;
    S.hp = isFinite(S.hp) ? clamp(Math.floor(S.hp), 0, subMaxHp()) : subMaxHp();
    if (isFinite(S.x) && isFinite(S.y) && !planetFresh){
      s.x = S.x; s.y = S.y; s.angle = isFinite(S.angle) ? S.angle : Math.PI / 2;
      resolveCollision(s, SUB_R);
      s.at = portAt(s.x, s.y); s.docked = s.at >= 0; s.port = s.fromP = Math.max(0, s.at);   // (宇宙基地か、建てた増設基地の中)
      s.mode = s.docked ? SUB_M.DOCK : SUB_M.HOME;   // 外にいたら、まず帰る
    }
  });
})();

/* いまの星で持てるサブ機の数 (data/station.js の SUB_STAGE_MAX)。掘り進みの条件は無い (ユーザーの指示: 強化画面の地表の概念を完全廃止)。
   前の星で買ったサブ機より少なくはならない */
const subStarMax = () => Math.max(subCount(), Math.min(SUB_MAX, SUB_STAGE_MAX[Math.min(STAGE, SUB_STAGE_MAX.length - 1)]));
// 次に買うサブ機の値段 (もう上限まで持っていれば 0)
const subNextCost = () => subCount() < subStarMax() ? SUB_COSTS[subCount()] : 0;
const canBuySub = () => subCount() < subStarMax() && state.frag >= subNextCost();
// 買う (宇宙基地でだけ)。新しいサブ機は自分の発着台に満タンで来る
function subBuy(){
  if (!atBase() || !canBuySub()) return false;
  state.frag -= subNextCost();
  const S = subFresh(), k = state.subs.length, s = subs[k];
  S.hp = subMaxHp();
  state.subs.push(S);
  s.S = S; s.n = 0; s.x = s.padX; s.y = s.padY; s.angle = Math.PI / 2;
  s.mode = SUB_M.DOCK; s.docked = true; s.think = 0.5; s.at = s.port = s.fromP = 0;
  subPrioSync(s);
  return true;
}

/* ---------- スキル (フラグメントでサブ機ごとに搭載する。data/sub-skill.js) ---------- */
const subHasSkill = (s, k) => !!(s.S && s.S.sk[k]);
// スキル k を搭載したサブ機の数 / 次に搭載するサブ機の番号 (全部に搭載していれば -1)
function subSkillCount(k){ let n = 0; for (const S of state.subs) if (S.sk[k]) n++; return n; }
function subSkillNext(k){ for (let q = 0; q < state.subs.length; q++) if (!state.subs[q].sk[k]) return q; return -1; }
const canBuySkill = k => !!SUB_SKILLS[k] && subSkillNext(k) >= 0 && state.frag >= SUB_SKILLS[k].cost;
// 搭載する (宇宙基地でだけ)。サブ機の番号 q を省くと、まだ搭載していない最初のサブ機へ
function subSkillBuy(k, q){
  if (!atBase() || !canBuySkill(k)) return false;
  if (q === undefined) q = subSkillNext(k);
  const S = state.subs[q];
  if (!S || S.sk[k]) return false;
  state.frag -= SUB_SKILLS[k].cost;
  S.sk[k] = 1;
  subPrioSync(subs[q]);
  return true;
}

/* ---------- 優先採掘 ----------
   S.prio = 優先する素材のキー 3 つ (空きは "")。s.rank に素材の番号 → 順 (1〜3) を書いておく (拾うかどうかを毎フレーム見るので) */
function subPrioSync(s){
  s.rank.fill(0);
  const S = s.S;
  if (!S || !S.sk.prio) { s.hunt = 0; return; }
  for (let q = 0; q < PRIO_N; q++){ const m = MAT_ID[S.prio[q]]; if (m) s.rank[m] = q + 1; }
  if (s.hunt && !s.rank[s.hunt]) s.hunt = 0;   // 追いかけていた素材を外した: ふだんどおりに拾う
}
/* サブ機 k の優先 slot (0〜2) を素材 key にする ("" = 空ける)。ほかの枠にある同じ素材は、入れかわりにこの枠の素材へ。
   新しく入れる素材は、いま取りに行けるものだけ (ユーザーの指示: subCanReach。もう入っている素材の入れかえ・空けるのはいつでも)。
   変えたら、すぐに探し直す (届かなかった記録を消す) */
function subPrioSet(k, slot, key){
  const s = subs[k], S = s && s.S;
  if (!S || !S.sk.prio || slot < 0 || slot >= PRIO_N || (key && !MAT_ID[key])) return false;
  const was = S.prio[slot], at = key ? S.prio.indexOf(key) : -1;
  if (was === key) return false;
  if (key && at < 0 && !subCanReach(s, MAT_ID[key])) return false;
  if (at >= 0) S.prio[at] = was;
  S.prio[slot] = key;
  s.prioMiss = -1e9;
  subPrioSync(s);
  return true;
}
/* サブ機 s が、いま素材 m を取りに行けるか (優先採掘で選べるか。ユーザーの指示: いま取りに行けない素材は選べない)。
   その素材が残っている地層ごとに、道さがしと同じきまりで見る: いまの道具で、その地層の平均の硬さのブロックを SUB_DIG_MAX 秒までに掘れる
   (装甲と地圧も引く。上の地層を掘り進むほど地圧が下がって届く)。ボットとボムだけなら、威力が装甲 + 地圧より大きい。武器が無ければ何も取りに行けない */
function subCanReach(s, m){
  if (!s.S || !m || MAT_LEFT[m] <= 0) return false;
  const e = subTool(s), help = subHelpDmg(s), NM = MATS.length, tank = subMaxHp() * SUB_REACH_TANK / (ENERGY_TIME + ENERGY_WORK);
  for (let k = 0; k < LAYERS.length; k++){
    if (MAT_LEFT_L[k * NM + m] <= 0) continue;
    const ar = MAT_AR[m] + layers.press[k];
    if (e){   // 道さがしのコスト (掘る秒 × SUB_DIG_W × 深さの倍率) が、満タンの耐久で行ける遠さに収まる
      const hp = MAT_HP_L[k * NM + m] * (layers.hard ? LAYERS[k].hp : 1), sec = Math.ceil(hp / Math.max(1, subToolDmg(s, e) - ar)) / subToolHz(s, e);
      if (sec * SUB_DIG_W * NAV_LAYER_MUL[k] <= tank) return true;
    }
    if (help > ar) return true;
  }
  return false;
}
// いま追いかけているなら、優先の素材だけを拾う (game/drops.js の dropCanTake・subCargoAddN・回収)
const subTakes = (s, m) => !s.hunt || s.rank[m] > 0;
// 優先の素材を探してよいか: スキルがある・指定した素材が星に残っている (拾わない素材は除く)・届かなかったばかりではない
function subPrioReady(s, now){
  const S = s.S;
  if (!S.sk.prio || now < s.prioMiss) return false;
  for (let q = 0; q < PRIO_N; q++){ const k = S.prio[q], m = MAT_ID[k]; if (m && !state.skip[k] && MAT_LEFT[m] > 0) return true; }
  return false;
}
// 道さがしの価値の表 (優先の素材だけ。nav.pMax = いちばん大きい価値)
function subPrioVal(s){
  const PV = nav.PV, S = s.S;
  PV.fill(0); nav.pMax = 0;
  for (let q = 0; q < PRIO_N; q++){
    const k = S.prio[q], m = MAT_ID[k];
    if (!m || state.skip[k] || MAT_LEFT[m] <= 0) continue;
    PV[m] = PRIO_VAL[q];
    if (PRIO_VAL[q] > nav.pMax) nav.pMax = PRIO_VAL[q];
  }
}
// 積んでいる優先の素材の数
function subPrioCarry(s){ let n = 0; const c = s.S.cargo; for (const k in c) if (s.rank[MAT_ID[k]]) n += c[k]; return n; }
// 優先の素材が届く所に無かった: ふだんどおりに戻し、しばらく探さない
function subPrioMiss(s, now){ s.hunt = 0; s.prioMiss = now + PRIO_RETRY; }

/* ---------- 宇宙基地の壁 (道さがしで通れないセル) ---------- */
const NAV_WALL = new Uint8Array(NCELL);
(() => {
  const R = BASE_WALL_RECTS, C = BASE_WALL_CIRCLES, m = 2;
  const gx0 = w2g(BASE_X - BASE_HALF_W - 60), gx1 = w2g(BASE_X + BASE_HALF_W + 60), gy0 = w2g(BASE_Y + BASE_TOP - 60), gy1 = w2g(BASE_Y + BASE_BOT + 60);
  for (let gy = Math.max(0, gy0); gy <= Math.min(D - 1, gy1); gy++) for (let gx = Math.max(0, gx0); gx <= Math.min(D - 1, gx1); gx++){
    const x0 = g2w(gx) - BASE_X + m, y0 = g2w(gy) - BASE_Y + m, x1 = x0 + BS - m * 2, y1 = y0 + BS - m * 2;
    let hit = false;
    for (let k = 0; k < R.length && !hit; k += 4) hit = x0 < R[k + 2] && x1 > R[k] && y0 < R[k + 3] && y1 > R[k + 1];
    for (let k = 0; k < C.length && !hit; k += 3){
      const dx = C[k] - clamp(C[k], x0, x1), dy = C[k + 1] - clamp(C[k + 1], y0, y1);
      hit = dx * dx + dy * dy < C[k + 2] * C[k + 2];
    }
    if (!hit){   // 司令塔の大水晶
      const dx = (x0 + x1) / 2 - (CRYSTAL_X - BASE_X), dy = (y0 + y1) / 2 - CRYSTAL_DY, a = CRYSTAL_RX + 14, b = CRYSTAL_RY + 14;
      hit = dx * dx / (a * a) + dy * dy / (b * b) < 1;
    }
    if (hit) NAV_WALL[gy * D + gx] = 1;
  }
})();

/* ---------- 道さがし ----------
   g = 始まりからのコスト (秒) / from = ひとつ前のセル / val = 道の途中で掘るブロックの価値の合計 / mark = 見たか (stamp で毎回消さずに済ませる)
   開いているセルは添字つきの二分ヒープ (hI・hK、セルの位置は hpos。閉じたら -2)
   表は1つだけ: owner = いま使っているサブ機の番号。結果 (resKind・resOk・out) は resOwner のサブ機が受け取る (navTake) */
const NAV_DI = new Int32Array([1, -1, D, -D, D + 1, D - 1, -D + 1, -D - 1]);
const NAV_DX = new Int8Array([1, -1, 0, 0, 1, -1, 1, -1]), NAV_DY = new Int8Array([0, 0, 1, -1, 1, 1, -1, -1]);
const nav = {
  g: new Float32Array(NCELL), from: new Int32Array(NCELL), val: new Float32Array(NCELL), mark: new Uint32Array(NCELL), hpos: new Int32Array(NCELL), stamp: 0,
  hI: new Int32Array(NAV_OPEN_MAX), hK: new Float32Array(NAV_OPEN_MAX), hn: 0,
  job: 0, owner: -1, start: -1, goal: -1, nodes: 0, maxNodes: 0, gMax: 0, best: -1, bestS: 0, air: false,
  turn: 0,                                 // 次にだれの頼みから見るか (順番に回す)
  cl: new Int32Array(SUB_MAX),             // ほかのサブ機が向かっているセル (-1 = 無い)
  V: new Float32Array(MATS.length),        // 素材の価値 (subWant)
  prio: false, PV: new Float32Array(MATS.length), pMax: 0,   // 優先採掘: 優先の素材だけを探す (scope 3) / その価値 / いちばん大きい価値
  bestM: 0, resPrio: 0,                    // 優先採掘: 選んだブロックの素材 / 結果の素材 (追いかける素材)
  dmg: 1,                                  // 道具の 1 回の威力
  hz: 1, helpDmg: 0,
  full: false, aim: false,                 // 硬いブロックも通る (星全体から選んだ所へ・帰り道) / 行き先が決まっている (A*)
  drop: false,                             // ボムだけ: ブロックの真上 (中心の反対側) の空気だけが候補
  avoid: new Uint8Array(NCELL), avoidQ: new Int32Array(64).fill(-1), avoidT: new Float64Array(64), avoidH: 0,
  out: new Int32Array(NAV_PATH_MAX), outN: 0, outE: 0, resKind: 0, resOwner: -1, resOk: false,
  total: 0, sliceMax: 0,                   // 点検用 (調べたノードの合計・1 フレームのいちばん長い時間 ms)
};
// 深さの倍率 (耐久の減る速さ。data/ship.js の energyMul)。道のコストに掛ける
const NAV_MUL = new Float32Array(NCELL);
const NAV_LAYER_MUL = new Float32Array(LAYERS.length);   // 地層ごとの深さの倍率の平均 (優先採掘で選べる素材か: subCanReach)
// 中心からの距離だけで決まる、残りのコストの下限 (A* の見積もり): NAV_MUL を中心から外へ足し合わせたもの
const NAV_RAD = new Float32Array(NCELL);
// 表を作る (起動したときと、耐圧コートを強化したとき: data/ship.js の coatUpgrade)
function navMulBuild(){
  for (let j = 0; j < NCELL; j++){
    const r = Math.hypot(j % D - GC + 0.5, ((j / D) | 0) - GC + 0.5), q = Math.min(r, SEA);
    NAV_MUL[j] = energyMulR(r);
    NAV_RAD[j] = r + (SEA * q - q * q / 2) / DEEP_PER * coatK;
  }
  const n = new Int32Array(LAYERS.length);
  NAV_LAYER_MUL.fill(0);
  for (let j = 0; j < NCELL; j++) if (GEN[j]){ NAV_LAYER_MUL[LAYER[j]] += NAV_MUL[j]; n[LAYER[j]]++; }
  for (let k = 0; k < n.length; k++) NAV_LAYER_MUL[k] = n[k] ? NAV_LAYER_MUL[k] / n[k] : 1;
}
navMulBuild();
const navSolid = j => ORIG[j] !== 0 && DEAD[j] === 0;
const navAir = j => (ORIG[j] === 0 || DEAD[j] !== 0) && !NAV_WALL[j];
const cellCX = j => g2w(j % D) + BS / 2, cellCY = j => g2w((j / D) | 0) + BS / 2;
// 道具でブロック j を掘る秒
const navDigSec = j => Math.ceil(HP[j] / cellDmg(nav.dmg, j)) / nav.hz;
// セル j に入るコスト (秒)。通れなければ -1
function navEnter(j){
  if (NAV_WALL[j]) return -1;
  if (ORIG[j] === 0 || DEAD[j] !== 0) return NAV_STEP * NAV_MUL[j];
  if (nav.air || nav.avoid[j]) return -1;
  const t = navDigSec(j);
  if (t > SUB_DIG_MAX && !nav.full) return -1;
  return (NAV_STEP + t * SUB_DIG_W * (ORIG[j] === LIQ ? 2 : 1)) * NAV_MUL[j];
}
// セル j がセル i より惑星の中心に近いか (ボムは中心へ落ちる)
function navBelow(i, j){
  const ax = i % D - GC + 0.5, ay = ((i / D) | 0) - GC + 0.5, bx = j % D - GC + 0.5, by = ((j / D) | 0) - GC + 0.5;
  return bx * bx + by * by < ax * ax + ay * ay;
}
// ほかのサブ機が向かっているブロックのそばか
function navClaimed(i){
  const gx = i % D, gy = (i / D) | 0;
  for (let q = 0; q < SUB_MAX; q++){
    const c = nav.cl[q];
    if (c >= 0 && Math.abs(c % D - gx) <= NAV_CLAIM && Math.abs(((c / D) | 0) - gy) <= NAV_CLAIM) return true;
  }
  return false;
}
// 掘れなかったブロックを、しばらく (60 秒) 通らないことにする
function navAvoid(j, now){
  const k = nav.avoidH; nav.avoidH = (k + 1) % nav.avoidQ.length;
  if (nav.avoidQ[k] >= 0) nav.avoid[nav.avoidQ[k]] = 0;
  nav.avoidQ[k] = j; nav.avoidT[k] = now + 60000; nav.avoid[j] = 1;
}
function navAvoidExpire(now){
  for (let k = 0; k < nav.avoidQ.length; k++) if (nav.avoidQ[k] >= 0 && now > nav.avoidT[k]){ nav.avoid[nav.avoidQ[k]] = 0; nav.avoidQ[k] = -1; }
}

// ヒープ
function navUp(p){
  const I = nav.hI, K = nav.hK, P = nav.hpos, i = I[p], k = K[p];
  while (p > 0){
    const q = (p - 1) >> 1;
    if (K[q] <= k) break;
    I[p] = I[q]; K[p] = K[q]; P[I[p]] = p; p = q;
  }
  I[p] = i; K[p] = k; P[i] = p;
}
function navDown(p){
  const I = nav.hI, K = nav.hK, P = nav.hpos, n = nav.hn, i = I[p], k = K[p];
  for (;;){
    let c = p * 2 + 1;
    if (c >= n) break;
    if (c + 1 < n && K[c + 1] < K[c]) c++;
    if (K[c] >= k) break;
    I[p] = I[c]; K[p] = K[c]; P[I[p]] = p; p = c;
  }
  I[p] = i; K[p] = k; P[i] = p;
}
// j をキー k で開く (もう開いていれば、小さくなるときだけ直す)。開けなければ false
function navOpen(j, k){
  const N = nav;
  if (N.mark[j] === N.stamp && N.hpos[j] >= 0){ const p = N.hpos[j]; if (k < N.hK[p]){ N.hK[p] = k; navUp(p); } return true; }
  if (N.hn >= NAV_OPEN_MAX) return false;
  const p = N.hn++;
  N.hI[p] = j; N.hK[p] = k; navUp(p);
  return true;
}
function navPop(){
  const N = nav, i = N.hI[0];
  N.hpos[i] = -2;
  if (--N.hn > 0){ N.hI[0] = N.hI[N.hn]; N.hK[0] = N.hK[N.hn]; navDown(0); }
  return i;
}
const navH = j => { const dx = j % D - nav.goal % D, dy = ((j / D) | 0) - ((nav.goal / D) | 0); return Math.max(Math.sqrt(dx * dx + dy * dy), Math.abs(NAV_RAD[j] - NAV_RAD[nav.goal])) * NAV_STEP; };

// 道具と価値の表を、サブ機 s のいまの装備で作る (新しく探しはじめるときだけ)
function navSetTool(s){
  const e = subTool(s), N = nav;
  N.air = !e;
  N.helpDmg = nav.full && subHasBomb(s) ? Infinity : subHelpDmg(s);   // (ボムはどんなに硬くても 1 は入る)
  N.drop = !e && !subHasBot(s);
  if (e){
    N.dmg = subToolDmg(s, e);
    N.hz = subToolHz(s, e);
  }
}
function navBegin(kind, s, maxNodes){
  const N = nav;
  if (++N.stamp >= 0xffffffff){ N.mark.fill(0); N.stamp = 1; }
  N.aim = kind !== NAV_MINE || s.scope === 2;   // 行き先が決まっている (A*)
  N.full = N.aim || s.scope === 3;               // 硬いブロックも通る (帰り道も・優先の素材さがしも: 深い地層の優先の素材へも掘り進む。行ける遠さは耐久で決まる)
  navSetTool(s);
  N.job = kind; N.owner = s.k; N.resKind = 0; N.nodes = 0; N.maxNodes = maxNodes; N.best = -1; N.bestS = 0; N.bestM = 0; N.hn = 0;
  const gx = clamp(w2g(s.x), 1, D - 2), gy = clamp(w2g(s.y), 1, D - 2), st = gy * D + gx;
  N.start = st;
  N.mark[st] = N.stamp; N.g[st] = 0; N.from[st] = -1; N.val[st] = 0; N.hpos[st] = -1;
  navOpen(st, 0);
}
/* 星全体から、いちばん近いブロックを選ぶ (近くに掘れる物が無いとき)。距離・深さ・掘る時間で比べ、ほかのサブ機が向かっている所のそばは後回し。
   ボットとボムだけなら、ブロックのとなりの空気のセルを返す。無ければ -1 */
function navPickAll(s){
  const N = nav, sx = w2g(s.x), sy = w2g(s.y);
  let best = -1, bd = Infinity;
  for (let i = 0; i < NCELL; i++){
    if (LIGHT[i] !== 1 || !navSolid(i) || NAV_WALL[i]) continue;   // 空気に面したブロック
    if (N.air ? MAT_AR[ORIG[i]] >= N.helpDmg : N.avoid[i]) continue;
    const dx = i % D - sx, dy = ((i / D) | 0) - sy;
    let d = Math.sqrt(dx * dx + dy * dy) * NAV_STEP * (1 + NAV_MUL[i]) / 2 + (N.air ? 0 : navDigSec(i) * NAV_MUL[i] * 0.2);
    if (state.skip[MATS[ORIG[i]].key]) d += 20;   // 拾わない素材は、ほかのあと
    if (d >= bd) continue;
    let c = i;
    if (N.air){   // そばの空気
      c = -1;
      for (let k = 0; k < 8 && c < 0; k++){ const j = i + NAV_DI[k]; if (navAir(j) && !N.avoid[j] && (!N.drop || navBelow(j, i))) c = j; }
      if (c < 0) continue;
    }
    if (navClaimed(i)) d += 1000;
    if (d < bd){ bd = d; best = c; }
  }
  return best;
}
// サブ機 s の頼みを始める (掘る所さがし = ダイクストラ / 帰り道・帰りの見積もり = 発着台への A*)
function navStart(s){
  const kind = s.req;
  s.req = 0;
  nav.prio = kind === NAV_MINE && s.scope === 3;
  if (kind === NAV_MINE){
    subWant();
    if (nav.prio) subPrioVal(s);
    for (let q = 0; q < SUB_MAX; q++){ const o = subs[q]; nav.cl[q] = o !== s && o.S && o.target && o.pathN ? o.path[o.pathN - 1] : -1; }
    if (s.scope === 2){   // 星全体から 1 つ選んで、そこへの A*
      nav.full = true; navSetTool(s);
      nav.goal = navPickAll(s);
      if (nav.goal < 0){ nav.resKind = NAV_MINE; nav.resOwner = s.k; nav.resOk = false; return; }   // 掘れる物がもう無い
    }
    navBegin(NAV_MINE, s, s.reqMax);
    nav.gMax = s.reqG;
  } else {
    // 帰り道は 帰る港の発着台へ (帰りの見積もりも、いま帰るならどの港かを選んで: bgP)。回収係は落とし物の山へ (武器が無いので空気の中だけ)
    if (kind === NAV_HOMEJ) s.port = subHomePort(s);
    else if (kind === NAV_HOMEBG) s.bgP = subPortPick(s);
    const q = kind === NAV_HOMEJ ? s.port : s.bgP;
    nav.goal = kind === NAV_GATHER ? s.gatherCell : w2g(s.pY[q]) * D + w2g(s.pX[q]);
    navBegin(kind, s, NAV_HOME);
  }
}
function navCancel(){ nav.job = 0; nav.owner = -1; nav.resKind = 0; }
// 掘る所さがしを、広さ scope (0 = 近く・1 = 広く・2 = 星全体・3 = 優先の素材だけ。行ける遠さまで) で頼む
function navAskMine(s, scope){
  s.scope = scope;
  s.reqMax = scope >= 2 ? NAV_FULL : scope === 1 ? NAV_WIDE : NAV_LOCAL;
  s.reqG = scope === 2 ? Infinity : subSearchReach(s);
  navAsk(s, NAV_MINE);
}
/* 頼む (空いたら始まる: navSchedule)。帰りの見積もり (NAV_HOMEBG) は結果を待たない */
function navAsk(s, kind){
  s.req = kind;
  if (kind !== NAV_HOMEBG) s.wait = kind;
}
// s の頼み・進んでいる道さがしをやめる
function navDrop(s){
  s.req = 0; s.wait = 0;
  if (nav.job && nav.owner === s.k) navCancel();
  if (nav.resKind && nav.resOwner === s.k) nav.resKind = 0;
}
// s の kind の道さがしが、まだ終わっていないか (頼んだまま・進んでいる)
const navPending = (s, kind) => s.req === kind || (nav.job === kind && nav.owner === s.k);
// s の kind の結果を受け取る: 1 = 道がある / 0 = 無かった / -1 = 結果が無い
function navTake(s, kind){
  if (nav.resKind !== kind || nav.resOwner !== s.k) return -1;
  nav.resKind = 0;
  return nav.resOk ? 1 : 0;
}
// 空いていれば、次の頼みを始める (順番に回す。帰りの見積もりは後回し)。帰りの見積もりの途中でほかの頼みが来たら、見積もりはやめる
function navSchedule(){
  if (nav.resKind) nav.resKind = 0;   // だれも受け取らなかった結果は捨てる
  let pick = -1;
  // 帰り道がいちばん先 (深い所で待つと耐久が減る)。基地にいるサブ機の長い掘る所さがしの途中なら、そちらは頼み直しにする
  for (let i = 0; i < SUB_MAX && pick < 0; i++){ const s = subs[(nav.turn + i) % SUB_MAX]; if (s.S && s.req === NAV_HOMEJ) pick = s.k; }
  if (pick >= 0 && nav.job === NAV_MINE && subs[nav.owner].docked){ subs[nav.owner].req = NAV_MINE; navCancel(); }
  for (let i = 0; i < SUB_MAX && pick < 0; i++){ const s = subs[(nav.turn + i) % SUB_MAX]; if (s.S && s.req && s.req !== NAV_HOMEBG) pick = s.k; }
  if (pick >= 0 && nav.job === NAV_HOMEBG) navCancel();
  if (nav.job) return;
  for (let i = 0; i < SUB_MAX && pick < 0; i++){ const s = subs[(nav.turn + i) % SUB_MAX]; if (s.S && s.req) pick = s.k; }
  if (pick < 0) return;
  nav.turn = (pick + 1) % SUB_MAX;
  navStart(subs[pick]);
}

// budget ノードだけ進める。終わったら nav.resKind に種類、nav.resOk に見つかったか
function navRun(budget){
  const N = nav, mine = !N.aim, st = N.stamp, V = N.V, t0 = performance.now();
  while (budget-- > 0){
    if (!N.hn || N.nodes >= N.maxNodes){ navFinish(); break; }
    const i = navPop(), gi = N.g[i];
    N.nodes++; N.total++;
    if (mine){
      if (gi > N.gMax){ navFinish(); break; }
      if (N.prio){   // 優先採掘: 優先の素材だけが候補 (点数 = その価値 ÷ (コスト + SUB_C))。この先はコストが増えるだけなので、いまの候補を超えられなくなったら終わる
        if (N.bestS > 0 && N.pMax / (gi + SUB_C) <= N.bestS){ navFinish(); break; }
        if (i !== N.start){
          let v = 0, m = 0;
          if (!N.air){ if (navSolid(i)){ m = ORIG[i]; v = N.PV[m]; } }
          else if (!N.avoid[i]) for (let k = 0; k < 8; k++){ const j = i + NAV_DI[k]; if (navSolid(j) && N.PV[ORIG[j]] > v && cellAr(j) < N.helpDmg && (!N.drop || navBelow(i, j))){ m = ORIG[j]; v = N.PV[m]; } }
          if (v > 0){ const s = v / (gi + SUB_C); if (s > N.bestS && !navClaimed(i)){ N.bestS = s; N.best = i; N.bestM = m; } }
        }
      }
      // 候補: 掘るブロック (道具あり) / 掘れるブロックのそばの空気 (ボットとボムだけ)。ほかのサブ機が向かっている所のそばは選ばない
      else if (!N.air){
        if (i !== N.start && navSolid(i)){ const s = N.val[i] / (gi + SUB_C); if (s > N.bestS && !navClaimed(i)){ N.bestS = s; N.best = i; } }
      } else if (i !== N.start){
        let v = 0;
        if (!N.avoid[i]) for (let k = 0; k < 8; k++){ const j = i + NAV_DI[k]; if (navSolid(j) && cellAr(j) < N.helpDmg && (!N.drop || navBelow(i, j))) v += V[ORIG[j]]; }
        const s = v / (gi + SUB_C);
        if (s > N.bestS && !navClaimed(i)){ N.bestS = s; N.best = i; }
      }
    } else if (i === N.goal){ N.best = i; N.bestS = 1; navFinish(); break; }
    const gx = i % D, gy = (i / D) | 0;
    if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1) continue;
    const solidI = navSolid(i);
    for (let k = 0; k < 8; k++){
      const j = i + NAV_DI[k], seen = N.mark[j] === st;
      if (seen && N.hpos[j] === -2) continue;
      let c;
      if (k >= 4){   // 斜め: 空気どうしで、角を削らないときだけ
        if (solidI || !navAir(j) || !navAir(i + NAV_DX[k]) || !navAir(i + NAV_DY[k] * D)) continue;
        c = NAV_STEP * Math.SQRT2 * NAV_MUL[j];
      } else if ((c = navEnter(j)) < 0) continue;
      const ng = gi + c;
      if (seen && ng >= N.g[j]) continue;
      if (!seen){ N.mark[j] = st; N.hpos[j] = -1; }
      N.g[j] = ng; N.from[j] = i;
      N.val[j] = N.val[i] + (navSolid(j) ? V[ORIG[j]] : 0);
      if (!navOpen(j, mine ? ng : ng + navH(j))){ navFinish(); return; }
    }
  }
  const ms = performance.now() - t0;
  if (ms > N.sliceMax) N.sliceMax = ms;
}
// 道をつなげる (最後のセルから前へたどって、逆に並べる)。帰るのに要る耐久も数える
function navFinish(){
  const N = nav, kind = N.job;
  N.job = 0; N.resKind = kind; N.resOwner = N.owner; N.owner = -1; N.resOk = false; N.outN = 0;
  N.resPrio = kind === NAV_MINE && N.prio ? N.bestM : 0;
  if (N.best < 0 || (kind === NAV_MINE && N.bestS <= 0)) return;
  let n = 0;
  for (let j = N.best; j >= 0; j = N.from[j]){ if (++n > NAV_PATH_MAX) return; }
  for (let j = N.best, k = n - 1; j >= 0; j = N.from[j], k--) N.out[k] = j;
  N.outN = n; N.resOk = true;
  // 耐久: 空気は進む時間 × ENERGY_TIME、ブロックは掘る時間 × (ENERGY_TIME + ENERGY_WORK)。どちらも深さの倍率を掛ける
  let air = 0, dig = 0;
  for (let k = 1; k < n; k++){
    const j = N.out[k], p = N.out[k - 1], diag = (j - p !== 1 && j - p !== -1 && j - p !== D && j - p !== -D);
    air += NAV_STEP * (diag ? Math.SQRT2 : 1) * NAV_MUL[j];
    if (navSolid(j) && !N.air) dig += navDigSec(j) * NAV_MUL[j];
  }
  N.outE = air * ENERGY_TIME + dig * (ENERGY_TIME + ENERGY_WORK);
}

/* 素材の価値 (掘る所の点数)。次の強化に足りない素材 6 / ほかの強化に使う素材 2 / 使わない素材 0.5。めずらしいほど少し高く。
   拾わない素材は 0 (ほかに掘る物が無くなったら、navPickAll が選ぶ)
   (新しく探しはじめるときだけ。毎フレームは呼ばない) */
const SUB_USED = new Uint8Array(MATS.length);   // どこかの強化・制作に使う素材
(() => {
  const add = c => { for (const m in c || {}) if (MAT_ID[m]) SUB_USED[MAT_ID[m]] = 1; };
  for (const k in EQUIPS){ add(EQUIPS[k].cost); (EQUIPS[k].up || []).forEach(add); }
  HULL.forEach(h => add(h.cost)); CARGO.forEach(c => add(c.cost));
  for (const k of FAC_KEYS) FACILITIES[k].up.forEach(add);
  GOLEM_COST.forEach(add); add(GATE_COST);   // 遺跡のゴーレムとワープ門 (古代石・蔦・虹晶)
})();
function subWant(){
  const need = {};
  const add = c => { if (c) for (const m in c) need[m] = (need[m] || 0) + c[m]; };
  for (const k in EQUIPS){ if (!state.owned[k]) add(EQUIPS[k].cost); else add(upCost(k)); }
  add(hullCost()); add(cargoUpCost());
  for (const k of FAC_KEYS) add(facCost(k));
  const V = nav.V;
  for (let m = 1; m < MATS.length; m++){
    const k = MATS[m].key;
    let have = (state.mats[k] || 0) + (state.cargo[k] || 0);
    for (const S of state.subs) have += S.cargo[k] || 0;
    V[m] = state.skip[k] ? 0 : ((need[k] || 0) > have ? 6 : SUB_USED[m] ? 2 : 0.5) * (1 + MATS[m].xp / 25);   // (めずらしさ = 経験値。硬い素材ほど多い)
  }
}

/* ---------- 見通し (道のセルを飛ばしてまっすぐ行けるか・落とし物が見えるか) ---------- */
function navSolidAt(x, y){
  const gx = w2g(x), gy = w2g(y);
  if (gx < 0 || gy < 0 || gx >= D || gy >= D) return false;
  const i = gy * D + gx;
  return navSolid(i) || NAV_WALL[i] === 1;
}
// 自機の太さ (SUB_R) で (x0, y0) → (x1, y1) をまっすぐ通れるか
function navClear(x0, y0, x1, y1){
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  if (L < 1) return true;
  const ux = dx / L, uy = dy / L, nx = -uy * SUB_R, ny = ux * SUB_R, n = Math.ceil(L / 8);
  for (let q = 1; q <= n; q++){
    const t = q / n * L, px = x0 + ux * t, py = y0 + uy * t;
    if (navSolidAt(px, py) || navSolidAt(px + nx, py + ny) || navSolidAt(px - nx, py - ny)) return false;
  }
  return true;
}

/* ---------- 積み荷 ---------- */
// サブ機 s に拾った素材 mat を n 個積む (game/drops.js)。積めた数を返す
function subCargoAddN(s, mat, n){
  if (!s.S || state.skip[mat.key] || !subTakes(s, mat.id)) return 0;
  const t = Math.min(n, subCap() - s.n);
  if (t <= 0) return 0;
  const c = s.S.cargo;
  c[mat.key] = (c[mat.key] || 0) + t;
  s.n += t;
  return t;
}
// サブ機 s が拾える位置を、拾う者 c として書く (game/drops.js の dropColSet から)。拾えないときは false
function subDropCol(s, C, c){
  if (!s.S || !s.out || s.n >= subCap()) return false;
  C.x[c] = s.x; C.y[c] = s.y;
  return true;
}
// 入港: 積み荷を倉庫へ (素材のアイコンが倉庫の区画へ吸い込まれる)。持ち帰った分の経験値は自機に入る (deliverXp)。持ち帰った数だけ大水晶の共鳴が溜まる
//   増設基地では格納庫へ (subBankOut)
function subBank(s, now){
  if (s.at > 0){ subBankOut(s, s.at - 1, now); return; }
  const S = s.S, items = [];
  let total = 0;
  for (const k in S.cargo){ const n = S.cargo[k]; state.mats[k] = (state.mats[k] || 0) + n; items.push({ key: k, n }); total += n; }
  if (total) deliverXp(S.cargo, now);   // game/cargo.js
  S.cargo = {}; s.n = 0;
  if (!total) return;
  items.sort((a, c) => c.n - a.n);
  whSuck(items, now, s.x, s.y);   // render/base.js
  fragChargeAdd(total);           // game/crystal.js
  s.trips++; s.banked += total;
  panelDirty = true;
  sfxAt("dock", s.x, s.y, 0.5);
}

/* 増設基地 k に入港: 積み荷を格納庫へ (上限まで。あふれた分は積み荷に残る)。下ろした分の経験値はすぐ自機に入る (自機が増設基地に下ろすのと同じ)。
   輸送便が宇宙基地の倉庫へ運び、そこで大水晶の共鳴が溜まる (game/outpost.js) */
const subPut = {};   // (subBankOut が下ろした素材。経験値の計算に使い回す)
function subBankOut(s, k, now){
  const S = s.S, silo = state.out[k].silo, put = subPut;
  let room = outCap(k) - siloCount(k), total = 0;
  if (room <= 0 || !s.n) return;
  for (const m in put) delete put[m];
  for (const m in S.cargo){
    if (room <= 0) break;
    const n = Math.min(S.cargo[m], room);
    silo[m] = (silo[m] || 0) + n; room -= n; total += n; put[m] = n;
    if (S.cargo[m] - n > 0) S.cargo[m] -= n; else delete S.cargo[m];
  }
  s.n -= total;
  if (!total) return;
  deliverXp(put, now);       // game/cargo.js
  outpost.suckAt[k] = now;   // (格納庫が光る: render/outpost.js)
  s.trips++; s.banked += total; s.outBanked += total;
  panelDirty = true;
  sfxAt("dock", s.x, s.y, 0.5);
}

/* ---------- 港 (ユーザーの指示: サブ機も建設した拠点を活用して休む) ----------
   港 p = 0 (宇宙基地) / k + 1 (増設基地 k)。発着台は s.pX[p], s.pY[p] */
// 増設基地の港 p に、いまの積み荷が全部入るか
const subOutFits = (s, p) => p > 0 && outBuilt(p - 1) && outCap(p - 1) - siloCount(p - 1) >= s.n;
// 港 p へ帰ってよいか (宇宙基地はいつも。増設基地は 格納庫に積み荷が入り・武器があり・道が引けなかったばかりでないとき)
const subPortOk = (s, p) => p === 0 || (p > 0 && subOutFits(s, p) && subClock >= s.portBan && (subCanMine(s) || subCanGather(s)));
// 港 p までの見積もり (まっすぐの距離 × 深さの倍率)
const subPortCost = (s, p) => Math.hypot(s.x - s.pX[p], s.y - s.pY[p]) * energyMulPath(s.x, s.y, s.pX[p], s.pY[p]);
// いま帰るなら、どの港か: 帰ってよい港のうち いちばん近い所 (武器が無ければ宇宙基地 = 付け替えを待つ)
function subPortPick(s){
  let best = 0, bd = subPortCost(s, 0);
  for (let p = 1; p <= OUT_N; p++){
    if (!subPortOk(s, p)) continue;
    const d = subPortCost(s, p);
    if (d < bd){ bd = d; best = p; }
  }
  return best;
}
// 帰る港: 帰り道の見積もり (耐久で帰る頃を決めた道) の港がまだ使えれば そこ・無ければ選び直す
function subHomePort(s){
  const p = s.homeE >= 0 ? s.homeP : -1;
  return p >= 0 && subPortOk(s, p) ? p : subPortPick(s);
}
// 入った港 (s.at) で止まって休むか: 帰っている途中・引き戻されたとき。通りがかった増設基地 (帰る港でない) では、荷を下ろすだけで通りすぎる
const subStopAt = s => s.mode === SUB_M.RESCUE || (s.mode === SUB_M.HOME && (s.at === 0 || s.at === s.port || subPortOk(s, s.at)));

/* ---------- 帰る ---------- */
// 帰りに要る耐久の見積もり (帰り道の A* の結果から。まだ無ければ、まっすぐの距離から多めに)
function subHomeNeed(s){
  if (s.docked) return 0;
  const max = subMaxHp(), reserve = max * SUB_RESERVE + 3;
  let e;
  const mul = energyMul(s.x, s.y);   // ここでの減る速さ (深いほど大きい)
  let p = s.homeP;   // 帰る港 (帰り道の見積もりの港。まだ見積もりが無ければ、いま選ぶ港)
  if (s.homeE >= 0) e = s.homeE + Math.hypot(s.x - s.homeX, s.y - s.homeY) / SUB_SPEED * ENERGY_TIME * 1.5 * energyMulPath(s.x, s.y, s.homeX, s.homeY);
  else { p = subPortPick(s); e = Math.hypot(s.x - s.pX[p], s.y - s.pY[p]) / SUB_SPEED * ENERGY_TIME * 2.5 * energyMulPath(s.x, s.y, s.pX[p], s.pY[p]); }
  if (p === s.fromP) e = Math.min(e, s.track);   // 出てきた港へは 来た道をそのまま帰れる (出撃してから進んだ分より多くは要らない)
  return Math.ceil(e * SUB_HOME_K + reserve + (1.5 + subWaitAllow()) * mul);   // (1.5 = 帰り道を引く間に減る分)
}
// 道さがしの順番を待つ間に減る耐久の分 (ほかのサブ機が多いほど待つ。地表での分)
const subWaitAllow = () => (subCount() - 1) * 0.6;
// 帰る。sweep = その前にまわりの落とし物を拾う
function subGoHome(s, sweep){
  if (s.wait) navDrop(s);
  s.wait = 0; s.pathN = 0; s.direct = 0; s.wantHome = true; s.digCell = -1;
  s.port = subHomePort(s);   // (帰り道を引くときに、もう一度選び直す: navStart)
  if (sweep && s.n < subCap()){ subSweepStart(s); return true; }
  s.mode = SUB_M.HOME;
  return true;
}
// 帰る頃か (出撃中に毎フレーム)。帰ることにしたら true
function subCheckReturn(s){
  if (s.n >= subCap()) return subGoHome(s, false);                 // 満杯
  if (!subCanMine(s) && !subCanGather(s)) return subGoHome(s, false);   // 武器を外された (フラワーボットがあれば回収係として続ける)
  if (s.S.hp <= subHomeNeed(s)) return subGoHome(s, false);        // 耐久が帰りの分だけになった
  return false;
}

/* ---------- 動き ---------- */
// (tx, ty) へ speed で寄る (行き過ぎない)。face = 進む向きへ機首を回す
function subMoveToward(s, tx, ty, speed, dt, face){
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
  if (face && d > 2) s.angle = turnToward(s.angle, Math.atan2(dy, dx), dt);
  if (d < 0.5) return;
  const step = Math.min(speed * shipWind(s.k + 1) * dt, d);   // (翼竜の進化「追い風」: game/fossil-bot.js)
  moveWithCollision(s, dx / d * step, dy / d * step, SUB_R);
  clampToWorld(s);
  s.moving = true;
}
// 道具を (tx, ty) へ向ける (ドリルは機首を、ブレードは近い方の翼を)
function subFaceTool(s, tx, ty, dt){
  const e = subTool(s);
  let want = Math.atan2(ty - s.y, tx - s.x);
  if (e && e.kind === "blade"){
    const o = Math.atan2(e.at[1], e.at[0]), a = want - o, b = want + o;
    const da = Math.abs(wrapAng(a - s.angle)), db = Math.abs(wrapAng(b - s.angle));
    want = da < db ? a : b;
  }
  s.angle = turnToward(s.angle, want, dt);
}
// 道の先で、空気のまま見通せるいちばん遠いセル (16 マス先まで)
function subLookAhead(s, pi){
  const P = s.path, lim = Math.min(s.pathN - 1, pi + 16);
  let end = pi;
  while (end < lim && !navSolid(P[end + 1])) end++;
  for (let k = end; k > pi; k--) if (navClear(s.x, s.y, cellCX(P[k]), cellCY(P[k]))) return k;
  return pi;
}
/* 道をたどる。0 = 進んでいる / 1 = 掘っている / 2 = 着いた (目当てのブロックが無くなった) / 3 = 道を引き直す */
function subFollow(s, dt, now){
  const P = s.path, n = s.pathN;
  if (s.target && !navSolid(P[n - 1])) return 2;   // 目当てのブロックはもう無い
  // 着いたセルを進める: 空気のまま続く先 (狙っている所まで) のうち、いちばん先の近くまで来たセルの次へ
  // (見通して近道したときは、途中のセルの中心を通らないので、狙った所に着いたら一気に進める)
  let pi = s.pi;
  const lim = Math.min(n - 1, Math.max(pi, s.aimK));
  for (let q = pi; q <= lim && !navSolid(P[q]); q++){
    const j = P[q], d = Math.hypot(s.x - cellCX(j), s.y - cellCY(j));
    const lastAir = q + 1 >= n, beforeSolid = !lastAir && navSolid(P[q + 1]);
    if (d < (beforeSolid ? 6 : lastAir ? 8 : 14)) pi = q + 1;
  }
  if (pi !== s.pi){ s.pi = pi; s.aimT = 0; }
  if (pi >= n) return 2;
  const j = P[pi];
  if (navSolid(j)){
    if (!subTool(s)) return 3;
    s.stow = false;   // ふさがっている: 武器を出して掘る
    if (s.digCell !== j){ s.digCell = j; s.digT = 0; s.digMax = Math.max(6, subDigSec(s, j) * 2.5 + 3); }
    s.digT += dt;
    if (s.digT > s.digMax){ navAvoid(j, now); return 3; }   // 掘りきれない: しばらく避ける
    const tx = cellCX(j), ty = cellCY(j);
    subFaceTool(s, tx, ty, dt);
    subMoveToward(s, tx, ty, SUB_DIG_SPEED, dt, false);
    return 1;
  }
  s.digCell = -1;
  s.aimT -= dt;
  if (s.aimT <= 0){ s.aimT = 0.12; s.aimK = subLookAhead(s, pi); }
  const k = Math.max(pi, Math.min(s.aimK, n - 1)), ax = cellCX(P[k]), ay = cellCY(P[k]);
  subMoveToward(s, ax, ay, SUB_SPEED, dt, true);
  return 0;
}
// 道さがしの結果 (kind の種類) を、たどる道にする
function subAdopt(s, kind){
  s.pathN = nav.outN; s.path.set(nav.out.subarray(0, nav.outN)); s.pi = 1; s.aimT = 0; s.digCell = -1;
  s.air = nav.air; s.target = kind === NAV_MINE && !nav.air; s.gather = kind === NAV_GATHER;
  if (kind === NAV_MINE) s.hunt = nav.resPrio;   // 優先の素材を追いかける (ふだんの掘る所なら 0)
}
// いまの道具でブロック j を掘る秒 (道さがしの表を使わずに)
function subDigSec(s, j){
  const e = subTool(s);
  return e ? Math.ceil(HP[j] / cellDmg(subToolDmg(s, e), j)) / subToolHz(s, e) : Infinity;
}

/* ---------- 回収 (散らばった落とし物を拾う) ---------- */
const subIgnore = { i: new Int32Array(16).fill(-1), t: new Float64Array(16), h: 0 };
const subIgnored = (i, now) => { for (let k = 0; k < 16; k++) if (subIgnore.i[k] === i && now < subIgnore.t[k]) return true; return false; };
function subIgnoreDrop(i, now){ const k = subIgnore.h; subIgnore.h = (k + 1) % 16; subIgnore.i[k] = i; subIgnore.t[k] = now + 20000; }
function subSweepStart(s){ s.mode = SUB_M.SWEEP; s.sweepT = 0; s.dropI = -1; s.dropT = 0; s.scanT = 0; s.sweepCnt = 0; }
// 拾いに行く落とし物 (近い順に、見通せるもの)。出たばかりで待っているものの数は s.young に
function subFindDrop(s, now){
  const D_ = drops, R = SUB_SWEEP_R, R2 = R * R, x = s.x, y = s.y;
  let best = -1, bd = R2;
  s.young = 0;
  if (!D_.n) return -1;
  const cx0 = dropChunkC(x - R), cx1 = dropChunkC(x + R), cy0 = dropChunkC(y - R), cy1 = dropChunkC(y + R);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++){
    for (let j = D_.head[cy * DROP_GRID + cx]; j >= 0; j = D_.nx[j]){
      const dx = D_.x[j] - x, dy = D_.y[j] - y, d2 = dx * dx + dy * dy;
      if (d2 >= R2 || D_.m[j] === DROP_FRAG || dropIsGem(D_.m[j]) || state.skip[MATS[D_.m[j]].key] || !subTakes(s, D_.m[j])) continue;   // フラグメントと宝石は取りに行かない (通りがかりに拾うだけ)・追いかけている間は優先の素材だけ
      if (now - D_.born[j] < DROP_WAIT_MS){ s.young++; continue; }
      if (d2 < bd && !subIgnored(j, now) && navClear(x, y, D_.x[j], D_.y[j])){ bd = d2; best = j; }
    }
  }
  // 飛んでいるもの: 出たばかりなら待つ / しばらく跳ねているものは拾いに行く
  for (let k = 0; k < D_.actN; k++){
    const j = D_.act[k];
    if (D_.st[j] !== 1) continue;
    const dx = D_.x[j] - x, dy = D_.y[j] - y, d2 = dx * dx + dy * dy;
    if (d2 >= R2 || D_.m[j] === DROP_FRAG || dropIsGem(D_.m[j]) || state.skip[MATS[D_.m[j]].key] || !subTakes(s, D_.m[j])) continue;
    if (now - D_.born[j] < DROP_WAIT_FLY_MS){ s.young++; continue; }
    if (d2 < bd && !subIgnored(j, now) && navClear(x, y, D_.x[j], D_.y[j])){ bd = d2; best = j; }
  }
  return best;
}
function subSweep(s, dt, now){
  s.sweepT += dt;
  let done = s.n >= subCap() || s.sweepT > SUB_SWEEP_MAX;
  if (!done){
    const D_ = drops;
    if (s.dropI >= 0 && (D_.st[s.dropI] === 0 || D_.st[s.dropI] === 3)) s.dropI = -1;   // 拾った・吸い寄せ中
    s.scanT -= dt;
    if (s.dropI < 0 || s.scanT <= 0){ s.scanT = 0.25; const j = subFindDrop(s, now); if (j !== s.dropI){ s.dropI = j; s.dropT = 0; } }
    if (s.dropI >= 0){
      s.dropT += dt;
      if (s.dropT > 3){ subIgnoreDrop(s.dropI, now); s.dropI = -1; }
      else subMoveToward(s, D_.x[s.dropI], D_.y[s.dropI], SUB_SPEED, dt, true);
    } else if (s.young > 0 && s.sweepT < SUB_SWEEP_WAIT) s.holding = true;   // 出たばかりの落とし物を待つ
    else done = true;
  }
  if (done){
    s.sweepCnt = 0; s.pathN = 0;
    s.mode = s.wantHome ? SUB_M.HOME : SUB_M.GO;
  }
}
// まわりに拾いに行く価値のある落とし物があるか (吸引範囲の外で、見通せる)
function subSweepWorth(s, now){ return subFindDrop(s, now) >= 0 || s.young > 0; }

/* 回収係: 星に落ちている山のうち、行って拾う点数がいちばん高いもの (無ければ -1)。
   点数 = 数 × めずらしさ (優先採掘の素材は × 4) ÷ (飛んで行く秒 + SUB_C)。行き帰りの耐久で届く所だけ。
   フラグメント・拾わない素材・基地の中・出たばかり・道が引けなかった山・ほかのサブ機が向かう山のそばは選ばない。
   (行き先を考えるときだけ。落とし物の枠を全部見るが、毎フレームではない) */
function subGatherPick(s, now){
  const D_ = drops;
  if (!D_.n) return -1;
  const fly = Math.max(4, (s.S.hp - subHomeNeed(s)) / ENERGY_TIME / 2);   // 飛んで行ける秒 (行き帰り)
  let best = -1, bs = 0;
  for (let i = 0; i < DROP_MAX; i++){
    if (D_.st[i] !== 2) continue;
    const m = D_.m[i], x = D_.x[i], y = D_.y[i];
    if (m === DROP_FRAG || dropIsGem(m) || state.skip[MATS[m].key] || now - D_.born[i] < DROP_WAIT_MS || insideBase(x, y) || subIgnored(i, now)) continue;
    const gx = w2g(x), gy = w2g(y);
    if (gx < 1 || gy < 1 || gx >= D - 1 || gy >= D - 1 || !navAir(gy * D + gx)) continue;
    const sec = Math.hypot(x - s.x, y - s.y) / SUB_SPEED * (1 + NAV_MUL[gy * D + gx]) / 2;
    if (sec > fly) continue;
    let claimed = false;
    for (let q = 0; q < SUB_MAX && !claimed; q++){ const o = subs[q]; if (o !== s && o.S && o.gather && o.pathN && o.gatherI >= 0 && Math.hypot(D_.x[o.gatherI] - x, D_.y[o.gatherI] - y) < SUB_SWEEP_R) claimed = true; }
    if (claimed) continue;
    const sc = D_.cnt[i] * (1 + MATS[m].xp / 25) * (s.rank[m] ? 4 : 1) / (sec + SUB_C);
    if (sc > bs){ bs = sc; best = i; }
  }
  return best;
}
// 回収係: 次の山を選んで、そこへの道さがしを頼む。山が無ければ false
function subGatherAsk(s, now){
  const j = subGatherPick(s, now);
  if (j < 0) return false;
  s.gatherI = j; s.gatherCell = w2g(drops.y[j]) * D + w2g(drops.x[j]);
  navAsk(s, NAV_GATHER);
  return true;
}
// 回収係: 山への道さがしの結果を受け取る。true = 結果を受け取った (道があれば、それをたどる)
function subGatherTake(s, now){
  if (navPending(s, NAV_GATHER)){ s.holding = true; return false; }
  s.wait = 0;
  const r = navTake(s, NAV_GATHER);
  if (r < 0) return false;
  if (r === 1){ subAdopt(s, NAV_GATHER); s.gatherFail = 0; s.gathered++; }
  else { subIgnoreDrop(s.gatherI, now); s.gatherFail++; }   // 道が引けない山 (ふさがった穴の中など): しばらく選ばない
  return true;
}

/* ---------- 浮遊 (ボットとボムだけ): 掘れるブロックがまわりに残っているか ---------- */
function subHelpNear(s){
  const r = 5, cgx = w2g(s.x), cgy = w2g(s.y), d = subHasBomb(s) ? Infinity : subHelpDmg(s);
  let n = 0;
  for (let gy = cgy - r; gy <= cgy + r; gy++) for (let gx = cgx - r; gx <= cgx + r; gx++){
    if (!blockAlive(gx, gy)) continue;
    const i = gy * D + gx;
    if (LIGHT[i] === 1 && cellAr(i) < d) n++;
  }
  return n;
}

/* ---------- 救難 (耐久切れ) と、詰まったときの引き戻し ----------
   keep = 積み荷を落とさない (詰まって引き戻すとき) */
function subRescueStart(s, now, keep){
  const S = s.S;
  if (!keep){
    const pct = dropPct();
    for (const k in S.cargo){
      const n = S.cargo[k], d = Math.min(n, Math.ceil(n * pct / 100));
      if (d <= 0) continue;
      spawnDrop(s.x, s.y, MAT_ID[k], now, d);   // その場に落ちる (だれでも拾える)
      if (n - d > 0) S.cargo[k] = n - d; else delete S.cargo[k];
      s.n -= d;
    }
    s.rescues++;
  } else s.warps++;
  navDrop(s);
  s.pathN = 0; s.port = 0;   // (救難は宇宙基地へ)
  s.mode = SUB_M.RESCUE; s.rescueT = RESCUE_SEC; s.rescueAt = now;
  sfxAt("ui/warn", s.x, s.y, 0.7);
}
// 入港した (宇宙基地の壁の内側・増設基地の箱に入った)。通りがかった増設基地では荷を下ろすだけ (行き先はそのまま)
function subDock(s, now){
  const stop = subStopAt(s);
  if (s.at > 0 && !stop){ subBank(s, now); return; }
  s.dockAt = now; s.debt = 0; s.work = 0; s.hunt = 0; s.gather = false;
  subBank(s, now);
  if (stop){
    navDrop(s);
    s.mode = SUB_M.DOCK; s.think = 0.5 + s.k * 0.4; s.pathN = 0; s.wantHome = false; s.direct = 0; s.homeE = -1; s.stuckN = 0;
    s.port = s.at;   // (ここで休む)
    if (s.at > 0) s.outRests++;
  }
}

/* ---------- 毎フレーム ---------- */
let subClock = 0;   // サブ機の時刻 (updateSubs の now。設定の画面が「届かない」かを s.prioMiss と比べる: ui/sub-skill.js)
function updateSubs(dt, now){
  if (dt <= 0) return;
  subClock = now;
  if (nav.job) navRun(NAV_SLICE);   // 道さがしは全部のサブ機で 1 フレームに NAV_SLICE ノード
  navAvoidExpire(now);
  for (let k = 0; k < SUB_MAX; k++){
    const s = subs[k];
    if (s.S) updateSub(s, dt, now);
    else { s.out = false; s.docked = true; }
  }
  navSchedule();
}
function updateSub(s, dt, now){
  const S = s.S, M = SUB_M;
  // 帰りの見積もり (ほかの道さがしをしていない間に、ときどき)
  if (navTake(s, NAV_HOMEBG) === 1){ s.homeE = nav.outE; s.homeX = s.x; s.homeY = s.y; s.homeP = s.bgP; }
  s.at = portAt(s.x, s.y);   // (点検などで動かされても、いまの港から考える)
  s.moving = s.holding = false;
  const ox = s.x, oy = s.y;
  s.stow = s.mode === M.HOME && !s.direct;   // 帰り道: 武器をしまう (掘るときは subFollow が出す)
  switch (s.mode){
    case M.DOCK: subModeDock(s, dt, now); break;
    case M.GO: subModeGo(s, dt, now); break;
    case M.SWEEP: if (!subCheckReturn(s)) subSweep(s, dt, now); break;
    case M.HOVER: subModeHover(s, dt, now); break;
    case M.HOME: subModeHome(s, dt, now); break;
    case M.RESCUE:
      s.rescueT -= dt;
      if (s.rescueT <= 0){ s.x = s.padX; s.y = s.padY; s.angle = Math.PI / 2; s.mode = M.HOME; s.port = 0; }   // 次の行で入港する
      break;
  }
  // 入港 / 出撃 (宇宙基地と、建てた増設基地)
  s.at = portAt(s.x, s.y);
  const inside = s.at >= 0;
  if (inside !== s.docked){ s.docked = inside; if (inside) subDock(s, now); }
  if (inside) s.fromP = s.at;   // (出撃したら、この港から数える: subHomeNeed)
  s.out = !s.docked && s.mode !== M.RESCUE;
  // 武器 (自機と同じ処理。耐久はサブ機の分を使う)
  hitOwn = s.k + 1;   // サブ機の攻撃ではヒットストップしない (game/hitstop.js)
  drillStep(s.ship, dt, now);
  bladeStep(s.ship, dt, now, false);
  gunStep(s.ship, "nose", dt, now, false);
  gunStep(s.ship, "wing", dt, now, false);
  hitOwn = 0;
  subHitSound(s, dt);
  subEnergy(s, dt, now);
  subStuck(s, dt, now);
  s.track = s.docked ? 0 : s.track + Math.hypot(s.x - ox, s.y - oy) / SUB_SPEED * ENERGY_TIME * energyMul(s.x, s.y);
  s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt;
  S.x = s.x; S.y = s.y; S.angle = s.angle;
}

// 入港中: 発着台へ寄せて修復。満タンになったら行き先を考える
function subModeDock(s, dt, now){
  const q = s.port;   // (休んでいる港の発着台。増設基地では惑星の中心へ機首を向ける)
  subMoveToward(s, s.pX[q], s.pY[q], SUB_SPEED * 0.6, dt, false);
  s.angle = turnToward(s.angle, q ? OUT_ANGS[q - 1] + Math.PI : Math.PI / 2, dt);
  if (s.S.hp < subMaxHp()) return;
  if (q && !subCanMine(s) && !subCanGather(s)){ subGoHome(s, false); return; }   // 増設基地で武器を外された: 宇宙基地で付け替えを待つ
  if (s.wait === NAV_GATHER){   // 回収係: 山への道
    if (!subGatherTake(s, now)) return;
    if (s.gather){ s.mode = SUB_M.GO; s.homeE = -1; s.homeT = 1; s.stuckN = 0; s.sweepCnt = 0; s.allOut = false; }
    else s.think = s.gatherFail >= SUB_GATHER_FAIL ? (s.gatherFail = 0, SUB_IDLE_RETRY) : 0.5;
    return;
  }
  if (s.wait === NAV_MINE){
    if (navPending(s, NAV_MINE)) return;
    s.wait = 0;
    const r = navTake(s, NAV_MINE);
    if (r === 1){ subAdopt(s, NAV_MINE); s.allOut = s.scope === 2; s.mode = SUB_M.GO; s.homeE = -1; s.homeT = 1; s.stuckN = 0; s.sweepCnt = 0; }
    else if (r === 0 && s.scope === 3){ subPrioMiss(s, now); navAskMine(s, 1); }   // 優先の素材は届く所に無い: ふだんどおりに
    else if (r === 0 && s.scope < 2) navAskMine(s, 2);   // まわりに無い: 星全体から (反対側に残っていても・硬くても行く)
    else { s.think = r === 0 ? 2 : 0.5; if (r === 0 && nav.goal >= 0) navAvoid(nav.goal, now); }   // 選んだ所に届かない: しばらく避けて、ほかを選ぶ
    return;
  }
  s.think -= dt;
  if (s.think > 0) return;
  if (!subCanMine(s)){   // 武器が無い: フラワーボットがあれば落とし物を回収しに出る (回収係)。無ければ待つ
    if (!subCanGather(s)) s.think = 1;
    else if (!subGatherAsk(s, now)) s.think = 3;
    return;
  }
  if (planetBroken >= PLANET_TOTAL){ s.think = SUB_IDLE_RETRY; return; }   // 全部壊した
  navAskMine(s, subPrioReady(s, now) ? 3 : 1);   // 優先採掘のスキルがあれば、まず優先の素材を探す
}
// 掘る所をさがせる遠さ (コストの秒)。帰りの分を残した耐久で行って掘れるところまで
function subSearchReach(s){ return Math.max(4, (s.S.hp - subHomeNeed(s)) / (ENERGY_TIME + ENERGY_WORK)); }

// 出撃中: 道をたどって掘る。着いたら次の行き先を考える
function subModeGo(s, dt, now){
  if (subCheckReturn(s)) return;
  if (s.wait === NAV_GATHER){   // 回収係: 次の山への道
    if (!subGatherTake(s, now)) return;
    if (!s.gather && s.gatherFail >= SUB_GATHER_FAIL){ s.gatherFail = 0; subGoHome(s, true); }
    return;
  }
  if (s.gather && s.pathN && drops.st[s.gatherI] === 0) s.pathN = 0;   // 向かっていた山はもう無い (だれかが拾った): 選び直す
  if (s.wait === NAV_MINE){
    if (navPending(s, NAV_MINE)){ s.holding = true; return; }
    s.wait = 0;
    const r = navTake(s, NAV_MINE);
    if (r === 1) subAdopt(s, NAV_MINE);
    else if (r === 0 && s.scope === 3){   // 優先の素材は、もう届く所に無い
      const carry = s.hunt && subPrioCarry(s) > 0;
      subPrioMiss(s, now);
      if (carry){ subGoHome(s, true); return; }   // 見つけた分を持ち帰る (まわりの落とし物を拾ってから)
      navAskMine(s, s.allOut ? 2 : 0); s.holding = true; return;
    }
    else if (r === 0 && s.scope < 1){ navAskMine(s, 1); s.holding = true; return; }   // 近くに無い: 広く探す
    else if (r === 0){ subGoHome(s, true); return; }   // 行ける所に掘れる物が無い: 拾って帰る
    else return;                                       // (結果を受け取りそこねた: 次のフレームで頼み直す)
  }
  if (!s.pathN){
    if (!subCanMine(s)){   // 回収係: 次の山へ。もう無ければ、まわりを拾って帰る
      if (subGatherAsk(s, now)) s.holding = true; else subGoHome(s, true);
      return;
    }
    if (s.sweepCnt >= SUB_SWEEP_EVERY && subSweepWorth(s, now)){ subSweepStart(s); return; }
    if (navPending(s, NAV_HOMEBG)) navDrop(s);   // 掘る所さがしを先に
    navAskMine(s, subPrioReady(s, now) ? 3 : s.allOut ? 2 : 0); s.holding = true;
    return;
  }
  const st = subFollow(s, dt, now);
  if (st === 2){
    s.pathN = 0;
    if (s.gather){ s.gather = false; subSweepStart(s); return; }   // 回収係: 山に着いた。まわりを回収する (フラワーボットも拾う)
    if (s.air){ s.mode = SUB_M.HOVER; s.hoverT = 0; s.hoverX = s.x; s.hoverY = s.y; return; }
    s.sweepCnt++; s.mined++;
    if (s.hunt){ s.hunted++; s.sweepCnt = SUB_SWEEP_EVERY; }   // 優先の素材を掘った: すぐ拾う
  } else if (st === 3) s.pathN = 0;
  subHomeEstimate(s, dt);
}
// 帰りの見積もりを、ときどき頼む (結果は updateSub のはじめで受け取る)
function subHomeEstimate(s, dt){
  s.homeT -= dt;
  if (s.homeT <= 0 && !s.req && !navPending(s, NAV_HOMEBG)){ s.homeT = SUB_HOME_EVERY; navAsk(s, NAV_HOMEBG); }
}
// 浮遊: ボットとボムが掘るのを待つ
function subModeHover(s, dt, now){
  if (subCheckReturn(s)) return;
  s.hoverT += dt;
  subMoveToward(s, s.hoverX, s.hoverY, SUB_SPEED * 0.3, dt, false);
  s.holding = true;
  s.scanT -= dt;
  if (s.scanT <= 0){
    s.scanT = 1;
    // 次の所へ。その前に、ボットが落とした素材を拾いに行く (浮かんでいる間に下へ落ちていくので)
    if (s.hoverT > SUB_HOVER_MAX || !subHelpNear(s)){
      navAvoid(w2g(s.hoverY) * D + w2g(s.hoverX), now);   // 同じ所にばかり浮かばない
      s.mode = SUB_M.GO; s.pathN = 0; s.sweepCnt = SUB_SWEEP_EVERY; }
  }
  subHomeEstimate(s, dt);
}
// 帰還: 発着台への道を引いてたどる (引けなければ、まっすぐ向かって掘り進む)
function subModeHome(s, dt, now){
  if (s.docked && subStopAt(s)){ subDock(s, now); return; }   // (引き戻されて、もう壁の内側にいる・帰る港の中にいる)
  if (s.wait === NAV_HOMEJ){
    if (navPending(s, NAV_HOMEJ)){ s.holding = true; return; }
    s.wait = 0;
    const r = navTake(s, NAV_HOMEJ);
    if (r === 1){ subAdopt(s, NAV_HOMEJ); s.homeE = nav.outE; s.homeX = s.x; s.homeY = s.y; s.homeP = s.port; }
    else if (r === 0 && s.port > 0){ s.portBan = now + SUB_PORT_BAN; s.port = 0; s.homeE = -1; s.pathN = 0; return; }   // 増設基地への道が引けない: しばらく宇宙基地へ帰る
    else if (r === 0) s.direct = 1;
    else return;   // (受け取りそこねた: 頼み直す)
  }
  if (s.direct){
    // まっすぐ: 門の下 → 発着台。前にブロックがあれば道具で掘る (詰まったら subStuck が引き戻す)
    const gateY = BASE_Y + BASE_BOT + 30;
    if (s.direct === 1 && Math.hypot(s.x - BASE_X, s.y - gateY) < 30) s.direct = 2;
    const tx = s.direct === 1 ? BASE_X : s.padX, ty = s.direct === 1 ? gateY : s.padY;
    if (subTool(s)) subFaceTool(s, tx, ty, dt);
    subMoveToward(s, tx, ty, SUB_SPEED, dt, !subTool(s));
    return;
  }
  if (!s.pathN){
    navDrop(s);
    navAsk(s, NAV_HOMEJ); s.holding = true;
    return;
  }
  const st = subFollow(s, dt, now);
  if (st === 2 || st === 3) s.pathN = 0;   // 着いたのに入港していない・掘れない: 引き直す
}

// 耐久: 基地の外で 時間・掘る で減る (自機と同じ。深いほど早い)。入港中は修復
function subEnergy(s, dt, now){
  const S = s.S, max = subMaxHp();
  if (s.docked){
    s.debt = 0; s.work = 0;
    if (S.hp < max){   // (増設基地では宇宙基地の outRep % の速さ: 自機と同じ)
      s.fill += repairRate() * (s.at > 0 ? outRep(s.at - 1) / 100 : 1) * dt;
      if (s.fill >= 1){ const k = Math.floor(s.fill); s.fill -= k; S.hp = Math.min(max, S.hp + k); }
    }
    else s.fill = 0;
    return;
  }
  if (s.mode === SUB_M.RESCUE) return;
  const work = s.work > 0 ? ENERGY_WORK : 0;
  if (work) s.work -= dt;
  s.debt += (ENERGY_TIME + work) * energyMul(s.x, s.y) * dt;
  if (s.debt >= 1){ const k = Math.floor(s.debt); s.debt -= k; S.hp = S.hp > k ? S.hp - k : 0; }
  if (S.hp <= 0) subRescueStart(s, now, false);
}
// 詰まり: SUB_STUCK_T 秒ごとに進んだかを見る。止まっているつもりが無いのに進まなければ道を引き直し、何度も続いたら引き戻す
function subStuck(s, dt, now){
  const M = SUB_M;
  s.stuckT += dt;
  if (s.stuckT < SUB_STUCK_T) return;
  const moved = Math.hypot(s.x - s.stuckX, s.y - s.stuckY);
  const g = s.ship.guns, shooting = s.digCell >= 0 && (g.nose.aimed || g.wing.aimed);   // 飛び道具で硬いブロックを撃ち続けている (掘りきれなければ digMax で避ける)
  const busy = s.ship.drill.on || s.ship.blade.on || shooting || s.holding || s.wait || s.mode === M.DOCK || s.mode === M.RESCUE || s.mode === M.HOVER;
  if (busy || moved >= 12) s.stuckN = 0;
  else if (moved < 4){
    s.stuckN++;
    s.pathN = 0;
    if (s.mode === M.SWEEP && s.dropI >= 0){ subIgnoreDrop(s.dropI, now); s.dropI = -1; }
    if (s.stuckN >= SUB_STUCK_N){ s.stuckN = 0; subRescueStart(s, now, true); }
  }
  s.stuckT = 0; s.stuckX = s.x; s.stuckY = s.y;
}
// 削る音 (近くにいるときだけ・小さく・間引いて。自機の削る音のループは鳴らさない)
function subHitSound(s, dt){
  s.sndT -= dt;
  const c = s.ship, w = c.drill.hitN > 0 ? c.drill : c.blade.hitN > 0 ? c.blade : null;
  if (!w || s.sndT > 0 || !snd.ctx) return;
  s.sndT = 0.22;
  if (sndAtt(w.contactX, w.contactY) > 0.12) sfxAt(SND_HIT[w.contactMat], w.contactX, w.contactY, 0.45);
}

// 様子 (HUD・右パネル): "dock" 修復 / "idle" 待機 / "go" 採掘 / "hunt" 優先の素材を採掘 / "sweep" 回収 / "home" 帰還 / "sos" 救難
function subStatus(s){
  const M = SUB_M;
  switch (s.mode){
    case M.DOCK: return s.S.hp < subMaxHp() ? "dock" : "idle";
    case M.SWEEP: return "sweep";
    case M.HOME: return "home";
    case M.RESCUE: return "sos";
    default: return s.hunt ? "hunt" : s.gather || !subCanMine(s) ? "sweep" : "go";   // (回収係は「回収」)
  }
}
