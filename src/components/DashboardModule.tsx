import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Receipt,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ExpenseCategory, ModuleKey } from '../types/erp';
import { useErp } from '../context/ErpContext';
import {
  computeFinancialSummary,
  computeMonthlyResume,
  exportToCsv,
  exportToJson,
  formatRupiah,
  getDailyTargetForDate,
  getTodayIso,
} from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';
import { PhotoUploadField } from './PhotoUploadField';

interface DashboardModuleProps {
  subModule: 'overview' | 'expenses';
  onNavigate: (mod: ModuleKey) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Pembelian Plastik/Kemasan',
  'Print/ATK',
  'Konsumsi',
  'Transportasi/Bongkar Muat',
  'Listrik/Air',
  'Lain-lain',
];

export const DashboardModule: React.FC<DashboardModuleProps> = ({ subModule, onNavigate }) => {
  const {
    state,
    updateTargetConfig,
    setDailyTargetForDate,
    removeDailyTargetForDate,
    addExpense,
  } = useErp();
  const role = state.activeRole;

  const todayStr = getTodayIso();
  const now = new Date();
  const monthPrefix = todayStr.slice(0, 7);

  const summary = useMemo(
    () => computeFinancialSummary(state, todayStr, monthPrefix),
    [state, todayStr, monthPrefix]
  );

  const monthlyResume = useMemo(
    () => computeMonthlyResume(state, now.getFullYear(), now.getMonth() + 1),
    [state, now]
  );

  const canEditTarget = canPerform(role, 'edit_targets');
  const canCreateExpense = canPerform(role, 'create_expense');
  const canViewNetProfit = canPerform(role, 'view_net_profit');

  const [editingTarget, setEditingTarget] = useState(false);
  const [targetHarianInput, setTargetHarianInput] = useState(
    String(state.targetConfig.targetHarian)
  );
  const [targetBulananInput, setTargetBulananInput] = useState(
    String(state.targetConfig.targetBulanan)
  );
  const [customDateInput, setCustomDateInput] = useState(todayStr);
  const [customDateNominal, setCustomDateNominal] = useState(
    String(getDailyTargetForDate(state.targetConfig, todayStr))
  );
  const [targetNotice, setTargetNotice] = useState('');

  // Expense form state
  const [expTanggal, setExpTanggal] = useState(todayStr);
  const [expKategori, setExpKategori] = useState<ExpenseCategory>('Pembelian Plastik/Kemasan');
  const [expDeskripsi, setExpDeskripsi] = useState('');
  const [expNominal, setExpNominal] = useState('');
  const [expPj, setExpPj] = useState(state.activeUserName || '');
  const [expFoto, setExpFoto] = useState('');
  const [expError, setExpError] = useState('');
  const [expSuccess, setExpSuccess] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('semua');
  const [previewPhoto, setPreviewPhoto] = useState<string>('');

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const harian = Number(targetHarianInput);
    const bulanan = Number(targetBulananInput);
    if (!Number.isFinite(harian) || harian <= 0 || !Number.isFinite(bulanan) || bulanan <= 0) {
      return;
    }
    updateTargetConfig({ targetHarian: harian, targetBulanan: bulanan });
    setTargetNotice('Target standar harian & bulanan berhasil diperbarui.');
  };

  const handleSaveDailyDateTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const nominal = Number(customDateNominal);
    if (!customDateInput || !Number.isFinite(nominal) || nominal <= 0) {
      return;
    }
    setDailyTargetForDate(customDateInput, nominal);
    setTargetNotice(
      `Target khusus tanggal ${customDateInput} ditetapkan sebesar ${formatRupiah(nominal)}.`
    );
  };

  const customDailyEntries = useMemo(() => {
    const entries = Object.entries(state.targetConfig.dailyTargets ?? {}) as Array<
      [string, number]
    >;
    return entries.sort(([a], [b]) => b.localeCompare(a));
  }, [state.targetConfig.dailyTargets]);

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setExpError('');
    setExpSuccess('');

    const nominal = Number(expNominal);
    if (!expDeskripsi.trim()) {
      setExpError('Deskripsi pengeluaran wajib diisi.');
      return;
    }
    if (!Number.isFinite(nominal) || nominal <= 0) {
      setExpError('Nominal biaya harus lebih dari Rp 0.');
      return;
    }
    if (!expPj.trim()) {
      setExpError('Penanggung jawab pengeluaran wajib diisi.');
      return;
    }

    addExpense({
      tanggal: expTanggal,
      kategori: expKategori,
      deskripsi: expDeskripsi.trim(),
      nominal: Math.round(nominal),
      penanggungJawab: expPj.trim(),
      buktiFoto: expFoto,
    });

    setExpDeskripsi('');
    setExpNominal('');
    setExpFoto('');
    setExpSuccess('Biaya operasional berhasil dicatat ke buku kas.');
  };

  const filteredExpenses = useMemo(() => {
    if (filterCategory === 'semua') return state.expenses;
    return state.expenses.filter((e) => e.kategori === filterCategory);
  }, [state.expenses, filterCategory]);

  const last7DaysChart = useMemo(() => {
    const days: Array<{ date: string; label: string; total: number; target: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = getTodayIso(d);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const p = state.fertilizerSales
        .filter((s) => s.tanggal === iso)
        .reduce((a, b) => a + b.totalTagihan, 0);
      const g = state.lpgSales
        .filter((s) => s.tanggal === iso)
        .reduce((a, b) => a + b.total, 0);
      const r = state.retailSales
        .filter((s) => s.tanggal === iso)
        .reduce((a, b) => a + b.total, 0);
      const k = (state.cashierClosings ?? [])
        .filter((c) => c.tanggal === iso && c.masukkanKeOmzet)
        .reduce((a, b) => a + b.omzetHarian, 0);
      const target = getDailyTargetForDate(state.targetConfig, iso);
      days.push({ date: iso, label, total: p + g + r + k, target });
    }
    return days;
  }, [
    state.fertilizerSales,
    state.lpgSales,
    state.retailSales,
    state.cashierClosings,
    state.targetConfig,
  ]);

  const maxChartVal = Math.max(
    summary.targetHarian,
    ...last7DaysChart.map((d) => Math.max(d.total, d.target)),
    1
  );

  // Category shares for visual segmented bar
  const hasTodayOmzet = summary.todayTotalOmzet > 0;
  const pctPupuk = hasTodayOmzet
    ? Math.round((summary.todayOmzetPupuk / summary.todayTotalOmzet) * 100)
    : 0;
  const pctGas = hasTodayOmzet
    ? Math.round((summary.todayOmzetGas / summary.todayTotalOmzet) * 100)
    : 0;
  const hasTodayKasir = summary.todayOmzetKasir > 0;
  const pctRitel = hasTodayOmzet
    ? hasTodayKasir
      ? Math.round((summary.todayOmzetRitel / summary.todayTotalOmzet) * 100)
      : Math.max(0, 100 - pctPupuk - pctGas)
    : 0;
  const pctKasir =
    hasTodayOmzet && hasTodayKasir
      ? Math.max(0, 100 - pctPupuk - pctGas - pctRitel)
      : 0;

  return (
    <div className="space-y-6">
      {/* Sub-module Header + Switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {subModule === 'overview'
              ? 'Ringkasan Keuangan & Target Omzet'
              : 'Pencatatan Biaya Operasional'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {subModule === 'overview'
              ? `Pantauan performa omzet harian (${todayStr}), pencapaian target, dan saldo kas koperasi.`
              : 'Kelola seluruh pengeluaran operasional harian lengkap dengan bukti nota/struk.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg bg-slate-200/80 p-1">
            <button
              type="button"
              onClick={() => onNavigate('dashboard-overview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subModule === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Ringkasan &amp; Target
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard-expenses')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subModule === 'expenses'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Biaya Operasional
            </button>
          </div>

          {canPerform(role, 'create_sale') && subModule === 'overview' && (
            <button
              type="button"
              onClick={() => onNavigate('sales-pupuk')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Input Penjualan
            </button>
          )}
        </div>
      </div>

      {/* ================================================= */}
      {/* SUB-MODUL 1: RINGKASAN & TARGET OMZET             */}
      {/* ================================================= */}
      {subModule === 'overview' && (
        <div className="space-y-6">
          {/* Target Editor Toggle Bar */}
          {canEditTarget && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5 text-sm">
                <Target className="h-4 w-4 text-red-700" />
                <span className="font-semibold text-slate-800">
                  Pengaturan Target Omzet:
                </span>
                <span className="font-mono text-slate-700">
                  Hari Ini{' '}
                  {summary.targetHarian > 0 ? formatRupiah(summary.targetHarian) : 'Belum Diatur'} ·
                  Standar{' '}
                  {state.targetConfig.targetHarian > 0
                    ? formatRupiah(state.targetConfig.targetHarian)
                    : 'Rp 0'}{' '}
                  · Bulanan{' '}
                  {state.targetConfig.targetBulanan > 0
                    ? formatRupiah(state.targetConfig.targetBulanan)
                    : 'Rp 0'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTargetHarianInput(String(state.targetConfig.targetHarian));
                  setTargetBulananInput(String(state.targetConfig.targetBulanan));
                  setCustomDateInput(todayStr);
                  setCustomDateNominal(String(getDailyTargetForDate(state.targetConfig, todayStr)));
                  setTargetNotice('');
                  setEditingTarget((v) => !v);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {editingTarget ? 'Tutup Pengaturan' : 'Atur Target Per Hari & Bulanan'}
              </button>
            </div>
          )}

          {editingTarget && canEditTarget && (
            <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              {targetNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{targetNotice}</span>
                </div>
              )}

              {/* Per-Date Daily Target Form */}
              <form
                onSubmit={handleSaveDailyDateTarget}
                className="space-y-3 border-b border-slate-100 pb-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Calendar className="h-4 w-4 text-red-700" />
                      Atur Target Khusus Per Hari (Tanggal Tertentu)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Target tanggal hari ini langsung disorot di bagian atas layar seluruh karyawan.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label
                      htmlFor="custom-target-date"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Pilih Tanggal
                    </label>
                    <input
                      id="custom-target-date"
                      type="date"
                      value={customDateInput}
                      onChange={(e) => {
                        const dt = e.target.value;
                        setCustomDateInput(dt);
                        if (dt) {
                          setCustomDateNominal(
                            String(getDailyTargetForDate(state.targetConfig, dt))
                          );
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="custom-target-nominal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nominal Target Tanggal Ini (Rp)
                    </label>
                    <input
                      id="custom-target-nominal"
                      type="number"
                      min={1}
                      step={1}
                      value={customDateNominal}
                      onChange={(e) => setCustomDateNominal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] flex-1 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                    >
                      Simpan Target Tanggal
                    </button>
                  </div>
                </div>

                {customDailyEntries.length > 0 && (
                  <div className="pt-2">
                    <div className="text-[11px] font-semibold text-slate-600 mb-2">
                      Daftar Target Per Tanggal Aktif:
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {customDailyEntries.map(([dateKey, nom]) => (
                        <div
                          key={dateKey}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                            dateKey === todayStr
                              ? 'border-red-200 bg-red-50/70'
                              : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800">
                              <span>{dateKey}</span>
                              {dateKey === todayStr && (
                                <span className="rounded-md bg-red-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  Hari Ini
                                </span>
                              )}
                            </div>
                            <div className="font-mono font-bold text-slate-900 tabular-nums">
                              {formatRupiah(nom)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDailyTargetForDate(dateKey)}
                            aria-label={`Hapus target khusus ${dateKey}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-red-100 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </form>

              {/* Default Daily & Monthly Target Form */}
              <form onSubmit={handleSaveTargets} className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Target Standar Harian &amp; Bulanan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Berlaku otomatis untuk tanggal yang tidak memiliki pengaturan target khusus.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label
                      htmlFor="target-harian-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Target Standar Harian (Rp)
                    </label>
                    <input
                      id="target-harian-input"
                      type="number"
                      min={1}
                      step={1}
                      value={targetHarianInput}
                      onChange={(e) => setTargetHarianInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="target-bulanan-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Target Omzet Bulanan (Rp)
                    </label>
                    <input
                      id="target-bulanan-input"
                      type="number"
                      min={1}
                      step={1}
                      value={targetBulananInput}
                      onChange={(e) => setTargetBulananInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] flex-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Simpan Standar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTarget(false)}
                      className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* 4 Visual KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Omzet Hari Ini</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-700">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(summary.todayTotalOmzet)}
              </div>
              <div className="mt-2 text-xs text-slate-600">
                Kas Riil Masuk:{' '}
                <span className="font-mono font-semibold text-emerald-700">
                  {formatRupiah(summary.todayKasRiilMasuk)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Target Hari Ini (
                  {summary.targetHarian > 0 ? formatRupiah(summary.targetHarian) : 'Belum Diatur'})
                </span>
                <span className="font-mono text-xs font-bold text-slate-700">
                  {summary.targetHarian > 0 ? `${summary.targetProgressPct}%` : '-'}
                </span>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {summary.targetHarian <= 0
                  ? 'Belum Diatur'
                  : summary.targetDiff >= 0
                  ? `+${formatRupiah(summary.targetDiff)}`
                  : `-${formatRupiah(Math.abs(summary.targetDiff))}`}
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                <div
                  className={`h-full transition-all ${
                    summary.targetHarian > 0 && summary.targetDiff >= 0
                      ? 'bg-emerald-600'
                      : 'bg-red-700'
                  }`}
                  style={{ width: `${summary.targetProgressPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                {summary.targetHarian <= 0
                  ? 'Manajer belum menetapkan target omzet'
                  : summary.targetDiff >= 0
                  ? 'Target harian terlampaui'
                  : 'Menuju target harian'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Omzet Bulan Berjalan</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(summary.monthTotalOmzet)}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Biaya Operasional:{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {formatRupiah(summary.monthTotalExpenses)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Piutang DP Pupuk</span>
                <span className="font-mono text-xs font-semibold text-amber-700">
                  {summary.unpaidDpCount} nota
                </span>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {formatRupiah(summary.totalPiutangDp)}
              </div>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('sales-pupuk')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                >
                  Kelola Pelunasan DP
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Analytics Row: Category Proportion + 7-Day SVG Chart */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900">
                Komposisi Omzet Hari Ini
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Proporsi pendapatan dari tiap unit usaha koperasi
              </p>

              {/* Visual Stacked Composition Bar */}
              <div className="mt-5 flex h-3 w-full overflow-hidden rounded-sm bg-slate-100">
                <div
                  className="bg-emerald-600"
                  style={{ width: `${pctPupuk}%` }}
                  title={`Pupuk Subsidi: ${pctPupuk}%`}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: `${pctGas}%` }}
                  title={`Gas LPG 3kg: ${pctGas}%`}
                />
                <div
                  className="bg-red-700"
                  style={{ width: `${pctRitel}%` }}
                  title={`Ritel Manual: ${pctRitel}%`}
                />
                <div
                  className="bg-indigo-600"
                  style={{ width: `${pctKasir}%` }}
                  title={`Omzet Kasir Harian: ${pctKasir}%`}
                />
              </div>

              <dl className="mt-5 divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                    <span>Pupuk Subsidi (iPubers)</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(summary.todayOmzetPupuk)}{' '}
                    <span className="text-xs font-normal text-slate-400">({pctPupuk}%)</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
                    <span>Gas LPG 3kg (MAP)</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(summary.todayOmzetGas)}{' '}
                    <span className="text-xs font-normal text-slate-400">({pctGas}%)</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-xs bg-red-700" />
                    <span>Ritel Manual (Non-POS)</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(summary.todayOmzetRitel)}{' '}
                    <span className="text-xs font-normal text-slate-400">({pctRitel}%)</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" />
                    <span>Omzet Kasir Harian</span>
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(summary.todayOmzetKasir)}{' '}
                    <span className="text-xs font-normal text-slate-400">({pctKasir}%)</span>
                  </dd>
                </div>
              </dl>

              {canViewNetProfit ? (
                <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Saldo Bersih Operasional Bulan Ini</span>
                    <span>Kas Riil − Biaya − Rugi Opname</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                    {formatRupiah(monthlyResume.saldoBersihOperasional)}
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                  Saldo bersih keseluruhan koperasi hanya tersedia bagi Manajer, Pengurus, dan Pengawas.
                </div>
              )}
            </section>

            {/* SVG Bar Chart */}
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Tren Omzet 7 Hari Terakhir
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Perbandingan omzet tiap hari terhadap target hariannya (Hari ini:{' '}
                    {summary.targetHarian > 0 ? formatRupiah(summary.targetHarian) : 'Belum diatur'})
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-slate-800" />
                    Di Bawah Target
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                    Capai Target
                  </span>
                </div>
              </div>

              <div className="mt-6">
                <svg
                  viewBox="0 0 640 220"
                  className="h-56 w-full overflow-visible"
                  role="img"
                  aria-label="Grafik omzet 7 hari terakhir"
                >
                  {/* Grid lines */}
                  {[0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 180 - ratio * 150;
                    return (
                      <line
                        key={ratio}
                        x1="20"
                        y1={y}
                        x2="620"
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Bars + per-day target markers */}
                  {last7DaysChart.map((d, idx) => {
                    const slotWidth = 600 / 7;
                    const barWidth = 42;
                    const x = 20 + idx * slotWidth + (slotWidth - barWidth) / 2;
                    const barHeight = Math.max(4, (d.total / maxChartVal) * 150);
                    const y = 180 - barHeight;
                    const dayTargetY = 180 - Math.min(1, d.target / maxChartVal) * 150;
                    const hitTarget = d.target > 0 && d.total >= d.target;
                    return (
                      <g key={d.date}>
                        <title>
                          {d.date}: Omzet {formatRupiah(d.total)} / Target{' '}
                          {d.target > 0 ? formatRupiah(d.target) : 'Belum diatur'}
                        </title>
                        <rect
                          x={x}
                          y={y}
                          width={barWidth}
                          height={barHeight}
                          rx="6"
                          fill={hitTarget ? '#059669' : '#1E293B'}
                        />
                        {d.target > 0 && (
                          <line
                            x1={x - 5}
                            y1={dayTargetY}
                            x2={x + barWidth + 5}
                            y2={dayTargetY}
                            stroke="#B91C1C"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                        )}
                        <text
                          x={x + barWidth / 2}
                          y={y - 7}
                          textAnchor="middle"
                          className="fill-slate-600 font-mono text-[10px] font-medium"
                        >
                          {d.total > 0 ? `${Math.round(d.total / 1000)}rb` : '0'}
                        </text>
                        <text
                          x={x + barWidth / 2}
                          y={202}
                          textAnchor="middle"
                          className="fill-slate-500 font-mono text-[11px]"
                        >
                          {d.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </section>
          </div>

          {/* Quick Jump Sub-Module Cards */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('sales-pupuk')}
              className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-colors hover:border-red-700"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">Kasir Pupuk iPubers</div>
                <div className="mt-0.5 text-xs text-slate-500">Penebusan &amp; Pelunasan DP</div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sales-lpg')}
              className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-colors hover:border-red-700"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">Gas LPG 3kg (MAP)</div>
                <div className="mt-0.5 text-xs text-slate-500">Portal Web MAP &amp; Rekap</div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('opname-weekly')}
              className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-colors hover:border-red-700"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">Stok Opname Mingguan</div>
                <div className="mt-0.5 text-xs text-slate-500">Audit Fisik &amp; Selisih</div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-colors hover:border-red-700"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">Resume Bulanan</div>
                <div className="mt-0.5 text-xs text-slate-500">Laporan Eksekutif PDF</div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
          </section>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-MODUL 2: BIAYA OPERASIONAL                    */}
      {/* ================================================= */}
      {subModule === 'expenses' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canCreateExpense && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Receipt className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-bold text-slate-900">Catat Biaya Operasional</h2>
              </div>

              <form onSubmit={handleSubmitExpense} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="exp-tanggal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Tanggal
                    </label>
                    <input
                      id="exp-tanggal"
                      type="date"
                      value={expTanggal}
                      onChange={(e) => setExpTanggal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="exp-kategori"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Kategori Biaya
                    </label>
                    <select
                      id="exp-kategori"
                      value={expKategori}
                      onChange={(e) => setExpKategori(e.target.value as ExpenseCategory)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="exp-deskripsi"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Deskripsi Pengeluaran
                  </label>
                  <input
                    id="exp-deskripsi"
                    type="text"
                    value={expDeskripsi}
                    onChange={(e) => setExpDeskripsi(e.target.value)}
                    placeholder="Contoh: Pembelian plastik kemasan & tali rafia"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="exp-nominal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nominal (Rp)
                    </label>
                    <input
                      id="exp-nominal"
                      type="number"
                      min={1}
                      step={1}
                      value={expNominal}
                      onChange={(e) => setExpNominal(e.target.value)}
                      placeholder="50000"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="exp-pj" className="block text-xs font-semibold text-slate-700">
                      Penanggung Jawab
                    </label>
                    <input
                      id="exp-pj"
                      type="text"
                      value={expPj}
                      onChange={(e) => setExpPj(e.target.value)}
                      placeholder="Nama staf"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <PhotoUploadField
                  label="Upload Bukti Nota / Struk (Opsional)"
                  value={expFoto}
                  onChange={setExpFoto}
                  helperText="Format JPG/PNG atau ambil foto nota langsung"
                />

                {expError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{expError}</span>
                  </div>
                )}
                {expSuccess && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{expSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                >
                  Simpan Pengeluaran
                </button>
              </form>
            </section>
          )}

          <section
            className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
              canCreateExpense ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Riwayat Biaya Operasional
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Total tercatat:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {formatRupiah(filteredExpenses.reduce((a, b) => a + b.nominal, 0))}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Filter Kategori Biaya"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="h-9 max-w-[170px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="semua">Semua Kategori</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    exportToCsv(
                      `biaya-operasional-kdkmp-${monthPrefix}.csv`,
                      ['ID', 'Tanggal', 'Kategori', 'Deskripsi', 'Nominal (Rp)', 'Penanggung Jawab'],
                      filteredExpenses.map((e) => [
                        e.id,
                        e.tanggal,
                        e.kategori,
                        e.deskripsi,
                        e.nominal,
                        e.penanggungJawab,
                      ])
                    )
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportToJson(`biaya-operasional-kdkmp-${monthPrefix}.json`, filteredExpenses)
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Tanggal</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Deskripsi</th>
                    <th className="py-2.5 px-3">Penanggung Jawab</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                    <th className="py-2.5 pl-3 text-right">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        Belum ada biaya operasional tercatat.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {item.tanggal}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold text-slate-800">
                          {item.kategori}
                        </td>
                        <td className="py-3 px-3 text-sm text-slate-700">{item.deskripsi}</td>
                        <td className="py-3 px-3 text-xs text-slate-600">{item.penanggungJawab}</td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.nominal)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {item.buktiFoto ? (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto(item.buktiFoto)}
                              className="text-xs font-semibold text-red-700 hover:underline"
                            >
                              Lihat Nota
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setPreviewPhoto('')}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">Bukti Nota / Struk</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto('')}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
            <img
              src={previewPhoto}
              alt="Bukti Nota Pengeluaran"
              referrerPolicy="no-referrer"
              className="max-h-[70vh] w-full bg-slate-100 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
