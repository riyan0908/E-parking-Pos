(function () {
  function showMasukAlert(title, message) {
    if (typeof window.posAlert === "function") {
      window.posAlert({
        title: title || "E-Parkir POS",
        message: String(message || "")
      });
    } else {
      alert(String(message || ""));
    }
  }

  function showMasukToast(message) {
    if (typeof window.posToast === "function") {
      window.posToast(String(message || ""));
    } else if (typeof window.posAlert === "function") {
      window.posAlert(String(message || ""));
    } else {
      alert(String(message || ""));
    }
  }

  function isMemberPlate(plate, membersCsv) {
    if (!plate || !membersCsv) return false;
    var cleanTarget = String(plate).replace(/\s+/g, "").toUpperCase();
    var list = String(membersCsv).split(",");
    for (var i = 0; i < list.length; i++) {
      var cleanItem = String(list[i] || "").trim().replace(/\s+/g, "").toUpperCase();
      if (cleanItem && cleanItem === cleanTarget) return true;
    }
    return false;
  }

  window.toggleEntryTimeInput = function toggleEntryTimeInput() {
    var mode = document.getElementById("inTimeMode")?.value || "auto";
    var box = document.getElementById("inManualBox");
    if (box) box.classList.toggle("hidden", mode !== "manual");
  };

  window.handleTicketIn = function handleTicketIn() {
    var plate = (document.getElementById("inPlate")?.value || "").trim().toUpperCase();
    if (!plate) {
      showMasukAlert("Plat Wajib Diisi", "Nomor polisi / plat kendaraan wajib diisi sebelum menyimpan tiket.");
      return;
    }

    var vehicleType = document.getElementById("inType")?.value || "MOBIL";
    var mode = document.getElementById("inTimeMode")?.value || "auto";
    var manualDt = document.getElementById("inManualDt")?.value || "";
    var note = (document.getElementById("inNote")?.value || "").trim();

    if (mode === "manual" && !manualDt) {
      showMasukAlert("Waktu Manual Kosong", "Pilih tanggal dan jam masuk manual terlebih dahulu.");
      return;
    }

    var entryAt = mode === "manual" && manualDt ? new Date(manualDt).getTime() : Date.now();
    if (!entryAt || Number.isNaN(entryAt)) entryAt = Date.now();

    var store = window.getPosStore();
    var alreadyActive = store.activeTickets.some(function (t) {
      return String(t.plate || "").trim().toUpperCase() === plate;
    });

    if (alreadyActive) {
      showMasukAlert(
        "Plat Masih Aktif",
        "Kendaraan dengan plat " + plate + " sudah tercatat sedang parkir dan belum keluar."
      );
      return;
    }

    var memberFlag = isMemberPlate(plate, store.settings?.members || "");
    var ticket = {
      id: "PKR-" + Date.now(),
      plate: plate,
      vehicleType: vehicleType,
      entryMode: mode,
      isMember: memberFlag,
      note: note,
      entryAt: entryAt
    };

    store.activeTickets.push(ticket);
    window.savePosStore(store);

    var plateEl = document.getElementById("inPlate");
    var noteEl = document.getElementById("inNote");
    var modeEl = document.getElementById("inTimeMode");
    var manualEl = document.getElementById("inManualDt");
    if (plateEl) plateEl.value = "";
    if (noteEl) noteEl.value = "";
    if (modeEl) modeEl.value = "auto";
    if (manualEl) manualEl.value = "";
    window.toggleEntryTimeInput();

    window.refreshAllPosTabs();
    showMasukToast("Tiket masuk tersimpan: " + plate + (memberFlag ? " (Member)" : ""));
  };

  window.renderTabMasuk = function renderTabMasuk() {
    var typeSel = document.getElementById("inType");
    if (typeSel && typeSel.options.length === 0) {
      typeSel.innerHTML = '<option value="MOTOR">Motor</option><option value="MOBIL">Mobil</option>';
    }
    window.toggleEntryTimeInput();
  };

  window.initTabMasuk = function initTabMasuk() {
    if (window.__tabMasukBound) return;
    window.__tabMasukBound = true;
    window.renderTabMasuk();
  };
})();
