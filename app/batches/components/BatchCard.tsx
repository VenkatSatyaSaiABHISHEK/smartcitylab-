'use client';

import React from 'react';
import MemberAvatar from '@/components/shared/MemberAvatar';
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
  const skills = member.skills && member.skills.length > 0
    ? member.skills
    : [member.domain || 'IoT & Embedded'];
  const visibleSkills = skills.slice(0, 4);
  const extraSkillCount = Math.max(0, skills.length - 4);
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
      className={`group relative rounded-2xl bg-white border border-slate-200/90 overflow-hidden text-left flex flex-col justify-between shadow-[0_2px_14px_rgba(15,23,42,0.04)] hover:shadow-[0_18px_38px_-10px_rgba(37,99,235,0.16)] hover:border-blue-300/90 hover:-translate-y-1 transition-all duration-200 ${
        onSelect ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/30' : ''
      }`}
    >
      {/* Subtle Top Accent Bar */}
      <div
        className={`h-1.5 w-full ${
          isLead
            ? 'bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500'
            : isMentor
            ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
            : 'bg-gradient-to-r from-slate-200 via-blue-200/70 to-slate-200 group-hover:from-blue-500 group-hover:to-indigo-500 transition-colors'
        }`}
      />

      <div className="p-5 flex flex-col flex-1 justify-between space-y-4">
        <div className="space-y-4">
          {/* Avatar + Identity */}
          <div className="flex items-start gap-3.5">
            <MemberAvatar
              name={member.name}
              photoUrl={member.photoUrl}
              role={member.role}
              size="lg"
              isLead={isLead}
            />

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[16.5px] font-bold text-[#0A0A0A] leading-snug truncate group-hover:text-blue-600 transition-colors">
                  {member.name}
                </h3>
                {onSelect && (
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-0.5" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isLead ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-600 text-white shadow-xs">
                    <ShieldCheck className="w-3 h-3" />
                    Team Lead
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                    {member.role || 'Research Intern'}
                  </span>
                )}

                {member.domain && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 truncate max-w-[180px]">
                    {member.domain}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Team & Academic Metadata Pills */}
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[12px] truncate ${
                hasTeam
                  ? 'bg-blue-50/50 border-blue-100 text-blue-900 font-medium'
                  : 'bg-slate-50/80 border-slate-200/70 text-slate-500'
              }`}
              title={member.teamName || 'Unassigned'}
            >
              <Users className={`w-3.5 h-3.5 shrink-0 ${hasTeam ? 'text-blue-600' : 'text-slate-400'}`} />
              <span className="truncate">{member.teamName || 'Unassigned'}</span>
            </div>

            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50/80 border border-slate-200/70 text-[12px] text-slate-700 truncate"
              title={`${member.year || '3rd Year'} • ${member.branch || 'CSE'}`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">
                {member.year || '3rd Year'}
                {member.branch ? ` • ${member.branch}` : ''}
              </span>
            </div>
          </div>

          {/* Skills / Tech Stack */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Skills & Stack
            </p>
            <div className="flex flex-wrap gap-1.5">
              {visibleSkills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-0.5 rounded-lg text-[11.5px] font-medium bg-slate-50 text-slate-700 border border-slate-200/80"
                >
                  {skill}
                </span>
              ))}
              {extraSkillCount > 0 && (
                <span className="px-2 py-0.5 rounded-lg text-[11.5px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                  +{extraSkillCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer: Roll No + Social Actions */}
        <div className="pt-3.5 mt-1 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="font-mono text-[11.5px] font-medium text-slate-600 bg-slate-50 border border-slate-200/80 px-2.5 py-1 rounded-lg">
            {member.rollNo}
          </span>

          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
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
        </div>
      </div>
    </div>
  );
}
