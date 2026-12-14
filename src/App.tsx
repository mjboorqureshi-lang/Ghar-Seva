/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Briefcase,
  CalendarCheck2,
  CheckSquare,
  Home,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { BookingView } from './components/BookingView';
import { BookingsView } from './components/BookingsView';
import { ComplaintModal } from './components/ComplaintModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { KarigarPortal } from './components/KarigarPortal';
import { ProfileView } from './components/ProfileView';
import { RoleSelectorView } from './components/RoleSelectorView';
import { GharSevaLogo } from './components/ServiceVisuals';
import { COPY } from './data/services';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  BookingContact,
  BookingRecord,
  KarigarProfile,
  KarigarTabId,
  Language,
  RechargeRequest,
  ServiceItem,
  TabId,
  UserProfile,
  UserRole,
} from './types';
import {
  addStoredGuestBookingId,
  addStoredKarigarRechargeId,
  getStoredGuestBookingIds,
  getStoredKarigarId,
  getStoredKarigarRechargeIds,
  saveStoredGuestContact,
  setStoredKarigarId,
} from './utils/sessionIds';

const STORAGE_LANG_KEY = 'gharseva_lang';
const STORAGE_PROFILE_KEY = 'gharseva_profile';

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  mobileNumber: '',
  area: '',
  address: '',
};

function mapBookingDoc(d: { id: string; data: () => Record<string, unknown> }): BookingRecord {
  const data = d.data();
  const createdAtObj = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedAtObj = data.updatedAt as { toMillis?: () => number } | undefined;
  const parsedServiceIds = Array.isArray(data.serviceIds)
    ? data.serviceIds.filter(
        (x): x is BookingRecord['serviceId'] => typeof x === 'string'
      )
    : undefined;
  return {
    id: d.id,
    customerUid: String(data.customerUid || ''),
    serviceId: data.serviceId as BookingRecord['serviceId'],
    serviceIds:
      parsedServiceIds && parsedServiceIds.length > 0
        ? parsedServiceIds
        : [data.serviceId as BookingRecord['serviceId']],
    serviceNameEn: String(data.serviceNameEn || ''),
    serviceNameUr: String(data.serviceNameUr || ''),
    visitFee: Number(data.visitFee || 0),
    area: String(data.area || ''),
    lat: typeof data.lat === 'number' ? data.lat : undefined,
    lng: typeof data.lng === 'number' ? data.lng : undefined,
    issue: String(data.issue || ''),
    issuePhotoUrl:
      typeof data.issuePhotoUrl === 'string' ? data.issuePhotoUrl : undefined,
    scheduledDate:
      typeof data.scheduledDate === 'string' ? data.scheduledDate : undefined,
    scheduledTime:
      typeof data.scheduledTime === 'string' ? data.scheduledTime : undefined,
    isUrgent: Boolean(data.isUrgent),
    status: (data.status as BookingRecord['status']) || 'open',
    commissionCharged: Number(data.commissionCharged || 0),
    usedFreeJob: Boolean(data.usedFreeJob),
    acceptedByKarigarUid: data.acceptedByKarigarUid
      ? String(data.acceptedByKarigarUid)
      : undefined,
    acceptedByKarigarName: data.acceptedByKarigarName
      ? String(data.acceptedByKarigarName)
      : undefined,
    acceptedByKarigarMobile: data.acceptedByKarigarMobile
      ? String(data.acceptedByKarigarMobile)
      : undefined,
    dispatchOrder: Array.isArray(data.dispatchOrder)
      ? data.dispatchOrder.filter((x): x is string => typeof x === 'string')
      : undefined,
    feedbackSubmitted: Boolean(data.feedbackSubmitted),
    createdAtMs: createdAtObj?.toMillis?.() || Date.now(),
    updatedAtMs: updatedAtObj?.toMillis?.() || Date.now(),
  };
}

function mapRechargeDoc(d: { id: string; data: () => Record<string, unknown> }): RechargeRequest {
  const data = d.data();
  const createdAtObj = data.createdAt as { toMillis?: () => number } | undefined;
  const statusValue: RechargeRequest['status'] =
    data.status === 'approved' || data.status === 'rejected'
      ? data.status
      : 'pending';
  const methodValue: RechargeRequest['method'] =
    data.method === 'easypaisa'
      ? 'easypaisa'
      : data.method === 'jazzcash'
      ? 'jazzcash'
      : 'mcb-bank';
  return {
    id: d.id,
    karigarUid: String(data.karigarUid || ''),
    karigarName: String(data.karigarName || ''),
    karigarMobile: String(data.karigarMobile || ''),
    method: methodValue,
    amount: Number(data.amount || 0),
    receiptImageUrl: String(data.receiptImageUrl || ''),
    status: statusValue,
    createdAtMs: createdAtObj?.toMillis?.() || Date.now(),
  };
}

function GharSevaApp() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);

  // Always show the 2-button role selection screen on app launch
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [karigarTab, setKarigarTab] = useState<KarigarTabId>('jobs');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  // Local session IDs for login-free Karigar & Guest Customer support
  const [storedKarigarId, setStoredKarigarIdState] = useState<string | null>(() =>
    getStoredKarigarId()
  );
  const [guestBookingIds, setGuestBookingIds] = useState<string[]>(() =>
    getStoredGuestBookingIds()
  );
  const [karigarRechargeIds, setKarigarRechargeIds] = useState<string[]>(() => {
    const kId = getStoredKarigarId();
    return kId ? getStoredKarigarRechargeIds(kId) : [];
  });

  // Firestore synced states
  const [customerBookings, setCustomerBookings] = useState<BookingRecord[]>([]);
  const [karigarProfile, setKarigarProfile] = useState<KarigarProfile | null>(null);
  const [openBookings, setOpenBookings] = useState<BookingRecord[]>([]);
  const [karigarAcceptedBookings, setKarigarAcceptedBookings] = useState<
    BookingRecord[]
  >([]);
  const [karigarRecharges, setKarigarRecharges] = useState<RechargeRequest[]>([]);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintBooking, setComplaintBooking] = useState<BookingRecord | null>(
    null
  );

  // Silent 5-second logo press unlocks Admin PIN screen (zero visible indicator)
  const logoHoldTimerRef = useRef<number | null>(null);
  const logoLongPressedRef = useRef(false);

  const clearLogoHold = () => {
    if (logoHoldTimerRef.current !== null) {
      window.clearTimeout(logoHoldTimerRef.current);
      logoHoldTimerRef.current = null;
    }
  };

  useEffect(() => clearLogoHold, []);

  const startLogoHold = () => {
    clearLogoHold();
    logoLongPressedRef.current = false;
    logoHoldTimerRef.current = window.setTimeout(() => {
      logoHoldTimerRef.current = null;
      logoLongPressedRef.current = true;
      setActiveRole('admin');
      setSelectedService(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 5000);
  };

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'ur' ? 'ur' : 'en';
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  // Customer bookings subscription (Google-authenticated OR guest booking IDs)
  const uid = authUser?.emailVerified ? authUser.uid : undefined;
  useEffect(() => {
    if (!authReady || activeRole !== 'customer') return;

    if (uid) {
      const q = query(
        collection(db, 'bookings'),
        where('customerUid', '==', uid),
        limit(50)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs
            .map((d) => mapBookingDoc(d))
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setCustomerBookings(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
      );
      return unsub;
    }

    if (guestBookingIds.length === 0) {
      setCustomerBookings([]);
      return;
    }

    const recordMap = new Map<string, BookingRecord>();
    const unsubs = guestBookingIds.map((bookingId) =>
      onSnapshot(
        doc(db, 'bookings', bookingId),
        (snap) => {
          if (snap.exists()) {
            recordMap.set(snap.id, mapBookingDoc(snap));
          } else {
            recordMap.delete(bookingId);
          }
          setCustomerBookings(
            Array.from(recordMap.values()).sort(
              (a, b) => b.createdAtMs - a.createdAtMs
            )
          );
        },
        (err) => handleFirestoreError(err, OperationType.GET, `bookings/${bookingId}`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, activeRole, guestBookingIds]);

  // Karigar profile subscription (works with phone-registered ID OR Google UID)
  const activeKarigarId = storedKarigarId || uid || null;
  useEffect(() => {
    if (activeKarigarId) {
      setKarigarRechargeIds(getStoredKarigarRechargeIds(activeKarigarId));
    } else {
      setKarigarRechargeIds([]);
    }
  }, [activeKarigarId]);

  useEffect(() => {
    if (!authReady || !activeKarigarId || activeRole !== 'karigar') {
      if (!activeKarigarId) {
        setKarigarProfile(null);
      }
      return;
    }

    const karigarDocRef = doc(db, 'karigars', activeKarigarId);
    const unsub = onSnapshot(
      karigarDocRef,
      (snap) => {
        if (!snap.exists()) {
          setKarigarProfile(null);
          return;
        }
        const data = snap.data();
        const acceptedIds = Array.isArray(data.acceptedBookingIds)
          ? data.acceptedBookingIds.filter((x): x is string => typeof x === 'string')
          : [];
        const statusVal =
          data.accountStatus === 'blocked' || data.accountStatus === 'removed'
            ? data.accountStatus
            : 'active';
        const parsedTrades = Array.isArray(data.trades)
          ? data.trades.filter((x): x is KarigarProfile['trade'] => typeof x === 'string')
          : undefined;
        setKarigarProfile({
          uid: snap.id,
          name: String(data.name || ''),
          mobileNumber: String(data.mobileNumber || ''),
          trade: data.trade,
          trades: parsedTrades && parsedTrades.length > 0 ? parsedTrades : [data.trade],
          experience: String(data.experience || ''),
          area: String(data.area || ''),
          lat: typeof data.lat === 'number' ? data.lat : undefined,
          lng: typeof data.lng === 'number' ? data.lng : undefined,
          locationAddress:
            typeof data.locationAddress === 'string'
              ? data.locationAddress
              : undefined,
          freeJobsRemaining: Number(data.freeJobsRemaining ?? 0),
          walletBalance: Number(data.walletBalance ?? 0),
          totalJobsAccepted: Number(data.totalJobsAccepted ?? 0),
          acceptedBookingIds: acceptedIds,
          accountStatus: statusVal,
          warningCount: Number(data.warningCount ?? 0),
          lastWarningNote:
            typeof data.lastWarningNote === 'string'
              ? data.lastWarningNote
              : undefined,
          isOnline: data.isOnline !== false,
          hasPassword: Boolean(data.hasPassword),
          biometricEnrolled: Boolean(data.biometricEnrolled),
          createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
        });
      },
      (err) =>
        handleFirestoreError(err, OperationType.GET, `karigars/${activeKarigarId}`)
    );

    return unsub;
  }, [authReady, activeKarigarId, activeRole]);

  // Open jobs subscription ONLY when Karigar is active AND Online (zero incoming jobs when Offline)
  const isKarigarReceivingJobs = Boolean(
    karigarProfile &&
      karigarProfile.accountStatus === 'active' &&
      karigarProfile.isOnline
  );
  useEffect(() => {
    if (
      !authReady ||
      !activeKarigarId ||
      activeRole !== 'karigar' ||
      !isKarigarReceivingJobs
    ) {
      setOpenBookings([]);
      return;
    }

    const openQuery = query(
      collection(db, 'bookings'),
      where('status', '==', 'open'),
      limit(50)
    );
    const unsubOpen = onSnapshot(
      openQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => mapBookingDoc(d))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOpenBookings(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );

    return unsubOpen;
  }, [authReady, activeKarigarId, activeRole, isKarigarReceivingJobs]);

  // Karigar accepted jobs subscription (query if Google UID, doc listeners if phone-registered)
  const acceptedBookingIdsKey = (karigarProfile?.acceptedBookingIds || []).join(',');
  useEffect(() => {
    if (!authReady || !karigarProfile || activeRole !== 'karigar') return;

    if (uid && karigarProfile.uid === uid) {
      const acceptedQuery = query(
        collection(db, 'bookings'),
        where('acceptedByKarigarUid', '==', uid),
        limit(50)
      );
      const unsub = onSnapshot(
        acceptedQuery,
        (snap) => {
          const rows = snap.docs
            .map((d) => mapBookingDoc(d))
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setKarigarAcceptedBookings(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
      );
      return unsub;
    }

    const ids = acceptedBookingIdsKey ? acceptedBookingIdsKey.split(',') : [];
    if (ids.length === 0) {
      setKarigarAcceptedBookings([]);
      return;
    }

    const acceptedMap = new Map<string, BookingRecord>();
    const unsubs = ids.map((bookingId) =>
      onSnapshot(
        doc(db, 'bookings', bookingId),
        (snap) => {
          if (snap.exists()) {
            acceptedMap.set(snap.id, mapBookingDoc(snap));
          }
          setKarigarAcceptedBookings(
            Array.from(acceptedMap.values()).sort(
              (a, b) => b.createdAtMs - a.createdAtMs
            )
          );
        },
        (err) => handleFirestoreError(err, OperationType.GET, `bookings/${bookingId}`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, karigarProfile?.uid, activeRole, acceptedBookingIdsKey]);

  // Karigar recharges subscription (query if Google UID, doc listeners if phone-registered)
  useEffect(() => {
    if (!authReady || !karigarProfile || activeRole !== 'karigar') return;

    if (uid && karigarProfile.uid === uid) {
      const rechargesQuery = query(
        collection(db, 'recharges'),
        where('karigarUid', '==', uid),
        limit(50)
      );
      const unsub = onSnapshot(
        rechargesQuery,
        (snap) => {
          const rows: RechargeRequest[] = snap.docs
            .map((d) => mapRechargeDoc(d))
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setKarigarRecharges(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'recharges')
      );
      return unsub;
    }

    if (karigarRechargeIds.length === 0) {
      setKarigarRecharges([]);
      return;
    }

    const rechargeMap = new Map<string, RechargeRequest>();
    const unsubs = karigarRechargeIds.map((rechargeId) =>
      onSnapshot(
        doc(db, 'recharges', rechargeId),
        (snap) => {
          if (snap.exists()) {
            rechargeMap.set(snap.id, mapRechargeDoc(snap));
          }
          setKarigarRecharges(
            Array.from(rechargeMap.values()).sort(
              (a, b) => b.createdAtMs - a.createdAtMs
            )
          );
        },
        (err) => handleFirestoreError(err, OperationType.GET, `recharges/${rechargeId}`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, karigarProfile?.uid, activeRole, karigarRechargeIds]);

  const t = COPY[lang];

  const handleSelectRole = (role: UserRole) => {
    setActiveRole(role);
    setSelectedService(null);
    setActiveTab('home');
    setKarigarTab('jobs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectService = (service: ServiceItem) => {
    setSelectedService(service);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    setSelectedService(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleKarigarTabChange = (tab: KarigarTabId) => {
    setKarigarTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F6F9F7] text-[#10231B] flex flex-col">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 min-h-14 py-1.5 bg-white/95 backdrop-blur-md border-b border-[#E1EBE4]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark + Mansehra Top Slogan (5s hold opens Admin PIN) */}
          <button
            type="button"
            onPointerDown={startLogoHold}
            onPointerUp={clearLogoHold}
            onPointerLeave={clearLogoHold}
            onPointerCancel={clearLogoHold}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (logoLongPressedRef.current) {
                logoLongPressedRef.current = false;
                return;
              }
              setActiveRole(null);
              setSelectedService(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-start min-w-0 shrink-0 select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] rounded-lg"
          >
            <GharSevaLogo size={32} />
            <div className="min-w-0">
              <span className="block font-display text-sm sm:text-base font-extrabold tracking-tight text-[#064E3B] leading-tight whitespace-nowrap">
                {t.brandMansehra}
              </span>
              <span className="block text-[10px] sm:text-[11px] font-semibold text-[#4B6358] leading-tight truncate max-w-[180px] sm:max-w-[290px]">
                {t.headerSlogan}
              </span>
            </div>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          {activeRole === 'customer' && (
            <nav
              aria-label="Customer Navigation"
              className="hidden md:flex items-center gap-6 text-sm font-semibold"
            >
              <button
                type="button"
                onClick={() => handleTabChange('home')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  activeTab === 'home'
                    ? 'border-[#064E3B] text-[#064E3B]'
                    : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                }`}
              >
                {t.navHome}
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('bookings')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  activeTab === 'bookings'
                    ? 'border-[#064E3B] text-[#064E3B]'
                    : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                }`}
              >
                {t.navBookings}
                {customerBookings.length > 0 && (
                  <span className="ms-1.5 text-xs text-[#059669] tabular-nums">
                    ({customerBookings.length})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('profile')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  activeTab === 'profile'
                    ? 'border-[#064E3B] text-[#064E3B]'
                    : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                }`}
              >
                {t.navProfile}
              </button>
              <button
                type="button"
                onClick={() => setActiveRole(null)}
                className="whitespace-nowrap shrink-0 py-1 text-[#4B6358] hover:text-[#064E3B] border-b-2 border-transparent transition-colors"
              >
                {t.switchRole}
              </button>
            </nav>
          )}

          {activeRole === 'karigar' && (
            <nav
              aria-label="Karigar Navigation"
              className="hidden md:flex items-center gap-6 text-sm font-semibold"
            >
              {karigarProfile && (
                <>
                  <button
                    type="button"
                    onClick={() => handleKarigarTabChange('jobs')}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                      karigarTab === 'jobs'
                        ? 'border-[#064E3B] text-[#064E3B]'
                        : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                    }`}
                  >
                    {t.karigarAvailableJobs}
                    {openBookings.length > 0 && (
                      <span className="ms-1.5 text-xs text-[#059669] tabular-nums">
                        ({openBookings.length})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKarigarTabChange('accepted')}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                      karigarTab === 'accepted'
                        ? 'border-[#064E3B] text-[#064E3B]'
                        : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                    }`}
                  >
                    {t.karigarMyJobs}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKarigarTabChange('wallet')}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                      karigarTab === 'wallet'
                        ? 'border-[#064E3B] text-[#064E3B]'
                        : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                    }`}
                  >
                    {t.karigarWalletTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKarigarTabChange('profile')}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                      karigarTab === 'profile'
                        ? 'border-[#064E3B] text-[#064E3B]'
                        : 'border-transparent text-[#4B6358] hover:text-[#10231B]'
                    }`}
                  >
                    {t.karigarProfileTab}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setActiveRole(null)}
                className="whitespace-nowrap shrink-0 py-1 text-[#4B6358] hover:text-[#064E3B] border-b-2 border-transparent transition-colors"
              >
                {t.switchRole}
              </button>
            </nav>
          )}

          {/* Zone 3: Language Switcher (EN | اردو) */}
          <div className="flex items-center shrink-0">
            <div
              role="group"
              aria-label="Language Switcher"
              className="inline-flex items-center rounded-xl bg-[#F2F6F4] p-0.5 border border-[#E1EBE4]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-[#4B6358] hover:text-[#10231B]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ur')}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'ur'
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-[#4B6358] hover:text-[#10231B]'
                }`}
              >
                اردو
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 pt-5 ${
          activeRole === 'customer' || (activeRole === 'karigar' && karigarProfile)
            ? 'pb-24'
            : 'pb-10'
        }`}
      >
        {!activeRole && (
          <RoleSelectorView lang={lang} onSelectRole={handleSelectRole} />
        )}

        {activeRole === 'customer' && activeTab === 'home' && !selectedService && (
          <HomeView
            lang={lang}
            onSelectService={handleSelectService}
            onOpenComplaint={() => {
              setComplaintBooking(null);
              setComplaintOpen(true);
            }}
          />
        )}

        {activeRole === 'customer' && activeTab === 'home' && selectedService && (
          <BookingView
            lang={lang}
            service={selectedService}
            profile={profile}
            authUser={authUser}
            onBack={() => setSelectedService(null)}
            onSaveProfile={setProfile}
            onGoToBookings={() => handleTabChange('bookings')}
            onGuestBookingCreated={(bookingId, contact) => {
              saveStoredGuestContact(bookingId, contact);
              setGuestBookingIds(addStoredGuestBookingId(bookingId));
            }}
          />
        )}

        {activeRole === 'customer' && activeTab === 'bookings' && (
          <BookingsView
            lang={lang}
            authUser={authUser}
            bookings={customerBookings}
            onExploreServices={() => handleTabChange('home')}
            onOpenComplaint={(b) => {
              setComplaintBooking(b || null);
              setComplaintOpen(true);
            }}
          />
        )}

        {activeRole === 'customer' && activeTab === 'profile' && (
          <ProfileView
            lang={lang}
            authUser={authUser}
            profile={profile}
            onSaveProfile={setProfile}
            onChangeLanguage={setLang}
            onExploreServices={() => handleTabChange('home')}
            onSwitchRole={() => setActiveRole(null)}
          />
        )}

        {activeRole === 'karigar' && (
          <KarigarPortal
            lang={lang}
            authUser={authUser}
            karigarProfile={karigarProfile}
            openBookings={openBookings}
            myAcceptedBookings={karigarAcceptedBookings}
            myRecharges={karigarRecharges}
            activeTab={karigarTab}
            onChangeTab={handleKarigarTabChange}
            onChangeLanguage={setLang}
            onSwitchToCustomer={() => handleSelectRole('customer')}
            onKarigarSessionStart={(karigarId) => {
              setStoredKarigarId(karigarId);
              setStoredKarigarIdState(karigarId);
              setKarigarRechargeIds(getStoredKarigarRechargeIds(karigarId));
            }}
            onKarigarLogout={() => {
              setStoredKarigarId(null);
              setStoredKarigarIdState(null);
              setKarigarProfile(null);
              setOpenBookings([]);
              setKarigarAcceptedBookings([]);
              setKarigarRecharges([]);
            }}
            onRechargeCreated={(karigarId, rechargeId) => {
              setKarigarRechargeIds(
                addStoredKarigarRechargeId(karigarId, rechargeId)
              );
            }}
          />
        )}

        {activeRole === 'admin' && (
          <AdminDashboard
            lang={lang}
            onExitAdmin={() => setActiveRole(null)}
          />
        )}

        {complaintOpen && (
          <ComplaintModal
            lang={lang}
            authUser={authUser}
            profile={profile}
            bookings={customerBookings}
            initialBooking={complaintBooking}
            onClose={() => {
              setComplaintOpen(false);
              setComplaintBooking(null);
            }}
          />
        )}
      </main>

      {/* Customer Bottom Navigation Bar */}
      {activeRole === 'customer' && (
        <nav
          aria-label="Customer Bottom Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E1EBE4] bg-white/95 backdrop-blur-md pb-safe"
        >
          <div className="mx-auto grid h-[60px] max-w-xl grid-cols-3 items-center px-2">
            <button
              type="button"
              onClick={() => handleTabChange('home')}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                activeTab === 'home'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <Home
                className="h-5 w-5"
                strokeWidth={activeTab === 'home' ? 2.4 : 1.9}
              />
              <span
                className={`text-[11px] whitespace-nowrap ${
                  activeTab === 'home' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.navHome}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('bookings')}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                activeTab === 'bookings'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <div className="relative">
                <CalendarCheck2
                  className="h-5 w-5"
                  strokeWidth={activeTab === 'bookings' ? 2.4 : 1.9}
                />
                {customerBookings.length > 0 && (
                  <span className="absolute -top-1.5 -end-3 min-w-[16px] rounded-full bg-[#064E3B] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                    {customerBookings.length}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] whitespace-nowrap ${
                  activeTab === 'bookings' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.navBookings}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('profile')}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                activeTab === 'profile'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <UserIcon
                className="h-5 w-5"
                strokeWidth={activeTab === 'profile' ? 2.4 : 1.9}
              />
              <span
                className={`text-[11px] whitespace-nowrap ${
                  activeTab === 'profile' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.navProfile}
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Karigar Bottom Navigation Bar */}
      {activeRole === 'karigar' && karigarProfile && (
        <nav
          aria-label="Karigar Bottom Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E1EBE4] bg-white/95 backdrop-blur-md pb-safe"
        >
          <div className="mx-auto grid h-[60px] max-w-xl grid-cols-4 items-center px-2">
            <button
              type="button"
              onClick={() => handleKarigarTabChange('jobs')}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                karigarTab === 'jobs'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <div className="relative">
                <Briefcase
                  className="h-5 w-5"
                  strokeWidth={karigarTab === 'jobs' ? 2.4 : 1.9}
                />
                {openBookings.length > 0 && (
                  <span className="absolute -top-1.5 -end-3 min-w-[16px] rounded-full bg-[#064E3B] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                    {openBookings.length}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-[78px] ${
                  karigarTab === 'jobs' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.karigarAvailableJobs}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleKarigarTabChange('accepted')}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                karigarTab === 'accepted'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <div className="relative">
                <CheckSquare
                  className="h-5 w-5"
                  strokeWidth={karigarTab === 'accepted' ? 2.4 : 1.9}
                />
                {karigarAcceptedBookings.length > 0 && (
                  <span className="absolute -top-1.5 -end-3 min-w-[16px] rounded-full bg-[#064E3B] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                    {karigarAcceptedBookings.length}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-[78px] ${
                  karigarTab === 'accepted' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.karigarMyJobs}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleKarigarTabChange('wallet')}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                karigarTab === 'wallet'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <Wallet
                className="h-5 w-5"
                strokeWidth={karigarTab === 'wallet' ? 2.4 : 1.9}
              />
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-[78px] ${
                  karigarTab === 'wallet' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.karigarWalletTab}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleKarigarTabChange('profile')}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                karigarTab === 'profile'
                  ? 'text-[#064E3B]'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              <UserIcon
                className="h-5 w-5"
                strokeWidth={karigarTab === 'profile' ? 2.4 : 1.9}
              />
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-[78px] ${
                  karigarTab === 'profile' ? 'font-bold' : 'font-medium'
                }`}
              >
                {t.karigarProfileTab}
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as
  | string
  | undefined;

export default function App() {
  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <ErrorBoundary>
        <GharSevaApp />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        region="PK"
        libraries={['marker', 'geocoding', 'maps']}
      >
        <GharSevaApp />
      </APIProvider>
    </ErrorBoundary>
  );
}
