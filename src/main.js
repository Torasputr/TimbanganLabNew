// src/main.js
const { BrowserWindow, app, ipcMain } = require("electron");
const path = require("path");
const { spawn, execSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

let flaskProcess;
let mainWindow;

const LICENSE_SECRET = "TW-2025-SoftTimbangan-Secret-01";
// Storage target: 'userData' (default) or 'resources'
const LICENSE_STORAGE = 'resources';

function getLicensePath() {
  if (LICENSE_STORAGE === 'resources') {
    // In packaged app, place next to app.asar under resourcesPath
    if (app.isPackaged) return path.join(process.resourcesPath, 'license.json');
    // In dev, put at repo root (one level up from src)
    return path.join(__dirname, '..', 'license.json');
  }
  // Default: per-user writable data directory
  return path.join(app.getPath('userData'), 'license.json');
}

function getMachineId() {
  let id = "";
  try {
    if (process.platform === "win32") {
      const out = execSync(
        'reg query HKLM\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid',
        { encoding: "utf8" }
      );
      const match = out.match(/MachineGuid\s+REG_SZ\s+([\w-]+)/i);
      if (match && match[1]) id = match[1].trim();
    }
  } catch (_) {}
  if (!id) {
    try {
      id = `${os.hostname()}-${os.userInfo().username}`;
    } catch (_) {
      id = os.hostname();
    }
  }
  return id;
}

function computeKey(machineId) {
  const h = crypto
    .createHmac("sha256", LICENSE_SECRET)
    .update(machineId)
    .digest("hex");
  return `TW-${h.substring(0, 32).match(/.{1,4}/g).join("-")}`;
}

function readLicense() {
  try {
    const p = getLicensePath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    }
  } catch (e) {
    console.error("Read license failed:", e);
  }
  return null;
}

function writeLicense(data) {
  try {
    const p = getLicensePath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
    return true;
  } catch (e) {
    console.error("Write license failed:", e);
    return false;
  }
}

function isActivated() {
  const lic = readLicense();
  if (!lic || !lic.key || !lic.machineId) return false;
  const expected = computeKey(lic.machineId);
  return lic.key === expected;
}

function ensureFlaskRunning() {
  if (flaskProcess) return;
  const flaskPath = path.join(
    process.resourcesPath, // saat build
    "backend2",
    "flask_backend.exe"
  );
  try {
    flaskProcess = spawn(flaskPath, [], { cwd: path.dirname(flaskPath) });
    flaskProcess.stdout.on("data", (data) => {
      console.log(`[Flask] ${data}`);
    });
    flaskProcess.stderr.on("data", (data) => {
      console.error(`[Flask ERR] ${data}`);
    });
    flaskProcess.on("close", (code) => {
      console.log(`[Flask] exited with code ${code}`);
      flaskProcess = null;
    });
  } catch (err) {
    console.error("Gagal menjalankan Flask backend:", err);
  }
}

function stopFlask() {
  if (!flaskProcess) return;
  try {
    const pid = flaskProcess.pid;
    if (process.platform === "win32") {
      try {
        execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore" });
      } catch (_) {
        // Fallback: try by image name if PID kill fails
        try { execSync("taskkill /IM flask_backend.exe /F", { stdio: "ignore" }); } catch (_) {}
      }
    } else {
      // Best effort on POSIX: kill the process
      try { process.kill(-pid, "SIGTERM"); } catch (_) {
        try { process.kill(pid, "SIGTERM"); } catch (_) {}
      }
    }
  } catch (e) {
    console.error("Failed to stop Flask process:", e);
  } finally {
    try { flaskProcess.kill(); } catch (_) {}
    flaskProcess = null;
  }
}

function createWindow(initialPage) {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const toLoad = initialPage || path.join(__dirname, "pages/home/index.html");
  mainWindow.loadFile(toLoad);
}

app.whenReady().then(() => {
  const activated = isActivated();
  const page = activated
    ? path.join(__dirname, "pages/home/index.html")
    : path.join(__dirname, "pages/license/index.html");

  if (activated) ensureFlaskRunning();
  createWindow(page);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    stopFlask();
    app.quit();
  }
});

ipcMain.on("exit-app", () => {
  stopFlask();
  app.quit();
});

// Extra safety: stop backend on quit paths
app.on("before-quit", () => stopFlask());
app.on("will-quit", () => stopFlask());
app.on("quit", () => stopFlask());
process.on("exit", () => stopFlask());
process.on("SIGINT", () => { stopFlask(); process.exit(0); });
process.on("SIGTERM", () => { stopFlask(); process.exit(0); });

// Activation IPC
ipcMain.handle("activation:getMachineId", () => {
  return getMachineId();
});

ipcMain.handle("activation:submitKey", (_evt, keyInput) => {
  try {
    const machineId = getMachineId();
    const expected = computeKey(machineId);
    const ok = typeof keyInput === "string" && keyInput.trim() === expected;
    if (ok) {
      const lic = { machineId, key: expected, activatedAt: new Date().toISOString() };
      writeLicense(lic);
      ensureFlaskRunning();
      return { ok: true, message: "License activated." };
    }
    return { ok: false, message: "Invalid license key." };
  } catch (e) {
    console.error("Activation error:", e);
    return { ok: false, message: "Activation failed." };
  }
});

// Printing: silent print to default printer
ipcMain.handle("print:listPrinters", async (evt) => {
  const wc = evt && evt.sender ? evt.sender : (mainWindow && mainWindow.webContents);
  if (!wc) return [];
  try {
    const list = await wc.getPrintersAsync();
    return list || [];
  } catch (e) {
    return [];
  }
});

ipcMain.handle("print:silent", async (evt, opts) => {
  try {
    const wc = evt && evt.sender ? evt.sender : (mainWindow && mainWindow.webContents);
    if (!wc) return { ok: false, message: "No webContents to print" };

    let deviceNameReq = (opts && typeof opts.deviceName === 'string') ? opts.deviceName : '';

    // Resolve printer name robustly
    let resolvedDeviceName = '';
    let printers = [];
    try { printers = await wc.getPrintersAsync(); } catch (_) { printers = []; }
    if (deviceNameReq) {
      const target = deviceNameReq.trim();
      // exact match by name
      let match = printers.find(p => p.name === target);
      // exact match by displayName
      if (!match) match = printers.find(p => (p.displayName || '') === target);
      // case-insensitive exact
      if (!match) match = printers.find(p => (p.name || '').toLowerCase() === target.toLowerCase());
      if (!match) match = printers.find(p => (p.displayName || '').toLowerCase() === target.toLowerCase());
      // partial contains (case-insensitive)
      if (!match) match = printers.find(p => (p.name || '').toLowerCase().includes(target.toLowerCase()));
      if (!match) match = printers.find(p => (p.displayName || '').toLowerCase().includes(target.toLowerCase()));
      if (match) resolvedDeviceName = match.name;
    }
    if (!resolvedDeviceName) {
      // fallback to default
      const def = printers.find(p => p.isDefault);
      if (def) resolvedDeviceName = def.name;
      else if (printers.length) resolvedDeviceName = printers[0].name;
    }

    const options = Object.assign(
      {
        silent: true,
        printBackground: true,
        deviceName: resolvedDeviceName,
        landscape: false, // we lock portrait via CSS; keep Chromium in portrait
        // Force label page setup in case driver ignores CSS @page
        pageSize: { width: 50000, height: 75000 }, // microns => 50mm x 75mm portrait
        margins: { marginType: 'none' },
        dpi: { horizontal: 203, vertical: 203 }, // common 203 DPI label printers
        copies: 1,
      },
      opts || {}
    );

    return await new Promise((resolve) => {
      wc.print(options, (success, failureReason) => {
        if (success) resolve({ ok: true, deviceName: options.deviceName || '', requested: deviceNameReq });
        else resolve({ ok: false, deviceName: options.deviceName || '', requested: deviceNameReq, printers, message: failureReason || "Print failed" });
      });
    });
  } catch (e) {
    return { ok: false, message: String(e) };
  }
});
