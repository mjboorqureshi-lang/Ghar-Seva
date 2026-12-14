import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { COPY } from '../data/services';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BookingRecord, Language, UserProfile } from '../types';
import {
  getOrCreateGuestCustomerId,
  normalizePakMobileTo11,
} from '../utils/sessionIds';

interface ComplaintModalProps {
  lang: Language;
  authUser: User | null;
  profile: UserProfile;
  bookings: BookingRecord[];
  initialBooking?: BookingRecord | null;
  onClose: () => void;
}

export function ComplaintModal({
  lang,
  authUser,
  profile,
  bookings,
  initialBooking,
  onClose,
}: ComplaintModalProps) {
  const t = COPY[lang];
  const workerBookings = bookings.filter((b) => Boolean(b.acceptedByKarigarName));

  const [customerName, setCustomerName] = useState(
    profile.name || authUser?.displayName || ''
  );
  const [customerMobile, setCustomerMobile] = useState(
    profile.mobileNumber || ''
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    initialBooking?.id || ''
  );
  const [workerName, setWorkerName] = useState<string>(
    initialBooking?.acceptedByKarigarName || ''
  );
  const [details, setDetails] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSelectBooking = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    const found = workerBookings.find((b) => b.id === bookingId);
    if (found?.acceptedByKarigarName) {
      setWorkerName(
        `${found.acceptedByKarigarName} (${
          lang === 'ur' ? found.serviceNameUr : found.serviceNameEn
        })`
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const mobile11 = normalizePakMobileTo11(customerMobile);
    const cleanWorker = workerName.trim();
    const cleanDetails = details.trim();

    if (
      cleanName.length < 2 ||
      !customerMobile.trim() ||
      cleanWorker.length < 2 ||
      cleanDetails.length < 4
    ) {
      setErrorMsg(t.errorRequired);
      return;
    }

    if (!mobile11) {
      setErrorMsg(t.errorMobile);
      return;
    }

    setSubmitting(true);
    try {
      const customerActorId = authUser?.emailVerified
        ? authUser.uid
        : getOrCreateGuestCustomerId();
      const matchedBooking = workerBookings.find(
        (b) => b.id === selectedBookingId
      );

      const complaintRef = doc(collection(db, 'complaints'));
      await setDoc(complaintRef, {
        customerUid: customerActorId,
        customerName: cleanName.slice(0, 80),
        customerMobile: mobile11,
        ...(matchedBooking ? { bookingId: matchedBooking.id } : {}),
        ...(matchedBooking?.acceptedByKarigarUid
          ? { karigarUid: matchedBooking.acceptedByKarigarUid }
          : {}),
        karigarName: cleanWorker.slice(0, 100),
        details: cleanDetails.slice(0, 800),
        status: 'open',
        createdAt: serverTimestamp(),
      });

      setSubmitted(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'complaints');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-xl space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F0F5F2] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#10231B]">
                {t.complaintModalTitle}
              </h2>
              <p className="text-xs text-[#4B6358] mt-0.5">{t.complaintSub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4B6358] hover:bg-[#F2F6F4] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 py-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#059669]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <p className="font-display text-base font-bold text-[#064E3B]">
              {t.complaintSubmittedMsg}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#064E3B] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#047857] transition-colors"
            >
              OK
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="complaint-name"
                  className="block text-xs font-semibold text-[#10231B]"
                >
                  {t.fieldName}
                </label>
                <input
                  id="complaint-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.fieldNamePlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="complaint-mobile"
                  className="block text-xs font-semibold text-[#10231B]"
                >
                  {t.fieldMobile}
                </label>
                <input
                  id="complaint-mobile"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={customerMobile}
                  onChange={(e) => setCustomerMobile(e.target.value)}
                  placeholder={t.fieldMobilePlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
                />
              </div>
            </div>

            {workerBookings.length > 0 && (
              <div className="space-y-1">
                <label
                  htmlFor="complaint-booking-select"
                  className="block text-xs font-semibold text-[#10231B]"
                >
                  {t.acceptedByLabel}
                </label>
                <select
                  id="complaint-booking-select"
                  value={selectedBookingId}
                  onChange={(e) => handleSelectBooking(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
                >
                  <option value="">--</option>
                  {workerBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.acceptedByKarigarName} ·{' '}
                      {lang === 'ur' ? b.serviceNameUr : b.serviceNameEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="complaint-worker"
                className="block text-xs font-semibold text-[#10231B]"
              >
                {t.complaintWorkerLabel}
              </label>
              <input
                id="complaint-worker"
                type="text"
                value={workerName}
                onChange={(e) => setWorkerName(e.target.value)}
                placeholder={t.complaintWorkerPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3 py-2 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="complaint-details"
                className="block text-xs font-semibold text-[#10231B]"
              >
                {t.complaintDetailsLabel}
              </label>
              <textarea
                id="complaint-details"
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t.complaintDetailsPlaceholder}
                className="w-full rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-red-700 px-5 py-3 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60 transition-colors"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>{submitting ? '...' : t.complaintSubmitBtn}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
