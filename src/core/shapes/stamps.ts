import opentype, { type Path, type PathCommand } from 'opentype.js'

export interface StampAsset {
  id: string
  label: string
  commands: PathCommand[]
}

function M(x: number, y: number): PathCommand {
  return { type: 'M', x, y }
}
function L(x: number, y: number): PathCommand {
  return { type: 'L', x, y }
}
function C(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
  y: number,
): PathCommand {
  return { type: 'C', x1, y1, x2, y2, x, y }
}
function Z(): PathCommand {
  return { type: 'Z' }
}

// 全て原点中心、-50〜+50 程度の座標で定義(scale=1 で 100px 相当)

const heart: StampAsset = {
  id: 'heart',
  label: 'ハート',
  commands: [
    M(0, 15),
    C(-5, 5, -25, -5, -25, -18),
    C(-25, -35, -10, -45, 0, -30),
    C(10, -45, 25, -35, 25, -18),
    C(25, -5, 5, 5, 0, 15),
    Z(),
  ],
}

const heartSquished: StampAsset = {
  id: 'heart-squished',
  label: '潰れハート',
  commands: [
    M(0, 8),
    C(-8, 2, -35, -2, -30, -14),
    C(-26, -28, -10, -32, 0, -20),
    C(10, -32, 26, -28, 30, -14),
    C(35, -2, 8, 2, 0, 8),
    Z(),
  ],
}

const sweat: StampAsset = {
  id: 'sweat',
  label: '汗',
  commands: [
    // 膨らんで閉じかける汗マーク。「し」よりもU字に近く、下で左に巻いて先端が上に戻る。
    // 外側エッジ(右→下→左→上方向へフック)
    M(4, -28),
    C(5, -16, 8, -2, 9, 10),
    C(10, 20, 6, 30, 0, 34),
    C(-6, 38, -14, 34, -16, 26),
    C(-18, 18, -16, 8, -12, -2),
    // フック先端(上に戻ってきた位置、開始点に近い)
    L(-11, -6),
    // 内側エッジ(先端から下→右→上へ戻る)
    C(-10, 4, -12, 14, -10, 22),
    C(-8, 30, -2, 32, 2, 28),
    C(4, 24, 4, 16, 3, 6),
    C(2, -4, 0, -14, -2, -28),
    Z(),
  ],
}

const exclamation: StampAsset = {
  id: 'exclamation',
  label: '!',
  commands: [
    // bar
    M(-6, -45),
    L(6, -45),
    L(4, 10),
    L(-4, 10),
    Z(),
    // dot
    M(-6, 22),
    L(6, 22),
    L(6, 35),
    L(-6, 35),
    Z(),
  ],
}

const anger: StampAsset = {
  id: 'anger',
  label: '怒りマーク',
  commands: (() => {
    // 💢 反比例グラフ(y=k/x)型の曲線4本。
    // 各腕は原点に向かって凹む(内側に凸)太い帯。
    // 1つめは第1象限、90°ずつ回転して4本配置。
    const kOuter = 350
    const kInner = 160
    const xMin = 10
    const xMax = 35
    const N = 16
    const cmds: PathCommand[] = []
    for (let rot = 0; rot < 4; rot++) {
      const angle = (rot * Math.PI) / 2
      const cosA = Math.cos(angle)
      const sinA = Math.sin(angle)
      const pts: Array<{ x: number; y: number }> = []
      // 外側エッジ(原点から遠い): forward
      for (let i = 0; i <= N; i++) {
        const x = xMin + ((xMax - xMin) * i) / N
        const y = kOuter / x
        pts.push({ x: x * cosA - y * sinA, y: x * sinA + y * cosA })
      }
      // 内側エッジ(原点に近い): backward
      for (let i = N; i >= 0; i--) {
        const x = xMin + ((xMax - xMin) * i) / N
        const y = kInner / x
        pts.push({ x: x * cosA - y * sinA, y: x * sinA + y * cosA })
      }
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]!
        cmds.push(i === 0 ? M(p.x, p.y) : L(p.x, p.y))
      }
      cmds.push(Z())
    }
    return cmds
  })(),
}

const sparkle: StampAsset = {
  id: 'sparkle',
  label: 'キラキラ',
  commands: (() => {
    // 4方向の菱形 + 対角の小突起
    const cmds: PathCommand[] = []
    const spokes = 4
    const rOuter = 35
    const rInner = 10
    for (let i = 0; i < spokes * 2; i++) {
      const angle = (i / (spokes * 2)) * Math.PI * 2 - Math.PI / 2
      const r = i % 2 === 0 ? rOuter : rInner
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      cmds.push(i === 0 ? M(x, y) : L(x, y))
    }
    cmds.push(Z())
    return cmds
  })(),
}

const musicNote: StampAsset = {
  id: 'music-note',
  label: '音符',
  commands: [
    // 手書き風シンプル音符: 太い棒 + 丸い玉 + はた
    // 棒(やや斜めで手書き感)
    M(6, -38),
    C(8, -36, 9, -10, 8, 20),
    L(4, 20),
    C(5, -8, 4, -34, 2, -36),
    Z(),
    // 玉(斜め楕円)
    M(6, 20),
    C(14, 16, 14, 28, 6, 32),
    C(-2, 36, -14, 32, -12, 24),
    C(-10, 18, 0, 16, 6, 20),
    Z(),
    // はた(ゆるいカーブ1本)
    M(7, -36),
    C(22, -34, 26, -26, 18, -20),
    C(16, -18, 12, -18, 8, -20),
    C(14, -22, 18, -28, 7, -30),
    Z(),
  ],
}

const star: StampAsset = {
  id: 'star',
  label: '星',
  commands: (() => {
    const cmds: PathCommand[] = []
    const spokes = 5
    const rOuter = 35
    const rInner = 14
    for (let i = 0; i < spokes * 2; i++) {
      const angle = (i / (spokes * 2)) * Math.PI * 2 - Math.PI / 2
      const r = i % 2 === 0 ? rOuter : rInner
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      cmds.push(i === 0 ? M(x, y) : L(x, y))
    }
    cmds.push(Z())
    return cmds
  })(),
}

export const STAMP_ASSETS: StampAsset[] = [
  heart,
  heartSquished,
  sweat,
  exclamation,
  anger,
  sparkle,
  musicNote,
  star,
]

export function getStampAsset(assetId: string): StampAsset | undefined {
  return STAMP_ASSETS.find((a) => a.id === assetId)
}

/** assetId の Path 配列を生成(subpath ごとに分離)。原点中心。 */
export function buildStampPaths(assetId: string): Path[] {
  const asset = getStampAsset(assetId)
  if (!asset) return []
  const result: Path[] = []
  let current: PathCommand[] = []
  for (const cmd of asset.commands) {
    if (cmd.type === 'M' && current.length > 0) {
      const p = new opentype.Path()
      p.commands = current
      result.push(p)
      current = []
    }
    current.push(cmd)
  }
  if (current.length > 0) {
    const p = new opentype.Path()
    p.commands = current
    result.push(p)
  }
  return result
}

export interface Stamp {
  uid: string
  assetId: string
  x: number
  y: number
  scale: number
  rotation: number
  flipX: boolean
  color: string
}

export function createStamp(assetId: string, x: number, y: number): Stamp {
  return {
    uid: `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    assetId,
    x,
    y,
    scale: 1,
    rotation: 0,
    flipX: false,
    color: '#111111',
  }
}
