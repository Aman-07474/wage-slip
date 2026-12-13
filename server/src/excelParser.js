const XLSX = require('xlsx');

const FIELD_SYNONYMS = {
  srNo: ['sr.no', 'sr no', 'srno', 's.no', 'sno', 'sl no', 'sl.no', 'serial'],
  empCode: [
    'employeeid',
    'employee id',
    'code',
    'emp code',
    'emp. code',
    'empcode',
    'emp_code',
    'employee code',
    'emp id',
  ],
  name: ['name', 'employee name', 'name of employee', 'emp name', 'worker name', 'full name'],
  contractorName: ['contractor name', 'contractor', 'company', 'vendor'],
  joinDate: ['doj', 'joindate', 'join date', 'date of joining', 'joining date'],
  area: ['area', 'work area', 'plant', 'location', 'unit'],
  department: ['department', 'dept', 'dept.'],
  section: ['section', 'sec', 'line'],
  designation: ['designation', 'desig', 'role', 'category', 'skill', 'post'],
  presentDays: [
    'pres attendance',
    'present attendance',
    'present days',
    'present',
    'p days',
    'working days',
    'days worked',
    'att days',
    'attendance',
  ],
  paidHoliday: ['hol', 'paid holiday', 'ph', 'holiday', 'paid holidays', 'wo/ph'],
  totalDays: [
    'total attandance',
    'total attendance',
    'total days',
    'payable days',
    'net days',
    'total working days',
  ],
  basicRate: [
    'rate of pay (basic+sp.allow.)',
    'rate of pay',
    'basic rate',
    'daily rate',
    'rate',
    'per day rate',
    'wage rate',
  ],
  basicPayable: [
    'basic+sp.allow',
    'basic+sp.allow.',
    'basic sp allow',
    'basic',
    'basic payable',
    'basic amt',
    'basic salary',
    'basic earned',
  ],
  hraRate: ['hra rate'],
  hraPayable: ['hra', 'hra payable', 'house rent allowance'],
  bonusPayable: ['bonus amount', 'bonus', 'bonus allowance', 'bonus payable'],
  performanceIncentive: [
    'incentive amount',
    'performance incentive',
    'incentive',
    'perf incentive',
    'pi',
  ],
  attAllowance: [
    'atten allow',
    'att. allowance',
    'att allowance',
    'attendance allowance',
    'att.allow',
  ],
  otherAllowance: ['other allowance', 'misc allowance', 'special allowance', 'washing allowance'],
  leaveRate: ['leave rate', 'leave allowance rate'],
  leavePayable: ['leave amount', 'leave allowance', 'leave payable', 'el', 'leave amt'],
  pf: ['pf', 'epf', 'pf deduction', 'provident fund'],
  pt: ['p.t.', 'p.t', 'pt', 'prof tax', 'professional tax', 'p.tax'],
  roomRent: ['room rent', 'rent', 'accommodation'],
  advance: ['advance', 'adv', 'loan', 'salary advance'],
  esic: ['esi', 'esic deduction', 'esi deduction'],
  shoes: ['shoes', 'uniform', 'safety shoes', 'ppe'],
  lossOrDamage: ['loss or dmage', 'loss or damage', 'loss/damage', 'damage'],
  canteen: ['canteen', 'canteen ded', 'canteen deduction'],
  otherDeduction: [
    'other ded (lwf)',
    'other ded',
    'other deduction',
    'lwf',
    'misc deduction',
  ],
  esicNo: ['esic', 'esic no', 'esic. no.', 'esic number', 'esi no', 'ip no'],
  uanNo: ['uan', 'uan no', 'uan number', 'pf uan'],
  paymentMode: ['mode of payment', 'payment mode', 'pay mode', 'mode'],
  bankAndIfsc: [
    'signature of employee',
    'signature',
    'bank & ifsc',
    'bank/ifsc',
    'bank and ifsc',
    'account & ifsc',
  ],
  bankAccount: ['bank a/c no', 'bank a/c no.', 'account no', 'bank account', 'a/c no', 'acct no'],
  ifscCode: ['ifsc', 'ifsc code', 'ifsc code.'],
};

const MONTH_MAP = {
  jan: 'JANUARY',
  january: 'JANUARY',
  feb: 'FEBRUARY',
  february: 'FEBRUARY',
  mar: 'MARCH',
  march: 'MARCH',
  apr: 'APRIL',
  april: 'APRIL',
  may: 'MAY',
  jun: 'JUNE',
  june: 'JUNE',
  jul: 'JULY',
  july: 'JULY',
  aug: 'AUGUST',
  august: 'AUGUST',
  sep: 'SEPTEMBER',
  sept: 'SEPTEMBER',
  september: 'SEPTEMBER',
  oct: 'OCTOBER',
  october: 'OCTOBER',
  nov: 'NOVEMBER',
  november: 'NOVEMBER',
  dec: 'DECEMBER',
  december: 'DECEMBER',
};

function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Bifurcates combined Bank Account Number + IFSC Code strings such as:
 *   "45763456461   SBIN0008152"
 *   "3232000100131628PUNB0323200"
 *   "007110537780   IPOS0000001"
 *   ";'" (ignored -> empty)
 */
function splitBankAndIfsc(rawValue) {
  const str = String(rawValue ?? '').trim();
  if (!str) return { bankAccount: '', ifscCode: '' };

  // Indian IFSC: 4 letters + '0' + 6 alphanumeric characters (11 chars total)
  const ifscMatch = str.match(/([A-Za-z]{4}0[A-Za-z0-9]{6})/);
  if (ifscMatch) {
    const ifscCode = ifscMatch[1].toUpperCase();
    const beforeAndAfter = str.replace(ifscMatch[0], ' ');
    const digitChunks = beforeAndAfter.match(/\d{6,22}/g);
    const bankAccount = digitChunks ? digitChunks.join('') : '';
    return { bankAccount, ifscCode };
  }

  // Fallback: standalone bank account number without IFSC (ignore short noise / punctuation like ";'")
  const acctOnly = str.replace(/[^0-9]/g, '');
  if (acctOnly.length >= 8 && acctOnly.length <= 22 && !/[a-zA-Z]{2,}/.test(str)) {
    return { bankAccount: acctOnly, ifscCode: '' };
  }

  return { bankAccount: '', ifscCode: '' };
}

function detectHeaderRowIndex(rows) {
  const keywords = new Set([
    'sr no',
    'sr.no',
    'employeeid',
    'code',
    'emp code',
    'uan',
    'esic',
    'esi',
    'name',
    'doj',
    'contractor name',
    'joindate',
    'join date',
    'date of joining',
    'area',
    'department',
    'section',
    'designation',
    'pres attendance',
    'present days',
    'total attandance',
    'total attendance',
    'gross wages',
    'net amt',
    'signature of employee',
    'basic',
    'pf',
  ]);

  let bestIdx = 0;
  let bestScore = -1;

  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i++) {
    const row = rows[i] || [];
    const nonEmpty = row.filter((c) => String(c ?? '').trim() !== '');
    if (nonEmpty.length < 2) continue;

    let score = 0;
    for (const cell of nonEmpty) {
      const norm = normalizeHeader(cell);
      if (keywords.has(norm)) {
        score += 3;
      } else {
        for (const kw of keywords) {
          if (norm === kw || norm.includes(kw)) {
            score += 1;
            break;
          }
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function detectMonthFromBanner(bannerRows) {
  const text = bannerRows
    .flat()
    .map((c) => String(c || '').trim())
    .filter(Boolean)
    .join(' ');

  if (!text) return '';

  const match = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s.\-,/]*(\d{4})/i
  );
  if (match) {
    const m = MONTH_MAP[match[1].toLowerCase()];
    if (m) return `${m}-${match[2]}`;
  }
  return '';
}

function formatDateDDMMYYYY(val) {
  if (val === null || val === undefined || val === '') return '';

  if (typeof val === 'number' && val > 20000 && val < 80000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const dd = String(parsed.d).padStart(2, '0');
      const mm = String(parsed.m).padStart(2, '0');
      return `${dd}-${mm}-${parsed.y}`;
    }
  }

  const str = String(val).trim();
  if (!str) return '';

  const datePart = str.split(/\s+/)[0];
  const slashMatch = datePart.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (slashMatch) {
    let p1 = parseInt(slashMatch[1], 10);
    let p2 = parseInt(slashMatch[2], 10);
    let year = slashMatch[3];
    if (year.length === 2) year = `20${year}`;

    let day, month;
    if (p2 > 12) {
      month = p1;
      day = p2;
    } else if (p1 > 12) {
      day = p1;
      month = p2;
    } else if (str.includes('AM') || str.includes('PM') || str.includes('/')) {
      month = p1;
      day = p2;
    } else {
      day = p1;
      month = p2;
    }

    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
  }

  const isoMatch = datePart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${String(isoMatch[3]).padStart(2, '0')}-${String(isoMatch[2]).padStart(2, '0')}-${isoMatch[1]}`;
  }

  return str;
}

function looksLikeIdColumn(dataRows, header) {
  const samples = dataRows
    .slice(0, 10)
    .map((r) => String(r[header] ?? '').replace(/\D/g, ''))
    .filter(Boolean);
  if (samples.length === 0) return false;
  return samples.some((digits) => digits.length >= 8);
}

function suggestMapping(headers, dataRows = []) {
  const mapping = {};
  const usedHeaders = new Set();

  // Pass 1: exact match respecting synonym priority order
  for (const [field, synonyms] of Object.entries(FIELD_SYNONYMS)) {
    for (const syn of synonyms) {
      const matchedHeader = headers.find((h) => {
        if (!h || usedHeaders.has(h)) return false;
        return normalizeHeader(h) === syn;
      });
      if (matchedHeader) {
        // Guard: if a column named "ESIC" actually holds small deduction numbers (not 8+ digit IP no)
        // and there is no separate ESI column, treat it as esic deduction instead of esicNo.
        if (
          field === 'esicNo' &&
          normalizeHeader(matchedHeader) === 'esic' &&
          !looksLikeIdColumn(dataRows, matchedHeader)
        ) {
          continue;
        }
        mapping[field] = matchedHeader;
        usedHeaders.add(matchedHeader);
        break;
      }
    }
  }

  // Fallback: if 'esic' deduction is still unmapped and a column named 'ESIC' wasn't mapped to esicNo
  if (!mapping.esic) {
    const esicHeader = headers.find(
      (h) => !usedHeaders.has(h) && normalizeHeader(h) === 'esic'
    );
    if (esicHeader) {
      mapping.esic = esicHeader;
      usedHeaders.add(esicHeader);
    }
  }

  // Pass 2: partial match for remaining unmapped fields
  for (const [field, synonyms] of Object.entries(FIELD_SYNONYMS)) {
    if (mapping[field]) continue;
    for (const header of headers) {
      if (!header || usedHeaders.has(header)) continue;
      const norm = normalizeHeader(header);
      if (synonyms.some((syn) => syn.length >= 4 && norm.includes(syn))) {
        mapping[field] = header;
        usedHeaders.add(header);
        break;
      }
    }
  }

  return mapping;
}

function parseWorkbookBuffer(buffer, options = {}) {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
  const sheetNames = workbook.SheetNames || [];
  if (sheetNames.length === 0) {
    throw new Error('The uploaded workbook contains no sheets.');
  }

  const targetSheet =
    options.sheetName && sheetNames.includes(options.sheetName)
      ? options.sheetName
      : sheetNames[0];

  const sheet = workbook.Sheets[targetSheet];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  const nonEmptyMatrix = matrix.filter(
    (row) =>
      Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyMatrix.length === 0) {
    throw new Error('The selected sheet appears to be empty.');
  }

  const headerRowIndex =
    typeof options.headerRowIndex === 'number' && options.headerRowIndex >= 0
      ? Math.min(options.headerRowIndex, nonEmptyMatrix.length - 1)
      : detectHeaderRowIndex(nonEmptyMatrix);

  const bannerRows = nonEmptyMatrix.slice(0, headerRowIndex);
  const detectedMonth = detectMonthFromBanner(bannerRows);
  const bannerText = bannerRows
    .flat()
    .map((c) => String(c || '').trim())
    .filter(Boolean)
    .join(' | ');

  const rawHeaders = nonEmptyMatrix[headerRowIndex] || [];
  const seenHeaderCounts = {};
  const headers = rawHeaders.map((h, idx) => {
    let label = String(h || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (!label) label = `Column_${idx + 1}`;
    if (seenHeaderCounts[label]) {
      seenHeaderCounts[label] += 1;
      label = `${label} (${seenHeaderCounts[label]})`;
    } else {
      seenHeaderCounts[label] = 1;
    }
    return label;
  });

  const dataRows = nonEmptyMatrix.slice(headerRowIndex + 1).map((row) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx] !== undefined ? row[idx] : '';
    });
    return obj;
  });

  const suggestedMapping = suggestMapping(headers, dataRows);

  return {
    sheetNames,
    activeSheet: targetSheet,
    headerRowIndex,
    bannerText,
    detectedMonth,
    headers,
    suggestedMapping,
    totalRows: dataRows.length,
    rows: dataRows,
    previewMatrix: nonEmptyMatrix.slice(0, 8),
  };
}

function buildMappedRecords(rows, mapping) {
  return rows
    .map((row, idx) => {
      const getVal = (field) => {
        const col = mapping[field];
        return col ? row[col] : '';
      };

      const name = String(getVal('name') || '').trim();
      const empCode = String(getVal('empCode') || '').trim();
      if (!name && !empCode) return null;

      // Bifurcate Bank Account & IFSC if combined column is mapped (or if bankAccount holds combined string)
      let bankAccount = String(getVal('bankAccount') || '').trim();
      let ifscCode = String(getVal('ifscCode') || '').trim().toUpperCase();

      const combinedRaw = String(getVal('bankAndIfsc') || '').trim();
      if (combinedRaw) {
        const split = splitBankAndIfsc(combinedRaw);
        if (!bankAccount && split.bankAccount) bankAccount = split.bankAccount;
        if (!ifscCode && split.ifscCode) ifscCode = split.ifscCode;
      } else if (bankAccount && !ifscCode && /[A-Za-z]{4}0[A-Za-z0-9]{6}/.test(bankAccount)) {
        const split = splitBankAndIfsc(bankAccount);
        bankAccount = split.bankAccount;
        ifscCode = split.ifscCode;
      }

      return {
        srNo: getVal('srNo') || idx + 1,
        empCode,
        name,
        contractorName: String(getVal('contractorName') || '').trim(),
        joinDate: formatDateDDMMYYYY(getVal('joinDate')),
        area: String(getVal('area') || '').trim(),
        department: String(getVal('department') || '').trim(),
        section: String(getVal('section') || '').trim(),
        designation: String(getVal('designation') || '').trim(),
        presentDays: getVal('presentDays'),
        paidHoliday: getVal('paidHoliday'),
        totalDays: getVal('totalDays'),
        basicRate: getVal('basicRate'),
        basicPayable: getVal('basicPayable'),
        hraRate: getVal('hraRate'),
        hraPayable: getVal('hraPayable'),
        bonusPayable: getVal('bonusPayable'),
        performanceIncentive: getVal('performanceIncentive'),
        attAllowance: getVal('attAllowance'),
        otherAllowance: getVal('otherAllowance'),
        leaveRate: getVal('leaveRate'),
        leavePayable: getVal('leavePayable'),
        pf: getVal('pf'),
        pt: getVal('pt'),
        roomRent: getVal('roomRent'),
        advance: getVal('advance'),
        esic: getVal('esic'),
        shoes: getVal('shoes'),
        lossOrDamage: getVal('lossOrDamage'),
        canteen: getVal('canteen'),
        otherDeduction: getVal('otherDeduction'),
        esicNo: String(getVal('esicNo') || '').trim(),
        uanNo: String(getVal('uanNo') || '').trim(),
        paymentMode: String(getVal('paymentMode') || '').trim(),
        bankAccount,
        ifscCode,
      };
    })
    .filter(Boolean);
}

function generateTemplateBuffer(type = 'full') {
  const wb = XLSX.utils.book_new();
  if (type === 'roster') {
    const aoa = [
      ['Monthly Overtime Report from . 1st Nov 2026 . To . 30th Nov 2026'],
      [
        'Sr.No',
        'Code',
        'Name',
        'Contractor Name',
        'Joindate',
        'Area',
        'Department',
        'Section',
        'Designation',
        'Present Days',
        'Paid Holiday',
      ],
      [
        1,
        '430019',
        'Shrawan Kumar',
        'Dynamic Solution',
        '4/22/2026 12.00.00 AM',
        'MFG-01',
        'PRODUCTION',
        'Extruder',
        'Helper',
        26,
        1,
      ],
      [
        2,
        '430020',
        'Manoj Yadav',
        'Dynamic Solution',
        '4/22/2026 12.00.00 AM',
        'MFG-01',
        'Quality',
        'Final Finishing',
        'Helper',
        27,
        0,
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
  } else {
    const aoa = [
      ['', '', '', '', '', '', '', '', '', '', '', '', ''],
      [
        'SR NO',
        'EmployeeID',
        'uan',
        'ESIC',
        'NAME',
        'DOJ',
        'DESIGNATION',
        'PRES ATTENDANCE',
        'HOL',
        'Total Attandance',
        'RATE OF PAY (Basic+Sp.Allow.)',
        'BASIC+Sp.Allow',
        'HRA',
        'Leave Amount',
        'Bonus Amount',
        'Incentive Amount',
        'Atten Allow',
        'PF',
        'ESI',
        'ROOM RENT',
        'LOSS OR DMAGE',
        'ADVANCE',
        'P.T.',
        'CANTEEN',
        'OTHER DED (LWF)',
        'SIGNATURE\nOF\nEMPLOYEE',
      ],
      [
        1,
        '430037',
        '102221274408',
        '3813936175',
        'Sikandra',
        '26-05-2026',
        'HELPER',
        25,
        1,
        26,
        513.63,
        13354.38,
        0,
        741,
        1070,
        6440,
        1375,
        1603,
        100,
        2550,
        0,
        2550,
        200,
        0,
        0,
        '45763456461   SBIN0008152',
      ],
      [
        2,
        '430079',
        '102419116817',
        '3814052415',
        'Rajkumar Sahu',
        '16-11-2026',
        'HELPER',
        14,
        0,
        14,
        525,
        7345,
        0,
        0,
        612,
        3672,
        0,
        881,
        55,
        800,
        0,
        4954,
        0,
        0,
        0,
        '3232000100131628PUNB0323200',
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  }
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  parseWorkbookBuffer,
  buildMappedRecords,
  formatDateDDMMYYYY,
  splitBankAndIfsc,
  generateTemplateBuffer,
};
