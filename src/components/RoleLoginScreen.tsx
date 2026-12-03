import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import { PrivilegedRole, Role } from '../types/erp';
import { isPinProtectedRole, ROLE_PROFILES } from '../utils/rbac';
import { useErp } from '../context/ErpContext';
import { PinPromptModal } from './PinModal';

const ROLE_ORDER: Role[] = ['karyawan', 'manajer', 'pengurus', 'pengawas'];

const ROLE_ICONS: Record<Role, React.ReactNode> = {
  karyawan: <UserCheck className="h-5 w-5" />,
  manajer: <Users className="h-5 w-5" />,
  pengurus: <Building2 className="h-5 w-5" />,
  pengawas: <ShieldCheck className="h-5 w-5" />,
};

export const RoleLoginScreen: React.FC = () => {
  const { state, attemptLoginAsRole } = useErp();
  const [selectedRole, setSelectedRole] = useState<Role>('karyawan');
  const [customName, setCustomName] = useState<string>('');
  const [pendingPinRole, setPendingPinRole] = useState<PrivilegedRole | null>(null);
  const [pendingName, setPendingName] = useState<string>('');

  const activeProfile = ROLE_PROFILES[selectedRole];

  const handleEnter = (roleToEnter: Role, overrideName?: string) => {
    const cleanName = (overrideName ?? '').trim() || undefined;
    if (isPinProtectedRole(roleToEnter)) {
      setPendingName(cleanName ?? '');
      setPendingPinRole(roleToEnter);
      return;
    }
    attemptLoginAsRole(roleToEnter, { customName: cleanName });
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900">
      {/* Top Cooperative Hero Strip */}
      <div className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-10">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-red-400">
              <Store className="h-4 w-4" />
              <span>KOPERASI DESA MERAH PUTIH · DESA CIKALONG</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Sistem Operasional Terpusat KDKMP Cikalong
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Manajemen terintegrasi untuk kasir ritel manual, penyaluran pupuk bersubsidi iPubers &amp; Gas LPG 3kg MAP Pertamina, logistik gudang, stok opname mingguan, dan SDM koperasi.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0 shrink-0">
            <div>
              <div className="text-xs text-slate-400">Unit Usaha</div>
              <div className="mt-0.5 text-sm font-semibold text-white">Ritel &amp; Subsidi</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Kepatuhan</div>
              <div className="mt-0.5 text-sm font-semibold text-white">iPubers &amp; MAP</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Keamanan</div>
              <div className="mt-0.5 text-sm font-semibold text-white">PIN 4 Level</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Selection Workspace */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Role Grid */}
          <section className="space-y-5 lg:col-span-7" aria-label="Pilih Peran Akses">
            <div className="flex items-baseline justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Pilih Level Hak Akses Masuk
                </h2>
                <p className="text-xs text-slate-500">
                  Akun Karyawan masuk langsung. Akun Manajer, Pengurus, &amp; Pengawas dilindungi PIN privasi.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ROLE_ORDER.map((roleKey) => {
                const profile = ROLE_PROFILES[roleKey];
                const isSelected = selectedRole === roleKey;
                const needsPin = isPinProtectedRole(roleKey);
                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => {
                      setSelectedRole(roleKey);
                      setCustomName('');
                    }}
                    className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all duration-150 ${
                      isSelected
                        ? 'border-red-700 bg-white shadow-md ring-1 ring-red-700'
                        : 'border-slate-200/90 bg-white shadow-xs hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                              isSelected
                                ? 'bg-red-700 text-white'
                                : 'bg-slate-100 text-slate-700 group-hover:bg-slate-200'
                            }`}
                          >
                            {ROLE_ICONS[roleKey]}
                          </div>
                          <div>
                            <div className="text-base font-bold text-slate-900">
                              {profile.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              {profile.isReadOnly ? 'Mode Audit / Baca' : 'Operasional Aktif'}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            needsPin
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {needsPin ? (
                            <>
                              <KeyRound className="h-3 w-3" />
                              PIN
                            </>
                          ) : (
                            'Langsung'
                          )}
                        </span>
                      </div>

                      <p className="mt-3 text-xs font-semibold text-slate-700">
                        {profile.subtitle}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        {profile.scopeSummary}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                      <span className="min-w-0 truncate text-slate-500">{profile.defaultUserName}</span>
                      <span
                        className={`shrink-0 font-semibold whitespace-nowrap ${
                          isSelected ? 'text-red-700' : 'text-slate-600'
                        }`}
                      >
                        {isSelected ? 'Aktif Dipilih' : 'Pilih Peran'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick 1-click Login Row */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-sm font-bold text-slate-900">Akses Cepat Masuk Sistem</h3>
                <span className="text-xs text-slate-500">
                  Akun berlabel kunci meminta PIN privasi
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {ROLE_ORDER.map((roleKey) => {
                  const needsPin = isPinProtectedRole(roleKey);
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => handleEnter(roleKey)}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-red-700 hover:bg-red-700 hover:text-white whitespace-nowrap"
                    >
                      {needsPin && <Lock className="h-3 w-3 shrink-0 opacity-75" />}
                      Masuk {ROLE_PROFILES[roleKey].title}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right Authority Detail Panel */}
          <aside className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-red-700">Matriks Kewenangan</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {activeProfile.title} · {activeProfile.subtitle}
                </h2>
              </div>
              {isPinProtectedRole(selectedRole) && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                  <Lock className="h-3 w-3" />
                  Wajib PIN
                </span>
              )}
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h3 className="text-xs font-bold tracking-wide text-slate-700">
                  Kewenangan yang Diizinkan
                </h3>
                <ul className="mt-2.5 space-y-2.5">
                  {activeProfile.allowedHighlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeProfile.restrictedHighlights.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold tracking-wide text-slate-700">
                    Batasan Hak Akses
                  </h3>
                  <ul className="mt-2.5 space-y-2">
                    {activeProfile.restrictedHighlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-slate-500">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-slate-100 pt-4">
                <label
                  htmlFor="login-petugas-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nama Petugas / Pengguna (Opsional)
                </label>
                <input
                  id="login-petugas-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={activeProfile.defaultUserName}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-red-700"
                />
              </div>

              <button
                type="button"
                onClick={() => handleEnter(selectedRole, customName)}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-red-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-red-800"
              >
                {isPinProtectedRole(selectedRole) && <Lock className="h-4 w-4" />}
                Masuk Ruang Kerja ({activeProfile.title})
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      </div>

      <PinPromptModal
        targetRole={pendingPinRole}
        rolePins={state.rolePins}
        onClose={() => setPendingPinRole(null)}
        onVerifyAndLogin={(pin) => {
          if (!pendingPinRole) return { ok: false, error: 'Peran tidak valid.' };
          const res = attemptLoginAsRole(pendingPinRole, {
            customName: pendingName || undefined,
            pin,
          });
          if (res.ok) {
            setPendingPinRole(null);
          }
          return res;
        }}
      />
    </div>
  );
};

