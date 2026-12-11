function ensurePreviewLogoElement() {
  var logoImg = document.getElementById("previewLogoImg");
  if (logoImg) return logoImg;

  var modal = document.getElementById("previewModal");
  if (!modal) return null;

  var pre =
    document.getElementById("previewText") ||
    document.getElementById("previewReceiptText") ||
    modal.querySelector("pre");

  logoImg = document.createElement("img");
  logoImg.id = "previewLogoImg";
  logoImg.alt = "Logo Gedung";
  logoImg.style.maxHeight = "56px";
  logoImg.style.maxWidth = "150px";
  logoImg.style.objectFit = "contain";
  logoImg.style.display = "block";
  logoImg.style.margin = "0 auto 8px auto";
  logoImg.classList.add("hidden");

  if (pre && pre.parentNode) {
    pre.parentNode.insertBefore(logoImg, pre);
  } else {
    modal.insertBefore(logoImg, modal.firstChild);
  }
  return logoImg;
}

function getSavedBuildingLogoSrc() {
  try {
    var saved = localStorage.getItem("eparkir_building_logo") || "";
    if (saved) return saved;
    if (typeof readPrinterSettings === "function") {
      var s = readPrinterSettings() || {};
      if (s.buildingLogo || s.logo || s.logoDataUrl) {
        return s.buildingLogo || s.logo || s.logoDataUrl;
      }
    }
    var cfgLogo = document.getElementById("cfgLogoPreview");
    var headerLogo = document.getElementById("headerBrandLogo");
    return (
      (cfgLogo && cfgLogo.getAttribute("src")) ||
      (headerLogo && headerLogo.getAttribute("src")) ||
      ""
    );
  } catch (_) {
    return "";
  }
}

function syncPreviewLogo() {
  var logoImg = ensurePreviewLogoElement();
  if (!logoImg) return;

  var savedLogo = getSavedBuildingLogoSrc();
  if (savedLogo) {
    logoImg.src = savedLogo;
    logoImg.classList.remove("hidden");
    logoImg.style.display = "block";
    logoImg.style.visibility = "visible";
    logoImg.style.opacity = "1";
  } else {
    logoImg.removeAttribute("src");
    logoImg.classList.add("hidden");
    logoImg.style.display = "none";
  }
}

if (typeof window.openPreviewModal === "function" && !window.__previewLogoWrapped) {
  window.__previewLogoWrapped = true;
  var __origOpenPreviewModal = window.openPreviewModal;
  window.openPreviewModal = function (text) {
    var res = __origOpenPreviewModal.apply(this, arguments);
    syncPreviewLogo();
    return res;
  };
}

function buildEscPosRasterLogoBytes(imgElement, paperWidthMm) {
  if (!imgElement || !imgElement.naturalWidth || !imgElement.naturalHeight) {
    return null;
  }

  var is80mm = Number(paperWidthMm) === 80;
  var maxWidthDots = is80mm ? 288 : 200;
  var bytesPerRow = Math.max(1, Math.floor(maxWidthDots / 8));
  var targetWidth = bytesPerRow * 8;
  var ratio = imgElement.naturalHeight / imgElement.naturalWidth;
  var targetHeight = Math.max(8, Math.min(240, Math.round(targetWidth * ratio)));

  var canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  var ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(imgElement, 0, 0, targetWidth, targetHeight);

  var imgData = ctx.getImageData(0, 0, targetWidth, targetHeight).data;
  var rasterData = new Uint8Array(bytesPerRow * targetHeight);

  for (var y = 0; y < targetHeight; y++) {
    for (var x = 0; x < targetWidth; x++) {
      var idx = (y * targetWidth + x) * 4;
      var r = imgData[idx];
      var g = imgData[idx + 1];
      var b = imgData[idx + 2];
      var a = imgData[idx + 3];
      var luminance = a < 128 ? 255 : (0.299 * r + 0.587 * g + 0.114 * b);
      if (luminance < 160) {
        var byteIdx = y * bytesPerRow + Math.floor(x / 8);
        var bitMask = 1 << (7 - (x % 8));
        rasterData[byteIdx] |= bitMask;
      }
    }
  }

  var xL = bytesPerRow & 0xff;
  var xH = (bytesPerRow >> 8) & 0xff;
  var yL = targetHeight & 0xff;
  var yH = (targetHeight >> 8) & 0xff;

  var headerCmd = [0x1b, 0x61, 0x01, 0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH];
  var footerCmd = [0x0a, 0x1b, 0x61, 0x00];

  var out = new Uint8Array(headerCmd.length + rasterData.length + footerCmd.length);
  out.set(headerCmd, 0);
  out.set(rasterData, headerCmd.length);
  out.set(footerCmd, headerCmd.length + rasterData.length);
  return out;
}

function combineUint8Arrays(arrays) {
  var totalLen = 0;
  for (var i = 0; i < arrays.length; i++) {
    if (arrays[i]) totalLen += arrays[i].length;
  }
  var result = new Uint8Array(totalLen);
  var offset = 0;
  for (var j = 0; j < arrays.length; j++) {
    if (arrays[j]) {
      result.set(arrays[j], offset);
      offset += arrays[j].length;
    }
  }
  return result;
}

function buildEscPosBytesWithLogo(receiptText) {
  var textBytes = typeof buildEscPosBytes === "function"
    ? buildEscPosBytes(receiptText)
    : new TextEncoder().encode(String(receiptText || ""));
  var logoSrc = getSavedBuildingLogoSrc();
  var previewImg = document.getElementById("previewLogoImg");
  var settings = typeof readPrinterSettings === "function" ? (readPrinterSettings() || {}) : {};
  var paperWidth = Number(settings.paperWidth) || 58;

  if (!logoSrc) {
    return textBytes;
  }

  var sourceImg =
    previewImg && previewImg.complete && previewImg.naturalWidth > 0
      ? previewImg
      : null;

  if (sourceImg) {
    var logoBytes = buildEscPosRasterLogoBytes(sourceImg, paperWidth);
    if (logoBytes) {
      return combineUint8Arrays([logoBytes, textBytes]);
    }
  }

  return textBytes;
}

function updatePrinterConnectionBanner(text, isError) {
  var badge = document.getElementById("printerStatusBadge");
  if (badge) {
    badge.textContent = text;
    badge.style.color = isError ? "#fca5a5" : "";
  }
  if (typeof window.posToast === "function") {
    window.posToast(text);
  }
}

window.onNativePrinterResult = function onNativePrinterResult(ok, message) {
  var cleanMsg = String(message || (ok ? "Terhubung ke printer" : "Gagal terhubung ke printer"));
  updatePrinterConnectionBanner(ok ? "Printer: " + cleanMsg : "Gagal: " + cleanMsg, !ok);
};

function closePrinterPickerModal() {
  var picker = document.getElementById("posPrinterPickerModal");
  if (picker) picker.remove();
}

function dispatchSelectedPrinter(mode, btDeviceName) {
  if (!currentPreviewText) return;

  var targetLabel =
    mode === "BT" && btDeviceName
      ? "Bluetooth (" + btDeviceName + ")"
      : mode === "USB"
        ? "USB OTG"
        : mode === "RAWBT"
          ? "RawBT"
          : mode;

  updatePrinterConnectionBanner("Menghubungkan ke " + targetLabel + "...", false);

  var payloadBytes = buildEscPosBytesWithLogo(currentPreviewText);
  var b64 = uint8ToBase64(payloadBytes);
  var ok = dispatchToAndroidPrinter(currentPreviewText, b64, mode, btDeviceName || "");
  closePrinterPickerModal();

  if (ok) {
    updatePrinterConnectionBanner("Terhubung & dikirim ke " + targetLabel, false);
    if (typeof closePreviewModal === "function") {
      closePreviewModal();
    }
  } else {
    updatePrinterConnectionBanner("Gagal terhubung ke " + targetLabel, true);
    if (typeof window.posAlert === "function") {
      window.posAlert({
        title: "Gagal Terhubung ke Printer",
        message:
          "Tidak dapat terhubung ke " +
          targetLabel +
          ". Pastikan printer menyala / ter-pair / kabel OTG terpasang.",
        code: currentPreviewText
      });
    } else {
      alert("Gagal terhubung ke " + targetLabel);
    }
  }
}

function openPrinterPickerModal() {
  if (!currentPreviewText) {
    if (typeof window.posAlert === "function") {
      window.posAlert({
        title: "Preview Kosong",
        message: "Tidak ada teks struk untuk dicetak."
      });
    }
    return;
  }

  closePrinterPickerModal();

  var btDevices = [];
  var hasUsb = false;
  try {
    if (window.AndroidPrinter && typeof window.AndroidPrinter.getPrinterTargetsJson === "function") {
      var rawInfo = window.AndroidPrinter.getPrinterTargetsJson() || "{}";
      var parsed = JSON.parse(rawInfo);
      hasUsb = Boolean(parsed.hasUsb);
      btDevices = Array.isArray(parsed.bluetoothDevices) ? parsed.bluetoothDevices : [];
    }
  } catch (_) {}

  var overlay = document.createElement("div");
  overlay.id = "posPrinterPickerModal";
  overlay.style.cssText =
    "position:fixed;inset:0;background:rgba(15,23,42,0.72);display:flex;align-items:center;justify-content:center;padding:16px;z-index:2147483647;";

  var box = document.createElement("div");
  box.style.cssText =
    "width:100%;max-width:360px;background:#ffffff;color:#0f172a;border-radius:14px;padding:16px;box-shadow:0 16px 36px rgba(0,0,0,0.35);";

  var title = document.createElement("div");
  title.textContent = "Pilih Jalur / Printer";
  title.style.cssText = "font-weight:700;font-size:16px;margin-bottom:4px;color:#0f172a;";
  box.appendChild(title);

  var sub = document.createElement("div");
  sub.textContent = "Pilih jalur cetak untuk menghubungkan printer:";
  sub.style.cssText = "font-size:12px;color:#475569;margin-bottom:12px;";
  box.appendChild(sub);

  function addOptionBtn(label, onClick) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.style.cssText =
      "display:block;width:100%;text-align:left;padding:10px 12px;margin-bottom:8px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:13px;font-weight:600;cursor:pointer;";
    btn.onclick = onClick;
    box.appendChild(btn);
  }

  addOptionBtn(
    hasUsb ? "USB OTG (Printer Terdeteksi)" : "USB OTG (Cek Koneksi)",
    function () { dispatchSelectedPrinter("USB", ""); }
  );

  if (btDevices.length > 0) {
    btDevices.forEach(function (devName) {
      addOptionBtn(
        "Bluetooth: " + devName,
        function () { dispatchSelectedPrinter("BT", devName); }
      );
    });
  } else {
    addOptionBtn(
      "Bluetooth (Default / Ter-pair)",
      function () { dispatchSelectedPrinter("BT", ""); }
    );
  }

  addOptionBtn(
    "RawBT Printer",
    function () { dispatchSelectedPrinter("RAWBT", ""); }
  );

  var cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "Batal";
  cancelBtn.style.cssText =
    "display:block;width:100%;padding:9px 12px;margin-top:4px;border-radius:8px;border:none;background:#e2e8f0;color:#0f172a;font-size:13px;font-weight:600;cursor:pointer;";
  cancelBtn.onclick = closePrinterPickerModal;
  box.appendChild(cancelBtn);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function sendCurrentPreviewToPrinter() {
  if (!currentPreviewText) return;
  openPrinterPickerModal();
}

window.syncPreviewLogo = syncPreviewLogo;
window.openPrinterPickerModal = openPrinterPickerModal;
window.sendCurrentPreviewToPrinter = sendCurrentPreviewToPrinter;
