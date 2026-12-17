import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getStudentSessionFromCookies } from '@/lib/studentAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const apkPath = path.join(process.cwd(), 'public', 'downloads', 'smartcity-lab.apk');
    const fileBuffer = await fs.readFile(apkPath);

    // Log download in Supabase (non-blocking if table not yet created)
    if (supabaseAdmin) {
      try {
        const session = getStudentSessionFromCookies();
        const nowIso = new Date().toISOString();
        const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await supabaseAdmin.from('apk_downloads').insert({
          id,
          data: {
            id,
            studentId: session?.studentId || null,
            rollNo: session?.rollNo || null,
            downloadedAt: nowIso,
            userAgent: req.headers.get('user-agent') || 'unknown',
          },
          updated_at: nowIso,
        });
      } catch {
        // ignore logging error so download always succeeds
      }
    }

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="SmartCityLab.apk"',
        'Content-Length': String(fileBuffer.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'APK file not found';
    return NextResponse.json({ success: false, error: msg }, { status: 404 });
  }
}
