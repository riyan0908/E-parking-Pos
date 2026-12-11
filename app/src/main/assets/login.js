import { loginUser } from "./firebase-auth.js";

export function initLoginModule({ onError, onSwitchToRegister }) {
  const form = document.getElementById("login-form");
  const switchBtn = document.getElementById("btn-go-register");

  if (switchBtn && typeof onSwitchToRegister === "function") {
    switchBtn.addEventListener("click", () => onSwitchToRegister());
  }

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email")?.value || "";
    const password = document.getElementById("login-password")?.value || "";

    try {
      await loginUser(email, password);
    } catch (err) {
      if (typeof onError === "function") {
        onError("Login gagal: " + err.message);
      }
    }
  });
}
