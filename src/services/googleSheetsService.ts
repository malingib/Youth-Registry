import { CSV_HEADERS } from '../data/youthOptions';
import { BoardingStatus, Gender, LifeStage, YouthRecord } from '../types/youth';
import { calculateAge, formatCurrentTimestamp } from '../utils/youthHelpers';

export interface SpreadsheetInfo {
  id: string;
  title: string;
  sheets: string[];
  url: string;
}

export function extractSpreadsheetId(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export async function fetchSpreadsheetInfo(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetInfo> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      errorData.error?.message ||
        `Failed to access Google Sheet (${res.status} ${res.statusText}). Verify the link and permissions.`
    );
  }

  const data = await res.json();
  const title = data.properties?.title || 'Untitled Spreadsheet';
  const sheets: string[] = (data.sheets || []).map(
    (s: { properties?: { title?: string } }) => s.properties?.title || 'Sheet1'
  );

  return {
    id: spreadsheetId,
    title,
    sheets,
    url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

function quoteSheetRange(sheetTitle: string, cells: string): string {
  const safeTitle = sheetTitle.replace(/'/g, "''");
  return `'${safeTitle}'!${cells}`;
}

/** Convert a Google Sheets date serial or a supported date string to the app's YYYY-MM-DD value. */
function normalizeSheetDate(value: string | number | undefined): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
    return date.toISOString().slice(0, 10);
  }

  const text = String(value).trim();
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  // Sheets may return dates formatted as M/D/YYYY or D/M/YYYY depending on locale.
  // Prefer an unambiguous interpretation; ambiguous values are left unchanged.
  const dateParts = text.split('/');
  if (dateParts.length === 3 && dateParts.every((part) => /^\d+$/.test(part))) {
    const first = Number(dateParts[0]);
    const second = Number(dateParts[1]);
    const year = dateParts[2].length === 4 ? dateParts[2] : '';
    if (year && first > 12 && second <= 12) return `${year}-${String(second).padStart(2, '0')}-${String(first).padStart(2, '0')}`;
    if (year && second > 12 && first <= 12) return `${year}-${String(first).padStart(2, '0')}-${String(second).padStart(2, '0')}`;
  }
  return text;
}

/** Store valid ISO dates as Sheets date serials when using valueInputOption=RAW. */
function toSheetDateValue(value: string): string | number {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value.trim();
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return value.trim();
  }
  return Math.floor(date.getTime() / 86400000) + 25569;
}

export async function readRecordsFromSheet(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<YouthRecord[]> {
  const range = encodeURIComponent(quoteSheetRange(sheetTitle, 'A2:AD'));
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to read sheet rows: ${res.statusText}`);
  }

  const data = await res.json();
  const rows: (string | number)[][] = data.values || [];

  return rows
    .map((row, index): YouthRecord | null => {
      const get = (idx: number) => String(row[idx] ?? '').trim();
      const fullName = get(1);
      if (!fullName) return null;

      const dob = normalizeSheetDate(row[2]);
      const computedAge = calculateAge(dob);
      const rawAge = get(3);
      const age = computedAge !== null ? String(computedAge) : rawAge;

      const rawGender = get(4);
      const gender: Gender = rawGender === 'Male' || rawGender === 'Female' ? rawGender : '';
      const rawBoarding = get(13);
      const boardingStatus: BoardingStatus =
        rawBoarding === 'Yes' || rawBoarding === 'No' || rawBoarding === 'Not applicable'
          ? rawBoarding
          : '';

      return {
        id: `gsheet-${spreadsheetId}-${index}-${fullName.toLowerCase().replace(/\s+/g, '-')}`,
        rowNumber: index + 2,
        timestamp: get(0) || formatCurrentTimestamp(),
        fullName,
        dob,
        age,
        gender,
        placeOfBirth: get(5),
        residentialArea: get(6),
        whatsappPhone: get(7).replace(/^'/, ''),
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
        guardianPhone: get(25).replace(/^'/, ''),
        medicalNotes: get(26),
        topics: get(27),
        prayerMentorship: get(28),
        contactMethod: get(29),
        syncStatus: 'synced',
      };
    })
    .filter((r): r is YouthRecord => r !== null);
}

export function formatRecordForSheet(record: YouthRecord): (string | number)[] {
  const sanitize = (val: string | undefined) => String(val || '').trim();
  // Store every user-supplied value literally; do not execute spreadsheet formulas.
  const ageValue = record.age || '';

  return [
    sanitize(record.timestamp) || formatCurrentTimestamp(),
    sanitize(record.fullName),
    toSheetDateValue(record.dob),
    ageValue,
    sanitize(record.gender),
    sanitize(record.placeOfBirth),
    sanitize(record.residentialArea),
    record.whatsappPhone ? `'${record.whatsappPhone}` : '',
    sanitize(record.email),
    sanitize(record.lifeStage),
    sanitize(record.schoolName),
    sanitize(record.formOrYear),
    sanitize(record.courseName),
    sanitize(record.boardingStatus),
    sanitize(record.employmentStatus),
    sanitize(record.workplace),
    sanitize(record.workingDays),
    sanitize(record.workingHours),
    sanitize(record.fellowshipTimes),
    sanitize(record.attendanceLength),
    sanitize(record.baptizedStatus),
    sanitize(record.ministries),
    sanitize(record.talents),
    sanitize(record.guardianName),
    sanitize(record.guardianRelationship),
    record.guardianPhone ? `'${record.guardianPhone}` : '',
    sanitize(record.medicalNotes),
    sanitize(record.topics),
    sanitize(record.prayerMentorship),
    sanitize(record.contactMethod),
  ];
}

export async function appendRecordToSheet(
  spreadsheetId: string,
  sheetTitle: string,
  record: YouthRecord,
  accessToken: string
): Promise<{ updatedRange: string; updatedRows: number }> {
  const range = encodeURIComponent(quoteSheetRange(sheetTitle, 'A:AD'));
  const rowValues = formatRecordForSheet(record);

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: quoteSheetRange(sheetTitle, 'A:AD'),
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(
      errorData.error?.message ||
        `Failed to append row to Google Sheet (${res.status} ${res.statusText})`
    );
  }

  const result = await res.json();
  return {
    updatedRange: result.updates?.updatedRange || '',
    updatedRows: result.updates?.updatedRows || 1,
  };
}


export async function updateRecordInSheet(
  spreadsheetId: string,
  sheetTitle: string,
  record: YouthRecord,
  accessToken: string
): Promise<void> {
  if (!record.rowNumber || record.rowNumber < 2) {
    throw new Error('This record has no valid Google Sheets row. Sync the sheet and try again.');
  }
  const range = encodeURIComponent(quoteSheetRange(sheetTitle, `A${record.rowNumber}:AD${record.rowNumber}`));
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ majorDimension: 'ROWS', values: [formatRecordForSheet(record)] }),
    }
  );
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to update Google Sheet row (${res.status})`);
  }
}

export async function deleteRecordFromSheet(
  spreadsheetId: string,
  sheetTitle: string,
  record: YouthRecord,
  accessToken: string
): Promise<void> {
  if (!record.rowNumber || record.rowNumber < 2) {
    throw new Error('This record has no valid Google Sheets row. Sync the sheet and try again.');
  }
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ deleteDimension: { range: {
      sheetId: await getSheetId(spreadsheetId, sheetTitle, accessToken),
      dimension: 'ROWS',
      startIndex: record.rowNumber - 1,
      endIndex: record.rowNumber,
    } } }] }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to delete Google Sheet row (${res.status})`);
  }
}

async function getSheetId(spreadsheetId: string, sheetTitle: string, accessToken: string): Promise<number> {
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error('Unable to identify the Google Sheet tab.');
  const data = await res.json();
  const match = (data.sheets || []).find((item: { properties?: { title?: string } }) => item.properties?.title === sheetTitle);
  const sheetId = match?.properties?.sheetId;
  if (typeof sheetId !== 'number') throw new Error('Google Sheet tab was not found.');
  return sheetId;
}

export async function createNewDatabaseSpreadsheet(
  accessToken: string,
  _initialRecords: YouthRecord[] = []
): Promise<SpreadsheetInfo> {
  // Step 1: Create Spreadsheet with 'Youth Database' sheet tab
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: 'Church Teens & Youth Database Tracker',
      },
      sheets: [
        {
          properties: {
            title: 'Youth Database',
            gridProperties: {
              frozenRowCount: 1,
              columnCount: 30,
            },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    const errorData = await createRes.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create new Google Spreadsheet');
  }

  const createdData = await createRes.json();
  const spreadsheetId = createdData.spreadsheetId;

  // Step 2: Write headers to A1:AD1
  const headerValues = [Array.from(CSV_HEADERS)];
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/'Youth Database'!A1:AD1?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: headerValues,
      }),
    }
  );


  return {
    id: spreadsheetId,
    title: 'Church Teens & Youth Database Tracker',
    sheets: ['Youth Database'],
    url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}
