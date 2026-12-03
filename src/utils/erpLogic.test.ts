import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDayOffSwapApproval,
  buildFertilizerSale,
  calculateCashierDailyClosing,
  calculateOpnameRow,
  checkLpgMonthlyQuota,
  computeFinancialSummary,
  computeMonthlyChartMetrics,
  computeMonthlyResume,
  generateCsv,
  getDailyTargetForDate,
  isStaffDayOff,
  settleFertilizerDp,
  validateNik,
} from './erpLogic';
import { canPerform, DEFAULT_ROLE_PINS, isPinProtectedRole } from './rbac';
import { DayOffSwapRequest, ErpState, Farmer, LpgSale, StaffMember } from '../types/erp';

const sampleFarmer: Farmer = {
  id: 'FRM-1',
  nik: '3203011205800001',
  nama: 'Asep Sunandar',
  kelompokTani: 'Poktan Mekar Jaya',
  luasLahanHa: 1.5,
  kuotaUreaSak: 6,
  kuotaNpkSak: 4,
  noHp: '081234567890',
};

test('RBAC permissions enforce boundaries across 4 roles', () => {
  assert.equal(canPerform('karyawan', 'create_sale'), true);
  assert.equal(canPerform('karyawan', 'edit_targets'), false);
  assert.equal(canPerform('karyawan', 'approve_dayoff_swap'), false);
  assert.equal(canPerform('karyawan', 'view_net_profit'), false);

  assert.equal(canPerform('manajer', 'edit_targets'), true);
  assert.equal(canPerform('manajer', 'approve_dayoff_swap'), true);
  assert.equal(canPerform('manajer', 'finalize_opname'), true);

  assert.equal(canPerform('pengurus', 'view_net_profit'), true);
  assert.equal(canPerform('pengurus', 'create_sale'), false);

  assert.equal(canPerform('pengawas', 'view_audit_trail'), true);
  assert.equal(canPerform('pengawas', 'approve_dayoff_swap'), false);
});

test('Fertilizer sale validates representative fields and handles DP + settlement', () => {
  const missingRep = buildFertilizerSale({
    farmer: sampleFarmer,
    jenisPupuk: 'Urea Bersubsidi (50kg)',
    qtySak: 2,
    hargaPerSak: 112500,
    skemaBayar: 'DP',
    dpNominal: 100000,
    isPerwakilan: true,
    perwakilanNama: '',
    perwakilanIdentitas: '',
    perwakilanAlasan: '',
    kasir: 'Siti',
    metodeBayar: 'Tunai',
    tanggal: '2026-12-02',
    waktu: '09:30',
  });
  assert.equal(missingRep.ok, false);

  const validDp = buildFertilizerSale({
    farmer: sampleFarmer,
    jenisPupuk: 'Urea Bersubsidi (50kg)',
    qtySak: 2,
    hargaPerSak: 112500,
    skemaBayar: 'DP',
    dpNominal: 100000,
    isPerwakilan: true,
    perwakilanNama: 'Dadan',
    perwakilanIdentitas: '081299988877',
    perwakilanAlasan: 'Petani sedang sakit',
    kasir: 'Siti',
    metodeBayar: 'Tunai',
    tanggal: '2026-12-02',
    waktu: '09:30',
  });
  assert.equal(validDp.ok, true);
  if (!validDp.ok) return;

  assert.equal(validDp.sale.totalTagihan, 225000);
  assert.equal(validDp.sale.dpDibayar, 100000);
  assert.equal(validDp.sale.sisaTagihan, 125000);
  assert.equal(validDp.sale.statusBayar, 'Belum Lunas');

  const settled = settleFertilizerDp(validDp.sale, '2026-12-03', 'Siti', 'Transfer');
  assert.equal(settled.statusBayar, 'Lunas');
  assert.equal(settled.sisaTagihan, 0);
  assert.equal(settled.dpDibayar, 225000);
  assert.equal(settled.riwayatPelunasan.length, 2);
});

test('LPG 3kg MAP validates 16-digit NIK and monthly quota limits', () => {
  assert.equal(validateNik('320301').valid, false);
  assert.equal(validateNik('3203011205800001').valid, true);

  const existingSales: LpgSale[] = [
    {
      id: 'LPG-1',
      tanggal: '2026-12-01',
      waktu: '08:00',
      nik: '3203011205800001',
      namaKtp: 'Asep Sunandar',
      kategoriKonsumen: 'Rumah Tangga',
      qtyTabung: 3,
      hargaPerTabung: 19000,
      total: 57000,
      metodeBayar: 'Tunai',
      kasir: 'Siti',
    },
  ];

  const allowed = checkLpgMonthlyQuota(
    existingSales,
    '3203011205800001',
    'Rumah Tangga',
    1,
    '2026-12'
  );
  assert.equal(allowed.allowed, true);

  const blocked = checkLpgMonthlyQuota(
    existingSales,
    '3203011205800001',
    'Rumah Tangga',
    2,
    '2026-12'
  );
  assert.equal(blocked.allowed, false);
});

test('Stock opname calculator computes Display + Gudang sum, deficit, and surplus accurately', () => {
  const lossRow = calculateOpnameRow({
    id: 'OP-1',
    namaBarang: 'Urea 50kg',
    satuan: 'Sak',
    hargaPokok: 112500,
    stokSistem: 50,
    stokDisplay: 12,
    stokGudang: 36,
    catatanPenyebab: '2 sak sobek saat bongkar',
  });
  assert.equal(lossRow.stokDisplay, 12);
  assert.equal(lossRow.stokGudang, 36);
  assert.equal(lossRow.stokFisik, 48);
  assert.equal(lossRow.selisihQty, -2);
  assert.equal(lossRow.nominalSelisih, -225000);

  const surplusRow = calculateOpnameRow({
    id: 'OP-2',
    namaBarang: 'Gas LPG 3kg',
    satuan: 'Tabung',
    hargaPokok: 16500,
    stokSistem: 40,
    stokDisplay: 15,
    stokGudang: 26,
    catatanPenyebab: '',
  });
  assert.equal(surplusRow.stokFisik, 41);
  assert.equal(surplusRow.selisihQty, 1);
  assert.equal(surplusRow.nominalSelisih, 16500);
});

test('Day-off swap approval updates staff calendar overrides', () => {
  // 2026-12-06 is Sunday (0), 2026-12-09 is Wednesday (3)
  const staff: StaffMember = {
    id: 'STF-1',
    nama: 'Siti Aminah',
    jabatan: 'Kasir',
    roleType: 'karyawan',
    jadwalLiburDefault: 0,
    tanggalLiburOverrides: {},
  };

  assert.equal(isStaffDayOff(staff, '2026-12-06'), true);
  assert.equal(isStaffDayOff(staff, '2026-12-09'), false);

  const swap: DayOffSwapRequest = {
    id: 'SWP-1',
    staffId: 'STF-1',
    staffNama: 'Siti Aminah',
    tanggalLiburAwal: '2026-12-06',
    tanggalPengganti: '2026-12-09',
    alasan: 'Keperluan keluarga',
    status: 'Menunggu Persetujuan',
    tanggalPengajuan: '2026-12-02',
  };

  const { updatedStaffList, updatedSwap } = applyDayOffSwapApproval(
    [staff],
    swap,
    true,
    'Hendra Wijaya'
  );
  assert.equal(updatedSwap.status, 'Disetujui');
  assert.equal(isStaffDayOff(updatedStaffList[0], '2026-12-06'), false);
  assert.equal(isStaffDayOff(updatedStaffList[0], '2026-12-09'), true);
});

test('Financial summary & monthly resume calculate real cash, receivables, and net balance', () => {
  const mockState: ErpState = {
    activeRole: 'manajer',
    activeUserName: 'Hendra',
    rolePins: { ...DEFAULT_ROLE_PINS },
    targetConfig: {
      targetHarian: 2000000,
      targetBulanan: 50000000,
      dailyTargets: { '2026-12-03': 3000000 },
    },
    farmers: [sampleFarmer],
    fertilizerSales: [
      {
        id: 'PPK-1',
        tanggal: '2026-12-02',
        waktu: '09:00',
        petaniId: 'FRM-1',
        petaniNama: 'Asep Sunandar',
        petaniNik: sampleFarmer.nik,
        kelompokTani: 'Poktan Mekar Jaya',
        jenisPupuk: 'Urea Bersubsidi (50kg)',
        qtySak: 4,
        hargaPerSak: 112500,
        totalTagihan: 450000,
        skemaBayar: 'DP',
        dpDibayar: 200000,
        sisaTagihan: 250000,
        statusBayar: 'Belum Lunas',
        isPerwakilan: false,
        perwakilanNama: '',
        perwakilanIdentitas: '',
        perwakilanAlasan: '',
        verifiedByManager: true,
        kasir: 'Siti',
        metodeBayar: 'Tunai',
        riwayatPelunasan: [{ tanggal: '2026-12-02', nominal: 200000, petugas: 'Siti', metode: 'Tunai' }],
      },
    ],
    lpgSales: [
      {
        id: 'LPG-1',
        tanggal: '2026-12-02',
        waktu: '10:00',
        nik: '3203011205800001',
        namaKtp: 'Asep Sunandar',
        kategoriKonsumen: 'Rumah Tangga',
        qtyTabung: 2,
        hargaPerTabung: 19000,
        total: 38000,
        metodeBayar: 'Tunai',
        kasir: 'Siti',
      },
    ],
    retailSales: [
      {
        id: 'RTL-1',
        tanggal: '2026-12-02',
        waktu: '11:00',
        namaBarang: 'Beras Pandan Wangi 5kg',
        qty: 2,
        satuan: 'Karung',
        hargaSatuan: 75000,
        total: 150000,
        metodeBayar: 'QRIS',
        catatan: '',
        kasir: 'Siti',
      },
    ],
    cashierClosings: [],
    expenses: [
      {
        id: 'EXP-1',
        tanggal: '2026-12-02',
        kategori: 'Konsumsi',
        deskripsi: 'Air galon & kopi piket',
        nominal: 50000,
        penanggungJawab: 'Siti',
        buktiFoto: '',
      },
    ],
    inboundRecords: [],
    opnameSessions: [
      {
        id: 'OP-S1',
        periodeLabel: 'Minggu 1',
        mingguKe: 1,
        tanggal: '2026-12-02',
        bulan: 12,
        tahun: 2026,
        petugas: 'Siti',
        statusFinal: 'Diaudit Manajer',
        items: [
          calculateOpnameRow({
            id: '1',
            namaBarang: 'Urea 50kg',
            satuan: 'Sak',
            hargaPokok: 112500,
            stokSistem: 10,
            stokFisik: 9,
            catatanPenyebab: 'Rusak',
          }),
        ],
      },
    ],
    staffList: [],
    attendanceRecords: [],
    dayOffSwaps: [],
    facilityReports: [],
  };

  const daily = computeFinancialSummary(mockState, '2026-12-02', '2026-12');
  assert.equal(daily.todayTotalOmzet, 638000);
  assert.equal(daily.todayKasRiilMasuk, 388000);
  assert.equal(daily.totalPiutangDp, 250000);

  const resume = computeMonthlyResume(mockState, 2026, 12);
  assert.equal(resume.totalOmzet, 638000);
  assert.equal(resume.kasRiilMasuk, 388000);
  assert.equal(resume.totalBiayaOperasional, 50000);
  assert.equal(resume.kerugianOpname, 112500);
  assert.equal(resume.saldoBersihOperasional, 388000 - 50000 - 112500);
});

test('CSV generator escapes commas and quotes properly', () => {
  const csv = generateCsv(['Nama', 'Catatan'], [['Urea, 50kg', 'Stok "Baik"']]);
  assert.equal(csv, 'Nama,Catatan\n"Urea, 50kg","Stok ""Baik"""');
});

test('Per-date target override and role PIN protection work accurately', () => {
  const cfg = {
    targetHarian: 5000000,
    targetBulanan: 150000000,
    dailyTargets: { '2026-12-05': 8000000 },
  };
  assert.equal(getDailyTargetForDate(cfg, '2026-12-05'), 8000000);
  assert.equal(getDailyTargetForDate(cfg, '2026-12-06'), 5000000);

  assert.equal(isPinProtectedRole('karyawan'), false);
  assert.equal(isPinProtectedRole('manajer'), true);
  assert.equal(isPinProtectedRole('pengurus'), true);
  assert.equal(isPinProtectedRole('pengawas'), true);
});

test('Monthly chart metrics handle empty zero state and populated omzet shares cleanly', () => {
  const emptyResume = computeMonthlyResume(
    {
      activeRole: 'manajer',
      activeUserName: 'Manajer',
      rolePins: { ...DEFAULT_ROLE_PINS },
      targetConfig: { targetHarian: 0, targetBulanan: 0, dailyTargets: {} },
      farmers: [],
      fertilizerSales: [],
      lpgSales: [],
      retailSales: [],
      cashierClosings: [],
      expenses: [],
      inboundRecords: [],
      opnameSessions: [],
      staffList: [],
      attendanceRecords: [],
      dayOffSwaps: [],
      facilityReports: [],
    },
    2026,
    12
  );
  const emptyChart = computeMonthlyChartMetrics(emptyResume, 0);
  assert.equal(emptyChart.pctPupuk, 0);
  assert.equal(emptyChart.pctGas, 0);
  assert.equal(emptyChart.pctRitel, 0);
  assert.equal(emptyChart.targetAchievementPct, 0);
  assert.equal(emptyChart.maxBarValue, 1);

  const activeResume = {
    ...emptyResume,
    omzetPupuk: 500000,
    omzetGas: 300000,
    omzetRitel: 200000,
    totalOmzet: 1000000,
    kasRiilMasuk: 850000,
    totalBiayaOperasional: 150000,
    kerugianOpname: 50000,
  };
  const activeChart = computeMonthlyChartMetrics(activeResume, 2000000);
  assert.equal(activeChart.pctPupuk, 50);
  assert.equal(activeChart.pctGas, 30);
  assert.equal(activeChart.pctRitel, 20);
  assert.equal(activeChart.targetAchievementPct, 50);
  assert.equal(activeChart.maxBarValue, 2000000);
  assert.equal(activeChart.comparisonBars[3].value, 200000);
});

test('Cashier daily closing calculates Real Kas Terakhir minus Modal Awal and integrates with omzet summary', () => {
  const invalid = calculateCashierDailyClosing({
    tanggal: '2026-12-03',
    waktu: '20:00',
    kasir: 'Kasir 1',
    modalAwal: -1000,
    kasTerakhirTotal: 500000,
    masukkanKeOmzet: true,
    catatan: '',
  });
  assert.equal(invalid.ok, false);

  const valid = calculateCashierDailyClosing({
    tanggal: '2026-12-03',
    waktu: '20:30',
    kasir: 'Kasir 1',
    modalAwal: 500000,
    kasTerakhirTotal: 2850000,
    masukkanKeOmzet: true,
    catatan: 'Tutup shift sore',
  });
  assert.equal(valid.ok, true);
  if (!valid.ok) return;
  assert.equal(valid.closing.omzetHarian, 2350000);

  const reconOnly = calculateCashierDailyClosing({
    tanggal: '2026-12-03',
    waktu: '21:00',
    kasir: 'Kasir 2',
    modalAwal: 300000,
    kasTerakhirTotal: 250000,
    masukkanKeOmzet: false,
    catatan: 'Selisih kurang laci',
  });
  assert.equal(reconOnly.ok, true);
  if (!reconOnly.ok) return;
  assert.equal(reconOnly.closing.omzetHarian, -50000);

  const summary = computeFinancialSummary(
    {
      fertilizerSales: [],
      lpgSales: [],
      retailSales: [],
      cashierClosings: [valid.closing, reconOnly.closing],
      expenses: [],
      targetConfig: { targetHarian: 3000000, targetBulanan: 90000000, dailyTargets: {} },
    },
    '2026-12-03',
    '2026-12'
  );
  assert.equal(summary.todayOmzetKasir, 2350000);
  assert.equal(summary.todayTotalOmzet, 2350000);
  assert.equal(summary.monthTotalOmzet, 2350000);
});
