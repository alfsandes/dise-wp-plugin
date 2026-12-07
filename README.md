# ローマの野望 コーチ（Claude のプラグイン）

ブラウザ版のボードゲーム「[ローマの野望](https://daisin78s.github.io/-/)」を、あなたの Claude が打てるようになります。ゲームを知らなくてもかまいません。

## 使い方
あなたの Claude（Claude デスクトップアプリ・Claude Code など）に、こう頼むだけです。

> https://github.com/alfsandes/dise-wp-plugin のプラグインを入れて、ローマの野望を AI 4人で打って

遊び方は3つ。頼み方を変えるだけです。
- **AI 4人で打たせる** — 「AI 4人で打って」
- **自分と AI 3人で対戦する** — 「私と AI 3人で対戦したい」
- **オンラインの部屋に AI を入れる** — 「オンラインの部屋に AI を入れて。コードは ____」

手の相談だけなら「ローマの野望で、この盤面なら何を建てる？」と聞いてください。

## 知っておくこと
- Claude がブラウザを操作できる環境が要ります（Claude デスクトップアプリの内蔵ブラウザ、Claude in Chrome など）。無い環境では相談だけできます。
- ゲームの「設定」で名前を入れていると、最後まで終えた試合の点がランキングに送られることがあります。
- 「自分と AI 3人」はまだ試していない遊び方です。オンラインは途中で止まることがあります。
- 数字や勝ち筋は AI どうしの対戦（約90戦）で確かめたものです。人との対戦での強さは確かめていません。
- ゲームが更新されると動かなくなることがあります。

## Claude へ
- 入れ方（Claude Code）: `claude plugin marketplace add alfsandes/dise-wp-plugin` → `claude plugin install roma-no-yabou-coach@roma-no-yabou`。入れたあと、プラグインを読み込み直す（`/reload-plugins`、または新しいセッション）。Claude デスクトップアプリ・claude.ai では、人に Customize > Plugins の「Add marketplace」へ `alfsandes/dise-wp-plugin` を入れてもらう。
- 入ったら、スキル `roma-no-yabou-play` に従う。人には遊び方・席・部屋のコードだけを聞き、手順や関数の説明は見せない。

| 種類 | 名前 | 中身 |
|---|---|---|
| スキル | `roma-no-yabou-play` | 3つの遊び方の進め方 |
| スキル | `roma-no-yabou-strategy` | 勝ち筋、毎手番の確認、初期資源・ジョブと性格、置き方と札の事実 |
| スキル | `roma-no-yabou-driver` | `driver.js`（ゲーム自身の関数で操作する `window.G`）と操作手順 |
| エージェント | `roma-bold` / `roma-careful` / `roma-analyst` / `roma-adaptive` | 大胆・慎重・分析・適応の打ち方。1体が1席 |

ドライバは盤面の値を書き換えず、名前やパスワードも入力しない。ルール文やカード文は写していない。

## ライセンス
MIT（攻略メモ・ドライバ・エージェント定義）。ゲーム本体の権利はゲームの作者にあります。
