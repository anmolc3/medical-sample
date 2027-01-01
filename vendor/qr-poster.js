/* Shared offline Counter QR poster exporter — clean minimal UI matching qr-standee.html
   Exports PNG, SVG, and PDF with zero external dependencies. */
(function (global) {
  "use strict";

  const W = 1000;
  const H = 1260;
  const FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveAsset(path, basePrefix) {
    if (!path) return "";
    if (/^(data:|https?:|\/|\.\.\/)/i.test(path)) return path;
    return (basePrefix || "") + path;
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function svgStringToImg(svgMarkup) {
    return new Promise((resolve) => {
      if (!svgMarkup) return resolve(null);
      const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  async function toDataUri(url) {
    if (!url) return "";
    if (url.startsWith("data:")) return url;
    try {
      const res = await fetch(url);
      if (!res.ok) return "";
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve("");
        reader.readAsDataURL(blob);
      });
    } catch {
      return "";
    }
  }

  function getQrSvg(opts) {
    const p = opts.profile || {};
    if (opts.qrSvg) return opts.qrSvg;
    if (typeof global.qrcode !== "undefined") {
      const qr = global.qrcode(0, "M");
      qr.addData(p.publicUrl || "https://yourpharmacy.example/#disclosure");
      qr.make();
      return qr.createSvgTag({ cellSize: 8, margin: 3, scalable: true }).replace(/#000000|black/gi, "#1A2744");
    }
    return "";
  }

  function triggerDownload(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function baseFilename(p) {
    return (p.firmName || "Your-Pharmacy").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") + "-QR";
  }

  function makeQrMatrix(url) {
    if (typeof global.qrcode === "undefined") return null;
    const qr = global.qrcode(0, "M");
    qr.addData(url || "https://yourpharmacy.example/#disclosure");
    qr.make();
    return qr;
  }

  function drawQrOnCanvas(ctx, qr, x, y, size, color) {
    const count = qr.getModuleCount();
    const quiet = 2;
    const total = count + quiet * 2;
    const cell = size / total;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = color || "#1A2744";
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(
            x + (c + quiet) * cell,
            y + (r + quiet) * cell,
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  }

  function qrModulesSvg(qr, x, y, size, color) {
    const count = qr.getModuleCount();
    const quiet = 2;
    const total = count + quiet * 2;
    const cell = size / total;
    let out = `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#FFFFFF"/>`;
    out += `<g fill="${color || "#1A2744"}">`;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const rx = (x + (c + quiet) * cell).toFixed(2);
          const ry = (y + (r + quiet) * cell).toFixed(2);
          const rw = (cell + 0.08).toFixed(2);
          out += `<rect x="${rx}" y="${ry}" width="${rw}" height="${rw}"/>`;
        }
      }
    }
    out += "</g>";
    return out;
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawWrapped(ctx, text, x, y, maxW, lineH) {
    ctx.textAlign = "center";
    const words = String(text || "").split(/\s+/);
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = words[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, cy);
      cy += lineH;
    }
    return cy;
  }

  async function renderPosterCanvas(opts) {
    const p = opts.profile || {};
    const base = opts.basePrefix || "";

    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch {}
    }

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Pure white outer canvas background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    const cardX = 56, cardY = 52, cardW = W - 112, cardH = H - 104, cardR = 46;

    // Elevation shadow
    ctx.save();
    ctx.shadowColor = "rgba(50, 78, 144, 0.14)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 16;
    roundRect(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.clip();

    // Top gradient header (#FBFDD8 -> #E7F2F7 -> #CFE3F0)
    const headerH = 226;
    const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
    grad.addColorStop(0, "#FBFDD8");
    grad.addColorStop(0.6, "#E7F2F7");
    grad.addColorStop(1, "#CFE3F0");
    ctx.fillStyle = grad;
    ctx.fillRect(cardX, cardY, cardW, headerH);

    // Logo + Firm Name
    const logoImg = await loadImg(resolveAsset("images/your-pharmacy-logo.svg", base));
    const firmName = p.firmName || "Your Pharmacy";
    ctx.font = `700 48px ${FONT}`;
    const nameW = ctx.measureText(firmName).width;
    const logoSize = 84, brandGap = 20;
    const brandX = cardX + (cardW - (logoSize + brandGap + nameW)) / 2;
    const brandY = cardY + 46;

    if (logoImg) {
      ctx.save();
      roundRect(ctx, brandX, brandY, logoSize, logoSize, 22);
      ctx.clip();
      ctx.drawImage(logoImg, brandX, brandY, logoSize, logoSize);
      ctx.restore();
    }
    ctx.fillStyle = "#1A2744";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(firmName, brandX + logoSize + brandGap, brandY + logoSize / 2 + 2);

    // Sage pill badge
    const badgeText = "UP FSDA Circular No. FSDA/OC/2026-27/3208";
    ctx.font = `700 20px ${FONT}`;
    const badgeW = ctx.measureText(badgeText).width + 52, badgeH = 44;
    const badgeX = cardX + (cardW - badgeW) / 2, badgeY = brandY + logoSize + 24;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 999);
    ctx.fillStyle = "#CFD661";
    ctx.fill();
    ctx.fillStyle = "#1A2744";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, cardX + cardW / 2, badgeY + badgeH / 2 + 1);

    // Heading
    ctx.textBaseline = "top";
    ctx.fillStyle = "#1A2744";
    ctx.font = `700 38px ${FONT}`;
    let cy = cardY + headerH + 54;
    cy = drawWrapped(ctx, "Scan for Licence, Pharmacist & Weekly Medicine Stock", cardX + cardW / 2, cy, cardW - 110, 48);

    // Soft QR container
    const qrBoxW = 468, qrBoxH = 516;
    const qrBoxX = cardX + (cardW - qrBoxW) / 2;
    const qrBoxY = cy + 28;
    roundRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 40);
    ctx.fillStyle = "#F4F7FB";
    ctx.fill();

    // Crisp white QR square
    const qrInner = 400;
    const qrInnerX = qrBoxX + (qrBoxW - qrInner) / 2;
    const qrInnerY = qrBoxY + 34;
    roundRect(ctx, qrInnerX, qrInnerY, qrInner, qrInner, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    const pubUrl = p.publicUrl || "https://yourpharmacy.example/#disclosure";
    const qrMatrix = makeQrMatrix(pubUrl);
    if (qrMatrix) {
      drawQrOnCanvas(ctx, qrMatrix, qrInnerX + 16, qrInnerY + 16, qrInner - 32, "#1A2744");
    } else {
      const qrImg = await loadImg(resolveAsset("images/counter-qr.svg", base));
      if (qrImg) ctx.drawImage(qrImg, qrInnerX + 16, qrInnerY + 16, qrInner - 32, qrInner - 32);
    }

    // Caption inside QR box
    ctx.fillStyle = "#4A5568";
    ctx.font = `600 19px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Point your phone camera to open instantly", cardX + cardW / 2, qrBoxY + qrBoxH - 40);

    // Navy URL pill
    ctx.font = `700 22px ${FONT}`;
    const urlTextW = Math.min(cardW - 150, ctx.measureText(pubUrl).width);
    const urlPillW = urlTextW + 68, urlPillH = 58;
    const urlPillX = cardX + (cardW - urlPillW) / 2;
    const urlPillY = qrBoxY + qrBoxH + 34;
    roundRect(ctx, urlPillX, urlPillY, urlPillW, urlPillH, 999);
    ctx.fillStyle = "#324E90";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pubUrl, cardX + cardW / 2, urlPillY + urlPillH / 2 + 1, cardW - 160);

    // Compact pharmacist photo + name row
    const phImg = await loadImg(resolveAsset(p.pharmacistPhoto || "images/pharmacist-photo.svg", base));
    const phName = `${p.pharmacistName || "Dr. Priya Sharma"}${p.pharmacistQual ? ", " + p.pharmacistQual : ""}`;
    const phY = urlPillY + urlPillH + 26;
    const phH = 88;
    const phW = 520;
    const phX = cardX + (cardW - phW) / 2;
    roundRect(ctx, phX, phY, phW, phH, 24);
    ctx.fillStyle = "#F4F7FB";
    ctx.fill();
    if (phImg) {
      ctx.save();
      roundRect(ctx, phX + 12, phY + 12, 64, 64, 16);
      ctx.clip();
      ctx.drawImage(phImg, phX + 12, phY + 12, 64, 64);
      ctx.restore();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#1A2744";
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(phName, phX + 94, phY + 21, phW - 114);
    ctx.fillStyle = "#53A2C7";
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText("Registered Pharmacist", phX + 94, phY + 50);

    ctx.restore();
    return canvas;
  }

  // 1. Download PNG (with UI)
  async function downloadPosterPng(opts) {
    const canvas = await renderPosterCanvas(opts);
    const fname = opts.filename || `${baseFilename(opts.profile || {})}.png`;
    await new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) triggerDownload(blob, fname);
        if (opts.onDone) opts.onDone("png");
        resolve();
      }, "image/png");
    });
  }

  // 2. Download Standalone Vector SVG (with UI)
  async function downloadPosterSvg(opts) {
    const p = opts.profile || {};
    const base = opts.basePrefix || "";
    const firmName = p.firmName || "Your Pharmacy";
    const pubUrl = p.publicUrl || "https://yourpharmacy.example/#disclosure";

    const [logoUri, photoUri] = await Promise.all([
      toDataUri(resolveAsset("images/your-pharmacy-logo.svg", base)),
      toDataUri(resolveAsset(p.pharmacistPhoto || "images/pharmacist-photo.svg", base)),
    ]);
    const phLabel = `${p.pharmacistName || "Dr. Priya Sharma"}${p.pharmacistQual ? ", " + p.pharmacistQual : ""}`;
    const qrMatrix = makeQrMatrix(pubUrl);
    let qrMarkup = "";
    if (qrMatrix) {
      qrMarkup = qrModulesSvg(qrMatrix, 316, 504, 368, "#1A2744");
    } else {
      const qrSvgRaw = getQrSvg(opts);
      const qrDataUri = qrSvgRaw ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSvgRaw) : "";
      if (qrDataUri) qrMarkup = `<image x="316" y="504" width="368" height="368" href="${qrDataUri}"/>`;
    }

    const estTextW = Math.max(180, firmName.length * 26);
    const logoSize = 84, brandGap = 20;
    const logoX = Math.max(100, Math.round((W - (logoSize + brandGap + estTextW)) / 2));
    const nameX = logoX + logoSize + brandGap;
    const pillW = Math.min(820, Math.max(420, pubUrl.length * 13 + 72));
    const pillX = Math.round((W - pillW) / 2);

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="hdrGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FBFDD8"/>
      <stop offset="60%" stop-color="#E7F2F7"/>
      <stop offset="100%" stop-color="#CFE3F0"/>
    </linearGradient>
    <clipPath id="cardClip"><rect x="56" y="52" width="888" height="1156" rx="46"/></clipPath>
    <clipPath id="logoClip"><rect x="${logoX}" y="98" width="84" height="84" rx="22"/></clipPath>
    <clipPath id="phClip"><rect x="252" y="1096" width="64" height="64" rx="16"/></clipPath>
    <filter id="cardSh" x="-10%" y="-5%" width="120%" height="115%">
      <feDropShadow dx="0" dy="16" stdDeviation="22" flood-color="#324E90" flood-opacity="0.14"/>
    </filter>
  </defs>

  <rect width="${W}" height="${H}" fill="#FFFFFF"/>
  <rect x="56" y="52" width="888" height="1156" rx="46" fill="#FFFFFF" filter="url(#cardSh)"/>

  <g clip-path="url(#cardClip)" font-family="'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif">
    <rect x="56" y="52" width="888" height="226" fill="url(#hdrGrad)"/>

    ${logoUri ? `<image x="${logoX}" y="98" width="84" height="84" href="${logoUri}" clip-path="url(#logoClip)"/>` : ""}
    <text x="${nameX}" y="156" font-size="48" font-weight="700" fill="#1A2744">${esc(firmName)}</text>

    <rect x="258" y="206" width="484" height="44" rx="22" fill="#CFD661"/>
    <text x="500" y="235" text-anchor="middle" font-size="20" font-weight="700" fill="#1A2744">UP FSDA Circular No. FSDA/OC/2026-27/3208</text>

    <text x="500" y="366" text-anchor="middle" font-size="38" font-weight="700" fill="#1A2744">Scan for Licence, Pharmacist &amp; Weekly</text>
    <text x="500" y="414" text-anchor="middle" font-size="38" font-weight="700" fill="#1A2744">Medicine Stock</text>

    <rect x="266" y="454" width="468" height="516" rx="40" fill="#F4F7FB"/>
    <rect x="300" y="488" width="400" height="400" rx="22" fill="#FFFFFF"/>
    ${qrMarkup}
    <text x="500" y="936" text-anchor="middle" font-size="19" font-weight="600" fill="#4A5568">Point your phone camera to open instantly</text>

    <rect x="${pillX}" y="1000" width="${pillW}" height="58" rx="29" fill="#324E90"/>
    <text x="500" y="1037" text-anchor="middle" font-size="22" font-weight="700" fill="#FFFFFF">${esc(pubUrl)}</text>

    <rect x="240" y="1084" width="520" height="88" rx="24" fill="#F4F7FB"/>
    ${photoUri ? `<image x="252" y="1096" width="64" height="64" href="${photoUri}" clip-path="url(#phClip)" preserveAspectRatio="xMidYMid slice"/>` : ""}
    <text x="334" y="1125" font-size="22" font-weight="700" fill="#1A2744">${esc(phLabel)}</text>
    <text x="334" y="1151" font-size="17" font-weight="600" fill="#53A2C7">Registered Pharmacist</text>
  </g>
</svg>`;

    const fname = opts.filename || `${baseFilename(p)}.svg`;
    triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), fname);
    if (opts.onDone) opts.onDone("svg");
  }

  // 3. Download Single-Page Print-Ready PDF (with UI)
  function buildSingleImagePdf(jpegBytes, imgW, imgH) {
    const pageW = 595.28, pageH = 841.89;
    const scale = Math.min((pageW - 40) / imgW, (pageH - 40) / imgH);
    const drawW = imgW * scale, drawH = imgH * scale;
    const offX = (pageW - drawW) / 2, offY = (pageH - drawH) / 2;

    const enc = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let length = 0;

    function push(data) {
      const bytes = typeof data === "string" ? enc.encode(data) : data;
      parts.push(bytes);
      length += bytes.length;
    }
    function startObj(id) { offsets[id] = length; push(`${id} 0 obj\n`); }

    push("%PDF-1.4\n");
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    startObj(1); push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    startObj(2); push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    startObj(3); push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
    startObj(4); push(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
    push(jpegBytes);
    push("\nendstream\nendobj\n");
    const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${offX.toFixed(2)} ${offY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
    startObj(5); push(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    const xrefStart = length;
    push(`xref\n0 6\n0000000000 65535 f \n`);
    for (let i = 1; i <= 5; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }

  async function downloadPosterPdf(opts) {
    const canvas = await renderPosterCanvas(opts);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
    const bin = atob(dataUrl.split(",")[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pdfBlob = buildSingleImagePdf(bytes, W, H);
    const fname = opts.filename || `${baseFilename(opts.profile || {})}.pdf`;
    triggerDownload(pdfBlob, fname);
    if (opts.onDone) opts.onDone("pdf");
  }

  global.YPPoster = {
    downloadPosterPng,
    downloadPosterSvg,
    downloadPosterPdf,
  };
})(window);
