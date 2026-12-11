(function () {
  var VALID_VIEWS = ["masuk", "keluar", "rekap", "pengaturan"];
  var STORAGE_KEY = "eparkir_pos_state_v1";
  var pendingConfirmCallback = null;

  window.getPosStore = function getPosStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return {
        activeTickets: Array.isArray(parsed.activeTickets) ? parsed.activeTickets : [],
        completedTickets: Array.isArray(parsed.completedTickets) ? parsed.completedTickets : [],
        settings: Object.assign(
          {
            appTitle: "E-PARKIR POS",
            buildingName: "Gedung / Area Parkir",
            streetAddress: "",
            footerNote: "Simpan tiket saat keluar",
            printerMode: "AUTO",
            paperWidth: "58",
            btFilter: "",
            graceMinutes: 10,
            autoCut: false,
            lostFee: 10000,
            rateMotor: 3000,
            rateMobil: 5000,
            members: ""
          },
          parsed.settings || {}
        )
      };
    } catch (_) {
      return {
        activeTickets: [],
        completedTickets: [],
        settings: {
          appTitle: "E-PARKIR POS",
          buildingName: "Gedung / Area Parkir",
          streetAddress: "",
          footerNote: "Simpan tiket saat keluar",
          printerMode: "AUTO",
          paperWidth: "58",
          btFilter: "",
          graceMinutes: 10,
          autoCut: false,
          lostFee: 10000,
          rateMotor: 3000,
          rateMobil: 5000,
          members: ""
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

  window.posToast = function posToast(msg) {
    var el = document.getElementById("posToastBanner");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.remove("hidden");
    clearTimeout(window.__posToastTimer);
    window.__posToastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2400);
  };

  window.closePosDialog = function closePosDialog(event) {
    if (event && event.target && event.target.id !== "posDialogModal") return;
    var modal = document.getElementById("posDialogModal");
    if (modal) modal.classList.add("hidden");
    if (typeof pendingConfirmCallback === "function") {
      var cb = pendingConfirmCallback;
      pendingConfirmCallback = null;
      cb(false);
    } else {
      pendingConfirmCallback = null;
    }
  };

  window.copyPosDialogCode = function copyPosDialogCode() {
    var codeEl = document.getElementById("posDialogCode");
    var text = codeEl ? codeEl.textContent || "" : "";
    if (!text) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        window.posToast("Teks disalin ke clipboard");
      }).catch(function () {
        window.posToast("Gagal menyalin otomatis");
      });
    } else {
      window.posToast("Salin manual dari kotak teks");
    }
  };

  window.posAlert = function posAlert(optionsOrMessage, detailCode, titleText) {
    var opts = typeof optionsOrMessage === "object" && optionsOrMessage !== null
      ? optionsOrMessage
      : {
          title: titleText || "E-Parkir POS",
          message: String(optionsOrMessage || ""),
          code: detailCode || ""
        };

    pendingConfirmCallback = null;
    var modal = document.getElementById("posDialogModal");
    var titleEl = document.getElementById("posDialogTitle");
    var msgEl = document.getElementById("posDialogMessage");
    var codeEl = document.getElementById("posDialogCode");
    var copyBtn = document.getElementById("posDialogCopyBtn");
    var cancelBtn = document.getElementById("posDialogCancelBtn");
    var okBtn = document.getElementById("posDialogOkBtn");

    if (!modal || !okBtn) {
      window.posToast(opts.message || "");
      return;
    }

    if (titleEl) titleEl.textContent = opts.title || "E-Parkir POS";
    if (msgEl) msgEl.textContent = opts.message || "";
    if (codeEl) {
      if (opts.code) {
        codeEl.textContent = opts.code;
        codeEl.classList.remove("hidden");
      } else {
        codeEl.textContent = "";
        codeEl.classList.add("hidden");
      }
    }
    if (copyBtn) copyBtn.classList.toggle("hidden", !opts.code);
    if (cancelBtn) cancelBtn.classList.add("hidden");
    okBtn.textContent = "OK";
    okBtn.className = "btn btn-primary btn-sm";
    okBtn.onclick = function () {
      modal.classList.add("hidden");
    };
    modal.classList.remove("hidden");
  };

  window.posConfirm = function posConfirm(message, onConfirm, titleText) {
    var modal = document.getElementById("posDialogModal");
    var titleEl = document.getElementById("posDialogTitle");
    var msgEl = document.getElementById("posDialogMessage");
    var codeEl = document.getElementById("posDialogCode");
    var copyBtn = document.getElementById("posDialogCopyBtn");
    var cancelBtn = document.getElementById("posDialogCancelBtn");
    var okBtn = document.getElementById("posDialogOkBtn");

    if (!modal || !okBtn) {
      if (typeof onConfirm === "function") onConfirm(true);
      return;
    }

    pendingConfirmCallback = typeof onConfirm === "function" ? onConfirm : null;

    if (titleEl) titleEl.textContent = titleText || "Konfirmasi";
    if (msgEl) msgEl.textContent = String(message || "");
    if (codeEl) {
      codeEl.textContent = "";
      codeEl.classList.add("hidden");
    }
    if (copyBtn) copyBtn.classList.add("hidden");
    if (cancelBtn) {
      cancelBtn.textContent = "Batal";
      cancelBtn.classList.remove("hidden");
      cancelBtn.onclick = function () {
        modal.classList.add("hidden");
        var cb = pendingConfirmCallback;
        pendingConfirmCallback = null;
        if (cb) cb(false);
      };
    }
    okBtn.textContent = "Lanjutkan";
    okBtn.className = "btn btn-danger btn-sm";
    okBtn.onclick = function () {
      modal.classList.add("hidden");
      var cb = pendingConfirmCallback;
      pendingConfirmCallback = null;
      if (cb) cb(true);
    };
    modal.classList.remove("hidden");
  };

  window.alert = function (msg) {
    window.posAlert(msg);
  };

  window.buildReceiptText = function buildReceiptText(titleLabel) {
    var store = window.getPosStore();
    var s = store.settings;
    var lines = [
      s.appTitle || "E-PARKIR POS",
      s.buildingName || "Gedung / Area Parkir"
    ];
    if (s.streetAddress) lines.push(s.streetAddress);
    lines.push("--------------------------------");
    lines.push(titleLabel || "TEST CETAK STRUK PARKIR");
    lines.push("Waktu: " + new Date().toLocaleString("id-ID"));
    lines.push("Mode: " + (s.printerMode || "AUTO") + " | Kertas: " + (s.paperWidth || "58") + "mm");
    lines.push("--------------------------------");
    lines.push(s.footerNote || "Simpan tiket saat keluar");
    return lines.join("\n");
  };

  window.sendTextToPrinter = function sendTextToPrinter(text) {
    var payload = text || window.buildReceiptText();
    var previewEl = document.getElementById("previewText");
    if (previewEl) previewEl.textContent = payload;

    if (window.AndroidPrinter && typeof window.AndroidPrinter.printText === "function") {
      try {
        window.AndroidPrinter.printText(payload);
        return;
      } catch (_) {}
    }

    if (typeof window.print === "function") {
      try {
        window.print();
        return;
      } catch (_) {}
    }

    window.posAlert({
      title: "Struk Parkir",
      message: "Pratinjau teks struk untuk dicetak:",
      code: payload
    });
  };

  window.testPrint = function testPrint() {
    window.sendTextToPrinter(window.buildReceiptText("TEST CETAK STRUK PARKIR"));
  };

  window.openPreviewModal = function openPreviewModal(customText) {
    var modal = document.getElementById("previewModal");
    var previewEl = document.getElementById("previewText");
    if (previewEl) {
      previewEl.textContent = customText || window.buildReceiptText("PREVIEW STRUK PARKIR");
    }
    if (modal) modal.classList.remove("hidden");
  };

  window.closePreviewModal = function closePreviewModal(event) {
    if (event && event.target && event.target.id !== "previewModal") return;
    var modal = document.getElementById("previewModal");
    if (modal) modal.classList.add("hidden");
  };

  window.sendCurrentPreviewToPrinter = function sendCurrentPreviewToPrinter() {
    var text = document.getElementById("previewText")?.textContent || window.buildReceiptText();
    window.sendTextToPrinter(text);
  };

  window.refreshAllPosTabs = function refreshAllPosTabs() {
    if (typeof window.renderTabMasuk === "function") window.renderTabMasuk();
    if (typeof window.renderTabKeluar === "function") window.renderTabKeluar();
    if (typeof window.renderTabRekap === "function") window.renderTabRekap();
    if (typeof window.renderTabSetting === "function") window.renderTabSetting();
  };

  window.switchView = function switchView(viewName) {
    var target = String(viewName || "masuk").toLowerCase();
    if (VALID_VIEWS.indexOf(target) === -1) target = "masuk";

    VALID_VIEWS.forEach(function (v) {
      var panel = document.getElementById("view-" + v);
      if (panel) panel.classList.toggle("hidden", v !== target);

      var btn = document.getElementById("nav-" + v);
      if (btn) btn.classList.toggle("active", v === target);
    });

    window.refreshAllPosTabs();
  };

  window.toggleTheme = function toggleTheme() {
    var isDark = document.body.classList.toggle("theme-dark");
    document.body.classList.toggle("theme-light", !isDark);
    var btn = document.getElementById("themeBtn");
    if (btn) btn.textContent = isDark ? "Terang" : "Gelap";
  };

  function bindNavDelegationOnce() {
    if (window.__posNavDelegationBound) return;
    window.__posNavDelegationBound = true;

    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pos-tab]");
      if (!btn) return;
      e.preventDefault();
      window.switchView(btn.getAttribute("data-pos-tab"));
    });
  }

  function startClockOnce() {
    if (window.__posClockBound) return;
    window.__posClockBound = true;
    function renderClock() {
      var el = document.getElementById("clockDisplay");
      if (el) el.textContent = new Date().toLocaleTimeString("id-ID");
    }
    renderClock();
    setInterval(renderClock, 1000);
  }

  window.initPosOnce = function initPosOnce() {
    bindNavDelegationOnce();
    startClockOnce();

    [window.initTabMasuk, window.initTabKeluar, window.initTabRekap, window.initTabSetting].forEach(function (fn) {
      if (typeof fn === "function") {
        try {
          fn();
        } catch (err) {
          console.error("Error init tab:", err);
        }
      }
    });

    window.switchView("masuk");
  };

  document.addEventListener("DOMContentLoaded", function () {
    bindNavDelegationOnce();
    startClockOnce();
    window.switchView("masuk");
  });
})();
