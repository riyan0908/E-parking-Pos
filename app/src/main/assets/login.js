import { loginUser, auth } from "./firebase-auth.js";
import { bindForgotPasswordButton } from "./forgot-password.js";

function showLoginError(message) {
  if (typeof window !== "undefined" && typeof window.posAlert === "function") {
    window.posAlert({
      title: "Login Gagal",
      message: String(message || "")
    });
    return;
  }
  alert(String(message || ""));
}

export function initLoginModule({ onError, onSwitchToRegister } = {}) {
  const form = document.getElementById("login-form");
  const switchBtn = document.getElementById("btn-go-register");

  if (switchBtn && typeof onSwitchToRegister === "function") {
    switchBtn.addEventListener("click", () => onSwitchToRegister());
  }

  bindForgotPasswordButton({
    auth,
    getEmailValue: () => document.getElementById("login-email")?.value || ""
  });

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = (document.getElementById("login-email")?.value || "").trim();
    const password = document.getElementById("login-password")?.value || "";

    if (!email || !password) {
      const emptyMsg = "Email dan password wajib diisi.";
      showLoginError(emptyMsg);
      if (typeof onError === "function") onError(emptyMsg);
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      await loginUser(email, password);
    } catch (err) {
      const errMsg = "Login gagal: " + (err && err.message ? err.message : String(err));
      showLoginError(errMsg);
      if (typeof onError === "function") {
        onError(errMsg);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
