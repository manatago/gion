export type SavePngResult =
  | { ok: true; path: string }
  | { ok: false; reason: 'canceled' | 'error'; message?: string }

export interface GionApi {
  savePng: (pngBase64: string, defaultName: string) => Promise<SavePngResult>
}

declare global {
  interface Window {
    gion: GionApi
  }
}
