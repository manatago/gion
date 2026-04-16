import opentype, { type Path } from 'opentype.js'
import { mulberry32 } from '../random'

export interface SpikifyOptions {
  /** 棘の高さ(パス単位、0なら無効) */
  height: number
  /** 棘1組あたりのパス長(小さいほど密) */
  spacing: number
  /** 高さのばらつき (0 = 均等, 1 = 完全ランダム) */
  variation: number
  seed: number
}

interface Pt {
  x: number
  y: number
}

function flatten(path: Path): Pt[][] {
  const contours: Pt[][] = []
  let current: Pt[] = []
  let lastX = 0
  let lastY = 0
  const SAMPLES = 20

  for (const cmd of path.commands) {
    switch (cmd.type) {
      case 'M':
        if (current.length) contours.push(current)
        current = [{ x: cmd.x, y: cmd.y }]
        lastX = cmd.x
        lastY = cmd.y
        break
      case 'L':
        current.push({ x: cmd.x, y: cmd.y })
        lastX = cmd.x
        lastY = cmd.y
        break
      case 'Q': {
        for (let i = 1; i <= SAMPLES; i++) {
          const t = i / SAMPLES
          const u = 1 - t
          const x = u * u * lastX + 2 * u * t * cmd.x1 + t * t * cmd.x
          const y = u * u * lastY + 2 * u * t * cmd.y1 + t * t * cmd.y
          current.push({ x, y })
        }
        lastX = cmd.x
        lastY = cmd.y
        break
      }
      case 'C': {
        for (let i = 1; i <= SAMPLES; i++) {
          const t = i / SAMPLES
          const u = 1 - t
          const x =
            u * u * u * lastX +
            3 * u * u * t * cmd.x1 +
            3 * u * t * t * cmd.x2 +
            t * t * t * cmd.x
          const y =
            u * u * u * lastY +
            3 * u * u * t * cmd.y1 +
            3 * u * t * t * cmd.y2 +
            t * t * t * cmd.y
          current.push({ x, y })
        }
        lastX = cmd.x
        lastY = cmd.y
        break
      }
      case 'Z':
        if (current.length) contours.push(current)
        current = []
        break
    }
  }
  if (current.length) contours.push(current)
  return contours
}

function signedArea(pts: Pt[]): number {
  let A = 0
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % n]!
    A += a.x * b.y - b.x * a.y
  }
  return A / 2
}

interface Sampled {
  p: Pt
  /** 単位接線 */
  t: Pt
}

function sampleAt(pts: Pt[], cumLens: number[], totalLen: number, s: number): Sampled {
  let ss = s % totalLen
  if (ss < 0) ss += totalLen
  // binary search for segment
  let lo = 0
  let hi = cumLens.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (cumLens[mid]! <= ss) lo = mid
    else hi = mid
  }
  const i = lo
  const a = pts[i]!
  const b = pts[(i + 1) % pts.length]!
  const segLen = cumLens[i + 1]! - cumLens[i]!
  const f = segLen > 0 ? (ss - cumLens[i]!) / segLen : 0
  const p = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy) || 1
  return { p, t: { x: dx / d, y: dy / d } }
}

export function spikify(path: Path, opts: SpikifyOptions): Path {
  if (opts.height <= 0) return path
  const rand = mulberry32((opts.seed ^ 0x12345) >>> 0)
  const contours = flatten(path)
  const out = new opentype.Path()

  for (const pts of contours) {
    if (pts.length < 3) continue

    const cumLens: number[] = [0]
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!
      const b = pts[(i + 1) % pts.length]!
      cumLens.push(cumLens[i]! + Math.hypot(b.x - a.x, b.y - a.y))
    }
    const totalLen = cumLens[cumLens.length - 1]!
    if (totalLen <= 0) continue

    // Canvas座標(y-down)で signed area > 0 は視覚的にCCW。
    // TTFの外輪郭はCWで area < 0。外向きは CW 輪郭では tangent を +90° 回転した側。
    const area = signedArea(pts)
    const outwardSign = area < 0 ? 1 : -1

    const N = Math.max(4, Math.round(totalLen / opts.spacing))
    const step = totalLen / (2 * N)

    for (let i = 0; i < 2 * N; i++) {
      const s = i * step
      const sample = sampleAt(pts, cumLens, totalLen, s)
      if (i % 2 === 0) {
        // 基点(輪郭上)
        if (i === 0) out.commands.push({ type: 'M', x: sample.p.x, y: sample.p.y })
        else out.commands.push({ type: 'L', x: sample.p.x, y: sample.p.y })
      } else {
        // 棘(外向き)
        const h = opts.height * (1 - opts.variation + opts.variation * rand())
        const nx = -sample.t.y * outwardSign
        const ny = sample.t.x * outwardSign
        out.commands.push({
          type: 'L',
          x: sample.p.x + nx * h,
          y: sample.p.y + ny * h,
        })
      }
    }
    out.commands.push({ type: 'Z' })
  }

  return out
}
