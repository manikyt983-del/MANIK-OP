export const VALIDATION_LIMITS = {
  fullName: { min: 2, max: 50 },
  ign: { min: 3, max: 24 },
  ffUid: { min: 8, max: 12, pattern: /^[0-9]{8,12}$/ },
  phone: { min: 10, max: 15, pattern: /^\+?[0-9]{10,15}$/ },
  password: { min: 6, max: 72 },
} as const;

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim().replace(/[\s\-()]/g, '');
  if (trimmed.startsWith('+')) {
    return '+' + trimmed.slice(1).replace(/\D/g, '');
  }
  return trimmed.replace(/\D/g, '');
}

export function phoneToAuthEmail(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `p${digits}@players.emberdrop.app`;
}

export interface ProfileFieldErrors {
  fullName?: string;
  ign?: string;
  ffUid?: string;
  phone?: string;
  password?: string;
}

export function validateFullName(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Enter your full name.';
  if (v.length < VALIDATION_LIMITS.fullName.min) return 'Name must be at least 2 characters.';
  if (v.length > VALIDATION_LIMITS.fullName.max) return 'Name must be 50 characters or fewer.';
  return undefined;
}

export function validateIgn(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Enter your Free Fire in-game name.';
  if (v.length < VALIDATION_LIMITS.ign.min) return 'IGN must be at least 3 characters.';
  if (v.length > VALIDATION_LIMITS.ign.max) return 'IGN must be 24 characters or fewer.';
  return undefined;
}

export function validateFfUid(value: string): string | undefined {
  const digits = value.trim();
  if (!digits) return 'Enter your Free Fire UID.';
  if (!VALIDATION_LIMITS.ffUid.pattern.test(digits)) {
    return 'UID must be 8 to 12 digits only.';
  }
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  const normalized = normalizePhone(value);
  if (!normalized) return 'Enter your phone number.';
  if (!VALIDATION_LIMITS.phone.pattern.test(normalized)) {
    return 'Enter a valid 10 to 15 digit phone number.';
  }
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) return 'Enter a password.';
  if (value.length < VALIDATION_LIMITS.password.min) {
    return 'Password must be at least 6 characters.';
  }
  if (value.length > VALIDATION_LIMITS.password.max) {
    return 'Password must be 72 characters or fewer.';
  }
  return undefined;
}

export function getAuthErrorMessage(error: unknown): { message: string; isProviderDisabled?: boolean } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        message:
          'Phone & password sign-in needs Email/Password enabled once in Firebase Console (Authentication → Sign-in method). You can use Continue with Google right now.',
        isProviderDisabled: true,
      };
    case 'auth/email-already-in-use':
      return { message: 'An account with this phone number already exists. Try signing in instead.' };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Phone number or password is incorrect. Please check and try again.' };
    case 'auth/weak-password':
      return { message: 'Choose a stronger password with at least 6 characters.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts. Wait a moment and try again.' };
    case 'auth/popup-closed-by-user':
      return { message: 'Sign-in window was closed before completing.' };
    case 'auth/popup-blocked':
      return { message: 'Pop-up was blocked by your browser. Allow pop-ups and try again.' };
    case 'auth/network-request-failed':
      return { message: 'Network error. Check your connection and try again.' };
    default:
      return { message: 'Could not complete authentication. Please try again.' };
  }
}

export function formatCurrency(amount: number): string {
  if (amount === 0) return 'Free';
  return `₹${amount.toLocaleString('en-IN')}`;
}
