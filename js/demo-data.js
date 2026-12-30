/**
 * Pre-seeded demo Director, Clients, and sample projects using real local
 * sample images from assets/samples/.
 */
(function () {
  const FP2026_IMAGES = {
    ast_1: { path: "assets/samples/products-1.jpg", fileType: "jpg" },
    ast_2: { path: "assets/samples/people-1.jpg", fileType: "jpg" },
    ast_3: { path: "assets/samples/spaces-1.webp", fileType: "webp" },
    ast_4: { path: "assets/samples/storytelling-1.jpg", fileType: "jpg" },
    ast_5: { path: "assets/samples/icons-1.png", fileType: "png" },
  };

  function buildLookbookProject(directorId, now) {
    return {
      id: "FP-2040",
      directorId,
      name: "Northlight Studio Lookbook",
      clientName: "Bright Agency",
      description: "Multi-category sample gallery showcasing products, lifestyle, spaces, storytelling, and icons.",
      visibility: "shared",
      createdAt: now,
      assets: [
        {
          id: "lb_1",
          title: "Everyday Carry Pack",
          category: "Products & Services in Action",
          fileType: "webp",
          version: "v1",
          status: "in_review",
          thumbBlobKey: "assets/samples/products-2.webp",
          fullBlobKey: "assets/samples/products-2.webp",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_2",
          title: "Handcrafted Detail Shot",
          category: "Products & Services in Action",
          fileType: "webp",
          version: "v1",
          status: "approved",
          thumbBlobKey: "assets/samples/products-3.webp",
          fullBlobKey: "assets/samples/products-3.webp",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_3",
          title: "Studio Team Moment",
          category: "People & Lifestyle",
          fileType: "jpg",
          version: "v1",
          status: "in_review",
          thumbBlobKey: "assets/samples/people-2.jpg",
          fullBlobKey: "assets/samples/people-2.jpg",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_4",
          title: "Candid Lifestyle Portrait",
          category: "People & Lifestyle",
          fileType: "jpg",
          version: "v1",
          status: "changes_requested",
          thumbBlobKey: "assets/samples/people-3.jpg",
          fullBlobKey: "assets/samples/people-3.jpg",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_5",
          title: "Creative Workspace Corner",
          category: "Spaces & Atmosphere",
          fileType: "jpg",
          version: "v1",
          status: "approved",
          thumbBlobKey: "assets/samples/spaces-2.jpg",
          fullBlobKey: "assets/samples/spaces-2.jpg",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_6",
          title: "Natural Light Office View",
          category: "Spaces & Atmosphere",
          fileType: "jpg",
          version: "v1",
          status: "in_review",
          thumbBlobKey: "assets/samples/spaces-3.jpg",
          fullBlobKey: "assets/samples/spaces-3.jpg",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_7",
          title: "Editorial Feature Frame",
          category: "Social Proof & Storytelling",
          fileType: "webp",
          version: "v1",
          status: "in_review",
          thumbBlobKey: "assets/samples/storytelling-2.webp",
          fullBlobKey: "assets/samples/storytelling-2.webp",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_8",
          title: "Brand Narrative Visual",
          category: "Social Proof & Storytelling",
          fileType: "jpg",
          version: "v1",
          status: "draft",
          thumbBlobKey: "assets/samples/storytelling-3.jpg",
          fullBlobKey: "assets/samples/storytelling-3.jpg",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_9",
          title: "Navigation Icon Pack",
          category: "UI, Graphics & Icons",
          fileType: "png",
          version: "v1",
          status: "approved",
          thumbBlobKey: "assets/samples/icons-2.png",
          fullBlobKey: "assets/samples/icons-2.png",
          uploadedAt: now,
          comments: [],
        },
        {
          id: "lb_10",
          title: "Packaging Label Graphic",
          category: "UI, Graphics & Icons",
          fileType: "jpg",
          version: "v1",
          status: "in_review",
          thumbBlobKey: "assets/samples/icons-3.jpg",
          fullBlobKey: "assets/samples/icons-3.jpg",
          uploadedAt: now,
          comments: [],
        },
      ],
    };
  }

  async function upgradeExistingDemoIfNeeded() {
    const existing = await window.FPStorage.get("projects", "FP-2026");
    if (existing && Array.isArray(existing.assets)) {
      let changed = false;
      for (const asset of existing.assets) {
        const replacement = FP2026_IMAGES[asset.id];
        if (replacement && String(asset.thumbBlobKey || "").startsWith("data:image/svg+xml")) {
          asset.thumbBlobKey = replacement.path;
          asset.fullBlobKey = replacement.path;
          asset.fileType = replacement.fileType;
          changed = true;
        }
      }
      if (changed) await window.FPStorage.put("projects", existing);
    }

    const lookbook = await window.FPStorage.get("projects", "FP-2040");
    if (!lookbook) {
      const director = await window.FPStorage.getUserByEmail("director@frameproof.demo");
      if (director) {
        await window.FPStorage.put("projects", buildLookbookProject(director.id, new Date().toISOString()));
      }
    }
  }

  async function seedIfEmpty() {
    const users = await window.FPStorage.getAll("users");
    if (users.length > 0) {
      await upgradeExistingDemoIfNeeded();
      return;
    }

    const director = await window.FPStorage.createUser({
      role: "director",
      name: "Jordan Patel",
      organization: "Northlight Studio",
      email: "director@frameproof.demo",
      password: "Demo@1234",
    });

    const clientMaya = await window.FPStorage.createUser({
      role: "client",
      name: "Maya Lin",
      organization: "Acme Brands",
      email: "maya@acme.demo",
      password: "Demo@1234",
      joinedProjectIds: ["FP-2026", "FP-2040"],
    });

    const clientLiam = await window.FPStorage.createUser({
      role: "client",
      name: "Liam Brooks",
      organization: "Bright Agency",
      email: "liam@bright.demo",
      password: "Demo@1234",
      joinedProjectIds: ["FP-2026", "FP-2040"],
    });

    const now = new Date().toISOString();
    const project = {
      id: "FP-2026",
      directorId: director.id,
      name: "Acme Brand Refresh",
      clientName: "Acme Brands",
      description: "Q4 visual launch package across all five FrameProof creative categories.",
      visibility: "shared",
      createdAt: now,
      assets: [
        {
          id: "ast_1",
          title: "Signature Bag Product Shot",
          category: "Products & Services in Action",
          fileType: FP2026_IMAGES.ast_1.fileType,
          version: "v2",
          status: "in_review",
          thumbBlobKey: FP2026_IMAGES.ast_1.path,
          fullBlobKey: FP2026_IMAGES.ast_1.path,
          uploadedAt: now,
          comments: [
            {
              id: "cmt_1",
              authorId: clientMaya.id,
              authorRole: "client",
              authorName: clientMaya.name,
              authorOrg: clientMaya.organization,
              text: "Love the composition here. Could we soften the shadow just slightly on the left edge?",
              pin: { xPercent: 34, yPercent: 46, number: 1 },
              resolved: false,
              createdAt: now,
              replies: [
                {
                  id: "rep_1",
                  authorId: director.id,
                  authorRole: "director",
                  authorName: director.name,
                  text: "Good catch — lifting shadows +15 in v3 and re-uploading shortly.",
                  createdAt: now,
                },
              ],
            },
            {
              id: "cmt_2",
              authorId: clientLiam.id,
              authorRole: "client",
              authorName: clientLiam.name,
              authorOrg: clientLiam.organization,
              text: "Agreed, overall framing works great for the landing page banner.",
              pin: null,
              resolved: false,
              createdAt: now,
              replies: [],
            },
          ],
        },
        {
          id: "ast_2",
          title: "Family Lifestyle Portrait",
          category: "People & Lifestyle",
          fileType: FP2026_IMAGES.ast_2.fileType,
          version: "v1",
          status: "approved",
          thumbBlobKey: FP2026_IMAGES.ast_2.path,
          fullBlobKey: FP2026_IMAGES.ast_2.path,
          uploadedAt: now,
          comments: [],
        },
        {
          id: "ast_3",
          title: "Studio Home Office Space",
          category: "Spaces & Atmosphere",
          fileType: FP2026_IMAGES.ast_3.fileType,
          version: "v1",
          status: "changes_requested",
          thumbBlobKey: FP2026_IMAGES.ast_3.path,
          fullBlobKey: FP2026_IMAGES.ast_3.path,
          uploadedAt: now,
          comments: [
            {
              id: "cmt_3",
              authorId: clientMaya.id,
              authorRole: "client",
              authorName: clientMaya.name,
              authorOrg: clientMaya.organization,
              text: "Please crop out the distracting corner detail before final approval.",
              pin: { xPercent: 68, yPercent: 62, number: 1 },
              resolved: false,
              createdAt: now,
              replies: [],
            },
          ],
        },
        {
          id: "ast_4",
          title: "Client Story Visual",
          category: "Social Proof & Storytelling",
          fileType: FP2026_IMAGES.ast_4.fileType,
          version: "v1",
          status: "in_review",
          thumbBlobKey: FP2026_IMAGES.ast_4.path,
          fullBlobKey: FP2026_IMAGES.ast_4.path,
          uploadedAt: now,
          comments: [],
        },
        {
          id: "ast_5",
          title: "Pitch Deck Icon Graphic",
          category: "UI, Graphics & Icons",
          fileType: FP2026_IMAGES.ast_5.fileType,
          version: "v1",
          status: "draft",
          thumbBlobKey: FP2026_IMAGES.ast_5.path,
          fullBlobKey: FP2026_IMAGES.ast_5.path,
          uploadedAt: now,
          comments: [],
        },
      ],
    };

    const lookbook = buildLookbookProject(director.id, now);
    await window.FPStorage.put("projects", project);
    await window.FPStorage.put("projects", lookbook);
  }

  window.FPDemo = { seedIfEmpty };
})();
