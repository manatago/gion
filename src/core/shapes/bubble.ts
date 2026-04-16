import opentype, { type Path } from 'opentype.js'
import { mulberry32 } from '../random'

export type BubbleType =
  | 'none'
  | 'round'
  | 'oval-wobble'
  | 'cloud'
  | 'spiky'
  | 'jagged'
  | 'flash'
  | 'polygon'

export interface BubbleParams {
  type: BubbleType
  /** 文字bboxを基準とした倍率(1 = フィット、1未満でハミ出し) */
  scale: number
  /** 文字bbox周囲の固定余白(px) */
  padding: number
  /** 山谷の数。polygonでは辺の数(4〜10) */
  lobes: number
  /** 山谷の高さ / 棘の長さ(px) */
  amplitude: number
  /** ランダムぶれの強度 0-1 */
  irregularity: number
  /** 二重線 */
  doubleLine: boolean
  /** 二重線の間隔(px) */
  doubleLineGap: number
  seed: number
}

export interface BubbleBBox {
  x1: number
  y1: number
  x2: number
  y2: number
}

interface Pt {
  x: number
  y: number
}

export const defaultBubbleParams: BubbleParams = {
  type: 'none',
  scale: 1.1,
  padding: 30,
  lobes: 10,
  amplitude: 20,
  irregularity: 0.3,
  doubleLine: false,
  doubleLineGap: 10,
  seed: 1,
}

/**
 * 文字bboxを囲む吹き出しパスを返す。(doubleLine=trueなら2本)
 */
export function generateBubble(bbox: BubbleBBox, params: BubbleParams): Path[] {
  if (params.type === 'none') return []
  const result: Path[] = []
  result.push(generateOne(bbox, params, 0))
  if (params.doubleLine) {
    result.push(generateOne(bbox, params, params.doubleLineGap))
  }
  return result
}

function generateOne(bbox: BubbleBBox, params: BubbleParams, inset: number): Path {
  const cx = (bbox.x1 + bbox.x2) / 2
  const cy = (bbox.y1 + bbox.y2) / 2
  const rx0 = (bbox.x2 - bbox.x1) / 2 + params.padding
  const ry0 = (bbox.y2 - bbox.y1) / 2 + params.padding
  const rx = Math.max(1, rx0 * params.scale - inset)
  const ry = Math.max(1, ry0 * params.scale - inset)

  if (params.type === 'polygon') {
    return buildPolygon(cx, cy, rx, ry, params)
  }

  // 極座標ベースの生成
  const pts = samplePolarPoints(cx, cy, rx, ry, params)
  const shape = params.type
  const smooth = shape === 'round' || shape === 'oval-wobble' || shape === 'cloud'
  return smooth ? pathFromSmoothClosed(pts) : pathFromPolylineClosed(pts)
}

function samplePolarPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  params: BubbleParams,
): Pt[] {
  const rand = mulberry32((params.seed ^ 0x5eed) >>> 0)
  const { type, lobes, amplitude, irregularity } = params

  // 各typeでのサンプル数(滑らかな方は密に、棘系は lobes*2 等)
  let N: number
  switch (type) {
    case 'round':
      N = 64
      break
    case 'oval-wobble':
      N = 64
      break
    case 'cloud':
      N = lobes * 8
      break
    case 'spiky':
      N = lobes * 2
      break
    case 'jagged':
      N = lobes * 4
      break
    case 'flash':
      N = lobes * 2
      break
    default:
      N = 64
  }

  const pts: Pt[] = []
  for (let i = 0; i < N; i++) {
    const t = i / N
    const theta = t * Math.PI * 2
    let localR = 1

    switch (type) {
      case 'round':
        localR = 1
        break
      case 'oval-wobble':
        // 低周波の法線方向ゆらぎ
        localR = 1 + Math.sin(theta * 3) * 0.04
        break
      case 'cloud': {
        // lobes個のコサインロブ(山が外向き)
        const lobe = Math.cos(theta * lobes - Math.PI) * 0.5 + 0.5 // 0..1
        localR = 1 + lobe * (amplitude / Math.min(rx, ry))
        break
      }
      case 'spiky': {
        // 偶数番が基点、奇数番が外向き鋭棘
        if (i % 2 === 0) localR = 1
        else localR = 1 + amplitude / Math.min(rx, ry)
        break
      }
      case 'jagged': {
        // 細かい鋸歯(三角波)
        const x = t * lobes
        const fx = x - Math.floor(x)
        const tri = fx < 0.5 ? 4 * fx - 1 : 3 - 4 * fx // -1..1
        localR = 1 + tri * 0.5 * (amplitude / Math.min(rx, ry))
        break
      }
      case 'flash': {
        // 鋸歯だけどランダムに長短(閃光)
        if (i % 2 === 0) localR = 1
        else {
          const lenVar = 0.4 + rand() * 1.2 // 0.4..1.6倍
          localR = 1 + (amplitude * lenVar) / Math.min(rx, ry)
        }
        break
      }
    }

    // ランダム揺らぎ
    if (irregularity > 0 && type !== 'round') {
      const jitter = (rand() * 2 - 1) * irregularity * 0.15
      localR *= 1 + jitter
    }

    pts.push({
      x: cx + rx * localR * Math.cos(theta),
      y: cy + ry * localR * Math.sin(theta),
    })
  }
  return pts
}

function buildPolygon(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  params: BubbleParams,
): Path {
  const rand = mulberry32((params.seed ^ 0xb055) >>> 0)
  const n = Math.max(3, Math.round(params.lobes))

  // 頂点を n 個。irregularityで半径・角度に微ゆらぎ
  const pts: Pt[] = []
  for (let i = 0; i < n; i++) {
    const baseTheta = (i / n) * Math.PI * 2 - Math.PI / 2
    const thetaJit = (rand() * 2 - 1) * params.irregularity * 0.08
    const rJit = 1 + (rand() * 2 - 1) * params.irregularity * 0.12
    const theta = baseTheta + thetaJit
    pts.push({
      x: cx + rx * rJit * Math.cos(theta),
      y: cy + ry * rJit * Math.sin(theta),
    })
  }

  // 各辺を Q-ベジェで描画。
  // コントロール点を辺の中点から「中心方向」にオフセットすることで内向きに凹む。
  // 頂点は tangent が不連続になるので sharp corner のまま保たれる。
  const out = new opentype.Path()
  out.commands.push({ type: 'M', x: pts[0]!.x, y: pts[0]!.y })
  const baseBow = params.amplitude * 0.5 // amplitude をそのまま凹み深さとして使う
  for (let i = 0; i < n; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % n]!
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const towardCx = cx - mx
    const towardCy = cy - my
    const d = Math.hypot(towardCx, towardCy) || 1
    const nx = towardCx / d
    const ny = towardCy / d
    const bowJitter = (rand() * 2 - 1) * params.irregularity * baseBow * 0.6
    const bow = baseBow + bowJitter
    // 辺に沿った微オフセットも入れて非対称さを出す
    const edgeDx = b.x - a.x
    const edgeDy = b.y - a.y
    const edgeLen = Math.hypot(edgeDx, edgeDy) || 1
    const along = (rand() * 2 - 1) * params.irregularity * edgeLen * 0.1
    const ctrlX = mx + nx * bow + (edgeDx / edgeLen) * along
    const ctrlY = my + ny * bow + (edgeDy / edgeLen) * along
    out.commands.push({ type: 'Q', x1: ctrlX, y1: ctrlY, x: b.x, y: b.y })
  }
  out.commands.push({ type: 'Z' })
  return out
}

function pathFromPolylineClosed(pts: Pt[]): Path {
  const out = new opentype.Path()
  out.commands.push({ type: 'M', x: pts[0]!.x, y: pts[0]!.y })
  for (let i = 1; i < pts.length; i++) {
    out.commands.push({ type: 'L', x: pts[i]!.x, y: pts[i]!.y })
  }
  out.commands.push({ type: 'Z' })
  return out
}

/**
 * 各点の隣接中点を結ぶ二次ベジェで閉じたスムーズなパス。(Catmull-Rom簡易風)
 */
function pathFromSmoothClosed(pts: Pt[]): Path {
  const out = new opentype.Path()
  if (pts.length < 3) return pathFromPolylineClosed(pts)
  const n = pts.length
  const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const first = mid(pts[0]!, pts[1]!)
  out.commands.push({ type: 'M', x: first.x, y: first.y })
  for (let i = 1; i <= n; i++) {
    const ctrl = pts[i % n]!
    const next = mid(pts[i % n]!, pts[(i + 1) % n]!)
    out.commands.push({ type: 'Q', x1: ctrl.x, y1: ctrl.y, x: next.x, y: next.y })
  }
  out.commands.push({ type: 'Z' })
  return out
}
