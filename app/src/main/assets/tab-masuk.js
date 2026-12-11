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

  function buildHmsOptionsHtml(maxVal, selectedVal) {
    var sel = Math.max(0, Math.min(maxVal, Number(selectedVal) || 0));
    var html = "";
    for (var i = 0; i <= maxVal; i++) {
      var valStr = pad2(i);
      html += '<option value="' + valStr + '"' + (i === sel ? " selected" : "") + ">" + valStr + "</option>";
    }
    return html;
  }

  function syncSelectsFromInputValue(dtStr, hEl, mEl, sEl) {
    var d = dtStr ? new Date(dtStr) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    if (hEl) hEl.value = pad2(d.getHours());
    if (mEl) mEl.value = pad2(d.getMinutes());
    if (sEl) sEl.value = pad2(d.getSeconds());
  }

  function ensureHmsSelectors(dtInputEl, prefixId, onChangeCallback) {
    if (!dtInputEl || !dtInputEl.parentNode) return null;
    dtInputEl.setAttribute("step", "1");

    var wrapId = prefixId + "_hmsWrap";
    var wrap = document.getElementById(wrapId);
    var hSelId = prefixId + "_hh";
    var mSelId = prefixId + "_mm";
    var sSelId = prefixId + "_ss";

    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = wrapId;
      wrap.style.cssText = "display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap;";
      wrap.innerHTML =
        '<span class="muted-xs" style="min-width:62px;">Jam:Mnt:Dtk</span>' +
        '<select id="' + hSelId + '" class="input mono" style="width:74px;padding:6px 8px;">' + buildHmsOptionsHtml(23, 0) + "</select>" +
        '<span class="mono bold-md">:</span>' +
        '<select id="' + mSelId + '" class="input mono" style="width:74px;padding:6px 8px;">' + buildHmsOptionsHtml(59, 0) + "</select>" +
        '<span class="mono bold-md">:</span>' +
        '<select id="' + sSelId + '" class="input mono" style="width:74px;padding:6px 8px;">' + buildHmsOptionsHtml(59, 0) + "</select>";

      dtInputEl.insertAdjacentElement("afterend", wrap);

      var hEl = document.getElementById(hSelId);
      var mEl = document.getElementById(mSelId);
      var sEl = document.getElementById(sSelId);

      var syncFromSelects = function () {
        var cur = dtInputEl.value || "";
        var datePart = cur.indexOf("T") !== -1 ? cur.split("T")[0] : "";
        if (!datePart) {
          var now = new Date();
          datePart = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
        }
        var hh = (hEl && hEl.value) || "00";
        var mm = (mEl && mEl.value) || "00";
        var ss = (sEl && sEl.value) || "00";
        dtInputEl.value = datePart + "T" + hh + ":" + mm + ":" + ss;
        if (typeof onChangeCallback === "function") {
          onChangeCallback();
        }
      };

      dtInputEl.addEventListener("change", function () {
        syncSelectsFromInputValue(dtInputEl.value, hEl, mEl, sEl);
        if (typeof onChangeCallback === "function") {
          onChangeCallback();
        }
      });

      if (hEl) hEl.addEventListener("change", syncFromSelects);
      if (mEl) mEl.addEventListener("change", syncFromSelects);
      if (sEl) sEl.addEventListener("change", syncFromSelects);
    }

    return {
      hEl: document.getElementById(hSelId),
      mEl: document.getElementById(mSelId),
      sEl: document.getElementById(sSelId)
    };
  }

  function setPickerTimestamp(dtInputEl, prefixId, ts, onChangeCallback) {
    if (!dtInputEl) return;
    var parts = ensureHmsSelectors(dtInputEl, prefixId, onChangeCallback);
    var d = new Date(Number(ts) || Date.now());
    if (isNaN(d.getTime())) d = new Date();

    var hh = pad2(d.getHours());
    var mm = pad2(d.getMinutes());
    var ss = pad2(d.getSeconds());

    dtInputEl.value =
      d.getFullYear() +
      "-" +
      pad2(d.getMonth() + 1) +
      "-" +
      pad2(d.getDate()) +
      "T" +
      hh +
      ":" +
      mm +
      ":" +
      ss;

    if (parts) {
      if (parts.hEl) parts.hEl.value = hh;
      if (parts.mEl) parts.mEl.value = mm;
      if (parts.sEl) parts.sEl.value = ss;
    }
  }

  function getPickerTimestamp(dtInputEl, prefixId, fallbackTs) {
    var fallback = Number(fallbackTs) || Date.now();
    if (!dtInputEl) return fallback;

    var rawVal = dtInputEl.value || "";
    var datePart = rawVal.indexOf("T") !== -1 ? rawVal.split("T")[0] : "";
    var hEl = document.getElementById(prefixId + "_hh");
    var mEl = document.getElementById(prefixId + "_mm");
    var sEl = document.getElementById(prefixId + "_ss");

    if (datePart) {
      var dParts = datePart.split("-");
      if (dParts.length === 3) {
        var year = Number(dParts[0]);
        var month = Number(dParts[1]) - 1;
        var day = Number(dParts[2]);
        var hour = hEl ? Number(hEl.value) : 0;
        var minute = mEl ? Number(mEl.value) : 0;
        var second = sEl ? Number(sEl.value) : 0;

        var constructed = new Date(year, month, day, hour, minute, second, 0);
        if (!isNaN(constructed.getTime())) {
          return constructed.getTime();
        }
      }
    }

    if (rawVal) {
      var parsed = new Date(rawVal).getTime();
      if (!isNaN(parsed)) return parsed;
    }

    return fallback;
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
      ensureHmsSelectors(document.getElementById("masukEditEntryDt"), "masukEditEntryDt");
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

    var entryTs = Number(ticket.entryAt || ticket.entryMs || Date.now());
    if (codeEl) codeEl.textContent = ticket.code || ticket.id;
    if (plateEl) plateEl.value = ticket.plate || "";
    if (typeEl) typeEl.value = String(ticket.vehicleType || ticket.type || "MOBIL").toUpperCase();
    if (entryEl) {
      entryEl.value = toMasukDatetimeLocal(entryTs);
      setPickerTimestamp(entryEl, "masukEditEntryDt", entryTs);
    }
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
    var entryEl = document.getElementById("masukEditEntryDt");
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

    var prevEntry = Number(store.activeTickets[idx].entryAt || store.activeTickets[idx].entryMs || Date.now());
    var safeEntry = getPickerTimestamp(entryEl, "masukEditEntryDt", prevEntry);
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
    var manualEl = document.getElementById("inManualDt");
    if (box) box.classList.toggle("hidden", mode !== "manual");
    if (mode === "manual" && manualEl) {
      setPickerTimestamp(manualEl, "inManualDt", Date.now());
    }
  };

  window.handleTicketIn = function handleTicketIn() {
    var plate = (document.getElementById("inPlate")?.value || "").trim().toUpperCase();
    if (!plate) {
      showMasukAlert("Plat Wajib Diisi", "Nomor polisi / plat kendaraan wajib diisi sebelum menyimpan tiket.");
      return;
    }

    var vehicleType = document.getElementById("inType")?.value || "MOBIL";
    var mode = document.getElementById("inTimeMode")?.value || "auto";
    var manualEl = document.getElementById("inManualDt");
    var manualDt = manualEl?.value || "";
    var note = (document.getElementById("inNote")?.value || "").trim();

    if (mode === "manual" && !manualDt) {
      showMasukAlert("Waktu Manual Kosong", "Pilih tanggal dan jam masuk manual terlebih dahulu.");
      return;
    }

    var entryAt = mode === "manual"
      ? getPickerTimestamp(manualEl, "inManualDt", Date.now())
      : Date.now();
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
    if (plateEl) plateEl.value = "";
    if (noteEl) noteEl.value = "";
    if (modeEl) modeEl.value = "auto";
    if (manualEl) {
      manualEl.value = "";
      setPickerTimestamp(manualEl, "inManualDt", Date.now());
    }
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
    ensureHmsSelectors(document.getElementById("inManualDt"), "inManualDt");
    window.toggleEntryTimeInput();
    renderMasukActiveList();
  };

  window.initTabMasuk = function initTabMasuk() {
    if (window.__tabMasukBound) return;
    window.__tabMasukBound = true;
    window.renderTabMasuk();
  };
})();
