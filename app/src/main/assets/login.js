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

  const compatAuth =
    typeof window !== "undefined" && window.firebase && window.firebase.apps?.length
      ? window.firebase.auth()
      : null;

  bindForgotPasswordButton({
    auth: compatAuth,
    getEmailValue: () => document.getElementById("login-email")?.value || ""
  });

  if (!form) return;
}
