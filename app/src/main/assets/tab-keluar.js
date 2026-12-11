(function () {
  function calculateFee(ticket, settings) {
    var isMotor = String(ticket.vehicleType || "").toLowerCase().indexOf("motor") !== -1;
    var baseRate = isMotor ? (Number(settings.rateMotor) || 3000) : (Number(settings.rateMobil) || 5000);
    var elapsedMs = Math.max(0, Date.now() - (Number(ticket.entryAt) || Date.now()));
    var hours = Math.max(1, Math.ceil(elapsedMs / (1000 * 60 * 60)));
    return {
      hours: hours,
      fee: hours * baseRate
    };
  }

  window.selectTicketForExit = function selectTicketForExit(ticketId) {
    var selectEl = document.getElementById("exit-ticket-select");
    if (!selectEl) return;
    selectEl.value = ticketId || "";
    selectEl.dispatchEvent(new Event("change"));
  };

  window.renderTabKeluar = function renderTabKeluar() {
    var store = window.getPosStore();
    var selectEl = document.getElementById("exit-ticket-select");
    var summaryEl = document.getElementById("exit-summary-box");

    if (selectEl) {
      var prevVal = selectEl.value;
      var opts = ['<option value="">-- Pilih Kendaraan Aktif --</option>'];
      store.activeTickets.forEach(function (t) {
        opts.push(
          '<option value="' + t.id + '">' + (t.plate || "-") + " (" + (t.vehicleType || "Mobil") + ")</option>"
        );
      });
      selectEl.innerHTML = opts.join("");
      if (prevVal && store.activeTickets.some(function (x) { return x.id === prevVal; })) {
        selectEl.value = prevVal;
      }
    }

    if (summaryEl) {
      var chosenId = selectEl ? selectEl.value : "";
      var ticket = store.activeTickets.find(function (x) { return x.id === chosenId; });
      if (!ticket) {
        summaryEl.innerHTML = '<div class="muted-xs">Pilih kendaraan untuk melihat durasi dan tarif.</div>';
      } else {
        var calc = calculateFee(ticket, store.settings);
        summaryEl.innerHTML =
          '<div class="bold-md mono">' + ticket.plate + ' • ' + ticket.vehicleType + '</div>' +
          '<div class="muted-xs">Durasi: ' + calc.hours + ' jam • Tarif: <b>' + window.formatRupiah(calc.fee) + '</b></div>';
      }
    }
  };

  window.initTabKeluar = function initTabKeluar() {
    if (window.__tabKeluarBound) return;
    window.__tabKeluarBound = true;

    var selectEl = document.getElementById("exit-ticket-select");
    var form = document.getElementById("ticket-out-form") || document.getElementById("keluar-form");

    if (selectEl) {
      selectEl.addEventListener("change", function () {
        window.renderTabKeluar();
      });
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var store = window.getPosStore();
        var chosenId = selectEl ? selectEl.value : "";
        var idx = store.activeTickets.findIndex(function (x) { return x.id === chosenId; });
        if (idx === -1) {
          alert("Pilih kendaraan yang akan keluar terlebih dahulu.");
          return;
        }

        var ticket = store.activeTickets[idx];
        var calc = calculateFee(ticket, store.settings);
        store.activeTickets.splice(idx, 1);

        var finished = Object.assign({}, ticket, {
          exitAt: Date.now(),
          durationHours: calc.hours,
          fee: calc.fee
        });
        store.completedTickets.push(finished);
        window.savePosStore(store);

        window.refreshAllPosTabs();
        alert("Parkir selesai untuk " + finished.plate + " (" + window.formatRupiah(finished.fee) + ")");
      });
    }

    window.renderTabKeluar();
  };
})();
