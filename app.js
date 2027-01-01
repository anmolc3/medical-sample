(() => {
  "use strict";

  // Sync live storefront with Admin Panel data stored in localStorage (if present)
  const S = window.YPStore;
  const liveData = S ? S.loadData() : null;

  function escHtml(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyLiveDataToStorefront() {
    if (!liveData || !S) return;
    const p = liveData.profile;
    const meds = liveData.medicines;

    // Only mutate DOM if user customized data in Admin Panel, OR always sync table/dates/photo cleanly
    if (S.hasCustomData()) {
      // Brand name & city
      document.title = `${p.firmName} — Public Disclosure & Weekly Stock (UP FSDA)`;
      document.querySelectorAll('header a[href="#top"] span.font-bold, .md\\:hidden a[href="#top"] span.font-bold, footer span.text-\\[17px\\].font-bold, footer p.text-\\[15px\\].font-bold').forEach((el) => {
        el.textContent = p.firmName;
      });
      const cityEl = document.querySelector('header a[href="#top"] span.hidden.lg\\:block');
      if (cityEl && p.cityLabel) cityEl.textContent = p.cityLabel;

      // Pharmacist top card
      const pharmCard = document.getElementById("pharmacist");
      if (pharmCard) {
        const img = pharmCard.querySelector("img");
        if (img && p.pharmacistPhoto) img.src = p.pharmacistPhoto;
        const nameEl = pharmCard.querySelector("p.font-semibold");
        if (nameEl) {
          nameEl.innerHTML = `${escHtml(p.pharmacistName)} <span class="text-[12px] font-medium text-[#525252]">(Appointed Pharmacist)</span>`;
        }
        const metaSpans = pharmCard.querySelectorAll("div.flex-wrap span");
        if (metaSpans[0]) metaSpans[0].textContent = `${p.pharmacistQual} · Reg. ${p.pharmacistReg}`;
        if (metaSpans[1]) metaSpans[1].textContent = p.pharmacistPhotoIsDemo ? "Demo Photo" : "Verified Photo";
        if (metaSpans[2]) metaSpans[2].innerHTML = `• Weekly Stock Updated: <strong>${escHtml(S.formatDateDisplay(p.lastUpdated))}</strong>`;
      }

      // Updated badge on Weekly Stock List
      const updBadge = document.querySelector("#stock-list .hz-updated-badge");
      if (updBadge) updBadge.textContent = `Last Updated: ${S.formatDateDisplay(p.lastUpdated)}`;

      // Sync #disclosure 6-card grid
      const disc = document.getElementById("disclosure");
      if (disc) {
        const cards = disc.querySelectorAll("div.grid > div");
        if (cards[0]) {
          cards[0].innerHTML = `<p class="font-bold text-[#111111]">1. Registered Firm Name</p><p class="mt-1 font-semibold text-[#324E90]">${escHtml(p.firmName)}</p><p class="mt-1 text-[12px] text-[#475569]">GSTIN: ${escHtml(p.gstin || "—")}</p>`;
        }
        if (cards[1]) {
          cards[1].innerHTML = `<p class="font-bold text-[#111111]">2. Drug Licence Numbers &amp; Validity</p><p class="mt-1 text-[#475569]"><strong>Form 20:</strong> ${escHtml(p.form20)}<br><strong>Form 21:</strong> ${escHtml(p.form21)}</p><p class="mt-1 text-[12px] font-semibold text-[#324E90]">Status: ${escHtml(p.licenceStatus)} · Valid Upto: ${escHtml(S.formatDateDisplay(p.validUpto))}</p>`;
        }
        if (cards[2]) {
          cards[2].innerHTML = `<p class="font-bold text-[#111111]">3. Licence Holder Name</p><p class="mt-1 font-semibold text-[#111111]">${escHtml(p.licenceHolder)}</p><p class="mt-1 text-[12px] text-[#475569]">${escHtml(p.address)}</p>`;
        }
        if (cards[3]) {
          cards[3].innerHTML = `<p class="font-bold text-[#111111]">4. Exact Premises Address</p><p class="mt-1 text-[#475569]">${escHtml(p.address)}</p><p class="mt-1 text-[12px] text-[#475569]">${escHtml(p.hours)} · ${escHtml(p.phone)}</p>`;
        }
        if (cards[4]) {
          const pImg = cards[4].querySelector("img");
          if (pImg && p.pharmacistPhoto) pImg.src = p.pharmacistPhoto;
          const div = cards[4].querySelector("div");
          if (div) {
            div.innerHTML = `<p class="font-bold text-[#111111]">5. Appointed Pharmacist</p><p class="mt-0.5 font-semibold text-[#324E90]">${escHtml(p.pharmacistName)}, ${escHtml(p.pharmacistQual)}</p><p class="text-[12px] text-[#475569] break-all">Reg: ${escHtml(p.pharmacistReg)}</p>`;
          }
        }
        if (cards[5]) {
          const strong = cards[5].querySelector("p.font-semibold");
          if (strong) strong.textContent = `Weekly stock refreshed: ${S.formatDateDisplay(p.lastUpdated)}`;
        }
      }

      // Sync Counter QR URL & dynamic QR image
      const urlCode = document.querySelector("#counter-qr .hz-url-display");
      if (urlCode && p.publicUrl) urlCode.textContent = p.publicUrl;
      if (typeof qrcode !== "undefined" && p.publicUrl) {
        const qrCard = document.querySelector("#counter-qr .hz-qr-card");
        if (qrCard) {
          const qr = qrcode(0, "M");
          qr.addData(p.publicUrl);
          qr.make();
          qrCard.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true }).replace(/#000000|black/gi, "#1A2744");
          const svgEl = qrCard.querySelector("svg");
          if (svgEl) { svgEl.style.width = "164px"; svgEl.style.height = "164px"; svgEl.style.display = "block"; }
        }
      }

      // Sync footer copyright & address
      const footCopy = document.querySelector("footer p");
      if (footCopy && footCopy.textContent.includes("©")) {
        footCopy.textContent = `© 2027 ${p.firmName}. UP FSDA Public Disclosure.`;
      }

      // Rebuild Weekly Stock Table from live saved medicines (supports Excel imports!)
      const tbody = document.getElementById("hz-stock-tbody");
      const catSel = document.getElementById("hz-stock-cat");
      if (tbody) {
        tbody.innerHTML = meds
          .map((m) => {
            const pillCls = m.stock === "In Stock" ? "hz-stock-ok" : "hz-stock-low";
            const extraStyle = m.stock === "Out of Stock" ? ' style="background:#FEE2E2;color:#DC2626;"' : "";
            const hay = `${m.brand} ${m.salt} ${m.manufacturer} ${m.category}`.toLowerCase();
            return (
              `<tr id="row-${escHtml(m.id)}" data-cat="${escHtml(m.category)}" data-search="${escHtml(hay)}">` +
              `<td class="hz-td-brand"><div style="font-weight:700;color:#1A2744;">${escHtml(m.brand)}</div><div style="font-size:11px;color:#53A2C7;font-weight:600;">${escHtml(m.category)}</div></td>` +
              `<td>${escHtml(m.salt)}</td>` +
              `<td>${escHtml(m.manufacturer)}</td>` +
              `<td class="whitespace-nowrap">${escHtml(m.packSize)}</td>` +
              `<td class="hz-num whitespace-nowrap">${S.formatINR(m.ptr)}</td>` +
              `<td class="hz-num hz-ptc whitespace-nowrap">${S.formatINR(m.ptc)}</td>` +
              `<td class="hz-num whitespace-nowrap" style="color:#737373;">${S.formatINR(m.mrp)}</td>` +
              `<td class="whitespace-nowrap"><span class="${pillCls}"${extraStyle}>${escHtml(m.stock)}</span></td>` +
              `</tr>`
            );
          })
          .join("");
      }
      if (catSel) {
        const counts = {};
        meds.forEach((m) => { counts[m.category] = (counts[m.category] || 0) + 1; });
        const cats = Object.keys(counts);
        catSel.innerHTML =
          `<option value="All">All Categories (${meds.length})</option>` +
          cats.map((c) => `<option value="${escHtml(c)}">${escHtml(c)} (${counts[c]})</option>`).join("");
      }
    }
  }
  applyLiveDataToStorefront();

  const SEARCH_PHRASES = [
    '"Dolo 650"',
    '"Paracetamol"',
    '"BP Monitor"',
    '"Vitamin C"',
    '"Omron"',
  ];

  const ACCORDION_DATA = {
    "Pharmacy Information": {
      content:
        "Your Pharmacy (Demo Placeholder) • Licence Holder: Mrs. Sunita Verma (Proprietor) • Shop No. 12, Shastri Nagar, Meerut, Uttar Pradesh - 250004 (Demo) • Mon – Sun: 8:00 AM – 10:00 PM",
      link: { label: "View Public Disclosure", href: "#disclosure" },
    },
    "Licence Details": {
      content:
        "Form 20: UP-MRT-20-DEMO-0000 • Form 21: UP-MRT-21-DEMO-0000 • Status: Active (Valid Upto: 31 Dec 2030 — Demo Placeholder)",
      link: { label: "Store & Licence Details", href: "#disclosure" },
    },
    "Registered Pharmacist": {
      content:
        "Dr. Priya Sharma, B.Pharm (Demo Pharmacist) • Reg: UPPC-REG-DEMO-00000 (Demo Placeholder)",
      link: { label: "View Pharmacist Photo & Info", href: "#pharmacist" },
    },
    "Regulatory Disclosures": {
      content:
        "UP FSDA Circular No. FSDA/OC/2026-27/3208 (dated 1 Oct 2026, effective 1 Nov 2026). Public disclosure only — no login, app download, or online medicine sales required.",
      link: { label: "View Disclosures", href: "#disclosure" },
    },
    Policies: {
      links: [
        { label: "Weekly Medicine Stock List", href: "#stock-list" },
        { label: "QR", href: "qr-standee.html" },
        { label: "Pharmacy & Licence Disclosure", href: "#disclosure" },
      ],
    },
    "Customer Support": {
      links: [
        { label: "Counter Contact & Hours", href: "#disclosure" },
        { label: "Weekly Stock & PTR/PTC", href: "#stock-list" },
        { label: "Printable Counter QR Poster", href: "qr-standee.html" },
      ],
    },
  };

  let toastTimer = null;
  function showToast(msg) {
    const existing = document.querySelector(".hz-toast");
    if (existing) existing.remove();
    const el = document.createElement("div");
    el.className = "hz-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2600);
  }

  // Gather product catalog from DOM cards (links straight to weekly stock table rows)
  const catalog = [];
  document.querySelectorAll("article.desktop-product-card").forEach((card) => {
    const link = card.querySelector('a[href^="#row-"]');
    const titleEl = card.querySelector("a.line-clamp-2");
    const packEl = card.querySelector("p.truncate");
    const imgEl = card.querySelector("img.desktop-product-img");
    const priceEl = card.querySelector("p.font-bold");
    const href = link ? link.getAttribute("href") : "#stock-list";
    const name = titleEl ? titleEl.textContent.trim() : "";
    const pack = packEl ? packEl.textContent.trim() : "";
    const price = priceEl ? priceEl.textContent.trim() : "";
    const img = imgEl ? imgEl.getAttribute("src") : "";
    catalog.push({ name, pack, price, img, href });
  });

  // 1. Weekly Medicine Stock List live filtering
  const stockSearch = document.getElementById("hz-stock-search");
  const stockCat = document.getElementById("hz-stock-cat");
  const stockTbody = document.getElementById("hz-stock-tbody");
  const stockEmpty = document.getElementById("hz-stock-empty");

  function filterStockTable() {
    if (!stockTbody) return;
    const q = (stockSearch ? stockSearch.value : "").trim().toLowerCase();
    const cat = stockCat ? stockCat.value : "All";
    let visible = 0;
    stockTbody.querySelectorAll("tr").forEach((tr) => {
      const hay = tr.dataset.search || "";
      const rowCat = tr.dataset.cat || "";
      const matchQ = !q || hay.includes(q);
      const matchCat = cat === "All" || rowCat === cat;
      const show = matchQ && matchCat;
      tr.style.display = show ? "" : "none";
      if (show) visible += 1;
    });
    if (stockEmpty) stockEmpty.style.display = visible === 0 ? "block" : "none";
  }

  if (stockSearch) stockSearch.addEventListener("input", filterStockTable);
  if (stockCat) stockCat.addEventListener("change", filterStockTable);

  // Category tiles pre-filter the stock list when clicked
  document.querySelectorAll("a[data-filter-cat]").forEach((tile) => {
    tile.addEventListener("click", () => {
      if (stockCat) {
        stockCat.value = tile.dataset.filterCat || "All";
        filterStockTable();
      }
    });
  });

  // 2. Rotating search placeholder + instant search dropdown + mobile search overlay
  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phraseIdx = 0;
  const searchForms = Array.from(document.querySelectorAll("form")).filter((f) =>
    f.querySelector('input[aria-label*="Search medicines"]')
  );

  function updatePlaceholderText() {
    searchForms.forEach((form) => {
      const input = form.querySelector("input");
      const wrap = form.querySelector("div.pointer-events-none");
      const span = wrap ? wrap.querySelector("div.relative.h-6 > span") : null;
      if (!span || !input) return;
      if (input.value || document.activeElement === input) return;
      span.textContent = SEARCH_PHRASES[phraseIdx];
      span.classList.remove("animate-[slideUpFade_300ms_ease-out]");
      void span.offsetWidth;
      span.classList.add("animate-[slideUpFade_300ms_ease-out]");
    });
  }

  if (!prefersReduced) {
    setInterval(() => {
      phraseIdx = (phraseIdx + 1) % SEARCH_PHRASES.length;
      updatePlaceholderText();
    }, 3000);
  }

  function filterCatalog(query) {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.slice(0, 6);
    return catalog.filter(
      (p) => p.name.toLowerCase().includes(q) || p.pack.toLowerCase().includes(q)
    );
  }

  function renderSearchResults(container, query) {
    const matches = filterCatalog(query);
    if (!matches.length) {
      container.innerHTML = `<div style="padding:14px 12px;font-size:13px;color:#525252;">No matching medicines found for "${query.replace(/[<>&"]/g, "")}".</div>`;
      return;
    }
    container.innerHTML = matches
      .slice(0, 8)
      .map(
        (p) =>
          `<a class="hz-search-item" href="${p.href}">` +
          `<img src="${p.img}" alt="" style="width:40px;height:40px;object-fit:contain;border-radius:8px;padding:3px;background:#fff;flex-shrink:0;">` +
          `<div style="min-width:0;flex:1;">` +
          `<div style="font-size:14px;font-weight:600;color:#1A2744;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>` +
          `<div style="font-size:12px;color:#525252;">${p.pack}</div>` +
          `</div>` +
          `<div style="font-size:14px;font-weight:700;color:#324E90;flex-shrink:0;">${p.price}</div>` +
          `</a>`
      )
      .join("");
  }

  function openMobileSearchOverlay() {
    if (document.querySelector(".hz-mobile-search-overlay")) return;
    const overlay = document.createElement("div");
    overlay.className = "hz-mobile-search-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Search medicines");
    overlay.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#F4F9FC;">
        <button type="button" data-close aria-label="Close search" style="display:flex;height:40px;width:40px;align-items:center;justify-content:center;border-radius:9999px;color:#1A2744;background:transparent;cursor:pointer;">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
        </button>
        <input type="text" placeholder="Search brand, salt or manufacturer" style="flex:1;height:44px;border-radius:9999px;background:#FFFFFF;padding:0 16px;font-size:16px;color:#1A2744;outline:none;">
      </div>
      <div data-results style="flex:1;overflow-y:auto;padding:12px 16px;"></div>
    `;
    document.body.appendChild(overlay);
    const input = overlay.querySelector("input");
    const results = overlay.querySelector("[data-results]");
    renderSearchResults(results, "");
    input.focus();
    input.addEventListener("input", () => renderSearchResults(results, input.value));
    results.addEventListener("click", (e) => {
      if (e.target.closest("a")) overlay.remove();
    });
    overlay.querySelector("[data-close]").addEventListener("click", () => overlay.remove());
  }

  searchForms.forEach((form) => {
    const input = form.querySelector("input");
    const placeholderOverlay = form.querySelector("div.pointer-events-none");
    const micBtn = form.querySelector('button[aria-label="Voice search"]');
    let dropdown = null;

    function syncPlaceholderVisibility() {
      if (!placeholderOverlay) return;
      placeholderOverlay.style.opacity =
        input.value || document.activeElement === input ? "0" : "1";
    }

    function closeDropdown() {
      if (dropdown) {
        dropdown.remove();
        dropdown = null;
      }
    }

    input.addEventListener("focus", () => {
      if (window.innerWidth < 768) {
        input.blur();
        openMobileSearchOverlay();
        return;
      }
      syncPlaceholderVisibility();
      if (!dropdown) {
        dropdown = document.createElement("div");
        dropdown.className = "hz-search-dropdown";
        form.parentElement.appendChild(dropdown);
      }
      renderSearchResults(dropdown, input.value);
    });

    input.addEventListener("input", () => {
      syncPlaceholderVisibility();
      if (!dropdown && window.innerWidth >= 768) {
        dropdown = document.createElement("div");
        dropdown.className = "hz-search-dropdown";
        form.parentElement.appendChild(dropdown);
      }
      if (dropdown) renderSearchResults(dropdown, input.value);
    });

    input.addEventListener("blur", () => {
      syncPlaceholderVisibility();
      setTimeout(closeDropdown, 180);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (stockSearch) {
        stockSearch.value = q;
        filterStockTable();
      }
      const target = document.getElementById("stock-list");
      if (target) target.scrollIntoView({ behavior: "smooth" });
      closeDropdown();
    });

    if (micBtn) {
      micBtn.addEventListener("click", () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
          showToast("Voice search is not supported in this browser. Please type to search.");
          return;
        }
        try {
          const rec = new SR();
          rec.lang = "en-IN";
          rec.interimResults = false;
          showToast("Listening...");
          rec.onresult = (evt) => {
            const text = evt.results?.[0]?.[0]?.transcript || "";
            if (text) {
              input.value = text;
              input.focus();
              input.dispatchEvent(new Event("input"));
            }
          };
          rec.onerror = () => {
            showToast("Unable to capture voice input. Please type to search.");
          };
          rec.start();
        } catch {
          showToast("Unable to start microphone. Please type to search.");
        }
      });
    }
  });

  // 3. Mobile bottom nav Search button + gentle scroll hide/show
  const mobileSearchBtn = document.querySelector('nav[aria-label="Mobile navigation"] button');
  if (mobileSearchBtn) {
    mobileSearchBtn.addEventListener("click", openMobileSearchOverlay);
  }

  const mobileDockWrap = document.querySelector(
    "div.fixed.left-0.right-0.bottom-0.z-40 > div > div"
  );
  if (mobileDockWrap) {
    let lastScrollY = window.scrollY;
    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          if (window.innerWidth >= 768) {
            mobileDockWrap.style.transform = "translate3d(0px, 0px, 0px)";
            mobileDockWrap.style.opacity = "1";
            return;
          }
          const y = Math.max(0, window.scrollY);
          if (y < 60 || y < lastScrollY) {
            mobileDockWrap.style.transform = "translate3d(0px, 0px, 0px)";
            mobileDockWrap.style.opacity = "1";
          } else if (y > lastScrollY + 12) {
            mobileDockWrap.style.transform = "translate3d(0px, 120%, 0px)";
            mobileDockWrap.style.opacity = "0";
          }
          lastScrollY = y;
        });
      },
      { passive: true }
    );
  }

  // 4. Pharmacist & licence details modal (includes recent photo, licence holder, Form 20/21 validity)
  const pharmacistTrigger = document.querySelector(
    'section[aria-label="Pharmacist and Stock Information"] button'
  );
  function openPharmacistModal() {
    if (document.getElementById("pharmacist-sheet-backdrop")) return;
    const p = (S ? S.loadData().profile : null) || {
      firmName: "Your Pharmacy (Demo)",
      licenceHolder: "Mrs. Sunita Verma (Proprietor — Demo)",
      form20: "UP-MRT-20-DEMO-0000",
      form21: "UP-MRT-21-DEMO-0000",
      validUpto: "2030-12-31",
      licenceStatus: "Active",
      address: "Shop No. 12, Shastri Nagar, Meerut, Uttar Pradesh - 250004 (Demo)",
      pharmacistName: "Dr. Priya Sharma",
      pharmacistQual: "B.Pharm",
      pharmacistReg: "UPPC-REG-DEMO-00000",
      pharmacistCouncil: "Uttar Pradesh Pharmacy Council (Demo)",
      pharmacistPhoto: "images/pharmacist-photo.svg",
      pharmacistPhotoIsDemo: true,
      lastUpdated: "2026-12-28",
    };
    const dispValid = S ? S.formatDateDisplay(p.validUpto) : "31 Dec 2030";
    const dispUpdated = S ? S.formatDateDisplay(p.lastUpdated) : "28 Dec 2026";
    const backdrop = document.createElement("div");
    backdrop.id = "pharmacist-sheet-backdrop";
    backdrop.className = "hz-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "pharmacist-sheet-title");
    backdrop.innerHTML = `
      <div class="hz-modal-sheet">
        <div class="hz-modal-header">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;">
            <img src="${escHtml(p.pharmacistPhoto || "images/pharmacist-photo.svg")}" alt="${escHtml(p.pharmacistName)}" style="height:56px;width:56px;flex-shrink:0;border-radius:14px;object-fit:cover;">
            <div style="min-width:0;">
              <h3 id="pharmacist-sheet-title" style="font-size:17px;font-weight:700;line-height:1.25;letter-spacing:-0.35px;color:#1A2744;">Pharmacist &amp; Licence Details</h3>
              <span style="margin-top:4px;display:inline-block;border-radius:6px;background:#FBFDD8;padding:2px 8px;font-size:11px;font-weight:600;color:#324E90;">${p.pharmacistPhotoIsDemo ? "Demo Photo &amp; Record" : "Verified Record"}</span>
            </div>
          </div>
          <button type="button" data-close aria-label="Close pharmacist details" style="display:flex;height:44px;width:44px;flex-shrink:0;align-items:center;justify-content:center;border-radius:9999px;color:#525252;background:transparent;cursor:pointer;">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="hz-modal-body">
          <div class="hz-modal-card">
            <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;color:#1A2744;">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#53A2C7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
              <span>Appointed Pharmacist</span>
            </div>
            <p style="padding-left:24px;margin-top:4px;font-weight:600;color:#1A2744;">${escHtml(p.pharmacistName)}, ${escHtml(p.pharmacistQual)}</p>
            <p style="padding-left:24px;margin-top:2px;font-size:13px;color:#4A5568;word-break:break-all;">Reg. ${escHtml(p.pharmacistReg)}</p>
            <p style="padding-left:24px;margin-top:2px;font-size:13px;color:#4A5568;">Council: ${escHtml(p.pharmacistCouncil)}</p>
          </div>
          <div class="hz-modal-card">
            <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;color:#1A2744;margin-bottom:6px;">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#53A2C7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
              <span>Drug Licences &amp; Firm Details</span>
            </div>
            <div style="padding-left:24px;font-size:13px;">
              <div class="hz-modal-row"><span style="font-weight:600;color:#1A2744;">Firm Name</span><span style="color:#4A5568;">${escHtml(p.firmName)}</span></div>
              <div class="hz-modal-row"><span style="font-weight:600;color:#1A2744;">Licence Holder</span><span style="color:#4A5568;">${escHtml(p.licenceHolder)}</span></div>
              <div class="hz-modal-row"><span style="font-weight:600;color:#1A2744;">Form 20</span><span style="color:#4A5568;word-break:break-all;">${escHtml(p.form20)}</span></div>
              <div class="hz-modal-row"><span style="font-weight:600;color:#1A2744;">Form 21</span><span style="color:#4A5568;word-break:break-all;">${escHtml(p.form21)}</span></div>
              <div class="hz-modal-row"><span style="font-weight:600;color:#1A2744;">Validity</span><span style="color:#324E90;font-weight:600;">${escHtml(p.licenceStatus)} · Valid Upto ${escHtml(dispValid)}</span></div>
            </div>
          </div>
          <div class="hz-modal-card">
            <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;color:#1A2744;">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#53A2C7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
              <span>Exact Premises Address</span>
            </div>
            <p style="padding-left:24px;margin-top:4px;font-size:13px;color:#4A5568;line-height:1.5;">${escHtml(p.address)}</p>
          </div>
          <div class="hz-modal-card">
            <div style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;color:#1A2744;">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#53A2C7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              <span>Weekly Medicine Stock List</span>
            </div>
            <p style="padding-left:24px;margin-top:4px;font-size:13px;color:#4A5568;">Last Updated: <strong>${escHtml(dispUpdated)}</strong> (Updated weekly)</p>
          </div>
          <div style="border-radius:16px;background:#FBFDD8;padding:14px;font-size:12px;font-weight:500;line-height:1.5;color:#1A2744;">
            UP FSDA Circular No. FSDA/OC/2026-27/3208 (effective 1 Nov 2026) — Public disclosure only; no login, app download, or online sale required. Replace placeholder details &amp; photo before publishing.
          </div>
          <div style="padding-top:4px;display:flex;gap:10px;">
            <a href="qr-standee.html" style="flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:#324E90;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">QR</a>
          </div>
        </div>
      </div>
    `;
    const close = () => {
      backdrop.remove();
      document.removeEventListener("keydown", onKey);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    backdrop.querySelector("[data-close]").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
  }
  if (pharmacistTrigger) {
    pharmacistTrigger.addEventListener("click", openPharmacistModal);
  }

  // 5. Mobile footer accordions
  const footerAccordionBtns = document.querySelectorAll("footer .md\\:hidden button");
  footerAccordionBtns.forEach((btn) => {
    const labelSpan = btn.querySelector("span");
    const title = labelSpan ? labelSpan.textContent.trim() : "";
    const data = ACCORDION_DATA[title];
    if (!data) return;
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const container = btn.parentElement;
      const existing = container.querySelector(".hz-accordion-panel");
      const chevron = btn.querySelector("svg");
      if (existing) {
        existing.remove();
        btn.setAttribute("aria-expanded", "false");
        if (chevron) chevron.classList.remove("hz-chevron-open");
        return;
      }
      const panel = document.createElement("div");
      panel.className = "hz-accordion-panel";
      if (data.links) {
        const list = document.createElement("div");
        list.className = "hz-accordion-links";
        list.innerHTML = data.links
          .map((l) => `<a href="${l.href}">${l.label}</a>`)
          .join("");
        panel.appendChild(list);
      } else {
        panel.innerHTML =
          `<p>${data.content}</p>` +
          (data.link ? `<a href="${data.link.href}">${data.link.label} →</a>` : "");
      }
      container.appendChild(panel);
      btn.setAttribute("aria-expanded", "true");
      if (chevron) chevron.classList.add("hz-chevron-open");
    });
  });
})();
