import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { supabaseAdmin } from './supabase-admin';
import { BatchMember } from './data';

export const STUDENT_COOKIE_NAME = 'scl_student_session';

function getSessionSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'scl-default-session-secret'
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export interface StudentSessionPayload {
  studentId: string;
  rollNo: string;
  mustResetPassword: boolean;
  exp: number;
}

export function signStudentToken(payload: Omit<StudentSessionPayload, 'exp'>): string {
  const fullPayload: StudentSessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStudentToken(token: string | undefined): StudentSessionPayload | null {
  if (!token) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as StudentSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getStudentSessionFromCookies(): StudentSessionPayload | null {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
    return verifyStudentToken(token);
  } catch {
    return null;
  }
}

export async function findRegisteredStudentByRollNo(rollNo: string): Promise<BatchMember | null> {
  if (!supabaseAdmin) return null;
  const target = rollNo.trim().toLowerCase();
  if (!target) return null;

  const { data, error } = await supabaseAdmin.from('students').select('id, data');
  if (error || !data) return null;

  for (const row of data) {
    const student = { ...(row.data as BatchMember), id: row.id };
    if (student.rollNo && student.rollNo.trim().toLowerCase() === target) {
      return student;
    }
  }
  return null;
}

export async function findRegisteredStudentById(studentId: string): Promise<BatchMember | null> {
  if (!supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from('students')
    .select('id, data')
    .eq('id', studentId)
    .maybeSingle();
  if (error || !data) return null;
  return { ...(data.data as BatchMember), id: data.id };
}

export interface StudentQrPayload {
  studentId: string;
  rollNo: string;
  iat: number;
  exp: number;
}

export function signQrToken(studentId: string, rollNo: string, ttlSeconds = 30): string {
  // Compact format (~45 chars -> low-density QR Version 2/3) for instant camera detection
  const expSec = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = `${studentId}.${expSec.toString(36)}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`qr:${body}`)
    .digest('base64url')
    .slice(0, 12);
  return `S1.${body}.${sig}`;
}

export function verifyQrToken(raw: string): StudentQrPayload | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  // Compact S1.<studentId>.<expSec36>.<sig12>
  if (trimmed.startsWith('S1.')) {
    const parts = trimmed.split('.');
    if (parts.length !== 4) return null;
    const [, studentId, exp36, sig] = parts;
    const body = `${studentId}.${exp36}`;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(`qr:${body}`)
      .digest('base64url')
      .slice(0, 12);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const expSec = parseInt(exp36, 36);
    if (!expSec || expSec * 1000 < Date.now()) return null;
    return {
      studentId,
      rollNo: '',
      iat: Date.now(),
      exp: expSec * 1000,
    };
  }

  // Legacy SCLQR1.<base64url>.<sig>
  if (!trimmed.startsWith('SCLQR1.')) return null;
  const parts = trimmed.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`qr:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as StudentQrPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface KioskQrPayload {
  sessionId: string;
  exp: number;
}

export function signKioskQrToken(sessionId: string, ttlSeconds = 15): string {
  const expSec = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = `${sessionId}.${expSec.toString(36)}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`kiosk:${body}`)
    .digest('base64url')
    .slice(0, 12);
  return `K1.${body}.${sig}`;
}

export function verifyKioskQrToken(raw: string): KioskQrPayload | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('K1.')) return null;
  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;
  const [, sessionId, exp36, sig] = parts;
  const body = `${sessionId}.${exp36}`;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`kiosk:${body}`)
    .digest('base64url')
    .slice(0, 12);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  const expSec = parseInt(exp36, 36);
  if (!expSec || expSec * 1000 < Date.now()) return null;
  return { sessionId, exp: expSec * 1000 };
}
