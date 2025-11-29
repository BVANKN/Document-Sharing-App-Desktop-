import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),
  getFileIcon: (filePath) => ipcRenderer.invoke('file:getIcon', filePath),
  readFileBase64: (filePath) => ipcRenderer.invoke('file:readBase64', filePath),
  saveFileBase64: (options) => ipcRenderer.invoke('file:saveBase64', options),
  revealFilePath: (filePath) => ipcRenderer.invoke('file:reveal', filePath),
})
