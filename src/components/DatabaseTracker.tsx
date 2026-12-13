import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FORM_OPTIONS, LIFE_STAGE_OPTIONS } from '../data/youthOptions';
import { YouthRecord } from '../types/youth';
import {
  buildTsvRow,
  copyToClipboard,
  exportRecordsToCsv,
  getEffectiveAge,
  parseCsvToRecords,
} from '../utils/youthHelpers';

interface DatabaseTrackerProps {
  records: YouthRecord[];
  spreadsheetId: string;
  sheetTitle: string;
  accessToken: string | null;
  onEditRecord: (record: YouthRecord) => void;
  onDeleteRecord: (id: string) => void;
  onImportRecords: (imported: YouthRecord[], mode: 'merge' | 'replace') => void;
  onRestoreSampleData: () => void;
  onNewRegistration: () => void;
  onOpenSyncSettings: () => void;
  onSyncFromSheet?: () => Promise<void>;
}

type SegmentFilter =
  | 'all'
  | 'teens'
  | 'adults'
  | 'students'
  | 'working'
  | 'baptism';

export const DatabaseTracker: React.FC<DatabaseTrackerProps> = ({
  records,
  spreadsheetId,
  sheetTitle,
  accessToken,
  onEditRecord,
  onDeleteRecord,
  onImportRecords,
  onRestoreSampleData,
  onNewRegistration,
  onOpenSyncSettings,
  onSyncFromSheet,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lifeStageFilter, setLifeStageFilter] = useState<string>('all');
  const [ministryFilter, setMinistryFilter] = useState<string>('all');
  const [selectedRecord, setSelectedRecord] = useState<YouthRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [tsvCopiedId, setTsvCopiedId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<{ text: string; tone: 'success' | 'error' } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const metrics = useMemo(() => {
    let teensCount = 0;
    let adultsCount = 0;
    let baptismQueue = 0;

    records.forEach((r) => {
      const age = getEffectiveAge(r);
      if (age !== null) {
        if (age < 18) teensCount++;
        else adultsCount++;
      }
      if (r.baptizedStatus === 'Interested in learning more' || r.baptizedStatus === 'No') {
        baptismQueue++;
      }
    });

    return {
      total: records.length,
      teensCount,
      adultsCount,
      baptismQueue,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return records.filter((r) => {
      const age = getEffectiveAge(r);

      if (segment === 'teens' && (age === null || age >= 18)) return false;
      if (segment === 'adults' && (age === null || age < 18)) return false;
      if (
        segment === 'students' &&
        r.lifeStage !== 'High School / Secondary' &&
        r.lifeStage !== 'College / University / TVET'
      ) {
        return false;
      }
      if (
        segment === 'working' &&
        r.lifeStage !== 'Employed' &&
        r.lifeStage !== 'Self-Employed / Business'
      ) {
        return false;
      }
      if (
        segment === 'baptism' &&
        r.baptizedStatus !== 'Interested in learning more' &&
        r.baptizedStatus !== 'No'
      ) {
        return false;
      }

      if (lifeStageFilter !== 'all' && r.lifeStage !== lifeStageFilter) return false;
      if (
        ministryFilter !== 'all' &&
        !r.ministries.toLowerCase().includes(ministryFilter.toLowerCase())
      ) {
        return false;
      }

      if (!q) return true;
      const searchable = [
        r.fullName,
        r.whatsappPhone,
        r.email,
        r.residentialArea,
        r.placeOfBirth,
        r.schoolName,
        r.workplace,
        r.ministries,
        r.talents,
        r.guardianName,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(q);
    });
  }, [records, searchQuery, segment, lifeStageFilter, ministryFilter]);

  const handleExportCsv = () => {
    const target = filteredRecords.length > 0 ? filteredRecords : records;
    const csv = exportRecordsToCsv(target);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Church_Teens_Youth_Database_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusNote({
      text: `Exported ${target.length} record${target.length === 1 ? '' : 's'} as 30-column CSV.`,
      tone: 'success',
    });
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvToRecords(text);
      if (parsed.length === 0) {
        setStatusNote({
          text: 'No valid youth records were found in the selected CSV file.',
          tone: 'error',
        });
      } else {
        onImportRecords(parsed, 'merge');
        setStatusNote({
          text: `Imported ${parsed.length} youth record${parsed.length === 1 ? '' : 's'} from ${file.name}.`,
          tone: 'success',
        });
      }
    } catch {
      setStatusNote({
        text: 'Unable to read that CSV file. Ensure it matches the 30-column tracker format.',
        tone: 'error',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopyTsv = async (record: YouthRecord) => {
    const ok = await copyToClipboard(buildTsvRow(record));
    if (ok) {
      setTsvCopiedId(record.id);
      setTimeout(() => setTsvCopiedId(null), 2500);
    }
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSegment('all');
    setLifeStageFilter('all');
    setMinistryFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Data Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Church Teens &amp; Youth Database Tracker
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            30-column directory synchronized with registration submissions and CSV sheets.
            {spreadsheetId && (
              <span className="ml-2 font-medium text-emerald-700">
                · Google Sheet Active: &quot;{sheetTitle || 'Youth Database'}&quot;
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {spreadsheetId && onSyncFromSheet && (
            <button
              type="button"
              onClick={async () => {
                setIsSyncing(true);
                try {
                  await onSyncFromSheet();
                  setStatusNote({
                    text: 'Synced latest records directly from your Google Sheet online.',
                    tone: 'success',
                  });
                } catch (err: unknown) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setStatusNote({
                    text: `Sync error: ${msg}`,
                    tone: 'error',
                  });
                } finally {
                  setIsSyncing(false);
                }
              }}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync from Sheet'}</span>
            </button>
          )}

          {spreadsheetId ? (
            <a
              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Open in Sheets</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onOpenSyncSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Connect Google Sheet</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

        </div>
      </div>

      {/* Feedback Banner */}
      {statusNote && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            statusNote.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{statusNote.text}</span>
          <button
            type="button"
            onClick={() => setStatusNote(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Column Hairline KPI Strip (No nested cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Youth Registered</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {metrics.total}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Active database records</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Teens (Under 18)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {metrics.teensCount}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Guardian consent tracked</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Young Adults (18+)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {metrics.adultsCount}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Campus, working &amp; transition</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Baptism Follow-Up</p>
          <p className="text-2xl font-bold text-indigo-700 mt-1 font-mono tabular-nums">
            {metrics.baptismQueue}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Interested or unbaptized</p>
        </div>
      </div>

      {/* Search & Segmented Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, residence, school, workplace, ministry, talent, or phone..."
              className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
            <select
              aria-label="Filter by Life Stage"
              value={lifeStageFilter}
              onChange={(e) => setLifeStageFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-700 outline-none"
            >
              <option value="all">All Life Stages</option>
              {LIFE_STAGE_OPTIONS.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Ministry"
              value={ministryFilter}
              onChange={(e) => setMinistryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-700 outline-none"
            >
              <option value="all">All Ministries</option>
              {FORM_OPTIONS.ministries.map((min) => (
                <option key={min} value={min}>
                  {min}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'teens', label: 'Teens (<18)' },
                { id: 'adults', label: '18+ Adults' },
                { id: 'students', label: 'Students' },
                { id: 'working', label: 'Working' },
                { id: 'baptism', label: 'Baptism Follow-Up' },
              ] as { id: SegmentFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  segment === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            Showing {filteredRecords.length} of {records.length} members
          </span>
        </div>
      </div>

      {/* Data Table / Empty States */}
      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">No Youth Records Yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Register a new youth member, import a 30-column CSV file, or restore the sample church youth records.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNewRegistration}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register First Youth</span>
            </button>
            <button
              type="button"
              onClick={onRestoreSampleData}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
            >
              Restore Sample Records
            </button>
          </div>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900">No Matching Records</h2>
          <p className="text-sm text-slate-500">
            Adjust your search query or filters to view matching youth members.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Member &amp; Residence</th>
                  <th className="py-3 px-3 text-right">Age</th>
                  <th className="py-3 px-4">Life Stage</th>
                  <th className="py-3 px-4">School / Workplace</th>
                  <th className="py-3 px-4">Ministry &amp; Gifts</th>
                  <th className="py-3 px-4">Baptism</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRecords.map((record) => {
                  const age = getEffectiveAge(record);
                  const isMinor = age !== null && age < 18;
                  const orgLabel =
                    record.lifeStage === 'Employed' ||
                    record.lifeStage === 'Self-Employed / Business'
                      ? record.workplace || record.employmentStatus || '—'
                      : record.schoolName
                        ? `${record.schoolName}${record.formOrYear ? ` (${record.formOrYear})` : ''}`
                        : record.workplace || '—';

                  return (
                    <tr
                      key={record.id}
                      onClick={() => setSelectedRecord(record)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{record.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {record.gender || '—'}
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          {record.residentialArea || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="font-medium text-slate-900">
                          {age !== null ? age : '—'}
                        </span>
                        {isMinor && (
                          <div className="text-[11px] text-amber-700 font-sans font-medium">
                            Teen
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {record.lifeStage || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-[210px] truncate" title={orgLabel}>
                        {orgLabel}
                      </td>
                      <td
                        className="py-3 px-4 text-slate-600 max-w-[220px] truncate"
                        title={`${record.ministries} — ${record.talents}`}
                      >
                        <div className="text-slate-800 truncate">{record.ministries || 'None yet'}</div>
                        {record.talents && (
                          <div className="text-xs text-slate-500 truncate">{record.talents}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            record.baptizedStatus === 'Yes'
                              ? 'text-emerald-700'
                              : record.baptizedStatus === 'Interested in learning more'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {record.baptizedStatus || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-800 font-mono text-xs tabular-nums">
                          {record.whatsappPhone || '—'}
                        </div>
                        <div className="text-xs text-slate-500">
                          Via {record.contactMethod || 'WhatsApp'}
                        </div>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyTsv(record)}
                            title="Copy 30-Column Sheet Row"
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          >
                            {tsvCopiedId === record.id ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditRecord(record)}
                            title="Edit Record"
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Member Full 30-Column Detail Drawer / Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedRecord(null);
              setConfirmDeleteId(null);
            }
          }}
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 my-auto">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500 font-mono tabular-nums">
                  Registered {selectedRecord.timestamp}
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  Age {getEffectiveAge(selectedRecord) ?? '—'}
                </p>
                <h2 id="member-detail-title" className="text-xl font-bold text-slate-900 mt-1">
                  {selectedRecord.fullName}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {selectedRecord.lifeStage}
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {selectedRecord.residentialArea}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyTsv(selectedRecord)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  {tsvCopiedId === selectedRecord.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{tsvCopiedId === selectedRecord.id ? 'Copied Row' : 'Copy Sheet Row'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const rec = selectedRecord;
                    setSelectedRecord(null);
                    onEditRecord(rec);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRecord(null);
                    setConfirmDeleteId(null);
                  }}
                  aria-label="Close member details"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200 text-sm">
              <div className="py-3 first:pt-0">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                  Personal &amp; Contact
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <dt className="text-xs text-slate-500">Date of Birth</dt>
                    <dd className="font-medium text-slate-900 font-mono tabular-nums">
                      {selectedRecord.dob || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Gender &amp; Home County</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.gender || '—'} · {selectedRecord.placeOfBirth || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">WhatsApp &amp; Email</dt>
                    <dd className="font-medium text-slate-900 break-all">
                      {selectedRecord.whatsappPhone || '—'}
                      {selectedRecord.email ? ` · ${selectedRecord.email}` : ''}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="py-3">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                  Education &amp; Work Availability
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <dt className="text-xs text-slate-500">School / Institution</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.schoolName || '—'}
                      {selectedRecord.formOrYear ? ` (${selectedRecord.formOrYear})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Course &amp; Boarding</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.courseName || '—'} · Boarding:{' '}
                      {selectedRecord.boardingStatus || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Employment &amp; Workplace</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.employmentStatus || '—'} · {selectedRecord.workplace || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Working Schedule</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.workingDays || '—'} ({selectedRecord.workingHours || '—'})
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Best Fellowship Times</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.fellowshipTimes || '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="py-3">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                  Ministry, Guardian &amp; Spiritual Care
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-slate-500">Attendance &amp; Baptism</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.attendanceLength || '—'} · Baptized:{' '}
                      {selectedRecord.baptizedStatus || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Ministries / Departments</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.ministries || 'None yet'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Talents &amp; Skills</dt>
                    <dd className="font-medium text-slate-900">{selectedRecord.talents || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Parent / Guardian Contact</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.guardianName || '—'}
                      {selectedRecord.guardianRelationship
                        ? ` (${selectedRecord.guardianRelationship})`
                        : ''}{' '}
                      · {selectedRecord.guardianPhone || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Medical / Allergies</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.medicalNotes || 'None'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Preferred Contact Channel</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.contactMethod || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Requested Session Topics</dt>
                    <dd className="font-medium text-slate-900">{selectedRecord.topics || '—'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Prayer &amp; Mentorship Needs</dt>
                    <dd className="font-medium text-slate-900">
                      {selectedRecord.prayerMentorship || '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              {confirmDeleteId === selectedRecord.id ? (
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-rose-700">
                    Permanently remove this record?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteRecord(selectedRecord.id);
                      setSelectedRecord(null);
                      setConfirmDeleteId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedRecord.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Record</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedRecord(null);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
