import React, { useState } from 'react';
import { doc, collection, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CheckCircle2, Star, X } from 'lucide-react';
import { COPY } from '../data/services';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BookingRecord, Language } from '../types';

interface FeedbackModalProps {
  lang: Language;
  booking: BookingRecord;
  customerName: string;
  onClose: () => void;
  onSubmitted: () => void;
}

type BehaviorValue = 'excellent' | 'good' | 'average' | 'poor';

export function FeedbackModal({
  lang,
  booking,
  customerName,
  onClose,
  onSubmitted,
}: FeedbackModalProps) {
  const t = COPY[lang];
  const [workCompleted, setWorkCompleted] = useState<boolean>(true);
  const [rating, setRating] = useState<number>(5);
  const [workerBehavior, setWorkerBehavior] =
    useState<BehaviorValue>('excellent');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanComment = comment.trim() || (workCompleted ? 'Completed' : 'Issue reported');
    if (cleanComment.length < 2) {
      setErrorMsg(t.errorRequired);
      return;
    }

    setSubmitting(true);
    try {
      const feedbackRef = doc(collection(db, 'feedback'));
      const bookingRef = doc(db, 'bookings', booking.id);
      const now = serverTimestamp();

      const batch = writeBatch(db);
      batch.set(feedbackRef, {
        bookingId: booking.id,
        customerUid: booking.customerUid,
        customerName: (customerName.trim() || 'Customer').slice(0, 80),
        serviceNameEn: booking.serviceNameEn,
        serviceNameUr: booking.serviceNameUr,
        ...(booking.acceptedByKarigarUid
          ? { karigarUid: booking.acceptedByKarigarUid }
          : {}),
        karigarName: (booking.acceptedByKarigarName || 'Technician').slice(0, 80),
        workCompleted,
        rating,
        workerBehavior,
        comment: cleanComment.slice(0, 500),
        createdAt: now,
      });

      batch.update(bookingRef, {
        feedbackSubmitted: true,
        updatedAt: now,
      });

      await batch.commit();
      onSubmitted();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `feedback/${booking.id}`);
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
          <div>
            <h2 className="font-display text-xl font-bold text-[#10231B]">
              {t.feedbackTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B6358] mt-0.5">
              {lang === 'ur' ? booking.serviceNameUr : booking.serviceNameEn}
              {booking.acceptedByKarigarName
                ? ` · ${booking.acceptedByKarigarName}`
                : ''}
            </p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Kaam ho gaya? Haan / Nahi */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#10231B]">
              {t.feedbackWorkDoneQ}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setWorkCompleted(true)}
                className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                  workCompleted
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#D4E6DA] bg-[#FAFDFB] text-[#10231B]'
                }`}
              >
                {t.feedbackYes}
              </button>
              <button
                type="button"
                onClick={() => setWorkCompleted(false)}
                className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                  !workCompleted
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-[#D4E6DA] bg-[#FAFDFB] text-[#10231B]'
                }`}
              >
                {t.feedbackNo}
              </button>
            </div>
          </div>

          {/* 2. 1 to 5 Star Rating */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#10231B]">
              {t.feedbackRatingQ}
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} star`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E1EBE4] bg-[#FAFDFB] hover:border-[#064E3B] transition-colors"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-[#C5D6CC]'
                    }`}
                  />
                </button>
              ))}
              <span className="ms-2 text-sm font-bold text-[#064E3B] tabular-nums">
                {rating} / 5
              </span>
            </div>
          </div>

          {/* 3. Worker ka bartao kaisa tha? */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#10231B]">
              {t.feedbackBehaviorQ}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'excellent', label: t.behaviorExcellent },
                  { id: 'good', label: t.behaviorGood },
                  { id: 'average', label: t.behaviorAverage },
                  { id: 'poor', label: t.behaviorPoor },
                ] as { id: BehaviorValue; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWorkerBehavior(opt.id)}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    workerBehavior === opt.id
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#D4E6DA] bg-[#FAFDFB] text-[#10231B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Apni raye likhein */}
          <div className="space-y-1.5">
            <label
              htmlFor="feedback-comment"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.feedbackCommentQ}
            </label>
            <textarea
              id="feedback-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t.feedbackCommentPlaceholder}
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
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#008F4B] disabled:opacity-60 transition-colors"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>{submitting ? '...' : t.feedbackSubmitBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
