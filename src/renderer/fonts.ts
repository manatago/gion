import opentype, { type Font } from 'opentype.js'

export interface FontPreset {
  slug: string
  family: string
  url: string
  license: string
  source: string
}

export async function loadManifest(): Promise<FontPreset[]> {
  try {
    const res = await fetch('/fonts/manifest.json')
    if (!res.ok) return []
    return (await res.json()) as FontPreset[]
  } catch {
    return []
  }
}

export async function loadPresetFont(preset: FontPreset): Promise<Font> {
  const res = await fetch(preset.url)
  if (!res.ok) throw new Error(`failed to fetch ${preset.url}: ${res.status}`)
  const buf = await res.arrayBuffer()
  return opentype.parse(buf)
}
