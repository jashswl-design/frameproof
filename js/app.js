/**
 * FrameProof — Main Application Logic (Phase 1)
 * Pure vanilla ES6+ with zero external frameworks.
 */
(function () {
  const CATEGORIES = [
    "Products & Services in Action",
    "People & Lifestyle",
    "Spaces & Atmosphere",
    "Social Proof & Storytelling",
    "UI, Graphics & Icons",
  ];

  const STATUS_META = {
    draft: { label: "Draft", pillClass: "pill-slate" },
    in_review: { label: "In Review", pillClass: "pill-amber" },
    approved: { label: "Approved", pillClass: "pill-emerald" },
    changes_requested: { label: "Changes Requested", pillClass: "pill-rose" },
  };

  const BATCH_SIZE = 12;

  const state = {
    user: null,
    authRole: "director",
    authMode: "login",
    currentProjectId: null,
    currentAssetId: null,
    categoryFilter: "all",
    statusFilter: "all",
    renderedCount: 0,
    pendingPin: null, // { xPercent, yPercent }
    activeCommentId: null,
    expandedThreads: new Set(),
    objectUrls: new Set(),
    gridObserver: null,
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTime(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function initials(name) {
    return (name || "?")
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || "")
      .join("");
  }

  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    $("toast-container").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  async function copyText(text, label = "Copied to clipboard") {
    try {
      await navigator.clipboard.writeText(text);
      toast(label);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(label);
    }
  }

  function revokeTrackedUrls() {
    for (const url of state.objectUrls) URL.revokeObjectURL(url);
    state.objectUrls.clear();
  }

  async function resolveAssetSrc(key) {
    if (!key) return "";
    if (key.startsWith("data:") || key.startsWith("http") || key.startsWith("assets/")) {
      return key;
    }
    const blob = await window.FPStorage.getBlob(key);
    if (!blob) return "";
    const url = URL.createObjectURL(blob);
    state.objectUrls.add(url);
    return url;
  }

  function detectFileType(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (ext === "jpeg" || ext === "jpg") return "jpg";
    if (ext === "png") return "png";
    if (ext === "webp") return "webp";
    if (ext === "tif" || ext === "tiff") return "tiff";
    if (ext === "pdf") return "pdf";
    return null;
  }

  function makePlaceholderDataUri(label, bg = "#334155") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
      <rect width="640" height="480" fill="${bg}"/>
      <rect x="40" y="40" width="560" height="400" rx="24" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
      <text x="320" y="238" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="42" font-weight="700">${label}</text>
      <text x="320" y="284" text-anchor="middle" fill="rgba(255,255,255,0.78)" font-family="system-ui,sans-serif" font-size="20">Open to preview</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  async function generateThumbnail(file, fileType) {
    if (fileType === "pdf") {
      return makePlaceholderDataUri("PDF", "#9f1239");
    }
    if (fileType === "tiff") {
      return makePlaceholderDataUri("TIFF", "#475569");
    }
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const maxW = 480;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            resolve(blob || file);
          },
          "image/jpeg",
          0.74
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(makePlaceholderDataUri(fileType.toUpperCase(), "#475569"));
      };
      img.src = url;
    });
  }

  /* -------------------- View Switching -------------------- */
  function showView(viewId) {
    for (const id of ["auth-view", "dashboard-view", "project-view", "review-view"]) {
      $(id).classList.toggle("hidden", id !== viewId);
    }
    $("app-header").classList.toggle("hidden", viewId === "auth-view");
    $("demo-accounts-btn").classList.toggle("hidden", viewId !== "auth-view");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function updateHeader() {
    if (!state.user) return;
    const roleLabel = state.user.role === "director" ? "Director" : "Client";
    $("user-badge").textContent = `${state.user.name} · ${roleLabel}`;
  }

  /* -------------------- Modal -------------------- */
  function openModal(title, bodyNode) {
    $("modal-title").textContent = title;
    const body = $("modal-body");
    body.innerHTML = "";
    body.appendChild(bodyNode);
    $("modal-backdrop").classList.remove("hidden");
  }

  function closeModal() {
    $("modal-backdrop").classList.add("hidden");
  }

  /* -------------------- Auth -------------------- */
  function syncAuthFormUI() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.role === state.authRole;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      const active = btn.dataset.mode === state.authMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    const isSignup = state.authMode === "signup";
    $("signup-fields").classList.toggle("hidden", !isSignup);
    $("auth-org-label").textContent =
      state.authRole === "director" ? "Studio / Agency Name" : "Company / Organization Name";
    const roleTitle = state.authRole === "director" ? "Director" : "Client";
    $("auth-submit-btn").textContent = isSignup
      ? `Create ${roleTitle} Account`
      : `Sign In as ${roleTitle}`;
    $("auth-error").classList.add("hidden");
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    const errEl = $("auth-error");
    errEl.classList.add("hidden");

    const email = $("auth-email").value.trim();
    const password = $("auth-password").value;
    try {
      if (state.authMode === "signup") {
        const name = $("auth-name").value.trim();
        const org = $("auth-org").value.trim();
        if (!name || !org) throw new Error("Please enter your full name and organization.");
        if (!email) throw new Error("Please enter a valid email address.");
        if (password.length < 6) throw new Error("Password must be at least 6 characters.");
        const user = await window.FPStorage.createUser({
          role: state.authRole,
          name,
          organization: org,
          email,
          password,
        });
        await window.FPStorage.createSession(user.id);
        state.user = user;
        toast(`Welcome, ${user.name}!`);
      } else {
        state.user = await window.FPStorage.signIn(state.authRole, email, password);
        toast(`Signed in as ${state.user.name}`);
      }
      updateHeader();
      await renderDashboard();
    } catch (err) {
      errEl.textContent = err.message || "Authentication failed.";
      errEl.classList.remove("hidden");
    }
  }

  /* -------------------- Dashboard -------------------- */
  function projectProgress(project, isClient) {
    const visible = isClient
      ? project.assets.filter((a) => a.status !== "draft")
      : project.assets;
    const approved = visible.filter((a) => a.status === "approved").length;
    const total = visible.length;
    const pct = total ? Math.round((approved / total) * 100) : 0;
    return { approved, total, pct };
  }

  async function renderDashboard() {
    revokeTrackedUrls();
    state.currentProjectId = null;
    state.currentAssetId = null;
    showView("dashboard-view");

    const isDirector = state.user.role === "director";
    $("dashboard-title").textContent = isDirector ? "Director Projects" : "My Projects";
    $("dashboard-subtitle").textContent = isDirector
      ? "Create shoots, control privacy, upload selects, and manage client feedback."
      : "Add assigned projects using their Project ID to review and pin feedback.";
    $("join-project-form").classList.toggle("hidden", isDirector);

    const actions = $("dashboard-actions");
    actions.innerHTML = "";
    if (isDirector) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.textContent = "+ New Project";
      btn.addEventListener("click", openNewProjectModal);
      actions.appendChild(btn);
    }

    const allProjects = await window.FPStorage.getAll("projects");
    const projects = isDirector
      ? allProjects.filter((p) => p.directorId === state.user.id)
      : (state.user.joinedProjectIds || [])
          .map((id) => allProjects.find((p) => p.id === id))
          .filter(Boolean);

    projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const grid = $("projects-grid");
    grid.innerHTML = "";

    if (projects.length === 0) {
      grid.innerHTML = `<div class="empty-state">${
        isDirector
          ? "No projects yet. Click <strong>+ New Project</strong> to create your first shoot."
          : "No projects saved yet. Enter a <strong>Project ID</strong> above (try <code>FP-2026</code>)."
      }</div>`;
      return;
    }

    for (const p of projects) {
      const isPrivate = p.visibility === "private";
      const { approved, total, pct } = projectProgress(p, !isDirector);
      const card = document.createElement("article");
      card.className = "card project-card";
      card.innerHTML = `
        <div class="project-card-top">
          <div>
            <h3>${escapeHtml(p.name)}</h3>
            <p class="muted">${escapeHtml(p.clientName || "Client")}</p>
          </div>
          <span class="project-id-pill">${escapeHtml(p.id)}</span>
        </div>
        <div class="badge-row">
          <span class="pill ${isPrivate ? "pill-charcoal" : "pill-emerald"}">
            ${isPrivate ? "Private · Locked" : "Shared"}
          </span>
          <span class="pill pill-slate">${approved} of ${total} Approved</span>
        </div>
        ${p.description ? `<p class="muted">${escapeHtml(p.description)}</p>` : ""}
        <div class="progress-track" aria-label="Approval progress">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="project-card-actions"></div>
      `;

      const act = card.querySelector(".project-card-actions");
      if (isDirector) {
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "btn btn-primary btn-sm";
        openBtn.textContent = "Open Project";
        openBtn.addEventListener("click", () => renderProject(p.id));

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "btn btn-secondary btn-sm";
        copyBtn.textContent = "Copy ID";
        copyBtn.addEventListener("click", () => copyText(p.id, `Copied ${p.id}`));

        const privBtn = document.createElement("button");
        privBtn.type = "button";
        privBtn.className = "btn btn-secondary btn-sm";
        privBtn.textContent = isPrivate ? "Set Shared" : "Set Private";
        privBtn.addEventListener("click", async () => {
          p.visibility = isPrivate ? "shared" : "private";
          await window.FPStorage.put("projects", p);
          toast(`${p.id} is now ${p.visibility === "private" ? "Private (locked)" : "Shared"}`);
          renderDashboard();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-danger btn-sm";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", async () => {
          if (!confirm(`Delete project "${p.name}" (${p.id}) and all its assets?`)) return;
          await window.FPStorage.deleteProject(p.id);
          toast(`Deleted ${p.id}`);
          renderDashboard();
        });

        if (!isPrivate) {
          const shareBtn = document.createElement("button");
          shareBtn.type = "button";
          shareBtn.className = "btn btn-secondary btn-sm";
          shareBtn.textContent = "Share";
          shareBtn.addEventListener("click", () => {
            const email = window.FPEmail.buildProjectEmail({ project: p, director: state.user });
            openEmailPreviewModal(email);
          });
          act.append(openBtn, copyBtn, shareBtn, privBtn, delBtn);
        } else {
          act.append(openBtn, copyBtn, privBtn, delBtn);
        }
      } else {
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "btn btn-primary btn-sm";
        openBtn.disabled = isPrivate;
        openBtn.textContent = isPrivate ? "Access Paused" : "Open Review Grid";
        openBtn.addEventListener("click", () => {
          if (isPrivate) return;
          renderProject(p.id);
        });

        const remBtn = document.createElement("button");
        remBtn.type = "button";
        remBtn.className = "btn btn-secondary btn-sm";
        remBtn.textContent = "Remove";
        remBtn.addEventListener("click", async () => {
          state.user.joinedProjectIds = (state.user.joinedProjectIds || []).filter(
            (id) => id !== p.id
          );
          await window.FPStorage.put("users", state.user);
          toast(`Removed ${p.id} from My Projects`);
          renderDashboard();
        });

        act.append(openBtn, remBtn);
      }

      grid.appendChild(card);
    }
  }

  function openNewProjectModal() {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML = `
      <label class="field">
        <span>Project Name</span>
        <input id="np-name" type="text" required placeholder="Spring Lookbook 2027" />
      </label>
      <label class="field">
        <span>Client Name</span>
        <input id="np-client" type="text" required placeholder="Acme Brands" />
      </label>
      <label class="field">
        <span>Short Description</span>
        <textarea id="np-desc" rows="3" placeholder="Brief summary of the deliverables..."></textarea>
      </label>
      <button class="btn btn-primary btn-block" type="submit">Create Project &amp; Generate ID</button>
    `;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = await window.FPStorage.generateUniqueProjectId();
      const project = {
        id,
        directorId: state.user.id,
        name: form.querySelector("#np-name").value.trim(),
        clientName: form.querySelector("#np-client").value.trim(),
        description: form.querySelector("#np-desc").value.trim(),
        visibility: "shared",
        createdAt: new Date().toISOString(),
        assets: [],
      };
      await window.FPStorage.put("projects", project);
      const email = window.FPEmail.buildProjectEmail({ project, director: state.user });
      closeModal();
      openEmailPreviewModal(email);
      renderDashboard();
    });
    openModal("Create New Project", form);
  }

  function openEmailPreviewModal(email) {
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML = `
      <p class="muted">Edit the message below for Project <code>${escapeHtml(email.projectId)}</code>, then copy it or open it directly in your mail app.</p>
      <label class="field">
        <span>Subject</span>
        <input id="email-subject-input" type="text" />
      </label>
      <label class="field">
        <span>Message</span>
        <textarea id="email-body-input" rows="10"></textarea>
      </label>
      <div class="header-action-group">
        <button id="copy-email-btn" type="button" class="btn btn-primary">Copy Mail Text</button>
        <a id="open-mail-link" href="${email.mailtoHref}" class="btn btn-secondary">Open in Mail App</a>
      </div>
    `;
    const subjInput = wrap.querySelector("#email-subject-input");
    const bodyInput = wrap.querySelector("#email-body-input");
    const mailLink = wrap.querySelector("#open-mail-link");
    subjInput.value = email.subject;
    bodyInput.value = email.body;

    const syncMailto = () => {
      mailLink.href = window.FPEmail.buildMailtoHref(subjInput.value, bodyInput.value);
    };
    subjInput.addEventListener("input", syncMailto);
    bodyInput.addEventListener("input", syncMailto);

    wrap.querySelector("#copy-email-btn").addEventListener("click", () => {
      copyText(`Subject: ${subjInput.value}\n\n${bodyInput.value}`, "Mail text copied");
    });
    openModal("Share Project via Email", wrap);
  }

  async function handleJoinProject(e) {
    e.preventDefault();
    const id = $("join-project-id").value.trim().toUpperCase();
    if (!id) return;
    const project = await window.FPStorage.get("projects", id);
    if (!project) {
      toast(`Project "${id}" not found.`);
      return;
    }
    if (project.visibility === "private") {
      toast(`Project "${id}" is currently Private / Locked.`);
      return;
    }
    const list = state.user.joinedProjectIds || [];
    if (!list.includes(id)) {
      list.unshift(id);
      state.user.joinedProjectIds = list;
      await window.FPStorage.put("users", state.user);
    }
    $("join-project-id").value = "";
    toast(`Added ${id} to My Projects`);
    renderDashboard();
  }

  /* -------------------- Project Detail & Progressive Grid -------------------- */
  function getFilteredAssets(project) {
    const isClient = state.user.role === "client";
    return project.assets.filter((a) => {
      if (isClient && a.status === "draft") return false;
      if (state.categoryFilter !== "all" && a.category !== state.categoryFilter) return false;
      if (state.statusFilter !== "all" && a.status !== state.statusFilter) return false;
      return true;
    });
  }

  function renderFilterPills(project) {
    const catWrap = $("category-filters");
    catWrap.innerHTML = "";
    for (const cat of ["all", ...CATEGORIES]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill ${state.categoryFilter === cat ? "active" : ""}`;
      btn.textContent = cat === "all" ? "All Categories" : cat;
      btn.addEventListener("click", () => {
        state.categoryFilter = cat;
        resetAndRenderGrid(project);
      });
      catWrap.appendChild(btn);
    }

    const stWrap = $("status-filters");
    stWrap.innerHTML = "";
    const statuses =
      state.user.role === "client"
        ? ["all", "in_review", "approved", "changes_requested"]
        : ["all", "draft", "in_review", "approved", "changes_requested"];
    for (const st of statuses) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill ${state.statusFilter === st ? "active" : ""}`;
      btn.textContent = st === "all" ? "All Statuses" : STATUS_META[st].label;
      btn.addEventListener("click", () => {
        state.statusFilter = st;
        resetAndRenderGrid(project);
      });
      stWrap.appendChild(btn);
    }
  }

  function resetAndRenderGrid(project) {
    renderFilterPills(project);
    $("assets-grid").innerHTML = "";
    state.renderedCount = 0;
    appendNextBatch(project);
  }

  async function appendNextBatch(project) {
    const filtered = getFilteredAssets(project);
    const grid = $("assets-grid");
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="empty-state">No assets match the current filters.</div>`;
      return;
    }

    const slice = filtered.slice(state.renderedCount, state.renderedCount + BATCH_SIZE);
    const isDirector = state.user.role === "director";

    for (const asset of slice) {
      const meta = STATUS_META[asset.status] || STATUS_META.draft;
      const thumbSrc = await resolveAssetSrc(asset.thumbBlobKey);
      const commentCount = (asset.comments || []).length;

      const card = document.createElement("article");
      card.className = "card asset-card";
      card.innerHTML = `
        <div class="asset-thumb-wrap" role="button" tabindex="0" aria-label="Open ${escapeHtml(asset.title)}">
          <img src="${thumbSrc}" alt="${escapeHtml(asset.title)}" loading="lazy" decoding="async" />
          <span class="asset-file-badge">${escapeHtml(asset.fileType)}</span>
        </div>
        <div class="asset-card-body">
          <div class="badge-row">
            <span class="pill ${meta.pillClass}">${meta.label}</span>
            <span class="pill pill-slate">${escapeHtml(asset.version)}</span>
          </div>
          <h4 class="asset-card-title">${escapeHtml(asset.title)}</h4>
          <div class="asset-card-meta">
            <span>${escapeHtml(asset.category)}</span>
            <span>${commentCount} note${commentCount === 1 ? "" : "s"}</span>
          </div>
          <div class="asset-card-actions"></div>
        </div>
      `;

      const openFn = () => renderReview(project.id, asset.id);
      card.querySelector(".asset-thumb-wrap").addEventListener("click", openFn);
      card.querySelector(".asset-thumb-wrap").addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openFn();
        }
      });

      const act = card.querySelector(".asset-card-actions");
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-primary btn-sm";
      openBtn.textContent = "Review";
      openBtn.addEventListener("click", openFn);
      act.appendChild(openBtn);

      if (isDirector) {
        if (asset.status === "draft") {
          const subBtn = document.createElement("button");
          subBtn.type = "button";
          subBtn.className = "btn btn-secondary btn-sm";
          subBtn.textContent = "Submit";
          subBtn.addEventListener("click", async () => {
            asset.status = "in_review";
            await window.FPStorage.put("projects", project);
            toast(`"${asset.title}" submitted for review`);
            renderProject(project.id);
          });
          act.appendChild(subBtn);
        } else {
          const draftBtn = document.createElement("button");
          draftBtn.type = "button";
          draftBtn.className = "btn btn-secondary btn-sm";
          draftBtn.textContent = "Move to Draft";
          draftBtn.addEventListener("click", async () => {
            asset.status = "draft";
            await window.FPStorage.put("projects", project);
            toast(`"${asset.title}" moved back to Draft (hidden from Clients)`);
            renderProject(project.id);
          });
          act.appendChild(draftBtn);
        }
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-danger btn-sm";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", async () => {
          if (!confirm(`Delete "${asset.title}"?`)) return;
          if (asset.thumbBlobKey?.startsWith("blob_")) await window.FPStorage.deleteBlob(asset.thumbBlobKey);
          if (asset.fullBlobKey?.startsWith("blob_")) await window.FPStorage.deleteBlob(asset.fullBlobKey);
          project.assets = project.assets.filter((a) => a.id !== asset.id);
          await window.FPStorage.put("projects", project);
          toast(`Deleted "${asset.title}"`);
          renderProject(project.id);
        });
        act.appendChild(delBtn);
      }

      grid.appendChild(card);
    }

    state.renderedCount += slice.length;
  }

  function setupGridObserver(project) {
    if (state.gridObserver) state.gridObserver.disconnect();
    state.gridObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          const filtered = getFilteredAssets(project);
          if (state.renderedCount < filtered.length) {
            appendNextBatch(project);
          }
        }
      },
      { rootMargin: "200px" }
    );
    state.gridObserver.observe($("grid-sentinel"));
  }

  async function renderProject(projectId) {
    revokeTrackedUrls();
    const project = await window.FPStorage.get("projects", projectId);
    if (!project) {
      toast("Project not found.");
      return renderDashboard();
    }
    const isDirector = state.user.role === "director";
    if (!isDirector && project.visibility === "private") {
      toast("This project is currently Private / Access Paused.");
      return renderDashboard();
    }

    state.currentProjectId = projectId;
    state.currentAssetId = null;
    showView("project-view");

    const isPrivate = project.visibility === "private";
    const { approved, total, pct } = projectProgress(project, !isDirector);
    const hero = $("project-header-card");
    hero.innerHTML = `
      <div class="project-hero-top">
        <div>
          <div class="badge-row">
            <span class="project-id-pill">${escapeHtml(project.id)}</span>
            <span class="pill ${isPrivate ? "pill-charcoal" : "pill-emerald"}">
              ${isPrivate ? "Private · Locked" : "Shared"}
            </span>
          </div>
          <h2 style="margin-top:0.4rem">${escapeHtml(project.name)}</h2>
          <p class="muted">${escapeHtml(project.clientName)}${project.description ? " — " + escapeHtml(project.description) : ""}</p>
        </div>
        <div id="hero-actions" class="header-action-group"></div>
      </div>
      <div>
        <div class="asset-card-meta" style="margin-bottom:0.35rem">
          <strong>${approved} of ${total} Approved</strong>
          <span>${pct}% complete</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>
    `;

    const heroActions = hero.querySelector("#hero-actions");
    const copyIdBtn = document.createElement("button");
    copyIdBtn.type = "button";
    copyIdBtn.className = "btn btn-secondary btn-sm";
    copyIdBtn.textContent = "Copy ID";
    copyIdBtn.addEventListener("click", () => copyText(project.id, `Copied ${project.id}`));
    heroActions.appendChild(copyIdBtn);

    if (isDirector) {
      if (!isPrivate) {
        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.className = "btn btn-secondary btn-sm";
        shareBtn.textContent = "Share";
        shareBtn.addEventListener("click", () => {
          const email = window.FPEmail.buildProjectEmail({ project, director: state.user });
          openEmailPreviewModal(email);
        });
        heroActions.appendChild(shareBtn);
      }

      const privBtn = document.createElement("button");
      privBtn.type = "button";
      privBtn.className = "btn btn-secondary btn-sm";
      privBtn.textContent = isPrivate ? "Switch to Shared" : "Switch to Private";
      privBtn.addEventListener("click", async () => {
        project.visibility = isPrivate ? "shared" : "private";
        await window.FPStorage.put("projects", project);
        toast(`Project is now ${project.visibility === "private" ? "Private" : "Shared"}`);
        renderProject(project.id);
      });
      heroActions.appendChild(privBtn);
    }

    $("upload-panel").classList.toggle("hidden", !isDirector);
    if (isDirector) {
      const draftCount = project.assets.filter((a) => a.status === "draft").length;
      const subAllBtn = $("submit-all-drafts-btn");
      subAllBtn.textContent = `Submit All Drafts (${draftCount})`;
      subAllBtn.disabled = draftCount === 0;
    }

    resetAndRenderGrid(project);
    setupGridObserver(project);
  }

  async function handleFilesUpload(fileList) {
    if (!state.currentProjectId || state.user.role !== "director") return;
    const project = await window.FPStorage.get("projects", state.currentProjectId);
    if (!project) return;

    const category = $("upload-category").value;
    const version = $("upload-version").value.trim() || "v1";
    let uploaded = 0;

    for (const file of Array.from(fileList)) {
      const fileType = detectFileType(file);
      if (!fileType) {
        toast(`Skipped unsupported file: ${file.name}`);
        continue;
      }
      const thumbResult = await generateThumbnail(file, fileType);
      const thumbKey =
        typeof thumbResult === "string"
          ? thumbResult
          : await window.FPStorage.saveBlob(window.FPStorage.uid("blob"), thumbResult);
      const fullKey = await window.FPStorage.saveBlob(window.FPStorage.uid("blob"), file);

      project.assets.unshift({
        id: window.FPStorage.uid("ast"),
        title: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
        category,
        fileType,
        version,
        status: "draft",
        thumbBlobKey: thumbKey,
        fullBlobKey: fullKey,
        uploadedAt: new Date().toISOString(),
        comments: [],
      });
      uploaded++;
    }

    if (uploaded > 0) {
      await window.FPStorage.put("projects", project);
      toast(`Uploaded ${uploaded} asset${uploaded === 1 ? "" : "s"} as Draft`);
      renderProject(project.id);
    }
  }

  /* -------------------- Review Workspace -------------------- */
  function nextPinNumber(asset) {
    let max = 0;
    for (const c of asset.comments || []) {
      if (c.pin && c.pin.number > max) max = c.pin.number;
    }
    return max + 1;
  }

  function updatePinIndicator(asset) {
    const ind = $("active-pin-indicator");
    if (!state.pendingPin) {
      ind.classList.add("hidden");
      return;
    }
    ind.classList.remove("hidden");
    $("active-pin-label").textContent = `Pin #${nextPinNumber(asset)} attached (${Math.round(
      state.pendingPin.xPercent
    )}%, ${Math.round(state.pendingPin.yPercent)}%)`;
  }

  async function renderReview(projectId, assetId) {
    revokeTrackedUrls();
    const project = await window.FPStorage.get("projects", projectId);
    if (!project) return renderDashboard();
    if (state.user.role === "client" && project.visibility === "private") {
      toast("Access to this project has been paused by the Director.");
      return renderDashboard();
    }
    const asset = project.assets.find((a) => a.id === assetId);
    if (!asset) return renderProject(projectId);

    state.currentProjectId = projectId;
    state.currentAssetId = assetId;
    state.pendingPin = null;
    state.activeCommentId = null;
    showView("review-view");

    const meta = STATUS_META[asset.status] || STATUS_META.draft;
    $("review-asset-title").textContent = asset.title;
    $("review-asset-sub").textContent = `${asset.category} · ${asset.fileType.toUpperCase()}`;
    $("review-asset-badges").innerHTML = `
      <span class="pill ${meta.pillClass}">${meta.label}</span>
      <span class="pill pill-slate">${escapeHtml(asset.version)}</span>
    `;

    // Topbar actions
    const topAct = $("review-topbar-actions");
    topAct.innerHTML = "";
    if (state.user.role === "client") {
      const appBtn = document.createElement("button");
      appBtn.type = "button";
      appBtn.className = "btn btn-approve btn-sm";
      appBtn.textContent = "Approve";
      appBtn.addEventListener("click", async () => {
        asset.status = "approved";
        await window.FPStorage.put("projects", project);
        toast(`Marked "${asset.title}" as Approved`);
        renderReview(projectId, assetId);
      });
      const chgBtn = document.createElement("button");
      chgBtn.type = "button";
      chgBtn.className = "btn btn-changes btn-sm";
      chgBtn.textContent = "Request Changes";
      chgBtn.addEventListener("click", async () => {
        asset.status = "changes_requested";
        await window.FPStorage.put("projects", project);
        toast(`Requested changes on "${asset.title}"`);
        renderReview(projectId, assetId);
      });
      topAct.append(appBtn, chgBtn);
    } else if (asset.status === "draft") {
      const subBtn = document.createElement("button");
      subBtn.type = "button";
      subBtn.className = "btn btn-primary btn-sm";
      subBtn.textContent = "Submit for Review";
      subBtn.addEventListener("click", async () => {
        asset.status = "in_review";
        await window.FPStorage.put("projects", project);
        toast(`"${asset.title}" is now In Review`);
        renderReview(projectId, assetId);
      });
      topAct.appendChild(subBtn);
    } else {
      const draftBtn = document.createElement("button");
      draftBtn.type = "button";
      draftBtn.className = "btn btn-secondary btn-sm";
      draftBtn.textContent = "Move to Draft";
      draftBtn.addEventListener("click", async () => {
        asset.status = "draft";
        await window.FPStorage.put("projects", project);
        toast(`"${asset.title}" moved back to Draft (hidden from Clients)`);
        renderReview(projectId, assetId);
      });
      topAct.appendChild(draftBtn);
    }

    // Viewer rendering
    const stage = $("viewer-stage");
    stage.innerHTML = "";
    const fullSrc = await resolveAssetSrc(asset.fullBlobKey);
    const isNativeImage = ["jpg", "png", "webp"].includes(asset.fileType);
    $("pin-hint").classList.toggle("hidden", !isNativeImage);

    if (isNativeImage) {
      const canvas = document.createElement("div");
      canvas.className = "pin-canvas";
      const img = document.createElement("img");
      img.src = fullSrc;
      img.alt = asset.title;
      canvas.appendChild(img);

      canvas.addEventListener("click", (e) => {
        if (e.target.classList.contains("pin-marker")) return;
        const rect = img.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const xPercent = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
        const yPercent = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
        state.pendingPin = { xPercent, yPercent };
        updatePinIndicator(asset);
        renderPins(canvas, asset);
        $("comment-input").focus();
      });

      stage.appendChild(canvas);
      renderPins(canvas, asset);
    } else if (asset.fileType === "pdf") {
      const iframe = document.createElement("iframe");
      iframe.className = "pdf-frame";
      iframe.src = fullSrc;
      iframe.title = asset.title;
      stage.appendChild(iframe);
    } else {
      stage.innerHTML = `
        <div class="fallback-preview">
          <span class="pill pill-slate">TIFF File</span>
          <p class="muted">Native browser preview for TIFF is handled by S3-triggered Lambda thumbnails in Phase 3.</p>
          <a href="${fullSrc}" download="${escapeHtml(asset.title)}.tiff" class="btn btn-primary btn-sm">Download Original TIFF</a>
        </div>
      `;
    }

    // Reviewer filter options
    const reviewerSel = $("comment-filter-reviewer");
    const reviewers = new Map();
    for (const c of asset.comments || []) {
      reviewers.set(c.authorId, c.authorName);
    }
    reviewerSel.innerHTML = `<option value="all">All Reviewers</option>`;
    for (const [id, name] of reviewers.entries()) {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = name;
      reviewerSel.appendChild(opt);
    }

    updatePinIndicator(asset);
    renderComments(project, asset);
  }

  function renderPins(canvas, asset) {
    canvas.querySelectorAll(".pin-marker").forEach((el) => el.remove());

    for (const c of asset.comments || []) {
      if (!c.pin) continue;
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `pin-marker ${c.resolved ? "resolved" : ""} ${
        state.activeCommentId === c.id ? "active" : ""
      }`;
      pin.style.left = `${c.pin.xPercent}%`;
      pin.style.top = `${c.pin.yPercent}%`;
      pin.textContent = String(c.pin.number);
      pin.title = `${c.authorName}: ${c.text}`;
      pin.addEventListener("click", (e) => {
        e.stopPropagation();
        state.activeCommentId = c.id;
        renderPins(canvas, asset);
        document.querySelectorAll(".comment-card").forEach((el) => {
          const match = el.dataset.commentId === c.id;
          el.classList.toggle("highlighted", match);
          if (match) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });
      canvas.appendChild(pin);
    }

    if (state.pendingPin) {
      const pending = document.createElement("button");
      pending.type = "button";
      pending.className = "pin-marker pending";
      pending.style.left = `${state.pendingPin.xPercent}%`;
      pending.style.top = `${state.pendingPin.yPercent}%`;
      pending.textContent = String(nextPinNumber(asset));
      canvas.appendChild(pending);
    }
  }

  function renderComments(project, asset) {
    const mode = $("comment-filter-mode").value;
    const reviewer = $("comment-filter-reviewer").value;
    const comments = (asset.comments || []).filter((c) => {
      if (mode === "pinned" && !c.pin) return false;
      if (mode === "open" && c.resolved) return false;
      if (mode === "resolved" && !c.resolved) return false;
      if (reviewer !== "all" && c.authorId !== reviewer) return false;
      return true;
    });

    $("comments-count").textContent = String((asset.comments || []).length);
    const list = $("comments-list");
    list.innerHTML = "";

    if (comments.length === 0) {
      list.innerHTML = `<div class="empty-state" style="padding:1.25rem">No feedback yet. Click the image to drop a pin or post a general note below.</div>`;
      return;
    }

    const isDirector = state.user.role === "director";

    for (const c of comments) {
      const replies = c.replies || [];
      const expanded = state.expandedThreads.has(c.id);
      const card = document.createElement("article");
      card.className = `comment-card ${c.resolved ? "resolved" : ""} ${
        state.activeCommentId === c.id ? "highlighted" : ""
      }`;
      card.dataset.commentId = c.id;

      card.innerHTML = `
        <div class="comment-top">
          <span class="avatar ${c.authorRole === "client" ? "client" : ""}">${escapeHtml(
        initials(c.authorName)
      )}</span>
          <div class="comment-author-meta">
            <span class="comment-author-name">${escapeHtml(c.authorName)}</span>
            <span class="comment-time">${escapeHtml(c.authorOrg || "")} · ${formatTime(c.createdAt)}</span>
          </div>
          ${c.pin ? `<span class="pill pill-amber">Pin #${c.pin.number}</span>` : ""}
          <span class="pill ${c.authorRole === "director" ? "pill-slate" : "pill-emerald"}">${
        c.authorRole === "director" ? "Director" : "Client"
      }</span>
        </div>
        <p class="comment-text">${escapeHtml(c.text)}</p>
        <div class="comment-footer">
          <button type="button" class="thread-toggle">
            ${expanded ? "Hide Thread" : `Open Thread (${replies.length} ${replies.length === 1 ? "reply" : "replies"})`}
          </button>
          ${c.resolved ? `<span class="pill pill-emerald">Resolved</span>` : ""}
        </div>
      `;

      card.addEventListener("click", (e) => {
        if (e.target.closest("button, form, input, textarea")) return;
        state.activeCommentId = c.id;
        document.querySelectorAll(".comment-card").forEach((el) => {
          el.classList.toggle("highlighted", el.dataset.commentId === c.id);
        });
        const canvas = document.querySelector(".pin-canvas");
        if (canvas) renderPins(canvas, asset);
      });

      const footer = card.querySelector(".comment-footer");
      footer.querySelector(".thread-toggle").addEventListener("click", () => {
        if (expanded) state.expandedThreads.delete(c.id);
        else state.expandedThreads.add(c.id);
        renderComments(project, asset);
      });

      if (isDirector) {
        const resBtn = document.createElement("button");
        resBtn.type = "button";
        resBtn.className = "thread-toggle";
        resBtn.textContent = c.resolved ? "Reopen" : "Resolve Thread";
        resBtn.addEventListener("click", async () => {
          c.resolved = !c.resolved;
          await window.FPStorage.put("projects", project);
          const canvas = document.querySelector(".pin-canvas");
          if (canvas) renderPins(canvas, asset);
          renderComments(project, asset);
        });
        footer.appendChild(resBtn);
      }

      if (expanded) {
        const threadBox = document.createElement("div");
        threadBox.className = "thread-box";
        for (const r of replies) {
          const item = document.createElement("div");
          item.className = "reply-item";
          item.innerHTML = `
            <div class="badge-row" style="margin-bottom:0.2rem">
              <strong>${escapeHtml(r.authorName)}</strong>
              <span class="pill ${r.authorRole === "director" ? "pill-slate" : "pill-emerald"}">${
            r.authorRole === "director" ? "Director" : "Client"
          }</span>
              <span class="comment-time">${formatTime(r.createdAt)}</span>
            </div>
            <div>${escapeHtml(r.text)}</div>
          `;
          threadBox.appendChild(item);
        }

        const rForm = document.createElement("form");
        rForm.className = "reply-form";
        rForm.innerHTML = `
          <input type="text" placeholder="Write a reply..." required />
          <button type="submit" class="btn btn-secondary btn-sm" style="align-self:flex-start">Reply</button>
        `;
        rForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          const text = rForm.querySelector("input").value.trim();
          if (!text) return;
          c.replies = c.replies || [];
          c.replies.push({
            id: window.FPStorage.uid("rep"),
            authorId: state.user.id,
            authorRole: state.user.role,
            authorName: state.user.name,
            text,
            createdAt: new Date().toISOString(),
          });
          await window.FPStorage.put("projects", project);
          renderComments(project, asset);
        });
        threadBox.appendChild(rForm);
        card.appendChild(threadBox);
      }

      list.appendChild(card);
    }
  }

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const text = $("comment-input").value.trim();
    if (!text) return;
    const project = await window.FPStorage.get("projects", state.currentProjectId);
    const asset = project?.assets.find((a) => a.id === state.currentAssetId);
    if (!asset) return;

    const pin = state.pendingPin
      ? { ...state.pendingPin, number: nextPinNumber(asset) }
      : null;

    asset.comments = asset.comments || [];
    asset.comments.push({
      id: window.FPStorage.uid("cmt"),
      authorId: state.user.id,
      authorRole: state.user.role,
      authorName: state.user.name,
      authorOrg: state.user.organization,
      text,
      pin,
      resolved: false,
      replies: [],
      createdAt: new Date().toISOString(),
    });
    await window.FPStorage.put("projects", project);
    $("comment-input").value = "";
    state.pendingPin = null;
    updatePinIndicator(asset);

    const canvas = document.querySelector(".pin-canvas");
    if (canvas) renderPins(canvas, asset);
    renderReview(project.id, asset.id);
    toast("Feedback posted");
  }

  /* -------------------- Bootstrap -------------------- */
  function bindEvents() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.authRole = btn.dataset.role;
        syncAuthFormUI();
      });
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.authMode = btn.dataset.mode;
        syncAuthFormUI();
      });
    });

    $("demo-accounts-btn").addEventListener("click", openDemoAccountsModal);

    $("auth-form").addEventListener("submit", handleAuthSubmit);
    $("brand-home-btn").addEventListener("click", renderDashboard);
    $("sign-out-btn").addEventListener("click", async () => {
      await window.FPStorage.signOut();
      state.user = null;
      revokeTrackedUrls();
      showView("auth-view");
      toast("Signed out");
    });

    $("join-project-form").addEventListener("submit", handleJoinProject);
    $("back-to-dashboard-btn").addEventListener("click", renderDashboard);
    $("back-to-project-btn").addEventListener("click", () => renderProject(state.currentProjectId));

    // Upload controls
    const catSel = $("upload-category");
    for (const cat of CATEGORIES) {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      catSel.appendChild(opt);
    }

    const fileInput = $("file-input");
    const dropZone = $("drop-zone");
    $("browse-files-btn").addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files?.length) handleFilesUpload(fileInput.files);
      fileInput.value = "";
    });
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      if (e.dataTransfer?.files?.length) handleFilesUpload(e.dataTransfer.files);
    });

    $("submit-all-drafts-btn").addEventListener("click", async () => {
      const project = await window.FPStorage.get("projects", state.currentProjectId);
      if (!project) return;
      let count = 0;
      for (const a of project.assets) {
        if (a.status === "draft") {
          a.status = "in_review";
          count++;
        }
      }
      if (count > 0) {
        await window.FPStorage.put("projects", project);
        toast(`Submitted ${count} draft${count === 1 ? "" : "s"} for review`);
        renderProject(project.id);
      }
    });

    // Review filters & comments
    $("clear-pin-btn").addEventListener("click", async () => {
      state.pendingPin = null;
      const project = await window.FPStorage.get("projects", state.currentProjectId);
      const asset = project?.assets.find((a) => a.id === state.currentAssetId);
      if (asset) {
        updatePinIndicator(asset);
        const canvas = document.querySelector(".pin-canvas");
        if (canvas) renderPins(canvas, asset);
      }
    });
    $("comment-form").addEventListener("submit", handleCommentSubmit);
    $("comment-filter-mode").addEventListener("change", async () => {
      const project = await window.FPStorage.get("projects", state.currentProjectId);
      const asset = project?.assets.find((a) => a.id === state.currentAssetId);
      if (asset) renderComments(project, asset);
    });
    $("comment-filter-reviewer").addEventListener("change", async () => {
      const project = await window.FPStorage.get("projects", state.currentProjectId);
      const asset = project?.assets.find((a) => a.id === state.currentAssetId);
      if (asset) renderComments(project, asset);
    });

    // Server info icon (visible everywhere)
    $("server-info-btn").addEventListener("click", openServerInfoModal);

    // Modal close
    $("modal-close-btn").addEventListener("click", closeModal);
    $("modal-backdrop").addEventListener("click", (e) => {
      if (e.target === $("modal-backdrop")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  function openDemoAccountsModal() {
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML = `
      <p class="muted">Click any account below to autofill the sign-in form. Password: <code>Demo@1234</code></p>
      <div class="demo-chips">
        <button type="button" class="chip-btn" data-demo-role="director" data-demo-email="director@frameproof.demo">Director: director@frameproof.demo</button>
        <button type="button" class="chip-btn" data-demo-role="client" data-demo-email="maya@acme.demo">Client: maya@acme.demo</button>
        <button type="button" class="chip-btn" data-demo-role="client" data-demo-email="liam@bright.demo">Client: liam@bright.demo</button>
      </div>
    `;
    wrap.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.authRole = btn.dataset.demoRole;
        state.authMode = "login";
        syncAuthFormUI();
        $("auth-email").value = btn.dataset.demoEmail;
        $("auth-password").value = "Demo@1234";
        closeModal();
        toast(`Autofilled ${btn.dataset.demoEmail}`);
      });
    });
    openModal("Demo Accounts", wrap);
  }

  async function openServerInfoModal() {
    let info = null;
    try {
      const res = await fetch(`server-info.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) info = await res.json();
    } catch {
      info = null;
    }

    const fmt = (val, fallback = "Pending (Phase 3)") => {
      if (val && String(val).trim()) {
        return `<span class="srv-val">${escapeHtml(val)}</span>`;
      }
      return `<span class="srv-val pending">${escapeHtml(fallback)}</span>`;
    };

    const groupHtml = (title, rows) => `
      <div class="srv-group">
        <h4 class="srv-group-title">${escapeHtml(title)}</h4>
        <div class="srv-grid">
          ${rows.map(([k, v, fb]) => `<div class="srv-row"><span class="srv-key">${escapeHtml(k)}</span>${fmt(v, fb)}</div>`).join("")}
        </div>
      </div>
    `;

    const env = info?.environment || "Local Dev";
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML = `
      <div class="badge-row" style="justify-content:space-between">
        <span class="pill ${info ? "pill-emerald" : "pill-slate"}">${escapeHtml(env)}</span>
        <button id="srv-refresh-btn" type="button" class="btn btn-secondary btn-sm">Refresh</button>
      </div>
      ${
        info
          ? ""
          : `<p class="muted">No <code>server-info.json</code> found on this origin. On AWS EC2 / Docker, your startup script populates these values automatically.</p>`
      }
      ${groupHtml("Compute & Location", [
        ["Region", info?.region],
        ["Availability Zone", info?.availabilityZone],
        ["EC2 Instance ID", info?.instanceId],
        ["Private IP", info?.privateIp],
      ])}
      ${groupHtml("Networking", [
        ["VPC ID", info?.vpcId],
        ["Security Group(s)", Array.isArray(info?.securityGroups) ? info.securityGroups.join(", ") : info?.securityGroups],
        ["Gateway / TGW / Peering", info?.gateway],
        ["ALB", info?.alb],
      ])}
      ${groupHtml("Storage & App Services", [
        ["S3 Media Bucket", info?.s3MediaBucket],
        ["S3 Ops Reports Bucket", info?.s3ReportsBucket],
        ["Thumbnail Lambda", info?.lambdas?.thumbnail],
      ])}
      ${groupHtml("Container & Build", [
        ["Docker Image", info?.dockerImage, "Not running in container"],
        ["App Version / Commit", info?.appVersion, "v0.1 (local)"],
      ])}
      ${groupHtml("Ops Audit Lambdas", [
        ["EC2 Inventory", info?.audits?.ec2Inventory],
        ["Unattached EBS", info?.audits?.unattachedEbs],
        ["Security Group Audit", info?.audits?.securityGroupAudit],
      ])}
    `;
    wrap.querySelector("#srv-refresh-btn").addEventListener("click", openServerInfoModal);
    openModal("Server & AWS Info", wrap);
  }

  async function init() {
    bindEvents();
    syncAuthFormUI();
    await window.FPDemo.seedIfEmpty();
    state.user = await window.FPStorage.getCurrentUser();
    if (state.user) {
      updateHeader();
      await renderDashboard();
    } else {
      showView("auth-view");
    }
  }

  init();
})();
