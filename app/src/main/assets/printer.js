function syncPreviewLogo() {
  const logoImg = document.getElementById("previewLogoImg");
  if (!logoImg) return;

  let savedLogo = "";
  try {
    savedLogo = localStorage.getItem("eparkir_building_logo") || "";
    if (!savedLogo && typeof readPrinterSettings === "function") {
      const s = readPrinterSettings() || {};
      savedLogo = s.buildingLogo || s.logo || s.logoDataUrl || "";
    }
    if (!savedLogo) {
      const headerLogo = document.getElementById("headerBrandLogo");
      const cfgLogo = document.getElementById("cfgLogoPreview");
      savedLogo = (headerLogo && headerLogo.getAttribute("src")) ||
                  (cfgLogo && cfgLogo.getAttribute("src")) || "";
    }
  } catch (_) {}

  if (savedLogo) {
    logoImg.src = savedLogo;
    logoImg.classList.remove("hidden");
  } else {
    logoImg.removeAttribute("src");
    logoImg.classList.add("hidden");
  }
}

function executePrintWithTarget(targetType, btDeviceName) {
  if (!currentPreviewText) return;
  const settings = typeof readPrinterSettings === "function" ? readPrinterSettings() : {};
  const b64 = uint8ToBase64(buildEscPosBytes(currentPreviewText));
  const chosenMode = targetType || settings.printerMode || "AUTO";
  const chosenFilter = btDeviceName !== undefined ? btDeviceName : (settings.btFilter || "");

  if (dispatchToAndroidPrinter(currentPreviewText, b64, chosenMode, chosenFilter)) {
    closePreviewModal();
    if (typeof window.posToast === "function") {
      window.posToast("Mengirim ke printer (" + chosenMode + (chosenFilter ? ": " + chosenFilter : "") + ")...");
    }
    return;
  }

  if (typeof window.posAlert === "function") {
    window.posAlert({
      title: "Printer Belum Terhubung",
      message: "Tidak dapat terhubung ke printer native. Salin teks struk berikut jika perlu:",
      code: currentPreviewText
    });
  } else {
    alert("Printer belum terhubung:\n\n" + currentPreviewText);
  }
}

function sendCurrentPreviewToPrinter() {
  if (!currentPreviewText) return;

  var btDevices = [];
  var hasUsb = false;
  try {
    if (window.AndroidPrinter && typeof window.AndroidPrinter.getPrinterTargetsJson === "function") {
      var rawInfo = window.AndroidPrinter.getPrinterTargetsJson();
      var parsed = JSON.parse(rawInfo || "{}");
      hasUsb = Boolean(parsed.hasUsb);
      btDevices = Array.isArray(parsed.bluetoothDevices) ? parsed.bluetoothDevices : [];
    }
  } catch (_) {}

  if (typeof window.posAlert === "function") {
    var choices = [];
    if (hasUsb) {
      choices.push("USB OTG");
    }
    btDevices.forEach(function (name) {
      if (name) choices.push("BT: " + name);
    });
    choices.push("RawBT");

    var summaryLines = ["Pilih jalur / perangkat printer:"];
    choices.forEach(function (item, idx) {
      summaryLines.push((idx + 1) + ". " + item);
    });

    window.posAlert({
      title: "Pilih Printer",
      message: summaryLines.join("\n"),
      code: currentPreviewText
    });
  }

  executePrintWithTarget(null, undefined);
}
