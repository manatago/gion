# Project Structure

## Organization Philosophy

**レイヤ + 機能分離型**。Electronの main/renderer の境界を明確に分け、renderer 側はドメイン(擬音生成の中核ロジック)と UI を分離する。擬音崩しのコアは **副作用を持たない純粋関数群** として切り出し、UI から独立してテスト・再利用可能にする。

## Directory Patterns

### Electron メインプロセス
**Location**: `/src/main/`
**Purpose**: Electron ライフサイクル、ウィンドウ管理、ファイルI/O(PNG保存、フォント読み込み)、IPC ハンドラ
**Example**: `src/main/index.ts`, `src/main/ipc/savePng.ts`

### レンダラー UI
**Location**: `/src/renderer/`
**Purpose**: React コンポーネント、パラメータパネル、プレビュー領域。ビジネスロジックは持たず `core/` に委譲
**Example**: `src/renderer/App.tsx`, `src/renderer/components/ParamPanel.tsx`

### 擬音生成コア(ドメイン層)
**Location**: `/src/core/`
**Purpose**: フォントパース、SVGパス変形等の擬音生成ロジック。純粋関数で構成、UIやElectronに依存しない。Phase 2で吹き出し生成モジュールもここに追加予定
**Example**: `src/core/distort/jitterVertices.ts`

### 型定義
**Location**: `/src/shared/types/`
**Purpose**: main/renderer 両方から参照される型(パラメータのスキーマ、IPCメッセージ型)
**Example**: `src/shared/types/DistortParams.ts`

### 同梱フォント
**Location**: `/resources/fonts/`
**Purpose**: SIL OFL 等ライセンス的に同梱可能なフォントを配置。ビルド時にアプリにバンドル
**Example**: `resources/fonts/GenkaiMincho/GenkaiMincho.ttf`

## Naming Conventions

- **ファイル(コンポーネント)**: PascalCase (`ParamPanel.tsx`)
- **ファイル(ロジック・関数モジュール)**: camelCase (`jitterVertices.ts`)
- **型定義ファイル**: PascalCase (`DistortParams.ts`)
- **関数**: camelCase、動詞始まり (`distortPath`, `generateBubble`)
- **型/インターフェース**: PascalCase (`DistortParams`, `BubbleShape`)

## Import Organization

```typescript
// 1. Node/標準
import { readFile } from 'node:fs/promises'
// 2. 外部パッケージ
import opentype from 'opentype.js'
// 3. エイリアス(プロジェクト内)
import type { DistortParams } from '@shared/types/DistortParams'
import { jitterVertices } from '@core/distort/jitterVertices'
// 4. 相対(同一機能内のみ)
import { localHelper } from './helper'
```

**Path Aliases**:
- `@main/` → `src/main/`
- `@renderer/` → `src/renderer/`
- `@core/` → `src/core/`
- `@shared/` → `src/shared/`

## Code Organization Principles

- **依存方向**: `renderer` → `core` / `shared`、`main` → `shared`。`core` は他から独立(UI/Electronに依存しない)。
- **core は純粋に保つ**: ファイルI/Oや DOM アクセスを core に持ち込まない。必要な入力(フォントバイナリ、パラメータ)は引数で受け取る。
- **IPC は `shared/types` で型共有**: main/renderer 間のメッセージは必ず型定義を経由する。
- **パラメータはスキーマで一元管理**: 崩しパラメータの定義(範囲、デフォルト値)は `shared/types` に集約し、UI とロジック両方がそれを参照する。

---
_新規ファイルは上記パターンに従えばsteering更新不要。パターン自体が変わった時のみ更新する。_
