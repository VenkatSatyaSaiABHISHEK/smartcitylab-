import { NextResponse } from 'next/server';
import {
  findRegisteredStudentById,
  getStudentSessionFromCookies,
  signQrToken,
} from '@/lib/studentAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getStudentSessionFromCookies();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const student = await findRegisteredStudentById(session.studentId);
  if (!student) {
    return NextResponse.json({ success: false, error: 'Student not found' }, { status: 403 });
  }

  const token = signQrToken(student.id, student.rollNo, 30);
  return NextResponse.json({
    success: true,
    token,
    expiresInSeconds: 30,
    student: {
      id: student.id,
      name: student.name,
      rollNo: student.rollNo,
      photoUrl: student.photoUrl,
    },
  });
}
