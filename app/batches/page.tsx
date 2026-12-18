'use client';

import React, { useState, useMemo } from 'react';
import Navbar from '@/components/shared/Navbar';
import Footer from '@/components/shared/Footer';
import Card from '@/components/shared/Card';
import Modal from '@/components/shared/Modal';
import MemberAvatar from '@/components/shared/MemberAvatar';
import BatchCard from './components/BatchCard';
import InnovatorAvatar from '@/components/shared/InnovatorAvatar';
import { usePortalStore } from '@/lib/store';
import { BatchMember } from '@/lib/data';
import { Github, Linkedin } from '@/components/shared/Icons';
import {
  Search,
  Users,
  ShieldCheck,
  UserPlus,
  LayoutGrid,
  List,
  GraduationCap,
  Cpu,
  Mail,
  Layers,
  X,
  ArrowUpRight,
} from 'lucide-react';
import Link from 'next/link';

export default function BatchesPage() {
  const { batches, innovators, batchInfos } = usePortalStore();

  // Set default tab to the first active batch or first batch available
  const defaultTab =
    batchInfos.find((b) => b.status === 'active')?.year ||
    batchInfos[0]?.year ||
    'Cream Layer I';

  const [selectedTab, setSelectedTab] = useState<string>(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'leads' | 'members'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedMember, setSelectedMember] = useState<BatchMember | null>(null);

  // Ensure selectedTab remains valid when batches update from Supabase
  const activeBatchTab = useMemo(() => {
    if (selectedTab === 'mentors') return 'mentors';
    if (batchInfos.some((b) => b.year === selectedTab)) return selectedTab;
    return batchInfos.find((b) => b.status === 'active')?.year || batchInfos[0]?.year || selectedTab;
  }, [selectedTab, batchInfos]);

  // Currently selected batch metadata (if not mentors)
  const currentBatchInfo = batchInfos.find((b) => b.year === activeBatchTab);

  // Filter members by batch year
  const batchMembers = useMemo(
    () => batches.filter((b) => b.batchYear === activeBatchTab),
    [batches, activeBatchTab]
  );

  // Available domains for filtering
  const domains = useMemo(
    () => Array.from(new Set(batchMembers.map((m) => m.domain).filter(Boolean))),
    [batchMembers]
  );

  // Cohort quick stats
  const leadCount = useMemo(
    () => batchMembers.filter((m) => m.isTeamLead || m.role === 'Team Lead').length,
    [batchMembers]
  );

  const uniqueTeamsCount = useMemo(
    () =>
      new Set(
        batchMembers
          .map((m) => m.teamName)
          .filter((t) => t && t !== 'Unassigned')
      ).size,
    [batchMembers]
  );

  // Filtered members based on search, domain, and role
  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return batchMembers.filter((member) => {
      const matchesDomain = domainFilter === 'all' || member.domain === domainFilter;
      const isLead = Boolean(member.isTeamLead || member.role === 'Team Lead');
      const matchesRole =
        roleFilter === 'all'
          ? true
          : roleFilter === 'leads'
          ? isLead
          : !isLead;
      const matchesSearch =
        !q ||
        member.name.toLowerCase().includes(q) ||
        member.rollNo.toLowerCase().includes(q) ||
        (member.teamName && member.teamName.toLowerCase().includes(q)) ||
        (member.domain && member.domain.toLowerCase().includes(q)) ||
        (member.branch && member.branch.toLowerCase().includes(q)) ||
        (member.skills && member.skills.some((s) => s.toLowerCase().includes(q)));

      return matchesDomain && matchesRole && matchesSearch;
    });
  }, [batchMembers, domainFilter, roleFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#0A0A0A] flex flex-col font-sans">
      <Navbar />

      <main className="flex-grow pt-24 sm:pt-28 pb-24">
        {/* Header Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 pb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl text-left space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#2563EB] bg-blue-50 border border-blue-100 px-3 py-1 rounded-full tracking-wider uppercase">
                <Users className="w-3.5 h-3.5" />
                Student Directory & Cohorts
              </span>
              <h1 className="text-[32px] sm:text-[42px] font-black text-[#0A0A0A] tracking-tight leading-tight">
                Lab Batches & Members
              </h1>
              <p className="text-[15px] text-[#6B7280] leading-relaxed">
                Meet the undergraduate researchers, team leads, and student engineers building connected urban systems at KIET Smart City Lab.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/admin/batches"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[13px] font-semibold text-[#0A0A0A] hover:border-blue-400 hover:text-blue-600 shadow-xs transition-all"
              >
                <UserPlus className="w-4 h-4 text-[#2563EB]" />
                <span>Manage Batches (Admin)</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Tab Selector & Members Directory */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
          <div className="flex border-b border-slate-200 gap-2 sm:gap-5 overflow-x-auto scrollbar-none">
            {batchInfos.map((batch) => {
              const count = batches.filter((m) => m.batchYear === batch.year).length;
              const isSelected = activeBatchTab === batch.year;
              return (
                <button
                  key={batch.id}
                  onClick={() => {
                    setSelectedTab(batch.year);
                    setSearchQuery('');
                    setDomainFilter('all');
                    setRoleFilter('all');
                  }}
                  className={`pb-3.5 px-1.5 text-[14px] sm:text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
                    isSelected
                      ? 'border-[#2563EB] text-[#2563EB]'
                      : 'border-transparent text-[#6B7280] hover:text-[#0A0A0A]'
                  }`}
                >
                  <span>{batch.name}</span>
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md border ${
                      isSelected
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-white text-slate-500 border-slate-200'
                    }`}
                  >
                    {count}
                  </span>
                  <span
                    className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                      batch.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : batch.status === 'upcoming'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-gray-100 text-gray-600 border border-gray-200'
                    }`}
                  >
                    {batch.status === 'active'
                      ? 'Active'
                      : batch.status === 'upcoming'
                      ? 'Incoming'
                      : 'Alumni'}
                  </span>
                </button>
              );
            })}

            <button
              onClick={() => {
                setSelectedTab('mentors');
                setSearchQuery('');
                setDomainFilter('all');
                setRoleFilter('all');
              }}
              className={`pb-3.5 px-1.5 text-[14px] sm:text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
                activeBatchTab === 'mentors'
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-[#6B7280] hover:text-[#0A0A0A]'
              }`}
            >
              <span>Faculty Mentors & Leaders</span>
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white text-[#6B7280] border border-slate-200">
                {innovators.length}
              </span>
            </button>
          </div>

          {/* Cohort Overview Banner + Controls (When a batch is selected) */}
          {activeBatchTab !== 'mentors' && currentBatchInfo && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-[0_2px_14px_rgba(15,23,42,0.03)] text-left space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-[20px] sm:text-[22px] font-bold text-[#0A0A0A]">
                      {currentBatchInfo.name}
                    </h2>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        currentBatchInfo.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : currentBatchInfo.status === 'upcoming'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-gray-100 text-gray-700 border-gray-200'
                      }`}
                    >
                      {currentBatchInfo.status === 'active'
                        ? 'Current Active Cohort'
                        : currentBatchInfo.status === 'upcoming'
                        ? 'Upcoming Cohort'
                        : 'Graduated Alumni'}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#6B7280]">
                    Academic Session:{' '}
                    <strong className="text-[#0A0A0A] font-semibold">
                      {currentBatchInfo.academicSession}
                    </strong>
                    {currentBatchInfo.mentorLead && (
                      <>
                        {' '}
                        • Faculty Lead:{' '}
                        <strong className="text-[#0A0A0A] font-semibold">
                          {currentBatchInfo.mentorLead}
                        </strong>
                      </>
                    )}
                  </p>
                </div>

                {/* Quick Metrics Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[12.5px] font-medium text-slate-700 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    <strong className="text-[#0A0A0A]">{batchMembers.length}</strong> Members
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[12.5px] font-medium text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <strong className="text-[#0A0A0A]">{leadCount}</strong> Leads
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[12.5px] font-medium text-slate-700 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <strong className="text-[#0A0A0A]">{uniqueTeamsCount}</strong> Teams
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[12.5px] font-medium text-slate-700 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-violet-600" />
                    <strong className="text-[#0A0A0A]">{domains.length}</strong> Domains
                  </div>
                </div>
              </div>

              {currentBatchInfo.description && (
                <p className="text-[13.5px] text-[#4B5563] leading-relaxed max-w-4xl border-t border-slate-100 pt-3.5">
                  {currentBatchInfo.description}
                </p>
              )}

              {/* Search, Role Filter, Domain Filter & View Switcher */}
              <div className="pt-1 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search members by name, roll no, branch, team, or skills..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-14 py-2.5 text-[13px] rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-[#2563EB] transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#6B7280] hover:text-[#0A0A0A]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Role Pills */}
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'leads', label: 'Leads' },
                        { id: 'members', label: 'Interns' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRoleFilter(tab.id)}
                        className={`px-3 py-1 rounded-lg text-[12px] font-semibold transition-all ${
                          roleFilter === tab.id
                            ? 'bg-white text-[#2563EB] shadow-xs border border-slate-200/70'
                            : 'text-[#6B7280] hover:text-[#0A0A0A]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {domains.length > 0 && (
                    <select
                      value={domainFilter}
                      onChange={(e) => setDomainFilter(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-medium text-[#0A0A0A] focus:outline-none focus:border-[#2563EB]"
                    >
                      <option value="all">All Research Domains</option>
                      {domains.map((dom) => (
                        <option key={dom} value={dom}>
                          {dom}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* View Mode Toggle */}
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      title="Card Grid View"
                      className={`p-1.5 rounded-lg transition-all ${
                        viewMode === 'grid'
                          ? 'bg-white text-[#2563EB] shadow-xs border border-slate-200/70'
                          : 'text-[#6B7280] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      title="Compact Directory View"
                      className={`p-1.5 rounded-lg transition-all ${
                        viewMode === 'list'
                          ? 'bg-white text-[#2563EB] shadow-xs border border-slate-200/70'
                          : 'text-[#6B7280] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Members Grid/List or Mentors Grid */}
          {activeBatchTab === 'mentors' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {innovators.map((mentor) => (
                <Card
                  key={mentor.id}
                  className="text-left p-5 bg-white border border-slate-200/90 rounded-2xl flex items-start gap-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_34px_rgba(37,99,235,0.12)] hover:border-blue-300 transition-all"
                >
                  <div className="w-20 h-24 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0 shadow-xs">
                    <InnovatorAvatar
                      name={mentor.name}
                      designation={mentor.designation}
                      photoUrl={mentor.photoUrl}
                      initialsClassName="text-[20px]"
                      showRoleCaption={false}
                    />
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                      {mentor.designation}
                    </span>
                    <h3 className="text-[17px] font-bold text-[#0A0A0A] leading-snug pt-0.5">
                      {mentor.name}
                    </h3>
                    <p className="text-[12.5px] font-medium text-[#6B7280]">
                      {mentor.department || 'Smart City Lab'}
                    </p>
                    {mentor.bio && (
                      <p className="text-[13px] text-[#6B7280] pt-1.5 leading-relaxed">
                        {mentor.bio}
                      </p>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div>
              {filteredMembers.length > 0 ? (
                viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {filteredMembers.map((member) => (
                      <BatchCard
                        key={member.id}
                        member={member}
                        onSelect={(m) => setSelectedMember(m)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_2px_14px_rgba(15,23,42,0.03)] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50/90 border-b border-slate-200 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                            <th className="py-3.5 px-4">Member</th>
                            <th className="py-3.5 px-4">Roll No</th>
                            <th className="py-3.5 px-4">Academic</th>
                            <th className="py-3.5 px-4">Team</th>
                            <th className="py-3.5 px-4">Domain & Skills</th>
                            <th className="py-3.5 px-4 text-right">Connect</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[13.5px]">
                          {filteredMembers.map((member) => {
                            const isLead = Boolean(member.isTeamLead || member.role === 'Team Lead');
                            const hasTeam = Boolean(member.teamName && member.teamName !== 'Unassigned');
                            return (
                              <tr
                                key={member.id}
                                onClick={() => setSelectedMember(member)}
                                className="hover:bg-blue-50/35 cursor-pointer transition-colors"
                              >
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-3">
                                    <MemberAvatar
                                      name={member.name}
                                      photoUrl={member.photoUrl}
                                      role={member.role}
                                      size="md"
                                      isLead={isLead}
                                    />
                                    <div>
                                      <div className="font-bold text-[#0A0A0A] flex items-center gap-1.5">
                                        <span>{member.name}</span>
                                        {isLead && (
                                          <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-blue-600 text-white">
                                            LEAD
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11.5px] text-slate-500">
                                        {member.role || 'Research Intern'}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-[12.5px] text-slate-700 whitespace-nowrap">
                                  {member.rollNo}
                                </td>
                                <td className="py-3.5 px-4 text-[12.5px] text-slate-700 whitespace-nowrap">
                                  {member.year || '3rd Year'} • {member.branch || 'CSE'}
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${
                                      hasTeam
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : 'bg-slate-100 text-slate-500 border-slate-200'
                                    }`}
                                  >
                                    {member.teamName || 'Unassigned'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="font-medium text-blue-700 text-[12.5px]">
                                    {member.domain}
                                  </div>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {(member.skills || []).slice(0, 3).map((sk) => (
                                      <span
                                        key={sk}
                                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10.5px]"
                                      >
                                        {sk}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td
                                  className="py-3.5 px-4 text-right whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="inline-flex items-center gap-1.5">
                                    {member.github && (
                                      <a
                                        href={member.github}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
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
                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                        title="LinkedIn"
                                      >
                                        <Linkedin className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                    {member.email && (
                                      <a
                                        href={`mailto:${member.email}`}
                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                                        title="Email"
                                      >
                                        <Mail className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-center py-16 px-4 border border-dashed border-slate-300 rounded-2xl bg-white space-y-3">
                  <Users className="w-10 h-10 text-[#9CA3AF] mx-auto" />
                  <h3 className="text-[17px] font-semibold text-[#0A0A0A]">
                    {searchQuery || domainFilter !== 'all' || roleFilter !== 'all'
                      ? 'No members match your filter criteria'
                      : `No students registered yet in ${currentBatchInfo?.name || `Batch ${activeBatchTab}`}`}
                  </h3>
                  <p className="text-[14px] text-[#6B7280] max-w-md mx-auto">
                    {searchQuery || domainFilter !== 'all' || roleFilter !== 'all'
                      ? 'Try clearing your search query or filters to see all enrolled cohort members.'
                      : 'You can enroll students via CSV or manually from the Admin Batches portal.'}
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-3">
                    {(searchQuery || domainFilter !== 'all' || roleFilter !== 'all') ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setDomainFilter('all');
                          setRoleFilter('all');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        <span>Reset Filters</span>
                      </button>
                    ) : (
                      <Link
                        href="/admin/batches"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-[13px] font-semibold hover:bg-blue-700 transition-colors"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Enroll Students in Admin CRM</span>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Member Profile Detail Modal */}
      {selectedMember && (
        <Modal
          isOpen={!!selectedMember}
          onClose={() => setSelectedMember(null)}
          title="Member Profile"
          maxWidth="lg"
        >
          <div className="space-y-5 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
              <MemberAvatar
                name={selectedMember.name}
                photoUrl={selectedMember.photoUrl}
                role={selectedMember.role}
                size="xl"
                isLead={Boolean(selectedMember.isTeamLead || selectedMember.role === 'Team Lead')}
              />

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[20px] font-bold text-[#0A0A0A]">{selectedMember.name}</h3>
                  {(selectedMember.isTeamLead || selectedMember.role === 'Team Lead') && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-600 text-white">
                      <ShieldCheck className="w-3 h-3" />
                      Team Lead
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] font-semibold text-blue-600">
                  {selectedMember.domain || 'IoT & Embedded Systems'}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-600">
                  <span className="font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {selectedMember.rollNo}
                  </span>
                  <span>•</span>
                  <span>{selectedMember.batchYear || activeBatchTab}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Academic Info
                </div>
                <div className="text-[13.5px] font-semibold text-[#0A0A0A]">
                  {selectedMember.year || '3rd Year'} • {selectedMember.branch || 'CSE'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Assigned Team
                </div>
                <div className="text-[13.5px] font-semibold text-[#0A0A0A]">
                  {selectedMember.teamName || 'Unassigned'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-400">
                Core Competencies & Tech Stack
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(selectedMember.skills && selectedMember.skills.length > 0
                  ? selectedMember.skills
                  : [selectedMember.domain || 'IoT & Embedded Systems']
                ).map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-lg text-[12px] font-medium bg-slate-50 text-slate-700 border border-slate-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {selectedMember.github && (
                  <a
                    href={selectedMember.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-800 transition-colors"
                  >
                    <Github className="w-4 h-4" />
                    <span>GitHub</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                )}
                {selectedMember.linkedin && (
                  <a
                    href={selectedMember.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[12.5px] font-semibold text-blue-700 transition-colors"
                  >
                    <Linkedin className="w-4 h-4" />
                    <span>LinkedIn</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
                {selectedMember.email && (
                  <a
                    href={`mailto:${selectedMember.email}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-semibold text-slate-800 transition-colors"
                  >
                    <Mail className="w-4 h-4 text-blue-600" />
                    <span>{selectedMember.email}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      <Footer />
    </div>
  );
}
