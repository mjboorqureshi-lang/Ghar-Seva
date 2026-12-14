import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Search,
  X,
  ShieldCheck,
  MapPin,
  Banknote,
} from 'lucide-react';
import { COPY, SERVICES } from '../data/services';
import { Language, ServiceItem } from '../types';
import { GharSevaLogo, ServiceCardVisual } from './ServiceVisuals';

interface HomeViewProps {
  lang: Language;
  onSelectService: (service: ServiceItem) => void;
  onOpenComplaint: () => void;
}

export function HomeView({
  lang,
  onSelectService,
  onOpenComplaint,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const t = COPY[lang];
  const ActionArrow = lang === 'ur' ? ArrowLeft : ArrowRight;

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SERVICES;
    return SERVICES.filter(
      (s) =>
        s.name.en.toLowerCase().includes(q) ||
        s.name.ur.includes(q) ||
        s.subtitle.en.toLowerCase().includes(q) ||
        s.subtitle.ur.includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-6 pb-8">
      {/* Dark Green & White Hero Banner (strictly no area names list) */}
      <section className="relative overflow-hidden rounded-3xl bg-[#064E3B] text-white px-5 py-6 sm:px-8 sm:py-8 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#059669]/30 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-[#34D399]/15 blur-2xl"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="rounded-2xl bg-white p-1.5 shadow-sm shrink-0">
                <GharSevaLogo size={42} />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide text-emerald-200">
                  {t.brandMansehra}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-bold leading-tight text-white [text-wrap:balance]">
                  {t.heroTagline}
                </h1>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-emerald-50/95 max-w-xl font-medium">
              {t.heroSubtitle}
            </p>

            {/* Clean Trust Line */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-[13px] font-medium text-emerald-100/90">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <MapPin className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                {t.servingMansehra}
              </span>
              <span aria-hidden="true" className="text-emerald-300/60">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                {t.verifiedPros}
              </span>
              <span aria-hidden="true" className="text-emerald-300/60">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Banknote className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                {t.transparentRates}
              </span>
            </div>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-[340px] shrink-0">
            <label htmlFor="service-search" className="sr-only">
              {t.searchPlaceholder}
            </label>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-[#064E3B]/70" />
              <input
                id="service-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[48px] rounded-2xl bg-white ps-10 pe-10 text-sm text-[#10231B] placeholder:text-[#4B6358]/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t.clearSearch}
                  className="absolute end-1.5 flex h-9 w-9 items-center justify-center rounded-xl text-[#4B6358] hover:bg-[#F0F5F2] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Services Section Header */}
      <div className="flex items-baseline justify-between gap-4 px-1">
        <h2 className="font-display text-lg sm:text-xl font-bold text-[#10231B]">
          {t.servicesHeading}
        </h2>
        <span className="text-xs sm:text-sm font-medium text-[#4B6358] tabular-nums">
          {filteredServices.length} {t.servicesCountSuffix}
        </span>
      </div>

      {/* 8 Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-[#E1EBE4] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#4B6358]">{t.noResults}</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] transition-colors"
          >
            {t.clearSearch}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {filteredServices.map((service) => {
            const title = service.name[lang];
            const subtitle = service.subtitle[lang];
            const visitText = service.visitLabel[lang];

            return (
              <button
                key={service.id}
                type="button"
                onClick={() => onSelectService(service)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E1EBE4] bg-white text-start transition-all duration-150 hover:-translate-y-0.5 hover:border-[#059669]/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B] active:scale-[0.98]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF5F0]">
                  <ServiceCardVisual
                    id={service.id}
                    title={title}
                    imagePath={service.imagePath}
                    visualVariant={service.visualVariant}
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-[15px] sm:text-base font-bold text-[#10231B] leading-snug">
                      {title}
                    </h3>
                    <p className="text-xs text-[#4B6358] line-clamp-2 leading-relaxed">
                      {subtitle}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#F0F5F2] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-[13px] font-bold text-[#064E3B] tabular-nums whitespace-nowrap">
                        {visitText}
                      </span>
                      <span className="text-[11px] font-medium text-[#4B6358] whitespace-nowrap">
                        {service.eta[lang]}
                      </span>
                    </div>

                    <div className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#00A859] px-3 py-2 text-xs sm:text-[13px] font-bold text-white shadow-sm transition-colors group-hover:bg-[#008F4B]">
                      <span className="truncate">{t.bookNowBtn}</span>
                      <ActionArrow className="h-4 w-4 shrink-0" />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Shikayat Darj Karein (Complaint) Entry Card — No phone number shown */}
      <section className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-[#10231B]">
              {t.complaintBannerTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#4B6358]">
              {t.complaintBannerSub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenComplaint}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
        >
          <AlertTriangle className="h-4 w-4" />
          <span>{t.complaintBtnLabel}</span>
        </button>
      </section>
    </div>
  );
}
