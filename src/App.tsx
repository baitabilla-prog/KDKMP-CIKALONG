/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ErpProvider, useErp } from './context/ErpContext';
import { ModuleKey } from './types/erp';
import { RoleLoginScreen } from './components/RoleLoginScreen';
import { LayoutShell } from './components/LayoutShell';
import { DashboardModule } from './components/DashboardModule';
import { SalesModule } from './components/SalesModule';
import { InboundModule } from './components/InboundModule';
import { OpnameModule } from './components/OpnameModule';
import { HrModule } from './components/HrModule';
import { FacilityModule } from './components/FacilityModule';
import { MonthlyReportModule } from './components/MonthlyReportModule';

const AppContent: React.FC = () => {
  const { state } = useErp();
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard-overview');

  if (!state.activeRole) {
    return <RoleLoginScreen />;
  }

  return (
    <LayoutShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {activeModule === 'dashboard-overview' && (
        <DashboardModule subModule="overview" onNavigate={setActiveModule} />
      )}
      {activeModule === 'dashboard-expenses' && (
        <DashboardModule subModule="expenses" onNavigate={setActiveModule} />
      )}
      {activeModule === 'sales-pupuk' && (
        <SalesModule subModule="pupuk" onNavigate={setActiveModule} />
      )}
      {activeModule === 'sales-lpg' && (
        <SalesModule subModule="lpg" onNavigate={setActiveModule} />
      )}
      {activeModule === 'sales-ritel' && (
        <SalesModule subModule="ritel" onNavigate={setActiveModule} />
      )}
      {activeModule === 'sales-kasir' && (
        <SalesModule subModule="kasir" onNavigate={setActiveModule} />
      )}
      {activeModule === 'inbound-entry' && (
        <InboundModule subModule="entry" onNavigate={setActiveModule} />
      )}
      {activeModule === 'inbound-recap' && (
        <InboundModule subModule="recap" onNavigate={setActiveModule} />
      )}
      {activeModule === 'opname-weekly' && <OpnameModule />}
      {activeModule === 'hr-attendance' && (
        <HrModule subModule="attendance" onNavigate={setActiveModule} />
      )}
      {activeModule === 'hr-calendar' && (
        <HrModule subModule="calendar" onNavigate={setActiveModule} />
      )}
      {activeModule === 'hr-swap' && (
        <HrModule subModule="swap" onNavigate={setActiveModule} />
      )}
      {activeModule === 'facility' && <FacilityModule />}
      {activeModule === 'report' && <MonthlyReportModule />}
    </LayoutShell>
  );
};

export default function App() {
  return (
    <ErpProvider>
      <AppContent />
    </ErpProvider>
  );
}
