const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Pencere Kontrolleri
    min: () => ipcRenderer.send('window-min'),
    max: () => ipcRenderer.send('window-max'),
    close: () => ipcRenderer.send('window-close'),

    // Veri ve Geçmiş Yönetimi
    saveHistory: (data) => ipcRenderer.send('save-history', data),
    getHistory: () => ipcRenderer.invoke('get-history'),
    clearAllData: () => ipcRenderer.send('clear-all-data'),

    // İndirme Kanalı Dinleyicileri
    onDownloadStarted: (callback) => {
        ipcRenderer.on('download-started', (event, data) => callback(data));
    },
    onDownloadUpdated: (callback) => {
        ipcRenderer.on('download-updated', (event, data) => callback(data));
    },
    onDownloadDone: (callback) => {
        ipcRenderer.on('download-done', (event, data) => callback(data));
    },
    
    // İndirme Aksiyonları (Durdur/İptal)
    downloadAction: (id, action) => ipcRenderer.send('download-action', { id, action })
});