let currentPreviewText = "";

function getReceiptWidth() {
  const settings = typeof getSettings === "function" ? getSettings() : { paperWidth: 58 };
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
  const s = typeof getSettings === "function" ? getSettings() : {};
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

function buildEntryTicketText(ticket, isMember) {
  const w = getReceiptWidth();
  const s = typeof getSettings === "function" ? getSettings() : {};
  const tariffCfg = typeof getTariffConfig === "function" ? getTariffConfig(ticket.type) : { label: ticket.type };
  const footer = (s.footerNote || "Simpan tiket saat keluar").trim();

  const body = [
    `No. Tiket : ${ticket.code}`,
    `Plat No.  : ${ticket.plate}${isMember ? " [MEMBER]" : ""}`,
    `Kendaraan : ${tariffCfg.label}`,
    `Masuk     : ${formatShortDate(ticket.entryMs)}`,
    ticket.note ? `Catatan   : ${ticket.note}` : "",
    dividerLine(w, "-"),
    centerLine(footer, w)
  ].filter(Boolean).join("\n");

  return `${buildMallHeader("TIKET MASUK KENDARAAN")}\n${body}`;
}

function buildExitReceiptText(record, calc) {
  const w = getReceiptWidth();
  const s = typeof getSettings === "function" ? getSettings() : {};
  const tariffCfg = typeof getTariffConfig === "function" ? getTariffConfig(record.type) : { label: record.type };
  const footer = (s.footerNote || "Terima kasih atas kunjungan Anda").trim();

  const body = [
    `No. Struk : ${record.code}`,
    `Plat No.  : ${record.plate}${record.isMember ? " [MEMBER]" : ""}`,
    `Kendaraan : ${tariffCfg.label}`,
    `Masuk     : ${formatShortDate(record.entryMs)}`,
    `Keluar    : ${formatShortDate(record.exitMs)}`,
    `Durasi    : ${calc.hours}j ${calc.mins}m`,
    calc.inGrace ? `Status    : MASA TENGGANG (GRATIS)` : "",
    calc.lostFee > 0 ? `Denda     : ${formatRupiah(calc.lostFee)}` : "",
    dividerLine(w, "-"),
    `TOTAL     : ${formatRupiah(record.total)}`,
    `Bayar     : ${record.payMethod} (${formatRupiah(record.received)})`,
    `Kembali   : ${formatRupiah(record.change)}`,
    dividerLine(w, "-"),
    centerLine(footer, w)
  ].filter(Boolean).join("\n");

  return `${buildMallHeader("STRUK PEMBAYARAN PARKIR")}\n${body}`;
}

function buildEscPosBytes(plainText) {
  const settings = typeof getSettings === "function" ? getSettings() : { autoCut: true };
  const encoder = new TextEncoder();
  const initCmd = [0x1B, 0x40];
  const bodyBytes = Array.from(encoder.encode(plainText + "\n\n\n"));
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

function sendToNativePrinter(plainText) {
  currentPreviewText = plainText;
  const settings = typeof getSettings === "function"
    ? getSettings()
    : { printerMode: "AUTO", btFilter: "" };
  const mode = settings.printerMode || "AUTO";
  const btFilter = settings.btFilter || "";
  const b64 = uint8ToBase64(buildEscPosBytes(plainText));

  if (window.AndroidPrinter) {
    try {
      if (mode === "USB") {
        if (window.AndroidPrinter.printUsbBase64(b64)) return true;
      } else if (mode === "BT") {
        if (window.AndroidPrinter.printBluetoothBase64(btFilter, b64)) return true;
      } else if (mode === "RAWBT") {
        if (window.AndroidPrinter.printRawBtText(plainText)) return true;
      } else {
        if (window.AndroidPrinter.printUsbBase64 && window.AndroidPrinter.printUsbBase64(b64)) return true;
        if (window.AndroidPrinter.printBluetoothBase64 && window.AndroidPrinter.printBluetoothBase64(btFilter, b64)) return true;
        if (window.AndroidPrinter.printRawBtText && window.AndroidPrinter.printRawBtText(plainText)) return true;
      }
    } catch (err) {
      console.error("Printer bridge error:", err);
    }
  }

  openPreviewModal(plainText);
  return false;
}

function openPreviewModal(textOverride) {
  const sample = textOverride || buildExitReceiptText(
    {
      code: "PRK-000123",
      plate: "B 1234 XYZ",
      type: "MOBIL",
      isMember: false,
      entryMs: Date.now() - 7200000,
      exitMs: Date.now(),
      payMethod: "TUNAI",
      received: 20000,
      change: 10000
    },
    { hours: 2, mins: 0, inGrace: false, lostFee: 0, total: 10000 }
  );
  currentPreviewText = sample;
  const pre = document.getElementById("previewText");
  const modal = document.getElementById("previewModal");
  if (pre) pre.textContent = sample;
  if (modal) modal.classList.remove("hidden");
}

function closePreviewModal(event) {
  if (event && event.target && event.target.id !== "previewModal") return;
  const modal = document.getElementById("previewModal");
  if (modal) modal.classList.add("hidden");
}

function sendCurrentPreviewToPrinter() {
  if (!currentPreviewText) return;
  const b64 = uint8ToBase64(buildEscPosBytes(currentPreviewText));
  if (window.AndroidPrinter) {
    try {
      if (window.AndroidPrinter.printUsbBase64 && window.AndroidPrinter.printUsbBase64(b64)) {
        closePreviewModal();
        return;
      }
      if (window.AndroidPrinter.printBluetoothBase64 && window.AndroidPrinter.printBluetoothBase64("", b64)) {
        closePreviewModal();
        return;
      }
      if (window.AndroidPrinter.printRawBtText && window.AndroidPrinter.printRawBtText(currentPreviewText)) {
        closePreviewModal();
        return;
      }
    } catch (_) {}
  }
  alert("Struk siap dicetak:\n\n" + currentPreviewText);
}

function testPrint() {
  const w = getReceiptWidth();
  const sample = [
    buildMallHeader("TEST PRINT THERMAL"),
    `Waktu   : ${formatShortDate(Date.now())}`,
    `Kertas  : ${w} mm`,
    `Status  : OK`,
    dividerLine(w, "-"),
    centerLine("Printer siap digunakan", w)
  ].join("\n");
  sendToNativePrinter(sample);
}
