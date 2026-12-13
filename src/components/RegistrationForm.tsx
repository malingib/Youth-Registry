import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Users,
  ExternalLink,
  FileSpreadsheet,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { appendRecordToSheet, updateRecordInSheet } from '../services/googleSheetsService';
import { googleSignIn } from '../services/googleAuth';
import {
  ALL_SECTIONS,
  EMPTY_FORM_DRAFT,
  FORM_OPTIONS,
  LIFE_STAGE_OPTIONS,
  SECTION_LABELS,
  SECTION_TITLES,
  getActiveSections,
  getBranchingDescription,
} from '../data/youthOptions';
import { BoardingStatus, Gender, LifeStage, SectionNumber, YouthFormDraft, YouthRecord } from '../types/youth';
import {
  buildTsvRow,
  calculateAge,
  copyToClipboard,
  formatCurrentTimestamp,
  splitCommaList,
  toggleCommaListValue,
} from '../utils/youthHelpers';

interface RegistrationFormProps {
  spreadsheetId: string;
  sheetTitle: string;
  accessToken: string | null;
  currentUser: User | null;
  webhookUrl: string;
  editingRecord: YouthRecord | null;
  onCancelEdit: () => void;
  onSaveRecord: (record: YouthRecord, isEdit: boolean) => void;
  onOpenDatabase: () => void;
  onOpenSyncSettings: () => void;
  onSignInGoogle?: () => void;
  isPublicView?: boolean;
}

function draftFromRecord(record: YouthRecord): YouthFormDraft {
  return {
    fullName: record.fullName,
    dob: record.dob,
    gender: record.gender,
    placeOfBirth: record.placeOfBirth,
    residentialArea: record.residentialArea,
    whatsappPhone: record.whatsappPhone,
    email: record.email,
    lifeStage: record.lifeStage,
    schoolName: record.schoolName,
    formOrYear: record.formOrYear,
    courseName: record.courseName,
    boardingStatus: record.boardingStatus,
    employmentStatus: record.employmentStatus,
    workplace: record.workplace,
    workingDays: record.workingDays,
    workingHours: record.workingHours,
    fellowshipTimes: record.fellowshipTimes,
    attendanceLength: record.attendanceLength,
    baptizedStatus: record.baptizedStatus,
    ministries: record.ministries,
    talents: record.talents,
    guardianName: record.guardianName,
    guardianRelationship: record.guardianRelationship,
    guardianPhone: record.guardianPhone,
    medicalNotes: record.medicalNotes,
    topics: record.topics,
    prayerMentorship: record.prayerMentorship,
    contactMethod: record.contactMethod,
  };
}

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  spreadsheetId,
  sheetTitle,
  accessToken,
  currentUser,
  webhookUrl,
  editingRecord,
  onCancelEdit,
  onSaveRecord,
  onOpenDatabase,
  onOpenSyncSettings,
  onSignInGoogle,
  isPublicView = false,
}) => {
  const [draft, setDraft] = useState<YouthFormDraft>(() =>
    editingRecord ? draftFromRecord(editingRecord) : { ...EMPTY_FORM_DRAFT }
  );
  const [currentSection, setCurrentSection] = useState<SectionNumber>(1);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [syncError, setSyncError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<YouthRecord | null>(null);
  const [syncOutcome, setSyncOutcome] = useState<'synced' | 'offline' | 'local'>('local');
  const [tsvCopied, setTsvCopied] = useState(false);

  // Sync draft if editingRecord changes
  useEffect(() => {
    if (editingRecord) {
      setDraft(draftFromRecord(editingRecord));
      setCurrentSection(1);
      setSubmittedRecord(null);
      setErrorMsg('');
    }
  }, [editingRecord]);

  const activeSections = useMemo(() => getActiveSections(draft.lifeStage), [draft.lifeStage]);
  const branchingText = useMemo(() => getBranchingDescription(draft.lifeStage), [draft.lifeStage]);
  const calculatedAge = useMemo(() => calculateAge(draft.dob), [draft.dob]);
  const isMinor = calculatedAge !== null && calculatedAge < 18;

  // Keep currentSection valid when lifeStage changes
  useEffect(() => {
    if (!activeSections.includes(currentSection)) {
      const nextValid =
        activeSections.find((s) => s > currentSection) ?? activeSections[activeSections.length - 1];
      setCurrentSection(nextValid);
    }
  }, [activeSections, currentSection]);

  const currentIndex = Math.max(0, activeSections.indexOf(currentSection));
  const totalActive = activeSections.length;
  const progressPercent = Math.round(((currentIndex + 1) / totalActive) * 100);
  const isLastActive = currentIndex === totalActive - 1;

  const updateField = <K extends keyof YouthFormDraft>(field: K, value: YouthFormDraft[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
  };

  const validateSection = (secNum: SectionNumber): boolean => {
    if (secNum === 1) {
      if (!draft.fullName.trim()) {
        setErrorMsg('Please enter the Full Name in Section 1.');
        return false;
      }
      if (!draft.dob) {
        setErrorMsg('Please select a Date of Birth in Section 1.');
        return false;
      }
      if (!draft.gender) {
        setErrorMsg('Please select a Gender in Section 1.');
        return false;
      }
      if (!draft.residentialArea.trim()) {
        setErrorMsg('Please enter the Current Residential Area / Estate / Village in Section 1.');
        return false;
      }
      if (!draft.whatsappPhone.trim()) {
        setErrorMsg('Please enter a Phone Number (WhatsApp) in Section 1.');
        return false;
      }
      if (!draft.lifeStage) {
        setErrorMsg('Please select Current Life Stage so the form can route correctly.');
        return false;
      }
    }

    if (secNum === 5 && isMinor) {
      if (!draft.guardianName.trim()) {
        setErrorMsg('Parent / Guardian Full Name is required for teens under 18.');
        return false;
      }
      if (!draft.guardianRelationship) {
        setErrorMsg('Relationship to You is required for teens under 18.');
        return false;
      }
      if (!draft.guardianPhone.trim()) {
        setErrorMsg('Parent / Guardian Phone Number is required for teens under 18.');
        return false;
      }
    }

    setErrorMsg('');
    return true;
  };

  const handleNext = () => {
    if (!validateSection(currentSection)) return;
    if (currentIndex < activeSections.length - 1) {
      setCurrentSection(activeSections[currentIndex + 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    setErrorMsg('');
    if (currentIndex > 0) {
      setCurrentSection(activeSections[currentIndex - 1]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleJumpSection = (secNum: SectionNumber) => {
    setErrorMsg('');
    setSubmittedRecord(null);
    setCurrentSection(secNum);
  };

  const handleReset = () => {
    setDraft({ ...EMPTY_FORM_DRAFT });
    setCurrentSection(1);
    setErrorMsg('');
    setSubmittedRecord(null);
    setTsvCopied(false);
    if (editingRecord) {
      onCancelEdit();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFillTestYouthData = () => {
    setDraft({
      fullName: 'Caleb Muye',
      dob: '2007-11-15',
      gender: 'Male',
      placeOfBirth: 'Nairobi',
      residentialArea: 'Kilimani, Nairobi',
      whatsappPhone: '+254 712 345 678',
      email: 'caleb.muye@example.com',
      lifeStage: 'High School / Secondary',
      schoolName: 'Starehe Boys Centre',
      formOrYear: 'Form 4',
      courseName: 'KCSE Curriculum',
      boardingStatus: 'Yes',
      employmentStatus: 'Not Applicable',
      workplace: 'N/A',
      workingDays: 'N/A',
      workingHours: 'N/A',
      fellowshipTimes: 'Saturdays 2:00 PM - 5:00 PM',
      attendanceLength: '6 months – 2 years',
      baptizedStatus: 'Yes',
      ministries: 'Media & Tech, Teens Ministry',
      talents: 'Guitar, Coding, Singing',
      guardianName: 'Grace Muye',
      guardianRelationship: 'Mother',
      guardianPhone: '+254 722 555 666',
      medicalNotes: 'None',
      topics: 'Faith & Apologetics, Career Wisdom',
      prayerMentorship: 'Seeking guidance on college choices and spiritual growth',
      contactMethod: 'WhatsApp',
    });
    setCurrentSection(1);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateSection(1)) {
      setCurrentSection(1);
      return;
    }
    if (!validateSection(5)) {
      setCurrentSection(5);
      return;
    }

    const record: YouthRecord = {
      id: editingRecord ? editingRecord.id : `youth-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: editingRecord ? editingRecord.timestamp : formatCurrentTimestamp(),
      age: calculatedAge !== null ? String(calculatedAge) : '',
      fullName: draft.fullName.trim(),
      dob: draft.dob,
      gender: draft.gender,
      placeOfBirth: draft.placeOfBirth.trim(),
      residentialArea: draft.residentialArea.trim(),
      whatsappPhone: draft.whatsappPhone.trim(),
      email: draft.email.trim(),
      lifeStage: draft.lifeStage,
      schoolName: draft.schoolName.trim(),
      formOrYear: draft.formOrYear.trim(),
      courseName: draft.courseName.trim(),
      boardingStatus: draft.boardingStatus,
      employmentStatus: draft.employmentStatus,
      workplace: draft.workplace.trim(),
      workingDays: draft.workingDays.trim(),
      workingHours: draft.workingHours.trim(),
      fellowshipTimes: draft.fellowshipTimes.trim(),
      attendanceLength: draft.attendanceLength,
      baptizedStatus: draft.baptizedStatus,
      ministries: draft.ministries.trim(),
      talents: draft.talents.trim(),
      guardianName: draft.guardianName.trim(),
      guardianRelationship: draft.guardianRelationship,
      guardianPhone: draft.guardianPhone.trim(),
      medicalNotes: draft.medicalNotes.trim(),
      topics: draft.topics.trim(),
      prayerMentorship: draft.prayerMentorship.trim(),
      contactMethod: draft.contactMethod,
      syncStatus: 'local',
    };

    let outcome: 'synced' | 'offline' | 'local' = 'local';
    setSyncError('');

    if (isPublicView) {
      if (!webhookUrl) {
        setSyncError('Registration is not available yet. Please contact the church administrator.');
        return;
      }
      setIsSubmitting(true);
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(record),
        });
        // no-cors returns an opaque response; delivery cannot be confirmed by the browser.
        outcome = 'offline';
        record.syncStatus = 'offline';
      } catch (err: unknown) {
        setSyncError(err instanceof Error ? err.message : String(err));
        setIsSubmitting(false);
        return;
      } finally {
        setIsSubmitting(false);
      }
    } else {
      const activeToken = accessToken || sessionStorage.getItem('church_google_access_token');
      if (!spreadsheetId || !activeToken) {
        setSyncError('Connect Google Sheets and sign in before saving. No local-only records are stored.');
        return;
      }
      setIsSubmitting(true);
      try {
        if (editingRecord) {
          await updateRecordInSheet(spreadsheetId, sheetTitle || 'Youth Database', record, activeToken);
          record.rowNumber = editingRecord.rowNumber;
        } else {
          const result = await appendRecordToSheet(spreadsheetId, sheetTitle || 'Youth Database', record, activeToken);
          const match = result.updatedRange.match(/![A-Z]+(\\d+)/);
          if (match) record.rowNumber = Number(match[1]);
        }
        outcome = 'synced';
        record.syncStatus = 'synced';
      } catch (err: unknown) {
        setSyncError(err instanceof Error ? err.message : String(err));
        setIsSubmitting(false);
        return;
      } finally {
        setIsSubmitting(false);
      }
    }

    onSaveRecord(record, Boolean(editingRecord));
    setSyncOutcome(outcome);
    setSubmittedRecord(record);
    setTsvCopied(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyTsv = async () => {
    if (!submittedRecord) return;
    const ok = await copyToClipboard(buildTsvRow(submittedRecord));
    if (ok) {
      setTsvCopied(true);
      setTimeout(() => setTsvCopied(false), 3000);
    }
  };

  // =========================================================================
  // Submitted Summary View
  // =========================================================================
  if (submittedRecord) {
    if (isPublicView) {
      return (
        <div className="max-w-2xl mx-auto space-y-6 pt-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-6 text-center shadow-xs">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full">
                {syncOutcome === 'synced' ? 'Saved to Google Sheets' : 'Submission Sent'}
              </span>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Thank You, {submittedRecord.fullName}!
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                {syncOutcome === 'synced' ? 'Your registration has been saved to the church Google Sheet. We are excited to welcome you into fellowship!' : 'Your form was sent, but this browser cannot verify that the church Google Sheet received it. Please contact the church if you need confirmation.'}
              </p>
            </div>

            {submittedRecord.prayerMentorship && (
              <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-4 text-left space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                  Prayer &amp; Mentorship
                </span>
                <p className="text-xs text-indigo-950 leading-relaxed">
                  Your prayer and mentorship note was included in the form. A leader can follow up via{' '}
                  <span className="font-semibold text-indigo-900">
                    {submittedRecord.contactMethod || 'WhatsApp'}
                  </span>
                  .
                </p>
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left space-y-2.5">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Registration Summary
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                <div>
                  <span className="text-slate-400">WhatsApp:</span>{' '}
                  <span className="font-medium text-slate-900">{submittedRecord.whatsappPhone}</span>
                </div>
                <div>
                  <span className="text-slate-400">Life Stage:</span>{' '}
                  <span className="font-medium text-slate-900">{submittedRecord.lifeStage}</span>
                </div>
                <div>
                  <span className="text-slate-400">Residence:</span>{' '}
                  <span className="font-medium text-slate-900">{submittedRecord.residentialArea}</span>
                </div>
                <div>
                  <span className="text-slate-400">Fellowship:</span>{' '}
                  <span className="font-medium text-slate-900">
                    {submittedRecord.fellowshipTimes || 'Saturdays / Sundays'}
                  </span>
                </div>
                {submittedRecord.ministries && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-400">Ministry Interest:</span>{' '}
                    <span className="font-medium text-slate-900">{submittedRecord.ministries}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm transition cursor-pointer shadow-xs"
              >
                Register Another Teen or Member
              </button>
            </div>
          </div>
        </div>
      );
    }

    const tsvOutput = buildTsvRow(submittedRecord);
    const summaryGroups: { title: string; items: { label: string; value: string }[] }[] = [
      {
        title: '1. Personal & Contact Details',
        items: [
          { label: 'Full Name', value: submittedRecord.fullName },
          {
            label: 'Date of Birth & Age',
            value: submittedRecord.dob
              ? `${submittedRecord.dob} (${submittedRecord.age || '—'} yrs)`
              : '—',
          },
          { label: 'Gender', value: submittedRecord.gender || '—' },
          { label: 'Home County', value: submittedRecord.placeOfBirth || '—' },
          { label: 'Residential Area', value: submittedRecord.residentialArea || '—' },
          { label: 'WhatsApp Phone', value: submittedRecord.whatsappPhone || '—' },
          { label: 'Email Address', value: submittedRecord.email || '—' },
          { label: 'Current Life Stage', value: submittedRecord.lifeStage || '—' },
        ],
      },
      {
        title: '2. Education & Schooling',
        items: [
          { label: 'School / College / Univ', value: submittedRecord.schoolName || '—' },
          { label: 'Form / Grade / Year', value: submittedRecord.formOrYear || '—' },
          { label: 'Course / Program', value: submittedRecord.courseName || '—' },
          { label: 'Boarding Student', value: submittedRecord.boardingStatus || '—' },
        ],
      },
      {
        title: '3. Work & Availability',
        items: [
          { label: 'Employment Status', value: submittedRecord.employmentStatus || '—' },
          { label: 'Workplace / Business', value: submittedRecord.workplace || '—' },
          { label: 'Typical Working Days', value: submittedRecord.workingDays || '—' },
          { label: 'Typical Working Hours', value: submittedRecord.workingHours || '—' },
          { label: 'Preferred Fellowship Times', value: submittedRecord.fellowshipTimes || '—' },
        ],
      },
      {
        title: '4. Church Involvement & Ministry',
        items: [
          { label: 'Church Attendance', value: submittedRecord.attendanceLength || '—' },
          { label: 'Baptized Status', value: submittedRecord.baptizedStatus || '—' },
          { label: 'Ministries / Departments', value: submittedRecord.ministries || '—' },
          { label: 'Talents, Skills & Interests', value: submittedRecord.talents || '—' },
        ],
      },
      {
        title: '5. Emergency & Parent/Guardian Info',
        items: [
          { label: 'Parent / Guardian Name', value: submittedRecord.guardianName || '—' },
          { label: 'Relationship', value: submittedRecord.guardianRelationship || '—' },
          { label: 'Guardian Phone', value: submittedRecord.guardianPhone || '—' },
          { label: 'Medical / Allergies', value: submittedRecord.medicalNotes || 'None noted' },
        ],
      },
      {
        title: '6. Spiritual Growth & Feedback',
        items: [
          { label: 'Requested Session Topics', value: submittedRecord.topics || '—' },
          { label: 'Prayer / Mentorship Needs', value: submittedRecord.prayerMentorship || '—' },
          { label: 'Preferred Contact Method', value: submittedRecord.contactMethod || '—' },
        ],
      },
    ];

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {editingRecord
                    ? 'Member record updated in Database Tracker'
                    : syncOutcome === 'synced'
                      ? spreadsheetId
                        ? 'Appended directly to your online Google Sheet!'
                        : 'Saved to Database Tracker & synced to Google Sheet webhook'
                      : syncOutcome === 'offline'
                        ? syncError || 'Could not reach online Google Sheet (saved locally)'
                        : 'Saved to Database Tracker'}
                </span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                {submittedRecord.fullName}
              </h2>
              <p className="text-sm text-slate-600">
                Registered {submittedRecord.timestamp}
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  ·
                </span>
                Age {submittedRecord.age || '—'}
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  ·
                </span>
                {submittedRecord.lifeStage}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {spreadsheetId && (
                <a
                  href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Open in Google Sheets</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={onOpenDatabase}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>View in Database</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Register Another Youth</span>
              </button>
            </div>
          </div>

          {/* 30-Column Tab-Separated Row Export */}
          <div className="bg-slate-900 text-slate-100 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  30-Column Google Sheets Row (TSV)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Column D (<code className="font-mono text-amber-300">Current Age</code>) outputs{' '}
                  <code className="font-mono text-amber-300">[FORMULA_COL_D]</code> to preserve your{' '}
                  <code className="font-mono text-amber-300">DATEDIF</code> formula when pasted.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyTsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tsvCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{tsvCopied ? 'Copied Row' : 'Copy Row for Sheets'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto text-emerald-300 whitespace-pre">
              {tsvOutput}
            </pre>
          </div>

          {/* Clean Structured Summary Grid (No nested cards) */}
          <div className="divide-y divide-slate-200">
            {summaryGroups.map((group) => (
              <div key={group.title} className="py-5 first:pt-2 last:pb-0">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">{group.title}</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">
                  {group.items.map((item) => (
                    <div key={item.label}>
                      <dt className="text-xs text-slate-500">{item.label}</dt>
                      <dd className="text-sm font-medium text-slate-900 mt-0.5 break-words">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // Main 6-Section Form View
  // =========================================================================
  const customWorkingDays = splitCommaList(draft.workingDays).filter(
    (v) => !FORM_OPTIONS.workingDays.includes(v)
  );
  const customFellowshipTimes = splitCommaList(draft.fellowshipTimes).filter(
    (v) => !FORM_OPTIONS.fellowshipTimes.includes(v)
  );
  const customMinistries = splitCommaList(draft.ministries).filter(
    (v) => !FORM_OPTIONS.ministries.includes(v)
  );
  const customTalents = splitCommaList(draft.talents).filter(
    (v) => !FORM_OPTIONS.talents.includes(v)
  );
  const customTopics = splitCommaList(draft.topics).filter(
    (v) => !FORM_OPTIONS.topics.includes(v)
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Contextual Workspace Control Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {isPublicView
                ? 'Church Teens & Youth Registration'
                : editingRecord
                  ? `Editing Member: ${editingRecord.fullName}`
                  : 'Church Teens & Youth Registration'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isPublicView
                ? 'Welcome! Complete your details below. High school students, university students, and working youth are routed dynamically.'
                : branchingText}
              {!isPublicView && (
                <>
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSyncSettings}
                    className={`font-semibold cursor-pointer hover:underline ${
                      spreadsheetId
                        ? 'text-emerald-700'
                        : webhookUrl
                          ? 'text-indigo-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {spreadsheetId
                      ? `Google Sheet Sync Active (${sheetTitle || 'Youth Database'})`
                      : webhookUrl
                        ? 'Apps Script Webhook Active'
                        : 'Google Sheet Not Linked (Click to Connect)'}
                  </button>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleFillTestYouthData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              title="Instantly auto-fill form with test youth details"
            >
              <span>✨ Fill Test Data</span>
            </button>
            {!isPublicView && editingRecord && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            {!isPublicView && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium tabular-nums">
              Active Step {currentIndex + 1} of {totalActive} · Section {currentSection} of 6
            </span>
            <span className="font-mono font-semibold text-indigo-700 tabular-nums">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-700 rounded-full transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Interactive Section Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-1" role="tablist" aria-label="Registration Sections">
          {ALL_SECTIONS.map((secNum) => {
            const isActive = activeSections.includes(secNum);
            const isCurrent = currentSection === secNum;
            return (
              <button
                key={secNum}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => handleJumpSection(secNum)}
                title={
                  isActive
                    ? `Go to ${SECTION_LABELS[secNum]}`
                    : `Skipped for ${draft.lifeStage} (click to inspect)`
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCurrent
                    ? 'bg-indigo-700 text-white'
                    : isActive
                      ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      : 'bg-slate-50 text-slate-400 line-through hover:text-slate-600'
                }`}
              >
                {SECTION_LABELS[secNum]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Online Sync Status & Alerts (Visible only in leader view) */}
      {!isPublicView && !spreadsheetId && !webhookUrl && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-amber-700 shrink-0" />
            <span>
              Google Sheet is not connected yet. Connect your Google Sheet so new youth registrations write directly online to your spreadsheet.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className="px-3.5 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer"
          >
            Connect Google Sheet
          </button>
        </div>
      )}

      {!isPublicView && spreadsheetId && !accessToken && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl p-4 text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-indigo-700 shrink-0" />
            <span>
              Google Sheet linked ({sheetTitle}). Please sign in with Google to grant permission to save rows directly to your sheet.
            </span>
          </div>
          <button
            type="button"
            onClick={onSignInGoogle || onOpenSyncSettings}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {/* Validation Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Section Form Card */}
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-semibold text-indigo-700">Section {currentSection} of 6</span>
              {currentSection === 2 && (
                <span>Routes directly to Section 4 (skips Section 3 Work)</span>
              )}
              {currentSection === 3 && <span>Continues to Section 4 (Church Involvement)</span>}
              {currentSection === 5 && (
                <span className={isMinor ? 'font-semibold text-rose-700' : 'text-slate-600'}>
                  {isMinor
                    ? 'Required for teens under 18'
                    : 'Required under 18 · Optional emergency contact for 18+'}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {SECTION_TITLES[currentSection].title}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {SECTION_TITLES[currentSection].subtitle}
            </p>
          </div>

          {/* SECTION 1: Personal & Contact Details */}
          {currentSection === 1 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="fullName" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fullName"
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="e.g., Faith Wanjiku Mwangi"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="dob" className="block text-sm font-semibold text-slate-800">
                      Date of Birth <span className="text-rose-600">*</span>
                    </label>
                    {calculatedAge !== null && (
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          isMinor ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        Age {calculatedAge} {calculatedAge === 1 ? 'yr' : 'yrs'} ·{' '}
                        {isMinor ? 'Under 18 (Teen)' : '18+ (Young Adult)'}
                      </span>
                    )}
                  </div>
                  <input
                    id="dob"
                    type="date"
                    value={draft.dob}
                    onChange={(e) => updateField('dob', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-mono focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                  {isMinor && (
                    <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Under 18 detected: Parent/Guardian details in Section 5 will be required for youth consent &amp; safety.
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Gender <span className="text-rose-600">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Male', 'Female'] as Gender[]).map((g) => (
                      <label
                        key={g}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm font-medium ${
                          draft.gender === g
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value={g}
                          checked={draft.gender === g}
                          onChange={() => updateField('gender', g)}
                          className="h-4 w-4 text-indigo-700 focus:ring-indigo-700"
                        />
                        <span>{g}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="placeOfBirth" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Place of Birth / Home County
                  </label>
                  <input
                    id="placeOfBirth"
                    type="text"
                    value={draft.placeOfBirth}
                    onChange={(e) => updateField('placeOfBirth', e.target.value)}
                    placeholder="e.g., Kiambu / Nyeri / Kisumu"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="residentialArea" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Current Residential Area / Estate / Village <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="residentialArea"
                    type="text"
                    value={draft.residentialArea}
                    onChange={(e) => updateField('residentialArea', e.target.value)}
                    placeholder="e.g., Ruiru Membley, Madaraka, Kasarani"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="whatsappPhone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Phone Number (WhatsApp) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="whatsappPhone"
                    type="tel"
                    value={draft.whatsappPhone}
                    onChange={(e) => updateField('whatsappPhone', e.target.value)}
                    placeholder="e.g., +254 712 345 678"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={draft.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="e.g., faith.mwangi@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lifeStage" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Current Life Stage <span className="text-rose-600">*</span>
                </label>
                <select
                  id="lifeStage"
                  value={draft.lifeStage}
                  onChange={(e) => updateField('lifeStage', e.target.value as LifeStage | '')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                >
                  <option value="">-- Select your current life stage --</option>
                  {LIFE_STAGE_OPTIONS.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1.5">
                  Students route to Education (Section 2); Employed or Self-Employed route to Work (Section 3); In Transition or Other continue straight to Church Involvement (Section 4).
                </p>
              </div>
            </div>
          )}

          {/* SECTION 2: Education & Schooling */}
          {currentSection === 2 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="schoolName" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Name of School / College / University
                </label>
                <input
                  id="schoolName"
                  type="text"
                  value={draft.schoolName}
                  onChange={(e) => updateField('schoolName', e.target.value)}
                  placeholder="e.g., Alliance High School, Strathmore University"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="formOrYear" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Current Form / Grade / Year of Study
                  </label>
                  <input
                    id="formOrYear"
                    type="text"
                    value={draft.formOrYear}
                    onChange={(e) => updateField('formOrYear', e.target.value)}
                    placeholder="e.g., Form 3, Year 2, Grade 10"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="courseName" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Course / Program of Study
                  </label>
                  <input
                    id="courseName"
                    type="text"
                    value={draft.courseName}
                    onChange={(e) => updateField('courseName', e.target.value)}
                    placeholder="e.g., KCSE Curriculum, BSc. Computer Science"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Are you a boarding student?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['Yes', 'No', 'Not applicable'] as BoardingStatus[]).map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm font-medium ${
                        draft.boardingStatus === opt
                          ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900'
                          : 'border-slate-300 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="boardingStatus"
                        value={opt}
                        checked={draft.boardingStatus === opt}
                        onChange={() => updateField('boardingStatus', opt)}
                        className="h-4 w-4 text-indigo-700"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: Work & Availability */}
          {currentSection === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="employmentStatus" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Employment Status
                  </label>
                  <select
                    id="employmentStatus"
                    value={draft.employmentStatus}
                    onChange={(e) => updateField('employmentStatus', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  >
                    <option value="">-- Select status --</option>
                    {FORM_OPTIONS.employmentStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="workplace" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Workplace / Business / Industry
                  </label>
                  <input
                    id="workplace"
                    type="text"
                    value={draft.workplace}
                    onChange={(e) => updateField('workplace', e.target.value)}
                    placeholder="e.g., Commercial Bank, Boutique Studio"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Typical Working Days
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {FORM_OPTIONS.workingDays.map((day) => {
                    const checked = splitCommaList(draft.workingDays).includes(day);
                    return (
                      <label
                        key={day}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition text-sm ${
                          checked
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900 font-medium'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateField('workingDays', toggleCommaListValue(draft.workingDays, day))
                          }
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{day}</span>
                      </label>
                    );
                  })}
                </div>
                {customWorkingDays.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Imported / custom schedule: {customWorkingDays.join(', ')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="workingHours" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Typical Working Hours
                </label>
                <input
                  id="workingHours"
                  type="text"
                  value={draft.workingHours}
                  onChange={(e) => updateField('workingHours', e.target.value)}
                  placeholder="e.g., 8:00 AM - 5:00 PM, Shift work, Flexible"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Best Days &amp; Times for Youth Fellowships / Activities
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {FORM_OPTIONS.fellowshipTimes.map((slot) => {
                    const checked = splitCommaList(draft.fellowshipTimes).includes(slot);
                    return (
                      <label
                        key={slot}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 cursor-pointer transition text-sm ${
                          checked
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900 font-medium'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateField(
                              'fellowshipTimes',
                              toggleCommaListValue(draft.fellowshipTimes, slot)
                            )
                          }
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{slot}</span>
                      </label>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={draft.fellowshipTimes}
                  onChange={(e) => updateField('fellowshipTimes', e.target.value)}
                  placeholder="Or type specific preferred hours (e.g., Saturdays 2:00 PM - 5:00 PM)"
                  className="mt-2.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
                {customFellowshipTimes.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    Custom entries included: {customFellowshipTimes.join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: Church Involvement & Ministry */}
          {currentSection === 4 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="attendanceLength" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    How long have you attended this church?
                  </label>
                  <select
                    id="attendanceLength"
                    value={draft.attendanceLength}
                    onChange={(e) => updateField('attendanceLength', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  >
                    <option value="">-- Select duration --</option>
                    {FORM_OPTIONS.attendanceLengths.map((len) => (
                      <option key={len} value={len}>
                        {len}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="baptizedStatus" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Have you been baptized?
                  </label>
                  <select
                    id="baptizedStatus"
                    value={draft.baptizedStatus}
                    onChange={(e) => updateField('baptizedStatus', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  >
                    <option value="">-- Select option --</option>
                    {FORM_OPTIONS.baptizedStatuses.map((bap) => (
                      <option key={bap} value={bap}>
                        {bap}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Current Ministry / Department
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FORM_OPTIONS.ministries.map((min) => {
                    const checked = splitCommaList(draft.ministries).includes(min);
                    return (
                      <label
                        key={min}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm ${
                          checked
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900 font-medium'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateField('ministries', toggleCommaListValue(draft.ministries, min))
                          }
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{min}</span>
                      </label>
                    );
                  })}
                </div>
                {customMinistries.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Additional ministries: {customMinistries.join(', ')}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Talents, Skills &amp; Interests
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FORM_OPTIONS.talents.map((talent) => {
                    const checked = splitCommaList(draft.talents).includes(talent);
                    return (
                      <label
                        key={talent}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm ${
                          checked
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900 font-medium'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateField('talents', toggleCommaListValue(draft.talents, talent))
                          }
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{talent}</span>
                      </label>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={draft.talents}
                  onChange={(e) => updateField('talents', e.target.value)}
                  placeholder="Optional — add specific instruments or skills (comma-separated)"
                  className="mt-2.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
                {customTalents.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    Custom skills noted: {customTalents.join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: Emergency & Parent/Guardian Info */}
          {currentSection === 5 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="guardianName" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Parent / Guardian Full Name{' '}
                    {isMinor && <span className="text-rose-600">*</span>}
                  </label>
                  <input
                    id="guardianName"
                    type="text"
                    value={draft.guardianName}
                    onChange={(e) => updateField('guardianName', e.target.value)}
                    placeholder="e.g., Grace Njeri Mwangi"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianRelationship"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Relationship to You {isMinor && <span className="text-rose-600">*</span>}
                  </label>
                  <select
                    id="guardianRelationship"
                    value={draft.guardianRelationship}
                    onChange={(e) => updateField('guardianRelationship', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                  >
                    <option value="">-- Select relationship --</option>
                    {FORM_OPTIONS.guardianRelationships.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="guardianPhone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Parent / Guardian Phone Number{' '}
                  {isMinor && <span className="text-rose-600">*</span>}
                </label>
                <input
                  id="guardianPhone"
                  type="tel"
                  value={draft.guardianPhone}
                  onChange={(e) => updateField('guardianPhone', e.target.value)}
                  placeholder="e.g., +254 722 987 654"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>

              <div>
                <label htmlFor="medicalNotes" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Medical Conditions / Allergies to Note
                </label>
                <textarea
                  id="medicalNotes"
                  rows={3}
                  value={draft.medicalNotes}
                  onChange={(e) => updateField('medicalNotes', e.target.value)}
                  placeholder="Optional — e.g., mild asthma (has inhaler), peanut allergy, or None"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>
            </div>
          )}

          {/* SECTION 6: Spiritual Growth & Feedback */}
          {currentSection === 6 && (
            <div className="space-y-5">
              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Topics you&apos;d love us to discuss in youth sessions
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FORM_OPTIONS.topics.map((topic) => {
                    const checked = splitCommaList(draft.topics).includes(topic);
                    return (
                      <label
                        key={topic}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm ${
                          checked
                            ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900 font-medium'
                            : 'border-slate-300 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateField('topics', toggleCommaListValue(draft.topics, topic))
                          }
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{topic}</span>
                      </label>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={draft.topics}
                  onChange={(e) => updateField('topics', e.target.value)}
                  placeholder="Optional — add any other topics (comma-separated)"
                  className="mt-2.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
                {customTopics.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    Custom topics: {customTopics.join(', ')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prayerMentorship" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Areas where you need prayer or mentorship
                </label>
                <textarea
                  id="prayerMentorship"
                  rows={3}
                  value={draft.prayerMentorship}
                  onChange={(e) => updateField('prayerMentorship', e.target.value)}
                  placeholder="Optional — shared confidentially with youth leadership"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Best way to reach you
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FORM_OPTIONS.contactMethods.map((method) => (
                    <label
                      key={method}
                      className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 cursor-pointer transition text-sm font-medium ${
                        draft.contactMethod === method
                          ? 'border-indigo-700 bg-indigo-50/60 text-indigo-900'
                          : 'border-slate-300 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="contactMethod"
                        value={method}
                        checked={draft.contactMethod === method}
                        onChange={() => updateField('contactMethod', method)}
                        className="h-4 w-4 text-indigo-700"
                      />
                      <span>{method}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium text-sm hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-3">
            {!isLastActive ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next Section</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Saving...'
                    : editingRecord
                      ? 'Save Member Changes'
                      : 'Submit Registration'}
                </span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
