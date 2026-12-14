import React, { useEffect, useRef } from 'react';
import {
  Home,
  Wrench,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { COPY } from '../data/services';
import { Language, UserRole } from '../types';
import { GharSevaLogo } from './ServiceVisuals';

interface RoleSelectorViewProps {
  lang: Language;
  onSelectRole: (role: UserRole) => void;
}

const ADMIN_HOLD_MS = 5000;

export function RoleSelectorView({ lang, onSelectRole }: RoleSelectorViewProps) {
  const t = COPY[lang];
  const isRtl = lang === 'ur';
  const DirectionalArrow = isRtl ? ArrowLeft : ArrowRight;
  const holdTimerRef = useRef<number | null>(null);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => clearHoldTimer, []);

  const startHoldTimer = () => {
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      onSelectRole('admin');
    }, ADMIN_HOLD_MS);
  };

  return (
    <div className="mx-auto max-w-4xl py-6 sm:py-12 space-y-8">
      {/* Brand Header */}
      <div className="text-center space-y-4 px-2">
        <div
          onPointerDown={startHoldTimer}
          onPointerUp={clearHoldTimer}
          onPointerLeave={clearHoldTimer}
          onPointerCancel={clearHoldTimer}
          onContextMenu={(e) => e.preventDefault()}
          className="mx-auto inline-flex items-center justify-center rounded-3xl bg-white p-3 shadow-sm border border-[#E1EBE4] select-none touch-none"
        >
          <GharSevaLogo size={56} />
        </div>

        <div className="space-y-2">
          <p className="text-xs sm:text-sm font-bold tracking-wide text-[#064E3B]">
            {t.brandMansehra}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#10231B] [text-wrap:balance]">
            {t.heroTagline}
          </h1>
          <p className="mx-auto max-w-lg text-sm sm:text-base text-[#4B6358] leading-relaxed">
            {t.roleWelcomeSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-[13px] font-medium text-[#4B6358]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <MapPin className="h-3.5 w-3.5 text-[#059669]" />
            {t.servingMansehra}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            {t.verifiedPros}
          </span>
        </div>
      </div>

      {/* Two Large Role Selection Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onSelectRole('customer')}
          className="group flex flex-col justify-between rounded-3xl bg-[#064E3B] p-6 sm:p-8 text-start text-white shadow-md shadow-[#064E3B]/15 transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#047857] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] focus-visible:ring-offset-2 min-h-[210px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-emerald-200">
              <Home className="h-7 w-7" />
            </div>
            <DirectionalArrow className="h-6 w-6 text-emerald-200 transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
          </div>

          <div className="mt-6 space-y-2">
            <h2 className="font-display text-2xl font-extrabold text-white">
              {t.roleCustomerBtn}
            </h2>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              {t.roleCustomerDesc}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectRole('karigar')}
          className="group flex flex-col justify-between rounded-3xl border-2 border-[#064E3B] bg-white p-6 sm:p-8 text-start text-[#10231B] shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FAFDFB] hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] focus-visible:ring-offset-2 min-h-[210px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#064E3B]">
              <Wrench className="h-7 w-7" />
            </div>
            <DirectionalArrow className="h-6 w-6 text-[#064E3B] transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
          </div>

          <div className="mt-6 space-y-2">
            <h2 className="font-display text-2xl font-extrabold text-[#064E3B]">
              {t.roleKarigarBtn}
            </h2>
            <p className="text-sm text-[#4B6358] leading-relaxed">
              {t.roleKarigarDesc}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
