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
    const name = document.getElementById("reg-name")?.value || "";
    const email = document.getElementById("reg-email")?.value || "";
    const password = document.getElementById("reg-password")?.value || "";
    const plateNumber = document.getElementById("reg-plate")?.value || "";
    const phone = document.getElementById("reg-phone")?.value || "";

    try {
      await registerMember({ name, email, password, plateNumber, phone });
      form.reset();
      if (typeof onSuccess === "function") {
        onSuccess("Pendaftaran terkirim. Silakan tunggu persetujuan admin untuk login.");
      }
      if (typeof onSwitchToLogin === "function") {
        onSwitchToLogin();
      }
    } catch (err) {
      if (typeof onError === "function") {
        onError("Pendaftaran gagal: " + err.message);
      }
    }
  });
}

