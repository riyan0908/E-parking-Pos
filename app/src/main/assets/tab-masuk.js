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

  function openEntryTicketPopup(ticket, memberFlag) {
    var ticketPayload = {
      code: ticket.code || ticket.id,
      plate: ticket.plate,
      type: ticket.vehicleType || ticket.type || "MOBIL",
      isMember: Boolean(memberFlag),
      note: ticket.note || "",
      entryMs: ticket.entryAt || ticket.entryMs || Date.now()
    };

    var receiptText = typeof window.buildEntryTicketText === "function"
      ? window.buildEntryTicketText(ticketPayload, memberFlag)
      : [
          "TIKET MASUK KENDARAAN",
          "No. Tiket : " + ticketPayload.code,
          "Plat No.  : " + ticketPayload.plate + (memberFlag ? " [MEMBER]" : ""),
          "Kendaraan : " + ticketPayload.type,
          "Masuk     : " + new Date(ticketPayload.entryMs).toLocaleString("id-ID"),
          ticketPayload.note ? "Catatan   : " + ticketPayload.note : ""
        ].filter(Boolean).join("\n");

    if (typeof window.openPreviewModal === "function") {
      window.openPreviewModal(receiptText);
      return;
    }

    if (typeof window.sendToNativePrinter === "function") {
      window.sendToNativePrinter(receiptText);
    }
  }

  function ensureMasukActiveCard() {
    if (document.getElementById("masukActiveTicketList")) return;
    var viewMasuk = document.getElementById("view-masuk");
    if (!viewMasuk) return;

    var card = document.createElement("div");
    card.className = "card";
    card.style.marginTop = "12px";
    card.innerHTML =
      '<div class="card-header">' +
        '<h2>Data Kendaraan Masuk (Aktif)</h2>' +
        '<span class="sub-tag">Pegangan Tiket</span>' +
      '</div>' +
      '<div id="masukActiveTicketList" class="stack-sm"></div>';
    viewMasuk.appendChild(card);
  }

  window.triggerMasukView = function triggerMasukView(ticketId) {
    if (typeof window.viewActiveTicket === "function") {
      window.viewActiveTicket(ticketId);
      return;
    }
    showMasukAlert("Info", "Fungsi lihat tiket belum tersedia.");
  };

  window.triggerMasukReprint = function triggerMasukReprint(ticketId) {
    if (typeof window.reprintActiveTicket === "function") {
      window.reprintActiveTicket(ticketId);
      return;
    }
    showMasukAlert("Info", "Fungsi cetak ulang belum tersedia.");
  };

  window.triggerMasukEdit = function triggerMasukEdit(ticketId) {
    if (typeof window.openEditActiveTicket === "function") {
      window.openEditActiveTicket(ticketId);
      return;
    }
    showMasukAlert("Info", "Fungsi edit tiket belum tersedia.");
  };

  window.triggerMasukDelete = function triggerMasukDelete(ticketId) {
    if (typeof window.deleteActiveTicket === "function") {
      window.deleteActiveTicket(ticketId);
      return;
    }
    showMasukAlert("Info", "Fungsi hapus tiket belum tersedia.");
  };

  function renderMasukActiveList() {
    ensureMasukActiveCard();
    var listEl = document.getElementById("masukActiveTicketList");
    if (!listEl || typeof window.getPosStore !== "function") return;

    var store = window.getPosStore();
    var items = Array.isArray(store.activeTickets) ? store.activeTickets : [];

    if (!items.length) {
      listEl.innerHTML = '<div class="muted-xs">Belum ada data kendaraan masuk yang aktif.</div>';
      return;
    }

    listEl.innerHTML = items
      .slice()
      .reverse()
      .map(function (t) {
        var entryMs = t.entryMs || t.entryAt || Date.now();
        var vType = String(t.vehicleType || t.type || "MOBIL").toUpperCase();
        var typeLabel = vType === "MOTOR" ? "Motor" : "Mobil";
        return (
          '<div class="ticket-row" style="margin-bottom:8px;flex-direction:column;align-items:stretch;gap:8px;">' +
            '<div>' +
              '<div class="bold-md mono">' + (t.plate || "-") + ' <span class="badge">' + typeLabel + '</span>' + (t.isMember ? ' <span class="badge">Member</span>' : '') + '</div>' +
              '<div class="muted-xs">' + (t.code || t.id) + ' • Masuk: ' + new Date(entryMs).toLocaleString("id-ID") + (t.note ? ' • ' + t.note : '') + '</div>' +
            '</div>' +
            '<div class="row-gap" style="flex-wrap:wrap;justify-content:flex-end;">' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukView(\'' + t.id + '\')">Lihat</button>' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukReprint(\'' + t.id + '\')">Cetak Ulang</button>' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukEdit(\'' + t.id + '\')">Edit</button>' +
              '<button type="button" class="btn btn-sm btn-danger" onclick="triggerMasukDelete(\'' + t.id + '\')">Hapus</button>' +
            '</div>' +
          '</div>'
        );
      })
      .join("");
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

    var store = typeof window.getPosStore === "function"
      ? window.getPosStore()
      : { activeTickets: [], settings: {} };
    if (!Array.isArray(store.activeTickets)) store.activeTickets = [];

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
    var ticketId = "PKR-" + Date.now();
    var ticket = {
      id: ticketId,
      code: ticketId,
      plate: plate,
      vehicleType: vehicleType,
      type: vehicleType,
      entryMode: mode,
      isMember: memberFlag,
      note: note,
      entryAt: entryAt,
      entryMs: entryAt
    };

    store.activeTickets.push(ticket);
    if (typeof window.savePosStore === "function") {
      window.savePosStore(store);
    }

    var plateEl = document.getElementById("inPlate");
    var noteEl = document.getElementById("inNote");
    var modeEl = document.getElementById("inTimeMode");
    var manualEl = document.getElementById("inManualDt");
    if (plateEl) plateEl.value = "";
    if (noteEl) noteEl.value = "";
    if (modeEl) modeEl.value = "auto";
    if (manualEl) manualEl.value = "";
    window.toggleEntryTimeInput();

    if (typeof window.refreshAllPosTabs === "function") {
      window.refreshAllPosTabs();
    }
    showMasukToast("Tiket masuk tersimpan: " + plate + (memberFlag ? " (Member)" : ""));
    openEntryTicketPopup(ticket, memberFlag);
  };

  window.renderTabMasuk = function renderTabMasuk() {
    var typeSel = document.getElementById("inType");
    if (typeSel && typeSel.options.length === 0) {
      typeSel.innerHTML = '<option value="MOTOR">Motor</option><option value="MOBIL">Mobil</option>';
    }
    window.toggleEntryTimeInput();
    renderMasukActiveList();
  };

  window.initTabMasuk = function initTabMasuk() {
    if (window.__tabMasukBound) return;
    window.__tabMasukBound = true;
    window.renderTabMasuk();
  };
})();
