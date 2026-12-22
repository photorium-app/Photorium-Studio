const { contextBridge, ipcRenderer, webUtils } = require('electron');

if (typeof globalThis.CSS === 'undefined' || !globalThis.CSS || typeof globalThis.CSS.escape !== 'function') {
  const escFn = function cssEscapePolyfill(value) {
    if (arguments.length === 0) throw new TypeError('1 argument required, but only 0 present.');
    const str = String(value);
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code === 0x0000) { out += '\uFFFD'; continue; }
      if ((code >= 0x0001 && code <= 0x001f) || code === 0x007f || (i === 0 && code >= 0x0030 && code <= 0x0039) || (i === 1 && code >= 0x0030 && code <= 0x0039 && str.charCodeAt(0) === 0x002d)) {
        out += '\\' + code.toString(16) + ' ';
        continue;
      }
      if (i === 0 && str.length === 1 && code === 0x002d) { out += '\\' + str.charAt(i); continue; }
      if (code >= 0x0080 || code === 0x002d || code === 0x005f || (code >= 0x0030 && code <= 0x0039) || (code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) {
        out += str.charAt(i);
      } else {
        out += '\\' + str.charAt(i);
      }
    }
    return out;
  };
  try {
    const base = typeof globalThis.CSS === 'object' && globalThis.CSS ? globalThis.CSS : {};
    if (typeof base.escape !== 'function') base.escape = escFn;
    if (typeof base.supports !== 'function') base.supports = () => true;
    globalThis.CSS = base;
  } catch {}
}

contextBridge.exposeInMainWorld('__PHOTORIUM_DESKTOP__', {
  isNativeElectron: true,
  shell: 'electron',
  platform: process.platform,
  arch: process.arch,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  openExternal: (url) => ipcRenderer.invoke('photorium:open-external', String(url || '')),
  getAppInfo: () => ipcRenderer.invoke('photorium:get-app-info'),
  getDistributionInfo: () => ipcRenderer.invoke('photorium:get-update-state'),
  checkForUpdates: (opts) => ipcRenderer.invoke('photorium:check-updates', opts || {}),
  applyDeltaUpdate: (opts) => ipcRenderer.invoke('photorium:apply-delta-update', opts || {}),
  restartAndApplyUpdate: () => ipcRenderer.invoke('photorium:restart-and-apply'),
  selectImportFolder: () => ipcRenderer.invoke('photorium:select-import-folder'),
  selectImportFiles: () => ipcRenderer.invoke('photorium:select-import-files'),
  getModelsDir: () => ipcRenderer.invoke('photorium:get-models-dir'),
  getDiskSpace: (targetDir) => ipcRenderer.invoke('photorium:get-disk-space', targetDir || ''),
  revealInFolder: (absPath) => ipcRenderer.invoke('photorium:reveal-in-folder', String(absPath || '')),
  trashFiles: (absPaths) => ipcRenderer.invoke('photorium:trash-files', Array.isArray(absPaths) ? absPaths : []),
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function' && file) {
        return String(webUtils.getPathForFile(file) || '');
      }
      if (file && typeof file.path === 'string') return file.path;
    } catch {}
    return '';
  },
  onUpdateProgress: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const listener = (_event, payload) => {
      try { cb(payload); } catch {}
    };
    ipcRenderer.on('photorium:update-progress', listener);
    return () => ipcRenderer.removeListener('photorium:update-progress', listener);
  },
});
