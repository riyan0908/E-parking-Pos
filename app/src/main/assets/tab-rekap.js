(function () {
  function showRekapAlert(opts) {
    if (typeof window.posAlert === "function") {
      window.posAlert(opts);
    } else {
      var msg = typeof opts === "string" ? opts : (opts.message || "") + (opts.code ? "\n\n" + opts.code : "");
      alert(msg);
    }
  }

  function showRekapToast(msg) {
    if (typeof window.posToast === "function") {
      window.posToast(msg);
    }
  }

  window.exportCsv = function exportCsv() {
    var store = window.getPosStore();
    var rows = ["ID,Plat,Jenis,Metode,TiketHilang,Tarif,JamMasuk,JamKeluar"];
    store.completedTickets.forEach(function (item) {
      rows.push(
        [
          item.id || "",
          item.plate || "",
          item.vehicleType || "",
          item.payMethod || "TUNAI",
          item.isLostTicket ? "YA" : "TIDAK",
          Number(item.fee) || 0,
          new Date(item.entryAt || Date.now()).toISOString(),
          new Date(item.exitAt || Date.now()).toISOString()
        ].join(",")
      );
    });
    showRekapAlert({
      title: "Ekspor Data CSV",
      message: "CSV siap (" + store.completedTickets.length + " transaksi).",
      code: rows.join("\n")
    });
  };

  window.exportJsonBackup = function exportJsonBackup() {
    var raw = JSON.stringify(window.getPosStore(), null, 2);
    showRekapAlert({
      title: "Backup Data JSON",
      message: "Salin data JSON berikut untuk menyimpan cadangan shift & pengaturan.",
      code: raw
    });
  };

  window.resetShiftConfirm = function resetShiftConfirm() {
    var executeReset = function () {
      var store = window.getPosStore();
      store.completedTickets = [];
      window.savePosStore(store);
      window.refreshAllPosTabs();
      showRekapToast("Shift berhasil ditutup");
    };

    if (typeof window.posConfirm === "function") {
      window.posConfirm({
        title: "Konfirmasi Tutup Shift",
        message: "Tutup shift dan hapus riwayat transaksi selesai shift saat ini?",
        okText: "Tutup Shift",
        cancelText: "Batalkan",
        onConfirm: function (confirmed) {
          if (confirmed) executeReset();
        }
      });
    } else if (confirm("Tutup shift dan hapus riwayat transaksi selesai shift saat ini?")) {
      executeReset();
    }
  };

  window.renderTabRekap = function renderTabRekap() {
    var store = window.getPosStore();
    var totalIncome = store.completedTickets.reduce(function (sum, item) {
      return sum + (Number(item.fee) || 0);
    }, 0);

    var parkedEl = document.getElementById("kpiActive");
    var shiftEl = document.getElementById("kpiDone");
    var incomeEl = document.getElementById("kpiRevenue");
    var breakdownEl = document.getElementById("breakdownList");
    var historyEl = document.getElementById("historyList");

    if (parkedEl) parkedEl.textContent = String(store.activeTickets.length);
    if (shiftEl) shiftEl.textContent = String(store.completedTickets.length);
    if (incomeEl) incomeEl.textContent = window.formatRupiah(totalIncome);

    if (breakdownEl) {
      var motorCount = store.completedTickets.filter(function (x) { return String(x.vehicleType).toUpperCase() === "MOTOR"; }).length;
      var mobilCount = store.completedTickets.filter(function (x) { return String(x.vehicleType).toUpperCase() !== "MOTOR"; }).length;
      breakdownEl.innerHTML =
        '<div class="muted-xs">Motor: <b>' + motorCount + '</b> • Mobil: <b>' + mobilCount + '</b></div>';
    }

    if (historyEl) {
      if (!store.completedTickets.length) {
        historyEl.innerHTML = '<div class="muted-xs">Belum ada transaksi selesai shift.</div>';
      } else {
        historyEl.innerHTML = store.completedTickets
          .slice()
          .reverse()
          .map(function (item) {
            var lostBadge = item.isLostTicket ? ' <span class="badge">Tiket Hilang</span>' : "";
            var noteText = item.isLostTicket && item.lostNote ? " • " + item.lostNote : "";
            return (
              '<div class="ticket-row" style="margin-bottom:8px;">' +
                '<div>' +
                  '<div class="bold-md mono">' + (item.plate || "-") + ' <span class="badge">' + (item.vehicleType || "Mobil") + '</span>' + lostBadge + '</div>' +
                  '<div class="muted-xs">' + (item.payMethod || "TUNAI") + ' • Keluar: ' + new Date(item.exitAt || Date.now()).toLocaleTimeString("id-ID") + noteText + '</div>' +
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
