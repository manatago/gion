import opentype, { type Path, type PathCommand } from 'opentype.js'

export interface Matrix {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export const identity: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

export function multiply(m1: Matrix, m2: Matrix): Matrix {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    e: m1.a * m2.e + m1.c * m2.f + m1.e,
    f: m1.b * m2.e + m1.d * m2.f + m1.f,
  }
}

export function translate(tx: number, ty: number): Matrix {
  return { a: 1, b: 0, c: 0, d: 1, e: tx, f: ty }
}

export function scale(sx: number, sy: number): Matrix {
  return { a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 }
}

export function rotate(radians: number): Matrix {
  const c = Math.cos(radians)
  const s = Math.sin(radians)
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 }
}

function applyPoint(m: Matrix, x: number, y: number): { x: number; y: number } {
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }
}

export function transformPath(path: Path, m: Matrix): Path {
  const out = new opentype.Path()
  out.commands = path.commands.map((cmd): PathCommand => {
    switch (cmd.type) {
      case 'M':
      case 'L': {
        const p = applyPoint(m, cmd.x, cmd.y)
        return { type: cmd.type, x: p.x, y: p.y }
      }
      case 'Q': {
        const p = applyPoint(m, cmd.x, cmd.y)
        const p1 = applyPoint(m, cmd.x1, cmd.y1)
        return { type: 'Q', x: p.x, y: p.y, x1: p1.x, y1: p1.y }
      }
      case 'C': {
        const p = applyPoint(m, cmd.x, cmd.y)
        const p1 = applyPoint(m, cmd.x1, cmd.y1)
        const p2 = applyPoint(m, cmd.x2, cmd.y2)
        return { type: 'C', x: p.x, y: p.y, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
      }
      case 'Z':
      default:
        return { type: 'Z' }
    }
  })
  return out
}

export function mergePaths(paths: Path[]): Path {
  const out = new opentype.Path()
  for (const p of paths) out.commands.push(...p.commands)
  return out
}
