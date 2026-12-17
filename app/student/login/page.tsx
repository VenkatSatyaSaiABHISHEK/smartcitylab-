'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { usePortalStore } from '@/lib/store';
import {
  ShieldCheck,
  AlertCircle,
  Loader2,
  KeyRound,
  Download,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';

export default function StudentLoginPage() {
  const router = useRouter();
  const { setUser } = usePortalStore();

  const [step, setStep] = useState<'login' | 'reset'>('login');
  const [checking, setChecking] = useState(true);
  const [rollNo, setRollNo] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/student/auth')
      .then((r) => r.json())
      .then((data) => {
        if (data?.authenticated && data?.student) {
          setUser({
            role: 'student',
            name: data.student.name,
            email: data.student.email || `${data.student.rollNo}@kiet.edu`,
            rollNo: data.student.rollNo,
            avatar: data.student.photoUrl,
            teamId: data.student.teamId,
            teamName: data.student.teamName,
          });
          if (data.mustResetPassword) {
            setRollNo(data.student.rollNo);
            setStep('reset');
            setChecking(false);
          } else {
            router.replace('/student/dashboard');
          }
        } else {
          setChecking(false);
        }
      })
      .catch(() => setChecking(false));
  }, [router, setUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/student/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          rollNo: rollNo.trim(),
          password,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Unable to sign in.');
        return;
      }

      setUser({
        role: 'student',
        name: data.student.name,
        email: data.student.email || `${data.student.rollNo}@kiet.edu`,
        rollNo: data.student.rollNo,
        avatar: data.student.photoUrl,
        teamId: data.student.teamId,
        teamName: data.student.teamName,
      });

      if (data.mustResetPassword) {
        setSuccessMsg('First-time login verified. Please set a new password to continue.');
        setStep('reset');
      } else {
        setSuccessMsg('Signed in! Redirecting to your portal...');
        router.replace('/student/dashboard');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/student/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset-password',
          rollNo: rollNo.trim(),
          currentPassword: password,
          newPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not update password.');
        return;
      }

      setSuccessMsg('Password updated! Entering Student Portal...');
      setTimeout(() => router.replace('/student/dashboard'), 400);
    } catch {
      setErrorMsg('Network error while resetting password.');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6">
        <Loader2 className="w-6 h-6 text-[#2563EB] animate-spin mb-3" />
        <p className="text-[13px] text-[#6B7280] font-medium">Checking Student Session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-[#0A0A0A]">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5 justify-center">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E5E7EB] p-1.5 flex items-center justify-center shadow-xs">
              <img src="/smartcity-logo.png" alt="KIET Smart City Lab" className="w-full h-full object-contain" />
            </div>
            <span className="text-[20px] font-bold tracking-tight text-[#0A0A0A]">
              KIET Smart City Lab
            </span>
          </Link>
          <p className="text-[13px] text-[#6B7280]">
            Student Attendance &amp; Research Portal
          </p>
        </div>

        <Card className="p-6 sm:p-7 space-y-5 bg-white">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5E7EB]">
            {step === 'login' ? (
              <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            ) : (
              <KeyRound className="w-5 h-5 text-[#2563EB]" />
            )}
            <div>
              <h1 className="text-[18px] font-bold text-[#0A0A0A]">
                {step === 'login' ? 'Student Sign In' : 'Reset Your Password'}
              </h1>
              <p className="text-[12px] text-[#6B7280]">
                {step === 'login'
                  ? 'Registered students only — first-time password is your Roll Number.'
                  : `Set a private password for Roll No. ${rollNo}`}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-700 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {step === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label="Roll Number"
                placeholder="e.g. 2300290100098"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                required
                autoComplete="username"
              />
              <Input
                label="Password"
                type="password"
                placeholder="Enter password (or Roll Number on first login)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign In with Roll Number'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <Input
                label="New Password"
                type="password"
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Saving Password...' : 'Save New Password & Continue'}
              </Button>
            </form>
          )}
        </Card>

        {/* Download Android APK Card */}
        <Card className="p-4 bg-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 p-1.5 flex items-center justify-center shrink-0">
              <img src="/smartcity-logo.png" alt="Smart City APK" className="w-full h-full object-contain" />
            </div>
            <div>
              <p className="text-[13.5px] font-bold text-[#0A0A0A] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#2563EB]" />
                Smart City Lab Android App
              </p>
              <p className="text-[11.5px] text-[#6B7280]">
                Mark attendance, upload photo &amp; view team
              </p>
            </div>
          </div>
          <a
            href="/api/apk/download"
            download="SmartCityLab.apk"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0A0A] hover:bg-[#2563EB] text-white text-[12.5px] font-semibold transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download APK
          </a>
        </Card>
      </div>
    </div>
  );
}
