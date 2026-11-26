# BISH — 開発のきまり (AI・人の両方が読む)

BILLION SHOOTING の続編。機首のドリルで「はじまりの星」(約10万ブロック・26素材・6地方) を掘り進める。
グラフィックに大量の SVG を足していく前提で、**壊れない・重くならない・AI が迷わない** ことを最優先にした作り。

## 絶対のきまり

1. **ブラウザで動作確認しない** (ユーザーの指示)。確認は `node tools/check.js` で行う。見た目はユーザーが確かめる
2. **変更したら必ず `node tools/check.js` を実行し、全部 ✔ にする** (急ぐときは `--quick`。最後は必ずフル)
3. **重くならないことが大前提**。下の「重さのきまり」を守り、check.js の「7. 重さ」が目安に収まること
4. ビルド不要の素の HTML / CSS / JS。フレームワーク・npm・モジュール (import) は使わない
5. 全ファイルが通常の `<script>` としてグローバルを共有する。**トップレベルの名前 (const/let/function) はファイルをまたいで重ねない** (ブラウザではそのファイルごと読めなくなる。check.js が見つける)
6. コメント・画面の文言は日本語。各ファイルの先頭に「何のファイルか」のコメントを書く
7. 回収ボット・スキルツリー・新しい装備は、ユーザーが言うまで作らない。いまある装備はユーザーが決めた3つだけ:
   メインウェポン = スターター・ドリル / サブウェポン = リーフブレード (葉 500) / ボット = クラウドボット (雲 100)
8. **ダメージは 1 以上の整数。小数は使わない** (ユーザーの指示)。ブロックの HP も整数。威力は `weaponDmg` (data/equipment.js) を通す

## ファイルの地図 (読み込み順 = index.html の順)

```
js/core/    util (DOM・数値表示・ノイズ) / perf (重さの計測) / state (セーブ)
js/svg/     kit (SVG の土台) / ship / equip / materials (素材アイコン) / ui (UI アイコン)   ← 絵はすべてここ
js/data/    materials (素材26種) / planet (星の生成・明るさ・保存) / equipment (スロット・装備・制作)
js/game/    input / view (キャンバス・ズーム) / physics (衝突) / player (移動) / drill (掘削・ダメージ・獲得・レベル) / blade (サブウェポン) / bot (ボット) / loop
js/render/  art (焼いた機体と装備を描く) / block-tex (ブロックのテクスチャ) / blocks (惑星) / fx (火花・破片) / dmg-pop (与ダメージの数字) / draw
js/ui/      notify / hud / panel (機体カード・強化のタブ・記録) / title / minimap / settings / devhud (F3) / equip-modal (装備・E) / mobile
js/main.js  起動 (最後)
tools/      check.js (点検) / gallery.html (アセット図鑑。ブラウザで開くだけ)
```

読み込み時に実行されるコードは、先に読まれたファイルの定義にしか依存できない (関数の中から呼ぶ分には順番は関係ない)。
新しいファイルは index.html に足す (足し忘れは check.js が見つける)。図鑑に必要なら tools/gallery.html にも足す。

## グラフィックのしくみ

### SVG アセット (js/svg/kit.js)

すべての SVG は `defSVG("種類/キー", [x, y, w, h], 本文, { canvas, dom })` で登録する。
- 名前: `mat/<素材キー>` `ui/<キー>` `ship/<部品>` `equip/<装備キー>` (新しい種類を作ってもよい: `bg/…` `fx/…` など)
- 本文は文字列か `(args) => 文字列`。**id は必ず `$名前` と書く** (`id="$body"` / `url(#$body)`)。使う場所ごとに自動で一意になる
- 使ってはいけない: `<text>` (キャンバスで焼けない) / `<image>` / `<script>` / `on〜` 属性 / 外部 URL / `<foreignObject>`
- 1アセット 12KB まで
- 部品: `SV.lin` `SV.rad` `SV.radBox` `SV.face` (面の3色グラデ) `SV.blur` `SV.ground` (地面の影) `SV.shine` (つや)

使い方は3つだけ。用途で選ぶ:

| 関数 | 使う場面 | 重さ |
|---|---|---|
| `svgUse(name, cls)` | DOM に並べるアイコン・カード (何十個でも) | 共有シンボルを `<use>` で指すだけ。いちばん軽い |
| `svgInline(name, cls, args)` | DOM で止めたり動かしたりしたい絵 (HUD の回るドリル) | 中身を毎回置く。数個まで |
| `svgCompose(vb, parts)` / `shipComposite()` | 機体 + 装備の重ね合わせ (格納庫・タイトル) | 同上 |
| `svgBake(name, maxScale, args, key)` | キャンバスで描くもの (機体・装備・将来の敵や背景) | 起動時か初回に1回だけ画像に焼く。毎フレームは drawImage だけ |

**キャンバスで SVG を毎フレーム描くことは絶対にしない。** 必ず `svgBake` で焼いて `uaImg` (render/art.js) で描く。
アニメーションは「数コマ焼いて切り替える」(ドリルの回転 = 6コマ) か「部品を重ねて動かす」(噴射炎の伸縮)。

### ブロックのテクスチャ (js/render/block-tex.js)

素材ごとに `TEX_PIXEL.<キー>(x, y, f)` が 128x128 の「つながる1枚絵」の色を返す。各ブロックはそこから位置で 32x32 を切り出す。
- ノイズは周期的なもの (`pn` `pf` `ph` `cellsAt`) だけを使う (シートの端がつながるように)。`sin` は 128 で割り切れる周期に
- 明るさ4段と奥の壁の版は自動で作られる。初めて画面に出たときに焼く (起動を軽く)

### 描き方のきまり (見た目をそろえる)

- **光は左上から**。面は上が明るく下が暗いグラデ、輪郭は素材色を暗くした線、上の縁につや
- 素材アイコンは 48x48、下に `SV.ground()`。岩・鉱石の仲間は `MAT_ROCK(パレット, 模様)`、層のあるものは `MAT_CUBE` を土台に
- UI アイコンは 24x24。線は太め、形は単純に
- 色の意味: シアン `#7df9ff` = 自機・操作 / 黄 `#ffd60a` = レベル・めずらしい / 警告帯 `#ffc83d` = 装備・スロット / 緑 = 耐久 / 赤 = 危険・宙域の縁
- 素材の色は data/materials.js の `color` とアイコン・テクスチャで揃える
- 自機の座標: +x が機首、中心が原点。装備はスロット (data/equipment.js の SLOTS) の位置が原点
- 機体と全スロットの装備は SHIP_VIEW (svg/ship.js) に収める。ボットは機体の右上に浮かべて見せる

## 作り方 (レシピ)

### 素材を足す
1. `js/data/materials.js` の MATS に `{ key, g (まとまり), name, color, hp, xp, desc, glow? }` を足す
2. `js/render/block-tex.js` の TEX_PIXEL にテクスチャを足す
3. `js/svg/materials.js` の MAT_ICONS にアイコンを足す
4. `js/data/planet.js` の生成で、どこに出るかを決める (出ない素材にしない)
5. 生成を変えたら `PLANET_VER` を上げる (古いセーブの破壊ビットマップを読まないため)
6. `node tools/check.js` → 図鑑 (tools/gallery.html) で見た目をユーザーに確かめてもらう

### 装備の種類 (スロット = 右パネルのタブ)

| 種類 | スロット | タブ | いまある装備 | 効果のファイル |
|---|---|---|---|---|
| メインウェポン | `nose` (機首) | main | スターター・ドリル | game/drill.js |
| サブウェポン | `wing` (両翼) | sub | リーフブレード (葉 500) | game/blade.js |
| ボット | `bot` (随伴。機体には付かず飛び回る) | bot | クラウドボット (雲 100) | game/bot.js |

ダメージは整数: 装備は `dmg` (1回の威力) と `hz` (1秒に当てる回数)。`hitCount` / `hitSpend` で回数を数え、
`cutCircle` (円に触れたブロック) か `damageBlock` (1つ) で当てる (どれも game/drill.js)。威力は `weaponDmg(e)` (レベル込み・整数)。
当てた装備 `e` を最後の引数で渡すと、与ダメージの数字がその種類の色で出る (render/dmg-pop.js。とどめの一撃は大きく)。

### 装備を足す (ミサイル / ビーム / 別のボット …)
1. `js/data/equipment.js`: EQUIPS に `{ slot, kind, art: "equip/<キー>", icon?, name, desc, dmg, hz, cost?: { 素材: 個数 }, 性能 }`。
   新しい種類なら EQUIP_KINDS (名前と、与ダメージの数字の色 `pop`)・SLOTS (機体アートの座標・`areas` = 装備モーダルの受け口)・ui/panel.js の PANEL_TABS にも足す
2. `js/svg/equip.js`: `defSVG("equip/<キー>", vb, (args) => …)`。原点 = スロットの取り付け点。`args.anim` で DOM 用の動き、`args.off` などでキャンバス用のコマ
3. `js/render/art.js`: `EQUIP_ART.<キー> = { frames: [...svgBake], draw(slot, S, now) }` (機体に付くもの) か `drawWorld(now)` (ボットのように飛ぶもの)
4. 装備の効果 (game/ に新しいファイル)。`loop.js` から呼ぶ。check.js の「7. 重さ」の計測にも足す
5. 手に入れ方: `cost` を書けば右パネルのタブで制作できる (`craftItem`)。付け替えは装備モーダル (ui/equip-modal.js) と武器のタブがそのまま扱う
6. 空きのスロットは `state.equip[slot] = ""` (キーを消さない。消すとセーブの読み込みで既定の装備が戻る)

### UI アイコンを足す
`js/svg/ui.js` に `defSVG("ui/<キー>", [0,0,24,24], …)`、使う側は `uiIcon("キー")`。

## 重さのきまり

- 毎フレームの処理 (update / draw / 毎フレーム呼ばれる関数) の中で、**配列やオブジェクトを新しく作らない** (使い回す。例: blocks.js の planetGlows)
- DOM の書き換えは `setText` / `setWidth` / `setHTML` (同じ値なら何もしない) を通す。毎フレーム `innerHTML` を組み直さない。組み直しはフラグ (panelDirty など) が立ったときだけ
- HUD の数字の更新は 0.2秒ごと (loop.js の hudT)。開発者表示は 0.25秒ごと
- 画面外は描かない (見えるセルの範囲だけループ)。画面のセルが `DETAIL_MAX_CELLS` を超えたら縮小画像で1回で描く
- 大きな前計算 (テクスチャ・焼いた SVG) は「初めて使うとき」に作る。全部を起動時に作らない
- 一度に大量に出るもの (与ダメージの数字など) は、型付き配列のリングに書くだけにする (出すのは O(1)・上限を超えたら古いものを上書き)。文字は焼いた画像を drawImage し、毎フレーム fillText しない (お手本: render/dmg-pop.js)
- 開発者表示 (F3 / 設定 / `?dev`) の目安 (PC): **update < 2ms ・ draw < 8ms ・ ブロック < 4,000 ・ 焼いた画像の合計 < 64MB**
- check.js の予算 (BUDGET) を超えたら、まず作りを見直す。予算を上げるのはユーザーに相談してから

## セーブ

- `bish-save` (状態, `SAVE_VERSION`) と `bish-planet-v<PLANET_VER>` (壊したセルのビットマップ)
- state に項目を足すときは `defaultState()` に既定値を足すだけでよい (読み込みは型が合うものだけ採る)
- 形を壊す変更は `SAVE_VERSION` を上げる (開発中は古いセーブを捨てて新しく始める)

## UI のきまり

- 説明文は書かない・数字は1つに絞る (ユーザーの方針: 「胡散臭い説明や、細かすぎる UI は不要」)。名前と、いちばん大事な数字だけ
- 同じものを同じ画面に何度も描かない (例: 装備は機体の上か予備のどちらか一方にだけ出す)
- 付け替えなどの操作は、ドラッグ & ドロップを基本に、タップでもできるようにする (pointer イベントで、マウス・指・ペン共通)
- 開いている間ゲームを止める画面 (設定・装備モーダル) は `isPaused()` (game/loop.js) に足す

## 変えないこと (決めたこと)

- ドリルは近接装備。だから機体はワールドの大きさで描く (引きすぎたときだけ最小の大きさを保つ: draw.js の SHIP_MIN_ZOOM)
- 慣性なしの移動・スペースで ×10 の高速移動は前作から引き継ぐ
- 惑星は同心円の地層ではなく、6つの地方がぐるりと並ぶ形
