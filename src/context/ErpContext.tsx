import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AttendanceRecord,
  CashierDailyClosing,
  DayOffSwapRequest,
  ErpState,
  FacilityReport,
  FacilityStatus,
  Farmer,
  FertilizerSale,
  InboundRecord,
  LpgSale,
  OperationalExpense,
  PaymentMethod,
  PrivilegedRole,
  RetailSale,
  Role,
  StaffMember,
  StockOpnameSession,
  TargetConfig,
} from '../types/erp';
import { createSeedData } from '../data/seedData';
import {
  applyDayOffSwapApproval,
  calculateOpnameRow,
  getCurrentTimeHhMm,
  getTodayIso,
  settleFertilizerDp,
} from '../utils/erpLogic';
import { DEFAULT_ROLE_PINS, isPinProtectedRole, ROLE_PROFILES } from '../utils/rbac';

const STORAGE_KEY = 'kdkmp_cikalong_erp_prod_v1';
const LEGACY_DEMO_KEY = 'kdkmp_cikalong_erp_v1';

interface ErpContextValue {
  state: ErpState;
  attemptLoginAsRole: (
    role: Role,
    options?: { customName?: string; pin?: string }
  ) => { ok: true } | { ok: false; error: string };
  updateRolePin: (
    targetRole: PrivilegedRole,
    newPin: string
  ) => { ok: true } | { ok: false; error: string };
  logout: () => void;
  resetSeedData: () => void;
  updateTargetConfig: (config: Pick<TargetConfig, 'targetHarian' | 'targetBulanan'>) => void;
  setDailyTargetForDate: (dateIso: string, nominal: number) => void;
  removeDailyTargetForDate: (dateIso: string) => void;
  addFarmer: (farmer: Omit<Farmer, 'id'>) => void;
  addFertilizerSale: (sale: FertilizerSale) => void;
  verifyRepresentativeSale: (saleId: string) => void;
  settleFertilizerSaleDp: (saleId: string, metode: PaymentMethod) => void;
  addLpgSale: (sale: LpgSale) => void;
  addRetailSale: (sale: RetailSale) => void;
  addCashierClosing: (closing: CashierDailyClosing) => void;
  removeCashierClosing: (closingId: string) => void;
  addExpense: (expense: Omit<OperationalExpense, 'id'>) => void;
  addInboundRecord: (record: Omit<InboundRecord, 'id'>) => void;
  updateOpnameItem: (
    sessionId: string,
    itemId: string,
    stokDisplay: number,
    stokGudang: number,
    catatanPenyebab: string
  ) => void;
  addOpnameItem: (
    sessionId: string,
    item: {
      namaBarang: string;
      satuan: string;
      hargaPokok: number;
      stokSistem: number;
    }
  ) => void;
  createOpnameSession: (periodeLabel: string, mingguKe: number) => string;
  finalizeOpnameSession: (sessionId: string) => void;
  addStaffMember: (staff: Omit<StaffMember, 'id' | 'tanggalLiburOverrides'>) => void;
  removeStaffMember: (staffId: string) => void;
  clockInStaff: (staffId: string, status: AttendanceRecord['status'], catatan: string) => void;
  clockOutStaff: (attendanceId: string) => void;
  submitDayOffSwap: (req: Omit<DayOffSwapRequest, 'id' | 'status' | 'tanggalPengajuan'>) => void;
  processDayOffSwap: (swapId: string, approved: boolean) => void;
  addFacilityReport: (report: Omit<FacilityReport, 'id' | 'status'>) => void;
  updateFacilityStatus: (reportId: string, status: FacilityStatus, tindakLanjut: string) => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function loadInitialState(): ErpState {
  const seed = createSeedData();
  try {
    window.localStorage.removeItem(LEGACY_DEMO_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ErpState>;
      if (parsed && Array.isArray(parsed.farmers) && Array.isArray(parsed.staffList)) {
        const migratedOpnames = Array.isArray(parsed.opnameSessions)
          ? parsed.opnameSessions.map((session) => ({
              ...session,
              items: (session.items ?? []).map((item) =>
                calculateOpnameRow({
                  ...item,
                  stokDisplay:
                    typeof item.stokDisplay === 'number' ? item.stokDisplay : 0,
                  stokGudang:
                    typeof item.stokGudang === 'number'
                      ? item.stokGudang
                      : item.stokFisik ?? 0,
                })
              ),
            }))
          : seed.opnameSessions;
        return {
          ...seed,
          ...parsed,
          rolePins: {
            ...DEFAULT_ROLE_PINS,
            ...(parsed.rolePins ?? {}),
          },
          targetConfig: {
            ...seed.targetConfig,
            ...(parsed.targetConfig ?? {}),
            dailyTargets: {
              ...(seed.targetConfig.dailyTargets ?? {}),
              ...(parsed.targetConfig?.dailyTargets ?? {}),
            },
          },
          cashierClosings: Array.isArray(parsed.cashierClosings)
            ? parsed.cashierClosings
            : seed.cashierClosings,
          opnameSessions: migratedOpnames,
        };
      }
    }
  } catch {
    // Fallback to clean empty state if localStorage is corrupted
  }
  return seed;
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ErpState>(() => {
    const initial = loadInitialState();
    // Support ?autostart=1 (optional role via ?role=manajer) for automated verification
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !initial.activeRole) {
        const roleParam = params.get('role') as Role | null;
        const targetRole: Role =
          roleParam && roleParam in ROLE_PROFILES ? roleParam : 'manajer';
        return {
          ...initial,
          activeRole: targetRole,
          activeUserName: ROLE_PROFILES[targetRole].defaultUserName,
        };
      }
    }
    return initial;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded errors gracefully
    }
  }, [state]);

  const attemptLoginAsRole = (
    role: Role,
    options?: { customName?: string; pin?: string }
  ): { ok: true } | { ok: false; error: string } => {
    if (isPinProtectedRole(role)) {
      const expectedPin = state.rolePins[role] || DEFAULT_ROLE_PINS[role];
      const enteredPin = (options?.pin ?? '').trim();
      if (enteredPin !== expectedPin) {
        return {
          ok: false,
          error: `PIN privasi untuk akun ${ROLE_PROFILES[role].title} tidak cocok.`,
        };
      }
    }
    const profile = ROLE_PROFILES[role];
    setState((prev) => ({
      ...prev,
      activeRole: role,
      activeUserName: options?.customName?.trim() || profile.defaultUserName,
    }));
    return { ok: true };
  };

  const updateRolePin = (
    targetRole: PrivilegedRole,
    newPin: string
  ): { ok: true } | { ok: false; error: string } => {
    const cleaned = newPin.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      return { ok: false, error: 'PIN wajib berupa 4 sampai 6 digit angka.' };
    }
    setState((prev) => ({
      ...prev,
      rolePins: {
        ...prev.rolePins,
        [targetRole]: cleaned,
      },
    }));
    return { ok: true };
  };

  const logout = () => {
    setState((prev) => ({
      ...prev,
      activeRole: null,
    }));
  };

  const resetSeedData = () => {
    const fresh = createSeedData();
    setState((prev) => ({
      ...fresh,
      rolePins: prev.rolePins,
      activeRole: prev.activeRole,
      activeUserName: prev.activeUserName,
    }));
  };

  const updateTargetConfig = (
    config: Pick<TargetConfig, 'targetHarian' | 'targetBulanan'>
  ) => {
    setState((prev) => ({
      ...prev,
      targetConfig: {
        ...prev.targetConfig,
        targetHarian: config.targetHarian,
        targetBulanan: config.targetBulanan,
      },
    }));
  };

  const setDailyTargetForDate = (dateIso: string, nominal: number) => {
    if (!dateIso || !Number.isFinite(nominal) || nominal <= 0) return;
    setState((prev) => ({
      ...prev,
      targetConfig: {
        ...prev.targetConfig,
        dailyTargets: {
          ...(prev.targetConfig.dailyTargets ?? {}),
          [dateIso]: Math.round(nominal),
        },
      },
    }));
  };

  const removeDailyTargetForDate = (dateIso: string) => {
    setState((prev) => {
      const nextDaily = { ...(prev.targetConfig.dailyTargets ?? {}) };
      delete nextDaily[dateIso];
      return {
        ...prev,
        targetConfig: {
          ...prev.targetConfig,
          dailyTargets: nextDaily,
        },
      };
    });
  };

  const addFarmer = (farmer: Omit<Farmer, 'id'>) => {
    const newFarmer: Farmer = {
      ...farmer,
      id: `FRM-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      farmers: [newFarmer, ...prev.farmers],
    }));
  };

  const addFertilizerSale = (sale: FertilizerSale) => {
    setState((prev) => ({
      ...prev,
      fertilizerSales: [sale, ...prev.fertilizerSales],
    }));
  };

  const verifyRepresentativeSale = (saleId: string) => {
    setState((prev) => ({
      ...prev,
      fertilizerSales: prev.fertilizerSales.map((s) =>
        s.id === saleId
          ? { ...s, verifiedByManager: true, verifiedByName: prev.activeUserName }
          : s
      ),
    }));
  };

  const settleFertilizerSaleDp = (saleId: string, metode: PaymentMethod) => {
    const today = getTodayIso();
    setState((prev) => ({
      ...prev,
      fertilizerSales: prev.fertilizerSales.map((s) =>
        s.id === saleId
          ? settleFertilizerDp(s, today, prev.activeUserName || 'Petugas Kasir', metode)
          : s
      ),
    }));
  };

  const addLpgSale = (sale: LpgSale) => {
    setState((prev) => ({
      ...prev,
      lpgSales: [sale, ...prev.lpgSales],
    }));
  };

  const addRetailSale = (sale: RetailSale) => {
    setState((prev) => ({
      ...prev,
      retailSales: [sale, ...prev.retailSales],
    }));
  };

  const addCashierClosing = (closing: CashierDailyClosing) => {
    setState((prev) => ({
      ...prev,
      cashierClosings: [closing, ...(prev.cashierClosings ?? [])],
    }));
  };

  const removeCashierClosing = (closingId: string) => {
    setState((prev) => ({
      ...prev,
      cashierClosings: (prev.cashierClosings ?? []).filter((c) => c.id !== closingId),
    }));
  };

  const addExpense = (expense: Omit<OperationalExpense, 'id'>) => {
    const newExpense: OperationalExpense = {
      ...expense,
      id: `EXP-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      expenses: [newExpense, ...prev.expenses],
    }));
  };

  const addInboundRecord = (record: Omit<InboundRecord, 'id'>) => {
    const newRecord: InboundRecord = {
      ...record,
      id: `INB-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      inboundRecords: [newRecord, ...prev.inboundRecords],
    }));
  };

  const updateOpnameItem = (
    sessionId: string,
    itemId: string,
    stokDisplay: number,
    stokGudang: number,
    catatanPenyebab: string
  ) => {
    setState((prev) => ({
      ...prev,
      opnameSessions: prev.opnameSessions.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          items: session.items.map((item) => {
            if (item.id !== itemId) return item;
            return calculateOpnameRow({
              ...item,
              stokDisplay,
              stokGudang,
              catatanPenyebab,
            });
          }),
        };
      }),
    }));
  };

  const addOpnameItem = (
    sessionId: string,
    item: {
      namaBarang: string;
      satuan: string;
      hargaPokok: number;
      stokSistem: number;
    }
  ) => {
    const newRow = calculateOpnameRow({
      id: `OPN-ITM-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      namaBarang: item.namaBarang.trim(),
      satuan: item.satuan.trim() || 'Unit',
      hargaPokok: Math.max(0, Math.round(item.hargaPokok)),
      stokSistem: Math.max(0, Math.round(item.stokSistem)),
      stokDisplay: 0,
      stokGudang: 0,
      catatanPenyebab: '',
    });
    setState((prev) => ({
      ...prev,
      opnameSessions: prev.opnameSessions.map((session) =>
        session.id === sessionId && session.statusFinal === 'Draft'
          ? { ...session, items: [...session.items, newRow] }
          : session
      ),
    }));
  };

  const createOpnameSession = (periodeLabel: string, mingguKe: number): string => {
    const now = new Date();
    const id = `OPN-${Date.now()}`;
    const newSession: StockOpnameSession = {
      id,
      periodeLabel,
      mingguKe,
      tanggal: getTodayIso(now),
      bulan: now.getMonth() + 1,
      tahun: now.getFullYear(),
      petugas: state.activeUserName || 'Staf Gudang',
      statusFinal: 'Draft',
      items: [],
    };
    setState((prev) => ({
      ...prev,
      opnameSessions: [newSession, ...prev.opnameSessions],
    }));
    return id;
  };

  const finalizeOpnameSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      opnameSessions: prev.opnameSessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              statusFinal: 'Diaudit Manajer',
              finalizedBy: prev.activeUserName || 'Manajer',
            }
          : s
      ),
    }));
  };

  const addStaffMember = (staff: Omit<StaffMember, 'id' | 'tanggalLiburOverrides'>) => {
    const newMember: StaffMember = {
      ...staff,
      id: `STF-${Date.now()}`,
      tanggalLiburOverrides: {},
    };
    setState((prev) => ({
      ...prev,
      staffList: [...prev.staffList, newMember],
    }));
  };

  const removeStaffMember = (staffId: string) => {
    setState((prev) => ({
      ...prev,
      staffList: prev.staffList.filter((s) => s.id !== staffId),
    }));
  };

  const clockInStaff = (
    staffId: string,
    status: AttendanceRecord['status'],
    catatan: string
  ) => {
    const staff = state.staffList.find((s) => s.id === staffId);
    if (!staff) return;
    const today = getTodayIso();
    const nowTime = getCurrentTimeHhMm();
    const newRecord: AttendanceRecord = {
      id: `ATT-${Date.now()}`,
      staffId: staff.id,
      staffNama: staff.nama,
      jabatan: staff.jabatan,
      tanggal: today,
      jamMasuk: status === 'Hadir' || status === 'Terlambat' ? nowTime : '-',
      jamPulang: '',
      status,
      catatan,
    };
    setState((prev) => ({
      ...prev,
      attendanceRecords: [newRecord, ...prev.attendanceRecords],
    }));
  };

  const clockOutStaff = (attendanceId: string) => {
    const nowTime = getCurrentTimeHhMm();
    setState((prev) => ({
      ...prev,
      attendanceRecords: prev.attendanceRecords.map((a) =>
        a.id === attendanceId ? { ...a, jamPulang: nowTime } : a
      ),
    }));
  };

  const submitDayOffSwap = (
    req: Omit<DayOffSwapRequest, 'id' | 'status' | 'tanggalPengajuan'>
  ) => {
    const newSwap: DayOffSwapRequest = {
      ...req,
      id: `SWP-${Date.now()}`,
      status: 'Menunggu Persetujuan',
      tanggalPengajuan: getTodayIso(),
    };
    setState((prev) => ({
      ...prev,
      dayOffSwaps: [newSwap, ...prev.dayOffSwaps],
    }));
  };

  const processDayOffSwap = (swapId: string, approved: boolean) => {
    setState((prev) => {
      const target = prev.dayOffSwaps.find((s) => s.id === swapId);
      if (!target) return prev;
      const { updatedStaffList, updatedSwap } = applyDayOffSwapApproval(
        prev.staffList,
        target,
        approved,
        prev.activeUserName || 'Manajer'
      );
      return {
        ...prev,
        staffList: updatedStaffList,
        dayOffSwaps: prev.dayOffSwaps.map((s) => (s.id === swapId ? updatedSwap : s)),
      };
    });
  };

  const addFacilityReport = (report: Omit<FacilityReport, 'id' | 'status'>) => {
    const newReport: FacilityReport = {
      ...report,
      id: `FAC-${Date.now()}`,
      status: 'Dilaporkan',
    };
    setState((prev) => ({
      ...prev,
      facilityReports: [newReport, ...prev.facilityReports],
    }));
  };

  const updateFacilityStatus = (
    reportId: string,
    status: FacilityStatus,
    tindakLanjut: string
  ) => {
    setState((prev) => ({
      ...prev,
      facilityReports: prev.facilityReports.map((r) =>
        r.id === reportId ? { ...r, status, tindakLanjut } : r
      ),
    }));
  };

  return (
    <ErpContext.Provider
      value={{
        state,
        attemptLoginAsRole,
        updateRolePin,
        logout,
        resetSeedData,
        updateTargetConfig,
        setDailyTargetForDate,
        removeDailyTargetForDate,
        addFarmer,
        addFertilizerSale,
        verifyRepresentativeSale,
        settleFertilizerSaleDp,
        addLpgSale,
        addRetailSale,
        addCashierClosing,
        removeCashierClosing,
        addExpense,
        addInboundRecord,
        updateOpnameItem,
        addOpnameItem,
        createOpnameSession,
        finalizeOpnameSession,
        addStaffMember,
        removeStaffMember,
        clockInStaff,
        clockOutStaff,
        submitDayOffSwap,
        processDayOffSwap,
        addFacilityReport,
        updateFacilityStatus,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used within ErpProvider');
  return ctx;
}
