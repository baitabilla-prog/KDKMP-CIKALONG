import React, { useMemo, useState } from 'react';
import { Download, Printer, Store } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  computeMonthlyChartMetrics,
  computeMonthlyResume,
  exportToCsv,
  exportToJson,
  formatRupiah,
  getTodayIso,
} from '../utils/erpLogic';
import { canPerform, ROLE_PROFILES } from '../utils/rbac';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatCompactRupiah(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(val);
}

export const MonthlyReportModule: React.FC = () => {
  const { state } = useErp();
  const role = state.activeRole ?? 'karyawan';
  const canViewFinancialDetails = canPerform(role, 'view_net_profit');

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const report = useMemo(
    () => computeMonthlyResume(state, selectedYear, selectedMonth),
    [state, selectedYear, selectedMonth]
  );

  const chartMetrics = useMemo(
    () => computeMonthlyChartMetrics(report, state.targetConfig.targetBulanan),
    [report, state.targetConfig.targetBulanan]
  );

  const periodeText = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
  const printedDateIso = getTodayIso();
  const docNumber = `KDKMP-CKL/LAP/${report.monthPrefix}`;

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    exportToCsv(
      `resume-bulanan-kdkmp-${report.monthPrefix}.csv`,
      ['Bagian', 'Indikator', 'Nilai'],
      [
        ['Keuangan', 'Omzet Pupuk Subsidi', report.omzetPupuk],
        ['Keuangan', 'Omzet Gas LPG 3kg', report.omzetGas],
        ['Keuangan', 'Omzet Ritel Manual Non-POS', report.omzetRitel],
        ['Keuangan', 'Omzet Kasir Harian', report.omzetKasir],
        ['Keuangan', 'Total Omzet Gabungan', report.totalOmzet],
        ['Keuangan', 'Total Penerimaan Kas Riil', report.kasRiilMasuk],
        ['Keuangan', 'Piutang DP Pupuk Belum Lunas', report.piutangDpPupuk],
        ['Keuangan', 'Total Biaya Operasional', report.totalBiayaOperasional],
        ['Keuangan', 'Total Kerugian Stok Opname', report.kerugianOpname],
        ['Keuangan', 'Saldo Bersih Operasional', report.saldoBersihOperasional],
        ['Subsidi', 'Pupuk Tersalurkan (Sak)', report.pupukTotalSak],
        ['Subsidi', 'Transaksi Pupuk Lunas', report.pupukLunasCount],
        ['Subsidi', 'Transaksi Pupuk DP', report.pupukDpCount],
        ['Subsidi', 'Transaksi Pupuk Atas Nama', report.pupukPerwakilanCount],
        ['Subsidi', 'Gas LPG 3kg Tersalurkan (Tabung)', report.gasTotalTabung],
        ['SDM', 'Persentase Kehadiran (%)', report.attendanceSummary.persentaseKehadiran],
        ['SDM', 'Ganti Libur Disetujui', report.swapsApprovedCount],
        ['Fasilitas', 'Total Laporan Kerusakan', report.facilitySummary.total],
      ]
    );
  };

  const unitRows = [
    {
      label: 'Pupuk Subsidi (iPubers)',
      value: report.omzetPupuk,
      pct: chartMetrics.pctPupuk,
      barColor: 'bg-emerald-600',
      dotColor: 'bg-emerald-600',
    },
    {
      label: 'Gas LPG 3kg (MAP)',
      value: report.omzetGas,
      pct: chartMetrics.pctGas,
      barColor: 'bg-amber-500',
      dotColor: 'bg-amber-500',
    },
    {
      label: 'Ritel Manual (Non-POS)',
      value: report.omzetRitel,
      pct: chartMetrics.pctRitel,
      barColor: 'bg-red-700',
      dotColor: 'bg-red-700',
    },
    {
      label: 'Omzet Kasir Harian',
      value: report.omzetKasir,
      pct: chartMetrics.pctKasir,
      barColor: 'bg-indigo-600',
      dotColor: 'bg-indigo-600',
    },
  ];

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Filter & Action Toolbar (hidden on print) */}
      <div className="no-print flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Laporan Resume Bulanan (Executive Report)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Konsolidasi menyeluruh keuangan, kepatuhan subsidi, gudang &amp; stok opname, serta SDM koperasi — siap cetak A4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap shrink-0">
          <select
            aria-label="Filter Bulan Laporan"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Tahun Laporan"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium"
          >
            <option value={now.getFullYear() - 1}>{now.getFullYear() - 1}</option>
            <option value={now.getFullYear()}>{now.getFullYear()}</option>
            <option value={now.getFullYear() + 1}>{now.getFullYear() + 1}</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => exportToJson(`resume-bulanan-kdkmp-${report.monthPrefix}.json`, report)}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak A4 / Simpan PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Executive Document */}
      <article
        aria-label="Dokumen Laporan Resume Bulanan A4"
        className="print-container rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6 print:space-y-4"
      >
        {/* Formal Kop Surat / Executive Letterhead Header */}
        <header className="print-break-inside-avoid border-b-2 border-slate-900 pb-4 print:pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:flex-row print:items-start print:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white print:h-10 print:w-10">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider text-red-700 uppercase">
                  KOPERASI DESA MERAH PUTIH (KDKMP) DESA CIKALONG
                </div>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl print:text-[15pt]">
                  Laporan Resume Operasional &amp; Keuangan Bulanan
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 print:text-[8.5pt]">
                  Unit Usaha Ritel Terpadu, Penyaluran Pupuk Bersubsidi (iPubers) &amp; Gas LPG 3kg (MAP)
                </p>
              </div>
            </div>

            <div className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 sm:min-w-[260px] print:min-w-[250px] print:text-[8.5pt]">
              <div className="flex justify-between gap-4 whitespace-nowrap">
                <span className="text-slate-500">No. Dokumen</span>
                <span className="font-mono font-semibold text-slate-900">{docNumber}</span>
              </div>
              <div className="mt-0.5 flex justify-between gap-4 whitespace-nowrap">
                <span className="text-slate-500">Periode</span>
                <span className="font-semibold text-slate-900">{periodeText}</span>
              </div>
              <div className="mt-0.5 flex justify-between gap-4 whitespace-nowrap">
                <span className="text-slate-500">Tanggal Cetak</span>
                <span className="font-mono text-slate-800">{printedDateIso}</span>
              </div>
              <div className="mt-0.5 flex justify-between gap-4 whitespace-nowrap">
                <span className="text-slate-500">Dicetak Oleh</span>
                <span className="font-medium text-slate-900 truncate max-w-[140px]">
                  {state.activeUserName || ROLE_PROFILES[role].title}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* 1. RINGKASAN KEUANGAN */}
        <section className="print-break-inside-avoid space-y-3 print:space-y-2.5">
          <h3 className="border-b border-slate-200 pb-1.5 text-sm font-bold tracking-wide text-slate-900 uppercase print:text-[10pt]">
            01. Ringkasan Keuangan &amp; Arus Kas Bulanan
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 print:gap-2">
            <div className="rounded-md border border-slate-200 p-3.5 print:p-2.5">
              <div className="text-[11px] font-medium text-slate-500 print:text-[8pt]">
                Total Omzet Gabungan
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums print:text-[11.5pt]">
                {formatRupiah(report.totalOmzet)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 print:text-[7.5pt]">
                <div>Pupuk: {formatRupiah(report.omzetPupuk)}</div>
                <div>Gas 3kg: {formatRupiah(report.omzetGas)}</div>
                <div>Ritel: {formatRupiah(report.omzetRitel)}</div>
                <div>Kasir Harian: {formatRupiah(report.omzetKasir)}</div>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3.5 print:p-2.5">
              <div className="text-[11px] font-medium text-slate-500 print:text-[8pt]">
                Kas Riil Masuk vs Piutang DP
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums print:text-[11.5pt]">
                {formatRupiah(report.kasRiilMasuk)}
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-amber-700 print:text-[7.5pt]">
                Piutang DP: <span className="font-mono">{formatRupiah(report.piutangDpPupuk)}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 print:text-[7.5pt]">
                {report.pupukDpCount} nota belum lunas
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3.5 print:p-2.5">
              <div className="text-[11px] font-medium text-slate-500 print:text-[8pt]">
                Biaya &amp; Kerugian Opname
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-red-700 tabular-nums print:text-[11.5pt]">
                {formatRupiah(report.totalBiayaOperasional + report.kerugianOpname)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 print:text-[7.5pt]">
                <div>Biaya Ops: {formatRupiah(report.totalBiayaOperasional)}</div>
                <div>Rugi Opname: {formatRupiah(report.kerugianOpname)}</div>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 print:p-2.5">
              <div className="text-[11px] font-semibold text-slate-600 print:text-[8pt]">
                Saldo Bersih Operasional
              </div>
              {canViewFinancialDetails ? (
                <>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums print:text-[11.5pt] ${
                      report.saldoBersihOperasional >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatRupiah(report.saldoBersihOperasional)}
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-500 print:text-[7.5pt]">
                    Kas Riil − Biaya − Rugi Opname
                  </div>
                </>
              ) : (
                <div className="mt-2 text-xs text-slate-500 print:text-[7.5pt]">
                  Khusus Manajer, Pengurus, &amp; Pengawas.
                </div>
              )}
            </div>
          </div>

          {/* Printable Charts Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2 print:gap-3">
            {/* Chart 1: Komposisi Unit Usaha */}
            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 print:text-[9pt]">
                    Komposisi Omzet Unit Usaha
                  </h4>
                  <p className="text-[11px] text-slate-500 print:text-[7.5pt]">
                    Distribusi pendapatan periode {periodeText}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-slate-700 print:text-[8pt]">
                  {formatRupiah(report.totalOmzet)}
                </span>
              </div>

              {/* Stacked Composition Bar */}
              <div className="mt-3 flex h-3 w-full overflow-hidden rounded-sm bg-slate-100">
                <div
                  className="bg-emerald-600"
                  style={{ width: `${chartMetrics.pctPupuk}%` }}
                  title={`Pupuk Subsidi: ${chartMetrics.pctPupuk}%`}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: `${chartMetrics.pctGas}%` }}
                  title={`Gas LPG 3kg: ${chartMetrics.pctGas}%`}
                />
                <div
                  className="bg-red-700"
                  style={{ width: `${chartMetrics.pctRitel}%` }}
                  title={`Ritel Manual: ${chartMetrics.pctRitel}%`}
                />
                <div
                  className="bg-indigo-600"
                  style={{ width: `${chartMetrics.pctKasir}%` }}
                  title={`Omzet Kasir Harian: ${chartMetrics.pctKasir}%`}
                />
              </div>

              <div className="mt-3 space-y-2.5 print:space-y-2">
                {unitRows.map((unit) => (
                  <div key={unit.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs print:text-[8pt]">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <span className={`h-2.5 w-2.5 rounded-xs ${unit.dotColor}`} />
                        <span>{unit.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(unit.value)}{' '}
                        <span className="font-normal text-slate-500">({unit.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-slate-100">
                      <div className={`h-full ${unit.barColor}`} style={{ width: `${unit.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chart 2: Grafik SVG Perbandingan Kinerja & Target */}
            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 print:text-[9pt]">
                    Grafik Kinerja Keuangan &amp; Target Bulanan
                  </h4>
                  <p className="text-[11px] text-slate-500 print:text-[7.5pt]">
                    {chartMetrics.targetBulanan > 0
                      ? `Target Bulanan: ${formatRupiah(chartMetrics.targetBulanan)} (Capaian ${chartMetrics.targetAchievementPct}%)`
                      : 'Target bulanan belum dikonfigurasi'}
                  </p>
                </div>
              </div>

              <div className="mt-2">
                <svg
                  viewBox="0 0 420 155"
                  className="h-auto w-full max-h-[165px] print:max-h-[145px]"
                  role="img"
                  aria-label="Grafik perbandingan target, omzet, kas riil, dan biaya bulanan"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 122 - ratio * 92;
                    return (
                      <line
                        key={ratio}
                        x1={18}
                        y1={y}
                        x2={404}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {chartMetrics.comparisonBars.map((bar, idx) => {
                    const slotWidth = 94;
                    const barWidth = 44;
                    const x = 28 + idx * slotWidth + (slotWidth - barWidth) / 2;
                    const barHeight =
                      bar.value > 0
                        ? Math.max(4, (bar.value / chartMetrics.maxBarValue) * 92)
                        : 2;
                    const y = 122 - barHeight;
                    const labelVal = bar.value > 0 ? formatCompactRupiah(bar.value) : '0';

                    return (
                      <g key={bar.key}>
                        <rect
                          x={x}
                          y={y}
                          width={barWidth}
                          height={barHeight}
                          rx={3}
                          fill={bar.value > 0 ? bar.color : '#cbd5e1'}
                        />
                        <text
                          x={x + barWidth / 2}
                          y={y - 6}
                          textAnchor="middle"
                          className="fill-slate-700 font-mono text-[10px] font-semibold"
                        >
                          {labelVal}
                        </text>
                        <text
                          x={x + barWidth / 2}
                          y={140}
                          textAnchor="middle"
                          className="fill-slate-600 text-[10px] font-medium"
                        >
                          {bar.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </section>

        {/* 2. RINGKASAN KEPATUHAN SUBSIDI */}
        <section className="print-break-inside-avoid space-y-3 print:space-y-2.5">
          <h3 className="border-b border-slate-200 pb-1.5 text-sm font-bold tracking-wide text-slate-900 uppercase print:text-[10pt]">
            02. Ringkasan Kepatuhan Subsidi (iPubers &amp; MAP Pertamina)
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="text-xs font-bold text-slate-800 print:text-[9pt]">
                Penyaluran Pupuk Bersubsidi (iPubers)
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs print:text-[8.5pt]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Pupuk Tersalurkan</dt>
                  <dd className="font-mono font-semibold">{report.pupukTotalSak} sak</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Transaksi Penebusan</dt>
                  <dd className="font-mono font-semibold">{report.pupukTxCount} transaksi</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Rincian Pembayaran (Lunas / DP)</dt>
                  <dd className="font-mono font-semibold">
                    {report.pupukLunasCount} Lunas / {report.pupukDpCount} DP
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Transaksi Atas Nama / Perwakilan</dt>
                  <dd className="font-mono font-semibold text-amber-700">
                    {report.pupukPerwakilanCount} transaksi
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="text-xs font-bold text-slate-800 print:text-[9pt]">
                Penyaluran Gas LPG 3kg (MAP Pertamina)
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs print:text-[8.5pt]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Tabung Tersalurkan</dt>
                  <dd className="font-mono font-semibold">{report.gasTotalTabung} tabung</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Jumlah Rekap Transaksi</dt>
                  <dd className="font-mono font-semibold">{report.gasTxCount} transaksi</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Nilai Penjualan Gas 3kg</dt>
                  <dd className="font-mono font-semibold">{formatRupiah(report.omzetGas)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* 3. RINGKASAN GUDANG & STOK */}
        <section className="space-y-3 print:space-y-2.5">
          <h3 className="border-b border-slate-200 pb-1.5 text-sm font-bold tracking-wide text-slate-900 uppercase print:text-[10pt]">
            03. Ringkasan Gudang, Penerimaan Supplier &amp; Stok Opname Mingguan
          </h3>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 print:grid-cols-1 print:gap-3.5">
            <div className="print-break-inside-avoid">
              <h4 className="mb-2 text-xs font-bold text-slate-700 print:text-[9pt]">
                Penerimaan Barang per PT Pengirim
              </h4>
              {report.inboundBySupplier.length === 0 ? (
                <div className="rounded-md border border-slate-200 p-3.5 text-xs text-slate-500 print:p-2.5 print:text-[8.5pt]">
                  Belum ada penerimaan barang pada periode {periodeText}.
                </div>
              ) : (
                <table className="w-full border-collapse border border-slate-300 text-left text-xs print:text-[8.5pt]">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                      <th className="p-2 print:px-2 print:py-1.5">PT Pengirim</th>
                      <th className="p-2 text-right print:px-2 print:py-1.5">Frekuensi</th>
                      <th className="p-2 text-right print:px-2 print:py-1.5">Total Qty</th>
                      <th className="p-2 text-right print:px-2 print:py-1.5">Catatan Rusak/Kurang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.inboundBySupplier.map((sup) => (
                      <tr key={sup.namaPt}>
                        <td className="p-2 font-medium text-slate-900 print:px-2 print:py-1.5">
                          {sup.namaPt}
                        </td>
                        <td className="p-2 text-right font-mono tabular-nums print:px-2 print:py-1.5">
                          {sup.pengirimanCount}x
                        </td>
                        <td className="p-2 text-right font-mono font-semibold tabular-nums print:px-2 print:py-1.5">
                          {sup.totalQty}
                        </td>
                        <td className="p-2 text-right font-mono text-red-700 tabular-nums print:px-2 print:py-1.5">
                          {sup.masalahCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {report.inboundIssueNotes.length > 0 && (
                <div className="mt-2 space-y-1 text-xs text-red-800 print:text-[8pt]">
                  {report.inboundIssueNotes.map((issue) => (
                    <div key={issue.id}>
                      • {issue.noPo} ({issue.kondisi}): {issue.catatanKhusus}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="print-break-inside-avoid">
              <h4 className="mb-2 text-xs font-bold text-slate-700 print:text-[9pt]">
                Rekap Hasil Stok Opname Mingguan ({report.opnameSessionsCount}x Sesi)
              </h4>
              {report.opnameWeeklyRecap.length === 0 ? (
                <div className="rounded-md border border-slate-200 p-3.5 text-xs text-slate-500 print:p-2.5 print:text-[8.5pt]">
                  Belum ada catatan stok opname pada periode {periodeText}.
                </div>
              ) : (
                <table className="w-full border-collapse border border-slate-300 text-left text-xs print:text-[8.5pt]">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                      <th className="p-2 print:px-2 print:py-1.5">Periode Audit</th>
                      <th className="p-2 print:px-2 print:py-1.5">Status Audit</th>
                      <th className="p-2 text-right print:px-2 print:py-1.5">Item Defisit</th>
                      <th className="p-2 text-right print:px-2 print:py-1.5">Selisih Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.opnameWeeklyRecap.map((op) => (
                      <tr key={op.id}>
                        <td className="p-2 font-medium text-slate-900 print:px-2 print:py-1.5">
                          {op.periodeLabel} ({op.tanggal})
                        </td>
                        <td className="p-2 text-slate-600 print:px-2 print:py-1.5">
                          {op.statusFinal}
                        </td>
                        <td className="p-2 text-right font-mono tabular-nums print:px-2 print:py-1.5">
                          {op.itemDefisitCount}
                        </td>
                        <td
                          className={`p-2 text-right font-mono font-semibold tabular-nums print:px-2 print:py-1.5 ${
                            op.totalSelisihNominal < 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatRupiah(op.totalSelisihNominal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>

        {/* 4. RINGKASAN SDM & FASILITAS */}
        <section className="print-break-inside-avoid space-y-3 print:space-y-2.5">
          <h3 className="border-b border-slate-200 pb-1.5 text-sm font-bold tracking-wide text-slate-900 uppercase print:text-[10pt]">
            04. Ringkasan SDM, Absensi &amp; Fasilitas Bangunan
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="text-xs font-bold text-slate-800 print:text-[9pt]">
                Kinerja Kehadiran &amp; Ganti Libur Tim
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs print:text-[8.5pt]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Persentase Kehadiran Tim</dt>
                  <dd className="font-mono font-bold text-emerald-700">
                    {report.attendanceSummary.persentaseKehadiran}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Hadir / Terlambat / Izin-Sakit</dt>
                  <dd className="font-mono">
                    {report.attendanceSummary.hadirCount} / {report.attendanceSummary.terlambatCount} /{' '}
                    {report.attendanceSummary.izinSakitCount}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Ganti Libur (Disetujui / Pending)</dt>
                  <dd className="font-mono">
                    {report.swapsApprovedCount} / {report.swapsPendingCount}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-md border border-slate-200 p-4 print:p-3">
              <div className="text-xs font-bold text-slate-800 print:text-[9pt]">
                Status Maintenance Bangunan &amp; Listrik
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs print:text-[8.5pt]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Laporan Bulan Ini</dt>
                  <dd className="font-mono font-semibold">{report.facilitySummary.total} laporan</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Baru Dilaporkan</dt>
                  <dd className="font-mono text-red-700">{report.facilitySummary.dilaporkan}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Sedang Diperbaiki</dt>
                  <dd className="font-mono text-amber-700">
                    {report.facilitySummary.sedangDiperbaiki}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Selesai Ditangani</dt>
                  <dd className="font-mono text-emerald-700">{report.facilitySummary.selesai}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* 5. LEMBAR PENGESAHAN & TANDA TANGAN RESMI */}
        <footer className="print-break-inside-avoid border-t border-slate-300 pt-4 print:pt-3">
          <div className="flex flex-col gap-1 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between print:flex-row print:items-center print:justify-between print:text-[8pt]">
            <span>Disusun secara otomatis dari Sistem Operasional Terpusat KDKMP Desa Cikalong.</span>
            <span className="font-medium text-slate-800">Desa Cikalong, {printedDateIso}</span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 text-center text-xs sm:grid-cols-3 print:mt-3 print:grid-cols-3 print:gap-4 print:text-[8.5pt]">
            <div className="rounded-md border border-slate-200 p-3 print:border-slate-300 print:p-2.5">
              <div className="text-slate-500">Dibuat &amp; Divalidasi Oleh,</div>
              <div className="font-bold text-slate-900">Manajer Unit KDKMP</div>
              <div className="mt-12 border-t border-slate-400 pt-1 font-medium text-slate-700 print:mt-10">
                ( ........................................ )
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3 print:border-slate-300 print:p-2.5">
              <div className="text-slate-500">Diketahui &amp; Disetujui Oleh,</div>
              <div className="font-bold text-slate-900">Pengurus Koperasi</div>
              <div className="mt-12 border-t border-slate-400 pt-1 font-medium text-slate-700 print:mt-10">
                ( ........................................ )
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3 print:border-slate-300 print:p-2.5">
              <div className="text-slate-500">Diaudit Kepatuhan Oleh,</div>
              <div className="font-bold text-slate-900">Badan Pengawas</div>
              <div className="mt-12 border-t border-slate-400 pt-1 font-medium text-slate-700 print:mt-10">
                ( ........................................ )
              </div>
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
};
