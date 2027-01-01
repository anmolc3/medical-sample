/* Shared client-side data store for Your Pharmacy (UP FSDA Admin <-> Public Storefront <-> QR Standee) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "yp_fsda_data_v1";

  const DEFAULT_PROFILE = {
  "firmName": "Your Pharmacy",
  "cityLabel": "Meerut",
  "licenceHolder": "Mrs. Sunita Verma (Proprietor — Demo)",
  "form20": "UP-MRT-20-DEMO-0000",
  "form21": "UP-MRT-21-DEMO-0000",
  "validUpto": "2030-12-31",
  "licenceStatus": "Active",
  "gstin": "09AAACH0000A1Z5",
  "address": "Shop No. 12, Shastri Nagar, Meerut, Uttar Pradesh – 250004",
  "phone": "+91 5872-000-000",
  "hours": "Mon – Sun: 8:00 AM – 10:00 PM",
  "pharmacistName": "Dr. Priya Sharma",
  "pharmacistQual": "B.Pharm",
  "pharmacistReg": "UPPC-REG-DEMO-00000",
  "pharmacistCouncil": "Uttar Pradesh Pharmacy Council",
  "pharmacistPhoto": "images/pharmacist-photo.svg",
  "pharmacistPhotoIsDemo": true,
  "publicUrl": "https://yourpharmacy.example/#disclosure",
  "lastUpdated": "2026-12-28",
  "circularRef": "FSDA/OC/2026-27/3208"
};

  const DEFAULT_MEDICINES = [
  {
    "id": "prod-001",
    "category": "Everyday Essentials",
    "brand": "Dolo 650mg Tablet",
    "salt": "Paracetamol (650 mg)",
    "manufacturer": "Micro Labs Ltd.",
    "packSize": "Strip of 15 Tablets",
    "ptr": 22.4,
    "ptc": 31.0,
    "mrp": 35.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-001.jpg"
  },
  {
    "id": "prod-002",
    "category": "Everyday Essentials",
    "brand": "Electral ORS Powder",
    "salt": "Sodium Chloride + Potassium Chloride + Sodium Citrate + Dextrose",
    "manufacturer": "FDC Ltd.",
    "packSize": "Sachet of 21.8 g",
    "ptr": 15.8,
    "ptc": 22.0,
    "mrp": 24.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-002.svg"
  },
  {
    "id": "prod-003",
    "category": "Everyday Essentials",
    "brand": "Digene Antacid Gel Mint",
    "salt": "Dried Aluminium Hydroxide + Magnesium Hydroxide + Simethicone",
    "manufacturer": "Abbott Healthcare Pvt. Ltd.",
    "packSize": "Bottle of 200 ml",
    "ptr": 108.0,
    "ptc": 145.0,
    "mrp": 165.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-003.svg"
  },
  {
    "id": "prod-036",
    "category": "Everyday Essentials",
    "brand": "Band-Aid Washproof Adhesive Bandages",
    "salt": "Medicated Adhesive Strip (Benzalkonium Chloride)",
    "manufacturer": "JNTL Consumer Health (India)",
    "packSize": "Box of 100 Strips",
    "ptr": 118.0,
    "ptc": 159.0,
    "mrp": 185.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-036.svg"
  },
  {
    "id": "prod-037",
    "category": "Everyday Essentials",
    "brand": "Betadine 10% Povidone-Iodine Solution",
    "salt": "Povidone-Iodine IP 10% w/v",
    "manufacturer": "Win-Medicare Pvt. Ltd.",
    "packSize": "Bottle of 100 ml",
    "ptr": 89.5,
    "ptc": 121.0,
    "mrp": 138.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-037.jpg"
  },
  {
    "id": "prod-038",
    "category": "Everyday Essentials",
    "brand": "Volini Pain Relief Spray",
    "salt": "Diclofenac Diethylamine + Linseed Oil + Methyl Salicylate + Menthol",
    "manufacturer": "Sun Pharma Laboratories Ltd.",
    "packSize": "Can of 60 g",
    "ptr": 152.0,
    "ptc": 204.0,
    "mrp": 240.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-038.svg"
  },
  {
    "id": "prod-024",
    "category": "Health Devices",
    "brand": "Accu-Chek Active Blood Glucose Test Strips",
    "salt": "In-Vitro Diagnostic Glucose Test Strips",
    "manufacturer": "Roche Diabetes Care India",
    "packSize": "Box of 50 Strips",
    "ptr": 695.0,
    "ptc": 899.0,
    "mrp": 1049.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-024.svg"
  },
  {
    "id": "prod-025",
    "category": "Health Devices",
    "brand": "OneTouch Select Plus Simple Glucometer",
    "salt": "Blood Glucose Monitoring Device + 10 Strips",
    "manufacturer": "LifeScan Medical Devices India",
    "packSize": "1 Meter + 10 Strips",
    "ptr": 740.0,
    "ptc": 949.0,
    "mrp": 1145.0,
    "stock": "Limited",
    "image": "images/products/gen-prod-025.svg"
  },
  {
    "id": "prod-026",
    "category": "Health Devices",
    "brand": "Sugar Free Gold Pellets",
    "salt": "Aspartame Low-Calorie Sweetener",
    "manufacturer": "Zydus Wellness Ltd.",
    "packSize": "Dispenser of 500 Pellets",
    "ptr": 214.0,
    "ptc": 279.0,
    "mrp": 310.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-026.jpg"
  },
  {
    "id": "prod-030",
    "category": "Health Devices",
    "brand": "Omron HEM-7120 Automatic BP Monitor",
    "salt": "Oscillometric Automatic Upper-Arm BP Monitor",
    "manufacturer": "Omron Healthcare India",
    "packSize": "1 Unit + Medium Cuff",
    "ptr": 1540.0,
    "ptc": 1999.0,
    "mrp": 2490.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-030.svg"
  },
  {
    "id": "prod-031",
    "category": "Health Devices",
    "brand": "Dr. Morepen Digital Thermometer MT-101",
    "salt": "Digital Clinical Thermometer (Waterproof Tip)",
    "manufacturer": "Morepen Laboratories Ltd.",
    "packSize": "1 Unit",
    "ptr": 102.0,
    "ptc": 149.0,
    "mrp": 199.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-031.jpg"
  },
  {
    "id": "prod-032",
    "category": "Health Devices",
    "brand": "BPL Smart Oxy Fingertip Pulse Oximeter",
    "salt": "LED Fingertip SpO2 & Pulse Rate Monitor",
    "manufacturer": "BPL Medical Technologies",
    "packSize": "1 Unit + Batteries",
    "ptr": 960.0,
    "ptc": 1299.0,
    "mrp": 1850.0,
    "stock": "Limited",
    "image": "images/products/gen-prod-032.jpg"
  },
  {
    "id": "prod-017",
    "category": "Personal Care",
    "brand": "Dettol Antiseptic Disinfectant Liquid",
    "salt": "Chloroxylenol IP 4.8% w/v",
    "manufacturer": "Reckitt Benckiser (India)",
    "packSize": "Bottle of 550 ml",
    "ptr": 158.0,
    "ptc": 208.0,
    "mrp": 245.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-017.jpg"
  },
  {
    "id": "prod-018",
    "category": "Personal Care",
    "brand": "Savlon Moisture Shield Handwash",
    "salt": "Gentle Antibacterial Liquid Handwash",
    "manufacturer": "ITC Ltd.",
    "packSize": "Pump Bottle 500 ml",
    "ptr": 96.0,
    "ptc": 129.0,
    "mrp": 155.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-018.jpg"
  },
  {
    "id": "prod-019",
    "category": "Personal Care",
    "brand": "Whisper Ultra Clean XL+ Pads",
    "salt": "Disposable Sanitary Hygiene Pads",
    "manufacturer": "Procter & Gamble Hygiene",
    "packSize": "Pack of 30 Pads",
    "ptr": 236.0,
    "ptc": 306.0,
    "mrp": 360.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-019.jpg"
  },
  {
    "id": "prod-020",
    "category": "Personal Care",
    "brand": "Nivea Soft Light Moisturising Cream",
    "salt": "Jojoba Oil + Vitamin E Emulsion",
    "manufacturer": "Nivea India Pvt. Ltd.",
    "packSize": "Jar of 200 ml",
    "ptr": 208.0,
    "ptc": 269.0,
    "mrp": 325.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-020.svg"
  },
  {
    "id": "prod-027",
    "category": "Personal Care",
    "brand": "Cetaphil Gentle Skin Cleanser",
    "salt": "Niacinamide + Panthenol + Glycerin Cleanser",
    "manufacturer": "Galderma India Pvt. Ltd.",
    "packSize": "Bottle of 250 ml",
    "ptr": 425.0,
    "ptc": 549.0,
    "mrp": 625.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-027.jpg"
  },
  {
    "id": "prod-028",
    "category": "Personal Care",
    "brand": "Minimalist SPF 50 Sunscreen",
    "salt": "Multi-Vitamin Broad Spectrum SPF 50 PA++++",
    "manufacturer": "Uprising Science Pvt. Ltd.",
    "packSize": "Tube of 50 g",
    "ptr": 278.0,
    "ptc": 359.0,
    "mrp": 399.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-028.jpg"
  },
  {
    "id": "prod-021",
    "category": "Baby Care",
    "brand": "Pampers Active Baby Pants (Large)",
    "salt": "Disposable Baby Diaper Pants (9–14 kg)",
    "manufacturer": "Procter & Gamble Hygiene",
    "packSize": "Pack of 44 Pants",
    "ptr": 585.0,
    "ptc": 749.0,
    "mrp": 899.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-021.svg"
  },
  {
    "id": "prod-022",
    "category": "Baby Care",
    "brand": "Himalaya Gentle Baby Wipes",
    "salt": "Aloe Vera + Indian Lotus Baby Wipes",
    "manufacturer": "Himalaya Wellness Company",
    "packSize": "Pack of 72 Wipes",
    "ptr": 112.0,
    "ptc": 152.0,
    "mrp": 190.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-022.svg"
  },
  {
    "id": "prod-023",
    "category": "Baby Care",
    "brand": "Sebamed Baby Wash Extra Soft",
    "salt": "pH 5.5 Gentle Baby Cleansing Wash",
    "manufacturer": "USV Pvt. Ltd. (Sebamed India)",
    "packSize": "Bottle of 200 ml",
    "ptr": 432.0,
    "ptc": 549.0,
    "mrp": 610.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-023.jpg"
  },
  {
    "id": "prod-041",
    "category": "Baby Care",
    "brand": "Friends Classic Adult Diaper Pants (L)",
    "salt": "Adult Absorbent Briefs (Large)",
    "manufacturer": "Nobel Hygiene Pvt. Ltd.",
    "packSize": "Pack of 10 Pants",
    "ptr": 340.0,
    "ptc": 445.0,
    "mrp": 525.0,
    "stock": "Limited",
    "image": "images/products/gen-prod-041.svg"
  },
  {
    "id": "prod-011",
    "category": "Vitamins",
    "brand": "Supradyn Daily Multivitamin",
    "salt": "12 Vitamins + 5 Minerals + 5 Trace Elements",
    "manufacturer": "Bayer Zydus Pharma",
    "packSize": "Strip of 15 Tablets",
    "ptr": 41.0,
    "ptc": 54.0,
    "mrp": 64.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-011.svg"
  },
  {
    "id": "prod-012",
    "category": "Vitamins",
    "brand": "Neurobion Forte Tablet",
    "salt": "Vitamin B1 + B2 + B3 + B5 + B6 + B12",
    "manufacturer": "Procter & Gamble Health Ltd.",
    "packSize": "Strip of 30 Tablets",
    "ptr": 28.5,
    "ptc": 39.0,
    "mrp": 45.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-012.svg"
  },
  {
    "id": "prod-013",
    "category": "Vitamins",
    "brand": "Shelcal 500 Calcium + Vitamin D3",
    "salt": "Elemental Calcium (500 mg) + Vitamin D3 (250 IU)",
    "manufacturer": "Torrent Pharmaceuticals Ltd.",
    "packSize": "Strip of 15 Tablets",
    "ptr": 92.0,
    "ptc": 122.0,
    "mrp": 144.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-013.svg"
  },
  {
    "id": "prod-014",
    "category": "Vitamins",
    "brand": "SevenSeas Original Cod Liver Oil",
    "salt": "Omega-3 Fatty Acids + Vitamin A + Vitamin D",
    "manufacturer": "Procter & Gamble Health Ltd.",
    "packSize": "Bottle of 100 Capsules",
    "ptr": 228.0,
    "ptc": 299.0,
    "mrp": 350.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-014.jpg"
  },
  {
    "id": "prod-015",
    "category": "Vitamins",
    "brand": "Limcee Vitamin C 500mg Chewable",
    "salt": "Ascorbic Acid (500 mg)",
    "manufacturer": "Abbott Healthcare Pvt. Ltd.",
    "packSize": "Strip of 15 Tablets",
    "ptr": 17.5,
    "ptc": 24.0,
    "mrp": 28.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-015.jpg"
  },
  {
    "id": "prod-016",
    "category": "Vitamins",
    "brand": "Zincovit Multivitamin Syrup",
    "salt": "Multivitamins + Minerals + Zinc",
    "manufacturer": "Apex Laboratories Pvt. Ltd.",
    "packSize": "Bottle of 200 ml",
    "ptr": 96.0,
    "ptc": 125.0,
    "mrp": 145.0,
    "stock": "In Stock",
    "image": "images/products/gen-prod-016.svg"
  }
];

  const CATEGORIES = [
    "Everyday Essentials",
    "Health Devices",
    "Personal Care",
    "Baby Care",
    "Vitamins",
  ];

  const STOCK_STATUSES = ["In Stock", "Limited", "Out of Stock"];

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function getDefaultData() {
    return {
      profile: clone(DEFAULT_PROFILE),
      medicines: clone(DEFAULT_MEDICINES),
      savedAt: new Date().toISOString(),
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultData();
      const parsed = JSON.parse(raw);
      return {
        profile: Object.assign(clone(DEFAULT_PROFILE), parsed.profile || {}),
        medicines: Array.isArray(parsed.medicines) ? parsed.medicines : clone(DEFAULT_MEDICINES),
        savedAt: parsed.savedAt || new Date().toISOString(),
      };
    } catch {
      return getDefaultData();
    }
  }

  function saveData(data) {
    const payload = {
      profile: data.profile,
      medicines: data.medicines,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload;
  }

  function resetData() {
    const d = getDefaultData();
    localStorage.removeItem(STORAGE_KEY);
    return d;
  }

  function hasCustomData() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  }

  function formatINR(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return "₹0.00";
    return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatINRCompact(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return "₹0";
    return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: n % 1 === 0 ? 0 : 2 });
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return "Not set";
    const d = new Date(isoDate + "T00:00:00");
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function daysSince(isoDate) {
    if (!isoDate) return 999;
    const d = new Date(isoDate + "T00:00:00");
    if (Number.isNaN(d.getTime())) return 999;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((today - d) / 86400000);
  }

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function slugId() {
    return "med-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  global.YPStore = {
    STORAGE_KEY,
    CATEGORIES,
    STOCK_STATUSES,
    DEFAULT_PROFILE,
    DEFAULT_MEDICINES,
    loadData,
    saveData,
    resetData,
    hasCustomData,
    getDefaultData,
    formatINR,
    formatINRCompact,
    formatDateDisplay,
    daysSince,
    todayISO,
    slugId,
  };
})(window);
