(function () {
  var editingMasukTicketId = "";

  function pad2(n) {
    return String(Math.max(0, Number(n) || 0)).padStart(2, "0");
  }

  function formatHmsDateTime(ms) {
    var d = new Date(Number(ms) || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return (
      pad2(d.getDate()) +
      "/" +
      pad2(d.getMonth() + 1) +
      "/" +
      d.getFullYear() +
      ", " +
      pad2(d.getHours()) +
      ":" +
      pad2(d.getMinutes()) +
      ":" +
      pad2(d.getSeconds())
    );
  }

  function showMasukAlert(title, message, codeText) {
    if (typeof window.posAlert === "function") {
      var opts = {
        title: title || "E-Parkir POS",
        message: String(message || "")
      };
      if (codeText) opts.code = String(codeText);
      window.posAlert(opts);
    } else {
      alert(String(message || "") + (codeText ? "\n\n" + codeText : ""));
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

  function formatMasukDate(ms) {
    if (typeof window.formatShortDate === "function") {
      return window.formatShortDate(ms);
    }
    return formatHmsDateTime(ms);
  }

  function toMasukDatetimeLocal(ms) {
    if (typeof window.toLocalInputValue === "function") {
      return window.toLocalInputValue(ms);
    }
    var d = new Date(Number(ms) || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return (
      d.getFullYear() +
      "-" +
      pad2(d.getMonth() + 1) +
      "-" +
      pad2(d.getDate()) +
      "T" +
      pad2(d.getHours()) +
      ":" +
      pad2(d.getMinutes()) +
      ":" +
      pad2(d.getSeconds())
    );
  }

  function formatMasukDuration(ms) {
    var totalMinutes = Math.max(0, Math.floor((Number(ms) || 0) / 60000));
    var hours = Math.floor(totalMinutes / 60);
    var mins = totalMinutes % 60;
    return hours + "j " + mins + "m";
  }

  function readMasukSettings() {
    if (typeof window.getPosStore === "function") {
      try {
        var st = window.getPosStore();
        if (st && st.settings) return st.settings;
      } catch (_) {}
    }
    if (typeof window.loadSettings === "function") {
      try {
        return window.loadSettings() || {};
      } catch (_) {}
    }
    return {};
  }

  function isMemberPlate(plate, membersCsvOrArr) {
    if (!plate || !membersCsvOrArr) return false;
    var cleanTarget = String(plate).replace(/\s+/g, "").toUpperCase();
    var list = Array.isArray(membersCsvOrArr)
      ? membersCsvOrArr
      : String(membersCsvOrArr).split(",");
    for (var i = 0; i < list.length; i++) {
      var cleanItem = String(list[i] || "").trim().replace(/\s+/g, "").toUpperCase();
      if (cleanItem && cleanItem === cleanTarget) return true;
    }
    return false;
  }

  function buildFallbackEntryTicket(payload, memberFlag) {
    var s = readMasukSettings();
    var width = Number(s.paperWidth) === 80 ? 48 : 32;
    var center = typeof window.centerLine === "function"
      ? function (txt) { return window.centerLine(txt, width); }
      : function (txt) {
          var clean = String(txt || "").trim();
          if (!clean) return "";
          if (clean.length >= width) return clean.slice(0, width);
          return " ".repeat(Math.floor((width - clean.length) / 2)) + clean;
        };
    var divider = typeof window.dividerLine === "function"
      ? function () { return window.dividerLine(width, "-"); }
      : function () { return "-".repeat(Math.max(16, width)); };

    var appTitle = String(s.appTitle || "E-PARKIR POS").trim().toUpperCase();
    var building = String(s.buildingName || "").trim();
    var address = String(s.streetAddress || "").trim();
    var footer = String(s.footerNote || "Simpan tiket saat keluar").trim();

    var lines = [
      center(appTitle),
      building ? center(building) : "",
      address ? center(address) : "",
      divider(),
      center("TIKET MASUK KENDARAAN"),
      divider(),
      "No. Tiket : " + payload.code,
      "Plat No.  : " + payload.plate + (memberFlag ? " [MEMBER]" : ""),
      "Kendaraan : " + payload.type,
      "Masuk     : " + formatHmsDateTime(payload.entryMs),
      payload.note ? "Catatan   : " + payload.note : "",
      divider(),
      center(footer)
    ];

    return lines.filter(Boolean).join("\n");
  }

  function buildTicketEntryPayload(ticket, memberFlag) {
    var entryMs = ticket.entryAt || ticket.entryMs || Date.now();
    var vType = String(ticket.vehicleType || ticket.type || "MOBIL").toUpperCase();
    var isMember = typeof memberFlag === "boolean" ? memberFlag : Boolean(ticket.isMember);
    var payload = {
      code: ticket.code || ticket.id,
      plate: ticket.plate || "-",
      type: vType,
      isMember: isMember,
      note: ticket.note || "",
      entryMs: entryMs
    };

    if (typeof window.buildEntryTicketText === "function") {
      try {
        var built = window.buildEntryTicketText(payload, isMember);
        if (built && String(built).trim()) return built;
      } catch (_) {}
    }

    return buildFallbackEntryTicket(payload, isMember);
  }

  function openEntryTicketPopup(ticket, memberFlag) {
    var receiptText = buildTicketEntryPayload(ticket, memberFlag);

    if (typeof window.openPreviewModal === "function") {
      window.openPreviewModal(receiptText);
      return;
    }

    if (typeof window.sendToNativePrinter === "function") {
      window.sendToNativePrinter(receiptText);
    }
  }

  function ensureMasukActiveCard() {
    var viewMasuk = document.getElementById("view-masuk");
    if (!viewMasuk) return;

    if (!document.getElementById("masukEditPanel")) {
      var editPanel = document.createElement("div");
      editPanel.id = "masukEditPanel";
      editPanel.className = "card card-highlight hidden";
      editPanel.style.marginTop = "12px";
      editPanel.innerHTML =
        '<div class="card-header">' +
          '<div><div class="muted-xs">Edit Data Kendaraan Masuk</div><div id="masukEditCode" class="mono bold-md">-</div></div>' +
          '<button type="button" onclick="closeMasukEditPanel()" class="btn btn-ghost btn-sm">Batal</button>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label for="masukEditPlate">Nomor Polisi</label><input id="masukEditPlate" type="text" class="input upper mono" /></div>' +
          '<div class="field"><label for="masukEditType">Jenis Kendaraan</label><select id="masukEditType" class="input"><option value="MOTOR">Motor</option><option value="MOBIL">Mobil</option></select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label for="masukEditEntryDt">Jam Masuk</label><input id="masukEditEntryDt" type="datetime-local" step="1" class="input mono" /></div>' +
          '<div class="field"><label for="masukEditNote">Catatan</label><input id="masukEditNote" type="text" class="input" /></div>' +
        '</div>' +
        '<div class="row-gap" style="justify-content:flex-end;">' +
          '<button type="button" onclick="saveMasukEditPanel()" class="btn btn-primary btn-sm">Simpan Perubahan</button>' +
        '</div>';
      viewMasuk.appendChild(editPanel);
    }

    if (!document.getElementById("masukActiveTicketList")) {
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
  }

  window.triggerMasukView = function triggerMasukView(ticketId) {
    var store = typeof window.getPosStore === "function" ? window.getPosStore() : null;
    var activeList = store && Array.isArray(store.activeTickets) ? store.activeTickets : [];
    var ticket = activeList.find(function (x) { return String(x.id) === String(ticketId); });

    if (!ticket) {
      if (typeof window.viewActiveTicket === "function") {
        window.viewActiveTicket(ticketId);
        return;
      }
      showMasukAlert("Data Tidak Ditemukan", "Tiket aktif tidak ditemukan.");
      return;
    }

    var entryMs = ticket.entryMs || ticket.entryAt || Date.now();
    var lines = [
      "No. Tiket : " + (ticket.code || ticket.id),
      "Plat No.  : " + (ticket.plate || "-") + (ticket.isMember ? " [MEMBER]" : ""),
      "Jenis     : " + (ticket.vehicleType || ticket.type || "MOBIL"),
      "Jam Masuk : " + formatHmsDateTime(entryMs),
      "Durasi    : " + formatMasukDuration(Date.now() - entryMs),
      "Catatan   : " + (ticket.note || "-")
    ].join("\n");

    showMasukAlert("Detail Tiket Aktif", "Data kendaraan yang sedang parkir:", lines);
  };

  window.triggerMasukReprint = function triggerMasukReprint(ticketId) {
    var store = typeof window.getPosStore === "function" ? window.getPosStore() : null;
    var activeList = store && Array.isArray(store.activeTickets) ? store.activeTickets : [];
    var ticket = activeList.find(function (x) { return String(x.id) === String(ticketId); });

    if (!ticket) {
      if (typeof window.reprintActiveTicket === "function") {
        window.reprintActiveTicket(ticketId);
        return;
      }
      showMasukAlert("Data Tidak Ditemukan", "Tiket untuk dicetak ulang tidak ditemukan.");
      return;
    }

    openEntryTicketPopup(ticket, Boolean(ticket.isMember));
  };

  window.closeMasukEditPanel = function closeMasukEditPanel() {
    editingMasukTicketId = "";
    var panel = document.getElementById("masukEditPanel");
    if (panel) panel.classList.add("hidden");
  };

  window.triggerMasukEdit = function triggerMasukEdit(ticketId) {
    ensureMasukActiveCard();
    var store = typeof window.getPosStore === "function" ? window.getPosStore() : null;
    var activeList = store && Array.isArray(store.activeTickets) ? store.activeTickets : [];
    var ticket = activeList.find(function (x) { return String(x.id) === String(ticketId); });

    if (!ticket) {
      if (typeof window.openEditActiveTicket === "function") {
        window.openEditActiveTicket(ticketId);
        return;
      }
      showMasukAlert("Data Tidak Ditemukan", "Tiket untuk diedit tidak ditemukan.");
      return;
    }

    editingMasukTicketId = String(ticket.id);
    var panel = document.getElementById("masukEditPanel");
    if (!panel) return;
    panel.classList.remove("hidden");

    var codeEl = document.getElementById("masukEditCode");
    var plateEl = document.getElementById("masukEditPlate");
    var typeEl = document.getElementById("masukEditType");
    var entryEl = document.getElementById("masukEditEntryDt");
    var noteEl = document.getElementById("masukEditNote");

    if (entryEl && !entryEl.getAttribute("step")) {
      entryEl.setAttribute("step", "1");
    }

    if (codeEl) codeEl.textContent = ticket.code || ticket.id;
    if (plateEl) plateEl.value = ticket.plate || "";
    if (typeEl) typeEl.value = String(ticket.vehicleType || ticket.type || "MOBIL").toUpperCase();
    if (entryEl) entryEl.value = toMasukDatetimeLocal(ticket.entryAt || ticket.entryMs || Date.now());
    if (noteEl) noteEl.value = ticket.note || "";

    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  window.saveMasukEditPanel = function saveMasukEditPanel() {
    if (!editingMasukTicketId) return;
    var plate = (document.getElementById("masukEditPlate")?.value || "").trim().toUpperCase();
    if (!plate) {
      showMasukAlert("Plat Wajib Diisi", "Nomor polisi tidak boleh kosong.");
      return;
    }

    var vehicleType = (document.getElementById("masukEditType")?.value || "MOBIL").toUpperCase();
    var entryVal = document.getElementById("masukEditEntryDt")?.value;
    var note = (document.getElementById("masukEditNote")?.value || "").trim();

    var store = typeof window.getPosStore === "function" ? window.getPosStore() : null;
    if (!store || !Array.isArray(store.activeTickets)) return;

    var idx = store.activeTickets.findIndex(function (x) { return String(x.id) === String(editingMasukTicketId); });
    if (idx === -1) return;

    var duplicate = store.activeTickets.some(function (x, i) {
      return i !== idx && String(x.plate || "").trim().toUpperCase() === plate;
    });
    if (duplicate) {
      showMasukAlert("Plat Duplikat", "Plat " + plate + " sudah dipakai kendaraan aktif lain.");
      return;
    }

    var parsedEntry = entryVal ? new Date(entryVal).getTime() : (store.activeTickets[idx].entryAt || Date.now());
    var safeEntry = Number.isNaN(parsedEntry) ? (store.activeTickets[idx].entryAt || Date.now()) : parsedEntry;
    var memberFlag = isMemberPlate(plate, store.settings?.members || "");

    store.activeTickets[idx] = Object.assign({}, store.activeTickets[idx], {
      plate: plate,
      vehicleType: vehicleType,
      type: vehicleType,
      isMember: memberFlag,
      entryAt: safeEntry,
      entryMs: safeEntry,
      note: note
    });

    if (typeof window.savePosStore === "function") {
      window.savePosStore(store);
    }

    window.closeMasukEditPanel();
    if (typeof window.refreshAllPosTabs === "function") {
      window.refreshAllPosTabs();
    } else {
      renderMasukActiveList();
    }
    showMasukToast("Data tiket " + plate + " diperbarui");
  };

  window.triggerMasukDelete = function triggerMasukDelete(ticketId) {
    var store = typeof window.getPosStore === "function" ? window.getPosStore() : null;
    var activeList = store && Array.isArray(store.activeTickets) ? store.activeTickets : [];
    var target = activeList.find(function (x) { return String(x.id) === String(ticketId); });
    if (!target) {
      if (typeof window.deleteActiveTicket === "function") {
        window.deleteActiveTicket(ticketId);
        return;
      }
      return;
    }

    var performDelete = function () {
      var latest = typeof window.getPosStore === "function" ? window.getPosStore() : null;
      if (!latest || !Array.isArray(latest.activeTickets)) return;
      latest.activeTickets = latest.activeTickets.filter(function (x) { return String(x.id) !== String(ticketId); });
      if (typeof window.savePosStore === "function") {
        window.savePosStore(latest);
      }
      if (String(editingMasukTicketId) === String(ticketId)) {
        window.closeMasukEditPanel();
      }
      if (typeof window.refreshAllPosTabs === "function") {
        window.refreshAllPosTabs();
      } else {
        renderMasukActiveList();
      }
      showMasukToast("Tiket " + (target.plate || ticketId) + " dihapus");
    };

    if (typeof window.posConfirm === "function") {
      window.posConfirm({
        title: "Hapus Tiket Aktif",
        message: "Hapus kendaraan " + (target.plate || ticketId) + " dari daftar sedang parkir?",
        onConfirm: performDelete
      });
    } else if (confirm("Hapus kendaraan " + (target.plate || ticketId) + " dari daftar sedang parkir?")) {
      performDelete();
    }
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
        var safeId = String(t.id).replace(/'/g, "");
        return (
          '<div class="ticket-row" style="margin-bottom:8px;flex-direction:column;align-items:stretch;gap:8px;">' +
            '<div>' +
              '<div class="bold-md mono">' + (t.plate || "-") + ' <span class="badge">' + typeLabel + '</span>' + (t.isMember ? ' <span class="badge">Member</span>' : '') + '</div>' +
              '<div class="muted-xs">' + (t.code || t.id) + ' • Masuk: ' + formatMasukDate(entryMs) + (t.note ? ' • ' + t.note : '') + '</div>' +
            '</div>' +
            '<div class="row-gap" style="flex-wrap:wrap;justify-content:flex-end;">' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukView(\'' + safeId + '\')">Lihat</button>' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukReprint(\'' + safeId + '\')">Cetak Ulang</button>' +
              '<button type="button" class="btn btn-sm btn-ghost" onclick="triggerMasukEdit(\'' + safeId + '\')">Edit</button>' +
              '<button type="button" class="btn btn-sm btn-danger" onclick="triggerMasukDelete(\'' + safeId + '\')">Hapus</button>' +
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
    } else {
      renderMasukActiveList();
    }
    showMasukToast("Tiket masuk tersimpan: " + plate + (memberFlag ? " (Member)" : ""));
    openEntryTicketPopup(ticket, memberFlag);
  };

  window.renderTabMasuk = function renderTabMasuk() {
    var typeSel = document.getElementById("inType");
    if (typeSel && typeSel.options.length === 0) {
      typeSel.innerHTML = '<option value="MOTOR">Motor</option><option value="MOBIL">Mobil</option>';
    }
    var inManualEl = document.getElementById("inManualDt");
    if (inManualEl && !inManualEl.getAttribute("step")) {
      inManualEl.setAttribute("step", "1");
    }
    window.toggleEntryTimeInput();
    renderMasukActiveList();
  };

  window.initTabMasuk = function initTabMasuk() {
    if (window.__tabMasukBound) return;
    window.__tabMasukBound = true;
    var inManualEl = document.getElementById("inManualDt");
    if (inManualEl && !inManualEl.getAttribute("step")) {
      inManualEl.setAttribute("step", "1");
    }
    window.renderTabMasuk();
  };
})();
