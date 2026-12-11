window.__daftarBoundByModule = true;

function switchAuthTab(tabName) {
  var isLogin = tabName !== "register";
  document.getElementById("login-form")?.classList.toggle("hidden", !isLogin);
  document.getElementById("register-form")?.classList.toggle("hidden", isLogin);
}

var __fbAuth = null;
var __fbDb = null;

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

ensureFirebaseCompat();

document.addEventListener("DOMContentLoaded", function () {
  switchAuthTab("login");

  var regForm = document.getElementById("register-form");
  regForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = (document.getElementById("reg-name")?.value || "").trim();
    var email = (document.getElementById("reg-email")?.value || "").trim();
    var password = document.getElementById("reg-password")?.value || "";
    var plate = (document.getElementById("reg-plate")?.value || "").trim().toUpperCase();
    var phone = (document.getElementById("reg-phone")?.value || "").trim();

    if (!name || !email) return alert("Nama lengkap dan email wajib diisi.");
    if (password.length < 6) return alert("Password minimal 6 karakter.");
    if (!ensureFirebaseCompat()) {
      return alert("Firebase SDK belum termuat di WebView.\nDetail: " + (window.__fbScriptErr || "window.firebase kosong"));
    }

    var btn = regForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      var cred = await __fbAuth.createUserWithEmailAndPassword(email, password);
      var uid = cred.user.uid;
      await __fbDb.collection("users").doc(uid).set({
        uid: uid,
        email: email.toLowerCase(),
        name: name,
        plateNumber: plate,
        phone: phone,
        role: "member",
        status: "pending",
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      });
      await __fbAuth.signOut();
      regForm.reset();
      switchAuthTab("login");
      var sukses = "Pendaftaran berhasil! Silakan tunggu persetujuan admin sebelum login.";
      var msgEl = document.getElementById("auth-status-msg");
      if (msgEl) msgEl.textContent = sukses;
      alert(sukses);
    } catch (err) {
      var gagal = "Pendaftaran gagal: " + (err && err.message ? err.message : String(err));
      var msgEl2 = document.getElementById("auth-status-msg");
      if (msgEl2) msgEl2.textContent = gagal;
      alert(gagal);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  var loginForm = document.getElementById("login-form");
  loginForm?.addEventListener("submit", async function (e) {
    e.preventDefault();
    var email = (document.getElementById("login-email")?.value || "").trim();
    var password = document.getElementById("login-password")?.value || "";
    if (!ensureFirebaseCompat()) {
      return alert("Firebase SDK belum termuat di WebView.\nDetail: " + (window.__fbScriptErr || "window.firebase kosong"));
    }

    var btn = loginForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      var cred = await __fbAuth.signInWithEmailAndPassword(email, password);
      var docSnap = await __fbDb.collection("users").doc(cred.user.uid).get();
      var profile = docSnap.exists ? docSnap.data() : { email: cred.user.email, name: cred.user.email, role: "member", status: "pending" };

      if (profile.role !== "admin" && profile.status !== "active") {
        await __fbAuth.signOut();
        alert('Akun berstatus "' + (profile.status || "pending") + '". Hubungi admin untuk mengaktifkan.');
        return;
      }

      document.getElementById("auth-view")?.classList.add("hidden");
      document.getElementById("app-view")?.classList.remove("hidden");
      var badge = document.getElementById("user-info-badge");
      if (badge) badge.textContent = (profile.name || profile.email) + " • " + String(profile.role || "member").toUpperCase();

      if (typeof initPosOnce === "function") initPosOnce();
      if (profile.role === "admin") {
        document.getElementById("admin-panel")?.classList.remove("hidden");
        __fbDb.collection("users").orderBy("createdAt", "desc").onSnapshot(function (snap) {
          var listEl = document.getElementById("members-list");
          if (!listEl) return;
          var rows = [];
          snap.forEach(function (d) {
            var m = d.data();
            var uid = m.uid || d.id;
            rows.push(
              '<div class="ticket-row" style="margin-bottom:8px;">' +
                '<div>' +
                  '<div class="bold-md">' + (m.name || "-") + ' <span class="badge">' + (m.role || "member") + '</span></div>' +
                  '<div class="muted-xs mono">' + (m.email || "-") + ' • Plat: ' + (m.plateNumber || "-") + ' • Status: <b>' + (m.status || "pending") + '</b></div>' +
                '</div>' +
                (m.role === "admin" ? '' :
                  '<div class="row-gap">' +
                    '<button type="button" onclick="updateMemberStatusCompat(\'' + uid + '\', \'active\')" class="btn btn-primary btn-sm">Aktifkan</button>' +
                    '<button type="button" onclick="updateMemberStatusCompat(\'' + uid + '\', \'suspended\')" class="btn btn-danger btn-sm">Suspend</button>' +
                  '</div>') +
              '</div>'
            );
          });
          listEl.innerHTML = rows.length ? rows.join("") : '<div class="muted-xs">Belum ada anggota terdaftar.</div>';
        });
      }
    } catch (err) {
      alert("Login gagal: " + (err && err.message ? err.message : String(err)));
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById("logout-btn")?.addEventListener("click", async function () {
    try { if (__fbAuth) await __fbAuth.signOut(); } catch (_) {}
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
  } catch (err) {
    alert("Gagal memperbarui status: " + (err && err.message ? err.message : err));
  }
};
