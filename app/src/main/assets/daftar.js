import { registerMember } from "./firebase-auth.js";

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

    if (password.length < 6) {
      const msg = "Password minimal 6 karakter.";
      alert(msg);
      if (typeof onError === "function") onError(msg);
      return;
    }

    try {
      await registerMember({ name, email, password, plateNumber, phone });
      form.reset();
      const successMsg = "Pendaftaran berhasil! Silakan tunggu persetujuan admin untuk login.";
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
    }
  });
}
