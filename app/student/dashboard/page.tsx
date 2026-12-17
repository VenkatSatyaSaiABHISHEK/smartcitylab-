'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import StudentQrPass from '@/components/shared/StudentQrPass';
import { usePortalStore } from '@/lib/store';
import { Video, ExternalLink, CalendarCheck, CheckCircle2, AlertCircle, Download, Smartphone, Users, FolderGit2 } from 'lucide-react';

interface ActiveSessionItem {
  id: string;
  title: string;
  code: string;
  date: string;
  batch?: string;
  expiresAt: string;
}

interface MyAttendanceRecord {
  id: string;
  sessionId: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  markedAt: string;
}

export default function StudentDashboardPage() {
  const { user, tasks, teams, projects } = usePortalStore();

  const [attendanceCode, setAttendanceCode] = useState('');
  const [submittingAttendance, setSubmittingAttendance] = useState(false);
  const [attendanceMsg, setAttendanceMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionItem[]>([]);
  const [myRecords, setMyRecords] = useState<MyAttendanceRecord[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({ presentCount: 0, totalSessions: 0, percentage: 0 });

  const loadAttendance = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setActiveSessions(data.activeSessions || []);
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

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceCode.trim()) return;
    setSubmittingAttendance(true);
    setAttendanceMsg(null);
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_student', code: attendanceCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAttendanceMsg({ type: 'err', text: data.error || 'Could not mark attendance.' });
      } else {
        setAttendanceMsg({ type: 'ok', text: data.message || 'Attendance marked Present!' });
        setAttendanceCode('');
        await loadAttendance();
      }
    } catch {
      setAttendanceMsg({ type: 'err', text: 'Network error while marking attendance.' });
    } finally {
      setSubmittingAttendance(false);
    }
  };

  const currentTeam = user.teamId ? teams.find((t) => t.id === user.teamId) : undefined;
  const assignedProject = currentTeam
    ? projects.find((p) => p.teamName === currentTeam.name)
    : undefined;
  const pendingTasks = tasks.filter((t) => t.status === 'pending');

  return (
    <div className="space-y-6 text-left">
      
      {/* 1. Plain Greeting Header */}
      <div className="pb-2 border-b border-[#E5E7EB]">
        <h1 className="text-[28px] sm:text-[32px] font-bold text-[#0A0A0A] tracking-tight">
          Hello, {user.name}
        </h1>
        <p className="text-[14px] text-[#6B7280] mt-1">
          {currentTeam ? currentTeam.name : 'Team Unassigned'} • Roll: {user.rollNo || '—'}
        </p>
      </div>

      {/* 2. Small Row of Quick Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4 text-left">
          <span className="text-[24px] sm:text-[28px] font-bold text-[#0A0A0A] block leading-none">
            {attendanceStats.totalSessions > 0 ? `${attendanceStats.percentage}%` : '—'}
          </span>
          <span className="text-[12px] text-[#6B7280] font-medium mt-1.5 block">
            Lab Attendance ({attendanceStats.presentCount}/{attendanceStats.totalSessions})
          </span>
        </Card>

        <Card className="p-4 text-left">
          <span className="text-[24px] sm:text-[28px] font-bold text-[#0A0A0A] block leading-none">
            {pendingTasks.length}
          </span>
          <span className="text-[12px] text-[#6B7280] font-medium mt-1.5 block">
            Pending Tasks
          </span>
        </Card>

        <Card className="p-4 text-left">
          <span className="text-[24px] sm:text-[28px] font-bold text-[#0A0A0A] block leading-none">
            {myRecords.length}
          </span>
          <span className="text-[12px] text-[#6B7280] font-medium mt-1.5 block">
            Sessions Attended
          </span>
        </Card>
      </div>

      {/* 2.5 Live Attendance Check-In & APK Download */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#2563EB]" />
              <h2 className="text-[16px] font-bold text-[#0A0A0A]">Mark Lab Attendance</h2>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-100">
              {activeSessions.length} Active
            </span>
          </div>

          {attendanceMsg && (
            <div
              className={`p-2.5 rounded-lg text-[12.5px] flex items-center gap-2 border ${
                attendanceMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {attendanceMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{attendanceMsg.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div className="shrink-0">
              <StudentQrPass />
            </div>
            <div className="flex-1 w-full space-y-3">
              <form onSubmit={handleMarkAttendance} className="flex flex-col gap-2">
                <input
                  type="text"
                  value={attendanceCode}
                  onChange={(e) => setAttendanceCode(e.target.value.toUpperCase())}
                  placeholder="Or enter 6-digit code"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-[13.5px] focus:outline-none focus:border-[#2563EB]"
                  required
                />
                <Button type="submit" variant="primary" size="sm" disabled={submittingAttendance}>
                  {submittingAttendance ? 'Marking...' : 'Mark Present'}
                </Button>
              </form>
              {activeSessions.length > 0 ? (
                <p className="text-[12px] text-[#6B7280]">
                  Active session: <span className="font-semibold text-[#0A0A0A]">{activeSessions[0].title}</span>
                </p>
              ) : (
                <p className="text-[12px] text-[#6B7280]">
                  Show your Live QR to the admin camera to check in automatically.
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 p-1.5 flex items-center justify-center shrink-0">
              <img src="/smartcity-logo.png" alt="Smart City Lab APK" className="w-full h-full object-contain" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#0A0A0A] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#2563EB]" />
                Download Android APK
              </h2>
              <p className="text-[12.5px] text-[#6B7280] mt-0.5">
                Install the official KIET Smart City Lab app on Android to mark attendance, upload your photo, and view your team.
              </p>
            </div>
          </div>
          <a
            href="/api/apk/download"
            download="SmartCityLab.apk"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A0A0A] hover:bg-[#2563EB] text-white text-[13px] font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            Download SmartCityLab.apk
          </a>
        </Card>
      </div>

      {/* 2.6 Assigned Team & Project (empty until assigned by admin) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-[15px] font-bold text-[#0A0A0A]">Assigned Team</h3>
          </div>
          {currentTeam ? (
            <div className="text-[13px] text-[#374151] space-y-1">
              <p className="font-semibold text-[#0A0A0A]">{currentTeam.name}</p>
              <p className="text-[#6B7280]">Team Lead: {currentTeam.teamLead?.name || 'TBA'}</p>
            </div>
          ) : (
            <p className="text-[13px] text-[#6B7280]">
              No team assigned yet — your team will be assigned by the lab admin.
            </p>
          )}
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-[15px] font-bold text-[#0A0A0A]">Assigned Project</h3>
          </div>
          {assignedProject ? (
            <div className="text-[13px] text-[#374151] space-y-1">
              <p className="font-semibold text-[#0A0A0A]">{assignedProject.title}</p>
              <p className="text-[#6B7280]">{assignedProject.tagline}</p>
            </div>
          ) : (
            <p className="text-[13px] text-[#6B7280]">
              No project assigned yet — your project will be added later by the lab admin.
            </p>
          )}
        </Card>
      </div>

      {/* 3. Card Showing Today's Classes/Updates and Pending Task Submissions */}
      <Card className="space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-[17px] font-bold text-[#0A0A0A]">
              Today&apos;s Lab Schedule & Pending Tasks
            </h2>
            <p className="text-[13px] text-[#6B7280]">
              Complete your daily work and upload the required 30-second learning video.
            </p>
          </div>
          <span className="text-[12px] font-semibold text-[#2563EB] bg-[#F8F9FA] px-2.5 py-1 rounded border border-[#E5E7EB]">
            Today
          </span>
        </div>

        {/* Schedule item */}
        <div className="space-y-3">
          <div className="p-3.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-between text-[13px]">
            <div className="space-y-0.5">
              <span className="font-semibold text-[#0A0A0A] block">
                Lab Session: Edge IoT Sensor Calibration
              </span>
              <span className="text-[#6B7280]">Room 304, Innovation Block • In-person attendance required</span>
            </div>
            <span className="font-medium text-[#0A0A0A]">3:30 PM – 5:00 PM</span>
          </div>
        </div>

        {/* Pending Tasks List */}
        <div className="space-y-3 pt-2">
          <h3 className="text-[14px] font-bold text-[#0A0A0A]">
            Pending Task Video Submissions ({pendingTasks.length})
          </h3>

          {pendingTasks.length === 0 ? (
            <p className="text-[13px] text-[#6B7280]">No pending assignments. You are all caught up!</p>
          ) : (
            <div className="space-y-3">
              {pendingTasks.map((task) => (
                <div
                  key={task.id}
                  className="p-4 rounded-lg border border-[#E5E7EB] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-left">
                    <h4 className="text-[15px] font-bold text-[#0A0A0A]">{task.title}</h4>
                    <p className="text-[13px] text-[#6B7280]">{task.description}</p>
                    <p className="text-[12px] text-[#6B7280]">
                      Assigned by: {task.assignedBy} • Deadline: <span className="text-[#0A0A0A] font-medium">{task.deadline}</span>
                    </p>
                  </div>

                  <Link href={`/student/submit?taskId=${task.id}`}>
                    <Button variant="primary" size="sm" icon={<Video className="w-3.5 h-3.5" />}>
                      Upload 30s Video
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* 4. Card with the Fixed Team Meeting Link */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 text-left">
          <div className="flex items-center gap-2">
            <h2 className="text-[17px] font-bold text-[#0A0A0A]">
              Fixed Team Standup Room
            </h2>
            <span className="text-[11px] font-medium text-[#10B981] bg-[#F8F9FA] px-2 py-0.5 rounded border border-[#E5E7EB]">
              Active Link
            </span>
          </div>
          <p className="text-[13px] text-[#6B7280]">
            Daily sync at 4:30 PM with Team Lead <strong className="text-[#0A0A0A]">{currentTeam?.teamLead?.name || 'TBA'}</strong>.
          </p>
          <p className="text-[12px] font-mono text-[#2563EB]">
            {currentTeam?.meetingLink || 'https://meet.google.com/scl-smartcity-sync'}
          </p>
        </div>

        <a
          href={currentTeam?.meetingLink || 'https://meet.google.com/scl-smartcity-sync'}
          target="_blank"
          rel="noreferrer"
        >
          <Button variant="outline" size="md" icon={<ExternalLink className="w-4 h-4" />}>
            Join Meeting
          </Button>
        </a>
      </Card>

      {/* 5. SCL Space Studio Workspace Card */}
      <Card className="bg-gradient-to-r from-indigo-50/50 via-white to-blue-50/30 border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 text-left">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6366F1] bg-indigo-100/70 px-2.5 py-0.5 rounded-full">
              SCL Space Studio
            </span>
            <span className="text-[11px] text-[#6B7280]">
              Laptop & Desktop Optimized
            </span>
          </div>
          <h3 className="text-[17px] font-bold text-[#0A0A0A]">
            Write & Publish Research Documentation
          </h3>
          <p className="text-[13px] text-[#6B7280]">
            Use the mouse formatting toolbar, architecture templates, and publish directly as {user.name} or {currentTeam?.name || 'your team'} to the public portal.
          </p>
        </div>

        <Link href="/workspace">
          <Button variant="primary" size="md" className="bg-[#6366F1] hover:bg-indigo-700 text-white shrink-0">
            Launch SCL Space Studio →
          </Button>
        </Link>
      </Card>

    </div>
  );
}