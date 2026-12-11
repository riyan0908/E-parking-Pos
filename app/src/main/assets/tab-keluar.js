(function () {
  var currentCheckoutId = "";

  function pad2(n) {
    return String(Math.max(0, Number(n) || 0)).padStart(2, "0");
  }

  function formatHmsDateTime(ts) {
    var d = new Date(Number(ts) || Date.now());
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

  function formatHmsTimeOnly(ts) {
    var d = new Date(Number(ts) || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }

  function toDatetimeLocalValue(ts) {
    var d = new Date(Number(ts) || Date.now());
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

  function ensureSecondsStep(inputEl, prefixId, onChangeCallback) {
    if (!inputEl) return null;
    if (!inputEl.getAttribute("step")) {
      inputEl.setAttribute("step", "1");
    }
    if (!prefixId || !inputEl.parentNode) return null;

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

      inputEl.insertAdjacentElement("afterend", wrap);

      var hEl = document.getElementById(hSelId);
      var mEl = document.getElementById(mSelId);
      var sEl = document.getElementById(sSelId);

      var syncFromSelects = function () {
        var cur = inputEl.value || "";
        var datePart = cur.indexOf("T") !== -1 ? cur.split("T")[0] : "";
        if (!datePart) {
          var now = new Date();
          datePart = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
        }
        var hh = (hEl && hEl.value) || "00";
        var mm = (mEl && mEl.value) || "00";
        var ss = (sEl && sEl.value) || "00";
        inputEl.value = datePart + "T" + hh + ":" + mm + ":" + ss;
        if (typeof onChangeCallback === "function") {
          onChangeCallback();
        }
      };

      inputEl.addEventListener("change", function () {
        syncSelectsFromInputValue(inputEl.value, hEl, mEl, sEl);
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
    var parts = ensureSecondsStep(dtInputEl, prefixId, onChangeCallback);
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

  function getCheckoutTimestamps(ticket) {
    var entryEl = document.getElementById("coEntryDt");
    var exitEl = document.getElementById("coExitDt");

    var fallbackEntry = Number(ticket.entryAt || ticket.entryMs || Date.now());
    var safeStart = getPickerTimestamp(entryEl, "coEntryDt", fallbackEntry);
    var safeEnd = getPickerTimestamp(exitEl, "coExitDt", Date.now());

    return {
      startTs: safeStart,
      endTs: safeEnd,
      diffMs: Math.max(0, safeEnd - safeStart)
    };
  }

  function computeBill(ticket, settings) {
    var s = settings || {};
    var isLost = Boolean(document.getElementById("coLost")?.checked);
    var times = getCheckoutTimestamps(ticket);
    var diffMs = times.diffMs;

    var totalMinutes = Math.floor(diffMs / 60000);
    var hoursPart = Math.floor(totalMinutes / 60);
    var minsPart = totalMinutes % 60;

    var graceMinutes = Math.max(0, Number(s.graceMinutes) || 0);
    var graceMs = graceMinutes * 60000;
    var selectedType = document.getElementById("coType")?.value || ticket.vehicleType || "MOBIL";
    var isMotor = String(selectedType).toUpperCase() === "MOTOR";

    var firstRate = isMotor
      ? (Number(s.motorFirstRate ?? s.rateMotor) || 3000)
      : (Number(s.carFirstRate ?? s.rateMobil) || 5000);
    var nextRate = isMotor
      ? (Number(s.motorNextRate ?? s.rateMotor) || 2000)
      : (Number(s.carNextRate ?? s.rateMobil) || 3000);
    var lostFee = Number(s.lostFee) || 0;

    var inGrace = diffMs <= graceMs && !isLost;
    var parkingFee = 0;
    if (inGrace) {
      parkingFee = 0;
    } else {
      var billableHours = Math.max(1, Math.ceil(diffMs / 3600000));
      var extraHours = Math.max(0, billableHours - 1);
      parkingFee = firstRate + (extraHours * nextRate);
    }

    var totalFee = parkingFee + (isLost ? lostFee : 0);

    return {
      startTs: times.startTs,
      endTs: times.endTs,
      hoursPart: hoursPart,
      minsPart: minsPart,
      inGrace: inGrace,
      isLost: isLost,
      lostFee: isLost ? lostFee : 0,
      lostNote: s.lostNote || "",
      fee: totalFee
    };
  }

  function renderLostNoteHint(bill) {
    var lostCb = document.getElementById("coLost");
    if (!lostCb || !lostCb.parentElement) return;

    var parentBox = lostCb.parentElement.parentElement || lostCb.parentElement;
    var noteEl = document.getElementById("coLostNoteInfo");
    if (!noteEl) {
      noteEl = document.createElement("div");
      noteEl.id = "coLostNoteInfo";
      noteEl.className = "muted-xs";
      noteEl.style.marginTop = "4px";
      parentBox.insertAdjacentElement("afterend", noteEl);
    }

    if (bill.isLost && bill.lostNote) {
      noteEl.textContent = "Ket. Denda: " + bill.lostNote;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.textContent = "";
      noteEl.classList.add("hidden");
    }
  }

  function openExitReceiptPopup(completed, bill) {
    var payload = {
      code: completed.code || completed.id,
      plate: completed.plate,
      type: completed.type || completed.vehicleType || "MOBIL",
      isMember: Boolean(completed.isMember),
      entryMs: completed.entryMs || completed.entryAt,
      exitMs: completed.exitMs || completed.exitAt,
      entryText: formatHmsDateTime(completed.entryMs || completed.entryAt),
      exitText: formatHmsDateTime(completed.exitMs || completed.exitAt),
      payMethod: completed.payMethod || "TUNAI",
      received: completed.received ?? completed.fee ?? 0,
      change: completed.change ?? 0,
      lostNote: completed.lostNote || ""
    };

    var calcPayload = {
      hours: bill.hoursPart || 0,
      mins: bill.minsPart || 0,
      inGrace: Boolean(bill.inGrace),
      lostFee: Number(bill.lostFee) || 0,
      total: Number(completed.fee) || 0
    };

    var receiptText = typeof window.buildExitReceiptText === "function"
      ? window.buildExitReceiptText(payload, calcPayload)
      : [
          "STRUK PEMBAYARAN PARKIR",
          "No. Struk : " + payload.code,
          "Plat No.  : " + payload.plate,
          "Kendaraan : " + payload.type,
          "Masuk     : " + payload.entryText,
          "Keluar    : " + payload.exitText,
          "Durasi    : " + calcPayload.hours + "j " + calcPayload.mins + "m",
          "TOTAL     : " + window.formatRupiah(calcPayload.total),
          "Bayar     : " + payload.payMethod + " (" + window.formatRupiah(payload.received) + ")",
          "Kembali   : " + window.formatRupiah(payload.change)
        ].join("\n");

    if (typeof window.openPreviewModal === "function") {
      window.openPreviewModal(receiptText);
      return;
    }

    if (typeof window.sendToNativePrinter === "function") {
      window.sendToNativePrinter(receiptText);
    }
  }

  window.openCheckoutFor = function openCheckoutFor(ticketId) {
    currentCheckoutId = ticketId;
    var store = window.getPosStore();
    var ticket = store.activeTickets.find(function (x) { return String(x.id) === String(ticketId); });
    var panel = document.getElementById("checkoutPanel");
    if (!ticket || !panel) return;

    panel.classList.remove("hidden");
    var codeEl = document.getElementById("coCode");
    var plateEl = document.getElementById("coPlate");
    var typeEl = document.getElementById("coType");
    var entryEl = document.getElementById("coEntryDt");
    var exitEl = document.getElementById("coExitDt");
    var lostEl = document.getElementById("coLost");
    var recEl = document.getElementById("coReceived");

    if (codeEl) codeEl.textContent = ticket.id;
    if (plateEl) plateEl.value = ticket.plate || "";
    if (typeEl) {
      if (typeEl.options.length === 0) {
        typeEl.innerHTML = '<option value="MOTOR">Motor</option><option value="MOBIL">Mobil</option>';
      }
      typeEl.value = ticket.vehicleType || ticket.type || "MOBIL";
    }
    var entryTs = Number(ticket.entryAt || ticket.entryMs || Date.now());
    var nowTs = Date.now();
    if (entryEl) {
      entryEl.value = toDatetimeLocalValue(entryTs);
      setPickerTimestamp(entryEl, "coEntryDt", entryTs, window.recalculateCheckout);
    }
    if (exitEl) {
      exitEl.value = toDatetimeLocalValue(nowTs);
      setPickerTimestamp(exitEl, "coExitDt", nowTs, window.recalculateCheckout);
    }
    if (lostEl) lostEl.checked = false;
    if (recEl) recEl.value = "";

    window.recalculateCheckout();
  };

  window.closeCheckout = function closeCheckout() {
    currentCheckoutId = "";
    document.getElementById("checkoutPanel")?.classList.add("hidden");
  };

  window.recalculateCheckout = function recalculateCheckout() {
    if (!currentCheckoutId) return;
    var store = window.getPosStore();
    var ticket = store.activeTickets.find(function (x) { return String(x.id) === String(currentCheckoutId); });
    if (!ticket) return;

    var bill = computeBill(ticket, store.settings);
    var durEl = document.getElementById("coDuration");
    var totEl = document.getElementById("coTotal");
    var recVal = Number(document.getElementById("coReceived")?.value) || 0;
    var chgEl = document.getElementById("coChange");

    if (durEl) durEl.textContent = "Durasi: " + bill.hoursPart + "j " + bill.minsPart + "m";
    if (totEl) totEl.textContent = window.formatRupiah(bill.fee);
    if (chgEl) chgEl.textContent = window.formatRupiah(Math.max(0, recVal - bill.fee));
    renderLostNoteHint(bill);
  };

  window.handleCheckout = function handleCheckout() {
    if (!currentCheckoutId) {
      window.posAlert({
        title: "Belum Ada Tiket Dipilih",
        message: "Pilih kendaraan aktif terlebih dahulu sebelum memproses pembayaran."
      });
      return;
    }

    var store = window.getPosStore();
    var idx = store.activeTickets.findIndex(function (x) { return String(x.id) === String(currentCheckoutId); });
    if (idx === -1) return;

    var ticket = store.activeTickets[idx];
    var bill = computeBill(ticket, store.settings);
    var payMethod = document.getElementById("coPayMethod")?.value || "TUNAI";
    var rawReceived = document.getElementById("coReceived")?.value;
    var receivedVal = rawReceived === "" || rawReceived == null ? bill.fee : (Number(rawReceived) || 0);

    if (payMethod === "TUNAI" && rawReceived !== "" && Number(rawReceived) < bill.fee) {
      window.posAlert({
        title: "Uang Kurang",
        message: "Uang diterima (" + window.formatRupiah(Number(rawReceived) || 0) + ") masih kurang dari tagihan (" + window.formatRupiah(bill.fee) + ")."
      });
      return;
    }

    var updatedPlate = (document.getElementById("coPlate")?.value || ticket.plate || "").trim().toUpperCase();
    var updatedType = document.getElementById("coType")?.value || ticket.vehicleType || "MOBIL";
    var computedChange = payMethod === "TUNAI" ? Math.max(0, receivedVal - bill.fee) : 0;

    store.activeTickets.splice(idx, 1);
    var completed = Object.assign({}, ticket, {
      code: ticket.code || ticket.id,
      plate: updatedPlate,
      vehicleType: updatedType,
      type: updatedType,
      payMethod: payMethod,
      isLostTicket: bill.isLost,
      lostNote: bill.isLost ? bill.lostNote : "",
      entryAt: bill.startTs,
      entryMs: bill.startTs,
      exitAt: bill.endTs,
      exitMs: bill.endTs,
      received: receivedVal,
      change: computedChange,
      fee: bill.fee,
      total: bill.fee
    });
    if (!Array.isArray(store.completedTickets)) store.completedTickets = [];
    store.completedTickets.push(completed);
    window.savePosStore(store);

    currentCheckoutId = "";
    window.closeCheckout();
    window.refreshAllPosTabs();

    if (typeof window.posToast === "function") {
      window.posToast("Pembayaran " + completed.plate + " (" + window.formatRupiah(completed.fee) + ") selesai");
    } else {
      window.posAlert({
        title: "Pembayaran Berhasil",
        message: "Pembayaran selesai untuk " + completed.plate + " (" + window.formatRupiah(completed.fee) + ")."
      });
    }

    openExitReceiptPopup(completed, bill);
  };

  window.renderActiveTickets = function renderActiveTickets() {
    var listEl = document.getElementById("activeTicketList");
    if (!listEl) return;

    var q = (document.getElementById("searchPlate")?.value || "").trim().toUpperCase();
    var store = window.getPosStore();
    var items = store.activeTickets.filter(function (t) {
      if (!q) return true;
      return String(t.plate || "").toUpperCase().indexOf(q) !== -1 || String(t.id || "").toUpperCase().indexOf(q) !== -1;
    });

    if (!items.length) {
      listEl.innerHTML = '<div class="muted-xs">Belum ada kendaraan yang sedang parkir.</div>';
      return;
    }

    listEl.innerHTML = items
      .slice()
      .reverse()
      .map(function (t) {
        var entryTs = t.entryAt || t.entryMs || Date.now();
        return (
          '<div class="ticket-row" style="margin-bottom:8px;">' +
            '<div>' +
              '<div class="bold-md mono">' + (t.plate || "-") + ' <span class="badge">' + (t.vehicleType || "Mobil") + '</span></div>' +
              '<div class="muted-xs">' + t.id + ' • Masuk: ' + formatHmsTimeOnly(entryTs) + (t.note ? " • " + t.note : "") + '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-sm btn-primary" onclick="openCheckoutFor(\'' + t.id + '\')">Keluar</button>' +
          '</div>'
        );
      })
      .join("");
  };

  window.renderTabKeluar = function renderTabKeluar() {
    ensureSecondsStep(document.getElementById("coEntryDt"), "coEntryDt", window.recalculateCheckout);
    ensureSecondsStep(document.getElementById("coExitDt"), "coExitDt", window.recalculateCheckout);
    window.renderActiveTickets();
  };

  window.initTabKeluar = function initTabKeluar() {
    if (window.__tabKeluarBound) return;
    window.__tabKeluarBound = true;
    window.renderTabKeluar();
  };
})();
