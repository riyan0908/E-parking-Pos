(function () {
  window.toggleEntryTimeInput = function toggleEntryTimeInput() {
    var mode = document.getElementById("inTimeMode")?.value || "auto";
    var box = document.getElementById("inManualBox");
    if (box) box.classList.toggle("hidden", mode !== "manual");
  };

  window.handleTicketIn = function handleTicketIn() {
    var plate = (document.getElementById("inPlate")?.value || "").trim().toUpperCase();
    if (!plate) {
      alert("Nomor polisi / plat wajib diisi.");
      return;
    }

    var vehicleType = document.getElementById("inType")?.value || "MOBIL";
    var mode = document.getElementById("inTimeMode")?.value || "auto";
    var manualDt = document.getElementById("inManualDt")?.value || "";
    var note = (document.getElementById("inNote")?.value || "").trim();

    var entryAt = mode === "manual" && manualDt ? new Date(manualDt).getTime() : Date.now();
    if (!entryAt || Number.isNaN(entryAt)) entryAt = Date.now();

    var store = window.getPosStore();
    var ticket = {
      id: "PKR-" + Date.now(),
      plate: plate,
      vehicleType: vehicleType,
      entryMode: mode,
      note: note,
      entryAt: entryAt
    };

    store.activeTickets.push(ticket);
    window.savePosStore(store);

    var plateEl = document.getElementById("inPlate");
    var noteEl = document.getElementById("inNote");
    if (plateEl) plateEl.value = "";
    if (noteEl) noteEl.value = "";

    window.refreshAllPosTabs();
    alert("Tiket masuk tersimpan: " + plate);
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
