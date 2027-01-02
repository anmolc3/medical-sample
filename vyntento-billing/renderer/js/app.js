/* Vyntento Pharmacy Billing Software — Unified Online + Offline Controller
   Zero fake data, zero plan locks, zero hardcoded phone numbers. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => window.VyntentoInvoice.escapeHtml(s);
  const money = (n) => window.VyntentoInvoice.money(n);
  const uid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  let state = null;
  let activeView = "pos";
  let activeReportTab = "gst";
  let selectedPartyId = null;
  let cart = [];
  let paymentMode = "Cash";
  let searchFocusIdx = -1;
  let lastSearchMatches = [];

  const VIEW_META = {
    pos: { title: "POS Billing (बिलिंग)", sub: "F2 New Bill • F3 Previous Bills • F6 Stock Lookup • Works Online & Offline" },
    bills: { title: "Previous Bills & Reprint", sub: "Search saved GST bills and print Thermal (58mm/80mm) or A4" },
    inventory: { title: "Stock, Batch & Expiry (एक्सपायरी)", sub: "Manage MRP, purchase cost, GST %, low-stock & expiry alerts" },
    purchases: { title: "Purchase Invoices (GST Input)", sub: "Track supplier purchases for automatic Sales vs Purchase GST report" },
    ledger: { title: "Credit Ledger (उधार खाता)", sub: "Track customer dues, credit bills, payments received & balance history" },
    reports: { title: "Reports Hub", sub: "GST, Profit (मुनाफ़ा), Expiry (एक्सपायरी) & Credit (उधार) — all in one place" },
    sync: { title: "Website Sync (Online / Offline)", sub: "Auto-syncs every hour when online; safely queues changes offline" },
    settings: { title: "Settings & Local DB", sub: "Store details, WhatsApp link, sync API endpoint & backup" },
    guide: { title: "Instruction Guide (सहायता)", sub: "Quick start guide, keyboard shortcuts & backup tips" },
  };

  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function nowTime() { return new Date().toTimeString().slice(0, 5); }
  function toast(msg, type) {
    const el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    $("toast-wrap").appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  async function persist() {
    await window.VyntentoDB.save(state);
  }

  // Modal helpers
  function openModal({ title, bodyHtml, buttons = [], small = false }) {
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = bodyHtml;
    $("modal-box").className = "modal" + (small ? " modal-sm" : "");
    const foot = $("modal-foot");
    foot.innerHTML = "";
    buttons.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn " + (b.className || "");
      btn.textContent = b.label;
      btn.addEventListener("click", () => b.onClick && b.onClick());
      foot.appendChild(btn);
    });
    $("modal-backdrop").classList.remove("hidden");
  }

  function closeModal() {
    $("modal-backdrop").classList.add("hidden");
    $("modal-body").innerHTML = "";
    $("modal-foot").innerHTML = "";
  }

  function updateWhatsappLinks() {
    const url = (state.store.whatsappUrl || "https://wa.me/").trim() || "https://wa.me/";
    ["topbar-whatsapp", "guide-whatsapp"].forEach((id) => {
      const el = $(id);
      if (el) el.href = url;
    });
  }

  function updateSyncUI(summary) {
    const s = summary || window.VyntentoSync.getStatusSummary(state);
    const pill = $("sync-status-pill");
    if (pill) pill.className = `sync-pill ${s.code}`;
    if ($("sync-status-text")) $("sync-status-text").textContent = s.label;
    const qBadge = $("nav-queue-badge");
    if (qBadge) {
      qBadge.style.display = s.queued > 0 ? "inline-flex" : "none";
      qBadge.textContent = s.queued;
    }
    if (activeView === "sync") renderSyncView();
  }

  function switchView(viewKey) {
    if (!VIEW_META[viewKey]) return;
    activeView = viewKey;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    $("view-" + viewKey).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === viewKey));
    $("topbar-title").textContent = VIEW_META[viewKey].title;
    $("topbar-sub").textContent = VIEW_META[viewKey].sub;
    $("sidebar").classList.remove("open");

    if (viewKey === "pos") { renderPos(); setTimeout(() => $("pos-search") && $("pos-search").focus(), 40); }
    else if (viewKey === "bills") renderBills();
    else if (viewKey === "inventory") renderInventory();
    else if (viewKey === "purchases") renderPurchases();
    else if (viewKey === "ledger") renderLedger();
    else if (viewKey === "reports") renderReports();
    else if (viewKey === "sync") renderSyncView();
    else if (viewKey === "settings") renderSettings();
  }

  // ---- KPIs ----
  function renderKPIs() {
    const today = todayISO();
    const todays = (state.bills || []).filter((b) => b.date === today);
    const salesToday = todays.reduce((s, b) => s + (Number(b.grandTotal) || 0), 0);
    const lowStock = (state.medicines || []).filter((m) => (Number(m.stock) || 0) <= (Number(m.minStock) || 10)).length;
    const exp = window.VyntentoReports.computeExpiryReport(state);
    const credit = window.VyntentoReports.computeCreditReport(state);

    $("kpi-today-sales").textContent = "₹" + money(salesToday).replace(/\.00$/, "");
    $("kpi-today-bills").textContent = `${todays.length} bill(s) saved today`;
    $("kpi-stock-count").textContent = (state.medicines || []).length;
    $("kpi-low-stock").textContent = `${lowStock} low stock alert(s)`;
    $("kpi-expiry-alerts").textContent = exp.expired.length + exp.expiring30.length + exp.expiring90.length;
    $("kpi-expired-count").textContent = `${exp.expired.length} expired • ${exp.expiring30.length} ≤30d`;
    $("kpi-credit-due").textContent = "₹" + money(credit.totalPending).replace(/\.00$/, "");
    $("kpi-credit-parties").textContent = `${credit.activeDueCount} party(ies) with dues`;
  }

  function renderSetupBanner() {
    const banner = $("setup-welcome-banner");
    if (!banner) return;
    const isFresh = !state.store.storeName || state.medicines.length === 0;
    if (!isFresh) {
      banner.classList.add("hidden");
      banner.innerHTML = "";
      return;
    }
    banner.classList.remove("hidden");
    banner.innerHTML = `
      <div class="gate-banner" style="background:var(--lime-soft);border-color:#a4c973;color:var(--forest)">
        <div>
          <strong style="color:var(--forest)">Welcome to Vyntento Pharmacy Billing</strong>
          <div style="font-size:12.5px;margin-top:2px;color:var(--forest-2)">Add your store details in <strong style="color:var(--forest)">Settings</strong>, then add your medicines under <strong style="color:var(--forest)">Stock &amp; Expiry (F6)</strong> to start billing.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="btn-wb-settings">1. Store Settings</button>
          <button class="btn btn-lime btn-sm" id="btn-wb-stock">2. Add Medicines (F6)</button>
          <button class="btn btn-sm" id="btn-wb-guide">Open Guide</button>
        </div>
      </div>`;
    $("btn-wb-settings").addEventListener("click", () => switchView("settings"));
    $("btn-wb-stock").addEventListener("click", () => switchView("inventory"));
    $("btn-wb-guide").addEventListener("click", () => switchView("guide"));
  }

  // ---- POS BILLING ----
  function nextBillNo() {
    const prefix = (state.store.invoicePrefix || "INV").trim();
    const seq = Number(state.store.nextBillSeq) || 1001;
    return `${prefix}-${seq}`;
  }

  function calcLine(item) {
    const qty = Math.max(1, Number(item.qty) || 1);
    const rate = Math.max(0, Number(item.rate) || 0);
    const discPct = Math.min(100, Math.max(0, Number(item.discPct) || 0));
    const gstPct = Math.max(0, Number(item.gstPct) || 0);
    const gross = qty * rate;
    const discAmt = gross * (discPct / 100);
    const total = gross - discAmt;
    const taxable = gstPct > 0 ? total / (1 + gstPct / 100) : total;
    const gstAmt = total - taxable;
    return { gross, discAmt, taxable, gstAmt, total };
  }

  function addMedToCart(med) {
    const days = window.VyntentoReports.daysUntil(med.expiry);
    if (days < 0) toast(`Warning: ${med.name} (${med.batch}) is EXPIRED!`, "warn");
    if ((Number(med.stock) || 0) <= 0) {
      toast(`${med.name} is out of stock (0 qty).`, "err");
      return;
    }
    const existing = cart.find((c) => c.medId === med.id);
    if (existing) {
      if (existing.qty + 1 > med.stock) {
        toast(`Only ${med.stock} available for ${med.name}.`, "warn");
        return;
      }
      existing.qty += 1;
    } else {
      cart.push({
        medId: med.id,
        name: med.name,
        batch: med.batch,
        mrp: Number(med.mrp) || 0,
        rate: Number(med.saleRate || med.mrp) || 0,
        purchaseCost: Number(med.purchaseCost) || 0,
        qty: 1,
        maxStock: Number(med.stock) || 0,
        discPct: 0,
        gstPct: Number(med.gstPercent) || 0,
      });
    }
    $("pos-search").value = "";
    $("pos-search-results").classList.add("hidden");
    renderCart();
  }

  function renderCart() {
    const tbody = $("pos-cart-body");
    if (!cart.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><strong>Bill is empty</strong>Search a medicine above or click a quick-pick chip to start billing.</div></td></tr>`;
    } else {
      tbody.innerHTML = cart
        .map((c, idx) => {
          const calc = calcLine(c);
          return `
            <tr>
              <td>
                <strong>${esc(c.name)}</strong>
                <div style="font-size:11px;color:var(--ink-muted)">Batch: ${esc(c.batch)} • Stock: ${c.maxStock}</div>
              </td>
              <td class="num">₹${money(c.mrp)}</td>
              <td class="num"><input class="cell-input" type="number" step="0.01" min="0" value="${c.rate}" data-cidx="${idx}" data-field="rate" /></td>
              <td class="num"><input class="cell-input" type="number" min="1" max="${c.maxStock}" value="${c.qty}" data-cidx="${idx}" data-field="qty" style="width:56px" /></td>
              <td class="num"><input class="cell-input" type="number" min="0" max="100" step="0.5" value="${c.discPct}" data-cidx="${idx}" data-field="discPct" style="width:56px" /></td>
              <td class="num">${c.gstPct}%</td>
              <td class="num"><strong>₹${money(calc.total)}</strong></td>
              <td class="num"><button class="btn btn-sm" data-crem="${idx}" title="Remove">✕</button></td>
            </tr>`;
        })
        .join("");

      tbody.querySelectorAll("input[data-cidx]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const i = Number(inp.dataset.cidx);
          const f = inp.dataset.field;
          let val = Number(inp.value) || 0;
          if (f === "qty") val = Math.max(1, Math.min(cart[i].maxStock || 9999, Math.round(val)));
          else if (f === "discPct") val = Math.max(0, Math.min(100, val));
          else val = Math.max(0, val);
          cart[i][f] = val;
          renderCart();
        });
      });
      tbody.querySelectorAll("button[data-crem]").forEach((btn) => {
        btn.addEventListener("click", () => {
          cart.splice(Number(btn.dataset.crem), 1);
          renderCart();
        });
      });
    }

    let discTotal = 0, taxableTotal = 0, gstTotal = 0, grandTotal = 0, qtyTotal = 0;
    cart.forEach((c) => {
      const calc = calcLine(c);
      discTotal += calc.discAmt;
      taxableTotal += calc.taxable;
      gstTotal += calc.gstAmt;
      grandTotal += calc.total;
      qtyTotal += Number(c.qty) || 0;
    });

    $("sum-items").textContent = `${cart.length} (${qtyTotal} qty)`;
    $("sum-discount").textContent = "₹" + money(discTotal);
    $("sum-taxable").textContent = "₹" + money(taxableTotal);
    $("sum-gst").textContent = "₹" + money(gstTotal);
    $("sum-grand").textContent = "₹" + money(grandTotal);
    $("pos-next-bill-no").textContent = nextBillNo();
  }

  function renderPos() {
    renderSetupBanner();
    renderKPIs();
    const qp = $("pos-quick-picks");
    qp.innerHTML = (state.medicines || [])
      .slice(0, 6)
      .map((m) => `<button type="button" class="chip" data-quick="${esc(m.id)}">${esc(m.name)} <span style="opacity:.65">(${m.stock})</span></button>`)
      .join("");
    qp.querySelectorAll("[data-quick]").forEach((b) => {
      b.addEventListener("click", () => {
        const med = state.medicines.find((m) => m.id === b.dataset.quick);
        if (med) addMedToCart(med);
      });
    });

    const sel = $("pos-party");
    sel.innerHTML = (state.parties || [])
      .map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (Due ₹${money(p.balance)})</option>`)
      .join("");

    renderCart();
  }

  function updateSearchDropdown(query) {
    const q = query.trim().toLowerCase();
    const dd = $("pos-search-results");
    if (!q) {
      dd.classList.add("hidden");
      lastSearchMatches = [];
      return;
    }
    const matches = (state.medicines || []).filter(
      (m) =>
        (m.name || "").toLowerCase().includes(q) ||
        (m.salt || "").toLowerCase().includes(q) ||
        (m.batch || "").toLowerCase().includes(q)
    );
    lastSearchMatches = matches;
    searchFocusIdx = matches.length ? 0 : -1;
    if (!matches.length) {
      dd.innerHTML = `<div style="padding:12px 14px;color:var(--ink-muted)">No medicine found for "<strong>${esc(query)}</strong>"</div>`;
    } else {
      dd.innerHTML = matches
        .map((m, idx) => {
          const days = window.VyntentoReports.daysUntil(m.expiry);
          const expTag = days < 0 ? `<span class="tag tag-danger">Expired</span>` : (days <= 30 ? `<span class="tag tag-warn">${days}d left</span>` : "");
          return `
            <div class="search-item ${idx === searchFocusIdx ? "active" : ""}" data-sidx="${idx}">
              <div>
                <div class="search-item-name">${esc(m.name)} ${expTag}</div>
                <div class="search-item-meta">${esc(m.salt)} • Batch ${esc(m.batch)} • Exp ${esc(m.expiry)}</div>
              </div>
              <div class="search-item-right">
                <div><strong>₹${money(m.saleRate || m.mrp)}</strong> <span style="opacity:.6">(MRP ₹${money(m.mrp)})</span></div>
                <div style="color:${m.stock <= (m.minStock || 10) ? "var(--danger)" : "var(--lime-dark)"}">Stock: ${m.stock}</div>
              </div>
            </div>`;
        })
        .join("");
      dd.querySelectorAll("[data-sidx]").forEach((el) => {
        el.addEventListener("click", () => addMedToCart(matches[Number(el.dataset.sidx)]));
      });
    }
    dd.classList.remove("hidden");
  }

  async function saveBill({ openPrintModal = true } = {}) {
    if (!cart.length) {
      toast("Add at least one medicine before saving.", "warn");
      return;
    }
    let partyId = null;
    let customerName = ($("pos-customer").value || "").trim() || "Walk-in Customer";
    if (paymentMode === "Credit") {
      partyId = $("pos-party").value;
      const party = (state.parties || []).find((p) => p.id === partyId);
      if (!party) {
        toast("Please create or select a Credit Party first.", "warn");
        return;
      }
      customerName = `${party.name} (उधार)`;
    }

    const items = [];
    let subtotal = 0, discountTotal = 0, taxableTotal = 0, gstTotal = 0, cogsTotal = 0, grandTotal = 0;

    cart.forEach((c) => {
      const calc = calcLine(c);
      subtotal += calc.total;
      discountTotal += calc.discAmt;
      taxableTotal += calc.taxable;
      gstTotal += calc.gstAmt;
      cogsTotal += (Number(c.purchaseCost) || 0) * c.qty;
      grandTotal += calc.total;
      items.push({
        medId: c.medId,
        name: c.name,
        batch: c.batch,
        qty: c.qty,
        mrp: c.mrp,
        rate: c.rate,
        purchaseCost: c.purchaseCost,
        discPct: c.discPct,
        gstPct: c.gstPct,
        taxable: Number(calc.taxable.toFixed(2)),
        gstAmt: Number(calc.gstAmt.toFixed(2)),
        total: Number(calc.total.toFixed(2)),
      });
      const med = state.medicines.find((m) => m.id === c.medId);
      if (med) med.stock = Math.max(0, (Number(med.stock) || 0) - c.qty);
    });

    const billNo = nextBillNo();
    state.store.nextBillSeq = (Number(state.store.nextBillSeq) || 1001) + 1;

    const bill = {
      id: uid("bill"),
      billNo,
      date: todayISO(),
      time: nowTime(),
      customerName,
      partyId,
      paymentMode,
      items,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal: Number(discountTotal.toFixed(2)),
      taxableTotal: Number(taxableTotal.toFixed(2)),
      gstTotal: Number(gstTotal.toFixed(2)),
      cogsTotal: Number(cogsTotal.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2)),
    };

    state.bills.unshift(bill);

    if (paymentMode === "Credit" && partyId) {
      const party = state.parties.find((p) => p.id === partyId);
      if (party) {
        party.balance = Number(((Number(party.balance) || 0) + bill.grandTotal).toFixed(2));
        party.ledger = party.ledger || [];
        party.ledger.push({
          id: uid("led"),
          date: bill.date,
          type: "credit",
          amount: bill.grandTotal,
          note: `Bill ${bill.billNo}`,
        });
      }
    }

    window.VyntentoSync.enqueue(state, `bill:${bill.billNo}`);
    await persist();
    cart = [];
    $("pos-customer").value = "";
    renderPos();
    toast(`Bill ${bill.billNo} saved & stock updated ✓`);
    if (openPrintModal) showInvoiceModal(bill);
  }

  function showInvoiceModal(bill) {
    let fmt = state.store.thermalWidth || "80mm";
    const renderPreview = () => {
      const html = fmt === "a4"
        ? window.VyntentoInvoice.renderA4HTML(bill, state.store)
        : window.VyntentoInvoice.renderThermalHTML(bill, state.store, fmt);
      const box = $("inv-modal-preview");
      if (box) box.innerHTML = html;
      document.querySelectorAll("[data-invfmt]").forEach((b) => b.classList.toggle("active", b.dataset.invfmt === fmt));
    };

    const waUrl = window.VyntentoInvoice.buildWhatsappShareUrl(bill, state.store);
    openModal({
      title: `GST Invoice — ${bill.billNo}`,
      bodyHtml: `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">
          <div class="seg-tabs">
            <button class="seg-btn" data-invfmt="80mm">Thermal 80mm</button>
            <button class="seg-btn" data-invfmt="58mm">Thermal 58mm</button>
            <button class="seg-btn" data-invfmt="a4">A4 Tax Invoice</button>
          </div>
          <a class="btn btn-whatsapp btn-sm" href="${esc(waUrl)}" target="_blank" rel="noopener">Share on WhatsApp</a>
        </div>
        <div class="inv-preview-box" id="inv-modal-preview"></div>`,
      buttons: [
        { label: "Close", onClick: closeModal },
        {
          label: "Print / Save PDF",
          className: "btn-primary",
          onClick: () => {
            const html = fmt === "a4"
              ? window.VyntentoInvoice.renderA4HTML(bill, state.store)
              : window.VyntentoInvoice.renderThermalHTML(bill, state.store, fmt);
            const mode = fmt === "a4" ? "a4" : (fmt === "58mm" ? "thermal-58" : "thermal-80");
            window.VyntentoInvoice.printHtml(html, mode);
          },
        },
      ],
    });

    document.querySelectorAll("[data-invfmt]").forEach((b) => {
      b.addEventListener("click", () => { fmt = b.dataset.invfmt; renderPreview(); });
    });
    renderPreview();
  }

  // ---- PREVIOUS BILLS ----
  function renderBills() {
    const q = ($("bills-search").value || "").trim().toLowerCase();
    const list = (state.bills || []).filter(
      (b) => !q || (b.billNo || "").toLowerCase().includes(q) || (b.customerName || "").toLowerCase().includes(q)
    );
    const tbody = $("bills-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><strong>No bills yet</strong>Bills saved from POS appear here immediately.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = list
      .map(
        (b) => `
        <tr>
          <td><strong>${esc(b.billNo)}</strong></td>
          <td>${esc(b.date)} <span style="color:var(--ink-soft)">${esc(b.time || "")}</span></td>
          <td>${esc(b.customerName)}</td>
          <td><span class="tag ${b.paymentMode === "Credit" ? "tag-warn" : "tag-ok"}">${esc(b.paymentMode)}</span></td>
          <td class="num">${(b.items || []).length}</td>
          <td class="num">₹${money(b.gstTotal)}</td>
          <td class="num"><strong>₹${money(b.grandTotal)}</strong></td>
          <td><button class="btn btn-sm btn-lime" data-reprint="${esc(b.id)}">View / Print</button></td>
        </tr>`
      )
      .join("");
    tbody.querySelectorAll("[data-reprint]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bill = state.bills.find((b) => b.id === btn.dataset.reprint);
        if (bill) showInvoiceModal(bill);
      });
    });
  }

  // ---- INVENTORY ----
  function renderInventory() {
    const q = ($("inv-search").value || "").trim().toLowerCase();
    const filter = $("inv-filter").value;
    const list = (state.medicines || []).filter((m) => {
      const hit = !q || (m.name || "").toLowerCase().includes(q) || (m.salt || "").toLowerCase().includes(q) || (m.batch || "").toLowerCase().includes(q);
      if (!hit) return false;
      const days = window.VyntentoReports.daysUntil(m.expiry);
      if (filter === "low") return (Number(m.stock) || 0) <= (Number(m.minStock) || 10);
      if (filter === "expiring") return days >= 0 && days <= 90;
      if (filter === "expired") return days < 0;
      return true;
    });

    const tbody = $("inv-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="10"><div class="empty-state"><strong>No medicines added yet</strong>Click <strong>+ Add Medicine</strong> to start building your stock catalog.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = list
      .map((m) => {
        const days = window.VyntentoReports.daysUntil(m.expiry);
        const low = (Number(m.stock) || 0) <= (Number(m.minStock) || 10);
        const tags = [];
        if (days < 0) tags.push(`<span class="tag tag-danger">Expired</span>`);
        else if (days <= 30) tags.push(`<span class="tag tag-danger">Exp ${days}d</span>`);
        else if (days <= 90) tags.push(`<span class="tag tag-warn">Exp ${days}d</span>`);
        if (low) tags.push(`<span class="tag tag-gold">Low Stock</span>`);
        if (!tags.length) tags.push(`<span class="tag tag-ok">Healthy</span>`);
        return `
          <tr>
            <td><strong>${esc(m.name)}</strong><div style="font-size:11px;color:var(--ink-muted)">${esc(m.salt)} • ${esc(m.manufacturer || "")}</div></td>
            <td>${esc(m.batch)}<div style="font-size:11px;color:var(--ink-soft)">Rack ${esc(m.rack || "-")}</div></td>
            <td>${esc(m.expiry)}</td>
            <td class="num">₹${money(m.mrp)}</td>
            <td class="num">₹${money(m.purchaseCost)}</td>
            <td class="num"><strong>₹${money(m.saleRate || m.mrp)}</strong></td>
            <td class="num">${m.gstPercent}%</td>
            <td class="num"><strong>${m.stock}</strong></td>
            <td>${tags.join(" ")}</td>
            <td>
              <div style="display:flex;gap:5px">
                <button class="btn btn-sm" data-editmed="${esc(m.id)}">Edit</button>
                <button class="btn btn-sm btn-danger" data-delmed="${esc(m.id)}">Del</button>
              </div>
            </td>
          </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-editmed]").forEach((b) => {
      b.addEventListener("click", () => {
        const med = state.medicines.find((m) => m.id === b.dataset.editmed);
        if (med) openMedModal(med);
      });
    });
    tbody.querySelectorAll("[data-delmed]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.medicines = state.medicines.filter((m) => m.id !== b.dataset.delmed);
        window.VyntentoSync.enqueue(state, "stock_delete");
        await persist();
        renderInventory();
        renderKPIs();
        toast("Medicine removed from catalog.");
      });
    });
  }

  function openMedModal(med) {
    const isEdit = Boolean(med);
    const m = med || { name: "", salt: "", manufacturer: "", batch: "", expiry: todayISO(), mrp: 0, saleRate: 0, purchaseCost: 0, gstPercent: 12, stock: 10, minStock: 10, rack: "" };
    openModal({
      title: isEdit ? `Edit Medicine — ${m.name}` : "Add New Medicine",
      bodyHtml: `
        <div class="form-grid">
          <div class="field"><label>Medicine Name *</label><input id="mm-name" class="input" value="${esc(m.name)}" /></div>
          <div class="field"><label>Salt / Composition</label><input id="mm-salt" class="input" value="${esc(m.salt)}" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>Manufacturer</label><input id="mm-mfg" class="input" value="${esc(m.manufacturer || "")}" /></div>
          <div class="field"><label>Batch No *</label><input id="mm-batch" class="input" value="${esc(m.batch)}" /></div>
          <div class="field"><label>Expiry Date *</label><input id="mm-exp" class="input" type="date" value="${esc(m.expiry)}" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>MRP (₹)</label><input id="mm-mrp" class="input" type="number" step="0.01" value="${m.mrp}" /></div>
          <div class="field"><label>Purchase Cost (₹)</label><input id="mm-cost" class="input" type="number" step="0.01" value="${m.purchaseCost}" /></div>
          <div class="field"><label>Sale Rate (₹)</label><input id="mm-rate" class="input" type="number" step="0.01" value="${m.saleRate || m.mrp}" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>GST %</label>
            <select id="mm-gst" class="select">
              ${[0, 5, 12, 18].map((g) => `<option value="${g}" ${Number(m.gstPercent) === g ? "selected" : ""}>${g}%</option>`).join("")}
            </select>
          </div>
          <div class="field"><label>Stock Qty</label><input id="mm-stock" class="input" type="number" value="${m.stock}" /></div>
          <div class="field"><label>Min Alert Qty / Rack</label><div style="display:flex;gap:6px"><input id="mm-min" class="input" type="number" value="${m.minStock || 10}" /><input id="mm-rack" class="input" placeholder="A-1" value="${esc(m.rack || "")}" /></div></div>
        </div>`,
      buttons: [
        { label: "Cancel", onClick: closeModal },
        {
          label: isEdit ? "Update Medicine" : "Save Medicine",
          className: "btn-primary",
          onClick: async () => {
            const name = $("mm-name").value.trim();
            const batch = $("mm-batch").value.trim();
            if (!name || !batch) { toast("Medicine name and batch are required.", "warn"); return; }
            const payload = {
              id: isEdit ? m.id : uid("med"),
              name,
              salt: $("mm-salt").value.trim(),
              manufacturer: $("mm-mfg").value.trim(),
              batch,
              expiry: $("mm-exp").value || todayISO(),
              mrp: Number($("mm-mrp").value) || 0,
              purchaseCost: Number($("mm-cost").value) || 0,
              saleRate: Number($("mm-rate").value) || Number($("mm-mrp").value) || 0,
              gstPercent: Number($("mm-gst").value) || 0,
              stock: Math.max(0, Number($("mm-stock").value) || 0),
              minStock: Math.max(0, Number($("mm-min").value) || 10),
              rack: $("mm-rack").value.trim(),
            };
            if (isEdit) {
              const i = state.medicines.findIndex((x) => x.id === m.id);
              if (i >= 0) state.medicines[i] = payload;
            } else {
              state.medicines.unshift(payload);
            }
            window.VyntentoSync.enqueue(state, `stock:${name}`);
            await persist();
            closeModal();
            renderInventory();
            renderKPIs();
            toast(`${name} saved ✓`);
          },
        },
      ],
    });
  }

  // ---- PURCHASES ----
  function renderPurchases() {
    const tbody = $("purchases-tbody");
    const list = state.purchases || [];
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><strong>No purchase invoices yet</strong>Add supplier bills to compute net GST payable accurately.</div></td></tr>`;
      return;
    }
    tbody.innerHTML = list
      .map(
        (p) => `
        <tr>
          <td>${esc(p.date)}</td>
          <td><strong>${esc(p.supplier)}</strong></td>
          <td>${esc(p.invoiceNo)}</td>
          <td class="num">₹${money(p.taxable)}</td>
          <td class="num">${p.gstPct}%</td>
          <td class="num">₹${money(p.gstAmt)}</td>
          <td class="num"><strong>₹${money(p.total)}</strong></td>
          <td class="num"><button class="btn btn-sm btn-danger" data-delpur="${esc(p.id)}">Del</button></td>
        </tr>`
      )
      .join("");
    tbody.querySelectorAll("[data-delpur]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.purchases = state.purchases.filter((x) => x.id !== b.dataset.delpur);
        await persist();
        renderPurchases();
        toast("Purchase invoice removed.");
      });
    });
  }

  function openPurchaseModal() {
    openModal({
      title: "Add Purchase Invoice (GST Input)",
      small: true,
      bodyHtml: `
        <div class="field"><label>Supplier / Distributor *</label><input id="pm-sup" class="input" placeholder="Distributor name" /></div>
        <div class="form-grid">
          <div class="field"><label>Invoice No *</label><input id="pm-inv" class="input" placeholder="Supplier bill no." /></div>
          <div class="field"><label>Date</label><input id="pm-date" class="input" type="date" value="${todayISO()}" /></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Taxable Value (₹)</label><input id="pm-taxable" class="input" type="number" step="0.01" value="1000" /></div>
          <div class="field"><label>GST %</label><select id="pm-gst" class="select"><option value="5">5%</option><option value="12" selected>12%</option><option value="18">18%</option><option value="0">0%</option></select></div>
        </div>`,
      buttons: [
        { label: "Cancel", onClick: closeModal },
        {
          label: "Save Purchase",
          className: "btn-primary",
          onClick: async () => {
            const supplier = $("pm-sup").value.trim();
            const invoiceNo = $("pm-inv").value.trim();
            if (!supplier || !invoiceNo) { toast("Supplier and Invoice No required.", "warn"); return; }
            const taxable = Math.max(0, Number($("pm-taxable").value) || 0);
            const gstPct = Number($("pm-gst").value) || 0;
            const gstAmt = Number((taxable * gstPct / 100).toFixed(2));
            state.purchases.unshift({
              id: uid("pur"),
              date: $("pm-date").value || todayISO(),
              supplier,
              invoiceNo,
              taxable,
              gstPct,
              gstAmt,
              total: Number((taxable + gstAmt).toFixed(2)),
            });
            await persist();
            closeModal();
            renderPurchases();
            toast("Purchase invoice saved ✓");
          },
        },
      ],
    });
  }

  // ---- CREDIT LEDGER (उधार) ----
  function renderLedger() {
    const parties = state.parties || [];
    if (!selectedPartyId && parties.length) selectedPartyId = parties[0].id;

    const listEl = $("party-list");
    if (!parties.length) {
      listEl.innerHTML = `<div class="empty-state"><strong>No parties yet</strong>Click + Party to track उधार dues.</div>`;
    } else {
      listEl.innerHTML = parties
        .map(
          (p) => `
          <div class="party-item ${p.id === selectedPartyId ? "active" : ""}" data-pid="${esc(p.id)}">
            <div>
              <strong>${esc(p.name)}</strong>
              <div style="font-size:11px;color:var(--ink-muted)">${esc(p.note || "")}</div>
            </div>
            <strong style="color:${p.balance > 0 ? "var(--danger)" : "var(--lime-dark)"}">₹${money(p.balance)}</strong>
          </div>`
        )
        .join("");
      listEl.querySelectorAll("[data-pid]").forEach((el) => {
        el.addEventListener("click", () => { selectedPartyId = el.dataset.pid; renderLedger(); });
      });
    }

    const party = parties.find((p) => p.id === selectedPartyId);
    if (!party) {
      $("ledger-party-title").textContent = "Select a party";
      $("ledger-party-note").textContent = "Add a customer/clinic party to track dues";
      $("ledger-party-kpis").innerHTML = "";
      $("ledger-entries-tbody").innerHTML = "";
      return;
    }

    const ledger = party.ledger || [];
    const totalCredit = ledger.filter((e) => e.type === "credit").reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalPaid = ledger.filter((e) => e.type === "payment").reduce((s, e) => s + (Number(e.amount) || 0), 0);

    $("ledger-party-title").textContent = party.name;
    $("ledger-party-note").textContent = party.note || "Customer credit account";
    $("ledger-party-kpis").innerHTML = `
      <div class="kpi-card gold"><div class="kpi-label">Pending Due (उधार)</div><div class="kpi-val">₹${money(party.balance)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Billed Credit</div><div class="kpi-val">₹${money(totalCredit)}</div></div>
      <div class="kpi-card accent"><div class="kpi-label">Total Received</div><div class="kpi-val">₹${money(totalPaid)}</div></div>`;

    $("ledger-entries-tbody").innerHTML = ledger.length
      ? [...ledger].reverse().map((e) => `
          <tr>
            <td>${esc(e.date)}</td>
            <td><span class="tag ${e.type === "payment" ? "tag-ok" : "tag-warn"}">${e.type === "payment" ? "Payment Received" : "Credit Added"}</span></td>
            <td>${esc(e.note || "-")}</td>
            <td class="num"><strong style="color:${e.type === "payment" ? "var(--lime-dark)" : "var(--danger)"}">${e.type === "payment" ? "-" : "+"}₹${money(e.amount)}</strong></td>
          </tr>`).join("")
      : `<tr><td colspan="4"><div class="empty-state">No entries yet.</div></td></tr>`;
  }

  function openLedgerEntryModal(type) {
    const party = (state.parties || []).find((p) => p.id === selectedPartyId);
    if (!party) { toast("Select a party first.", "warn"); return; }
    openModal({
      title: type === "payment" ? `Receive Payment — ${party.name}` : `Add Credit (उधार) — ${party.name}`,
      small: true,
      bodyHtml: `
        <div class="field"><label>Amount (₹)</label><input id="le-amt" class="input" type="number" step="0.01" /></div>
        <div class="field"><label>Date</label><input id="le-date" class="input" type="date" value="${todayISO()}" /></div>
        <div class="field"><label>Note</label><input id="le-note" class="input" placeholder="${type === "payment" ? "Cash / UPI received" : "Medicine credit"}" /></div>`,
      buttons: [
        { label: "Cancel", onClick: closeModal },
        {
          label: type === "payment" ? "Record Payment" : "Add Credit",
          className: type === "payment" ? "btn-lime" : "btn-primary",
          onClick: async () => {
            const amt = Number($("le-amt").value) || 0;
            if (amt <= 0) { toast("Enter a valid amount.", "warn"); return; }
            party.balance = Number(((Number(party.balance) || 0) + (type === "payment" ? -amt : amt)).toFixed(2));
            party.ledger.push({ id: uid("led"), date: $("le-date").value || todayISO(), type, amount: amt, note: $("le-note").value.trim() || "-" });
            await persist();
            closeModal();
            renderLedger();
            renderKPIs();
            toast(type === "payment" ? `Payment ₹${money(amt)} recorded ✓` : `Credit ₹${money(amt)} added ✓`);
          },
        },
      ],
    });
  }

  function openNewPartyModal() {
    openModal({
      title: "Add Credit Party (नया उधार खाता)",
      small: true,
      bodyHtml: `
        <div class="field"><label>Party / Customer Name *</label><input id="np-name" class="input" placeholder="Customer or clinic name" /></div>
        <div class="field"><label>Note / Account Detail</label><input id="np-note" class="input" placeholder="Optional note" /></div>
        <div class="field"><label>Opening Due Balance (₹)</label><input id="np-bal" class="input" type="number" step="0.01" value="0" /></div>`,
      buttons: [
        { label: "Cancel", onClick: closeModal },
        {
          label: "Create Party",
          className: "btn-primary",
          onClick: async () => {
            const name = $("np-name").value.trim();
            if (!name) { toast("Party name is required.", "warn"); return; }
            const bal = Math.max(0, Number($("np-bal").value) || 0);
            const p = {
              id: uid("party"),
              name,
              note: $("np-note").value.trim(),
              balance: bal,
              ledger: bal > 0 ? [{ id: uid("led"), date: todayISO(), type: "credit", amount: bal, note: "Opening balance" }] : [],
            };
            state.parties.unshift(p);
            selectedPartyId = p.id;
            await persist();
            closeModal();
            renderLedger();
            renderKPIs();
            toast(`Party "${name}" added ✓`);
          },
        },
      ],
    });
  }

  // ---- REPORTS HUB ----
  let lastReportExport = null;

  function renderReports() {
    const from = $("rep-from").value;
    const to = $("rep-to").value;
    const box = $("report-content");
    document.querySelectorAll("[data-rtab]").forEach((b) => b.classList.toggle("active", b.dataset.rtab === activeReportTab));

    if (activeReportTab === "gst") {
      const r = window.VyntentoReports.computeGstReport(state, from, to);
      box.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card dark"><div class="kpi-label">Sales GST Collected</div><div class="kpi-val">₹${money(r.salesGst)}</div><div class="kpi-sub">Taxable: ₹${money(r.salesTaxable)}</div></div>
          <div class="kpi-card accent"><div class="kpi-label">Purchase GST (Input)</div><div class="kpi-val">₹${money(r.purchaseGst)}</div><div class="kpi-sub">Taxable: ₹${money(r.purchaseTaxable)}</div></div>
          <div class="kpi-card gold"><div class="kpi-label">Net GST Payable</div><div class="kpi-val">₹${money(r.netGstPayable)}</div><div class="kpi-sub">Sales GST − Purchase GST</div></div>
          <div class="kpi-card"><div class="kpi-label">Gross Sales</div><div class="kpi-val">₹${money(r.salesGross)}</div><div class="kpi-sub">${r.bills.length} bill(s) in range</div></div>
        </div>
        <div class="card">
          <div class="card-head"><h2 class="card-title">GST Slab-Wise Summary (Sales)</h2></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>GST Slab</th><th class="num">Taxable Value</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total GST</th></tr></thead>
            <tbody>${r.slabs.length ? r.slabs.map((s) => `<tr><td><strong>${s.gstPct}%</strong></td><td class="num">₹${money(s.taxable)}</td><td class="num">₹${money(s.cgst)}</td><td class="num">₹${money(s.sgst)}</td><td class="num"><strong>₹${money(s.gstAmt)}</strong></td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state">No sales in selected date range.</div></td></tr>`}</tbody>
          </table></div>
        </div>`;
      lastReportExport = {
        title: "GST Report (Sales vs Purchase)",
        filename: `vyntento-gst-report-${todayISO()}.csv`,
        headers: ["GST Slab %", "Taxable Value", "CGST", "SGST", "Total GST"],
        rows: r.slabs.map((s) => [s.gstPct, s.taxable.toFixed(2), s.cgst.toFixed(2), s.sgst.toFixed(2), s.gstAmt.toFixed(2)]),
        printHtml: `<table class="inv-a4-table"><thead><tr><th>Summary</th><th class="num">Amount</th></tr></thead><tbody><tr><td>Sales GST Collected</td><td class="num">₹${money(r.salesGst)}</td></tr><tr><td>Purchase GST (Input)</td><td class="num">₹${money(r.purchaseGst)}</td></tr><tr><td><strong>Net GST Payable</strong></td><td class="num"><strong>₹${money(r.netGstPayable)}</strong></td></tr></tbody></table>` +
          `<table class="inv-a4-table"><thead><tr><th>Slab</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total GST</th></tr></thead><tbody>${r.slabs.map((s) => `<tr><td>${s.gstPct}%</td><td class="num">₹${money(s.taxable)}</td><td class="num">₹${money(s.cgst)}</td><td class="num">₹${money(s.sgst)}</td><td class="num">₹${money(s.gstAmt)}</td></tr>`).join("")}</tbody></table>`,
      };
    } else if (activeReportTab === "profit") {
      const r = window.VyntentoReports.computeProfitReport(state, from, to);
      box.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card dark"><div class="kpi-label">Net Profit <span class="hi">(मुनाफ़ा)</span></div><div class="kpi-val">₹${money(r.netProfit)}</div><div class="kpi-sub">Margin: ${r.marginPct.toFixed(1)}%</div></div>
          <div class="kpi-card accent"><div class="kpi-label">Net Sales Revenue</div><div class="kpi-val">₹${money(r.revenue)}</div><div class="kpi-sub">Gross incl. GST: ₹${money(r.grossSales)}</div></div>
          <div class="kpi-card"><div class="kpi-label">Cost of Goods (COGS)</div><div class="kpi-val">₹${money(r.cogs)}</div><div class="kpi-sub">Based on purchase cost</div></div>
          <div class="kpi-card gold"><div class="kpi-label">Discounts Given</div><div class="kpi-val">₹${money(r.discounts)}</div><div class="kpi-sub">${r.billCount} bill(s)</div></div>
        </div>
        <div class="split-grid">
          <div class="card"><div class="card-head"><h2 class="card-title">Daily Profit Breakdown</h2></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th class="num">Bills</th><th class="num">Revenue</th><th class="num">COGS</th><th class="num">Profit</th></tr></thead>
            <tbody>${r.daily.map((d) => `<tr><td>${esc(d.key)}</td><td class="num">${d.bills}</td><td class="num">₹${money(d.revenue)}</td><td class="num">₹${money(d.cogs)}</td><td class="num"><strong>₹${money(d.profit)}</strong></td></tr>`).join("") || `<tr><td colspan="5"><div class="empty-state">No data.</div></td></tr>`}</tbody></table></div>
          </div>
          <div class="card"><div class="card-head"><h2 class="card-title">Monthly Profit Breakdown</h2></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Month</th><th class="num">Bills</th><th class="num">Revenue</th><th class="num">COGS</th><th class="num">Profit</th></tr></thead>
            <tbody>${r.monthly.map((d) => `<tr><td>${esc(d.key)}</td><td class="num">${d.bills}</td><td class="num">₹${money(d.revenue)}</td><td class="num">₹${money(d.cogs)}</td><td class="num"><strong>₹${money(d.profit)}</strong></td></tr>`).join("") || `<tr><td colspan="5"><div class="empty-state">No data.</div></td></tr>`}</tbody></table></div>
          </div>
        </div>`;
      lastReportExport = {
        title: "Profit Report (मुनाफ़ा)",
        filename: `vyntento-profit-report-${todayISO()}.csv`,
        headers: ["Date", "Bills", "Revenue", "COGS", "Profit"],
        rows: r.daily.map((d) => [d.key, d.bills, d.revenue.toFixed(2), d.cogs.toFixed(2), d.profit.toFixed(2)]),
        printHtml: `<table class="inv-a4-table"><thead><tr><th>Date</th><th class="num">Bills</th><th class="num">Revenue</th><th class="num">COGS</th><th class="num">Profit</th></tr></thead><tbody>${r.daily.map((d) => `<tr><td>${esc(d.key)}</td><td class="num">${d.bills}</td><td class="num">₹${money(d.revenue)}</td><td class="num">₹${money(d.cogs)}</td><td class="num">₹${money(d.profit)}</td></tr>`).join("")}</tbody></table>`,
      };
    } else if (activeReportTab === "expiry") {
      const r = window.VyntentoReports.computeExpiryReport(state);
      const alertRows = [...r.expired, ...r.expiring30, ...r.expiring90];
      box.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card" style="background:var(--danger-soft)"><div class="kpi-label">Expired</div><div class="kpi-val" style="color:var(--danger)">${r.expired.length}</div><div class="kpi-sub">Stop selling immediately</div></div>
          <div class="kpi-card gold"><div class="kpi-label">Expiring ≤ 30 Days</div><div class="kpi-val">${r.expiring30.length}</div><div class="kpi-sub">Priority return/clearance</div></div>
          <div class="kpi-card accent"><div class="kpi-label">Expiring 31–90 Days</div><div class="kpi-val">${r.expiring90.length}</div><div class="kpi-sub">Monitor stock closely</div></div>
          <div class="kpi-card dark"><div class="kpi-label">Stock Value at Risk</div><div class="kpi-val">₹${money(r.riskCost)}</div><div class="kpi-sub">At purchase cost</div></div>
        </div>
        <div class="card"><div class="card-head"><h2 class="card-title">Expiry Tracking List <span class="hi">(एक्सपायरी रिपोर्ट)</span></h2></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Medicine</th><th>Batch</th><th>Expiry</th><th class="num">Days Left</th><th class="num">Qty</th><th class="num">Cost Value</th><th>Status</th></tr></thead>
            <tbody>${alertRows.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td>${esc(m.batch)}</td><td>${esc(m.expiry)}</td><td class="num">${m.daysLeft}</td><td class="num">${m.stock}</td><td class="num">₹${money(m.valueAtCost)}</td><td><span class="tag ${m.daysLeft < 0 ? "tag-danger" : (m.daysLeft <= 30 ? "tag-warn" : "tag-gold")}">${m.daysLeft < 0 ? "Expired" : "Near Expiry"}</span></td></tr>`).join("") || `<tr><td colspan="7"><div class="empty-state">No expiring medicines right now.</div></td></tr>`}</tbody>
          </table></div>
        </div>`;
      lastReportExport = {
        title: "Expiry Report (एक्सपायरी)",
        filename: `vyntento-expiry-report-${todayISO()}.csv`,
        headers: ["Medicine", "Batch", "Expiry", "Days Left", "Stock Qty", "Cost Value"],
        rows: alertRows.map((m) => [m.name, m.batch, m.expiry, m.daysLeft, m.stock, m.valueAtCost.toFixed(2)]),
        printHtml: `<table class="inv-a4-table"><thead><tr><th>Medicine</th><th>Batch</th><th>Expiry</th><th class="num">Days Left</th><th class="num">Qty</th><th class="num">Cost Value</th></tr></thead><tbody>${alertRows.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.batch)}</td><td>${esc(m.expiry)}</td><td class="num">${m.daysLeft}</td><td class="num">${m.stock}</td><td class="num">₹${money(m.valueAtCost)}</td></tr>`).join("")}</tbody></table>`,
      };
    } else {
      const r = window.VyntentoReports.computeCreditReport(state);
      box.innerHTML = `
        <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <div class="kpi-card gold"><div class="kpi-label">Total Pending Credit <span class="hi">(कुल उधार)</span></div><div class="kpi-val">₹${money(r.totalPending)}</div></div>
          <div class="kpi-card dark"><div class="kpi-label">Active Due Parties</div><div class="kpi-val">${r.activeDueCount}</div></div>
          <div class="kpi-card accent"><div class="kpi-label">Total Parties</div><div class="kpi-val">${r.parties.length}</div></div>
        </div>
        <div class="card"><div class="card-head"><h2 class="card-title">Outstanding Customer Dues <span class="hi">(उधार रिपोर्ट)</span></h2></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Party</th><th>Note</th><th>Last Activity</th><th class="num">Total Credit</th><th class="num">Paid</th><th class="num">Balance Due</th></tr></thead>
            <tbody>${r.parties.map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td>${esc(p.note)}</td><td>${esc(p.lastDate)}</td><td class="num">₹${money(p.totalCredit)}</td><td class="num">₹${money(p.totalPaid)}</td><td class="num"><strong style="color:${p.balance > 0 ? "var(--danger)" : "var(--lime-dark)"}">₹${money(p.balance)}</strong></td></tr>`).join("") || `<tr><td colspan="6"><div class="empty-state">No credit parties yet.</div></td></tr>`}</tbody>
          </table></div>
        </div>`;
      lastReportExport = {
        title: "Credit Report (उधार)",
        filename: `vyntento-credit-report-${todayISO()}.csv`,
        headers: ["Party", "Note", "Last Date", "Total Credit", "Total Paid", "Balance Due"],
        rows: r.parties.map((p) => [p.name, p.note, p.lastDate, p.totalCredit.toFixed(2), p.totalPaid.toFixed(2), p.balance.toFixed(2)]),
        printHtml: `<table class="inv-a4-table"><thead><tr><th>Party</th><th>Last Date</th><th class="num">Credit</th><th class="num">Paid</th><th class="num">Balance Due</th></tr></thead><tbody>${r.parties.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.lastDate)}</td><td class="num">₹${money(p.totalCredit)}</td><td class="num">₹${money(p.totalPaid)}</td><td class="num">₹${money(p.balance)}</td></tr>`).join("")}</tbody></table>`,
      };
    }
  }

  // ---- SYNC VIEW ----
  function renderSyncView() {
    const s = window.VyntentoSync.getStatusSummary(state);
    $("sync-kpi-status").textContent = s.label;
    $("sync-kpi-detail").textContent = s.detail;
    $("sync-kpi-last").textContent = s.lastSyncedAt ? window.VyntentoSync.formatTime(s.lastSyncedAt) : "Never";
    $("sync-kpi-queue").textContent = s.queued;
    $("sync-kpi-mode").textContent = (state.store.syncEndpointUrl || "").trim() ? "Live API" : "Not Set";

    const q = (state.sync && state.sync.queue) || [];
    $("sync-queue-list").innerHTML = q.length
      ? `<table class="data-table"><thead><tr><th>Reason</th><th>Queued At</th></tr></thead><tbody>${[...q].reverse().slice(0, 15).map((item) => `<tr><td><code>${esc(item.reason)}</code></td><td>${esc(window.VyntentoSync.formatTime(item.createdAt))}</td></tr>`).join("")}</tbody></table>`
      : `<div class="empty-state"><strong>Queue is empty</strong>All updates are synced or ready when you connect a Sync API.</div>`;

    $("sync-payload-pre").textContent = JSON.stringify(window.VyntentoSync.buildPayload(state), null, 2);
  }

  // ---- SETTINGS ----
  async function renderSettings() {
    const st = state.store;
    $("set-store-name").value = st.storeName || "";
    $("set-owner-name").value = st.ownerName || "";
    $("set-gstin").value = st.gstin || "";
    $("set-dl").value = st.dlNumber || "";
    $("set-address").value = st.address || "";
    $("set-prefix").value = st.invoicePrefix || "INV";
    $("set-thermal-width").value = st.thermalWidth || "80mm";
    $("set-whatsapp").value = st.whatsappUrl || "https://wa.me/";
    $("set-website").value = st.storeWebsiteUrl || "https://vyntento.site";
    $("set-sync-url").value = st.syncEndpointUrl || "";

    const info = await window.VyntentoDB.getInfo();
    $("db-info-box").innerHTML = `
      <div><strong>Engine:</strong> ${esc(info.engine)}</div>
      <div><strong>Location:</strong> <code>${esc(info.path)}</code></div>
      <div><strong>Records:</strong> ${state.medicines.length} medicines • ${state.bills.length} bills • ${state.parties.length} parties</div>`;
  }

  function refreshAll() {
    updateWhatsappLinks();
    updateSyncUI();
    renderKPIs();
  }

  function wireEvents() {
    document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    document.querySelectorAll("[data-goto]").forEach((el) => {
      el.addEventListener("click", () => switchView(el.dataset.goto));
    });
    $("menu-toggle").addEventListener("click", () => $("sidebar").classList.toggle("open"));
    $("modal-close").addEventListener("click", closeModal);
    $("modal-backdrop").addEventListener("click", (e) => { if (e.target === $("modal-backdrop")) closeModal(); });

    const ps = $("pos-search");
    ps.addEventListener("input", () => updateSearchDropdown(ps.value));
    ps.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && lastSearchMatches.length) {
        e.preventDefault();
        searchFocusIdx = (searchFocusIdx + 1) % lastSearchMatches.length;
        updateSearchDropdown(ps.value);
      } else if (e.key === "ArrowUp" && lastSearchMatches.length) {
        e.preventDefault();
        searchFocusIdx = (searchFocusIdx - 1 + lastSearchMatches.length) % lastSearchMatches.length;
        updateSearchDropdown(ps.value);
      } else if (e.key === "Enter" && lastSearchMatches.length) {
        e.preventDefault();
        addMedToCart(lastSearchMatches[Math.max(0, searchFocusIdx)]);
      } else if (e.key === "Escape") {
        $("pos-search-results").classList.add("hidden");
      }
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".pos-search-bar")) $("pos-search-results").classList.add("hidden");
    });

    document.querySelectorAll(".pay-btn[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        paymentMode = btn.dataset.mode;
        document.querySelectorAll(".pay-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $("pos-party-wrap").classList.toggle("hidden", paymentMode !== "Credit");
      });
    });

    $("btn-clear-cart").addEventListener("click", () => { cart = []; renderCart(); });
    $("btn-save-print-bill").addEventListener("click", () => saveBill({ openPrintModal: true }));
    $("btn-save-only-bill").addEventListener("click", () => saveBill({ openPrintModal: false }));

    $("bills-search").addEventListener("input", renderBills);
    $("btn-export-bills-csv").addEventListener("click", async () => {
      await window.VyntentoReports.exportCsv(
        `vyntento-bills-${todayISO()}.csv`,
        ["Bill No", "Date", "Time", "Customer", "Mode", "Taxable", "GST", "Grand Total"],
        state.bills.map((b) => [b.billNo, b.date, b.time, b.customerName, b.paymentMode, b.taxableTotal, b.gstTotal, b.grandTotal])
      );
      toast("Bills CSV exported ✓");
    });

    $("inv-search").addEventListener("input", renderInventory);
    $("inv-filter").addEventListener("change", renderInventory);
    $("btn-add-med").addEventListener("click", () => openMedModal(null));
    $("btn-export-inv-csv").addEventListener("click", async () => {
      await window.VyntentoReports.exportCsv(
        `vyntento-inventory-${todayISO()}.csv`,
        ["Name", "Salt", "Manufacturer", "Batch", "Expiry", "MRP", "Purchase Cost", "Sale Rate", "GST %", "Stock"],
        state.medicines.map((m) => [m.name, m.salt, m.manufacturer, m.batch, m.expiry, m.mrp, m.purchaseCost, m.saleRate, m.gstPercent, m.stock])
      );
      toast("Inventory CSV exported ✓");
    });

    $("btn-add-purchase").addEventListener("click", openPurchaseModal);
    $("btn-add-party").addEventListener("click", openNewPartyModal);
    $("btn-record-credit").addEventListener("click", () => openLedgerEntryModal("credit"));
    $("btn-record-payment").addEventListener("click", () => openLedgerEntryModal("payment"));

    document.querySelectorAll("[data-rtab]").forEach((btn) => {
      btn.addEventListener("click", () => { activeReportTab = btn.dataset.rtab; renderReports(); });
    });
    $("rep-from").addEventListener("change", renderReports);
    $("rep-to").addEventListener("change", renderReports);
    $("btn-rep-csv").addEventListener("click", async () => {
      if (!lastReportExport) return;
      await window.VyntentoReports.exportCsv(lastReportExport.filename, lastReportExport.headers, lastReportExport.rows);
      toast("Report CSV exported ✓");
    });
    $("btn-rep-print").addEventListener("click", () => {
      if (!lastReportExport) return;
      window.VyntentoReports.printReport(lastReportExport.title, `Period: ${$("rep-from").value || "All"} to ${$("rep-to").value || "All"}`, lastReportExport.printHtml, state.store);
    });

    const triggerSync = async () => {
      const res = await window.VyntentoSync.syncNow({ manual: true });
      if (res.ok) toast(`Synced ${res.pushed} medicines live ✓`);
      else if (res.offline) toast(res.message, "warn");
      else if (res.unconfigured) toast(res.message, "warn");
      else if (res.error) toast(`Sync failed: ${res.error} (stays in queue)`, "err");
      if (activeView === "sync") renderSyncView();
    };
    $("btn-sync-now").addEventListener("click", triggerSync);
    $("btn-sync-tab-now").addEventListener("click", triggerSync);

    $("btn-save-settings").addEventListener("click", async () => {
      state.store.storeName = $("set-store-name").value.trim();
      state.store.ownerName = $("set-owner-name").value.trim();
      state.store.gstin = $("set-gstin").value.trim();
      state.store.dlNumber = $("set-dl").value.trim();
      state.store.address = $("set-address").value.trim();
      state.store.invoicePrefix = $("set-prefix").value.trim() || "INV";
      state.store.thermalWidth = $("set-thermal-width").value;
      state.store.whatsappUrl = $("set-whatsapp").value.trim() || "https://wa.me/";
      await persist();
      updateWhatsappLinks();
      renderSetupBanner();
      toast("Store settings saved ✓");
    });

    $("btn-save-sync-settings").addEventListener("click", async () => {
      state.store.storeWebsiteUrl = $("set-website").value.trim() || "https://vyntento.site";
      state.store.syncEndpointUrl = $("set-sync-url").value.trim();
      await persist();
      updateSyncUI();
      toast("Sync API settings saved ✓");
      if (activeView === "sync") renderSyncView();
    });

    $("btn-backup-json").addEventListener("click", async () => {
      await window.VyntentoDB.exportTextFile(
        `vyntento-backup-${todayISO()}.json`,
        JSON.stringify(state, null, 2),
        "application/json",
        [{ name: "JSON Backup", extensions: ["json"] }]
      );
      toast("Local DB backup exported ✓");
    });

    $("btn-reset-seed").addEventListener("click", () => {
      openModal({
        title: "Clear All Local Data?",
        small: true,
        bodyHtml: `<p style="margin:0">This permanently clears all bills, medicines, purchases, and credit ledger entries on this computer. Export a JSON backup first!</p>`,
        buttons: [
          { label: "Cancel", onClick: closeModal },
          {
            label: "Clear Data",
            className: "btn-danger",
            onClick: async () => {
              state = await window.VyntentoDB.resetToSeed();
              cart = [];
              selectedPartyId = null;
              closeModal();
              refreshAll();
              switchView("pos");
              toast("All local data cleared.");
            },
          },
        ],
      });
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "F2") { e.preventDefault(); switchView("pos"); }
      else if (e.key === "F3") { e.preventDefault(); switchView("bills"); }
      else if (e.key === "F6") { e.preventDefault(); switchView("inventory"); }
      else if (e.key === "Escape" && !$("modal-backdrop").classList.contains("hidden")) { closeModal(); }
    });
  }

  async function init() {
    state = await window.VyntentoDB.load();
    const d = new Date();
    d.setDate(d.getDate() - 30);
    $("rep-from").value = d.toISOString().slice(0, 10);
    $("rep-to").value = todayISO();

    wireEvents();
    window.VyntentoSync.start({
      getState: () => state,
      persist,
      onChange: updateSyncUI,
    });
    refreshAll();
    const initialView = (window.location.hash || "").replace("#", "");
    switchView(VIEW_META[initialView] ? initialView : "pos");
  }

  init();
})();
