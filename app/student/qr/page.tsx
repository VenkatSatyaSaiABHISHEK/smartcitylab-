'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import QrScanner from 'qr-scanner';
import { motion } from 'framer-motion';
import { Camera, CameraOff, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { usePortalStore } from '@/lib/store';

interface ScanResult {
  type: 'ok' | 'err';
  title: string;
  subtitle: string;
}

export default function StudentQrScannerPage() {
  const { user } = usePortalStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const busyRef = useRef(false);
  const lastTokenRef = useRef<{ token: string; time: number }>({ token: '', time: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  const stopCamera = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current.destroy();
      scannerRef.current = null;
    }
    setCameraOn(false);
  }, []);

  const handleDetected = useCallback(async (rawText: string) => {
    const now = Date.now();
    if (rawText === lastTokenRef.current.token && now - lastTokenRef.current.time < 2500) {
      return;
    }
    if (busyRef.current) return;

    lastTokenRef.current = { token: rawText, time: now };
    busyRef.current = true;

    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'student_scan_kiosk',
          qrToken: rawText,
        }),
      });
      const data = await res.json();

      if (res.ok && data?.success) {
        const rec = data.record;
        const timeStr = rec?.checkOutAt
          ? `Out: ${new Date(rec.checkOutAt).toLocaleTimeString()}`
          : `In: ${new Date(rec?.checkInAt || rec?.markedAt || Date.now()).toLocaleTimeString()}`;

        setScanResult({
          type: 'ok',
          title: data.message || 'Attendance Marked!',
          subtitle: `${user.name} (${user.rollNo || ''}) • ${timeStr}`,
        });
        // Pause camera briefly after a successful scan for privacy & battery
        stopCamera();
      } else {
        setScanResult({
          type: 'err',
          title: 'Scan Not Accepted',
          subtitle: data?.error || 'Please scan the live QR displayed on the lab screen.',
        });
      }
    } catch {
      setScanResult({
        type: 'err',
        title: 'Network Error',
        subtitle: 'Could not reach server. Please try again.',
      });
    } finally {
      busyRef.current = false;
    }
  }, [stopCamera, user.name, user.rollNo]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setScanResult(null);
    const video = videoRef.current;
    if (!video) return;

    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current.destroy();
      scannerRef.current = null;
    }

    try {
      const scanner = new QrScanner(
        video,
        (result) => {
          if (result?.data) handleDetected(result.data);
        },
        {
          preferredCamera: 'environment',
          maxScansPerSecond: 25,
          highlightScanRegion: false,
          highlightCodeOutline: false,
          calculateScanRegion: (v) => ({
            x: 0,
            y: 0,
            width: v.videoWidth || 1280,
            height: v.videoHeight || 720,
          }),
          returnDetailedScanResult: true,
        }
      );

      scanner.setInversionMode('both');
      scannerRef.current = scanner;
      await scanner.start();
      setCameraOn(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Camera access was denied.';
      setCameraError(msg);
      setCameraOn(false);
    }
  }, [handleDetected]);

  // Open camera only while this tab is visible & mounted; auto-stop on tab switch/background
  useEffect(() => {
    startCamera();

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopCamera();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="max-w-md mx-auto space-y-5"
    >
      <div className="space-y-1">
        <h1 className="text-[22px] font-bold tracking-tight text-[#0A0A0A]">
          Scan Lab QR
        </h1>
        <p className="text-[13px] text-[#6B7280]">
          Point your camera at the rotating QR on the lab screen to Check In or Check Out.
        </p>
      </div>

      {/* Camera Card */}
      <div className="bg-white rounded-3xl border border-[#E5E7EB] p-4 shadow-sm space-y-3.5">
        <div className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[#0A0A0A]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {!cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/90 p-5 text-center gap-3 bg-[#0A0A0A]/90">
              {scanResult?.type === 'ok' ? (
                <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              ) : (
                <CameraOff className="w-9 h-9 text-white/60" />
              )}
              <p className="text-[13px] text-white/80">
                {cameraError
                  ? cameraError
                  : scanResult?.type === 'ok'
                    ? 'Attendance recorded. Camera paused for security.'
                    : 'Camera paused for privacy.'}
              </p>
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2 rounded-full bg-[#2563EB] text-white text-[13px] font-semibold"
              >
                {scanResult?.type === 'ok' ? 'Scan Again' : 'Open Camera'}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[12px] text-[#6B7280] px-1">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Camera auto-closes when you leave this tab
          </span>
          <button
            type="button"
            onClick={cameraOn ? stopCamera : startCamera}
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB]"
          >
            {cameraOn ? (
              <>
                <CameraOff className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" /> Start
              </>
            )}
          </button>
        </div>
      </div>

      {/* Result Banner */}
      {scanResult && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-2xl border flex items-start gap-3 ${
            scanResult.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {scanResult.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="text-[14px] font-bold">{scanResult.title}</p>
            <p className="text-[12.5px] opacity-85 mt-0.5">{scanResult.subtitle}</p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
