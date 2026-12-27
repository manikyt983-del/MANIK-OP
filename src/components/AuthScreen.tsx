import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, AlertCircle, ArrowRight, Flame, ShieldCheck, Loader2 } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getAuthErrorMessage,
  normalizePhone,
  phoneToAuthEmail,
  type ProfileFieldErrors,
  validateFfUid,
  validateFullName,
  validateIgn,
  validatePassword,
  validatePhone,
} from '../lib/validation';
import { AUTH_ARTWORK } from '../data/tournaments';
import { PlayerProfile } from '../types';
import { ResilientImage } from './ResilientImage';

interface AuthScreenProps {
  pendingGoogleUser: User | null;
  onAuthenticated: (profile: PlayerProfile) => void;
  onCancelGoogleProfile: () => void;
}

type AuthMode = 'register' | 'signin';

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-lg bg-[#F97316] text-[#0B0C0E] flex items-center justify-center shrink-0">
        <Flame className="w-5 h-5 stroke-[2.2]" />
      </div>
      <span className="font-display text-2xl font-bold tracking-tight text-[#F5F6F8] whitespace-nowrap">
        EmberDrop
      </span>
    </div>
  );
}

export function AuthScreen({
  pendingGoogleUser,
  onAuthenticated,
  onCancelGoogleProfile,
}: AuthScreenProps) {
  const isCompletingGoogle = Boolean(pendingGoogleUser);
  const [mode, setMode] = useState<AuthMode>('register');
  const [fullName, setFullName] = useState(pendingGoogleUser?.displayName || '');
  const [ign, setIgn] = useState('');
  const [ffUid, setFfUid] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [providerTip, setProviderTip] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const clearFieldError = (field: keyof ProfileFieldErrors) => {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormError(null);
  };

  async function persistNewPlayerProfile(
    user: User,
    data: { fullName: string; ign: string; ffUid: string; phone: string; email: string }
  ): Promise<PlayerProfile> {
    const batch = writeBatch(db);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const publicRef = doc(db, 'users', user.uid, 'public', 'profile');

    batch.set(privateRef, {
      authUid: user.uid,
      fullName: data.fullName,
      phone: data.phone,
      email: data.email,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(publicRef, {
      authUid: user.uid,
      ign: data.ign,
      ffUid: data.ffUid,
      matchesPlayed: 0,
      wins: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }

    return {
      authUid: user.uid,
      fullName: data.fullName,
      ign: data.ign,
      ffUid: data.ffUid,
      phone: data.phone,
      email: data.email,
      matchesPlayed: 0,
      wins: 0,
    };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setProviderTip(false);

    const nextErrors: ProfileFieldErrors = {};

    if (isCompletingGoogle) {
      nextErrors.fullName = validateFullName(fullName);
      nextErrors.ign = validateIgn(ign);
      nextErrors.ffUid = validateFfUid(ffUid);
      nextErrors.phone = validatePhone(phone);
    } else if (mode === 'register') {
      nextErrors.fullName = validateFullName(fullName);
      nextErrors.ign = validateIgn(ign);
      nextErrors.ffUid = validateFfUid(ffUid);
      nextErrors.phone = validatePhone(phone);
      nextErrors.password = validatePassword(password);
    } else {
      nextErrors.phone = validatePhone(phone);
      nextErrors.password = validatePassword(password);
    }

    const hasError = Object.values(nextErrors).some(Boolean);
    if (hasError) {
      setErrors(nextErrors);
      return;
    }

    const normalizedPhone = normalizePhone(phone);
    setSubmitting(true);

    try {
      if (isCompletingGoogle && pendingGoogleUser) {
        const email = pendingGoogleUser.email || phoneToAuthEmail(normalizedPhone);
        const profile = await persistNewPlayerProfile(pendingGoogleUser, {
          fullName: fullName.trim(),
          ign: ign.trim(),
          ffUid: ffUid.trim(),
          phone: normalizedPhone,
          email,
        });
        onAuthenticated(profile);
        return;
      }

      const authEmail = phoneToAuthEmail(normalizedPhone);

      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
        await updateProfile(cred.user, { displayName: ign.trim() }).catch(() => {});
        const profile = await persistNewPlayerProfile(cred.user, {
          fullName: fullName.trim(),
          ign: ign.trim(),
          ffUid: ffUid.trim(),
          phone: normalizedPhone,
          email: authEmail,
        });
        onAuthenticated(profile);
      } else {
        await signInWithEmailAndPassword(auth, authEmail, password);
      }
    } catch (error) {
      const mapped = getAuthErrorMessage(error);
      setFormError(mapped.message);
      setProviderTip(Boolean(mapped.isProviderDisabled));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setFormError(null);
    setProviderTip(false);
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const mapped = getAuthErrorMessage(error);
      setFormError(mapped.message);
    } finally {
      setGoogleLoading(false);
    }
  }

  const inputBaseClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-white/10 text-[#F5F6F8] placeholder:text-[#6B7280] text-sm focus:outline-none focus-visible:border-[#F97316] focus-visible:ring-1 focus-visible:ring-[#F97316] transition-colors';

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F5F6F8] lg:grid lg:grid-cols-12 items-stretch">
      {/* Desktop Tactical Visual Panel */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#14161A] border-r border-white/[0.08] flex-col justify-between p-10">
        <ResilientImage
          src={AUTH_ARTWORK}
          alt="Tactical combat helmet and esports headset under ember light"
          className="absolute inset-0 w-full h-full object-cover object-center"
          fallbackLabel="EmberDrop"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/55 to-[#0B0C0E]/45" />

        <div className="relative z-10">
          <BrandMark />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="space-y-2.5">
            <p className="text-xs font-medium tracking-wide text-[#FB923C]">
              Free Fire Tournaments · Daily Custom Rooms
            </p>
            <h1 className="font-display text-5xl font-bold leading-[0.98] tracking-tight text-balance text-[#F5F6F8]">
              Lock your slot. Drop into the arena.
            </h1>
            <p className="text-sm text-[#D1D5DB] leading-relaxed">
              Register your Free Fire UID once to enter Battle Royale, Clash Squad, and Lone Wolf
              matches with instant room alerts and verified standings.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15">
            <div>
              <p className="font-mono-num text-xl font-semibold text-[#F5F6F8]">24+</p>
              <p className="text-xs text-[#9AA1AC] mt-0.5">Daily lobbies</p>
            </div>
            <div>
              <p className="font-mono-num text-xl font-semibold text-[#F5F6F8]">₹25K</p>
              <p className="text-xs text-[#9AA1AC] mt-0.5">Weekly prizes</p>
            </div>
            <div>
              <p className="font-mono-num text-xl font-semibold text-[#F5F6F8]">15m</p>
              <p className="text-xs text-[#9AA1AC] mt-0.5">Room ID release</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Form Column */}
      <main className="lg:col-span-7 flex flex-col justify-center px-4 py-8 sm:px-8 lg:px-14 xl:px-20">
        <div className="w-full max-w-[460px] mx-auto space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between lg:hidden">
            <BrandMark />
            <span className="text-xs text-[#9AA1AC]">Free Fire Hub</span>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance text-[#F5F6F8]">
              {isCompletingGoogle
                ? 'Complete your player profile'
                : mode === 'register'
                  ? 'Create your player account'
                  : 'Sign in to EmberDrop'}
            </h2>
            <p className="text-sm text-[#9AA1AC] leading-relaxed">
              {isCompletingGoogle
                ? 'Add your Free Fire UID and contact details so we can verify your tournament slots.'
                : mode === 'register'
                  ? 'Enter your in-game details to join daily Free Fire lobbies.'
                  : 'Enter your registered phone number and password to access your matches.'}
            </p>
          </div>

          {/* Segmented Mode Toggle */}
          {!isCompletingGoogle && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#14161A] border border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setErrors({});
                  setFormError(null);
                  setProviderTip(false);
                }}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-[#F97316] text-[#0B0C0E]'
                    : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setErrors({});
                  setFormError(null);
                  setProviderTip(false);
                }}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-[#F97316] text-[#0B0C0E]'
                    : 'text-[#9AA1AC] hover:text-[#F5F6F8]'
                }`}
              >
                Sign In
              </button>
            </div>
          )}

          {/* Form Surface */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-[#14161A] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            {formError && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs leading-relaxed ${
                  providerTip
                    ? 'bg-[#F97316]/10 border-[#F97316]/30 text-[#FDBA74]'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {(isCompletingGoogle || mode === 'register') && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="fullName" className="block text-xs font-medium text-[#D1D5DB]">
                    Full Name
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFieldError('fullName');
                    }}
                    placeholder="e.g. Rohan Sharma"
                    className={`${inputBaseClass} ${errors.fullName ? 'border-rose-500/60' : ''}`}
                    maxLength={50}
                  />
                  {errors.fullName && (
                    <p className="text-xs text-rose-400">{errors.fullName}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="ign" className="block text-xs font-medium text-[#D1D5DB]">
                      In-Game Name (IGN)
                    </label>
                    <input
                      id="ign"
                      type="text"
                      value={ign}
                      onChange={(e) => {
                        setIgn(e.target.value);
                        clearFieldError('ign');
                      }}
                      placeholder="e.g. ViperX_FF"
                      className={`${inputBaseClass} ${errors.ign ? 'border-rose-500/60' : ''}`}
                      maxLength={24}
                    />
                    {errors.ign && <p className="text-xs text-rose-400">{errors.ign}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ffUid" className="block text-xs font-medium text-[#D1D5DB]">
                      Free Fire UID
                    </label>
                    <input
                      id="ffUid"
                      type="text"
                      inputMode="numeric"
                      value={ffUid}
                      onChange={(e) => {
                        setFfUid(e.target.value.replace(/\D/g, '').slice(0, 12));
                        clearFieldError('ffUid');
                      }}
                      placeholder="8–12 digit UID"
                      className={`${inputBaseClass} font-mono-num ${errors.ffUid ? 'border-rose-500/60' : ''}`}
                      maxLength={12}
                    />
                    {errors.ffUid && <p className="text-xs text-rose-400">{errors.ffUid}</p>}
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label htmlFor="phone" className="block text-xs font-medium text-[#D1D5DB]">
                Phone Number
              </label>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/[^0-9+\s-]/g, '').slice(0, 18));
                  clearFieldError('phone');
                }}
                placeholder="+91 9876543210"
                className={`${inputBaseClass} font-mono-num ${errors.phone ? 'border-rose-500/60' : ''}`}
              />
              {errors.phone && <p className="text-xs text-rose-400">{errors.phone}</p>}
            </div>

            {!isCompletingGoogle && (
              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-[#D1D5DB]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder="Minimum 6 characters"
                    className={`${inputBaseClass} pr-12 ${errors.password ? 'border-rose-500/60' : ''}`}
                    maxLength={72}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-400">{errors.password}</p>}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#F97316] hover:bg-[#FB923C] disabled:opacity-60 text-[#0B0C0E] font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  {isCompletingGoogle
                    ? 'Save Profile & Enter'
                    : mode === 'register'
                      ? 'Create Account'
                      : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {isCompletingGoogle ? (
              <button
                type="button"
                onClick={onCancelGoogleProfile}
                className="w-full min-h-[44px] text-xs font-medium text-[#9AA1AC] hover:text-[#F5F6F8] transition-colors"
              >
                Use a different account
              </button>
            ) : (
              <>
                <div className="flex items-center gap-3 py-1">
                  <div className="h-px flex-1 bg-white/[0.08]" />
                  <span className="text-xs text-[#9AA1AC]">or</span>
                  <div className="h-px flex-1 bg-white/[0.08]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting || googleLoading}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1C1F25] hover:bg-[#242830] border border-white/10 disabled:opacity-60 text-[#F5F6F8] font-medium text-sm flex items-center justify-center gap-2.5 transition-colors"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8.7 12 .7 7.4.7 3.5 3.4 1.6 7.3l3.6 2.8C6.1 7.2 8.8 5 12 5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.2 14.9c-.2-.8-.4-1.8-.4-2.9s.2-2.1.4-2.9L1.6 6.3C.6 8.3 0 10.6 0 12s.6 3.7 1.6 5.7l3.6-2.8z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23.3c3.2 0 5.9-1.1 7.8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.2-6.8-5.1l-3.6 2.8c1.9 3.9 5.8 6.9 10.4 6.9z"
                      />
                    </svg>
                  )}
                  Continue with Google
                </button>
              </>
            )}
          </form>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#9AA1AC] text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
            <span>Your phone number stays private and is never shown on leaderboards.</span>
          </p>
        </div>
      </main>
    </div>
  );
}
