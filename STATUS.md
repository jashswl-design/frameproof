# FrameProof — Project Status & Agent Handoff

> **Purpose:** Living snapshot of what is built, verified, and next up. A new chat or agent should read this file first alongside [frameproof-project-overview-v0.1.md](frameproof-project-overview-v0.1.md) to resume without missing context.
>
> **Last Updated:** 2026-12-30  
> **Current Phase:** Phase 2 complete (Docker + EC2 User Data script ready) — ready to commit/push `dev0.1` and start **Phase 3 (AWS Assignments)**

---

## 1. Current State Summary

**Phase 1 (`v0.1`) is complete.** The local web application is built, verified for syntax and asset integrity, initialized with Git (`.gitignore` included), pushed to GitHub on branch `dev0.1` (with `main` protected by a PR ruleset), and tagged `v0.1`. No backend server, Docker config, Terraform, Jenkins pipeline, or AWS infrastructure exists yet.

- **GitHub Repo:** `https://github.com/jashswl-design/frameproof.git`
- **Active Branch:** `dev0.1` (nothing pushed directly to `main`; GitHub PR ruleset blocks direct pushes to `main` from collaborators and requires Pull Requests).

---

## 2. Workspace Structure

```text
FrameProof/
├── index.html                           # Semantic app shell (Auth, Director/Client portals, Review Workspace, modals)
├── css/
│   └── style.css                        # Mobile-first soft-curved stylesheet (1 -> 2 -> 3 grid, >=44px tap targets)
├── js/
│   ├── storage.js                       # Async IndexedDB layer (DB v2) + salted SHA-256 auth + sliding/max sessions
│   ├── email-template.js                # Editable invite builder with blank-recipient mailto: link
│   ├── demo-data.js                     # Pre-seeds Director, 2 Clients, FP-2026 & FP-2040 with real sample images
│   └── app.js                           # Routing, portals, bulk upload, lazy grid, click-to-pin, threads
├── assets/
│   └── samples/                         # 15 local sample images (3 per category) + README.txt
├── .dockerignore                        # Keeps Docker image lean
├── Dockerfile                           # nginx:1.27-alpine serving FrameProof with health check
├── docker-compose.yml                   # Local one-command run on http://localhost:8080
├── scripts/
│   └── user-data.sh                     # Ubuntu 24.04 EC2 bootstrap (Apache2 + Git + IMDSv2 -> server-info.json)
├── .gitignore                           # Ignores OS/editor noise, secrets, logs, Python cache, Terraform state, server-info.json
├── frameproof-project-overview-v0.1.md  # Full functional spec & Phase 1-5 DevOps roadmap
├── README.md                            # Local run instructions & demo credentials
├── STATUS.md                            # This handoff document
└── .agents/
    ├── rules/karpathy-guidelines.md     # Always-on coding discipline rules
    └── skills/                          # think-before-coding, surgical-review, goal-driven-verify
```

*(Cleaned up earlier: removed duplicate `GEMINI.md`, template `ANTIGRAVITY.md`, and duplicate `.agents/skills/karpathy-guidelines/`.)*

---

## 3. Completed Features & Design Decisions

### App Core (Phase 1 `v0.1`)
- **Separate Director & Client portals** with role-based signup/login, Sign Out, and session persistence.
- **5 visual asset categories** matching the spec.
- **Single & Bulk Upload** (`JPG`, `PNG`, `WebP`, `TIFF`, `PDF`) via drag-and-drop or file picker, defaulting to `Draft`.
- **Client-side `<canvas>` thumbnail generation** for fast grid loads (full-res loads only inside Review Workspace).
- **3-layer progressive asset loading:** thumbnails in grid, `loading="lazy" decoding="async"`, and `IntersectionObserver` batches of 12.
- **Review Workspace:** click-to-pin numbered markers stored as `(xPercent, yPercent)`, general notes, reviewer & status/mode filters (`All`, `Pinned Only`, `Open`, `Resolved`), interactive pin ↔ comment highlight sync, Client **Approve** / **Request Changes**, collapsed reply threads (`Open Thread (N replies)`), and Director **Resolve Thread** toggle.
- **PDF & TIFF handling:** native `<img>` for `JPG`/`PNG`/`WebP`, `<iframe>` for `PDF`, download/info fallback card for `TIFF` (real TIFF thumbnail conversion deferred to Phase 3 Lambda).

### Implemented Changes & Refinements
- **Storage engine (`js/storage.js`):** Chosen **IndexedDB** (`frameproof_db_v1`, schema version `2`) for all data and image blobs (`users`, `sessions`, `projects`, `blobs`) behind an async API so Phase 3 can swap cleanly to DynamoDB + S3.
- **Session security:** Sliding renewal (24h) capped by absolute max lifetime (7d), regenerated session ID on login, revoked on sign-out.
- **Phone / LAN HTTP login fix (`js/storage.js`):** Added a pure-JS `sha256Fallback()` that runs **only** when `crypto.subtle` is unavailable (non-secure HTTP LAN origins like `http://192.168.1.100:8000/`). Native Web Crypto `crypto.subtle.digest("SHA-256", ...)` is still used on `localhost` and `https://`.
- **Real sample images (`assets/samples/`, `js/demo-data.js`):** Copied 15 images (3 per category) into `assets/samples/` and wired them into two seeded projects:
  - `FP-2026` (*Acme Brand Refresh*, 5 assets, pinned comments + reply thread)
  - `FP-2040` (*Northlight Studio Lookbook*, 10 assets, 2 per category)
  - Includes one-time `upgradeExistingDemoIfNeeded()` so browsers with earlier SVG placeholders upgrade automatically on refresh without wiping custom projects.
- **Director `Move to Draft` (`js/app.js`):** Added **Move to Draft** button for Directors on both the project asset grid and Review Workspace topbar for any non-draft asset (`in_review`, `approved`, `changes_requested`).
- **Outbox removed:** Removed the Outbox UI button, modal, CSS, `addOutboxEntry()`, and bumped IndexedDB to v2 to delete any old `outbox` object store. Alerts/notifications are planned for a later phase.
- **Editable `Share` email (`js/email-template.js`, `js/app.js`):**
  - Renamed `Share Mail` → **`Share`** on Director project cards and project detail header.
  - Hidden whenever a project is set to **Private**.
  - Opens a modal with editable **Subject** and **Message** fields, **Copy Mail Text**, and **Open in Mail App** (`mailto:?subject=...&body=...` with **no pre-filled `To:`** address, dynamically synced to edits).
  - Uses the Director's preferred default template (`[FrameProof] Review Project: <name> (<id>)`, `Hi , I'm <director>`, Project ID/Name/Director/Studio/Email/Portal Link, `Best, <director>`).
- **Random, unguessable Project IDs (`js/storage.js`):** Upgraded `generateUniqueProjectId()` from 4 digits (`Math.random()`) to cryptographically random `FP-XXXX-XXXX` using `crypto.getRandomValues` and an unambiguous 32-char alphabet (no `0/O/1/I`, ~1.1T combinations). Demo IDs `FP-2026` and `FP-2040` remain unchanged.
- **Roadmap update (`frameproof-project-overview-v0.1.md`):** Updated **Phase 4** and the DevOps Scope Guardrail table to specify a **professional multi-stage CI/CD pipeline with Jenkins (`Jenkinsfile`)** (Checkout & Validate → Docker Build & Smoke Test → Credentials & Registry Push → Staged Deploy + Manual Approval + Rollback → Post-Deploy Health Check & Alerts).
- **Floating `Server Info` icon & modal (`index.html`, `css/style.css`, `js/app.js`):** Added a small bottom-right floating icon button visible on every screen (including Login) for live instructor verification. Fetches `server-info.json` with `cache: "no-store"` + **Refresh** button and shows grouped sections (Compute & Location, Networking, Storage & App Services, Container & Build, Ops Audit Lambdas), displaying `Local Dev` / `Pending (Phase 3)` until Phase 2/3 assignments populate `server-info.json`.
- **Isolated `Demo Accounts` floating icon (`index.html`, `css/style.css`, `js/app.js`):** Moved demo credentials out of the Sign In card into a small floating icon stacked above `Server Info` (visible on the Auth screen only). Clicking an account autofills role/email/`Demo@1234` and closes the modal. Kept isolated so it can be cleanly removed before final production deployment.
- **Phase 2 container & EC2 bootstrap files:** Created `.dockerignore`, `Dockerfile` (`nginx:1.27-alpine` + `HEALTHCHECK`), `docker-compose.yml` (`http://localhost:8080`), and `scripts/user-data.sh` (Ubuntu 24.04 Apache2 bootstrap pulling `dev0.1`, querying IMDSv2 securely, writing `server-info.json`, LF line endings verified).

---

## 4. Local Run & Demo Accounts

```powershell
python -m http.server 8000
```
Open `http://localhost:8000` (or `http://<LAN-IP>:8000` on phone over same Wi-Fi).

Password for all demo accounts: `Demo@1234`
- **Director:** `director@frameproof.demo`
- **Client 1:** `maya@acme.demo` (joined `FP-2026`, `FP-2040`)
- **Client 2:** `liam@bright.demo` (joined `FP-2026`, `FP-2040`)

---

## 5. Verification Completed So Far

- `node --check` passed on `js/storage.js`, `js/email-template.js`, `js/demo-data.js`, `js/app.js`.
- Verified `sha256Fallback()` matches Node's `crypto.createHash("sha256")` byte-for-byte on 4 test vectors (`""`, `"abc"`, `"mysalt:Demo@1234"`, 200-char string).
- Verified all 15 `assets/samples/...` paths referenced in `js/demo-data.js` exist (`missing: 0`).
- Verified no leftover `outbox` references exist outside the IndexedDB v2 `deleteObjectStore("outbox")` migration in `js/storage.js`.
- Verified random Project ID generator format (`FP-CF46-ANKS`, `FP-PPFF-6XSB`, `FP-JDWH-JL7T`).

---

## 6. Known Phase 1 Limitations

- **Per-device / per-origin IndexedDB:** There is no backend server yet, so laptop (`localhost:8000`) and phone (`192.168.1.100:8000`) maintain separate local databases. Changes like `Move to Draft` or `Set Private` only sync across accounts within the same browser/origin until **Phase 3 (DynamoDB + S3 API)** is built.
- **Plain HTTP on LAN:** Only safe for dummy demo passwords on home Wi-Fi; real auth moves behind HTTPS (CloudFront + ACM) in Phase 3.
- **No cross-tab live push:** Two open tabs in the same browser require a refresh/re-open to see each other's changes.
- **TIFF previews:** Deferred to Phase 3 S3-triggered Lambda thumbnail converter.

---

## 7. Next Steps (Exact Order)

1. ~~**Finish Phase 1 — Git & GitHub**~~ *(DONE — pushed to `dev0.1`, `.gitignore` added, `v0.1` tagged, `main` PR ruleset active)*
2. ~~**Phase 2 — Linux, Bash & Docker**~~ *(DONE — `.dockerignore`, `Dockerfile`, `docker-compose.yml`, and `scripts/user-data.sh` created; commit/push to `dev0.1` pending)*
3. **Phase 3 — AWS Cloud (14 ordered assignments)** *(NEXT)*
   - Start with **Order 1: Class Assignment 7 — IAM + CloudTrail**.
   - IAM/CloudTrail → S3 buckets → VPC + EC2 + ALB failover → **DynamoDB + S3 Pre-Signed URL API** (enables real cross-device sync & user alerts) → SES → Lambda thumbnails → VPC Peering → Transit Gateway → 3 Ops Audit Lambdas → CloudWatch/SNS alarms → CloudFront/ACM HTTPS.
4. **Phase 4 — Terraform + Professional Jenkins CI/CD (`Jenkinsfile`)**
5. **Phase 5 — Optional Kubernetes Scaling (Minikube / EKS)**
