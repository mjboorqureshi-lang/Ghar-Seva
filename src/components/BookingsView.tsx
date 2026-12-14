import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { COPY, DISPATCH_INTERVAL_MS, findMansehraArea } from '../data/services';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BookingContact, BookingRecord, Language } from '../types';
import { getStoredGuestContacts } from '../utils/sessionIds';
import { FeedbackModal } from './FeedbackModal';

interface BookingsViewProps {
  lang: Language;
  authUser: User | null;
  bookings: BookingRecord[];
  onExploreServices: () => void;
  onOpenComplaint: (booking?: BookingRecord) => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function BookingsView({
  lang,
  authUser,
  bookings,
  onExploreServices,
  onOpenComplaint,
}: BookingsViewProps) {
  const t = COPY[lang];
  const [contactsMap, setContactsMap] = useState<Record<string, BookingContact>>(
    () => getStoredGuestContacts()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedbackBooking, setFeedbackBooking] = useState<BookingRecord | null>(
    null
  );
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  useEffect(() => {
    setContactsMap((prev) => ({ ...getStoredGuestContacts(), ...prev }));
  }, [bookings]);

  useEffect(() => {
    const hasOpen = bookings.some((b) => b.status === 'open');
    if (!hasOpen) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [bookings]);

  useEffect(() => {
    if (!authUser || bookings.length === 0) return;

    let cancelled = false;
    const loadMissingContacts = async () => {
      for (const b of bookings) {
        if (contactsMap[b.id]) continue;
        try {
          const snap = await getDoc(
            doc(db, 'bookings', b.id, 'private', 'contact')
          );
          if (snap.exists() && !cancelled) {
            const data = snap.data() as BookingContact;
            setContactsMap((prev) => ({ ...prev, [b.id]: data }));
          }
        } catch {
          // Skip transient read errors for individual contact cards
        }
      }
    };

    void loadMissingContacts();
    return () => {
      cancelled = true;
    };
  }, [authUser, bookings, contactsMap]);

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

  const handleMarkCompleted = async (booking: BookingRecord) => {
    try {
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      setFeedbackBooking({ ...booking, status: 'completed' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#10231B]">
            {t.bookingsHeading}
          </h1>
          <p className="text-sm text-[#4B6358]">{t.bookingsSub}</p>
        </div>

        <button
          type="button"
          onClick={() => onOpenComplaint()}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <AlertTriangle className="h-4 w-4" />
          <span>{t.complaintBtnLabel}</span>
        </button>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-3xl border border-[#E1EBE4] bg-white p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
            <CalendarCheck2 className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="font-display text-lg font-bold text-[#10231B]">
              {t.noBookingsTitle}
            </h2>
            <p className="text-sm text-[#4B6358] leading-relaxed">
              {t.noBookingsDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={onExploreServices}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008F4B] active:scale-[0.98] transition-all"
          >
            <span>{t.exploreServices}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bookings.map((booking) => {
            const contact = contactsMap[booking.id];
            const serviceTitle =
              lang === 'ur' ? booking.serviceNameUr : booking.serviceNameEn;
            const isCompleted = booking.status === 'completed';
            const isAccepted = booking.status === 'accepted';
            const statusText = isCompleted
              ? t.statusCompleted
              : isAccepted
              ? t.statusAccepted
              : t.statusOpen;

            const elapsed = Math.max(0, nowMs - booking.createdAtMs);
            const remainingCycleMs =
              DISPATCH_INTERVAL_MS - (elapsed % DISPATCH_INTERVAL_MS);

            const cleanTechTel =
              booking.acceptedByKarigarMobile?.replace(/[\s-]/g, '') || '';
            const waTechUrl = cleanTechTel
              ? `https://wa.me/${
                  cleanTechTel.startsWith('0')
                    ? '92' + cleanTechTel.slice(1)
                    : cleanTechTel
                }`
              : '';

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E1EBE4] bg-white p-5 shadow-sm space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      {booking.isUrgent && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white uppercase">
                          <Zap className="h-3 w-3" />
                          <span>{t.urgentBadge}</span>
                        </span>
                      )}
                      <h2 className="font-display text-lg font-bold text-[#10231B]">
                        {serviceTitle}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#4B6358]">
                        <span className="tabular-nums">
                          {formatDate(booking.createdAtMs)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#064E3B] tabular-nums">
                          {booking.serviceIds && booking.serviceIds.length > 1
                            ? `${t.totalPriceLabel}: Rs. ${booking.visitFee}`
                            : lang === 'ur'
                            ? `وزٹ ${booking.visitFee} روپے`
                            : `Visit Rs. ${booking.visitFee}`}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                        isCompleted || isAccepted
                          ? 'text-[#059669]'
                          : 'text-[#064E3B]'
                      }`}
                    >
                      {isCompleted || isAccepted ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0" />
                      )}
                      <span>{statusText}</span>
                    </div>
                  </div>

                  <div className="border-t border-[#F0F5F2] pt-3 space-y-2 text-sm text-[#10231B]">
                    {(booking.scheduledDate || booking.scheduledTime) && (
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#064E3B] bg-[#ECF7F1]/60 rounded-xl px-3 py-1.5 border border-[#D4E6DA]">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-[#059669]" />
                          {booking.scheduledDate || '—'}
                        </span>
                        {booking.scheduledTime && (
                          <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                            <Clock className="h-3.5 w-3.5 text-[#059669]" />
                            {booking.scheduledTime}
                          </span>
                        )}
                      </div>
                    )}

                    {contact && (
                      <>
                        <p className="font-semibold">
                          {contact.customerName}{' '}
                          <span
                            className="font-normal text-[#4B6358] tabular-nums"
                            dir="ltr"
                          >
                            ({contact.mobileNumber})
                          </span>
                        </p>
                        <p className="flex items-start gap-1.5 text-xs text-[#4B6358]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#059669]" />
                          <span>
                            {findMansehraArea(booking.area)?.[lang] ||
                              booking.area}{' '}
                            — {contact.address}
                          </span>
                        </p>
                      </>
                    )}
                    {!contact && (
                      <p className="flex items-start gap-1.5 text-xs text-[#4B6358]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#059669]" />
                        <span>
                          {findMansehraArea(booking.area)?.[lang] ||
                            booking.area}
                        </span>
                      </p>
                    )}

                    <p className="text-xs sm:text-sm text-[#10231B] bg-[#F6F9F7] rounded-xl px-3 py-2 border border-[#E9F1EC]">
                      {booking.issue}
                    </p>

                    {booking.issuePhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setZoomPhoto(booking.issuePhotoUrl || null)}
                        className="block w-full overflow-hidden rounded-xl border border-[#E1EBE4] bg-[#FAFDFB] hover:border-[#064E3B] transition-colors"
                      >
                        <img
                          src={booking.issuePhotoUrl}
                          alt="Reported issue"
                          className="h-36 w-full object-cover"
                        />
                      </button>
                    )}

                    {/* Open booking: 2-minute cascading nearest-technician live indicator */}
                    {booking.status === 'open' && (
                      <div className="rounded-xl border border-[#D4E6DA] bg-[#ECF7F1]/70 px-3 py-2 text-xs font-medium text-[#064E3B] flex items-center justify-between gap-2">
                        <span>{t.waitingNearestTech}</span>
                        <span
                          dir="ltr"
                          className="font-mono font-bold tabular-nums shrink-0"
                        >
                          {formatCountdown(remainingCycleMs)}
                        </span>
                      </div>
                    )}

                    {/* Accepted / Completed: Show Technician Name & Number so both can speak directly */}
                    {booking.acceptedByKarigarName && (
                      <div className="rounded-xl border border-[#D4E6DA] bg-[#ECF7F1]/80 p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669]">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span>{t.acceptedByLabel}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-bold text-[#10231B]">
                              {booking.acceptedByKarigarName}
                            </p>
                            {booking.acceptedByKarigarMobile && (
                              <p
                                dir="ltr"
                                className="text-sm font-bold text-[#064E3B] tabular-nums"
                              >
                                {booking.acceptedByKarigarMobile}
                              </p>
                            )}
                          </div>

                          {cleanTechTel && (
                            <div className="flex items-center gap-2">
                              <a
                                href={`tel:${cleanTechTel}`}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857] transition-colors"
                              >
                                <Phone className="h-3.5 w-3.5" />
                                <span>{t.callTechnician}</span>
                              </a>
                              <a
                                href={waTechUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#00A859] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#008F4B] transition-colors"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>{t.whatsappTechnician}</span>
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0F5F2]">
                  {isAccepted && (
                    <button
                      type="button"
                      onClick={() => handleMarkCompleted(booking)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.markDone}</span>
                    </button>
                  )}

                  {isCompleted && !booking.feedbackSubmitted && (
                    <button
                      type="button"
                      onClick={() => setFeedbackBooking(booking)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00A859] px-4 py-2 text-xs font-bold text-white hover:bg-[#008F4B] transition-colors whitespace-nowrap"
                    >
                      <Star className="h-4 w-4" />
                      <span>{t.giveFeedbackBtn}</span>
                    </button>
                  )}

                  {isCompleted && booking.feedbackSubmitted && (
                    <span className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ECF7F1] px-3 py-2 text-xs font-bold text-[#059669]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.feedbackSubmittedLabel}</span>
                    </span>
                  )}

                  {(isAccepted || isCompleted) && (
                    <button
                      type="button"
                      onClick={() => onOpenComplaint(booking)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{t.complaintBtnLabel}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {feedbackBooking && (
        <FeedbackModal
          lang={lang}
          booking={feedbackBooking}
          customerName={
            contactsMap[feedbackBooking.id]?.customerName ||
            authUser?.displayName ||
            'Customer'
          }
          onClose={() => setFeedbackBooking(null)}
          onSubmitted={() => setFeedbackBooking(null)}
        />
      )}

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
              alt="Reported issue enlarged"
              className="max-h-[80vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
