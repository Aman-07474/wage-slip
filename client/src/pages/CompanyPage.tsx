import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  Sliders,
} from 'lucide-react';
import type { CompanyProfile, SalaryRules } from '../types';
import { api } from '../api';

interface CompanyPageProps {
  company: CompanyProfile;
  onUpdated: (company: CompanyProfile) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const CompanyPage: React.FC<CompanyPageProps> = ({
  company,
  onUpdated,
  onNotify,
}) => {
  const [form, setForm] = useState<CompanyProfile>(company);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [newRole, setNewRole] = useState('');
  const [newRoleRate, setNewRoleRate] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(company);
  }, [company]);

  const updateRule = <K extends keyof SalaryRules>(key: K, val: SalaryRules[K]) => {
    setForm((prev) => ({
      ...prev,
      defaultRules: {
        ...prev.defaultRules,
        [key]: val,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onNotify('Please enter your Company / Contractor Name.', 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateCompany(form);
      onUpdated(updated);
      onNotify('Company profile & wage rules saved successfully.');
    } catch (err: any) {
      onNotify(err.message || 'Failed to save company profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    try {
      const updated = await api.uploadLogo(file);
      onUpdated(updated);
      setForm((prev) => ({ ...prev, logoUrl: updated.logoUrl }));
      onNotify('Company logo updated.');
    } catch (err: any) {
      onNotify(err.message || 'Failed to upload logo.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    try {
      const updated = await api.deleteLogo();
      onUpdated(updated);
      setForm((prev) => ({ ...prev, logoUrl: '' }));
      onNotify('Company logo removed.');
    } catch (err: any) {
      onNotify(err.message || 'Failed to remove logo.', 'error');
    }
  };

  const handleAddRoleRate = () => {
    const role = newRole.trim();
    const rate = Number(newRoleRate);
    if (!role || !Number.isFinite(rate) || rate <= 0) return;
    updateRule('basicRateByDesignation', {
      ...form.defaultRules.basicRateByDesignation,
      [role]: rate,
    });
    setNewRole('');
    setNewRoleRate('');
  };

  const handleDeleteRoleRate = (role: string) => {
    const copy = { ...form.defaultRules.basicRateByDesignation };
    delete copy[role];
    updateRule('basicRateByDesignation', copy);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Company Profile & Rules</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Your contractor details, logo, and default wage formulas appear on every generated slip.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition cursor-pointer disabled:opacity-60"
        >
          {saving ? (
            <span>Saving...</span>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Company Profile
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns: Basic Details & Statutory */}
        <div className="xl:col-span-2 space-y-6">
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Building2 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">Basic Contractor Details</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Company / Contractor Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., DYNAMIC SOLUTION or AMBITIOUS CORPORATION"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Registered Address *
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g., B-24 KINGFISHER RESIDENCY, BHIWADI ALWAR, RAJASTHAN 301019"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="hr@yourcompany.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  EPF Establishment Code
                </label>
                <input
                  type="text"
                  value={form.epfCode}
                  onChange={(e) => setForm({ ...form, epfCode: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ESIC Employer Code
                </label>
                <input
                  type="text"
                  value={form.esicCode}
                  onChange={(e) => setForm({ ...form, esicCode: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Wage Slip Footer Disclaimer
                </label>
                <input
                  type="text"
                  value={form.footerNote}
                  onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Statutory & Default Wage Rules */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <Sliders className="h-5 w-5 text-indigo-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Default Wage & Statutory Formulas
                  </h2>
                  <p className="text-xs text-slate-500">
                    Used automatically when an uploaded Excel doesn't include explicit wage columns.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Present Days
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={form.defaultRules.defaultPresentDays}
                  onChange={(e) => updateRule('defaultPresentDays', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Paid Holiday
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={form.defaultRules.defaultPaidHolidays}
                  onChange={(e) => updateRule('defaultPaidHolidays', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fallback Basic Rate (₹/day)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.defaultBasicRate}
                  onChange={(e) => updateRule('defaultBasicRate', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  HRA Rate (₹/day)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.hraRate}
                  onChange={(e) => updateRule('hraRate', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bonus (% of Basic)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.bonusPercent}
                  onChange={(e) => updateRule('bonusPercent', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Att. Allowance (₹/day)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.attAllowancePerDay}
                  onChange={(e) => updateRule('attAllowancePerDay', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Leave Allowance (₹/day)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.leaveAllowancePerDay}
                  onChange={(e) => updateRule('leaveAllowancePerDay', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Payment Mode
                </label>
                <input
                  type="text"
                  value={form.defaultRules.defaultPaymentMode}
                  onChange={(e) => updateRule('defaultPaymentMode', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PF Deduction (% Basic)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.pfPercent}
                  onChange={(e) => updateRule('pfPercent', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ESIC Deduction (% Basic)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.defaultRules.esicPercent}
                  onChange={(e) => updateRule('esicPercent', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prof. Tax PT (₹/month)
                </label>
                <input
                  type="number"
                  step="1"
                  value={form.defaultRules.ptAmount}
                  onChange={(e) => updateRule('ptAmount', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.defaultRules.roundAmountsToInteger !== false}
                    onChange={(e) => updateRule('roundAmountsToInteger', e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Round all amounts to whole ₹ (No decimals)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.defaultRules.pfRoundToInteger}
                    onChange={(e) => updateRule('pfRoundToInteger', e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Round PF to ₹1
                </label>
              </div>
            </div>

            {/* Designation Daily Rate Mapping */}
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                Daily Basic Rate by Designation
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
                {Object.entries(form.defaultRules.basicRateByDesignation || {}).map(
                  ([role, rate]) => (
                    <div
                      key={role}
                      className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                    >
                      <span className="text-sm font-medium text-slate-800">{role}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={rate}
                          onChange={(e) =>
                            updateRule('basicRateByDesignation', {
                              ...form.defaultRules.basicRateByDesignation,
                              [role]: Number(e.target.value),
                            })
                          }
                          className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-right font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteRoleRate(role)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                          title="Remove designation rate"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="Designation (e.g., Welder)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs w-48"
                />
                <input
                  type="number"
                  step="0.01"
                  value={newRoleRate}
                  onChange={(e) => setNewRoleRate(e.target.value)}
                  placeholder="Daily Rate (₹)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs w-32 tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddRoleRate}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Role Rate
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Logo Upload & Slip Header Preview */}
        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Company Logo</h2>
            <p className="text-xs text-slate-500">
              Displayed at the top-left of every Wage Slip. PNG or JPG with transparent/white
              background works best.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleLogoUpload(file);
              }}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-indigo-50/30"
            >
              {form.logoUrl ? (
                <div className="space-y-3">
                  <img
                    src={form.logoUrl}
                    alt="Company Logo"
                    className="max-h-24 mx-auto object-contain"
                  />
                  <div className="text-xs font-medium text-indigo-600">
                    {uploadingLogo ? 'Uploading...' : 'Click to replace logo'}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-3">
                  <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-semibold text-slate-700">
                    {uploadingLogo ? 'Uploading logo...' : 'Upload Company Logo'}
                  </div>
                  <div className="text-xs text-slate-400">PNG, JPG, SVG up to 5MB</div>
                </div>
              )}
            </div>

            {form.logoUrl && (
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 py-2 text-xs font-semibold cursor-pointer transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Logo
              </button>
            )}
          </div>

          {/* Live Mini Slip Header Preview */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Slip Header Preview
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <Check className="h-3 w-3" /> Live
              </span>
            </div>

            <div className="border border-slate-900 bg-white text-[11px] text-slate-900">
              <div className="flex items-end justify-between p-2.5 border-b border-slate-900">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt="Logo"
                    className="max-h-9 max-w-[140px] object-contain"
                  />
                ) : (
                  <span className="font-bold uppercase text-sm">
                    {form.name || 'COMPANY NAME'}
                  </span>
                )}
                <span className="font-bold text-xs">WAGE SLIP</span>
              </div>
              <div className="grid grid-cols-2 border-b border-slate-900">
                <div className="p-2 border-r border-slate-900">
                  <div className="text-[10px] text-slate-500">Name of Contractor</div>
                  <div className="font-bold uppercase truncate">
                    {form.name || 'DYNAMIC SOLUTION'}
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[10px] text-slate-500">Site Name</div>
                  <div className="font-bold uppercase text-slate-400">Selected Site</div>
                </div>
              </div>
              <div className="p-2 text-[10px] leading-snug uppercase text-slate-700">
                {form.address || 'Company registered address will appear here'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
