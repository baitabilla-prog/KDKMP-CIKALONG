import {
  AttendanceRecord,
  CashierDailyClosing,
  DayOffSwapRequest,
  ErpState,
  Farmer,
  FertilizerSale,
  InboundRecord,
  LpgSale,
  PaymentMethod,
  StaffMember,
  StockOpnameItem,
  TargetConfig,
} from '../types/erp';

export const LPG_MONTHLY_LIMIT: Record<'Rumah Tangga' | 'Usaha Mikro', number> = {
  'Rumah Tangga': 4,
  'Usaha Mikro': 8,
};

export function formatRupiah(amount: number): string {
  const isNegative = amount < 0;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(Math.round(amount)));
  return isNegative ? `-${absFormatted}` : absFormatted;
}

export function getTodayIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeHhMm(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function validateNik(nik: string): { valid: boolean; message?: string } {
  const cleaned = nik.trim();
  if (!/^\d{16}$/.test(cleaned)) {
    return {
      valid: false,
      message: 'NIK wajib terdiri dari tepat 16 digit angka sesuai KTP.',
    };
  }
  return { valid: true };
}

export interface CreateFertilizerSaleInput {
  farmer: Farmer | undefined;
  jenisPupuk: 'Urea Bersubsidi (50kg)' | 'NPK Phonska Bersubsidi (50kg)';
  qtySak: number;
  hargaPerSak: number;
  skemaBayar: 'Lunas' | 'DP';
  dpNominal: number;
  isPerwakilan: boolean;
  perwakilanNama: string;
  perwakilanIdentitas: string;
  perwakilanAlasan: string;
  kasir: string;
  metodeBayar: PaymentMethod;
  tanggal: string;
  waktu: string;
}

export function buildFertilizerSale(
  input: CreateFertilizerSaleInput
): { ok: true; sale: FertilizerSale } | { ok: false; error: string } {
  if (!input.farmer) {
    return { ok: false, error: 'Pilih petani terdaftar dari Database Kelompok Tani (iPubers).' };
  }
  if (!Number.isFinite(input.qtySak) || input.qtySak <= 0) {
    return { ok: false, error: 'Jumlah sak pupuk harus lebih dari 0.' };
  }
  if (!Number.isFinite(input.hargaPerSak) || input.hargaPerSak <= 0) {
    return { ok: false, error: 'Harga per sak harus valid.' };
  }

  if (input.isPerwakilan) {
    if (
      !input.perwakilanNama.trim() ||
      !input.perwakilanIdentitas.trim() ||
      !input.perwakilanAlasan.trim()
    ) {
      return {
        ok: false,
        error:
          'Pembelian perwakilan/atas nama wajib mengisi Nama Pembeli Aktual, NIK/No. HP, dan Alasan penebusan.',
      };
    }
  }

  const totalTagihan = Math.round(input.qtySak * input.hargaPerSak);
  let dpDibayar = totalTagihan;
  let sisaTagihan = 0;
  let statusBayar: 'Lunas' | 'Belum Lunas' = 'Lunas';

  if (input.skemaBayar === 'DP') {
    if (!Number.isFinite(input.dpNominal) || input.dpNominal <= 0) {
      return { ok: false, error: 'Nominal DP (Uang Muka) harus lebih dari Rp 0.' };
    }
    if (input.dpNominal >= totalTagihan) {
      return {
        ok: false,
        error: 'Nominal DP sama atau melebihi total tagihan. Gunakan skema pembayaran Lunas.',
      };
    }
    dpDibayar = Math.round(input.dpNominal);
    sisaTagihan = totalTagihan - dpDibayar;
    statusBayar = 'Belum Lunas';
  }

  const sale: FertilizerSale = {
    id: `PPK-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    tanggal: input.tanggal,
    waktu: input.waktu,
    petaniId: input.farmer.id,
    petaniNama: input.farmer.nama,
    petaniNik: input.farmer.nik,
    kelompokTani: input.farmer.kelompokTani,
    jenisPupuk: input.jenisPupuk,
    qtySak: input.qtySak,
    hargaPerSak: input.hargaPerSak,
    totalTagihan,
    skemaBayar: input.skemaBayar,
    dpDibayar,
    sisaTagihan,
    statusBayar,
    isPerwakilan: input.isPerwakilan,
    perwakilanNama: input.isPerwakilan ? input.perwakilanNama.trim() : '',
    perwakilanIdentitas: input.isPerwakilan ? input.perwakilanIdentitas.trim() : '',
    perwakilanAlasan: input.isPerwakilan ? input.perwakilanAlasan.trim() : '',
    verifiedByManager: !input.isPerwakilan,
    kasir: input.kasir,
    metodeBayar: input.metodeBayar,
    riwayatPelunasan: [
      {
        tanggal: input.tanggal,
        nominal: dpDibayar,
        petugas: input.kasir,
        metode: input.metodeBayar,
      },
    ],
  };

  return { ok: true, sale };
}

export function settleFertilizerDp(
  sale: FertilizerSale,
  tanggalPelunasan: string,
  petugas: string,
  metode: PaymentMethod = 'Tunai'
): FertilizerSale {
  if (sale.statusBayar === 'Lunas' || sale.sisaTagihan <= 0) {
    return sale;
  }
  const pelunasanNominal = sale.sisaTagihan;
  return {
    ...sale,
    dpDibayar: sale.totalTagihan,
    sisaTagihan: 0,
    statusBayar: 'Lunas',
    riwayatPelunasan: [
      ...sale.riwayatPelunasan,
      {
        tanggal: tanggalPelunasan,
        nominal: pelunasanNominal,
        petugas,
        metode,
      },
    ],
  };
}

export function checkLpgMonthlyQuota(
  lpgSales: LpgSale[],
  nik: string,
  kategori: 'Rumah Tangga' | 'Usaha Mikro',
  requestedQty: number,
  monthPrefix: string
): { allowed: boolean; usedThisMonth: number; limit: number; message?: string } {
  const limit = LPG_MONTHLY_LIMIT[kategori];
  const cleanedNik = nik.trim();
  const usedThisMonth = lpgSales
    .filter((s) => s.nik === cleanedNik && s.tanggal.startsWith(monthPrefix))
    .reduce((acc, s) => acc + s.qtyTabung, 0);

  if (usedThisMonth + requestedQty > limit) {
    return {
      allowed: false,
      usedThisMonth,
      limit,
      message: `NIK ${cleanedNik} sudah mengambil ${usedThisMonth} tabung pada bulan ini. Batas kewajaran kategori ${kategori} adalah ${limit} tabung/bulan.`,
    };
  }

  return {
    allowed: true,
    usedThisMonth,
    limit,
  };
}

export function calculateOpnameRow(
  item: Pick<
    StockOpnameItem,
    'id' | 'namaBarang' | 'satuan' | 'hargaPokok' | 'stokSistem' | 'catatanPenyebab'
  > & {
    stokDisplay?: number;
    stokGudang?: number;
    stokFisik?: number;
  }
): StockOpnameItem {
  const hasBreakdown =
    item.stokDisplay !== undefined || item.stokGudang !== undefined;
  const stokDisplay = hasBreakdown
    ? Math.max(0, Math.round(item.stokDisplay ?? 0))
    : Math.max(0, Math.round(item.stokFisik ?? 0));
  const stokGudang = hasBreakdown
    ? Math.max(0, Math.round(item.stokGudang ?? 0))
    : 0;
  const stokFisik = hasBreakdown
    ? stokDisplay + stokGudang
    : Math.max(0, Math.round(item.stokFisik ?? 0));
  const selisihQty = stokFisik - item.stokSistem;
  const nominalSelisih = selisihQty * item.hargaPokok;
  return {
    id: item.id,
    namaBarang: item.namaBarang,
    satuan: item.satuan,
    hargaPokok: item.hargaPokok,
    stokSistem: item.stokSistem,
    stokDisplay,
    stokGudang,
    stokFisik,
    selisihQty,
    nominalSelisih,
    catatanPenyebab: item.catatanPenyebab,
  };
}

export interface CreateCashierClosingInput {
  tanggal: string;
  waktu: string;
  kasir: string;
  modalAwal: number;
  kasTerakhirTotal: number;
  masukkanKeOmzet: boolean;
  catatan: string;
}

export function calculateCashierDailyClosing(
  input: CreateCashierClosingInput
): { ok: true; closing: CashierDailyClosing } | { ok: false; error: string } {
  if (!input.tanggal.trim()) {
    return { ok: false, error: 'Tanggal tutup kasir wajib diisi.' };
  }
  if (!Number.isFinite(input.modalAwal) || input.modalAwal < 0) {
    return { ok: false, error: 'Modal awal kasir harus berupa angka 0 atau lebih.' };
  }
  if (!Number.isFinite(input.kasTerakhirTotal) || input.kasTerakhirTotal < 0) {
    return { ok: false, error: 'Real kas terakhir total harus berupa angka 0 atau lebih.' };
  }

  const modalAwal = Math.round(input.modalAwal);
  const kasTerakhirTotal = Math.round(input.kasTerakhirTotal);
  const omzetHarian = kasTerakhirTotal - modalAwal;

  return {
    ok: true,
    closing: {
      id: `KSR-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      tanggal: input.tanggal.trim(),
      waktu: input.waktu.trim(),
      kasir: input.kasir.trim() || 'Kasir KDKMP',
      modalAwal,
      kasTerakhirTotal,
      omzetHarian,
      masukkanKeOmzet: input.masukkanKeOmzet,
      catatan: input.catatan.trim(),
    },
  };
}

export interface DailyFinancialSummary {
  todayOmzetPupuk: number;
  todayOmzetGas: number;
  todayOmzetRitel: number;
  todayOmzetKasir: number;
  todayTotalOmzet: number;
  todayKasRiilMasuk: number;
  targetHarian: number;
  targetProgressPct: number;
  targetDiff: number;
  monthTotalOmzet: number;
  monthTotalExpenses: number;
  totalPiutangDp: number;
  unpaidDpCount: number;
}

export function getDailyTargetForDate(
  targetConfig: TargetConfig,
  dateIso: string
): number {
  const custom = targetConfig.dailyTargets?.[dateIso];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom > 0) {
    return custom;
  }
  return targetConfig.targetHarian;
}

export function computeFinancialSummary(
  state: Pick<
    ErpState,
    'fertilizerSales' | 'lpgSales' | 'retailSales' | 'expenses' | 'targetConfig'
  > & { cashierClosings?: CashierDailyClosing[] },
  todayStr: string,
  monthPrefix: string
): DailyFinancialSummary {
  // Omzet Pupuk hari ini dihitung berdasarkan nilai transaksi (atau kas masuk DP + pelunasan).
  // Untuk transparansi akuntansi koperasi:
  // - Omzet Penjualan Harian = nilai penjualan pupuk + Gas 3kg + Ritel Manual + Omzet Kasir Harian (yang digabung)
  // - Kas Riil Masuk Hari Ini = seluruh pembayaran DP/Lunas/Pelunasan pupuk bertanggal hari ini + Gas 3kg + Ritel Manual + Omzet Kasir Harian
  const todayOmzetPupuk = state.fertilizerSales
    .filter((s) => s.tanggal === todayStr)
    .reduce((sum, s) => sum + s.totalTagihan, 0);

  const todayKasPupuk = state.fertilizerSales.reduce((sum, s) => {
    const masukHariIni = s.riwayatPelunasan
      .filter((p) => p.tanggal === todayStr)
      .reduce((acc, p) => acc + p.nominal, 0);
    return sum + masukHariIni;
  }, 0);

  const todayOmzetGas = state.lpgSales
    .filter((s) => s.tanggal === todayStr)
    .reduce((sum, s) => sum + s.total, 0);

  const todayOmzetRitel = state.retailSales
    .filter((s) => s.tanggal === todayStr)
    .reduce((sum, s) => sum + s.total, 0);

  const closings = state.cashierClosings ?? [];
  const todayOmzetKasir = closings
    .filter((c) => c.tanggal === todayStr && c.masukkanKeOmzet)
    .reduce((sum, c) => sum + c.omzetHarian, 0);

  const todayTotalOmzet = todayOmzetPupuk + todayOmzetGas + todayOmzetRitel + todayOmzetKasir;
  const todayKasRiilMasuk = todayKasPupuk + todayOmzetGas + todayOmzetRitel + todayOmzetKasir;

  const targetHarian = getDailyTargetForDate(state.targetConfig, todayStr);
  const targetProgressPct =
    targetHarian > 0 ? Math.min(100, Math.round((todayTotalOmzet / targetHarian) * 100)) : 0;
  const targetDiff = todayTotalOmzet - targetHarian;

  const monthPupuk = state.fertilizerSales
    .filter((s) => s.tanggal.startsWith(monthPrefix))
    .reduce((sum, s) => sum + s.totalTagihan, 0);
  const monthGas = state.lpgSales
    .filter((s) => s.tanggal.startsWith(monthPrefix))
    .reduce((sum, s) => sum + s.total, 0);
  const monthRitel = state.retailSales
    .filter((s) => s.tanggal.startsWith(monthPrefix))
    .reduce((sum, s) => sum + s.total, 0);
  const monthKasir = closings
    .filter((c) => c.tanggal.startsWith(monthPrefix) && c.masukkanKeOmzet)
    .reduce((sum, c) => sum + c.omzetHarian, 0);

  const monthTotalOmzet = monthPupuk + monthGas + monthRitel + monthKasir;
  const monthTotalExpenses = state.expenses
    .filter((e) => e.tanggal.startsWith(monthPrefix))
    .reduce((sum, e) => sum + e.nominal, 0);

  const unpaidDpSales = state.fertilizerSales.filter((s) => s.statusBayar === 'Belum Lunas');
  const totalPiutangDp = unpaidDpSales.reduce((sum, s) => sum + s.sisaTagihan, 0);

  return {
    todayOmzetPupuk,
    todayOmzetGas,
    todayOmzetRitel,
    todayOmzetKasir,
    todayTotalOmzet,
    todayKasRiilMasuk,
    targetHarian,
    targetProgressPct,
    targetDiff,
    monthTotalOmzet,
    monthTotalExpenses,
    totalPiutangDp,
    unpaidDpCount: unpaidDpSales.length,
  };
}

export interface MonthlyResumeReport {
  monthPrefix: string;
  omzetPupuk: number;
  omzetGas: number;
  omzetRitel: number;
  omzetKasir: number;
  totalOmzet: number;
  kasRiilMasuk: number;
  piutangDpPupuk: number;
  totalBiayaOperasional: number;
  kerugianOpname: number;
  surplusOpname: number;
  saldoBersihOperasional: number;
  // Subsidi
  pupukTotalSak: number;
  pupukTxCount: number;
  pupukLunasCount: number;
  pupukDpCount: number;
  pupukPerwakilanCount: number;
  gasTotalTabung: number;
  gasTxCount: number;
  // Gudang & Stok
  inboundBySupplier: Array<{
    namaPt: string;
    totalQty: number;
    pengirimanCount: number;
    masalahCount: number;
  }>;
  inboundIssueNotes: InboundRecord[];
  opnameSessionsCount: number;
  opnameWeeklyRecap: Array<{
    id: string;
    periodeLabel: string;
    tanggal: string;
    statusFinal: string;
    totalSelisihNominal: number;
    itemDefisitCount: number;
  }>;
  // SDM & Fasilitas
  attendanceSummary: {
    totalLogs: number;
    hadirCount: number;
    terlambatCount: number;
    izinSakitCount: number;
    persentaseKehadiran: number;
  };
  swapsApprovedCount: number;
  swapsPendingCount: number;
  facilitySummary: {
    total: number;
    dilaporkan: number;
    sedangDiperbaiki: number;
    selesai: number;
  };
}

export function computeMonthlyResume(
  state: ErpState,
  year: number,
  month: number
): MonthlyResumeReport {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

  const monthFertilizer = state.fertilizerSales.filter((s) => s.tanggal.startsWith(monthPrefix));
  const monthLpg = state.lpgSales.filter((s) => s.tanggal.startsWith(monthPrefix));
  const monthRetail = state.retailSales.filter((s) => s.tanggal.startsWith(monthPrefix));
  const monthCashierClosings = (state.cashierClosings ?? []).filter(
    (c) => c.tanggal.startsWith(monthPrefix) && c.masukkanKeOmzet
  );
  const monthExpenses = state.expenses.filter((e) => e.tanggal.startsWith(monthPrefix));
  const monthInbound = state.inboundRecords.filter((r) => r.tanggal.startsWith(monthPrefix));
  const monthOpnames = state.opnameSessions.filter(
    (o) => o.tahun === year && o.bulan === month
  );
  const monthAttendance = state.attendanceRecords.filter((a) =>
    a.tanggal.startsWith(monthPrefix)
  );
  const monthSwaps = state.dayOffSwaps.filter(
    (sw) =>
      sw.tanggalPengajuan.startsWith(monthPrefix) ||
      sw.tanggalPengganti.startsWith(monthPrefix)
  );
  const monthFacilities = state.facilityReports.filter((f) =>
    f.tanggalLapor.startsWith(monthPrefix)
  );

  const omzetPupuk = monthFertilizer.reduce((sum, s) => sum + s.totalTagihan, 0);
  const omzetGas = monthLpg.reduce((sum, s) => sum + s.total, 0);
  const omzetRitel = monthRetail.reduce((sum, s) => sum + s.total, 0);
  const omzetKasir = monthCashierClosings.reduce((sum, c) => sum + c.omzetHarian, 0);
  const totalOmzet = omzetPupuk + omzetGas + omzetRitel + omzetKasir;

  const kasPupukMonth = state.fertilizerSales.reduce((sum, s) => {
    const payments = s.riwayatPelunasan
      .filter((p) => p.tanggal.startsWith(monthPrefix))
      .reduce((acc, p) => acc + p.nominal, 0);
    return sum + payments;
  }, 0);
  const kasRiilMasuk = kasPupukMonth + omzetGas + omzetRitel + omzetKasir;

  const piutangDpPupuk = monthFertilizer
    .filter((s) => s.statusBayar === 'Belum Lunas')
    .reduce((sum, s) => sum + s.sisaTagihan, 0);

  const totalBiayaOperasional = monthExpenses.reduce((sum, e) => sum + e.nominal, 0);

  let kerugianOpname = 0;
  let surplusOpname = 0;
  const opnameWeeklyRecap = monthOpnames.map((session) => {
    let totalSelisihNominal = 0;
    let itemDefisitCount = 0;
    for (const item of session.items) {
      totalSelisihNominal += item.nominalSelisih;
      if (item.nominalSelisih < 0) {
        kerugianOpname += Math.abs(item.nominalSelisih);
        itemDefisitCount += 1;
      } else if (item.nominalSelisih > 0) {
        surplusOpname += item.nominalSelisih;
      }
    }
    return {
      id: session.id,
      periodeLabel: session.periodeLabel,
      tanggal: session.tanggal,
      statusFinal: session.statusFinal,
      totalSelisihNominal,
      itemDefisitCount,
    };
  });

  const saldoBersihOperasional = kasRiilMasuk - totalBiayaOperasional - kerugianOpname;

  // Subsidi
  const pupukTotalSak = monthFertilizer.reduce((sum, s) => sum + s.qtySak, 0);
  const pupukLunasCount = monthFertilizer.filter((s) => s.statusBayar === 'Lunas').length;
  const pupukDpCount = monthFertilizer.filter((s) => s.statusBayar === 'Belum Lunas').length;
  const pupukPerwakilanCount = monthFertilizer.filter((s) => s.isPerwakilan).length;
  const gasTotalTabung = monthLpg.reduce((sum, s) => sum + s.qtyTabung, 0);

  // Inbound
  const supplierMap = new Map<
    string,
    { namaPt: string; totalQty: number; pengirimanCount: number; masalahCount: number }
  >();
  for (const rec of monthInbound) {
    const current = supplierMap.get(rec.namaPt) ?? {
      namaPt: rec.namaPt,
      totalQty: 0,
      pengirimanCount: 0,
      masalahCount: 0,
    };
    current.totalQty += rec.jumlah;
    current.pengirimanCount += 1;
    if (rec.kondisi !== 'Baik') current.masalahCount += 1;
    supplierMap.set(rec.namaPt, current);
  }

  // Attendance
  const workingLogs = monthAttendance.filter((a) => a.status !== 'Libur');
  const hadirCount = workingLogs.filter((a) => a.status === 'Hadir').length;
  const terlambatCount = workingLogs.filter((a) => a.status === 'Terlambat').length;
  const izinSakitCount = workingLogs.filter(
    (a) => a.status === 'Izin' || a.status === 'Sakit'
  ).length;
  const presentEffective = hadirCount + terlambatCount;
  const persentaseKehadiran =
    workingLogs.length > 0 ? Math.round((presentEffective / workingLogs.length) * 100) : 0;

  return {
    monthPrefix,
    omzetPupuk,
    omzetGas,
    omzetRitel,
    omzetKasir,
    totalOmzet,
    kasRiilMasuk,
    piutangDpPupuk,
    totalBiayaOperasional,
    kerugianOpname,
    surplusOpname,
    saldoBersihOperasional,
    pupukTotalSak,
    pupukTxCount: monthFertilizer.length,
    pupukLunasCount,
    pupukDpCount,
    pupukPerwakilanCount,
    gasTotalTabung,
    gasTxCount: monthLpg.length,
    inboundBySupplier: Array.from(supplierMap.values()),
    inboundIssueNotes: monthInbound.filter((r) => r.kondisi !== 'Baik'),
    opnameSessionsCount: monthOpnames.length,
    opnameWeeklyRecap,
    attendanceSummary: {
      totalLogs: workingLogs.length,
      hadirCount,
      terlambatCount,
      izinSakitCount,
      persentaseKehadiran,
    },
    swapsApprovedCount: monthSwaps.filter((s) => s.status === 'Disetujui').length,
    swapsPendingCount: monthSwaps.filter((s) => s.status === 'Menunggu Persetujuan').length,
    facilitySummary: {
      total: monthFacilities.length,
      dilaporkan: monthFacilities.filter((f) => f.status === 'Dilaporkan').length,
      sedangDiperbaiki: monthFacilities.filter((f) => f.status === 'Sedang Diperbaiki').length,
      selesai: monthFacilities.filter((f) => f.status === 'Selesai').length,
    },
  };
}

export interface MonthlyChartMetrics {
  pctPupuk: number;
  pctGas: number;
  pctRitel: number;
  pctKasir: number;
  targetBulanan: number;
  targetAchievementPct: number;
  maxBarValue: number;
  comparisonBars: Array<{
    key: string;
    label: string;
    value: number;
    color: string;
  }>;
}

export function computeMonthlyChartMetrics(
  report: ReturnType<typeof computeMonthlyResume>,
  targetBulanan: number
): MonthlyChartMetrics {
  const hasOmzet = report.totalOmzet > 0;
  const pctPupuk = hasOmzet ? Math.round((report.omzetPupuk / report.totalOmzet) * 100) : 0;
  const pctGas = hasOmzet ? Math.round((report.omzetGas / report.totalOmzet) * 100) : 0;
  const hasKasir = (report.omzetKasir ?? 0) > 0;
  const pctRitel = hasOmzet
    ? hasKasir
      ? Math.round((report.omzetRitel / report.totalOmzet) * 100)
      : Math.max(0, 100 - pctPupuk - pctGas)
    : 0;
  const pctKasir = hasOmzet && hasKasir ? Math.max(0, 100 - pctPupuk - pctGas - pctRitel) : 0;

  const biayaDanOpname = report.totalBiayaOperasional + report.kerugianOpname;
  const safeTarget = Math.max(0, targetBulanan);
  const targetAchievementPct =
    safeTarget > 0 ? Math.min(100, Math.round((report.totalOmzet / safeTarget) * 100)) : 0;

  const comparisonBars = [
    { key: 'target', label: 'Target Bulanan', value: safeTarget, color: '#0f172a' },
    { key: 'omzet', label: 'Total Omzet', value: report.totalOmzet, color: '#b91c1c' },
    { key: 'kas', label: 'Kas Riil Masuk', value: report.kasRiilMasuk, color: '#059669' },
    { key: 'beban', label: 'Biaya & Opname', value: biayaDanOpname, color: '#d97706' },
  ];

  const maxBarValue = Math.max(...comparisonBars.map((b) => b.value), 1);

  return {
    pctPupuk,
    pctGas,
    pctRitel,
    pctKasir,
    targetBulanan: safeTarget,
    targetAchievementPct,
    maxBarValue,
    comparisonBars,
  };
}

export function isStaffDayOff(staff: StaffMember, dateIso: string): boolean {
  if (dateIso in staff.tanggalLiburOverrides) {
    return staff.tanggalLiburOverrides[dateIso];
  }
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getDay() === staff.jadwalLiburDefault;
}

export function applyDayOffSwapApproval(
  staffList: StaffMember[],
  swap: DayOffSwapRequest,
  approved: boolean,
  managerName: string
): { updatedStaffList: StaffMember[]; updatedSwap: DayOffSwapRequest } {
  const updatedSwap: DayOffSwapRequest = {
    ...swap,
    status: approved ? 'Disetujui' : 'Ditolak',
    diprosesOleh: managerName,
  };

  if (!approved) {
    return { updatedStaffList: staffList, updatedSwap };
  }

  const updatedStaffList = staffList.map((staff) => {
    if (staff.id !== swap.staffId) return staff;
    return {
      ...staff,
      tanggalLiburOverrides: {
        ...staff.tanggalLiburOverrides,
        [swap.tanggalLiburAwal]: false, // tanggal libur awal menjadi hari masuk
        [swap.tanggalPengganti]: true, // tanggal pengganti menjadi hari libur baru
      },
    };
  });

  return { updatedStaffList, updatedSwap };
}

export type TimeRangeFilter = 'semua' | 'harian' | 'mingguan' | 'bulanan';

export function filterInboundRecords(
  records: InboundRecord[],
  range: TimeRangeFilter,
  supplier: string,
  referenceDate: string
): InboundRecord[] {
  const refTime = new Date(`${referenceDate}T00:00:00`).getTime();
  const monthPrefix = referenceDate.slice(0, 7);

  return records.filter((rec) => {
    if (supplier !== 'semua' && rec.namaPt !== supplier) {
      return false;
    }
    if (range === 'harian') {
      return rec.tanggal === referenceDate;
    }
    if (range === 'mingguan') {
      const recTime = new Date(`${rec.tanggal}T00:00:00`).getTime();
      const diffDays = (refTime - recTime) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays <= 7;
    }
    if (range === 'bulanan') {
      return rec.tanggal.startsWith(monthPrefix);
    }
    return true;
  });
}

export function summarizeInboundBySupplier(records: InboundRecord[]): Array<{
  namaPt: string;
  totalPengiriman: number;
  totalKuantitas: number;
  catatanMasalah: number;
}> {
  const map = new Map<
    string,
    { namaPt: string; totalPengiriman: number; totalKuantitas: number; catatanMasalah: number }
  >();
  for (const r of records) {
    const entry = map.get(r.namaPt) ?? {
      namaPt: r.namaPt,
      totalPengiriman: 0,
      totalKuantitas: 0,
      catatanMasalah: 0,
    };
    entry.totalPengiriman += 1;
    entry.totalKuantitas += r.jumlah;
    if (r.kondisi !== 'Baik') entry.catatanMasalah += 1;
    map.set(r.namaPt, entry);
  }
  return Array.from(map.values());
}

export function generateCsv(headers: string[], rows: Array<Array<string | number | boolean>>): string {
  const escapeCell = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map((r) => r.map(escapeCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean>>
): void {
  const csv = generateCsv(headers, rows);
  downloadFile(filename, `\uFEFF${csv}`, 'text/csv;charset=utf-8;');
}

export function exportToJson(filename: string, data: unknown): void {
  downloadFile(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8;');
}

export function calculateAttendanceSummary(records: AttendanceRecord[]): {
  hadir: number;
  terlambat: number;
  izinSakit: number;
  libur: number;
} {
  return {
    hadir: records.filter((r) => r.status === 'Hadir').length,
    terlambat: records.filter((r) => r.status === 'Terlambat').length,
    izinSakit: records.filter((r) => r.status === 'Izin' || r.status === 'Sakit').length,
    libur: records.filter((r) => r.status === 'Libur').length,
  };
}
