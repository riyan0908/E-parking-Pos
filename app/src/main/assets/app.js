import {
  registerMember,
  loginUser,
  logoutUser,
  watchAuthState,
  watchAllMembersForAdmin,
  setMemberStatus
} from "./firebase-auth.js";

const STATE_KEY = "eparkir_pos_state_v2";
const SETTINGS_KEY = "eparkir_pos_settings_v2";

const DEFAULT_SETTINGS = {
  appTitle: "E-PARKIR POS",
  buildingName: "",
  streetAddress: "",
  footerNote: "Simpan tiket saat keluar • Kehilangan tiket kena denda",
  printerMode: "AUTO",
  paperWidth: 58,
  btFilter: "",
  graceMinutes: 10,
  autoCut: true,
  lostFee: 15000,
  theme: "light",
  members: [],
  tariffs: {
    MOTOR: { label: "Motor", first: 3000, next: 2000, maxDaily: 15000 },
    MOBIL: { label: "Mobil", first: 6000, next: 4000, maxDaily: 35000 },
    TRUK:  { label: "Truk / Box", first: 10000, next: 6000, maxDaily: 60000 }
  }
};

let settings = loadSettings();
let posState = loadPosState();
let activeCheckoutTicketId = null;
let currentAuthProfile = null;
let posInitialized = false;

function $(id) {
  return document.getElementById(id);
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        members: Array.isArray(parsed.members) ? parsed.members : [],
        tariffs: {
          ...DEFAULT_SETTINGS.tariffs,
          ...(parsed.tariffs || {})
        }
      };
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

function getSettings() {
  return settings;
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  applyHeaderAndTheme();
  populateVehicleSelects();
  renderTariffEditor();
  renderAll();
}

function loadPosState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        active: Array.isArray(parsed.active) ? parsed.active : [],
        completed: Array.isArray(parsed.completed) ? parsed.completed : [],
        seq: Number(parsed.seq || 1),
        shiftStartedAt: Number(parsed.shiftStartedAt || Date.now())
      };
    }
  } catch (_) {}
  return { active: [], completed: [], seq: 1, shiftStartedAt: Date.now() };
}

function savePosState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(posState));
  renderAll();
}

function formatRupiah(amount) {
  return "Rp " + Number(amount || 0).toLocaleString("id-ID");
}

function formatShortDate(ms) {
  const d = new Date(Number(ms || Date.now()));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)} ${p(d.getHours())}.${p(d.getMinutes())}`;
}

function toLocalInputValue(ms) {
  const d = new Date(Number(ms || Date.now()));
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function fromLocalInputValue(val) {
  if (!val) return Date.now();
  const ms = new Date(val).getTime();
  return Number.isNaN(ms) ? Date.now() : ms;
}

function applyHeaderAndTheme() {
  const isDark = settings.theme === "dark";
  document.body.classList.toggle("theme-dark", isDark);
  document.body.classList.toggle("theme-light", !isDark);

  const themeBtn = $("themeBtn");
  if (themeBtn) themeBtn.textContent = isDark ? "Terang" : "Gelap";

  const titleEl = $("headerBrandTitle");
  const subEl = $("headerLocationSub");
  if (titleEl) titleEl.textContent = (settings.appTitle || "E-PARKIR POS").toUpperCase();

  const locParts = [settings.buildingName, settings.streetAddress].map((x) => (x || "").trim()).filter(Boolean);
  if (subEl) subEl.textContent = locParts.length ? locParts.join(" • ") : "Gedung / Area Parkir";
}

function toggleTheme() {
  settings.theme = settings.theme === "dark" ? "light" : "dark";
  saveSettings();
}

function switchAuthTab(tabName) {
  const isLogin = tabName !== "register";
  $("login-form")?.classList.toggle("hidden", !isLogin);
  $("register-form")?.classList.toggle("hidden", isLogin);

  $("tab-auth-login")?.classList.toggle("btn-primary", isLogin);
  $("tab-auth-login")?.classList.toggle("btn-ghost", !isLogin);

  $("tab-auth-register")?.classList.toggle("btn-primary", !isLogin);
  $("tab-auth-register")?.classList.toggle("btn-ghost", isLogin);
}

function switchView(viewName) {
  ["masuk", "keluar", "rekap", "pengaturan"].forEach((v) => {
    const sec = $(`view-${v}`);
    const nav = $(`nav-${v}`);
    if (sec) sec.classList.toggle("hidden", v !== viewName);
    if (nav) nav.classList.toggle("active", v === viewName);
  });

  if (viewName === "keluar") renderActiveTickets();
  if (viewName === "rekap") renderReport();
  if (viewName === "pengaturan") loadSettingsToForm();
}

function toggleEntryTimeInput() {
  const mode = $("inTimeMode").value;
  const box = $("inManualBox");
  const inp = $("inManualDt");
  box.classList.toggle("hidden", mode !== "manual");
  if (mode === "manual" && !inp.value) {
    inp.value = toLocalInputValue(Date.now());
  }
}

function populateVehicleSelects() {
  const types = Object.keys(settings.tariffs);
  const optionsHtml = types.map((key) => {
    const t = settings.tariffs[key];
    return `<option value="${key}">${t.label} (${formatRupiah(t.first)} jam 1 + ${formatRupiah(t.next)}/jam)</option>`;
  }).join("");

  const simpleHtml = types.map((key) => {
    const t = settings.tariffs[key];
    return `<option value="${key}">${t.label}</option>`;
  }).join("");

  const inType = $("inType");
  const coType = $("coType");
  const prevIn = inType ? inType.value : "MOTOR";
  const prevCo = coType ? coType.value : "MOTOR";

  if (inType) {
    inType.innerHTML = optionsHtml;
    if (settings.tariffs[prevIn]) inType.value = prevIn;
  }
  if (coType) {
    coType.innerHTML = simpleHtml;
    if (settings.tariffs[prevCo]) coType.value = prevCo;
  }
}

function handleTicketIn() {
  const plate = normalizePlate($("inPlate").value);
  if (!plate) {
    alert("Masukkan nomor polisi kendaraan.");
    return;
  }

  const type = $("inType").value || "MOTOR";
  const mode = $("inTimeMode").value;
  const note = ($("inNote").value || "").trim();
  const entryMs = mode === "manual"
    ? fromLocalInputValue($("inManualDt").value)
    : Date.now();

  const member = isMemberPlate(plate, settings.members);
  const code = `PRK-${String(posState.seq++).padStart(6, "0")}`;

  const ticket = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    plate,
    type,
    note,
    entryMs,
    isMember: member
  };

  posState.active.unshift(ticket);
  savePosState();

  $("inPlate").value = "";
  $("inNote").value = "";

  const receiptText = buildEntryTicketText(ticket, member);
  sendToNativePrinter(receiptText);
  switchView("keluar");
}

function renderActiveTickets() {
  const q = normalizePlate($("searchPlate")?.value || "");
  const listEl = $("activeTicketList");
  if (!listEl) return;

  const now = Date.now();
  const filtered = posState.active.filter((t) =>
    !q || normalizePlate(t.plate).includes(q) || String(t.code).toUpperCase().includes(q)
  );

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="muted-xs" style="text-align:center;padding:18px 0;">Tidak ada kendaraan aktif.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((t) => {
    const member = t.isMember || isMemberPlate(t.plate, settings.members);
    const calc = calculateParkingFee(t.type, t.entryMs, now, { isMember: member, isLost: false });
    const cfg = getTariffConfig(t.type);

    return `
      <div class="ticket-row">
        <div>
          <div class="row-gap">
            <span class="mono bold-md">${t.plate}</span>
            <span class="badge">${cfg.label}</span>
            ${member ? `<span class="badge badge-member">MEMBER</span>` : ""}
          </div>
          <div class="muted-xs mono" style="margin-top:4px;">${t.code} • Masuk ${formatShortDate(t.entryMs)}</div>
          ${t.note ? `<div class="muted-xs" style="margin-top:2px;">Catatan: ${t.note}</div>` : ""}
          <div class="mono bold-sm accent-text" style="margin-top:4px;">
            ${calc.hours}j ${calc.mins}m • ${calc.inGrace ? "GRATIS (Grace)" : formatRupiah(calc.total)}
          </div>
        </div>
        <button type="button" onclick="openCheckout('${t.id}')" class="btn btn-primary btn-sm">Keluar →</button>
      </div>
    `;
  }).join("");
}

function openCheckout(id) {
  const item = posState.active.find((t) => t.id === id);
  if (!item) return;

  activeCheckoutTicketId = id;
  $("checkoutPanel").classList.remove("hidden");
  $("coCode").textContent = item.code;
  $("coPlate").value = item.plate;
  $("coType").value = item.type;
  $("coEntryDt").value = toLocalInputValue(item.entryMs);
  $("coExitDt").value = toLocalInputValue(Date.now());
  $("coLost").checked = false;
  $("coPayMethod").value = "TUNAI";
  $("coReceived").value = "";

  recalculateCheckout();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeCheckout() {
  activeCheckoutTicketId = null;
  const panel = $("checkoutPanel");
  if (panel) panel.classList.add("hidden");
}

function recalculateCheckout() {
  const plate = normalizePlate($("coPlate").value);
  const type = $("coType").value || "MOTOR";
  const entryMs = fromLocalInputValue($("coEntryDt").value);
  const exitMs = fromLocalInputValue($("coExitDt").value);
  const isLost = Boolean($("coLost").checked);
  const isMember = isMemberPlate(plate, settings.members);
  const payMethod = $("coPayMethod").value;

  const calc = calculateParkingFee(type, entryMs, exitMs, { isLost, isMember });
  $("coDuration").textContent = `Durasi: ${calc.hours}j ${calc.mins}m`;
  $("coTotal").textContent = formatRupiah(calc.total);

  const cashInput = $("coReceived");
  if (payMethod !== "TUNAI") {
    cashInput.value = calc.total;
    cashInput.disabled = true;
  } else {
    cashInput.disabled = false;
  }

  const received = Number(cashInput.value || 0);
  const change = Math.max(0, received - calc.total);
  $("coChange").textContent = formatRupiah(change);

  return { ...calc, plate, type, entryMs, exitMs, isLost, isMember, payMethod, received, change };
}

function handleCheckout() {
  if (!activeCheckoutTicketId) return;
  const info = recalculateCheckout();

  if (info.payMethod === "TUNAI" && info.received > 0 && info.received < info.total) {
    alert("Uang diterima kurang dari total tagihan.");
    return;
  }

  const idx = posState.active.findIndex((t) => t.id === activeCheckoutTicketId);
  const orig = idx >= 0 ? posState.active[idx] : { code: "PRK-OUT", plate: info.plate || "-" };

  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code: orig.code,
    plate: info.plate || orig.plate,
    type: info.type,
    entryMs: info.entryMs,
    exitMs: info.exitMs,
    isLost: info.isLost,
    isMember: info.isMember,
    total: info.total,
    payMethod: info.payMethod,
    received: info.received || info.total,
    change: info.change,
    paidAt: Date.now(),
    voided: false
  };

  if (idx >= 0) {
    posState.active.splice(idx, 1);
  }
  posState.completed.unshift(record);
  savePosState();
  closeCheckout();

  sendToNativePrinter(buildExitReceiptText(record, info));
}

function reprintHistory(recordId) {
  const rec = posState.completed.find((r) => r.id === recordId);
  if (!rec) return;
  const calc = calculateParkingFee(rec.type, rec.entryMs, rec.exitMs, {
    isLost: rec.isLost,
    isMember: rec.isMember
  });
  sendToNativePrinter(buildExitReceiptText(rec, calc));
}

function voidHistory(recordId) {
  const rec = posState.completed.find((r) => r.id === recordId);
  if (!rec || rec.voided) return;
  const reason = prompt("Alasan void / pembatalan transaksi:", "Salah input");
  if (reason === null) return;
  rec.voided = true;
  rec.voidReason = reason.trim() || "Dibatalkan";
  savePosState();
}

function renderKpi() {
  const validTx = posState.completed.filter((r) => !r.voided);
  const revenue = validTx.reduce((sum, r) => sum + Number(r.total || 0), 0);

  const aEl = $("kpiActive");
  const dEl = $("kpiDone");
  const rEl = $("kpiRevenue");

  if (aEl) aEl.textContent = String(posState.active.length);
  if (dEl) dEl.textContent = String(validTx.length);
  if (rEl) rEl.textContent = formatRupiah(revenue);
}

function renderReport() {
  const validTx = posState.completed.filter((r) => !r.voided);
  const byMethod = { TUNAI: 0, QRIS: 0, "E-MONEY": 0 };
  validTx.forEach((r) => {
    const key = byMethod[r.payMethod] !== undefined ? r.payMethod : "TUNAI";
    byMethod[key] += Number(r.total || 0);
  });

  const bdEl = $("breakdownList");
  if (bdEl) {
    bdEl.innerHTML = Object.entries(byMethod).map(([method, amt]) => `
      <div class="kpi-card">
        <div class="kpi-label">${method}</div>
        <div class="kpi-value mono accent-text">${formatRupiah(amt)}</div>
      </div>
    `).join("");
  }

  const histEl = $("historyList");
  if (!histEl) return;

  if (posState.completed.length === 0) {
    histEl.innerHTML = `<div class="muted-xs" style="text-align:center;padding:16px 0;">Belum ada transaksi selesai pada shift ini.</div>`;
    return;
  }

  histEl.innerHTML = posState.completed.map((r) => {
    const cfg = getTariffConfig(r.type);
    return `
      <div class="ticket-row">
        <div>
          <div class="row-gap">
            <span class="mono bold-md">${r.plate}</span>
            <span class="badge">${cfg.label}</span>
            <span class="badge">${r.payMethod}</span>
            ${r.voided ? `<span class="badge badge-void">VOID</span>` : ""}
          </div>
          <div class="muted-xs mono" style="margin-top:4px;">${r.code} • ${formatShortDate(r.paidAt)}</div>
          ${r.voided && r.voidReason ? `<div class="muted-xs" style="color:var(--danger);margin-top:2px;">Void: ${r.voidReason}</div>` : ""}
          <div class="mono bold-sm" style="margin-top:4px;${r.voided ? "text-decoration:line-through;opacity:0.6;" : ""}">
            ${formatRupiah(r.total)}
          </div>
        </div>
        <div class="row-gap">
          <button type="button" onclick="reprintHistory('${r.id}')" class="btn btn-ghost btn-sm">Cetak</button>
          ${!r.voided ? `<button type="button" onclick="voidHistory('${r.id}')" class="btn btn-danger btn-sm">Void</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

function exportCsv() {
  const headers = ["Kode", "Plat", "Jenis", "Masuk", "Keluar", "Metode", "Total", "Status"];
  const rows = posState.completed.map((r) => [
    r.code,
    r.plate,
    r.type,
    formatShortDate(r.entryMs),
    formatShortDate(r.exitMs),
    r.payMethod,
    r.voided ? 0 : r.total,
    r.voided ? "VOID" : "LUNAS"
  ]);
  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(",")).join("\n");
  downloadBlob("rekap-eparkir.csv", csv, "text/csv;charset=utf-8;");
}

function exportJsonBackup() {
  const payload = JSON.stringify({ exportedAt: new Date().toISOString(), settings, posState }, null, 2);
  downloadBlob("backup-eparkir.json", payload, "application/json;charset=utf-8;");
}

function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetShiftConfirm() {
  if (!confirm("Tutup shift dan hapus riwayat transaksi selesai saat ini? Kendaraan aktif tetap dipertahankan.")) return;
  posState.completed = [];
  posState.shiftStartedAt = Date.now();
  savePosState();
}

function loadSettingsToForm() {
  if ($("cfgAppTitle")) $("cfgAppTitle").value = settings.appTitle || "";
  if ($("cfgBuildingName")) $("cfgBuildingName").value = settings.buildingName || "";
  if ($("cfgStreetAddress")) $("cfgStreetAddress").value = settings.streetAddress || "";
  if ($("cfgFooterNote")) $("cfgFooterNote").value = settings.footerNote || "";
  if ($("cfgPrinterMode")) $("cfgPrinterMode").value = settings.printerMode || "AUTO";
  if ($("cfgPaperWidth")) $("cfgPaperWidth").value = String(settings.paperWidth || 58);
  if ($("cfgBtFilter")) $("cfgBtFilter").value = settings.btFilter || "";
  if ($("cfgGraceMinutes")) $("cfgGraceMinutes").value = Number(settings.graceMinutes || 0);
  if ($("cfgAutoCut")) $("cfgAutoCut").checked = settings.autoCut !== false;
  if ($("cfgLostFee")) $("cfgLostFee").value = Number(settings.lostFee != null ? settings.lostFee : 15000);
  if ($("cfgMembers")) $("cfgMembers").value = (settings.members || []).join(", ");
  renderTariffEditor();
}

function renderTariffEditor() {
  const box = $("tariffEditor");
  if (!box) return;

  box.innerHTML = Object.keys(settings.tariffs).map((key) => {
    const t = settings.tariffs[key];
    return `
      <div class="info-strip" style="flex-direction:column;align-items:stretch;">
        <div class="bold-sm">${t.label} (${key})</div>
        <div class="grid-2">
          <div class="field">
            <label>Tarif Jam 1 (Rp)</label>
            <input type="number" class="input mono" data-t-key="${key}" data-t-field="first" value="${t.first}" onchange="saveSettingsFromForm()" />
          </div>
          <div class="field">
            <label>Tarif / Jam Berikutnya (Rp)</label>
            <input type="number" class="input mono" data-t-key="${key}" data-t-field="next" value="${t.next}" onchange="saveSettingsFromForm()" />
          </div>
        </div>
        <div class="field">
          <label>Maksimal Harian (Rp)</label>
          <input type="number" class="input mono" data-t-key="${key}" data-t-field="maxDaily" value="${t.maxDaily}" onchange="saveSettingsFromForm()" />
        </div>
      </div>
    `;
  }).join("");
}

function saveSettingsFromForm(showToast = false) {
  settings.appTitle = ($("cfgAppTitle")?.value || "E-PARKIR POS").trim();
  settings.buildingName = ($("cfgBuildingName")?.value || "").trim();
  settings.streetAddress = ($("cfgStreetAddress")?.value || "").trim();
  settings.footerNote = ($("cfgFooterNote")?.value || "").trim();
  settings.printerMode = $("cfgPrinterMode")?.value || "AUTO";
  settings.paperWidth = Number($("cfgPaperWidth")?.value || 58);
  settings.btFilter = ($("cfgBtFilter")?.value || "").trim();
  settings.graceMinutes = Math.max(0, Number($("cfgGraceMinutes")?.value || 0));
  settings.autoCut = Boolean($("cfgAutoCut")?.checked);
  settings.lostFee = Math.max(0, Number($("cfgLostFee")?.value || 0));

  const rawMembers = ($("cfgMembers")?.value || "");
  settings.members = rawMembers
    .split(/[\n,]+/)
    .map((m) => normalizePlate(m))
    .filter(Boolean);

  document.querySelectorAll("[data-t-key]").forEach((inp) => {
    const k = inp.getAttribute("data-t-key");
    const f = inp.getAttribute("data-t-field");
    if (settings.tariffs[k] && f) {
      settings.tariffs[k][f] = Math.max(0, Number(inp.value || 0));
    }
  });

  saveSettings();
  if (showToast) {
    alert("Pengaturan berhasil disimpan.");
  }
}

function renderAll() {
  renderKpi();
  renderActiveTickets();
  renderReport();
}

function showAuthGate(message = "") {
  if ($("auth-view")) $("auth-view").classList.remove("hidden");
  if ($("app-view")) $("app-view").classList.add("hidden");
  if ($("auth-status-msg")) $("auth-status-msg").textContent = message;
  switchAuthTab("login");
}

function showParkingWorkspace(profile) {
  if ($("auth-view")) $("auth-view").classList.add("hidden");
  if ($("app-view")) $("app-view").classList.remove("hidden");
  if ($("user-info-badge")) {
    $("user-info-badge").textContent = `${profile.name || profile.email} • ${String(profile.role || "member").toUpperCase()}`;
  }

  if (!posInitialized) {
    applyHeaderAndTheme();
    populateVehicleSelects();
    loadSettingsToForm();
    renderAll();
    posInitialized = true;
  }

  const isAdmin = profile.role === "admin";
  if ($("admin-panel")) $("admin-panel").classList.toggle("hidden", !isAdmin);

  if (isAdmin) {
    watchAllMembersForAdmin(
      (members) => {
        const activePlates = members
          .filter((m) => m.status === "active" && m.plateNumber)
          .map((m) => normalizePlate(m.plateNumber))
          .filter(Boolean);

        if (activePlates.length) {
          const merged = new Set([...(settings.members || []), ...activePlates]);
          settings.members = Array.from(merged);
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        }

        const listEl = $("members-list");
        if (listEl) {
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
        }
      },
      (newMember) => {
        const msg = `Anggota baru mendaftar: ${newMember.name || newMember.email} (${newMember.plateNumber || "-"})`;
        if ($("admin-notif-banner")) {
          $("admin-notif-banner").textContent = msg;
          $("admin-notif-banner").classList.remove("hidden");
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.showNotification === "function") {
          window.AndroidBridge.showNotification("Pendaftaran Anggota E-Parkir", msg);
        }
      }
    );
  }
}

window.setMemberAccountStatus = async function (uid, nextStatus) {
  try {
    await setMemberStatus(uid, nextStatus);
  } catch (err) {
    alert("Gagal memperbarui status anggota: " + err.message);
  }
};

window.switchAuthTab = switchAuthTab;
window.toggleTheme = toggleTheme;
window.switchView = switchView;
window.toggleEntryTimeInput = toggleEntryTimeInput;
window.handleTicketIn = handleTicketIn;
window.openCheckout = openCheckout;
window.closeCheckout = closeCheckout;
window.recalculateCheckout = recalculateCheckout;
window.handleCheckout = handleCheckout;
window.reprintHistory = reprintHistory;
window.voidHistory = voidHistory;
window.exportCsv = exportCsv;
window.exportJsonBackup = exportJsonBackup;
window.resetShiftConfirm = resetShiftConfirm;
window.saveSettingsFromForm = saveSettingsFromForm;

document.addEventListener("DOMContentLoaded", () => {
  switchAuthTab("login");

  $("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await loginUser($("login-email").value, $("login-password").value);
    } catch (err) {
      showAuthGate("Login gagal: " + err.message);
    }
  });

  $("register-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await registerMember({
        name: $("reg-name").value,
        email: $("reg-email").value,
        password: $("reg-password").value,
        plateNumber: $("reg-plate")?.value || "",
        phone: $("reg-phone")?.value || ""
      });
      showAuthGate("Pendaftaran terkirim. Silakan tunggu persetujuan admin untuk login.");
    } catch (err) {
      showAuthGate("Pendaftaran gagal: " + err.message);
    }
  });

  $("logout-btn")?.addEventListener("click", async () => {
    await logoutUser();
  });

  watchAuthState(async (profile) => {
    currentAuthProfile = profile;
    if (!profile) {
      showAuthGate("");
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

setInterval(() => {
  const el = $("clockDisplay");
  if (el) el.textContent = new Date().toLocaleString("id-ID");
}, 1000);
