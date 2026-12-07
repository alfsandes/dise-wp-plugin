# 全員 AI で4人

## 始め方
1. ゲームの最初の画面で「ローカル対戦」を押す（画面のクリックはここだけ）。
2. `driver.js` の中身をページで実行し、`'driver ok'` を確かめる。続けて `sessionStorage.setItem('__drv', 中身)` で保存しておく。
3. すぐ `G.seats4()` を呼ぶ（4席とも人間・速度即時。ラウンド0のうちだけ効く）。

## 打ち方
- 席と打ち方: P1 = `roma-bold`（大胆）、P2 = `roma-careful`（慎重）、P3 = `roma-analyst`（分析）、P4 = `roma-adaptive`（適応）。人が型を指定したらそれに従う。
- サブエージェントを使えるなら、1席に1体ずつ、席を指定して並べて動かす。各エージェントは `await G.waitTurn(席)` で自分の番を待つ。あなた（進行役）は最後のターン終了の判断だけをする。
- サブエージェントを使えなければ、あなたが手番の来た席を順に打つ。席ごとに、その席のエージェントの「決め方の核」に従う。`STATE.currentPlayerIndex`（players の並び。P1=0）か `G.waitTurn` で手番の席を確かめる。
- 1手番は「`G.turn(席)` で読む → 回収・交換・タップ → 置く →（買う）→ `G.endTurn(席)`」。返り値の `error` と `prompts` を毎回見る。

## 終わり方
- `G.endTurn` か `G.roundPass` が `FINAL` を返したら、それが最後のターン終了。`G.endTurn(席, true)`（または `G.roundPass(席, true)`）で通し、`await G.finish()` で終局の画面を閉じる。
- 手番が開いたまま止まった席があれば、その席で `G.endTurn(席)` を呼ぶ（`turnEndWarning` が出たら `G.confirm(true, true)`）。
- 結果は `G.endInfo()` と `G.vp()` で読む。

## 目安
- 1試合 25〜45分ほど。ページを読み込み直したら `(0, eval)(sessionStorage.getItem('__drv'))` で `G` を戻す。
