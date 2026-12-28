const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { v4: uuid } = require("uuid");

const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const BACKUP_PATH = path.join(DATA_DIR, "db.backup.json");
let writeLock = false;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function emptyDb() {
  return {
    users: [],
    locations: [],
    attendance: [],
    salaries: [],
    regularizations: [],
    settings: {
      companyName: "WebGraphz",
      workStart: "09:00",
      workEnd: "18:00",
      lateGraceMinutes: 15,
      halfDayHours: 4,
      weekendDays: [0, 6],
      currency: "AED",
    },
  };
}

function parseDb(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function read() {
  ensureDir();
  if (!fs.existsSync(DB_PATH)) {
    const seeded = seed(emptyDb());
    write(seeded);
    return seeded;
  }
  try {
    return ensureCollections(parseDb(DB_PATH));
  } catch (err) {
    if (fs.existsSync(BACKUP_PATH)) {
      const recovered = ensureCollections(parseDb(BACKUP_PATH));
      write(recovered);
      return recovered;
    }
    throw new Error("Attendance data could not be read.");
  }
}

function ensureCollections(data) {
  if (!Array.isArray(data.regularizations)) data.regularizations = [];
  return data;
}

function write(data) {
  ensureDir();
  if (writeLock) {
    throw new Error("Database is busy. Please retry.");
  }
  writeLock = true;
  try {
    if (fs.existsSync(DB_PATH)) {
      fs.copyFileSync(DB_PATH, BACKUP_PATH);
    }
    const tmp = DB_PATH + ".tmp";
    const payload = JSON.stringify(data, null, 2);
    fs.writeFileSync(tmp, payload);
    fs.renameSync(tmp, DB_PATH);
  } finally {
    writeLock = false;
  }
}

function seed(db) {
  const now = new Date().toISOString();
  const adminId = uuid();
  const employees = [
    {
      name: "Aisha Rahman",
      email: "aisha@webgraphz.com",
      employeeId: "WGZ-1001",
      department: "Design",
      designation: "UI Designer",
      phone: "+971 50 111 2201",
      basic: 8500,
      allowances: 1200,
    },
    {
      name: "Omar Khalid",
      email: "omar@webgraphz.com",
      employeeId: "WGZ-1002",
      department: "Engineering",
      designation: "Frontend Developer",
      phone: "+971 50 111 2202",
      basic: 11000,
      allowances: 1500,
    },
    {
      name: "Sara Malik",
      email: "sara@webgraphz.com",
      employeeId: "WGZ-1003",
      department: "Operations",
      designation: "HR Executive",
      phone: "+971 50 111 2203",
      basic: 7800,
      allowances: 900,
    },
    {
      name: "Employee Demo",
      email: "employee@webgraphz.com",
      employeeId: "WGZ-1004",
      department: "Engineering",
      designation: "Software Engineer",
      phone: "+971 50 111 2204",
      basic: 10000,
      allowances: 1400,
    },
  ];

  db.users.push({
    id: adminId,
    name: "WebGraphz Admin",
    email: "admin@webgraphz.com",
    passwordHash: bcrypt.hashSync("admin123", 10),
    role: "admin",
    employeeId: "WGZ-0001",
    department: "Management",
    designation: "Administrator",
    phone: "+971 50 000 0001",
    joinDate: "2023-01-10",
    salary: { basic: 18000, allowances: 2500, deductions: 0 },
    status: "active",
    createdAt: now,
  });

  employees.forEach((emp, index) => {
    db.users.push({
      id: uuid(),
      name: emp.name,
      email: emp.email,
      passwordHash: bcrypt.hashSync("emp123", 10),
      role: "employee",
      employeeId: emp.employeeId,
      department: emp.department,
      designation: emp.designation,
      phone: emp.phone,
      joinDate: `2024-0${index + 2}-12`,
      salary: { basic: emp.basic, allowances: emp.allowances, deductions: 0 },
      status: "active",
      createdAt: now,
    });
  });

  db.locations.push({
    id: uuid(),
    name: "WebGraphz Head Office",
    address: "Set GPS coordinates from Admin → Locations",
    lat: null,
    lng: null,
    radiusMeters: 150,
    qrToken: uuid().replace(/-/g, ""),
    active: true,
    configured: false,
    createdAt: now,
  });

  seedSampleAttendance(db);
  return db;
}

function seedSampleAttendance(db) {
  const staff = db.users.filter((u) => u.role === "employee");
  const location = db.locations[0];
  const today = new Date();

  for (let i = 0; i <= 18; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const day = d.getDay();
    if (day === 0 || day === 6) continue;
    const date = isoDate(d);

    staff.forEach((user, idx) => {
      if (i === 0 && user.email === "employee@webgraphz.com") return;
      const roll = (i + idx) % 7;
      if (roll === 0) return;
      const late = roll === 2;
      const checkInAt = new Date(d);
      checkInAt.setHours(late ? 9 : 8, late ? 28 : 42 + idx, 0, 0);
      const checkOutAt = new Date(d);
      checkOutAt.setHours(18, 5 + idx, 0, 0);
      const checkIn = checkInAt.toISOString();
      const checkOut = checkOutAt.toISOString();
      db.attendance.push({
        id: uuid(),
        userId: user.id,
        locationId: location.id,
        date,
        checkIn,
        checkOut,
        status: late ? "late" : "present",
        checkInLat: null,
        checkInLng: null,
        checkOutLat: null,
        checkOutLng: null,
        lateMinutes: late ? 28 : 0,
        workMinutes: late ? 457 : 503,
        source: "seed",
      });
    });
  }
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

module.exports = { read, write, isoDate };
