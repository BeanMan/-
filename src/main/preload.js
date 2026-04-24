const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 选择图片
  selectImages: () => ipcRenderer.invoke('select-images'),

  // 保存图片
  saveImage: (options) => ipcRenderer.invoke('save-image', options),

  // 读取图片
  readImage: (filePath) => ipcRenderer.invoke('read-image', filePath),

  // 写入图片
  writeImage: (options) => ipcRenderer.invoke('write-image', options)
});
