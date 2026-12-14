import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Ban,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Fingerprint,
  Globe,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Power,
  ShieldAlert,
  ShieldCheck,
  Siren,
  UserCheck,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  areasMatch,
  COPY,
  DISPATCH_INTERVAL_MS,
  findMansehraArea,
  formatDistanceLabel,
  haversineKm,
  INITIAL_FREE_JOBS,
  isInsideMansehra,
  JOB_COMMISSION_RS,
  KARIGAR_EXPERIENCE_OPTIONS,
  MANSEHRA_CENTER,
  MCB_BANK_DETAILS,
  SERVICES,
} from '../data/services';
import { db, handleFirestoreError, logoutUser, OperationType } from '../firebase';
import {
  BookingContact,
  BookingRecord,
  KarigarProfile,
  KarigarTabId,
  Language,
  RechargeRequest,
  ServiceId,
} from '../types';
import {
  authenticateWorkerBiometric,
  enrollWorkerBiometric,
  isBiometricIframeBlockedError,
  isWebAuthnSupported,
} from '../utils/biometricAuth';
import { compressReceiptImage } from '../utils/imageCompress';
import {
  BiometricEnrollment,
  buildPhoneKarigarId,
  getStoredBiometricEnrollment,
  normalizePakMobileTo11,
  setStoredBiometricEnrollment,
} from '../utils/sessionIds';
import {
  MansehraLocationPicker,
  PickedMapLocation,
} from './MansehraLocationPicker';
import { GharSevaLogo } from './ServiceVisuals';

interface KarigarPortalProps {
  lang: Language;
  authUser: User | null;
  karigarProfile: KarigarProfile | null;
  openBookings: BookingRecord[];
  myAcceptedBookings: BookingRecord[];
  myRecharges: RechargeRequest[];
  activeTab: KarigarTabId;
  onChangeTab: (tab: KarigarTabId) => void;
  onChangeLanguage: (lang: Language) => void;
  onSwitchToCustomer: () => void;
  onKarigarSessionStart: (karigarId: string) => void;
  onKarigarLogout: () => void;
  onRechargeCreated: (karigarId: string, rechargeId: string) => void;
}

const KARIGAR_TRADES: { id: ServiceId; en: string; ur: string }[] = [
  { id: 'plumber', en: 'Plumber', ur: 'پلمبر' },
  { id: 'electrician', en: 'Electrician', ur: 'الیکٹریشن' },
  { id: 'ac-technician', en: 'AC Technician', ur: 'اے سی ٹیکنیشن' },
  { id: 'solar-technician', en: 'Solar Technician', ur: 'سولر ٹیکنیشن' },
  { id: 'painter', en: 'Painter', ur: 'پینٹر' },
  { id: 'carpenter', en: 'Carpenter', ur: 'کارپینٹر' },
  { id: 'cleaning', en: 'Cleaning', ur: 'صفائی سروس' },
  { id: 'appliance-repair', en: 'Appliance Repair', ur: 'اپلائنس ریپیئر' },
];

function formatCascadeTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function KarigarPortal({
  lang,
  authUser,
  karigarProfile,
  openBookings,
  myAcceptedBookings,
  myRecharges,
  activeTab,
  onChangeTab,
  onChangeLanguage,
  onSwitchToCustomer,
  onKarigarSessionStart,
  onKarigarLogout,
  onRechargeCreated,
}: KarigarPortalProps) {
  const t = COPY[lang];

  const [name, setName] = useState(
    karigarProfile?.name || authUser?.displayName || ''
  );
  const [mobile, setMobile] = useState(karigarProfile?.mobileNumber || '');
  const [selectedTrades, setSelectedTrades] = useState<ServiceId[]>(() =>
    karigarProfile?.trades && karigarProfile.trades.length > 0
      ? karigarProfile.trades
      : karigarProfile?.trade
      ? [karigarProfile.trade]
      : ['plumber']
  );
  const [experience, setExperience] = useState(
    karigarProfile?.experience || KARIGAR_EXPERIENCE_OPTIONS[1].id
  );
  const [area, setArea] = useState(() => {
    const saved = karigarProfile?.area?.trim() || '';
    return findMansehraArea(saved)?.en || saved;
  });
  const [lat, setLat] = useState<number>(() =>
    karigarProfile?.lat !== undefined &&
    karigarProfile?.lng !== undefined &&
    isInsideMansehra(karigarProfile.lat, karigarProfile.lng)
      ? karigarProfile.lat
      : MANSEHRA_CENTER.lat
  );
  const [lng, setLng] = useState<number>(() =>
    karigarProfile?.lat !== undefined &&
    karigarProfile?.lng !== undefined &&
    isInsideMansehra(karigarProfile.lat, karigarProfile.lng)
      ? karigarProfile.lng
      : MANSEHRA_CENTER.lng
  );
  const [locationAddress, setLocationAddress] = useState<string>(
    karigarProfile?.locationAddress || ''
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [jobFilter, setJobFilter] = useState<'all' | 'my-trade'>('my-trade');
  const [areaFilter, setAreaFilter] = useState<'all' | 'my-area'>('all');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptedToast, setAcceptedToast] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const toggleTrade = (tradeId: ServiceId) => {
    setSelectedTrades((prev) =>
      prev.includes(tradeId)
        ? prev.filter((item) => item !== tradeId)
        : [...prev, tradeId]
    );
  };

  // Unlocked customer contacts for accepted bookings only
  const [contactsMap, setContactsMap] = useState<Record<string, BookingContact>>(
    {}
  );

  // Bank Recharge state
  const [rechargeAmount, setRechargeAmount] = useState<string>('500');
  const [receiptPreview, setReceiptPreview] = useState<string>('');
  const [receiptError, setReceiptError] = useState<string>('');
  const [rechargeSubmitting, setRechargeSubmitting] = useState(false);
  const [rechargeSuccess, setRechargeSuccess] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  const rechargeFormRef = useRef<HTMLFormElement | null>(null);

  // Worker Password + Biometric Auth state
  const [storedBiometric, setStoredBiometric] =
    useState<BiometricEnrollment | null>(() => getStoredBiometricEnrollment());
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    getStoredBiometricEnrollment() ? 'login' : 'register'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [legacySetupTargetId, setLegacySetupTargetId] = useState<string | null>(
    null
  );
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricError, setBiometricError] = useState('');
  const [biometricIframeBlocked, setBiometricIframeBlocked] = useState(false);
  const [profilePassInput, setProfilePassInput] = useState('');
  const [profilePassConfirm, setProfilePassConfirm] = useState('');
  const [profilePassError, setProfilePassError] = useState('');
  const [profilePassSaved, setProfilePassSaved] = useState(false);

  // Online/Offline + SOS Emergency state
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosNote, setSosNote] = useState('');
  const [sosSending, setSosSending] = useState(false);
  const [sosError, setSosError] = useState('');
  const [sosSentBanner, setSosSentBanner] = useState(false);

  useEffect(() => {
    if (activeTab !== 'jobs' || !karigarProfile) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeTab, karigarProfile]);

  useEffect(() => {
    if (karigarProfile) {
      setName(karigarProfile.name);
      setMobile(karigarProfile.mobileNumber);
      setSelectedTrades(
        karigarProfile.trades && karigarProfile.trades.length > 0
          ? karigarProfile.trades
          : [karigarProfile.trade]
      );
      setExperience(karigarProfile.experience);
      const savedArea = karigarProfile.area?.trim() || '';
      setArea(findMansehraArea(savedArea)?.en || savedArea);
      if (
        karigarProfile.lat !== undefined &&
        karigarProfile.lng !== undefined &&
        isInsideMansehra(karigarProfile.lat, karigarProfile.lng)
      ) {
        setLat(karigarProfile.lat);
        setLng(karigarProfile.lng);
      }
      if (karigarProfile.locationAddress) {
        setLocationAddress(karigarProfile.locationAddress);
      }
    } else if (authUser?.displayName && !name) {
      setName(authUser.displayName);
    }
  }, [karigarProfile, authUser]);

  const handleKarigarMapPicked = (loc: PickedMapLocation) => {
    setLat(loc.lat);
    setLng(loc.lng);
    if (loc.address) {
      setLocationAddress(loc.address);
    }
    if (loc.areaName) {
      setArea(loc.areaName);
    }
  };

  useEffect(() => {
    if (!karigarProfile || myAcceptedBookings.length === 0) return;

    let cancelled = false;
    const fetchUnlockedContacts = async () => {
      for (const job of myAcceptedBookings) {
        if (contactsMap[job.id]) continue;
        try {
          const snap = await getDoc(
            doc(db, 'bookings', job.id, 'private', 'contact')
          );
          if (snap.exists() && !cancelled) {
            setContactsMap((prev) => ({
              ...prev,
              [job.id]: snap.data() as BookingContact,
            }));
          }
        } catch {
          // Ignore single doc read failure
        }
      }
    };

    void fetchUnlockedContacts();
    return () => {
      cancelled = true;
    };
  }, [karigarProfile, myAcceptedBookings, contactsMap]);

  const formatDate = (ms: number) => {
    try {
      return new Intl.DateTimeFormat(lang === 'ur' ? 'ur-PK' : 'en-PK', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  const getTradeLabel = (tradeId: ServiceId) => {
    const found =
      KARIGAR_TRADES.find((item) => item.id === tradeId) ||
      SERVICES.find((item) => item.id === tradeId);
    if (!found) return tradeId;
    return 'en' in found ? found[lang] : found.name[lang];
  };

  const getProfileTrades = (kp: KarigarProfile): ServiceId[] =>
    kp.trades && kp.trades.length > 0 ? kp.trades : [kp.trade];

  const getTradesSummary = (kp: KarigarProfile): string =>
    getProfileTrades(kp)
      .map((id) => getTradeLabel(id))
      .join(' + ');

  const getAreaLabel = (areaVal: string) => {
    const found = findMansehraArea(areaVal);
    return found ? found[lang] : areaVal;
  };

  const getExperienceLabel = (expId: string) => {
    const found = KARIGAR_EXPERIENCE_OPTIONS.find((item) => item.id === expId);
    return found ? found[lang] : expId;
  };

  const hashWorkerPassword = async (rawPassword: string): Promise<string> => {
    const res = await fetch('/api/worker/hash-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: rawPassword }),
    });
    const data = (await res.json()) as {
      passwordHash?: string;
      hash?: string;
      error?: string;
    };
    const resolvedHash = data.passwordHash || data.hash;
    if (!res.ok || !resolvedHash) {
      throw new Error(data.error || 'Failed to secure password.');
    }
    return resolvedHash;
  };

  const handleBiometricUnlock = async () => {
    if (!storedBiometric) return;
    setBiometricError('');
    setBiometricIframeBlocked(false);
    setBiometricBusy(true);
    try {
      await authenticateWorkerBiometric(storedBiometric);

      const karigarSnap = await getDoc(
        doc(db, 'karigars', storedBiometric.karigarId)
      );
      if (!karigarSnap.exists()) {
        setStoredBiometricEnrollment(null);
        setStoredBiometric(null);
        setBiometricError(t.karigarInvalidCredentials);
        return;
      }
      if (karigarSnap.data().accountStatus === 'removed') {
        setStoredBiometricEnrollment(null);
        setStoredBiometric(null);
        setBiometricError(t.karigarRemovedLoginError);
        return;
      }

      onKarigarSessionStart(storedBiometric.karigarId);
      onChangeTab('jobs');
    } catch (err) {
      if (isBiometricIframeBlockedError(err)) {
        setBiometricIframeBlocked(true);
        setBiometricError(t.biometricIframeNotice);
      } else {
        setBiometricError(
          err instanceof Error ? err.message : t.karigarInvalidCredentials
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!karigarProfile) return;
    setBiometricError('');
    setBiometricIframeBlocked(false);
    setBiometricBusy(true);
    try {
      const enrollment = await enrollWorkerBiometric(
        karigarProfile.uid,
        'Ghar Seva Worker'
      );
      setStoredBiometricEnrollment(enrollment);
      setStoredBiometric(enrollment);

      await setDoc(
        doc(db, 'karigars', karigarProfile.uid),
        {
          biometricEnrolled: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      if (isBiometricIframeBlockedError(err)) {
        setBiometricIframeBlocked(true);
        setBiometricError(t.biometricIframeNotice);
      } else {
        setBiometricError(
          err instanceof Error
            ? err.message
            : 'Unable to activate Fingerprint login on this device.'
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const mobile11 = normalizePakMobileTo11(loginMobile);
    if (!mobile11) {
      setErrorMsg(t.errorMobile);
      return;
    }

    if (loginPassword.length < 4) {
      setErrorMsg(t.karigarPasswordTooShort);
      return;
    }

    setSubmitting(true);
    const targetId = buildPhoneKarigarId(mobile11);
    try {
      const bannedSnap = await getDoc(doc(db, 'removedNumbers', mobile11));
      if (bannedSnap.exists()) {
        setErrorMsg(t.karigarRemovedLoginError);
        return;
      }

      const existingSnap = await getDoc(doc(db, 'karigars', targetId));
      if (!existingSnap.exists()) {
        setErrorMsg(t.karigarInvalidCredentials);
        return;
      }
      if (existingSnap.data().accountStatus === 'removed') {
        setErrorMsg(t.karigarRemovedLoginError);
        return;
      }

      const authSnap = await getDoc(
        doc(db, 'karigars', targetId, 'private', 'auth')
      );

      if (!authSnap.exists()) {
        if (legacySetupTargetId === targetId) {
          if (loginPassword !== confirmPassword) {
            setErrorMsg(t.karigarPasswordMismatch);
            return;
          }
          const passwordHash = await hashWorkerPassword(loginPassword);
          const now = serverTimestamp();
          const batch = writeBatch(db);
          batch.set(doc(db, 'karigars', targetId, 'private', 'auth'), {
            karigarUid: targetId,
            passwordHash,
            updatedAt: now,
          });
          batch.set(
            doc(db, 'karigars', targetId),
            {
              hasPassword: true,
              updatedAt: now,
            },
            { merge: true }
          );
          await batch.commit();
          setLegacySetupTargetId(null);
          setLoginPassword('');
          setConfirmPassword('');
          onKarigarSessionStart(targetId);
          onChangeTab('jobs');
          return;
        }

        setLegacySetupTargetId(targetId);
        setConfirmPassword('');
        setErrorMsg('');
        return;
      }

      const storedHash = String(authSnap.data().passwordHash || '');
      const verifyRes = await fetch('/api/worker/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword, storedHash }),
      });

      if (!verifyRes.ok) {
        setErrorMsg(t.karigarInvalidCredentials);
        return;
      }

      setLoginPassword('');
      onKarigarSessionStart(targetId);
      onChangeTab('jobs');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.karigarInvalidCredentials
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetProfilePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!karigarProfile) return;
    setProfilePassError('');
    setProfilePassSaved(false);

    if (profilePassInput.length < 4) {
      setProfilePassError(t.karigarPasswordTooShort);
      return;
    }
    if (profilePassInput !== profilePassConfirm) {
      setProfilePassError(t.karigarPasswordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      const passwordHash = await hashWorkerPassword(profilePassInput);
      const now = serverTimestamp();
      const batch = writeBatch(db);
      batch.set(doc(db, 'karigars', karigarProfile.uid, 'private', 'auth'), {
        karigarUid: karigarProfile.uid,
        passwordHash,
        updatedAt: now,
      });
      batch.set(
        doc(db, 'karigars', karigarProfile.uid),
        {
          hasPassword: true,
          updatedAt: now,
        },
        { merge: true }
      );
      await batch.commit();
      setProfilePassInput('');
      setProfilePassConfirm('');
      setProfilePassSaved(true);
      setTimeout(() => setProfilePassSaved(false), 3000);
    } catch (err) {
      setProfilePassError(
        err instanceof Error ? err.message : 'Unable to save password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOnline = async () => {
    if (!karigarProfile || karigarProfile.accountStatus !== 'active') return;
    setTogglingOnline(true);
    const nextOnline = !karigarProfile.isOnline;
    try {
      const now = serverTimestamp();
      const batch = writeBatch(db);
      batch.update(doc(db, 'karigars', karigarProfile.uid), {
        isOnline: nextOnline,
        updatedAt: now,
      });
      batch.set(
        doc(db, 'karigarDirectory', karigarProfile.uid),
        {
          uid: karigarProfile.uid,
          trade: karigarProfile.trade,
          trades: getProfileTrades(karigarProfile),
          area: karigarProfile.area,
          lat: karigarProfile.lat ?? MANSEHRA_CENTER.lat,
          lng: karigarProfile.lng ?? MANSEHRA_CENTER.lng,
          status: karigarProfile.accountStatus,
          isOnline: nextOnline,
          updatedAt: now,
        },
        { merge: true }
      );
      await batch.commit();
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `karigars/${karigarProfile.uid}`
      );
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleSendSos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!karigarProfile) return;
    setSosError('');
    setSosSending(true);

    try {
      const activeJob = myAcceptedBookings.find((b) => b.status === 'accepted');
      let sosLat =
        activeJob?.lat ?? karigarProfile.lat ?? MANSEHRA_CENTER.lat;
      let sosLng =
        activeJob?.lng ?? karigarProfile.lng ?? MANSEHRA_CENTER.lng;

      if ('geolocation' in navigator) {
        try {
          const coords = await new Promise<{ lat: number; lng: number }>(
            (resolve, reject) => {
              navigator.geolocation.getCurrentPosition(
                (pos) =>
                  resolve({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                  }),
                (geoErr) => reject(geoErr),
                {
                  enableHighAccuracy: true,
                  timeout: 4500,
                  maximumAge: 15000,
                }
              );
            }
          );
          if (
            Number.isFinite(coords.lat) &&
            Number.isFinite(coords.lng)
          ) {
            sosLat = coords.lat;
            sosLng = coords.lng;
          }
        } catch {
          // Fall back cleanly to job / profile coordinates
        }
      }

      const sosRef = doc(collection(db, 'sosAlerts'));
      const cleanNote = sosNote.trim().slice(0, 400);
      const locationText =
        karigarProfile.locationAddress ||
        `${getAreaLabel(karigarProfile.area)}, Mansehra`;

      await setDoc(sosRef, {
        karigarUid: karigarProfile.uid,
        karigarName: karigarProfile.name,
        karigarMobile: karigarProfile.mobileNumber,
        area: karigarProfile.area,
        lat: sosLat,
        lng: sosLng,
        locationAddress: locationText.slice(0, 240),
        ...(activeJob ? { bookingId: activeJob.id } : {}),
        ...(cleanNote ? { note: cleanNote } : {}),
        status: 'active',
        createdAt: serverTimestamp(),
      });

      setSosNote('');
      setSosModalOpen(false);
      setSosSentBanner(true);
      setTimeout(() => setSosSentBanner(false), 7000);
    } catch (err) {
      setSosError(
        err instanceof Error ? err.message : 'Unable to send SOS alert.'
      );
    } finally {
      setSosSending(false);
    }
  };

  const handleRegisterOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const mobile11 = normalizePakMobileTo11(mobile);

    if (!cleanName || cleanName.length < 2 || !mobile.trim()) {
      setErrorMsg(t.errorRequired);
      return;
    }

    if (!mobile11) {
      setErrorMsg(t.errorMobile);
      return;
    }

    if (selectedTrades.length === 0) {
      setErrorMsg(t.karigarTradesError);
      return;
    }

    const cleanAreaRaw = area.trim();
    const selectedAreaLabel = (
      findMansehraArea(cleanAreaRaw)?.en || cleanAreaRaw
    ).slice(0, 60);
    if (selectedAreaLabel.length < 2) {
      setErrorMsg(t.errorAreaRequired);
      return;
    }

    if (!karigarProfile) {
      if (password.length < 4) {
        setErrorMsg(t.karigarPasswordTooShort);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(t.karigarPasswordMismatch);
        return;
      }
    }

    const primaryTrade = selectedTrades[0];

    setSubmitting(true);
    const targetId = karigarProfile
      ? karigarProfile.uid
      : authUser?.emailVerified
      ? authUser.uid
      : buildPhoneKarigarId(mobile11);

    const resolvedAddress =
      locationAddress.trim() || `${selectedAreaLabel}, Mansehra`;

    try {
      const ref = doc(db, 'karigars', targetId);
      const dirRef = doc(db, 'karigarDirectory', targetId);

      if (!karigarProfile) {
        // Check if this mobile number was permanently removed by Admin
        const bannedSnap = await getDoc(doc(db, 'removedNumbers', mobile11));
        if (bannedSnap.exists()) {
          setErrorMsg(t.karigarRemovedLoginError);
          return;
        }

        // If already registered, require Password / Biometric Login instead of bypassing auth
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          const existingData = existingSnap.data();
          if (existingData.accountStatus === 'removed') {
            setErrorMsg(t.karigarRemovedLoginError);
            return;
          }
          setAuthMode('login');
          setLoginMobile(mobile11);
          setErrorMsg(t.karigarAlreadyRegisteredMsg);
          return;
        }

        const passwordHash = await hashWorkerPassword(password);
        const now = serverTimestamp();
        const batch = writeBatch(db);
        batch.set(ref, {
          uid: targetId,
          name: cleanName,
          mobileNumber: mobile11,
          trade: primaryTrade,
          trades: selectedTrades,
          experience,
          area: selectedAreaLabel,
          lat,
          lng,
          locationAddress: resolvedAddress.slice(0, 240),
          freeJobsRemaining: INITIAL_FREE_JOBS,
          walletBalance: 0,
          totalJobsAccepted: 0,
          acceptedBookingIds: [],
          accountStatus: 'active',
          warningCount: 0,
          isOnline: true,
          hasPassword: true,
          biometricEnrolled: false,
          createdAt: now,
          updatedAt: now,
        });
        batch.set(dirRef, {
          uid: targetId,
          trade: primaryTrade,
          trades: selectedTrades,
          area: selectedAreaLabel,
          lat,
          lng,
          status: 'active',
          isOnline: true,
          updatedAt: now,
        });
        batch.set(doc(db, 'karigars', targetId, 'private', 'auth'), {
          karigarUid: targetId,
          passwordHash,
          updatedAt: now,
        });
        await batch.commit();

        setPassword('');
        setConfirmPassword('');
        onKarigarSessionStart(targetId);
        onChangeTab('jobs');
      } else {
        const now = serverTimestamp();
        const batch = writeBatch(db);
        batch.update(ref, {
          name: cleanName,
          mobileNumber: mobile11,
          trade: primaryTrade,
          trades: selectedTrades,
          experience,
          area: selectedAreaLabel,
          lat,
          lng,
          locationAddress: resolvedAddress.slice(0, 240),
          updatedAt: now,
        });
        batch.set(
          dirRef,
          {
            uid: targetId,
            trade: primaryTrade,
            trades: selectedTrades,
            area: selectedAreaLabel,
            lat,
            lng,
            status: karigarProfile.accountStatus,
            isOnline: karigarProfile.isOnline,
            updatedAt: now,
          },
          { merge: true }
        );
        await batch.commit();

        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        karigarProfile ? OperationType.UPDATE : OperationType.CREATE,
        `karigars/${targetId}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptJob = async (job: BookingRecord) => {
    if (!karigarProfile || karigarProfile.accountStatus !== 'active') return;

    const hasFreeJob = karigarProfile.freeJobsRemaining > 0;
    const hasWallet = karigarProfile.walletBalance >= JOB_COMMISSION_RS;

    if (!hasFreeJob && !hasWallet) {
      onChangeTab('wallet');
      return;
    }

    setAcceptingId(job.id);
    try {
      const batch = writeBatch(db);
      const karigarRef = doc(db, 'karigars', karigarProfile.uid);
      const bookingRef = doc(db, 'bookings', job.id);
      const now = serverTimestamp();

      if (hasFreeJob) {
        batch.update(karigarRef, {
          freeJobsRemaining: increment(-1),
          totalJobsAccepted: increment(1),
          acceptedBookingIds: arrayUnion(job.id),
          updatedAt: now,
        });
        batch.update(bookingRef, {
          status: 'accepted',
          acceptedByKarigarUid: karigarProfile.uid,
          acceptedByKarigarName: karigarProfile.name,
          acceptedByKarigarMobile: karigarProfile.mobileNumber,
          usedFreeJob: true,
          commissionCharged: 0,
          updatedAt: now,
        });
      } else {
        batch.update(karigarRef, {
          walletBalance: increment(-JOB_COMMISSION_RS),
          totalJobsAccepted: increment(1),
          acceptedBookingIds: arrayUnion(job.id),
          updatedAt: now,
        });
        batch.update(bookingRef, {
          status: 'accepted',
          acceptedByKarigarUid: karigarProfile.uid,
          acceptedByKarigarName: karigarProfile.name,
          acceptedByKarigarMobile: karigarProfile.mobileNumber,
          usedFreeJob: false,
          commissionCharged: JOB_COMMISSION_RS,
          updatedAt: now,
        });
      }

      await batch.commit();
      setAcceptedToast(true);
      onChangeTab('accepted');
      setTimeout(() => setAcceptedToast(false), 5000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `bookings/${job.id}`);
    } finally {
      setAcceptingId(null);
    }
  };

  const handleReceiptSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setReceiptError('');
    setRechargeSuccess(false);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressReceiptImage(file);
      setReceiptPreview(compressed);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : 'Unable to process receipt image.'
      );
    }
  };

  const handleSubmitRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!karigarProfile) return;
    setReceiptError('');
    setRechargeSuccess(false);

    const parsedAmount = Math.round(Number(rechargeAmount));
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 100 ||
      parsedAmount > 50000
    ) {
      setReceiptError(
        lang === 'ur'
          ? 'کم از کم 100 روپے درج کریں۔'
          : 'Please enter an amount between Rs. 100 and Rs. 50,000.'
      );
      return;
    }

    if (!receiptPreview) {
      setReceiptError(
        lang === 'ur'
          ? 'براہ کرم پیمنٹ رسید کا اسکرین شاٹ اپلوڈ کریں۔'
          : 'Please upload your payment receipt screenshot.'
      );
      return;
    }

    setRechargeSubmitting(true);
    try {
      const rechargeRef = doc(collection(db, 'recharges'));
      await setDoc(rechargeRef, {
        karigarUid: karigarProfile.uid,
        karigarName: karigarProfile.name,
        karigarMobile: karigarProfile.mobileNumber,
        method: 'mcb-bank',
        amount: parsedAmount,
        receiptImageUrl: receiptPreview,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      onRechargeCreated(karigarProfile.uid, rechargeRef.id);
      setReceiptPreview('');
      setRechargeAmount('500');
      setRechargeSuccess(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'recharges');
    } finally {
      setRechargeSubmitting(false);
    }
  };

  const handleFocusCommissionPay = () => {
    rechargeFormRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const hasKarigarCoords = Boolean(
    karigarProfile &&
      karigarProfile.lat !== undefined &&
      karigarProfile.lng !== undefined &&
      isInsideMansehra(karigarProfile.lat, karigarProfile.lng)
  );

  // 2-minute cascading nearest-technician eligibility + urgent priority + distance sorting
  const filteredOpenJobs = useMemo(() => {
    if (!karigarProfile) return openBookings;

    let list = openBookings.filter((b) => {
      const order = b.dispatchOrder || [];
      if (order.length === 0) return true;
      const elapsed = Math.max(0, nowMs - b.createdAtMs);
      const wave = Math.floor(elapsed / DISPATCH_INTERVAL_MS);
      if (wave >= order.length) return true;
      const myRank = order.indexOf(karigarProfile.uid);
      return myRank !== -1 && myRank <= wave;
    });

    const myTrades = getProfileTrades(karigarProfile);
    if (jobFilter === 'my-trade') {
      list = list.filter((b) => {
        const jobServices =
          b.serviceIds && b.serviceIds.length > 0 ? b.serviceIds : [b.serviceId];
        return jobServices.some((sid) => myTrades.includes(sid));
      });
    }

    if (areaFilter === 'my-area') {
      list = list.filter((b) => areasMatch(b.area, karigarProfile.area));
    }

    const kLat = karigarProfile.lat;
    const kLng = karigarProfile.lng;
    const canMeasure =
      kLat !== undefined && kLng !== undefined && isInsideMansehra(kLat, kLng);

    return [...list].sort((a, b) => {
      const aUrgent = a.isUrgent ? 1 : 0;
      const bUrgent = b.isUrgent ? 1 : 0;
      if (aUrgent !== bUrgent) return bUrgent - aUrgent;

      if (canMeasure) {
        const aDist =
          a.lat !== undefined && a.lng !== undefined
            ? haversineKm(kLat, kLng, a.lat, a.lng)
            : null;
        const bDist =
          b.lat !== undefined && b.lng !== undefined
            ? haversineKm(kLat, kLng, b.lat, b.lng)
            : null;

        if (aDist !== null && bDist !== null) {
          if (Math.abs(aDist - bDist) >= 0.001) {
            return aDist - bDist;
          }
        } else if (aDist !== null) {
          return -1;
        } else if (bDist !== null) {
          return 1;
        }
      }

      const aLocal = areasMatch(a.area, karigarProfile.area) ? 1 : 0;
      const bLocal = areasMatch(b.area, karigarProfile.area) ? 1 : 0;
      if (aLocal !== bLocal) return bLocal - aLocal;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [openBookings, jobFilter, areaFilter, karigarProfile, nowMs]);

  // Registration, Password Login & Biometric Fingerprint Gate (strictly zero info leaked about other workers)
  if (!karigarProfile) {
    const canShowBiometricUnlock = Boolean(
      storedBiometric && isWebAuthnSupported()
    );

    return (
      <div className="mx-auto max-w-2xl space-y-6 pb-8">
        <section className="rounded-3xl bg-[#064E3B] p-6 text-white shadow-sm space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="rounded-2xl bg-white p-1.5 shrink-0">
              <GharSevaLogo size={38} />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                {t.karigarRegTitle}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-0.5">
                {t.karigarRegSub}
              </p>
            </div>
          </div>

          {/* Segmented Login / New Registration Switcher */}
          <div className="grid grid-cols-2 rounded-2xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg('');
              }}
              className={`min-h-[42px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                authMode === 'login'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              {t.karigarLoginTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg('');
                setLegacySetupTargetId(null);
              }}
              className={`min-h-[42px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                authMode === 'register'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              {t.karigarRegisterTab}
            </button>
          </div>
        </section>

        {/* 1-Tap Biometric Fingerprint / Angutha Unlock Card */}
        {canShowBiometricUnlock && (
          <section className="rounded-3xl border-2 border-[#00A859]/30 bg-white p-5 sm:p-6 shadow-sm space-y-3">
            <button
              type="button"
              disabled={biometricBusy}
              onClick={handleBiometricUnlock}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-[#00A859] px-6 py-3.5 text-base font-bold text-white shadow-md shadow-[#00A859]/20 hover:bg-[#008F4B] disabled:opacity-60 active:scale-[0.99] transition-all"
            >
              <Fingerprint className="h-7 w-7 shrink-0" />
              <div className="text-start">
                <span className="block leading-tight">
                  {biometricBusy ? '...' : t.biometricUnlockBtn}
                </span>
                <span className="block text-[11px] font-medium text-emerald-100">
                  {t.biometricUnlockSub}
                </span>
              </div>
            </button>

            {biometricError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 space-y-2"
              >
                <p>{biometricError}</p>
                {biometricIframeBlocked && typeof window !== 'undefined' && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t.openFullTabBtn}</span>
                  </a>
                )}
              </div>
            )}
          </section>
        )}

        {authMode === 'login' ? (
          <form
            onSubmit={handlePasswordLogin}
            className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-sm space-y-5"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="karigar-login-mobile"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.fieldMobile}
              </label>
              <input
                id="karigar-login-mobile"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={loginMobile}
                onChange={(e) => {
                  setLoginMobile(e.target.value);
                  setLegacySetupTargetId(null);
                }}
                placeholder={t.fieldMobilePlaceholder}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
              />
            </div>

            {legacySetupTargetId && (
              <div className="rounded-2xl border border-emerald-200 bg-[#ECF7F1] p-4 space-y-1">
                <p className="text-sm font-bold text-[#064E3B]">
                  {t.karigarLegacySetPassTitle}
                </p>
                <p className="text-xs text-[#4B6358]">
                  {t.karigarLegacySetPassDesc}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="karigar-login-password"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.karigarPasswordLabel}
              </label>
              <input
                id="karigar-login-password"
                type="password"
                dir="ltr"
                minLength={4}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={t.karigarPasswordPlaceholder}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
              />
            </div>

            {legacySetupTargetId && (
              <div className="space-y-1.5">
                <label
                  htmlFor="karigar-legacy-confirm-pass"
                  className="block text-sm font-semibold text-[#10231B]"
                >
                  {t.karigarConfirmPasswordLabel}
                </label>
                <input
                  id="karigar-legacy-confirm-pass"
                  type="password"
                  dir="ltr"
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.karigarPasswordPlaceholder}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
                />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#064E3B] px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-[#047857] disabled:opacity-60 active:scale-[0.99] transition-all"
            >
              <KeyRound className="h-5 w-5" />
              <span>
                {submitting
                  ? '...'
                  : legacySetupTargetId
                  ? t.karigarSetPasswordBtn
                  : t.karigarLoginBtn}
              </span>
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleRegisterOrUpdate}
            className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-sm space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="karigar-name"
                  className="block text-sm font-semibold text-[#10231B]"
                >
                  {t.fieldName}
                </label>
                <input
                  id="karigar-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.fieldNamePlaceholder}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="karigar-mobile"
                  className="block text-sm font-semibold text-[#10231B]"
                >
                  {t.fieldMobile}
                </label>
                <input
                  id="karigar-mobile"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder={t.fieldMobilePlaceholder}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="karigar-reg-password"
                  className="block text-sm font-semibold text-[#10231B]"
                >
                  {t.karigarPasswordLabel}
                </label>
                <input
                  id="karigar-reg-password"
                  type="password"
                  dir="ltr"
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.karigarPasswordPlaceholder}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="karigar-reg-confirm-password"
                  className="block text-sm font-semibold text-[#10231B]"
                >
                  {t.karigarConfirmPasswordLabel}
                </label>
                <input
                  id="karigar-reg-confirm-password"
                  type="password"
                  dir="ltr"
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.karigarPasswordPlaceholder}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-sm font-semibold text-[#10231B]">
                {t.karigarTradeLabel}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {KARIGAR_TRADES.map((item) => {
                  const checked = selectedTrades.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors select-none ${
                        checked
                          ? 'border-[#064E3B] bg-[#ECF7F1] text-[#064E3B]'
                          : 'border-[#D4E6DA] bg-[#FAFDFB] text-[#10231B] hover:border-[#059669]/60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTrade(item.id)}
                        className="h-4 w-4 rounded border-[#B7D4C1] text-[#064E3B] accent-[#064E3B] shrink-0"
                      />
                      <span className="leading-snug">{item[lang]}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="karigar-exp"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.karigarExpLabel}
              </label>
              <select
                id="karigar-exp"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              >
                {KARIGAR_EXPERIENCE_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item[lang]}
                  </option>
                ))}
              </select>
            </div>

            <MansehraLocationPicker
              lang={lang}
              mode="karigar"
              areaValue={area}
              onAreaChange={setArea}
              initialLat={lat}
              initialLng={lng}
              currentAddress={locationAddress}
              onLocationPicked={handleKarigarMapPicked}
            />

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-6 py-3.5 text-base font-bold text-white shadow-md shadow-[#00A859]/20 hover:bg-[#008F4B] disabled:opacity-60 active:scale-[0.99] transition-all"
            >
              <Wrench className="h-5 w-5" />
              <span>{submitting ? '...' : t.karigarRegisterBtn}</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  // Enforced Removed / Blocked Account Lockout Screen
  if (
    karigarProfile.accountStatus === 'removed' ||
    karigarProfile.accountStatus === 'blocked'
  ) {
    const isRemoved = karigarProfile.accountStatus === 'removed';
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-3xl border border-red-200 bg-white p-7 text-center shadow-sm space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <Ban className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-red-900">
              {isRemoved ? t.karigarRemovedTitle : t.karigarBlockedTitle}
            </h1>
            <p className="text-sm text-[#4B6358] leading-relaxed">
              {isRemoved ? t.karigarRemovedDesc : t.karigarBlockedDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onKarigarLogout();
              if (authUser) void logoutUser();
            }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#064E3B] px-6 py-3 text-sm font-bold text-white hover:bg-[#047857] transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.signOutBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  const isBiometricEnrolledHere = Boolean(
    storedBiometric && storedBiometric.karigarId === karigarProfile.uid
  );

  const workerStatusAndSosBar = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E1EBE4] bg-white p-3 shadow-sm">
        <button
          type="button"
          disabled={togglingOnline}
          onClick={handleToggleOnline}
          className={`inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all disabled:opacity-60 ${
            karigarProfile.isOnline
              ? 'bg-[#ECF7F1] text-[#064E3B] border border-[#00A859]/40 hover:bg-emerald-100'
              : 'bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200'
          }`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              karigarProfile.isOnline
                ? 'bg-[#00A859] animate-pulse'
                : 'bg-slate-400'
            }`}
          />
          <Power className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {karigarProfile.isOnline
              ? t.workerOnlineLabel
              : t.workerOfflineLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSosError('');
            setSosModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-red-700 active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <Siren className="h-4 w-4 shrink-0" />
          <span>{t.sosBtnLabel}</span>
        </button>
      </div>

      {sosSentBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-red-900 shadow-sm"
        >
          <Siren className="h-5 w-5 shrink-0 text-red-600" />
          <span>{t.sosSentSuccess}</span>
        </div>
      )}
    </div>
  );

  const sosEmergencyModal = sosModalOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={() => !sosSending && setSosModalOpen(false)}
    >
      <form
        onSubmit={handleSendSos}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl space-y-4 border-2 border-red-200"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-700">
            <Siren className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-red-900">
              {t.sosModalTitle}
            </h2>
            <p className="text-xs text-[#4B6358] leading-snug">
              {t.sosModalDesc}
            </p>
          </div>
        </div>

        <textarea
          rows={3}
          value={sosNote}
          onChange={(e) => setSosNote(e.target.value)}
          placeholder={t.sosNotePlaceholder}
          className="w-full rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] p-3 text-sm text-[#10231B] focus:border-red-500 focus:bg-white focus:outline-none"
        />

        {sosError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            {sosError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={sosSending}
            onClick={() => setSosModalOpen(false)}
            className="min-h-[48px] rounded-xl border border-[#D4E6DA] text-xs font-bold text-[#4B6358] hover:text-[#10231B]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sosSending}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 text-xs font-extrabold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{sosSending ? '...' : t.sosSendNowBtn}</span>
          </button>
        </div>
      </form>
    </div>
  ) : null;

  // Wallet & MCB Bank Recharge Tab
  if (activeTab === 'wallet') {
    return (
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        {workerStatusAndSosBar}
        <div className="space-y-1 px-1">
          <h1 className="font-display text-2xl font-bold text-[#10231B]">
            {t.walletHeading}
          </h1>
          <p className="text-sm text-[#4B6358]">{t.walletSub}</p>
        </div>

        {/* Wallet & Free Jobs KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#064E3B] p-5 text-white shadow-sm">
            <p className="text-xs font-medium text-emerald-200">
              {t.freeJobsRemainingLabel}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">
              {t.freeJobsRemainingLabel}: {karigarProfile.freeJobsRemaining}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E1EBE4] bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-[#4B6358]">
              {t.walletBalanceLabel}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#064E3B] tabular-nums">
              Rs. {karigarProfile.walletBalance}
            </p>
          </div>
        </div>

        {/* Masked MCB Bank Card + Commission Pay Karein */}
        <section className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#10231B]">
            {t.rechargeAccountsTitle}
          </h2>

          <div className="rounded-2xl border-2 border-[#064E3B]/20 bg-[#F6F9F7] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#064E3B] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4B6358]">
                  {t.bankAccountNumberLabel}
                </p>
                <p
                  dir="ltr"
                  className="font-mono text-lg sm:text-xl font-extrabold text-[#10231B] tabular-nums"
                >
                  {MCB_BANK_DETAILS.maskedLine}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFocusCommissionPay}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#047857] transition-colors"
            >
              <Wallet className="h-4 w-4" />
              <span>{t.commissionPayBtn}</span>
            </button>

            <p className="text-xs text-[#4B6358] leading-relaxed">
              {t.bankRechargeNote}
            </p>
          </div>

          {/* Upload Receipt Screenshot Form */}
          <form
            ref={rechargeFormRef}
            onSubmit={handleSubmitRecharge}
            className="space-y-4 pt-2 border-t border-[#F0F5F2]"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="recharge-amount"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.rechargeAmountLabel}
              </label>
              <input
                id="recharge-amount"
                type="number"
                min={100}
                max={50000}
                step={50}
                dir="ltr"
                value={rechargeAmount}
                onChange={(e) => setRechargeAmount(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2 text-sm font-bold text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[100, 300, 500, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRechargeAmount(String(preset))}
                  className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                    rechargeAmount === String(preset)
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#D4E6DA] bg-[#F6F9F7] text-[#10231B]'
                  }`}
                >
                  Rs. {preset}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="receipt-upload"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.uploadScreenshotLabel}
              </label>

              <label
                htmlFor="receipt-upload"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#B7D4C1] bg-[#FAFDFB] p-5 text-center hover:border-[#064E3B] transition-colors"
              >
                {receiptPreview ? (
                  <img
                    src={receiptPreview}
                    alt="Receipt preview"
                    className="max-h-56 rounded-xl object-contain border border-[#E1EBE4]"
                  />
                ) : (
                  <>
                    <ImagePlus className="h-8 w-8 text-[#064E3B]" />
                    <span className="text-xs sm:text-sm font-medium text-[#4B6358]">
                      {t.uploadScreenshotHint}
                    </span>
                  </>
                )}
                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptSelect}
                  className="sr-only"
                />
              </label>
            </div>

            {receiptError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {receiptError}
              </div>
            )}

            {rechargeSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#ECF7F1] px-4 py-3 text-sm font-bold text-[#064E3B]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
                <span>{t.rechargeSubmittedMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={rechargeSubmitting}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-6 py-3 text-base font-bold text-white shadow-sm hover:bg-[#008F4B] disabled:opacity-60 active:scale-[0.99] transition-all"
            >
              <Wallet className="h-5 w-5" />
              <span>{rechargeSubmitting ? '...' : t.submitRechargeBtn}</span>
            </button>
          </form>
        </section>

        {/* Recharge History */}
        {myRecharges.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#10231B] px-1">
              {t.rechargeHistoryTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {myRecharges.map((rec) => {
                const statusLabel =
                  rec.status === 'approved'
                    ? t.statusApproved
                    : rec.status === 'rejected'
                    ? t.statusRejected
                    : t.statusPending;
                const statusColor =
                  rec.status === 'approved'
                    ? 'text-[#059669]'
                    : rec.status === 'rejected'
                    ? 'text-red-700'
                    : 'text-[#064E3B]';

                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E1EBE4] bg-white p-4 shadow-sm"
                  >
                    <div className="space-y-0.5">
                      <p className="font-display text-base font-bold text-[#10231B] tabular-nums">
                        Rs. {rec.amount} · {MCB_BANK_DETAILS.bankName}
                      </p>
                      <p className="text-xs text-[#4B6358] tabular-nums">
                        {formatDate(rec.createdAtMs)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold whitespace-nowrap ${statusColor}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
        {sosEmergencyModal}
      </div>
    );
  }

  // Karigar Profile Tab
  if (activeTab === 'profile') {
    return (
      <div className="mx-auto max-w-2xl space-y-6 pb-8">
        {workerStatusAndSosBar}
        <div className="space-y-1 px-1">
          <h1 className="font-display text-2xl font-bold text-[#10231B]">
            {t.karigarProfileTab}
          </h1>
          <p className="text-sm text-[#4B6358]">
            {t.freeJobsRemainingLabel}: {karigarProfile.freeJobsRemaining} ·{' '}
            {t.walletBalanceLabel}: Rs. {karigarProfile.walletBalance}
          </p>
        </div>

        <section className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#10231B]">
                {t.languagePreference}
              </h2>
              <p className="text-xs text-[#4B6358]">English / اردو</p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-[#F2F6F4] p-1 border border-[#E1EBE4] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('ur')}
              className={`min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                lang === 'ur'
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              اردو
            </button>
          </div>
        </section>

        {/* Biometric Fingerprint Setup & Password Card */}
        <section className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
                <Fingerprint className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#10231B]">
                  {isBiometricEnrolledHere
                    ? t.biometricEnabledLabel
                    : t.biometricBannerTitle}
                </h2>
                <p className="text-xs text-[#4B6358]">
                  {t.biometricBannerDesc}
                </p>
              </div>
            </div>

            {isWebAuthnSupported() && (
              <button
                type="button"
                disabled={biometricBusy}
                onClick={handleEnrollBiometric}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  isBiometricEnrolledHere
                    ? 'border border-[#00A859]/40 bg-[#ECF7F1] text-[#064E3B]'
                    : 'bg-[#00A859] text-white hover:bg-[#008F4B]'
                }`}
              >
                <Fingerprint className="h-4 w-4 shrink-0" />
                <span>
                  {biometricBusy
                    ? '...'
                    : isBiometricEnrolledHere
                    ? t.biometricEnabledLabel
                    : t.biometricEnableBtn}
                </span>
              </button>
            )}
          </div>

          {biometricError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 space-y-2"
            >
              <p>{biometricError}</p>
              {biometricIframeBlocked && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t.openFullTabBtn}</span>
                </a>
              )}
            </div>
          )}

          {!karigarProfile.hasPassword && (
            <form
              onSubmit={handleSetProfilePassword}
              className="border-t border-[#F0F5F2] pt-4 space-y-3"
            >
              <div>
                <p className="text-sm font-bold text-[#064E3B]">
                  {t.karigarLegacySetPassTitle}
                </p>
                <p className="text-xs text-[#4B6358]">
                  {t.karigarLegacySetPassDesc}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  dir="ltr"
                  minLength={4}
                  value={profilePassInput}
                  onChange={(e) => setProfilePassInput(e.target.value)}
                  placeholder={t.karigarPasswordLabel}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none text-start"
                />
                <input
                  type="password"
                  dir="ltr"
                  minLength={4}
                  value={profilePassConfirm}
                  onChange={(e) => setProfilePassConfirm(e.target.value)}
                  placeholder={t.karigarConfirmPasswordLabel}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none text-start"
                />
              </div>
              {profilePassError && (
                <p className="text-xs font-semibold text-red-700">
                  {profilePassError}
                </p>
              )}
              {profilePassSaved && (
                <p className="text-xs font-semibold text-[#059669]">
                  {t.profileSaved}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>{t.karigarSetPasswordBtn}</span>
              </button>
            </form>
          )}
        </section>

        <form
          onSubmit={handleRegisterOrUpdate}
          className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-3 border-b border-[#F0F5F2] pb-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#064E3B] text-white">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#10231B]">
                {karigarProfile.name}
              </p>
              <p className="text-xs text-[#4B6358]">
                {getTradesSummary(karigarProfile)} ·{' '}
                {getAreaLabel(karigarProfile.area)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="karigar-edit-name"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.fieldName}
              </label>
              <input
                id="karigar-edit-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="karigar-edit-mobile"
                className="block text-sm font-semibold text-[#10231B]"
              >
                {t.fieldMobile}
              </label>
              <input
                id="karigar-edit-mobile"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-[#10231B]">
              {t.karigarTradeLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {KARIGAR_TRADES.map((item) => {
                const checked = selectedTrades.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors select-none ${
                      checked
                        ? 'border-[#064E3B] bg-[#ECF7F1] text-[#064E3B]'
                        : 'border-[#D4E6DA] bg-[#FAFDFB] text-[#10231B] hover:border-[#059669]/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTrade(item.id)}
                      className="h-4 w-4 rounded border-[#B7D4C1] text-[#064E3B] accent-[#064E3B] shrink-0"
                    />
                    <span className="leading-snug">{item[lang]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="karigar-edit-exp"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.karigarExpLabel}
            </label>
            <select
              id="karigar-edit-exp"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
            >
              {KARIGAR_EXPERIENCE_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item[lang]}
                </option>
              ))}
            </select>
          </div>

          <MansehraLocationPicker
            lang={lang}
            mode="karigar"
            areaValue={area}
            onAreaChange={setArea}
            initialLat={lat}
            initialLng={lng}
            currentAddress={locationAddress}
            onLocationPicked={handleKarigarMapPicked}
          />

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#ECF7F1] px-4 py-3 text-sm font-medium text-[#064E3B]">
              <Check className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>{t.profileSaved}</span>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#064E3B] px-6 py-3 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60 transition-all"
            >
              {submitting ? '...' : t.karigarSavedBtn}
            </button>

            <button
              type="button"
              onClick={onSwitchToCustomer}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#D4E6DA] bg-white px-6 py-3 text-sm font-bold text-[#064E3B] hover:bg-[#F6F9F7] transition-all"
            >
              {t.goAsCustomerTest}
            </button>

            <button
              type="button"
              onClick={() => {
                onKarigarLogout();
                if (authUser) {
                  void logoutUser();
                }
              }}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#E1EBE4] bg-[#FAFDFB] px-6 py-2.5 text-xs font-semibold text-[#4B6358] hover:text-red-700 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.signOutBtn}</span>
            </button>
          </div>
        </form>
        {sosEmergencyModal}
      </div>
    );
  }

  // My Accepted Jobs Tab (Customer Number & Address UNLOCKED here!)
  if (activeTab === 'accepted') {
    return (
      <div className="mx-auto max-w-4xl space-y-6 pb-8">
        {workerStatusAndSosBar}
        <div className="space-y-1 px-1">
          <h1 className="font-display text-2xl font-bold text-[#10231B]">
            {t.karigarMyJobs}
          </h1>
          <p className="text-sm text-[#4B6358]">
            {karigarProfile.name} · {t.freeJobsRemainingLabel}:{' '}
            {karigarProfile.freeJobsRemaining} · {t.walletBalanceLabel}: Rs.{' '}
            {karigarProfile.walletBalance}
          </p>
        </div>

        {acceptedToast && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-[#ECF7F1] px-4 py-3 text-sm font-semibold text-[#064E3B]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
            <span>{t.jobAcceptedToast}</span>
          </div>
        )}

        {myAcceptedBookings.length === 0 ? (
          <div className="rounded-3xl border border-[#E1EBE4] bg-white p-8 sm:p-12 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
              <Briefcase className="h-7 w-7" />
            </div>
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h2 className="font-display text-lg font-bold text-[#10231B]">
                {t.noAcceptedJobsTitle}
              </h2>
              <p className="text-sm text-[#4B6358] leading-relaxed">
                {t.noAcceptedJobsDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeTab('jobs')}
              className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#064E3B] px-6 py-3 text-sm font-bold text-white hover:bg-[#047857] transition-all"
            >
              {t.browseAvailableJobs}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myAcceptedBookings.map((job) => {
              const contact = contactsMap[job.id];
              const isCompleted = job.status === 'completed';
              const cleanTel =
                contact?.mobileNumber.replace(/[\s-]/g, '') || '';
              const waCustomerUrl = cleanTel
                ? `https://wa.me/${
                    cleanTel.startsWith('0')
                      ? '92' + cleanTel.slice(1)
                      : cleanTel
                  }`
                : '#';

              return (
                <article
                  key={job.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E1EBE4] bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        {job.isUrgent && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                            <Zap className="h-3 w-3" />
                            <span>{t.urgentBadge}</span>
                          </span>
                        )}
                        <h2 className="font-display text-lg font-bold text-[#10231B]">
                          {lang === 'ur' ? job.serviceNameUr : job.serviceNameEn}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#4B6358]">
                          <span className="tabular-nums">
                            {formatDate(job.createdAtMs)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#064E3B] tabular-nums">
                            {job.serviceIds && job.serviceIds.length > 1
                              ? `${t.totalPriceLabel}: Rs. ${job.visitFee}`
                              : lang === 'ur'
                              ? `وزٹ ${job.visitFee} روپے`
                              : `Visit Rs. ${job.visitFee}`}
                          </span>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap shrink-0">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {isCompleted ? t.statusCompleted : t.jobAcceptedTag}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-[#F0F5F2] pt-3 space-y-2 text-sm text-[#10231B]">
                      {(job.scheduledDate || job.scheduledTime) && (
                        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#064E3B] bg-[#ECF7F1]/60 rounded-xl px-3 py-1.5 border border-[#D4E6DA]">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-3.5 w-3.5 text-[#059669]" />
                            {job.scheduledDate || '—'}
                          </span>
                          {job.scheduledTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                              <Clock className="h-3.5 w-3.5 text-[#059669]" />
                              {job.scheduledTime}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs font-bold text-[#059669] flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>{t.customerContactUnlocked}</span>
                      </p>

                      {contact ? (
                        <div className="rounded-xl bg-[#ECF7F1]/70 border border-[#D4E6DA] p-3 space-y-1">
                          <p className="font-bold text-[#10231B]">
                            {contact.customerName}
                          </p>
                          <p
                            dir="ltr"
                            className="text-sm font-bold text-[#064E3B] tabular-nums"
                          >
                            {contact.mobileNumber}
                          </p>
                          <p className="flex items-start gap-1.5 text-xs text-[#10231B]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#059669]" />
                            <span>
                              {getAreaLabel(job.area)} — {contact.address}
                            </span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#4B6358]">
                          Loading contact...
                        </p>
                      )}

                      <p className="text-xs sm:text-sm text-[#10231B] bg-[#F6F9F7] rounded-xl px-3 py-2 border border-[#E9F1EC]">
                        {job.issue}
                      </p>

                      {job.issuePhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto(job.issuePhotoUrl || null)}
                          className="block w-full overflow-hidden rounded-xl border border-[#E1EBE4] bg-[#FAFDFB] hover:border-[#064E3B] transition-colors"
                        >
                          <img
                            src={job.issuePhotoUrl}
                            alt="Reported customer issue"
                            className="h-40 w-full object-cover"
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {contact && (
                    <div
                      className={`grid gap-2.5 pt-2 border-t border-[#F0F5F2] ${
                        job.lat !== undefined && job.lng !== undefined
                          ? 'grid-cols-3'
                          : 'grid-cols-2'
                      }`}
                    >
                      <a
                        href={`tel:${cleanTel}`}
                        className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-3 py-2 text-xs font-bold text-white hover:bg-[#047857] transition-colors whitespace-nowrap"
                      >
                        <Phone className="h-4 w-4 shrink-0" />
                        <span>{t.callCustomer}</span>
                      </a>

                      <a
                        href={waCustomerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#00A859] px-3 py-2 text-xs font-bold text-white hover:bg-[#008F4B] transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" />
                        <span>WhatsApp</span>
                      </a>

                      {job.lat !== undefined && job.lng !== undefined && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-xs font-bold text-[#064E3B] hover:bg-[#ECF7F1] transition-colors whitespace-nowrap"
                        >
                          <Navigation className="h-4 w-4 shrink-0" />
                          <span>{t.mapOpenDirections}</span>
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {sosEmergencyModal}
      </div>
    );
  }

  const isCommissionLocked =
    karigarProfile.freeJobsRemaining === 0 &&
    karigarProfile.walletBalance < JOB_COMMISSION_RS;

  // Available Jobs Dashboard (Default Karigar Tab)
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      {workerStatusAndSosBar}

      {/* Biometric Fingerprint Enrollment Prompt Banner (if not enrolled on this device yet) */}
      {!isBiometricEnrolledHere && isWebAuthnSupported() && (
        <section className="rounded-2xl border border-[#00A859]/30 bg-[#ECF7F1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00A859] text-white">
              <Fingerprint className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-[#064E3B]">
                {t.biometricBannerTitle}
              </p>
              <p className="text-xs text-[#4B6358]">{t.biometricBannerDesc}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={biometricBusy}
            onClick={handleEnrollBiometric}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-60 whitespace-nowrap"
          >
            <Fingerprint className="h-4 w-4" />
            <span>{biometricBusy ? '...' : t.biometricEnableBtn}</span>
          </button>
        </section>
      )}

      {biometricError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 space-y-2"
        >
          <p>{biometricError}</p>
          {biometricIframeBlocked && typeof window !== 'undefined' && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t.openFullTabBtn}</span>
            </a>
          )}
        </div>
      )}

      {/* Dark Green Karigar Status Header */}
      <section className="rounded-3xl bg-[#064E3B] text-white p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-emerald-200">
              {t.brand} · {t.karigarAvailableJobs}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {karigarProfile.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-emerald-100/90">
              <span>{getTradesSummary(karigarProfile)}</span>
              <span aria-hidden="true">·</span>
              <span>{getExperienceLabel(karigarProfile.experience)}</span>
              <span aria-hidden="true">·</span>
              <span>{getAreaLabel(karigarProfile.area)}</span>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-white/10 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setJobFilter('all')}
              className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                jobFilter === 'all'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              {t.karigarFilterAll}
            </button>
            <button
              type="button"
              onClick={() => setJobFilter('my-trade')}
              className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                jobFilter === 'my-trade'
                  ? 'bg-white text-[#064E3B] shadow-sm'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              {t.karigarFilterMyTrade}
            </button>
          </div>
        </div>

        {/* Free Jobs Baqi + Wallet Balance Strip */}
        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/15">
          <div className="rounded-2xl bg-white/10 px-4 py-3">
            <p className="text-[11px] font-medium text-emerald-200">
              {t.freeJobsRemainingLabel}
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-white tabular-nums">
              {t.freeJobsRemainingLabel}: {karigarProfile.freeJobsRemaining}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onChangeTab('wallet')}
            className="rounded-2xl bg-white/10 px-4 py-3 text-start hover:bg-white/15 transition-colors"
          >
            <p className="text-[11px] font-medium text-emerald-200">
              {t.walletBalanceLabel}
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-white tabular-nums">
              Rs. {karigarProfile.walletBalance}
            </p>
          </button>
        </div>
      </section>

      {/* Admin Warning Notice Banner */}
      {karigarProfile.warningCount > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
          <div className="space-y-0.5 text-xs sm:text-sm">
            <p className="font-bold">
              {t.warningBannerTitle} ({karigarProfile.warningCount})
            </p>
            {karigarProfile.lastWarningNote && (
              <p className="text-amber-900">{karigarProfile.lastWarningNote}</p>
            )}
          </div>
        </div>
      )}

      {/* Commission Lock Banner */}
      {isCommissionLocked && (
        <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <Lock className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-extrabold text-red-900">
                {t.commissionLockTitle}
              </h2>
              <p className="text-xs sm:text-sm text-red-800">
                {t.commissionLockDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeTab('wallet')}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#047857] transition-colors whitespace-nowrap"
          >
            <Wallet className="h-4 w-4" />
            <span>{t.payCommissionBtn}</span>
          </button>
        </div>
      )}

      {!karigarProfile.isOnline ? (
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-8 sm:p-12 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Power className="h-8 w-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-xl font-bold text-[#10231B]">
              {t.workerOfflineTitle}
            </h2>
            <p className="text-sm text-[#4B6358] leading-relaxed">
              {t.workerOfflineDesc}
            </p>
          </div>
          <button
            type="button"
            disabled={togglingOnline}
            onClick={handleToggleOnline}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008F4B] disabled:opacity-60 transition-all"
          >
            <Power className="h-4 w-4" />
            <span>{togglingOnline ? '...' : t.workerGoOnlineBtn}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Area Prioritization & Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E1EBE4] bg-white p-3.5 shadow-sm">
            <button
              type="button"
              onClick={() => setAreaFilter('all')}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                areaFilter === 'all'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-[#F6F9F7] text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              {t.karigarFilterAllAreas}
            </button>

            <button
              type="button"
              onClick={() => setAreaFilter('my-area')}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                areaFilter === 'my-area'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-[#F6F9F7] text-[#4B6358] hover:text-[#10231B]'
              }`}
            >
              {t.karigarFilterMyArea} ({getAreaLabel(karigarProfile.area)})
            </button>
          </div>

          {hasKarigarCoords && filteredOpenJobs.length > 0 && (
            <div className="flex items-center gap-2 px-1 text-xs font-semibold text-[#064E3B]">
              <Navigation className="h-3.5 w-3.5 text-[#00A859] shrink-0" />
              <span>{t.mapSortedByNearest}</span>
            </div>
          )}

          {filteredOpenJobs.length === 0 ? (
            <div className="rounded-3xl border border-[#E1EBE4] bg-white p-8 sm:p-12 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
                <Briefcase className="h-7 w-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display text-lg font-bold text-[#10231B]">
                  {t.noJobsTitle}
                </h2>
                <p className="text-sm text-[#4B6358] leading-relaxed">
                  {t.noJobsDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {(jobFilter !== 'all' || areaFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setJobFilter('all');
                      setAreaFilter('all');
                    }}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#D4E6DA] bg-white px-5 py-2.5 text-sm font-semibold text-[#064E3B] hover:bg-[#F6F9F7] transition-colors"
                  >
                    {t.karigarFilterAllAreas}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSwitchToCustomer}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#00A859] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008F4B] transition-all"
                >
                  {t.goAsCustomerTest}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOpenJobs.map((job, idx) => {
            const isFree = karigarProfile.freeJobsRemaining > 0;
            const isMyArea = areasMatch(job.area, karigarProfile.area);
            const distKm =
              hasKarigarCoords &&
              karigarProfile.lat !== undefined &&
              karigarProfile.lng !== undefined &&
              job.lat !== undefined &&
              job.lng !== undefined
                ? haversineKm(
                    karigarProfile.lat,
                    karigarProfile.lng,
                    job.lat,
                    job.lng
                  )
                : null;
            const isClosest = idx === 0 && distKm !== null;

            const order = job.dispatchOrder || [];
            const myRank = order.indexOf(karigarProfile.uid);
            const elapsed = Math.max(0, nowMs - job.createdAtMs);
            const wave = Math.floor(elapsed / DISPATCH_INTERVAL_MS);
            const showCascadeCountdown =
              order.length > 1 &&
              myRank !== -1 &&
              myRank === wave &&
              wave + 1 < order.length;
            const remainingWaveMs =
              DISPATCH_INTERVAL_MS - (elapsed % DISPATCH_INTERVAL_MS);

            return (
              <article
                key={job.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm space-y-4 ${
                  isCommissionLocked
                    ? 'border-red-200'
                    : job.isUrgent
                    ? 'border-red-500 ring-1 ring-red-200'
                    : isClosest || isMyArea
                    ? 'border-[#059669]/50'
                    : 'border-[#E1EBE4]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      {job.isUrgent && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white uppercase">
                          <Zap className="h-3 w-3" />
                          <span>{t.urgentBadge}</span>
                        </span>
                      )}
                      <h2 className="font-display text-lg font-bold text-[#10231B]">
                        {lang === 'ur' ? job.serviceNameUr : job.serviceNameEn}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#4B6358]">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-[#059669]" />
                          {formatDate(job.createdAtMs)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#064E3B]">
                          {isFree ? t.jobCostFree : t.jobCostPaid}
                        </span>
                      </div>
                    </div>

                    {!isCommissionLocked && (
                      <span className="font-display text-sm font-bold text-[#064E3B] tabular-nums whitespace-nowrap shrink-0">
                        {job.serviceIds && job.serviceIds.length > 1
                          ? `${t.totalPriceLabel}: Rs. ${job.visitFee}`
                          : lang === 'ur'
                          ? `وزٹ ${job.visitFee} روپے`
                          : `Visit Rs. ${job.visitFee}`}
                      </span>
                    )}
                  </div>

                  {showCascadeCountdown && (
                    <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-900">
                      <span>{t.dispatchCountdownPrefix}</span>
                      <span dir="ltr" className="font-mono font-bold tabular-nums">
                        {formatCascadeTimer(remainingWaveMs)}
                      </span>
                    </div>
                  )}

                  {isCommissionLocked ? (
                    /* Commission Lock Gate: Request details CANNOT be opened until Rs. 100 Commission is recharged */
                    <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-center space-y-3">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-700">
                        <Lock className="h-5 w-5" />
                      </div>
                      <p className="font-display text-sm font-extrabold text-red-900">
                        {t.commissionLockTitle}
                      </p>
                      <p
                        dir="ltr"
                        className="font-mono text-xs font-bold text-[#10231B] bg-white rounded-lg border border-[#D4E6DA] px-3 py-1.5 inline-block"
                      >
                        {MCB_BANK_DETAILS.maskedLine}
                      </p>
                      <button
                        type="button"
                        onClick={() => onChangeTab('wallet')}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] transition-colors"
                      >
                        <Wallet className="h-4 w-4" />
                        <span>{t.payCommissionBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="border-t border-[#F0F5F2] pt-3 space-y-2 text-sm text-[#10231B]">
                      {(job.scheduledDate || job.scheduledTime) && (
                        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#064E3B] bg-[#ECF7F1]/60 rounded-xl px-3 py-1.5 border border-[#D4E6DA]">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-3.5 w-3.5 text-[#059669]" />
                            {job.scheduledDate || '—'}
                          </span>
                          {job.scheduledTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                              <Clock className="h-3.5 w-3.5 text-[#059669]" />
                              {job.scheduledTime}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[#064E3B]">
                        <MapPin className="h-4 w-4 shrink-0 text-[#059669]" />
                        <span>{getAreaLabel(job.area)}</span>
                        {distKm !== null && (
                          <>
                            <span aria-hidden="true" className="text-[#4B6358]">
                              ·
                            </span>
                            <span className="text-xs font-bold text-[#064E3B] tabular-nums">
                              {formatDistanceLabel(distKm, lang)}
                            </span>
                          </>
                        )}
                        {isClosest ? (
                          <>
                            <span aria-hidden="true" className="text-[#4B6358]">
                              ·
                            </span>
                            <span className="text-xs font-extrabold text-[#00A859]">
                              {t.mapNearestBadge}
                            </span>
                          </>
                        ) : (
                          isMyArea && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#4B6358]"
                              >
                                ·
                              </span>
                              <span className="text-xs font-bold text-[#059669]">
                                {t.karigarMyAreaBadge}
                              </span>
                            </>
                          )
                        )}
                      </p>

                      <p className="text-xs sm:text-sm text-[#10231B] bg-[#F6F9F7] rounded-xl px-3 py-2 border border-[#E9F1EC]">
                        {job.issue}
                      </p>

                      {job.issuePhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto(job.issuePhotoUrl || null)}
                          className="block w-full overflow-hidden rounded-xl border border-[#E1EBE4] bg-[#FAFDFB] hover:border-[#064E3B] transition-colors"
                        >
                          <img
                            src={job.issuePhotoUrl}
                            alt="Customer issue"
                            className="h-40 w-full object-cover"
                          />
                        </button>
                      )}

                      <p className="flex items-center gap-1.5 text-xs text-[#4B6358]">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.hiddenContactHint}</span>
                      </p>
                    </div>
                  )}
                </div>

                {!isCommissionLocked && (
                  <button
                    type="button"
                    disabled={acceptingId === job.id}
                    onClick={() => handleAcceptJob(job)}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008F4B] disabled:opacity-60 active:scale-[0.99] transition-all"
                  >
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <span>
                      {acceptingId === job.id ? '...' : t.acceptJobBtn}
                    </span>
                  </button>
                )}
              </article>
            );
          })}
          </div>
          )}
        </>
      )}

      {/* Lightbox for Customer Issue Photo */}
      {zoomPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="relative max-w-lg w-full rounded-3xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomPhoto(null)}
              aria-label="Close"
              className="absolute end-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#10231B] shadow-md"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomPhoto}
              alt="Customer issue enlarged"
              className="max-h-[80vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}

      {sosEmergencyModal}
    </div>
  );
}
