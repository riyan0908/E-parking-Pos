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

  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) themeBtn.textContent = isDark ? "Terang" : "Gelap";

  const titleEl = document.getElementById("headerBrandTitle");
  const subEl = document.getElementById("headerLocationSub");
  if (titleEl) titleEl.textContent = (settings.appTitle || "E-PARKIR POS").toUpperCase();

  const locParts = [settings.buildingName, settings.streetAddress].map((x) => (x || "").trim()).filter(Boolean);
  if (subEl) subEl.textContent = locParts.length ? locParts.join(" • ") : "Gedung / Area Parkir";
}

function toggleTheme() {
  settings.theme = settings.theme === "dark" ? "light" : "dark";
  saveSettings();
}

function switchView(viewName) {
  ["masuk", "keluar", "rekap", "pengaturan"].forEach((v) => {
    const sec = document.getElementById(`view-${v}`);
    const nav = document.getElementById(`nav-${v}`);
    if (sec) sec.classList.toggle("hidden", v !== viewName);
    if (nav) nav.classList.toggle("active", v === viewName);
  });

  if (viewName === "keluar") renderActiveTickets();
  if (viewName === "rekap") renderReport();
  if (viewName === "pengaturan") loadSettingsToForm();
}

function toggleEntryTimeInput() {
  const mode = document.getElementById("inTimeMode").value;
  const box = document.getElementById("inManualBox");
  const inp = document.getElementById("inManualDt");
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

  const inType = document.getElementById("inType");
  const coType = document.getElementById("coType");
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
  const plate = normalizePlate(document.getElementById("inPlate").value);
  if (!plate) {
    alert("Masukkan nomor polisi kendaraan.");
    return;
  }

  const type = document.getElementById("inType").value || "MOTOR";
  const mode = document.getElementById("inTimeMode").value;
  const note = (document.getElementById("inNote").value || "").trim();
  const entryMs = mode === "manual"
    ? fromLocalInputValue(document.getElementById("inManualDt").value)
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

  document.getElementById("inPlate").value = "";
  document.getElementById("inNote").value = "";

  const receiptText = buildEntryTicketText(ticket, member);
  sendToNativePrinter(receiptText);
  switchView("keluar");
}

function renderActiveTickets() {
  const q = normalizePlate(document.getElementById("searchPlate")?.value || "");
  const listEl = document.getElementById("activeTicketList");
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
  document.getElementById("checkoutPanel").classList.remove("hidden");
  document.getElementById("coCode").textContent = item.code;
  document.getElementById("coPlate").value = item.plate;
  document.getElementById("coType").value = item.type;
  document.getElementById("coEntryDt").value = toLocalInputValue(item.entryMs);
  document.getElementById("coExitDt").value = toLocalInputValue(Date.now());
  document.getElementById("coLost").checked = false;
  document.getElementById("coPayMethod").value = "TUNAI";
  document.getElementById("coReceived").value = "";

  recalculateCheckout();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeCheckout() {
  activeCheckoutTicketId = null;
  const panel = document.getElementById("checkoutPanel");
  if (panel) panel.classList.add("hidden");
}

function recalculateCheckout() {
  const plate = normalizePlate(document.getElementById("coPlate").value);
  const type = document.getElementById("coType").value || "MOTOR";
  const entryMs = fromLocalInputValue(document.getElementById("coEntryDt").value);
  const exitMs = fromLocalInputValue(document.getElementById("coExitDt").value);
  const isLost = Boolean(document.getElementById("coLost").checked);
  const isMember = isMemberPlate(plate, settings.members);
  const payMethod = document.getElementById("coPayMethod").value;

  const calc = calculateParkingFee(type, entryMs, exitMs, { isLost, isMember });
  document.getElementById("coDuration").textContent = `Durasi: ${calc.hours}j ${calc.mins}m`;
  document.getElementById("coTotal").textContent = formatRupiah(calc.total);

  const cashInput = document.getElementById("coReceived");
  if (payMethod !== "TUNAI") {
    cashInput.value = calc.total;
    cashInput.disabled = true;
  } else {
    cashInput.disabled = false;
  }

  const received = Number(cashInput.value || 0);
  const change = Math.max(0, received - calc.total);
  document.getElementById("coChange").textContent = formatRupiah(change);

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

  const aEl = document.getElementById("kpiActive");
  const dEl = document.getElementById("kpiDone");
  const rEl = document.getElementById("kpiRevenue");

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

  const bdEl = document.getElementById("breakdownList");
  if (bdEl) {
    bdEl.innerHTML = Object.entries(byMethod).map(([method, amt]) => `
      <div class="kpi-card">
        <div class="kpi-label">${method}</div>
        <div class="kpi-value mono accent-text">${formatRupiah(amt)}</div>
      </div>
    `).join("");
  }

  const histEl = document.getElementById("historyList");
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
  document.getElementById("cfgAppTitle").value = settings.appTitle || "";
  document.getElementById("cfgBuildingName").value = settings.buildingName || "";
  document.getElementById("cfgStreetAddress").value = settings.streetAddress || "";
  document.getElementById("cfgFooterNote").value = settings.footerNote || "";
  document.getElementById("cfgPrinterMode").value = settings.printerMode || "AUTO";
  document.getElementById("cfgPaperWidth").value = String(settings.paperWidth || 58);
  document.getElementById("cfgBtFilter").value = settings.btFilter || "";
  document.getElementById("cfgGraceMinutes").value = Number(settings.graceMinutes || 0);
  document.getElementById("cfgAutoCut").checked = settings.autoCut !== false;
  document.getElementById("cfgLostFee").value = Number(settings.lostFee != null ? settings.lostFee : 15000);
  document.getElementById("cfgMembers").value = (settings.members || []).join(", ");
  renderTariffEditor();
}

function renderTariffEditor() {
  const box = document.getElementById("tariffEditor");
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
  settings.appTitle = (document.getElementById("cfgAppTitle").value || "E-PARKIR POS").trim();
  settings.buildingName = (document.getElementById("cfgBuildingName").value || "").trim();
  settings.streetAddress = (document.getElementById("cfgStreetAddress").value || "").trim();
  settings.footerNote = (document.getElementById("cfgFooterNote").value || "").trim();
  settings.printerMode = document.getElementById("cfgPrinterMode").value || "AUTO";
  settings.paperWidth = Number(document.getElementById("cfgPaperWidth").value || 58);
  settings.btFilter = (document.getElementById("cfgBtFilter").value || "").trim();
  settings.graceMinutes = Math.max(0, Number(document.getElementById("cfgGraceMinutes").value || 0));
  settings.autoCut = Boolean(document.getElementById("cfgAutoCut").checked);
  settings.lostFee = Math.max(0, Number(document.getElementById("cfgLostFee").value || 0));

  const rawMembers = (document.getElementById("cfgMembers").value || "");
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

setInterval(() => {
  const el = document.getElementById("clockDisplay");
  if (el) el.textContent = new Date().toLocaleString("id-ID");
}, 1000);

applyHeaderAndTheme();
populateVehicleSelects();
loadSettingsToForm();
renderAll();
