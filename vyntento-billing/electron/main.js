const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");

const DB_FILE = () => path.join(app.getPath("userData"), "vyntento-pharmacy-db.json");
const APP_ICON = () => path.join(__dirname, "..", "assets", "vyntento-icon.ico");

let mainWindow = null;

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch (err) {
    console.error("Failed to read JSON:", filePath, err);
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, filePath);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: "Vyntento Pharmacy Billing",
    icon: APP_ICON(),
    backgroundColor: "#f6f4ec",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));

  // Open external links (vyntento.site / WhatsApp / mailto) in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:|mailto:)/i.test(url)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });
}

// --- IPC Handlers (Offline Local DB, Export, Print, External Links) ---
ipcMain.handle("vyntento:db-load", async () => {
  return readJsonSafe(DB_FILE(), null);
});

ipcMain.handle("vyntento:db-save", async (_event, payload) => {
  writeJsonAtomic(DB_FILE(), payload);
  return { ok: true, path: DB_FILE(), savedAt: new Date().toISOString() };
});

ipcMain.handle("vyntento:db-info", async () => {
  const file = DB_FILE();
  return {
    engine: "Electron Local JSON Store (offline atomic writes)",
    path: file,
    exists: fs.existsSync(file),
    version: app.getVersion(),
  };
});

ipcMain.handle("vyntento:export-file", async (_event, { filename, content, filters }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    defaultPath: filename,
    filters: filters || [{ name: "All Files", extensions: ["*"] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.writeFileSync(res.filePath, content, "utf-8");
  return { ok: true, filePath: res.filePath };
});

ipcMain.handle("vyntento:print-current", async () => {
  if (!mainWindow) return { ok: false };
  return await new Promise((resolve) => {
    mainWindow.webContents.print({ silent: false, printBackground: true }, (success, reason) => {
      resolve({ ok: success, reason: reason || "" });
    });
  });
});

ipcMain.handle("vyntento:open-external", async (_event, url) => {
  if (/^(https?:|mailto:)/i.test(url)) {
    await shell.openExternal(url);
    return { ok: true };
  }
  return { ok: false };
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
