import opentype, { type Path, type PathCommand } from 'opentype.js'
import { mulberry32 } from '../random'

export interface JitterOptions {
  amount: number
  seed: number
}

export function jitterPath(path: Path, opts: JitterOptions): Path {
  if (opts.amount <= 0) return path
  const rand = mulberry32(opts.seed)
  const jit = (): number => (rand() * 2 - 1) * opts.amount

  const out = new opentype.Path()
  out.commands = path.commands.map((cmd): PathCommand => {
    switch (cmd.type) {
      case 'M':
      case 'L':
        return { type: cmd.type, x: cmd.x + jit(), y: cmd.y + jit() }
      case 'Q':
        return {
          type: 'Q',
          x: cmd.x + jit(),
          y: cmd.y + jit(),
          x1: cmd.x1 + jit(),
          y1: cmd.y1 + jit(),
        }
      case 'C':
        return {
          type: 'C',
          x: cmd.x + jit(),
          y: cmd.y + jit(),
          x1: cmd.x1 + jit(),
          y1: cmd.y1 + jit(),
          x2: cmd.x2 + jit(),
          y2: cmd.y2 + jit(),
        }
      case 'Z':
      default:
        return { type: 'Z' }
    }
  })
  return out
}
