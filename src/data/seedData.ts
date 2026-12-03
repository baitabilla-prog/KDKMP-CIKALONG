import { ErpState } from '../types/erp';
import { DEFAULT_ROLE_PINS } from '../utils/rbac';

export function createSeedData(): ErpState {
  return {
    activeRole: null,
    activeUserName: '',
    rolePins: { ...DEFAULT_ROLE_PINS },
    targetConfig: {
      targetHarian: 0,
      targetBulanan: 0,
      dailyTargets: {},
    },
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
  };
}
