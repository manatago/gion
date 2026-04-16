# Technology Stack

## Architecture

Electronベースのデスクトップアプリ。レンダラープロセス側に Vite + React(SPA) を載せ、メインプロセスは Electron のシェルとファイルI/O(PNG保存、同梱フォント読み込み等)を担当する。配布は想定せず、ローカル開発環境で `npm run` 系コマンドから起動する。

擬音生成は以下の2層でモデル化する:

1. **ジオメトリ層**: フォントファイルをパースしてグリフをSVGパス化し、パラメータに基づいて頂点・セグメントを変形する(形状崩し)
2. **描画層**: 変形後のパスを Canvas に描画し、透過PNGとしてエクスポートする

質感系の後処理(ざらつき、かすれ等)はPhase 2で追加し、描画層の後段に差し込む。

## Core Technologies

- **Language**: TypeScript (strict)
- **Framework**: React 19 系 + Vite
- **Runtime**: Electron (macOS優先、Windows後追い) / Node.js 20+
- **Package manager**: npm (一般的な選択、特別な理由がない限り変更しない)

## Key Libraries

- **opentype.js**: フォント(.otf/.ttf)のパース、グリフ→SVGパス変換
- **paper.js** (または同等のベクター操作ライブラリ): パスのブーリアン演算、offset、頂点操作
- **Electron Forge** or **electron-vite**: Electron + Vite の統合(技術選定はセットアップ時に確定)

## Development Standards

### Type Safety

- TypeScript strict mode有効。`any` は使わない(外部ライブラリのラッパー境界のみ例外可、その場合は理由をコメント)。
- IPC境界(main/renderer間)は型定義を共有して使う。

### Code Quality

- ESLint + Prettier。設定はプロジェクト初期化時にテンプレートから導入。
- コメントは「なぜ」を書く時のみ。擬音崩しのアルゴリズムにはパラメータ意図を残す。

### Testing

- コアの純粋関数(パス変形ロジック)にはユニットテストを書く(Vitest想定)。
- UI自動テストは当面スコープ外。手動でプレビュー確認する運用。

## Development Environment

### Required Tools

- Node.js 20+
- macOS(優先開発環境)

### Common Commands

```bash
# Dev: npm run dev      (Electron + Vite renderer をホットリロード起動)
# Build: npm run build  (配布用ではないが、動作確認用パッケージ)
# Test: npm run test    (Vitest)
```
※具体的な起動スクリプトはセットアップフェーズで確定する。

## Key Technical Decisions

- **Electronを選んだ理由**: 配布を想定しないが、ローカルファイル(フォント、出力PNG)への自由なアクセスとリアルタイムGUIを両立したい。ブラウザだけだとフォント/ファイルI/Oの制約が面倒。
- **SVGパス操作を中核に置く理由**: 「形状を崩すこと」が最優先要件。ラスターベースの歪ませ処理では輪郭が粗くなるため、まずベクター層で崩してからラスター化する。
- **同梱フォントはSIL OFL等のフリーフォントに限定**: 源界明朝、しねきゃぷしょん、マキナス、ニクキュウ、源暎ラテミン を初期候補とする。ユーザー追加フォントの読み込み機能はPhase 2で検討。
- **MVPは文字の形状崩しのみ**: 吹き出し生成、質感(ざらつき等)の後処理、ユーザー追加フォント読み込みはすべてPhase 2に回し、MVPのスコープを広げすぎない。

---
_配布形態・CI・署名等は現時点でスコープ外。必要になった時点で steering に追記する。_
