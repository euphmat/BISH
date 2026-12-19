"use strict";
/* =========================================================
   ui/panel.js - 右パネル (スマホではボトムシート)。強化の画面
   ヘッダー: 惑星の名前と破壊率
   機体カード: 自機と装備の絵 (止まった絵) + 掘る力。押すと装備モーダル (ui/equip-modal.js) が開く
   一括強化: 詳細の右下のボタン。並んでいるもの全部 (制作・建設・付けていない装備・秘宝・覚醒と進化も) を倉庫の素材とフラグメントで 1 段ずつ順番に払えるだけ (panelAll)
   タブ:     メイン | サブ | ボット | ボム | 機体 | 基地 (ユーザーの指示: ジャンルごとに SVG のアイコンのタブで分ける。Ready は不要)。一覧を送っても上に残る
               アイコン (ui/g_<ジャンル>) と小さな名前。開いているタブは選んでいるもののジャンル (ほかの画面から飛んできたら、そのジャンルが開く)
               タブの右上の角に そのジャンルで強化できる数。タブを押すと、そのジャンルで前に選んでいたもの (無ければ先頭) を選ぶ
   タイル:   選んだタブのものを 4 列に並べる (入れ子にしない)。付けている装備が先
               絵・短い名前・Lv・覚醒の数 (◆)・次の強化までのバー (倉庫 = 実線 + 積み荷 = 斜線)。次の強化で覚醒するものはバーが金の斜め線
               右上: そろったら ▲ (金 = いま強化できる / 薄い = 積み荷と合わせればそろう)。まだなら、いちばん足りない素材 (か開く条件) の絵
               左上: 付けている機体 (自機 = シアンの点 / サブ機 = 紫の番号)。覚醒の段 (覚醒 3・6・最大) で枠の内側の色が変わる
             「強化できる」の枠の中は、使っているもの (付けている装備・機体・基地) が先
   詳細:     選んだもの 1 つ。パネルの下にいつも固定 (強化のボタンの位置が動かない)。部品は index.html に置いたまま、変わった部品だけ書き換える
               [絵] 名前 Lv12 ▸ 13 / ひとことの説明 (PANEL_BRIEF。ユーザーの指示: どんな強化か、ごく短く) / 効果 いま → 次 (黄)
               覚醒メーター (武器。次の強化で覚醒するときは覚醒の効果も いま → 次 で出す) / 付ける機体 / 素材のバー
               [強化] 押しっぱなしで続けて強化 (覚醒の手前で止まる) ・ [まとめて ×N] 倉庫の素材で上げられるだけ一度に (フラグメントは使わない)
             サブ機のタイルは、持っている機体の様子 (押すとその装備) と次の 1 機
             サブ機のスキル (data/sub-skill.js) のタイルは「機体」の枠のサブ機のとなり。段 = 搭載したサブ機の数 / 持っているサブ機の数。
               フラグメントで 1 機ずつ搭載する。詳細にサブ機ごとの設定 (優先採掘なら優先の素材 3 つ) の行。押すと設定の画面 (ui/sub-skill.js)
   覚醒する段の強化はフラグメントだけで払う (data/equipment.js の AWAKE_FRAG)。覚醒したら、その効果をいつも出す
   倉庫の素材は、宇宙基地の倉庫に素材のアイコンが積み上がって見える (render/base.js)。パネルには並べない
   制作と強化のボタンは、宇宙基地に入港している間だけ押せる (game/base.js の atBase)
   強化したときの演出 (素材が吸い込まれて光がはじける・Lv がめくれる・覚醒の金の光) は ui/upgrade-fx.js
   軽さ (ユーザーの指示: 負荷も軽く):
   - タイルは並び (タブ・ジャンルの中の順) が変わったときだけ組み直す。ふだんはタイルごとに変わった所だけ書き換える (setCls / setText)
   - バーは幅ではなく transform で動かす (setBar。レイアウトをやり直さない)
   - 機体カードの絵は動かさない (いつも見えている右パネルで SVG のアニメーションが毎フレーム描き直されるため)。ずっと続く動きはパネルに置かない
   - スマホでシートを閉じている間は、左下の「強化」の印のほかは何もしない (開くときに組み直す: ui/mobile.js の setSheet)
   ========================================================= */

let panelDirty = true;   // 構造が変わったら (装備の付け替え・制作・強化・入港・新素材・レベルアップ) 組み直す
/* tiles: 並んでいるタイル (要素と、前に書いた値) / layout: タイルの並びの目印 / ready: そろったか (キー → 0〜2)
   cost: 詳細の素材のバー / subs: サブ機の様子 / ship: 機体カードの中身の目印 / bulk: まとめて上げられる段の数
   last: ジャンルごとに前に選んでいたもの (ジャンルのキー → 項目のキー。タブを押したときに戻す) */
const panelEl = { tiles: [], layout: "", ready: {}, cost: [], subs: null, ship: "", bulk: 0, last: {} };
// 詳細の下のボタン (index.html に置いたまま使い回す): 強化 (制作・購入) / まとめて / 最大の札
const udBtn = { buy: $("udBuy"), text: $("udBuyText"), bulk: $("udBulk"), bulkN: $("udBulkN"), max: $("udMax") };
// 詳細の部品 (index.html に置いたまま。変わった部品だけ書き換える)
const udEl = { card: $("tabBody"), art: $("udArt"), name: $("udName"), lv: $("udLv"), desc: $("udDesc"), eff: $("udEff"), extra: $("udExtra"), who: $("udWho"), mats: $("udMats") };
// サブ機の様子の名前 (game/sub.js の subStatus)
const SUB_ST_NAME = { dock: "修復", idle: "待機", go: "採掘", hunt: "優先", sweep: "回収", home: "帰還", sos: "救難" };
// 優先採掘で追いかけている素材の絵 (HUD と右パネルのサブ機の行。追いかけていなければ空)
const subHuntIcon = s => s.hunt ? matIcon(MATS[s.hunt].key, "sr-msvg") : "";

const equipsOfSlot = slot => Object.keys(EQUIPS).filter(k => EQUIPS[k].slot === slot);
// 遺跡のゴーレムとワープ門 (data/ruins.js): はじまりの星でだけ作れるので、ほかの星では作ったものだけを並べる (星が変わると読み込み直すので、起動時に決めてよい)
const RUIN_PANEL = ["golem"].concat(GATE_NAMES.map((_, k) => "gate" + k)).filter(k => ruinsHere() || (k === "golem" ? golemBuilt() : gateBuilt(+k.slice(4))));
// タイルの枠: slot = その種類の装備を並べる / items = 装備ではないもの (機体の強化・サブ機・基地の施設)
const PANEL_GROUPS = [
  { key: "main", name: "メイン", icon: "g_main", slot: "nose" },
  { key: "sub",  name: "サブ",   icon: "g_sub",  slot: "wing" },
  { key: "bot",  name: "ボット", icon: "g_bot",  slot: "bot", more: RUIN_PANEL.filter(k => k === "golem") },   // 遺跡のゴーレム (data/ruins.js) は付けないボット。装備のあと
  { key: "bomb", name: "ボム",   icon: "g_bomb", slot: "bomb" },
  { key: "hull", name: "機体", icon: "g_ship", items: ["hull", "cargo", "coat", "boost", "opts", "subs"].concat(SKILL_KEYS.map(k => "sk_" + k)) },   // オプション (自機の随伴機: game/option.js)・サブ機のスキルはサブ機のとなり
  { key: "base", name: "基地", icon: "base", items: FAC_KEYS.concat(OUT_NAMES.map((_, k) => "out" + k), ["cannon"], RUIN_PANEL.filter(k => k !== "golem")) },   // 修復ドック・増設基地 (西・東・南: data/outpost.js)・星核砲 (game/cannon.js)・遺跡のワープ門
  // 秘宝 (ユーザーの指示: フラグメントで Lv100 まで強化。data/sword.js)。持っている秘宝だけ並び、1 つも無い間はタブも出さない (panelGroupShown)
  { key: "sword", name: "秘宝", icon: "sword", items: SWORD_KEYS.map(k => SW_PANEL_PRE + k) },
];
// タブを出すか (秘宝は持っている間だけ)
const panelGroupShown = g => g.key !== "sword" || swordOwnedKeys().length > 0;
const PANEL_SHOWN = () => PANEL_GROUPS.filter(panelGroupShown);
// タイルに出す短い名前 (数が多いので、絵だけでは見分けにくい。装備を足すときはここにも)
const PANEL_SHORT = { drill_starter: "ドリル", gun_water: "水鉄砲", ray_ice: "フロスト", drill_copper: "導線", ray_prism: "プリズム", drill_steam: "蒸気", pile_iron: "パイル", gun_magma: "溶岩砲", gun_tick: "時限砲", gun_horn: "霧笛砲", blade_leaf: "リーフ", gun_sand: "サンド", boom_coral: "コーラル", gun_snow: "雪玉", hammer_bedrock: "ハンマー", flame_coal: "火炎", saw_iron: "チェーン", gun_glass: "色ガラス", bomb_gas: "ガス", bot_owl: "梟", bomb_rust: "錆の瓶", hook_chain: "鎖の鉤", bot_gear: "歯車", gun_mortar: "臼砲", bot_bat: "こうもり", scythe_mist: "大鎌", bomb_toll: "鐘", gun_tube: "ネオン管", bomb_fire: "花火", umb_mist: "霧傘", bot_mouse: "鼠", gun_heat: "灼熱灯", wire_saw: "鋼糸", bomb_wedge: "鉄の楔", bot_lamp: "探照灯", gun_arc: "電弧砲", plane_paper: "紙飛行機", gun_gatling: "回転砲", fist_spring: "ばね拳", bomb_lead: "鉛玉", bot_spider: "蜘蛛", bomb_cracker: "爆竹", bot_organ: "オルガン", gun_sign: "看板砲", yoyo_steel: "ヨーヨー", bomb_domino: "ドミノ", bot_wisp: "鬼火", gun_rail: "レール", net_iron: "投網", bomb_anchor: "錨", bot_jelly: "クラゲ", gun_twig: "枝分かれ", pin_sew: "縫い針", bomb_vortex: "渦玉", bot_mirror: "鏡の人形", bomb_smoke: "煙玉", bot_moth: "ネオン蛾", gun_warp: "転送砲", grind_iron: "砥石車", bomb_cross: "信号玉", bot_pigeon: "伝書鳩", gun_rod: "避雷針", wind_spring: "ゼンマイ", bomb_grate: "鉄格子", bot_scope: "望遠鏡", gun_quake: "震源砲", stamp_type: "活字", bomb_tether: "張り綱", bot_snail: "蝸牛", gun_camera: "写真機", stone_skip: "水切り石", bomb_fuse: "導火線", bot_knight: "騎士駒", gun_loom: "杼砲", top_steel: "独楽", bomb_spring: "ぜんまい", bot_chisel: "石工", gun_morse: "電信", rake_iron: "熊手", gun_helix: "螺旋砲", pinch_iron: "やっとこ", gun_fork: "音叉砲", bubble_soap: "シャボン", bomb_boil: "蒸気釜", bot_pend: "鉄球",
  bot_cloud: "クラウド", bot_flower: "フラワー", bot_worm: "ワーム", bot_trilo: "三葉虫", bot_ammo: "アンモ", bot_ptera: "翼竜", bot_rex: "ティラノ", bot_turret: "砲台", bot_bell: "土鈴",
  bomb_soil: "土爆弾", bomb_mushroom: "キノコ", bomb_fruit: "フルーツ", bomb_moss: "苔の灯", bomb_blast: "発破", bomb_auger: "ドリル弾", hull: "船体", cargo: "積載量", coat: "コート", boost: "ブースト", opts: "オプション", subs: "サブ機", dock: "修復", out0: "西", out1: "東", out2: "南", cannon: "星核砲", golem: "ゴーレム", gate0: "西の門", gate1: "東の門" };
for (const k of SKILL_KEYS) PANEL_SHORT["sk_" + k] = SUB_SKILLS[k].name;
for (const k of SWORD_KEYS){ const w = SWORDS[k]; PANEL_SHORT[SW_PANEL_PRE + k] = w.name.length <= 5 ? w.name : w.type; }   // 秘宝: 名前 (長ければ武器の種類)
/* 詳細に出すひとことの説明 (ユーザーの指示: 非常に簡潔に、どんな強化か)。数字は書かない (効果の行に出る)。装備・強化を足すときはここにも (check.js が見る) */
const PANEL_BRIEF = {
  drill_starter: "機首で触れたブロックを削る", gun_water: "水の弾を前へ撃つ。少し離れても届く", ray_ice: "ブロックを貫いて凍らせる光線",
  blade_leaf: "両翼の刃で触れたブロックを切る", gun_sand: "両翼から砂の弾。はじけて広く当たる", boom_coral: "突き抜けて戻る。帰りは威力 2 倍",
  gun_snow: "転がるほど大きくなる雪玉",
  drill_copper: "鉱脈に電気が走り、まとめて砕く", ray_prism: "壁で跳ね返り続ける光線", hammer_bedrock: "機体のまわりをハンマーが回る",
  drill_steam: "削り続けるほど圧が満ちて強くなる",
  pile_iron: "杭を打ちこみ、奥まで突き抜ける", gun_magma: "当てたブロックを焼き、溶岩が流れる",
  flame_coal: "炎で前の面をまとめて焼く", saw_iron: "両翼の鋸で前のブロックを削る",
  gun_tick: "当てた所で時限弾がはじける。重ねて大きく", gun_glass: "砕けたかけらが壁の奥へ飛び散る", gun_horn: "音の波が壁を抜けて扇に広がる", bomb_gas: "ガスがすきまを伝って広がり燃える", bot_owl: "いちばん硬いブロックを装甲ごとつつく", bomb_rust: "錆びたブロックがじわじわ崩れ、錆がうつる", hook_chain: "刺さった鉤が鎖でひっぱり裂く", bot_gear: "歯車を押し当て、まわりごと削る", gun_mortar: "山なりに落ち、食い込んで爆ぜる", bot_bat: "こうもりが散って、まわりをかじる", scythe_mist: "前を大きく薙いでまとめて刈る", bomb_toll: "残った鐘が何度も鳴って揺さぶる", gun_tube: "刺さった管が電気でつながって焼く", bomb_fire: "星が輪に飛んで降りそそぎ爆ぜる", umb_mist: "回る傘が船のまわりを削る", bot_mouse: "鼠がもぐってまっすぐ掘り進む", gun_heat: "当て続けると熱くなって噴き出す", wire_saw: "前を横切る糸が一直線に切り裂く", bomb_wedge: "楔が星の奥へ打ち込まれて割る", bot_lamp: "足もとを照らす光で焼き崩す", gun_arc: "電気がブロックを次々に飛び移る", plane_paper: "紙飛行機がひとりでに切り込む", gun_gatling: "撃ち続けるほど弾が増える", fist_spring: "両翼の拳が交互に殴りつける", bomb_lead: "打ち上げた鉛玉が降って砕く", bot_spider: "蜘蛛が糸で降りてブロックをかじる", bomb_cracker: "跳ねまわる爆竹がパチパチ砕く", bot_organ: "広がる音の輪がブロックを崩す", gun_sign: "星やハートの形にくり抜く", yoyo_steel: "ヨーヨーがその場で回って削る", bomb_domino: "札が地面に沿って倒れて削る", bot_wisp: "鬼火が地面の中をすり抜けて焼く", gun_rail: "光の線が並んだブロックを貫く", net_iron: "網の幅でまとめて削り取る", bomb_anchor: "錨が星の奥へ沈みながら削る", bot_jelly: "触手が星の奥へのびて刺す", gun_twig: "弾が枝のように分かれて広がる", pin_sew: "針がたまった所がまとめて弾ける", bomb_vortex: "渦が外から中心へ削りこむ", bot_mirror: "左右に映した所も叩く", bomb_smoke: "煙の輪が縁から崩していく", bot_moth: "舞いながら鱗粉で広く削る", gun_warp: "壁を素通りして奥ではじける", grind_iron: "掘った穴を左右へ削り広げる", bomb_cross: "十字に爆風が走って長く崩す", bot_pigeon: "遠くの壁へ手紙を運んで弾く", gun_rod: "撃ち込んだ針に雷が落ちる", wind_spring: "ためた力を一気にほどく", bomb_grate: "四角い網で面ごと傷める", bot_scope: "いちばん硬い所を撃ち抜く", gun_quake: "同じ深さを横へ揺らして崩す", stamp_type: "四角い判で平らに削る", bomb_tether: "爆発どうしを綱で切り通す", bot_snail: "表面を這って跡ごと崩す", gun_camera: "四角く写した所をまとめて削る", stone_skip: "地面を跳ねる石で次々に削る", bomb_fuse: "地中を燃え進んで次々に爆ぜる", bot_knight: "騎士の跳び方で跳び移って突く", gun_loom: "一段ずつ平らに織り削る", top_steel: "回る独楽が表面を溝に削る", bomb_spring: "渦巻きの形に次々と爆ぜる", bot_chisel: "出っぱりを見つけて削る", gun_morse: "点と線の信号で字の形に削る", rake_iron: "奥へ打ちこみ手前へかき寄せる", gun_helix: "絡み合う二本の光が突き抜ける", pinch_iron: "弱ったブロックほど強くつぶす", gun_fork: "同じ素材のブロックがいっせいに震える", bubble_soap: "漂う泡がブロックに触れてはじける", bomb_boil: "残った釜がまわりへ蒸気を噴く", bot_pend: "振り子の鉄球が下を叩き崩す",
  bot_turret: "脚を下ろし、近くの壁を撃ちまくる", bot_bell: "鳴るたびに傷んだブロックへ響く",
  bomb_blast: "はじけた所で何度も発破する", bomb_auger: "はじけたあと星の奥へ掘り進む",
  bomb_moss: "苔をまき、耐久が戻る灯をともす",
  bot_cloud: "まわりを飛び、ブロックに雷を落とす", bot_flower: "散らばった素材を集めて届ける", bot_worm: "ブロックにもぐってかじり進む",
  bot_trilo: "岩の面を一列まとめて削る", bot_ammo: "水を飲み、溜めた水で壁を撃つ", bot_ptera: "石を落とし、積み荷を港へ運ぶ", bot_rex: "めずらしい素材を装甲ごとかむ",
  bomb_soil: "後ろにまき、落ちた所を吹き飛ばす", bomb_mushroom: "爆発のあと毒の雲が残る", bomb_fruit: "はじけた種も次々にはじける",
  hull: "耐久の上限が増える", cargo: "一度に持ち帰れる量が増える", coat: "深い所で耐久が減りにくくなる", boost: "高速移動が速くなる",
  opts: "自機に付き従い、余った装備で掘る", subs: "自分で掘って帰ってくる僚機", sk_prio: "サブ機が選んだ素材を優先して掘る",
  dock: "宇宙基地での修復が速くなる", cannon: "大水晶を撃ち抜き、次の星へ", out0: "西の港。積み荷を下ろし、修復できる", out1: "東の港。積み荷を下ろし、修復できる", out2: "南の港。積み荷を下ろし、修復できる",
  golem: "跳んで砕き、拾って運ぶ", gate0: "くぐると西の港へ。帰りも一瞬", gate1: "くぐると東の港へ。帰りも一瞬",
};
for (const k of SWORD_KEYS) PANEL_BRIEF[SW_PANEL_PRE + k] = SWORDS[k].desc;   // 秘宝の小さな解説 (12 字まで: data/sword.js)
// 強化できるもの: キー → { key, kind, g (枠) }。kind = equip / hull / cargo / coat / boost / opts (オプション) / subs / fac / out (増設基地。n = 番号) / skill (サブ機のスキル。sk = スキルのキー) /
//   golem (遺跡のゴーレム) / gate (遺跡のワープ門。n = 番号) / sword (秘宝。sw = 秘宝のキー)
const PANEL_ITEMS = {};
for (const g of PANEL_GROUPS){
  if (g.slot) g.items = equipsOfSlot(g.slot).concat(g.more || []);
  for (const k of g.items){
    const sw = k.startsWith(SW_PANEL_PRE) ? k.slice(SW_PANEL_PRE.length) : "";
    PANEL_ITEMS[k] = { key: k, g, kind: EQUIPS[k] ? "equip" : FACILITIES[k] ? "fac" : /^out\d$/.test(k) ? "out" : /^gate\d$/.test(k) ? "gate" : /^sk_/.test(k) ? "skill" : sw ? "sword" : k,
      n: sw ? 0 : +k.replace(/\D/g, "") || 0, sk: /^sk_/.test(k) ? k.slice(3) : "", sw };
  }
}
// 秘宝の強化の費用 (段ごとの表を起動のときに 1 回だけ作る。毎回オブジェクトを作らない): 秘宝のキー → [段 lv の費用]
const SW_COST_MAPS = {};
for (const k of SWORD_KEYS){ const a = SW_COST_MAPS[k] = [null]; for (let lv = 1; lv < SW_LV_MAX; lv++) a.push({ [FRAG_KEY]: swordLvCost(k, lv) }); }
// 秘宝 t の次の強化で進化する
const swordEvoNext = (t, lv) => t.kind === "sword" && SW_EVO_AT.includes((lv === undefined ? itemLv(t) : lv) + 1);
const SUB_COST_MAPS = SUB_COSTS.map(n => ({ [FRAG_KEY]: n }));   // サブ機の値段を費用の表の形で
const OPT_COST_MAPS = OPT_COSTS.map(n => ({ [FRAG_KEY]: n }));   // オプションの値段も
// 数で買うもの (サブ機・オプション): 段 = 持っている数。まとめて・押しっぱなしでは買わない
const itemFleet = t => t.kind === "subs" || t.kind === "opts";
const itemFleetMax = t => t.kind === "opts" ? OPT_MAX : subStarMax();
// いま選んでいるもの (古いセーブのタブなど、無いものなら最初のもの)
const panelItem = () => { const t = PANEL_ITEMS[state.tab]; return t && (t.kind !== "sword" || swordHave(t.sw) > 0) ? t : PANEL_ITEMS[PANEL_GROUPS[0].items[0]]; };   // (持っていない秘宝は選べない)

/* ---------- 強化できるものを同じ形で扱う ---------- */
// いまの段 (持っていない装備は 0。サブ機は持っている数)
function itemLv(t){
  switch (t.kind){
    case "equip": return state.owned[t.key] ? weaponLv(EQUIPS[t.key]) : 0;
    case "hull": return hullLv();
    case "cargo": return cargoLv();
    case "coat": return coatLv();
    case "boost": return boostLv();
    case "out": return outLv(t.n);   // 0 = まだ建てていない
    case "cannon": return cannonLv();   // 0 = まだ組み上げていない
    case "golem": return golemLv();     // 0 = まだ作っていない
    case "gate": return state.gate[t.n];   // 0 = まだ建てていない・1 = 建てた
    case "subs": return subCount();
    case "opts": return optCount();
    case "skill": return subSkillCount(t.sk);   // 搭載したサブ機の数
    case "sword": return swordHave(t.sw) > 0 ? swordLv(t.sw) : 0;   // 持っていない秘宝は 0
    default: return facLv(t.key);
  }
}
// 段 lv → lv + 1 の費用 (いちばん上なら null)
function itemCostAt(t, lv){
  switch (t.kind){
    case "equip": { const e = EQUIPS[t.key]; return (lv < 1 ? e.cost : lv < weaponMaxLv(e) ? e.up[lv - 1] : null) || null; }
    case "hull": return lv < HULL.length ? HULL[lv].cost : null;
    case "cargo": return lv < CARGO.length ? CARGO[lv].cost : null;
    case "coat": return lv < COAT.length ? COAT[lv].cost : null;
    case "boost": return lv < BOOST.length ? BOOST[lv].cost : null;
    case "out": return lv < OUT_CAP.length ? OUT_COST[lv] : null;
    case "cannon": return lv < CANNON_COST.length ? CANNON_COST[lv] : null;
    case "golem": return lv < GOLEM_COST.length ? GOLEM_COST[lv] : null;
    case "gate": return lv < 1 ? GATE_COST : null;
    case "subs": return lv < subStarMax() ? SUB_COST_MAPS[lv] : null;
    case "opts": return lv < OPT_MAX ? OPT_COST_MAPS[lv] : null;
    case "skill": return lv < Math.max(1, subCount()) ? SKILL_COST_MAPS[t.sk] : null;   // (サブ機が無いときも値段は見せる。搭載はできない: itemLocked)
    case "sword": return lv >= 1 && lv < SW_LV_MAX ? SW_COST_MAPS[t.sw][lv] : null;   // フラグメントだけ (data/sword.js の swordLvCost)
    default: return lv < facMaxLv(t.key) ? FACILITIES[t.key].up[lv - 1] : null;
  }
}
const itemCost = t => itemCostAt(t, itemLv(t));
function itemBuy(t){
  switch (t.kind){
    case "equip": return state.owned[t.key] ? upgradeItem(t.key) : craftItem(t.key);
    case "hull": return hullUpgrade();
    case "cargo": return cargoUpgrade();
    case "coat": return coatUpgrade();
    case "boost": return boostUpgrade();
    case "out": return outUpgrade(t.n);
    case "cannon": return cannonBuild();
    case "golem": return golemUpgrade();
    case "gate": return gateBuild(t.n);
    case "subs": return subBuy();
    case "opts": return optBuy();
    case "skill": return subSkillBuy(t.sk);
    case "sword": return swordLvUp(t.sw);
    default: return facUpgrade(t.key);
  }
}
const itemName = t => t.kind === "equip" ? EQUIPS[t.key].name : t.kind === "fac" ? FACILITIES[t.key].name : t.kind === "coat" ? "耐圧コート"
  : t.kind === "boost" ? "ブースター" : t.kind === "cannon" ? "星核砲" : t.kind === "out" ? OUT_NAMES[t.n] : t.kind === "skill" ? SUB_SKILLS[t.sk].name
  : t.kind === "golem" ? "遺跡のゴーレム" : t.kind === "gate" ? GATE_NAMES[t.n] : t.kind === "sword" ? SWORDS[t.sw].name : PANEL_SHORT[t.key];
// まだ持っていない (制作・建設・搭載の前): 作っていない装備と、建てていない増設基地・星核砲と、どのサブ機にも搭載していないスキルと、遺跡のゴーレム・ワープ門
const itemNone = t => (t.kind === "equip" || t.kind === "out" || t.kind === "cannon" || t.kind === "skill" || t.kind === "golem" || t.kind === "gate") && !itemLv(t);
// 建てる・作るのに要るもの: ワープ門 = つながる増設基地 / はじまりの星でだけ (遺跡の素材の機能)
const itemNoOut = t => t.kind === "gate" ? !outBuilt(t.n) : false;
const itemRuin = t => (t.kind === "golem" || t.kind === "gate") && !ruinsHere();
const BUILD_KINDS = { out: 1, cannon: 1, gate: 1 };   // ボタンの名前が「建設」のもの
function itemArt(t, cls){
  if (t.kind === "equip") return svgUse(equipIcon(EQUIPS[t.key]), cls);   // 覚醒の段の絵
  if (t.kind === "golem") return uiIcon(golemIconKey(), cls);             // 進化の段の絵 (data/ruins.js)
  if (t.kind === "sword") return svgUse(swordArt(t.sw), cls);            // 秘宝の進化の段の絵 (js/svg/sword-evo.js)
  return t.kind === "subs" ? svgUse("ship/sub", cls) : t.kind === "opts" ? svgUse("ship/opt", cls) : uiIcon(t.kind === "fac" ? FACILITIES[t.key].icon : t.kind === "skill" ? SUB_SKILLS[t.sk].icon : t.key, cls);
}
// 遺跡のゴーレムのアイコン (ui/golem + 進化の段)
const golemIconKey = lv => "golem" + AWK_SUFFIX[golemTier(lv)];
// 強化のボタンの名前 (= 何をするか)。演出の札もこれで決まる (ui/upgrade-fx.js)
const buyLabel = t => itemFleet(t) ? "購入" : t.kind === "skill" ? "搭載" : !itemNone(t) ? "強化" : BUILD_KINDS[t.kind] ? "建設" : itemFossil(t) ? "復元" : "制作";
// 素材がそろったか: 2 = 倉庫の分でそろう (いま強化できる) / 1 = 積み荷と合わせればそろう (帰れば) / 0
const costReady = c => !c ? 0 : hasMats(c) ? 2 : hasMatsSoon(c) ? 1 : 0;
/* 強化・覚醒・制作・サブ機の購入に掘り進みの条件は無い (ユーザーの指示: 地表の制限・強化画面の地表の概念を完全廃止)。
   開く条件は 図鑑 (化石ボット)・サブ機 (スキル)・増設基地 (ワープ門)・はじまりの星 (遺跡) だけ */
// 化石ボットの復元は、図鑑でその種類の部位がそろってから (data/fossil.js)
const itemFossil = t => t.kind === "equip" && !state.owned[t.key] && EQUIPS[t.key].fossil ? EQUIPS[t.key].fossil : "";
// サブ機のスキルは、サブ機を持ってから
const itemNoSub = t => t.kind === "skill" && !subCount();
const itemLocked = t => { const f = itemFossil(t); return (!!f && !fosDone(f)) || itemNoSub(t) || itemNoOut(t) || itemRuin(t) || (t.kind === "sword" && swordHave(t.sw) <= 0); };   // (持っていない秘宝は並ばない)
const itemReady = t => itemLocked(t) ? 0 : costReady(itemCost(t));
// 一覧の印: 0 / 1 (帰ればそろう) / 2 (いま強化できる) / 3 (いま強化できる・フラグメントで払う = 覚醒・進化・サブ機の購入・スキル)。
// 3 も「いま強化できる」(> 1) として扱い、タブの数の札だけ紫で別に数える (readyBadge。ユーザーの指示)
function panelReadyMap(){
  const r = {};
  for (const k in PANEL_ITEMS){
    const t = PANEL_ITEMS[k], v = itemReady(t);
    r[k] = v > 1 && itemCost(t)[FRAG_KEY] ? 3 : v;
  }
  return r;
}
// 次の強化までの割合 (いちばん足りない素材)。carry = 積み荷の分も数える
const costCarry = m => m === FRAG_KEY ? 0 : state.cargo[m] || 0;
function costFrac(c, carry){
  let f = 1;
  for (const m in c) f = Math.min(f, (costHave(m) + (carry ? costCarry(m) : 0)) / c[m]);
  return f;
}
// まとめて: いまの素材で続けて上げられる段の数。フラグメントを払う段 (覚醒・サブ機) の手前で止まる。
// 秘宝はどの段もフラグメントで払うので、進化する段の手前まで (進化は 1 回ずつ押す)
function bulkCount(t){
  if (itemFleet(t) || t.kind === "skill" || itemNone(t)) return 0;
  const sum = {}, sw = t.kind === "sword";
  let lv = itemLv(t), n = 0;
  for (;; n++, lv++){
    const c = itemCostAt(t, lv);
    if (!c || (c[FRAG_KEY] && !sw) || (sw && swordEvoNext(t, lv))) return n;
    for (const m in c){ sum[m] = (sum[m] || 0) + c[m]; if (sum[m] > costHave(m)) return n; }
  }
}

/* 一括強化 (ユーザーの指示: 一括アップグレードのボタン → 強化・制作できる装備がいっぱいあるのに押せない・秘宝も全て含めて・覚醒と進化も全部払う・右下に。
   詳細の「まとめて」はその 1 つだけ): 強化の画面に並ぶもの全部を、倉庫の素材とフラグメントで払えるだけ 1 段ずつ順番に上げる (1 つにかたよらない)。
   まだ作っていない装備の制作・建設、付けていない装備、秘宝、覚醒・進化 (フラグメントを払う段) も入る。
   1 回り (1 段ずつ) の中の順番は 使っているもの (付けている装備・機体と基地の強化・機体に付けている秘宝) → 持っているだけのもの → まだ作っていないもの。
   サブ機・オプションの購入とスキルの搭載・開く条件のあるもの (化石の図鑑・遺跡 …) は入れない */
const allOk = t => !itemFleet(t) && t.kind !== "skill" && !itemLocked(t);
// 順番の組: 0 = 使っている / 1 = 持っているだけ / 2 = まだ作っていない (制作・建設)
const allRank = t => itemNone(t) ? 2 : t.kind === "equip" ? (itemEquipped(t) ? 0 : 1) : t.kind === "sword" ? (swordWhere(t.sw) ? 0 : 1) : 0;
const allSum = {}, allLv = {}, allL0 = {}, allRk = {}, allQ = [];   // 入れ物 (使い回す): 素材 → 使う数 / 項目 → 段 / 項目 → はじめの段 / 項目 → 順番の組 (入れないものは -1) / まだ上がるかもしれないもの (順番どおり)
let PANEL_ALL = null;            // 並び (ジャンルの順)。初めて使うときに作る
const panelAllList = () => PANEL_ALL || (PANEL_ALL = PANEL_GROUPS.flatMap(g => g.items.map(k => PANEL_ITEMS[k])));
/* 一括強化で上がる段の合計。got を渡すと本当に上げ (宇宙基地でだけ)、上がったものを got に入れる。渡さなければ数えるだけ (何も変えない)。
   数えるときは使う素材を allSum に足していき、上げるときは本当に払う (どちらも 同じ順・同じ費用なので、数えた数だけ上がる)。
   使う数は増えるだけなので、一度払えなかったものはもう上がらない (allQ から外す = 1 回りで見るのは まだ上がるものだけ。重さ: 手間は上がる段の数ほど) */
const ALL_CAP = 99;              // ボタンの「+N」は ここまで数える (数えるのは数回 / 秒なので、素材がいくらでもあっても重くしない = 「+99+」。押したときは全部上げる)
function allRun(got, cap){
  const list = panelAllList(), buy = !!got;
  for (const m in allSum) allSum[m] = 0;
  allQ.length = 0;
  for (const t of list) allRk[t.key] = allOk(t) ? allRank(t) : -1;
  for (let r = 0; r < 3; r++) for (const t of list){
    if (allRk[t.key] !== r) continue;
    allLv[t.key] = allL0[t.key] = itemLv(t);
    allQ.push(t);
  }
  let n = 0;
  for (let pass = 0; allQ.length && n < cap && pass < 1000; pass++){   // (段の数には上限があるので必ず終わる。pass は念のため)
    let w = 0;
    for (let i = 0; i < allQ.length && n < cap; i++){
      const t = allQ[i], lv = allLv[t.key], c = itemCostAt(t, lv);
      let ok = !!c;
      if (ok) for (const m in c) if ((allSum[m] || 0) + c[m] > costHave(m)){ ok = false; break; }
      if (ok && buy) ok = itemBuy(t) && itemLv(t) > lv;   // (上がらなかったら止める: くり返さない)
      if (!ok) continue;
      if (!buy) for (const m in c) allSum[m] = (allSum[m] || 0) + c[m];
      else if (lv === allL0[t.key]) got.push(t);
      allLv[t.key] = lv + 1; n++;
      allQ[w++] = t;
    }
    allQ.length = w;
  }
  return n;
}
const allCount = () => allRun(null, ALL_CAP);

// 強化できるもの全部 (帰還の集計の「次の強化まで」: ui/bank.js)。{ name, icon, cost }
function upgradeTargets(){
  const r = [];
  for (const k in PANEL_ITEMS){
    const t = PANEL_ITEMS[k], cost = itemFleet(t) || t.kind === "skill" || itemLocked(t) ? null : itemCost(t), lv = itemLv(t);   // (開いていないものは出さない)
    if (cost) r.push({ name: itemName(t) + (lv ? ` Lv${lv + 1}` : ""), icon: itemArt(t, "bk-nsvg"), cost });
  }
  return r;
}

/* ---------- 小道具 ---------- */
// バー: 幅ではなく transform で動かす (レイアウトをやり直さない)。f = 0〜1。同じ値 (0.5% 刻み) なら何もしない。css で left から右へ伸びる形
function setBar(el, f){
  if (!el) return;
  const v = Math.round(clamp(f, 0, 1) * 200);
  if (el._b === v) return;
  el._b = v;
  el.style.transform = `translateX(${(v / 2 - 100).toFixed(1)}%)`;
}
// クラスの書き換え (変わったときだけ)
function setCls(el, cls){ if (el && el._cls !== cls){ el._cls = cls; el.className = cls; } }
// 右パネルが見えているか (スマホでシートを閉じている間は見えない: ui/mobile.js)
const panelShown = () => typeof SHEET_MQ === "undefined" || !SHEET_MQ.matches || sheetOpen();

/* ---------- 組み立て ---------- */
function renderPanel(r){
  panelDirty = false;
  panelEl.ready = r || panelReadyMap();
  renderShipCard();
  renderTiles();
  renderDetail();
  panelTick();
}

// 機体カード: 機体の絵 (止まった絵) と掘る力だけ。押すと装備モーダルが開く。装備が変わったときだけ描き直す
function renderShipCard(){
  const p = digPower(state.equip), key = p + JSON.stringify(state.equip) + coatStage();
  if (panelEl.ship === key) return;
  panelEl.ship = key;
  $("shipCard").innerHTML = `
    <span class="sc-view"><span class="sc-grid"></span>${shipComposite({ cls: "sc-ship" })}</span>
    <span class="sc-foot">
      <span class="sc-stat">${p ? `掘る力 <b>${fmt(p)}</b>/秒` : `<span class="none">武器なし</span>`}</span>
      <span class="sc-btn">装備<kbd class="b-long">E</kbd></span>
    </span>`;
}

/* タブ: ジャンル (PANEL_GROUPS)。開いているのは選んでいるもののジャンル (別に覚えない) */
const itemEquipped = t => t.kind === "equip" && !!state.owned[t.key] && (isEquipped(t.key) || !!onSub(t.key) || !!onOpt(t.key));
// 使っているもの (付けている装備・機体と基地の強化) が先、付けていない装備があと。同じ順位ならジャンルの中の順のまま
// (装備のジャンルに足した装備でないもの = 遺跡のゴーレム は、いちばん後ろ)
const inUseFirst = list => list.filter(t => t.kind !== "equip" ? !t.g.slot : itemEquipped(t)).concat(list.filter(t => t.kind === "equip" && !itemEquipped(t)), list.filter(t => t.kind !== "equip" && t.g.slot));
const groupItems = g => g.key === "sword" ? swordPanelItems() : inUseFirst(g.items.map(k => PANEL_ITEMS[k]));
// 秘宝のタブのタイル: 持っている秘宝だけ。付けているもの → 出る所の深い順 → 段の高い順
function swordPanelItems(){
  const list = swordOwnedKeys();
  list.sort((a, b) => (swordUsed(b) > 0) - (swordUsed(a) > 0) || SWORDS[b].tier - SWORDS[a].tier || swordLv(b) - swordLv(a) || SWORDS[a].i - SWORDS[b].i);
  return list.map(k => PANEL_ITEMS[SW_PANEL_PRE + k]);
}
// タブの数の札: ジャンルで素材で強化できる数 (金 = いま強化できるものがある) と、フラグメントで強化できる数 (紫。ユーザーの指示: 別に出す)
function readyBadge(keys, r){
  let n = 0, now = false, f = 0;
  for (const k of keys){ const v = r[k]; if (v === 3) f++; else if (v){ n++; if (v > 1) now = true; } }
  if (!n && !f) return "";
  return `<span class="pf-ns">${f ? `<b class="pf-n frag" aria-label="フラグメント ${f}">${f}</b>` : ""}${n ? `<b class="pf-n${now ? " now" : ""}">${n}</b>` : ""}</span>`;
}
// タブ 1 つ: アイコンと小さな名前 (読み上げも名前)
const tabBtn = (g, on, badge) => `<button class="pf g-${g.key}${on ? " on" : ""}" role="tab" aria-selected="${on}" aria-label="${g.name}" title="${g.name}" data-genre="${g.key}">`
  + `${uiIcon(g.icon, "pf-svg")}<span class="pf-name">${g.name}</span>${badge}</button>`;

/* タイル: 並び (どのタイルがどの枠に並ぶか) が変わったときだけ組み直す。中身 (Lv・印・バー) は updateTiles が変わった所だけ書く */
function renderTiles(){
  const r = panelEl.ready, cur = panelItem(), g = cur.g, items = groupItems(g);
  panelEl.last[g.key] = cur.key;   // このジャンルのタブに戻ったときに選び直す
  // タブ: そのジャンルで強化できる数。数が変わると組み直しになる (renderPanel) ので、ここで書けば足りる
  setHTML($("panelGenre"), PANEL_SHOWN().map(x => tabBtn(x, x === g, readyBadge(x.items, r))).join(""));
  const layout = g.key + ":" + items.map(t => t.key).join(",");
  if (layout === panelEl.layout) return;
  panelEl.layout = layout;
  // 見出しは無し (タブが名前)
  setHTML($("panelTabs"), `<div class="ug g-${g.key}"><div class="ug-row">${items.map(tileHTML).join("")}</div></div>`);
  panelEl.tiles = items.map(t => ({ t, el: $("ut-" + t.key), ico: $("uti-" + t.key), eq: $("ute-" + t.key), lv: $("utl-" + t.key), awk: $("uta-" + t.key),
    need: $("utn-" + t.key), bar: $("utb-" + t.key), car: $("utc-" + t.key), art: itemArtKey(t), nk: null, sel: null }));
}
// タイルの絵の目印 (装備は覚醒の段で絵が変わる)
const itemArtKey = t => t.kind === "equip" ? equipIcon(EQUIPS[t.key]) : t.kind === "golem" ? golemIconKey() : t.kind === "sword" ? swordArt(t.sw) : t.key;
// タイルの形だけ (中身は updateTile)。下のバーは 積み荷の分 (斜線) の上に 倉庫の分 (実線) を重ねる
const tileHTML = t => `<button class="ptab k-${t.kind}" id="ut-${t.key}" role="tab" aria-selected="false" data-tab="${t.key}" aria-label="${itemName(t)}" title="${itemName(t)}">`
  + `<i class="ut-eq" id="ute-${t.key}"></i><span class="pt-ico" id="uti-${t.key}">${itemArt(t, "pt-svg")}</span>`
  + `<span class="pt-name">${PANEL_SHORT[t.key]}</span><span class="pt-cap"><em class="pt-lv" id="utl-${t.key}"></em><i class="pt-awk" id="uta-${t.key}"></i></span>`
  + `<span class="pt-need" id="utn-${t.key}"></span><i class="pt-dot"></i><span class="pt-bar"><i class="carry" id="utc-${t.key}"></i><i id="utb-${t.key}"></i></span></button>`;
// タイルの Lv の字: サブ機 = 持っている数 / その星で持てる数・オプション = 持っている数 / 上限・まだ持っていない = 何をするか・いちばん上 = MAX
const tileLvText = (t, lv, cost, own) => itemFleet(t) ? `${lv}/${itemFleetMax(t)}` : !own ? BUILD_KINDS[t.kind] ? "建設" : itemFossil(t) ? "復元" : t.kind === "skill" ? "搭載" : "制作"
  : t.kind === "skill" ? `${lv}/${subCount()}` : cost ? "Lv" + lv : "MAX";
// タイルの状態のクラス: on (選んでいる) / none (まだ持っていない) / now・soon (そろった。fnow = フラグメントで払う = ▲ が紫) / max / wake (次の強化で覚醒) / lock (開いていない) / t1〜t3 (覚醒の段)
function tileCls(t, lv, cost, own){
  const r = panelEl.ready[t.key], mine = own && t.kind === "equip", e = mine ? EQUIPS[t.key] : null;
  const tier = e ? awakeTier(e) : own && t.kind === "golem" ? golemTier(lv) : own && t.kind === "sword" ? swordTierOfLv(lv) : 0;   // 覚醒・進化の段で枠の色
  return "ptab k-" + t.kind + (t.key === state.tab ? " on" : "") + (own ? "" : " none") + (r ? r > 1 ? " now" : " soon" : "") + (r === 3 ? " fnow" : "") + (cost ? "" : " max")
    + ((mine || t.kind === "golem") && cost && cost[FRAG_KEY] || swordEvoNext(t, lv) ? " wake" : "") + (cost && !r && itemLocked(t) ? " lock" : "") + (tier ? " t" + tier : "");
}
function updateTile(u){
  const t = u.t, lv = itemLv(t), cost = itemCostAt(t, lv), own = !itemNone(t), mine = own && t.kind === "equip", e = mine ? EQUIPS[t.key] : null;
  setCls(u.el, tileCls(t, lv, cost, own));
  const sel = t.key === state.tab;
  if (u.sel !== sel){ u.sel = sel; if (u.el && u.el.setAttribute) u.el.setAttribute("aria-selected", String(sel)); }
  setText(u.lv, tileLvText(t, lv, cost, own));
  setText(u.awk, e && e.awake && weaponAwake(e, lv) ? "◆" + weaponAwake(e, lv) : t.kind === "golem" && golemTier(lv) ? "◆" + golemTier(lv) : t.kind === "sword" && swordTierOfLv(lv) ? "◆" + swordTierOfLv(lv) : "");
  // 付けている機体: 自機 = 点 / サブ機 = 番号 / オプション = 琥珀の番号 (秘宝はいちばん前の機体)
  const sww = t.kind === "sword" ? swordWhere(t.sw, "") : "";
  const me = mine ? isEquipped(t.key) : sww === "main", sn = mine && !me ? onSub(t.key) : sww && sww !== "main" && sww[0] !== "o" ? +sww + 1 : 0;
  const on = mine && !me && !sn ? onOpt(t.key) : sww[0] === "o" ? +sww.slice(1) + 1 : 0;
  setCls(u.eq, "ut-eq" + (me ? " me" : sn ? " sub" : on ? " opt" : ""));
  setText(u.eq, sn ? String(sn) : on ? String(on) : "");
  { const art = itemArtKey(t); if (art !== u.art){ u.art = art; setHTML(u.ico, itemArt(t, "pt-svg")); } }   // 覚醒・進化の段で絵が変わる
  if (cost){ setBar(u.car, costFrac(cost, true)); setBar(u.bar, costFrac(cost, false)); }
  const nk = cost ? tileNeed(t, cost) : "";
  if (nk !== u.nk){ u.nk = nk; setHTML(u.need, tileNeedArt(nk)); }
}
// 選んでいるタイルを見える所へ (ほかの画面から飛んできたとき)
function panelReveal(){
  const el = $("ut-" + state.tab);
  if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
}
// タブを変える: そのジャンルで前に選んでいたもの (無ければ先頭 = 付けている装備が先) を選ぶ
function setPanelGenre(key){
  const g = PANEL_GROUPS.find(x => x.key === key), k = g && panelEl.last[g.key];
  const items = g ? groupItems(g) : [];
  if (!items.length) return;   // (秘宝を 1 つも持っていない)
  state.tab = PANEL_ITEMS[k] && PANEL_ITEMS[k].g === g && !(PANEL_ITEMS[k].kind === "sword" && swordHave(PANEL_ITEMS[k].sw) <= 0) ? k : items[0].key;
  panelDirty = true; updatePanel();
  $("panels").scrollTop = 0;
}
/* タイルの右上の「足りないもの」: 開く条件 (図鑑・サブ機・増設基地・星) か、いちばん足りない素材。そろっていれば空 (▲ が出る)
   返すのは目印のキー ("" / "ui:アイコン" / 素材のキー)。絵は変わったときだけ組む (tileNeedArt) */
function tileNeed(t, c){
  if (panelEl.ready[t.key]) return "";
  if (itemLocked(t)) return "ui:" + (itemFossil(t) ? "fossil" : itemNoSub(t) ? "sub" : itemNoOut(t) ? "out" + t.n : "planet");
  let worst = "", f = 1;
  for (const m in c){ const v = (costHave(m) + costCarry(m)) / c[m]; if (v < f){ f = v; worst = m; } }
  return worst === FRAG_KEY ? "ui:frag" : worst;
}
const tileNeedArt = k => !k ? "" : k.startsWith("ui:") ? uiIcon(k.slice(3), "pn-svg") : matIcon(k, "pn-svg");

/* 素材のバー: アイコン・名前・倉庫の数 / 要る数・バー (倉庫 = 実線 + 積み荷 = 斜線)
   数は panelTick が書く。そろったら緑 (ok)、積み荷と合わせればそろうなら黄 (soon)
   フラグメント (FRAG_KEY。覚醒の段・サブ機) も同じ形 (持っている数。積み荷の分は無い) */
function matChipState(m, need){
  const have = costHave(m);
  return have >= need ? "ok" : have + costCarry(m) >= need ? "soon" : "";
}
const chipCls = (m, st) => "mchip " + st + (m === FRAG_KEY ? " frag" : "");
function costChips(id, cost, more){
  return `<div class="uc-mats">${Object.keys(cost).map(m => {
    const need = cost[m], frag = m === FRAG_KEY, name = frag ? "フラグメント" : MATS[MAT_ID[m]].name, key = id + "-" + m;
    panelEl.cost.push({ m, need, key });
    return `<div class="${chipCls(m, matChipState(m, need))}" id="chip-${key}">${frag ? uiIcon("frag", "mc-ico") : matIcon(m, "mc-ico")}<span class="mc-name">${name}</span>`
      + `<span class="mc-n"><b id="cost-${key}"></b>/${fmt(need)}</span>`
      + `<span class="mc-bar"><i class="carry" id="costcar-${key}"></i><i id="costbar-${key}"></i></span></div>`;
  }).join("")}${more || ""}</div>`;
}
// 図鑑の札 (まだ復元できない化石ボット): 図鑑のアイコン・種類の名前・見つけた部位 / 4・バー。そろったら緑
function fosChip(k){
  const n = fosCount(k);
  return `<div class="mchip dig${n >= FOS_PARTS ? " ok" : ""}">${uiIcon("fossil", "mc-ico")}<span class="mc-name">${FOS_BY_KEY[k].name}</span>`
    + `<span class="mc-n"><b>${n}</b>/${FOS_PARTS}</span><span class="mc-bar"><i style="transform:translateX(${(n / FOS_PARTS * 100 - 100).toFixed(0)}%)"></i></span></div>`;
}
// サブ機の札 (サブ機のスキル。サブ機を持つまで搭載できない): サブ機のアイコン・持っている数 / 1
const subChip = () => `<div class="mchip dig">${uiIcon("sub", "mc-ico")}<span class="mc-name">サブ機</span><span class="mc-n"><b>${subCount()}</b>/1</span><span class="mc-bar"><i></i></span></div>`;
// 増設基地の札 (ワープ門。つながる増設基地を建てるまで建てられない) / 星の札 (遺跡の素材の機能。はじまりの星でだけ)
const outChip = k => `<div class="mchip dig">${uiIcon("out" + k, "mc-ico")}<span class="mc-name">${OUT_NAMES[k]}</span><span class="mc-n"><b>0</b>/1</span><span class="mc-bar"><i></i></span></div>`;
const starChip = () => `<div class="mchip dig">${uiIcon("planet", "mc-ico")}<span class="mc-name">${STARS[RUINS_STAGE].name}</span><span class="mc-n"></span><span class="mc-bar"><i></i></span></div>`;
// 効果の行: 「耐久の上限 120 → 125」。次が無い (いちばん上・まだ作っていない) ときは、いまの値だけ
const effLine = (k, v, nv, cls) => `<div class="uc-eff${cls || ""}">${k} <b>${v}</b>${nv !== "" && nv !== undefined ? `<i class="ue-arr"></i><b class="ue-nx">${nv}</b>` : ""}</div>`;
// 化石ボットの太古の力: 無視する地層の硬さ「−25%」
const ancText = (e, lv) => "−" + Math.round(fosAnc(e, lv) * 100) + "%";
// 武器のいちばん大事な効果: 威力 (回収の装備 = フラワーボットは回収範囲。ブロックの数で)。nlv = 次の段 (0 = 出さない)
function mainEff(e, nlv){
  if (e.pow) return effLine(e.stat, fosPowText(e), nlv ? fosPowText(e, nlv) : "");   // 化石ボット (data/fossil.js)
  if (e.grab){ const g = lv => (grabRange(e, lv) / BS).toFixed(1); return effLine("回収範囲", g(), nlv ? g(nlv) : ""); }
  return effLine("威力", fmt(weaponDmg(e)), nlv ? fmt(weaponDmg(e, nlv)) : "");
}
/* 覚醒メーター: 「覚醒 N」と、次の覚醒までの 10 マス (いまの段の分が埋まる。最後のマスが覚醒)
   次の覚醒が最大の段より先なら、マスは出さず数だけ */
function awakeMeter(e, lv){
  const a = weaponAwake(e, lv), next = (a + 1) * AWAKE_EVERY, can = next <= weaponMaxLv(e), fill = lv - a * AWAKE_EVERY;
  let pips = "";
  if (can) for (let k = 1; k <= AWAKE_EVERY; k++) pips += `<i class="${k <= fill ? "on" : ""}${k === AWAKE_EVERY ? " awk" : ""}${k === fill + 1 ? " nx" : ""}"></i>`;
  return `<div class="uc-awk${a ? " got" : ""}"><span class="ua-n">${awakeWord(e)}<b>${a}</b></span>${can ? `<span class="ua-pips">${pips}</span>` : ""}${awakeBadges(e, lv)}</div>`;
}
/* 覚醒 3・6・10 (化石ボットは進化 1・2・3) で付く追加効果のバッジ (data/equipment.js の AWK・絵は svg/awake-icons.js):
   六角形の枠 (段の色: 鋼・紫・金) にその効果のアイコン、横に「覚醒 3」と効果の名前、その下に小さな解説 (awk の desc。ユーザーの指示: わかりやすいように)。
   届いた段 = 光る (on) / 次に届く段 = 色を抜いて金の点線 (nx。次の強化で届くなら up) / その先 = 暗くして鍵 (lk) */
function awakeBadges(e, lv){
  if (!e.awk) return "";
  const a = weaponAwake(e, lv), an = weaponAwake(e, lv + 1), T = awakeTiers(e), W = awakeWord(e);
  const got = n => T.reduce((c, x) => c + (n >= x ? 1 : 0), 0);
  // 付いたあとの覚醒 1 回ごとに効果が育つ (data/equipment.js の AWK_GROW): 届いた段に「+N」(次の強化で育つなら金)
  const grow = e.awk.map((s, k) => { const n = awkGrowN(e, k + 1, lv); return n > 0 ? { n, up: awkGrowN(e, k + 1, lv + 1) > n } : null; });
  return tierBadges(e.key, e.awk, T.map(n => `${W} ${n}`), got(a), got(an), grow);
}
/* バッジの中身 (覚醒・進化で同じ形): key = アイコンの名前 (awk/<key>_<段>) / list = 段ごとの効果 ({ name, desc = 小さな解説 }) /
   labels = 段ごとの札 ("覚醒 3" など) / got = いま届いている段の数 / soon = 次の強化で届く段の数 /
   grow = 段ごとの育った回数 ({ n, up = 次の強化で育つ } か null。省くと出さない) */
function tierBadges(key, list, labels, got, soon, grow){
  return `<span class="ua-sk">${list.map((s, k) => {
    const st = got > k ? "on" : got === k ? "nx" + (soon > k ? " up" : "") : "lk", g = st === "on" && grow ? grow[k] : null;
    return `<i class="t${k + 1} ${st}"><span class="ua-b">${svgUse("awk/frame_" + (k + 1), "ua-fr")}${svgUse(`awk/${key}_${k + 1}`, "ua-ic")}${st === "lk" ? svgUse("awk/lock", "ua-lk") : ""}`
      + `${g ? `<s class="ua-g${g.up ? " up" : ""}">+${g.n}</s>` : ""}</span>`
      + `<span class="ua-t"><b>${labels[k]}</b>${s.name}<em>${s.desc || ""}</em></span></i>`;
  }).join("")}</span>`;
}
/* 遺跡のゴーレムの進化メーター (ユーザーの指示: 3 段階に進化する。data/ruins.js の GOLEM_TIERS・GOLEM_AWK)。
   武器の覚醒メーターと同じ形: 「進化 N」と、次の進化までのマス (最後のマスが進化) とバッジ */
function golemEvoMeter(lv){
  const t = golemTier(lv), T = GOLEM_TIERS, nx = T[t] || 0, step = nx ? nx - (t ? T[t - 1] : 0) : 0;
  let pips = "";
  for (let k = 1; k <= step; k++){ const l = nx - step + k; pips += `<i class="${l <= lv ? "on" : ""}${k === step ? " awk" : ""}${l === lv + 1 ? " nx" : ""}"></i>`; }
  return `<div class="uc-awk${t ? " got" : ""}"><span class="ua-n">進化<b>${t}</b></span>${nx ? `<span class="ua-pips">${pips}</span>` : ""}`
    + tierBadges("golem", GOLEM_AWK, T.map(n => "進化 Lv" + n), t, golemTier(lv + 1)) + `</div>`;
}
// 詳細の Lv: 「Lv12 ▸ 13」(次は金)・いちばん上は「Lv28 MAX」・サブ機とスキルは数 / 数。まだ持っていないものは出さない
function lvTagHTML(t, lv, cost, own){
  if (itemFleet(t)) return `<b class="lv-now">${lv}/${itemFleetMax(t)}</b>`;
  if (t.kind === "skill") return subCount() ? `<b class="lv-now">${lv}/${subCount()}</b>` : "";
  if (!own) return "";
  return `<b class="lv-now">Lv${lv}</b>` + (cost ? `<i class="lv-arr"></i><b class="lv-nx">${lv + 1}</b>` : `<b class="lv-max">MAX</b>`);
}

// 詳細 (選んだもの 1 つ)。部品ごとに、文字列が変わったときだけ書き換える (setHTML)
function renderDetail(){
  panelEl.cost = []; panelEl.subs = null;
  const t = panelItem(), lv = itemLv(t), cost = itemCostAt(t, lv), ready = itemReady(t), eq = t.kind === "equip", own = !itemNone(t);
  const e = eq ? EQUIPS[t.key] : null;
  // 次の強化で覚醒する: 覚醒の効果も いま → 次 で出す
  const gol = t.kind === "golem" && own;   // (遺跡のゴーレムも 3 段階に進化する: data/ruins.js)
  const awk = eq && own && !!e.awake, wake = (awk && !!cost && weaponAwake(e, lv + 1) > weaponAwake(e, lv)) || (gol && !!cost && golemTier(lv + 1) > golemTier(lv)) || (!!cost && swordEvoNext(t, lv));
  const tier = eq && own ? awakeTier(e) : gol ? golemTier(lv) : t.kind === "sword" && own ? swordTierOfLv(lv) : 0;
  let eff = "", extra = "";
  if (eq){
    eff = mainEff(e, own && cost ? lv + 1 : 0)
      + (e.anc ? effLine("地層の硬さ", ancText(e, lv), own && cost ? ancText(e, lv + 1) : "") : "")   // 化石ボットの太古の力 (data/fossil.js の fosAnc)
      + (wake ? effLine(e.awake.name, awakeText(e, lv), awakeText(e, lv + 1), " awk")
              : awk && weaponAwake(e, lv) ? effLine(e.awake.name, awakeText(e, lv), "", " awk got") : "");   // 覚醒した効果はいつも出す
    if (awk) extra = awakeMeter(e, lv);
    extra += gemSockRow(t.key, own);   // 宝石 (ジェム) の点の段 (ui/gem.js)
  } else if (t.kind === "hull"){ eff = effLine("耐久の上限", fmt(shipMaxHp()), cost ? fmt(shipMaxHp(state.lv, lv + 1)) : ""); extra = gemSockRow(GEM_HULL, true); }
  else if (t.kind === "cargo") eff = effLine("積み荷の上限", fmt(cargoCap()), cost ? fmt(cargoCap(lv + 1)) : "");
  else if (t.kind === "coat") eff = effLine("深い所の消費", "−" + coatPct() + "%", cost ? "−" + coatPct(lv + 1) + "%" : "");
  else if (t.kind === "boost") eff = effLine("高速移動", "×" + boostMul(), cost ? "×" + boostMul(lv + 1) : "");
  else if (t.kind === "out") eff = effLine("格納庫", fmt(outCap(t.n)), cost ? fmt(outCap(t.n, lv + 1)) : "");
  else if (t.kind === "golem"){
    eff = own ? effLine("積み荷の上限", fmt(golemBag(lv)), cost ? fmt(golemBag(lv + 1)) : "") + effLine("衝撃の範囲", GOLEM_SHOCK[lv - 1], cost ? GOLEM_SHOCK[lv] : "")
        + effLine("威力", fmt(golemDmg(lv)), cost ? fmt(golemDmg(lv + 1)) : "")
      : effLine("積み荷の上限", fmt(golemBag(1))) + effLine("衝撃の範囲", GOLEM_SHOCK[0]) + effLine("威力", fmt(golemDmg(1)));
    if (own) extra = golemEvoMeter(lv);   // 進化 (3 段階)
  }
  else if (t.kind === "gate") eff = effLine("つながる港", OUT_NAMES[t.n]);
  else if (t.kind === "cannon"){   // 組み上げの段 → 完成したら 1 発の威力。大水晶を砕いたら旅立つボタン
    eff = cost ? effLine("組み上げ", lv + "/" + CANNON_COST.length, (lv + 1) + "/" + CANNON_COST.length) : effLine("1 発の威力", fmt(crystalDmg(CANNON_DMG)));
    if (!cost && !crystalAlive()) extra = `<button class="ud-travel" data-travel>${starNext() ? "旅立つ" : "星の海"}</button>`;
  }
  else if (t.kind === "fac"){ const f = FACILITIES[t.key], u = v => (f.pre || "") + v + f.unit; eff = effLine(f.stat, u(facVal(t.key)), cost ? u(facVal(t.key, lv + 1)) : ""); }
  else if (t.kind === "skill"){ eff = effLine("優先する素材", PRIO_N); extra = `<div class="ud-skill">${state.subs.map((S, k) => skillRowHTML(t.sk, k)).join("")}</div>`; }
  else if (t.kind === "opts") extra = `<div class="ud-subs">${state.opts.map((O, q) => optRowHTML(q)).join("")}</div>`;
  else if (t.kind === "sword"){   // 秘宝: 威力の % と速さ・レベルで増える数 (矢・雷・波 …)・進化のメーター (3 段の絵)
    const w = SWORDS[t.sw], hz0 = swordHzAt(w, lv), hz1 = cost ? swordHzAt(w, lv + 1) : hz0, g0 = swordGrowN(w, lv), g1 = cost ? swordGrowN(w, lv + 1) : g0;
    eff = effLine("威力", swordPctAt(w, lv) + "%", cost ? swordPctAt(w, lv + 1) + "%" : "") + effLine("速さ", hz0 + "/秒", hz1 !== hz0 ? hz1 + "/秒" : "")
      + effLine(swordGrowName(w), g0, g1 !== g0 ? g1 : "", g1 !== g0 ? " awk" : "") + effLine("持っている数", swordStarText(t.sw));
    extra = swordEvoMeter(t.sw, lv);
  }
  else extra = `<div class="ud-subs">${state.subs.map((S, k) => subRowHTML(k)).join("")}</div>`;
  panelEl.bulk = bulkCount(t);
  setCls(udEl.card, "up-card k-" + t.kind + (own ? " own" : "") + (ready > 1 ? " ready" : "") + (wake ? " wake" : "") + (tier ? " t" + tier : "") + (cost ? "" : " max"));
  setHTML(udEl.art, itemArt(t, "uc-svg"));
  setHTML(udEl.name, itemName(t));
  setHTML(udEl.lv, lvTagHTML(t, lv, cost, own));
  setText(udEl.desc, PANEL_BRIEF[t.key] || "");
  setHTML(udEl.eff, eff);
  setHTML(udEl.extra, extra);
  setHTML(udEl.who, eq && own ? whoRow(t.key) : "");
  setHTML(udEl.mats, cost ? costChips(t.key, cost, itemFossil(t) ? fosChip(itemFossil(t)) : itemNoSub(t) ? subChip()
    : itemRuin(t) ? starChip() : itemNoOut(t) ? outChip(t.n) : "") : "");
  // ボタンは作り直さない (押しっぱなしの指が外れない・押している途中で消えない)
  const multi = own && !itemFleet(t) && t.kind !== "skill", dock = atBase();
  setText(udBtn.text, buyLabel(t));
  udBtn.buy.disabled = !(ready > 1 && dock);
  setHidden(udBtn.buy, !cost);
  setHidden(udBtn.max, !!cost);
  setHidden(udBtn.bulk, !cost || !multi);
  udBtn.bulk.disabled = !(panelEl.bulk > 1 && dock);
  setText(udBtn.bulkN, panelEl.bulk > 1 ? "×" + panelEl.bulk : "");
  // 数回/秒の書き換えのために、組み立てたあとで要素を拾う
  for (const c of panelEl.cost){ c.chip = $("chip-" + c.key); c.el = $("cost-" + c.key); c.bar = $("costbar-" + c.key); c.car = $("costcar-" + c.key); }
  if (t.kind === "subs") panelEl.subs = subs.map((s, k) => ({ row: $("subMini" + k), st: $("subSt" + k), mat: $("subMat" + k), hp: $("subHpFill" + k), cg: $("subCgFill" + k) }));
}
/* 秘宝の進化メーター (ユーザーの指示: 成長するごとに 3 段階で絵が進化する。data/sword.js の SW_EVO_AT = Lv30・60・100):
   「進化 N」と、次の進化までのバー、3 つの段の絵 (届いた段 = 光る / 次の段 = 点線 (次の強化で届くなら金) / その先 = 暗く鍵) */
function swordEvoMeter(k, lv){
  const t = swordTierOfLv(lv), nx = SW_EVO_AT[t] || 0, from = t ? SW_EVO_AT[t - 1] : 1, f = nx ? (lv - from) / (nx - from) : 1;
  return `<div class="uc-awk sw${t ? " got" : ""}"><span class="ua-n">進化<b>${t}</b></span>`
    + (nx ? `<span class="sw-evb"><i style="transform:scaleX(${f.toFixed(3)})"></i><em>Lv${nx}</em></span>` : "")
    + `<span class="sw-evs">${SW_EVO_AT.map((at, q) => {
      const st = lv >= at ? "on" : q === t ? "nx" + (lv + 1 >= at ? " up" : "") : "lk";
      return `<i class="${st}">${svgUse("sword/" + k + AWK_SUFFIX[q + 1], "sw-evsvg")}<b>Lv${at}</b>${SW_EVO_NAME[q + 1]}</i>`;
    }).join("")}</span></div>`;
}
/* 付ける機体: 自機 | サブ1 … | OP1 … (持っている分)。付けている機体が光る。押すとそこへ付け替え、光っている所を押すと外す (どこでもできる)
   サブ機もオプションも無ければ「付ける / 装備中」の 1 つ */
function whoRow(k){
  const n = subCount(), m = optCount(), on = isEquipped(k), sn = onSub(k), pn = onOpt(k), art = n + m < 3;
  const chip = (who, name, art, act, cls) => `<button class="uw${act ? " on" : ""}${cls}" data-who="${who}" data-key="${k}" aria-pressed="${!!act}">${art ? svgUse(art, "uw-svg") : ""}<span>${name}</span></button>`;
  if (!n && !m) return `<div class="ud-who one">${chip("main", on ? "装備中" : "付ける", "ship/body", on, "")}</div>`;
  return `<div class="ud-who">${chip("main", "自機", "ship/body", on, "")}`
    + state.subs.map((S, i) => chip(i, "サブ" + (i + 1), art ? "ship/sub" : "", sn === i + 1, " sub")).join("")
    + state.opts.map((O, q) => chip("o" + q, "OP" + (q + 1), art ? "ship/opt" : "", pn === q + 1, " opt")).join("") + `</div>`;
}
// 持っているオプション q: 付けている装備の絵と掘る力。押すとその装備 (装備画面)
function optRowHTML(q){
  const eq = state.opts[q].equip, p = digPower(eq);
  let icons = "";
  for (const sl of SLOT_KEYS){ const e = EQUIPS[eq[sl]]; if (e) icons += svgUse(equipIcon(e), "or-i"); }
  return `<button class="sub-row opt-row" data-optequip="${q}"><span class="sr-ico">${svgUse("ship/opt", "sr-svg")}</span><em class="sr-n">${q + 1}</em>`
    + `<span class="or-eq">${icons || `<span class="or-none">装備なし</span>`}</span><b class="or-p">${p ? fmt(p) : ""}</b><span class="skr-go">装備</span></button>`;
}
// 持っているサブ機 k: 様子 (耐久・積み荷のゲージ)。押すとその装備
const subRowHTML = k => `<button class="sub-row" id="subMini${k}" data-subequip="${k}"><span class="sr-ico">${uiIcon("sub", "sr-svg")}</span><em class="sr-n">${k + 1}</em><b class="sr-st" id="subSt${k}"></b>`
  + `<span class="sr-mat" id="subMat${k}"></span><span class="sr-bars"><span class="sr-bar hp"><i id="subHpFill${k}"></i></span><span class="sr-bar cg"><i id="subCgFill${k}"></i></span></span></button>`;
/* サブ機 k のスキルの行 (スキルの詳細): 番号・優先の素材 3 つ (まだ見つけていない素材は影)。押すと設定の画面 (ui/sub-skill.js)。
   搭載していないサブ機は薄く「未搭載」 */
function skillRowHTML(sk, k){
  const S = state.subs[k], on = !!S.sk[sk];
  const slots = on ? S.prio.map((m, q) => `<span class="skr-slot${m ? "" : " empty"}"><b>${q + 1}</b>${m ? prioIcon(m, "skr-svg") : ""}</span>`).join("") : `<span class="skr-off">未搭載</span>`;
  return `<button class="sk-row${on ? "" : " off"}" data-skillsub="${k}"${on ? "" : " disabled"}><span class="sr-ico">${uiIcon("sub", "sr-svg")}</span><em class="sr-n">${k + 1}</em>`
    + `<span class="skr-slots">${slots}</span>${on ? `<span class="skr-go">設定</span>` : ""}</button>`;
}
// 優先の素材の絵 (まだ見つけていない素材は、素材の色の影: css の .unk)
const prioIcon = (key, cls) => matIcon(key, cls + (state.found[key] ? "" : " unk"));
// サブ機の数字 (数回/秒)
function updateSubCards(){
  for (let k = 0; k < SUB_MAX; k++){
    const h = panelEl.subs[k], s = subs[k];
    if (!s.S || !h.st) continue;
    const st = subStatus(s);
    setText(h.st, SUB_ST_NAME[st]);
    setHTML(h.mat, subHuntIcon(s));
    setCls(h.row, "sub-row s-" + st);
    setWidth(h.hp, s.S.hp / subMaxHp() * 100);
    setWidth(h.cg, s.n / subCap() * 100);
  }
}

/* ---------- 制作・強化・付け替え ---------- */
// t を 1 段上げる (制作・購入も)。hold = 押しっぱなしの 1 段 (音と演出を軽く)。うまくいったら true
function panelBuy(t, hold){
  const e = EQUIPS[t.key], first = itemNone(t), made = itemFleet(t) || t.kind === "skill" || (t.kind === "equip" && !state.owned[t.key]);
  const sw = t.kind === "sword", a = made || !e ? 0 : weaponAwake(e), ev = sw ? swordTier(t.sw) : 0, label = buyLabel(t), mats = itemCost(t);
  const tier = e && !made ? awakeTier(e) : ev;   // (強化する前の段)
  if (!itemBuy(t)){ sfx("ui/deny"); return false; }
  const awoke = (!made && !!e && weaponAwake(e) > a) || (sw && swordTier(t.sw) > ev);   // (秘宝は進化した)
  if (made){
    // 組み上げて「できた」→ そのまま付いたら、付ける音を続けて (BGM は少し下げる)
    sfx("craft"); sndMusicDuck(2);
    if (e && isEquipped(t.key)) sndAttach(e.slot, 0.9);
  } else if (awoke){ sfx("awaken"); sndMusicDuck(2.5); }   // 覚醒した: 大きな音と、金の光 (ui/upgrade-fx.js)
  else { sfx("upgrade", hold ? 0.6 : 1); sndMusicDuck(1.5); }
  panelDone();
  upgradeFx(made || first ? "make" : awoke ? "awake" : hold ? "hold" : "up", t, { mats, n: 1, tier, label });
  return true;
}
// まとめて: 上げられるだけ一度に (フラグメントを払う段の手前まで)。音は 1 回
function panelBulk(t){
  let n = atBase() ? bulkCount(t) : 0, done = 0;
  const mats = itemCost(t);
  while (n-- > 0 && itemBuy(t)) done++;
  if (!done){ sfx("ui/deny"); return; }
  sfx("upgrade"); sndMusicDuck(1.5);
  panelDone();
  upgradeFx(done > 1 ? "bulk" : "up", t, { mats, n: done, tier: 0, label: "強化" });
}
// 覚醒・進化の数の合計 (一括強化で覚醒・進化したかを見る。押したときだけ)
function allAwakeSum(){
  let n = 0;
  for (const t of panelAllList()){
    if (t.kind === "equip"){ const e = EQUIPS[t.key]; if (state.owned[t.key] && e.awake) n += weaponAwake(e); }
    else if (t.kind === "sword"){ if (swordHave(t.sw) > 0) n += swordTier(t.sw); }
    else if (t.kind === "golem") n += golemTier(golemLv());
  }
  return n;
}
// 一括強化: 並んでいるもの全部を 1 段ずつ順番に、払えるだけ (allRun)。音と演出は 1 回 (覚醒・進化したものがあれば覚醒の音と金の光)
function panelAll(){
  if (!atBase()){ sfx("ui/deny"); return; }
  allRun(null, Infinity);
  const mats = {}, got = [], awk0 = allAwakeSum();   // 使う素材 (演出で飛ばす)・上がったもの
  for (const m in allSum) if (allSum[m]) mats[m] = allSum[m];
  const done = allRun(got, Infinity);
  if (!done){ sfx("ui/deny"); return; }
  const awoke = allAwakeSum() > awk0;
  if (awoke){ sfx("awaken"); sndMusicDuck(2.5); } else { sfx("upgrade"); sndMusicDuck(1.5); }
  panelDone();
  upgradeFx("all", panelItem(), { mats, n: done, tier: 0, label: "強化", tiles: got, awoke });
}
// 付け替え: who = "main" (自機) / サブ機の番号 / "o" + オプションの番号。付いている所をもう一度押すと外す
function panelWho(k, who){
  who = String(who);
  const S = who === "main" ? null : who[0] === "o" ? state.opts[+who.slice(1)] : state.subs[+who], eq = who === "main" ? state.equip : S && S.equip;
  if (!eq) return;
  const slot = SLOT_KEYS.find(s => eq[s] === k);
  if (slot ? !unequipSlot(slot, eq) : !equipItem(k, null, eq)){ sfx("ui/deny"); return; }
  if (slot) sfx("eq/detach"); else sndAttach(EQUIPS[k].slot);
  panelDone();
}
function panelDone(){ saveState(); panelDirty = true; updatePanel(); updateHUD(); }
// 強化の画面を出す (装備モーダルから)。key を渡すとそれを選ぶ
function panelGo(key){
  if (key && PANEL_ITEMS[key]){
    state.tab = key;   // タブはそのジャンルになる
  }
  if (equipOpen) setEquipModal(false);
  if (SHEET_MQ.matches) setSheet(true);
  panelDirty = true; updatePanel();
  panelReveal();
}

// 数回/秒 (loop.js の hudT) と操作のたび。シートを閉じている間は左下の印だけ
function updatePanel(){
  const r = panelReadyMap();
  let any = 0;
  for (const k in r) if (r[k] > any) any = r[k];   // ほかのタブのものも数える
  // スマホの左下の「強化」の印 (そろったものがある)
  setHidden($("mPanelDot"), !any);
  setCls($("mPanelDot"), "pt-dot " + (any > 1 ? "now" : "soon"));
  if (!panelShown()) return;
  // 素材がそろったか・まとめて上げられる数が変わったら組み直す
  if (!panelDirty){
    for (const k in r) if (r[k] !== panelEl.ready[k]){ panelDirty = true; break; }
    if (!panelDirty && bulkCount(panelItem()) !== panelEl.bulk) panelDirty = true;
  }
  if (panelDirty){ renderPanel(r); allStale = true; }
  else panelTick();
  updateAllBtn();
}
/* 一括強化のボタン: 上がる段の合計「+N」。宇宙基地の外・上がるものが無いときは押せない。
   数え直すのは 倉庫の素材かフラグメントが変わったとき・強化の画面を組み直したとき (強化・付け替え …)・念のため 2 秒ごと (重さ: ふだんは足し算だけ) */
let allN = 0, allSigM = -1, allSigF = -1, allAge = 0, allStale = true;
function updateAllBtn(){
  let ms = 0;
  for (const m in state.mats) ms += state.mats[m];
  if (allStale || ms !== allSigM || state.frag !== allSigF || --allAge <= 0){
    allStale = false; allSigM = ms; allSigF = state.frag; allAge = 10;
    allN = allCount();
  }
  setText($("upAllN"), allN >= ALL_CAP ? "+" + ALL_CAP + "+" : allN ? "+" + allN : "");
  $("upAll").disabled = !(allN && atBase());
}
// 数字とバーだけ書き換える (変わった所だけ)
function panelTick(){
  setWidth($("sideProgress"), planetBroken / PLANET_TOTAL * 100);
  setText($("sidePct"), pctText(planetBroken, PLANET_TOTAL));
  const lk = layerNow();   // いま掘っている地層と、掘った割合
  setText($("layerName"), LAYERS[lk].name);
  setText($("layerPct"), pctText(Math.max(0, layers.total[lk] - layers.left[lk]), layers.total[lk]));
  for (const u of panelEl.tiles) updateTile(u);
  if (panelEl.subs) updateSubCards();
  for (const c of panelEl.cost){
    const have = costHave(c.m);
    setText(c.el, fmt(have));
    setBar(c.bar, have / c.need);
    setBar(c.car, (have + costCarry(c.m)) / c.need);
    setCls(c.chip, chipCls(c.m, matChipState(c.m, c.need)));
  }
}

/* ---------- 操作 ---------- */
$("planetIco").innerHTML = uiIcon("planet", "ph-svg");
setText($("planetName"), PLANET_NAME);
$("sheetEquipIco").innerHTML = svgUse("ship/body", "sw-svg");
$("eqmUpIco").innerHTML = uiIcon("level", "sw-svg");
$("shipCard").addEventListener("click", () => setEquipModal(true));
$("panelTabs").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]");
  if (!b || b.dataset.tab === state.tab) return;
  state.tab = b.dataset.tab;
  // 枠ごとに D6 / E6 / G6 / A6 / B6 / D7
  sfx("ui/tab", 1, dspSemi([0, 2, 5, 7, 9, 12, 14][PANEL_GROUPS.indexOf(panelItem().g)] || 0));
  panelDirty = true; updatePanel();
  panelPickFx();   // 詳細の絵がすっと入れ替わる (ui/upgrade-fx.js)
});
$("panelGenre").addEventListener("click", e => {
  const b = e.target.closest("[data-genre]");
  if (!b || b.dataset.genre === panelItem().g.key) return;
  // メイン … 基地 で D6 / E6 / G6 / A6 / B6 / D7 (タイルを選ぶ音と同じ)
  sfx("ui/tab", 1, dspSemi([0, 2, 5, 7, 9, 12, 14][PANEL_GROUPS.findIndex(g => g.key === b.dataset.genre)] || 0));
  setPanelGenre(b.dataset.genre);
  panelPickFx();
});
/* 強化のボタンの押しっぱなし: しばらく押すと続けて強化する (だんだん速く)。素材が切れたら・覚醒の手前で止まる */
const UP_HOLD_WAIT = 380, UP_HOLD_STEP = 170, UP_HOLD_MIN = 70;   // ミリ秒
const upHold = { t: null, id: 0, timer: 0, gap: 0, fired: false };
function upHoldStep(){
  const t = upHold.t, c = t && itemCost(t);
  if (!c || (c[FRAG_KEY] && t.kind !== "sword") || swordEvoNext(t) || !hasMats(c) || !atBase() || panelItem() !== t){ upHoldEnd(); return; }   // (秘宝は進化の手前まで続けて)
  upHold.fired = true;
  udBtn.buy.classList.add("hold");
  if (!panelBuy(t, true)){ upHoldEnd(); return; }
  upHold.gap = Math.max(UP_HOLD_MIN, upHold.gap * 0.9);
  upHold.timer = setTimeout(upHoldStep, upHold.gap);
}
function upHoldEnd(){ clearTimeout(upHold.timer); upHold.t = null; udBtn.buy.classList.remove("hold"); }
udBtn.buy.addEventListener("pointerdown", e => {
  upHoldEnd(); upHold.fired = false;
  const t = panelItem();
  if (udBtn.buy.disabled || itemFleet(t) || t.kind === "skill" || !itemLv(t)) return;   // 制作と購入・搭載は 1 回ずつ
  upHold.t = t; upHold.id = e.pointerId; upHold.gap = UP_HOLD_STEP;
  upHold.timer = setTimeout(upHoldStep, UP_HOLD_WAIT);
});
for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, e => { if (upHold.t && e.pointerId === upHold.id) upHoldEnd(); });
window.addEventListener("blur", upHoldEnd);
udBtn.buy.addEventListener("contextmenu", e => e.preventDefault());   // 指の長押しのメニューを出さない
udBtn.buy.addEventListener("click", () => {
  const fired = upHold.fired;
  upHoldEnd(); upHold.fired = false;
  if (!fired) panelBuy(panelItem());   // 押しっぱなしで強化したあとの click は数えない
});
udBtn.bulk.addEventListener("click", () => panelBulk(panelItem()));
$("upAllIco").innerHTML = uiIcon("level", "ua-svg");
$("upAll").addEventListener("click", panelAll);
$("tabBody").addEventListener("click", e => {
  const w = e.target.closest("[data-who]");
  if (w){ panelWho(w.dataset.key, w.dataset.who); return; }
  const se = e.target.closest("[data-subequip]");
  if (se){ setEquipModal(true, +se.dataset.subequip); return; }
  const oe = e.target.closest("[data-optequip]");
  if (oe){ setEquipModal(true, "o" + oe.dataset.optequip); return; }
  const sk = e.target.closest("[data-skillsub]");
  if (sk){ setSkillModal(true, +sk.dataset.skillsub); return; }
  if (e.target.closest("[data-travel]")) setTravel(true);
});
