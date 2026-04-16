import type { Path } from 'opentype.js'

export interface TextStyleOpts {
  fillColor: string
  strokeWidth: number
  hollow: boolean
  innerColor: string
}

/** 文字path に fill/stroke を設定する。hollow=trueなら中=innerColor、輪郭=fillColor の白抜き表現。 */
export function applyTextStyle(path: Path, opts: TextStyleOpts): void {
  if (opts.hollow) {
    const effStroke = opts.strokeWidth > 0 ? opts.strokeWidth : 4
    path.fill = opts.innerColor
    path.stroke = opts.fillColor
    path.strokeWidth = effStroke
  } else {
    path.fill = opts.fillColor
    path.stroke = opts.strokeWidth > 0 ? opts.fillColor : null
    path.strokeWidth = opts.strokeWidth
  }
}
