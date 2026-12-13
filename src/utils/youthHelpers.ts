import { CSV_HEADERS, STORAGE_KEY_RECORDS, STORAGE_KEY_WEBHOOK } from '../data/youthOptions';
import { BoardingStatus, Gender, LifeStage, YouthRecord } from '../types/youth';

export function calculateAge(dobString: string): number | null {
  if (!dobString) return null;
  const parts = dobString.split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const birthDate = new Date(year, month, day);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function getEffectiveAge(record: Pick<YouthRecord, 'dob' | 'age'>): number | null {
  const computed = calculateAge(record.dob);
  if (computed !== null) return computed;
  const parsed = Number(record.age);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function formatCurrentTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function splitCommaList(value: string): string[] {
  if (!value || value.trim().toLowerCase() === 'n/a' || value.trim().toLowerCase() === 'none') {
    return [];
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function toggleCommaListValue(currentValue: string, option: string): string {
  const list = splitCommaList(currentValue);
  const exists = list.includes(option);
  const updated = exists ? list.filter((item) => item !== option) : [...list, option];
  return updated.join(', ');
}

export function buildTsvRow(data: YouthRecord): string {
  const sanitizeCell = (val: string | undefined) => String(val || '').replace(/[\t\r\n]+/g, ' ').trim();
  const cols = [
    sanitizeCell(data.timestamp),
    sanitizeCell(data.fullName),
    sanitizeCell(data.dob),
    '[FORMULA_COL_D]',
    sanitizeCell(data.gender),
    sanitizeCell(data.placeOfBirth),
    sanitizeCell(data.residentialArea),
    sanitizeCell(data.whatsappPhone),
    sanitizeCell(data.email),
    sanitizeCell(data.lifeStage),
    sanitizeCell(data.schoolName),
    sanitizeCell(data.formOrYear),
    sanitizeCell(data.courseName),
    sanitizeCell(data.boardingStatus),
    sanitizeCell(data.employmentStatus),
    sanitizeCell(data.workplace),
    sanitizeCell(data.workingDays),
    sanitizeCell(data.workingHours),
    sanitizeCell(data.fellowshipTimes),
    sanitizeCell(data.attendanceLength),
    sanitizeCell(data.baptizedStatus),
    sanitizeCell(data.ministries),
    sanitizeCell(data.talents),
    sanitizeCell(data.guardianName),
    sanitizeCell(data.guardianRelationship),
    sanitizeCell(data.guardianPhone),
    sanitizeCell(data.medicalNotes),
    sanitizeCell(data.topics),
    sanitizeCell(data.prayerMentorship),
    sanitizeCell(data.contactMethod),
  ];
  return cols.join('\t');
}

function escapeCsvCell(value: string | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records: YouthRecord[]): string {
  const headerLine = CSV_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const rows = records.map((r) => {
    const computedAge = getEffectiveAge(r);
    const values = [
      r.timestamp,
      r.fullName,
      r.dob,
      computedAge !== null ? String(computedAge) : r.age,
      r.gender,
      r.placeOfBirth,
      r.residentialArea,
      r.whatsappPhone,
      r.email,
      r.lifeStage,
      r.schoolName,
      r.formOrYear,
      r.courseName,
      r.boardingStatus,
      r.employmentStatus,
      r.workplace,
      r.workingDays,
      r.workingHours,
      r.fellowshipTimes,
      r.attendanceLength,
      r.baptizedStatus,
      r.ministries,
      r.talents,
      r.guardianName,
      r.guardianRelationship,
      r.guardianPhone,
      r.medicalNotes,
      r.topics,
      r.prayerMentorship,
      r.contactMethod,
    ];
    return values.map(escapeCsvCell).join(',');
  });
  return [headerLine, ...rows].join('\r\n');
}

function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((val) => val.trim().length > 0));
}

export function parseCsvToRecords(csvText: string): YouthRecord[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

  const dataRows = matrix.slice(1);
  return dataRows
    .map((cols, index): YouthRecord | null => {
      const get = (idx: number) => (cols[idx] ?? '').trim();
      const fullName = get(1);
      if (!fullName) return null;
      const dob = get(2);
      const calcAge = calculateAge(dob);
      const rawGender = get(4);
      const gender: Gender = rawGender === 'Male' || rawGender === 'Female' ? rawGender : '';
      const rawBoarding = get(13);
      const boardingStatus: BoardingStatus =
        rawBoarding === 'Yes' || rawBoarding === 'No' || rawBoarding === 'Not applicable'
          ? rawBoarding
          : '';

      return {
        id: `csv-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: get(0) || formatCurrentTimestamp(),
        fullName,
        dob,
        age: calcAge !== null ? String(calcAge) : get(3),
        gender,
        placeOfBirth: get(5),
        residentialArea: get(6),
        whatsappPhone: get(7),
        email: get(8),
        lifeStage: (get(9) as LifeStage) || '',
        schoolName: get(10),
        formOrYear: get(11),
        courseName: get(12),
        boardingStatus,
        employmentStatus: get(14),
        workplace: get(15),
        workingDays: get(16),
        workingHours: get(17),
        fellowshipTimes: get(18),
        attendanceLength: get(19),
        baptizedStatus: get(20),
        ministries: get(21),
        talents: get(22),
        guardianName: get(23),
        guardianRelationship: get(24),
        guardianPhone: get(25),
        medicalNotes: get(26),
        topics: get(27),
        prayerMentorship: get(28),
        contactMethod: get(29),
        syncStatus: 'local',
      };
    })
    .filter((r): r is YouthRecord => r !== null);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function loadStoredRecords(): YouthRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return INITIAL_YOUTH_RECORDS;
  }
}

export function saveStoredRecords(records: YouthRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
  } catch {
    // Ignore storage limits in restricted environments
  }
}

export function loadWebhookUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const sharedWebhook = params.get('webhook');
    if (sharedWebhook && /^https:\/\//i.test(sharedWebhook)) return sharedWebhook;
    return (localStorage.getItem(STORAGE_KEY_WEBHOOK) || '').trim();
  } catch {
    return '';
  }
}

export function saveWebhookUrl(url: string): void {
  const cleaned = url.trim();
  try {
    if (cleaned) {
      localStorage.setItem(STORAGE_KEY_WEBHOOK, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEY_WEBHOOK);
    }
  } catch {
    // Ignore storage errors
  }
}


export function loadStoredSpreadsheetId(): string {
  try {
    return (localStorage.getItem('church_youth_google_sheet_id') || '').trim();
  } catch {
    return '';
  }
}

export function saveStoredSpreadsheetId(id: string): void {
  const cleaned = id.trim();
  try {
    if (cleaned) {
      localStorage.setItem('church_youth_google_sheet_id', cleaned);
    } else {
      localStorage.removeItem('church_youth_google_sheet_id');
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredSheetTitle(): string {
  try {
    return (localStorage.getItem('church_youth_google_sheet_title') || 'Youth Database').trim();
  } catch {
    return 'Youth Database';
  }
}

export function saveStoredSheetTitle(title: string): void {
  const cleaned = title.trim();
  try {
    if (cleaned) {
      localStorage.setItem('church_youth_google_sheet_title', cleaned);
    } else {
      localStorage.removeItem('church_youth_google_sheet_title');
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildShareableYouthFormUrl(options?: { webhookUrl?: string }): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('view', 'form');
  if (options?.webhookUrl) url.searchParams.set('webhook', options.webhookUrl);
  return url.toString();
}

export function buildShareableWebhookUrl(_webhookUrl: string): string {
  return buildShareableYouthFormUrl({ webhookUrl });
}

export function buildShareableSheetUrl(_sheetId: string): string {
  return buildShareableYouthFormUrl();
}

export function isPublicFormMode(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'form';
  } catch {
    return false;
  }
}

