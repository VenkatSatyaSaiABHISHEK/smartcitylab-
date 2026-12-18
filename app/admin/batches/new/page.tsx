'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Card from '@/components/shared/Card';
import Button from '@/components/shared/Button';
import { Input, Textarea } from '@/components/shared/Input';
import { usePortalStore } from '@/lib/store';
import { BatchInfo } from '@/lib/data';
import {
  parseExcelOrCsv,
  parseCsvText,
  downloadSampleCsvTemplate,
  ParsedStudentRow,
} from '@/lib/excelHelper';
import { 
  ArrowLeft, 
  Check, 
  Users, 
  Sparkles, 
  CheckCircle2, 
  X, 
  Loader2,
  FileSpreadsheet,
  Upload,
  Download,
  Trash2,
  ClipboardPaste
} from 'lucide-react';

const COHORT_YEARS = ['2028', '2027', '2026', '2025', '2024', '2023', '2022', '2021'];

function BatchEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('id') || searchParams.get('edit');

  const { 
    batchInfos, 
    innovators, 
    addBatch, 
    updateBatch,
    addStudentsBulk
  } = usePortalStore();

  const isEditing = Boolean(editId);
  const existingBatch = isEditing ? batchInfos.find((b) => b.id === editId || b.year === editId) : null;

  // Form state
  const [name, setName] = useState('');
  const [year, setYear] = useState('2026');
  const [academicSession, setAcademicSession] = useState('2025 – 2026 Senior Research Cohort');
  const [status, setStatus] = useState<BatchInfo['status']>('active');
  const [mentorLead, setMentorLead] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('August 2025');
  const [endDate, setEndDate] = useState('June 2026');

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // CSV Bulk Student Import state
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvFileSize, setCsvFileSize] = useState<string | null>(null);
  const [parsedStudents, setParsedStudents] = useState<ParsedStudentRow[]>([]);
  const [isParsingCsv, setIsParsingCsv] = useState(false);
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [showPasteCsv, setShowPasteCsv] = useState(false);
  const [rawCsvText, setRawCsvText] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (innovators.length > 0 && !mentorLead) {
      setMentorLead(innovators[0].name);
    }
  }, [innovators, mentorLead]);

  useEffect(() => {
    if (existingBatch) {
      setName(existingBatch.name || '');
      setYear(existingBatch.year || '2026');
      setAcademicSession(existingBatch.academicSession || '');
      setStatus(existingBatch.status || 'active');
      setMentorLead(existingBatch.mentorLead || (innovators[0]?.name || 'Dr. Vivek Upadhyay'));
      setDescription(existingBatch.description || '');
      setStartDate(existingBatch.startDate || '');
      setEndDate(existingBatch.endDate || '');
    }
  }, [existingBatch, innovators]);

  const handleYearSelect = (selectedYear: string) => {
    setYear(selectedYear);
    if (!name || name.startsWith('Batch ')) {
      setName(`Batch ${selectedYear}`);
    }
    const startY = parseInt(selectedYear, 10) - 1;
    setAcademicSession(`${startY} – ${selectedYear} Academic Cohort`);
  };

  const handleCsvFileProcess = async (file: File) => {
    setIsParsingCsv(true);
    setNotification(null);
    try {
      const rows = await parseExcelOrCsv(file);
      if (rows.length === 0) {
        setNotification({
          type: 'error',
          message: 'No student rows were found in that CSV file. Please check the headers and try again.',
        });
        return;
      }
      setParsedStudents(rows);
      setCsvFileName(file.name);
      setCsvFileSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse CSV file.';
      setNotification({ type: 'error', message: `CSV parse error: ${msg}` });
    } finally {
      setIsParsingCsv(false);
    }
  };

  const handleCsvInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleCsvFileProcess(file);
  };

  const handleParsePastedCsv = () => {
    if (!rawCsvText.trim()) return;
    try {
      const rows = parseCsvText(rawCsvText);
      if (rows.length === 0) {
        setNotification({
          type: 'error',
          message: 'Could not detect student rows in pasted CSV. Ensure the first line has headers like Name, Roll No, Email.',
        });
        return;
      }
      setParsedStudents(rows);
      setCsvFileName('pasted_students.csv');
      setCsvFileSize(`${Math.max(1, Math.round(rawCsvText.length / 1024))} KB`);
      setShowPasteCsv(false);
      setNotification(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid CSV format';
      setNotification({ type: 'error', message: `CSV parse error: ${msg}` });
    }
  };

  const handleClearCsv = () => {
    setParsedStudents([]);
    setCsvFileName(null);
    setCsvFileSize(null);
    setRawCsvText('');
    if (csvInputRef.current) csvInputRef.current.value = '';
  };

  const handleRemoveParsedRow = (indexToRemove: number) => {
    setParsedStudents((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNotification({ type: 'error', message: 'Batch cohort name is required.' });
      return;
    }
    if (!year.trim()) {
      setNotification({ type: 'error', message: 'Year identifier is required.' });
      return;
    }

    setIsSubmitting(true);
    setNotification(null);

    try {
      const trimmedYear = year.trim();
      const hasCsvStudents = parsedStudents.length > 0;
      const csvFileEntry = hasCsvStudents
        ? {
            name: csvFileName || `${trimmedYear}_students.csv`,
            type: 'excel' as const,
            size: csvFileSize || `${Math.max(1, Math.round((parsedStudents.length * 150) / 1024))} KB`,
            rowCount: parsedStudents.length,
            uploadedAt: new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          }
        : null;

      if (isEditing && existingBatch) {
        updateBatch(existingBatch.id, {
          name: name.trim(),
          year: trimmedYear,
          academicSession: academicSession.trim(),
          status,
          mentorLead: mentorLead || (innovators[0]?.name || 'Faculty In-Charge'),
          description: description.trim(),
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          ...(csvFileEntry
            ? { uploadedFiles: [...(existingBatch.uploadedFiles || []), csvFileEntry] }
            : {}),
        });

        if (hasCsvStudents) {
          addStudentsBulk(
            parsedStudents.map((student) => ({
              ...student,
              batchYear: trimmedYear,
              teamName: student.teamName || 'Unassigned',
            }))
          );
        }

        setNotification({
          type: 'success',
          message: hasCsvStudents
            ? `Cohort batch updated and ${parsedStudents.length} student(s) enrolled from CSV!`
            : 'Cohort batch updated and synced to Supabase!',
        });
      } else {
        addBatch({
          name: name.trim(),
          year: trimmedYear,
          academicSession: academicSession.trim(),
          status,
          mentorLead: mentorLead || (innovators[0]?.name || 'Dr. Vivek Upadhyay'),
          description: description.trim(),
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          uploadedFiles: csvFileEntry ? [csvFileEntry] : [],
        });

        if (hasCsvStudents) {
          addStudentsBulk(
            parsedStudents.map((student) => ({
              ...student,
              batchYear: trimmedYear,
              teamName: student.teamName || 'Unassigned',
            }))
          );
        }

        setNotification({
          type: 'success',
          message: hasCsvStudents
            ? `Cohort "${name.trim()}" created with ${parsedStudents.length} student(s) enrolled from CSV!`
            : `Cohort "${name.trim()}" created and synced to Supabase!`,
        });
      }

      setTimeout(() => {
        router.push('/admin/batches');
      }, 1200);

    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save error';
      setNotification({ type: 'error', message: msg });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-left max-w-4xl mx-auto pb-20">
      
      {/* Top Header with Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div className="flex items-center gap-3.5">
          <Link
            href="/admin/batches"
            className="p-2.5 rounded-xl border border-[#E5E7EB] bg-white text-[#0A0A0A] hover:bg-[#F8F9FA] transition-all shadow-xs flex items-center gap-1.5 text-[14px] font-semibold"
          >
            <ArrowLeft className="w-4 h-4 text-[#6B7280]" />
            <span>Back to Batches</span>
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#0A0A0A] tracking-tight">
                {isEditing ? 'Edit Cohort Batch' : 'Create New Cohort Batch'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                {isEditing ? 'Batch Editor' : 'New Cohort'}
              </span>
            </div>
            <p className="text-[13px] text-[#6B7280] mt-0.5">
              Configure student cohorts, assign faculty leads, and manage academic sessions.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <Link href="/admin/batches">
            <Button variant="outline" size="sm">
              Cancel
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting}
            icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          >
            {isSubmitting
              ? 'Saving to Supabase...'
              : parsedStudents.length > 0
              ? isEditing
                ? `Save & Enroll (${parsedStudents.length})`
                : `Create & Enroll (${parsedStudents.length})`
              : isEditing
              ? 'Save Changes'
              : 'Create Cohort'}
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2.5 text-[14px] font-medium">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <X className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="p-6 sm:p-7 space-y-5 border-[#E5E7EB]">
          
          {/* Cohort Presets Selector */}
          <div className="space-y-2">
            <label className="block text-[13px] font-semibold text-[#0A0A0A]">
              Quick Presets / Templates
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setName('CREAM LAYER – I');
                  setYear('Cream Layer I');
                  setAcademicSession('CORE GROUP (10 INTERNS)');
                  setDescription('Elite Core Group driving core lab architecture, high-level research prototypes, and system integrations.');
                }}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border transition-all ${
                  year === 'Cream Layer I'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-[#0A0A0A] hover:bg-gray-50'
                }`}
              >
                Cream Layer I (Core)
              </button>
              <button
                type="button"
                onClick={() => {
                  setName('CREAM LAYER – II');
                  setYear('Cream Layer II');
                  setAcademicSession('4TH YEARS (06 INTERNS)');
                  setDescription('Final year senior research interns leading hardware deployments, testing protocols, and mentorship.');
                }}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border transition-all ${
                  year === 'Cream Layer II'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-[#0A0A0A] hover:bg-gray-50'
                }`}
              >
                Cream Layer II (4th Yr)
              </button>
              <button
                type="button"
                onClick={() => {
                  setName('CREAM LAYER – III');
                  setYear('Cream Layer III');
                  setAcademicSession('3RD YEARS (13 INTERNS)');
                  setDescription('Pre-final year research interns focusing on sensor grids, edge AI pipelines, and embedded software.');
                }}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border transition-all ${
                  year === 'Cream Layer III'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-[#0A0A0A] hover:bg-gray-50'
                }`}
              >
                Cream Layer III (3rd Yr)
              </button>
              {COHORT_YEARS.slice(0, 4).map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => handleYearSelect(y)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-bold border transition-all ${
                    year === y
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-[#0A0A0A] hover:bg-gray-50'
                  }`}
                >
                  Batch {y}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Input
              label="Batch Cohort Name *"
              placeholder="e.g. Batch 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="Batch Year Identifier *"
              placeholder="e.g. 2026"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Academic Session"
              placeholder="e.g. 2025 – 2026 Senior Research Cohort"
              value={academicSession}
              onChange={(e) => setAcademicSession(e.target.value)}
            />

            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[#0A0A0A]">Cohort Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BatchInfo['status'])}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
              >
                <option value="active">Active Cohort (Ongoing Research)</option>
                <option value="upcoming">Upcoming Cohort (Pre-Enrollment)</option>
                <option value="graduated">Graduated Alumni Cohort</option>
              </select>
            </div>
          </div>

          {/* Dynamic Faculty Mentor Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-[13px] font-semibold text-[#0A0A0A]">
                Faculty Mentor In-Charge
              </label>
              <Link href="/admin/faculty/new" className="text-[12px] font-semibold text-blue-600 hover:text-blue-800">
                + Add New Faculty
              </Link>
            </div>
            <select
              value={mentorLead}
              onChange={(e) => setMentorLead(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            >
              {innovators.map((f) => (
                <option key={f.id} value={f.name}>
                  {f.name} ({f.designation} {f.department ? `– ${f.department}` : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Date"
              placeholder="e.g. August 2025"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End Date"
              placeholder="e.g. June 2026"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <Textarea
            label="Cohort Mission / Research Focus"
            placeholder="Describe key research domains, sensor testbed targets, and goals for this student batch..."
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Card>

        {/* Add Multiple Students via CSV (Right after Batch Details) */}
        <Card className="p-6 sm:p-7 space-y-5 border-[#E5E7EB]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F3F4F6]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[17px] font-bold text-[#0A0A0A]">
                    Add Students via CSV
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                    Optional • Bulk Import
                  </span>
                </div>
                <p className="text-[13px] text-[#6B7280] mt-0.5">
                  Upload a CSV file (or paste CSV rows) to enroll multiple students directly into{' '}
                  <strong className="text-[#0A0A0A]">{name.trim() || `Batch ${year || 'New'}`}</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPasteCsv((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors ${
                  showPasteCsv
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-[#374151] border-[#E5E7EB] hover:bg-[#F8F9FA]'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>{showPasteCsv ? 'Hide Paste Box' : 'Paste CSV'}</span>
              </button>

              <button
                type="button"
                onClick={() => downloadSampleCsvTemplate(year.trim() || name.trim() || 'Batch_2026')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[12px] font-semibold text-blue-700 hover:bg-blue-100/70 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV Template</span>
              </button>
            </div>
          </div>

          {showPasteCsv && (
            <div className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[12.5px] font-semibold text-[#0A0A0A]">
                  Paste CSV Content (First row must be column headers)
                </label>
                <span className="text-[11px] text-[#6B7280]">
                  e.g. Name, Roll No, Email, Year, Branch, Domain, Role, Team Name
                </span>
              </div>
              <textarea
                rows={5}
                value={rawCsvText}
                onChange={(e) => setRawCsvText(e.target.value)}
                placeholder={`Name,Roll No,Email,Phone,Academic Year,Branch,Domain,Role,Team Name\nAarav Sharma,2200290100012,aarav@kiet.edu,9876543210,4th Year,CSE,AI & Computer Vision,Team Lead,Team Alpha\nRohan Verma,2200290100045,rohan@kiet.edu,9812345678,4th Year,ECE,IoT & Sensors,Student,Team Alpha`}
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[12.5px] font-mono text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPasteCsv(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!rawCsvText.trim()}
                  onClick={handleParsePastedCsv}
                >
                  Parse Pasted CSV
                </Button>
              </div>
            </div>
          )}

          {/* CSV File Dropzone */}
          <div
            onClick={() => csvInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingCsv(true);
            }}
            onDragLeave={() => setIsDraggingCsv(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDraggingCsv(false);
              const file = e.dataTransfer.files?.[0];
              if (file) await handleCsvFileProcess(file);
            }}
            className={`border-2 border-dashed rounded-xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
              isDraggingCsv
                ? 'border-blue-600 bg-blue-50/70'
                : parsedStudents.length > 0
                ? 'border-emerald-300 bg-emerald-50/30 hover:border-emerald-400'
                : 'border-[#E5E7EB] bg-[#F8F9FA] hover:border-blue-500 hover:bg-white'
            }`}
          >
            <input
              type="file"
              ref={csvInputRef}
              accept=".csv,.xlsx,.xls"
              onChange={handleCsvInputChange}
              className="hidden"
            />
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 ${
                parsedStudents.length > 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-blue-50 text-blue-600'
              }`}
            >
              {isParsingCsv ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>
            <p className="text-[14.5px] font-semibold text-[#0A0A0A]">
              {csvFileName
                ? `Loaded: ${csvFileName} (${parsedStudents.length} students)`
                : 'Click to add CSV file or drag and drop here'}
            </p>
            <p className="text-[12.5px] text-[#6B7280] mt-1">
              Supports <span className="font-semibold text-[#374151]">.csv</span>, .xlsx, .xls • Columns: Name, Roll No, Email, Phone, Year, Branch, Domain, Role, Team Name, Skills
            </p>
          </div>

          {/* Parsed CSV Students Preview */}
          {parsedStudents.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50/60 border border-blue-200 rounded-xl px-4 py-2.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-blue-900">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>
                    {parsedStudents.length} student{parsedStudents.length === 1 ? '' : 's'} ready to be enrolled into{' '}
                    <span className="underline decoration-blue-400">{name.trim() || `Batch ${year}`}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearCsv}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-rose-600 hover:text-rose-800"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear CSV</span>
                </button>
              </div>

              <div className="max-h-72 overflow-auto border border-[#E5E7EB] rounded-xl">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#6B7280] sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">#</th>
                      <th className="py-2.5 px-3 font-semibold">Name</th>
                      <th className="py-2.5 px-3 font-semibold">Roll No</th>
                      <th className="py-2.5 px-3 font-semibold">Email</th>
                      <th className="py-2.5 px-3 font-semibold">Year & Branch</th>
                      <th className="py-2.5 px-3 font-semibold">Domain</th>
                      <th className="py-2.5 px-3 font-semibold">Role</th>
                      <th className="py-2.5 px-3 font-semibold">Team</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] bg-white">
                    {parsedStudents.map((student, idx) => (
                      <tr key={`${student.rollNo}-${idx}`} className="hover:bg-[#F8F9FA]">
                        <td className="py-2 px-3 text-[#9CA3AF] font-mono">{idx + 1}</td>
                        <td className="py-2 px-3 font-semibold text-[#0A0A0A] whitespace-nowrap">
                          {student.name}
                        </td>
                        <td className="py-2 px-3 font-mono text-[#4B5563] whitespace-nowrap">
                          {student.rollNo}
                        </td>
                        <td className="py-2 px-3 text-[#6B7280] whitespace-nowrap">
                          {student.email}
                        </td>
                        <td className="py-2 px-3 text-[#374151] whitespace-nowrap">
                          {student.year || '3rd Year'} • {student.branch || 'CSE'}
                        </td>
                        <td className="py-2 px-3 text-[#4B5563] whitespace-nowrap">
                          {student.domain || 'IoT & Embedded Systems'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              student.role === 'Team Lead'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {student.role || 'Student'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[#4B5563] whitespace-nowrap">
                          {student.teamName || 'Unassigned'}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveParsedRow(idx)}
                            className="p-1 rounded text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Remove student from import"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#F3F4F6]">
            <Link href="/admin/batches">
              <Button type="button" variant="outline" size="sm">
                Cancel
              </Button>
            </Link>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting}
              icon={isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            >
              {isSubmitting
                ? 'Syncing...'
                : parsedStudents.length > 0
                ? isEditing
                  ? `Save Batch & Enroll ${parsedStudents.length} Students`
                  : `Create Batch & Enroll ${parsedStudents.length} Students`
                : isEditing
                ? 'Save Changes'
                : 'Create Cohort Batch'}
            </Button>
          </div>
        </Card>
      </form>

    </div>
  );
}

export default function AdminNewBatchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[#6B7280]">Loading batch creator...</div>}>
      <BatchEditorContent />
    </Suspense>
  );
}
