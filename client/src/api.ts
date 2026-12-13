import type {
  CompanyProfile,
  DeploymentSite,
  ParsedExcelResponse,
  PayrollBatch,
  PayrollBatchSummary,
  SalaryRules,
  WageSlip,
} from './types';

const LS_COMPANY = 'payledger_company_v1';
const LS_SITES = 'payledger_sites_v1';
const LS_BATCHES = 'payledger_batches_v1';

function readLS<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLS(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.error) message = err.error;
    } catch (_) {}
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  // Company
  getCompany: async () => {
    const comp = await request<CompanyProfile>('/api/company');
    if (comp?.name) writeLS(LS_COMPANY, comp);
    return comp;
  },
  updateCompany: async (data: Partial<CompanyProfile>) => {
    const updated = await request<CompanyProfile>('/api/company', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    writeLS(LS_COMPANY, updated);
    return updated;
  },
  uploadLogo: async (file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    const updated = await request<CompanyProfile>('/api/company/logo', {
      method: 'POST',
      body: fd,
    });
    writeLS(LS_COMPANY, updated);
    return updated;
  },
  deleteLogo: async () => {
    const updated = await request<CompanyProfile>('/api/company/logo', {
      method: 'DELETE',
    });
    writeLS(LS_COMPANY, updated);
    return updated;
  },

  // Sites
  getSites: async () => {
    const list = await request<DeploymentSite[]>('/api/sites');
    if (list.length > 0) writeLS(LS_SITES, list);
    return list;
  },
  createSite: async (data: Partial<DeploymentSite>) => {
    const created = await request<DeploymentSite>('/api/sites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const cur = readLS<DeploymentSite[]>(LS_SITES) || [];
    writeLS(LS_SITES, [created, ...cur.filter((s) => s.id !== created.id)]);
    return created;
  },
  updateSite: async (id: string, data: Partial<DeploymentSite>) => {
    const updated = await request<DeploymentSite>(`/api/sites/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const cur = readLS<DeploymentSite[]>(LS_SITES) || [];
    writeLS(
      LS_SITES,
      cur.map((s) => (s.id === id ? updated : s))
    );
    return updated;
  },
  deleteSite: async (id: string) => {
    const res = await request<{ ok: boolean }>(`/api/sites/${id}`, {
      method: 'DELETE',
    });
    const cur = readLS<DeploymentSite[]>(LS_SITES) || [];
    writeLS(
      LS_SITES,
      cur.filter((s) => s.id !== id)
    );
    return res;
  },

  // Excel & Payroll
  parseExcel: (file: File, options?: { sheetName?: string; headerRowIndex?: number }) => {
    const fd = new FormData();
    fd.append('file', file);
    if (options?.sheetName) fd.append('sheetName', options.sheetName);
    if (options?.headerRowIndex !== undefined) {
      fd.append('headerRowIndex', String(options.headerRowIndex));
    }
    return request<ParsedExcelResponse>('/api/excel/parse', {
      method: 'POST',
      body: fd,
    });
  },

  calculatePayroll: (payload: {
    rows: Record<string, unknown>[];
    mapping?: Record<string, string>;
    rulesOverride?: Partial<SalaryRules>;
    autoCalculateMissing?: boolean;
    isPreMapped?: boolean;
  }) =>
    request<{ slips: WageSlip[] }>('/api/payroll/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Batches
  getBatches: () => request<PayrollBatchSummary[]>('/api/batches'),
  getBatch: async (id: string) => {
    try {
      const batch = await request<PayrollBatch>(`/api/batches/${id}`);
      const cur = readLS<PayrollBatch[]>(LS_BATCHES) || [];
      const next = [batch, ...cur.filter((b) => b.id !== batch.id)].slice(0, 15);
      writeLS(LS_BATCHES, next);
      return batch;
    } catch (err) {
      const cached = (readLS<PayrollBatch[]>(LS_BATCHES) || []).find((b) => b.id === id);
      if (cached) {
        await request('/api/sync/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            company: readLS<CompanyProfile>(LS_COMPANY),
            sites: readLS<DeploymentSite[]>(LS_SITES),
            batches: readLS<PayrollBatch[]>(LS_BATCHES),
          }),
        }).catch(() => {});
        return cached;
      }
      throw err;
    }
  },
  createBatch: async (payload: {
    title?: string;
    monthLabel: string;
    siteId?: string | null;
    siteName?: string;
    siteAddress?: string;
    fileName?: string;
    slips: WageSlip[];
  }) => {
    const batch = await request<PayrollBatch>('/api/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const cur = readLS<PayrollBatch[]>(LS_BATCHES) || [];
    writeLS(LS_BATCHES, [batch, ...cur.filter((b) => b.id !== batch.id)].slice(0, 15));
    return batch;
  },
  updateSlip: async (batchId: string, slipId: string, payload: Partial<WageSlip>) => {
    const batch = await request<PayrollBatch>(`/api/batches/${batchId}/slips/${slipId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const cur = readLS<PayrollBatch[]>(LS_BATCHES) || [];
    writeLS(
      LS_BATCHES,
      cur.map((b) => (b.id === batch.id ? batch : b))
    );
    return batch;
  },
  deleteBatch: async (id: string) => {
    const res = await request<{ ok: boolean }>(`/api/batches/${id}`, {
      method: 'DELETE',
    });
    const cur = readLS<PayrollBatch[]>(LS_BATCHES) || [];
    writeLS(
      LS_BATCHES,
      cur.filter((b) => b.id !== id)
    );
    return res;
  },

  // Demo seed
  seedDemo: async () => {
    const res = await request<{
      company: CompanyProfile;
      site: DeploymentSite;
      batch: PayrollBatch;
    }>('/api/demo/seed', { method: 'POST' });
    writeLS(LS_COMPANY, res.company);
    const curSites = readLS<DeploymentSite[]>(LS_SITES) || [];
    writeLS(LS_SITES, [res.site, ...curSites.filter((s) => s.id !== res.site.id)]);
    const curBatches = readLS<PayrollBatch[]>(LS_BATCHES) || [];
    writeLS(LS_BATCHES, [res.batch, ...curBatches.filter((b) => b.id !== res.batch.id)]);
    return res;
  },

  // Hydrate ephemeral serverless /tmp storage from browser localStorage when needed
  restoreIfColdStarted: async (
    serverCompany: CompanyProfile,
    serverSites: DeploymentSite[],
    serverBatches: PayrollBatchSummary[]
  ) => {
    const cachedCompany = readLS<CompanyProfile>(LS_COMPANY);
    const cachedSites = readLS<DeploymentSite[]>(LS_SITES);
    const cachedBatches = readLS<PayrollBatch[]>(LS_BATCHES);

    const needsRestore =
      (!serverCompany?.name && Boolean(cachedCompany?.name)) ||
      (serverSites.length === 0 && Boolean(cachedSites?.length)) ||
      (serverBatches.length === 0 && Boolean(cachedBatches?.length));

    if (!needsRestore) return null;

    return request<{
      restored: boolean;
      company: CompanyProfile;
      sites: DeploymentSite[];
      batches: PayrollBatchSummary[];
    }>('/api/sync/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: cachedCompany,
        sites: cachedSites,
        batches: cachedBatches,
      }),
    });
  },
};

export function formatINR(
  amount: number | string | undefined | null,
  roundToInteger = true
): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return roundToInteger ? '0' : '0.00';
  if (roundToInteger) {
    return Math.round(num).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPlain(
  amount: number | string | undefined | null,
  roundToInteger = true
): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return roundToInteger ? '0' : '0.00';
  return roundToInteger ? String(Math.round(num)) : num.toFixed(2);
}

export function formatRate(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}
