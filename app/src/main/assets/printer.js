(function () {
  let currentPreviewText = "";

  function safeShortDate(ms) {
    if (typeof formatShortDate === "function") {
      return formatShortDate(ms);
    }
    const d = new Date(Number(ms) || Date.now());
    return d.toLocaleString("id-ID");
  }

  function safeRupiah(amount) {
    if (typeof formatRupiah === "function") {
      return formatRupiah(amount);
    }
    const n = Number(amount) || 0;
    return "Rp " + n.toLocaleString("id-ID");
  }

  function readPrinterSettings() {
    if (typeof window.getPosStore === "function") {
      try {
        const store = window.getPosStore();
        if (store && store.settings) return store.settings;
      } catch (_) {}
    }
    if (typeof getSettings === "function") {
      try {
        return getSettings() || {};
      } catch (_) {}
    }
    return {
      appTitle: "E-PARKIR POS",
      buildingName: "",
      streetAddress: "",
      footerNote: "Simpan tiket saat keluar",
      lostNote: "",
      lostFee: 10000,
      graceMinutes: 10,
      printerMode: "AUTO",
      paperWidth: 58,
      btFilter: "",
      autoCut: true
    };
  }

  function getReceiptWidth() {
    const settings = readPrinterSettings();
    return Number(settings.paperWidth) === 80 ? 48 : 32;
  }

  function centerLine(text, width) {
    const clean = String(text || "").trim();
    if (!clean) return "";
    if (clean.length >= width) return clean.slice(0, width);
    const pad = Math.floor((width - clean.length) / 2);
    return " ".repeat(pad) + clean;
  }

  function dividerLine(width, char = "-") {
    return char.repeat(Math.max(16, width));
  }

  function buildMallHeader(docTitle) {
    const w = getReceiptWidth();
    const s = readPrinterSettings();
    const title = (s.appTitle || "E-PARKIR POS").toUpperCase();
    const building = (s.buildingName || "").trim();
    const address = (s.streetAddress || "").trim();

    const lines = [
      centerLine(title, w),
      building ? centerLine(building, w) : "",
      address ? centerLine(address, w) : "",
      dividerLine(w, "-"),
      centerLine(docTitle, w),
      dividerLine(w, "-")
    ];
    return lines.filter(Boolean).join("\n");
  }

  function buildDefaultPreviewText() {
    const w = getReceiptWidth();
    const s = readPrinterSettings();
    const motorCfg = typeof window.getTariffConfig === "function"
      ? window.getTariffConfig("MOTOR")
      : { first: Number(s.motorFirstRate ?? s.rateMotor) || 3000, next: Number(s.motorNextRate) || 2000 };
    const carCfg = typeof window.getTariffConfig === "function"
      ? window.getTariffConfig("MOBIL")
      : { first: Number(s.carFirstRate ?? s.rateMobil) || 5000, next: Number(s.carNextRate) || 3000 };
    const graceMin = Math.max(0, Number(s.graceMinutes ?? 10));
    const lostFee = Math.max(0, Number(s.lostFee ?? 10000));
    const lostNote = String(s.lostNote || "").trim();
    const footer = String(s.footerNote || "Simpan tiket saat keluar").trim();

    const body = [
      `Waktu     : ${safeShortDate(Date.now())}`,
      `Printer   : ${s.printerMode || "AUTO"} | ${Number(s.paperWidth) === 80 ? 80 : 58}mm`,
      `Grace     : ${graceMin} menit`,
      `Motor 1j  : ${safeRupiah(motorCfg.first)} (+${safeRupiah(motorCfg.next)}/j)`,
      `Mobil 1j  : ${safeRupiah(carCfg.first)} (+${safeRupiah(carCfg.next)}/j)`,
      `Denda Hlg : ${safeRupiah(lostFee)}`,
      lostNote ? `Ket. Denda: ${lostNote}` : "",
      dividerLine(w, "-"),
      centerLine(footer, w)
    ].filter(Boolean).join("\n");

    return `${buildMallHeader("PREVIEW STRUK & TARIF")}\n${body}`;
  }

  function buildEntryTicketText(ticket, isMember) {
    const w = getReceiptWidth();
    const s = readPrinterSettings();
    const tariffCfg = typeof getTariffConfig === "function"
      ? getTariffConfig(ticket.type)
      : { label: ticket.type || "Kendaraan" };
    const footer = (s.footerNote || "Simpan tiket saat keluar").trim();

    const body = [
      `No. Tiket : ${ticket.code}`,
      `Plat No.  : ${ticket.plate}${isMember ? " [MEMBER]" : ""}`,
      `Kendaraan : ${tariffCfg.label}`,
      `Masuk     : ${safeShortDate(ticket.entryMs)}`,
      ticket.note ? `Catatan   : ${ticket.note}` : "",
      dividerLine(w, "-"),
      centerLine(footer, w)
    ].filter(Boolean).join("\n");

    return `${buildMallHeader("TIKET MASUK KENDARAAN")}\n${body}`;
  }

  function buildExitReceiptText(record, calc) {
    const w = getReceiptWidth();
    const s = readPrinterSettings();
    const tariffCfg = typeof getTariffConfig === "function"
      ? getTariffConfig(record.type)
      : { label: record.type || "Kendaraan" };
    const footer = (s.footerNote || "Terima kasih atas kunjungan Anda").trim();
    const lostNoteText = (record.lostNote || s.lostNote || "").trim();

    const body = [
      `No. Struk : ${record.code}`,
      `Plat No.  : ${record.plate}${record.isMember ? " [MEMBER]" : ""}`,
      `Kendaraan : ${tariffCfg.label}`,
      `Masuk     : ${safeShortDate(record.entryMs)}`,
      `Keluar    : ${safeShortDate(record.exitMs)}`,
      `Durasi    : ${calc.hours}j ${calc.mins}m`,
      calc.inGrace ? `Status    : MASA TENGGANG (GRATIS)` : "",
      calc.lostFee > 0 ? `Denda     : ${safeRupiah(calc.lostFee)}` : "",
      calc.lostFee > 0 && lostNoteText ? `Ket.Denda : ${lostNoteText}` : "",
      dividerLine(w, "-"),
      `TOTAL     : ${safeRupiah(record.total)}`,
      `Bayar     : ${record.payMethod} (${safeRupiah(record.received)})`,
      `Kembali   : ${safeRupiah(record.change)}`,
      dividerLine(w, "-"),
      centerLine(footer, w)
    ].filter(Boolean).join("\n");

    return `${buildMallHeader("STRUK PEMBAYARAN PARKIR")}\n${body}`;
  }

  function sanitizeEscPosText(text) {
    return String(text || "")
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, " ");
  }

  function buildEscPosBytes(plainText) {
    const settings = readPrinterSettings();
    const encoder = new TextEncoder();
    const initCmd = [0x1B, 0x40];
    const safeText = sanitizeEscPosText(plainText);
    const bodyBytes = Array.from(encoder.encode(safeText + "\n\n\n"));
    const cutCmd = settings.autoCut !== false ? [0x1D, 0x56, 0x42, 0x00] : [];
    return new Uint8Array([...initCmd, ...bodyBytes, ...cutCmd]);
  }

  function uint8ToBase64(u8) {
    let bin = "";
    for (let i = 0; i < u8.length; i++) {
      bin += String.fromCharCode(u8[i]);
    }
    return btoa(bin);
  }

  function dispatchToAndroidPrinter(plainText, b64, mode, btFilter) {
    if (!window.AndroidPrinter) return false;
    try {
      if (mode === "USB") {
        return Boolean(window.AndroidPrinter.printUsbBase64 && window.AndroidPrinter.printUsbBase64(b64));
      }
      if (mode === "BT") {
        return Boolean(window.AndroidPrinter.printBluetoothBase64 && window.AndroidPrinter.printBluetoothBase64(btFilter, b64));
      }
      if (mode === "RAWBT") {
        return Boolean(window.AndroidPrinter.printRawBtText && window.AndroidPrinter.printRawBtText(plainText));
      }
      if (window.AndroidPrinter.printUsbBase64 && window.AndroidPrinter.printUsbBase64(b64)) return true;
      if (window.AndroidPrinter.printBluetoothBase64 && window.AndroidPrinter.printBluetoothBase64(btFilter, b64)) return true;
      if (window.AndroidPrinter.printRawBtText && window.AndroidPrinter.printRawBtText(plainText)) return true;
    } catch (err) {
      console.error("Printer bridge error:", err);
    }
    return false;
  }

  function sendToNativePrinter(plainText) {
    currentPreviewText = plainText;
    const settings = readPrinterSettings();
    const mode = settings.printerMode || "AUTO";
    const btFilter = settings.btFilter || "";
    const b64 = uint8ToBase64(buildEscPosBytes(plainText));

    if (dispatchToAndroidPrinter(plainText, b64, mode, btFilter)) {
      return true;
    }

    openPreviewModal(plainText);
    return false;
  }

  function syncPreviewLogo() {
    const logoImg = document.getElementById("previewLogoImg");
    if (!logoImg) return;
    let savedLogo = "";
    try {
      savedLogo = localStorage.getItem("eparkir_building_logo") || "";
    } catch (_) {}
    if (savedLogo) {
      logoImg.src = savedLogo;
      logoImg.classList.remove("hidden");
    } else {
      logoImg.removeAttribute("src");
      logoImg.classList.add("hidden");
    }
  }

  function openPreviewModal(textOverride) {
    const content = textOverride || buildDefaultPreviewText();
    currentPreviewText = content;
    syncPreviewLogo();

    const pre = document.getElementById("previewText");
    const modal = document.getElementById("previewModal");
    if (pre) pre.textContent = content;
    if (modal) modal.classList.remove("hidden");
  }

  function closePreviewModal(event) {
    if (event && event.target && event.target.id !== "previewModal") return;
    const modal = document.getElementById("previewModal");
    if (modal) modal.classList.add("hidden");
  }

  function sendCurrentPreviewToPrinter() {
    if (!currentPreviewText) return;
    const settings = readPrinterSettings();
    const mode = settings.printerMode || "AUTO";
    const btFilter = settings.btFilter || "";
    const b64 = uint8ToBase64(buildEscPosBytes(currentPreviewText));

    if (dispatchToAndroidPrinter(currentPreviewText, b64, mode, btFilter)) {
      closePreviewModal();
      return;
    }

    if (typeof window.posAlert === "function") {
      window.posAlert({
        title: "Struk Siap Dicetak",
        message: "Printer native belum merespons. Anda bisa menyalin teks struk berikut:",
        code: currentPreviewText
      });
    } else {
      alert("Struk siap dicetak:\n\n" + currentPreviewText);
    }
  }

  function testPrint() {
    const w = getReceiptWidth();
    const sample = [
      buildMallHeader("TEST PRINT THERMAL"),
      `Waktu   : ${safeShortDate(Date.now())}`,
      `Kertas  : ${w} mm`,
      `Status  : OK`,
      dividerLine(w, "-"),
      centerLine("Printer siap digunakan", w)
    ].join("\n");
    sendToNativePrinter(sample);
  }

  window.getReceiptWidth = getReceiptWidth;
  window.centerLine = centerLine;
  window.dividerLine = dividerLine;
  window.buildMallHeader = buildMallHeader;
  window.buildEntryTicketText = buildEntryTicketText;
  window.buildExitReceiptText = buildExitReceiptText;
  window.buildEscPosBytes = buildEscPosBytes;
  window.uint8ToBase64 = uint8ToBase64;
  window.sendToNativePrinter = sendToNativePrinter;
  window.openPreviewModal = openPreviewModal;
  window.closePreviewModal = closePreviewModal;
  window.sendCurrentPreviewToPrinter = sendCurrentPreviewToPrinter;
  window.testPrint = testPrint;
})();
