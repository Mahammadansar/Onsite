function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("wgz_user") || "null");
  } catch {
    return null;
  }
}

const state = {
  token: localStorage.getItem("wgz_token"),
  user: readStoredUser(),
  page: "dashboard",
  scanner: null,
  scanning: false,
};

const app = document.getElementById("app");
const toastEl = document.getElementById("toast");

function toast(message, type = "ok") {
  toastEl.hidden = false;
  toastEl.className = `toast ${type}`;
  toastEl.textContent = message;
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => {
    toastEl.hidden = true;
  }, 3200);
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3 3 0 0 1 0 5.75"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  pin: '<path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.3.6.9 1 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  logout: '<path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M7 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6L17 13l4 1.5V18a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  badge: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="12" cy="11" r="2.2"/><path d="M8 16c.8-1.4 2.2-2 4-2s3.2.6 4 2"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v6h8"/><path d="M8 20v-6h8v6"/>',
};

function icon(name, size = 18) {
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

async function api(path, options = {}) {
  const { keepSession, ...fetchOptions } = options;
  const headers = { "Content-Type": "application/json", ...(fetchOptions.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(path, { ...fetchOptions, headers, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "/api/auth/login") {
      if (!options.keepSession) logout();
      throw new Error("Session expired. Please sign in again.");
    }
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      const timeout = new Error("The server took too long to respond. Please try again.");
      timeout.offline = true;
      throw timeout;
    }
    if (err.message === "Failed to fetch") {
      const offline = new Error("Cannot reach the server. Check your connection.");
      offline.offline = true;
      throw offline;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function isNetworkError(err) {
  return !!(err && (err.offline || /Cannot reach|took too long|Failed to fetch/i.test(err.message || "")));
}

const OFFLINE_KEY = "onsite_offline_punches";

function readOfflinePunches() {
  try {
    const items = JSON.parse(localStorage.getItem(OFFLINE_KEY) || "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

function writeOfflinePunches(items) {
  localStorage.setItem(OFFLINE_KEY, JSON.stringify(items));
}

function queueOfflinePunch(punch) {
  const items = readOfflinePunches();
  items.push(punch);
  writeOfflinePunches(items);
}

async function syncOfflinePunches() {
  if (!state.token || state.user?.role !== "employee") return { synced: 0, failed: 0 };
  const items = readOfflinePunches().sort((a, b) => String(a.punchedAt).localeCompare(String(b.punchedAt)));
  if (!items.length) return { synced: 0, failed: 0 };
  const remaining = [];
  let synced = 0;
  let failed = 0;
  for (const item of items) {
    try {
      await api(
        "/api/attendance/scan",
        {
          method: "POST",
          keepSession: true,
          body: JSON.stringify({
            qrPayload: item.qrPayload,
            lat: item.lat,
            lng: item.lng,
            accuracy: item.accuracy,
            offline: true,
            punchedAt: item.punchedAt,
          }),
        }
      );
      synced += 1;
    } catch (err) {
      if (isNetworkError(err) || /Session expired/i.test(err.message)) {
        remaining.push(item);
      } else {
        failed += 1;
        toast(`${err.message} Use Regularize if this punch still needs to be recorded.`, "error");
      }
    }
  }
  writeOfflinePunches(remaining);
  if (synced) toast(`${synced} offline punch${synced === 1 ? "" : "es"} synced.`);
  return { synced, failed, remaining: remaining.length };
}

function qs(params) {
  return new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
}

async function downloadFile(path, filename) {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${state.token}` } });
  if (res.status === 401) {
    logout();
    throw new Error("Session expired. Please sign in again.");
  }
  if (!res.ok) throw new Error("Could not export the file.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function askExportFormat(title) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `
      <div class="modal export-modal">
        <h3>${esc(title)}</h3>
        <p class="muted">Choose PDF or Excel for this export.</p>
        <div class="export-choices">
          <button class="btn btn-dark" data-format="pdf" type="button">PDF</button>
          <button class="btn btn-primary" data-format="xlsx" type="button">Excel</button>
        </div>
        <button class="btn btn-line btn-block" data-format="" type="button">Cancel</button>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.onclick = (e) => {
      if (e.target === wrap) {
        wrap.remove();
        resolve(null);
      }
    };
    wrap.querySelectorAll("[data-format]").forEach((btn) => {
      btn.onclick = () => {
        wrap.remove();
        resolve(btn.dataset.format || null);
      };
    });
  });
}

async function exportReport(path, filenameBase, title) {
  const format = await askExportFormat(title);
  if (!format) return;
  const params = path.includes("?") ? `${path}&format=${format}` : `${path}?format=${format}`;
  await downloadFile(params, `${filenameBase}.${format === "xlsx" ? "xlsx" : "pdf"}`);
  toast(`${format === "xlsx" ? "Excel" : "PDF"} downloaded`);
}

function sortHeader(label, key, current, dir) {
  const active = current === key;
  return `<th class="sortable ${active ? "active" : ""}" data-sort="${key}">${label}${
    active ? (dir === "desc" ? " ↓" : " ↑") : ""
  }</th>`;
}

function toggleSort(sortKey, dirKey, column) {
  if (state[sortKey] === column) state[dirKey] = state[dirKey] === "asc" ? "desc" : "asc";
  else {
    state[sortKey] = column;
    state[dirKey] = "asc";
  }
}

function restoreFocus(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.focus();
  if (typeof el.setSelectionRange === "function" && el.value) {
    el.setSelectionRange(el.value.length, el.value.length);
  }
}

function optionList(values, selected, allLabel) {
  return [`<option value="">${allLabel}</option>`]
    .concat(values.map((value) => `<option value="${esc(value)}" ${selected === value ? "selected" : ""}>${esc(value)}</option>`))
    .join("");
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem("wgz_token", token);
  localStorage.setItem("wgz_user", JSON.stringify(user));
}

function logout() {
  stopScanner();
  closeMobileMenu();
  state.token = null;
  state.user = null;
  localStorage.removeItem("wgz_token");
  localStorage.removeItem("wgz_user");
  render();
}

function initials(name = "") {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
}

function avatarTone(name = "") {
  const tones = ["#15803d", "#0f766e", "#1d4ed8", "#b45309", "#7c3aed", "#be123c"];
  const sum = [...String(name)].reduce((total, ch) => total + ch.charCodeAt(0), 0);
  return tones[sum % tones.length];
}

function personAvatar(person, size = "md") {
  const name = person?.name || "Employee";
  if (person?.photo) {
    return `<span class="person-avatar ${size}"><img src="${esc(person.photo)}" alt="${esc(name)}" /></span>`;
  }
  return `<span class="person-avatar ${size}" style="background:${avatarTone(name)}">${esc(initials(name) || "E")}</span>`;
}

function readPhotoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      reject(new Error("Upload a JPG, PNG, or WEBP photo."));
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const size = 240;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const scale = Math.max(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.84));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that photo."));
    };
    image.src = url;
  });
}

function money(value, currency = "AED") {
  return `${currency} ${Number(value || 0).toLocaleString()}`;
}

function timeLabel(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function dateLabel(iso) {
  if (!iso) return "—";
  return new Date(`${iso}T12:00:00`).toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function badge(status) {
  const safe = String(status || "").replace(/[^a-z-]/gi, "");
  return `<span class="badge ${safe}">${esc(status || "—")}</span>`;
}

function isRegularized(record) {
  return !!(record && (record.regularized || record.source === "regularization"));
}

function isOfflinePunch(record) {
  return !!(record && (record.offline || record.source === "offline"));
}

function attendanceBadges(record) {
  return `<span class="status-badges">${badge(record?.status)}${isRegularized(record) ? badge("regularized") : ""}${
    isOfflinePunch(record) ? badge("offline") : ""
  }</span>`;
}

function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location is not supported on this device."));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => reject(new Error("Allow location access to mark attendance.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

function render() {
  if (!state.token || !state.user) return renderLogin();
  if (state.user.role === "admin") return renderAdmin();
  return renderEmployee();
}

function signinQrMarkup() {
  const rows = [
    "1111111010111",
    "1000001010001",
    "1011101010111",
    "1011101001001",
    "1011101011101",
    "1000001000101",
    "1111111010111",
    "0000000000000",
    "1101011101010",
    "0010110010111",
    "1110001111010",
    "0101110100101",
    "1010101110111",
  ];
  return rows
    .map((row, y) =>
      [...row]
        .map((bit, x) => `<i class="${bit === "1" ? "on" : ""}" style="--d:${(x + y) * 45}ms"></i>`)
        .join("")
    )
    .join("");
}

function renderLogin() {
  app.innerHTML = `
    <section class="login-shell">
      <div class="login-brand">
        <div class="login-orbs" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="brand-lockup">
          <img src="/assets/logo.png" alt="WebGraphz logo" />
          <div>
            <strong>OnSite</strong>
            <span>Built by WebGraphz</span>
          </div>
        </div>
        <div>
          <h1>OnSite knows where you are.</h1>
          <p>Scan a location QR, confirm GPS, and mark check-in or check-out. Admins see every employee, every day, and every salary slip in one place.</p>
          <div class="login-points">
            <div><span class="point-icon">${icon("scan")}</span> QR linked to a real office location</div>
            <div><span class="point-icon">${icon("history")}</span> Day, week, and month history</div>
            <div><span class="point-icon">${icon("grid")}</span> Admin dashboard and salary control</div>
          </div>
        </div>
        <div class="built-by">Built by WebGraphz</div>
      </div>
      <div class="login-panel">
        <form class="login-card" id="loginForm">
          <h2>Welcome back</h2>
          <div class="sub">Sign in to continue to OnSite.</div>
          <div class="field">
            <label>Email</label>
            <div class="input-icon">${icon("user", 16)}<input name="email" type="email" required placeholder="admin@webgraphz.com" /></div>
          </div>
          <div class="field">
            <label>Password</label>
            <div class="input-icon">${icon("shield", 16)}<input name="password" type="password" required placeholder="••••••••" /></div>
          </div>
          <button class="btn btn-primary btn-block" id="loginBtn" type="submit">${icon("login")} Sign in</button>
          <div class="demo-box">
            <strong>Demo accounts</strong>
            <div>Use the buttons below to fill a demo login.</div>
            <div class="role-pills">
              <button type="button" data-fill="admin">${icon("shield", 14)} Use admin</button>
              <button type="button" data-fill="employee">${icon("user", 14)} Use employee</button>
            </div>
          </div>
          <div class="signin-scan" id="signinScan" hidden>
            <div class="signin-grid" aria-hidden="true"></div>
            <div class="signin-stage">
              <span class="signin-orbit" aria-hidden="true"></span>
              <span class="signin-orbit inner" aria-hidden="true"></span>
              <div class="signin-reticle">
                <i></i><i></i><i></i><i></i>
                <div class="signin-qr">${signinQrMarkup()}</div>
                <span class="signin-beam"></span>
              </div>
            </div>
            <div class="signin-readout" role="status" aria-live="polite">
              <strong id="signinLabel">Scanning credentials</strong>
              <span id="signinMeta">ONSITE · IDENTITY CHECK</span>
            </div>
          </div>
        </form>
      </div>
    </section>
  `;

  document.querySelectorAll("[data-fill]").forEach((btn) => {
    btn.onclick = () => {
      const form = document.getElementById("loginForm");
      if (btn.dataset.fill === "admin") {
        form.email.value = "admin@webgraphz.com";
        form.password.value = "admin123";
      } else {
        form.email.value = "employee@webgraphz.com";
        form.password.value = "emp123";
      }
    };
  });

  document.getElementById("loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = document.getElementById("loginBtn");
    const scan = document.getElementById("signinScan");
    const label = document.getElementById("signinLabel");
    const meta = document.getElementById("signinMeta");
    if (form.dataset.busy === "1") return;
    form.dataset.busy = "1";
    form.classList.add("is-signing");
    btn.disabled = true;
    scan.hidden = false;
    const phrases = ["Scanning credentials", "Matching identity", "Opening OnSite"];
    let step = 0;
    label.textContent = phrases[0];
    meta.textContent = "ONSITE · IDENTITY CHECK";
    const started = Date.now();
    const ticker = setInterval(() => {
      step = (step + 1) % phrases.length;
      label.textContent = phrases[step];
    }, 700);
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.email.value, password: form.password.value }),
      });
      const remain = Math.max(0, 1400 - (Date.now() - started));
      if (remain) await wait(remain);
      clearInterval(ticker);
      scan.classList.add("is-granted");
      label.textContent = "Access granted";
      meta.textContent = "ONSITE · WELCOME";
      form.classList.add("is-success");
      await wait(620);
      document.querySelector(".login-shell")?.classList.add("is-leaving");
      await wait(280);
      saveSession(data.token, data.user);
      state.page = data.user.role === "admin" ? "dashboard" : "scan";
      render();
    } catch (err) {
      clearInterval(ticker);
      form.dataset.busy = "0";
      form.classList.remove("is-signing", "is-success");
      form.classList.add("is-error");
      scan.classList.remove("is-granted");
      scan.hidden = true;
      btn.disabled = false;
      toast(err.message, "error");
      setTimeout(() => form.classList.remove("is-error"), 450);
    }
  };
}

function adminNav() {
  return [
    ["dashboard", "Dashboard", "grid"],
    ["employees", "Employees", "users"],
    ["attendance", "Attendance", "calendar"],
    ["approvals", "Approvals", "check"],
    ["locations", "Locations & QR", "pin"],
    ["salary", "Salary", "wallet"],
    ["settings", "Settings", "settings"],
  ];
}

function employeeNav() {
  return [
    ["scan", "Scan QR", "scan"],
    ["history", "History", "history"],
    ["regularize", "Regularize", "edit"],
    ["salary", "Salary", "wallet"],
    ["profile", "Profile", "user"],
  ];
}

function clockLabel(value) {
  if (!value) return "—";
  if (/^\d{2}:\d{2}$/.test(value)) return value;
  return timeLabel(value);
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function loadingCard() {
  return `<div class="card skeleton-card"><div class="skeleton lg"></div><div class="skeleton"></div><div class="skeleton"></div></div>`;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : ms));
}

function animateCounts(root = document) {
  root.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (prefersReducedMotion()) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    const duration = 720;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      el.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function setScannerMode(mode) {
  const stage = document.getElementById("scannerStage");
  if (stage) stage.dataset.mode = mode;
  document.querySelectorAll(".scan-step").forEach((step) => {
    const order = ["camera", "gps", "punch"];
    const current = mode === "scanning" ? "camera" : mode === "checking" ? "gps" : mode === "done" ? "punch" : "";
    const index = order.indexOf(step.dataset.step);
    const currentIndex = order.indexOf(current);
    step.classList.toggle("active", step.dataset.step === current);
    step.classList.toggle("done", currentIndex > index);
  });
}

function shell(title, subtitle, nav, content) {
  const items = nav
    .map(
      ([id, label, iconName]) =>
        `<button class="${state.page === id ? "active" : ""}" data-page="${id}">${icon(iconName)}<span>${label}</span></button>`
    )
    .join("");
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="side-brand">
          <img src="/assets/logo.png" alt="WebGraphz logo" />
          <div>
            <strong>OnSite</strong>
            <span>Built by WebGraphz</span>
          </div>
        </div>
        <nav class="nav">${items}</nav>
        <div class="side-user">
          <strong>${esc(state.user.name)}</strong>
          <div><small>${esc(state.user.role)} · ${esc(state.user.employeeId)}</small></div>
          <button class="btn btn-ghost" style="margin-top:12px;width:100%" id="logoutBtn">${icon("logout", 16)} Sign out</button>
        </div>
      </aside>
      <main class="main">
        <header class="mobile-navbar">
          <button class="menu-toggle" id="menuToggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobileDrawer">
            <span></span><span></span><span></span>
          </button>
          <div class="mobile-navbar-brand">
            <img src="/assets/logo.png" alt="WebGraphz" />
            <strong>OnSite</strong>
          </div>
          <button class="btn btn-line mobile-logout" id="mobileLogoutBtn" type="button">${icon("logout", 16)} Sign out</button>
        </header>
        <div class="topbar">
          <div>
            <h1>${esc(title)}</h1>
            <p>${esc(subtitle)}</p>
          </div>
          <div class="top-actions">
            ${
              state.user.role === "admin"
                ? `<div class="global-search">
                    <span class="search-icon">${icon("search", 16)}</span>
                    <input id="globalSearch" type="search" placeholder="Search employees, attendance, salary..." value="${esc(state.globalQ || "")}" autocomplete="off" />
                    <div id="searchResults" class="search-results" hidden></div>
                  </div>`
                : ""
            }
            <div class="top-brand">
              <img src="/assets/logo.png" alt="WebGraphz" />
              <div>
                <strong>Built by WebGraphz</strong>
                <span>${new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</span>
              </div>
            </div>
          </div>
        </div>
        <div id="view">${content}</div>
      </main>
    </div>
    <div class="mobile-drawer" id="mobileDrawer" hidden>
      <button class="mobile-drawer-backdrop" id="menuBackdrop" type="button" aria-label="Close menu"></button>
      <aside class="mobile-drawer-panel" role="dialog" aria-modal="true" aria-label="Modules">
        <div class="side-brand">
          <img src="/assets/logo.png" alt="WebGraphz logo" />
          <div>
            <strong>OnSite</strong>
            <span>Built by WebGraphz</span>
          </div>
        </div>
        <nav class="nav">${items}</nav>
        <div class="side-user">
          <strong>${esc(state.user.name)}</strong>
          <div><small>${esc(state.user.role)} · ${esc(state.user.employeeId)}</small></div>
          <button class="btn btn-ghost" style="margin-top:12px;width:100%" id="drawerLogoutBtn">${icon("logout", 16)} Sign out</button>
        </div>
      </aside>
    </div>
  `;
  document.querySelectorAll("[data-page]").forEach((btn) => {
    btn.onclick = () => {
      stopScanner();
      closeMobileMenu();
      state.page = btn.dataset.page;
      render();
    };
  });
  document.getElementById("logoutBtn").onclick = logout;
  const mobileLogout = document.getElementById("mobileLogoutBtn");
  if (mobileLogout) mobileLogout.onclick = logout;
  const drawerLogout = document.getElementById("drawerLogoutBtn");
  if (drawerLogout) drawerLogout.onclick = logout;
  bindMobileMenu();
  if (state.user.role === "admin") bindGlobalSearch();
}

function closeMobileMenu() {
  const drawer = document.getElementById("mobileDrawer");
  const toggle = document.getElementById("menuToggle");
  document.body.classList.remove("menu-open");
  if (drawer) drawer.hidden = true;
  if (toggle) {
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }
}

function bindMobileMenu() {
  const toggle = document.getElementById("menuToggle");
  const drawer = document.getElementById("mobileDrawer");
  const backdrop = document.getElementById("menuBackdrop");
  if (!toggle || !drawer) return;
  const openMenu = () => {
    drawer.hidden = false;
    document.body.classList.add("menu-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
  };
  toggle.onclick = () => {
    if (drawer.hidden) openMenu();
    else closeMobileMenu();
  };
  if (backdrop) backdrop.onclick = closeMobileMenu;
  document.onkeydown = (e) => {
    if (e.key === "Escape") closeMobileMenu();
  };
}

function bindGlobalSearch() {
  const input = document.getElementById("globalSearch");
  const box = document.getElementById("searchResults");
  if (!input || !box) return;
  let timer = null;
  input.oninput = () => {
    state.globalQ = input.value;
    clearTimeout(timer);
    timer = setTimeout(() => runGlobalSearch(input.value, box), 180);
  };
  input.onfocus = () => {
    if (input.value.trim()) runGlobalSearch(input.value, box);
  };
  if (!state.searchBound) {
    document.addEventListener("click", (e) => {
      const results = document.getElementById("searchResults");
      if (results && !e.target.closest(".global-search")) results.hidden = true;
    });
    state.searchBound = true;
  }
}

async function runGlobalSearch(query, box) {
  const q = String(query || "").trim();
  if (!q) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  try {
    const data = await api(`/api/admin/search?q=${encodeURIComponent(q)}`);
    const empty = !data.employees.length && !data.attendance.length && !data.salaries.length;
    box.hidden = false;
    box.innerHTML = empty
      ? `<div class="search-empty">No matches for “${esc(q)}”.</div>`
      : `
        ${
          data.employees.length
            ? `<div class="search-group"><strong>Employees</strong>${data.employees
                .map(
                  (e) =>
                    `<button data-jump="employees" data-q="${esc(e.name)}">${esc(e.name)}<small>${esc(e.employeeId)} · ${esc(e.department)}</small></button>`
                )
                .join("")}</div>`
            : ""
        }
        ${
          data.attendance.length
            ? `<div class="search-group"><strong>Attendance</strong>${data.attendance
                .map(
                  (r) =>
                    `<button data-jump="attendance" data-q="${esc(r.employee?.name || "")}" data-date="${esc(r.date)}">${
                      esc(r.employee?.name || "Employee")
                    }<small>${esc(r.date)} · ${esc(r.status)}</small></button>`
                )
                .join("")}</div>`
            : ""
        }
        ${
          data.salaries.length
            ? `<div class="search-group"><strong>Salary</strong>${data.salaries
                .map(
                  (s) =>
                    `<button data-jump="salary" data-q="${esc(s.employee?.name || "")}" data-month="${esc(s.month)}">${
                      esc(s.employee?.name || "Employee")
                    }<small>${esc(s.month)} · ${esc(s.status)}</small></button>`
                )
                .join("")}</div>`
            : ""
        }
      `;
    box.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.jump;
        if (target === "employees") {
          state.page = "employees";
          state.empQ = btn.dataset.q;
        }
        if (target === "attendance") {
          state.page = "attendance";
          state.attView = "day";
          state.attDate = btn.dataset.date;
          state.attQ = btn.dataset.q;
        }
        if (target === "salary") {
          state.page = "salary";
          state.salaryMonth = btn.dataset.month;
          state.salQ = btn.dataset.q;
        }
        render();
      };
    });
  } catch (err) {
    box.hidden = false;
    box.innerHTML = `<div class="search-empty">${esc(err.message)}</div>`;
  }
}

async function renderAdmin() {
  const titles = {
    dashboard: ["Dashboard", "Live attendance across the company"],
    employees: ["Employees", "Add, edit, and manage staff records"],
    attendance: ["Attendance", "Review every employee by day, week, or month"],
    approvals: ["Approvals", "Review attendance regularization requests"],
    locations: ["Locations & QR", "Each QR is locked to one GPS location"],
    salary: ["Salary", "Generate and pay monthly salary slips"],
    settings: ["Settings", "Work hours, grace time, and currency"],
  };
  const [title, subtitle] = titles[state.page] || titles.dashboard;
  shell(title, subtitle, adminNav(), loadingCard());
  try {
    if (state.page === "dashboard") await adminDashboard();
    if (state.page === "employees") await adminEmployees();
    if (state.page === "attendance") await adminAttendance();
    if (state.page === "approvals") await adminApprovals();
    if (state.page === "locations") await adminLocations();
    if (state.page === "salary") await adminSalary();
    if (state.page === "settings") await adminSettings();
    enhanceTables();
  } catch (err) {
    document.getElementById("view").innerHTML = `<div class="card">${esc(err.message)}</div>`;
  }
}

function enhanceTables(root = document) {
  root.querySelectorAll("table").forEach((table) => {
    const headers = [...table.querySelectorAll("thead th")];
    if (headers.some((th) => th.classList.contains("sortable"))) table.classList.add("has-sort");
    const labels = headers.map((th) => th.textContent.replace(/[↑↓]/g, "").trim());
    table.querySelectorAll("tbody tr").forEach((tr) => {
      [...tr.children].forEach((cell, index) => {
        cell.setAttribute("data-label", labels[index] || "");
      });
    });
  });
}

async function adminDashboard() {
  const data = await api("/api/admin/dashboard");
  const max = Math.max(1, ...data.weekDays.map((d) => d.present));
  const marked = Math.max(0, data.stats.employees - data.stats.absentToday);
  const rate = data.stats.employees ? Math.round((marked / data.stats.employees) * 100) : 0;
  document.getElementById("view").innerHTML = `
    ${data.locationsReady ? "" : `<div class="notice">Set the office GPS in Locations & QR before employees can mark attendance.</div>`}
    ${
      data.stats.pendingRegularizations
        ? `<div class="notice">${data.stats.pendingRegularizations} attendance regularization request${
            data.stats.pendingRegularizations === 1 ? "" : "s"
          } waiting for approval. Open Approvals to review.</div>`
        : ""
    }
    <section class="dash-hero reveal">
      <div>
        <div class="live-chip"><span class="pulse"></span> Live attendance</div>
        <h2>${greeting()}</h2>
        <p>${esc(state.user.name)} · ${marked} of ${data.stats.employees} employees marked today · ${data.stats.checkedIn} still checked in</p>
      </div>
      <div class="rate-ring" style="--p:${rate}">
        <div>
          <strong data-count="${rate}">${rate}</strong>
          <span>percent in</span>
        </div>
      </div>
    </section>
    <div class="grid stats">
      <div class="card stat reveal" style="--d:0.05s"><div class="stat-top"><div class="label">Employees</div><span class="stat-icon">${icon("users")}</span></div><div class="value" data-count="${data.stats.employees}">${data.stats.employees}</div><div class="hint">Active staff</div></div>
      <div class="card stat reveal" style="--d:0.1s"><div class="stat-top"><div class="label">Present today</div><span class="stat-icon">${icon("check")}</span></div><div class="value" data-count="${data.stats.presentToday}">${data.stats.presentToday}</div><div class="hint">${data.stats.lateToday} late</div></div>
      <div class="card stat reveal" style="--d:0.15s"><div class="stat-top"><div class="label">Absent today</div><span class="stat-icon">${icon("alert")}</span></div><div class="value" data-count="${data.stats.absentToday}">${data.stats.absentToday}</div><div class="hint">${data.stats.checkedIn} still checked in</div></div>
      <div class="card stat reveal" style="--d:0.2s"><div class="stat-top"><div class="label">Locations</div><span class="stat-icon">${icon("pin")}</span></div><div class="value" data-count="${data.stats.locations}">${data.stats.locations}</div><div class="hint">${data.stats.unpaidSalaries} unpaid slips</div></div>
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="card reveal" style="--d:0.18s">
        <div class="section-head"><h3>Today’s attendance</h3></div>
        <div class="table-wrap">${attendanceTable(data.today, true)}</div>
      </div>
      <div class="card reveal" style="--d:0.24s">
        <div class="section-head"><h3>This week</h3></div>
        <div class="bars">
          ${data.weekDays
            .map(
              (d, index) => `<div class="bar"><span style="--h:${Math.max(8, (d.present / max) * 120)}px;animation-delay:${index * 0.06}s"></span><small>${d.label}</small></div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
  animateCounts(document.getElementById("view"));
}

function attendanceTable(records, withEmployee) {
  if (!records.length) return `<div class="empty">No attendance records yet.</div>`;
  return `
    <table>
      <thead>
        <tr>
          ${withEmployee ? "<th>Employee</th>" : ""}
          <th>Date</th><th>In</th><th>Out</th><th>Location</th><th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${records
          .map(
            (r) => `<tr>
              ${withEmployee ? `<td>${esc(r.employee?.name || "—")}</td>` : ""}
              <td>${esc(dateLabel(r.date))}</td>
              <td>${esc(timeLabel(r.checkIn))}</td>
              <td>${esc(timeLabel(r.checkOut))}</td>
              <td>${esc(r.locationName || "Office")}</td>
              <td>${attendanceBadges(r)}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
}

async function adminEmployees() {
  const params = {
    q: state.empQ || "",
    department: state.empDept || "",
    status: state.empStatus || "",
    sort: state.empSort || "name",
    dir: state.empDir || "asc",
  };
  const { employees, departments } = await api(`/api/admin/employees?${qs(params)}`);
  document.getElementById("view").innerHTML = `
    <div class="toolbar">
      <input id="empSearch" type="search" placeholder="Filter employees..." value="${esc(state.empQ || "")}" />
      <select id="empDept">${optionList(departments || [], state.empDept, "All departments")}</select>
      <select id="empStatus">
        <option value="">All statuses</option>
        <option value="active" ${state.empStatus === "active" ? "selected" : ""}>active</option>
        <option value="inactive" ${state.empStatus === "inactive" ? "selected" : ""}>inactive</option>
      </select>
      <button class="btn btn-primary" id="addEmp">Add employee</button>
      <button class="btn btn-dark" id="exportEmp">Export</button>
    </div>
    <div class="result-count">Showing ${employees.length} employee${employees.length === 1 ? "" : "s"}</div>
    <div class="card table-wrap">
      ${
        employees.length
          ? `<table>
        <thead><tr>
          ${sortHeader("Employee", "name", params.sort, params.dir)}
          ${sortHeader("Department", "department", params.sort, params.dir)}
          ${sortHeader("Role", "designation", params.sort, params.dir)}
          ${sortHeader("Salary", "salary", params.sort, params.dir)}
          ${sortHeader("Status", "status", params.sort, params.dir)}
          <th></th>
        </tr></thead>
        <tbody>
          ${employees
            .map(
              (e) => `<tr>
                <td><div class="person-cell">${personAvatar(e)}<div><strong>${esc(e.name)}</strong><div class="muted">${esc(e.email)} · ${esc(e.employeeId)}</div></div></div></td>
                <td>${esc(e.department)}</td>
                <td>${esc(e.designation)}</td>
                <td class="money">${esc(money(e.salary.basic + e.salary.allowances))}</td>
                <td>${badge(e.status)}</td>
                <td><button class="btn btn-line" data-edit="${esc(e.id)}">Edit</button></td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
          : `<div class="empty">No employees match these filters.</div>`
      }
    </div>
  `;
  document.getElementById("addEmp").onclick = () => employeeModal();
  document.getElementById("exportEmp").onclick = async () => {
    try {
      await exportReport(`/api/admin/export/employees?${qs(params)}`, "onsite-employees", "Export employees");
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.getElementById("empSearch").oninput = (e) => {
    state.empQ = e.target.value;
    state.focusField = "empSearch";
    adminEmployees();
  };
  document.getElementById("empDept").onchange = (e) => {
    state.empDept = e.target.value;
    adminEmployees();
  };
  document.getElementById("empStatus").onchange = (e) => {
    state.empStatus = e.target.value;
    adminEmployees();
  };
  document.querySelectorAll("[data-sort]").forEach((th) => {
    th.onclick = () => {
      toggleSort("empSort", "empDir", th.dataset.sort);
      adminEmployees();
    };
  });
  document.querySelectorAll("[data-edit]").forEach((btn) => {
    btn.onclick = () => employeeModal(employees.find((e) => e.id === btn.dataset.edit));
  });
  if (state.focusField === "empSearch") restoreFocus("empSearch");
}

function employeeModal(employee) {
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `
    <form class="modal" id="empForm">
      <h3>${employee ? "Edit employee" : "Add employee"}</h3>
      <div class="photo-picker">
        <div id="photoPreview">${personAvatar(employee || { name: "New Employee" }, "lg")}</div>
        <div>
          <label class="btn btn-line" for="empPhoto">${icon("camera", 16)} Upload DP</label>
          <input id="empPhoto" type="file" accept="image/jpeg,image/png,image/webp" hidden />
          <button class="btn btn-line" type="button" id="clearPhoto">Remove</button>
          <div class="muted">JPG, PNG, or WEBP. A square photo works best.</div>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Name</label><input name="name" required value="${esc(employee?.name || "")}" /></div>
        <div class="field"><label>Email</label><input name="email" type="email" required value="${esc(employee?.email || "")}" /></div>
        <div class="field"><label>Password ${employee ? "(optional)" : ""}</label><input name="password" type="password" minlength="8" ${employee ? "" : "required"} /></div>
        <div class="field"><label>Employee ID</label><input name="employeeId" value="${esc(employee?.employeeId || "")}" /></div>
        <div class="field"><label>Department</label><input name="department" value="${esc(employee?.department || "")}" /></div>
        <div class="field"><label>Designation</label><input name="designation" value="${esc(employee?.designation || "")}" /></div>
        <div class="field"><label>Phone</label><input name="phone" value="${esc(employee?.phone || "")}" /></div>
        <div class="field"><label>Join date</label><input name="joinDate" type="date" value="${esc(employee?.joinDate || "")}" /></div>
        <div class="field"><label>Basic salary</label><input name="basic" type="number" min="0" value="${esc(employee?.salary?.basic || 0)}" /></div>
        <div class="field"><label>Allowances</label><input name="allowances" type="number" min="0" value="${esc(employee?.salary?.allowances || 0)}" /></div>
        ${
          employee
            ? `<div class="field"><label>Status</label><select name="status"><option ${employee.status === "active" ? "selected" : ""}>active</option><option ${employee.status === "inactive" ? "selected" : ""}>inactive</option></select></div>`
            : ""
        }
      </div>
      <div class="toolbar">
        <button class="btn btn-primary" type="submit">Save</button>
        <button class="btn btn-line" type="button" id="closeModal">Cancel</button>
      </div>
    </form>
  `;
  document.body.appendChild(wrap);
  wrap.querySelector("#closeModal").onclick = () => wrap.remove();
  let photo = employee?.photo || "";
  const preview = wrap.querySelector("#photoPreview");
  const photoInput = wrap.querySelector("#empPhoto");
  photoInput.onchange = async () => {
    try {
      photo = await readPhotoFile(photoInput.files[0]);
      preview.innerHTML = personAvatar({ name: wrap.querySelector("[name=name]").value || employee?.name || "Employee", photo }, "lg");
    } catch (err) {
      toast(err.message, "error");
    }
  };
  wrap.querySelector("#clearPhoto").onclick = () => {
    photo = "";
    photoInput.value = "";
    preview.innerHTML = personAvatar({ name: wrap.querySelector("[name=name]").value || employee?.name || "Employee" }, "lg");
  };
  wrap.querySelector("#empForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    fd.photo = photo;
    try {
      if (employee) {
        await api(`/api/admin/employees/${employee.id}`, { method: "PUT", body: JSON.stringify(fd) });
      } else {
        await api("/api/admin/employees", { method: "POST", body: JSON.stringify(fd) });
      }
      wrap.remove();
      toast("Employee saved");
      adminEmployees();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

async function adminAttendance() {
  const view = state.attView || "day";
  const date = state.attDate || new Date().toISOString().slice(0, 10);
  const params = {
    view,
    date,
    q: state.attQ || "",
    status: state.attStatus || "",
    department: state.attDept || "",
    userId: state.attUser || "",
    sort: state.attSort || "date",
    dir: state.attDir || "desc",
  };
  const data = await api(`/api/admin/attendance?${qs(params)}`);
  document.getElementById("view").innerHTML = `
    <div class="toolbar">
      <div class="history-tabs">
        ${["day", "week", "month"]
          .map((v) => `<button class="btn ${view === v ? "btn-dark" : "btn-line"}" data-view="${v}">${v}</button>`)
          .join("")}
      </div>
      <input type="date" id="attDate" value="${date}" />
      <input id="attSearch" type="search" placeholder="Filter attendance..." value="${esc(state.attQ || "")}" />
      <select id="attStatus">
        <option value="">All statuses</option>
        ${["present", "late", "half-day"]
          .map((s) => `<option value="${s}" ${state.attStatus === s ? "selected" : ""}>${s}</option>`)
          .join("")}
      </select>
      <select id="attDept">${optionList(data.departments || [], state.attDept, "All departments")}</select>
      <select id="attUser">
        <option value="">All employees</option>
        ${(data.employees || [])
          .map((e) => `<option value="${esc(e.id)}" ${state.attUser === e.id ? "selected" : ""}>${esc(e.name)}</option>`)
          .join("")}
      </select>
      <button class="btn btn-dark" id="exportAtt">Export</button>
    </div>
    <div class="grid stats" style="margin-bottom:16px">
      <div class="card stat"><div class="label">Present</div><div class="value">${data.summary.present}</div></div>
      <div class="card stat"><div class="label">Late</div><div class="value">${data.summary.late}</div></div>
      <div class="card stat"><div class="label">Half day</div><div class="value">${data.summary.halfDay}</div></div>
      <div class="card stat"><div class="label">Records</div><div class="value">${data.summary.total}</div></div>
    </div>
    <div class="result-count">Showing ${data.records.length} attendance record${data.records.length === 1 ? "" : "s"}</div>
    <div class="card table-wrap">
      ${
        data.records.length
          ? `<table>
              <thead>
                <tr>
                  ${sortHeader("Employee", "name", params.sort, params.dir)}
                  ${sortHeader("Date", "date", params.sort, params.dir)}
                  ${sortHeader("In", "checkIn", params.sort, params.dir)}
                  ${sortHeader("Out", "checkOut", params.sort, params.dir)}
                  ${sortHeader("Location", "location", params.sort, params.dir)}
                  ${sortHeader("Status", "status", params.sort, params.dir)}
                </tr>
              </thead>
              <tbody>
                ${data.records
                  .map(
                    (r) => `<tr>
                      <td>${esc(r.employee?.name || "—")}<div class="muted">${esc(r.employee?.department || "")}</div></td>
                      <td>${esc(dateLabel(r.date))}</td>
                      <td>${esc(timeLabel(r.checkIn))}</td>
                      <td>${esc(timeLabel(r.checkOut))}</td>
                      <td>${esc(r.locationName || "Office")}</td>
                      <td>${attendanceBadges(r)}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div class="empty">No attendance records match these filters.</div>`
      }
    </div>
  `;
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.onclick = () => {
      state.attView = btn.dataset.view;
      adminAttendance();
    };
  });
  document.getElementById("attDate").onchange = (e) => {
    state.attDate = e.target.value;
    adminAttendance();
  };
  document.getElementById("attSearch").oninput = (e) => {
    state.attQ = e.target.value;
    state.focusField = "attSearch";
    adminAttendance();
  };
  document.getElementById("attStatus").onchange = (e) => {
    state.attStatus = e.target.value;
    adminAttendance();
  };
  document.getElementById("attDept").onchange = (e) => {
    state.attDept = e.target.value;
    adminAttendance();
  };
  document.getElementById("attUser").onchange = (e) => {
    state.attUser = e.target.value;
    adminAttendance();
  };
  document.querySelectorAll("[data-sort]").forEach((th) => {
    th.onclick = () => {
      toggleSort("attSort", "attDir", th.dataset.sort);
      adminAttendance();
    };
  });
  document.getElementById("exportAtt").onclick = async () => {
    try {
      await exportReport(`/api/admin/export/attendance?${qs(params)}`, "onsite-attendance", "Export attendance");
    } catch (err) {
      toast(err.message, "error");
    }
  };
  if (state.focusField === "attSearch") restoreFocus("attSearch");
}

async function adminLocations() {
  const { locations } = await api("/api/admin/locations");
  const selected = locations.find((l) => l.id === state.locationId) || locations[0];
  state.locationId = selected?.id;
  let qr = null;
  if (selected) qr = await api(`/api/admin/locations/${selected.id}/qr`);
  document.getElementById("view").innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-head">
          <h3>Office locations</h3>
          <button class="btn btn-primary" id="addLoc">Add location</button>
        </div>
        ${locations
          .map(
            (l) => `<div class="card loc-card${l.id === selected?.id ? " selected" : ""}" style="box-shadow:none;margin-bottom:10px" data-loc="${esc(l.id)}">
              <strong>${esc(l.name)}</strong>
              <div class="muted">${esc(l.address || "No address")} · radius ${esc(l.radiusMeters)}m</div>
              <div style="margin-top:8px">${l.configured ? badge("active") : badge("pending")} ${l.configured ? "GPS ready" : "GPS not set"}</div>
            </div>`
          )
          .join("")}
      </div>
      <div class="card">
        ${
          selected
            ? `<div class="section-head"><h3>${esc(selected.name)}</h3></div>
               <div class="qr-box">${qr ? `<div class="qr-frame"><img src="${esc(qr.image)}" alt="Attendance QR" /></div>` : ""}</div>
               <p class="muted">Employees must scan this QR while inside ${esc(selected.radiusMeters)} meters of the saved GPS point.</p>
               <div class="toolbar">
                 <button class="btn btn-primary" id="useGps">Use my current location</button>
                 <button class="btn btn-line" id="rotateQr">Rotate QR</button>
                 <a class="btn btn-dark" download="${esc(selected.name)}-qr.png" href="${esc(qr.image)}">Download QR</a>
               </div>
               <form id="locForm">
                 <div class="field"><label>Name</label><input name="name" value="${esc(selected.name)}" /></div>
                 <div class="field"><label>Address</label><input name="address" value="${esc(selected.address || "")}" /></div>
                 <div class="form-grid">
                   <div class="field"><label>Latitude</label><input name="lat" value="${esc(selected.lat ?? "")}" /></div>
                   <div class="field"><label>Longitude</label><input name="lng" value="${esc(selected.lng ?? "")}" /></div>
                 </div>
                 <div class="field"><label>Radius (meters)</label><input name="radiusMeters" type="number" value="${esc(selected.radiusMeters)}" /></div>
                 <button class="btn btn-primary" type="submit">Save location</button>
               </form>`
            : `<div class="empty">Add a location to generate a QR code.</div>`
        }
      </div>
    </div>
  `;
  document.getElementById("addLoc").onclick = async () => {
    const name = prompt("Location name");
    if (!name) return;
    const created = await api("/api/admin/locations", { method: "POST", body: JSON.stringify({ name }) });
    state.locationId = created.location.id;
    adminLocations();
  };
  document.querySelectorAll("[data-loc]").forEach((el) => {
    el.onclick = () => {
      state.locationId = el.dataset.loc;
      adminLocations();
    };
  });
  if (!selected) return;
  document.getElementById("useGps").onclick = async () => {
    try {
      const pos = await getLocation();
      await api(`/api/admin/locations/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ lat: pos.lat, lng: pos.lng, address: selected.address || "Current office GPS" }),
      });
      toast("Office GPS saved. This QR now only works at this location.");
      adminLocations();
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.getElementById("rotateQr").onclick = async () => {
    await api(`/api/admin/locations/${selected.id}`, { method: "PUT", body: JSON.stringify({ rotateQr: true }) });
    toast("QR code rotated");
    adminLocations();
  };
  document.getElementById("locForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    await api(`/api/admin/locations/${selected.id}`, { method: "PUT", body: JSON.stringify(fd) });
    toast("Location updated");
    adminLocations();
  };
}

async function adminSalary() {
  const month = state.salaryMonth || new Date().toISOString().slice(0, 7);
  const params = {
    month,
    q: state.salQ || "",
    status: state.salStatus || "",
    department: state.salDept || "",
    sort: state.salSort || "name",
    dir: state.salDir || "asc",
  };
  const data = await api(`/api/admin/salaries?${qs(params)}`);
  document.getElementById("view").innerHTML = `
    <div class="toolbar">
      <input type="month" id="salaryMonth" value="${month}" />
      <input id="salSearch" type="search" placeholder="Filter salary..." value="${esc(state.salQ || "")}" />
      <select id="salStatus">
        <option value="">All statuses</option>
        <option value="pending" ${state.salStatus === "pending" ? "selected" : ""}>pending</option>
        <option value="paid" ${state.salStatus === "paid" ? "selected" : ""}>paid</option>
      </select>
      <select id="salDept">${optionList(data.departments || [], state.salDept, "All departments")}</select>
      <button class="btn btn-primary" id="genSalary">Generate salary</button>
      <button class="btn btn-dark" id="exportSal">Export</button>
    </div>
    <div class="result-count">Showing ${data.slips.length} salary slip${data.slips.length === 1 ? "" : "s"}</div>
    <div class="card table-wrap">
      ${
        data.slips.length
          ? `<table>
              <thead><tr>
                ${sortHeader("Employee", "name", params.sort, params.dir)}
                ${sortHeader("Present", "present", params.sort, params.dir)}
                ${sortHeader("Absent", "absent", params.sort, params.dir)}
                ${sortHeader("Net pay", "netPay", params.sort, params.dir)}
                ${sortHeader("Status", "status", params.sort, params.dir)}
                <th></th>
              </tr></thead>
              <tbody>
                ${data.slips
                  .map(
                    (s) => `<tr>
                      <td>${esc(s.employee?.name || "—")}<div class="muted">${esc(s.employee?.department || "")}</div></td>
                      <td>${esc(s.presentDays)} + ${esc(s.halfDays)} half</td>
                      <td>${esc(s.absentDays)}</td>
                      <td class="money">${esc(money(s.netPay, data.currency))}</td>
                      <td>${badge(s.status)}</td>
                      <td>${s.status === "paid" ? "Paid" : `<button class="btn btn-ghost" data-pay="${esc(s.id)}">Mark paid</button>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div class="empty">No salary slips match these filters. Generate them from attendance if needed.</div>`
      }
    </div>
  `;
  document.getElementById("salaryMonth").onchange = (e) => {
    state.salaryMonth = e.target.value;
    adminSalary();
  };
  document.getElementById("salSearch").oninput = (e) => {
    state.salQ = e.target.value;
    state.focusField = "salSearch";
    adminSalary();
  };
  document.getElementById("salStatus").onchange = (e) => {
    state.salStatus = e.target.value;
    adminSalary();
  };
  document.getElementById("salDept").onchange = (e) => {
    state.salDept = e.target.value;
    adminSalary();
  };
  document.querySelectorAll("[data-sort]").forEach((th) => {
    th.onclick = () => {
      toggleSort("salSort", "salDir", th.dataset.sort);
      adminSalary();
    };
  });
  document.getElementById("genSalary").onclick = async () => {
    await api("/api/admin/salaries/generate", { method: "POST", body: JSON.stringify({ month }) });
    toast("Salary generated from attendance");
    adminSalary();
  };
  document.getElementById("exportSal").onclick = async () => {
    try {
      await exportReport(`/api/admin/export/salary?${qs(params)}`, `onsite-salary-${month}`, "Export salary");
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.querySelectorAll("[data-pay]").forEach((btn) => {
    btn.onclick = async () => {
      await api(`/api/admin/salaries/${btn.dataset.pay}/pay`, { method: "PUT" });
      toast("Marked as paid");
      adminSalary();
    };
  });
  if (state.focusField === "salSearch") restoreFocus("salSearch");
}

async function adminApprovals() {
  const params = {
    q: state.regQ || "",
    status: state.regStatus || "pending",
  };
  const data = await api(`/api/admin/regularizations?${qs(params)}`);
  document.getElementById("view").innerHTML = `
    <div class="toolbar">
      <input id="regSearch" type="search" placeholder="Filter requests..." value="${esc(state.regQ || "")}" />
      <select id="regStatus">
        <option value="">All statuses</option>
        ${["pending", "approved", "rejected"]
          .map((s) => `<option value="${s}" ${params.status === s ? "selected" : ""}>${s}</option>`)
          .join("")}
      </select>
    </div>
    <div class="grid stats" style="margin-bottom:16px">
      <div class="card stat"><div class="label">Pending</div><div class="value">${data.pending}</div><div class="hint">Waiting for review</div></div>
      <div class="card stat"><div class="label">Showing</div><div class="value">${data.requests.length}</div><div class="hint">Matching requests</div></div>
    </div>
    <div class="card table-wrap">
      ${
        data.requests.length
          ? `<table>
              <thead><tr><th>Employee</th><th>Date</th><th>Requested</th><th>Current</th><th>Reason</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${data.requests
                  .map(
                    (r) => `<tr>
                      <td>${esc(r.employee?.name || "—")}<div class="muted">${esc(r.employee?.department || "")}</div></td>
                      <td>${esc(dateLabel(r.date))}</td>
                      <td>${esc(clockLabel(r.requestedCheckIn))} – ${esc(clockLabel(r.requestedCheckOut))}</td>
                      <td>${
                        r.current
                          ? `${esc(timeLabel(r.current.checkIn))} – ${esc(timeLabel(r.current.checkOut))}<div class="muted">${esc(r.current.status)}</div>`
                          : "No record"
                      }</td>
                      <td>${esc(r.reason)}${r.adminNote ? `<div class="muted">Note: ${esc(r.adminNote)}</div>` : ""}</td>
                      <td>${badge(r.status)}</td>
                      <td>${
                        r.status === "pending"
                          ? `<div class="row-actions">
                              <button class="btn btn-primary" data-approve="${esc(r.id)}">Approve</button>
                              <button class="btn btn-danger" data-reject="${esc(r.id)}">Reject</button>
                            </div>`
                          : ""
                      }</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div class="empty">No regularization requests match these filters.</div>`
      }
    </div>
  `;
  document.getElementById("regSearch").oninput = (e) => {
    state.regQ = e.target.value;
    state.focusField = "regSearch";
    adminApprovals();
  };
  document.getElementById("regStatus").onchange = (e) => {
    state.regStatus = e.target.value;
    adminApprovals();
  };
  document.querySelectorAll("[data-approve]").forEach((btn) => {
    btn.onclick = () => reviewRegularization(btn.dataset.approve, "approve");
  });
  document.querySelectorAll("[data-reject]").forEach((btn) => {
    btn.onclick = () => reviewRegularization(btn.dataset.reject, "reject");
  });
  if (state.focusField === "regSearch") restoreFocus("regSearch");
}

function reviewRegularization(id, action) {
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `
    <form class="modal" id="reviewForm">
      <h3>${action === "approve" ? "Approve regularization" : "Reject regularization"}</h3>
      <p class="muted">${
        action === "approve"
          ? "Approving will update the employee attendance for this date."
          : "The attendance record will stay unchanged."
      }</p>
      <div class="field">
        <label>Admin note ${action === "reject" ? "" : "(optional)"}</label>
        <input name="adminNote" maxlength="240" placeholder="${action === "reject" ? "Reason for rejection" : "Optional note"}" />
      </div>
      <div class="toolbar">
        <button class="btn ${action === "approve" ? "btn-primary" : "btn-danger"}" type="submit">${
          action === "approve" ? "Approve" : "Reject"
        }</button>
        <button class="btn btn-line" type="button" id="closeReview">Cancel</button>
      </div>
    </form>
  `;
  document.body.appendChild(wrap);
  wrap.querySelector("#closeReview").onclick = () => wrap.remove();
  wrap.querySelector("#reviewForm").onsubmit = async (e) => {
    e.preventDefault();
    const adminNote = new FormData(e.target).get("adminNote");
    try {
      const result = await api(`/api/admin/regularizations/${id}`, {
        method: "PUT",
        body: JSON.stringify({ action, adminNote }),
      });
      wrap.remove();
      toast(result.message);
      adminApprovals();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

async function adminSettings() {
  const { settings } = await api("/api/admin/settings");
  document.getElementById("view").innerHTML = `
    <form class="card" id="settingsForm" style="max-width:560px">
      <div class="field"><label>Company name</label><input name="companyName" value="${esc(settings.companyName)}" /></div>
      <div class="form-grid">
        <div class="field"><label>Work start</label><input name="workStart" type="time" value="${esc(settings.workStart)}" /></div>
        <div class="field"><label>Work end</label><input name="workEnd" type="time" value="${esc(settings.workEnd)}" /></div>
        <div class="field"><label>Late grace (minutes)</label><input name="lateGraceMinutes" type="number" value="${esc(settings.lateGraceMinutes)}" /></div>
        <div class="field"><label>Half day after (hours)</label><input name="halfDayHours" type="number" value="${esc(settings.halfDayHours)}" /></div>
      </div>
      <div class="field"><label>Currency</label><input name="currency" value="${esc(settings.currency)}" /></div>
      <button class="btn btn-primary" type="submit">Save settings</button>
    </form>
  `;
  document.getElementById("settingsForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(fd) });
    toast("Settings saved");
  };
}

async function renderEmployee() {
  const titles = {
    scan: ["Scan QR", "Mark attendance only at the QR location"],
    history: ["Attendance history", "Review your day, week, and month"],
    regularize: ["Regularize", "Request a missed or incorrect attendance punch"],
    salary: ["Salary", "Your pay structure and monthly slips"],
    profile: ["Profile", "Your details and account security"],
  };
  const [title, subtitle] = titles[state.page] || titles.scan;
  shell(title, subtitle, employeeNav(), loadingCard());
  try {
    if (state.page === "scan") await employeeScan();
    if (state.page === "history") await employeeHistory();
    if (state.page === "regularize") await employeeRegularize();
    if (state.page === "salary") await employeeSalary();
    if (state.page === "profile") await employeeProfile();
    enhanceTables();
  } catch (err) {
    document.getElementById("view").innerHTML = `<div class="card">${esc(err.message)}</div>`;
  }
}

async function employeeScan() {
  await syncOfflinePunches();
  let record = null;
  let offlineMode = false;
  try {
    const data = await api("/api/attendance/today");
    record = data.record;
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    offlineMode = true;
  }
  const pending = readOfflinePunches();
  document.getElementById("view").innerHTML = `
    <div class="grid scan-layout">
      <div class="card reveal">
        <div class="section-head">
          <h3 class="title-with-icon">${icon("scan")} QR scanner</h3>
          <span class="soft-chip">${icon("pin", 14)} GPS locked</span>
        </div>
        ${
          offlineMode || pending.length
            ? `<div class="notice">${
                pending.length
                  ? `${pending.length} offline punch${pending.length === 1 ? "" : "es"} waiting to sync.`
                  : "You are offline. Punches will be saved on this phone and synced when the network returns."
              }</div>`
            : ""
        }
        <div class="scanner-stage" id="scannerStage" data-mode="idle">
          <div id="reader"></div>
          <div class="scanner-idle">
            <div class="scan-reticle"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div>
            <p class="scanner-caption">${icon("scan", 16)} Align the office QR in the frame</p>
          </div>
          <div class="scanner-overlay">
            <div class="scan-reticle"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div>
            <p class="scanner-caption scanning-caption">${icon("camera", 16)} Scanning for the office QR</p>
          </div>
        </div>
        <div class="toolbar scan-actions">
          <button class="btn btn-primary" id="startScan">${icon("camera")} Start camera</button>
          <button class="btn btn-line" id="stopScan">${icon("stop")} Stop</button>
          ${pending.length ? `<button class="btn btn-line" id="syncPunches" type="button">${icon("sync")} Sync now</button>` : ""}
        </div>
      </div>
      <div class="card scan-status reveal" style="--d:0.08s">
        <div class="scan-status-head"><span class="pulse"></span><strong>Location locked attendance</strong></div>
        <p class="scan-hint">${icon("pin", 15)} Scan the office QR while you are inside this location.</p>
        <div class="scan-steps">
          <div class="scan-step" data-step="camera"><b>${icon("camera", 14)}</b><span>Camera ready</span></div>
          <div class="scan-step" data-step="gps"><b>${icon("pin", 14)}</b><span>Confirm GPS</span></div>
          <div class="scan-step" data-step="punch"><b>${icon("check", 14)}</b><span>Mark attendance</span></div>
        </div>
        <div class="today-panel">
          <div class="today-panel-head">
            <div class="muted">Today</div>
            <h3>${record ? attendanceBadges(record) : pending.length ? "Saved offline" : "Not marked"}</h3>
          </div>
          <div class="today-times">
            <div><span>${icon("clock", 14)} Check-in</span><strong>${esc(timeLabel(record?.checkIn || pending[0]?.punchedAt))}</strong></div>
            <div><span>${icon("clock", 14)} Check-out</span><strong>${esc(timeLabel(record?.checkOut || pending[1]?.punchedAt))}</strong></div>
          </div>
        </div>
        <div id="scanResult" class="scan-result">${icon("scan", 15)} Waiting for a scan.</div>
      </div>
    </div>
  `;
  document.getElementById("startScan").onclick = startScanner;
  document.getElementById("stopScan").onclick = stopScanner;
  const syncBtn = document.getElementById("syncPunches");
  if (syncBtn) {
    syncBtn.onclick = async () => {
      await syncOfflinePunches();
      employeeScan();
    };
  }
}

async function startScanner() {
  if (state.scanning) return;
  if (!window.Html5Qrcode) return toast("QR scanner failed to load.", "error");
  try {
    await getLocation();
  } catch (err) {
    return toast(err.message, "error");
  }
  state.scanner = new Html5Qrcode("reader");
  state.scanning = true;
  setScannerMode("scanning");
  try {
    await state.scanner.start(
      { facingMode: "environment" },
      { fps: 8, qrbox: { width: 220, height: 220 } },
      onScanSuccess,
      () => {}
    );
  } catch (err) {
    state.scanning = false;
    setScannerMode("idle");
    toast("Camera permission is required to scan the QR.", "error");
  }
}

async function onScanSuccess(decoded) {
  if (!state.scanning) return;
  stopScanner();
  setScannerMode("checking");
  const result = document.getElementById("scanResult");
  if (result) result.innerHTML = `${icon("pin", 15)} QR detected. Checking your location...`;
  try {
    const pos = await getLocation();
    const punchedAt = new Date().toISOString();
    try {
      const data = await api("/api/attendance/scan", {
        method: "POST",
        body: JSON.stringify({ qrPayload: decoded, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy }),
      });
      toast(data.message);
      if (result) result.innerHTML = `${icon("check", 15)} ${esc(data.message)} ${esc(data.location.name)} · ${esc(data.distance)}m from pin.`;
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      queueOfflinePunch({
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        qrPayload: decoded,
        lat: pos.lat,
        lng: pos.lng,
        accuracy: pos.accuracy,
        punchedAt,
      });
      toast("Network issue. Punch saved offline and will sync automatically.");
      if (result) result.innerHTML = `${icon("sync", 15)} Punch saved offline. It will sync when the network returns.`;
    }
    setScannerMode("done");
    employeeScan();
  } catch (err) {
    toast(err.message, "error");
    if (result) result.innerHTML = `${icon("alert", 15)} ${esc(err.message)}`;
    setScannerMode("idle");
  }
}

function stopScanner() {
  if (state.scanner && state.scanning) {
    state.scanner.stop().catch(() => {});
  }
  state.scanning = false;
  const stage = document.getElementById("scannerStage");
  if (stage && stage.dataset.mode === "scanning") setScannerMode("idle");
}

async function employeeHistory() {
  const view = state.histView || "month";
  const date = state.histDate || new Date().toISOString().slice(0, 10);
  const data = await api(`/api/attendance/history?view=${view}&date=${date}`);
  document.getElementById("view").innerHTML = `
    <div class="toolbar">
      <div class="history-tabs">
        ${["day", "week", "month"]
          .map((v) => `<button class="btn ${view === v ? "btn-dark" : "btn-line"}" data-hview="${v}">${v}</button>`)
          .join("")}
      </div>
      <input type="date" id="histDate" value="${date}" />
    </div>
    <div class="grid stats" style="margin-bottom:16px">
      <div class="card stat"><div class="label">Present</div><div class="value">${data.summary.present}</div></div>
      <div class="card stat"><div class="label">Late</div><div class="value">${data.summary.late}</div></div>
      <div class="card stat"><div class="label">Half day</div><div class="value">${data.summary.halfDay}</div></div>
      <div class="card stat"><div class="label">Hours</div><div class="value">${Math.round(data.summary.workMinutes / 60)}</div></div>
    </div>
    <div class="toolbar">
      <button class="btn btn-primary" id="goRegularize" type="button">Request regularization</button>
    </div>
    <div class="card table-wrap">${attendanceTable(data.records, false)}</div>
  `;
  document.querySelectorAll("[data-hview]").forEach((btn) => {
    btn.onclick = () => {
      state.histView = btn.dataset.hview;
      employeeHistory();
    };
  });
  document.getElementById("histDate").onchange = (e) => {
    state.histDate = e.target.value;
    employeeHistory();
  };
  document.getElementById("goRegularize").onclick = () => {
    state.page = "regularize";
    render();
  };
}

async function employeeRegularize() {
  const { requests } = await api("/api/attendance/regularizations");
  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  document.getElementById("view").innerHTML = `
    <form class="card" id="regForm">
      <div class="section-head"><h3>New request</h3></div>
      <p class="muted">Use this if you missed a QR scan, checked in late by mistake, or need a punch corrected. Admin approval is required.</p>
      <div class="form-grid">
        <div class="field"><label>Date</label><input name="date" type="date" required max="${todayISO}" value="${esc(state.regDate || todayISO)}" /></div>
        <div class="field"><label>Check-in</label><input name="checkIn" type="time" required value="${esc(state.regIn || "09:00")}" /></div>
        <div class="field"><label>Check-out</label><input name="checkOut" type="time" value="${esc(state.regOut || "18:00")}" /></div>
        <div class="field"><label>Reason</label><input name="reason" required minlength="8" maxlength="240" placeholder="Forgot to scan, phone GPS failed..." /></div>
      </div>
      <button class="btn btn-primary" type="submit">Send for approval</button>
    </form>
    <div class="card table-wrap" style="margin-top:16px">
      <div class="section-head"><h3>My requests</h3></div>
      ${
        requests.length
          ? `<table>
              <thead><tr><th>Date</th><th>In</th><th>Out</th><th>Reason</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${requests
                  .map(
                    (r) => `<tr>
                      <td>${esc(dateLabel(r.date))}</td>
                      <td>${esc(clockLabel(r.requestedCheckIn))}</td>
                      <td>${esc(clockLabel(r.requestedCheckOut))}</td>
                      <td>${esc(r.reason)}${r.adminNote ? `<div class="muted">Admin: ${esc(r.adminNote)}</div>` : ""}</td>
                      <td>${badge(r.status)}</td>
                      <td>${r.status === "pending" ? `<button class="btn btn-line" data-cancel="${esc(r.id)}">Cancel</button>` : ""}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div class="empty">No regularization requests yet.</div>`
      }
    </div>
  `;
  document.getElementById("regForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    try {
      const result = await api("/api/attendance/regularizations", { method: "POST", body: JSON.stringify(fd) });
      toast(result.message);
      employeeRegularize();
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.querySelectorAll("[data-cancel]").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api(`/api/attendance/regularizations/${btn.dataset.cancel}`, { method: "DELETE" });
        toast("Request cancelled");
        employeeRegularize();
      } catch (err) {
        toast(err.message, "error");
      }
    };
  });
}

async function employeeSalary() {
  const data = await api("/api/salary/me");
  document.getElementById("view").innerHTML = `
    <div class="grid stats" style="margin-bottom:16px">
      <div class="card stat"><div class="label">Basic</div><div class="value" style="font-size:24px">${money(data.salary.basic, data.currency)}</div></div>
      <div class="card stat"><div class="label">Allowances</div><div class="value" style="font-size:24px">${money(data.salary.allowances, data.currency)}</div></div>
      <div class="card stat"><div class="label">Deductions</div><div class="value" style="font-size:24px">${money(data.salary.deductions, data.currency)}</div></div>
      <div class="card stat"><div class="label">Gross</div><div class="value" style="font-size:24px">${money(data.salary.basic + data.salary.allowances, data.currency)}</div></div>
    </div>
    <div class="card table-wrap">
      ${
        data.slips.length
          ? `<table>
              <thead><tr><th>Month</th><th>Present</th><th>Absent</th><th>Net pay</th><th>Status</th></tr></thead>
              <tbody>
                ${data.slips
                  .map(
                    (s) => `<tr>
                      <td>${esc(s.month)}</td>
                      <td>${esc(s.presentDays)}</td>
                      <td>${esc(s.absentDays)}</td>
                      <td class="money">${esc(money(s.netPay, data.currency))}</td>
                      <td>${badge(s.status)}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div class="empty">No salary slips yet. Admin will generate them from attendance.</div>`
      }
    </div>
  `;
}

async function employeeProfile() {
  const user = state.user;
  document.getElementById("view").innerHTML = `
    <div class="grid two profile-layout">
      <div class="card reveal">
        <div class="profile-hero">
          ${personAvatar(user, "lg")}
          <div>
            <h3>${esc(user.name)}</h3>
            <div class="muted">${esc(user.designation)} · ${esc(user.department)}</div>
          </div>
          <span class="soft-chip">${icon("user", 14)} ${esc(user.role)}</span>
        </div>
        <div class="profile-meta">
          <div>${icon("badge", 16)}<span>Employee ID</span><strong>${esc(user.employeeId)}</strong></div>
          <div>${icon("mail", 16)}<span>Email</span><strong>${esc(user.email)}</strong></div>
          <div>${icon("calendar", 16)}<span>Joined</span><strong>${esc(user.joinDate)}</strong></div>
        </div>
        <form id="profileForm">
          <div class="field">
            <label>Name</label>
            <div class="input-icon">${icon("user", 16)}<input name="name" value="${esc(user.name)}" /></div>
          </div>
          <div class="field">
            <label>Phone</label>
            <div class="input-icon">${icon("phone", 16)}<input name="phone" value="${esc(user.phone || "")}" /></div>
          </div>
          <button class="btn btn-primary" type="submit">${icon("save", 16)} Save profile</button>
        </form>
      </div>
      <form class="card reveal" id="passForm" style="--d:0.08s">
        <div class="section-head">
          <h3 class="title-with-icon">${icon("shield")} Change password</h3>
        </div>
        <div class="field">
          <label>Current password</label>
          <div class="input-icon">${icon("shield", 16)}<input name="currentPassword" type="password" required /></div>
        </div>
        <div class="field">
          <label>New password</label>
          <div class="input-icon">${icon("shield", 16)}<input name="newPassword" type="password" minlength="8" required /></div>
        </div>
        <p class="scan-hint">${icon("alert", 15)} Use at least 8 characters with a letter and a number.</p>
        <button class="btn btn-dark" type="submit">${icon("check", 16)} Update password</button>
      </form>
    </div>
  `;
  document.getElementById("profileForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const data = await api("/api/auth/profile", { method: "PUT", body: JSON.stringify(fd) });
    saveSession(state.token, data.user);
    toast("Profile updated");
    render();
  };
  document.getElementById("passForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    try {
      await api("/api/auth/password", { method: "PUT", body: JSON.stringify(fd) });
      toast("Password updated");
      e.target.reset();
    } catch (err) {
      toast(err.message, "error");
    }
  };
}

async function boot() {
  if (state.token) {
    try {
      const data = await api("/api/auth/me");
      saveSession(state.token, data.user);
      state.page = data.user.role === "admin" ? "dashboard" : "scan";
    } catch (err) {
      if (!(isNetworkError(err) && state.user)) {
        logout();
        return;
      }
      state.page = state.user.role === "admin" ? "dashboard" : "scan";
    }
  }
  render();
  if (state.user?.role === "employee") syncOfflinePunches();
}

window.addEventListener("online", async () => {
  if (state.user?.role !== "employee") return;
  const result = await syncOfflinePunches();
  if (result.synced && state.page === "scan") employeeScan();
});

boot();
