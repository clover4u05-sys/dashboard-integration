(function () {
  const SESSION_KEY = "org_portal_session_v1";
  const USERS_KEY = "org_portal_accounts_v1";

  const DEFAULT_USERS = [
    {
      username: "yoon",
      password: "123",
      name: "Yoon (Management)",
      role: "Management",
      department: "ALL",
      active: true
    },
    {
      username: "hod_admin",
      password: "123",
      name: "Admin HOD",
      role: "HOD",
      department: "Administration",
      active: true
    },
    {
      username: "hod_hr",
      password: "123",
      name: "HR HOD",
      role: "HOD",
      department: "HR",
      active: true
    },
    {
      username: "hod_payment",
      password: "123",
      name: "Payment HOD",
      role: "HOD",
      department: "Payment",
      active: true
    },
    {
      username: "staff_admin",
      password: "123",
      name: "Admin Staff",
      role: "Staff",
      department: "Administration",
      active: true
    },
    {
      username: "staff_hr",
      password: "123",
      name: "HR Staff",
      role: "Staff",
      department: "HR",
      active: true
    },
    {
      username: "staff_payment",
      password: "123",
      name: "Payment Staff",
      role: "Staff",
      department: "Payment",
      active: true
    }
  ];

  const DEPARTMENTS = [
    {
      key: "Administration",
      label: "Administration",
      file: "AdministrationDashboard.html",
      keywords: ["administration", "admin"]
    },
    {
      key: "HR",
      label: "HR",
      file: "HrDashboard.html",
      keywords: ["hr", "human resource", "human resources"]
    },
    {
      key: "Payment",
      label: "Payment",
      file: "PaymentDashboard.html",
      keywords: ["payment", "payments", "billing", "invoice", "payroll"]
    }
  ];

  function cloneDefaultUsers() {
    return DEFAULT_USERS.map((u) => ({ ...u }));
  }

  function normalizeUsers(list) {
    if (!Array.isArray(list) || !list.length) return cloneDefaultUsers();
    const normalized = list.map((u) => ({
      ...u,
      active: u.active === undefined ? true : Boolean(u.active)
    }));
    const hasYoon = normalized.some((u) => String(u.username || "").trim().toLowerCase() === "yoon");
    if (!hasYoon) {
      normalized.unshift({
        username: "yoon",
        password: "123",
        name: "Yoon (Management)",
        role: "Management",
        department: "ALL",
        active: true
      });
    }
    return normalized;
  }

  function applyGlobalAccountsIfAvailable() {
    if (!window.PortalSync || typeof window.PortalSync.getCachedAccounts !== "function") return false;
    const remoteAccounts = window.PortalSync.getCachedAccounts();
    if (!Array.isArray(remoteAccounts) || !remoteAccounts.length) return false;
    const normalized = normalizeUsers(remoteAccounts);
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(normalized));
    } catch {}
    return true;
  }

  function getUsers() {
    try {
      applyGlobalAccountsIfAvailable();
      const raw = localStorage.getItem(USERS_KEY);
      if (!raw) {
        const seeded = cloneDefaultUsers();
        localStorage.setItem(USERS_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      const normalized = normalizeUsers(parsed);
      localStorage.setItem(USERS_KEY, JSON.stringify(normalized));
      return normalized;
    } catch {
      return cloneDefaultUsers();
    }
  }

  function saveUsers(usersList, skipSync) {
    const currentUser = getSession();
    if (!currentUser || currentUser.role !== "Management") {
      alert("Account Settings ကို ပြောင်းလဲသိမ်းဆည်းခွင့်မှာ Management သာ ရှိပါသည်။");
      return;
    }

    const normalized = normalizeUsers(usersList);
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(normalized));
    } catch {}

    if (!skipSync && window.PortalSync) {
      try {
        if (typeof window.PortalSync.saveAccounts === "function") {
          window.PortalSync.saveAccounts(normalized);
        } else if (typeof window.PortalSync.saveDepartmentRecords === "function") {
          window.PortalSync.saveDepartmentRecords("Accounts", normalized);
        }
      } catch {}
    }
  }

  function setDashboardContentHidden(hidden) {
    if (!document.body) return;
    Array.from(document.body.children).forEach((child) => {
      if (child.dataset.portalAuthControl === "true") return;
      if (hidden) {
        if (child.dataset.prevVisibility === undefined) {
          child.dataset.prevVisibility = child.style.visibility || "";
        }
        child.style.visibility = "hidden";
      } else if (child.dataset.prevVisibility !== undefined) {
        child.style.visibility = child.dataset.prevVisibility;
        delete child.dataset.prevVisibility;
      }
    });
  }

  function getActiveDepartment() {
    const hash = (window.location.hash || "").toLowerCase();
    if (hash.includes("payment")) return "Payment";
    if (hash.includes("hr")) return "HR";
    if (hash.includes("admin")) return "Administration";

    const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
    if (file.includes("payment")) return "Payment";
    if (file.includes("hr")) return "HR";

    return "Administration";
  }

  function canViewDepartment(user, deptKey) {
    if (!user) return false;
    if (user.role === "Management") return true;
    return user.department === deptKey;
  }

  function canEditOrAssign(user, activeDept) {
    if (!user) return false;
    if (user.role === "Management") return true;
    if (user.role === "HOD") return user.department === activeDept;
    return false;
  }

  function canDeleteOrSystem(user) {
    return !!(user && user.role === "Management");
  }

  function canManageAccounts(user) {
    return !!(user && user.role === "Management");
  }

  function switchToDepartment(deptKey) {
    const user = getSession();
    if (user && !canViewDepartment(user, deptKey)) {
      alert(`သင့် Role (${user.role}) သည် "${deptKey}" Dashboard ကို ဝင်ရောက်ကြည့်ရှုခွင့် မရှိပါ။ မိမိ Dept (${user.department}) ကိုသာ ကြည့်ရှုနိုင်ပါသည်။`);
      return;
    }

    const deptObj = DEPARTMENTS.find((d) => d.key === deptKey);
    if (!deptObj) return;

    const currentFile = (window.location.pathname.split("/").pop() || "").toLowerCase();
    if (deptObj.file.toLowerCase() !== currentFile) {
      const curHref = window.location.href;
      window.location.href = curHref.substring(0, curHref.lastIndexOf("/") + 1) + deptObj.file;
      return;
    }

    window.location.hash = deptKey.toLowerCase();
    if (user) {
      renderSessionBar(user);
      applySubTabRules(user);
      applyPermissionLocks(user);
    }
  }

  function enforceOwnDepartmentView(user) {
    if (!user || user.role === "Management") return true;
    const activeDept = getActiveDepartment();
    if (!canViewDepartment(user, activeDept)) {
      const ownObj = DEPARTMENTS.find((d) => d.key === user.department);
      if (ownObj) {
        const curFile = (window.location.pathname.split("/").pop() || "").toLowerCase();
        if (ownObj.file.toLowerCase() !== curFile) {
          const curHref = window.location.href;
          window.location.href = curHref.substring(0, curHref.lastIndexOf("/") + 1) + ownObj.file;
          return false;
        }
        window.location.hash = ownObj.key.toLowerCase();
      }
    }
    return true;
  }

  function stripLeadingNumberFromElement(el) {
    if (el.children.length === 0) {
      el.textContent = (el.textContent || "").replace(/^[1-9]\s*[\.\-\)]\s*/, "").trim();
      return;
    }
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    let node = walker.nextNode();
    while (node) {
      if (/^[1-9]\s*[\.\-\)]\s*/.test(node.nodeValue || "")) {
        node.nodeValue = node.nodeValue.replace(/^[1-9]\s*[\.\-\)]\s*/, "");
        break;
      }
      node = walker.nextNode();
    }
  }

  function setTabVisibility(el, visible) {
    if (!el) return;
    if (visible) {
      el.style.removeProperty("display");
      el.style.visibility = "visible";
      el.removeAttribute("hidden");
      if (el.parentElement && (el.parentElement.tagName === "LI" || el.parentElement.getAttribute("role") === "presentation")) {
        el.parentElement.style.removeProperty("display");
        el.parentElement.style.visibility = "visible";
        el.parentElement.removeAttribute("hidden");
      }
    } else {
      el.style.setProperty("display", "none", "important");
    }
  }

  function applySubTabRules(user) {
    const allItems = Array.from(
      document.querySelectorAll("button, a, [role='tab'], .tab, .nav-link, .nav-item")
    ).filter((el) => !el.dataset.portalAuthControl && !el.closest("[data-portal-auth-control='true']"));

    const tabGroup = [];

    allItems.forEach((el) => {
      const rawText = (el.textContent || "").replace(/\s+/g, " ").trim();
      const match = rawText.match(/^([1-9])\s*[\.\-\)]\s*(.+)$/);
      const lowerText = rawText.toLowerCase();

      const isExecSummary =
        lowerText.includes("executive summary") || (match && parseInt(match[1], 10) === 1);
      const isDataEntryOps =
        lowerText.includes("data entry") || (match && parseInt(match[1], 10) === 4);

      if (match && !el.dataset.numberStripped) {
        el.dataset.numberStripped = "1";
        el.dataset.tabNum = match[1];
        stripLeadingNumberFromElement(el);
      }

      if (isExecSummary) el.dataset.staffKeepTab = "1";
      if (isDataEntryOps) el.dataset.staffKeepTab = "1";

      const isTopBarTab =
        el.dataset.staffKeepTab === "1" ||
        (match && ["2", "3", "5", "6", "7", "8", "9"].includes(match[1])) ||
        (el.dataset.tabNum && ["1", "2", "3", "4", "5", "6", "7", "8", "9"].includes(el.dataset.tabNum));

      if (isTopBarTab) {
        tabGroup.push(el);
      }
    });

    if (!tabGroup.length || !user) return;

    if (user.role === "Staff") {
      tabGroup.forEach((el) => {
        const keepForStaff = el.dataset.staffKeepTab === "1";
        setTabVisibility(el, keepForStaff);
      });
    } else {
      tabGroup.forEach((el) => {
        setTabVisibility(el, true);
      });
    }
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    const payload = JSON.stringify({
      username: user.username,
      name: user.name,
      role: user.role,
      department: user.department,
      active: user.active !== false,
      loginAt: Date.now()
    });
    sessionStorage.setItem(SESSION_KEY, payload);
    localStorage.setItem(SESSION_KEY, payload);
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  function openAccountSettingsModal() {
    const currentUser = getSession();
    if (!canManageAccounts(currentUser)) {
      const existingModal = document.getElementById("portalAccountSettingsOverlay");
      if (existingModal) existingModal.remove();
      alert("Account Settings ကို Management သာ ဖွင့်လှစ် စီမံခန့်ခွဲနိုင်ပါသည်။");
      return;
    }

    const existing = document.getElementById("portalAccountSettingsOverlay");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "portalAccountSettingsOverlay";
    overlay.dataset.portalAuthControl = "true";
    overlay.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:2147483647",
      "background:rgba(11,17,32,0.82)",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:14px",
      "font-family:system-ui,-apple-system,sans-serif"
    ].join(";");

    overlay.innerHTML = `
      <div data-portal-auth-control="true" style="width:100%;max-width:860px;max-height:90vh;overflow-y:auto;background:#ffffff;color:#0f172a;border-radius:14px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,0.45);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;font-weight:700;color:#2563eb;text-transform:uppercase;">Management Only</div>
            <h2 style="margin:2px 0 0;font-size:20px;">Account Settings & Password Management</h2>
          </div>
          <button type="button" id="acctCloseBtn" data-portal-auth-control="true"
            style="background:#e2e8f0;color:#0f172a;border:none;padding:6px 12px;border-radius:8px;font-weight:700;cursor:pointer;">
            ✕ Close
          </button>
        </div>

        <form id="acctRegisterForm" data-portal-auth-control="true"
          style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:18px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
            <span style="font-size:13px;font-weight:700;color:#0f172a;">Register New Account</span>
            <button type="button" id="newAcctStatusToggle" data-active="true" data-portal-auth-control="true"
              style="background:#059669;color:#fff;border:none;padding:5px 14px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;">
              ON
            </button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;">
            <div>
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px;">Username</label>
              <input id="newAcctUsername" type="text" required placeholder="e.g. manager_ops or staff_hr2"
                style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px;">Display Name</label>
              <input id="newAcctName" type="text" required placeholder="e.g. Ops Manager"
                style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px;">Password</label>
              <input id="newAcctPassword" type="text" required placeholder="Set password"
                style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" />
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px;">Role</label>
              <select id="newAcctRole"
                style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;background:#fff;">
                <option value="Staff">Staff</option>
                <option value="HOD">HOD</option>
                <option value="Management">Management</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px;">Department</label>
              <select id="newAcctDept"
                style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;background:#fff;">
                <option value="Administration">Administration</option>
                <option value="HR">HR</option>
                <option value="Payment">Payment</option>
                <option value="ALL">ALL</option>
              </select>
            </div>
          </div>
          <div id="acctFormMsg" style="margin-top:8px;font-size:12px;font-weight:700;display:none;"></div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end;">
            <button type="submit" data-portal-auth-control="true"
              style="background:#2563eb;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">
              + Register Account
            </button>
          </div>
        </form>

        <div style="font-size:13px;font-weight:700;margin-bottom:8px;color:#0f172a;">
          Existing Accounts, Access Control & Passwords
        </div>
        <div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:10px;">
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead>
              <tr style="background:#f1f5f9;text-align:left;">
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Username</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Name</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Role</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Department</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Password</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Access</th>
                <th style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">Actions</th>
              </tr>
            </thead>
            <tbody id="acctTableBody"></tbody>
          </table>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const newStatusBtn = document.getElementById("newAcctStatusToggle");
    function syncNewStatusBtn() {
      const isEnabled = newStatusBtn.dataset.active === "true";
      newStatusBtn.style.background = isEnabled ? "#059669" : "#dc2626";
      newStatusBtn.textContent = isEnabled ? "ON" : "OFF";
    }
    newStatusBtn.addEventListener("click", () => {
      newStatusBtn.dataset.active = newStatusBtn.dataset.active === "true" ? "false" : "true";
      syncNewStatusBtn();
    });

    function showMsg(text, isError) {
      const msgEl = document.getElementById("acctFormMsg");
      if (!msgEl) return;
      msgEl.textContent = text;
      msgEl.style.color = isError ? "#dc2626" : "#059669";
      msgEl.style.display = "block";
    }

    function checkCurrentSessionStillValid(usersList) {
      const cur = getSession();
      if (!cur) return;
      const match = usersList.find((u) => u.username.toLowerCase() === (cur.username || "").toLowerCase());
      if (!match || match.active === false || match.role !== "Management") {
        clearSession();
        window.location.reload();
      }
    }

    function renderAccountsTable() {
      const tbody = document.getElementById("acctTableBody");
      if (!tbody) return;
      const list = getUsers();

      tbody.innerHTML = list
        .map((acc) => {
          const isActive = acc.active !== false;
          return `
            <tr data-acct-username="${acc.username}" style="border-bottom:1px solid #e2e8f0;${isActive ? "" : "background:#fef2f2;"}">
              <td style="padding:8px 10px;font-weight:700;">${acc.username}</td>
              <td style="padding:8px 10px;">
                <input type="text" class="acct-name-inp" value="${acc.name}" data-portal-auth-control="true"
                  style="width:125px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;" />
              </td>
              <td style="padding:8px 10px;">
                <select class="acct-role-sel" data-portal-auth-control="true"
                  style="padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;background:#fff;">
                  <option value="Management" ${acc.role === "Management" ? "selected" : ""}>Management</option>
                  <option value="HOD" ${acc.role === "HOD" ? "selected" : ""}>HOD</option>
                  <option value="Staff" ${acc.role === "Staff" ? "selected" : ""}>Staff</option>
                </select>
              </td>
              <td style="padding:8px 10px;">
                <select class="acct-dept-sel" data-portal-auth-control="true"
                  style="padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;background:#fff;">
                  <option value="ALL" ${acc.department === "ALL" ? "selected" : ""}>ALL</option>
                  <option value="Administration" ${acc.department === "Administration" ? "selected" : ""}>Administration</option>
                  <option value="HR" ${acc.department === "HR" ? "selected" : ""}>HR</option>
                  <option value="Payment" ${acc.department === "Payment" ? "selected" : ""}>Payment</option>
                </select>
              </td>
              <td style="padding:8px 10px;">
                <input type="text" class="acct-pass-inp" value="${acc.password}" data-portal-auth-control="true"
                  style="width:105px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;" />
              </td>
              <td style="padding:8px 10px;white-space:nowrap;">
                <button type="button" class="acct-toggle-btn" data-portal-auth-control="true"
                  style="background:${isActive ? "#059669" : "#dc2626"};color:#fff;border:none;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;">
                  ${isActive ? "ON" : "OFF"}
                </button>
              </td>
              <td style="padding:8px 10px;white-space:nowrap;">
                <button type="button" class="acct-save-btn" data-portal-auth-control="true"
                  style="background:#0f172a;color:#fff;border:none;padding:5px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;margin-right:4px;">
                  Save
                </button>
                <button type="button" class="acct-del-btn" data-portal-auth-control="true"
                  style="background:#dc2626;color:#fff;border:none;padding:5px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">
                  Delete
                </button>
              </td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll(".acct-toggle-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!canManageAccounts(getSession())) {
            overlay.remove();
            return;
          }
          const row = btn.closest("tr");
          const uname = (row.dataset.acctUsername || "").toLowerCase();
          const users = getUsers();
          const idx = users.findIndex((u) => u.username.toLowerCase() === uname);
          if (idx === -1) return;

          const target = users[idx];
          const nextActive = !(target.active !== false);
          users[idx] = { ...target, active: nextActive };
          saveUsers(users, false);
          checkCurrentSessionStillValid(users);
          renderAccountsTable();
          showMsg(
            `"${target.username}" အကောင့် သုံးခွင့်ကို ${nextActive ? "ON" : "OFF"} ပြောင်းလိုက်ပါပြီ။`,
            false
          );
        });
      });

      tbody.querySelectorAll(".acct-save-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!canManageAccounts(getSession())) {
            overlay.remove();
            return;
          }
          const row = btn.closest("tr");
          const uname = (row.dataset.acctUsername || "").toLowerCase();
          const users = getUsers();
          const idx = users.findIndex((u) => u.username.toLowerCase() === uname);
          if (idx === -1) return;

          const target = users[idx];
          const newName = row.querySelector(".acct-name-inp").value.trim() || target.name;
          const newRole = row.querySelector(".acct-role-sel").value;
          const newDept = newRole === "Management" ? "ALL" : row.querySelector(".acct-dept-sel").value;
          const newPass = row.querySelector(".acct-pass-inp").value;

          if (!newPass) {
            showMsg("Password အလွတ်ထား၍ မရပါ။", true);
            return;
          }

          users[idx] = {
            ...target,
            name: newName,
            role: newRole,
            department: newDept,
            password: newPass
          };
          saveUsers(users, false);
          checkCurrentSessionStillValid(users);

          const curSession = getSession();
          if (curSession && curSession.username.toLowerCase() === target.username.toLowerCase()) {
            setSession(users[idx]);
            renderSessionBar(users[idx]);
          }

          renderAccountsTable();
          showMsg(`"${target.username}" အကောင့်နှင့် Password ကို သိမ်းဆည်းပြီးပါပြီ။`, false);
        });
      });

      tbody.querySelectorAll(".acct-del-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!canManageAccounts(getSession())) {
            overlay.remove();
            return;
          }
          const row = btn.closest("tr");
          const uname = (row.dataset.acctUsername || "").toLowerCase();
          const users = getUsers();
          const target = users.find((u) => u.username.toLowerCase() === uname);
          if (!target) return;

          if (!confirm(`"${target.username}" အကောင့်ကို ဖျက်မှာ သေချာပါသလား?`)) return;
          const nextUsers = users.filter((u) => u.username.toLowerCase() !== uname);
          saveUsers(nextUsers, false);
          checkCurrentSessionStillValid(nextUsers);
          renderAccountsTable();
          showMsg(`"${target.username}" အကောင့်ကို ဖျက်လိုက်ပါပြီ။`, false);
        });
      });
    }

    document.getElementById("acctRegisterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!canManageAccounts(getSession())) {
        overlay.remove();
        return;
      }
      const uname = document.getElementById("newAcctUsername").value.trim().toLowerCase();
      const name = document.getElementById("newAcctName").value.trim();
      const pass = document.getElementById("newAcctPassword").value;
      const role = document.getElementById("newAcctRole").value;
      const dept = role === "Management" ? "ALL" : document.getElementById("newAcctDept").value;
      const isActive = newStatusBtn.dataset.active === "true";

      if (!uname || !name || !pass) {
        showMsg("Username၊ Name နဲ့ Password အကုန် ဖြည့်ပေးပါ။", true);
        return;
      }

      const users = getUsers();
      if (users.some((u) => u.username.toLowerCase() === uname)) {
        showMsg(`"${uname}" username ရှိပြီးသား ဖြစ်နေပါသည်။`, true);
        return;
      }

      users.push({
        username: uname,
        name: name,
        password: pass,
        role: role,
        department: dept,
        active: isActive
      });
      saveUsers(users, false);
      e.target.reset();
      newStatusBtn.dataset.active = "true";
      syncNewStatusBtn();
      renderAccountsTable();
      showMsg(
        `"${uname}" (${role} • ${dept} • ${isActive ? "ON" : "OFF"}) အကောင့်သစ် Register သွင်းပြီးပါပြီ။`,
        false
      );
    });

    document.getElementById("acctCloseBtn").addEventListener("click", () => {
      overlay.remove();
    });

    renderAccountsTable();
  }

  window.PortalAuth = {
    getCurrentUser: getSession,
    getActiveDepartment: getActiveDepartment,
    switchDepartment: switchToDepartment,
    openAccountSettings: function () {
      if (!canManageAccounts(getSession())) {
        alert("Account Settings ကို Management သာ ဖွင့်လှစ် စီမံခန့်ခွဲနိုင်ပါသည်။");
        return false;
      }
      openAccountSettingsModal();
      return true;
    },
    canManageAccounts: function () {
      return canManageAccounts(getSession());
    },
    canView: function (deptOverride) {
      return canViewDepartment(getSession(), deptOverride || getActiveDepartment());
    },
    canEdit: function (deptOverride) {
      return canEditOrAssign(getSession(), deptOverride || getActiveDepartment());
    },
    canDelete: function () {
      return canDeleteOrSystem(getSession());
    },
    guardAction: function (actionLabel, deptOverride) {
      const user = getSession();
      const targetDept = deptOverride || getActiveDepartment();
      const lowerLabel = (actionLabel || "").toLowerCase();

      if (lowerLabel.includes("account") || lowerLabel.includes("password")) {
        if (canManageAccounts(user)) return true;
        alert("Account Settings / Password Management လုပ်ဆောင်ခွင့်မှာ Management သာ ရှိပါသည်။");
        return false;
      }

      if (lowerLabel.includes("delete") || lowerLabel.includes("reset") || lowerLabel.includes("system")) {
        if (canDeleteOrSystem(user)) return true;
        alert("Delete / System Control လုပ်ဆောင်ခွင့်မှာ Management သာ ရှိပါသည်။");
        return false;
      }

      if (canEditOrAssign(user, targetDept)) return true;

      const reason =
        user?.role === "Staff"
          ? `Staff role သည် "${actionLabel || "Entry / Edit / Assign လုပ်ဆောင်ချက်"}" ပြုလုပ်ခွင့် မရှိပါ (View-only)။`
          : `"${targetDept}" ကို ပြင်ဆင်/Assign လုပ်ခွင့်မှာ ${targetDept} HOD သို့မဟုတ် Management သာ ရှိပါသည်။`;
      alert(reason);
      return false;
    }
  };

  function applyPermissionLocks(user) {
    const activeDept = getActiveDepartment();
    const allowEditAssign = canEditOrAssign(user, activeDept);
    const allowDeleteSystem = canDeleteOrSystem(user);
    const allowAccounts = canManageAccounts(user);

    if (!allowAccounts) {
      const acctOverlay = document.getElementById("portalAccountSettingsOverlay");
      if (acctOverlay) acctOverlay.remove();

      const acctBtn = document.getElementById("portalAcctSettingsBtn");
      if (acctBtn) {
        acctBtn.style.setProperty("display", "none", "important");
        acctBtn.disabled = true;
      }
    }

    if (!allowDeleteSystem) {
      const delCandidates = document.querySelectorAll("button, [role='button'], input[type='submit'], a.btn");
      delCandidates.forEach((el) => {
        if (el.dataset.portalAuthControl === "true" || el.closest("[data-portal-auth-control='true']")) {
          return;
        }
        const text = (el.innerText || el.value || el.title || el.getAttribute("aria-label") || "")
          .trim()
          .toLowerCase();
        const onclickStr = (el.getAttribute("onclick") || "").toLowerCase();

        const isDeleteOrSystem =
          text.includes("delete") ||
          text.includes("remove") ||
          text.includes("reset") ||
          text.includes("clear all") ||
          onclickStr.includes("del") ||
          onclickStr.includes("remove") ||
          onclickStr.includes("reset");

        if (isDeleteOrSystem) {
          el.style.display = "none";
          el.disabled = true;
          el.title = "Delete / System Control: Management only";
        }
      });
    }

    if (!allowEditAssign) {
      const candidates = document.querySelectorAll("button, [role='button'], input[type='submit']");
      candidates.forEach((el) => {
        if (el.dataset.portalAuthControl === "true" || el.closest("[data-portal-auth-control='true']")) {
          return;
        }

        const text = (el.innerText || el.value || el.title || el.getAttribute("aria-label") || "")
          .trim()
          .toLowerCase();
        const onclickStr = (el.getAttribute("onclick") || "").toLowerCase();

        const isDeptSwitchBtn = DEPARTMENTS.some((d) =>
          d.keywords.some((kw) => text === kw || text.includes(kw + " dashboard"))
        );
        if (isDeptSwitchBtn) return;

        const isRestrictedAction =
          text.includes("add") ||
          text.includes("entry") ||
          text.includes("assign") ||
          text.includes("create") ||
          text.includes("new") ||
          text.includes("edit") ||
          text.includes("update") ||
          text.includes("delete") ||
          text.includes("remove") ||
          text.includes("reset") ||
          text.includes("save") ||
          text.includes("pay") ||
          text.includes("payment") ||
          text.includes("paid") ||
          text.includes("approve") ||
          text.includes("invoice") ||
          text.includes("billing") ||
          text.includes("+") ||
          onclickStr.includes("add") ||
          onclickStr.includes("assign") ||
          onclickStr.includes("del") ||
          onclickStr.includes("edit") ||
          onclickStr.includes("reset") ||
          onclickStr.includes("pay");

        if (isRestrictedAction) {
          el.style.display = "none";
          el.disabled = true;
          el.title =
            user.role === "Staff"
              ? "Staff role: View only (No Entry / Edit / Task Assign permission)"
              : `Read-only on ${activeDept} (${user.department} HOD only)`;
        }
      });

      document.querySelectorAll("input, select, textarea").forEach((inp) => {
        if (inp.dataset.portalAuthControl === "true" || inp.closest("[data-portal-auth-control='true']")) {
          return;
        }
        if (inp.type === "search" || inp.classList.contains("search")) return;
        inp.disabled = true;
        inp.readOnly = true;
      });
    }
  }

  let isBarMinimized = false;

  function ensureSessionBarVisible(user) {
    let bar = document.getElementById("portalSessionBar");
    if (!bar) {
      renderSessionBar(user);
      bar = document.getElementById("portalSessionBar");
    }
    if (bar) {
      bar.style.setProperty("position", "fixed", "important");
      bar.style.setProperty("bottom", "12px", "important");
      bar.style.setProperty("left", "50%", "important");
      bar.style.setProperty("transform", "translateX(-50%)", "important");
      bar.style.setProperty("z-index", "2147483647", "important");
      bar.style.setProperty("display", "flex", "important");
      bar.style.setProperty("visibility", "visible", "important");
      bar.style.setProperty("opacity", "1", "important");
    }
  }

  function renderSessionBar(user) {
    const existing = document.getElementById("portalSessionBar");
    if (existing) existing.remove();

    const activeDept = getActiveDepartment();
    const canEditHere = canEditOrAssign(user, activeDept);
    const canDelHere = canDeleteOrSystem(user);

    const statusText = canDelHere
      ? "Full + Delete"
      : canEditHere
      ? "Entry/Edit/Assign"
      : "View Only";

    const bar = document.createElement("div");
    bar.id = "portalSessionBar";
    bar.dataset.portalAuthControl = "true";
    bar.style.cssText = [
      "position:fixed !important",
      "bottom:12px !important",
      "left:50% !important",
      "transform:translateX(-50%) !important",
      "z-index:2147483647 !important",
      "background:#0f172a",
      "color:#f8fafc",
      "padding:6px 12px",
      "border-radius:10px",
      "font-family:system-ui,-apple-system,sans-serif",
      "font-size:12px",
      "display:flex !important",
      "align-items:center",
      "gap:6px",
      "max-width:96vw",
      "box-shadow:0 8px 24px rgba(0,0,0,0.3)",
      "border:1px solid rgba(255,255,255,0.16)",
      "visibility:visible !important",
      "opacity:1 !important"
    ].join(";");

    if (isBarMinimized) {
      bar.innerHTML = `
        <span data-portal-auth-control="true" style="white-space:nowrap;">
          <strong>${activeDept}</strong> • ${user.role}
        </span>
        <button type="button" id="portalToggleBarBtn" data-portal-auth-control="true"
           style="background:#2563eb;color:#fff;border:none;padding:3px 8px;border-radius:6px;cursor:pointer;font-weight:700;white-space:nowrap;">
          Portal Menu
        </button>
      `;
      document.body.appendChild(bar);
      document.getElementById("portalToggleBarBtn").addEventListener("click", () => {
        isBarMinimized = false;
        renderSessionBar(user);
      });
      return;
    }

    const visibleDepts = DEPARTMENTS.filter((d) => canViewDepartment(user, d.key));
    const deptButtonsHtml = visibleDepts
      .map((d) => {
        const isCurrent = d.key === activeDept;
        return `
          <button type="button" data-dept-switch="${d.key}" data-portal-auth-control="true"
            style="border:none;padding:4px 8px;border-radius:6px;font-weight:700;cursor:pointer;white-space:nowrap;${
              isCurrent
                ? "background:#2563eb;color:#ffffff;"
                : "background:#1e293b;color:#cbd5e1;"
            }">
            ${d.label}
          </button>
        `;
      })
      .join("");

    const acctBtnHtml = canManageAccounts(user)
      ? `<button type="button" id="portalAcctSettingsBtn" title="Account Settings" data-portal-auth-control="true"
           style="background:#0284c7;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-weight:700;font-size:14px;line-height:1;white-space:nowrap;">
           ⚙
         </button>`
      : "";

    bar.innerHTML = `
      <span data-portal-auth-control="true" style="padding:0 4px;white-space:nowrap;">
        <strong>${user.name}</strong> <span style="opacity:0.85;">(${user.role} • ${statusText})</span>
      </span>
      ${deptButtonsHtml}
      ${acctBtnHtml}
      <button type="button" id="portalLogoutBtn" data-portal-auth-control="true"
         style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-weight:700;white-space:nowrap;">
        Logout
      </button>
      <button type="button" id="portalToggleBarBtn" data-portal-auth-control="true" title="Hide Bar"
         style="background:#334155;color:#fff;border:none;padding:4px 7px;border-radius:6px;cursor:pointer;font-weight:700;white-space:nowrap;">
        −
      </button>
    `;

    document.body.appendChild(bar);

    bar.querySelectorAll("[data-dept-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchToDepartment(btn.dataset.deptSwitch);
      });
    });

    const acctBtn = document.getElementById("portalAcctSettingsBtn");
    if (acctBtn) {
      acctBtn.addEventListener("click", () => {
        if (!canManageAccounts(getSession())) {
          alert("Account Settings ကို Management သာ ဖွင့်လှစ် စီမံခန့်ခွဲနိုင်ပါသည်။");
          return;
        }
        openAccountSettingsModal();
      });
    }

    document.getElementById("portalLogoutBtn").addEventListener("click", () => {
      clearSession();
      window.location.reload();
    });

    document.getElementById("portalToggleBarBtn").addEventListener("click", () => {
      isBarMinimized = true;
      renderSessionBar(user);
    });
  }

  function showLoginModal() {
    const existing = document.getElementById("portalLoginOverlay");
    if (existing) existing.remove();

    setDashboardContentHidden(true);

    const activeDept = getActiveDepartment();
    const overlay = document.createElement("div");
    overlay.id = "portalLoginOverlay";
    overlay.dataset.portalAuthControl = "true";
    overlay.style.cssText = [
      "position:fixed !important",
      "inset:0 !important",
      "z-index:2147483647 !important",
      "background:#0b1120",
      "display:flex !important",
      "align-items:center",
      "justify-content:center",
      "padding:16px",
      "font-family:system-ui,-apple-system,sans-serif",
      "visibility:visible !important",
      "opacity:1 !important"
    ].join(";");

    overlay.innerHTML = `
      <div data-portal-auth-control="true" style="width:100%;max-width:420px;background:#fff;color:#0f172a;border-radius:14px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
        <div style="font-size:12px;font-weight:700;color:#2563eb;text-transform:uppercase;margin-bottom:4px;">
          ${activeDept} • Administration / HR / Payment
        </div>
        <h2 style="margin:0 0 6px;font-size:20px;">Sign In</h2>
        <p style="margin:0 0 16px;font-size:13px;color:#475569;">
          Login ဝင်ပြီး Role အလိုက် ကြည့်ရှု/စီမံခန့်ခွဲပါ။
        </p>

        <form id="portalLoginForm" data-portal-auth-control="true" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Username</label>
            <input id="portalUsername" type="text" required placeholder="Username"
              style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" />
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Password</label>
            <input id="portalPassword" type="password" required placeholder="Password"
              style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" />
          </div>
          <div id="portalLoginError" style="display:none;color:#dc2626;font-size:12px;font-weight:600;"></div>
          <button type="submit" style="background:#0f172a;color:#fff;border:none;padding:10px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;">
            Sign In
          </button>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById("portalLoginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = document.getElementById("portalUsername").value.trim().toLowerCase();
      const p = document.getElementById("portalPassword").value;
      const errEl = document.getElementById("portalLoginError");

      const users = getUsers();
      const found = users.find((item) => item.username.toLowerCase() === u && item.password === p);
      if (!found) {
        errEl.textContent = "Username သို့မဟုတ် Password မှားယွင်းနေပါသည်။";
        errEl.style.display = "block";
        return;
      }

      if (found.active === false) {
        errEl.textContent = "ဤအကောင့် အသုံးပြုခွင့်ကို Management မှ ခေတ္တရပ်ဆိုင်းထားပါသည်။";
        errEl.style.display = "block";
        return;
      }

      setSession(found);
      overlay.remove();
      setDashboardContentHidden(false);
      if (enforceOwnDepartmentView(found)) {
        initAuthenticatedView(found);
      }
    });
  }

  let isUpdatingDom = false;

  function initAuthenticatedView(user) {
    const users = getUsers();
    const freshUser = users.find((u) => u.username.toLowerCase() === (user.username || "").toLowerCase());
    if (freshUser && freshUser.active === false) {
      clearSession();
      showLoginModal();
      return;
    }

    setDashboardContentHidden(false);
    if (!enforceOwnDepartmentView(user)) return;

    ensureSessionBarVisible(user);
    applySubTabRules(user);
    applyPermissionLocks(user);

    const observer = new MutationObserver(() => {
      if (isUpdatingDom) return;
      isUpdatingDom = true;
      try {
        ensureSessionBarVisible(user);
        applySubTabRules(user);
        applyPermissionLocks(user);
      } finally {
        isUpdatingDom = false;
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener("portal:global-updated", () => {
    applyGlobalAccountsIfAvailable();
    const curUser = getSession();
    if (!curUser) return;
    const users = getUsers();
    const match = users.find((u) => u.username.toLowerCase() === (curUser.username || "").toLowerCase());
    if (!match || match.active === false) {
      clearSession();
      showLoginModal();
      return;
    }
    setSession(match);
    renderSessionBar(match);
    applySubTabRules(match);
    applyPermissionLocks(match);
  });

  function startAuth() {
    const user = getSession();
    if (!user) {
      clearSession();
      showLoginModal();
    } else {
      initAuthenticatedView(user);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAuth);
  } else {
    startAuth();
  }
})();