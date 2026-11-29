# art — PixelLab（AI）で作った絵と仕上げスクリプト

試行錯誤の過程も動画の素材にするため、AIの生出力（`*_raw.png`）も残しています。

## 1回目の試作
- `hinokoro_front_raw.png` / `hinokoro_back_raw.png` … ヒノコロ初版（正面・背中）
- `hero_south_raw.png` … 主人公 案1（標準モード）
- `hero3_south_raw.png` … 主人公 案2（高品質モード・32px、町には大きすぎた）
- `battle_mock.png` … 初版のバトル画面見本
- `hero_compare.png` / `hero_scale_check.png` … 主人公の比較と、町に置いたときの大きさ確認

## GBA第3世代の描き方に寄せた版
- `hinokoro2_raw.png` → `hinokoro2_front.png` … 斜め向き・3段階の塗りで描き直し、仕上げ処理をかけたもの
- `hinokoro2_back_raw.png` → `hinokoro2_back.png` … その背中
- `gen3_finish.py` … 仕上げ処理（外側の輪郭を色付きに、浮いたドットを除去、色数を16色にまとめる）
- `battle_mock2.py` / `battle_mock2.png` … 第3世代の画面の作法で組んだバトル画面見本
- `hero24_rot.png` / `hero24_walk_raw.png` … 主人公 24px版の向き画像と歩き4コマ（AIの出力）
- `build_walker.py` → `hero_sheet.png` … 歩き4コマからゲーム用のスプライトシートを作るスクリプトと、その結果

`fire_palette.b64` は、ヒノコロ生成時にPixelLabへ渡した色見本（16色）です。
