(function () {
  function showSettingNotice(title, message, asToast) {
    if (asToast && typeof window.posToast === "function") {
      window.posToast(String(message || ""));
      return;
    }
    if (typeof window.posAlert === "function") {
      window.posAlert({
        title: title || "Pengaturan POS",
        message: String(message || "")
      });
      return;
    }
    alert(String(message || ""));
  }

  function ensureTariffEditor() {
    var container = document.getElementById("tariffEditor");
    if (!container) return;

    if (!document.getElementById("cfgLostNote")) {
      var lostInput = document.getElementById("cfgLostFee");
      if (lostInput && lostInput.parentElement && !document.getElementById("cfgLostNoteField")) {
        var noteField = document.createElement("div");
        noteField.id = "cfgLostNoteField";
        noteField.className = "field";
        noteField.innerHTML =
          '<label for="cfgLostNote">Keterangan Denda Tiket Hilang</label>' +
          '<input id="cfgLostNote" type="text" placeholder="Contoh: Wajib KTP / STNK asli & bayar denda" class="input" onchange="saveSettingsFromForm()" />';
        lostInput.parentElement.insertAdjacentElement("afterend", noteField);
      }
    }

    if (!document.getElementById("cfgMotorFirstRate")) {
      container.innerHTML =
        '<div class="grid-2">' +
          '<div class="field">' +
            '<label for="cfgMotorFirstRate">Tarif Awal Motor (Rp)</label>' +
            '<input id="cfgMotorFirstRate" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
          '</div>' +
          '<div class="field">' +
            '<label for="cfgMotorNextRate">Tarif Jam Berikutnya Motor (Rp)</label>' +
            '<input id="cfgMotorNextRate" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
          '</div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field">' +
            '<label for="cfgCarFirstRate">Tarif Awal Mobil (Rp)</label>' +
            '<input id="cfgCarFirstRate" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
          '</div>' +
          '<div class="field">' +
            '<label for="cfgCarNextRate">Tarif Jam Berikutnya Mobil (Rp)</label>' +
            '<input id="cfgCarNextRate" type="number" min="0" step="500" class="input mono" onchange="saveSettingsFromForm()" />' +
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
    s.graceMinutes = Math.max(0, Number(document.getElementById("cfgGraceMinutes")?.value) || 0);
    s.autoCut = Boolean(document.getElementById("cfgAutoCut")?.checked);
    s.lostFee = Math.max(0, Number(document.getElementById("cfgLostFee")?.value) || 0);
    s.lostNote = (document.getElementById("cfgLostNote")?.value || "").trim();

    var motorFirst = Math.max(0, Number(document.getElementById("cfgMotorFirstRate")?.value) || 0);
    var motorNext = Math.max(0, Number(document.getElementById("cfgMotorNextRate")?.value) || 0);
    var carFirst = Math.max(0, Number(document.getElementById("cfgCarFirstRate")?.value) || 0);
    var carNext = Math.max(0, Number(document.getElementById("cfgCarNextRate")?.value) || 0);

    s.motorFirstRate = motorFirst;
    s.motorNextRate = motorNext;
    s.carFirstRate = carFirst;
    s.carNextRate = carNext;
    s.rateMotor = motorFirst;
    s.rateMobil = carFirst;

    s.members = (document.getElementById("cfgMembers")?.value || "").trim();

    window.savePosStore(store);

    var brandEl = document.getElementById("headerBrandTitle");
    var locEl = document.getElementById("headerLocationSub");
    if (brandEl) brandEl.textContent = s.appTitle;
    if (locEl) locEl.textContent = s.buildingName;

    window.refreshAllPosTabs();
    if (showAlert) {
      showSettingNotice("Pengaturan Tersimpan", "Pengaturan POS & tarif gedung berhasil disimpan.", true);
    }
  };

  window.renderTabSetting = function renderTabSetting() {
    ensureTariffEditor();
    var s = window.getPosStore().settings;

    var defaultMotorFirst = s.motorFirstRate ?? s.rateMotor ?? 3000;
    var defaultMotorNext = s.motorNextRate ?? s.rateMotor ?? 2000;
    var defaultCarFirst = s.carFirstRate ?? s.rateMobil ?? 5000;
    var defaultCarNext = s.carNextRate ?? s.rateMobil ?? 3000;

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
      ["cfgLostNote", s.lostNote || ""],
      ["cfgMotorFirstRate", String(defaultMotorFirst)],
      ["cfgMotorNextRate", String(defaultMotorNext)],
      ["cfgCarFirstRate", String(defaultCarFirst)],
      ["cfgCarNextRate", String(defaultCarNext)],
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
