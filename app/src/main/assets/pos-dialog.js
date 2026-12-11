(function () {
  var pendingConfirmCallback = null;
  var dialogQueue = [];
  var isDialogOpen = false;

  window.posToast = function posToast(msg) {
    var el = document.getElementById("posToastBanner");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.remove("hidden");
    clearTimeout(window.__posToastTimer);
    window.__posToastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2400);
  };

  function processNextDialog() {
    if (isDialogOpen || !dialogQueue.length) return;
    var item = dialogQueue.shift();
    var modal = document.getElementById("posDialogModal");
    var titleEl = document.getElementById("posDialogTitle");
    var msgEl = document.getElementById("posDialogMessage");
    var codeEl = document.getElementById("posDialogCode");
    var copyBtn = document.getElementById("posDialogCopyBtn");
    var cancelBtn = document.getElementById("posDialogCancelBtn");
    var okBtn = document.getElementById("posDialogOkBtn");

    if (!modal || !okBtn) {
      if (item.type === "confirm" && typeof item.onConfirm === "function") {
        item.onConfirm(true);
      } else {
        window.posToast(item.message || "");
      }
      return;
    }

    isDialogOpen = true;
    pendingConfirmCallback = item.type === "confirm" && typeof item.onConfirm === "function"
      ? item.onConfirm
      : null;

    if (titleEl) {
      titleEl.textContent = item.title || (item.type === "confirm" ? "Konfirmasi" : "E-Parkir POS");
    }
    if (msgEl) msgEl.textContent = item.message || "";

    if (codeEl) {
      if (item.code) {
        codeEl.textContent = item.code;
        codeEl.classList.remove("hidden");
      } else {
        codeEl.textContent = "";
        codeEl.classList.add("hidden");
      }
    }

    if (copyBtn) copyBtn.classList.toggle("hidden", !item.code);

    if (item.type === "confirm") {
      if (cancelBtn) {
        cancelBtn.textContent = item.cancelText || "Batalkan";
        cancelBtn.classList.remove("hidden");
        cancelBtn.onclick = function () {
          finishCurrentDialog(false);
        };
      }
      okBtn.textContent = item.okText || "Lanjutkan";
      okBtn.className = "btn btn-danger btn-sm";
      okBtn.onclick = function () {
        finishCurrentDialog(true);
      };
    } else {
      if (cancelBtn) cancelBtn.classList.add("hidden");
      okBtn.textContent = item.okText || "OK";
      okBtn.className = "btn btn-primary btn-sm";
      okBtn.onclick = function () {
        finishCurrentDialog(true);
      };
    }

    modal.classList.remove("hidden");
  }

  function finishCurrentDialog(resultVal) {
    var modal = document.getElementById("posDialogModal");
    if (modal) modal.classList.add("hidden");
    var cb = pendingConfirmCallback;
    pendingConfirmCallback = null;
    isDialogOpen = false;
    if (typeof cb === "function") {
      try {
        cb(Boolean(resultVal));
      } catch (_) {}
    }
    processNextDialog();
  }

  window.closePosDialog = function closePosDialog(event) {
    if (event && event.target && event.target.id !== "posDialogModal") return;
    finishCurrentDialog(false);
  };

  window.copyPosDialogCode = function copyPosDialogCode() {
    var codeEl = document.getElementById("posDialogCode");
    var text = codeEl ? codeEl.textContent || "" : "";
    if (!text) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        window.posToast("Teks disalin ke clipboard");
      }).catch(function () {
        window.posToast("Gagal menyalin otomatis");
      });
    } else {
      window.posToast("Salin manual dari kotak teks");
    }
  };

  window.posAlert = function posAlert(optionsOrMessage, detailCode, titleText) {
    var opts = typeof optionsOrMessage === "object" && optionsOrMessage !== null
      ? optionsOrMessage
      : {
          title: titleText || "E-Parkir POS",
          message: String(optionsOrMessage || ""),
          code: detailCode || ""
        };

    dialogQueue.push({
      type: "alert",
      title: opts.title || "E-Parkir POS",
      message: opts.message || "",
      code: opts.code || "",
      okText: opts.okText || "OK"
    });
    processNextDialog();
  };

  window.posConfirm = function posConfirm(message, onConfirm, titleText, okText, cancelText) {
    var opts = typeof message === "object" && message !== null
      ? message
      : {
          title: titleText || "Konfirmasi",
          message: String(message || ""),
          onConfirm: onConfirm,
          okText: okText || "Lanjutkan",
          cancelText: cancelText || "Batalkan"
        };

    dialogQueue.push({
      type: "confirm",
      title: opts.title || "Konfirmasi",
      message: opts.message || "",
      onConfirm: opts.onConfirm,
      okText: opts.okText || "Lanjutkan",
      cancelText: opts.cancelText || "Batalkan"
    });
    processNextDialog();
  };

  window.alert = function (msg) {
    window.posAlert(msg);
  };

  window.confirm = function (msg) {
    window.posConfirm(String(msg || ""), null, "Konfirmasi");
    return false;
  };
})();
