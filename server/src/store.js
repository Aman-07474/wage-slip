const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'payledger-data')
  : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'payledger-uploads')
  : path.join(__dirname, '..', 'uploads');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DEFAULT_DB = {
  company: {
    name: '',
    address: '',
    logoUrl: '',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    epfCode: '',
    esicCode: '',
    footerNote: 'This is a computer generated slip and does not require stamp & Signature',
    defaultRules: {
      defaultPresentDays: 26,
      defaultPaidHolidays: 0,
      defaultBasicRate: 513.63,
      basicRateByDesignation: {
        Helper: 513.63,
        Operator: 580.0,
        'Data Operator': 513.63,
        Supervisor: 650.0,
      },
      hraRate: 0,
      bonusPercent: 8.33,
      attAllowancePerDay: 55.0,
      leaveAllowancePerDay: 29.63,
      pfPercent: 12,
      pfRoundToInteger: true,
      roundAmountsToInteger: true,
      esicPercent: 0.75,
      ptAmount: 200,
      defaultPaymentMode: 'NEFT',
    },
    updatedAt: null,
  },
  sites: [],
  batches: [],
};

function readDb() {
  ensureDirs();
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      company: {
        ...DEFAULT_DB.company,
        ...(parsed.company || {}),
        defaultRules: {
          ...DEFAULT_DB.company.defaultRules,
          ...((parsed.company && parsed.company.defaultRules) || {}),
          basicRateByDesignation: {
            ...DEFAULT_DB.company.defaultRules.basicRateByDesignation,
            ...((parsed.company &&
              parsed.company.defaultRules &&
              parsed.company.defaultRules.basicRateByDesignation) ||
              {}),
          },
        },
      },
      sites: Array.isArray(parsed.sites) ? parsed.sites : [],
      batches: Array.isArray(parsed.batches) ? parsed.batches : [],
    };
  } catch (err) {
    console.error('Failed to read db.json, returning defaults:', err);
    return structuredClone(DEFAULT_DB);
  }
}

function writeDb(db) {
  ensureDirs();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function generateId() {
  return crypto.randomUUID();
}

module.exports = {
  IS_SERVERLESS,
  UPLOADS_DIR,
  readDb,
  writeDb,
  generateId,
  DEFAULT_DB,
};
