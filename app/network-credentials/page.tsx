'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { usePortalStore } from '@/lib/store';

const DotLottieReact = dynamic(
  () => import('@lottiefiles/dotlottie-react').then((mod) => mod.DotLottieReact),
  { ssr: false }
);
import {
  MapPin,
  ChevronDown,
  Check,
  CheckCircle2,
  Wifi,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';

export default function NetworkCredentialsPage() {
  const { mounted, networkLocations, submitNetworkCredential } = usePortalStore();

  const activeLocations = useMemo(
    () => networkLocations.filter((l) => l.isActive !== false),
    [networkLocations]
  );

  // Single-location Pop-Select dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Credential inputs
  const [wifiName, setWifiName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedDetails, setSubmittedDetails] = useState<{
    locationName: string;
    wifiName: string;
  } | null>(null);

  // Close pop-select when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedLocation = useMemo(
    () => activeLocations.find((l) => l.id === selectedLocationId) || null,
    [activeLocations, selectedLocationId]
  );

  const handleSelectLocation = (id: string) => {
    setFormError(null);
    setSelectedLocationId(id);
    setDropdownOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedLocation) {
      setFormError('Please select a location area.');
      return;
    }

    const cleanWifi = wifiName.trim();
    if (!cleanWifi) {
      setFormError('Please enter the Wi-Fi name.');
      return;
    }
    if (!password.trim()) {
      setFormError('Please enter the password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitNetworkCredential({
        locationIds: [selectedLocation.id],
        locationNames: [selectedLocation.name],
        networkName: cleanWifi,
        password: password,
        securityType: 'WPA2/WPA3',
      });

      setSubmittedDetails({
        locationName: selectedLocation.name,
        wifiName: cleanWifi,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to save credentials to Firebase.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedDetails(null);
    setSelectedLocationId('');
    setWifiName('');
    setPassword('');
    setFormError(null);
  };

  return (
    <div className="h-[100dvh] overflow-y-auto overflow-x-hidden bg-white text-slate-900 font-sans selection:bg-blue-600 selection:text-white flex flex-col items-center px-4 py-2 sm:py-3">
      <div className="w-full max-w-md my-auto flex flex-col items-center">
        {/* Small Centered Brand Name */}
        <div className="w-full mb-2.5 sm:mb-3 text-center select-none shrink-0">
          <span className="text-[12px] sm:text-[13px] font-black tracking-[0.12em] uppercase text-slate-900">
            KIET <span className="text-blue-600">SMARTCITY LAB</span>
          </span>
        </div>

        <div className="w-full shrink-0">
        {submittedDetails ? (
          /* ══════════════════════════════════════════════════════════════════
             CLEAN CONFIRMATION CARD
          ══════════════════════════════════════════════════════════════════ */
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-[0_24px_70px_-15px_rgba(15,23,42,0.16),0_4px_20px_-4px_rgba(15,23,42,0.06)] p-6 sm:p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-[20px] sm:text-[22px] font-black text-slate-900 tracking-tight leading-snug">
                Thank you sir for submitting your details!
              </h1>
              <p className="text-[13.5px] text-slate-500 leading-relaxed">
                Your network credentials for{' '}
                <strong className="text-slate-800">{submittedDetails.wifiName}</strong> have been saved safely.
              </p>
            </div>

            <div className="flex justify-center pt-0.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 shadow-xs">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>{submittedDetails.locationName}</span>
              </span>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[13.5px] font-semibold shadow-md transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Submit Another Location</span>
              </button>
            </div>
          </div>
        ) : (
          /* ══════════════════════════════════════════════════════════════════
             SIMPLE 2-COLUMN ALL-LOCATIONS WHITE FORM CARD WITH SHADOWS
          ══════════════════════════════════════════════════════════════════ */
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-[0_24px_70px_-15px_rgba(15,23,42,0.16),0_4px_20px_-4px_rgba(15,23,42,0.06)] p-5 sm:p-6 space-y-4">
            <div className="text-left space-y-0.5">
              <h1 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight">
                Network Credentials
              </h1>
              <p className="text-[13px] text-slate-500">
                Select one location area and enter its Wi-Fi credentials.
              </p>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[12.5px] font-medium flex items-start gap-2 text-left shadow-xs">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-left">
              {/* 1. Single-Location 2-Column Pop-Select (All Locations Visible) */}
              <div className="space-y-1 relative" ref={dropdownRef}>
                <label className="block text-[13px] font-semibold text-slate-900">
                  Location Area <span className="text-red-500">*</span>
                </label>

                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  className={`w-full px-3.5 py-2 rounded-xl border bg-white text-left flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(15,23,42,0.05)] transition-all ${
                    dropdownOpen
                      ? 'border-blue-600 ring-2 ring-blue-600/15 shadow-[0_6px_18px_rgba(37,99,235,0.14)]'
                      : 'border-slate-200 hover:border-slate-300 hover:shadow-[0_4px_14px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    <span
                      className={`text-[14px] truncate ${
                        selectedLocation
                          ? 'text-slate-900 font-semibold'
                          : 'text-slate-400'
                      }`}
                    >
                      {!mounted
                        ? 'Loading locations...'
                        : selectedLocation
                        ? selectedLocation.zone
                          ? `${selectedLocation.name} (${selectedLocation.zone})`
                          : selectedLocation.name
                        : 'Select location area...'}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* All-Locations 2-Column Popover */}
                {dropdownOpen && (
                  <div className="absolute left-0 right-0 mt-2 z-30 rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.24),0_8px_24px_-6px_rgba(15,23,42,0.10)] p-3">
                    {activeLocations.length === 0 ? (
                      <div className="p-4 text-center text-[13px] text-slate-500">
                        No locations added yet. Ask Admin to add locations in the Admin Portal.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto p-0.5">
                        {activeLocations.map((loc) => {
                          const selected = selectedLocationId === loc.id;
                          return (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() => handleSelectLocation(loc.id)}
                              className={`p-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 min-h-[50px] ${
                                selected
                                  ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600/20 shadow-[0_6px_18px_rgba(37,99,235,0.20)]'
                                  : 'bg-white border-slate-200/90 hover:border-blue-400 text-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.06)] hover:shadow-[0_6px_16px_rgba(15,23,42,0.10)] hover:-translate-y-0.5'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[13px] font-bold leading-snug line-clamp-2">
                                  {loc.name}
                                </div>
                                {loc.zone && (
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {loc.zone}
                                  </div>
                                )}
                              </div>
                              {selected && (
                                <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 stroke-[2.5]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Wi-Fi Name */}
              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-slate-900">
                  Wi-Fi Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Wifi className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={wifiName}
                    onChange={(e) => setWifiName(e.target.value)}
                    placeholder="e.g. KIET-SmartCityLab"
                    required
                    className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[14px] text-slate-900 placeholder:text-slate-400 shadow-[0_2px_8px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 transition-all"
                  />
                </div>
              </div>

              {/* 3. Password */}
              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-slate-900">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Wi-Fi password"
                    required
                    className="w-full pl-10 pr-11 py-2 rounded-xl border border-slate-200 bg-white text-[14px] font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 shadow-[0_2px_8px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !selectedLocation ||
                    !wifiName.trim() ||
                    !password.trim()
                  }
                  className="w-full py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-[14px] shadow-[0_10px_24px_-6px_rgba(37,99,235,0.45)] disabled:shadow-none transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Credentials</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Lottie Mascot Below Card */}
      <div
        className="mt-2.5 sm:mt-3 flex items-center justify-center pointer-events-none select-none z-10 shrink-0"
        aria-hidden="true"
      >
        <div className="w-[clamp(88px,15vh,132px)] h-[clamp(88px,15vh,132px)] flex items-center justify-center">
          {mounted && (
            <DotLottieReact
              src="/what-we-build.lottie"
              loop
              autoplay
              className="w-full h-full object-contain"
            />
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
