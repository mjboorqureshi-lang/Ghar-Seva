import { BookingContact } from '../types';

const GUEST_CUSTOMER_ID_KEY = 'gharseva_guest_customer_id';
const GUEST_BOOKING_IDS_KEY = 'gharseva_guest_booking_ids';
const GUEST_CONTACTS_KEY = 'gharseva_guest_contacts';
const KARIGAR_ID_KEY = 'gharseva_karigar_id';
const KARIGAR_RECHARGES_PREFIX = 'gharseva_karigar_recharges_';

export function normalizePakMobileTo11(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('03')) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('923')) {
    return '0' + digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return '0' + digits;
  }
  return null;
}

export function buildPhoneKarigarId(mobile11: string): string {
  return `k_${mobile11}`;
}

export function getOrCreateGuestCustomerId(): string {
  try {
    const existing = localStorage.getItem(GUEST_CUSTOMER_ID_KEY);
    if (existing && /^cust_[a-zA-Z0-9_-]{8,50}$/.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
    const created = `cust_${rand}`;
    localStorage.setItem(GUEST_CUSTOMER_ID_KEY, created);
    return created;
  } catch {
    return `cust_${Date.now().toString(36)}`;
  }
}

export function getStoredKarigarId(): string | null {
  try {
    const val = localStorage.getItem(KARIGAR_ID_KEY);
    return val && /^[a-zA-Z0-9_-]{3,128}$/.test(val) ? val : null;
  } catch {
    return null;
  }
}

export function setStoredKarigarId(id: string | null): void {
  try {
    if (!id) {
      localStorage.removeItem(KARIGAR_ID_KEY);
    } else {
      localStorage.setItem(KARIGAR_ID_KEY, id);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredGuestBookingIds(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_BOOKING_IDS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 50)
      : [];
  } catch {
    return [];
  }
}

export function addStoredGuestBookingId(bookingId: string): string[] {
  const existing = getStoredGuestBookingIds().filter((id) => id !== bookingId);
  const next = [bookingId, ...existing].slice(0, 50);
  try {
    localStorage.setItem(GUEST_BOOKING_IDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function getStoredGuestContacts(): Record<string, BookingContact> {
  try {
    const raw = localStorage.getItem(GUEST_CONTACTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BookingContact>) : {};
  } catch {
    return {};
  }
}

export function saveStoredGuestContact(bookingId: string, contact: BookingContact): void {
  try {
    const current = getStoredGuestContacts();
    current[bookingId] = contact;
    localStorage.setItem(GUEST_CONTACTS_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function getStoredKarigarRechargeIds(karigarId: string): string[] {
  try {
    const raw = localStorage.getItem(KARIGAR_RECHARGES_PREFIX + karigarId);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 50)
      : [];
  } catch {
    return [];
  }
}

export function addStoredKarigarRechargeId(karigarId: string, rechargeId: string): string[] {
  const existing = getStoredKarigarRechargeIds(karigarId).filter((id) => id !== rechargeId);
  const next = [rechargeId, ...existing].slice(0, 50);
  try {
    localStorage.setItem(KARIGAR_RECHARGES_PREFIX + karigarId, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

const BIOMETRIC_ENROLLMENT_KEY = 'gharseva_worker_biometric';

export interface BiometricEnrollment {
  karigarId: string;
  credentialId: string;
  enrolledAtMs: number;
}

export function getStoredBiometricEnrollment(): BiometricEnrollment | null {
  try {
    const raw = localStorage.getItem(BIOMETRIC_ENROLLMENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BiometricEnrollment>;
    if (
      typeof parsed.karigarId === 'string' &&
      /^[a-zA-Z0-9_-]{3,128}$/.test(parsed.karigarId) &&
      typeof parsed.credentialId === 'string' &&
      parsed.credentialId.length >= 10
    ) {
      return {
        karigarId: parsed.karigarId,
        credentialId: parsed.credentialId,
        enrolledAtMs: Number(parsed.enrolledAtMs || Date.now()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredBiometricEnrollment(entry: BiometricEnrollment | null): void {
  try {
    if (!entry) {
      localStorage.removeItem(BIOMETRIC_ENROLLMENT_KEY);
    } else {
      localStorage.setItem(BIOMETRIC_ENROLLMENT_KEY, JSON.stringify(entry));
    }
  } catch {
    // Ignore storage errors
  }
}
