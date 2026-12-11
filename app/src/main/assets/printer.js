function ensurePreviewLogoElement() {
  let logoImg = document.getElementById("previewLogoImg");
  if (logoImg) return logoImg;

  const modal = document.getElementById("previewModal");
  if (!modal) return null;

  const pre = modal.querySelector("pre") || document.getElementById("previewText") || document.getElementById("previewReceiptText");
  logoImg = document.createElement("img");
  logoImg.id = "previewLogoImg";
  logoImg.alt = "Logo Gedung";
  logoImg.style.maxHeight = "56px";
  logoImg.style.maxWidth = "180px";
  logoImg.style.objectFit = "contain";
  logoImg.style.display = "block";
  logoImg.style.margin = "0 auto 10px auto";
  logoImg.classList.add("hidden");

  if (pre && pre.parentNode) {
    pre.parentNode.insertBefore(logoImg, pre);
  } else {
    modal.insertBefore(logoImg, modal.firstChild);
  }
  return logoImg;
}

function syncPreviewLogo() {
  const logoImg = ensurePreviewLogoElement();
  if (!logoImg) return;

  let savedLogo = "";
  try {
    savedLogo = localStorage.getItem("eparkir_building_logo") || "";
    if (!savedLogo && typeof readPrinterSettings === "function") {
      const s = readPrinterSettings() || {};
      savedLogo = s.buildingLogo || s.logo || s.logoDataUrl || "";
    }
    if (!savedLogo) {
      const cfgLogo = document.getElementById("cfgLogoPreview");
      const headerLogo = document.getElementById("headerBrandLogo");
      savedLogo = (cfgLogo && cfgLogo.getAttribute("src")) ||
                  (headerLogo && headerLogo.getAttribute("src")) || "";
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

function dispatchSelectedPrinter(mode, btDeviceName) {
  if (!currentPreviewText) return;
  const b64 = uint8ToBase64(buildEscPosBytes(currentPreviewText));
  const ok = dispatchToAndroidPrinter(currentPreviewText, b64, mode, btDeviceName || "");
  closePrinterPickerModal();

  if (ok) {
    closePreviewModal();
    if (typeof window.posToast === "function") {
      window.posToast("Mencetak via " + mode + (btDeviceName ? " (" + btDeviceName + ")" : ""));
    }
  } else if (typeof window.posAlert === "function") {
    window.posAlert({
      title: "Gagal Terhubung ke Printer",
      message: "Tidak dapat terhubung ke " + mode + (btDeviceName ? " (" + btDeviceName + ")" : "") + ". Pastikan printer aktif / ter-pair.",
      code: currentPreviewText
    });
  }
}

function closePrinterPickerModal() {
  const picker = document.getElementById("posPrinterPickerModal");
  if (picker) picker.remove();
}

function openPrinterPickerModal() {
  closePrinterPickerModal();

  let btDevices = [];
  let hasUsb = false;
  try {
    if (window.AndroidPrinter && typeof window.AndroidPrinter.getPrinterTargetsJson === "function") {
      const parsed = JSON.parse(window.AndroidPrinter.getPrinterTargetsJson() || "{}");
      hasUsb = Boolean(parsed.hasUsb);
      btDevices = Array.isArray(parsed.bluetoothDevices) ? parsed.bluetoothDevices : [];
    }
  } catch (_) {}

  const overlay = document.createElement("div");
  overlay.id = "posPrinterPickerModal";
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.background = "rgba(15, 23, 42, 0.65)";
  overlay.style.display = "flex";
  overlay.style.alignItems = "center";
  overlay.style.justifyContent = "center";
  overlay.style.padding = "16px";
  overlay.style.zIndex = "99999";

  const box = document.createElement("div");
  box.style.width = "100%";
  box.style.maxWidth = "360px";
  box.style.background = "#ffffff";
  box.style.color = "#0f172a";
  box.style.borderRadius = "14px";
  box.style.padding = "16px";
  box.style.boxShadow = "0 12px 30px rgba(0,0,0,0.25)";

  const title = document.createElement("div");
  title.textContent = "Pilih Jalur / Printer";
  title.style.fontWeight = "700";
  title.style.fontSize = "16px";
  title.style.marginBottom = "12px";
  box.appendChild(title);

  const addOptionBtn = (label, onClick) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.style.display = "block";
    btn.style.width = "100%";
    btn.style.textAlign = "left";
    btn.style.padding = "10px 12px";
    btn.style.marginBottom = "8px";
    btn.style.borderRadius = "8px";
    btn.style.border = "1px solid #cbd5e1";
    btn.style.background = "#f8fafc";
    btn.style.color = "#0f172a";
    btn.style.fontWeight = "600";
    btn.onclick = onClick;
    box.appendChild(btn);
  };

  addOptionBtn(
    hasUsb ? "USB OTG (Printer Terdeteksi)" : "USB OTG (Cek Koneksi)",
    () => dispatchSelectedPrinter("USB", "")
  );

  if (btDevices.length > 0) {
    btDevices.forEach((devName) => {
      addOptionBtn("Bluetooth: " + devName, () => dispatchSelectedPrinter("BT", devName));
    });
  } else {
    addOptionBtn("Bluetooth (Default / Ter-pair)", () => dispatchSelectedPrinter("BT", ""));
  }

  addOptionBtn("RawBT Printer", () => dispatchSelectedPrinter("RAWBT", ""));

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "Batal";
  cancelBtn.style.display = "block";
  cancelBtn.style.width = "100%";
  cancelBtn.style.padding = "9px 12px";
  cancelBtn.style.borderRadius = "8px";
  cancelBtn.style.border = "none";
  cancelBtn.style.background = "#e2e8f0";
  cancelBtn.style.color = "#0f172a";
  cancelBtn.style.fontWeight = "600";
  cancelBtn.onclick = closePrinterPickerModal;
  box.appendChild(cancelBtn);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function sendCurrentPreviewToPrinter() {
  if (!currentPreviewText) return;
  openPrinterPickerModal();
}
