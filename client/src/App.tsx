import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  LayoutDashboard,
  MapPin,
  Menu,
  ReceiptText,
  X,
} from 'lucide-react';
import type {
  CompanyProfile,
  DeploymentSite,
  PayrollBatch,
  PayrollBatchSummary,
} from './types';
import { api } from './api';
import { DashboardPage, type NavTab } from './pages/DashboardPage';
import { CompanyPage } from './pages/CompanyPage';
import { SitesPage } from './pages/SitesPage';
import { ImportPayrollPage } from './pages/ImportPayrollPage';
import { SlipsPage } from './pages/SlipsPage';

const EMPTY_COMPANY: CompanyProfile = {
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
};

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [company, setCompany] = useState<CompanyProfile>(EMPTY_COMPANY);
  const [sites, setSites] = useState<DeploymentSite[]>([]);
  const [batches, setBatches] = useState<PayrollBatchSummary[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [importSiteId, setImportSiteId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 4200);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      let [comp, siteList, batchList] = await Promise.all([
        api.getCompany(),
        api.getSites(),
        api.getBatches(),
      ]);

      const restored = await api.restoreIfColdStarted(comp, siteList, batchList);
      if (restored?.restored) {
        comp = restored.company;
        siteList = restored.sites;
        batchList = restored.batches;
      }

      setCompany(comp);
      setSites(siteList);
      setBatches(batchList);
    } catch (err: any) {
      notify(err.message || 'Unable to connect to PayLedger server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshBatches = async () => {
    const list = await api.getBatches();
    setBatches(list);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await api.seedDemo();
      await loadAll();
      setSelectedBatchId(res.batch.id);
      setActiveTab('slips');
      notify('Sample company, deployment site & wage slips loaded!');
    } catch (err: any) {
      notify(err.message || 'Failed to load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleBatchCreated = async (batch: PayrollBatch) => {
    await refreshBatches();
    setSelectedBatchId(batch.id);
    setActiveTab('slips');
  };

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    ready?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'company',
      label: 'Company Profile',
      icon: Building2,
      ready: Boolean(company.name),
    },
    {
      id: 'sites',
      label: 'Deployment Sites',
      icon: MapPin,
      badge: sites.length || undefined,
    },
    { id: 'import', label: 'Import & Payroll', icon: FileSpreadsheet },
    {
      id: 'slips',
      label: 'Wage Slips',
      icon: ReceiptText,
      badge: batches.length || undefined,
    },
  ];

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="app-shell min-h-screen flex bg-slate-50 print:bg-white">
      {/* Sidebar (Desktop) */}
      <aside className="no-print hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-slate-200 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-950/50">
            PL
          </div>
          <div>
            <div className="font-display font-bold text-sm text-white tracking-tight">
              PayLedger
            </div>
            <div className="text-[11px] text-slate-400">Manpower Wage Studio</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.badge !== undefined ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : item.ready ? (
                  <span className="h-2 w-2 rounded-full bg-emerald-400" title="Configured" />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Active Contractor Card in Sidebar */}
        <div className="p-4 m-3 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Contractor
          </div>
          <div className="mt-1.5 flex items-center gap-2.5">
            {company.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={company.name}
                className="h-8 w-8 rounded-lg bg-white object-contain p-0.5 shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold shrink-0">
                {(company.name || 'CO').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {company.name || 'Not Configured'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {sites.length} site{sites.length === 1 ? '' : 's'} registered
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 bg-slate-950 text-slate-200 flex flex-col p-4 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display font-bold text-white">PayLedger</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-68 print:pl-0 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="no-print lg:hidden h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display font-bold text-sm text-slate-900">PayLedger</span>
          <div className="w-9" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0 max-w-[1440px] print:max-w-none w-full mx-auto">
          {loading ? (
            <div className="flex items-center justify-center h-64 text-sm text-slate-500">
              Loading PayLedger workspace...
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardPage
                  company={company}
                  sites={sites}
                  batches={batches}
                  onNavigate={setActiveTab}
                  onSelectBatch={(id) => {
                    setSelectedBatchId(id);
                    setActiveTab('slips');
                  }}
                  onSeedDemo={handleSeedDemo}
                  seeding={seeding}
                />
              )}

              {activeTab === 'company' && (
                <CompanyPage
                  company={company}
                  onUpdated={setCompany}
                  onNotify={notify}
                />
              )}

              {activeTab === 'sites' && (
                <SitesPage
                  sites={sites}
                  onSitesChange={setSites}
                  onImportForSite={(siteId) => {
                    setImportSiteId(siteId);
                    setActiveTab('import');
                  }}
                  onNotify={notify}
                />
              )}

              {activeTab === 'import' && (
                <ImportPayrollPage
                  company={company}
                  sites={sites}
                  initialSiteId={importSiteId}
                  onBatchCreated={handleBatchCreated}
                  onNotify={notify}
                />
              )}

              {activeTab === 'slips' && (
                <SlipsPage
                  company={company}
                  batches={batches}
                  selectedBatchId={selectedBatchId}
                  onSelectBatchId={setSelectedBatchId}
                  onBatchesUpdated={refreshBatches}
                  onGoImport={() => setActiveTab('import')}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
              toast.type === 'error'
                ? 'bg-rose-950 text-rose-50 border-rose-800'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
