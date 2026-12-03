import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Search,
  ShoppingBag,
  Sprout,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ModuleKey, PaymentMethod } from '../types/erp';
import { useErp } from '../context/ErpContext';
import {
  buildFertilizerSale,
  calculateCashierDailyClosing,
  exportToCsv,
  exportToJson,
  formatRupiah,
  getCurrentTimeHhMm,
  getTodayIso,
  validateNik,
} from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';

interface SalesModuleProps {
  subModule: 'pupuk' | 'lpg' | 'ritel' | 'kasir';
  onNavigate: (mod: ModuleKey) => void;
}

type PupukSubView = 'kasir' | 'log' | 'petani';

const COMMON_RETAIL_ITEMS = [
  'Beras Medium Cianjur 5kg',
  'Minyak Goreng Kemasan 1L',
  'Gula Pasir Curah',
  'Telur Ayam Ras',
  'Tepung Terigu Segitiga 1kg',
  'Garam Dapur Halus',
  'Kopi Kapal Api Renteng',
];

export const SalesModule: React.FC<SalesModuleProps> = ({ subModule, onNavigate }) => {
  const {
    state,
    addFarmer,
    addFertilizerSale,
    verifyRepresentativeSale,
    settleFertilizerSaleDp,
    addLpgSale,
    addRetailSale,
    addCashierClosing,
    removeCashierClosing,
  } = useErp();

  const role = state.activeRole;
  const canCreateSale = canPerform(role, 'create_sale');
  const canSettleDp = canPerform(role, 'settle_dp');
  const canManageFarmers = canPerform(role, 'manage_farmers');
  const canVerifyRep = canPerform(role, 'verify_representative_sale');
  const canDeleteClosing = canPerform(role, 'edit_targets');

  const todayStr = getTodayIso();
  const monthPrefix = todayStr.slice(0, 7);

  // ==========================================
  // SUB-MODUL 1: PUPUK BERSUBSIDI (iPubers)
  // ==========================================
  const [pupukView, setPupukView] = useState<PupukSubView>(
    canCreateSale ? 'kasir' : 'log'
  );
  const [farmerSearch, setFarmerSearch] = useState('');
  const [selectedFarmerId, setSelectedFarmerId] = useState(state.farmers[0]?.id ?? '');
  const [jenisPupuk, setJenisPupuk] = useState<
    'Urea Bersubsidi (50kg)' | 'NPK Phonska Bersubsidi (50kg)'
  >('Urea Bersubsidi (50kg)');
  const [qtySak, setQtySak] = useState('2');
  const [skemaBayar, setSkemaBayar] = useState<'Lunas' | 'DP'>('Lunas');
  const [dpNominal, setDpNominal] = useState('100000');
  const [pupukMetode, setPupukMetode] = useState<PaymentMethod>('Tunai');
  const [isPerwakilan, setIsPerwakilan] = useState(false);
  const [perwakilanNama, setPerwakilanNama] = useState('');
  const [perwakilanIdentitas, setPerwakilanIdentitas] = useState('');
  const [perwakilanAlasan, setPerwakilanAlasan] = useState('');
  const [pupukError, setPupukError] = useState('');
  const [pupukSuccess, setPupukSuccess] = useState('');

  // Farmer directory form (Manajer)
  const [newFarmerNik, setNewFarmerNik] = useState('');
  const [newFarmerNama, setNewFarmerNama] = useState('');
  const [newFarmerPoktan, setNewFarmerPoktan] = useState('');
  const [newFarmerLahan, setNewFarmerLahan] = useState('1.0');
  const [newFarmerUrea, setNewFarmerUrea] = useState('6');
  const [newFarmerNpk, setNewFarmerNpk] = useState('4');
  const [newFarmerHp, setNewFarmerHp] = useState('');
  const [farmerFormErr, setFarmerFormErr] = useState('');
  const [farmerFormOk, setFarmerFormOk] = useState('');

  const filteredFarmers = useMemo(() => {
    const q = farmerSearch.trim().toLowerCase();
    if (!q) return state.farmers;
    return state.farmers.filter(
      (f) =>
        f.nama.toLowerCase().includes(q) ||
        f.nik.includes(q) ||
        f.kelompokTani.toLowerCase().includes(q)
    );
  }, [state.farmers, farmerSearch]);

  const effectiveFarmerId = filteredFarmers.some((f) => f.id === selectedFarmerId)
    ? selectedFarmerId
    : (filteredFarmers[0]?.id ?? '');
  const selectedFarmer = state.farmers.find((f) => f.id === effectiveFarmerId);
  const hargaPerSak = jenisPupuk.startsWith('Urea') ? 112500 : 115000;
  const parsedQtySak = Math.max(0, Number(qtySak) || 0);
  const estimasiTotalPupuk = parsedQtySak * hargaPerSak;

  const unpaidDpSales = useMemo(
    () => state.fertilizerSales.filter((s) => s.statusBayar === 'Belum Lunas'),
    [state.fertilizerSales]
  );

  const handleCreateFertilizerSale = (e: React.FormEvent) => {
    e.preventDefault();
    setPupukError('');
    setPupukSuccess('');

    const result = buildFertilizerSale({
      farmer: selectedFarmer,
      jenisPupuk,
      qtySak: Number(qtySak),
      hargaPerSak,
      skemaBayar,
      dpNominal: Number(dpNominal),
      isPerwakilan,
      perwakilanNama,
      perwakilanIdentitas,
      perwakilanAlasan,
      kasir: state.activeUserName || 'Kasir KDKMP',
      metodeBayar: pupukMetode,
      tanggal: getTodayIso(),
      waktu: getCurrentTimeHhMm(),
    });

    if (!result.ok) {
      setPupukError(result.error);
      return;
    }

    addFertilizerSale(result.sale);
    setPupukSuccess(
      result.sale.statusBayar === 'Belum Lunas'
        ? `Transaksi DP ${formatRupiah(result.sale.dpDibayar)} tercatat. Sisa piutang ${formatRupiah(
            result.sale.sisaTagihan
          )} masuk daftar Tagihan Belum Lunas.`
        : `Penjualan Lunas ${formatRupiah(result.sale.totalTagihan)} berhasil dicatat.`
    );
    setIsPerwakilan(false);
    setPerwakilanNama('');
    setPerwakilanIdentitas('');
    setPerwakilanAlasan('');
  };

  const handleAddFarmer = (e: React.FormEvent) => {
    e.preventDefault();
    setFarmerFormErr('');
    setFarmerFormOk('');
    const nikCheck = validateNik(newFarmerNik);
    if (!nikCheck.valid) {
      setFarmerFormErr(nikCheck.message ?? 'NIK tidak valid');
      return;
    }
    if (!newFarmerNama.trim() || !newFarmerPoktan.trim()) {
      setFarmerFormErr('Nama petani dan Kelompok Tani wajib diisi.');
      return;
    }
    addFarmer({
      nik: newFarmerNik.trim(),
      nama: newFarmerNama.trim(),
      kelompokTani: newFarmerPoktan.trim(),
      luasLahanHa: Number(newFarmerLahan) || 1,
      kuotaUreaSak: Number(newFarmerUrea) || 6,
      kuotaNpkSak: Number(newFarmerNpk) || 4,
      noHp: newFarmerHp.trim() || '-',
    });
    setNewFarmerNik('');
    setNewFarmerNama('');
    setNewFarmerHp('');
    setFarmerFormOk('Petani baru berhasil didaftarkan ke Master iPubers.');
  };

  // ==========================================
  // SUB-MODUL 2: GAS LPG 3KG (MAP PERTAMINA)
  // ==========================================
  const MAP_PORTAL_URL = 'https://subsiditepatlpg.mypertamina.id/merchant/app';
  const [lpgKategori, setLpgKategori] = useState<'Rumah Tangga' | 'Usaha Mikro'>('Rumah Tangga');
  const [lpgQty, setLpgQty] = useState('1');
  const [lpgHarga] = useState(19000);
  const [lpgMetode, setLpgMetode] = useState<PaymentMethod>('Tunai');
  const [lpgCatatan, setLpgCatatan] = useState('');
  const [lpgError, setLpgError] = useState('');
  const [lpgSuccess, setLpgSuccess] = useState('');
  const [lpgSearch, setLpgSearch] = useState('');
  const [copiedMapLink, setCopiedMapLink] = useState(false);

  const handleCopyMapLink = async () => {
    try {
      await navigator.clipboard.writeText(MAP_PORTAL_URL);
      setCopiedMapLink(true);
      setTimeout(() => setCopiedMapLink(false), 2000);
    } catch {
      setCopiedMapLink(false);
    }
  };

  const handleCreateLpgSale = (e: React.FormEvent) => {
    e.preventDefault();
    setLpgError('');
    setLpgSuccess('');

    const qty = Number(lpgQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setLpgError('Jumlah tabung minimal 1.');
      return;
    }

    const total = qty * lpgHarga;
    addLpgSale({
      id: `LPG-${Date.now()}`,
      tanggal: getTodayIso(),
      waktu: getCurrentTimeHhMm(),
      nik: 'WEB-MAP-PERTAMINA',
      namaKtp: lpgCatatan.trim() || 'Transaksi via Web MAP Pertamina',
      kategoriKonsumen: lpgKategori,
      qtyTabung: qty,
      hargaPerTabung: lpgHarga,
      total,
      metodeBayar: lpgMetode,
      kasir: state.activeUserName || 'Kasir KDKMP',
    });

    setLpgSuccess(
      `Rekap omzet ${qty} tabung Gas LPG 3kg (${formatRupiah(total)}) berhasil disinkronkan ke kas harian.`
    );
    setLpgCatatan('');
    setLpgQty('1');
  };

  const filteredLpgSales = useMemo(() => {
    const q = lpgSearch.trim().toLowerCase();
    if (!q) return state.lpgSales;
    return state.lpgSales.filter(
      (s) => s.nik.toLowerCase().includes(q) || s.namaKtp.toLowerCase().includes(q)
    );
  }, [state.lpgSales, lpgSearch]);

  // ==========================================
  // SUB-MODUL 3: KASIR RITEL MANUAL (NON-POS)
  // ==========================================
  const [ritelTanggal, setRitelTanggal] = useState(todayStr);
  const [ritelBarang, setRitelBarang] = useState('');
  const [ritelQty, setRitelQty] = useState('1');
  const [ritelSatuan, setRitelSatuan] = useState('Pcs');
  const [ritelHarga, setRitelHarga] = useState('');
  const [ritelMetode, setRitelMetode] = useState<PaymentMethod>('Tunai');
  const [ritelCatatan, setRitelCatatan] = useState('');
  const [ritelError, setRitelError] = useState('');
  const [ritelSuccess, setRitelSuccess] = useState('');

  const ritelTotalAuto = (Number(ritelQty) || 0) * (Number(ritelHarga) || 0);

  const handleCreateRetailSale = (e: React.FormEvent) => {
    e.preventDefault();
    setRitelError('');
    setRitelSuccess('');

    if (!ritelBarang.trim()) {
      setRitelError('Nama barang wajib diisi.');
      return;
    }
    const qty = Number(ritelQty);
    const harga = Number(ritelHarga);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(harga) || harga <= 0) {
      setRitelError('Qty dan Harga Satuan harus lebih dari 0.');
      return;
    }

    const total = Math.round(qty * harga);
    addRetailSale({
      id: `RTL-${Date.now()}`,
      tanggal: ritelTanggal,
      waktu: getCurrentTimeHhMm(),
      namaBarang: ritelBarang.trim(),
      qty,
      satuan: ritelSatuan.trim() || 'Pcs',
      hargaSatuan: Math.round(harga),
      total,
      metodeBayar: ritelMetode,
      catatan: ritelCatatan.trim(),
      kasir: state.activeUserName || 'Kasir KDKMP',
    });

    setRitelSuccess(
      `Penjualan ritel manual "${ritelBarang.trim()}" (${formatRupiah(total)}) berhasil dicatat.`
    );
    setRitelBarang('');
    setRitelQty('1');
    setRitelHarga('');
    setRitelCatatan('');
  };

  // ==========================================
  // SUB-MODUL 4: OMZET KASIR HARIAN
  // ==========================================
  const [kasirTanggal, setKasirTanggal] = useState(todayStr);
  const [kasirNama, setKasirNama] = useState(state.activeUserName || 'Kasir KDKMP');
  const [kasirModalAwal, setKasirModalAwal] = useState('');
  const [kasirRealTotal, setKasirRealTotal] = useState('');
  const [kasirGabungOmzet, setKasirGabungOmzet] = useState(true);
  const [kasirCatatan, setKasirCatatan] = useState('');
  const [kasirFilterDate, setKasirFilterDate] = useState('');
  const [kasirError, setKasirError] = useState('');
  const [kasirSuccess, setKasirSuccess] = useState('');

  const parsedModalAwal = Math.max(0, Number(kasirModalAwal) || 0);
  const parsedRealTotal = Math.max(0, Number(kasirRealTotal) || 0);
  const previewOmzetKasir = Math.round(parsedRealTotal) - Math.round(parsedModalAwal);

  const handleCreateCashierClosing = (e: React.FormEvent) => {
    e.preventDefault();
    setKasirError('');
    setKasirSuccess('');

    if (kasirModalAwal.trim() === '' || kasirRealTotal.trim() === '') {
      setKasirError('Nominal Modal Awal dan Real Kas Terakhir Total wajib diisi.');
      return;
    }

    const result = calculateCashierDailyClosing({
      tanggal: kasirTanggal,
      waktu: getCurrentTimeHhMm(),
      kasir: kasirNama.trim() || state.activeUserName || 'Kasir KDKMP',
      modalAwal: Number(kasirModalAwal),
      kasTerakhirTotal: Number(kasirRealTotal),
      masukkanKeOmzet: kasirGabungOmzet,
      catatan: kasirCatatan,
    });

    if (!result.ok) {
      setKasirError(result.error);
      return;
    }

    addCashierClosing(result.closing);
    setKasirSuccess(
      `Omzet kasir tanggal ${result.closing.tanggal} sebesar ${formatRupiah(
        result.closing.omzetHarian
      )} (Real Kas ${formatRupiah(result.closing.kasTerakhirTotal)} − Modal ${formatRupiah(
        result.closing.modalAwal
      )}) berhasil disimpan.`
    );
    setKasirModalAwal('');
    setKasirRealTotal('');
    setKasirCatatan('');
  };

  const cashierClosings = state.cashierClosings ?? [];
  const filteredCashierClosings = useMemo(() => {
    if (!kasirFilterDate) return cashierClosings;
    return cashierClosings.filter((c) => c.tanggal === kasirFilterDate);
  }, [cashierClosings, kasirFilterDate]);

  const kasirTodayTotal = useMemo(
    () =>
      cashierClosings
        .filter((c) => c.tanggal === todayStr)
        .reduce((sum, c) => sum + c.omzetHarian, 0),
    [cashierClosings, todayStr]
  );

  const kasirMonthTotal = useMemo(
    () =>
      cashierClosings
        .filter((c) => c.tanggal.startsWith(monthPrefix))
        .reduce((sum, c) => sum + c.omzetHarian, 0),
    [cashierClosings, monthPrefix]
  );

  const kasirDailyAvg = useMemo(() => {
    const monthEntries = cashierClosings.filter((c) => c.tanggal.startsWith(monthPrefix));
    if (monthEntries.length === 0) return 0;
    const uniqueDays = new Set(monthEntries.map((c) => c.tanggal)).size;
    return uniqueDays > 0 ? Math.round(kasirMonthTotal / uniqueDays) : 0;
  }, [cashierClosings, kasirMonthTotal, monthPrefix]);

  return (
    <div className="space-y-6">
      {/* Main Sub-Module Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {subModule === 'pupuk' && 'Pupuk Bersubsidi (Aturan iPubers)'}
            {subModule === 'lpg' && 'Gas LPG 3kg (Aturan MAP Pertamina)'}
            {subModule === 'ritel' && 'Kasir Ritel Manual (Non-POS)'}
            {subModule === 'kasir' && 'Input Omzet Kasir Harian'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {subModule === 'pupuk' &&
              'Validasi kelompok tani iPubers, penebusan perwakilan, skema DP, & pelunasan piutang.'}
            {subModule === 'lpg' &&
              'Akses langsung web resmi Merchant Apps Pertamina (MAP) serta sinkronisasi rekap setoran tabung.'}
            {subModule === 'ritel' &&
              'Pencatatan cepat barang ritel umum agar 100% pemasukan tercatat ke kas koperasi.'}
            {subModule === 'kasir' &&
              'Hitung otomatis omzet per hari dari Real Kas Terakhir Total dikurangi Modal Awal laci kasir.'}
          </p>
        </div>

        {/* Sub-Module Switcher */}
        <div
          role="tablist"
          aria-label="Sub-Modul Penjualan"
          className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-200/80 p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subModule === 'pupuk'}
            onClick={() => onNavigate('sales-pupuk')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'pupuk'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sprout className="h-3.5 w-3.5 text-emerald-700" />
            Pupuk iPubers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subModule === 'lpg'}
            onClick={() => onNavigate('sales-lpg')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'lpg'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-amber-600" />
            Gas LPG 3kg
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subModule === 'ritel'}
            onClick={() => onNavigate('sales-ritel')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'ritel'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 text-red-700" />
            Ritel Manual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subModule === 'kasir'}
            onClick={() => onNavigate('sales-kasir')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'kasir'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="h-3.5 w-3.5 text-indigo-700" />
            Omzet Kasir Harian
          </button>
        </div>
      </div>

      {/* ================================================= */}
      {/* SUB-MODUL 1: PUPUK BERSUBSIDI (iPubers)           */}
      {/* ================================================= */}
      {subModule === 'pupuk' && (
        <div className="space-y-5">
          {/* Clean Sub-View Tabs inside Pupuk */}
          <div className="flex flex-wrap items-center gap-2">
            {canCreateSale && (
              <button
                type="button"
                onClick={() => setPupukView('kasir')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  pupukView === 'kasir'
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Sprout className="h-3.5 w-3.5" />
                Kasir &amp; Tagihan DP ({unpaidDpSales.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setPupukView('log')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                pupukView === 'log'
                  ? 'border-red-700 bg-red-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Log Penyaluran &amp; Audit ({state.fertilizerSales.length})
            </button>
            <button
              type="button"
              onClick={() => setPupukView('petani')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                pupukView === 'petani'
                  ? 'border-red-700 bg-red-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Database Kelompok Tani ({state.farmers.length})
            </button>
          </div>

          {/* VIEW 1A: Kasir Penebusan + Tagihan DP Belum Lunas */}
          {pupukView === 'kasir' && canCreateSale && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    Form Penebusan Pupuk Subsidi
                  </h2>
                  <p className="text-xs text-slate-500">
                    Hanya petani terdaftar di Database Kelompok Tani (iPubers) yang dapat menebus.
                  </p>
                </div>

                <form onSubmit={handleCreateFertilizerSale} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="farmer-search-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Cari Nama / NIK Petani Terdaftar
                    </label>
                    <div className="relative mt-1">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="farmer-search-input"
                        type="text"
                        value={farmerSearch}
                        onChange={(e) => setFarmerSearch(e.target.value)}
                        placeholder="Ketik nama petani, NIK, atau Poktan..."
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-red-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="farmer-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Pemilik Kuota Penebusan
                    </label>
                    <select
                      id="farmer-select"
                      value={effectiveFarmerId}
                      onChange={(e) => setSelectedFarmerId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                    >
                      {filteredFarmers.length === 0 ? (
                        <option value="">
                          {state.farmers.length === 0
                            ? 'Belum ada data petani terdaftar'
                            : 'Tidak ada petani ditemukan'}
                        </option>
                      ) : (
                        filteredFarmers.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.nama} — {f.kelompokTani} ({f.nik})
                          </option>
                        ))
                      )}
                    </select>
                    {selectedFarmer ? (
                      <div className="mt-1.5 text-xs text-slate-500">
                        Lahan {selectedFarmer.luasLahanHa} Ha · Kuota Urea {selectedFarmer.kuotaUreaSak} sak · Kuota NPK {selectedFarmer.kuotaNpkSak} sak
                      </div>
                    ) : (
                      state.farmers.length === 0 && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          <span>
                            Database Kelompok Tani iPubers masih kosong. Daftarkan petani terlebih dahulu.
                          </span>
                          {canManageFarmers && (
                            <button
                              type="button"
                              onClick={() => setPupukView('petani')}
                              className="font-semibold text-red-700 underline whitespace-nowrap"
                            >
                              Tambah Petani
                            </button>
                          )}
                        </div>
                      )
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={isPerwakilan}
                        onChange={(e) => setIsPerwakilan(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-700 focus:ring-red-700"
                      />
                      <span>
                        Dibeli oleh perwakilan / di luar daftar iPubers atas nama petani terdaftar
                      </span>
                    </label>

                    {isPerwakilan && (
                      <div className="space-y-2.5 border-t border-slate-200 pt-3">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="rep-nama"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Nama Pembeli Aktual
                            </label>
                            <input
                              id="rep-nama"
                              type="text"
                              value={perwakilanNama}
                              onChange={(e) => setPerwakilanNama(e.target.value)}
                              placeholder="Nama lengkap wakil"
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="rep-identitas"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              NIK / No. HP Pembeli Aktual
                            </label>
                            <input
                              id="rep-identitas"
                              type="text"
                              value={perwakilanIdentitas}
                              onChange={(e) => setPerwakilanIdentitas(e.target.value)}
                              placeholder="NIK atau No. HP aktif"
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor="rep-alasan"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Keterangan / Alasan Penebusan Perwakilan
                          </label>
                          <input
                            id="rep-alasan"
                            type="text"
                            value={perwakilanAlasan}
                            onChange={(e) => setPerwakilanAlasan(e.target.value)}
                            placeholder="Contoh: Pemilik kuota sedang di sawah / sakit"
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="jenis-pupuk"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Jenis Pupuk
                      </label>
                      <select
                        id="jenis-pupuk"
                        value={jenisPupuk}
                        onChange={(e) =>
                          setJenisPupuk(
                            e.target.value as
                              | 'Urea Bersubsidi (50kg)'
                              | 'NPK Phonska Bersubsidi (50kg)'
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Urea Bersubsidi (50kg)">
                          Urea 50kg (Rp 112.500/sak)
                        </option>
                        <option value="NPK Phonska Bersubsidi (50kg)">
                          NPK Phonska 50kg (Rp 115.000/sak)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="qty-sak" className="block text-xs font-semibold text-slate-700">
                        Jumlah (Sak)
                      </label>
                      <input
                        id="qty-sak"
                        type="number"
                        min={1}
                        step={1}
                        value={qtySak}
                        onChange={(e) => setQtySak(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="skema-bayar"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Skema Pembayaran
                      </label>
                      <select
                        id="skema-bayar"
                        value={skemaBayar}
                        onChange={(e) => setSkemaBayar(e.target.value as 'Lunas' | 'DP')}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                      >
                        <option value="Lunas">Lunas Penuh</option>
                        <option value="DP">DP (Uang Muka)</option>
                      </select>
                    </div>
                    {skemaBayar === 'DP' && (
                      <div>
                        <label
                          htmlFor="dp-nominal"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Nominal DP Masuk (Rp)
                        </label>
                        <input
                          id="dp-nominal"
                          type="number"
                          min={1}
                          step={1}
                          value={dpNominal}
                          onChange={(e) => setDpNominal(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                        />
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="pupuk-metode"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Metode Bayar
                      </label>
                      <select
                        id="pupuk-metode"
                        value={pupukMetode}
                        onChange={(e) => setPupukMetode(e.target.value as PaymentMethod)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Tunai">Tunai</option>
                        <option value="Transfer">Transfer</option>
                        <option value="QRIS">QRIS</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">
                    <span className="text-slate-300">Total Tagihan Penebusan</span>
                    <span className="font-mono text-lg font-bold tabular-nums">
                      {formatRupiah(estimasiTotalPupuk)}
                    </span>
                  </div>

                  {pupukError && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{pupukError}</span>
                    </div>
                  )}
                  {pupukSuccess && (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{pupukSuccess}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                  >
                    Catat Transaksi Pupuk iPubers
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    Tagihan Belum Lunas (Skema DP Pupuk)
                  </h2>
                  <p className="text-xs text-slate-500">
                    {unpaidDpSales.length} tagihan aktif · Total piutang{' '}
                    <span className="font-mono font-semibold text-amber-700">
                      {formatRupiah(unpaidDpSales.reduce((a, b) => a + b.sisaTagihan, 0))}
                    </span>
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {unpaidDpSales.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
                      Seluruh transaksi penebusan pupuk sudah lunas.
                    </div>
                  ) : (
                    unpaidDpSales.map((sale) => (
                      <div
                        key={sale.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {sale.petaniNama}
                            </div>
                            <div className="text-xs text-slate-500">
                              {sale.kelompokTani} · {sale.tanggal} · {sale.jenisPupuk} ({sale.qtySak} sak)
                            </div>
                            {sale.isPerwakilan && (
                              <div className="mt-1 text-xs font-medium text-amber-800">
                                Perwakilan: {sale.perwakilanNama} ({sale.perwakilanAlasan})
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-slate-500">Sisa Tagihan</div>
                            <div className="font-mono text-base font-bold text-red-700 tabular-nums">
                              {formatRupiah(sale.sisaTagihan)}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              DP: {formatRupiah(sale.dpDibayar)} / {formatRupiah(sale.totalTagihan)}
                            </div>
                          </div>
                        </div>

                        {canSettleDp && (
                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
                            <button
                              type="button"
                              onClick={() => settleFertilizerSaleDp(sale.id, 'Tunai')}
                              className="min-h-[36px] rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              Lunasi Sekarang (Tunai)
                            </button>
                            <button
                              type="button"
                              onClick={() => settleFertilizerSaleDp(sale.id, 'Transfer')}
                              className="min-h-[36px] rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                            >
                              Lunasi (Transfer)
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* VIEW 1B: Log Penyaluran & Audit Perwakilan */}
          {pupukView === 'log' && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Log Penyaluran Pupuk Bersubsidi &amp; Audit Perwakilan
                  </h2>
                  <p className="text-xs text-slate-500">
                    Menampilkan seluruh penebusan lunas, DP, dan verifikasi pembeli atas nama.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        `penyaluran-pupuk-ipubers-${monthPrefix}.csv`,
                        [
                          'ID',
                          'Tanggal',
                          'Petani',
                          'NIK',
                          'Poktan',
                          'Pupuk',
                          'Qty Sak',
                          'Total',
                          'DP Dibayar',
                          'Sisa',
                          'Status',
                          'Perwakilan',
                          'Nama Wakil',
                          'Alasan Wakil',
                          'Verifikasi Manajer',
                        ],
                        state.fertilizerSales.map((s) => [
                          s.id,
                          s.tanggal,
                          s.petaniNama,
                          s.petaniNik,
                          s.kelompokTani,
                          s.jenisPupuk,
                          s.qtySak,
                          s.totalTagihan,
                          s.dpDibayar,
                          s.sisaTagihan,
                          s.statusBayar,
                          s.isPerwakilan ? 'Ya' : 'Tidak',
                          s.perwakilanNama,
                          s.perwakilanAlasan,
                          s.verifiedByManager ? 'Terverifikasi' : 'Menunggu',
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
                      exportToJson(`penyaluran-pupuk-ipubers-${monthPrefix}.json`, state.fertilizerSales)
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Tanggal</th>
                      <th className="py-2.5 px-3">Petani Terdaftar</th>
                      <th className="py-2.5 px-3">Pupuk &amp; Qty</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Kas Masuk</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3">Keterangan Perwakilan / Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.fertilizerSales.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                          Belum ada transaksi penyaluran pupuk bersubsidi tercatat.
                        </td>
                      </tr>
                    ) : (
                      state.fertilizerSales.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {s.tanggal} · {s.waktu}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{s.petaniNama}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {s.petaniNik} · {s.kelompokTani}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700">
                          {s.jenisPupuk} ({s.qtySak} sak)
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(s.totalTagihan)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {formatRupiah(s.dpDibayar)}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                          {s.statusBayar === 'Lunas' ? (
                            <span className="text-emerald-700">Lunas</span>
                          ) : (
                            <span className="text-amber-700">
                              DP / Sisa {formatRupiah(s.sisaTagihan)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-xs">
                          {s.isPerwakilan ? (
                            <div className="space-y-1">
                              <div className="font-medium text-amber-800">
                                Atas Nama: {s.perwakilanNama} ({s.perwakilanIdentitas})
                              </div>
                              <div className="text-slate-600">Alasan: {s.perwakilanAlasan}</div>
                              {s.verifiedByManager ? (
                                <span className="font-semibold text-emerald-700">
                                  Terverifikasi Manajer
                                </span>
                              ) : canVerifyRep ? (
                                <button
                                  type="button"
                                  onClick={() => verifyRepresentativeSale(s.id)}
                                  className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                                >
                                  Verifikasi Transaksi Wakil
                                </button>
                              ) : (
                                <span className="text-amber-700">Menunggu Verifikasi Manajer</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">Penebusan Langsung Pemilik Kuota</span>
                          )}
                        </td>
                      </tr>
                    )))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* VIEW 1C: Database Kelompok Tani (iPubers) */}
          {pupukView === 'petani' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {canManageFarmers && (
                <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-4">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <UserPlus className="h-4 w-4 text-red-700" />
                    <h2 className="text-base font-bold text-slate-900">
                      Tambah Petani iPubers
                    </h2>
                  </div>
                  <form onSubmit={handleAddFarmer} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        NIK 16 Digit
                      </label>
                      <input
                        type="text"
                        maxLength={16}
                        value={newFarmerNik}
                        onChange={(e) => setNewFarmerNik(e.target.value.replace(/\D/g, ''))}
                        placeholder="320307xxxxxxxxxx"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Nama Lengkap Petani
                      </label>
                      <input
                        type="text"
                        value={newFarmerNama}
                        onChange={(e) => setNewFarmerNama(e.target.value)}
                        placeholder="Nama petani sesuai KTP"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Kelompok Tani (Poktan)
                      </label>
                      <input
                        type="text"
                        value={newFarmerPoktan}
                        onChange={(e) => setNewFarmerPoktan(e.target.value)}
                        placeholder="Contoh: Poktan Mekar Sari"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Lahan (Ha)
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          value={newFarmerLahan}
                          onChange={(e) => setNewFarmerLahan(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Kuota Urea
                        </label>
                        <input
                          type="number"
                          value={newFarmerUrea}
                          onChange={(e) => setNewFarmerUrea(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Kuota NPK
                        </label>
                        <input
                          type="number"
                          value={newFarmerNpk}
                          onChange={(e) => setNewFarmerNpk(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        No. HP Aktif
                      </label>
                      <input
                        type="text"
                        value={newFarmerHp}
                        onChange={(e) => setNewFarmerHp(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    {farmerFormErr && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                        {farmerFormErr}
                      </div>
                    )}
                    {farmerFormOk && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                        {farmerFormOk}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="min-h-[42px] w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Simpan ke Master iPubers
                    </button>
                  </form>
                </section>
              )}

              <section
                className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
                  canManageFarmers ? 'lg:col-span-8' : 'lg:col-span-12'
                }`}
              >
                <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Master Database Petani Terdaftar (iPubers)
                    </h2>
                    <p className="text-xs text-slate-500">
                      {state.farmers.length} petani aktif Desa Cikalong
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        `master-petani-ipubers-${todayStr}.csv`,
                        ['NIK', 'Nama', 'Kelompok Tani', 'Lahan (Ha)', 'Kuota Urea', 'Kuota NPK', 'No HP'],
                        state.farmers.map((f) => [
                          f.nik,
                          f.nama,
                          f.kelompokTani,
                          f.luasLahanHa,
                          f.kuotaUreaSak,
                          f.kuotaNpkSak,
                          f.noHp,
                        ])
                      )
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pr-3">NIK</th>
                        <th className="py-2.5 px-3">Nama Petani</th>
                        <th className="py-2.5 px-3">Kelompok Tani</th>
                        <th className="py-2.5 px-3 text-right">Lahan</th>
                        <th className="py-2.5 pl-3 text-right">Kuota Urea / NPK</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {state.farmers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                            Belum ada petani terdaftar pada master iPubers.
                          </td>
                        </tr>
                      ) : (
                        state.farmers.map((f) => (
                          <tr key={f.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3 font-mono text-xs text-slate-700">{f.nik}</td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-900">{f.nama}</div>
                              <div className="text-xs text-slate-500">{f.noHp}</div>
                            </td>
                            <td className="py-3 px-3 text-xs text-slate-700">{f.kelompokTani}</td>
                            <td className="py-3 px-3 text-right font-mono text-xs text-slate-700">
                              {f.luasLahanHa} Ha
                            </td>
                            <td className="py-3 pl-3 text-right font-mono text-xs font-semibold text-slate-900">
                              {f.kuotaUreaSak} / {f.kuotaNpkSak} sak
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
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-MODUL 2: GAS LPG 3KG (MAP PERTAMINA)          */}
      {/* ================================================= */}
      {subModule === 'lpg' && (
        <div className="space-y-6">
          {/* Direct Portal Link Banner */}
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-400">
                  <Flame className="h-4 w-4" />
                  <span>MERCHANT APPS PERTAMINA (MAP) RESMI</span>
                </div>
                <h2 className="text-lg font-bold text-white sm:text-xl">
                  Input Penjualan Subsidi Gas LPG 3kg Langsung di Web MAP
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Verifikasi KTP/NIK pelanggan dan pencatatan kuota subsidi Gas LPG 3kg dilakukan langsung melalui portal web resmi Pertamina. Setelah transaksi selesai, Anda dapat mencatat ringkasan jumlah tabung di bawah agar otomatis masuk ke omzet harian koperasi.
                </p>
                <div className="pt-1 font-mono text-xs text-slate-400 break-all">
                  URL: https://subsiditepatlpg.mypertamina.id/merchant/app
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col shrink-0">
                <a
                  href={MAP_PORTAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-red-700 whitespace-nowrap"
                >
                  Buka Web MAP Pertamina
                  <ExternalLink className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyMapLink}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                >
                  {copiedMapLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Link Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Salin Alamat Web MAP
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {canCreateSale && (
              <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-slate-900">
                    Rekap Omzet Harian Gas LPG 3kg
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Catat ringkasan jumlah tabung terjual dari Web MAP agar masuk ke laporan omzet &amp; kas KDKMP.
                  </p>
                </div>

                <form onSubmit={handleCreateLpgSale} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="lpg-kategori"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Kategori Pembeli
                      </label>
                      <select
                        id="lpg-kategori"
                        value={lpgKategori}
                        onChange={(e) =>
                          setLpgKategori(e.target.value as 'Rumah Tangga' | 'Usaha Mikro')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Rumah Tangga">Rumah Tangga</option>
                        <option value="Usaha Mikro">Usaha Mikro</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="lpg-qty" className="block text-xs font-semibold text-slate-700">
                        Jumlah Tabung (@ Rp 19.000)
                      </label>
                      <input
                        id="lpg-qty"
                        type="number"
                        min={1}
                        step={1}
                        value={lpgQty}
                        onChange={(e) => setLpgQty(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lpg-metode" className="block text-xs font-semibold text-slate-700">
                      Metode Pembayaran
                    </label>
                    <select
                      id="lpg-metode"
                      value={lpgMetode}
                      onChange={(e) => setLpgMetode(e.target.value as PaymentMethod)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Tunai">Tunai</option>
                      <option value="QRIS">QRIS</option>
                      <option value="Transfer">Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lpg-catatan" className="block text-xs font-semibold text-slate-700">
                      Keterangan / Referensi MAP (Opsional)
                    </label>
                    <input
                      id="lpg-catatan"
                      type="text"
                      value={lpgCatatan}
                      onChange={(e) => setLpgCatatan(e.target.value)}
                      placeholder="Contoh: Setoran shift pagi via Web MAP"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-700 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">
                    <span className="text-slate-300">Total Masuk Kas</span>
                    <span className="font-mono text-lg font-bold tabular-nums">
                      {formatRupiah((Number(lpgQty) || 0) * lpgHarga)}
                    </span>
                  </div>

                  {lpgError && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{lpgError}</span>
                    </div>
                  )}
                  {lpgSuccess && (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{lpgSuccess}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                  >
                    Simpan Rekap Omzet Gas 3kg
                  </button>
                </form>
              </section>
            )}

            <section
              className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
                canCreateSale ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Log Rekap Penyaluran Gas LPG 3kg
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total tersalurkan:{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {filteredLpgSales.reduce((a, b) => a + b.qtyTabung, 0)} tabung
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={lpgSearch}
                    onChange={(e) => setLpgSearch(e.target.value)}
                    placeholder="Cari catatan / ref..."
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs focus:border-red-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        `distribusi-lpg3kg-map-${monthPrefix}.csv`,
                        ['ID', 'Tanggal', 'Waktu', 'Referensi/NIK', 'Keterangan', 'Kategori', 'Qty', 'Total', 'Metode', 'Kasir'],
                        filteredLpgSales.map((s) => [
                          s.id,
                          s.tanggal,
                          s.waktu,
                          s.nik,
                          s.namaKtp,
                          s.kategoriKonsumen,
                          s.qtyTabung,
                          s.total,
                          s.metodeBayar,
                          s.kasir,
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
                      exportToJson(`distribusi-lpg3kg-map-${monthPrefix}.json`, filteredLpgSales)
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-2">Tanggal</th>
                      <th className="py-2.5 px-2">Keterangan / Sumber</th>
                      <th className="py-2.5 px-2">Kategori</th>
                      <th className="py-2.5 px-2 text-right">Qty</th>
                      <th className="py-2.5 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLpgSales.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                          Belum ada rekap penyaluran Gas LPG 3kg tercatat.
                        </td>
                      </tr>
                    ) : (
                      filteredLpgSales.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-2 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {s.tanggal} · {s.waktu}
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-semibold text-slate-900 text-xs sm:text-sm">{s.namaKtp}</div>
                            <div className="font-mono text-[11px] text-slate-500">{s.nik}</div>
                          </td>
                          <td className="py-3 px-2 text-xs text-slate-600 whitespace-nowrap">{s.kategoriKonsumen}</td>
                          <td className="py-3 px-2 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {s.qtyTabung} tbg
                          </td>
                          <td className="py-3 pl-2 text-right font-mono text-xs sm:text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(s.total)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-MODUL 3: KASIR RITEL MANUAL (NON-POS)         */}
      {/* ================================================= */}
      {subModule === 'ritel' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canCreateSale && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Input Penjualan Ritel Manual
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Barang ritel di luar daftar POS agar seluruh pemasukan tercatat rapi.
                </p>
              </div>

              <form onSubmit={handleCreateRetailSale} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ritel-tanggal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Tanggal Transaksi
                    </label>
                    <input
                      id="ritel-tanggal"
                      type="date"
                      value={ritelTanggal}
                      onChange={(e) => setRitelTanggal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ritel-metode"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Metode Bayar
                    </label>
                    <select
                      id="ritel-metode"
                      value={ritelMetode}
                      onChange={(e) => setRitelMetode(e.target.value as PaymentMethod)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Tunai">Tunai</option>
                      <option value="Transfer">Transfer</option>
                      <option value="QRIS">QRIS</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ritel-barang"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nama Barang (Ketik Bebas / Pilih Saran)
                  </label>
                  <input
                    id="ritel-barang"
                    list="retail-item-suggestions"
                    type="text"
                    value={ritelBarang}
                    onChange={(e) => setRitelBarang(e.target.value)}
                    placeholder="Contoh: Beras Medium Cianjur 5kg"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-700 focus:outline-none"
                  />
                  <datalist id="retail-item-suggestions">
                    {COMMON_RETAIL_ITEMS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="ritel-qty" className="block text-xs font-semibold text-slate-700">
                      Qty
                    </label>
                    <input
                      id="ritel-qty"
                      type="number"
                      min={1}
                      step="any"
                      value={ritelQty}
                      onChange={(e) => setRitelQty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ritel-satuan"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Satuan
                    </label>
                    <input
                      id="ritel-satuan"
                      type="text"
                      value={ritelSatuan}
                      onChange={(e) => setRitelSatuan(e.target.value)}
                      placeholder="Kg / Pcs"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ritel-harga"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Harga Satuan
                    </label>
                    <input
                      id="ritel-harga"
                      type="number"
                      min={1}
                      step={1}
                      value={ritelHarga}
                      onChange={(e) => setRitelHarga(e.target.value)}
                      placeholder="17500"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ritel-catatan"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Catatan (Opsional)
                  </label>
                  <input
                    id="ritel-catatan"
                    type="text"
                    value={ritelCatatan}
                    onChange={(e) => setRitelCatatan(e.target.value)}
                    placeholder="Pembeli atau keterangan tambahan"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">
                  <span className="text-slate-300">Total Otomatis</span>
                  <span className="font-mono text-lg font-bold tabular-nums">
                    {formatRupiah(ritelTotalAuto)}
                  </span>
                </div>

                {ritelError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    {ritelError}
                  </div>
                )}
                {ritelSuccess && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    {ritelSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                >
                  Simpan Penjualan Ritel Manual
                </button>
              </form>
            </section>
          )}

          <section
            className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
              canCreateSale ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Rekap Penjualan Ritel Manual (Non-POS)
                </h2>
                <p className="text-xs text-slate-500">
                  Total nilai tercatat:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {formatRupiah(state.retailSales.reduce((a, b) => a + b.total, 0))}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    exportToCsv(
                      `penjualan-ritel-manual-${monthPrefix}.csv`,
                      ['ID', 'Tanggal', 'Waktu', 'Barang', 'Qty', 'Satuan', 'Harga', 'Total', 'Metode', 'Catatan', 'Kasir'],
                      state.retailSales.map((r) => [
                        r.id,
                        r.tanggal,
                        r.waktu,
                        r.namaBarang,
                        r.qty,
                        r.satuan,
                        r.hargaSatuan,
                        r.total,
                        r.metodeBayar,
                        r.catatan,
                        r.kasir,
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
                    exportToJson(`penjualan-ritel-manual-${monthPrefix}.json`, state.retailSales)
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Tanggal</th>
                    <th className="py-2.5 px-3">Nama Barang</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Harga</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 pl-3">Metode &amp; Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.retailSales.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        Belum ada transaksi penjualan ritel manual tercatat.
                      </td>
                    </tr>
                  ) : (
                    state.retailSales.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {r.tanggal} · {r.waktu}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">{r.namaBarang}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {r.qty} {r.satuan}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatRupiah(r.hargaSatuan)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(r.total)}
                        </td>
                        <td className="py-3 pl-3 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{r.metodeBayar}</span>
                          {r.catatan ? ` · ${r.catatan}` : ''}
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

      {/* ================================================= */}
      {/* SUB-MODUL 4: OMZET KASIR HARIAN                   */}
      {/* ================================================= */}
      {subModule === 'kasir' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canCreateSale && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Input Omzet Kasir Setiap Hari
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Masukkan total Real Kas Terakhir dan Modal Awal laci untuk menghitung omzet harian otomatis.
                </p>
              </div>

              <form onSubmit={handleCreateCashierClosing} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="kasir-tanggal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Tanggal Tutup Kasir
                    </label>
                    <input
                      id="kasir-tanggal"
                      type="date"
                      value={kasirTanggal}
                      onChange={(e) => setKasirTanggal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kasir-petugas"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nama Petugas / Shift Kasir
                    </label>
                    <input
                      id="kasir-petugas"
                      type="text"
                      value={kasirNama}
                      onChange={(e) => setKasirNama(e.target.value)}
                      placeholder="Contoh: Kasir Shift Pagi"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="kasir-real-total"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Real Kas Terakhir Total (Rp)
                  </label>
                  <input
                    id="kasir-real-total"
                    type="number"
                    min={0}
                    step={1}
                    value={kasirRealTotal}
                    onChange={(e) => setKasirRealTotal(e.target.value)}
                    placeholder="Contoh: 2850000"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm font-semibold focus:border-red-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Total keseluruhan uang riil di laci/kas kasir saat tutup operasional.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="kasir-modal-awal"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Dikurangi Modal Awal Kasir (Rp)
                  </label>
                  <input
                    id="kasir-modal-awal"
                    type="number"
                    min={0}
                    step={1}
                    value={kasirModalAwal}
                    onChange={(e) => setKasirModalAwal(e.target.value)}
                    placeholder="Contoh: 500000"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm font-semibold focus:border-red-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Uang kembalian/modal awal laci sebelum toko melayani transaksi hari ini.
                  </p>
                </div>

                {/* Live Calculation Breakdown Card */}
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-white space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Real Kas Terakhir Total</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatRupiah(parsedRealTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Dikurangi Modal Awal</span>
                    <span className="font-mono font-semibold text-amber-300 tabular-nums">
                      − {formatRupiah(parsedModalAwal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-700 pt-2.5">
                    <span className="text-xs font-bold tracking-wide text-slate-200 uppercase">
                      Omzet Kasir Per Hari
                    </span>
                    <span
                      className={`font-mono text-xl font-bold tabular-nums ${
                        previewOmzetKasir > 0
                          ? 'text-emerald-400'
                          : previewOmzetKasir < 0
                          ? 'text-red-400'
                          : 'text-white'
                      }`}
                    >
                      {formatRupiah(previewOmzetKasir)}
                    </span>
                  </div>
                  {previewOmzetKasir < 0 && (
                    <div className="text-[11px] font-medium text-red-300">
                      Perhatian: Real kas lebih kecil dari modal awal (selisih minus).
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={kasirGabungOmzet}
                    onChange={(e) => setKasirGabungOmzet(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-red-700"
                  />
                  <span>
                    <span className="font-semibold text-slate-900">
                      Gabungkan ke Total Omzet &amp; Target Harian
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Hilangkan centang jika laci kasir sudah termasuk transaksi Pupuk/Gas/Ritel yang diinput di tab lain.
                    </span>
                  </span>
                </label>

                <div>
                  <label
                    htmlFor="kasir-catatan"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Catatan / Keterangan (Opsional)
                  </label>
                  <input
                    id="kasir-catatan"
                    type="text"
                    value={kasirCatatan}
                    onChange={(e) => setKasirCatatan(e.target.value)}
                    placeholder="Contoh: Tutup kasir sore, uang pecahan lengkap"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-700 focus:outline-none"
                  />
                </div>

                {kasirError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{kasirError}</span>
                  </div>
                )}
                {kasirSuccess && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{kasirSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                >
                  Simpan Omzet Kasir Harian
                </button>
              </form>
            </section>
          )}

          <div className={`space-y-6 ${canCreateSale ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
            {/* Daily & Monthly Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <div className="text-xs font-medium text-slate-500">
                  Omzet Kasir Hari Ini ({todayStr})
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {formatRupiah(kasirTodayTotal)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <div className="text-xs font-medium text-slate-500">
                  Total Omzet Kasir Bulan Ini
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-emerald-700 tabular-nums">
                  {formatRupiah(kasirMonthTotal)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <div className="text-xs font-medium text-slate-500">
                  Rata-Rata Omzet / Hari
                </div>
                <div className="mt-1.5 font-mono text-xl font-bold text-indigo-700 tabular-nums">
                  {formatRupiah(kasirDailyAvg)}
                </div>
              </div>
            </div>

            {/* Daily Closing History Table */}
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Riwayat Omzet Kasir Per Hari
                  </h2>
                  <p className="text-xs text-slate-500">
                    {filteredCashierClosings.length} catatan setoran kasir harian
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    type="date"
                    aria-label="Filter Tanggal Omzet Kasir"
                    value={kasirFilterDate}
                    onChange={(e) => setKasirFilterDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs focus:border-red-700 focus:outline-none"
                  />
                  {kasirFilterDate && (
                    <button
                      type="button"
                      onClick={() => setKasirFilterDate('')}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Semua
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        `omzet-kasir-harian-${monthPrefix}.csv`,
                        [
                          'ID',
                          'Tanggal',
                          'Waktu',
                          'Kasir',
                          'Real Kas Terakhir',
                          'Modal Awal',
                          'Omzet Per Hari',
                          'Gabung Omzet Utama',
                          'Catatan',
                        ],
                        filteredCashierClosings.map((c) => [
                          c.id,
                          c.tanggal,
                          c.waktu,
                          c.kasir,
                          c.kasTerakhirTotal,
                          c.modalAwal,
                          c.omzetHarian,
                          c.masukkanKeOmzet ? 'Ya' : 'Rekonsiliasi Saja',
                          c.catatan,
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
                      exportToJson(`omzet-kasir-harian-${monthPrefix}.json`, filteredCashierClosings)
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[480px] md:min-w-0 border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-2">Tanggal &amp; Kasir</th>
                      <th className="py-2.5 px-2 text-right">Real Kas</th>
                      <th className="py-2.5 px-2 text-right">Modal Awal</th>
                      <th className="py-2.5 px-2 text-right">Omzet / Hari</th>
                      <th className="py-2.5 pl-2">Status &amp; Catatan</th>
                      {canDeleteClosing && <th className="py-2.5 pl-2 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCashierClosings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={canDeleteClosing ? 6 : 5}
                          className="py-10 text-center text-sm text-slate-500"
                        >
                          Belum ada inputan omzet kasir harian tercatat.
                        </td>
                      </tr>
                    ) : (
                      filteredCashierClosings.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-2">
                            <div className="font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                              {c.tanggal} · {c.waktu}
                            </div>
                            <div className="text-xs text-slate-600">{c.kasir}</div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(c.kasTerakhirTotal)}
                          </td>
                          <td className="py-3 px-2 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatRupiah(c.modalAwal)}
                          </td>
                          <td
                            className={`py-3 px-2 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                              c.omzetHarian > 0
                                ? 'text-emerald-700'
                                : c.omzetHarian < 0
                                ? 'text-red-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {formatRupiah(c.omzetHarian)}
                          </td>
                          <td className="py-3 pl-2 text-xs">
                            <div
                              className={`font-semibold ${
                                c.masukkanKeOmzet ? 'text-indigo-700' : 'text-slate-500'
                              }`}
                            >
                              {c.masukkanKeOmzet ? 'Masuk Omzet Harian' : 'Rekonsiliasi Laci'}
                            </div>
                            {c.catatan && (
                              <div className="text-slate-500 break-words">{c.catatan}</div>
                            )}
                          </td>
                          {canDeleteClosing && (
                            <td className="py-3 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => removeCashierClosing(c.id)}
                                aria-label={`Hapus omzet kasir ${c.tanggal}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
