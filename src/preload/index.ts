import { contextBridge, ipcRenderer } from 'electron'
import type { GionApi, SavePngResult } from '@shared/types/ipc'

const api: GionApi = {
  savePng: (pngBase64, defaultName) =>
    ipcRenderer.invoke('save-png', pngBase64, defaultName) as Promise<SavePngResult>,
}

contextBridge.exposeInMainWorld('gion', api)
