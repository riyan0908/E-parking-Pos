function showResetNotice(title, message) {
  if (typeof window !== "undefined" && typeof window.posAlert === "function") {
    window.posAlert({
      title: title || "Reset Password",
      message: String(message || "")
    });
    return;
  }
  alert(String(message || ""));
}

export async function requestPasswordReset(authInstance, emailInput) {
  const email = String(emailInput || "").trim();
  if (!email) {
    showResetNotice(
      "Email Wajib Diisi",
      "Masukkan alamat email akun terlebih dahulu sebelum menekan Lupa Password."
    );
    return false;
  }

  const compatAuth =
    authInstance ||
    (typeof window !== "undefined" && window.firebase && window.firebase.apps?.length
      ? window.firebase.auth()
      : null);

  if (!compatAuth || typeof compatAuth.sendPasswordResetEmail !== "function") {
    showResetNotice(
      "Layanan Belum Siap",
      "Konfigurasi Firebase Auth belum tersedia."
    );
    return false;
  }

  try {
    await compatAuth.sendPasswordResetEmail(email);
    showResetNotice(
      "Email Reset Terkirim",
      "Tautan reset password telah dikirim ke " +
        email +
        ". Silakan cek kotak masuk atau folder Spam."
    );
    return true;
  } catch (err) {
    showResetNotice(
      "Gagal Kirim Reset",
      "Tidak dapat mengirim email reset password: " +
        (err && err.message ? err.message : String(err))
    );
    return false;
  }
}

export function bindForgotPasswordButton({
  auth,
  getEmailValue,
  buttonIds = ["btn-forgot-password-compat", "btn-forgot-password"]
} = {}) {
  const ids = Array.isArray(buttonIds) ? buttonIds : [buttonIds];
  const buttons = ids
    .map((id) => document.getElementById(id))
    .filter((el) => Boolean(el));

  buttons.forEach((btn) => {
    if (btn.dataset.boundForgot === "1") return;
    btn.dataset.boundForgot = "1";
    btn.type = "button";
    btn.style.pointerEvents = "auto";
    btn.style.touchAction = "manipulation";

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const currentEmail =
        typeof getEmailValue === "function"
          ? getEmailValue()
          : document.getElementById("login-email")?.value || "";

      btn.disabled = true;
      try {
        await requestPasswordReset(auth, currentEmail);
      } finally {
        btn.disabled = false;
      }
    });
  });
}
