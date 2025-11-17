const { contextBridge, ipcRenderer } = require("electron");
const fs = require("fs");
const path = require("path");

const FRONTEND_ROOT = __dirname;

async function loadComponent(relPath) {
  const abs = path.resolve(FRONTEND_ROOT, relPath.replace(/^\/+/, ""));
  return fs.promises.readFile(abs, "utf8");
}

contextBridge.exposeInMainWorld("components", {
  load: loadComponent,
  exitApp: () => ipcRenderer.send("exit-app"),
});

// Activation API for license page
const activationListeners = [];
contextBridge.exposeInMainWorld("activation", {
  getMachineId: () => ipcRenderer.invoke("activation:getMachineId"),
  submitKey: async (key) => {
    const res = await ipcRenderer.invoke("activation:submitKey", key);
    activationListeners.forEach((fn) => {
      try { fn(res); } catch (_) {}
    });
    return res;
  },
  onResult: (fn) => {
    if (typeof fn === "function") activationListeners.push(fn);
  },
});

// Silent print API for renderer pages
contextBridge.exposeInMainWorld("printAPI", {
  silent: (options = {}) => ipcRenderer.invoke("print:silent", options),
  listPrinters: () => ipcRenderer.invoke("print:listPrinters"),
});
