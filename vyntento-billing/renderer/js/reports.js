/* Reports Engine: GST, Profit (मुनाफ़ा), Expiry (एक्सपायरी), and Credit (उधार) Reports
   Includes UTF-8 BOM CSV export (Excel-friendly for Hindi/Devanagari) and print PDF support. */
(function (global) {
  "use strict";

  function inRange(dateStr, fromDate, toDate) {
    if (!dateStr) return false;
    if (fromDate && dateStr < fromDate) return false;
    if (toDate && dateStr > toDate) return false;
    return true;
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 9999;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(target.getTime())) return 9999;
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  }

  function computeGstReport(state, fromDate, toDate) {
    const bills = (state.bills || []).filter((b) => inRange(b.date, fromDate, toDate));
    const purchases = (state.purchases || []).filter((p) => inRange(p.date, fromDate, toDate));

    const slabMap = {};
    let salesTaxable = 0;
    let salesGst = 0;
    let salesGross = 0;

    bills.forEach((b) => {
      salesTaxable += Number(b.taxableTotal) || 0;
      salesGst += Number(b.gstTotal) || 0;
      salesGross += Number(b.grandTotal) || 0;
      (b.items || []).forEach((it) => {
        const pct = Number(it.gstPct) || 0;
        if (!slabMap[pct]) slabMap[pct] = { gstPct: pct, taxable: 0, cgst: 0, sgst: 0, gstAmt: 0 };
        slabMap[pct].taxable += Number(it.taxable) || 0;
        slabMap[pct].gstAmt += Number(it.gstAmt) || 0;
        slabMap[pct].cgst += (Number(it.gstAmt) || 0) / 2;
        slabMap[pct].sgst += (Number(it.gstAmt) || 0) / 2;
      });
    });

    let purchaseTaxable = 0;
    let purchaseGst = 0;
    let purchaseGross = 0;
    purchases.forEach((p) => {
      purchaseTaxable += Number(p.taxable) || 0;
      purchaseGst += Number(p.gstAmt) || 0;
      purchaseGross += Number(p.total) || 0;
    });

    return {
      salesTaxable,
      salesGst,
      salesGross,
      purchaseTaxable,
      purchaseGst,
      purchaseGross,
      netGstPayable: salesGst - purchaseGst,
      slabs: Object.values(slabMap).sort((a, b) => a.gstPct - b.gstPct),
      bills,
      purchases,
    };
  }

  function computeProfitReport(state, fromDate, toDate) {
    const bills = (state.bills || []).filter((b) => inRange(b.date, fromDate, toDate));
    let revenue = 0;
    let cogs = 0;
    let discounts = 0;
    let gst = 0;

    const byDay = {};
    const byMonth = {};

    bills.forEach((b) => {
      const rev = Number(b.taxableTotal) || 0;
      const gross = Number(b.grandTotal) || 0;
      const cost = Number(b.cogsTotal) || 0;
      const disc = Number(b.discountTotal) || 0;
      const tax = Number(b.gstTotal) || 0;
      const profit = rev - cost;

      revenue += rev;
      cogs += cost;
      discounts += disc;
      gst += tax;

      const day = b.date || "Unknown";
      if (!byDay[day]) byDay[day] = { key: day, bills: 0, gross: 0, revenue: 0, cogs: 0, profit: 0 };
      byDay[day].bills += 1;
      byDay[day].gross += gross;
      byDay[day].revenue += rev;
      byDay[day].cogs += cost;
      byDay[day].profit += profit;

      const month = day.slice(0, 7);
      if (!byMonth[month]) byMonth[month] = { key: month, bills: 0, gross: 0, revenue: 0, cogs: 0, profit: 0 };
      byMonth[month].bills += 1;
      byMonth[month].gross += gross;
      byMonth[month].revenue += rev;
      byMonth[month].cogs += cost;
      byMonth[month].profit += profit;
    });

    const netProfit = revenue - cogs;
    const marginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      billCount: bills.length,
      grossSales: revenue + gst,
      revenue,
      cogs,
      discounts,
      gst,
      netProfit,
      marginPct,
      daily: Object.values(byDay).sort((a, b) => b.key.localeCompare(a.key)),
      monthly: Object.values(byMonth).sort((a, b) => b.key.localeCompare(a.key)),
    };
  }

  function computeExpiryReport(state) {
    const expired = [];
    const expiring30 = [];
    const expiring90 = [];
    const safe = [];

    (state.medicines || []).forEach((m) => {
      const days = daysUntil(m.expiry);
      const stock = Number(m.stock) || 0;
      const valueAtCost = stock * (Number(m.purchaseCost) || 0);
      const valueAtMrp = stock * (Number(m.mrp) || 0);
      const row = Object.assign({}, m, { daysLeft: days, valueAtCost, valueAtMrp });
      if (days < 0) expired.push(row);
      else if (days <= 30) expiring30.push(row);
      else if (days <= 90) expiring90.push(row);
      else safe.push(row);
    });

    expired.sort((a, b) => a.daysLeft - b.daysLeft);
    expiring30.sort((a, b) => a.daysLeft - b.daysLeft);
    expiring90.sort((a, b) => a.daysLeft - b.daysLeft);

    const riskCost = [...expired, ...expiring30, ...expiring90].reduce((s, r) => s + r.valueAtCost, 0);
    return { expired, expiring30, expiring90, safe, riskCost };
  }

  function computeCreditReport(state) {
    const parties = (state.parties || []).map((p) => {
      const ledger = p.ledger || [];
      const last = ledger.length ? ledger[ledger.length - 1] : null;
      const totalCredit = ledger.filter((e) => e.type === "credit").reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const totalPaid = ledger.filter((e) => e.type === "payment").reduce((s, e) => s + (Number(e.amount) || 0), 0);
      return {
        id: p.id,
        name: p.name,
        note: p.note || "",
        balance: Number(p.balance) || 0,
        totalCredit,
        totalPaid,
        lastDate: last ? last.date : "-",
        entries: ledger.length,
      };
    });

    parties.sort((a, b) => b.balance - a.balance);
    const totalPending = parties.reduce((s, p) => s + Math.max(0, p.balance), 0);
    const activeDueCount = parties.filter((p) => p.balance > 0).length;
    return { totalPending, activeDueCount, parties };
  }

  function csvCell(val) {
    const s = String(val == null ? "" : val);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function toCsv(headers, rows) {
    const head = headers.map(csvCell).join(",");
    const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    return "\uFEFF" + head + "\r\n" + body;
  }

  async function exportCsv(filename, headers, rows) {
    const csv = toCsv(headers, rows);
    return await global.VyntentoDB.exportTextFile(filename, csv, "text/csv;charset=utf-8", [
      { name: "CSV File", extensions: ["csv"] },
    ]);
  }

  async function printReport(title, subtitle, bodyHtml, store) {
    const esc = global.VyntentoInvoice.escapeHtml;
    const html = `
      <div class="inv-a4">
        <div class="inv-a4-head">
          <div>
            <div class="inv-a4-tag">VYNTENTO REPORT</div>
            <h2 class="inv-a4-store">${esc(title)}</h2>
            <p class="inv-a4-muted">${esc(subtitle || "")}</p>
          </div>
          <div class="inv-a4-meta">
            <div><span>Store</span><strong>${esc((store && store.storeName) || "Medical Store")}</strong></div>
            <div><span>Generated</span><strong>${new Date().toLocaleString()}</strong></div>
            <div><span>GSTIN</span><strong>${esc((store && store.gstin) || "-")}</strong></div>
          </div>
        </div>
        ${bodyHtml}
        <div class="inv-a4-brand">Vyntento Pharmacy Billing • vyntento.site</div>
      </div>`;
    await global.VyntentoInvoice.printHtml(html, "a4");
  }

  global.VyntentoReports = {
    daysUntil,
    computeGstReport,
    computeProfitReport,
    computeExpiryReport,
    computeCreditReport,
    toCsv,
    exportCsv,
    printReport,
  };
})(window);