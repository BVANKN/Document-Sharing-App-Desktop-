import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.APP_ROOT = path.join(__dirname, '..')

const VITE_DEV_SERVER_URL = process.env.NODE_ENV === 'development' ? 'http://localhost:5173' : null
const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

let win

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(createWindow)

// IPC handlers
ipcMain.handle('dialog:openFile', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png'] },
      { name: 'Archives', extensions: ['zip'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  })
  
  if (canceled) {
    return []
  }
  
  // Return file info with validation
  const filesInfo = []
  for (const filePath of filePaths) {
    const stats = fs.statSync(filePath)
    const ext = path.extname(filePath).toLowerCase()
    
    // Validate file type
    const validExtensions = ['.jpg', '.jpeg', '.png', '.zip']
    if (!validExtensions.includes(ext)) {
      continue
    }
    
    // Validate file size (10MB = 10 * 1024 * 1024 bytes)
    if (stats.size > 10 * 1024 * 1024) {
      continue
    }
    
    filesInfo.push({
      path: filePath,
      name: path.basename(filePath),
      size: stats.size,
      type: ext.replace('.', '').toUpperCase()
    })
  }
  
  return filesInfo
})

ipcMain.handle('dialog:openFolder', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    properties: ['openDirectory']
  })
  
  if (canceled || filePaths.length === 0) {
    return null
  }
  
  const folderPath = filePaths[0]
  const stats = fs.statSync(folderPath)
  
  return {
    path: folderPath,
    name: path.basename(folderPath),
    size: 0,
    type: 'FOLDER'
  }
})

ipcMain.handle('file:getIcon', async (event, filePath) => {
  // In a real app, you'd return actual file icons
  // For PoC, return type-based identifiers
  const ext = path.extname(filePath).toLowerCase()
  return ext || 'folder'
})

ipcMain.handle('file:readBase64', async (_event, filePath) => {
  if (!filePath) {
    throw new Error('filePath is required')
  }

  const stats = await fs.promises.stat(filePath)
  if (!stats.isFile()) {
    throw new Error('Selected path is not a file')
  }

  const maxBytes = 10 * 1024 * 1024
  if (stats.size > maxBytes) {
    throw new Error('File exceeds 10MB limit')
  }

  const buffer = await fs.promises.readFile(filePath)
  return buffer.toString('base64')
})

ipcMain.handle('file:saveBase64', async (_event, { defaultName, dataBase64 }) => {
  if (!dataBase64) {
    throw new Error('dataBase64 is required')
  }

  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: defaultName || 'shared-file',
    filters: [
      { name: 'All Files', extensions: ['*'] }
    ]
  })

  if (canceled || !filePath) {
    return { saved: false }
  }

  const buffer = Buffer.from(dataBase64, 'base64')
  await fs.promises.writeFile(filePath, buffer)

  return { saved: true, path: filePath }
})

ipcMain.handle('file:reveal', async (_event, filePath) => {
  if (!filePath) {
    throw new Error('filePath is required')
  }
  try {
    await shell.showItemInFolder(filePath)
    return { opened: true }
  } catch (error) {
    return { opened: false, error: error?.message || 'Unable to reveal file' }
  }
})
