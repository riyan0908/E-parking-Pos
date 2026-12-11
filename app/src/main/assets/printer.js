  function syncPreviewLogo() {
    const logoImg = document.getElementById("previewLogoImg");
    if (!logoImg) return;
    let savedLogo = "";
    try {
      savedLogo = localStorage.getItem("eparkir_building_logo") || "";
      if (!savedLogo) {
        const s = readPrinterSettings();
        savedLogo = s.buildingLogo || s.logo || s.logoDataUrl || "";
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

  function sendCurrentPreviewToPrinter() {
    if (!currentPreviewText) return;
    const settings = readPrinterSettings();
    const mode = settings.printerMode || "AUTO";
    const btFilter = settings.btFilter || "";
    const b64 = uint8ToBase64(buildEscPosBytes(currentPreviewText));

    if (dispatchToAndroidPrinter(currentPreviewText, b64, mode, btFilter)) {
      closePreviewModal();
      if (typeof window.posToast === "function") {
        window.posToast("Perintah cetak dikirim ke printer");
      }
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
