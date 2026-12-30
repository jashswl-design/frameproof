# FrameProof (Phase 1 — v0.1)

A lightweight, DevOps-first **Photography & Visual Asset Client Review Platform** built with vanilla HTML, CSS, and JavaScript (zero external frameworks).

See [frameproof-project-overview-v0.1.md](frameproof-project-overview-v0.1.md) for the full functional design and Phase 1–5 DevOps roadmap.

## Quick Start (Local)

Serve the folder with a local HTTP server (required for clean IndexedDB origin storage and future `server-info.json` fetches):

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Demo Accounts

Password for all pre-seeded accounts: `Demo@1234`

- **Director:** `director@frameproof.demo`
- **Client 1:** `maya@acme.demo` (already joined `FP-2026`)
- **Client 2:** `liam@bright.demo` (already joined `FP-2026`)

## Sample Assets (`assets/samples/`)

The pre-seeded project **`FP-2026`** uses lightweight built-in SVG placeholders so the app works immediately offline.

To test with real photography:
1. Drop your own images (`JPG`, `PNG`, `WebP`, `TIFF`, or `PDF`) into `assets/samples/` (or anywhere on your computer).
2. Sign in as **Director**, open a project (or create a new one), and use the **Bulk Upload** drop zone to upload them — this tests client-side thumbnail generation, lazy loading, IndexedDB storage, and click-to-pin review end-to-end.

## Structure

```text
frameproof/
├── index.html              # App shell (Auth, Director/Client Portals, Review Workspace)
├── css/
│   └── style.css           # Mobile-first soft-curved stylesheet
├── js/
│   ├── storage.js          # Isolated async IndexedDB + Web Crypto auth layer
│   ├── email-template.js   # Formatted Project ID email builder (Outbox -> SES)
│   ├── demo-data.js        # Pre-seeded Director, Clients & FP-2026 project
│   └── app.js              # Routing, portals, bulk upload, lazy grid, pins & threads
├── assets/
│   └── samples/            # Drop your sample photos here
└── README.md
```

## Phase 1 Notes

- **Storage:** All accounts, salted SHA-256 password hashes, sessions (sliding expiry + absolute max lifetime), projects, asset metadata, and thumbnail/full-res blobs live in IndexedDB (`js/storage.js`).
- **TIFF Previews:** Native browser preview for `TIFF` is deferred to the Phase 3 S3-triggered Lambda thumbnail converter; in Phase 1, TIFF files show a clean preview/download card.
