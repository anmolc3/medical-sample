/* Online + Offline-first Database Layer:
   - Inside Electron desktop (.exe): persists atomically to userData JSON file via IPC
   - Inside Browser: persists to IndexedDB (vyntento_pharmacy_db) with localStorage fallback
   - Automatically scrubs legacy demo/mock records (v1 seed IDs) once when upgrading */
(function (global) {
  "use strict";

  const IDB_NAME = "vyntento_pharmacy_db";
  const IDB_STORE = "app_state";
  const IDB_KEY = "root";
  const LS_FALLBACK_KEY = "vyntento_pharmacy_db_v2";

  const DEMO_MED_IDS = new Set(["med-001", "med-002", "med-003", "med-004", "med-005", "med-006", "med-007", "med-008"]);
  const DEMO_BILL_IDS = new Set(["bill-1001", "bill-1002", "bill-1003"]);
  const DEMO_PUR_IDS = new Set(["pur-1", "pur-2"]);
  const DEMO_PARTY_IDS = new Set(["party-1", "party-2", "party-3"]);

  function scrubLegacyMockData(data) {
    if (!data || data.schemaVersion >= 2) return { data, changed: false };
    let changed = true;
    data.schemaVersion = 2;
    delete data.license;

    if (data.store) {
      if (data.store.storeName === "Your Medical Store") data.store.storeName = "";
      if (data.store.ownerName === "Registered Proprietor") data.store.ownerName = "";
      if (data.store.gstin === "09XXXXX0000X1Z5") data.store.gstin = "";
      if ((data.store.dlNumber || "").includes("DEMO-0000")) data.store.dlNumber = "";
      if (data.store.address === "Shastri Nagar, Meerut, Uttar Pradesh") data.store.address = "";
      if (data.store.invoicePrefix === "VYN") data.store.invoicePrefix = "INV";
      if (data.store.mockSyncMode === true && !data.store.syncEndpointUrl) data.store.mockSyncMode = false;
    }

    // Remove legacy sample rows only (preserves any real entries added by the user)
    data.medicines = (data.medicines || []).filter((m) => !DEMO_MED_IDS.has(m.id));
    data.bills = (data.bills || []).filter((b) => !DEMO_BILL_IDS.has(b.id));
    data.purchases = (data.purchases || []).filter((p) => !DEMO_PUR_IDS.has(p.id));
    data.parties = (data.parties || []).filter((p) => !DEMO_PARTY_IDS.has(p.id));

    if (!data.bills.length && data.store && Number(data.store.nextBillSeq) > 1001) {
      data.store.nextBillSeq = 1001;
    }
    if (data.sync && Array.isArray(data.sync.queue)) {
      data.sync.queue = data.sync.queue.filter((q) => !/^bill:VYN-100[1-3]$/.test(q.reason || ""));
    }
    return { data, changed };
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet() {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSet(value) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const req = tx.objectStore(IDB_STORE).put(value, IDB_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async function load() {
    // 1. Electron desktop store
    if (global.vyntentoDesktop && global.vyntentoDesktop.isDesktop) {
      const raw = await global.vyntentoDesktop.dbLoad();
      if (raw && raw.medicines) {
        const { data, changed } = scrubLegacyMockData(raw);
        if (changed) await global.vyntentoDesktop.dbSave(data);
        return data;
      }
      const clean = global.VyntentoSeed.getCleanData();
      await global.vyntentoDesktop.dbSave(clean);
      return clean;
    }

    // 2. Browser IndexedDB
    try {
      const raw = await idbGet();
      if (raw && raw.medicines) {
        const { data, changed } = scrubLegacyMockData(raw);
        if (changed) await save(data);
        return data;
      }
    } catch {}

    // 3. localStorage fallback
    try {
      const raw = global.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.medicines) {
          const { data, changed } = scrubLegacyMockData(parsed);
          if (changed) await save(data);
          return data;
        }
      }
    } catch {}

    // 4. Clean first-run data
    const clean = global.VyntentoSeed.getCleanData();
    await save(clean);
    return clean;
  }

  async function save(data) {
    data.updatedAt = new Date().toISOString();
    if (global.vyntentoDesktop && global.vyntentoDesktop.isDesktop) {
      await global.vyntentoDesktop.dbSave(data);
      return { ok: true, engine: "Desktop File DB" };
    }
    try {
      await idbSet(data);
      return { ok: true, engine: "IndexedDB (Offline)" };
    } catch {
      global.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
      return { ok: true, engine: "localStorage (Offline)" };
    }
  }

  async function resetToSeed() {
    const clean = global.VyntentoSeed.getCleanData();
    await save(clean);
    return clean;
  }

  async function getInfo() {
    if (global.vyntentoDesktop && global.vyntentoDesktop.isDesktop) {
      return await global.vyntentoDesktop.dbInfo();
    }
    return {
      engine: global.indexedDB ? "Browser IndexedDB (Offline-first)" : "localStorage (Offline)",
      path: `${IDB_NAME} / ${IDB_STORE}`,
      exists: true,
      version: "2.0.0",
    };
  }

  async function exportTextFile(filename, content, mimeType, filters) {
    if (global.vyntentoDesktop && global.vyntentoDesktop.isDesktop) {
      return await global.vyntentoDesktop.exportFile({ filename, content, filters });
    }
    const blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    return { ok: true, filePath: filename };
  }

  global.VyntentoDB = { load, save, resetToSeed, getInfo, exportTextFile };
})(window);
