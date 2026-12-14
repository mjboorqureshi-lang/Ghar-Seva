import React, { useState } from 'react';
import { ServiceId } from '../types';

export function GharSevaLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="11" fill="#064E3B" />
      <path
        d="M10.5 19.2L20 11L29.5 19.2V28.5C29.5 29.3284 28.8284 30 28 30H12C11.1716 30 10.5 29.3284 10.5 28.5V19.2Z"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 21.5C23.5 23.433 21.933 25 20 25C18.067 25 16.5 23.433 16.5 21.5C16.5 19.567 18.067 18 20 18"
        stroke="#34D399"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M20 18L22.5 15.5"
        stroke="#34D399"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CleaningIllustration() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#ECF7F1] via-[#F7FBF9] to-[#DCF0E4] flex items-center justify-center p-4">
      <svg
        viewBox="0 0 240 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full max-w-[210px]"
        aria-hidden="true"
      >
        <rect x="28" y="132" width="184" height="10" rx="5" fill="#C4E1CF" />
        <rect x="52" y="88" width="136" height="46" rx="14" fill="#064E3B" />
        <rect x="64" y="72" width="112" height="28" rx="10" fill="#047857" />
        <rect x="44" y="96" width="22" height="38" rx="9" fill="#065F46" />
        <rect x="174" y="96" width="22" height="38" rx="9" fill="#065F46" />
        <rect x="74" y="98" width="42" height="18" rx="6" fill="#A7F3D0" opacity="0.35" />
        <rect x="124" y="98" width="42" height="18" rx="6" fill="#A7F3D0" opacity="0.35" />
        <path
          d="M174 36L177 45L186 48L177 51L174 60L171 51L162 48L171 45L174 36Z"
          fill="#059669"
        />
        <path
          d="M72 34L74 40L80 42L74 44L72 50L70 44L64 42L70 40L72 34Z"
          fill="#10B981"
        />
        <circle cx="122" cy="40" r="14" fill="#FFFFFF" stroke="#064E3B" strokeWidth="2.5" />
        <path
          d="M116 40L120 44L129 35"
          stroke="#059669"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function ApplianceIllustration() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#F1F8F4] via-[#FFFFFF] to-[#E0EFE6] flex items-center justify-center p-4">
      <svg
        viewBox="0 0 240 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full max-w-[210px]"
        aria-hidden="true"
      >
        <rect x="34" y="138" width="172" height="8" rx="4" fill="#C4E1CF" />
        <rect
          x="74"
          y="30"
          width="92"
          height="110"
          rx="12"
          fill="#FFFFFF"
          stroke="#064E3B"
          strokeWidth="3"
        />
        <rect x="76" y="32" width="88" height="22" rx="9" fill="#064E3B" />
        <circle cx="94" cy="43" r="4" fill="#34D399" />
        <circle cx="108" cy="43" r="4" fill="#FFFFFF" opacity="0.6" />
        <rect x="134" y="39" width="20" height="8" rx="4" fill="#A7F3D0" />
        <circle
          cx="120"
          cy="95"
          r="28"
          fill="#ECF7F1"
          stroke="#064E3B"
          strokeWidth="3"
        />
        <circle
          cx="120"
          cy="95"
          r="18"
          fill="#047857"
          opacity="0.16"
          stroke="#047857"
          strokeWidth="2"
        />
        <path
          d="M107 97C112 91 118 91 122 95C126 99 131 99 135 94"
          stroke="#064E3B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x="176" y="72" width="22" height="68" rx="6" fill="#064E3B" />
        <path
          d="M187 86V110"
          stroke="#34D399"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

interface ServiceCardVisualProps {
  id: ServiceId;
  title: string;
  imagePath?: string;
  visualVariant?: 'cleaning' | 'appliance';
}

export function ServiceCardVisual({
  id,
  title,
  imagePath,
  visualVariant,
}: ServiceCardVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (visualVariant === 'cleaning') {
    return <CleaningIllustration />;
  }
  if (visualVariant === 'appliance') {
    return <ApplianceIllustration />;
  }

  if (!imagePath || imgFailed) {
    return (
      <div className="h-full w-full bg-gradient-to-br from-[#064E3B] to-[#047857] flex flex-col items-center justify-center p-4 text-white text-center">
        <GharSevaLogo size={38} />
        <span className="mt-2 text-sm font-semibold">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={imagePath}
      alt={title}
      referrerPolicy="no-referrer"
      loading={id === 'plumber' || id === 'electrician' ? 'eager' : 'lazy'}
      onError={() => setImgFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
    />
  );
}
