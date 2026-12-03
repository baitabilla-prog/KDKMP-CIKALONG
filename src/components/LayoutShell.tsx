import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  Flame,
  KeyRound,
  LogOut,
  Menu,
  PackageCheck,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Sprout,
  Store,
  Target,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { ModuleKey, PrivilegedRole, Role } from '../types/erp';
import { canPerform, isPinProtectedRole, ROLE_PROFILES } from '../utils/rbac';
import { computeFinancialSummary, formatRupiah, getTodayIso } from '../utils/erpLogic';
import { useErp } from '../context/ErpContext';
import { PinManagerModal, PinPromptModal } from './PinModal';

interface LayoutShellProps {
  activeModule: ModuleKey;
  onSelectModule: (mod: ModuleKey) => void;
  children: React.ReactNode;
}

interface SubModuleNavItem {
  key: ModuleKey;
  label: string;
  icon: React.ReactNode;
}

interface ModuleGroup {
  id: string;
  title: string;
  items: SubModuleNavItem[];
}

export const MODULE_GROUPS: ModuleGroup[] = [
  {
    id: 'keuangan',
    title: 'Keuangan & Omzet',
    items: [
      {
        key: 'dashboard-overview',
        label: 'Ringkasan & Target',
        icon: <BarChart3 className="h-4 w-4" />,
      },
      {
        key: 'dashboard-expenses',
        label: 'Biaya Operasional',
        icon: <Receipt className="h-4 w-4" />,
      },
    ],
  },
  {
    id: 'penjualan',
    title: 'Penjualan & Subsidi',
    items: [
      {
        key: 'sales-pupuk',
        label: 'Pupuk Subsidi (iPubers)',
        icon: <Sprout className="h-4 w-4" />,
      },
      {
        key: 'sales-lpg',
        label: 'Gas LPG 3kg (MAP)',
        icon: <Flame className="h-4 w-4" />,
      },
      {
        key: 'sales-ritel',
        label: 'Kasir Ritel Manual',
        icon: <ShoppingBag className="h-4 w-4" />,
      },
      {
        key: 'sales-kasir',
        label: 'Omzet Kasir Harian',
        icon: <Calculator className="h-4 w-4" />,
      },
    ],
  },
  {
    id: 'gudang',
    title: 'Gudang & Inventori',
    items: [
      {
        key: 'inbound-entry',
        label: 'Catat Barang Datang',
        icon: <PackageCheck className="h-4 w-4" />,
      },
      {
        key: 'inbound-recap',
        label: 'Rekap Supplier & Masuk',
        icon: <Truck className="h-4 w-4" />,
      },
      {
        key: 'opname-weekly',
        label: 'Stok Opname Mingguan',
        icon: <ClipboardCheck className="h-4 w-4" />,
      },
    ],
  },
  {
    id: 'sdm',
    title: 'SDM & Fasilitas',
    items: [
      {
        key: 'hr-attendance',
        label: 'Absensi Harian Tim',
        icon: <Clock className="h-4 w-4" />,
      },
      {
        key: 'hr-calendar',
        label: 'Kalender Kerja Bulanan',
        icon: <Calendar className="h-4 w-4" />,
      },
      {
        key: 'hr-swap',
        label: 'Tukar Hari Libur',
        icon: <RefreshCw className="h-4 w-4" />,
      },
      {
        key: 'facility',
        label: 'Kerusakan Fasilitas',
        icon: <Wrench className="h-4 w-4" />,
      },
    ],
  },
  {
    id: 'laporan',
    title: 'Laporan Eksekutif',
    items: [
      {
        key: 'report',
        label: 'Resume Bulanan (PDF)',
        icon: <FileSpreadsheet className="h-4 w-4" />,
      },
    ],
  },
];

const ROLE_LIST: Role[] = ['karyawan', 'manajer', 'pengurus', 'pengawas'];

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeModule,
  onSelectModule,
  children,
}) => {
  const { state, attemptLoginAsRole, logout, resetSeedData } = useErp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [pendingPinRole, setPendingPinRole] = useState<PrivilegedRole | null>(null);
  const [pinManagerOpen, setPinManagerOpen] = useState(false);

  const activeRole = state.activeRole ?? 'karyawan';
  const profile = ROLE_PROFILES[activeRole];
  const canManagePins = canPerform(activeRole, 'manage_role_pins');
  const canEditTargets = canPerform(activeRole, 'edit_targets');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeModule]);

  const todayStr = getTodayIso();
  const monthPrefix = todayStr.slice(0, 7);

  const todaySummary = useMemo(
    () => computeFinancialSummary(state, todayStr, monthPrefix),
    [state, todayStr, monthPrefix]
  );

  const isCustomTodayTarget = Boolean(
    state.targetConfig.dailyTargets && state.targetConfig.dailyTargets[todayStr]
  );

  const handleRoleChangeRequest = (nextRole: Role) => {
    if (nextRole === activeRole) return;
    if (isPinProtectedRole(nextRole)) {
      setPendingPinRole(nextRole);
      return;
    }
    attemptLoginAsRole(nextRole);
  };

  const activeMeta = useMemo(() => {
    for (const grp of MODULE_GROUPS) {
      const found = grp.items.find((it) => it.key === activeModule);
      if (found) return { groupTitle: grp.title, item: found };
    }
    return { groupTitle: MODULE_GROUPS[0].title, item: MODULE_GROUPS[0].items[0] };
  }, [activeModule]);

  const filteredGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return MODULE_GROUPS;
    return MODULE_GROUPS.map((grp) => ({
      ...grp,
      items: grp.items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) || grp.title.toLowerCase().includes(q)
      ),
    })).filter((grp) => grp.items.length > 0);
  }, [navSearch]);

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderSidebarNav = (onAfterClick?: () => void) => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Brand Lockup */}
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white">
            <Store className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold tracking-wider text-red-400">
              MERAH PUTIH
            </div>
            <div className="truncate text-sm font-bold text-white leading-tight">
              KDKMP Cikalong
            </div>
          </div>
        </div>

        {/* Quick Sub-module Finder */}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            aria-label="Cari Sub-Modul"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Cari modul atau fitur..."
            className="w-full rounded-md border border-slate-700 bg-slate-800/90 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-red-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Grouped Sub-Modules */}
      <nav className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5" aria-label="Menu Sub-Modul">
        {filteredGroups.map((group) => {
          const isCollapsed = collapsedGroups[group.id] && !navSearch.trim();
          const hasActiveChild = group.items.some((i) => i.key === activeModule);
          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center justify-between px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase text-slate-400 hover:text-slate-200"
              >
                <span className={hasActiveChild ? 'text-slate-200' : ''}>{group.title}</span>
                {isCollapsed ? (
                  <ChevronRight className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = activeModule === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          onSelectModule(item.key);
                          onAfterClick?.();
                        }}
                        className={`flex min-h-[32px] w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap ${
                          isActive
                            ? 'bg-red-700 text-white shadow-xs'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <span className={isActive ? 'text-white' : 'text-slate-400'}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Role Footer */}
      <div className="border-t border-slate-800 bg-slate-950/50 px-3.5 py-3 space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] text-slate-400">Peran Aktif</div>
            <div className="text-xs font-semibold text-white truncate">{profile.title}</div>
          </div>
          <div className="max-w-[115px] text-right text-[11px] text-slate-400 truncate">
            {state.activeUserName}
          </div>
        </div>

        <div>
          <label
            htmlFor="sidebar-role-switcher"
            className="sr-only"
          >
            Ganti Role Cepat
          </label>
          <select
            id="sidebar-role-switcher"
            value={activeRole}
            onChange={(e) => handleRoleChangeRequest(e.target.value as Role)}
            className="w-full rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white focus:border-red-500 focus:outline-none"
          >
            {ROLE_LIST.map((r) => (
              <option key={r} value={r}>
                {ROLE_PROFILES[r].title} {isPinProtectedRole(r) ? '(PIN)' : '(Langsung)'}
              </option>
            ))}
          </select>
        </div>

        {canManagePins && (
          <button
            type="button"
            onClick={() => {
              setPinManagerOpen(true);
              onAfterClick?.();
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5 text-red-400" />
            Kelola PIN Privasi
          </button>
        )}

        <div className="flex items-center gap-2">
          {canEditTargets &&
            (confirmReset ? (
              <button
                type="button"
                onClick={() => {
                  resetSeedData();
                  setConfirmReset(false);
                }}
                className="flex-1 rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
              >
                Konfirmasi Hapus Semua
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Kosongkan Data
              </button>
            ))}
          <button
            type="button"
            onClick={logout}
            aria-label="Keluar ke Halaman Role"
            className={`inline-flex items-center justify-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 ${
              canEditTargets ? '' : 'flex-1'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );

  const hitTodayTarget = todaySummary.targetDiff >= 0;

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 print:min-h-0 print:bg-white">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {renderSidebarNav()}
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64 print:pl-0">
        {/* Clean Contextual Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka Menu Navigasi"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                {activeMeta.groupTitle}
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-bold text-slate-900 truncate">
                {activeMeta.item.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {profile.title} · {profile.isReadOnly ? 'Mode Audit (Read-Only)' : 'Akses Aktif'}
            </span>
            <select
              aria-label="Ganti Role Cepat Atas"
              value={activeRole}
              onChange={(e) => handleRoleChangeRequest(e.target.value as Role)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 lg:hidden"
            >
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>
                  {ROLE_PROFILES[r].title} {isPinProtectedRole(r) ? '(PIN)' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onSelectModule('report')}
              className={`hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeModule === 'report'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Resume Bulanan
            </button>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-50 flex w-72 max-w-[85vw] flex-col shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup Menu"
                className="absolute right-3 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
              {renderSidebarNav(() => setMobileMenuOpen(false))}
            </div>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 print:max-w-none print:p-0 print:m-0 print:space-y-0">
          {/* Global Highlight Banner: Daily Target Visible to All Employees */}
          <section
            aria-label="Highlight Target Omzet Hari Ini"
            className="no-print rounded-xl border border-slate-800 bg-slate-900 px-5 py-4 text-white shadow-sm"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white">
                  <Target className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold tracking-wider text-red-400 uppercase">
                      Target Omzet Hari Ini ({todayStr})
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      {todaySummary.targetHarian <= 0
                        ? 'Menunggu Pengaturan Manajer'
                        : isCustomTodayTarget
                        ? 'Target Khusus Tanggal Ini'
                        : 'Target Harian Standar'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="font-mono text-xl font-bold text-white tabular-nums sm:text-2xl">
                      {todaySummary.targetHarian > 0
                        ? formatRupiah(todaySummary.targetHarian)
                        : 'Belum Diatur'}
                    </span>
                    <span className="text-xs text-slate-300">
                      Tercapai:{' '}
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {formatRupiah(todaySummary.todayTotalOmzet)}
                      </span>{' '}
                      {todaySummary.targetHarian > 0 && (
                        <span
                          className={`ml-1 font-mono font-bold ${
                            hitTodayTarget ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          ({todaySummary.targetProgressPct}%)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:min-w-[340px]">
                <div className="flex-1 space-y-1.5">
                  {todaySummary.targetHarian > 0 ? (
                    <>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">
                          {hitTodayTarget ? 'Target terlampaui' : 'Kurang untuk capai target'}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            hitTodayTarget ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {hitTodayTarget
                            ? `+${formatRupiah(todaySummary.targetDiff)}`
                            : `-${formatRupiah(Math.abs(todaySummary.targetDiff))}`}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-800">
                        <div
                          className={`h-full transition-all ${
                            hitTodayTarget ? 'bg-emerald-500' : 'bg-red-600'
                          }`}
                          style={{ width: `${todaySummary.targetProgressPct}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400">
                      Manajer belum menetapkan target omzet hari ini.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectModule('dashboard-overview')}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
                >
                  {canEditTargets ? 'Atur Target' : 'Detail Target'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>

          {children}
        </main>
      </div>

      <PinPromptModal
        targetRole={pendingPinRole}
        rolePins={state.rolePins}
        onClose={() => setPendingPinRole(null)}
        onVerifyAndLogin={(pin) => {
          if (!pendingPinRole) return { ok: false, error: 'Peran tidak valid.' };
          const res = attemptLoginAsRole(pendingPinRole, { pin });
          if (res.ok) {
            setPendingPinRole(null);
          }
          return res;
        }}
      />

      <PinManagerModal
        isOpen={pinManagerOpen}
        onClose={() => setPinManagerOpen(false)}
      />
    </div>
  );
};

