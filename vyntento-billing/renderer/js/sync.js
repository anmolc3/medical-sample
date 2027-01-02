/* Unified Online + Offline Auto-Sync Engine + Retry Queue
   Always enabled — works online (auto-syncs every hour + Sync Now) and seamlessly offline without internet. */
(function (global) {
  "use strict";

  const HOUR_MS = 60 * 60 * 1000;
  let timer = null;
  let isSyncing = false;
  let onStatusChange = null;
  let getStateFn = null;
  let persistFn = null;

  function formatTime(iso) {
    if (!iso) return "Never";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function buildPayload(state) {
    return {
      storeWebsite: state.store.storeWebsiteUrl,
      syncedAt: new Date().toISOString(),
      medicines: (state.medicines || []).map((m) => ({
        id: m.id,
        name: m.name,
        salt: m.salt,
        batch: m.batch,
        expiry: m.expiry,
        mrp: Number(m.mrp) || 0,
        saleRate: Number(m.saleRate) || 0,
        gstPercent: Number(m.gstPercent) || 0,
        qty: Number(m.stock) || 0,
        inStock: (Number(m.stock) || 0) > 0,
        lastSyncedAt: new Date().toISOString(),
      })),
    };
  }

  function emit() {
    if (onStatusChange && getStateFn) onStatusChange(getStatusSummary(getStateFn()));
  }

  function enqueue(state, reason) {
    if (!state.sync) state.sync = { lastSyncedAt: null, lastStatus: "Offline ✓", queue: [] };
    state.sync.queue.push({
      id: "sq-" + Date.now().toString(36),
      reason: reason || "stock_update",
      createdAt: new Date().toISOString(),
    });
    if (state.sync.queue.length > 200) state.sync.queue = state.sync.queue.slice(-200);
    emit();
  }

  function getStatusSummary(state) {
    const sync = (state && state.sync) || { lastSyncedAt: null, lastStatus: "Offline ✓", queue: [] };
    const online = typeof navigator !== "undefined" ? navigator.onLine : true;
    const queued = (sync.queue || []).length;
    const hasEndpoint = Boolean(state && state.store && (state.store.syncEndpointUrl || "").trim());

    if (isSyncing) {
      return { code: "syncing", label: "Syncing...", detail: "Syncing live stock to website", queued, online, lastSyncedAt: sync.lastSyncedAt };
    }
    if (!online) {
      return { code: "offline", label: "Offline Mode", detail: queued ? `${queued} saved locally • auto-syncs when online` : "Working safely without internet", queued, online, lastSyncedAt: sync.lastSyncedAt };
    }
    if (!hasEndpoint) {
      return { code: "offline", label: "Online • Local", detail: queued ? `${queued} update(s) ready (set Sync API in Settings)` : "Add Sync API URL in Settings for live push", queued, online, lastSyncedAt: sync.lastSyncedAt };
    }
    if (sync.lastSyncedAt) {
      return {
        code: "synced",
        label: `Synced ✓ ${formatTime(sync.lastSyncedAt)}`,
        detail: queued ? `${queued} pending update(s)` : "Online • Auto-sync active",
        queued,
        online,
        lastSyncedAt: sync.lastSyncedAt,
      };
    }
    return { code: "synced", label: "Online Ready", detail: queued ? `${queued} queued to push` : "Ready to sync with website", queued, online, lastSyncedAt: null };
  }

  async function pushToServer(state, payload) {
    const endpoint = (state.store.syncEndpointUrl || "").trim();
    if (!endpoint) {
      return { ok: false, unconfigured: true, message: "No Sync API Endpoint configured yet. Add your endpoint URL in Settings → Website Sync API." };
    }
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, mode: "live", pushed: payload.medicines.length };
  }

  async function syncNow({ manual = false } = {}) {
    if (!getStateFn || isSyncing) return { ok: false, skipped: true };
    const state = getStateFn();
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      emit();
      return { ok: false, offline: true, message: "No internet — working in Offline Mode. Updates stay queued." };
    }
    if (!(state.store.syncEndpointUrl || "").trim()) {
      emit();
      return { ok: false, unconfigured: true, message: "Set your Sync API Endpoint URL in Settings to enable live website sync." };
    }

    isSyncing = true;
    emit();
    try {
      const payload = buildPayload(state);
      const res = await pushToServer(state, payload);
      state.sync.lastSyncedAt = payload.syncedAt;
      state.sync.lastStatus = "Synced ✓";
      state.sync.queue = [];
      if (persistFn) await persistFn();
      isSyncing = false;
      emit();
      return { ok: true, manual, pushed: res.pushed, mode: res.mode, syncedAt: payload.syncedAt };
    } catch (err) {
      isSyncing = false;
      state.sync.lastStatus = "Retry Pending";
      if (persistFn) await persistFn();
      emit();
      return { ok: false, error: err.message };
    }
  }

  function start({ getState, persist, onChange }) {
    getStateFn = getState;
    persistFn = persist;
    onStatusChange = onChange;
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      syncNow({ manual: false });
    }, HOUR_MS);

    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        emit();
        const s = getStateFn();
        if (s && s.sync && s.sync.queue && s.sync.queue.length > 0 && (s.store.syncEndpointUrl || "").trim()) {
          syncNow({ manual: false });
        }
      });
      window.addEventListener("offline", () => emit());
    }
    emit();
  }

  global.VyntentoSync = { start, syncNow, enqueue, getStatusSummary, formatTime, buildPayload };
})(window);
