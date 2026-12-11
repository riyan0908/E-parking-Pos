export const STATE_KEY = "eparkir_pos_state_v2";
export const SETTINGS_KEY = "eparkir_pos_settings_v2";
const LEGACY_STATE_KEY = "eparkir_pos_state_v1";

export const DEFAULT_SETTINGS = {
  appTitle: "E-PARKIR POS",
  buildingName: "",
  streetAddress: "",
  footerNote: "Simpan tiket saat keluar • Kehilangan tiket kena denda",
  lostNote: "",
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

export function $(id) {
  return document.getElementById(id);
}

export function loadSettings() {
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

    const legacyRaw = localStorage.getItem(LEGACY_STATE_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      const legacySettings = legacyParsed && legacyParsed.settings ? legacyParsed.settings : null;
      if (legacySettings) {
        const membersArr = Array.isArray(legacySettings.members)
          ? legacySettings.members
          : String(legacySettings.members || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

        return {
          ...DEFAULT_SETTINGS,
          ...legacySettings,
          members: membersArr,
          tariffs: {
            ...DEFAULT_SETTINGS.tariffs,
            MOTOR: {
              ...DEFAULT_SETTINGS.tariffs.MOTOR,
              first: Number(legacySettings.motorFirstRate ?? legacySettings.rateMotor ?? DEFAULT_SETTINGS.tariffs.MOTOR.first),
              next: Number(legacySettings.motorNextRate ?? DEFAULT_SETTINGS.tariffs.MOTOR.next)
            },
            MOBIL: {
              ...DEFAULT_SETTINGS.tariffs.MOBIL,
              first: Number(legacySettings.carFirstRate ?? legacySettings.rateMobil ?? DEFAULT_SETTINGS.tariffs.MOBIL.first),
              next: Number(legacySettings.carNextRate ?? DEFAULT_SETTINGS.tariffs.MOBIL.next)
            },
            ...(legacySettings.tariffs || {})
          }
        };
      }
    }
  } catch (_) {}

  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

export function saveSettingsToStorage(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (_) {
    return false;
  }
}

export function loadPosState() {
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

    const legacyRaw = localStorage.getItem(LEGACY_STATE_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      return {
        active: Array.isArray(legacyParsed.activeTickets) ? legacyParsed.activeTickets : [],
        completed: Array.isArray(legacyParsed.completedTickets) ? legacyParsed.completedTickets : [],
        seq: Number(legacyParsed.seq || 1),
        shiftStartedAt: Number(legacyParsed.shiftStartedAt || Date.now())
      };
    }
  } catch (_) {}

  return { active: [], completed: [], seq: 1, shiftStartedAt: Date.now() };
}

export function savePosStateToStorage(posState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(posState));
    return true;
  } catch (_) {
    return false;
  }
}

export function formatRupiah(amount) {
  return "Rp " + Number(amount || 0).toLocaleString("id-ID");
}

export function formatShortDate(ms) {
  const d = new Date(Number(ms || Date.now()));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)} ${p(d.getHours())}.${p(d.getMinutes())}`;
}

export function toLocalInputValue(ms) {
  const d = new Date(Number(ms || Date.now()));
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInputValue(val) {
  if (!val) return Date.now();
  const ms = new Date(val).getTime();
  return Number.isNaN(ms) ? Date.now() : ms;
}

if (typeof window !== "undefined") {
  window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  window.loadSettings = loadSettings;
  window.saveSettingsToStorage = saveSettingsToStorage;
  window.loadPosState = loadPosState;
  window.savePosStateToStorage = savePosStateToStorage;
  window.formatRupiah = formatRupiah;
  window.formatShortDate = formatShortDate;
  window.toLocalInputValue = toLocalInputValue;
  window.fromLocalInputValue = fromLocalInputValue;
}
