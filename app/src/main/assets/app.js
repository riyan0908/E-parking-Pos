import { logoutUser, watchAuthState } from "./firebase-auth.js";
import { initLoginModule } from "./login.js";
import { initDaftarModule } from "./daftar.js";
import { initPosOnce, getPosSettings, refreshPosFromStorage } from "./pos-parkir.js";
import { initAdminPanel, hideAdminPanel } from "./admin-panel.js";
import { $ } from "./storage.js";

let pendingAuthStatus = "";

function switchAuthTab(tabName) {
  const isLogin = tabName !== "register";
  $("login-form")?.classList.toggle("hidden", !isLogin);
  $("register-form")?.classList.toggle("hidden", isLogin);
}

function showAuthGate(message = "") {
  if (message) {
    pendingAuthStatus = message;
  }
  if ($("auth-view")) $("auth-view").classList.remove("hidden");
  if ($("app-view")) $("app-view").classList.add("hidden");
  if ($("auth-status-msg")) {
    $("auth-status-msg").textContent = message || pendingAuthStatus || "";
  }
  switchAuthTab("login");
}

function showParkingWorkspace(profile) {
  pendingAuthStatus = "";
  if ($("auth-view")) $("auth-view").classList.add("hidden");
  if ($("app-view")) $("app-view").classList.remove("hidden");
  if ($("user-info-badge")) {
    $("user-info-badge").textContent = `${profile.name || profile.email} • ${String(profile.role || "member").toUpperCase()}`;
  }

  initPosOnce();

  if (profile.role === "admin") {
    initAdminPanel(getPosSettings(), () => refreshPosFromStorage());
  } else {
    hideAdminPanel();
  }
}

window.switchAuthTab = switchAuthTab;

document.addEventListener("DOMContentLoaded", () => {
  switchAuthTab("login");

  initLoginModule({
    onError: (msg) => showAuthGate(msg),
    onSwitchToRegister: () => {
      pendingAuthStatus = "";
      if ($("auth-status-msg")) $("auth-status-msg").textContent = "";
      switchAuthTab("register");
    }
  });

  initDaftarModule({
    onSuccess: (msg) => showAuthGate(msg),
    onError: (msg) => showAuthGate(msg),
    onSwitchToLogin: () => switchAuthTab("login")
  });

  $("logout-btn")?.addEventListener("click", async () => {
    pendingAuthStatus = "";
    await logoutUser();
  });

  watchAuthState(async (profile) => {
    if (!profile) {
      showAuthGate(pendingAuthStatus);
      return;
    }

    if (profile.role !== "admin" && profile.status !== "active") {
      await logoutUser();
      showAuthGate(`Akun berstatus "${profile.status || "pending"}". Hubungi admin untuk mengaktifkan.`);
      return;
    }

    showParkingWorkspace(profile);
  });
});
