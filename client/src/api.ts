import type {
  CompanyProfile,
  DeploymentSite,
  ParsedExcelResponse,
  PayrollBatch,
  PayrollBatchSummary,
  SalaryRules,
  WageSlip,
} from './types';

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
  getCompany: () => request<CompanyProfile>('/api/company'),
  updateCompany: (data: Partial<CompanyProfile>) =>
    request<CompanyProfile>('/api/company', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    return request<CompanyProfile>('/api/company/logo', {
      method: 'POST',
      body: fd,
    });
  },
  deleteLogo: () =>
    request<CompanyProfile>('/api/company/logo', {
      method: 'DELETE',
    }),

  // Sites
  getSites: () => request<DeploymentSite[]>('/api/sites'),
  createSite: (data: Partial<DeploymentSite>) =>
    request<DeploymentSite>('/api/sites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateSite: (id: string, data: Partial<DeploymentSite>) =>
    request<DeploymentSite>(`/api/sites/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deleteSite: (id: string) =>
    request<{ ok: boolean }>(`/api/sites/${id}`, {
      method: 'DELETE',
    }),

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
  getBatch: (id: string) => request<PayrollBatch>(`/api/batches/${id}`),
  createBatch: (payload: {
    title?: string;
    monthLabel: string;
    siteId?: string | null;
    siteName?: string;
    siteAddress?: string;
    fileName?: string;
    slips: WageSlip[];
  }) =>
    request<PayrollBatch>('/api/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateSlip: (batchId: string, slipId: string, payload: Partial<WageSlip>) =>
    request<PayrollBatch>(`/api/batches/${batchId}/slips/${slipId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteBatch: (id: string) =>
    request<{ ok: boolean }>(`/api/batches/${id}`, {
      method: 'DELETE',
    }),

  // Demo seed
  seedDemo: () =>
    request<{ company: CompanyProfile; site: DeploymentSite; batch: PayrollBatch }>(
      '/api/demo/seed',
      { method: 'POST' }
    ),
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
