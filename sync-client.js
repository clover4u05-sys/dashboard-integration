(function () {
  var QUEUE_KEY = "org_portal_pending_sync_v1";
  var CACHE_KEY = "org_portal_global_cache_v1";
  var isSyncing = false;

  // Railway URL ကို ကိုယ့် App URL နဲ့ အစားထိုးပါ (Local စမ်းရင် http://localhost:3000)
  var API_BASE = window.location.origin;

  function getQueue() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }

  function saveQueue(q) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    } catch (e) {}
  }

  function getCachedStore() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || '{"departments":{"Administration":[],"HR":[],"Payment":[]}}');
    } catch (e) {
      return { departments: { Administration: [], HR: [], Payment: [] } };
    }
  }

  function saveCachedStore(store) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function renderSyncBadge() {
    var old = document.getElementById("portalSyncBadge");
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var qLen = getQueue().length;
    var online = navigator.onLine;

    var badge = document.createElement("div");
    badge.id = "portalSyncBadge";
    badge.setAttribute("data-portal-ui", "1");
    badge.style.cssText =
      "position:fixed;bottom:14px;left:14px;z-index:2147483647;" +
      "background:" + (online ? "#065f46" : "#7f1d1d") + ";color:#fff;" +
      "padding:6px 10px;border-radius:9px;font-family:system-ui,sans-serif;font-size:11px;font-weight:700;" +
      "box-shadow:0 6px 18px rgba(0,0,0,0.3);cursor:pointer;";

    badge.innerText = (online ? "Online • Global Sync" : "Offline • Local Queue") + (qLen > 0 ? " (" + qLen + ")" : "");
    badge.onclick = function () {
      flushQueue();
    };
    document.body.appendChild(badge);
  }

  function queueChange(payload) {
    var q = getQueue();
    q.push({
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      payload: payload
    });
    saveQueue(q);

    // Local cache ထဲမှာလည်း ချက်ချင်း update လုပ်ထားခြင်း
    var cache = getCachedStore();
    var dept = payload.department || "Administration";
    if (!cache.departments[dept]) cache.departments[dept] = [];

    if (Array.isArray(payload.records)) {
      cache.departments[dept] = payload.records;
    } else if (payload.record && payload.record.id) {
      var list = cache.departments[dept];
      var idx = list.findIndex(function (x) {
        return String(x.id) === String(payload.record.id);
      });
      if (payload.operation === "delete") {
        cache.departments[dept] = list.filter(function (x) {
          return String(x.id) !== String(payload.record.id);
        });
      } else if (idx !== -1) {
        list[idx] = payload.record;
      } else {
        list.push(payload.record);
      }
    }
    saveCachedStore(cache);
    renderSyncBadge();

    if (navigator.onLine) {
      flushQueue();
    }
  }

  function flushQueue() {
    if (isSyncing || !navigator.onLine) {
      renderSyncBadge();
      return;
    }
    var q = getQueue();
    if (!q.length) {
      renderSyncBadge();
      return;
    }

    isSyncing = true;
    var item = q[0];

    fetch(API_BASE + "/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.payload)
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Sync failed");
        return res.json();
      })
      .then(function () {
        var nextQ = getQueue().slice(1);
        saveQueue(nextQ);
        isSyncing = false;
        renderSyncBadge();
        flushQueue();
      })
      .catch(function () {
        isSyncing = false;
        renderSyncBadge();
      });
  }

  function pullGlobalData() {
    if (!navigator.onLine) return Promise.resolve(getCachedStore());
    return fetch(API_BASE + "/api/data")
      .then(function (res) {
        if (!res.ok) throw new Error("Fetch failed");
        return res.json();
      })
      .then(function (data) {
        if (data && data.departments) {
          saveCachedStore(data);
        }
        return getCachedStore();
      })
      .catch(function () {
        return getCachedStore();
      });
  }

  window.PortalSync = {
    saveRecord: function (department, record, operation) {
      queueChange({
        department: department,
        record: record,
        operation: operation || "upsert"
      });
    },
    saveDepartmentRecords: function (department, records) {
      queueChange({
        department: department,
        records: records
      });
    },
    getLocalData: function (department) {
      var store = getCachedStore();
      return department ? (store.departments[department] || []) : store.departments;
    },
    syncNow: flushQueue,
    pullGlobalData: pullGlobalData
  };

  window.addEventListener("online", function () {
    renderSyncBadge();
    flushQueue();
    pullGlobalData();
  });

  window.addEventListener("offline", function () {
    renderSyncBadge();
  });

  document.addEventListener("DOMContentLoaded", function () {
    renderSyncBadge();
    flushQueue();
    pullGlobalData();
  });
})();