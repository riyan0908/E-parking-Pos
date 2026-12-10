const DEFAULT_TARIFFS = {
  MOTOR: { label: "Motor", first: 3000, next: 2000, maxDaily: 15000 },
  MOBIL: { label: "Mobil", first: 6000, next: 4000, maxDaily: 35000 },
  TRUK:  { label: "Truk / Box", first: 10000, next: 6000, maxDaily: 60000 }
};

function normalizePlate(plate) {
  return String(plate || "").replace(/\s+/g, " ").trim().toUpperCase();
}

function isMemberPlate(plate, membersList) {
  const target = normalizePlate(plate).replace(/\s+/g, "");
  if (!target || !Array.isArray(membersList)) return false;
  return membersList.some((m) => normalizePlate(m).replace(/\s+/g, "") === target);
}

function getTariffConfig(type) {
  const settings = typeof getSettings === "function" ? getSettings() : {};
  const custom = settings.tariffs && settings.tariffs[type];
  const base = DEFAULT_TARIFFS[type] || DEFAULT_TARIFFS.MOTOR;
  return {
    label: (custom && custom.label) || base.label,
    first: Number(custom && custom.first != null ? custom.first : base.first),
    next: Number(custom && custom.next != null ? custom.next : base.next),
    maxDaily: Number(custom && custom.maxDaily != null ? custom.maxDaily : base.maxDaily)
  };
}

function calculateParkingFee(type, entryMs, exitMs, options = {}) {
  const settings = typeof getSettings === "function" ? getSettings() : {};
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
