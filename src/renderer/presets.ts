import type { CharOverride, Direction } from '@core/layout/layoutText'
import type { LongDashShape } from '@core/shapes/longDash'
import type { BubbleType } from '@core/shapes/bubble'
import type { Stamp } from '@core/shapes/stamps'

const KEY = 'gion.presets.v1'

/** 現在のUI状態を丸ごと保存する形。すべて primitive or serializable に */
export interface SavedState {
  text: string
  direction: Direction
  fontSize: number
  seed: number
  sizeVariation: number
  rotationVariation: number
  tracking: number
  lineHeight: number
  curveAngle: number
  fanAngle: number
  fanPivot: 'lineStart' | 'lineEnd' | 'center'
  fanDistance: number
  jitter: number
  longDashScale: number
  longDashShape: LongDashShape
  longDashAmplitude: number
  longDashFrequency: number
  longDashTaperStart: number
  longDashTaperEnd: number
  spikeHeight: number
  spikeSpacing: number
  spikeVariation: number
  fillColor: string
  strokeWidth: number
  hollow: boolean
  innerColor: string
  overrides: Record<number, CharOverride>
  presetSlug: string
  bubbleType: BubbleType
  bubbleScale: number
  bubblePadding: number
  bubbleLobes: number
  bubbleAmplitude: number
  bubbleIrregularity: number
  bubbleDoubleLine: boolean
  bubbleDoubleLineGap: number
  bubbleFillColor: string
  bubbleFillAlpha: number
  bubbleStrokeColor: string
  bubbleStrokeAlpha: number
  bubbleStrokeWidth: number
  bubbleSeed: number
  stamps: Stamp[]
}

export interface SavedPreset {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  state: SavedState
}

function genId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function loadPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as SavedPreset[]
  } catch {
    return []
  }
}

export function savePresets(list: SavedPreset[]): void {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function createPreset(name: string, state: SavedState): SavedPreset {
  const now = Date.now()
  return { id: genId(), name, createdAt: now, updatedAt: now, state }
}

export function addPreset(list: SavedPreset[], preset: SavedPreset): SavedPreset[] {
  return [preset, ...list]
}

export function updatePreset(
  list: SavedPreset[],
  id: string,
  patch: Partial<Omit<SavedPreset, 'id' | 'createdAt'>>,
): SavedPreset[] {
  return list.map((p) =>
    p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p,
  )
}

export function deletePreset(list: SavedPreset[], id: string): SavedPreset[] {
  return list.filter((p) => p.id !== id)
}
