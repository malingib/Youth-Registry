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

export async function readRecordsFromSheet(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<YouthRecord[]> {
  const range = `${encodeURIComponent(sheetTitle)}!A2:AD`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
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

      const dob = get(2);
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
    sanitize(record.dob),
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
  const range = `${encodeURIComponent(sheetTitle)}!A:AD`;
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
        range: `${sheetTitle}!A:AD`,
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
  sheetTitle: string,
  accessToken: string
): Promise<void> {
  if (!record.rowNumber || record.rowNumber < 2) {
    throw new Error('This record has no valid Google Sheets row. Sync the sheet and try again.');
  }
  const range = `${encodeURIComponent(sheetTitle)}!A${record.rowNumber}:AD${record.rowNumber}`;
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
  initialRecords: YouthRecord[] = []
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
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/'Youth Database'!A1:AD1?valueInputOption=USER_ENTERED`,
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

  // Step 3: Populate initial sample records if provided
  if (initialRecords.length > 0) {
    const dataRows = initialRecords.map((r) => formatRecordForSheet(r));
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/'Youth Database'!A2:AD:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: dataRows,
        }),
      }
    );
  }

  return {
    id: spreadsheetId,
    title: 'Church Teens & Youth Database Tracker',
    sheets: ['Youth Database'],
    url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}
