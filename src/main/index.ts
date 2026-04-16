import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SavePngResult } from '@shared/types/ipc'

const isDev = !!process.env['ELECTRON_RENDERER_URL']

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'gion',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
    },
  })

  if (isDev) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL']!)
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

ipcMain.handle(
  'save-png',
  async (_evt, pngBase64: string, defaultName: string): Promise<SavePngResult> => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    })
    if (result.canceled || !result.filePath) return { ok: false, reason: 'canceled' }

    try {
      const buffer = Buffer.from(pngBase64.replace(/^data:image\/png;base64,/, ''), 'base64')
      await writeFile(result.filePath, buffer)
      return { ok: true, path: result.filePath }
    } catch (e) {
      return { ok: false, reason: 'error', message: (e as Error).message }
    }
  },
)

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
