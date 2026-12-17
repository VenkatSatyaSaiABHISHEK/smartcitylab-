'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { usePortalStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import {
  CheckCircle2,
  QrCode,
  RefreshCw,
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
  checkInAt?: string;
  checkOutAt?: string;
  markedVia: 'student_app' | 'admin' | 'qr_scan';
}

const QR_ROTATE_SEC = 10;

export default function AttendanceKioskPage() {
  const router = useRouter();
  const { user, batches: students } = usePortalStore();

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [nowClock, setNowClock] = useState<string>('');

  // Rotating Kiosk QR state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(QR_ROTATE_SEC);

  // Exit password modal state
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [verifyingExit, setVerifyingExit] = useState(false);
  const [exitError, setExitError] = useState<string | null>(null);

  useEffect(() => {
    const updateClock = () => setNowClock(new Date().toLocaleTimeString());
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  const refreshKioskQr = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance?mode=kiosk_qr', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && data.token) {
        const url = await QRCode.toDataURL(data.token, {
          width: 340,
          margin: 3,
          errorCorrectionLevel: 'M',
          color: { dark: '#0A0A0A', light: '#FFFFFF' },
        });
        setQrDataUrl(url);
        setCountdown(QR_ROTATE_SEC);
        if (data.session?.id) {
          setSelectedSessionId((prev) => prev || data.session.id);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance?mode=admin', { cache: 'no-store' });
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
    refreshKioskQr();
    const qrTimer = setInterval(refreshKioskQr, QR_ROTATE_SEC * 1000);
    const tickTimer = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : QR_ROTATE_SEC));
    }, 1000);
    return () => {
      clearInterval(qrTimer);
      clearInterval(tickTimer);
    };
  }, [refreshKioskQr]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, [loadData]);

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

  const progressPct = Math.round((countdown / QR_ROTATE_SEC) * 100);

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

      {/* Main 30% Rotating QR + 70% Live Check-In / Check-Out Details */}
      <main className="flex-1 p-5 sm:p-6 flex flex-col lg:flex-row gap-5 items-start max-w-[1600px] w-full mx-auto">
        {/* LEFT 30%: Auto-Rotating Kiosk QR */}
        <Card className="w-full lg:w-[30%] shrink-0 p-5 space-y-4 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#2563EB]" />
              <span className="text-[14px] font-bold text-[#0A0A0A]">Scan to Check-In / Out</span>
            </div>
            <button
              type="button"
              onClick={refreshKioskQr}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563EB] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {countdown}s
            </button>
          </div>

          <div className="flex items-center justify-center bg-[#F8F9FA] rounded-2xl p-4 border border-[#E5E7EB]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Live Attendance Kiosk QR"
                className="w-full max-w-[280px] aspect-square object-contain rounded-xl bg-white p-2"
              />
            ) : (
              <div className="w-full max-w-[280px] aspect-square rounded-xl bg-white flex items-center justify-center text-[13px] text-[#6B7280]">
                Generating QR...
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[12px] text-[#6B7280] text-center">
              Students scan this QR from their mobile app. Auto-rotates every {QR_ROTATE_SEC}s.
            </p>
          </div>
        </Card>

        {/* RIGHT 70%: Live Check-In & Check-Out Details */}
        <Card className="w-full lg:w-[70%] p-5 space-y-4 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="text-[18px] font-bold text-[#0A0A0A]">
                Live Attendance ({todayRecords.length} / {students.length})
              </h2>
              <p className="text-[12.5px] text-[#6B7280]">
                {selectedSession ? `${selectedSession.title} • ${selectedSession.date}` : 'Today’s Session'}
              </p>
            </div>
          </div>

          {todayRecords.length === 0 ? (
            <div className="py-16 text-center text-[#6B7280] text-[14px]">
              Waiting for students to scan the QR code from their mobile app...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2.5 px-3 font-semibold">Student</th>
                    <th className="py-2.5 px-3 font-semibold">Roll No</th>
                    <th className="py-2.5 px-3 font-semibold">Batch</th>
                    <th className="py-2.5 px-3 font-semibold">Check-In</th>
                    <th className="py-2.5 px-3 font-semibold">Check-Out</th>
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
                          {new Date(rec.checkInAt || rec.markedAt).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#6B7280]">
                          {rec.checkOutAt ? new Date(rec.checkOutAt).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> {rec.checkOutAt ? 'Checked Out' : rec.status}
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
