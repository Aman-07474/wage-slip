import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CompanyProfile,
  PayrollBatch,
  PayrollBatchSummary,
  WageSlip,
} from '../types';
import { api, formatINR } from '../api';
import { WageSlipCard } from '../components/WageSlipCard';

interface SlipsPageProps {
  company: CompanyProfile;
  batches: PayrollBatchSummary[];
  selectedBatchId: string | null;
  onSelectBatchId: (id: string | null) => void;
  onBatchesUpdated: () => Promise<void>;
  onGoImport: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const SlipsPage: React.FC<SlipsPageProps> = ({
  company,
  batches,
  selectedBatchId,
  onSelectBatchId,
  onBatchesUpdated,
  onGoImport,
  onNotify,
}) => {
  const [batch, setBatch] = useState<PayrollBatch | null>(null);
  const [loadingBatch, setLoadingBatch] = useState(false);
  const [selectedSlipId, setSelectedSlipId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [designationFilter, setDesignationFilter] = useState('ALL');
  const [printMode, setPrintMode] = useState<'single' | 'all-1up' | 'all-2up'>('single');

  const [editingSlip, setEditingSlip] = useState<WageSlip | null>(null);
  const [savingSlip, setSavingSlip] = useState(false);

  const roundToInt = company.defaultRules?.roundAmountsToInteger !== false;
  const activeBatchId = selectedBatchId || batches[0]?.id || null;

  useEffect(() => {
    if (!activeBatchId) {
      setBatch(null);
      return;
    }
    let cancelled = false;
    setLoadingBatch(true);
    api
      .getBatch(activeBatchId)
      .then((data) => {
        if (cancelled) return;
        setBatch(data);
        setSelectedSlipId((prev) =>
          prev && data.slips.some((s) => s.id === prev) ? prev : data.slips[0]?.id || null
        );
      })
      .catch((err) => {
        if (!cancelled) onNotify(err.message || 'Failed to load payroll batch.', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoadingBatch(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBatchId]);

  const designations = useMemo(() => {
    if (!batch) return [];
    const set = new Set(batch.slips.map((s) => s.designation).filter(Boolean));
    return Array.from(set);
  }, [batch]);

  const filteredSlips = useMemo(() => {
    if (!batch) return [];
    const q = search.trim().toLowerCase();
    return batch.slips.filter((s) => {
      if (designationFilter !== 'ALL' && s.designation !== designationFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.empCode.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q)
      );
    });
  }, [batch, search, designationFilter]);

  const activeSlip = useMemo(() => {
    if (!batch) return null;
    return (
      filteredSlips.find((s) => s.id === selectedSlipId) ||
      filteredSlips[0] ||
      batch.slips[0] ||
      null
    );
  }, [batch, filteredSlips, selectedSlipId]);

  const effectiveCompany = useMemo(() => {
    // Prefer live company settings so logo/address updates reflect immediately,
    // falling back to snapshot if company profile is empty.
    if (company.name) return company;
    return {
      name: batch?.companySnapshot?.name || company.name,
      address: batch?.companySnapshot?.address || company.address,
      logoUrl: batch?.companySnapshot?.logoUrl || company.logoUrl,
      footerNote: batch?.companySnapshot?.footerNote || company.footerNote,
    };
  }, [company, batch]);

  const triggerPrint = (mode: 'single' | 'all-1up' | 'all-2up') => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleExportRegister = () => {
    if (!batch) return;
    const rows = batch.slips.map((s, idx) => ({
      'Sr.No': idx + 1,
      'Emp Code': s.empCode,
      'Employee Name': s.name,
      'Date of Joining': s.joinDate,
      Designation: s.designation,
      Department: s.department,
      Area: s.area,
      'Present Days': s.presentDays,
      'Paid Holiday': s.paidHoliday,
      'Total Days': s.totalDays,
      'Basic Rate': s.earnings.basicRate,
      Basic: s.earnings.basicPayable,
      HRA: s.earnings.hraPayable,
      Bonus: s.earnings.bonusPayable,
      'Perf. Incentive': s.earnings.performanceIncentive,
      'Att. Allowance': s.earnings.attAllowance,
      'Leave Allowance': s.earnings.leavePayable,
      'Other Allowance': s.earnings.otherAllowance,
      'Gross Wages': s.earnings.total,
      PF: s.deductions.pf,
      PT: s.deductions.pt,
      ESIC: s.deductions.esic,
      'Room Rent': s.deductions.roomRent,
      Advance: s.deductions.advance,
      Canteen: s.deductions.canteen ?? 0,
      'Other Deduction': s.deductions.otherDeduction,
      'Total Deduction': s.deductions.total,
      'Net Payable': s.netPayable,
      'ESIC No': s.esicNo,
      'UAN No': s.uanNo,
      'Payment Mode': s.paymentMode,
      'Bank A/c': s.bankAccount,
      'IFSC Code': s.ifscCode,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Wage Register');
    const safeName = `${batch.siteName || 'Payroll'}_${batch.monthLabel}`.replace(
      /[^a-z0-9_-]+/gi,
      '_'
    );
    XLSX.writeFile(wb, `${safeName}_Register.xlsx`);
    onNotify('Payroll register exported to Excel.');
  };

  const handleDeleteBatch = async () => {
    if (!batch) return;
    if (!confirm(`Delete batch "${batch.title}" (${batch.slipsCount} slips)?`)) return;
    try {
      await api.deleteBatch(batch.id);
      onSelectBatchId(null);
      await onBatchesUpdated();
      onNotify('Payroll batch deleted.');
    } catch (err: any) {
      onNotify(err.message || 'Failed to delete batch.', 'error');
    }
  };

  const handleSaveSlipEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batch || !editingSlip) return;
    setSavingSlip(true);
    try {
      const updatedBatch = await api.updateSlip(batch.id, editingSlip.id, editingSlip);
      setBatch(updatedBatch);
      await onBatchesUpdated();
      setEditingSlip(null);
      onNotify(`Updated wage slip for ${editingSlip.name}.`);
    } catch (err: any) {
      onNotify(err.message || 'Failed to update slip.', 'error');
    } finally {
      setSavingSlip(false);
    }
  };

  if (batches.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200/80 p-14 text-center max-w-2xl mx-auto mt-8">
        <ReceiptText className="h-12 w-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">No Generated Wage Slips Yet</h2>
        <p className="text-sm text-slate-500 mt-1.5">
          Upload your manpower Excel file in the Import Workbench to generate printable A4 wage
          slips for all employees.
        </p>
        <button
          onClick={onGoImport}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer transition"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Go to Import Excel
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Screen UI (hidden when printing) */}
      <div className="no-print space-y-5">
        {/* Top Bar: Batch Selector + Bulk Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Wage Slips & Export</h1>
              <p className="text-xs text-slate-500">
                Inspect individual slips, override values, print or save as PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={activeBatchId || ''}
              onChange={(e) => onSelectBatchId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs max-w-xs"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.slipsCount} slips)
                </option>
              ))}
            </select>

            <button
              onClick={handleExportRegister}
              disabled={!batch}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer transition"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              Export Register (.xlsx)
            </button>

            <button
              onClick={() => triggerPrint('all-1up')}
              disabled={!batch || filteredSlips.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer transition"
            >
              <Printer className="h-3.5 w-3.5" />
              Print All ({filteredSlips.length}) · 1/Page
            </button>

            <button
              onClick={() => triggerPrint('all-2up')}
              disabled={!batch || filteredSlips.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer transition"
            >
              <Printer className="h-3.5 w-3.5" />
              Print All · 2/Page
            </button>

            <button
              onClick={handleDeleteBatch}
              disabled={!batch}
              className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer transition"
              title="Delete Batch"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Batch Summary Strip */}
        {batch && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white border border-slate-200/80 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Site</div>
              <div className="text-xs font-bold text-slate-900 truncate mt-0.5 uppercase">
                {batch.siteName || '—'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{batch.siteAddress}</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Month & Count</div>
              <div className="text-xs font-bold text-indigo-700 mt-0.5">{batch.monthLabel}</div>
              <div className="text-[11px] text-slate-500">{batch.slipsCount} employees</div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Total Gross</div>
              <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                ₹{formatINR(batch.totalGross, roundToInt)}
              </div>
              <div className="text-[11px] text-rose-600 tabular-nums">
                Ded: -₹{formatINR(batch.totalDeductions, roundToInt)}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase text-emerald-800">
                Total Net Payable
              </div>
              <div className="text-base font-bold text-emerald-800 tabular-nums mt-0.5">
                ₹{formatINR(batch.totalNet, roundToInt)}
              </div>
            </div>
          </div>
        )}

        {/* Master-Detail View */}
        {loadingBatch ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
            Loading wage slips...
          </div>
        ) : batch ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Employee List Sidebar */}
            <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-3.5 border-b border-slate-100 space-y-2.5 bg-slate-50/60">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employee or code..."
                    className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                {designations.length > 1 && (
                  <select
                    value={designationFilter}
                    onChange={(e) => setDesignationFilter(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="ALL">All Designations ({batch.slips.length})</option>
                    {designations.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                {filteredSlips.map((s) => {
                  const isActive = activeSlip?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedSlipId(s.id)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer ${isActive
                        ? 'bg-indigo-50/80 border-l-4 border-l-indigo-600'
                        : 'hover:bg-slate-50'
                        }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded tabular-nums">
                            {s.empCode || '—'}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {s.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 truncate">
                          {s.designation || 'Worker'} · {s.totalDays} Days
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-slate-900 tabular-nums">
                          ₹{formatINR(s.netPayable, roundToInt)}
                        </div>
                        <div className="text-[10px] text-slate-400">Net Pay</div>
                      </div>
                    </button>
                  );
                })}
                {filteredSlips.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No matching employees.
                  </div>
                )}
              </div>
            </div>

            {/* Right Pane: Official Wage Slip Preview */}
            <div className="xl:col-span-8 space-y-3">
              {activeSlip && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-slate-200/80 px-4 py-3 shadow-xs">
                    <div className="text-xs text-slate-600">
                      Previewing slip for{' '}
                      <strong className="text-slate-900">{activeSlip.name}</strong> (Code:{' '}
                      <span className="font-semibold">{activeSlip.empCode}</span>)
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditingSlip(structuredClone(activeSlip))}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Slip
                      </button>
                      <button
                        onClick={() => triggerPrint('single')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print / Save PDF
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-200/60 border border-slate-200 p-4 sm:p-6 overflow-x-auto">
                    <WageSlipCard
                      slip={activeSlip}
                      company={effectiveCompany}
                      siteName={batch.siteName}
                      siteAddress={batch.siteAddress}
                      monthLabel={batch.monthLabel}
                      roundToInteger={roundToInt}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Print-Only Container (renders single slip or all slips for clean PDF/print output) */}
      {batch && (
        <div
          className={`hidden print-only ${printMode === 'all-2up' ? 'print-two-up' : ''
            }`}
        >
          {printMode === 'single' && activeSlip && (
            <div className="wage-slip-wrapper">
              <WageSlipCard
                slip={activeSlip}
                company={effectiveCompany}
                siteName={batch.siteName}
                siteAddress={batch.siteAddress}
                monthLabel={batch.monthLabel}
                roundToInteger={roundToInt}
              />
            </div>
          )}

          {printMode !== 'single' &&
            filteredSlips.map((slip, idx) => (
              <div
                key={slip.id}
                className={`wage-slip-wrapper ${printMode === 'all-1up' && idx < filteredSlips.length - 1
                  ? 'print-page-break'
                  : ''
                  }`}
              >
                <WageSlipCard
                  slip={slip}
                  company={effectiveCompany}
                  siteName={batch.siteName}
                  siteAddress={batch.siteAddress}
                  monthLabel={batch.monthLabel}
                  compact={printMode === 'all-2up'}
                  roundToInteger={roundToInt}
                />
              </div>
            ))}
        </div>
      )}

      {/* Edit Slip Modal */}
      {editingSlip && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Edit Wage Slip — {editingSlip.name}
                </h2>
                <p className="text-xs text-slate-500">Emp. Code: {editingSlip.empCode}</p>
              </div>
              <button
                onClick={() => setEditingSlip(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSlipEdit} className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Present Days
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={editingSlip.presentDays}
                    onChange={(e) =>
                      setEditingSlip({ ...editingSlip, presentDays: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Paid Holiday
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={editingSlip.paidHoliday}
                    onChange={(e) =>
                      setEditingSlip({ ...editingSlip, paidHoliday: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={editingSlip.designation}
                    onChange={(e) =>
                      setEditingSlip({ ...editingSlip, designation: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Payment Mode
                  </label>
                  <input
                    type="text"
                    value={editingSlip.paymentMode}
                    onChange={(e) =>
                      setEditingSlip({ ...editingSlip, paymentMode: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* Earnings */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">
                  Wages Earned
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      ['basicRate', 'Basic Rate'],
                      ['basicPayable', 'Basic Payable'],
                      ['hraRate', 'HRA Rate'],
                      ['hraPayable', 'HRA Payable'],
                      ['bonusPayable', 'Bonus Allowance'],
                      ['performanceIncentive', 'Perf. Incentive'],
                      ['attAllowance', 'Att. Allowance'],
                      ['otherAllowance', 'Other Allowance'],
                      ['leaveRate', 'Leave Rate'],
                      ['leavePayable', 'Leave Allowance'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingSlip.earnings[key]}
                        onChange={(e) =>
                          setEditingSlip({
                            ...editingSlip,
                            earnings: {
                              ...editingSlip.earnings,
                              [key]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Deductions */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">
                  Deductions
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      ['pf', 'PF'],
                      ['pt', 'PT'],
                      ['roomRent', 'Room Rent'],
                      ['advance', 'Advance'],
                      ['esic', 'ESIC'],
                      ['canteen', 'Canteen'],
                      ['otherDeduction', 'Other Deduction'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingSlip.deductions[key] ?? 0}
                        onChange={(e) =>
                          setEditingSlip({
                            ...editingSlip,
                            deductions: {
                              ...editingSlip.deductions,
                              [key]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Bank & Statutory */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Statutory & Bank Details
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      ESIC No.
                    </label>
                    <input
                      type="text"
                      value={editingSlip.esicNo}
                      onChange={(e) =>
                        setEditingSlip({ ...editingSlip, esicNo: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      UAN No.
                    </label>
                    <input
                      type="text"
                      value={editingSlip.uanNo}
                      onChange={(e) =>
                        setEditingSlip({ ...editingSlip, uanNo: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Bank A/c No.
                    </label>
                    <input
                      type="text"
                      value={editingSlip.bankAccount}
                      onChange={(e) =>
                        setEditingSlip({ ...editingSlip, bankAccount: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      value={editingSlip.ifscCode}
                      onChange={(e) =>
                        setEditingSlip({ ...editingSlip, ifscCode: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs uppercase tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSlip(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSlip}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {savingSlip ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
