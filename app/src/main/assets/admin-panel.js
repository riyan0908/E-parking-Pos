import { watchAllMembersForAdmin, setMemberStatus } from "./firebase-auth.js";
import { $, saveSettingsToStorage } from "./storage.js";

let unsubscribeAdminWatcher = null;

function cleanPlate(plate) {
  if (typeof window !== "undefined" && typeof window.normalizePlate === "function") {
    return window.normalizePlate(plate);
  }
  return String(plate || "").replace(/\s+/g, " ").trim().toUpperCase();
}

function showAdminError(title, message) {
  if (typeof window !== "undefined" && typeof window.posAlert === "function") {
    window.posAlert({
      title: title || "Panel Admin",
      message: String(message || "")
    });
    return;
  }
  alert(String(message || ""));
}

function showAdminToast(message) {
  if (typeof window !== "undefined" && typeof window.posToast === "function") {
    window.posToast(String(message || ""));
  }
}

function escapeHtmlAttr(val) {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function initAdminPanel(settings, onMembersSynced) {
  const panel = $("admin-panel");
  if (!panel) return;
  panel.classList.remove("hidden");

  const safeSettings = settings && typeof settings === "object" ? settings : {};
  safeSettings.members = Array.isArray(safeSettings.members) ? safeSettings.members : [];

  window.setMemberAccountStatus = async function (uid, nextStatus) {
    try {
      await setMemberStatus(uid, nextStatus);
      showAdminToast(`Status anggota diubah menjadi "${nextStatus}"`);
    } catch (err) {
      showAdminError(
        "Gagal Memperbarui Status",
        "Gagal memperbarui status anggota: " + (err && err.message ? err.message : String(err))
      );
    }
  };

  if (typeof unsubscribeAdminWatcher === "function") {
    try {
      unsubscribeAdminWatcher();
    } catch (_) {}
    unsubscribeAdminWatcher = null;
  }

  const maybeUnsub = watchAllMembersForAdmin(
    (members) => {
      const list = Array.isArray(members) ? members : [];
      const activePlates = list
        .filter((m) => m.status === "active" && m.plateNumber)
        .map((m) => cleanPlate(m.plateNumber))
        .filter(Boolean);

      if (activePlates.length) {
        const existingNormalized = safeSettings.members.map((p) => cleanPlate(p)).filter(Boolean);
        const merged = new Set([...existingNormalized, ...activePlates]);
        safeSettings.members = Array.from(merged);
        saveSettingsToStorage(safeSettings);
        if (typeof onMembersSynced === "function") {
          onMembersSynced(safeSettings.members);
        }
      }

      const listEl = $("members-list");
      if (!listEl) return;

      listEl.innerHTML = list.length
        ? list.map((m) => {
            const safeUid = escapeHtmlAttr(m.uid || "");
            const safeName = escapeHtmlAttr(m.name || "-");
            const safeRole = escapeHtmlAttr(m.role || "member");
            const safeEmail = escapeHtmlAttr(m.email || "-");
            const safePlate = escapeHtmlAttr(m.plateNumber || "-");
            const safeStatus = escapeHtmlAttr(m.status || "pending");

            return `
              <div class="ticket-row" style="margin-bottom:8px;">
                <div>
                  <div class="bold-md">${safeName} <span class="badge">${safeRole}</span></div>
                  <div class="muted-xs mono">${safeEmail} • Plat: ${safePlate} • Status: <b>${safeStatus}</b></div>
                </div>
                ${
                  m.role === "admin"
                    ? ""
                    : `<div class="row-gap">
                        <button type="button" onclick="window.setMemberAccountStatus('${safeUid}', 'active')" class="btn btn-primary btn-sm">Aktifkan</button>
                        <button type="button" onclick="window.setMemberAccountStatus('${safeUid}', 'suspended')" class="btn btn-danger btn-sm">Suspend</button>
                      </div>`
                }
              </div>
            `;
          }).join("")
        : `<div class="muted-xs">Belum ada anggota terdaftar.</div>`;
    },
    (newMember) => {
      const member = newMember || {};
      const msg = `Anggota baru mendaftar: ${member.name || member.email || "-"} (${member.plateNumber || "-"})`;
      const banner = $("admin-notif-banner");
      if (banner) {
        banner.textContent = msg;
        banner.classList.remove("hidden");
      }
      showAdminToast(msg);
      if (window.AndroidBridge && typeof window.AndroidBridge.showNotification === "function") {
        try {
          window.AndroidBridge.showNotification("Pendaftaran Anggota E-Parkir", msg);
        } catch (_) {}
      }
    }
  );

  if (typeof maybeUnsub === "function") {
    unsubscribeAdminWatcher = maybeUnsub;
  }
}

export function hideAdminPanel() {
  if (typeof unsubscribeAdminWatcher === "function") {
    try {
      unsubscribeAdminWatcher();
    } catch (_) {}
    unsubscribeAdminWatcher = null;
  }
  const panel = $("admin-panel");
  const banner = $("admin-notif-banner");
  if (banner) {
    banner.textContent = "";
    banner.classList.add("hidden");
  }
  if (panel) panel.classList.add("hidden");
}
