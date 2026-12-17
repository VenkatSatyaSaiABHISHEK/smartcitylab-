import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { findRegisteredStudentById, getStudentSessionFromCookies } from '@/lib/studentAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const session = getStudentSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Please sign in as a student first.' },
        { status: 401 }
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Supabase is not configured.' },
        { status: 500 }
      );
    }

    const student = await findRegisteredStudentById(session.studentId);
    if (!student) {
      return NextResponse.json(
        { success: false, error: 'Registered student record not found.' },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: 'No photo file provided.' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { success: false, error: 'Only image files are allowed.' },
        { status: 400 }
      );
    }

    let photoUrl = '';
    const cfToken = process.env.CLOUDFLARE_API_TOKEN;
    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const cfBucket = process.env.CLOUDFLARE_R2_BUCKET_NAME;
    const cfPublicUrl = process.env.NEXT_PUBLIC_CLOUDFLARE_R2_PUBLIC_URL;

    const bytes = await file.arrayBuffer();
    const safeName = (file.name || 'avatar.jpg').replace(/\s+/g, '_');

    if (cfToken && cfAccountId && cfBucket) {
      const objectKey = `students/${student.rollNo}_${Date.now()}_${safeName}`;
      const r2Endpoint = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/r2/buckets/${cfBucket}/objects/${objectKey}`;
      const cfResponse = await fetch(r2Endpoint, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${cfToken}`,
          'Content-Type': file.type || 'image/jpeg',
        },
        body: bytes,
      });

      if (cfResponse.ok) {
        const isPrivateS3Url = cfPublicUrl?.includes('r2.cloudflarestorage.com');
        photoUrl =
          cfPublicUrl && !isPrivateS3Url
            ? `${cfPublicUrl.replace(/\/$/, '')}/${objectKey}`
            : `/api/media/${objectKey}`;
      }
    }

    if (!photoUrl) {
      const base64 = Buffer.from(bytes).toString('base64');
      photoUrl = `data:${file.type || 'image/jpeg'};base64,${base64}`;
    }

    const updatedStudent = {
      ...student,
      photoUrl,
    };

    const { error: updateErr } = await supabaseAdmin.from('students').upsert(
      {
        id: student.id,
        data: updatedStudent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (updateErr) {
      return NextResponse.json({ success: false, error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      photoUrl,
      student: updatedStudent,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Photo upload failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
