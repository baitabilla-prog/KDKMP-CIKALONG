import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Eye, PackageCheck, Truck } from 'lucide-react';
import { InboundCondition, ModuleKey } from '../types/erp';
import { useErp } from '../context/ErpContext';
import {
  exportToCsv,
  exportToJson,
  filterInboundRecords,
  getCurrentTimeHhMm,
  getTodayIso,
  summarizeInboundBySupplier,
  TimeRangeFilter,
} from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';
import { PhotoUploadField } from './PhotoUploadField';

interface InboundModuleProps {
  subModule: 'entry' | 'recap';
  onNavigate: (mod: ModuleKey) => void;
}

export const InboundModule: React.FC<InboundModuleProps> = ({ subModule, onNavigate }) => {
  const { state, addInboundRecord } = useErp();
  const canCreateInbound = canPerform(state.activeRole, 'create_inbound');

  const todayStr = getTodayIso();
  const [noPo, setNoPo] = useState('');
  const [tanggal, setTanggal] = useState(todayStr);
  const [jam, setJam] = useState(getCurrentTimeHhMm());
  const [namaPt, setNamaPt] = useState('');
  const [alamatPengirim, setAlamatPengirim] = useState('');
  const [namaPenerima, setNamaPenerima] = useState(state.activeUserName || '');
  const [namaBarang, setNamaBarang] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [satuan, setSatuan] = useState('Sak');
  const [kondisi, setKondisi] = useState<InboundCondition>('Baik');
  const [catatanKhusus, setCatatanKhusus] = useState('');
  const [fotoBukti, setFotoBukti] = useState('');
  const [fotoFaktur, setFotoFaktur] = useState('');
  const [formErr, setFormErr] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Filters
  const [rangeFilter, setRangeFilter] = useState<TimeRangeFilter>('semua');
  const [supplierFilter, setSupplierFilter] = useState<string>('semua');
  const [previewModal, setPreviewModal] = useState<{ title: string; url: string } | null>(null);

  const uniqueSuppliers = useMemo(() => {
    return Array.from(new Set(state.inboundRecords.map((r) => r.namaPt)));
  }, [state.inboundRecords]);

  const filteredRecords = useMemo(
    () => filterInboundRecords(state.inboundRecords, rangeFilter, supplierFilter, todayStr),
    [state.inboundRecords, rangeFilter, supplierFilter, todayStr]
  );

  const supplierSummary = useMemo(
    () => summarizeInboundBySupplier(filteredRecords),
    [filteredRecords]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setFormSuccess('');

    if (
      !noPo.trim() ||
      !namaPt.trim() ||
      !alamatPengirim.trim() ||
      !namaPenerima.trim() ||
      !namaBarang.trim()
    ) {
      setFormErr('Nomor PO, Nama PT Pengirim, Alamat, Penerima, dan Nama Barang wajib diisi.');
      return;
    }

    const qty = Number(jumlah);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormErr('Jumlah barang diterima harus lebih dari 0.');
      return;
    }

    if ((kondisi === 'Rusak' || kondisi === 'Jumlah Kurang') && !catatanKhusus.trim()) {
      setFormErr(
        `Kondisi "${kondisi}" wajib menyertakan Catatan Khusus untuk berita acara audit.`
      );
      return;
    }

    addInboundRecord({
      noPo: noPo.trim(),
      tanggal,
      jam,
      namaPt: namaPt.trim(),
      alamatPengirim: alamatPengirim.trim(),
      namaPenerima: namaPenerima.trim(),
      namaBarang: namaBarang.trim(),
      jumlah: qty,
      satuan: satuan.trim() || 'Unit',
      kondisi,
      catatanKhusus: catatanKhusus.trim(),
      fotoBukti,
      fotoFaktur,
    });

    setFormSuccess(`Penerimaan barang PO ${noPo.trim()} berhasil dicatat ke stok masuk.`);
    setNamaBarang('');
    setJumlah('');
    setCatatanKhusus('');
    setFotoBukti('');
    setFotoFaktur('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-module Header + Switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {subModule === 'entry'
              ? 'Catat Penerimaan Barang Datang (Inbound)'
              : 'Rekapitulasi Supplier & Stok Masuk'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {subModule === 'entry'
              ? 'Input surat jalan/PO tiba, foto fisik bukti kedatangan, dan catatan kondisi barang.'
              : 'Filter riwayat stok masuk berdasarkan rentang waktu & PT pengirim beserta ringkasan kuantitas.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-200/80 p-1 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('inbound-entry')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'entry'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Catat Barang Datang
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inbound-recap')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'recap'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            Rekap Supplier ({state.inboundRecords.length})
          </button>
        </div>
      </div>

      {/* ================================================= */}
      {/* SUB-MODUL 1: FORM PENERIMAAN BARANG DATANG        */}
      {/* ================================================= */}
      {subModule === 'entry' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canCreateInbound ? (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <PackageCheck className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Formulir Kedatangan Barang
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="inb-po" className="block text-xs font-semibold text-slate-700">
                      Nomor PO
                    </label>
                    <input
                      id="inb-po"
                      type="text"
                      value={noPo}
                      onChange={(e) => setNoPo(e.target.value)}
                      placeholder={`PO-KDKMP-${new Date().getFullYear()}-001`}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="inb-tgl" className="block text-xs font-semibold text-slate-700">
                      Tanggal Terima
                    </label>
                    <input
                      id="inb-tgl"
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="inb-jam" className="block text-xs font-semibold text-slate-700">
                      Jam Terima
                    </label>
                    <input
                      id="inb-jam"
                      type="time"
                      value={jam}
                      onChange={(e) => setJam(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="inb-pt" className="block text-xs font-semibold text-slate-700">
                      Nama PT / Pengirim Barang
                    </label>
                    <input
                      id="inb-pt"
                      list="supplier-suggestions"
                      type="text"
                      value={namaPt}
                      onChange={(e) => setNamaPt(e.target.value)}
                      placeholder="Contoh: PT Pupuk Kujang Cikampek"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <datalist id="supplier-suggestions">
                      {uniqueSuppliers.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label
                      htmlFor="inb-penerima"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nama Penerima (Staf/Manajer)
                    </label>
                    <input
                      id="inb-penerima"
                      type="text"
                      value={namaPenerima}
                      onChange={(e) => setNamaPenerima(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inb-alamat" className="block text-xs font-semibold text-slate-700">
                    Alamat Pengirim
                  </label>
                  <input
                    id="inb-alamat"
                    type="text"
                    value={alamatPengirim}
                    onChange={(e) => setAlamatPengirim(e.target.value)}
                    placeholder="Alamat gudang asal / distributor"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="inb-barang"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nama Barang
                    </label>
                    <input
                      id="inb-barang"
                      type="text"
                      value={namaBarang}
                      onChange={(e) => setNamaBarang(e.target.value)}
                      placeholder="Pupuk Urea 50kg"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inb-jumlah"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Jumlah
                    </label>
                    <input
                      id="inb-jumlah"
                      type="number"
                      min={1}
                      step={1}
                      value={jumlah}
                      onChange={(e) => setJumlah(e.target.value)}
                      placeholder="50"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inb-satuan"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Satuan
                    </label>
                    <input
                      id="inb-satuan"
                      type="text"
                      value={satuan}
                      onChange={(e) => setSatuan(e.target.value)}
                      placeholder="Sak"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inb-kondisi"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Kondisi Barang Diterima
                  </label>
                  <select
                    id="inb-kondisi"
                    value={kondisi}
                    onChange={(e) => setKondisi(e.target.value as InboundCondition)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                  >
                    <option value="Baik">Baik (Lengkap &amp; Utuh)</option>
                    <option value="Jumlah Kurang">Jumlah Kurang</option>
                    <option value="Rusak">Rusak / Kemasan Sobek</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inb-catatan"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Catatan Khusus{' '}
                    {(kondisi === 'Rusak' || kondisi === 'Jumlah Kurang') && (
                      <span className="font-semibold text-red-700">(Wajib diisi!)</span>
                    )}
                  </label>
                  <textarea
                    id="inb-catatan"
                    rows={2}
                    value={catatanKhusus}
                    onChange={(e) => setCatatanKhusus(e.target.value)}
                    placeholder="Catat selisih jumlah, kerusakan kemasan, atau berita acara supir..."
                    className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm ${
                      kondisi !== 'Baik'
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <PhotoUploadField
                    label="Foto Barang yang Diterima"
                    value={fotoBukti}
                    onChange={setFotoBukti}
                    helperText="Foto fisik muatan/tumpukan barang saat tiba"
                  />
                  <PhotoUploadField
                    label="Foto Faktur / Surat Jalan"
                    value={fotoFaktur}
                    onChange={setFotoFaktur}
                    helperText="Foto lembar faktur atau surat jalan supplier"
                  />
                </div>

                {formErr && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formErr}</span>
                  </div>
                )}
                {formSuccess && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                >
                  Simpan Barang Datang
                </button>
              </form>
            </section>
          ) : (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
              <div className="text-sm text-slate-600">
                Akun Anda berada pada mode <strong>Read-Only</strong>. Gunakan sub-modul{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('inbound-recap')}
                  className="font-semibold text-red-700 underline"
                >
                  Rekap Supplier &amp; Masuk
                </button>{' '}
                untuk memeriksa bukti foto penerimaan barang dan catatan audit.
              </div>
            </section>
          )}

          {/* Right Quick Recent Arrivals Preview */}
          <aside className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Kedatangan Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('inbound-recap')}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="space-y-3">
              {state.inboundRecords.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  Belum ada catatan kedatangan barang.
                </div>
              ) : (
                state.inboundRecords.slice(0, 4).map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900">{rec.noPo}</span>
                    <span
                      className={`font-semibold ${
                        rec.kondisi === 'Baik' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {rec.kondisi}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {rec.namaBarang} ({rec.jumlah} {rec.satuan})
                  </div>
                  <div className="text-xs text-slate-500">
                    {rec.namaPt} · {rec.tanggal} {rec.jam}
                  </div>
                  {(rec.fotoBukti || rec.fotoFaktur) && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {rec.fotoBukti && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewModal({
                              title: `Foto Barang Diterima · ${rec.noPo}`,
                              url: rec.fotoBukti,
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Foto Barang
                        </button>
                      )}
                      {rec.fotoFaktur && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewModal({
                              title: `Foto Faktur / Surat Jalan · ${rec.noPo}`,
                              url: rec.fotoFaktur || '',
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 hover:underline"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Foto Faktur
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )))}
            </div>
          </aside>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-MODUL 2: REKAP SUPPLIER & STOK MASUK          */}
      {/* ================================================= */}
      {subModule === 'recap' && (
        <div className="space-y-6">
          {supplierSummary.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {supplierSummary.map((sup) => (
                <div
                  key={sup.namaPt}
                  className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
                >
                  <div className="text-xs font-semibold text-slate-500 truncate">{sup.namaPt}</div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {sup.totalKuantitas} unit
                    </span>
                    <span className="text-xs text-slate-600">
                      {sup.totalPengiriman}x kirim
                      {sup.catatanMasalah > 0 && (
                        <span className="ml-1 font-semibold text-red-700">
                          · {sup.catatanMasalah} catatan
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tabel Riwayat Barang Datang
                </h2>
                <p className="text-xs text-slate-500">
                  Menampilkan {filteredRecords.length} pengiriman sesuai filter
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="Filter Rentang Waktu Inbound"
                  value={rangeFilter}
                  onChange={(e) => setRangeFilter(e.target.value as TimeRangeFilter)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="semua">Semua Waktu</option>
                  <option value="harian">Hari Ini</option>
                  <option value="mingguan">7 Hari Terakhir</option>
                  <option value="bulanan">Bulan Berjalan</option>
                </select>

                <select
                  aria-label="Filter PT Pengirim"
                  value={supplierFilter}
                  onChange={(e) => setSupplierFilter(e.target.value)}
                  className="h-9 max-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="semua">Semua PT Pengirim</option>
                  {uniqueSuppliers.map((sup) => (
                    <option key={sup} value={sup}>
                      {sup}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    exportToCsv(
                      `rekap-barang-datang-${todayStr}.csv`,
                      [
                        'No PO',
                        'Tanggal',
                        'Jam',
                        'PT Pengirim',
                        'Alamat',
                        'Penerima',
                        'Barang',
                        'Jumlah',
                        'Satuan',
                        'Kondisi',
                        'Catatan Khusus',
                      ],
                      filteredRecords.map((r) => [
                        r.noPo,
                        r.tanggal,
                        r.jam,
                        r.namaPt,
                        r.alamatPengirim,
                        r.namaPenerima,
                        r.namaBarang,
                        r.jumlah,
                        r.satuan,
                        r.kondisi,
                        r.catatanKhusus,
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
                    exportToJson(`rekap-barang-datang-${todayStr}.json`, filteredRecords)
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">PO &amp; Waktu</th>
                    <th className="py-2.5 px-3">PT Pengirim &amp; Penerima</th>
                    <th className="py-2.5 px-3">Barang &amp; Qty</th>
                    <th className="py-2.5 px-3">Kondisi &amp; Catatan</th>
                    <th className="py-2.5 pl-3 text-right">Bukti Foto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                        Belum ada riwayat penerimaan barang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      className={rec.kondisi !== 'Baik' ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 pr-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{rec.noPo}</div>
                        <div className="text-slate-500">
                          {rec.tanggal} · {rec.jam}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-semibold text-slate-900">{rec.namaPt}</div>
                        <div className="text-slate-500">{rec.alamatPengirim}</div>
                        <div className="mt-0.5 text-slate-600">Penerima: {rec.namaPenerima}</div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-semibold text-slate-900">{rec.namaBarang}</div>
                        <div className="font-mono font-semibold text-slate-800 tabular-nums">
                          {rec.jumlah} {rec.satuan}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div
                          className={`font-semibold ${
                            rec.kondisi === 'Baik' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {rec.kondisi}
                        </div>
                        {rec.catatanKhusus && (
                          <div className="mt-0.5 max-w-[260px] text-slate-600">
                            {rec.catatanKhusus}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {rec.fotoBukti || rec.fotoFaktur ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            {rec.fotoBukti && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewModal({
                                    title: `Foto Barang Diterima · ${rec.noPo}`,
                                    url: rec.fotoBukti,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline whitespace-nowrap"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Foto Barang
                              </button>
                            )}
                            {rec.fotoFaktur && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewModal({
                                    title: `Foto Faktur / Surat Jalan · ${rec.noPo}`,
                                    url: rec.fotoFaktur || '',
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 hover:underline whitespace-nowrap"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Foto Faktur
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Tidak ada</span>
                        )}
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {previewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">
                {previewModal.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
            <img
              src={previewModal.url}
              alt={previewModal.title}
              referrerPolicy="no-referrer"
              className="max-h-[70vh] w-full bg-slate-100 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
