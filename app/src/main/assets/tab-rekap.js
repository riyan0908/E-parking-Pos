(function () {
  window.renderTabRekap = function renderTabRekap() {
    var store = window.getPosStore();
    var totalIncome = store.completedTickets.reduce(function (sum, item) {
      return sum + (Number(item.fee) || 0);
    }, 0);

    var parkedEl = document.getElementById("stat-sedang-parkir");
    var shiftEl = document.getElementById("stat-selesai-shift");
    var incomeEl = document.getElementById("stat-pendapatan");
    var historyEl = document.getElementById("rekap-history-list");

    if (parkedEl) parkedEl.textContent = String(store.activeTickets.length);
    if (shiftEl) shiftEl.textContent = String(store.completedTickets.length);
    if (incomeEl) incomeEl.textContent = window.formatRupiah(totalIncome);

    if (historyEl) {
      if (!store.completedTickets.length) {
        historyEl.innerHTML = '<div class="muted-xs">Belum ada transaksi selesai shift.</div>';
      } else {
        historyEl.innerHTML = store.completedTickets
          .slice()
          .reverse()
          .map(function (item) {
            return (
              '<div class="ticket-row" style="margin-bottom:8px;">' +
                '<div>' +
                  '<div class="bold-md mono">' + (item.plate || "-") + ' <span class="badge">' + (item.vehicleType || "Mobil") + '</span></div>' +
                  '<div class="muted-xs">Keluar: ' + new Date(item.exitAt || Date.now()).toLocaleTimeString("id-ID") + '</div>' +
                '</div>' +
                '<div class="bold-md">' + window.formatRupiah(item.fee) + '</div>' +
              '</div>'
            );
          })
          .join("");
      }
    }
  };

  window.initTabRekap = function initTabRekap() {
    if (window.__tabRekapBound) return;
    window.__tabRekapBound = true;
    window.renderTabRekap();
  };
})();
