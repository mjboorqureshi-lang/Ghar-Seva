import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import {
  COPY,
  isInsideMansehra,
  MANSEHRA_AREAS,
  MANSEHRA_BOUNDS,
  MANSEHRA_CENTER,
} from '../data/services';
import { Language } from '../types';

export interface PickedMapLocation {
  lat: number;
  lng: number;
  address?: string;
  areaName?: string;
}

interface MansehraLocationPickerProps {
  lang: Language;
  mode: 'customer' | 'karigar';
  areaValue: string;
  onAreaChange: (newArea: string) => void;
  initialLat?: number;
  initialLng?: number;
  currentAddress?: string;
  onLocationPicked: (loc: PickedMapLocation) => void;
}

function detectMansehraAreaFromResults(
  results: google.maps.GeocoderResult[]
): string {
  const combined = results
    .slice(0, 4)
    .map((r) => r.formatted_address || '')
    .join(' | ')
    .toLowerCase();

  for (const area of MANSEHRA_AREAS) {
    const cleanEn = area.en.toLowerCase();
    const compactEn = cleanEn.replace(/[\s.]+/g, '');
    if (
      combined.includes(cleanEn) ||
      combined.replace(/[\s.]+/g, '').includes(compactEn)
    ) {
      return area.en;
    }
  }

  const first = results[0];
  if (first?.address_components) {
    const preferredTypes = [
      'sublocality_level_1',
      'sublocality',
      'neighborhood',
      'route',
    ];
    for (const typeName of preferredTypes) {
      const comp = first.address_components.find(
        (c) =>
          c.types.includes(typeName) &&
          c.long_name &&
          c.long_name.toLowerCase() !== 'mansehra'
      );
      if (comp?.long_name) {
        return comp.long_name.slice(0, 55);
      }
    }
  }

  return 'Mansehra';
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '');
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429')
  );
}

interface MapInnerProps {
  lang: Language;
  position: google.maps.LatLngLiteral;
  onPinMoved: (lat: number, lng: number) => void;
  onGeocodedAddress: (
    lat: number,
    lng: number,
    address: string,
    areaName: string
  ) => void;
  onStatusChange: (locating: boolean, error: string) => void;
}

function MapInner({
  lang,
  position,
  onPinMoved,
  onGeocodedAddress,
  onStatusChange,
}: MapInnerProps) {
  const t = COPY[lang];
  const map = useMap();
  const geocodingLib = useMapsLibrary('geocoding');
  const mapsLib = useMapsLibrary('maps');

  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const boundsRectRef = useRef<google.maps.Rectangle | null>(null);
  const requestIdRef = useRef(0);

  const onPinMovedRef = useRef(onPinMoved);
  const onGeocodedAddressRef = useRef(onGeocodedAddress);
  const onStatusChangeRef = useRef(onStatusChange);
  onPinMovedRef.current = onPinMoved;
  onGeocodedAddressRef.current = onGeocodedAddress;
  onStatusChangeRef.current = onStatusChange;

  useEffect(() => {
    if (geocodingLib && !geocoderRef.current) {
      geocoderRef.current = new geocodingLib.Geocoder();
    }
  }, [geocodingLib]);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (boundsRectRef.current) {
      boundsRectRef.current.setMap(null);
    }
    boundsRectRef.current = new mapsLib.Rectangle({
      map,
      bounds: MANSEHRA_BOUNDS,
      clickable: false,
      fillOpacity: 0.02,
      fillColor: '#064E3B',
      strokeColor: '#059669',
      strokeOpacity: 0.55,
      strokeWeight: 1.5,
    });
    return () => {
      boundsRectRef.current?.setMap(null);
      boundsRectRef.current = null;
    };
  }, [map, mapsLib]);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    const geocoder = geocoderRef.current;
    if (!geocoder) return;
    const reqId = ++requestIdRef.current;
    onStatusChangeRef.current(true, '');
    try {
      const { results } = await geocoder.geocode({
        location: { lat, lng },
      });
      if (reqId !== requestIdRef.current) return;
      const first = results?.[0];
      if (first?.formatted_address) {
        const areaName = detectMansehraAreaFromResults(results);
        onGeocodedAddressRef.current(
          lat,
          lng,
          first.formatted_address,
          areaName
        );
      }
      onStatusChangeRef.current(false, '');
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      onStatusChangeRef.current(false, '');
    }
  }, []);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const clicked = ev.detail.latLng;
      if (!clicked) return;
      const { lat, lng } = clicked;
      if (!isInsideMansehra(lat, lng)) {
        onStatusChangeRef.current(false, t.mapOutsideMansehraError);
        return;
      }
      onStatusChangeRef.current(false, '');
      onPinMovedRef.current(lat, lng);
      map?.panTo({ lat, lng });
      void reverseGeocode(lat, lng);
    },
    [map, reverseGeocode, t.mapOutsideMansehraError]
  );

  const handleMarkerDragEnd = useCallback(
    (ev: google.maps.MapMouseEvent) => {
      const dropped = ev.latLng;
      if (!dropped) return;
      const lat = dropped.lat();
      const lng = dropped.lng();
      if (!isInsideMansehra(lat, lng)) {
        onStatusChangeRef.current(false, t.mapOutsideMansehraError);
        onPinMovedRef.current(position.lat, position.lng);
        return;
      }
      onStatusChangeRef.current(false, '');
      onPinMovedRef.current(lat, lng);
      void reverseGeocode(lat, lng);
    },
    [position.lat, position.lng, reverseGeocode, t.mapOutsideMansehraError]
  );

  useEffect(() => {
    if (!map) return;
    map.panTo(position);
  }, [map, position.lat, position.lng]);

  return (
    <GoogleMap
      defaultCenter={position}
      defaultZoom={15}
      minZoom={12}
      maxZoom={19}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      streetViewControl={false}
      mapTypeControl={false}
      fullscreenControl={false}
      clickableIcons={false}
      restriction={{
        latLngBounds: MANSEHRA_BOUNDS,
        strictBounds: true,
      }}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      onClick={handleMapClick}
      className="h-full w-full"
    >
      <AdvancedMarker
        position={position}
        draggable
        onDragEnd={handleMarkerDragEnd}
        title={t.mapPickerTitle}
      >
        <Pin
          background="#064E3B"
          borderColor="#043326"
          glyphColor="#FFFFFF"
          scale={1.15}
        />
      </AdvancedMarker>
    </GoogleMap>
  );
}

export function MansehraLocationPicker({
  lang,
  mode,
  areaValue,
  onAreaChange,
  initialLat,
  initialLng,
  currentAddress,
  onLocationPicked,
}: MansehraLocationPickerProps) {
  const t = COPY[lang];
  const loadingStatus = useApiLoadingStatus();
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const validInitial =
    initialLat !== undefined &&
    initialLng !== undefined &&
    isInsideMansehra(initialLat, initialLng)
      ? { lat: initialLat, lng: initialLng }
      : MANSEHRA_CENTER;

  const [pinPosition, setPinPosition] =
    useState<google.maps.LatLngLiteral>(validInitial);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [mapError, setMapError] = useState('');
  const [gpsReversePending, setGpsReversePending] = useState(false);

  const geocodingLib = useMapsLibrary('geocoding');
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const lastGeocodedQueryRef = useRef<string>('');
  const blurTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (geocodingLib && !geocoderRef.current) {
      geocoderRef.current = new geocodingLib.Geocoder();
    }
  }, [geocodingLib]);

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current !== null) {
        window.clearTimeout(blurTimeoutRef.current);
      }
    };
  }, []);

  const onLocationPickedRef = useRef(onLocationPicked);
  const onAreaChangeRef = useRef(onAreaChange);
  onLocationPickedRef.current = onLocationPicked;
  onAreaChangeRef.current = onAreaChange;

  const filteredSuggestions = useMemo(() => {
    const q = areaValue.trim().toLowerCase();
    if (!q) return [];
    const exactMatch = MANSEHRA_AREAS.some(
      (a) =>
        a.en.toLowerCase() === q ||
        a.ur.toLowerCase() === q ||
        a.id.toLowerCase() === q
    );
    if (exactMatch) return [];
    return MANSEHRA_AREAS.filter(
      (a) =>
        a.en.toLowerCase().includes(q) ||
        a.ur.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [areaValue]);

  const geocodeTypedArea = useCallback(async (rawQuery: string) => {
    const cleanQuery = rawQuery.trim();
    if (cleanQuery.length < 2) return;
    if (lastGeocodedQueryRef.current.toLowerCase() === cleanQuery.toLowerCase()) {
      return;
    }
    const geocoder = geocoderRef.current;
    if (!geocoder) return;

    lastGeocodedQueryRef.current = cleanQuery;
    setLocating(true);
    setMapError('');
    try {
      const { results } = await geocoder.geocode({
        address: `${cleanQuery}, Mansehra, Khyber Pakhtunkhwa, Pakistan`,
        bounds: MANSEHRA_BOUNDS,
        componentRestrictions: { country: 'PK' },
      });
      const hit = results?.[0];
      const loc = hit?.geometry?.location;
      if (loc) {
        const lat = loc.lat();
        const lng = loc.lng();
        if (isInsideMansehra(lat, lng)) {
          setPinPosition({ lat, lng });
          onLocationPickedRef.current({
            lat,
            lng,
            address: hit.formatted_address || `${cleanQuery}, Mansehra`,
            areaName: cleanQuery,
          });
        }
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    } finally {
      setLocating(false);
    }
  }, []);

  const handlePinMoved = useCallback(
    (lat: number, lng: number) => {
      setPinPosition({ lat, lng });
      onLocationPickedRef.current({
        lat,
        lng,
        areaName: areaValue.trim().length >= 2 ? areaValue.trim() : 'Mansehra',
      });
    },
    [areaValue]
  );

  const handleGeocodedAddress = useCallback(
    (lat: number, lng: number, address: string, areaName: string) => {
      setPinPosition({ lat, lng });
      lastGeocodedQueryRef.current = areaName;
      onAreaChangeRef.current(areaName);
      onLocationPickedRef.current({ lat, lng, address, areaName });
    },
    []
  );

  const handleStatusChange = useCallback((isLocating: boolean, error: string) => {
    setLocating(isLocating);
    if (error) {
      setMapError(error);
    } else if (!isLocating) {
      setMapError('');
    }
  }, []);

  useEffect(() => {
    if (!gpsReversePending) return;
    const { lat, lng } = pinPosition;
    const geocoder = geocoderRef.current;
    if (!geocoder) {
      setGpsReversePending(false);
      if (areaValue.trim().length < 2) {
        onAreaChangeRef.current('Mansehra');
      }
      onLocationPickedRef.current({
        lat,
        lng,
        areaName: areaValue.trim().length >= 2 ? areaValue.trim() : 'Mansehra',
      });
      return;
    }

    setGpsReversePending(false);
    setLocating(true);
    void geocoder
      .geocode({ location: { lat, lng } })
      .then(({ results }) => {
        const first = results?.[0];
        if (first?.formatted_address) {
          const areaName = detectMansehraAreaFromResults(results);
          lastGeocodedQueryRef.current = areaName;
          onAreaChangeRef.current(areaName);
          onLocationPickedRef.current({
            lat,
            lng,
            address: first.formatted_address,
            areaName,
          });
        }
        setLocating(false);
      })
      .catch((err: unknown) => {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setLocating(false);
      });
  }, [gpsReversePending, pinPosition, areaValue]);

  const handleUseGps = () => {
    setMapError('');
    if (!navigator.geolocation) {
      setMapError(t.mapGpsUnavailableError);
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const { latitude, longitude } = pos.coords;
        if (!isInsideMansehra(latitude, longitude)) {
          setMapError(t.mapOutsideMansehraError);
          return;
        }
        setPinPosition({ lat: latitude, lng: longitude });
        onLocationPickedRef.current({
          lat: latitude,
          lng: longitude,
          areaName: areaValue.trim().length >= 2 ? areaValue.trim() : 'Mansehra',
        });
        setGpsReversePending(true);
      },
      () => {
        setGpsLoading(false);
        setMapError(t.mapGpsUnavailableError);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const title = mode === 'customer' ? t.mapPickerTitle : t.mapKarigarPickerTitle;
  const subtitle = mode === 'customer' ? t.mapPickerSub : t.mapKarigarPickerSub;

  const isFailed =
    !hasApiKey ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="rounded-2xl border border-[#D4E6DA] bg-[#FAFDFB] p-3.5 sm:p-4 space-y-3">
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-sm font-bold text-[#064E3B]">
          <MapPin className="h-4 w-4 shrink-0 text-[#00A859]" />
          <span>{title}</span>
        </div>
        <p className="text-xs text-[#4B6358] leading-relaxed">{subtitle}</p>
      </div>

      {/* 1. Simple Area Search Box */}
      <div className="relative">
        <label htmlFor={`area-search-${mode}`} className="sr-only">
          {t.locationSearchLabel}
        </label>
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-[#4B6358]" />
          <input
            id={`area-search-${mode}`}
            type="text"
            value={areaValue}
            onFocus={() => {
              if (blurTimeoutRef.current !== null) {
                window.clearTimeout(blurTimeoutRef.current);
              }
              setIsSearchFocused(true);
            }}
            onBlur={() => {
              blurTimeoutRef.current = window.setTimeout(() => {
                setIsSearchFocused(false);
                void geocodeTypedArea(areaValue);
              }, 160);
            }}
            onChange={(e) => {
              setMapError('');
              onAreaChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setIsSearchFocused(false);
                void geocodeTypedArea(areaValue);
              }
            }}
            placeholder={t.locationSearchPlaceholder}
            autoComplete="off"
            className="w-full min-h-[48px] rounded-xl border border-[#D4E6DA] bg-white ps-10 pe-10 py-2.5 text-sm font-medium text-[#10231B] placeholder:text-[#4B6358]/65 focus:border-[#064E3B] focus:outline-none focus:ring-2 focus:ring-[#064E3B]/15"
          />
          {areaValue && (
            <button
              type="button"
              onClick={() => {
                onAreaChange('');
                lastGeocodedQueryRef.current = '';
              }}
              aria-label="Clear area search"
              className="absolute end-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[#4B6358] hover:bg-[#ECF7F1] hover:text-[#064E3B]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Dynamic suggestions ONLY while typing 1+ characters */}
        {isSearchFocused && filteredSuggestions.length > 0 && (
          <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-[#D4E6DA] bg-white shadow-lg overflow-hidden">
            {filteredSuggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onAreaChange(item.en);
                  setIsSearchFocused(false);
                  void geocodeTypedArea(item.en);
                }}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-start text-sm text-[#10231B] hover:bg-[#ECF7F1] transition-colors border-b last:border-b-0 border-[#F0F5F2]"
              >
                <span className="font-semibold">{item.en}</span>
                <span className="text-xs text-[#4B6358]">{item.ur}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Two Clear Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleUseGps}
          disabled={gpsLoading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-60 transition-colors"
        >
          <LocateFixed className="h-4 w-4 shrink-0" />
          <span>{gpsLoading ? '...' : t.mapUseGpsBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMapOpen((prev) => !prev)}
          className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors ${
            isMapOpen
              ? 'border-[#00A859] bg-[#ECF7F1] text-[#064E3B]'
              : 'border-[#064E3B] bg-white text-[#064E3B] hover:bg-[#ECF7F1]'
          }`}
        >
          <MapPin className="h-4 w-4 shrink-0 text-[#00A859]" />
          <span>{isMapOpen ? t.mapHideBtn : t.mapPinToggleBtn}</span>
        </button>
      </div>

      {/* 3. Collapsible Map Canvas (Opened via "Map par Pin Lagayen") */}
      {isMapOpen && (
        <div className="relative h-[260px] sm:h-[300px] w-full overflow-hidden rounded-2xl border border-[#D4E6DA] bg-[#E8F1EC]">
          {isFailed ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-2">
              <MapPin className="h-7 w-7 text-[#064E3B]" />
              <p className="text-xs sm:text-sm font-semibold text-[#10231B]">
                {lang === 'ur'
                  ? 'گوگل میپ لوڈ نہیں ہو سکا — آپ اوپر سرچ باکس میں علاقے کا نام لکھ سکتے ہیں۔'
                  : 'Google Map is unavailable right now — please type your Mansehra area in the search box above.'}
              </p>
            </div>
          ) : (
            <MapInner
              lang={lang}
              position={pinPosition}
              onPinMoved={handlePinMoved}
              onGeocodedAddress={handleGeocodedAddress}
              onStatusChange={handleStatusChange}
            />
          )}

          {locating && (
            <div className="pointer-events-none absolute bottom-3 start-3 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-[#064E3B] shadow-md border border-[#D4E6DA]">
              {t.mapLocatingAddress}
            </div>
          )}
        </div>
      )}

      {/* Compact Resolved Location / GPS Status */}
      {(currentAddress || locating) && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#E1EBE4] px-3 py-2 text-xs text-[#4B6358]">
          <span className="truncate font-medium text-[#10231B]">
            {locating ? t.mapLocatingAddress : currentAddress}
          </span>
          <span dir="ltr" className="font-mono text-[11px] tabular-nums text-[#064E3B] shrink-0">
            {pinPosition.lat.toFixed(4)}, {pinPosition.lng.toFixed(4)}
          </span>
        </div>
      )}

      {mapError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
        >
          {mapError}
        </div>
      )}
    </div>
  );
}
