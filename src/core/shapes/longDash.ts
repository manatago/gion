import opentype, { type Path } from 'opentype.js'

export type LongDashShape = 'straight' | 'wave' | 'zigzag'

export interface LongDashStyle {
  shape: LongDashShape
  /** 波/ギザギザの振幅(パス単位) */
  amplitude: number
  /** バー全長内の波数(1=1周期、3=3周期) */
  frequency: number
  /** 始点側の太さ/振幅倍率 */
  taperStart: number
  /** 終点側の太さ/振幅倍率 */
  taperEnd: number
}

export const defaultLongDashStyle: LongDashStyle = {
  shape: 'straight',
  amplitude: 0,
  frequency: 3,
  taperStart: 1,
  taperEnd: 1,
}

interface Pt {
  x: number
  y: number
}

/**
 * ローカル座標系で「中心(0,0)」から伸びる ー を生成する。
 * - 直線時(arcAngle=0): x 軸に沿って [-barLength/2, +barLength/2]
 * - 曲線時: 半径 barLength/|arcAngle| の円弧。arcAngle>0 で local -y 側に膨らむ
 * shape/amplitude/frequency/taper は中心線の垂直方向オフセット + 厚み変調に使う。
 */
export function generateLongDash(
  barLength: number,
  baseThickness: number,
  style: LongDashStyle,
  arcAngle: number,
): Path {
  if (barLength <= 0 || baseThickness <= 0) return new opentype.Path()

  const N = Math.max(60, Math.round(barLength / 3))
  const out = new opentype.Path()

  const rawShape = (u: number): number => {
    if (style.shape === 'straight' || style.amplitude === 0) return 0
    if (style.shape === 'wave') {
      return Math.sin(2 * Math.PI * u * style.frequency)
    }
    // zigzag(三角波)
    const x = u * style.frequency
    const fx = x - Math.floor(x)
    return fx < 0.5 ? 4 * fx - 1 : 3 - 4 * fx
  }

  const taperAt = (u: number): number =>
    style.taperStart * (1 - u) + style.taperEnd * u

  const isArc = Math.abs(arcAngle) > 0.001
  const magA = Math.abs(arcAngle)
  const sign = arcAngle >= 0 ? 1 : -1
  const R = isArc ? barLength / magA : 0

  const curvePoint = (u: number): { p: Pt; tangent: Pt } => {
    if (!isArc) {
      const x = -barLength / 2 + u * barLength
      return { p: { x, y: 0 }, tangent: { x: 1, y: 0 } }
    }
    const phi = -magA / 2 + u * magA
    const x = R * Math.sin(phi)
    const y = sign * R * (1 - Math.cos(phi)) // 中心(u=0.5, phi=0)で0、端で±
    // 中心で0、端で sign*R*(1-cos(magA/2))
    // この定義だとendが±yにずれるが、overall curveと整合させるためにここでは「中心基準」ではなく端を原点ぞろえにする
    // → overall curve matchingのため、中心基準から「中心を原点」に平行移動し直す
    const yCenter = sign * R * (1 - Math.cos(0)) // = 0
    void yCenter
    const tangent = { x: Math.cos(phi), y: sign * Math.sin(phi) }
    return { p: { x, y }, tangent }
  }

  const topPts: Pt[] = []
  const botPts: Pt[] = []

  for (let i = 0; i <= N; i++) {
    const u = i / N
    const { p, tangent } = curvePoint(u)
    // 法線(local "up" = canvas -y 側を指す): (ty, -tx)
    const nx = tangent.y
    const ny = -tangent.x
    const taper = taperAt(u)
    const disp = rawShape(u) * style.amplitude * taper
    const h = (baseThickness * taper) / 2
    const cx = p.x + nx * disp
    const cy = p.y + ny * disp
    topPts.push({ x: cx + nx * h, y: cy + ny * h })
    botPts.push({ x: cx - nx * h, y: cy - ny * h })
  }

  // 端が厚さ0(taper=0)でも、閉じたパスとして成立させる
  out.commands.push({ type: 'M', x: topPts[0]!.x, y: topPts[0]!.y })
  for (let i = 1; i < topPts.length; i++) {
    out.commands.push({ type: 'L', x: topPts[i]!.x, y: topPts[i]!.y })
  }
  for (let i = botPts.length - 1; i >= 0; i--) {
    out.commands.push({ type: 'L', x: botPts[i]!.x, y: botPts[i]!.y })
  }
  out.commands.push({ type: 'Z' })

  return out
}
