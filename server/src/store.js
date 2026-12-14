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

function mergeDefaults(parsed) {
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
}

function getPostgresUrl() {
  return (
    process.env.DATABASE_URL_POOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    ''
  ).trim();
}

function getRedisConfig() {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();
  return url && token ? { url, token } : null;
}

function getStorageMode() {
  if (getPostgresUrl()) return 'postgres';
  if (getRedisConfig()) return 'redis';
  return IS_SERVERLESS ? 'tmp-ephemeral' : 'local-file';
}

// Lazy-initialized cloud database clients
let _sqlClient = null;
let _pgSchemaPromise = null;
function getPgClient() {
  if (!_sqlClient) {
    const { neon } = require('@neondatabase/serverless');
    _sqlClient = neon(getPostgresUrl());
  }
  return _sqlClient;
}

async function ensurePgSchema() {
  if (!_pgSchemaPromise) {
    const sql = getPgClient();
    _pgSchemaPromise = sql`
      CREATE TABLE IF NOT EXISTS payledger_state (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `.catch((err) => {
      _pgSchemaPromise = null;
      throw err;
    });
  }
  return _pgSchemaPromise;
}

let _redisClient = null;
function getRedisClient() {
  if (!_redisClient) {
    const { Redis } = require('@upstash/redis');
    const cfg = getRedisConfig();
    _redisClient = new Redis({ url: cfg.url, token: cfg.token });
  }
  return _redisClient;
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

async function readDb() {
  const mode = getStorageMode();

  if (mode === 'postgres') {
    await ensurePgSchema();
    const sql = getPgClient();
    const rows = await sql`SELECT key, value FROM payledger_state WHERE key IN ('company', 'sites', 'batches')`;
    const map = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return mergeDefaults({
      company: map.company || DEFAULT_DB.company,
      sites: map.sites || [],
      batches: map.batches || [],
    });
  }

  if (mode === 'redis') {
    const redis = getRedisClient();
    const [company, sites, batches] = await Promise.all([
      redis.get('payledger:company'),
      redis.get('payledger:sites'),
      redis.get('payledger:batches'),
    ]);
    return mergeDefaults({
      company: company || DEFAULT_DB.company,
      sites: sites || [],
      batches: batches || [],
    });
  }

  // Local JSON file (or /tmp on Vercel without DB configured)
  ensureDirs();
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return mergeDefaults(JSON.parse(raw));
  } catch (err) {
    console.error('Failed to read db.json, returning defaults:', err);
    return structuredClone(DEFAULT_DB);
  }
}

async function writeDb(db) {
  const mode = getStorageMode();

  if (mode === 'postgres') {
    await ensurePgSchema();
    const sql = getPgClient();
    const companyJson = JSON.stringify(db.company || DEFAULT_DB.company);
    const sitesJson = JSON.stringify(db.sites || []);
    const batchesJson = JSON.stringify(db.batches || []);

    await Promise.all([
      sql`
        INSERT INTO payledger_state (key, value, updated_at)
        VALUES ('company', ${companyJson}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
      `,
      sql`
        INSERT INTO payledger_state (key, value, updated_at)
        VALUES ('sites', ${sitesJson}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
      `,
      sql`
        INSERT INTO payledger_state (key, value, updated_at)
        VALUES ('batches', ${batchesJson}::jsonb, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
      `,
    ]);
    return;
  }

  if (mode === 'redis') {
    const redis = getRedisClient();
    await Promise.all([
      redis.set('payledger:company', db.company || DEFAULT_DB.company),
      redis.set('payledger:sites', db.sites || []),
      redis.set('payledger:batches', db.batches || []),
    ]);
    return;
  }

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
  getStorageMode,
  readDb,
  writeDb,
  generateId,
  DEFAULT_DB,
};
