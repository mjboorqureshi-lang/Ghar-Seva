export type Language = 'en' | 'ur';

export type UserRole = 'customer' | 'karigar' | 'admin';

export type TabId = 'home' | 'bookings' | 'profile';

export type KarigarTabId = 'jobs' | 'accepted' | 'wallet' | 'profile';

export type AdminTabId =
  | 'overview'
  | 'sos'
  | 'recharges'
  | 'karigars'
  | 'bookings'
  | 'feedback'
  | 'complaints';

export type ServiceId =
  | 'plumber'
  | 'electrician'
  | 'ac-technician'
  | 'solar-technician'
  | 'painter'
  | 'carpenter'
  | 'cleaning'
  | 'appliance-repair';

export interface ServiceItem {
  id: ServiceId;
  name: {
    en: string;
    ur: string;
  };
  subtitle: {
    en: string;
    ur: string;
  };
  visitFee: number;
  visitLabel: {
    en: string;
    ur: string;
  };
  eta: {
    en: string;
    ur: string;
  };
  imagePath?: string;
  visualVariant?: 'cleaning' | 'appliance';
  quickIssues: {
    en: string[];
    ur: string[];
  };
}

export interface BookingRecord {
  id: string;
  customerUid: string;
  serviceId: ServiceId;
  serviceIds?: ServiceId[];
  serviceNameEn: string;
  serviceNameUr: string;
  visitFee: number;
  area: string;
  lat?: number;
  lng?: number;
  issue: string;
  issuePhotoUrl?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  isUrgent?: boolean;
  status: 'open' | 'accepted' | 'completed';
  commissionCharged: number;
  usedFreeJob: boolean;
  acceptedByKarigarUid?: string;
  acceptedByKarigarName?: string;
  acceptedByKarigarMobile?: string;
  dispatchOrder?: string[];
  feedbackSubmitted?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BookingContact {
  customerUid: string;
  customerName: string;
  mobileNumber: string;
  address: string;
}

export interface UserProfile {
  name: string;
  mobileNumber: string;
  area: string;
  address: string;
  lat?: number;
  lng?: number;
}

export type KarigarAccountStatus = 'active' | 'blocked' | 'removed';

export interface KarigarProfile {
  uid: string;
  name: string;
  mobileNumber: string;
  trade: ServiceId;
  trades?: ServiceId[];
  experience: string;
  area: string;
  lat?: number;
  lng?: number;
  locationAddress?: string;
  isOnline: boolean;
  hasPassword?: boolean;
  biometricEnrolled?: boolean;
  freeJobsRemaining: number;
  walletBalance: number;
  totalJobsAccepted: number;
  acceptedBookingIds?: string[];
  accountStatus: KarigarAccountStatus;
  warningCount: number;
  lastWarningNote?: string;
  createdAtMs: number;
}

export interface KarigarDirectoryEntry {
  uid: string;
  trade: ServiceId;
  trades?: ServiceId[];
  area: string;
  lat: number;
  lng: number;
  status: KarigarAccountStatus;
  isOnline?: boolean;
}

export interface RechargeRequest {
  id: string;
  karigarUid: string;
  karigarName: string;
  karigarMobile: string;
  method: 'mcb-bank' | 'jazzcash' | 'easypaisa';
  amount: number;
  receiptImageUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtMs: number;
}

export interface FeedbackRecord {
  id: string;
  bookingId: string;
  customerUid: string;
  customerName: string;
  serviceNameEn: string;
  serviceNameUr: string;
  karigarUid?: string;
  karigarName: string;
  workCompleted: boolean;
  rating: number;
  workerBehavior: 'excellent' | 'good' | 'average' | 'poor';
  comment: string;
  createdAtMs: number;
}

export interface ComplaintRecord {
  id: string;
  customerUid: string;
  customerName: string;
  customerMobile: string;
  bookingId?: string;
  karigarUid?: string;
  karigarName: string;
  details: string;
  status: 'open' | 'reviewed';
  createdAtMs: number;
}

export interface SosAlertRecord {
  id: string;
  karigarUid: string;
  karigarName: string;
  karigarMobile: string;
  area: string;
  lat: number;
  lng: number;
  locationAddress?: string;
  bookingId?: string;
  note?: string;
  status: 'active' | 'resolved';
  createdAtMs: number;
}
