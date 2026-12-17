'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { usePortalStore } from '@/lib/store';
import { QrCode, Users, FolderGit2, CheckCircle2, Clock, Sparkles, ArrowRight } from 'lucide-react';

interface MyAttendanceRecord {
  id: string;
  sessionId: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  markedAt: string;
  checkInAt?: string;
  checkOutAt?: string;
}

export default function StudentDashboardPage() {
  const { user, teams, projects } = usePortalStore();

  const [myRecords, setMyRecords] = useState<MyAttendanceRecord[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({
    presentCount: 0,
    totalSessions: 0,
    percentage: 0,
  });

  const loadAttendance = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setMyRecords(data.myRecords || []);
        if (data.stats) setAttendanceStats(data.stats);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const currentTeam = user.teamId ? teams.find((t) => t.id === user.teamId) : undefined;
  const assignedProject = currentTeam
    ? projects.find((p) => p.teamName === currentTeam.name)
    : undefined;

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecord = myRecords.find((r) => r.date === todayStr);
  const firstName = (user.name || 'Student').split(' ')[0];

  return (
    <div className="space-y-6 text-left max-w-2xl mx-auto">
      {/* Apple / Google style clean greeting */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="pt-1 space-y-1.5"
      >
        <p className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB]">
          KIET Smart City Lab
        </p>
        <h1 className="text-[30px] sm:text-[34px] font-bold tracking-tight text-[#0A0A0A] leading-tight">
          Hello, {firstName}
        </h1>
        <p className="text-[14px] text-[#6B7280]">
          Roll No. <span className="font-mono font-medium text-[#0A0A0A]">{user.rollNo || '—'}</span>
          {currentTeam ? ` • ${currentTeam.name}` : ''}
        </p>
      </motion.div>

      {/* Primary Action Card: Scan Lab QR */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.05 }}
        className="rounded-3xl bg-gradient-to-br from-[#0A0A0A] via-[#111827] to-[#1E3A8A] text-white p-6 shadow-lg space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              <Sparkles className="w-3.5 h-3.5" />
              Lab Attendance
            </span>
            <h2 className="text-[20px] font-bold tracking-tight">
              {todayRecord?.checkOutAt
                ? 'Checked Out for Today'
                : todayRecord
                  ? 'Checked In Today'
                  : 'Ready to Check In'}
            </h2>
            <p className="text-[13px] text-white/75">
              {todayRecord
                ? `In: ${new Date(todayRecord.checkInAt || todayRecord.markedAt).toLocaleTimeString()}${
                    todayRecord.checkOutAt
                      ? ` • Out: ${new Date(todayRecord.checkOutAt).toLocaleTimeString()}`
                      : ''
                  }`
                : 'Scan the rotating QR on the lab screen to mark your attendance.'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <QrCode className="w-6 h-6 text-white" />
          </div>
        </div>

        <Link
          href="/student/qr"
          className="w-full py-3 px-4 rounded-2xl bg-white text-[#0A0A0A] hover:bg-blue-50 font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors"
        >
          <QrCode className="w-4 h-4 text-[#2563EB]" />
          {todayRecord && !todayRecord.checkOutAt ? 'Scan QR to Check Out' : 'Scan Attendance QR'}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </motion.div>

      {/* Clean Attendance Stats */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 space-y-1">
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-[12px] font-medium">Attendance Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-[26px] font-bold text-[#0A0A0A] leading-tight">
            {attendanceStats.totalSessions > 0 ? `${attendanceStats.percentage}%` : '—'}
          </div>
          <p className="text-[11.5px] text-[#6B7280]">
            {attendanceStats.presentCount} of {attendanceStats.totalSessions} sessions
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 space-y-1">
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-[12px] font-medium">Today&apos;s Status</span>
            <Clock className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-[20px] font-bold text-[#0A0A0A] leading-tight pt-1">
            {todayRecord ? (todayRecord.checkOutAt ? 'Completed' : 'In Lab') : 'Not Marked'}
          </div>
          <p className="text-[11.5px] text-[#6B7280]">
            {todayRecord
              ? new Date(todayRecord.checkInAt || todayRecord.markedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Scan QR at lab'}
          </p>
        </div>
      </div>

      {/* Team & Project (clean empty state until assigned) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-[14.5px] font-bold text-[#0A0A0A]">Assigned Team</h3>
          </div>
          {currentTeam ? (
            <div className="text-[13px] space-y-0.5">
              <p className="font-semibold text-[#0A0A0A]">{currentTeam.name}</p>
              <p className="text-[#6B7280]">Lead: {currentTeam.teamLead?.name || 'TBA'}</p>
            </div>
          ) : (
            <p className="text-[13px] text-[#6B7280]">
              Coming soon — your team will be assigned by the lab admin.
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-2">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-[14.5px] font-bold text-[#0A0A0A]">Assigned Project</h3>
          </div>
          {assignedProject ? (
            <div className="text-[13px] space-y-0.5">
              <p className="font-semibold text-[#0A0A0A]">{assignedProject.title}</p>
              <p className="text-[#6B7280]">{assignedProject.tagline}</p>
            </div>
          ) : (
            <p className="text-[13px] text-[#6B7280]">
              Coming soon — your project will be added later.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
