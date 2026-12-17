import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  findRegisteredStudentById,
  getStudentSessionFromCookies,
  signKioskQrToken,
  verifyKioskQrToken,
  verifyQrToken,
} from '@/lib/studentAuth';

export const dynamic = 'force-dynamic';

export interface AttendanceSession {
  id: string;
  title: string;
  code: string;
  date: string;
  batch?: string;
  isActive: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface AttendanceRecord {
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

function generateSessionCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

export async function GET(req: NextRequest) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'student';

    if (mode === 'kiosk_qr') {
      const { data: sessionRows } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data');
      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const allSessions: AttendanceSession[] = (sessionRows || [])
        .map((r) => ({ ...(r.data as AttendanceSession), id: r.id }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      let active = allSessions.find((s) => s.isActive && s.date === todayStr) || allSessions.find((s) => s.isActive);
      if (!active) {
        const id = `att-sess-${Date.now()}`;
        active = {
          id,
          title: 'Daily Lab Attendance',
          code: generateSessionCode(),
          date: todayStr,
          batch: 'All Batches',
          isActive: true,
          expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
          createdAt: now.toISOString(),
        };
        await supabaseAdmin.from('attendance_sessions').upsert(
          { id, data: active, updated_at: now.toISOString() },
          { onConflict: 'id' }
        );
      }

      const token = signKioskQrToken(active.id, 15);
      return NextResponse.json({
        success: true,
        token,
        expiresInSeconds: 15,
        session: active,
      });
    }

    const [{ data: sessionRows, error: sessErr }, { data: recordRows, error: recErr }] =
      await Promise.all([
        supabaseAdmin.from('attendance_sessions').select('id, data'),
        supabaseAdmin.from('attendance_records').select('id, data'),
      ]);

    if (sessErr?.code === 'PGRST205' || recErr?.code === 'PGRST205') {
      return NextResponse.json({
        success: true,
        setupRequired: true,
        sessions: [],
        records: [],
        activeSessions: [],
        myRecords: [],
        stats: { presentCount: 0, totalSessions: 0, percentage: 0 },
      });
    }

    const sessions: AttendanceSession[] = (sessionRows || [])
      .map((r) => ({ ...(r.data as AttendanceSession), id: r.id }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const records: AttendanceRecord[] = (recordRows || [])
      .map((r) => ({ ...(r.data as AttendanceRecord), id: r.id }))
      .sort((a, b) => (b.markedAt || '').localeCompare(a.markedAt || ''));

    if (mode === 'admin') {
      return NextResponse.json({
        success: true,
        sessions,
        records,
      });
    }

    const studentSession = getStudentSessionFromCookies();
    if (!studentSession) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const now = Date.now();
    const activeSessions = sessions.filter(
      (s) => s.isActive && (!s.expiresAt || new Date(s.expiresAt).getTime() > now)
    );
    const myRecords = records.filter((r) => r.studentId === studentSession.studentId);
    const presentCount = myRecords.filter((r) => r.status === 'present' || r.status === 'late').length;
    const totalSessions = sessions.length;
    const percentage = totalSessions > 0 ? Math.round((presentCount / totalSessions) * 100) : 0;

    return NextResponse.json({
      success: true,
      activeSessions,
      myRecords,
      stats: {
        presentCount,
        totalSessions,
        percentage,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch attendance';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const body = await req.json();
    const action = body?.action as string;

    if (action === 'create_session') {
      const title = String(body?.title || 'Lab Attendance Session').trim();
      const batch = String(body?.batch || 'All Batches').trim();
      const durationMinutes = Math.max(5, Math.min(480, Number(body?.durationMinutes || 60)));
      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000).toISOString();
      const id = `att-sess-${Date.now()}`;
      const code = String(body?.code || generateSessionCode()).trim().toUpperCase();

      const session: AttendanceSession = {
        id,
        title,
        code,
        date: now.toISOString().split('T')[0],
        batch,
        isActive: true,
        expiresAt,
        createdAt: now.toISOString(),
      };

      const { error } = await supabaseAdmin.from('attendance_sessions').upsert(
        { id, data: session, updated_at: now.toISOString() },
        { onConflict: 'id' }
      );
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      return NextResponse.json({ success: true, session });
    }

    if (action === 'close_session') {
      const sessionId = String(body?.sessionId || '');
      if (!sessionId) {
        return NextResponse.json({ success: false, error: 'sessionId required' }, { status: 400 });
      }
      const { data: row } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data')
        .eq('id', sessionId)
        .maybeSingle();

      if (!row) {
        return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
      }

      const updated: AttendanceSession = { ...(row.data as AttendanceSession), isActive: false };
      await supabaseAdmin.from('attendance_sessions').upsert(
        { id: sessionId, data: updated, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      return NextResponse.json({ success: true, session: updated });
    }

    if (action === 'mark_student') {
      const studentSession = getStudentSessionFromCookies();
      if (!studentSession) {
        return NextResponse.json({ success: false, error: 'Please sign in first.' }, { status: 401 });
      }

      const student = await findRegisteredStudentById(studentSession.studentId);
      if (!student) {
        return NextResponse.json({ success: false, error: 'Registered student not found.' }, { status: 403 });
      }

      const code = String(body?.code || '').trim().toUpperCase();
      if (!code) {
        return NextResponse.json({ success: false, error: 'Attendance code is required.' }, { status: 400 });
      }

      const { data: sessionRows } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data');

      const nowMs = Date.now();
      const matchingSession = (sessionRows || [])
        .map((r) => ({ ...(r.data as AttendanceSession), id: r.id }))
        .find(
          (s) =>
            s.isActive &&
            s.code.trim().toUpperCase() === code &&
            (!s.expiresAt || new Date(s.expiresAt).getTime() > nowMs)
        );

      if (!matchingSession) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired attendance code.' },
          { status: 400 }
        );
      }

      const recordId = `${matchingSession.id}__${student.id}`;
      const { data: existing } = await supabaseAdmin
        .from('attendance_records')
        .select('id, data')
        .eq('id', recordId)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({
          success: true,
          alreadyMarked: true,
          message: 'Attendance already marked for this session.',
          record: existing.data,
        });
      }

      const record: AttendanceRecord = {
        id: recordId,
        sessionId: matchingSession.id,
        studentId: student.id,
        rollNo: student.rollNo,
        studentName: student.name,
        batchName: student.batchYear,
        date: matchingSession.date,
        status: 'present',
        markedAt: new Date().toISOString(),
        markedVia: 'student_app',
      };

      const { error } = await supabaseAdmin.from('attendance_records').upsert(
        { id: recordId, data: record, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      return NextResponse.json({
        success: true,
        message: 'Attendance marked Present!',
        record,
      });
    }

    if (action === 'student_scan_kiosk') {
      const studentSession = getStudentSessionFromCookies();
      if (!studentSession) {
        return NextResponse.json({ success: false, error: 'Please sign in first.' }, { status: 401 });
      }

      const student = await findRegisteredStudentById(studentSession.studentId);
      if (!student) {
        return NextResponse.json({ success: false, error: 'Registered student not found.' }, { status: 403 });
      }

      const qrToken = String(body?.qrToken || '').trim();
      const kioskPayload = verifyKioskQrToken(qrToken);
      if (!kioskPayload) {
        return NextResponse.json(
          { success: false, error: 'QR code expired or invalid. Scan the live QR on the lab screen.' },
          { status: 400 }
        );
      }

      const { data: sessRow } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data')
        .eq('id', kioskPayload.sessionId)
        .maybeSingle();

      const targetSession = sessRow
        ? ({ ...(sessRow.data as AttendanceSession), id: sessRow.id } as AttendanceSession)
        : null;

      if (!targetSession) {
        return NextResponse.json({ success: false, error: 'Attendance session not found.' }, { status: 404 });
      }

      const recordId = `${targetSession.id}__${student.id}`;
      const { data: existingRow } = await supabaseAdmin
        .from('attendance_records')
        .select('id, data')
        .eq('id', recordId)
        .maybeSingle();

      const nowIso = new Date().toISOString();

      if (existingRow?.data) {
        const existing = existingRow.data as AttendanceRecord;
        const checkInTime = new Date(existing.checkInAt || existing.markedAt).getTime();
        const elapsedSec = (Date.now() - checkInTime) / 1000;

        if (elapsedSec < 15) {
          return NextResponse.json({
            success: true,
            actionType: 'already_checked_in',
            message: 'Already Checked In!',
            record: existing,
          });
        }

        if (!existing.checkOutAt) {
          const updated: AttendanceRecord = {
            ...existing,
            checkOutAt: nowIso,
          };
          await supabaseAdmin.from('attendance_records').upsert(
            { id: recordId, data: updated, updated_at: nowIso },
            { onConflict: 'id' }
          );
          return NextResponse.json({
            success: true,
            actionType: 'check_out',
            message: 'Checked Out Successfully!',
            record: updated,
          });
        }

        return NextResponse.json({
          success: true,
          actionType: 'already_checked_out',
          message: 'Already Checked Out for today.',
          record: existing,
        });
      }

      const newRecord: AttendanceRecord = {
        id: recordId,
        sessionId: targetSession.id,
        studentId: student.id,
        rollNo: student.rollNo,
        studentName: student.name,
        batchName: student.batchYear,
        date: targetSession.date,
        status: 'present',
        markedAt: nowIso,
        checkInAt: nowIso,
        markedVia: 'qr_scan',
      };

      const { error } = await supabaseAdmin.from('attendance_records').upsert(
        { id: recordId, data: newRecord, updated_at: nowIso },
        { onConflict: 'id' }
      );
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      return NextResponse.json({
        success: true,
        actionType: 'check_in',
        message: 'Checked In! Marked Present.',
        record: newRecord,
      });
    }

    if (action === 'scan_qr') {
      const qrToken = String(body?.qrToken || '').trim();
      const requestedSessionId = String(body?.sessionId || '').trim();

      const payload = verifyQrToken(qrToken);
      if (!payload) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired QR code. Hold the live mobile QR steady.' },
          { status: 400 }
        );
      }

      const student = await findRegisteredStudentById(payload.studentId);
      if (!student) {
        return NextResponse.json(
          { success: false, error: 'Student is not registered in the portal.' },
          { status: 403 }
        );
      }

      const { data: sessionRows } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data');

      const allSessions: AttendanceSession[] = (sessionRows || [])
        .map((r) => ({ ...(r.data as AttendanceSession), id: r.id }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      let targetSession = requestedSessionId
        ? allSessions.find((s) => s.id === requestedSessionId)
        : allSessions.find((s) => s.isActive);

      if (!targetSession) {
        const now = new Date();
        const id = `att-sess-${Date.now()}`;
        targetSession = {
          id,
          title: 'Daily Lab Attendance (QR)',
          code: generateSessionCode(),
          date: now.toISOString().split('T')[0],
          batch: 'All Batches',
          isActive: true,
          expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
          createdAt: now.toISOString(),
        };
        await supabaseAdmin.from('attendance_sessions').upsert(
          { id, data: targetSession, updated_at: now.toISOString() },
          { onConflict: 'id' }
        );
      }

      const recordId = `${targetSession.id}__${student.id}`;
      const { data: existing } = await supabaseAdmin
        .from('attendance_records')
        .select('id, data')
        .eq('id', recordId)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({
          success: true,
          alreadyMarked: true,
          message: `${student.name} (${student.rollNo}) is already marked Present.`,
          student,
          record: existing.data,
          session: targetSession,
        });
      }

      const record: AttendanceRecord = {
        id: recordId,
        sessionId: targetSession.id,
        studentId: student.id,
        rollNo: student.rollNo,
        studentName: student.name,
        batchName: student.batchYear,
        date: targetSession.date,
        status: 'present',
        markedAt: new Date().toISOString(),
        markedVia: 'qr_scan',
      };

      const { error } = await supabaseAdmin.from('attendance_records').upsert(
        { id: recordId, data: record, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      return NextResponse.json({
        success: true,
        alreadyMarked: false,
        message: `${student.name} (${student.rollNo}) marked Present!`,
        student,
        record,
        session: targetSession,
      });
    }

    if (action === 'admin_mark') {
      const sessionId = String(body?.sessionId || '');
      const studentId = String(body?.studentId || '');
      const status = (body?.status || 'present') as 'present' | 'absent' | 'late';
      if (!sessionId || !studentId) {
        return NextResponse.json(
          { success: false, error: 'sessionId and studentId required' },
          { status: 400 }
        );
      }

      const student = await findRegisteredStudentById(studentId);
      if (!student) {
        return NextResponse.json({ success: false, error: 'Student not found' }, { status: 404 });
      }

      const { data: sessRow } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, data')
        .eq('id', sessionId)
        .maybeSingle();

      const sessionDate = (sessRow?.data as AttendanceSession | undefined)?.date || new Date().toISOString().split('T')[0];
      const recordId = `${sessionId}__${studentId}`;
      const record: AttendanceRecord = {
        id: recordId,
        sessionId,
        studentId,
        rollNo: student.rollNo,
        studentName: student.name,
        batchName: student.batchYear,
        date: sessionDate,
        status,
        markedAt: new Date().toISOString(),
        markedVia: 'admin',
      };

      const { error } = await supabaseAdmin.from('attendance_records').upsert(
        { id: recordId, data: record, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      return NextResponse.json({ success: true, record });
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Attendance request failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
