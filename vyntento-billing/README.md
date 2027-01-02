# Vyntento Pharmacy Billing Software

Unified **online + offline-first** billing, inventory, credit (`उधार`) ledger, reporting, and website sync app by **Vyntento** (`vyntento.site`).

- **One complete software:** Zero payment/plan locks, zero demo data, starts 100% clean.
- **Online & Offline:** Works seamlessly without internet; automatically queues changes and syncs every hour (plus manual **Sync Now**) when connected to a configured Sync API.
- **Real Vyntento branding:** Uses the real Vyntento wordmark logo and favicon/window icon.
- **Built-in Instruction Guide:** Simple English + Hindi setup guide inside the app (**Guide / सहायता**).

## Run in Browser
Serve `vyntento-billing/` with any static server (e.g., `python -m http.server 8080`) and visit `http://localhost:8080/renderer/`.

## Run Desktop & Build Single Windows `.exe`
```powershell
cd vyntento-billing
npm install
npm start       # Launch Electron desktop app
npm run dist:win # Build single installer in dist-final/
```

## Syntax Check
```powershell
npm run check
```
