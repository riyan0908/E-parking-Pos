import { sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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
    showResetNotice("Email Wajib Diisi", "Masukkan alamat email akun terlebih dahulu sebelum menekan Lupa Password.");
    return false;
  }

  if (!authInstance) {
    showResetNotice("Layanan Belum Siap", "Konfigurasi Firebase Auth belum tersedia.");
    return false;
  }

  try {
    await sendPasswordResetEmail(authInstance, email);
    showResetNotice(
      "Email Reset Terkirim",
      "Tautan reset password telah dikirim ke " + email + ". Silakan cek kotak masuk atau folder Spam."
    );
    return true;
  } catch (err) {
    showResetNotice(
      "Gagal Kirim Reset",
      "Tidak dapat mengirim email reset password: " + (err && err.message ? err.message : String(err))
    );
    return false;
  }
}

export function bindForgotPasswordButton({ auth, getEmailValue, buttonId = "btn-forgot-password" } = {}) {
  const form = document.getElementById("login-form");
  let btn = document.getElementById(buttonId);

  if (!btn && form) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = buttonId;
    btn.className = "btn btn-ghost btn-sm";
    btn.textContent = "Lupa Password?";
    const registerBtn = document.getElementById("btn-go-register");
    if (registerBtn && registerBtn.parentElement) {
      registerBtn.insertAdjacentElement("beforebegin", btn);
    } else {
      form.appendChild(btn);
    }
  }

  if (!btn || btn.dataset.boundForgot === "1") return;
  btn.dataset.boundForgot = "1";

  btn.addEventListener("click", async () => {
    const currentEmail = typeof getEmailValue === "function"
      ? getEmailValue()
      : (document.getElementById("login-email")?.value || "");

    btn.disabled = true;
    try {
      await requestPasswordReset(auth, currentEmail);
    } finally {
      btn.disabled = false;
    }
  });
}
