'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  Home, 
  QrCode,
  Users, 
  User, 
  Bell,
  LogOut,
  Loader2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { usePortalStore } from '@/lib/store';
import QuickSubmitModal from '@/components/shared/QuickSubmitModal';
import Button from '@/components/shared/Button';
import PwaInstallPrompt from '@/components/shared/PwaInstallPrompt';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser } = usePortalStore();
  const [quickSubmitOpen, setQuickSubmitOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const isLoginPage = pathname === '/student/login';

  useEffect(() => {
    if (isLoginPage) {
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    fetch('/api/student/auth')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.authenticated && data?.student && !data?.mustResetPassword) {
          setAuthenticated(true);
          setAuthReady(true);
          setUser({
            role: 'student',
            name: data.student.name,
            email: data.student.email || `${data.student.rollNo}@kiet.edu`,
            rollNo: data.student.rollNo,
            avatar: data.student.photoUrl,
            teamId: data.student.teamId,
            teamName: data.student.teamName,
          });
        } else {
          setAuthenticated(false);
          setAuthReady(true);
          router.replace('/student/login');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAuthenticated(false);
        setAuthReady(true);
        router.replace('/student/login');
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginPage, pathname, router, setUser]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!authReady || !authenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 font-sans text-center">
        <Loader2 className="w-6 h-6 text-[#2563EB] animate-spin mb-3" />
        <p className="text-[13px] text-[#6B7280] font-medium">
          {!authReady ? 'Verifying Student Session...' : 'Redirecting to Student Sign In...'}
        </p>
      </div>
    );
  }

  const handleSignOut = async () => {
    await fetch('/api/student/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
    router.replace('/student/login');
  };

  const isActive = (href: string) => {
    if (href === '/student/dashboard') return pathname === '/student/dashboard';
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0A0A0A] flex flex-col font-sans pb-24 md:pb-0">
      
      {/* ===================== DESKTOP & MOBILE TOP HEADER ===================== */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-xl border-b border-[#E5E7EB]/80 shadow-[0_1px_12px_rgba(0,0,0,0.03)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        
        {/* Brand logo & student badge */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/student/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50/70 border border-blue-100 p-1 flex items-center justify-center shrink-0">
              <img src="/smartcity-logo.png" alt="Smart City Lab" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0">
              <span className="text-[15px] sm:text-[16px] font-bold text-[#0A0A0A] tracking-tight block truncate leading-tight">
                KIET Smart City Lab
              </span>
              <span className="text-[11px] font-medium text-[#6B7280] block truncate leading-tight sm:hidden">
                {user.rollNo || 'Student Portal'}
              </span>
            </div>
          </Link>
          <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border border-blue-100 bg-blue-50/80 text-[#2563EB] shrink-0">
            {user.teamName || 'Student Portal'}
          </span>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-6">
          <Link
            href="/student/dashboard"
            className={`text-[14px] font-medium transition-colors ${
              isActive('/student/dashboard') ? 'text-[#2563EB]' : 'text-[#6B7280] hover:text-[#0A0A0A]'
            }`}
          >
            Home
          </Link>
          <Link
            href="/student/qr"
            className={`text-[14px] font-medium transition-colors flex items-center gap-1.5 ${
              isActive('/student/qr') ? 'text-[#2563EB]' : 'text-[#6B7280] hover:text-[#0A0A0A]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            QR Pass
          </Link>
          <Link
            href="/student/team"
            className={`text-[14px] font-medium transition-colors ${
              isActive('/student/team') ? 'text-[#2563EB]' : 'text-[#6B7280] hover:text-[#0A0A0A]'
            }`}
          >
            Team
          </Link>
          <Link
            href="/student/profile"
            className={`text-[14px] font-medium transition-colors ${
              isActive('/student/profile') ? 'text-[#2563EB]' : 'text-[#6B7280] hover:text-[#0A0A0A]'
            }`}
          >
            Profile & ID
          </Link>
        </nav>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {/* Quick Submit button on Desktop */}
          <Button
            variant="primary"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => setQuickSubmitOpen(true)}
          >
            + Quick Submit
          </Button>

          {/* Notifications bell */}
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="p-2 rounded-lg text-[#6B7280] hover:text-[#0A0A0A] hover:bg-[#F8F9FA] transition-colors relative"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            <span className="w-2 h-2 rounded-full bg-[#2563EB] absolute top-2 right-2" />
          </button>

          {/* User Avatar */}
          <Link href="/student/profile" className="flex items-center gap-2">
            <img
              src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80'}
              alt={user.name}
              className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB]"
            />
          </Link>

          {/* Sign Out */}
          <button
            onClick={handleSignOut}
            className="p-2 rounded-lg text-[#6B7280] hover:text-red-600 hover:bg-red-50 transition-colors"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        </div>

      </header>

      {/* Notifications Drawer Dropdown */}
      {notificationsOpen && (
        <div className="fixed top-16 right-4 sm:right-8 z-50 w-80 bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
            <h4 className="text-[14px] font-bold text-[#0A0A0A]">Push Notifications</h4>
            <span className="text-[11px] text-[#2563EB]">Mark all read</span>
          </div>
          <div className="space-y-2 text-left">
            <div className="p-2.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-[13px] space-y-0.5">
              <p className="font-semibold text-[#0A0A0A]">Live Attendance QR Ready</p>
              <p className="text-[#6B7280] text-[12px]">Open the QR tab below to check in at the lab scanner.</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 sm:p-6 lg:p-8">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.div>
      </main>

      {/* ===================== MOBILE BOTTOM TAB BAR ===================== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-[#E5E7EB] px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around">
        
        {/* Tab 1: Home */}
        <Link
          href="/student/dashboard"
          className={`flex flex-col items-center py-1 px-3 rounded-xl transition-colors ${
            isActive('/student/dashboard') ? 'text-[#2563EB]' : 'text-[#6B7280]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 font-semibold">Home</span>
        </Link>

        {/* Tab 2: Dedicated QR Pass */}
        <Link
          href="/student/qr"
          className={`flex flex-col items-center py-1 px-4 rounded-xl transition-colors ${
            isActive('/student/qr')
              ? 'text-[#2563EB] bg-blue-50/80'
              : 'text-[#6B7280]'
          }`}
        >
          <QrCode className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 font-semibold">QR</span>
        </Link>

        {/* Tab 3: Team */}
        <Link
          href="/student/team"
          className={`flex flex-col items-center py-1 px-3 rounded-xl transition-colors ${
            isActive('/student/team') ? 'text-[#2563EB]' : 'text-[#6B7280]'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 font-semibold">Team</span>
        </Link>

        {/* Tab 4: Profile */}
        <Link
          href="/student/profile"
          className={`flex flex-col items-center py-1 px-3 rounded-xl transition-colors ${
            isActive('/student/profile') ? 'text-[#2563EB]' : 'text-[#6B7280]'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 font-semibold">Profile</span>
        </Link>

      </nav>

      {/* Web APK Install Prompt */}
      <PwaInstallPrompt />

      {/* Shared Quick Submit Modal */}
      <QuickSubmitModal
        isOpen={quickSubmitOpen}
        onClose={() => setQuickSubmitOpen(false)}
      />

    </div>
  );
}
