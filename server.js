const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");
const { v4: uuid } = require("uuid");
const db = require("./db");
const { sendPdf } = require("./pdf");
const { sendExcel } = require("./excel");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_PATH = path.join(__dirname, "data", "secret.txt");
const DUMMY_HASH = bcrypt.hashSync("onsite-dummy-password", 10);
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;

function getSecret() {
  const dir = path.join(__dirname, "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(SECRET_PATH)) {
    fs.writeFileSync(SECRET_PATH, uuid() + uuid());
  }
  return fs.readFileSync(SECRET_PATH, "utf8").trim();
}

const JWT_SECRET = process.env.JWT_SECRET || getSecret();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://unpkg.com"],
        styleSrc: ["'self'", "https://fonts.googleapis.com", "'unsafe-inline'"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        mediaSrc: ["'self'", "blob:"],
        workerSrc: ["'self'", "blob:"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || false,
    credentials: false,
  })
);
app.use(express.json({ limit: "350kb" }));
app.use(express.static(path.join(__dirname, "public"), { maxAge: 0, etag: true, index: false }));

function clientIp(req) {
  return req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
}

function loginKey(req, email) {
  return `${clientIp(req)}:${String(email || "").toLowerCase()}`;
}

function tooManyLogins(req, email) {
  const key = loginKey(req, email);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.start > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { start: now, count: 0 });
    return false;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS;
}

function recordLoginFailure(req, email) {
  const key = loginKey(req, email);
  const now = Date.now();
  const entry = loginAttempts.get(key) || { start: now, count: 0 };
  if (now - entry.start > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { start: now, count: 1 });
    return;
  }
  entry.count += 1;
  loginAttempts.set(key, entry);
}

function clearLoginFailures(req, email) {
  loginAttempts.delete(loginKey(req, email));
}

function cleanText(value, max = 120) {
  return String(value || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

function isStrongPassword(value) {
  const password = String(value || "");
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

function validCoord(lat, lng) {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function cleanPhoto(value) {
  if (value == null || value === "") return "";
  const photo = String(value);
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(photo)) {
    const err = new Error("Upload a JPG, PNG, or WEBP photo.");
    err.status = 400;
    throw err;
  }
  if (photo.length > 220000) {
    const err = new Error("Photo is too large. Use a smaller image.");
    err.status = 400;
    throw err;
  }
  return photo;
}

function sign(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: "12h",
    issuer: "onsite",
    audience: "onsite-app",
  });
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Please sign in to continue." });
  try {
    req.auth = jwt.verify(token, JWT_SECRET, { issuer: "onsite", audience: "onsite-app" });
    const data = db.read();
    req.user = data.users.find((u) => u.id === req.auth.id && u.status === "active");
    if (!req.user) return res.status(401).json({ error: "Account is inactive or missing." });
    if (req.user.role !== req.auth.role) return res.status(401).json({ error: "Session is no longer valid." });
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please sign in again." });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin access required." });
  next();
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function localISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseTimeOnDate(dateStr, hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(`${dateStr}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d;
}

function minutesBetween(a, b) {
  return Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000));
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function workingDaysInMonth(year, month, weekendDays, untilDate) {
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const date = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (untilDate && date > untilDate) continue;
    const wd = new Date(year, month - 1, d).getDay();
    if (!weekendDays.includes(wd)) count++;
  }
  return count;
}

function rangeFor(view, anchor) {
  const date = anchor ? new Date(`${anchor}T12:00:00`) : new Date();
  const iso = (d) => localISO(d);
  if (view === "day") {
    const day = iso(date);
    return { from: day, to: day };
  }
  if (view === "week") {
    const day = date.getDay();
    const start = new Date(date);
    start.setDate(date.getDate() - day);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { from: iso(start), to: iso(end) };
  }
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { from: iso(start), to: iso(end) };
}

function isISODate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function isHHMM(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function daysAgoISO(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return localISO(d);
}

function decorateRegularization(data, item) {
  const employee = data.users.find((u) => u.id === item.userId);
  const record = data.attendance.find((a) => a.userId === item.userId && a.date === item.date) || null;
  return {
    ...item,
    employee: publicUser(employee),
    current: record
      ? { checkIn: record.checkIn, checkOut: record.checkOut, status: record.status }
      : null,
  };
}

function applyRegularization(data, item) {
  const settings = data.settings;
  const checkIn = parseTimeOnDate(item.date, item.requestedCheckIn);
  const checkOut = item.requestedCheckOut ? parseTimeOnDate(item.date, item.requestedCheckOut) : null;
  const start = parseTimeOnDate(item.date, settings.workStart);
  const grace = new Date(start.getTime() + settings.lateGraceMinutes * 60000);
  const lateMinutes = checkIn > grace ? minutesBetween(start, checkIn) : 0;
  let status = lateMinutes > 0 ? "late" : "present";
  let workMinutes = 0;
  if (checkOut) {
    workMinutes = minutesBetween(checkIn, checkOut);
    if (workMinutes < settings.halfDayHours * 60) status = "half-day";
  }
  let record = data.attendance.find((a) => a.userId === item.userId && a.date === item.date);
  if (!record) {
    record = {
      id: uuid(),
      userId: item.userId,
      locationId: data.locations.find((l) => l.active)?.id || null,
      date: item.date,
      checkInLat: null,
      checkInLng: null,
      checkOutLat: null,
      checkOutLng: null,
    };
    data.attendance.push(record);
  }
  record.checkIn = checkIn.toISOString();
  record.checkOut = checkOut ? checkOut.toISOString() : null;
  record.status = status;
  record.lateMinutes = lateMinutes;
  record.workMinutes = workMinutes;
  record.source = "regularization";
  record.regularized = true;
  record.regularizationId = item.id;
  return record;
}

function refreshPendingSalary(data, userId, month) {
  const slip = data.salaries.find((s) => s.userId === userId && s.month === month);
  if (!slip || slip.status === "paid") return slip || null;
  const user = data.users.find((u) => u.id === userId);
  if (!user) return slip;
  const [year, mon] = month.split("-").map(Number);
  const weekendDays = data.settings.weekendDays || [0, 6];
  const currentMonth = todayISO().slice(0, 7);
  const workDays = workingDaysInMonth(year, mon, weekendDays, month === currentMonth ? todayISO() : null);
  const records = data.attendance.filter((a) => a.userId === userId && a.date.startsWith(month));
  const presentDays = records.filter((r) => r.status === "present" || r.status === "late").length;
  const halfDays = records.filter((r) => r.status === "half-day").length;
  const lateDays = records.filter((r) => r.status === "late").length;
  const credited = presentDays + halfDays * 0.5;
  const absentDays = Math.max(0, workDays - credited);
  const basic = Number(user.salary.basic) || 0;
  const allowances = Number(user.salary.allowances) || 0;
  const fixedDeductions = Number(user.salary.deductions) || 0;
  const perDay = workDays ? basic / workDays : 0;
  const attendanceDeduction = Math.round(absentDays * perDay);
  Object.assign(slip, {
    basic,
    allowances,
    deductions: fixedDeductions,
    attendanceDeduction,
    workDays,
    presentDays,
    halfDays,
    lateDays,
    absentDays,
    netPay: Math.max(0, Math.round(basic + allowances - fixedDeductions - attendanceDeduction)),
    generatedAt: new Date().toISOString(),
  });
  return slip;
}

function attendanceSummary(records) {
  return {
    present: records.filter((r) => r.status === "present").length,
    late: records.filter((r) => r.status === "late").length,
    halfDay: records.filter((r) => r.status === "half-day").length,
    absent: records.filter((r) => r.status === "absent").length,
    total: records.length,
    workMinutes: records.reduce((sum, r) => sum + (r.workMinutes || 0), 0),
  };
}

function textMatch(value, q) {
  return String(value || "")
    .toLowerCase()
    .includes(q);
}

function compareValues(a, b, dir) {
  const left = a == null ? "" : a;
  const right = b == null ? "" : b;
  let result = 0;
  if (typeof left === "number" && typeof right === "number") result = left - right;
  else result = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
  return dir === "desc" ? -result : result;
}

function sortList(list, sort, dir, getters) {
  const getter = getters[sort] || getters[Object.keys(getters)[0]];
  return [...list].sort((a, b) => compareValues(getter(a), getter(b), dir === "desc" ? "desc" : "asc"));
}

function employeeHaystack(user) {
  return [user.name, user.email, user.employeeId, user.department, user.designation, user.phone, user.status]
    .join(" ")
    .toLowerCase();
}

function filterEmployees(users, query) {
  const q = String(query.q || "").trim().toLowerCase();
  let list = users.filter((u) => u.role === "employee");
  if (q) list = list.filter((u) => employeeHaystack(u).includes(q));
  if (query.department) list = list.filter((u) => u.department === query.department);
  if (query.status) list = list.filter((u) => u.status === query.status);
  return sortList(list, query.sort || "name", query.dir || "asc", {
    name: (u) => u.name,
    department: (u) => u.department,
    designation: (u) => u.designation,
    salary: (u) => (u.salary?.basic || 0) + (u.salary?.allowances || 0),
    status: (u) => u.status,
    joinDate: (u) => u.joinDate,
    employeeId: (u) => u.employeeId,
  });
}

function decorateAttendance(data, records) {
  return records.map((r) => ({
    ...r,
    employee: publicUser(data.users.find((u) => u.id === r.userId)),
    locationName: data.locations.find((l) => l.id === r.locationId)?.name || "Office",
  }));
}

function filterAttendance(records, query) {
  const q = String(query.q || "").trim().toLowerCase();
  let list = records;
  if (q) {
    list = list.filter((r) =>
      [r.employee?.name, r.employee?.email, r.employee?.employeeId, r.employee?.department, r.locationName, r.status, r.date, r.regularized || r.source === "regularization" ? "regularized" : ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  if (query.userId) list = list.filter((r) => r.userId === query.userId);
  if (query.status) list = list.filter((r) => r.status === query.status);
  if (query.department) list = list.filter((r) => r.employee?.department === query.department);
  return sortList(list, query.sort || "date", query.dir || "desc", {
    date: (r) => r.date,
    name: (r) => r.employee?.name || "",
    checkIn: (r) => r.checkIn || "",
    checkOut: (r) => r.checkOut || "",
    location: (r) => r.locationName || "",
    status: (r) => r.status || "",
    department: (r) => r.employee?.department || "",
  });
}

function filterSalaries(slips, query) {
  const q = String(query.q || "").trim().toLowerCase();
  let list = slips;
  if (q) {
    list = list.filter((s) =>
      [s.employee?.name, s.employee?.email, s.employee?.employeeId, s.employee?.department, s.status, s.month]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  if (query.status) list = list.filter((s) => s.status === query.status);
  if (query.department) list = list.filter((s) => s.employee?.department === query.department);
  return sortList(list, query.sort || "name", query.dir || "asc", {
    name: (s) => s.employee?.name || "",
    present: (s) => s.presentDays,
    absent: (s) => s.absentDays,
    netPay: (s) => s.netPay,
    status: (s) => s.status,
    department: (s) => s.employee?.department || "",
  });
}

function timeText(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function exportFormat(req) {
  return String(req.query.format || "pdf").toLowerCase() === "xlsx" ? "xlsx" : "pdf";
}

async function sendReport(req, res, filenameBase, title, subtitle, columns, rows) {
  if (exportFormat(req) === "xlsx") {
    await sendExcel(res, `${filenameBase}.xlsx`, title, columns, rows);
    return;
  }
  sendPdf(res, `${filenameBase}.pdf`, title, subtitle, columns, rows);
}

app.get("/api/health", (req, res) => {
  try {
    db.read();
    res.json({ ok: true, service: "OnSite", time: new Date().toISOString() });
  } catch {
    res.status(503).json({ ok: false, error: "Data store unavailable." });
  }
});

app.post("/api/auth/login", (req, res) => {
  const email = cleanText(req.body?.email, 120).toLowerCase();
  const password = String(req.body?.password || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
  if (!isEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (tooManyLogins(req, email)) {
    return res.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
  }
  const data = db.read();
  const user = data.users.find((u) => u.email.toLowerCase() === email);
  const hash = user?.passwordHash || DUMMY_HASH;
  const matches = bcrypt.compareSync(password, hash);
  if (!user || !matches) {
    recordLoginFailure(req, email);
    return res.status(401).json({ error: "Invalid email or password." });
  }
  if (user.status !== "active") return res.status(403).json({ error: "This account is inactive." });
  clearLoginFailures(req, email);
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get("/api/auth/me", auth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.put("/api/auth/profile", auth, (req, res) => {
  const data = db.read();
  const user = data.users.find((u) => u.id === req.user.id);
  const name = req.body?.name !== undefined ? cleanText(req.body.name, 80) : "";
  const phone = req.body?.phone !== undefined ? cleanText(req.body.phone, 30) : undefined;
  if (req.body?.name !== undefined && name.length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters." });
  }
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  db.write(data);
  res.json({ user: publicUser(user) });
});

app.put("/api/auth/password", auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !isStrongPassword(newPassword)) {
    return res.status(400).json({ error: "New password must be at least 8 characters and include a letter and a number." });
  }
  const data = db.read();
  const user = data.users.find((u) => u.id === req.user.id);
  if (!bcrypt.compareSync(currentPassword, user.passwordHash)) {
    return res.status(400).json({ error: "Current password is incorrect." });
  }
  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  db.write(data);
  res.json({ ok: true });
});

app.get("/api/attendance/today", auth, (req, res) => {
  const data = db.read();
  const record = data.attendance.find((a) => a.userId === req.user.id && a.date === todayISO()) || null;
  const locations = data.locations
    .filter((l) => l.active)
    .map((l) => ({ id: l.id, name: l.name, configured: !!l.configured, radiusMeters: l.radiusMeters }));
  res.json({ record, locations, settings: data.settings, serverTime: new Date().toISOString() });
});

app.post("/api/attendance/scan", auth, (req, res) => {
  if (req.user.role !== "employee") {
    return res.status(403).json({ error: "Only employees can mark attendance by QR scan." });
  }
  const qrPayload = cleanText(req.body?.qrPayload, 200);
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const accuracy = req.body?.accuracy == null ? null : Number(req.body.accuracy);
  if (!qrPayload) return res.status(400).json({ error: "QR code is required." });
  if (!validCoord(lat, lng)) {
    return res.status(400).json({ error: "A valid location is required to mark attendance." });
  }
  if (accuracy != null && (!Number.isFinite(accuracy) || accuracy > 120)) {
    return res.status(400).json({ error: "Location accuracy is too low. Move outdoors or enable precise location and try again." });
  }

  const token = String(qrPayload).replace(/^WGZ-ATTEND:/, "").trim();
  const data = db.read();
  const location = data.locations.find((l) => l.qrToken === token && l.active);
  if (!location) return res.status(400).json({ error: "This QR code is not a valid attendance code." });
  if (!location.configured || location.lat == null || location.lng == null) {
    return res.status(400).json({ error: "This location is not configured yet. Ask admin to set GPS coordinates." });
  }

  const distance = haversineMeters(lat, lng, location.lat, location.lng);
  if (distance > location.radiusMeters) {
    return res.status(403).json({
      error: `You are ${Math.round(distance)}m away from ${location.name}. Attendance can only be marked within ${location.radiusMeters}m of this QR location.`,
      distance: Math.round(distance),
      allowed: location.radiusMeters,
    });
  }

  const offline = Boolean(req.body?.offline);
  let punchedAt = new Date();
  if (offline) {
    punchedAt = new Date(req.body?.punchedAt);
    if (Number.isNaN(punchedAt.getTime())) {
      return res.status(400).json({ error: "Offline punch time is invalid." });
    }
    const nowMs = Date.now();
    if (punchedAt.getTime() > nowMs + 2 * 60 * 1000) {
      return res.status(400).json({ error: "Offline punch time cannot be in the future." });
    }
    if (nowMs - punchedAt.getTime() > 18 * 60 * 60 * 1000) {
      return res.status(400).json({ error: "Offline punch is too old to sync. Please send a regularization request." });
    }
  }

  const date = localISO(punchedAt);
  let record = data.attendance.find((a) => a.userId === req.user.id && a.date === date);
  const settings = data.settings;
  const source = offline ? "offline" : "qr";

  if (!record) {
    const start = parseTimeOnDate(date, settings.workStart);
    const grace = new Date(start.getTime() + settings.lateGraceMinutes * 60000);
    const lateMinutes = punchedAt > grace ? minutesBetween(start, punchedAt) : 0;
    record = {
      id: uuid(),
      userId: req.user.id,
      locationId: location.id,
      date,
      checkIn: punchedAt.toISOString(),
      checkOut: null,
      status: lateMinutes > 0 ? "late" : "present",
      checkInLat: lat,
      checkInLng: lng,
      checkOutLat: null,
      checkOutLng: null,
      lateMinutes,
      workMinutes: 0,
      source,
      offline,
    };
    data.attendance.push(record);
    db.write(data);
    return res.json({
      action: "check-in",
      record,
      location: { id: location.id, name: location.name },
      distance: Math.round(distance),
      message: offline
        ? lateMinutes > 0
          ? "Offline check-in synced. You are marked late."
          : "Offline check-in synced."
        : lateMinutes > 0
          ? "Checked in. You are marked late."
          : "Checked in successfully.",
    });
  }

  if (record.checkOut) {
    return res.status(400).json({ error: "Attendance for this date is already completed." });
  }
  if (punchedAt <= new Date(record.checkIn)) {
    return res.status(400).json({ error: "Check-out time must be after check-in time." });
  }

  record.checkOut = punchedAt.toISOString();
  record.checkOutLat = lat;
  record.checkOutLng = lng;
  record.workMinutes = minutesBetween(record.checkIn, record.checkOut);
  if (record.workMinutes < settings.halfDayHours * 60) record.status = "half-day";
  if (offline) {
    record.offline = true;
    if (record.source === "qr") record.source = "offline";
  }
  db.write(data);
  res.json({
    action: "check-out",
    record,
    location: { id: location.id, name: location.name },
    distance: Math.round(distance),
    message: offline ? "Offline check-out synced." : "Checked out successfully.",
  });
});

app.get("/api/attendance/history", auth, (req, res) => {
  const view = ["day", "week", "month"].includes(req.query.view) ? req.query.view : "month";
  const { from, to } = rangeFor(view, req.query.date);
  const data = db.read();
  const records = data.attendance
    .filter((a) => a.userId === req.user.id && a.date >= from && a.date <= to)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => ({
      ...a,
      locationName: data.locations.find((l) => l.id === a.locationId)?.name || "Office",
    }));
  res.json({ view, from, to, records, summary: attendanceSummary(records) });
});

app.get("/api/attendance/regularizations", auth, (req, res) => {
  if (req.user.role !== "employee") {
    return res.status(403).json({ error: "Only employees can view their regularization requests." });
  }
  const data = db.read();
  const requests = data.regularizations
    .filter((r) => r.userId === req.user.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((r) => decorateRegularization(data, r));
  res.json({ requests });
});

app.post("/api/attendance/regularizations", auth, (req, res) => {
  if (req.user.role !== "employee") {
    return res.status(403).json({ error: "Only employees can request attendance regularization." });
  }
  const date = cleanText(req.body?.date, 10);
  const requestedCheckIn = cleanText(req.body?.checkIn, 5);
  const requestedCheckOut = cleanText(req.body?.checkOut, 5);
  const reason = cleanText(req.body?.reason, 240);
  if (!isISODate(date)) return res.status(400).json({ error: "Choose a valid attendance date." });
  if (date > todayISO()) return res.status(400).json({ error: "You cannot regularize a future date." });
  if (date < daysAgoISO(30)) return res.status(400).json({ error: "Regularization is allowed only for the last 30 days." });
  if (req.user.joinDate && date < req.user.joinDate) {
    return res.status(400).json({ error: "You cannot regularize a date before your join date." });
  }
  if (!isHHMM(requestedCheckIn)) return res.status(400).json({ error: "Enter a valid check-in time." });
  if (requestedCheckOut && !isHHMM(requestedCheckOut)) {
    return res.status(400).json({ error: "Enter a valid check-out time." });
  }
  if (date < todayISO() && !requestedCheckOut) {
    return res.status(400).json({ error: "Check-out time is required for past dates." });
  }
  if (requestedCheckOut && requestedCheckOut <= requestedCheckIn) {
    return res.status(400).json({ error: "Check-out time must be after check-in time." });
  }
  if (reason.length < 8) return res.status(400).json({ error: "Please explain the reason in at least 8 characters." });

  const data = db.read();
  const pending = data.regularizations.find((r) => r.userId === req.user.id && r.date === date && r.status === "pending");
  if (pending) return res.status(400).json({ error: "A regularization request for this date is already pending." });

  const current = data.attendance.find((a) => a.userId === req.user.id && a.date === date) || null;
  const item = {
    id: uuid(),
    userId: req.user.id,
    date,
    requestedCheckIn,
    requestedCheckOut: requestedCheckOut || null,
    reason,
    status: "pending",
    adminNote: "",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
    original: current
      ? { checkIn: current.checkIn, checkOut: current.checkOut, status: current.status }
      : null,
  };
  data.regularizations.push(item);
  db.write(data);
  res.json({ request: decorateRegularization(data, item), message: "Regularization request sent to admin." });
});

app.delete("/api/attendance/regularizations/:id", auth, (req, res) => {
  if (req.user.role !== "employee") {
    return res.status(403).json({ error: "Only employees can cancel their regularization requests." });
  }
  const data = db.read();
  const item = data.regularizations.find((r) => r.id === req.params.id && r.userId === req.user.id);
  if (!item) return res.status(404).json({ error: "Regularization request not found." });
  if (item.status !== "pending") return res.status(400).json({ error: "Only pending requests can be cancelled." });
  data.regularizations = data.regularizations.filter((r) => r.id !== item.id);
  db.write(data);
  res.json({ ok: true });
});

app.get("/api/admin/regularizations", auth, adminOnly, (req, res) => {
  const data = db.read();
  const status = ["pending", "approved", "rejected"].includes(req.query.status) ? req.query.status : "";
  const q = String(req.query.q || "").trim().toLowerCase();
  let requests = data.regularizations.map((r) => decorateRegularization(data, r));
  if (status) requests = requests.filter((r) => r.status === status);
  if (q) {
    requests = requests.filter((r) =>
      [r.employee?.name, r.employee?.employeeId, r.employee?.department, r.date, r.reason, r.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  requests.sort((a, b) => {
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (b.status === "pending" && a.status !== "pending") return 1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
  res.json({
    requests,
    pending: data.regularizations.filter((r) => r.status === "pending").length,
  });
});

app.put("/api/admin/regularizations/:id", auth, adminOnly, (req, res) => {
  const action = cleanText(req.body?.action, 20);
  const adminNote = cleanText(req.body?.adminNote, 240);
  if (!["approve", "reject"].includes(action)) {
    return res.status(400).json({ error: "Choose approve or reject." });
  }
  const data = db.read();
  const item = data.regularizations.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Regularization request not found." });
  if (item.status !== "pending") return res.status(400).json({ error: "This request has already been reviewed." });

  item.status = action === "approve" ? "approved" : "rejected";
  item.adminNote = adminNote;
  item.reviewedBy = req.user.id;
  item.reviewedAt = new Date().toISOString();

  let salaryNote = "";
  if (action === "approve") {
    applyRegularization(data, item);
    const month = item.date.slice(0, 7);
    const slip = data.salaries.find((s) => s.userId === item.userId && s.month === month);
    if (slip?.status === "paid") {
      salaryNote = "Attendance was updated. The paid salary slip for this month was left unchanged.";
    } else if (slip) {
      refreshPendingSalary(data, item.userId, month);
      salaryNote = "Attendance and the pending salary slip for this month were updated.";
    }
  }

  db.write(data);
  res.json({
    request: decorateRegularization(data, item),
    message:
      action === "approve"
        ? salaryNote || "Regularization approved and attendance updated."
        : "Regularization request rejected.",
  });
});

app.get("/api/salary/me", auth, (req, res) => {
  const data = db.read();
  const slips = data.salaries
    .filter((s) => s.userId === req.user.id)
    .sort((a, b) => b.month.localeCompare(a.month));
  res.json({
    salary: req.user.salary,
    currency: data.settings.currency,
    slips,
  });
});

app.get("/api/admin/dashboard", auth, adminOnly, (req, res) => {
  const data = db.read();
  const today = todayISO();
  const employees = data.users.filter((u) => u.role === "employee" && u.status === "active");
  const todayRecords = data.attendance.filter((a) => a.date === today);
  const presentIds = new Set(todayRecords.map((r) => r.userId));
  const week = rangeFor("week");
  const weekRecords = data.attendance.filter((a) => a.date >= week.from && a.date <= week.to);

  const weekDays = [];
  const start = new Date(`${week.from}T12:00:00`);
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const date = localISO(d);
    const dayRecords = data.attendance.filter((a) => a.date === date);
    weekDays.push({
      date,
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      present: dayRecords.filter((r) => r.status === "present" || r.status === "late" || r.status === "half-day").length,
    });
  }

  res.json({
    stats: {
      employees: employees.length,
      presentToday: todayRecords.filter((r) => r.status === "present").length,
      lateToday: todayRecords.filter((r) => r.status === "late").length,
      checkedIn: todayRecords.filter((r) => r.checkIn && !r.checkOut).length,
      absentToday: employees.filter((e) => !presentIds.has(e.id)).length,
      locations: data.locations.filter((l) => l.active).length,
      unpaidSalaries: data.salaries.filter((s) => s.status !== "paid").length,
      pendingRegularizations: data.regularizations.filter((r) => r.status === "pending").length,
    },
    today: todayRecords
      .map((r) => ({
        ...r,
        employee: publicUser(data.users.find((u) => u.id === r.userId)),
        locationName: data.locations.find((l) => l.id === r.locationId)?.name || "Office",
      }))
      .sort((a, b) => String(b.checkIn).localeCompare(String(a.checkIn))),
    weekDays,
    weekSummary: attendanceSummary(weekRecords),
    locationsReady: data.locations.some((l) => l.configured),
  });
});

app.get("/api/admin/employees", auth, adminOnly, (req, res) => {
  const data = db.read();
  const employees = filterEmployees(data.users, req.query).map((u) => publicUser(u));
  const departments = [...new Set(data.users.filter((u) => u.role === "employee").map((u) => u.department))].sort();
  res.json({ employees, departments });
});

app.post("/api/admin/employees", auth, adminOnly, (req, res) => {
  const { name, email, password, employeeId, department, designation, phone, joinDate, basic, allowances } =
    req.body || {};
  const cleanName = cleanText(name, 80);
  const cleanEmail = cleanText(email, 120).toLowerCase();
  if (!cleanName || !cleanEmail || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }
  if (!isEmail(cleanEmail)) return res.status(400).json({ error: "Enter a valid email address." });
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: "Password must be at least 8 characters and include a letter and a number." });
  }
  const data = db.read();
  if (data.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(400).json({ error: "An account with this email already exists." });
  }
  const user = {
    id: uuid(),
    name: cleanName,
    email: cleanEmail,
    passwordHash: bcrypt.hashSync(String(password), 12),
    role: "employee",
    employeeId: cleanText(employeeId, 30) || `WGZ-${1000 + data.users.length}`,
    department: cleanText(department, 60) || "General",
    designation: cleanText(designation, 60) || "Employee",
    phone: cleanText(phone, 30),
    joinDate: /^\d{4}-\d{2}-\d{2}$/.test(joinDate || "") ? joinDate : todayISO(),
    salary: {
      basic: Number(basic) || 0,
      allowances: Number(allowances) || 0,
      deductions: 0,
    },
    status: "active",
    photo: "",
    createdAt: new Date().toISOString(),
  };
  try {
    user.photo = cleanPhoto(req.body?.photo);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
  data.users.push(user);
  db.write(data);
  res.json({ employee: publicUser(user) });
});

app.put("/api/admin/employees/:id", auth, adminOnly, (req, res) => {
  const data = db.read();
  const user = data.users.find((u) => u.id === req.params.id && u.role === "employee");
  if (!user) return res.status(404).json({ error: "Employee not found." });
  const fields = ["name", "department", "designation", "phone", "joinDate", "status", "employeeId"];
  fields.forEach((key) => {
    if (req.body[key] !== undefined) user[key] = cleanText(req.body[key], key === "status" ? 20 : 80);
  });
  if (user.status && !["active", "inactive"].includes(user.status)) user.status = "active";
  if (req.body.email) {
    const nextEmail = cleanText(req.body.email, 120).toLowerCase();
    if (!isEmail(nextEmail)) return res.status(400).json({ error: "Enter a valid email address." });
    user.email = nextEmail;
  }
  if (req.body.basic !== undefined) user.salary.basic = Math.max(0, Number(req.body.basic) || 0);
  if (req.body.allowances !== undefined) user.salary.allowances = Math.max(0, Number(req.body.allowances) || 0);
  if (req.body.deductions !== undefined) user.salary.deductions = Math.max(0, Number(req.body.deductions) || 0);
  if (req.body.password) {
    if (!isStrongPassword(req.body.password)) {
      return res.status(400).json({ error: "Password must be at least 8 characters and include a letter and a number." });
    }
    user.passwordHash = bcrypt.hashSync(String(req.body.password), 12);
  }
  if (req.body.photo !== undefined) {
    try {
      user.photo = cleanPhoto(req.body.photo);
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }
  }
  db.write(data);
  res.json({ employee: publicUser(user) });
});

app.get("/api/admin/attendance", auth, adminOnly, (req, res) => {
  const data = db.read();
  const view = ["day", "week", "month"].includes(req.query.view) ? req.query.view : "day";
  const { from, to } = rangeFor(view, req.query.date);
  const ranged = decorateAttendance(
    data,
    data.attendance.filter((a) => a.date >= from && a.date <= to)
  );
  const records = filterAttendance(ranged, req.query);
  const departments = [...new Set(data.users.filter((u) => u.role === "employee").map((u) => u.department))].sort();
  const employees = data.users.filter((u) => u.role === "employee").map(publicUser);
  res.json({ view, from, to, records, summary: attendanceSummary(records), departments, employees });
});

app.get("/api/admin/locations", auth, adminOnly, (req, res) => {
  const data = db.read();
  res.json({ locations: data.locations });
});

app.post("/api/admin/locations", auth, adminOnly, (req, res) => {
  const { name, address, lat, lng, radiusMeters } = req.body || {};
  const cleanName = cleanText(name, 80);
  if (!cleanName) return res.status(400).json({ error: "Location name is required." });
  const nextLat = lat == null || lat === "" ? null : Number(lat);
  const nextLng = lng == null || lng === "" ? null : Number(lng);
  if ((nextLat != null || nextLng != null) && !validCoord(nextLat, nextLng)) {
    return res.status(400).json({ error: "Enter valid GPS coordinates." });
  }
  const data = db.read();
  const location = {
    id: uuid(),
    name: cleanName,
    address: cleanText(address, 160),
    lat: nextLat,
    lng: nextLng,
    radiusMeters: Math.min(2000, Math.max(30, Number(radiusMeters) || 150)),
    qrToken: uuid().replace(/-/g, ""),
    active: true,
    configured: lat != null && lat !== "" && lng != null && lng !== "",
    createdAt: new Date().toISOString(),
  };
  data.locations.push(location);
  db.write(data);
  res.json({ location });
});

app.put("/api/admin/locations/:id", auth, adminOnly, (req, res) => {
  const data = db.read();
  const location = data.locations.find((l) => l.id === req.params.id);
  if (!location) return res.status(404).json({ error: "Location not found." });
  if (req.body.name !== undefined) location.name = cleanText(req.body.name, 80) || location.name;
  if (req.body.address !== undefined) location.address = cleanText(req.body.address, 160);
  if (req.body.active !== undefined) location.active = Boolean(req.body.active);
  if (req.body.radiusMeters !== undefined) {
    location.radiusMeters = Math.min(2000, Math.max(30, Number(req.body.radiusMeters) || 150));
  }
  if (req.body.lat !== undefined) location.lat = req.body.lat === "" || req.body.lat == null ? null : Number(req.body.lat);
  if (req.body.lng !== undefined) location.lng = req.body.lng === "" || req.body.lng == null ? null : Number(req.body.lng);
  if ((location.lat != null || location.lng != null) && !validCoord(location.lat, location.lng)) {
    return res.status(400).json({ error: "Enter valid GPS coordinates." });
  }
  location.configured = location.lat != null && location.lng != null;
  if (req.body.rotateQr) location.qrToken = uuid().replace(/-/g, "");
  db.write(data);
  res.json({ location });
});

app.get("/api/admin/locations/:id/qr", auth, adminOnly, asyncHandler(async (req, res) => {
  const data = db.read();
  const location = data.locations.find((l) => l.id === req.params.id);
  if (!location) return res.status(404).json({ error: "Location not found." });
  const payload = `WGZ-ATTEND:${location.qrToken}`;
  const image = await QRCode.toDataURL(payload, {
    width: 480,
    margin: 2,
    color: { dark: "#0B0F0C", light: "#FFFFFF" },
  });
  res.json({ payload, image, location });
}));

app.get("/api/admin/salaries", auth, adminOnly, (req, res) => {
  const data = db.read();
  const month = req.query.month || todayISO().slice(0, 7);
  const slips = filterSalaries(
    data.salaries
      .filter((s) => s.month === month)
      .map((s) => ({ ...s, employee: publicUser(data.users.find((u) => u.id === s.userId)) })),
    req.query
  );
  const departments = [...new Set(data.users.filter((u) => u.role === "employee").map((u) => u.department))].sort();
  res.json({
    month,
    slips,
    currency: data.settings.currency,
    departments,
    employees: data.users.filter((u) => u.role === "employee").map(publicUser),
  });
});

app.get("/api/admin/search", auth, adminOnly, (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q) return res.json({ employees: [], attendance: [], salaries: [] });
  const data = db.read();
  const employees = data.users
    .filter((u) => u.role === "employee" && employeeHaystack(u).includes(q))
    .slice(0, 6)
    .map(publicUser);
  const attendance = decorateAttendance(data, data.attendance)
    .filter((r) =>
      [r.employee?.name, r.employee?.employeeId, r.employee?.department, r.date, r.status, r.locationName, r.regularized || r.source === "regularization" ? "regularized" : ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const salaries = data.salaries
    .map((s) => ({ ...s, employee: publicUser(data.users.find((u) => u.id === s.userId)) }))
    .filter((s) =>
      [s.employee?.name, s.employee?.employeeId, s.employee?.department, s.month, s.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 6);
  res.json({ employees, attendance, salaries });
});

app.get("/api/admin/export/employees", auth, adminOnly, asyncHandler(async (req, res) => {
  const data = db.read();
  const employees = filterEmployees(data.users, req.query);
  await sendReport(
    req,
    res,
    "onsite-employees",
    "Employee report",
    `Generated ${new Date().toLocaleString()} · ${employees.length} records`,
    [
      { key: "employeeId", label: "ID" },
      { key: "name", label: "Name" },
      { key: "department", label: "Department" },
      { key: "designation", label: "Role" },
      { key: "status", label: "Status" },
      { key: "salary", label: "Salary" },
    ],
    employees.map((e) => ({
      employeeId: e.employeeId,
      name: e.name,
      department: e.department,
      designation: e.designation,
      status: e.status,
      salary: `${data.settings.currency} ${(e.salary.basic || 0) + (e.salary.allowances || 0)}`,
    }))
  );
}));

app.get("/api/admin/export/attendance", auth, adminOnly, asyncHandler(async (req, res) => {
  const data = db.read();
  const view = ["day", "week", "month"].includes(req.query.view) ? req.query.view : "day";
  const { from, to } = rangeFor(view, req.query.date);
  const records = filterAttendance(
    decorateAttendance(
      data,
      data.attendance.filter((a) => a.date >= from && a.date <= to)
    ),
    req.query
  );
  await sendReport(
    req,
    res,
    "onsite-attendance",
    "Attendance report",
    `${from} to ${to} · ${records.length} records · Generated ${new Date().toLocaleString()}`,
    [
      { key: "name", label: "Employee" },
      { key: "department", label: "Department" },
      { key: "date", label: "Date" },
      { key: "checkIn", label: "In" },
      { key: "checkOut", label: "Out" },
      { key: "location", label: "Location" },
      { key: "status", label: "Status" },
      { key: "regularized", label: "Regularized" },
      { key: "offline", label: "Offline" },
    ],
    records.map((r) => ({
      name: r.employee?.name || "—",
      department: r.employee?.department || "—",
      date: r.date,
      checkIn: timeText(r.checkIn),
      checkOut: timeText(r.checkOut),
      location: r.locationName,
      status: r.status,
      regularized: r.regularized || r.source === "regularization" ? "Yes" : "No",
      offline: r.offline || r.source === "offline" ? "Yes" : "No",
    }))
  );
}));

app.get("/api/admin/export/salary", auth, adminOnly, asyncHandler(async (req, res) => {
  const data = db.read();
  const month = req.query.month || todayISO().slice(0, 7);
  const slips = filterSalaries(
    data.salaries
      .filter((s) => s.month === month)
      .map((s) => ({ ...s, employee: publicUser(data.users.find((u) => u.id === s.userId)) })),
    req.query
  );
  await sendReport(
    req,
    res,
    `onsite-salary-${month}`,
    "Salary report",
    `${month} · ${slips.length} slips · Generated ${new Date().toLocaleString()}`,
    [
      { key: "name", label: "Employee" },
      { key: "department", label: "Department" },
      { key: "present", label: "Present" },
      { key: "absent", label: "Absent" },
      { key: "netPay", label: "Net pay" },
      { key: "status", label: "Status" },
    ],
    slips.map((s) => ({
      name: s.employee?.name || "—",
      department: s.employee?.department || "—",
      present: `${s.presentDays} + ${s.halfDays} half`,
      absent: s.absentDays,
      netPay: `${data.settings.currency} ${s.netPay}`,
      status: s.status,
    }))
  );
}));

app.post("/api/admin/salaries/generate", auth, adminOnly, (req, res) => {
  const month = req.body.month || todayISO().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "Month must use YYYY-MM format." });
  const [year, mon] = month.split("-").map(Number);
  const data = db.read();
  const weekendDays = data.settings.weekendDays || [0, 6];
  const currentMonth = todayISO().slice(0, 7);
  const workDays = workingDaysInMonth(year, mon, weekendDays, month === currentMonth ? todayISO() : null);
  const employees = data.users.filter((u) => u.role === "employee" && u.status === "active");

  employees.forEach((user) => {
    const records = data.attendance.filter((a) => a.userId === user.id && a.date.startsWith(month));
    const presentDays = records.filter((r) => r.status === "present" || r.status === "late").length;
    const halfDays = records.filter((r) => r.status === "half-day").length;
    const lateDays = records.filter((r) => r.status === "late").length;
    const credited = presentDays + halfDays * 0.5;
    const absentDays = Math.max(0, workDays - credited);
    const basic = Number(user.salary.basic) || 0;
    const allowances = Number(user.salary.allowances) || 0;
    const fixedDeductions = Number(user.salary.deductions) || 0;
    const perDay = workDays ? basic / workDays : 0;
    const attendanceDeduction = Math.round(absentDays * perDay);
    const netPay = Math.max(0, Math.round(basic + allowances - fixedDeductions - attendanceDeduction));
    const existing = data.salaries.find((s) => s.userId === user.id && s.month === month);
    const slip = {
      id: existing?.id || uuid(),
      userId: user.id,
      month,
      basic,
      allowances,
      deductions: fixedDeductions,
      attendanceDeduction,
      workDays,
      presentDays,
      halfDays,
      lateDays,
      absentDays,
      netPay,
      status: existing?.status === "paid" ? "paid" : "pending",
      generatedAt: new Date().toISOString(),
      paidAt: existing?.paidAt || null,
    };
    if (existing) Object.assign(existing, slip);
    else data.salaries.push(slip);
  });

  db.write(data);
  const slips = data.salaries
    .filter((s) => s.month === month)
    .map((s) => ({ ...s, employee: publicUser(data.users.find((u) => u.id === s.userId)) }));
  res.json({ month, slips, currency: data.settings.currency });
});

app.put("/api/admin/salaries/:id/pay", auth, adminOnly, (req, res) => {
  const data = db.read();
  const slip = data.salaries.find((s) => s.id === req.params.id);
  if (!slip) return res.status(404).json({ error: "Salary slip not found." });
  slip.status = "paid";
  slip.paidAt = new Date().toISOString();
  db.write(data);
  res.json({ slip });
});

app.get("/api/admin/settings", auth, adminOnly, (req, res) => {
  res.json({ settings: db.read().settings });
});

app.put("/api/admin/settings", auth, adminOnly, (req, res) => {
  const data = db.read();
  if (req.body.companyName !== undefined) data.settings.companyName = cleanText(req.body.companyName, 80) || data.settings.companyName;
  if (req.body.currency !== undefined) data.settings.currency = cleanText(req.body.currency, 8) || data.settings.currency;
  if (req.body.workStart !== undefined) {
    if (!/^\d{2}:\d{2}$/.test(req.body.workStart)) return res.status(400).json({ error: "Work start must use HH:MM." });
    data.settings.workStart = req.body.workStart;
  }
  if (req.body.workEnd !== undefined) {
    if (!/^\d{2}:\d{2}$/.test(req.body.workEnd)) return res.status(400).json({ error: "Work end must use HH:MM." });
    data.settings.workEnd = req.body.workEnd;
  }
  if (req.body.lateGraceMinutes !== undefined) {
    data.settings.lateGraceMinutes = Math.min(120, Math.max(0, Number(req.body.lateGraceMinutes) || 0));
  }
  if (req.body.halfDayHours !== undefined) {
    data.settings.halfDayHours = Math.min(12, Math.max(1, Number(req.body.halfDayHours) || 4));
  }
  db.write(data);
  res.json({ settings: data.settings });
});

app.get("*", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid request body." });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

db.read();
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`OnSite running on port ${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("unhandledRejection", (err) => console.error(err));
