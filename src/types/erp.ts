export type Role = 'karyawan' | 'manajer' | 'pengurus' | 'pengawas';

export type ModuleKey =
  | 'dashboard-overview'
  | 'dashboard-expenses'
  | 'sales-pupuk'
  | 'sales-lpg'
  | 'sales-ritel'
  | 'sales-kasir'
  | 'inbound-entry'
  | 'inbound-recap'
  | 'opname-weekly'
  | 'hr-attendance'
  | 'hr-calendar'
  | 'hr-swap'
  | 'facility'
  | 'report';

export type PaymentMethod = 'Tunai' | 'Transfer' | 'QRIS';

export interface Farmer {
  id: string;
  nik: string;
  nama: string;
  kelompokTani: string;
  luasLahanHa: number;
  kuotaUreaSak: number;
  kuotaNpkSak: number;
  noHp: string;
}

export interface SettlementHistory {
  tanggal: string;
  nominal: number;
  petugas: string;
  metode: PaymentMethod;
}

export interface FertilizerSale {
  id: string;
  tanggal: string;
  waktu: string;
  petaniId: string;
  petaniNama: string;
  petaniNik: string;
  kelompokTani: string;
  jenisPupuk: 'Urea Bersubsidi (50kg)' | 'NPK Phonska Bersubsidi (50kg)';
  qtySak: number;
  hargaPerSak: number;
  totalTagihan: number;
  skemaBayar: 'Lunas' | 'DP';
  dpDibayar: number;
  sisaTagihan: number;
  statusBayar: 'Lunas' | 'Belum Lunas';
  isPerwakilan: boolean;
  perwakilanNama: string;
  perwakilanIdentitas: string;
  perwakilanAlasan: string;
  verifiedByManager: boolean;
  verifiedByName?: string;
  kasir: string;
  metodeBayar: PaymentMethod;
  riwayatPelunasan: SettlementHistory[];
}

export interface LpgSale {
  id: string;
  tanggal: string;
  waktu: string;
  nik: string;
  namaKtp: string;
  kategoriKonsumen: 'Rumah Tangga' | 'Usaha Mikro';
  qtyTabung: number;
  hargaPerTabung: number;
  total: number;
  metodeBayar: PaymentMethod;
  kasir: string;
}

export interface RetailSale {
  id: string;
  tanggal: string;
  waktu: string;
  namaBarang: string;
  qty: number;
  satuan: string;
  hargaSatuan: number;
  total: number;
  metodeBayar: PaymentMethod;
  catatan: string;
  kasir: string;
}

export interface CashierDailyClosing {
  id: string;
  tanggal: string;
  waktu: string;
  kasir: string;
  modalAwal: number;
  kasTerakhirTotal: number;
  omzetHarian: number;
  masukkanKeOmzet: boolean;
  catatan: string;
}

export type ExpenseCategory =
  | 'Pembelian Plastik/Kemasan'
  | 'Print/ATK'
  | 'Konsumsi'
  | 'Transportasi/Bongkar Muat'
  | 'Listrik/Air'
  | 'Lain-lain';

export interface OperationalExpense {
  id: string;
  tanggal: string;
  kategori: ExpenseCategory;
  deskripsi: string;
  nominal: number;
  penanggungJawab: string;
  buktiFoto: string;
}

export type InboundCondition = 'Baik' | 'Rusak' | 'Jumlah Kurang';

export interface InboundRecord {
  id: string;
  noPo: string;
  tanggal: string;
  jam: string;
  namaPt: string;
  alamatPengirim: string;
  namaPenerima: string;
  namaBarang: string;
  jumlah: number;
  satuan: string;
  kondisi: InboundCondition;
  catatanKhusus: string;
  /** Foto Barang yang Diterima */
  fotoBukti: string;
  /** Foto Faktur / Surat Jalan */
  fotoFaktur?: string;
}

export interface StockOpnameItem {
  id: string;
  namaBarang: string;
  satuan: string;
  hargaPokok: number;
  stokSistem: number;
  stokDisplay: number;
  stokGudang: number;
  stokFisik: number;
  selisihQty: number;
  nominalSelisih: number;
  catatanPenyebab: string;
}

export interface StockOpnameSession {
  id: string;
  periodeLabel: string;
  mingguKe: number;
  tanggal: string;
  bulan: number;
  tahun: number;
  petugas: string;
  statusFinal: 'Draft' | 'Diaudit Manajer';
  finalizedBy?: string;
  items: StockOpnameItem[];
}

export interface StaffMember {
  id: string;
  nama: string;
  jabatan: string;
  roleType: 'karyawan' | 'manajer';
  /** Default weekly day off (0 = Minggu ... 6 = Sabtu) */
  jadwalLiburDefault: number;
  /** Date-specific overrides ('YYYY-MM-DD' -> true means off, false means working day) */
  tanggalLiburOverrides: Record<string, boolean>;
}

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Libur';

export interface AttendanceRecord {
  id: string;
  staffId: string;
  staffNama: string;
  jabatan: string;
  tanggal: string;
  jamMasuk: string;
  jamPulang: string;
  status: AttendanceStatus;
  catatan: string;
}

export type SwapStatus = 'Menunggu Persetujuan' | 'Disetujui' | 'Ditolak';

export interface DayOffSwapRequest {
  id: string;
  staffId: string;
  staffNama: string;
  tanggalLiburAwal: string;
  tanggalPengganti: string;
  alasan: string;
  status: SwapStatus;
  diprosesOleh?: string;
  tanggalPengajuan: string;
}

export type FacilityCategory =
  | 'Kebocoran Atap/Air'
  | 'Kerusakan Bangunan'
  | 'Instalasi Listrik'
  | 'Peralatan/Aset'
  | 'Lainnya';

export type FacilityUrgency = 'Rendah' | 'Sedang' | 'Darurat';
export type FacilityStatus = 'Dilaporkan' | 'Sedang Diperbaiki' | 'Selesai';

export interface FacilityReport {
  id: string;
  tanggalLapor: string;
  pelapor: string;
  kategori: FacilityCategory;
  lokasi: string;
  deskripsi: string;
  urgensi: FacilityUrgency;
  fotoKerusakan: string;
  status: FacilityStatus;
  tindakLanjut?: string;
}

export type PrivilegedRole = 'manajer' | 'pengurus' | 'pengawas';

export interface TargetConfig {
  targetHarian: number;
  targetBulanan: number;
  dailyTargets?: Record<string, number>;
}

export interface ErpState {
  activeRole: Role | null;
  activeUserName: string;
  rolePins: Record<PrivilegedRole, string>;
  targetConfig: TargetConfig;
  farmers: Farmer[];
  fertilizerSales: FertilizerSale[];
  lpgSales: LpgSale[];
  retailSales: RetailSale[];
  cashierClosings: CashierDailyClosing[];
  expenses: OperationalExpense[];
  inboundRecords: InboundRecord[];
  opnameSessions: StockOpnameSession[];
  staffList: StaffMember[];
  attendanceRecords: AttendanceRecord[];
  dayOffSwaps: DayOffSwapRequest[];
  facilityReports: FacilityReport[];
}
