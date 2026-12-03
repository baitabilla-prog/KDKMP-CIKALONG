import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AttendanceRecord,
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
  StockOpnameItem,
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

const STORAGE_KEY = 'kdkmp_cikalong_erp_v1';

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
  addExpense: (expense: Omit<OperationalExpense, 'id'>) => void;
  addInboundRecord: (record: Omit<InboundRecord, 'id'>) => void;
  updateOpnameItem: (
    sessionId: string,
    itemId: string,
    stokDisplay: number,
    stokGudang: number,
    catatanPenyebab: string
  ) => void;
  createOpnameSession: (periodeLabel: string, mingguKe: number) => void;
  finalizeOpnameSession: (sessionId: string) => void;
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
          opnameSessions: migratedOpnames,
        };
      }
    }
  } catch {
    // Fallback to clean seed data if localStorage is corrupted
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

  const createOpnameSession = (periodeLabel: string, mingguKe: number) => {
    const now = new Date();
    const defaultItems: StockOpnameItem[] = [
      calculateOpnameRow({
        id: `OPN-ITM-${Date.now()}-1`,
        namaBarang: 'Pupuk Urea Bersubsidi (50kg)',
        satuan: 'Sak',
        hargaPokok: 108000,
        stokSistem: 100,
        stokDisplay: 20,
        stokGudang: 80,
        catatanPenyebab: '',
      }),
      calculateOpnameRow({
        id: `OPN-ITM-${Date.now()}-2`,
        namaBarang: 'Pupuk NPK Phonska (50kg)',
        satuan: 'Sak',
        hargaPokok: 110000,
        stokSistem: 80,
        stokDisplay: 15,
        stokGudang: 65,
        catatanPenyebab: '',
      }),
      calculateOpnameRow({
        id: `OPN-ITM-${Date.now()}-3`,
        namaBarang: 'Gas LPG 3kg',
        satuan: 'Tabung',
        hargaPokok: 16500,
        stokSistem: 90,
        stokDisplay: 25,
        stokGudang: 65,
        catatanPenyebab: '',
      }),
      calculateOpnameRow({
        id: `OPN-ITM-${Date.now()}-4`,
        namaBarang: 'Beras Medium Cianjur 5kg',
        satuan: 'Karung',
        hargaPokok: 67000,
        stokSistem: 35,
        stokDisplay: 15,
        stokGudang: 20,
        catatanPenyebab: '',
      }),
    ];

    const newSession: StockOpnameSession = {
      id: `OPN-${Date.now()}`,
      periodeLabel,
      mingguKe,
      tanggal: getTodayIso(now),
      bulan: now.getMonth() + 1,
      tahun: now.getFullYear(),
      petugas: state.activeUserName || 'Staf Gudang',
      statusFinal: 'Draft',
      items: defaultItems,
    };
    setState((prev) => ({
      ...prev,
      opnameSessions: [newSession, ...prev.opnameSessions],
    }));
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
        addExpense,
        addInboundRecord,
        updateOpnameItem,
        createOpnameSession,
        finalizeOpnameSession,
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
