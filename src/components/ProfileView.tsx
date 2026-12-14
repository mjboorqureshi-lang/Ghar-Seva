import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Globe, LogOut, MessageCircle, Search, UserCheck } from 'lucide-react';
import { COPY, findMansehraArea, MANSEHRA_AREAS } from '../data/services';
import { logoutUser } from '../firebase';
import { Language, UserProfile } from '../types';

interface ProfileViewProps {
  lang: Language;
  authUser: User | null;
  profile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  onChangeLanguage: (lang: Language) => void;
  onExploreServices: () => void;
  onSwitchRole: () => void;
}

export function ProfileView({
  lang,
  authUser,
  profile,
  onSaveProfile,
  onChangeLanguage,
  onExploreServices,
  onSwitchRole,
}: ProfileViewProps) {
  const t = COPY[lang];
  const [name, setName] = useState(profile.name || authUser?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState(profile.mobileNumber);
  const [area, setArea] = useState(() => {
    const saved = profile.area?.trim() || '';
    return findMansehraArea(saved)?.en || saved;
  });
  const [areaFocused, setAreaFocused] = useState(false);
  const [address, setAddress] = useState(profile.address);
  const [savedNotice, setSavedNotice] = useState(false);

  const areaSuggestions = useMemo(() => {
    const q = area.trim().toLowerCase();
    if (!q) return [];
    const exact = MANSEHRA_AREAS.some(
      (a) => a.en.toLowerCase() === q || a.ur.toLowerCase() === q
    );
    if (exact) return [];
    return MANSEHRA_AREAS.filter(
      (a) =>
        a.en.toLowerCase().includes(q) ||
        a.ur.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [area]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanArea = (findMansehraArea(area)?.en || area.trim()).slice(0, 60);
    onSaveProfile({
      name: name.trim(),
      mobileNumber: mobileNumber.trim(),
      area: cleanArea,
      address: address.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-8">
      <div className="space-y-1 px-1">
        <h1 className="font-display text-2xl font-bold text-[#10231B]">
          {t.profileHeading}
        </h1>
        <p className="text-sm text-[#4B6358]">{t.profileSub}</p>
      </div>

      {/* Language Preference Card */}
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

      {/* Saved Mansehra Details Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[#E1EBE4] bg-white p-5 sm:p-7 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-3 border-b border-[#F0F5F2] pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#064E3B] text-white">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#10231B]">
              {profile.name || authUser?.displayName || t.brand}
            </p>
            <p className="text-xs text-[#4B6358]">
              {authUser?.email ? authUser.email : 'Mansehra, Khyber Pakhtunkhwa'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-name"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.fieldName}
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.fieldNamePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-mobile"
              className="block text-sm font-semibold text-[#10231B]"
            >
              {t.fieldMobile}
            </label>
            <input
              id="profile-mobile"
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder={t.fieldMobilePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] tabular-nums focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15 text-start"
            />
          </div>
        </div>

        <div className="relative space-y-1.5">
          <label
            htmlFor="profile-area"
            className="block text-sm font-semibold text-[#10231B]"
          >
            {t.locationSearchLabel}
          </label>
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-[#4B6358]" />
            <input
              id="profile-area"
              type="text"
              value={area}
              onFocus={() => setAreaFocused(true)}
              onBlur={() => setTimeout(() => setAreaFocused(false), 150)}
              onChange={(e) => setArea(e.target.value)}
              placeholder={t.locationSearchPlaceholder}
              autoComplete="off"
              className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] ps-10 pe-3.5 py-2.5 text-sm text-[#10231B] placeholder:text-[#4B6358]/60 focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
            />
          </div>
          {areaFocused && areaSuggestions.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-xl border border-[#D4E6DA] bg-white shadow-lg overflow-hidden">
              {areaSuggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setArea(item.en);
                    setAreaFocused(false);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-start text-sm text-[#10231B] hover:bg-[#ECF7F1] border-b last:border-b-0 border-[#F0F5F2]"
                >
                  <span className="font-semibold">{item.en}</span>
                  <span className="text-xs text-[#4B6358]">{item.ur}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-address"
            className="block text-sm font-semibold text-[#10231B]"
          >
            {t.fieldAddress}
          </label>
          <input
            id="profile-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t.fieldAddressPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-[#FAFDFB] px-3.5 py-2.5 text-sm text-[#10231B] focus:border-[#064E3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
          />
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#ECF7F1] px-4 py-3 text-sm font-medium text-[#064E3B]">
            <Check className="h-4 w-4 shrink-0 text-[#059669]" />
            <span>{t.profileSaved}</span>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#064E3B] px-6 py-3 text-sm font-bold text-white hover:bg-[#047857] active:scale-[0.99] transition-all"
          >
            {t.saveProfile}
          </button>

          <button
            type="button"
            onClick={onExploreServices}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00A859] px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-[#008F4B] active:scale-[0.99] transition-all"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{t.exploreServices}</span>
          </button>

          <button
            type="button"
            onClick={onSwitchRole}
            className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#D4E6DA] bg-white px-6 py-3 text-sm font-bold text-[#064E3B] hover:bg-[#F6F9F7] transition-all"
          >
            {t.switchRole}
          </button>

          {authUser && (
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#E1EBE4] bg-[#FAFDFB] px-6 py-2.5 text-xs font-semibold text-[#4B6358] hover:text-red-700 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.signOutBtn}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
