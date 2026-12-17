'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { usePortalStore } from '@/lib/store';
import { QrCode, ShieldCheck, CheckCircle2, Camera, Loader2, LogOut } from 'lucide-react';

export default function StudentProfilePage() {
  const router = useRouter();
  const { user, setUser, teams } = usePortalStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);

  const currentTeam = user.teamId ? teams.find((t) => t.id === user.teamId) : undefined;

  const handleSignOut = async () => {
    await fetch('/api/student/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
    router.replace('/student/login');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/student/photo', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success && data.photoUrl) {
        setUser({ ...user, avatar: data.photoUrl });
        setPhotoMsg('Photo uploaded and saved to database!');
      } else {
        setPhotoMsg(data.error || 'Could not upload photo.');
      }
    } catch {
      setPhotoMsg('Network error uploading photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <div className="space-y-8 text-left max-w-2xl mx-auto">
      
      {/* Header */}
      <div className="pb-2 border-b border-[#E5E7EB]">
        <h1 className="text-[28px] sm:text-[32px] font-bold text-[#0A0A0A] tracking-tight">
          Student Profile & ID
        </h1>
        <p className="text-[14px] text-[#6B7280] mt-1">
          Your official Smart City Lab identity pass and account details.
        </p>
      </div>

      {photoMsg && (
        <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#2563EB] text-[14px] text-[#0A0A0A] flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-[#2563EB] flex-shrink-0" />
          <span>{photoMsg}</span>
        </div>
      )}

      {/* ===================== DIGITAL ID CARD AT THE TOP ===================== */}
      {/* (This is the ONLY place a blue or blue-to-black gradient background is allowed per design system) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0A0A0A] text-white p-7 shadow-none select-none relative overflow-hidden">
        
        {/* Top Header of ID */}
        <div className="flex items-center justify-between pb-6 border-b border-white/20">
          <div>
            <span className="text-[11px] font-bold tracking-widest uppercase text-white/80 block">
              KIET Group of Institutions
            </span>
            <span className="text-[16px] font-bold text-white tracking-tight">
              Smart City Lab • Identity Pass
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
        </div>

        {/* Identity Details */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="relative flex-shrink-0 w-20 h-20">
            <img
              src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80'}
              alt={user.name}
              className="w-20 h-20 rounded-xl object-cover border-2 border-white/40"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="absolute -bottom-2 -right-2 w-8 h-8 rounded-lg bg-white text-[#0A0A0A] shadow-md flex items-center justify-center hover:bg-blue-50 transition-colors"
              title="Upload your photo"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              ) : (
                <Camera className="w-4 h-4 text-[#2563EB]" />
              )}
            </button>
          </div>

          <div className="space-y-1 flex-1">
            <h2 className="text-[22px] font-bold tracking-tight text-white leading-tight">
              {user.name}
            </h2>
            <p className="text-[14px] font-medium text-white/90">
              {user.teamName || 'Team Unassigned'} • Research Intern
            </p>
            <p className="text-[13px] font-mono text-white/70">
              Roll: {user.rollNo || '2300290100098'}
            </p>
            <p className="text-[12px] text-white/70">
              {user.email}
            </p>
          </div>

          {/* QR Code representation */}
          <div className="w-16 h-16 rounded-lg bg-white p-1.5 flex items-center justify-center self-start sm:self-auto flex-shrink-0">
            <QrCode className="w-full h-full text-[#0A0A0A]" />
          </div>
        </div>

        {/* Valid until badge */}
        <div className="pt-6 mt-6 border-t border-white/15 flex items-center justify-between text-[11px] text-white/70">
          <span>Official Lab Credential</span>
          <span>Valid Cohort 2025–2026</span>
        </div>

      </div>

      {/* ===================== TEAM INFO PLAINLY BELOW ===================== */}
      <Card className="space-y-4">
        <h3 className="text-[18px] font-bold text-[#0A0A0A]">
          Team Affiliation Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
          <div className="p-3.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] space-y-1">
            <span className="text-[12px] text-[#6B7280] font-medium block">Allocated Research Team</span>
            <span className="font-bold text-[#0A0A0A] block">{currentTeam?.name || 'Unassigned'}</span>
            <span className="text-[12px] text-[#2563EB]">
              {currentTeam ? `Accent Theme: ${currentTeam.colorTheme}` : 'Will be assigned by admin'}
            </span>
          </div>

          <div className="p-3.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] space-y-1">
            <span className="text-[12px] text-[#6B7280] font-medium block">Assigned Team Lead</span>
            <span className="font-bold text-[#0A0A0A] block">{currentTeam?.teamLead?.name || 'TBA'}</span>
            <span className="text-[12px] text-[#6B7280]">{currentTeam?.teamLead?.email || '—'}</span>
          </div>
        </div>

        <div className="pt-2 text-[13px] text-[#6B7280]">
          Active Research Domain: <strong className="text-[#0A0A0A]">IoT, Embedded Telemetry & Computer Vision</strong>
        </div>
      </Card>

      {/* ===================== ACCOUNT & SIGN OUT ===================== */}
      <Card className="p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-bold text-[#0A0A0A]">Account Session</h3>
          <p className="text-[12.5px] text-[#6B7280] mt-0.5">
            Signed in as {user.rollNo || user.email}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          icon={<LogOut className="w-4 h-4 text-red-600" />}
        >
          Sign Out
        </Button>
      </Card>

    </div>
  );
}
