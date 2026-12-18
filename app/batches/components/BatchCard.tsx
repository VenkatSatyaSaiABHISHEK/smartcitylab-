'use client';

import React, { useState } from 'react';
import { Blobatar } from '@blobatar/react';
import 'blobatar/motion.css';
import { getMediaDisplayUrl } from '@/lib/mediaService';
import { BatchMember } from '@/lib/data';
import { Github, Linkedin } from '@/components/shared/Icons';
import { Mail, Users, GraduationCap, ArrowUpRight, ShieldCheck } from 'lucide-react';

interface BatchCardProps {
  member: BatchMember;
  onSelect?: (member: BatchMember) => void;
}

export default function BatchCard({ member, onSelect }: BatchCardProps) {
  const isLead = Boolean(member.isTeamLead || member.role === 'Team Lead');
  const isMentor = member.role === 'Mentor' || member.role === 'Faculty';
  const displayPhotoUrl = getMediaDisplayUrl(member.photoUrl);
  const hasRealPhoto =
    Boolean(displayPhotoUrl) &&
    !displayPhotoUrl.includes('ui-avatars') &&
    !displayPhotoUrl.includes('placeholder');
  const [imgError, setImgError] = useState(!hasRealPhoto);

  const skills =
    member.skills && member.skills.length > 0
      ? member.skills
      : [member.domain || 'IoT & Embedded'];
  const visibleSkills = skills.slice(0, 3);
  const extraSkillCount = Math.max(0, skills.length - 3);
  const hasTeam = Boolean(member.teamName && member.teamName !== 'Unassigned');

  return (
    <div
      onClick={() => onSelect?.(member)}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(member);
        }
      }}
      className={`group relative rounded-2xl bg-white border border-slate-200/90 overflow-hidden text-left flex flex-col justify-between shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-[0_18px_40px_-10px_rgba(37,99,235,0.18)] hover:border-blue-300/90 hover:-translate-y-1 transition-all duration-250 ${
        onSelect ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/30' : ''
      }`}
    >
      {/* Top Photo Showcase */}
      <div className="relative h-52 w-full bg-gradient-to-br from-slate-100 via-blue-50/60 to-indigo-50/70 overflow-hidden shrink-0 border-b border-slate-100">
        {!imgError && displayPhotoUrl ? (
          <>
            <img
              src={displayPhotoUrl}
              alt={member.name}
              onError={() => setImgError(true)}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent opacity-70 group-hover:opacity-90 transition-opacity pointer-events-none" />
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center p-5 relative">
            <div className="w-32 h-32 rounded-full bg-white/90 border-2 border-white ring-1 ring-slate-200/80 shadow-md flex items-center justify-center overflow-hidden p-1.5 group-hover:scale-105 transition-transform duration-300">
              <Blobatar
                name={member.name || member.rollNo || 'student'}
                animate="always"
                className="w-full h-full object-contain pointer-events-auto"
              />
            </div>
          </div>
        )}

        {/* Role Pill Overlay (Top Left) */}
        <div className="absolute top-3 left-3 z-10">
          {isLead ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-blue-600 text-white shadow-sm">
              <ShieldCheck className="w-3 h-3" />
              Team Lead
            </span>
          ) : isMentor ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-600 text-white shadow-sm">
              {member.role}
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white/90 backdrop-blur-sm text-slate-700 border border-slate-200/80 shadow-xs">
              {member.role || 'Research Intern'}
            </span>
          )}
        </div>

        {/* Roll No Pill Overlay (Top Right) */}
        <div className="absolute top-3 right-3 z-10">
          <span className="font-mono text-[10.5px] font-semibold px-2 py-1 rounded-lg bg-white/90 backdrop-blur-sm text-slate-700 border border-slate-200/80 shadow-xs">
            {member.rollNo}
          </span>
        </div>
      </div>

      {/* Details Below Photo */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between space-y-3.5">
        <div className="space-y-2.5">
          {/* Name & Domain */}
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[16.5px] font-bold text-[#0A0A0A] leading-snug line-clamp-1 group-hover:text-blue-600 transition-colors">
                {member.name}
              </h3>
              {onSelect && (
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-0.5" />
              )}
            </div>
            <p className="text-[12.5px] font-semibold text-blue-600 mt-0.5 line-clamp-1">
              {member.domain || 'IoT & Embedded Systems'}
            </p>
          </div>

          {/* Academic & Team Info */}
          <div className="space-y-1.5 text-[12px]">
            <div className="flex items-center gap-1.5 text-slate-600">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {member.year || '3rd Year'}
                {member.branch ? ` • ${member.branch}` : ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Users className={`w-3.5 h-3.5 shrink-0 ${hasTeam ? 'text-blue-600' : 'text-slate-400'}`} />
              <span
                className={`truncate ${
                  hasTeam ? 'font-semibold text-slate-800' : 'text-slate-500'
                }`}
              >
                {member.teamName || 'Unassigned'}
              </span>
            </div>
          </div>

          {/* Skills Chips */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {visibleSkills.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-50 text-slate-700 border border-slate-200/80"
              >
                {skill}
              </span>
            ))}
            {extraSkillCount > 0 && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                +{extraSkillCount}
              </span>
            )}
          </div>
        </div>

        {/* Footer: Social Links + View cue */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {member.github && (
              <a
                href={member.github}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white text-slate-500 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 flex items-center justify-center transition-colors"
                title="GitHub"
              >
                <Github className="w-3.5 h-3.5" />
              </a>
            )}
            {member.linkedin && (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 flex items-center justify-center transition-colors"
                title="LinkedIn"
              >
                <Linkedin className="w-3.5 h-3.5" />
              </a>
            )}
            {member.email && (
              <a
                href={`mailto:${member.email}`}
                className="w-8 h-8 rounded-lg border border-slate-200/80 bg-white text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 flex items-center justify-center transition-colors"
                title="Email"
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {onSelect && (
            <span className="text-[11.5px] font-semibold text-slate-400 group-hover:text-blue-600 transition-colors">
              View Profile →
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
