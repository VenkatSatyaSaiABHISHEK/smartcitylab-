'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import MemberAvatar from '@/components/shared/MemberAvatar';
import { usePortalStore } from '@/lib/store';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Download,
  AlertTriangle,
  QrCode,
  Users,
  Search,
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

export default function AdminAttendanceOverviewPage() {
  const { batches: students, batchInfos } = usePortalStore();

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'late' | 'absent'>('all');

  useEffect(() => {
    const handleGlobalSearch = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (typeof custom.detail === 'string') {
        setSearch(custom.detail);
      }
    };
    window.addEventListener('admin-global-search', handleGlobalSearch);
    return () => window.removeEventListener('admin-global-search', handleGlobalSearch);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance?mode=admin');
      const data = await res.json();
      if (data?.setupRequired) {
        setSetupRequired(true);
      } else if (data?.success) {
        setSetupRequired(false);
        setSessions(data.sessions || []);
        setRecords(data.records || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000);
    return () => clearInterval(interval);
  }, [loadData]);

  const dateRecords = useMemo(
    () => records.filter((r) => r.date === selectedDate),
    [records, selectedDate]
  );
  const uniquePresentIds = new Set(
    dateRecords
      .filter((r) => r.status === 'present' || r.status === 'late')
      .map((r) => r.studentId)
  );
  const presentTodayCount = uniquePresentIds.size;
  const attendancePct =
    students.length > 0 ? Math.round((presentTodayCount / students.length) * 100) : 0;

  const availableBatchYears = useMemo(() => {
    const set = new Set<string>();
    batchInfos.forEach((b) => {
      if (b.year) set.add(b.year);
    });
    students.forEach((st) => {
      if (st.batchYear) set.add(st.batchYear);
    });
    return Array.from(set);
  }, [batchInfos, students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      const rec = dateRecords.find((r) => r.studentId === st.id);
      const currentStatus = rec?.status || 'absent';

      const matchesBatch = batchFilter === 'all' || st.batchYear === batchFilter;
      const matchesStatus = statusFilter === 'all' || currentStatus === statusFilter;
      const matchesSearch =
        !q ||
        (st.name || '').toLowerCase().includes(q) ||
        (st.rollNo || '').toLowerCase().includes(q) ||
        (st.batchYear || '').toLowerCase().includes(q) ||
        (st.email || '').toLowerCase().includes(q) ||
        (st.teamName || '').toLowerCase().includes(q) ||
        (st.domain || '').toLowerCase().includes(q) ||
        currentStatus.toLowerCase().includes(q);

      return matchesBatch && matchesStatus && matchesSearch;
    });
  }, [students, dateRecords, search, batchFilter, statusFilter]);

  const handleManualMark = async (
    studentId: string,
    status: 'present' | 'absent' | 'late'
  ) => {
    let targetSession = sessions.find((s) => s.date === selectedDate);
    if (!targetSession) {
      const createRes = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_session',
          title: `Lab Attendance (${selectedDate})`,
          batch: 'All Batches',
          durationMinutes: 480,
        }),
      });
      const created = await createRes.json();
      targetSession = created?.session;
    }
    if (!targetSession) return;

    await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'admin_mark',
        sessionId: targetSession.id,
        studentId,
        status,
      }),
    });
    await loadData();
  };

  const exportCsv = () => {
    const rows = [
      ['Roll No', 'Name', 'Batch', 'Status', 'Check-in Time', 'Method'],
      ...filteredStudents.map((st) => {
        const rec = dateRecords.find((r) => r.studentId === st.id);
        return [
          st.rollNo,
          st.name,
          st.batchYear || '',
          rec?.status || 'absent',
          rec?.markedAt ? new Date(rec.markedAt).toLocaleString() : '',
          rec?.markedVia || '',
        ];
      }),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header with Launch Attendance button in top-right */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-[24px] font-bold text-[#0A0A0A] flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-[#2563EB]" />
            Attendance Overview
          </h1>
          <p className="text-[13.5px] text-[#6B7280] mt-0.5">
            View today&apos;s attendance summary or launch the password-locked QR Attendance Kiosk.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="secondary"
            size="sm"
            onClick={loadData}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={exportCsv}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Export CSV
          </Button>
          <Link href="/admin/attendance/kiosk">
            <Button
              variant="primary"
              size="md"
              icon={<QrCode className="w-4 h-4" />}
            >
              Launch Attendance
            </Button>
          </Link>
        </div>
      </div>

      {setupRequired && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[13px] flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Run SQL schema first</p>
            <p>
              Execute <code>supabase/attendance_schema.sql</code> in Supabase Dashboard → SQL Editor to enable attendance storage.
            </p>
          </div>
        </div>
      )}

      {/* Today's Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Students Came Today</span>
            <Users className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-[28px] font-bold text-[#0A0A0A] mt-2">
            {presentTodayCount} <span className="text-[16px] font-medium text-[#6B7280]">/ {students.length}</span>
          </div>
        </Card>

        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Attendance Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-[28px] font-bold text-emerald-600 mt-2">{attendancePct}%</div>
        </Card>

        <Card className="p-5 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#6B7280]">Selected Date</span>
            <CalendarCheck className="w-4 h-4 text-[#2563EB]" />
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="mt-2 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[14px] font-semibold text-[#0A0A0A] w-full"
          />
        </Card>
      </div>

      {/* Attendance Register Table */}
      <Card className="p-5 space-y-4 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[16px] font-bold text-[#0A0A0A]">
              Attendance Sheet ({selectedDate})
            </h2>
            <span className="text-[12px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {filteredStudents.length} of {students.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll no, batch, team..."
                className="w-full pl-9 pr-8 py-2 rounded-lg border border-[#E5E7EB] bg-white text-[13px] text-[#0A0A0A] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-[#2563EB]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear attendance search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#9CA3AF] hover:text-[#0A0A0A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {availableBatchYears.length > 0 && (
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px] font-medium text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="all">All Batches</option>
                {availableBatchYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'present' | 'late' | 'absent')
              }
              className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-[12.5px] font-medium text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">All Statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="absent">Absent</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-[13px] text-[#6B7280] py-8 text-center">Loading today&apos;s attendance...</p>
        ) : filteredStudents.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F8F9FA] space-y-2.5">
            <Users className="w-8 h-8 text-[#9CA3AF] mx-auto" />
            <p className="text-[14px] font-semibold text-[#0A0A0A]">
              {students.length === 0
                ? 'No students enrolled yet'
                : 'No students match your search or filters'}
            </p>
            {(search || batchFilter !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setBatchFilter('all');
                  setStatusFilter('all');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-[12.5px] font-semibold text-[#2563EB] hover:bg-blue-50 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Reset search & filters
              </button>
            )}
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
                  <th className="py-2.5 px-3 font-semibold text-right">Mark</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => {
                  const rec = dateRecords.find((r) => r.studentId === st.id);
                  const status = rec?.status || 'absent';
                  return (
                    <tr key={st.id} className="border-b border-[#F3F4F6] hover:bg-[#F9FAFB]">
                      <td className="py-2.5 px-3 font-medium text-[#0A0A0A]">
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar
                            name={st.name}
                            photoUrl={st.photoUrl}
                            role={st.role}
                            size="sm"
                            isLead={Boolean(st.isTeamLead || st.role === 'Team Lead')}
                          />
                          <span>{st.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#374151]">{st.rollNo}</td>
                      <td className="py-2.5 px-3 text-[#6B7280]">{st.batchYear || '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-[#374151]">
                        {rec?.markedAt ? new Date(rec.markedAt).toLocaleTimeString() : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {status === 'present' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Present
                          </span>
                        ) : status === 'late' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3" /> Late
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                            <XCircle className="w-3 h-3" /> Absent
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1.5">
                        <button
                          onClick={() => handleManualMark(st.id, 'present')}
                          className="px-2.5 py-1 rounded text-[11.5px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        >
                          Present
                        </button>
                        <button
                          onClick={() => handleManualMark(st.id, 'late')}
                          className="px-2.5 py-1 rounded text-[11.5px] font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100"
                        >
                          Late
                        </button>
                        <button
                          onClick={() => handleManualMark(st.id, 'absent')}
                          className="px-2.5 py-1 rounded text-[11.5px] font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                          Absent
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
