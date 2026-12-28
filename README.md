# pc-e200-emu

**PC-G850の同等機PC-E200** のエミュレータ (ブラウザ / Cloudflare Pages の静的サイト)。
PC-G850 用のプログラム (BASIC・機械語) が動くことを目標にしています。

## モード
- **BASIC (ROM不要・標準)**: BASIC インタプリタを JavaScript で実装 (`web/js/basic/`)。LCD は 24桁x6行 (144x48)。
  関数電卓としても使え、`PRINT` なしの式評価 (`ANS`)、`2nd`/`hyp` キーパネル、`M+`/`RM`、`nPr`/`nCr`/`n!` に対応。
  **進数変換**: 電卓キーの「進数」キーで DEC → HEX → OCT → QUA(4進) → BIN を切り替え。DEC 以外では数字キーが自動で `&H`/`&O`/`&Q`/`&B` のリテラルになり
  (HEX では A〜F キーが現れる。その進数で使えない数字キーは薄く表示)、計算結果もその進数で表示されます。変換は、進数を切り替えて `ANS` を押すだけ。
  プログラム用に `HEX$` / `OCT$` / `QUA$` / `BIN$` と `VAL("&H…")` も使えます (整数のみ。負数は `-` 付き)。
  PRINT / INPUT / FOR-NEXT / GOSUB / IF-THEN-ELSE / ON..GOTO / DATA-READ / DIM / 文字列関数 / 三角関数 (DEGREE/RADIAN/GRAD) /
  PRINT USING / PSET・LINE・CIRCLE・GPRINT / BEEP / WAIT / PAUSE / ON ERROR GOTO など。
  画面から直接入力 (直接モード、LIST、NEW、RUN、CONT) も、テキスト欄からの読み込みもできます。
- **機械語 Z80 (ROM不要)**: `.hex` / `.bin` を読み込んで直接実行 (実機の `MON` → `G100` 相当)。64KB を全て RAM とし、LCD (SED1560)、
  キーマトリクス、ポート 0x18 の音声出力 (ブザー / L・R) を再現。**SAME GAME、シューティング、Reversi、花札850、Rogue (いずれも PC-G850 用) が動作確認済み**
  プログラム本体はリポジトリに同梱していません (各自で用意して読み込みます)。
- **ROMエミュレーション (実験)**: Z80 + 周辺の実装 (`web/js/z80.js`, `machine.js`)。ROM は同梱せず、利用者が読み込む必要があります。

## 画面レイアウト
上部バーの「レイアウト」で切り替えます (選択はブラウザに保存)。どれも縦スクロールはありません。

### 実機 (既定)
PC-E200 の本体を写真をもとに再現した画面です。ウィンドウに合わせて拡大縮小し、縦長の画面では 90° 回転して表示します。
- `SHIFT` / `2nd F` は押すと次のキー1回に効きます。`SHIFT`+`N` でプログラムをファイルへ保存、`SHIFT`+`M` で読み込み。
- `TEXT` または上部の「コード」でプログラム編集欄 (機械語モードでは読み込み欄) を開き、`BASIC` で閉じます。
- 実機に無い `hyp`・進数切り替え・A〜F キーは「拡張キー」で表示します。
- BASIC モードで未実装のキー: `カナ` `CONST` `INS` `DEL` `F↔E` `STAT` `→rθ` `→xy` `P↔NP`。`∛` は値の後に押すと `^(1/3)` になります。
- 機械語・ROM モードでは `Exp` キーを G850 の `=` キーとして扱います。

### タブ (スマホ向け)
スマホのブラウザでは縦スクロールなしの専用レイアウトになります (横向き: 左右2分割 / 縦向き: 上に実機・下にキーボード)。
- 左: タブ **実機** (LCD) / **コード** (BASICプログラム・機械語読み込み) / **電卓** (LCD + 関数電卓キー)
- 右: キーボードタブ **機能** (RUN・LISTなどの命令キー / 実機の機能キー) / **通常** (英字・記号) / **数字** / **ゲーム** (十字キー + SPACE・ENTER・Z・X)
- 「レイアウト」の タブ(自動) は画面の向きに追従し、タブ(縦) / タブ(横) は固定します。
- コードタブで「RUN」を押すと自動で実機タブに切り替わります。

## テスト
```
npm test                          # 下記すべて (ZEXDOC は tests/fixtures/zexdoc.com があるときのみ、約2分)
node tests/basic.test.mjs         # BASIC インタプリタ / 関数電卓
node tests/machine.test.mjs       # ROMモードの配線テスト(合成ROM)
node tests/iocs.test.mjs          # システムコールのエミュレーション
node tests/minesweeper.test.mjs <minesweeper.bas>   # マインスイーパー(.bas) の動作 (ファイルを指定。無ければスキップ)
```

## デプロイ
`npm run deploy` (wrangler pages deploy web)

## 互換性について
BASIC は実機ファームの再現ではなく、言語仕様に基づく実装です。未検証の挙動 (FOR の初回判定、RND の仕様、
数値表示の細部、エラー番号など) は `SPEC.md` の一覧を参照してください。

## ZEXDOC
`tests/fixtures/zexdoc.com` (CP/M の Z80 命令テスト、GPL) はリポジトリに含めていません。実行するには各自で配置してください。無い場合はスキップされます。
