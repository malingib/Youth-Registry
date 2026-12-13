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

export const INITIAL_YOUTH_RECORDS: YouthRecord[] = [
  {
    id: 'seed-ethan-mwangi',
    timestamp: '2026-01-10 14:22:15',
    fullName: 'Ethan Mwangi',
    dob: '2011-05-14',
    age: '15',
    gender: 'Male',
    placeOfBirth: 'Kiambu',
    residentialArea: 'Ruiru, Membley',
    whatsappPhone: '+254 711 234 567',
    email: 'ethan.mwangi@example.com',
    lifeStage: 'High School / Secondary',
    schoolName: 'Alliance High School',
    formOrYear: 'Form 3',
    courseName: 'KCSE Secondary Curriculum',
    boardingStatus: 'Yes',
    employmentStatus: 'Not Applicable',
    workplace: 'N/A',
    workingDays: 'N/A',
    workingHours: 'N/A',
    fellowshipTimes: 'Saturdays 2:00 PM - 5:00 PM, Sunday Mornings',
    attendanceLength: 'Over 2 years',
    baptizedStatus: 'Yes',
    ministries: 'Media & Tech, Teens Ministry',
    talents: 'Bass Guitar, Live Streaming, Graphic Design',
    guardianName: 'David Mwangi',
    guardianRelationship: 'Father',
    guardianPhone: '+254 722 987 654',
    medicalNotes: 'None',
    topics: 'Navigating peer pressure, Biblical identity, Career choices',
    prayerMentorship: 'National exam preparation, Spiritual growth',
    contactMethod: 'WhatsApp',
    syncStatus: 'local',
  },
  {
    id: 'seed-chloe-achieng',
    timestamp: '2026-01-12 16:05:40',
    fullName: 'Chloe Achieng',
    dob: '2009-08-20',
    age: '17',
    gender: 'Female',
    placeOfBirth: 'Kisumu',
    residentialArea: 'Nairobi West',
    whatsappPhone: '+254 733 456 789',
    email: 'chloe.achieng@example.com',
    lifeStage: 'High School / Secondary',
    schoolName: 'Pangani Girls School',
    formOrYear: 'Form 4',
    courseName: 'KCSE Secondary Curriculum',
    boardingStatus: 'No',
    employmentStatus: 'Not Applicable',
    workplace: 'N/A',
    workingDays: 'N/A',
    workingHours: 'N/A',
    fellowshipTimes: 'Saturdays 3:00 PM - 6:00 PM',
    attendanceLength: '6 months – 2 years',
    baptizedStatus: 'Interested in learning more',
    ministries: 'Praise & Worship, Creative Arts / Drama',
    talents: 'Vocalist, Spoken Word, Keyboard',
    guardianName: 'Grace Achieng',
    guardianRelationship: 'Mother',
    guardianPhone: '+254 712 345 678',
    medicalNotes: 'Mild asthma (has inhaler)',
    topics: 'Mental health, University transition, Self-worth',
    prayerMentorship: 'Form 4 exams, Vocal coaching',
    contactMethod: 'WhatsApp',
    syncStatus: 'local',
  },
  {
    id: 'seed-brian-kiprop',
    timestamp: '2026-01-15 11:30:18',
    fullName: 'Brian Kiprop',
    dob: '2006-03-12',
    age: '20',
    gender: 'Male',
    placeOfBirth: 'Uasin Gishu',
    residentialArea: 'Madaraka, Nairobi',
    whatsappPhone: '+254 701 567 890',
    email: 'brian.kiprop@example.com',
    lifeStage: 'College / University / TVET',
    schoolName: 'Strathmore University',
    formOrYear: 'Year 2',
    courseName: 'BSc. Computer Science',
    boardingStatus: 'No',
    employmentStatus: 'Employed Part-Time',
    workplace: 'Freelance Software Development',
    workingDays: 'Flexible / Weekdays',
    workingHours: 'Evenings 6:00 PM - 9:00 PM',
    fellowshipTimes: 'Friday Evenings 6:00 PM - 8:30 PM, Sundays',
    attendanceLength: 'Over 2 years',
    baptizedStatus: 'Yes',
    ministries: 'Media & Tech, Outreach & Evangelism',
    talents: 'Audio Engineering, Web Development, Photography',
    guardianName: 'Samuel Kiprop',
    guardianRelationship: 'Father',
    guardianPhone: '+254 721 234 567',
    medicalNotes: 'None',
    topics: 'Faith in the workplace, Tech ethics, Christian dating',
    prayerMentorship: 'Career direction, Balancing studies and ministry',
    contactMethod: 'Phone Call',
    syncStatus: 'local',
  },
  {
    id: 'seed-joy-wanjiku',
    timestamp: '2026-01-18 19:14:02',
    fullName: 'Joy Wanjiku',
    dob: '2003-11-05',
    age: '23',
    gender: 'Female',
    placeOfBirth: 'Nyeri',
    residentialArea: 'Kasarani, Clay City',
    whatsappPhone: '+254 742 678 901',
    email: 'joy.wanjiku@example.com',
    lifeStage: 'Job Seeking / In Transition',
    schoolName: 'Kenyatta University (Graduated)',
    formOrYear: 'Graduate',
    courseName: 'BA. Communication & Public Relations',
    boardingStatus: 'Not applicable',
    employmentStatus: 'Not Applicable',
    workplace: 'Seeking roles in PR & Corporate Communications',
    workingDays: 'N/A',
    workingHours: 'N/A',
    fellowshipTimes: 'Saturdays 4:00 PM - 7:00 PM, Sunday Afternoons',
    attendanceLength: 'Less than 6 months',
    baptizedStatus: 'No',
    ministries: 'Ushers & Hospitality',
    talents: 'Event Planning, Public Speaking, Content Writing',
    guardianName: 'Margaret Wanjiku',
    guardianRelationship: 'Mother',
    guardianPhone: '+254 720 345 678',
    medicalNotes: 'Peanut allergy',
    topics: 'Dealing with job search anxiety, Purpose discovery, Financial stewardship',
    prayerMentorship: 'Career breakthrough, Baptism preparation',
    contactMethod: 'WhatsApp',
    syncStatus: 'local',
  },
  {
    id: 'seed-kevin-otieno',
    timestamp: '2026-01-20 09:45:30',
    fullName: 'Kevin Otieno',
    dob: '2000-01-18',
    age: '26',
    gender: 'Male',
    placeOfBirth: 'Siaya',
    residentialArea: 'Kilimani, Nairobi',
    whatsappPhone: '+254 718 789 012',
    email: 'kevin.otieno@example.com',
    lifeStage: 'Employed',
    schoolName: 'University of Nairobi (Alumni)',
    formOrYear: 'Alumni',
    courseName: 'B.Com Finance',
    boardingStatus: 'Not applicable',
    employmentStatus: 'Employed Full-Time',
    workplace: 'Commercial Bank - Financial Analyst',
    workingDays: 'Monday to Friday',
    workingHours: '8:00 AM - 5:00 PM',
    fellowshipTimes: 'Friday Evenings 6:30 PM - 8:30 PM, Sundays',
    attendanceLength: 'Over 2 years',
    baptizedStatus: 'Yes',
    ministries: 'Praise & Worship, Ushers & Hospitality',
    talents: 'Acoustic Guitar, Financial Modeling, Mentorship',
    guardianName: 'George Otieno',
    guardianRelationship: 'Father',
    guardianPhone: '+254 710 456 789',
    medicalNotes: 'None',
    topics: 'Investment & wealth building, Work-life-faith balance, Leadership',
    prayerMentorship: 'Professional development, Mentoring younger youth',
    contactMethod: 'SMS',
    syncStatus: 'local',
  },
  {
    id: 'seed-faith-muthoni',
    timestamp: '2026-01-22 15:10:11',
    fullName: 'Faith Muthoni',
    dob: '1998-09-30',
    age: '28',
    gender: 'Female',
    placeOfBirth: 'Kirinyaga',
    residentialArea: 'Thika Road, Roysambu',
    whatsappPhone: '+254 729 890 123',
    email: 'faith.muthoni@example.com',
    lifeStage: 'Self-Employed / Business',
    schoolName: 'Kenyatta University (Alumni)',
    formOrYear: 'Alumni',
    courseName: 'Fashion Design & Marketing',
    boardingStatus: 'Not applicable',
    employmentStatus: 'Self-Employed / Hustle / Business',
    workplace: 'Boutique Fashion & Styling Studio',
    workingDays: 'Tuesday to Saturday',
    workingHours: '9:00 AM - 6:00 PM',
    fellowshipTimes: 'Sundays 1:00 PM - 4:00 PM, Saturday Evenings',
    attendanceLength: '6 months – 2 years',
    baptizedStatus: 'Interested in learning more',
    ministries: 'Creative Arts / Drama, Outreach & Evangelism',
    talents: 'Costume Design, Event Decor, Community Organizing',
    guardianName: 'Eunice Muthoni',
    guardianRelationship: 'Mother',
    guardianPhone: '+254 723 567 890',
    medicalNotes: 'None',
    topics: 'Entrepreneurship & faith, Marriage readiness, Emotional wellness',
    prayerMentorship: 'Business expansion, Deeper prayer life',
    contactMethod: 'WhatsApp',
    syncStatus: 'local',
  },
];

export const APPS_SCRIPT_CODE = `function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Youth Database') || ss.getSheets()[0];
    var data = JSON.parse(e.postData.contents);

    // Find next empty row based on Column B (Full Name) so pre-filled Age formulas don't cause gaps
    var colB = sheet.getRange('B:B').getValues();
    var nextRow = 2;
    for (var i = colB.length - 1; i >= 1; i--) {
      if (colB[i][0] !== '') {
        nextRow = i + 2;
        break;
      }
    }

    // 30 columns matching 'Youth Database' (Column D keeps the dynamic DATEDIF formula)
    var row = [
      data.timestamp || new Date().toISOString(),
      data.fullName || '',
      data.dob || '',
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
