import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const [{ data: credRows, error: credErr }, { data: dlRows, error: dlErr }] =
      await Promise.all([
        supabaseAdmin.from('student_credentials').select('id, data'),
        supabaseAdmin.from('apk_downloads').select('id, data'),
      ]);

    const setupRequired = credErr?.code === 'PGRST205' || dlErr?.code === 'PGRST205';

    const credentials = (credRows || []).map((r) => {
      const d = (r.data || {}) as Record<string, unknown>;
      return {
        studentId: r.id,
        rollNo: d.rollNo || '',
        mustResetPassword: d.mustResetPassword !== false,
        hasCustomPassword: Boolean(d.passwordHash),
        lastLoginAt: d.lastLoginAt || null,
        loginCount: Number(d.loginCount || 0),
        passwordUpdatedAt: d.passwordUpdatedAt || null,
      };
    });

    const downloads = (dlRows || [])
      .map((r) => ({ id: r.id, ...(r.data as Record<string, unknown>) }))
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
        String(b.downloadedAt || '').localeCompare(String(a.downloadedAt || ''))
      );

    return NextResponse.json({
      success: true,
      setupRequired,
      totalDownloads: downloads.length,
      credentials,
      downloads,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load student app stats';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
