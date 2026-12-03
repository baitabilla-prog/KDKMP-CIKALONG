import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { computeMonthlyResume, exportToCsv, exportToJson, formatRupiah } from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';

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

export const MonthlyReportModule: React.FC = () => {
  const { state } = useErp();
  const role = state.activeRole;
  const canViewFinancialDetails = canPerform(role, 'view_net_profit');

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const report = useMemo(
    () => computeMonthlyResume(state, selectedYear, selectedMonth),
    [state, selectedYear, selectedMonth]
  );

  const periodeText = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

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

  return (
    <div className="space-y-6">
      {/* Filter & Action Toolbar (hidden on print) */}
      <div className="no-print flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Laporan Resume Bulanan (Executive Report)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Konsolidasi menyeluruh keuangan, kepatuhan subsidi, gudang &amp; stok opname, serta SDM koperasi.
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
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* Printable Executive Document */}
      <article className="print-container rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-8">
        <header className="flex flex-col gap-2 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-bold tracking-wide text-red-700">
              KOPERASI DESA MERAH PUTIH (KDKMP) DESA CIKALONG
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Laporan Resume Operasional &amp; Keuangan Bulanan
            </h2>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-600">
            <div className="font-semibold text-slate-900">Periode: {periodeText}</div>
            <div>Dicetak oleh: {state.activeUserName || 'Manajemen KDKMP'}</div>
          </div>
        </header>

        {/* 1. RINGKASAN KEUANGAN */}
        <section className="print-break-inside-avoid space-y-4">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
            01. Ringkasan Keuangan
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Total Omzet Gabungan</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatRupiah(report.totalOmzet)}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-600 space-y-0.5">
                <div>Pupuk: {formatRupiah(report.omzetPupuk)}</div>
                <div>Gas 3kg: {formatRupiah(report.omzetGas)}</div>
                <div>Ritel Manual: {formatRupiah(report.omzetRitel)}</div>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Kas Riil Masuk vs Piutang DP</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatRupiah(report.kasRiilMasuk)}
              </div>
              <div className="mt-1.5 text-xs text-amber-700 font-medium">
                Piutang DP Pupuk: <span className="font-mono">{formatRupiah(report.piutangDpPupuk)}</span>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Biaya &amp; Kerugian Opname</div>
              <div className="mt-1 font-mono text-lg font-bold text-red-700 tabular-nums">
                {formatRupiah(report.totalBiayaOperasional + report.kerugianOpname)}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-600 space-y-0.5">
                <div>Biaya Operasional: {formatRupiah(report.totalBiayaOperasional)}</div>
                <div>Kerugian Opname: {formatRupiah(report.kerugianOpname)}</div>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-600">Saldo Bersih Operasional</div>
              {canViewFinancialDetails ? (
                <>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      report.saldoBersihOperasional >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatRupiah(report.saldoBersihOperasional)}
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-500">
                    Kas Riil − Biaya − Rugi Opname
                  </div>
                </>
              ) : (
                <div className="mt-2 text-xs text-slate-500">
                  Hanya tampil untuk Manajer, Pengurus, dan Pengawas.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. RINGKASAN KEPATUHAN SUBSIDI */}
        <section className="print-break-inside-avoid space-y-4">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
            02. Ringkasan Kepatuhan Subsidi (iPubers &amp; MAP Pertamina)
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-700">
                Penyaluran Pupuk Bersubsidi (iPubers)
              </div>
              <dl className="mt-3 space-y-2 text-sm">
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

            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-700">
                Penyaluran Gas LPG 3kg (MAP Pertamina)
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Tabung Tersalurkan</dt>
                  <dd className="font-mono font-semibold">{report.gasTotalTabung} tabung</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Jumlah Transaksi Terverifikasi NIK</dt>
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
        <section className="print-break-inside-avoid space-y-4">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
            03. Ringkasan Gudang, Penerimaan Supplier &amp; 4x Stok Opname Mingguan
          </h3>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">
                Penerimaan Barang per PT Pengirim
              </h4>
              {report.inboundBySupplier.length === 0 ? (
                <div className="rounded-md border border-slate-200 p-4 text-xs text-slate-500">
                  Belum ada penerimaan barang pada periode {periodeText}.
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-xs border border-slate-200">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="p-2.5">PT Pengirim</th>
                      <th className="p-2.5 text-right">Kirim</th>
                      <th className="p-2.5 text-right">Total Qty</th>
                      <th className="p-2.5 text-right">Catatan Rusak/Kurang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.inboundBySupplier.map((sup) => (
                      <tr key={sup.namaPt}>
                        <td className="p-2.5 font-medium text-slate-900">{sup.namaPt}</td>
                        <td className="p-2.5 text-right font-mono">{sup.pengirimanCount}x</td>
                        <td className="p-2.5 text-right font-mono font-semibold">{sup.totalQty}</td>
                        <td className="p-2.5 text-right font-mono text-red-700">
                          {sup.masalahCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {report.inboundIssueNotes.length > 0 && (
                <div className="mt-2 space-y-1 text-xs text-red-800">
                  {report.inboundIssueNotes.map((issue) => (
                    <div key={issue.id}>
                      • {issue.noPo} ({issue.kondisi}): {issue.catatanKhusus}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">
                Rekap Hasil Stok Opname Mingguan ({report.opnameSessionsCount}x Sesi)
              </h4>
              {report.opnameWeeklyRecap.length === 0 ? (
                <div className="rounded-md border border-slate-200 p-4 text-xs text-slate-500">
                  Belum ada catatan stok opname pada periode {periodeText}.
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-xs border border-slate-200">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="p-2.5">Periode</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Item Defisit</th>
                      <th className="p-2.5 text-right">Selisih Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.opnameWeeklyRecap.map((op) => (
                      <tr key={op.id}>
                        <td className="p-2.5 font-medium text-slate-900">
                          {op.periodeLabel} ({op.tanggal})
                        </td>
                        <td className="p-2.5 text-slate-600">{op.statusFinal}</td>
                        <td className="p-2.5 text-right font-mono">{op.itemDefisitCount}</td>
                        <td
                          className={`p-2.5 text-right font-mono font-semibold ${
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
        <section className="print-break-inside-avoid space-y-4">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
            04. Ringkasan SDM, Absensi &amp; Fasilitas Bangunan
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-700">
                Kinerja Kehadiran &amp; Ganti Libur Tim
              </div>
              <dl className="mt-3 space-y-2 text-sm">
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

            <div className="rounded-md border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-700">
                Status Maintenance Bangunan &amp; Listrik
              </div>
              <dl className="mt-3 space-y-2 text-sm">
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
      </article>
    </div>
  );
};
