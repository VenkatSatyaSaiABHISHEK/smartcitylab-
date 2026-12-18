'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { usePortalStore } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { logoutUser } from '@/lib/supabaseService';
import { 
  LayoutDashboard, 
  FolderGit2, 
  CheckSquare, 
  Users, 
  Target, 
  Mail, 
  Settings as SettingsIcon,
  Search,
  LogOut,
  ShieldCheck, 
  GraduationCap,
  Layers,
  BookOpen,
  Newspaper,
  Award,
  Wifi,
  Loader2,
  CalendarCheck,
  Smartphone,
  X
} from 'lucide-react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUser, batches, batchInfos, projects, innovators } = usePortalStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const handleGlobalSearchChange = (value: string) => {
    setSearchQuery(value);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('admin-global-search', { detail: value }));
    }
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const quickSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { students: [], cohorts: [], projects: [], faculty: [] };
    return {
      students: batches
        .filter(
          (s) =>
            (s.name || '').toLowerCase().includes(q) ||
            (s.rollNo || '').toLowerCase().includes(q) ||
            (s.batchYear || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      cohorts: batchInfos
        .filter(
          (b) =>
            (b.name || '').toLowerCase().includes(q) ||
            (b.year || '').toLowerCase().includes(q)
        )
        .slice(0, 3),
      projects: projects
        .filter(
          (p) =>
            (p.title || '').toLowerCase().includes(q) ||
            (p.teamName || '').toLowerCase().includes(q)
        )
        .slice(0, 3),
      faculty: innovators
        .filter((f) => (f.name || '').toLowerCase().includes(q))
        .slice(0, 2),
    };
  }, [searchQuery, batches, batchInfos, projects, innovators]);

  const hasQuickResults =
    quickSearchResults.students.length > 0 ||
    quickSearchResults.cohorts.length > 0 ||
    quickSearchResults.projects.length > 0 ||
    quickSearchResults.faculty.length > 0;

  // If on login page `/admin`, render clean without sidebar and avoid attaching listeners
  const isLoginPage = pathname === '/admin';

  // Sync Supabase Auth state once when mounted on admin CRM sub-routes
  useEffect(() => {
    if (isLoginPage) {
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      setIsAuthenticated(false);
      return;
    }

    const applySession = (sessionUser: { email?: string; user_metadata?: Record<string, any> } | null) => {
      setAuthReady(true);
      if (sessionUser) {
        setIsAuthenticated(true);
        const meta = sessionUser.user_metadata || {};
        setUser({
          role: 'super_admin',
          name: meta.full_name || meta.name || sessionUser.email?.split('@')[0] || 'Super Admin',
          email: sessionUser.email || 'admin@kiet.edu',
          avatar: meta.avatar_url || undefined,
        });
      } else {
        setIsAuthenticated(false);
        const nextPath = pathname && pathname.startsWith('/admin') ? `?next=${encodeURIComponent(pathname)}` : '';
        router.replace(`/admin${nextPath}`);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      applySession(data.session?.user ?? null);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session?.user ?? null);
    });

    return () => authListener.subscription.unsubscribe();
  }, [isLoginPage, pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoginPage) {
    return <>{children}</>;
  }

  // Block rendering any admin console UI/data until Supabase Auth verifies a signed-in admin
  if (!authReady || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 font-sans text-center">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-4 shadow-xs">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <h2 className="text-[17px] font-bold text-[#0A0A0A]">
          {!authReady ? 'Verifying Admin Session...' : 'Redirecting to Admin Sign In...'}
        </h2>
        <p className="text-[13px] text-[#6B7280] mt-1 max-w-xs">
          Administrator authentication is required to access the Smart City Lab console.
        </p>
      </div>
    );
  }

  // Full-screen locked kiosk mode: hide admin sidebar & header
  if (pathname === '/admin/attendance/kiosk') {
    return <>{children}</>;
  }

  // Super Admin Navigation Links for all Admin Data pages
  const superAdminLinks = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Attendance', href: '/admin/attendance', icon: CalendarCheck },
    { name: 'Projects', href: '/admin/projects', icon: FolderGit2 },
    { name: 'Approvals', href: '/admin/approvals', icon: CheckSquare },
    { name: 'Students Data', href: '/admin/students', icon: GraduationCap },
    { name: 'Student App & Logins', href: '/admin/student-app', icon: Smartphone },
    { name: 'Batches', href: '/admin/batches', icon: Layers },
    { name: 'Faculty & Mentors', href: '/admin/faculty', icon: Award },
    { name: 'Teams', href: '/admin/teams', icon: Users },
    { name: 'Quests', href: '/admin/quests', icon: Target },
    { name: 'Blogs', href: '/admin/blogs', icon: BookOpen },
    { name: 'News', href: '/admin/news', icon: Newspaper },
    { name: 'Newsletter', href: '/admin/newsletter', icon: Mail },
    { name: 'Network Credentials', href: '/admin/network-credentials', icon: Wifi },
    { name: 'Settings', href: '/admin/settings', icon: SettingsIcon },
  ];

  const isActive = (href: string) => {
    if (href === '/admin/dashboard') return pathname === '/admin/dashboard';
    return pathname.startsWith(href);
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch {
      // ignore
    }
    router.push('/admin');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col md:flex-row font-sans text-[#0A0A0A]">
      
      {/* ===================== LEFT SIDEBAR ===================== */}
      <aside className="w-full md:w-64 bg-white border-r border-[#E5E7EB] flex flex-col md:h-screen md:sticky md:top-0 z-30">
        
        {/* Brand / Logo */}
        <div className="p-5 border-b border-[#E5E7EB]">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0">
              <img src="/smartcity-logo.png" alt="Smart City Lab" className="w-full h-full object-contain" />
            </div>
            <div>
              <span className="text-[16px] font-bold tracking-tight text-[#0A0A0A] block leading-tight">
                KIET Smart City Lab
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 mt-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 border border-blue-200 text-blue-600">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              Super Admin Console
            </span>
          </div>
        </div>

        {/* Sidebar Nav Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {superAdminLinks.map((link) => {
            const active = isActive(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-[14px] font-medium transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white font-semibold shadow-sm shadow-blue-500/20'
                    : 'text-[#0A0A0A] hover:bg-[#F8F9FA] hover:text-[#2563EB]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#6B7280]'}`} />
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Sign Out with real Supabase Logout */}
        <div className="p-4 border-t border-[#E5E7EB]">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-between px-3 py-2 text-[13px] font-medium text-[#6B7280] hover:text-red-600 rounded-lg transition-colors border border-transparent hover:border-red-200 hover:bg-red-50"
          >
            <span>Sign Out</span>
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

      </aside>

      {/* ===================== MAIN CONTENT AREA ===================== */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-[#E5E7EB] px-6 sm:px-8 flex items-center justify-between sticky top-0 z-20">
          
          {/* Search field */}
          <div className="relative w-72 sm:w-96" ref={searchBoxRef}>
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search projects, students, cohorts, faculty..."
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                handleGlobalSearchChange(e.target.value);
                setSearchFocused(true);
              }}
              className="w-full pl-9 pr-8 py-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-[14px] text-[#0A0A0A] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleGlobalSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#9CA3AF] hover:text-[#0A0A0A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-2 rounded-xl bg-white border border-[#E5E7EB] shadow-xl z-40 max-h-80 overflow-y-auto p-2 space-y-2">
                {!hasQuickResults ? (
                  <p className="text-[12.5px] text-[#6B7280] px-3 py-2 text-center">
                    No matching students, cohorts, projects, or faculty.
                  </p>
                ) : (
                  <>
                    {quickSearchResults.students.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          Students
                        </p>
                        {quickSearchResults.students.map((s) => (
                          <Link
                            key={s.id}
                            href={pathname.startsWith('/admin/attendance') ? '/admin/attendance' : '/admin/students'}
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#F8F9FA] text-[13px]"
                          >
                            <span className="font-semibold text-[#0A0A0A] truncate">{s.name}</span>
                            <span className="font-mono text-[11px] text-[#6B7280] ml-2 shrink-0">
                              {s.rollNo}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {quickSearchResults.cohorts.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          Batches & Cohorts
                        </p>
                        {quickSearchResults.cohorts.map((b) => (
                          <Link
                            key={b.id}
                            href="/admin/batches"
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#F8F9FA] text-[13px]"
                          >
                            <span className="font-semibold text-[#0A0A0A] truncate">{b.name}</span>
                            <span className="text-[11px] text-[#2563EB] ml-2 shrink-0">{b.year}</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {quickSearchResults.projects.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          Projects
                        </p>
                        {quickSearchResults.projects.map((p) => (
                          <Link
                            key={p.id}
                            href="/admin/projects"
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#F8F9FA] text-[13px]"
                          >
                            <span className="font-semibold text-[#0A0A0A] truncate">{p.title}</span>
                            <span className="text-[11px] text-[#6B7280] ml-2 shrink-0">{p.teamName}</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {quickSearchResults.faculty.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          Faculty
                        </p>
                        {quickSearchResults.faculty.map((f) => (
                          <Link
                            key={f.id}
                            href="/admin/faculty"
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#F8F9FA] text-[13px]"
                          >
                            <span className="font-semibold text-[#0A0A0A] truncate">{f.name}</span>
                            <span className="text-[11px] text-[#6B7280] ml-2 shrink-0">{f.designation}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Admin Avatar & Profile */}
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-[13px] font-bold text-[#0A0A0A] leading-tight">
                {user?.name || 'Super Admin'}
              </p>
              <p className="text-[11px] text-[#2563EB] font-semibold">
                Super Admin
              </p>
            </div>
            <div className="w-9 h-9 rounded-full border border-blue-200 bg-blue-50 overflow-hidden flex items-center justify-center font-bold text-[13px] text-[#2563EB]">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                (user?.name || 'A').charAt(0).toUpperCase()
              )}
            </div>
          </div>

        </header>

        {/* Dashboard Page Body */}
        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

      </div>

    </div>
  );
}
