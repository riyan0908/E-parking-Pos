import { watchAllMembersForAdmin, setMemberStatus } from "./firebase-auth.js";
import { $, SETTINGS_KEY, saveSettingsToStorage } from "./storage.js";

export function initAdminPanel(settings, onMembersSynced) {
  const panel = $("admin-panel");
  if (!panel) return;
  panel.classList.remove("hidden");

  window.setMemberAccountStatus = async function (uid, nextStatus) {
    try {
      await setMemberStatus(uid, nextStatus);
    } catch (err) {
      alert("Gagal memperbarui status anggota: " + err.message);
    }
  };

  watchAllMembersForAdmin(
    (members) => {
      const activePlates = members
        .filter((m) => m.status === "active" && m.plateNumber)
        .map((m) => normalizePlate(m.plateNumber))
        .filter(Boolean);

      if (activePlates.length) {
        const merged = new Set([...(settings.members || []), ...activePlates]);
        settings.members = Array.from(merged);
        saveSettingsToStorage(settings);
        if (typeof onMembersSynced === "function") {
          onMembersSynced();
        }
      }

      const listEl = $("members-list");
      if (!listEl) return;

      listEl.innerHTML = members.length
        ? members.map((m) => `
            <div class="ticket-row" style="margin-bottom:8px;">
              <div>
                <div class="bold-md">${m.name || "-"} <span class="badge">${m.role || "member"}</span></div>
                <div class="muted-xs mono">${m.email || "-"} • Plat: ${m.plateNumber || "-"} • Status: <b>${m.status || "pending"}</b></div>
              </div>
              ${
                m.role === "admin"
                  ? ""
                  : `<div class="row-gap">
                      <button type="button" onclick="window.setMemberAccountStatus('${m.uid}', 'active')" class="btn btn-primary btn-sm">Aktifkan</button>
                      <button type="button" onclick="window.setMemberAccountStatus('${m.uid}', 'suspended')" class="btn btn-danger btn-sm">Suspend</button>
                    </div>`
              }
            </div>
          `).join("")
        : `<div class="muted-xs">Belum ada anggota terdaftar.</div>`;
    },
    (newMember) => {
      const msg = `Anggota baru mendaftar: ${newMember.name || newMember.email} (${newMember.plateNumber || "-"})`;
      const banner = $("admin-notif-banner");
      if (banner) {
        banner.textContent = msg;
        banner.classList.remove("hidden");
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.showNotification === "function") {
        window.AndroidBridge.showNotification("Pendaftaran Anggota E-Parkir", msg);
      }
    }
  );
}

export function hideAdminPanel() {
  const panel = $("admin-panel");
  if (panel) panel.classList.add("hidden");
}
