'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { usePortalStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Zap,
  Lock,
  ArrowLeft,
  AlertCircle,
  X,
} from 'lucide-react';

interface AttendanceSession {
  id: string;
  title: string;
  code: string;
  date: string;
  batch?: string;
  isActive: boolean;
  expiresAt: string;
  createdAt: string;
}

interface AttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  rollNo: string;
  studentName: string;
  batchName?: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  markedAt: string;
  markedVia: 'student_app' | 'admin' | 'qr_scan';
}

interface ScanBanner {
  type: 'ok' | 'err';
  title: string;
  subtitle: string;
  photoUrl?: string;
}

function playBeep(ok: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = ok ? 880 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.22));
  } catch {
    // ignore
  }
}

export default function AttendanceKioskPage() {
  const router = useRouter();
  const { user, batches: students } = usePortalStore();

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [nowClock, setNowClock] = useState<string>('');

  // Exit password modal state
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [verifyingExit, setVerifyingExit] = useState(false);
  const [exitError, setExitError] = useState<string | null>(null);

  // Camera & QR scanner state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTokenRef = useRef<{ token: string; time: number }>({ token: '', time: 0 });
  const scanningBusyRef = useRef(false);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorMode, setDetectorMode] = useState<'BarcodeDetector' | 'jsQR'>('jsQR');
  const [scanBanner, setScanBanner] = useState<ScanBanner | null>(null);

  useEffect(() => {
    const updateClock = () => setNowClock(new Date().toLocaleTimeString());
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance?mode=admin');
      const data = await res.json();
      if (data?.success) {
        const sessList: AttendanceSession[] = data.sessions || [];
        setSessions(sessList);
        setRecords(data.records || []);
        setSelectedSessionId((prev) => prev || (sessList[0]?.id ?? ''));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 4000);
    return () => clearInterval(interval);
  }, [loadData]);

  const handleQrDetected = useCallback(
    async (rawText: string) => {
      const now = Date.now();
      if (
        rawText === lastTokenRef.current.token &&
        now - lastTokenRef.current.time < 2500
      ) {
        return;
      }
      if (scanningBusyRef.current) return;

      lastTokenRef.current = { token: rawText, time: now };
      scanningBusyRef.current = true;

      try {
        const res = await fetch('/api/attendance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'scan_qr',
            qrToken: rawText,
            sessionId: selectedSessionId || undefined,
          }),
        });
        const data = await res.json();

        if (data?.success) {
          playBeep(true);
          setScanBanner({
            type: 'ok',
            title: data.student?.name || 'Checked In',
            subtitle: `${data.student?.rollNo || ''} • ${new Date().toLocaleTimeString()}`,
            photoUrl: data.student?.photoUrl,
          });
          if (data.session?.id && !selectedSessionId) {
            setSelectedSessionId(data.session.id);
          }
          await loadData();
        } else {
          playBeep(false);
          setScanBanner({
            type: 'err',
            title: 'QR Rejected',
            subtitle: data?.error || 'Invalid or expired QR',
          });
        }
      } catch {
        playBeep(false);
      } finally {
        scanningBusyRef.current = false;
      }
    },
    [selectedSessionId, loadData]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);

      const hasNative = typeof window !== 'undefined' && 'BarcodeDetector' in window;
      let nativeDetector: { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } | null = null;

      if (hasNative) {
        try {
          const BD = (window as unknown as {
            BarcodeDetector: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }).BarcodeDetector;
          nativeDetector = new BD({ formats: ['qr_code'] });
          setDetectorMode('BarcodeDetector');
        } catch {
          nativeDetector = null;
        }
      }

      if (!nativeDetector) {
        setDetectorMode('jsQR');
      }

      const tick = async () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;

        if (video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
          if (nativeDetector) {
            try {
              const codes = await nativeDetector.detect(video);
              if (codes.length > 0 && codes[0].rawValue) {
                handleQrDetected(codes[0].rawValue);
              }
            } catch {
              // ignore
            }
          } else if (canvasRef.current) {
            const canvas = canvasRef.current;
            const targetW = 640;
            const scale = targetW / (video.videoWidth || 640);
            const targetH = Math.round((video.videoHeight || 480) * scale);
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetW, targetH);
              const imgData = ctx.getImageData(0, 0, targetW, targetH);
              const code = jsQR(imgData.data, targetW, targetH, {
                inversionAttempts: 'attemptBoth',
              });
              if (code?.data) {
                handleQrDetected(code.data);
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied';
      setCameraError(msg);
      setCameraOn(false);
    }
  }, [handleQrDetected]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const handleVerifyExit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setExitError('Supabase auth is not configured.');
      return;
    }
    setVerifyingExit(true);
    setExitError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: adminPassword,
      });
      if (error) {
        setExitError('Incorrect admin password.');
        return;
      }
      stopCamera();
      router.push('/admin/attendance');
    } catch {
      setExitError('Verification failed. Please try again.');
    } finally {
      setVerifyingExit(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const selectedSession = sessions.find((s) => s.id === selectedSessionId) || sessions[0];
  const todayRecords = (selectedSession
    ? records.filter((r) => r.sessionId === selectedSession.id)
    : records.filter((r) => r.date === todayStr)
  ).sort((a, b) => (b.markedAt || '').localeCompare(a.markedAt || ''));

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0A0A0A] flex flex-col font-sans">
      {/* Kiosk Top Bar */}
      <header className="bg-white border-b border-[#E5E7EB] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0">
            <img src="/smartcity-logo.png" alt="Smart City Lab" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-[16px] font-bold text-[#0A0A0A] leading-tight">
              KIET Smart City Lab — Attendance Kiosk
            </h1>
            <p className="text-[12px] text-[#6B7280]">
              {todayStr} • {nowClock}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setExitError(null);
            setAdminPassword('');
            setExitModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A0A0A] hover:bg-[#2563EB] text-white text-[13px] font-semibold transition-colors"
        >
          <Lock className="w-3.5 h-3.5" />
          Back to Admin
        </button>
      </header>

      {/* Main 30% Camera + 70% Live Check-Ins */}
      <main className="flex-1 p-5 sm:p-6 flex flex-col lg:flex-row gap-5 items-start max-w-[1600px] w-full mx-auto">
        {/* LEFT 30%: Camera */}
        <Card className="w-full lg:w-[30%] shrink-0 p-4 space-y-3 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#2563EB]" />
              <span className="text-[14px] font-bold text-[#0A0A0A]">QR Scanner</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-100">
              <Zap className="w-3 h-3" />
              {detectorMode}
            </span>
          </div>

          <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#0A0A0A] border border-[#E5E7EB]">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />

            {cameraOn && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-48 h-48 border-2 border-[#2563EB] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.32)]" />
              </div>
            )}

            {!cameraOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 p-4 text-center">
                <CameraOff className="w-8 h-8 mb-2 text-white/60" />
                <p className="text-[12.5px]">{cameraError || 'Camera is paused'}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={cameraOn ? stopCamera : startCamera}
            className={`w-full py-2 px-3 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors ${
              cameraOn
                ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                : 'bg-[#2563EB] text-white hover:bg-blue-700'
            }`}
          >
            {cameraOn ? (
              <>
                <CameraOff className="w-4 h-4" /> Pause Camera
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" /> Start Camera
              </>
            )}
          </button>

          {scanBanner && (
            <div
              className={`p-3 rounded-xl border flex items-center gap-3 ${
                scanBanner.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {scanBanner.photoUrl && (
                <img
                  src={scanBanner.photoUrl}
                  alt={scanBanner.title}
                  className="w-10 h-10 rounded-full object-cover border border-white shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-bold truncate">{scanBanner.title}</p>
                <p className="text-[11.5px] opacity-85 truncate">{scanBanner.subtitle}</p>
              </div>
            </div>
          )}
        </Card>

        {/* RIGHT 70%: Live Check-In Details */}
        <Card className="w-full lg:w-[70%] p-5 space-y-4 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-[18px] font-bold text-[#0A0A0A]">
                Checked-In Students ({todayRecords.length} / {students.length})
              </h2>
              <p className="text-[12.5px] text-[#6B7280]">
                {selectedSession ? `${selectedSession.title} • ${selectedSession.date}` : 'Auto-creates today’s session on first QR scan'}
              </p>
            </div>
          </div>

          {todayRecords.length === 0 ? (
            <div className="py-16 text-center text-[#6B7280] text-[14px]">
              Waiting for students to scan their rotating mobile QR code...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2.5 px-3 font-semibold">Student</th>
                    <th className="py-2.5 px-3 font-semibold">Roll No</th>
                    <th className="py-2.5 px-3 font-semibold">Batch</th>
                    <th className="py-2.5 px-3 font-semibold">Check-In Time</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {todayRecords.map((rec) => {
                    const st = students.find((s) => s.id === rec.studentId);
                    return (
                      <tr key={rec.id} className="border-b border-[#F3F4F6] hover:bg-[#F9FAFB]">
                        <td className="py-2.5 px-3 font-medium text-[#0A0A0A] flex items-center gap-2.5">
                          <img
                            src={st?.photoUrl || '/smartcity-logo.png'}
                            alt={rec.studentName}
                            className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB]"
                          />
                          <span>{rec.studentName}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#374151]">{rec.rollNo}</td>
                        <td className="py-2.5 px-3 text-[#6B7280]">{rec.batchName || st?.batchYear || '—'}</td>
                        <td className="py-2.5 px-3 font-mono text-[#0A0A0A]">
                          {new Date(rec.markedAt).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> {rec.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>

      {/* Admin Password Modal to Exit Kiosk */}
      {exitModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-sm p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#2563EB]" />
                <h3 className="text-[16px] font-bold text-[#0A0A0A]">Admin Password Required</h3>
              </div>
              <button
                type="button"
                onClick={() => setExitModalOpen(false)}
                className="p-1 rounded-lg text-[#6B7280] hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13px] text-[#6B7280]">
              Enter the password for <strong>{user.email}</strong> to exit Attendance Kiosk and return to the Admin Console.
            </p>

            {exitError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{exitError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyExit} className="space-y-3">
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-[13.5px] focus:outline-none focus:border-[#2563EB]"
                required
                autoFocus
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setExitModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="flex-1"
                  disabled={verifyingExit}
                  icon={<ArrowLeft className="w-3.5 h-3.5" />}
                >
                  {verifyingExit ? 'Verifying...' : 'Unlock & Return'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
