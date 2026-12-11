import { registerMember, logoutUser } from "./firebase-auth.js";

export function initDaftarModule({ onSuccess, onError, onSwitchToLogin }) {
  const form = document.getElementById("register-form");
  const switchBtn = document.getElementById("btn-go-login");

  if (switchBtn && typeof onSwitchToLogin === "function") {
    switchBtn.addEventListener("click", () => onSwitchToLogin());
  }

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("reg-name")?.value?.trim() || "";
    const email = document.getElementById("reg-email")?.value?.trim() || "";
    const password = document.getElementById("reg-password")?.value || "";
    const plateNumber = document.getElementById("reg-plate")?.value?.trim() || "";
    const phone = document.getElementById("reg-phone")?.value?.trim() || "";

    if (!name || !email) {
      const msg = "Nama lengkap dan email wajib diisi.";
      alert(msg);
      if (typeof onError === "function") onError(msg);
      return;
    }

    if (password.length < 6) {
      const msg = "Password minimal 6 karakter.";
      alert(msg);
      if (typeof onError === "function") onError(msg);
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      await registerMember({ name, email, password, plateNumber, phone });
      await logoutUser();
      form.reset();

      const successMsg = "Pendaftaran berhasil! Silakan tunggu persetujuan admin sebelum login.";
      alert(successMsg);

      if (typeof onSuccess === "function") {
        onSuccess(successMsg);
      }
      if (typeof onSwitchToLogin === "function") {
        onSwitchToLogin();
      }
    } catch (err) {
      const errMsg = "Pendaftaran gagal: " + (err && err.message ? err.message : String(err));
      alert(errMsg);
      if (typeof onError === "function") {
        onError(errMsg);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
