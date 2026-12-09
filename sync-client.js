const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "portal-data.json");

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(__dirname));

function createInitialStore() {
  return {
    updatedAt: new Date().toISOString(),
    accounts: null,
    departments: {
      Administration: [],
      HR: [],
      Payment: []
    }
  };
}

function readStore() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialStore();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return {
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : null,
      departments: {
        Administration: Array.isArray(parsed.departments?.Administration) ? parsed.departments.Administration : [],
        HR: Array.isArray(parsed.departments?.HR) ? parsed.departments.HR : [],
        Payment: Array.isArray(parsed.departments?.Payment) ? parsed.departments.Payment : []
      }
    };
  } catch {
    return createInitialStore();
  }
}

function writeStore(data) {
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

// Root URL (/) ကို ဖွင့်လျှင် Dashboard ပွင့်စေရန်
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "AdministrationDashboard.html"));
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "AdministrationDashboard.html"));
});

app.get("/hr", (req, res) => {
  res.sendFile(path.join(__dirname, "HrDashboard.html"));
});

app.get("/payment", (req, res) => {
  res.sendFile(path.join(__dirname, "PaymentDashboard.html"));
});

// Global Data အကုန် ပြန်ယူရန်
app.get("/api/data", (req, res) => {
  const store = readStore();
  res.json(store);
});

// Client ဘက်က ပြောင်းလဲထားတဲ့ Data / Accounts များကို Global Storage ထဲ Auto Sync လုပ်ရန်
app.post("/api/sync", (req, res) => {
  const { department, records, operation, record, accounts } = req.body || {};
  const store = readStore();

  if (Array.isArray(accounts)) {
    store.accounts = accounts;
    writeStore(store);
    return res.json({ ok: true, updatedAt: store.updatedAt, accounts: store.accounts });
  }

  const dept = department || "Administration";
  if (dept === "Accounts" && Array.isArray(records)) {
    store.accounts = records;
    writeStore(store);
    return res.json({ ok: true, updatedAt: store.updatedAt, accounts: store.accounts });
  }

  if (!store.departments[dept]) {
    store.departments[dept] = [];
  }

  if (Array.isArray(records)) {
    store.departments[dept] = records;
  } else if (record && record.id !== undefined) {
    const list = store.departments[dept];
    const idx = list.findIndex((item) => String(item.id) === String(record.id));
    if (operation === "delete") {
      store.departments[dept] = list.filter((item) => String(item.id) !== String(record.id));
    } else if (idx !== -1) {
      list[idx] = { ...list[idx], ...record, syncedAt: new Date().toISOString() };
    } else {
      list.push({ ...record, syncedAt: new Date().toISOString() });
    }
  }

  writeStore(store);
  res.json({ ok: true, updatedAt: store.updatedAt, data: store.departments[dept] });
});

app.listen(PORT, () => {
  console.log("Portal Sync Server running on port " + PORT);
});