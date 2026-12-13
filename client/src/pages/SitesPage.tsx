import React, { useState } from 'react';
import {
  Building,
  Edit3,
  FileSpreadsheet,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { DeploymentSite } from '../types';
import { api } from '../api';

interface SitesPageProps {
  sites: DeploymentSite[];
  onSitesChange: (sites: DeploymentSite[]) => void;
  onImportForSite: (siteId: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

interface SiteFormState {
  name: string;
  address: string;
  clientName: string;
  areaTags: string;
  contactPerson: string;
  contactPhone: string;
  active: boolean;
}

const EMPTY_FORM: SiteFormState = {
  name: '',
  address: '',
  clientName: '',
  areaTags: '',
  contactPerson: '',
  contactPhone: '',
  active: true,
};

export const SitesPage: React.FC<SitesPageProps> = ({
  sites,
  onSitesChange,
  onImportForSite,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SiteFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (site: DeploymentSite) => {
    setEditingId(site.id);
    setForm({
      name: site.name,
      address: site.address,
      clientName: site.clientName,
      areaTags: (site.areaTags || []).join(', '),
      contactPerson: site.contactPerson,
      contactPhone: site.contactPhone,
      active: site.active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onNotify('Site Name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        areaTags: form.areaTags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingId) {
        const updated = await api.updateSite(editingId, payload);
        onSitesChange(sites.map((s) => (s.id === editingId ? updated : s)));
        onNotify('Deployment site updated.');
      } else {
        const created = await api.createSite(payload);
        onSitesChange([created, ...sites]);
        onNotify('Deployment site added.');
      }
      setModalOpen(false);
    } catch (err: any) {
      onNotify(err.message || 'Failed to save site.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (site: DeploymentSite) => {
    if (!confirm(`Delete deployment site "${site.name}"?`)) return;
    try {
      await api.deleteSite(site.id);
      onSitesChange(sites.filter((s) => s.id !== site.id));
      onNotify('Site deleted.');
    } catch (err: any) {
      onNotify(err.message || 'Failed to delete site.', 'error');
    }
  };

  const filtered = sites.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.clientName.toLowerCase().includes(q) ||
      (s.areaTags || []).some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Deployment Sites</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Store client plants and factories where your manpower is deployed.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Deployment Site
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search site name, city, or area (e.g. MFG-01)..."
          className="w-full rounded-xl bg-white border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 p-12 text-center">
          <MapPin className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">
            {sites.length === 0 ? 'No deployment sites added yet' : 'No matching sites'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Add your client sites (e.g., MAHANSARIYA TIRES PVT. LTD — PANOLI) so you can select
            them when generating monthly wage slips.
          </p>
          {sites.length === 0 && (
            <button
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add First Site
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((site) => (
            <div
              key={site.id}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <Building className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 uppercase text-sm leading-snug">
                        {site.name}
                      </h3>
                      <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span>{site.address || 'Address not specified'}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      site.active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {site.active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {site.areaTags && site.areaTags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {site.areaTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {(site.contactPerson || site.contactPhone) && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    {site.contactPerson && (
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" /> {site.contactPerson}
                      </span>
                    )}
                    {site.contactPhone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {site.contactPhone}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => onImportForSite(site.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Generate Payroll
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(site)}
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition cursor-pointer"
                    title="Edit Site"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(site)}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title="Delete Site"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Deployment Site' : 'Add Deployment Site'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Site Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., MAHANSARIYA TIRES PVT. LTD"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Site Address / Location *
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g., PANOLI, GIDC ANKLESHWAR"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Areas / Plants (comma separated)
                </label>
                <input
                  type="text"
                  value={form.areaTags}
                  onChange={(e) => setForm({ ...form, areaTags: e.target.value })}
                  placeholder="e.g., MFG-01, 4Roll-Mixing Shade"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Site Contact Person
                  </label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Site is currently active
              </label>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Site' : 'Create Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
