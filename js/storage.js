/**
 * FrameProof Storage & Auth Layer (Phase 1 — IndexedDB)
 * Isolated behind an async API so Phase 3 can swap cleanly to DynamoDB + S3.
 */
(function () {
  const DB_NAME = "frameproof_db_v1";
  const DB_VERSION = 2;
  const SESSION_KEY = "frameproof_session_id";
  const SESSION_SLIDING_MS = 1000 * 60 * 60 * 24; // 24h sliding renewal
  const SESSION_MAX_MS = 1000 * 60 * 60 * 24 * 7; // 7d absolute max

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("users")) {
          const users = db.createObjectStore("users", { keyPath: "id" });
          users.createIndex("email", "email", { unique: true });
        }
        if (!db.objectStoreNames.contains("sessions")) {
          db.createObjectStore("sessions", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("projects")) {
          db.createObjectStore("projects", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("blobs")) {
          db.createObjectStore("blobs", { keyPath: "key" });
        }
        if (db.objectStoreNames.contains("outbox")) {
          db.deleteObjectStore("outbox");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function txPromise(storeName, mode, fn) {
    return openDB().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          let result;
          try {
            result = fn(store);
          } catch (err) {
            reject(err);
            return;
          }
          if (result && typeof result.onsuccess === "object") {
            result.onsuccess = () => resolve(result.result);
            result.onerror = () => reject(result.error);
          } else {
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error);
          }
        })
    );
  }

  function uid(prefix) {
    const arr = new Uint8Array(6);
    crypto.getRandomValues(arr);
    const hex = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${prefix}_${Date.now()}_${hex}`;
  }

  function randomSalt() {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Pure-JS SHA-256 fallback for non-secure HTTP LAN origins (e.g. phone testing on 192.168.x.x)
  // where browsers disable crypto.subtle. Native crypto.subtle is always preferred.
  function sha256Fallback(bytes) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const l = bytes.length;
    const bitLen = l * 8;
    const paddedLen = Math.ceil((l + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const w = new Uint32Array(64);
    const rrot = (x, n) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < paddedLen; i += 64) {
      for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false);
      for (let j = 16; j < 64; j++) {
        const s0 = rrot(w[j - 15], 7) ^ rrot(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        const s1 = rrot(w[j - 2], 17) ^ rrot(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let j = 0; j < 64; j++) {
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((n) => n.toString(16).padStart(8, "0"))
      .join("");
  }

  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    let hex;
    if (globalThis.crypto && globalThis.crypto.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", data);
      hex = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0")
      ).join("");
    } else {
      hex = sha256Fallback(data);
    }
    return `${salt}$${hex}`;
  }

  async function verifyPassword(password, storedHash) {
    const [salt] = (storedHash || "").split("$");
    if (!salt) return false;
    const computed = await hashPassword(password, salt);
    return computed === storedHash;
  }

  function getActiveSessionId() {
    return localStorage.getItem(SESSION_KEY);
  }

  function setActiveSessionId(id) {
    if (id) localStorage.setItem(SESSION_KEY, id);
    else localStorage.removeItem(SESSION_KEY);
  }

  const FPStorage = {
    uid,
    hashPassword,

    async getAll(storeName) {
      return txPromise(storeName, "readonly", (s) => s.getAll());
    },

    async get(storeName, key) {
      return txPromise(storeName, "readonly", (s) => s.get(key));
    },

    async put(storeName, value) {
      return txPromise(storeName, "readwrite", (s) => s.put(value));
    },

    async del(storeName, key) {
      return txPromise(storeName, "readwrite", (s) => s.delete(key));
    },

    async getUserByEmail(email) {
      const normalized = email.trim().toLowerCase();
      return openDB().then(
        (db) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction("users", "readonly");
            const idx = tx.objectStore("users").index("email");
            const req = idx.get(normalized);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
          })
      );
    },

    async createUser({ role, name, organization, email, password, joinedProjectIds = [] }) {
      const normalized = email.trim().toLowerCase();
      const existing = await this.getUserByEmail(normalized);
      if (existing) {
        throw new Error("An account with this email already exists.");
      }
      const user = {
        id: uid("usr"),
        role,
        name: name.trim(),
        organization: organization.trim(),
        email: normalized,
        passwordHash: await hashPassword(password, randomSalt()),
        joinedProjectIds,
        createdAt: new Date().toISOString(),
      };
      await this.put("users", user);
      return user;
    },

    async createSession(userId) {
      // Regenerate session ID on login; revoke any previous local session
      const oldId = getActiveSessionId();
      if (oldId) await this.del("sessions", oldId);

      const now = Date.now();
      const session = {
        id: uid("ses"),
        userId,
        createdAt: now,
        expiresAt: Math.min(now + SESSION_SLIDING_MS, now + SESSION_MAX_MS),
        maxExpiresAt: now + SESSION_MAX_MS,
      };
      await this.put("sessions", session);
      setActiveSessionId(session.id);
      return session;
    },

    async getCurrentUser() {
      const sessionId = getActiveSessionId();
      if (!sessionId) return null;
      const session = await this.get("sessions", sessionId);
      const now = Date.now();
      if (!session || now > session.expiresAt || now > session.maxExpiresAt) {
        if (session) await this.del("sessions", sessionId);
        setActiveSessionId(null);
        return null;
      }
      // Sliding renewal capped by absolute max lifetime
      session.expiresAt = Math.min(now + SESSION_SLIDING_MS, session.maxExpiresAt);
      await this.put("sessions", session);
      const user = await this.get("users", session.userId);
      if (!user) {
        await this.del("sessions", sessionId);
        setActiveSessionId(null);
        return null;
      }
      return user;
    },

    async signIn(role, email, password) {
      const user = await this.getUserByEmail(email);
      if (!user) throw new Error("No account found with that email.");
      if (user.role !== role) {
        throw new Error(`This email is registered as a ${user.role}. Switch tabs to sign in.`);
      }
      const ok = await verifyPassword(password, user.passwordHash);
      if (!ok) throw new Error("Incorrect password.");
      await this.createSession(user.id);
      return user;
    },

    async signOut() {
      const sessionId = getActiveSessionId();
      if (sessionId) await this.del("sessions", sessionId);
      setActiveSessionId(null);
    },

    async saveBlob(key, blob) {
      await this.put("blobs", { key, blob });
      return key;
    },

    async getBlob(key) {
      const record = await this.get("blobs", key);
      return record ? record.blob : null;
    },

    async deleteBlob(key) {
      if (key) await this.del("blobs", key);
    },

    async generateUniqueProjectId() {
      // Unambiguous 32-char alphabet (no 0/O/1/I). 256 % 32 === 0 so no modulo bias.
      // 8 chars => 32^8 (~1.1 trillion) possible IDs.
      const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
      const randomToken = () => {
        const bytes = new Uint8Array(8);
        crypto.getRandomValues(bytes);
        const chars = Array.from(bytes, (b) => alphabet[b & 31]).join("");
        return `FP-${chars.slice(0, 4)}-${chars.slice(4)}`;
      };
      for (let i = 0; i < 20; i++) {
        const id = randomToken();
        const existing = await this.get("projects", id);
        if (!existing) return id;
      }
      return `${randomToken()}-${Date.now().toString(36).slice(-2).toUpperCase()}`;
    },

    async deleteProject(projectId) {
      const project = await this.get("projects", projectId);
      if (project && Array.isArray(project.assets)) {
        for (const asset of project.assets) {
          if (asset.thumbBlobKey && asset.thumbBlobKey.startsWith("blob_")) {
            await this.deleteBlob(asset.thumbBlobKey);
          }
          if (asset.fullBlobKey && asset.fullBlobKey.startsWith("blob_")) {
            await this.deleteBlob(asset.fullBlobKey);
          }
        }
      }
      await this.del("projects", projectId);
    },
  };

  window.FPStorage = FPStorage;
})();
