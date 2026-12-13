export type LifeStage =
  | 'High School / Secondary'
  | 'College / University / TVET'
  | 'Employed'
  | 'Self-Employed / Business'
  | 'Job Seeking / In Transition'
  | 'Other';

export type Gender = 'Male' | 'Female' | '';

export type BoardingStatus = 'Yes' | 'No' | 'Not applicable' | '';

export type SectionNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type AppView = 'register' | 'database' | 'insights';

export interface YouthRecord {
  id: string;
  timestamp: string;
  fullName: string;
  dob: string;
  age: string;
  gender: Gender;
  placeOfBirth: string;
  residentialArea: string;
  whatsappPhone: string;
  email: string;
  lifeStage: LifeStage | '';
  schoolName: string;
  formOrYear: string;
  courseName: string;
  boardingStatus: BoardingStatus;
  employmentStatus: string;
  workplace: string;
  workingDays: string;
  workingHours: string;
  fellowshipTimes: string;
  attendanceLength: string;
  baptizedStatus: string;
  ministries: string;
  talents: string;
  guardianName: string;
  guardianRelationship: string;
  guardianPhone: string;
  medicalNotes: string;
  topics: string;
  prayerMentorship: string;
  contactMethod: string;
  /** Actual Google Sheets row number (header is row 1). */
  rowNumber?: number;
  syncStatus?: 'local' | 'synced' | 'offline';
}

export type YouthFormDraft = Omit<YouthRecord, 'id' | 'timestamp' | 'age' | 'syncStatus'>;
