import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Plus,
  Send,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  COPY,
  findMansehraArea,
  haversineKm,
  isInsideMansehra,
  MANSEHRA_CENTER,
  SERVICES,
} from '../data/services';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BookingContact,
  KarigarDirectoryEntry,
  Language,
  ServiceId,
  ServiceItem,
  UserProfile,
} from '../types';
import { compressIssuePhoto } from '../utils/imageCompress';
import {
  getOrCreateGuestCustomerId,
  normalizePakMobileTo11,
} from '../utils/sessionIds';
import {
  MansehraLocationPicker,
  PickedMapLocation,
} from './MansehraLocationPicker';
import { ServiceCardVisual } from './ServiceVisuals';

interface BookingViewProps {
  lang: Language;
  service: ServiceItem;
  profile: UserProfile;
  authUser: User | null;
  onBack: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onGoToBookings: () => void;
  onGuestBookingCreated: (bookingId: string, contact: BookingContact) => void;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function BookingView({
  lang,
  service,
  profile,
  authUser,
  onBack,
  onSaveProfile,
  onGoToBookings,
  onGuestBookingCreated,
}: BookingViewProps) {
  const t = COPY[lang];
  const isRtl = lang === 'ur';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const todayStr = useMemo(() => getTodayIsoDate(), []);

  // Multi-service cart state (starts with the tapped service)
  const [selectedServiceIds, setSelectedServiceIds] = useState<ServiceId[]>([
    service.id,
  ]);
  const [showMoreServices, setShowMoreServices] = useState(false);

  const selectedServices = useMemo(
    () =>
      selectedServiceIds
        .map((id) => SERVICES.find((s) => s.id === id))
        .filter((s): s is ServiceItem => Boolean(s)),
    [selectedServiceIds]
  );

  const availableAdditionalServices = useMemo(
    () => SERVICES.filter((s) => !selectedServiceIds.includes(s.id)),
    [selectedServiceIds]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.visitFee, 0),
    [selectedServices]
  );

  const [name, setName] = useState(profile.name || authUser?.displayName || '');
  const [mobile, setMobile] = useState(profile.mobileNumber || '');
  const [area, setArea] = useState(() => {
    const saved = profile.area?.trim() || '';
    return findMansehraArea(saved)?.en || saved;
  });
  const [address, setAddress] = useState(profile.address || '');
  const [lat, setLat] = useState<number>(() =>
    profile.lat !== undefined &&
    profile.lng !== undefined &&
    isInsideMansehra(profile.lat, profile.lng)
      ? profile.lat
      : MANSEHRA_CENTER.lat
  );
  const [lng, setLng] = useState<number>(() =>
    profile.lat !== undefined &&
    profile.lng !== undefined &&
    isInsideMansehra(profile.lat, profile.lng)
      ? profile.lng
      : MANSEHRA_CENTER.lng
  );
  const [scheduledDate, setScheduledDate] = useState<string>(todayStr);
  const [scheduledTime, setScheduledTime] = useState<string>('11:00');
  const [isUrgent, setIsUrgent] = useState<boolean>(false);
  const [issue, setIssue] = useState('');
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string>('');
  const [photoError, setPhotoError] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedSummary, setConfirmedSummary] = useState<{
    serviceTitle: string;
    totalPrice: number;
    areaLabel: string;
    address: string;
    issue: string;
    scheduledDate: string;
    scheduledTime: string;
    isUrgent: boolean;
    hasPhoto: boolean;
    nearestCount: number;
  } | null>(null);

  const handleAddServiceToCart = (id: ServiceId) => {
    setSelectedServiceIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveServiceFromCart = (id: ServiceId) => {
    setSelectedServiceIds((prev) =>
      prev.length > 1 ? prev.filter((item) => item !== id) : prev
    );
  };

  const handleMapLocationPicked = (loc: PickedMapLocation) => {
    setLat(loc.lat);
    setLng(loc.lng);
    if (loc.address) {
      setAddress(loc.address);
    }
    if (loc.areaName) {
      setArea(loc.areaName);
    }
  };

  const handleIssuePhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setPhotoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressIssuePhoto(file);
      setIssuePhotoUrl(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Unable to process photo.'
      );
    }
  };

  const combinedQuickIssues = useMemo(() => {
    const items: string[] = [];
    for (const s of selectedServices) {
      for (const preset of s.quickIssues[lang]) {
        if (!items.includes(preset)) {
          items.push(preset);
        }
      }
    }
    return items.slice(0, 6);
  }, [selectedServices, lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const mobile11 = normalizePakMobileTo11(mobile);
    const cleanAreaRaw = area.trim();
    const resolvedAreaEn = (
      findMansehraArea(cleanAreaRaw)?.en || cleanAreaRaw
    ).slice(0, 60);
    const resolvedAreaDisplay =
      findMansehraArea(cleanAreaRaw)?.[lang] || resolvedAreaEn;
    const cleanAddress = address.trim();
    const cleanIssue = issue.trim();

    if (resolvedAreaEn.length < 2) {
      setErrorMsg(t.errorAreaRequired);
      return;
    }

    if (
      !cleanName ||
      cleanName.length < 2 ||
      !mobile.trim() ||
      !cleanAddress ||
      cleanAddress.length < 3 ||
      !cleanIssue ||
      cleanIssue.length < 2 ||
      !scheduledDate ||
      !scheduledTime
    ) {
      setErrorMsg(t.errorRequired);
      return;
    }

    if (!mobile11) {
      setErrorMsg(t.errorMobile);
      return;
    }

    const activeServices =
      selectedServices.length > 0 ? selectedServices : [service];
    const activeServiceIds = activeServices.map((s) => s.id);
    const primaryService = activeServices[0];
    const combinedNameEn = activeServices
      .map((s) => s.name.en)
      .join(' + ')
      .slice(0, 200);
    const combinedNameUr = activeServices
      .map((s) => s.name.ur)
      .join(' + ')
      .slice(0, 240);
    const finalVisitFee = activeServices.reduce((sum, s) => sum + s.visitFee, 0);

    setSubmitting(true);
    try {
      const customerActorId = authUser?.emailVerified
        ? authUser.uid
        : getOrCreateGuestCustomerId();

      // Compute nearest-first dispatch order among active Technicians matching ANY service in cart
      let dispatchOrder: string[] = [];
      try {
        const multiSkillQuery = query(
          collection(db, 'karigarDirectory'),
          where('trades', 'array-contains-any', activeServiceIds.slice(0, 10)),
          where('status', '==', 'active'),
          limit(40)
        );
        const primaryTradeQuery = query(
          collection(db, 'karigarDirectory'),
          where('trade', 'in', activeServiceIds.slice(0, 10)),
          where('status', '==', 'active'),
          limit(40)
        );
        const [multiSnap, primarySnap] = await Promise.all([
          getDocs(multiSkillQuery),
          getDocs(primaryTradeQuery),
        ]);
        const merged = new Map<string, Partial<KarigarDirectoryEntry>>();
        for (const d of [...multiSnap.docs, ...primarySnap.docs]) {
          if (!merged.has(d.id)) {
            merged.set(d.id, d.data() as Partial<KarigarDirectoryEntry>);
          }
        }
        const candidates = Array.from(merged.entries())
          .filter(([, data]) => data.isOnline !== false)
          .map(([uid, data]) => {
            const kLat =
              typeof data.lat === 'number' ? data.lat : MANSEHRA_CENTER.lat;
            const kLng =
              typeof data.lng === 'number' ? data.lng : MANSEHRA_CENTER.lng;
            return {
              uid,
              dist: haversineKm(lat, lng, kLat, kLng),
            };
          })
          .sort((a, b) => a.dist - b.dist);
        dispatchOrder = candidates.slice(0, 20).map((c) => c.uid);
      } catch {
        dispatchOrder = [];
      }

      const bookingRef = doc(collection(db, 'bookings'));
      const contactRef = doc(
        db,
        'bookings',
        bookingRef.id,
        'private',
        'contact'
      );
      const now = serverTimestamp();

      const batch = writeBatch(db);
      batch.set(bookingRef, {
        customerUid: customerActorId,
        serviceId: primaryService.id,
        serviceIds: activeServiceIds,
        serviceNameEn: combinedNameEn,
        serviceNameUr: combinedNameUr,
        visitFee: finalVisitFee,
        area: resolvedAreaEn,
        lat,
        lng,
        issue: cleanIssue,
        ...(issuePhotoUrl ? { issuePhotoUrl } : {}),
        scheduledDate,
        scheduledTime,
        isUrgent,
        status: 'open',
        commissionCharged: 0,
        usedFreeJob: false,
        dispatchOrder,
        feedbackSubmitted: false,
        createdAt: now,
        updatedAt: now,
      });

      const contactPayload: BookingContact = {
        customerUid: customerActorId,
        customerName: cleanName,
        mobileNumber: mobile11,
        address: cleanAddress,
      };

      batch.set(contactRef, {
        ...contactPayload,
        createdAt: now,
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingRef.id}`);
      }

      if (!authUser?.emailVerified) {
        onGuestBookingCreated(bookingRef.id, contactPayload);
      }

      onSaveProfile({
        name: cleanName,
        mobileNumber: mobile11,
        area: resolvedAreaEn,
        address: cleanAddress,
        lat,
        lng,
      });

      setConfirmedSummary({
        serviceTitle: lang === 'ur' ? combinedNameUr : combinedNameEn,
        totalPrice: finalVisitFee,
        areaLabel: resolvedAreaDisplay,
        address: cleanAddress,
        issue: cleanIssue,
        scheduledDate,
        scheduledTime,
        isUrgent,
        hasPhoto: Boolean(issuePhotoUrl),
        nearestCount: dispatchOrder.length,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send service request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedSummary) {
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#064E3B] hover:text-[#047857] transition-colors"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t.backToServices}</span>
        </button>

        <div className="rounded-3xl border border-[#D4E6DA] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#059669]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              {confirmedSummary.isUrgent && (
                <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                  <Zap className="h-3 w-3" />
                  <span>{t.urgentBadge}</span>
                </span>
              )}
              <h2 className="font-display text-xl font-bold text-[#10231B]">
                {t.bookingSentTitle}
              </h2>
              <p className="text-sm text-[#4B6358] leading-relaxed">
                {t.bookingSentDesc}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F6F9F7] border border-[#E1EBE4] p-4 text-xs sm:text-sm text-[#10231B] space-y-2">
            <p className="font-bold text-[#064E3B]">
              {confirmedSummary.serviceTitle} · {t.totalPriceLabel}: Rs.{' '}
              {confirmedSummary.totalPrice}
            </p>
            <p className="flex items-center gap-2 text-xs font-semibold text-[#064E3B] tabular-nums">
              <Calendar className="h-4 w-4 text-[#059669]" />
              <span>
                {confirmedSummary.scheduledDate} · {confirmedSummary.scheduledTime}
              </span>
            </p>
            <p className="flex items-start gap-1.5 text-[#4B6358]">
              <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]" />
              <span>
                {confirmedSummary.areaLabel} — {confirmedSummary.address}
              </span>
            </p>
            <p className="pt-1">{confirmedSummary.issue}</p>
          </div>

          <button
            type="button"
            onClick={onGoToBookings}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#00A859] px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-[#008F4B] transition-all"
          >
            {t.viewMyBookings}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#064E3B] hover:text-[#047857] transition-colors"
      >
        <BackIcon className="h-4 w-4" />
        <span>{t.backToServices}</span>
      </button>

      {/* Selected Services Cart Header Card */}
      <div className="rounded-3xl border border-[#E1EBE4] bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#EEF5F0]">
              <ServiceCardVisual
                id={service.id}
                title={service.name[lang]}
                imagePath={service.imagePath}
                visualVariant={service.visualVariant}
              />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold text-[#10231B]">
                {selectedServices.map((s) => s.name[lang]).join(' + ')}
              </h1>
              <p className="text-xs sm:text-sm text-[#4B6358]">
                {service.subtitle[lang]}
              </p>
              <div className="flex items-center gap-3 pt-0.5 text-xs font-medium text-[#4B6358]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#059669]" />
                  {service.eta[lang]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#059669]" />
                  Mansehra
                </span>
              </div>
            </div>
          </div>

          <div className="sm:text-end border-t sm:border-t-0 pt-3 sm:pt-0 border-[#F0F5F2] shrink-0">
            <p className="text-xs font-medium text-[#4B6358]">
              {t.visitChargesLabel}
            </p>
            <p className="font-display text-xl font-extrabold text-[#064E3B] tabular-nums">
              {t.totalPriceLabel}: Rs. {totalPrice}
            </p>
            <p className="text-[11px] text-[#4B6358]">{t.visitNote}</p>
          </div>
        </div>

        {/* Cart Items Breakdown + Add More Services Button */}
        <div className="border-t border-[#F0F5F2] pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#4B6358]">
              {t.selectedServicesTitle} ({selectedServices.length})
            </span>
            {availableAdditionalServices.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMoreServices((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#064E3B] bg-[#ECF7F1] px-3.5 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-[#DDF2E6] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {showMoreServices
                    ? t.hideMoreServicesBtn
                    : t.addMoreServicesBtn}
                </span>
                {showMoreServices ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedServices.map((item) => (
              <div
                key={item.id}
                className="inline-flex items-center gap-2 rounded-xl border border-[#064E3B]/25 bg-[#F6F9F7] px-3 py-1.5 text-xs font-bold text-[#10231B]"
              >
                <span>{item.name[lang]}</span>
                <span className="text-[#064E3B] tabular-nums">
                  Rs. {item.visitFee}
                </span>
                {selectedServices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveServiceFromCart(item.id)}
                    aria-label={`Remove ${item.name[lang]}`}
                    className="rounded-lg p-1 text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {showMoreServices && availableAdditionalServices.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {availableAdditionalServices.map((extra) => (
                <button
                  key={extra.id}
                  type="button"
                  onClick={() => handleAddServiceToCart(extra.id)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#D4E6DA] bg-white px-3 py-2.5 text-start text-xs hover:border-[#064E3B] hover:bg-[#ECF7F1]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#10231B] truncate">
                      {extra.name[lang]}
                    </p>
                    <p className="text-[11px] font-semibold text-[#064E3B] tabular-nums">
                      + Rs. {extra.visitFee}
                    </p>
                  </div>
                  <Plus className="h-4 w-4 shrink-0 text-[#059669]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Booking Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="booking-name"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.fieldName}
            </label>
            <input
              id="booking-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.fieldNamePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] placeholder:text-[#4B6358]/60 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="booking-mobile"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.fieldMobile}
            </label>
            <input
              id="booking-mobile"
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder={t.fieldMobilePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] tabular-nums placeholder:text-[#4B6358]/60 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
            />
          </div>
        </div>

        {/* 1. Date + Time Selector + 2. Urgent Booking Button */}
        <div className="rounded-2xl border border-[#D4E6DA] bg-[#FAFDFB] p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#064E3B] shrink-0" />
            <p className="text-sm font-bold text-[#10231B]">
              {t.scheduleHeading}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="booking-date"
                className="block text-xs font-semibold text-[#4B6358]"
              >
                {t.scheduleDateLabel}
              </label>
              <input
                id="booking-date"
                type="date"
                min={todayStr}
                dir="ltr"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4E6DA] bg-white px-3.5 py-2 text-sm font-semibold text-[#10231B] tabular-nums focus:border-[#064E3B] focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="booking-time"
                className="block text-xs font-semibold text-[#4B6358]"
              >
                {t.scheduleTimeLabel}
              </label>
              <input
                id="booking-time"
                type="time"
                dir="ltr"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#D4E6DA] bg-white px-3.5 py-2 text-sm font-semibold text-[#10231B] tabular-nums focus:border-[#064E3B] focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsUrgent((v) => !v)}
            aria-pressed={isUrgent}
            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-2.5 text-start transition-all ${
              isUrgent
                ? 'border-red-600 bg-red-600 text-white shadow-sm'
                : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Zap className="h-5 w-5 shrink-0" />
              <span className="text-sm font-extrabold">{t.urgentBookingBtn}</span>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                isUrgent ? 'bg-white text-red-700' : 'bg-red-100 text-red-800'
              }`}
            >
              {isUrgent ? 'ON' : 'OFF'}
            </span>
          </button>

          {isUrgent && (
            <p className="text-xs font-bold text-red-700">
              {t.urgentBookingActiveDesc}
            </p>
          )}
        </div>

        <MansehraLocationPicker
          lang={lang}
          mode="customer"
          areaValue={area}
          onAreaChange={setArea}
          initialLat={lat}
          initialLng={lng}
          currentAddress={address}
          onLocationPicked={handleMapLocationPicked}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="booking-address"
            className="block text-sm font-semibold text-[#10231B]"
          >
            {t.fieldAddress}
          </label>
          <input
            id="booking-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t.fieldAddressPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] placeholder:text-[#4B6358]/60 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="booking-issue"
            className="block text-sm font-semibold text-[#10231B]"
          >
            {t.fieldIssue}
          </label>
          <textarea
            id="booking-issue"
            rows={3}
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            placeholder={t.fieldIssuePlaceholder}
            className="w-full rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-3 text-sm text-[#10231B] placeholder:text-[#4B6358]/60 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
          />

          <div className="space-y-1.5 pt-1">
            <p className="text-xs font-medium text-[#4B6358]">{t.quickPickLabel}</p>
            <div className="flex flex-wrap gap-2">
              {combinedQuickIssues.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setIssue(preset)}
                  className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    issue === preset
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#D4E6DA] bg-[#F6F9F7] text-[#10231B] hover:border-[#059669]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Issue Photo Upload ("Kharab cheez ki Photo bhejein") */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#10231B]">{t.issuePhotoBtn}</p>
          <p className="text-xs text-[#4B6358]">{t.issuePhotoHint}</p>

          {issuePhotoUrl ? (
            <div className="relative rounded-2xl border border-[#D4E6DA] bg-[#FAFDFB] p-2">
              <img
                src={issuePhotoUrl}
                alt="Faulty item preview"
                className="max-h-56 w-full rounded-xl object-contain"
              />
              <button
                type="button"
                onClick={() => setIssuePhotoUrl('')}
                className="mt-2 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>{t.issuePhotoRemove}</span>
              </button>
            </div>
          ) : (
            <label
              htmlFor="issue-photo-upload"
              className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#B7D4C1] bg-[#FAFDFB] px-4 py-4 text-sm font-bold text-[#064E3B] hover:border-[#064E3B] hover:bg-[#ECF7F1]/50 transition-colors"
            >
              <Camera className="h-5 w-5 shrink-0" />
              <span>{t.issuePhotoBtn}</span>
              <input
                id="issue-photo-upload"
                type="file"
                accept="image/*"
                onChange={handleIssuePhotoSelect}
                className="sr-only"
              />
            </label>
          )}

          {photoError && (
            <p className="text-xs font-medium text-red-700">{photoError}</p>
          )}
        </div>

        {/* Cart Total Summary Bar before Submit */}
        <div className="flex items-center justify-between rounded-2xl border border-[#D4E6DA] bg-[#ECF7F1] px-4 py-3">
          <span className="text-xs sm:text-sm font-bold text-[#064E3B]">
            {selectedServices.map((s) => s.name[lang]).join(' + ')}
          </span>
          <span className="font-display text-lg font-extrabold text-[#064E3B] tabular-nums whitespace-nowrap">
            {t.totalPriceLabel}: Rs. {totalPrice}
          </span>
        </div>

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
          className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#00A859] px-6 py-3.5 text-base font-bold text-white shadow-md shadow-[#00A859]/20 hover:bg-[#008F4B] disabled:opacity-60 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] focus-visible:ring-offset-2"
        >
          <Send className="h-5 w-5" />
          <span>{submitting ? '...' : t.submitRequestBtn}</span>
        </button>
      </form>
    </div>
  );
}
