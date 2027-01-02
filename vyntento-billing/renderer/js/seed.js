/* Clean initial state for Vyntento Pharmacy Billing Software
   Zero fake/mock data, zero hardcoded phone numbers. */
(function (global) {
  "use strict";

  function getCleanData() {
    return {
      schemaVersion: 2,
      store: {
        storeName: "",
        ownerName: "",
        gstin: "",
        dlNumber: "",
        address: "",
        invoicePrefix: "INV",
        nextBillSeq: 1001,
        whatsappUrl: "https://wa.me/",
        storeWebsiteUrl: "https://vyntento.site",
        syncEndpointUrl: "",
        mockSyncMode: false,
        thermalWidth: "80mm",
      },
      medicines: [],
      bills: [],
      purchases: [],
      parties: [],
      sync: {
        lastSyncedAt: null,
        lastStatus: "Offline ✓",
        queue: [],
      },
    };
  }

  global.VyntentoSeed = { getSeedData: getCleanData, getCleanData };
})(window);
