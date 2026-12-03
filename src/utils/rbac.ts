import { PrivilegedRole, Role } from '../types/erp';

export type PermissionAction =
  | 'create_sale'
  | 'settle_dp'
  | 'manage_farmers'
  | 'verify_representative_sale'
  | 'edit_targets'
  | 'create_expense'
  | 'create_inbound'
  | 'input_opname'
  | 'finalize_opname'
  | 'submit_attendance'
  | 'request_dayoff_swap'
  | 'approve_dayoff_swap'
  | 'report_facility'
  | 'update_facility_status'
  | 'view_net_profit'
  | 'view_audit_trail'
  | 'print_monthly_report'
  | 'export_data'
  | 'manage_role_pins';

export const DEFAULT_ROLE_PINS: Record<PrivilegedRole, string> = {
  manajer: '112233',
  pengurus: '445566',
  pengawas: '778899',
};

export function isPinProtectedRole(role: Role): role is PrivilegedRole {
  return role === 'manajer' || role === 'pengurus' || role === 'pengawas';
}

export interface RoleProfile {
  id: Role;
  title: string;
  subtitle: string;
  defaultUserName: string;
  scopeSummary: string;
  allowedHighlights: string[];
  restrictedHighlights: string[];
  isReadOnly: boolean;
}

export const ROLE_PROFILES: Record<Role, RoleProfile> = {
  karyawan: {
    id: 'karyawan',
    title: 'Karyawan',
    subtitle: 'Kasir & Staf Gudang Lapangan',
    defaultUserName: 'Siti Aminah (Kasir / Gudang)',
    scopeSummary: 'Operasional harian kasir subsidi/manual, penerimaan barang, stok opname fisik, absensi, & lapor kerusakan.',
    allowedHighlights: [
      'Input penjualan Pupuk iPubers, Gas 3kg MAP, & Ritel Manual',
      'Pelunasan tagihan DP pupuk & pencatatan biaya harian',
      'Input barang datang (+ foto) & stok fisik opname mingguan',
      'Absen Masuk/Pulang, ajukan ganti libur, & lapor kerusakan',
    ],
    restrictedHighlights: [
      'Tidak dapat mengubah target omzet & master harga/petani',
      'Tidak dapat menyetujui pengajuan ganti hari libur',
      'Tidak dapat melihat saldo laba bersih keseluruhan koperasi',
    ],
    isReadOnly: false,
  },
  manajer: {
    id: 'manajer',
    title: 'Manajer',
    subtitle: 'Kendali Operasional & Persetujuan Penuh',
    defaultUserName: 'Hendra Wijaya (Manajer Unit)',
    scopeSummary: 'Kendali penuh operasional, target omzet, master iPubers, verifikasi atas nama, persetujuan libur, & finalisasi opname.',
    allowedHighlights: [
      'Akses penuh seluruh modul operasional & keuangan',
      'Atur target omzet harian/bulanan & kelola data petani iPubers',
      'Verifikasi transaksi perwakilan & setujui/tolak ganti libur',
      'Finalisasi Stok Opname, tindak lanjut fasilitas, & cetak Resume Bulanan',
    ],
    restrictedHighlights: [],
    isReadOnly: false,
  },
  pengurus: {
    id: 'pengurus',
    title: 'Pengurus',
    subtitle: 'Pengawasan Eksekutif & Kinerja Keuangan',
    defaultUserName: 'H. Dedi Kurniawan (Ketua Pengurus)',
    scopeSummary: 'Akses baca (Read-Only) dashboard eksekutif, pencapaian target, rincian biaya, kerugian opname, & resume bulanan.',
    allowedHighlights: [
      'Pantau grafik & pencapaian target omzet harian/bulanan',
      'Tinjau saldo kas riil, piutang DP, biaya operasional, & kerugian opname',
      'Akses & cetak Laporan Resume Bulanan lengkap',
    ],
    restrictedHighlights: [
      'Mode Read-Only: tidak melakukan input transaksi atau persetujuan teknis',
    ],
    isReadOnly: true,
  },
  pengawas: {
    id: 'pengawas',
    title: 'Pengawas',
    subtitle: 'Kepatuhan Subsidi & Jejak Audit Internal',
    defaultUserName: 'Ir. Bambang Sutrisno (Badan Pengawas)',
    scopeSummary: 'Audit menyeluruh (Read-Only) kepatuhan iPubers/MAP, transaksi atas nama, selisih opname, foto inbound, & absensi tim.',
    allowedHighlights: [
      'Audit kepatuhan NIK Gas 3kg MAP & penebusan iPubers (termasuk atas nama)',
      'Periksa bukti foto barang datang, catatan kurang/rusak, & selisih opname',
      'Pantau riwayat biaya operasional & absensi seluruh tim termasuk Manajer',
    ],
    restrictedHighlights: [
      'Mode Read-Only: menjaga independensi pengawasan tanpa mengubah data operasional',
    ],
    isReadOnly: true,
  },
};

const ROLE_PERMISSIONS: Record<Role, Set<PermissionAction>> = {
  karyawan: new Set<PermissionAction>([
    'create_sale',
    'settle_dp',
    'create_expense',
    'create_inbound',
    'input_opname',
    'submit_attendance',
    'request_dayoff_swap',
    'report_facility',
    'export_data',
  ]),
  manajer: new Set<PermissionAction>([
    'create_sale',
    'settle_dp',
    'manage_farmers',
    'verify_representative_sale',
    'edit_targets',
    'create_expense',
    'create_inbound',
    'input_opname',
    'finalize_opname',
    'submit_attendance',
    'request_dayoff_swap',
    'approve_dayoff_swap',
    'report_facility',
    'update_facility_status',
    'view_net_profit',
    'view_audit_trail',
    'print_monthly_report',
    'export_data',
    'manage_role_pins',
  ]),
  pengurus: new Set<PermissionAction>([
    'view_net_profit',
    'print_monthly_report',
    'export_data',
  ]),
  pengawas: new Set<PermissionAction>([
    'view_net_profit',
    'view_audit_trail',
    'print_monthly_report',
    'export_data',
  ]),
};

export function canPerform(role: Role | null, action: PermissionAction): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].has(action);
}

export function isReadOnlyRole(role: Role | null): boolean {
  if (!role) return true;
  return ROLE_PROFILES[role].isReadOnly;
}
