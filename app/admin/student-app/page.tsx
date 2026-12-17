'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { usePortalStore } from '@/lib/store';
import {
  Smartphone,
  Copy,
  Check,
  Download,
  Users,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface StudentCredStat {
  studentId: string;
  rollNo: string;
  mustResetPassword: boolean;
  hasCustomPassword: boolean;
  lastLoginAt: string | null;
  loginCount: number;
  passwordUpdatedAt: string | null;
}

interface ApkDownloadLog {
  id: string;
  studentId: string | null;
  rollNo: string | null;
  downloadedAt: string;
  userAgent: string;
}

export default function AdminStudentAppPage() {
  const { batches: students } = usePortalStore();

  const [origin, setOrigin] = useState('');
  const [copiedApk, setCopiedApk] = useState(false);
  const [copiedLogin, setCopiedLogin] = useState(false);
  const [totalDownloads, setTotalDownloads] = useState(0);
  const [credentials, setCredentials] = useState<StudentCredStat[]>([]);
  const [downloads, setDownloads] = useState<ApkDownloadLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [filter, setFilter] = useState<'all' | 'logged_in' | 'not_logged_in'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/student-app');
      const data = await res.json();
      if (data?.success) {
        setSetupRequired(Boolean(data.setupRequired));
        setTotalDownloads(Number(data.totalDownloads || 0));
        setCredentials(data.credentials || []);
        setDownloads(data.downloads || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 10000);
    return () => clearInterval(interval);
  }, [loadStats]);

  const apkShareUrl = origin ? `${origin}/api/apk/download` : '/api/apk/download';
  const studentLoginUrl = origin ? `${origin}/student/login` : '/student/login';

  const copyText = async (text: string, which: 'apk' | 'login') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'apk') {
        setCopiedApk(true);
        setTimeout(() => setCopiedApk(false), 2000);
      } else {
        setCopiedLogin(true);
        setTimeout(() => setCopiedLogin(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  const loggedInCount = credentials.filter((c) => Boolean(c.lastLoginAt) || c.hasCustomPassword).length;
  const customPwdCount = credentials.filter((c) => c.hasCustomPassword).length;

  const filteredStudents = students.filter((st) => {
    const cred = credentials.find((c) => c.studentId === st.id);
    const isLogged = Boolean(cred?.lastLoginAt || cred?.hasCustomPassword);
    if (filter === 'logged_in' && !isLogged) return false;
    if (filter === 'not_logged_in' && isLogged) return false;

    const q = search.trim().toLowerCase();
    return (
      !q ||
      st.name.toLowerCase().includes(q) ||
      st.rollNo.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-[24px] font-bold text-[#0A0A0A] flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-[#2563EB]" />
            Student App &amp; Logins
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-0.5">
            Share the Android APK download link, track how many members downloaded it, and see who has logged in.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={loadStats}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {setupRequired && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[13px] flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Run SQL schema to enable tracking</p>
            <p>
              Execute <code>supabase/attendance_schema.sql</code> in Supabase Dashboard → SQL Editor to create <code>student_credentials</code> and <code>apk_downloads</code>.
            </p>
          </div>
        </div>
      )}

      {/* Top Shareable Links Card */}
      <Card className="p-5 bg-white space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#2563EB]">
              Shareable Student Web App Link (Auto-prompts Web APK Install)
            </span>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <input
                type="text"
                readOnly
                value={studentLoginUrl}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-[13px] font-mono text-[#0A0A0A]"
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() => copyText(studentLoginUrl, 'login')}
                icon={copiedLogin ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              >
                {copiedLogin ? 'Copied!' : 'Copy Student Link'}
              </Button>
            </div>
          </div>

          <div className="space-y-1 lg:w-80 min-w-0">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#6B7280]">
              Direct Android APK (Optional)
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={apkShareUrl}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-[13px] font-mono text-[#0A0A0A]"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyText(apkShareUrl, 'apk')}
                icon={copiedApk ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              >
                {copiedApk ? 'Copied!' : 'Copy'}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Total APK Downloads</span>
            <Download className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-[28px] font-bold text-[#0A0A0A] mt-2">{totalDownloads}</div>
        </Card>

        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Students Logged In</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-[28px] font-bold text-emerald-600 mt-2">
            {loggedInCount} <span className="text-[16px] font-medium text-[#6B7280]">/ {students.length}</span>
          </div>
        </Card>

        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Password Reset Done</span>
            <KeyRound className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-[28px] font-bold text-[#0A0A0A] mt-2">
            {customPwdCount} <span className="text-[16px] font-medium text-[#6B7280]">/ {students.length}</span>
          </div>
        </Card>
      </div>

      {/* Student Login Status Table */}
      <Card className="p-5 space-y-4 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold ${
                filter === 'all' ? 'bg-[#2563EB] text-white' : 'bg-[#F3F4F6] text-[#374151]'
              }`}
            >
              All ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('logged_in')}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold ${
                filter === 'logged_in' ? 'bg-[#2563EB] text-white' : 'bg-[#F3F4F6] text-[#374151]'
              }`}
            >
              Logged In ({loggedInCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('not_logged_in')}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold ${
                filter === 'not_logged_in' ? 'bg-[#2563EB] text-white' : 'bg-[#F3F4F6] text-[#374151]'
              }`}
            >
              Not Logged In ({Math.max(0, students.length - loggedInCount)})
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name or roll no..."
            className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-[13px] w-full sm:w-64"
          />
        </div>

        {loading ? (
          <p className="text-[13px] text-[#6B7280] py-8 text-center">Loading student login status...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2.5 px-3 font-semibold">Student</th>
                  <th className="py-2.5 px-3 font-semibold">Roll No</th>
                  <th className="py-2.5 px-3 font-semibold">Batch</th>
                  <th className="py-2.5 px-3 font-semibold">Login Status</th>
                  <th className="py-2.5 px-3 font-semibold">Password</th>
                  <th className="py-2.5 px-3 font-semibold">Last Login</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => {
                  const cred = credentials.find((c) => c.studentId === st.id);
                  const isLogged = Boolean(cred?.lastLoginAt || cred?.hasCustomPassword);
                  return (
                    <tr key={st.id} className="border-b border-[#F3F4F6] hover:bg-[#F9FAFB]">
                      <td className="py-2.5 px-3 font-medium text-[#0A0A0A] flex items-center gap-2.5">
                        <img
                          src={st.photoUrl || '/smartcity-logo.png'}
                          alt={st.name}
                          className="w-7 h-7 rounded-full object-cover border border-[#E5E7EB]"
                        />
                        <span>{st.name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#374151]">{st.rollNo}</td>
                      <td className="py-2.5 px-3 text-[#6B7280]">{st.batchYear || '—'}</td>
                      <td className="py-2.5 px-3">
                        {isLogged ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Logged In ({cred?.loginCount || 1}x)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                            <Clock className="w-3 h-3" /> Never Logged In
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {cred?.hasCustomPassword ? (
                          <span className="text-[12px] font-semibold text-[#2563EB]">Custom Password</span>
                        ) : (
                          <span className="text-[12px] text-[#6B7280]">Default (Roll No)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-[#374151]">
                        {cred?.lastLoginAt ? new Date(cred.lastLoginAt).toLocaleString() : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recent APK Downloads */}
      <Card className="p-5 space-y-3 bg-white">
        <h2 className="text-[16px] font-bold text-[#0A0A0A]">
          Recent APK Downloads ({downloads.length})
        </h2>
        {downloads.length === 0 ? (
          <p className="text-[13px] text-[#6B7280] py-4">
            No APK downloads recorded yet. Share the link above with your students.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2 px-3 font-semibold">Downloaded At</th>
                  <th className="py-2 px-3 font-semibold">Student / Source</th>
                  <th className="py-2 px-3 font-semibold">Device / Browser</th>
                </tr>
              </thead>
              <tbody>
                {downloads.slice(0, 25).map((dl) => (
                  <tr key={dl.id} className="border-b border-[#F3F4F6]">
                    <td className="py-2 px-3 font-mono text-[#0A0A0A]">
                      {new Date(dl.downloadedAt).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#374151]">
                      {dl.rollNo ? `Roll: ${dl.rollNo}` : 'Shared Link (Guest)'}
                    </td>
                    <td className="py-2 px-3 text-[#6B7280] truncate max-w-md">
                      {dl.userAgent}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
