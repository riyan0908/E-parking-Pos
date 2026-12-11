(function () {
  window.renderTabMasuk = function renderTabMasuk() {
    var store = window.getPosStore();
    var listEl = document.getElementById("active-tickets-list");
    if (!listEl) return;

    if (!store.activeTickets.length) {
      listEl.innerHTML = '<div class="muted-xs">Belum ada kendaraan yang sedang parkir.</div>';
      return;
    }

    listEl.innerHTML = store.activeTickets
      .slice()
      .reverse()
      .map(function (t) {
        return (
          '<div class="ticket-row" style="margin-bottom:8px;">' +
            '<div>' +
              '<div class="bold-md mono">' + (t.plate || "-") + ' <span class="badge">' + (t.vehicleType || "Mobil") + '</span></div>' +
              '<div class="muted-xs">Masuk: ' + new Date(t.entryAt).toLocaleTimeString("id-ID") + (t.note ? " • " + t.note : "") + '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-sm" data-quick-exit="' + t.id + '">Keluar</button>' +
          '</div>'
        );
      })
      .join("");
  };

  window.initTabMasuk = function initTabMasuk() {
    if (window.__tabMasukBound) return;
    window.__tabMasukBound = true;

    var form = document.getElementById("ticket-in-form") || document.getElementById("masuk-form");
    var plateInput = document.getElementById("plate-input") || document.getElementById("reg-plate-masuk");
    var typeSelect = document.getElementById("vehicle-type-select");
    var modeSelect = document.getElementById("entry-mode-select");
    var noteInput = document.getElementById("entry-note-input");

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var plate = (plateInput && plateInput.value ? plateInput.value : "").trim().toUpperCase();
        if (!plate) {
          alert("Nomor polisi / plat wajib diisi.");
          return;
        }

        var vehicleType = typeSelect && typeSelect.value ? typeSelect.value : "Mobil";
        var mode = modeSelect && modeSelect.value ? modeSelect.value : "auto";
        var note = noteInput && noteInput.value ? noteInput.value.trim() : "";

        var store = window.getPosStore();
        var ticket = {
          id: "PKR-" + Date.now(),
          plate: plate,
          vehicleType: vehicleType,
          entryMode: mode,
          note: note,
          entryAt: Date.now()
        };

        store.activeTickets.push(ticket);
        window.savePosStore(store);

        if (plateInput) plateInput.value = "";
        if (noteInput) noteInput.value = "";

        window.refreshAllPosTabs();
        alert("Tiket masuk tercatat: " + plate);
      });
    }

    document.addEventListener("click", function (e) {
      var exitBtn = e.target.closest("[data-quick-exit]");
      if (!exitBtn) return;
      e.preventDefault();
      var ticketId = exitBtn.getAttribute("data-quick-exit");
      window.switchPosTab("keluar");
      if (typeof window.selectTicketForExit === "function") {
        window.selectTicketForExit(ticketId);
      }
    });

    window.renderTabMasuk();
  };
})();
