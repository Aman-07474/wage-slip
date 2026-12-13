import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  MapPin,
  ReceiptText,
  Sparkles,
  Users,
  IndianRupee,
} from 'lucide-react';
import type { CompanyProfile, DeploymentSite, PayrollBatchSummary } from '../types';
import { formatINR } from '../api';

export type NavTab = 'dashboard' | 'company' | 'sites' | 'import' | 'slips';

interface DashboardPageProps {
  company: CompanyProfile;
  sites: DeploymentSite[];
  batches: PayrollBatchSummary[];
  onNavigate: (tab: NavTab) => void;
  onSelectBatch: (batchId: string) => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  company,
  sites,
  batches,
  onNavigate,
  onSelectBatch,
  onSeedDemo,
  seeding,
}) => {
  const totalEmployeesProcessed = batches.reduce((acc, b) => acc + b.slipsCount, 0);
  const totalNetPaid = batches.reduce((acc, b) => acc + b.totalNet, 0);
  const roundToInt = company.defaultRules?.roundAmountsToInteger !== false;
  const hasCompany = Boolean(company.name?.trim());
  const hasSites = sites.length > 0;
  const hasBatches = batches.length > 0;

  const steps = [
    {
      num: '01',
      title: 'Company Profile & Logo',
      desc: 'Store contractor name, logo, registered address & statutory wage rules.',
      done: hasCompany,
      action: () => onNavigate('company'),
      cta: hasCompany ? 'Edit Profile' : 'Setup Company',
      icon: Building2,
    },
    {
      num: '02',
      title: 'Deployment Sites',
      desc: 'Register factory & client locations where your manpower is deployed.',
      done: hasSites,
      action: () => onNavigate('sites'),
      cta: hasSites ? `${sites.length} Site${sites.length > 1 ? 's' : ''} Active` : 'Add Sites',
      icon: MapPin,
    },
    {
      num: '03',
      title: 'Upload Excel & Compute',
      desc: 'Upload attendance/overtime or payroll Excel, map columns & review.',
      done: hasBatches,
      action: () => onNavigate('import'),
      cta: 'Upload Excel',
      icon: FileSpreadsheet,
    },
    {
      num: '04',
      title: 'Generate & Print Slips',
      desc: 'Preview official A4 Wage Slips, edit overrides & bulk export to PDF.',
      done: hasBatches,
      action: () => onNavigate('slips'),
      cta: 'View Slips',
      icon: ReceiptText,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 sm:p-8 text-white shadow-lg">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-200 ring-1 ring-white/15 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              Manpower Payroll & Wage Slip Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {hasCompany
                ? `Welcome back, ${company.name}`
                : 'Streamline Monthly Manpower Wage Slips'}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-300 leading-relaxed">
              Configure your contractor identity and deployment sites once, upload any attendance or
              payroll Excel sheet, and generate print-ready wage slips in seconds.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!hasBatches && (
              <button
                onClick={onSeedDemo}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2.5 text-sm font-medium text-white ring-1 ring-white/20 transition cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                {seeding ? 'Loading Sample...' : 'Load Sample Data'}
              </button>
            )}
            <button
              onClick={() => onNavigate(hasCompany ? 'import' : 'company')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-950/40 transition cursor-pointer"
            >
              {hasCompany ? 'New Payroll Run' : 'Get Started'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company Status
            </span>
            <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-lg font-bold text-slate-900 truncate">
            {hasCompany ? company.name : 'Not Configured'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {company.logoUrl ? 'Logo & rules ready' : 'Add logo & address in Profile'}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Deployment Sites
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MapPin className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {sites.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {sites.filter((s) => s.active).length} active client locations
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Slips Generated
            </span>
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {totalEmployeesProcessed}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {batches.length} payroll batch{batches.length === 1 ? '' : 'es'}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Net Disbursed
            </span>
            <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            ₹{formatINR(totalNetPaid, roundToInt)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Cumulative processed payroll</div>
        </div>
      </div>

      {/* 4-Step Workflow */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900">Payroll Workflow</h2>
          <span className="text-xs text-slate-500">Follow these 4 steps to issue slips</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {steps.map((st) => {
            const Icon = st.icon;
            return (
              <button
                key={st.num}
                onClick={st.action}
                className="group text-left rounded-2xl bg-white p-5 border border-slate-200/80 hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold tracking-widest text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                      STEP {st.num}
                    </span>
                    {st.done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    ) : (
                      <Icon className="h-5 w-5 text-slate-400 group-hover:text-indigo-600 transition" />
                    )}
                  </div>
                  <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700 transition">
                    {st.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{st.desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-indigo-600">
                  <span>{st.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Batches */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Payroll Runs</h2>
            <p className="text-xs text-slate-500">Click any batch to open and print wage slips</p>
          </div>
          <button
            onClick={() => onNavigate('import')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            + Import New Excel
          </button>
        </div>

        {batches.length === 0 ? (
          <div className="p-10 text-center">
            <ReceiptText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">No wage slip batches generated yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload your manpower Excel sheet or load the sample dataset to preview.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3 font-semibold">Batch / Site</th>
                  <th className="px-6 py-3 font-semibold">Month</th>
                  <th className="px-6 py-3 font-semibold">Employees</th>
                  <th className="px-6 py-3 font-semibold text-right">Gross Wages</th>
                  <th className="px-6 py-3 font-semibold text-right">Deductions</th>
                  <th className="px-6 py-3 font-semibold text-right">Net Payable</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.slice(0, 6).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {b.siteName || 'General Deployment'}
                      </div>
                      <div className="text-xs text-slate-500 truncate max-w-[260px]">
                        {b.siteAddress || b.fileName}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        {b.monthLabel}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-700 tabular-nums">
                      {b.slipsCount}
                    </td>
                    <td className="px-6 py-3.5 text-right text-slate-700 tabular-nums">
                      ₹{formatINR(b.totalGross, roundToInt)}
                    </td>
                    <td className="px-6 py-3.5 text-right text-rose-600 tabular-nums">
                      -₹{formatINR(b.totalDeductions, roundToInt)}
                    </td>
                    <td className="px-6 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                      ₹{formatINR(b.totalNet, roundToInt)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => onSelectBatch(b.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                      >
                        Open Slips
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
