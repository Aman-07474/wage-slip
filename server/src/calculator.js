function round2(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function roundInt(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n);
}

function toNum(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const cleaned = String(val).replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function hasValue(val) {
  return val !== null && val !== undefined && String(val).trim() !== '';
}

function lookupDesignationRate(designation, rules) {
  if (!designation || !rules?.basicRateByDesignation) {
    return toNum(rules?.defaultBasicRate, 513.63);
  }
  const needle = String(designation).trim().toLowerCase();
  for (const [key, rate] of Object.entries(rules.basicRateByDesignation)) {
    if (key.trim().toLowerCase() === needle) {
      return toNum(rate, toNum(rules.defaultBasicRate, 513.63));
    }
  }
  return toNum(rules.defaultBasicRate, 513.63);
}

/**
 * Computes a complete Wage Slip object from raw employee fields + rules.
 * Preserves explicit Excel values when provided (including explicit 0s),
 * and rounds all decimal amounts to whole rupees when roundAmountsToInteger !== false.
 */
function calculateSlip(raw, rules = {}, options = {}) {
  const autoCalculateMissing = options.autoCalculateMissing !== false;
  const useInteger = rules.roundAmountsToInteger !== false;
  const rAmt = (n) => (useInteger ? roundInt(n) : round2(n));

  const presentDays = hasValue(raw.presentDays)
    ? toNum(raw.presentDays, 0)
    : toNum(rules.defaultPresentDays, 26);
  const paidHoliday = hasValue(raw.paidHoliday)
    ? toNum(raw.paidHoliday, 0)
    : toNum(rules.defaultPaidHolidays, 0);
  const totalDays = hasValue(raw.totalDays)
    ? toNum(raw.totalDays, presentDays + paidHoliday)
    : round2(presentDays + paidHoliday);

  const designationRate = lookupDesignationRate(raw.designation, rules);
  const rawBasicRate = hasValue(raw.basicRate)
    ? toNum(raw.basicRate, designationRate)
    : designationRate;

  // Multiply using exact rate first, then round payable amount
  const basicPayable = hasValue(raw.basicPayable)
    ? rAmt(toNum(raw.basicPayable))
    : autoCalculateMissing
      ? rAmt(rawBasicRate * totalDays)
      : 0;

  const hraPayable = hasValue(raw.hraPayable)
    ? rAmt(toNum(raw.hraPayable))
    : autoCalculateMissing
      ? rAmt(toNum(raw.hraRate, toNum(rules.hraRate, 0)) * totalDays)
      : 0;

  const rawHraRate = hasValue(raw.hraRate)
    ? toNum(raw.hraRate, 0)
    : hraPayable === 0
      ? 0
      : totalDays > 0
        ? hraPayable / totalDays
        : toNum(rules.hraRate, 0);

  const bonusPayable = hasValue(raw.bonusPayable)
    ? rAmt(toNum(raw.bonusPayable))
    : autoCalculateMissing
      ? rAmt((basicPayable * toNum(rules.bonusPercent, 8.33)) / 100)
      : 0;

  const performanceIncentive = hasValue(raw.performanceIncentive)
    ? rAmt(toNum(raw.performanceIncentive))
    : 0;

  const attAllowance = hasValue(raw.attAllowance)
    ? rAmt(toNum(raw.attAllowance))
    : autoCalculateMissing
      ? rAmt(toNum(rules.attAllowancePerDay, 55) * presentDays)
      : 0;

  const otherAllowance = hasValue(raw.otherAllowance)
    ? rAmt(toNum(raw.otherAllowance))
    : 0;

  const leavePayable = hasValue(raw.leavePayable)
    ? rAmt(toNum(raw.leavePayable))
    : autoCalculateMissing
      ? rAmt(toNum(raw.leaveRate, toNum(rules.leaveAllowancePerDay, 29.63)) * totalDays)
      : 0;

  const rawLeaveRate = hasValue(raw.leaveRate)
    ? toNum(raw.leaveRate, 0)
    : hasValue(raw.leavePayable)
      ? leavePayable > 0 && totalDays > 0
        ? leavePayable / totalDays
        : 0
      : toNum(rules.leaveAllowancePerDay, 29.63);

  const totalEarnings = rAmt(
    basicPayable +
    hraPayable +
    bonusPayable +
    performanceIncentive +
    attAllowance +
    otherAllowance +
    leavePayable
  );

  // Deductions
  let pf = 0;
  if (hasValue(raw.pf)) {
    pf = rAmt(toNum(raw.pf));
  } else if (autoCalculateMissing) {
    const rawPf = (basicPayable * toNum(rules.pfPercent, 12)) / 100;
    pf = useInteger || rules.pfRoundToInteger ? roundInt(rawPf) : round2(rawPf);
  }

  const pt = hasValue(raw.pt)
    ? rAmt(toNum(raw.pt))
    : autoCalculateMissing && totalEarnings > 0
      ? rAmt(toNum(rules.ptAmount, 200))
      : 0;

  const roomRent = hasValue(raw.roomRent) ? rAmt(toNum(raw.roomRent)) : 0;
  const advance = hasValue(raw.advance) ? rAmt(toNum(raw.advance)) : 0;

  const esic = hasValue(raw.esic)
    ? rAmt(toNum(raw.esic))
    : autoCalculateMissing
      ? rAmt((basicPayable * toNum(rules.esicPercent, 0.75)) / 100)
      : 0;

  const shoes = hasValue(raw.shoes) ? rAmt(toNum(raw.shoes)) : 0;
  const lossOrDamage = hasValue(raw.lossOrDamage) ? rAmt(toNum(raw.lossOrDamage)) : 0;
  const canteen = hasValue(raw.canteen) ? rAmt(toNum(raw.canteen)) : 0;
  const baseOtherDed = hasValue(raw.otherDeduction) ? rAmt(toNum(raw.otherDeduction)) : 0;
  const otherDeduction = rAmt(baseOtherDed + lossOrDamage);

  const totalDeductions = rAmt(
    pf + pt + roomRent + advance + esic + canteen + shoes + otherDeduction
  );
  const netPayable = rAmt(totalEarnings - totalDeductions);

  return {
    id: raw.id || undefined,
    srNo: raw.srNo || '',
    empCode: String(raw.empCode || '').trim(),
    name: String(raw.name || '').trim(),
    contractorName: String(raw.contractorName || '').trim(),
    joinDate: String(raw.joinDate || '').trim(),
    area: String(raw.area || '').trim(),
    department: String(raw.department || '').trim(),
    section: String(raw.section || '').trim(),
    designation: String(raw.designation || '').trim(),
    presentDays,
    paidHoliday,
    totalDays,
    earnings: {
      basicRate: round2(rawBasicRate),
      basicPayable,
      hraRate: round2(rawHraRate),
      hraPayable,
      bonusPayable,
      performanceIncentive,
      attAllowance,
      otherAllowance,
      leaveRate: round2(rawLeaveRate),
      leavePayable,
      total: totalEarnings,
    },
    deductions: {
      pf,
      pt,
      roomRent,
      advance,
      esic,
      canteen,
      shoes,
      otherDeduction,
      total: totalDeductions,
    },
    esicNo: String(raw.esicNo || '').trim(),
    uanNo: String(raw.uanNo || '').trim(),
    paymentMode: String(raw.paymentMode || rules.defaultPaymentMode || 'NEFT').trim(),
    bankAccount: String(raw.bankAccount || '').trim(),
    ifscCode: String(raw.ifscCode || '').trim().toUpperCase(),
    netPayable,
  };
}

module.exports = {
  round2,
  roundInt,
  toNum,
  calculateSlip,
};
