const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vyntentoDesktop", {
  isDesktop: true,
  dbLoad: () => ipcRenderer.invoke("vyntento:db-load"),
  dbSave: (data) => ipcRenderer.invoke("vyntento:db-save", data),
  dbInfo: () => ipcRenderer.invoke("vyntento:db-info"),
  exportFile: (opts) => ipcRenderer.invoke("vyntento:export-file", opts),
  printCurrent: () => ipcRenderer.invoke("vyntento:print-current"),
  openExternal: (url) => ipcRenderer.invoke("vyntento:open-external", url),
});
