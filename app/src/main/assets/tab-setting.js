(function () {
  window.renderTabSetting = function renderTabSetting() {
    var store = window.getPosStore();
    var s = store.settings;

    var buildingInput = document.getElementById("set-building-name");
    var areaInput = document.getElementById("set-area-name");
    var streetInput = document.getElementById("set-street-address");
    var motorInput = document.getElementById("set-rate-motor");
    var mobilInput = document.getElementById("set-rate-mobil");

    if (buildingInput && document.activeElement !== buildingInput) buildingInput.value = s.buildingName || "";
    if (areaInput && document.activeElement !== areaInput) areaInput.value = s.areaName || "";
    if (streetInput && document.activeElement !== streetInput) streetInput.value = s.streetAddress || "";
    if (motorInput && document.activeElement !== motorInput) motorInput.value = String(s.rateMotor || 3000);
    if (mobilInput && document.activeElement !== mobilInput) mobilInput.value = String(s.rateMobil || 5000);
  };

  window.initTabSetting = function initTabSetting() {
    if (window.__tabSettingBound) return;
    window.__tabSettingBound = true;

    var form = document.getElementById("pos-setting-form") || document.getElementById("setting-form");
    var printBtn = document.getElementById("setting-test-print-btn");

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var store = window.getPosStore();
        store.settings.buildingName = (document.getElementById("set-building-name")?.value || "").trim() || "E-PARKIR POS";
        store.settings.areaName = (document.getElementById("set-area-name")?.value || "").trim() || "Gedung / Area Parkir";
        store.settings.streetAddress = (document.getElementById("set-street-address")?.value || "").trim();
        store.settings.rateMotor = Number(document.getElementById("set-rate-motor")?.value) || 3000;
        store.settings.rateMobil = Number(document.getElementById("set-rate-mobil")?.value) || 5000;

        window.savePosStore(store);
        window.refreshAllPosTabs();
        alert("Pengaturan POS berhasil disimpan.");
      });
    }

    if (printBtn) {
      printBtn.addEventListener("click", function (e) {
        e.preventDefault();
        window.triggerPosPrint();
      });
    }

    window.renderTabSetting();
  };
})();
