window.__daftarBoundByModule = true;

function switchAuthTab(tabName) {
  var isLogin = tabName !== "register" && tabName !== "forgot";
  var isRegister = tabName === "register";
  var isForgot = tabName === "forgot";

  document.getElementById("login-form")?.classList.toggle("hidden", !isLogin);
  document.getElementById("register-form")?.classList.toggle("hidden", !isRegister);
  document.getElementById("forgot-password-form")?.classList.toggle("hidden", !isForgot);

  if (isForgot) {
    var loginEmail = String(document.getElementById("login-email")?.value || "").trim().toLowerCase();
    var forgotInput = document.getElementById("forgot-email");
    if (forgotInput && loginEmail && !String(forgotInput.value || "").trim()) {
      forgotInput.value = loginEmail;
    }
    try { forgotInput?.focus(); } catch (_) {}
  }
}

var __fbAuth = null;
var __fbDb = null;
var __unsubscribeMembers = null;

function notifyAuthInfo(title, message, asToast) {
  var safeTitle = String(title || "E-Parkir POS");
  var safeMsg = String(message || "");
  if (asToast && typeof window.posToast === "function") {
    try {
      window.posToast(safeMsg);
      return;
    } catch (_) {}
  }
  if (typeof window.posAlert === "function") {
    try {
      window.posAlert({
        title: safeTitle,
        message: safeMsg
      });
      return;
    } catch (_) {}
  }
  alert(safeTitle + "\n\n" + safeMsg);
}

function ensureFirebaseCompat() {
  if (__fbAuth && __fbDb) return true;
  if (!window.firebase) return false;
  try {
    if (!window.firebase.apps.length) {
      window.firebase.initializeApp({
        apiKey: "AIzaSyA4eJuxUHka3Txq_Jj-whjSepvk0YsnC64",
        authDomain: "e-parkir-pos.firebaseapp.com",
        projectId: "e-parkir-pos",
        storageBucket: "e-parkir-pos.firebasestorage.app",
        messagingSenderId: "149629317600",
        appId: "1:149629317600:web:98c16c9bc64e08396fbb85"
      });
    }
    __fbAuth = window.firebase.auth();
    __fbDb = window.firebase.firestore();
    return Boolean(__fbAuth && __fbDb);
  } catch (e) {
    window.__fbScriptErr = e && e.message ? e.message : String(e);
    return false;
  }
}

async function submitForgotPasswordReset(btnEl) {
  var forgotInput =
    document.getElementById("forgot-email") ||
    document.getElementById("login-email") ||
    document.querySelector('#login-form input[type="email"]');
  var email = String(forgotInput?.value || "").trim().toLowerCase();

  if (!email) {
    notifyAuthInfo(
      "Email Wajib Diisi",
      "Masukkan alamat email akun terlebih dahulu sebelum mengirim tautan reset password."
    );
    try { forgotInput?.focus(); } catch (_) {}
    return;
  }

  if (!ensureFirebaseCompat()) {
    notifyAuthInfo(
      "Firebase Belum Siap",
      "Firebase SDK belum termuat di WebView.\nDetail: " +
        (window.__fbScriptErr || "window.firebase kosong")
    );
    return;
  }

  if (btnEl) btnEl.disabled = true;
  try {
    await __fbAuth.sendPasswordResetEmail(email);
    notifyAuthInfo(
      "Email Reset Terkirim",
      "Tautan reset password telah dikirim ke " +
        email +
        ". Cek kotak masuk atau folder Spam. Jika belum masuk, Anda bisa menekan tombol kirim ulang di halaman ini."
    );
  } catch (err) {
    notifyAuthInfo(
      "Gagal Kirim Reset",
      "Tidak dapat mengirim email reset password: " +
        (err && err.message ? err.message : String(err))
    );
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

window.handleForgotPasswordClick = function () {
  switchAuthTab("forgot");
};

function ensureForgotPasswordCompatButton() {
  var loginForm = document.getElementById("login-form");
  var btn =
    document.getElementById("btn-forgot-password-compat") ||
    document.getElementById("btn-forgot-password");

  if (!btn && loginForm) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-forgot-password-compat";
    btn.className = "btn btn-ghost btn-sm";
    btn.textContent = "Lupa Password?";
    var regBtn = document.getElementById("btn-go-register");
    if (regBtn && regBtn.parentElement) {
      regBtn.insertAdjacentElement("beforebegin", btn);
    } else {
      loginForm.appendChild(btn);
    }
  }

  if (btn) {
    btn.type = "button";
    btn.disabled = false;
    btn.style.pointerEvents = "auto";
    btn.style.position = "relative";
    btn.style.zIndex = "20";
    btn.style.touchAction = "manipulation";
  }

  if (window.__forgotDelegationBound) return;
  window.__forgotDelegationBound = true;

  document.addEventListener("click", function (ev) {
    var target =
      ev.target && ev.target.closest
        ? ev.target.closest("#btn-forgot-password-compat, #btn-forgot-password")
        : null;
    if (!target) return;

    ev.preventDefault();
    ev.stopPropagation();
    switchAuthTab("forgot");
  });
}

ensureFirebaseCompat();
ensureForgotPasswordCompatButton();

document.addEventListener("DOMContentLoaded", function () {
  switchAuthTab("login");
  ensureForgotPasswordCompatButton();

  var forgotForm = document.getElementById("forgot-password-form");
  forgotForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    var resetBtn = document.getElementById("btn-send-reset-link") || forgotForm.querySelector('button[type="submit"]');
    await submitForgotPasswordReset(resetBtn);
  });

  var regForm = document.getElementById("register-form");
  regForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = (document.getElementById("reg-name")?.value || "").trim();
    var email = (document.getElementById("reg-email")?.value || "").trim().toLowerCase();
    var password = document.getElementById("reg-password")?.value || "";
    var plate = (document.getElementById("reg-plate")?.value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
    var phone = (document.getElementById("reg-phone")?.value || "").trim();

    if (!name || !email) {
      return notifyAuthInfo("Data Belum Lengkap", "Nama lengkap dan email wajib diisi.");
    }
    if (password.length < 6) {
      return notifyAuthInfo("Password Terlalu Pendek", "Password minimal 6 karakter.");
    }
    if (!ensureFirebaseCompat()) {
      return notifyAuthInfo(
        "Firebase Belum Siap",
        "Firebase SDK belum termuat di WebView.\nDetail: " +
          (window.__fbScriptErr || "window.firebase kosong")
      );
    }

    var btn = regForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      var cred = await __fbAuth.createUserWithEmailAndPassword(email, password);
      var uid = cred.user.uid;
      await __fbDb.collection("users").doc(uid).set({
        uid: uid,
        email: email,
        name: name,
        plateNumber: plate,
        phone: phone,
        role: "member",
        status: "pending",
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      });
      try {
        await __fbAuth.signOut();
      } catch (_) {}
      regForm.reset();
      switchAuthTab("login");
      var sukses = "Pendaftaran berhasil! Silakan tunggu persetujuan admin sebelum login.";
      var msgEl = document.getElementById("auth-status-msg");
      if (msgEl) msgEl.textContent = sukses;
      notifyAuthInfo("Pendaftaran Berhasil", sukses);
    } catch (err) {
      var gagal = "Pendaftaran gagal: " + (err && err.message ? err.message : String(err));
      var msgEl2 = document.getElementById("auth-status-msg");
      if (msgEl2) msgEl2.textContent = gagal;
      notifyAuthInfo("Pendaftaran Gagal", gagal);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  var loginForm = document.getElementById("login-form");
  loginForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    var email = (document.getElementById("login-email")?.value || "").trim().toLowerCase();
    var password = document.getElementById("login-password")?.value || "";
    if (!email || !password) {
      return notifyAuthInfo("Login Gagal", "Email dan password wajib diisi.");
    }
    if (!ensureFirebaseCompat()) {
      return notifyAuthInfo(
        "Firebase Belum Siap",
        "Firebase SDK belum termuat di WebView.\nDetail: " +
          (window.__fbScriptErr || "window.firebase kosong")
      );
    }

    var btn = loginForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      var cred = await __fbAuth.signInWithEmailAndPassword(email, password);
      var docSnap = await __fbDb.collection("users").doc(cred.user.uid).get();
      var profile = docSnap.exists
        ? docSnap.data()
        : { email: cred.user.email, name: cred.user.email, role: "member", status: "pending" };

      if (profile.role !== "admin" && profile.status !== "active") {
        try {
          await __fbAuth.signOut();
        } catch (_) {}
        notifyAuthInfo(
          "Akun Belum Aktif",
          'Akun berstatus "' +
            (profile.status || "pending") +
            '". Hubungi admin untuk mengaktifkan.'
        );
        return;
      }

      document.getElementById("auth-view")?.classList.add("hidden");
      document.getElementById("app-view")?.classList.remove("hidden");
      var badge = document.getElementById("user-info-badge");
      if (badge) {
        badge.textContent =
          (profile.name || profile.email) +
          " • " +
          String(profile.role || "member").toUpperCase();
      }

      if (typeof initPosOnce === "function") initPosOnce();

      if (typeof __unsubscribeMembers === "function") {
        __unsubscribeMembers();
        __unsubscribeMembers = null;
      }

      if (profile.role === "admin") {
        document.getElementById("admin-panel")?.classList.remove("hidden");
        __unsubscribeMembers = __fbDb
          .collection("users")
          .orderBy("createdAt", "desc")
          .onSnapshot(function (snap) {
            var listEl = document.getElementById("members-list");
            if (!listEl) return;
            var rows = [];
            snap.forEach(function (d) {
              var m = d.data();
              var uid = m.uid || d.id;
              rows.push(
                '<div class="ticket-row" style="margin-bottom:8px;">' +
                  '<div>' +
                    '<div class="bold-md">' +
                      (m.name || "-") +
                      ' <span class="badge">' +
                      (m.role || "member") +
                      "</span></div>" +
                    '<div class="muted-xs mono">' +
                      (m.email || "-") +
                      " • Plat: " +
                      (m.plateNumber || "-") +
                      " • Status: <b>" +
                      (m.status || "pending") +
                      "</b></div>" +
                  "</div>" +
                  (m.role === "admin"
                    ? ""
                    : '<div class="row-gap">' +
                        '<button type="button" onclick="updateMemberStatusCompat(\'' +
                        uid +
                        '\', \'active\')" class="btn btn-primary btn-sm">Aktifkan</button>' +
                        '<button type="button" onclick="updateMemberStatusCompat(\'' +
                        uid +
                        '\', \'suspended\')" class="btn btn-danger btn-sm">Suspend</button>' +
                      "</div>") +
                "</div>"
              );
            });
            listEl.innerHTML = rows.length
              ? rows.join("")
              : '<div class="muted-xs">Belum ada anggota terdaftar.</div>';
          });
      } else {
        document.getElementById("admin-panel")?.classList.add("hidden");
      }
    } catch (err) {
      notifyAuthInfo(
        "Login Gagal",
        "Login gagal: " + (err && err.message ? err.message : String(err))
      );
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById("logout-btn")?.addEventListener("click", async function () {
    if (typeof __unsubscribeMembers === "function") {
      __unsubscribeMembers();
      __unsubscribeMembers = null;
    }
    try {
      if (__fbAuth) await __fbAuth.signOut();
    } catch (_) {}
    var passEl = document.getElementById("login-password");
    if (passEl) passEl.value = "";
    document.getElementById("admin-panel")?.classList.add("hidden");
    document.getElementById("app-view")?.classList.add("hidden");
    document.getElementById("auth-view")?.classList.remove("hidden");
    switchAuthTab("login");
  });
});

window.updateMemberStatusCompat = async function (uid, nextStatus) {
  try {
    if (!__fbDb) return;
    await __fbDb.collection("users").doc(uid).update({
      status: nextStatus,
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
    });
    notifyAuthInfo(
      "Status Diperbarui",
      'Status anggota diubah menjadi "' + nextStatus + '".',
      true
    );
  } catch (err) {
    notifyAuthInfo(
      "Gagal Memperbarui",
      "Gagal memperbarui status: " + (err && err.message ? err.message : err)
    );
  }
};
