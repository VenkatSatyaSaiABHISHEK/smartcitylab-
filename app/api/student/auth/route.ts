import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
  STUDENT_COOKIE_NAME,
  findRegisteredStudentById,
  findRegisteredStudentByRollNo,
  getStudentSessionFromCookies,
  hashPassword,
  signStudentToken,
  verifyPassword,
} from '@/lib/studentAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = getStudentSessionFromCookies();
    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    const student = await findRegisteredStudentById(session.studentId);
    if (!student) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    let mustResetPassword = session.mustResetPassword;
    if (supabaseAdmin) {
      const { data: credRow } = await supabaseAdmin
        .from('student_credentials')
        .select('data')
        .eq('id', student.id)
        .maybeSingle();
      if (credRow?.data) {
        mustResetPassword = Boolean(credRow.data.mustResetPassword);
      } else {
        mustResetPassword = true;
      }
    }

    return NextResponse.json({
      authenticated: true,
      mustResetPassword,
      student,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Session check failed';
    return NextResponse.json({ authenticated: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body?.action as string;

    if (action === 'logout') {
      const res = NextResponse.json({ success: true });
      res.cookies.delete(STUDENT_COOKIE_NAME);
      return res;
    }

    if (action === 'login') {
      const rollNo = String(body?.rollNo || '').trim();
      const password = String(body?.password || '');

      if (!rollNo || !password) {
        return NextResponse.json(
          { success: false, error: 'Roll number and password are required.' },
          { status: 400 }
        );
      }

      if (!supabaseAdmin) {
        return NextResponse.json(
          { success: false, error: 'Supabase is not configured on the server.' },
          { status: 500 }
        );
      }

      const student = await findRegisteredStudentByRollNo(rollNo);
      if (!student) {
        return NextResponse.json(
          {
            success: false,
            error: 'Roll number is not registered in the Smart City Lab student portal.',
          },
          { status: 403 }
        );
      }

      const { data: credRow, error: credErr } = await supabaseAdmin
        .from('student_credentials')
        .select('data')
        .eq('id', student.id)
        .maybeSingle();

      if (credErr && credErr.code === 'PGRST205') {
        return NextResponse.json(
          {
            success: false,
            error: 'Database setup incomplete: run supabase/attendance_schema.sql in Supabase SQL Editor.',
          },
          { status: 500 }
        );
      }

      let mustResetPassword = true;

      if (credRow?.data?.passwordHash) {
        const valid = verifyPassword(password, credRow.data.passwordHash);
        if (!valid) {
          return NextResponse.json(
            { success: false, error: 'Invalid roll number or password.' },
            { status: 401 }
          );
        }
        mustResetPassword = Boolean(credRow.data.mustResetPassword);
      } else {
        // First-time login: default password is the student's roll number
        const expectedInitial = student.rollNo.trim().toLowerCase();
        if (password.trim().toLowerCase() !== expectedInitial) {
          return NextResponse.json(
            {
              success: false,
              error: 'First-time login requires your Roll Number as the initial password.',
            },
            { status: 401 }
          );
        }
        mustResetPassword = true;
      }

      const nowIso = new Date().toISOString();
      await supabaseAdmin.from('student_credentials').upsert(
        {
          id: student.id,
          data: {
            ...(credRow?.data || {}),
            studentId: student.id,
            rollNo: student.rollNo,
            mustResetPassword,
            lastLoginAt: nowIso,
            loginCount: Number(credRow?.data?.loginCount || 0) + 1,
          },
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );

      const token = signStudentToken({
        studentId: student.id,
        rollNo: student.rollNo,
        mustResetPassword,
      });

      const res = NextResponse.json({
        success: true,
        mustResetPassword,
        student,
      });
      res.cookies.set(STUDENT_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    }

    if (action === 'reset-password') {
      if (!supabaseAdmin) {
        return NextResponse.json(
          { success: false, error: 'Supabase is not configured.' },
          { status: 500 }
        );
      }

      const session = getStudentSessionFromCookies();
      const rollNoInput = String(body?.rollNo || session?.rollNo || '').trim();
      const currentPassword = String(body?.currentPassword || '');
      const newPassword = String(body?.newPassword || '');

      if (!rollNoInput || !newPassword) {
        return NextResponse.json(
          { success: false, error: 'Roll number and new password are required.' },
          { status: 400 }
        );
      }

      if (newPassword.length < 6) {
        return NextResponse.json(
          { success: false, error: 'New password must be at least 6 characters long.' },
          { status: 400 }
        );
      }

      const student = session
        ? await findRegisteredStudentById(session.studentId)
        : await findRegisteredStudentByRollNo(rollNoInput);

      if (!student) {
        return NextResponse.json(
          { success: false, error: 'Registered student not found.' },
          { status: 403 }
        );
      }

      if (newPassword.trim().toLowerCase() === student.rollNo.trim().toLowerCase()) {
        return NextResponse.json(
          { success: false, error: 'New password cannot be the same as your roll number.' },
          { status: 400 }
        );
      }

      // If no active cookie session, verify currentPassword
      if (!session) {
        const { data: credRow } = await supabaseAdmin
          .from('student_credentials')
          .select('data')
          .eq('id', student.id)
          .maybeSingle();

        if (credRow?.data?.passwordHash) {
          if (!verifyPassword(currentPassword, credRow.data.passwordHash)) {
            return NextResponse.json(
              { success: false, error: 'Current password is incorrect.' },
              { status: 401 }
            );
          }
        } else if (currentPassword.trim().toLowerCase() !== student.rollNo.trim().toLowerCase()) {
          return NextResponse.json(
            { success: false, error: 'Current password is incorrect.' },
            { status: 401 }
          );
        }
      }

      const passwordHash = hashPassword(newPassword);
      const { error: upsertErr } = await supabaseAdmin.from('student_credentials').upsert(
        {
          id: student.id,
          data: {
            studentId: student.id,
            rollNo: student.rollNo,
            passwordHash,
            mustResetPassword: false,
            passwordUpdatedAt: new Date().toISOString(),
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (upsertErr) {
        return NextResponse.json(
          { success: false, error: upsertErr.message },
          { status: 500 }
        );
      }

      const token = signStudentToken({
        studentId: student.id,
        rollNo: student.rollNo,
        mustResetPassword: false,
      });

      const res = NextResponse.json({
        success: true,
        mustResetPassword: false,
        student,
      });
      res.cookies.set(STUDENT_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
