import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { exportToCsv, exportToJson, formatRupiah } from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';

export const OpnameModule: React.FC = () => {
  const { state, updateOpnameItem, addOpnameItem, createOpnameSession, finalizeOpnameSession } =
    useErp();
  const role = state.activeRole;
  const canInputOpname = canPerform(role, 'input_opname');
  const canFinalizeOpname = canPerform(role, 'finalize_opname');

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    state.opnameSessions[0]?.id ?? ''
  );
  const [newPeriodeLabel, setNewPeriodeLabel] = useState('');
  const [newItemNama, setNewItemNama] = useState('');
  const [newItemSatuan, setNewItemSatuan] = useState('Sak');
  const [newItemHarga, setNewItemHarga] = useState('');
  const [newItemSistem, setNewItemSistem] = useState('');
  const [itemFormErr, setItemFormErr] = useState('');

  const activeSession =
    state.opnameSessions.find((s) => s.id === selectedSessionId) ?? state.opnameSessions[0];

  const sessionTotals = useMemo(() => {
    if (!activeSession) return { totalSelisihQty: 0, totalNominal: 0, deficitCount: 0 };
    return activeSession.items.reduce(
      (acc, item) => {
        acc.totalSelisihQty += item.selisihQty;
        acc.totalNominal += item.nominalSelisih;
        if (item.selisihQty < 0) acc.deficitCount += 1;
        return acc;
      },
      { totalSelisihQty: 0, totalNominal: 0, deficitCount: 0 }
    );
  }, [activeSession]);

  const isEditable =
    canInputOpname && activeSession && activeSession.statusFinal === 'Draft';

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      newPeriodeLabel.trim() || `Minggu ke-${state.opnameSessions.length + 1}`;
    const createdId = createOpnameSession(label, state.opnameSessions.length + 1);
    setSelectedSessionId(createdId);
    setNewPeriodeLabel('');
  };

  const handleAddOpnameItem = (e: React.FormEvent) => {
    e.preventDefault();
    setItemFormErr('');
    if (!activeSession) return;
    if (!newItemNama.trim()) {
      setItemFormErr('Nama barang wajib diisi.');
      return;
    }
    const harga = Number(newItemHarga);
    const sistem = Number(newItemSistem);
    if (!Number.isFinite(harga) || harga < 0 || !Number.isFinite(sistem) || sistem < 0) {
      setItemFormErr('Harga pokok dan stok sistem harus angka valid (minimal 0).');
      return;
    }
    addOpnameItem(activeSession.id, {
      namaBarang: newItemNama.trim(),
      satuan: newItemSatuan.trim() || 'Pcs',
      hargaPokok: harga,
      stokSistem: sistem,
    });
    setNewItemNama('');
    setNewItemHarga('');
    setNewItemSistem('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Stok Opname Mingguan &amp; Kalkulator Kerugian
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Audit mingguan perbandingan stok sistem vs fisik aktual dengan perhitungan selisih kerugian otomatis.
          </p>
        </div>

        {canInputOpname && (
          <form onSubmit={handleAddSession} className="flex items-center gap-2">
            <input
              type="text"
              value={newPeriodeLabel}
              onChange={(e) => setNewPeriodeLabel(e.target.value)}
              placeholder="Label periode baru (opsional)"
              className="h-10 w-56 rounded-md border border-slate-300 bg-white px-3 text-xs focus:border-red-700 focus:outline-none sm:w-60"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Sesi Mingguan
            </button>
          </form>
        )}
      </div>

      {/* Period Selector Tabs or Empty State */}
      {state.opnameSessions.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Belum Ada Sesi Stok Opname Mingguan
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            {canInputOpname
              ? 'Klik tombol "Buat Sesi Mingguan" di atas untuk memulai lembar audit stok display & gudang.'
              : 'Belum ada catatan stok opname yang dibuat oleh staf gudang atau manajer.'}
          </p>
        </section>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {state.opnameSessions.map((session) => {
            const isSelected = activeSession?.id === session.id;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => setSelectedSessionId(session.id)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{session.periodeLabel}</span>
                <span className={isSelected ? 'text-red-100' : 'text-slate-400'}>·</span>
                <span className={isSelected ? 'text-red-100' : 'text-slate-500'}>
                  {session.statusFinal}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeSession && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Lembar Audit: {activeSession.periodeLabel} ({activeSession.tanggal})
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Petugas: {activeSession.petugas} · Status: {activeSession.statusFinal}
                {activeSession.finalizedBy ? ` oleh ${activeSession.finalizedBy}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canFinalizeOpname && activeSession.statusFinal === 'Draft' && (
                <button
                  type="button"
                  onClick={() => finalizeOpnameSession(activeSession.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Finalisasi &amp; Audit Manajer
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `stok-opname-${activeSession.periodeLabel.replace(/\s+/g, '-')}.csv`,
                    [
                      'Nama Barang',
                      'Satuan',
                      'Harga Pokok',
                      'Stok Sistem',
                      'Stok Display',
                      'Stok Gudang',
                      'Total Stok Fisik',
                      'Selisih Qty',
                      'Nominal Selisih (Rp)',
                      'Catatan Penyebab',
                    ],
                    activeSession.items.map((it) => [
                      it.namaBarang,
                      it.satuan,
                      it.hargaPokok,
                      it.stokSistem,
                      it.stokDisplay,
                      it.stokGudang,
                      it.stokFisik,
                      it.selisihQty,
                      it.nominalSelisih,
                      it.catatanPenyebab,
                    ])
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToJson(
                    `stok-opname-${activeSession.periodeLabel.replace(/\s+/g, '-')}.json`,
                    activeSession
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
            </div>
          </div>

          {/* Summary KPI Banner */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">Total Item Selisih Minus (Defisit)</div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  sessionTotals.deficitCount > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {sessionTotals.deficitCount} item
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">Selisih Kuantitas Bersih</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {sessionTotals.totalSelisihQty > 0 ? `+${sessionTotals.totalSelisihQty}` : sessionTotals.totalSelisihQty} unit
              </div>
            </div>
            <div
              className={`rounded-md border p-3.5 ${
                sessionTotals.totalNominal < 0
                  ? 'border-red-200 bg-red-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="text-xs text-slate-600">
                Total Nominal Kerugian / Surplus
              </div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  sessionTotals.totalNominal < 0
                    ? 'text-red-700'
                    : sessionTotals.totalNominal > 0
                    ? 'text-emerald-700'
                    : 'text-slate-900'
                }`}
              >
                {formatRupiah(sessionTotals.totalNominal)}
              </div>
            </div>
          </div>

          {/* Add Item Bar for Draft Opname Sessions */}
          {isEditable && (
            <form
              onSubmit={handleAddOpnameItem}
              className="mt-4 rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-slate-800">
                Tambah Barang ke Lembar Opname
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-4">
                  <label htmlFor="opn-add-nama" className="block text-[11px] font-semibold text-slate-600">
                    Nama Barang
                  </label>
                  <input
                    id="opn-add-nama"
                    type="text"
                    value={newItemNama}
                    onChange={(e) => setNewItemNama(e.target.value)}
                    placeholder="Contoh: Pupuk Urea 50kg"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="opn-add-satuan" className="block text-[11px] font-semibold text-slate-600">
                    Satuan
                  </label>
                  <input
                    id="opn-add-satuan"
                    type="text"
                    value={newItemSatuan}
                    onChange={(e) => setNewItemSatuan(e.target.value)}
                    placeholder="Sak / Pcs"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="opn-add-harga" className="block text-[11px] font-semibold text-slate-600">
                    Harga Pokok (Rp)
                  </label>
                  <input
                    id="opn-add-harga"
                    type="number"
                    min={0}
                    value={newItemHarga}
                    onChange={(e) => setNewItemHarga(e.target.value)}
                    placeholder="112500"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="opn-add-sistem" className="block text-[11px] font-semibold text-slate-600">
                    Stok Sistem
                  </label>
                  <input
                    id="opn-add-sistem"
                    type="number"
                    min={0}
                    value={newItemSistem}
                    onChange={(e) => setNewItemSistem(e.target.value)}
                    placeholder="50"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex h-[32px] w-full items-center justify-center gap-1 rounded-md bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Barang
                  </button>
                </div>
              </div>
              {itemFormErr && (
                <div className="text-xs font-medium text-red-700">{itemFormErr}</div>
              )}
            </form>
          )}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Nama Barang</th>
                  <th className="py-2.5 px-3 text-right">Harga Pokok</th>
                  <th className="py-2.5 px-3 text-right">Stok Sistem</th>
                  <th className="py-2.5 px-3">Stok Fisik (Display + Gudang)</th>
                  <th className="py-2.5 px-3 text-right">Selisih Qty</th>
                  <th className="py-2.5 px-3 text-right">Nominal Kerugian/Surplus</th>
                  <th className="py-2.5 pl-3">Catatan Penyebab Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSession.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      Belum ada barang di sesi opname ini. Tambahkan barang melalui formulir di atas.
                    </td>
                  </tr>
                ) : (
                  activeSession.items.map((item) => {
                  const isDeficit = item.selisihQty < 0;
                  const isSurplus = item.selisihQty > 0;
                  return (
                    <tr
                      key={item.id}
                      className={isDeficit ? 'bg-red-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 pr-3 align-top">
                        <div className="font-medium text-slate-900">{item.namaBarang}</div>
                        <div className="text-xs text-slate-500">Satuan: {item.satuan}</div>
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(item.hargaPokok)}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono text-sm font-semibold text-slate-700 tabular-nums">
                        {item.stokSistem}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="flex items-baseline justify-between gap-2 pb-1.5">
                          <span className="text-[11px] font-medium text-slate-500">
                            Total Fisik:
                          </span>
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {item.stokFisik} {item.satuan}
                          </span>
                        </div>
                        {isEditable ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label
                                htmlFor={`opn-disp-${item.id}`}
                                className="block text-[10px] font-semibold text-slate-500"
                              >
                                Display
                              </label>
                              <input
                                id={`opn-disp-${item.id}`}
                                type="number"
                                min={0}
                                aria-label={`Stok display ${item.namaBarang}`}
                                value={item.stokDisplay}
                                onChange={(e) => {
                                  const nextDisplay = Math.max(0, Number(e.target.value) || 0);
                                  updateOpnameItem(
                                    activeSession.id,
                                    item.id,
                                    nextDisplay,
                                    item.stokGudang,
                                    item.catatanPenyebab
                                  );
                                }}
                                className="mt-0.5 w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-semibold text-slate-900 focus:border-red-700 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`opn-gdg-${item.id}`}
                                className="block text-[10px] font-semibold text-slate-500"
                              >
                                Gudang
                              </label>
                              <input
                                id={`opn-gdg-${item.id}`}
                                type="number"
                                min={0}
                                aria-label={`Stok gudang ${item.namaBarang}`}
                                value={item.stokGudang}
                                onChange={(e) => {
                                  const nextGudang = Math.max(0, Number(e.target.value) || 0);
                                  updateOpnameItem(
                                    activeSession.id,
                                    item.id,
                                    item.stokDisplay,
                                    nextGudang,
                                    item.catatanPenyebab
                                  );
                                }}
                                className="mt-0.5 w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-semibold text-slate-900 focus:border-red-700 focus:outline-none"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                            Display: {item.stokDisplay} · Gudang: {item.stokGudang}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 align-top text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                          isDeficit
                            ? 'text-red-700'
                            : isSurplus
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {isDeficit && <AlertTriangle className="h-3.5 w-3.5" />}
                          {item.selisihQty > 0 ? `+${item.selisihQty}` : item.selisihQty}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 align-top text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                          isDeficit
                            ? 'text-red-700'
                            : isSurplus
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {formatRupiah(item.nominalSelisih)}
                      </td>
                      <td className="py-3 pl-3 align-top">
                        {isEditable ? (
                          <input
                            type="text"
                            aria-label={`Catatan penyebab ${item.namaBarang}`}
                            value={item.catatanPenyebab}
                            onChange={(e) =>
                              updateOpnameItem(
                                activeSession.id,
                                item.id,
                                item.stokDisplay,
                                item.stokGudang,
                                e.target.value
                              )
                            }
                            placeholder={
                              isDeficit
                                ? 'Wajib jelaskan penyebab selisih minus...'
                                : 'Catatan opsional'
                            }
                            className={`w-full min-w-[190px] rounded-md border px-2.5 py-1.5 text-xs ${
                              isDeficit && !item.catatanPenyebab.trim()
                                ? 'border-red-400 bg-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          />
                        ) : (
                          <span className="text-xs text-slate-700">
                            {item.catatanPenyebab || '-'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
