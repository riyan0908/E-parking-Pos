(function () {
  window.saveSettingsFromForm = function saveSettingsFromForm(showAlert) {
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
