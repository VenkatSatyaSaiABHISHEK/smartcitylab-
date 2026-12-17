'use client';

import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { QrCode, RefreshCw } from 'lucide-react';

export default function StudentQrPass() {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(15);
  const [rollNo, setRollNo] = useState<string>('');

  const refreshQr = useCallback(async () => {
    try {
      const res = await fetch('/api/student/qr');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.token) {
        const url = await QRCode.toDataURL(data.token, {
          width: 220,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#0A0A0A',
            light: '#FFFFFF',
          },
        });
        setQrDataUrl(url);
        setRollNo(data.student?.rollNo || '');
        setCountdown(15);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshQr();
    const refreshTimer = setInterval(refreshQr, 15000);
    const tickTimer = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 15));
    }, 1000);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(tickTimer);
    };
  }, [refreshQr]);

  return (
    <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-2.5">
      <div className="flex items-center justify-between w-full text-[12px]">
        <span className="font-bold text-[#0A0A0A] flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5 text-[#2563EB]" />
          Live Attendance QR
        </span>
        <button
          type="button"
          onClick={refreshQr}
          className="inline-flex items-center gap-1 text-[#2563EB] font-semibold hover:underline"
        >
          <RefreshCw className="w-3 h-3" />
          {countdown}s
        </button>
      </div>

      {qrDataUrl ? (
        <div className="p-2 bg-white rounded-xl border border-[#E5E7EB]">
          <img
            src={qrDataUrl}
            alt="Live Attendance QR"
            className="w-40 h-40 object-contain"
          />
        </div>
      ) : (
        <div className="w-40 h-40 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[12px] text-[#6B7280]">
          Generating QR...
        </div>
      )}

      <p className="text-[11px] text-[#6B7280] text-center">
        Show this rotating QR to the lab scanner {rollNo ? `(${rollNo})` : ''}
      </p>
    </div>
  );
}
