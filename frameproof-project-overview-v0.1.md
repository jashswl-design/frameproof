# FrameProof — Photography & Visual Asset Client Review Platform

## Project Overview, Functional Design & DevOps-First Roadmap — v0.1

**Version:** `v0.1` **Primary Focus:** DevOps Engineering & AWS Cloud Architecture (Application code is generated via Antigravity so your hands-on effort stays focused on Linux, Shell, Git, Docker, AWS, Terraform, CI/CD, and Kubernetes—only the concepts this project actually needs).

---

## 1. Project Vision & Real-World Problem

Photographers, creative directors, and production studios regularly deliver large batches of visual assets—product catalogs, executive headshots, workspace photography, event coverage, and marketing graphics—to clients for review. Today, that review loop breaks down across scattered chat threads, compressed email attachments, and vague feedback like *"can you fix the lighting on the third photo?"*

**FrameProof** solves this with a clean, fast, modern, soft-curved web portal where:

* **Directors / Photographers** organize shoots into projects, upload assets individually or in bulk, control project privacy, submit finalized selects for review, and manage multi-client feedback and threaded replies in one place.
* **Clients** sign in to their own portal, add or remove assigned projects using a unique **Project ID**, inspect assets in a fast lazy-loaded grid, click directly on any spot in an image to drop numbered visual feedback pins, and approve or request changes.

**Why This Project Is Built DevOps-First:** You do not need to spend weeks mastering frontend/backend development. The app stays clean, modular, and lightweight so you can generate the code quickly in Antigravity and spend 90% of your energy practicing real-world **DevOps operations, cloud networking, security, automation, and monitoring** around a realistic product.

---

## 2. Core Visual Asset Categories

Every photo or visual asset uploaded to FrameProof is organized under one of five real-world creative categories:

1. **Products & Services in Action** — Clean catalog shots for e-commerce paired with real-world usage shots so buyers can picture the value.
2. **People & Lifestyle** — Formal headshots for teams, executives, and advisors paired with relaxed behind-the-scenes or working moments.
3. **Spaces & Atmosphere** — Offices, studios, storefronts, venues, or job sites that provide visual context and credibility.
4. **Social Proof & Storytelling** — Client interactions, completed projects, before/after comparisons, and editorial visuals supporting a pitch or case study.
5. **UI, Graphics & Icons** — Logos, diagrams, banners, and templates for pitch decks, portals, and marketing pages.

---

## 3. User Roles, Authentication & Access Control

FrameProof separates **Directors** and **Clients** through dedicated signup, login, and role-based portal routing.

### A. Director / Photographer Accounts

* **Sign Up:** Full Name, Studio / Agency Name, Email Address, and Password.
* **Log In:** Email and Password authenticates the Director and opens their private **Director Dashboard**.
* **Access Scope:** Directors can create new projects or delete old projects, toggle project privacy (`Shared` vs. `Private`), upload/delete assets individually or in bulk, submit assets for review, reply inside comment threads, mark feedback resolved, and manage only the projects they own.

### B. Client Accounts

* **Sign Up:** Full Name, Company / Organization Name, Email Address, and Password.
* **Log In:** Email and Password authenticates the Client and opens their **Client Dashboard**.
* **Multi-Client Project Access via Project ID:**
  * Clients cannot browse other studios' or clients' projects.
  * A Director can share the same **Project ID** (e.g., `FP-4821`) with **multiple clients** (for example, a marketing manager, brand lead, and agency reviewer).
  * Clients can **add** a project to their **My Projects** list by entering its Project ID, and **remove** any project from **My Projects** at any time (removing unlinks it from that client's dashboard without deleting the Director's project or existing review history).
  * If the Director switches a project to **Private**, access is immediately revoked for all clients—even those who already have the Project ID or saved it in **My Projects**.
* **Asset Visibility:** Clients can only view assets whose status is `In Review`, `Approved`, or `Changes Requested` (Director `Draft` assets remain hidden).

### C. Session & Security Design

* Active user session persists across browser refreshes with a clear **Sign Out** button in the top bar.
* Combine sliding/renewal expiry with an absolute max lifetime, regenerate session IDs after login/privilege changes, and revoke sessions on logout or password resets.
* Unauthenticated visitors land on a clean soft-curved **Welcome / Sign In** screen with tabs to switch between **Director** and **Client** login or signup.
* **Phase 1 (Local):** Accounts, salted password hashes (via Web Crypto `SHA-256`), and sessions are stored locally in `js/storage.js` (with pre-seeded demo Director and Client accounts for instant testing).
* **Phase 3 (AWS Cloud):** Authentication and storage swap cleanly to a backend API backed by **DynamoDB + Amazon S3** (or Amazon Cognito) without changing the frontend UI.

---

## 4. End-to-End Application Workflow

### Step 1 — Director Creates a Project & Receives Formatted Email

1. Director signs in and clicks **+ New Project**.
2. Enters **Project Name**, **Client Name**, and a brief **Project Description**.
3. The system generates a unique, human-readable **Project ID** (e.g., `FP-4821`) with a one-click **Copy ID** button.
4. **Formatted Email Reference:** The Project ID, project summary, and portal link are automatically formatted into a clean reference email for the Director's registered email address:
   * **Phase 1 (Local):** Displays a **Formatted Email Preview** (saved in a local Sent/Outbox log) with one-click **"Copy Formatted Email"** and **"Open in Mail App (`mailto:`)"** actions.
   * **Phase 3 (AWS Cloud):** Sent automatically via **Amazon SES** when the project is created.

### Step 2 — Director Uploads (Single or Bulk), Sets Privacy & Submits for Review

1. **Individual & Bulk Upload:** Inside the project, the Director can drag-and-drop or select **one file or multiple files in bulk**.
2. **Supported Formats:** Supports popular image and visual proof formats—**JPEG/JPG, PNG, WebP, TIFF, and PDF** (for decks, banners, and print layouts).
   * *Rendering note:* `JPG`, `PNG`, and `WebP` render natively in `<img>`; `PDF` renders via an embedded viewer/canvas preview; `TIFF` displays via a lightweight client decoder in Phase 1 or an **S3-triggered Lambda thumbnail converter** in Phase 3.
3. For each file (or applied across a bulk batch), the Director sets a **Title**, **Category** (from the 5 categories), and **Version** (`v1`, `v2`, etc.).
4. Newly uploaded assets start in **Draft** status so the Director can curate the batch before sharing.
5. The Director clicks **Submit for Review** on individual assets (or **Submit All Drafts**), changing their status to **In Review**.
6. **Project Privacy Switch:** At any time, the Director can toggle the entire project between **Shared (Accessible via Project ID)** and **Private (Locked)**—instantly blocking all client access even with the Project ID.

### Step 3 — Clients Log In & Manage "My Projects"

1. Each Client logs into the **Client Portal** and adds projects to **My Projects** using the shared **Project ID** (or removes finished projects from their list).
2. Opening a shared project displays a clean, soft-curved **Asset Grid** showing approval progress (e.g., *3 of 5 Approved*), filter pills by **Category** and **Status**, and crisp thumbnails with version tags and comment counts.
3. If a project has been switched to **Private** by the Director, it displays a **Private / Access Paused** lock state and cannot be opened.

### Step 4 — Interactive Click-to-Pin Review & Multi-Client Feedback

1. Clicking any asset opens the **Review Workspace** (side-by-side asset viewer and comments panel on desktop; stacked asset-over-comments on mobile).
2. **Click-to-Pin Visual Feedback:** Clicking anywhere on the image drops a numbered pin (`#1`, `#2`, `#3`...) stored as percentage coordinates `(xPercent, yPercent)` so pins stay accurately positioned on every screen size.
3. The comment box links automatically to the active pin (with a one-click option to clear the pin and post a general note instead).
4. **Clean Multi-Client Organization:** Because multiple clients can review the same project simultaneously, the comments panel clearly organizes feedback with:
   * Reviewer initials/avatar, full name, company/role badge (`Client` vs. `Director`), and timestamp.
   * Filter controls: **All**, **Pinned Only**, **By Reviewer**, and **Open / Resolved**.
   * Interactive sync: clicking a comment highlights its numbered pin on the image, and clicking a pin scrolls to and highlights its comment.
5. Clients click **Approve** (`Approved`) or **Request Changes** (`Changes Requested`).

### Step 5 — Director Reviews Feedback & Uses Threaded Replies

1. Back in the **Director Portal**, the Director sees updated status badges and multi-client feedback across every asset.
2. **Threaded Comment Discussions:**
   * The Director (or any Client) can click **Reply** under any comment to start a conversation **Thread** attached to that specific feedback point.
   * To keep the review panel clean and scannable, threads stay neatly collapsed under the parent comment with a compact **"Open Thread (N replies)"** pill button.
   * Clicking **Open Thread** smoothly expands the indented reply list and inline reply box right beneath the comment, with a **Resolve Thread** toggle for the Director once the edit (e.g., `v2`) is complete.

---

## 5. Performance, Progressive Asset Loading & Multi-File Structure

### 3-Layer Fast Asset Loading (No Slow Bulk Loads)

Opening a project with 50–200+ high-res photos must never download all originals at once. FrameProof uses three layers of progressive loading:

1. **Thumbnails in the Grid, Full-Res Only on Click:** On upload, the system creates a lightweight \~30–50 KB thumbnail (via browser `<canvas>` resize in Phase 1; via **S3-triggered Lambda** in Phase 3). The project grid loads only these thumbnails; the full-resolution image or PDF downloads only when a user opens that asset in the Review Workspace.
2. **Visible-First Native Lazy Loading:** Every grid `<img>` uses `loading="lazy" decoding="async"` so the browser loads only assets currently in the viewport and fetches off-screen thumbnails just before the user scrolls to them.
3. **Batch Rendering / Infinite Scroll (`IntersectionObserver`):** Large projects render the first **12–20 asset cards** initially and automatically load the next batch as the user scrolls down, keeping mobile RAM and network usage low.

### Visual & Mobile-First Principles

* **Modern Soft-Curved UI:** Generous rounded corners (`16px–24px` cards, `12px` controls, pill badges), soft layered elevation, warm neutral surfaces, and clear status color coding (Slate = Draft, Amber = In Review, Emerald = Approved, Rose = Changes Requested, Charcoal = Private/Locked).
* **Mobile-First Responsiveness:** Zero horizontal overflow from `360px` phones to widescreen desktops; tap-friendly `>= 44px` controls; `1 → 2 → 3` column responsive asset grid; touch-friendly pin placement and expandable comment threads on mobile.
* **Fast Everywhere:** Zero external CDN frameworks (pure HTML5, custom CSS with variables, vanilla ES6+ JS with `defer`).

### Multi-File Structure

```text
frameproof/
├── index.html              # Semantic app shell (Auth, Director Portal, Client Portal)
├── css/
│   └── style.css           # Mobile-first soft-curved stylesheet with CSS variables
├── js/
│   ├── storage.js          # Isolated async storage & auth layer (IndexedDB → AWS API/S3)
│   ├── email-template.js   # Formatted Project ID email builder (Outbox preview → Amazon SES)
│   ├── demo-data.js        # Pre-seeded demo Director, Clients, and sample project (FP-2026)
│   └── app.js              # Auth routing, Director & Client portals, Bulk Upload, Lazy Grid, Pins & Threads
├── assets/
│   └── samples/            # 5 lightweight sample visuals covering all 5 asset categories
├── server-info.json        # Optional EC2 IMDSv2 metadata file for AWS failover visibility
├── Dockerfile              # Container build for Phase 2 (Docker) & Phase 5 (Kubernetes)
└── README.md               # Local run & DevOps deployment guide
```

---

## 6. Core Data Entities (v0.1)

| Entity | Key Fields | Purpose |
| :--- | :--- | :--- |
| **User** | `id`, `role` (`director` \| `client`), `name`, `organization`, `email`, `passwordHash`, `joinedProjectIds[]`, `createdAt` | Powers separate Director and Client accounts, authentication, and saved **My Projects** management. |
| **Project** | `id` (e.g., `FP-2026`), `directorId`, `name`, `clientName`, `description`, `visibility` (`shared` \| `private`), `createdAt`, `assets[]` | Groups a shoot's assets under a shareable Project ID with instant Director privacy lock. |
| **Asset** | `id`, `title`, `category`, `fileType` (`jpg` \| `png` \| `webp` \| `tiff` \| `pdf`), `version`, `status` (`draft` \| `in_review` \| `approved` \| `changes_requested`), `thumbBlobKey`, `fullBlobKey`, `uploadedAt`, `comments[]` | Represents a deliverable asset with separate thumbnail and full-resolution references for fast lazy loading. |
| **Comment** | `id`, `authorId`, `authorRole`, `authorName`, `authorOrg`, `text`, `pin` (`{ xPercent, yPercent, number }` \| `null`), `resolved` (`boolean`), `replies[]`, `createdAt` | Stores top-level pinned or general review notes from multiple clients, each supporting nested `replies[]` threads (`{ id, authorId, authorRole, authorName, text, createdAt }`). |

---

## 7. DevOps-First Project Phases (Only What This Project Needs)

Every phase below focuses on **only the DevOps tools and concepts required to run, secure, automate, and scale FrameProof**—skipping unrelated enterprise bloat.

### Phase 1 — Local App Build & Version Control (Windows + Git/GitHub)

* **App Step:** Generate and verify the local FrameProof app (`v0.1`) in Antigravity.
* **DevOps Concepts Practiced:**
  * **Windows + Local Dev Tools:** Running a local static server (`python -m http.server`), inspecting network/lazy-loading in Browser DevTools.
  * **Git & GitHub:** Repository setup (`git init`), `.gitignore`, branching (`main` vs. `dev`), clean commit messages, Pull Requests, and release tagging (`v0.1`).

### Phase 2 — Linux Administration, Shell Scripting & Containerization (Linux + Bash + Docker)

* **DevOps Concepts Practiced:**
  * **Linux & Apache (`httpd`):** Package installs (`dnf`/`apt`), directory ownership and permissions (`chmod`/`chown` on `/var/www/html`), `systemd` service control (`systemctl start/enable/status`), port/process checks (`ss -tulpn`), and log debugging (`/var/log/httpd/access_log` & `error_log`).
  * **Shell Scripting (Bash):** Writing an automated **EC2 User Data** bootstrap script that installs Apache, pulls FrameProof from Git, and queries **EC2 IMDSv2** to generate `server-info.json` on boot.
  * **Docker:** Writing a lightweight `Dockerfile` (Nginx/Apache serving FrameProof) and `docker-compose.yml` to build, run, and test the exact same environment locally and on Linux servers.

### Phase 3 — AWS Cloud Deployment & Operations (All 9 Class Assignments + 5 Project Assignments)

Executed in real-world production dependency order (see Section 8 below):

* **Stage 1:** IAM, EC2 Roles, CloudTrail, and S3 Media/Reports Buckets.
* **Stage 2:** VPC + Apache EC2 + ALB failover, DynamoDB + S3 Pre-Signed URL API, Amazon SES formatted emails, and S3-triggered Lambda thumbnails.
* **Stage 3:** Multi-VPC networking with VPC Peering and Transit Gateway.
* **Stage 4:** 3 Python Ops Audit Lambdas (EC2 Inventory, Unattached EBS, Security Group Audit → timestamped CSVs in S3).
* **Stage 5:** CloudWatch CPU & Disk Alarms + SNS email notifications + optional CloudFront/ACM HTTPS.

### Phase 4 — Infrastructure as Code & Professional CI/CD Automation (Terraform + Jenkins)

* **DevOps Concepts Practiced:**
  * **Terraform (IaC):** Codify your FrameProof VPC, Subnets, Security Groups, EC2, ALB, and S3 buckets into reusable `.tf` files (`variables.tf`, `main.tf`, `outputs.tf`) so you can run `terraform apply` to spin up the stack and `terraform destroy` after testing to keep AWS bills near zero.
  * **Professional CI/CD Pipeline (Jenkins + `Jenkinsfile`, optional GitHub Actions):** Build an automated, multi-stage **Pipeline-as-Code** workflow triggered via GitHub webhooks on Pull Requests and merges to `main`:
    1. **Checkout & Validate:** Pull source, check JS syntax (`node --check`), and verify required assets/configs.
    2. **Build & Smoke Test:** Build the versioned FrameProof Docker image (tagged with build number / Git commit SHA) and run an automated container health check.
    3. **Security & Registry Push:** Store secrets securely in Jenkins Credentials (zero hardcoded keys) and push verified images to Amazon ECR / Docker Hub.
    4. **Staged Deploy & Approval:** Auto-deploy to a test/staging target, then deploy to production EC2/S3 with a manual approval gate and easy rollback to the previous image tag.
    5. **Post-Deploy Verification & Alerts:** Probe the ALB/endpoint health check after deploy and send pass/fail notifications via email or SNS.

### Phase 5 — Kubernetes Scaling (Optional Final Capstone — Minikube / EKS)

* **DevOps Concepts Practiced (Only Once Phases 1–4 Are Complete):**
  * Package the FrameProof Docker container into a Kubernetes **Deployment** (2+ replicas for self-healing failover), **Service**, and **Ingress**—understanding how Kubernetes automates the multi-AZ resilience you built manually with EC2 + ALB in Phase 3.

### DevOps Scope Guardrail: What to Focus On vs. Skip for Now

| Focus On (Used Directly in FrameProof) | Skip for Now (Not Needed for This Project) |
| :--- | :--- |
| Linux CLI, permissions, `systemd`, Apache logs | Kernel tuning, SELinux custom policy authoring |
| Bash scripting (EC2 User Data, IMDSv2, stress tests) | Complex multi-file Bash frameworks |
| Git branching, PRs, tags, `.gitignore` | Advanced Git internals / monorepo tooling |
| Dockerfiles, images, containers, port mapping | Multi-stage microservice meshes |
| AWS VPC, EC2, ALB, Peering, TGW, S3, DynamoDB, SES, Lambda, IAM, CloudTrail, CloudWatch, SNS | Kafka/MSK, Redshift, SageMaker, Step Functions |
| Terraform basics (`init`, `plan`, `apply`, `destroy`, state) | Multi-account Terragrunt enterprise setups |
| Professional CI/CD with Jenkins (`Jenkinsfile`, webhooks, credentials, build/test/push/deploy stages, rollback tags) | Complex canary/service-mesh rollouts (Istio/ArgoCD) |

---

## 8. Complete Reordered AWS Assignments Roadmap (Phase 3 Execution Order)

All **9 Class Assignments** and **5 Project Assignments** ordered in the exact sequence needed to build FrameProof cleanly on AWS:

| Order | Assignment Type & Name | Role in FrameProof |
| :--- | :--- | :--- |
| **1** | **Class Assignment 7 — IAM + CloudTrail** | Create `Ops` IAM group/user, create the **EC2 IAM Role** (S3/DynamoDB/SES access, zero hardcoded keys), and enable **CloudTrail** from Day 1 to audit EC2 launch/stop/start events. |
| **2** | **Project Assignment 1 — Amazon S3 Media & Reports Storage** | Create private encrypted S3 bucket `frameproof-media-<name>` (with CORS + Block Public Access) for client uploads, plus `frameproof-ops-reports-<name>` for Lambda audit CSVs. |
| **3** | **Class Assignment 1 — VPC + EC2 + ALB (`Web-VPC`)** | Build `Web-VPC` (2 public + 2 private subnets), launch 2 Apache EC2s across 2 AZs with the EC2 IAM Role, deploy FrameProof behind an ALB with health checks, and stop 1 EC2 to verify failover via `server-info.json`. |
| **4** | **Project Assignment 2 — Cloud Data Store & S3 Pre-Signed URL API** | Create **DynamoDB** tables (`Users`, `Projects`, `Assets`, `Comments`) and run a lightweight API behind Apache on EC2 so logins, sessions, privacy locks, pins, threads, and secure S3 uploads work across all devices. |
| **5** | **Project Assignment 3 — Formatted Project ID Emails (Amazon SES)** | Verify sender/test email in **Amazon SES** and automatically send the formatted HTML Project ID email when a Director creates a project. |
| **6** | **Project Assignment 4 — S3-Triggered Lambda Thumbnail Generator** | Trigger a Python Lambda (Pillow) on S3 `ObjectCreated` events to convert heavy uploads and `TIFF` files into fast mobile-friendly WebP/JPG thumbnails. |
| **7** | **Class Assignment 2 — VPC Peering (`Web-VPC` ↔ `App-VPC`)** | Create `App-VPC` (different CIDR) with an internal EC2, set up VPC Peering, route tables, and security groups, and verify private-IP connectivity between both EC2s. |
| **8** | **Class Assignment 3 — Transit Gateway (`Web-VPC` + `App-VPC` + `Archive-VPC`)** | Add a 3rd VPC (`Archive-VPC` for studio backups), attach all 3 VPCs to one Transit Gateway with route propagation, and verify full private connectivity across all 3 instances. |
| **9** | **Class Assignment 4 — Lambda: EC2 Inventory Report** | Python Lambda listing all FrameProof EC2s (running, stopped, terminated) → timestamped CSV uploaded to S3. |
| **10** | **Class Assignment 5 — Lambda: Unattached EBS Volume Report** | Python Lambda detecting orphaned unattached EBS volumes → timestamped CSV uploaded to S3. |
| **11** | **Class Assignment 6 — Lambda: Security Group Audit** | Python Lambda flagging Security Groups open to `0.0.0.0/0` (especially SSH 22 and RDP 3389) → timestamped CSV uploaded to S3. |
| **12** | **Class Assignment 8 — CloudWatch CPU Utilisation Alarm (>80% + SNS)** | Monitor FrameProof EC2 CPU utilization, subscribe email via SNS, run CPU stress test, and verify alarm + email alert. |
| **13** | **Class Assignment 9 — CloudWatch Disk Utilisation Alarm (>80% + SNS)** | Install CloudWatch Agent for EBS disk metrics, configure >80% disk alarm + SNS email, simulate bulk-upload disk fill, and verify alert. |
| **14** | **Project Assignment 5 — HTTPS & Global Edge Delivery (CloudFront + ACM)** | *(Optional Production Polish)* Put CloudFront + ACM SSL certificate in front of your ALB and S3 bucket for encrypted HTTPS logins and fast global gallery loading. |