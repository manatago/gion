import { useEffect, useMemo, useRef, useState } from 'react'
import opentype, { type Font } from 'opentype.js'
import { jitterPath } from '@core/distort/jitterPath'
import { spikify } from '@core/distort/spikify'
import {
  layoutText,
  type CharOverride,
  type Direction,
  type FanPivot,
} from '@core/layout/layoutText'
import type { LongDashShape } from '@core/shapes/longDash'
import { generateBubble, type BubbleType } from '@core/shapes/bubble'
import {
  buildStampPaths,
  createStamp,
  STAMP_ASSETS,
  type Stamp,
} from '@core/shapes/stamps'
import {
  multiply as matMul,
  rotate as matRotate,
  scale as matScale,
  translate as matTranslate,
  transformPath,
} from '@core/distort/transformPath'
import { loadManifest, loadPresetFont, type FontPreset } from './fonts'
import { Section } from './components/Section'
import { Row } from './components/Row'
import { Slider } from './components/Slider'
import { PresetList } from './components/PresetList'
import {
  CharOverridesPanel,
  type Overrides,
} from './components/CharOverridesPanel'
import { styles } from './styles'
import { hexToRgba } from './utils/color'
import { applyTextStyle } from './utils/pathStyle'
import {
  addPreset,
  createPreset,
  deletePreset,
  loadPresets,
  savePresets,
  updatePreset,
  type SavedPreset,
  type SavedState,
} from './presets'

const CANVAS_W = 1200
const CANVAS_H = 600

export function App() {
  const [text, setText] = useState('ドドドドー')
  const [direction, setDirection] = useState<Direction>('horizontal')
  const [jitter, setJitter] = useState(0)
  const [seed, setSeed] = useState(1)
  const [fontSize, setFontSize] = useState(240)
  const [sizeVariation, setSizeVariation] = useState(0.2)
  const [rotationVariation, setRotationVariation] = useState(8)
  const [longDashScale, setLongDashScale] = useState(2.5)
  const [tracking, setTracking] = useState(0.02)
  const [lineHeight, setLineHeight] = useState(1.1)
  const [curveAngle, setCurveAngle] = useState(0)
  const [longDashShape, setLongDashShape] = useState<LongDashShape>('straight')
  const [longDashAmplitude, setLongDashAmplitude] = useState(20)
  const [longDashFrequency, setLongDashFrequency] = useState(3)
  const [longDashTaperStart, setLongDashTaperStart] = useState(1)
  const [longDashTaperEnd, setLongDashTaperEnd] = useState(1)
  const [fillColor, setFillColor] = useState('#111111')
  const [strokeWidth, setStrokeWidth] = useState(0)
  const [hollow, setHollow] = useState(false)
  const [innerColor, setInnerColor] = useState('#ffffff')
  const [spikeHeight, setSpikeHeight] = useState(0)
  const [spikeSpacing, setSpikeSpacing] = useState(30)
  const [spikeVariation, setSpikeVariation] = useState(0.4)
  const [overrides, setOverrides] = useState<Overrides>({})
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  // fan-out
  const [fanAngle, setFanAngle] = useState(0)
  const [fanPivot, setFanPivot] = useState<FanPivot>('lineStart')
  const [fanDistance, setFanDistance] = useState(3)

  // bubble
  const [bubbleType, setBubbleType] = useState<BubbleType>('none')
  const [bubbleScale, setBubbleScale] = useState(1.1)
  const [bubblePadding, setBubblePadding] = useState(30)
  const [bubbleLobes, setBubbleLobes] = useState(12)
  const [bubbleAmplitude, setBubbleAmplitude] = useState(20)
  const [bubbleIrregularity, setBubbleIrregularity] = useState(0.3)
  const [bubbleDoubleLine, setBubbleDoubleLine] = useState(false)
  const [bubbleDoubleLineGap, setBubbleDoubleLineGap] = useState(10)
  const [bubbleFillColor, setBubbleFillColor] = useState('#ffffff')
  const [bubbleFillAlpha, setBubbleFillAlpha] = useState(1)
  const [bubbleStrokeColor, setBubbleStrokeColor] = useState('#111111')
  const [bubbleStrokeAlpha, setBubbleStrokeAlpha] = useState(1)
  const [bubbleStrokeWidth, setBubbleStrokeWidth] = useState(6)
  const [bubbleSeed, setBubbleSeed] = useState(1)

  // stamps
  const [stamps, setStamps] = useState<Stamp[]>([])
  const [selectedStampUid, setSelectedStampUid] = useState<string | null>(null)
  const [dragState, setDragState] = useState<{
    uid: string
    mode: 'move' | 'rotate' | 'scale'
    startMouseX: number
    startMouseY: number
    startStampX: number
    startStampY: number
    startRotation: number
    startScale: number
  } | null>(null)
  // canvas内部座標系 → path座標系 変換に使う
  const canvasTransformRef = useRef({ s: 1, tx: 0, ty: 0 })

  // saved presets
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>([])
  const [showPresetList, setShowPresetList] = useState(false)
  const [activePresetId, setActivePresetId] = useState<string | null>(null)

  const [font, setFont] = useState<Font | null>(null)
  const [fontName, setFontName] = useState<string>('(未選択)')
  const [presets, setPresets] = useState<FontPreset[]>([])
  const [presetSlug, setPresetSlug] = useState<string>('')
  const [error, setError] = useState<string>('')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    setSavedPresets(loadPresets())
    loadManifest().then(async (list) => {
      setPresets(list)
      if (list.length > 0) {
        try {
          const first = list[0]!
          const parsed = await loadPresetFont(first)
          setFont(parsed)
          setFontName(first.family)
          setPresetSlug(first.slug)
        } catch (e) {
          setError(`プリセット読み込み失敗: ${(e as Error).message}`)
        }
      }
    })
  }, [])

  const onPresetChange = async (slug: string): Promise<void> => {
    const p = presets.find((x) => x.slug === slug)
    if (!p) return
    try {
      const parsed = await loadPresetFont(p)
      setFont(parsed)
      setFontName(p.family)
      setPresetSlug(slug)
      setError('')
    } catch (e) {
      setError(`フォント読み込み失敗: ${(e as Error).message}`)
    }
  }

  const onFontChange = async (file: File): Promise<void> => {
    try {
      const buf = await file.arrayBuffer()
      const parsed = opentype.parse(buf)
      setFont(parsed)
      setFontName(file.name)
      setPresetSlug('')
      setError('')
    } catch (e) {
      setError(`フォント読み込み失敗: ${(e as Error).message}`)
    }
  }

  // 文字ごとのインデックスを計算(改行を除いた位置)
  const charMap = useMemo(() => {
    const items: Array<{ ch: string; idx: number } | { newline: true }> = []
    let idx = 0
    for (const ch of Array.from(text)) {
      if (ch === '\n') items.push({ newline: true })
      else {
        items.push({ ch, idx })
        idx++
      }
    }
    return items
  }, [text])

  // テキスト長が変わったら対応しないオーバーライドを掃除
  useEffect(() => {
    const maxIdx =
      charMap.reduce((acc, it) => ('idx' in it ? Math.max(acc, it.idx) : acc), -1) + 1
    let changed = false
    const next: Overrides = {}
    for (const [k, v] of Object.entries(overrides)) {
      const n = Number(k)
      if (n < maxIdx) next[n] = v
      else changed = true
    }
    if (changed) setOverrides(next)
    if (selectedIdx != null && selectedIdx >= maxIdx) setSelectedIdx(null)
  }, [charMap, overrides, selectedIdx])

  // === Preset state snapshot/apply ===
  const collectState = (): SavedState => ({
    text, direction, fontSize, seed, sizeVariation, rotationVariation, tracking,
    lineHeight, curveAngle, fanAngle, fanPivot, fanDistance, jitter, longDashScale,
    longDashShape, longDashAmplitude, longDashFrequency, longDashTaperStart,
    longDashTaperEnd, spikeHeight, spikeSpacing, spikeVariation, fillColor,
    strokeWidth, hollow, innerColor, overrides, presetSlug,
    bubbleType, bubbleScale, bubblePadding, bubbleLobes, bubbleAmplitude,
    bubbleIrregularity, bubbleDoubleLine, bubbleDoubleLineGap, bubbleFillColor,
    bubbleFillAlpha, bubbleStrokeColor, bubbleStrokeAlpha, bubbleStrokeWidth,
    bubbleSeed, stamps,
  })

  const applyState = async (s: SavedState): Promise<void> => {
    setText(s.text)
    setDirection(s.direction)
    setFontSize(s.fontSize)
    setSeed(s.seed)
    setSizeVariation(s.sizeVariation)
    setRotationVariation(s.rotationVariation)
    setTracking(s.tracking)
    setLineHeight(s.lineHeight)
    setCurveAngle(s.curveAngle)
    setFanAngle(s.fanAngle)
    setFanPivot(s.fanPivot)
    setFanDistance(s.fanDistance)
    setJitter(s.jitter)
    setLongDashScale(s.longDashScale)
    setLongDashShape(s.longDashShape)
    setLongDashAmplitude(s.longDashAmplitude)
    setLongDashFrequency(s.longDashFrequency)
    setLongDashTaperStart(s.longDashTaperStart)
    setLongDashTaperEnd(s.longDashTaperEnd)
    setSpikeHeight(s.spikeHeight)
    setSpikeSpacing(s.spikeSpacing)
    setSpikeVariation(s.spikeVariation)
    setFillColor(s.fillColor)
    setStrokeWidth(s.strokeWidth)
    setHollow(s.hollow)
    setInnerColor(s.innerColor)
    setOverrides(s.overrides ?? {})
    setBubbleType(s.bubbleType)
    setBubbleScale(s.bubbleScale)
    setBubblePadding(s.bubblePadding)
    setBubbleLobes(s.bubbleLobes)
    setBubbleAmplitude(s.bubbleAmplitude)
    setBubbleIrregularity(s.bubbleIrregularity)
    setBubbleDoubleLine(s.bubbleDoubleLine)
    setBubbleDoubleLineGap(s.bubbleDoubleLineGap)
    setBubbleFillColor(s.bubbleFillColor)
    setBubbleFillAlpha(s.bubbleFillAlpha ?? 1)
    setBubbleStrokeColor(s.bubbleStrokeColor)
    setBubbleStrokeAlpha(s.bubbleStrokeAlpha ?? 1)
    setBubbleStrokeWidth(s.bubbleStrokeWidth)
    setBubbleSeed(s.bubbleSeed)
    setStamps(s.stamps ?? [])
    // フォントプリセットを復元(自前アップロード分は復元できない)
    if (s.presetSlug) {
      const p = presets.find((x) => x.slug === s.presetSlug)
      if (p) {
        try {
          const parsed = await loadPresetFont(p)
          setFont(parsed)
          setFontName(p.family)
          setPresetSlug(p.slug)
        } catch {
          /* ignore */
        }
      }
    }
  }

  const handleSavePreset = (): void => {
    const base = (text.replace(/\n/g, '_').trim() || 'preset').slice(0, 40)
    // 重複なら現在時刻の suffix をつける
    const existing = new Set(savedPresets.map((p) => p.name))
    let name = base
    if (existing.has(name)) {
      const d = new Date()
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`
      name = `${base}_${stamp}`
    }
    const preset = createPreset(name, collectState())
    const next = addPreset(savedPresets, preset)
    setSavedPresets(next)
    savePresets(next)
    setActivePresetId(preset.id)
    setShowPresetList(true)
  }

  const handleOverwritePreset = (id: string): void => {
    const next = updatePreset(savedPresets, id, { state: collectState() })
    setSavedPresets(next)
    savePresets(next)
  }

  const handleRenamePreset = (id: string, name: string): void => {
    const trimmed = name.trim()
    if (!trimmed) return
    const next = updatePreset(savedPresets, id, { name: trimmed })
    setSavedPresets(next)
    savePresets(next)
  }

  const handleDeletePreset = (id: string): void => {
    const next = deletePreset(savedPresets, id)
    setSavedPresets(next)
    savePresets(next)
    if (activePresetId === id) setActivePresetId(null)
  }

  const handleLoadPreset = (id: string): void => {
    const p = savedPresets.find((x) => x.id === id)
    if (!p) return
    setActivePresetId(id)
    void applyState(p.state)
  }

  const path = useMemo(() => {
    if (!font || !text) return null
    const laid = layoutText(font, text, {
      direction,
      fontSize,
      sizeVariation,
      rotationVariation,
      longDashScale,
      longDash: {
        shape: longDashShape,
        amplitude: longDashAmplitude,
        frequency: longDashFrequency,
        taperStart: longDashTaperStart,
        taperEnd: longDashTaperEnd,
      },
      tracking,
      lineHeight,
      curveAngle,
      fanAngle,
      fanPivot,
      fanDistance,
      seed,
      overrides,
    })
    const spiked = spikify(laid, {
      height: spikeHeight,
      spacing: spikeSpacing,
      variation: spikeVariation,
      seed,
    })
    return jitterPath(spiked, { amount: jitter, seed })
  }, [
    font,
    text,
    direction,
    fontSize,
    sizeVariation,
    rotationVariation,
    longDashScale,
    tracking,
    lineHeight,
    curveAngle,
    fanAngle,
    fanPivot,
    fanDistance,
    longDashShape,
    longDashAmplitude,
    longDashFrequency,
    longDashTaperStart,
    longDashTaperEnd,
    jitter,
    spikeHeight,
    spikeSpacing,
    spikeVariation,
    seed,
    overrides,
  ])

  const bubblePaths = useMemo(() => {
    if (!path || bubbleType === 'none') return []
    const bb = path.getBoundingBox()
    return generateBubble(
      { x1: bb.x1, y1: bb.y1, x2: bb.x2, y2: bb.y2 },
      {
        type: bubbleType,
        scale: bubbleScale,
        padding: bubblePadding,
        lobes: bubbleLobes,
        amplitude: bubbleAmplitude,
        irregularity: bubbleIrregularity,
        doubleLine: bubbleDoubleLine,
        doubleLineGap: bubbleDoubleLineGap,
        seed: bubbleSeed,
      },
    )
  }, [
    path,
    bubbleType,
    bubbleScale,
    bubblePadding,
    bubbleLobes,
    bubbleAmplitude,
    bubbleIrregularity,
    bubbleDoubleLine,
    bubbleDoubleLineGap,
    bubbleSeed,
  ])

  /** stamp paths をビルド (各スタンプが複数 subpath を持てる) */
  const builtStamps = useMemo(() => {
    return stamps.map((s) => {
      const rawPaths = buildStampPaths(s.assetId)
      if (rawPaths.length === 0) return { stamp: s, paths: [] as import('opentype.js').Path[] }
      let m = matScale(s.flipX ? -s.scale : s.scale, s.scale)
      if (s.rotation !== 0) m = matMul(matRotate((s.rotation * Math.PI) / 180), m)
      m = matMul(matTranslate(s.x, s.y), m)
      return { stamp: s, paths: rawPaths.map((p) => transformPath(p, m)) }
    })
  }, [stamps])

  /** テキスト + 吹き出し + stamps の合成 bbox */
  const combinedBBox = useMemo(() => {
    if (!path) return null
    const tb = path.getBoundingBox()
    let x1 = tb.x1
    let y1 = tb.y1
    let x2 = tb.x2
    let y2 = tb.y2
    for (const bp of bubblePaths) {
      const b = bp.getBoundingBox()
      x1 = Math.min(x1, b.x1)
      y1 = Math.min(y1, b.y1)
      x2 = Math.max(x2, b.x2)
      y2 = Math.max(y2, b.y2)
    }
    for (const bs of builtStamps) {
      for (const sp of bs.paths) {
        const b = sp.getBoundingBox()
        x1 = Math.min(x1, b.x1)
        y1 = Math.min(y1, b.y1)
        x2 = Math.max(x2, b.x2)
        y2 = Math.max(y2, b.y2)
      }
    }
    return { x1, y1, x2, y2 }
  }, [path, bubblePaths, builtStamps])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!path || !combinedBBox) return

    const bb = combinedBBox
    const effStroke = hollow ? Math.max(strokeWidth, 4) : strokeWidth
    const maxStroke = Math.max(effStroke, bubbleStrokeWidth)
    const pad = 20 + maxStroke / 2
    const bw = bb.x2 - bb.x1 + pad * 2
    const bh = bb.y2 - bb.y1 + pad * 2
    const s = Math.min(canvas.width / bw, canvas.height / bh, 1)
    const tx = (canvas.width - (bb.x2 - bb.x1) * s) / 2 - bb.x1 * s
    const ty = (canvas.height - (bb.y2 - bb.y1) * s) / 2 - bb.y1 * s
    canvasTransformRef.current = { s, tx, ty }
    ctx.save()
    ctx.translate(tx, ty)
    ctx.scale(s, s)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    // 吹き出しを先に描画(裏側)
    for (const bp of bubblePaths) {
      bp.fill = bubbleFillAlpha > 0 ? hexToRgba(bubbleFillColor, bubbleFillAlpha) : null
      bp.stroke =
        bubbleStrokeWidth > 0 && bubbleStrokeAlpha > 0
          ? hexToRgba(bubbleStrokeColor, bubbleStrokeAlpha)
          : null
      bp.strokeWidth = bubbleStrokeWidth
      bp.draw(ctx as unknown as CanvasRenderingContext2D)
    }

    // 文字を描画(表側)
    applyTextStyle(path, { fillColor, strokeWidth, hollow, innerColor })
    path.draw(ctx as unknown as CanvasRenderingContext2D)

    // stamps を最前面に描画(subpath ごとに個別 draw で winding 干渉を回避)
    for (const bs of builtStamps) {
      for (const sp of bs.paths) {
        sp.fill = bs.stamp.color
        sp.stroke = null
        sp.strokeWidth = 0
        sp.draw(ctx as unknown as CanvasRenderingContext2D)
      }
    }

    // 選択中stampの選択枠
    if (selectedStampUid) {
      const bs = builtStamps.find((x) => x.stamp.uid === selectedStampUid)
      if (bs) {
        let sx1 = Infinity,
          sy1 = Infinity,
          sx2 = -Infinity,
          sy2 = -Infinity
        for (const sp of bs.paths) {
          const b = sp.getBoundingBox()
          sx1 = Math.min(sx1, b.x1)
          sy1 = Math.min(sy1, b.y1)
          sx2 = Math.max(sx2, b.x2)
          sy2 = Math.max(sy2, b.y2)
        }
        if (sx1 < sx2) {
          ctx.save()
          ctx.strokeStyle = '#2563eb'
          ctx.lineWidth = 2 / s
          ctx.setLineDash([6 / s, 4 / s])
          const pad = 4
          ctx.strokeRect(sx1 - pad, sy1 - pad, sx2 - sx1 + pad * 2, sy2 - sy1 + pad * 2)
          ctx.restore()
        }
      }
    }
    ctx.restore()
  }, [
    path,
    combinedBBox,
    bubblePaths,
    builtStamps,
    fillColor,
    strokeWidth,
    hollow,
    innerColor,
    bubbleFillColor,
    bubbleFillAlpha,
    bubbleStrokeColor,
    bubbleStrokeAlpha,
    bubbleStrokeWidth,
    selectedStampUid,
  ])

  const onSave = async (): Promise<void> => {
    if (!path || !combinedBBox) return
    const off = document.createElement('canvas')
    const bb = combinedBBox
    const effStroke = hollow ? Math.max(strokeWidth, 4) : strokeWidth
    const maxStroke = Math.max(effStroke, bubbleStrokeWidth)
    const pad = 20 + maxStroke / 2
    off.width = Math.max(1, Math.ceil(bb.x2 - bb.x1 + pad * 2))
    off.height = Math.max(1, Math.ceil(bb.y2 - bb.y1 + pad * 2))
    const ctx = off.getContext('2d')!
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.translate(-bb.x1 + pad, -bb.y1 + pad)

    for (const bp of bubblePaths) {
      bp.fill = bubbleFillAlpha > 0 ? hexToRgba(bubbleFillColor, bubbleFillAlpha) : null
      bp.stroke =
        bubbleStrokeWidth > 0 && bubbleStrokeAlpha > 0
          ? hexToRgba(bubbleStrokeColor, bubbleStrokeAlpha)
          : null
      bp.strokeWidth = bubbleStrokeWidth
      bp.draw(ctx as unknown as CanvasRenderingContext2D)
    }
    applyTextStyle(path, { fillColor, strokeWidth, hollow, innerColor })
    path.draw(ctx as unknown as CanvasRenderingContext2D)

    for (const bs of builtStamps) {
      for (const sp of bs.paths) {
        sp.fill = bs.stamp.color
        sp.stroke = null
        sp.strokeWidth = 0
        sp.draw(ctx as unknown as CanvasRenderingContext2D)
      }
    }

    const dataUrl = off.toDataURL('image/png')
    const result = await window.gion.savePng(dataUrl, `${(text || 'gion').replace(/\n/g, '_')}.png`)
    if (!result.ok && result.reason === 'error') {
      setError(`保存失敗: ${result.message ?? ''}`)
    }
  }

  const reroll = (): void => setSeed(Math.floor(Math.random() * 10000) + 1)

  // ----- canvas 座標変換 & マウスドラッグ -----
  const mouseToPath = (
    e: MouseEvent | React.MouseEvent,
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height
    const { s, tx, ty } = canvasTransformRef.current
    return { x: (cx - tx) / s, y: (cy - ty) / s }
  }

  const hitTestStamp = (pt: { x: number; y: number }): Stamp | null => {
    for (let i = builtStamps.length - 1; i >= 0; i--) {
      const bs = builtStamps[i]!
      for (const sp of bs.paths) {
        const b = sp.getBoundingBox()
        if (pt.x >= b.x1 && pt.x <= b.x2 && pt.y >= b.y1 && pt.y <= b.y2) {
          return bs.stamp
        }
      }
    }
    return null
  }

  const onCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    const pt = mouseToPath(e)
    if (!pt) return
    const stamp = hitTestStamp(pt)
    if (!stamp) {
      setSelectedStampUid(null)
      return
    }
    setSelectedStampUid(stamp.uid)
    const mode: 'move' | 'rotate' | 'scale' = e.shiftKey
      ? 'rotate'
      : e.altKey
        ? 'scale'
        : 'move'
    setDragState({
      uid: stamp.uid,
      mode,
      startMouseX: pt.x,
      startMouseY: pt.y,
      startStampX: stamp.x,
      startStampY: stamp.y,
      startRotation: stamp.rotation,
      startScale: stamp.scale,
    })
    e.preventDefault()
  }

  useEffect(() => {
    if (!dragState) return
    const onMove = (e: MouseEvent): void => {
      const pt = mouseToPath(e)
      if (!pt) return
      if (dragState.mode === 'move') {
        const dx = pt.x - dragState.startMouseX
        const dy = pt.y - dragState.startMouseY
        setStamps((prev) =>
          prev.map((s) =>
            s.uid === dragState.uid
              ? { ...s, x: dragState.startStampX + dx, y: dragState.startStampY + dy }
              : s,
          ),
        )
      } else if (dragState.mode === 'rotate') {
        const cx = dragState.startStampX
        const cy = dragState.startStampY
        const a0 = Math.atan2(dragState.startMouseY - cy, dragState.startMouseX - cx)
        const a1 = Math.atan2(pt.y - cy, pt.x - cx)
        const delta = ((a1 - a0) * 180) / Math.PI
        setStamps((prev) =>
          prev.map((s) =>
            s.uid === dragState.uid
              ? { ...s, rotation: dragState.startRotation + delta }
              : s,
          ),
        )
      } else if (dragState.mode === 'scale') {
        const cx = dragState.startStampX
        const cy = dragState.startStampY
        const d0 = Math.max(
          8,
          Math.hypot(dragState.startMouseX - cx, dragState.startMouseY - cy),
        )
        const d = Math.hypot(pt.x - cx, pt.y - cy)
        const next = Math.max(0.2, Math.min(5, (dragState.startScale * d) / d0))
        setStamps((prev) =>
          prev.map((s) => (s.uid === dragState.uid ? { ...s, scale: next } : s)),
        )
      }
    }
    const onUp = (): void => setDragState(null)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragState])

  const updateOverride = (idx: number, patch: Partial<CharOverride>): void => {
    setOverrides((prev) => {
      const cur = prev[idx] ?? {}
      const next: CharOverride = { ...cur, ...patch }
      // 全プロパティ空ならエントリ削除
      if (
        next.sizeScale == null &&
        next.rotationDeg == null &&
        next.offsetX == null &&
        next.offsetY == null
      ) {
        const { [idx]: _, ...rest } = prev
        return rest
      }
      return { ...prev, [idx]: next }
    })
  }

  const resetOverride = (idx: number): void => {
    setOverrides((prev) => {
      const { [idx]: _, ...rest } = prev
      return rest
    })
  }

  const clearAllOverrides = (): void => setOverrides({})

  const selectedOv = selectedIdx != null ? overrides[selectedIdx] : undefined
  const selectedChar =
    selectedIdx != null
      ? charMap.find((it) => 'idx' in it && it.idx === selectedIdx)
      : undefined
  const activePresetName = activePresetId
    ? savedPresets.find((p) => p.id === activePresetId)?.name
    : null

  return (
    <div style={styles.root}>
      <header style={styles.header}>
        <div style={styles.titleBlock}>
          <span style={styles.titleMain}>gion</span>
          <span style={styles.titleSub}>擬音ジェネレータ</span>
        </div>
        <div style={{ flex: 1 }} />
        {activePresetName && (
          <span style={styles.activePresetLabel}>
            読込中: <b>{activePresetName}</b>
          </span>
        )}
        <button onClick={handleSavePreset} style={styles.btn}>
          保存
        </button>
        <button onClick={() => setShowPresetList((v) => !v)} style={styles.btn}>
          一覧 ({savedPresets.length})
        </button>
        {activePresetId && (
          <button
            onClick={() => handleOverwritePreset(activePresetId)}
            style={styles.btn}
            title="現在の状態で上書き保存"
          >
            上書き
          </button>
        )}
      </header>

      {showPresetList && (
        <div style={styles.presetPanel}>
          <PresetList
            presets={savedPresets}
            activeId={activePresetId}
            onLoad={handleLoadPreset}
            onRename={handleRenamePreset}
            onDelete={handleDeletePreset}
          />
        </div>
      )}

      <div style={styles.body}>
        {/* ----- Left: preview column ----- */}
        <div style={styles.leftCol}>
          <div style={styles.canvasCard}>
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onMouseDown={onCanvasMouseDown}
              style={{
                ...styles.canvas,
                cursor: dragState
                  ? dragState.mode === 'rotate'
                    ? 'grabbing'
                    : dragState.mode === 'scale'
                      ? 'nwse-resize'
                      : 'move'
                  : stamps.length > 0
                    ? 'pointer'
                    : 'default',
              }}
            />
          </div>
          <div style={styles.hint}>
            スタンプ操作: クリック選択 / ドラッグ移動 / Shift+ドラッグ回転 / Option+ドラッグで拡大縮小
          </div>
          <div style={styles.actionRow}>
            <button
              onClick={onSave}
              disabled={!font}
              style={{ ...styles.primaryBtn, opacity: font ? 1 : 0.5 }}
            >
              PNG保存
            </button>
            <div style={styles.seedGroup}>
              <span style={styles.seedLabel}>seed</span>
              <input
                type="range"
                min={1}
                max={10000}
                step={1}
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={styles.seedValue}>{seed}</span>
              <button onClick={reroll} style={styles.btn}>
                再抽選
              </button>
            </div>
          </div>
          {error && <div style={styles.error}>{error}</div>}
        </div>

        {/* ----- Right: controls column ----- */}
        <div style={styles.rightCol}>
          <Section title="テキスト / フォント" defaultOpen>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              placeholder="擬音を入力(改行で複数行)"
              style={styles.textarea}
            />
            <Row label="書字方向">
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as Direction)}
                style={styles.select}
              >
                <option value="horizontal">横書き</option>
                <option value="vertical">縦書き(右→左)</option>
              </select>
            </Row>
            <Row label="プリセットフォント">
              <select
                value={presetSlug}
                onChange={(e) => onPresetChange(e.target.value)}
                style={styles.select}
              >
                <option value="" disabled>
                  (選択)
                </option>
                {presets.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.family}
                  </option>
                ))}
              </select>
            </Row>
            <Row label="自前フォント">
              <input
                type="file"
                accept=".ttf,.otf"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onFontChange(f)
                }}
                style={{ fontSize: 11 }}
              />
            </Row>
            <div style={styles.muted}>読込中: {fontName}</div>
          </Section>

          <Section title="見た目" defaultOpen>
            <Row label="文字色">
              <input
                type="color"
                value={fillColor}
                onChange={(e) => setFillColor(e.target.value)}
              />
              <span style={styles.mini}>{fillColor}</span>
            </Row>
            <Row label="白抜き">
              <input
                type="checkbox"
                checked={hollow}
                onChange={(e) => setHollow(e.target.checked)}
              />
              {hollow && (
                <>
                  <input
                    type="color"
                    value={innerColor}
                    onChange={(e) => setInnerColor(e.target.value)}
                  />
                  <span style={styles.mini}>{innerColor}</span>
                </>
              )}
            </Row>
            <Slider
              label="太さ (stroke)"
              value={strokeWidth}
              min={0}
              max={40}
              step={1}
              format={(v) => `${v}px`}
              onChange={setStrokeWidth}
            />
          </Section>

          <Section title="レイアウト" defaultOpen>
            <Slider label="fontSize" value={fontSize} min={80} max={400} step={10} onChange={setFontSize} />
            <Slider
              label="tracking (字間)"
              value={tracking}
              min={-0.15}
              max={0.5}
              step={0.01}
              format={(v) => v.toFixed(2)}
              onChange={setTracking}
            />
            <Slider
              label="lineHeight (行送り)"
              value={lineHeight}
              min={0.8}
              max={2.0}
              step={0.05}
              format={(v) => `${v.toFixed(2)}x`}
              onChange={setLineHeight}
            />
            <Slider
              label="curveAngle (弓なり、±で上下)"
              value={curveAngle}
              min={-180}
              max={180}
              step={1}
              format={(v) => (v === 0 ? '直線' : `${v}°`)}
              onChange={setCurveAngle}
            />
            <Slider
              label="fanAngle (扇形展開・複数行)"
              value={fanAngle}
              min={-180}
              max={180}
              step={1}
              format={(v) => (v === 0 ? '並行' : `±${Math.abs(v / 2).toFixed(0)}°`)}
              onChange={setFanAngle}
            />
            <Row label="fanPivot">
              <select
                value={fanPivot}
                onChange={(e) => setFanPivot(e.target.value as FanPivot)}
                style={styles.select}
              >
                <option value="lineStart">行の始点側</option>
                <option value="lineEnd">行の終点側</option>
                <option value="center">中央</option>
              </select>
            </Row>
            <Slider
              label="fanDistance (軸までの距離)"
              value={fanDistance}
              min={0}
              max={15}
              step={0.5}
              format={(v) => `${v}x fontSize`}
              onChange={setFanDistance}
            />
          </Section>

          <Section title="1文字ごとの揺らぎ">
            <Slider
              label="sizeVariation (±%)"
              value={sizeVariation}
              min={0}
              max={0.8}
              step={0.02}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={setSizeVariation}
            />
            <Slider
              label="rotationVariation (±°)"
              value={rotationVariation}
              min={0}
              max={45}
              step={1}
              format={(v) => `${v}°`}
              onChange={setRotationVariation}
            />
            <CharOverridesPanel
              charMap={charMap}
              overrides={overrides}
              selectedIdx={selectedIdx}
              onSelect={setSelectedIdx}
              onResetAll={clearAllOverrides}
            />
            {selectedIdx != null && selectedChar && 'ch' in selectedChar && (
              <div style={styles.subcard}>
                <div style={styles.subcardHeader}>
                  選択中:{' '}
                  <b style={{ fontSize: 20, marginRight: 8 }}>{selectedChar.ch}</b>
                  <span style={styles.mini}>#{selectedIdx}</span>
                  <div style={{ flex: 1 }} />
                  <button
                    onClick={() => resetOverride(selectedIdx)}
                    style={styles.btn}
                  >
                    ランダムに戻す
                  </button>
                </div>
                <Slider
                  label="この文字のサイズ倍率"
                  value={selectedOv?.sizeScale ?? 1}
                  min={0.3}
                  max={3}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}x`}
                  onChange={(v) => updateOverride(selectedIdx, { sizeScale: v })}
                />
                <Slider
                  label="この文字の回転"
                  value={selectedOv?.rotationDeg ?? 0}
                  min={-180}
                  max={180}
                  step={1}
                  format={(v) => `${v}°`}
                  onChange={(v) => updateOverride(selectedIdx, { rotationDeg: v })}
                />
                <Slider
                  label="X オフセット"
                  value={selectedOv?.offsetX ?? 0}
                  min={-400}
                  max={400}
                  step={1}
                  format={(v) => `${v}px`}
                  onChange={(v) =>
                    updateOverride(selectedIdx, { offsetX: v === 0 ? undefined : v })
                  }
                />
                <Slider
                  label="Y オフセット"
                  value={selectedOv?.offsetY ?? 0}
                  min={-400}
                  max={400}
                  step={1}
                  format={(v) => `${v}px`}
                  onChange={(v) =>
                    updateOverride(selectedIdx, { offsetY: v === 0 ? undefined : v })
                  }
                />
              </div>
            )}
          </Section>

          <Section title="崩しエフェクト">
            <Slider
              label="jitter (輪郭揺らぎ)"
              value={jitter}
              min={0}
              max={30}
              step={0.5}
              onChange={setJitter}
            />
            <Slider
              label="棘の高さ (spike・爆発)"
              value={spikeHeight}
              min={0}
              max={80}
              step={1}
              format={(v) => (v === 0 ? 'OFF' : `${v}px`)}
              onChange={setSpikeHeight}
            />
            <Slider
              label="棘の間隔 (小さいほど密)"
              value={spikeSpacing}
              min={8}
              max={120}
              step={2}
              format={(v) => `${v}px`}
              onChange={setSpikeSpacing}
            />
            <Slider
              label="棘の高さばらつき"
              value={spikeVariation}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={setSpikeVariation}
            />
          </Section>

          <Section title="長音記号 (ー)">
            <Slider
              label="伸ばし倍率 (longDashScale)"
              value={longDashScale}
              min={1}
              max={10}
              step={0.1}
              format={(v) => `${v.toFixed(1)}x`}
              onChange={setLongDashScale}
            />
            <Row label="形状">
              <select
                value={longDashShape}
                onChange={(e) => setLongDashShape(e.target.value as LongDashShape)}
                style={styles.select}
              >
                <option value="straight">直線</option>
                <option value="wave">波線</option>
                <option value="zigzag">ギザギザ</option>
              </select>
            </Row>
            <Slider
              label="amplitude (振幅)"
              value={longDashAmplitude}
              min={0}
              max={120}
              step={1}
              format={(v) => `${v}px`}
              onChange={setLongDashAmplitude}
            />
            <Slider
              label="frequency (全長内の波数)"
              value={longDashFrequency}
              min={0.5}
              max={20}
              step={0.5}
              format={(v) => v.toFixed(1)}
              onChange={setLongDashFrequency}
            />
            <Slider
              label="taperStart (始点側 太さ/振幅)"
              value={longDashTaperStart}
              min={0}
              max={3}
              step={0.05}
              format={(v) => `${v.toFixed(2)}x`}
              onChange={setLongDashTaperStart}
            />
            <Slider
              label="taperEnd (終点側 太さ/振幅)"
              value={longDashTaperEnd}
              min={0}
              max={3}
              step={0.05}
              format={(v) => `${v.toFixed(2)}x`}
              onChange={setLongDashTaperEnd}
            />
          </Section>

          <Section title="吹き出し">
            <Row label="種類">
              <select
                value={bubbleType}
                onChange={(e) => setBubbleType(e.target.value as BubbleType)}
                style={styles.select}
              >
                <option value="none">なし</option>
                <option value="round">round (楕円)</option>
                <option value="oval-wobble">oval-wobble (ゆらぎ楕円)</option>
                <option value="cloud">cloud (雲形)</option>
                <option value="spiky">spiky (鋭棘)</option>
                <option value="jagged">jagged (細ギザ)</option>
                <option value="flash">flash (閃光)</option>
                <option value="polygon">polygon (多角形・手書き)</option>
              </select>
            </Row>
            {bubbleType !== 'none' && (
              <>
                <Slider
                  label="scale (1=ぴったり、<1ではみ出し)"
                  value={bubbleScale}
                  min={0.4}
                  max={2.5}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}x`}
                  onChange={setBubbleScale}
                />
                <Slider
                  label="padding (bbox外周)"
                  value={bubblePadding}
                  min={0}
                  max={150}
                  step={2}
                  format={(v) => `${v}px`}
                  onChange={setBubblePadding}
                />
                <Slider
                  label="lobes (山/棘/辺の数)"
                  value={bubbleLobes}
                  min={3}
                  max={40}
                  step={1}
                  onChange={setBubbleLobes}
                />
                <Slider
                  label="amplitude (山/棘の高さ)"
                  value={bubbleAmplitude}
                  min={0}
                  max={120}
                  step={1}
                  format={(v) => `${v}px`}
                  onChange={setBubbleAmplitude}
                />
                <Slider
                  label="irregularity (ランダムぶれ)"
                  value={bubbleIrregularity}
                  min={0}
                  max={1}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={setBubbleIrregularity}
                />
                <Row label="二重線">
                  <input
                    type="checkbox"
                    checked={bubbleDoubleLine}
                    onChange={(e) => setBubbleDoubleLine(e.target.checked)}
                  />
                </Row>
                {bubbleDoubleLine && (
                  <Slider
                    label="二重線の間隔"
                    value={bubbleDoubleLineGap}
                    min={2}
                    max={40}
                    step={1}
                    format={(v) => `${v}px`}
                    onChange={setBubbleDoubleLineGap}
                  />
                )}
                <Row label="塗り色">
                  <input
                    type="color"
                    value={bubbleFillColor}
                    onChange={(e) => setBubbleFillColor(e.target.value)}
                  />
                  <span style={styles.mini}>{bubbleFillColor}</span>
                </Row>
                <Slider
                  label="塗りの不透明度"
                  value={bubbleFillAlpha}
                  min={0}
                  max={1}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={setBubbleFillAlpha}
                />
                <Row label="線色">
                  <input
                    type="color"
                    value={bubbleStrokeColor}
                    onChange={(e) => setBubbleStrokeColor(e.target.value)}
                  />
                  <span style={styles.mini}>{bubbleStrokeColor}</span>
                </Row>
                <Slider
                  label="線の不透明度"
                  value={bubbleStrokeAlpha}
                  min={0}
                  max={1}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={setBubbleStrokeAlpha}
                />
                <Slider
                  label="線の太さ"
                  value={bubbleStrokeWidth}
                  min={0}
                  max={30}
                  step={1}
                  format={(v) => `${v}px`}
                  onChange={setBubbleStrokeWidth}
                />
                <Slider
                  label="吹き出しseed"
                  value={bubbleSeed}
                  min={1}
                  max={1000}
                  step={1}
                  onChange={setBubbleSeed}
                />
              </>
            )}
          </Section>

          <Section title="アクセサリ(スタンプ)">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {STAMP_ASSETS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    const bb = combinedBBox ?? { x1: 0, y1: 0, x2: 200, y2: 200 }
                    const s = createStamp(a.id, bb.x2 + 30, bb.y1)
                    setStamps((prev) => [...prev, s])
                    setSelectedStampUid(s.uid)
                  }}
                  style={{
                    ...styles.btn,
                    padding: '4px 8px',
                    fontSize: 11,
                  }}
                  title={`追加: ${a.label}`}
                >
                  + {a.label}
                </button>
              ))}
            </div>

            {stamps.length > 0 && (
              <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                <div style={{ fontSize: 11, color: '#6b7280' }}>
                  配置済み ({stamps.length})
                </div>
                {stamps.map((s) => {
                  const asset = STAMP_ASSETS.find((a) => a.id === s.assetId)
                  const sel = selectedStampUid === s.uid
                  return (
                    <div key={s.uid}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 8px',
                          background: sel ? '#eff6ff' : '#f9fafb',
                          border: sel ? '1px solid #2563eb' : '1px solid #e5e7eb',
                          borderRadius: 4,
                          cursor: 'pointer',
                        }}
                        onClick={() =>
                          setSelectedStampUid(sel ? null : s.uid)
                        }
                      >
                        <span style={{ flex: 1, fontSize: 12, fontWeight: 500 }}>
                          {asset?.label ?? s.assetId}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setStamps((prev) => prev.filter((p) => p.uid !== s.uid))
                            if (selectedStampUid === s.uid) setSelectedStampUid(null)
                          }}
                          style={{
                            ...styles.btn,
                            padding: '2px 6px',
                            fontSize: 10,
                            color: '#b91c1c',
                          }}
                        >
                          削除
                        </button>
                      </div>
                      {sel && (
                        <div style={{ ...styles.subcard, marginTop: 4 }}>
                          <Slider
                            label="X 位置"
                            value={s.x}
                            min={-600}
                            max={1200}
                            step={1}
                            format={(v) => `${v}px`}
                            onChange={(v) =>
                              setStamps((p) =>
                                p.map((st) =>
                                  st.uid === s.uid ? { ...st, x: v } : st,
                                ),
                              )
                            }
                          />
                          <Slider
                            label="Y 位置"
                            value={s.y}
                            min={-600}
                            max={600}
                            step={1}
                            format={(v) => `${v}px`}
                            onChange={(v) =>
                              setStamps((p) =>
                                p.map((st) =>
                                  st.uid === s.uid ? { ...st, y: v } : st,
                                ),
                              )
                            }
                          />
                          <Slider
                            label="サイズ"
                            value={s.scale}
                            min={0.2}
                            max={5}
                            step={0.1}
                            format={(v) => `${v.toFixed(1)}x`}
                            onChange={(v) =>
                              setStamps((p) =>
                                p.map((st) =>
                                  st.uid === s.uid ? { ...st, scale: v } : st,
                                ),
                              )
                            }
                          />
                          <Slider
                            label="回転"
                            value={s.rotation}
                            min={-180}
                            max={180}
                            step={1}
                            format={(v) => `${v}°`}
                            onChange={(v) =>
                              setStamps((p) =>
                                p.map((st) =>
                                  st.uid === s.uid ? { ...st, rotation: v } : st,
                                ),
                              )
                            }
                          />
                          <Row label="左右反転">
                            <input
                              type="checkbox"
                              checked={s.flipX}
                              onChange={(e) =>
                                setStamps((p) =>
                                  p.map((st) =>
                                    st.uid === s.uid
                                      ? { ...st, flipX: e.target.checked }
                                      : st,
                                  ),
                                )
                              }
                            />
                          </Row>
                          <Row label="色">
                            <input
                              type="color"
                              value={s.color}
                              onChange={(e) =>
                                setStamps((p) =>
                                  p.map((st) =>
                                    st.uid === s.uid
                                      ? { ...st, color: e.target.value }
                                      : st,
                                  ),
                                )
                              }
                            />
                            <span style={styles.mini}>{s.color}</span>
                          </Row>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  )
}
