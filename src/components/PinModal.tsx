import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { PrivilegedRole } from '../types/erp';
import { DEFAULT_ROLE_PINS, ROLE_PROFILES } from '../utils/rbac';
import { useErp } from '../context/ErpContext';

interface PinPromptModalProps {
  targetRole: PrivilegedRole | null;
  rolePins: Record<PrivilegedRole, string>;
  onClose: () => void;
  onVerifyAndLogin: (pin: string) => { ok: true } | { ok: false; error: string };
}

export const PinPromptModal: React.FC<PinPromptModalProps> = ({
  targetRole,
  rolePins,
  onClose,
  onVerifyAndLogin,
}) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showDefaultHint, setShowDefaultHint] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPin('');
    setShowPin(false);
    setShowDefaultHint(false);
    setError('');
  }, [targetRole]);

  if (!targetRole) return null;

  const profile = ROLE_PROFILES[targetRole];
  const isStillDefaultPin = rolePins[targetRole] === DEFAULT_ROLE_PINS[targetRole];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!pin.trim()) {
      setError('Masukkan PIN privasi terlebih dahulu.');
      return;
    }
    const res = onVerifyAndLogin(pin);
    if (!res.ok) {
      setError(res.error);
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-red-400 uppercase">
                Verifikasi Privasi Akun
              </p>
              <h2 id="pin-modal-title" className="text-base font-bold text-white">
                Masuk sebagai {profile.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog PIN"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-slate-600">
            Akun <span className="font-semibold text-slate-900">{profile.title}</span> ({profile.subtitle}) dilindungi PIN agar tidak dapat diakses bebas dari akun Karyawan.
          </p>

          <div>
            <label
              htmlFor="role-pin-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Masukkan PIN Privasi (4–6 digit angka)
            </label>
            <div className="relative mt-1.5">
              <input
                id="role-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                autoFocus
                autoComplete="off"
                value={pin}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '');
                  setPin(digitsOnly);
                  if (error) setError('');
                }}
                placeholder="••••••"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-10 font-mono text-base tracking-[0.25em] text-slate-900 placeholder:tracking-widest focus:border-red-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-red-700"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Discreet initial PIN hint only when PIN has never been customized */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            {isStillDefaultPin ? (
              <div className="flex items-center justify-between gap-2">
                <span>
                  {showDefaultHint ? (
                    <>
                      PIN standar awal {profile.title}:{' '}
                      <span className="font-mono font-bold text-slate-900">
                        {DEFAULT_ROLE_PINS[targetRole]}
                      </span>
                    </>
                  ) : (
                    'Menggunakan PIN standar awal'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setShowDefaultHint((v) => !v)}
                  className="shrink-0 font-semibold text-red-700 hover:underline"
                >
                  {showDefaultHint ? 'Sembunyikan' : 'Lihat PIN Standar'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-600">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>PIN privasi telah diubah pribadi oleh Manajer.</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-red-700 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-800"
            >
              Verifikasi &amp; Masuk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface PinManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRIVILEGED_ROLES: PrivilegedRole[] = ['manajer', 'pengurus', 'pengawas'];

export const PinManagerModal: React.FC<PinManagerModalProps> = ({ isOpen, onClose }) => {
  const { state, updateRolePin } = useErp();
  const [draftPins, setDraftPins] = useState<Record<PrivilegedRole, string>>({
    manajer: '',
    pengurus: '',
    pengawas: '',
  });
  const [feedback, setFeedback] = useState<{
    role?: PrivilegedRole;
    ok?: boolean;
    message?: string;
  }>({});

  useEffect(() => {
    if (isOpen) {
      setDraftPins({ manajer: '', pengurus: '', pengawas: '' });
      setFeedback({});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSavePin = (targetRole: PrivilegedRole) => {
    const res = updateRolePin(targetRole, draftPins[targetRole]);
    if (!res.ok) {
      setFeedback({ role: targetRole, ok: false, message: res.error });
      return;
    }
    setDraftPins((prev) => ({ ...prev, [targetRole]: '' }));
    setFeedback({
      role: targetRole,
      ok: true,
      message: `PIN privasi ${ROLE_PROFILES[targetRole].title} berhasil diperbarui.`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-manager-title"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-red-400" />
            <div>
              <h2 id="pin-manager-title" className="text-base font-bold text-white">
                Kelola PIN Privasi Akun
              </h2>
              <p className="text-xs text-slate-300">
                Ubah PIN akses (4–6 digit angka) untuk Manajer, Pengurus, &amp; Pengawas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kelola PIN"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {PRIVILEGED_ROLES.map((r) => {
            const profile = ROLE_PROFILES[r];
            const isDefault = state.rolePins[r] === DEFAULT_ROLE_PINS[r];
            return (
              <div
                key={r}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{profile.title}</div>
                    <div className="text-xs text-slate-500">{profile.subtitle}</div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                      isDefault
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isDefault ? 'PIN Standar Awal' : 'PIN Kustom Aktif'}
                  </span>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={`PIN baru ${profile.title}`}
                    value={draftPins[r]}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      setDraftPins((prev) => ({ ...prev, [r]: digits }));
                    }}
                    placeholder="PIN baru (4–6 digit angka)"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-red-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSavePin(r)}
                    className="min-h-[38px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    Simpan PIN
                  </button>
                </div>

                {feedback.role === r && feedback.message && (
                  <div
                    className={`flex items-center gap-1.5 text-xs font-medium ${
                      feedback.ok ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {feedback.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
