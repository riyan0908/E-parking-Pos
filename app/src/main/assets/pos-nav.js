(function () {
  var VALID_TABS = ["masuk", "keluar", "rekap", "setting"];
  var STORAGE_KEY = "eparkir_pos_state_v1";

  window.getPosStore = function getPosStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return {
        activeTickets: Array.isArray(parsed.activeTickets) ? parsed.activeTickets : [],
        completedTickets: Array.isArray(parsed.completedTickets) ? parsed.completedTickets : [],
        settings: Object.assign(
          {
            buildingName: "E-PARKIR POS",
            areaName: "Gedung / Area Parkir",
            streetAddress: "",
            rateMotor: 3000,
            rateMobil: 5000
          },
          parsed.settings || {}
        )
      };
    } catch (_) {
      return {
        activeTickets: [],
        completedTickets: [],
        settings: {
          buildingName: "E-PARKIR POS",
          areaName: "Gedung / Area Parkir",
          streetAddress: "",
          rateMotor: 3000,
          rateMobil: 5000
        }
      };
    }
  };

  window.savePosStore = function savePosStore(nextStore) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
    } catch (_) {}
  };

  window.formatRupiah = function formatRupiah(num) {
    var val = Number(num) || 0;
    return "Rp " + val.toLocaleString("id-ID");
  };

  window.refreshAllPosTabs = function refreshAllPosTabs() {
    if (typeof window.renderTabMasuk === "function") window.renderTabMasuk();
    if (typeof window.renderTabKeluar === "function") window.renderTabKeluar();
    if (typeof window.renderTabRekap === "function") window.renderTabRekap();
    if (typeof window.renderTabSetting === "function") window.renderTabSetting();
  };

  window.switchPosTab = function switchPosTab(tabName) {
    var target = String(tabName || "masuk").toLowerCase();
    if (VALID_TABS.indexOf(target) === -1) target = "masuk";

    document.querySelectorAll("[data-pos-panel]").forEach(function (panel) {
      var panelKey = String(panel.getAttribute("data-pos-panel") || "").toLowerCase();
      panel.classList.toggle("hidden", panelKey !== target);
    });

    document.querySelectorAll("[data-pos-tab]").forEach(function (btn) {
      var btnKey = String(btn.getAttribute("data-pos-tab") || "").toLowerCase();
      var isActive = btnKey === target;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    window.refreshAllPosTabs();
  };

  window.triggerPosPrint = function triggerPosPrint(receiptText) {
    var store = window.getPosStore();
    var line1 = store.settings.buildingName || "E-PARKIR POS";
    var line2 = store.settings.areaName || "Gedung / Area Parkir";
    var line3 = store.settings.streetAddress || "";
    var bodyText =
      receiptText ||
      (line1 +
        "\n" +
        line2 +
        (line3 ? "\n" + line3 : "") +
        "\n------------------------------\nTEST CETAK STRUK PARKIR\nWaktu: " +
        new Date().toLocaleString("id-ID"));

    if (window.AndroidPrinter && typeof window.AndroidPrinter.printText === "function") {
      try {
        window.AndroidPrinter.printText(bodyText);
        return;
      } catch (_) {}
    }

    if (typeof window.print === "function") {
      try {
        window.print();
        return;
      } catch (_) {}
    }

    alert(bodyText);
  };

  function bindBottomNavOnce() {
    if (window.__posBottomNavBound) return;
    window.__posBottomNavBound = true;

    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pos-tab]");
      if (!btn) return;
      e.preventDefault();
      window.switchPosTab(btn.getAttribute("data-pos-tab"));
    });

    var testPrintBtn = document.getElementById("test-print-btn") || document.querySelector("[data-action='test-print']");
    if (testPrintBtn && !testPrintBtn.dataset.posBound) {
      testPrintBtn.dataset.posBound = "1";
      testPrintBtn.addEventListener("click", function (e) {
        e.preventDefault();
        window.triggerPosPrint();
      });
    }
  }

  window.initPosOnce = function initPosOnce() {
    bindBottomNavOnce();

    var initializers = [
      window.initTabMasuk,
      window.initTabKeluar,
      window.initTabRekap,
      window.initTabSetting
    ];

    initializers.forEach(function (fn) {
      if (typeof fn === "function") {
        try {
          fn();
        } catch (err) {
          console.error("Error inisialisasi tab POS:", err);
        }
      }
    });

    var activeBtn = document.querySelector("[data-pos-tab].active");
    var currentTab = activeBtn ? activeBtn.getAttribute("data-pos-tab") : "masuk";
    window.switchPosTab(currentTab || "masuk");
  };

  document.addEventListener("DOMContentLoaded", function () {
    bindBottomNavOnce();
    window.switchPosTab("masuk");
  });
})();
