const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const {
  IS_SERVERLESS,
  UPLOADS_DIR,
  getStorageMode,
  readDb,
  writeDb,
  generateId,
} = require('./store');
const { calculateSlip, round2, roundInt } = require('./calculator');
const {
  parseWorkbookBuffer,
  buildMappedRecords,
  generateTemplateBuffer,
} = require('./excelParser');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const useMemoryLogoStorage = () =>
  IS_SERVERLESS || getStorageMode() === 'postgres' || getStorageMode() === 'redis';

const diskLogoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    cb(null, `company-logo-${Date.now()}${ext}`);
  },
});

const memoryLogoStorage = multer.memoryStorage();

const uploadLogo = multer({
  storage: {
    _handleFile(req, file, cb) {
      const target = useMemoryLogoStorage() ? memoryLogoStorage : diskLogoStorage;
      target._handleFile(req, file, cb);
    },
    _removeFile(req, file, cb) {
      const target = useMemoryLogoStorage() ? memoryLogoStorage : diskLogoStorage;
      target._removeFile(req, file, cb);
    },
  },
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(png|jpeg|jpg|webp|svg\+xml)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WEBP, or SVG images are allowed for logo.'));
    }
  },
});

const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

app.get('/api/health', (_req, res) => {
  const storage = getStorageMode();
  res.json({
    ok: true,
    storage,
    persistent: storage !== 'tmp-ephemeral',
    timestamp: new Date().toISOString(),
  });
});

// ---------------- COMPANY PROFILE ----------------
app.get('/api/company', async (_req, res) => {
  const db = await readDb();
  res.json(db.company);
});

app.put('/api/company', async (req, res) => {
  const db = await readDb();
  const payload = req.body || {};

  db.company = {
    ...db.company,
    name: payload.name !== undefined ? String(payload.name) : db.company.name,
    address: payload.address !== undefined ? String(payload.address) : db.company.address,
    logoUrl: payload.logoUrl !== undefined ? String(payload.logoUrl) : db.company.logoUrl,
    phone: payload.phone !== undefined ? String(payload.phone) : db.company.phone,
    email: payload.email !== undefined ? String(payload.email) : db.company.email,
    gstin: payload.gstin !== undefined ? String(payload.gstin) : db.company.gstin,
    pan: payload.pan !== undefined ? String(payload.pan) : db.company.pan,
    epfCode: payload.epfCode !== undefined ? String(payload.epfCode) : db.company.epfCode,
    esicCode: payload.esicCode !== undefined ? String(payload.esicCode) : db.company.esicCode,
    footerNote:
      payload.footerNote !== undefined ? String(payload.footerNote) : db.company.footerNote,
    defaultRules: {
      ...db.company.defaultRules,
      ...(payload.defaultRules || {}),
    },
    updatedAt: new Date().toISOString(),
  };

  await writeDb(db);
  res.json(db.company);
});

app.post('/api/company/logo', uploadLogo.single('logo'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No logo file uploaded.' });
  }
  const db = await readDb();

  // Delete old local file if present
  if (db.company.logoUrl && db.company.logoUrl.startsWith('/uploads/')) {
    const oldPath = path.join(UPLOADS_DIR, path.basename(db.company.logoUrl));
    if (fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch (_) {}
    }
  }

  if (req.file.buffer) {
    db.company.logoUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
  } else {
    db.company.logoUrl = `/uploads/${req.file.filename}`;
  }
  db.company.updatedAt = new Date().toISOString();
  await writeDb(db);
  res.json(db.company);
});

app.delete('/api/company/logo', async (_req, res) => {
  const db = await readDb();
  if (db.company.logoUrl && db.company.logoUrl.startsWith('/uploads/')) {
    const oldPath = path.join(UPLOADS_DIR, path.basename(db.company.logoUrl));
    if (fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch (_) {}
    }
  }
  db.company.logoUrl = '';
  db.company.updatedAt = new Date().toISOString();
  await writeDb(db);
  res.json(db.company);
});

// ---------------- DEPLOYMENT SITES ----------------
app.get('/api/sites', async (_req, res) => {
  const db = await readDb();
  res.json(db.sites);
});

app.post('/api/sites', async (req, res) => {
  const { name, address, clientName, areaTags, contactPerson, contactPhone, active } =
    req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Site Name is required.' });
  }

  const db = await readDb();
  const site = {
    id: generateId(),
    name: String(name).trim(),
    address: String(address || '').trim(),
    clientName: String(clientName || '').trim(),
    areaTags: Array.isArray(areaTags)
      ? areaTags
      : String(areaTags || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
    contactPerson: String(contactPerson || '').trim(),
    contactPhone: String(contactPhone || '').trim(),
    active: active !== false,
    createdAt: new Date().toISOString(),
  };

  db.sites.unshift(site);
  await writeDb(db);
  res.status(201).json(site);
});

app.put('/api/sites/:id', async (req, res) => {
  const db = await readDb();
  const idx = db.sites.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Site not found.' });

  const payload = req.body || {};
  const existing = db.sites[idx];
  db.sites[idx] = {
    ...existing,
    name: payload.name !== undefined ? String(payload.name).trim() : existing.name,
    address: payload.address !== undefined ? String(payload.address).trim() : existing.address,
    clientName:
      payload.clientName !== undefined ? String(payload.clientName).trim() : existing.clientName,
    areaTags:
      payload.areaTags !== undefined
        ? Array.isArray(payload.areaTags)
          ? payload.areaTags
          : String(payload.areaTags)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
        : existing.areaTags,
    contactPerson:
      payload.contactPerson !== undefined
        ? String(payload.contactPerson).trim()
        : existing.contactPerson,
    contactPhone:
      payload.contactPhone !== undefined
        ? String(payload.contactPhone).trim()
        : existing.contactPhone,
    active: payload.active !== undefined ? Boolean(payload.active) : existing.active,
    updatedAt: new Date().toISOString(),
  };

  await writeDb(db);
  res.json(db.sites[idx]);
});

app.delete('/api/sites/:id', async (req, res) => {
  const db = await readDb();
  const prevLen = db.sites.length;
  db.sites = db.sites.filter((s) => s.id !== req.params.id);
  if (db.sites.length === prevLen) {
    return res.status(404).json({ error: 'Site not found.' });
  }
  await writeDb(db);
  res.json({ ok: true });
});

// ---------------- EXCEL PARSING & TEMPLATES ----------------
app.post('/api/excel/parse', uploadExcel.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload an Excel (.xlsx, .xls) or CSV file.' });
    }
    const sheetName = req.body?.sheetName || undefined;
    const headerRowIndex =
      req.body?.headerRowIndex !== undefined && req.body.headerRowIndex !== ''
        ? Number(req.body.headerRowIndex)
        : undefined;

    const parsed = parseWorkbookBuffer(req.file.buffer, { sheetName, headerRowIndex });
    res.json({
      fileName: req.file.originalname,
      ...parsed,
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to parse Excel file.' });
  }
});

app.get('/api/excel/template/:type', (req, res) => {
  const type = req.params.type === 'roster' ? 'roster' : 'full';
  const buf = generateTemplateBuffer(type);
  const filename =
    type === 'roster' ? 'Manpower_Roster_Template.xlsx' : 'Manpower_Payroll_Template.xlsx';
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buf);
});

// ---------------- PAYROLL CALCULATION & BATCHES ----------------
app.post('/api/payroll/calculate', async (req, res) => {
  const db = await readDb();
  const { rows, mapping, rulesOverride, autoCalculateMissing = true, isPreMapped = false } =
    req.body || {};

  if (!Array.isArray(rows)) {
    return res.status(400).json({ error: 'Rows array is required.' });
  }

  const mergedRules = {
    ...db.company.defaultRules,
    ...(rulesOverride || {}),
    basicRateByDesignation: {
      ...(db.company.defaultRules?.basicRateByDesignation || {}),
      ...((rulesOverride && rulesOverride.basicRateByDesignation) || {}),
    },
  };

  const records = isPreMapped ? rows : buildMappedRecords(rows, mapping || {});
  const slips = records.map((rec) => ({
    ...calculateSlip(rec, mergedRules, { autoCalculateMissing }),
    id: rec.id || generateId(),
  }));

  res.json({ slips });
});

function summarizeBatch(slips, roundToInt = true) {
  const r = roundToInt ? roundInt : round2;
  const totalGross = r(slips.reduce((sum, s) => sum + (s.earnings?.total || 0), 0));
  const totalDeductions = r(slips.reduce((sum, s) => sum + (s.deductions?.total || 0), 0));
  const totalNet = r(slips.reduce((sum, s) => sum + (s.netPayable || 0), 0));
  return {
    slipsCount: slips.length,
    totalGross,
    totalDeductions,
    totalNet,
  };
}

app.get('/api/batches', async (_req, res) => {
  const db = await readDb();
  const summaries = db.batches.map(({ slips, ...rest }) => rest);
  res.json(summaries);
});

app.get('/api/batches/:id', async (req, res) => {
  const db = await readDb();
  const batch = db.batches.find((b) => b.id === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Payroll batch not found.' });
  res.json(batch);
});

app.post('/api/batches', async (req, res) => {
  const db = await readDb();
  const { title, monthLabel, siteId, siteName, siteAddress, fileName, slips } = req.body || {};

  if (!Array.isArray(slips) || slips.length === 0) {
    return res.status(400).json({ error: 'At least one employee wage slip is required.' });
  }

  const selectedSite = siteId ? db.sites.find((s) => s.id === siteId) : null;
  const normalizedSlips = slips.map((s) => ({
    ...s,
    id: s.id || generateId(),
  }));

  const roundToInt = db.company.defaultRules?.roundAmountsToInteger !== false;
  const summary = summarizeBatch(normalizedSlips, roundToInt);
  const resolvedSiteName = selectedSite ? selectedSite.name : String(siteName || '').trim();
  const resolvedSiteAddress = selectedSite
    ? selectedSite.address
    : String(siteAddress || '').trim();
  const resolvedMonth = String(monthLabel || 'NOVEMBER-2026').trim().toUpperCase();

  const batch = {
    id: generateId(),
    title:
      String(title || '').trim() ||
      `${resolvedSiteName || 'General Site'} — ${resolvedMonth}`,
    monthLabel: resolvedMonth,
    siteId: selectedSite ? selectedSite.id : siteId || null,
    siteName: resolvedSiteName,
    siteAddress: resolvedSiteAddress,
    fileName: String(fileName || 'Uploaded Excel').trim(),
    companySnapshot: {
      name: db.company.name,
      address: db.company.address,
      logoUrl: db.company.logoUrl,
      footerNote: db.company.footerNote,
    },
    createdAt: new Date().toISOString(),
    ...summary,
    slips: normalizedSlips,
  };

  db.batches.unshift(batch);
  await writeDb(db);
  res.status(201).json(batch);
});

app.put('/api/batches/:batchId/slips/:slipId', async (req, res) => {
  const db = await readDb();
  const batchIdx = db.batches.findIndex((b) => b.id === req.params.batchId);
  if (batchIdx === -1) return res.status(404).json({ error: 'Batch not found.' });

  const batch = db.batches[batchIdx];
  const slipIdx = batch.slips.findIndex((s) => s.id === req.params.slipId);
  if (slipIdx === -1) return res.status(404).json({ error: 'Wage slip not found.' });

  const updated = req.body || {};
  const existing = batch.slips[slipIdx];
  const roundToInt = db.company.defaultRules?.roundAmountsToInteger !== false;
  const rAmt = roundToInt ? roundInt : round2;

  const RATE_KEYS = new Set(['basicRate', 'hraRate', 'leaveRate']);
  const earnings = {
    ...existing.earnings,
    ...(updated.earnings || {}),
  };
  for (const key of Object.keys(earnings)) {
    earnings[key] = RATE_KEYS.has(key) ? round2(earnings[key] || 0) : rAmt(earnings[key] || 0);
  }
  earnings.total = rAmt(
    Number(earnings.basicPayable || 0) +
      Number(earnings.hraPayable || 0) +
      Number(earnings.bonusPayable || 0) +
      Number(earnings.performanceIncentive || 0) +
      Number(earnings.attAllowance || 0) +
      Number(earnings.otherAllowance || 0) +
      Number(earnings.leavePayable || 0)
  );

  const deductions = {
    ...existing.deductions,
    ...(updated.deductions || {}),
  };
  for (const key of Object.keys(deductions)) {
    deductions[key] = rAmt(deductions[key] || 0);
  }
  deductions.total = rAmt(
    Number(deductions.pf || 0) +
      Number(deductions.pt || 0) +
      Number(deductions.roomRent || 0) +
      Number(deductions.advance || 0) +
      Number(deductions.esic || 0) +
      Number(deductions.canteen || 0) +
      Number(deductions.shoes || 0) +
      Number(deductions.otherDeduction || 0)
  );

  const presentDays =
    updated.presentDays !== undefined ? Number(updated.presentDays) : existing.presentDays;
  const paidHoliday =
    updated.paidHoliday !== undefined ? Number(updated.paidHoliday) : existing.paidHoliday;

  const mergedSlip = {
    ...existing,
    ...updated,
    id: existing.id,
    presentDays,
    paidHoliday,
    totalDays: round2(presentDays + paidHoliday),
    earnings,
    deductions,
    netPayable: rAmt(earnings.total - deductions.total),
  };

  batch.slips[slipIdx] = mergedSlip;
  const summary = summarizeBatch(batch.slips, roundToInt);
  db.batches[batchIdx] = {
    ...batch,
    ...summary,
    updatedAt: new Date().toISOString(),
  };

  await writeDb(db);
  res.json(db.batches[batchIdx]);
});

app.delete('/api/batches/:id', async (req, res) => {
  const db = await readDb();
  const prev = db.batches.length;
  db.batches = db.batches.filter((b) => b.id !== req.params.id);
  if (db.batches.length === prev) {
    return res.status(404).json({ error: 'Batch not found.' });
  }
  await writeDb(db);
  res.json({ ok: true });
});

// ---------------- SAMPLE DEMO SEED ----------------
app.post('/api/demo/seed', async (_req, res) => {
  const db = await readDb();
  if (!db.company.name) {
    db.company.name = 'DYNAMIC SOLUTION';
    db.company.address = 'B-24 KINGFISHER RESIDENCY, BHIWADI ALWAR, RAJASTHAN 301019';
    db.company.phone = '+91 98290 12345';
    db.company.email = 'hr@dynamicsolution.in';
  }

  let site = db.sites.find((s) => s.name === 'MAHANSARIYA TIRES PVT. LTD');
  if (!site) {
    site = {
      id: generateId(),
      name: 'MAHANSARIYA TIRES PVT. LTD',
      address: 'PANOLI',
      clientName: 'Mahansariya Tires Pvt. Ltd.',
      areaTags: ['MFG-01', '4Roll-Mixing Shade'],
      contactPerson: 'Plant HR',
      contactPhone: '+91 98765 43210',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.sites.unshift(site);
  }

  const sampleEmployees = [
    {
      srNo: 1,
      empCode: '460117',
      name: 'Mangalam Deo',
      joinDate: '03-09-2026',
      area: 'MFG-01',
      department: 'OPERATIONS',
      section: 'Data',
      designation: 'DATA OPERATOR',
      presentDays: 27,
      paidHoliday: 0,
      basicRate: 513.63,
      performanceIncentive: 8988.53,
      esicNo: '3911959661',
      uanNo: '102131137857',
      paymentMode: 'NEFT',
    },
    {
      srNo: 2,
      empCode: '430019',
      name: 'Shrawan Kumar',
      joinDate: '22-04-2026',
      area: 'MFG-01',
      department: 'PRODUCTION',
      section: 'Extruder',
      designation: 'Helper',
      presentDays: 26,
      paidHoliday: 1,
      basicRate: 513.63,
      performanceIncentive: 1450.0,
      esicNo: '3911959662',
      uanNo: '102131137858',
      paymentMode: 'NEFT',
    },
    {
      srNo: 3,
      empCode: '430079',
      name: 'Rajkumar Sahu',
      joinDate: '16-11-2026',
      area: '4Roll-Mixing Shade',
      department: 'PRODUCTION',
      section: 'Tyre curing',
      designation: 'Operator',
      presentDays: 25,
      paidHoliday: 1,
      basicRate: 580.0,
      performanceIncentive: 2200.0,
      esicNo: '3911959663',
      uanNo: '102131137859',
      paymentMode: 'NEFT',
    },
  ];

  const slips = sampleEmployees.map((emp) => ({
    ...calculateSlip(emp, db.company.defaultRules, { autoCalculateMissing: true }),
    id: generateId(),
  }));

  const roundToInt = db.company.defaultRules?.roundAmountsToInteger !== false;
  const summary = summarizeBatch(slips, roundToInt);
  const batch = {
    id: generateId(),
    title: `${site.name} — OCTOBER-2026`,
    monthLabel: 'OCTOBER-2026',
    siteId: site.id,
    siteName: site.name,
    siteAddress: site.address,
    fileName: 'Sample_Manpower_Payroll.xlsx',
    companySnapshot: {
      name: db.company.name,
      address: db.company.address,
      logoUrl: db.company.logoUrl,
      footerNote: db.company.footerNote,
    },
    createdAt: new Date().toISOString(),
    ...summary,
    slips,
  };

  db.batches.unshift(batch);
  await writeDb(db);
  res.json({ company: db.company, site, batch });
});

// ---------------- SERVERLESS CLIENT SYNC RESTORE ----------------
app.post('/api/sync/restore', async (req, res) => {
  const db = await readDb();
  const { company, sites, batches } = req.body || {};
  let changed = false;

  if (company && !db.company.name && company.name) {
    db.company = {
      ...db.company,
      ...company,
      defaultRules: {
        ...db.company.defaultRules,
        ...(company.defaultRules || {}),
      },
    };
    changed = true;
  }

  if (Array.isArray(sites) && db.sites.length === 0 && sites.length > 0) {
    db.sites = sites;
    changed = true;
  }

  if (Array.isArray(batches) && db.batches.length === 0 && batches.length > 0) {
    db.batches = batches;
    changed = true;
  }

  if (changed) await writeDb(db);
  res.json({
    restored: changed,
    company: db.company,
    sites: db.sites,
    batches: db.batches.map(({ slips, ...rest }) => rest),
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`WageSlip API server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
