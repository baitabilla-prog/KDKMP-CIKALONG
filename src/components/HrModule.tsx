import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Info,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AttendanceStatus, ModuleKey } from '../types/erp';
import { useErp } from '../context/ErpContext';
import { exportToCsv, exportToJson, getTodayIso, isStaffDayOff } from '../utils/erpLogic';
import { canPerform } from '../utils/rbac';

const WEEKDAY_OPTIONS = [
  { value: 0, label: 'Minggu' },
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
];

interface HrModuleProps {
  subModule: 'attendance' | 'calendar' | 'swap';
  onNavigate: (mod: ModuleKey) => void;
}

const WEEKDAYS_MON_FIRST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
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

export const HrModule: React.FC<HrModuleProps> = ({ subModule, onNavigate }) => {
  const {
    state,
    addStaffMember,
    removeStaffMember,
    clockInStaff,
    clockOutStaff,
    submitDayOffSwap,
    processDayOffSwap,
  } = useErp();
  const role = state.activeRole;

  const canSubmitAttendance = canPerform(role, 'submit_attendance');
  const canRequestSwap = canPerform(role, 'request_dayoff_swap');
  const canApproveSwap = canPerform(role, 'approve_dayoff_swap');
  const canManageStaff = canPerform(role, 'manage_staff');

  const todayStr = getTodayIso();
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calStaffFilter, setCalStaffFilter] = useState<string>('semua');
  const [selectedCalDate, setSelectedCalDate] = useState<string>(todayStr);

  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('Hadir');
  const [attNote, setAttNote] = useState('');

  // Staff management form (Manajer)
  const [staffNama, setStaffNama] = useState('');
  const [staffJabatan, setStaffJabatan] = useState('');
  const [staffRoleType, setStaffRoleType] = useState<'karyawan' | 'manajer'>('karyawan');
  const [staffLiburDefault, setStaffLiburDefault] = useState<number>(0);
  const [staffFormErr, setStaffFormErr] = useState('');
  const [staffFormOk, setStaffFormOk] = useState('');

  const [swapStaffId, setSwapStaffId] = useState('');
  const [swapOrigDate, setSwapOrigDate] = useState(todayStr);
  const [swapNewDate, setSwapNewDate] = useState(todayStr);
  const [swapReason, setSwapReason] = useState('');
  const [swapErr, setSwapErr] = useState('');
  const [swapSuccess, setSwapSuccess] = useState('');

  const effectiveStaffId = state.staffList.some((s) => s.id === selectedStaffId)
    ? selectedStaffId
    : (role === 'manajer'
        ? state.staffList.find((s) => s.roleType === 'manajer')?.id
        : state.staffList.find((s) => s.roleType === 'karyawan')?.id) ??
      state.staffList[0]?.id ??
      '';

  const effectiveSwapStaffId = state.staffList.some((s) => s.id === swapStaffId)
    ? swapStaffId
    : state.staffList.find((s) => s.roleType === 'karyawan')?.id ??
      state.staffList[0]?.id ??
      '';

  const calendarCells = useMemo(() => {
    const totalDays = new Date(calYear, calMonth, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
    const firstDowMon = (new Date(calYear, calMonth - 1, 1).getDay() + 6) % 7;
    const cells: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < firstDowMon; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [calYear, calMonth]);

  const handleShiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth - 1 + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth() + 1);
    setSelectedCalDate(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`
    );
  };

  const getScheduleCodeForStaff = (
    staff: (typeof state.staffList)[number],
    dateIso: string
  ): {
    code: 'M' | 'L' | 'T' | 'G';
    label: string;
    isOff: boolean;
    badgeClass: string;
    cellClass: string;
  } => {
    const isOff = isStaffDayOff(staff, dateIso);
    const isOverridden = dateIso in staff.tanggalLiburOverrides;
    if (isOff && isOverridden) {
      return {
        code: 'T',
        label: 'Libur Pengganti (Tukar Disetujui)',
        isOff: true,
        badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
        cellClass: 'bg-amber-50/90 border-amber-200',
      };
    }
    if (isOff) {
      return {
        code: 'L',
        label: 'Libur Rutin Mingguan',
        isOff: true,
        badgeClass: 'bg-slate-200 text-slate-700 border border-slate-300',
        cellClass: 'bg-slate-100/80 border-slate-200',
      };
    }
    if (isOverridden) {
      return {
        code: 'G',
        label: 'Masuk Pengganti (Libur Awal Ditukar)',
        isOff: false,
        badgeClass: 'bg-sky-100 text-sky-900 border border-sky-300',
        cellClass: 'bg-sky-50/80 border-sky-200',
      };
    }
    return {
      code: 'M',
      label: 'Masuk Kerja Normal',
      isOff: false,
      badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
      cellClass: 'bg-emerald-50/40 border-emerald-200/70',
    };
  };

  const filteredCalendarStaff = useMemo(() => {
    if (calStaffFilter === 'semua') return state.staffList;
    return state.staffList.filter((s) => s.id === calStaffFilter);
  }, [state.staffList, calStaffFilter]);

  const todayOpenAttendance = state.attendanceRecords.find(
    (a) => a.staffId === effectiveStaffId && a.tanggal === todayStr
  );

  const handleClockIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveStaffId) return;
    clockInStaff(effectiveStaffId, attStatus, attNote.trim());
    setAttNote('');
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFormErr('');
    setStaffFormOk('');
    if (!staffNama.trim() || !staffJabatan.trim()) {
      setStaffFormErr('Nama lengkap dan jabatan personel wajib diisi.');
      return;
    }
    addStaffMember({
      nama: staffNama.trim(),
      jabatan: staffJabatan.trim(),
      roleType: staffRoleType,
      jadwalLiburDefault: staffLiburDefault,
    });
    setStaffFormOk(`Personel "${staffNama.trim()}" berhasil ditambahkan ke daftar SDM.`);
    setStaffNama('');
    setStaffJabatan('');
  };

  const handleSubmitSwap = (e: React.FormEvent) => {
    e.preventDefault();
    setSwapErr('');
    setSwapSuccess('');

    const staff = state.staffList.find((s) => s.id === effectiveSwapStaffId);
    if (!staff) {
      setSwapErr('Pilih personel terlebih dahulu.');
      return;
    }
    if (!swapOrigDate || !swapNewDate || swapOrigDate === swapNewDate) {
      setSwapErr('Tanggal libur awal dan tanggal pengganti harus berbeda dan valid.');
      return;
    }
    if (!swapReason.trim()) {
      setSwapErr('Alasan pengajuan ganti libur wajib diisi.');
      return;
    }

    submitDayOffSwap({
      staffId: staff.id,
      staffNama: staff.nama,
      tanggalLiburAwal: swapOrigDate,
      tanggalPengganti: swapNewDate,
      alasan: swapReason.trim(),
    });
    setSwapReason('');
    setSwapSuccess(
      `Pengajuan ganti hari libur ${staff.nama} telah dikirim dan menunggu persetujuan Manajer.`
    );
  };

  const pendingSwapsCount = state.dayOffSwaps.filter(
    (s) => s.status === 'Menunggu Persetujuan'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {subModule === 'attendance' && 'Absensi Harian Karyawan & Manajer'}
            {subModule === 'calendar' && 'Kalender Kerja Bulanan Tim'}
            {subModule === 'swap' && 'Pengajuan & Persetujuan Tukar Hari Libur'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {subModule === 'attendance' &&
              'Catat absen masuk/pulang harian serta pantau kepatuhan kehadiran seluruh personel.'}
            {subModule === 'calendar' &&
              'Jadwal kerja masuk dan libur per personel yang otomatis terbarui saat ganti libur disetujui.'}
            {subModule === 'swap' &&
              'Formulir pengajuan tukar hari libur karyawan dan persetujuan oleh Manajer.'}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-200/80 p-1 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('hr-attendance')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'attendance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Absensi Harian
          </button>
          <button
            type="button"
            onClick={() => onNavigate('hr-calendar')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'calendar'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Kalender Kerja
          </button>
          <button
            type="button"
            onClick={() => onNavigate('hr-swap')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subModule === 'swap'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tukar Libur ({pendingSwapsCount})
          </button>
        </div>
      </div>

      {/* ================================================= */}
      {/* SUB-MODUL 1: ABSENSI HARIAN                       */}
      {/* ================================================= */}
      {subModule === 'attendance' && (
        <div className="space-y-6">
          {canManageStaff && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-red-700" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Kelola Data Personel KDKMP ({state.staffList.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Daftarkan karyawan dan manajer unit beserta hari libur rutinnya untuk absensi dan kalender kerja.
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleAddStaff} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-3">
                  <label htmlFor="stf-nama" className="block text-xs font-semibold text-slate-700">
                    Nama Lengkap
                  </label>
                  <input
                    id="stf-nama"
                    type="text"
                    value={staffNama}
                    onChange={(e) => setStaffNama(e.target.value)}
                    placeholder="Nama personel"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="stf-jabatan" className="block text-xs font-semibold text-slate-700">
                    Jabatan
                  </label>
                  <input
                    id="stf-jabatan"
                    type="text"
                    value={staffJabatan}
                    onChange={(e) => setStaffJabatan(e.target.value)}
                    placeholder="Contoh: Kasir & Staf Gudang"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="stf-role" className="block text-xs font-semibold text-slate-700">
                    Peran
                  </label>
                  <select
                    id="stf-role"
                    value={staffRoleType}
                    onChange={(e) => setStaffRoleType(e.target.value as 'karyawan' | 'manajer')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="karyawan">Karyawan</option>
                    <option value="manajer">Manajer</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="stf-libur" className="block text-xs font-semibold text-slate-700">
                    Libur Rutin
                  </label>
                  <select
                    id="stf-libur"
                    value={staffLiburDefault}
                    onChange={(e) => setStaffLiburDefault(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    {WEEKDAY_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="min-h-[38px] w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    Tambah Personel
                  </button>
                </div>
              </form>

              {staffFormErr && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {staffFormErr}
                </div>
              )}
              {staffFormOk && (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {staffFormOk}
                </div>
              )}

              {state.staffList.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {state.staffList.map((st) => {
                    const dayLabel =
                      WEEKDAY_OPTIONS.find((w) => w.value === st.jadwalLiburDefault)?.label ?? '-';
                    return (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">{st.nama}</div>
                          <div className="truncate text-[11px] text-slate-500">
                            {st.jabatan} · Libur {dayLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeStaffMember(st.id)}
                          aria-label={`Hapus personel ${st.nama}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-100 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {canSubmitAttendance && (
              <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-red-700" />
                    <h2 className="text-base font-bold text-slate-900">
                      Absen Masuk / Pulang ({todayStr})
                    </h2>
                  </div>
                </div>

                {state.staffList.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                    Belum ada data personel terdaftar.{' '}
                    {canManageStaff
                      ? 'Gunakan panel "Kelola Data Personel" di atas untuk mendaftarkan tim terlebih dahulu.'
                      : 'Minta Manajer Unit menambahkan daftar personel terlebih dahulu.'}
                  </div>
                ) : (
                  <form onSubmit={handleClockIn} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="att-staff" className="block text-xs font-semibold text-slate-700">
                        Nama Personel
                      </label>
                      <select
                        id="att-staff"
                        value={effectiveStaffId}
                        onChange={(e) => setSelectedStaffId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {state.staffList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nama} ({s.jabatan})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="att-status" className="block text-xs font-semibold text-slate-700">
                        Status Kehadiran
                      </label>
                      <select
                        id="att-status"
                        value={attStatus}
                        onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Hadir">Hadir</option>
                        <option value="Terlambat">Terlambat</option>
                        <option value="Izin">Izin</option>
                        <option value="Sakit">Sakit</option>
                        <option value="Libur">Libur</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="att-note" className="block text-xs font-semibold text-slate-700">
                        Catatan Kehadiran (Opsional)
                      </label>
                      <input
                        id="att-note"
                        type="text"
                        value={attNote}
                        onChange={(e) => setAttNote(e.target.value)}
                        placeholder="Contoh: Piket buka toko pagi / keterangan izin"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={Boolean(todayOpenAttendance)}
                        className="min-h-[44px] flex-1 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {todayOpenAttendance
                          ? `Sudah Absen Masuk (${todayOpenAttendance.jamMasuk})`
                          : 'Absen Masuk Sekarang'}
                      </button>

                      {todayOpenAttendance && !todayOpenAttendance.jamPulang && (
                        <button
                          type="button"
                          onClick={() => clockOutStaff(todayOpenAttendance.id)}
                          className="min-h-[44px] flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                        >
                          Absen Pulang Sekarang
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </section>
            )}

            <section
              className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
                canSubmitAttendance ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Riwayat Absensi Seluruh Tim
                  </h2>
                  <p className="text-xs text-slate-500">
                    Mencakup kehadiran Karyawan maupun Manajer Unit.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        `absensi-kdkmp-${todayStr}.csv`,
                        ['Tanggal', 'Nama', 'Jabatan', 'Jam Masuk', 'Jam Pulang', 'Status', 'Catatan'],
                        state.attendanceRecords.map((a) => [
                          a.tanggal,
                          a.staffNama,
                          a.jabatan,
                          a.jamMasuk,
                          a.jamPulang || '-',
                          a.status,
                          a.catatan,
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
                      exportToJson(`absensi-kdkmp-${todayStr}.json`, state.attendanceRecords)
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Tanggal</th>
                      <th className="py-2.5 px-3">Personel</th>
                      <th className="py-2.5 px-3">Masuk</th>
                      <th className="py-2.5 px-3">Pulang</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.attendanceRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                          Belum ada riwayat absensi tercatat.
                        </td>
                      </tr>
                    ) : (
                      state.attendanceRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {rec.tanggal}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{rec.staffNama}</div>
                            <div className="text-xs text-slate-500">{rec.jabatan}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-800">{rec.jamMasuk}</td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-800">
                            {rec.jamPulang || 'Belum Pulang'}
                          </td>
                          <td className="py-3 px-3 text-xs font-semibold">
                            <span
                              className={
                                rec.status === 'Hadir'
                                  ? 'text-emerald-700'
                                  : rec.status === 'Terlambat'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                              }
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-xs text-slate-600">{rec.catatan || '-'}</td>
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
      {/* SUB-MODUL 2: KALENDER KERJA BULANAN               */}
      {/* ================================================= */}
      {subModule === 'calendar' && (
        <div className="space-y-5">
          {/* Penjelasan Warna & Kode Huruf */}
          <section
            aria-label="Penjelasan Warna dan Kode Huruf Kalender"
            className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Info className="h-4 w-4 text-red-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Penjelasan Warna &amp; Kode Huruf Jadwal Kerja
              </h2>
            </div>
            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-emerald-200 bg-emerald-100 font-mono text-xs font-bold text-emerald-900">
                  M
                </span>
                <div>
                  <div className="text-xs font-bold text-emerald-950">Masuk Kerja Normal</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-emerald-800">
                    Warna hijau menandakan jadwal shift kerja reguler sesuai hari operasional.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-100/80 p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-slate-200 font-mono text-xs font-bold text-slate-700">
                  L
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900">Libur Rutin Mingguan</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-600">
                    Warna abu-abu menandakan hari libur mingguan tetap masing-masing personel.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/90 p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-amber-300 bg-amber-100 font-mono text-xs font-bold text-amber-900">
                  T
                </span>
                <div>
                  <div className="text-xs font-bold text-amber-950">Libur Pengganti (Tukar)</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-amber-800">
                    Warna kuning/amber adalah tanggal libur baru hasil pengajuan tukar libur disetujui Manajer.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50/80 p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sky-300 bg-sky-100 font-mono text-xs font-bold text-sky-900">
                  G
                </span>
                <div>
                  <div className="text-xs font-bold text-sky-950">Masuk Pengganti</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-sky-800">
                    Warna biru menandakan libur awal yang berubah menjadi hari masuk karena ditukar.
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Visual 7-Column Calendar Grid */}
            <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-8">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleShiftMonth(-1)}
                    aria-label="Bulan Sebelumnya"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-[155px] text-center">
                    <h2 className="text-base font-bold text-slate-900">
                      {MONTH_NAMES[calMonth - 1]} {calYear}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleShiftMonth(1)}
                    aria-label="Bulan Berikutnya"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter Personel Kalender"
                    value={calStaffFilter}
                    onChange={(e) => setCalStaffFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
                  >
                    <option value="semua">Semua Personel ({state.staffList.length})</option>
                    {state.staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Bulan Kalender Kerja"
                    value={calMonth}
                    onChange={(e) => setCalMonth(Number(e.target.value))}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Tahun Kalender Kerja"
                    value={calYear}
                    onChange={(e) => setCalYear(Number(e.target.value))}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
                  >
                    <option value={calYear - 1}>{calYear - 1}</option>
                    <option value={calYear}>{calYear}</option>
                    <option value={calYear + 1}>{calYear + 1}</option>
                  </select>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
                {WEEKDAYS_MON_FIRST.map((dayLabel, idx) => (
                  <div
                    key={dayLabel}
                    className={`py-1.5 text-center text-[11px] font-bold tracking-wide uppercase ${
                      idx === 6 ? 'text-red-700' : 'text-slate-500'
                    }`}
                  >
                    {dayLabel}
                  </div>
                ))}

                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[64px] sm:min-h-[104px] rounded-lg bg-slate-50/50"
                      />
                    );
                  }

                  const isToday = cell.iso === todayStr;
                  const isSelected = cell.iso === selectedCalDate;

                  if (filteredCalendarStaff.length === 1) {
                    const person = filteredCalendarStaff[0];
                    const info = getScheduleCodeForStaff(person, cell.iso);
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => setSelectedCalDate(cell.iso)}
                        className={`flex min-h-[72px] sm:min-h-[104px] flex-col justify-between rounded-lg border p-2 text-left transition-all ${info.cellClass} ${
                          isSelected
                            ? 'ring-2 ring-red-700'
                            : isToday
                            ? 'ring-1 ring-slate-900'
                            : 'hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-mono text-xs font-bold ${
                              isToday ? 'text-red-700' : 'text-slate-800'
                            }`}
                          >
                            {cell.day}
                          </span>
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-sm font-mono text-[11px] font-bold ${info.badgeClass}`}
                          >
                            {info.code}
                          </span>
                        </div>
                        <div className="hidden sm:block text-[11px] font-medium leading-tight text-slate-700">
                          {info.isOff
                            ? info.code === 'T'
                              ? 'Tukar Libur'
                              : 'Libur'
                            : info.code === 'G'
                            ? 'Masuk Ganti'
                            : 'Masuk'}
                        </div>
                      </button>
                    );
                  }

                  // All-team view
                  const offCount = filteredCalendarStaff.filter(
                    (st) => getScheduleCodeForStaff(st, cell.iso).isOff
                  ).length;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedCalDate(cell.iso)}
                      className={`flex min-h-[72px] sm:min-h-[104px] flex-col justify-between rounded-lg border bg-white p-1.5 sm:p-2 text-left transition-all ${
                        isSelected
                          ? 'border-red-700 ring-2 ring-red-700 bg-red-50/20'
                          : isToday
                          ? 'border-slate-900 ring-1 ring-slate-900'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-mono text-xs font-bold ${
                            isToday ? 'text-red-700' : 'text-slate-900'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {offCount > 0 && (
                          <span className="font-mono text-[10px] font-semibold text-amber-800">
                            {offCount}L
                          </span>
                        )}
                      </div>

                      {/* Desktop staff tags */}
                      <div className="mt-1 hidden sm:flex sm:flex-col gap-0.5">
                        {filteredCalendarStaff.map((st) => {
                          const info = getScheduleCodeForStaff(st, cell.iso);
                          const firstName = st.nama.split(' ')[0] === 'H.' ? st.nama.split(' ')[1] : st.nama.split(' ')[0];
                          return (
                            <div
                              key={st.id}
                              className={`flex items-center justify-between rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${info.badgeClass}`}
                            >
                              <span className="truncate">{firstName}</span>
                              <span className="font-mono font-bold ml-1">{info.code}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Mobile compact dots */}
                      <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                        {filteredCalendarStaff.map((st) => {
                          const info = getScheduleCodeForStaff(st, cell.iso);
                          return (
                            <span
                              key={st.id}
                              className={`inline-flex h-4 w-4 items-center justify-center rounded-sm font-mono text-[9px] font-bold ${info.badgeClass}`}
                            >
                              {info.code}
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right Selected Date Inspector Panel */}
            <aside className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-semibold text-red-700">Detail Jadwal Tanggal</div>
                  <h3 className="mt-0.5 font-mono text-base font-bold text-slate-900">
                    {selectedCalDate}
                    {selectedCalDate === todayStr && (
                      <span className="ml-2 text-xs font-sans font-semibold text-emerald-700">
                        (Hari Ini)
                      </span>
                    )}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('hr-swap')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  Ajukan Tukar
                </button>
              </div>

              <div className="space-y-2.5">
                {state.staffList.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                    Belum ada personel terdaftar. Daftarkan personel melalui sub-modul Absensi Harian untuk melihat jadwal kerja.
                  </div>
                ) : (
                  state.staffList.map((staff) => {
                    const info = getScheduleCodeForStaff(staff, selectedCalDate);
                    return (
                      <div
                        key={staff.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${info.cellClass}`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {staff.nama}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{staff.jabatan}</div>
                          <div className="mt-1 text-[11px] font-medium text-slate-700">
                            {info.label}
                          </div>
                        </div>
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${info.badgeClass}`}
                        >
                          {info.code}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 leading-relaxed">
                Klik tanggal mana saja pada kalender di sebelah kiri untuk melihat status masuk atau libur seluruh personel KDKMP Cikalong.
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-MODUL 3: PENGAJUAN & PERSETUJUAN TUKAR LIBUR  */}
      {/* ================================================= */}
      {subModule === 'swap' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {canRequestSwap && (
            <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <RefreshCw className="h-4 w-4 text-red-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Form Pengajuan Ganti Libur
                </h2>
              </div>

              {state.staffList.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                  Belum ada data personel terdaftar. Tambahkan personel di sub-modul Absensi Harian terlebih dahulu.
                </div>
              ) : (
                <form onSubmit={handleSubmitSwap} className="mt-4 space-y-3.5">
                  <div>
                    <label htmlFor="swp-staff" className="block text-xs font-semibold text-slate-700">
                      Nama Karyawan
                    </label>
                    <select
                      id="swp-staff"
                      value={effectiveSwapStaffId}
                      onChange={(e) => setSwapStaffId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {state.staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama} ({s.jabatan})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="swp-orig"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Tanggal Libur Awal
                      </label>
                      <input
                        id="swp-orig"
                        type="date"
                        value={swapOrigDate}
                        onChange={(e) => setSwapOrigDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="swp-new" className="block text-xs font-semibold text-slate-700">
                        Tanggal Pengganti Libur
                      </label>
                      <input
                        id="swp-new"
                        type="date"
                        value={swapNewDate}
                        onChange={(e) => setSwapNewDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="swp-alasan" className="block text-xs font-semibold text-slate-700">
                      Alasan Pengajuan
                    </label>
                    <textarea
                      id="swp-alasan"
                      rows={3}
                      value={swapReason}
                      onChange={(e) => setSwapReason(e.target.value)}
                      placeholder="Jelaskan keperluan tukar hari libur..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  {swapErr && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                      {swapErr}
                    </div>
                  )}
                  {swapSuccess && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      {swapSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Ajukan Ganti Hari Libur
                  </button>
                </form>
              )}
            </section>
          )}

          <section
            className={`rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs ${
              canRequestSwap ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daftar Pengajuan Ganti Libur ({state.dayOffSwaps.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Persetujuan oleh Manajer otomatis mengubah Kalender Kerja.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('hr-calendar')}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Lihat Kalender
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {state.dayOffSwaps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  Belum ada pengajuan tukar hari libur.
                </div>
              ) : (
                state.dayOffSwaps.map((sw) => (
                  <div
                    key={sw.id}
                    className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{sw.staffNama}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-600">
                        Libur Awal: {sw.tanggalLiburAwal} → Pengganti: {sw.tanggalPengganti}
                      </div>
                      <div className="mt-1 text-xs text-slate-600">Alasan: {sw.alasan}</div>
                      <div
                        className={`mt-1.5 text-xs font-semibold ${
                          sw.status === 'Disetujui'
                            ? 'text-emerald-700'
                            : sw.status === 'Ditolak'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        Status: {sw.status}
                        {sw.diprosesOleh ? ` (${sw.diprosesOleh})` : ''}
                      </div>
                    </div>

                    {canApproveSwap && sw.status === 'Menunggu Persetujuan' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => processDayOffSwap(sw.id, true)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => processDayOffSwap(sw.id, false)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Tolak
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
    </div>
  );
};
