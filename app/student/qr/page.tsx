'use client';

import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { motion } from 'framer-motion';
import { QrCode, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePortalStore } from '@/lib/store';

const ROTATE_SECONDS = 15;

export default function StudentQrPage() {
  const { user } = usePortalStore();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(ROTATE_SECONDS);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshQr = useCallback(async () => {
    try {
      const res = await fetch('/api/student/qr', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.token) {
        const url = await QRCode.toDataURL(data.token, {
          width: 300,
          margin: 3,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#0A0A0A',
            light: '#FFFFFF',
          },
        });
        setQrDataUrl(url);
        setCountdown(ROTATE_SECONDS);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshQr();
    const refreshTimer = setInterval(refreshQr, ROTATE_SECONDS * 1000);
    const tickTimer = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : ROTATE_SECONDS));
    }, 1000);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(tickTimer);
    };
  }, [refreshQr]);

  const progressPct = Math.round((countdown / ROTATE_SECONDS) * 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-md mx-auto space-y-5 text-center pt-1"
    >
      {/* Student Identity Pill */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex items-center gap-3.5 text-left shadow-xs">
        <img
          src={user.avatar || '/smartcity-logo.png'}
          alt={user.name}
          className="w-12 h-12 rounded-xl object-cover border border-[#E5E7EB] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-[16px] font-bold text-[#0A0A0A] truncate">{user.name}</h1>
          <p className="text-[12.5px] font-mono text-[#6B7280] truncate">
            Roll: {user.rollNo || '—'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          Live
        </span>
      </div>

      {/* Large High-Contrast Rotating QR Card */}
      <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 sm:p-7 shadow-sm space-y-5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-bold text-[#0A0A0A] flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#2563EB]" />
            Attendance QR Pass
          </span>
          <button
            type="button"
            onClick={refreshQr}
            className="inline-flex items-center gap-1.5 text-[#2563EB] font-semibold hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {countdown}s
          </button>
        </div>

        <div className="flex items-center justify-center">
          {loading || !qrDataUrl ? (
            <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col items-center justify-center gap-2 animate-pulse">
              <QrCode className="w-8 h-8 text-[#9CA3AF]" />
              <span className="text-[12.5px] text-[#6B7280]">Generating live QR...</span>
            </div>
          ) : (
            <motion.div
              key={qrDataUrl}
              initial={{ opacity: 0.6, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              className="p-3 bg-white rounded-2xl border-2 border-[#0A0A0A]/10 shadow-inner"
            >
              <img
                src={qrDataUrl}
                alt="Live Attendance QR"
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
              />
            </motion.div>
          )}
        </div>

        {/* Countdown Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2563EB] transition-all duration-1000 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[12px] text-[#6B7280]">
            Hold your phone in front of the lab scanner. QR refreshes automatically every {ROTATE_SECONDS}s.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
