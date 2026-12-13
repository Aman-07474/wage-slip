export interface SalaryRules {
  defaultPresentDays: number;
  defaultPaidHolidays: number;
  defaultBasicRate: number;
  basicRateByDesignation: Record<string, number>;
  hraRate: number;
  bonusPercent: number;
  attAllowancePerDay: number;
  leaveAllowancePerDay: number;
  pfPercent: number;
  pfRoundToInteger: boolean;
  roundAmountsToInteger: boolean;
  esicPercent: number;
  ptAmount: number;
  defaultPaymentMode: string;
}

export interface CompanyProfile {
  name: string;
  address: string;
  logoUrl: string;
  phone: string;
  email: string;
  gstin: string;
  pan: string;
  epfCode: string;
  esicCode: string;
  footerNote: string;
  defaultRules: SalaryRules;
  updatedAt: string | null;
}

export interface DeploymentSite {
  id: string;
  name: string;
  address: string;
  clientName: string;
  areaTags: string[];
  contactPerson: string;
  contactPhone: string;
  active: boolean;
  createdAt: string;
}

export interface WageSlipEarnings {
  basicRate: number;
  basicPayable: number;
  hraRate: number;
  hraPayable: number;
  bonusPayable: number;
  performanceIncentive: number;
  attAllowance: number;
  otherAllowance: number;
  leaveRate: number;
  leavePayable: number;
  total: number;
}

export interface WageSlipDeductions {
  pf: number;
  pt: number;
  roomRent: number;
  advance: number;
  esic: number;
  canteen?: number;
  shoes: number;
  otherDeduction: number;
  total: number;
}

export interface WageSlip {
  id: string;
  srNo: string | number;
  empCode: string;
  name: string;
  contractorName: string;
  joinDate: string;
  area: string;
  department: string;
  section: string;
  designation: string;
  presentDays: number;
  paidHoliday: number;
  totalDays: number;
  earnings: WageSlipEarnings;
  deductions: WageSlipDeductions;
  esicNo: string;
  uanNo: string;
  paymentMode: string;
  bankAccount: string;
  ifscCode: string;
  netPayable: number;
}

export interface PayrollBatchSummary {
  id: string;
  title: string;
  monthLabel: string;
  siteId: string | null;
  siteName: string;
  siteAddress: string;
  fileName: string;
  companySnapshot?: {
    name: string;
    address: string;
    logoUrl: string;
    footerNote: string;
  };
  createdAt: string;
  slipsCount: number;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
}

export interface PayrollBatch extends PayrollBatchSummary {
  slips: WageSlip[];
}

export interface ParsedExcelResponse {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  headerRowIndex: number;
  bannerText: string;
  detectedMonth: string;
  headers: string[];
  suggestedMapping: Record<string, string>;
  totalRows: number;
  rows: Record<string, unknown>[];
  previewMatrix: unknown[][];
}
