'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import QrScanner from 'qr-scanner';
import { motion } from 'framer-motion';
import { Camera, CameraOff, CheckCircle2, AlertCircle, ShieldCheck, ImagePlus } from 'lucide-react';
import { usePortalStore } from '@/lib/store';

interface ScanResult {
  type: 'ok' | 'err';
  title: string;
  subtitle: string;
}

export default function StudentQrScannerPage() {
  const { user } = usePortalStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const busyRef = useRef(false);
  const startingRef = useRef(false);
  const lastTokenRef = useRef<{ token: string; time: number }>({ token: '', time: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  const stopCamera = useCallback(() => {
    if (scannerRef.current) {
      try {
        scannerRef.current.stop();
        scannerRef.current.destroy();
      } catch {
        // ignore cleanup errors
      }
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
    if (startingRef.current) return;
    startingRef.current = true;
    setCameraError(null);
    setScanResult(null);

    try {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setCameraError('Camera requires HTTPS. Please open https://www.kietscl.tech/student/qr');
        return;
      }

      if (!navigator?.mediaDevices?.getUserMedia) {
        setCameraError('Live camera API is unavailable in this browser. Use "Scan via Camera Photo" below.');
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      if (scannerRef.current) {
        try {
          scannerRef.current.stop();
          scannerRef.current.destroy();
        } catch {
          // ignore
        }
        scannerRef.current = null;
      }

      const scanner = new QrScanner(
        video,
        (result) => {
          if (result?.data) handleDetected(result.data);
        },
        {
          preferredCamera: 'environment',
          maxScansPerSecond: 20,
          highlightScanRegion: false,
          highlightCodeOutline: false,
          returnDetailedScanResult: true,
        }
      );

      scanner.setInversionMode('both');
      scannerRef.current = scanner;
      await scanner.start();
      setCameraOn(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Camera access was denied.';
      setCameraError(
        msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')
          ? 'Camera permission blocked. Allow camera access in browser site settings, or use "Scan via Camera Photo" below.'
          : msg
      );
      setCameraOn(false);
    } finally {
      startingRef.current = false;
    }
  }, [handleDetected]);

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      if (result?.data) {
        await handleDetected(result.data);
      } else {
        setScanResult({
          type: 'err',
          title: 'No QR Found',
          subtitle: 'Could not detect a QR code in that photo. Try again closer to the screen.',
        });
      }
    } catch {
      setScanResult({
        type: 'err',
        title: 'No QR Found',
        subtitle: 'Could not detect a QR code in that photo. Try again closer to the screen.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    startCamera();

    const onVisibility = () => {
      // Do not stop camera while permission prompt is opening
      if (document.visibilityState === 'hidden' && !startingRef.current) {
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
              <p className="text-[13px] text-white/85 leading-relaxed">
                {cameraError
                  ? cameraError
                  : scanResult?.type === 'ok'
                    ? 'Attendance recorded. Camera paused for security.'
                    : 'Tap Open Camera to scan the lab QR.'}
              </p>
              <div className="flex flex-col gap-2 w-full max-w-[220px]">
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2.5 rounded-full bg-[#2563EB] text-white text-[13px] font-semibold"
                >
                  {scanResult?.type === 'ok' ? 'Scan Again' : 'Open Camera'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Scan via Camera Photo
                </button>
              </div>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handlePhotoScan}
        />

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
