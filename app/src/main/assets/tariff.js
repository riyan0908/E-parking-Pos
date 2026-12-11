(function () {
  const DEFAULT_TARIFFS = {
    MOTOR: { label: "Motor", first: 3000, next: 2000, maxDaily: 15000 },
    MOBIL: { label: "Mobil", first: 6000, next: 4000, maxDaily: 35000 },
    TRUK:  { label: "Truk / Box", first: 10000, next: 6000, maxDaily: 60000 }
  };

  function readActiveSettings() {
    if (typeof window.getPosStore === "function") {
      try {
        const store = window.getPosStore();
        if (store && store.settings) return store.settings;
      } catch (_) {}
    }
    if (typeof getSettings === "function") {
      try {
        return getSettings() || {};
      } catch (_) {}
    }
    return {};
  }

  function normalizePlate(plate) {
    return String(plate || "").replace(/\s+/g, " ").trim().toUpperCase();
  }

  function isMemberPlate(plate, membersList) {
    const target = normalizePlate(plate).replace(/\s+/g, "");
    if (!target) return false;

    const list = Array.isArray(membersList)
      ? membersList
      : String(membersList || readActiveSettings().members || "").split(",");

    return list.some((m) => normalizePlate(m).replace(/\s+/g, "") === target);
  }

  function getTariffConfig(type) {
    const key = String(type || "MOTOR").trim().toUpperCase();
    const settings = readActiveSettings();
    const custom = settings.tariffs && settings.tariffs[key];
    const base = DEFAULT_TARIFFS[key] || DEFAULT_TARIFFS.MOTOR;

    let firstVal = custom && custom.first != null ? custom.first : base.first;
    let nextVal = custom && custom.next != null ? custom.next : base.next;
    const maxDailyVal = custom && custom.maxDaily != null ? custom.maxDaily : base.maxDaily;

    if (key === "MOTOR") {
      if (settings.motorFirstRate != null) firstVal = settings.motorFirstRate;
      else if (settings.rateMotor != null) firstVal = settings.rateMotor;
      if (settings.motorNextRate != null) nextVal = settings.motorNextRate;
    } else if (key === "MOBIL") {
      if (settings.carFirstRate != null) firstVal = settings.carFirstRate;
      else if (settings.rateMobil != null) firstVal = settings.rateMobil;
      if (settings.carNextRate != null) nextVal = settings.carNextRate;
    }

    return {
      label: (custom && custom.label) || base.label,
      first: Math.max(0, Number(firstVal) || 0),
      next: Math.max(0, Number(nextVal) || 0),
      maxDaily: Math.max(0, Number(maxDailyVal) || 0)
    };
  }

  function calculateParkingFee(type, entryMs, exitMs, options = {}) {
    const settings = readActiveSettings();
    const graceMinutes = Math.max(0, Number(settings.graceMinutes || 0));
    const lostFeeConfig = Math.max(0, Number(settings.lostFee != null ? settings.lostFee : 15000));
    const cfg = getTariffConfig(type);

    const diffMs = Math.max(0, Number(exitMs || 0) - Number(entryMs || 0));
    const totalMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    const isLost = Boolean(options.isLost);
    const isMember = Boolean(options.isMember);
    const lostFee = isLost ? lostFeeConfig : 0;

    let parkingFee = 0;
    let inGrace = false;

    if (isMember) {
      parkingFee = 0;
    } else if (totalMinutes <= graceMinutes && !isLost) {
      parkingFee = 0;
      inGrace = true;
    } else {
      const billedHours = Math.max(1, Math.ceil(diffMs / 3600000));
      parkingFee = cfg.first;
      if (billedHours > 1) {
        parkingFee += (billedHours - 1) * cfg.next;
      }
      if (cfg.maxDaily > 0 && parkingFee > cfg.maxDaily) {
        parkingFee = cfg.maxDaily;
      }
    }

    const total = parkingFee + lostFee;

    return {
      hours,
      mins,
      totalMinutes,
      parkingFee,
      lostFee,
      total,
      inGrace,
      isMember
    };
  }

  window.DEFAULT_TARIFFS = DEFAULT_TARIFFS;
  window.normalizePlate = normalizePlate;
  window.isMemberPlate = isMemberPlate;
  window.getTariffConfig = getTariffConfig;
  window.calculateParkingFee = calculateParkingFee;
})();
