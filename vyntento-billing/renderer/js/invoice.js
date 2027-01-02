/* Printable & Shareable GST Invoice Generator (Thermal 58mm / 80mm & A4)
   Strictly avoids hardcoded phone numbers — uses configurable WhatsApp URL. */
(function (global) {
  "use strict";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(n) {
    const v = Number(n) || 0;
    return v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function buildGstBreakdown(items) {
    const map = {};
    (items || []).forEach((it) => {
      const pct = Number(it.gstPct) || 0;
      if (!map[pct]) map[pct] = { gstPct: pct, taxable: 0, gstAmt: 0, cgst: 0, sgst: 0 };
      const taxable = Number(it.taxable) || 0;
      const gstAmt = Number(it.gstAmt) || 0;
      map[pct].taxable += taxable;
      map[pct].gstAmt += gstAmt;
      map[pct].cgst += gstAmt / 2;
      map[pct].sgst += gstAmt / 2;
    });
    return Object.values(map).sort((a, b) => a.gstPct - b.gstPct);
  }

  function renderThermalHTML(bill, store, width) {
    const w = width === "58mm" ? "58mm" : "80mm";
    const slabs = buildGstBreakdown(bill.items);
    const itemsHtml = (bill.items || [])
      .map(
        (it) => `
        <div class="inv-t-item">
          <div class="inv-t-name">${escapeHtml(it.name)}</div>
          <div class="inv-t-row">
            <span>${it.qty} × ₹${money(it.rate)} ${it.discPct ? `(-${it.discPct}%)` : ""}</span>
            <span>₹${money(it.total)}</span>
          </div>
          <div class="inv-t-meta">Batch: ${escapeHtml(it.batch || "-")} | GST ${it.gstPct}% | MRP ₹${money(it.mrp)}</div>
        </div>`
      )
      .join("");

    const slabsHtml = slabs
      .map(
        (s) => `
        <div class="inv-t-row inv-t-sm">
          <span>GST ${s.gstPct}% (C+S)</span>
          <span>₹${money(s.taxable)} | ₹${money(s.gstAmt)}</span>
        </div>`
      )
      .join("");

    return `
      <div class="inv-thermal inv-thermal-${w === "58mm" ? "58" : "80"}">
        <div class="inv-t-center inv-t-title">${escapeHtml(store.storeName || "Medical Store")}</div>
        <div class="inv-t-center inv-t-sm">${escapeHtml(store.address || "")}</div>
        <div class="inv-t-center inv-t-sm">DL: ${escapeHtml(store.dlNumber || "-")}</div>
        <div class="inv-t-center inv-t-sm">GSTIN: ${escapeHtml(store.gstin || "-")}</div>
        <div class="inv-t-line"></div>
        <div class="inv-t-row inv-t-sm"><span><strong>Bill:</strong> ${escapeHtml(bill.billNo)}</span><span>${escapeHtml(bill.date)} ${escapeHtml(bill.time || "")}</span></div>
        <div class="inv-t-row inv-t-sm"><span><strong>Cust:</strong> ${escapeHtml(bill.customerName || "Walk-in")}</span><span>${escapeHtml(bill.paymentMode || "Cash")}</span></div>
        <div class="inv-t-line"></div>
        ${itemsHtml}
        <div class="inv-t-line"></div>
        <div class="inv-t-row inv-t-sm"><span>Taxable Value</span><span>₹${money(bill.taxableTotal)}</span></div>
        <div class="inv-t-row inv-t-sm"><span>Total GST</span><span>₹${money(bill.gstTotal)}</span></div>
        ${bill.discountTotal > 0 ? `<div class="inv-t-row inv-t-sm"><span>Discount</span><span>-₹${money(bill.discountTotal)}</span></div>` : ""}
        <div class="inv-t-row inv-t-grand"><span>GRAND TOTAL</span><span>₹${money(bill.grandTotal)}</span></div>
        <div class="inv-t-line"></div>
        <div class="inv-t-sm"><strong>GST Summary (Taxable | Tax)</strong></div>
        ${slabsHtml}
        <div class="inv-t-line"></div>
        <div class="inv-t-center inv-t-sm">Thank you! Get well soon / धन्यवाद</div>
        <div class="inv-t-center inv-t-xs">Billing by Vyntento • vyntento.site</div>
      </div>`;
  }

  function renderA4HTML(bill, store) {
    const slabs = buildGstBreakdown(bill.items);
    const rowsHtml = (bill.items || [])
      .map(
        (it, idx) => `
        <tr>
          <td class="num">${idx + 1}</td>
          <td><strong>${escapeHtml(it.name)}</strong></td>
          <td>${escapeHtml(it.batch || "-")}</td>
          <td class="num">${it.qty}</td>
          <td class="num">₹${money(it.mrp)}</td>
          <td class="num">₹${money(it.rate)}</td>
          <td class="num">${it.discPct || 0}%</td>
          <td class="num">₹${money(it.taxable)}</td>
          <td class="num">${it.gstPct}%</td>
          <td class="num">₹${money(it.gstAmt)}</td>
          <td class="num"><strong>₹${money(it.total)}</strong></td>
        </tr>`
      )
      .join("");

    const slabRows = slabs
      .map(
        (s) => `
        <tr>
          <td>${s.gstPct}% GST</td>
          <td class="num">₹${money(s.taxable)}</td>
          <td class="num">${s.gstPct / 2}% (₹${money(s.cgst)})</td>
          <td class="num">${s.gstPct / 2}% (₹${money(s.sgst)})</td>
          <td class="num">₹${money(s.gstAmt)}</td>
        </tr>`
      )
      .join("");

    return `
      <div class="inv-a4">
        <div class="inv-a4-head">
          <div>
            <div class="inv-a4-tag">TAX INVOICE / GST बिल</div>
            <h2 class="inv-a4-store">${escapeHtml(store.storeName || "Medical Store")}</h2>
            <p class="inv-a4-muted">${escapeHtml(store.address || "")}</p>
            <p class="inv-a4-muted"><strong>DL No.:</strong> ${escapeHtml(store.dlNumber || "-")}</p>
            <p class="inv-a4-muted"><strong>GSTIN:</strong> ${escapeHtml(store.gstin || "-")}</p>
          </div>
          <div class="inv-a4-meta">
            <div><span>Invoice No.</span><strong>${escapeHtml(bill.billNo)}</strong></div>
            <div><span>Date / Time</span><strong>${escapeHtml(bill.date)} ${escapeHtml(bill.time || "")}</strong></div>
            <div><span>Customer</span><strong>${escapeHtml(bill.customerName || "Walk-in Customer")}</strong></div>
            <div><span>Payment Mode</span><strong>${escapeHtml(bill.paymentMode || "Cash")}</strong></div>
          </div>
        </div>

        <table class="inv-a4-table">
          <thead>
            <tr>
              <th class="num">#</th>
              <th>Medicine</th>
              <th>Batch</th>
              <th class="num">Qty</th>
              <th class="num">MRP</th>
              <th class="num">Rate</th>
              <th class="num">Disc</th>
              <th class="num">Taxable</th>
              <th class="num">GST %</th>
              <th class="num">GST Amt</th>
              <th class="num">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="inv-a4-bottom">
          <div class="inv-a4-slabs">
            <div class="inv-a4-subhead">GST Slab Summary</div>
            <table class="inv-a4-table inv-a4-table-sm">
              <thead>
                <tr><th>Slab</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total GST</th></tr>
              </thead>
              <tbody>${slabRows}</tbody>
            </table>
          </div>
          <div class="inv-a4-totals">
            <div><span>Subtotal</span><span>₹${money(bill.subtotal + (bill.discountTotal || 0))}</span></div>
            <div><span>Discount</span><span>-₹${money(bill.discountTotal || 0)}</span></div>
            <div><span>Taxable Amount</span><span>₹${money(bill.taxableTotal)}</span></div>
            <div><span>CGST + SGST</span><span>₹${money(bill.gstTotal)}</span></div>
            <div class="inv-a4-grand"><span>Grand Total</span><span>₹${money(bill.grandTotal)}</span></div>
          </div>
        </div>

        <div class="inv-a4-foot">
          <div>
            <strong>Thank you for visiting!</strong><br>
            <span>Medicines once sold are exchanged as per store policy with valid batch & bill.</span>
          </div>
          <div class="inv-a4-sign">
            <div>For ${escapeHtml(store.storeName || "Medical Store")}</div>
            <div class="inv-a4-sign-line">Authorised Signatory</div>
          </div>
        </div>
        <div class="inv-a4-brand">Generated by Vyntento Pharmacy Billing • vyntento.site</div>
      </div>`;
  }

  function buildWhatsappShareUrl(bill, store) {
    const base = (store && store.whatsappUrl ? store.whatsappUrl : "https://wa.me/").trim() || "https://wa.me/";
    const lines = [
      `*${store.storeName || "Pharmacy"} — GST Bill*`,
      `Bill No: ${bill.billNo} | Date: ${bill.date}`,
      `Customer: ${bill.customerName || "Walk-in"}`,
      `Payment: ${bill.paymentMode || "Cash"}`,
      `---`,
      ...(bill.items || []).map((it) => `${it.name} x${it.qty} = ₹${money(it.total)}`),
      `---`,
      `GST Total: ₹${money(bill.gstTotal)}`,
      `*Grand Total: ₹${money(bill.grandTotal)}*`,
      ``,
      `Powered by Vyntento (vyntento.site)`,
    ];
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}text=${encodeURIComponent(lines.join("\n"))}`;
  }

  async function printHtml(html, mode) {
    const root = document.getElementById("print-root");
    if (!root) return;
    root.innerHTML = html;
    document.body.dataset.printMode = mode || "a4";
    await new Promise((r) => setTimeout(r, 60));
    if (global.vyntentoDesktop && global.vyntentoDesktop.printCurrent) {
      await global.vyntentoDesktop.printCurrent({});
    } else {
      window.print();
    }
    setTimeout(() => {
      root.innerHTML = "";
      delete document.body.dataset.printMode;
    }, 300);
  }

  global.VyntentoInvoice = {
    escapeHtml,
    money,
    buildGstBreakdown,
    renderThermalHTML,
    renderA4HTML,
    buildWhatsappShareUrl,
    printHtml,
  };
})(window);