(function () {
  function ensureTariffEditor() {
    var container = document.getElementById("tariffEditor");
    if (!container) return;

    if (!document.getElementById("cfgRateMotor")) {
      container.innerHTML =
        '<div class="grid-2">' +
          '<div class="field">' +
            '<label for="cfgRateMotor">Tarif Motor / Jam (Rp)</label>' +
            '<input id="cfgRateMotor" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
          '</div>' +
          '<div class="field">' +
            '<label for="cfgRateMobil">Tarif Mobil / Jam (Rp)</label>' +
            '<input id="cfgRateMobil" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
          '</div>' +
        '</div>';
    }
  }

  window.saveSettingsFromForm = function saveSettingsFromForm(showAlert) {
    ensureTariffEditor();
    var store = window.getPosStore();
    var s = store.settings;

    s.appTitle = (document.getElementById("cfgAppTitle")?.value || "").trim() || "E-PARKIR POS";
    s.buildingName = (document.getElementById("cfgBuildingName")?.value || "").trim() || "Gedung / Area Parkir";
    s.streetAddress = (document.getElementById("cfgStreetAddress")?.value || "").trim();
    s.footerNote = (document.getElementById("cfgFooterNote")?.value || "").trim() || "Simpan tiket saat keluar";
    s.printerMode = document.getElementById("cfgPrinterMode")?.value || "AUTO";
    s.paperWidth = document.getElementById("cfgPaperWidth")?.value || "58";
    s.btFilter = (document.getElementById("cfgBtFilter")?.value || "").trim();
    s.graceMinutes = Number(document.getElementById("cfgGraceMinutes")?.value) || 0;
    s.autoCut = Boolean(document.getElementById("cfgAutoCut")?.checked);
    s.lostFee = Number(document.getElementById("cfgLostFee")?.value) || 10000;
    s.rateMotor = Math.max(0, Number(document.getElementById("cfgRateMotor")?.value) || 0);
    s.rateMobil = Math.max(0, Number(document.getElementById("cfgRateMobil")?.value) || 0);
    s.members = (document.getElementById("cfgMembers")?.value || "").trim();

    window.savePosStore(store);

    var brandEl = document.getElementById("headerBrandTitle");
    var locEl = document.getElementById("headerLocationSub");
    if (brandEl) brandEl.textContent = s.appTitle;
    if (locEl) locEl.textContent = s.buildingName;

    window.refreshAllPosTabs();
    if (showAlert) alert("Pengaturan POS berhasil disimpan.");
  };

  window.renderTabSetting = function renderTabSetting() {
    ensureTariffEditor();
    var s = window.getPosStore().settings;

    var map = [
      ["cfgAppTitle", s.appTitle || ""],
      ["cfgBuildingName", s.buildingName || ""],
      ["cfgStreetAddress", s.streetAddress || ""],
      ["cfgFooterNote", s.footerNote || ""],
      ["cfgPrinterMode", s.printerMode || "AUTO"],
      ["cfgPaperWidth", s.paperWidth || "58"],
      ["cfgBtFilter", s.btFilter || ""],
      ["cfgGraceMinutes", String(s.graceMinutes ?? 10)],
      ["cfgLostFee", String(s.lostFee ?? 10000)],
      ["cfgRateMotor", String(s.rateMotor ?? 3000)],
      ["cfgRateMobil", String(s.rateMobil ?? 5000)],
      ["cfgMembers", s.members || ""]
    ];

    map.forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el && document.activeElement !== el) {
        el.value = pair[1];
      }
    });

    var cutEl = document.getElementById("cfgAutoCut");
    if (cutEl) cutEl.checked = Boolean(s.autoCut);

    var brandEl = document.getElementById("headerBrandTitle");
    var locEl = document.getElementById("headerLocationSub");
    if (brandEl) brandEl.textContent = s.appTitle || "E-PARKIR POS";
    if (locEl) locEl.textContent = s.buildingName || "Gedung / Area Parkir";
  };

  window.initTabSetting = function initTabSetting() {
    if (window.__tabSettingBound) return;
    window.__tabSettingBound = true;
    window.renderTabSetting();
  };
})();
