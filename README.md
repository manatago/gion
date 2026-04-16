# gion

漫画用の擬音(オノマトペ)・吹き出し素材を、フォントベースで崩しながら作るデスクトップアプリ。

## 何ができるか

- **文字列入力**で擬音(横書き / 縦書き)を生成
- **同梱フォント23種**(Google Fonts の OFL ライセンス: Dela Gothic One、RocknRoll One、Train One、Hachi Maru Pop ほか) + 自前フォント読込
- **形状崩し**: 輪郭ジッター、爆発トゲ(spike)、太字 stroke、白抜き
- **長音記号(ー)**: 直線/波線/ジグザグ + 始点-終点テーパー、curve追従、縦書き対応
- **レイアウト**: 弓なり curve、扇形 fan-out、複数行
- **1文字ごとの個別指定**: サイズ・回転・X/Yオフセット
- **吹き出し**: round / oval-wobble / cloud / spiky / jagged / flash / polygon(手書き多角形)・二重線・透明度
- **アクセサリスタンプ**: ハート、潰れハート、汗、!、💢、キラキラ、音符、星 — マウスでドラッグ移動 / Shift+回転 / Option+拡大縮小
- **プリセット保存**: 状態をまるごと localStorage に名前付きで保存・読込
- **透過 PNG エクスポート**

## 技術スタック

- Electron (electron-vite) + React 19 + TypeScript
- opentype.js でフォントをパース → SVGパス操作
- Canvas API でレンダリング

## ディレクトリ構成

```
src/
├── main/         Electron メイン: ウィンドウ + savePng IPC
├── preload/      contextBridge で savePng API を公開
├── renderer/     React UI
│   ├── App.tsx          メインコンポーネント
│   ├── components/      Section, Slider, Row, PresetList, CharOverridesPanel
│   ├── utils/           color (hexToRgba), pathStyle (applyTextStyle)
│   ├── styles.ts        共通スタイル
│   ├── presets.ts       プリセット保存(localStorage)
│   ├── fonts.ts         フォントマニフェスト読込
│   └── public/fonts/    ダウンロード済み Google Fonts (gitignore)
├── core/         UIに依存しない純粋ロジック
│   ├── layout/layoutText.ts    1文字ずつ配置 + curve + fan
│   ├── distort/                jitterPath, spikify, transformPath
│   ├── shapes/                 longDash, bubble, stamps
│   └── random.ts               seeded PRNG
└── shared/types/ipc.ts         main/renderer 共有 IPC 型
```

## 開発

```bash
npm install
npm run fetch-fonts   # Google Fonts から OFL フォントを取得 (初回のみ)
npm run dev           # Electron 起動
```

## ビルド

```bash
npm run build
npm run typecheck
```

## ライセンス

このリポジトリのコードは MIT。同梱フォントは [SIL OFL 1.1](https://scripts.sil.org/OFL)。
