import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Eye, Plus, Wrench } from 'lucide-react';
import { FacilityCategory, FacilityStatus, FacilityUrgency } from '../types/erp';
import { useErp } from '../context/ErpContext';
import { exportToCsv, exportToJson, getTodayIso } from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';
import { PhotoUploadField } from './PhotoUploadField';

const FACILITY_CATEGORIES: FacilityCategory[] = [
  'Kebocoran Atap/Air',
  'Kerusakan Bangunan',
  'Instalasi Listrik',
  'Peralatan/Aset',
  'Lainnya',
];

export const FacilityModule: React.FC = () => {
  const { state, addFacilityReport, updateFacilityStatus } = useErp();
  const role = state.activeRole;

  const canReport = canPerform(role, 'report_facility');
  const canUpdateStatus = canPerform(role, 'update_facility_status');

  const [subView, setSubView] = useState<'list' | 'create'>('list');
  const todayStr = getTodayIso();
  const [tanggalLapor, setTanggalLapor] = useState(todayStr);
  const [pelapor, setPelapor] = useState(state.activeUserName || '');
  const [kategori, setKategori] = useState<FacilityCategory>('Kebocoran Atap/Air');
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [urgensi, setUrgensi] = useState<FacilityUrgency>('Sedang');
  const [fotoKerusakan, setFotoKerusakan] = useState('');
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');
  const [previewFoto, setPreviewFoto] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSuccess('');

    if (!pelapor.trim() || !lokasi.trim() || !deskripsi.trim()) {
      setErr('Nama Pelapor, Lokasi/Area, dan Deskripsi Kerusakan wajib diisi.');
      return;
    }

    addFacilityReport({
      tanggalLapor,
      pelapor: pelapor.trim(),
      kategori,
      lokasi: lokasi.trim(),
      deskripsi: deskripsi.trim(),
      urgensi,
      fotoKerusakan,
    });

    setLokasi('');
    setDeskripsi('');
    setFotoKerusakan('');
    setSuccess('Laporan kerusakan fasilitas telah diteruskan untuk ditindaklanjuti Manajer.');
    setSubView('list');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Kerusakan &amp; Maintenance Fasilitas
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pelaporan kondisi bangunan, atap, listrik, serta pemantauan status perbaikannya.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-200/80 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setSubView('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'list'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Daftar &amp; Progres ({state.facilityReports.length})
          </button>
          {canReport && (
            <button
              type="button"
              onClick={() => setSubView('create')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subView === 'create'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Lapor Kerusakan Baru
            </button>
          )}
        </div>
      </div>

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {subView === 'create' && canReport && (
        <section className="mx-auto max-w-2xl rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Wrench className="h-4 w-4 text-red-700" />
            <h2 className="text-base font-bold text-slate-900">
              Formulir Laporan Kerusakan Fasilitas
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fac-tgl" className="block text-xs font-semibold text-slate-700">
                  Tanggal Lapor
                </label>
                <input
                  id="fac-tgl"
                  type="date"
                  value={tanggalLapor}
                  onChange={(e) => setTanggalLapor(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="fac-pelapor"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Pelapor
                </label>
                <input
                  id="fac-pelapor"
                  type="text"
                  value={pelapor}
                  onChange={(e) => setPelapor(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fac-kat" className="block text-xs font-semibold text-slate-700">
                  Kategori Masalah
                </label>
                <select
                  id="fac-kat"
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as FacilityCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {FACILITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fac-urg" className="block text-xs font-semibold text-slate-700">
                  Tingkat Urgensi
                </label>
                <select
                  id="fac-urg"
                  value={urgensi}
                  onChange={(e) => setUrgensi(e.target.value as FacilityUrgency)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                >
                  <option value="Rendah">Rendah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Darurat">Darurat</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fac-lokasi" className="block text-xs font-semibold text-slate-700">
                Lokasi / Area
              </label>
              <input
                id="fac-lokasi"
                type="text"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Gudang Pupuk Blok B / Area Kasir"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="fac-desk" className="block text-xs font-semibold text-slate-700">
                Deskripsi Kerusakan
              </label>
              <textarea
                id="fac-desk"
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan detail kerusakan dan dampaknya terhadap operasional..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <PhotoUploadField
              label="Upload Foto Kerusakan (Opsional)"
              value={fotoKerusakan}
              onChange={setFotoKerusakan}
              helperText="Dokumentasi kondisi kerusakan di lokasi"
            />

            {err && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{err}</span>
              </div>
            )}

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
            >
              Kirim Laporan Kerusakan
            </button>
          </form>
        </section>
      )}

      {subView === 'list' && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Laporan &amp; Progres Perbaikan
              </h2>
              <p className="text-xs text-slate-500">
                {state.facilityReports.length} laporan tercatat
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `laporan-fasilitas-kdkmp-${todayStr}.csv`,
                    ['ID', 'Tanggal', 'Pelapor', 'Kategori', 'Lokasi', 'Urgensi', 'Status', 'Deskripsi', 'Tindak Lanjut'],
                    state.facilityReports.map((f) => [
                      f.id,
                      f.tanggalLapor,
                      f.pelapor,
                      f.kategori,
                      f.lokasi,
                      f.urgensi,
                      f.status,
                      f.deskripsi,
                      f.tindakLanjut || '',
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
                  exportToJson(`laporan-fasilitas-kdkmp-${todayStr}.json`, state.facilityReports)
                }
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
            </div>
          </div>

          {state.facilityReports.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
              Belum ada laporan kerusakan fasilitas yang tercatat.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {state.facilityReports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {rep.kategori} — {rep.lokasi}
                        </div>
                        <div className="text-xs text-slate-500">
                          {rep.tanggalLapor} · Pelapor: {rep.pelapor} · Urgensi:{' '}
                          <span
                            className={`font-semibold ${
                              rep.urgensi === 'Darurat'
                                ? 'text-red-700'
                                : rep.urgensi === 'Sedang'
                                ? 'text-amber-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {rep.urgensi}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold whitespace-nowrap ${
                          rep.status === 'Selesai'
                            ? 'text-emerald-700'
                            : rep.status === 'Sedang Diperbaiki'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700">{rep.deskripsi}</p>

                    {rep.tindakLanjut && (
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Tindak Lanjut:</span>{' '}
                        {rep.tindakLanjut}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                    <div>
                      {rep.fotoKerusakan ? (
                        <button
                          type="button"
                          onClick={() => setPreviewFoto(rep.fotoKerusakan)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat Foto
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Tanpa foto</span>
                      )}
                    </div>

                    {canUpdateStatus && (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`status-${rep.id}`} className="text-xs text-slate-600">
                          Status:
                        </label>
                        <select
                          id={`status-${rep.id}`}
                          value={rep.status}
                          onChange={(e) =>
                            updateFacilityStatus(
                              rep.id,
                              e.target.value as FacilityStatus,
                              rep.tindakLanjut || `Diperbarui oleh ${state.activeUserName}`
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                        >
                          <option value="Dilaporkan">Dilaporkan</option>
                          <option value="Sedang Diperbaiki">Sedang Diperbaiki</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {previewFoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setPreviewFoto('')}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">Foto Kerusakan Fasilitas</span>
              <button
                type="button"
                onClick={() => setPreviewFoto('')}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
            <img
              src={previewFoto}
              alt="Foto Kerusakan Fasilitas"
              referrerPolicy="no-referrer"
              className="max-h-[70vh] w-full bg-slate-100 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
