(function () {
  var STATE_KEY = "eparkir_pos_state_v2";
  var SETTINGS_KEY = "eparkir_pos_settings_v2";
  var LEGACY_STATE_KEY = "eparkir_pos_state_v1";

  var DEFAULT_SETTINGS = {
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

  function $(id) {
    return document.getElementById(id);
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULT_SETTINGS, parsed, {
          members: Array.isArray(parsed.members) ? parsed.members : [],
          tariffs: Object.assign({}, DEFAULT_SETTINGS.tariffs, parsed.tariffs || {})
        });
      }

      var legacyRaw = localStorage.getItem(LEGACY_STATE_KEY);
      if (legacyRaw) {
        var legacyParsed = JSON.parse(legacyRaw);
        var legacySettings = legacyParsed && legacyParsed.settings ? legacyParsed.settings : null;
        if (legacySettings) {
          var membersArr = Array.isArray(legacySettings.members)
            ? legacySettings.members
            : String(legacySettings.members || "")
                .split(",")
                .map(function (s) { return s.trim(); })
                .filter(Boolean);

          return Object.assign({}, DEFAULT_SETTINGS, legacySettings, {
            members: membersArr,
            tariffs: Object.assign({}, DEFAULT_SETTINGS.tariffs, {
              MOTOR: Object.assign({}, DEFAULT_SETTINGS.tariffs.MOTOR, {
                first: Number(legacySettings.motorFirstRate ?? legacySettings.rateMotor ?? DEFAULT_SETTINGS.tariffs.MOTOR.first),
                next: Number(legacySettings.motorNextRate ?? DEFAULT_SETTINGS.tariffs.MOTOR.next)
              }),
              MOBIL: Object.assign({}, DEFAULT_SETTINGS.tariffs.MOBIL, {
                first: Number(legacySettings.carFirstRate ?? legacySettings.rateMobil ?? DEFAULT_SETTINGS.tariffs.MOBIL.first),
                next: Number(legacySettings.carNextRate ?? DEFAULT_SETTINGS.tariffs.MOBIL.next)
              })
            }, legacySettings.tariffs || {})
          });
        }
      }
    } catch (_) {}

    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }

  function saveSettingsToStorage(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadPosState() {
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return {
          active: Array.isArray(parsed.active) ? parsed.active : [],
          completed: Array.isArray(parsed.completed) ? parsed.completed : [],
          seq: Number(parsed.seq || 1),
          shiftStartedAt: Number(parsed.shiftStartedAt || Date.now())
        };
      }

      var legacyRaw = localStorage.getItem(LEGACY_STATE_KEY);
      if (legacyRaw) {
        var legacyParsed = JSON.parse(legacyRaw);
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

  function savePosStateToStorage(posState) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(posState));
      return true;
    } catch (_) {
      return false;
    }
  }

  function formatRupiah(amount) {
    return "Rp " + Number(amount || 0).toLocaleString("id-ID");
  }

  function formatShortDate(ms) {
    var d = new Date(Number(ms || Date.now()));
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + String(d.getFullYear()).slice(-2) + " " + p(d.getHours()) + "." + p(d.getMinutes());
  }

  function toLocalInputValue(ms) {
    var d = new Date(Number(ms || Date.now()));
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function fromLocalInputValue(val) {
    if (!val) return Date.now();
    var ms = new Date(val).getTime();
    return Number.isNaN(ms) ? Date.now() : ms;
  }

  window.STATE_KEY = STATE_KEY;
  window.SETTINGS_KEY = SETTINGS_KEY;
  window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  window.$ = $;
  window.loadSettings = loadSettings;
  window.saveSettingsToStorage = saveSettingsToStorage;
  window.loadPosState = loadPosState;
  window.savePosStateToStorage = savePosStateToStorage;
  window.formatRupiah = formatRupiah;
  window.formatShortDate = formatShortDate;
  window.toLocalInputValue = toLocalInputValue;
  window.fromLocalInputValue = fromLocalInputValue;
})();
