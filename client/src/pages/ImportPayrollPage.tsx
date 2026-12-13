import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  CompanyProfile,
  DeploymentSite,
  ParsedExcelResponse,
  PayrollBatch,
  WageSlip,
} from '../types';
import { api, formatINR } from '../api';

interface ImportPayrollPageProps {
  company: CompanyProfile;
  sites: DeploymentSite[];
  initialSiteId?: string | null;
  onBatchCreated: (batch: PayrollBatch) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const MAPPING_GROUPS: {
  title: string;
  fields: { key: string; label: string; required?: boolean }[];
}[] = [
    {
      title: 'Employee & Roster Info',
      fields: [
        { key: 'empCode', label: 'Emp. Code', required: true },
        { key: 'name', label: 'Employee Name', required: true },
        { key: 'joinDate', label: 'Date of Joining' },
        { key: 'designation', label: 'Designation' },
        { key: 'department', label: 'Department' },
        { key: 'area', label: 'Area / Unit' },
        { key: 'section', label: 'Section' },
        { key: 'contractorName', label: 'Contractor Name' },
      ],
    },
    {
      title: 'Attendance & Earnings',
      fields: [
        { key: 'presentDays', label: 'Present Days' },
        { key: 'paidHoliday', label: 'Paid Holiday' },
        { key: 'basicRate', label: 'Basic Daily Rate' },
        { key: 'basicPayable', label: 'Basic Payable' },
        { key: 'hraRate', label: 'HRA Rate' },
        { key: 'hraPayable', label: 'HRA Payable' },
        { key: 'bonusPayable', label: 'Bonus Allowance' },
        { key: 'performanceIncentive', label: 'Performance Incentive' },
        { key: 'attAllowance', label: 'Att. Allowance' },
        { key: 'leaveRate', label: 'Leave Rate' },
        { key: 'leavePayable', label: 'Leave Allowance' },
        { key: 'otherAllowance', label: 'Other Allowance' },
      ],
    },
    {
      title: 'Deductions & Bank / Statutory IDs',
      fields: [
        { key: 'pf', label: 'PF' },
        { key: 'pt', label: 'PT (Prof. Tax)' },
        { key: 'esic', label: 'ESIC / ESI Deduction' },
        { key: 'roomRent', label: 'Room Rent' },
        { key: 'advance', label: 'Advance' },
        { key: 'shoes', label: 'Shoes' },
        { key: 'lossOrDamage', label: 'Loss or Damage' },
        { key: 'canteen', label: 'Canteen' },
        { key: 'otherDeduction', label: 'Other Ded (LWF)' },
        { key: 'esicNo', label: 'ESIC No. (IP Number)' },
        { key: 'uanNo', label: 'UAN No.' },
        { key: 'paymentMode', label: 'Mode of Payment' },
        { key: 'bankAndIfsc', label: 'Bank & IFSC (Combined / Signature)' },
        { key: 'bankAccount', label: 'Bank A/c No. (Separate)' },
        { key: 'ifscCode', label: 'IFSC Code (Separate)' },
      ],
    },
  ];

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function recalcSlipRow(slip: WageSlip, roundToInt = true): WageSlip {
  const rAmt = (n: number) => (roundToInt ? Math.round(n) : round2(n));
  const totalDays = round2(Number(slip.presentDays || 0) + Number(slip.paidHoliday || 0));
  const earningsTotal = rAmt(
    Number(slip.earnings.basicPayable || 0) +
    Number(slip.earnings.hraPayable || 0) +
    Number(slip.earnings.bonusPayable || 0) +
    Number(slip.earnings.performanceIncentive || 0) +
    Number(slip.earnings.attAllowance || 0) +
    Number(slip.earnings.otherAllowance || 0) +
    Number(slip.earnings.leavePayable || 0)
  );
  const deductionsTotal = rAmt(
    Number(slip.deductions.pf || 0) +
    Number(slip.deductions.pt || 0) +
    Number(slip.deductions.roomRent || 0) +
    Number(slip.deductions.advance || 0) +
    Number(slip.deductions.esic || 0) +
    Number(slip.deductions.canteen || 0) +
    Number(slip.deductions.shoes || 0) +
    Number(slip.deductions.otherDeduction || 0)
  );
  return {
    ...slip,
    totalDays,
    earnings: { ...slip.earnings, total: earningsTotal },
    deductions: { ...slip.deductions, total: deductionsTotal },
    netPayable: rAmt(earningsTotal - deductionsTotal),
  };
}

export const ImportPayrollPage: React.FC<ImportPayrollPageProps> = ({
  company,
  sites,
  initialSiteId,
  onBatchCreated,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [siteId, setSiteId] = useState<string>(initialSiteId || sites[0]?.id || '');
  const [customSiteName, setCustomSiteName] = useState('');
  const [customSiteAddress, setCustomSiteAddress] = useState('');
  const [monthLabel, setMonthLabel] = useState('NOVEMBER-2026');

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedExcelResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [showMapper, setShowMapper] = useState(false);
  const [autoCalculateMissing, setAutoCalculateMissing] = useState(true);
  const [slips, setSlips] = useState<WageSlip[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkPresentDays, setBulkPresentDays] = useState(
    String(company.defaultRules.defaultPresentDays ?? 26)
  );

  const [parsing, setParsing] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const roundToInt = company.defaultRules.roundAmountsToInteger !== false;
  const rAmt = (n: number) => (roundToInt ? Math.round(n) : round2(n));

  useEffect(() => {
    if (initialSiteId) {
      setSiteId(initialSiteId);
    } else if (!siteId && sites.length > 0) {
      setSiteId(sites[0].id);
    }
  }, [initialSiteId, sites]);

  const computeFromParsed = async (
    data: ParsedExcelResponse,
    activeMapping: Record<string, string>,
    autoCalc: boolean
  ) => {
    setCalculating(true);
    try {
      const res = await api.calculatePayroll({
        rows: data.rows,
        mapping: activeMapping,
        rulesOverride: company.defaultRules,
        autoCalculateMissing: autoCalc,
      });
      setSlips(res.slips);
    } catch (err: any) {
      onNotify(err.message || 'Failed to compute payroll.', 'error');
    } finally {
      setCalculating(false);
    }
  };

  const handleFileSelected = async (
    file: File,
    opts?: { sheetName?: string; headerRowIndex?: number }
  ) => {
    setUploadedFile(file);
    setParsing(true);
    try {
      const res = await api.parseExcel(file, opts);
      setParsed(res);
      setMapping(res.suggestedMapping);
      if (res.detectedMonth && !opts) {
        setMonthLabel(res.detectedMonth);
      }
      await computeFromParsed(res, res.suggestedMapping, autoCalculateMissing);
      onNotify(`Loaded ${res.totalRows} rows from ${res.fileName}`);
    } catch (err: any) {
      onNotify(err.message || 'Could not read Excel file.', 'error');
    } finally {
      setParsing(false);
    }
  };

  const handleMappingChange = async (field: string, column: string) => {
    const next = { ...mapping };
    if (!column) delete next[field];
    else next[field] = column;
    setMapping(next);
    if (parsed) {
      await computeFromParsed(parsed, next, autoCalculateMissing);
    }
  };

  const handleToggleAutoCalc = async (checked: boolean) => {
    setAutoCalculateMissing(checked);
    if (parsed) {
      await computeFromParsed(parsed, mapping, checked);
    }
  };

  const handleSlipFieldChange = (
    slipId: string,
    updater: (s: WageSlip) => WageSlip,
    autoRecomputeBasicFromDays = false
  ) => {
    setSlips((prev) =>
      prev.map((s) => {
        if (s.id !== slipId) return s;
        let next = updater(s);
        if (autoRecomputeBasicFromDays && autoCalculateMissing) {
          const totalDays = round2(Number(next.presentDays || 0) + Number(next.paidHoliday || 0));
          const basicPayable = rAmt(Number(next.earnings.basicRate || 0) * totalDays);
          const bonusPayable = rAmt(
            (basicPayable * Number(company.defaultRules.bonusPercent || 0)) / 100
          );
          const attAllowance = rAmt(
            Number(company.defaultRules.attAllowancePerDay || 0) * Number(next.presentDays || 0)
          );
          const leavePayable = rAmt(
            Number(next.earnings.leaveRate || 0) * totalDays
          );
          const rawPf = (basicPayable * Number(company.defaultRules.pfPercent || 0)) / 100;
          const pf =
            roundToInt || company.defaultRules.pfRoundToInteger
              ? Math.round(rawPf)
              : round2(rawPf);
          const esic = rAmt(
            (basicPayable * Number(company.defaultRules.esicPercent || 0)) / 100
          );
          next = {
            ...next,
            totalDays,
            earnings: {
              ...next.earnings,
              basicPayable,
              bonusPayable,
              attAllowance,
              leavePayable,
            },
            deductions: {
              ...next.deductions,
              pf,
              esic,
            },
          };
        }
        return recalcSlipRow(next, roundToInt);
      })
    );
  };

  const handleApplyBulkPresentDays = () => {
    const days = Number(bulkPresentDays);
    if (!Number.isFinite(days) || days < 0) return;
    setSlips((prev) =>
      prev.map((s) => {
        const totalDays = round2(days + Number(s.paidHoliday || 0));
        const basicPayable = rAmt(Number(s.earnings.basicRate || 0) * totalDays);
        const bonusPayable = rAmt(
          (basicPayable * Number(company.defaultRules.bonusPercent || 0)) / 100
        );
        const attAllowance = rAmt(
          Number(company.defaultRules.attAllowancePerDay || 0) * days
        );
        const leavePayable = rAmt(Number(s.earnings.leaveRate || 0) * totalDays);
        const rawPf = (basicPayable * Number(company.defaultRules.pfPercent || 0)) / 100;
        const pf =
          roundToInt || company.defaultRules.pfRoundToInteger
            ? Math.round(rawPf)
            : round2(rawPf);
        const esic = rAmt(
          (basicPayable * Number(company.defaultRules.esicPercent || 0)) / 100
        );
        return recalcSlipRow(
          {
            ...s,
            presentDays: days,
            totalDays,
            earnings: {
              ...s.earnings,
              basicPayable,
              bonusPayable,
              attAllowance,
              leavePayable,
            },
            deductions: {
              ...s.deductions,
              pf,
              esic,
            },
          },
          roundToInt
        );
      })
    );
    onNotify(`Applied ${days} present days and recalculated all rows.`);
  };

  const handleGenerateBatch = async () => {
    if (slips.length === 0) {
      onNotify('No employees to generate wage slips for.', 'error');
      return;
    }
    if (!siteId && !customSiteName.trim()) {
      onNotify('Please select a Deployment Site or enter a Site Name.', 'error');
      return;
    }
    setSavingBatch(true);
    try {
      const selectedSite = sites.find((s) => s.id === siteId);
      const batch = await api.createBatch({
        monthLabel: monthLabel.trim() || 'NOVEMBER-2026',
        siteId: siteId || null,
        siteName: selectedSite ? selectedSite.name : customSiteName.trim(),
        siteAddress: selectedSite ? selectedSite.address : customSiteAddress.trim(),
        fileName: parsed?.fileName || 'Manual Import',
        slips,
      });
      onNotify(`Generated ${batch.slipsCount} wage slips for ${batch.monthLabel}!`);
      onBatchCreated(batch);
    } catch (err: any) {
      onNotify(err.message || 'Failed to generate wage slips.', 'error');
    } finally {
      setSavingBatch(false);
    }
  };

  const filteredSlips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return slips;
    return slips.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.empCode.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
    );
  }, [slips, searchQuery]);

  const totals = useMemo(() => {
    return slips.reduce(
      (acc, s) => {
        acc.gross += s.earnings.total;
        acc.ded += s.deductions.total;
        acc.net += s.netPayable;
        return acc;
      },
      { gross: 0, ded: 0, net: 0 }
    );
  }, [slips]);

  const hasAttendanceCols = Boolean(
    mapping.presentDays || mapping.basicPayable || mapping.basicRate
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Import Excel & Payroll Workbench</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload your manpower attendance, overtime, or payroll Excel sheet to generate wage slips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/excel/template/roster"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Roster Template (.xlsx)
          </a>
          <a
            href="/api/excel/template/full"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" />
            Full Payroll Template (.xlsx)
          </a>
        </div>
      </div>

      {/* Warning if company not configured */}
      {!company.name && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Tip:</strong> Set up your Company Name, Logo & Address in{' '}
            <strong>Company Profile</strong> so they appear cleanly on generated wage slips.
          </span>
        </div>
      )}

      {/* Configuration & File Upload Card */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            1. Site & Salary Month
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Deployment Site *
            </label>
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-indigo-500 outline-none"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.address ? `(${s.address})` : ''}
                </option>
              ))}
              <option value="">+ Custom / One-time Site</option>
            </select>
          </div>

          {!siteId && (
            <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom Site Name *
                </label>
                <input
                  type="text"
                  value={customSiteName}
                  onChange={(e) => setCustomSiteName(e.target.value)}
                  placeholder="e.g., MAHANSARIYA TIRES PVT. LTD"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Site Address
                </label>
                <input
                  type="text"
                  value={customSiteAddress}
                  onChange={(e) => setCustomSiteAddress(e.target.value)}
                  placeholder="e.g., PANOLI"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Salary Month Label *
            </label>
            <input
              type="text"
              value={monthLabel}
              onChange={(e) => setMonthLabel(e.target.value.toUpperCase())}
              placeholder="e.g., NOVEMBER-2026"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold uppercase focus:border-indigo-500 outline-none"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Auto-detected from report title when present in Excel.
            </p>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div className="xl:col-span-2 rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Upload Employee Excel Sheet
            </h2>
            {parsed && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {parsed.totalRows} employees parsed
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelected(f);
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFileSelected(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 min-h-[155px] border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition ${dragOver
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/20'
              }`}
          >
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
              {parsing ? (
                <RefreshCw className="h-6 w-6 animate-spin" />
              ) : parsed ? (
                <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
              ) : (
                <Upload className="h-6 w-6" />
              )}
            </div>
            <div className="text-sm font-semibold text-slate-800">
              {parsing
                ? 'Parsing workbook & detecting headers...'
                : parsed
                  ? `${parsed.fileName} — Click or drop another file to replace`
                  : 'Drop your Excel (.xlsx, .xls) or CSV file here, or click to browse'}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-lg">
              Supports multi-row report headers (e.g., &ldquo;Monthly Overtime Report&rdquo;) and
              automatically maps Code, Name, Joindate, Designation, Attendance, Earnings &
              Deductions.
            </p>
          </div>

          {parsed && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Sheet:</span>
                  <select
                    value={parsed.activeSheet}
                    onChange={(e) =>
                      uploadedFile &&
                      handleFileSelected(uploadedFile, { sheetName: e.target.value })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold"
                  >
                    {parsed.sheetNames.map((sn) => (
                      <option key={sn} value={sn}>
                        {sn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Header Row:</span>
                  <select
                    value={parsed.headerRowIndex}
                    onChange={(e) =>
                      uploadedFile &&
                      handleFileSelected(uploadedFile, {
                        sheetName: parsed.activeSheet,
                        headerRowIndex: Number(e.target.value),
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold"
                  >
                    {parsed.previewMatrix.map((_, idx) => (
                      <option key={idx} value={idx}>
                        Row {idx + 1}
                      </option>
                    ))}
                  </select>
                </div>

                {parsed.bannerText && (
                  <span className="text-[11px] text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg truncate max-w-[260px]">
                    Banner: {parsed.bannerText}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowMapper((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Column Mapping ({Object.keys(mapping).length} matched)
                {showMapper ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Column Mapper */}
      {parsed && showMapper && (
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Excel Column Mapping</h3>
              <p className="text-xs text-slate-500">
                Verify or adjust how Excel columns map to Wage Slip fields. Unmapped numeric
                fields use your Company Profile rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {MAPPING_GROUPS.map((grp) => (
              <div key={grp.title} className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 pb-1 border-b border-slate-100">
                  {grp.title}
                </h4>
                {grp.fields.map((f) => (
                  <div key={f.key} className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 truncate">
                      {f.label}
                      {f.required && <span className="text-rose-500 ml-0.5">*</span>}
                    </label>
                    <select
                      value={mapping[f.key] || ''}
                      onChange={(e) => handleMappingChange(f.key, e.target.value)}
                      className={`w-44 rounded-lg border px-2 py-1 text-xs ${mapping[f.key]
                        ? 'border-emerald-300 bg-emerald-50/40 text-slate-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-500'
                        }`}
                    >
                      <option value="">— Not in Excel —</option>
                      {parsed.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payroll Calculation Workbench */}
      {slips.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Workbench Toolbar */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 bg-slate-50/60">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by code, name, role..."
                  className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs w-56 outline-none focus:border-indigo-500"
                />
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCalculateMissing}
                  onChange={(e) => handleToggleAutoCalc(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <Calculator className="h-3.5 w-3.5 text-indigo-600" />
                Auto-calc missing wages (PF/ESIC/Bonus)
              </label>

              <div className="flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-2.5 py-1">
                <span className="text-[11px] font-medium text-slate-500">Set All Present Days:</span>
                <input
                  type="number"
                  step="0.5"
                  value={bulkPresentDays}
                  onChange={(e) => setBulkPresentDays(e.target.value)}
                  className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-xs text-center font-semibold tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleApplyBulkPresentDays}
                  className="rounded-lg bg-slate-900 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-4">
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-500">Gross: </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    ₹{formatINR(totals.gross, roundToInt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Ded: </span>
                  <span className="font-bold text-rose-600 tabular-nums">
                    ₹{formatINR(totals.ded, roundToInt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Net Payable: </span>
                  <span className="font-bold text-emerald-700 tabular-nums text-sm">
                    ₹{formatINR(totals.net, roundToInt)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateBatch}
                disabled={savingBatch || calculating}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {savingBatch ? 'Generating Slips...' : `Generate ${slips.length} Wage Slips`}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {!hasAttendanceCols && (
            <div className="px-5 py-2.5 bg-indigo-50/70 border-b border-indigo-100 text-xs text-indigo-800 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
              <span>
                Your Excel appears to be an employee roster/OT report without numeric wage
                columns. Default attendance ({company.defaultRules.defaultPresentDays} days) &
                designation rates were applied — edit any cell below before generating slips!
              </span>
            </div>
          )}

          {/* Editable Data Grid */}
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-[11px] uppercase tracking-wider text-slate-600 sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Code</th>
                  <th className="px-3 py-2.5 font-semibold min-w-[150px]">Employee Name</th>
                  <th className="px-3 py-2.5 font-semibold">Join Date</th>
                  <th className="px-3 py-2.5 font-semibold">Designation</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Pres.</th>
                  <th className="px-2 py-2.5 font-semibold text-right">PH</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Rate</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Basic</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Bonus</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Incentive</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Att.Allow</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Leave</th>
                  <th className="px-2 py-2.5 font-semibold text-right">PF</th>
                  <th className="px-2 py-2.5 font-semibold text-right">ESIC</th>
                  <th className="px-2 py-2.5 font-semibold text-right">PT</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Room</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Advance</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Canteen</th>
                  <th className="px-2 py-2.5 font-semibold text-right">Other Ded</th>
                  <th className="px-2 py-2.5 font-semibold min-w-[140px]">Bank A/c No.</th>
                  <th className="px-2 py-2.5 font-semibold min-w-[115px]">IFSC Code</th>
                  <th className="px-3 py-2.5 font-semibold text-right bg-slate-200/70">
                    Net Pay
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSlips.map((s) => (
                  <tr key={s.id} className="hover:bg-indigo-50/30 transition">
                    <td className="px-3 py-2 font-semibold text-slate-700 tabular-nums">
                      {s.empCode || '—'}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-900">{s.name}</td>
                    <td className="px-3 py-2 text-slate-500 tabular-nums whitespace-nowrap">
                      {s.joinDate || '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 uppercase whitespace-nowrap">
                      {s.designation || '—'}
                    </td>

                    {/* Present Days */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.5"
                        value={s.presentDays}
                        onChange={(e) =>
                          handleSlipFieldChange(
                            s.id,
                            (cur) => ({ ...cur, presentDays: Number(e.target.value) }),
                            true
                          )
                        }
                        className="w-14 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Paid Holiday */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.5"
                        value={s.paidHoliday}
                        onChange={(e) =>
                          handleSlipFieldChange(
                            s.id,
                            (cur) => ({ ...cur, paidHoliday: Number(e.target.value) }),
                            true
                          )
                        }
                        className="w-12 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Basic Rate */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.earnings.basicRate}
                        onChange={(e) =>
                          handleSlipFieldChange(
                            s.id,
                            (cur) => ({
                              ...cur,
                              earnings: { ...cur.earnings, basicRate: Number(e.target.value) },
                            }),
                            true
                          )
                        }
                        className="w-18 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Basic Payable */}
                    <td className="px-2 py-2 text-right font-medium text-slate-800 tabular-nums">
                      {roundToInt
                        ? Math.round(s.earnings.basicPayable)
                        : s.earnings.basicPayable.toFixed(2)}
                    </td>

                    {/* Bonus */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.earnings.bonusPayable}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            earnings: { ...cur.earnings, bonusPayable: Number(e.target.value) },
                          }))
                        }
                        className="w-18 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Perf Incentive */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.earnings.performanceIncentive}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            earnings: {
                              ...cur.earnings,
                              performanceIncentive: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-20 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Att Allowance */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.earnings.attAllowance}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            earnings: { ...cur.earnings, attAllowance: Number(e.target.value) },
                          }))
                        }
                        className="w-18 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Leave Allowance */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.earnings.leavePayable}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            earnings: { ...cur.earnings, leavePayable: Number(e.target.value) },
                          }))
                        }
                        className="w-18 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* PF */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.deductions.pf}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: { ...cur.deductions, pf: Number(e.target.value) },
                          }))
                        }
                        className="w-18 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* ESIC */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={s.deductions.esic}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: { ...cur.deductions, esic: Number(e.target.value) },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* PT */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        value={s.deductions.pt}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: { ...cur.deductions, pt: Number(e.target.value) },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Room Rent */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        value={s.deductions.roomRent}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: { ...cur.deductions, roomRent: Number(e.target.value) },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Advance */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        value={s.deductions.advance}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: { ...cur.deductions, advance: Number(e.target.value) },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Canteen */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        value={s.deductions.canteen ?? 0}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: {
                              ...cur.deductions,
                              canteen: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Other Deduction */}
                    <td className="px-1.5 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        value={s.deductions.otherDeduction}
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            deductions: {
                              ...cur.deductions,
                              otherDeduction: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Bank Account (bifurcated) */}
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={s.bankAccount}
                        placeholder="—"
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            bankAccount: e.target.value,
                          }))
                        }
                        className="w-36 rounded border border-slate-200 px-2 py-1 text-xs tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* IFSC Code (bifurcated) */}
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={s.ifscCode}
                        placeholder="—"
                        onChange={(e) =>
                          handleSlipFieldChange(s.id, (cur) => ({
                            ...cur,
                            ifscCode: e.target.value.toUpperCase(),
                          }))
                        }
                        className="w-28 rounded border border-slate-200 px-2 py-1 text-xs uppercase tabular-nums bg-white focus:border-indigo-500 outline-none"
                      />
                    </td>

                    {/* Net Payable */}
                    <td className="px-3 py-2 text-right font-bold text-emerald-700 bg-emerald-50/40 tabular-nums whitespace-nowrap">
                      ₹{formatINR(s.netPayable, roundToInt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
