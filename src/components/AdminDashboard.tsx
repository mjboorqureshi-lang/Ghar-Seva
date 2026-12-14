import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Phone,
  Receipt,
  ShieldAlert,
  Siren,
  Star,
  UserX,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  COPY,
  findMansehraArea,
  MCB_BANK_DETAILS,
  SERVICES,
} from '../data/services';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminTabId,
  BookingContact,
  BookingRecord,
  ComplaintRecord,
  FeedbackRecord,
  KarigarProfile,
  Language,
  RechargeRequest,
  SosAlertRecord,
} from '../types';

interface AdminDashboardProps {
  lang: Language;
  onExitAdmin: () => void;
}

export function AdminDashboard({ lang, onExitAdmin }: AdminDashboardProps) {
  const t = COPY[lang];
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTabId>('overview');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [karigars, setKarigars] = useState<KarigarProfile[]>([]);
  const [recharges, setRecharges] = useState<RechargeRequest[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [sosAlerts, setSosAlerts] = useState<SosAlertRecord[]>([]);
  const [contactsMap, setContactsMap] = useState<Record<string, BookingContact>>(
    {}
  );
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [zoomReceipt, setZoomReceipt] = useState<string | null>(null);

  // Worker Moderation Modals (no window.prompt / window.confirm)
  const [warningTarget, setWarningTarget] = useState<KarigarProfile | null>(
    null
  );
  const [warningNote, setWarningNote] = useState('');
  const [removeTarget, setRemoveTarget] = useState<KarigarProfile | null>(null);

  const isAdminVerified = Boolean(adminToken);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) throw new Error('Status check failed');
        const data = (await res.json()) as { configured?: boolean };
        if (active) {
          setPinConfigured(Boolean(data.configured));
        }
      } catch {
        if (active) {
          setPinConfigured(true);
        }
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAdminVerified) return;

    const bookingsQuery = query(
      collection(db, 'bookings'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubBookings = onSnapshot(
      bookingsQuery,
      (snap) => {
        const rows: BookingRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const parsedServiceIds = Array.isArray(data.serviceIds)
            ? data.serviceIds.filter(
                (x): x is BookingRecord['serviceId'] => typeof x === 'string'
              )
            : undefined;
          return {
            id: d.id,
            customerUid: String(data.customerUid || ''),
            serviceId: data.serviceId,
            serviceIds:
              parsedServiceIds && parsedServiceIds.length > 0
                ? parsedServiceIds
                : [data.serviceId],
            serviceNameEn: String(data.serviceNameEn || ''),
            serviceNameUr: String(data.serviceNameUr || ''),
            visitFee: Number(data.visitFee || 0),
            area: String(data.area || ''),
            lat: typeof data.lat === 'number' ? data.lat : undefined,
            lng: typeof data.lng === 'number' ? data.lng : undefined,
            issue: String(data.issue || ''),
            issuePhotoUrl:
              typeof data.issuePhotoUrl === 'string'
                ? data.issuePhotoUrl
                : undefined,
            scheduledDate:
              typeof data.scheduledDate === 'string'
                ? data.scheduledDate
                : undefined,
            scheduledTime:
              typeof data.scheduledTime === 'string'
                ? data.scheduledTime
                : undefined,
            isUrgent: Boolean(data.isUrgent),
            status: data.status || 'open',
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
            feedbackSubmitted: Boolean(data.feedbackSubmitted),
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
            updatedAtMs: data.updatedAt?.toMillis?.() || Date.now(),
          };
        });
        setBookings(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );

    const karigarsQuery = query(
      collection(db, 'karigars'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubKarigars = onSnapshot(
      karigarsQuery,
      (snap) => {
        const rows: KarigarProfile[] = snap.docs.map((d) => {
          const data = d.data();
          const statusVal =
            data.accountStatus === 'blocked' || data.accountStatus === 'removed'
              ? data.accountStatus
              : 'active';
          const parsedTrades = Array.isArray(data.trades)
            ? data.trades.filter(
                (x): x is KarigarProfile['trade'] => typeof x === 'string'
              )
            : undefined;
          return {
            uid: d.id,
            name: String(data.name || ''),
            mobileNumber: String(data.mobileNumber || ''),
            trade: data.trade,
            trades:
              parsedTrades && parsedTrades.length > 0
                ? parsedTrades
                : [data.trade],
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
          };
        });
        setKarigars(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'karigars')
    );

    const rechargesQuery = query(
      collection(db, 'recharges'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubRecharges = onSnapshot(
      rechargesQuery,
      (snap) => {
        const rows: RechargeRequest[] = snap.docs.map((d) => {
          const data = d.data();
          const methodVal =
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
            method: methodVal,
            amount: Number(data.amount || 0),
            receiptImageUrl: String(data.receiptImageUrl || ''),
            status: data.status || 'pending',
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setRecharges(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'recharges')
    );

    const feedbackQuery = query(
      collection(db, 'feedback'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubFeedback = onSnapshot(
      feedbackQuery,
      (snap) => {
        const rows: FeedbackRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const behaviorVal =
            data.workerBehavior === 'good' ||
            data.workerBehavior === 'average' ||
            data.workerBehavior === 'poor'
              ? data.workerBehavior
              : 'excellent';
          return {
            id: d.id,
            bookingId: String(data.bookingId || ''),
            customerUid: String(data.customerUid || ''),
            customerName: String(data.customerName || ''),
            serviceNameEn: String(data.serviceNameEn || ''),
            serviceNameUr: String(data.serviceNameUr || ''),
            karigarUid: data.karigarUid ? String(data.karigarUid) : undefined,
            karigarName: String(data.karigarName || ''),
            workCompleted: Boolean(data.workCompleted),
            rating: Number(data.rating || 5),
            workerBehavior: behaviorVal,
            comment: String(data.comment || ''),
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setFeedbackList(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'feedback')
    );

    const complaintsQuery = query(
      collection(db, 'complaints'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubComplaints = onSnapshot(
      complaintsQuery,
      (snap) => {
        const rows: ComplaintRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            customerUid: String(data.customerUid || ''),
            customerName: String(data.customerName || ''),
            customerMobile: String(data.customerMobile || ''),
            bookingId: data.bookingId ? String(data.bookingId) : undefined,
            karigarUid: data.karigarUid ? String(data.karigarUid) : undefined,
            karigarName: String(data.karigarName || ''),
            details: String(data.details || ''),
            status: data.status === 'reviewed' ? 'reviewed' : 'open',
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setComplaints(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const sosQuery = query(
      collection(db, 'sosAlerts'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubSos = onSnapshot(
      sosQuery,
      (snap) => {
        const rows: SosAlertRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            karigarUid: String(data.karigarUid || ''),
            karigarName: String(data.karigarName || ''),
            karigarMobile: String(data.karigarMobile || ''),
            area: String(data.area || ''),
            lat: Number(data.lat || 34.3333),
            lng: Number(data.lng || 73.2),
            locationAddress:
              typeof data.locationAddress === 'string'
                ? data.locationAddress
                : undefined,
            bookingId: data.bookingId ? String(data.bookingId) : undefined,
            note: typeof data.note === 'string' ? data.note : undefined,
            status: data.status === 'resolved' ? 'resolved' : 'active',
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setSosAlerts(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sosAlerts')
    );

    return () => {
      unsubBookings();
      unsubKarigars();
      unsubRecharges();
      unsubFeedback();
      unsubComplaints();
      unsubSos();
    };
  }, [isAdminVerified]);

  useEffect(() => {
    if (!isAdminVerified || bookings.length === 0) return;

    let cancelled = false;
    const loadContacts = async () => {
      for (const b of bookings.slice(0, 30)) {
        if (contactsMap[b.id]) continue;
        try {
          const snap = await getDoc(
            doc(db, 'bookings', b.id, 'private', 'contact')
          );
          if (snap.exists() && !cancelled) {
            setContactsMap((prev) => ({
              ...prev,
              [b.id]: snap.data() as BookingContact,
            }));
          }
        } catch {
          // Skip transient read error
        }
      }
    };

    void loadContacts();
    return () => {
      cancelled = true;
    };
  }, [isAdminVerified, bookings, contactsMap]);

  const submitPin = async (pinValue: string) => {
    if (!/^\d{4}$/.test(pinValue) || signingIn) return;
    setAuthError('');
    setSigningIn(true);
    try {
      const endpoint =
        pinConfigured === false ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinValue }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || t.adminWrongAccount);
        setPinInput('');
        if (res.status === 409) {
          setPinConfigured(true);
        }
        return;
      }
      setPinConfigured(true);
      setAdminToken(data.token);
      setPinInput('');
    } catch {
      setAuthError(t.adminWrongAccount);
    } finally {
      setSigningIn(false);
    }
  };

  const handlePinChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 4);
    setPinInput(digitsOnly);
    setAuthError('');
    if (digitsOnly.length === 4 && pinConfigured !== false) {
      void submitPin(digitsOnly);
    }
  };

  const handlePinFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.length !== 4) {
      setAuthError(t.adminWrongAccount);
      return;
    }
    void submitPin(pinInput);
  };

  const handleApproveRecharge = async (rec: RechargeRequest) => {
    setProcessingId(rec.id);
    try {
      const batch = writeBatch(db);
      const rechargeRef = doc(db, 'recharges', rec.id);
      const karigarRef = doc(db, 'karigars', rec.karigarUid);
      const now = serverTimestamp();

      batch.update(rechargeRef, {
        status: 'approved',
        updatedAt: now,
      });

      batch.update(karigarRef, {
        walletBalance: increment(rec.amount),
        updatedAt: now,
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `recharges/${rec.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectRecharge = async (rec: RechargeRequest) => {
    setProcessingId(rec.id);
    try {
      await updateDoc(doc(db, 'recharges', rec.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `recharges/${rec.id}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleSendWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warningTarget) return;
    setProcessingId(warningTarget.uid);
    const cleanNote =
      warningNote.trim() ||
      (lang === 'ur'
        ? 'کسٹمر شکایت یا سروس کے معیار پر ایڈمن وارننگ'
        : 'Admin warning regarding service quality or customer complaint.');
    try {
      await updateDoc(doc(db, 'karigars', warningTarget.uid), {
        warningCount: increment(1),
        lastWarningNote: cleanNote.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      setWarningTarget(null);
      setWarningNote('');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `karigars/${warningTarget.uid}`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleBlock = async (k: KarigarProfile) => {
    if (k.accountStatus === 'removed') return;
    setProcessingId(k.uid);
    const nextStatus = k.accountStatus === 'blocked' ? 'active' : 'blocked';
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      batch.update(doc(db, 'karigars', k.uid), {
        accountStatus: nextStatus,
        updatedAt: now,
      });
      batch.set(
        doc(db, 'karigarDirectory', k.uid),
        {
          uid: k.uid,
          trade: k.trade,
          trades: k.trades && k.trades.length > 0 ? k.trades : [k.trade],
          area: k.area,
          lat: k.lat ?? 34.3333,
          lng: k.lng ?? 73.2,
          status: nextStatus,
          updatedAt: now,
        },
        { merge: true }
      );
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `karigars/${k.uid}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmRemoveWorker = async () => {
    if (!removeTarget) return;
    setProcessingId(removeTarget.uid);
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      batch.update(doc(db, 'karigars', removeTarget.uid), {
        accountStatus: 'removed',
        updatedAt: now,
      });
      batch.set(
        doc(db, 'karigarDirectory', removeTarget.uid),
        {
          uid: removeTarget.uid,
          trade: removeTarget.trade,
          trades:
            removeTarget.trades && removeTarget.trades.length > 0
              ? removeTarget.trades
              : [removeTarget.trade],
          area: removeTarget.area,
          lat: removeTarget.lat ?? 34.3333,
          lng: removeTarget.lng ?? 73.2,
          status: 'removed',
          updatedAt: now,
        },
        { merge: true }
      );
      batch.set(doc(db, 'removedNumbers', removeTarget.mobileNumber), {
        mobileNumber: removeTarget.mobileNumber,
        karigarUid: removeTarget.uid,
        removedAt: now,
      });
      await batch.commit();
      setRemoveTarget(null);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `karigars/${removeTarget.uid}`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkComplaintReviewed = async (complaintId: string) => {
    setProcessingId(complaintId);
    try {
      await updateDoc(doc(db, 'complaints', complaintId), {
        status: 'reviewed',
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `complaints/${complaintId}`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleResolveSosAlert = async (alertId: string) => {
    setProcessingId(alertId);
    try {
      await updateDoc(doc(db, 'sosAlerts', alertId), {
        status: 'resolved',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sosAlerts/${alertId}`);
    } finally {
      setProcessingId(null);
    }
  };

  const todaysBookingsCount = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startMs = startOfToday.getTime();
    return bookings.filter((b) => b.createdAtMs >= startMs).length;
  }, [bookings]);

  const totalCommission = useMemo(() => {
    return bookings.reduce((sum, b) => sum + (b.commissionCharged || 0), 0);
  }, [bookings]);

  const pendingRecharges = useMemo(() => {
    return recharges.filter((r) => r.status === 'pending');
  }, [recharges]);

  const openComplaintsCount = useMemo(() => {
    return complaints.filter((c) => c.status === 'open').length;
  }, [complaints]);

  const activeSosAlerts = useMemo(() => {
    return sosAlerts.filter((s) => s.status === 'active');
  }, [sosAlerts]);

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

  if (!isAdminVerified) {
    const isSetupMode = pinConfigured === false;
    return (
      <div className="mx-auto max-w-md py-6 space-y-5">
        <form
          onSubmit={handlePinFormSubmit}
          className="rounded-3xl border border-[#E1EBE4] bg-white p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#064E3B] text-white">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#10231B]">
                {isSetupMode ? t.adminPinSetupTitle : t.adminPinLoginTitle}
              </h1>
              <p className="text-xs text-[#4B6358]">
                {isSetupMode ? t.adminPinSetupDesc : t.adminPinLoginDesc}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="admin-pin-input" className="sr-only">
              {t.adminPinPlaceholder}
            </label>
            <input
              id="admin-pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoFocus
              dir="ltr"
              value={pinInput}
              onChange={(e) => handlePinChange(e.target.value)}
              placeholder="• • • •"
              className="w-full min-h-[56px] rounded-2xl border-2 border-[#D4E6DA] bg-[#FAFDFB] px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-[0.55em] text-[#10231B] placeholder:text-[#4B6358]/40 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
            />
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={signingIn || pinConfigured === null || pinInput.length !== 4}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#064E3B] px-5 py-3 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60 transition-colors"
          >
            <Lock className="h-4 w-4" />
            <span>
              {signingIn
                ? '...'
                : isSetupMode
                ? t.adminPinSetBtn
                : t.adminPinSubmitBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={onExitAdmin}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#D4E6DA] text-xs font-semibold text-[#4B6358] hover:text-[#10231B] transition-colors"
          >
            {t.switchRole}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Dark Green Admin Header (No personal phone numbers or unmasked bank account) */}
      <section className="rounded-3xl bg-[#064E3B] text-white p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-200">
            {t.brandMansehra} · {MCB_BANK_DETAILS.maskedLine}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {t.adminTitle}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90">{t.adminSub}</p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onExitAdmin}
            className="min-h-[42px] rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25 transition-colors whitespace-nowrap"
          >
            {t.switchRole}
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              setPinInput('');
            }}
            aria-label={t.signOutBtn}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* LIVE SOS EMERGENCY BANNER (Always at top when active alerts exist) */}
      {activeSosAlerts.length > 0 && (
        <section
          aria-live="assertive"
          className="rounded-3xl border-2 border-red-500 bg-red-600 text-white p-5 shadow-lg space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Siren className="h-6 w-6 animate-pulse shrink-0" />
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide">
                {t.adminSosBannerTitle} ({activeSosAlerts.length})
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeSosAlerts.map((sos) => {
              const cleanTel = sos.karigarMobile.replace(/[\s-]/g, '');
              const waUrl = `https://wa.me/${
                cleanTel.startsWith('0') ? '92' + cleanTel.slice(1) : cleanTel
              }`;
              return (
                <article
                  key={sos.id}
                  className="rounded-2xl bg-white text-[#10231B] p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-extrabold text-red-800">
                        {sos.karigarName}
                      </p>
                      <p
                        dir="ltr"
                        className="text-xs font-bold text-[#064E3B] tabular-nums"
                      >
                        {sos.karigarMobile}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-red-700 tabular-nums">
                      {formatDate(sos.createdAtMs)}
                    </span>
                  </div>

                  <p className="flex items-start gap-1.5 text-xs text-[#4B6358]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-600" />
                    <span>
                      {findMansehraArea(sos.area)?.[lang] || sos.area}
                      {sos.locationAddress ? ` — ${sos.locationAddress}` : ''}
                    </span>
                  </p>

                  {sos.note && (
                    <p className="text-xs font-semibold text-red-900 bg-red-50 rounded-xl px-3 py-2 border border-red-100">
                      {sos.note}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://www.google.com/maps?q=${sos.lat},${sos.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{t.adminSosOpenMap}</span>
                    </a>
                    <a
                      href={`tel:${cleanTel}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Call</span>
                    </a>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#00A859] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#008F4B]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      disabled={processingId === sos.id}
                      onClick={() => handleResolveSosAlert(sos.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-[#ECF7F1] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t.adminSosResolveBtn}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl border border-[#E1EBE4] bg-white p-4 sm:p-5 shadow-sm">
          <p className="text-xs font-medium text-[#4B6358]">
            {t.adminTodaysBookings}
          </p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#10231B] tabular-nums">
            {todaysBookingsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1EBE4] bg-white p-4 sm:p-5 shadow-sm">
          <p className="text-xs font-medium text-[#4B6358]">
            {t.adminTotalCommission}
          </p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#064E3B] tabular-nums">
            Rs. {totalCommission}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1EBE4] bg-white p-4 sm:p-5 shadow-sm">
          <p className="text-xs font-medium text-[#4B6358]">
            {t.adminTotalKarigars}
          </p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#10231B] tabular-nums">
            {karigars.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1EBE4] bg-white p-4 sm:p-5 shadow-sm">
          <p className="text-xs font-medium text-[#4B6358]">
            {t.adminPendingRecharges}
          </p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#00A859] tabular-nums">
            {pendingRecharges.length}
          </p>
        </div>
      </div>

      {/* Admin Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-white p-1.5 border border-[#E1EBE4] shadow-sm">
        {(
          [
            { id: 'overview', label: t.adminOverviewTab },
            {
              id: 'sos',
              label: `${t.adminSosTab} (${activeSosAlerts.length})`,
            },
            {
              id: 'recharges',
              label: `${t.adminRechargesTab} (${pendingRecharges.length})`,
            },
            {
              id: 'karigars',
              label: `${t.adminKarigarsTab} (${karigars.length})`,
            },
            {
              id: 'bookings',
              label: `${t.adminBookingsTab} (${bookings.length})`,
            },
            {
              id: 'feedback',
              label: `${t.adminFeedbackTab} (${feedbackList.length})`,
            },
            {
              id: 'complaints',
              label: `${t.adminComplaintsTab} (${openComplaintsCount})`,
            },
          ] as { id: AdminTabId; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
              tab === item.id
                ? item.id === 'sos' && activeSosAlerts.length > 0
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-[#064E3B] text-white shadow-sm'
                : item.id === 'sos' && activeSosAlerts.length > 0
                ? 'text-red-700 hover:bg-red-50'
                : 'text-[#4B6358] hover:text-[#10231B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SOS Alerts Log Section */}
      {(tab === 'overview' || tab === 'sos') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Siren className="h-5 w-5 text-red-600" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminSosTab}
            </h2>
          </div>

          {sosAlerts.length === 0 ? (
            <div className="rounded-2xl border border-[#E1EBE4] bg-white p-6 text-center text-sm text-[#4B6358]">
              {t.adminNoSosAlerts}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sosAlerts.map((sos) => {
                const cleanTel = sos.karigarMobile.replace(/[\s-]/g, '');
                return (
                  <article
                    key={sos.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm space-y-3 ${
                      sos.status === 'active'
                        ? 'border-red-400 ring-1 ring-red-200'
                        : 'border-[#E1EBE4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#10231B]">
                          {sos.karigarName}
                        </h3>
                        <p
                          dir="ltr"
                          className="text-xs font-semibold text-[#064E3B] tabular-nums"
                        >
                          {sos.karigarMobile} · {formatDate(sos.createdAtMs)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold uppercase ${
                          sos.status === 'active'
                            ? 'text-red-700'
                            : 'text-[#059669]'
                        }`}
                      >
                        {sos.status}
                      </span>
                    </div>

                    <p className="flex items-start gap-1.5 text-xs text-[#4B6358]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-600" />
                      <span>
                        {findMansehraArea(sos.area)?.[lang] || sos.area}
                        {sos.locationAddress ? ` — ${sos.locationAddress}` : ''}
                      </span>
                    </p>

                    {sos.note && (
                      <p className="text-xs text-[#10231B] bg-red-50/60 rounded-xl px-3 py-2 border border-red-100">
                        {sos.note}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`https://www.google.com/maps?q=${sos.lat},${sos.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t.adminSosOpenMap}</span>
                      </a>
                      <a
                        href={`tel:${cleanTel}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Call</span>
                      </a>
                      {sos.status === 'active' && (
                        <button
                          type="button"
                          disabled={processingId === sos.id}
                          onClick={() => handleResolveSosAlert(sos.id)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-[#ECF7F1] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t.adminSosResolveBtn}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Pending Recharges Section */}
      {(tab === 'overview' || tab === 'recharges') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <CreditCard className="h-5 w-5 text-[#064E3B]" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminPendingRecharges}
            </h2>
          </div>

          {pendingRecharges.length === 0 ? (
            <div className="rounded-2xl border border-[#E1EBE4] bg-white p-6 text-center text-sm text-[#4B6358]">
              {t.noPendingRecharges}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingRecharges.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-2xl border border-[#E1EBE4] bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#10231B]">
                        {rec.karigarName}
                      </h3>
                      <p
                        dir="ltr"
                        className="text-xs text-[#4B6358] tabular-nums"
                      >
                        {rec.karigarMobile}
                      </p>
                      <p className="mt-1 text-xs text-[#4B6358] tabular-nums">
                        {formatDate(rec.createdAtMs)}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-display text-xl font-extrabold text-[#064E3B] tabular-nums">
                        Rs. {rec.amount}
                      </p>
                      <p className="text-xs font-semibold text-[#4B6358]">
                        {rec.method === 'mcb-bank'
                          ? MCB_BANK_DETAILS.bankName
                          : rec.method}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setZoomReceipt(rec.receiptImageUrl)}
                    className="w-full overflow-hidden rounded-xl border border-[#E1EBE4] bg-[#F6F9F7] hover:border-[#064E3B] transition-colors"
                  >
                    <img
                      src={rec.receiptImageUrl}
                      alt={`Receipt from ${rec.karigarName}`}
                      className="h-44 w-full object-contain"
                    />
                  </button>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={processingId === rec.id}
                      onClick={() => handleApproveRecharge(rec)}
                      className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#00A859] px-4 py-2 text-sm font-bold text-white hover:bg-[#008F4B] disabled:opacity-60 transition-colors"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.approveBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={processingId === rec.id}
                      onClick={() => handleRejectRecharge(rec)}
                      className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-60 transition-colors"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{t.rejectBtn}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Karigars List with Warning Dein, Block Karein, App Se Nikal Dein */}
      {(tab === 'overview' || tab === 'karigars') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Users className="h-5 w-5 text-[#064E3B]" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminKarigarsTab}
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E1EBE4] bg-white shadow-sm">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-[#E1EBE4] bg-[#F6F9F7] text-xs font-bold text-[#4B6358]">
                <tr>
                  <th className="px-4 py-3 text-start">{t.fieldName}</th>
                  <th className="px-4 py-3 text-start">
                    {t.karigarTradeLabel}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.karigarAreaLabel}
                  </th>
                  <th className="px-4 py-3 text-end">
                    {t.freeJobsRemainingLabel}
                  </th>
                  <th className="px-4 py-3 text-end">{t.walletBalanceLabel}</th>
                  <th className="px-4 py-3 text-end">
                    {t.karigarJobsTakenLabel}
                  </th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5F2]">
                {karigars.map((k) => {
                  const isBlocked = k.accountStatus === 'blocked';
                  const isRemoved = k.accountStatus === 'removed';

                  return (
                    <tr key={k.uid} className="hover:bg-[#FAFDFB]">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span
                            title={k.isOnline ? 'Online' : 'Offline'}
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                              k.isOnline ? 'bg-[#00A859]' : 'bg-slate-400'
                            }`}
                          />
                          <p className="font-bold text-[#10231B]">{k.name}</p>
                          <span
                            className={`text-[10px] font-bold ${
                              k.isOnline ? 'text-[#059669]' : 'text-slate-500'
                            }`}
                          >
                            {k.isOnline ? 'Online' : 'Offline'}
                          </span>
                          {k.warningCount > 0 && (
                            <span className="text-[11px] font-bold text-amber-700">
                              ({k.warningCount} warn)
                            </span>
                          )}
                          {isBlocked && (
                            <span className="text-[11px] font-bold text-amber-800">
                              [BLOCKED]
                            </span>
                          )}
                          {isRemoved && (
                            <span className="text-[11px] font-bold text-red-700">
                              [REMOVED]
                            </span>
                          )}
                        </div>
                        <p
                          dir="ltr"
                          className="text-xs text-[#4B6358] tabular-nums"
                        >
                          {k.mobileNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#10231B]">
                        {(k.trades && k.trades.length > 0 ? k.trades : [k.trade])
                          .map(
                            (tradeId) =>
                              SERVICES.find((s) => s.id === tradeId)?.name[lang] ||
                              tradeId
                          )
                          .join(' + ')}
                      </td>
                      <td className="px-4 py-3.5 text-[#4B6358]">
                        {findMansehraArea(k.area)?.[lang] || k.area}
                      </td>
                      <td className="px-4 py-3.5 text-end font-bold text-[#064E3B] tabular-nums">
                        {k.freeJobsRemaining}
                      </td>
                      <td className="px-4 py-3.5 text-end font-bold text-[#10231B] tabular-nums">
                        Rs. {k.walletBalance}
                      </td>
                      <td className="px-4 py-3.5 text-end font-bold text-[#059669] tabular-nums">
                        {k.totalJobsAccepted}
                      </td>
                      <td className="px-4 py-3.5">
                        {isRemoved ? (
                          <div className="text-end text-xs font-bold text-red-700">
                            {t.karigarRemovedTitle}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={processingId === k.uid}
                              onClick={() => {
                                setWarningTarget(k);
                                setWarningNote('');
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>{t.warnBtn}</span>
                            </button>

                            <button
                              type="button"
                              disabled={processingId === k.uid}
                              onClick={() => handleToggleBlock(k)}
                              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold disabled:opacity-50 whitespace-nowrap ${
                                isBlocked
                                  ? 'border-emerald-200 bg-[#ECF7F1] text-[#064E3B] hover:bg-emerald-100'
                                  : 'border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100'
                              }`}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{isBlocked ? t.unblockBtn : t.blockBtn}</span>
                            </button>

                            <button
                              type="button"
                              disabled={processingId === k.uid}
                              onClick={() => setRemoveTarget(k)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              <span>{t.removeBtn}</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Customer Complaints (Shikayat) Section */}
      {(tab === 'overview' || tab === 'complaints') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <AlertTriangle className="h-5 w-5 text-red-700" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminComplaintsTab}
            </h2>
          </div>

          {complaints.length === 0 ? (
            <div className="rounded-2xl border border-[#E1EBE4] bg-white p-6 text-center text-sm text-[#4B6358]">
              {lang === 'ur'
                ? 'ابھی کوئی شکایت موصول نہیں ہوئی۔'
                : 'No complaints submitted yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {complaints.map((c) => (
                <article
                  key={c.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm space-y-3 ${
                    c.status === 'open' ? 'border-red-200' : 'border-[#E1EBE4]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-red-900">
                        {c.karigarName}
                      </h3>
                      <p className="text-xs text-[#4B6358]">
                        {c.customerName} ({c.customerMobile}) ·{' '}
                        {formatDate(c.createdAtMs)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        c.status === 'reviewed'
                          ? 'text-[#059669]'
                          : 'text-red-700'
                      }`}
                    >
                      {c.status === 'reviewed' ? 'Reviewed' : 'Open'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#10231B] bg-red-50/60 rounded-xl px-3.5 py-2.5 border border-red-100">
                    {c.details}
                  </p>

                  {c.status === 'open' && (
                    <button
                      type="button"
                      disabled={processingId === c.id}
                      onClick={() => handleMarkComplaintReviewed(c.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'ur' ? 'جائزہ مکمل' : 'Mark Reviewed'}
                      </span>
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Customer Feedback Section */}
      {(tab === 'overview' || tab === 'feedback') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <MessageSquareHeart className="h-5 w-5 text-[#064E3B]" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminFeedbackTab}
            </h2>
          </div>

          {feedbackList.length === 0 ? (
            <div className="rounded-2xl border border-[#E1EBE4] bg-white p-6 text-center text-sm text-[#4B6358]">
              {lang === 'ur'
                ? 'ابھی کوئی فیڈبیک موصول نہیں ہوا۔'
                : 'No customer feedback yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feedbackList.map((fb) => (
                <article
                  key={fb.id}
                  className="rounded-2xl border border-[#E1EBE4] bg-white p-5 shadow-sm space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#10231B]">
                        {lang === 'ur' ? fb.serviceNameUr : fb.serviceNameEn} ·{' '}
                        {fb.karigarName}
                      </h3>
                      <p className="text-xs text-[#4B6358]">
                        {fb.customerName} · {formatDate(fb.createdAtMs)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-sm font-bold text-amber-600 tabular-nums">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                      <span>{fb.rating}/5</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                    <span
                      className={
                        fb.workCompleted ? 'text-[#059669]' : 'text-red-700'
                      }
                    >
                      {t.feedbackWorkDoneQ.split('(')[0].trim()}:{' '}
                      {fb.workCompleted ? t.feedbackYes : t.feedbackNo}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#064E3B]">
                      {fb.workerBehavior.toUpperCase()}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#10231B] bg-[#F6F9F7] rounded-xl px-3 py-2 border border-[#E9F1EC]">
                    {fb.comment}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Bookings Overview */}
      {(tab === 'overview' || tab === 'bookings') && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Receipt className="h-5 w-5 text-[#064E3B]" />
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.adminBookingsTab}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookings.map((b) => {
              const contact = contactsMap[b.id];
              return (
                <article
                  key={b.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm space-y-2.5 ${
                    b.isUrgent ? 'border-red-400' : 'border-[#E1EBE4]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      {b.isUrgent && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                          <Zap className="h-3 w-3" />
                          <span>{t.urgentBadge}</span>
                        </span>
                      )}
                      <h3 className="font-display text-base font-bold text-[#10231B]">
                        {lang === 'ur' ? b.serviceNameUr : b.serviceNameEn}
                      </h3>
                      <p className="text-xs text-[#4B6358] tabular-nums">
                        {formatDate(b.createdAtMs)} ·{' '}
                        {b.serviceIds && b.serviceIds.length > 1
                          ? `${t.totalPriceLabel}: Rs. ${b.visitFee}`
                          : `Visit Rs. ${b.visitFee}`}
                      </p>
                    </div>
                    <div className="text-end">
                      <span className="text-xs font-bold text-[#064E3B]">
                        {b.status.toUpperCase()}
                      </span>
                      <p className="text-xs font-semibold text-[#059669] tabular-nums">
                        {b.commissionCharged > 0
                          ? `Comm: Rs. ${b.commissionCharged}`
                          : b.usedFreeJob
                          ? 'Free Job'
                          : 'Open'}
                      </p>
                    </div>
                  </div>

                  {(b.scheduledDate || b.scheduledTime) && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#064E3B] bg-[#ECF7F1]/60 rounded-xl px-3 py-1.5 border border-[#D4E6DA]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="h-3.5 w-3.5 text-[#059669]" />
                        {b.scheduledDate || '—'}
                      </span>
                      {b.scheduledTime && (
                        <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                          <Clock className="h-3.5 w-3.5 text-[#059669]" />
                          {b.scheduledTime}
                        </span>
                      )}
                    </div>
                  )}

                  {contact ? (
                    <div className="text-xs text-[#10231B] space-y-1 pt-1 border-t border-[#F0F5F2]">
                      <p className="font-semibold">
                        {contact.customerName} ({contact.mobileNumber})
                      </p>
                      <p className="flex items-start gap-1 text-[#4B6358]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#059669]" />
                        <span>
                          {findMansehraArea(b.area)?.[lang] || b.area} —{' '}
                          {contact.address}
                        </span>
                      </p>
                    </div>
                  ) : (
                    <p className="flex items-start gap-1 text-xs text-[#4B6358] pt-1 border-t border-[#F0F5F2]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#059669]" />
                      <span>{findMansehraArea(b.area)?.[lang] || b.area}</span>
                    </p>
                  )}

                  <p className="text-xs text-[#10231B] bg-[#F6F9F7] rounded-xl px-3 py-2 border border-[#E9F1EC]">
                    {b.issue}
                  </p>

                  {b.issuePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setZoomReceipt(b.issuePhotoUrl || null)}
                      className="block w-full overflow-hidden rounded-xl border border-[#E1EBE4] bg-[#FAFDFB] hover:border-[#064E3B] transition-colors"
                    >
                      <img
                        src={b.issuePhotoUrl}
                        alt="Customer issue"
                        className="h-36 w-full object-cover"
                      />
                    </button>
                  )}

                  {b.acceptedByKarigarName && (
                    <p className="text-xs font-semibold text-[#064E3B]">
                      {t.acceptedByLabel}: {b.acceptedByKarigarName}
                      {b.acceptedByKarigarMobile
                        ? ` (${b.acceptedByKarigarMobile})`
                        : ''}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Warning Modal */}
      {warningTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setWarningTarget(null)}
        >
          <form
            onSubmit={handleSendWarning}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[#10231B]">
              {t.warnBtn}: {warningTarget.name}
            </h3>
            <textarea
              rows={3}
              value={warningNote}
              onChange={(e) => setWarningNote(e.target.value)}
              placeholder={
                lang === 'ur'
                  ? 'وارننگ کی وجہ لکھیں (اختیاری)...'
                  : 'Reason for warning (optional)...'
              }
              className="w-full rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] p-3 text-sm text-[#10231B] focus:border-[#064E3B] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setWarningTarget(null)}
                className="min-h-[44px] rounded-xl border border-[#D4E6DA] text-xs font-bold text-[#4B6358]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processingId === warningTarget.uid}
                className="min-h-[44px] rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {t.warnBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Permanent Remove Confirmation Modal */}
      {removeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setRemoveTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-red-900">
              {t.removeBtn}: {removeTarget.name}
            </h3>
            <p className="text-xs sm:text-sm text-[#4B6358] leading-relaxed">
              {lang === 'ur'
                ? `کیا آپ واقعی ${removeTarget.name} (${removeTarget.mobileNumber}) کو ایپ سے نکالنا چاہتے ہیں؟ اس کے بعد وہ اس نمبر سے لاگ ان نہیں کر سکیں گے۔`
                : `Permanently remove ${removeTarget.name} (${removeTarget.mobileNumber})? They will not be able to log in or receive jobs with this number again.`}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="min-h-[44px] rounded-xl border border-[#D4E6DA] text-xs font-bold text-[#4B6358]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === removeTarget.uid}
                onClick={handleConfirmRemoveWorker}
                className="min-h-[44px] rounded-xl bg-red-700 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {t.removeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Receipt Screenshot */}
      {zoomReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomReceipt(null)}
        >
          <div
            className="relative max-w-lg w-full rounded-3xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomReceipt(null)}
              aria-label="Close"
              className="absolute end-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#10231B] shadow-md"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomReceipt}
              alt="Payment receipt"
              className="max-h-[80vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
