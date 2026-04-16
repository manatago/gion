import type { Font, Path } from 'opentype.js'
import { mulberry32 } from '../random'
import {
  mergePaths,
  multiply,
  rotate,
  scale,
  transformPath,
  translate,
} from '../distort/transformPath'
import { generateLongDash, type LongDashStyle } from '../shapes/longDash'

export type Direction = 'horizontal' | 'vertical'

/** 特定の1文字に対する強制指定。未指定のフィールドはランダム側を使う */
export interface CharOverride {
  sizeScale?: number
  rotationDeg?: number
  /** 最終配置後の canvas 空間での追加オフセット(px) */
  offsetX?: number
  offsetY?: number
}

export type FanPivot = 'lineStart' | 'lineEnd' | 'center'

export interface LayoutParams {
  direction: Direction
  fontSize: number
  sizeVariation: number
  rotationVariation: number
  longDashScale: number
  longDash: LongDashStyle
  tracking: number
  /** 行送り(fontSize倍率) */
  lineHeight: number
  /** 行全体を円弧上に湾曲させる角度(度)。正=上/右膨らみ、負=下/左膨らみ、0=直線 */
  curveAngle: number
  /** 扇形展開: 複数行を角度 ±fanAngle/2 で放射状に配置。0=並行 */
  fanAngle: number
  /** 扇の回転中心位置 */
  fanPivot: FanPivot
  /** pivot までの距離(fontSize倍率) */
  fanDistance: number
  seed: number
  /** 文字インデックス(改行除いた通し番号)→オーバーライド */
  overrides?: Record<number, CharOverride>
}

const LONG_DASH = 'ー'
const EPS = 0.001

interface CurveWarp {
  wx: number
  wy: number
  alpha: number
}

function computeCurveWarp(s: number, totalLen: number, C: number): CurveWarp {
  if (totalLen <= 0 || Math.abs(C) < EPS) {
    return { wx: s, wy: 0, alpha: 0 }
  }
  const magC = Math.abs(C)
  const sign = C >= 0 ? 1 : -1
  const R = totalLen / magC
  const t = s / totalLen
  const phi = -magC / 2 + t * magC
  const wx = totalLen / 2 + R * Math.sin(phi)
  const wy = sign * R * (Math.cos(magC / 2) - Math.cos(phi))
  const alpha = sign * phi
  return { wx, wy, alpha }
}

interface PrecomputedChar {
  ch: string
  idx: number
  charScale: number
  angle: number
  rawPath: Path
  advance: number
  isLongDash: boolean
  stretchX: number
  step: number
  cursor: number
  /** 長音記号のバー厚み(フォントのーのbbox高から取得) */
  longDashThickness: number
  offsetX: number
  offsetY: number
}

interface PrecomputedLine {
  items: PrecomputedChar[]
  totalLen: number
}

export function layoutText(font: Font, text: string, params: LayoutParams): Path {
  const rand = mulberry32((params.seed ^ 0xabcdef) >>> 0)
  const lines = text.split('\n')
  const { fontSize, tracking, direction, lineHeight } = params
  const lineStep = fontSize * lineHeight
  const curveRad = (params.curveAngle * Math.PI) / 180

  // 長音記号の厚み基準(フォント依存)を先に一度だけ取得
  const rawLD = font.getPath(LONG_DASH, 0, 0, fontSize)
  const ldBB = rawLD.getBoundingBox()
  const baseLongDashThickness = Math.max(2, ldBB.y2 - ldBB.y1)

  // --- Pass 1: 各文字のランダム値・step を計算し、行ごとの totalLen を出す
  const precomputed: PrecomputedLine[] = []
  let globalIdx = 0

  for (const line of lines) {
    const chars = Array.from(line)
    const items: PrecomputedChar[] = []
    let cursor = 0
    let lastEnd = 0

    for (const ch of chars) {
      const idx = globalIdx++
      const rSize = 1 + (rand() * 2 - 1) * params.sizeVariation
      const rAngle = ((rand() * 2 - 1) * params.rotationVariation * Math.PI) / 180
      const ov = params.overrides?.[idx]
      const charScale = ov?.sizeScale ?? rSize
      const angle = ov?.rotationDeg != null ? (ov.rotationDeg * Math.PI) / 180 : rAngle

      const rawPath = font.getPath(ch, 0, 0, fontSize)
      const advance = font.getAdvanceWidth(ch, fontSize)

      if (!rawPath.commands.length) {
        const skip = direction === 'horizontal' ? Math.max(advance, fontSize * 0.3) : fontSize
        const step = skip * charScale + fontSize * tracking
        cursor += step
        continue
      }

      const isLongDash = ch === LONG_DASH
      const stretchX = isLongDash ? params.longDashScale : 1
      const step =
        direction === 'horizontal'
          ? (isLongDash ? advance * stretchX : advance) * charScale + fontSize * tracking
          : (isLongDash ? advance * stretchX : fontSize) * charScale + fontSize * tracking

      items.push({
        ch,
        idx,
        charScale,
        angle,
        rawPath,
        advance,
        isLongDash,
        stretchX,
        step,
        cursor,
        longDashThickness: baseLongDashThickness * charScale,
        offsetX: ov?.offsetX ?? 0,
        offsetY: ov?.offsetY ?? 0,
      })
      cursor += step
      lastEnd = cursor - fontSize * tracking
    }
    precomputed.push({ items, totalLen: lastEnd })
  }

  // --- Fan-out 準備
  const nLines = precomputed.length
  const maxLen = Math.max(0, ...precomputed.map((p) => p.totalLen))
  const fanRad = (params.fanAngle * Math.PI) / 180
  const hasFan = Math.abs(fanRad) > EPS && nLines > 1

  const fanAngleFor = (lineNo: number): number => {
    if (!hasFan) return 0
    return -fanRad / 2 + (lineNo / (nLines - 1)) * fanRad
  }

  // pivot を canvas 空間で決める(horizontal: x/y, vertical: y/x)
  const computeFanPivot = (): { px: number; py: number } => {
    const d = params.fanDistance * fontSize
    if (direction === 'horizontal') {
      // 行は縦に積む: pivotY = 行束の中央
      const py = ((nLines - 1) * lineStep) / 2 + fontSize * 0.8
      let px: number
      switch (params.fanPivot) {
        case 'lineStart':
          px = -d
          break
        case 'lineEnd':
          px = maxLen + d
          break
        case 'center':
        default:
          px = maxLen / 2
          break
      }
      return { px, py }
    } else {
      // 縦書き: 行は横に積む(右→左、columnCenter = -lineNo * lineStep + fontSize/2)
      const px = (-(nLines - 1) * lineStep) / 2 + fontSize / 2
      let py: number
      switch (params.fanPivot) {
        case 'lineStart':
          py = -d
          break
        case 'lineEnd':
          py = maxLen + d
          break
        case 'center':
        default:
          py = maxLen / 2
          break
      }
      return { px, py }
    }
  }
  const pivot = hasFan ? computeFanPivot() : { px: 0, py: 0 }

  const applyFan = (m: { a: number; b: number; c: number; d: number; e: number; f: number }, lineNo: number) => {
    if (!hasFan) return m
    const ang = fanAngleFor(lineNo)
    // T(pivot) · R(ang) · T(-pivot) · m
    let r = translate(-pivot.px, -pivot.py)
    r = multiply(rotate(ang), r)
    r = multiply(translate(pivot.px, pivot.py), r)
    return multiply(r, m)
  }

  // --- Pass 2: 配置(curve対応)
  const allPieces: Path[] = []

  precomputed.forEach((ln, lineNo) => {
    const totalLen = ln.totalLen

    for (const it of ln.items) {
      const {
        charScale,
        angle,
        rawPath,
        advance,
        isLongDash,
        stretchX,
        cursor,
        longDashThickness,
        offsetX,
        offsetY,
      } = it
      const applyOffset = (m: ReturnType<typeof translate>) =>
        offsetX === 0 && offsetY === 0 ? m : multiply(translate(offsetX, offsetY), m)
      const pivotX = advance / 2
      const pivotY = -fontSize / 2

      if (isLongDash) {
        // 手続き型バーで置き換え
        const barLength = advance * stretchX * charScale
        // overall curveのうちこのバーが占める角度(sign保持)。
        // 縦書きは overall curve の bulge 方向と bar ローカル frame の方向が反対なので反転する。
        const arcLocalRaw = totalLen > 0 ? curveRad * (barLength / totalLen) : 0
        const arcLocal = direction === 'vertical' ? -arcLocalRaw : arcLocalRaw
        const barPath = generateLongDash(barLength, longDashThickness, params.longDash, arcLocal)

        const sCenter = cursor + barLength / 2
        const warp = computeCurveWarp(sCenter, totalLen, curveRad)

        if (direction === 'horizontal') {
          const baselineY = lineNo * lineStep + fontSize * 0.8
          // emCenter位置(canvas)= 直線時(sCenter, baselineY + pivotY) に接線回転を付与したもの
          const sinA = Math.sin(warp.alpha)
          const cosA = Math.cos(warp.alpha)
          const tx = warp.wx + (fontSize / 2) * sinA
          const ty = baselineY + warp.wy - (fontSize / 2) * cosA
          // 文字揺らぎ回転 angle を中央基準で追加適用(charScaleはgenerateLongDashにbarLength経由で反映済み)
          let m = rotate(warp.alpha)
          if (angle !== 0) m = multiply(rotate(angle), m)
          m = multiply(translate(tx, ty), m)
          allPieces.push(transformPath(barPath, applyOffset(applyFan(m, lineNo))))
        } else {
          // 縦書き: writing direction=y。バーを x軸 → y軸 に +π/2 回転。
          // α は x軸基準なので、y軸沿いの回転では符号反転して -α を使う。
          const columnCenter = -lineNo * lineStep + fontSize / 2
          const tx = columnCenter + warp.wy
          const ty = warp.wx
          let m = rotate(-warp.alpha + Math.PI / 2)
          if (angle !== 0) m = multiply(rotate(angle), m)
          m = multiply(translate(tx, ty), m)
          allPieces.push(transformPath(barPath, applyOffset(applyFan(m, lineNo))))
        }
        continue
      }

      // 非ー: 既存ロジック
      // ローカル変換: 中心へ → 揺らぎ回転 → サイズ倍率 → 中心戻す
      let m = translate(-pivotX, -pivotY)
      if (angle !== 0) m = multiply(rotate(angle), m)
      m = multiply(scale(charScale, charScale), m)
      m = multiply(translate(pivotX, pivotY), m)

      if (direction === 'horizontal') {
        const baselineY = lineNo * lineStep + fontSize * 0.8
        const warp = computeCurveWarp(cursor, totalLen, curveRad)
        m = multiply(rotate(warp.alpha), m)
        m = multiply(translate(warp.wx, baselineY + warp.wy), m)
      } else {
        // 縦書き: α は x軸基準なので、y軸沿いの傾きとしては符号反転
        const columnCenter = -lineNo * lineStep + fontSize / 2
        const warp = computeCurveWarp(cursor + fontSize * 0.8, totalLen, curveRad)
        m = multiply(translate(-pivotX, 0), m)
        m = multiply(rotate(-warp.alpha), m)
        m = multiply(translate(columnCenter + warp.wy, warp.wx), m)
      }

      allPieces.push(transformPath(rawPath, applyOffset(applyFan(m, lineNo))))
    }
  })

  return mergePaths(allPieces)
}

export const defaultLayoutParams: LayoutParams = {
  direction: 'horizontal',
  fontSize: 240,
  sizeVariation: 0,
  rotationVariation: 0,
  longDashScale: 1,
  longDash: {
    shape: 'straight',
    amplitude: 0,
    frequency: 3,
    taperStart: 1,
    taperEnd: 1,
  },
  tracking: 0.02,
  lineHeight: 1.1,
  curveAngle: 0,
  fanAngle: 0,
  fanPivot: 'lineStart',
  fanDistance: 3,
  seed: 1,
}
