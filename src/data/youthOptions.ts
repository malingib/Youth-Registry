import { LifeStage, SectionNumber, YouthFormDraft, YouthRecord } from '../types/youth';

export const STORAGE_KEY_WEBHOOK = 'church_youth_sheet_webhook_url';
export const STORAGE_KEY_SPREADSHEET_ID = 'church_youth_google_sheet_id';
export const STORAGE_KEY_SHEET_TITLE = 'church_youth_google_sheet_title';

export const CSV_HEADERS = [
  'Timestamp',
  'Full Name',
  'Date of Birth',
  'Current Age',
  'Gender',
  'Place of Birth / Home County',
  'Current Residential Area / Estate / Village',
  'Phone Number (WhatsApp)',
  'Email Address',
  'Current Life Stage',
  'Name of School / College / University',
  'Current Form / Grade / Year of Study',
  'Course / Program of Study',
  'Are you a boarding student?',
  'Employment Status',
  'Workplace / Business / Industry',
  'Typical Working Days',
  'Typical Working Hours',
  'Best Days & Times for Youth Fellowships / Activities',
  'How long have you attended this church?',
  'Have you been baptized?',
  'Current Ministry / Department',
  'Talents, Skills & Interests',
  'Parent / Guardian Full Name',
  'Relationship to You',
  'Parent / Guardian Phone Number',
  'Medical Conditions / Allergies to Note',
  "Topics you'd love us to discuss in youth sessions",
  'Areas where you need prayer or mentorship',
  'Best way to reach you',
] as const;

export const LIFE_STAGE_OPTIONS: LifeStage[] = [
  'High School / Secondary',
  'College / University / TVET',
  'Employed',
  'Self-Employed / Business',
  'Job Seeking / In Transition',
  'Other',
];

export const FORM_OPTIONS = {
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  fellowshipTimes: ['Saturday Afternoon', 'Sunday After Service', 'Weekday Evenings'],
  ministries: [
    'Praise & Worship',
    'Media & Tech',
    'Ushers & Hospitality',
    'Teens Ministry',
    'Creative Arts / Drama',
    'Outreach & Evangelism',
    'None yet',
  ],
  talents: [
    'Singing / Instruments',
    'Graphic Design / Photography / Video',
    'Public Speaking / MC',
    'Sports / Athletics',
    'Event Planning',
    'Tech / Coding',
    'Writing / Poetry',
  ],
  topics: [
    'Faith & Apologetics',
    'Career & Financial Wisdom',
    'Relationships & Purity',
    'Mental Health & Peer Pressure',
    'Leadership & Purpose',
  ],
  contactMethods: ['WhatsApp', 'SMS', 'Phone Call', 'Instagram / Social Media'],
  attendanceLengths: [
    'First-time visitor',
    'Less than 6 months',
    '6 months – 2 years',
    'Over 2 years',
  ],
  baptizedStatuses: ['Yes', 'No', 'Interested in learning more'],
  employmentStatuses: [
    'Employed Full-Time',
    'Employed Part-Time',
    'Self-Employed / Hustle / Business',
    'Not Applicable',
  ],
  guardianRelationships: ['Mother', 'Father', 'Guardian', 'Sibling'],
};

export const ALL_SECTIONS: SectionNumber[] = [1, 2, 3, 4, 5, 6];

export const SECTION_LABELS: Record<SectionNumber, string> = {
  1: '1. Personal',
  2: '2. Education',
  3: '3. Work',
  4: '4. Church',
  5: '5. Guardian',
  6: '6. Growth',
};

export const SECTION_TITLES: Record<SectionNumber, { title: string; subtitle: string }> = {
  1: {
    title: 'Personal & Contact Details',
    subtitle:
      'Core details to help youth leaders connect, organize fellowships, and route your form appropriately.',
  },
  2: {
    title: 'Education & Schooling',
    subtitle: 'Tell us about your current school, class level, or course of study.',
  },
  3: {
    title: 'Work & Availability',
    subtitle: 'Helps us schedule fellowships, mentorship, and outreach around your work or business hours.',
  },
  4: {
    title: 'Church Involvement & Ministry',
    subtitle: 'Share where you are in your faith journey, current service areas, and God-given gifts.',
  },
  5: {
    title: 'Emergency & Parent/Guardian Info',
    subtitle: 'Used for safety, parental communication, and health preparedness during youth camps or trips.',
  },
  6: {
    title: 'Spiritual Growth & Feedback',
    subtitle: 'Shape upcoming youth sessions and let us know how we can pray for or reach you.',
  },
};

export function getActiveSections(lifeStage: string): SectionNumber[] {
  if (lifeStage === 'High School / Secondary' || lifeStage === 'College / University / TVET') {
    return [1, 2, 4, 5, 6];
  }
  if (lifeStage === 'Employed' || lifeStage === 'Self-Employed / Business') {
    return [1, 3, 4, 5, 6];
  }
  if (lifeStage === 'Job Seeking / In Transition' || lifeStage === 'Other') {
    return [1, 4, 5, 6];
  }
  return [1, 2, 3, 4, 5, 6];
}

export function getBranchingDescription(lifeStage: string): string {
  if (lifeStage === 'High School / Secondary' || lifeStage === 'College / University / TVET') {
    return 'Sec 1 -> Sec 2 (Education) -> skips Sec 3 -> Sec 4 -> Sec 5 -> Sec 6';
  }
  if (lifeStage === 'Employed' || lifeStage === 'Self-Employed / Business') {
    return 'Sec 1 -> skips Sec 2 -> Sec 3 (Work) -> Sec 4 -> Sec 5 -> Sec 6';
  }
  if (lifeStage === 'Job Seeking / In Transition' || lifeStage === 'Other') {
    return 'Sec 1 -> skips Sec 2 & 3 -> Sec 4 -> Sec 5 -> Sec 6';
  }
  return 'All 6 sections shown — select Current Life Stage in Section 1 to activate conditional routing';
}

export const EMPTY_FORM_DRAFT: YouthFormDraft = {
  fullName: '',
  dob: '',
  gender: '',
  placeOfBirth: '',
  residentialArea: '',
  whatsappPhone: '',
  email: '',
  lifeStage: '',
  schoolName: '',
  formOrYear: '',
  courseName: '',
  boardingStatus: '',
  employmentStatus: '',
  workplace: '',
  workingDays: '',
  workingHours: '',
  fellowshipTimes: '',
  attendanceLength: '',
  baptizedStatus: '',
  ministries: '',
  talents: '',
  guardianName: '',
  guardianRelationship: '',
  guardianPhone: '',
  medicalNotes: '',
  topics: '',
  prayerMentorship: '',
  contactMethod: '',
};

export const APPS_SCRIPT_CODE = `function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Youth Database') || ss.getSheets()[0];
    var data = JSON.parse(e.postData.contents);
    // Prevent submitted text from being interpreted as a spreadsheet formula.
    var safeText = function(value) {
      // Preserve real Date objects so Sheets stores DOB as a date serial, not text.
      if (value instanceof Date && !isNaN(value.getTime())) return value;
      var text = String(value == null ? '' : value);
      return /^[-=+@]/.test(text) ? "'" + text : text;
    };

    // No sample rows or pre-filled formulas: append after the last used row.
    var nextRow = Math.max(sheet.getLastRow() + 1, 2);

    // 30 columns matching 'Youth Database' (Column D keeps the dynamic DATEDIF formula)
    var row = [
      data.timestamp || new Date().toISOString(),
      data.fullName || '',
      data.dob ? new Date(data.dob + 'T00:00:00') : '',
      '', // Col D formula inserted right below
      data.gender || '',
      data.placeOfBirth || '',
      data.residentialArea || '',
      data.whatsappPhone ? "'" + data.whatsappPhone : '',
      data.email || '',
      data.lifeStage || '',
      data.schoolName || '',
      data.formOrYear || '',
      data.courseName || '',
      data.boardingStatus || '',
      data.employmentStatus || '',
      data.workplace || '',
      data.workingDays || '',
      data.workingHours || '',
      data.fellowshipTimes || '',
      data.attendanceLength || '',
      data.baptizedStatus || '',
      data.ministries || '',
      data.talents || '',
      data.guardianName || '',
      data.guardianRelationship || '',
      data.guardianPhone ? "'" + data.guardianPhone : '',
      data.medicalNotes || '',
      data.topics || '',
      data.prayerMentorship || '',
      data.contactMethod || ''
    ];

    row = row.map(safeText);
    sheet.getRange(nextRow, 1, 1, row.length).setValues([row]);
    sheet.getRange(nextRow, 4).setFormula('=IF(ISBLANK(C' + nextRow + '),"",DATEDIF(C' + nextRow + ',TODAY(),"Y"))');

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', row: nextRow }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
