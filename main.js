const { app, BrowserWindow, ipcMain, session, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const appDataPath = path.join(process.env.APPDATA, 'ARB');
app.setPath('userData', appDataPath); 
if (!fs.existsSync(appDataPath)) fs.mkdirSync(appDataPath, { recursive: true });

const historyFile = path.join(appDataPath, 'history.json');
let mainWindow;
let downloadItems = {};

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1240, height: 850,
        frame: false,
        backgroundColor: '#121212',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            webviewTag: true, // BU OLMADAN ÇALIŞMAZ
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    mainWindow.loadFile('index.html');

    // Pencere Kontrolleri
    ipcMain.on('window-min', () => mainWindow.minimize());
    ipcMain.on('window-max', () => mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize());
    ipcMain.on('window-close', () => app.quit());

    // İndirme Sistemi
    session.defaultSession.on('will-download', (event, item) => {
        const fileName = item.getFilename();
        const savePath = dialog.showSaveDialogSync(mainWindow, { defaultPath: fileName });
        if (!savePath) { item.cancel(); return; }
        item.setSavePath(savePath);
        const id = Date.now().toString();
        downloadItems[id] = item;
        mainWindow.webContents.send('download-started', { id, name: fileName });
        item.on('updated', () => {
            const percent = Math.floor((item.getReceivedBytes() / item.getTotalBytes()) * 100);
            mainWindow.webContents.send('download-updated', { id, percent, state: item.isPaused() ? 'Duraklatıldı' : 'İndiriliyor' });
        });
        item.once('done', (e, state) => {
            mainWindow.webContents.send('download-done', { id, state });
            delete downloadItems[id];
        });
    });

    ipcMain.on('download-action', (e, { id, action }) => {
        const item = downloadItems[id];
        if (item) {
            if (action === 'pause') item.isPaused() ? item.resume() : item.pause();
            if (action === 'cancel') item.cancel();
        }
    });

    ipcMain.on('save-history', (e, data) => {
        let history = fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile)) : [];
        history.push(data);
        fs.writeFileSync(historyFile, JSON.stringify(history.slice(-300)));
    });

    ipcMain.handle('get-history', () => fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile)) : []);
    ipcMain.on('clear-all-data', () => { 
        if (fs.existsSync(historyFile)) fs.unlinkSync(historyFile); 
        session.defaultSession.clearStorageData(); 
    });
}

app.whenReady().then(createWindow);