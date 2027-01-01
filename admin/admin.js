(() => {
  "use strict";

  // --- Client-side Admin Authentication Gate ---
  const AUTH_KEY = "yp_admin_auth_v1";
  const SESSION_KEY = "yp_admin_session_v1";
  const DEFAULT_AUTH = {
    id: "admin",
    hash: "9a1a63bb52d0000c17181e00b3d81e60a7aed9f1c9d39c51e249a8f4842fd291", // SHA-256 of default demo password
  };

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Minimal pure-JS SHA-256 fallback for insecure file:// contexts
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const rrot = (v, n) => (v >>> n) | (v << (32 - n));
    const bytes = Array.from(new TextEncoder().encode(str));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i * 8)) & 0xff);
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    for (let i = 0; i < bytes.length; i += 64) {
      const W = new Array(64);
      for (let t = 0; t < 16; t++) {
        W[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rrot(W[t - 15], 7) ^ rrot(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = rrot(W[t - 2], 17) ^ rrot(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0; d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H = H.map((v, idx) => (v + [a, b, c, d, e, f, g, h][idx]) | 0);
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function loadAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id && parsed.hash) return parsed;
      }
    } catch {}
    return DEFAULT_AUTH;
  }

  function showAdminShell(unlocked) {
    const gate = document.getElementById("login-gate");
    const layout = document.getElementById("admin-layout");
    if (unlocked) {
      gate.classList.add("hidden");
      layout.classList.remove("locked");
    } else {
      gate.classList.remove("hidden");
      layout.classList.add("locked");
    }
  }

  const isAuthed = (() => {
    try { return sessionStorage.getItem(SESSION_KEY) === "1"; } catch { return false; }
  })();
  showAdminShell(isAuthed);

  const loginForm = document.getElementById("login-form");
  const loginErr = document.getElementById("login-error");
  const loginEye = document.getElementById("login-eye");
  const loginPw = document.getElementById("login-pw");

  loginEye.addEventListener("click", () => {
    loginPw.type = loginPw.type === "password" ? "text" : "password";
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginErr.classList.remove("show");
    const id = document.getElementById("login-id").value.trim();
    const pw = loginPw.value;
    const creds = loadAuth();
    const hash = await sha256Hex(pw);
    if (id === creds.id && hash === creds.hash) {
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch {}
      loginPw.value = "";
      showAdminShell(true);
      const idInput = document.getElementById("auth-new-id");
      if (idInput) idInput.value = creds.id;
    } else {
      loginErr.classList.add("show");
    }
  });

  // --- Session Change Log (shown before logout) ---
  const CHANGELOG_KEY = "yp_admin_changelog_v1";
  function loadChangeLog() {
    try {
      const raw = sessionStorage.getItem(CHANGELOG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function saveChangeLog(list) {
    try { sessionStorage.setItem(CHANGELOG_KEY, JSON.stringify(list.slice(-60))); } catch {}
  }
  function recordChange(label) {
    const list = loadChangeLog();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    list.push({ label, time });
    saveChangeLog(list);
  }
  function clearChangeLog() {
    try { sessionStorage.removeItem(CHANGELOG_KEY); } catch {}
  }

  const logoutModal = document.getElementById("logout-modal");
  function openLogoutModal() {
    const list = loadChangeLog();
    const countEl = document.getElementById("logout-change-count");
    const descEl = document.getElementById("logout-desc");
    const ul = document.getElementById("logout-changes-list");
    const saveNote = document.getElementById("logout-save-note");
    const saveBtn = document.getElementById("logout-modal-confirm");
    const discardBtn = document.getElementById("logout-modal-discard");

    countEl.textContent = `${list.length} ${list.length === 1 ? "change" : "changes"}`;
    if (list.length === 0) {
      descEl.textContent = "No changes were made in this session. Are you sure you want to log out?";
      ul.innerHTML = `<li style="color:var(--muted);text-align:center;padding:6px 0;">All data is already up to date.</li>`;
      saveNote.style.display = "none";
      saveBtn.style.display = "none";
      discardBtn.textContent = "Yes, Log Out";
    } else {
      descEl.textContent = "Save all changes from this session before logging out:";
      ul.innerHTML = list
        .slice()
        .reverse()
        .map(
          (item) =>
            `<li style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;background:#FFFFFF;border-radius:10px;padding:8px 10px;">` +
            `<span style="display:flex;align-items:flex-start;gap:7px;font-weight:600;color:var(--ink);">` +
            `<span style="color:var(--navy);font-weight:800;">•</span><span>${esc(item.label)}</span></span>` +
            `<span style="color:var(--subtle);font-size:11px;white-space:nowrap;flex-shrink:0;">${esc(item.time)}</span>` +
            `</li>`
        )
        .join("");
      saveNote.style.display = "block";
      saveBtn.style.display = "inline-flex";
      discardBtn.textContent = "Log Out";
    }
    logoutModal.classList.add("open");
    (list.length ? saveBtn : discardBtn).focus();
  }
  function closeLogoutModal() {
    logoutModal.classList.remove("open");
  }
  function doLogout(saveAll) {
    if (saveAll && typeof S !== "undefined") {
      state = S.saveData(state);
    }
    clearChangeLog();
    closeLogoutModal();
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
    showAdminShell(false);
    document.getElementById("login-id").focus();
    if (saveAll) toast("All changes saved. Logged out safely.");
  }
  document.getElementById("btn-logout").addEventListener("click", openLogoutModal);
  document.getElementById("btn-logout-top").addEventListener("click", openLogoutModal);
  document.getElementById("logout-modal-close").addEventListener("click", closeLogoutModal);
  document.getElementById("logout-modal-cancel").addEventListener("click", closeLogoutModal);
  document.getElementById("logout-modal-discard").addEventListener("click", () => doLogout(false));
  document.getElementById("logout-modal-confirm").addEventListener("click", () => doLogout(true));
  logoutModal.addEventListener("click", (e) => { if (e.target === logoutModal) closeLogoutModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && logoutModal.classList.contains("open")) closeLogoutModal();
  });

  const authForm = document.getElementById("auth-form");
  if (authForm) {
    document.getElementById("auth-new-id").value = loadAuth().id;
    authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const curPw = document.getElementById("auth-cur-pw").value;
      const newId = document.getElementById("auth-new-id").value.trim();
      const newPw = document.getElementById("auth-new-pw").value;
      const confPw = document.getElementById("auth-confirm-pw").value;
      const creds = loadAuth();
      const curHash = await sha256Hex(curPw);
      if (curHash !== creds.hash) {
        toast("Current password is incorrect.");
        return;
      }
      if (!newId) {
        toast("Admin ID cannot be empty.");
        return;
      }
      if (newPw.length < 6) {
        toast("New password must be at least 6 characters.");
        return;
      }
      if (newPw !== confPw) {
        toast("New passwords do not match.");
        return;
      }
      const newHash = await sha256Hex(newPw);
      localStorage.setItem(AUTH_KEY, JSON.stringify({ id: newId, hash: newHash }));
      recordChange(`Updated admin credentials (ID: ${newId})`);
      authForm.reset();
      document.getElementById("auth-new-id").value = newId;
      toast("Admin ID & password updated!");
    });
  }

  const S = window.YPStore;
  let state = S.loadData();
  const selectedIds = new Set();

  // Excel import working state
  let wb = null;
  let rawRows = [];
  let rawHeaders = [];
  const TARGET_FIELDS = [
    { key: "brand", label: "Brand Name *", aliases: ["brand", "brand name", "medicine", "medicine name", "product", "product name", "item", "item name", "name"] },
    { key: "salt", label: "Generic / Salt Composition", aliases: ["salt", "generic", "composition", "generic / salt", "generic / salt composition", "molecule", "formula", "salt composition"] },
    { key: "manufacturer", label: "Manufacturer Name", aliases: ["manufacturer", "manufacturer name", "company", "mkt", "marketer", "mfr", "make"] },
    { key: "category", label: "Category", aliases: ["category", "cat", "group", "type", "department"] },
    { key: "packSize", label: "Pack Size", aliases: ["pack", "pack size", "packing", "unit", "size", "uom"] },
    { key: "ptr", label: "PTR (Purchase Rate)", aliases: ["ptr", "ptr (purchase)", "purchase rate", "price to retailer", "rate", "cost", "pts"] },
    { key: "ptc", label: "PTC (Sale Rate)", aliases: ["ptc", "ptc (sale rate)", "sale rate", "selling price", "price to consumer", "price", "sp"] },
    { key: "mrp", label: "MRP", aliases: ["mrp", "max retail price", "maximum retail price", "list price"] },
    { key: "stock", label: "Stock Status / Qty", aliases: ["stock", "status", "stock status", "availability", "qty", "quantity", "available"] },
  ];
  let colMap = {};

  function toast(msg) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Resolve root-relative asset paths when running inside /admin/
  function assetUrl(p) {
    if (!p) return "../images/products/gen-prod-001.jpg";
    if (/^(data:|https?:|\/|\.\.\/)/i.test(p)) return p;
    return "../" + p;
  }

  function persist(msg, changeLabel) {
    state = S.saveData(state);
    if (changeLabel || msg) recordChange(changeLabel || msg);
    renderAll();
    if (msg) toast(msg);
  }

  // Tab Navigation
  const TAB_TITLES = {
    dashboard: ["Dashboard", "Live overview of your UP FSDA Circular FSDA/OC/2026-27/3208 disclosure status."],
    medicines: ["Medicines & Stock", "Add, edit, delete, or update weekly availability & PTR/PTC rates."],
    import: ["Excel Import / Export", "Upload .xlsx, .xls, or .csv stock sheets with smart column mapping."],
    profile: ["Pharmacy & Licence", "Update firm name, proprietor, Form 20/21 licences, address & pharmacist photo."],
    qr: ["Counter QR & Print", "Generate & download a scannable static QR code for your billing counter."],
  };

  function switchTab(tab) {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
    const [title, sub] = TAB_TITLES[tab] || ["Admin Panel", ""];
    document.getElementById("page-title").textContent = title;
    document.getElementById("page-sub").textContent = sub;
    if (tab === "qr") renderQrPanel();
  }

  document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.goto)));

  // Populate category selects
  function fillCategorySelects() {
    const cats = Array.from(new Set([...S.CATEGORIES, ...state.medicines.map((m) => m.category).filter(Boolean)]));
    const filter = document.getElementById("med-cat-filter");
    const prev = filter.value;
    filter.innerHTML = `<option value="All">All Categories (${cats.length})</option>` + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    if (cats.includes(prev)) filter.value = prev;

    const modalCat = document.getElementById("m-category");
    modalCat.innerHTML = cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  }

  // Dashboard Rendering
  function renderDashboard() {
    const meds = state.medicines;
    const p = state.profile;
    document.getElementById("sb-firm").textContent = p.firmName || "Your Pharmacy";

    const inStock = meds.filter((m) => m.stock === "In Stock").length;
    const limited = meds.filter((m) => m.stock === "Limited").length;
    const out = meds.filter((m) => m.stock === "Out of Stock").length;
    const catCount = new Set(meds.map((m) => m.category).filter(Boolean)).size;

    document.getElementById("kpi-total").textContent = String(meds.length);
    document.getElementById("kpi-cats").textContent = `${catCount} ${catCount === 1 ? "category" : "categories"}`;
    document.getElementById("kpi-in").textContent = String(inStock);
    document.getElementById("kpi-limited").textContent = `${limited} limited · ${out} out`;
    document.getElementById("kpi-updated").textContent = S.formatDateDisplay(p.lastUpdated);

    const age = S.daysSince(p.lastUpdated);
    const ageEl = document.getElementById("kpi-updated-age");
    if (age <= 0) ageEl.textContent = "Updated today (Compliant)";
    else if (age <= 7) ageEl.textContent = `${age}d ago (Within weekly rule)`;
    else ageEl.textContent = `${age}d ago — Refresh needed!`;

    const checks = [
      {
        ok: Boolean(p.firmName && p.firmName.trim().length > 2),
        title: "Registered Firm Name",
        desc: p.firmName || "Missing — enter exact firm name from drug licence",
      },
      {
        ok: Boolean(p.form20 && p.form21 && !p.form20.includes("DEMO") && !p.form21.includes("DEMO")),
        title: "Live Form 20 & Form 21 Licence Numbers",
        desc: p.form20 && p.form21 ? `${p.form20} / ${p.form21}${p.form20.includes("DEMO") ? " (Still demo placeholder)" : ""}` : "Missing licence numbers",
      },
      {
        ok: Boolean(p.licenceHolder && !p.licenceHolder.includes("Demo")),
        title: "Licence Holder / Proprietor Name",
        desc: p.licenceHolder || "Missing proprietor or partner name",
      },
      {
        ok: Boolean(p.address && !p.address.includes("Demo")),
        title: "Exact Premises Address",
        desc: p.address || "Missing exact licensed address",
      },
      {
        ok: Boolean(p.pharmacistName && p.pharmacistReg && !p.pharmacistReg.includes("DEMO")),
        title: "Appointed Pharmacist & Reg. No.",
        desc: `${p.pharmacistName} · ${p.pharmacistReg}`,
      },
      {
        ok: !p.pharmacistPhotoIsDemo && Boolean(p.pharmacistPhoto),
        title: "Real Recent Pharmacist Photograph",
        desc: p.pharmacistPhotoIsDemo ? "Currently using demo portrait — upload a real photo in Pharmacy & Licence" : "Custom pharmacist photo uploaded",
      },
      {
        ok: meds.length > 0 && age <= 7,
        title: "Weekly Stock Updated (≤ 7 days)",
        desc: `${meds.length} medicines listed · Last updated ${S.formatDateDisplay(p.lastUpdated)}`,
      },
      {
        ok: meds.length > 0 && meds.every((m) => Number(m.ptr) >= 0 && Number(m.ptc) >= 0 && m.salt && m.manufacturer),
        title: "Hospital PTR / PTC & Salt Columns Complete",
        desc: meds.every((m) => m.salt && m.manufacturer) ? "Every medicine has generic/salt, manufacturer, PTR & PTC" : "Some rows missing salt or manufacturer",
      },
    ];

    const passed = checks.filter((c) => c.ok).length;
    document.getElementById("kpi-score").textContent = `${passed}/${checks.length}`;
    document.getElementById("kpi-score-sub").textContent = passed === checks.length ? "Ready for inspection!" : `${checks.length - passed} item(s) to replace before live`;

    document.getElementById("compliance-checklist").innerHTML = checks
      .map(
        (c) => `
      <div class="check-item">
        <div class="check-dot ${c.ok ? "check-ok" : "check-warn"}">${c.ok ? "✓" : "!"}</div>
        <div>
          <strong>${esc(c.title)}</strong>
          <span>${esc(c.desc)}</span>
        </div>
      </div>`
      )
      .join("");
  }

  // Medicines Table Rendering
  function getFilteredMedicines() {
    const q = (document.getElementById("med-search").value || "").trim().toLowerCase();
    const cat = document.getElementById("med-cat-filter").value;
    const st = document.getElementById("med-status-filter").value;
    return state.medicines.filter((m) => {
      if (cat !== "All" && m.category !== cat) return false;
      if (st !== "All" && m.stock !== st) return false;
      if (!q) return true;
      return `${m.brand} ${m.salt} ${m.manufacturer} ${m.category} ${m.packSize}`.toLowerCase().includes(q);
    });
  }

  function statusClass(st) {
    if (st === "In Stock") return "status-in";
    if (st === "Limited") return "status-limited";
    return "status-out";
  }

  function renderMedicines() {
    fillCategorySelects();
    const rows = getFilteredMedicines();
    const tbody = document.getElementById("med-tbody");
    const empty = document.getElementById("med-empty");

    tbody.innerHTML = rows
      .map(
        (m) => `
      <tr>
        <td><input type="checkbox" class="row-check" data-id="${esc(m.id)}" ${selectedIds.has(m.id) ? "checked" : ""} aria-label="Select ${esc(m.brand)}"></td>
        <td>
          <div class="med-cell">
            <img class="med-thumb" src="${esc(assetUrl(m.image))}" alt="" onerror="this.src='../images/products/gen-prod-001.jpg'">
            <div>
              <div style="font-weight:700;color:var(--ink);">${esc(m.brand)}</div>
              <div style="font-size:11px;font-weight:600;color:var(--sky);">${esc(m.category)}</div>
            </div>
          </div>
        </td>
        <td>${esc(m.salt)}</td>
        <td>${esc(m.manufacturer)}</td>
        <td style="white-space:nowrap;">${esc(m.packSize)}</td>
        <td class="num">${S.formatINR(m.ptr)}</td>
        <td class="num ptc">${S.formatINR(m.ptc)}</td>
        <td class="num" style="color:var(--subtle);">${S.formatINR(m.mrp)}</td>
        <td><button type="button" class="status-pill ${statusClass(m.stock)}" data-cycle="${esc(m.id)}" title="Click to change status">${esc(m.stock)}</button></td>
        <td style="text-align:right;white-space:nowrap;">
          <button type="button" class="icon-btn" data-edit="${esc(m.id)}" aria-label="Edit ${esc(m.brand)}" title="Edit">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
          </button>
          <button type="button" class="icon-btn del" data-del="${esc(m.id)}" aria-label="Delete ${esc(m.brand)}" title="Delete">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </td>
      </tr>`
      )
      .join("");

    empty.style.display = rows.length ? "none" : "block";
    document.getElementById("med-showing").textContent = `Showing ${rows.length} of ${state.medicines.length} medicines`;

    const bulkBar = document.getElementById("bulk-bar");
    bulkBar.style.display = selectedIds.size ? "flex" : "none";
    document.getElementById("bulk-count").textContent = `${selectedIds.size} selected`;
    document.getElementById("check-all").checked = rows.length > 0 && rows.every((m) => selectedIds.has(m.id));
  }

  document.getElementById("med-search").addEventListener("input", renderMedicines);
  document.getElementById("med-cat-filter").addEventListener("change", renderMedicines);
  document.getElementById("med-status-filter").addEventListener("change", renderMedicines);

  document.getElementById("check-all").addEventListener("change", (e) => {
    const rows = getFilteredMedicines();
    if (e.target.checked) rows.forEach((m) => selectedIds.add(m.id));
    else rows.forEach((m) => selectedIds.delete(m.id));
    renderMedicines();
  });

  document.getElementById("med-tbody").addEventListener("click", (e) => {
    const cycleBtn = e.target.closest("[data-cycle]");
    if (cycleBtn) {
      const m = state.medicines.find((x) => x.id === cycleBtn.dataset.cycle);
      if (!m) return;
      const order = S.STOCK_STATUSES;
      m.stock = order[(order.indexOf(m.stock) + 1) % order.length];
      state.profile.lastUpdated = S.todayISO();
      persist(`${m.brand} → ${m.stock}`);
      return;
    }
    const editBtn = e.target.closest("[data-edit]");
    if (editBtn) {
      const m = state.medicines.find((x) => x.id === editBtn.dataset.edit);
      if (m) openMedModal(m);
      return;
    }
    const delBtn = e.target.closest("[data-del]");
    if (delBtn) {
      const id = delBtn.dataset.del;
      const m = state.medicines.find((x) => x.id === id);
      if (!m || !confirm(`Delete "${m.brand}" from the weekly stock list?`)) return;
      state.medicines = state.medicines.filter((x) => x.id !== id);
      selectedIds.delete(id);
      state.profile.lastUpdated = S.todayISO();
      persist(`Deleted ${m.brand}`);
    }
  });

  document.getElementById("med-tbody").addEventListener("change", (e) => {
    const chk = e.target.closest(".row-check");
    if (!chk) return;
    if (chk.checked) selectedIds.add(chk.dataset.id);
    else selectedIds.delete(chk.dataset.id);
    renderMedicines();
  });

  document.getElementById("bulk-instock").addEventListener("click", () => {
    state.medicines.forEach((m) => {
      if (selectedIds.has(m.id)) m.stock = "In Stock";
    });
    selectedIds.clear();
    state.profile.lastUpdated = S.todayISO();
    persist("Selected medicines marked In Stock");
  });

  document.getElementById("bulk-delete").addEventListener("click", () => {
    if (!confirm(`Delete ${selectedIds.size} selected medicine(s)?`)) return;
    state.medicines = state.medicines.filter((m) => !selectedIds.has(m.id));
    const n = selectedIds.size;
    selectedIds.clear();
    state.profile.lastUpdated = S.todayISO();
    persist(`Deleted ${n} medicine(s)`);
  });

  document.getElementById("btn-reset-demo").addEventListener("click", () => {
    if (!confirm("Reset all medicines and pharmacy details back to the 28 demo records?")) return;
    selectedIds.clear();
    state = S.resetData();
    recordChange("Reset to 28 demo medicines & default profile");
    renderAll();
    toast("Reset to 28 demo records");
  });

  document.getElementById("btn-clear-all").addEventListener("click", () => {
    if (!confirm("Remove ALL medicines from the list? You can re-import from Excel anytime.")) return;
    selectedIds.clear();
    state.medicines = [];
    persist("Cleared all medicines");
  });

  const verifyModal = document.getElementById("verify-modal");
  function openVerifyModal() {
    document.getElementById("verify-prev-date").textContent = S.formatDateDisplay(state.profile.lastUpdated);
    document.getElementById("verify-new-date").textContent = S.formatDateDisplay(S.todayISO());
    document.getElementById("verify-med-count").textContent = `${state.medicines.length} medicine(s)`;
    verifyModal.classList.add("open");
    document.getElementById("verify-modal-confirm").focus();
  }
  function closeVerifyModal() {
    verifyModal.classList.remove("open");
  }

  document.getElementById("btn-verify-today").addEventListener("click", openVerifyModal);
  document.getElementById("verify-modal-close").addEventListener("click", closeVerifyModal);
  document.getElementById("verify-modal-cancel").addEventListener("click", closeVerifyModal);
  verifyModal.addEventListener("click", (e) => { if (e.target === verifyModal) closeVerifyModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && verifyModal.classList.contains("open")) closeVerifyModal();
  });
  document.getElementById("verify-modal-confirm").addEventListener("click", () => {
    state.profile.lastUpdated = S.todayISO();
    closeVerifyModal();
    persist(`Weekly stock stamped updated: ${S.formatDateDisplay(state.profile.lastUpdated)}`);
  });

  // Add / Edit Medicine Modal
  const medModal = document.getElementById("med-modal");
  function openMedModal(med = null) {
    fillCategorySelects();
    document.getElementById("med-modal-title").textContent = med ? "Edit Medicine" : "Add Medicine";
    document.getElementById("m-id").value = med ? med.id : "";
    document.getElementById("m-brand").value = med ? med.brand : "";
    document.getElementById("m-category").value = med ? med.category : S.CATEGORIES[0];
    document.getElementById("m-salt").value = med ? med.salt : "";
    document.getElementById("m-manufacturer").value = med ? med.manufacturer : "";
    document.getElementById("m-packSize").value = med ? med.packSize : "";
    document.getElementById("m-ptr").value = med ? med.ptr : "";
    document.getElementById("m-ptc").value = med ? med.ptc : "";
    document.getElementById("m-mrp").value = med ? med.mrp : "";
    document.getElementById("m-stock").value = med ? med.stock : "In Stock";
    document.getElementById("m-image").value = med ? med.image || "" : "";
    medModal.classList.add("open");
    document.getElementById("m-brand").focus();
  }
  function closeMedModal() { medModal.classList.remove("open"); }

  document.getElementById("btn-add-med").addEventListener("click", () => openMedModal(null));
  document.getElementById("dash-add-med").addEventListener("click", () => openMedModal(null));
  document.getElementById("med-modal-close").addEventListener("click", closeMedModal);
  document.getElementById("med-modal-cancel").addEventListener("click", closeMedModal);
  medModal.addEventListener("click", (e) => { if (e.target === medModal) closeMedModal(); });

  document.getElementById("med-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("m-id").value || S.slugId();
    const entry = {
      id,
      brand: document.getElementById("m-brand").value.trim(),
      category: document.getElementById("m-category").value,
      salt: document.getElementById("m-salt").value.trim(),
      manufacturer: document.getElementById("m-manufacturer").value.trim(),
      packSize: document.getElementById("m-packSize").value.trim(),
      ptr: parseFloat(document.getElementById("m-ptr").value) || 0,
      ptc: parseFloat(document.getElementById("m-ptc").value) || 0,
      mrp: parseFloat(document.getElementById("m-mrp").value) || 0,
      stock: document.getElementById("m-stock").value,
      image: document.getElementById("m-image").value.trim() || "images/products/gen-prod-001.jpg",
    };
    const idx = state.medicines.findIndex((x) => x.id === id);
    if (idx >= 0) state.medicines[idx] = entry;
    else state.medicines.unshift(entry);
    state.profile.lastUpdated = S.todayISO();
    closeMedModal();
    persist(idx >= 0 ? `Updated ${entry.brand}` : `Added ${entry.brand}`);
  });

  // Excel / CSV Import Engine (SheetJS)
  const dropzone = document.getElementById("excel-dropzone");
  const fileInput = document.getElementById("excel-file-input");

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files[0]) handleExcelFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener("change", (e) => {
    if (e.target.files[0]) handleExcelFile(e.target.files[0]);
    fileInput.value = "";
  });

  function handleExcelFile(file) {
    if (typeof XLSX === "undefined") {
      toast("Excel library failed to load.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        wb = XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
        const sheetSel = document.getElementById("import-sheet-select");
        sheetSel.innerHTML = wb.SheetNames.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
        document.getElementById("import-file-name").textContent = file.name;
        loadSheet(wb.SheetNames[0]);
        document.getElementById("import-preview-card").style.display = "block";
        toast(`Loaded ${file.name}`);
      } catch (err) {
        console.error(err);
        toast("Could not read spreadsheet. Please check file format.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  document.getElementById("import-sheet-select").addEventListener("change", (e) => loadSheet(e.target.value));

  function normalizeHeader(h) {
    return String(h || "").trim().toLowerCase().replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function autoMapHeaders(headers) {
    const map = {};
    const used = new Set();
    TARGET_FIELDS.forEach((f) => {
      const exact = headers.find((h) => !used.has(h) && f.aliases.includes(normalizeHeader(h)));
      if (exact) { map[f.key] = exact; used.add(exact); return; }
      const partial = headers.find((h) => !used.has(h) && f.aliases.some((a) => normalizeHeader(h).includes(a)));
      if (partial) { map[f.key] = partial; used.add(partial); }
      else map[f.key] = "";
    });
    return map;
  }

  function loadSheet(name) {
    const ws = wb.Sheets[name];
    const json = XLSX.utils.sheet_to_json(ws, { defval: "" });
    rawRows = json;
    rawHeaders = json.length ? Object.keys(json[0]) : [];
    colMap = autoMapHeaders(rawHeaders);
    document.getElementById("import-file-meta").textContent = `${rawRows.length} data row(s) detected · ${rawHeaders.length} column(s)`;
    renderMappingUI();
    renderImportPreview();
  }

  function renderMappingUI() {
    const grid = document.getElementById("map-grid");
    grid.innerHTML = TARGET_FIELDS.map(
      (f) => `
      <div class="field">
        <label>${esc(f.label)}</label>
        <select class="select map-sel" data-key="${f.key}" style="padding:8px 10px;font-size:13px;">
          <option value="">— Skip / Blank —</option>
          ${rawHeaders.map((h) => `<option value="${esc(h)}" ${colMap[f.key] === h ? "selected" : ""}>${esc(h)}</option>`).join("")}
        </select>
      </div>`
    ).join("");
    grid.querySelectorAll(".map-sel").forEach((sel) => {
      sel.addEventListener("change", () => {
        colMap[sel.dataset.key] = sel.value;
        renderImportPreview();
      });
    });
  }

  function parsePrice(val) {
    const cleaned = String(val ?? "").replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
  }

  function parseStock(val) {
    const s = String(val ?? "").trim().toLowerCase();
    if (!s) return "In Stock";
    if (s.includes("out") || s === "0" || s === "no" || s === "unavailable") return "Out of Stock";
    if (s.includes("limit") || s.includes("low")) return "Limited";
    const num = Number(s);
    if (Number.isFinite(num)) {
      if (num <= 0) return "Out of Stock";
      if (num <= 5) return "Limited";
      return "In Stock";
    }
    return "In Stock";
  }

  function mapRowToMed(r) {
    const get = (k) => (colMap[k] ? r[colMap[k]] : "");
    const brand = String(get("brand") || "").trim();
    if (!brand) return null;
    return {
      id: S.slugId(),
      brand,
      salt: String(get("salt") || "—").trim() || "—",
      manufacturer: String(get("manufacturer") || "—").trim() || "—",
      category: String(get("category") || "Everyday Essentials").trim() || "Everyday Essentials",
      packSize: String(get("packSize") || "1 Unit").trim() || "1 Unit",
      ptr: parsePrice(get("ptr")),
      ptc: parsePrice(get("ptc")),
      mrp: parsePrice(get("mrp")),
      stock: parseStock(get("stock")),
      image: "images/products/gen-prod-001.jpg",
    };
  }

  function renderImportPreview() {
    const tbody = document.getElementById("import-preview-tbody");
    const sample = rawRows.slice(0, 10).map(mapRowToMed).filter(Boolean);
    if (!sample.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:18px;">Select a valid column for <strong>Brand Name</strong> to preview rows.</td></tr>`;
      return;
    }
    tbody.innerHTML = sample
      .map(
        (m) => `
      <tr>
        <td style="font-weight:700;color:var(--ink);">${esc(m.brand)}</td>
        <td>${esc(m.salt)}</td>
        <td>${esc(m.manufacturer)}</td>
        <td>${esc(m.category)}</td>
        <td>${esc(m.packSize)}</td>
        <td class="num">${S.formatINR(m.ptr)}</td>
        <td class="num ptc">${S.formatINR(m.ptc)}</td>
        <td class="num">${S.formatINR(m.mrp)}</td>
        <td><span class="status-pill ${statusClass(m.stock)}">${esc(m.stock)}</span></td>
      </tr>`
      )
      .join("");
  }

  document.getElementById("btn-cancel-import").addEventListener("click", () => {
    document.getElementById("import-preview-card").style.display = "none";
    wb = null;
    rawRows = [];
  });

  document.getElementById("btn-confirm-import").addEventListener("click", () => {
    if (!colMap.brand) {
      toast("Please map the Brand Name column first.");
      return;
    }
    const mode = document.querySelector('input[name="import-mode"]:checked').value;
    const imported = rawRows.map(mapRowToMed).filter(Boolean);
    if (!imported.length) {
      toast("No valid medicine rows found.");
      return;
    }

    if (mode === "replace") {
      state.medicines = imported;
    } else {
      let updated = 0;
      let added = 0;
      imported.forEach((m) => {
        const idx = state.medicines.findIndex(
          (x) => x.brand.toLowerCase() === m.brand.toLowerCase()
        );
        if (idx >= 0) {
          m.id = state.medicines[idx].id;
          m.image = state.medicines[idx].image || m.image;
          state.medicines[idx] = m;
          updated += 1;
        } else {
          state.medicines.push(m);
          added += 1;
        }
      });
      state.profile.lastUpdated = S.todayISO();
      document.getElementById("import-preview-card").style.display = "none";
      persist(`Imported: ${added} added, ${updated} updated!`);
      switchTab("medicines");
      return;
    }

    state.profile.lastUpdated = S.todayISO();
    document.getElementById("import-preview-card").style.display = "none";
    persist(`Replaced stock list with ${imported.length} medicines!`);
    switchTab("medicines");
  });

  // Template Download & Exports
  function toExcelRows(meds) {
    return meds.map((m) => ({
      "Brand Name": m.brand,
      "Generic / Salt Composition": m.salt,
      "Manufacturer": m.manufacturer,
      "Category": m.category,
      "Pack Size": m.packSize,
      "PTR": m.ptr,
      "PTC": m.ptc,
      "MRP": m.mrp,
      "Stock Status": m.stock,
    }));
  }

  function downloadTemplate() {
    const sample = [
      {
        "Brand Name": "Dolo 650mg Tablet",
        "Generic / Salt Composition": "Paracetamol (650 mg)",
        "Manufacturer": "Micro Labs Ltd.",
        "Category": "Everyday Essentials",
        "Pack Size": "Strip of 15 Tablets",
        "PTR": 22.40,
        "PTC": 31.00,
        "MRP": 35.00,
        "Stock Status": "In Stock",
      },
      {
        "Brand Name": "Augmentin 625 Duo Tablet",
        "Generic / Salt Composition": "Amoxycillin (500 mg) + Clavulanic Acid (125 mg)",
        "Manufacturer": "GlaxoSmithKline Pharmaceuticals",
        "Category": "Everyday Essentials",
        "Pack Size": "Strip of 10 Tablets",
        "PTR": 154.00,
        "PTC": 198.00,
        "MRP": 223.00,
        "Stock Status": "In Stock",
      },
      {
        "Brand Name": "Pan-D Capsule PR",
        "Generic / Salt Composition": "Pantoprazole (40 mg) + Domperidone (30 mg)",
        "Manufacturer": "Alkem Laboratories Ltd.",
        "Category": "Everyday Essentials",
        "Pack Size": "Strip of 15 Capsules",
        "PTR": 148.00,
        "PTC": 189.00,
        "MRP": 212.00,
        "Stock Status": "Limited",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    ws["!cols"] = [{ wch: 28 }, { wch: 42 }, { wch: 28 }, { wch: 20 }, { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, ws, "Weekly Stock");
    XLSX.writeFile(book, "UP-FSDA-Weekly-Stock-Template.xlsx");
    toast("Downloaded sample Excel template");
  }

  function exportXLSX() {
    const ws = XLSX.utils.json_to_sheet(toExcelRows(state.medicines));
    ws["!cols"] = [{ wch: 32 }, { wch: 42 }, { wch: 28 }, { wch: 20 }, { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, ws, "Weekly Stock");
    XLSX.writeFile(book, `YourPharmacy-Stock-${S.todayISO()}.xlsx`);
    toast("Exported Excel file");
  }

  function exportCSV() {
    const ws = XLSX.utils.json_to_sheet(toExcelRows(state.medicines));
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `YourPharmacy-Stock-${S.todayISO()}.csv`;
    a.click();
    toast("Exported CSV file");
  }

  document.getElementById("btn-dl-template").addEventListener("click", downloadTemplate);
  document.getElementById("dash-dl-template").addEventListener("click", downloadTemplate);
  document.getElementById("btn-export-xlsx").addEventListener("click", exportXLSX);
  document.getElementById("btn-export-xlsx-2").addEventListener("click", exportXLSX);
  document.getElementById("btn-export-csv").addEventListener("click", exportCSV);

  document.getElementById("btn-backup-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `YourPharmacy-Backup-${S.todayISO()}.json`;
    a.click();
    toast("Downloaded full JSON backup");
  });

  document.getElementById("restore-json-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.profile || !Array.isArray(parsed.medicines)) throw new Error("Invalid format");
        state = parsed;
        persist("Restored backup successfully!");
      } catch {
        toast("Invalid backup JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  // Pharmacy & Licence Profile Form
  const PROFILE_FIELDS = [
    "firmName", "cityLabel", "licenceHolder", "gstin", "form20", "form21",
    "validUpto", "licenceStatus", "address", "phone", "hours",
    "pharmacistName", "pharmacistQual", "pharmacistReg", "pharmacistCouncil",
    "lastUpdated", "publicUrl",
  ];

  function renderProfileForm() {
    const p = state.profile;
    PROFILE_FIELDS.forEach((k) => {
      const el = document.getElementById(`f-${k}`);
      if (el) el.value = p[k] || "";
    });
    document.getElementById("prof-photo-preview").src = assetUrl(p.pharmacistPhoto || "images/pharmacist-photo.svg");
  }

  document.getElementById("profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    PROFILE_FIELDS.forEach((k) => {
      const el = document.getElementById(`f-${k}`);
      if (el) state.profile[k] = el.value.trim();
    });
    persist("Saved pharmacy profile & synced live site!");
  });

  // Pharmacist Photo Upload (resized client-side to fit comfortably inside localStorage)
  document.getElementById("prof-photo-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 280;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let webpUrl = canvas.toDataURL("image/webp", 0.88);
        if (!webpUrl.startsWith("data:image/webp")) {
          webpUrl = canvas.toDataURL("image/jpeg", 0.86);
        }
        state.profile.pharmacistPhoto = webpUrl;
        state.profile.pharmacistPhotoIsDemo = false;
        persist("Pharmacist photograph converted to WebP & updated!");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  document.getElementById("prof-photo-reset").addEventListener("click", () => {
    state.profile.pharmacistPhoto = "images/pharmacist-photo.svg";
    state.profile.pharmacistPhotoIsDemo = true;
    persist("Reset to demo pharmacist portrait");
  });

  // Dynamic QR Generator (qrcode-generator)
  let latestQrSvg = "";
  function buildQrSvg(url) {
    if (typeof qrcode === "undefined") {
      return "";
    }
    const qr = qrcode(0, "M");
    qr.addData(url || "https://yourpharmacy.example/#disclosure");
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
  }

  function renderQrPanel() {
    const url = state.profile.publicUrl || "https://yourpharmacy.example/#disclosure";
    document.getElementById("qr-url-input").value = url;
    const firmPreview = document.getElementById("qr-preview-firm");
    if (firmPreview) firmPreview.textContent = state.profile.firmName || "Your Pharmacy";
    const urlPreview = document.getElementById("qr-preview-url");
    if (urlPreview) urlPreview.textContent = url;
    const phImgPrev = document.getElementById("qr-preview-ph-img");
    if (phImgPrev) phImgPrev.src = assetUrl(state.profile.pharmacistPhoto || "images/pharmacist-photo.svg");
    const phNamePrev = document.getElementById("qr-preview-ph-name");
    if (phNamePrev) phNamePrev.textContent = `${state.profile.pharmacistName || "Dr. Priya Sharma"}${state.profile.pharmacistQual ? ", " + state.profile.pharmacistQual : ""}`;
    const frame = document.getElementById("admin-qr-frame");
    latestQrSvg = buildQrSvg(url);
    if (latestQrSvg) {
      frame.innerHTML = latestQrSvg.replace(/#000000|black/gi, "#1A2744");
      latestQrSvg = frame.innerHTML;
    } else {
      frame.innerHTML = `<img src="../images/counter-qr.svg" alt="Counter QR code">`;
    }
  }

  document.getElementById("btn-save-qr-url").addEventListener("click", () => {
    const url = document.getElementById("qr-url-input").value.trim();
    if (!url) return;
    state.profile.publicUrl = url;
    persist("Updated public URL & regenerated QR code!");
    renderQrPanel();
  });

  document.getElementById("btn-dl-qr-pdf").addEventListener("click", () => {
    if (!latestQrSvg) renderQrPanel();
    window.YPPoster.downloadPosterPdf({
      profile: state.profile,
      qrSvg: latestQrSvg,
      basePrefix: "../",
      onDone: () => toast("Downloaded QR PDF"),
    });
  });

  document.getElementById("btn-dl-qr-svg").addEventListener("click", () => {
    if (!latestQrSvg) renderQrPanel();
    window.YPPoster.downloadPosterSvg({
      profile: state.profile,
      qrSvg: latestQrSvg,
      basePrefix: "../",
      onDone: () => toast("Downloaded QR SVG"),
    });
  });

  document.getElementById("btn-dl-qr-png").addEventListener("click", () => {
    if (!latestQrSvg) renderQrPanel();
    window.YPPoster.downloadPosterPng({
      profile: state.profile,
      qrSvg: latestQrSvg,
      basePrefix: "../",
      onDone: () => toast("Downloaded QR PNG"),
    });
  });

  function renderAll() {
    renderDashboard();
    renderMedicines();
    renderProfileForm();
    renderQrPanel();
  }

  renderAll();
})();
